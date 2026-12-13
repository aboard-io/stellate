# emuvst

A synth plugin (VST3, AU, standalone) that is a Commodore 64. It boots an
emulated C64 inside your DAW, runs real C64 synth software on it, and feeds
your track's MIDI into the C64 through an emulated MIDI cartridge. The sound
comes from the emulated SID chip, and the plugin window shows the C64's screen.

![emuvst running Cynthcart and SID303](../../screens.png)

## What it's built from

| Part | Project | License |
|---|---|---|
| Plugin | [JUCE](https://juce.com) 9 | AGPLv3 or commercial |
| C64 (6510, CIAs, VIC-II) | [floooh/chips](https://github.com/floooh/chips) `c64.h` | zlib |
| Two SID chips | [reSID](https://github.com/libsidplayfp/resid) | GPLv2+ |
| MIDI cartridge | `src/Machine.cpp`: a 6850 ACIA wired like a Datel/Siel/JMS cartridge | MIT |

The C64 software, downloaded when you build:

| App | What it is | License |
|---|---|---|
| [Cynthcart](https://github.com/PaulSlocum/cynthcart) by Paul Slocum | Live-performance synth: arpeggiator, portamento, 30 presets | personal use only |
| [SID303](https://github.com/grue74/sidsynth) by Jarkko Lehti | TB-303-style acid bass with step sequencer | GPLv3 |
| [SID101](https://github.com/grue74/sidsynth) by Jarkko Lehti | SH-101-style lead synth with sync, sub and arpeggiator | GPLv3 |

**Load PRG...** runs any other C64 program. MIDI only reaches it if it reads a
Datel/Siel/JMS MIDI cartridge.

## Build

You need CMake 3.22+, a C++17 compiler and git. On Linux, also install JUCE's
dependencies:

```sh
sudo apt install libasound2-dev libx11-dev libxrandr-dev libxinerama-dev \
  libxcursor-dev libxi-dev libxcomposite-dev libfreetype-dev libfontconfig1-dev libgl-dev
```

```sh
cmake -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build --target EmuVST_VST3 EmuVST_Standalone
cmake --build build --target smoketest && ctest --test-dir build
```

Configuring downloads JUCE, chips and reSID, plus the C64 ROMs and the apps.
Everything is pinned to a release tag or commit, and the ROMs and apps are
also checked by SHA-256. The plugin ends up in
`build/EmuVST_artefacts/Release/`. `smoketest` boots each app with no window,
plays notes into it, and checks that sound comes out.

This has been built and tested on Linux only. JUCE also targets macOS and
Windows, but those builds haven't been tried.

## Play

- Put it on an instrument track and play. All three apps listen on every MIDI
  channel.
- Click the C64 keyboard under the screen to type on the C64. Holding the
  mouse down on a key holds the key, so Cynthcart's piano rows (QWERTY and
  the numbers) work too. SHIFT, C= and CTRL stay down until you click the next
  key: C= then F3 is C=+F3. SHIFT LOCK stays down until you click it again.
  The CRSR keys work like a real C64's (down and right), except that clicking
  the top or left half goes up or left, which on a C64 takes SHIFT. For an
  easier way, the arrow keys right of the space bar (which a real C64 doesn't
  have) each go their own way. The key
  legends and graphics come from the C64's own KERNAL and character ROMs.
- Drag the bottom-right corner to resize the window.
- Or click the screen and use your computer keyboard, if your host passes keys
  to plugins: letters, digits, F1–F8, the cursor keys, Return, Home, Backspace
  (DEL) and Esc (RUN/STOP).
- In Cynthcart, press RETURN for a page of its key commands. In SID303 and
  SID101, F1/F2 or the cursor keys pick a parameter, F3/F4 change its value
  and C= with F3/F4 changes the preset.
- The menu at the top right picks the SID chip: the 6581 (original C64) or the
  8580 (later C64C). The SidSynth apps are tuned for the 8580.
- There's a second SID at $DF00, where a SIDcart II stereo cartridge puts it.
  The first SID plays on the left, the second on the right. Programs that only
  use one SID play in the centre. Cynthcart uses both: by default it doubles
  its voices across them for stereo, and its 6-voice mode gives each SID three.
- The plugin saves the chosen app and SID model with your project, including
  the program itself if you loaded your own PRG.

## How it works

`processBlock` runs the C64 one clock cycle at a time until reSID has produced
enough samples for the block. Each MIDI event goes into the cartridge's
receive queue at its exact sample position, and the cartridge passes the bytes
on at MIDI's real 31250 baud, raising an IRQ for each one. The C64 program
handles the interrupt, reads the byte and plays the SID. Switching apps boots
a fresh C64 off the audio thread and swaps it in, so the old app keeps playing
until the new one is ready. On the test machine the emulator used about 18% of
one CPU core.

Not emulated: MIDI out, and the disk drive, so apps can't save or load files.

## STELLATE 88

STELLATE 88 is a second plugin in this repository: a groovebox from a 1988 that
never happened. `docs/STELLATE88.md` is its spec.

- **Tracks:** 1 to 16, each its own ISD-88 sound chip: 8 voices of 4 operators.
- **Operators:** each can be an oscillator (OSC), an FM sine, a morphing
  wavetable (TABLE), phase distortion (PD), a plucked string (PLUCK), a sample
  (SAMPLE), a formant choir of up to four singers (VOICE), or an 808/909-style
  drum circuit (DRUM). 12 algorithms arrange them.
- **Voice:** glide with 303 slide and accent, a filter (including a 24 dB
  ladder), the DAC's bits and rate, two LFOs and a 6-route mod matrix.
- **DSP-88:** three send effects (tempo-synced echoes, reverbs, modulation,
  TAPE ECHO, SHIMMER), an insert per track (TRANCE GATE, CHOPPER, FILTER, DRIVE,
  CRUSHER, AUTOPAN) and a master STUTTER.
- **Sequencer:** patterns with a piano roll, a drum grid or 303 steps; scenes;
  a song arranger with a chord track.
- **Mangles:** MIDI generators and rewriters per track (EUCLID, ARP,
  PROGRESSION, ACID, THEME, DEVELOP and more). They run on the patterns and on
  incoming MIDI.
- **The Stellate band:** a composer for 516 genres, on the COMPOSE page, browsed
  as a list by family: a new song in one (a seed at a time), or one mixed into
  the song playing, heard from the next bar, with an UNDO right there.
- **The budget:** eight tracks share the ISD-88's 256 operator slots, a 16 MB
  sample ROM and 2 MB of RAM; the EXPANDED card doubles them.
- **Perform:** moves that land in musical time.
- **Files:** songs save as 3.5" floppy-disk PNGs with the song inside.

The engine (`src/stellate88/`) is plain C++17 with no JUCE in it. The plugin
shows the screen (`ui/`, HTML and a canvas) in a web view. In a browser the
same C++ engine runs as WebAssembly in an AudioWorklet (`ui/s88engine.wasm`,
built by `wasm/build.sh`; `ui/web-backend.js`). `ui/bridge.js` documents the
protocol between the screen and the engine.

### Build

```sh
cmake -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build --target STELLATE88_VST3 STELLATE88_AU STELLATE88_Standalone
cmake --build build && ctest --test-dir build      # smoketest, s88test, s88sound, s88mix, s88golden, s88tune, s88wasm, s88bridge
node tests/ui/run.js                               # the screen: every page and control, and the layout lint
QUICK=1 node tests/ui/run.js                       # the same, shorter walks (a merge's check; the full run before a push)
TIMES=1 node tests/ui/run.js                       # ... and the slowest tests listed after
./wasm/build.sh                                    # the browser engine (needs Emscripten; only what changed, CLEAN=1 for all)
zsh tools/check.sh quick                           # what a change can affect: both builds, its tests, the UI (CHANGED_FROM=<rev>)
zsh tools/check.sh full                            # before a release: everything, the fuzzers, the long walks on a new seed
```

For day-to-day work, configure with `-DS88_LTO=OFF` (link-time optimisation off: a plugin's link drops from about 50 s to
a second); with ccache too (below), an engine change rebuilds in seconds. Releases keep LTO on, the default.

With `ccache` installed (`brew install ccache`) CMake uses it, so a fresh worktree's build reuses what another
checkout already compiled.

The plugins end up in `build/STELLATE88_artefacts/Release/`. Copy them to
`~/Library/Audio/Plug-Ins/VST3` or `.../Components` on macOS.

- `ui/` is built into the plugin, so changing the screen means rebuilding.
- `samples.wav` and `tables.wav` are copied into the bundle's Resources folder.
- To run it in a browser, serve `ui/` with any static server
  (`python3 -m http.server -d ui`).
- CPU, on an M1 Ultra, one core:
  - RIVER, the 11-track demo: about 14% in PATTERN mode and 5% in SONG mode;
  - in WebAssembly: about 20%.

### iPhone and iPad

Two ways, both in [docs/IPHONE.md](../../IPHONE.md): the browser version as an installable web app (a manifest, a
service worker for offline use, icons from `tools/make_app_icons.mjs`; `node tools/build_pwa.mjs` makes the folder
to host, `.github/workflows/pages.yml` publishes it to GitHub Pages when started by hand), or the plugin as an iOS
app with an AUv3 inside (`cmake -B build-ios -G Xcode -DCMAKE_SYSTEM_NAME=iOS`; `cmake/ios.cmake`).

### STELLATE 88.app (native, macOS)

The third host, beside the plugin and the browser: the machine of spec 13 as a Mac app. An SDL3 window shows the
VDP-88's 1024 x 640 framebuffer at whole-number scales (nearest-neighbour, letterboxed, retina-correct), the engine
plays on SDL3's audio at 48 kHz, CoreMIDI keyboards play it, and the screen is DMAOS's own JavaScript (`ui/`)
running in QuickJS-ng (MIT) against a small shim (`src/machine/js/host.js`).

```sh
brew install sdl3                                   # QuickJS-ng and stb come by FetchContent
cmake -B build -DCMAKE_BUILD_TYPE=Release           # S88_NATIVE is ON on macOS when SDL3 is found
cmake --build build --target STELLATE88_Native STELLATE88_Native_resources
open "build/STELLATE 88.app"
ctest --test-dir build -R s88native                 # headless: RIVER plays 2 s; every page, keys, undo, floppies
```

- Double-click a floppy PNG (or drop one on the window, or File > Open Floppy) to open its song.
- Songs and presets live in `~/Music/STELLATE 88/` (as the plugin's); localStorage in
  `~/Library/Application Support/STELLATE 88/`.
- Cmd+F (or Cmd+Ctrl+F) toggles fullscreen; Cmd+1/2/3 sizes the window to 1x, 2x, 3x pixels.
- LO-RES (320 x 200, the TV mode and the phone layout, spec 13.6.1): View > LO-RES, or `--lores`; in a browser `index.html?lores=1`.
- Headless: `"build/STELLATE 88.app/Contents/MacOS/STELLATE 88" --headless --script x.s88 --shot out.png [--wav out.wav]`
  runs DMAOS in machine time and dumps the framebuffer; the script language is at the top of `src/machine/main.cpp`
  (`tests/native/*.s88` are examples).
- The fonts are baked to bitmaps (`tools/bake_fonts.sh`, checked in as `src/machine/Fonts88Data.inc`); the icon is
  `tools/make_icon.py`. `-DS88_NATIVE=OFF` leaves the app out.

### Use it in Ableton Live

- **Transport:** put STELLATE 88 on a MIDI track. Its sequencer follows Live's
  tempo and transport.
  - SONG mode follows Live's bar position.
  - PATTERN mode lines patterns up with Live's bars.
  - When Live is stopped, PLAY on the screen runs it on its own.
  - Turn off SYNC TO HOST if you don't want it to follow Live.
- **MIDI channels:** each track listens on its own channel, track 1 on channel
  1 and so on. With FOLLOW on (the default), notes on a channel no track
  listens on go to the track selected on the screen. So the MIDI track
  STELLATE 88 sits on plays whichever part you're editing.
- **Other MIDI tracks:** to play a part from another MIDI track, set that
  track's "MIDI To" to the STELLATE 88 track and pick the part's channel.
- **Mangles on MIDI:** notes from Live go through the track's mangles, so an
  ARP on a part arpeggiates the chord you hold.
- **MIDI messages:** note on and off, velocity, pitch bend, CC 1 (mod wheel),
  CC 5 (glide time), CC 64 (sustain), CC 65 (glide on/off) and CC 120/123. On a
  drum track C1 plays the first pad.
- **Recording:** if the sequencer is recording (REC), the notes you play are
  written into the pattern.
- **Separate outputs:** each track slot has a dry stereo output. Create audio
  tracks, set "Audio From" to the STELLATE 88 track, and pick "Track 1" to
  "Track 16".
- **Automation:** 185 parameters, by slot: LEVEL, PAN, CUTOFF, RES, DRIVE, ENV,
  DECAY, AGE and SEND A–C for each of 16 slots, plus MASTER, the three returns,
  STUTTER and STUTTER LEN (STUTTER holds the REMIX), REMIX MODE, REMIX LEN and
  REMIX MIX.
- **Latency:** the master's true-peak limiter looks 1 ms ahead; the plugin
  reports it (63 samples at 48 kHz), so Live lines everything up.
- **Saving:** Live saves the song, the settings and your own samples with the
  set. Songs you save on the FILES page go to `~/Music/STELLATE 88/Songs/` as
  floppy PNGs; presets go to `~/Music/STELLATE 88/Presets/`.

### Golden renders

`tests/s88golden.cpp` renders every preset (a short phrase) and every song in
`ui/songs/` (8 bars), quantises the output to 16 bits and hashes it, against
`tests/golden/presets.txt` and `songs.txt`. It fails on any change to the sound,
and names what changed.

- **Update the golden files** when a change to the sound is meant: a DSP change,
  a retuned preset, a regenerated song, a new default. Run
  `S88_UPDATE_GOLDEN=1 build/s88golden`, listen to what it names, and commit
  `tests/golden/` in the same commit as the change, saying why the sound moved.
- **Don't update them** to make a refactor pass. A refactor that changes a hash
  changed the sound.
- After a merge that touches the engine, presets or songs, regenerate them once
  on the merged tree. Any two branches that change the sound will both change
  them.
- The hashes depend on the platform's floating point. Make and check them on
  the same kind of machine (the team's are Apple silicon, clang, Release).

### Pitch

`build/s88pitch` (`tools/pitch_check.cpp`, the tracker in `tests/Pitch.h`)
measures pitch through the engine:

- `build/s88pitch patches` every factory patch: a held note's offset, its
  wobble (a vibrato's depth, cents each way) and drift, and how long a legato
  and a detached second note take to arrive (glide).
- `build/s88pitch notes "GRAND PIANO"` one patch's tuning across the keyboard.
- `build/s88pitch voice [slop]` the VOICE operator (the formant choir): held and
  legato notes C2-C5, 1, 2 and 4 singers, three vowels: the offset from the
  note, the settling time, the drift.
- `build/s88pitch fx ui/songs/choir.json 0 [send]` a song's effects on a sine on
  track 0's sends: the held note and the tail's pitch.
- `build/s88pitch zones [ui] [GROUP]` every pitched zone of the sample library at its root (one group with its frames):
  cents from the note (`tools/tune_library.py` writes each zone's `tune`).
- `build/s88reverb [type] [ideal] [centroid]` the DSP-88 reverbs: a held sine's tail
  pitch C2-C5 (and an ideal reverb's of the same RT60 beside it), RT60 per octave
  band, warble while held, CPU.
- `build/s88pitch song ui/songs/river.json 90` each pitched track: how much of
  it sits more than 20 cents off a note, the wobble of its held notes, how long
  its notes take to arrive, and its tone (spectral centroid, the share in 2-5
  kHz). `node tools/band_song.js TAQSIM 1 /tmp/taqsim.json` writes a band build
  to measure.

`s88tune` (a test) holds the line: every factory vibrato is 4-8 Hz and at most
30 cents each way; detached notes and a chord's notes never glide; legato notes
glide only when the patch asks, for the time it asks; a demo song's track with
no glide and no slides never glides. A factory vibrato was chosen in Hz and cents:
the LFO's rate is 0.02 Hz x 2^(rate/127 x 12) and a PITCH route moves 24
semitones at 100.

### SMART MIX

`smartMix(opts)` (src/stellate88/SmartMix.h, ui/bridge.js) balances a song from
its model alone: no audio is rendered. It is calibrated against the engine
offline: `node tools/smartcal_corpus.js DIR` makes a corpus (band builds, the
demo songs, MORE LIKE moves, songs with LEVEL and VELOCITY lanes), `build/s88smartcal DIR` measures it against the estimate (by
kind of sound, density, insert, role; the renders are kept in DIR), and
`--write` fits `src/stellate88/SmartMixFit.h` and each factory sound's trim in
`SmartMixPresets.h`. Run it after a change to the voice, the presets or the
inserts. `s88smartmix` tests it.

### Levels

`build/s88level` (`tools/level_presets.cpp`) measures through the engine
itself:

- **Presets:** `build/s88level presets ui --write` levels every patch (C3,
  velocity 100) and kit (its eight pads) to -20 LUFS (loudest 400 ms). The trim
  goes into each preset's `level` field and its `patch.gain`, which the MXA-88
  applies per track. It is recorded in `tools/levels.json`, which
  `tools/presets.js` applies.
- **Songs:** `build/s88level songs ui --write` balances each demo song's tracks
  against their roles (drums 0, voice -1, bass -2, lead -2.5, keys -4.5, pad
  -5.5, other -7 LU). Tracks within 1.5 LU are left alone. It then sets
  `song.mix.gain` so the song plays at -14 LUFS, unless the master's limiter would
  then take more than 3 dB off its peaks 1% of the time (it holds the trim there
  and says so). `build/s88voicegain [ui] [song file.json] [thd]` measures the
  voices' gain staging and the master's tape and limiter. The trims go into
  `tools/levels.json`, which `tools/make_songs.js` applies.
- **The order:** after regenerating songs, run `s88level songs --write`, then
  `node tools/make_songs.js`, two or three times until it reports nothing
  outside.

### Samples, wavetables, presets, songs and the band

The sample library (`ui/samples.json` + `ui/samples.wav`: 16-bit mono, 32 or
44.1 kHz per sample, about 28 MB, 299 instruments in 644 zones with their loop
points) is built by `tools/make_library.py` from three permissive sources only:

- [FluidR3 GM](https://packages.debian.org/source/sid/fluid-soundfont) by Frank Wen, MIT
  (its melodic keymaps and its eight drum kits as one-shots);
- [FreePats](https://freepats.zenvoid.org/), CC0 (the FSBS electric guitars, the
  tenor saxophone, Upright Piano KW);
- the [Versilian Community Sample Library](https://github.com/sgossner/VCSL) (VCSL), CC0.

`ui/CREDITS.txt` lists every source, its licence and the FluidR3 licence text.
The wavetable ROM (`ui/tables.json` + `ui/tables.wav`, 50 sets of up to 8
frames: the saw and square sets, PWM, sync, additive, vowels and formants,
FM-made, late-80s digital sets, noise, and single cycles taken from the
samples) is made by `tools/make_tables.py`.

The factory presets (`ui/presets/`: patches, kits, send effects, inserts,
chains, mangle chains and grooves) are SPL, `ui/spl/presets/KIND/*.spl`, made
into the JSON by `node tools/presets.js` (`--check` holds the files to them); the
songs (`ui/songs/`, listed in `index.json`: RIVER finished, ACID JAM, TRANCE
GATE, CHOIR, EUCLID, songs the band built, and the INIT template) by
`tools/make_songs.js`. `node tools/check_content.js` checks all of it against
the spec and the library.

The Stellate band (`ui/stellate.js`, section 8 of `docs/STELLATE88.md`) is a
port of the composer in Stellate's lilguys firmware: pick one of the 516 genres
in `ui/genres.json` (made by `tools/make_genres.py` from Stellate's genre data)
and it writes the whole song: the form, the chord track, a pattern per section
per member, the scenes and the sounds. `moreLike` pushes a song toward a genre
(COMPOSE's MIX IN); `addMember` writes one member from any genre into a song (MORE
LIKE uses it for a member a song lacks). `node tools/test_band.js`
builds every genre at three seeds and checks each note is in key and off
clashes; `tools/band-spread.txt` shows what it wrote for a spread of genres.

The screen's fonts (`ui/fonts/`) are Departure Mono, Silkscreen and Pixelify
Sans, all under the SIL Open Font License 1.1 (their licences are beside them).

## Licensing

This repository's code is MIT-licensed. A built EmuVST also contains JUCE
(AGPLv3 unless you have a JUCE license) and reSID (GPLv2+), so the binary as
a whole is covered by AGPLv3. A built STELLATE 88 contains JUCE but not reSID; its
samples are CC0 (VCSL, FreePats) and MIT (FluidR3 GM), and its font is under the SIL Open Font License.
STELLATE 88.app contains no JUCE: SDL3 (zlib), QuickJS-ng (MIT) and stb (MIT / public domain).

A built EmuVST also embeds the Commodore 64 ROMs (still under copyright) and
Cynthcart (licensed for personal use only). That's why the build downloads
them rather than this repository shipping them. Keep your builds to yourself
unless you swap those out.
