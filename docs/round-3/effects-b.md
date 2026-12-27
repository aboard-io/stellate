### The `SongGrid` / `Insert.cpp` Joint

1. **SAWMILL drops `SongGrid::from` and misplaces loops that do not start at bar 1** — [Insert.cpp], [Tempo.h], [Sawmill.cpp], [Sawmill.cpp]
   - *Case:* Play from bar 1 into a loop (e.g., loop bars 2–4: `from = 16, start = 16, length = 32`), or start playback on a loop whose `from % length != 0` (e.g., a 3-bar loop starting at bar 2: `from = 16, start = 16, length = 48`).
   - *Trace:* `Insert.cpp:581` throws away `clk.grid.from` and passes only `c.from16 = clk.grid.start` and `c.turn16 = clk.grid.length`, while only giving `c.grid = &clk.grid` to `INS_CAMSHAFT` (`Insert.cpp:583`). `Sawmill::song(q)` (`Sawmill.cpp:236`) then computes `loopFrom + at - floor(at / loopLong + EPS) * loopLong` without subtracting `from` and without `SongGrid::place`'s `q >= 0` guard. In the `[16, 48)` example above, at `pos16 = 0` (before the loop even starts) SAWMILL thinks it is in bar 2 (`16`); at `pos16 = 16` (loop start) it thinks it is in bar 3 (`32`); at `pos16 = 32` it wraps to bar 2 (`16`). `after()` (`Sawmill.cpp:269`) also wraps triggers at multiples of `loopLong` instead of `from + k * loopLong`.
   - *Heard:* Multi-bar auto-repeats (`Every: 2/4/8 bars`) and Slice shuffles fire on the wrong bars and cut at the wrong barlines inside loops (the test in `tests/sawmill.cpp:261` only caught a 2-bar loop with `Every: 1 bar`, which is invariant to a 1-bar shift).

2. **Tempo changes behind a late effect (or fast tempo steps in CAMSHAFT) trigger false transport jumps and make exports differ by block size** — [Camshaft.cpp], [Camshaft.cpp], [Sawmill.cpp]
   - *Case:* A song whose tempo ramps or steps while either effect sits behind a late effect (`g.late` of a few hundred to a few thousand samples, e.g. Limiter, Pitch Fix, Advance Notice, or a Rack), or in CAMSHAFT with `g.late == 0` on a >3% tempo step (or >0.8% step at 192 kHz, since `AHEAD * sr` is 144–576 samples).
   - *Trace:* Both effects multiply the *current* block's `inc16` by latency (`(AHEAD * sr - g.late) * inc` in `Camshaft.cpp:225`; `c.late * c.inc16` in `Sawmill.cpp:202`). When `inc16` changes between blocks by `Δinc`, the computed position jumps by `-late * Δinc`:
     - In **CAMSHAFT**, `|first - due| > 4 * inc` (`Camshaft.cpp:226`) fires `jumped = true` on every block of a ramp (e.g. `late = 2000`, 120→121 BPM gives `15.5 * inc > 4 * inc`). That overrides `Rise`/`Fall` to 3 ms (`Camshaft.cpp:331`), cancels `Pitch: Bend` glides to 2 ms (`Camshaft.cpp:333`), and restarts every lane's `Way` S-curve every block (`Camshaft.cpp:336`), stalling long `Slide`/`Rise`/`Fall` sweeps. On a large step behind a late effect, `first` jumps backward and retriggers the prior step. Because `Δinc` scales with block size, live playback (e.g. 128 samples) and offline export (larger blocks) cross the `4 * inc` threshold differently.
     - In **SAWMILL**, `|pos0 - wanted| > 0.05` (`Sawmill.cpp:206`) fires `jump()` on a tempo step behind a late effect (e.g. `late = 1000`, 100→160 BPM gives `|off| = 0.083 > 0.05`), killing any active repeat/slice and wiping `lineOf[]`.

3. **Neither effect knows bar length (non-4/4 meters), and SAWMILL receives no swing** — [Tempo.h], [Insert.cpp], [Sawmill.cpp], [Sawmill.cpp], [Camshaft.cpp]
   - *Case:* Any song in 3/4, 5/4, 6/8, or 7/8, or any swung song with SAWMILL.
   - *Trace:* `SongGrid` carries no bar length, so SAWMILL hardcodes 16 sixteenths per bar everywhere (`16.0 / C`, `q / 16`, `bars * 16`, `EVERY_AT`/`LENGTH_AT`/`SIZE_AT`/`START_AT` "1 bar" = 16) and CAMSHAFT hardcodes `AGAIN` as `BARS * 16 / s.grid`. `Insert.cpp:583` never passes `c.grid` to SAWMILL, and `Sawmill.cpp` never calls `swayedAt`.
   - *Heard:* In 3/4 or 5/4, SAWMILL's slices and "1 bar" repeats drift across barlines every bar, and CAMSHAFT's "Dice again: 1–8 bars" falls out of phase with the bars. On a swung groove, SAWMILL slices straight 16ths right through swung upbeats, clipping off attacks (`Find the hit` only looks *before* the line, never after).

4. **Stopped transport (`c.running == false`) is ignored by both effects** — [Camshaft.cpp], [Camshaft.cpp], [Sawmill.cpp], [Sawmill.cpp], [Sawmill.cpp]
   - *Case:* Transport stopped while playing live input or while `Repeat now` (`HOLD`) / an auto-repeat is active. *(Note: `Engine.cpp` is not in this folder, so I cannot verify whether the engine passes `inc16 == 0` or a free-running `pos16` when `running == false`.)*
   - *Trace:* Neither `Camshaft.cpp` nor `Sawmill.cpp` ever reads `c.running`.
     - If the engine passes `inc16 == 0` when stopped: **CAMSHAFT** does *not* run its own clock at `c.bpm` (contradicting [CAMSHAFT.md]); it freezes on one step, divides by zero at `Camshaft.cpp:241`, and overflows `int(0.5 * (b - a) * 1e12)` in `Bend` mode at `Camshaft.cpp:333`. **SAWMILL** clamps `inc` to `1e-7` (0.072 BPM), stretching active repeats/slices to ~7 minutes and leaving them stuck until the ring runs out.
     - If the engine keeps advancing `pos16` when stopped: **SAWMILL** keeps firing `Every` auto-repeats and `Slices` while stopped, and a held repeat (`HOLD = 100`, e.g. from automation or MIDI when Stop is pressed) loops **forever** because `still` (`Sawmill.cpp:581`) resets on its own non-silent output while `writing = false` (`Sawmill.cpp:523`) freezes the ring.

---

### SAWMILL (ordered by how soon the owner will notice)

1. **Bottom control row (`Piece`, `Slices`, `Mix`) and status/Live bar are cut off on desktop** — [fx-face.css], [fx-sawmill.js], [desk-repeats.jpg], [desk-slices.jpg], [desk-each.jpg], [desk-hold-and-run-up.jpg]
   - *Case:* Opening SAWMILL in the standard bottom device dock on desktop.
   - *Seen:* In every desktop picture, `.fn-part { min-height: 162px }` plus `.sw-first` (`Plays` + 48 px `Repeat now`) and `.fn-tabs` pushes `Piece`, `Slices`, and `Mix` half off the bottom of the pane and clips the caption/Live line completely (even when `When` has only one visible control, `Every: Never`, leaving a big empty hole above the clipped `Piece`/`Mix` row).

2. **Switching `Slices` (`8 / 16 / 32`) while playing permanently knocks the slicer off the grid and clicks** — [Sawmill.cpp]
   - *Case:* In `Slices` mode, change `Slices` (`CUT`) from 32→16, 32→8, or 16→8 mid-bar (e.g. at beat 1.5, `step.line = 2.5`), or from 8→32 while `step.ready` is true.
   - *Trace:* `seat()` is never called when `CUT` changes. Going 32→8 computes `L = step.line + 2.0 = 4.5, 6.5, 8.5...`, leaving every slice boundary permanently shifted off the beat until a jump or mode switch. Going 8→32 while `step.ready == true` keeps the old `step.seam` and `step.what`, then sets `step.line = step.line + 0.5 < q`, firing up to 3–4 `open()` calls on the same sample in the `guard` loop (`Sawmill.cpp:168`), evicting voices (`VOICES = 4`) with a hard click.
   - *Heard:* Immediate click/stumble and every slice off the beat for the rest of the song.

3. **Jumping to another bar (e.g. Return-to-Start or clicking a bar marker) does not stop active repeats or clear stale slices** — [Sawmill.cpp]
   - *Case:* No loop active; jump backward or forward by an exact whole number of bars (e.g. bar 5 → bar 1, or Chorus → Verse).
   - *Trace:* `fabs(off - round(off / 16) * 16) < 0.05` treats any bar-aligned seek as a seamless wrap (`moved += bars * 16`) instead of calling `jump()`.
   - *Heard:* An active repeat from bar 5 keeps repeating bar 5's audio over bar 1; in `Slices` mode, slices from the old bar play over the new section; a trigger at the jumped-to bar can be skipped if `lastTrig >= q`.

4. **Automating `Mix` to 0% and back replays stale audio from bars ago (`missed()` not overridden)** — [Sawmill.cpp], [Insert.cpp], [FxLib.h]
   - *Case:* Automate `Mix` to 0% for 1+ bars (while SAWMILL's ring holds audio or a run is active), then raise `Mix` back to 100%.
   - *Trace:* `Insert.cpp:573` skips `process()` and calls `missed()`, which SAWMILL does not override. If `Mix` returns on a whole-bar offset, `place()` doesn't even call `jump()`, so the ring and `lineOf[]` still hold audio from before `Mix` dropped to 0%. Even if `jump()` runs, `from = max(from, now - 0.05 * sr)` leaves 50 ms of stale audio readable.
   - *Heard:* Old audio from bars earlier pops back in when `Mix` opens.

5. **Pitched-up / slowed-down / `Doubles` playback can read past `to` into stale audio from 5.4 seconds ago** — [Sawmill.cpp], [Sawmill.cpp]
   - *Case:* `Changes: Doubles` (or `Slower`) combined with positive `Pitch` (e.g. `+12 st`), or `Slices` with positive `Pitch` after a tempo slowdown, or a long held `Doubles` repeat once `writing` freezes (`Sawmill.cpp:523`).
   - *Trace:* `read()` (`Sawmill.cpp:516`) checks `if (z < from || z < 0) continue;` with **no upper bound (`z >= to`)**. With `Doubles` + `+12 st`, `n.at` reaches `now` just as the close fade ends, so `i + half` (`+16` to `+20` samples) indexes `z >= to` and wraps around `ring[]` to audio from 5.4 s ago. In straight mode (`Sawmill.cpp:562`), the check is `z <= now + j` rather than `z < to`, which also reads past `to` once `writing == false`.
   - *Heard:* A brief burst/click of 5-second-old audio at the tail of pitched-up or doubled repeats.

6. **Reversed repeats and slices start early (cutting off the slice's tail/attack) and bleed into the preceding slice** — [Sawmill.cpp], [sawmill.spl]
   - *Case:* `Plays it: Reversed`/`By turns`, or reversed slices such as preset `"Pulled into each snare"` (`SLICE4 = -5`, `SLICE12 = -13`).
   - *Trace:* At seam open (`t = w.line - lead_`, `dt = -lead_`), `Sawmill.cpp:488` sets `n.at = w.from + w.len - g - w.rate * (dt + g) = w.from + w.len - lead_`. By the time `t` reaches `w.line`, `n.at` has already stepped back to `w.from + w.len - (1 + w.rate) * lead_`, and by the end of the slice (`t = w.line + w.len`) it reads `2 * lead_` samples *before* `w.from` (up to 30–60 ms with `Find the hit` on).
   - *Heard:* The reversed snare swell in `"Pulled into each snare"` hits early and ends with a backwards tail of the *previous* slice instead of pulling cleanly into the snare on beat 2.

7. **Tapping `Repeat now` to play/audition pollutes Undo, and cannot unstick a stuck `HOLD = 100`** — [fx-sawmill.js], [PLUGIN-STANDARD.md]
   - *Case:* Press and release `Repeat now` while jamming (not recording).
   - *Trace:* `press()` pushes `ctx.put(HOLD, 100, id)` and `ctx.put(HOLD, 0, id)` to the song command stack, creating an Undo step and wiping Redo (breaking `PLUGIN-STANDARD.md` §1.7: *"one that was only played does not touch Undo"*). Also, if `HOLD` is already 100 (from automation or a saved state), `if (on === (p()[HOLD] >= 50)) return;` ignores clicks so the user cannot release it from the button.
   - *Seen too:* Holding `Repeat now` ([desk-held.jpg]) does not update the picture's highlighted cut or run blocks (`draw()` at `fx-sawmill.js:161` ignores `HOLD`).

8. **Controls with unusable ranges, missing units, and misleading tab/mode layout** — [sawmill.spl], [sawmill.spl], [sawmill.spl], [sawmill.spl], [fx-sawmill.js], [fx-sawmill.js], [phone-slices.jpg], [desk-thirty-two.jpg], [phone-thirty-two.jpg]
   - *`Beats in` (`OFFSET`)* is a 0–63 slider with no unit (`"beats"`) even when `Every = 1 bar` (4 beats) — 94% of the slider wraps modulo 4 (16 times across its travel). `After` also lacks a unit (`"repeats"`).
   - *`Slice 1..32`* sliders stay `-32..32` even when `Slices = 8` or `16`, wrapping modulo `C` across half–three-quarters of their range; screen-reader `aria-valuetext` (`fx-sawmill.js:205`) reads the unwrapped number (`"Slice 12"`) while the badge shows `4`.
   - *Tab naming & dead tabs in `Slices` mode:* Output `Level`, `Heard`, `Seam`, and `Find the hit` are hidden under a tab called **`End`**. In `Slices` mode, `Length`, `Each repeat`, and the pinned `Piece` control remain prominent even though none of them affect slices (only `Repeat now`).
   - *Phone / 32-slice layout:* On phone in `Slices` mode, `Slices (8/16/32)` is buried below 7 controls; tapping a step pops `"Step 1 Slice 1 / Hold for more"` directly over neighboring steps ([phone-slices.jpg]); at 32 slices on desktop ([desk-thirty-two.jpg]) each cell is ~33 px high with the 18 px badge obscuring most of the waveform.
   - *Producer expectations missed:* No Reverse or Mute/Rest button on a slice step (on a phone you must hunt for `-5` or `0` on a 65-step slider), and no Freeze/Lock bar button to keep slicing a favorite bar without overwriting it.

---

### CAMSHAFT (ordered by how soon the owner will notice)

1. **Default `Output` is `+6 dB` (and presets go up to `+8.2 dB`), with no output safety clip** — [camshaft.spl], [camshaft.spl], [Camshaft.cpp], [Camshaft.cpp], [camshaft-desk.jpg]
   - *Case:* Load CAMSHAFT and switch off (or clear) the `Level` lane to use Filter, Pan, Echo, or Room alone — or switch off `Level` in `"Octaves on their toes"` (`+8.2 dB`) or `"Off the kick"` (`+7.7 dB`).
   - *Trace:* `OUTPUT` defaults to knob `75` (`+6 dB`) to compensate for the starting gate pattern's RMS drop (contrary to `PLUGIN-STANDARD.md` §1.3: *"A listening trim cannot fix a quiet starting sound"*). Turning off `Level` leaves `+6 dB` to `+8.2 dB` of raw boost straight into the track, and resonant Filter + Echo + `1.6f * Room` has no output ceiling.
   - *Heard:* Sudden +6 to +8 dB volume jump and master clipping the first time a producer bypasses or clears the Level lane.

2. **Pitch shifter glitches into unpitched dry audio on `+12 st` and higher shifts** — [Camshaft.cpp]
   - *Case:* Any Pitch step of `+12` semitones (`r = 2.0`, as in preset `"Octaves on their toes"` and `"Loose ends"`) up to `+24` semitones (`r = 4.0`).
   - *Trace:* `close = (r - 1) * fadeLen + 4` (388 samples at +12 st, 48 kHz; 1156 at +24 st). `likest()` searches from `lo = close + 0.002 * sr` (484 samples at +12 st). If `likest` chooses near `lo` (e.g. a 100 Hz note with period 480 samples), during the 384-sample fade-in `d` drops by `(r - 1) * fadeLen = 384` samples to `100` samples — immediately `< close` when `fade` finishes! On the next sample `leap()` fires again with `old = 100`, which hits `0.0` only 100 samples into the 384-sample fade-out (`old = clamp(old + 1 - oldRate, 0.0, ...)`), staying pinned at `0.0` (unshifted live audio) for the remaining 5.9 ms of the crossfade. At `+24 st`, `old` hits `0.0` in 34 samples (0.7 ms) of an 8 ms crossfade.
   - *Heard:* Metallic double-pitch glitches / unshifted bleed on octave-up and +2-octave steps. (Also at 192 kHz, `likest()`'s fine correlation window at `Camshaft.cpp:95` is hardcoded to 288 samples = 1.5 ms, shorter than a bass cycle.)

3. **Shortening a lane to hide steps leaves `Level` muting the track and `Filter` darkening it** — [Camshaft.h], [Camshaft.cpp], [Camshaft.cpp]
   - *Case:* Clear the visible steps of a shortened lane (e.g. `length = 8`), or shorten `Echo`/`Pitch` from 16 to 8 so the only non-empty step (step 13 / 15 in the default pattern) is past `length`.
   - *Trace:* `Rows::has(l)` scans all 32 steps instead of `0..s.length[l]-1`. So `used[l]` stays `true` even when all played steps are `.` (rests).
   - *Heard:* An apparently blank `Level` lane mutes the entire track; an apparently blank `Filter` lane stays engaged at `Cutoff`; hidden steps in `Pitch`/`Echo`/`Room` still allocate memory and charge full CPU budget.

4. **Two presets have broken `.?70` / `.?60` syntax that always plays silence** — [camshaft.spl], [Camshaft.cpp], [Camshaft.cpp]
   - *Case:* Load preset `"Loose ends"`, which writes `.?70` and `.?60` on steps 26 and 30 of `LEVEL`.
   - *Trace:* `readRow` parses `.` as `much = 0` and `?70` as `likely = 70`. `held()` evaluates `falls(...) ? 0 : 0`, which is always `0`.
   - *Heard:* The intended probabilistic dropouts are permanent rests every bar.

5. **Song seed (`c.seed`) is ignored — two CAMSHAFT instances roll identical dice** — [Camshaft.cpp], [Camshaft.cpp], [PLUGIN-STANDARD.md]
   - *Case:* Place CAMSHAFT on two tracks with default `Dice = 7`, or change the song's seed.
   - *Trace:* `falls()` hashes only `p[SEED]`, `lane`, and `step`, never `c.seed` (unlike `Sawmill.cpp:156`).
   - *Heard:* Two tracks using probabilistic steps always drop/fire in lockstep.

6. **Sample-rate change while lazily provisioned lanes are in flight leaves Pitch/Echo/Room at the wrong rate** — [Camshaft.cpp]
   - *Case:* Provision CAMSHAFT at 48 kHz (storing `newBend`, `newEcho`, `newRoom`), then change sample rate to 44.1/96 kHz (e.g. device change or export) before `process()` consumes them.
   - *Trace:* `Camshaft::prepare(rate)` re-prepares `bend`, `echo`, `room`, but never re-prepares `newBend`, `newEcho`, `newRoom`.
   - *Heard:* Echo delay times run at the wrong tempo (e.g. 2x too fast at 96 kHz), Room reverb shifts pitch and decay time, and Pitch crossfade/window lengths are wrong.

7. **One `NaN` or `inf` input sample permanently poisons CAMSHAFT's filter (audio thread robustness)** — [Camshaft.cpp], [tests/camshaft.cpp]
   - *Case:* An upstream USER/SPL effect emits a single `inf` or `NaN` sample while audio continues.
   - *Trace:* Unlike MORTAR (`Mortar.cpp:214, 220`) and SAWMILL (`Sawmill.cpp:525, 584`), CAMSHAFT does not sanitize input or recover from non-finite output (and `tests/camshaft.cpp:202` skips checking output on the exact iterations `go % 5 == 0` where it injects `inf`). `isd::Filter` latches `NaN`, and `quiet` never increments while audio keeps arriving (`NaN < HUSH` is false).
   - *Heard:* Track goes permanently dead (`NaN`) until transport reset or silence.

8. **Minor timing edge cases: `swing < 50` spin, loop wrap mid-step, `Glide` fighting `Slide`** — [Camshaft.cpp], [Camshaft.cpp], [Camshaft.cpp]
   - If a song ever supplies `swing < 50` (supported by `Tempo.h:55`), `number()` only walks downward (`--n`), never upward, causing `arrive()` to re-trigger on every single sample (`left = 1`) across the swung interval.
   - When a loop length is not a multiple of the step grid (e.g. `1/8T` on a 7/8 loop), `left = min(TICK, until(to))` does not stop at the loop wrap, landing the wrap up to 15 samples late.
   - On gliding Filter steps with long `Slide` (e.g. `Slide = 180–400 ms`), `w.go(x, s.slide)` starts a slow S-curve at each step edge while `w.base` linearly glides, making smooth ramps step/lag.

9. **CAMSHAFT face & producer usability issues (desk and phone)** — [fx-camshaft.js], [fx-camshaft.js], [fx-camshaft.js], [fx-camshaft.js], [fx-camshaft.js], [fx-face.css], [fx-face.css], [camshaft.spl], [desk-pitch.jpg], [phone-narrow.jpg], [desk-chance.jpg], [phone-long.jpg]
   - *Pitch mouse/touch range is half the real range:* `most(PITCH)` is `12` (`fx-camshaft.js:17`), capping mouse/touch drawing and bar display to `±12`, while keyboard (`fx-camshaft.js:114`), ARIA (`fx-camshaft.js:180`), and the engine (`Camshaft.cpp:421`) go to `±24`.
   - *`Steps are` label crushed to 0 px on desktop:* In [desk-pitch.jpg], `In key | Semitone | Bend` fills the 200 px grid cell and squashes `.ff-name` (`Steps are`) to invisible width (`fx-face.css:60`).
   - *Phone lane on/off lamps violate 44 px tap target:* `.cs-lane.slim .cs-lamp { width: 36px }` (`fx-face.css:256`) overrides `@media (pointer: coarse) { .pl .cs-lamp { width: 44px } }` (`fx-face.css:254`) by higher specificity, shrinking all 7 lane power buttons on phones to 36 px.
   - *Empty wasted row on short phone lanes:* `Math.max(2, Math.ceil(len / 8)) * 82 - 6` (`fx-camshaft.js:157`) leaves a blank 82 px white void below any 2–8 step lane ([phone-narrow.jpg]).
   - *Legibility & naming:* In `Chance` mode ([desk-chance.jpg]), step numbers omit `%` (looking identical to `Steps`); on low bars in [phone-long.jpg], step labels (`3, 6, 9`) collide with the bar edge; filter resonance is named **`Edge`** (`camshaft.spl:103`) instead of Resonance/Q; `Cutoff` tooltip says *"The steps open it from here"* even in `High` mode where higher steps close the lows.
   - *Producer expectations missed:* No right-click erase on steps (`fx-camshaft.js:76, 133` swallows right-click), no Lane Solo, no Shift/Rotate or Randomize lane action, and `Clear` is hidden inside `"Take a pattern"`.

---

### MORTAR (fifth round — almost finished, two real faults remain)

The DSP core (oversampled drive, wave-stable punch, phase-safe low note, glue, sleep/wake, NaN recovery, sample-rate scaling) and the desk/phone face ([mortar-desk.jpg], [mortar-phone.jpg]) are clean and solid. Two concrete faults remain:

1. **Five low-note presets store MIDI note numbers where `.spl` expects 0–100 knob values — putting `"Trap low end"` an octave too high in C** — [mortar.spl], [mortar.spl], [mortar.spl], [Mortar.cpp]
   - *Case:* Load `"Trap low end"` (`NOTE: 29`), `"Rumble under techno"` (`NOTE: 31`), `"Boom bap"` / `"Weight for house"` (`NOTE: 33`), or `"Tight machine"` (`NOTE: 36`) in a C song (or with `In key: Off`).
   - *Trace:* Unquoted preset numbers in `.spl` are 0–100 knob positions (`24 + v/100 * 24`), not MIDI notes (`29, 31, 33, 36` = F1, G1, A1, C2). So `NOTE: 29` and `NOTE: 31` both map to **G1 (MIDI 31)** (confirmed in [mortar-desk.jpg], where `"Rumble under techno"` shows `Note: G1`), `NOTE: 33` maps to **G#1 (MIDI 32)** instead of A1 (`38`), and `NOTE: 36` maps to **A1 (MIDI 33)** instead of C2 (`50`). In C (the default key), `"Trap low end"` (`G1` instead of `F1`) snaps via `In key: On` up to **C2 (65.4 Hz)** instead of down to **C1 (32.7 Hz)**.
   - *Heard:* `"Trap low end"` plays an octave too high in C, and turning `In key` off lands on unintended notes (G#1 on Boom bap / House, G1 on Trap, A1 on Tight machine).

2. **Automating `Mix` to 0% and back resumes a frozen low note and compressor/filter state (`missed()` not overridden)** — [Mortar.cpp], [Insert.cpp], [FxLib.h]
   - *Case:* Kick strikes with `Under > 0` and a long `Ring` (e.g. 1–4 s); `Mix` drops to 0% for a break, then returns to 100%.
   - *Trace:* `Insert.cpp:573` stops calling `process()` and invokes `missed()`, which `Mortar` does not override. `low.b1`/`low.b2`, `Over4`, `dc`, and `gr` stay frozen mid-ring.
   - *Heard:* The old sub-bass note from before the break pops back in when `Mix` comes up.

---

MORTAR: NOT READY
SAWMILL: NOT READY
CAMSHAFT: NOT READY
