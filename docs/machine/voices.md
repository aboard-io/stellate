# Voices: the sound engine and its patches

A patch tells the engine how to turn a note into sound. Start by choosing the operators that produce the sound. Then decide how to combine them and how their levels and tone should change over time.

- [Choose an algorithm](#operators-and-algorithms) to route the four operators.
- [Connect modulators](#315-the-mod-matrix) to pitch, tone or level.
- [Shape an envelope](#64-mseg-an-envelope-drawn-as-points) with curves, sustain and loops.
- [Look up the stored fields](song.md#1-the-song) for a patch or operator.

## 12. The voice engine

The engine reads the track’s patch when it plays a note. The resulting voice contributes audio to the track. After the voices come [track inserts and shared effects](mix.md#3-the-effects-processor-the-shared-effects), [channel strips, buses, sends and the master](mix.md#35-the-mixer-strips-buses-and-sends), and [the output converter](mix.md#20-the-converter).

### A patch in sound

| Part | What it does |
|---|---|
| Four operators, A to D | Each makes a sound of its own kind, or bends another operator |
| Algorithm | Which operators are heard and which modulate |
| Amp envelope, one per operator | The operator's level over the note |
| Mod envelope | Moves the cutoff by ENV, and anything routed to it |
| Filter | One for the voice, from the library in [section 50](#50-the-filter-library) |
| Four LFOs, four paths, up to 32 routes | Movement, sections [31.5](#315-the-mod-matrix) and [31.7](#317-the-lfos). Paths are in [cubes](../CUBE.md) |
| BITS, RATE, LAW, CRUSH, DRIVE, AGE | The voice's word length, clock, distortion and wear |
| Glide, accent, pan mode, width, CARDS | How notes join, stand out and differ |

A track plays in one of four modes (`TrackMode` in `src/stellate88/Model.h`): POLY, MONO, DRUMS (8 to 16 pads, each with its own patch) and AUDIO.

### Operators and algorithms

An operator is one of the kinds in `M.OPTYPES` (`ui/model.js`). OSC, FM, TABLE, PD, PLUCK, SAMPLE, VOICE and DRUM are described here and in [section 31](#31-oscillators-modulation-and-samples). The rest are in sections [57](#57-the-kinds-of-synthesis-past-drum) and [70](#70-fm6-and-fm4-the-classic-fm-voices). Singing is in [voice](../VOICE.md), wave cubes in [cubes](../CUBE.md).

| Number | Algorithm | Wiring | Heard |
|---|---|---|---|
| 0 | STACK | A>B>C>D | D |
| 1 | TWO INTO TWO | A+B>C>D | D |
| 2 | TWO PAIRS | A>B, C>D | B, D |
| 3 | THREE AND ONE | A>B>C, D | C, D |
| 4 | ONE TO THREE | A>B, A>C, A>D | B, C, D |
| 5 | PAIR AND TWO | A>B, C, D | B, C, D |
| 6 | Y | A>B, B+C>D | D |
| 7 | RING | A×B, C×D | both products |
| 8 | FEEDBACK LOOP | the stack, with D's last sample into A | D |
| 9 | THREE TO ONE | A+B+C>D | D |
| 10 | CHAIN AND CARRIER | as THREE AND ONE | C, D |
| 11 | LAYER | none | A, B, C, D |

LAYER is the default. A modulator adds to the phase of the operator it feeds. In RING it multiplies. A VOICE operator is always heard, wherever it sits.

The classic kinds, briefly:

| Kind | What it does |
|---|---|
| FM | A sine with feedback. The feedback loop runs at twice the rate and is filtered back down |
| PD | Phase distortion: SAW, SQUARE, PULSE, DOUBLE SINE, SAW-PULSE and three resonant shapes. POS is the amount |
| PLUCK | A string as a delay line of up to 4096 samples, started by NOISE, SOFT, PICK or BOWED. DAMP sets how fast it dies |
| DRUM | Twelve drum models: two kicks, two snares, tom, conga, rim, clap, two hats, cymbal, cowbell |

An operator can also play up to 8 unison voices, hard-sync to another operator, or ring with one.

### Notes and voices

A track has 32 voices, and a second bank of 32 for its layers ([section 30](#30-mangle-tabs-an-operator-with-its-own-notes)). Two more fade out stolen notes.

Every note costs slots from one pool shared by the song. The size is `song.limits.operators`, or free (`SongLimits.h`). An operator's price is `OP_COST` in `Model.cpp`, mirrored by `M.OP_COST`, times its unison. Sync or ring, a chip, a music driver, DRIVE, BITS, RATE, CRUSH and AGE each add one. The filter adds its own price, [section 50](#50-the-filter-library).

When a voice or a slot is needed, the engine takes the least audible: released before held, then quietest, then oldest. The taken voice fades over 4 ms. A note bigger than the whole pool plays alone.

- MONO plays one voice. Letting a key go returns to the last one still held, and an overlapping note does not restart the envelopes.
- GLIDE is a time in ms, whatever the interval. WHEN is ALWAYS, LEGATO or SLIDE.
- PAN is CENTRE, ALTERNATE, RANDOM or BY KEY, spread by WIDE.
- CARDS (`slop`, 0 to 100, default 15) makes each voice slightly different, as separate circuit boards were. At 100 the tuning is up to 6 cents out with 4 more of slow drift, and envelope times vary by 15%. Each copy of a unison also wanders on its own, up to 10 cents. 0 is exact. See `VoiceCard.h`.
- ACCENT makes a marked note louder and gives it a shorter, stronger mod envelope and more resonance. Accents in a row build up.

### Envelopes

Attack is a straight line. Decay and release are exponential, and their time is the time to fall to 1%. A, D and R go up to 10 seconds, and S is 0 to 100. An operator's defaults for A, D, S and R are 2, 400, 80 and 300. The mod envelope's are 5, 300, 0 and 300. Either can be drawn as points, [section 64](#64-mseg-an-envelope-drawn-as-points).

### The signal path

`Engine::renderVoice` in `src/stellate88/Synth.cpp` works in blocks of 16 samples (`CTL` in `EngineImpl.h`). A block also ends early at a tick of the chip or the music driver. For each block:

1. `voiceControl` reads the envelopes, LFOs, paths, routes and glide, and works out every operator's pitch and level and the filter's target.
2. `Engine::Neural9::render` in `Neural9.cpp` makes the samples.
3. Leftover values too small to hear are cleared.

For each sample, in this order:

| Step | What happens |
|---|---|
| Operators A to D | Modulated as the algorithm says. The heard ones are summed with pan and unison width |
| Console mix | Only with a chip set to it, [section 63](#63-chip-macros-chip-voices-and-the-buzzer) |
| Material | The shared resonating body, if on. See the [model kit](../MODEL_KIT.md) |
| RATE | Holds samples at 32000, 22050 or 11025 Hz. FULL is off |
| BITS | Rounds to 8 to 16 bits. LAW COMPAND keeps quiet sounds cleaner |
| CRUSH | Lowers the sample rate, with a filter before it |
| DRIVE | Soft clipping, gain 1 to 7, anti-aliased. At 0 there is none; from 1 to 16 the curve fades in |
| Filter | Its settings glide across the block |
| Level | Patch level, VOLUME routes and accent |

The result adds to the track. An operator whose `out` is 1 to 4 goes to that submix group instead, in time with it, and the track's mute and solo take it too. After all voices, the track passes a 5 Hz DC blocker and the converter, [section 20](mix.md#20-the-converter).

The cutoff runs 0 to 127, from 20 Hz up 9.8 octaves, and never passes 0.45 of the sample rate. KEY at 100 moves it one step for each semitone from C4. GRIT steps the cutoff in eighths of an octave. A patch without a filter gets LOW 12 when the track's CUTOFF, RES or ENV is moved.

Raise AGE to reduce bit depth, add crush, introduce pitch drift and make the envelopes leak.

### The operator renderer

The native renderer compiles each operator in an instrument, layer or kit pad into a program defined in [Neural9.h](../../src/stellate88/Neural9.h). Every playable kind must have a program or the build fails. The renderer allocates no memory on the audio thread. See [the architecture guide](../ARCHITECTURE.md) for the full path.

Use the patch bay to connect operators before the filter.

| Field | What it holds |
|---|---|
| `n9Mat` | Up to 12 rows of source, destination, mode and amount (−100 to 100) |
| `n9Input` | Up to 4 rows with another track in place of the source |

The modes are phase, ring, subtract, excite, fold and follow. Follow makes the destination track the source's loudness, or duck when negative. A source later in the order than its destination is heard one sample late. Another track is heard one block late, after its inserts and before its fader.

The track's vector pad (`vecOn`, `vecX`, `vecY`, 0 to 100) mixes operators A to D as four corners at equal power, with an 8 ms glide.

### Four voices at a time

`VoiceSimd.cpp` renders four matching voices of a POLY track or a layer together. The samples are the same, bit for bit, as one at a time. `Engine::setSimd(false)` turns it off for comparison. The browser build uses it too.

A voice runs alone when its track is paraphonic, or when its patch uses the patch bay, a material body, a driver, a chip, sync or ring, a submix `out`, a filter other than LOW 12, LOW 24, BAND, HIGH and NOTCH, or a kind other than OSC, FM, PD, TABLE and SAMPLE.

### Eight controls on a sound

The main panel is a view of the native sound. Load another sound to change families. A running rack is installed with `design.use live=true`. A printed cube cannot turn into a rack with an operator edit. A drum track keeps the pad selector beside the controls, and a sung part keeps the singer and words. The other sound cards or **All** expose the original settings. In particular, the full Model panel keeps the native declaration in order, including any controls that did not fit on top.

Read each pair left to right. An envelope belongs to the sounding operator. For a silent sync master or modulator, use the audible carrier for contour and tuning. Fine means the operator's fine pitch. Wear is the converter's Age setting.

| Kind or condition | Tone / Edge | Source A / B | Front / Tail | Level / Tune |
| --- | --- | --- | --- | --- |
| Model, including fitted percussion | First two remaining model controls | Next two | Native strike or onset / damping or ring, then remaining controls in order | Native level / tuning where declared, otherwise patch level / cents |
| Rack, live TABLE | Graph cutoff, tone or colour / resonance, feedback or bite | Wave, shape, width or ratio / mix, modulation or drive | Rise, strike or sweep / decay, damping or space | Graph volume or patch level / fine or source frequency |
| OSC, BASICS and COMBINED tables | Cutoff / resonance | Sub / unison detune | Attack / decay | Level / fine |
| Chip, noise OSC or muted oscillator | Cutoff (second filter if driver controls first) / resonance | Drive / wear | Attack / decay | Level / fine |
| Other TABLE | Cutoff / resonance (bit reduction for slow Noise Bands) | X / Y, or wear for one axis and Voice Ooh | Attack / decay | Level / fine |
| FM6 | Brightness / feedback | Metal (program 103) / motion (139) | Inverted attack rate (105) / time | Level / fine |
| FM6 where program byte 121 is zero | Brightness / feedback | Metal (79) / motion (139) | Amplitude attack / time | Level / fine |
| SAMPLE | Cutoff / resonance | Start / wear | Attack / release, or decay with zero sustain | Level / fine |
| VOICE, sung engine 6 | Cutoff / resonance | Effort / vocal ring | Drive / breath | Level / singer fine |
| Other VOICE | Cutoff / resonance | Drive / wear | Attack / decay | Level / singer fine |
| DRUM | Tone (resonance for routing 2 or wave 39 and above) / cutoff | Drive / wear | Snap for wave zero, otherwise attack / decay | Level / fine |
| SAMPLE on a pad | Cutoff / resonance | Start / wear | Attack / decay | Level / fine |
| PD, PD table, SPECTRA, FM, PHYS, BUILT, GUITAR, HAND, WIND, PLUCK, NET, STRUCK, FORMANT, SPLICE, ADD, CHAOS, SHAPER, BRASS, VECTOR and other native pads | Cutoff / resonance | Drive / wear | Attack / decay | Level / fine |
| WILD | Cutoff / resonance | Drive / wear | Attack / decay | Level / fine, or steam speed on wave 6 above position 64 |

On Models, the native Strings, Sympathy and Knock controls can depend on other notes or have a subtle effect. Their main slots use drive. Pulse uses wear and Nylon guitar's Pick uses cutoff. The declaration keeps those native controls for detailed editing. On racks the stored choices are node and parameter names. Resolve a move's current slot from the graph, or edit and recompile the module. If that role lacks a usable graph control, the rack voice supplies cutoff, resonance, drive, bit reduction, attack, decay, level and fine. Machine Builder and Stellate 85 use the second filter for Source B. Buttons and Buttons Apart use kick frequency for Tune.

A move enables the required filter, second unison voice or amplitude envelope in the same undo step. Decay brings high sustain down so a held key can decay. Reading, saving or reopening a sound never activates these paths. Four-operator FM programs and Neural connections in old songs play read-only. The FM and ring or sync routing numbers also occur on ordinary sounds. Those sounds still load. *First Light* needs *Bird on a cello*, so the bank retains that Neural patch. *Answered piano*, *Touch matrix* and *Touch coupled* open from older songs.

#### Listening check

Run `S88_ENGINE_DIR=build/engine node tests/family-proof.mjs`. The test loads each bank sound, projects it without edits and checks saved native data and reopened audio. For each live dial it uses the device setter, compares the stored value to an endpoint, tries the other end if needed, and checks that one Undo restores the song. The engine restarts from the same memory image so random phase and noise cannot count as a change. It plays at 32 kHz and velocity 110, holds through the attack and includes 144 ms after release. The GM kit probe strikes three zones. Slow Satellite and Suspended use a 2.48 s hold.

The stereo difference must exceed **0.005 peak and 0.0005 RMS** (about −46 and −66 dBFS). The peak floor rejects tiny numeric differences. The energy floor rejects isolated low-energy clicks. These are repeatable listening proxies for this dry comparison. Playback level and masking in a mix affect what a listener can hear.

The bank has 544 patches and 107 kits. Check pad zero and then select pad one in each kit. To include all 547 original patches, run the same program with `legacy path/to/previous/patches.json`. Of 569 rack graphs, the Sympathy effect needs incoming audio, so all eight slots say **Needs track audio**. The Tune slot says **Fixed pitch** on Machine Builder, Sextant Cellar Door, Snapper Kick and Stellate 85. None of these slots takes a gesture.

### Where to edit a sound

On the page, the **Sound** tab in the drawer is drawn by `ui/daw.js`, `ui/daw-parts.js` and `ui/daw-settings.js`. The commands are in `ui/os/app/sound.js`: `op.kind`, `op.value`, `patch.value`, `env.value`. The [voices page](../../ui/docs/voices.md) in the manual teaches it.

```spl
song.init
track.select track=1
op.kind operator=0 type="OSC"
patch.value key="filter" value=12
patch.value key="cut" value=50
patch.value key="fenv" value=60
mod.wire source="LFO 1" target="CUTOFF" amount=20
phrase.put track=1 bar=1 bars=1 text="a2@4 c3@4 e3@4 a3@4"
```

Tests: `tests/s88sound.cpp`, `tests/s88test.cpp`, `tests/s88tune.cpp`, `tests/s88golden.cpp`, `tests/s88measure.cpp`, `tests/s88budget.cpp` and `tests/neural9.test.mjs`.

## 30. MANGLE tabs: an operator with its own notes

An operator can carry its own chain of one or two mangles ([section 4](song.md#4-mangles)). It then plays the notes the chain makes, while the rest of the patch plays the notes as written.

- The operator must make sound, on a pitched track. Drum pads have no chains.
- It leaves the algorithm and plays as a carrier. Sync or ring to it is dropped. The other operators play on without it. If every operator has a chain, the plain notes are silent.
- Its voices come from the layer bank and are always polyphonic, so an echo rings over itself on a MONO track.
- A chain with FOLLOW, PROGRESSION or THEME takes the notes before the track's own chord following.
- Its notes count in the slot pool.

The chain is `op.mangles`. A song from version 3, which had a MANGLE operator, is converted as it loads.

`M.opLayers` and `refreshLayers` in `Model.cpp` find the layers. `layerBar` in `Mangles.cpp` makes their notes, and `Engine::liveInTo` does so for live playing.

The commands are `mangle.add`, `mangle.param`, `mangle.bypass`, `mangle.left` and `mangle.remove`, each with `op`. GLASS ARP PAD, ECHO PLUCK, STRUM CHOIR and RATCHET BASS are factory patches made this way.

```spl
song.init
preset.load for="patch" name="Poly synth" track=1
track.select track=1
mangle.add type="ARP" operator=0
phrase.put track=1 bar=1 bars=1 text="[a3,c4,e4]@16"
```

Tests: `tests/s88opmangle.cpp`, `tests/commands/opmangle.js`, `tests/mangle.test.mjs`.

## 31. Oscillators, modulation and samples

### 31.1 FIXED and RATIO

An operator's pitch is a RATIO of the note, or with FIXED on, a frequency in HZ. RATIO is one of twenty steps from 0.25 to 16. FINE tunes in cents and COARSE in semitones, ±48. With KEYS off, the operator plays every key at C4's pitch.

### 31.2 The OSC's waves

The waves are `M.WAVES`, grouped by `M.WAVE_FAMILIES`: CLASSIC, SHAPES, ORGAN AND VOICE, CHIP and NOISE. The library waves are band-limited in steps up the keyboard (`OscLib.cpp`). SHAPE (`pos`) moves some of them through a row of frames.

| Extra | What it does |
|---|---|
| SUB | A square an octave under the wave, 0 to 100 |
| SUPERSAW | A saw with six more around it. SHAPE spreads them. 3 slots |
| ADDITIVE | Sixteen partials drawn 0 to 100. Those too high to play are left out. 2 slots |

On the screens, picking OSC makes a TABLE on the BASICS set, so one control can move from sine to pulse. A TABLE resting exactly on one of those waves plays as the plain oscillator. More in [cubes](../CUBE.md).

### 31.3 Noise

Noise is a wave, not a kind of operator. There are twelve: white, pink, brown, blue, violet, grey, velvet, crackle, digital, loop, S&H and metal. SHAPE is the tone. DENSITY sets how many clicks a second velvet and crackle make. Digital, loop, S&H, white and metal follow the note's pitch.

Each note's noise is seeded from the count of notes played and its operator, so a song renders the same every time. A noise plays one voice, whatever UNI says.

### 31.4 Other kinds of oscillator

Physical, granular, chaotic, folding, vector and formant oscillators are operator kinds, [section 57](#57-the-kinds-of-synthesis-past-drum).

### 31.5 The mod matrix

A patch holds up to 32 routes. A route has a source, a destination, an amount from −100 to 100, and VIA, a second source that scales it.

The sources are `M.MOD_SRCS`: the mod and amp envelopes, four LFOs, the global LFO, velocity, key, mod wheel, random, lane, singer, release velocity, pressure and the four paths' X, Y and Z. The destinations are named, in `M.DESTS` and `src/stellate88/Dests.cpp`. Almost every control of the voice is there.

The amount is shown in the destination's unit (`M.routeUnit`):

| Destination | At 100 |
|---|---|
| PITCH, an operator's PITCH | 24 semitones |
| CUTOFF | 9.8 octaves |
| An operator's LEVEL | Three times the gain |
| VOICE VOLUME | Twice the gain |
| The rest | A percentage |

PITCH MOD on an operator sets how far the voice's pitch routes move it, 0 to 200%.

The commands are `mod.wire`, `mod.add`, `mod.src`, `mod.dst`, `mod.amt`, `mod.via` and `mod.remove`.

### 31.6 Vibrato depth

Route an LFO to pitch, then adjust `LFO n AMOUNT` to set the vibrato depth. See [LFO controls](#317-the-lfos).

### 31.7 The LFOs

The shapes are `M.LFO_SHAPES`: sine, triangle, two saws, square, pulse, sample and hold, smooth random, steps, bounce, expo rise, DRAWN, GLIDE S&H and CUBE.

| Control | Range |
|---|---|
| RATE | −64 to 127. 0 is 50 seconds a cycle, 127 about 82 Hz, −64 about 55 minutes |
| `div` | FREE, or 1/32 of a note to 32 bars (`M.LFO_DIVS`) |
| DEPTH | 0 to 100. A route to LFO n AMOUNT adds to it |
| `phase` | 0 to 360 degrees, where it starts |
| `delay` | 0 to 10 seconds, fading in |
| `retrig`, `uni` | Restart at each note, and swing only upwards |
| `steps` | DRAWN's levels, up to 32, −100 to 100 |
| `glide` | How much of a step DRAWN and GLIDE S&H take to move |

For vibrato on the wheel, route an LFO to PITCH, set its DEPTH low, and route MOD WHEEL to its AMOUNT.

### 31.8 Samples and track sounds

A SAMPLE operator plays a sample from the library, a card or your own.

| Control | What it does |
|---|---|
| COARSE | Transposes ±48 semitones |
| ROOT | The key that plays the sample at its own pitch. −1 uses the sample's own |
| `slice` | −1 the whole sample, −2 a slice for each key, or one slice's number |
| PLAY | ONE SAMPLE, ROUND ROBIN, RANDOM, or VARY, which shifts pitch and level a little each hit |
| START, REVERSE | Where it begins, and which way it goes |

A chop holds up to 32 slices. `sample.chop` and `sample.chopBy` make one. `sample.toKeys` lays the slices on the keys and `sample.toKit` puts them on pads.

A track can hold up to 15 other sounds, which sections of the song switch to. See [section 22](song.md#22-the-budget).

### 31.9 Tests

`tests/s88osc.cpp`, `tests/s88dests.cpp`, `tests/s88sound.cpp` and `tests/s88tablesmooth.cpp`.

## 36. The factory programming

The factory patches are scripts in `ui/spl/presets/patches/`, one file for each category. These are the rules for them. `tools/check_content.js` lists any patch that breaks one:

| Patches | Must have |
|---|---|
| Every pitched patch | Velocity that changes the tone, by a VELOCITY route or a modulator that follows velocity |
| LEAD, PAD, STRINGS, BRASS, VOX | A MOD WHEEL route |
| LEAD, BRASS, PLUCK | A filter or brightness envelope |

FM6, FM4, PIANO and GUITAR carry their own velocity response, which counts. A patch that breaks a rule on purpose says why in `flat`, with the keys `vel`, `wheel` and `env`.

The presets are levelled to a common loudness by `build/s88level presets ui --write`. The ctest `s88levels` checks it.

## 50. The filter library

Every voice has a filter, chosen by `patch.filter`, and may have a second, `patch.filter2`. Alone, the filter comes after the drive. With two, the order is first filter, PUSH, drive, second filter. PUSH is a gain into the drive's curve, half of it (in dB) taken back after. A PARAPHONIC track shares both filters, one after the other, so there the drive comes before both. CUT and RES are the same for all. SHAPE (`fshape`, 0 to 127, 64 in the middle) does what the type says. The list is `FILTER_INFO` in `src/stellate88/FilterLib.h` and `M.FILTER_LIB` in `ui/model.js`, in the same order.

| Group | Type | Slots | SHAPE | What it is |
|---|---|---|---|---|
| CLASSIC | LOW 6 | 1 | | One pole, a soft tone control |
| CLASSIC | LOW 12, LOW 24 | 1 | | Low-pass, gentle and steep |
| CLASSIC | BAND, HIGH, NOTCH | 1 | | The other basic shapes |
| CLASSIC | HIGH 24, BAND 24 | 3 | | Steeper high-pass and band-pass |
| CLASSIC | PEAK | 1 | GAIN | A bell that boosts or cuts at the cutoff |
| CLASSIC | TILT | 1 | TILT | Tips the balance about the cutoff |
| LADDERS | ACID 24 | 6 | | A squelching 24 dB ladder |
| LADDERS | LADDER 24 | 4 | POLES | A transistor ladder, 24 down to 6 dB |
| LADDERS | DIODE 24 | 3 | THIN | A diode ladder. SHAPE thins the bass |
| LADDERS | OTA 24 | 3 | BASS | Four stages. SHAPE gives back bass that resonance takes |
| LADDERS | POLE MIX | 3 | MODE | Low 24, band, notch, high 24 |
| STATE VAR | SVF MORPH | 2 | MORPH | 12 dB, from low through notch to high |
| STATE VAR | SVF 24 | 3 | MORPH | 24 dB, from low through band to high |
| STATE VAR | MULTI 12 | 1 | MORPH | Two poles with hard clipping |
| STATE VAR | CLIP 12 | 2 | CLIP | Resonance clipped by diodes |
| STATE VAR | DUAL 12 | 3 | HIGH | A high-pass into a clipped low-pass |
| CHARACTER | LPG | 2 | VCA | A low-pass gate that opens fast and closes slowly |
| CHARACTER | PHASER | 3 | STAGES | 2 to 12 stages with feedback |
| CHARACTER | SLOPE | 3 | SLOPE | A low-pass of 0 to 24 dB an octave |
| CHARACTER | SCREAM 12 | 2 | SCREAM | Diodes in the feedback |
| VOCAL | VOWEL | 2 | VOWEL | Three formants, A E I O U |
| VOCAL | THROAT | 3 | VOWEL | Four formants in a row, U O I E A |
| COMB/RESON | COMB +, COMB − | 1 | DAMP | A comb tuned to the cutoff. The second has odd harmonics |
| COMB/RESON | FLANGE | 1 | MIX | A short delay, mixed in either way |
| COMB/RESON | RESONATOR | 2 | RATIOS | Four tuned resonators: harmonic, odd, bar, bell, drum |
| EXPERIMENTAL | FOLD 24 | 6 | FOLD | A ladder with a wavefolder in its feedback |
| EXPERIMENTAL | RING 24 | 3 | RATIO | A ladder with ring modulation in its feedback |
| EXPERIMENTAL | CHAOS | 3 | RATIO | Two filters moving each other |
| EXPERIMENTAL | FM CUT | 1 | DEPTH | The input moves the cutoff |
| EXPERIMENTAL | CRUSH 24 | 3 | CRUSH | A ladder with crushed states |
| CHIPS | CHIP 12 | 2 | MODE | An 8-bit chip's filter, [section 68](mix.md#68-chip-12-led-12-and-the-led-filter) |
| CHIPS | LED 12 | 1 | LED | A 16-bit computer's fixed output filter, [section 68](mix.md#68-chip-12-led-12-and-the-led-filter) |
| STEEP | BUTTER | 4 | POLES | A flat low-pass of 2 to 8 poles, [section 71](mix.md#71-the-effects-library) |
| STEEP | RIPPLE | 3 | RIPPLE | Six poles, with some ripple, [section 71](mix.md#71-the-effects-library) |
| STEEP | ELLIPTIC | 4 | STOP | Six poles and three notches, [section 71](mix.md#71-the-effects-library) |

OFF costs nothing. The first seven in the list are in `Filter.cpp`, the rest in `FilterLib.cpp`. The settings glide over each block of 16 samples, so a fast sweep does not click.

To filter a track after its voices have been mixed, add Filterlab and choose a filter in the first part.

Test: `tests/s88filters.cpp`.

## 57. The kinds of synthesis past DRUM

An operator can be a whole model: a physical instrument, a cloud of grains, a folded wave. Each kind has a list of models, chosen like a wave, and its own names for the operator's controls. The table of kinds is in `src/stellate88/Kinds.cpp`, and `M.KINDS` in `ui/model.js` must match it.

| Kind | Models | Main controls |
|---|---|---|
| PHYS | Reed, jet, bowed, struck and scanned models, a string family, free reeds (accordion, harmonica, harmonium, melodica), a tonewheel organ and a pipe organ, hand percussion, MATERIAL | BREATH, BOW, HARD or STRIKE, then REED or PLACE, DAMP |
| ADD | DRAWN, RESYNTH | PARTIALS, TILT, STRETCH. RESYNTH adds MORPH, SAMPLE, SPEED |
| SPECTRA | STRETCH, FREEZE, SMEAR, GRAINS, and the four in 57.11 | SAMPLE, PLACE, SPEED or SIZE, BLUR |
| VECTOR | JOYSTICK, SEQUENCE, SHUFFLE | SET, X and Y, or STEP and BLEND |
| SPLICE | SAW, SQUARE, PULSE, TRIANGLE, SINE | ATTACK sample, JOIN, TONE, MIX, START |
| SHAPER | HARMONIC, CURVE, COMPLEX | CURVE, DRIVE or FOLD, ENV, BIAS or SYMMETRY, FM, RATIO |
| FORMANT | FOF, VOSIM, LPC, LPC SAMPLE, CHOIR | VOWEL or FORMANT, SIZE or PULSES, EDGE or BREATH. CHOIR adds SPREAD, SINGERS, VIBRATO, SOFT and BREATH |
| CHAOS | BUTTERFLY, SPIRAL, LOGISTIC, BOOMERANG | CHAOS. The last two add SMOOTH |
| FM6, FM4 | CLEAN, VINTAGE | [Section 70](#70-fm6-and-fm4-the-classic-fm-voices) |
| PIANO, WIND, BRASS | One for each instrument | See below |
| GUITAR | Nylon, steel, electric, three basses, harp, ukulele, banjo, sitar, mandolin, oud, koto, dulcimer | PICK, PLUCK, NECK, DECAY, BODY or PICKUP, SYMPATHY |
| STRUCK | Five electric pianos and keyboards, two pianos and a stage grand, mallets, bells, kalimba, steel pan | HAMMER, PLACE, DECAY, NOISE, then PICKUP, TUBE, MOTOR, 4 FOOT or TREMOLO |
| WILD | People shouting, a crowd, a bird, gears, a press, steam, a brake, a swarm, a scrape, ice, whistlers, a body that melts | EFFORT, SIZE, ROUGH and WORD for people; each model has its own |
| BUILT | Instruments made of parts | [Section 57.10](#5710-built-instruments-made-of-parts) |

SPLICE joins the attack of a sample to a plain wave.

The instrument models are described in their own pages: [piano](../PIANO.md), [wind and brass](../WIND.md), [guitar and struck drums](../GUITAR.md), [electric pianos, mallets and bells](../STRUCK.md), [bowed strings](../BOWED-STRINGS.md), [shouts, birds and machines](../WILD.md), [the shared mechanisms and Material](../MODEL_KIT.md) and [how they are fitted](../FIT.md). How a player's touch carries from note to note is in [player](../PLAYER.md).

### How a model plugs in

A model is a `Model` in `src/stellate88/Kinds.h`: a name, `start` for a new note, `block` for each block's settings and `tick` for each sample. It may also say when it has finished, and that it takes unison. It works in 2048 bytes of the voice's state and a buffer of 4096 floats, cleared at each note. The operator's level and pan apply after it, and so does its envelope, unless the model shapes its own loudness as FM6 and FM4 do. The filter follows as for any operator.

The steps to add a kind are at the top of `Kinds.cpp`. The [models page](../../ui/docs/models.md) in the Studio's docs plays them.

Tests: `tests/s88kinds.cpp`, `tests/commands/kinds.js`.

### 57.1 CHORUS

CHORUS tunes unison voices by ratio instead of cents. The first plays the note and the last plays the note times CHORUS, with the others spaced evenly between. It is 0 for off, or 0.125 to 8. It replaces DETUNE while on, and gives an operator with one voice a second. The command is `op.chorus`.

### 57.2 The kinds' unison

SPLICE, SHAPER, FOF, VOSIM, SEQUENCE and SHUFFLE take unison, up to 8 copies that start at different points of their cycle. Each copy costs the kind's slots again. The other models play one voice.

### 57.3 Release velocity and pressure

RELEASE VEL is how fast the key came up. A note stores it as `rv`, 0 to 127, and 64 is assumed when it has none. PRESSURE is MIDI aftertouch. Both are sources in the mod matrix.

### 57.4 Frames

A wave set can move by its own envelope with MORPH ENV, [section 41](singing-and-samples.md#41-rom-cards-instruments-as-wave-cubes). Frames made from a sample are RESAMPLE TO CUBE, [section 46](singing-and-samples.md#46-resample-to-cube).

### 57.5 JET in the bass

JET allows for the delay of its own filters when it sets the length of its pipe, so it stays in tune down the keyboard. Its lowest note is limited by its memory, and is an octave higher at twice the sample rate.

### 57.6 What a note costs, in three places

The engine (`patchCost` in `Model.cpp`), the interface (`M.patchCost`) and the band (`B.patchCost` in `ui/stellate.js`) each work out a note's slots, and must agree. The band keeps its own list of which models take unison, `B.KIND_UNI`. `tests/s88kinds.cpp` and `tests/commands/kinds.js` hold them equal.

### 57.7 Editing release velocity

`sel.field` with `field="rv"` sets the release velocity of the selected notes. A MIDI recording keeps it. Test: `tests/commands/kernel.js`.

### 57.8 RESYNTH kept and edited

RESYNTH listens to a sample as it plays and rebuilds it from sixteen partials and noise. `op.resynth` keeps that analysis in the operator, as `rs`, so it can be edited and the sample is not needed afterwards.

| Field | What it holds |
|---|---|
| `hop` | Milliseconds between frames, 1 to 10000 |
| `a` | Up to 32 frames of sixteen levels, 0 to 100 |
| `r` | Each partial's frequency, over the sample's pitch |
| `n`, `g` | The noise between them, and the overall gain |

`op.rsPartial` changes one partial, or the noise at `partial=16`.

### 57.9 Keeping a sound

`op.keep` saves the operator as a sound of your own.

### 57.10 BUILT: instruments made of parts

BUILT plays an instrument described as parts and the joints between them: strings, bars, tubes, reeds, hammers, voices. Some ship with the machine (`BuiltLib.h`). `design.instrument` checks a description of your own and puts it in an operator, as `op.inst`. The format is in [instruments](../INSTRUMENT.md).

An instrument can name up to seven controls, which land on the operator's `pos`, `posY`, `posZ`, `damp`, `snap`, `cons` and `breath`. It costs at least 8 slots, estimated from its parts, and one over 40 is refused. Tests: `tests/s88built.cpp`, `tests/s88built_v2.cpp`.

### 57.11 HOLD, CROSS and the particles

These are models of SPECTRA. GRAINS plays 2 to 200 pieces of a sample a second, each 5 to 400 ms long.

| Model | What it does | Controls |
|---|---|---|
| HOLD | Freezes one moment of a sample | HOLD AT, DRIFT, BLUR |
| CROSS | Gives a wave the tone of a sample | WAVE, DETAIL, AMOUNT, with PLACE, SPEED and BLUR |
| PARTICLES | A spray of short pieces of a sample | PLACE, SIZE, RATE, SCATTER, SPRD, WINDOW, WIDTH, VARY |
| WAVE PARTICLES | The same, from a wave set | SET and SHAPE, then as PARTICLES |

A particle lasts 1 to 400 ms. RATE runs from one a second up to the pitch of the key, where the particles become a tone. The code is `Spectral.cpp`, `Granular.cpp`, `Particles.cpp` and `Grains.h`. The GRANULAR insert is [section 71](mix.md#71-the-effects-library). Tests: `tests/s88particles.cpp`, `tests/s88grains.cpp`.

## 62. The vintage sample path

A SAMPLE operator can read its sample as old machines did. The code is `Vintage.cpp`.

| Setting | Choices |
|---|---|
| INTERP | NONE (hard steps), LINEAR, CUBIC (the default), GAUSS (soft on top), SINC (32 points: the cleanest) |
| CODEC | NONE, BLOCK 4, ADPCM 4, MU-LAW 8, LINEAR 8. The sample is coded and decoded when it loads |
| XFADE | 0 to 1000 ms of crossfade at the loop's end |

`sample.era` sets these and the voice's BITS and RATE at once:

| Era | INTERP | CODEC | BITS | RATE |
|---|---|---|---|---|
| CLEAN | CUBIC | NONE | 16 | FULL |
| 8-BIT COMPUTER | NONE | LINEAR 8 | 8 | 22K |
| 16-BIT CONSOLE | GAUSS | BLOCK 4 | 16 | 32K |
| 12-BIT SAMPLER | NONE | NONE | 12 | 22K |

`sample.loopFind` looks for a smooth loop, and `sample.loopNext` tries another.

### 62.5 Import era and song loops

`song.importEra` is the era given to samples you bring in, set by `sample.importEra`. `song.sampleLoops` moves a library sample's loop for this song alone. A loop is at least 8 frames. Your own samples carry their loop in themselves.

## 63. CHIP: macros, chip voices and the buzzer

A patch can carry a chip (`patch.chip`), which plays it as a sound chip's driver did, in ticks. The code is `Chip.cpp` and `ChipVoice.h`, with the same sums in `M.chip` for the screens. It costs one slot.

The tick is 50, 60, 100 or 200 a second, or SYNC, which is 1 to 48 ticks in each sixteenth of the song. The first tick is on the note's first sample.

A macro is a list of up to 64 values, one a tick, with a loop point and a release point:

| Macro | Values |
|---|---|
| ARP | −96 to 127, semitones from the note, or a fixed note |
| PITCH | ±4800 cents, added each tick or set |
| VOL | 0 to 15, 3 dB a step |
| DUTY | 0 to 7. For PULSE, 12.5, 25, 50 and 75% |
| NOISE | 0 to 2 |
| Cube X, Y and Z | 0 to 127, a place in a wave cube. See [cubes](../CUBE.md) |

Each operator can be a chip voice: PULSE, TRI, WAVE (one of up to 8 waves of 32 steps, each 0 to 15), NOISE or BUZZ. BUZZ repeats one of eight envelope shapes at a ratio of the note, with a square that can gate it.

CLOCK rounds every pitch to what a chip's counter could make:

| CLOCK | Period |
|---|---|
| FREE | None: exact pitch |
| CONSOLE | 11 bits at 1.79 MHz |
| BUZZER | 12 bits at 2 MHz |
| HANDHELD | 11 bits at 131 kHz |
| PSG | 10 bits at 3.58 MHz |

MIX set to CONSOLE runs the voices through the console's uneven mixer, so they press on each other.

```spl
song.init
track.select track=1
chip.add
chip.voice operator=0 value=1
chip.set macro=0 values=[0, 4, 7] loop=0
phrase.put track=1 bar=1 bars=1 text="a3@16"
```

`chip.start` begins from a ready program. The commands are in `ui/os/app/chip.js`. Tests: `tests/s88chip.cpp`, `tests/chip.test.mjs`.

### 63.1 The console bus

A track with `console` on shares one console mixer with the others that have it, as if they were voices of one chip. Each track still gets its own share back, for its own strip. The command is `chip.bus`.

### 63.2 The noise on its chip's clock

With a CLOCK, the noise steps at the nearest rate its chip could make. FREE follows the note. See `chipNoiseHz` and `M.chip.noiseHz`.

### 63.3 BLEP

BLEP smooths the steps of TRI and WAVE so that high notes do not alias. It is off by default, because the roughness is part of the sound.

## 64. MSEG: an envelope drawn as points

Use a multi-stage envelope when a single attack, decay, sustain and release cannot describe the shape you want. Each operator envelope and the modulation envelope can use up to 16 points.

| Field | What it holds |
|---|---|
| `pts` | Each point's time to reach it (0 to 30000 ms), level (0 to 100) and curve (−100 to 100) |
| `sus` | The point that holds while the key is down, or −1 |
| `ls`, `le` | Where the loop starts and ends, or −1 |
| `loop` | NONE, REPEAT, ALTERNATE or HOLD |
| `inv` | Turns it upside down |

[The envelope runner](../../src/stellate88/Mseg.h) advances points at the control rate. The stored curve range of −100 to 100 becomes −1 to 1 at runtime.

```include
cpp-stellate88-mseg#s88msegcurve
```

```include
cpp-stellate88-mseg#s88msegstep
```

`env.mseg` turns an envelope into points and back. `env.point`, `env.add`, `env.remove`, `env.sus`, `env.ls`, `env.le`, `env.loop` and `env.invert` edit it. `where` is `op` or `menv`. A TABLE's MORPH envelope has no points.

```spl
song.init
track.select track=1
env.mseg where="op" operator=0
env.point where="op" operator=0 point=1 key="t" value=200
phrase.put track=1 bar=1 bars=1 text="a3@16"
```

Tests: `tests/s88voicefx.cpp`.

## 65. Paraphonic: many oscillators, one filter

A POLY track can play its notes through one shared filter, as string machines did. Each key opens and closes its own sound, quickly, while one amp envelope, one mod envelope and one filter shape the whole chord.

| `track.para` | What it does |
|---|---|
| OFF | Every note has its own envelopes and filter |
| PARA | One set for the track |
| DIVIDE | The same, with all oscillators locked to one clock, as a divide-down organ. No drift or CARDS |

`track.paraTrig` is ANY, where every key restarts the envelopes, or FIRST, where only the first key after silence does. The newest key sets the filter's key tracking. The code is `paraShared` in `Engine.cpp`.

```spl
song.init
preset.load for="patch" name="Poly synth" track=2
track.select track=2
track.para value="PARA"
phrase.put track=2 bar=1 bars=1 text="[a3,c4,e4]@8 [f3,a3,c4]@8"
```

Test: `tests/s88voicefx.cpp`.

## 70. FM6 and FM4: the classic FM voices

### 70.1 The kinds

Each is a whole FM synthesiser voice in one operator.

| Kind | Operators | Algorithms | Slots |
|---|---|---|---|
| FM6 | Six, with nine waves | 32 | 4 |
| FM4 | Four, with eight waves | 8 | 3 |

The models are CLEAN and VINTAGE. The voice is a list of numbers, `op.fm`, in the order of the original single-voice files: 155 for FM6, 116 for FM4. Missing numbers take the plain voice's.

FM6 defaults to six sines. The sound panel offers a wave for each operator. In SPL, set `wave` in each of the six `fm6` operator maps. The song stores `op.fmWave` in operator order 1 to 6, counting waves from zero. For a sine sample *s*, the signed square is *s* × |*s*|.

| SPL wave | Song | Shape |
|---|---|---|
| 1, 2 | 0, 1 | Sine, signed square |
| 3, 4 | 2, 3 | Positive half sine, positive half squared |
| 5, 6 | 4, 5 | Double speed for half a cycle then silence, sine or signed square |
| 7, 8 | 6, 7 | Same gate and speed, absolute sine or squared sine |
| 9 | 8 | Absolute sine over the whole cycle |

FM6 normally uses four levels. The optional two-decay setting (`db: 1` on the SPL voice, `op.fmDb` in the song) uses linear velocity attenuation and a 0.75 dB level step. R1 attacks to full level, R2 falls to L2, R3 keeps falling (zero holds), and R4 releases to silence. L1, L3 and L4 are fixed in this mode. The 0–99 controls round to 0–31 for R1–R3 and 0–15 for R4 and L2. Each pair of rate scaling values shares one step. The song and local slots keep both extensions. A hardware SysEx file carries only the original numbers and loads with sine waves and four levels.

The voice has its own envelopes and velocity response, so the operator's ENV and VEL do nothing. BRIGHT and TIME (64 is as written) change the modulation and the envelopes' speed, and can be modulated. All the notes of a track's operator share one LFO.

### 70.2 The files

System exclusive files come in and go out, for single voices and banks of 32. The code is `ui/os/core/fm.js`. `fm.import` reads a file. `fm.export` and `fm.exportBank` write one. `fm.send` and `fm.listen` do the same over MIDI. Performances in a file are kept and shown.

### 70.3 The editor

The commands are in `ui/os/app/fm.js`: the algorithm, each operator's level, pitch and envelope, and the key scaling. A bank holds 32 voices to hear, reorder, name and store, with `fm.slotHear`, `fm.slotMove`, `fm.slotName` and `fm.slotStore`. The bank is not part of the song.

### 70.4 Presets

The factory voices are `ui/spl/presets/patches/six-op.spl` and `four-op.spl`, written with the words in `ui/spl/libraries/fm.spl`. They are original.

### 70.5 How close

FM6's envelopes, scaling, velocity and LFO follow integer tables. Some parts are reconstructions, not measurements: the pitch envelope's tables, the depth of tremolo, and the LFO's delay on a held chord. FM4's envelopes, waves and fixed frequencies are close approximations.

`build/s88fmrender DIR` writes test voices as system exclusive files, and the same notes as this machine plays them, to compare with a real instrument.

### 70.6 Tests

`tests/s88fm.cpp`, `tests/fm.test.mjs` and `tests/midi.test.mjs`.
