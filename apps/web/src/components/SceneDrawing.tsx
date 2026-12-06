// The frame of a scene, as its camera sees it. It goes inside an `<svg>` with
// the viewBox of the background frame.
//
// In the editor, the frame is drawn on the ground layer instead, from
// `sceneFrame` with the `ground` option. The viewBox can be larger than the
// view of the camera, and then what is outside it shows dimmer.
//
// Each asset shows once its SVG files have loaded. Until then, the drawing
// leaves it out, so that the user doesn't see the limbs of a character
// without its body.
import type { RoleColors, RolePatterns, Scene } from '@toonhouse/model';
import {
  type Bounds,
  cameraBounds,
  type DrawNode,
  type SceneFrame,
} from '@toonhouse/renderer';
import {
  actorPrefix,
  Drawing,
  type PartSources,
  PartSymbols,
  type PartTints,
  partTints,
} from '@toonhouse/stage';
import { useMemo } from 'react';

import {
  backgroundAsset,
  rigAsset,
  sceneFiles,
  SKY_FILES,
} from '../library/index.ts';
import { loadedSources, useSources } from '../library/sources.ts';

/** A rectangle as SVG path data. */
const rectPath = (r: Bounds) =>
  `M${r.x} ${r.y}h${r.width}v${r.height}h${-r.width}z`;

/** The drawing without the groups of the actors in `ids`. */
function leaveOut(node: DrawNode, ids: ReadonlySet<string>): DrawNode {
  if (node.type !== 'group' || ids.size === 0) return node;
  return {
    ...node,
    children: node.children
      .filter((c) => !(c.type === 'group' && c.actor && ids.has(c.actor)))
      .map((c) => leaveOut(c, ids)),
  };
}

export function SceneDrawing(props: {
  scene: Scene;
  /** The frame to draw, from `sceneFrame`. With `offstage`, it is on the ground layer. */
  frame: SceneFrame;
  /** Makes the ids of the symbols unique on the page. */
  prefix: string;
  /**
   * Draws the scene on the ground layer, with what is outside the view of the
   * camera too, dimmer, as far as these bounds go. So the user can place
   * actors there before they come in. The player leaves it out.
   */
  offstage?: Bounds;
}) {
  const { frame, prefix } = props;
  const bg = frame.background;
  useSources(sceneFiles(props.scene));
  const bgAsset = backgroundAsset(props.scene.background);
  const bgSources = bgAsset && loadedSources(bgAsset.files);
  const skySources = loadedSources(SKY_FILES);
  const actors: { id: string; sources: PartSources; paint: string }[] = [];
  const waiting = new Set<string>();
  for (const { actor, colors, patterns } of frame.actors) {
    const asset = rigAsset(actor.asset);
    const sources = asset && loadedSources(asset.files);
    if (sources)
      actors.push({
        id: actor.id,
        sources,
        paint: JSON.stringify({ colors, patterns }),
      });
    else waiting.add(actor.id);
  }
  const node = leaveOut(frame.node, waiting);
  const tints = partTints(node, prefix);
  const view = props.offstage
    ? cameraBounds(bg, frame.camera)
    : { x: 0, y: 0, width: bg.width, height: bg.height };
  return (
    <>
      {skySources && (
        <PartSymbols prefix={prefix} sources={skySources} tints={tints} />
      )}
      {bgSources && (
        <PartSymbols prefix={prefix} sources={bgSources} tints={tints} />
      )}
      {actors.map(({ id, sources, paint }) => (
        <ActorSymbols
          key={id}
          prefix={actorPrefix(prefix, id)}
          sources={sources}
          paint={paint}
          tints={tints}
        />
      ))}
      <clipPath id={`${prefix}-frame`}>
        <rect {...(props.offstage ?? view)} />
      </clipPath>
      <g clipPath={`url(#${prefix}-frame)`}>
        <Drawing node={node} prefix={prefix} />
      </g>
      {props.offstage && (
        // A shade over what is outside the view of the camera, with a hole for
        // the view. A mask would look the same, but Safari draws a masked
        // group into an image on the CPU, which grows with the zoom and makes
        // a pinch slow. The shade lets the touches through, so the dim actors
        // stay selectable.
        <path
          className="offstage-shade"
          fillRule="evenodd"
          d={`${rectPath(props.offstage)}${rectPath(view)}`}
        />
      )}
      <Drawing node={frame.bubbleNode} prefix={prefix} />
    </>
  );
}

/**
 * The parts of an actor in its colors. The frame gives new color objects in
 * every frame, so they come in as JSON text, and the parts are parsed again
 * only when the colors change.
 */
function ActorSymbols(props: {
  prefix: string;
  sources: PartSources;
  /** The colors and the patterns of the roles as JSON. */
  paint: string;
  tints: PartTints;
}) {
  const { colors, patterns } = useMemo(
    () =>
      JSON.parse(props.paint) as {
        colors: RoleColors;
        patterns: RolePatterns;
      },
    [props.paint],
  );
  return (
    <PartSymbols
      prefix={props.prefix}
      sources={props.sources}
      colors={colors}
      patterns={patterns}
      tints={props.tints}
    />
  );
}
