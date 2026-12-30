# Ruins: work log

A mountain pasture with a ruined tower and a broken arch, and a trail that
zigzags up to them. The layers are cut from one flat picture,
`picture.prompt.json`, seed 201.

## Layers

| Layer        | Depth | What it is                                         |
| ------------ | ----- | -------------------------------------------------- |
| `far.svg`    | 0.15  | snowy mountains                                    |
| `middle.svg` | 0.7   | two pines and rocks on a low hill                  |
| `ground.svg` | 1     | the pasture with the trail, the tower and the arch |
| `front.svg`  | 1     | the big rock and the grass at the bottom left      |

## How the layers were made

The tower had a whole roof in the picture. `ruins-tower` is an edit that breaks
its top and takes away the roof and the door, and only the region of the tower
comes from it. `ruins-far` gives the mountains behind the hill.

The pines stand on a hill of their own behind the crest. `cut.py` adds large
patches in a second green and small tufts to the pasture, as for the castle.

All layers are traced. The redraw was tried only for the castle.

## Size of the actors

The size comes from the doorway of the tower: a person is a little shorter than
it. The factor is 0.72 times the distance below the horizon.

## Redo it

The pictures aren't in the repo. They are in
`$AGENTS_DIR/scratch/toonhouse/fantasy-pack-2026-12-31/backgrounds/`, with the
approved pictures in `src/` and the edits in `gen/`. The `.prompt.json` files
here have the prompts and the seeds. To make the layers again, run from the repo
root:

```sh
MISE_ENV=art mise exec -- uv run --script assets/packs/fantasy/backgrounds/ruins/cut.py $AGENTS_DIR/scratch/toonhouse/fantasy-pack-2026-12-31/backgrounds/
```

`cut.py` has the cuts and the trace settings of each layer, and
`../tools/layers.py` has the shared steps. See "Cutting a flat picture" in
[assets/CLAUDE.md](../../../../CLAUDE.md).

## What could be better

- The pasture has only grass and the trail, with few other materials.
