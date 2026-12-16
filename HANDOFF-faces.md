# Handoff: the `faces` branch

This file records the state of the `faces` branch for the next session. Delete
it before the branch is merged.

## Goal

Talking and facial expressions are apart from the actions of an actor. The heads
of the characters draw no eyes and no mouths: the renderer draws the whole eye,
the brow and the mouth from the face data of each rig. The requirements are in
`specs/faces.md`. `ARCHITECTURE.md` ("Faces") and `assets/cutout-toons.md`
describe how it works and how to make a face.

## Decisions made with the user

- A talk span has a start and a length. An attached bubble makes its actor talk
  unless the bubble turns it off. Old attached bubbles talk by default after the
  upgrade, with no `talk: false` added.
- There are 7 expressions. Each one lasts until the next expression of the actor
  and has a strength from 0 % to 200 %. Past 100 % the face goes further than
  the character is tuned for.
- Format version 2 converts each old `talk` action into an `idle` action and a
  talk span. A last talk ends where the old scene ended. The old format is not
  kept. The `wave` clip no longer talks. The hen's squawk in `flap` stays, as
  `beakOpen` in the bird pose.
- Every drawn eye has a full outline and a black pupil by default. The eye color
  settings stay.
- The wizard, the squirrel and the bunny have no drawn brow (`"brow": false`).
  The wizard's traced bushy brows stay still.
- The dimple at the back corner of the mouth was removed. The user found that it
  made the artwork look odd.
- The studio and the renderer allow about twice the earlier range for every face
  setting, so that faces can be radical, such as bulging eyes. The exceptions
  are the lids, which stop at shut. An expression can open the mouth up to 2
  (`MAX_MOUTH_OPEN`), and talking opens a wide mouth at least `WIDE_TALK` (0.35)
  more.

## Committed (32 commits, `f7aec5f`..`ed44445`)

- The spec, the startup upgrade of saved cartoons with the broken mark, and
  format version 2 with the converter.
- Talk spans, expressions, the face lane in the editor, the bubble talk toggle,
  and the Face tab in the studio.
- Drawn eyes and mouths for 9 characters: the boy, the grandma, the raincoat
  girl, the quartermaster, the emo girl, the captain, the bunny, the duck and
  the hen.
- The rig setting that turns off the drawn brow, used by the wizard (`ed44445`).

Every commit up to `5ad9a1a` was reviewed with the `scoped-review` skill, and
its findings were fixed and verified. `ed44445` has not been reviewed.

## The last commit (`0706466`)

Everything below is in one commit. It passes lint, typecheck, test and build,
but nothing has been reviewed.

1. The wizard's drawn face, with the head SVG that the user edited by hand: no
   eye, no pupil, no spur on the brow underline, and no beard strokes near the
   mouth. His mouth patch is removed.
2. The squirrel's drawn face, with the head SVG that the user edited by hand.
   Her mouth patch is removed.
3. The removal of the support for traced faces: `eyeDrawing` is required, and
   `mouthPatch` and the traced-face branches are gone. The three last items in
   `specs/faces.md` are ticked. A patch of only this step is at
   `/Users/thaapasa/agents/scratch/toonhouse/faces-2026-12-11/squirrel/transition.patch`.
4. The "Eye base" settings in the studio: `offset`, `scale`, `pupilScale`,
   `pupilOffset` and `lineScale` on `DrawnEye`. A new item in `specs/studio.md`
   is ticked.
5. Black pupils on every character, as the first preset of each `eyes` setting.
   No setting or preset id was renamed or removed.
6. `"brow": false` on the squirrel and the bunny.
7. The removal of the dimple: `mouth.corner` is gone from the rig type, the
   renderer and seven rigs.
8. The wider ranges: the studio fields, `EYE_LIMIT` in the renderer, strength up
   to 200 % (`MAX_EXPRESSION_STRENGTH` in the model, used by the schema, the
   editor and the studio), `MAX_MOUTH_OPEN` and `WIDE_TALK`. The strength item
   in `specs/faces.md` now says 200 %.

## Left before merging

1. The user tunes the faces of all 11 characters by hand in the studio. The
   studio opens a face from a URL such as
   `?character=sunny%2Fblond-boy&face=angry&strength=50&talk=1`.
2. Add an entry for the wizard's conversion to his `LOG.md`. Never add AI
   attribution lines to the commits.
3. Review `ed44445` and `0706466` with the `scoped-review` skill, and fix what
   it finds.
4. Decide with the user:
   - The captain's traced lips (`c-lips` in `head-front.svg`) stay under the
     drawn mouth, so a frown runs across lips that don't move. Either remove
     them or draw lips in code.
   - Optionally, delete the traced brows of the captain, the quartermaster and
     the raincoat girl in Affinity. Then remove the skin paths, with their
     skin-colored strokes, that cover the brows now.
5. Known visual issues for the tuning:
   - When the squirrel is surprised or scared, her eye grows past the top of the
     muzzle, so a blink paints a small fur-colored bump on it.
   - The open mouths of the quartermaster and the grandma are small.
   - At high zoom, some fitted eye outlines wobble.
   - The boy's brow touches the fringe when he is surprised, sad or scared.
   - A blink may nick the wizard's brow underline by under a pixel.
6. Before deploying, copy the production database (`prod/copy-db`), start the
   server and read the "Upgraded N cartoons, M broken" line. In the sandbox's
   development database, 7 cartoons are broken because their backgrounds have no
   pack prefix (such as `meadow`). They were already invalid in version 1.
7. Delete this file.

## Working notes

- Run the checks with `mise exec -- pnpm lint`, and the same for `typecheck`,
  `test`, `build` and `format`. The server tests need the database:
  `docker compose up --detach --wait db`.
- An Affinity export drops the `c-<role>` classes and writes the colors as
  `style="fill:rgb(…)"`. After each export, write the paths back as
  `<path fill="#hex" class="c-<role>" d="…"/>` in a plain
  `<svg xmlns width height viewBox>`, keep the path order, and render the head
  on magenta (`pnpm render-svg … --background '#ff00ff'`) to check for holes.
  Ask the user before you edit a head by hand.
- The plans, the review reports, the contact sheets and the raw Affinity exports
  are in `/Users/thaapasa/agents/scratch/toonhouse/faces-2026-12-10/` and
  `/Users/thaapasa/agents/scratch/toonhouse/faces-2026-12-11/`.
