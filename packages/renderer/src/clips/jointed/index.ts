// The clips of the jointed characters. A clip only names its motion and the
// time in it, because the pose depends on the proportions of the rig. The
// motions are in `jointed/motions.ts`.
import type { Clip, ClipId, JointedFrame } from '@toonhouse/model';

import { blinkAt } from '../../face.ts';
import { clipLength } from '../../jointed/time.ts';
import { JOINTED_RUN_SPEED, JOINTED_WALK_SPEED } from '../../jointed/walk.ts';

export { JOINTED_WALK_SPEED };

function clip(
  id: ClipId,
  blinks: readonly number[],
  { loops = true, speed = 0 } = {},
): Clip<JointedFrame> {
  const duration = clipLength(id);
  return {
    id,
    kind: 'jointed',
    duration,
    loops,
    frameAt: (t) => ({
      kind: 'jointed',
      pose: {
        motion: id,
        cycle: loops
          ? (((t / duration) % 1) + 1) % 1
          : Math.min(Math.max(t / duration, 0), 1),
      },
      blink: blinkAt(t, blinks),
      travel: speed * t,
    }),
  };
}

/** The clips of a jointed character, in the order the apps list them. */
export const JOINTED_CLIPS: readonly Clip<JointedFrame>[] = [
  clip('idle', [1.3, 3.1]),
  clip('walk', [0.9, 2.6], { speed: JOINTED_WALK_SPEED }),
  clip('wave', [2.85]),
  clip('bow', [0.5, 2.4], { loops: false }),
  clip('sit', [0.8, 2.9]),
  clip('crouch', [1.6, 3.4]),
  clip('dance', [0.7, 2.2, 3.6]),
  clip('run', [1.1, 3.2], { speed: JOINTED_RUN_SPEED }),
  clip('jump', [1.1], { loops: false }),
  clip('cheer', [1.3]),
  clip('laugh', [0.6, 1.9]),
  clip('kneel', [1.2, 3]),
];
