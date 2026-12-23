# The surface

`ui/surface.html` is everything on one plane: the song, the path its sound takes, the library of sounds, the studios and the
manual. Nothing opens and nothing is hidden. There is only near and far, and what is near says more. It plays and changes the
same song as the DAW page (`docs/DAW.md`), with the same engine and the same undo.

## The plane

The signal runs from left to right, one row for each sound:

**notes, and what moves over them → playing → source → filter → shape → colour → effects → tone → level → shared effects → master**

A row is laid out from what its sound has: a layer for each source it uses, a card for each effect, pads for a kit. The stages
stand in columns, so the same thing is above and below itself. Over the notes are the parts, the chords, the transitions, the
feel, the tempo and the video. Below are the sounds, the studios and the manual.

## Near and far

| On the screen | What a card shows |
| --- | --- |
| A few pixels | A block in its sound's colour |
| About 40 px wide | Its name and a picture of what it does |
| About 300 px | Its first controls |
| Filling the window | Every setting it has |

"Every setting" is read from the song's schema (`ui/os/doc/schema.js`), so a setting added there is here too. A setting that
does nothing for the kind of source is left out. A region of notes near enough is the DAW page's note editor, with its tools (docs/DAW.md). A chapter is its title, then
its headings, then all of its words in columns. A studio is a card with a button that runs it where it stands.

## Like with like

Things that share an axis or a job stand together, here and in anything added here:

- What runs along time is on the bars: notes, movement, chords, transitions, feel, tempo, video.
- How notes are played (glide, looseness, groove) is beside the notes, before the source.
- A setting is on one card, the one named for its job. How long a sound lasts is on Shape, the bass kept in the middle is on
  the master's Tone, and bits and dither are on Out.
- Seen near, a thing keeps its neighbour in sight. It does not turn into a different editor.

## Movement

Under a sound's notes is a strip of what moves it, on the same bars: **lines**, drawn over the song, and **waves**, which keep a
setting moving. A wave is drawn as the engine plays it, from each note if it starts with the notes; a random one is random here too.

Click the strip, or zoom in on it. The bars stay where they are while the lanes grow to fill the window, and the notes shrink to
a guide along the top. Zoom on for finer time. **Line** and **Wave** add one. A line's points are dragged; a wave has its shape,
time, speed and amount beside it, and every other setting under the lanes. Zooming in on the notes still opens the notes.
The DAW page has the lines under each sound, and the waves too with **Rows, Waves**. `ui/daw-moves.js` draws both.

## Moving about

| To | Do |
| --- | --- |
| Move | Drag, two fingers, or the arrows from card to card |
| Zoom | Pinch, the mouse wheel, + and − |
| Walk up to something | Click it, or choose it and press F |
| Go back out | Escape: the card, its district, the song, everything |
| See everything | 0 |
| Find anything by name | / |

So that nobody is lost: the names of the rows and stages stay at the edges, the small map shows where you are, the words at the
bottom left say what you are looking at, and the address keeps the place (`surface.html#t3.filter`).

## The files

- `ui/surface-map.js`: what there is and where. `build()` returns `items` ({id, kind, x, y, w, h, main, all, sig}) and `dist`.
- `ui/surface.js`: the eye, the levels, drawing and hands. Far things are drawn on a canvas; near ones are elements.
- `ui/daw.js` lends its helpers by `S88Daw.lend(repaint)`; `ui/daw-rows.js` draws the rows over the song on both pages.
- `ui/kit/controls.js`: the controls (`docs/DAW.md`, "Controls").
- `tests/browser/surface.mjs`: the test.

## Not here

What is drawn by hand rather than set (points of a drawn envelope, a cube's path, the cables of a rack),
waves on a drum pad, and recording. The Studio has these. The idea of living things on one canvas, with F to walk up to one, is from
[Tapestries](https://blog.archive.org/2026/10/29/weaving-tapestries/) at the Internet Archive.
