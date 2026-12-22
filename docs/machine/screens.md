# The screens and the hosts

This page covers what you see and touch on the full machine, how it is built, and the programs it runs inside: the browser, the plugin and the native app.

The Studio is a different screen on the same engine. It is described in [How the parts fit](../STELLATE88.md#how-the-parts-fit). The rules for wording and layout are in [HIG.md](../HIG.md).

## 6. The screen

The full machine draws its whole screen itself, on one canvas. The code is in `ui/os`. Everything is placed on a grid of logical pixels, and drawn at the display's real resolution, so it stays sharp at any size.

| Mode | Size | For |
| --- | --- | --- |
| HI-RES | 1024 × 640 | a mouse and keyboard |
| LO-RES | 320 × 200 and wider | a finger ([13.6](#136-lo-res-the-small-screen)) |

Colours are chosen from a table of 256 (`ui/os/toolkit/gfx.js`). There are three pixel fonts, in `ui/fonts`: Departure Mono, Silkscreen and Pixelify Sans.

There are two looks, PIXEL and SMOOTH. SMOOTH rounds the corners and softens the lines. `setup.look` changes it, and the browser remembers it under `s88.look`.

The controls are in `ui/os/toolkit/kit.js`. Three rules hold for all of them:

- Text is measured and never runs past its box.
- Everything works with the mouse alone. A double-click puts a value back to its default.
- Resting on a control shows what it does.

Lists and long pages have one kind of scroll bar, with an arrow at each end (`K.scrollbar`). A few places pan by dragging instead. `K.SCROLL_EXEMPT` lists them with a reason for each.

Icons are drawn from sources in `tools/icons/src`. `node tools/make_icons.mjs` makes them into the file the screen reads.

### The song as a picture of a floppy

A saved song is a PNG of a 3.5 inch floppy disk. The label shows its name and a few facts, and the song is inside the file. Opening the picture opens the song. The code is `ui/os/core/png.js`, and `ui/s88-floppy.js` in the Studio.

The song is in a private PNG chunk named `stLa`:

| Bytes | What |
| --- | --- |
| 4 | the letters `S88`, then the number 1 |
| 4 | the length of the song, compressed |
| that many | the song as JSON, compressed with deflate |
| 2 | how many of your own samples follow |
| for each | the name, the sample rate, the root note and the 16-bit sound, compressed |

Samples that came with the machine are stored by name only.

## 7. The engine and its two hosts

The screen never touches the engine directly. It calls one function, `s88(command, ...)`, and gets status back many times a second. The file `ui/bridge.js` wraps this as `window.S88`, and the full list of commands is at its head. `Studio::call` in `src/stellate88/Commands.cpp` answers them.

| Host | How the engine runs | Files |
| --- | --- | --- |
| Browser | the C++ engine built as WebAssembly by `wasm/build.sh`, in an audio worklet | `ui/web-backend.js`, `ui/worklet.js`, `ui/s88engine.wasm` |
| Plugin and standalone app | the C++ engine in the plugin, with the screen in a web view | `src/stellate88/Plugin.cpp` |
| Native app | the C++ engine, with the screen's JavaScript run by QuickJS (13) | `src/machine` |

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

Everything a person can do is a **command** with a name, such as `song.bpm`. The registry is `ui/os/core/commands.js`. A command knows its label, its icon, its tip, when it can run, and why not when it cannot. Buttons, menus, keys, scripts and the console all run the same commands.

The transport has four states, in `ui/os/core/transport.js`: STOPPED, PLAYING, LOOPING a scene, and RECORDING. A pattern or scene you launch while playing starts at the next bar.

Tests: `tests/core.test.mjs` runs commands with no screen. The walk in `tests/ui/walk.js` presses things at random and checks after each step that the song is still valid.

## 13. The native machine

The machine also runs as a Mac app with no browser in it. The CMake target is `STELLATE88_Native`, and the code is in `src/machine`. The same JavaScript that draws the screen in a browser runs here in QuickJS.

### 13.1 The parts

Each part is named after the chip it stands for.

| Part | File | What it does |
| --- | --- | --- |
| CPU A | `CpuA.cpp` | runs the screen's JavaScript |
| SEQ-88 | `Seq88.cpp` | the sequencer's port to the engine |
| Sound chips | `Snd88.cpp` | the engine, and the audio thread |
| VDP-88 | `Vdp88.cpp` | the framebuffer, 1024 × 640 in 256 colours |
| FDC-88 | `Fdc88.cpp` | the disk drive: files on the computer |
| IO-88 | `Io88.cpp` | keys, mouse, touch and MIDI |
| Scheduler | `Scheduler.cpp` | runs each part in turn |

`src/machine/platform` holds what is particular to an operating system.

### 13.2 What the parts say to each other

CPU A sends the sequencer commands through a queue, using the same command names as [section 7](#7-the-engine-and-its-two-hosts). The VDP-88 draws text from its own bitmap copies of the three fonts, made by `tools/fontbake.cpp`. The memory map the start-up screen shows is `M.MEMORY` in `ui/model.js`:

| Region | Starts at | Size |
| --- | --- | --- |
| ROM | `0x000000` | 1 MB |
| RAM | `0x100000` | 8 MB |
| Video RAM | `0xA00000` | 640 KB |
| Video chip | `0xC00000` | 512 KB |

The sample ROM and RAM have sizes of their own. See [section 22](song.md#22-the-budget) in [the song](song.md).

### 13.3 How far it goes

The parts are written in ordinary C++ and JavaScript. No processor is emulated. `src/machine/js/host.js` gives the screen's code the few things it expects from a browser.

### 13.4 Running it without a window

`--headless --script FILE.s88` runs the app with no window and no sound device. Time is counted by the machine, so a run is the same every time. A script can click, type, wait, save a picture or a WAV file, and check a value. The scripts in `tests/native` are run by the ctests whose names begin `s88native`.

### 13.5 Layout ideas

Retired. This was a list of ideas for the ARRANGE page. The page is described in 14.3 of [the mix](mix.md).

### 13.6 LO-RES, the small screen

LO-RES is the screen for a phone or a tablet. It is a different set of pages and not a small copy of HI-RES. The code is in `ui/os/lores`.

It has a tab bar with PLAY, NOTES, ARRANGE, MIX and MORE. MORE has a card for every other page. Nothing you touch is smaller than 26 logical pixels.

The machine picks the mode when it starts. `?lores=1` or `?lores=0` in the address comes first, then what you chose last time, then the screen: a small screen with touch starts in LO-RES.

#### 13.6.1 Layout

Along the top is the transport, in the middle the page, along the bottom the tabs. A page with more than fits is split into views. Choices open as sheets over the page. Typing opens a keyboard on the screen, and numbers open a number pad.

#### 13.6.2 Sizes

There are two drawn dots to each logical pixel. The grid widens to suit the screen:

| Held | Width | Height |
| --- | --- | --- |
| Sideways | 320, 360, 400 or 433 | 200 |
| Upright | 320 | 400, 480, 560 or 640 |

#### 13.6.2 Words

This number is used twice. This part is about words. LO-RES draws its words 11 logical pixels tall and its titles 22. A row of buttons takes its widths from its words, and wraps when they do not all fit (`LO.fitCols`).

### 13.7 Keeping two screens

Every command must be reachable on LO-RES, or have a written reason why not. The reasons are in `ui/os/lores/lo-parity.js`. A test fails when a command has neither. Each LO-RES page names the HI-RES page it stands for.

Tests: `tests/ui/lores.js`, and the LO-RES walk, which touches the screen as a finger would.

### 13.8 The start-up screen

The start-up screen lists the parts of the machine as they load, with how long each took. The code is `ui/os/hires/boot.js`. The list is a real log. Only the memory test and the small print are part of the story.

| Mode | Shown for at least | What it shows |
| --- | --- | --- |
| FULL | 1.2 s | everything |
| SHORT | 0.4 s | no memory test |
| OFF | 0 | nothing |

A click or a key skips it. A part still loading after 20 seconds is reported as failed, in words. The mode comes from the address (`?boot=short`), then from the setting (`setup.boot`, kept under `s88.boot`). Without either it is SHORT in the plugin and FULL elsewhere. Tests: `tests/ui/boot.js`.

### 13.9 Wide pages

ARRANGE, MIX, CHORDS and COMPOSE have no track list beside them, so they use the full width. COMPOSE keeps the key `band` in code and in saved addresses.

## 26. Text fields

There is one text editor, `ui/os/toolkit/text.js`. Every field on the canvas uses it. `K.textField` is one line and `K.textArea` is many.

| Action | What happens |
| --- | --- |
| Click, drag, double-click, triple-click | places the cursor, selects, takes a word, takes a line |
| Arrows with option or cmd | move by a word, or to the end of a line or the text. Shift selects |
| Cmd-C, cmd-X, cmd-V | use the computer's clipboard |
| Cmd-Z, shift-cmd-Z | undo and redo typing while the field is open |
| Return | keeps a one-line field. In a longer one it starts a new line, and cmd-Return keeps it |
| Escape | closes the field and changes nothing |
| Tab | goes to the next field |

What you keep is one undo step of the song. While a field is open it gets every key, so the space bar types a space. Pasted text loses the characters the fonts do not have. Accents and other input methods work.

Tests: `tests/ui/text.js` and the ctest `s88native_text`.

## 29. Dropping files on the machine

Drop files anywhere on the window. `V.openFiles` in `ui/os/shell/drop.js` looks at them in this order:

| What it finds | What it does |
| --- | --- |
| A song: a floppy PNG or a song's JSON | opens the first one, as one undo step |
| A SoundFont, an SFZ with its samples, or WAV files named by note | makes an instrument |
| Audio | opens the sample importer |
| A 3D model, OBJ or STL | puts it in the SOLID scene |
| FM voices, `.syx` | adds them to your presets |

If nothing can be used, a line at the foot of the screen says why. The native app accepts files on its window and on its Dock icon. The floppy's label carries the machine's web address.

## 32. The pages of the full machine

| Page | What you do there |
| --- | --- |
| ARRANGE | order the song's sections, or play it live |
| NOTES | write patterns |
| CHORDS | write the chords |
| SOUND | build a track's sound. MOD, CUBE, CHIP and DRIVER belong to it |
| SAMPLE | choose, cut and record samples. AUDIO belongs to it |
| MIX | set levels, inserts, sends and the master. PLACE, LOOPER and MIDI belong to it |
| COMPOSE | make a song from a genre |
| DESIGN | write effects, mangles, voices, video effects, genres and scripts |
| STUDIOS | play in small rooms with one purpose. DJ belongs to it |
| FILES | open and save. MEMORY belongs to it |
| HELP | read the manual |

On MIX, each strip is drawn from top to bottom in the order the engine works: converter, inserts, EQ, trim, level, sends. The master strip is at the right.

FILES has three tabs: DISK BOX, PRESETS and INIT. The disk box holds your songs and the songs that came with the machine, each drawn as its floppy. The colour of the disk follows the genre, and the band on its label follows the tempo. `P.diskLook` in `ui/os/core/png.js` picks both.

NOTES lists sets of mangles under the star. A set that needs another kind of track is grey. `mangle.saveSet` keeps the chain you have.

## 33. The controls

The toolkit has one control for each job.

| Control | Name in code | How it works |
| --- | --- | --- |
| Number | `K.field` | drag up or down. A click types a value. The arrows step, and repeat while held. Shift is slower |
| Bar | `K.bar` | press where you want the value. Shift is finer. The wheel moves it |
| Meter | `K.meter` | green, then amber, then red |
| Choices | `K.seg`, `K.tabs` | a row of buttons with one lit |
| Badge | `K.badge` | L means a lane moves this value. M means a route does |
| Text | `K.textBox` | [section 26](#26-text-fields) |

A control whose command cannot run is drawn flat and grey, and cannot be pressed. Resting on it says why. The control asks the command itself, so the two always agree.

The pages use bars and not knobs. Knobs are drawn where the screen is a picture of an instrument: the RACK view of DESIGN, and the small studios. The Studio has its own controls.

Tests: `tests/ui/widgets.js` checks every page in both modes.

## 38. DRIVER and the cube on the screen

**DRIVER** edits the tables of the music driver, which is [section 24](song.md#24-the-music-driver) in [the song](song.md). Each of the four tables is drawn as what it does: ARP as steps of pitch, WAVE as the waves, PULSE as the width, FILTER as a curve. While a note plays, the row in use is lit.

Each table says what it drives. ARP moves the whole note and FILTER the filter. WAVE can drive OSC and PD operators, and PULSE only OSC. You choose which operators. On SOUND, an operator that a table reaches is marked DRIVEN. AUDITION holds a note while you edit. STARTS lists ready-made tables.

The engine reports the row and the tick of each table in its status, as `drvRow`. Tests: `tests/s88driver.cpp`.

**CUBE** shows a wavetable's frames in a strip, as a waterfall, as a solid cube you can turn, or as a flat GRID, one layer at a time. Its axes are named by what changes along them, such as BRIGHTER or HOLLOW. A cube that came with the machine has names in `ui/tables.json`. For any other, the screen works the names out from the waves. The cube is [section 46](singing-and-samples.md#46-resample-to-cube) in [singing and samples](singing-and-samples.md).

## 48. The core and the surfaces

The screen's code is in packages, one folder each. A package may use only the ones it names. `ui/os/packages.json` is the list, and `node tools/os_packages.mjs --check` holds the code to it. [The guide](../../ui/os/README.md) explains each package.

| Layer | Packages |
| --- | --- |
| Chips | the sound engine and the video chip |
| Host | what the core asks of the screen it is in: say something, ask, pick a file |
| Core | `music`, `doc`, `core`, `app`: the song, the commands, and each page's logic. They draw nothing |
| Toolkit | the graphics and controls of the full machine |
| Surfaces | `hires`, `lores` and `shell` |

A new screen needs only the core and a host. `S88Host.use(...)` gives the core its host. Then:

| Call | What it does |
| --- | --- |
| `C.all()` | lists every command |
| `C.describe(id, args)` | says what kind of control a command needs, its value, its range, and whether it can run |
| `C.act(id, args, value)` | runs it, as one undo step |

The Studio uses the same `doc` package, and SPL, with controls of its own. Test: `tests/core.test.mjs`.
