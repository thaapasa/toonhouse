import type { ColorSetting, JointedRig } from '@toonhouse/model';
import { describe, expect, it } from 'vitest';

import { colorsSomething } from './roles.ts';

const setting = (role: string): ColorSetting => ({
  id: role,
  presets: [{ id: 'red', colors: { [role]: '#ff0000' } }],
});
const rig = {
  colors: { lid: '#ffffff', iris: '#0000ff' },
  colorRoles: { lid: 'skin' },
} as unknown as JointedRig;
const sources = { head: '<path class="big c-hat-band" d=""/>' };

describe('colorsSomething', () => {
  it('finds the roles of the paths and of what the renderer draws', () => {
    for (const role of ['hat-band', 'skin', 'iris'])
      expect(colorsSomething(setting(role), rig, sources)).toBe(true);
  });

  it('is false for a role that nothing uses', () => {
    for (const role of ['hat', 'band', 'lid'])
      expect(colorsSomething(setting(role), rig, sources)).toBe(false);
  });
});
