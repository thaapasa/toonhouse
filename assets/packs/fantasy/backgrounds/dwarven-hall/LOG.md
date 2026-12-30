# Dwarven hall: work log

A hall in a cave with giant pillars, braziers, crystals, a gate at the top of
stairs and a bridge over a chasm. The layers are cut from one flat picture,
`picture.prompt.json`, seed 202. The hall is indoor and has no windows, so no
sky shows.

## Layers

| Layer        | Depth | What it is                                                     |
| ------------ | ----- | -------------------------------------------------------------- |
| `far.svg`    | 0.5   | the blue rock wall behind the chasm                            |
| `middle.svg` | 0.8   | the bridge over the chasm                                      |
| `ground.svg` | 1     | the floor, the stairs, the gate, the pillars and the near rock |
| `front.svg`  | 1     | the face of the rock at the bottom right                       |

## How the layers were made

The ground is the picture with the opening of the chasm cut out. `hall-clear`,
the picture without the pillars, gives the bridge, and its mirror picture makes
the bridge longer behind the rock at both ends. `hall-far` is only the rock
wall.

The gate was almost black, so `cut.py` makes it lighter and browner. The trace
gets the colors of the gate and of the small flames in `extra`, because they
cover too little of the picture to be picked.

All layers are traced. The redraw was tried only for the castle.

## Size of the actors

A person is 0.52 times as tall as the distance of the feet below the horizon,
which fits the steps, the braziers and the gate.

## Redo it

The pictures aren't in the repo. They are in
`$AGENTS_DIR/scratch/toonhouse/fantasy-pack-2026-12-31/backgrounds/`, with the
approved pictures in `src/` and the edits in `gen/`. The `.prompt.json` files
here have the prompts and the seeds. To make the layers again, run from the repo
root:

```sh
MISE_ENV=art mise exec -- uv run --script assets/packs/fantasy/backgrounds/dwarven-hall/cut.py $AGENTS_DIR/scratch/toonhouse/fantasy-pack-2026-12-31/backgrounds/
```

`cut.py` has the cuts and the trace settings of each layer, and
`../tools/layers.py` has the shared steps. See "Cutting a flat picture" in
[assets/CLAUDE.md](../../../../CLAUDE.md).

## What could be better

- An actor on top of the stairs gets smaller than one at their foot, because the
  size depends only on y.
- The flames don't move.
