# Character studio

A development tool for making the built-in characters, props, backgrounds and
clips. It runs only on the developer's computer, and it saves its changes to the
asset files in the repo. See [Characters](characters.md).

- [x] Developer can pick a character or a prop and play any of its clips.
- [x] Developer can pick a background and see it fill the stage.
- [x] Developer can zoom and move the view of a character or a prop freely, also
      when editing one piece of it, to see any part of it up close:
  - [x] The mouse wheel zooms around the pointer.
  - [x] Dragging an empty place or the drawing moves the view. Dragging a handle
        moves its point, also while the view is zoomed or moved.
  - [x] The zoom buttons go to the next larger or smaller step from any zoom,
        and keep the middle of the view in place.
  - [x] A button resets the zoom and the place of the view.
  - [x] The view stays the same when the developer picks another character, to
        compare the same place in both.
- [ ] Developer can play a clip on every character that it works on.
- [x] Developer can move the pivot points of a character and save the rig.
- [x] Developer can give a part several layers, such as the back hair, the face
      and the front hair of the head. The layers move with the part.
- [x] Developer can change the draw order of a rig: the order of all its layers
      and its drawn limbs, from the back to the front.
- [ ] Developer can tune how the shared clips fit a character, see the effect
      while a clip plays, and save it to the rig:
  - [x] The size of each part, such as the head, the torso or the feet. The
        relaxed hand and the open hand have their own sizes.
  - [x] The leg length and the arm length, which set how much the knees and the
        elbows bend.
  - [x] The width of the rubber-hose limbs and of their outline, to match the
        style of the traced parts.
  - [x] The hip height: how high the clips hold the hips above the feet. It
        scales the leg length with it, so that the knees keep their bend.
  - [x] An offset that moves the feet forward or back against the hips.
  - [x] An offset that moves the whole character up or down, so that the soles
        touch the ground.
  - [ ] The stride and the step lift. A longer stride also makes the character
        walk faster in a scene, so that the feet don't slide.
- [ ] Developer can make a background from layers, set the depth of each layer
      and pick the ground layer.
- [ ] Developer can set the start point, the perspective and the walking area of
      a background and save them.
- [x] Developer can zoom and pan the camera on a background, with the fingers or
      with buttons, to see the layers move by their depth.
- [x] Developer can put a character or a prop on a background, to see it stand
      on the ground layer. The developer can drag it to any place, to see how
      big it is there.
- [ ] Developer can set the ground point of a character or a prop and save it.
      By default it is on the ground under the feet.
- [ ] Developer can edit the keyframes of a clip and save it.
- [ ] Developer can set the color presets of a character or a prop and save
      them.
  - [ ] Developer can see the color roles of a character or a prop and which
        parts of it each role colors.
  - [ ] Developer can make a color preset for a color setting by picking a color
        for each role that the setting colors, and see the character in it while
        a clip plays.
- [x] Developer can preview each expression on a character at a strength, with
      and without talking, while a clip plays. The URL names the expression, so
      that a reload or a screenshot shows it again.
- [x] Developer can tune the face data of a character and save it to the rig:
      the eyebrow, how far the mouth smiles, and how each expression looks on
      the face. Each value shows the default of the renderer until the developer
      sets it.
- [x] Developer can tune a drawn eye and mouth: how far the eye opens, the pupil
      size and how far it moves, and the corners, the bend and the line width of
      the mouth.
- [x] Developer can move and size the eye of a character on its neutral face,
      and size and move its pupil, with sliders on the Face tab. The lids move
      with the eye.
- [x] Developer can try the color presets of a character or a prop while a clip
      plays. The studio shows the character in them, but doesn't save the choice
      to the rig.
- [x] Developer can preview the piece options of a character while a clip plays.
      The choice isn't saved to the rig.
- [x] The URL names the picked character or prop and the picked background, so
      that a reload shows them again.
- [x] The studio isn't part of the production build.
- [x] The studio works with a mouse on a computer. It doesn't need to work with
      touch.
