# STELLATE 88: the specification

This is what the STELLATE 88 is and how it behaves today. The code is the authority. If this text and the code disagree, the code is right and the text is a mistake.

Comments in the code cite this specification by section number, such as "docs/STELLATE88.md 43.8". Find the number in the [contents](#contents) and follow the link. The numbers do not run in order and never change. A few were given out twice, and the contents say so.

To learn to use the machine, read the [guides you can play](../ui/docs/first-song.md) instead. To find your way around the repository, read [ARCHITECTURE.md](ARCHITECTURE.md).

## 0. What it is

The STELLATE 88 is a music workstation that runs in a browser, as a plugin, or as an app. It makes sound, writes songs with you, sings, and draws pictures in time with the music.

| Part | Name | What it does |
| --- | --- | --- |
| Sound chip | ISD-88 | plays the voices. A voice has up to four operators and a filter |
| Effects chip | DSP-88 | runs the inserts on each track and three shared effects |
| Desk | MXA-88 | mixes the tracks and masters the result |
| Video chip | VSE-88 | draws pictures, words and wipes |
| Composer | the Stellate band | turns a genre into a song |
| Language | SPL | what songs, effects and screens are written in |
| Screen software | DMAOS | the full machine's own system |

### The story

The machine has a history that never happened. The manual, the start-up screen and some of the songs are written as if it had. The working labels and tips on the screen are not.

Stellate Computer Music Ltd. sold about four hundred of the MULTI86 in 1986. The STELLATE 88 followed in 1988. The reviews were good, it cost as much as a small car, and hardly anyone bought one. In 1989 the company put a video card in it, the VSE-88, and tried to sell it for karaoke. The bars bought laser disc players. Cable stations found the last boxes in a warehouse and ran their channels on them at night. The company closed in 1991.

## How the parts fit

There is one sound engine, one kind of song, and two screens.

```
  The Studio                      The full machine
  ui/index.html                   ui/machine.html
  drawn by SPL scripts            drawn on a canvas by ui/os
          \                        /
           the song: ui/os/doc, with undo
           the language: ui/os/core/spl.js
           the composer: ui/stellate.js
                      |
           the bridge: ui/bridge.js
                      |
   the engine in WebAssembly, or in the plugin or app
           src/stellate88        src/vse88
```

| Part | Where | What it does |
| --- | --- | --- |
| Engine | `src/stellate88` | all the sound. C++, with no screen. [Section 7](machine/screens.md#7-the-engine-and-its-two-hosts) lists what it runs inside |
| Video engine | `src/vse88` | all the pictures. C++. [Section 43](machine/video.md#43-the-vse-88-the-video-chip) |
| Browser build | `wasm/build.sh`, `wasm/build_vse88.sh` | make `ui/s88engine.wasm` and `ui/vse88.wasm`, which are kept in the repository |
| Bridge | `ui/bridge.js` | `window.S88`: the song, the transport, and one function that sends commands to the engine. The same in every host |
| Browser host | `ui/web-backend.js`, `ui/worklet.js` | run the engine on the browser's audio thread, and keep songs in its database |
| Model | `ui/model.js` | the tables both screens share, and the defaults of a new song |
| Song | `ui/os/doc` | the schema, the edits and undo |

### The Studio

The Studio is the page that opens at `ui/index.html`. It is an arranger with its tools around it: a timeline in the middle, a score and a library at the sides, and a note editor, a desk and sound editors that open over it.

SPL scripts draw it. `ui/spl/libraries/ui-home.spl` has the function `render_home()`, which returns the page as a tree of plain data. `ui/spl-ui.js` runs it, at most once a frame, and turns the tree into page elements. The other files named `ui-` in that folder draw the rest.

A button carries an action, such as `{do: "mix_track_level", track: 2}`. `dispatchAction` in `ui/spl-ui.js` answers it. Any change to the song goes through `Doc.dispatch`, so it can be undone.

### The full machine

The full machine is the older screen: a drawn 1988 workstation with pages for each job, and a second set of pages for a phone. It runs from `ui/machine.html`, in the plugin, and in the native app. Its code is `ui/os`, divided into packages ([section 48](machine/screens.md#48-the-core-and-the-surfaces)). Sections [6](machine/screens.md#6-the-screen), [13](machine/screens.md#13-the-native-machine) and [32](machine/screens.md#32-the-pages-of-the-full-machine) describe it.

The Studio borrows it in two ways:

| File | What it does |
| --- | --- |
| `ui/machine-frame.js` | shows a room, a loop studio, a course, a tutorial or a picture in a frame inside the Studio. The frame has a song of its own. KEEP AS MY SONG brings that song into the Studio |
| `ui/song-runner.js` | runs a song's script. A script that only puts a finished song runs in the page. One that uses the machine's commands runs in a hidden copy of the full machine, and the song it makes comes back |

### Songs are scripts

A song is an SPL script. The ones that come with the machine are in `ui/spl/songs`, and printed scores are in `ui/spl/scores`. `ui/os/doc/song-spl.js` turns a song into a script and back. When you edit a song's script in the Studio, your version stays in the browser until you put the original back.

This script makes a one-bar song:

```spl
use "songs"
song.init
song.bpm value=112
drums(0, "DRUMS", "CLUB", 74, [0, 0, 10])
beat("FLOOR", {
  K: "x...x...x...x...",
  H: "..x...x...x...x."
}, 100, 70, 118, 0)
```

Inside, the engine reads the song as JSON, and a saved floppy holds JSON too ([section 6](machine/screens.md#6-the-screen)). You never have to write it.

### What SPL is used for

SPL is the machine's own language ([section 53](machine/spl.md#53-the-language)). A script can make a song, a genre, a sound, an effect, a change to notes, a video scene, a tool with controls, a lesson, or a page of the Studio. An effect written in SPL is compiled to microcode, which the engine runs on every sample ([section 74](machine/microcode.md#74-the-effect-block)).

### How it is tested

| Kind | Where | Run with |
| --- | --- | --- |
| Engine | `tests/s88*.cpp` | `ctest`, after a CMake build |
| Units | `tests/*.test.mjs` | `node tests/NAME.test.mjs` |
| The full machine's screens | `tests/ui` | `node tools/test.mjs "/^design:/"`, with a pattern for the tests you want |
| The Studio, in a real browser | `tests/browser` | `node tests/browser/run.mjs studio` |
| This specification | `tests/spec-sections.test.mjs` | checks that every section the code cites is here, and that every link works |

## Contents

Sections with a number of their own are listed in order. Each links to the page it is on.

| Page | What is on it |
| --- | --- |
| [The song](machine/song.md) | tracks, patterns, mangles, scenes, chords, modulation, tuning, memory |
| [Voices and sound](machine/voices.md) | operators, filters and instruments |
| [Singing and samples](machine/singing-and-samples.md) | the singers, samples, wave cubes, kits |
| [Effects and the mix](machine/mix.md) | inserts, send effects, the desk, the master |
| [Microcode](machine/microcode.md) | the programs that effects and mangles are made of |
| [Video](machine/video.md) | the VSE-88, karaoke, Paint and Motion |
| [The band and its genres](machine/composer.md) | the composer, casting, presets, the library |
| [Recording, MIDI and the looper](machine/recording.md) | sound and signals in and out |
| [Export](machine/export.md) | the song as sound files, stems and MIDI |
| [SPL](machine/spl.md) | the language, the console, courses |
| [The screens and the hosts](machine/screens.md) | the full machine's pages, the plugin, the native app |

Some subjects have a document of their own, which goes further than this one:

| Subject | Document |
| --- | --- |
| Piano | [PIANO.md](PIANO.md) |
| Guitar | [GUITAR.md](GUITAR.md) |
| Bowed strings | [BOWED-STRINGS.md](BOWED-STRINGS.md) |
| Wind | [WIND.md](WIND.md) |
| The voice | [VOICE.md](VOICE.md), [VOICE-POP.md](VOICE-POP.md) |
| Wave cubes | [CUBE.md](CUBE.md) |
| Instruments | [INSTRUMENT.md](INSTRUMENT.md) |
| Genres | [GENRES.md](GENRES.md) |
| Pictures | [PICTURES.md](PICTURES.md) |
| Loss Studio | [SCENES-AND-LOSS.md](SCENES-AND-LOSS.md) |

### By number

<!-- the table below: node tests/spec-sections.test.mjs --write -->
<!-- sections -->

| No. | Section | Parts |
| --- | --- | --- |
| 0 | [What it is](#0-what-it-is) |  |
| 1 | [The song](machine/song.md#1-the-song) |  |
| 2 | [The formant choir](machine/singing-and-samples.md#2-the-formant-choir) |  |
| 3 | [The DSP-88: three send effects](machine/mix.md#3-the-dsp-88-three-send-effects) | [3.1](machine/mix.md#31-the-chain-width-and-the-dsp-88s-revisions) |
| 4 | [Mangles](machine/song.md#4-mangles) |  |
| 5 | [Perform](machine/song.md#5-perform) |  |
| 6 | [The screen](machine/screens.md#6-the-screen) |  |
| 7 | [The engine and its two hosts](machine/screens.md#7-the-engine-and-its-two-hosts) |  |
| 8 | [The genres and the composer](machine/composer.md#8-the-genres-and-the-composer) |  |
| 9 | [What comes with the machine](machine/composer.md#9-what-comes-with-the-machine) |  |
| 10 | [The song as a document](machine/screens.md#10-the-song-as-a-document) |  |
| 11 | [Scenes and sections](machine/song.md#11-scenes-and-sections) |  |
| 12 | [The voice engine](machine/voices.md#12-the-voice-engine) |  |
| 13 | [The native machine](machine/screens.md#13-the-native-machine) | [13.1](machine/screens.md#131-the-parts) [13.2](machine/screens.md#132-what-the-parts-say-to-each-other) [13.3](machine/screens.md#133-how-far-it-goes) [13.4](machine/screens.md#134-running-it-without-a-window) [13.5](machine/screens.md#135-layout-ideas) [13.6](machine/screens.md#136-lo-res-the-small-screen) [13.6.1](machine/screens.md#1361-layout) [13.6.2](machine/screens.md#1362-sizes) [13.6.2](machine/screens.md#1362-words) [13.7](machine/screens.md#137-keeping-two-screens) [13.8](machine/screens.md#138-the-start-up-screen) [13.9](machine/screens.md#139-wide-pages) |
| 14 | [The strip's EQ and the PERFORM view](machine/mix.md#14-the-strips-eq-and-the-perform-view) | [14.1](machine/mix.md#141-the-strip-eq) [14.2](machine/mix.md#142-controls-are-bars) [14.3](machine/mix.md#143-perform-is-a-view-of-arrange) [14.4](machine/mix.md#144-river-plays-a-cube) |
| 15 | [Everything modulatable](machine/song.md#15-everything-modulatable) | [15.1](machine/song.md#151-the-destinations) [15.2](machine/song.md#152-routes) [15.3](machine/song.md#153-on-the-screen-and-in-a-pattern) |
| 16 | [How the band produces a song](machine/composer.md#16-how-the-band-produces-a-song) | [16.1](machine/composer.md#161-the-genres-mix-profile) |
| 17 (used twice) | [SMART MIX](machine/mix.md#17-smart-mix) | [17.3](machine/mix.md#173-smart-mixs-eq-and-dynamics) |
| 17 (used twice) | [Dynamics: the compressor and transient inserts](machine/mix.md#17-dynamics-the-compressor-and-transient-inserts) |  |
| 18 | [Move a song toward another genre](machine/composer.md#18-move-a-song-toward-another-genre) |  |
| 19 | [SUBs](machine/song.md#19-subs) |  |
| 20 | [The converter](machine/mix.md#20-the-converter) | [20.1](machine/mix.md#201-the-circuit) [20.2](machine/mix.md#202-smart-mix-and-the-converter) [20.3](machine/mix.md#203-room) |
| 21 | [The singing voice](machine/singing-and-samples.md#21-the-singing-voice) | [21.1](machine/singing-and-samples.md#211-the-choirs-controls) [21.2](machine/singing-and-samples.md#212-the-source-and-the-singing-physics) [21.3](machine/singing-and-samples.md#213-the-tracts) [21.4](machine/singing-and-samples.md#214-the-choir-director) [21.5](machine/singing-and-samples.md#215-the-phoneme-stream) [21.6](machine/singing-and-samples.md#216-songs-without-the-later-fields) [21.7](machine/singing-and-samples.md#217-the-choir-tuned-the-characters) [21.8](machine/singing-and-samples.md#218-the-throat-the-tract-drawn-as-it-sings) [21.9](machine/singing-and-samples.md#219-style-the-voices-headroom-the-words-noise-and-air) |
| 22 | [The budget](machine/song.md#22-the-budget) | [22.1](machine/song.md#221-eight-tracks) [22.2](machine/song.md#222-the-voice-pool) [22.3](machine/song.md#223-rom-and-ram) [22.4](machine/song.md#224-the-band-knows-the-budget) [22.5](machine/song.md#225-where-it-is-shown) [22.6](machine/song.md#226-the-demo-songs) [22.7](machine/song.md#227-tests) [22.8](machine/song.md#228-the-effects-budget) [22.9](machine/song.md#229-the-cpu-meter) [22.10](machine/song.md#2210-what-a-voice-costs) |
| 23 | [Pad mute and solo](machine/song.md#23-pad-mute-and-solo) |  |
| 24 | [The music driver](machine/song.md#24-the-music-driver) |  |
| 25 | [Measuring the genres](machine/composer.md#25-measuring-the-genres) |  |
| 26 | [Text fields](machine/screens.md#26-text-fields) |  |
| 27 | [Casting: who plays and who sings](machine/composer.md#27-casting-who-plays-and-who-sings) | [27.1](machine/composer.md#271-the-rules) [27.2](machine/composer.md#272-what-the-cast-changes) [27.3](machine/composer.md#273-the-rule-check) [27.4](machine/composer.md#274-listening-to-a-cast) [27.5](machine/composer.md#275-tests) [27.6](machine/composer.md#276-the-tag-and-the-production-style) [27.7](machine/composer.md#277-the-genres-own-choice-wins) |
| 28 | [How a style shapes the song](machine/composer.md#28-how-a-style-shapes-the-song) | [28.1](machine/composer.md#281-themes-and-colour) [28.2](machine/composer.md#282-chord-changes) [28.3](machine/composer.md#283-the-drummer-and-the-form) [28.4](machine/composer.md#284-what-the-song-uses) [28.5](machine/composer.md#285-swing) [28.6](machine/composer.md#286-words) [28.7](machine/composer.md#287-the-develop-mangle) [28.8](machine/composer.md#288-members-length-and-lyric-on-the-screen) [28.9](machine/composer.md#289-the-blues) [28.10](machine/composer.md#2810-the-idiom-check) |
| 29 | [Dropping files on the machine](machine/screens.md#29-dropping-files-on-the-machine) |  |
| 30 | [MANGLE tabs: an operator with its own notes](machine/voices.md#30-mangle-tabs-an-operator-with-its-own-notes) |  |
| 31 | [Oscillators, modulation and samples](machine/voices.md#31-oscillators-modulation-and-samples) | [31.1](machine/voices.md#311-fixed-and-ratio) [31.2](machine/voices.md#312-the-oscs-waves) [31.3](machine/voices.md#313-noise) [31.4](machine/voices.md#314-other-kinds-of-oscillator) [31.5](machine/voices.md#315-the-mod-matrix) [31.6](machine/voices.md#316-held-lfo-vibrato) [31.7](machine/voices.md#317-the-lfos) [31.8](machine/voices.md#318-samples-and-track-sounds) [31.9](machine/voices.md#319-tests) |
| 32 | [The pages of the full machine](machine/screens.md#32-the-pages-of-the-full-machine) |  |
| 33 | [The controls](machine/screens.md#33-the-controls) |  |
| 34 | [COMPOSE: a new song, or a genre mixed in](machine/composer.md#34-compose-a-new-song-or-a-genre-mixed-in) |  |
| 35 | [The mixer: strips, groups and sends](machine/mix.md#35-the-mixer-strips-groups-and-sends) |  |
| 36 | [The factory programming](machine/voices.md#36-the-factory-programming) |  |
| 37 | [The inserts](machine/mix.md#37-the-inserts) | [37.1](machine/mix.md#371-the-novelty-effects) |
| 38 | [DRIVER and the cube on the screen](machine/screens.md#38-driver-and-the-cube-on-the-screen) |  |
| 39 | [VINYL](machine/mix.md#39-vinyl) |  |
| 40 | [Tunings](machine/song.md#40-tunings) |  |
| 41 | [ROM cards: instruments as wave cubes](machine/singing-and-samples.md#41-rom-cards-instruments-as-wave-cubes) |  |
| 42 | [Bring your own instrument](machine/singing-and-samples.md#42-bring-your-own-instrument) |  |
| 43 | [The VSE-88: the video chip](machine/video.md#43-the-vse-88-the-video-chip) | [43.1](machine/video.md#431-the-chip) [43.2](machine/video.md#432-a-channel-a-video-voice) [43.3](machine/video.md#433-the-master) [43.4](machine/video.md#434-notes-and-modulation-drive-it) [43.5](machine/video.md#435-what-the-song-stores) [43.6](machine/video.md#436-fixed-choices) [43.7](machine/video.md#437-the-chip-in-the-browser-the-driver-and-vid) [43.8](machine/video.md#438-sources-clips-cues-and-karaoke) [43.9](machine/video.md#439-the-wipe-pattern-generator) [43.10](machine/video.md#4310-type-and-line-art) [43.11](machine/video.md#4311-a-wipes-edge-on-the-screen-laser-the-pitch-bars) [43.12](machine/video.md#4312-the-crawl-and-cable) [43.13](machine/video.md#4313-type-cartridge-1) [43.14](machine/video.md#4314-words-from-a-track-and-keeping-video-off-the-audio-thread) [43.15](machine/video.md#4315-setup-each-sources-settings-and-the-broadcast-playlist) [43.16](machine/video.md#4316-the-film-library-the-rest-of-the-settings-wide) [43.17](machine/video.md#4317-the-vse-88s-interface) [43.18](machine/video.md#4318-paint-the-paint-program-and-the-tvs-graphics) [43.19](machine/video.md#4319-cycling-depth-and-step-in-the-chip) [43.20](machine/video.md#4320-the-chips-pixel-microcode-your-own-source-effect-and-wipe) [43.21](machine/video.md#4321-text-on-a-cue-ads-sing-along) [43.30](machine/video.md#4330-render-karaoke-the-song-as-a-film-file) [43.31](machine/video.md#4331-new-river-the-demo-song) [43.32](machine/video.md#4332-faces-disk-1) [43.33](machine/video.md#4333-motion-scenes-and-an-appearances-own-clock) [43.34](machine/video.md#4334-solid-shaded-solids-on-motions-stage) [43.35](machine/video.md#4335-chip-load-what-a-frame-costs) [43.36](machine/video.md#4336-layer-order-antialias-moving-a-layer) [43.37](machine/video.md#4337-clip-art-disk-1-and-photo-disk-1) [43.38](machine/video.md#4338-one-clock-per-video-clip) |
| 44 | [The AUDIO track and the recorder](machine/recording.md#44-the-audio-track-and-the-recorder) | [44.1](machine/recording.md#441-takes-and-clips) [44.2](machine/recording.md#442-recording) [44.3](machine/recording.md#443-import) [44.4](machine/recording.md#444-memory) [44.5](machine/recording.md#445-the-editor) [44.6](machine/recording.md#446-smart-mix) [44.7](machine/recording.md#447-the-engines-calls) [44.8](machine/recording.md#448-the-audio-page) [44.9](machine/recording.md#449-the-studios-clip-page-and-warping) [44.10](machine/recording.md#4410-what-a-recording-says-of-itself) [44.11](machine/recording.md#4411-takes-round-a-loop-and-comps) [44.12](machine/recording.md#4412-takes-in-floating-point) |
| 45 | [The EXPANDED card and MEMORY](machine/song.md#45-the-expanded-card-and-memory) | [45.1](machine/song.md#451-the-stores) [45.2](machine/song.md#452-the-budget-call) [45.3](machine/song.md#453-the-memory-page) |
| 46 | [RESAMPLE TO CUBE](machine/singing-and-samples.md#46-resample-to-cube) | [46.1](machine/singing-and-samples.md#461-from-a-track) [46.2](machine/singing-and-samples.md#462-from-an-audio-take) [46.3](machine/singing-and-samples.md#463-in-the-song) [46.4](machine/singing-and-samples.md#464-the-screens) |
| 47 | [The singer as a cube](machine/singing-and-samples.md#47-the-singer-as-a-cube) | [47.1](machine/singing-and-samples.md#471-the-sung-vowel-cube) [47.2](machine/singing-and-samples.md#472-how-the-singer-sings-it) [47.3](machine/singing-and-samples.md#473-the-cube-the-singer-in-it) |
| 48 | [The core and the surfaces](machine/screens.md#48-the-core-and-the-surfaces) |  |
| 49 | [The DSP-88's microcode](machine/microcode.md#49-the-dsp-88s-microcode) | [49.1](machine/microcode.md#491-the-racks) [49.2](machine/microcode.md#492-knobs-and-jacks) [49.3](machine/microcode.md#493-the-machines-inserts-as-programs) [49.4](machine/microcode.md#494-a-second-input-the-songs-clock-and-a-bank-of-bands) [49.5](machine/microcode.md#495-the-interpreter) [49.6](machine/microcode.md#496-spectra-and-convolution) [49.7](machine/microcode.md#497-the-cabinet-modules) [49.8](machine/microcode.md#498-the-cabinet-systems) [49.9](machine/microcode.md#499-the-rack-view) [49.10](machine/microcode.md#4910-the-west-200-modules) [49.11](machine/microcode.md#4911-the-west-200-cabinet) [49.12](machine/microcode.md#4912-colours-drift-and-the-frequency-shifter) |
| 50 (used twice) | [The library of themes and drum patterns](machine/composer.md#50-the-library-of-themes-and-drum-patterns) |  |
| 50 (used twice) | [The filter library](machine/voices.md#50-the-filter-library) |  |
| 51 | [The blocks](machine/composer.md#51-the-blocks) |  |
| 52 | [LIVE: a voice design run as the note sounds](machine/microcode.md#52-live-a-voice-design-run-as-the-note-sounds) |  |
| 53 | [The language](machine/spl.md#53-the-language) | [53.1](machine/spl.md#531-how-a-script-is-run) |
| 54 | [What is written in SPL](machine/spl.md#54-what-is-written-in-spl) | [54.1](machine/spl.md#541-opening-a-script-by-name) [54.2](machine/spl.md#542-courses) [54.3](machine/spl.md#543-how-a-course-is-written) [54.4](machine/spl.md#544-the-course-commands) [54.5](machine/spl.md#545-the-counterpoint-checker) [54.6](machine/spl.md#546-the-counterpoint-course) [54.7](machine/spl.md#547-what-is-remembered) [54.8](machine/spl.md#548-more-than-one-tune) [54.9](machine/spl.md#549-the-nearest-mend) [54.10](machine/spl.md#5410-hearing-a-phase) [54.11](machine/spl.md#5411-on-lo-res) [54.20](machine/spl.md#5420-the-other-checkers) [54.21](machine/spl.md#5421-harmony) [54.22](machine/spl.md#5422-bass-lines) [54.23](machine/spl.md#5423-drum-grooves) |
| 55 | [Mangles written in SPL](machine/microcode.md#55-mangles-written-in-spl) |  |
| 56 | [The studios](machine/singing-and-samples.md#56-the-studios) | [56.1](machine/singing-and-samples.md#561-the-studios-on-lo-res) [56.2](machine/singing-and-samples.md#562-the-granular-oscillator-spectras-grains) [56.3](machine/singing-and-samples.md#563-the-cards-keyboards-varispeed-and-grains) [56.4](machine/singing-and-samples.md#564-the-oscillator-banks-squares) [56.5](machine/singing-and-samples.md#565-the-splice-by-hand) |
| 57 | [The kinds of synthesis past DRUM](machine/voices.md#57-the-kinds-of-synthesis-past-drum) | [57.1](machine/voices.md#571-chorus) [57.2](machine/voices.md#572-the-kinds-unison) [57.3](machine/voices.md#573-release-velocity-and-pressure) [57.4](machine/voices.md#574-frames) [57.5](machine/voices.md#575-jet-in-the-bass) [57.6](machine/voices.md#576-what-a-note-costs-in-three-places) [57.7](machine/voices.md#577-editing-release-velocity) [57.8](machine/voices.md#578-resynth-kept-and-edited) [57.9](machine/voices.md#579-the-radar) [57.10](machine/voices.md#5710-built-instruments-made-of-parts) [57.11](machine/voices.md#5711-hold-cross-and-the-particles) |
| 58 | [THE GM CARD](machine/singing-and-samples.md#58-the-gm-card) |  |
| 59 | [Key zones](machine/singing-and-samples.md#59-key-zones) | [59.1](machine/singing-and-samples.md#591-without-a-zone) [59.2](machine/singing-and-samples.md#592-the-zones) [59.3](machine/singing-and-samples.md#593-the-engine) [59.4](machine/singing-and-samples.md#594-the-page-and-the-card) |
| 60 | [MIDI out and the clock](machine/recording.md#60-midi-out-and-the-clock) | [60.1](machine/recording.md#601-a-tracks-notes-out) [60.2](machine/recording.md#602-the-clock-out) [60.3](machine/recording.md#603-where-the-events-go) [60.4](machine/recording.md#604-the-clock-in) [60.5](machine/recording.md#605-the-midi-page) [60.6](machine/recording.md#606-midi-out-from-the-native-machine) |
| 61 | [The looper](machine/recording.md#61-the-looper) | [61.1](machine/recording.md#611-the-loops) [61.2](machine/recording.md#612-the-footswitch) [61.3](machine/recording.md#613-keep) [61.4](machine/recording.md#614-the-page) [61.5](machine/recording.md#615-delay-monitoring-and-saving) |
| 62 | [The vintage sample path](machine/voices.md#62-the-vintage-sample-path) | [62.5](machine/voices.md#625-import-era-and-song-loops) |
| 63 | [CHIP: macros, chip voices and the buzzer](machine/voices.md#63-chip-macros-chip-voices-and-the-buzzer) | [63.1](machine/voices.md#631-the-console-bus) [63.2](machine/voices.md#632-the-noise-on-its-chips-clock) [63.3](machine/voices.md#633-blep) |
| 64 | [MSEG: an envelope drawn as points](machine/voices.md#64-mseg-an-envelope-drawn-as-points) |  |
| 65 | [Paraphonic: many oscillators, one filter](machine/voices.md#65-paraphonic-many-oscillators-one-filter) |  |
| 66 | [BBD](machine/mix.md#66-bbd) |  |
| 67 | [PLACE: a track in the space around you](machine/mix.md#67-place-a-track-in-the-space-around-you) |  |
| 68 | [CHIP 12, LED 12 and the LED filter](machine/mix.md#68-chip-12-led-12-and-the-led-filter) |  |
| 69 | [Delay compensation](machine/mix.md#69-delay-compensation) | [69.1](machine/mix.md#691-what-reports-latency) [69.2](machine/mix.md#692-the-paths) [69.3](machine/mix.md#693-ramped-knobs) [69.4](machine/mix.md#694-latency-on-the-screen) [69.5](machine/mix.md#695-the-rest-of-the-machine) |
| 70 | [FM6 and FM4: the classic FM voices](machine/voices.md#70-fm6-and-fm4-the-classic-fm-voices) | [70.1](machine/voices.md#701-the-kinds) [70.2](machine/voices.md#702-the-files) [70.3](machine/voices.md#703-the-editor) [70.4](machine/voices.md#704-presets) [70.5](machine/voices.md#705-how-close) [70.6](machine/voices.md#706-tests) |
| 71 | [The effects library](machine/mix.md#71-the-effects-library) | [71.1](machine/mix.md#711-granular) [71.2](machine/mix.md#712-amp) |
| 72 | [SAMPLE regions and version 4](machine/microcode.md#72-sample-regions-and-version-4) |  |
| 73 | [Moving knobs 5 to 16, and nodes for the newer instructions](machine/microcode.md#73-moving-knobs-5-to-16-and-nodes-for-the-newer-instructions) |  |
| 74 | [The `effect` block](machine/microcode.md#74-the-effect-block) | [74.1](machine/microcode.md#741-a-part-at-a-higher-rate-oversample) [74.2](machine/microcode.md#742-a-function-owns-its-state) [74.3](machine/microcode.md#743-the-path-drawn) |
| 75 | [Rates, steep filters, the sound field and look-ahead](machine/microcode.md#75-rates-steep-filters-the-sound-field-and-look-ahead) |  |
| 76 | [THE ARCHIVE CARD](machine/singing-and-samples.md#76-the-archive-card) |  |

<!-- /sections -->

The working log this specification replaced is [in the archive](archive/STELLATE88-LOG.md), with the same section numbers.
