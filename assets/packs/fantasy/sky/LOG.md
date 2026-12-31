# Sky of the fantasy pack: work log

The sun and the clouds behind the backgrounds of the fantasy pack. The shared
ones in `assets/sky/` have thick outlines, and the far layers of these
backgrounds have thin lines or none. So these drawings have no outline, and the
clouds have one crisp shadow tone, as the bushes of the backgrounds do. The
generated images are in
`$AGENTS_DIR/scratch/toonhouse/arms-weather-2026-12-31/weather/gen/`.

The moon, the stars, the rain, the snow and the mist are flat shapes without
outlines that the renderer draws, and they fit the backgrounds, so the pack uses
the same ones as the others.

## Clouds

1. The prompt asks for a sheet of six fair-weather clouds with different shapes
   and widths, in exactly two flat tones. The style prompt of the pack asks for
   dark outlines, so the prompt has its own style text instead.
2. Generated seeds 11 and 12 at 1536×1280, and the same seeds with a prompt for
   three tones. The three tones came out soft, like a painting. Seed 12 with two
   tones has the cleanest shadows, and `clouds.prompt.json` is its request.
3. `redraw/prep-clouds.py` splits the sheet, cleans the ragged bases and sets
   the two colors.
4. Redrew each cloud with Linocut. The role `cloud` is the whole shape, and
   `cloud-dark` is the shadow on top of it. With the shadow at the bottom, a
   thin blue line showed around a cloud in front of another one.

## Sun

1. The first prompts asked for a crown of separate rays and for a ring of
   flames. The rays had gaps, and the flames looked like a picture in a
   schoolbook. Then I tried a star of thin rays, which got lost in the sky at
   the size of the scene, and a halo with low waves.
2. The prompt for the final sun asks for the golden sun emblem of a medieval
   kingdom, with straight and curved rays in turn. Generated seeds 31 and 32 at
   1024×1024. I picked seed 31, and `sun.prompt.json` is its request.
3. `redraw/prep-sun.py` puts the middle of the disc in the middle of the frame,
   smooths the rays and rounds the disc.
4. Redrew it with Linocut, with the roles `sun-rays` and `sun`. The config makes
   the rays and the disc a little brighter than in the image.

## Sizes

`sky.json` has the size and the pivot of each drawing. The `size` of the clouds
goes from 0.75 for the puff to 1.55 for the long bank, so that the puff doesn't
get as wide as the bank. The sun has the size 1.1, because its rays are thin. At
1.3, the top ray went out of the frame at noon in the castle scene.

## Making the files again

```sh
mkdir -p assets/work/fantasy-sky/cut
MISE_ENV=art mise exec -- uv run --script assets/packs/fantasy/sky/redraw/prep-clouds.py <clouds.png> assets/work/fantasy-sky/cut
MISE_ENV=art mise exec -- uv run --script assets/packs/fantasy/sky/redraw/prep-sun.py <sun.png> assets/work/fantasy-sky/cut/sun.png
for f in sun cloud-1 cloud-2 cloud-3 cloud-4 cloud-5 cloud-6; do
  MISE_ENV=art mise exec -- linocut redraw assets/packs/fantasy/sky/redraw/$f.json
done
```
