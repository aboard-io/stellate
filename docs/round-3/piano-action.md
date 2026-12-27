# The piano's action, by two readers

What was read: claude/piano-physics as joined on 27 December.

## First reader

# B. The piano's action

## 1. What the musician would hear first

My predicted order is based on the implementation. I have not heard rendered audio.

| Priority | What to play | Likely discovery |
|---|---|---|
| 1 | Pluck a middle string with everything up, then hold its key and pluck again | The five-second hold is gone. The damped note can still have too much bright pitched sound, and a hand plucks the entire unison. |
| 2 | Repeat one note quickly, then try it from a fully depressed key | The instrument accepts attacks which the action could not make. Very quiet commanded notes can disappear entirely. |
| 3 | Hold the same key with two fingers and remove one | The interface sends a release while one finger remains. Direct contact with the same string is also shared incorrectly. |
| 4 | Ease the sustain pedal onto a ringing chord and stop halfway | The damping changes, but the phone pedal cannot perform this movement. The engine can retain a settling buzz after the movement ends. |
| 5 | Depress a key silently and take it with sostenuto during its travel | A damper which has not yet risen can be caught. |
| 6 | Release individual keys under the sustain pedal, then release the pedal slowly | Key return and felt landing are insufficiently distinguished. |
| 7 | Play exposed soft chords, harmonics and undamped treble | Sympathetic resonance is present, with audible candidates for missing quiet responses and duplex resonance. |
| 8 | Compare una corda, lid positions and detailed preparation | Meaningful effects exist, but several physical and visual relationships remain approximate. |

## 2. Dampers and the original pluck order

### The five-second hold — **MENDED**

`engine/PreparedStrings.cpp:586–602` now schedules a pluck without opening the damper or assigning an artificial note duration.

The string then goes through the normal contact and damping path at `:644–689,797–827`.

That is the right fundamental arrangement.

| Condition | Expected grand behaviour | This implementation |
|---|---|---|
| Damper resting on string | A short, largely extinguished pluck | **PARTLY** — effective damping, with qualifications below. |
| Its key held sufficiently down | Free vibration | **MENDED** |
| Sustain pedal sufficiently down | Free vibration | **MENDED** |
| Properly captured by sostenuto | Free vibration | **MENDED** once captured correctly |
| Damper removed | Free vibration | **MENDED** |
| Undamped treble | Free vibration | **MENDED** from MIDI 90 on this scale |

`engine/Piano.cpp:1494` and `engine/PreparedStrings.cpp:628–689`.

A real damped string does make a short sound when disturbed. Immediate damping does not require digital silence on the next sample.

### What remains wrong about the pluck

**One finger plucks every surviving string of the note.** `PreparedStrings.cpp:591–600` loops over the complete unison and puts 4 ms between wires. The hand has selected a note and an along-string position. It has no wire selection.

On a grand one can pluck one wire, neighbouring wires together or sweep across the unison. Those have different attacks, beating and sympathetic responses. That distinction matters especially on an instrument intended for preparation.

`looks/look.js:258–264`, `looks/piano-hand.js:51–54,77,94–106,123`.

A single tap also uses a fixed strength of 62. Sweeping obtains a speed-dependent strength.

**The model of a damper already in contact is still crude.** The pluck force rises for 6 ms, then falls rapidly. Much of the damping is modal loss. A hard excitation can reduce the effective damping in `PreparedStrings.cpp:736–737`, even without corresponding movement in the displayed lift. The result can diverge from the dead, felt-loaded sound a player expects.

The maker's own measurements in `docs/ROUND-3-piano.md` report a 20 dB decay of 0.14 seconds at middle C and brightness nearly equal to the open pluck. I cannot independently reproduce those measurements. They are consistent with the defect suggested by the implementation.

**Bass release is also unresolved.** The maker's reported comparisons have the lower notes dying materially faster than the reference recordings at moderate playing level.

## 3. The actual action

### Repetition, let-off and checking — **NOT**

This is the largest gap between the grand and the account of the grand.

A real grand has a finite key stroke. Its action accelerates a hammer, the jack escapes before impact, the hammer rebounds and is checked, and the repetition lever and jack must recover far enough to permit another blow. It can repeat before the key fully returns. It cannot repeatedly strike simply because a fresh attack instruction arrived while the key was held motionless at the bottom.

The supplied engine does model a hammer mass, nonlinear felt contact and rebound. `engine/PreparedStrings.cpp:345–393` is meaningful work.

However, `:283–312` does the following on an ordinary strike:

- Sets key depth immediately to one.
- Clears effective damping.
- Finds an existing hammer for the key or takes another one.
- Reinitialises that hammer.
- Starts it at the string's current displacement with calculated impact velocity.

There is no necessary key return, jack reset, let-off distance, repetition-lever state or backcheck condition in this path.

Consequences include:

- A fully depressed key can receive another full attack.
- A new strike during contact can replace the old contact.
- The previous timed hold can be overwritten.
- Fast repetition obtains no physically determined limitation from the action.

The maker has measured how long the hammer meets the string. That establishes contact duration. It does not establish let-off or double escapement.

### The slow key — **PARTLY**

`PreparedStrings.cpp:47–49,283–290,661–675` gives a silent key a 250 ms downward travel. Its damper begins to move at 45% and clears at 55%, approximately 113–138 ms after the start.

This is a useful new way of opening a string without hitting it.

The division at velocity 0.04 is too absolute. MIDI velocities 1–5 produce no hammer strike. The next velocity obtains a complete instantaneous key depression. A real silent depression results from the motion and mechanics of the key. It is not a universal six-value boundary in the musical score.

The ordinary on-screen key uses approximately 52–114 according to where it is touched. Silent keys uses a separate low-velocity latch. `looks/piano-hand.js:75–76`.

I would preserve the deliberate silent-key facility while protecting previously played quiet musical notes from disappearing.

### Half pedal — **PARTLY**

The engine genuinely supports intermediate pedal values. `engine/PreparedPiano.h:243–252` combines pedal sources and limits the rate of movement. `PreparedStrings.cpp:644–687` progressively removes damper pressure between 20% and 75%, with different bass weighting.

That is a substantial improvement. Three problems remain.

1. **The visible pedals are switches.** `looks/piano-hand.js:57–60,146–150` implements short-tap latch and longer momentary operation. There is no continuous foot-like travel under a finger. A cancelled press can also restore zero where the previous value was, for example, 40%.
2. **The picture and effective pressure describe different movements.** Full acoustic release occurs at 75%, while the drawn pedal-derived lift continues towards its maximum at 100%. Part of the acoustic settling is invisible.
3. **The engine can remain in its settling state.** When `q.damp` reaches a target below one, `q.fall` is cleared only if `q.damp >= 1`. On subsequent calls the target and actual damping are equal, so neither branch clears it. At `:844–850`, a positive `q.fall` continues to enable the partial-contact buzz calculation.

The third is a specific implementation defect. A real partly touching damper can buzz, but this code's indication that it is still descending can persist indefinitely after the descent has finished.

### Sostenuto — **PARTLY**

The correct question is whether the damper mechanism can be caught when the sostenuto rod moves into position.

`PreparedStrings.cpp:632` tests:

```cpp
std::max(k[i].lift, k[i].depth) > 0.4f
```

The damper first moves at key depth 0.45.

A slow key at depth 0.42 can therefore be caught while its damper is still fully down. Once caught, `:673–676` gives it full release and full lift.

The difference is reproducible by reasoning directly from the thresholds. It does not depend on a judgement about tone.

Capturing already raised dampers under sustain is not automatically a fault. Real sostenuto designs differ in their interactions with the lifting rail. This implementation still needs a physical catch position and a distinction between the state being held and the subsequent motion of the key.

### Una corda — **PARTLY**

`PreparedStrings.cpp:301–308` is one of the better physical approximations here.

- A three-string note progressively loses direct contact with the leftmost wire.
- A two-string note changes its relative contact.
- The felt becomes softer.
- The omitted wire remains available to sympathetic coupling.

The captured hammer weights are normalised. The shifting action has no detailed change of contact patch, hammer groove or lateral encounter with individual string positions. Single-string bass notes obtain a general felt change.

The drawing moves the keys and hammers sideways, but the visual and hit calculations do not consistently use the complete effective pedal state. External and automatic soft-pedal movement can consequently disagree with what a hand encounters.

`looks/look.js:223–235,257,276`, `engine/PreparedPiano.h:243–248`.

### Sympathetic strings and duplex — **PARTLY / NOT**

**Sympathetic vibration is implemented.** Open strings can receive energy through the bridge, including silently opened keys. The implementation also models interaction within unisons.

`PreparedStrings.cpp:106–108,129,245–264,689,805–813,875`.

Its limitations matter for quiet playing:

- Sleeping strings wake only above explicit excitation thresholds.
- The response from other strings is limited to selected lower partials.
- The incoming shared coupling is substantially reduced to a common signal.
- High-frequency coupling is deliberately attenuated for stability.

A quiet sympathetic response can therefore be omitted altogether, particularly near a threshold.

**Duplex resonance is absent as a separate physical system in the supplied engine.** The non-speaking lengths visible beyond the main speaking sections do not possess their own independently vibrating lengths and terminations in the model inspected. The board and body resonances do some of the general work, but they cannot reproduce the distinct pitches and damping of those string sections.

`looks/look.js:145–147`, `engine/PreparedStrings.cpp:55–111,245–264`.

### Release, key return and pedal noises — **PARTLY**

There is a new pedal rumble and rush with movement-dependent strength. There is also a note-dependent release sound and a short-contact buzz.

`PreparedStrings.cpp:383–386,646–652,663–668,781–795,844–850`.

The release sound is triggered at the change of held state. Its strength uses the previous reference attack and the predicted landing condition.

That produces several incorrect relationships:

- The mechanical return begins sounding before the key and damper have completed their separate travels.
- Different key-release speeds do not independently determine those events.
- A note without its physical damper can pass the ordinary `lands` test. The condition omits the separate removed-damper test used later in the damping calculation.
- Under sustain, the key noise becomes a fixed fraction of the combined release response.
- Releasing the sustain pedal over a chord gives a collective noise and contact response, with little individual damper-landing articulation.

The omission of a second attack knock is defensible if the fitted recordings already contain the key noise. The missing distinction between key return and damper landing is more important.

### Lid — **PARTLY**

Four positions exist. Changes in overall level, high-frequency balance, reflected sound, air resonance and reflection delay are smoothed. A closed lid also blocks direct positive-pressure string contact.

`engine/PreparedPiano.h:29,254–277,437–455`.

This is a useful audible and physical distinction. It remains a small set of global transfer functions applied after mixing. A real lid changes the direction and frequency distribution of sound differently across the soundboard and according to listener position. This model applies much of the same treatment to the strings and external mechanical impacts.

## 4. Engine and interaction faults

### Confirmed or directly traceable

| Priority | Fault | Trace |
|---|---|---|
| 1 | Two touches on one key send a premature release | `looks/piano-hand.js:54,73–76,93,121,166`. Each pointer independently issues note-on and note-off. |
| 2 | Two fingers on one note's strings share a contact | `engine/PreparedPiano.h:274–284`. The contact is looked up by note, without pointer identity. A second finger reuses the first slot. Either release clears it. |
| 3 | Partial damper descent can retain the settling state | `engine/PreparedStrings.cpp:677–687,844–850`. Described above. |
| 4 | Sostenuto catches an unmoved damper | `PreparedStrings.cpp:632,671–676`. The catch threshold precedes the start of lift. |
| 5 | Repeated strikes overwrite a hammer already in flight or contact | `PreparedStrings.cpp:289–308`. The existing hammer structure is replaced wholesale. |
| 6 | Sliding or changing a finger does not consistently update its physical contact | `PreparedStrings.cpp:603–624,693–708`. Spring, resistance and ground properties are set on creation. Movement refreshes shape and compliance but omits the full sideways-loss calculation. |
| 7 | Reset can preserve old prepared-string losses | `PreparedStrings.cpp:177–200,219–226,432–445`. Reset calculates rotations before discarding fingers and rebuilding port counts. It does not rebuild `keep` through `leans()` for the cleared contacts. |
| 8 | A paper roll can choose the wrong velocity after a seek or replacement | `engine/PianoRoll.h:29–52,99–105`. The fresh index can be zero, so the search for the maximum strength can include earlier, separate holes on the same key. |
| 9 | Adjacent repeated roll notes need not reattack | `PianoRoll.h:38,99–105`. Touching or overlapping holes are joined and the strike occurs only when the pipe changes from closed to open. This is defensible for continuous perforations, but loses intended repeated piano attacks if the input describes separate notes. |
| 10 | The tuner turns one pin and excites the entire unison | `engine/PianoLife.h:45–53,153–162`, `PreparedStrings.cpp:591–600`. Its press is useful, but the excitation is still per note. |

### The two-finger experiment

I ran the actual piano hand handler twice on the same middle C, then lifted the first pointer.

It issued these events:

```text
C4 down, velocity 83
C4 down, velocity 83
C4 up
```

The second pointer was still registered as down.

The receiving `press` implementation is missing. I cannot verify whether it counts references and saves the audible result. The hand layer definitely issues the premature release.

The separately implemented prepared-string finger collision is conclusive in the engine itself. Its comment promises each finger its own place. Its search for an existing contact by note prevents that promise being met.

Other ownership problems are nearby:

- The silent-keys map is indexed by note, although it stores a piano slot as the value.
- Changing keys under a fast finger turns off the old note and turns on the new one. Intermediate keys can be skipped. The string-sweep route has more careful crossing logic.
- Two edits of prepared objects use mutable array indices. Removing one object can change which object another finger's index denotes.
- A failed tray placement deletes the pointer from `hands` after setting drag-related state, losing the ordinary opportunity for cleanup.
- Lid and object movement issue commands during movement. Their cancellation paths do not explicitly restore the initial lid position or object placement.

`looks/piano-hand.js:24,51–62,75–78,92–131,137–166`.

### Clicks, discontinuities and overload

I found several concrete causes of possible audible discontinuities. An audible click on a particular recording remains unverified.

**Hammer and pluck exhaustion.** The pools are finite. An exhausted hammer pool replaces a low-force active hammer. An exhausted pluck pool discards an old active pull. Neither transfer is a controlled release of the old force.

`PreparedStrings.cpp:292–296,316–321,591–598`, `engine/PreparedStrings.h`.

A dense sweep is especially relevant because a hand can generate three overlapping plucks per note. These replacements can produce force discontinuities even though the underlying string oscillation survives.

**Abrupt gain.** The lid coefficients are interpolated, but the final loudness multiplier is read for the block and applied directly. A sufficiently abrupt gain edit can step the waveform.

`PreparedPiano.h:417,437–455`.

**Impact timing.** The string render is subdivided at scheduled events. The wood and iron processing runs after those subdivisions over the whole block. A newly scheduled case or plate impact can consequently be heard at a different sample from the string impact. The finite event queue also falls back to immediate treatment when full.

`PreparedPiano.h:327–329,351–358,420–436`.

Whether events at the boundary also get cleared prematurely depends on the missing host's order of calls to the step and play methods.

### Stability, incorrect indices and work on the sound thread

| Concern | Assessment |
|---|---|
| Unstable sympathetic feedback | There is an explicit frequency-dependent limit on delayed bridge feedback. This is a real protection. I found no demonstrated normal-playing runaway. `PreparedStrings.cpp:106–108`. |
| Recovery from invalid numbers | **Incomplete.** Periodic checking can silence an invalid string. Shared feedback and recursive output filters can already have received its invalid values. I found no proof of complete recovery once those states are contaminated. `:724–748,835–885`. |
| Missing or broken wires | The individual free rotation can be disabled, but the fixed-size unison coupling still includes the original string count and writes the common correction across it. A broken wire is not cleanly removed from every shared calculation. `:219–226,245–256,812`. |
| An object spanning several notes | The load from dampers is determined from the first port's key. Other dampers encountered by the object can disagree. `:469–472,522,560,691`. |
| Low sample rates | The fixed high-frequency limits and minimum modal dimensions deserve a low-rate check. I cannot confirm the application's permitted rates or demonstrate aliasing at its normal rate. `:60–62,95–108`. |
| Action-display indices | The 88 packed action entries at 290–377 fit the supplied 380-entry storage. I found no overrun there. `engine/Thing.h:98`, `PreparedPiano.h:17,471–480`, `looks/look.js:224`. |
| Throw position search | The sloping search addresses the earlier diagonal-throw error. Its loop increments a floating distance by 0.5 until the caller's `far`. There is no independent local maximum. For extreme inputs it can be arbitrarily expensive and eventually fail to advance. The missing caller prevents a finding that normal inputs reach that condition. `PreparedPiano.h:160–188`. |
| Normal audio work | The large modal arrays are provisioned separately. The partial counts, contact pools and principal solver iterations have bounds. Roll seeking can process up to the full supplied hole capacity in one step. I found expensive bursts of work, but no proved unbounded ordinary-playing loop in the supplied string render. |

One important distinction for shipment is that a bounded operation may still miss its audio deadline. Turning a pedal through a large group of active notes, changing many contact coefficients, rendering a dense string sweep and rebuilding roll state are the combinations I would measure first.

The maker's average CPU measurements cannot establish the worst individual audio block.

### The tuner's two specific repairs

- **Stroke 4096 — MENDED in the supplied calculation.** The winding calculation no longer depends on treating the wrapped stroke coordinate as a fresh absolute signed displacement. `engine/Tuner.h:37–43,60–94`.
- **Opening the key before tuning — PARTLY.** A timed press is present. The first stroke can still have no lead time. At short stroke intervals the fraction allowed for lead can be shorter than the silent key's approximately 138 ms clearance time. The string pitch update is also distributed over successive processing steps. `engine/PianoLife.h:45–53,153–162`, `engine/Tuner.h:60–94`.

## 5. The piano pictures

### Counts — mostly right

`looks/look.js:11–43,109–123,223–235` and `engine/Piano.cpp:1494` describe a plausible concert grand scale.

| Part | Count | Assessment |
|---|---:|---|
| Keys | 88 | Correct |
| White keys | 52 | Correct |
| Black keys | 36 | Correct |
| Pedals | 3 | Correct |
| Dampers | 69 | Plausible for this chosen scale |
| Undamped upper notes | 19 | Plausible |
| Strings | 243 | Internally consistent with eight singles, five bichords and 75 trichords |

A concert grand does not have one universal string count or last dampered note. The supplied choice is credible. I would not change the count simply to conform to a different grand.

The numerical counts come from the construction code. The close-up pictures do not expose the full instrument for an independent visual count.

### What looks wrong

**`pictures/piano-action-desk.jpg`**

- The keys have recognisable fronts, black-key groupings and tails. The proportions are broadly convincing.
- The important mechanism is squeezed into a narrow band above the large rail. Controls cover part of that band. The silently depressed key is surprisingly difficult to find without being told where to look.
- The visible row of hammer heads and damper blocks lacks much of the mechanism that explains why the hammer can leave the string while its key remains down.
- The miniature keyboard is useful for locating the view. It is far too fine for individually targeting notes.

**`pictures/piano-action-phone.jpg`**

- The drawing preserves perspective and the key grouping. The reduction to a narrower range is the right decision.
- Two sets of controls consume much of the top of the mechanism. The lower tool buttons also lie over the instrument.
- The visible black keys are much narrower than 44 pixels. The enlarged white-key fronts help, but reaching a black key between its neighbours still demands precision. The near-view and hit-selection code does not establish a separate 44-pixel target for each. `looks/piano-hand.js:21–36,159–161`.
- The silent-key mode is conspicuously blue. The thing one actually needs to find, the silently held key and its raised damper, is comparatively inconspicuous.
- The three generously sized pedal buttons suggest switches. There is no visual indication of partial travel.

**`pictures/piano-action-near.jpg`**

This is the most informative and most revealing picture.

- The damper movement exists. The two states are intelligible when placed directly above one another, but it is difficult to read the change on one moving instrument.
- The damper heads change length, yet the felt is represented by essentially similar flat elongated pads. A real grand uses different felt profiles and arrangements to seat against single, paired and triple strings, including wedge shapes where appropriate.
- The attachment wires and simple blocks do little to show how each damper is lifted and guided.
- The hammer heads are recognisable. The drawing omits the visible relationships of the jack, repetition lever, checking and escapement that would make the claimed action understandable.

`looks/look.js:109–123,223–235`.

### The picture can disagree with the physics

The key depth and damper lift now come from the engine. **That is a genuine repair.**

The hammer, however, uses a change-of-blow indication and a locally animated rise. A silently held key and a struck key after the impact can reach the same illustrated waiting position. Two blows between picture updates can cancel the change of a toggled bit.

`looks/look.js:223–233`, `engine/PreparedStrings.cpp:289`, `engine/PreparedPiano.h:471–480`.

The visual string scale and the acoustical scale also use different constructions. The discrepancies are moderate at ordinary notes but matter when the owner places an object at a precise fraction of a string. `looks/look.js:19–43`, `engine/Piano.cpp:51,1456`.

The more serious mismatch concerns a damaged piano supported on two legs. The picture rotates the instrument while the engine approximates its lower position. The maker records substantial possible disagreement between the displayed pins and the machines reaching for them. The supplied changes to the contact search do not establish a common physical transform for all of these operations.

# Final verdicts

I have used **READY** to mean I would put this in front of the owner for ordinary playing on both devices. The shared touch failures alone prevent several otherwise good faces from reaching that point.

**Turnstile — NOT READY** — Make dragging an oscillator perform the note assignment the drawing promises.

**Tandem — NOT READY** — Give each rider the correct independently verified played note.

**Chandelier — NOT READY** — Make the four-position tracking slider write the exact position under the hand on every movement.

**Snapper — NOT READY** — Let the musician change resonance vertically without changing cutoff.

**Taproot — NOT READY** — Make each routing switch respond to an ordinary quick phone tap.

**Promenade — NOT READY** — Keep every walker and its pitch indication distinguishable at minimum separation.

**Cricket — NOT READY** — Make each scraper's visible pointer, selected footage and touch position agree.

**Basement — NOT READY** — Make the sequence and cellar controls dependable under a finger while the panel scrolls.

**Triphammer — NOT READY** — Make every cam press dependable and verify the resulting struck pitch at the extremes.

**Vespers — NOT READY** — Give a hand on a shutter an audible, predictable result under every modulation source.

**Piano — NOT READY** — Give each key a physical action with independent finger ownership, escapement, checking and a real repetition threshold.

## Second reader

### B. The Piano's Action

#### 1. Real Concert Grand Physics vs. This Piano (Ordered by What the Owner Will Hear First)

1. **Let-off & silent keys: MIDI velocities 1–5 vanish into dead silence** — [engine/PreparedStrings.h:50], [engine/PreparedStrings.cpp:288] (**heard immediately on any soft passage**). While free ballistic rebound after let-off works (`1.1–3.3 ms` contact even with the key held), `vel < SILENT` (`0.04`, MIDI `1..5`) cuts off with a hard binary cliff to zero sound (velocity `6` jumps straight to `0.13–0.28 m/s`), and a short *ppp* staccato tap (`< 112 ms`) at velocity `1..5` doesn't even lift the damper (`depth < 0.45` at `PRESS_S = 0.25 s`, [engine/PreparedStrings.cpp:664]). On a regulated concert grand, MIDI `2..5` still sound *ppp*; silent key depression requires an explicit ultra-slow gesture, not eating 4% of the MIDI velocity range.
2. **Sostenuto misses chords unless keys are held ~15–25 ms *after* pressing the middle pedal** — [engine/PreparedPiano.h:39], [engine/PreparedPiano.h:238-243], [engine/PreparedStrings.cpp:623], [engine/PreparedStrings.cpp:664]. `foot[1]` slews over `FOOT_S = 50 ms` and only passes `keeps = true` when `foot[1] > 0.5f` (**25 ms** after CC66 goes down), while key-up acts immediately and drops `depth` and `lift` below `0.4` within **4.8–15 ms** across the middle and treble (`E2..F6`, `damperMs = 8..22.9 ms`). Pressing sostenuto and releasing a chord together (or releasing within 15 ms after pedaling) catches **zero** dampers from `E2` up.
3. **Dampers & Half pedal fail to filter high partials (plucks under a damper sound bright; half-pedal does not darken tone)** — [engine/Piano.cpp:166-168], [engine/Piano.cpp:1404], [engine/PreparedStrings.cpp:104], [engine/PreparedStrings.cpp:226], [engine/PreparedStrings.cpp:650-677]:
   - **Dampers**: The 5-second damped-pluck bug is fixed (`T20 ≈ 0.1–0.21 s` on `21..89`, open from `90` up), **but** `o.damper = d.damper * k^(-DAMPER_N)` damps all partials equally above key `50` and damps high partials *slower* (`n^-0.2`) in the bass, with no spatial mode weighting over the pad (`from..to`). A string plucked with felt sitting on it rings with almost open-string brightness (`303` vs `290 Hz` at C4, admitted in [docs/ROUND-3-piano.md:91]) instead of a dark muted *"thunk"*, and *mf* bass damper decay is still ~33% too fast (`0.26 s` vs `0.37 s` at C1). Also, the "wide swing throws the damper" check ([engine/PreparedStrings.cpp:747]) runs only every 256 samples (`5.3 ms`), choking an under-damper bass hit for up to 5.3 ms before abruptly popping `q.damp` open.
   - **Half pedal**: Uses the exact same flat/`n^-0.2` `off[n]` table (`1 - q.damp * off[n]`), and once settled has no amplitude dependence. On a real grand, grazing felt hairs strip high overtones first while letting the fundamental glow, and a *ff* bass swing parts a half-pedal felt until it decays; here half-pedal merely turns down all harmonics of a key together. (The UI `Sustain` button is also on/off only, with no continuous half-pedal gesture.)
4. **Release noises scale with stale strike loudness instead of release velocity, and fire damper thumps even when a damper is missing** — [engine/PreparedStrings.cpp:658-662]. Sustain-pedal rush/thump (`-29.8` / `-39.8 dB`) is well calibrated, **but** key-release thump scales with `q.ref` (the last hammer blow's peak force, never decayed!). Strike a *fff* chord, wait 40 s until silence, and ease your fingers up gently: a loud *fff* damper thump fires out of nowhere. `lands` (`!q.open && !q.caught && q.under > 0.5f`) also forgets `!ruin.lifted(i)` and `q.prop`, playing a full felt-landing thump on keys whose damper was chopped off or propped up, and omits the finger-key touch precursor (`PRE_ON` in [engine/Piano.cpp:693] is absent in `PreparedStrings`).
5. **Una corda is under-voiced in `PreparedStrings`** — [engine/PreparedStrings.cpp:301-303] vs. [engine/Piano.cpp:1463-1489]. Shifting off string 0 and sympathetic bridge return to the unstruck string work, **but** `PreparedStrings::strike` cuts felt stiffness `K` by only `40%` (`mu + 0.05`, no increase to horizontal polarization `sr1/sr2` for the angled groove shoulder, and keeps `chiHit / 3` instead of `/ 2`), whereas `Piano.cpp` cuts `K` by `65%` (`mu + 0.10`, `horiz * 1.5`) — leaving una corda only `1.5 dB` softer with almost unchanged brightness (`294 -> 280 Hz`).
6. **Duplex scale is completely absent** — neither `PreparedStrings.cpp` nor `Piano.cpp` models front or rear duplex string segments (even though [looks/look.js:110] draws them), missing a real Steinway concert grand's bell-like upper-treble overtone ring (`F4..C8`).
7. **Sympathetic strings couple across a single undifferentiated bridge and go deaf above 6 kHz** — [engine/PreparedStrings.cpp:107], [engine/PreparedStrings.cpp:130], [engine/PreparedStrings.cpp:679], [engine/PreparedStrings.cpp:810-814]. Bass bridge (`21..40`) and long bridge (`41..108`) sum into one scalar `all` with no inter-bridge impedance drop; *pp* notes below `heard = 0.02` (`0.006` open) never wake sympathetic strings; and `q.far` fades to **zero at 6,000 Hz** regardless of sample rate, cutting off upper-treble sympathetic shimmer (key 108's 2nd partial at `8.37 kHz` gets zero coupling).
8. **Repetition teleports the hammer to `y(0)` with zero flight time and fires a full release thump on every quick re-strike** — [engine/PreparedStrings.cpp:293-306], [engine/PreparedStrings.cpp:658-660]. Re-striking a moving string solves phase-dependent contact properly, **but** spawns immediately at the string's instantaneous displacement `a->y = y` (0 ms travel from the repetition lever), overwrites any still-touching hammer `< 3 ms` old (`*a = Hammer{}`), and emits a full damper/key-return knock on the brief intermediate key-up even when re-struck before the key or damper could land.
9. **Lid applies one fixed master-bus comb delay (`1.1` / `2.1 ms`) to all 88 keys and muffles floor pedal noises** — [engine/PreparedPiano.h:28], [engine/PreparedPiano.h:417-436]. On a real grand, reflection delay varies across the harp from spine to treble lip, and shutting the lid does not low-pass floor pedal/lyre thumps (`works`) under the piano.

---

#### 2. Engine Faults Traced Through Code (Ordered by Notice)

1. **Two fingers on one key, pedal, or string cut each other off — and a held key can still be re-struck by the roll** (*Sure*):
   - **Keys & pedals in UI** ([looks/piano-hand.js:50-55], [looks/piano-hand.js:74-76], [looks/piano-hand.js:96]): a second finger on an already-held key fires another hammer strike (`o.press(key, true)`), and when *either* finger lifts or slides to an adjacent key, `drop()` / `move()` calls `o.press(g.key, false)` without checking `hands` or `open` (`Silent keys`), killing the note under the remaining finger (and desynchronizing `open`). Touching an already-held pedal with a second finger records `was = true` ([looks/piano-hand.js:53]), so lifting the second finger calls `up()` -> sets the pedal to `0` under the first finger.
   - **Strings** ([engine/PreparedPiano.h:264-273], [looks/piano-hand.js:48]): two fingers resting on the same string share one `fingers[f] == note` slot; lifting the first sends `press: 0` and removes the finger while the second still rests there. Also, updating `press_` on an existing finger updates `f.want` ([engine/PreparedStrings.cpp:610]) without ever updating `part[f.part].k/r/ground`.
   - **Engine keybed** ([engine/PianoLife.h:45], [engine/PreparedStrings.cpp:285-295]): `Strings::strike` ignores `q.held` / `q.depth == 1`, so a paper-roll hole or light key impact fires a full hammer blow on a key the player is already holding flat on the keybed; if two strikes arrive within `< 3 ms`, `*a = Hammer{}` wipes out `a->F` mid-contact.
2. **Any table edit during roll playback rescans up to 4,096 holes twice on the audio thread AND corrupts new notes' velocities** (*Sure*) — [engine/PianoRoll.h:29-50], [engine/PianoRoll.h:102-106] (untouched per [docs/ROUND-3-piano.md:100]). When `r.cut != cut`, `take()` scans all `many` holes and resets `past = 0`; `to(at)` immediately scans from `0` to `at` again and returns `fresh = 0`; `how(k, 0)` then walks `before[]` back to hole `0`, replacing a soft note's velocity with the loudest velocity that key ever played earlier in the roll.
3. **One non-finite sample on external audio input `in` permanently bricks the piano with `NaN` until `reset()`** (*Sure*) — [engine/PreparedPiano.h:393], [engine/PreparedPiano.h:428-434], [engine/PreparedStrings.cpp:802-870]. `hears` has no `std::isfinite` check; `NaN` enters `led`, poisons all global soundboard resonators (`bY1/bY2`), allpass buffers (`spread`), `heard`, and `PreparedPiano`'s `low`, `off[2][1024]`, and `box` filters (`std::clamp(NaN, -4.f, 4.f)` returns `NaN`). The 256-sample string watchdog ([engine/PreparedStrings.cpp:744]) resets only `q.zr/zi`, never the board, allpasses, or lid buffers. (Internal wedged-object Gauss-Jordan in [engine/PreparedStrings.cpp:395-413] is SPD with diagonal `≥ 1` and unconditionally stable for finite inputs.)
4. **Clicks on fast string-strum pluck stealing (> 16 trichord keys in 14 ms) and short-note release in `Piano.cpp`** (*Sure*):
   - In [looks/piano-hand.js:103-109], one fast pointer sweep across the harp interpolates every intermediate key and calls `pluck()` up to 68 times (`204` string plucks) in a single event, overflowing `PLUCKS = 48` ([engine/PreparedStrings.cpp:593-601]) and snapping active 6 ms pull ramps straight to `0` in one sample.
   - In standalone [engine/Piano.cpp:1027-1030], releasing a note within `250 ms` of strike (`n.knockLeft > 0`) overwrites `n.cG[j]` while `cY2[j]` is non-zero, stepping the second bandpass stage.
5. **Sub-step impact timestamps are wiped or split inconsistently** (*Sure*) — [engine/PreparedPiano.h:223], [engine/PreparedPiano.h:309], [engine/PreparedPiano.h:324], [engine/PreparedPiano.h:395-416]. `step()` zeroes `q.at = 0` for any throw queued before `step()` (`Tabletop.cpp` untouched per [docs/ROUND-3-piano.md:100]); `harm()` (including `ruin.snap` bang/whistle) runs synchronously at sample `0` instead of `q.when`; a 13th queued blow fires at sample `0`; and `blow.play()` + `IRON` plate modes render from sample `0` of `play()` even when `lands()` triggered mid-buffer at `from > 0`.
6. **Wrong index / port lookup when a coin bridges two keys under the dampers** (*Sure*) — [engine/PreparedStrings.cpp:181-185], [engine/PreparedStrings.cpp:481-485], [engine/PreparedStrings.cpp:681]. A `COIN` placed between `key` and `next` stores 6 ports on one `Part`, with `ports[p.first].key == key` and `ports[p.first + 3].key == next`. Both `props()` and damper `p.load` inspect **only `ports[p.first].key`**, so `next`'s damper is never propped open (`q.prop = 0`) and never weighs on the coin when `key` is held.
7. **Wrong pin height, discarded lone pin, missed `t = 0` stroke, and 20 cm two-leg coordinate mismatch on Tuner** (*Sure*) — [engine/Tuner.h:38], [engine/Tuner.h:63], [engine/Tuner.h:70], [engine/Tuner.h:102], [engine/PreparedPiano.h:347-374], [looks/piano-life.js:92]. `row.many > 1` discards a single reachable pin (`row.many == 1`); `b.works.roof = row.at[0].z` uses the first pin's height for every pin in the row (off by up to ~4.3 cm when leaning); `b.works.left > 0` misses key-down on a stroke at `t = 0`; and on two legs, `piano-life.js` rotates the 3D mesh (~20 cm horizontal shift at `y = 90 cm`) while `pins()`/`spot()` only add vertical `hang.at(x, y)`.
8. **State kept outside `Body` across song jumps, overwritten `popped` shock, and sample-rate-dependent decays** (*Sure*):
   - `PianoLife::came[]` and `pressed[]` ([engine/PianoLife.h:119-120]), `PreparedPiano::fingers[]` and `foot[]` ([engine/PreparedPiano.h:22-23]), and `Strings::stays` / `caught` live outside `body()`; during silent jump catch-up (`w.unheard(when)` at [engine/PreparedPiano.h:326]), machine key-strikes skip `s.strike(..., stays)`, losing held-key durations across the jump target.
   - `Wear::popped` ([engine/PianoWear.h:26], [engine/PianoWear.h:119]) is a single `uint8_t`, dropping all but the last bridge shock when multiple keys snap in one step.
   - `Ruin::push` (`bang *= 0.985f` per sample, [engine/PreparedRuin.h:47]), `Ruin::control` (`spent *= 0.9985f`, [engine/PreparedRuin.inl:106]), and `Strings::play` (`heard * 0.9995f`, [engine/PreparedStrings.cpp:860]) are unscaled for `44.1–192 kHz` (making string-snap board thumps 12 dB quieter and 4× shorter at 192 kHz).
   - *(Not verifiable directly here because `Tabletop.cpp` is absent, though [docs/ROUND-3-piano.md:100] confirms `Tabletop.cpp` was not touched: the single-slot `more()` limit from [docs/table-b.md:136] will still freeze piano key/damper visuals if another `more()` instrument occupies an earlier slot; and native waltz CPU is `42–46%` of a core per [docs/ROUND-3-piano.md:71], bounded with no infinite loops.)*

---

#### 3. The Three Piano Pictures: Shape, Proportion, and Count (Ordered by Notice)

1. **Wrong count & scale alignment in the split action inset (`~38` hammers over `~30` keys on desk; `23` hammers over `15` keys on phone)** — [pictures/piano-action-desk.jpg], [pictures/piano-action-phone.jpg] ([looks/piano-hand.js:159-161]). Although line 159 promises *"the hammers and the strings of the same keys, each over its own"* (and the 88-key navigator strip at the bottom has the exact 52 white + 36 black keys, with 243 strings total in code), `follow()` measures `px` at the front of the perspective keys (`x = -130`, closest to the camera) and passes `W / px` cm to `stand.works` at `x = -81.3`. On phone, 23 hammers span 15 keys; on desk, the `E2/F2` bass-break strut (`k = 40|41`) sits ~150 px right of the `E2/F2` keys below, exposing 10 overstrung copper bass unisons whose keys are off-screen.
2. **Pedal-up vs. pedal-down in `piano-action-near.jpg` is nearly indistinguishable, and damper shapes are inside-out** — [pictures/piano-action-near.jpg] ([looks/look.js:123], [looks/look.js:230]). Lifting dampers by `0.7 cm` straight toward a nearly overhead camera (`pitch: 1.12`) shifts them by only ~2 px between the upper (pedal up) and lower (pedal down) shots. Every damper's cream felt `pad` (`0.96 cm` wide) protrudes sideways all around a narrower black wooden `damper` block (`0.70 cm` wide) like an ice-cream sandwich—the reverse of real ebonized grand damper heads—and uses identical flat rectangular blocks across single, bichord, and trichord strings instead of wedge felts.
3. **Hammer heads are revolved white eggs instead of flat-sided felt moldings over wood** — [pictures/piano-action-near.jpg], [pictures/piano-action-desk.jpg] ([looks/look.js:121]). `K.lathe(...)` scaled by `0.42` in `z` produces solid-white ellipsoids bulging sideways with no flat sliced cheek walls and no visible wooden molding core; and a silently depressed key parks the hammer `1.55 cm` below the string (`rise = 0.67`, [looks/look.js:228]) rather than a real grand's ~4–5 mm repetition-lever drop distance.
4. **Floating UI bars cover the damper row in all three pictures, and whole pedals/preparations violate the blue rule** — [pictures/piano-action-phone.jpg], [pictures/piano-action-desk.jpg], [pictures/piano-action-near.jpg] ([looks/look.js:211-214], [looks/look.js:246]). On phone, `[< Prepared Piano]` and `[+] [-] [ ] [<-]` sit directly over the dampers (almost hiding the lifted damper); all three pedals and seven of the eight preparation objects are painted solid blue instead of brass/steel/felt with blue grips.

---


