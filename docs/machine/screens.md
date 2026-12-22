# The hosts and the core

This page covers the programs the engine runs inside, the song as a document, and the commands that change it.

The screens are the Studio's. [How the parts fit](../STELLATE88.md#how-the-parts-fit) describes them, and [HIG.md](../HIG.md) has the rules for wording and layout.

## 6. The song as a picture of a floppy

A saved song is a PNG of a 3.5 inch floppy disk. The label shows its name and a few facts, and the song is inside the file. To open it, drop the picture on the Studio.

There are two kinds of picture. The Studio writes and reads the first. Only commands read and write the second.

| Picture | Where the song is | Code |
| --- | --- | --- |
| The Studio's | in the pixels, as a printed code that survives being saved again as a JPEG | `ui/s88-floppy.js` |
| A command's | in a private PNG chunk named `stLa`, which only the original file has | `ui/os/core/png.js` |

The chunk holds:

| Bytes | What |
| --- | --- |
| 4 | the letters `S88`, then the number 1 |
| 4 | the length of the song, compressed |
| that many | the song as JSON, compressed with deflate |
| 2 | how many of your own samples follow |
| for each | the name, the sample rate, the root note and the 16-bit sound, compressed |

Samples that came with STELLATE 88 are stored by name only.

## 7. The engine and its hosts

A screen never touches the engine directly. It calls one function, `s88(command, ...)`, and gets status back many times a second. The file `ui/bridge.js` wraps this as `window.S88`, and the full list of commands is at its head. `Studio::call` in `src/stellate88/Commands.cpp` answers them.

| Host | How the engine runs | Files |
| --- | --- | --- |
| Browser | the C++ engine built as WebAssembly by `wasm/build.sh`, in an audio worklet | `ui/web-backend.js`, `ui/worklet.js`, `ui/s88engine.wasm` |
| Plugin and standalone app | the C++ engine in the plugin, with the Studio in a web view | `src/stellate88/Plugin.cpp` |
| iPhone and iPad app | the same plugin, as an app and an AUv3 | `cmake/ios.cmake`, `src/ios` |

Songs and your own presets are kept in the browser's database, or in `Music/STELLATE 88` for the plugin.

### The plugin

It builds as VST3, AU and a standalone app.

| Feature | How it works |
| --- | --- |
| Outputs | Main carries the whole mix. Track 1 to Track 8 carry each track after its fader, and are off until the host turns them on. In the standalone app all nine are always on |
| Input | one optional stereo input, for recording and looping |
| Host sync | the plugin takes the host's tempo and place for every block of audio |
| MIDI | notes arrive at their exact sample and go through the track's mangles. Key zones and MIDI out are in [recording](recording.md) |
| Automation | the values a performer uses are parameters the host can move |
| Latency | the limiter's look-ahead, plus the delay that lines up the tracks ([section 69](mix.md#69-delay-compensation) in [the mix](mix.md)), plus any early MIDI port |

Tests: `tests/s88sync.cpp` checks that notes land on their sample and stay with the host's clock. `tests/s88mix.cpp` checks the separate outputs.

## 10. The song as a document

Every change to a song is an **op**, a small piece of data. There are three kinds, in `ui/os/doc/ops.js`:

| Op | What it does |
| --- | --- |
| `set` | puts a value at a path |
| `splice` | takes items out of a list and puts others in |
| `move` | moves items within a list |

Each op has an opposite that undoes it. UNDO and REDO use those, and do not keep copies of the song. Before an op is applied it is checked against the schema in `ui/os/doc/schema.js`.

A **command** is an edit or an action with a name, such as `song.bpm`. The registry is `ui/os/core/commands.js`. A command knows its label, its icon, its tip, when it can run, and why not when it cannot. Scripts, the console, lessons and the loop studios run commands. The Studio's own controls make ops directly.

The commands' transport has four states, in `ui/os/core/transport.js`: STOPPED, PLAYING, LOOPING a scene, and RECORDING. A pattern or scene you launch while playing starts at the next bar.

Tests: `tests/core.test.mjs` runs commands with no screen. `tests/command-graph-fuzz.test.mjs` runs the console's commands and song edits at random. `tests/browser/studio-walk.mjs` presses things at random in the Studio, and checks after each step that the song is still valid.

## 13. The memory map

### 13.2 The regions

`M.MEMORY` in `ui/model.js` lists these regions. Nothing in the Studio reads it.

| Region | Starts at | Size |
| --- | --- | --- |
| ROM | `0x000000` | 1 MB |
| RAM | `0x100000` | 8 MB |
| Video RAM | `0xA00000` | 640 KB |
| Video chip | `0xC00000` | 512 KB |

The sample ROM and RAM have sizes of their own. See [section 22](song.md#22-the-budget) in [the song](song.md).

## 32. A song's disk

A song that comes with STELLATE 88 has a floppy drawn for it. The color of the disk follows the genre, and the band on its label follows the tempo. `P.diskLook` in `ui/os/core/png.js` picks both.

## 38. The driver's status, and the names of a cube's axes

The four tables of the music driver are [section 24](song.md#24-the-music-driver) in [the song](song.md). ARP moves the whole note and FILTER the filter. WAVE can drive OSC and PD operators, and PULSE only OSC. You choose which operators. While a note plays, the engine reports the row and the tick of each table in its status, as `drvRow`, so a screen can light the row in use. Tests: `tests/s88driver.cpp`.

A wave cube's axes are named by what changes along them, such as BRIGHTER or HOLLOW. A cube that comes with STELLATE 88 has names in `ui/tables.json`, made by `tools/make_tables.py`. For any other, `ui/os/app/table.js` works the names out from the waves. The cube is [section 46](singing-and-samples.md#46-resample-to-cube) in [singing and samples](singing-and-samples.md).

## 48. The core and the screens

The song's commands are in packages, one folder each, in `ui/os`. A package may use only the ones it names. `ui/os/packages.json` is the list, and `node tools/os_packages.mjs --check` holds the code to it. [The guide](../../ui/os/README.md) explains each package.

| Layer | Packages |
| --- | --- |
| Engines | the sound engine and the video engine |
| Host | what the core asks of the screen it is in: say something, ask, pick a file |
| Core | `music`, `doc`, `core`, `app`: the song, the commands, and the logic under them. They draw nothing |

The Studio loads `host`, `music`, `doc` and part of `core` in its own page. Commands run in a hidden page with a song of its own, `ui/script.html`. `ui/kernel.js` opens it. `tests/headless.js` loads the same packages in Node.

A new screen needs only the core and a host. `S88Host.use(...)` gives the core its host. Then:

| Call | What it does |
| --- | --- |
| `C.all()` | lists every command |
| `C.describe(id, args)` | says what kind of control a command needs, its value, its range, and whether it can run |
| `C.act(id, args, value)` | runs it, as one undo step |

Test: `tests/core.test.mjs`.
