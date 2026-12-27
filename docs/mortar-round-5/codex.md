# MORTAR — fourth review

**I would still hold the release.** The new low note is a substantial improvement. The resonator itself is stable, the old stereo click is gone, and the worst cancellation examples from round three are repaired. But I found a different way for a silenced note to return, overlapping kicks that progressively lose their reinforcement, and a remaining dependence on block size.

I compared both previous reviews with `old/`, traced the current engine and oversampler, inspected the tests, presets and renderer, and examined both supplied pictures. I reproduced the relevant DSP equations in memory, including the oversampling filters for the low-note comparisons. The numerical results below are from that independent model. This folder lacks `Simd.h`, `Taps.h` and other dependencies needed to run the compiled engine, and contains no kit recordings to audition.

Nothing was changed.

Line numbers refer to `engine/Mortar.cpp` unless another file is named.

## 1. The most audible faults

### A. A silenced note can still come back

**Lines 128–135, 140–142.**

This is the most important finding.

The cancellation protection turns down `with`, which multiplies the audible note. The resonator's two internal states continue ringing at their original strength. When the opposing drum disappears, the protection opens again.

I reproduced it with the following input.

| Setting | Value |
|---|---|
| Falling sine | 204 → 59 Hz |
| Pitch decay | 35 ms |
| Amplitude decay | 600 ms |
| Peak | 0.2 |
| Gate | Linear fade from 355 to 360 ms |
| Note | MIDI 42, F♯2 |
| Under | 100% |
| Ring | 4 s |
| Other processing | Neutral |

The sine uses the same phase law as `test/mortar_test.cpp:153–155`.

| Time after strike | Added note, RMS |
|---|---:|
| 320–350 ms | −146.3 dBFS |
| 380–400 ms | **−33.4 dBFS** |

At 350 ms the internal resonator still has a magnitude of about 0.045, despite its audible output being practically zero. Once the drum stops, the wide reference decays, `with` opens, and the low note reappears without another strike.

I obtained the same result within 0.1 dB at all five rates.

The previous `shy` latch has disappeared. Its audible consequence remains possible through a different mechanism.

The test at `test/mortar_test.cpp:203` uses a 100 ms Ring and waits until 400 ms to introduce the quiet signal. By then the resonator has already exhausted almost all its energy. It cannot catch this failure.

**Fix first.** Once cancellation protection has suppressed a note substantially for long enough, release the stored energy as well. Prevent the protection from revealing a large hidden tail when the drum ends.

### B. A roll can lose nearly all its low note

**Lines 107–115, 121–128.**

There is one resonator. A second kick feeds the existing state, with no discrete retrigger or stereo reallocation. That is a good solution to the previous click.

The weakness is the shared excitation weight. The slow follower rises during a roll, so subsequent hits can cease to qualify as onsets. The `on` memory then decays exponentially, even though distinct kicks keep arriving.

I summed six identical 140→40 Hz sweeps, with a 20 ms pitch decay, 250 ms amplitude decay, peak 0.2 and 150 ms spacing. Under 100%, G1, Ring 100 ms.

| Stroke | Drum peak relative to 0.2 | Added-note peak relative to 0.2 |
|---|---:|---:|
| 1 | −0.1 dB | +0.8 dB |
| 2 | +2.6 dB | +0.3 dB |
| 3 | +4.0 dB | −5.4 dB |
| 4 | +4.7 dB | −15.4 dB |
| 5 | +5.1 dB | −26.5 dB |
| 6 | +5.3 dB | **−38.9 dB** |

The maximum excitation weight falls from approximately 1 to 0.0047.

With Ring 750 ms, the sixth stroke is still about 17 dB below the first in the added note.

I also reproduced the author's more encouraging 80 ms roll result. With their 155→55 Hz example, the sixth peak is 0.64 of the first at Ring 100 ms. Change the destination to 50 Hz and it falls to 0.36.

The test at `test/mortar_test.cpp:205` checks the largest sample in each interval. With a long Ring, a previous stroke's surviving tail can satisfy that check even when the new strike contributes little.

**The original doubles work. General roll reliability remains unresolved.**

### C. A bass need not fall in pitch to strike the note

**Lines 100, 107–111, 121–124.**

The documentation understates this problem.

At reset, `pitch` starts at 500 Hz. A clean bass tone arriving after silence therefore looks like a falling pitch until that estimate catches up. The onset and low-frequency conditions are also satisfied.

I used a constant-pitch 55 Hz sine, amplitude 0.2, with a gentle 5 ms fade-in. Under 100%, G1, Ring 800 ms.

| Measurement | Result |
|---|---:|
| Combined level over the first 100 ms | **+6.0 dB** |
| Added note after two seconds | Approximately −138 dB relative to the bass |

The steady-state measurement is excellent. The opening of the note is dramatically different.

`test/mortar_test.cpp:183` starts measuring two seconds into a four-second sine. That explains how the check passes.

`MORTAR.md:58–71,116–117` acknowledges the problem with plucked bass and falling 808s. It also says held tones are left alone. That needs qualification.

More importantly, `mortar.spl:27` tells the person operating the effect that it puts a note under every kick. Neither screenshot shows the bass limitation.

I would put this in the Under help itself.

> Adds a tuned resonance to low drum hits. Bass notes can also excite it. Use before the bass joins the kit.

### D. Quiet kicks still depend on block size after sleep

**Lines 100–103, 175–184, 203–204, 287–290.**

The previous Punch reset has been addressed. The new low-note follower introduces another version of the problem.

`low.still()` clears the filter states but preserves `slowE`, `e`, `full`, `pitch` and several other measurements. `low.slept()` ages only `most`, `own` and `on`.

Consequently `slowE` freezes at the value it had when the block-dependent sleep decision occurred.

My 48 kHz example:

- A 200 Hz sine, peak 0.6, lasting 100 ms with a 2 ms ending fade.
- Silence until one second.
- A 150→50 Hz kick, pitch decay 30 ms, amplitude decay 120 ms, peak 0.004.
- Under 100%, G1, Ring 100 ms, otherwise neutral.

| Block size | Added-note peak relative to the quiet kick | Combined level change over its first 100 ms |
|---:|---:|---:|
| 1 | −49.3 dB | +0.01 dB |
| 64 | −28.6 dB | +0.12 dB |
| 128 | −18.6 dB | +0.40 dB |
| 256 | −4.7 dB | **+3.42 dB** |

The preserved slow follower is approximately 0.00252 versus 0.00208. That small difference becomes a very large difference at the onset slope.

The supplied pause test uses a second stroke of 0.03, comfortably above this boundary.

Age or reset all the relevant excitation measurements consistently across sleep. Block size should not determine how much bass the exported ghost kick receives.

### E. Punch can still bury ghost notes

**Lines 158–163, 297–309, 325–329.**

The erroneous −36 dB maximum has genuinely been fixed. The new hit correction also helps with sufficiently separated strokes.

But the correction depends on `rises`. A quieter hit arriving while the previous fast follower is still high produces little or no rise, so the old 400 ms follower continues to dominate.

I used two 40 ms, 200 Hz decaying strokes, peaks 0.5 and 0.05, with an amplitude time constant of 40 ms.

| Second stroke | Sustain −25 dB | Attack +8, Sustain −25 dB |
|---|---:|---:|
| Alone | −1.2 dB | +4.7 dB |
| 80 ms after the first | **−19.6 dB** | **−17.2 dB** |
| 150 ms after the first | −3.5 dB | +1.3 dB |

These are Punch gains over approximately the first 40 ms of the second stroke.

The 150 ms improvement is real. At shorter musical spacings, Tight machine can still turn an accented pattern into a much less expressive one.

## 2. The new low note, checked against MORTAR.md

### Stability

**The two-pole core is sound.**

At lines 128 and 141–142, let \(g\) be the frequency coefficient, \(d=\mathrm{damp}+\mathrm{feed}\), and \(y_1,y_2\) the trapezoidal midpoint states.

For zero input, the change in stored squared magnitude is

\[
\Delta(b_1^2+b_2^2)=-4gd\,y_1^2.
\]

Both coefficients remain positive throughout the supported settings. This argument holds for each individual sample, including when Note, Ring, excitation and lean change. It does not depend on keeping the poles fixed.

The wider reference filter has the same dissipative structure.

I see no mechanism for an unforced runaway resonance. The bounded normalization at line 115 and the final output protection provide additional limits.

There are nevertheless important qualifications to the published behavior.

| Claim | Finding |
|---|---|
| Two-pole band-pass, no oscillator | **Correct.** Lines 128–130. |
| No detector | No binary kick decision remains. Lines 107–111 implement a continuous onset and pitch classifier. |
| No phase following | The old oscillator correction is gone. Lines 132, 141 still use the relative rotation of two filter-state vectors to steer frequency. This is phase-sensitive feedback. |
| Four smooth excitation factors | **Correct**, including the stated slopes. The 0.1 s onset figure is a time constant. |
| No separate delay before excitation | **Correct** relative to the processed kit. Lines 370–376 use the current averaged oversampled frame. |
| Under 100% matches the drum | An approximate normalization. Lines 114–115 use two independently retained peaks, a gain ceiling of eight and 3 ms smoothing. There is no guaranteed level match. |
| Drive bends the note like the kit | **Inexact.** Lines 268, 377 use one symmetric bend regardless of Valve, Tape or Clip. Valve's asymmetry does not carry over. |
| Silent after the tail | True eventually with zero input. The audible level can recover considerably before then, as shown in A. |

### Pitch and Ring

The frequency calculation is accurate for a lightly damped free resonance. It is less accurate at the short end of Ring.

For the unexcited filter, ignoring negligible frequency warping, the oscillation frequency is approximately

\[
f_{\rm ring}=f_{\rm Note}
\sqrt{1-\left(\frac{\ln 1000}{2\pi f_{\rm Note}T_{60}}\right)^2}.
\]

At C1 and Ring 40 ms, this gives approximately **17.7 Hz instead of 32.7 Hz**. In-key transposition can select an even lower note and produce an overdamped response.

Also, `damp` is calculated from `note`, while `g` uses `note + shift`. The effective decay changes while the note leans.

The author's long-Ring measurements are credible. The general promise of exact pitch and decay throughout the setting range is too strong.

I independently obtained approximately −2.8, −3.2 and −3.2 dB for the documented kick at Ring 0.1, 1 and 4 seconds. The short/long level compensation works well on that example.

### Cancellation

The positive-real argument applies to a fixed linear band-pass. It cannot guarantee reinforcement through time-varying excitation, frequency movement, normalization, cancellation protection and nonlinear bending.

The third-round 155→50 Hz plus 35 Hz example is repaired in my model. The old 18 dB hole disappears.

I still found a smaller counterexample. Use a 177→47 Hz falling sine, 10 ms pitch decay, 160 ms amplitude decay, peak 0.1, plus a 31 Hz sine with a 45° initial phase, 220 ms decay and peak 0.09. Apply a 1 ms opening fade. Set MIDI 42 and Ring 750 ms.

Over 195–215 ms I measured:

- Under 100% — **−2.1 dB** against the drum alone.
- Under 150% — **−3.1 dB**.

Neither example reaches the output clip.

Lines 132–135 estimate the relationship before the user's Under multiplier and Drive bend are applied at 377–378. The protection is inherently approximate.

This is considerably better than round three, but “takes nothing” remains an overstatement.

### Sample rate

The old rate-dependent `snap` threshold is gone. The two specific disputed sweeps now obtain reinforcement at all five rates.

Exact rate independence is still untrue. The control interval changes from four to eight samples, follower holds are rounded, and the oversampler changes from fourfold to twofold.

For a 222→38 Hz sweep, 10 ms pitch decay, 60 ms amplitude decay, peak 0.2, A1 and Ring 500 ms, I measured the added note over 500 ms:

| Rate | RMS |
|---:|---:|
| 44.1 kHz | −30.48 dBFS |
| 48 kHz | −29.47 dBFS |
| 88.2 kHz | −29.46 dBFS |
| 96 kHz | −29.46 dBFS |
| 192 kHz | −29.48 dBFS |

That is about **1 dB**, substantially more than the reported 0.03 dB.

`test/mortar_test.cpp:210` averages three examples before comparing rates. That is useful for average behavior but insufficient to establish per-hit consistency.

## 3. Every third-round engine fault

Related findings from the two reviews are combined below. The detailed exceptions above form part of these verdicts.

| Previous fault | Verdict | Current code and reason |
|---|---|---|
| Initial oscillator pitch clamp | **Gone with old design** | 128, 141. No oscillator initialization. |
| Short gated kick stays sharp | **Gone with old design** | 130–142. The wide reference decays and the lean unwinds. Short-Ring tuning is a separate issue. |
| Plain low-kick cancellation | **Mended** | 128–135, 376–385. The original plain sweep reinforces. |
| Several resonances cancel the kick | **Not mended** | 132–135, 377–378. Original severe case repaired, smaller counterexample above. |
| Late swell from largest retained half-cycle | **Gone with old design** | 114–115, 128. No delayed oscillator launch. Historical peak normalization remains. |
| Sustained 808 detaches and cancels | **Gone with old design** | 128–135. No detach event. |
| Silenced note returns | **Not mended** | 134–135. Different mechanism, demonstrated above. |
| First bass note, held bass and falling 808 trigger | **Not mended** | 100, 107–111. Even a fixed-pitch onset qualifies. |
| Delayed 120 ms bass rejection | **Gone with old design** | 107–112. No acceptance followed by rejection. |
| Rejected candidate changes the previous release | **Gone with old design** | 106–117. No candidate or `fell` state. |
| Original 80 ms doubles | **Mended** | 120–135. Continuous excitation works on the reported examples. |
| General overlapping rolls | **Not mended** | 107–115. Excitation can decay almost to zero during the roll. |
| False transient occupies detector | **Gone with old design** | 107–112. No occupancy window. A preceding thump can still weaken the next excitation. |
| `rolls` leaks across restart | **Gone with old design** | `Mortar.h:9–18`. `Kick` and its restart state have been removed. |
| Quiet-hit threshold | **Not mended** | 107, 110. The 0.001 example now works, but a 0.0004 peak cannot exceed a 1.4 onset ratio with the 0.001 offset. |
| Rate-dependent `snap` decision | **Gone with old design** | 95–111. No matched-Z transient threshold. |
| General rate agreement | **Not mended** | 96–97, 155, 319. Smaller residual differences remain. |
| Stale `asideTo`, including after silence | **Gone with old design** | 373–385. There is no subtraction target. |
| Kick 2 ducked by surviving `aside` | **Gone with old design** | 381–385. No subtractive crossfade. |
| Stereo click on opposite-panned doubles | **Gone with old design** | 376–385. No reset of a stereo ratio. |
| Unrelated opposite-polarity bass removed | **Mended** | 376, 381. Equal addition preserves the side signal before nonlinear output clipping. |
| Detector measures pre-Drive level | **Mended** | 338–376. The actual processed signal excites the filter. |
| Drive compensation fixed at strike or ignoring Kind swap | **Gone with old design** | 335–338, 376–378. Current processing feeds the note continuously. |
| Note lacks small-speaker harmonics | **Mended** in principle | 268, 377. Drive adds odd harmonics. Audibility still needs listening. |
| Under off/on retains unfinished detection | **Mended** | 275–278, 100. Excitation and resonator states reset. Minor stale pitch state remains below. |
| Glue hears the added note | **Mended** | 364–376. Detector reads the previous processed kit frame before addition. |
| Glue hears too much original bass | **Was not a fault** | 161, 366. A one-pole 90 Hz high-pass is a reasonable choice. |
| Glue freezes while disabled | **Mended** | 311–317, 369. Reduction releases and detector measurements clear. |
| Threshold makeup surge | **Mended** | 162, 271, 313–318. Corresponding attack and release coefficients. |
| Glue Off→On overshoot | **Mended** for the reported case | 317. Disabled makeup now goes to zero. Rapid toggling has a separate dip. |
| Kind bypasses the entire effect | **Mended** | 189–191, 335–339. Only Drive fades. |
| Negative Sustain exceeds its stated range | **Mended** | 259, 299 and `mortar.spl:21`. Both limits are now 25 dB. |
| Ghost-note loss | **Not mended** | 298–308, 325–329. Improved at 150 ms, still substantial at 80 ms. |
| Sleep destroys Punch follower | **Mended** | 204, 287–290. `e3` is preserved and aged. |
| Wake loses first audible block | **Was not a fault** | 175–184. Incoming level is checked before the sleeping return. |
| General block-dependent wake | **Not mended** | 102–103, 203–204. Low-note measurements freeze. |
| Out zippering | **Not mended** as an automation concern | 157, 239, 271, 382. Same 10 ms smoothing. The reported modulation alone does not establish an audible zipper. |
| Dry/wet averaging mismatch | **Not mended** | 387–396. Wet receives an extra half-oversample mean. Small, but real. |
| Damp weaker than its label | **Mended** | 266, 281–285, 348–355. Shelf solved for attenuation at 10 kHz. |
| Excessive overall Crunch gain | **Mended** | 261–265. Loudness compensation present. |
| Crunch brightens quiet material excessively | **Not mended** | 262–265, 343–345. Small-signal high-band gain remains +3.25 dB at 80%, +4.97 dB at 100%. |
| Zeroed controls remain active | **Mended** | 248–250, 275–278. Final settling pass updates flags. |
| Glue denormals | **Mended** | 315, 367–368. Identified states flushed. |
| `low1`, `low2`, `aside` denormals | **Gone with old design** | 118, 128–135. Replacement resonator states have small-value cleanup. |
| Repeated note exponential | **Mended** for ordinary tuning | 242–246. Cached unless a tuning table is supplied. |
| 256-sample dry buffer overflow | **Was not a fault** under the interface contract | 195, 210 and `engine/FxLib.h:48`. |
| Negative oversampler index | **Was not a fault** | 155, 333, 388 and `engine/Shaper.h:28`. `times` is always two or four. |
| Unbounded audio-thread search | **Was not a fault** | 66–73, 187–199, 336–396. No input-dependent search remains. |
| Unsafe failed-detection search in the test | **Gone with old design** | `test/mortar_test.cpp:152–163`. The old detection search is absent. |

## 4. Other new findings

### Glue can dip on rapid re-enabling

At lines 311–318, switching off sets makeup to zero while the previous gain reduction releases over 140 ms.

In a reproduction of the gain computer, a 400 Hz, 0.5-peak tone at Threshold −30 dB settled at −7.32 dB gain. Turning Glue off for 50 ms and back on took it momentarily to approximately −9.97 dB.

This is a **2.65 dB undershoot**. Much less objectionable than the previous positive burst, but worth correcting.

### Some state survives longer than intended

- **Lines 100, 132, 141.** `Low::reset()` clears `shift` but omits `turn`, and immediately calls `set()`, which reconstructs `shift` from that old value. A newly enabled resonance can inherit the previous lean until the first active calculation.
- **Lines 247, 278, 319.** `tone` stops advancing while Under is off. Change Note during that interval and the next enabled hit can begin sliding from the old setting.
- **Lines 242–246.** Removing a tuning table without changing Note or key can leave the previously tuned frequency cached.
- **Lines 113–116.** `most` and `own` stop aging when there is neither excitation nor a remaining audible note. Their ratio can survive an extended interval on an otherwise active bus.

None of these requires a large redesign.

### Denormals remain possible

The explicit cleanup at line 118 is good. Two overlooked cases remain.

- `on` at line 109 can decay into double subnormals after approximately 71 seconds without a qualifying onset on a continuously active bus.
- `dc` at lines 359–362 is cleared only when the **sum** of both channel magnitudes is tiny. One silent channel can enter subnormals while the other remains active.

Flush these states independently. The practical cost depends on the host's floating-point mode.

### Audio-thread work

I found no unbounded loop, allocation, lock or growing container in the visible processing path. The oversampler is fixed-size, the compensation calculation uses 32 values, and the expensive control work is bounded.

The tap sink implementation is absent, so I cannot independently certify its callbacks.

The CPU figures in `MORTAR.md` remain the author's measurements. The stated cost of approximately 0.6 of FURNACE exceeds the original half-cost target.

## 5. Desktop and phone

**The fourth-round face is much clearer.** The desktop now reads as a drum processor. The phone exposes Drive and Punch immediately below the graph, in the correct processing order.

| Previous presentation fault | Verdict |
|---|---|
| Live trace ends in a broken-looking cliff | **Mended.** `fx-mortar.js:97–101` fades the upper trace. |
| Blue points disconnected from the graph | **Mended in part.** Lines 102–103 draw the settings trace underneath them. It is very faint in both pictures. |
| Missing gain-reduction indication | **Mended.** Lines 108–111 add the Glue meter. |
| Second hit hidden above but retained below | **Not mended.** Lines 71, 94 truncate input/output independently of the low-note trace. |
| Generated note drawn at a different gain reference | **Not mended.** Engine line 380 taps it before Glue, Out, clip and Mix. |
| Preview omits major processing | **Not mended.** Lines 26–42 and 89 omit Crunch, Damp, final clipping, actual excitation, key transposition and the real Glue detector. |
| Quantized preset readouts | **Mostly mended.** The pictured dB settings are clean. Ring still shows 504 ms for a 500 ms preset. |
| Phone processing order and clipped Drive | **Mended.** The visible controls now follow the signal path. |
| Repeated Glue labels | **Mended on desktop.** The heading and switch work together. |
| Small graph controls | **Still a concern.** See below. |

### What I would change on the face

1. **Identify the lower graph.** A producer can infer that the upper gray and gold areas are input and output. The inverted gold area is much less obvious. Label it **Low note · before Glue**.

2. **Explain the dotted line.** Attack and Sustain belong to the settings illustration, even when Live is displayed. The legend names In, Out and Glue, leaving the dotted curve unexplained.

3. **Make In key intelligible.** The desktop shows D dorian, In key On and G1. The engine's nearest-root calculation at lines 242–246 actually selects D1. The preview at `fx-mortar.js:89` still uses G1. Show the resolved note, or display both values. This matters more than rounding 504 ms.

4. **Enlarge the invisible handle targets.** The phone dots appear approximately 18 CSS pixels across at the apparent 2× screenshot scale. The supplied renderer does not establish their actual hit areas. I would give them approximately 44 CSS pixels of touch area and test short Ring with low Under, where handles and labels approach one another.

5. **Reduce repetition.** Drive is both the group and the amount, and Output contains Out. I would keep Drive as the group, rename its knob **Amount**, and use **Level** under Output. **Top** could be **Tone**. The phone's **Kind** would read more naturally as **Character**.

I see no horizontal clipping in either image. The phone's Low note heading is partly below the viewport, which is ordinary scrolling provided the section remains accessible. The small automation chevrons deserve a touch-target check.

One additional renderer issue is at `fx-mortar.js:97–100`. `shape(z)` unconditionally reads `z[0][0]`. If an entire captured output trace is below the exclusion floor, the filtered array can be empty. Guard it before drawing.

## 6. Presets

These are predictions from the engine and parameter values. The two-kit loudness measurements cannot establish musical quality.

| Preset | Assessment |
|---|---|
| **Tight machine** · `mortar.spl:73` | Highest risk. +8 dB Attack, −25 dB Sustain and a 100 ms low note combine the remaining ghost-note and roll problems. Try less Sustain reduction first. |
| **Dry the room** · `:63` | −25 dB is the extreme setting. It can remove quiet playing alongside the room. Test accented snares, flams and brush playing. |
| **Trap low end** · `:67` | An existing 808 or sustained bass can receive nearly another copy of its opening low end. The one-second resonance is also vulnerable to the returning-tail problem. |
| **Rumble under techno** · `:68` | Half a second is the time to fall 60 dB. At the pictured 104 BPM the free tail is already about 35 dB down halfway to the next quarter note. Expect a reinforced kick more readily than a continuous rumble. |
| **Weight for house** · `:69` | The short Ring and moving lean can leave little clearly tuned tail. Its In key behavior needs to be audible and visible before promising tuned weight. |
| **Open the room** · `:64` | +13 dB Sustain can exaggerate bleed and quiet strokes following accents. |
| **Grit on top** · `:72` | The 80% Crunch setting retains about 3.25 dB of small-signal high-band emphasis, plus the attack boost. Potentially harsh on acoustic overheads. |
| **Behind the band** · `:74` | −10 dB Attack against +5 dB Sustain and +2 dB Out can make a soft kit sound distant and washy. Check the snare's intelligibility. |
| **Garage band / Blown speaker** · `:70,75` | Deliberately destructive settings. Check sustained cymbals and whether the louder accents survive Clip and Glue together. |

**Tame the hats** is now a much better-founded preset. Its 6 dB setting really does mean approximately 6 dB at 10 kHz.

**Boom bap** and **Tight machine** now explicitly enable In key, repairing the previous fixed-note criticism. Nobody notices, Glue and warmth, Snap it forward and Dusty break have no comparably obvious parameter fault.

Before release I would audition the entire set level-matched on an acoustic room kit, a dry kit and a machine kit, including unequal-velocity doubles and a kit carrying an 808. `MORTAR.md:119` says nobody has yet heard them. That remains a meaningful release gap.

**NOT READY — Prevent suppressed bass tails returning, preserve reinforcement through rolls and ghost notes, fix sleep-dependent gain, disclose bass excitation, and audition the presets.**