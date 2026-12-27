I inspected and simulated [engine/Mortar.h](engine/Mortar.h), [engine/Mortar.cpp](engine/Mortar.cpp), [engine/FxLib.h](engine/FxLib.h), [engine/Insert.h](engine/Insert.h), [engine/Shaper.h](engine/Shaper.h), [test/mortar_test.cpp](test/mortar_test.cpp), [fx-mortar.js](fx-mortar.js), [mortar.spl](mortar.spl), [MORTAR.md](MORTAR.md), [third-codex.md](third-codex.md), [third-gemini.md](third-gemini.md), [mortar-desk.jpg](mortar-desk.jpg), and [mortar-phone.jpg](mortar-phone.jpg). Nothing was changed.

---

### 1. Third-round faults

| Third-round fault | Verdict | Code & verification |
|---|---|---|
| Two-resonance kick cancellation / pitch release | **Gone with the old design** (mended in practice) | [Mortar.h:1-18](engine/Mortar.h#L1-L18) removes `Kick`; [Mortar.cpp:119-127](engine/Mortar.cpp#L119-L127) uses a passive bandpass + `with` step-back. Round 3's `155→50 Hz + 35 Hz` kick improves from `-18.4 dB` to `-0.40 dB` min 20 ms wet/dry. |
| Muted note suddenly returns (`shy` + tiny 90 Hz sine) | **Gone with the old design** | `shy` and the untied oscillator are gone ([Mortar.cpp:112-128](engine/Mortar.cpp#L112-L128)). Round 3's faded kick + `0.0005` 90 Hz sine at 250 ms (`Ring 0.75 s`) stays at `-79 dBFS` with no reappearance. |
| Quiet strokes depend on sleep & block size | **Mended in part** | [Mortar.cpp:209](engine/Mortar.cpp#L209) preserves `e3`, `gr`, `low`, `beat` across sleep and [Mortar.cpp:271-275](engine/Mortar.cpp#L271-L275) (`wake()`) decays them by `slept`. Round 3's sample-12,240 `Tight machine` case now agrees within `-89 dB` across 128/256 blocks. **Remaining leak:** `wake()` omits updating `cut` for `gr` (see §3), and `Low::slept()` ([Mortar.cpp:93](engine/Mortar.cpp#L93)) leaves `Low::slowE` un-decayed (`-0.22 dB` on `-54 dBFS` kicks after sleep). |
| Detector differs by sample rate (`snapA` / `snap > 4`) | **Gone with the old design** | `Kick` is gone; `Low` scales all filter/control constants to `sr` and `sr / ctl` ([Mortar.cpp:86-90](engine/Mortar.cpp#L86-L90), [Mortar.cpp:149](engine/Mortar.cpp#L149)). Round 3's `50+20 Hz, 0.05` sweep matches within `0.01 dB` across `44.1–192 kHz`. |
| Stereo click on fast doubles / opposite-panned kicks (`both`/`one` reset while `aside > 0`) | **Gone with the old design** | Side subtraction (`aside`, `asideTo`, `both`, `one`) is removed; [Mortar.cpp:375-380](engine/Mortar.cpp#L375-L380) adds mono `deep` equally to L and R and subtracts nothing. |
| Stale `asideTo` survives silence after `!t.tied` | **Gone with the old design** | `asideTo` removed. |
| Kick-2 ducking on fast pairs (`aside` decay) | **Gone with the old design** | Replaced by resonator re-strike (see §2 for the new pair behavior). |
| `rolls = true` restart leak & `kickAt()` / 50 Hz summed roll misses | **Gone with the old design** | No state-machine detector; summed 50/55 Hz 80 ms rolls and `kickAt()` 75 ms rolls now hit 6/6. |
| False transient occupies detector (110 Hz thump 50 ms before kick) | **Gone with the old design** | No 75 ms lock-out; the kick after the thump rings normally (`0.220` vs `0.21` alone). |
| Late swell from earlier peak | **Gone with the old design** | No retained half-cycle peak table. |
| Quiet misses (`1e-3` floor) | **Mended in part** | Old hard gate is gone, but [Mortar.cpp:100](engine/Mortar.cpp#L100) still has `(e + 1e-3) / (slowE + 1e-3)`. A `-60 dBFS` (`0.001`) kick now gets a note (`-2.5 dB` rel vs `-1.2 dB` at `-14 dBFS`), rolling off sharply below `-60 dBFS` (`-17.7 dB` rel at `0.0005`). |
| Sustained or falling bass falsely triggers (55 Hz 135° sine) | **Not mended** (by design, worse on plucked bass) | [Mortar.cpp:100-103](engine/Mortar.cpp#L100-L103). The decaying 55 Hz 135° sine now triggers strongly (`+1.1 dB` rel), and a plucked C2 synth bass triggers at `+8.9 dB` above its own fundamental (see §2). |
| Under off/on retains detector | **Mended** | [Mortar.cpp:262](engine/Mortar.cpp#L262) (`if (!listens) low.reset();`). |
| Drive compensation fixed at strike / `heard()` ignores `swap` | **Gone with the old design** | `heard()` is gone; `Low` reads post-Drive `before` ([Mortar.cpp:370-375](engine/Mortar.cpp#L370-L375)) and `bend` is smoothed ([Mortar.cpp:253](engine/Mortar.cpp#L253)). |
| Glue Off→On `+3.1 dB` overshoot burst | **Mended** | [Mortar.cpp:300](engine/Mortar.cpp#L300) changes `else made = lift` to `else made = 0`, so makeup rises at `glueUp` in lockstep with `gr`. Over a `-6 dBFS` tone at `-20/-30/-40 dB` Threshold, overshoot is `≤ 0.0 dB`. |
| Punch `-36 dB` Sustain cut & ghost-note crushing | **Mended** | [Mortar.cpp:245](engine/Mortar.cpp#L245) & [Mortar.cpp:284](engine/Mortar.cpp#L284) match the panel's `-25..+25 dB` range (`clamp(..., 0, 25)`). [Mortar.cpp:293](engine/Mortar.cpp#L293) pulls `e3` toward `e1` on new hits (`anew = 2 ms`), reducing `-20 dB` ghost-note loss from `-16..-19 dB` to `-3.0 dB` (`Dry the room`) and `-5.2 dB` (`Tight machine`). |
| Damp `24 dB` knob cuts only `-11.2 dB` at 10 kHz | **Mended** | `mortar.spl:24` rescales `Damp` to `0..10 dB` at 10 kHz; [Mortar.cpp:251](engine/Mortar.cpp#L251) & [Mortar.cpp:265-269](engine/Mortar.cpp#L265-L269) (`shelf()`) solve the exact quadratic, hitting `-3.00 / -6.00 / -10.00 dB` at 10 kHz across `44.1–192 kHz`. |
| Crunch `+5.0 dB` small-signal HF boost | **Not mended** | [Mortar.cpp:247-249](engine/Mortar.cpp#L247-L249) is unchanged: small-signal HF gain is still `+3.25 dB` at 80% and `+4.97 dB` at 100%. |
| Out zippering (`10 ms` smoother) | **Not mended** | [Mortar.cpp:151](engine/Mortar.cpp#L151), [Mortar.cpp:226](engine/Mortar.cpp#L226) keep `easyOut` at `10 ms` (`MORTAR.md:92` notes `-33 dB` under `Out` turns). |
| Dry/wet half-oversample averaging mismatch below clip | **Not mended** | [Mortar.cpp:391](engine/Mortar.cpp#L391) still averages `y[k]` with `clip.last` below `Safe::AT` while dry (`u[..][2..3]`) skips it. |
| Repeated pitch `exp()` every 16 samples | **Mended** (for standard tuning) | [Mortar.cpp:229-233](engine/Mortar.cpp#L229-L233) caches via `midiNow` (recomputes every 16 samples only when `c.tune != nullptr`). |
| Subnormals in `low1`, `low2`, `aside` | **Gone with the old design** | Those variables are gone, but `Low::on` introduces a new subnormal (see §3). |
| `dry[2][256]` overrun & `Over4` `h = times / 2` | **Was not a fault** | Confirmed in [FxLib.h:48](engine/FxLib.h#L48) (`≤ 256`) and [Shaper.h:26](engine/Shaper.h#L26) (`times ∈ {2, 4}`). |

---

### 2. The new low note (`Low`, [engine/Mortar.cpp:79-139](engine/Mortar.cpp#L79-L139)) vs [MORTAR.md](MORTAR.md)

The passive trapezoidal SVF core ([Mortar.cpp:119](engine/Mortar.cpp#L119)) and the four-factor weight thresholds ([Mortar.cpp:100-103](engine/Mortar.cpp#L100-L103)) match `MORTAR.md:40-48` to the digit, and `Re(H) ≥ 0` holds at every sample rate. However, tracing and simulating `Low` reveals **three major behavioral failures** against `MORTAR.md`'s claims:

1. **"`60 dB down at Ring`" and "`0 cents off`" fail on real kicks and short rings:**
   - **Feed choking destroys `Ring` on punchy kicks:** Because `on` decays with `tau = 100 ms` ([Mortar.cpp:89, 102](engine/Mortar.cpp#L89)) and `feed = in * open` (`FED = 5 ms`) enters the resonator's **damping** denominator `damp + feed` ([Mortar.cpp:119, 134](engine/Mortar.cpp#L119)), `Low` stays heavily damped (`T60 = 34–200 ms`) for 150–250 ms after the kick, dragging the note down with the kick's own fast decay before `Ring` ever takes over. On a 30 ms kick with **`Ring = 4.0 s`**, the note is already **`-39.6 dB` down at `+200 ms`** (expected `-3.0 dB`) and **`-58.2 dB` at `1 s`**. Even on the test's own 60 ms kick with **`Ring = 1.0 s`**, it is `-43.7 dB` at `0.5 s` and `-75.1 dB` at `1.0 s` ([test/mortar_test.cpp:154](test/mortar_test.cpp#L154) hid this by measuring the late slope starting at `+730 ms`).
   - **Lean locks the pitch to the kick for the entire audible tail:** On a 100 ms 55 Hz kick with `Trap low end` (`F1 = 43.65 Hz`, `Ring = 1 s`), `shift` holds the note at **`51.7 → 55.2 Hz` (`+313 cents` sharp)** from `+100 ms` all the way to `-63 dB` at `+800 ms`; it never reaches `Note` while audible. The same occurs on `Rumble under techno` (`D1`: `+512 cents` sharp) and `Weight for house` (`+468 cents`).
   - **Short `Ring` + low `Note` sags flat and can overdamp:** [Mortar.cpp:134](engine/Mortar.cpp#L134) sets `damp = log(1000) / (pi * note * ring)` without pre-warping `g` for damped frequency $\omega_0\sqrt{1-\text{damp}^2/4}$. At `Ring = 0.1 s`, G1 (49 Hz) rings `-45 cents` flat and C1 (32.7 Hz) rings `-104 cents` flat; at `Ring = 0.04 s`, G1 is `-327 cents` flat, and `C1 + In key G` (`24.5 Hz`, MIDI 19 at [Mortar.cpp:231](engine/Mortar.cpp#L231)) has `damp = 2.24 > 2` (overdamped, non-oscillating, T60 stretched to `73 ms`).

2. **Stability while `Note`, `Ring`, and `shift` move — energy-stable, but musically fragile under other kit hits:**
   - Because the TPT SVF satisfies $(b_1'^2 + b_2'^2) - (b_1^2 + b_2^2) = -4 g (\text{damp}+\text{feed}) y_1^2 \le 0$ for any $g > 0$, it **cannot blow up** even when `Note` (32.7↔130.8 Hz), `Ring` (0.04↔4 s), and `shift` (-30↔+40 Hz) toggle every few milliseconds (`max_d2 < 0.0006` on `Ring` jumps).
   - **However, unweighted `wide` corrupts ringing notes whenever another drum hits:** [Mortar.cpp:121](engine/Mortar.cpp#L121) feeds full-band `x` directly into the wide (`Q = 0.5`) bandpass `z1/z2` even when `w == 0`. When a 190 Hz backbeat snare lands at `0.45 s` during a ringing `Trap low end` (`Ring = 1 s`) note, `shift` whips rail-to-rail (`-30` to `+40 Hz`), `with` chops between `0` and `1`, AM/FM sidebands rise `+12 dB` into `100–400 Hz`, and the `+40 Hz` lean doubles the effective damping rate (`damp * hz / note`), **permanently killing `8–11.4 dB` of the sub tail**. Even a 6 kHz hi-hat pulls `shift` to `-30 Hz` and dips `with` to `0.14` (`-0.8 dB`).

3. **Decay to silence, rate & block-size invariance:**
   - **Silence:** Once `in == 0`, `b1` and `b2` decay strictly below `1e-18`, flush to exact `0` ([Mortar.cpp:110](engine/Mortar.cpp#L110)), and stay `0` via the short-circuit at [Mortar.cpp:117](engine/Mortar.cpp#L117). (See §3 for `on`/`most`/`own`/`wide1`/`wide2` leftovers.)
   - **Sample rate:** Verified across `44.1, 48, 88.2, 96, 192 kHz` — within `0.02 dB` (`MORTAR.md:78` holds).
   - **Block size:** `Low` itself is block-size invariant while awake, and nearly so across sleep (`-0.22 dB` on `-54 dBFS` kicks because `Low::slept()` omits `slowE`), **except** `Mortar::wake()` breaks block-size invariance when `Glue` is on (see §3).

4. **Two kicks close together:**
   - No clicks (`d2 ≤ 0.00023`) and minimal cancellation (`≥ -0.40 dB` across a 35–130 ms phase sweep with `Ring = 2 s`).
   - **Level swing:** On a close double (`49 ms`, `Ring = 2 s`), Kick 2's note peak surges **`+5.4 dB`** above Kick 1 (summing with the previous ring while both kicks overlap), while a quiet kick (`-20 dB`) 250 ms after a loud kick (`Ring = 0.15 s`) gets **`-7.3 dB` less note** than alone because `most`/`own` hold for `1.5 s` ([Mortar.cpp:106](engine/Mortar.cpp#L106)).

5. **A bass on the same bus, and user honesty:**
   - A plucked/synthesized bass (whose harmonics decay faster than its fundamental) triggers `Low` loudly — up to **`+8.9 dB`** above its fundamental in simulation — and a steady 73.4 Hz bass underneath a kick causes violent `shift` (`-18..+40 Hz`) and `with` (`0.008..1.0`) warbling throughout the ring tail.
   - **Not said honestly where a user would see it:** The warning exists only in [MORTAR.md:67, 105](MORTAR.md#L67) (an engineering doc). Neither [mortar.spl:4, 7, 26](mortar.spl#L4) nor [fx-mortar.js](fx-mortar.js) tells the producer that a bass or 808 on the same bus will misfire or warble the low note.

---

### 3. New faults

1. **Wake click / block-size mismatch with `Glue` ON ([Mortar.cpp:172](engine/Mortar.cpp#L172), [Mortar.cpp:255](engine/Mortar.cpp#L255), [Mortar.cpp:271-275](engine/Mortar.cpp#L271-L275)):** On wake, `settle()` runs with `fresh == true` and sets `cut.go(gain(made * glued.end), 1, true)` without `gr`, and `wake()` updates `push` but **forgets to update `cut`**. When a waking stroke starts on sample 0 of a block (`Threshold -30 dB`, `0.2` tone after a `0.6` burst + `0.26 s` silence), the first `ctl - 1` samples (3 at 48 kHz, 7 at 96 kHz) jump by **`+0.067` full-scale (`+2.1 dB`)**, diverging between `block = 128` and `block = 256` ([test/mortar_test.cpp:209](test/mortar_test.cpp#L209) missed this because its stroke wasn't block-aligned).
2. **Subnormal in `Low::on` (and un-flushed `most`/`own`/`with`) ([Mortar.cpp:102, 110, 126](engine/Mortar.cpp#L102)):** `on` decays by `on * onset` (`tau = 0.1 s`) every `ctl` samples and is missing from the flush list at line 110. Under continuous non-kick audio (hats/snare keeping Mortar awake), `on` enters IEEE-754 double subnormals (`< 2.225e-308`) at **~71 s** and stays subnormal for ~3.6 s. `most`/`own` can similarly hit subnormals after an ~18-minute sleep in `Low::slept()` ([Mortar.cpp:93](engine/Mortar.cpp#L93)), and `with` if held at `0` for `> 1.4 s`.
3. **Stale `damped` cache across sample-rate changes ([Mortar.cpp:148-160, 212, 251](engine/Mortar.cpp#L251)):** `prepare()` / `reset()` never reset `damped = -1`, so changing sample rate while `Damp` stays at the same knob value reuses the previous rate's `dullTo` (~`0.4 dB` error between 44.1 and 192 kHz).
4. **State left behind in `Low` ([Mortar.cpp:90, 92, 105-108, 117](engine/Mortar.cpp#L90)):** `Low::reset()` and `Low::still()` do not zero `turn` (so `set()` inside `reset()` uses the stale `turn`); when `w == 0 && high == 0`, `most`/`own`/`tall` freeze indefinitely while awake; when line 117 short-circuits, `wide1`/`wide2` are not cleared.
5. **Bounded audio-thread work:** Verified clean — every loop in `process()`, `settle()`, `sample()`, `evened()` (fixed 32 evaluations), and `Low` is strictly `O(1)` per sample with no allocations, locks, or unbounded searches.

---

### 4. [mortar-desk.jpg](mortar-desk.jpg) and [mortar-phone.jpg](mortar-phone.jpg) with [fx-mortar.js](fx-mortar.js)

Both views are a big step up from round 3: the `Live` vertical cliff is faded out smoothly, the faint dotted settings curve grounds the four blue handles, the `Glue` GR bar is present in the legend, and phone now puts `Drive → Punch → Top` immediately visible in true signal-flow order so a producer sees at once that it is a full drum-bus shaper. Remaining issues:

- **Lower trace vs `Out` / `Glue` mismatch & idealized `Ring`:** [Mortar.cpp:379](engine/Mortar.cpp#L379) still taps `deep` *before* `Glue`, `Out`, clipping, and `Mix`, while [fx-mortar.js:89](fx-mortar.js#L89) plots it against the output trace (and [fx-mortar.js:46, 84](fx-mortar.js#L46) draws a pure `Ring` triangle that dramatically overstates the real choked tail on punchy kicks, while `hit()` omits `Crunch`, `Damp`, `Safe` clip, and `In key`). Turning `Out` down also shifts the `Attack`/`Sustain` handles down while leaving `Under` unmoved.
- **Second-hit leak in `Live`:** [fx-mortar.js:68, 86](fx-mortar.js#L68) fades out `in`/`out` at `now.end` while continuing to plot `z[2]` (`key`) past it.
- **Phone touch targets & missing `Live` indicator:** On phone (`~320 px` plot width), at minimum `Ring` (`40 ms`) and low `Under`, the `Under` (`x ≈ 59 px`) and `Ring` (`x ≈ 88 px`) handles sit only **`~29 px`** apart (below 44 px touch targets) and the `"Under"` text label collides directly with the `Ring` dot. Also, `• Live` (which sits far away in the bottom-right corner on desktop) is missing altogether on phone despite the live trace and active `Glue` bar being drawn.
- **Naming, feedback & repetition:** `Drive` is still repeated on both desktop and phone (`Drive` heading + `Drive 10 dB` slider; `Kind` is labeled on phone but unlabeled on desktop); `Output` repeats `Out`. The `Glue` GR bar has no dB scale/readout. With `In key: On` on a `D dorian` song ([mortar-desk.jpg](mortar-desk.jpg)), `Note` still reads `G1` with no indication that it resolved to `D1`. `Rumble under techno`'s `"0.5s"` still displays as `504 ms`.

---

### 5. Presets in [mortar.spl](mortar.spl)

All 16 presets remain unheard by ear ([MORTAR.md:107](MORTAR.md#L107)); setting `KEY: "On"` on all five low-note presets and fixing `Damp` (`Tame the hats` at `6 dB` = true `-6.0 dB` at 10 kHz) improved the set, but several will still disappoint on a real kit:

- **`Trap low end` (`:68`):** Most likely to disappoint. On punchy 30–60 ms trap kicks, `feed`-choking cuts `Ring: 1 s` down `-30` to `-52 dB` by `300 ms` (no true 808 tail); on a 100 ms kick, `shift` locks the note to the kick's pitch (`+313 cents` off F1); a backbeat snare chops the sub tail by `-8..-11 dB`; `Drive: 4 dB` gives `-21.7 dB` 3rd harmonic (weak on small speakers); and `OUTPUT: -3 dB` with `GLUE: Off` drops non-kick hits by 3 dB.
- **`Rumble under techno` (`:69`):** On punchy 30–60 ms techno kicks, `Ring: 0.5 s` drops `-35` to `-60 dB` within `300 ms` (vanishing well before the next quarter-note kick at 130 BPM) and stays leaned to the kick's pitch instead of the song key; displays `504 ms`.
- **`Weight for house` (`:70`) & `Boom bap` (`:67`):** On 100 ms kicks, `Ring: 0.25–0.3 s` stays pulled `+446..+468 cents` toward the kick's pitch throughout the audible body, making `KEY: On` largely ineffective.
- **`Tight machine` (`:74`):** `Ring: 0.1 s` at C2/G1 rings `-25` to `-45 cents` flat, yet stretches to `186 ms` on a 100 ms kick; `Sustain: -25 dB` + `Attack: +8 dB` still pulls `-20 dB` ghost hits down `-5.2 dB` relative to solo hits.
- **`Grit on top` (`:73`):** `Crunch: 80%` (`+3.25 dB` small-signal HF gain) + `Attack: +2 dB` + `Out: -1 dB` gives a `+3.25 dB` bright gritty tilt that can make acoustic hats and overheads harsh.
- **`Dry the room` (`:64`):** `Sustain: -25 dB` is pegged at maximum cut and can aggressively pump cymbal/overhead tails on close-miked kits.

---

NOT READY — stop `feed` from choking `Ring` and stop `shift` from locking the audible tail off-`Note`, isolate `wide` (`shift`/`with`) from snares/toms/hats during ringing tails, fix short-`Ring` pitch sag/overdamping, fix the `Glue` wake click in `wake()`, flush `Low::on` subnormals and reset `damped` in `prepare()`, warn about bass on the bus in `mortar.spl`/UI, fix the pre-`Out` lower trace and phone `Under`/`Ring` handle collision, and audition the presets on real kits.
