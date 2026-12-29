import { CartoonContent } from '@toonhouse/api';
import {
  CARTOON_VERSION,
  type Converter,
  CONVERTERS,
  upgradeContent,
} from '@toonhouse/model';

import { sql } from '../db.ts';

// The version of the content, or null if it isn't a number. A cast of a
// version that isn't a number would fail the whole query.
const VERSION = sql`
  CASE WHEN jsonb_typeof(content->'version') = 'number'
    THEN (content->>'version')::numeric END
`;

/**
 * Upgrades every cartoon that has an older version of the format, and saves
 * it. The revision and the editor of the content stay, so that an open editor
 * that saves the old version gets 409 for the version and loads the new web
 * app. A cartoon that fails to upgrade gets marked as broken, and the server
 * tries it again at the next startup. A broken cartoon that the developer has
 * fixed by hand loses its mark then, also when it is at the latest version.
 */
export async function upgradeCartoons(
  converters: Record<number, Converter> = CONVERTERS,
  latest: number = CARTOON_VERSION,
): Promise<{ upgraded: number; broken: number }> {
  const rows = await sql<
    { id: string; content: unknown; version: string | null }[]
  >`
    SELECT id, content, ${VERSION} AS version FROM cartoons
    WHERE ${VERSION} IS NULL OR ${VERSION} < ${latest} OR content_broken
  `;
  let upgraded = 0;
  let broken = 0;
  for (const row of rows) {
    try {
      const content = CartoonContent.parse(
        upgradeContent(row.content, converters, latest),
      );
      // The check of the version keeps a save that came in meanwhile. A broken
      // cartoon can't be saved, so its content stays as it was read.
      await sql`
        UPDATE cartoons SET content = ${sql.json(content)}, content_broken = false
        WHERE id = ${row.id} AND ${VERSION} IS NOT DISTINCT FROM ${row.version}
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
