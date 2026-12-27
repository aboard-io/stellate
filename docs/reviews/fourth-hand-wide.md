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