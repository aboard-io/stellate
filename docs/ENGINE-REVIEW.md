# STELLATE 88: the engine, reviewed (roadmap 7)

A critical review of the ISD-88, the DSP-88, the MXA-88 desk, SMART MIX and the singer, written before any of them
changes. Each section says how the thing works today, what is wrong or fragile, what to change, what the change does to
the sound (which goldens move) and to the CPU, and how to check it. File:line references are to branch `s88-review` at
1de3b4a.

**How it was measured.** Apple M1 Ultra, one core per measurement, the native Release build (`-O3`, no LTO, as
`cmake --build build` makes it), 48 kHz, 512-sample blocks. Small throwaway programs linked against
`build/libs88_engine.a` (not committed) timed the renders, the SMART MIX call, a preset's render and the reverbs'
impulse energy; `sample(1)` profiled a render of RIVER, AFROBEAT BAND and TRANCE GATE. Numbers that are estimates, or
claims from the literature quoted from memory, say so.

---

## 0. The changes argued for, ranked (value against risk)

**Superseded in part (Paul, 2026-12-09 and 2026-12-10):** SMART MIX does not render, measure or simulate; it works
from the notes' ranges and the parts' roles (spec 17, rebuilt 2026-12-10). Changes 2 and 6, and 4.4, are moot: the
model, the meter and the fitted tables they were about are gone.

| # | change | sound | CPU / memory | risk |
|---|---|---|---|---|
| 1 | SMART MIX: fix the dynamics-insert estimate that leaves FIFTY HERTZ's bass 5.6 LU under its target, and add the missing test: apply the ops, render, measure | none (a mix tool) | none | low |
| 2 | SMART MIX measures what is cheap to measure (a patch's reference loudness, a reverb's energy, an insert's gain), memoised by fingerprint, and keeps arithmetic only for the notes; the fitted tables and the per-preset trims go, and with them the refits | none; SMART MIX's answers change | +50 to 400 ms on a first call, nothing on later ones | medium |
| 3 | One home for the constants two places share: the role offsets (three copies), the send return's 1.4 and the master's 1.3, the echo feedback scales, OP_COST (C++ and model.js) | none | none | low |
| 4 | **Made 2026-12-08 (`opWave`, VoiceDsp.h).** The operator's sample code once: the SIMD path's `laneWave` is a hand copy of the reference's operator code; make both call one inline function | none (bit-exact) | none | low |
| 5 | **Made 2026-12-08 (817ed17); Paul listened to the before and after: "They all sound good".** The singer: test the pitch against the singer's own F0 (ground truth) and the tracker only for what the ear hears; fix the tracker's decimation and stop folding octaves; then retune vibrato extent, flutter and drift from the literature, by listening | VOICE presets and the sung demos move (step 3 only) | none | medium |
| 6 | **Made 2026-12-08 (`reverbEnergyDb`, SmartMix.cpp: the table was the impulse at DAMPING 50, plus 9 dB; the 9 dB kept as `REVERB_ESTIMATE_DB`).** The DSP-88's reverb energy computed from the program (an impulse at set time, off the audio thread) instead of a table measured at one damping | none | ~ms per setting change, off the audio thread | low |
| 7 | Cheap bit-exact CPU and memory work: StripEq's static-coefficient path; insert programs' memory allocated when chosen (53 MB prepared at 48 kHz, 127 MB at 96 kHz today) | none | StripEq ~3.5% of a render to ~1%; memory down by an amount to measure | low |
| 8 | **Made 2026-12-08 (`Engine::keyTap`).** The MXA-88 key bus: a declared key tap per track with its consumers listed, instead of one buffer and a mask that two features both write into | none | none | low |
| 9 | **Made in part 2026-12-08 (the flag, the comparison; the cause of a -52 dB gap open).** Floating-point contraction made explicit (`-ffp-contract`), and a native-against-wasm render compared within a tolerance | all goldens move once, if contraction is turned off | small | medium |
| 10 | The ISD-88 slot model: a per-voice slot for the filter and the DAC's grit, if Paul wants the budget to track real cost; SIMD across unison for MONO and LEGATO tracks, measured first | none for the first; goldens move for the second (summation order) | the second: a MONO supersaw lead ~2-3x faster (estimate) | design call |

1 and 3 are an afternoon each. 2 is the answer to Paul's question (below, 4.4): rendering a whole song is not fast
enough to replace the model on a click, but rendering *the parts the model guesses at* is, and those are exactly the
parts that drift after every engine change.

---

## 1. The ISD-88: the voice

### 1.1 How it works today

- A track has 8 voices (`numVoices`, Model.h:19), a voice 4 operators (`numOps`), an operator up to 8 unison copies
  (`inc[4][8]` in VoiceBlock). Ten operator kinds sit in one enum (`OpType`, Model.h:24): OFF, OSC, FM, TABLE, PD,
  PLUCK, SAMPLE, VOICE, DRUM, MANGLE. MANGLE makes no sound: it is a reference to a whole layer (a `Patch` copy with
  its own mangles, `OpLayer`, Model.h:355) and is turned into OFF in the parent patch when the song loads
  (Model.cpp:200-203).
- Each voice runs a control block every 16 samples (`CTL`, EngineImpl.h:17): `voiceControl` (Synth.cpp:565) works out
  envelopes, LFOs, routes and every operator's constants into a `VoiceBlock`; `voiceSamples` (Synth.cpp:1036) runs the
  samples. Inside the sample loop, for every operator of every sample, the kind is dispatched by an `if` chain
  (VOICE 1096, PLUCK 1101, DRUM 1120, then a unison loop with SAMPLE 1124, the noise kinds, FM with feedback 1164,
  and a `switch` over FM, PD, TABLE 1195 and the OSC waves), then the ring and sync tricks, then the DAC's word clock,
  bits, crush, drive, filter and level, per sample.
- SIMD (VoiceSimd.cpp): four voices of one POLY track in four lanes, when the patch is `groupable` (VoiceSimd.cpp:23:
  no ACID filter, no driver, no sync or ring, only OSC/FM/TABLE/PD/SAMPLE) and each voice `laneable` (38: every SAMPLE
  operator loops forwards). Kinds the lanes do not share (tables, PD, FM feedback, the AND-ed waves, noise, samples)
  run a lane at a time through `laneWave` (VoiceSimd.cpp:153), "the reference's code, word for word". Lanes are used
  only on POLY tracks (Engine.cpp:613); MONO, LEGATO and DRUMS tracks always run the reference.
- The cost model (spec 22.2; Model.cpp:155-172): a fixed slot price per kind (OSC 1, FM 1, PD 1, PLUCK 2, SAMPLE 2,
  DRUM 2, TABLE 3, VOICE 6 a singer), times unison or singers, plus one for sync, ring or a driver; a pool of 256
  slots (512 EXPANDED). The same table is written again in ui/model.js:124 and 141.

Where the time goes (a render of RIVER, AFROBEAT BAND, TRANCE GATE; 5,793 samples of the profiler): SIMD voices
(`renderGroup`) 21%, reference voices (`voiceSamples`) 20%, `voiceControl` 10%, the DAC (`Converter::process`) 8.6%,
the choir (glottis, Klatt, run, control) about 9%, `Reverb::process` 3.9%, `StripEq::process` 3.5%, the master 3.1%,
the track strips 2.3%, `log10f` 1.2%.

### 1.2 What is wrong or fragile

1. **The operator code exists twice.** `laneWave` (VoiceSimd.cpp:153-246) is a copy of the reference's operator body
   (Synth.cpp:1124-1238), about 95 lines. The comments promise "word for word"; nothing enforces it but the goldens,
   which only catch a divergence that a preset or demo song happens to exercise in lanes. There is already one
   difference that is safe only by a coupling elsewhere: the reference reads the wave from `blk.wave[k]`
   (Synth.cpp:1072; a driver may change it, Synth.cpp:901), `laneWave` from `o.wave`. That is right only because
   `groupable` refuses driven patches (VoiceSimd.cpp:25). The SAMPLE branch is also not the same code: `laneWave`
   skips the one-shot and reverse cases because `laneable` excludes them. A future change to a wave (a new library
   wave, a BLEP fix) made in one place and not the other changes the sound of POLY chords and not of MONO lines.
2. **The per-sample dispatch.** Every operator of every sample walks the kind `if` chain, the `tricks` tests, the
   `ring` tests twice (Synth.cpp:1235-1236 repeat the kind test for VOICE, PLUCK and DRUM) and a `switch` on the wave.
   The branch predictor copes (the pattern is the same for 16 samples), so this costs less than it looks; the real cost
   is that nothing can vectorise across samples. I would not restructure this for speed without measuring a prototype
   first (see 10).
3. **The axis SIMD was put on.** Lanes run across *voices*, so they help only when at least two voices of one patch
   sound at once on a POLY track. A MONO supersaw lead or an 8-unison pad played as one held note gets no SIMD at all,
   though its 7 or 8 unison copies are the most regular work in the engine. And one-shot samples (most kit-like SAMPLE
   patches, 82 of the 243 factory patches are SAMPLE-only) never qualify.
4. **The slot model is not a CPU model, and says so only implicitly.** Measured per factory patch (8 voices held 2 s,
   ns per voice-sample against `patchCost`), the correlation is 0.82, but the price of a slot varies 40-fold: FM SAX,
   TINE EP and FM BELL cost about 1.5 ns a slot, PULSE LEAD and the 303 family 35 to 48 ns for their one slot (the
   ACID filter and the per-voice drive run the reference path whatever the operators). The per-voice part (filter,
   drive, DAC grit, control block) is free in the model and is most of a cheap patch's cost. That is defensible as
   fiction (spec 22.2 prices microcycles on a 1988 DSP), but then no one should read `Status::slots` as a CPU meter.
   Real worst case is bounded anyway by 64 voices.
5. **MANGLE is not an operator kind.** It occupies an operator socket and an `OpType` value, is turned into OFF at
   load, and carries a whole `Patch` per layer. Every switch over `OpType` has to remember it (OP_COST 0, SmartMix's
   context table, the screens). The behaviour (spec 30) is sound; the representation is a layer pretending to be an
   operator. Changing it is a song-format change and not worth doing for its own sake; note it for roadmap 5.
6. **Two implementations kept equal by hand.** OP_COST and `patchCost` (Model.cpp:155-172 and ui/model.js:124-150),
   `readLayers` and `M.opLayers`, the fold (Fold.cpp and ui/os/doc/fold.js, at least with fixtures). The engine already
   exports one of its tables to the screen (`manglesTableJson`, Mangles.h); the cost table should go the same way.
7. **Magic gains.** The operator's output is scaled by 2.2 (`outv[k] = outm * 2.2f`, the ring input `/ 2.2f`), a
   SAMPLE's FM by 0.04, a PLUCK's excitation by 0.25, the voice by `vlev * 0.3`. Each is a calibration of one thing
   against another; they are commented where they appear but not named, and SMART MIX's fitted constants absorb them.

### 1.3 Proposed changes

- **(4) One operator body.** Move the shared body (from the noise kinds to the sub-oscillator, and the looping-forward
  SAMPLE read) into one `inline float opSample(...)` in VoiceDsp.h, taking the wave as an argument; `voiceSamples`
  and `laneWave` both call it. `laneWave` keeps only what is genuinely lane-specific. Bit-exact by construction: the
  same expressions in the same order.
  - Sound: none. Goldens: none move. CPU: none (it inlines).
  - Verify: `s88golden` unchanged; `s88dests` (SIMD equals scalar) unchanged; a new check in `s88osc` that renders
    every OSC wave, PD shape and a TABLE through a POLY chord (lanes) and a MONO line (reference) and compares a
    voice's output sample for sample.
- **(3, part) OP_COST exported.** `Studio::call("tables")` (or the existing tables export) returns OP_COST and the
  special cases; model.js reads it instead of declaring it. Sound: none. Verify: tests/ui kernel tests, wasm.test.mjs.
- **(10) Design calls for Paul, not to do unasked:**
  - a slot for the voice's filter and one for the DAC's grit (bits, rate, crush), so a 303 costs what it costs and the
    pool says something about the CPU; the demos' pool peaks (spec 22.2) would rise and RIVER (peak 251) would no
    longer fit 256. Measure with `build/s88budget` before proposing numbers.
  - SIMD across unison copies (two f4 for eight copies) instead of across voices, at least for MONO and LEGATO tracks.
    The unison sum is sequential today (`sumL += w * (1 - pp)`), so lanes summed at the end change the rounding: every
    preset with unison > 1 moves in the goldens, by about -140 dB. Prototype on one wave first and measure; my estimate
    of 2-3x for a MONO supersaw is an estimate. Paul's rule (memory, 2026-12-05) is bit-exact speed-ups unless he says
    otherwise, so this needs his yes.
    *Measured 2026-12-09 (Paul said yes): 58 ns of 390 a sample for an 8-unison SUPERSAW held alone; at most 10% to win
    there and a few ns on the demo songs. Not built (ROADMAP-DONE 7).*

---

## 2. The DSP-88: the send chain and the pack

### 2.1 How it works today

- Three send slots (`numFx`, Model.h:20), run in the song's order (`fxOrder`), each slot's output fed forward into the
  next slot that is on, by its FEED (moved by routes and lanes: their moves add), every slot's RETURN into the mix at
  `ret / 100 * 1.4` (Process.cpp:344-392). The master fader is `master / 100 * 1.3` (Process.cpp:400).
- `FxSlotProc` (Fx.cpp:44) owns every program's state: a Reverb, an Echo, a Reverse, a Spring, a Harmonizer, a
  Rotary, a Dimension, a Resonator, the old ensemble and flanger lines, all allocated in `prepare` whatever the slot
  plays.
- The pack (FxPack.h: the header says "Fifteen programs"; spec 37's title says 14, VINYL came after) runs each program
  as a class an insert runs on a track and, for five of them, a send slot runs on its bus. A send program as an insert
  (HALL .. PHASER) runs on its own `FxSlotProc`, handed from the UI thread through an atomic `spare` pointer
  (Insert.cpp:47-53, 431).
- Two enums describe the same programs: `FxType` (Model.h:47) and the tail of `InsertType` (Model.h:58-64), joined by
  `insertSendFx` and `insertPackFx`, and by ranges ("whose code takes every type from HARMONIZER on").
- The reverbs' wet levels are constants per type in `Reverb::set` (Reverb.cpp:79-110: 0.80, 0.44, 1.25, 0.77, 0.717,
  and rev C's 0.74), chosen so the types sit together. SMART MIX holds a second, measured copy of what they come to:
  `reverbEnergyDb` (SmartMix.cpp:991-1002), eleven points per type against SIZE alone, plus a 9 dB correction "against
  the measured: over 16 styles".

### 2.2 What is wrong or fragile

1. **The reverb energy table knows one damping.** Measured here (an impulse into `Reverb`, its 12-second output's
   energy, rev B): the table's HALL at SIZE 20 and 80 (-16.1, -13.4 dB) is exactly the HALL at DAMPING 50; at
   DAMPING 100 the same sizes give -18.9 and -15.0, 2.8 and 1.6 dB less; PLATE at SIZE 20 falls 2.9 dB, SHIMMER 3.3. So
   SMART MIX's estimate of a dark reverb's return is up to 3 dB high. Rev C's SHIMMER (its own wet and amount), the
   SHIMMER amount and WIDTH are not in the table either, and a SPRING is read "as a hall of its LENGTH". No test
   compares the table with the DSP: change a `wet` in Reverb.cpp and SMART MIX is silently wrong until the next refit.
2. **Constants restated across files.** The return's 1.4 appears in Process.cpp and three times in SmartMix.cpp (963,
   1031, 1246, as `1.4 * 1.4` or `pow(ret / 100 * 1.4, 2)`); the master's 1.3 in Process.cpp:400 and SmartMix.cpp:898
   (and as 76.923077 = 100/1.3 in tools/level_presets.cpp); the echo feedback scales 0.85 and 0.95 in Reverb.cpp and
   SmartMix.cpp:964 and 1009. Change one and the model drifts.
3. **Memory.** A prepared engine holds 53 MB at 48 kHz and 127 MB at 96 kHz (RSS after `Studio::prepare`, measured).
   From the `init` sizes, one `FxSlotProc` alone is about 12.6 seconds of float delay line (Reverb 3.3 s, Reverse 2.5,
   Echo 6.2, the rest under a second): 2.4 MB at 48 kHz, whichever single program it plays, and every `InsertProc` (24
   track inserts, 64 pad strips, the groups) prepares the pack's programs too (Insert.cpp:41-42). I have
   not split the 53 MB by owner; that is the first step of 7. It matters for several plugin instances, for the iPhone
   and for the wasm heap.
   **Measured by owner (2026-12-08, heap in use, malloc's statistics):** an `Engine` object is 24 MB before
   `prepare` (its arrays); `prepare` adds 27 MB at 24 kHz, 52 MB at 48 kHz, 102 MB at 96 kHz. At 48 kHz: each of the
   24 track inserts 0.71 MB (0.55 of it the CHOPPER's 3 s ring, which every track insert holds), each of the 70 pad
   and group inserts 0.15 MB (the pack's programs, prepared whatever it plays): 27 MB of the 52 is inserts. The send
   slots about 7 MB. So allocating when chosen would save about 25 MB of the 52 on a song without CHOPPERs or pack
   inserts. Not done yet: it hands memory to the audio thread, and the ring may be written whatever the type (to check
   first).
   **Made 2026-12-08, the ring:** it is written only while a CHOPPER, TAPE or VINYL plays (Insert.cpp, FxPack.cpp), so
   a track's or group's insert now gets it when a song first asks for one of the three, made off the audio thread in
   `Engine::setSnapshot` (`InsertProc::provisionRing`) and swapped in by `process`. `prepare` at 48 kHz: 52 MB to
   35.2 MB. Goldens bit for bit. The pack's programs prepared in every insert (about 0.15 MB each) remain.
   **Made 2026-12-09, the pack's programs:** the effects pack and the doomed (PackInsert, HARMONIZER, VOCODER, SPRING,
   ROTARY, DIMENSION, RESONATOR, Doomed) are one `PackSet` per insert, made only when a song first asks for one of them,
   off the audio thread in `Engine::setSnapshot` (`InsertProc::provisionPack`: track, group and every kit's pad inserts)
   and taken up by `process`; until then a pack type passes dry, as a hosted send's does. `prepare` at 48 kHz: 35.2 MB
   to 24.3 MB. Goldens bit for bit (the demos' WAH and TAPE go the new way), and the browser's engine with them.
   Left, on purpose: the three send slots' programs (each slot holds a Reverb, an Echo, a Reverse and the pack's four,
   about 5 MB in all). A slot's program changes while it plays far more often than an insert's, so each of its eight
   kinds would need its own hand-over; 5 MB is not worth that risk to playback now.
4. **Two enums for one list.** Adding a program means touching `FxType`, `InsertType`, two mapping functions, the
   ranges, SMART MIX's `packLevel` and its `slotGainDb`, and model.js. The comments say where; a table would.

### 2.3 Proposed changes

- **(6) Reverb energy from the program.** Give `Reverb`, `Spring` and `Reverse` a `static double impulseEnergyDb(type,
  p, rev, sr)` that renders an impulse through a private instance for the program's T60 (at most 12 s) and returns the
  energy; memoise by (type, the four parameters rounded to the step the screen offers, rev). SMART MIX calls it instead
  of `reverbEnergyDb`; the 9 dB correction becomes one named constant with its reason, or goes if it was compensating
  for the damping error. A HALL at 48 kHz renders far faster than real time (Reverb is 3.9% of a full mix that runs
  at ~22x), so a 12-second impulse is on the order of 5 to 20 ms; measure it. Never on the audio thread: SMART MIX runs
  on the message thread already.
  - Sound: none. CPU: none on the audio thread.
  - Verify: `s88smartmix` part 2's master and track errors should not get worse; a new check in `s88reverb`: for each
    reverb type at SIZE 20/50/80 and DAMPING 0/50/100, SMART MIX's slot gain within 0.5 dB of the measured energy.
- **(3) One header of shared constants**, `MixConst.h`: `RETURN_GAIN = 1.4f`, `MASTER_GAIN = 1.3f`, `ECHO_FB_SCALE`,
  `TAPE_FB_SCALE`, the role offsets (section 3). Process.cpp, Reverb.cpp, SmartMix.cpp, level_presets.cpp and the test
  include it. Bit-exact (the same float constants). Verify: goldens unchanged, `s88smartmix` output unchanged.
- **(7, part) Allocate a program when it is chosen.** The hosted-send path already does this (`provision`/`spare`);
  extend it to the pack's programs in `InsertProc` and to `FxSlotProc`'s per-program members, so a slot playing a HALL
  holds a Reverb and nothing else. Memory first measured by owner (a counter of `DelayLine::init` bytes per class).
  - Sound: none, provided `reset()` on a program switch leaves the same state the always-allocated object had (it
    does today: `set` resets on a type change). Goldens: none.
  - Verify: goldens; `s88fxpack`, `s88fxchain`; a test that switches a slot through every program while playing and
    checks no allocation on the audio thread (the existing pattern: allocation on the message thread, handed over).
- **Not proposed:** merging `FxType` and `InsertType`. It is a song-format change (the numbers are in songs) and belongs
  to roadmap 5's one-format clean-up, if at all.

---

## 3. The MXA-88 desk

### 3.1 How it works today

- Per block (`Engine::mix`, Process.cpp:116): the keys are taken first (Process.cpp:159-172), then each track's split
  pads through their strips (218-233), polarity, up to three inserts (242-252), the strip EQ (259-270), the trim and
  drive/resonance compensation (`TrackTrim`, Mix.cpp), REMIX, the strips and sends, the groups, the DSP-88 chain, the
  master fader, the master section (`Master::process`).
- The key bus: `keyBuf` (Engine.h:385), one mono buffer per track, filled when the track's bit is in `trackKeyMask`;
  `keyPadBuf` for a single pad; `ownKey` for a slot keyed on itself through a high-pass. `deskMasks` (Engine.cpp:578)
  sets the bits from every insert that listens to a key: a COMPRESSOR or NOISE GATE (`insertKeyed`) and also a VOCODER,
  whose modulator is the same buffer (`tctx.side`, Process.cpp:246).
- The roles (`ROLE_NAMES`, Mix.cpp:8, `inferRole`) and the leveller's place for each role.
- The trim's compensation tables (Mix.cpp:45-48: DRIVE_DB, LADDER_RES_DB, ACID_RES_DB, SVF_RES_DB) "measured on the rev
  A voice at C3 (rev B's ZDF filters and ADAA drive measure the same, within 0.2 dB)".

### 3.2 What is wrong or fragile

1. **One buffer, two meanings, one mask.** The key bus serves the dynamics' sidechain and the vocoder's modulator, and
   which of the two a bit is for is not recorded. They happen to want the same signal today (the track's voices, mono,
   before its inserts and fader); the comment at Process.cpp:210 is what holds them together. The day one of them wants
   something else (a vocoder on the key's post-insert sound, a compressor keyed post-fader, a stereo key) both change,
   or a second mask and buffer appear. And the vocoder ignores `keyPad` by a special case in `deskMasks`.
2. **Pre-everything keys.** A key is the key track's raw voices: a kick's TRANSIENT or EQ does not reach the bass's
   ducking compressor, and a muted key track still keys. That matches an analogue desk's pre-fader insert send closely
   enough, but the spec should say it, and a test should hold it (I found none that keys on a muted track).
3. **The role offsets three times.** `{-7, 0, -2, -2.5, -1, -5.5, -4.5, -7}` in SmartMix.cpp:1062,
   `roleOffset` in tools/level_presets.cpp:39 and a lambda in tests/s88smartmix.cpp:123; tools/mix_measure.cpp has its
   own role guesser (`roleOf`) beside `inferRole`. The test reproduces the rule it is testing, so an edit to the rule in
   one place passes.
4. **Measured tables with a stale claim.** The compensation tables were measured on rev A; nothing re-measures them.
   `build/s88level presets --check` holds presets to 1.5 LU, which hides a 0.5 to 1 dB drift in the compensation.

### 3.3 Proposed changes

- **(8) Key taps.** In `deskMasks`, build a small list `KeyTap { int track, pad; enum { VOICES_MONO } point;
  uint32_t consumers; }` and fill `keyBuf` per tap; each consumer (COMPRESSOR, NOISE GATE, VOCODER, pad strips, group
  inserts) looks its tap up rather than indexing `keyBuf` by track. Same signal, same samples: bit-exact.
  - Sound: none. CPU: none.
  - Verify: goldens; `s88mixdesk` (keys), `s88fxpack` (vocoder); a new case where one track keys a compressor on one
    track and a vocoder on another, and a key track muted (documenting today's answer: it still keys).
- **(3, part) Role offsets in MixConst.h**, used by SmartMix, the leveller and the test; mix_measure.cpp uses
  `inferRole`. The test should state its expectations as numbers, not recompute them from the rule.
- **A test for the compensation tables**: render a saw at C3 through each drive and resonance step, measure, compare
  with DRIVE_DB and the RES tables within 0.3 dB. If it fails, re-measure and move the affected goldens in the same
  commit (every preset with drive or resonance would move; that is why it should be done once and on purpose).

---

## 4. SMART MIX

### 4.1 How it works today

`smartMix` (SmartMix.cpp, 1,298 lines; SmartEq.cpp 755; SmartMixPresets.h 387; the fits 65; the calibration tool
tools/smartmix_cal.cpp 897 and its corpus script) estimates each track's loudness from the model, never a render (spec
17: Paul, "It should never render!"): a patch's reference loudness from the carriers' kinds through fitted constants
(SmartMixFit.h: a level for each of 39 OSC waves, FM, TABLE, PD, PLUCK, VOICE, SAMPLE, each of 12 drum models, crest
factors, a compressor detector offset, ...), corrected by a measured trim for each factory sound at C1-C4
(SmartMixPresets.h); then the notes as the scenes play them, a bin a beat; then inserts, strip, sends, the chain and
the master; then the moves to the roles' places and the master to -14 LUFS. `SmartMixFit.h` and `SmartMixPresets.h` are
written by `build/s88smartcal --write`; the two files have 27 commits between them, most of them refits after a merge.

### 4.2 Measured

| | |
|---|---|
| SMART MIX call (default options) | 7.6 to 63 ms a song (RIVER 16.5 ms over 8 s, 35 ms whole; AFROBEAT 63 ms over 60 s) |
| one render of a song, every track's output captured (one render gives all tracks: `trackOuts`) | 13x (RIVER) to 38x (AFROBEAT) real time, one core; the 12 demo songs, 1,445 s of audio, 66 s (`build/s88level songs`) |
| BS.1770 loudness of the captured tracks | 2 to 3% of the render's time |
| the same render in wasm (node, `tests/wasm.test.mjs`, RIVER, 8 s) | 6.3x real time, against 23.8x native for the same 8 s: about 3.8x slower |
| one patch's reference loudness (4 notes, C1-C4, 1.6 s each, one Studio reused) | 46.5 ms a patch native (worst CHANT DRONE 157 ms); one note ~12 ms |
| `build/s88level songs` memory (whole songs kept in RAM) | 2.1 GB peak |

The model's error against a render, from `s88smartmix` part 2 (40 s of each demo, EQ and inserts off): 0.96 LU rms over
58 tracks, 55 within 2 LU; masters within 0.9 LU. That part is good.

**But SMART MIX as the screen calls it (EQ and inserts on) is not checked against a render, and it is wrong where it
proposes dynamics.** Over the first 60 s with default options:

| song, track | model's loudness | measured | SMART MIX's move | after its ops, measured | its target |
|---|---|---|---|---|---|
| FIFTY HERTZ, BASS | -13.8 | -27.4 | -9.9 dB (and a COMPRESSOR) | -30.3 | -24.7 (5.6 LU under) |
| AFROBEAT BAND, BASS | -16.7 | -24.1 | -8.6 dB (DRIVE, COMPRESSOR, ...) | -26.1 | -26.3 (fine) |
| TRANCE GATE, RISER | -23.0 | -28.2 | -5.7 dB | not rendered | -29.6 |

With `inserts: 0` the same calls estimate FIFTY HERTZ's bass at -27.7 and AFROBEAT's at -23.9, within 0.3 LU of the
render: the error is entirely in the insert stage (the COMPRESSOR estimate, SmartMix.cpp:834-838, with the inserts
SmartEq.cpp:654-715 proposes). AFROBEAT lands near its target only because the proposed DRIVE and COMPRESSOR estimates'
errors cancel the fader's. `s88smartmix` part 3 prints these moves ("51 of 61 tracks moved less than 1.5 dB") but
checks only that they are in range and idempotent; part 2 turns EQ and inserts off. (Its label says "their whole
length"; it runs with `seconds: 60`.) And the 50 ms speed check is made on RIVER only; AFROBEAT took 63 ms here.

### 4.3 What is wrong or fragile

1. **The fit chases the engine.** Every sound change (a wave, a filter, the DAC, the singer) moves the fitted
   constants, and the refit is a manual step after the merge. The constants are unbounded: one ran off to -39.5 dB; the
   singing merge took the masters from 98.9% to 95.7% within 2 LU, because the singer's EFFORT (±4 dB in
   `levelK`, Speech.cpp:597) and its tract engine (KLATT, TUBE at `TUBE_GAIN` 0.55, FOF) are not in the model, which has
   one constant for VOICE (`c.voice`, SmartMix.cpp:166) and one for a sung word (`c.sung`, 795).
2. **The model restates the engine.** The return and master gains, the echo feedback, the reverb energy, the pack's
   levels (`packLevel`, SmartMix.cpp:925: "the constants are measured"), the compressor's curve and makeup: each is a
   second copy of a fact the engine owns (2.2, 3.2).
3. **The test of the mix's outcome is missing** (4.2).

### 4.4 Should SMART MIX render instead? The numbers

- **A whole-song render on the click: no.** RIVER whole is 17 s native and, at the measured wasm ratio, about a minute
  in the browser; even 60 s of a song is 1.6 to 3.4 s native, 6 to 13 s in wasm. The model answers in 8 to 63 ms. And
  a render-based mix needs a second render to check its own moves (a compressor's gain depends on its input level).
- **Rendering the small things the model guesses: yes.** What drifts after an engine change is not the arithmetic over
  notes (that part is 1 LU rms), it is the per-sound constants: a patch's loudness at a note, a reverb's energy, an
  insert's gain at a level. Each is a short render of one voice or one effect:
  - a patch's reference loudness at C1-C4: 46 ms native (12 ms for one note), memoised by the patch's fingerprint
    (`presetPrint` already exists for the trims), so a song's first SMART MIX costs at most 8 patches x 46 ms ≈ 0.4 s
    native (1.5 s in wasm) and later calls nothing;
  - a reverb's energy (6 above), memoised by its settings;
  - a dynamics insert's static gain: a pink-noise or a captured-beat test signal at the beat's level through the
    `InsertProc` itself, a few ms.
  This replaces `SmartMixFit.h`'s per-kind levels and `SmartMixPresets.h` entirely, keeps "never render the song", and
  ends the refits: the measurement is of the engine as it is now. It also covers EFFORT, the tract engine, the DAC and
  every future voice change for free.
- **A background check (optional, later):** after the ops are applied, a worker renders a short excerpt per scene
  (8 bars) on its own engine and corrects any track more than 1.5 LU from its target, once. Not needed if 1 and 2 land.

### 4.5 Proposed changes

- **(1) Fix the insert estimate, and add the outcome test.** In `s88smartmix`, for every demo song with default
  options: apply the ops, render the same 60 s, measure each track, require 90% within 1.5 LU of SMART MIX's own
  `target` and none over 3 LU (FIFTY HERTZ's bass fails today at 5.6). Then find the compressor estimate's error (my
  guess, unverified: the detector level `lvl` uses the beat's mean plus half the crest, but the proposed threshold sits
  at -0.5 dB (p0 99.1), so the estimate's gain depends on where the bin level sits against a knee the real signal's
  peaks cross differently; it may equally be the makeup). Use a measured static gain (4.4) if the arithmetic cannot be
  made right.
  - Sound: none (SMART MIX writes levels; the demo songs only change if someone re-runs it on them).
  - CPU: the test adds about 30 s of rendering; split it into its own ctest entry as roadmap 4 did for others.
- **(2) Measure instead of fit**, in this order, each a commit with `s88smartmix` and `s88smartcal` numbers before and
  after: the reverb energy (6); the dynamics inserts' gain; a patch's reference loudness measured and memoised (then
  delete `SmartMixPresets.h`, the per-kind levels in `SmartMixFit.h` and the parts of `smartmix_cal.cpp` that fit them);
  the singer then needs nothing of its own. Keep the fitted numbers that describe notes and arrangement (crest by role,
  the knee), and bound every fitted constant to a range in the fitter so none can run off again.
  - SMART MIX's estimates and so its moves will change; the demo songs do not, unless re-levelled on purpose (then their
    goldens move, explained as "re-levelled by SMART MIX").
  - CPU: the first call on a song with unmeasured patches: up to ~0.4 s native, ~1.5 s wasm, on the message thread.
    If that is too slow for a click in the browser, measure one note (C3) instead of four and interpolate by register
    with the model's existing spectrum arithmetic (~0.1 s native).
- **Streaming loudness in the tools.** `level_presets.cpp`, `mix_measure.cpp` and the tests keep whole songs in RAM
  (2.1 GB for `s88level songs`). BS.1770 gating needs only the 100 ms block energies: a streaming meter in
  tests/Loudness.h makes the tools constant-memory, which matters if a worker ever renders in the browser.
  **Made 2026-12-10:** `meas::LoudnessMeter` (tests/Loudness.h) takes samples as they are rendered and keeps only the
  100 ms block energies; `meas::loudness` is it, fed a whole buffer (the same sums in the same order: every number bit
  for bit). The leveller meters as it plays: `s88level songs` from 2.04 GB at its peak to 322 MB, its output byte for
  byte (songs and presets). mix_measure keeps its samples: it hears a song's loop alone, and its masking needs them.

---

## 5. The singer's tuning

### 5.1 How it works today

- Pitch (Speech.cpp:595-648): a second-order system in semitones after the target, natural frequency
  `14 * 2^(-legato/100 * 2.5)` Hz (5.9 Hz at the default LEGATO 50) and damping `1 - 0.7 * overshoot/100` (0.72 at
  the default OVERSHOOT 40); a fresh note starts SCOOP below (default 15: 0.375 semitone); a singer's SPREAD error
  (`gauss * spread/100 * 0.3`, decaying over 250 ms); JUST intonation pulled in over ~200 ms; the vibrato at 5.5 Hz,
  depth 0.15 semitone (`vibDepth`, Speech.h:121) scaled by SHAPE, coming in after `vibDelay` 250 ms over a 350 ms
  smoothstep, its rate (±6%) and depth wandering as random walks; a drift "about a cent" (time constant 1.5 s).
- Per period (Speech.cpp:500-501): jitter 0.6 to 0.8% and shimmer 5 to 6%, uniform, independent each period
  (`rnd` is an LCG giving -1..1, Speech.cpp:13).
- A choir: singers detuned by fixed offsets times DETUNE (12 cents default: a spread of about ±9 cents, SD ~7 cents for
  four), each its own onset (SCATTER, log-normal about 10-60 ms) and vibrato rate.
- Three tracts: KLATT cascade, TUBE waveguide (Tube.h), FOF.
- The tests (tests/s88tune.cpp:238-270) track the singer with YIN (tests/Pitch.h) and require a held note within 3 cents
  and settled within 120 ms. They turn the preset's filter off ("which a tracker can hear as the note") and the
  vibrato off, and fold octave errors away (`x -= 1200 * round(x / 1200)`, s88tune.cpp:131, 257, 326).

### 5.2 What real singers do (from the literature, from memory; marked where to check)

- **Onset: scoop, overshoot, settling.** Saitou, Unoki and Akagi (Speech Communication, 2005) model F0 in singing as
  the note sequence through second-order systems: *overshoot* after a note change (damped, natural frequency around
  5.5 Hz, damping around 0.5), *preparation* (a small dip the opposite way before the change), *vibrato* (an
  undamped second-order oscillation) and *fine fluctuation* (low-passed noise under about 10 Hz). Our structure is the
  same; our default damping (0.72) gives an overshoot of about 4% of the interval, theirs about 16%. Check their
  table's values before copying them. Pop and jazz singers scoop more (a semitone or more, 50 to 150 ms) and more
  often on long notes and phrase starts than on short inner notes; I know of no single standard figure for it.
- **Vibrato.** Rate 5.5 to 7.5 Hz (Seashore, 1938; Sundberg, *The Science of the Singing Voice*, 1987); extent in
  Western classical singing about ±50 to ±100 cents (Prame, JASA 1994 and 1997, measured about ±70 cents mean in
  professional singers, with the rate rising towards the end of a note); much less in choral and pop singing, and
  choral singers reduce it to blend (Ternström; check). Delayed onset (straight tone, then vibrato after 200 to 400
  ms) is a pop and early-music habit; opera singers vibrate almost from the start. The perceived pitch of a vibrato
  tone is near the mean of its excursion in log frequency (Shonle and Horan, JASA 1980), weighted towards the end for
  short notes (d'Alessandro and Castellengo, JASA 1994). **Our ±15 cents default is a choral or a pop straight tone,
  not a soloist's vibrato.**
- **Jitter and shimmer.** Healthy sustained phonation: local jitter about 0.2 to 1% and local shimmer 2 to 4% (the
  MDVP thresholds are 1.04% and 3.81%; check). Ours (uniform, independent per period) gives a local jitter of about 0.5%
  and a shimmer of about 4%, at the rough edge for a trained singer. Real jitter is not white: much of the period
  variation is slow. Klatt and Klatt (JASA 1990) added *flutter* to KLSYN88, F0 modulated by a sum of three
  incommensurate sines (about 12.7, 7.1 and 4.7 Hz) scaled by a FLUTTER parameter: the 1988 answer, period-correct for
  this machine.
- **Drift on held notes.** Singers' held notes wander by several cents to over ten over a second or two, more without
  vibrato; Akagi and Kitakaze (2000) found the fine fluctuation necessary for naturalness. "About a cent" is low; the
  figure to aim for needs checking against Saitou's fine-fluctuation amplitude.
- **A choir's spread.** Ternström's reviews of choir acoustics (2003) report the pitch scatter between singers of a
  section in the order of 10 to 20 cents SD in good choirs, with listeners preferring a little scatter to none (check
  the exact figures). Ours (SD ~7 cents) is a very tight professional section; DETUNE can reach the rest.
- **What published singing synthesizers do.** CHANT (Rodet, Potard and Barrière, Computer Music Journal 1984; the FOF
  tract here is its method) shaped F0 by vibrato plus random rate and depth fluctuation, close to ours. KTH's singing
  by rule (Sundberg, 1989) applied rules for vibrato, consonant timing and pitch approaches. Vocaloid (Kenmochi and
  Ohshita, 2007) draws pitch from notes with portamento timing and vibrato depth, rate and delayed onset as parameters
  (delay as a share of the note's length). Sinsy (Oura et al., 2010) and the neural singers since (NEUTRINO,
  Synthesizer V) learn F0 contours from recorded singers, overshoot and preparation included. None of them tests pitch
  through an external tracker; they control F0 directly and judge by listening.
- **Formants against the fundamental.** The ear hears a complex tone's pitch from the pattern of its harmonics
  (virtual pitch: Terhardt, 1974), so a weak fundamental does not change it; but a narrow resonance on one harmonic can
  make that harmonic heard as a pitch of its own (overtone singing; a resonant filter swept across harmonics sounds as
  a melody). Sopranos tune F1 to F0 or 2F0 at high pitches (Joliveau, Smith and Wolfe, Nature 2004), which makes H1 or
  H2 dominate. Trackers fail on exactly these: an autocorrelation or YIN tracker with a permissive threshold takes the
  lag of a dominant harmonic's period (an octave or a twelfth sharp); a spectral-peak tracker that misnumbers the
  strongest peak divides by the wrong integer. *A fourth flat* is a reading of 3/4 of the true F0: the third harmonic
  taken for the fourth, or a lag of 4T/3. Our tracker adds a cause of its own: the coarse search decimates by four with
  a four-sample average (tests/Pitch.h:27-29), which leaves energy between 6 and 24 kHz (at 48 kHz) to alias into the
  12 kHz coarse signal; a filter opening onto bright harmonics puts energy there. Which of these read CHOIR 1 a fourth
  flat is not established; reproduce it before choosing.

### 5.3 What is wrong or fragile

1. **The tests measure the tracker as much as the singer.** The singer knows its F0 exactly, period by period, yet the
   tests infer it from audio; the filter is switched off so the tracker can cope; octave errors are folded away, so an
   octave-up reading passes (and a real octave error in the singer would too); vibrato is off, so the delayed onset, the
   extent and its perceived centre are untested.
2. **The defaults are a choir's** (±15 cents vibrato, SD 7 cents detune, little drift, white jitter) applied to every
   VOICE, the band's solo singer included.
3. **Uniform, white jitter** where the literature (and Klatt's own 1988 synthesizer) has a slow flutter component.
4. **The tests' tolerance (3 cents held) is tighter than singers are** (a trained singer's mean intonation error on
   sustained notes is commonly 10 to 20 cents). Keep the instrument in tune on average, but test the average and the
   human variation separately, not one 3-cent window.

### 5.4 Proposed changes (5), in three steps

1. **Ground truth.** Add a test hook that records each singer's F0 per period (it is computed in `Choir::period`; a
   debug-only callback or a ring buffer the tests read). Pitch-control tests (arrival, overshoot, settling, vibrato
   rate, extent and onset, drift, detune, JUST) read it, with the filter on and the vibrato on. Sound: none.
2. **A better ear.** Fix the tracker's decimation (a proper half-band or windowed-sinc low-pass before taking every
   fourth sample), stop folding octaves (report them as failures with their count), and add a perception-oriented
   check for "the note a listener hears" with a tracker designed to match perceived pitch (SWIPE', Camacho and Harris,
   JASA 2008, is the usual choice; check its licence or reimplement from the paper). Reproduce CHOIR 1's fourth flat
   with the filter moving and find which tracker and which harmonic. Sound: none.
3. **Retune by listening**, each change alone with its goldens: a soloist's vibrato (±40 to 60 cents, rate rising
   ~10% towards a held note's end) for the VOX presets, the choir's left as is; FLUTTER (Klatt's three sines) in place of
   part of the white jitter; drift raised towards Saitou's fine fluctuation; a PREPARATION dip before a legato interval.
   Goldens: every VOICE preset (in tests/golden/presets.txt) and CHOIR, HYMN, CHANT + BEAT, RIVER, and the band songs
   with a singer. Paul listens to a before/after pair of CHOIR, a band ballad and the say/sing demos (build/s88sing)
   before each lands.
   - CPU: none measurable (per-period and per-control-block arithmetic).

**Status (2026-12-08).** Steps 1 and 2 landed bit for bit: `periodTap` (Speech.h) gives tests/s88tune.cpp each period's
F0; the tracker low-passes with a 97-tap windowed sinc before decimating, and its "three or four times a shallow dip"
rule fixed CHOIR 1's misread (a twelfth sharp, not the fourth flat, which did not reproduce): 86 of 2400 frames off, now
0. Sections 1 and 5 of s88tune still fold octaves (they count them). Step 3 landed (vibrato rise, FLUTTER, drift x6, the
soloists' vibrato; JUST locks the singers' drift); 18 VOICE presets and 4 songs moved. Not done: the SWIPE' perceptual
tracker and the PREPARATION dip.

---

## 6. Cheap CPU and memory, bit-exact (7)

- **StripEq** (Eq.cpp:69-101): when an EQ is on and unchanged, every sample still interpolates four bands' g, k, m0,
  m1, m2 and computes `1 / (1 + g * (g + k))` per band per sample in double (3.5% of the profiled render). When
  `prev[b]` equals `next[b]` the interpolated values equal `prev[b]`'s exactly (`p + (p - p) * f == p`), so a fast path
  that computes a1..a3 once per block is bit-exact. Expected: StripEq from 3.5% to about 1%. Verify: goldens (songs
  with EQ: SMART MIX's demos), `s88eq`.
- **Insert memory** (2.3).
- **Not proposed without Paul's yes:** a longer control block (CTL 16 to 32; `voiceControl` is 10% of the render) or
  approximate maths in it. Both move every golden.

---

## 7. Floating point across platforms (9)

`Simd.h:5-7` relies on the compiler fusing multiply-adds "by the shape of an expression, the same way for a vector as
for a scalar". That is clang's default `-ffp-contract=on` behaviour on arm64; x86-64 without FMA fuses nothing, and
WebAssembly SIMD has no fused multiply-add outside relaxed SIMD. So the goldens are per platform (s88golden.cpp says
so), the browser's engine does not render the plugin's samples, and the SIMD-equals-scalar property depends on a
compiler default (the handoff notes already met it: "a 256-point set must keep the fixed layout or s88dests' SIMD ==
scalar breaks on FMA rounding").

- Proposed: state `-ffp-contract=on` (or `off`) explicitly in CMakeLists.txt and wasm/build.sh, so a toolchain change
  cannot silently change the sound; and add a native-against-wasm comparison (the same 8 bars of each demo, the largest
  difference under -90 dBFS, with tools/golden_diff.py's measure) so the browser and the plugin are known to agree.
- Turning contraction off would make arm64, x86-64 and wasm agree bit for bit at a small CPU cost; every golden moves
  once (by about -140 dB). That is Paul's call; the explicit flag and the tolerance test are worth doing either way.
- **Made 2026-12-08, and a finding.** `-ffp-contract=on` is stated in CMakeLists.txt (`S88_FP_CONTRACT`, default on)
  and wasm/build.sh; goldens unchanged. `tests/s88rawrender.cpp` renders through the same C API natively, and
  `tests/wasm_vs_native.mjs` (ctest `s88wasmvsnative`) compares. An empty song is bit for bit; the demos differ from
  their first notes by -52 to -61 dBFS at worst, steady, on every track, with the CLEAN converter too. With contraction
  off natively the first difference moves from sample 64 to 507 but the size stays: so a second cause, likely a libm
  function (exp, sin, tanh, pow: macOS's against emscripten's musl) a last bit apart that then crosses a threshold
  (a wavetable index, the noise LFSR's clock, an envelope stage, a voice's start in its block) and flips a step. To
  find: render one note of one operator type at a time through both and compare. The test holds -45 dBFS until then.
- **The cause, found (2026-12-08).** It is the maths library.
  - **Every transcendental function differs.** A program run through both compilers (200,000 inputs each, `c++` and
    `em++`, both with `-ffp-contract=on`) gives different last bits for every transcendental function in double and in
    float: sin, cos, tan, exp, exp2, log, log2, log10, pow, tanh, atan. macOS's libm and emscripten's musl round
    differently. Only sqrt agrees, as IEEE requires it to.
  - **One plain sine shows it.** The demos, split a track at a time, each differ, from about sample 64 (-63 to -71
    dBFS); with the effects, the master and the converter (CLEAN too) taken away, an 808 SUB cut down to one SINE
    operator still does.
  - **What the error looks like.** The first difference is one float ulp (2e-7 relative) at sample 65. After that
    the error stays near -100 dB rms, with sparse pairs of spikes up to -71 dB where a step flips. The spikes are as
    big as the signal's change from one sample to the next. They correlate neither with the signal (a gain) nor with
    its slope (a pitch). Neither time nor gain drifts.
  - **Contraction is the second cause, and the smaller one.** wasm has no fused multiply-add, and arm64's does.
- **The fix.** One maths library for both builds:
  - a vendored, portable implementation (musl's, MIT-licensed, GPLv3-compatible) behind `s88::m::sin`, `exp`, `pow`
    and the rest, used for the engine's about 520 calls in 34 files;
  - plus `-ffp-contract=off` in both builds.
  The browser and the plugin would then agree bit for bit, and `s88wasmvsnative` could demand it. Every golden moves
  once, by last-bit amounts. Its cost is small: musl's routines are about as fast as the platform's. **Paul's call**,
  as above; until he makes it, the test holds -45 dBFS.
- **Made 2026-12-08 (Paul: "Use the library").** musl 1.2.5's maths (third_party/musl-math, MIT, every symbol renamed
  `s88m_*`) in both builds, used through src/stellate88/Maths.h (565 calls in 41 files; fmod, sqrt and the rest IEEE
  rounds exactly stay std::), built without contraction and with musl's FMA paths off; the engine itself
  `-ffp-contract=off` in both builds. **Every demo song now renders bit for bit natively and in wasm**, and
  `s88wasmvsnative` demands it of all 15. Goldens moved once (all 278 renders): levels unchanged (within 0.3 dB); most
  by last-bit amounts (-60 to -120 dB), and a few by a phase that drifts after a threshold flips or through chaos
  (hymn's singer jitter, METAL_HIT's FM feedback, chant-beat: 0 to -12 dB peak difference, the same sound). Those three
  are for Paul's ear (A/B clips made from the golden dumps).

---

## 8. Order of work and how each is verified

1. (1) the SMART MIX outcome test, then the insert estimate fixed. `s88smartmix`; no goldens.
2. (3) MixConst.h and the OP_COST export. Goldens, `s88smartmix` output byte for byte, tests/ui, wasm.test.mjs.
3. (4) the one operator body. Goldens, `s88dests`, the new lanes-against-reference check in `s88osc`.
4. (6) reverb energy measured; then (2) the rest of measure-instead-of-fit, a commit per constant family, with
   `s88smartmix` and `s88smartcal` before and after in the commit message.
5. (8) key taps. Goldens, `s88mixdesk`, `s88fxpack`, the new keyed cases.
6. (7) StripEq and insert memory. Goldens; RSS before and after; profile share before and after.
7. (5) the singer: ground truth, then the tracker, then the retuning with Paul listening; goldens move only in step 3.
8. (9) the contraction flag and the wasm comparison; (10) only with Paul's decision.

For every change that moves a golden: `S88_GOLDEN_DUMP` before and after, `python3 tools/golden_diff.py` for the
largest difference per render, the moved renders named in the commit with why, and Paul listening to the ones a
listener would notice (not every hash).

---

## 9. What I am unsure of

- The cause of SMART MIX's compressor error (4.5): measured, not diagnosed.
- The wasm speed ratio (3.8x) compares node's PATTERN-mode render of RIVER with a native SONG-mode render of the same
  8 s: close, not identical. A browser's AudioWorklet will differ again.
- The split of the 53 MB prepared memory by owner: estimated from `init` sizes for the send programs only.
- The SIMD-across-unison speed-up (10) is an estimate.
- The literature figures in 5.2 are from memory: Saitou et al.'s parameter values, the MDVP thresholds, Prame's
  extent, Ternström's scatter figures and Klatt's flutter frequencies should be checked against the papers before
  they become defaults.
- Why the tracker read CHOIR 1 a fourth flat: three candidate mechanisms, none reproduced here.

---

## 10. The chips' maths, a second pass (2026-12-10)

Asked for as "review the chips code for math we could do to make things better". Read: the voice (Synth.cpp's
control and sample loops, VoiceDsp.h, VoiceSimd.cpp, Filter.h, Antialias.h, Simd.h), the DSP-88 (Fx.cpp, Fx.h,
Reverb.cpp, FxPack.cpp, Doomed.cpp, Insert.cpp), the tables' builders (Tables.cpp, OscLib.cpp, Glottis.cpp, Audio.cpp)
and the maths layer (Maths.h, third_party/musl-math). Branch `stellate88` at e5e18a2.

**How it was measured.** Not the M1 of sections 0 to 9: an x86-64 Linux machine (4 cores, clang 18, libstdc++), the
Release build with `-DS88_PLUGINS=OFF`, 48 kHz. `build/s88voicebench 4 <songs>` for the times (the best of two runs;
a shared machine, so differences under 3% are noise), `valgrind --tool=callgrind` on the same program for where the
instructions go, `valgrind` and glibc's malloc for memory, `build/s88golden` and `tests/wasm_vs_native.mjs` for the
bits. Every number below is this machine's; the Mac's will differ, the ratios less.

### 10.1 Found on the way: the render was not the same on every platform

Running the suite on a second platform for the first time: 113 of 118. The five that failed were two faults.

- **Events at one position had no order.** `Process.cpp` sorted a block's due events by position alone, and
  `std::sort` leaves ties where it likes. libc++ (macOS, Emscripten) sorts fewer than 24 by insertion, which keeps
  them as they came; libstdc++ does so only up to 16. A bar's first sixteenth in an eight-track song is more than 16
  events (a STEP a track, the kit's hits, the chords' notes), so on Linux the chord's notes reached the voice card in
  another order, each took another voice (another drift, another place in the stereo spread), and CHANNEL 88, FIFTY
  HERTZ, KARAOKE MALL, RIVER and TRANCE GATE rendered 5 to 15 dB under full scale away from the browser's engine from
  the first note. It would have parted the Mac from the browser too on the day either library changed its threshold,
  or a song put 24 events on one sixteenth. **Fixed:** each event carries its place as taken and ties sort by it, a
  total order, so the algorithm no longer matters. No golden moved: the 263 preset and 15 song goldens blessed on the
  Mac reproduce on x86-64 Linux bit for bit, and the native x86-64 engine now matches the wasm on all fifteen songs.
  So section 7's "the goldens are per platform" no longer holds: with contraction off (change 9) and this, there is
  one set.
- **Three tests ran off the end of their buffers** (s88fxpack's VOCODER, TAPE and VINYL cases, s88mix's reverb
  tails, s88dynamics): whole 256-sample blocks into buffers whose length is no multiple of 256. macOS's malloc let it
  pass; glibc's aborted. Fixed in the tests; the engine was not at fault. `valgrind`: clean.

Still open, harmless today: three other sorts whose ties are the library's to order. `Samples.cpp:112` (a group's
zones by their low key: two zones from one key would trade places), `Song3.cpp:170` (the median scene), and
`Engine.cpp:794` (the play positions shown, not heard). The rule worth keeping: a sort whose order is heard sorts by a
total order.

And one place the tables' last bit was the C library's to choose: `Glottis.cpp`'s FFT took its turns from
`std::polar` and its magnitudes from `std::abs` (the platform's sine, cosine and hypot, not `s88m`'s), as did
`Audio.cpp`'s table from a recording. Both now use the machine's own maths. No golden moved (the tables are floats,
and the libraries agreed to more places than a float keeps), but nothing held them to that.

### 10.2 Where the time goes (callgrind, instructions; a 4 s render three times, so the start is in it)

| | RIVER | AFROBEAT | CHANNEL 88 | TRANCE GATE |
|---|---|---|---|---|
| the voices (the lanes, the scalar loop, the control block, the tables' reads) | 37% | 11% | 19% | 35% |
| the reverbs and echoes | 9% | 17% | 14% | 11% |
| the doomed effects | | | 25% | |
| the desk (strips, EQ, inserts, the send slots, master) | 15% | 19% | 9% | 12% |
| the C library's `floor` and `round`, called from the lanes and the doomed effects | 1% | | 2% | 3% |
| the start (the tables' FFTs, the sample library, the song read) | 26% | 42% | 23% | 30% |
| clearing and copying memory | 4% | 7% | 3% | 4% |
| the rest (each under 1%) | 7% | 5% | 4% | 5% |

Once playing, the maths library is small: no `s88m` function is over 0.7% of any of the four (`log2f` and `exp2f`,
the compressor's, lead; `pow` is 0.5%). A call costs, on this machine: `sin(double)` 6 ns, `sinf` and `cosf` 4,
`powf` 9, `pow(2.0, x)` 18, `exp2` 4; a song is 400 to 1,700 ns a sample. So the per-sample transcendentals that are
left (10.6 names every one I found) are each one or two percent of a song that has that effect on, at most, and there
is no large one hiding. The voices' arithmetic is what review changes 4, 7 and 10 left it: I found nothing in
`opWave`, the BLEPs, the ZDF filters or the ADAA saturator that is both cheaper and the same bits, bar the small ones
in 10.5. What was large was not transcendental at all: a division (10.3), and a call where an instruction would do
(10.4).

### 10.3 Made, bit for bit (goldens unchanged, wasm rebuilt and compared)

- **The doomed effects' and the CHOPPER's ring read** (new `Ring.h`: one reader where Doomed.cpp, FxPack.cpp and
  Insert.cpp each had a copy). A read worked out its place (a compare, an `fmod` outside one turn, a float to an
  index, the fraction) and then wrapped the next sample's index with `% n`, a 64-bit division; and both channels of a
  track did all of it at the same place. Now the place is worked out once for the two channels and the wrap is a
  compare. PING-PONG II read twice per repeat per sample (24 divisions a sample at twelve repeats); it was 14% of
  CHANNEL 88's instructions. FxPack.cpp's and Insert.cpp's copies also gain the `fmod` skip Doomed.cpp's had.
  **CHANNEL 88 1,706 to 1,521 ns a sample (-11%), KARAOKE AT THE MALL 953 to 860 (-10%)**; the other songs within
  noise.
- **ENSEMBLE (rev B)**: each of its three lines' pan gains (a cosine and a sine of the pan, which is the WIDTH knob
  times -1, 0, 1) was worked out every sample: six trig calls a sample (24 ns) for three constants. Once a block.
- **PHASER**: every 16 samples each of its 2 to 10 stages worked out the same all-pass coefficients (a sine, a
  cosine, five divisions). Once, then copied.
- **The glottis tables' FFT** (Glottis.cpp, 13 rows at the start): `std::polar` once a butterfly, the same turn
  worked out again for every block of a stage (at 16384 points, fourteen times over). Each stage's turns once, by
  `s88m`. The engine's start 0.33 s to 0.30 s here.

### 10.4 x86-64 only: the lanes called the C library to take a floor

`Simd.h`'s `floor(d4)` and `round(d4)` are `__builtin_elementwise_floor` and `_round`. On arm64 and in WebAssembly
those are one instruction. On x86-64 built for the baseline (SSE2) there is no such instruction, so each became four
calls to the C library's `floor`: 126 million calls in a 12 s render of TRANCE GATE, with the vectors spilled round
each. SSE4.1 has `roundpd`, exact as the call is. **Built with `-msse4.1`: TRANCE GATE 1,109 to 815 ns a sample
(-26%), RIVER 1,054 to 974 (-8%), CHANNEL 88 1,451 to 1,326 (-9%)**, each render the same to the bit as the SSE2
build's (compared sample for sample) and as the wasm's.

Made the default for x86-64 (`S88_SSE41`, CMakeLists.txt; `-DS88_SSE41=OFF` for the old build). It sets a floor
under the hardware: Intel since 2008 (Penryn), AMD since 2011 (Bulldozer); and, as far as I know, every Mac
that runs macOS 10.12 or later.
**Paul to say if that floor is wrong for the plugin.** Not touched: a Mac's universal build takes its flags per slice
(`-Xarch_x86_64 -msse4.1`), which I could not try here; CMake's `CMAKE_SYSTEM_PROCESSOR` test only sees a native x86
build. Further on the same road and not proposed: AVX2 (the four doubles of a `d4` in one register, not two) wants a
2013 processor and a second build.

### 10.5 Bit-exact, seen, not made (each small)

- **The unison spread's pan** in the sample-major loops (`Synth.cpp:1167`, `VoiceSimd.cpp:438` and `:524`):
  `(2u / (nu - 1) - 1) * width / 100` for every unison copy of every sample, two divisions for a value fixed for the
  block. The operator-major loop already takes it out. Only patches that take the sample-major path with UNISON
  above 1 pay it.
- **Three `pow`s every control block that depend on a knob alone**: PLUCK's decay (`pow(0.005, damp / 100)`),
  DRUM's tune, and a SAMPLE operator's fine tune when it does not track the keys. `Memo` exists for exactly this.
- **Four copies of one radix-2 FFT** (Tables.cpp, OscLib.cpp, Glottis.cpp, Audio.cpp's `fftc`), each multiplying
  with `std::complex`'s `*`, which carries C99's check for NaN on every product (the `complex` header is 8 to 11%
  of a short render's instructions, all of it at the start). One FFT with the product written out is the same bits
  for finite input and would take perhaps 30 ms off a 0.3 s start. The browser pays the start on every page load.
- **Rev C ENSEMBLE** takes the cosine and sine of its eight lines' fixed phase offsets every block (16 calls for 16
  constants).
- **The ACID ladder** (Filter.h): ten `1 / sqrt(1 + x^2)` slopes and some twenty divisions a sample a channel, in
  scalar. Square root and division round exactly, so four at a time in an `f4` is the same bits. Not measured; the
  ladder is one voice of an acid line, so the gain is a few percent of ACID JAM at most.

### 10.6 Not bit-exact: looked at, measured, and not worth a golden

Each of these would move the goldens of the songs with that effect on, and each is the kind of change that looks
large until it is timed (the calls' costs are in 10.2):

| | where | now | instead | worth, a sample |
|---|---|---|---|---|
| a | LAUGH TRACK, each laugher's syllable (`Doomed.cpp`, `laugh`) | `pow(sin(x), 2)` a laugher | `s * s` | 9 ns a laugher sounding |
| b | VHS's wow and flutter (`Doomed.cpp`, `vhs`) | two double sines | `sin2pi` (FxMath.h, as the echoes' wow uses) or a rotation | 12 ns |
| c | ENSEMBLE and FLANGER, rev B (`Fx.cpp`) | three double sines, and one | rotations re-seeded each block, as rev C's ENSEMBLE has | 18 ns, 6 ns |
| d | SHIMMER's grain windows (`Reverb.cpp`) | two (rev B) or four (rev C) double sines | the two grains are half a cycle apart, `sin(pi ph)` and `cos(pi ph)` in size: one rotation | 12 to 24 ns |
| e | the control block's `pow(2.0, x)` (pitch, detune, rates) | `pow`, 18 ns | `exp2`, 4 ns | a few calls a voice every 16 samples: about 1 ns a voice |
| f | `mono / float(nu)`, an operator a sample | a division | times `1 / nu` (the same bits when UNISON is a power of two) | a few ns an operator; moves every preset with UNISON 3, 5, 6 or 7 |

**My advice: none of them.** The largest is 1.5% of the one song that has it. If any is wanted for tidiness it is
(c), which would make rev B's ENSEMBLE run as rev C's already does. The COMPRESSOR's logarithm (2026-12-10, 3 to 6%)
was the last change of this kind that paid for its golden.

### 10.7 Looked at and found sound

- The reverb's line oscillators (float rotations, `Reverb.cpp:188`) are brought back to the unit circle every block
  (`m = 1.5 - 0.5 (c^2 + s^2)`). Without it the 1.29 Hz line's would grow 4% a minute (its cosine step rounds to
  exactly 1.0f); with it, nothing. Rev C ENSEMBLE's are re-seeded from the phase each block.
- `DelayLine::tap`: one subtraction and two compares, no division; the reverbs are their memory, not their maths.
- Denormals: `FlushDenormals` in `Engine::process` flushes on x86 and arm64; WebAssembly cannot, and renders the
  fifteen songs to the same bits, so no render leans on the flush (the strings, the ladders and the saturators flush
  their own states by hand).
- The SIMD lanes against the scalar reference on x86-64: the same bits (RIVER, ACID JAM, and `s88golden`'s own check
  of every preset).

### 10.8 Unsure

- All times are one x86-64 machine's; nothing here was run on Apple silicon or in a browser. The bit-exact claims do
  not depend on the machine (the goldens are the Mac's own, and they passed); the speed claims do.
- `ui/s88engine.wasm` was rebuilt here with Emscripten 7.0.4, not the Mac's: it renders bit for bit with the native
  engine and passes `tests/wasm.test.mjs`, but its bytes differ from what the Mac would make of the same source.
- 10.2's table is instruction counts, which flatter code that misses the cache and punish code that does not.
