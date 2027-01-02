# Brilliant design

This folder is a [Brilliant](https://brilliant.design) project. To edit it, open
the folder in the Brilliant app. Each `.bl` file is one canvas. Edit the
canvases in the app, not as text, because the app overwrites the files.

The home page, the editor with its cast view, and the player are drawn. The
other pages, the dialogs, and the character studio aren't. For a screen that has
no canvas here, see the old boards in [`design/project/`](../CLAUDE.md).

## Fonts

Before you open the project, install these fonts on your Mac. If you don't,
Brilliant draws the text with a fallback font or at the wrong weights.

- Inter and JetBrains Mono, for the UI. The repo doesn't include them. Download
  them from [Google Fonts](https://fonts.google.com).
- The fonts in `assets/fonts/`, for the text in speech bubbles.

## Structure

- `Styles/default.ds`: the theme. It holds the design tokens. The apps have only
  a dark mode.
- `Components/`: the master components. Most canvases match a folder or a file
  of UI components in the code:
  - `icons` holds the icons in `apps/web/src/components/icons.tsx`.
  - `components` holds the components in `apps/web/src/components`.
  - `editor` holds the components in `apps/web/src/editor`.
  - `pages` holds the components that are defined inside a page file in
    `apps/web/src/pages`.
  - `player` holds the parts of the player page.
  - `studio` holds the components in `apps/studio/src/components`. It isn't
    drawn yet.
  - `Primitives` holds the buttons, fields, and other parts that have no
    component of their own in the code.
- `Screens/`: one canvas per drawn page in `apps/web/src/pages`, one for the
  cast view of the editor, and one for the character studio. Each screen is a
  master component. Its other states are instances of it, so they stay in sync
  with it. The pages of the web app are 1194 × 834, the size of an iPad in
  landscape. The character studio is 1440 × 900.
- `Assets/`: the images that the canvases use, such as sample characters and
  backgrounds. The graphics of the app itself are in the `assets/` folder at the
  repo root.
- `Explorations/`: design explorations, such as alternatives for a new feature.
  They are not kept in sync with the code and aren't a source for it.

## Images

To replace an image in `Assets/`, save it under a new name. Brilliant caches
images by path, so a new file under an old name keeps showing the old image.

## Keeping the design and the code in sync

The design follows the code by name:

- The token `color.X` is the CSS variable `--X` in `apps/web/src/app.css`, with
  the same value.
- The character studio has its own variables in `apps/studio/src/studio.css`. A
  variable that the web app lacks, or that has another value there, has the
  token `color.studio-X`.
- A color that `app.css` uses without a variable has a token named after the
  part that uses it: `player.X`, `home.X`, `timeline.X`, or `clip.X`.
- A master component has the same name as its component in the code. Its variant
  axes match the props or the states that change how it looks. A part that has
  no component of its own in the code is named after its CSS class, such as
  `ToolRail` or `Transport`.
- The sample texts are the texts of the app. The web app uses the Finnish texts
  in `apps/web/src/i18n/fi.ts`, and the character studio uses the English texts
  in `apps/studio/src/i18n/en.ts`.

When you change a color, a component, or a page in the code, change the design
to match, and the other way round.
