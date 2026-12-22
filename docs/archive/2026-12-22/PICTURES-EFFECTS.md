# Pictures for the effects

Each effect under `ui/spl/effects` got its picture by reading its code, not its name. The picture is measured
by running the effect's own SPL on a test signal. Two lines in the interface declare it:

    picture taps          # taps, response, transfer, cycle or field; at most one
    handle TIME across    # KNOB and a role: across, up, shade or width; one to three; each role once

Roles as used here:

- taps: across is a time, up is feedback or level, shade is tone.
- response: across is the frequency of the peak or edge, up is resonance or gain.
- transfer: across is where the knee sits (threshold or drive), up is ratio, range, shape or output level.
- cycle: up is depth, width is rate.
- field: across is left to right, up (or width) is width.

The 17 `patch-*.spl` files are node patches (`design.dsp`), not SPL effects. They have no knob or control lines, so
they cannot take a picture or a handle line and are left out.

| Effect | Picture | Handles | Why |
|---|---|---|---|
| amp-tremolo | cycle | DEPTH up, RATE width | A sine wave sets the gain (or treble, or pitch) once a period. |
| autopan | cycle | DEPTH up, RATE width | One trip between the speakers per period, with depth setting how far it goes. |
| band-shuffle | none | | It moves the loudness of each band to another band. No level, curve or place shows that. |
| chaos-vocoder | none | | A vocoder with bands that wander on a logistic map. Its output depends on the carrier and on chaos. |
| chopper | none | | Measured as taps, a click came back only where the dice let it, so SLICE barely moved the picture. Its repeats are chance, not a shape. |
| compressor | transfer | THRESHOLD across, RATIO up | A soft-knee curve, level against level in dB (it remembers level, so a ramp would show its held gain): threshold sets the knee and ratio the slope above it. |
| crusher | transfer | DRIVE across, BITS up | Drive into a soft limit, then rounding to steps. Crush sets how many steps. Hold is in time and is not shown. |
| de-esser | none | | Measured as a response, the one-sample click is too brief to wake its level follower, so the curve stayed flat whatever Frequency and Range said. It reacts to level over time, which no still picture here measures. |
| diffuser | none | | One hit scatters into all-pass echoes 4 to 60 ms long: on the 4-beat grid it is one stem at 0, and none of its smear passes as a tap, so Size and Ring never moved it. Its magnitude is flat, so no response shows it either. |
| diode-wdf | transfer | DRIVE across, LEVEL up | Two diodes clip each half of the wave. Drive moves the knee and Level scales the output. |
| doubler | field | SPREAD width | Spread moves the original left and the delayed copy right: the place hardly leans, the sound widens. |
| drive | transfer | DRIVE across, BITE up | A soft clipper. Bite offsets the curve so one side clips sooner. |
| duck | none | | Only Input B moves it. A test signal on the track's own input shows a flat line. |
| echo | taps | TIME across, FEEDBACK up, TONE shade | Beat-locked repeats, each lower and darker, as in the SPL ECHO picture. The ECHO insert plays its TIME as a division at the song's tempo, so it is measured by PING-PONG's port (`M.FX_PICTURE_BY`). Measured at 16 kHz, so Tone darkens the repeats over its rail. |
| ensemble | cycle | DEPTH up, RATE width | Three delays swept by sines. Depth sets the swing and Rate the speed. |
| ensemble-c | cycle | DEPTH up, RATE width | A slow sweep with a quick vibrato on four delays a side. |
| exciter | response | FREQ across, AMOUNT up | Brightened highs above Frequency are added on top of the dry sound. |
| filter | response | CUTOFF across, RESONANCE up | A resonant low-pass. Its cutoff sweeps around the centre that Cutoff sets. |
| flanger | cycle | DEPTH up, RATE width | A sine wave sweeps a short delay. |
| folder | transfer | DRIVE across, SYMMETRY up | A triangle fold of the gained input. Bias shifts it. |
| folder-2x | transfer | FOLD across, BIAS up | The same fold at twice the rate. |
| formant | response | SIZE across, RES up | Three band-pass peaks. Shift moves them all to the right. Vowel moves them in different directions, so it gets no handle. |
| fuzz-2x | transfer | FUZZ across, BIAS up | A soft clipper with an offset. |
| key-swell | none | | Driven by the track's notes (trackGate), not by the sound. A test signal cannot press a key. |
| line-enhancer | none | | An adaptive predictor. What it passes depends on what it has learnt, so a fixed measurement would mislead. |
| lo-fi | response | TONE across | A narrow speaker band that Tone slides. The hiss and crackle on top are noise. |
| look-comp | transfer | THRESH across, RATIO up | Peak compression with a hard knee, level against level in dB. Look ahead is timing and does not change the curve. |
| lowpass | response | CUTOFF across, RES up | A two-pole resonant low-pass. |
| machine-echo | taps | TIME across, FEEDBACK up | Tape repeats in ms. Tone (1.5 to 15.5 kHz) has no shade handle: most of its range is above what the taps probe hears (8 kHz at most), so the picture would hardly change. |
| noise-gate | none | | Measured as a transfer, the ramp passes zero in a few samples and the 15 ms hold keeps the gate open, so Threshold and Range left the curve unchanged. A gate needs a level-against-level measure, which the probe does not take yet. |
| ota-filter | response | CUTOFF across, RES up | A four-stage low-pass with feedback. |
| ping-pong | taps | TIME across, FEEDBACK up | A click gives repeats on the beat grid. A centred steady tone comes out about level on both sides, so a field picture would show nothing. Tone has no shade handle, for the reason given for machine-echo. |
| plucked-string | response | PITCH across, DECAY up | A comb of peaks at the string's pitch that sharpen as Decay rises. |
| ring-mod | none | | Multiplying by a carrier creates sum and difference frequencies. Gain against frequency cannot show that, and a click gives nothing to measure. |
| smoother | response | BASE across | At rest it is a two-pole low-pass at Base. Sense opens it only when the input changes. |
| sponsor-duck | none | | The dip comes at the end of a 1 to 8 bar phrase, by song position. A click at the song's start shows nothing, and a cycle as long as 4 bars is past what the probe measures (16 beats). |
| stiff-string | response | PITCH across, DECAY up | A comb of partials, with Stiffness pushing the upper ones sharp. |
| string | response | TUNE across, RING up | A comb at the fixed pitch that rings longer as Ring rises. |
| tape | transfer | DRIVE across | Record saturation is its static curve. Wow, hiss and brake change over time and are not shown. |
| trance-gate | cycle | RATE width, DEPTH up | The gate repeats every step, so one period of a steady tone's gain shows a step open and closing. A click measured as taps showed nothing, since the click passes in the first open step. |
| transient | none | | It shapes a hit's envelope against its own followers. A click is one sample, so it came back as one tap at 0 and Time never moved it; no still picture measured here shows an envelope reshaped. |
| tremolo | cycle | DEPTH up, RATE width | Raised-cosine gain, one or more swells a beat. |
| vhs | none | | A noise surface of drift, head ticks, dropouts and hiss. Like VINYL, it has no stable shape to measure. |
| wah | response | POSITION across, Q up | A band-pass peak that hits move up or down from Position. |
| wider | field | WIDTH up | The delayed centre goes to the sides in opposite polarity, so the sound gets wider and stays in the centre. |
| zdf-filter | response | CUTOFF across, RES up | A state-variable filter that blends low, band and high. |
| zdf-ladder | response | CUTOFF across, RES up | A four-pole ladder with resonance. |

## Checked against the parser and the probe

Every line above was read by the real parser (`S88Effect.from` in ui/os/core/spl-effect.js) and refused nowhere. Each
picture was then measured (`S88Effect.probe`) at the effect's defaults and with each handle's knob at 10, 30, 70 and 90:
every picture is non-empty and finite, and every handle's knob changes it at two settings or more. Where it did not,
the declaration was changed (trance-gate: taps to cycle; doubler: SPREAD across to width) or removed (chopper,
de-esser, diffuser, noise-gate, sponsor-duck, transient, and the Tone handles of machine-echo and ping-pong), with the
reason in the table. The review's cases are checked too (tests/picture.test.mjs): a compressor's knee where its
threshold is, a string's lowest tooth at its pitch, WIDER centred and widening, a chorus read once it sounds, a
repeat on the window's end kept, ECHO's Tone shading its repeats.

## Count by picture

| Picture | Effects |
|---|---|
| response | 13 |
| transfer | 9 |
| taps | 3 |
| cycle | 7 |
| field | 2 |
| none | 13 |
| **SPL effects** | **47** |
| patches (no interface lines) | 17 |

## The built-in inserts

The engine's 57 insert types (`M.FX_CUBE`) are C++, not SPL. A built-in has a picture where the probe can run a program
that sounds as it does. That is its port to the DSP-88's microcode (`S88Micro.PORTED`, ui/os/core/micro-ported.js,
written by tools/make_micro_ports.mjs from an SPL twin with `@insert`, and held to the C++ by tests/s88micro.cpp). Its
picture and handles are its twin's (`M.FX_PICTURE`, ui/model.js, one line a type, checked against the twin by
tests/ui/picture-faces.js). Its settings reach the port's knobs in the same order. A list is read across the knob's
whole range. Elsewhere it keeps its SETTING cube as its face.

| Built-in | Face | Why |
|---|---|---|
| ECHO | taps: TIME across, FEEDBACK up | Ported (twin: machine-echo). Tone gets no shade: most of its range is above what the taps probe hears. |
| PING-PONG | taps: TIME across, FEEDBACK up | Ported (twin: ping-pong). |
| FILTER | response: CUTOFF across, RESONANCE up | Ported (twin: filter). Low-pass only: on another mode (band, high) the port is not the insert, so the cube is the face. |
| WAH | response: POSITION across, Q up | Ported (twin: wah). |
| EXCITER | response: FREQ across, AMOUNT up | Ported (twin: exciter). |
| FORMANT | response: SIZE across, RESONANCE up | Ported (twin: formant). |
| LO-FI | response: TONE across | Ported (twin: lo-fi). |
| DRIVE | transfer: DRIVE across, BITE up | Ported (twin: drive). |
| CRUSHER | transfer: DRIVE across, BITS up | Ported (twin: crusher). |
| COMPRESSOR | transfer: THRESHOLD across, RATIO up | Ported (twin: compressor). Measured against its own input; the picture does not show a KEY it listens to. |
| TAPE | transfer: DRIVE across | Ported (twin: tape). |
| TREMOLO | cycle: DEPTH up, RATE width | Ported (twin: amp-tremolo). |
| AUTOPAN | cycle: DEPTH up, RATE width | Ported (twin: autopan). |
| ENSEMBLE | cycle: DEPTH up, RATE width | Ported (twin: ensemble). |
| FLANGER | cycle: DEPTH up, RATE width | Ported (twin: flanger). |
| DOUBLER | field: SPREAD width | Ported (twin: doubler). |
| WIDER | field: WIDTH up | Ported (twin: wider). |
| TRANCE GATE | cube | Ported, but the port's steps are all open: the insert's own sixteen steps (`insert.gate`) are not in it, so a picture would show a gate the insert does not play. Its steps are drawn under the face. |
| CHOPPER, DE-ESSER, NOISE GATE, TRANSIENT, SPONSOR DUCK, RING MOD, VHS, VINYL | cube | Ported, but their twins have no picture, for the reasons in the table above. |
| FUZZ, HARMONIZER, VOCODER, SPRING, ROTARY, SPACE, RESONATOR, HALL, PLATE, ROOM, GATED, SHIMMER, REVERSE, TAPE ECHO, PHASER, PING-PONG II, MAIL ECHO, LAUGH TRACK, AUTO-TALENT, SHOEBOX, MULTIMODE, CONVOLVER, FIR ECHO, BBD, HALL 16, TANK, CLOUD, MULTIBAND, LIMITER, FREQ SHIFT, DIODE CLIP, GRANULAR | cube | Not ported: no program the probe can run sounds as the insert does. Drawing them from their settings would not show what they do. A twin of the same name (fuzz-2x, diode-wdf, look-comp) is a different effect, not a port. |
