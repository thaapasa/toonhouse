// A character or a prop standing still, in the colors and the pieces that the
// user picked.
// The picture shows once the SVG files of its asset have loaded.
import type { ColorChoice, PartId, PieceChoice } from '@toonhouse/model';
import {
  type Bounds,
  colorRig,
  type DrawNode,
  drawRig,
  partBounds,
  presetColors,
  presetPatterns,
  restClip,
} from '@toonhouse/renderer';
import { Drawing, PartSymbols } from '@toonhouse/stage';
import { memo, useMemo } from 'react';

import { pieceAsset, type RigAsset } from '../library/index.ts';
import { loadedSources, useSources } from '../library/sources.ts';

const NO_COLORS: ColorChoice = {};

/** The box around the parts in `parts`, or null if the drawing has none. */
function boxOf(node: DrawNode, parts: readonly PartId[]): Bounds | null {
  const only = (n: DrawNode): DrawNode[] => {
    if (n.type === 'group')
      return [{ ...n, children: n.children.flatMap(only) }];
    return 'part' in n && parts.includes(n.part) ? [n] : [];
  };
  return partBounds({ type: 'group', children: only(node) });
}

interface Props {
  /** The asset as the library has it, in its default pieces. */
  asset: RigAsset;
  colors?: ColorChoice | undefined;
  pieces?: PieceChoice | undefined;
  /** Shows only the area of these parts instead of the whole drawing. */
  focus?: readonly PartId[];
  /** Makes the ids of the symbols unique on the page. */
  prefix: string;
  className?: string;
}

/**
 * Whether the picture stays the same. The editor makes new objects for the
 * settings on each frame that it plays, and without this every frame would
 * parse the SVG files again.
 */
const sameProps = (
  { asset: a, ...was }: Props,
  { asset: b, ...now }: Props,
): boolean => a === b && JSON.stringify(was) === JSON.stringify(now);

export const RigPicture = memo(function RigPicture(props: Props) {
  const asset = pieceAsset(props.asset, props.pieces);
  const choice = props.colors ?? NO_COLORS;
  const { rig } = asset;
  const colors = useMemo(() => presetColors(rig, choice), [rig, choice]);
  const patterns = useMemo(() => presetPatterns(rig, choice), [rig, choice]);
  const frame = restClip(rig.kind).frameAt(0);
  const node = drawRig(colorRig(rig, colors), frame, { facing: 1 }).node;
  const b = (props.focus && boxOf(node, props.focus)) ??
    partBounds(node) ?? { x: 0, y: 0, width: 1, height: 1 };
  useSources([asset.files]);
  const sources = loadedSources(asset.files);
  return (
    <svg
      className={props.className ?? 'library-picture'}
      viewBox={`${b.x} ${b.y} ${b.width} ${b.height}`}
      aria-hidden
    >
      {sources && (
        <>
          <PartSymbols
            prefix={props.prefix}
            sources={sources}
            colors={colors}
            patterns={patterns}
          />
          <Drawing
            node={node}
            prefix={props.prefix}
            art={{ sources, colors, patterns }}
          />
        </>
      )}
    </svg>
  );
}, sameProps);
