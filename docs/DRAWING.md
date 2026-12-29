# How things get on screen

Use the table below to locate the renderer for a slow frame. Then choose the check that matches your scene. The first measures drawing operations in a synthetic tree. The second exercises a song in Chromium.

    BUDGET=print node tests/atlas-drawing.test.mjs     counts, with no browser: a tree of 20,000 places in 1440x900 at 2x
    node tests/browser/map-cost.mjs                    the Map of a song in Chromium, 3008x1692 at 2x, processor slowed 4 times

Both checks enforce work budgets. They report milliseconds separately because timing depends on hardware.

## Who draws what

| Part | How |
| --- | --- |
| Top bar, Classic, Phone, the editors, the finder | The page's own elements (DOM). Rows, notes, curves and meters are canvases (2D) in them |
| The Map: places, names, lines, pictures, what a kind draws on its place | One canvas, WebGL2 (`ui/lib/atlas/src/draw/webgl.js`) |
| What is typed or turned on the Map, and what is open in it | DOM over that canvas |
| The Map where WebGL2 is missing | The same canvas, 2D (`src/draw/canvas.js`). It looks nearly the same and is several times slower |
| Some rooms, and video | Their own canvases, 2D or WebGL |

At 6016 × 3384 the full-window Map canvas covers about 20 million pixels. Check viewport size and display scale when comparing measurements.

## A frame of the Map

`atlas.js` asks for a frame when something is to be drawn, and never for more than one at a time. A frame is:

1. **Where the eye is** (`model.tick`), and which places are in sight (`walk.js`). What is out of sight is left out before its
   name is measured.
2. **A list of marks**: boxes, words, lines, pictures, and drawings that hold more of these (`picture.js`, `faces.js`). A drawing is
   made once for a size and kept.
3. **What is over the map** (`map.js`, `over`): the lines between places, the ruler, and what moves while a song plays.
4. **The marks as bytes**, 32 for each, in one buffer. Letters come from a sheet of shapes that stay sharp at any size.
5. **Draw calls**: one, and one more for each picture of over 64 px.

Atlas redraws text at its displayed size during movement. When building a custom view with the standalone Surface library, use its camera helpers for framing and animation.

```include
source:surface-camera-coordinates
```

```include
source:surface-camera-flight
```

## What each sort of frame costs

The Map of a song, 3008x1692 at 2x, processor slowed 4 times. *Filled* is how many windows of pixels are written.

| | Frames | ms, middle | ms, 95% | WebGL calls | Filled |
| --- | --- | --- | --- | --- | --- |
| Rest | 0 | | | 0 | 0 |
| A hand over it | 0 | | | 0 | 0 |
| Pan by 40 px | 1 for each step | 8.2, now 5.8 | 13.4, now 9.9 | 184, now 150 | 4.1, now 1.4 |
| Zoom by 2% | 1 for each step | 8.6, now 5.9 | 13.7, now 10.5 | 156, now 125 | 4.1, now 1.5 |
| Zoom by 2%, the whole song in sight | 1 for each step | 27, now 27 | 67, now 45 | 907, now 665 | 3.3, now 1.5 |
| A song plays | 30 a second | 9.8, now 2.3 | 11.6, now 7.9 | 112, now 14 | 4.1, now 1.0 |

The tree of 20,000 places, for each frame, with no browser:

| | WebGL calls | Marks | Filled | Pixels read back | Page laid out |
| --- | --- | --- | --- | --- | --- |
| Rest, a hand over it | 0 | 0 | 0 | 0 | 0 |
| Pan against the edge | 0 (was a whole frame) | 0 (was 1,842) | 0 (was 2.7) | 0 | 0 (was 1) |
| Pan | 361 (was 573) | 16,222 (was 16,722) | 3.5 (was 4.5) | 0.07 (was 0.27) | 0 (was 1) |
| Zoom | 297 (was 471) | 13,226 (was 14,048) | 3.4 (was 4.4) | 0.5 | 0 (was 1) |
| What moves over it | 9 (was 423) | 1 (was 11,917) | 1 (was 4.4) | 0 | 0 |
| Zoom, all in sight | 8 (was 13) | 1,971 | 1.9 (was 2.9) | 0.03 | 0 (was 1) |

## What keeps it cheap

- **Nothing changes, nothing is drawn.** A pan that is held at the edge asks for no frame. `map.look(view)` always has one.
- **What moves over the map is drawn over a picture of the map.** `map.lively()` asks for a frame in which only `over` is new. The map is
  then kept as one picture on the graphics processor (4 bytes a pixel: 78 MB for a 6K window), which goes five seconds after
  its last use. It is only used while the map stands still, so it is never moved or stretched.
- **A box with only its own color under it is not drawn.** Places in each other are often of one paper. Each of them filled the window again.
- **How a line bends is reckoned once** for each line, and pieces of it that are out of sight are not sent.
- **Pictures.** Small ones are made for the exact size they are shown in, which reads their pixels back. While the map is zoomed one
  within 15% of the size is drawn, and the exact one is made after 0.12 s at one size. Large ones get 8 ms of a frame, and the rest
  come in the next. At most 96 MB of them stay on the graphics processor, unless more are in sight.
- **The page is asked where the map is once for each gesture**, and the address is written when the hand rests.

## What was looked at and left out

- **Moving the last picture on a pan, and drawing only the strips.** Headings, names and clipped words are held at the window's edge, so
  they move against the places. Most of a pan would have to be drawn again, and the marks for it are most of the work.
- **Fewer pixels while moving** (1.5x on a 2x screen). It makes words soft for as long as the hand moves. With a third of the pixels
  written, as now, it has less to give.
- **OffscreenCanvas in a worker.** A frame of the Map near by takes about 2 ms on the machine these were taken on, not slowed. A worker would need the places, the fonts, the
  look and what each kind draws, which are functions of the page, and so a copy of all of it. The elements over the
  map would come a frame late. Safari has WebGL in a worker only since version 17, so the way without one stays too.

## What is left

- With the whole song in sight a zoom still takes 27 ms at a quarter of the speed. The time is spread evenly: which places are in
  sight, their names, what the kinds draw, the bytes. No one part of it stands out. Each picture over 64 px is a draw call of its own.
- What a kind draws is made again as its size changes by a sixteenth. Its picture at rest can therefore be up to that much larger or smaller
  than it would be made there, and a strip of pictures may show one more or one fewer. That was so before.
- **Nothing here was measured in Safari, or on a real 6K screen.** The test browser has no graphics processor. Safari sends each call of
  WebGL to another process, so fewer calls should help it more than Chromium, and it draws SVG pictures when they are first
  sent, which may take longer than the 8 ms that a frame has for them. In Safari's Web Inspector, Timelines shows both.
