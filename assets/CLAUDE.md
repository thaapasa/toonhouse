# Assets

This directory holds the graphics of the app. Agents make new graphics by
generating images with AI, redrawing them as SVG and checking the result.

- `examples/`: style references for the art and the UI design. They are not used
  in the app.
- `icons/`: the app icon, `app-icon.svg`: a speech bubble with a play mark,
  without a background.
- `packs/`: the asset packs, one folder each. See "Asset packs" below.
- `sky/`: the sun and the clouds of the asset packs that don't have their own.
  The renderer draws the moon and the stars in code.
- `work/`: scratch files from generating and tracing. Git ignores it.

To make an animated person for the fantasy pack, follow
[jointed-characters.md](jointed-characters.md). For a cutout character, such as
those of the Sunny pack, follow [cutout-toons.md](cutout-toons.md). Both build
on the steps below.

## Asset packs

Every character, prop and background belongs to one asset pack, and it lives in
the folder of its pack:

```
packs/<pack>/
  pack.json
  style.txt
  characters/<name>/
  props/<name>/
  backgrounds/<name>/
  sky/
```

- `pack.json` has `bubbleFont`, the family of the default font of the speech
  bubbles. It must be one of the fonts in `fonts/`.
- `style.txt` is the style prompt of the pack. Put it in every prompt for an
  image of the pack, so that the assets of the pack look alike.
- `sky/` is optional. See "Sky" below.
- Each asset folder has the files of one asset. The app finds the folders by
  themselves.

Each new character and prop needs a category, which groups it in the asset lists
of the editor. Add its id to a category in `apps/web/src/library/categories.ts`.
A new category also needs its name in Finnish and English in
`apps/web/src/i18n/`, under `category.<id>`. A background needs no entry,
because its `indoor` flag sets its category. A new pack needs its name under
`pack.<pack>` in the same translation files. The tests of `apps/web` fail if any
of these is missing.

The id of an asset is `<pack>/<name>`, such as `sunny/raincoat-girl`. Saved
cartoons refer to the assets by this id, so a name can't change later without a
converter. See "Cartoon format versions" in
[ARCHITECTURE.md](../ARCHITECTURE.md).

A name has to be unique among the characters and the props of its pack, because
the studio finds them by the id alone. A background can have the same name as a
character or a prop. Pick a name that still fits when the pack gets more assets
of the same kind. If the pack could get a second one of the same figure, add
what tells them apart, such as `raincoat-girl` and `emo-girl`, or `blond-boy`
instead of `boy`. If a second one is unlikely, the plain name is enough, such as
`duck` or `oak`. Use lowercase English words joined with hyphens. The users
never see the name. They see the name in the translation files, under keys such
as `character.sunny/raincoat-girl`.

In every pack, keep the art simple: a few large shapes, flat fills and an
outline. Simple art keeps the SVG files small, and fine detail looks wrong when
a part bends or stretches in a clip.

To make a new pack, write its style prompt first and try it on one character
before you make the rest. The style lives only in the style prompt. The rest of
the prompt describes the subject and what the tracing needs.

## Fonts

`fonts/` has the fonts of the speech bubbles, with their licenses, and
`fonts/fonts.json` lists them. Pick free fonts, such as ones under the SIL Open
Font License, because the app serves the fonts itself. A font needs the letters
of Finnish. After adding or changing a font, run `pnpm font-metrics`. It saves
the widths of the letters for the renderer, which wraps the text of a bubble
without a browser. A font is part of the library, so keep its id stable.

## Generating images

Images come from [Draw Things](https://drawthings.ai), which runs on the Mac of
the developer. Its HTTP API is on port 7860, and the sandbox reaches it through
a port forward in `airlock.local.toml`.

Check that the API answers before you start. `curl -s localhost:7860/` returns
the current settings of Draw Things as JSON. If the API does not answer, ask the
user to start Draw Things, turn on its HTTP API server, and forward the port.

```sh
pnpm generate-image --prompt-file assets/work/fox.txt --out assets/work/fox.png
```

- The script uses Qwen Image 2.1 Turbo with its recommended settings. Run
  `pnpm generate-image --help` for the options.
- One 640×960 image takes about 50 seconds, and Draw Things makes one image at a
  time. Use `--count` to try several seeds in one run.
- Small images come out plainer and less detailed. Use 640×960 to test a prompt,
  and at least 1024 px on the short side for an image you want to keep.
- The script saves the request next to the image as `<name>.prompt.json`. To
  make the same image again, use the same prompt and seed.
- Write each prompt to a file in `work/`, so that you can change it and run it
  again.
- Look at every generated image before you trace it.

## Writing prompts

These rules come from testing with Qwen Image 2.1 Turbo.

- Make original characters. Don't name existing characters, cartoons or artists.
  Describe the look you want instead.
- Start the prompt with "RGBA image with an alpha channel and a fully
  transparent background". Without it, the image has a white background and a
  ground shadow, and both get traced as shapes.
- For a side view, write "side profile view, facing right, only one eye
  visible". "Three-quarter view" gives a character that faces the front.
- End the prompt with the style prompt of the pack. It should ask for solid
  color fills with no gradients, no texture and no shading, and for an even
  outline around every shape.
- Keep every fill color clearly lighter than the outline. Otherwise a dark fill,
  such as dark green shorts, is hard to tell apart from the outline when the
  image is redrawn.
- For a rig, ask for a "cutout puppet parts sheet" with every piece separate and
  nothing touching. This gives an exploded side view with the head, the torso,
  an arm, the shorts, a leg and a foot as separate pieces. The arm and the leg
  don't come split at the elbow and the knee yet.

## Backgrounds

A background is a stack of layers in `packs/<pack>/backgrounds/<name>/`, one SVG
for each depth, all with the same 2048×1152 frame. The `LOG.md` of each
background lists its layers, their depths and how they were made. The rules
under "Layers" come from making the meadow, the farm and the village.

### Shape of the ground

The meadow, the farm and the village have a ground that fills the bottom of the
frame with almost one color and ends in a straight horizontal line. Don't use
them as a model for new backgrounds. Follow these rules instead:

- Make the area where the actors can walk deep. It starts at the bottom of the
  frame and can reach past the middle, not only a narrow strip at the bottom.
- Draw the scene from the eye level of a standing adult, or only slightly above.
  House walls and doors are seen from the front, and roofs aren't seen from
  above. The characters are drawn from the side, so they look wrong on a ground
  that is seen from high up.
- Don't end the ground in a straight line across the frame. Let it rise and dip,
  and let houses, rocks, roots, bushes or water break its edge.
- Let roads, paths and streams curve, branch and change width. A road can wind
  from the front of the scene to the back.
- Vary the surface with different materials, such as grass, dirt, cobbles, steps
  and puddles, and with ledges or slopes at different heights.
- Leave most of the ground open, both near the camera and far from it, so that
  characters can move and the user can add props. Put the few large things far
  back or at the left and right edges.
- Keep the drawing simple: large calm shapes and few small details. The user
  places separate drawings on top of the background, and they stand out from it
  if it has much more detail than they have.
- Keep a dark scene, such as a forest at night, light enough that the actors
  show everywhere on the ground. Use clear blues and teals instead of black.
- Give a deep ground a `perspective`, so that the actors get smaller as they
  walk up it.

### Layers

- Generate each layer as a wide strip, such as 2048×768, with the transparent
  background sentence. Ask for a "wide panoramic background layer for a
  side-scrolling 2D cartoon" that "runs across the whole width of the image,
  touches the left, right and bottom edges", and say that the image above it is
  fully transparent, with no sky, no sun and no clouds.
- End the prompt with "Empty scene, no figures, no humans, no animals", and
  don't write that characters walk there. Otherwise the image model can draw a
  person in the layer, especially with a style prompt that names a kind of game.
- Add "with no border" for the ground. Without it, the image model often draws
  an outline around the whole strip.
- The content of a strip comes out shorter than the share you ask for. To make
  trees smaller, use a wider strip, such as 2048×512, instead of asking for
  smaller trees.
- At 2048 px wide, round tree crowns can come with dots or smiles that look like
  faces. Write "plain shapes with no faces, no eyes and no marks".
- A large ground area comes out plain green or beige. Ask for scattered tufts,
  flowers or pebbles to give it some detail.
- Put the strip in the frame at a scale and an offset before tracing, with the
  alpha rounded to fully transparent or fully opaque. A far layer that stops
  above the bottom of the frame should repeat its last full row down to the
  bottom, so that no gap opens behind the ground when the camera moves.
- Make far layers paler by mixing their fill colors with the default sky color
  after tracing. The far fields of the farm came out almost as bright as the
  near layers, even though the prompt asked for pale colors.
- Don't draw a sky. The scene has its own sky, which the renderer draws behind
  the layers, so the top of the far layers stays transparent. Set the default
  sky of the background in `sky`, and the path of the sun in `sun`, with its
  ends behind a layer. The sun and the clouds are separate drawings, as "Sky"
  below describes.
- For an indoor background, set `indoor` and leave the windows as holes in the
  layers. The sky and the weather show through them.

### Cutting a flat picture

A background can also start as one flat picture with everything in it, which
shows early whether the scene works. The backgrounds of the fantasy pack are cut
from such pictures. `packs/fantasy/backgrounds/tools/` has the scripts, and the
`cut.py` of each background is an example.

- The image model can edit a picture. `edit-image.py` sends the picture with a
  prompt such as "Remove the two big trees. Keep everything else exactly the
  same.", and the rest comes back almost unchanged. Use it to get what is behind
  a thing, to take things out of a far layer, or to change one thing, such as a
  tower into a ruin.
- Start each edit from the original picture when you can. An edit of an edit
  gets grainy.
- An edit comes back slightly stretched. `align` in `layers.py` moves it onto
  the original. Take only the changed region from the edit, with `patch`.
- To get a mask, compare the picture with the edit that lacks the thing, or pick
  the sky by its color. Asking for one thing on a transparent background worked
  for two trees but gave an empty image for a wall.
- Cut between the ground and the layer behind it along a crest, where the ground
  goes out of sight. If a road crosses the cut, keep the road in both layers, so
  that it seems to go behind the crest when the camera pans.
- Keep a thing that touches the ground, such as a house with a path to its door,
  on the ground layer. On another layer it slides against the actors.
- Fill every layer down to the bottom of the frame, and fill what is hidden
  behind the nearer layers.
- Give the front layer the depth 1. It covers all actors, also those that stand
  nearer to the camera, so put only things in it that reach the bottom edge of
  the frame.
- `trace` in `layers.py` picks the colors itself, traces at twice the size and
  cuts out the holes. `linocut trace` with a palette fills an enclosed hole,
  such as a window, with a color.
- To find gaps, set the sky to magenta and look at the background with the
  camera in each corner, at a zoom of 2 and 4.

To set the `perspective`, measure a door near the camera and one far from it,
and pick the horizon and the size so that a person is a little shorter than
both. An adult is about 800 pixels tall in a rig.

## Sky

Every scene shows a sun and clouds behind its background. If the shared ones in
`sky/` clash with the art of a pack, give the pack its own in
`packs/<pack>/sky/`. Every scene with a background of the pack then uses them,
also in saved cartoons. `packs/fantasy/sky/` is the example.

- `sky.json` lists the drawings: one `sun` and any number of `clouds`. Each has
  its SVG file, the size of its `viewBox` and its `pivot`, which is the middle
  of the sun and the middle of the bottom edge of a cloud. `size` makes a
  drawing wider or narrower than usual, so that a long bank of clouds is wider
  than a small puff.
- Use the color roles `sun` and `sun-rays`, and `cloud` and `cloud-dark` for the
  shaded side of a cloud.
- Match the lines of the backgrounds of the pack. The far layers of the fantasy
  pack have thin lines or none, so its clouds have no outline.
- A pack needs clouds of different shapes, because a scene with many clouds
  shows up to 12 at once.
- Changing the number or the order of the clouds changes which cloud goes where
  in the saved scenes.
- Check the sky at noon, at sunset, at night and with dark clouds. The app
  multiplies the colors of the clouds by a tint, so a shade that is close to the
  color of the sky at noon can get lost.

## Props

A prop that rustles, such as a tree or a bush, is in
`packs/<pack>/props/<name>/`, with its crown in separate pieces on separate
bones. The `LOG.md` of each prop has its prompt, its seed and how its rig is set
up. These rules come from making the trees and the bushes.

- Generate the pieces as a parts sheet at 1280×1024, as for a character: the
  trunk and two to four leaf clumps, or only the clumps for a bush. The pieces
  come in the same style and at the same scale, so the clumps fit the trunk at a
  scale near 1.
- If the trunk has branches, the image model puts the largest clump on top of
  it. Ask for "a bare leafless tree trunk like a tree in winter … standing alone
  with empty space all around it", and for leaf clumps "floating apart from each
  other and from the trunk".
- A spruce comes out well as a trunk that tapers to a point and three triangular
  tiers with a zigzag lower edge.
- For a bush, ask for clumps "with a flat bottom". Some seeds still draw a
  ground shadow or a darker band under a clump.
- Dark green fills can trace with specks and thin lines along a jagged edge.
  Redraw them with Linocut, which removes both.

Give the prop its color settings, such as the leaves, the flowers and the bark,
as "Color settings" below describes.

In the rig, the clumps overlap each other by a good part of their size, so that
no gap opens when they sway. A clump behind the trunk lets the branches show in
front of the leaves. The pivot of a clump of a tree is in its middle, a little
below the center. The pivot of a clump of a bush is in the middle of its bottom
edge, and the root of a bush sways only about 1°, because a larger angle lifts
the ends of a wide clump off the ground.

### Things to hold, furniture and other props

The props of the fantasy pack are the example. The scripts and the log are in
`packs/fantasy/props/tools/`. To add a prop to that pack, generate an image, add
the prop to `specs.py` and run the scripts as `LOG.md` describes.

- Generate one to four objects on a sheet of 1280 to 1536 pixels, with "wide
  empty space between them". Ask for wood and metal that are "clearly lighter
  than the outline", or the fills merge with the lines.
- Use one unit scale for all the props of a pack. In the fantasy pack one meter
  is 457 units, so an adult of 1.75 m is 800 units tall.
- Set the width of the lines in units, not in the pixels of the image.
  Otherwise, a small prop from a large image gets much thinner lines than the
  table next to it.
- Give each prop that a character can hold at least one entry in `grips`. The
  first one is the default. The angle is the direction from the grip to the
  working end of the prop, clockwise from up.
- Choose how a character carries the prop with `pose` in `hold`: `up` for a
  sword or a torch, `hang` for a lantern, `staff` for a long prop that stands on
  the ground, and `front` for the rest. `front` is the default. `angle` turns
  the prop, and `coversHand` draws it in front of the fist, such as a shield.
- Put the pivot where the prop touches the ground. For a flat thing such as a
  rug, put it on the far edge, so that the actors on it are drawn in front.
- Put a flame or a cloth on its own bone with `sway`, so that it moves in the
  `rustle` clip.
- Don't use a color such as `#aa6622` in a drawing. SVGO shortens it to `#a62`,
  and the test of the first presets then doesn't find it. Use `#a96622`.
- Each new prop and color setting needs its name in Finnish and English in
  `apps/web/src/i18n/`. The tests of `apps/web` list the missing ones.

## Tools

The graphics tools are in two places:

- `pnpm generate-image` and `pnpm render-svg` come with the normal
  `mise install`.
- [Linocut](https://github.com/thaapasa/linocut) redraws and traces images. It
  is in the mise environment `art`, together with the Python and uv that the
  prep scripts and the finish scripts need. Run `MISE_ENV=art mise install` once
  to install them, and run Linocut with `MISE_ENV=art mise exec -- linocut …`.
  Don't install it globally, because `mise.art.toml` pins the version.

The `linocut` skill in `.claude/skills/` explains how to use Linocut. Read it
before you redraw or trace. This file adds only what is specific to Toonhouse.
To update the skill, run `npx skills update linocut`.

Linocut started as two scripts in this repo, `redraw-image` and `trace-image`.
The `LOG.md` files use those names for the work that was done with them. The
configs in the `redraw/` folders work in Linocut as they are.

If `pnpm` or `node` isn't on the `PATH` in your shell, run it through mise:
`mise exec -- pnpm render-svg …`.

## Redrawing

`linocut redraw` turns a generated image into an SVG with one path for the
silhouette and one path for each fill color. Use it for the pieces of characters
and props, and for the layers of backgrounds. For characters and props, add
`"lines": {}` to the config, so that each line inside the outline, such as a
mouth or a crease, is a path that you can edit or remove.

### Background layers

For a background, make each layer both ways: redraw it, and trace it with
`linocut trace` as described in "Tracing" below. Compare the two and keep the
better one. Clean layers and color roles matter less for a background than for a
character, because a background rarely needs color options, and one that does
would be built by hand. So keep the trace when the redraw loses detail, grows a
lot or doesn't look clearly better. Write in the `LOG.md` which way you chose
for each layer, and why.

A layer that runs off the frame, such as the ground, needs `openEdges` in its
config, such as `"openEdges": ["left", "right", "bottom"]`. Otherwise the edge
of the frame gets an outline. The paths reach a little past the frame on those
edges, and the `viewBox` hides it. The village's `redraw/` has examples. The
meadow was redrawn before `openEdges` existed, so its `redraw/` has scripts that
do the same.

A traced layer sometimes has a thin stripe along the edge of the frame, and
`openEdges` keeps it as a line. Cover the stripe in a prep script with the
pixels just inside it, as the farm's `prep-far.py` does.

A far layer can have no outline at all, only soft shapes. Set `"edge": 0` and
use the darkest fill as the first layer, so that no outline shows.

A large, detailed layer can take minutes at the default `scale` of 4. Use
`scale` 2 while you try settings.

The redraw suits flat art. Art that is painted with texture, such as the
harbor's houses, loses its detail or grows in size, so the trace is better for
it.

A traced background often has one large shape under everything else, such as the
hill, with the other shapes stacked on it. `recolor` changes whole paths, so it
can't split a region that is part of that shape. Split such a path by position
in a prep script instead: draw it twice, once in each color, and clip one copy
to the region of its role, as the farm's prep scripts do.

### Redrawing an existing asset

To clean up an asset that was traced before, redraw it from its committed SVG.
The SVG already has the layers, the mirroring and the scale that the rig
expects, so the pivots in `rig.json` stay right. Copy the SVGs to
`assets/work/<name>/traced/` first, because the redraw writes over them, and
point `src` at the copies. Name the scratch folder after the asset, so that
agents working at the same time don't share one. If the pieces of the parts
sheet are still in `assets/work/` and have the same frames as the parts, you can
redraw from them instead, as for the emo character. Choose for each part. A
piece is usually the cleaner source, but not if the part was edited after
tracing, such as the bunny's body, which lost its hind foot. The raincoat
character's head is redrawn from its SVG, and her torso from its piece.

A prep script can also fix a shape, such as a wavy line, before the redraw. A
PNG source can need cleaning before the redraw, such as a thin outline that
blends into a darker fill, or a halo where two colors meet. Write a prep script
that fixes the pixels and writes a new PNG to `assets/work/`, as the raincoat
character's `prep-torso.py`. Plain Python has no image libraries, so start the
script with an inline list of its packages and run it with
`MISE_ENV=art mise exec -- uv run --script`.

For a character, use the colors of the rig for the layers it also draws:
`colors.outline` for the outline, `colors.skin` for the skin, and the colors in
`limbs`, such as the sleeve. Otherwise the limbs don't match the parts. A prop
rig has no colors, so give every piece of a prop the same outline color, such as
the outline of its trunk.

Some parts need more than Linocut writes, such as a clip path around a hair
layer, a mirrored hand, or a pattern drawn by hand. Write a script that makes
the final SVG from the redrawn one, and keep it in `redraw/` with the configs,
as the emo character's `finish.py`. Set `"minify": false` in the configs whose
output the finish script reads, and minify the final SVG with
`MISE_ENV=art mise exec -- linocut minify <svg>`.

A pattern drawn by a finish script, such as the emo character's plaid, is fixed
when the SVG is made. Letting the app draw such patterns with the colors of a
color preset is an open question in
[specs/characters.md](../specs/characters.md). Keep pattern scripts small and
pure, so that they could move into the app later. Keep the configs in
`<asset>/redraw/`, and write in the `LOG.md` of the asset how to get the sources
back with `git show`. The boy is the example.

A traced SVG sometimes uses one color for two roles, such as a hair color that
also draws the mouth line. Find those paths with `paths`, which lists the paths
of the SVG with their fills, and `--show`, which renders one of them in magenta
at twice the size of the frame:

```sh
MISE_ENV=art mise exec -- linocut paths assets/work/fox/traced/head.svg
MISE_ENV=art mise exec -- linocut paths assets/work/fox/traced/head.svg --show 12 assets/work/fox/path-12.png
```

Use `recolor` also when two roles have almost the same color, such as the eye
white and a white collar: give one of them a clearly different color, so that
the pixels don't mix. Then give the paths the color of their role with `recolor`
in the config, such as `"recolor": {"12": "#422517"}`. The captain, the grandma
and the quartermaster were redrawn before `recolor` existed, so they do this
with prep scripts in `redraw/`.

### Steps

Follow the steps in the skill, with these additions:

- Run the commands from the repo root, because the paths in a config are
  relative to the current folder:

  ```sh
  MISE_ENV=art mise exec -- linocut init assets/work/fox/head.png assets/work/fox/head.json
  MISE_ENV=art mise exec -- linocut redraw assets/work/fox/head.json
  MISE_ENV=art mise exec -- linocut compare assets/work/fox/head.png assets/work/fox/head.svg assets/work/fox/cmp.png
  ```

- The config writes its SVG next to itself. Change `out` if the SVG should go
  somewhere else.
- Name the layers as described in "Color roles" below.
- Put the shades of a fill in the `also` list of its layer. The image model
  often shades a fill even when the prompt asks for flat colors. A dark shade
  along the edge of a shape is usually part of the outline.
- Render the result on a colored background too, which shows holes and stray
  edges:

  ```sh
  pnpm render-svg assets/work/fox/head.svg assets/work/fox/head-check.png --background '#50a0dc'
  ```

### Color roles

The name of a layer is its color role, and the path of the layer gets the class
`c-<name>`, such as `c-skin` or `c-shirt-logo`. The line paths have the class of
the outline. The classes let the app recolor a character with the color presets
of that character. See [specs/characters.md](../specs/characters.md).

- Write the names in kebab case.
- Use the same name for the same color in every part of a character. The skin is
  `skin` in the head and in the hands, so a color preset sets both with one
  color.
- Name the role, not the color: `trim` for the white sole, toe cap and laces of
  a shoe, not `white`.
- Name a part of a thing `<thing>-<part>`, such as `boot-sole`, `boot-laces`,
  `ear-inner` or `shirt-logo`, and a pattern on it `<thing>-pattern`, such as
  `skirt-pattern`.
- Give each asset a plain name for the main color of a thing, such as `leaves`
  or `flower`. Name another shade of it with `-dark`, `-light` or `-pale`, such
  as `leaves-dark`, and another color of it with `-alt`, such as `flower-alt`
  for white flowers next to pink ones.
- If two things in a part need different colors in some color preset, give them
  different colors in the image and separate layers, such as a shirt and the
  logo on it. Linocut can't split one color into two roles.
- Treat the names as part of the asset, like the names of the parts. Saved
  cartoons will refer to them once the app has color presets.
- Give a class to every path that the user can recolor, also in the parts that
  you write by hand, such as a skin path that closes a hole.

The roles become color settings in the rig, as "Color settings" below describes.

### Limits

The skill lists the settings that fix common problems. These need more than a
setting:

- A redraw can't fix a shape that is wrong in the source. A clean source gives a
  clean result, so fix the prompt first.
- A fill that is as dark as the outline, such as black hair, merges with the
  outline and gets no role of its own, so a color preset can't change it. Ask
  for a lighter color in the prompt, or accept it and write it in the `LOG.md`.
- A fine pattern, such as plaid, comes out as blotches. Ask for a plainer
  pattern in the prompt, or redraw the part plain and draw the pattern with a
  finish script.
- If a part is drawn at a small scale in the rig, its lines are thin in the
  pixels of the SVG. Raise `scale` and lower `minLine` and `smooth` for it.
- A line wider than `lines.maxWidth` stays part of the outline. Raise it for
  thick lines, such as the leaf marks of the hedge.
- A line path is a filled shape, not a stroke. To make a line thicker, edit its
  outline.
- Where a line runs into the outline along the edge, it is cut there, and the
  outline keeps the rest. The wedges between the spikes of the boy's hair taper
  into the outline, so they stay part of it.

## Color settings

Every new character and prop gets its color settings in the same task that adds
it to the library, so that the user can change its colors from the start. The
settings and their color presets are in `colorSettings` of `rig.json`, written
by hand. The boy in `packs/sunny/characters/blond-boy/` is the example. See
"Colors" in [ARCHITECTURE.md](../ARCHITECTURE.md) for how the app uses them.

### Pick the settings

Make a setting for each thing that a user would want to color on its own:

- A person: the skin, the hair, the eyes, each piece of clothing, the shoes and
  the outline.
- An animal: the fur or the feathers, the eyes, and the parts that tell it
  apart, such as the comb of a hen. Keep a beak or a nose in a natural color
  unless a playful color suits the character.
- A prop: the main colors, such as the leaves, the flowers, the fruit and the
  bark.

A setting colors every role that has to change with it, so that the colors still
match:

- The details of a thing: the shirt and its pattern, the shoe and its trim, the
  boot and its sole.
- The shades of a color: `leaves`, `leaves-dark` and `leaves-light` go in one
  setting, and each preset gives each shade its own color.

Make no setting for the whites of the eyes, the inside of the mouth or small
details that only look right in one color. An eye setting colors the pupil, or
the iris if the eye has one.

### Pick the presets

- The first preset of a setting has the colors of the drawings. A test in
  `apps/studio` checks this.
- Give each setting 5 to 9 presets. Start with the natural range, then add a few
  playful ones. Hair goes from blond and red to brown, black and white, and then
  to blue or pink. Skin goes from pale to deep brown. Clothes take the bright
  colors of the asset pack.
- In a preset that colors several roles, keep the contrast between them, such as
  white stripes on a blue shirt and a red pattern on a yellow one.
- Pick each color in the saturation and the lightness of the drawings, so that a
  preset looks drawn in the same style.

### Patterns

A preset can draw a pattern over a role, such as stars on the robe and the hat
of the wizard, in `patterns` of the preset. The role keeps the color of the
preset under the pattern. The kinds of pattern are in `packages/stage`: `stars`,
and `flowers` for a printed dress. A pattern has a `color`, and `flowers` also
has an `accent` for the middles of the flowers. Use patterns for a few presets
of a setting, next to the plain colors.

Draw a pattern in code rather than into the drawing when the user should be able
to change it, such as the flowers of the grandma's dress. The first preset of
the setting still has the colors of the drawing, and it can add a pattern, so
that the asset has the pattern by default.

- Put the same pattern on every role of the setting that shows it, such as the
  robe and the hat, so that they match.
- The pattern is in the pixels of each part. If the rig draws a part at a
  smaller scale, such as the head at 0.77, give its pattern the inverse scale,
  1.3, so that the stars look the same size on the hat and on the robe.
- The limbs that the renderer draws, such as the sleeves, get the color but not
  the pattern.

### The outline

Every character and prop has one outline setting with one color for all its
lines. The line paths have the class `c-outline`, and the renderer draws its
outlines in `colors.outline`. Map the face lines to the outline with
`"line": "outline"` in `colorRoles`, and give them the outline color in the
drawings.

The outline presets are dark tones that go with the other presets: the color of
the drawings, black, charcoal, navy and plum. A fill that is darker than the
outline hides the outline around it. So keep the darkest presets of the other
settings, such as black hair, a little lighter than the black outline.

### Map the drawn colors

The renderer draws some parts itself, such as the rubber-hose limbs, the
sleeves, the eyelids, the lines of the face and a drawn eye. A drawn color
follows the role of the same name, such as `skin`. Map the others in
`colorRoles`, such as `"lid": "skin"`, `"sleeve": "shirt"`, `"leg": "trousers"`
and `"line": "outline"`. A bird draws its lids in `colors.feathers` and a rabbit
in `colors.fur`, so they follow the role of that name without a mapping. A drawn
eye has the white in `colors.eye` and the pupil in `colors.pupil`, so an `eyes`
setting colors the role `pupil`, and the first preset has the color of
`colors.pupil`.

### Names and checks

- Name a setting after the thing, such as `hair` or `shoes`, and a preset after
  its main color, such as `dark-brown`. Reuse the ids that other assets use, so
  that the same color has the same name everywhere.
- Treat the ids as part of the asset, because saved cartoons refer to them.
- Add the names of new setting ids and color ids in Finnish and English to the
  translations of the studio, under `colorSetting.<id>` and `color.<id>`.
- Run `pnpm test`. The studio test checks that every role in a preset is in the
  SVG layers or drawn by the renderer, and that the first preset matches the
  drawings.
- Open the Colors tab of the studio and try the presets while a clip plays. Try
  the extremes too, such as the darkest skin with each outline, and white hair.
  Take screenshots and look at them.
- Write the settings and the reasons for any color you had to adjust in the
  `LOG.md` of the asset.

## Tracing

`linocut trace` traces an image with VTracer and needs no config. Use it to try
each background layer both ways, as "Background layers" above describes. The
harbor is traced, because its art is painted with texture and doesn't redraw
well:

```sh
MISE_ENV=art mise exec -- linocut trace assets/work/fox.png assets/work/fox.svg
pnpm render-svg assets/work/fox.svg assets/work/fox-check.png --background '#50a0dc'
```

A colored background shows holes, stray edges and leftovers of the background.

If two colors merge in the trace, run it again with a fixed palette. Pick the
colors from the image, such as `--palette '#3a2410,#f8c48c,#e01010,#22b010'`.

## Colors in the SVG files

Write each color of an SVG as a hex color in a `fill` or `stroke` attribute,
such as `fill="#3a2410"`. Linocut already does this. The app tints the drawings
at night, under dark clouds and on the far side of a character by changing these
colors, so a color in a `style` attribute or a named color, such as `white`,
doesn't get the tint. Gradients and patterns in the SVG don't get the tint
either, so use flat colors.

## What to commit

Commit the final SVG, the `.prompt.json` of the image it came from and the
Linocut config. Don't commit the generated PNG files, because they are large and
can be made again from the prompt.
