import type { ClipId } from '@toonhouse/model';
import type { ComponentType } from 'react';

import {
  BowIcon,
  CrouchIcon,
  DanceIcon,
  FlapIcon,
  HopIcon,
  LookoutIcon,
  PeckIcon,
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
};
