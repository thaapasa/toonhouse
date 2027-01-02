// A character or a prop standing still, in the colors and the pieces that the
// user picked.
// The picture shows once the SVG files of its asset have loaded.
import type { ColorChoice, PartId, PieceChoice } from '@toonhouse/model';
import {
  type Bounds,
  type DrawNode,
  drawRig,
  partBounds,
  restClip,
} from '@toonhouse/renderer';
import { memo } from 'react';

import { pieceAsset, type RigAsset } from '../library/index.ts';
import { RigFigure } from './RigFigure.tsx';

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
  const { rig } = pieceAsset(props.asset, props.pieces);
  const node = drawRig(rig, restClip(rig.kind).frameAt(0), { facing: 1 }).node;
  const b = (props.focus && boxOf(node, props.focus)) ??
    partBounds(node) ?? { x: 0, y: 0, width: 1, height: 1 };
  return (
    <svg
      className={props.className ?? 'library-picture'}
      viewBox={`${b.x} ${b.y} ${b.width} ${b.height}`}
      aria-hidden
    >
      <RigFigure
        asset={props.asset}
        colors={props.colors}
        pieces={props.pieces}
        prefix={props.prefix}
      />
    </svg>
  );
}, sameProps);
