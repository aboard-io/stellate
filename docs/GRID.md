# The one control, and its grid

Everything a person sets in the app is one kind of control on one square grid. This page says what the control is, when it lies and when it stands, and how things are spaced. The code is `range` and `strip` in `ui/kit/plain.js`, `gather` in `ui/kit/controls.js`, and `ui/daw-grid.js`; the measures are at "THE GRID" in `ui/kit/plain.css`.

Drawn hardware is not part of this. A rack panel, a drawn synth and a thing on the 3D Table keep the knobs they are drawn with.

## The grid

| Measure | On a desk | Under a finger | What it is |
| --- | --- | --- | --- |
| Module, `--mod` | 6 px | 7.5 px | The inner grid. Everything is so many of it |
| Unit, `--unit` | 6 modules, 36 px | 45 px | How high a line is |
| Cell, `--cell` | 7 modules, 42 px | 52.5 px | A unit and the gap after it. The outer grid |
| Six, `--six` | 246 px | 307.5 px | Six cells without the last gap: how wide a line is |

Anything bigger than a line is whole cells with the gaps between them, so its edges meet its neighbours'. A curve seven lines high ends where the seventh line ends.

**Inside a line** the first cell has what the thing is: a picture, a switch, or an arrow for what opens. The name starts on the second cell. The value ends two modules from the right. Text stands in the middle of the height. The rail along the bottom is half a module high.

**Between things:** one module between lines and between columns of lines; two modules round a card and between cards, so the lines of two cards are one unit apart.

**On a phone** two lines share the width, so the picture is left out and the name moves to the edge.

## The control: `range(o)`

One bar is its own name, its value and the place to drag.

- **Drag** anywhere on it. With Shift it goes a fifth as fast.
- **Type** a number, or press Enter, to write the value.
- **Double-click** puts it back to its usual value, which a small notch marks.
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

Settings that make one shape become that shape. Attack, decay, hold and release are an envelope. The bands of an EQ are its curve.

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
