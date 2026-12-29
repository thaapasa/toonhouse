import { CARTOON_VERSION } from './cartoon.ts';
import { talkActionsToSpans } from './converters.ts';

/** Saved content as plain JSON, of any version of the format. */
export type JsonObject = { [key: string]: unknown };

/**
 * Changes content of one version of the format into the next version. It
 * gets plain JSON and sets the new `version` itself. The schema checks the
 * result after the last converter, so a converter can trust only the version.
 */
export type Converter = (content: JsonObject) => JsonObject;

/**
 * The converters by the version that they convert from. A cartoon at version
 * 1 goes through each converter in turn up to `CARTOON_VERSION`.
 */
export const CONVERTERS: Record<number, Converter> = {
  1: talkActionsToSpans,
};

/**
 * Upgrades saved content to `latest`. Content that is at `latest` already
 * comes back as it is. Throws if the content has no version, has a version
 * newer than `latest`, or if a converter on the way is missing.
 */
export function upgradeContent(
  content: unknown,
  converters: Record<number, Converter> = CONVERTERS,
  latest: number = CARTOON_VERSION,
): JsonObject {
  if (typeof content !== 'object' || content === null) {
    throw new Error('The content is not an object');
  }
  let result = content as JsonObject;
  for (;;) {
    const version = result['version'];
    if (typeof version !== 'number' || !Number.isInteger(version)) {
      throw new Error('The content has no version');
    }
    if (version === latest) return result;
    if (version > latest) {
      throw new Error(
        `The content has version ${version}, newer than ${latest}`,
      );
    }
    const convert = converters[version];
    if (!convert) throw new Error(`No converter from version ${version}`);
    result = convert(result);
    if (result['version'] !== version + 1) {
      throw new Error(
        `The converter from version ${version} gave no version ${version + 1}`,
      );
    }
  }
}
