# The surface

One page, `ui/index.html`, in three shells: Classic, Phone and Map. [SHELLS.md](SHELLS.md) has the places, and where each
shell puts them. The bar at the top is the same in all three. Its **Song | Map** switch is the command `go.shell`.

- **Song** is Classic, or Phone where there is less than 821 px. The song is always there. The editor of what is chosen is
  under it, or over it on a phone. The list of places, or the library, is at the side.
- **Map** has all of it on one surface that is zoomed: the song from clips to master, then the studios, the library and the
  manual. Each has a fixed place ([SHELLS.md](SHELLS.md), "The plan"). What is opened grows from where it is.

## First visit

The bare web address opens Learn and Compose over an empty song. The button for a default song opens River. A direct link takes priority. The song menu reopens the choices. The next visit restores the address, selected track and part, editor and active tutorial for the saved song. The page saves this information in the current browser at the current site.

## The library on the Map

The shelves of the library are folders of the one Map, under the studios. Come nearer, or press one, and its folders and things
are there. **Find** or / looks through all of it.

Press a sound to hear it. **Use** names the track that will take it. A pinch takes you in to look,
as does opening a saved address. Pressing a song or genre keeps a copy of the open song before
replacing it. Studios open as rooms. Chapters and their headings open in the reader.

`#map` shows everything. `#map/at/lib%2Fsounds` goes to Sounds, and `#map/in/lib%2Fmanual%2Ffirst-song`
opens a chapter. The id is the library's and does not change. An address can include the position and zoom within a place. It
stays as it was given until one is there.

## The library beside the song

On the song's own page, **Library** or `/` opens the finder: the shelves as a list, and a search over all of it. It shows the
space that the Map shows (`ui/library-source.js`), as the columns of `ui/lib/atlas`, with the chosen thing under them. At the
side it has one column. On a phone it is as wide as the window.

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
- The editors of one track are tabs beside each other, and so are those of the whole song.

## Movement

The **Movement** tab of a track has what moves it, on the bars of the song: **lines**, drawn over the song, and **waves**, which
keep a setting moving. A wave is drawn as the engine plays it, from each note if it starts with the notes; a random one is
random here too. **Line** and **Wave** add one. A line's points are dragged; a wave has its shape, time, speed and amount beside
it, and every other setting under the lanes. The song's own rows can show the lines too, with **Rows**. `ui/daw-moves.js` draws both.

## Moving about

| To | Do |
| --- | --- |
| Open a place | Press it in the list, in the song, or on the map |
| Go back | Escape: a menu, a room, the library, the place in front |
| See the whole map | 0 |
| Find | / |

Each has a command: `go.place`, `go.close`, `go.back`, `go.shell`, `go.side`, `go.to`, `go.all`, `go.zoom`, `go.map`, `go.song`,
`go.places`, `go.where`, and `library.find`, `library.hear`, `library.use` for the library (`ui/os/app/shelves.js`).

The address is the place in front: `#t2.notes`, `#mix`, `#room:remix/in`. `#t2.p3` is the notes of the third track in the fourth part.

## Larger type

The page follows the size of type that the reader's browser asks for. The shells, the lists and the library grow with it, and where
there is less room Classic becomes Phone. The editors are made in px, so each is made larger whole (`grown()` in
`ui/surface.js`), as long as 320 px of it still fit. On a phone that is 1.2 times. A person who needs more there can pinch.

## The files

- `ui/surface-places.js`: the tree of places, the ids, and the shells, which are only data.
- `ui/surface.js`: the bodies of the places, the bar, addresses, keys, and what is dragged. It gives them to the library
  (`ui/lib/atlas`) as a plug-in.
- `ui/surface-pictures.js`: the pictures of sounds and models. `ui/daw-marks.js`: recordings and marks on the song's rows.
- `ui/surface-plan.js`: where each thing of the Map is. `ui/surface-map.js`: what is drawn in it, and what moves while the song
  plays. `ui/surface-near.js`: the controls in things that are near.
- `ui/surface-atlas.js` puts the library on the Map: the shelves as folders, read when they are first seen.
- `ui/library-source.js` supplies its tree. `ui/library-families.js` names and classifies the families.
- `ui/library-preview.js` supplies genre sheets and the rules for applying a choice.
- `ui/daw.js` lends its helpers by `S88Daw.lend(repaint)`; `ui/daw-rows.js` draws the rows over the song.
- `ui/kit/controls.js`: the controls (`docs/DAW.md`, "Controls").
- `tests/browser/surface.mjs` (the three shells), `tests/browser/surface-said.mjs` (what a screen reader is given),
  `tests/browser/map-*.mjs` (the Map), `tests/browser/surface-map.mjs` (the library on it) and `tests/library-source.test.mjs`: the tests.

## Not here

What is drawn by hand rather than set (points of a drawn envelope, a cube's path) and waves on a drum pad. [MOVE.md](MOVE.md) has
the rest.

## To add a part

Three places, from small to large. Use the smallest that holds it.

1. **A module in an editor.** `S88Daw.plug('mix', g => [module, …])` from a file in the list in `ui/index.html`. The tabs are
   `sound`, `effects`, `chords`, `mix`, `moves` (Perform) and `video`; the fields of a module are above `lay` in `ui/daw-grid.js`. Settings a
   person needs less go in its `more`, which opens it sideways.
2. **A room**, for an editor that wants the window: a line in `LIST` in `ui/rooms.js`, and a file that fills in
   `S88Rooms.made[KEY]`. `g.enter('room:KEY')` opens it, Escape closes it, and its address is `#room:KEY/in`. `ui/room-remix.js` is
   the smallest. A room works on the chosen sound (`g.U.t`) and part (`g.U.k`), and is painted again after each change.
3. **A place**, for what is neither: a line in `OF_TRACK` or `OF_SONG` in `ui/surface-places.js`, with its tab in `ui/daw.js`. Every
   shell has it then. For the map of the library alone, `ui/library-source.js`.

`g` is the page's helpers (`helpers()` in `ui/daw.js`): `act(command, args, merge)` for a change by its command, `edit(ops, label,
merge)` where there is none, `K(label, path, options)` for a knob on any setting, `D.lay(body, modules)` for the module grid
anywhere, `say`, `ask`, `nice`, `color`, `enter`, `browse`. Controls are `S88Plain` and `S88Controls` and nothing else.
