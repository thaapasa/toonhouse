// The drawing of a character or a prop, in the colors and the pieces that the
// user picked, to put inside an `<svg>`. Its ground point is at the origin. It
// shows once the SVG files of its asset have loaded.
import type {
  ClipFrame,
  ColorChoice,
  Face,
  PieceChoice,
} from '@toonhouse/model';
import {
  colorRig,
  drawRig,
  presetColors,
  presetPatterns,
  restClip,
  RESTING_FACE,
} from '@toonhouse/renderer';
import { Drawing, PartSymbols } from '@toonhouse/stage';
import { memo, useMemo } from 'react';

import { pieceAsset, type RigAsset } from '../library/index.ts';
import { loadedSources, useSources } from '../library/sources.ts';

const NO_COLORS: ColorChoice = {};

export const RigFigure = memo(function RigFigure(props: {
  /** The asset as the library has it, in its default pieces. */
  asset: RigAsset;
  colors?: ColorChoice | undefined;
  pieces?: PieceChoice | undefined;
  /** Makes the ids of the symbols unique on the page. */
  prefix: string;
  /** The moment of a clip to draw. By default, the figure stands still. */
  frame?: ClipFrame;
  facing?: 1 | -1;
  face?: Face;
}) {
  const { prefix, facing = 1, face = RESTING_FACE } = props;
  const asset = pieceAsset(props.asset, props.pieces);
  const choice = props.colors ?? NO_COLORS;
  const { rig } = asset;
  const colors = useMemo(() => presetColors(rig, choice), [rig, choice]);
  const patterns = useMemo(() => presetPatterns(rig, choice), [rig, choice]);
  useSources([asset.files]);
  const sources = loadedSources(asset.files);
  if (!sources) return null;
  const frame = props.frame ?? restClip(rig.kind).frameAt(0);
  const { node } = drawRig(colorRig(rig, colors), frame, { facing, face });
  return (
    <>
      <PartSymbols
        prefix={prefix}
        sources={sources}
        colors={colors}
        patterns={patterns}
      />
      <Drawing
        node={node}
        prefix={prefix}
        art={{ sources, colors, patterns }}
      />
    </>
  );
});
