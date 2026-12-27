# Second review — Stellate 88

**The faces have improved considerably. The sound has had some real repairs. I would still hold back 21 of the 24.** Frogs, Tide and Purl are the three I would put in the owner's hands first.

The most encouraging change is that the instruments are becoming playable through their drawings. The most worrying finding is how many repairs work at the photographed settings and break when several controls move together.

I read the supplied source and both reviews, and examined all 48 desk and phone pictures. I changed nothing.

There is an important limit to this review. The folder contains the fifteen pitched instruments, but lacks the drum synthesis implementation, kit and rack definitions, pattern bridge, several shared DSP headers, scene hit-testing code and runnable tests. There is no audio to audition. I have checked calculations and execution paths where possible. I cannot independently confirm the makers' listening, CPU, click-level or tuning measurements.

**MENDED** means the supplied evidence establishes the repair. **PARTLY** means a material part remains. **NOT** means the fault remains. **NOT verified** means the necessary implementation or measurement is missing, and should not be counted as a failed repair.

In the references below, `UnitSnapper` means `engine/UnitSnapper.cpp`, and `snapper.js` means `faces/snapper.js`. Picture names refer to `pictures/`.

---

## 1. What the owner will notice first

### 1. Turnstile still gets the notes wrong

**High priority · Confirmed**

The 25 ms chord-release repair is real. There are two other failures in the assignment machinery.

- Reset, choose **IN TURN**, and play middle C. All four oscillators initially remember MIDI 60. The first strike assigns 60 to one of them, then the test for which oscillators should sound enables **all four**. Repeated strikes of another pitch can gradually produce the same result.
- Hold a chord in **ALL ON ONE**, then select **SHARED OUT**. The key mask has not changed, so redistribution is skipped. The four oscillators can remain on one note until another keyboard event.

`UnitTurnstile:20,24–29,44–55,75,103`

The drawing compounds this. Carrying an oscillator to a key changes its tuning relative to its assigned key. It does not give the oscillator the key under the finger. The drawing promises a much more interesting performance instrument than the engine currently allows.

`turnstile.js:21–34`

**Do first** — Give every oscillator an explicit occupied/unoccupied state and make assignment respond to mode changes and the hand.

### 2. Triphammer's silent cam can change the pitch of the note still ringing

**High priority · Confirmed**

The third factory cam strikes at +12. The fourth has zero force and pitch zero. The engine changes `stepPitch` before asking whether the cam hits. Consequently the third strike can fall an octave on the fourth cam, although the hammer misses.

This is particularly easy to notice with the longer decays the first listener wanted.

There is another timing error. Cam advancement uses the preceding gate state before processing the current key release. A release on a clock boundary can trigger one last blow. Taproot has the equivalent ordering problem.

`UnitTriphammer:19–35,50–51` · `UnitTaproot:26–38`

**Do first** — A missed cam should leave the ringing oscillators alone. Process release before deciding whether the clock can strike.

### 3. Jacquard can show a completely dead card on a phone

**High priority · Confirmed**

Select the second eight steps, then shorten the pattern to eight. The sixteen-step page is clamped, but the eight-step half is retained. The card presents steps 9–16, every hole disabled. There is only one remaining tab.

Selecting a different pattern or a beat also resets the page without consistently resetting its half. Playback follows sixteen-step pages, leaving half the playing notes invisible.

`drum-bench.js:47,56–65,112–116` · `classic-drums.js:128–133,151–157`

**Do first** — Use one eight-step page number throughout the phone card, including playback, pattern changes and shortening.

### 4. Cascade can edit the wrong drum under the blue handle

**High priority · Confirmed by geometry**

The phone drawing is 360 pixels wide. Each waterfall owns 45 pixels. At maximum decay its pool radius is

`5 + 10 × 45 × .041 = 23.45 px`

The blue handle sits 23.45 pixels to the right of the centre of a column whose half-width is 22.5 pixels. Touching its centre selects the next drum. On the last drum it extends beyond the drawing.

Only the selected waterfall has blue handles, although the other seven accept drags immediately.

`cascade.js:7–9,26–32` · `drum-bench.js:35,107–108`

**Do first** — Hit-test the actual blue handles before the columns, and keep their full touch areas inside the picture.

### 5. Some apparently generous blue grips become impossible to separate

**High priority · Confirmed by geometry**

- **Chandelier.** Two adjacent candles are 46 pixels apart. At full mix, opposite 50-cent leans can bring their grip centres to approximately **3.6 pixels apart**. Both have 46-pixel hit circles. This happens on the desk and phone. `chandelier.js:12–13,21–27`, `classic-hands.js:61`, `UnitChandelier:233–250`.
- **Cricket.** The two scraper handles are offset by 23 pixels in opposite directions. On the same octave, phone levels of 50% and approximately 72% put them directly on top of one another. `cricket.js:8–10,16–18`.
- **Taproot.** Adjacent ring handles can approach to about 25 pixels on the phone. The paired little routing buttons underneath each ring are actually one cycling target. `taproot.js:9–13,25–27`.
- **Turnstile.** The horizontal spreading pass can push the final oscillator outside the phone drawing when one oscillator is at the low edge and several are at the high edge. The correction is conditional on there being room at the opposite end. `turnstile.js:12,29–34`.

Testing everything at minimum and then everything at maximum misses these cases. The dangerous combinations have neighbouring controls moving **towards each other**.

### 6. The drum machines can carry an accent into another pattern

**High priority · Confirmed locally**

Set an accent on an empty step in pattern A. Change to pattern B and enter a hit at the same step. The pending accent belongs to the track's panel state, keyed by step number, and can be consumed in B.

The same shared editor paints steps and changes individual tuning with document-wide pointer handlers. Those handlers do not restrict subsequent movement to the initiating pointer, and cancellation finishes the operation without locally restoring the starting values.

The maker's statement about `S88Hold` is correct for the drum drawings. It does not cover these step-editing paths.

`classic-drums.js:23–24,84–102,113–117,128–135` · `drum-bench.js:119–123`

### 7. Taproot starts with the wrong divider

**High priority · Confirmed**

The four running divisors start at 2, 3, 2, 3. The declared fourth root is `/4`. The selected divisor is copied into the running divisor only after the old divisor completes its count.

A new instance therefore starts its fourth root at `/3`. More generally, a newly selected root can begin a note at the previous setting. Changing from `/16` to `/1` at 32 Hz can wait nearly half a second.

`UnitTaproot:14–16,27,35,51–52,65`

Preserve the musically useful cycle-boundary change during sustained playing. Initialise the actual divisor from the selected setting on a fresh start.

### 8. Promenade can turn two walkers into one

**Immediately visible**

The desk picture already has the two dark walkers substantially overlapping. With two walkers, zero separation and no active movement they occupy the same position. The drawing stops explaining the very effect it is meant to teach.

The path has the same ambiguity when several walkers pass one another.

`promenade-desk.jpg` · `promenade.js:24–30`

Keep independent visual lanes even when the sound is centred.

### 9. Some controls still change a sounding note in a single sample

**High priority · Signal discontinuity paths confirmed, audible severity unmeasured**

| Instrument | Remaining jump |
|---|---|
| Promenade | Switching GATE selects either the open gate or the current envelope directly. A sustained note at low sustain can jump almost to full level. `UnitPromenade:33–38,56–57` |
| Chandelier | TO ZERO preserves a falling envelope, but zeroing `loud.v` also permits an immediate gain replacement. A new velocity or drive can therefore change the old tail's level. `UnitChandelier:37,63,70–75,109–111,132` |
| Tandem | NOISE/RING and the choice of loudness envelope are hard selections. A second filter switch during the 12 ms fade discards the first transition's mixture. `UnitTandem:30,44–51` |
| Snapper | LATER changes gain and inserts a nonlinear stage immediately. Oscillator waveform choices also change directly. `UnitSnapper:21–26,46–50` |
| Bellwether | Slurring changes velocity before the early return. Final gain contains `.55 + .45 × velocity` even with TOUCH at zero. `UnitBellwether:33–35,76` |
| Spindrift | The same slur issue affects `.6 + .4 × velocity`. The strike still contains a thresholded step at `hit = .3`. `UnitSpindrift:65–67,91,98–102` |

These deserve the click sweep with a note already sounding, particularly with alternating hard and soft key velocities.

### 10. Vespers still has a genuine octave error

**Confirmed, mainly at the extreme top**

The low dividers are repaired. The high divider remains capped at octave 9.

At MIDI 120 the 8-foot part is approximately 8,372 Hz. The 4-foot part should be approximately 16,744 Hz. Instead, it becomes another 8,372 Hz part. At 48 kHz the attenuation calculation lets much of that erroneous part through again. At 96 kHz it can pass fully.

`UnitVespers:62–80`

The high choir is fed from the same octave-up signal. This affects more than the string fader.

---

## 2. Audit of `docs/ROUND-2.md`

### A. Sound

| Point | Verdict | Independent finding |
|---|---|---|
| A1 Turnstile release | **MENDED** for the specified staggered lift | Separate previous-assignment and immediately-seen masks, a 25 ms wait, immediate fresh-key handling and preservation of the released chord are present. `UnitTurnstile:32–56`. Other assignment faults above remain. |
| A2 Bellwether leakage | **PARTLY** | The bell level now reaches the gate call and the completion calculation follows the mixed envelope. The gate implementation is absent. Silence at both ends remains unverified. `UnitBellwether:62–80`. |
| A3 Looking Glass cost | **NOT verified** | The clock, memory preparation and word conversion are absent. `engine/Model.h:86–93` only identifies the drum models. |
| A3 pattern report | **NOT verified** | The answers conflict. The sound answer reports a repair, while the face answers report failures and a proposed experiment. The bridge is absent. `docs/ROUND-2.md:100–101,235–236,270–275`. |
| A4 voice and setting clicks | **PARTLY** | Real fades on Chandelier and Promenade, interpolated Cricket wave blend, Basement gate blend and Turnstile volume. The remaining abrupt paths are listed above. `UnitChandelier:142–152`, `UnitPromenade:63–82`, `UnitCricket:17–36`, `UnitBasement:26–37`, `UnitTurnstile:72–81`. |
| A5 folding back | **PARTLY** | Tandem rounds the ring transitions and Triphammer uses the oscillator's rendered output for FM. The checked `OscLanes` multiplications are floating point. Drum fixes cannot be checked. `UnitTandem:16–22,46`, `UnitTriphammer:37`, `engine/OscLanes.h:53–72`. |
| A6 reset | **PARTLY** | Turnstile explicitly clears its assignment and gate state. Snapper clears and reloads HOLD. The monos call `anew`, whose definition is absent. Taproot still starts with the divider mismatch. The twenty-way equality test is absent. `UnitTurnstile:24–27`, `UnitSnapper:17–29`, `UnitTaproot:14–15,52`, `UnitBasement:16`, `UnitTriphammer:14–16`. |
| A7 Vespers | **PARTLY** | Low octaves repaired and the 4-foot fade is gradual. The top-octave substitution remains. `UnitVespers:73–80`. |
| A8 Triphammer | **PARTLY** | Phase reset removed and force exponent 1.3 implemented. Unit defaults still have 300 ms amplitude decay, full pitch trigger and a 1.5-octave default dive. The proposed 500 ms default is absent here. `UnitTriphammer:22–31,54–56`. |
| A9 Spindrift | **PARTLY** | The feedback-chain recovery is substantial. Declared defaults remain breath .5, colour .6, top .6 and pulse zero. The photographed rack may override them. `UnitSpindrift:43–45,79–87,114–129`. |
| A10 drum balance | **NOT verified** | Jacquard kick/snare, Mayfly band Q and drive, and Sideboard cymbal level and decay all require the missing drum source or audio. `docs/ROUND-2.md:40–41,111–113,123–142`. |
| A11 sample rates | **PARTLY** | Several time constants are repaired. Fixed sample and block coefficients remain throughout the complex voices and polyphonic modulation. See section 3. |
| A12 first-note cost | **PARTLY** | The folder lookup is explicitly called in reset. Brigade still copies and resamples up to 1,024 stages during control processing. `UnitBellwether:30`, `UnitRoundelay:27`, `UnitBrigade:45–48,90–91,115`. |
| A13 Brigade tuning | **PARTLY** | There is a specific bow- and tone-dependent compensation which leaves an unbowed note alone. The claimed 1.2-cent bound needs measurement. `UnitBrigade:95–101`. |
| A14 Chandelier wasm | **PARTLY** | A measurement is recorded for shipped v123, with a mean reaching 18.2% under bend. The same document says the repaired source was measured natively only. The present build cannot be benchmarked here. `docs/ROUND-2.md:84–85,162–164`. |

### The listener's requested changes

A new setting in a rack is particularly hard to distinguish here from a change to the unit's default. I would retain the original sensible-height ratings of Basement and Triphammer until there is another blind comparison.

| Instrument | Verdict | Finding |
|---|---|---|
| Basement | **MENDED** | Saw .7 and sub .6, preserving the original circuit as requested. `UnitBasement:50–53`. |
| Cricket | **MENDED** in the unit | A held note has a real falling filter contour with sustain .2. `UnitCricket:19–21,49–50`. |
| Snapper | **NOT verified** | The peak still crosses into self-oscillation at .9. The upper-peak listening request needs a comparison. `UnitSnapper:25–27,63`. |
| Tandem | **PARTLY** | Filter limits vary with version. I found no general high-key softening control or compensating curve. `UnitTandem:31,37–40`. |
| Taproot, Chandelier | **NOT** | Short-note body and longer release were deferred. `UnitTaproot:37,48,66`, `UnitChandelier:44–45,131`, `docs/ROUND-2.md:170–173`. |
| Triphammer | **PARTLY** | Better force response and uninterrupted phases. The longer unit decay remains outstanding. `UnitTriphammer:23,56`. |
| Promenade | **PARTLY** | Delay movement has a slew limit. The 4.5 ms delay and 1.8 ms stride still allow marked wavering. `UnitPromenade:73–74,125–128`. |
| Vespers | **PARTLY** | The upper fade helps, with the octave error described above. `UnitVespers:75–80,89–104`. |
| Bellwether, Roundelay, Brigade, Sextant | **NOT** | Softer high attacks, reduced low middle and the moving overtone remain deferred. `docs/ROUND-2.md:170–173`. |
| Spindrift | **PARTLY** | Revised excitation scaling, with substantial original brightness and roughness mechanisms retained. `UnitSpindrift:74–83,91–102`. |
| Mayfly, Sideboard, Jacquard | **NOT verified** | The claimed metal, splash and bass balance changes require the missing drum implementation. `docs/ROUND-2.md:111–113,130–135`. |
| Looking Glass | **NOT** | The request for distinguishable ticks was explicitly left. `docs/ROUND-2.md:173`. |
| Cascade | **MENDED** on the face | The waterfall height controls each drum's BEND. Its DSP mapping remains unverified. `cascade.js:7–9,30–32`. |

### B and C. Faces

| Point | Verdict | Finding |
|---|---|---|
| B1 Phone layouts | **MENDED** | All ten classic instruments and Sextant now reflow. All six Sextant discs, both Taproot trees, both Snapper jaws and all ten Vespers shutters are present. The shared layout is real. |
| B2 Print and targets | **PARTLY** | Most gross undersizing is repaired. Chandelier desk type, Basement pitch labels, drum lettering, Jacquard's long-pattern tabs and intersecting grips remain. Details below. |
| B3 Borders | **PARTLY** | Sideboard's puck and Triphammer's working hammer geometry are improved. Basement, Taproot, Snapper and some newly identified extremes remain. |
| B4 Blue | **PARTLY** | The main classic and complex grips use the common blue. Cascade's other movable waterfalls, Sideboard's empty map and several ambiguous gestures remain. |
| B5 Repetition | **PARTLY** | The drum transport and duplicate Jacquard grid are gone. Instrument names still appear three or four times. See `chandelier-desk.jpg`, `odd-brigade-desk.jpg`, `odd-glass-phone.jpg`. |
| B6 Sentences | **MENDED** | The previously cited permanent explanations have been removed across the nine faces. Short legends and contextual explanations remain. |
| B7 Drawings as controls | **PARTLY** | Looking Glass's frequency, Roundelay spacing, the water handles, expanded Proof and first-drag Vespers mix are repaired. Turnstile still changes tuning instead of assignment. |
| B8 Resemblance | **PARTLY** | Cascade and Mayfly have convincingly different cases. Chandelier retains a recognisable set of switches and group relationships. |
| B9 Best ideas | **MENDED / retained** | Tide, Taproot, Snapper and Sextant retain their strong central ideas. Jacquard now belongs in that company once the card behaviour is repaired. |

---

## 3. Audit of `docs/ROUND-2-SECOND.md` — sound

### Part 1. The seven proposed causes

| Lead | Verdict | What survives inspection |
|---|---|---|
| 1. Basement | **PARTLY** | MIDI 24, 16-foot range and `/4` can indeed produce about 4.09 Hz. The four-sample noise update and large modulation ranges remain, with a rate-adjusted smoothing coefficient. The hot mixer remains. The claim that these caused the original bad audition is unestablished, especially given the second audition. `basement.js:27`, `UnitBasement:11,16,19–26,31–41`. |
| 2. Turnstile | **PARTLY** | The immediate release collapse has been addressed. The fallback `!some && c.held` and the equivalent gate condition remain. Whether the host supplies the conflicting states is unknown. The proposed brighter defaults were not adopted. `UnitTurnstile:34–46,61,129–141`. |
| 3. Spindrift | **PARTLY** | One-pole excitation, half-breath amplitude jitter, the brighter second comb, thresholded strike and 4.5 gain factor remain. These are real characteristics. Specific claims about objectionable clipping require listening. `UnitSpindrift:74–83,91–102`. |
| 4. Jacquard | **NOT verified** | Neither the old kick and snare diagnosis nor the revised numeric values can be established from this folder. `docs/ROUND-2-SECOND.md:34–38`. |
| 5. Triphammer | **PARTLY** | Forced oscillator phase reset removed. Force changed. The -2 octave offset, full pitch blow and short declared times remain. The envelope helper determining T40 is missing. `UnitTriphammer:23–31,54–56`. |
| 6. Mayfly | **NOT verified** | The face still uses the original six frequencies to draw the swarm. That does not establish the frequencies or filtering in the current engine. `mayfly.js:6–8`, `docs/ROUND-2-SECOND.md:46–50`. |
| 7. Sideboard | **NOT verified** | The reported new metal contribution, level and decay are outside the supplied implementation. `docs/ROUND-2-SECOND.md:52–54`, `docs/ROUND-2.md:111–113`. |

I would not implement the second reader's wholesale Basement gain and range changes on this evidence. The very low divider is a useful setting, and the original listening result was already corrected.

### Part 2. Tuning and folding back

| Lead | Verdict | Finding |
|---|---|---|
| Brigade bow pitch | **PARTLY** | Explicit empirical correction is present. Residual error and the original proposed mathematical explanation remain unmeasured. `UnitBrigade:95–106`. |
| Vespers octaves | **PARTLY** | Low repaired, high still wrong. `UnitVespers:73–80`. |
| Spindrift tuning | **PARTLY** | Phase-delay compensation exists. Its 6.2-cent residual is unverified. The hard pitch limits introduce a separate definite discrepancy across sample rates. `UnitSpindrift:23–30,71–76`. |
| Basement and Tandem filter tracking | **NOT verified** | Both have explicit trims. The claimed 31–34-cent drift needs the missing filter implementation and a sweep. `UnitBasement:23–24`, `UnitTandem:31,40`. |
| Triphammer filter reference | **NOT** | Still follows from `pitchTo - C4 + 1`. An audible design choice, not necessarily wrong tuning. `UnitTriphammer:28`. |
| Taproot and Roundelay just intervals | **NOT** | Different tables remain. The actual differences are approximately **7.71** and **27.26 cents**. The previous 14-cent figure was wrong. `UnitTaproot:13`, `UnitRoundelay:31–33`. |
| Drum nonlinearities, Cascade triangle | **NOT verified** | `docs/ROUND-2-SECOND.md:64–65`. |
| Vespers anti-aliasing | **PARTLY** | Smooth protection for 4-foot only. No equivalent guard on the other two parts. Final saturation runs at engine rate. The previous assertion that every key above 103 breaks is too strong. `UnitVespers:62–80,104,120–124`. |
| PWM and half-band limits | **PARTLY** | The overflow concern is resolved in the supplied oscillator. Width-induced crossings still use `.5`. The mono frequency limit and decimator response cannot be confirmed. `engine/OscLanes.h:53–72`. |

**A further tuning discrepancy in Spindrift.** At a 3,000 Hz first comb with the second set an octave above, 48 kHz operation clamps the second comb to 5,760 Hz, approximately 70.7 cents flat. At 96 kHz it permits 6,000 Hz. The face can continue saying `+12`.

`UnitSpindrift:71–76` · `spindrift.js:26–31`

### Zipper noise, overload and instability

| Lead | Verdict | Finding |
|---|---|---|
| Vespers faders | **PARTLY** | Eight controls interpolate correctly, including the three footages, choirs, through, ensemble and volume. Tone, tune and bend remain block changes. `UnitVespers:62,66–69,89–93`. |
| Promenade and Chandelier | **PARTLY** | Volume and position are improved. Waveform, width, noise and several source selections remain block changes. `UnitPromenade:31,56–57,70–82`, `UnitChandelier:54–58,124–136,144–152`. |
| Drum knob stepping | **NOT verified** | The makers acknowledge it remains. The drum processing code is absent. `docs/ROUND-2.md:165`. |
| Brigade +40 dB | **PARTLY** | Internal input gain can reach 100. There is also corresponding output attenuation and bounded saturation. The claimed 100-fold output overload does not follow. A fresh note still sets the gain immediately. `UnitBrigade:111,126–133`. |
| Cricket flat-battery chatter | **NOT verified** | The low-room setting is real. The disputed solver is absent. `UnitCricket:19,28–36`, `docs/ROUND-2.md:152`. |
| Looking Glass division by zero | **NOT verified** | A 0–1 grit range would not reach the proposed threshold. Whether modulation or conversion permits a larger value is outside these files. `docs/ROUND-2-SECOND.md:75`. |
| Chandelier LFO pitch offset | **NOT** | The saws and square are still one-sided. With full pitch modulation they have a mean offset of approximately 4.2 semitones. Switching waves changes the tuning centre even though a smoothing stage softens the transition. `UnitChandelier:48–53,114–117,139–141`. |

### Voice reuse, reset and stuck notes

| Lead | Verdict | Finding |
|---|---|---|
| Brigade and Spindrift attack swoop | **MENDED** for quiet starts | Both now set `fresh` when quiet and initialise pitch accordingly. `UnitBrigade:81–88`, `UnitSpindrift:65–72`. |
| Frozen arms and TO ZERO | **PARTLY** | The four-millisecond arm fades are real. TO ZERO uses the previously held setting during `start`, and the gain issue remains. The host's promise that a player's number never changes cannot be checked. `UnitChandelier:37,63,109–111,132,142–152`, `UnitPromenade:51–67`. |
| Roundelay canon | **PARTLY** | A retained canon is appropriate during successive notes. The queue is bounded and loses history under sustained fast input. I cannot establish the alleged permanent drone from 140 notes alone. `UnitRoundelay:19–29,36–52,63–67`. |
| Tandem stale filter | **PARTLY** | Both filters run during the fade. An inactive filter otherwise freezes. Fast successive changes still restart the fade from a single filter. `UnitTandem:29–34,44–51`. |
| Sextant LFO and steal | **PARTLY** | Local LFO state is replaced on each note, alongside an absolute song time. The underlying FM implementation is needed to decide sync behaviour. The new note sets loudness immediately. `UnitSextant:48–71`. |
| Mono reset | **NOT verified** | The common `anew` implementation is missing. It is essential to clearing the numerous ordinary members that the individual reset methods do not explicitly touch. |
| Brigade DC | **MENDED** | State clears and coefficients are set before processing. `UnitBrigade:75–77,97`. |
| Complex folders | **PARTLY** | Explicit full resets are present. Fresh-note paths preserve some folder history. Whether that produces a measurable first-sample difference needs testing. `UnitBellwether:29–36`, `UnitRoundelay:23–29,47`. |

#### More state faults found in this reading

**Roundelay can lose most of a canon.** Its 128 slots store events, including note-offs. At the legal 16-beat wait, the third voice waits 32 beats. Eight short notes per beat require 512 events before that voice catches up. The overflow handler skips the oldest events. Under continuous input a delayed voice can repeatedly lose its next note before it becomes due.

`UnitRoundelay:19,28–29,36–50,102`

An empty queue eventually reaching silence is an inadequate test for this. Count the notes that actually arrive.

**Brigade's second line can outlive its completion detector.** The second line can be four periods plus 20 ms late, approximately 270 ms for a 16 Hz note. Quiet detection observes only `last`, the first line. Its decision to finish can therefore precede a delayed second-line tail. The actual truncation depends on when the host retires a finished player.

`UnitBrigade:113–118,130–136,155–159`

**Brigade's quiet-start resize retains stale buckets.** The fresh path directly assigns the new counts without resetting the read positions, last value or contents. After shrinking, a prior position can fetch a bucket outside the newly active sequence before wrapping. This is within the allocated array, but potentially old audio.

`UnitBrigade:27–31,45–48,58–59,82,91,115`

**Vespers has a persistent invalid-input path.** A non-finite microphone sample can contaminate the consonant filters and ensemble filters. Their cleanup checks tiny magnitudes, which do not catch NaNs. A bad microphone block can therefore poison subsequent finite audio if the host allows that input through.

`UnitVespers:95–107,110`

There is a separate variable-block risk. The microphone is read from the preceding indexed block and overwritten during output. A 16-sample block followed by four samples and then sixteen can reuse twelve old samples. The normal fixed-block host may prevent this.

`UnitVespers:36,59,95,100,108–110`

**Turnstile's oscillator 4 output is block-held.** Its internal modulation uses the actual progressing oscillator. The exposed `osc4` outlet instead reads the oscillator after the whole block has been rendered, repeatedly returning the final value during `end`. At 48 kHz with 16-sample blocks, that outlet effectively updates at 3 kHz.

`UnitTurnstile:73–87,143`

This is a particularly important fault for a workstation whose instruments can be patched into one another.

### Audio-thread work

| Lead | Verdict | Finding |
|---|---|---|
| Looking Glass clock | **NOT verified** | The claimed four-tick bound cannot be checked. `docs/ROUND-2.md:100–101`, `docs/ROUND-2-SECOND.md:85`. |
| Brigade resampling | **NOT** | The linear copy and interpolation remain in control processing. The work is bounded by the fixed array capacity. `UnitBrigade:27,45–48,90–91,115`. |
| Six-player UNISON | **NOT** | Each player can evaluate six arms. Six players can therefore evaluate 36 arms. The 90% CPU estimate is unsupported here. `UnitChandelier:142–152`, `UnitPromenade:63–68`. |
| Vespers 128 keys | **MENDED as a bounded-work concern** | The live list is limited by the keyboard and each key enters once. It can still be expensive. `UnitVespers:34,48–56,70–83`. |

I found **no demonstrably unbounded steady-state audio loop in the supplied fifteen instruments**, assuming finite legal inputs and a supported sample rate.

Brigade's `while` deserves a more precise comment. Its first clock permits a minimum period of .2 samples, hence as many as **five ticks**, despite the comment promising four. Its second line is also bounded. Roundelay catches up by discarding history beyond 128 events.

`UnitBrigade:51–63,89–101,113–115` · `UnitRoundelay:44–49`

The other notable cost is Spindrift clearing two complete delay buffers on the audio path following an invalid value. Recovery is worthwhile, but its worst block is considerably heavier than normal.

`UnitSpindrift:21,43–45,85–87`

### Sample rates

**PARTLY overall.** The improvements here are specific and useful.

| Status | Paths |
|---|---|
| **MENDED** | Taproot and Triphammer release gates, Promenade gate envelope, Snapper pink filter, Basement noise smoothing, Brigade and Spindrift pitch movement. `UnitTaproot:38,48`, `UnitTriphammer:29,35`, `UnitPromenade:30,35`, `UnitSnapper:17,46`, `UnitBasement:16,31`, `UnitBrigade:88`, `UnitSpindrift:72–74`. |
| **PARTLY** | Bellwether and Roundelay cap the FM calculation at 48 kHz. This removes the doubling at 96 kHz. The 44.1 kHz calculation still differs. `UnitBellwether:42–47`, `UnitRoundelay:55–59`. |
| **NOT** | Numerous fixed-speed slides, level detectors and random walks remain. `UnitBellwether:60–64`, `UnitRoundelay:54,70–80`, `UnitBrigade:90,93,113,121–132`, `UnitSpindrift:38–41,91`. |
| **NOT verified** | Shared mono drift and slew, noise normalisation and drum `lean` behaviour. `docs/ROUND-2-SECOND.md:89`. |

Two practical examples deserve attention.

- Brigade's `.0004` falling level detector has an approximate 52 ms time constant at 48 kHz and 26 ms at 96 kHz. This influences both quiet detection and the next start.
- Roundelay's random pitch walk advances once per block. At the same block length it takes twice as many steps per second at 96 kHz.

Brigade's compander also divides its control change by 16 regardless of actual block length. A four-sample block advances only a quarter of the intended transition.

`UnitBrigade:111,127,132` · `UnitRoundelay:54`

---

## 4. Circuit fidelity — second review, part 3

These are useful distinctions for the owner. Several historical omissions would be poor reasons to make the new instruments busier. I have separated them from defects that interfere with playing.

| Instrument | Verdict | Outstanding point |
|---|---|---|
| Snapper | **NOT** | No integrated external pitch/gate follower or panel patchbay. Ring is still multiplication. `UnitSnapper:48–49,59–69`. |
| Basement | **NOT** | No equivalent integrated arpeggiator or combined performance lever. Its sequencer provides a different performance method. `basement.js:27–40`. |
| Cricket | **NOT** | Envelope 1 release follows decay. Independent sync and the proposed touch keyboard are absent. `UnitCricket:17–22`, `cricket-desk.jpg`. |
| Tandem | **NOT** | The oscillators still share pitch LFO, held modulation and width. `UnitTandem:32,37–38,46`. |
| Taproot | **NOT** | A row still addresses a tree and its two roots together. `UnitTaproot:24,35–36,69`. |
| Triphammer | **PARTLY** | Free-running phases and revised force implemented. Additional noise and decay routing absent. `UnitTriphammer:22–31,48–56`. |
| Chandelier | **PARTLY** | TO ZERO improved. The requested performance routing and arpeggiator remain absent from the panel. `chandelier.js:49–65`. |
| Promenade | **NOT** | No phaser, chord memory or panel arpeggiator. `UnitPromenade:47–48,69–82`. |
| Turnstile | **PARTLY** | Release behaviour improved. No complete four-way cross-modulation system or separate stereo chorus. `UnitTurnstile:17–19,77–81`. |
| Vespers | **PARTLY** | Consonant bypass is now implemented. Individual section ensemble switches and pitch sweep remain absent. `UnitVespers:95–104,119–139`. |
| Bellwether | **NOT** | Sine modulation and automatic high-note reduction remain. `UnitBellwether:42–47,69–72`. |
| Roundelay | **PARTLY** | The claim of a single shared running envelope is incorrect. Each voice owns its own gate and envelope, albeit with shared settings. Phase coupling remains. `UnitRoundelay:21–24,47,60`. |
| Brigade | **PARTLY** | Bow correction implemented. High keys still automatically reduce stage count. `UnitBrigade:89–101`. |
| Spindrift | **PARTLY** | Pure impulse excitation is possible, but the original noisy default and nonlinear loop remain. `UnitSpindrift:79–102,114–129`. |
| Sextant | **PARTLY** | Whole-sound keyboard scaling exists. Individual operator scaling and a pitch-envelope editor are absent from the strip. Global LFO behaviour remains unverified. `UnitSextant:46–65`, `sextant.js:175–179`. |
| Mayfly | **NOT verified** | Hat choke, separate tom implementations and metal synthesis require the kit and drum source. `docs/ROUND-2.md:156`, `docs/ROUND-2-SECOND.md:111`. |
| Sideboard | **PARTLY** | The rhythm-blending map is substantial. Metal synthesis is unverified and the proposed fill, fade and voice-cancel controls are absent. `odd-sideboard-desk.jpg`, `sideboard.js:30–54`. |
| Jacquard | **NOT verified** for sound | The kick requires the drum implementation. The old six-fader arrangement is absent, which I would leave alone. `odd-jacquard-desk.jpg`. |
| Looking Glass | **NOT verified** | The sound source and playback algorithm are missing. The face's spectrum is a stored representation. `glass.js:7–20`. |
| Cascade | **PARTLY** | Pitch fall is playable. Full noise resonance and the proposed extra oscillator modes remain absent from the visible controls. `odd-cascade-desk.jpg`, `docs/ROUND-2.md:168`. |

---

## 5. The faces at the desk and on the phone

### General findings

**The old sideways-layout fault is mended.** None of the current phone pictures shows the former situation of a desk-sized instrument disappearing off the right side.

The common layout explicitly asks for 36-pixel desk targets and 44-pixel phone targets. The Basement sequence now has two rows of eight and separate editing modes. Jacquard genuinely has 44-pixel phone holes.

`classic-lay.js:16–25` · `classic-line.js:90–109` · `drum-bench.js:35–37,58–65`

There are still four general problems.

#### Print — PARTLY

The shared layout defines 8.7 pixels of capital height as equivalent to 12-pixel type. Applying its own conversion gives the following.

- Chandelier's desk control names use 8.8 capital pixels, approximately **12.1 px** type.
- Basement's pitch labels use the same 8.8 setting.
- Drum-machine button lettering uses 9.2 capital pixels, approximately **12.7 px** type. Long names may also be squeezed to 60% width.

Those are improvements, but below the requested 14 for control names.

`classic-lay.js:17–18` · `chandelier.js:65` · `classic-line.js:101` · `drum-bench.js:17–21`

The drum machines are especially thin and tiring at the desk. The default pictures make this clear on Sideboard's `TAMBOURINE`, `METAL BEAT` and `REGGAE CABINET`, and Looking Glass's sixteen drum names.

#### Keyboard and scrolling — PARTLY

The desk piano keys are approximately 22 pixels across, an exception the makers granted themselves. The owner did not grant it. On the phone the black keys of the common keyboard remain visually narrower than 44 pixels. The actual invisible keyboard hit regions are unavailable.

The sticky phone keyboard cuts through the visible knob section on Bellwether and Spindrift, and interrupts Sextant's editor. These pictures establish obstruction at that scroll position. They do not establish that further scrolling is impossible.

`odd-bellwether-phone.jpg` · `odd-spindrift-phone.jpg` · `odd-brigade-phone.jpg` · `odd-sextant-phone.jpg`

#### Repetition — NOT

The page heading, instrument selector, track selector and case inscription can still repeat the same name four times. The upper action row wraps on some phones, costing about another 50 pixels before the instrument begins.

`chandelier-desk.jpg` · `triphammer-phone.jpg` · `odd-glass-phone.jpg` · `odd-bellwether-phone.jpg`

Remove the redundant name-bearing selector from the instrument view first. This would give every phone instrument more room.

#### Blue — PARTLY

The old complaints about the Tandem cyclist, Basement blinds, Taproot row heading and Triphammer water are resolved. Physical knobs can retain their individual material colours under the owner's drawing rule.

The remaining important colour fault is an **unmarked drag surface**. Cascade accepts movement on all eight falls while marking only two handles on one fall. Sideboard begins with no handle at all when no beat is selected. Mayfly's clap has a four-direction grip even though vertical movement is ignored.

`cascade.js:26–32` · `sideboard.js:41–53` · `mayfly.js:19,35–36`

### Individual faces

The following also covers the remaining points in part 4 of the second review.

| Face | Desk and phone findings |
|---|---|
| **Snapper — PARTLY** | Both jaws fit. Their labels disappear where there is insufficient room. The response curve uses the complete width while the teeth and frequency ticks use an inset width. The live engine position also divides by 9.97 where the face spans `log2(800) ≈ 9.644`. The same frequency can appear at three different positions. The jaw backgrounds still extend six pixels beyond the drawing. `snapper.js:7,14–17,21–31`, `UnitSnapper:40,53`. |
| **Basement — PARTLY** | The step layout is much better. The lowest desk cellar still ends at `198 + 52 + 8 + 44 = 302` in a 300-pixel drawing. The phone roof extends to x384 in 380. The bright width handle is available with pulse level zero and can produce no audible change. EXT remains grouped with OUT. `basement.js:8–10,18,23–24,30–40`, `UnitBasement:21–22,37–41,52`. |
| **Cricket — PARTLY** | The battery works beautifully as an explanation of supply sag. The two grips can coincide. PULSE is now with the counters. KEYS still sits there despite controlling filter tracking. `cricket.js:8–18,25–28`, `UnitCricket:19`. |
| **Tandem — PARTLY** | The two saddle heights, road and three gear choices are genuine controls. The chain itself has no grip or drag handler despite the maker's reply. The drawing still does little to identify sync or show which rider took which note. `tandem.js:20–27`, `docs/ROUND-2.md:227`. |
| **Taproot — PARTLY** | All the important parts are visible. The deepest root centre is y386 in a 390-pixel desk drawing. Its 25-pixel live halo exceeds the drawing. The static grip's ultimate clamp depends on missing scene code. The two little routing chips look independently pressable. `taproot.js:9–15,21–28,41–42`. |
| **Triphammer — PARTLY** | The former anvil and high-hammer overruns are repaired, the bars fit and SYNC is together with the oscillator. The phone wave is drawn 400 pixels across a 380-pixel box. The desk water fill also overruns vertically. These decorative overruns are much less serious than the pitch fault. `triphammer.js:9–20,30`. |
| **Chandelier — PARTLY** | A distinctive playable drawing with a serious collision problem. The phone has a long journey between the candles and many of their underlying controls. The shortest desk lettering is still too small. `chandelier.js:12–27,65–68`, `chandelier-phone.jpg`. |
| **Promenade — PARTLY** | The millisecond ruler is useful. The two walkers merge and a great deal of the desk drawing is empty at the supplied setting. The stride handle appears displaced from the end of its measured range. `promenade.js:21–30`, `promenade-desk.jpg`. |
| **Turnstile — PARTLY** | A real improvement on the empty gate. Its small drawn keys are a fine measuring scale, but oscillator movement is relative and constrained to ±30 semitones. The lit input keys and the pitches at the ends of the stems can disagree. `turnstile.js:12–15,21–36`. |
| **Vespers — PARTLY** | All ten shutters now fit. First drag and vowel selection open the mix. The nearly black shutters are very hard to distinguish from their frames. At full CHANT or full microphone control, hand-set shutter positions are mathematically overridden. `vespers.js:17–22`, `UnitVespers:87–88,98`, `vespers-desk.jpg`. |
| **Bellwether — PARTLY** | The explanatory text and repeated FREE/LOCKED headings are resolved. The hands are an excellent central control. Grip positions can be moved away from their true tip to preserve separation. The phone keyboard obstructs the next section in the supplied view. `bellwether.js:35–39,47–61`, `odd-bellwether-phone.jpg`. |
| **Roundelay — PARTLY** | Lower string spacing has been repaired. The four-word key earns its place. The three voice grips indicate vertical movement although horizontal movement also controls level. In THICK mode the pitch movement has no audible effect. `roundelay.js:8–14,33–41`, `UnitRoundelay:53`. |
| **Brigade — PARTLY** | The pails make sense. Bow and air have only approximately 29–30 pixels of visible horizontal travel on the phone but require a 120-pixel drag. They feel detached from the hand. The circular drawing does not clearly distinguish an additional full period from the previous one. `brigade.js:9,19–22,37–46`. |
| **Spindrift — PARTLY** | Clear combs, but the little particles between them are barely visible at rest. The second comb's handle is responsible for both interval and coupling, while the label can disagree with the rate-limited pitch. `spindrift.js:24–39`, `odd-spindrift-desk.jpg`. |
| **Sextant — PARTLY** | All six discs and the graphs are present on the phone. A dragged disc follows an unconstrained pointer and can be carried beyond its drawing. The operator strip exposes level, touch, detune and rates, with no operator-level key scaling. `sextant.js:112,122–125,172–179`. |
| **Mayfly — PARTLY** | The new colour scheme and pond are good. At maximum cymbal tune and separation, the last fly's centre is above the canvas, before allowing for the wings. The clap's four-direction grip overpromises. `mayfly.js:6–8,19,22–36`. |
| **Sideboard — PARTLY** | The marquetry is readable in most places. The puck covers the selected rhythm's name. There is no blue starting point on an empty beat. The mix discards neighbours with different pattern lengths while the picture can still connect to them. `sideboard.js:31–39,41–53`, `odd-sideboard-desk.jpg`. |
| **Jacquard — PARTLY** | One grid, correct touch-cell size and a worthwhile card metaphor. A 64-step pattern has eight tabs of only 42 pixels each. FLIP maps step zero to itself rather than reversing the complete array. Four simultaneous step annotations can exceed a 37-pixel desk cell. `drum-bench.js:36,40,57–65`, `jacquard.js:7–13`, `classic-drums.js:35–37`. |
| **Looking Glass — PARTLY** | The mirror now correctly says 14 kHz. The displayed spectrum is a table, independent of many edits. Its three spectral passes cease at 21 kHz with a 14 kHz clock, leaving the last 7 kHz of the displayed range unrepresented. `glass.js:7–24`. |
| **Cascade — PARTLY** | The old six-pixel lip/pool separation is resolved. The two handle centres are separated by at least 46 pixels at low bend. The horizontal mis-selection and unmarked draggable falls remain. `cascade.js:7–9,26–32`. |

### The four sequencers

These remain the strongest demonstration of what the workstation can become.

**Frogs — MENDED.** The frogs, heron, note preview and relatively empty pond work together. The phone image has distinguishable notes and sensible separation. The heron provides the previously missing affordance for the water gesture. A tap on the pond and a pull of the heron really do invoke the corresponding command.

`odd-frogs-phone.jpg` · `unruly.js:53–59`

**Tide — MENDED.** The rocks are easy to identify and the arrow resolves the wave's discoverability. The dark teal note strip is sufficiently distinct from the blue grip colour. The movement distance of the wave currently makes no difference to the resulting surge. That is an opportunity for a more expressive gesture.

`odd-tide-phone.jpg` · `unruly.js:54–60`

**Purl — MENDED for the cited faults.** White notes are now readable on solid blue. The phone columns are approximately 44 CSS pixels apart. The knitting is partly obscured by the abundance of grips, particularly at the crossings. I would retain this version for the owner's review.

`odd-purl-phone.jpg` · `unruly.js:61–62,90–93`

**Proof — PARTLY.** The opening of the selected axiom is a genuine improvement. On the phone, the displaced handles conceal short bars and make the actual beginnings of some notes hard to find. The last A4 looks like a detached dot. There is also still a very fine underlying time grid for entering notes.

`odd-proof-phone.jpg` · `unruly.js:63–64,82,94–95`

The separate scene Play buttons have a defensible function. They loop the open scene independently of the song. I would keep them and call them **Loop**.

`unruly.js:100–105`

The missing drawing implementation prevents independent confirmation of every sequencer hit rectangle, especially after users put several objects in the same place.

---

## 6. Resemblance to real instruments

This is a visual assessment against the references already identified in the supplied reviews. It is not a legal clearance.

| Previous concern | Verdict | Current assessment |
|---|---|---|
| Maker names and logos | **MENDED** | No real maker's name or logo is visible in the supplied product pictures. Internal comparison names should stay internal. |
| Mayfly | **MENDED** | Sage, plum and yellow, the pond, the swarm and the altered step strip provide a distinct identity. `odd-mayfly-desk.jpg`. |
| Sideboard | **MENDED** | The ochre case and irregular coloured marquetry have moved well away from the earlier walnut-and-brass appearance. `odd-sideboard-desk.jpg`. |
| Cascade | **MENDED** | The pale case, descending steps and falls have removed the distinctive old four-colour sequence. `odd-cascade-desk.jpg`. |
| Chandelier | **PARTLY** | Strongest remaining resemblance. Three repeated oscillator sections, ladder, paired contours, the modulation destinations and the literal 1/3 and 2/3 tracking keys preserve a recognisable Memorymoog family arrangement. The chandelier itself is original. `chandelier.js:49–65`, `chandelier-desk.jpg`. |
| Turnstile | **PARTLY** | The station makes it much more individual. The four oscillator strips, six-position waveform selection and ladder relationships still evoke the older reference panels. The characteristic wording has been improved. `turnstile.js:8–15,48–62`, `turnstile-desk.jpg`. |

I would make one targeted visual-originality pass on **Chandelier**. A single continuously drawn keyboard-tracking control, combined with modulation destinations arranged around the candles they affect, would remove the strongest remaining echoes while improving the instrument.

I would leave Mayfly, Sideboard and Cascade's new identities intact.

---

## 7. One verdict for each of the twenty-four

**READY** here means ready to put in front of the owner for a hands-on review. It does not certify untested audio or a production release.

| Instrument | Verdict | The one thing that would do most for it |
|---|---|---|
| Snapper | **NOT READY** | Put jaws, response curve, live movement and frequency ruler on one scale. |
| Basement | **NOT READY** | Make the pulse-width grip audible from the starting sound. |
| Cricket | **NOT READY** | Keep the two scrapers independently reachable at every setting. |
| Tandem | **NOT READY** | Make the two riders show and control the two actual sounding notes. |
| Taproot | **NOT READY** | Start every root at the divisor shown under the tree. |
| Triphammer | **NOT READY** | Let a missed cam leave the previous strike ringing at its own pitch. |
| Chandelier | **NOT READY** | Separate the candle grips throughout their full tuning travel. |
| Promenade | **NOT READY** | Give every walker a visible lane, including at zero separation. |
| Turnstile | **NOT READY** | Make the drag assign a real oscillator to a real key. |
| Vespers | **NOT READY** | Correct the octave-up divider and its high-frequency fade. |
| Bellwether | **NOT READY** | Make a change of touch continuous across slurred notes. |
| Roundelay | **NOT READY** | Preserve every note and release throughout the maximum canon delay. |
| Brigade | **NOT READY** | Keep both delay lines alive until their sound has actually died away. |
| Spindrift | **NOT READY** | Establish a gentler, pitched starting sound and verify it by ear. |
| Sextant | **NOT READY** | Keep the dragged disc and its destination inside the playing field. |
| Mayfly | **NOT READY** | Keep the whole swarm playable at the highest and widest settings. |
| Sideboard | **NOT READY** | Give the puck a visible home that never covers a rhythm's name. |
| Jacquard | **NOT READY** | Make the phone card follow its actual eight-step page everywhere. |
| Looking Glass | **NOT READY** | Establish that the clock has bounded cost and a new pattern always stays selected. |
| Cascade | **NOT READY** | Make every blue pool handle edit its own drum throughout its range. |
| Frogs | **READY** | Let the owner discover how the heron changes a playing pond. |
| Tide | **READY** | Give a longer pull of the wave a stronger musical consequence. |
| Purl | **READY** | Preserve more of the yarn at the cable crossings. |
| Proof | **NOT READY** | Keep the real start and duration of every note visible beneath its grip. |

## 8. What I would check before the next reading

Five small, focused checks would settle most of the remaining uncertainty.

1. **Play the difficult gestures.** Repeated middle C in Turnstile, assignment changes during a chord, missed Triphammer cams, rapid Tandem version changes, TO ZERO with alternating velocities.
2. **Count events.** Run a 16-beat Roundelay canon long enough to overflow the existing queue. Compare the number, order and pitches of all three voices.
3. **Sweep the drawings in pairs.** Move neighbouring grips towards one another. Check their actual hit regions at 390 CSS pixels, including the extremes of tune, decay and separation.
4. **Measure the long and short blocks.** Compare 44.1, 48 and 96 kHz, including fresh voice reuse, a 16–4–16 block sequence, maximum Brigade delay, upper Vespers notes and Spindrift's second comb.
5. **Repeat the blind listening with matched loudness.** Include the original sensible-height Basement and Triphammer phrases, then the revised drum kits. Use the current wasm build for the worst-case CPU measurements.

The most valuable design principle emerging from this reading is simple. **The hand should be able to believe the drawing.** When a root says `/4`, that is the pitch it should begin on. When a hammer misses, the note should keep ringing. When a finger takes an oscillator to a key, that key should become its own.

Those repairs would bring more joy to these instruments than another row of controls.