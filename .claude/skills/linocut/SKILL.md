---
name: linocut
description:
  Turns images into clean, layered SVGs with the linocut command. Use when the user wants to
  vectorize, trace or redraw a PNG, JPEG or messy SVG as an SVG, such as a cartoon character, icon,
  logo or game asset, or wants an SVG whose colors can be changed with CSS classes.
compatibility: Requires the linocut command, which installs with uv or mise. SVGO is optional.
---

# Linocut

If `linocut --version` fails, the command isn't installed. Ask the user before you install it, with
one of these:

```sh
uv tool install git+https://github.com/thaapasa/linocut
mise use -g pipx:thaapasa/linocut
```

If a command notes that the SVG is not minified, SVGO is missing or failed. The drawing is still
correct, only larger. To install SVGO, use `npm install -g svgo`.

## Choose a command

- `linocut redraw`: for flat art with outlines, such as cartoon characters, icons and props. You get
  one path for each color, with a class such as `c-skin`. It needs a config that you edit.
- `linocut trace`: for painted or textured art, or when a redraw loses too much detail. It needs no
  config, but the paths have no roles.

If you aren't sure, make both and compare them.

## Trace

```sh
linocut trace castle.png castle.svg
linocut compare castle.png castle.svg compare.png
```

Look at `compare.png`. If two colors merged, name the colors yourself with
`--palette '#3a2410,#f8c48c,#e01010'`.

## Redraw

The source is a PNG with a transparent background, or an SVG. If the image has a background, remove
it first. Otherwise the whole image becomes one silhouette.

1. Look at the source image. List the colors that the drawing should have, and the role of each one.

2. Write a starting config. `--colors` is the highest number of colors to find, 6 by default:

   ```sh
   linocut init fox.png fox.json --colors 8
   ```

3. Edit the layers in the config. Don't skip this step, because the starting config only guesses:

   - Keep one layer for each color on your list. Move the shades of a color to the `also` list of
     its layer.
   - Check that the first layer is the outline. `init` picks the darkest color, which can be a small
     detail such as a pupil.
   - Rename `fill1`, `fill2` and so on after their roles, such as `skin` or `shirt-logo`. In a set
     of drawings, use the same name for the same role.
   - Order the layers from the bottom up. An eye goes above the skin.
   - If a layer continues under a layer above it, such as a shirt under its stripes, name the upper
     layer in `covers`.
   - To make each line inside the outline its own path, such as a mouth, add `"lines": {}`.

   ```json
   {
     "src": "fox.png",
     "out": "fox.svg",
     "layers": [
       { "name": "outline", "color": "#422517", "also": ["#5c330e"] },
       { "name": "fur", "color": "#e8792b", "also": ["#c7601c"] },
       { "name": "eye", "color": "#f7f7f5" }
     ],
     "lines": {}
   }
   ```

   Paths in the config are relative to the folder where you run the command, not to the config.

4. Redraw and compare:

   ```sh
   linocut redraw fox.json
   linocut compare fox.png fox.svg compare.png
   ```

5. Look at `compare.png`, with the source on the left. Then zoom in on faces, hands and other small
   details. `--crop` takes the left, top, right and bottom edges, in the units of the first image:

   ```sh
   linocut compare fox.png fox.svg detail.png --width 1200 --crop 150,150,300,300
   ```

6. Change the config and repeat steps 4 and 5 until the details match.

Before you change a setting, read `linocut redraw --help`. It explains every setting and shows the
defaults.

## Fix a redraw

- **A color is in the wrong layer:** run `linocut redraw fox.json --debug` and look at
  `fox.svg.labels.png`, which shows the layer of every pixel. Then move the color to the `also` list
  of the right layer.
- **Two roles have almost the same color**, such as the white of an eye and a white collar: give one
  of them a clearly different color. In a PNG, change the image. In an SVG, find the path with
  `linocut paths fox.svg`, check it with `--show 12 path-12.png`, and set its color with `recolor`.
- **A thin line between two fills is missing:** lower `minLine`.
- **A small detail is missing:** lower `minArea`.
- **Thin lines disappear in a small drawing:** raise `scale`, and lower `minLine` and `smooth`.
- **A line stays part of the outline** with `lines` on: raise `lines.maxWidth`.
- **The edge of the frame has an outline:** list the edges that the drawing runs off in `openEdges`.
- **The drawing has no outline:** set `"edge": 0`, and use the darkest fill as the first layer.
- **The redraw is slow:** set `"scale": 2` while you try settings, and remove it for the final
  redraw.

Some problems have no setting. A redraw doesn't fix shapes that are wrong in the source, a fill as
dark as the outline merges with it, and a fine pattern such as plaid comes out as blotches. Tell the
user, or try `linocut trace`.

## Finish

- Delete the comparison and debug images, unless the user wants them. Keep the config, so that the
  user can redraw the image later.
- If a script changes the SVG after the redraw, set `"minify": false` in the config, and run
  `linocut minify fox.svg` on the final file.
- To recolor an SVG that is inline in a web page, use its classes in CSS, such as
  `.c-fur { fill: #888; }`.
