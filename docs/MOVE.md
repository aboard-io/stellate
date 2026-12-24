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

## To rebuild

A: a command exists, so it needs only a control. B: a module exists that can be mounted. C: it is written into `spl-ui.js` and has to be made again.

| What | How | Where it goes |
| --- | --- | --- |
| Loop one part, key and scale, Remix, Perform, Export on the plane's bar | A | The bar |
| Song files: open, save, floppy, songs in links (`#s=`, `#p=`) | A, B | Song menu |
| Groups (buses), track output, sidechain, order of effects, plays-into | A | Mix, and the cords on the plane |
| Recording: audio, takes, comps, warp, MIDI | A, B | A recording's own card, walked up to |
| Notes: pattern length, chord stamp, ABC, Subs, humanise, legato | A | The notes tab |
| Transforms (the mangle lanes) | C | Movement, beside the lines and waves |
| Movement: drawn envelopes, macros, tempo points, lane presets | A | Movement |
| NEURON editor: four voices, vector pad, matrix, cube path | C, the largest | The sound's card, close to |
| Instrument window: a rack or model played on its own face | B | The sound's card, close to |
| Zones, tunings and the tuning lab, limits | A, C | Sound and Song cards |
| Chords: wheel, Tonnetz, circle of fifths, voicing | B, C | The Chords card, close to |
| Score, staff and SVG | C | A pattern, close to |
| Composer: motif, form, the genre page, own genres | B, C | A genre's tile, walked into |
| DJ decks, looper | A | Perform |
| Export: a range, tail, bit depth, rate, mastering, video | B | Export |
| Video: move, copy, poses, the scene picker, pictures from the library | B | The Video card |
| Scripts: read, edit, run; the REPL | C over `S88Ide`, `S88Repl` | A script's tile, walked into, and a console |
| Lessons, courses, ear training | B | Learn, as rooms |
| Follow-along tutorials | C: their steps point at Studio places | Learn, with new places |
| Keeping your own sounds, kits, songs and genres | A | "Yours", first in each shelf |
| On-screen keyboard, computer keys, CPU and look settings | C | The bar |
| Pictures, scripts, recipes, operators, grooves, mangles: use from the library | A | The finder's Use |
| The manual's cells, run in place | B | A chapter, close to |

## Proposed to drop

These go with the Studio unless someone wants them.

| What | Why |
| --- | --- |
| The Studio's row views, side drawers and its Overview | The plane and the drawer do this |
| The Component Library page and the Studio's own UI scripts (`ui/spl/libraries/ui-*.spl`, `ui-prim`, `ui-kit`) | They draw the Studio |
| Theme choices | One look, drawn one way |
| Voice test (`VCHECK_QUEUE`) | A listening test for making the voice, not for users. A small page of its own if training still needs it |
| Work kept in the browser by the Studio | It is under other names than the new page's. The last song can be brought over once, or not at all |
| `ui/neural9-editor.js`, `ui/articulation-lanes.js`, `ui/wavecube.js`, `ui/material.js`, `ui/material-fit.js` † | Nothing loads or calls them |
| The second list of effects and songs | One thing, one entry. The library's entry stays |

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

1. The library and the rooms on the plane. Working now, as a prototype.
2. The library finished: your own things, every kind usable, the manual's cells, courses and scripts as rooms.
3. The bar: loop, key, Remix, Perform, Export, song files.
4. The A lines above, then the B lines, then the C lines, NEURON first of those.
5. The plane becomes `index.html`: offline, Mac, iPhone and plug-ins checked.
6. The Studio's code, tests and pages go, after the branches that are working in them are in `main`, and after a yes to the list of what is lost.
