# The surface

Use the bar in `ui/index.html` to switch between **Arrange**, **Room**, **Canvas** and **Map**. Narrow windows use a view menu. All four work on one song. The command is `go.shell`.

- **Arrange** shows the song and its editor. Classic puts the editor below the song. Phone opens it over the song when the window is narrower than 821 or shorter than 560 scaled pixels.
- **Room** places instruments, microphones and cameras in a [shared 3D space](ROOM.md).
- **Canvas** opens [Handwriting](HANDWRITING.md) for chalk tracks, drum grids and paper.
- **Map** lets you zoom from the whole song to a control, a studio, a library item or a manual chapter. See [Shells](SHELLS.md) for editor placement.

## First visit

The bare web address opens Arrange on an empty song, with nothing over it. A direct link takes priority. The Stellate button at the left of the bar is the page's one menu: it opens the panel with the song's commands over the Library. The next visit restores the address, selected track and part, editor and active tutorial for the saved song. The page saves this information in the current browser at the current site.

## Changing an instrument

Press its name to choose a sound for that track. In Room, use the name beside the camera lock or on the Adjust plate. A separate grip moves the plate. An object without a track has a plain label because Room has no command to replace it in place.

Play previews a sound. Choosing it keeps the notes, mixer, sends and effects. The picker reports settings and controls that could not transfer. One Undo restores the whole change. Tracks with audio clips keep their recordings and refuse the change, including from scripts.

## The library on the Map

Find library folders below Studios on the Map. Zoom in or press a folder to see its contents. Choose **Find** or press `/` to search across shelves.

Press a sound to hear it. **Use** names the track that will take it. A pinch takes you in to look,
as does opening a saved address. Pressing a song or genre keeps a copy of the open song before
replacing it. Studios open as rooms. Chapters and their headings open in the reader.

`#map` shows everything. `#map/at/lib%2Fsounds` goes to Sounds, and `#map/in/lib%2Fmanual%2Ffirst-song`
opens a chapter. The id is the library's and does not change. An address can include the position and zoom within a place. It
stays as it was given until one is there.

## The library beside the song

In Arrange, choose **Library** or press `/` to open the finder. It uses the same catalog as the Map (`ui/library-source.js`). The selected item appears below the Atlas columns. The side panel shows one column. On a phone the finder fills the screen.

Select a sound or effect to audition it. A separate engine (`ui/audition.js`) lets the open song keep playing unchanged. The button beside the item names the action, such as **Use on Pad**, **Open** or **Write a song**. Double-click or press Return to run it. You can also drag a sound, effect or part onto a track.

Press Escape to leave a studio, rack or lesson. Read a chapter in the panel or choose **Open** for a view with headings on the left. The finder and Map search inside chapters through `ui/chapter.js` and share the current selection.

`ui/browse.js` joins the lists the app already has, and has none of its own. `ui/finder.js` is the panel. It draws the first list
and what a search finds, and loads the columns after that. `ui/library-view.js` makes the space and draws the preview, for the
panel and for the Map (`ui/surface-atlas.js`). `ui/room.html` is one room and `ui/room-host.js` what a room may ask of the page.
The song, its commands and the engine are the page's, so what is made in a room is in the song.

## Like with like

Things that share an axis or a job stand together, here and in anything added here:

- What runs along time is on the bars: notes, movement, chords, transitions, feel, tempo, video.
- How notes are played (glide, looseness, groove) is beside the notes, before the source.
- A setting is on one card, the one named for its job. How long a sound lasts is on Shape, the bass kept in the middle is on
  the Main strip's Tone, and bits and dither are on Out.
- The editors of one track are tabs beside each other, and so are those of the whole song.

## Movement

Open **Movement** on a track. Choose **Line** to draw an automation curve, then drag the points to edit it. Choose **Wave** for repeating or random movement. Set shape, timing, speed and amount beside the lane. Other settings appear below it.

Waves that restart on each note also restart in the drawing. Random waves stay random. Choose **Rows** to show automation on the song. Both views use `ui/daw-moves.js`.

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

For freehand gestures, drum grids and paper strokes, see [Handwriting Canvas](HANDWRITING.md). For movement inside a rack, see [Rack cubes](RACK-CUBE.md).

## To add a part

For an SDK app, [StudioKit](../kits/studio-kit/SKILL.md) registers selected view kinds with Zoom Atlas.

```include
studio-kit#createstudioplugin
```

For the Stellate page itself, choose the smallest extension point that supports the task.

1. **A module in an editor.** `S88Daw.plug('mix', g => [module, …])` from a file in the list in `ui/page.json`. The tabs are
   `sound`, `effects`, `chords`, `mix` and `video`; the fields of a module are above `lay` in `ui/daw-grid.js`. Settings a
   person needs less go in its `more`, which opens it sideways.
2. **A room**, for an editor that wants the window: a line in `LIST` in `ui/rooms.js`, and a file that fills in
   `S88Rooms.made[KEY]`. `g.enter('room:KEY')` opens it, Escape closes it, and its address is `#room:KEY/in`. `ui/room-remix.js` is
   the smallest. A room works on the chosen sound (`g.U.t`) and part (`g.U.k`), and is painted again after each change.
3. **A place**, for what is neither: a line in `OF_TRACK` or `OF_SONG` in `ui/surface-places.js`, with its tab in `ui/daw.js`. Every
   shell has it then. For the map of the library alone, `ui/library-source.js`.

`g` is the page's helpers (`helpers()` in `ui/daw.js`): `act(command, args, merge)` for a change by its command, `edit(ops, label,
merge)` where there is none, `K(label, path, options)` for a knob on any setting, `D.lay(body, modules)` for the module grid
anywhere, `say`, `ask`, `nice`, `color`, `enter`, `browse`. Controls are `S88Plain` and `S88Controls` and nothing else.
