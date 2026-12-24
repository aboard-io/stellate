# What Surge XT teaches

Surge XT is a free synthesizer with an unusually good sound. This compares its oscillators, its mixing and its gain
staging with ours. Everything about Surge comes from its source (`main` at `99b9d86`, 23 December 2026) or its
[manual](https://surge-synth-team.org/surge-xt/manual/technical-reference/), with the file named. Our numbers come from
our own engine at 48 kHz. We did not build or measure Surge, so there are no measured numbers for it here.

**The short answer.** Surge sounds good for three reasons. Nothing in a voice is allowed to make a false tone, even hard
sync. Every gain moves smoothly, sample by sample. And a sound stays about as loud when you make it thicker. We were
already as good or better on plain waves and everywhere after the voice. We were behind on sync, moving levels,
unison, triangles and BEND, and no filter of ours could be clean. All of that is now fixed, and a sound can have two
filters with the drive between them.

"Aliasing" is false tones that are not in the note: here, everything under 20 kHz that is not a harmonic, in dB against
the harmonics. Lower is cleaner.

## The lessons, most audible first

### 1. Hard sync must be clean: done

**Surge.** The Classic oscillator treats each restart as one more edge and places it between samples
(`ClassicOscillator.cpp`). Modern does it more simply, and its own comment says so: the sync "can be a bit aliasy"
(`ModernOscillator.cpp`).

**Stellate, before.** The synced operator restarted on the nearest sample, with a raw step. **Now** it restarts between
samples, and the restart and the wave's own edges are cleaned (`syncedWave` in `src/stellate88/VoiceDsp.h`).

| Synced 7.3 semitones up | C2 | C4 | C6 | C7 |
| --- | --- | --- | --- | --- |
| Saw, before | -31 | -22 | -16 | -13 |
| Saw, now | -90 | -89 | -89 | -90 |
| Pulse, before | -31 | -22 | -15 | -13 |
| Pulse, now | -89 | -89 | -89 | -90 |
| Sine, before | -49 | -35 | -23 | -17 |
| Sine, now | -89 | -89 | -88 | -78 |
| Triangle, before | -32 | -23 | -17 | -14 |
| Triangle, now | -88 | -70 | -56 | -47 |

It covers sine, triangle, saw, pulse, most library waves, FM without feedback, phase distortion and stored tables.
Noise, SUPERSAW, feedback FM and generated tables restart at the right time but keep a raw step.
**Cost:** eight synced voices went from 3.1% to about 3.7% of a core. Other sounds pay nothing.

### 2. Levels must move every sample: done

**Surge.** Mixer levels, filter gain, drive, feedback and output all go in a line, sample by sample (`SurgeVoice.cpp`,
`QuadFilterChain.cpp`). FM2 moves pitch the same way, so that it "doesn't put sidebands at the block rate"
(`FM2Oscillator.cpp`).

**Stellate, before.** An operator's level changed once every 16 samples. A fading note was a staircase, with a faint
buzz at 3 kHz. **Now** it goes in a line (`voiceControl` in `src/stellate88/Synth.cpp`). A note still starts at once,
and a chip voice still steps, as the chip did.

| A 196 Hz sine: energy over 1.5 kHz | Before | Now |
| --- | --- | --- |
| Decay, 100 ms | -47 | -90 |
| Decay, 300 ms | -57 | -107 |
| Attack, 100 ms | -60 | -97 |
| LFO on the level, 60 | -85 | -128 |

You hear it on low, plain sounds with a short decay and no filter. A bright sound hides it. **Cost:** too small to
separate from the noise of the timing.

### 3. A filter should be able to be clean: done

**Surge.** The waveshaper is off unless chosen (`QuadFilterChain.cpp`). Many of its filters do bend a loud sound, and
the manual says to use Pre-Filter Gain to choose how much.

**Stellate, before.** Any filter also ran the drive's curve, even with DRIVE at 0. **Now** DRIVE 0 is clean, and DRIVE brings
the curve in: all of it from 16 up, where every sound is as it was (`curve` in `src/stellate88/VoiceDsp.h`). The harmonics
a wide open LOW 12 adds to a full-level sine:

| DRIVE | 0 | 4 | 16 |
| --- | --- | --- | --- |
| Before | -25 dB | -23 | -18 |
| Now | -108 dB | -36 | -18 |

- **LOW 24 still bends a loud sound at DRIVE 0,** by -20 dB here. Its resonance is held by a curve inside it. For a clean
  low-pass, use LOW 12.
- **The sounds we had.** 184 of our sounds have a filter and DRIVE 0. They are cleaner now, most of all the organs and FM pads,
  whose peaks were being flattened. Each is level again at -20 LUFS, and each song's tracks are within about 1 dB.
- To have an old sound back, turn DRIVE to about 10.

### 4. Thicker should not mean quieter: done

**Surge.** Unison voices are divided by the square root of their number, so the loudness holds
(`OscillatorDriftUnisonCharacter.h`).

**Stellate, before.** They were divided by their number. **Now** their sum is divided by the root of its power, which counts
WIDTH too, because our pan makes a voice at one side louder than one in the middle (`unisonOut` in
`src/stellate88/VoiceDsp.h`). A saw in unison against the same saw alone, in dB:

| Unison voices | 2 | 4 | 7 | 8 |
| --- | --- | --- | --- | --- |
| WIDTH 0, before | -3.0 | -6.0 | -8.5 | -9.1 |
| WIDTH 100, before | 0.0 | -4.1 | -6.9 | -7.6 |
| Any WIDTH, now | 0.0 | 0.0 | 0.0 | -0.1 |

- **What modulates is as before.** An operator that drives another, or feeds back into itself, still uses the voices'
  average, so UNISON does not make FM deeper.
- **The start of a note.** FM voices all began together, up to 7 dB too loud at first; some modelled ones began spread so evenly that
  they cancelled, up to 11 dB too quiet. Both now start within about 1 dB of the loudness they settle at.
- **The sounds we had.** The presets' and songs' unison operators had their LEVEL lowered to match, so each keeps its
  loudness, its balance and how hard it drives the filter. A filter adds a little distortion to a loud sound (lesson 3),
  so a big unison through one comes out 1 to 2 dB under a single voice.

### 5. Unison should be even on both sides, and beat when synced: done

**Surge.** Detuned voices alternate left and right as they go sharp (`OscillatorDriftUnisonCharacter.h`). In hard sync
each has its own detuned master, so they drift against each other (`ClassicOscillator.cpp`).

**Stellate, before.** Flat voices were on the left and sharp ones on the right, and synced voices all restarted
together. **Now** four or more voices are placed so that neither side is sharper: with DETUNE 25 at full WIDTH, the
sides were 30 to 36 cents apart and are now within about 2. Two or three voices cannot be balanced, so every second operator swaps its sides.
Each synced voice has a master of its own, and a synced saw with three voices now beats, its loudness moving by 1 dB where it
moved by 0.3.

### 6. Put the drive between two filters: done

**Surge.** A voice has two filters in eight arrangements. In the serial ones the waveshaper stands between them, with
gain before and after, so one filter shapes what is distorted and the other tames it (`QuadFilterChain.cpp`).

**Stellate, before.** One filter, with the drive before it. **Now** a sound may have a second filter. Turned on, the order is
first filter, PUSH, drive, second filter. The second has its own cutoff, resonance, envelope amount and SHAPE, and each can be
modulated. In the Studio it is **2ND**, under the filter's knobs.

- **It does what it should.** A saw closed down to its first partials, then driven, has the rest back at -26 dB; with the one
  filter, -46. A driven sine's harmonics are -12 dB, and -45 with the second filter closed on the note.
- **Not taken:** Surge's parallel, stereo and ring arrangements, and feedback round the filters.
- **Three presets use it:** Throat bass, Muttering bass, Caged lead.
- **Cost:** 2.7% of a core for eight four-saw voices, against 2.6% with one filter and drive. ACID 24 and the library's types cost more, as they do in the first filter.

### 7. Clean the last raw corners: done

**Surge.** Modern's triangle is made by the same clean method as its saw (`ModernOscillator.cpp`).

**Stellate, before.** Our triangle was drawn plainly, and BEND's edges were cleaned for the wrong speed. **Now** the four plain
waves clean every step and corner where it falls, bent or not (`plainWave` in `src/stellate88/VoiceDsp.h`).

| Aliasing | C2 | C4 | C6 | G7 |
| --- | --- | --- | --- | --- |
| Triangle, before | -87 | -69 | -50 | -35 |
| Triangle, now | -88 | -88 | -88 | -93 |
| Saw, BEND 80, before | -39 | -29 | -22 | -17 |
| Saw, BEND 80, now | -89 | -89 | -89 | -90 |
| Pulse, BEND 80, before | -36 | -25 | -19 | -14 |
| Pulse, BEND 80, now | -90 | -90 | -89 | -89 |
| Sine, BEND 80, before | -85 | -65 | -46 | -31 |
| Sine, BEND 80, now | -89 | -88 | -85 | -53 |

BEND on a table or a library wave is as it was. The chip waves (triangle AND saw) are raw on purpose. **Cost:** nothing
on low notes; a high triangle now costs about what a saw does.

### 8. Drift should wander: done

**Surge.** Each unison voice has its own slow, smoothed random walk in pitch (`OscillatorDriftUnisonCharacter.h`).

**Stellate, before.** The copies of a unison kept a fixed distance apart, so they beat in a pattern that came round. **Now**
each copy goes to a new place every two seconds, smoothly (`wander` in `src/stellate88/VoiceCard.h`). CARDS sets how far: 10 cents
each way at 100, and 1.5 at 15, where it starts. At CARDS 0 nothing moves.

- A song still renders the same each time, because the walk follows the song's clock.
- An instrument model's own copies, such as a string section's, do not take part.

### 9. Leave these

- **Running the whole voice at twice the rate** (`globals.h`, `OSC_OVERSAMPLING = 2`). It roughly doubles the cost. We
  clean each edge instead, and use a higher rate only where needed.
- **The character filter,** a gentle bright or warm tilt on an oscillator. Our EQ does it.
- **Clipping at +18 dBFS** after each scene, its effects and the output (`SurgeSynthesizer.cpp`). It is a safety net
  against runaway patches. Our output guard and limiter do that job.
- **Its pan curve.** The source says "These pan laws are bad so don't port them" (`basic_dsp.h`).

## The oscillators, one by one

| Surge | How it stays clean | Beside ours |
| --- | --- | --- |
| Classic | A clean pulse at each edge, added up into the wave | Our saw and pulse do the same job, at -88 dB or better |
| Modern | The wave is worked out twice integrated, then differenced at the pitch of that very sample | Holds up under fast FM. Ours needs no difference, so has no loss at the top |
| Wavetable | A clean edge at every step of the table | A table with few steps keeps its buzz on purpose; the manual calls this harmonic aliasing. Ours reads smaller tables as the note rises |
| Window | A table read inside a window, for formants that stay put | We have no direct equal. Worth a look as a new wave |
| Sine, FM2, FM3 | Only the doubled rate; the manual says Sine does alias a little | Our FM also runs its feedback at 2x |
| String | Two delay lines, with an optional higher rate | Our strings are full models |
| S&H Noise | Clean edges at random heights | We have one too, and nine other noises; its steps are not cleaned |
| Alias | Dirty on purpose: 8-bit, no cleaning | Our chip voices |
| Twist | Mutable Instruments' engines, run at 48 kHz and converted | No one equal; our operator types and racks cover much of it |

## Where levels stand

| Place | Surge | Stellate |
| --- | --- | --- |
| Operator level | The knob cubed, so the low end is fine-grained | The knob as it is |
| Many notes | Not turned down | Not turned down: 1, 2, 4 and 8 saws peak at -14.9, -10.0, -4.7 and -0.7 dBFS |
| Voice output | Halved, and doubled again coming down from 2x | Times 0.3 |
| Hard pan of a voice | About as loud as the centre | 3 dB louder than the centre |
| Peaks | Clipped at +18 dBFS, or 0, or not at all | No clipping before the master, whose limiter judges at 8x |
| Presets alike in loudness | Nothing in the code we read does this | Levelled by measurement to one target (`tools/level_presets.cpp`) |

## Where we are as good or better

- A saw or pulse at any pitch: -88 dB or better, with nothing lost at 15 kHz.
- Everything after the voice: a clean path at -152 dB, tracks kept in time, a true-peak limiter
  ([SIGNAL-CHAIN.md](SIGNAL-CHAIN.md)).
- Presets levelled to one loudness, and SMART MIX, which listens. The first two changes above moved no preset by more than
  0.1 LU.
- Moving through a wavetable: already smooth, sample by sample.

## What to do next

The list is done. What is left are smaller ideas, none of them started:

- **A formant wave that stays put,** like Surge's Window oscillator (see the table above).
- **Feedback round the two filters,** and the two side by side instead of one after the other.
- **LOW 24 at DRIVE 0** still bends a loud sound (lesson 3). A gentler curve inside it would help.

## Licence

Surge XT is GPL, version 3 or later, and its `sst-basic-blocks`, `sst-filters`, `sst-waveshapers` and `sst-effects`
libraries are GPL 3 too. **Nothing was copied:** the code here is our own, made from the ideas. Copying any of it would
need credit, and could be a problem for an iPhone version.

## Check it

    cmake --build build --target s88edge && build/s88edge    # aliasing, sync, moving levels, SIMD against scalar
    cmake --build build --target s88unison && build/s88unison # unison: loudness, sides, synced voices, drift

The polyphony findings came from a throwaway probe; no test holds them.
