# Village: work log

A village square with an inn, a well, cobbles and a road to the houses and the
church farther away. The layers are cut from one flat picture,
`picture.prompt.json`, seed 202.

## Layers

| Layer        | Depth | What it is                                                               |
| ------------ | ----- | ------------------------------------------------------------------------ |
| `far.svg`    | 0.2   | the church on its hill, with small pale trees                            |
| `middle.svg` | 0.6   | the trees and the small red-roofed house behind the crest                |
| `ground.svg` | 1     | the square with the inn, the well, the blue-roofed house and the cottage |

## How the layers were made

The houses with a path to the door are on the ground layer, so that an actor can
stand at the door without sliding. `village-clear` shows what is behind the inn
and the cottage, and `village-mid`, an edit of `village-clear`, what is behind
the blue-roofed house. The far layer comes from `village-far`. The model left
the inn there, so its part of the hills is the right part turned around.

All layers are traced. The redraw was tried only for the castle.

## Size of the actors

The size comes from the doors: a person is a little shorter than the door of the
inn (y ≈ 740) and the door of the cottage (y ≈ 550). The factor is 0.53 times
the distance below the horizon.

## Redo it

The pictures aren't in the repo. They are in
`$AGENTS_DIR/scratch/toonhouse/fantasy-pack-2026-12-31/backgrounds/`, with the
approved pictures in `src/` and the edits in `gen/`. The `.prompt.json` files
here have the prompts and the seeds. To make the layers again, run from the repo
root:

```sh
MISE_ENV=art mise exec -- uv run --script assets/packs/fantasy/backgrounds/village/cut.py $AGENTS_DIR/scratch/toonhouse/fantasy-pack-2026-12-31/backgrounds/
```

`cut.py` has the cuts and the trace settings of each layer, and
`../tools/layers.py` has the shared steps. See "Cutting a flat picture" in
[assets/CLAUDE.md](../../../../CLAUDE.md).

## What could be better

- The panes of the upper windows of the inn are dark and uneven.
- There is no front layer, since nothing in the picture stands at the bottom
  edge.
