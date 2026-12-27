# The page, and what it costs: a strict reading of page speed 2


**The clearest regressions are a clock that can stop updating during playback, meters that bring back old peaks when scrolled into view, and an LFO dot whose new CSS overrides its intended appearance.** The strongest remaining suspect for sluggish scrolling is the section name at the left of the arrangement.

I read the diff and all 12 supplied source files. I also exercised selected functions in memory with simulated timing, visibility and DOM objects. Nothing was changed. `CLAUDE.md` was absent from this folder, so I did not look outside it.

I could not reproduce the audio clicks in Safari with this snapshot. The distinction matters because `DRAWING.md:90–92` explicitly says its measurements were taken without Safari or a real 6K display.

## 1. Faults, in order of likely visibility

### 1. The elapsed-time clock can stand still while the song plays

**Introduced by this change. Confirmed in simulation.**

`ui/daw.js:745–764`

Whenever the musical position changes, `clock()` writes the bar and beat and returns before updating the elapsed time.

```js
if (c?.firstChild && playing()) return;
```

This assumes a subsequent frame will arrive within the same sixteenth note. Under load, that assumption fails.

At 120 BPM, with one frame per sixteenth, I got the following results from the supplied function.

| Actual elapsed time | Musical position | Displayed time |
|---|---|---|
| 0 seconds | 1.1.1 | 0:00.0 |
| 4 seconds | 3.1.1 | 0:00.0 |
| Next frame at the same position | 3.1.1 | 0:04.0 |

The clock becomes least reliable precisely when the page is struggling. At ordinary frame rates it can still lag by a frame.

**Fix:** Give a deferred time update priority on the next frame, with a maximum age. Alternatively, update both clocks when the elapsed time is overdue.

### 2. A meter can show an old peak after returning to view

**Introduced by this change. Confirmed in simulation.**

`ui/daw-tracks.js:725–736`  
`ui/kit/frames.js:57–63,76–79`

The visibility check skips both drawing and peak decay. The stored peak remains unchanged for the entire time the meter is out of sight.

Play a loud note, scroll its channel away, wait for silence, then scroll back.

In my simulation, a meter at 87.5% stayed there for ten seconds offscreen. Its first visible update showed zero instantaneous level but an **86% peak**. It then fell by 1.5 percentage points per frame.

This can also happen across a hidden tab or a stopped and restarted song if the meter element survives.

The red overload latch is deliberately maintained before the visibility check. That part is correct.

**Fix:** Calculate decay from elapsed time since the hold expired, or reset expired peaks when visibility resumes. Keep the overload latch independent.

### 3. The large LFO's running dot has the wrong appearance

**Introduced by this change. Confirmed from CSS specificity.**

`page-speed.diff:431–432,518–521`  
`ui/kit/lfo-shape.js:49`

The running dot now has both `run` and `fly` classes. These selectors compete for its pseudo-element.

| Selector | Specificity |
|---|---|
| `.lf-pic .run::before` | 0,2,1 |
| `.rg-shape u.fly::before` | 0,2,2 |

The generic blue modulation dot wins over the intended dark, scaled LFO dot, including its size, margin and white outline. Changing stylesheet order alone won't resolve this.

**Fix:** Use a more specific selector such as `.lf-pic .rg-shape u.run.fly::before`.

### 4. The clock can retain the wrong width after resizing or loading fonts

**Introduced by this change. Cache failure confirmed in simulation. Visible clipping depends on the surrounding CSS.**

`ui/daw.js:730–743,756–764`  
`page-speed.diff:136–138`

Resize and font events increment `dressed`. But `worded()` returns early for unchanged text before consulting that generation. The musical position can skip `worded()` altogether.

With playback stopped, changing the measured width from 60 to 90 pixels left both clocks at 60 pixels in my simulation. They were measured again only when their text changed.

The new `contain: strict` makes an undersized box especially liable to clip its contents. A temporary zero-width measurement also leaves the old cache key behind.

**Fix:** Check the sizing generation before the unchanged-text return. Invalidate both clocks on resize and font completion, and retry measurements that returned zero.

### 5. Reduced motion can leave moving marks visible and retain removed editors

**Confirmed. The scheduling defect predates the diff. The new canvas adds another resource to the retained editor.**

`ui/mod-live.js:203–220,240–271,291–294`  
`ui/kit/lfo-shape.js:219–231`

Two separate problems occur.

- Switch reduced motion on while a modulation timer is pending. `scan()` draws the still state, but the pending timer survives. Its frame calls `go(now)` and `m.draw(now)` without checking the preference again. The last animated state can remain visible until another interaction.
- While reduced motion stays on, `wake()` calls every registered callback with `null`. Removal of disconnected elements and `io.unobserve()` happens only in the ordinary animation frame.

I reproduced both paths. A disconnected element remained registered and continued receiving callbacks on subsequent pointer movements.

There is also a stale drawing problem in the large LFO. When `time` or the live value is null, the code hides the dot and returns without clearing the previously drawn ghost curve.

**Fix:** Cancel pending modulation work on preference changes, prune disconnected registrations in both modes, and clear the pen and trail when live data ends.

### 6. Modulation can schedule overlapping timers and redraw controls twice

**Confirmed in simulation. Existing scheduling problem, made more expensive by the new drawing objects.**

`ui/mod-live.js:205–220,240–277`  
`ui/kit/plain.js:268–278`  
`ui/kit/envelope-box.js:270–276`

An edit that sets `dirty` can request a frame while `waits` still refers to a pending timer. That frame can schedule another timer without cancelling the first.

I reproduced one pending timer becoming two after an edit.

Separately, `scan()` draws every mark immediately, and the enclosing `frame()` can draw those same visible marks again. Scanning also removes and recreates existing marks, including their canvas observers and animations.

This is especially relevant while dragging an LFO setting that changes the serialized modulation configuration on each movement.

**Fix:** Maintain one pending timer or frame, cancel the superseded timer, and perform one drawing pass after a scan.

### 7. The first modulation frame can be empty

**Confirmed in the existing drawing logic.**

`ui/mod-live.js:174–188,216–220`  
`ui/kit/frames.js:83–113`

A new strip starts with `turn = 0`. Its supposedly immediate draw increments that to one and returns. Consequently, the initial scan draws neither the ghost line nor its dots. They wait for a later eligible frame and observer notification.

The new pen also waits for its first size notification. It does retain the pending points, which is correct. A delayed observer alone does not prove a blank browser paint.

**Fix:** Draw the first strip state unconditionally and throttle subsequent updates.

### 8. Moving or replacing tracks can transfer an old LFO's history

**Confirmed in simulation. Existing defect.**

`ui/mod-live.js:49–100`  
`ui/mod-bar.js:72–80`

The `sounds` map uses the numeric track and pad position as identity. Changing the routes recomputes `used`, but preserves phase, random values and the 24-point history.

I swapped two simulated tracks. The second track inherited the first track's phase and its previous random history, even though the incoming LFO had zero depth.

A random-wave chip can consequently show a previous instrument's activity. The map also retains entries for positions that are never visited again.

**Fix:** Invalidate this state on track replacement, removal, reorder and song load, preferably using stable track identity.

### 9. A display-density change can leave live curves soft

**Introduced by this change. Confirmed for unchanged CSS dimensions.**

`ui/kit/frames.js:104–109`

The pen reads `devicePixelRatio` only when its parent's content rectangle changes. Move a window between displays of different densities, or zoom while the plot keeps its CSS dimensions, and that callback need not run.

A simulated 100-pixel plot retained its 108-pixel backing width after the density doubled. It should have become 216 pixels including the margins.

**Fix:** Invalidate the pen's backing dimensions when display density changes, independently of its CSS size.

## 2. Largest remaining performance costs

This is the order I would investigate on the owner's machine. It is a ranking from the code paths, not measured Safari timings.

| Priority | Cost and location | How to measure | Smallest useful change |
|---|---|---|---|
| 1 | **Forced layout while scrolling.** `daw.js:354–370`, `daw-tracks.js:607`. Every scroll rebuilds section starts, measures lettering, replaces the pinned name, toggles classes and then reads `offsetWidth`. | Safari Timelines, recording a horizontal scroll within one long section. Count layout events attributed to `holdName`, and compare with vertical scrolling. | Cache the current section, fitted text and measured width. During movement within that section, change only the transform. Skip unchanged horizontal positions. |
| 2 | **Redrawing every track when crossing the buffered area.** `daw-tracks.js:520–550,650–674`, `daw.js:222–239`. All row canvases are processed, including vertically invisible rows. Clip names are collected before the visibility rejection. Repeated patterns draw notes across their full length. | Count canvases, backing pixels, `fillRect`, `fillText` and `measureText` calls per buffer crossing. Compare 8 and 40 tracks at identical viewport sizes. | Reject invisible labels and repetitions earlier. Then skip vertically invisible rows and draw them upon entry. |
| 3 | **Envelope layout reads during animation.** `kit/envelope-box.js:134,273–276`. Every ghost calculation reads `way.clientWidth`. Each moving stage calculates two more layouts for its endpoints, after transform writes. | Profile a sound with several modulated envelope stages. Count width reads and resulting style/layout events. | Cache width in the existing resize observer at line 282. Calculate the moved envelope once and reuse it. |
| 4 | **Random LFO trails grow with every frame.** `kit/lfo-shape.js:220–230`, `kit/frames.js:88–100`. Every sample is retained until phase wraps. Every frame remaps the entire trail and strokes it again. A stationary phase can grow indefinitely. | Record allocations and trail length with a slow random LFO for several minutes. Compare garbage collections and frame time with a regular wave. | Skip duplicate samples, bound history to useful pixel resolution and reuse point storage. Hoist `cycle()` out of the morph point mapping. |
| 5 | **Automation can update the same control twice.** `daw.js:704–711,841`, `daw-tracks.js:738–749`, `kit/plain.js:54–58,189`. `heardMove()` and `follow()` both search by path and call `e.sees()`. Only the latter uses the `gone` cache. | Count `e.sees()` calls by element, value and frame during automated volume playback. Whether both paths receive every identical change depends on omitted engine code. | Deduplicate at the shared rendering boundary. Avoid replacing identical output text and attributes. |
| 6 | **Offscreen playback still does substantial work.** `daw.js:770–796`, `daw-tracks.js:725–738`, `daw-notes.js:547`, `mod-live.js:225–235`. Every meter is still sampled, compressor lamps are visited, controls are compared, and the notes playhead checks connection only. The arrangement checks the entire lane rather than the playhead's position. | Count callbacks, peak reads and style writes with the mixer visible, scrolled away and covered by another view. | Preserve overload detection, but gate visual work by visible panes. Cache the notes playhead's last display and position. |
| 7 | **Idle wakeups and layer costs.** `kit/frames.js:20–42,53–79`, `mod-live.js:23–25,244–270`, `daw.js:796`. Input keeps the main loop awake for a second and modulation awake for 30 seconds. A lent room keeps the main loop active even when paused. Each meter now requests two promoted elements. | Record 60 seconds after stopping, with and without a sound editor. Inspect timer counts, animation frames, layer memory and paint rectangles. | Stop unchanged modulation sooner, avoid waking it for unrelated pointer movements, and make room playback request continuous frames only while needed. |

### Another scrolling cost in the notes editor

`ui/daw-notes.js:150–163,180–216,229–250,287,446–460`

Each canvas preparation reads the scroll rectangle and writes dimensions. The subsequent canvas reads it again. The grid and ruler also iterate over the full pattern even though the canvas stores only the visible region plus margins.

Measure layout events and drawing calls during pinch zoom on a long pattern. Read geometry once per redraw, share it among the canvases, and restrict grid iteration to the buffered step range.

### How I would isolate the Safari clicks

Use the same song, audio buffer, display scale and Safari window for each comparison.

1. Play without touching the page.
2. Scroll horizontally and vertically while playing.
3. Repeat with the mixer and then a heavily modulated sound open.
4. Compare the previous and changed versions, recording audio underruns or missed blocks alongside layout, paint, garbage collection and long frames.
5. Temporarily disable one visual subsystem per comparison while retaining identical audio processing.

The first experiment I would make is disabling pinned-name updates, followed by suppressing the offscreen row redraws.

The new browser assertions in `page-speed.diff:9–11` check layout counts and the declared `will-change` property. They cannot establish actual Safari layer promotion, painted area or uninterrupted audio. The gesture test doubles at `page-speed.diff:75–85` also provide no observer delivery or real canvas rendering.

## 3. Which drags now fail because of range refusal?

**None that I could establish in the supplied files.** The premise does not match the command execution path present here.

`ui/os/core/arg-words.js:175–196` defines two diagnostic functions.

- `C.outOfReach()` checks numeric arguments other than `value`.
- `C.pastRange()` returns an error string for an out-of-range numeric value, with exceptions for mapped values and choices.

Neither function has a caller anywhere in `files/`.

The actual execution path is:

- `os/core/ask.js:90–103` forwards to the underlying `C.exec`.
- `os/core/commands.js:342–375` checks argument types and command availability, then invokes the setter.
- `os/core/commands.js:395–406` still clamps numeric values to the schema bounds.

I exercised both functions with a simulated 0–100 value command. Given 110, `pastRange()` returned a diagnostic and `setValue()` produced 100.

The ordinary pointer paths also have their own limits.

| Gesture | Where it is bounded |
|---|---|
| Faders, sliders and knobs using the plain range control | `kit/plain.js:51–56,74,185–193` |
| Tempo drag | `kit/plain.js:128–136` |
| LFO points, bends and settings | `kit/lfo-shape.js:25–28,75–99` |
| Envelope handles | `kit/envelope-box.js:209–229` |
| Track volume and pan | `daw-tracks.js:65–73,184–191` |
| Selected note values | `daw-notes.js:525–529` |

The LFO point and bend **keyboard** handlers at `kit/lfo-shape.js:76,84` can produce values beyond their displayed limits. Those are worth testing if stricter validation is introduced elsewhere, but they do not demonstrate the requested drag failure.

## Checks that did not establish a regression

- **Newly created meters** receive their first update before visibility filtering, because `heights.has(e)` is initially false. The live collection also includes newly added meters. `daw-tracks.js:718–735`.
- **Removed meter observations** are explicitly unobserved and deleted during the visibility sweep. `kit/frames.js:76–79`.
- **Track rearrangement and freezing** invalidate arrangement heads through track identity and other inputs. I found no demonstrated permanent meter failure there. `daw-tracks.js:597–614,666–689`. The mixer implementation itself was not supplied.
- **Canvas observer cleanup** exists for ordinary strips and envelopes. `kit/plain.js:269`, `kit/envelope-box.js:271`. The large LFO does not call `pen.off()` at `kit/lfo-shape.js:54,219–232`. That deserves a detached-node heap test, particularly with reduced motion, but omission of `disconnect()` alone does not prove permanent retention.

**My first fixes would be the scrolling layout read, the clock starvation, the stale peak calculation and the modulation scheduler.** They have direct, traceable failure paths and can be addressed independently without redesigning the drawing system.