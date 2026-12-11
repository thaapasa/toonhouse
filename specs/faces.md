# Faces

The face of a character shows two things that the user sets apart from its
actions: whether it talks, and its expression. A character can walk while it
talks and looks angry. The clip of an action moves the body and blinks the eyes,
and the face comes from the talk spans and the expressions of the actor.

Props have no face.

## Talking

- [x] User can add a talk span to an actor at the playhead. The actor talks from
      its start to its end, and the mouth or the beak moves as if the character
      says words, with short pauses.
- [x] A talk span has a start and a length. It doesn't depend on the actions of
      the actor, so the actor can talk while it plays any clip.
- [x] The actor of an attached bubble talks while its bubble shows, without a
      talk span. The requirement is in [Speech bubbles](bubbles.md).
- [x] User can add a talk span without a bubble, such as for mumbling or for
      speech that has no text.
- [x] The mouth closes smoothly at the start and the end of the talking, so that
      it doesn't jump open.
- [x] While the actor talks, its mouth keeps the shape of its expression, so
      that an angry actor talks angrily.

## Expressions

- [x] User can set the expression of an actor at the playhead. The expression
      lasts until the next expression of the same actor.
- [x] The expressions are neutral, happy, sad, angry, surprised, scared and
      sleepy. An actor is neutral until its first expression.
- [x] Each expression has a strength from 0% to 100%, so that an actor can look
      a little sad or very sad. The strength defaults to 100%.
- [x] The face changes smoothly from one expression to the next in a short
      moment, instead of jumping.
- [x] An expression shows with the mouth, the eyebrows and the eyelids. A
      character shows it with what its face has: the hen has a beak that can't
      smile, so her eyebrows and eyelids show it.
- [x] Every character in the library shows every expression. A new character
      gets its face data for the expressions when it is added.
- [x] The eyes still blink during every expression.
- [ ] A surprised or scared character opens its eyes wide, and a scared one's
      pupils get small.
- [ ] An expression can move where the eyes look, such as down when sad.
- [ ] The mouth looks the same at rest as when it moves, so that it doesn't jump
      when the character starts to talk or an expression starts.

## On the timeline

- [x] An actor that has talk spans or expressions gets a face lane under its row
      on the timeline. A talk span shows there as a bar from its start to its
      end, and an expression as a time mark with the name of the expression.
- [x] The bubbles that make the actor talk show only in the bubble lane, so that
      the user doesn't see the same talking twice.
- [x] A tap on a talk span or an expression selects it, and the
      [properties pane](properties.md) shows its data: the start and the length
      of a talk span, and the kind, the strength and the start of an expression.
- [x] User can drag a talk span to move it, and drag its end to change its
      length.
- [x] User can drag an expression to move it. The expressions keep their order.
- [x] User can change and remove a talk span and an expression. Undo brings a
      removed one back.

## Later

- [ ] User can make an actor look in a direction, such as at another actor, at
      the camera or at a point, apart from its expression.

## Free choices

- How long the change from one expression to the next takes.
- How each expression looks on each character, such as how high the eyebrows go
  when it is surprised.

## Technical notes

- Talking is a clip now. The `talk` clip goes away, and so does the talking that
  is built into the `wave` clip. A new format version converts each `talk`
  action into an `idle` action and a talk span over the same time. The old
  format is not kept.
- A clip gives the pose and the blinks. The renderer gets the talking and the
  expression from the scene data at `t`, and builds the face from them.
- The heads draw no eyes and no mouths. The renderer draws the whole eye and the
  whole mouth from the face data of each rig, so each character keeps its own
  look. The eyebrows are drawn in code too. The steps go into
  [assets/cutout-toons.md](../assets/cutout-toons.md).
- The characters move to drawn faces one at a time, so for now the renderer also
  draws the traced faces. When every character has `face.eyeDrawing`, make it
  required and remove the support for traced faces: `mouthPatch` (the types, the
  part ids, the `mouth-patch.svg` files, `rigEdit.ts`, `mouthMoves` and the
  field filters in `faceTuning.ts`), the branches for a traced mouth and
  `MOUTH_EPSILON`, the fallbacks for `colors.eye` and `colors.pupil`, the tests
  of the mouth patch, and the mouth patch step in
  [assets/cutout-toons.md](../assets/cutout-toons.md).
