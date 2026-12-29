# Captain: work log

A stout ship captain with curly auburn hair under a red bandana, a gold hoop
earring and a smirk, in a navy double-breasted jacket, ochre trousers and
oxblood boots. She is in the [adventure pack](../../), and was made with the
steps in [cutout-toons.md](../../../../cutout-toons.md) after the
[quartermaster](../quartermaster/LOG.md). Work files are in
`assets/work/captain/`.

## Parts sheet

1. The first prompt described "a stout, broad-shouldered middle-aged woman ship
   captain with a weathered tanned face, a strong chin". All three seeds (11
   to 13) drew a man. They also had black boots, which would merge with the
   near-black outline in tracing.
2. The second prompt asks for "a female ship captain with a clearly feminine
   face, long eyelashes, full lips", "the head of the woman", "a fitted ...
   jacket for a woman" and oxblood red boots. Seeds 21 to 23 at 1280×1024 took
   about 90 s each.
3. I picked seed 22, and `parts.prompt.json` is its request. Seed 21 had a long
   neck and an open hand with a long wrist, and seed 23 had short sleeves on the
   torso.

## Splitting and tracing

1. `split-sheet.ts` found five pieces: `head`, `torso`, `hand-open`, `hand` and
   `foot`, in that order.
2. Traced each piece with the default settings. No colors merged.
3. The open hand came with the thumb on the left, so `hand-open.svg` is
   mirrored.
4. The torso came out 515 px tall and is scaled to 0.8, which makes it 196×412,
   about the size of the emo girl's.

## Relaxed hand

The relaxed hand of the parts sheet was a mitten with no fingers, and it looked
like a glove. I made a new one from its own image:

1. The prompt asks for one hand alone, hanging down from a short wrist, with the
   back of the hand to the viewer, four fingers outlined and the thumb on the
   right, and ends with "no glove, no mitten". `hand.prompt.json` is its
   request.
2. Seeds 31 to 33 at 1024×1024 took about 75 s each. All three had fingers and
   the thumb on the right. Seed 31 had brown shading between the fingers, and
   seed 32 a long wrist, so I picked seed 33.
3. The image model drew the skin in mustard, so I traced it with a fixed palette
   of the outline and the skin of the old hand, `--palette '#0c0704,#dd9d63'`.
4. The trace is 508×816 px. `hand.svg` scales it to 0.25, which makes it
   127×204, about the size of the old hand. The wrist is at the top, so the
   piece needs no flip, and its pivot is in the middle of the wrist, at (62,
   18).

## Redrawn parts

The traced parts had stacked shapes in many shades and rough edges. All eight
SVGs were redrawn with `redraw-image` from the traced SVGs of commit `2ab94c5`,
so the layers, the mirrored open hand and the scales stay as they were. The
configs are in `redraw/`. Their source is
`assets/work/captain/traced/<part>.svg`, which you get back with:

```sh
mkdir -p assets/work/captain/traced
for p in head-back head-front torso-back torso-front hand hand-open foot-back foot-front; do
  git show 2ab94c5:assets/characters/captain/$p.svg > assets/work/captain/traced/$p.svg
done
python3 assets/packs/adventure/characters/captain/redraw/prep-head.py \
  assets/work/captain/traced/head-front.svg assets/work/captain/traced/head-front-prep.svg
```

- `redraw/prep-head.py` recolors five paths of the traced head before the
  redraw. The mouth line and the curl of the ear had the colors of the hair, and
  the fold of the bandana knot the color of a hair shade, so a new hair color
  would have changed them too. The mouth line and the ear curl are now lines,
  and the fold is part of the bandana. The shadows under the eye and under the
  lower lip went to the skin and the lips, because as lines they came out as
  heavy black marks.
- The outline of every part is `#080401` and the skin is `#da965a`, the same as
  `colors.outline` and `colors.skin` of the rig. The hands were a little lighter
  before.
- The color roles are `skin`, `hair`, `bandana`, `lips`, `earring` and `eye` on
  the head, `jacket`, `shirt`, `belt` and `trousers` on the torso, and `boot`,
  `boot-inside` and `boot-sole` on the boot. The two layers of a part use the
  same colors.
- The buttons and the belt buckle have the color of the trousers in the image,
  so they are part of `trousers`.
- The shades went to the color they belong to: the neck shadow, the eye shadow,
  the shading on the open hand, the dark side of the jacket, the shading on the
  shirt and the trousers, and the cuff of the boot.
- The nose line, the pocket lines, the crease of the palm and the creases of the
  boot are now in the outline color, as lines of their own.
- The torso uses `minLine` 0.8 and `minArea` 8, so that the thin dark rims of
  the buttons stay. The relaxed hand is its trace scaled to a quarter, so its
  lines are thin. It works at 8 times its size with `minLine` 0.4 and `smooth`
  0.4 to keep the lines between the fingers.

## Rig

I wrote `rig.json` by hand from the row extents of the alpha masks and from
`inspect-piece.ts`, in the same way as for the quartermaster.

- The head and the torso have two layers each, so that the hair goes behind the
  collar and the neck goes into it. The front files are the main layers, because
  the renderer draws the eyelids and the mouth with the main layer of the head.
  The `back` layers are `head-back.svg`, with the hair that hangs below the jaw,
  and `torso-back.svg`, with the back of the collar. In `drawOrder`, from the
  back: `head.back`, `torso.back`, `head`, `torso`.
- The hips are near the hem of the shorts, and the legs are ochre, as trousers,
  with `legColor`.
- The sleeve is navy and covers 85 % of the arm, as the sleeve of the jacket.
- The head is drawn at 0.75, the hands at 0.62 and the boot at 0.6.
- The boot has two layers, so that the leg goes into it: `foot-back.svg` is the
  main layer, with the inside of the cuff, and the `front` layer
  `foot-front.svg` covers the leg. In `drawOrder`, each leg is drawn between the
  back and the front of its boot.

## Face

- **Eye:** the white of the eye spans x 268–296 and y 126–140 in head pixels.
- **Mouth patch:** a skin-colored shape over the traced lips and the smile line,
  inside the profile outline. The lips still show as a bump in the profile.
- **Mouth:** from (290, 193) to (337, 199), with the control point below the
  corners, so the closed mouth smiles. The corner mark turns up.

## Checks

I rendered frames of the walk, the wave, the talk and the blink with
`assets/work/quartermaster/frames.ts` (`CHAR=captain`) and checked them with
`pnpm render-svg`. The wave shows the traced lips, because the wave uses the
traced mouth.

## Color presets

The captain has color settings for the skin, the hair, the bandana, the jacket,
the shirt, the trousers, the buttons and the buckle, the boots and the outline.
A skin preset colors the lips too, so that they suit the skin. A boot preset
colors the inside of the cuff and the sole.

- The eyelids follow the skin, the sleeves follow the jacket, the legs follow
  the trousers and the face lines follow the outline, through `colorRoles`. The
  mouth patch got the class `c-skin`, so that it follows the skin.
- The rig had a navy sleeve `#0b2a3c`, ochre legs `#8d6b0b` and face lines
  `#320c01` that were close to the colors of the parts but not the same. They
  are now the colors of the jacket `#002e42`, the trousers `#a7801c` and the
  outline `#080401`, so that one preset colors each of them everywhere.
- The buttons of the jacket and the buckle of the belt had the color of the
  trousers, so they were part of `trousers`. The buttons were four separate
  shapes in the trousers path, and they are now a path of their own with the
  role `button`. The buckle was part of the same shape as the trousers, with
  outline lines on its left and under it and the belt over the rest. Its role
  `buckle` is a copy of the trousers shape, clipped to the frame of the buckle
  with `captain-buckle-clip`, so the shape was not cut. The `metal` setting
  colors both. At the default colors, only the edges changed a little.
- The pupil is part of the outline paths, so the captain has no eye setting. The
  earring and the belt keep their colors.

## Face

The traced brow was a gap in the skin, so a skin-colored path in
`head-front.svg` now covers it, and the brow is drawn in code at the same place
(`face.brow`). The drawn mouth hides the traced lips while it shows. The face
data is a first round, to be tuned in the Face tab of the studio.

## Drawn eye and mouth

The white, the upper lid line with its flick and the mouth line were removed
from `head-front.svg`. The pupil was a hole in the skin, so a skin path after
the main skin path closes the hole. The mouth patch was deleted.

`face.eyeDrawing` was drawn by hand over the traced eye, because a fitted curve
didn't follow its narrow, pointed shape: the white, a full outline, the upper
lid with its flick as a thicker line, and a pupil at the front edge. The pupil
moves at most 3 px. The box of the eye, `face.eye`, was fitted around the new
eye, and the lids are clipped to its outer edge with `face.eyeClip`. The new
`eyes` setting colors the pupil, and its first preset, `black`, has the traced
color. The mouth was fitted to the traced line.

The lips stay in `head-front.svg`, because the skin presets color them and the
renderer has no lips of its own. The code mouth draws over them, so a frown
crosses the lips, which don't move.

The traced brow is still in the head SVG, under the skin path that covers it.
Its edge showed past that path as a thin dark line, so the path got a stroke in
the skin color that makes it a little larger. The clean fix is to delete the
traced brow from the head in Affinity, and then the covering path.
