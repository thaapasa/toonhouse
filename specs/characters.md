# Characters

Characters and props come from a ready-made library. A character is made of
parts, such as the head, the torso and the arms, joined at pivot points. Users
can't make their own characters or props. Developers add them to the library
with the [character studio](studio.md).

- [x] User can pick a character or a prop from the library.
- [ ] A character has clips, such as standing, walking, waving and jumping.
- [ ] The same clip works on every character that has the same rig kind.
- [x] A character or a prop has settings with defaults, such as color presets
      for its clothes and its size. See [Cast](cast.md).
- [ ] The colors of a character or a prop are split into color roles, such as
      the skin, the hair, the shirt and the logo on the shirt. Each color in its
      parts and its drawn limbs belongs to one role.
- [ ] The color roles and the color presets are made by hand for each character
      or prop, so that every preset is a set of colors that suits that
      character.
- [x] A color preset sets the color roles of its color setting. A role that no
      setting colors keeps the color that the character has in the library.
- [ ] A character or a prop has color settings, such as the skin, the hair and
      the shirt. Each setting has its own color presets, and the user picks one
      preset for each setting.
- [x] A color preset of a setting can color several roles, such as the shirt and
      the stripes on it.
- [ ] The outline is a color setting of its own, with one color for all the
      lines of the character, so that the lines suit the other colors.
- [x] The first color preset of each setting is the default, and it has the
      colors that the character has in the library.
- [ ] Every character and prop in the library has color settings from the time
      it is added, for the colors that a user would want to change. A person has
      settings for the skin, the hair, the eyes, the clothes and the outline, an
      animal for its fur or feathers, and a plant for its leaves or flowers.
- [ ] Each color setting has a range of presets that suit the character, such as
      natural hair colors from blond to black and a few playful ones, such as
      blue.
- [ ] A color setting colors the shades and the details of a thing together,
      such as the dark and the light shades of the leaves or the sole of a shoe,
      so that they still match.
- [x] A color preset can draw a pattern over a role, such as stars on the robe
      and the hat of a wizard, or flowers on a dress. The app draws the pattern
      in code, so it stays sharp and moves with the part.
- [x] If a character gets new parts, a saved cartoon still shows its actors in
      the colors that the user picked.
- [x] A character can have piece settings, such as the head, and the user picks
      one piece option for each. The first option is the default.
- [x] The color presets that the user picked stay when the user changes a piece,
      and they color every piece option.
- [x] The mage has a piece setting for the head.
- [x] The knight, the dwarf, the elf, the halfling and the explorer have a piece
      setting for the head.
- [x] The dwarf has a head with a helmet and a head without one.
- [ ] A character has piece settings for its other pieces too, such as the robe.
- [x] Each layer of a character has its own place in the draw order, so the
      front hair can be in front of the arms while the back hair is behind the
      torso.
- [ ] A clip can change the draw order while it plays, such as when a hand
      reaches behind the back.
- [x] A character can face left or right.
- [x] A character's mouth moves while it talks, and its face shows an
      expression, such as happy or angry. See [Faces](faces.md).

## Movement

The characters can stand, walk and wave now. These requirements cover the other
things that they need to do. The requirements for the timeline are in
[Timeline](timeline.md).

"Movement" and "Views" apply only to the new characters, which are people with a
new kind of rig. The characters that the library has now keep the clips and the
side view that they have. The user can use old and new characters in the same
scene.

- [x] The characters that the library has now stay in the library, and the saved
      cartoons that use them look and play as before.
- [x] The editor offers an action only for the characters that can do it, such
      as picking up a prop. The reason: an old character has no parts or clips
      for it.
- [x] A character has clips for more motions, such as bowing, dancing, sitting
      down, crouching and picking something up.
- [x] A character can run, jump in place, cheer, laugh, and kneel on both knees.
- [x] A character points with a finger.
- [ ] A clip can play once and hold its last pose, such as when a character sits
      down and stays seated.
- [x] A character moves smoothly from one clip to the next in a short moment,
      instead of jumping to the new pose.
- [x] A character can bend at the waist. Long clothes, such as a dress or a
      robe, hang down from the hips when it bows, instead of tipping up behind
      it with the upper body.
- [x] A character can sit with its thighs forward, so that it has a lap. This
      works in long clothes too.
- [x] A character can reach the ground with its hands when it crouches or bends
      down.
- [x] A character can do something with one or both arms while the rest of its
      body plays another clip, such as waving or carrying something while it
      walks.
- [x] A character can reach for a point in the scene, such as a prop on a table,
      whatever the size of the character is.
- [ ] A character can hold a prop in either hand or in both hands. The prop
      moves with the hand, and the fingers show in front of it where they
      should.
- [x] A prop that can be held has one or more grip points, so that every
      character holds it in a natural way.
- [x] A character has a soft shadow on the ground under its feet, so that it
      doesn't seem to float.

## Views

Every character is drawn from the side now. The new characters get a front view
too. The first step is to turn only the head to the camera, on a body that is
drawn from the side, because it needs much less artwork than a whole front view.

- [x] A character can turn its head to the camera while its body stays in the
      side view, such as to talk to the audience.
- [ ] A character can face the camera with its whole body.
- [x] A head that faces the camera shows both eyes and the whole mouth.
- [ ] A character has the same colors, clothes and proportions in every view, so
      that it looks like the same character. A color preset works in every view.
- [ ] A character blinks, talks and shows every expression in every view.
- [ ] A character whose whole body faces the camera can at least stand, wave and
      bow.

## Not required

- The new motions, the smooth changes between clips and the front view for the
  people that the library has now.
- A three-quarter view and a back view of a character. The side and the front
  are enough, and each view needs its own artwork.
- Every motion on the animals. The birds and the rabbits have rig kinds of their
  own, so each motion needs a clip for each kind. They get the motions that are
  easy to make for them.

## Technical notes

These notes come from drawing a bow, a crouch, a sit and a dance with the
renderer and four of the current characters.

- The new characters get a rig kind of their own, `jointed`, with its own clips
  and its own drawing code. The `cutout` rig and its clips stay as they are, and
  so do its characters.
- Every part of the new characters is an SVG, so that its colors are easy to
  change. The parts are made with `linocut init` and `linocut redraw`, not with
  `linocut trace`, because a redraw gives each color a named role. The same role
  has the same name in every part and view.
- The rubber-hose limbs of the cutouts don't fit the style of the new
  characters, whose clothes have folds and pockets. The new characters have
  drawn upper and lower arms and legs, which bend at the elbow and the knee. The
  clips can still place the hands and the feet.
- The torso and the clothes on the hips are one part now, so long clothes tip up
  like a board in a bow. The new artwork needs an upper body and hips as
  separate parts, with a skirt or the lower part of a robe on the hips.
- A pose places the hands relative to the shoulders. To reach a prop or the
  ground, a clip needs to give a target point for the hand.
- The staff of the wizard is a special case in the cutout rig. It can become an
  ordinary held prop.
- The renderer draws each actor apart from the others. A held prop needs the
  place of the hand of another actor, and a place in the draw order of that
  character.
- The cutout rig assumes a side view: one eye, and a near and a far side. Each
  view needs its own parts, pivot points, face data and draw order.
- The motion doesn't carry over between the views. A step forward goes sideways
  in the side view and toward the camera in the front view, so a clip needs its
  own version for each view.

## Open questions

- Can an asset draw part of itself with a script, with the colors from the color
  preset? The emo character's skirt plaid is drawn by a script at build time,
  because a redrawn plaid comes out as blotches. If the app ran such scripts, a
  pattern could follow the color preset and even change its layout, such as a
  plaid, stripes or polka dots on the same skirt. The script would have to be
  pure, like the renderer, so that the picture still depends only on the scene
  data and the time.
