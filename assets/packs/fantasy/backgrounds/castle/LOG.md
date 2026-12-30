# Castle: work log

A broad dirt road winds over a green meadow to a castle on a hill. The layers
are cut from one flat picture, `picture.prompt.json`, seed 201.

## Layers

| Layer        | Depth | What it is                                              |
| ------------ | ----- | ------------------------------------------------------- |
| `far.svg`    | 0.15  | pale hills                                              |
| `middle.svg` | 0.75  | the castle hill with the castle and the end of the road |
| `ground.svg` | 1     | the meadow and the road, up to a crest at y ≈ 630       |
| `front.svg`  | 1     | the stone wall at the right and a boulder at the left   |

## How the layers were made

The far hills come from `castle-far`, an edit of the picture without the castle
hill. The ground behind the wall and the boulder comes from `castle-clean`.

The ground is cut from the castle hill along a drawn crest that crosses the road
where it is narrow. Both layers have the road on both sides of the cut, so the
road looks whole in the full view, and seems to go behind the crest when the
camera pans.

The boulder stood on the meadow in the picture. It is moved down to the bottom
of the frame, because the front layer covers every actor, also one that stands
nearer to the camera than the boulder.

All layers are traced. The middle and the ground were also redrawn with 14
colors. The redraw lost the battlements and the door, and it was larger: 203 kB
against 121 kB for the middle, and 628 kB against 115 kB for the ground.

`cut.py` adds large patches in a second green and small tufts to the meadow,
because the faint tufts of the picture got lost in the trace.

## Size of the actors

A person is 0.85 times as tall as the distance of the feet below the horizon.
The castle is far away, so the gate is no measure for an actor.

## Redo it

The pictures aren't in the repo. They are in
`$AGENTS_DIR/scratch/toonhouse/fantasy-pack-2026-12-31/backgrounds/`, with the
approved pictures in `src/` and the edits in `gen/`. The `.prompt.json` files
here have the prompts and the seeds. To make the layers again, run from the repo
root:

```sh
MISE_ENV=art mise exec -- uv run --script assets/packs/fantasy/backgrounds/castle/cut.py $AGENTS_DIR/scratch/toonhouse/fantasy-pack-2026-12-31/backgrounds/
```

`cut.py` has the cuts and the trace settings of each layer, and
`../tools/layers.py` has the shared steps. See "Cutting a flat picture" in
[assets/CLAUDE.md](../../../../CLAUDE.md).

## What could be better

- An actor on the castle hill slides against it when the camera pans, because
  the hill isn't on the ground layer.
