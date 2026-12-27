# Fifth-round review

**MORTAR is close, but I would not sign it off. SAWMILL and CAMSHAFT both need another sound and interaction pass.** The most consequential faults are in transport handling, changing settings during playback, and what survives when processing stops.

I read the supplied engine, faces, presets, tests, specifications and screenshots. I changed nothing and ran no builds or tests. The findings below are from tracing the code, with calculated timing examples where possible. I have marked cases that depend on code outside the supplied folder.

## 1. What the owner will notice first

### 1. All three — the browser build is behind the effects

`docs/SAWMILL.md:72–76`, `docs/CAMSHAFT.md:79–81`, `docs/MORTAR.md:128–133`

All three documents say the browser engine needs rebuilding before the effects can sound. SAWMILL's browser test supplies artificial meter readings.

If those notes still describe the installed build, the first experience is a working-looking effect that does nothing to the music. The browser binary is outside this review folder, so I cannot establish whether somebody has since rebuilt it.

### 2. SAWMILL — a stopped song can leave Repeat now stuck

`engine/Sawmill.cpp:155–176,201–215,400–420`  
`face/fx-sawmill.js:244–254`, `face/fx-face.js:159–177,622–638`

Hold **Repeat now**, stop the song, then release with **Lets go → At end**.

The sound never examines `c.running`. With a stationary transport and zero increment, it substitutes an increment of `1e-7`, but starts each block again at the supplied position. An outstanding end can therefore remain due indefinitely.

There is a second problem. The button writes an ordinary song parameter. Its release depends on pointer, keyboard or blur events and a local gesture ID. The face's teardown does not release HOLD. A replacement face finding HOLD already on cannot acquire that ID by pressing the button.

The result can be a stuck repeat, silence after the current voice closes, or an unexpected repeat when playback resumes. Whether transport stop independently clears that parameter is outside this folder. Neither the button nor the effect guarantees it.

This also puts the unrecorded performance gesture at risk of entering the song or Undo history, against `docs/PLUGIN-STANDARD.md:26`.

### 3. CAMSHAFT — playing a keyboard with the transport stopped can produce a stationary pattern

`docs/CAMSHAFT.md:48–51`  
`engine/Camshaft.cpp:223–243,314–317`  
`engine/Insert.h:35–36`, `engine/Insert.cpp:577–584`

The specification promises an independent clock when stopped. CAMSHAFT has no such clock in the supplied implementation. It takes position and increment directly from the context, without checking whether transport is running.

With a stationary clock, a held chord stays on one step. Depending on that step, the musician gets a held sound, a closed gate or a fixed filter.

There is also a numerical defect in Bend mode. At zero increment, line 316 substitutes a trillion samples per sixteenth. Line 333 can convert the resulting ramp length to an out-of-range `int`.

This is conditional on the caller supplying a stationary clock. The engine that constructs that clock is missing. The test helper advances the clock even when `running` is false (`tests/camshaft.cpp:49–58`), so it cannot establish the promised behavior.

### 4. SAWMILL — changing the number of slices can move the entire pattern off the beat

`engine/Sawmill.cpp:158–160,335–338,367–384`

Start with 16 slices. Change to eight while the current slice begins on an odd sixteenth.

The effect retains `step.line` and potentially an already prepared next slice. It adds the new two-sixteenth spacing to the old odd position. Subsequent cuts fall on 3, 5, 7 and so on, instead of 2, 4, 6.

The musician hears the rearranged beat displaced by a sixteenth, potentially for the rest of playback. Changing the slice count needs to establish the new grid position again.

The reverse change can also play a slice prepared under the previous setting.

### 5. CAMSHAFT — a tap on a grey repeat edits a different step from a drag

`face/fx-camshaft.js:79–99,153–180`

Select the starter's five-step Filter lane on desktop. Tap its sixth displayed cell, then try dragging that same cell.

A drag writes `row[k % len]`. A tap writes `row[k0]`. The sixth displayed cell represents the first step again, but a tap changes the stored sixth step, which the five-step lane does not play.

The visible pattern appears unresponsive. Lengthening it later reveals an unexplained edit.

A related fault exists on tied steps. Editing the continuation changes its stored value, while the engine uses the first step's value throughout the tie (`engine/Camshaft.cpp:281–288`). The face gives no indication that the edit will be inaudible until the tie is removed.

### 6. MORTAR — the old kick can come back when Mix is raised

`engine/Insert.cpp:572–574`  
`engine/FxLib.h:60–61`  
`engine/Mortar.cpp:188–193,224–226,395–400`  
`tests/mortar.cpp:65–72`

Set Under high and Ring to four seconds. Strike a kick, bring Mix to zero, wait several seconds, then bring Mix back.

Once the wet fade finishes, Insert stops calling the effect and calls `missed()`. MORTAR inherits the empty implementation. The resonator, compression and followers have stopped advancing too.

The old low note can consequently resume long after it should have died. A fully bypassed slot has a similar risk at `engine/Insert.cpp:426–432`.

CAMSHAFT explicitly handles missed processing. MORTAR does not. Its existing test checks reaching silence at Mix zero, without subsequently raising Mix.

**This alone keeps MORTAR from being finished.**

## 2. The shared clock and the grid

### 7. SAWMILL and CAMSHAFT disagree about where a loop starts

`engine/Tempo.h:68–79`  
`engine/Insert.cpp:577–584`  
`engine/Sawmill.cpp:201–212,235–242`  
`engine/Camshaft.cpp:223–238`

The new joint is incomplete.

`SongGrid::place()` subtracts `from`, then wraps the elapsed position and adds `start`. CAMSHAFT uses that function. SAWMILL receives `start` and `length`, loses `from`, and calculates its own remainder from the absolute transport position.

For example, with positions expressed in sixteenths:

| Value | Position |
|---|---:|
| Transport origin | 16 |
| Song loop start | 32 |
| Loop length | 32 |
| Current transport position | 16 |
| CAMSHAFT's song position at that instant | 32 |
| SAWMILL's song position | 48 |

A two-bar fill can occur a bar away from the gate pattern intended to accompany it.

The same disagreement exists without a loop whenever the transport and song origins differ. The included tests use a zero transport origin in their direct loop fixtures (`tests/sawmill.cpp:143–151`, `tests/camshaft.cpp:107–117`).

### 8. Both effects — latency compensation is wrong across a tempo change

`engine/Sawmill.cpp:201–209`  
`engine/Camshaft.cpp:225–227`  
`engine/Tempo.h:128–135`

Both convert upstream latency into musical distance using the **current** tempo. The audio arriving now may have entered that upstream effect at a different tempo.

At 48 kHz, with 1,000 samples of upstream latency, a change from 120 to 60 BPM produces an immediate positional error of approximately 0.083 sixteenths. That is about 21 ms at the new tempo.

SAWMILL treats a discrepancy over 0.05 as a jump, so this perfectly ordinary tempo change can cancel a run and discard its history. CAMSHAFT can re-enter a step early or late.

The tests establish steady-tempo latency compensation and changing-tempo timing separately. They never combine them.

### 9. SAWMILL — slowing down during a repeat can leave a hole

`engine/Sawmill.cpp:284–296,347–365,476–488,575`  
`tests/sawmill.cpp:116–124`

The next repeat is scheduled in musical time. The current voice's closing time is fixed in samples when it opens.

Take a quarter-note repeat at 120 BPM. Halfway through that repeat, change to 60 BPM. The next grid line is now approximately 750 ms after the repeat began. Its voice still closes at approximately 500 ms.

At full Gate and Mix, that leaves nearly **250 ms of missing sound** before the next seam.

The tempo test checks where repeated material starts. It does not check whether the material continues until the following cut.

### 10. Both effects — a bar is always four quarters

`engine/Tempo.h:70–79`  
`engine/Sawmill.cpp:25–28,236–242,299–322,335–338,532`  
`engine/Camshaft.cpp:259–260`  
`face/fx-sawmill.js:59–69`

There is no bar length in `SongGrid`. SAWMILL hard-codes 16 sixteenths for its capture, slices, display, manual grid and automatic intervals. CAMSHAFT uses 16 for its Dice again periods.

In 3/4, a SAWMILL **1 bar** lasts four beats. Sixteen slices span four beats. A three-beat loop advances through the slice pattern instead of returning to its first slice each pass. CAMSHAFT's **Dice again → 1 bar** repeats after four beats too.

Independent lane lengths in CAMSHAFT are useful and should remain independent. The controls explicitly labelled in bars need the song's actual bar length.

### 11. SAWMILL — swing is absent from the cut grid

`engine/Insert.cpp:580–583`  
`engine/Sawmill.cpp:238–242,265–273,335–338`  
`engine/Tempo.h:51–65`

Only CAMSHAFT receives the complete grid. SAWMILL has no access to the song's swing or track shuffle.

At 120 BPM and 66% sixteenth swing, an offbeat can arrive about 40 ms after its straight position. SAWMILL still cuts on the straight line. Find the hit searches for early attacks, so it cannot generally recover that delayed attack.

A swung break therefore loses some of its feel when sliced or repeated. A producer needs a clearly stated straight-grid option or the ability to follow the song's groove.

### 12. SAWMILL — starting in the middle of a dotted run changes its rhythm

`engine/Sawmill.cpp:227–242,275–282`  
`face/sawmill.spl:444`

The preset **A hit behind the hit** uses an eighth dotted piece, three sixteenths long, beginning eight sixteenths into the bar.

Played through, its piece boundaries are 8, 11, 14. Start playback at 8.5 and the recovery code chooses the next multiple of three measured from the bar's beginning, which is 9. The recovered repeats consequently fall at 12 and 15.

The fill is a sixteenth late compared with playing through or exporting from the beginning.

The existing middle-start test uses a size that divides the bar and starts at zero offset.

### 13. SAWMILL — a long run can cross the loop seam with the previous pass's material

`engine/Sawmill.cpp:341–365,386–396`

Set an automatic run to begin on beat four and continue for half a bar. Loop one bar.

The scheduler considers subsequent successful triggers when deciding the run's end. It does not independently schedule a boundary at the loop wrap. The existing run can continue over the new downbeat, replaying the previous bar's capture.

Continuing a deliberately held repeat over a loop can be desirable. An automatic pattern that changes the loop's opening on subsequent passes needs a defined rule. The present tests exercise runs contained within their loops.

## 3. Sound, seams and changing parameters

### 14. CAMSHAFT — turning one setting can prevent another lane from reaching its value

`engine/Camshaft.cpp:40–50,216–243,314–339`

Every parameter change sets `turned`. That calls `arrive()` again, and an ordinary untied step starts its ramp again, even if its target has not changed.

Try a long Level fall while continuously moving Output or automating an unrelated parameter.

With a 600 ms fall, 48 kHz and updates every 128 samples, restarting the smooth curve each block leaves approximately **99.98% of the original level after 600 ms**, assuming the same closing target throughout.

The musician hears a gate that refuses to close. Changing the automation update interval or render block size can also change the result.

### 15. CAMSHAFT — glides can overshoot during a tempo ramp

`engine/Camshaft.cpp:47–49,316,334–337,375–383`

The glide slope is calculated from the tempo when the step begins. It then advances by samples until the musical boundary arrives.

A gradual slowdown lengthens the step without correcting the slope. A glide from zero to full Level can pass full Level. Echo and Room sends can exceed their intended values too.

A gradual acceleration has the opposite effect. The glide ends early and has to catch up at the next step.

The changing-tempo test uses gates, without glides.

### 16. SAWMILL — reversed slices read across their boundary

`engine/Sawmill.cpp:428–435,483–489,511–519`  
`tests/sawmill.cpp:172–174`

For a reversed piece, the starting position subtracts the seam lead and then subtracts it again through `dt + g`.

At normal speed, with the default seam and no unusually early hit, that places the reversed head approximately 333 samples, or 6.9 ms at 48 kHz, inside the requested end when the grid line arrives.

The reverse misses the very end of the requested material and can reach into the preceding slice before yielding to the next voice. On adjacent drum hits that can sound like an extra click or an unwanted fragment of another drum.

The backwards test actively searches offsets as far back as 500 samples and checks only the middle of the slice. It accepts this displacement.

### 17. SAWMILL — Hold a bar changes length with sample rate

`engine/Sawmill.cpp:38,69,263,405–408`  
`docs/SAWMILL.md:59`, `face/sawmill.spl:431`

The usable duration is reduced again to 90% of `longest()`, and `beatFits()` halves anything that exceeds it.

| Sample rate | Effective maximum | Hold a bar at 48 BPM |
|---|---:|---:|
| 44.1 kHz | 5.260 s | 5 s |
| 48 kHz | 4.825 s | 2.5 s |
| 96 kHz | 4.825 s | 2.5 s |
| 192 kHz | 4.825 s | 2.5 s |

That is a different rhythm when exporting at another rate. The advertised bar at 45 BPM also fails this effective limit at 48 kHz.

The face continues drawing the requested length.

### 18. SAWMILL — a long hold loses its source position

`engine/Sawmill.cpp:180,214–217,244–250,286,523–530,562–566`

The audio ring can stop writing to protect a held recording. Its separate record of musical positions continues overwriting entries.

After 1,024 remembered lines, approximately 2⅔ bars, the original source position is gone. `sampleOf()` then estimates it from the current tempo.

At a steady tempo the estimate happens to work. Change tempo after that point and the repeat can move to different material or fall outside the valid recording and go silent.

There is a related recovery fault. A non-bar jump while writing is suspended clears the run without necessarily restarting recording (`219–226,424`). The next capture can be missing.

The 20-second hold test uses a constant tempo (`tests/sawmill.cpp:247–251`).

### 19. CAMSHAFT — shortening a lane can leave an invisible effect running

`engine/Camshaft.h:22–24`  
`engine/Camshaft.cpp:261–264,281–288,320–331`

Write a Level row containing two rests followed by a full step. Shorten its length to two.

`Rows::has()` considers all 32 saved steps. The hidden third step keeps the lane active, while playback only encounters the two rests. At full amount the lane closes the sound.

An otherwise identical lane containing only two rests is inactive and passes the sound.

The same discrepancy can keep a filter engaged because of a hidden step. It contradicts the stated behavior that the saved remainder does not play (`docs/CAMSHAFT.md:44`).

## 4. What the producer sees

### 20. SAWMILL — the picture can tell a different story from the sound

`face/fx-sawmill.js:59–69,155–193,215–228`  
`engine/Sawmill.cpp:139–153,299–324`

The lower waveform is reconstructed from input peaks and settings. It does not show the actual result of the dice, a missing previous bar, tape stop, filtering or the actual evolving run. A held repeat can also be drawn with the automatic run's position and duration.

In **Loose bar**, for example, the numbered sequence can remain unchanged while the engine chooses different slices.

After meter readings expire, the retained peak history can remain on the canvas. `reset()` only clears the row reference.

The distinction between a measured recording and a prediction matters particularly here. A producer rearranging a break needs to know which slice actually played. The standard requires separate, honest labels for measured and settings-derived pictures (`docs/PLUGIN-STANDARD.md:128–140`).

### 21. SAWMILL — the important controls fall below the desktop edge

`pictures/desk-each.jpg`, `pictures/desk-slices.jpg`, `pictures/phone-each.jpg`  
`face/fx-sawmill.js:263–280`, `face/fx-face.css:43,262,283–286,324`

On the supplied desktop, Piece, Mix and the slice-count selector are cut through at the bottom. In Each repeat, the direction control consumes the remaining space above them.

The body scrolls, so the controls are reachable. The problem is that changing the size of the repeat, its most frequent operation, requires leaving the visible group of controls.

The phone has a second difficulty. Eight closely packed numbered slices occupy each row. In `pictures/phone-slices.jpg`, the hold message covers several destination cells while the musician is trying to place a slice.

**Shuffle** is also misleading. It means random slice substitution, reversal, attenuation or omission, rather than rhythmic shuffle (`face/sawmill.spl:151–152`, `engine/Sawmill.cpp:306–313`).

### 22. CAMSHAFT — the pitch range, units and keyboard controls disagree

`pictures/phone-pitch.jpg`  
`face/fx-camshaft.js:17,34,71,82–89,106–118,131,170,178–180`

- The engine and keyboard allow ±24. Drawing with a finger or mouse only reaches ±12, and the picture clips larger values to the same height.
- Pitch values such as `+7` have no unit. In key mode that value counts scale steps. In Semitone mode it counts semitones. Those are very different intervals.
- Steps, Chance, Tie and Glide use a radio group with only the selected button in the tab order and no arrow-key handler for changing mode.
- Step editing has no numeric entry. Chance cannot be edited down to zero, although the engine accepts zero.
- The slim phone layout overrides the coarse-pointer switch width back to 36 px (`face/fx-face.css:254–256`), below the 44 px requirement.

The five-step lane in `pictures/phone-narrow.jpg` also reserves a completely empty second editing row. At that width its individual cells are about 37 px wide.

### 23. MORTAR — the picture still lacks a readable level scale

`pictures/mortar-desk.jpg`, `pictures/mortar-phone.jpg`  
`face/fx-mortar.js:55–56,85–94,113–120`

The time axis is clear. The upper graph uses decibels, the lower graph uses a linear proportion of the hit, and Glue uses a separate 12 dB range. None of those vertical scales is marked.

The screenshot also shows Note **G1** while the sounding note in the legend is **D1**. That follows the In key setting correctly (`engine/Mortar.cpp:263–268`). The face needs to distinguish the requested note from the sounding note more explicitly.

MORTAR's arrangement is otherwise the strongest of the three. I would retain its broad layout.

All three custom boards also hide the shared More button (`face/fx-face.js:502–508`) and expose substantially more than the standard's six settings (`docs/PLUGIN-STANDARD.md:97,107`).

## 5. Audio-thread and integration risks

### 24. CAMSHAFT — provisioning can report ready before the effect is ready

`engine/Camshaft.cpp:187–201,216–222`  
`engine/Insert.cpp:105–108,190–202`

The `asked` flag becomes true before allocation and preparation finish. `provided()` tests that flag. A concurrent readiness check can therefore approve a slot while its pitch, echo or room processor is still being constructed.

The release/acquire publication of the finished pointers is sound. I found no path here that dereferences a half-constructed processor. The observable risk is a temporarily missing lane or a different first attack, depending on when the audio thread picks up the pointer.

There is also a sample-rate change window. `prepare()` updates the processors already owned by CAMSHAFT, but leaves processors waiting in `newBend`, `newEcho` and `newRoom` at the old rate. A queued processor adopted afterwards can run with incorrect timing.

### 25. SAWMILL — the cost estimate misses expensive manual repeats in Slices mode

`engine/Sawmill.cpp:55–63,275–296,511–519`  
`face/fx-sawmill.js:244–254,264–280`

In Slices mode, the cost calculation examines slice pitches and directions. It returns without considering the manual repeat's Pitch, Turn or Tape stop controls.

A straight pattern can consequently be priced at 24 while the user holds an upward-pitched repeat that would otherwise be priced at 400.

That matters on a busy browser session. The budget can admit considerably more processing than the audio thread can sustain.

### 26. SAWMILL — large synchronous work remains in the callback

`engine/Sawmill.cpp:124–136,437–455`  
`engine/Insert.cpp:352,558–565`

A dirty reset clears the entire recording ring. At 192 kHz this is 8 MiB in one operation. An effect change can reach that reset from processing.

Find the hit may also examine approximately 35 ms of stereo audio on each side of a seam, concentrated in the block that prepares it. At 192 kHz that is up to 13,440 stereo sample positions across the two searches.

Both operations are bounded. Their worst-case callback cost needs measurement, particularly with several instances changing together. The published average costs do not establish that the callback deadline survives.

I found no direct heap allocation or explicit lock in the ordinary processing loops of these three effects, and no confirmed physical out-of-bounds access in the supplied normal block path. SAWMILL's logical recording boundaries deserve attention independently of its masked array indices.

## 6. What is missing in use

These are product gaps I would address alongside the faults.

| Effect | What a producer will reach for |
|---|---|
| SAWMILL | Audition a source slice before assigning it, a clear indication of captured versus unavailable material, a visible live repeat length, and an unmistakable way to cancel a held repeat. |
| CAMSHAFT | Copy, rotate, reverse and duplicate a lane, enter an exact step value, and distinguish the lane's stored pitch value from the interval actually played. |
| MORTAR | A readable gain-reduction value, a clearer indication of the sounding low note, and a way to audition the added low component independently. |

The highest-value additional tests would combine tempo changes with upstream latency, loop wraps during active runs, stopped transport with held controls, live slice-count changes, long holds through tempo changes, automation during long ramps, and returning from zero Mix during a ringing kick. Those are precisely the combinations the current isolated checks leave open.

Under the supplied standard, an outstanding fault stops acceptance (`docs/PLUGIN-STANDARD.md:229`). MORTAR needs a smaller correction and verification round. The other two need substantive timing and interaction work before listening sign-off.

**MORTAR — NOT READY**  
**SAWMILL — NOT READY**  
**CAMSHAFT — NOT READY**