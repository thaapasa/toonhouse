import type { ClipId } from '@toonhouse/model';
import type { ComponentType } from 'react';

import {
  BowIcon,
  CheerIcon,
  CrouchIcon,
  DanceIcon,
  FlapIcon,
  HopIcon,
  JumpIcon,
  KneelIcon,
  LaughIcon,
  LookoutIcon,
  PeckIcon,
  RunIcon,
  RustleIcon,
  SitIcon,
  StandIcon,
  WalkIcon,
  WaveIcon,
} from '../components/icons.tsx';

export const CLIP_ICONS: Record<ClipId, ComponentType> = {
  idle: StandIcon,
  walk: WalkIcon,
  wave: WaveIcon,
  peck: PeckIcon,
  flap: FlapIcon,
  hop: HopIcon,
  lookout: LookoutIcon,
  rustle: RustleIcon,
  bow: BowIcon,
  sit: SitIcon,
  crouch: CrouchIcon,
  dance: DanceIcon,
  run: RunIcon,
  jump: JumpIcon,
  cheer: CheerIcon,
  laugh: LaughIcon,
  kneel: KneelIcon,
};

/** The colors of the actions of each clip on the timeline. */
export const CLIP_COLORS: Record<ClipId, string> = {
  idle: '#4a4d57',
  walk: '#8db4f0',
  wave: '#e6c36e',
  peck: '#d9b38c',
  flap: '#b9a3e8',
  hop: '#9ccb8b',
  lookout: '#8fd0c9',
  rustle: '#9ccb8b',
  bow: '#d9a0b8',
  sit: '#a9b7c9',
  crouch: '#b5b58a',
  dance: '#e39a7c',
  run: '#7fa0e6',
  jump: '#86c79b',
  cheer: '#efb06a',
  laugh: '#e8d07a',
  kneel: '#a7a3cf',
};
