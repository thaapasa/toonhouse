// The lengths of the clips of the jointed characters, in seconds.
import type { ClipId } from '@toonhouse/model';

import {
  BOW_DURATION,
  CHEER_DURATION,
  DANCE_DURATION,
  IDLE_DURATION,
  JUMP_DURATION,
  LAUGH_DURATION,
  WAVE_DURATION,
} from './motions.ts';
import { WALK_DURATION } from './walk.ts';

const LENGTHS: Partial<Record<ClipId, number>> = {
  walk: WALK_DURATION,
  wave: WAVE_DURATION,
  bow: BOW_DURATION,
  dance: DANCE_DURATION,
  run: WALK_DURATION,
  jump: JUMP_DURATION,
  cheer: CHEER_DURATION,
  laugh: LAUGH_DURATION,
};

export const clipLength = (motion: ClipId): number =>
  LENGTHS[motion] ?? IDLE_DURATION;
