# Tavern: work log

An empty room of an inn with a fireplace, a door, two windows and a bare plank
floor. The user furnishes it with props. The picture is `picture.prompt.json`,
seed 301. Seed 302 was not used.

## Layers

| Layer        | Depth | What it is                                     |
| ------------ | ----- | ---------------------------------------------- |
| `far.svg`    | 0.5   | low green hills outside, drawn by hand         |
| `ground.svg` | 1     | the whole room, with the window panes as holes |

## How the layers were made

The room is one layer, because its walls and its floor meet. The panes are cut
out as rectangles, and `cut.py` draws new lead lines over them as strokes,
because the lines in the picture were uneven. It also makes the floor lighter
and warmer.

The room is traced. `far.svg` is written by hand, so `cut.py` doesn't make it.
At noon the sun is behind the wall between the windows.

## Size of the actors

A person is a little shorter than the door at the back wall. The room is drawn
from close by, so by the true perspective a person at the front would fill most
of the frame. The horizon is set above the frame instead, so that people grow
only by about half from the back wall to the front.

## Redo it

The pictures aren't in the repo. They are in
`$AGENTS_DIR/scratch/toonhouse/fantasy-pack-2026-12-31/backgrounds/`, with the
approved pictures in `src/` and the edits in `gen/`. The `.prompt.json` files
here have the prompts and the seeds. To make the layers again, run from the repo
root:

```sh
MISE_ENV=art mise exec -- uv run --script assets/packs/fantasy/backgrounds/tavern/cut.py $AGENTS_DIR/scratch/toonhouse/fantasy-pack-2026-12-31/backgrounds/
```

`cut.py` has the cuts and the trace settings of each layer, and
`../tools/layers.py` has the shared steps. See "Cutting a flat picture" in
[assets/CLAUDE.md](../../../../CLAUDE.md).

## What could be better

- The floor starts at y ≈ 700, so it is less deep than the outdoor grounds.
- The fire doesn't move.
