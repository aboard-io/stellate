# Moving out of the Studio

The Studio (`ui/studio.html`, `ui/spl-ui.js`) is being replaced by one page, the one that opens: the surface (`ui/index.html`, [SURFACE.md](SURFACE.md)), with the DAW page's drawer in it ([DAW.md](DAW.md)). This says what the Studio does, where each thing goes, and the order. The Studio stays until every line below is done or dropped.

Read from the code on 23 December 2026. Lines marked † were read and not tried.

## The shape

One plane. Close to, with the drawer under it, it is an ordinary DAW: tracks, a ruler, the chosen sound's controls. Further out is everything else there is. Nearer, any one thing fills the window.

- **The library** is the plane's lower half: a district for each shelf, a block for each family, a tile for each thing. **The finder** (the Library button, or `/`) is the same tree as a list at the left. Both read `ui/browse.js`, which makes no list of its own.
- **Hearing** a thing uses a second engine (`ui/audition.js`), so the song is not touched. **Using** it is one step of undo.
- **A room** (a studio, a lab, a rack) opens from its tile and takes the window. `ui/room.html` holds one room and borrows the page's song, commands and engine through `ui/room-host.js`.
- Everything has an address: `#sounds.keys`, `#patches:warm-pad`, `#studio:acid/in`.

## Done, in the new design

| Part | What is there |
| --- | --- |
| Song | Play, tempo, swing, undo, parts, tracks, transitions, feel, the kept songs, new songs from a genre |
| Notes | The note editor and its tools, chords, drum pads |
| Sound | Every plain setting of a patch, waves (LFOs), wave cubes, model pictures and microphones |
| Mix | Inserts, EQ, gate, compressor, shared effects, master, consoles |
| Playing | Remix and Perform (DAW page only: to join the plane) |
| Other | Tape Table, video tracks (basic), export of WAV, stems and MIDI |
| Library | Sounds, kits, effects, racks, songs, scores and genres: found, heard, used |
| Rooms | All 69 studios and labs, and the racks, open without the Studio's page |

## Rebuilt

All that stood here to be rebuilt is on the page: the bar, song files, groups, recordings, notes and transforms, movement, NEURON,
the instrument's own face, tunings and limits, chords, the score, composing, decks, export, video, scripts and the console, lessons
and tutorials, your own things in the library, and the manual's cells. MIDI and MusicXML come in as well as out, and a sound file can
be dropped anywhere, which the Studio could not do.

## What is lost when the Studio goes

The list to say yes to. Nothing here is deleted before that.

Whole things, on purpose:

| What | Instead |
| --- | --- |
| Its row views, side drawers and Overview | The plane and the drawer |
| The Component Library page (`ui/components.html`) and the scripts that draw the Studio (`ui/spl/libraries/ui-*.spl`) | Nothing. They show the Studio's own controls |
| Theme choices | One look |
| The voice's listening test (`VCHECK_QUEUE`) | Nothing. It was for making the voice |
| Its second list of effects and songs | The library's |
| `neural9-editor.js`, `articulation-lanes.js`, `wavecube.js`, `material.js`, `material-fit.js` | Nothing loads them. The last two have a test and a tool of their own (`tools/model_lab/material_preview.mjs`), which would go too |

Small things the new page cannot do yet:

| Where | What |
| --- | --- |
| NEURON | The figure-of-eight orbits, "Make cube", and zones that learn from a key or pass notes through |
| Instrument's face | Drone Lab and STELLATE 85 show knobs there, not their own panels. Their panels are in their studios |
| Decks | They play the library's songs, not ones you saved |
| Composing | "Rewrite" and "grow" have no command |
| Score | A click on an empty staff adds no note |
| Transforms | Keeping a set of them under a name, and seeing them as a script |
| Sounds | Macros on a patch |
| Notes | A pattern three beats long is made in More, not from a button |

## What leans on the Studio's page

- `index.html` is the name the service worker, the manifest, the web build and the Mac app open. The name stays, and the plane becomes what is in it.
- Offline install starts in `ui/studio-offline.js`, which only the Studio loads.
- The Mac, iPhone and plug-in builds leave out `web-backend.js` and `midi-io.js`. The new page must skip them there, or it opens blank.
- `ui/room.html` reads its list of files from `index.html`. Before a build or the retirement, that list moves into it.
- `S88SplHome` is called by the instrument window, takes, recordings, export, the REPL, Film and Glitch labs. Each needs the page's helpers in its place.
- About 170 links in the manual are Studio addresses (`#/...`), and the figures and control tables are made from its screen.
- Tests: those of the Studio's layout go with it. Those of rooms, racks, lessons, the manual and offline use are pointed at the new page.
- `tools/command_graph_audit.mjs`, `tools/shelf_thumbs.mjs` and the training scripts for the voice read Studio files.

## The order

Everything but the last is done: the library and the rooms, the bar, the controls, and the plane as the page that opens (offline,
and as an app opens it, are tested; the Mac, iPhone and plug-in builds have not been run). What is left:

1. The manual's chapters, for the new page.
2. The tests of what lives on, pointed at the new page.
3. The Studio's code, tests and pages go, after a yes to the list above.
