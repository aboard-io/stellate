### Findings (15, worst first)

1. **SERIOUS** — [src/stellate88/Stage.cpp:39], [Stage.cpp:82], [Stage.cpp:122], [Stage.cpp:133-147]
   - **What goes wrong and for whom:** Anyone using a large Stage (`size` ≥ 97, e.g. cathedral) at **48 kHz or 96 kHz** with a track near the front (`depth` near 0) gets periodic buzzing clicks (375 Hz at 48 kHz, 750 Hz at 96 kHz) and non-causal future samples in the back-wall reflection.
   - **How we know from the code:** `prepare()` sizes `mid` to `powerOver(0.17 * sr)` = 8192 samples at 48 kHz (16384 at 96 kHz). At `size = 100` (`deep = 30`), `pan = 0`, `depth = 0`, the back-wall extra path is `2 * (deep + 1) = 62 m` → `62 / 343 * 48000 = 8676` samples, clamped by `most = mid.size() - 2 * STEP - 8 = 8152` ([Stage.cpp:82]). When at rest (`even == true`), `c` is `128` ([Stage.cpp:122]), the write loop overwrites `mid[w .. w+127]` *before* `past(mid, w, 8152, 128, e[2])` reads `mid[w+40 .. w+167]`. Samples `0..87` read `mid[w+40 .. w+127]` (40 samples into the future of the current block) and sample `88` jumps discontinuously to 8064 samples ago. (Line 140 already knew the safe limit is `mid.size() - 128` for `feed`.)
   - **Smallest mend:** Size `mid` with `powerOver(0.21 * sr)` (covers the 198 ms worst case + 128-sample block at 44.1–96 kHz) and clamp `most` to `float(mid.size()) - 128 - 8`.

2. **SERIOUS** — [ui/os/app/freeze.js:7-16], [freeze.js:24-48]
   - **What goes wrong and for whom:** Any producer who freezes or bounces in place a track standing on the Stage gets a broken render: (a) `printSource` bakes center-stage distance gain, air loss, delay, width narrowing, and wall echoes into the audio (with no shared room reverb); (b) `playFrozen` drops `depth`, kicking the frozen track off the Stage on playback so it loses its Stage pan/ITD/ILD and sends nothing to `StageRoom`; (c) moving the track's Stage depth while frozen immediately thaws it.
   - **How we know from the code:** `live` (`['level','pan','sends',...]`), `outside`, `mixer`, and `mixed` all omit `depth` / `DEPTH`. `A.printSource` sets `pan: 0, out: 0` while leaving `s.stage` on and `tr.depth` set (so `StageSource` runs at `pan = 0, depth = tr.depth` into the stem tap, before `StageRoom`), then `playback()` / `bounce()` copy only `mixOf(tr)`, dropping `depth` (which defaults to `-1` in C++).
   - **Smallest mend:** Add `'depth'` to `live` (hence `outside`), include `depth`/`DEPTH` in `mixer`/`mixed`, and clear `depth: undefined` (and pad `strip.depth`) or disable `stage: { ...s.stage, on: 0 }` inside `A.printSource` so Stage stays live after freeze, just like `level` and `pan`.

3. **SERIOUS** — [src/stellate88/Stage.cpp:54], [Stage.cpp:104-108]
   - **What goes wrong and for whom:** Anyone turning the Stage on for the first time in a playing song (or placing a kit's first drum on Stage while playing) hears a sharp click and a brief dropout to zero across every placed track.
   - **How we know from the code:** `StageSource::reset()` (called from `prepare()` when `Parts.cpp:176-177` creates new `stagers[t]` / `stagePads[t]`) sets `asleep = true; opened = 1; blend = 0`. On the first live audio block (`most > 0`, `on == true`), `Stage.cpp:104-105` enters `if (asleep || ...)` and snaps `opened = 1; blend = 1.f; fresh = true`. It immediately replaces `L`/`R` (`b = 1`) with `mid[w - lag[0]]`, which is all zeros for `lag[0]` samples. (`tests/s88stage.cpp:208` missed this because it toggled from `stage: {on: 0}` where `stagers[t]` already existed and had set `asleep = false; opened = 0` at line 97.)
   - **Smallest mend:** Initialize `asleep = false; opened = 0;` in `reset()` (or track a `started` flag so a freshly prepared source only sleeps when `!(most > 0)` on its first block, and otherwise runs the existing `opened` + `blend` fade-in).

4. **SERIOUS** — [ui/spl/sounds/distortion.spl:15-17] and [ui/kit/sketch-scene.js:177] vs [src/stellate88/Insert.cpp:627-628]
   - **What goes wrong and for whom:** Beginners opening Synth Book → Distortion and wear → **Fewer steps** (`effect:CRUSHER`) are told the exact opposite of what the sliders do, and the animated sketch moves backwards from the sound.
   - **How we know from the code:** In `Insert.cpp:627-628`, `steps = pow(2, 1 + (1 - p[0]/100) * 14)` and `every = 1 + int(pow(p[1]/100, 2) * 31)`: **0 is clean** (16-bit, full rate) and **100 is maximum crush** (1-bit, 1/32 rate). Yet `distortion.spl:15` instructs *"Take the bits down and quiet sounds turn to gravel. Take the rate down and false notes appear above the true ones"*, and `sketch-scene.js:177` draws `n = 3 + bits * 14` and `m = 5 + rate * 40` (turning sliders up draws *finer* steps while audio turns to 1-bit noise; turning them down draws *coarser* steps while audio becomes clean). Also, downsampling folds aliased notes *below* the true ones as well as imaging above them.
   - **Smallest mend:** In `distortion.spl`, rewrite the prose to match the engine's crush/downsample direction (or rename dials to *Bit crush* / *Hold* and say "Raise…") and invert `bits`/`rate` in `BLOCKS.steps` (`1 - bits`, `1 - rate`).

5. **SERIOUS** — [ui/spl/sounds/voices.spl:9-11] and [ui/kit/sketch-scene.js:174] vs [src/stellate88/Fof.cpp:12] and [src/stellate88/Kinds.cpp:620]
   - **What goes wrong and for whom:** Beginners on **A vowel from grains** (`op:FORMANT.FOF`) get three false facts at once: dragging "Size of the head" *down* to hear a child's voice actually deepens it into a giant's voice while the sketch shifts the formant peaks *up* (opposite the sound), and the text says four bells instead of five.
   - **How we know from the code:** `Fof.cpp:12` defines `constexpr int FORMANTS = 5`, and `Kinds.cpp:620` scales all five formant frequencies by `k = pow(2.0, clip(size, 0, 1) - 0.5)` — so `size = 0` lowers formants half an octave (larger head) and `size = 1` raises them half an octave (smaller head / child). Meanwhile `voices.spl:9-10` says *"four small bells"* and *"Make the head smaller and a child is singing"* with slider `"Size of the head"`, and `sketch-scene.js:174` shifts drawn peaks by `- (size - 0.5) * 0.12` (the opposite sign).
   - **Smallest mend:** Change *"four"* to *"five"* in `voices.spl:9`, relabel `size` (e.g. `"Height of the mouth"` or invert `size` direction in prose to match higher = smaller head), and flip the sign in `sketch-scene.js:174` to `+ (size - 0.5) * 0.12`.

6. **SERIOUS** — [ui/spl/sounds/analogue.spl:9] and [ui/synthbook/pages/analogue.json:2]
   - **What goes wrong and for whom:** Beginners opening **Acid bass** are explicitly instructed *"Lift the cutoff while it runs: that one hand is the whole style"*, but there is no Cutoff slider on the page.
   - **How we know from the code:** `analogue.spl:7-10` omits `dials:`, so `tools/content.mjs` derives dials from `acid-bass-line.json`'s three `defines` (`res`, `envMod`, `decay`). In `ui/synthbook/desk.js:67-68`, `out` already has 3 dials, so `cutoff` is never added.
   - **Smallest mend:** Add `dials: {cutoff: "Cutoff", res: "Resonance", envMod: "Envelope to filter", decay: "Decay"}` to `"acid-bass"` in `ui/spl/sounds/analogue.spl` and rebuild.

7. **SERIOUS** — [ui/synthbook/desk.js:67] and [tools/synthbook/pages.mjs:69-70] (affecting [ui/synthbook/pages/analogue.json:9,13,21,27])
   - **What goes wrong and for whom:** 11 dials declared on four Synth Book pages (`analogue/five-voice-poly-mod`, `analogue/ondes`, `analogue/theremin`, `analogue/west-distributor`) silently disappear from the UI, and the validator fails to catch them.
   - **How we know from the code:** Running `dialsOf` logic against `Play.settings()` shows `quintet.i_env_amount/v` (`page:prophet5`), `registers.g1/amt` and `registers.g3/amt` (`page:ondes`), `handsup.a/v..r/v` (`page:theremin`), and `dial1..4.turn/hz` (`page:west-distributor`) are not in `Play.settings(page.sound)`. `desk.js:67` filters them out with `.filter(Boolean)`, and `pages.mjs:70` hides the error via `if (!has.has(k) && !k.includes('/') && !k.startsWith('patch.'))`.
   - **Smallest mend:** Remove the `!k.includes('/')` bypass in `tools/synthbook/pages.mjs:70` (or teach `Play.settings()` / `desk.js` to resolve valid rack paths on `page:` sounds), and map those 4 pages to their actual sheet/rack control names in `ui/spl/sounds/analogue.spl`.

8. **MIDDLING** — [src/stellate88/Stage.cpp:72-73], [Stage.cpp:174]
   - **What goes wrong and for whom:** Anyone placing a wide or asymmetric stereo track (e.g. stereo keys, autopanned synth, overheads) off-center on a small Stage hears inverted stereo bleed into the opposite ear; an asymmetric signal can play louder on the wrong side of the Stage.
   - **How we know from the code:** `to[G_SL] = mixed(bl, body)` and `to[G_SR] = mixed(br, body)` give the stereo `side` channel equal, unpanned gain `body` in both ears (`+ps * body` in L, `-ps * body` in R), with no angular foreshortening as `|s| → 1`. At `size = 0, ear = 0, pan = -100, depth = 0` (`r = 2.47 m, s = -0.85, g = 0.83, body = 0.821`), feeding a right-only signal `L = 0, R = 1` (`mid = 0.5, side = -0.5`) yields `ol = 0.172` and `outR = 0.480` — **+8.9 dB louder in the right speaker when placed hard left**.
   - **Smallest mend:** Scale `body` by angular foreshortening (e.g. `std::sqrt(std::max(0.f, 1.f - s * s))`) and/or pan-weight `G_SL` and `G_SR` by the ear gains so side energy collapses smoothly toward the placed direction at extreme pan.

9. **MIDDLING** — [src/stellate88/Stage.cpp:74]
   - **What goes wrong and for whom:** Moving the **Listener** (`ear`) further *away* from the Stage makes players at the back much *brighter* instead of duller, while standing close (`ear = 0`) on a large Stage severely muffles the back row.
   - **How we know from the code:** `to[G_AIR] = mixed(1.f, onePole(17000 * S.front / r / (1 + r / 60), sr))`. At `size = 100, pan = 0, depth = 100`: with `ear = 0` (`S.front = 4 m, r = 34 m`), cutoff is **1277 Hz**; moving the listener 42 m further back to `ear = 100` (`S.front = 46 m, r = 76 m`) raises cutoff 3.5× to **4541 Hz** because `S.front / r` grows faster than `1 / (1 + r / 60)` shrinks.
   - **Smallest mend:** Compute air cutoff as a monotonic function of distance `r` (or `r - S.front` plus a gentle function of `r`, e.g. `18000 / (1 + 0.06f * r)`) so greater distance is never brighter.

10. **MIDDLING** — [ui/spl/sounds/rooms.spl:15] (vs [src/stellate88/FxPack.cpp:296]) and [ui/spl/sounds/pitch.spl:9] (vs [src/stellate88/FxPack.cpp:752])
    - **What goes wrong and for whom:** Two effect pages state technical/behavioral claims that contradict the engine: **Spring** reverses which frequencies are delayed most, and **Ring modulator** tells beginners to dial Frequency down to a slow wobble that the slider cannot reach.
    - **How we know from the code:** `rooms.spl:15` claims *"High notes run through it slower than low ones, and that is the drip"*, whereas `FxPack.cpp:296` uses `a = -(0.3f + 0.42f * drip)` (`// negative: the lows the most delayed`, giving DC group delay `K(1-a)/(1+a) ≈ 6.1K` vs `0.16K` at 4.8 kHz). `pitch.spl:9` tells the reader *"Turn the frequency right down and it is only a wobble"*, but `effect:RING MOD` defaults to `mode = 0` (`FIXED`, not exposed in `dials`), where `FxPack.cpp:752` sets `want = 30 * pow(100, u01(p[1]))` — **30 Hz minimum**, already in audio rate, never a slow tremolo wobble.
    - **Smallest mend:** In `rooms.spl:15`, say low notes run slower than high ones (producing the downward drip). In `pitch.spl:9`, either lower the `FIXED` floor in `FxPack.cpp:752` (e.g. `2 Hz..3 kHz`) or rewrite `pitch.spl:9` to describe sweeping from a low buzz (30 Hz) up to bell tones.

11. **MIDDLING** — [ui/locales/en/play.ftl:545], [ui/synthbook/records/model/bowed/cello.json:73], [ui/synthbook/records/synth/prehistory/radiophonic.json:70-75], [ui/synthbook/records/synth/modular/three-oscillator-modular.json:72], [ui/spl/sounds/analogue.spl:8], [ui/synthbook/pages/index.json:6-11], [tools/synthbook/pages.mjs:18,51], [ui/kit/sketch-paper.js:861-865]
    - **What goes wrong and for whom:** Real maker, institution, and product names appear in visible Synth Book text and across Synth Book identifiers, breaking the rule *"No maker is named, in the history either"* ([docs/SYNTH-BOOK.md:143]) and the prompt's no-maker/no-product requirement.
    - **How we know from the code:** Visible text includes `"1958 BBC Workshop vibes"` rendered right on the Radiophonic drawing (`play.ftl:545`), `"Amati"` and `"Antonio Stradivari"` (`cello.json:73`), `"BBC"`, `"Daphne Oram"`, `"Delia Derbyshire"` (`radiophonic.json:70,75`), `"Wendy Carlos"` (`three-oscillator-modular.json:72`), and `"Theremin"` (inventor's name, though genericized). Internally, Synth Book pages, `pages.mjs`, and `sketch-paper.js` still carry product IDs `page:tb303`, `tr808`, `arp2600`, `prophet5`, `vcs3`, `juno60`, `solina`, `system55`, `model-d`, `matrix12`, `prophetvs`, `cz101`, `dx7`, `k5`, `ppg`, `mellotron`, plus `cols808`/`eightOhEight` (`sketch-paper.js:861,865`) and `STRUCK.CLAVINET`/`STRUCK.PIANET` in `synthbook-lacking.txt`.
    - **Smallest mend:** Remove `"BBC"` from `play.ftl:545` and replace named makers/broadcasters in the record histories with decade/place/idea descriptions; alias or migrate the `page:*` IDs and `eightOhEight` identifier to generic names (matching the `ui/kit/classics` naming).

12. **MIDDLING** — [src/stellate88/Process.cpp:1704-1705]
    - **What goes wrong and for whom:** A drum kit whose drums have individual places on the Stage (`apart == true`) still runs the track's own `PLACE` binaural/speaker spatializer on top of the Stage, double-spatializing the kit and contradicting [docs/BANDSTAND.md:60].
    - **How we know from the code:** Line 1704 sets `const bool apart = stageOn && kitApart(t), stands = stageOn && src != nullptr && !apart && tr.depth >= 0;`. When `apart` is `true`, `stands` is `false`, so line 1705 (`if (tr.place.render != PLACE_OFF && places[t] && !stands)`) executes `places[t]->process(...)`.
    - **Smallest mend:** Change `!stands` on line 1705 to `!(stands || apart)`.

13. **MIDDLING** — [ui/synthbook/leaf.js:25-26], [ui/kit/sketch-scene.js:144-146], [ui/kit/classics/pictured.js:52]
    - **What goes wrong and for whom:** Opening any Synth Book page backed by a pictured classic rack (`analogue/bellwether`, `analogue/brigade`, `analogue/roundelay`, `analogue/spindrift`) renders a blank left 60% of the instrument panel; future pages for `dronelab`, `eightyfive`, `fourthhand`, or `sextant` (whose `controls` is `[]`, truthy) will draw a completely empty box.
    - **How we know from the code:** `leaf.js:26` checks `if (face && face.controls)` (truthy even for `[]`) and calls `S.panel(face, ...)`. `sketch-scene.js:145` invokes `spec.body(PEN)` and `spec.over(PEN)` with `face = undefined`, causing `pictured.js:52` (`face.module.knobs`) and `classic-lay.js:92` to throw `TypeError`, which `part()` silently swallows as `''`.
    - **Smallest mend:** Check `face && face.controls?.length` in `leaf.js:26`, and add a `draw:` block (or static SVG fallback in `pictured.js` when `face` is omitted) for pictured and lab-face racks.

14. **SMALL** — [src/stellate88/Stage.cpp:245-249] and [Stage.cpp:197-214]
    - **What goes wrong and for whom:** (a) When `StageRoom::finish` sleeps, it returns without zeroing `in`, so sub-`1e-7` residual added by `give()` accumulates block after block until it exceeds `1e-7` and spikes the reverb; (b) `StageSource::give` and `StagePads::give` decay `gain` exponentially toward 0 on muted tracks without flushing to zero, creating subnormal/denormal float operations in WASM (where FTZ/DAZ is unavailable).
    - **How we know from the code:** `Stage.cpp:246` returns before `std::fill_n(l, n, 0.f); std::fill_n(r, n, 0.f);` on line 249. `Stage.cpp:201` and `213` run `gain += (target - gain) * k` with no `< 1e-15f` flush (unlike line 181). Also `Process.cpp:1714` and `1881` omit the `pdc.comp` check that line 1393 has, so toggling PDC off leaves stale `pdc.wants` latency on the room send.
    - **Smallest mend:** Zero `l` and `r` before returning in `StageRoom::finish` (whenever `most > 0`), flush `if (gain < 1e-15f) gain = 0;` at the end of `give()`, and check `pdc.on && pdc.comp` on `Process.cpp:1714, 1881`.

15. **SMALL** — [tools/synthbook/pages.mjs:51], [ui/synthbook/leaf.js:68-75], [ui/spl/sounds/filters.spl:15-18], [ui/kit/sketch-paper.js:645-905], [tests/golden/synthbook-lacking.txt:59,89,96]
    - **What goes wrong and for whom:** Bookkeeping drift and beginner friction: (a) `pages.mjs:51` maps `'model-d': 'modeld'` instead of `'walnut'`, and doesn't map `'arp2600' → 'fieldcase'` or `'prophet5' → 'quintet'`, so 3 classics that already have pages are still flagged missing (and `synthbook-lacking.txt` still contains 3 stale entries: `effect:AQUARIUM`, `effect:MOTH`, `effect:POST OFFICE`); (b) on effect pages, `leaf.js` overlays grey/dashed "before" and red "after" curves with no visual legend; (c) **Wah** (`filters.spl:16`) says *"Hold it halfway"* while `effect:WAH` defaults to `mode = 1` (`ENV UP`) with no mode dial, so the filter keeps sweeping; (d) notebook drawings keep coffee stains, tape, white-outs, and cross-outs in `plain` mode (`sketch-paper.js:645-905`) and use unexplained acronyms (`VCF`, `VCO`, `DCO`, `DCW`, `BBD`, `HPF`) in `play.ftl`.
    - **Smallest mend:** Fix the `unit` map in `pages.mjs:51` (`'model-d': 'walnut', 'arp2600': 'fieldcase', 'prophet5': 'quintet'`), run `node tools/synthbook.mjs pages` to prune the 3 stale lines, add a tiny two-chip Before/After color key above the canvas in `leaf.js`, add `mode` (or `set: {mode: 0}`) to `wah` in `filters.spl`, and guard stains/whiteouts/crossouts/spine behind `if (!S88Sketch.plain)` in `compilePage`.

---

### What was checked and found right

- **Stage audio-thread safety & allocation:** Zero heap allocation on the audio thread in `StageSource`, `StagePads`, `StageRoom`, and `Reverb::process`. All scratch buffers (`m[128]`, `sd[128]`, `e[3][128]`, `wl[128]`, `wr[128]`) are fixed stack arrays; ring buffers are allocated in `prepare()` via `Parts.cpp:makeParts` off the audio thread and swapped via `Part<T>::take`. Songs without a Stage allocate nothing and run zero Stage code (`stage == nullptr`).
- **Stage all-pass ITD & mono compatibility:** The paired 1st-order bilinear all-pass math (`Stage.cpp:76-79`) is exact: low-frequency group delay difference is `4q / mean = 0.55 * |s| * m` ms, peak phase difference is `2 atan(q) ≤ 80.5°` at ~979 Hz (staying within 3 dB in mono sum), complementary 1 kHz crossover (`low` + `m - low`) is unity-sum at center, and `tan(a / (2 sr))` scales cleanly from 44.1 to 96 kHz.
- **Stage movement smoothing & Doppler:** Position smoothing (15 ms), gain ramps (16-sample sub-blocks), delay slew cap (`SLIDE = 0.02` samples/sample = 0.34 semitones, sample-rate independent), 4-point Catmull-Rom direct interpolation while moving, and exact integer taps at rest are well-structured and click-free while moving. `side` ring size (`powerOver(0.045 * sr)`) comfortably holds worst-case direct delay (`0.0367 * sr`) at 44.1–96 kHz.
- **Stage stems (non-freeze):** Regular stem export (`ui/export-core.js:295-330` + `Process.cpp:1713-1741, 1891, 1951`) matches `docs/BANDSTAND.md`: per-track stems capture place and walls without `StageRoom`, `Mix before the master.wav` includes `StageRoom`, `Rest of the mix.wav` captures the shared room so stems null-sum cleanly, and `Through master` solo stems include each track's room send.
- **Stage UI & commands:** Pan/Stage single-source-of-truth (`ui/os/app/stage.js`, `ui/daw-stage.js`), group membership rules, undo merging, and `StageSpace` dimensions (4.2–42 m wide, unity at depth 25) match `docs/BANDSTAND.md`.
- **Synth Book architecture & verified pages:** `tools/synthbook.mjs pages --check` passes cleanly (127 pages, 556 tracked things, 180 covered, 376 lacking, 0 duplicate keys). The facts and engine mappings on **Fuzz**, **Low-pass ladder**, **Tape echo**, **Plate**, **Flanger**, **Compressor**, **Bow on a string**, **Four waves, one stick**, **Sea on a shore**, **Gong and water**, **Koto**, **Clarinet**, and **Marimba** match their C++ implementations. `S88SynthbookLeaf` properly handles resize observers, cleanup on `stop()`, keyboard pointer slides, and `room-parts.js` ensures `rack` (and `S88Classics`) loads before `synthbook`.

### What could not be checked

- **Compiled execution and listening:** No C++ binary (`s88stage`), WASM build, Vitest audio run, or Playwright browser test (`tests/browser/stage.mjs`, `tests/synthbook-pages.test.mjs`) was compiled or executed (read-only code audit).
- **Real-hardware CPU cost:** The CPU figures in `docs/BANDSTAND.md` (and phone performance, which the doc itself notes is unmeasured) could not be measured empirically; only algorithmic complexity and hot-loop structure were verified.
- **Rendered visual layout:** Visual overlap, legibility of hand-drawn glyphs at 390 px and 1440 px, and audio audibility of all 127 pages were verified from code/CSS/SVG generation rather than live browser screenshots or listening.

**NOT READY**

---

### Missing Synth Book Pages (ready for parallel builders)

**Summary of requested directories:**
- **`ui/kit/classics` (12 of 31 missing from the book's list):**
  - *9 genuinely lack any page:* `rack:boom`, `rack:club` (`skins.spl`); `rack:dronelab`, `rack:orrery`, `rack:silverfish` (`analogue.spl`); `rack:eightyfive`, `rack:sextant`, `rack:wavecube` (`digital.spl`); `rack:fourthhand` (`plucked.spl`).
  - *3 already have `page:*` drawings (`arp2600`, `prophet5`, `model-d`) and only need mapping in `tools/synthbook/pages.mjs:51` (or `of:`):* `rack:fieldcase`, `rack:quintet`, `rack:walnut`.
- **`ui/spl/effects` (75 of 80 missing; only `crusher`, `compressor`, `wah`, `flanger`, `ring-mod` have pages):**
  - *28 engine inserts (`effect:`):* `DOUBLER`, `ECHO`, `PING-PONG`, `TAPE`, `DRIVE`, `EXCITER`, `FURNACE`, `LO-FI`, `DE-ESSER`, `MORTAR`, `NOISE GATE`, `SPONSOR DUCK`, `TRANSIENT`, `FILTER`, `FORMANT`, `SURGICAL EQ`, `TREMOLO` (both `tremolo.spl` and `amp-tremolo.spl`), `AUTOPAN`, `CAMSHAFT`, `CHOPPER`, `ENSEMBLE`, `SAWMILL`, `TRANCE GATE`, `VHS`, `PITCH FIX`, `WIDER`, `VINYL` (`ui/spl/effects/vinyl.spl` at root, no folder).
  - *47 SPL circuits (`circuit:`):* all 47 `circuit:*` entries listed under the effect sections below.

Each section below corresponds to one file (`ui/spl/sounds/<section>.spl`), so builders can work on separate sections in parallel without merge conflicts (re-run `node tools/content.mjs && node tools/synthbook.mjs pages` after adding pages).

#### 1. Struck — `ui/spl/sounds/struck.spl` (28 missing)
- `op:PHYS.BELL`, `op:PHYS.BAR`, `op:PHYS.DISC`
- `op:BUILT.PLUCKED`, `op:BUILT.CLAVI`, `op:BUILT.BOWED BAR`, `op:BUILT.REED PIPE`, `op:BUILT.FLUTEPIANO`, `op:BUILT.HAMMER VOX`, `op:BUILT.TROMBORGAN`, `op:BUILT.SAXOFLUTE`, `op:BUILT.KETTLE`, `op:BUILT.PICKUP`, `op:BUILT.SLAP TUBE`, `op:BUILT.BOWED PLATE`, `op:BUILT.WIND HARP`, `op:BUILT.PREPARED`
- `op:STRUCK.REED`, `op:STRUCK.PIANET`, `op:STRUCK.CLAVINET`, `op:STRUCK.STAGE GRAND`, `op:STRUCK.XYLOPHONE`, `op:STRUCK.GLOCK`, `op:STRUCK.CELESTA`, `op:STRUCK.CROTALES`, `op:STRUCK.MUSIC BOX`, `op:STRUCK.UPRIGHT`, `op:STRUCK.GRAND` *(avoid trademarked names in titles/keys for Clavinet/Pianet)*

#### 2. Plucked — `ui/spl/sounds/plucked.spl` (23 missing)
- `op:PLUCK`
- `op:PHYS.PIZZ VIOLINS`, `op:PHYS.PIZZ VIOLAS`, `op:PHYS.PIZZ CELLOS`, `op:PHYS.PIZZ BASSES`
- `op:GUITAR.STEEL`, `op:GUITAR.ELECTRIC`, `op:GUITAR.BASS`, `op:GUITAR.PICKED BASS`, `op:GUITAR.UPRIGHT`, `op:GUITAR.HARP`, `op:GUITAR.UKULELE`, `op:GUITAR.BANJO`, `op:GUITAR.MANDOLIN`, `op:GUITAR.OUD`, `op:GUITAR.DULCIMER`, `op:GUITAR.MUTED`, `op:GUITAR.HARMONICS`, `op:GUITAR.FRETLESS`, `op:GUITAR.SLAP`, `op:GUITAR.POP`, `op:GUITAR.SHAMISEN`
- `rack:fourthhand` *(classic)*

#### 3. Bowed — `ui/spl/sounds/bowed.spl` (15 missing)
- `op:PHYS.VIOLA`, `op:PHYS.ARCO BASS`, `op:PHYS.VIOLINS`, `op:PHYS.VIOLAS`, `op:PHYS.CELLOS`, `op:PHYS.BASSES`
- `op:NET.BOWED STRING`, `op:NET.REED CELLO`, `op:NET.CROWD PIANO`, `op:NET.GROWING DRUM`, `op:NET.DOUBLE VOICE`, `op:NET.GONG LION`, `op:NET.EIGHT CORNERS`, `op:NET.PLAIN`, `op:NET.CELLO IN WOOD`

#### 4. Blown — `ui/spl/sounds/blown.spl` (11 missing)
- `op:PHYS.JET`, `op:PHYS.TUBE`
- `op:WIND.PICCOLO`, `op:WIND.RECORDER`, `op:WIND.PAN PIPES`, `op:WIND.OCARINA`, `op:WIND.BOTTLE`, `op:WIND.WHISTLE`
- `op:BRASS.FLUGEL`, `op:BRASS.TROMBONE`, `op:BRASS.TUBA`

#### 5. Reeds and pipes — `ui/spl/sounds/reeds.spl` (14 missing)
- `op:PHYS.REED`, `op:PHYS.REED ORGAN`, `op:PHYS.MELODICA`, `op:PHYS.PIPE ORGAN`
- `op:WIND.SOPRANO`, `op:WIND.ALTO`, `op:WIND.TENOR`, `op:WIND.BARITONE`, `op:WIND.ENGLISH HORN`, `op:WIND.BASSOON`, `op:WIND.CONTRABASSOON`, `op:WIND.BASS CLARINET`, `op:WIND.BAGPIPE`, `op:WIND.SHEHNAI`

#### 6. Skins and metal — `ui/spl/sounds/skins.spl` (29 missing)
- `op:PHYS.CONGA`, `op:PHYS.BONGO`, `op:PHYS.BAYAN`, `op:PHYS.FRAME DRUM`, `op:PHYS.SHAKER`, `op:PHYS.TAMBOURINE`, `op:PHYS.MATERIAL`, `op:PHYS.TIMPANI`, `op:PHYS.DARBUKA`, `op:PHYS.CAJON`, `op:PHYS.CLAVES`, `op:PHYS.WOODBLOCK`, `op:PHYS.COWBELL`, `op:PHYS.TRIANGLE`, `op:PHYS.AGOGO`, `op:PHYS.TAIKO`, `op:PHYS.TOM`
- `op:HAND.TABLA`
- `drum:CLUB KICK`, `drum:CLUB SNARE`, `drum:CLUB TOM`, `drum:CLUB RIM`, `drum:CLUB CLAP`, `drum:CLUB CLOSED`, `drum:CLUB OPEN`, `drum:CRASH`, `drum:RIDE`
- `rack:boom`, `rack:club` *(classics; `club` can speak for the `drum:CLUB *`/`CRASH`/`RIDE` parts)*

#### 7. Voices — `ui/spl/sounds/voices.spl` (4 missing)
- `op:FORMANT.VOSIM`, `op:FORMANT.LPC`, `op:FORMANT.LPC SAMPLE`, `op:FORMANT.CHOIR`

#### 8. Analogue — `ui/spl/sounds/analogue.spl` (10 missing)
- `op:OSC`, `op:SHAPER.HARMONIC`, `op:SHAPER.CURVE`, `op:SHAPER.COMPLEX`
- `rack:orrery`, `rack:silverfish`, `rack:dronelab` *(classics without pages)*
- `rack:fieldcase`, `rack:walnut`, `rack:quintet` *(already covered by `patch-case`, `three-oscillator-mono`, `five-voice-poly-mod` once `pages.mjs:51` is fixed)*

#### 9. FM, tables and cubes — `ui/spl/sounds/digital.spl` (19 missing)
- `op:FM`, `op:TABLE`, `op:PD`, `op:PHYS.SCANNED`
- `op:ADD.DRAWN`, `op:ADD.RESYNTH`
- `op:VECTOR.SEQUENCE`, `op:VECTOR.SHUFFLE`
- `op:CHAOS.BUTTERFLY`, `op:CHAOS.SPIRAL`, `op:CHAOS.LOGISTIC`, `op:CHAOS.BOOMERANG`
- `op:FM6.CLEAN`, `op:FM6.VINTAGE`, `op:FM4.CLEAN`, `op:FM4.VINTAGE`
- `rack:wavecube`, `rack:eightyfive`, `rack:sextant` *(classics)*

#### 10. Noise, grains and tape — `ui/spl/sounds/grains.spl` (35 missing)
- `op:SAMPLE`
- `op:SPECTRA.STRETCH`, `op:SPECTRA.FREEZE`, `op:SPECTRA.SMEAR`, `op:SPECTRA.GRAINS`, `op:SPECTRA.HOLD`, `op:SPECTRA.CROSS`, `op:SPECTRA.PARTICLES`, `op:SPECTRA.WAVE PARTICLES`
- `op:SPLICE.SAW`, `op:SPLICE.SQUARE`, `op:SPLICE.PULSE`, `op:SPLICE.TRIANGLE`, `op:SPLICE.SINE`
- `op:WILD.SHOUT`, `op:WILD.CROWD`, `op:WILD.ANSWER`, `op:WILD.SYRINX`, `op:WILD.GEARS`, `op:WILD.PRESS`, `op:WILD.STEAM`, `op:WILD.BRAKE`, `op:WILD.SWARM`, `op:WILD.SCRAPE`, `op:WILD.ICE`, `op:WILD.WHISTLER`, `op:WILD.BODY`, `op:WILD.HELICOPTER`, `op:WILD.SHOT`, `op:WILD.CLAPS`, `op:WILD.TELEPHONE`, `op:WILD.FRET`, `op:WILD.BREATH`, `op:WILD.SWELL`, `op:WILD.TUTTI`

#### 11. Filters — `ui/spl/sounds/filters.spl` (57 missing)
- *Engine inserts:* `effect:FILTER`, `effect:EXCITER`, `effect:FORMANT`, `effect:RESONATOR`, `effect:SURGICAL EQ`
- *Multimode filter modes (38):* `filter:LOW 12`, `filter:BAND`, `filter:HIGH`, `filter:NOTCH`, `filter:ACID 24`, `filter:LOW 6`, `filter:HIGH 24`, `filter:BAND 24`, `filter:PEAK`, `filter:TILT`, `filter:DIODE 24`, `filter:OTA 24`, `filter:POLE MIX`, `filter:SVF MORPH`, `filter:SVF 24`, `filter:MULTI 12`, `filter:CLIP 12`, `filter:DUAL 12`, `filter:LPG`, `filter:PHASER`, `filter:SLOPE`, `filter:VOWEL`, `filter:THROAT`, `filter:COMB +`, `filter:COMB -`, `filter:FLANGE`, `filter:RESONATOR`, `filter:FOLD 24`, `filter:RING 24`, `filter:CHAOS`, `filter:FM CUT`, `filter:CRUSH 24`, `filter:CHIP 12`, `filter:LED 12`, `filter:BUTTER`, `filter:RIPPLE`, `filter:ELLIPTIC`, `filter:SCREAM 12`
- *SPL circuits (`ui/spl/effects/filter/` & `string/`):* `circuit:diode-wdf`, `circuit:line-enhancer`, `circuit:lowpass`, `circuit:ota-filter`, `circuit:patch-auto-wah`, `circuit:patch-isolator`, `circuit:patch-steep-band`, `circuit:zdf-filter`, `circuit:zdf-ladder`, `circuit:eight-strings`, `circuit:plucked-string`, `circuit:stiff-string`, `circuit:string`, `circuit:three-combs`

#### 12. Distortion and wear — `ui/spl/sounds/distortion.spl` (18 missing)
- *Engine inserts:* `effect:DRIVE`, `effect:TAPE`, `effect:LO-FI`, `effect:VINYL`, `effect:VHS`, `effect:DIODE CLIP`, `effect:AMP`, `effect:FURNACE`
- *SPL circuits (`ui/spl/effects/drive/`):* `circuit:folder-2x`, `circuit:folder`, `circuit:fuzz-2x`, `circuit:half-squash`, `circuit:magnetic-tape`, `circuit:one-cell`, `circuit:patch-bass-split`, `circuit:patch-cab-sim`, `circuit:patch-dirt-box`, `circuit:thick-bass`

#### 13. Echo — `ui/spl/sounds/echo.spl` (10 missing)
- *Engine inserts:* `effect:ECHO`, `effect:PING-PONG`, `effect:PING-PONG II`, `effect:MAIL ECHO`, `effect:FIR ECHO`, `effect:BBD`, `effect:ADVANCE NOTICE`
- *SPL circuits (`ui/spl/effects/delay/`):* `circuit:echo`, `circuit:float-delay`, `circuit:patch-tape-delay`

#### 14. Rooms — `ui/spl/sounds/rooms.spl` (13 missing)
- *Engine inserts:* `effect:HALL`, `effect:ROOM`, `effect:GATED`, `effect:SHIMMER`, `effect:REVERSE`, `effect:SHOEBOX`, `effect:CONVOLVER`, `effect:HALL 16`, `effect:TANK`, `effect:CLOUD`
- *SPL circuits (`ui/spl/effects/space/`):* `circuit:diffuser`, `circuit:mid-side`, `circuit:patch-fdn-4`

#### 15. Modulation — `ui/spl/sounds/modulation.spl` (19 missing)
- *Engine inserts:* `effect:TRANCE GATE`, `effect:CHOPPER`, `effect:AUTOPAN`, `effect:DOUBLER`, `effect:ROTARY`, `effect:TREMOLO`, `effect:SPACE`, `effect:ENSEMBLE`, `effect:PHASER`, `effect:WIDER`, `effect:LAUGH TRACK`, `effect:GRANULAR`, `effect:WEATHER`, `effect:SAWMILL`, `effect:CAMSHAFT`
- *SPL circuits (`ui/spl/effects/modulation/`):* `circuit:patch-orbit`, `circuit:patch-ring-mod`, `circuit:patch-tremolo`, `circuit:pitch-ring`

#### 16. Ring, pitch and spectrum — `ui/spl/sounds/pitch.spl` (13 missing)
- *Engine inserts:* `effect:HARMONIZER`, `effect:VOCODER`, `effect:AUTO-TALENT`, `effect:FREQ SHIFT`, `effect:PITCH FIX`
- *SPL circuits (`ui/spl/effects/spectral/`):* `circuit:band-shuffle`, `circuit:chaos-vocoder`, `circuit:patch-bank-vocoder`, `circuit:patch-escalator`, `circuit:patch-spectral-blur`, `circuit:patch-spectral-freeze`, `circuit:patch-spectral-morph`, `circuit:patch-whisper-robot`

#### 17. Dynamics — `ui/spl/sounds/dynamics.spl` (12 missing)
- *Engine inserts:* `effect:TRANSIENT`, `effect:NOISE GATE`, `effect:DE-ESSER`, `effect:SPONSOR DUCK`, `effect:MULTIBAND`, `effect:LIMITER`, `effect:MORTAR`
- *SPL circuits (`ui/spl/effects/dynamics/`):* `circuit:duck`, `circuit:key-swell`, `circuit:look-comp`, `circuit:pump`, `circuit:smoother`

#### 18. On the Table — file into matching sound sections (`struck.spl`, `plucked.spl`, `bowed.spl`, `blown.spl`, `reeds.spl`, `skins.spl`, `grains.spl`) or `of:` on pages they drive (46 missing)
- *Sounding instruments/objects:* `thing:airbed`, `thing:anvil`, `thing:axe`, `thing:cello`, `thing:chimes`, `thing:clarinet`, `thing:clavinet` *(avoid trademark in title/key)*, `thing:comb`, `thing:guitar`, `thing:harp`, `thing:kick`, `thing:marimba`, `thing:needleplate`, `thing:paper`, `thing:piano`, `thing:pipes`, `thing:saxophone`, `thing:singwheel`, `thing:snare`, `thing:springdrum`, `thing:tape`, `thing:the-drop`, `thing:tongues`, `thing:trombone`, `thing:vibraphone`
- *Mechanisms/drivers (silent alone per `docs/SYNTH-BOOK.md:45`; fold into `of:` of things they move):* `thing:ball`, `thing:boot`, `thing:bow`, `thing:cam`, `thing:cog`, `thing:fan`, `thing:fingers`, `thing:flywheel`, `thing:foot`, `thing:geneva`, `thing:mainspring`, `thing:mallets`, `thing:marbles`, `thing:pegwheel`, `thing:pendulum`, `thing:picks`, `thing:quills`, `thing:slide`, `thing:stepgears`, `thing:sticks`, `thing:tuner`
