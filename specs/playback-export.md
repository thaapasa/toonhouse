# Playback and export

- [x] User can watch a cartoon in the browser.
- [ ] The app runs at https://piirretyt.pomeranssi.fi. See
      [Deployment](deployment.md).
- [x] User can watch the cartoon from the start, in full screen.
- [x] A tap on a cartoon in the lists of the app plays it. The owner has a
      separate button to edit it.
- [x] User can pause the cartoon, and move to any point of it with the scrubber.
- [ ] User can save the cartoon as a video file with its sounds, or as images.
- [ ] The video looks sharp at any resolution, and looks the same as in the app.
- [ ] Export runs in the export client on the user's own computer. The client
      downloads the cartoon from the server and writes the files to the local
      disk. The server does no rendering.

## Technical notes

### Faster playback

Safari on an iPad draws SVG on the CPU, and it draws SVG filters and masks into
offscreen images. So the stage draws the tints without filters, as "Sky and
weather" in [ARCHITECTURE.md](../ARCHITECTURE.md) describes, and dims the
offstage area of the editor without a mask. If playback is still slow on an
older device, try these, from the smallest change to the largest:

- Draw at most `FPS` frames a second. `usePlayback` sets a new time on every
  refresh of the screen, which is 120 times a second on some iPads. Round the
  time down to a frame and skip the render when the frame stays the same.
  Movement then steps at 30 frames a second, like the exported video.
- Render less of the editor during playback. `usePlayback` lives in `Editor`, so
  the whole editor, with the timeline and the properties pane, renders on every
  frame. Move the time into the components that draw the stage, or memoize the
  rest.
- Draw the rain and the snow with `stroke-opacity` and `fill-opacity` instead of
  the `opacity` of a group, so that the browser doesn't need an offscreen image
  for them.
- Cache the tinted content of the symbols. When the tint changes, such as at
  dusk, `PartSymbols` makes the tinted SVG of every part again, and the browser
  parses it again. The night tint steps 32 times in each change of the phase, so
  scrubbing back and forth over a change repeats this work. A cache keyed by the
  symbol and the tint reuses the copies.
- Wait until the symbols of the scene are drawn before playback starts, so that
  a scene doesn't lag at the start.
- Split the stage into stacked `<svg>` elements, one for each layer of the
  scene, with `will-change: transform`. Safari then keeps each layer as a bitmap
  on the GPU, draws again only the layers that change, such as the rain, and
  moves the camera with CSS transforms.
- Draw live playback on a canvas, with the background layers drawn into bitmaps
  once. Export needs drawing on a canvas anyway. The editor still needs SVG to
  select things by touch.

## Open questions

- Is the export client a CLI or a desktop app?
- Should the web app also export in the browser?
