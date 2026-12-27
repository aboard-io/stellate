# The wide Fourth Hand read a second time


## Reader 1

## 1. The two previous reviews

A and B refer to the first and second readers in `build/review2/first.md`.

| Finding | Verdict | What I found |
|---|---|---|
| A1. Runaway gear ratios | Partly | The original runaway train is bounded. Changing a clutch can still admit an excessive ratio. |
| A2. Old saved machines | Not a fault | Migration is outside the requirements. |
| A3. Pattern shortened by an unrelated edit | Mended | The 96-step reproduction passes. Excess notes survive ordinary edits. |
| A4. Hammer tap freezes the page | Mended | Measured 1.4–4.7 ms on Lullaby and 2.9–3.0 ms on A beat. |
| A5. Overlapping posted notes | Mended | The later C4 sounded through step 11 and ended by 13. |
| A6. Edits leave instruments sounding | Partly | Board changes and clearing steps work. Removing a sounding bellows still leaves it playing. |
| A7. Posted durations behind a clutch | Mended | Both bellows and box released at the measured wheel position. |
| A8. Chord agreement | Partly | The two-scene test produces 63, 60, 63, 60. Release-time snapping and printing still differ. |
| A9. Preview dependencies | Partly | Samples, cards, recordings and song resources are supplied. Loading can overwrite subsequent edits. |
| A10. Wheel jumps during reconstruction | Mended | Measured 10.40 → 10.43 sixteenths of debt, with unchanged angle. |
| A11. Stacked gears | Mended | Topmost selection and repeated-tap cycling are implemented. |
| A12. Rod routing | Partly | Routes survive expansion. Some still reach silent or incorrect destinations. |
| A13. Miss prediction on audio thread | Partly | Moved to the worker. Its cache can retain an obsolete prediction. |
| A14. Cancelled winding | Mended | Winding state is restored and plate capture loss cancels the hold. |
| A15. New instrument takes two undos | Mended | Verified one Undo removes both assignment and track. |
| B1. Rod source and destinations | Partly | Per-machine values work. Other tracks still inherit the first rod and hide its chip. |
| B2. Fast and soft hammers | Not mended | Reproduced missing strikes and found repeated strikes from one step. |
| B3. Drum pads | Not mended | Verified the kick reaches pad 5. |
| B4. Intermittent-drive durations | Partly | Playback works. Write notes still calculates the wrong lengths. |
| B5. Overlap and live crank | Partly | Overlap works. The live crank still loses the opening note. |
| B6. Unstable drum rotation | Not mended | Reproduced at 16 kHz. |
| B7. Pointer capture and cancelled studs | Partly | Plate and palette improved. Step row and stud cancellation remain. |
| B8. Use on Voice | Not mended | Wrong machine, missing pins and false Edited badge remain possible. |
| B9. Bellows physics | Not mended | Confirmed sustained airflow through three stationary bars. |
| B10. Clutch, friction and adder physics | Partly | Removed average-rate note lengths. Abrupt engagement, missing friction and signed cam lead remain. |
| B11. Invisible step borders | Not mended | The CSS specificity conflict remains, visible in the new screenshot. |
| B12. Card clipping and touch scrolling | Partly | Folding and footer visibility work. The expanded card and step gestures still obstruct editing. |
| B13. Discoverability and dragging | Partly | Better hint, weight position and track explanation. Weight hit area, duplicate ghosts, placement tooltip and chain dragging remain. |
| B14. Shared editor, tuning and presets | Not mended | Custom list, inaccessible bellows lengths, duplicated twelve-tone snapping and no Step wheel start remain. |

## 2–3. Remaining and new findings, worst first

1. **Removing a bellows can leave a permanent chord.**  
   `src/stellate88/FourthHand.cpp:389–404,631`  
   Start empty, add the default bellows, play and remove it during its breath. I measured −30.1 dB before removal and **−29.3 dB five seconds later**. Clearing its steps instead reached −120 dB. The replacement slot has the same default pitch and voice count, and the cleanup checks the previous works. The removed reed retains its target. Disconnecting the bellows also reproduced the drone.

2. **Use on Voice can install a completely different machine.**  
   `ui/surface.js:583–589`, `ui/browse.js:327,403`, `ui/os/core/hosts.js:39–44`  
   The Fourth Hand's current state is missing from this mounting path. With A beat open, running the resulting studio command on an empty voice installed **Lullaby with zero pins and Edited already showing**. Supplying the state directly also retains self-assignments, which the engine discards. This is the prominent song-transfer button on both screen sizes.

3. **A slow instrument load can undo subsequent edits in the sound alone.**  
   `ui/os/core/fourth-player.js:60–74`  
   I delayed the resource loader, assigned an instrument, then changed Board from 50 to 17. The engine received `setValues(17)` followed by the delayed `setSong` containing 50. The document still said 17. Ordinary edits do not invalidate the pending full-song submission. The same race applies to notes and mechanical settings.

4. **Drum assignment and Write notes play the wrong pads.**  
   `ui/os/core/lab-fourth.js:316–320`, `ui/os/app/lab-fourth.js:51,84`, `src/stellate88/Hands.cpp:58–64`, `src/stellate88/Model.h:1021–1028`  
   Muting pad 1 left the assigned kick at −18.8 dB. Muting pad 5 silenced it. Printing A beat produced kick, snare and closed hat on pads 5, 7 and 3. The open hat and snare both reach pad 7. The existing command test actually asserts the erroneous note numbers.

5. **A roll can produce extra hits as well as none.**  
   `src/stellate88/fourth/Train.h:420–437,495–503,583–592`  
   With all 16 steps at velocity 95, eight teeth and spring 100, I counted **42 strikes for 32 steps**. The step intended for 20.5 struck five times. At velocity 127 there were zero strikes. Sixteen teeth and spring zero gave one strike at 95 and none at 127. The falling hammer can be caught again, and its previous throw remains eligible for another impact.

6. **A high drum pitch still grows dangerously loud at a lower sample rate.**  
   `src/stellate88/fourth/Steel.h:200–212`, `ui/os/core/lab-fourth.js:205`  
   A single 4000 Hz kick at 16 kHz measured −7.6 dB initially and **−4.5 dB from 200–500 ms**. At 48 kHz the latter interval was −101.3 dB. The approximate rotation still amplifies the modes. The new shell and noise treatment does not correct that calculation.

7. **Clear and Put back its notes fail on a busy pattern.**  
   `ui/os/core/lab-fourth.js:49–60,160–174,341–350`  
   I gave a hosted box 140 notes. Clear left 12 playable notes. Undo followed by restoration produced 32 notes instead of the original 20, with Edited still showing. The preservation repair appends previously excluded notes, which then become eligible pins on the next read. Explicit replacement needs separate handling from an unrelated edit.

8. **Writing the machine still changes the music.**  
   `ui/os/app/lab-fourth.js:76–85`, `src/stellate88/FourthHand.cpp:526–537`  
   A clutch-driven bellows opened at 2.046 and closed at 6.008. Its written note lasted **16 steps instead of four**. The equivalent four-step box note was written as two. Printing ignores closure events and rounds the chord lookup to a step. Playback also retains the intended chord for delays of up to a quarter-step.

9. **Rod connections can point at the wrong effect.**  
   `ui/os/core/host-studios.js:38–45`, `ui/mod-bar.js:40–59`, `src/stellate88/Process.cpp:1228–1235`  
   I placed a filter in insert 2 with insert 1 empty. Expansion put the filter in slot 2 behind the machine, but rewrote its modulation destination to **INSERT 3 P1**. Empty slots are compacted while destinations are simply incremented. Cutoff on the machine's own silent patch also remains an ineffective destination.

10. **The Hammer card still makes ordinary editing difficult on a phone.**  
    `ui/fourth-hand.css:40–56,81–85`, `ui/kit/step-row.js:34–57`, `ui/kit/step-row.css:2–3`, `ui/kit/plain.css:14`  
    In the new 390×844 picture, the expanded card leaves about 144 px of exposed bench and ends before the step row even begins. Scrolling over that row can paint notes or alter velocity. At 1440×900 the card still cuts through Pitch, and empty step boundaries remain invisible. Folding helps considerably, but the editing problem survives.

## Verification

**Ran**

- All 16 focused Fourth Hand command tests, both tooth tests and all 12 Fourth Hand engine tests passed.
- Additional in-memory probes for placement latency, ratio limits, pattern preservation, restoration, mounting, Undo, Rod expansion and delayed resource loading.
- Playback and event probes for bellows removal, clutch durations, holding a wheel through an edit, hammer rolls, drum pad muting, live crank, printing and drum stability at 16 and 48 kHz.

I used the separate `build/all` WASM build that became available during review. Its results match the revised engine tests. I did not use the intentionally stale committed engine to judge the repairs.

**Read only**

The relevant commit history and source diff, native tests, browser gesture tests, CSS and updated desk and phone screenshots. I did not launch a browser, test physical touch hardware, rebuild the engine or listen to the revised recordings. The listener's concerns about timbre and musical repetition therefore remain unverified.

No files changed.

**NOT READY**