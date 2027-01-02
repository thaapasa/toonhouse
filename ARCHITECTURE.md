# Architecture

Toonhouse is a TypeScript monorepo with pnpm workspaces. This page describes the
planned structure. So far, the character studio, the packages it uses, the first
parts of the server, the first version of the scene editor and the player exist.
The export client doesn't.

The requirements are in [specs/](specs/README.md), and the UI design is in
[design/Toonhouse/](design/Toonhouse/README.md).

## Apps

- **Web app** (`apps/web`): the player and the editor, built with React and
  Vite. The server serves it, and it runs at https://piirretyt.pomeranssi.fi.
  The editor works on an iPad.
- **Server** (`apps/server`): a Node server that stores the cartoons and serves
  the assets and the web app. It never renders video. See [Server](#server).
- **Export client** (`apps/export`): a CLI that runs on the user's own computer.
  It downloads a cartoon from the server, renders it frame by frame and writes
  the video or the images to the local disk.
- **Character studio** (`apps/studio`): a development tool for making
  characters, props, backgrounds and clips. It runs only on the Vite dev server,
  and it writes its changes to the files in `assets/`. The files are committed
  to the repo. The production build doesn't include the studio.

The editor exists only in the web app. To edit on a computer, the user opens the
same web app in a browser.

## Packages

- `packages/model`: the types of the cartoon, rig and clip formats. Their
  schemas are in `packages/api`.
- `packages/renderer`: computes what the cartoon looks like at a given time. It
  has no UI and runs in the browser, in Node and in headless Chromium. See
  [The frame of a scene](#the-frame-of-a-scene).
- `packages/api`: the Zod schemas of the API between the server and the web app.
  Both validate the requests and the responses with them.
- `packages/stage`: the React code that the web app and the studio share: the
  stage that draws the renderer output, the `usePlayback` hook that plays it,
  and the code that finds the SVG files of a rig or a background. The playback
  controls are in each app.

## Deterministic rendering

The picture of a scene is a pure function of the scene data and the time `t`.
The renderer returns a tree of things to draw, in the draw order, each with its
transform. The editor draws that tree as SVG, and export draws it on a canvas.

Because of this, export never records live playback. It steps `t` one frame at a
time and renders each frame at the chosen resolution. The export client runs the
renderer in headless Chromium through Playwright and pipes the frames to ffmpeg.
Export in the browser, with WebCodecs and the File System Access API, may come
later.

### The frame of a scene

The renderer puts together the frame of a scene at time `t` with `sceneFrame`:
where each actor is, its clip frame and its drawing, its size on the background,
the sky and the weather, the bubbles with their fonts and anchors, the view of
the camera, and the tree to draw. `cartoonTime` maps a time of the cartoon to a
scene and a time in it. The editor, the player and the preview image use both,
and export will too.

The renderer doesn't load the library. The app passes it a `Library`, which
gives the rig of a character or a prop, a background by its id, and the default
bubble fonts of the asset packs. So the renderer runs anywhere that can give it
the JSON files, and it never needs the SVG files.

If a scene refers to a character or a prop that the library doesn't have, the
frame leaves that actor out. The timeline and the properties pane leave it out
too, and the user can't select it. So a cartoon that refers to a removed asset
still opens and plays.

## Assets

All graphics are SVG, so they stay sharp at any size.

- A **rig** is a character or a prop: a tree of bones joined at pivot points,
  with a part on each bone. A part has one or more SVG layers.
- A **background** has layers at different depths. It is not a rig.
- A **clip** is a short motion, such as a walk cycle. A clip works on any rig of
  the same kind.
- A **scene** has a background and actors. Each actor uses a rig and has a list
  of actions on the timeline.

### Cutout characters and code clips

The first characters are cutouts, as in the 2D motion prototype in
`prototypes/`. Traced pieces make the head, the torso, the hands and the feet.
The renderer draws the arms and the legs between them as rubber hoses, which
bend to reach the hands and the feet. Each character has a folder in
`assets/packs/<pack>/characters/` with a `rig.json` and its SVG pieces.

Birds have a rig of their own kind. Traced pieces make the head, the body with
the tail, a folded and an open wing, and the feet. The renderer draws the legs,
and a neck between the body and the head if the rig has one. Each leg has two
straight bones that bend backwards at the joint, as on a real bird, and the head
can move forward and back on the neck as well as turn.

Rabbits have a third kind of rig. Traced pieces make the head, an ear, the body
with the haunch and the tail, a front paw and a long hind foot. Both ears use
the same piece, and so do both paws and both feet. The ears turn on the head, so
they can trail behind in a hop and flick to listen. The front legs are rubber
hoses, and each hind leg has two straight bones from the hip to the heel with
the knee bending forwards.

Props have a rig kind of their own, `prop`, for scenery such as trees and
bushes. A prop rig is a small tree of bones in `assets/packs/<pack>/props/`,
each with a part, such as a trunk with a few clumps of leaves for the crown.
Several bones can carry the same part. The pivot of the part of the root bone is
the ground point of the prop. A prop has two clips: `idle` stands still, and
`rustle` sways each bone and squashes its part a little, as far as the `sway` of
the bone in the rig sets. Each bone sways in its own phase, from its place in
the rig, so that the clumps of a crown don't move together. The clip gives only
the strength of the wind and where the gusts are, so it works on every prop.

A clip works on the rigs of one kind only.

### Jointed characters

The people of the fantasy pack have a rig kind of their own, `jointed`. The
cutout characters keep their rig, their clips and their look, because saved
cartoons use them. Read
[assets/jointed-characters.md](assets/jointed-characters.md) for how to make
one.

- **Bent parts.** The arm and the leg are one drawing each, hanging straight
  down. The renderer gives a bent part as a `bent` node: a grid over the drawing
  with the new place of each corner. `packages/stage` moves the points of the
  SVG paths with the grid and draws the paths in the colors of the actor. The
  renderer doesn't read the SVG files, so it stays pure and small. A browser
  can't bend a `<use>` of a symbol, and an SVG filter that could is slow on an
  iPad.
- **Clips.** The characters have different proportions, so a clip gives only the
  motion and the time in it. `drawJointed` makes the pose from the lengths of
  the rig. The walk plans where each foot stands on the ground and bends the leg
  to reach it, so the feet don't slide on any body.
- **Changes between clips.** The scene tells the renderer what the actor did
  before the clip and how long ago. For the first moments the pose keeps what is
  left of the old place and speed, and each foot moves with a step. This is a
  function of the time only, so the user can still jump to any moment.
- **Clips that play once.** `bow` has `loops: false`. If the action lasts longer
  than the clip, the actor stands in `idle` until the action ends.
- **Looking at the camera.** An action with `look: 'camera'` turns the head. The
  face slides over the side view of the head, the drawing changes to the front
  view during a blink, and the face slides to its place. The body stays in the
  side view.
- **Arm actions.** `arms` of an actor lists what its hands do apart from the
  body: waves, holds, gestures and pointing. `drawJointed` first makes the pose
  of the clip and then moves the arms on top of it, so an actor can wave or
  carry something in any clip. To reach a prop, the body bends as far as the arm
  needs. An arm that points gets its target again for each frame, so it follows
  a target that moves. A prop in a hand counts as being in front of the chest of
  its holder, because its exact place is known only after the holder is drawn,
  and two actors could point at each other's props.
- **Held props.** A held prop stays an actor of the scene, and only the holder
  has the data of the hold. `sceneHolds` works out from the actions when each
  prop changes hands, and `holdsAt` gives who has it at `t` and where it was put
  last. Nothing is saved between the frames, so the user can jump to any moment.
  The renderer draws the prop inside the drawing of its holder, in the slot of
  the hand, so it gets the size, the direction, and the draw order of the
  holder. `hold` in the rig of the prop chooses the pose of the arm. Only a prop
  can be held, because two characters could hold each other in a circle.
- **Skirts, cloaks and beards.** A skirt or a robe hangs from the hips, widens
  where a leg would stick out, and lies over the thighs of a sitting character.
  Other hanging cloth and hair is listed in `hanging` in the rig.
- **Shadow.** A jointed character has a soft shadow under each foot, an ellipse
  with a color that fades towards its edge. The other characters don't get one,
  because saved cartoons must look as before.

Bent parts cost more to draw than the others, since every point moves on each
frame. In a production build with the processor slowed down to a quarter, three
walking explorers take 10 ms for each frame, against 3 ms for three cutout
characters. Five characters with seven props take 14 ms. So keep the drawings of
bent parts small, below 25 kB. The torso bends only when it leans more than a
few degrees against the hips, and it is drawn as an ordinary part the rest of
the time.

### Layers and draw order

Each part has a main layer, the `svg` of the part in `rig.json`, and it can list
more layers in `layers`, such as the back hair and the front hair of the head.
All layers of a part are drawn in the pixels of the part, so they move with its
bone. The things that the renderer draws on a part, such as the eyelids on the
head, go with the main layer.

The renderer draws each rig kind as a fixed set of slots, such as the near hand,
the far leg or the head. A slot is either a limb that the renderer draws or a
part on a bone. A prop has one slot for each bone, in the order of its bones.
Each slot has one entry in the draw order for the limb or the main layer, and
one for each other layer of its part, with the id `slot.layer`. The renderer
computes the full transform of every entry and then draws the entries in the
draw order, not in the order of the bones. So the front hair can go in front of
the near arm while the back hair is behind the torso, although both move with
the head. The entries on the far side get the far shade of the rig each,
wherever they are in the order.

Each rig kind has a default draw order in `packages/renderer`. A rig can set its
own in `drawOrder`, a flat list of entry ids from the back to the front. If that
list leaves out an entry, such as a layer added later, the entry goes after the
entry before it in the default order. The developer changes the draw order in
the character studio.

A jointed character with a cape draws the near arm twice. The cape covers the
shoulder, the head covers the cape, and a raised arm covers the head, so no
single place fits the arm. The entry `armFront` is a copy in front of the head,
with a hole where the cape is. The order is the same in every pose, so nothing
jumps when the arm moves.

### Colors

The paths of the SVG layers have the class of their color role, such as `c-skin`
or `c-shirt`. A rig lists its color settings in `colorSettings`, such as the
hair or the shirt, and each setting has a list of color presets. A preset gives
colors to one or more roles, so a shirt preset can color the stripes too. The
first preset of a setting is the default, and it has the colors of the drawings.

`presetColors` in `packages/renderer` turns the presets that the user picked
into a color for each role. Two places use those colors:

- `PartSymbols` in `packages/stage` paints each path of a role in the color of
  the role, when it parses the SVG layers.
- `colorRig` gives the colors to what the renderer draws itself, such as the
  rubber-hose limbs, the sleeves, the eyelids and a drawn eye. Each drawn color
  follows the role of the same name, such as `skin` or `outline`, or the role
  that `colorRoles` of the rig names for it, such as `lid: "skin"`. A drawn eye
  has the roles `eye` for the white and `pupil` for the pupil, so the eye color
  setting of a character works for a drawn eye as it did for a traced one.

A preset can also draw a pattern over a role, such as stars on a robe, in
`patterns`. `PartSymbols` draws the tiles of the pattern over each path of the
role, clipped to the path. `packages/stage` draws the tiles in code from a fixed
layout, such as stars or flowers in one or two colors. The pattern is in the
pixels of the part, so it moves with the part, and the lines drawn after the
path stay on top of it. The tiles are shapes in the symbol and not an SVG
`<pattern>`, because the browser takes a `<pattern>` from the symbol in the
`<defs>` and not from the copy that a `<use>` draws, so it wouldn't get the tint
of the part. The limbs that the renderer draws get the color of the role but not
its pattern, because a pattern on a bending limb would stay still while the limb
moves.

The colors and the patterns are data of the rig, so the renderer stays pure. A
test in `apps/studio` checks that every role in a preset is in the SVG layers or
drawn by the renderer, and that the first preset matches the drawings.

### Piece settings

A jointed character can have piece settings in `pieceSettings` of its rig, such
as the head, and the user picks one option for each. The first option is the rig
as it is. Each other option is a set of changes to the rig, so it can bring its
own parts with their scales, hanging hair, face data and draw order. An option
changes `parts`, `scales`, `hanging` and `colors` key by key, where null removes
a key, and it replaces every other field whole. The options of several settings
apply in the order of the settings.

All the options share the color settings of the rig. So the paths of every
option use the same color roles, and a change of the head keeps the color of the
beard. The editor hides a color setting that colors nothing in the picked
pieces, such as the helmet of the dwarf when his head has none.

`pieceRig` in `packages/renderer` makes the rig of a choice. It gives the same
object for the same choice each time, because the app keeps the SVG files by
this object, and the renderer some of its work. An unknown option gives the
default one.

`Library.rig` gives the rig in its default pieces. Code that draws or measures
an actor takes the rig from `actorRig` instead, and the web app takes the SVG
files from `actorAsset`. Only the SVG files of the picked options load, but the
app throws at the start if a file of any option is missing.

In the character studio, the developer can preview the options. The studio edits
and saves only the rig with the default options. To change another option, edit
`rig.json`.

### The cast

The content of a cartoon has a `cast`: the cast members, each with a name, the
character or the prop of the library, and its `settings`. An actor can name a
cast member in `cast`, and it keeps the asset of the cast member in `asset` too,
so the code that needs only the rig doesn't look up the cast. The settings of an
actor in its scene are in `overrides`. The settings are the size, the preset of
each color setting and the option of each piece setting, by the id of the
setting. A setting that a level leaves out comes from the level above: an actor
from its cast member, and a cast member from the library, which has the size 1,
the first preset of each color setting and the first option of each piece
setting.

`castScene` in `packages/renderer` works out the settings of each actor of a
scene from the cast, and the renderer draws the scene that it returns. So the
editor and the player call it before `sceneFrame`, and `cartoonTimeline` calls
it for each scene. The editor makes its edits on the scene as it is saved, and
the rest of the editor sees the worked-out settings.

If the cast no longer has the cast member of an actor, the actor starts from the
library, as an actor without a cast member does. When the user removes a cast
member, the editor first copies its settings into the overrides of each of its
actors, so that they look the same as before.

### Backgrounds

Each background has a folder in `assets/packs/<pack>/backgrounds/` with a
`background.json` and its SVG files. The frame of a background is 16:9, in its
own pixels.

- The **layers** go from the far to the near, which is also the draw order. Each
  layer is an SVG of the whole frame with a depth from 0 to 1. A layer at depth
  0 is infinitely far away, and the ground layer is at depth 1. A background has
  no sky of its own: the renderer draws the sky of the scene behind the layers,
  so the far layers have a transparent top.
- The **ground layer** is the layer that the actors stand on. Each actor has its
  own place on it, so actors can stand nearer to the camera or further from it.
  The background sets the size of the actors, as frame pixels for one pixel of a
  rig. The renderer draws the actors right after the ground layer, so the layers
  after it, such as grass at the bottom edge, are in front of them. The renderer
  draws the actors from the top of the frame to the bottom, so that the nearer
  actors are in front. The background also sets the start point, where an actor
  goes if the user doesn't pick a place.
- A background can have a **perspective**: the y of the horizon, and the y where
  an actor has the size of the background. The size of an actor grows evenly
  with its distance below the horizon, as on flat ground. Above the horizon, an
  actor keeps a tenth of its size, so that the user can still see and select it.
  An actor with a fixed size ignores the perspective. The user gives an actor a
  fixed size by turning off "follow the background".
- A background gives the **default sky** of the scenes on it, in `sky`, and the
  path of the sun and the moon, in `sun`. The path starts and ends behind a
  layer, so that the sun rises from behind it. An **indoor** background, with
  `indoor`, is a room, and the sky and the weather show only through holes in
  its layers, which are its windows.

A background is not a rig kind. It has no bones, no ground point and no clips,
and the camera moves its layers, which no rig has.

### Sky and weather

Each scene has a sky and a weather of its own, apart from its background, in
`sky` and `weather`. Both have start values and a list of changes on the
timeline. A change goes from where the scene is at its start to its target over
its length, with the easing of the camera moves, and the changes of one kind
don't overlap. The time of day is in hours and doesn't wrap, so a change to 30
goes on to 6 in the morning of the next day. A weather change sets only the
values that it names, such as the rain, and leaves the clouds as they are.
`skyStateAt` and `weatherAt` in `packages/renderer` compute the time of day and
the weather at `t`.

The look of the clouds, the drops, the flakes and the stars comes from the
`seed` of the scene, which the editor sets for a new scene. A scene without a
seed gets one from a hash of its id, so that moving the scene in the cartoon
keeps its look. `random` in `packages/renderer` turns the seed, the index of an
item and a channel into a number, and the renderer uses no other randomness.

The renderer draws the sky and the weather in the picture, at depth 0, in this
order:

1. The sky, a gradient. A preset sky has its own colors for the day, the dusk
   and the night, and the renderer blends them by the time of day. A sky that
   the user picks gets its dusk and night colors by mixing toward a night
   palette. Space stays dark, with stars, at any time.
2. The stars, which fade in at dusk, and the sun and the moon on the path of the
   background. The sun is up from 6 to 18, and the moon from 18 to 6.
3. The clouds. They have a fixed number of slots, and each slot gets its place,
   its size, its drawing, a threshold and a side of the frame from the seed. A
   slot shows when `clouds` passes its threshold, and it slides in from its side
   to its place, so that the clouds never appear in place. The clouds drift with
   the wind and come back on the other side of the frame. The cloud drawings
   can't cover the whole sky, so many dark clouds also turn the sky toward an
   overcast gray, by `clouds` times `cloudDark`, and the stars, the moon and the
   sun fade by the same amount.
4. The layers of the background. Outdoors, a veil of mist goes after each layer
   before the ground layer, so the far layers get hazier than the near ones, and
   the far rain and snow go right before the ground layer. Indoors, the mist and
   the rain and the snow go before the first layer, so they show only through
   the windows.
5. The actors and the layers in front of them.
6. Outdoors, the near rain and snow.

The night tints everything from the clouds on by multiplying its colors with a
blue color. Indoors the tint is weaker, as the room has lights. The sky, the
stars, the sun and the moon don't get the tint, and neither do the bubbles,
which the frame draws apart. A scene with the sun off has no sun, moon, stars or
night. The dark clouds and the far shade of a rig are tints too.

`tintNode` writes a tint into the colors of the shapes that the renderer draws,
and gives each part the tint as its `tint`. `PartSymbols` writes each hex color
of the SVG of a part as a CSS color that is multiplied by the custom properties
`--tr`, `--tg` and `--tb`, and `Drawing` sets those on the `<use>` of a part
with a tint. The custom properties inherit into the copy of the symbol that the
`<use>` draws, so each use of a symbol can have its own tint. The CSS colors
need relative color syntax, which Safari has from version 16.4.

The stage doesn't use SVG filters for the tints, because Safari draws everything
under a filter again on the CPU whenever anything under it moves. With rain over
the whole frame, that made playback on an iPad drop to a few frames a second.

A change of a tint still makes Safari style all the shapes of the tinted parts
again, which takes a while on an older iPad. So the night tint changes in 32
steps in each change of the phase, and the renderer rounds the tints of the
parts to 64 levels for each channel. The sky colors and the stars change in the
same steps, also when the clouds get darker, because a change of the sky makes
Safari draw the whole frame again. A tinted layer over the whole stage with
`mix-blend-mode: multiply` was faster, but it also tints the sky, the stars and
the moon, and anything that should stay untinted, such as a fire, would have to
go in front of the whole scene.

The clouds and the snow move sideways by the wind added up from the start of the
scene, `windDrift`, so that they don't jump when the wind changes. Between the
changes the wind stays the same, and over a change the sum has a closed form, so
the work grows with the number of changes and not with `t`. The rain and the
snow fall in loops, each drop and flake at its own speed. The amount of rain
sets only how many drops show, from the first one up, so the drops that fall
already keep falling when the rain gets heavier. Each band of rain or snow is
one path, so that the stage stays fast on an iPad.

The wind also sets how far the props sway in the `rustle` clip. The frame passes
the wind to the pose of the prop, so the clip itself gives only the gusts, and a
prop still rustles gently in still air.

The sun and the clouds are SVG drawings. An asset pack can have its own in
`sky/` in its folder, with their sizes and pivots in `sky.json`, as the fantasy
pack does. The other packs share the drawings in `assets/sky/`, and the renderer
has the sizes of those in `SHARED_SKY`. The drawings follow the asset pack of
the background of the scene: when the library loads, it adds them to each
background as `skyArt`, and the renderer takes the sizes from there. So the
saved cartoon says nothing about them. The moon, the stars, the rain, the snow
and the mist are drawn in code and look the same in every pack.

### Camera and parallax

The camera is the view of the ground layer: a rectangle with the shape of the
frame, set by its middle point and its zoom. At zoom 1 it shows the whole
background. The renderer clamps the camera so that it never zooms out past the
whole background or shows anything past its edges.

A layer at depth `d` zooms by `zoom ** d`, and the middle of its view moves from
the middle of the frame by `d` times as much as the camera. So a layer at depth
0 never moves, a layer at depth 1 moves with the camera, and each step in depth
zooms by the same factor, which looks more natural than a zoom that grows evenly
with the depth. With this formula the view of every layer stays inside the frame
whenever the view of the ground layer does, so only the camera needs clamping.

A scene stores its start view and a list of camera entries, which are the camera
moves and jumps, and the renderer computes the camera at `t` from them. Each
move starts from the view that the camera holds when the move starts, so the
move stores only the view that it goes to. Dragging either end of a move then
changes only its speed. A move zooms by the same factor in each step and moves
the view around the one point that stays in place on the screen. With that, a
zoom into a corner keeps the corner still, and each view between two views
inside the background is inside it too.

The renderer draws a background with its actors as one tree, in the pixels of
the picture, which has the size of the frame. Each actor is a group that names
the actor, because the parts of different actors can have the same ids. The
stage looks up the parts of a group under the prefix of its actor.

### Clips as code

For now, the clips are TypeScript code in `packages/renderer`: each clip is a
function from the time `t` to a pose and the blinks of the eyes. This kept the
motion of the prototype, where the walk ties the steps to the distance walked so
that the feet don't slide. Clips with keyframes, stored as JSON and edited in
the studio, may come later as a second kind of clip.

### Faces

The face of a character doesn't come from its clip. The renderer builds it in
`faceAt` from the scene data at `t`: the actor talks during its talk spans and
while its attached bubbles show, unless a bubble has `talk: false`. Times that
overlap join into one, so that the mouth doesn't close between two bubbles. The
mouth opens and closes at random, from a hash of the time and of the actor id,
so that two actors don't talk in step. It opens and closes smoothly at the ends
of each time. The face goes to `drawRig` in the options, apart from the frame of
the clip. A scene without a set length lasts until its last talk span ends, but
without the extra seconds that it gets after its last action. Format version 2
turned each `talk` action into a talk span, and a last one talked until the
scene ended, so the span ends there, and the scene keeps its old length.

The expressions of the actor give the weight of each expression at `t`. The face
is neutral until the first one, and it changes to each new expression over
`EXPRESSION_BLEND` seconds, from where it was. An expression changes the face by
the fields of `ExpressionShape`: it moves the brows, the lids and the mouth, and
on a drawn eye also the size of the eye and the pupil, and where the eye looks.
The renderer has a default shape for each expression, and each rig can change
the fields that don't suit its face in `face.expressions`. The rig also sets how
far a field goes at 1, such as how far the brow moves up, so the same expression
works on every face. The renderer draws the brows in code, apart from a head
with brows of its own, such as the bushy brows of the wizard, whose rig sets
`face.brow` to `false`. `face.brow.bushy` makes a brow drawn in code bushy, with
tufts of hair. A blink closes the lids from where the expression has them.

The head SVGs have no eyes and no mouths. The renderer draws the whole eye from
`face.eyeDrawing`, and on a cutout or a rabbit the whole mouth from
`face.mouth`, so each character keeps its own look in its rig data. A bird gets
only the eye in code, and its beak stays traced. `eyeNodes` draws the eye in
this order: the white in the `eye` color, the pupil in the `pupil` color clipped
to the white, the lines of the eye, and the lids. The lids cover the lines, so a
shut eye shows only skin and the lash line. The whole eye scales around the
middle of the `eye` box by `eyeOpen`, and the lids are in the same pixels, so a
blink shuts the eye at any size. The pupil moves by `lookX` and `lookY` up to
the reach of the eye, and grows around `pupilAt` by `pupilSize`. The mouth at
rest is the code mouth with the corners and the bend of the traced line, and
`mouth.lineWidth` tapers its line like a traced one, so the mouth doesn't change
when the character starts to talk.

While the actor talks, the mouth keeps the shape of the expression and opens
further.

A bird opens its beak. The hen's beak can't smile, so her brows and lids show
most of the expression. A clip can open the beak too as a part of its motion,
such as the squawk of `flap`, with `beakOpen` in the pose. A rabbit's smile
opens into a mouth with the front teeth under the upper lip.

### Speech bubbles

The renderer draws the speech bubbles too, on top of the actors. It wraps the
text of a bubble into lines itself, with the widths of the letters of each font
saved in the renderer by `pnpm font-metrics`, because it can't measure text
without a DOM. So a line breaks in the same place in the editor, the player and
the exported video. The stage draws the text with kerning and ligatures off,
since the saved widths leave them out. It keeps the contextual alternates on,
because a font whose letters join needs them for the joins. They can make a line
a few percent wider than measured, and the padding of the bubble takes that.

An attached bubble keeps its place as an offset from the ground point of its
actor, in the pixels of the actor at size 1. The offset grows and shrinks with
the actor, so that the bubble stays as near to the head, but the bubble itself
keeps its size.

The bubbles are placed on the ground layer, but the renderer draws them in the
picture of the camera, after it maps their places through the camera. So a
bubble keeps its size on the screen when the camera zooms, and it stays inside
the picture, not only inside the background.

### Files

The graphics are generated with AI and traced to SVG, as described in
[assets/CLAUDE.md](assets/CLAUDE.md). Rigs and backgrounds are JSON files. The
built-in characters, props, clips and backgrounds live in `assets/` and are
committed to the repo. The characters, the props and the backgrounds are in the
folders of their asset packs in `assets/packs/`, and the id of each one is
`<pack>/<name>`, such as `sunny/oak`. The pack is part of the id, so a new pack
can use any name without checking the other packs. The test art in
`assets/fixtures/`, two backgrounds, one of them indoors, and two props made of
simple shapes, is not part of the library. Only the tests use it. The server
stores the cartoons that users make.

## Server

The server is a [Hono](https://hono.dev) app on Node. Node runs the `.ts` files
directly, so the server has no build step. It stores its data in PostgreSQL and
uses hand-written SQL with [`postgres`](https://github.com/porsager/postgres).
The migrations are numbered `.sql` files in `apps/server/migrations`, and the
server applies the new ones at startup. The server follows the server of the
[cookbook](https://github.com/thaapasa/cookbook), so that the two work the same
way.

### Cartoon format versions

The server stores the content of a cartoon, its scenes with their actors and
actions, as JSON in the `content` column of the cartoon. `packages/model` has
its types, and `packages/api` the schema that checks a save, with the limits of
the content. The editor keeps the content inside the same limits, so that a save
doesn't fail on them. The schemas also refuse text that PostgreSQL can't store:
the NUL character and a lone UTF-16 surrogate. The check of the content covers
every string and key, including the fields that the schema doesn't know.

Each saved cartoon has the version number of its data format. A change that
keeps the old cartoons valid, such as a new optional field, keeps the version as
it is. Each object in the schema keeps the fields that it doesn't know, so a web
app that is older than the server keeps the new fields when it saves, and the
server stores them.

Users have saved cartoons in the deployed app, so every change that breaks the
saved cartoons needs a new version and a converter. The tests in
`apps/web/src/format` keep a saved cartoon of version 1 that uses every field,
and a list of the library ids that saved cartoons refer to, with the ids of the
color settings and their presets, and of the piece settings and their options.
They fail when a change could break the saved cartoons. If they fail, add a new
version and a converter instead of updating the tests.

Every save from the web app includes the version that the web app knows. If the
version is older than the latest, the server refuses the save with 409, and the
web app loads the new version. The unsaved edits can be lost, which is rare
enough to accept: the web app checks for a new version each time it comes back
to the foreground, and saves the edits before it loads the new version.

Each save also names the revision of the content that it edited, and the
revision goes up by one with each save. If someone has saved the cartoon after
that revision, in another window or on another device, the server refuses the
save with 409 too. The editor then lets the user keep their version, which it
saves over the other one, or load the saved version.

A 409 can also come from a save of the same editor whose answer was lost. So
each time the editor opens, it makes a random editor ID, and each save sends it.
The server stores the ID of the latest save with the content. On a 409, the
editor loads the content, and if the ID is its own, it goes on from that
revision. The edits that an editor keeps in the browser have its ID and revision
too. The next editor that goes on with them counts only one save of that editor
as its own: the save of the kept edits as the next revision, which a closing
editor sends. A later save of that editor may have newer edits, since it may
still be open in another window.

#### Upgrades

A change that breaks the old cartoons gets a new version and an upgrade. When
the format changes so that old cartoons no longer fit it, `CARTOON_VERSION` goes
up by one, and `CONVERTERS` in `packages/model` gets a converter from the
previous version to the new one. The converters are pure functions on plain
JSON, and `upgradeContent` runs them in a chain, so a cartoon at version 1 goes
through every converter up to the latest version. The schema checks the result
after the last converter. The tests in `apps/web/src/format` keep a saved
cartoon of each old version and check that it upgrades to the latest one.

A change to the library can also need a new version. If a character, a prop, a
clip or a background is renamed, removed or changes its structure, such as the
bones of a rig, the converter updates the cartoons that refer to it.

At startup, after the migrations, the server upgrades every cartoon that has an
older version and saves the result. The upgrade keeps the revision of the
content, so an editor that is still open on the old version gets 409 for the
version at its next save and loads the new web app. If a converter or the schema
fails on a cartoon, the server logs the error, marks the cartoon as broken in
`content_broken`, and goes on. It tries the broken cartoons again at each
startup, so a fixed converter or content fixed by hand clears the mark. The list
shows a broken cartoon with a mark, the server answers 409 with the reason
`broken` to a load or a save of its content, and the web app doesn't open it.
The developer can then fix it by hand. Because of this, the server reads and
sends only cartoons in the latest format.

The editor upgrades the edits that it kept in the browser before it uses them,
so that edits kept by an older web app aren't lost. The export client will send
its version too, and the server will tell an old export client to update.

The web app calls the API under `/api/app`. The server serves the build of the
web app from `apps/web/dist`, and every other path gets its `index.html`.

Every response has a Content-Security-Policy that allows only files from the app
itself, plus `data:` and `blob:` URLs for images and fonts, which the preview
image needs. The policy has no `unsafe-eval`, so the web app runs Zod without
its compiled parsers. API answers have `Cache-Control: no-store`, because they
depend on the session. The built files in `assets/` have a content hash in their
names, so browsers keep them for a year. `index.html` and `version.json` must
always come from the server.

### Users and sessions

Users and groups are added on the server with the commands in
`apps/server/src/cli`, and the app can't add them. A user can't choose their
password: the password reset on the profile page generates one. The command
generates one too, unless the developer types a password for the user. The
server stores an Argon2id hash of it.

A login makes a session. The browser keeps the session token in an HTTP-only
cookie, and the database stores only a SHA-256 hash of the token, so a copy of
the database doesn't let anyone log in. The web app has no other way to
authenticate, such as personal tokens. In production, the cookie is
`__Host-session`. With the `__Host-` prefix, the browser takes the cookie only
over HTTPS and only for the host itself, so a subdomain can't set it. Browsers
refuse such a cookie over plain HTTP, so in development the cookie is `session`.

A session lasts 90 days from the last use. The server extends it at most once a
day, and then sends the cookie again with the new expiry, because the browser
drops the cookie at the expiry that it got last.

The server counts the login attempts per client address, and per username from
each address, in memory, and refuses a login before it checks the password.
Counting the username with the address means that failed logins from elsewhere
can't lock a user out. Each check takes tens of milliseconds of Argon2 work, so
a flood of logins would slow down the whole server. One server process doesn't
need the counts to survive a restart. The client address is the last entry of
`X-Forwarded-For`, which Caddy adds. The server logs each failed login and each
refused one, with the username and the client address.

### Visibility

Each cartoon has an owner and a visibility: public, logged-in users, a group or
private. The SQL queries that read cartoons have the visibility check in their
`WHERE` clause, so a list never has a cartoon that the user can't watch. The
changes to a cartoon match the owner in their `WHERE` clause too.

If a user asks for a cartoon that they can't watch, the server answers 404, the
same as for a cartoon that doesn't exist. If they can watch it but try to change
it, the answer is 403.

## Web app

The web app is a React app built with Vite, like the
[cookbook](https://github.com/thaapasa/cookbook) client. It uses
[TanStack Router](https://tanstack.com/router) for the pages and
[TanStack Query](https://tanstack.com/query) for the data from the server, and
checks the responses with the schemas in `packages/api`. The styles are plain
CSS, and the tokens of the design are named after its variables. The
translations follow the studio: one file of texts per language, with keys that
TypeScript checks.

In development, the Vite dev server passes `/api/` on to the server, so the web
app and the API share one origin, as in production.

The pages so far are the home page with the cartoons, the login page, the
profile page, the player and the editor. A tap on a cartoon on the home page
opens it in the player, and the owner gets a separate button to edit it.

The player draws the scenes with the same renderer as the editor. Until the
cartoon has shots, it plays each scene with a background from the start to the
end, one after another.

The library assets come from `assets/` through `import.meta.glob`, in
`apps/web/src/library`. The JSON files of the rigs, the backgrounds and the
asset packs are in the bundle of the web app. The SVG files are separate files
of the build with a content hash in their names, and the web app fetches them
when a drawing needs them, so the bundle doesn't grow with each SVG. A drawing
shows each asset when all its files have loaded, and leaves it out until then.
The player waits for the files of the whole cartoon before it starts, and the
preview image waits for the files of its scene. The studio runs only on the Vite
dev server, so it loads the SVG files with the studio at once.

### Editor

The editor edits one cartoon. It has an area for each main part of the work: the
scene area, and the [cast view](#cast-view). `Editor` in `apps/web/src/editor`
is a shell around them. It owns what they share: the content of the cartoon, the
undo history and the saving. There is one history, so an undo takes back the
latest edit, also if the user made it in another area.

Each area has its own address. The addresses are child routes of the editor
without components. The editor reads them and stays mounted over a switch, so a
switch doesn't load or save anything.

While another area is open, the scene area is hidden with the `Activity`
component of React, not removed, so that it keeps its scene, playhead, selection
and zoom. React stops the effects of a hidden component, so its keys and its
playback are off. As it hides, the scene area also closes what is open only for
a moment, such as a menu or a walk without points. It still renders after each
edit, at a low priority.

The editor keeps the whole content of the cartoon in memory, with a history of
the edits for undo and redo, and saves the content to the server a moment after
each edit, and at once when the page goes to the background. A drag on the stage
or on the timeline is one step in the history: each move of the drag redoes that
step from where the drag started.

The editor loads the content from the server each time it opens, because a save
of an old revision fails. The saver in `apps/web/src/editor` does the saving,
apart from React. One save runs at a time. A save that the editor asks for while
another one runs, such as when the page goes to the background, goes right after
that one. If a save fails without an answer or with a server error, the editor
tries again after a while. If the server refuses the content, the editor tells
the user and tries again only after the next edit. If the cartoon is gone, or
the user is no longer its owner, the editor tells the user and stops.

A web app on the home screen of an iPad resumes from memory, so the content of
an open editor can be days old. When the page comes back to the foreground with
all edits saved, the saver loads the content. If another editor has saved a
newer revision, the editor shows it and starts a new undo history, without
asking. If the editor has edits that are not saved, the next save gets the usual
conflict.

When the editor can't save for now, it keeps the edits in the `localStorage` of
the browser, and the next editor of the cartoon starts from them and saves them.
This happens when the login has ended, after a conflict, before the editor loads
a new version of the app, and when the page goes to the background or the editor
closes before its edits are saved. While the editor can't save, it writes them
at most once a second, so that a drag doesn't write the whole cartoon on each
move. A closed editor sends its edits once more, but doesn't try again, so that
it can't race the next editor. After a save, the editor removes the kept edits
only if it kept them or started from them, because another editor of the cartoon
may have kept its own since.

When the editor opens, it compares the kept edits with the content on the
server. If the server has the same revision, the editor goes on with the kept
edits. If the server is one revision ahead from the editor that kept them, and
its content is the same as the kept edits, that editor saved them as it closed,
and the editor drops them. Otherwise, the cartoon was saved elsewhere after the
edits were kept, and the user chooses between the kept edits and the saved
version.

The stage asks the renderer where each actor is at the current time. The
renderer goes through the actions of the actor in the order of their times: an
action plays its clip until the next action starts, and a walk moves the actor
along its path as far as the `travel` of the walk clip says, so that the feet
don't slide. The travel doesn't have to be even: a hop stays in place while the
rabbit crouches. When a hop gets to the last point in the air, the rabbit
finishes the hop in place and sits when it lands. The clip's `step` sets when it
can stop. With a perspective, the actor gets smaller further away, so the same
travel covers fewer frame pixels there. The size is linear in y, so the renderer
can work out the distance along a line of the path exactly.

The walk preview of the editor comes from `walkPreview` in the renderer, not
from the scene at the time when the actor gets to the point. At that time, the
scene can already show the end of the step in place, or the next action. The
stage draws the preview with the part symbols that the actor already has on the
page.

A new walk has no points until the user adds the first one. The editor makes the
walk and its first point one step of undo, and takes the walk away if the user
leaves it before that, so that an actor doesn't walk on the spot.

The stage shows the frame and a band around it, wide enough for the largest
character or prop of the library at the size that the background gives the
actors. The trees make the band almost as large as the frame, so the stage opens
at a home view, the frame with a thin margin, and the user zooms out from it to
see the whole band.

The stage draws the scene on the ground layer, not in the picture of the camera.
`sceneFrame` with the `ground` option maps the picture of the camera, with its
bubbles, back onto the ground layer, so the ground layer and the actors keep
their places, the far layers move with the camera, and the camera box shows what
the frame shows. Outside the box, the layers go on as the camera sees them,
until their drawings end. Zooming and panning the stage only scales this drawing
as a whole, so it isn't the camera, and the layers don't move against each
other.

If the user has set the length of a scene, the scene lasts that long, but it
never ends before its last action starts. Otherwise it lasts a few seconds past
the end of its last action, and at least 10 seconds.

The timeline goes on a few seconds past the end of the scene, so that the user
sees where the scene ends and can start actions after it. The playhead can move
there too, and playing from there starts the scene from the beginning. While the
user drags an action or a time mark, the timeline keeps its scale, so that the
dragged thing stays under the finger when the scene gets longer or shorter.

#### Asset lists

The scene area and the cast view pick assets from the same kind of list,
`AssetList` in `apps/web/src/editor`. It groups the assets into categories and
has the buttons that turn the asset packs on and off.

The choice of packs is in the content of the cartoon, so undo, redo and saving
work on it as on any other edit. The content lists the packs that are off, so an
old cartoon and a pack that is added later need no converter. Only the asset
lists read the choice. The stage and the player draw the assets of every pack.

The user can collapse the categories. `Editor` keeps the collapsed ones in
memory and gives them to the lists in a React context, so every list shares them
and they last over a switch of areas. They aren't part of the cartoon.

The categories of the characters and the props are in one file in
`apps/web/src/library`, not in the files of the assets. So one edit can move an
asset or split a category, and the scripts that write the rigs don't need to
know about categories. The category of a background comes from its `indoor`
flag.

#### Cast view

The line-up shows the cast in the pixels of the rigs, each cast member times its
size. A scene also scales its actors by the background, but by the same factor
at the same place, so the proportions are true. The drawings stand in their rest
clip and don't move, and a zoom or a pan changes only the `viewBox`.

When the size of a cast member changes, its neighbors move aside to keep the
gaps. Two rules keep the changing one still under the finger:

- A pin holds its ground point, and the rest of the row moves around it.
- The line-up no longer fits its zoom to the whole cast. It fits again when the
  user asks for it, and when the cast or the space for it changes.

A tap selects the nearest cast member within the reach of a finger, so that a
tiny one is as easy to hit as a large one.

The close-up shows one cast member. Its address has the ID of the cast member.
If the cast doesn't have that ID, for example after an undo, the line-up opens
in its place and replaces the address in the history.

The close-up leaves room around the drawing when it opens. The zoom then stays
the same while the drawing fits, so that the user sees a size change on the
screen. When the drawing no longer fits, the zoom gets smaller only as much as
needed. It never gets larger again until the user opens a cast member or the
stage changes its size. Otherwise a larger size could make the drawing smaller.

The clips play in place, because nothing moves the ground point. A clip that
plays once holds its last frame for a short pause before it starts again. The
clip, the direction and the expression are state of the view, so they never
reach the content of the cartoon.

### Preview images

When the user sets the preview image in the editor, the web app draws the frame
as the player shows it, turns that SVG into a WebP image in the browser and
uploads it. A browser that can't make WebP, such as Safari, makes a PNG, and the
server accepts both. The server checks the type from the first bytes of the
image, because it sends the image to other users with that type. The server
stores the image in PostgreSQL and serves it with the same visibility check as
the cartoon. The server does no rendering, and the home page shows one small
image per cartoon instead of drawing each scene.

The app never makes the image again by itself, so the home page shows the old
frame after the scene changes. The user sets it again when they want a new one.
The URL of the image has the time when it was set, so that the browser can keep
an image and still gets the new one.

An SVG drawn as an image can't use the fonts of the page, so the web app puts
the fonts of the speech bubbles into the SVG before it turns the SVG into an
image. This needs to work only in Chrome.

When export is built, it draws the renderer output on a canvas. The preview
images can then use the same canvas drawing instead of turning the SVG into an
image.

The build writes `version.json` next to `index.html`. When the web app comes
back to the foreground, it compares the build ID in that file to its own and
loads the page again if they differ. If the editor has edits that are not saved,
the web app saves them first. If the save fails, the web app doesn't load the
page and checks again the next time.

## Hosting

The app runs at https://piirretyt.pomeranssi.fi, on the pomeranssi.fi server
next to the other services. An English host name may come later.
[specs/deployment.md](specs/deployment.md) lists what the deployment needs.

The app runs as one Docker image, which the `Dockerfile` builds. The image has
the server and the build of the web app, and the server serves both. The server
runs its TypeScript files through the type stripping of Node, which refuses
files under `node_modules`. So the image keeps the layout of the workspace, and
the pnpm links in `node_modules` point to the sources in `packages/`. The image
has only the packages that the server uses. The renderer, the stage and the
library assets are in the build of the web app.

The **Release** workflow in `.github/workflows` builds the image and pushes it
to GitHub Container Registry (GHCR). The steps are in "Running" in
[README.md](README.md).
