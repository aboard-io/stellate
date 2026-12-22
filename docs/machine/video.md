# Video: the video chip

The machine's video chip, the song's video, and the programs that make pictures for it: Paint, Motion, 3D, the wipes, the library and the film renderer. The song format for all of it is in 43.5.

## 43. The video chip

The video chip is the machine's second chip. It is a four-channel video mixer that is played by the song's notes. It has its own clock, its own memory and its own cycle budget, and the sound engine does not link it, so sound never waits for a picture.

Each channel has a source, a place and size, an opacity with an envelope, an effect, a wipe and a blend. The four are mixed with channel 1 on top. Then the master adds trails, a held frame, antialiasing, titles, a crawl, scanlines and a pulse.

| Part | Where |
|---|---|
| the chip, in integer C++ | `src/vse88/` |
| its C API | `src/vse88/VseApi.cpp` |
| its browser build | `wasm/build_vse88.sh` makes `ui/vse88.js` and `ui/vse88.wasm` |
| the interface the screens use | `ui/os/video/vse.js` ([43.17](#4317-the-video-chips-interface)) |
| the song's video, commands, Paint, Motion and 3D, with no drawing | `ui/os/app/` |
| the driver that plays the song into the chip | `ui/os/hires/vid.js` ([43.7](#437-the-chip-in-the-browser-the-driver-and-vid)) |
| the pages | `ui/os/hires/pages/v-vid.js`, `v-paint*.js`, `v-motion.js`, `v-art.js`, and `ui/os/lores/lo-vid.js`, `lo-paint.js`, `lo-motion.js` |
| the song format | `ui/os/doc/schema.js`, `S.vidChannel` and the parts round it |

**Which screen.** VID, with Paint, Motion, 3D and everything else described here as a page, is on the machine (`ui/machine.html`). The Studio (`ui/index.html`) has a video row and stage of its own above the tracks (`ui/video-engine.js`, `ui/spl/libraries/ui-tl-video.spl`). Its scenes are a separate project kept in the browser's storage, not `song.video`. It uses this chip as one of its picture sources.

A command counts channels, bars, slots and frames from 0. The pages count from 1. The pages call a channel a **layer**.

This script puts a plasma on layer 2, a title on layer 1 over it, and two events on the timeline.

```spl
song.bpm value=112
vid.gen ch=1 value=1
vid.preset ch=1 k=1
vid.text ch=0 value="NIGHT TRAIN/PART ONE"
vid.cueAdd bar=2 ch=1 do="WIPE IN" wipe=8
vid.cueBeats k=0 value=2
vid.cueSoft k=0 value=16
vid.cueWords bar=4 ch=0 value="PART TWO"
vid.pulse value=1
vid.aa value=2
```

### 43.1 The chip

| Part | Value |
|---|---|
| picture | 320 x 200, or WIDE at 384 x 216 ([43.16](#4316-the-film-library-the-rest-of-the-settings-wide)) |
| frame rate | 30 a second, or 25 |
| channels | 4, each a frame of 8-bit indexes with a palette of 256 |
| colours | 12-bit RGB, 4 bits a gun: 4,096 |
| mixing | 15-bit RGB. A 4-bit gun becomes 5 bits as `(c4 << 1) \| (c4 >> 3)` |
| video RAM | 512 KB, of which 488,096 bytes are used at 320 x 200 |
| clip memory | 4 MB, apart from the video RAM ([43.8](#438-sources-clips-cues-and-karaoke)) |
| clock | 15.36 MHz: 512,000 cycles a frame at 30, 614,400 at 25 |

The video RAM holds four channel frames (256,000 bytes), the two master frames (128,000), the title layer (68,000), palettes (2,560) and the generators' tables (33,536). WIDE uses 518,816 bytes. It fits by giving up the second master frame, so STUTTER is off there.

Every number in the chip is an integer. The same song gives the same frame on every machine, and a frame's checksum is a test.

**The budget.** Each frame is counted in cycles after it is drawn: what each channel and the master cost a pixel, times the pixels they mixed ([43.35](#4335-chip-load-what-a-frame-costs)). A channel that is muted, not soloed while another is, at opacity 0, or wiped all the way out costs nothing.

When a frame costs more than the budget, the chip lowers the frame rate and keeps every shown frame whole. It holds the last picture while the debt is paid, so the rate falls to 30/2, 30/3 and so on. A frame is drawn for the time it starts, so the picture jumps but never runs slow. Envelopes move every frame period whatever the rate.

| Stage | Cycles a pixel |
|---|---|
| BARS, STARS, NOISE, CUBE, CLIP | 1 |
| GRID, SWOOP, GLOBE, LASER, WORDS | 2 |
| WORDS in AIRBRUSH or NEON | 4 |
| PLASMA, TUNNEL, FLARE | 3 |
| CYCLE | 0 |
| USER | what its program costs ([43.20](#4320-the-chips-pixel-microcode-your-own-source-effect-and-wipe)) |
| ADD, SCREEN, DIFFERENCE, KEY | 1 |
| MULTIPLY | 2 |
| a zoom other than 1 | 1 |
| a wipe while it runs, and with a soft edge or a border | 1, 2 |
| a channel turned in depth | 2, over its whole box, with no zoom charge |
| MIRROR on an appearance ([43.33](#4333-motion-scenes-and-an-appearances-own-clock)) | 1 over the frame |
| SMEAR, STUTTER | 1 each over the picture |
| SCANLINES, ANTIALIAS LOW, ANTIALIAS HIGH | 1/2, 1/2, 1 |
| title lines, pitch bars, crawl | 2 over their 40, 36 and 14 rows |

A hue rotation costs 255 cycles a frame. Colour cycling costs 2 for each palette entry in a live range.

### 43.2 A channel: a video voice

- **Source.** One of 14 built-in pictures or USER, a program of your own ([43.20](#4320-the-chips-pixel-microcode-your-own-source-effect-and-wipe)). The names are `vid.GENS` in `ui/os/app/video.js`, in the chip's order: BARS, PLASMA, CYCLE, TUNNEL, STARS, NOISE, CUBE, WORDS, CLIP, GRID, SWOOP, GLOBE, FLARE, LASER, USER. Each has a `seed` and a `speed` (64 is normal). Paint pictures, films, Motion and 3D scenes all play through CLIP.
- **Opacity.** The fader times the envelope times the LEVEL follower, each 0 to 255.
- **Envelope.** Attack, decay and release are in frame periods, sustain is 0 to 255, and the note's velocity sets the peak. A new note during a release rises from where the level is. With the envelope off the channel stays at its fader.
- **Place.** `x` and `y` move the frame's centre in pixels. `zoom` is in 256ths, about the centre, with no smoothing. Rotation is in 43.19.
- **Blend.** Channel 4 goes over black, then 3, 2 and 1.

| Blend | Each 5-bit gun, a the picture under it and b the channel |
|---|---|
| ADD | a + b, at most 31 |
| MULTIPLY | a x b / 31 |
| SCREEN | 31 - (31 - a)(31 - b) / 31 |
| DIFFERENCE | the distance between a and b |
| KEY | b, except where the channel's index is 0 |

Opacity then moves the result from a toward the blend. STARS, CUBE, WORDS, SWOOP, GLOBE and LASER leave their black out in every blend.

### 43.3 The master

The master works on the mixed picture in this order. Page names are in capitals.

| Effect | Field | What it does |
|---|---|---|
| SMEAR | `trails` 0..255 | the last output, faded, kept wherever it is brighter |
| STUTTER | `echo` 0..60, `echoMix` 0..255 | a picture caught every `echo` frames and mixed back. 0 is off |
| ANTIALIAS | `aa` | smooths edges ([43.36](#4336-layer-order-antialias-moving-a-layer)) |
| title and pitch bars | from the driver | karaoke ([43.8](#438-sources-clips-cues-and-karaoke), [43.11](#4311-a-wipes-edge-on-the-screen-laser-the-pitch-bars)) |
| crawl | from the driver | a line of text along the foot ([43.12](#4312-the-crawl-and-cable)) |
| SCANLINES | `scan` 0..255 | darkens the odd lines |
| PULSE | `pulse`, `depth` 0..64 | a swell of light on the beat ([43.15](#4315-setup-each-sources-settings-and-the-broadcast-playlist)) |

SMEAR and STUTTER keep their frames at 8 bits through a fixed palette, so they are a little coarser than the live mix. STUTTER holds one frame, not a line of them.

The chip also has STROBE, a white flash. It is for the chip's tests. The driver always sends 0.

### 43.4 Notes and modulation drive it

`track.vid` sends a track's notes to a channel, 1 to 4, or 0 for none. `vid.from ch value` sets it, and each channel has one track.

- A note starts the envelope at its velocity. When the last held note ends, the envelope releases.
- The newest held note's pitch is the channel's. Letting it go returns to the one held before, with no new attack. Up to 16 notes are held.
- The pitch stays after the note ends. Before the first note the source uses its own colours and scale.
- The pitch class turns the colours round a wheel of twelve. The octave sets the scale: higher is finer.
- On a track that follows the chords, the pitch moves by the chord's root, measured from the first chord's root, the shorter way round (-5 to 6 semitones).
- STARTS ON (`trig`) SYLLABLES gives a new attack on every sung syllable.
- LEVEL follows the track's meter: the square root of 1.4 times the meter, at most 1.

There is no video track. The picture follows the sound tracks. For a part that only the picture hears, send a silent track.

**Destinations.** The VIDEO group has eight for each channel: VID 1 FADER, VID 1 ZOOM, X, Y, ROT X, ROT Y, ROT Z and SPEED, and the same for 2 to 4. Any track's modulation routes and lanes can use them. The engine adds them up over the tracks and reports 32 numbers in its status, and the driver adds them to the channel. Their ranges are 255, 512, 320, 200, 360, 360, 360 and 128, either way. The code is `F_T_VID` in `src/stellate88/Dests.h`.

### 43.5 What the song stores

A song is an SPL script. When it runs, the picture is in `song.video` and each track's channel is in `track.vid`. The exact schema is `ui/os/doc/schema.js`. A song with no `video` shows the defaults and stores nothing.

| Field | Values |
|---|---|
| `v` | 2: channel 1 is the top |
| `fps` | 30 or 25 |
| `wide` | 0 or 1 |
| `channels` | 4 |
| `generators` | saved scenes made from a source: a name (24 letters), the source's fields, and an optional variation |
| `master` | 43.3, and `screen`: SHARP, SOFT or TV |
| `cues` | the timeline's events, at most 8,000 |
| `clips` | Paint pictures and films ([43.8](#438-sources-clips-cues-and-karaoke), [43.18](#4318-paint-the-paint-program-and-the-tvs-graphics)) |
| `motion` | Motion and 3D scenes ([43.33](#4333-motion-scenes-and-an-appearances-own-clock)) |
| `kara` | `on`, `t` (the singer's track, -1 to 15, -1 finds it), `bars` |

**A channel:**

| Field | Range | Default |
|---|---|---|
| `gen`, `seed`, `speed` | a source, 1..9999, 0..255 | seed 1 to 4, speed 64 |
| `k` | eight settings, 0..255. 0 is the source's own | 0 |
| `text`, `font`, `look` | 49 letters, a face, a look | empty, SANS, CHROME |
| `prog`, `fx`, `wprog` | a design, -1..63 ([43.20](#4320-the-chips-pixel-microcode-your-own-source-effect-and-wipe)) | -1 |
| `fader`, `blend`, `mute`, `solo` | 0..255 | |
| `env` | `on`, `a`, `d`, `s`, `r` | off, 2, 6, 200, 12 |
| `x`, `y`, `zoom` | ±320, ±200, 32..1024 | 0, 0, 256 |
| `rotX`, `rotY`, `rotZ`, `eye` | ±360 degrees, 64..1024 | 0, 0, 0, 256 |
| `clip` | a clip slot or scene address | 0 |
| `loopA`, `loopB`, `ping` | 0..63, 0..64 (0 is the end), 0 or 1 | 0 |
| `trig`, `level` | NOTES or SYLLABLES, 0 or 1 | NOTES, 0 |

The default channels are WORDS keyed at full, PLASMA added at full, CYCLE screened at 0, and BARS added at 0.

**A cue:** `bar` 0..999, `ch` 0..3, `do`, `join`, `generator` or `slot` (the scene it brings, or -1 for the layer's own), `mangle`, `wipe` -2..371, `beats` 1..64, `soft` 0..64, `border` 0..32, `bcol` 0..7, `rev`, `text` (49 letters).

**A variation or mangle** ([43.33](#4333-motion-scenes-and-an-appearances-own-clock)):

| Field | Range | Field | Range |
|---|---|---|---|
| `rate` | 25..400 percent | `alternate`, `flip` | 0 or 1 |
| `offset` | 0..255 sixteenths | `reverse`, `hold`, `mirror` | 0 or 1 |
| `repeat` | 0..256 sixteenths | `crop` | 100..400 percent |
| `stride` | ±256 sixteenths | `cycle` | 0..64 palette steps a beat |
| `bypass` | 0 or 1 | | |

A song saved with channel 4 on top, with no `v`, is turned round as it loads, with its cues and its tracks' sends (`S.vidTop`).

### 43.6 Fixed choices

A channel is one voice, so a chord shows its newest note. Zoom is about the frame's centre. The cycle budget is in 43.1, the held frames in 43.3, and notes in 43.4.

### 43.7 The chip in the browser, the driver and VID

**The module.** The chip is its own WebAssembly module. It loads at start-up, never in the audio worklet. The start-up list shows its channels and video RAM, or NOT IN THIS BUILD. The memory map has it at $C00000.

**The driver** (`vid.step` in `ui/os/hires/vid.js`) pushes the song's video into the chip and ticks it once a frame period of real time, at most four at once. It runs whenever a song that uses the chip plays, whatever page is up. It reads notes from the engine's status, with the pattern each track plays asked of the engine through `render`, so mangles are included. The picture is about a frame late.

**VID** on the machine shows the picture beside one view at a time. `vid.view` takes the view's place in `vid.VIEWS`: CHANNELS (MIX on the page), SETUP, CLIPS, CUES, WIPES, BLOCKS (BROADCAST PLAYLIST), SOURCE (GENERATOR SETTINGS), LIBRARY, PAINT, MOTION, SOLID (3D), TIMELINE (SEQUENCE, the cues drawn across the bars). VID opens on Sequence. The phone screen's views are listed at the end of `ui/os/lores/lo-vid.js`.

How to build a film on Sequence is in [Scenes, teaching tools and Loss Studio](../SCENES-AND-LOSS.md#make-a-film-with-scenes).

### 43.8 Sources, clips, cues and karaoke

**Clips.** A clip is up to 64 frames of 320 x 200 with one palette of 256. A note starts its clip at the first frame. SPEED 64 is one clip frame a frame period. The clip plays to LOOP TO, then loops from LOOP FROM to LOOP TO, or back and forth with PING-PONG.

The song's first eight slots are the **sprite bank**. They share 4 MB, and a frame takes 64,000 bytes, so there is room for 65 frames. The chip has eight more slots that hold the scenes playing at the moment ([43.33](#4333-motion-scenes-and-an-appearances-own-clock)).

IMPORT (`vid.clipImport`) takes a still picture or a film. The picture is cut to fill the frame and its colours are reduced to 256, with index 0 black. TEST CARD (`vid.clipTest`) fills a slot with moving bars.

In the song a clip has `name`, `n` frames, `pal` and its pixels. Pixels are base64 of (count, index) byte pairs: all frames in `data`, or one string for each frame in `fd`. A clip also has `beats` (0 to 16, below), `cycle` ([43.18](#4318-paint-the-paint-program-and-the-tvs-graphics)) and a card: `note`, `title`, `year`, `cat`, `licence`, `url`.

**LOOP in beats** (`paint.beats`). 0 is FREE: the clip follows the video clock. 1 to 16 is how many beats one loop takes. The chip then picks the frame from the song's position, so a seek always lands on the same frame.

**Cues.** A cue acts on one layer at a bar.

| `do` | What happens |
|---|---|
| CUT IN, CUT OUT | the layer comes or goes at once |
| WIPE IN, WIPE OUT | the same, by a wipe over `beats` |
| WORDS | new text for a WORDS layer ([43.21](#4321-text-on-a-cue-ads-sing-along)) |

A layer is in from the start unless its first cue brings it in. While stopped with no ruler position, every layer is in, so you see what you are editing. `wipe` -1 is none and -2 is the layer's own ([43.20](#4320-the-chips-pixel-microcode-your-own-source-effect-and-wipe)).

A cue that brings a layer in can also bring a scene: a saved generator, a painting or a Motion scene. `vid.place` makes one. `vid.join` splices it to the scene before with a dissolve or a two-scene wipe, for at most the beats until the next cue and never more than 64. This example dissolves from one saved scene to another.

```spl
vid.backdrop name="STORM" gen="PLASMA" speed=40 knobs=[2, 90, 60]
vid.backdrop name="RUN" gen="TUNNEL" speed=90 knobs=[60, 3]
vid.place ch=1 bar=0 generator=0
vid.place ch=1 bar=4 generator=1
vid.join k=1 value=1 beats=4
vid.mangle k=1 rate=200 repeat=16 mirror=1
```

**Karaoke** (`vid.kara`, `vid.karaFrom`). Two lines of at most 26 letters lie over the picture. The first is white and turns cyan as far as the singing has come. The second is grey. Up to four dots count in.

### 43.9 The wipe pattern generator

A wipe is a ramp from 0 to 255 over the picture. The new picture shows where the ramp is below the wipe's position. There are 372 wipes in 17 families: CLASSIC, LINEAR, BAR, SHAPE, CLOCK, BLINDS, CHECKER, DISSOLVE, SPIRAL, WAVE, ZIGZAG, MATRIX, RAYS, RAIN, RINGS, ORGANIC and STAIRS. A saved cue holds a wipe's number, so numbers never change.

Each shape is a JSON file in `ui/wipes/`: a graph, its variants and the name of each tile. The number at the start of the file name is its first wipe number. `npm run spl:index` compiles them into `src/vse88/WipeRom.inc`. The tiles are pixel programs of the WIPE kind ([43.20](#4320-the-chips-pixel-microcode-your-own-source-effect-and-wipe)).

A wipe has a SOFT edge (0 to 64 steps), a BORDER (0 to 32 steps, in a colour) and REVERSE. The API names wipes and draws their icons: `vse_wipe_count`, `vse_wipe_families`, `vse_wipe_family`, `vse_wipe_name`, `vse_wipe_family_name`, `vse_wipe_icon`.

### 43.10 Type and line art

The chip's type ROM has SANS, WIDE (capitals only), SERIF and PIXEL. The first three are open-licence faces baked at 64 pixels with 4 bits of coverage (`tools/bake_vse_fonts.sh`, credits in `ui/CREDITS.txt`). The chip scales a letter to any size.

**WORDS** sets its text as big as fits: two lines split at a `/`, 24 letters a line. Common accents become plain letters. The looks are:

- CHROME: letters with depth, a dark outline and a sky-to-ground face.
- AIRBRUSH: a soft glow and a soft shadow.
- NEON: only the edges, white in the middle of a coloured glow.
- SOLID: a flat face and a hard shadow.

**Line art:** GRID is a floor running to a horizon, SWOOP is ribbons, GLOBE is a turning wire globe, FLARE is a lens flare and LASER is a fan of beams. The code is `src/vse88/Type.cpp`.

### 43.11 A wipe's edge on the screen, LASER, the pitch bars

A cue's SOFT, BORDER, BORDER COLOUR and REVERSE are set on WIPES. The colours are WHITE, BLACK, GOLD, RED, CYAN, MAGENTA, GREEN and BLUE.

**Pitch bars** (`vid.karaBars`) draw the singer's notes over the picture, from half a bar back to a bar and a half on, with the present a quarter of the way in. Notes that have passed are gold, the sung one is lit, and the ones coming are blue. The driver sends at most 64 each tick with `vse_pitch_clear` and `vse_pitch_add(start, len, note)`, in sixteenths from now.

### 43.12 The crawl, and CABLE

CABLE, an automatic information channel, is retired. The Broadcast Playlist ([43.15](#4315-setup-each-sources-settings-and-the-broadcast-playlist)) replaced it. Its crawl stays in the chip.

**The crawl** is a band along the bottom 14 lines: one line of the chip's small letters, running right to left, over and over. `vse_crawl` takes the text (at most 255 letters), a speed in sixteenths of a pixel a frame period (0 to 256, normally 32), and the band's and the text's colours. Different text starts from the right edge. The same text carries on from where it is. It is drawn after antialiasing and before the scanlines.

### 43.13 TYPE CARTRIDGE 1

A cartridge of eight more faces for WORDS: NEWS, ROUND, SCRIPT, TECHNO, SLAB, TERMINAL, SPORT and STENCIL. They are the chip's fonts 4 to 11, baked by `tools/bake_vse_cart.sh` into `src/vse88/VseCartData.inc`, and they take all four looks.

`vid.cart` puts the cartridge in or takes it out. That is kept on this machine (`s88.vse.cart`), not in the song, and it is in at first. With it out, its faces are drawn as SANS. The song keeps the name of the face and says once that it wants the cartridge.

### 43.14 WORDS from a track, and keeping video off the audio thread

While the song plays, a WORDS layer shows the first of these it has:

1. the text of its latest WORDS cue
2. its own text
3. the word being sung, with its syllables joined, by the track sent to it, else by the track that is singing, else by the first track with words

While stopped, a WORDS layer with no text shows the first line.

The engine keeps the song's `video` but never reads it. So `ui/bridge.js` sends a video edit as `setValues`, the changed values alone, and dragging a video fader does not make the engine read the song again. For the same reason the ROM cards a song uses are found when the song is loaded (`Studio::noteCardsUsed`), and SMART MIX measures in a second engine in a Web Worker (`ui/compute.js`).

### 43.15 Setup, each source's settings, and the Broadcast Playlist

**CHIP LOAD** under the picture shows the last frame's cost against the budget, and the frame rate that leaves.

**PULSE** lifts the whole picture toward white on the beat: OFF, 1 BAR, 2 BEATS or 1 BEAT. It never lifts more than a quarter (`depth` 64 of 256). It rises over the first fifth of the pulse and falls over the rest. When a pulse would come faster than three times a second, it is spread over twice the beats. An old song's STROBE is read as PULSE.

**FULL SCREEN** is `vid.full`, F on VID. Escape or a click leaves.

**SCREEN** is how the picture is shown, not how it is drawn: SHARP has square pixels, SOFT is smoothed, and TV is smoothed with lines.

**Settings.** Each source has up to eight settings in `k`, 0 being the source's own. `vid.knob ch j value` sets one. `vid.preset` and `vid.random` set them all. The list with every range is `vid.KNOBS` in `ui/os/app/video.js`.

| Source | Settings, from `k[0]` on |
|---|---|
| BARS | COUNT, WIDTH, BOUNCE, ANGLE, MODE (COPPER, TEST CARD, SIDEWAYS), TONE |
| PLASMA | WAVES, SCALE, SWIRL, PALETTE, LAVA |
| TUNNEL | TWIST, TEXTURE, HOLE, SHAPE, PALETTE |
| STARS | COUNT, DEPTH SPEED, WARP, COLOURS, SIZE, JUMP |
| NOISE | GRAIN, COLOUR, ROLL, TRACKING, BLUE |
| CUBE | SHAPE, SPIN A, SPIN B, SIZE, LINE |
| the rest | 43.16 |

TONE is the test card's 1 kHz tone. It sounds only while the song is stopped.

**The Broadcast Playlist** (view BLOCKS; `ui/os/app/blocks.js`, `ui/os/hires/channel.js`) is a repeating show of at most 24 items. An item is a source or a copy of a scene, with words (CARD, CLOCK, WEATHER, NONE or AD), a crawl, music, a length, how often it plays, and how it comes in. How to use it is in [Broadcast Playlist](../SCENES-AND-LOSS.md#broadcast-playlist).

`vid.blocksAir` starts and stops the show. While it is on the air the chip shows the playlist instead of the song's video, edits make no undo steps, and music that cannot be made is passed over. The song you had comes back when it stops. The temperature is made up. The list is kept in the browser (`s88.vse.blocks`), not in a song. An item holds a full copy of its scene, so later edits to the song do not change it.

### 43.16 The film library, the rest of the settings, WIDE

**Films.** LIBRARY's FILMS are loops of 64 frames at 12 a second, 160 x 100, each a PNG in `ui/clips/` listed in `ui/clips/index.json`. Some are cut from public films on archive.org (`tools/make_clips.mjs`, `tools/clips.json`). The rest are the machine's own (`tools/make_factory_clips.mjs`).

`vid.libPick` picks one, `vid.libLen` chooses how many frames to bring (MOST that fits, 8, 16, 32 or 64, taken evenly), and `vid.libPut` puts it in a slot with its card. A card's NAME, NOTE, TITLE, YEAR, CAT. NO. and LICENCE can all be edited. On LIBRARY the edits are kept on this machine (`s88.vse.clipnotes`). On CLIPS they are the song's. The page a film came from is kept in the clip as `url` and is not shown.

| Source | Settings, from `k[0]` on |
|---|---|
| CYCLE | RINGS, SHAPE (RINGS, SPIRAL, DIAMOND, SQUARE, WAVES, PLASMA), PALETTE, DRIFT, BANDS |
| WORDS | MOTION (BOB, STILL, ROLL UP, CRAWL LEFT, ZOOM, SHAKE), SIZE, TYPE, COLOUR, PLACE (MIDDLE, TOP, BOTTOM), ENTRANCE (CUT, POP, SLIDE, DROP, SPIN) |
| CLIP | MIRROR (OFF, SIDES, UPSIDE, FOUR), TINT (OWN, SEPIA, MONO, GREEN, BLUE, AMBER), NEGATIVE, DUST, WEAVE, DIRECTION, SCRATCH, STEP ([43.19](#4319-cycling-depth-and-step-in-the-chip)) |
| GRID | ROWS, COLUMNS, SUN, HORIZON, COLOUR |
| SWOOP | RIBBONS, HEIGHT, WAVES, THICKNESS, COLOUR |
| GLOBE | SIZE, TILT, LINES, GLOW, COLOUR |
| FLARE | RAYS, STREAK, GHOSTS, PATH, COLOUR |
| LASER | BEAMS, SWEEP, SECOND FAN, GLOW, COLOUR |

An ENTRANCE lasts 10 frames. SCRATCH rocks the film for 16 frames on each note. JUMP throws STARS forward on each note and eases off over 24.

**WIDE** (`vid.wide`) is 384 x 216. The chip starts again at that size. Clips stay 320 x 200 and are scaled to fill. Karaoke, pitch bars and the crawl sit at the foot. STUTTER is off ([43.1](#431-the-chip)).

### 43.17 The video chip's interface

`ui/os/video/vse.js` (`window.S88Vse`) is the only file on the machine's screens that knows the chip's module. Its protocol is written at its head. It takes plain values: numbers, strings and byte arrays.

| Group | Calls |
|---|---|
| loading | `load`, `ready`, `state` (OFF, LOADING, ON, NONE), `why`, `use(backend)` |
| running | `start(fps, wide)`, `set(ch, param, v)`, `master(param, v)`, `text`, `title`, `crawl`, `cart`, `disk`, `clip`, `cycle`, `prog`, `scene`, `sceneTime`, `sceneDraw`, `pitch`, `noteOn`, `noteOff`, `allOff`, `tick` |
| reading | `stats`, `opacity`, `note`, `checksum`, `rgba(copy)`, `wipeCount` and the other wipe calls, `type` |

`P` and `MS` hold the parameter numbers. They are the lists `VseParam` and `VseMaster` in `src/vse88/VseApi.cpp`, and the two must agree. `use(backend)` puts another chip behind the same calls, for example a native build of the same C++. A test in `tests/ui/vid.js` checks that no other file under `ui/os` reaches the module, and drives the driver with a stand-in.

### 43.18 PAINT: the paint program and the TV's graphics

PAINT is VID's paint program. It paints the frames of a clip.

| File | What is in it |
|---|---|
| `ui/os/app/paint.js` | the model, tools, panels, commands |
| `ui/os/app/raster.js` | integer drawing on indexed bitmaps (`S88Raster`) |
| `ui/os/app/dve.js` | a brush turned in depth (`S88Dve`) |
| `ui/os/app/paint-shapes.js`, `paint-brush.js`, `paint-text.js`, `paint-move.js`, `paint-palette.js`, `paint-photo.js` | one part each |
| `ui/os/hires/pages/v-paint*.js`, `ui/os/lores/lo-paint.js` | the drawing |

This script paints two frames and puts them on layer 3, looping every four beats.

```spl
paint.slot value=0
paint.brush value=4
paint.tool key="GRADIENT"
paint.opt key="range" value=16
paint.stroke tool="GRADIENT" pts=[[10, 10]] fg=128
paint.stroke tool="SOLIDOVAL" pts=[[160, 90], [200, 90]] fg=9
paint.addFrame
paint.stroke tool="LINE" pts=[[40, 150], [280, 150]] fg=1
paint.beats value=4
paint.air ch=2
```

#### Pictures and frames

A picture is a clip: one frame, or up to 64 for an animation. **Index 0 is the key.** On a KEY layer, what is painted in 0 shows the layers under it.

- The first eight pictures are the sprite slots ([43.8](#438-sources-clips-cues-and-karaoke)). `paint.new` makes an independent picture outside them, for the sequence. `paint.new copy=1` copies the one shown.
- `paint.addFrame` adds a copy of the frame after it. `paint.delFrame` removes the frame. `paint.clear` fills it with the background colour. `paint.frame` and `paint.step` choose a frame.
- `paint.onion` shows the frame before in blue and the one after in pink.
- `paint.air ch` makes the picture a layer's default.

A painted clip stores one string for each frame (`fd`), so one stroke stores one frame. A clip that arrives with all its frames in `data` is split the first time it is painted.

A new picture's palette is `PT.defPal`: 0 black, 1 white, fourteen colours, sixteen greys from 16, then fourteen hues of sixteen shades from 32.

#### Tools and strokes

A tool is a pure function of the frame, the pointer's points and its settings, in whole numbers. The page previews it on a copy. On release the stroke becomes one command, `paint.stroke pts tool fg frame`, which draws the same pixels again and stores the frame. **One stroke is one undo step.**

A file adds a tool with `A.paint.tool({ key, name, icon, tip, order, kind, opts, apply(bm, pts, o) })`. `kind` is `free` (drawn as the pointer moves), `shape` (drawn again at each move) or `click`. A tool with `cmd` runs that command instead of a stroke. `A.paint.panel` adds a panel.

| Key | Kind | What it draws | Settings (default) |
|---|---|---|---|
| `DRAW` | free | the brush along the pointer | `spacing` 1..128 (1), `back`: FORWARD, REVERSE, BOUNCE |
| `AIRBRUSH` | free | dots of the brush round the pointer | `size` 2..40 (12), `flow` 1..32 (6) |
| `LINE` | shape | a straight line | |
| `CURVE` | shape | a curve bent through the drag's farthest point | |
| `BOX`, `SOLIDBOX` | shape | a box, outlined by the brush or filled | |
| `OVAL`, `SOLIDOVAL` | shape | an ellipse from its middle out | `tv` off or on |
| `SHAPE` | shape | the drag closed and filled, even-odd | |
| `TEXT` | click | words | the TEXT panel |
| `Brush kit, sampled` | shape | picks up a brush | `frames` 1..64 (1), `cut` off or on |
| `DITHER` | click | an area in a pattern of the two colours | `level` 0..16 (8) |
| `PICK` | click | takes the colour under the pointer | |
| `MAGNIFY` | click | 1X, 2X, 4X | |
| `GRADIENT` | click | an area shaded up the palette from the colour | `range` 2..32 (8), `dir` DOWN UP RIGHT LEFT OUT IN, `dither` (on) |
| `FILL` | click | the area of one colour | |
| `MOVE` | click | puts HERE for FLY | the FLY panel |

Outlines are the brush stamped along the path. Fills are the colour. An area is the pixels of one colour that touch by their sides.

- **TV ROUND** (`tv`): a pixel on a 4:3 tube is 5/6 as wide as it is tall. On, a circle looks round on the television, so it is 6/5 as wide in pixels as it is tall.
- **CURVE**'s bend is the point of the drag farthest from the line between its ends.
- **AIRBRUSH** dots come from a hash of their place, so a replay gives the same dots. While the pointer rests, a puff is added every 60 ms, at most 255 at a place. The count is the point's third number, `[x, y, puffs]`.
- **DITHER** and **GRADIENT** use a 4 x 4 ordered pattern fixed to the picture, so areas line up. GRADIENT spreads `range` colours, cut at 255, over the box round the area.
- A press with the other button draws in the background colour.

#### Brushes, draw modes and protection

There are ten built-in brushes, 0 to 9: round 1, 2, 3, 5, 7, 9 and square 2, 4, 6, 8. -1 is your own.

| DRAW MODE | What the brush puts down |
|---|---|
| COLOUR | its shape, in the drawing colour |
| MATTE | its own colours, its key left out |
| REPLACE | all of it, the key too |

**Your brush.** Drag a box with BRUSH (`paint.grab`). The background colour is its key. The draw mode becomes MATTE and the tool DRAW. With FRAMES above 1 it takes the same box from several frames, and DRAW stamps them in turn. With CUT OUT the box is left filled with the background colour.

`paint.brushFlipX`, `brushFlipY`, `brushTurn` (a quarter clockwise), `brushDouble`, `brushHalve`, `brushColour`, `brushOutline` and `brushHandle` change it. A side is at most 320 pixels. The handle is the middle, then each corner in turn. The brush belongs to the session. It is never in the song and its changes are not undo steps.

**Protection.** `paint.protect` protects pixels in the drawing colour, or releases them. `paint.invertMask` swaps the protected and the free colours. `paint.freeMask` releases all. A protected pixel keeps its colour through every stroke and CLEAR.

**View.** `paint.zoom` is 1, 2 or 4 and `paint.pan` moves the view. Keys on PAINT: V hides the tools, X swaps the two colours, B picks up a brush, `[` and `]` step the frames.

#### Words in a picture

TEXT's letters are the chip's own (`vse_type`), in any face that is in. The settings are the words (one line, 40 letters), FACE, SIZE (the height of a capital, 7 to 100), OUTLINE (0 to 3) and SHADOW (0 to 8). The face is in the drawing colour, the outline and shadow in the background's. A press puts the words down. `paint.text.brush` makes them your brush.

#### FLY: the brush moved over frames

The panel is FLY and its commands are `paint.move.*`. It draws the brush into the frames, a step a frame, moving and turning in depth. It makes a picture. To move a thing while the song plays, use Motion ([43.33](#4333-motion-scenes-and-an-appearances-own-clock)).

| Setting | Command | Range | Default |
|---|---|---|---|
| X, Y: HERE | `x`, `y` | -320..639, -200..399 | the middle |
| DX, DY | `dx`, `dy` | ±1024 | 0 |
| DZ | `dz` | -1024..4096. Below 0 comes toward you | 2048 |
| TURN X, Y, Z | `turnX`, `turnY`, `turnZ` | ±3600 degrees | 0, 0, 720 |
| STEPS | `steps` | 1..64 | 24 |
| EASE | `ease` | EVEN, EASE IN, EASE OUT, BOTH | EASE OUT |
| CYCLIC | `cyclic` | the last step stops one short, for a loop | off |
| TRAILS | `trails` | 0..64 earlier steps drawn too | 0 |
| STILL | `still` | every step in one frame | off |
| HOLD | `hold` | 0..63 more frames at rest | 0 |
| RAMP | `ramp` | step k in colour fg + k, 2..32 colours. 0 is off. COLOUR mode only | 0 |
| EYE | `eye` | 64..1024 | 256 |
| DIRECTION | `way` | FROM HERE, TO HERE | TO HERE |

`paint.move.preset` sets a ready-made move: SPIN IN, FLY ACROSS, TUMBLE, CARD FLIP, ZOOM AWAY, REVOLVE, SPIRAL, SWOOP IN. `paint.move.draw` draws it from the frame shown, adding copies of the last frame where it needs more. The whole move is one undo step. It is refused, with the reason, when it would pass 64 frames or the clip memory. `paint.move.play` flips through the frames.

TO HERE runs the move backwards with its easing turned round, and the last step lands exactly as a plain stamp.

**The DVE's rules** (`dve.js`). A pose is the handle at (x, y), z behind the picture, and three angles. The brush is spun in its plane, then tipped about X, then turned about Y. The eye is `eye` pixels in front of the picture's middle. Angles are 1024ths of a turn and sines are 12-bit from a written table, so the chip makes the same pixels. Past a quarter turn the back shows, mirrored. Edge on, nothing is drawn.

#### The palette and colour cycling

`paint.gun` sets one gun of the drawing colour, 0 to 15. `paint.colour k value` sets a whole colour as 12 bits.

| Command | What it does |
|---|---|
| `paint.spread` | a ramp between the drawing and the background colour. `paint.rampPreview` tries one first |
| `paint.copyColour` | copies the drawing colour into the background's place |
| `paint.swap` | exchanges two entries and their pixels in every frame, so the picture looks the same. Cycles keep their ranges |
| `paint.palette` | DEFAULT, GREYS or TV SAFE |

**Colour cycling** turns a run of the palette while the picture plays. It takes no clip memory. A picture has at most four cycles, each `{ lo, hi, rate, beat, rev, on }`. `paint.cycleAdd`, `cycleDel`, `cycleSet` and `cycleFrom` edit them and `cyclePreview` shows them on the canvas.

The rule, the same in PAINT (`PT.cycleAt`) and in the chip:

- Cycles apply in order, each to the palette the one before left. One that is off, has rate 0 or has one entry does nothing.
- `steps = floor(t * rate / fps)`, where t is the frame period. With `beat`, rate is steps a beat: `floor(t * tempo * rate / (6000 * fps))`, tempo in hundredths of a beat a minute.
- With n entries from a and `s = steps mod n`, entry a + i shows the colour of a + ((i - s) mod n). With `rev` it is (i + s).

#### The TV panel

- **SAFE AREAS** (`paint.guides`): ACTION is 288 x 180, TITLE is 256 x 160. A set may crop what is outside.
- **SHOW THE KEY** (`paint.key`) draws colour 0 as a checker.
- **TWITTER** (`paint.twitter`) marks lines one pixel high that would flicker on an interlaced set. A pixel counts when its luma (299 R + 587 G + 114 B, white 15,000) differs by 3,750 or more, the same way, from the pixels above and below. Four in a row are marked.
- **Legal colours.** Y = 0.299 R + 0.587 G + 0.114 B, U = 0.492 (B - Y), V = 0.877 (R - Y), and C is the length of (U, V). A colour is illegal when Y + C is over 1.10 or Y - C is under -0.20. `paint.makeSafe` pulls each illegal colour toward its own grey until it is legal.

Nothing on this panel is in the song except MAKE SAFE's colours.

#### Photos

`paint.photo.import` takes a PNG or JPEG. `paint.photo.take` takes the frame shown. While the panel is open the photo lies over the canvas as the picture will have it. `paint.photo.keep` stores it as the frame, one undo step. `paint.photo.drop` lets it go. `paint.photo.set key value` changes a setting:

| Key | Values | Default |
|---|---|---|
| `fit` | FILL, FIT, STRETCH | FILL |
| `zoom` | 100..800 | 100 |
| `x`, `y` | ±100 | 0 |
| `bright`, `contrast` | ±100 | 0 |
| `poster` | 2..16 levels a gun. 16 is all | 16 |
| `own` | the picture's palette, or one made from the photo | its own |
| `colours` | 2..255 for its own palette | 32 |
| `dither` | NONE, 4 X 4, 8 X 8, DIFFUSE | 4 X 4 |

A palette of its own is made by median cut and goes in entries 1 up. The entries past it stay. A photo never uses colour 0. When KEEP changes the palette of a picture with more frames, the other frames are matched to it.

#### Tests

`tests/paint.test.mjs`, `paint-shapes.test.mjs`, `paint-palette.test.mjs` and `paint-photo.test.mjs` hold the maths and pixels. `tests/ui/paint.js`, `paint-shapes.js`, `paint-brush.js`, `paint-move.js`, `paint-text.js`, `paint-palette.js` and `paint-photo.js` run the page.

### 43.19 Cycling, depth and STEP in the chip

**Colour cycling** follows the rule in 43.18 whenever a CLIP layer draws a clip with cycles, before the clip's TINT and other settings. The calls are `vse_clip_cycle_clear`, `vse_clip_cycle_add(slot, lo, hi, rate, beat, rev, on)` and `vse_clip_cycles`. The driver sends cycles alone when only they changed.

**A layer in depth.** ROT X, ROT Y, ROT Z and EYE turn a whole layer by the maths of `dve.js`, about the frame's centre. The song has degrees. The chip has 1024ths of a turn, converted as `floor((2048 * d + 360) / 720)`. With all three at 0 the layer is drawn flat, whatever EYE is. ZOOM scales the frame before it is turned. A turned layer pays for every pixel of the box round it.

The commands are `vid.rotX`, `vid.rotY`, `vid.rotZ` and `vid.eye`. Motion's LAYER tab drags them ([43.36](#4336-layer-order-antialias-moving-a-layer)).

**STEP** (`k[7]` of CLIP) chooses what moves the film: TIME; NOTES, a frame a note; or PITCH, where the note picks the frame and C3 (48) is the first.

`tests/vse88.test.mjs` holds the chip's cycling to `PT.cycleAt` and its depth to `DV.stamp`, pixel for pixel.

### 43.20 The chip's pixel microcode: your own source, effect and wipe

A layer can run a short program for each pixel in three places. DESIGN makes the programs from patches or from SPL. The chip's side is `src/vse88/Pix.h` and `Pix.cpp`. The compiler and a matching interpreter are in `ui/os/core/micro-pix.js`.

```spl
design.tool value=1
design.pixel name="WEAVE" palette="ICE" nodes=[
  ["x", "X", 30, 20],
  ["y", "Y", 30, 80],
  ["mix", "XOR", 150, 50, {"a": "x", "b": "y"}],
  ["t", "TIME", 30, 150],
  ["sum", "ADD", 270, 90, {"a": "mix", "b": "t"}],
  ["out", "OUT", 390, 90, {"v": "sum"}]
]
vid.sel ch=1
design.use
```

| Kind | Channel field | What it makes |
|---|---|---|
| GEN, a source | `gen` USER and `prog` | the pixel's colour index, `& 255` |
| FX, an effect | `fx` | an index in place of what the source drew. It reads a copy of that frame |
| WIPE | `wprog`, used by a cue with `wipe` -2 | the pixel's place in the wipe, held to 0..255 |

The fields are places in `song.micro`, -1 for none. A source names a palette: 0 the seed's own, or 1 to 8 for FIRE, ICE, ACID, MONO, SUNSET, RAINBOW, MIAMI, EARTH. `design.pixel black=true` keeps entry 0 black when a note turns the colours.

**The machine.** A program is 1 to 64 instructions `[op, d, a, b, imm]` with no jumps. There are 16 registers, all 0 at the start. The result is R0. Arithmetic is 32-bit and wraps.

| Instructions | What they do |
|---|---|
| CONST, IN | `imm`; an input |
| ADD, SUB, MUL, AND, OR, XOR, MIN, MAX, ABS | |
| MULS | a x b, shifted right 8 |
| DIV, MOD | rounds toward zero; takes the divisor's sign. By 0, both give 0 |
| SHL, SHR, SHRU | by `imm`, 0..31 |
| SIN | -127..127 for a turn of 256 |
| DIST, ANGLE | the length of (a, b); its direction, 0..255, 0 up and clockwise |
| HASH, HASHLOW, HASHMOD | the hash's high byte; its low byte; its remainder by `imm`, 1..1,000,000 |
| LT, SEL | 1 if a < b; a if R[`imm`], else b |
| AVG | (a + b) / 2, toward zero |
| ROLL | draw `imm` (1..8) from the seed, below a. Not in a wipe |
| RAMP | 0, then a straight rise, then held |
| WIPE | the ramp of built-in wipe `imm` |
| READ | the source's index at (a, b), 0 off the picture. Effects only |
| BOX2 | four indices from (a, b), averaged as colours. The last instruction of an effect |
| FIT | stretches a wipe's values to 0..255. The last instruction of a wipe |

**Inputs:** X, Y, T (frame periods), NOTE (-1 for none), SPEED, W, H, SEED and K1 to K8, the layer's settings. A wipe reads only X, Y, W and H.

**Cost.** Four instructions take a cycle, rounded up, at least one a pixel. BOX2 counts as four. Work that depends only on the frame, the column or the row counts as one instruction in all.

**Refusals.** `pixVerify` refuses a program that breaks a limit above, and `S88Pix.verify` gives the same answers on the screen. A layer with a refused program draws as if it had none.

**API.** Integers go in at `vse_ibuf`: kind, palette (16 added for `black`), count, then the instructions. `vse_prog(ch, slot, count)` loads them. Slot 0 is the source, 1 the effect, 2 the wipe. Count 0 clears. `vse_pix_eval` runs one pixel, for the tests.

The commands are `vid.prog`, `vid.fx` and `vid.wprog`. Tests: `tests/vse88.cpp`, `tests/vse88.test.mjs` (the chip against the JavaScript interpreter) and `tests/ui/design.js`. Pictures to read are in `ui/spl/pictures/`.

### 43.21 Text on a cue, ads, SING ALONG

**Text on a cue.** A WORDS cue moves nothing. From its bar on, its WORDS layer says the cue's `text`, until the layer's next WORDS cue. An empty one gives the layer its own words back. `vid.cueWords bar ch value` adds one, or changes the one already at that bar on that layer. `vid.cueText` edits it.

**Ads.** A playlist item whose WORDS is AD plays a short moving clip for a made-up business. An ad is data in `B.ADS` (`ui/os/app/blocks.js`): four channels, cues, and moves of a channel's zoom, place or turn, at the ad's own tempo. An ad cuts in.

**SING ALONG** (`vid.karaSing`) needs KARAOKE on and a microphone from the host (`Host.mic`, `Host.micRead`). Nothing is recorded. The pitch tracker (`A.kara.detect` in `ui/os/app/karaoke.js`) works from 70 Hz to 1 kHz. A note counts when it is within 0.75 of a semitone, in any octave. The score is the share of the moments with a note to sing that were sung on it. The screen draws your pitch as dots over the pitch bars. They are not in the chip's picture, so a rendered film does not have them.

Tests: `tests/karaoke.test.mjs`, `tests/ui/vid.js`.

### 43.30 RENDER KARAOKE: the song as a film file

`vid.render`, on SETUP, plays the song from its first bar to its last without the speakers and writes a film. Pressing it again stops it. The code is `ui/os/app/render.js`.

1. A second engine loads the song with its recorded audio.
2. It runs for one second, which is thrown away, so the tempo has settled.
3. For each frame, the engine's status drives the chip through `vid.step`. The picture and that frame's samples go to the encoder.
4. After the last bar the picture stays and the sound rings for 3 seconds.

Frame k starts at sample `floor(k * 48000 / fps)`, so sound and picture never drift. A tempo curve is followed. The chip starts afresh, so the same song gives the same film.

The encoder is the host's (`S88Host.encoder`). The browser's (`ui/os/host/encoder.js`) uses WebCodecs. The picture is three times its size: 960 x 600, or 1152 x 648 for WIDE. It takes the first the browser has of VP9, VP8, AV1 and H.264, at 3 Mbit/s, and of Opus and AAC, at 160 kbit/s. `ui/os/host/mkv.js` writes a WebM, or a Matroska file with H.264 or AAC.

It refuses, and says why, when the song has no sections, there is no encoder or codec, the engine cannot run apart, or audio is missing. Tests: `tests/render.test.mjs`, `tests/ui/render.js`.

### 43.31 NEW RIVER: the demo song

`ui/spl/songs/new-river.spl` is a song written to show the machine. `tools/make_songs.js` runs it from an empty machine through `tools/spl.js` to make `ui/songs/new-river.json`.

Its layers are a title in WORDS wiped by cues, a FLARE the drums play, STARS the arpeggio plays through an envelope, and CYCLE in its PLASMA shape. Karaoke lines come from the singer, and PULSE is on.

### 43.32 FACES DISK 1

Eight pixel faces for WORDS, the chip's fonts 12 to 19: BLOCK, DOTS, OUTLINE, STRIPES, SLANT, SHADOW, BUBBLE and TALL. All eight come from one alphabet drawn by hand in `tools/make_vse_disk.js`, which writes `src/vse88/VseDiskData.inc`.

`vid.disk` puts the disk in or takes it out, as `vid.cart` does the cartridge (`s88.vse.disk`, in at first). Out, its faces are drawn as SANS. A page that offers faces lists the ones that are in (`vid.facesIn`). Tests: `tests/vse88.cpp`, `tests/ui/disk.js`.

#### Timeline ruler and video time

Dragging the ruler while stopped (`vid.scrub step`, in sixteenths) shows the picture at that place. The driver sends the master parameter PREVIEW_FRAME as `floor(step * 15 * fps / bpm)`, and the sources use it as their time. -1 goes back to the live clock.

Clips with a LOOP in beats use the song's position, and Motion and 3D use their scenes' time. No notes are sent. Words show with their entrance finished. SMEAR and STUTTER are left out, because they need the pictures before. Play the song to judge those, the levels and the notes.

### 43.33 MOTION: scenes, and an appearance's own clock

#### Scenes

A scene is shapes on a 320 x 200 stage, each with keys on a timeline of sixteenths. The chip draws it. The commands are `motion.*`.

```spl
motion.new bars=2 palette=[[1, 1, 1, 4], [2, 15, 11, 3], [3, 15, 4, 5]]
motion.bg value=1
motion.add kind="BOX" x=40 y=150 w=40 h=40 col=2
motion.key s=100 r=0
motion.ease value=2
motion.at value=16
motion.key x=280 r=180
motion.add kind="TEXT" text="TWO BARS" x=160 y=50 h=24 col=3
motion.at value=0
motion.air ch=0
```

More examples are in [Pictures that hear the music](../../ui/docs/pictures.md). `motion.air ch key=true` puts the scene on a layer with the KEY blend.

| Part of a scene | Values |
|---|---|
| `bars` | 1..16 (2) |
| `loop` | round again, or hold the last frame |
| `bg` | the background's colour index |
| `track` | whose notes it hears, -1 for none |
| `shapes` | at most 16 |
| `slot` | its address, below |
| `cam`, `lights`, `amb`, `camKeys` | 43.34 |
| `pal`, `name`, `variation` | its own palette, its name, its mangle defaults |

**Shapes** are LINE, BOX, OVAL, POLY, TEXT and SPRITE, and the solids of 43.34. A POLY has at most 64 corners. A SPRITE shows the first frame of one of the eight Paint slots with index 0 left out. TEXT is one line of 24 letters in any of the chip's faces, and `fit` keeps it to a width.

**A key** is a whole pose at a sixteenth: `x`, `y`, `z`, size `s` in percent, turn `r`, tip `rx` and spin `ry` in degrees, place along the path `p` (0 to 1000), and `g` for charts. A shape has at most 32. A key's tween goes from it to the next: LINEAR, EASE IN, EASE OUT, BOTH, STEP, GLIDE, CURVE, RISE or FALL.

- `motion.wait` holds a key until the track plays a note.
- `vel` scales a shape's moves by the note's velocity. `pitch` lets the newest note pick its place: X, Y or PATH.
- `motion.path` gives a path of at most 128 points. `follow` turns the shape to face along it.

#### Addresses

Pictures and scenes share one set of addresses. 0 to 7 are the Paint slots, the sprite bank. A scene or painting at 8 or more is independent and does not use the bank. A layer's `clip` or a cue's `slot` names an address.

The chip has 16 slots. The driver keeps the scenes in use in slots 8 to 15. While playing it looks a bar ahead and loads at most one new picture a tick. Layers that show one scene at the same time share it.

#### An appearance's own clock

A cue that brings in a scene is one appearance of it. Its `mangle` changes that appearance alone. A scene's `variation` is the default for all its appearances. The mangle wins where it is set, `bypass` shows the scene as it is, and `reset` drops the change. `vid.independent` gives an appearance its own copy of the scene. `vid.saveVariation` makes a scene from the mangled one.

| Setting | What it does |
|---|---|
| `rate` | speed in percent |
| `offset` | starts this many sixteenths in |
| `repeat` | loops a window of this many sixteenths |
| `reverse`, `hold` | backwards; stopped |
| `stride` | moves the window on each pass |
| `alternate`, `flip` | each second pass backwards; mirrored |
| `mirror`, `crop`, `cycle` | mirrored; closer; colours turned |

The driver sends these with the age since the entrance as channel parameters 42 to 53. Age is in sixteenths with 16 bits of fraction. Negative means the shared clock.

**Splices.** Parameter 50, JOIN, is 0 for a cut, 1 for a dissolve and 2 for a two-scene wipe. During a splice the scene going out is in the API's channels 4 to 7, one for each layer. The chip mixes both over the same layers below and then blends the two results. A WIPE IN with no join shows the layers below instead.

#### The scene list

The screen compiles a scene to 32-bit integers (`MO.encode` in `ui/os/app/motion-core.js`) and `sceneFrom` in `src/vse88/Motion.cpp` reads them. In order:

| Part | Integers |
|---|---|
| scene | `0x4D4F3031`, length in sixteenths, loop, background, base (1: the slot's clip is the backdrop), slot |
| camera keys | count; each `t`, tween, yaw, pitch, eye, ambient, then azimuth, height and level for each of two lights |
| notes | count; each step, pitch, velocity |
| shapes | count; each kind, colour, filled, follow, velocity, pitch mode, shading, dither, picture slot, width |
| its keys | count; each `t`, tween, wait, x, y, z, size, turn, tip, spin, along |
| its path | count; each x, y |
| a flat shape | outlines: count; each a count of corners and their x, y in 16ths of a pixel |
| TEXT from the chip's faces | -1, width, height, 1,024 bytes of ink colours, then the coverage (0 to 4) a byte a pixel, four to an integer, low byte first |
| a solid | its mesh ([43.34](#4334-solid-shaded-solids-on-motions-stage)) |
| at the end, if there | the key of a chart ([43.34](#4334-solid-shaded-solids-on-motions-stage)); `SPR1` (`0x53505231`), a count of 1 to 8, then a slot and 16,000 integers of pixels for each sprite |

Limits: 1,024 notes, 512 outlines, 128 corners an outline, 2,048 corners and 4,096 faces a mesh, 8 corners a face, 8,192 edges. A list that breaks one, stops early or has the wrong first number is refused whole, and the slot draws nothing.

#### Drawing and cost

`vse_scene_buf(n)` gives the room, `vse_scene(slot, n)` loads and returns 0 when refused, and `vse_scene_time(slot, t)` sets the time in 256ths of a sixteenth. `vse_scene_draw`, `vse_scene_stat` and `vse_scene_px` draw one frame on demand. Each tick the chip draws every scene that a layer shows and counts it once, however many layers show it. The slot's palette, colour cycling and CLIP settings apply.

| Flat drawing | Cycles |
|---|---|
| a shape, a corner | 64, 32 |
| a pixel filled, outlined | 1, 2 |
| a sprite pixel, and when sized or turned | 2, 3 |

`MO.drawList` is the same drawing in JavaScript, integer for integer. The page's stage uses it and the tests hold the chip to it.

Tests: `tests/vse88.test.mjs`, `tests/vse88.cpp`, `tests/motion.test.mjs`, `tests/ui/motion.js`.

### 43.34 SOLID: shaded solids on Motion's stage

The page is 3D and the commands are `solid.*`. A solid is a shape with the same keys as the flat ones, plus depth, tip and spin. The code is `ui/os/app/solid-core.js`, and `solid-lib.js` for the library.

**Kinds:** CUBE, BALL, TUBE, CONE, RING, LATHE (a profile turned round), LETTER (text with depth), TEAPOT, MODEL and CHART. `shade` is FLAT, SMOOTH or WIRE, and `dither` mixes the steps. `n`, 3 to 24, is the steps round. A solid is shaded along the sixteen palette entries of its colour's row.

**Camera and lights.** `solid.cam` sets `yaw` (±360), `pitch` (±90, up looks down on the scene) and `eye` (64 to 4000). `solid.light n key value` sets one of two lights: `az`, `el` and `level` (0 to 100). `solid.amb` is the even light, 0 to 100. All of these can have keys: `solid.camKey` adds one at the cursor, at most 32. `solid.camKeyDel` and `solid.camEase` edit it. Once there is a key, a change to the camera or a light is made at the cursor.

**The mesh in the list** is in 4,096ths: a count of corners, each x, y, z and its normal, then a count of faces, each a count of corners and their numbers. Faces are anticlockwise seen from outside. A face turned away is not drawn. The solids of a scene share a depth buffer.

| Solid drawing | Cycles |
|---|---|
| a shape, a corner, a triangle | 64, 48, 160 |
| a pixel FLAT, SMOOTH, and dithered | 2, 4, and 1 more |
| WIRE: an edge, a pixel | 16, 3 |

**The library** (`solid.lib`, `solid.folder`, `solid.find`) has solids in the folders PRIMITIVES, POLYHEDRA, LETTERS & NUMBERS, SYMBOLS, NATURE, ARCHITECTURE, VEHICLES, FURNITURE, FOOD, CREATURES, ABSTRACT and PARAMETRIC. Each is made by code when it is wanted, with at most 900 corners and 1,400 triangles. `solid.add item="FOLDER/NAME"` adds one. The song keeps the name.

**A model of your own.** `solid.import` reads OBJ and STL, thins the model to at most 600 corners and 1,000 triangles, and packs it into the song.

**CHART** draws numbers: `solid.add kind="CHART" chart="PIE" data={SALES: 42, RENT: 18}`. The styles are PIE, BARS, LINE and AREA. `data` is a map, or words such as `SALES 12, RENT 7`, at most eight numbers and none below 0. `pull` sets out one slice of a pie. `solid.data` changes the numbers.

Each slice, bar or stretch of ribbon goes to the chip as a solid of its own, and the floor is another. They count toward the scene's 16, and a change that would pass 16 is refused. A key with names and values is drawn along the foot. A pose's `g`, 0 to 1000, is how much of the chart is built, a piece at a time. `solid.grow beats` keys that, and `solid.spin turns tip` turns a solid over the scene.

`ui/spl/pictures/solid.spl` and `chart.spl` are examples. Tests: `tests/solidlib.test.mjs`, `tests/motion.test.mjs`, `tests/ui/motion.js`.

### 43.35 CHIP LOAD: what a frame costs

The chip counts what it drew.

- **The cell map.** Each channel's frame has a bit for every 8 pixels of a row. It is set where one of the 8 can change the picture. Index 0 on a KEY layer cannot, and nor can black that is added, screened or differenced. Only pixels in set cells are charged. A starfield or a title costs what it covers. A source that fills the screen costs the whole screen.
- **Exceptions.** A pixel program is charged on every pixel it covers. A turned layer is charged for its box. While a wipe's BORDER runs, every cell is read.
- **Wipes.** A finished wipe costs nothing.
- **Scenes.** A scene shown by several layers is charged once, to the first.
- **Splices.** The two scenes are compared over the whole picture, one cycle a pixel. Only the pixels that differ are blended, unless a border is running.

`vse_cost` is the last frame's cost, `vse_next_cost` the next one's estimate, and `vse_layer_cost` a layer's part. Sequence shows each layer's share.

CYCLE's PLASMA shape costs less than PLASMA: the field is drawn once and only the palette turns.

**CACHE PREVIEW** (`vid.previewLoop`) draws up to four seconds of the stopped picture, at most 120 frames at 30 a second, and loops it silently. Each frame is waited for, whatever it costs. Any edit, seek or PLAY drops it. The budget for playing and for films is the same as ever.

### 43.36 Layer order, ANTIALIAS, moving a layer

**Channel 1 is the top.** The chip mixes 4, 3, 2, 1. An ad or a playlist item is written from the bottom up and turned round for the chip.

**ANTIALIAS** (`vid.aa`, `master.aa`) smooths the mixed picture where a pixel and its four neighbours differ by more than a step of brightness. Flat areas are untouched.

| Setting | Step | What it does | Cycles a pixel |
|---|---|---|---|
| OFF | | | 0 |
| LOW, the default | 24 | half the pixel, half its four neighbours | 1/2 |
| HIGH | 12 | a 3 x 3 kernel, 1-2-1 each way | 1 |

It comes after SMEAR and STUTTER and before the title and the crawl, which stay sharp. SCREEN's SOFT is separate: it smooths the finished picture on the screen.

**What moves what:**

| To move | Use |
|---|---|
| a shape in a scene | Motion's keys |
| a whole layer: place, size, depth | Motion's LAYER tab (`motion.layer ch`), a drag or the bars. `motion.home` resets it |
| the brush, painted into frames | PAINT's FLY ([43.18](#4318-paint-the-paint-program-and-the-tvs-graphics)) |
| when a layer comes and goes | cues |

A layer has one place, not keys. Modulation ([43.4](#434-notes-and-modulation-drive-it)) can move it while the song plays.

### 43.37 CLIP ART DISK 1 and PHOTO DISK 1

LIBRARY shows FILMS, CLIP ART or PHOTOS (`vid.libKind`). The logic is `ui/os/app/art.js` and the drawing is `ui/os/hires/pages/v-art.js`. PAINT's BRUSH and PHOTO panels open the two disks (`vid.libOpen`).

**CLIP ART DISK 1** is icons of 16 x 16 in drawers by subject, drawn for the machine. They are text maps in `tools/clipart/*.txt`, a letter a pixel, baked by `tools/make_clipart.mjs` into `ui/clipart/icons.json`. Their pixels are indexes of a new picture's palette, with 0 the key.

| Command | What it does |
|---|---|
| `vid.artCat`, `vid.artPick` | the drawer, the icon |
| `vid.artSize` | 16, 32 or 64 pixels |
| `vid.artPut` | a one-frame picture in the slot, the icon in the middle on the key. One undo step |
| `vid.artBrush` | the icon as PAINT's brush in MATTE, on that slot |

A SPRITE that names the slot draws the icon. When the picture being painted has a palette of its own, the brush takes the nearest colours in it.

**PHOTO DISK 1** is stock photos in drawers by subject, public domain or CC0. `ui/photos/index.json` lists each with its author, year, licence and page, and `ui/CREDITS.txt` credits them. `tools/make_photos.mjs` makes each from `tools/photos.json` with PAINT's own photo maths: 320 x 200, 64 colours of its own, the 4 x 4 dither. Its colours are in entries 192 up. Entries 0 to 191 stay a new picture's, so clip art and drawing over a photo keep their colours.

| Command | What it does |
|---|---|
| `vid.photoCat`, `vid.photoPick` | the drawer, the photo |
| `vid.photoPut` | the photo in the slot with its card. One undo step |
| `vid.photoPaint` | the photo held on PAINT's PHOTO panel, to change and KEEP |

The photos are PNGs of 8-bit indexes. `ART.readPNG` decodes them itself, so their indexes and palette arrive exactly, in the browser and in node. `vid.libSlot` picks the slot for all three kinds. Test: `tests/ui/art.js`.

### 43.38 One clock per video clip

A saved generator, a title or a pixel program can have the same `variation` as a painting or a Motion scene ([43.33](#4333-motion-scenes-and-an-appearances-own-clock)), and a cue can override it. `vid.layer` copies a saved generator's base settings to a layer without its variation.

- Each side of a splice has its own age. A generator with a clock starts from its entrance.
- REVERSE or HOLD on a source that is not a clip works over 16 sixteenths when no window is given. A `repeat` of 0 with `stride`, `alternate` or `flip` uses a window of 4.
- A negative `stride` wraps in a bar, or in the window if it is longer.
- Parameter 54, CLOCK_TEMPO, gives a layer a tempo of its own in hundredths of a beat a minute, 1,000 to 60,000. 0 follows the song. A playlist item uses it to keep the tempo it was copied at.
- MIRROR is applied before the pixel effect. The colour turn leaves entry 0 alone for the key. `crop` goes through the zoom.

The wipe, the envelope and live notes keep the song's clock.
