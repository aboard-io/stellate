# The surface

`ui/index.html` is one plane to zoom, and there are two views of it. **Song | Map** in the bar goes between them (the commands
`go.song` and `go.map`), and neither shows any of the other.

- **The song's own page** (`#t3.filter`) has the song and the path its sound takes. An editor is under it, the library beside it,
  and a room or a studio takes the window.
- **The map** (`#map`, `#map/t3.filter`) has everything there is, and nothing over it: no panel, no dialog, no room. A thing's
  controls are in it or under it. You learn where things are, and zoom.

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

The song is laid out for the map: a sound's name is beside its notes, and its controls are under them, from how it plays to its
level, then the instrument, its voices, and the rest of its settings. The shared effects and the master are to the right. Over the
song stand the song itself (name, tempo, key, files) and what works on all of it: writing, chords, tuning, score, remix, decks,
export, Perform.

The library is to the left of the song, and the manual under it. (On a phone the song is at the top, the library under it, and the manual under that.) Beside the song they are at fixed
places that depend on what there is and not on the song, so nothing moves when a song is opened. Under it, they start at the next
multiple of 2000 below the song, so a new sound seldom moves them.

**What is worked in locks.** Notes, chords, video, the desk, rooms, studios and racks are not used at whatever size the eye has them.
They lock to the window under the bar, at their normal size and on whole pixels, by the rules in [ZUI.md](ZUI.md), section 4.
`ui/lib/atlas/lock.js` decides when; `ui/surface.js` tells it what the hands do (`tell`) and does what comes of it (`send`).

- **In**: press one, or press Enter when it is chosen. Or zoom in: its edge lights when it takes 45% of the window, and it locks at 70%
  as you let go, or at 92% before you do.
- **Out**: **Close**, Escape, the browser's Back, or a pinch out to half. A pinch out gives a little, says "Let go to leave" past half,
  and leaves only when you let go. Short of that it springs back. Escape closes an open menu first.
- **Then** the eye is where it was before the press, or, if you zoomed in, where the thing takes 62% of the window.
- One gesture changes the lock once. A wheel with Ctrl is one gesture until it rests for 180 ms.
- From one locked thing to another, the eye goes out, over and in.
- `S88Surface.lock` says the state, for a test or a script. With less motion asked for, all of it is at once.

The address of a locked thing is `#map/<id>`, or `#in/<id>`. One that is near and not locked is `#map/at/<id>`, or `#at/<id>`.

In a locked thing a finger or the wheel scrolls and nothing zooms. In the notes a tap does
what the tool does, a finger that moves scrolls, and one held still first drags. The size of the notes is set by the buttons.
Cards of controls, for a sound or an effect, stay on the plane.

**Folders.** The library is folders in folders, each as large as what it holds asks for, and none a list of more than 14
(`ui/surface-folders.js`). Sounds are by how they are made: modelled instruments first, then voices, analogue, FM, wavetable and on to
recordings. Genres are by family, then tradition, then year. A folder far away is its icon and its name, as large as its
ground takes. When what is in it is large enough to read, the name becomes a heading and the contents take the room. The song and
the mix do the same.

**One press opens a thing.** Nothing asks first.

| Pressed | What happens |
| --- | --- |
| A folder | It fills the window |
| A genre, a song | It is the song, and you are at it. Undo brings the last one back |
| A sound, a kit, an effect | You are at it and hear it. All its controls are in it, on a copy of its own (`ui/surface-near.js`), until **Put it on Pad** |
| Notes, chords, video, the desk, a studio, a rack, a lesson, a script | It snaps to the window (below). One is open at a time |
| A command | It is done. One that wants a word has a place to write it |
| A picture | It is in the video |

**Find** lights what matches and fades the rest, and Return goes from one to the next.

## The library beside the song

On the song's own page, **Library** or `/` opens the finder: the shelves as a list, and a search over all of it. A sound or an
effect plays on an engine of its own (`ui/audition.js`), so the song is not touched, and **Use on Pad** puts it on the chosen
sound. A click on a genre or a song makes it the song; on a studio, a rack or a lesson, walks into it, and Escape comes out. The
arrows only move and play. A chapter of the manual opens as a room, with its headings at the left. The search looks inside
every chapter (`ui/chapter.js`), and so does **Find** on the map.

`ui/browse.js` joins the lists the app already has, and has none of its own. `ui/finder.js` is the list, `ui/room.html` one room
and `ui/room-host.js` what a room may ask of the page. The song, its commands and the engine are the page's, so what is made in a
room is in the song.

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

So that nobody is lost: the small map shows where you are, the path in the bar says what you are looking at, and the address
keeps the place. On the song's own page the names of the rows and stages stay at the edges.

## The files

- `ui/surface-map.js`: what there is and where. `build()` returns `items` ({id, kind, x, y, w, h, main, all, sig}) and `dist`.
- `ui/surface-land.js`: what the map has besides the song: the sounds' heads, the places over the song, the library and the manual.
- `ui/surface-folders.js`: the library as folders, and their places. It draws nothing.
- `ui/surface-near.js`: the panel of a sound or an effect in the library.
- `ui/surface.js`: the eye, the levels, drawing and hands. Far things are drawn on a canvas; near ones are elements.
- `ui/daw.js` lends its helpers by `S88Daw.lend(repaint)`; `ui/daw-rows.js` draws the rows over the song on both pages.
- `ui/kit/controls.js`: the controls (`docs/DAW.md`, "Controls").
- `tests/browser/surface.mjs` (the song's own page), `tests/browser/surface-map.mjs` (the map),
  `tests/browser/plane-lock.mjs` (locking), `tests/browser/plane-sharp.mjs` (words while zooming) and `tests/surface-folders.test.mjs`: the tests.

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
   the smallest. A room for the whole song has its place on the map by a line in `TOOLS` in `ui/surface-land.js`. A room works on the chosen sound (`g.U.t`) and part (`g.U.k`), and is painted again after each change.
3. **A district or a card** on the plane: `ui/surface-map.js`, or `ui/surface-land.js` for the map alone.

`g` is the page's helpers (`helpers()` in `ui/daw.js`): `act(command, args, merge)` for a change by its command, `edit(ops, label,
merge)` where there is none, `K(label, path, options)` for a knob on any setting, `D.lay(body, modules)` for the module grid
anywhere, `say`, `ask`, `nice`, `color`, `enter`, `browse`. Controls are `S88Plain` and `S88Controls` and nothing else.
