# Making a jointed character

This guide describes how to make a character of the rig kind `jointed`: a person
with drawn arms and legs that bend at the elbow and the knee, a body that bends
at the waist, and a head that can look at the camera. The characters of the
fantasy pack are of this kind. Read [CLAUDE.md](CLAUDE.md) first.

The worked example is the explorer in
[packs/fantasy/characters/explorer](packs/fantasy/characters/explorer/). Her
`redraw/prep.py` and `rig.json` are the best starting point for a new character,
and her [log](packs/fantasy/characters/explorer/LOG.md) lists the fixes that she
needed.

You write no motion code. The clips work out the pose from the proportions in
the rig, so every clip works on every jointed character.

## Tools

All of them are in `assets/tools/jointed/`, and each prints its usage without
arguments or in its first lines.

- `generate.py` generates the image of a piece.
- `flat.py` is the module that `prep.py` uses to turn an image into flat colors.
- `redraw.py` runs `linocut redraw` on the flat pictures and writes the SVGs.
- `eye.py` makes the data of an eye.
- `colors.py` writes the color settings into `rig.json`.
- `sheet.py` draws the pictures that you check the character with.

`pnpm render-rig` draws one picture of any clip, time, face, or color.

The examples use these names:

```sh
X=assets/packs/fantasy/characters/mage   # the character
W=<scratch folder>/mage                  # the images and the flat pictures
```

## The pieces

Everything is drawn from the side, facing right, except `head-front`. The far
arm, leg, hand, and foot reuse the pieces of the near ones, drawn darker.

| Piece            | Rig part    | Image size | Pivot       | Needed        |
| ---------------- | ----------- | ---------- | ----------- | ------------- |
| `head`           | `head`      | 2048x1280  | the neck    | yes           |
| `head-front`     | `headFront` | same image | the neck    | yes           |
| `torso`          | `torso`     | 1280x1600  | the waist   | yes           |
| `arm`            | `arm`       | 768x1600   | shoulder    | yes           |
| `hand`           | `hand`      | same image | the wrist   | yes           |
| `hand-open`      | `handOpen`  | 896x1152   | the wrist   | yes           |
| `foot`           | `foot`      | 1152x1024  | the ankle   | yes           |
| `leg`            | `leg`       | 896x1600   | the hip     | yes           |
| `hand-hold`      | `handHold`  | 896x1152   | the wrist   | to hold props |
| `skirt`          | `skirt`     | 1152x1600  | the hip     | no            |
| `cloak`          | `cloak`     | 896x1600   | the clasp   | no            |
| `hand-point`     | `handPoint` | 1152x896   | the wrist   | to point      |
| beard, hat, hair | layers      | with heads | as the head | no            |

- `head-neck` and `head-front-neck` are layers of the heads with the neck only.
  They go behind the collar, while the head goes in front of it.
- `torso-collar` is a layer of the torso with the inside of the collar, which
  goes behind the neck.
- The arm is the whole sleeve or bare arm from the shoulder to the wrist, in one
  piece, hanging straight down. The renderer bends it.
- The leg is one straight piece from the waist to the ankle. For short breeches,
  draw the bare shin as a part of it, and a bare foot as the `foot`.
- `skirt` is all that hangs from the hips over the legs: a tunic, a surcoat, a
  mail skirt, or the lower part of a robe.
- A character in a floor-length robe needs a narrow `leg` in the color of the
  robe. It joins the boot to the robe when the foot swings out in front of the
  hem. The mage draws his in `prep.py`, without an image.

Any part can have more layers, for example a pouch on the torso or a pauldron on
the arm. Each layer has its own place in the draw order.

### What each fantasy character needs

- **Knight**: `leg` and `foot` in armor, `skirt` for the surcoat over the
  thighs, and `arm` with a pauldron. His hands and his head are bare.
- **Mage**: `skirt` to the floor, a plain `leg` under it, wide sleeves with an
  `inside` layer, and `hat`, `moustache`, and `beard` layers on both heads.
- **Halfling**: `leg` with short breeches and the bare shin, a bare `foot`, and
  `cloak`.
- **Dwarf**: a wide `torso` and short `leg`, `skirt` of mail, `beard` and
  `moustache` layers on both heads, and gloves as the hands.
- **Elf**: `skirt` for the tunic, `cloak`, and a layer for the long hair, behind
  the torso.

## Sizes

The unit of the rig is a rig pixel. Pick the scales so that the character is as
tall as these from the ground to the top of the hair:

| Character         | Height     | Hip to ankle |
| ----------------- | ---------- | ------------ |
| Explorer          | about 760  | 364          |
| Knight, mage, elf | 760 to 800 | 350 to 380   |
| Dwarf             | about 540  | 160 to 180   |
| Halfling          | about 500  | 170 to 200   |

- The head of an adult is about 125 rig pixels tall without the neck. The head
  of a dwarf or a halfling is about as large as that of an adult.
- With the arm down, the wrist is a little below the hips.
- Compare the character with the explorer and with the props in a scene before
  you finish it.

## Steps

### 1. Generate the images

Look at the concept art of the character first. The faces of the pack have
character, but they are pleasant to look at:

- Give each face its own shape, nose, brows, and age. Faces that are all smooth
  and even look like manga art.
- The neutral face is calm and kind. Ask for "relaxed eyebrows", and avoid words
  such as "stern" and "fierce", which give an angry face.
- Ask for "modest natural eyes with small irises", not for large or friendly
  eyes.
- Draw no blush. The nose has the color of the skin, never red.
- Ask for "very few lines inside the face". Many wrinkles make the face ugly.

Write `$X/redraw/prompts.json`:

```json
{
  "heads": {
    "size": [2048, 1280],
    "prompt": "Two large separate drawings of ..."
  },
  "arm": { "size": [768, 1600], "prompt": "One single object: the ..." }
}
```

`generate.py` adds the words about the style and the transparent background, so
that all pieces look alike. Generate one piece at a time, with two or three
seeds, and pick the best:

```sh
mise exec -- python3 assets/tools/jointed/generate.py $X $W heads 401 3
```

Start from the prompts of the explorer in her `.prompt.json` files, and change
the clothes. These words matter:

- **Heads**: "Two large separate drawings of the head and neck of the same ...,
  side by side at the same size ... On the left the head in exact side profile
  view, facing right, only one eye visible. On the right the same head in exact
  front view." Both views in one image are the way to get the same face. Ask for
  "simple" hair and "no loose hairs".
- **Beard**: ask for it in the heads image, and cut it out in step 2 as a layer
  of its own. If the chin or the mouth is hidden, generate a second heads image
  without the beard for the head.
- **Torso**: "a sleeveless ..., on an invisible mannequin, in exact side profile
  view facing right ... There are no sleeves and no arms, only a plain round
  armhole seam at the shoulder. No head, no neck, no legs."
- **Arm**: "the ... straight arm ... hanging straight down, seen from the side,
  with a relaxed bare hand, thumb on the right. No body, no second arm."
- **Leg**: "in exact side profile view facing right, standing straight, so that
  only the near leg is visible and it covers the other leg completely."
- **Skirt or robe**: "only the lower part of a ..., from the belt to the hem, on
  an invisible mannequin, in side view, hanging straight down in a few long
  folds. No upper body, no legs, no feet." The hem must be close to level. For a
  robe or a tunic that is one garment, generate all of it in one image instead,
  and cut it at the waist in `prep.py`, so that the edges of the two pieces
  meet. The knight and the dwarf also stretch the lower part to the right
  length.
- **Cloak**: "one ... cloak seen from the side, hanging straight down behind an
  invisible person facing right. No person, no body."
- **Hands**: `hand-open` is the palm to the viewer with the fingers up and the
  thumb on the left. `hand-hold` is a closed fist on a wrist that comes from the
  top, with the back of the fingers to the viewer and no handle. `hand-point`
  points to the right, "in exact side view with the back of the hand facing the
  viewer and the palm facing away", with the other fingers curled and the thumb
  hidden behind the hand. Look at each image before you use it, because a prompt
  with the finger up gave a rude gesture.
- **Foot**: "in exact side view, the toe pointing right."

Repeat the exact words for each color and material in every prompt, such as
"warm light tan skin", so that the pieces match. Small differences don't matter,
because step 2 gives each role one color.

### 2. Make flat pictures

Write `redraw/roles.json` with each color role and its color. Use the same roles
in all pieces, and these names where they fit, because the translations and the
tools know them: `outline`, `skin`, `skin-shadow`, `blush`, `hair`,
`hair-shadow`. Name the darker tone of a role `<role>-shadow`, and `colors.py`
colors it along. The same goes for a brighter tone, `<role>-light`, such as the
shine on armor.

If two roles have colors that are close, such as brown hair and a brown belt,
give one a second color that is far from all the others:
`"hair": ["#38251c", "#8030b0"]`. Linocut sees the second color, and the SVG
gets the first.

Copy the `prep.py` of the explorer to `redraw/prep.py`, and write a function for
each piece. A `Piece` takes the crop of the image and the colors that each role
has in it. Measure those with an image viewer or with Pillow. Then:

```sh
mise exec -- uv run --script $X/redraw/prep.py $W $W/flat
```

- Make the crop at least as large as the piece with a margin of 10 pixels. The
  pixels of the crop are the pixels of the SVG, so all points in `rig.json` are
  in them. Changing the crop later moves every point.
- **Paint over the eyes, the brows, and the mouth** with `fill('skin', ...)`.
  The renderer draws them. Keep the nose and the ears.
- Cut the head along the jaw with `erase`, and save the neck as its own piece
  with `keep`. Let the two overlap by at least 40 pixels.
- Let the hand continue behind the cuff, and the sleeve end at the cuff. A wide
  cuff needs its dark inside as a layer of the arm, drawn before the hand:
  `armNear.inside`, `handNear`, `armNear`.
- Where a bare arm meets a bare hand, or a shin a bare foot, give both pieces
  the same width at the joint in rig pixels. Cut the upper piece at the pivot.
  Let the lower one go about 45 pixels past it, squeezed to 88%, or the outline
  shows a step.
- If a part is too slim, widen the image before you give it to `Piece`. A scale
  that differs much between x and y makes the lines uneven.
- Split a cloak with a hood into `cloak` for the back, the layer `inside` for
  what is behind the neck, and the layer `cape` for the hood and the shoulders.
  Draw `cloak.cape` after `armNear`. The halfling has an example.
- Cut a beard out with `copy`, `keep`, and `erase`. On the head itself, fill the
  place of the beard with skin, because the mouth shows there when it opens.
- `split` divides a color in two at a brightness, for a shadow that the image
  draws softly. `shade_back` adds a shadow along the back edge.
- Lines must be about **1.8 to 2 rig pixels** wide on every piece, or the pieces
  look as if they came from different drawings. `bold` adds pixels to both sides
  of each line and `rim` adds pixels around the piece, before the scale of the
  part. So a part with a small scale needs larger values. The explorer has
  `bold=2, rim=4` on the head at the scale 0.14, and `bold=0.5, rim=2` on the
  leg at 0.3.

Look at each flat picture at full size before you go on.

### 3. Redraw as SVG

```sh
MISE_ENV=art mise exec -- uv run --script assets/tools/jointed/redraw.py $X $W/flat
MISE_ENV=art mise exec -- uv run --script assets/tools/jointed/redraw.py $X $W/flat arm leg
```

The script writes the config of each piece to `redraw/<piece>.json` the first
time, and uses it after that. If you add a role to a piece, delete its config.

Keep every SVG that bends (`arm`, `leg`, `skirt`, `cloak`, `torso`, and hanging
layers) **below 25 kB**. The app moves every point of these on each frame, and
an iPad has to keep up. If a piece is larger, remove small details in `prep.py`,
or raise `smooth` and `minArea` in its config. Chain mail is a flat color with a
few rows of short arcs, not a net of rings.

### 4. Write the rig

Copy the `rig.json` of the explorer and change it. The type `JointedRig` in
`packages/model/src/rig.ts` describes every field. Points on a piece are in the
pixels of the piece, and the lengths in `hips`, `bend`, and `legRoom` are in rig
pixels. Go in this order, and draw `body.png` after each step:

1. `parts`: the file, the width, the height, and the pivot of each part.
   `prep.py` prints the size of each piece.
2. `scales`: from the size table above. For the leg, it is the length from the
   hip to the ankle in rig pixels, divided by the same length in the pixels of
   the piece. A scale can differ along x and y, such as
   `{ "x": 0.193, "y": 0.204 }` for a thinner sleeve. Stay within 10%, or the
   lines look uneven.
3. `leg`: `knee` in the middle of the leg at the knee, and `ankle`. The ankle
   can be below the end of the piece, inside the shoe. Without a `leg` part,
   both are in rig pixels from the hip, such as `{ "x": 0, "y": 162 }`.
4. `foot`: the points of the sole under the `heel` and the `ball`. Both must be
   at the height of the ground. The `ball` is under the joint of the toes. Also
   give the `toe`, the lowest point of the tip of the foot when the heel is up.
   Without it, the tip dips into the ground in a walk.
5. `hips`: `waist` is the pivot of the torso, from the hip joint. `bend` is the
   length of the curve at the waist. `far` moves the far leg up a little.
6. `torso`: the points where the neck, the two shoulders, and the cloak go.
7. `arm`: `elbow`, `wrist`, and `bend`.
8. `hands`: `angle` turns the piece so that it hangs down. It is 180 for
   `handOpen`. `grip` of `handHold` is the middle of the fist, and its angle is
   90 if the handle points forward when the arm hangs down. The angle of
   `handPoint` is 90. End its crop at the fingertip, because the renderer takes
   the right edge of the piece as the tip. A rig without `handPoint` points with
   the relaxed hand.
9. `shadow`: `rx` is about 1.3 times the length of the foot from the ankle to
   the toe.

`bend` is the length of the limb that curves at a joint. About 0.8 times the
width of the limb looks like cloth. A smaller value makes a sharp corner, and
the inner edge can fold over itself. Armor can use a smaller value.

### 5. Add the hanging parts

Skip this step if nothing hangs. The values below are for a floor-length robe
200 pixels wide and 405 tall, at the scale 1:

```json
{
  "skirt": {
    "back": [
      { "x": 49, "y": 30 },
      { "x": 14, "y": 393 }
    ],
    "front": [
      { "x": 169, "y": 30 },
      { "x": 203, "y": 393 }
    ],
    "legRoom": 32
  },
  "hanging": {
    "cloak": {
      "from": { "x": 90, "y": 90 },
      "to": { "x": 80, "y": 470 },
      "hang": 0.9,
      "sway": 4,
      "trail": 10
    },
    "head.beard": {
      "from": { "x": 720, "y": 760 },
      "to": { "x": 800, "y": 1290 },
      "hang": 0.7,
      "sway": 3,
      "talk": 5
    }
  }
}
```

- `skirt.back` and `skirt.front` are the edges of the drawing from the hips to
  the hem, in the pixels of the piece. `legRoom` is half the width of a leg with
  some room. The cloth widens where a leg would stick out. If a leg shows in
  front of the skirt in a walk, raise it. If the skirt goes into the ground in
  `crouch`, lower it.
- Start the skirt about **40 rig pixels above the belt**, under the torso, or a
  gap opens at the back in a bow. Make this hidden part narrower than the belt,
  or it sticks out in the bow.
- A robe must end above the ground by about 10 rig pixels, so that the shoes
  show.
- `hanging` has the parts and the layers that hang from a point. `from` is where
  the cloth starts to hang free and `to` is the free end. `hang` is 1 for loose
  cloth and 0.5 to 0.7 for a beard. `trail` lets a cloak go back in a walk.
  `talk` moves a beard down with the jaw.
- Long hair that hangs over the back is a layer of `head` and of `headFront`,
  with an entry in `hanging` for each.

### 6. Set the draw order

`drawOrder` goes from the back to the front. List only what differs from the
default order. An entry that you leave out goes after the one that it follows by
default. The explorer has:

```json
["torso.collar", "head.neck", "torso", "head", "face"]
```

With a skirt over the legs, a cloak on the back, and a beard:

```json
[
  "handFar",
  "armFar",
  "footFar",
  "legFar",
  "footNear",
  "legNear",
  "torso.collar",
  "head.neck",
  "torso",
  "skirt",
  "cloak",
  "head",
  "head.beard",
  "face"
]
```

- `face` is the eyes, the brows, and the mouth. Put a beard before `face`, so
  that the mouth shows on top of it, and a hat or a long moustache after it.
- The entries of `head` cover `headFront` too. Use the same layer ids in both.
- Put `skirt` behind `torso` if the belt is a part of the torso, and in front if
  the belt is a part of the skirt.
- Long hair goes before `torso`, or after the cloak if there is one.
- Put `cloak` after `torso` and `skirt`, and before `armNear`. It then covers
  the back and the far hand when that swings back in a walk.
- If the far side of the cloak shows, draw it as the layer `lining`, and put
  `cloak.lining` and `cloak.inside` first in the order, behind the body. Let the
  lining continue under the cloak, and give `cloak.lining` the same values in
  `hanging` as `cloak`, or a gap opens between them. The elf has an example.
- The near arm and hand must be in front of everything on the head, or a raised
  hand goes behind the chin or the beard. An entry that you leave out goes after
  the entry before it in the default order, and for `handNear` that is `face`.
  So if any entry comes after `face`, such as a moustache, a lock of hair, or a
  hat, end the list with `handNear` and `armNear`. If the sleeve has an inside
  layer, put `armNear.inside` before them.
- A cape over the shoulder needs more, because it covers the arm, the head
  covers the cape, and a raised arm covers the head. Put `armNear` before
  `cloak.cape`, end the list with `handNear` and `armFront`, and add `cape` to
  the rig. `armFront` is a copy of the near arm that the cape still covers:

```json
{
  "cape": {
    "outline": [
      { "x": 572, "y": 196 },
      { "x": 398, "y": 102 },
      { "x": 234, "y": 579 },
      { "x": 526, "y": 483 }
    ],
    "forearm": {
      "back": [
        { "x": 112, "y": 924 },
        { "x": 112, "y": 1260 }
      ],
      "front": [
        { "x": 334, "y": 924 },
        { "x": 350, "y": 1260 }
      ]
    }
  }
}
```

- `cape.outline` goes around the drawing of the cape, in the pixels of `cloak`.
  About 25 points are enough. `forearm` has the edges of the arm from below the
  folds of the elbow to the cuff, in the pixels of `arm`. Keep them within 5
  pixels of the drawing, or the fold of a bent elbow shows on the cape.

### 7. Add the face

The points are in the pixels of the head pieces. Take them from the image before
you painted over the face.

```sh
E="mise exec -- uv run --script assets/tools/jointed/eye.py"
$E side 790 548 104 106 --line 0.14 --rig $X/rig.json
$E left 369 572 132 100 --line 0.14 --rig $X/rig.json
$E right 616 570 132 100 --line 0.14 --rig $X/rig.json
```

The numbers are the middle, the width, and the height of the white of the eye.
Keep the eyes at the size that they have in the image, because larger eyes make
the face look cute. Use `--shape calm` for a natural eye with a low outer
corner, a small `--glint`, such as 0.16, and `--iris 0.5`, so that the lids
cover the edge of the iris. Use `--lash 0` for a man. The mage has an example in
his [log](packs/fantasy/characters/mage/LOG.md). Check that the white shows at
the size of the stage.

Then set by hand, in `face` and in `faceFront`:

- `brow`: the middle, the length, the angle, the arch, and the width. A dwarf or
  an old mage has a wide brow. The color role of the brow is in `colorRoles`. If
  the hair has almost the brightness of the skin, use `hair-shadow`. For a bushy
  brow, set `bushy` from 0 to 1. About 0.5 is clearly bushy.
- `mouth`: the corners `back` and `front`, and `control` for the curve. In the
  side view, `front` is on the outline of the lips.
- `turn`: the ellipse of the face on each head, and `slide`, how far the face
  moves before the drawings change. The eyes of the two views must be at about
  the same height, so that the head doesn't jump. If they aren't, change the
  pivot of `headFront`.

The fixed colors of the face are in `colors`. `skin` and `lid` must be the skin
color in `roles.json`.

### 8. Add the color settings

Write `redraw/presets.json`, with the settings in the order of the app. The
first preset is the drawing as it is:

```json
{
  "skin": { "roles": ["skin"], "presets": ["tan", "pale", "brown"] },
  "robe": { "roles": ["robe"], "presets": ["blue", "red", "moss=#5a7040"] },
  "trim": {
    "palette": "metal",
    "roles": ["trim"],
    "presets": ["gold", "silver"]
  }
}
```

```sh
python3 assets/tools/jointed/colors.py $X
```

Every character needs settings for the skin, the hair, the eyes, each piece of
clothing, and the outline. Give each 5 to 9 presets. The names of the ready-made
colors are at the top of `colors.py`. To set the shadow of a color too, write
`white=#eeebe4/#c9c4bc`. `colors.py` can't mix a color from two others, such as
stubble from the skin and a dark brown. For that, write a script in `redraw/`
that runs after `colors.py`, such as `stubble.py` of the knight. Setting ids and
preset ids are permanent after the character is in the app. Reuse the ids of
other characters, which have translations already.

### 9. Check

```sh
mise exec -- uv run --script assets/tools/jointed/sheet.py $X $W/sheets
mise exec -- pnpm render-rig $X $W/zoom.png --camera --box=-120,-780,240,240 --scale 4
```

`sheet.py` draws `body`, `motions`, `changes`, `holds`, `faces`, and `colors`.
Look at each one, and zoom in on the head, the hands, and the joints. Check
that:

1. The character has the look and the proportions of the concept art.
2. No skin or background shows between the head, the neck, and the collar, in
   both views and in the bow.
3. The lines are equally thick on all pieces.
4. The elbow and the knee bend without a corner or a fold, also in `sit` and
   `crouch`.
5. The feet stand on the ground line, and the hem and the legs don't separate.
6. The hands and the cuffs meet in the wave. The near arm is in front of the
   whole head in the wave and in the dance, where the hands are highest at about
   2.3 seconds.
7. The mouth and the eyes work in every expression, and shut eyes show a line.
8. In `holds`, the fist closes around the handle of the sword and the staff, and
   the hand reaches the lantern on the ground.
9. The finger points in every direction, and the wrist fits the sleeve, also
   when the character points back. `sheet.py` doesn't draw this. Use
   `pnpm render-rig` with `--point`, such as `--point 'near -600,-620'`.
10. The darkest and the lightest presets still show the folds and the lines.

Then open the character studio with `pnpm studio`. Its "Rig" panel moves the
joints on the posed character, and the camera button turns the head. Save, and
run `sheet.py` again.

### 10. Add the character to the app

1. Add the name to `character.fantasy/<name>`, in Finnish and English, in the
   translation files of the web app and of the studio. Add the names of new
   color settings under `colorSetting` in both. In the studio, new layers need a
   name under `layer`. Add the id of the character to a category in
   `apps/web/src/library/categories.ts`.
2. Add the character to the rig kinds in `apps/web/src/format/format.test.ts`,
   and its settings and presets to `apps/web/src/format/colorIds.ts`.
3. Write `LOG.md` next to `rig.json`: the images with their seeds, the folder of
   the PNG files, the eye commands, and what you fixed by hand.
4. Commit the SVGs, `rig.json`, `LOG.md`, and `redraw/`. Leave out the PNG
   files.
5. Run `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, and `pnpm test`.

## Add another head

The user can pick the head of a character if `rig.json` has more than one. The
mage has an example. The first option is the rig as it is, and each of the
others lists what it changes:

```json
{
  "pieceSettings": [
    {
      "id": "head",
      "options": [
        { "id": "wise" },
        {
          "id": "classic",
          "parts": { "head": {}, "headFront": {} },
          "scales": { "head": 0.215, "headFront": 0.215 },
          "hanging": { "head.beard": {}, "headFront.beard": {} },
          "face": {},
          "faceFront": {},
          "turn": {}
        }
      ]
    }
  ]
}
```

The objects that are empty here have the same content as in the rig. `parts`,
`scales`, `hanging`, and `colors` change only the keys that the option lists,
and `null` removes a key. Any other field replaces the whole field of the rig.
Leave out what doesn't differ.

1. Name the pieces `head-<option>` and `head-<option>-front`, and their layers
   `head-<option>-hat` and so on. Write a function for each view in `prep.py`.
2. Use the color roles and the layer ids of the other head, so that the color
   settings and the draw order work for both. A head can have a role that the
   others lack, such as the helmet of the dwarf. The app hides a color setting
   that colors nothing in the picked pieces.
3. Set the pivot and the scale so that the neck, the eyes, and the mouth are at
   about the same place on the body as those of the other head.
4. Draw the head with `pnpm render-rig $X out.png --pieces head=<option>`. Check
   the head in both views, with each expression, in the bow, and in the wave.
   `sheet.py` draws only the first option.
5. Add the name of the option as `pieceOption.head.<option>` to the translation
   files of the web app and of the studio, and the option to
   `apps/web/src/format/pieceIds.ts`.

Option ids are permanent after the character is in the app, like preset ids. To
change the default head of a character that is in the app, keep the old one as
an option.

## Usual mistakes

- **The side view is turned to the viewer.** If both eyes or both legs show,
  generate again. A fix by hand doesn't work.
- **The torso has sleeves.** Then a second arm shows behind the moving one. Ask
  for "a plain round armhole seam".
- **A dark line crosses the neck or the wrist.** A cut edge must have no line.
  `redraw.py` removes it where `erase` or `keep` made the cut. It stays if you
  drew a line there.
- **Shadows turn into lines, or lines are missing.** Change `line` in `Piece`.
- **Dots and specks.** Raise `faint` in `Piece`.
- **Two roles swap places in the SVG.** Their colors are too close. Give one a
  second color in `roles.json`.
- **A color preset leaves a spot in the old color.** The spot has another role.
  Find it in the SVG by its class, and correct the colors in `prep.py`.
- **A walking character slides or limps.** The `heel`, the `ball`, or the
  `ankle` is wrong. The motion itself needs no change.
- **The knee bends at the wrong place.** The `knee` isn't at the knee of the
  drawing.

## Limits

- Only the head can face the camera. The body stays in the side view.
- A character can hold one prop in each hand, but it can't hold one prop with
  both hands.
- A staff in the near hand can cover a part of the face when the character bows.
- A wide skirt or robe can show a small crease at the hips in `crouch` and
  `sit`.
- A character can't use a prop, such as drink from a cup.
- The `sit` clip has the seat at the height of the knees. The user puts a chair
  or a bench behind the character.
