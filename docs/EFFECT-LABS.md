# Nine effect labs for STELLATE 88

Build plan · 27 December 2026 · [For the owner](EFFECT-LABS-SHORT.md) · [Face data](EFFECT-LABS-FACES.json) · [Filter and effect census](EFFECT-LABS-CENSUS.md)

Start with a bass that disappears on a small speaker. In Fuzzlab choose **Keep the bottom**. Put a valve on the upper band, move the dividing line and dig into the strings. Can you follow the notes at low volume? Does the kick still have room? Check in mono and compare at equal loudness with the drums playing. That is the first listening test.

## The seven shipping labs

Fuzzlab, Filterlab, Limitlab, [Freqlab](../ui/docs/freqlab.md), [Delaylab](../ui/docs/delaylab.md), [Verblab](../ui/docs/verblab.md) and [Modlab](../ui/docs/modlab.md) use the [same SPL frame](../ui/spl/libraries/labs/frame.spl). The rest of this document describes the target for all nine. All seven share the editor, clocks, matrix, audition, preset bank and song storage. Their parts have permanent letters. Moving a section changes its order, moving a tap changes its time, and the wires stay with the letter.

### Which sound moves where

| Existing sound | Place in the seven labs | What stays available |
|---|---|---|
| Surgical EQ | Freqlab uses the original bell, shelves, cuts at 12, 24 and 48 dB/octave, notch, tilt, channel selection and dynamics. A local detector hears the input to its section. | Existing song reader and native face. Converted songs retain the external key. |
| Line Enhancer, Smoother | Predict and Smooth use the SPL programs. Each can appear once. | Editable source and teaching examples. |
| Isolator, Mid Side, Steep Band | Three handles, Clear side bass and Thin window. The matched Isolator costs three places. The steep cuts cover the job with a different response from an elliptic filter. | Original patches, voice filters, console EQ and its automation. Ringing sweeps belong in Filterlab. |
| Echo, Ping-Pong, Tape Echo | Delaylab's Echo, Pingpong and Reel heads keep the original repeat processors, divisions, spread or motion and free times. | Readers for saved inserts and the compact send format. |
| Ping-Pong II, Mail Echo, Cloud, FIR Echo, long BBD | Ball, Mail, Cloud, Chip and Buckets use those processors. | Custom FIR coefficients stay with the old reader. Short BBD chorus and flange still have their own uses. |
| SPL Echo, machine echo, tape patch, ping-pong and float delay | Start with Shared quarter, One answer, Tape sway, Across the room or Open fifth. | The lessons and editable circuits keep their own timing and feedback. |
| Room, Plate, Hall, Gated, Shimmer, Reverse, Spring, Shoebox, Hall 16, Tank | Verblab offers each space. Original retains the four old settings. | Existing readers, scripts and compact sends. |
| Ensemble, Space chorus, Doubler, Flanger, Phaser, Tremolo, Autopan, Rotary, Ring Mod, Freq Shift and Wider | Modlab keeps their processors under Path. Parts has eight ordered places with separate bands, channels and blends. | Saved readers, compact sends, editable circuits and voice filters. Short BBD modes retain their own noise. |
| Convolver, FDN 4, Diffuser, Spectral Blur and Freeze | Impulse takes a factory response or a song recording. Four lines, Diffuser, Blur and Freeze cover the other jobs. | The convolver and editable circuits remain. The lab holds overlapping stereo samples. |

The [listening table](EFFECT-LABS-MOVES.md) compares starting sounds. Factory song conversion uses the settings of each insert. Of 540 genre seeds, 385 use a folded delay. Expansion happens after the arranger chooses the mix. No seed gained a DSP bypass. Stereo subtraction over the opening four seconds of each of 28 converted songs at 48 kHz gave a worst RMS difference of −136.1 dBFS. Some openings are silent. The [Stage 7 report](../build/LABS-STAGE7.md) gives separate tests with sounding inputs.

Delaylab's ordinary taps have a six-second ceiling. A change of time crossfades readers over 24 ms or slews one reader in Tape mode. Reverse uses two overlapping 16 ms windows. Only the selected tap feeds back. Its level, the outgoing and incoming send weights, interpolation and the four colour stages all preserve the 0.95 upper bound per trip around the loop. An original head replaces the tap bank and has its own controls and history.

Verblab converts 51 inserts in 33 songs and the reverbs of 540 genre seeds after arrangement. Worst stereo subtraction over four seconds at 48 kHz was −120.3 dBFS RMS on the song openings and −125.1 on the 46 distinct genre settings with sounding input. See [Stage 8](../build/LABS-STAGE8.md).

## What the owner decided

**A lab's waves stay in that lab.** They move that lab's own settings and nothing else. To move something elsewhere, or the same thing in two places, use the track's LFOs, which reach into every lab. No wave is dragged out, shared or copied.

**An edit that costs too much is refused.** The last sound keeps playing, the reason is given in a line, with an offer to print the current sound or try a lighter preset. There is no unheard draft.

## What you can put together

Every lab has a matrix and parts you can add, remove and reorder. The picture shows their musical order. **+** adds after the selection. Drag or use Earlier and Later. Offer only useful places and explain a fixed endpoint. Move carries the ID, automation and wires. Copy gives fresh IDs and remaps internal references. Before removal, show dependent lanes and offer to print. Mute keeps the place. Solo is a temporary audition. It stays on while you move a band boundary.

| Lab | Parts | Where they can go and what to try |
|---|---|---|
| **Fuzzlab** | Bend, Filter, Speaker, Wear, Punch, Under, Glue, Return | Up to four stages total. Chain them, pair two in parallel, or assign them to the whole sound or one of up to four bands. One optional tuned Return can surround a marked stretch. Swap Punch and Bend on drums |
| **Filterlab** | Any two from the [24 below](#the-filter-picker) | Add, exchange or remove A and B. Run in series, in parallel, on opposite sides of one split or on separate channels. Sweep a vowel into a ladder |
| **Limitlab** | Gate, Compress, Punch, De-ess, Duck, Pump, Swell, Ceiling | One or three bands. Order detectors and gain stages within each band, then optionally close with one linked Ceiling. Duck just the bass range from a kick |
| **Freqlab** | Bell, Shelf, Cut, Notch, Tilt, Isolator, Predict, Smooth | Order up to eight sections on one spectrum. A three-gain Isolator uses three places. Move a keyed dip ahead of a second detector. No outer split |
| **Delaylab** | Tap, Filter, Tape, Bucket, Bounce, Shuffle, Diffuser, Duck | Arrange up to 16 taps on one ruler, choose the tap that feeds back, order colour parts on the repeats and duck the result. Leave a gap for the last word |
| **Verblab** | Early, Diffuser, Room, Plate, Spring, Impulse, Filter, Pitch, Gate, Freeze, Blur, Duck | Order reflections and diffusion into one space, then order tail treatments. Try Freeze before Blur. Hall has its own setting. A recorded room uses Impulse |
| **Modlab** | Chorus, Double, Flange, Phase, Tremolo, Pan, Rotor, Ring, Shift, Width, Orbit, Filter | Order movement parts on one path. Put Tremolo before Rotor, then after. Limit movement to the sides above a corner with the Width part |
| **Pitchlab** | Tune, Harmony, Shift, Formant, String, Vocoder, Shuffle, Morph, Whisper | Analyse pitch once. Order pitch and speech treatments, add and reorder harmony voices or tuned strings, choose the carrier. Tune before harmonising or bend the combined result |
| **Beatlab** | Slice, Repeat, Gate, Reverse, Grain, Pitch, Crush, Filter, Level, Pan, Echo throw, Room throw | Arrange up to 32 slices from one capture. Order treatments and throws on the play row. Put the echo before the gate to hear a tail across the gap |

Freqlab, Delaylab, Verblab, Modlab, Pitchlab and Beatlab have a fixed signal path around their own collections. A bank can have many editable items. Its own feedback, detector or decay belongs to that sound. Only Fuzzlab offers a patchable return. For arbitrary wiring use Design or a rack.

Search by job. **De-ess** opens Limitlab on Sibilance. **Spring** opens Verblab on Dub spring. Keep mixer gain, pan, utility EQ, sends, placement and final safety in the mixer. Keep Weather, Aquarium, Moth, Post Office and Advance Notice in Experiments. Keep open SPL and the empty slot. Retire the idle hardware stub and print the generated crowd where used. The [inventory](EFFECT-LABS-CENSUS.md#what-runs-today) assigns every existing path, including lessons and editable ports.

## One face

Follow [the built-in standard](PLUGIN-STANDARD.md) and [the grid](GRID.md). The lab lives in the Devices dock, full width on a phone, and as a module in a rack. No window over the workstation. Remember strip or face. A closed strip shows the name, On, first setting and one honest meter. Open returns to that instance.

1. **Head** · Name, preset menu with Save, Compare, Listen, On and More. On a phone give the name and On a line, then Preset, Compare, Listen and More a line.
2. **Picture** · The biggest thing on the face. Pick **any item** by touching its mark or choosing its name from the same ordered list. Outline the selection and show its name at once. A drag selects and moves that handle. For crowded points open the list below. Selection alone changes no sound or history.
3. **Settings** · Four permanent sliders and Mix. One detail strip directly under the picture names the selection and opens its fields, at most six per page, with the relevant actions. Handles and strip edit the same values. No selection, preset, order or mode can reassign the five front addresses. An unused control says what it needs.

On a desk use six-line dock blocks. Give the head one row, the picture four and its selection strip one, with the settings block next in reading order. More opens blocks alongside. Keep the arrangement in view. On a 390 px phone use four picture rows, the strip and three paired rows of sliders, Mix sharing the last with a detail action. Scroll the settings below the pinned picture. Page long groups there, including the matrix, chooser and text entry. Reflow at 200% and with the keyboard up. Keep the picture visible and unobscured throughout. Rack hardware keeps its knobs, cables and Open action. Open uses the same face in place.

Use `fx-face.js`, `plain.js` ranges, one-line shapes and the existing hold, plot and number controls. Touch targets are at least 45 px. Show the value above the finger. Provide named keyboard controls for both axes, typing, fine steps, reset and a list alternative to dragging. Escape or interruption rolls back. One completed gesture makes one Undo. Keep the usual family colours and label axes with units. Time and frequency go right, more goes up, grey is the input.

Label each layer **Live** for fresh engine data, **Test** for an engine render of these settings or **Settings** for a checked drawing. Draw only visible faces, at most 30 times a second. Release taps on close, refusal, stale data or hiding. Respect reduced motion. Show **Clipping**, **No trigger signal**, late rack paths or a refused sound when relevant. Put cost and memory in More. No permanent footer.

### What stays under the hand

[The drawing data](EFFECT-LABS-FACES.json) gives six starting names per lab and the first preset's controls and selected item. Values are in physical units. `at` is rail travel, with logarithmic frequency, time, grid, rate, Q and ratio on positive front ranges. Coordinates start at the top left. The D4 in Pitchlab is a drawing example of a detected note, with no saved note correction. These pictures guide the drawings. Label actual measurements separately. The first sound is the track start. The second is a mix choice. Trims start at 0 dB, no external key. Return slots start locked at 100% wet.

| Lab | Four fixed controls before Mix | First sound and direct edit |
|---|---|---|
| Fuzzlab | Drive, Tone, Bite, Touch | **Warm the take** · Tape, +6 dB, flat, +8%, +12%, 65% Mix. Change a stage on its transfer curve and inspect harmonics on a test note |
| Filterlab | Cutoff, Resonance, Drive, Follow | **Open sweep** · Low at 1.8 kHz and 35%, High at 45 Hz and 10%, in series. Move both from one reference. Drag either point to set its own pitch and resonance offsets |
| Limitlab | Threshold, Ratio, Attack, Release | **Level a line** · −18 dB, 2 to 1, 18/140 ms, 75% Mix. Set the dynamics reference, with local offsets. Drag a threshold on the history or the knee on its curve. Ceiling lives in its own strip |
| Freqlab | Shift, Amount, Width, Range | **Clear mud** · −3.5 dB at 280 Hz, Q 0.85. Shift all frequencies in semitones, scale signed gains, bandwidths and dynamic excursions independently. Drag one point for Hz and gain, shoulders for Q |
| Delaylab | Time, Feedback, Tone, Duck | **One answer** · dotted eighth, 24%, 5 kHz, 20% duck, 14% Mix. Time scales the pattern. Move a tap in time and level, pan and pitch below |
| Verblab | Decay, Size, Pre-delay, Tone | **Small room** · 0.55 s, 35%, 12 ms, 7 kHz, 12% Mix. Set the shared tail, geometry, wait and damping. Drag separate high and low decay ends |
| Modlab | Rate, Depth, Width, Phase | **Side chorus** · 0.35 Hz, 30% of 5 ms, 65% spread, 180° stereo offset, 25% Mix. Set the common cycle and reach. Drag a copy or a notch to set local travel |
| Pitchlab | Pitch, Strength, Speed, Formant | **Gentle tune** · no shift, 55% correction in 160 ms, natural formants. Edit an exception on the piano lines. Keep Selected note, Tune this note and Restore this note together. Warn before replacing edits by detecting again |
| Beatlab | Grid, Length, Chance, Fade | **Last sixteenth** · sixteenth grid and length, 100%, 4 ms, 60% Mix. Repeat once every two bars. Move seams on the waveform. Keep Repeat now playable by finger, key or pad. Preserve seven independent 16-step lanes with ties, glides and seeded chance |

Cutoff is a common Hz reference, Resonance a common base, Drive a shared push and Follow a signed envelope sweep. The second filter starts at 1/40 of the reference and −25 percentage points. Give key tracking its own field. Freqlab sections can each hear a local band or Hears, with independent channel, threshold, range and timing. Modlab Shift uses Hz. Pitchlab Shift uses intervals. A group or master never assumes it is hearing one singer.

## The sound path

Write this order once in `path.spl`. Skip absent operations. A local stage has its own Level and Blend. Even is one correction for the whole wet path.

**Dry fork → Input → pre-tilt → parts before split → split → band parts → sum → undo tilt → parts after sum → Even → Output → Safe clip or Ceiling → Mix → monitor taps.**

- **Dry and wet.** D is the bit-exact input delayed by the reported integer latency. W is the processed output itself. At Mix zero or settled bypass return D directly. At full Mix return W alone, even when W is silence. Between them use `(1−m)A + mW`, where A is the aligned dry through the matching all-pass cascade for any active crossover. Without a split or converter A is D. Warm both paths. Ramp entry and exit over 10 ms, joining D and the matched path as a transition at the endpoint. Check that transition for dips. Keep exact endpoints after settling. Never inject a difference signal into W.
- **Splits.** Default to fourth-order Linkwitz–Riley (LR4), 24 dB/octave. Split successive high remainders. Pass each earlier low through the all-pass of each later boundary. Sum the processed bands directly. Empty bands pass through. Use the same coefficient trajectory on matching sections. For moving cuts compare with an identical unsounded split tree if a reduced all-pass diverges. Test static magnitude and moving null separately. Start with 180 Hz, 150 Hz / 3 kHz or 120 Hz / 900 Hz / 4.8 kHz. Enforce a third of an octave between boundaries. A split chooses what enters a bend. New harmonics may cross it.
- **Channels.** Stereo, Left, Right, Mid or Side. Encode half-sum and half-difference, decode sum and difference. Delay the untouched partner equally and match crossover phase. Mid stays unity in mono, Side goes silent. Parallel Balance uses complementary linear weights with equal centre. Align time before every blend. Mark deliberate phase colour from filters and cabinets. Offer mono and band solo.
- **Levels.** Input ±24 dB and Output ±18 dB affect wet only. Even estimates static gain from weighted signed samples through the actual curve, drive, bias and active cuts. Use measured calibration for memory and noise. Store the correction, cap at ±12 dB and glide changes over 30 ms. Judge within 1 LU on intended material at **one nominal input of −20 LUFS integrated**. Hear soft and hard passages for dynamics without requiring equal gain. Exclude intentional cuts, gates, reduction and tails. Fuzzlab Safe clip bends wet peaks to 0 dBFS, on for tracks and drums, off for mix polish. Only Limitlab can promise a true-peak ceiling, at full wet with linked look-ahead and no later boost. Otherwise label it Wet ceiling.
- **Returns.** A wet-only send supplies the intended effect alone. Omit untouched bands and direct taps. Enforce full Mix there. On removal, bypass or a one-plan swap, fade this return to **silence**, never dry. Preserve send level, pre/post point, feed order and Hears. Ordinary inserts on a bus still have ordinary Mix.
- **Listen** plays `D − output` after Mix. Adding it back must reconstruct D on both channels. A crossover rotates phase, so Listen can contain a clean fundamental. Use band solo to check isolation. **Compare** starts B as a copy including On, Mix and Hears. Align identical takes by delay with the same clock, pre-roll, seed and tail. Use `reference-math.js` to turn only the louder down. Show both corrections. Invalidate on edits, silence or failed capture. Crossfade on one clock. Keep this one writes one edit. Audition, drafts and matching trims stay out of song, recording and export.

### Fuzzlab in detail

**Keep the bottom** puts a Valve and a 5.6 kHz low pass on band 1 above 140 Hz. Band 0 passes. Start at +4 dB Drive, Valve Amount +12 dB, 65% stage Blend, flat Tone, zero Bite and Touch, 75% Mix. Leave Even and Safe clip off for this isolation test. At 50 Hz the high branch is about −36 dB before drive and −20 dB after it. Measure the low note against the phase-matched reference and hear it with the kick. Raise the boundary for a cleaner low note. Switch to **Kit together** for Valve → Punch → Glue.

Drive adds −12 to +36 dB by each Bend's stored weight. Default to 100% on the first and 0% on later bends, editable and retained on reorder. Add local Amount and clamp total drive to −12…48 dB. Bite adds `0.45 × b × |b|` to local Lean, b in −1…1. Touch adds up to ±12 dB via the input follower. Store participation for both per bend, starting with the first. Tone tilts ±9 dB about 1 kHz with 80% undo by default. Clean paths have no hidden Bend. Show weights, effective values and the Touch route.

Keep [Furnace](FURNACE.md) joins as editable placements. One, row, parallel, band and channel jobs use those placements directly. Round feeds back, Late gives an added delayed answer. Preserve the original order choices, muted stages, pre/post filter, external ear and tuned return. Rebuild Mortar with Bend, Punch, Under and Glue, preserving its top treatment and detector before the added note.

| Part | Sounds and implementation |
|---|---|
| Bend | Soft, Tape with emphasis, magnetic Oxide, unequal Valve, Diode and reactive Circuit, Hard, Fold, Poly, Half and Full, Steps, Glass, Fractal and seeded Noise. Keep the gated memory of Starve, coupled pair of Twin and sag of Amp as bounded circuits. Air and Growl expose their filtering and parallel colour |
| Filter, Speaker, Wear | Use the same filter strip before or after a bend. Speaker uses a band limit, cabinet or short impulse. Wear adds rate hold, warp, ticks, dropout or braking at base rate. Let noise and movement turn fully off |
| Punch, Under, Glue | Share attack and sustain detection and linked compression with Limitlab. Share Under's excited low note with Pitchlab. Keep detector position explicit |
| Return | One delayed writer with polarity, cuts, gate, hold and level protection. Mark the take and re-entry on the picture. It occupies the loop position independently of the four processing stages |

For a memoryless bend integrate between samples using the difference quotient of its antiderivative. Use the midpoint near equality. Remove the identical bias-only response and initialise the 5 Hz DC servo at rest. Require finite bounded tables and consistent integrals. Fuse adjacent bends in one symmetric linear-phase half-band FIR trip. Start trials at 4× through 50 kHz and 2× above. Account for each averaging half-step, match converters and delays on blended branches, pad to an integer base-sample report and verify the impulse. A dry reference used for blending never bypasses a fully wet bend. Keep transport and history at their declared rates.

**Return gain.** Use the largest secant gain about rest, `sup |(f(b+x)−f(b))/x|` over all nonzero reachable inputs, bias and settings. Include discontinuities and breakpoints. Bound the entire round trip, multiplying series bounds, adding absolute weighted parallel bounds and including filters, interpolation, tilt and gain. Use conservative induced bounds for memory and moving filters. A sampled estimate alone cannot certify an unknown circuit. Exclude unbounded parts and independent noise from the loop. Divide normal feedback (0–95%) by at least unity and the combined bound with 1% margin. Clamp stored samples to ±2, hold the return below −12 dBFS. Above unity needs explicit Hold and a release action. Keep Hold out of starts and masters.

Tune from 1–1,000 ms, grid, named or played note. Compensate transport, inversion and filter phase with a fractional read. Reject a period too short to be causal. Use a bounded inner sample loop for short returns, avoiding repeated dispatch of the entire graph. Test pitch, decay and release under modulation.

### Fuzzlab listening sheet

Keep these twenty editable sounds. The first six in the drawing file lead the menu. Use the rest to check that a player can still make the old sounds with four stages. A curve name here means one Bend.

| Sound | Path or test | Listen for |
|---|---|---|
| **Warm the take** · voice, factory | Tape | Vowels come forward without spitty esses |
| **Keep the bottom** · bass | Above 140 Hz, Valve then Low | Note still reads on a small speaker |
| **Kit together** · drum bus | Valve → Punch → Glue | Snare still leads |
| **Mix polish** · master | Tape, +2 dB Drive, +0.5 dB Tone fully undone, 25% Mix | Cymbals keep their length |
| Kick on a phone | Growl then Soft below split | Low hit gains an audible overtone |
| Snare wire | Middle Diode then Low | Crack without hat fizz |
| Room microphones | Tape beside Hard, then Glue | Body between hits |
| Low drum note | Tape → Punch → Under → Glue | A hit excites the note, silence ends it |
| Pick through the mix | Soft beside Diode above split, Follow to Balance | Rasp on the pick alone |
| Bass in parallel | Tape beside Fold in middle, Low on top | Stable low note under motion |
| Gentle consonants | Middle Valve, high-band Follow | Back away on an S |
| Air above a choir | Air then High added above split | Breath without extra chest |
| Three guitars | Twin into closed cabinet | A scoop for the singer |
| Open combo | Amp into open cabinet | Harder picking leans into the supply |
| Broken speaker | High → Starve → Speaker → Comb | Torn edge that stops between phrases |
| Keys on old tape | Oxide with wear and wow | Chords soften after the strike |
| Glass bell | Fold → Glass → Low above split | New partials fade with the bell |
| Dusty percussion | Clean, Tape, Steps, Soft from low to high | Grain in the middle, intact hats |
| Answer the pluck | Soft into tuned Return at 72% | A short answer in tune |
| Wider backing mix | Tape on upper Side with inverse tilt | Width changes, mono centre holds |

## The filter picker

**Freqlab** asks how much of a frequency range to change. **Filterlab** asks how a note opens and rings. Here are its 24 playable choices. The numbers refer to the [measured register](EFFECT-LABS-CENSUS.md#what-the-circuits-did). Variants keep their own calibration and price.

| What you hear | Choices | Detail |
|---|---|---|
| Clear cuts | Low, High, Band, Notch, Slope | 1, 4, 3, 5 and 23. Keep the gentle single pole (7) under Slope |
| Moving peaks | Double, Morph | 17/20 and 16. Keep the brighter clipped and limited state-variable variants 18/48 |
| Warm and round | Ladder, Acid, Diode, Poles, Transistor, OTA | 2/12, 6, 13, 15, 47 and 14. Keep 8/9 as exact taps of 15, plus chip, loaded and feedback variants |
| Rough edges | Scream, Clip, Pair, Chip, Logic, Fold ladder | 40, 19, 49/50, 35/36, 51/54 and 30. Keep ringing ladder 31 as a feedback variant, coupled and frequency-driven sweeps 32/33 as variants with their own bounds |
| Talking and plucked | Vowel, Throat, Fixed bank, Pluck | 24/25, fixed spectral banks and low-pass gate 21. Preserve the distinct three-peak formant table |
| Pitched teeth | Comb | 26 and 27. Signed modes have different delay laws |

Send bell, tilt and steep monotonic, ripple and elliptic cuts (10, 11, 37–39) to Freqlab. Phase and flange (22, 28) go to Modlab, chord resonances (29) to Pitchlab, crushed states (34) to Fuzzlab Steps. Preserve these sounds in voice patches. Fixed detector, loss and analysis filters stay with their jobs.

**One kernel, three wrappers.** One inline sample kernel per actual solver, with one descriptor register for state, variants, scaling, cost, latency and plots. Generate the voice list, SPL ports and picker from it. Wrap it for horizontal voice vectors with per-note state, one-sample rack nodes with CV, and stereo lab blocks in microcode. Share the mathematics. Preserve the surrounding drive, rate, loading, note lifetime and jacks. Test matched physical settings across all three. Translate cutoff through Hz. Convert rack `fx:MULTIMODE` to Filterlab in `fx:lab`.

## Time and space

Reuse the ruler, bounded reader and tests from the [stopped tap draft](../build/review/multitap-so-far.patch). One writer, up to 16 readers, stable IDs even when they cross. Mirror, Thin and Fill edit the pattern. Keep straight, dotted, triplet, swing and free positions over one beat to four bars. Crossfade normal moves over 24 ms, with tape glide as a choice. Shifted and reversed windows overlap by 8 ms. Mark window starts honestly. A muted tap sends nothing. Take feedback after level and filter, before pan. Bound the sum of absolute sends during swaps, including interpolation and the draft's 1.296 upward filter bound. Test sixteen moving heads with duck and diffusion. Musical delay and room pre-delay do not count as processing latency.

Share tap reads with early reflections, dispersion with springs, impulse playback with Speaker, pitch reads with shimmer, and the held spectrum with Blur. Track remaining audible history even through silent gaps. Release or print a frozen tail explicitly.

## One matrix

Put **Track** and the selected **Lab** side by side as groups in the workstation's existing LFO bar. On a phone switch groups there. The matrix in More lists source, destination, signed amount, Via and Remove. Drag a wave to a slider or handle axis, or choose Move this by touch or keyboard. A repeat drop edits the existing row. Mark the base, reach and current value on both control and picture. Press a source name to see all its wires. Nothing draws a second bar.

Each instance has four LFOs, two envelopes, one linked follower and 32 routes. Use the instrument's 14 shapes, rate law, divisions, points, seeded random, glide, polarity, depth, wait and fade. Start with unconnected sines. Gate envelopes from notes, clock or key onset. Follow hears the input **before any return** or the chosen Hears signal. Start with 80 Hz–12 kHz, maximum absolute channel, 8/120 ms rise/fall, −36…−12 dBFS mapped smoothly to 0…1. Do not sense the loop output. Reject a key path that closes a detector feedback loop.

Read track or pad waves, song wave, velocity, key, gate, pressure, wheel, envelopes, macros, automation and rack CV. A bus or master needs an explicit owner for track sources. Missing owners, including a missing Via, silence that route and show Missing. Use the engine's real clocks and source use masks in `Synth.cpp`. Extend `Dests.cpp`, lanes, the bridge, the bar and the command graph together. The destination owns each row once. Key by owner, instance, part and field IDs. Keep the track's own 32 routes separate.

**Only continuous settings** take modulation. Include phase, depth, Mix, local offsets, timed sweeps, slice settings, continuous Shape and any signed route amount. No LFO on algorithm, routing, channel, clock mode, grid choice or other discrete menus. Show unavailability and why. Morph only between endpoints whose DSP supports continuous motion. Expose a knob, a lane, keyboard access and a host address from the same definition. Declare any publication exception and reason.

Pattern base, then song automation, then hand until release with a 30 ms glide back. Evaluate sources, macros, clocks, Via and amounts in dependency order. Refuse cycles before wiring. Add `source × via × amount/100 × span` to the base, then clamp once. Omitted Via is 1. Map bipolar Via through `(v+1)/2`. Frequency uses octaves. Route amounts run ±100 percentage points with span **100**, so a depth of 35 adds up to 35 points. Preserve the written base.

### Four ways to keep time

Let T count turns without wrapping and p be local phase in turns. Keep reset and wrap events separate from value changes. Phase offset never fires an edge.

| Mode | Phase and events | Rate modulation |
|---|---|---|
| Free | At fixed Hz use `frac(songSample × Hz / sampleRate + p)` from bar one, or beat position for a division. Stopped audition has a disposable clock. Play and export use song time | Yes |
| Follow | `frac(T + p)` using the external turns with the local shape | No |
| Multiply | `frac(T × a/b + p)`, fixed integers 1…16. Keep the whole turns even across divisions | No |
| Restart | Reset on an actual incoming wrap or restart at the event sample. Restart wait and fade. Run locally between edges | Yes |

Keep an unwrapped clock **per owner and wave**. For a voice source use the newest held note, then the newest sounding, ties by event order. On handover advance by `max(0, ΔT_active)` measured within that voice, never by subtracting phases across voices or adding a whole turn. Crossfade values over 5 ms. Falling back to an older note emits no reset. At 3/2 even a one-turn error would reverse the sweep. Only an actual retrigger resets the linked origin. When no note sounds, free waves continue and triggered ones finish their cycle and rest.

**Seek** derives analytic clocks from song time and replays recorded edges and handovers. Variable-rate Free and Restart integrate the rate actually heard. Restore a valid checkpoint with turn counts, seeds, gates, follower, clock links and dependent audio state, then pre-roll to the target. Without one replay from the origin or last sufficient reset off the audio thread. Invalidate affected checkpoints on edits. Never reconstruct a modulated clock from its last Hz. Unrecorded live input cannot be recovered. Preserve compatible counters and random state on preset swaps. Require seek and straight playback to agree for recorded inputs, including a chord release.

A frozen track still runs every wave with a reader, including its clock dependencies, independently of sounding voices. Where notes or pre-freeze audio drive it, store the time-stamped values, turns and events alongside the print and invalidate them together. A frozen producer cannot silently become a zero source.

Proposed scoped commands use zero-based indices. The second track wave clocks the first lab wave. A third track wave varies the sweep amount.

```spl
lfo.link lab="sweep" wave=0 source="track.l1" mode="Multiply" ratio=[3, 2]
mod.wire lab="sweep" id="rise" src="lab.l0" dst="a.cutoff" amt=20
mod.wire lab="sweep" id="push" src="track.l2" dst="route.rise.amt" amt=35
mod.wire lab="sweep" id="turn" src="track.l0" dst="lab.l0.phase" amt=10
```

Run normal moves every 16 song samples with ramps and exact event offsets. Price fast dependencies through to the destination at base sample rate. Interpolate into oversampled steps inside a supported kernel. Price interpolation, coefficient updates and explicit audio FM separately. Today's `Micro.cpp` refuses ramp, clock, key, ordinary line, vector, frame and native operations inside rate regions. Prepare streams outside. Never quietly slow a route to make it fit.

## SPL you can open

Build `ui/spl/libraries/labs/` from the first two sounds. Use ordinary `effect`, `use`, `def` and `dsp`. No parser words. `frame.spl` assembles the head, front IDs, picture and selection contract. `path.spl` owns the signal order. `movement.spl` owns sources and links. `parts.spl` and `filters.spl` supply reusable kernels and descriptors. `presets.spl` expands and validates snapshots. The host owns painting, input and transport. Each lab supplies its own domain picture, gestures, parts, calibration and recipes. Share axes, hit tests, spectrum, timeline, levels, strips, timing and storage.

Use one ordinary named function, `layout()`, by library convention. The proposed builder evaluates it once in a bounded, pure data pass over parsed definitions before numerical lowering. Today's `spl-effect.js` accepts local DSP and imports but evaluates **numbers only** in the signal path. Its inline `preset` reads flat knob and row values. Do not put a graph literal there. Keep maps in the build pass. Match declared part IDs to calls in order, verify ports, units, state, timing and source lines, then specialise the calls for the edited order. Reject mismatches. Editing the list rewrites the corresponding calls and retains local bodies. Run both verifiers and derive costs from emitted instructions. No app commands, text evaluation or general SPL in the callback.

### A tenth file

This small extract of `labs/frame.spl` and the entire trial effect fit the existing effect reader. Lantern is a test fixture outside the nine. Its curve is local SPL. The shared function takes a matched dry signal and a finished wet signal.

```spl
export dsp blend(dry, wet, amount)
  return dry * (1 - amount) + wet * amount
end

export def make(front, order, parts)
  return {front: front, order: order, parts: parts}
end
```

```spl
effect Lantern
  about "Round the peak and let a little of the sharp edge back in."
  knob PUSH = 25
  knob BIAS = 50
  knob EDGE = 10
  knob LEVEL = 50
  knob MIX = 60
  faceplate "Lantern"
  family drive
  control PUSH "Push" linear 1 5 "x" "Drive the curve."
  control BIAS "Bias" linear -0.5 0.5 "" "Lean into one half."
  control EDGE "Edge" linear 0 100 "%" "Keep more of the straight line."
  control LEVEL "Level" linear 0 2 "x" "Trim the result."
  control MIX "Mix" linear 0 100 "%" "Blend with the input."
  main PUSH
  picture transfer
  handle PUSH across
  handle BIAS up
  preset "Flicker" {PUSH: 25, BIAS: 50, EDGE: 10, LEVEL: 50, MIX: 60}

  use "labs/frame" as L
  def layout()
    return L.make(["PUSH", "BIAS", "EDGE", "LEVEL"], ["lamp"],
                  {lamp: {body: "glow", band: 0, controls: ["PUSH", "BIAS", "EDGE"],
                          channels: 2, delay: 0, tail: 0, plot: "transfer"}})
  end
  dsp glow(x, boost, lean, edge)
    let hot = saturate(x * boost + lean) - saturate(lean)
    return hot * (1 - edge) + x * edge
  end
  for x in stereo
    let warm = glow(x, scaled(PUSH), scaled(BIAS), EDGE)
    x = L.blend(x, warm * scaled(LEVEL), MIX)
  end
end
```

Here `glow` takes one signal and three controls per channel. The wrapper applies Level and Mix. The verifier gives **41 instructions, 86 cycles** for this numeric example with the shown library supplied in memory. The new build pass must also read the descriptor, bind its plot, expose the part and confirm zero tail and delay. That pass and the library are proposed work.

Use one override form, `parts: {id: {field: value}}`. Resolve IDs against declared parts, merge fields by key and replace ordered lists in full. Unknown IDs, fields, units or destinations fail with the source line. All indices start at 0, including bands, taps, waves and slices. Here are data expressions for three independent presets, each starting from its own lab defaults with those IDs declared. Store preset names outside the override.

```spl
let bass = {cuts: [140], order: ["edge", "top"], mix: 75,
            front: [4, 0, 0, 0], even: false, safe: false,
            parts: {edge: {band: 1, curve: "Valve", amount: 12, blend: 65},
                    top: {band: 1, kind: "Low", cutoff: 5600}}}
let talking = {order: ["a", "b"], parts: {a: {kind: "Vowel"}, b: {kind: "Acid"}},
               routes: [{id: "say", src: "lab.l0", dst: "a.shape", amt: 35}]}
let plate = {front: [1.6, 60, 32, 6000], mix: 100,
             parts: {tail: {kind: "Plate"}}}
```

Start with SPL for each new part. Promote only the measured bottleneck or an operation SPL cannot express to a shared bounded engine primitive. Record the reason, costs, state, latency and tests in its SPL file. Extend instruction metadata, both verifiers, interpreter, rest tests and reference renders together. Existing voice solvers and impulse readers remain shared. No opaque whole-lab native call.

## Keeping a sound

The preset menu brings **Factory** and **Mine** into one search. The factory is read-only. Use bank and ID in scripts. Give each lab job-named starts for tracks and mixes, with the six in the face data first. Map the 138 insert, 34 send and 109 inline preset entries to named recipes, teaching examples or explicit retirements in the conversion manifest. Keep different sounding paths distinct. Do the same for all 11 chains.

Lock **Mix** and **Hears** while browsing, including the pad and key filter. Allow independent unlocking for recall except the wet-only lock. Preview, Previous and Next use the same locks. Back cancels. **Use** recalls in one song Undo. Save as, replace, rename, delete, import and star affect only the library and stay off song Undo. Confirm replacement or deletion and keep a recoverable previous copy. The song retains its own sound. Show Changed against the saved values, ignoring meters, selection and playback state. A rename preserves identity. A missing origin says Detached.

| Only two save actions | What travels |
|---|---|
| **Head** | Entire expanded lab, order, placement, channels, trims, Mix, On, Even, Hears policy, local sources, links, incoming routes, seed, settings, rows, custom DSP and referenced assets. Leave rolling audio, monitoring, song lanes and outgoing routes owned elsewhere in the song |
| **Part** | One selected component with its effective static settings, placement hint, and incoming modulation dependencies including depth and Via. Bake in the front contributions. Preserve Touch as a follower mapping with its actual depth. Carry required tone emphasis and undo as local settings. Exclude other stages, whole-lab Mix and output protection |

For example, saving the bass Valve stores **16 dB**, including its 4 dB share of Drive. On recall neutralise the receiving macro's static contribution with a new anchor, so the same 4 dB is never added twice. Preserve future motion relative to that anchor. Preview any change of band, signal context or unavailable shared processing. Offer an explicit mapping if all four waves are busy. Never steal a wave.

**Mine** keeps same-track links as relative references. Resolve other devices on that track by stable role and ID or mark Missing. Leave out cross-track sources, keys, dependent Via and amount wires. Restore a detached clock to Free. Show omissions before saving, without disconnecting the song. A copy inside the song may retain actual owners. Rebase child IDs and dependencies on duplication. Keep the same IDs on moves.

One versioned UTF-8 `.spl` format. Store files in `~/Music/Stellate/Presets/<Lab>/` on desktop and in plug-ins, and the identical text in IndexedDB on the web. Export either way. Include checked, labelled audio chunks in files. Use file export for large assets. Validate bounded data, versions, DSP, assets and price before atomic replacement. On quota or file failure keep the previous item. The song stores expanded values, schema and DSP versions, seed and any custom source with its dependencies. Store each recording once by content hash. Supply pure schema migrations for future lab versions. A library edit cannot rewrite an existing song.

## What fits

**A plain one-stage 1× lab must cost at most 210 verified cycles per stereo frame, including its active frame work.** Test a bell, undriven sweep, gate, compressor, de-esser, simple bend, single echo and pan. No split, look-ahead, loop, unused meter or unwired matrix tax. Eliminate unused work and fuse trims and Mix where possible. Preserve the dry endpoint and the ability to automate. This is a target for new builds. Some existing SPL programs already exceed 150.

These figures come from `S88Effect.from` and `S88Micro.verify` with a Mix knob added to each port in memory. For the simple probes keep the input and blend each channel with complementary weights. For compression share `(1 - MIX) + MIX * fromDb(change + mk)` between channels. These are verifier prices, before the final automation and host work.

| Port in `ui/spl/effects/` | Today | With Mix |
|---|---:|---:|
| filter/filter | 80 | 92 |
| dynamics/noise-gate | 68 | 80 |
| dynamics/compressor | 190 | 196 |
| dynamics/de-esser | 109 | 121 |
| drive/drive | 81 | 93 |
| delay/machine-echo | 140 | 152 |
| **Six inserts** | **668** | **734** |

A separate stereo blend took the compressor to 214. The gain version leaves 14 cycles. Check a complete vocal line with EQ, gate, compression, de-essing, saturation and delay, with the key, automation, recording and all six meters active. Require admission on a normal track and as serial light modules in a rack within the actual song budget. Price each expanded program. Keep the four-heavy limit scoped to rack units. Do not introduce a second four-insert limit.

### Capacity before sound design

- **Machine today.** `MicroProg.h`, `Micro.cpp` and `micro.js` give v4 a 64-frame chunk, 1,024 instructions, 1,536 cycles, 16 audio buffers including input/output, 256 scalar registers, 16 stereo biquads, 16 knobs, eight float lines totalling 25.6 seconds and four tables sharing 262,144 points. Keep 1,536 as the hard single-program gate. The song's effects pool defaults to 65,535 and can be lower. Neither number is a real-time guarantee.
- **Filters.** A direct four-band LR4 tree needs 12 low/high biquads and three compensation sections, **15 wet**, plus three for a separate matched dry cascade, **18 before tone or detection**. Eight 48 dB/octave cuts need 32 before detectors. Measure a fused split like `Furnace.cpp::Split` and prototype up to 64 stereo sections allocated by need. Check registers and CPU independently. Preserve the present voice path.
- **Addresses.** `insertCapacity` is 160 floats. Sawmill already uses 27 + 32 × 4 = 155. Give a lab a versioned side table, trialling 512 sound fields plus 160 movement fields (72 wave, 32 envelope, 8 follower, 32 depth, 16 spare). At capacity that is 672 floats or 2,688 bytes before ramps. Publish every continuous cell individually. Keep row structure, order, recordings and code as document data. Fetch bounded slots by ID into reusable registers. Update compiler, bridge, lanes, save, host and engine together. Test the last legal and first illegal address and route.
- **Modulation.** At the draft prices four waves, two envelopes, follower, 32 routes, four links and four outside sources cost `16+6+12+64+8+8 = 114` at control rate and `96+24+12+256+8+32 = 428` at 1×. Both are estimates before destination work. Thirty-two 64-float streams use 8 KiB at base rate. Account for the highest reachable rate of each dependency, conversions, coefficient work and buffers. Stop unconsumed generators. Price the worst enabled movement before accepting it.
- **Fast regions.** Today's stereo 4× conversion alone is 2 channels × 2 directions × 36 = 144 cycles. A previous shared-region saturator probe took 229 cycles for one bend, 469 for four and 790 for eight. Its simplified four-band eight-bend stress case took 1,128 cycles and 398 ns per frame on the survey machine, about 51 µs per 128 frames. Those probes lack LR4, the proposed FIR, bias means and real controls. Eight bends are a stress test outside the product. Discard the flat 200-cycle wrapper and the old 494-cycle promise. Measure the whole patch before admitting it.
- **Memory.** Stock line capacity is 4.6875 MiB at 48 kHz before guards. A two-second stereo float line is 768,000 bytes. Reserve by longest reachable tap including tempo, shift, splice and diffusion. A long stereo history needs a separately verified writer or a shorter explicit span. Budget by actual free bytes, largest allocation and high-water mark. `Reckon.cpp::programNeed` starts at the machine plus 80 KiB plus 2 KiB per instruction. Even 40 programs of 80 instructions imply 9.375 MiB before machines or histories. Drop the unproved 8 MiB blanket allowance. Include both plans, compensation, impulse decoding, histories and recording. Allocate off the callback. Never grow memory while rendering.

### Where the second reader was wrong

- **The fifth insert.** `UnitFx.cpp::fxSlots` rounds up by 30 and `UnitFx.h` calls eight slots heavy. So **210 is light, 211 heavy**. `Graph.cpp` and `NetKind.cpp::look` count rack units across operators and inserted racks. The insert scan skips everything except USER with a network. Ordinary inserts use the song pool in `dspLoad`, with buses and master counted first. Five ordinary heavy inserts can fit. The 72 nonempty rows also include eight that do not become labs.
- **Delay units.** The draft's `history` and `bytes` include 16 guard frames and four diffusers. Its 6,248,872 and 12,497,640 bytes are **5.96 and 11.92 MiB**, about 74.5% and 149% of 8 MiB. The line overflow is real.
- **Curve cost.** The 1,117 / 1,026 / 1,021 cycle charges cover complete Magnetic Tape, One Cell and Thick Bass programs, including hand-written rate conversion and other work. `Micro.cpp::rateInside` multiplies the work inside a rate region. Doubling the whole price cannot prove a stripped 4× part fails.
- **Crossover arithmetic.** The phase problem is real. For the LR4 low branch in `Furnace.cpp::Split` at normalised frequency 1/√2 the complex response is −0.48 − 0.64i. Its magnitude is 0.8. Muting it against unrotated unity in the discarded design would give √2.6, **+4.15 dB** there. At the corner the response is −0.5 and the error +3.52 dB. Neither is +5.1 dB.

## Playing through an edit

Prepare and verify immutable plans away from audio. Price the old, new and transition paths together. Publish a generation at a block boundary. Coalesce drags, reject stale work. A changed input invalidates a filter's history even if its ID survives. Share identical prefixes once and immutable tables freely. Preserve compatible envelopes, wave counters and random state. Warm changed paths with real input and analytical resting bias. Never advance a shared mutable state twice.

Report intrinsic delay per path and align dry, wet, key and parallel legs. Hold the greatest active delay until stop. Prepare compensation changes across the mixer first. Reject paths needing 65,536 or more samples of compensation (`Pdc.h`). Defer changes requiring realignment that cannot run live. Crossfade over 20 ms, up to 40 ms for time heads, with complementary weights. Budget one retiring tail. Serialize expensive swaps. If only one plan fits and no tail is owed, dip 3 ms, install and warm, then rise over 6 ms. Use delayed dry on an insert and silence on a wet-only return. Preserve the current sound when even that fails.

Flush subnormal state explicitly in native and Wasm. Zero audio history below 1e−20 for float and 1e−60 for double at recursive writes, including integrators, servos and delay lines. Keep exact dry, clocks and seeds separate. Silence non-finite samples and reset the affected state locally. Sleep after all pending taps and tails drain. Use valid-length counters for long lines. No allocation, parsing, locks, freeing or history replay on the audio thread.

### Racks and other hosts

Use one `fx:lab` adapter in `rack-fx.js` and `UnitFx.cpp`. A chord shares one stereo lab for that module. Left feeds both until Right is connected. Keep Key, two outputs, Mix and eight assignable continuous CV inputs. Preserve field IDs, cables, knob ranges and CV scaling. Charge worst reachable values including cords and cube corners. Resolve recordings before mounting. Offer embed or print when unavailable. Keep whole-rack tails and inserts placed after OUTPUT at their original points.

Add 16 samples per effect unit and another 16 on return to voices. Compensation follows the earliest route to OUT. A parallel dry cord, an unaffected sounding layer or a drums track can leave rack compensation at zero. Show the resulting lateness and suggest internal Mix for alignment. Test pulses, chords, key and CV through track, pad where available, group, send, master, rack and exported plug-in. Reordering must leave host addresses stable.

## Build and retire in this order

1. **Prove cost and draw three faces. Delete nothing.** Draw Fuzzlab, Freqlab and Beatlab in the dock, rack and at 390 px. Try a bass split, a crowded bell and the last slice while the picture stays visible. Measure the light paths, an actual matched split, a bend, a dense matrix and a swap. Test a full song with 40 instances on the slow supported phone. At 48 kHz and 128 frames the deadline is 2.667 ms. Require whole-callback p99 below 70% (1.87 ms) in playback and 85% (2.27 ms) during changes, zero misses in ten minutes. Retest at device block sizes with voices, visible meters and recording. Record time and memory separately. Capture the old references now.
2. **Build Fuzzlab and Filterlab together.** Hear a weighted Bend and two moving filters, then bands, feedback and the shared matrix. Extract the frame from what both use. Add the Lantern proof. Verify the three filter wrappers and the bass test before generalising.
3. **Presets and rack.** Round-trip Head and Part across storage providers, then mount the same result in a rack. Check CV, host controls, Undo isolation, locks and an offline reopen with an empty library. Start retiring cleared sounds by lab under the rule below.
4. **Everyday four, in order.** Limitlab with keyed ducking and a tested true-peak ceiling, Freqlab with eight moving sections, Delaylab with sixteen readers, then Verblab with early walls, spring, plate, impulse and held tail. Repeat the phone test with five dense songs and twenty demanding genre seeds.
5. **Modlab, Pitchlab, Beatlab.** Check rotor brake and mono loss, one-note tuning and carrier direction, then Repeat now, step lanes, slices and repeatable chance. Replace the three lesson imports as their labs arrive. Print the crowd in both songs, retaining its source as a voice example. Audit the final shelf.

**Retire lab by lab.** There are no external users to migrate. Build a one-use repository converter during implementation. Ship **no old-format reader**, lookup aliases or fallback effects. Once a whole converted song runs on a lab, check its remaining dependencies and comparisons. Delete each cleared effect's dispatcher, face, standalone entry, price, enum, product, stale docs and executable catalogue files together. Keep a shared kernel while any caller needs it. Never strand a lesson or a rack awaiting a later lab.

### The one-time conversion

1. Record source path, actual sounding program, settings, tempo, seed, key, placement, lane shapes and before-render for each use. Resolve authored SPL and generated documents. Include transient loads, numbered references, embedded native nodes, all 33 saved songs, 540 genres at seed 7 and alternate branches, 108 scores, 37 affected rack scripts, lessons, chains and factory presets. Check the five unresolved chain references in the [survey](EFFECT-LABS-CENSUS.md#what-the-counts-change) separately from sound-preserving moves.
2. Rewrite sources and generators together, including `genre-spl.js`, `stellate.js`, modular helpers, whole racks, `norepeats`, studios and examples. Translate pad, track, group, send, master, lane, controller, CV and route destinations by stable ID. Apply `sends-to-buses.js` once, preserving 1.4 return convention, boost, feed order, pre/post flags and sync. For old DRIVE values on 0…100 use `g = 1 + 0.24 × p[0]`, `20 log10(g)` dB, `800 + 160 × p[1]` Hz and bias `0.004 × p[2]`. Preserve `1.6 × (0.016 × p[3]) / √g` and slot trim. Disable extra makeup. Resample nonlinear automation ramps where endpoints alone change the sweep.
3. Regenerate derived data, ports, indexes, localisation, previews, manuals and host metadata. Audit old numeric and named references and rerun conversion for zero further changes. Keep before and after renders of slot input, wet, output, key, return, master and tail. Compare onset and delay independently. Direct ports aim below −80 dBFS residual, within 0.25 dB and one sample. For changed sounds flag 1 LU, 1 dB true peak, 2 dB in an occupied octave, 10% decay or 1 ms attack changes. Hear blind at matched loudness and in context. Print only the unique contribution if necessary. Keep dry source and recipe.

### Evidence before each removal

- **Sound.** Exercise mono, stereo, opposite polarity, silence, DC, impulses and music from 44.1 to 192 kHz, in blocks of 1, 16, 63, 128 and 256. Match native and Wasm. At Mix 0 require delayed input bit for bit. At 0, 37 and 100% add Listen back within 1e−6. Mute the wet kernel at full Mix and require silence. Check the LR4 identity against its matched reference below −120 dBFS and static magnitude within 0.05 dB. Check return swaps for dry bursts.
- **Colour and rest.** Repeat the [Furnace tests](FURNACE.md) at +20 dB with the 1,707-cycle sine in 16,384 samples. Target alias levels below −80 dB Soft, −77 Tape, −75 Valve, −81 Diode, −65 Hard, −50 Fold. Test all filter variants with sweeps, shape extremes and ten-second release. Distinguish pitch, limit cycles and DC. At 95% feedback verify bounded decay below −90 dBFS after the declared tail and clean wakeup. Check both polarities, Hold release and tuned return.
- **Playing.** Compare repeated exports, seeks, handovers at 3/2, frozen sources, Via, amount modulation and interrupted swaps. Try missing keys, an illegal wire, route 33, excess memory and one over each limit. Refusal leaves audio, library, song and Undo intact.
- **Use.** Repeat the main edit on each drawing and final face by mouse, thumb and keyboard at 200%. Verify both handle axes, screen reader names, reduced motion, cancellation, one-step recall and no hidden taps. Move a shared region across all nine and Lantern. Round-trip edited SPL and custom bodies. Have separate readers check the measurements and play the jobs in [the standard](PLUGIN-STANDARD.md#7-the-review).
