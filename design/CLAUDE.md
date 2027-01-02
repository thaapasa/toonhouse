# Design

The UI design is the Brilliant project in `Toonhouse/`. Read
[Toonhouse/README.md](Toonhouse/README.md) before you change it.

## Old boards

`project/` holds the boards of the earlier design, which was made in Claude
Design. They are a frozen reference for the screens that the Brilliant project
doesn't have yet. Don't edit them. When every screen is in Brilliant, delete
`project/`, and update the files that refer to it.

- `project/canvas.json`: the title, position and size of each board, and the
  board order.
- `project/*.dc.html`: one file per board.
- `project/img/`: the sample characters, objects and backgrounds that the boards
  show.

The iPad boards are 1194 × 834 px, with Finnish text:

- `Main.dc.html`, "Home — my cartoons": the home screen. A grid of cartoon cards
  with thumbnails, a language toggle and a "new cartoon" button.
- `Editor.dc.html`, "Editor — giving an action": the editor with the stage, the
  actions for the selected character (walk, jump, talk, wave and so on), the
  speech bubble tool and the timeline.
- `Library.dc.html`, "Editor — library open": the editor board with the library
  panel open, with characters, objects, backgrounds and sounds.
- `Player.dc.html`, "Player": playback with play and pause, a scrubber, the time
  and a fullscreen button.

The dev tool board is 1440 × 900 px, with English text:

- `Studio.dc.html`, "Character studio (dev tool)": the character studio with
  assets, clips, a viewport, keyframe controls and an inspector.

The favicon board is 1194 × 950 px, with English text:

- `Favicons.dc.html`, "Favicon options": favicon candidates at 128 px, in dark
  and light browser tabs at 16 px, and at 32 px.

Each board is an HTML page with inline styles and a `DCLogic` component script
that fills in the sample data. The boards load `support.js` from the Claude
Design runtime, so they don't render when you open them from disk. Read them for
colors, spacing, type and structure. To see them, open the
[Claude Design canvas](https://claude.ai/artifact/M6dUKnbbt1cv4tcMTm1HEL).

## Related documentation

- `../specs/`: the requirements for each app area. The specs say what to build,
  and the design shows how it looks.
