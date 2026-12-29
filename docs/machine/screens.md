# The hosts and the core

To add a host, follow a command from the Studio to the engine and back. To add an editor, follow an edit from the song document through validation and undo.

- [Save or reopen a song](#6-the-song-as-a-picture-of-a-floppy) without losing its embedded data.
- [Connect a host](#7-the-engine-and-its-hosts) and choose which work belongs to the engine.
- [Change a document](#10-the-song-as-a-document) with reversible operations.

For Studio layouts, start with [How the parts fit](../STELLATE88.md#how-the-parts-fit) and the [interface guidelines](../HIG.md).

## 6. The song as a picture of a floppy

Drop the original PNG of a 3.5-inch floppy disk onto the Studio to open the song. The label shows the name and a few details. The private `stLa` chunk holds the actual data. Converting the image to JPEG removes the chunk.

Both [the file controls](../../ui/daw-files.js) and commands use [the same PNG reader and writer](../../ui/os/core/png.js).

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

The Studio sends `s88(command, ...)` calls through [the bridge](../../ui/bridge.js), exposed as `window.S88`. Its header lists the commands. The host returns status updates many times per second. [Commands.cpp](../../src/stellate88/Commands.cpp) implements the native dispatch point.

```include
cpp-stellate88-studio#s88studiocall
```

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
| Outputs | Main carries the whole mix. Track 1 to Track 32 (`numTracks`) carry each track after its fader, and are off until the host turns them on. In the standalone app all 33 are always on |
| Input | one optional stereo input, for recording and looping |
| Host sync | the plugin takes the host's tempo and place for every block of audio |
| MIDI | notes arrive at their exact sample and go through the track's mangles. Key zones and MIDI out are in [recording](recording.md) |
| Automation | the values a performer uses are parameters the host can move |
| Latency | the limiter's look-ahead, plus the delay that lines up the tracks ([section 69](mix.md#69-delay-compensation) in [the mix](mix.md)), plus any early MIDI port |

Tests: `tests/s88sync.cpp` checks that notes land on their sample and stay with the host's clock. `tests/s88mix.cpp` checks the separate outputs.

## 10. The song as a document

Represent each change as a small data object called an **op**. The [document operations](../../ui/os/doc/ops.js) support three edits.

| Op | What it does |
| --- | --- |
| `set` | puts a value at a path |
| `splice` | takes items out of a list and puts others in |
| `move` | moves items within a list |

[The schema](../../ui/os/doc/schema.js) checks an operation before the editor applies it. Each operation has an inverse. UNDO and REDO store these operations, saving the cost of keeping a copy of the whole song for each edit.

A **command** names an edit or action, such as `song.bpm`. The [command registry](../../ui/os/core/commands.js) supplies the label, icon, tip, availability and reason a command is unavailable. Scripts, the console, lessons and loop studios use commands. Studio controls can also create operations directly.

The commands' transport has four states, in `ui/os/core/transport.js`: STOPPED, PLAYING, LOOPING a scene, and RECORDING. A pattern or scene you launch while playing starts at the next bar.

Tests: `tests/core.test.mjs` runs commands with no screen. `tests/command-graph-fuzz.test.mjs` runs the console's commands and song edits at random. `tests/browser/daw.mjs` exercises the song page in a browser.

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

## 39. Edit a driver table

Select a sound or drum pad and hold a note. Choose **CHORD ARP** to hear the note, its major third and its fifth in a loop. Switch to **MINOR ARP** to hear the middle pitch move down a semitone. Choosing a preset replaces the entire driver, including the other tables.

To build your own pattern, add rows to ARP. Set the pitch and duration of each row, then add a LOOP pointing to the first row or an END to stop the table. The first edit adds a driver if the sound has none. Undo reverses both changes together.

See [row values and timing](song.md#24-the-music-driver) and [the editor commands](../../ui/os/app/driver.js).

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
