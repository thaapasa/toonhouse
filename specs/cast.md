# Cast

Each cartoon has a cast: its own set of characters and props, made from the
library and named by the user. An actor in a scene can use a cast member, and
then it changes whenever the user edits the cast member. A setting can come from
three levels, and each level starts from the one above it:

1. The [library](characters.md) character or prop has defaults for its settings.
2. A cast member sets its own values for the cartoon.
3. An actor in a scene can override any setting for that scene only.

The settings are the size and a color preset for each color setting. The user
picks the colors from the presets of the character or the prop. A character can
also have piece settings, such as the head.

- [x] User can make a cast member from a character or a prop in the library, and
      give it a name.
- [x] User can see the cast of the cartoon in the editor, with a picture of each
      cast member in its colors.
- [x] User can change the name of a cast member.
- [x] User can change the settings of a cast member, such as a color preset or
      the size.
- [x] User can pick an option for each piece setting of a cast member, such as
      its head, from pictures of the options. An actor can override it for one
      scene, in the same way as a color preset.
- [x] The editor leaves out the color settings that the picked piece options
      don't use, such as the hat band of a hat without one. The color that the
      user picked comes back with the piece.
- [x] User can add a cast member to a scene as an actor.
- [x] If the user changes a cast member, every actor that uses it changes in
      every scene of the cartoon.
- [x] User can override a setting of an actor in one scene. Then a change to the
      cast member doesn't change that setting of that actor.
- [ ] If the user resizes an actor by dragging it in a scene, the size becomes
      an override for that actor.
- [x] User can clear an override, and then the actor follows its cast member
      again.
- [x] User can see which settings of an actor are overrides.
- [x] Resizing an actor with the size buttons or the properties pane makes the
      size an override for that actor.
- [x] User can add a character or a prop from the library straight to a scene,
      without a cast member. Then the actor starts from the defaults of the
      library and has only its scene overrides.
- [x] User can remove a cast member. If actors use it, the app first shows how
      many actors use it and asks the user to confirm.
- [x] If the user removes a cast member that actors use, the actors stay in
      their scenes as actors without a cast member, and they look the same as
      before. The settings of the cast member become overrides of each actor,
      together with the overrides that the actor already had.
- [x] User can make a cast member from an actor without a cast member and give
      it a name. The settings of the actor become the settings of the new cast
      member, and the actor uses the new cast member with no overrides. The
      other actors of the same character or prop don't change.

## Cast view

The cast view is an [area of the editor](editor.md). It first shows the line-up:
the whole cast in a row. From there the user opens one cast member to see it up
close and change it.

### Line-up

- [x] The line-up shows every cast member side by side on the same ground line,
      with its name. Their sizes are in proportion, as they are in a scene.
- [x] The characters come first and the props after them, both in the order of
      the cast.
- [x] The line-up starts at a zoom that fits the whole cast. User can zoom and
      pan it with fingers, and with a mouse or a trackpad.
- [x] User can select a cast member by tapping it. A cast member that looks tiny
      is as easy to tap as a big one.
- [x] User can change the size of the selected cast member by dragging a handle,
      or with size buttons. Its ground point stays on the ground line. One drag
      is one step of undo.
- [ ] User can open the selected cast member to see it up close.
- [x] User can add a cast member from the library.
- [x] When the cast is empty, the view tells the user how to add the first cast
      member.

### One cast member

- [ ] When the user opens a cast member, the view zooms in on it. It fills most
      of the screen, with its name and its settings beside it, and each change
      shows on it at once.
- [ ] When the user changes the size, the character grows or shrinks on the
      screen. The zoom changes only when the character no longer fits.
- [ ] User can play any clip of the character in a loop, and stop it. A clip
      that plays once, such as a bow, starts again after a short pause. The
      character walks and runs in place.
- [ ] A prop has no expressions to pick, and it has a list of clips only if it
      has something to play.
- [ ] The view tells the user that a change affects every scene that uses the
      cast member.
- [ ] User can turn the character left or right, and see it with any expression.
- [ ] The clip, the direction and the expression are only for looking. They
      aren't saved and don't change any scene.
- [ ] User can go to the next or the previous cast member, and back to the
      line-up.
- [ ] User can remove the cast member, in the same way as the requirements above
      say.
- [ ] User can open a cast member from the cast panel of the Scene area. It
      opens in the cast view, which replaces the dialog.

### Not required

- Changing the order of the cast. The order of adding is enough for now.
