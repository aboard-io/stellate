# The one control, and its grid

Everything a person sets in the app is one kind of control on one square grid. This page says what the control is, when it lies and when it stands, and how things are spaced. The code is `range` and `strip` in `ui/kit/plain.js`, `gather` in `ui/kit/controls.js`, and `ui/daw-grid.js`; the measures are at "THE GRID" in `ui/kit/plain.css`.

Drawn hardware is not part of this. A rack panel, a drawn synth and a thing on the 3D Table keep the knobs they are drawn with.

## The grid

| Measure | On a desk | Under a finger | What it is |
| --- | --- | --- | --- |
| Module, `--mod` | 6 px | 6 px | The inner grid. Everything is so many of it |
| Unit, `--unit` | 6 modules, 36 px | 45 px | How high a line is |
| Cell, `--cell` | 7 modules, 42 px | 51 px | A unit and the gap after it. The outer grid |
| Six, `--six` | 246 px | 300 px | Six cells without the last gap: how wide a line is |

Anything bigger than a line is whole cells with the gaps between them, so its edges meet its neighbours'. A curve seven lines high ends where the seventh line ends.

**Inside a line** the first cell has what the thing is: a picture, a switch, or an arrow for what opens. The name starts on the second cell. The value ends two modules from the right. Text stands in the middle of the height. The rail along the bottom is half a module high. An arrow key moves a value by a hundredth of its way, unless the line says how much (`arrow`); with `fine` it says how much Shift moves it, dragged or by an arrow. A press on the number types one, and so does a double click where there is no place to go back to.

**Between things:** one module between lines and between columns of lines; two modules round a card and between cards, so the lines of two cards are one unit apart.

**On a phone** two lines share the width, so the picture is left out and the name moves to the edge.

## The scales

Everything else is measured in the same module. These are all the sizes there are. A style takes one of them, and `node tools/grid-check.mjs` counts the ones that do not.

| What | Sizes on a desk | Ratio |
| --- | --- | --- |
| Space between things and inside them | 3, 6, 12, 18, 24, 36, 48 | halves, then whole modules |
| Height of what is pressed | 24, 30, 36, 42 | 4 to 7 modules |
| Height of a bar or a row | 42, 48, 60, 72, 84 | 7, 8, 10, 12 and 14 modules |
| Anything larger | whole modules | |
| Type | 12, 14, 18, 24, 30 | each about 1.3 times the last but one |
| Height of a line of type | 18, 24, 30, 36 | whole modules |
| Corners | 3, 6, 12 | 6 for what is pressed, 3 for a part inside it, 12 for a card or a window |

Spacing stays on the 6 px module with a 3 px half-step. On touchscreens the line grows to 45 px and type to 15 px. Use `S88Plain.grid(getComputedStyle(element))` to measure the same rows in JavaScript. What must be as large as a fingertip there takes `var(--tap)`: 42 px on a desk, 45 px under a finger. Hairlines of 1 and 2 px are lines, not sizes, and are left alone.

`node tools/grid-map.mjs SHEET...` moves the sizes of a style sheet to the nearest ones here. Run it again after a merge, then look at pictures: it does not see line heights, sizes in code, or two sizes that must agree.

What is drawn keeps the proportions of the thing it draws, and is off the scales on purpose:

- **Panels and racks:** `kit/parts.css`, `kit/classic-panel.css`, `kit/hundred-panel.css`, `hw-controls.css`, `rack-matrix.css`, and the module, jack, cable and title rules of `rack-studio.css`, `rack-case.css` and `kit/rack.css`.
- **The STELLATE 85 and the Drone Lab's machine:** what lies on their drawings, and the 85's 16 px type, which is made of whole dots.
- **Written music in the lessons:** staves, tablature, neumes and the theory room's octave, whose notes are placed by code.
- **Large words in the pictures' own worlds** (Handwriting), which grow with the picture.

## The control: `range(o)`

One bar is its own name, its value and the place to drag.

- **Drag** anywhere on it. With Shift it goes a fifth as fast.
- **Type** a number, press Enter, or press the number itself, to write the value.
- **Double-click** puts it back to its usual value, which a small hollow diamond marks while it is elsewhere.
- **The right button**, or a finger that rests on it, has these in words, and teaches it a MIDI controller.
- **Arrows, Page Up and Down, Home and End** move it.
- **From the middle:** a setting with two sides (`mid`) fills from its middle: pan, tune, a gain in dB.
- **What moves it:** a blue line on the top edge shows how far a modulation takes it.
- **Its colour is its kind:** level green, tone orange, time purple, pitch blue, space teal, dirt red.

## Lying or standing

A line **lies** unless there is a reason to stand. Names read along it, and it packs best.

It **stands** when three to six values of one kind are compared side by side and there is room for four lines: levels of layers, bands, partials, steps. Its name and value are turned to read from the foot up, and while it moves the value is said upright above it. A mixer's faders stand.

It never stands when it means left and right, or a place in time.

## Switches, choices, words and buttons

Each is a line of the same size, in the same columns. All of the line is the place to press. A switch sits in the first cell; a choice has its arrow there.

## Shapes: `strip(o)`

Settings that make one shape become that shape. Attack, decay, hold and release are an envelope. The bands of an EQ are its curve. A filter's brightness and edge are one point on its curve. A slow wave's speed and amount are one point on the wave.

- A shape is **one line high**. Its corners are dragged there; the hand goes further than the corner does, so a low line can still be set finely.
- Where lines beside it would be empty, it grows into them by whole lines. An EQ takes the height of its card.
- **Its name opens it:** the settings it is made of are laid out under it.
- The settings stay in the page while the shape is shut, so a controller, a song line and undo all move the shape.

## Blocks

Six lines are as high as a line is wide, so six make a square. A card that is shut shows its six most used settings, one block, and the dock is as high as a block needs. More and All settings open further blocks beside it.

## In a room

A room puts its settings in a container with the class `rg-lines` (`ui/kit/lines.css`). Ranges, switches, choices, fields and buttons in it lie in columns six cells wide, down and then across, as many columns as fit. On a phone there are two, and a part with the class `rg-more` is folded under a button. An experimental plug-in keeps its own colour: it sets `--c` on `.rg` and nothing else.

## Order

Lines go down a column and then to the next, in the order they came: never sorted, never by size. More opens to the side, not down.
