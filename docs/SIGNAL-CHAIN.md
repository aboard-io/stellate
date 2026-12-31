# The signal chain, measured

What a sample passes on its way out, what "best" means at each stage as a number, what the engine measures, and what to
do next. The numbers are from 23 December 2026, on a Mac, native build. Run it again after any change to the audio path:

    cmake --build build --target s88chain && build/s88chain        # 171 checks, about 10 s, no clock and no song
    build/s88chain --only pdc                                      # one part
    node tools/chain-mutants.mjs                                   # breaks the engine 15 ways: is each one caught?
    node tools/rack-audit.mjs                                      # the modular racks, through the browser engine, 2 min
    build/s88smartlab --secs 400 ui/songs/*.json                   # SMART MIX, by ear and by the notes, 10 min

A check marked ERR must pass, or the run fails. A check marked COLOUR is a stage meant to be heard; it prints, and does
not fail the run.

## The three questions

**Is it the best it can be?** The clean path, yes, by every measure here: what is left between a take and itself through a
track and the Main strip is at -152 dB, under the floor of 24 bits. Nothing audible is to be gained there. It was not so
before this work: a group inside a group was out of time, one bad number could silence the sound until a reload, the
limiter let peaks past, the EQ was wrong in the top octave, the drives made false tones, and 23 of the 109 modular racks
were clipped before they reached the mixer. The stages meant to colour the sound are good, not best: see the plan.
SMART MIX was the weakest link; it listens now, and 95 parts in 100 land within 0.6 LU ([SMART-MIX.md](SMART-MIX.md)).

**How do we know?** The checks compare the real engine with arithmetic, not with a document. Fifteen faults put in on
purpose are all caught. The first run of that caught ten: the audit itself had holes, now closed.

**What can no number settle?** Whether a drive, a reverb, a console or a whole mix sounds better. See the last part.

## The map

Everything is 32-bit float at the device's rate (export: the file's), in blocks of 128. One block is 2.7 ms at 48 kHz.
Costs are for a stereo sample, native; a sample at 48 kHz lasts 20,833 ns. Wasm costs more.

| # | Stage | Runs at | Late by (samples) | Keeps | Bends the wave | Controls move | Cost |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Voices: oscillators, models, samples, takes | device rate, some models higher | 0 | phases, filters | by design | each block, in a line | by sound; sample read CUBIC 2.5 ns, SINC 21 |
| 2 | Track converter colour | device | 0 | small | by choice (CLEAN: none) | - | - |
| 3 | Pads of a kit: insert, wait, EQ, strip | device | the insert's | as those | as the insert | as those | as those |
| 4 | Polarity | device | 0 | - | no | step | 0 |
| 5 | Up to 3 inserts | DRIVE, FUZZ, EXCITER, MULTIMODE, AMP, DIODE CLIP: 4x (2x over 50 kHz) | DRIVE, EXCITER, MULTIMODE, AMP, DIODE CLIP 4, FUZZ 7, LIMITER its lookahead + 15; most 0 | each its own | the drives, by choice | glide inside each | 8 to 170 ns |
| 6 | Strip EQ: cut, low shelf, bell, high shelf | device, state in 64 bits | 0 | 2 numbers a band | no | glide | 12 ns |
| 7 | The wait that lines tracks up (PDC) | device | up to 16384 | a ring | no | - | small |
| 8 | Sidechain tap, trim, REMIX, PLACE, WIDTH | device | 0 | small | no | glide | small |
| 9 | Track strip: fader, pan, sends, mute | device | 0 | 1 number a gain | no | a line a block, then 4 ms | small |
| 10 | Groups, one may feed another | as a track | lined up | as a track | as a track | as a track | as a track |
| 11 | Sends 1 to 3, with FEED, and returns | device; DRIVE 4x | DRIVE 0.6 samples, the rest none | long delay lines | DRIVE, TAPE ECHO | glide | HALL 78 ns, ROOM 106, SHIMMER 145 |
| 12 | Console, loops, loss | device | 0 | small | by choice (0: none) | - | small |
| 13 | Main: EQ, mono bass, glue | device | 0 | filters | no | glide | small |
| 14 | Main limiter | judged at 8x | 1 ms + 15 | 1 ms of sound | only over the ceiling | - | 95 ns, loud white noise |
| 15 | Main TAPE | device, its curve averaged between samples (ADAA) | 0 | small | by choice (0: none) | - | small |
| 16 | BITS and dither | device | 0 | - | under 16 bits only | - | small |
| 17 | Meters | true peak judged at 8x | - | - | reads only | - | small |
| 18 | NaN catch, output guard, monitor mono | device | 0 | - | over full scale only | - | small |
| 19 | The browser's output | the device's | the system's | - | not ours, not measured | - | - |
| 20 | Export: 16-bit with dither, 24-bit, 32-bit float | the file's rate, its own engine | taken off | - | no | - | - |

"-" is nothing to say; "small" was not timed alone. Pan is a balance: the centre is 0 dB and a side only ever turns down. A
return is raised by 1.4 and the Main fader by 1.3.

## The yardsticks

A standard or a paper gives some of these limits. The rest are ours, chosen to sit under what music hides, and are marked so.

| What | Limit | From |
| --- | --- | --- |
| Loudness | within 0.1 LU | [EBU Tech 3341](https://tech.ebu.ch/docs/tech/tech3341.pdf), [ITU-R BS.1770-5](https://www.itu.int/dms_pubrec/itu-r/rec/bs/R-REC-BS.1770-5-202311-I!!PDF-E.pdf). Signals made here from its text, tests 1 to 5, 9, 12 |
| True peak | +0.2, -0.4 dB | EBU Tech 3341, tests 15 to 23 |
| Ceiling | 0.1 dB over at most, for sound under 20 kHz | ours. Over 20 kHz two good meters differ by 0.5 to 1.3 dB, so no limit there means much |
| EQ | the analogue curve, 0.5 dB (1 dB for +15 dB near the top) | the curve is theory, the limit ours; method of [Vicanek, bells](https://www.vicanek.de/articles/BiquadFits.pdf) and [shelves](https://www.vicanek.de/articles/2poleShelvingFits.pdf) |
| False tones | -60 dB, or -80 where the block can | ours; method of [Parker, Zavalishin and Le Bivic](https://dafx.de/paper-archive/details/vem_XXF5qBbfiWOH2RVVAA) and [Vicanek](https://www.vicanek.de/articles/AADistortion.pdf) |
| Clean path | -120 dB | ours: under 16 bits' floor of -98, over 24 bits' of -146 |
| Compressor | its curve in 0.5 dB | the curve: [Giannoulis, Massberg and Reiss](https://aes2.org/publications/elibrary-page/?id=16354); the limit ours |
| Dither | no harmonic over the hiss | [Lipshitz, Wannamaker and Vanderkooy](https://hajim.rochester.edu/ece/sites/zduan/teaching/ece472/reading/Lipshitz_1992.pdf) |
| Reverb | echoes dense as noise in 100 ms (HALL 150), no mode 14 dB up | the measure: [Abel and Huang](https://aes.org/publications/elibrary-page/?id=13819); the limits ours |
| Clicks, zips, ripple | -60, -80, -40 dB | ours |
| Colour: consoles, tape, reverb character | none | only a blind comparison at one loudness |

## Fixed, by how easily it was heard

| # | Fault | Before | After | Cost, a 128-sample block (2667 us) |
| --- | --- | --- | --- | --- |
| 0 | 23 factory racks clipped on their way out of the voice | up to 29 dB over the clamp | 0.14 dB | none |
| 0 | Factory racks not levelled (65 of 109): the spread, held 8 s | 23 LU | 10 | none |
| 0 | A filter nobody asked for bends every rack: harmonics on a loud sine | -25 dB | -58 | one filter less a voice |
| 1 | One NaN in a track silenced it, or the mix, until a reload | silent for good (EQ, WIDTH, PLACE, group) | back within a block; other tracks untouched | none seen |
| 2 | A GROUP into a GROUP out of time (comb filter) | +3.0 dB left of two copies that should cancel | -283 dB | none |
| 3 | False tones: EXCITER | -20 dB | -61 | 1.9 to 11 us |
| | DRIVE insert | -22 | -98 | 1.6 to 9.7 |
| | FUZZ (at 44.1 kHz) | -29 (-10) | -69 (-65) | 5.6 to 21 |
| | DRIVE send | -36 | -70 (-61 at 44.1 kHz) | not timed alone |
| | MULTIMODE with drive | -44 | -109 | 1.2 to 12 |
| | AMP | -45 | -67 | 21 to 29 |
| | DIODE CLIP | -54 | -79 | 20 to 33 |
| 4 | EQ short of its curve at the top: 16 kHz shelf, 44.1 kHz | 4.65 dB | 0.44 | none (1.5) |
| | +15 dB bell at 8 kHz, 48 kHz | 2.86 dB | 0.59 | |
| 5 | Peaks over the ceiling: LIMITER insert | 3.01 dB | 0.06 | 2.9 to 13.3 |
| | Main limiter, 48 kHz | 0.23 dB | 0.06 | 7.7 to 12.1 |
| 6 | A sample read far from its pitch: 17 kHz, an octave up | -2 dB (CUBIC, still the default) | -76 (INTERP SINC) | 2.5 to 21 ns a voice a sample |

Fault 6 is worst with one bright sample stretched far. On the factory's sampled piano and strings an octave up,
CUBIC and SINC differ by only -67 and -41 dB: there it hardly matters.

## The voice

What a voice does so that a sound is clean, level and wide. "False tones" are aliases: everything under 20 kHz that is
not a harmonic, in dB against the harmonics.

| What | How it works now | Before | Now |
| --- | --- | --- | --- |
| Hard sync | The restart falls between samples, and it and the wave's own edges are cleaned (`syncedWave` in `src/stellate88/VoiceDsp.h`). A synced saw at C6 | -16 dB | -89 |
| Triangle, and BEND | Every step and corner of the four plain waves is cleaned where it falls (`plainWave`). A triangle at C6; a saw at BEND 80, C6 | -50, -22 | -88, -89 |
| Levels | An operator's level moves in a line, sample by sample (`voiceControl` in `Synth.cpp`). A 300 ms decay on a 196 Hz sine, energy over 1.5 kHz | -57 | -107 |
| DRIVE at 0 | It is clean, and DRIVE brings the curve in, all of it from 16 up (`curve`). LOW 12 on a full-level sine | -25 | -108 |
| UNISON loudness | The voices' sum is divided by the root of its power, WIDTH counted (`unisonOut`). Seven voices against one, WIDTH 100 | -6.9 | 0.0 |
| UNISON sides | Four or more voices are placed so that neither side is sharper: DETUNE 25 at full WIDTH | 30 to 36 cents apart | about 2 |

- **Sync and noise.** NOISE, SUPERSAW, feedback FM and generated tables restart at the right time under sync but keep a
  raw step.
- **LOW 24 still bends a loud sound at DRIVE 0,** by -20 dB. For a clean low-pass use LOW 12.
- **UNISON does not make FM deeper.** An operator that drives another still uses its voices' average.
- **Synced unison beats.** Each copy has its own sync oscillator.
- **The second filter (2ND)** comes after the drive: first filter, PUSH, drive, second filter. One shapes what is
  distorted, the other tames it. It has its own cutoff, resonance, envelope amount and SHAPE, and each can be modulated.
  Three presets use it: Throat bass, Muttering bass and Caged lead.
- **CARDS makes copies wander.** Each goes to a new place every two seconds, up to 10 cents each way at 100 and none at 0
  (`wander` in `VoiceCard.h`). The walk follows the song's clock, so a song renders the same each time.
- **A hard-panned voice is 3 dB louder than one in the middle.**

Ideas not started: a formant wave that stays put, feedback round the two filters, the two filters side by side, and a
gentler curve inside LOW 24. Check it with `build/s88edge` and `build/s88unison`.

The ideas came from reading the source of [Surge XT](https://surge-synth-team.org/), which is GPL 3 or later. **Nothing
was copied:** the code here is our own. Copying any of it would need credit, and could be a problem for an iPhone version.

## Modular

A rack is one voice of a track. Every cord, control ones too, is worked out every sample in 64 bits, at the device's rate, so
no cord zips. 1 on a cord is about 5 V.

| Question | Measured |
| --- | --- |
| Do the makes agree on level? | Yes: every oscillator's jacks are within 4.9 dB of each other, 921 to Eurorack |
| Do the mixers add cleanly? CP3, 984, 995, EAST, EURO, 227 | Yes: each knob is what it says within 0.01 dB, and nothing is added over -164 dB. All are plain sums, none rounds, the CP3 included |
| Two outputs on one MATRIX CABINET line | averaged, as on the real one |
| MATRIX OUTPUT's ceiling | -40 dB of harmonics at half level, -28 at full: a colour, a note at a time |
| Offsets | let through on the cords, as they must be; taken out at 5 Hz as the voice leaves. What is left: -70 dB at most |
| Bass width | bass sides reach +1 dB of the middle at the widest (FIELD CASE BELLS); the Main strip's mono bass folds them |
| False tones at 1.3 kHz and 4 kHz | saw -59, -56; square -59, -64; triangle -87, -84; synced at 1.6, saw -58, -53, square -61, -59; swept by a sine as fast -52, -38; FOLD -56, -47; DRIVE -77, -61; CLIP -72, -61; the OUTPUT's ceiling -94, -71; a ladder driven 4x: a sine -86, -61, a saw -42, -36 |
| A loop | what comes back is one sample old. A mixer fed back is right within 0.02 dB of that. A loop that sings is flat: with a DRIVE in it (0.6 of a sample more) 23 cents at 110 Hz, 86 at 440, 299 at 1.8 kHz |
| Turned up too far | held at 4: it roars and stays finite |
| TRACK IN from another track | one block late (128 samples, 2.7 ms), before that track's fader and mute |
| A rack as a track's effect | 0 samples late, level within 0.02 dB |

**The loop.** A cable that closed one was refused. The choice was one sample of delay, or solving the whole loop every
sample. Solving would tune it right but costs 2 to 4 times the voice by our estimate and may not settle; running the
voice twice as fast halves the error for twice the cost. One sample is enough for feedback in a mixer, the usual use, and a
filter's own resonance is tuned inside the filter. So: one sample, and the docs say how flat.

**Hard curves.** DRIVE, SATURATE, CLIP and FOLD run four times a sample, averaged over each step, and come back 0.6 of a
sample late (`Near` in `Shaper.h`). At 4 kHz they were -24, -70, -28 and -33 dB. The level of a low note is as it was, to 0.001 dB.
Inside an UP the plain curves run. LADDER and POLES, which run twice a sample, now draw the half sample, average their bend
and filter what comes out: 0.55 of a sample late, in tune as before. A cord mixed with its own driven copy is out by that
0.6 of a sample: 3 dB down at 20 kHz, 0.2 at 5.

**An oscillator's corners.** They were rounded over two samples (polyBLEP); now over four, by a curve fitted for it (`Corner`
in `Shaper.h`), and 0.2 of a sample later: 1.2 in all. False tones, under 16 kHz, before and after:

| | 110 Hz | 440 | 1319 | 2217 | 3951 | 7040 |
| --- | --- | --- | --- | --- | --- | --- |
| Saw | -53, -69 | -47, -62 | -42, -59 | -40, -57 | -39, -56 | -33, -53 |
| Square | -55, -70 | -48, -63 | -43, -59 | -40, -57 | -39, -64 | -33, -54 |
| Saw at 1.6, synced | -51, -67 | -45, -61 | -41, -58 | -38, -57 | -39, -53 | -28, -49 |
| Square at 1.6, synced | -51, -67 | -46, -62 | -42, -61 | -42, -57 | -20, -59 | -16, -49 |
| Saw, its pitch moved an octave each way by a sine as fast | -53, -69 | -47, -62 | -43, -54 | -40, -48 | -38, -41 | |
| Saw through a ladder driven 4x | -60, -63 | -48, -51 | -38, -42 | -35, -39 | -32, -36 | -28, -28 |

The tone is the same: harmonics within 0.1 dB to 16 kHz and 0.45 at 20. Tuning and offset are exact as before. A step goes 4% past its
end, so a saw's peak is up to 0.7 dB higher, its loudness not. An oscillator bending its own pitch plays 0.2 to 7 cents nearer
its pitch. It costs 12 ns a sample at a kilohertz, from 11. Two things are as weak as they were, or nearly: a slave synced to a square
(-34, -29), whose edge does not say well where it crossed nought, and a sweep past nought at 4 kHz (-19).

**What holds the driven ladder.** Itself, not the saw: a perfect saw gives -44 and -37 through it. It draws its half samples from five
samples and none to come, which fails over 12 kHz, where a saw still has harmonics and a sine has none. Waiting 0.8 of a sample
more there would give -51 and -44 (tried in the script's copy of the machine, not built).

**A stage for the whole chord.** Each key held is a whole rack, so its mixer and its ceiling act on one note, never on the
chord. That is right for a modular, which has one voice. For a stage that should squash the chord, hang a second rack on the
track as an effect, or use the track's inserts, a group or the glue. No new part is needed.

**Out of a rack, and back.** A rack has its stereo output and four more, AUX OUT, each to a mixer group
([RACKS.md](RACKS.md#other-outputs)). The rack's sound sent out twice, once each way and once upside down, cancels at the Main strip
to -216 dB: with a late insert on the track, on the group, on both or on another track, for a chord and in any block size. With
the delay compensation off it does not cancel. An output nobody has sent anywhere is in the main one, equal to -120 dB. One that
overflows stays out of its group. A DAW send back into a rack is not there. TRACK IN is the one way back, and its block of delay is not made up for: listening to a track is fine, mixing its sound with
the original combs. A rack as an effect has neither problem, so use that.

**In a song.** SMART MIX takes a sound to be at -20 LUFS. The racks now are, held 2 seconds; one that swells for longer goes
up to 4.5 LU over. A new rack of your own is not levelled until `tools/rack_levels.mjs` or the fader does it.

Not measured: slow drift over minutes, a rack whose sound is a model against the clamp, and cost against the number of voices.

## Good enough: leave alone

| What | Number |
| --- | --- |
| A take through a track and the bare Main strip | -152 dB from itself at 44.1, 48 and 96 kHz |
| The default Main strip on a sound it need not touch | -147 dB of harmonics and noise |
| Order of adding; groups at unity | -142, -145 dB |
| Every insert at MIX 0; silence; console, tape and glue at 0 | the same samples |
| Blocks of 64, 480, 512 against 128 | -106 dB |
| PDC on tracks, groups, both and their sends | -283 dB |
| Loudness meter; true-peak meter | 0.07 LU; 0.12 dB |
| EQ noise; EQ swept | -154; -152 dB |
| Compressor against its curve; its ripple at 50 Hz | 0.02 dB; -58 dB |
| A mute's click; a fader ridden | -67; -150 dB |
| A 44.1 kHz take in a 48 kHz engine | noise at -94 to -106 dB |
| Reverb modes; the tail's left against its right | 10 to 12 dB; 0.12 at most |
| 16-bit export of a tone one step high | harmonics no more than 2 dB over the hiss round them; 42 to 46 without dither |

## Still past our limit, all in stages meant to colour

| What | Measured | Limit | |
| --- | --- | --- | --- |
| A rack's saw through a ladder driven 4x, at 1.3 and 4 kHz, false tones | -42, -36 dB | -45 | the ladder's own: see Modular |
| EXCITER, TAPE insert at 44.1 kHz | -58.6, -59.8 | -60 | leave |
| Main limiter, 50 Hz pushed 6 dB over | -38.6 dB of harmonics | -40 | a slower release in the bass; listen first |
| HALL, time until its echoes are dense | 185 ms | 150 | listen first: a slow start may be its charm |
| PLATE, wobble on a held note | -18.8 dB | -25 | less movement; listen first |

## Known limits

- **A DRIVE send is 0.6 of a sample late.** Mixed with its own dry sound it is 1 dB down at 10 kHz and 2.5 at 15. It was 4
  samples late, and made a 24 dB hole at 6 kHz; the shorter curve costs 35 dB of cleanness nobody can hear (-70 dB).
- **A lane or fader moves once a block.** Between blocks it glides, so there is no zip (-120 dB), but a fast move in blocks
  of 128 is not the same as in 32 (-34 dB). Live and export both use 128, so they agree.
- **SMART MIX ends loud, bass-heavy genres up to 2 LU quiet**, at the limiter. BUILD still mixes by the notes, for speed.

## Not measured

Clicks when a voice is stolen. PDC of sidechain keys and of FEED. Mono fold-down of WIDTH and PLACE. Two tones at once
through the drives. False tones in LO-FI, ROTARY and SPRING. The browser's own resampling, if the device's rate is not
the engine's. The wasm build (these are native numbers).

## Next, in order

1. **SMART MIX, by listeners.** It does what it means to; whether its places are the right ones needs ears.
2. **A cleaner driven ladder inside a rack.** The saw into it is clean now (-56 dB at 4 kHz). The half samples the ladder draws are
   not: 0.8 of a sample more of waiting gives 8 dB, and needs a decision on loops that hold a ladder.
3. **Measure the list above**, stolen voices and mono fold-down first.

## Only listening settles

Play each pair blind and at one loudness:

- the clean drives against the old ones: some people like the old grit, and CRUSHER now does that job by choice;
- SINC as the sampler's default;
- the EQ's top, now as bright as its numbers say;
- the racks without the filter behind them, and no longer clipped: cleaner, and less thick;
- HALL's slow start, PLATE's wobble, the limiter's hold on the bass;
- the console and tape colours.
