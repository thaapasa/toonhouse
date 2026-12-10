import type { Cartoon } from '@toonhouse/api';
import { CARTOON_VERSION, type Converter } from '@toonhouse/model';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { sql } from '../db.ts';
import { login, request } from '../test/api.ts';
import { createUser, resetDatabase } from '../test/db.ts';
import { upgradeCartoons } from './upgrade.ts';

// A fake format change from the version before the latest: the old version
// has a `title` on each scene, and the new one calls it `name`.
const OLD = CARTOON_VERSION - 1;
const renameTitle: Converter = (content) => ({
  ...content,
  version: OLD + 1,
  scenes: (content['scenes'] as { title: string }[]).map(
    ({ title, ...scene }) => ({ ...scene, name: title }),
  ),
});
const converters = { [OLD]: renameTitle };

const oldScene = (title: string) => ({
  id: 's1',
  background: null,
  actors: [],
  title,
});

let ownerId: string;
let owner: string;

beforeEach(async () => {
  await resetDatabase();
  ownerId = await createUser('owner');
  owner = await login('owner');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'log').mockImplementation(() => {});
});

async function insert(content: unknown, revision = 3): Promise<string> {
  const [row] = await sql<{ id: string }[]>`
    INSERT INTO cartoons (owner_id, title, content, content_revision)
    VALUES (${ownerId}, 'X', ${sql.json(content as never)}, ${revision})
    RETURNING id
  `;
  return row!.id;
}

async function stored(id: string) {
  const [row] = await sql<
    { content: unknown; contentRevision: number; contentBroken: boolean }[]
  >`SELECT content, content_revision, content_broken FROM cartoons WHERE id = ${id}`;
  return row!;
}

describe('upgrading cartoons', () => {
  it('upgrades an old cartoon and keeps its revision', async () => {
    const id = await insert({ version: OLD, scenes: [oldScene('Meadow')] });
    expect(await upgradeCartoons(converters)).toEqual({
      upgraded: 1,
      broken: 0,
    });
    const row = await stored(id);
    expect(row.content).toEqual({
      version: CARTOON_VERSION,
      scenes: [{ id: 's1', background: null, actors: [], name: 'Meadow' }],
    });
    expect(row.contentRevision).toBe(3);
    expect(row.contentBroken).toBe(false);
  });

  it('leaves the cartoons of the latest version alone', async () => {
    const content = { version: CARTOON_VERSION, scenes: [] };
    const id = await insert(content);
    expect(await upgradeCartoons(converters)).toEqual({
      upgraded: 0,
      broken: 0,
    });
    expect((await stored(id)).content).toEqual(content);
  });

  it('marks a cartoon that fails as broken and upgrades the others', async () => {
    const bad = await insert({ version: OLD, scenes: 'not a list' });
    const good = await insert({ version: OLD, scenes: [oldScene('Meadow')] });
    expect(await upgradeCartoons(converters)).toEqual({
      upgraded: 1,
      broken: 1,
    });
    expect((await stored(bad)).contentBroken).toBe(true);
    expect((await stored(bad)).content).toEqual({
      version: OLD,
      scenes: 'not a list',
    });
    expect((await stored(good)).contentBroken).toBe(false);
  });

  it('clears the mark when a later startup upgrades the cartoon', async () => {
    const id = await insert({ version: OLD, scenes: [oldScene('Meadow')] });
    await upgradeCartoons({});
    expect((await stored(id)).contentBroken).toBe(true);
    await upgradeCartoons(converters);
    expect((await stored(id)).contentBroken).toBe(false);
  });

  it('shows a broken cartoon in the list but refuses its content', async () => {
    const id = await insert({ version: OLD, scenes: [] });
    await upgradeCartoons({});

    const list = (await (
      await request('/api/app/cartoons', { cookie: owner })
    ).json()) as Cartoon[];
    expect(list.map((c) => [c.id, c.broken])).toEqual([[id, true]]);

    const load = await request(`/api/app/cartoons/${id}/content`, {
      cookie: owner,
    });
    expect(load.status).toBe(409);
    expect(await load.json()).toMatchObject({ reason: 'broken' });

    const save = await request(`/api/app/cartoons/${id}/content`, {
      method: 'PUT',
      cookie: owner,
      json: {
        revision: 3,
        editor: crypto.randomUUID(),
        content: { version: CARTOON_VERSION, scenes: [] },
      },
    });
    expect(save.status).toBe(409);
    expect(await save.json()).toMatchObject({ reason: 'broken' });
  });

  it('clears the mark of a cartoon that was fixed by hand to the latest version', async () => {
    const id = await insert({ version: 'x', scenes: [] });
    await upgradeCartoons(converters);
    expect((await stored(id)).contentBroken).toBe(true);
    const fixed = { version: CARTOON_VERSION, scenes: [] };
    await sql`UPDATE cartoons SET content = ${sql.json(fixed)} WHERE id = ${id}`;
    await upgradeCartoons(converters);
    const row = await stored(id);
    expect(row.contentBroken).toBe(false);
    expect(row.content).toEqual(fixed);
  });
});
