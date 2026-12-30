# Props of the fantasy pack

This log covers all the props of the pack, because one script makes them all.
Each prop has its rig in `rig.json` and its Linocut configs in `redraw/`.

## Sources

The images come from the Qwen Image 2.1 Turbo model, all with seed 501.
`prompts/` has the settings and the full prompt of each sheet. A sheet has one
to four objects on a transparent background.

The generated images are not in the repo. They are in
`$AGENTS_DIR/scratch/toonhouse/fantasy-pack-2026-12-31/props/sheets/`, which is
not backed up.

`specs.py` names the piece that each part comes from. These pieces have no prop:

- the oil lantern of `vessels`, the first bow of `archery` and the ornate throne
  of `seats`: `redo1` and `redo2` have simpler ones
- the shield of `redo1` and the rope of `redo2`
- the leaf clumps of `birch`: `birch-leaves` has better ones

## Size and lines

- One meter is 457 units, so an adult of 1.75 m is 800 units tall.
- The smallest things to hold, such as the key and the apple, are a little
  larger than in reality, so that you can recognize them in a scene.
- The outline is 4 units wide and the lines inside are 2.7 units. Small props
  have slightly thinner lines.

## How the props are made

1. `crop.py` cuts the sheets into numbered pieces and runs `linocut init` on
   each. Its docstring has the command.
2. `specs.py` has the size, the color roles, the bones, the grips and the color
   settings of each prop. `colors.py` has the colors of the materials and their
   presets, so that the wood of a chair has the same presets as the wood of a
   cart.
3. `build.py` makes a flat picture of each part with one color for each role,
   redraws it with Linocut, and writes `rig.json`. SVGO must be on the `PATH`:

   ```sh
   PATH=$PWD/node_modules/.bin:$PATH MISE_ENV=art mise exec -- uv run --script \
     assets/packs/fantasy/props/tools/build.py <crops> [<prop>...]
   ```

4. Run `pnpm format`, because `build.py` doesn't format `rig.json` as Prettier
   does.

`build.py` overwrites `rig.json`, so change `specs.py` and not the rig.

## Choices

- The image model draws lines of a different width in each sheet, and scaling a
  key and a table to their real sizes makes the difference larger. `build.py`
  therefore draws the outline and the inner lines again with a fixed width.
- The sword, the dagger, the axe, the hammer, the arrow and the bow lie on the
  ground. The staff, the spear, the torch and the shield stand upright.
- The angle of a grip is the direction from the grip to the working end of the
  prop. It is 0 when that end points up, and it grows clockwise. A sword that
  lies with its blade to the right has 90.
- The pivot of the rug is on its far edge. A scene draws the actors in the order
  of their `y`, so the things that stand on the rug are drawn in front of it.
- The shield has a chevron painted over the cross of the source image, so that
  its emblem is neutral.
- The pine is one piece in its sheet. `specs.py` cuts it into four tiers that
  sway separately.
- The flames and the cloth of the banner have their own bones and move in the
  `rustle` clip.
