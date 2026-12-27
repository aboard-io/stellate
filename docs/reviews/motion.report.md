# Code review — The Yard and Visual Lab

**15 findings, worst first.** I used `git grep -l` to find the files and followed their dependencies through the command store, undo history, audio engine, transport and video renderer. I changed nothing.

## Findings

1. **SERIOUS — Visual Lab can overwrite the wrong picture.**  
   `ui/os/app/lab-visuals.js:11,47` · `ui/os/app/film-make.js:143`  
   Generated scenes reuse object IDs such as `shot1`. If someone removes the picture originally opened in the lab, `home()` searches other scenes for that ID. Update then replaces the first match, potentially destroying unrelated work.  
   **Mend.** Remember a stable scene identity alongside the object ID. Refuse an ambiguous match.

2. **SERIOUS — A modulated planet can accumulate balls indefinitely.**  
   `ui/os/core/yard-world.js:65,93–95,102,110`  
   Dropped balls inherit their planet's ID and have `born`, but no `like`. An LFO targeting that planet causes each dropped ball to be rebuilt. The replacement loses `born`, escaping both the 16-beat lifetime and the twelve-ball limit. Physics work grows throughout playback.  
   **Mend.** Exclude loose balls from the structural rebuild path, or preserve their birth time and initialise their comparison value.

3. **SERIOUS — Stop or leaving can fail to silence a pending Yard voice.**  
   `ui/os/core/yard-player.js:35–40,79–85,93–95`  
   Stop invalidates a pending start, but the asynchronous voice creation installs and connects its engine before checking that cancellation. Stop has already missed scheduling its disposal. A pending strum has no cancellation check at all and can sound after leaving. Concurrent first strums can also create competing engines.  
   **Mend.** Share one pending voice creation, check the cancellation generation before installing or sounding it, and dispose abandoned engines immediately.

4. **SERIOUS — Follow can play while stopped or stall at a song loop.**  
   `ui/os/core/yard-player.js:53–65` · `src/stellate88/Process.cpp:2534–2535`  
   With Follow enabled and the transport stopped, `goal()` advances the Yard anyway, contrary to `docs/YARD.md:22`. There is also a one-bar loop failure. In 4/4, a jump from 3.99 beats to zero is smaller than the four-beat reset threshold. The monotonic `Math.max` then holds the Yard near the end of the bar through subsequent passes.  
   **Mend.** Freeze Follow while stopped and explicitly accumulate transport loop wraps independently of the bar-length threshold.

5. **SERIOUS — Notes from one song can be written into another.**  
   `ui/os/core/yard-player.js:71–76,85,98–99` · `ui/os/app/yard.js:12–13,17–21`  
   Stop retains the performance log. Loading a song does not clear it, and `P.forget()` has no caller. Write notes prefers that log over the new song's simulation. The standing-track cache also accepts its previous result solely by track number while warming.  
   **Mend.** Clear performance history and the standing-track cache on document load. Associate pending work with the document generation.

6. **SERIOUS — Opening and updating a video picture loses existing treatments.**  
   `ui/os/core/lab-visuals.js:51–61` · `ui/os/app/lab-visuals.js:14–16`  
   The reader drops `fold` from clips and photos, and `clipLook` from photos. Update reconstructs the object without those fields. Generated films actually use them (`ui/os/app/film-make.js:139,176`), and the renderer reads them (`ui/video-engine.js:1309–1312,1620`). An otherwise unchanged picture can therefore look different after a round trip.  
   **Mend.** Preserve these source attributes in the lab reader and writer.

7. **MIDDLING — Hiding the tab separates Yard note timing from phone audio.**  
   `ui/yard.js:33–35` · `ui/os/core/yard-player.js:42–43,63–69` · `ui/web-backend.js:342–349`  
   The visibility handler stops drawing only. Physics, note scheduling and note-off timers continue independently, while the phone backend suspends the audio context. The Yard can advance and issue both halves of a note without corresponding audio playback.  
   **Mend.** Suspend live Yard scheduling when its audio context is suspended, release ringing notes and reset the clock on return. Keep the standing-track behaviour separate.

8. **MIDDLING — Live performance history grows without limit.**  
   `ui/os/core/yard-world.js:76` · `ui/os/core/yard-player.js:66–67`  
   The player limits `log` to 4,096 events, but the world's `out` array retains every event. Advancing `read` never removes consumed entries. Long-running planets and fireflies continually allocate retained objects.  
   **Mend.** Drain consumed events from the live world's output, keeping the separate offline tape cache intact.

9. **MIDDLING — A keyboard slider edit can disable Yard dragging and keep drawing.**  
   `ui/yard.js:32–33,59,91` · `ui/kit/plain.js:61–65`  
   Every slider update sets `hold`. Arrow, Page Up/Down, Home and End call the setter without calling `done`. The uncleared hold rejects subsequent canvas presses and keeps requesting frames even when playback is stopped.  
   **Mend.** Set the Yard hold only during an actual pointer drag, or finish keyboard edits explicitly.

10. **MIDDLING — Undo of a throw can leave the ball in its new position.**  
    `ui/yard.js:51,63` · `ui/kit/hold.js:34–38`  
    Dragging writes position. The shared hold gathers those edits into an undo step before calling the release handler, which then writes velocity separately. A throw can consequently require two Undos. The browser test checks one Undo for a slow move, but only velocity for a throw.  
    **Mend.** Include the final velocity write in the gesture before gathering its history.

11. **MIDDLING — Removing or undoing an LFO can leave its physical effect behind.**  
    `ui/os/core/yard-world.js:93–96,118–123`  
    For example, an LFO moves a stone's axle. Removing the LFO leaves the stone's stored fields unchanged, so `change()` skips that body. The next simulation step no longer updates its axle either. The saved position and the running world's position disagree until restart.  
    **Mend.** Reapply base properties for targets whose modulation was removed or changed.

12. **MIDDLING — Visual Lab preview disagrees with video timing through tempo changes.**  
    `ui/visual-lab.js:45–47,63` · `ui/daw-rows.js:644–645`  
    The lab follows heard steps but converts bars to seconds using constant song BPM. The video stage uses the song's tempo map. A clip running in seconds at normal speed consequently reaches different frames in the two views when tempo changes.  
    **Mend.** Use the same tempo-map conversion as the video stage and export.

13. **MIDDLING — Closing Visual Lab leaves an exact-frame render running.**  
    `ui/visual-lab.js:51–54,202` · `ui/video-engine.js:2475–2516`  
    Closing cancels the next animation frame, but an existing `exactFrame()` receives no abort signal. It can continue waiting for media, retry drawing and render into the detached canvas. The `gone` check comes after that work.  
    **Mend.** Supply an `AbortController` signal to the render and abort it on close.

14. **MIDDLING — Malformed saved drawing coordinates can prevent a lab from opening.**  
    `ui/os/core/lab-visuals.js:37,47,67,134–137`  
    The reader calls `.filter()` on any truthy `x` or `y`, so a string or object throws. Global `isFinite` also accepts coercible non-numbers, and saved coordinates bypass the command's 0–100 clamp. Filtering each axis separately can join unrelated points.  
    **Mend.** Require arrays, validate coordinate pairs with `Number.isFinite`, and clamp them together on every read.

15. **SMALL — Screen-reader users cannot reliably distinguish Yard LFO controls.**  
    `ui/yard.js:91,111–114` · `ui/os/core/lab-yard.js:57,61`  
    The settings provide names containing the LFO number, but the page passes only the short labels to sliders and shape selectors. Several controls therefore share the same accessible name. The target is a separate bold element without an accessible association.  
    **Mend.** Give each LFO a labelled group or include its number and target in each control's accessible name.

## What checked out

- **Ordinary Yard Stop** clears its timer, sends note-offs for registered ringing notes and frees the running physics world. Leaving the room invokes Stop.
- **Song independence** is respected by the ordinary Yard start and stop paths. Standing on a track builds a temporary playback arrangement without replacing the saved patterns.
- **Command discipline** is substantially sound. Both pages edit cloned state through the lab store, which translates changes into commands. I found no direct persistent song mutation in either page.
- **Visual Lab structure** enforces sixteen steps, keeps modulation attached when steps move, and bounds ordinary numeric controls. The song schema includes both rooms.
- **Cleanup** removes the principal room listeners, observers and animation requests. The WebGL contexts I traced belong to shared renderer instances. I found no new WebGL context created on every room opening.
- **Phone and keyboard support** includes responsive layouts, touch targets, keyboard canvas controls and cancellation of single-finger edits when a second finger arrives. The browser tests cover several of these paths.

## What I could not verify

This was strictly a code reading. I ran no tests, opened no browser and changed no files. I could not measure audible timing, actual memory growth, WebGL resource reclamation, physical-phone behaviour or screen-reader announcements. I also did not perform a real save-and-reopen cycle. The six files under `docs/visual-lab` are JPEG screenshots, so they provide no executable behaviour to verify.

**NOT READY**