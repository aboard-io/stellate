### Findings (15, worst first)

1. **SERIOUS — [ui/spl/studios/theory-production/prod-eq.spl:14] (with [ui/os/app/production-room.js:169], [ui/model.js:1027], [ui/model.js:1084])**
   - **What goes wrong & for whom**: Step 3 ("Sweep the mid frequency") teaches nothing — moving `Lead EQ mid freq` changes neither the sound nor the EQ curve. Harms beginners and mixing engineers.
   - **Code proof**: `seedSong()` initializes Track 3 (`LEAD`) with `M.EQ_DEFAULTS()` where `mid = 64` (`0.0 dB`). Step 3 has no `pr_with` boost and only exposes `move: ["eqMidF"]`. In `M.eqCurve`, `if (Math.abs(mid) > 0.01) bands.push(eqBell(...))` skips the mid bell completely at `0 dB`, so sweeping frequency produces a flat line and identical audio.
   - **Smallest mend**: Wrap Step 3 in `pr_with(..., [{track: 3, k: "eqMid", v: 88}])` (~`+5.7 dB` temporary boost while sweeping) and reset or carry into Step 4, or put Step 4 before Step 3.

2. **SERIOUS — [ui/spl/studios/theory-production/prod-dynamics.spl:12-15], [ui/spl/studios/theory-production/prod-eq.spl:12-13], [ui/spl/studios/theory-production/prod-eq.spl:15-16], [ui/spl/studios/theory-production/prod-space.spl:12-15] (with [ui/os/app/production-room.js:18-26])**
   - **What goes wrong & for whom**: Twelve production asks quote raw internal `0..100` / `0..127` / signed numbers or unlabelled percentages instead of the real units the slider and meter display. Harms beginners immediately.
   - **Code proof**: `CONTROLS[k].fmt` in `production-room.js:18-26` formats values as: `compThresh` in dB (`35..55` = `-39 dB` to `-27 dB`, `40..60` = `-36 dB` to `-24 dB`), `compRatio` as `:1` (`25..45` = `2.1:1` to `3.9:1`), `compAttack` in ms (`55..80` = `4.5 ms` to `25 ms` — and `4.5 ms` is still fast enough to clamp snare transients), `eqLow`/`eqMid`/`eqHigh` in dB (`20..45` = `-10.3` to `-4.5 dB`, `30..50` = `-8.0` to `-3.3 dB`, `74..92` = `+2.4` to `+6.7 dB`, `72..92` = `+1.9` to `+6.7 dB`), `pan` as `L`/`R` (`75 L`..`35 L`, `10 L`..`10 R`), and `send` with `%` (`25%`..`50%`, `14%`..`32%`). Yet the asks quote bare `35 and 55`, `55 and 80`, `30 and 50`, `72 and 92`, `-75 and -35`, `25 and 50`.
   - **Smallest mend**: State every target in the exact units `CONTROLS[k].fmt` shows (see rewritten production copy below), and raise `prod-dynamics.spl:14` `compAttack` range from `55..80` to `65..85` (`8.9 ms`–`35 ms`).

3. **SERIOUS — [ui/spl/studios/theory-acoustics/acoustics-bowed.spl:16]**
   - **What goes wrong & for whom**: False acoustics claim: `"Away from the bridge the bow loses its hold."` Harms acoustics accuracy and beginners.
   - **Code proof**: By Schelleng's bowed-string law (`F_min ∝ 1/β²`, `F_max ∝ 1/β`), moving *away* from the bridge (larger `β`, *sul tasto*) lowers the minimum force needed to grip the string; it is *near* the bridge where a light bow loses grip and skates. The engine's own comment and formula in `src/stellate88/Bowed.cpp:250-252` confirm this (`most = ... / (s.target * STILL)`).
   - **Smallest mend**: Change that sentence to `"Away from the bridge the string moves gently, with fewer high partials."`

4. **SERIOUS — [ui/os/app/acoustics-room.js:22] (used in [ui/spl/studios/theory-acoustics/acoustics-bowed.spl:19-20])**
   - **What goes wrong & for whom**: Half of `PHRASES.bowed` is below a violin's lowest string, and the phrase poorly demonstrates sympathetic open strings on `Violin, model`. Harms acoustics accuracy and beginners comparing Violin and Cello.
   - **Code proof**: `PHRASES.bowed` plays MIDI `48, 55, 51, 58` (C3, G3, Eb3, Bb3). In `src/stellate88/Bowed.cpp:80`, the violin's open strings are `55, 62, 69, 76` (G3–E5), so C3 and Eb3 are out of range (`(c.note - b.low()) / b.span < 0` at `Bowed.cpp:196`). In Step 5 ("Let the open strings ring"), G3 stops the G string (`src/stellate88/Engine.cpp:1137` marks it `busy`), while Eb3 and Bb3 share almost no partials with G/D/A/E.
   - **Smallest mend**: Move `PHRASES.bowed` into the shared violin/cello range with open-string overtones, e.g. `[[55, 0, 16], [62, 16, 16], [67, 32, 16], [69, 48, 16]]` (G3, D4, G4, A4).

5. **SERIOUS — [ui/os/app/production-room.js:55], [ui/os/app/production-room.js:117-128] (affecting [ui/spl/studios/theory-production/prod-master.spl:12], [ui/spl/studios/theory-production/prod-master.spl:16], [ui/spl/studios/theory-production/prod-dynamics.spl:4])**
   - **What goes wrong & for whom**: `Bypass A/B` never bypasses master `Bus glue` or `Limiter`, and `Drive` blasts drum volume instead of keeping peaks steady; meanwhile `prod-dynamics` promises `"gain-matched A/B listening"` that does not exist. Harms mixing engineers and beginners (trains "louder = better").
   - **Code proof**: `setBypass()` only flips `tracks[i].eq.on` and `tracks[i].inserts[slot].on`; it never touches `song.mix.glue` or `song.mix.limiter`, so `prod-master.spl:16` only A/Bs the Drums `DRIVE` insert. Worse, `setInsert()` creates `DRIVE` with `p = [0, 50, 40, 80]` (`LEVEL = 80` = `1.28x`, vs `ui/spl/effects/drive/drive.spl:29` preset `"Thicken the drums"` which uses `LEVEL: "0.4x"` = `25`). At `drive = 22%` (`6.28x` per `drive.spl:16`), `src/stellate88/Insert.cpp:533-548` applies `1/sqrt(6.28) * 1.6 * 1.28 = 0.82` to clipped peaks and `5.13x` (`+14 dB`) to quiet hits — contradicting `prod-master.spl:12` ("without raising peak meter readings"). For `COMPRESSOR`, `ui/spl/effects/dynamics/compressor.spl:56` only applies fixed `-12.6 dBFS` auto-makeup, not level-matched bypass.
   - **Smallest mend**: In `setBypass()`, also temporarily zero `song.mix.glue` and disable `song.mix.limiter` (restoring on un-bypass); set `DRIVE` default `p[3]` to `25` in `setInsert()`; remove `"gain-matched"` from `prod-dynamics.spl:4`.

6. **SERIOUS — [ui/os/app/acoustics-room.js:165-171], [ui/lesson-views-acoustics.js:80-136], [ui/os/app/production-room.js:278-284], [ui/lesson-views-production.js:100-162]**
   - **What goes wrong & for whom**: All 10 final `ac_keep`/`pr_keep` steps teach nothing and save nothing, yet display `"Saved in session"` / `"Mix saved"`. Harms beginners (false save promise; dead click gate).
   - **Code proof**: `ui/spl/libraries/acoustics.spl:41` promises `"add the modeled instrument you shaped to the open song"`, and other views (`ui/lesson-views-sound.js:118,128`, `melody`, `chords`) return `add: () => Room.made()` and invoke `add`. Here, neither view exposes `add()`, `acousticsRoom.made()` (`acoustics-room.js:117`) is never called anywhere, `production-room.js` has no `made()`, and both `keep` commands only run `st.kept = true`. In `acoustics-bowed.spl:21`, entering `ac_keep` even resets the track to default `Cello, model` (`acoustics-room.js:210`, since Step 6 is `ac_compare` with `st.moved.size === 0`).
   - **Smallest mend**: Expose `add: () => Room.made()` in both views (adding `made()` to `production-room.js`) and call `c.add()` on Keep, or drop the no-op `ac_keep`/`pr_keep` gate steps.

7. **SERIOUS — [ui/lesson-views-acoustics.js:24-45], [ui/lesson-views-acoustics.js:16], [ui/lesson-views-acoustics.js:56-66]**
   - **What goes wrong & for whom**: Multiple physics diagrams draw wrong acoustics or freeze on the active control. Harms beginners and fails acoustics review.
   - **Code proof**:
     - Line 27 (`plucked`): `amp = bowed ? 34 : 24 + 30 * p('damp')` ties string bend height to **Decay**, visually teaching that palm muting/decay means plucking less far instead of faster damping.
     - Line 26–27 (`bowed`): `at = 0.04 + 0.46 * p('posY')` moves the bow to the exact string midpoint (`0.50`), contradicting `Bowed.cpp:247` (clamped to `0.025..0.30`); `amp = 34` is constant, so `Bow`, `Speed` (contradicting `acoustics-bowed.spl:18` "pulls the string further"), and `Open` do not move the picture.
     - Line 41 (`winds`): Trumpet/Horn draw the exact same closed-cylinder 3rd-harmonic wave `Math.sin(t * Math.PI * 1.5)` as Clarinet right under the label `"Shut at the lips, with a flared bell: every harmonic"`; Flute draws the 2nd harmonic (`cos(2πt)`) with no pressure/velocity label; `Lip`, `Mute`, and `Hand` (`posY`, `snap`) never update the SVG.
     - Line 16 & 61 (`struck`/bells): Draws `×1` as the tallest bar over `[1, 2.76, 5.4, ...]`, contradicting `src/stellate88/StruckKeysTables.inc:779-810` (where the lowest mode is `-84 dB` and upper quasi-harmonic `2:3:4` modes dominate to create the virtual strike tone); `Decay` and `Tube` (`damp`, `posZ`) never update the SVG.
   - **Smallest mend**: Decouple `amp` from `damp` (draw decay rings/tail); cap bowed `at` at `0.30` and scale bow motion by `posZ`; give brass its own wave + label whether wind curves show air motion; highlight modes `4–6` on bells and animate bar/tube response for `damp` and `posZ`.

8. **SERIOUS — [ui/kit/shelf.js:75], [ui/kit/shelf.js:92], [ui/kit/shelf.js:105-106], [ui/kit/shelf.js:114]**
   - **What goes wrong & for whom**: `LEARN_ORDER` splits a two-part tutorial across two sections, puts modular synth racks in Performance, puts a video tutorial in Composition, and mixes non-lesson demo scripts into Learn. Harms beginners following the curriculum.
   - **Code proof**: `tut:drop` (`ui/tutorials/drop.spl`, `order: 15`, `"Continue to part 2"`) is in `learn.production:106`, while Part 2 `tut:bigger` (`ui/tutorials/bigger.spl`, `order: 16`, `"Drop lesson 2. Continue A big drop"`) is in `learn.composition:75`. `studio:piano-pedals`, `studio:sing-a-line`, and `studio:horns` are all `surface: "rack"` synth-sculpting rooms (`racks/east-coast` / `west-coast`), yet sit in `learn.performance:114`. `tut:mirror` (`ui/tutorials/mirror.spl`, `"Two scenes of video"`) sits in `learn.composition:75`. `oscillator-study`, `tape-study`, `splice-study`, and `grain-study` are runnable `song.init` scripts with no `@title` and no `lesson`.
   - **Smallest mend**: Pair `tut:drop` immediately before `tut:bigger` in Production; move `piano-pedals`, `sing-a-line`, and `horns` to Acoustics/Synthesis; move `tut:mirror` out of Composition; group or remove the four runnable `*-study` scripts.

9. **MIDDLING — [ui/lesson-views-production.js:126]**
   - **What goes wrong & for whom**: The dynamics SVG analyzer freezes its `Attack:` readout while dragging Attack in `prod-dynamics.spl:14`. Harms beginners watching the display.
   - **Code proof**: `drawAnalyzer()` prints `Attack: ...` at line 53, but `live(picBox, JSON.stringify([...]), ...)` at line 126 tracks `compThresh` and `compRatio` and omits `Room.read(st.track, 'compAttack')`, so the SVG never re-renders when `compAttack` changes.
   - **Smallest mend**: Add `Room.read(st.track, 'compAttack')` to the `live(picBox, ...)` key array on line 126.

10. **MIDDLING — [ui/spl/studios/theory-acoustics/acoustics-struck.spl:17] (with [ui/os/app/acoustics-room.js:24], [src/stellate88/Piano.cpp:1172-1173], [src/stellate88/Piano.cpp:1382], [src/stellate88/Piano.cpp:1402])**
    - **What goes wrong & for whom**: Step 3 tells the learner `"Raise Decay above three quarters. The chord builds up."` on `Grand piano, model`, but the notes do not overlap into a chord. Harms beginners and confuses string decay with the sustain pedal.
    - **Code proof**: `PHRASES.struck` plays non-overlapping notes (`[60,0,8], [64,8,8], [67,16,8], ...`). When each note releases (`!n.held`), `Piano.cpp:1172-1173` drops the felt damper (`d.damper` at line 1402), which is unaffected by `o.damp` (`s.decay` only scales held-key loss at line 1382).
    - **Smallest mend**: Either overlap the note lengths in `PHRASES.struck` or change the ask to `"Raise Decay above three quarters. Each note rings out longer while it is held."`

11. **MIDDLING — [ui/os/app/acoustics-room.js:94-102] & [ui/lesson-views-acoustics.js:91-106]**
    - **What goes wrong & for whom**: Switching instruments mid-step either deletes the required slider or lets a completely unrelated control pass the step. Harms beginners exploring the model buttons.
    - **Code proof**: `modelsBox` stays visible on single-model steps whenever `room.models.length > 1`, and `scoreOf()` checks `st.vals[k]` without checking `st.model`. On `acoustics-struck.spl:18` (Marimba `posZ` = `Tube`), clicking Tubular bells hides the slider (`!(k in st.vals)` at line 106), while clicking Grand piano lets raising `Stiff` (`posZ`) pass `"Open the tubes"`. Same on `acoustics-winds.spl:19` (French horn `Hand` = `snap` can be passed with Flute `Flutter` or Clarinet `Growl`).
    - **Smallest mend**: Show `modelsBox` only when `step.models` has >1 entry, and require `(!step().model || st.model === step().model)` in `scoreOf()` for `ac_within`.

12. **MIDDLING — [ui/spl/libraries/production.spl:20-46] & [ui/os/app/production-room.js:205-206], [ui/os/app/production-room.js:264-266]**
    - **What goes wrong & for whom**: `pr_solo`, `pr_ab`, and `pr_mono` expose off-topic sliders and check completion incorrectly. Harms beginners.
    - **Code proof**: `pr_solo` (`production.spl:32`) exposes `pan`, `eqMid`, `eqMidF` inside `prod-gain` (whose `@about` says *"before reaching for EQ"*); `pr_ab` (`production.spl:22`) exposes `compThresh` and `drive` in `prod-eq`, exposes EQ/drive while hiding `Ratio`/`Attack` in `prod-dynamics`, and hides `Bus glue`/`Ceiling` in `prod-master`; `pr_mono` (`production.spl:42`) exposes `width`, whose drag overwrites `mix.width` while `st.mono` stays `true` (desyncing the `MONO SUM` graphic from audio). Also, `pr_soloed` (`production-room.js:205,265`) passes before you unsolo and never clears `st.soloed` on `begin()`, while `pr_mono` (`line 206`) un-passes as soon as you switch back to stereo (so even `Show me` leaves it unpassed!).
    - **Smallest mend**: Set `move: []` on `pr_ab`/`pr_solo`/`pr_mono` (or pass step-relevant keys); reset `st.soloed` in `begin()` and check solo-then-unsolo; latch `st.monoChecked = true` so returning to stereo stays passed.

13. **MIDDLING — [ui/lesson-views-production.js:31-35], [ui/lesson-views-production.js:40-53], [ui/lesson-views-production.js:70-80]**
    - **What goes wrong & for whom**: Production SVG analyzers misplace EQ frequency labels, disguise fader positions as `0 dB` peak meters, and omit compressor axis labels/soft knee. Harms mixing engineers and beginners.
    - **Code proof**: EQ plots `20 Hz..20 kHz` log-scaled from `x=38` to `x=500` (`462 px` / 3 decades), putting true `250 Hz` at `x=207` and `2 kHz` at `x=346`, yet lines 32–33 place them at `W*0.35 = 182` (~`172 Hz`, off by half an octave) and `W*0.65 = 338` (~`1.76 kHz`), with unlabelled `±7.9 dB` gridlines (`30 / 3.8`). Lines 72–79 draw static linear fader values `st.levels[i]` (`0..100`) under a dashed `0 dB` line at `100` (in `Insert.cpp:1071`, `level = 76` is `0.76` linear = `-2.4 dB`, not a meter 24% below clipping). Lines 42–48 draw a hard-knee curve with no Input/Output dB axis labels, whereas `compressor.spl:67` uses a 6 dB soft knee.
    - **Smallest mend**: Place EQ ticks with `38 + 462 * Math.log10(f / 20) / 3`; label the gain bars `"Fader"` without a fake `0 dB` meter line (or plot `20*log10(lv/100)`); label compressor axes `Input dB` / `Output dB`.

14. **MIDDLING — [ui/spl/studios/theory-acoustics/acoustics-bowed.spl:17]**
    - **What goes wrong & for whom**: Step text (`"Raise Bow above half."`) contradicts its hidden upper limit (`hi: 120` = `94%`). Harms beginners who drag the slider all the way up and fail.
    - **Code proof**: `ac_range("Lean on the bow", "Raise Bow above half. The note catches sooner.", "Cello, model", "pos", 64, 120, 96, ...)` fails for `121..127` (`95%–100%`), unlike every other `"above X"` acoustics step which sets `hi: 127` or `100`.
    - **Smallest mend**: Raise `hi` from `120` to `127`, or change the ask to `"Set Bow between half and 90 percent."`

15. **SMALL — [ui/spl/studios/theory-production/prod-eq.spl:13], [ui/spl/studios/theory-production/prod-eq.spl:16], [ui/spl/studios/theory-acoustics/acoustics-winds.spl:20], [ui/spl/studios/theory-acoustics/acoustics-formants.spl:16], plus unexplained jargon across both tracks**
    - **What goes wrong & for whom**: Half-true details and unexplained jargon trip up beginners and irritate teachers/engineers.
    - **Code proof**:
      - `prod-eq.spl:13` calls Bass `eqMid` `"boxy mids"`/`"honk"` without setting `midF`, leaving it at `M.EQ_DEFAULTS().midF = 55` (`1000 Hz`, attack/presence, not 250–500 Hz boxiness).
      - `prod-eq.spl:16` calls `eqHigh` up to `92` (`+6.7 dB`) a `"light high shelf ... without inflating peak level"` — `+6.7 dB` is heavy and raises peaks whenever highs exist.
      - `acoustics-winds.spl:20` says `"breath, lip and tongue all change the tube"` (they change the *air jet/excitation*, not the tube; and `move` gives `Flutter` `snap`, not `Tongue` `cons`).
      - `acoustics-formants.spl:16` says `"Raise Size ... The singers seem smaller"` because `M.KINDS.FORMANT` (`ui/model.js`) labels `posY` as `SIZE` (`"The throat, big to small"`) — raising "Size" shrinks the throat.
      - Unexplained terms: in production (`headroom`, `gain staging`, `clipping`, `fundamental`, `masking`, `subtractive EQ`, `boxy`, `high shelf`, `threshold`, `knee`, `ratio`, `transient`, `bus glue`, `true peaks`, `inter-sample clipping`, `phase cancellation`); in acoustics (`partials` on Step 1 of `acoustics-strings.spl:15` if opened standalone, `odd harmonics`/`whole series` in `acoustics-winds.spl:15`, `resonances` in `acoustics-bowed.spl:20`, `vocal folds` in `acoustics-formants.spl:18`).
    - **Smallest mend**: Set `eqMidF: 20` (`359 Hz`) in `prod-eq.spl:13`; cap `prod-eq.spl:16` at `82` (`+4.3 dB`) and drop the peak-level claim; change `acoustics-winds.spl:20` to `"change how the air starts moving"`; note `"higher = smaller throat"` on `acoustics-formants.spl:16`; add short glosses for `partials`/`harmonics` and use the plain-English production copy below.

---

### Audit of `LEARN_ORDER` ([ui/kit/shelf.js:43-118], 165 lessons)

#### Wrong part
- **`tut:drop` (`learn.production:106`) vs `tut:bigger` (`learn.composition:75`)**: Part 1 and Part 2 of the same drop tutorial are split across two parts. Keep them together (`tut:drop` -> `tut:bigger`) in **Production** (or together next to `studio:form-drop` in Composition).
- **`studio:piano-pedals`, `studio:sing-a-line`, `studio:horns` (`learn.performance:114`)**: All three are `surface: "rack"` modular synthesis studios (`racks/east-coast` / `racks/west-coast`), not playing/performance exercises. Move to **Acoustics** (under Modular synthesis / Modeled racks) or **Production**.
- **`tut:mirror` (`learn.composition:75`)**: Video/visuals tutorial (`"Two scenes of video"`), not music composition. Move out of Composition (to Pictures or a visual track).
- **`studio:oscillator-study` (`learn.acoustics:92`), `studio:tape-study`, `studio:splice-study`, `studio:grain-study` (`learn.production:105`)**: Runnable `song.init` demo scripts with no `@title` and no `lesson` array. Move to Studios/Demos or isolate under a clearly labelled study/demo heading.
- **`studio:cubes` (`learn.acoustics:93`)**: 3D morphing toy for waves, chords, and drums — fits Studios or Production/Synthesis better than Acoustics.
- **`studio:colour-blend`, `colour-doubling`, `colour-layers`, `colour-klang` (`learn.acoustics:90-91`)**: Arranging/orchestration lessons (`"what to choose when you write for them"`). They fit **Composition** (Arranging & orchestration) better than Acoustics, leaving `colour-voice`, `colour-range`, `colour-buzz`, `colour-ombak` in Acoustics.

#### Comes before what it needs
- **Composition**:
  - `learn:notation` (#2) precedes `writing-shape` (#3) and `rhythm-pulse` (#12) — staff reading quizzes arrive before the learner knows what a beat or pitch contour is.
  - `studio:writing-chart` (#10, Nashville chord numbers) arrives 35 lessons before chords (`chords-home` #50).
  - `course:drums` (#11) precedes `studio:rhythm-pulse` (#12, finding the beat).
  - `studio:melody` (#24, writing a tune over four chords) precedes its own 5-note foundations (`melody-up-and-down`..`melody-contour`, #25–28) and precedes chords.
  - `learn:theory`, `learn:chords`, `learn:cof`, `course:harmony`, `course:bass` (#45–49) all come *before* the gentle two- and three-chord introductions (`chords-home` #50, `chords-three` #51, `chords-minor` #52).
  - `course:counterpoint` (#62) comes *before* `voices-drone`, `voices-octaves`, `voices-organum`, `voices-against`, `voices-round` (#63–67).
  - `tut:return` (`order: 10`, simplest ABA form) sits *after* `tut:rock` (`order: 30`) and `tut:minuet` (`order: 40`).
  - `studio:chords-spectrum` (#61) and `studio:words-overtone` (#42) assume `sound-partials` (Acoustics #1).
- **Acoustics**:
  - `studio:pitch-string` (#31) and `studio:pitch-fifth` (#32) sit near the *end* of Acoustics, after `acoustics-strings` (#11) and `colour-ombak` (#21, gamelan beating), even though they build directly on `sound-partials` (#1) and `sound-beating` (#3) and introduce string modes and gamelan tuning.
  - `studio:build-instrument` (#25, hybrid wavefolder + FM + low-pass gate) comes *before* `studio:east-coast` (#26) and `studio:west-coast` (#27, which introduces wavefolding and low-pass gates).
- **Production**:
  - `studio:acid-line` (#7, rack patching) comes *before* the gentler guided tutorial `tut:acid` (#14).
  - `prod-eq` (#3) and `prod-space` (#5) rely on masking and stereo hearing concepts taught in `sound-masking` and `sound-sides` (Acoustics); worth cross-referencing.
- **Performance**:
  - `learn:sight` (#3, sight-reading a moving score) comes before `learn:hanon` (#4, finger independence) and assumes `learn:notation` from Composition.

#### Proposed headings (≤ 8 per part)

- **Composition (8 headings)**
  1. *First song & pulse*: `learn:first`, `rhythm-pulse`, `rhythm-swing`, `rhythm-late`, `course:drums`
  2. *Rhythms of the world*: `rhythm-clave`, `rhythm-bell`, `rhythm-three-two`, `rhythm-tintal`, `rhythm-aksak`, `rhythm-usul`, `rhythm-iqa`, `rhythm-colotomy`, `rhythm-polymetre`
  3. *Ways to write music*: `writing-shape`, `writing-fingers`, `writing-numbers`, `writing-names`, `writing-beats`, `writing-skeleton`, `writing-picture`, `learn:notation`
  4. *Melody & words*: `melody-up-and-down`, `melody-rest`, `melody-phrase`, `melody-contour`, `studio:melody`, `melody-bhupali`..`melody-two-ways`, `words-stress`, `words-melisma`, `words-tone`, `words-aruz`, `words-break`, `words-overtone`, `words-lining`, `words-flow`
  5. *Chords, harmony & bass*: `chords-home`, `chords-three`, `chords-minor`, `chords-leading`, `learn:theory`, `chords-sevenths`, `learn:chords`, `writing-chart`, `learn:cof`, `chords-twelve`, `chords-two-five`, `chords-borrowed`, `chords-one`, `chords-sliding`, `chords-bossa`, `chords-spectrum`, `course:harmony`, `course:bass`
  6. *Many voices & counterpoint*: `voices-drone`, `voices-octaves`, `voices-organum`, `voices-against`, `voices-round`, `course:counterpoint`, `voices-georgia`..`voices-close`
  7. *Song form & pieces*: `form-again`, `form-verse`, `form-rondo`, `form-sonata`, `form-alap`, `form-montuno`, `form-wasla`, `form-drop`, `learn:form`, `tut:return`, `tut:rock`, `tut:minuet`, `studio:genres` *(plus `colour-blend`, `colour-doubling`, `colour-layers`, `colour-klang` if moved here)*
  8. *Rules & chance*: `chance-even`..`chance-listener` *(remove `tut:mirror` to Pictures and `tut:bigger` to Production)*

- **Acoustics (6 headings)**
  1. *How sound & hearing work*: `sound-partials`, `sound-missing`, `sound-beating`, `sound-rough`, `sound-masking`, `sound-near`, `sound-streams`, `sound-difference`, `sound-sides`, `sound-glide`
  2. *Strings, fifths & tuning*: `pitch-string`, `pitch-fifth`, `pitch-five`, `pitch-seven`, `pitch-twelve`, `pitch-third`, `pitch-comma`, `pitch-wolf`, `pitch-equal`, `pitch-gamelan`, `pitch-sevens`, `pitch-no-octave`
  3. *How instruments sound*: `acoustics-strings`, `acoustics-bowed`, `acoustics-winds`, `acoustics-struck`, `acoustics-formants`
  4. *Tone colour*: `colour-voice`, `colour-range`, `colour-buzz`, `colour-ombak` *(+ `colour-blend`, `doubling`, `layers`, `klang` if kept here)*
  5. *Modular synthesis*: `east-coast`, `west-coast`, `build-instrument`, `cabinet`, `west-200`
  6. *Modeled synth racks*: `piano-pedals`, `sing-a-line`, `horns` *(moved from Performance; move `oscillator-study` and `cubes` out of Learn)*

- **Production (5 headings)**
  1. *Mixing levels & EQ*: `studio:mix`, `prod-gain`, `prod-eq`
  2. *Dynamics, space & finishing*: `prod-dynamics`, `prod-space`, `prod-master`
  3. *Electronic tracks & drops*: `tut:drop`, `tut:bigger`, `tut:acid`, `acid-line`, `drum-and-bass`, `breaks-resample`
  4. *Tape craft*: `studio:tape`
  5. *Tape & grain demos (scripts)*: `tape-study`, `splice-study`, `grain-study` *(or move out of Learn)*

- **Performance (3 headings)**
  1. *Ear training & listening*: `learn:ear`, `studio:genre-ears`
  2. *Keyboard technique & reading*: `learn:hanon`, `learn:sight`, `learn:notebook`
  3. *Live DJing*: `studio:dj`

---

### Plain-English Rewrites for All Production Lessons (≤ 2 sentences ask, ≤ 2 sentences recap)

All target numbers below match the exact units shown on the sliders (`CONTROLS[k].fmt`).

#### 1. `prod-gain.spl` — Gain staging and balance
- **Step 1 — Tame the drums**
  - **Ask**: The drums are way too loud. Pull Drums Level down to between 70 and 82 so the mix has room to breathe.
  - **Recap**: Leaving extra room below the top keeps the mix clean and distortion-free. It also gives later tools space to work without crunching the sound.
- **Step 2 — Seat the bass under kick**
  - **Ask**: Lower Bass Level to between 64 and 76. Listen for a firm low end that does not drown out the snare.
  - **Recap**: Kick and bass share the lowest notes in the song. Balancing their faders first clears up mud before you touch any tone controls.
- **Step 3 — Tuck the keys behind**
  - **Ask**: Pull Keys Level down to between 48 and 62. The chords should support the beat without stepping on the lead.
  - **Recap**: A clear mix has a front, a middle, and a back. Chords usually work best sitting softly in the middle.
- **Step 4 — Place the lead clearly**
  - **Ask**: Set Lead Level between 70 and 82. The melody should stand out easily even if you turn your speakers down.
  - **Recap**: If the main tune is easy to follow at low volume, the balance is working. Good fader levels help a song sound right on any speaker.
- **Step 5 — Check the bass alone**
  - **Ask**: Click Solo on Bass to hear it by itself, then click Unsolo to bring the band back. Notice how its steady low notes carry the song.
  - **Recap**: Soloing helps you inspect one part closely. Always judge volume with the whole band playing, because parts change how each other sound.
- **Step 6 — Keep this starting mix**
  - **Ask**: Click Keep mix when you are happy with your balance.
  - **Recap**: Good volume balance does most of the work in any mix. Everything you add later is just fine-tuning.

#### 2. `prod-eq.spl` — Equalization and masking
- **Step 1 — Clear low mud from keys**
  - **Ask**: The keys have too much bass and crowd the bass guitar. Pull Keys EQ low down to between -10 dB and -4.5 dB.
  - **Recap**: Trimming extra lows from chords leaves clean space for the kick and bass. When two parts stop fighting over the same lows, both sound clearer.
- **Step 2 — Dip boxy mids on bass**
  - **Ask**: Pull Bass EQ mid down to between -8 dB and -3.5 dB. Listen as the hollow middle clears out and the snare and lead pop forward.
  - **Recap**: Cutting crowded frequencies first is called subtractive EQ. Making room with gentle cuts keeps the mix clear without making it louder.
- **Step 3 — Sweep the mid frequency** *(with temporary `eqMid` boost per Finding 1)*
  - **Ask**: Move Lead EQ mid freq between 1850 Hz and 5450 Hz. Listen for the spot where the trumpet sounds clearest and closest.
  - **Recap**: Human ears are most sensitive in these upper-middle frequencies. Finding the right spot first lets you bring a melody forward cleanly.
- **Step 4 — Add gentle lead presence**
  - **Ask**: Raise Lead EQ mid to between +2.5 dB and +6.5 dB. The melody should step gently in front of the band.
  - **Recap**: A small boost in the right spot brings a lead forward without sounding sharp. If it starts to hurt your ears, pull it back a little.
- **Step 5 — Open the top air**
  - **Ask**: Raise Lead EQ high to between +2 dB and +6.5 dB. Listen for extra brightness and sparkle above the chords.
  - **Recap**: Lifting the highest frequencies adds brightness and openness to a lead. Keep it gentle so the top stays smooth instead of harsh.
- **Step 6 — Compare with Bypass A/B**
  - **Ask**: Click Bypass A/B twice to turn your EQ off and back on. Check that the band really sounds clearer with your changes on.
  - **Recap**: Comparing before and after keeps your ears honest. If turning EQ off sounds better, dial your boosts back.
- **Step 7 — Keep your EQ**
  - **Ask**: Click Keep mix to finish this EQ pass.
  - **Recap**: Good EQ stops instruments from covering each other up. Cut mud first, then make small boosts where a part needs to shine.

#### 3. `prod-dynamics.spl` — Dynamics and compression
- **Step 1 — Set drum threshold**
  - **Ask**: Lower Drums Threshold to between -39 dB and -27 dB. A compressor automatically turns down sounds that rise above this threshold line.
  - **Recap**: Threshold chooses which loud hits get caught. Set too low it squashes everything, while a careful spot catches only the loudest peaks.
- **Step 2 — Choose a gentle ratio**
  - **Ask**: Set Drums Ratio between 2.1:1 and 3.8:1. Ratio sets how strongly the compressor turns down peaks that pass the threshold.
  - **Recap**: Higher ratios clamp down harder on loud hits. Gentle settings around 2:1 to 4:1 tighten the drums while keeping them lively.
- **Step 3 — Let hits punch through**
  - **Ask**: Raise Drums Attack to between 4.5 ms and 25 ms *(9 ms to 35 ms if range is widened)*. Attack sets how long the compressor waits before turning a hit down.
  - **Recap**: A slower attack lets the sharp snap of each drum stick pass through first. A very fast attack softens the hit and pushes drums further back.
- **Step 4 — Steady the bass**
  - **Ask**: Lower Bass Threshold to between -36 dB and -24 dB. Listen for quiet and loud bass notes evening out into a steady line.
  - **Recap**: Smoothing out uneven bass notes keeps the bottom of the song solid from bar to bar. That steady floor makes the whole band feel tighter.
- **Step 5 — Compare with Bypass A/B**
  - **Ask**: Click Bypass A/B twice to hear the band with and without compression. Check that the beat feels tighter without losing its bounce.
  - **Recap**: Good compression makes a groove feel steady and confident. If the drums sound flat or dull, use less.
- **Step 6 — Keep your dynamics**
  - **Ask**: Click Keep mix to finish your dynamics pass.
  - **Recap**: Threshold picks what gets caught, ratio picks how firmly, and attack shapes the snap of each hit. Together they control energy without killing the feel.

#### 4. `prod-space.spl` — Space, stereo, and depth
- **Step 1 — Pan keys to one side**
  - **Ask**: Move Keys Pan left to between 75 L and 35 L. Moving chords off to the side opens the middle for the drums, bass, and lead.
  - **Recap**: Panning spreads parts from left to right across the speakers. Giving chords their own side keeps the middle clear and uncluttered.
- **Step 2 — Keep bass in the center**
  - **Ask**: Bring Bass Pan near the middle, between 10 L and 10 R. Both speakers should share the heavy low notes equally.
  - **Recap**: Centered bass stays strong and even on phones, headphones, and big club speakers. Panning deep bass hard to one side makes a mix feel lopsided.
- **Step 3 — Push keys back with reverb**
  - **Ask**: Raise Keys Reverb send to between 25% and 50%. The room echo moves the chords a step behind the melody.
  - **Recap**: Dry sounds feel close to you, while sounds with reverb feel further away. Reverb lets you place parts from front to back.
- **Step 4 — Add a touch of space to the lead**
  - **Ask**: Lower Lead Reverb send to between 14% and 32%. Give the trumpet a hint of room without letting the echo blur the notes.
  - **Recap**: Using less reverb on the lead keeps it right in front of the chords. Both parts still feel like they are playing in the same room.
- **Step 5 — Set stereo width**
  - **Ask**: Bring Stereo width down to between 90% and 130%. Too much width can make a mix sound hollow or thin.
  - **Recap**: Moderate width gives the band an open stage. Extreme widening can cause left and right signals to cancel each other out on a single speaker.
- **Step 6 — Check in mono**
  - **Ask**: Click Check Mono to fold left and right into one speaker, then listen to the snare and lead. Make sure no instrument suddenly disappears.
  - **Recap**: Checking in mono catches balance and cancellation problems right away. A mix that holds together on one speaker will sound solid almost anywhere.
- **Step 7 — Keep your space**
  - **Ask**: Click Keep mix to finish shaping your stage.
  - **Recap**: A great mix uses three directions: left-to-right pan, low-to-high EQ, and front-to-back reverb. Giving every part its own spot makes the band sound wide and clear.

#### 5. `prod-master.spl` — Finishing and bus glue
- **Step 1 — Warm drive on drums**
  - **Ask**: Raise Drums Drive to between 12% and 32%. Gentle drive rounds off sharp spikes and adds warm richness to the kit.
  - **Recap**: A little saturation adds soft extra harmonics that make drums feel thicker and fuller. Too much turns clean punch into fuzzy distortion.
- **Step 2 — Add gentle bus glue**
  - **Ask**: Raise Bus glue to between 18% and 42%. Bus glue lightly compresses the whole band together at once.
  - **Recap**: Light compression across the whole mix helps separate parts breathe as one band. Keep it subtle so the song stays open and bouncy.
- **Step 3 — Set a safe limiter ceiling**
  - **Ask**: Lower Limiter ceiling to between -1.5 dB and -0.5 dB. The limiter catches sudden peaks so the output never clips or crackles.
  - **Recap**: Leaving roughly 1 dB below 0 dB prevents hidden clipping when audio is turned into MP3 or streamed. It is a simple safety margin at the very end of the chain.
- **Step 4 — Final mono check**
  - **Ask**: Click Check Mono to hear the finished mix through one speaker. Confirm the bass, snare, and lead all stay clear and balanced.
  - **Recap**: Many phones, portable speakers, and rooms blend stereo into mono. If your finished mix stays solid here, it is ready to travel.
- **Step 5 — Final A/B check**
  - **Ask**: Click Bypass A/B twice to compare your finished mix with the raw mix. Listen for cleaner tone and better cohesion, not just extra loudness.
  - **Recap**: Finishing moves should be small and musical. Clarity and balance matter far more than sheer volume.
- **Step 6 — Keep your finished mix**
  - **Ask**: Click Keep mix to wrap up your final pass.
  - **Recap**: A good finish leaves safe headroom, holds up in mono, and feels great at any volume. You now have all five steps of a complete mix workflow.

---

### What I Checked and Found Right
- **Control keys and presets**: Verified against `ui/model.js` (`M.KINDS`, `M.kindFields`) and `ui/presets/patches.json` that every `ac_range`/`ac_explore` parameter key exists on its target instrument model, and all 4 production tracks (`DRUMS`, `BASS`, `KEYS`, `LEAD`) load valid patches.
- **Most acoustics engine physics**: Verified in `src/stellate88/` (`Guitar.cpp`, `Bowed.cpp`, `Brass.cpp`, `Reed.cpp`, `Piano.cpp`, `StruckKeys.cpp`, `Choir.cpp`, `Engine.cpp`) that pluck position (`sin(nπβ)/n`), palm muting (`damp`), bow stick-slip and zero-at-50% speed (`posZ`), sympathetic violin open strings (`Engine.cpp:1139`), trumpet nonlinear wave steepening, straight mute (`25..45%`) and stopped horn (`>85%`), low-register clarinet odd harmonics (`C4..G4`), piano hammer felt hardness, marimba resonator tubes (`posZ`), and choir vowel/size formants genuinely work as described.
- **Acoustics percentage boundaries**: Every `ac_range` target matches its percentage wording (`0..31` = `0–24%`, `96..127` = `76–100%`, `102..127` = `80–100%`, `115..127` = `91–100%`) except Finding 14 (`acoustics-bowed.spl:17`).
- **Production compressor & EQ math**: `production-room.js` `ratioOf`, `attackOf`, and `compThresh` formulas match `ui/spl/effects/dynamics/compressor.spl:18-20` and `src/stellate88/Insert.h:40-42` exactly; `M.eqDb`, `M.eqMidHz`, and `M.eqCurve` are shared cleanly across `model.js` and the production surface; `listenPlain()` cleans up bypass/mono/solo on step change and close.
- **Core production lesson sequence**: `mix -> prod-gain -> prod-eq -> prod-dynamics -> prod-space -> prod-master` is a sound mixing progression.

### What I Could Not Check
- **Live audio rendering and listening**: I did not boot the browser/WASM engine, so I could not judge by ear how audible sympathetic open strings are at `breath = 92`, how completely clarinet chokes at `posY = 124`, or exact perceived loudness jumps on the 4-track production loop.
- **Visual CSS styling, layout, and contrast**: I checked the generated SVG coordinates and DOM attributes statically, not rendered pixels in a browser.
- **Step-by-step scripts of the other ~155 lessons in `LEARN_ORDER`**: For curriculum placement I read every studio's `@title`, `@about`, surface/setup headers, and tutorial files, not the internal steps of all 155 non-acoustics/non-production lessons.

**NOT READY**
