# toolkit: the retro surfaces' graphics and widgets

HI-RES and LO-RES draw with this: vector graphics on a canvas at any size, and an immediate-mode toolkit. Every frame,
the pages draw their widgets and the kit remembers where they are. It puts itself in as their host (`S88Host.use`): the
toast, the dialogs, the frame, the drag. A surface that does not draw on a canvas (the accessible one, a native app)
does not use it.

## Public API

- **`S88G`**: graphics. A logical screen drawn as vectors at the device's resolution.
  - Drawing: `fill`, `frame`, `line`, `poly`, `disc`, `ring`, `text`, `image`, `imagePart`, `rgbaCanvas`.
  - The fonts (`FONTS`), the palette (`PALETTE`) and its materials (`MAT`).
  - `mode`: HI-RES or LO-RES.
  - Only this file calls the canvas.
- **`S88K`**: the toolkit.
  - Widgets: `button`, `field`, `pick`, `bar`, `textField`, `label`, `elide`.
  - Layout: `flow`, `cols`, `grid`.
  - Pointer: `region` (a place a pointer can act on, naming a command), `hits`, `drag`.
  - Overlays: `menu`, `ask`, `confirm`, `prompt`, `toast`, `say`, the tooltips.
  - The registry lint: every region names a command.
- **`S88Text`**: the text editor every field shares: the caret, the selection, words, and undo.
- The icons (`icons.js`, `iconpack.js`, `iconsvg.js`) are drawn, not typed. They are on `S88G` (`icon`, `hasIcon`, `iconSizes`). PIXEL draws the bitmaps; SMOOTH the SVGs of tools/icons/svg (`iconsvg.js`, through `G.vec`; docs/HIG.md 15).

## Files

- `gfx.js`
- `icons.js`
- `iconpack.js`
- `iconsvg.js` (made by tools/make_icon_svgs.mjs)
- `text.js`
- `kit.js` includes `K.keyboard`, the shared piano geometry, key lights and hit regions.
- `form.js`: the smart controls (`K.control`, `K.form`, `K.more`, `K.xy`, `K.tiny`).
- `cube.js`: `K.cube`, a place in three axes and its paths, from a description, seen five ways (WIRE, SLICES, FRAMES, RIBBON, TORUS).
- `picture.js`: `K.picture`, an effect's measured picture (taps, response, transfer, cycle, field) with its handles on it (docs/PICTURES.md).
- `studio.js` and `studio.css` provide `K.studio`, the scrolling LO-RES surface. It owns the sticky transport, section previews, step controls, piano, pickers, confirmations and accessible mirrors. The canvas stays one screen tall. Pointer hits use the full document coordinates as it scrolls. A studio supplies data, labels and command callbacks. Add new widgets here so other studios can use them.

Uses: engine, host, music, core (the screen's state and the commands its widgets name).
