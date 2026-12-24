# The surface

`ui/surface.html` is everything on one plane: the song, the path its sound takes, the library of sounds, the studios and the
manual. There is near and far, and what is near says more. It opens at the song, with the DAW page's drawer under it: a click
puts a thing in the drawer, and a second click walks up to it. It plays and changes the
same song as the DAW page (`docs/DAW.md`), with the same engine and the same undo.

## The plane

The signal runs from left to right, one row for each sound:

**notes, and what moves over them → playing → source → filter → shape → colour → effects → tone → level → shared effects → master**

A row is laid out from what its sound has: a layer for each source it uses, a card for each effect, pads for a kit. The stages
stand in columns, so the same thing is above and below itself. Over the notes are the parts, the chords, the transitions, the
feel, the tempo and the video. Below are the library and the manual.

## Near and far

| On the screen | What a card shows |
| --- | --- |
| A few pixels | A block in its sound's colour |
| About 40 px wide | Its name and a picture of what it does |
| About 300 px | Its first controls |
| Filling the window | Every setting it has |

"Every setting" is read from the song's schema (`ui/os/doc/schema.js`), so a setting added there is here too. A setting that
does nothing for the kind of source is left out. A region of notes near enough is the DAW page's note editor, with its tools (docs/DAW.md). A chapter is its title, then
its headings, then all of its words in columns. 

## The library

Under the song is all there is: a district for each shelf (sounds, effects, parts, songs, genres, racks, studios, pictures,
lessons, scripts, commands), a block for each family in it, a tile for each thing. Far away a block says its family's name. The
**Library** button, or `/`, opens the finder: the same tree as a list, and a search over all of it. What is found is dark on the
plane, and the rest fades, so a search also shows where things stand.

Choosing a sound, an effect, a rack, a song or a genre plays it on an engine of its own (`ui/audition.js`), so the song is not
touched. **Use on Pad** puts it on the chosen sound; a song opens, and a genre writes a new one. Each is one step of undo. In the
list, the arrows move and play, and Enter uses. A studio or a rack is a room: **Open** walks into it, and Escape comes out.

`ui/browse.js` joins the lists the app already has, and has none of its own. `ui/finder.js` is the list, `ui/surface-map.js` the
plan of the plane, `ui/room.html` one room and `ui/room-host.js` what a room may ask of the page. The song, its commands and the
engine are the page's, so what is made in a room is in the song.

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
| Open the library and its search | / |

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

## To add a part

Three places, from small to large. Use the smallest that holds it.

1. **A module in the drawer.** `S88Daw.plug('mix', g => [module, …])` from a file in the list in `ui/surface.html`. The tabs are
   `sound`, `effects`, `chords`, `mix`, `moves` (Perform) and `video`; the fields of a module are above `lay` in `ui/daw-grid.js`. Settings a
   person needs less go in its `more`, which opens it sideways.
2. **A room**, for an editor that wants the window: a line in `LIST` in `ui/rooms.js`, and a file that fills in
   `S88Rooms.made[KEY]`. `g.enter('room:KEY')` opens it, Escape closes it, and its address is `#room:KEY/in`. `ui/room-remix.js` is
   the smallest. A room works on the chosen sound (`g.U.t`) and part (`g.U.k`), and is painted again after each change.
3. **A district or a card** on the plane: `ui/surface-map.js`.

`g` is the page's helpers (`helpers()` in `ui/daw.js`): `act(command, args, merge)` for a change by its command, `edit(ops, label,
merge)` where there is none, `K(label, path, options)` for a knob on any setting, `D.lay(body, modules)` for the module grid
anywhere, `say`, `ask`, `nice`, `color`, `enter`, `browse`. Controls are `S88Plain` and `S88Controls` and nothing else.
