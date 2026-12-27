# MORTAR, sixth reading

## First reader

**Two important repairs have landed. The preset notes are corrected, and returning from zero Mix clears the old kick. Full bypass can still bring that kick back.** I also found level changes during playback, a misleading live scale and a phone interaction problem.

I changed nothing. I traced the supplied source and ran calculations in memory against the drawing code and DSP equations. The folder lacks `CLAUDE.md`, the complete engine dependencies, the browser build and the audio fixtures. I could not listen to the engine or run its complete tests. Calculated levels below are distinguished from measured audio.

## 1. What the owner will notice first

### 1. An old kick returns when Mortar is switched back on

**Confirmed.**

`engine/Insert.cpp:426–436`  
`engine/Mortar.cpp:188–191,249–253,397–400`

Strike a kick with Under high and Ring at four seconds. Switch Mortar off during the tail, leave it off for ten seconds of playback, then switch it on.

During the five-millisecond bypass fade, Mortar still processes sound. Once bypass reaches 1, line 432 only sets `prime = delay`. Nothing advances the resonator or calls the new `missed()`.

On return, the old resonance, compressor and filters resume. Priming waits just two or four samples before fading them back in.

**Heard:** an old bass note comes out of an otherwise empty break. The next kick can also inherit compression from before the break.

The repair covers Mix, but misses the On switch. This breaks `docs/PLUGIN-STANDARD.md:21,24`.

### 2. Changing Drive kind can briefly make the kit much louder

**Confirmed in the gain calculation.**

`engine/Mortar.cpp:66–73,209–214,277–281,357–360`

Set Drive to 40 dB, turn Glue off, leave Punch neutral, and switch from Clip to Tape while a loud kick sounds.

Mortar fades the driven signal completely back to the unprocessed level over three milliseconds, changes the curve, then fades the new drive in over six milliseconds.

Using its own loudness table, the saturated Clip output is approximately 0.066 and Tape approximately 0.069. A 0.5 input therefore passes through a point roughly **17 dB louder than either driven endpoint**.

The effect exists at less extreme settings too. At 18 dB of Clip drive, the same calculation gives approximately 14 dB.

**Heard:** a short, conspicuous burst of the original transient while changing kind or moving between presets. The fades avoid an instantaneous discontinuity but introduce a substantial level excursion.

`docs/PLUGIN-STANDARD.md:20,23`

### 3. Sustain can put the previous hit's gain on the next attack

**Confirmed in the follower and gain calculations. Final recording level unverified.**

`engine/Mortar.cpp:159–168,181,322–335,350–361`

Use neutral Attack, no Drive or Glue, and two identical short, sharply starting hits 150 ms apart.

During the gap, the fast follower falls away while `e3` remembers the preceding hit. Sustain reaches its limit. The next hit updates the detector immediately, but the gain takes time to return.

Replaying those equations at 48 kHz with five-millisecond bursts gives the following gain at the second attack.

| Sustain | First sample | After 12 samples | After 24 samples |
|---|---:|---:|---:|
| +25 dB | +24.0 dB | +12.8 dB | +6.8 dB |
| −25 dB | −23.6 dB | −12.8 dB | −6.8 dB |

The oversampling filters and final clip affect the eventual output.

**Heard:** a sharp second attack can be flattened against the clipper or lose its leading edge, even with Attack neutral. This matters particularly on sampled drums with a fast front. The quieter-following-hit measurement in `docs/MORTAR.md:101` does not establish that this case is safe.

### 4. Crossing zero Mix changes the timing of the dry signal

**Confirmed in Insert. The precise audible result depends on the omitted mixer.**

`engine/Insert.cpp:362–366,532–533,572–575,1093–1101`  
`engine/Mortar.cpp:428`

Move Mix from zero to 1%, or automate it repeatedly across zero.

At zero, Mortar reports no delay. At any positive Mix it reports four samples at 48 kHz. Separately, `thru` fades between the original dry signal and the filtered, delayed dry signal with a ten-millisecond time constant, regardless of how little wet signal was requested.

Approximately 6.9 ms into the transition, those two dry paths have equal weight. A four-sample difference gives a cancellation region around 6 kHz at 48 kHz.

There is also a startup case. `atOnce()` sets `wet` directly to target, while `thru` still starts at zero (`engine/Insert.h:124`, `engine/Insert.cpp:328,564`). At full Mix the initial result includes the original input minus the delayed dry signal on top of the wet output.

**Heard:** possible thinning or a bright transient when crossing zero or starting a render. The exact startup case requires checking where the host calls `atOnce()`.

### 5. The new Live scale gives the wrong height for an isolated hit

**Reproduced with the supplied JavaScript.**

`face/fx-mortar.js:72–86,92–100,105–110`  
`docs/MORTAR.md:132–133`

The marks are now present. Their reference moves while the hit is being collected.

`top` falls by 0.004 dB per meter sample. Line 85 repeatedly overwrites `now.top` with that falling value. The completed hit is then drawn against its final reference.

I supplied one −6 dB input peak followed by silence for four seconds at the face's 48 kHz timing. The reference fell almost 12 dB. The original hit was drawn at the **+11 dB ceiling**, instead of 0 dB. An accompanying −8 dB low component reached the bottom of the 150% scale despite being about 79% of the input peak.

**Seen:** the same kick appears to have a different relative height depending on how long the producer leaves before the next kick.

This undermines the scale repair. `docs/PLUGIN-STANDARD.md:128–140`.

### 6. Short Ring settings cause overlapping controls on the phone

**Reproduced in the drawing geometry.**

`face/fx-mortar.js:130–140`  
`tests/mortar.mjs:40–41,81–83`

At the pictured phone width, set Under to 10%, Ring to 40 ms and Out to −25 dB, with neutral Punch.

The calculated handle centres in the approximately 366-pixel-wide drawing are:

| Handle | X | Y |
|---|---:|---:|
| Sustain | 105 | 154 |
| Under | 85 | 165 |
| Ring | 131 | 164 |

The three 44-pixel touch targets overlap. The Sustain and Under captions also compete for the same space.

Line 138 separates Under from Ring, but does not recheck Sustain after moving Ring. Even with ordinary output level, very short rings put the Ring handle across the Under caption at low Under settings.

The browser test checks separation with Trap low end, whose ring is much longer.

**Seen:** a thumb can catch the neighbouring setting, and the words become difficult to distinguish. `docs/PLUGIN-STANDARD.md:37`.

### 7. The picture cannot set Ring to its maximum

**Confirmed.**

`face/fx-mortar.js:61–67,135`  
`face/mortar.spl:34–35`

The picture ends at four seconds, and the handle represents Ring plus 20 ms. The inverse drag calculation clamps time to four seconds before subtracting those 20 ms.

Dragging fully right therefore gives **3.98 s**. A setting of 4 s puts the handle beyond the time axis. Both can display as 4 s.

### 8. The Settings picture can promise an impossible output level

**Confirmed.**

`face/fx-mortar.js:15–41,91–96`  
`engine/Mortar.cpp:409–418`

With Drive, Glue and Punch neutral, turn Out to +25 dB. The drawing predicts a +25 dB increase on its −6 dBFS example hit and stops at its +11 dB drawing ceiling. The engine clips above 0.7 and ultimately limits the wet output to ±1.

The actual maximum increase on that example input is about 6 dB. The drawing also does not apply Mix, Crunch or Damp to its calculated upper curve.

**Seen:** the picture cannot explain what the final clip is doing, or why turning Out further stops producing the expected increase.

`docs/PLUGIN-STANDARD.md:130–138`

## 2. The two earlier readings

| Earlier point | Finding now | Evidence |
|---|---|---|
| A §1, browser engine behind the face | **Still unverified.** The rebuild warning remains. The supplied pictures do not establish that sound works. | `docs/MORTAR.md:136`, `tests/mortar.mjs:15–17,70` |
| A §6 and B §2, old kick after zero Mix | **Mended.** Once the wet fade finishes, `missed()` now resets Mortar, including the resonator, followers, oversampling and compressor. | `engine/Insert.cpp:572–574`, `engine/Mortar.cpp:188–189,249–253` |
| A §6, fully bypassed slot | **Still stands.** The separate bypass path skips the repair. | `engine/Insert.cpp:426–436` |
| A §23, missing vertical scales | **Mended visually.** Both pictures have 0, −12, −24 dB and 100%. Their live reference is faulty as described above. | `face/fx-mortar.js:98–100` |
| A §23 and §6 product gaps, Glue reduction | **Mended.** Both pictures clearly show −6.0 dB. | `face/fx-mortar.js:121–126` |
| A §23, requested and sounding notes | **Mended.** The desk says G1 → D1, and D1 appears in the legend. The snapping arithmetic agrees with the engine. | `face/fx-face.js:95–100`, `face/fx-mortar.js:49–54,125`, `engine/Mortar.cpp:265–269` |
| A §23, More and six settings | **Still stands.** All 13 settings and Mix are exposed, and More is explicitly hidden. | `face/fx-face.js:504–506`, `face/fx-mortar.js:146–151`, `docs/PLUGIN-STANDARD.md:97,107` |
| A §6 product gaps, audition the added note alone | **Still absent.** Listen auditions the complete difference. That behaviour is correct for Listen. A separate low-note audition remains a product suggestion. | `face/fx-face.js:399–413`, `engine/Insert.cpp:438–440`, `engine/Mortar.cpp:402` |
| B §1, five incorrectly encoded notes | **Mended.** All five are now named notes. The original report overstated the problem for Rumble, which already landed on G1 by coincidence. | `face/mortar.spl:66–69,73`, `tests/mortar.test.mjs:30–33` |
| A §5, no ordinary allocation, lock or confirmed buffer overrun | **Still supported** for the visible normal processing path. | See below. |

B's general endorsement of the DSP and face at `docs/effects-b.md:126` was too broad. Its specific observation about sanitising samples inside Mortar is correct, with a qualification at the insert boundary.

## 3. Presets and pictures

The five corrected notes give the following results in ordinary tuning.

| Preset | In key off | In key on, song in C |
|---|---|---|
| Boom bap | A1 | C2 |
| Trap low end | F1 | C1 |
| Rumble under techno | G1 | C2 |
| Weight for house | A1 | C2 |
| Tight machine | C2 | C2 |

Trap therefore reaches the intended 32.7 Hz in C. The regression assertion at `tests/mortar.test.mjs:32` omits Weight for house, although the preset itself is corrected.

I found no remaining definite mismatch between the preset names and their settings. **Blown speaker deserves a quiet-input level check.** Its 18 dB Clip setting gives about 4.2 dB of small-signal gain from the drive calibration alone. Glue can contribute another 1.35 dB of makeup, and Out adds 0.5 dB (`face/mortar.spl:75`, `engine/Mortar.cpp:66–73,294,319`). A quiet low tone can consequently come out approximately 6 dB louder. That is a calculated case, not a finding that the entire preset is 6 LU louder on a kit.

The earlier two-kit measurement and the outstanding Rumble listening check remain documented at `docs/MORTAR.md:110,128–130`.

In the supplied pictures, **I see no cut-off Mortar words on the desk**. On the phone, Low note begins at the bottom of the viewport. That looks like ordinary scrolling, not evidence of a permanently clipped heading. The phone picture does not show the lower controls, so I cannot certify their text or the 200% layout.

One interaction remains inconsistent with the standard. Dragging Under down increases it (`face/fx-mortar.js:68`, explicitly tested at `tests/mortar.mjs:36–37`), while `docs/PLUGIN-STANDARD.md:120` specifies up for more.

## 4. Audio thread

| Check | Finding |
|---|---|
| Allocation | Mortar is constructed by the provisioning path. Its working storage is fixed. No direct allocation found in `Mortar::process`, `sample`, `slow` or `missed`. `engine/Insert.cpp:190–196,1068–1071`, `engine/Mortar.cpp:231–246,431`. |
| Locks | No explicit mutex or waiting loop found. The visible library handoff uses an atomic pointer exchange. |
| Unbounded work | No unbounded search or signal-dependent retry in Mortar. The loudness calculation and peak history have fixed bounds. `engine/Mortar.cpp:66–73,158–168`. |
| Buffer bounds | Insert splits processing into at most 256 samples, matching both `tw` and Mortar's `dry`. The tuning index is clamped. No confirmed overrun through this path. `engine/Insert.cpp:1072–1099`, `engine/Insert.h:257`, `engine/Mortar.cpp:233,268`. |
| Callback spikes | A dirty insert reset can clear both three-second shared rings and reset every provisioned library. At 192 kHz the rings alone total 2,304,000 bytes if provisioned. Bounded, but deadline safety is unmeasured. `engine/Insert.cpp:35–37,302–316,352,558–559`. The new Mortar `missed()` does **not** perform that shared reset. |

Three further qualifications matter.

- **Non-finite samples can survive the insert.** Mortar sanitises its working input at `engine/Mortar.cpp:215`, but `engine/Insert.cpp:1100–1101` mixes against the original input. A NaN there stays NaN even at full Mix. The sleeping path also copies the raw input at `engine/Mortar.cpp:202`. Recovery inside the DSP does not guarantee finite output from the slot.
- **The new missed reset leaves `waiting()` true.** `calm()` sets `asleep = false`, `waiting()` returns `!asleep`, and subsequent missed calls do nothing once `met` is false (`engine/Mortar.cpp:188–191,253`). A zero-Mix Mortar can therefore report outstanding work indefinitely. Whether that keeps a rack awake requires the missing caller.
- **Reset does not reset the Punch history's timing position.** `Stands::calm()` clears the levels but leaves `at` and `spot` alone (`engine/Mortar.cpp:161–168,249–253`). Replaying the follower equations with different initial `at` positions produced about 1.5 dB difference in extreme Sustain gain 58 ms after the same transient. The host's export lifecycle is missing, so I cannot establish whether repeated exports encounter this difference.

I found no evidence of a self-sustaining resonator on continuously processed silence. The confirmed returning tone comes from bypass freezing the state.

The missing `Shaper.h`, `FxLib.h`, tap implementation, slot definition and engine caller prevent a complete callback certification. In particular, the cost of copying `InsertSlot` at `engine/Insert.cpp:428` cannot be established from this folder.

## Verdict

The bypassed kick alone prevents acceptance. The Drive transition, repeated-hit gain, live reference and phone handle collisions provide independent reasons to hold it under `docs/PLUGIN-STANDARD.md:229`.

NOT READY
## Second reader
### 1. Previous readings (`effects-a.md` and `effects-b.md`)

1. **Browser build behind the effects** (`docs/effects-a.md:9–15`) — **Still stands (unverifiable here).** [docs/MORTAR.md:136] still says *"The engine in `ui/` has to be built again before the page can sound it,"* and [tests/mortar.mjs:16–17] mocks live meters. The compiled `ui/` binary is outside this folder, so I cannot confirm whether it has been rebuilt.
2. **Old kick / low note resumes after `Mix` goes to 0% and back, or after bypass** (`docs/effects-a.md:70–85`, `docs/effects-b.md:133–136`) — **Split: `Mix = 0%` is mended; bypass (`On → Off → On`, noted at `docs/effects-a.md:81`) still stands.**
   - *Mended:* [engine/Mortar.cpp:189] now overrides `void missed() override { if (met) reset(); }`, called by [engine/Insert.cpp:573] once `Mix` fades to `0%`, clearing `low`, `Over4`, `gr`, `stands`, and `dc` via `calm()` ([engine/Mortar.cpp:249–254]).
   - *Still stands:* [engine/Insert.cpp:432] (`else prime = delay;`) never calls `missed()` while bypassed (`s.on == 0 && bypass >= 1`). Detailed below.
3. **Five low-note presets stored MIDI note numbers instead of 0–100 knob values** (`docs/effects-b.md:128–131`) — **Mended.** [face/mortar.spl:66–69,73] now name the notes (`"A1"`, `"F1"`, `"G1"`, `"A1"`, `"C2"`), verified in [tests/mortar.test.mjs:31–32]. `"Trap low end"` (`F1`, `In key: On`) now resolves to `C1` (32.7 Hz) in C.
4. **Picture lacked vertical level scales, readable Glue GR value, and requested-vs-sounding Note readout** (`docs/effects-a.md:315–322,373`) — **Mended.**
   - Vertical marks `0 dB`, `−12`, `−24`, and `100%` are drawn at [face/fx-mortar.js:100] (visible in [pictures/mortar-desk.jpg] and [pictures/mortar-phone.jpg]).
   - Numeric Glue GR is drawn at [face/fx-mortar.js:126] (`−6.0 dB` in both pictures).
   - Requested vs. sounding note (`G1 → D1`) is formatted by `says()` at [face/fx-mortar.js:52–55] via [face/fx-face.js:95,100] (visible in [pictures/mortar-desk.jpg], tested at [tests/unit.mjs:33]).
5. **Custom board hides `More` and exposes 14 controls instead of at most 6** (`docs/effects-a.md:326`) — **Still stands** as a deliberate deviation from [docs/PLUGIN-STANDARD.md:97,107]: [face/fx-face.js:504–506] sets `wider.hidden = true` and [face/fx-mortar.js:146–152] shows all six groups at once.
6. **No independent audition for the low note** (`docs/effects-a.md:373`, non-blocking wish) — **Still stands.** `Listen` ([engine/Insert.cpp:439]) only plays delayed input minus full output.

---

### 2. Faults (ordered by how soon the owner would notice)

1. **Browser engine build status unconfirmed** — [docs/MORTAR.md:136]
   - *Case:* Open MORTAR in the browser and play a kit.
   - *Trace:* `docs/MORTAR.md:136` still states the `ui/` engine must be rebuilt before the page can sound it. I cannot check the compiled binary because it lies outside this folder.
   - *Heard:* If unbuilt, the face responds visually while the audio is silent/dry or runs an older build without `missed()`.

2. **Bypassing MORTAR (`On → Off → On`) during playback freezes and resurrects an old low note and glue/punch state** — [engine/Insert.cpp:418–432,434–444], [engine/Insert.h:154–155], [engine/Mortar.cpp:189]
   - *Case:* Load `"Trap low end"` (or set `Under = 80%`, `Ring = 4 s`). Let a kick strike, switch MORTAR **Off** (`s.on = 0`) for several seconds during playback, then switch it back **On** (`s.on = 1`) during a break or silence.
   - *Trace:* Because `mortar::late(sr) > 0`, `inPath()` ([engine/Insert.h:155]) keeps the slot active during playback. `routed()` processes for the 5 ms fade-out (`bypass < 1`, [engine/Insert.cpp:426–430]), then hits `else prime = delay;` ([engine/Insert.cpp:432]) without ever calling `libs[i]->missed()`. `Mortar`'s `low.b1`/`low.b2`, `gr`, `e2`/`e3`, `Over4`, `dc`, and `sm[]` stay frozen mid-ring. Turning `s.on = 1` re-enters `Mortar::process()` with that stale state and fades it back in over 5 ms after `prime` (4 samples at 48 kHz).
   - *Heard:* The old sub-bass note from before bypass pops back in and rings out its remaining tail, along with frozen compressor gain reduction and stale filter state.

3. **The picture ignores `Mix` in Settings mode, and Live mode's low-note lobe and Glue meter ignore `Mix`** — [face/fx-mortar.js:57–144,148], [engine/Mortar.cpp:402], [engine/Insert.cpp:1089–1102] (breaks [docs/PLUGIN-STANDARD.md:138])
   - *Case:* Use MORTAR as a parallel drum bus (`Mix` at `25%` or `0%`) with Punch, Glue, Out, or Under active.
   - *Trace:* `fx-face.js:210` passes `face.mix()`, but `shape()` in `face/fx-mortar.js` never reads it. With transport stopped (Settings mode), turning `Mix` from `100%` to `0%` does not move the drawn `Out` curve or the `Under` lobe at all. In Live mode, `Mortar.cpp:402` pushes unmixed `deep` and `gr * glued.v` to `tapSink`, and unlike `InsertProc::user()` ([engine/Insert.cpp:1180–1182]), `InsertProc::lib()` ([engine/Insert.cpp:1089–1102]) never scales `tapSink` by `wet`.
   - *Heard / Seen:* At `Mix = 10%`, the producer hears 90% dry drums with a faint low note and light parallel glue, while the Settings picture shows 100% wet processing and the Live picture shows a full-height low-note lobe and full wet Glue reduction (e.g. `−6.0 dB`).

4. **Automating or modulating `Mix` up from a song saved at `Mix = 0%` omits `bypassLine`, breaking `Listen` and bypass fade** — [engine/Insert.cpp:213,362–366,399–404,417], [engine/Insert.h:155]
   - *Case:* Save/load a song with MORTAR at `Mix = 0%`, raise `Mix` during playback via automation or modulation (without a new `provisionMicro` snapshot), then press **Listen** or toggle **Off**.
   - *Trace:* `bendLatency()` ([engine/Insert.cpp:363]) returns `0` when `s.mix <= 0`, so `insertCanLate()` ([engine/Insert.cpp:399–404]) returns `false` for `INS_MORTAR` (it only special-cases `INS_USER`, despite `insertMostLate()`'s comment at line `390`). `provisionMicro()` ([engine/Insert.cpp:213]) therefore never allocates `bypassLine`. When `Mix` later rises above `0%`, `bypassLine.get()` at line `417` is still `nullptr`: `dl, dr` are not delayed by 4 samples, and `inPath()` ([engine/Insert.h:155]) drops the slot immediately on bypass. *(Conditional on `Engine.cpp`, outside this folder: I cannot verify whether automation moving `Mix` from `0%` triggers `provisionMicro()` or stays purely on the audio thread.)*
   - *Heard:* `Listen` produces a 4-sample comb-filtered residual instead of true difference, and switching **Off** during playback jumps 4 samples without the 5 ms crossfade (audible click).

5. **Factory presets display off-round `Ring` values (`798 ms` for `"0.8s"`)** — [face/mortar.spl:66,68,69], [pictures/mortar-desk.jpg]
   - *Case:* Load `"Rumble under techno"` (`RING: "0.8s"`), `"Boom bap"` (`"0.25s"`), or `"Weight for house"` (`"0.3s"`).
   - *Trace:* `pictures/mortar-desk.jpg` shows `Ring: 798 ms` (`0.04 * 100^(65/100) = 798.1 ms`), because the preset's exact knob position (`65.0515`) is rounded to integer `65` when parsed from `.spl` (`spl-effect.js` is outside this folder; `"0.25s"` → `252 ms`, `"0.3s"` → `303 ms`), even though [face/fx-face.js:175–176] stores `mortar` edits to 4 decimal places.
   - *Heard / Seen:* Inaudible (2–3 ms), but visibly odd on the desktop face (`798 ms`).

6. **Phone handle collisions below 44 px when `Out` is pulled far down (`-15` to `-25 dB`)** — [face/fx-mortar.js:93,130–140] (breaks [docs/PLUGIN-STANDARD.md:37] at extremes)
   - *Case:* On a 390 px phone (`W ≈ 298`), set `Out` to `-20 dB` (or `-25 dB` with `Attack: -12.5 dB`, `Sustain: -25 dB`, `Under: 5%`, `Ring: 0.04 s`).
   - *Trace:* `ATTACK` (`x = 52.5`) and `UNDER` (`x = 84.1`) are `31.6 px` apart horizontally; lowering `Out` drops `ATTACK` down to `base` (`y = 107..146.6`), overlapping `UNDER`'s 44 px touch target and pushing the `"Attack"` label (`x = 67.5`) across the `UNDER` handle. At `Out = -25 dB, Sustain = -25 dB, Under = 5%, Ring = 0.04 s`, `at22` shifts `SUSTAIN` to `(103.6, 136.6)`, within `22 px` of `UNDER` and `28 px` of `RING`. (All 16 factory presets and normal `Out` values stay ≥ 44 px apart on both pictures.)
   - *Seen:* Crowded/overlapping touch targets and labels on phone at extreme negative `Out`.

7. **Minor non-determinism across `reset()` on a reused instance** — [engine/Mortar.cpp:161,165,227,251]
   - *Case:* Play drums, locate/reset the existing `Mortar` instance, and replay the same passage.
   - *Trace:* `Stands::calm()` ([engine/Mortar.cpp:161]) clears `cell[]` and levels but does not reset `at` or `spot` to `0`, shifting the 32 ms window phase by up to 2.5 ms on the first hit after `reset()`. (Offline exports create a fresh engine, so exports still match each other.)
   - *Heard:* Virtually inaudible; minor consistency defect.

*Checked and clean:* All 16 presets in [face/mortar.spl:60–75] match their names and compensate output trim; both [pictures/mortar-desk.jpg] and [pictures/mortar-phone.jpg] have no clipped or ellipsized labels; all 13 settings behave smoothly at `0` and `100` across 44.1–192 kHz with `Safe` clamping output within `±1.0`; `Low` decays cleanly to sleep with no stuck tone outside the bypass bug above. *(One unverified UI question: whether toggling `In key` or changing song key while `Note` itself is unchanged re-runs `format` inside `ctl.sees(v)` at [face/fx-face.js:100,134] — `controls.js` is outside this folder, so I cannot confirm.)*

---

### 3. Audio thread

- **Allocations / frees:** None in `Mortar::process()` or `InsertProc::lib()`. `provisionLib()` ([engine/Insert.cpp:190–197]) allocates once off the audio thread; `libAsked[i]` is latched permanently so `libs[i].reset(f)` ([engine/Insert.cpp:1070]) only ever populates a `nullptr` and never frees on the audio thread.
- **Locks:** None (lock-free `atomic::exchange` only).
- **Unbounded work / denormals / NaN:** All per-sample and per-tick loops have small constant bounds (`COUNT = 13`, `CELLS = 13`, `h <= 2`, `evened` 32 steps only when `Drive`/`Kind`/`Crunch` moves); explicit flush-to-zero thresholds and 0.25 s sleep ([engine/Mortar.cpp:200–206,223–227]); input and output NaN/Inf recovery ([engine/Mortar.cpp:29,215,221]).
- **Buffer bounds:** In-bounds when called through `InsertProc::lib()`, which chunks blocks to `m <= 256` ([engine/Insert.cpp:1072–1073]). **Caveat:** `Mortar::dry[2][256]` ([engine/Mortar.cpp:202,218,221,233]) is indexed up to `n - 1` with no `n <= 256` check inside `Mortar::process()`; `FxLib.h` is outside this folder, so I cannot verify whether `n <= 256` is an enforced contract for direct/plugin callers.

NOT READY
