# The wide Fourth Hand: what its readers and listeners found

## A reader
**I would hold this branch.** The wider bench is convincing, and the basic movement works. I reproduced faults that lose saved music, interrupt playback, leave notes sounding, and make an ordinary tap look like a frozen application.

## Findings, worst first

1. **A legal gear train can hang the audio thread.** `src/stellate88/FourthHand.cpp:389–402`, `src/stellate88/fourth/Train.h:94–116`. I built an accepted 18-part machine with eight successive 64:8 compound stages. Its box turns 2,097,152 times per sixteenth. Starting or seeking asks `jump()` to examine roughly 235 million pins for that four-pin box. Larger accepted trains exceed the range of the WASM integer counters. Bound the effective ratios and the work per audio block. Reject impossible trains before playback.

2. **Existing saved machines lose their music.** `ui/os/core/lab-fourth.js:27,77–89,93–120`. I loaded the previous branch's Lullaby through the new reader. Its 21 pins, two hammer falls and chord cam became ordinary gears. No playable parts remained. Migrate the former `pins` and `cam` representations, preserve the original data where conversion is impossible, and warn about incompatible machines.

3. **An unrelated control can shorten the user's pattern.** `ui/os/core/lab-fourth.js:45–57,134–145`. On a hosted machine, make pattern A 96 steps long and put a note at step 75. The box reads it at 63. Changing the lock then writes a length of 64 back into the song, leaving the actual note outside the pattern. I reproduced this and verified Undo restores 96. The normal editor permits 256 steps and 4,096 notes. Never rewrite its length or discard notes as a side effect of another setting.

4. **A quick tap on Hammer can freeze the interface for seconds.** `ui/fourth-hand.js:338–353`, `ui/os/core/fourth-plate.js:191–212`. I timed the actual `dropIn` search in Node with phone dimensions and nothing selected. Hammer took **3.16 seconds on Lullaby and 11.83 seconds on A beat**. Even Gear took 161–292 ms. Each candidate can perform another exhaustive search, rebuilding the plate repeatedly. Search once, reuse the geometry and bound the work. This could readily be reported as “I can't start it.”

5. **An earlier posted note cuts off a later one.** `src/stellate88/Process.cpp:1213–1218`, `src/stellate88/Hands.cpp:58–80`. Send two C4 pins to a sustaining synth, starting at steps 2 and 4, lasting 4 and 8 steps. At 120 BPM I measured silence by one second, although the second note should last until 1.5 seconds. The release identifies only the destination and pitch. Give posted notes distinct ownership or maintain the appropriate overlapping-key state.

6. **Editing a running machine can leave the bellows sounding indefinitely.** `src/stellate88/FourthHand.cpp:344–350,515–528`, `src/stellate88/fourth/Train.h:218–228,405–420`. Start a bellows, then change Board during its note or clear its steps. `find()` forgets the outstanding closure, while the reed retains its target. I measured approximately −30 dB after five seconds with no steps left. I also made an entirely disconnected hammer strike by changing Board. Preserve active mechanical state across harmless edits and release removed events explicitly.

7. **Posted bellows ignore the actual motion of their cam.** `src/stellate88/fourth/Train.h:414–419`, `src/stellate88/FourthHand.cpp:492–496`. Put a 16-tooth bellows behind a one-in-four clutch, with a four-step lift starting at step 4. I measured the board opening at 52.042 and closing at 56.010. Its posted note is scheduled for 15.68 sixteenths, nearly four times as long. Post the release when the board closes. The same average-rate calculation affects box durations behind intermittent drives.

8. **Chord lock disagrees with the arrangement.** `ui/os/core/lab-fourth.js:373–387`, `ui/os/core/fourth-player.js:25`, `src/stellate88/Process.cpp:1169–1182`. I made successive one-bar scenes of C minor and F minor. A D pin produced MIDI 63 then 63 in the lab, and 63 then 60 in the song. The preview omits the arrangement and runs in pattern mode. The engine also rounds chord time down to a whole beat, and `FourthHand.cpp:463` uses the intended release time even when the train is held back. Use the song's actual chord at release, including fractional beats.

9. **The preview cannot faithfully play every assigned instrument.** `ui/os/core/fourth-player.js:18–26,48–55`, `ui/os/core/lab-fourth.js:373–387`. The guest receives copied tracks without the song's custom tables and programs. It also never requests the sample library and cards exposed by `ui/web-backend.js:1162–1176`. A basic oscillator works in the tests, but that does not establish that a sampler, sampled kit or custom rack works. Load the destination's dependencies and test each family.

10. **Changing the plate can jerk a wheel out from under a finger.** `src/stellate88/FourthHand.cpp:169–178,428–438,613–617`. I held Lullaby's first wheel for 1.3 seconds and added an unrelated loose gear. In one 128-sample block the reported debt fell from 10.17 to 4.99 sixteenths and the reported wheel angle jumped about 117°. Changing the arbor count reconstructs the movement. Preserve the angles, speeds and hand contact of surviving arbors.

11. **A stacked gear cannot reliably be picked back off.** `ui/fourth-hand.js:281–287,311–315`, `ui/os/core/fourth-plate.js:155–160`. Start empty, mesh one gear, then drop another on its blue centre. The caps coincide. Equal-distance hit tests select the earlier, lower part, and lifting it carries everything above it. Select the topmost cap first and provide a way to choose the underlying layer.

12. **The rod's assignment can exist on screen and disappear before rendering.** `ui/os/core/hosts.js:536–539`, `ui/os/core/host-studios.js:32–39`, `src/stellate88/Process.cpp:1187,1220`. I expanded a hosted Two breaths with a Rod → Cutoff route. The route disappeared. The expansion keeps only mapped rack destinations, and this host declares no slots. The engine also takes a single global value from the first rod. Preserve the route and identify its source machine. Test the resulting modulation in audio.

13. **The miss counter puts expensive work on the sound engine.** `ui/fourth-hand.js:436–443,468`, `ui/web-backend.js:966–1003`, `src/stellate88/FourthHand.cpp:782–795`. Despite the comment, the prediction runs during playback too. On the direct worklet path it allocates and simulates up to eight bars between audio callbacks. I measured 8.6–9.9 ms per warmed prediction on Lullaby and Drifting apart, against 2.67 ms for a 128-sample block at 48 kHz. Move predictions to a separate worker and avoid requesting them during unrelated changes.

14. **Cancelling a wind can still stop the machine.** `ui/fourth-hand.js:43–50,296–300,384–387`. While playing, drag the weight down and put a second finger on the glass before releasing. The shared hold cancels the document edit, but the local `wound` value remains near zero and `hoist` is disabled. The next animation frame can stop playback. Restore the previous winding state on cancellation. Also handle lost pointer capture so a mouse leaving the embedded room cannot leave a brake applied.

15. **Creating and assigning an instrument takes two undos.** `ui/fourth-hand-card.js:52–55`. I ran the two commands behind *A new instrument*. The first Undo removed the assignment and left the new track. The second removed the track. Make creation and assignment a single transaction, including rollback if assignment fails.

## First encounter

**1440 × 900.** The bench and palette are the strongest part. The blue centres need a more direct explanation. I would replace the footer with **“Play or lift the weight. Drag blue centres to mesh. Hold brass to slow.”** Make a disconnected wheel visibly different even after the hand lets go.

**390 × 844.** In the supplied first screen the weight's handle is almost below the visible plate. The hammer card then occupies two-thirds of the stage and hides the footer, including ordinary error messages and the zoom control (`ui/fourth-hand.css:78–83`). Keep the weight reachable, retain feedback, and give the card an obvious collapsed position. Label the two ways into the song **“Add machine”** and **“Write notes.”** Explain that editing the box from the lab creates a track.

## Owner's wishes

| Wish | Verdict | Assessment |
|---|---|---|
| More space, variety, drums, cymbals and visual interest | **Met** | 256 × 128 mm, ten mechanisms, eleven striking bodies. |
| Every instrument assignable | **Partly** | Box, hammer and bellows have routing. Preview dependencies and note lifetimes need work. Rack assignment is absent. |
| One box and a changed badge | **Met** | Enforced for new machines, with restoration and Undo. Older saves need migration. |
| Song scale and chord tools, no chord mechanism | **Partly** | The chord cam is gone. Preview, playback and printed notes can disagree. |
| Fills the desk and works well on a phone | **Partly** | Good use of space. Tap latency, winding and card behaviour remain obstacles. |
| Shared controls, SPL content and ordinary editor | **Partly** | The starts are SPL. Holds, pinch, ranges, menus and the step row are shared. The plain view still implements its own note list at `ui/fourth-hand-card.js:120–144`, and pitch locking is repeated in `ui/os/app/lab-fourth.js:22–38`. |
| Earlier start, wind, reconnect and jerk fault resolved | **Partly** | Engine startup and ordinary remeshing pass. Responsiveness, stacked gears, cancelled winding and live reconstruction remain problematic. |

## Verification

**Ran:** All nine `fourth-hand.test.mjs` tests, both `fourth-teeth.test.mjs` tests, and eight focused Fourth Hand command tests passed. Track movement, removal and ordinary Undo passed. I also ran the targeted geometry, saved-state, timing, modulation and WASM audio checks described above.

**Read only:** Browser gesture behaviour, the supplied screenshots, rack integration, resource loading and audio-thread paths. I found no explicit mutex or heap allocation in the normal movement and sound loop itself. I did not run a browser, rebuild the engine, listen to the output, or test physical touch hardware. The existing browser test uses mouse gestures even at phone size and disables autoplay restrictions.

No files changed.

**NOT READY**

## A blind listener, first order (s1 beat, s2 lullaby, s3 swing, s4 breath, s5 three)
I heard all five files twice, directly as audio. No signal analysis or speech recognition. Times below are approximate, in seconds.

## s1.wav — 7/10

**Sound:** Electronic drum kit with pitched, hollow woodblock or synthetic conga sounds, a kick, snare and ticking hi-hat.

**Good:** Punchy, distinct attacks. The little pitched sounds have personality. The syncopation works, and there's enough space between hits.

**Wrong:**
- **0:00–0:02:** The low drum has a rather abrupt, plastic pop. Very little body follows the initial impact.
- **0:01.6–0:02, 0:03.6–0:04 and repeatedly thereafter:** The rattling snare/hat combination is harsh, with a distinctly synthetic splash of noise.
- **0:04–0:18:** Extremely repetitive. The same attacks, dynamics and short decays become tiresome.
- **0:18:** Abrupt ending.

No obvious continuous background hiss or badly mistuned note. Quite usable as an electronic rhythm loop.

## s2.wav — 8/10

**Sound:** A bell-like electric keyboard, somewhere between a vibraphone, a music box and a plucked synthesizer.

**Good:** The most musical of the five. Lovely rounded lower notes, clear melodic movement and satisfying overlapping resonance. The higher notes sparkle.

**Wrong:**
- **0:00–0:01.5:** There's a faint fuzzy, buzzy quality underneath the sustained lower sound.
- **0:01.2, 0:02.4 and 0:03.6:** Some of the brighter attacks stick out quite sharply against the softer notes.
- **0:03.8–0:04.7, 0:08.6–0:09.5, 0:13.4–0:14.3:** The supporting sound drops away quite suddenly, leaving little exposed, rather thin notes. The transition sounds slightly unnatural.
- **0:05–0:18:** The repeated phrasing and identical articulation give away the programming.

I don't hear a convincingly wrong-pitched note. The slight metallic unevenness sounds more like the instrument's timbre. I'd happily use this one.

## s3.wav — 4/10

**Sound:** Synthetic drum machine, predominantly snare, cymbal/hi-hat and a low thumping drum.

**Good:** Strong pulse. The backbeat is unmistakable, and the low hits have some weight. Could work in deliberately abrasive electronic music.

**Wrong:**
- **0:00 onward:** A very conspicuous fizzy, sizzling noise follows the hits. It sounds like bursts of static.
- **0:00.4–0:01.2, 0:01.6–0:02.4:** The snare has a tinny, tearing rattle. The noise hangs around longer than the useful drum sound.
- **0:04–0:05, 0:08.5–0:09.5, 0:13–0:14:** The additional little hits make the top end particularly messy.
- **Throughout:** Relentlessly mechanical. The cymbal noise dominates, and the individual drum sounds lack depth.
- **0:18:** The noise tail is chopped off.

Much of the hiss appears to belong to the generated percussion itself rather than a constant recording noise. Either way, it's unpleasantly prominent.

## s4.wav — 5/10

**Sound:** Sustained accordion, harmonium or reed-organ-like synthesizer chords, with occasional short, much softer keyboard notes.

**Good:** Substantial, rich chord sound. The lower register has warmth, and the changing harmony is effective. There's an interesting vibrating quality to the reeds.

**Wrong:**
- **0:00–0:03.8:** A coarse, slightly unstable buzz within the chord. It has a beating, almost detuned quality, especially in the lower register.
- **0:03.8–0:04.8:** The big chord stops very abruptly. A little isolated *boop* is left behind before the next chord. Sounds like a stray note.
- **0:04.8–0:08.5:** The higher chord is very nasal, loud and unchanging. It becomes wearing.
- **0:08.5–0:09.5:** Another abrupt release and conspicuous orphaned note.
- **0:13–0:14.4:** Again, an unnatural gap and uneven release.
- **0:17.8–0:18:** Hard cutoff.

The biggest issue is the disconnect between those massive sustained chords and the tiny exposed notes. It sounds unfinished, almost like two keyboard parts whose note releases haven't been coordinated.

## s5.wav — 6/10

**Sound:** Electronic drums layered with tuned metallic percussion, reminiscent of a synthetic marimba or steel pan.

**Good:** Catchy interplay between the low drum and the pitched percussion. The little ringing notes give it more character and musical interest than s3. Fairly compelling groove.

**Wrong:**
- **0:00–0:01:** The opening impact has a brittle, splashy edge. A much quieter metallic note is left ringing behind it.
- **0:01.1–0:02.3:** The snare-like sound is rather papery and rattly. It masks the nicer pitched sounds.
- **0:02.4–0:04.7 and every subsequent repetition:** The little high *ting* sounds thin and disconnected from the main hits. Its level is awkwardly low.
- **0:05–0:18:** Extremely predictable repetition, with very little sense of a player varying the strikes.
- **0:18:** The last percussion tail cuts short.

The metallic ringing is a little odd in pitch, but I wouldn't confidently call it out of tune. The bigger problem is the balance between the harsh drums and the delicate tuned sounds.

## Overall ranking — best first

| Rank | File | Mark | Verdict |
|---:|---|---:|---|
| 1 | **s2.wav** | **8/10** | Most musical, attractive tone |
| 2 | **s1.wav** | **7/10** | Punchy, usable electronic groove |
| 3 | **s5.wav** | **6/10** | Interesting pitched percussion, rough balance |
| 4 | **s4.wav** | **5/10** | Rich sound spoiled by awkward releases and stray notes |
| 5 | **s3.wav** | **4/10** | Harsh, static-like percussion, tiring to hear |

**s2 is the one I'd keep first. s3 is the one I'd replace first.**
## The same in another order (s2 breath, s3 swing, s4 lullaby)
I listened to **s1.wav through s5.wav twice each**, directly as audio. I could hear all five. There was no s6.wav. Times below are approximate, judged by ear.

### s1.wav — 5/10

**Sound:** Electronic percussion, somewhere between a steel drum, a synthetic snare and a little wooden mallet instrument.

**What's good:** The pitched percussion has a pleasant hollow bounce. The little answering notes around 0:01–0:02 give it some character.

**What's wrong:**
- **0:00–0:18:** There's a conspicuous fizzy, rattling sound attached to the main hits. It gets tiresome quickly.
- **0:00.5, 0:01.6 and throughout:** The snare-like sound is thin and papery, with more splash than weight.
- **0:02–0:17:** Almost exactly the same articulation every cycle. Very little sense of somebody playing it.
- **0:17–end:** Ends abruptly on another hit.

Usable for a deliberately artificial percussion loop. Fairly cheap-sounding on its own.

### s2.wav — 3/10

**Sound:** Synthesised accordion, harmonium or reed organ.

**What's good:** The lower chord at 0:00 and 0:09 has some warmth and substantial body. There's a convincing suggestion of vibrating reeds.

**What's wrong:**
- **0:00–0:04 and 0:09–0:13:** A very pronounced buzzy, beating quality. The pitches rub against one another enough to make the tuning uncomfortable.
- **Around 0:04, 0:08.5, 0:13 and 0:17:** The chords shut off very suddenly. Little sense of natural release.
- **Around 0:04.3, 0:08.7 and 0:17.5:** Little isolated electronic plonks poke out in the gaps. They sound like stray notes.
- **0:04.5–0:08.5 and 0:13.5–0:17.5:** The upper chord is particularly nasal, rigid and tiring. Almost like a sustained alarm.

The least musical of the five to my ears. The exposed little notes and abrupt releases make it sound unfinished.

### s3.wav — 4/10

**Sound:** Synthetic drum kit with pitched toms, metallic snares and very splashy electronic cymbals.

**What's good:** More rhythmic force than s1. The changes in drum pitch give it momentum, especially around 0:02–0:04.

**What's wrong:**
- **0:00–0:18:** A broad, scratchy, static-like wash follows practically every main strike. Some is clearly intended as percussion, but there's far too much of it.
- **0:01–0:04:** The overlapping metallic tails make the rhythm sound cluttered and rattly.
- **Around 0:04, 0:08.5, 0:13 and 0:17:** The closely spaced hits have a particularly unpleasant splattering quality.
- **Throughout:** Very rigid attacks, very similar decays. The drums have surprisingly little solid body underneath all that noise.

Energetic, but abrasive. I'd want to replace or substantially soften the noisy layer before using it.

### s4.wav — 8/10

**Sound:** A bell-like electric piano or vibraphone/celesta synth over a soft sustained keyboard backing.

**What's good:** Easily the prettiest sound here. Clear pitches, attractive rounded attacks, a warm background and a nice contrast between the high and low notes. The little descending answers around 0:03–0:04 and 0:07–0:08 work particularly well.

**What's wrong:**
- **0:00, 0:04.3, 0:08.6 and 0:13:** The upper bell attack jumps out rather sharply against the softer backing.
- **Around 0:03–0:04, 0:07.5–0:08.5 and 0:12–0:13:** The backing drops away quite abruptly, leaving the little bell notes exposed. It sounds slightly gated.
- **0:09–0:17:** The repeated note shapes become rather predictable and mechanical.
- **At the end:** I'd like to hear the last notes ring out longer.

No obvious serious hiss, broken notes or nasty tuning problems. This is the one I'd most readily use in an actual piece of music.

### s5.wav — 7/10

**Sound:** A dry electronic drum machine with tuned woodblock or bongo-like notes, a popping kick and a sharp synthetic snare.

**What's good:** Punchy, distinct sounds with good separation. The syncopation works. The little pitched taps around 0:01–0:02 are quite catchy. Much cleaner than s1 and s3.

**What's wrong:**
- **0:00–0:18:** The low hits are very short and plasticky. A little more bass sustain would give them weight.
- **Around 0:01.6, 0:03.8, 0:06, 0:08 and repeatedly thereafter:** The snare accents have a hard, slightly brittle crack.
- **Around 0:02, 0:04, 0:06 and 0:08:** The small ticking sounds are almost excessively short. They verge on sounding like clicks, although they appear rhythmically intentional.
- **0:09–0:17:** The identical attacks and repeated accents become conspicuously programmed.

Good usable electronic percussion. A little sterile, but stylistically coherent. I don't hear a convincing accidental fault here.

## Best to worst

| Rank | File | Score |
|---:|---|---:|
| 1 | **s4.wav** | **8/10** |
| 2 | **s5.wav** | **7/10** |
| 3 | **s1.wav** | **5/10** |
| 4 | **s3.wav** | **4/10** |
| 5 | **s2.wav** | **3/10** |

## A second reader

### Findings (worst first)

1. **The Rod modulates nothing on a Fourth Hand track, is hidden on all other tracks, and is a single global scalar in the engine**
   - Where: `ui/os/core/hosts.js:L520-L523`, `ui/os/core/host-studios.js:L38`, `ui/mod-bar.js:L40-L41`, `ui/mod-bar.js:L59`, `src/stellate88/Process.cpp:L1185-L1219`, `src/stellate88/Mpe.cpp:L454`.
   - What happens: Clicking *Connect to a control* opens the track's Sound panel and lets you drag the Clockwork Rod chip (`src: 30`) onto controls like `CUTOFF` or `VOICE VOLUME`. In `S88Hosts.studios()`, however, `routes` only forwards routes matching `/^RACK (\d+)$/` against `d.slots`, and Fourth Hand defines `slots: []` (verified via `S88Hosts.expand`: every `src: 30` route is stripped to `OFF`). Even if kept, the Fourth Hand track's own synth patch has `level: 0` (sound comes from `inserts[0].fourth`). Meanwhile `mod-bar.js` hides the Rod chip on every other track, while C++ writes only the *first* rodded Fourth Hand's `rod()` into a single `Engine::rod` read by `exprSources` on all tracks—contradicting `docs/FOURTH-HAND-2.md:L112-L113`.
   - What should happen: Either expose real modulatable destinations (or allow the Rod chip on tracks that the Fourth Hand plays / make `rod` per-track or assignable across tracks) and ensure `S88Hosts.expand` preserves Rod routes and actually moves audio.

2. **Fast or low-spring hammer cams silently drop 100% of strikes**
   - Where: `src/stellate88/fourth/Train.h:L290-L310`, `src/stellate88/fourth/Train.h:L437-L446`.
   - What happens: Verified in the WASM engine (`fourthHits`): a 16-step hammer on an 8-tooth gear (32nd-note roll) with default `spring = 100` produces **0 / 32** strikes; a 16-step hammer on a 16-tooth gear with `spring = 0` produces **0 / 16** strikes. Before the falling hammer reaches `0`, the next step's cam ramp (`rise()`) rises above `hammer[c]`, so `if (top > 0 && hammer[c] <= top)` catches the hammer in mid-air and suppresses every impact.
   - What should happen: A falling hammer should either clear a cam whose slope is below the drop point or be allowed a dwell/clearance gap at the start of the ramp so normal 16-step rolls and soft springs still strike.

3. **Hammers assigned to a Drums track (and `fourth.print` drum tracks) strike the wrong pads**
   - Where: `ui/os/core/lab-fourth.js:L51`, `ui/os/core/lab-fourth.js:L302`, `src/stellate88/FourthHand.cpp:L424`, `src/stellate88/Process.cpp:L1216`, `src/stellate88/Engine.cpp:L569`, `src/stellate88/Model.h:L1020-L1027`, `ui/os/app/lab-fourth.js:L53`.
   - What happens: `fourth.plays` defaults a hammer targeting a `mode: 3` drum track to `note = 36` (and clamps `note` to `12..127`), and `fourth.print` writes GM MIDI notes (`36, 38, 42, 56, 76, ...`). But `postOn` → `noteOn` and pattern playback index drum pads by `padOf(note) = note % pads()` (0-based, not `padOfKey(note)`). On an 8- or 16-pad kit, `36` hits **pad 5** (`36 % 8 == 4`, `36 % 16 == 4`) instead of pad 1 (kick); `fourth.print` maps cowbell (`56`) to pad 1 and block (`76`) to pad 5.
   - What should happen: Convert drum-track notes through `padOfKey` when posting (or store/allow 0-based pad indices for drum targets, and write 0-based pad numbers in `fourth.print`).

4. **Posted notes from a Bellows or Music Box behind a Clutch, Step wheel, or Oval gear have wrong duration and ignore `SHUT`**
   - Where: `src/stellate88/fourth/Train.h:L358`, `src/stellate88/fourth/Train.h:L381`, `src/stellate88/FourthHand.cpp:L419-L429`, `src/stellate88/Process.cpp:L1216-L1217`.
   - What happens: Verified in WASM: a 4-step bellows chord behind a 1-of-4 clutch emits `BREATH` at `2.05` and `SHUT` at `6.01` (`3.96` sixteenths), yet Track 0 holds the posted note from `2.06` to **`18.28` (`16.22` sixteenths—4× too long)**. `Train::step` computes `len` from the long-term average `w.rate[arbor]`, and `posts()` schedules a fixed `ev::OFF` at `on + q.len * s16()`, ignoring `SHUT` completely. The same 4× stretch happens to Music Box notes and `fourth.print` bellows notes (`ui/os/app/lab-fourth.js:L80`) behind any non-even link (`ways()`).
   - What should happen: For bellows, track active posted chord keys and post `ev::OFF` on `SHUT` (and on stop/reset/rejoin). For pins behind a `ways()` link, derive `len` from the local speed/slope rather than the long-term average rate.

5. **Overlapping same-pitch posted notes cut each other off; live/MIDI/FreeForm crank keys lose the first block of posted notes**
   - Where: `src/stellate88/Process.cpp:L1197-L1202`, `src/stellate88/Process.cpp:L1216-L1217`, `src/stellate88/Hands.cpp:L58-L75`, `src/stellate88/FourthHand.cpp:L598-L606`.
   - What happens: Both verified in WASM:
     - Posting C4 at step 0 (`len: 8`) and C4 at step 4 (`len: 8`) to Track 0 drops to `0.0000` RMS at `1.0 s` (losing `1.0–1.5 s`) because note 1's `postOff` releases all voices on C4, killing note 2—frequent under `lock: CHORD`.
     - Pressing the crank via `noteOn(t, 0, 100)` (live keyboard, MIDI in, or FreeForm MIDI clip) drops the beat-0 posted note (`0.0000` RMS; only beat 4 sounds) because `fourthAhead` only scans `due[]` and misses `liveQ`, `midi`, and `ffMidiBuf` until `wasHeld` flips on the next block.
   - What should happen: Reference-count or own-tag posted notes so an older `OFF` does not cut off a newer same-pitch `ON`, and inspect `liveQ`/`midi`/`ffMidiBuf` (or track crank note-on/off offsets) in `fourthAhead`.

6. **`Skin::run()` uses a non-unitary rotation that blows up at high drum pitch / lower sample rates**
   - Where: `src/stellate88/fourth/Steel.h:L168-L179`, `ui/os/core/lab-fourth.js:L186`.
   - What happens: The Hammer Pitch slider allows `42–4000 Hz` for Kick and Snare (`Skin`). `Skin::run()` rotates modes by `c = 1 - turn * turn * 0.5, s = turn`, whose magnitude is $\sqrt{1 + \text{turn}^4 / 4} > 1$. Verified in WASM at 16 kHz (one of the engine's supported rates): a single 4000 Hz kick hit grows *louder* after impact (RMS `0.1738` at hit → **`0.5638`, peak `0.8724`** 200–500 ms later) instead of decaying, overwhelming a ringing music box.
   - What should happen: Use true `cos(turn)`/`sin(turn)` (or normalize `(c, s)` / clamp `turn`) in `Skin::run()`, and give drums a realistic pitch range separate from cymbals/bells.

7. **Drags on the plate, palette, and step row never capture the pointer, so dragging off the iframe/glass leaves the UI and audio braking stuck**
   - Where: `ui/fourth-hand.js:L264-L269`, `ui/fourth-hand.js:L350-L353`, `ui/kit/step-row.js:L34-L43` (compare `ui/kit/plain.js:L72`, `ui/kit/labs.js:L110`).
   - What happens: Neither `gesture()` nor `S88StepRow` calls `setPointerCapture(ev.pointerId)`. Because the Fourth Hand room runs inside an iframe (`.fc-studio`), dragging a gear, the weight (right next to the left edge!), a brass wheel, or a stud out of the iframe loses `pointermove`/`pointerup`: `dragging`, `S88Plain.dragging`, and `fourthTouch` braking stay stuck until you click back in or press Escape. Also `stud()` calls `tell(...)` before `gesture()`, so when a second finger cancels the hold, `.fh-value` stays stuck visible.
   - What should happen: Capture the pointer on `ev.currentTarget` (with `try/catch`) inside `gesture()` and `S88StepRow`, and only show `.fh-value` in `stud()` after `gesture()` returns `true`.

8. **Clicking *Use on Voice* (mounting the Lab onto a track) silently breaks parts targeting that track and immediately flags the Music Box as edited**
   - Where: `ui/surface.js:L583-L589`, `ui/os/core/hosts.js:L40-L44`, `ui/os/core/lab-fourth.js:L148-L152`, `src/stellate88/Process.cpp:L1214`, `src/stellate88/FourthHand.cpp:L437-L457`.
   - What happens: Verified via `Hosts.mountOps` + `expand`: if a Lab part plays Track 0 (`voice: 0`) and you click *Use on Voice* (Track 0), `voice: 0` is kept. In the engine, `q.to == t` drops the posted note while `to >= 0` mutes the part's own steel/drum, rendering the part completely silent. In addition, mounting onto a track with existing notes keeps the preset's `came` while `from()` reads the track's pattern, immediately showing the "Edited" badge even before any edit.
   - What should happen: Clear any `voice === t` when mounting Fourth Hand onto track `t`, and either copy the box's notes into `patterns[0]` (like `keep()`) or update `came` when adopting an existing track's pattern.

9. **Bellows clockwork physics is wrong: the falling board drives the gear train forward, and airflow follows the first wheel instead of the bellows**
   - Where: `src/stellate88/fourth/Train.h:L312-L319`, `src/stellate88/fourth/Train.h:L449-L464`, `src/stellate88/FourthHand.cpp:L463`, `src/stellate88/FourthHand.cpp:L477`.
   - What happens: Verified in WASM:
     - During descent (`x >= down`), `lifts()` returns `slope < 0`, so `turns[m.arbor] -= BOARD * slope` adds **positive forward torque**, accelerating the train ahead of the escapement (`owed` swings from `+0.056` while lifting to **`-0.045`** while dropping). A bellows should dissipate that gravitational energy pushing air through the reeds, not motor the train forward.
     - `lifts()` also holds the board motionless at the top (`up = 1`) for the entire sounding duration `[turn, turn + len]`, and `flow` reads `train.speed[0]` instead of the bellows' own air/descent. Verified in WASM: a bellows halted mid-breath behind a 1-of-4 clutch drones at steady full volume (`rms = 0.0336` → `0.0333`) for all 3 stopped bars.
   - What should happen: Only resist the cam on the lifting stroke (`std::max(0., slope)`), let the board descend as air is expelled during the breath, and couple reed `flow` to the bellows' own air reservoir/motion.

10. **Other clockwork physics faults in `Train.h` (`CLUTCH`, mesh friction, zero-rate `ADDER`)**
    - Where: `src/stellate88/fourth/Train.h:L69-L73`, `src/stellate88/fourth/Train.h:L254-L269`, `src/stellate88/fourth/Train.h:L358`, `src/stellate88/FourthHand.cpp:L47`.
    - What happens:
      - `CLUTCH` jumps `slope` discontinuously `0 ↔ 1` into a stiff spring, slamming a stationary output arbor directly onto a spinning driver without slip/engagement ramp.
      - `ADDER`, `CROSS`, `OVAL`, and `CLUTCH` links add **zero** sliding/mesh friction (`WASTE` is only applied to `TEETH` and `CHAIN`).
      - Counter-rotating equal inputs into an `ADDER` (verified: `ka: 0.5, kb: -0.5`, `rate: 0`) hit `std::max(1e-3, w.rate[arbor])`, producing 16,000-sixteenth note lengths if anything triggers, and negative net rates reverse cam `edge()` lead.
    - What should happen: Apply mesh/pin friction (`WASTE`) to `ways()` and `ADDER` links, smooth clutch engagement/release over a short angle, and guard zero/negative `rate` when computing note lengths and cam lead.

11. **The step grid inside the Hammer and Bellows card has invisible cell borders**
    - Where: `ui/kit/plain.css:L14` vs `ui/kit/step-row.css:L3`; visible in `docs/fourth/hammer.jpg`, `docs/fourth/rack.jpg`, `docs/fourth/phone.jpg`.
    - What happens: `.pl button { border: 0 }` (specificity `0,1,1`) beats `.lp-step { border-right/border-bottom: 1px solid ... }` (specificity `0,1,0`) inside `<div class="pl fh">`. Empty steps merge into blank white/grey blocks with only `1`, `5`, `9`, `13` visible, so a first-time user cannot see where steps 2–4 or 6–8 are to tap them.
    - What should happen: Raise specificity in `step-row.css` (or scope `.pl .lp-step`) so cell borders render cleanly inside `.pl`.

12. **Card clipping and touch-scroll hijacking at `390x844` (and clipping at `1440x900`)**
    - Where: `ui/fourth-hand.css:L40-L56`, `ui/fourth-hand.css:L73-L83`, `ui/kit/step-row.js:L34-L43`, `ui/kit/step-row.css:L2-L3`; visible in `docs/fourth/hammer.jpg` and `docs/fourth/phone.jpg`.
    - What happens: At `1440x900`, the Hammer card cuts off *Pitch* mid-slider with *Damping*, *Hammer spring*, *Clear*, and *Remove* hidden below the fold with no scroll indicator. At `390x844`, the top bars + 2-row palette take ~42% of screen height; opening the Hammer card leaves a ~160 px bench slit and shows only the 11 drum buttons + half a step row, hiding *What it plays*, *Teeth*, *Steps*, *Pitch*, and *Remove*. Worse, `S88StepRow` sets `touch-action: none` + `e.preventDefault()` on `pointerdown` without `S88Hold.over`, so swiping vertically over the step row to scroll the card paints steps or alters velocity instead of scrolling.
    - What should happen: Route touch drags on `S88StepRow` inside a scrollable container through `S88Hold.over` (as `S88Plain.valued` does), make the Hammer body picker more compact/collapsible on narrow screens, and compact the phone header/palette so the bench and card remain usable.

13. **First-time user discoverability traps: tiny blue caps, small weight hit area, misleading tooltips, and duplicate song buttons**
    - Where: `ui/fourth-hand.js:L246-L250`, `ui/fourth-hand.js:L285-L308`, `ui/fourth-hand.js:L327-L332`, `ui/fourth-hand-card.js:L76-L82`, `ui/locales/en/studio.ftl:L6797`, `ui/locales/en/studio.ftl:L6853`; visible in `docs/fourth/desk.jpg` and `docs/fourth/phone.jpg`.
    - What happens:
      - `hit()` only moves a part within `r = 2.6 mm` of its blue center cap; dragging the brass gear body brakes/spins it instead, yet the bottom hint (*"Drag a part until its teeth mesh"*) never says to drag the blue cap, and `fourth-do-place-tip` still wrongly says *"The parts it drives move with it"* (they actually stay put).
      - `hit()` uses `r = 4 mm` for the weight even though heavy weights are up to `19 mm` tall (`w.h`), so grabbing the top or bottom of the weight pans the plate instead of winding it.
      - Dragging a 2nd Music Box or Rod from the palette shows a valid white snap ghost and rate readout (`carry()` never checks `Pl.LIMIT[kind]`), then rejects on drop.
      - *Use on Voice* (replaces current track) sits right above *Add to song ▾* (adds a new track) with no explanation of the difference; *Edit notes* from the Lab silently creates a brand-new track whose edits do not affect the Lab.
      - Dragging a Chain's far end (`HANDS.to`) drags all downstream parts with it and silently freezes whenever any downstream part clashes.
    - What should happen: Hit-test the weight's full rectangle (`w.w × w.h`), mention blue caps in the hint and fix `fourth-do-place-tip`, check `Pl.LIMIT[kind]` at the start of `carry()`, and label/clarify *Edit notes* from the Lab and *Use on Voice* vs *Add to song*.

14. **Duplicated note-list editor and 12-TET lock logic (plus `cross` absent from all SPL starts)**
    - Where: `ui/fourth-hand-card.js:L111-L127`, `ui/os/app/lab-fourth.js:L23-L32`, `src/stellate88/FourthHand.cpp:L382-L395`, `ui/os/core/fourth-starts.js`.
    - What happens:
      - Plain view (and a Rack's More view) implements its own raw `<input type="number">` / `<select>` note table (`listed()`), which also omits bellows note length `l` (hardcoding `4` on add with no way to edit it).
      - `drawn()` in `app/lab-fourth.js` and `locked()` in `FourthHand.cpp` re-implement 12-TET scale/chord quantization instead of using `S88Lock` / track locks, ignoring microtonal/non-12-TET scales.
      - While `S88Hold`, `S88Pinch`, `S88Plain.range`/`choice`/`menu`, and the extracted `S88StepRow` are properly shared, none of the 10 SPL presets in `ui/spl/clockworks/` demonstrates the Step wheel (`cross`).
    - What should happen: Reuse `S88Plain.range` / `S88LabKit.stepper` (and expose `l` for bellows) in Plain view, align lock snapping with `S88Lock`, and include a `cross` in at least one SPL start.

---

### Owner's wishes

- **Much more space, broader palette, more drums & cymbals, things to look at; ≤ 10 mechanisms**: **Met** (256×128 mm bench, 10 mechanisms, 11 struck bodies with rich animation; minor note: `cross` is missing from all presets, and fast hammer cams drop hits—#2).
- **All instruments assignable to the workstation's other instruments**: **Partly** (UI, tags, track move/remove remapping, and "New instrument…" work, but drum-track pad indexing is wrong—#3, clutch/bellows posted durations are 4× off—#4, overlapping/live-crank posted notes fail—#5, *Use on Voice* creates silent self-loops—#8, and the Rod modulates nothing on its track—#1).
- **One music box, with a small badge when changed**: **Partly** (1-box limit, badge, and restore work in Lab and Track, but *Use on Voice* triggers a false "Edited" badge immediately—#8, and dragging a 2nd box from the tray shows a misleading valid preview—#13).
- **Limits to scale and chord, reacting to the song's chord tools, no chord mechanism of its own**: **Met** (chord cam retired; `OFF`/`SCALE`/`CHORD` react dynamically to song key/scale/chords; minor: 12-TET only—#14).
- **Fills the space of a desk and works well on a phone**: **Partly** (fills desk well, zoom/pan works, but step-row borders are invisible—#11, card clips & touch-scroll is blocked by `S88StepRow` on phone—#12, and dragging off the iframe freezes—#7).
- **Shared components, content in SPL, ordinary note editor**: **Partly** (`S88Hold`, `S88Pinch`, `S88Plain`, `S88StepRow`, SPL starts in `ui/spl/clockworks/`, and track pattern 0 in the ordinary note editor are in place; Plain/Rack view still uses a custom `<input>` note list—#14, and Lab *Edit notes* silently forks a new track—#13).
- **Earlier fault ("can't start/wind; gears won't reconnect, jerk around")**: **Partly** (Play/weight-wind and `lifted`+`joined` re-meshing with hysteresis work well in tests and probes, including stacked `on:` gears; however, the tiny `4 mm` weight hit circle, `2.6 mm` blue-cap-only gear drag target—#13, and missing `setPointerCapture` off-iframe freeze—#7 still cause frustrating failures by hand).

---

### What was checked

- **Run / computed**:
  - `node tools/fourth-starts.mjs --check`, `node tests/fourth-teeth.test.mjs`, `node tools/test.mjs "/^fourth/"` (13/13 passed), `node tests/fourth-hand.test.mjs` (9/9 passed), `node tests/rack-fourth-whole.test.mjs` (6/6 passed).
  - Targeted headless JS + WASM engine probes testing: `S88Hosts.expand` with Rod routes; `Hosts.mountOps` self-voice & badge; Hammer → Drums track `note=36` vs `note=0`; `Skin` at `hz=4000` across `48 / 44.1 / 22.05 / 16 / 8 kHz`; Bellows on 1-of-4 clutch (posted duration + own reeds during dwell + downward torque `owed`); 16-step fast/low-spring hammer cams (`0/32` and `0/16` strikes); overlapping same-pitch posted notes; stop mid-posted-note (verified clean); live `noteOn` crank first-block posted note; `S88SongSpl` save/reload round-trip (verified clean); `track.move`, `track.remove`, `track.duplicate` voice remapping (verified clean); zero-rate `ADDER`; `S88Doc.provisional().cancel()` listener notification; and `Pl.fit`/`Pl.lifted`/`Pl.joined` reconnection + jitter checks.
- **Read only** (not executed in a live browser or native C++ build):
  - Native C++ test `tests/s88fourth.cpp` (`build/s88fourth` was not present; audio-thread allocation/lock safety was verified by reading `FourthHand.cpp`, `Train.h`, `Steel.h`, `UnitFourth.cpp`, and `Process.cpp`).
  - Browser tests (`tests/browser/fourth-hand.mjs`, `tests/browser/fourth-hand-track.mjs`), screenshots (`docs/fourth/desk.jpg`, `docs/fourth/hammer.jpg`, `docs/fourth/phone.jpg`, `docs/fourth/rack.jpg`), and all UI/CSS/core JS/C++ files in the `origin/next...HEAD` diff.

**NOT READY**
