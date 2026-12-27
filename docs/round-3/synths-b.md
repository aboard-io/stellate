**Scope note:** This folder does not contain `DrumsMore.cpp`, `DrumParts.h`, `Coast.h`, `MonoUnit.h`, `Monos.h`, `Analog.h`, `FmVoice.h`, `ui/bridge.js`, `ui/kit/scene.js`, `ui/unruly-art.js`, or the rack/kit presets. Any claim that lives only in those files is marked **UNVERIFIABLE HERE** rather than taken on the makers' word. Also note from [docs/ROUND-2.md]: **no wasm engine was built and nobody listened to any of the sound edits**, so the browser has none of Builder A's sound changes yet.

---

## 1. Point-by-Point Audit of `ROUND-2.md` and `ROUND-2-SECOND.md`

### A. `docs/ROUND-2.md` — Sound (A1–A14 & settings to place)

- **A1 (Turnstile chord release):** **PARTLY.** A 25 ms key-up grace wait was added ([engine/UnitTurnstile.cpp]), so chords lifted within 25 ms hold their voices. Still not mended: line 37 (`if (!some && c.held)`) still lacks a `c.song.struck == nullptr` guard (phantom 1-note mask if `struck->down` empties while `c.held` lingers), 25 ms is tight for unhurried human chord lifts, and `k`/`wheel`/`mix` slews ([engine/UnitTurnstile.cpp]) remain sample-rate dependent.
- **A2 (Bellwether silent when both envelopes are at 0):** **PARTLY / UNVERIFIABLE IN `Coast.h`.** [engine/UnitBellwether.cpp] now passes `bell` into `gate.run(..., east, sr, bell)` and computes `loud` from `bell`, but `Coast.h` is not in this folder to confirm `Gate::run` actually reaches zero.
- **A3 (Looking Glass unbounded `while` + late pattern report):** **UNVERIFIABLE HERE / LIKELY NOT MENDED ON JOINED TREE.** `DrumsMore.cpp` and `ui/bridge.js` are absent. Builder A claims `ui/bridge.js` was fixed, while Builders B and C both report `drum-bench.mjs` still failing at `pat-` after `new` across Looking Glass, Sideboard, and Jacquard, with Builder C explicitly noting `ui/bridge.js` was left unedited and `drum-bench.mjs` still retries up to 12 times.
- **A4 (Clicks on voice steal / setting jump):** **PARTLY.**
  - Cricket wave switch: **MENDED** ([engine/UnitCricket.cpp]).
  - Basement `amp_gate`: **MENDED** ([engine/UnitBasement.cpp]).
  - Turnstile `volume`: **MENDED** ([engine/UnitTurnstile.cpp]).
  - Promenade `LATE`, `UNISON`, `VOLUME`: **MENDED** ([engine/UnitPromenade.cpp]), **but** `n.sub` and `n.noise` ([engine/UnitPromenade.cpp]) still step in one sample.
  - Chandelier `TO ZERO`, `UNISON`, `VOLUME`: **PARTLY.** `fell[]` softens `TO ZERO` ([engine/UnitChandelier.cpp]), **but** `start()` still reads the previous block's `n.zero` ([engine/UnitChandelier.cpp]), rapid strikes accumulate `fell[]` above `1.0`, and `stand[i]` has an init/reset bug when `UNISON` joins ([engine/UnitChandelier.cpp]).
- **A5 (Folding back / `OscLanes.h:66` overflow):** **PARTLY / DRUMS UNVERIFIABLE.**
  - `OscLanes.h`: **MENDED** (`8.` promotes to `double`, [engine/OscLanes.h]).
  - Tandem ring mod: **MENDED** (bandlimited `Rounded` `ring_()`, [engine/UnitTandem.cpp]).
  - Triphammer FM: **PARTLY** — uses bandlimited `was = A` ([engine/UnitTriphammer.cpp]), **but** `inc2 * exp2(m * was)` can still multiply frequency by `32×` with no clamp here (`Monos.h` absent).
  - Cascade triangle & Sideboard bell: **UNVERIFIABLE HERE** (`DrumsMore.cpp` absent).
- **A6 (State left behind by `reset()`):** **PARTLY / `anew()` UNVERIFIABLE.**
  - Snapper `hold` (and first-note `hold`): **MENDED** ([engine/UnitSnapper.cpp]).
  - Turnstile keys: **MENDED** ([engine/UnitTurnstile.cpp]).
  - Taproot, Basement, Triphammer, Cricket, Tandem call `anew(*this)` from `MonoUnit.h` (absent, so unverified).
  - **Still unreset:** `stand[ARMS][2]` in [engine/UnitChandelier.cpp], and `last[4]`/`note`/`shown[]`/`loudest` in [engine/UnitVespers.cpp].
- **A7 (Vespers lowest two octaves; 4' abrupt cutoff):** **PARTLY.** Lowest two octaves now use 64-bit `clock[pc] >> -o` and `4'` fades out via `thin` ([engine/UnitVespers.cpp]), **but** `o4 = std::min(9, o8 + 1)` still plays `4'` an octave flat on MIDI 120–127, and `8'` (`a`) still has no Nyquist fade guard ([engine/UnitVespers.cpp]).
- **A8 (Triphammer phase reset, `force^1.3`, `.5 s` decay, less dive):** **PARTLY.** Phase reset is gone and `force^1.3` is in ([engine/UnitTriphammer.cpp]), **but** the unit's own defaults are still `decay = 0.3 s` and `env1 = env2 = 0.3` ([engine/UnitTriphammer.cpp]; presets not in folder).
- **A9 (Spindrift defaults `.25 / .40 / .35 / +pulse`, NaN clear):** **PARTLY.**
  - Defaults in [engine/UnitSpindrift.cpp] are **NOT** changed (still `breath = .5`, `colour = .6`, `pulse = 0`, `top = .6`; presets not in folder).
  - NaN recovery ([engine/UnitSpindrift.cpp]) clears both combs and output filters once NaN reaches the comb output, **but** `in[In_]` is not guarded at [engine/UnitSpindrift.cpp], so injected NaN still rides the delay line and outputs up to 16 NaN samples before clearing.
- **A10 (Jacquard / Mayfly / Sideboard drum voicing):** **UNVERIFIABLE HERE** (`DrumsMore.cpp` and kit presets absent).
- **A11 (Time in seconds across 44.1 / 48 / 96 kHz):** **PARTLY.** Fixed in [engine/UnitTriphammer.cpp], [engine/UnitTaproot.cpp], [engine/UnitPromenade.cpp], [engine/UnitSnapper.cpp], [engine/UnitBasement.cpp], [engine/UnitBrigade.cpp], and [engine/UnitSpindrift.cpp]. **NOT mended:** [engine/UnitBrigade.cpp] (`level` still `.02 / .0004` per sample) and [engine/UnitBrigade.cpp] (`/ 16` hardcoded instead of `/ c.n`); [engine/UnitSpindrift.cpp] (`Comb::loud` AGC meter) and [engine/UnitSpindrift.cpp] (`lick` pole makes `BUZZ` nearly an octave brighter at 96 kHz); [engine/UnitBellwether.cpp] (`bell` attack `.02`); [engine/UnitRoundelay.cpp] (`q.walk`); plus white noise in Chandelier/Promenade/Turnstile. `MonoUnit.h:33` is absent.
- **A12 (First-note cost: folder table & Brigade 1,024-stage rebuild):** **PARTLY.** `Folder::loud(1)` is now called in `reset()` ([engine/UnitBellwether.cpp], [engine/UnitRoundelay.cpp]; `Coast.h` absent). Brigade's O(1024) `Pails::count` rebuild on the audio thread ([engine/UnitBrigade.cpp], [L91], [L112]) is **NOT** mended (left by Builder A).
- **A13 (Brigade pitch flat when bowed):** **MENDED** ([engine/UnitBrigade.cpp]), except for a 1-block startup bug on fresh bowed notes (see Section 2).
- **A14 (Chandelier wasm CPU cost):** **PARTLY.** Measured at 14.7–18.2% of a core (over 15% with bend), and 6-voice `POLY` + `UNISON` still spawns 36 arms uncapped ([engine/UnitChandelier.cpp]).
- **Settings to place (ROUND-2.md:85–90):**
  - **Sextant `KEYS`:** **NOT** on the face — implemented in [engine/UnitSextant.cpp], completely absent from [faces/sextant.js] and [pictures/odd-sextant-desk.jpg] / [pictures/odd-sextant-phone.jpg].
  - **Cascade `BEND` drawn as fall:** **MENDED** ([faces/cascade.js], [pictures/odd-cascade-desk.jpg]).
  - **Cascade `GRIT` on hats/cymbal:** **UNVERIFIABLE HERE** (`DrumsMore.cpp` and `S88DrumMachines.defs` absent).

### B. `docs/ROUND-2.md` — Faces (B1–B8)

- **B1 (Phone layout for all 24):** **MENDED.** All 24 faces now fit 390 px vertically with drawing first and wrapped controls below (all `*-phone.jpg` pictures).
- **B2 (Print ≥ 12 px / 14 px for control names; targets ≥ 44 px phone / 36 px desk):** **PARTLY.** Jacquard card holes (`44×44` on phone), Basement steps, program buttons, and drum short names are fixed. **Still failing:**
  - Sextant desk envelope handles collide (`< 36 px`) and cover `key up` ([faces/sextant.js], [pictures/odd-sextant-desk.jpg]).
  - Purl cable stitch handles (`D5`/`A4`, `F5`/`A4`) sit `< 44 px` apart on phone ([pictures/odd-purl-phone.jpg]).
  - Proof close axiom notes (`A4`/`F4`) sit `< 44 px` apart on phone ([pictures/odd-proof-phone.jpg]).
  - Chandelier desk control names use `type: 8.8` (~12.1 px, below 14 px) ([faces/chandelier.js]), and leaned neighbour candles collide ([faces/chandelier.js]).
  - Drum Bench knob/key text uses `PRINT = 9.2` (~12.7 px, below 14 px) ([faces/drum-bench.js]).
- **B3 (Out of border):** **PARTLY.** Snapper jaws, Taproot roots, and Sideboard puck are fixed. **Still clipping/colliding:**
  - Brigade phone air lines run off the right border ([faces/brigade.js], [pictures/odd-brigade-phone.jpg]).
  - Basement desk deep cellar wall extends to `y = 302` and sub tab to `303` in a `300`-tall box ([faces/basement.js]).
  - Triphammer phone hammer head (`hy = 249.6`) rises above `start = 262` into the water trough when a bar is at `+24` ([faces/triphammer.js]).
  - Bellwether phone `"Wood"` overlaps the wave rim ([faces/bellwether.js], [pictures/odd-bellwether-phone.jpg]).
- **B4 (Blue only for draggable things):** **MENDED.** Every draggable handle across all 24 drawings is the one blue, and non-interactive blue scenery (Tandem cyclist/sky, Basement blinds, Triphammer water, Taproot heading, Cascade cyan pads, Tide note strip, Proof labels) has been recoloured. Minor notes: Looking Glass uses bright aqua-cyan UI chrome (`#4fc3c9`/`#6fe3e6`, [pictures/odd-glass-desk.jpg]), and Sideboard shows no blue puck when a pattern is empty ([faces/sideboard.js]).
- **B5 (Said twice or more):** **PARTLY.** Drum machine duplicate tempo/transport, `"no beat yet"`, and Jacquard's second grid are **MENDED**. **Still repeated:** the instrument name still appears 4 times on desk for the 10 key synths ([pictures/snapper-desk.jpg] etc.) and 3 times on every other instrument (causing the phone toolbar to wrap `More ▼` onto a second line for Triphammer, Chandelier, Promenade, Bellwether, and Looking Glass); and Frogs/Tide/Purl/Proof keep a second `Play` button directly below the transport.
- **B6 (Sentences on the faces):** **MENDED** on all 9 faces.
- **B7 (Drawing as the way to play):** **PARTLY.** Turnstile oscillator dragging ([faces/turnstile.js]), Vespers auto-opening `SHUTTERS` ([faces/vespers.js]), Looking Glass `14.0 kHz` ([faces/glass.js]), Roundelay lower handle spacing ([faces/pictured.js]), and Tide's water handle ([pictures/odd-tide-desk.jpg]) are **MENDED**. **Still weak:** Promenade's desk `stride` handle sits `42 px` (~1.6 ms) right of its real mark on the ruler ([faces/promenade.js], [pictures/promenade-desk.jpg]), Cascade's phone lip handle floats in empty sky when `BEND` is low ([faces/cascade.js], [pictures/odd-cascade-phone.jpg]), Brigade's phone `bow`/`air` handles travel only ~31 px against a `/ 120` drag divisor ([faces/brigade.js]), Proof's close phone axiom notes shift off and cover their bars ([pictures/odd-proof-phone.jpg]), and Frogs' pond water gives no visual hint that tapping it calls the heron.
- **B8 (Trade dress — Cascade, Mayfly, Chandelier):** **PARTLY.** Cascade and Mayfly are **MENDED** ([pictures/odd-cascade-desk.jpg], [pictures/odd-mayfly-desk.jpg]). Chandelier replaced its lit switch rows and renamed `EMPHASIS`/`CONTOUR`, **but** still retains Moog's `1/3`+`2/3` key-track pair, `TO ZERO`/`WHOLE`, Memorymoog section architecture, and internal `emphasis`/`contour` parameter names ([faces/chandelier.js], [engine/UnitChandelier.cpp]).

### C. Additional Leads in `docs/ROUND-2-SECOND.md`

- **1.1 Basement (2/10 lead):** **NOT** changed in circuit (deliberately skipped per `ROUND-2.md` after bass-height re-listening); sequencer `low` in [faces/basement.js] is still `24`.
- **1.2 Turnstile:** **PARTLY** (25 ms grace timer added; `c.song.struck == nullptr` guard at [engine/UnitTurnstile.cpp] and brighter defaults at [L124-L135] **NOT** done).
- **1.3 Spindrift (raspy hiss / jitter / `top * 1.3` / step click / `4.5×` clip):** **NOT** mended in [engine/UnitSpindrift.cpp].
- **1.4 Jacquard, 1.6 Mayfly, 1.7 Sideboard:** **UNVERIFIABLE HERE** (`DrumsMore.cpp` absent).
- **1.5 Triphammer:** **PARTLY** (phase reset removed, `force^1.3` added; `pitch - 2` at [engine/UnitTriphammer.cpp] and short defaults at [L52-L54] unchanged; `Blow::set` in `Monos.h` absent).
- **2. Tuning / Aliasing / Zipper / Overload / Steal / SR:**
  - Bellwether & Roundelay FM index scaling with `sr`: **MENDED** (`std::min(sr, 48000.)`, [engine/UnitBellwether.cpp], [engine/UnitRoundelay.cpp]).
  - Brigade & Spindrift `fresh = true` on `start()` (no multi-octave attack glide): **MENDED** ([engine/UnitBrigade.cpp], [engine/UnitSpindrift.cpp]).
  - Vespers main fader zipper noise & consonant/sibilance bypass: **MENDED** ([engine/UnitVespers.cpp], [L95]); `Tune`/`Bend`/`Tone`/`Speak` remain block-stepped ([L61-L85]).
  - **NOT MENDED:** `OscLanes.h:68` hardcoded `0.5` PWM corner ([engine/OscLanes.h]); Chandelier LFO unipolar/bipolar DC jump ([engine/UnitChandelier.cpp]); Tandem stale-filter crossfade ([engine/UnitTandem.cpp]); Roundelay 128-event canon overflow dropping intermediate events ([engine/UnitRoundelay.cpp]); Brigade `cIn = 100` compander slam from silence ([engine/UnitBrigade.cpp]); Bellwether `folder` not reset on `fresh` note ([engine/UnitBellwether.cpp]).
  - **UNVERIFIABLE HERE:** Cricket `RingFilter`, Looking Glass `word()` divide-by-zero, Sextant LFO sync (`FmVoice.h` absent — note [engine/UnitSextant.cpp] comment contradicts Builder A's claim that per-key reset was always intended).
- **4 & 5. Faces & Trade Dress:**
  - Scattered controls (Basement `EXT`/`VOLUME`, Cricket `PULSE 1/2`, Triphammer `SYNC`, Snapper `RING`/`EXT`), phone bottom clipping on complex voices, unreadable Sideboard/Jacquard/Glass/Purl labels, Sideboard CR-78 trade dress, and `LEVEL` 17×: **MENDED**.
  - Turnstile Moog 6-stop wave selector (`TRI/T+S/SAW/SQUARE/WIDE/THIN`, [faces/turnstile.js]) and Tandem's bicycle ([faces/tandem.js]): **NOT** changed.

---

## 2. New and Remaining Faults in the Engine (Soonest Noticed First)

1. **Tandem hard clicks when toggling `LOUD BY`, `NOISE`/`RING`, or `PULSE 1/2`** — [engine/UnitTandem.cpp], [L41-L42].
   - `l = byAr ? s : e`, `third ? w * 1.2 : ringed`, and `a.saw`/`a.pulse` still jump in a single sample while a note is sounding (the exact bug class fixed on Basement and Cricket in A4). Same 1-sample waveform switch click in [engine/UnitTriphammer.cpp].
2. **Spindrift still raspy/glaring as shipped, and `BUZZ` changes brightness by ~1 octave across sample rates** — [engine/UnitSpindrift.cpp], [L111-L118].
   - The unit defaults (`breath = .5`, `colour = .6`, `pulse = 0`, `top = .6`), 1-pole noise hiss, `ragged = .5 * Breath`, `top * 1.3` on Comb B, raw step `.35 * (hit > .3 ? 1 : 0)`, and `4.5 * vol` clip are all still in place.
   - At [engine/UnitSpindrift.cpp], `lick` smooths with `(.25 + .5 * lpK)` at `2 * sr`: at 48 kHz that pole is ~6.7 kHz, at 96 kHz it is ~11 kHz. And `Comb::loud` ([L39]) uses hardcoded `.004 / .0004` at `2 * sr`, doubling `GRIP` AGC speed at 96 kHz.
3. **Brigade: 1-block wrong bow pitch/gain on every fresh bowed note, `/ 16` compander bug on short blocks, and sample-rate-dependent tail/reset detector** — [engine/UnitBrigade.cpp], [L108], [L124].
   - **New regression:** Lines 98 & 102 read `bow.v` to compute `sharper` and `slope` *before* line 103 calls `bow.set(sing, f)`. On block 0 of a fresh bowed note, `bow.v` is `0`, so block 0 runs with `sharper = 1` and `slope = 1`, then snaps on block 1 when `bow.v` is `sing`.
   - **Sub-block bug:** Line 108 divides `(nI - cIn)` and `(nO - cOut)` by hardcoded `16` instead of `std::max(1, c.n)`. On split blocks (`c.n < 16`) the compander under-steps; if `c.n > 16` it overshoots (and could invert sign).
   - **Sample-rate bug:** Line 124 still updates `level` with hardcoded `.02 / .0004` per sample (2× faster decay at 96 kHz), changing both `done()` tail length and `if (level < 2e-3) fresh = true` in `start()`.
4. **Chandelier: `TO ZERO` overshoot on fast re-strikes, stale `stand[]` state when `UNISON` engages, and 36-arm CPU hazard** — [engine/UnitChandelier.cpp], [L68], [L106-L109], [L141-L143].
   - **New regression in `fell[]`:** `strike(true)` adds `fell[0] += filt.v; fell[1] += loud.v`, and line 68 computes `ef = filt.run() + fell[0]`, `el = loud.run() + fell[1]`. With a 1 ms attack, `filt.run()`/`loud.run()` climb to `1.0` while `fell` is still ~0.5 (and stacks higher on rapid hits), producing an overshoot thump (`el > 1`, `ef > 1`) instead of returning to zero.
   - **Unreset state + init bug:** `reset()` ([L106]) never clears `stand[ARMS][2]`. When `UNISON` turns on before Note 2, `start()` sets `part[1..5] = 1` and `arm[1..5].strike()` (making `arm[i].quiet()` false); then `control()` line 142 checks `if (fresh || part[i] == 0 || arm[i].quiet())` — all false — so `stand[1..5]` start from stale pre-reset gain/pan values and slew for ~5 ms.
   - **CPU:** Already 15.0–18.2% in wasm for 6 voices without unison; toggling `UNISON` on a 6-voice `POLY` track still runs 36 arms uncapped.
5. **Vespers: top-octave `4'` plays an octave flat, `8'` aliases near Nyquist, and `Tune`/`Bend`/`Tone`/`Speak` still zipper** — [engine/UnitVespers.cpp], [L73-L77], [L84-L85].
   - `o4 = std::min(9, o8 + 1)` clamps MIDI 120–127 `4'` to `8'` (-12 st). `thin` is applied only to `4'`, leaving `8'` (`a`) unguarded when `v8 < 4` (e.g., G9 + bend at 44.1 kHz gives `v8 = 2.03`, breaking the 4-sample B-spline saw).
   - `last[4]`, `note`, `shown[]`, and `loudest` are omitted from `reset()` ([L41-L46]).
6. **Sextant `KEYS` + `LEVEL` can push +18 dB (`8×`) with no limiter** — [engine/UnitSextant.cpp].
   - At `level = +1` (`2×`) and `keys = +1` on high notes (`exp2(2) = 4×`), `loud` reaches `8.0` straight into `out[0]` with no soft clip.
7. **Promenade `Sub` and `Noise` zipper; Chandelier/Promenade/Turnstile white noise is 3 dB quieter at 96 kHz** — [engine/UnitPromenade.cpp], [engine/UnitChandelier.cpp], [engine/UnitTurnstile.cpp].
   - None of those three poly synths scales `white = draw()` by `sqrt(sr / 48000)`, unlike the monosynths.
8. **Triphammer `Fm` at extreme high notes + max depth** — [engine/UnitTriphammer.cpp].
   - `inc2 * exp2(m * was)` can multiply `inc2` by `32×` (`> 1.0` at high notes + high `Freq2`). Unsure if `Vco::run` in `Monos.h` clamps safely because `Monos.h` is not in this folder.
9. **Brigade audio-thread O(1024) resampling** — [engine/UnitBrigade.cpp], [L91], [L112].
   - Still triggered on `Pails` changes, high-note pitch bends/glides, and `b` line `Sway`/`Place`/`Apart` moves.
10. **Spindrift NaN on `in[In_]` leaks up to 16 NaN samples before clearing** — [engine/UnitSpindrift.cpp], [L95].
11. **Minor sample-rate / reset items:** Bellwether `bell` attack (`.02` per sample, [engine/UnitBellwether.cpp]); Roundelay `q.walk` ([engine/UnitRoundelay.cpp]); Cricket `wave == 4` noise LFO unsmoothed at `sr / 4` ([engine/UnitCricket.cpp]); Taproot `div[i]` starts at `{2,3,2,3}` until first oscillator wrap ([engine/UnitTaproot.cpp], [L54]); `OscLanes.h:68` hardcoded `0.5` PWM corner ([engine/OscLanes.h]).

---

## 3. The Faces, at a Desk and on a Phone (Soonest Noticed First)

1. **Sextant is missing its new `KEYS` control, and its desk envelope handles collide over `"key up"`** — [faces/sextant.js], [pictures/odd-sextant-desk.jpg], [pictures/odd-sextant-phone.jpg].
   - On desk, handles `3`, `4`, `4` bunch together right on top of `"key up"` (`< 36 px`), and the two `1` handles stack `< 36 px` apart on the left. On phone, `"Loudness"` / `"Brightness"` labels disappear from the graph ([faces/sextant.js]).
2. **Name repeated 3–4 times, and phone toolbar wraps `More ▼` onto a second line** — [pictures/triphammer-phone.jpg], [pictures/chandelier-phone.jpg], [pictures/promenade-phone.jpg], [pictures/odd-bellwether-phone.jpg], [pictures/odd-glass-phone.jpg].
   - Costs ~50 px of vertical screen space right above the drawing on phone, and puts the synth's name on screen 4 times on desk for all 10 key synths.
3. **Brigade phone air lines are cut off at the right border, and `bow`/`air` drag scale doesn't match phone width** — [faces/brigade.js], [pictures/odd-brigade-phone.jpg].
   - At `air = 0`, the wavy air lines draw past `x = 380` and get sliced off; dragging `bow` or `air` from 0 to 1 requires 120 px of finger travel even though the graphic only moves ~31 px.
4. **Purl phone: 40 blue circles crowd out the knitting and cable stitches sit `< 44 px` apart** — [pictures/odd-purl-phone.jpg].
   - The cable pairs (`D5`/`A4`, `F5`/`A4`) pull toward each other under 44 px, obscure the crossover yarn, and row numbers (`1 ->`..`4 ->`) are dropped on phone.
5. **Proof phone: close axiom notes sit `< 44 px` apart, stand off their bars, and the last `A4` hides its bar completely** — [pictures/odd-proof-phone.jpg].
6. **Bellwether phone `"Wood"` collides with the outer wave rim** — [faces/bellwether.js], [pictures/odd-bellwether-phone.jpg].
7. **Promenade desk `stride` handle stands ~1.6 ms (`42 px`) right of its real position on the `ms behind` ruler, and `apart` has no label** — [faces/promenade.js], [pictures/promenade-desk.jpg]. On phone, `LFO` labels (`TO FILTER`, `TO LOUDNESS`) nearly touch ([pictures/promenade-phone.jpg]).
8. **Cascade phone lip handle floats in empty sky above short falls** — [faces/cascade.js], [pictures/odd-cascade-phone.jpg].
   - Clamping `top` to `pool - 46` detaches the blue handle up to 34 px above the actual waterfall lip when `BEND` is low.
9. **Chandelier: crowded wall of 18 blue beads at rest, candles collide when leaned, cramped phone faders, and small desk print** — [faces/chandelier.js], [L62], [pictures/chandelier-desk.jpg], [pictures/chandelier-phone.jpg].
   - Desk control names are ~12.1 px (`type: 8.8`); phone `FILTER` + `LOUDNESS` squeeze 8 faders side by side at the bare 44 px limit; at rest the 18 candles show no flames and look like 18 blue buttons on white sticks.
10. **Boolean switches drawn as continuous knobs on Roundelay (`JUST`), Brigade (`OVER`), and Spindrift (`ODD ONLY`)** — [faces/roundelay.js], [faces/brigade.js], [faces/spindrift.js]. Confusing because turning them from 0 to 0.49 does nothing and 0.5 snaps them on.
11. **Tandem: confusing `"PLAINER ONE"` / `"LOUD BY"` labels, and the road handle sits right over the front bicycle wheel on phone** — [faces/tandem.js], [pictures/tandem-desk.jpg], [pictures/tandem-phone.jpg].
12. **Sideboard: blue puck covers the rhythm's name on the map, and vanishes when a pattern is empty** — [faces/sideboard.js], [pictures/odd-sideboard-desk.jpg], [pictures/odd-sideboard-phone.jpg].
13. **Jacquard phone: row labels (`CY..KD`) are not tappable on the card** — [faces/drum-bench.js], [pictures/odd-jacquard-phone.jpg]. To select or audition a drum on a phone you must scroll past the 586 px card, actions, and mode row to reach the drum tiles.
14. **Empty space & minor border clips:**
    - Large empty patches on desk: right side under knobs on Mayfly, Sideboard, and Looking Glass ([pictures/odd-mayfly-desk.jpg], [pictures/odd-sideboard-desk.jpg], [pictures/odd-glass-desk.jpg]); upper-right black void above Triphammer's bars ([pictures/triphammer-desk.jpg]); dim red 7-segment program LED (`11`) across all 10 key synths on desk.
    - Basement desk cellar wall/sub tab clip by 2–3 px at `2 DOWN` ([faces/basement.js]); Triphammer phone hammer overlaps the water trough at `+24` ([faces/triphammer.js]).
    - Looking Glass's aqua-cyan accent (`#4fc3c9`/`#6fe3e6`) on non-draggable buttons/spectrum ([pictures/odd-glass-desk.jpg]) sits fairly close to blue, and its 17 phone drum tiles leave `RIDE` as a lone orphan on row 5 ([pictures/odd-glass-phone.jpg]).

---

## 4. Too Near a Real Maker's Panel, Name, or Drawing

- **No maker names or logos** appear on any face or picture. **Mayfly**, **Sideboard**, and **Cascade** have cleanly shed their TR-606, CR-78, and TR-808/SDS-V trade dress.
- **Chandelier** ([faces/chandelier.js], [pictures/chandelier-desk.jpg]): still mirrors the **Moog Memorymoog** section architecture (3 oscillators → ladder → envelopes; mix → filter ADSR → amp ADSR → voice mod → LFO), keeps Moog's signature **`1/3` and `2/3`** dual key-track switches plus **`TO ZERO`** (`Return to Zero`) and **`WHOLE`** (`Unconditional`), and retains `emphasis` and `contour` as C++ input names ([engine/UnitChandelier.cpp]).
- **Turnstile** ([faces/turnstile.js], [pictures/turnstile-desk.jpg]): still uses the **Minimoog / Poly D** 6-stop rotary waveform selector **`TRI / T+S / SAW / SQUARE / WIDE / THIN`** verbatim and `emphasis`/`contour` as C++ input names ([engine/UnitTurnstile.cpp]).

---

## 5. Readiness Verdict (One Line Each)

*(Because no wasm build was compiled and nobody has listened to Builder A's sound changes yet, no synth whose sound was edited can honestly be marked READY until built and heard; where the face/engine itself still has blocking defects, that is listed first.)*

1. **Snapper:** **NOT READY** — build wasm and listen to verify A6/A11 and the red 7-segment/repeated-name chrome (closest of the monosynths; no blocking face or engine bug left in this folder).
2. **Basement:** **NOT READY** — fix the 2–3 px desk deep-cellar border overflow ([faces/basement.js]) and verify `anew()`/`MonoUnit.h` + wasm audio.
3. **Cricket:** **NOT READY** — build wasm and listen (plus verify `RingFilter` in `Monos.h` and smooth the `sr / 4` noise LFO in [engine/UnitCricket.cpp]).
4. **Tandem:** **NOT READY** — add slews for `LOUD BY`, `NOISE`/`RING`, and `PULSE 1/2` clicks ([engine/UnitTandem.cpp]) and fix the `"PLAINER ONE"` label and front-wheel handle overlap on phone.
5. **Taproot:** **NOT READY** — build wasm and listen (the strongest face and sound of the ten; initializing `div[i] = divTo[i]` on `first` in [engine/UnitTaproot.cpp] is the only remaining polish).
6. **Triphammer:** **NOT READY** — apply the requested `.5 s` decay / less dive defaults ([engine/UnitTriphammer.cpp]), fix the phone high-bar hammer overlap ([faces/triphammer.js]), and clamp `Fm` frequency ratio.
7. **Chandelier:** **NOT READY** — fix `fell[]` overshoot and `stand[]` unreset state ([engine/UnitChandelier.cpp]), cap 36-arm unison/wasm CPU, and replace the remaining Moog `1/3`+`2/3` switches.
8. **Promenade:** **NOT READY** — align the desk `stride` handle to the `ms behind` ruler ([faces/promenade.js]) and smooth `sub`/`noise` ([engine/UnitPromenade.cpp]).
9. **Turnstile:** **NOT READY** — add the `c.song.struck == nullptr` guard ([engine/UnitTurnstile.cpp]), listen to chord releases in wasm, and replace the verbatim Moog 6-stop wave selector.
10. **Vespers:** **NOT READY** — fix the `4'` top-octave clamp (`o4 = std::min(9, o8 + 1)`) and missing `8'` Nyquist guard ([engine/UnitVespers.cpp]).
11. **Bellwether:** **NOT READY** — move phone `"Wood"` off the wave rim ([faces/bellwether.js]), fix the wrapped phone toolbar, and verify `Gate::run` silence in `Coast.h` + wasm.
12. **Roundelay:** **NOT READY** — turn `JUST` from a continuous knob into a key ([faces/roundelay.js]), scale `q.walk` by `sr` ([engine/UnitRoundelay.cpp]), and build/listen in wasm.
13. **Brigade:** **NOT READY** — fix the clipped phone air lines and drag scale ([faces/brigade.js]) plus the 1-block `bow.v` order bug, `/ 16` compander bug, and `level` sample-rate decay ([engine/UnitBrigade.cpp]).
14. **Spindrift:** **NOT READY** — actually fix the raspy 1-pole hiss, defaults, and 96 kHz `lick`/`Comb::loud` drift in [engine/UnitSpindrift.cpp] and make `ODD ONLY` a key.
15. **Sextant:** **NOT READY** — place the new `KEYS` control on [faces/sextant.js], separate the colliding desk envelope handles over `"key up"`, and cap `stands()` output gain.
16. **Mayfly:** **NOT READY** — verify the `DrumsMore.cpp` metal voicing & `ui/bridge.js` pattern-jump fix on the joined wasm build (face re-theme is ready).
17. **Sideboard:** **NOT READY** — verify the `DrumsMore.cpp` cymbal fix & `ui/bridge.js` pattern-jump fix, and show a resting/hint puck when a pattern is empty without covering the rhythm's name.
18. **Jacquard:** **NOT READY** — verify the `DrumsMore.cpp` kick/snare fix & `ui/bridge.js` pattern-jump fix, and make phone card row labels tappable to select/audition drums ([faces/drum-bench.js]).
19. **Looking Glass:** **NOT READY** — verify the `DrumsMore.cpp` clock bound & `ui/bridge.js` pattern-jump fix in wasm, and fix the wrapped phone toolbar.
20. **Cascade:** **NOT READY** — verify `DrumsMore.cpp` triangle/hat-grit changes & `ui/bridge.js` fix, and keep the phone lip handle anchored to short waterfalls instead of floating in the sky ([faces/cascade.js]).
21. **Frogs:** **READY** — the one thing that would do most for it is a subtle cue on the pond (or heron perch) showing that tapping the water calls the heron.
22. **Tide:** **READY** — the one thing that would do most for it is clarifying (or distinguishing visually) the scene `Play` button from the top transport play button.
23. **Purl:** **NOT READY** — keep phone cable stitch handles `≥ 44 px` apart and smaller/lighter so they stop hiding the knitting ([pictures/odd-purl-phone.jpg]).
24. **Proof:** **NOT READY** — keep close phone axiom notes `≥ 44 px` apart without covering their own note bars ([pictures/odd-proof-phone.jpg]).
