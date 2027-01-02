# Library

The library is made of asset packs. Each pack has its own art style, so that the
characters, props and backgrounds in it look like they belong together. The
first pack, Sunny, has most of the characters, props and backgrounds made so
far, and the second pack, Adventure, has a few characters and a background.
Later packs can have very different styles.

- [x] User can use characters, props and backgrounds from different asset packs
      in the same scene.
- [x] Each asset pack has a name in Finnish and in English. The names are
      Aurinkoinen and Sunny, Seikkailu and Adventure, and Fantasia and Fantasy.
- [x] Each asset pack has a style prompt, which the developer uses to generate
      new assets in the style of the pack. See
      [assets/CLAUDE.md](../assets/CLAUDE.md).
- [x] The new characters are in an asset pack of their own, `fantasy`, in the
      style of a modern hand-drawn adventure series: smooth outlines of medium
      thickness, natural body proportions, clothes with some detail, one crisp
      shadow tone, and eyes with clear whites. The colors are clear and vibrant,
      not muddy and not neon.
- [x] The new pack has characters for a generic medieval fantasy adventure, such
      as a knight, a mage, a halfling, a dwarf and an elf. They don't belong to
      any one story, so the user can stage different fantasy stories with them.
      The explorer of the motion prototype is in the pack too.
- [x] The new pack has backgrounds for the same kind of adventure, such as a
      castle, a dark forest and a medieval village.
- [x] The characters, props and backgrounds of the new pack have about the same,
      modest level of detail, so that they fit together when the user combines
      them. The backgrounds have open space for characters and props.
- [x] The new pack has props for the same kind of adventure: things to pick up,
      such as lanterns, bottles, food and weapons, plants for outdoor scenes,
      and furniture for indoor scenes.
- [x] User can change the colors of every character in the new pack. The pack
      has one character of each type for now, and the colors make the variants.
- [x] Each asset pack has a default font for speech bubbles. The fonts are free
      fonts that the app serves itself.

## Asset lists

The asset lists are where the user picks from the library: the characters, the
props and the backgrounds of a scene, and the characters and props for a new
cast member.

- [x] User can turn each asset pack on or off. The asset lists show only the
      assets of the packs that are on.
- [x] User can turn the packs on and off in every asset list, and the choice
      applies to all of them.
- [x] Each cartoon has its own choice of packs, which is saved with the cartoon.
      Undo and redo cover a change to the choice, like any other edit.
- [x] Every pack is on until the user turns it off. This includes the cartoons
      made before this feature, and the packs that are added to the library
      later.
- [x] Turning a pack off changes only the asset lists. The actors, the cast
      members and the backgrounds that come from the pack stay in the cartoon
      and work as before.
- [x] User can turn every pack off. An asset list with nothing to show tells the
      user to turn on a pack.
- [x] Each asset list is grouped into categories with titles. A category has the
      assets of every pack that is on, and a category with nothing to show is
      left out. Within a category, the assets of the same pack are next to each
      other.
- [x] User can collapse a category and open it again by tapping its title. Every
      category starts open.
- [x] The editor remembers the collapsed categories until the user leaves the
      editor or loads the page again, also when the user closes the list or
      switches to another area. They aren't saved with the cartoon, and undo
      doesn't step through them.
- [x] The categories of the characters are people and animals.
- [x] The categories of the props are plants and nature, furniture and storage,
      food and drink, weapons, light and fire, small items, and outdoor
      structures.
- [x] The categories of the backgrounds are outdoors and indoors.
- [x] Every asset in the library has a category. A test checks this, so that a
      new asset can't be missing from the lists.
