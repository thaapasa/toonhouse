import { CartoonContent } from '@toonhouse/api';
import {
  CARTOON_VERSION,
  type Converter,
  CONVERTERS,
  upgradeContent,
} from '@toonhouse/model';

import { sql } from '../db.ts';

/**
 * Upgrades every cartoon that has an older version of the format, and saves
 * it. The revision and the editor of the content stay, so that an open editor
 * that saves the old version gets 409 for the version and loads the new web
 * app. A cartoon that fails to upgrade gets marked as broken, and the server
 * tries it again at the next startup.
 */
export async function upgradeCartoons(
  converters: Record<number, Converter> = CONVERTERS,
  latest: number = CARTOON_VERSION,
): Promise<{ upgraded: number; broken: number }> {
  const rows = await sql<{ id: string; content: unknown; version: number }[]>`
    SELECT id, content, (content->>'version')::int AS version FROM cartoons
    WHERE (content->>'version')::int < ${latest}
  `;
  let upgraded = 0;
  let broken = 0;
  for (const row of rows) {
    try {
      const content = CartoonContent.parse(
        upgradeContent(row.content, converters, latest),
      );
      // The check of the version keeps a save that came in meanwhile.
      await sql`
        UPDATE cartoons SET content = ${sql.json(content)}, content_broken = false
        WHERE id = ${row.id} AND (content->>'version')::int = ${row.version}
      `;
      upgraded++;
    } catch (e) {
      broken++;
      console.error(`Could not upgrade cartoon ${row.id}:`, e);
      await sql`UPDATE cartoons SET content_broken = true WHERE id = ${row.id}`;
    }
  }
  if (rows.length) {
    console.log(`Upgraded ${upgraded} cartoons, ${broken} broken`);
  }
  return { upgraded, broken };
}
