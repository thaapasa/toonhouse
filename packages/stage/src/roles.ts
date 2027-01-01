// Which color roles a drawing uses.
import type { ColorSetting, Rig } from '@toonhouse/model';

import type { PartSources } from './bent.ts';

const CLASS = /\sclass="([^"]*)"/g;

// The editor asks on each frame that it plays, and the SVG texts stay the same.
const rolesOf = new WeakMap<PartSources, Set<string>>();

/** The roles of the paths in the SVG layers. */
function pathRoles(sources: PartSources): Set<string> {
  let roles = rolesOf.get(sources);
  if (!roles) {
    roles = new Set(
      Object.values(sources)
        .flatMap((svg) => [...svg.matchAll(CLASS)])
        .flatMap(([, names = '']) => names.split(/\s+/))
        .filter((name) => name.startsWith('c-'))
        .map((name) => name.slice(2)),
    );
    rolesOf.set(sources, roles);
  }
  return roles;
}

/**
 * Whether a color setting changes anything in a jointed character: a path in
 * its SVG layers, or something that the renderer draws. A setting can lose all
 * of its roles when the user picks another piece, such as a hat without a band.
 */
export function colorsSomething(
  setting: ColorSetting,
  rig: Extract<Rig, { kind: 'jointed' }>,
  sources: PartSources,
): boolean {
  const paths = pathRoles(sources);
  const drawn = new Set(
    Object.keys(rig.colors).map((key) => rig.colorRoles?.[key] ?? key),
  );
  return setting.presets.some((p) =>
    Object.keys(p.colors).some((role) => paths.has(role) || drawn.has(role)),
  );
}
