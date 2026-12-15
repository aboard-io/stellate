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
- field: across is left to right, up is width.

The 17 `patch-*.spl` files are node patches (`design.dsp`), not SPL effects. They have no knob or control lines, so
they cannot take a picture or a handle line and are left out.

| Effect | Picture | Handles | Why |
|---|---|---|---|
| amp-tremolo | cycle | DEPTH up, RATE width | A sine wave sets the gain (or treble, or pitch) once a period. |
| autopan | cycle | DEPTH up, RATE width | One trip between the speakers per period, with depth setting how far it goes. |
| band-shuffle | none | | It moves the loudness of each band to another band. No level, curve or place shows that. |
| chaos-vocoder | none | | A vocoder with bands that wander on a logistic map. Its output depends on the carrier and on chaos. |
| chopper | taps | SLICE across | A click comes back one or two slices later. The slice is the spacing. Chance is a probability, not a height. |
| compressor | transfer | THRESHOLD across, RATIO up | A soft-knee static curve: threshold sets the knee and ratio sets the slope above it. |
| crusher | transfer | DRIVE across, BITS up | Drive into a soft limit, then rounding to steps. Crush sets how many steps. Hold is in time and is not shown. |
| de-esser | response | FREQ across, RANGE up | A loud signal loses up to Range above the high-pass at Frequency. |
| diffuser | taps | SIZE across, RING up | One hit scatters into all-pass echoes. Size stretches them and Ring feeds them back. |
| diode-wdf | transfer | DRIVE across, LEVEL up | Two diodes clip each half of the wave. Drive moves the knee and Level scales the output. |
| doubler | field | SPREAD across | Spread moves the original left and the delayed copy right. |
| drive | transfer | DRIVE across, BITE up | A soft clipper. Bite offsets the curve so one side clips sooner. |
| duck | none | | Only Input B moves it. A test signal on the track's own input shows a flat line. |
| echo | taps | TIME across, FEEDBACK up, TONE shade | Beat-locked repeats, each lower and darker, as in the SPL ECHO picture. |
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
| look-comp | transfer | THRESH across, RATIO up | Peak compression with a hard knee. Look ahead is timing and does not change the curve. |
| lowpass | response | CUTOFF across, RES up | A two-pole resonant low-pass. |
| machine-echo | taps | TIME across, FEEDBACK up, TONE shade | Tape repeats in ms, each darker. |
| noise-gate | transfer | THRESHOLD across, RANGE up | Below the threshold the level drops by Range. |
| ota-filter | response | CUTOFF across, RES up | A four-stage low-pass with feedback. |
| ping-pong | taps | TIME across, FEEDBACK up, TONE shade | A click gives repeats on the beat grid. A centred steady tone comes out about level on both sides, so a field picture would show nothing. |
| plucked-string | response | PITCH across, DECAY up | A comb of peaks at the string's pitch that sharpen as Decay rises. |
| ring-mod | none | | Multiplying by a carrier creates sum and difference frequencies. Gain against frequency cannot show that, and a click gives nothing to measure. |
| smoother | response | BASE across | At rest it is a two-pole low-pass at Base. Sense opens it only when the input changes. |
| sponsor-duck | taps | LENGTH across, DEPTH up | The level drops for the last beats of a phrase on the beat grid. |
| stiff-string | response | PITCH across, DECAY up | A comb of partials, with Stiffness pushing the upper ones sharp. |
| string | response | TUNE across, RING up | A comb at the fixed pitch that rings longer as Ring rises. |
| tape | transfer | DRIVE across | Record saturation is its static curve. Wow, hiss and brake change over time and are not shown. |
| trance-gate | taps | RATE across, DEPTH up | Gate steps on the beat grid. Depth sets how far each closed step drops. |
| transient | taps | SPEED across, ATTACK up | The gain over time after a hit. Time scales the followers and Attack lifts the front. |
| tremolo | cycle | DEPTH up, RATE width | Raised-cosine gain, one or more swells a beat. |
| vhs | none | | A noise surface of drift, head ticks, dropouts and hiss. Like VINYL, it has no stable shape to measure. |
| wah | response | POSITION across, Q up | A band-pass peak that hits move up or down from Position. |
| wider | field | WIDTH up | The delayed centre goes to the sides in opposite polarity, so the sound gets wider and stays in the centre. |
| zdf-filter | response | CUTOFF across, RES up | A state-variable filter that blends low, band and high. |
| zdf-ladder | response | CUTOFF across, RES up | A four-pole ladder with resonance. |

## Count by picture

| Picture | Effects |
|---|---|
| response | 14 |
| transfer | 10 |
| taps | 8 |
| cycle | 6 |
| field | 2 |
| none | 7 |
| **SPL effects** | **47** |
| patches (no interface lines) | 17 |
