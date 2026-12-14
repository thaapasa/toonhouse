# Boy

The boy was made in the 2D motion prototype, and
[prototypes/LOG.md](../../../../../prototypes/LOG.md) describes how. This log
covers the changes after he moved to the app.

## Redrawn parts

The traced parts had stacked shapes in many shades, rough edges and seams. The
head, the torso, the hands and the foot were redrawn with `redraw-image` from
the traced SVGs of commit `21d5f56`. The configs are in `redraw/`. Their source
is `assets/work/boy-traced/<part>.svg`, which you get back with:

```sh
mkdir -p assets/work/boy-traced
for p in head torso hand hand-open foot; do
  git show 21d5f56:assets/characters/boy/$p.svg > assets/work/boy-traced/$p.svg
done
```

- The outline of every part is `#422517` and the skin is `#fbc688`, the same as
  `colors.outline` and `colors.skin` of the rig. The mouth patch and
  `colors.lid` use the same skin.
- The traced shades went to the color they belong to, and these details went
  with them: the darker patch on the neck, the darker streak in the hair, and
  the dark red tongue of the shoe.
- On the open hand, the light brown knuckle crease is now in the outline color.
- On the torso, the dark green split line between the legs of the shorts is in
  the outline color, and the dark green band along the edge of the shorts is
  part of the shorts. The shirt is one shape under its stripes.
- The outline around the shorts is thicker on the right side, as in the traced
  SVG.
- Each fill path has the class of its color role, such as `c-skin`. The white
  sole, toe cap and laces of the shoe are one role, `shoe-trim`.
- The lines inside the outline are paths of their own (`lines` in the configs):
  the mouth, the lid line, the ear and its curl on the head, the finger gaps and
  the creases on the hands, the waistband and the split line of the torso, and
  the lace outlines and the sole line of the shoe.

## Color presets

The boy has color settings for the skin, the hair, the eyes, the shirt, the
shorts, the shoes and the outline. An eye preset colors the pupil. A shirt
preset colors the stripes too, and a shoe preset colors the trim. The eyelids
follow the skin, and the sleeves follow the shirt. The mouth patch got the class
`c-skin`, so that it follows the skin.

The outline is one color for the whole boy. The lines of the face, `colors.line`
and the line of the mouth patch, were `#44260c`, next to the `#422517` of the
outline. They are now the outline color, and `colors.line` follows the outline
role, so that the outline preset colors every line.

The black hair is `#2e2826`, a little lighter than the outline, so that the
outline still shows around the hair.

## Face

The face data for the expressions came with the faces feature.

- The drawn mouth at rest now lies on the traced mouth line, so that the mouth
  doesn't jump when an expression starts. The old corners were placed for the
  open grin of the prototype head. The dimple moved with the back corner.
- The mouth patch was redrawn. Its profile line follows the traced profile from
  under the nose to the chin, so that the profile stays in place when the patch
  comes and goes.
- The head has no traced brows. At first the brow at rest sat on the edge of the
  fringe, which ended in a hook over the eye, so that it showed only when it
  moved. See "Redrawn fringe" for how that changed.
- Angry lowers the brow more than the default and frowns more, and scared opens
  the mouth a little more and narrows it, because the defaults read weakly on
  his small mouth.

The checks were contact sheets of every expression at full and half strength, at
rest, talking and half blinked, and screenshots of the studio at a normal size.

### Drawn eye and mouth

The boy was the first character whose head draws no eye and no mouth. The code
draws both from his rig, so that the eye can open wide and look around, and the
mouth looks the same at rest as when it moves.

- The white, the pupil, the front arc around the eye and the mouth line were
  removed from `head.svg`. The skin under them had no holes, so the head needed
  no new skin path. The mouth patch was deleted.
- `face.eyeDrawing` redraws the traced eye by hand: an egg-shaped white, a
  tilted pupil and the front arc as one 4 px line. `colors.eye` and
  `colors.pupil` have the colors of the traced white and pupil, and the `eyes`
  setting still colors the pupil.
- The box of the eye, `face.eye`, is 1 px wider and 0.5 px further to the front,
  so that the lids cover the round end of the arc when the eye is shut.
- The mouth corners, the bend and `lineWidth` were fitted to the traced mouth
  line, which is thin at the back and thicker at the front. The fit is within
  about 0.5 px, apart from the small upturned tick at the front tip, which one
  quadratic curve can't follow, so the drawn mouth has none. The front corner is
  at the end of the traced line, so the open mouth is a little narrower than the
  old one over the patch.
- The eye uses the defaults of the renderer for how much it grows, how much the
  pupil grows and how far it moves.

The check was a contact sheet of every expression at full strength, at rest,
talking and half blinked, before and after, with two eye outlines: the traced
front arc only, and a full outline around the eye. The user picked the full
outline, so the eye has a second, 2.5 px line around the bottom and the back,
and every drawn eye gets a full outline.

The surprised and scared eyes grew about 24 % in height at first, which looked
too big. The renderer defaults of `eyeOpen` went down to 0.5 for surprised and
0.4 for scared, so the eyes grow about 15 % and 12 %, on every character.

### Redrawn fringe

The user redrew the fringe of `head.svg` in Affinity to take out the hook over
the eye, which read as a brow. The code brow is now the only brow. Affinity
dropped the role classes, so they were put back, and the file has the same paths
in the same order as before. Only the fringe changed: a pixel diff of the old
and the new head shows changes only above the eye, so the eye box, the mouth and
the profile are as before.

The brow moved down to the bare forehead between the fringe and the eye, and it
got a little shorter and wider to read at a normal size. It moves only 6.5 px up
at full raise, because the fringe is close above it. A surprised brow touches
the edge of the fringe, and the front end of a sad or scared brow, which tilts
up, reaches it too.
