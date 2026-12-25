# The surface

The **Song | Map** switch at the top of `ui/index.html` runs `go.song` and `go.map`.

- **Song** has the song and the path its sound takes. An editor is under it, the library beside it,
  and a room or a studio takes the window.
- **Map** opens the same library in Atlas, with the live song first.

Both play and change the same song as the DAW page (`docs/DAW.md`), with the same engine and the same undo.

## First visit

The bare web address opens Learn and Compose over an empty song. The button for a default song opens River. A direct link takes priority. The song menu reopens the choices. The next visit restores the address, selected track and part, editor and active tutorial for the saved song. The page saves this information in the current browser at the current site.

## The plane

The signal runs from left to right, one row for each sound:

**notes, and what moves over them → playing → source → filter → shape → colour → effects → tone → level → shared effects → master**

A row is laid out from what its sound has: a layer for each source it uses, a card for each effect, pads for a kit. The stages
stand in columns, so the same thing is above and below itself. Over the notes are the parts, the chords, the transitions, the
feel, the tempo and the video.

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

**Words are never a stretched picture.** The cards are in `.world`, which is scaled by a plain transform inside a layer, `.cards`, that never
is. So each frame's words are painted from their outlines at that frame's size. `will-change: transform` or a 3D transform on
`.world`, or on anything in it, makes the browser keep a picture of the words and stretch it. Never add one. On the canvas, notes and
lanes are drawn as lines each frame, not kept as pictures. What is still kept as a picture is a recording's wave (made again at rest), the studios' photographs, and the drawings in some cards, such as the wave cube. At rest the
page is on whole pixels.

## The map

Zoom into **This song** to reach the editor. The browser's Back button returns to the same place.
The other top-level names lead into the library. Headings stay at the top as you zoom.
**Outline** and **Columns** follow the same places, with larger type and a choice of backgrounds.
**Find** or / takes the place of the map until you choose a result or go back.

Press a sound to hear it. **Use** names the track that will take it. A pinch takes you in to look,
as does opening a saved address. Pressing a song or genre keeps a copy of the open song before
replacing it. Studios open as rooms. Chapters and their headings open in the reader.

`#map` shows everything. The rest of the address is Atlas's, with a stable id from the library.
For example, `#map/at/lib%2Fsounds` goes to Sounds and `#map/in/lib%2Fmanual%2Ffirst-song`
opens a chapter. An address can include the position and zoom within a place.

## The library beside the song

On the song's own page, **Library** or `/` opens the finder: the shelves as a list, and a search over all of it. It shows the
space that the Map shows (`ui/library-source.js`), as the columns of `ui/lib/atlas`, with the chosen thing under them. A panel
beside the song has one column. Dragged wider than about 480 px it has two, and it keeps its width. On a phone it is as wide as
the window.

A press chooses. A sound or an effect plays on an engine of its own (`ui/audition.js`), over a song that is playing, and the song
is not touched. What it is for is a button beside its name: **Use on Pad**, **Open**, **Write a song**. A double click or Return
does the same, and a sound, an effect or a part can be dragged onto a track. A studio, a rack or a lesson is walked into, and
Escape comes out. A chapter of the manual is read in the panel, and **Open** makes it a room, with its headings at the left. The
search looks inside every chapter (`ui/chapter.js`), and so does **Find** on the map. What is chosen here is chosen on the Map
when one goes there, and the other way round.

`ui/browse.js` joins the lists the app already has, and has none of its own. `ui/finder.js` is the panel. It draws the first list
and what a search finds, and loads the columns after that. `ui/library-view.js` makes the space and draws the preview, for the
panel and for the Map (`ui/surface-atlas.js`). `ui/room.html` is one room and `ui/room-host.js` what a room may ask of the page.
The song, its commands and the engine are the page's, so what is made in a room is in the song.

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
| Go back out | Escape: a menu, what is locked, the card, its district or folder, the song, everything |
| See everything | 0 |
| Find | / |

Each has a command, for a script or another interface: `go.to`, `go.back`, `go.all`, `go.zoom`, `go.map`, `go.song`, `go.places`, `go.where`, and
`library.find`, `library.hear`, `library.use` for the library (`ui/os/app/shelves.js`).

The bar names the current place and the address keeps it. On the song's own page
the names of the rows and stages stay at the edges.

## The files

- `ui/surface-map.js`: what there is and where. `build()` returns `items` ({id, kind, x, y, w, h, main, all, sig}) and `dist`.
- `ui/surface-atlas.js` loads Atlas when the map opens and connects it to the page and command graph.
- `ui/library-source.js` supplies the tree. `ui/library-families.js` names and classifies the families.
- `ui/library-preview.js` supplies genre sheets and the rules for applying a choice.
- `ui/surface.js`: the eye, the levels, drawing and hands. Far things are drawn on a canvas; near ones are elements.
- `ui/daw.js` lends its helpers by `S88Daw.lend(repaint)`; `ui/daw-rows.js` draws the rows over the song on both pages.
- `ui/kit/controls.js`: the controls (`docs/DAW.md`, "Controls").
- `tests/browser/surface.mjs` (the song's own page), `tests/browser/surface-map.mjs` (the map),
  `tests/browser/plane-lock.mjs` (locking), `tests/browser/plane-sharp.mjs` (words while zooming) and `tests/library-source.test.mjs`: the tests.

## Not here

What is drawn by hand rather than set (points of a drawn envelope, a cube's path) and waves on a drum pad. [MOVE.md](MOVE.md) has
the rest. The idea of living things on one canvas, with F to walk up to one, is from
[Tapestries](https://blog.archive.org/2026/10/29/weaving-tapestries/) at the Internet Archive.

## To add a part

Three places, from small to large. Use the smallest that holds it.

1. **A module in the drawer.** `S88Daw.plug('mix', g => [module, …])` from a file in the list in `ui/index.html`. The tabs are
   `sound`, `effects`, `chords`, `mix`, `moves` (Perform) and `video`; the fields of a module are above `lay` in `ui/daw-grid.js`. Settings a
   person needs less go in its `more`, which opens it sideways.
2. **A room**, for an editor that wants the window: a line in `LIST` in `ui/rooms.js`, and a file that fills in
   `S88Rooms.made[KEY]`. `g.enter('room:KEY')` opens it, Escape closes it, and its address is `#room:KEY/in`. `ui/room-remix.js` is
   the smallest. A room works on the chosen sound (`g.U.t`) and part (`g.U.k`), and is painted again after each change.
3. **A district or a card** on the plane: `ui/surface-map.js`, or `ui/library-source.js` for the map alone.

`g` is the page's helpers (`helpers()` in `ui/daw.js`): `act(command, args, merge)` for a change by its command, `edit(ops, label,
merge)` where there is none, `K(label, path, options)` for a knob on any setting, `D.lay(body, modules)` for the module grid
anywhere, `say`, `ask`, `nice`, `color`, `enter`, `browse`. Controls are `S88Plain` and `S88Controls` and nothing else.
