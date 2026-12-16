# Emo girl: work log

A moody teenage girl with violet hair, made with the steps in
[cutout-toons.md](../../../../cutout-toons.md). Work files are in
`assets/work/emo/`.

## Parts sheet

1. The prompt is the one for the boy, with a new description of the character:
   long straight violet hair with a hot pink streak and a heavy fringe, a bored
   half-closed eye with eyeliner, a flat closed mouth, a grey t-shirt with a
   pink skull, a purple and pink plaid skirt, and purple platform boots. Every
   color is bright, so that tracing does not merge any of them with the dark
   outline.
2. Generated three seeds at 1280×1024:
   `pnpm generate-image --prompt-file assets/work/emo/parts.txt --out assets/work/emo/parts.png --width 1280 --height 1024 --seed 11 --count 3`.
   Each took about 105 s.
3. I picked seed 11, and `parts.prompt.json` is its request. In seeds 12 and 13,
   the relaxed hand came with a forearm. Seed 11 has five clean pieces, a sleeve
   mark on the torso for the shoulder and a closed mouth.

## Splitting and tracing

1. In `prototypes/`:
   `node scripts/split-sheet.ts ../assets/work/emo/parts-11.png ../assets/work/emo/pieces`.
   It found five pieces. I renamed `piece-0…4` to `head`, `torso`, `hand-open`,
   `foot` and `hand`.
2. Traced each piece with the default settings and checked it on a blue
   background. No colors merged. Then I added a `viewBox` to each SVG.
3. Both hands came off the sheet as mirror images of the boy's. On the relaxed
   hand the thumb was at the back, so on the near arm it pointed down. On the
   open hand the thumb was on the wrong side for a palm that faces the viewer,
   so the wave showed a twist that an arm can't make. I mirrored `hand.svg` and
   `hand-open.svg` with a `transform` on a group around their paths, and moved
   the wrist pivots to match.

## Rig

I did not run `build-rig-2d.ts`, because its neck rule does not fit this head.
The script puts the neck in the middle of the bottom rows of the head, but here
the bottom rows are the tips of the hair. Instead, I read the points from the
alpha masks and from `inspect-piece.ts`:

- The neck on the head is in the short neck stub under the jaw, at (165, 345).
  The hair hangs below it and covers the back of the shoulders.
- The shoulder is at the top of the sleeve mark on the torso.
- The hips are inside the skirt, about 55 px above its hem, so that the legs
  come out from under the skirt. They are 10 and 30 px behind the middle of the
  skirt. When they were centred on it, the forward leg in a long stride poked
  out past the front edge of the skirt.
- The ankle is inside the boot shaft. The boot is tall, so `ankleHeight` is 116
  foot pixels, against 85 for the boy's sneaker.
- The outline color `#452332` and the skin color `#f8bd93` are the most common
  colors in the traced head and hand.
- The legs are 190 long, instead of the boy's 205, because the higher ankle
  leaves a shorter distance from the hip, and a longer leg would bend more while
  she stands. The arms and legs are a little thinner than the boy's.

## Face

- **Eye:** the white of the eye spans x 185–240 and y 207–228 in head pixels,
  and the eyeliner reaches from x 172 to 260 with a wing at the top left. An
  ellipse that covers the eyeliner would also cover the lid crease above it, so
  the closed eye showed the old eyeliner and the lower lid line around the new
  lash line. The rig now has `eyeClip`, a path around the eye and the eyeliner
  that I read from `inspect-piece.ts`, and the lids are clipped to it. The
  ellipse `eye` is the box around that path. The eye is wider than the boy's, so
  the renderer now sizes the lids and the lash line from `eye.rx` instead of
  using fixed widths.
- **Mouth patch:** the traced mouth is a short line at y 284, inside a straight
  profile. The patch is a single skin-colored shape over the line, with no new
  outline.
- **Mouth:** the control point of the upper lip is above the corners, so the
  closed mouth turns down a little. The corner mark also points down.

## Checks

I rendered frames of each clip to SVG and checked them with `pnpm render-svg`:
standing, five frames of the walk, the wave, and the talk with a blink at 2×.

## Hair layers

The traced head has all the hair in it. The hair on the near side of the head
hangs down over the shoulder and should be in front of the arms, and the slice
of far hair behind the neck should be behind the torso. I split `head.svg` into
three layers in the same pixels, each one the traced head with a clip path. A
line under the jaw and across the hair, above the collar of the torso, divides
them:

- `head.svg`: everything above the line: the face, the fringe, the ear and the
  top of the hair.
- `head-front-hair.svg`: the near hair under the line, left of the neck and
  along the edge of the lock with the pink streak. It goes last in `drawOrder`,
  in front of the near arm and the hand.
- `head-back-hair.svg`: the neck and the slice of far hair behind it. It goes
  right before the torso, so the neck goes into the collar and the torso covers
  the far hair below the collar.

The two layers under the line reach 8 px above it, so that no seam shows.

The traced paths were big stacked shapes that crossed the face and the hair, so
sorting them by color did not give clean layers. The redrawn head has one path
for the hair, but the clip paths still divide it, because the line runs across
the hair. The ids of the clip paths start with `emo-`, because the layers of all
parts are symbols in one SVG document.

A first version put all the hanging hair behind the torso. Then the hair showed
only behind the back, and the near side of the head looked as if it had little
hair. I checked the idle, the walk, the wave and the talk in the studio.

## Redrawn parts

The traced parts had stacked shapes in many shades and rough edges. The head,
the torso, the hands and the foot were redrawn with `redraw-image` from the
pieces of the parts sheet in `assets/work/emo/pieces/`. The configs are in
`redraw/`. To make the pieces again, generate seed 11 with `parts.prompt.json`
and split the sheet as described in "Splitting and tracing".

redraw-image can't add a clip path or a transform, so `redraw/finish.py` makes
the parts from the redrawn SVGs of the head, the torso and the hands:

1. Run the configs:
   `for p in head torso hand hand-open foot; do MISE_ENV=art mise run redraw-image -- assets/packs/sunny/characters/emo-girl/redraw/$p.json; done`.
   The foot goes straight to `foot.svg`, and the rest go to
   `assets/work/emo/redraw/`.
2. Run `python3 assets/packs/sunny/characters/emo-girl/redraw/finish.py`. It
   splits the head into the three layers of "Hair layers", adds the plaid to the
   torso and mirrors the hands.

The parts have these colors and color roles:

- The outline of every part is `#452332` and the skin is `#f8bd93`, the same as
  `colors.outline` and `colors.skin` of the rig. The shirt is `#8b8aa0`, the
  same as the sleeve.
- The hair had its own dark purple outline in the image. It is now in the
  outline color, as the rest of the outline.
- Head: `hair`, `hair-streak`, `skin`, `eye` and `earring`. The pupil is in the
  outline color. The shades of the skin, such as the ear, the nose and the
  shadow under the eye, went to the skin. The mouth line went too, and the mouth
  patch covers that spot as before.
- Torso: `shirt`, `shirt-logo` for the skull, `skirt` and `skirt-pattern`. The
  sleeve line and the pleat lines are lines in the outline color.
- Hands: `skin`, and `nails` for the purple nail of the relaxed hand. The finger
  gaps and the palm crease are lines in the outline color.
- Foot: `boot`, `boot-laces` and `boot-sole`. The seam lines of the boot and the
  line between the boot and the sole are lines in the outline color.

### The plaid

The plaid in the image has light and dark bands with soft edges and thin pale
lines. Redrawn with one or two layers for it, it came out as blotches that did
not look like plaid. The redraw now puts all the skirt colors in `skirt`, and
`finish.py` draws the plaid on top: two bands that slant down to the right and
five thin stripes that fan out with the pleats, clipped to the skirt. The
positions of the bands and the stripes follow the plaid in the image.

### Checks

I rendered frames of the idle with a blink, the walk, the wave and the talk, and
looked at the face at 4×. The lids cover the eye, and the mouth patch does not
show. The pivots and the face coordinates of the rig did not change, because the
redrawn parts have the same frames as the traced ones.

## Color presets

The emo girl has color settings for the skin, the hair, the nails, the shirt,
the skirt, the boots and the outline. A hair preset colors the streak too, a
shirt preset the skull logo, a skirt preset the plaid, and a boot preset the
sole and the laces. Each preset keeps a strong contrast between the main color
and its detail, as in the drawings, such as a red skirt with a black plaid.

- The eyelids follow the skin, the sleeves follow the shirt and the face lines
  follow the outline, through `colorRoles`. The mouth patch got the class
  `c-skin`, so that it follows the skin.
- The default outline `#452332` is the `plum` preset. The other outline presets
  are the same as the boy's.
- The pupil is part of the outline paths and has no role of its own, so the girl
  has no eye setting. A redraw that gives the pupil its own layer would allow
  one.
- The earrings stay silver.
- Light hair, such as the white or the blond preset, shows a thin line across
  the hair at the height of the chin. It is in the default colors too: it is the
  edge where the clipped hair layers of the head meet.

## Face

The two short brow lines at the edge of the fringe were removed from `head.svg`.
The brow is drawn in code there, and the front hair hides its middle. The redraw
had lost the mouth line, so `head.svg` got it back as a stroke on the drawn
mouth at rest. The face data is a first round, to be tuned in the Face tab of
the studio.

## Drawn eye and mouth

The white, the lower lash line and the mouth line were removed from `head.svg`.
The eyeliner with its wing and the pupil were one hole in the skin, so a skin
path after the main skin path closes the hole. The mouth patch was deleted. The
mouth line was already a stroke on the drawn mouth at rest, so `face.mouth`
didn't change.

`face.eyeDrawing` was drawn by hand over the traced eye: the white, a full
outline, the eyeliner as a thick line along the top, the wing as a thinner line
that rises at the front, and a round pupil at the front of the eye. A line has
round ends, so the wing has a round tip instead of the pointed traced one.
`face.eyeClip` stays around the eyeliner and the wing, so a shut eye covers
them. The new `eyes` setting colors the pupil, and its first preset, `plum`, has
the traced color.
