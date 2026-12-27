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
# A second reader

### 1. What `page-speed.diff` broke

Ordered by how soon the owner would notice (from immediately visible / every frame to rarer edge cases):

1. **Hidden clock (`.clock` or `.pos`) forces synchronous layout 60 times a second** — [daw.js], called every frame via [daw.js] (`clock`) and [daw.js] (`clockOf`).
   - **Case:** Any layout where `.clock` (or `.pos`) is hidden (`display: none`, so `width === 0`), e.g. a phone/narrow bar.
   - **Trace:** `worded()` checks `if (one && was.data === text && e.as) return;` (line 736). On the first call, `getBoundingClientRect().width` is `0`, so line 742 (`if (!width) return;`) returns **before** setting `e.as = as` (line 743). On every subsequent frame, `e.as` is still falsy, so line 736 never returns, line 737 rewrites `was.data`, line 740 removes `.held` and clears `style.width`, and line 741 calls `getBoundingClientRect()`, forcing synchronous layout on every frame while playing (and for 1 s after any input). If a visible clock becomes hidden on resize (`++dressed`), line 742 returns leaving the stale `e.as`, forcing layout on every 0.1 s tick afterward.
   - **Seen/heard:** Directly re-introduces 60 forced layouts/s on narrow/phone views, worsening main-thread load, scroll smoothness, and Safari audio click margin.

2. **Clocks (`.pos`, `.clock`) stay stuck at the wrong width (and clip) after font load or window resize while stopped** — [daw.js], [daw.js], and [page-speed.diff] (`.lcd > .held { contain: strict }`).
   - **Case:** Initial load where `seen()` runs before web fonts finish loading (`document.fonts` `loadingdone` increments `dressed`), or resizing the window / crossing a `.bar` layout breakpoint while stopped (or between sixteenth-note ticks).
   - **Trace:** In `worded()`, line 736 (`if (one && was.data === text && e.as) return;`) returns **before** line 738 computes `as` using `dressed` and `e.closest('.bar')?.className`. In addition, `clock()` line 756 (`if (text !== lastPos || e && !e.firstChild)`) does not even call `worded(e, text)` for `.pos` while `text === lastPos`.
   - **Seen:** Both clocks keep their old fixed pixel `width` with `contain: strict` (which clips overflow) until playback changes their text.
   - *(Uncertain without the rest of `ui/daw-tracks.css`: `.lcd > .held` sets `contain: strict`, which includes `contain: size`; if `.lcd > :is(.pos, .clock)` does not have an explicit CSS height or flex-stretched height from `.lcd`, `contain: size` would collapse its height to `0`.)*

3. **LFO graph playhead dot renders as a small blue modulation dot instead of the larger black playhead dot** — [page-speed.diff] (`ui/kit/lfo-shape.css`), [page-speed.diff] (`ui/mod-bar.css`), and [lfo-shape.js].
   - **Case:** Opening any LFO shape editor while an LFO is running.
   - **Trace:** `lfo-shape.js:49` creates `<u class="run fly">` inside `<div class="rg-shape lf-way">` inside `<div class="lf-pic">`. `.rg-shape u.fly::before` has specificity `(0, 2, 2)`, which beats `.lf-pic .run::before` at `(0, 2, 1)` regardless of stylesheet order.
   - **Seen:** The LFO playhead dot loses its `calc(var(--mod) * 1.5)` size, centering margin, `#1c1e21` fill, and 2 px white halo, appearing instead as a 7 px `#0b7fc4` blue dot with a 1 px halo.
   - *(Uncertain without full page markup/CSS: `.pl .rg-shape u.fly` requires a `.pl` ancestor; if any `.rg-shape` mounts outside `.pl`, `u.fly` stays `7px × 7px` and `S88Frames.over()` moves it only 0–7 px instead of across the box.)*

4. **Meters and the Arrange playhead stay frozen for up to 200 ms when a hidden view is shown again, and off-screen meters flash stale loud bars when scrolled back** — [frames.js], [frames.js], [daw-tracks.js], and [daw.js].
   - **Case:** Switching from Mixer back to Arrange on a phone (where Arrange is hidden behind Mixer), unhiding a panel, or scrolling a track meter out of view while loud and back in after it went quiet / song stopped.
   - **Trace:**
     - `ask(now)` only refreshes `b.shown = box.checkVisibility(...)` every `ASKS = 200` ms. Worse, while at rest (`now >= until`), the 1 s idle timer calls `ask(now)` which sets `asked = now` (line 78) while skipping `b.shown` (line 79 `else if (now < until)`). If `stir()` wakes the loop within 200 ms (or playback starts from a controller/engine before `until` is updated on line 28, *after* `ask()` ran on line 26), `ask()` skips for up to 200 ms while `b.shown` stays `false`.
     - In `daw-tracks.js:730`, `if (heights.has(e) && !W.S88Frames.sees(e)) continue;` skips updating `was.v`, `was.top`, and `falling` for off-screen meters, so their DOM transforms remain frozen at their last on-screen peak.
   - **Seen:** Returning to a previously hidden view shows frozen meters and a frozen playhead for up to ~12 frames (200 ms); scrolling a previously loud meter back into view after the song stopped briefly shows a frozen lit bar and then decays a stale peak line.

5. **Leaked `ResizeObserver` on every live LFO shape (`pen.off()` is never called)** — [lfo-shape.js] and [frames.js].
   - **Case:** Opening/closing or repainting the LFO editor (every `paint()` that rebuilds the panel calls `plot(o)`).
   - **Trace:** `lfo-shape.js:54` calls `W.S88Frames.pen(pic)`, which creates a `ResizeObserver` (`told`) observing `way` (`pic.parentNode`). Unlike `envelope-box.js:271` and `plain.js:269` (whose `ghost.pen.off()` is called when `mod-live.js` runs `scan()`), `lfo-shape.js` never calls `pen.off()` anywhere—and `mod-live.js:252` removes disconnected `each` entries without any cleanup callback. (`lfo-shape.js:219` also has a pre-existing `ResizeObserver` on the same `way` that never disconnects, so the diff doubles it to two leaked observers per `plot()`.)
   - **Seen:** Steady observer/memory growth across edits while an LFO card is open.

6. **First frame of `S88Frames.pen` ghost lines is empty until `ResizeObserver` fires, and DPR changes without resize leave the canvas wrong-scaled** — [frames.js], [mod-live.js], [envelope-box.js], [plain.js], [lfo-shape.js].
   - **Case:** First render of a modulated envelope/filter/EQ strip (including under `prefers-reduced-motion: reduce`), or browser zoom / moving window between 1x and 2x displays when the box's CSS size does not change.
   - **Trace:** `pen()` initializes `wide = 0`. The immediate `m.draw(now)` in `mod-live.js:219` (`// (at once, so that no mark is seen to jump)`) calls `ghost.pen([...])`, which hits `if (... || !wide) { lines = now; return; }` (line 89) and paints nothing until `told` (`ResizeObserver`) delivers `contentRect`. If `ResizeObserver` is deferred to the next frame (e.g. loop limit or detached setup in `lfo-shape.js`), the modulation dots (`u.fly`) appear one frame before the blue range/live lines. Because `dots = root.devicePixelRatio || 1` is only read inside `ResizeObserver` (line 106), a DPR change without a `contentRect` change leaves the canvas blurry (1x on 2x) or 4x oversized. *(Also `frames.js:104` calls `new ResizeObserver` without the `root.ResizeObserver` guard used elsewhere.)*

7. **Time clock (`.clock`) stops updating completely when frame time exceeds one sixteenth note** — [daw.js].
   - **Case:** Playing at high BPM and/or low frame rate (e.g. heavy CPU load, battery saver, or 240 BPM at ≤ 16 fps where a 16th is 62.5 ms, or ≥ 450 BPM at 30 fps).
   - **Trace:** `text !== lastPos` is true on **every** frame, so line 759 (`if (c?.firstChild && playing()) return;`) returns on every frame before `worded(c, now)` (line 764) runs.
   - **Seen:** `.pos` keeps advancing while `.clock` freezes completely until playback stops or frame rate recovers. (Conversely, `clockOf()` at [daw.js] has no 1-per-frame guard, so rooms using `lendBar` still update both clocks in one frame and trigger Safari's full-page layout.)

8. **Promoted elements that keep running off-screen or rewriting identical styles every frame, plus wasted `alone()` work**
   - **Piano-roll playhead (`N.tick`)** — [daw-notes.js], [daw-notes.js], [daw-notes.js]: `live.e` was wrapped in `S88Frames.alone()`, but `tick()` still has no `S88Frames.sees()` gate (keeps updating while hidden behind Mixer/scrolled out) and writes `live.e.style.display` and `live.e.style.transform` every frame even when unchanged (violating the diff's own rule in [daw.js]).
   - **Modulation grips and chip dots** — [mod-live.js] (`grip` writes `ring.style.transform` every frame even when unchanged) and [mod-bar.js], [mod-bar.js] (`dot.style.display = ''` every frame).
   - **Non-LFO mod chips create and discard an `alone()` SVG** — [mod-bar.js]: for all 6 non-LFO chips (`i < 0`), `waved()` creates `<svg class="mvdot">` + `S88Frames.alone(dot)` (`KeyframeEffect` + `Animation` + `willChange`), then line 41 immediately calls `dot.remove()`.
   - **Meters when clipped** — [daw-tracks.js]: writes `was.line.style.opacity` unconditionally whenever `top !== was.top` (previously guarded by `!== seen`), and keeps writing `transform` + `opacity` even while `.lvl.over` overrides both with `!important` ([page-speed.diff]).

9. **Checks that did *not* break from this diff:**
   - **Track added, removed, moved, or frozen:** `meters` ([daw-tracks.js]) is a live `HTMLCollection`, `headFrom` ([daw-tracks.js]) keys on `tr` so changed heads rebuild cleanly, and `ask()` ([frames.js]) unobserves disconnected meters.
   - **Reduced motion:** `mod-live.js` still passes `time = null` so `bar`/`strip`/`grip` render static far-end marks. *(One pre-existing bug remains in [lfo-shape.js]: toggling reduced motion ON while an LFO graph is open hides `dot` and returns without calling `ghost([])`, leaving the last trail/morph line stuck on the canvas.)*

---

### 2. Largest remaining costs (ordered by impact on Safari audio clicks and sluggish scrolling)

1. **Forced synchronous layout on every scroll event in Arrange and Piano Roll**
   - **Where:**
     - [daw-tracks.js] -> [daw.js] (`holdName`): runs on **every** `scroll` event on `.surface` (including purely vertical scroll!), unconditionally writes `held.textContent = ...` (line 367) and toggles classes (lines 368–369), then immediately reads `held.offsetWidth` (line 370), forcing synchronous layout on every scroll event. `held` is also not `alone()`.
     - [daw-notes.js] (`roll.onscroll`) -> [daw-notes.js] (`note()`, reading `offsetTop`/`clientWidth`/`clientHeight` on every scroll event) and [daw-notes.js], [daw-notes.js], [daw-notes.js], [daw-notes.js] (`draw()` calls `on2` for `cv`, `ruler`, and `loud`, interleaving `style.width/height/left/top` writes with `seenNow` `clientWidth/Height/scrollLeft/Top` reads 3 times in one `draw()`).
   - **How to measure:** Run `node tests/browser/speed.mjs` (`scroll along` and `scroll down` -> `ours` and `longest`), and record Safari Web Inspector -> Timelines (Layout & Rendering) while scrolling Arrange vertically and horizontally and scrolling the Piano Roll; count forced Layout events inside `scroll` callbacks.
   - **Smallest change first:**
     1. In `daw-tracks.js:607`, return early if `v.surface.scrollLeft` did not change.
     2. In `daw.js:367-370`, only assign `held.textContent` when it changed, cache `held.offsetWidth` only when text/class changes, and wrap `held` in `S88Frames.alone(held)` (gating `style.transform` on value change).
     3. In `daw-notes.js:180-251`, read `seenNow` once before calling `on2` on `cv`/`ruler`/`loud`, and throttle `note()` on scroll to rAF/idle.

2. **Synchronous redraw of all track canvases (including off-screen tracks) during horizontal scroll**
   - **Where:** [daw-tracks.js] -> [daw-tracks.js] (`show()`).
   - **Cost:** Whenever horizontal scroll leaves `[view.from, view.to]`, `show()` synchronously resizes (`seat`) and redraws **every** track canvas in `pictures` (all `s.tracks`, even rows scrolled completely off-screen vertically) plus all `hits` canvases inside one `scroll` handler. At 2x DPR on a wide window with 16+ tracks, that repaints millions of pixels synchronously in one scroll callback—stalling both scrolling and main-thread audio work in Safari.
   - **How to measure:** `tests/browser/speed.mjs` (`scroll along` -> `longest`), and Safari Web Inspector -> Timelines (JavaScript & Events / Paint) while scrolling past `beside(room)` on a 16-track song.
   - **Smallest change first:**
     1. Skip `seat`/`draw` in `show()` for rows outside the vertical scroll window (`surface.scrollTop`..`scrollTop + clientHeight`, or `S88Frames.sees(cv)`), marking them dirty to draw lazily when scrolled vertically into sight.
     2. Budget redraws across animation frames instead of drawing all tracks synchronously inside `onscroll`.

3. **Remaining forced layouts, full-window repaints, and 60 fps DOM queries while playing**
   - **Where:**
     - **Hidden `.clock` forced layout (60/s):** [daw.js] (item 1.1 above).
     - **Compressor gain-reduction lamps (`.gr`):** [daw.js] toggles `.on` on every `.gr` child at 60 fps with no `S88Frames.sees()`, no `alone()`, and no change check. In Safari, mutating painted styles on non-composited elements inside the mixer/dock invalidates and repaints the ancestor/window backing store.
     - **Auto-scroll layout read after DOM writes (1–2/s):** [daw.js] runs *after* `seen()` has mutated clocks, meters, and playhead, and unconditionally reads `v.querySelector('.left').offsetWidth` and `v.scrollWidth`/`clientWidth` every 0.5 bars (even when `performance.now() - moved <= 3000`).
     - **`follow()` `querySelectorAll` at 60 fps:** [daw-tracks.js], [daw-tracks.js] queries the entire DOM (`document.querySelectorAll`) for every automated parameter every frame, even when `value` has not changed since the last frame.
     - **`renewed()` scanning 4 live `HTMLCollection`s at 60 fps:** [mod-live.js], [mod-live.js] runs every frame in `S88Frames.each(renewed)` even though `paint()` already calls `S88ModLive.renewed()` ([daw.js]).
   - **How to measure:** `node tests/browser/budget.mjs` (`play.layouts`) and `node tests/browser/speed.mjs` (`playing, the mixer` / `playing, the song` -> `layout`, `paint`, `paints`, `script`); Safari Web Inspector -> Timelines (Paint & Layout events while playing with compressors and automation active).
   - **Smallest change first:**
     1. Fix `worded()` (`daw.js:736-743`) so `width === 0` caches `e.as` and stops calling `getBoundingClientRect()`.
     2. In `daw.js:788`, check `performance.now() - moved > 3000` first, and read `v` geometry before `seen()` writes (or use `headWide`).
     3. In `daw.js:789`, cache the last `v` (or lit bitmask) per `.gr`, gate with `S88Frames.sees(e)`, and composite `.gr` LEDs (or draw each `.gr` on a tiny canvas / `alone()` opacity layer).
     4. In `daw-tracks.js:744`, skip `querySelectorAll` when `value` matches the last played value for `at` (and cache matched elements until the next `paint()`).
     5. Remove `W.S88Frames.each(renewed)` (`mod-live.js:272`) or throttle it to DOM mutations / `paint()`.

4. **Per-frame allocations in `mod-live` / `pen` ghost curves + oversized/excessive `will-change` compositor layers**
   - **Where:**
     - **Allocations every frame:** [envelope-box.js] (calls `moved(shares)` twice, calls `layout()` twice per stage every frame to recompute static `far` lines, allocates `Object.entries`/`Object.fromEntries` + ~60 `[x, y]` arrays), [plain.js] (recomputes static `ways` + ~60 `[x, y]` arrays every frame), [lfo-shape.js] (`trail.map` every 30 fps frame for random LFO; 96-point `lfoPicture` + `.map` every other frame for morphed LFO), and [mod-live.js] (`cube()` runs `moved()`—regexes, `split`, closures—3× per frame).
     - **Large/many `will-change` layers:** [page-speed.diff] makes every `u.fly` dot `inset: 0` (full graph size) with `will-change: transform, opacity` (up to 4 full-size layers per modulated envelope on top of its `pen` canvas), and [daw-tracks.js] keeps 2 `will-change` layers permanently on every meter (even off-screen and at rest—60–120+ layers in a large mixer/open kit on a 6K/2x display).
   - **How to measure:** Chrome DevTools Memory (Allocation sampling) + `tests/browser/speed.mjs` (`layerMB`, `script`, `frame`); Safari Web Inspector -> Layers tab (total layer count & memory MB) and Memory Timeline during playback with LFOs + modulated envelopes open.
   - **Smallest change first:**
     1. In `envelope-box.js:273-276` and `plain.js:275-278`, cache `moved(shares)` once, cache `ways` until `far`/base values change, and skip `ghost.pen()` when inputs did not change.
     2. Draw the modulation dots directly on the existing `pen` canvas (or size `u.fly` to a small fixed box positioned in px from `ResizeObserver`'s `wide`/`high`) to eliminate full-graph `will-change` layers.

5. **Waking the page when nothing is changing**
   - **Where:**
     - [mod-live.js], [mod-live.js], [mod-live.js]: any `pointermove` wakes an independent 30 fps `setTimeout`+`rAF` loop (out of phase with `S88Frames`) for **30 seconds** (`REST = 30000`) even while stopped.
     - [daw.js]: `return on || P.dragging || falling || !!inHand || !U.shut && U.tab === 'video'` spins `S88Frames` at 60 fps **forever** whenever the Video tab is open or a room lends its bar, even when paused.
     - [frames.js], [frames.js], [frames.js]: 1 s idle timer (`LOOKS = 1000`) wakes forever at rest; every `scroll`/`wheel`/`pointerdown`/`pointerup`/`keydown`/`IntersectionObserver` event runs 60 fps for 1 full second (`STAYS = 1000`) even while stopped.
   - **How to measure:** `node tests/browser/budget.mjs` (`rest.timers`, `rest.script`) and `node tests/browser/speed.mjs` (`idle, the song` / `idle, a sound`); Safari Web Inspector Timelines while moving the mouse once over a stopped song or leaving the Video tab open paused.
   - **Smallest change first:**
     1. In `daw.js:796`, change `!!inHand` to `!!inHand?.playing()` and gate the Video tab on actual video playback.
     2. Unify `mod-live.js` onto `S88Frames.each` (throttled to 30 fps inside the single rAF) instead of a second timer+rAF loop, and stop waking it for 30 s on `pointermove` when no sound is playing.
     3. Drop or gate `LOOKS` (`frames.js:34`) since `M.statusTo` already calls `stir()`.

---

### 3. Callers in `files/` that would fail when dragging past an end if commands refuse out-of-range numbers (`arg-words.js`)

In [arg-words.js], `C.outOfReach` rejects non-`value` numeric args outside `[about.min, about.max]` and `C.pastRange` rejects `value` outside `C.range(id, a)`'s `[min, max]` (where [commands.js] previously clamped). Note that the command specs (`roll.zoom`, `transport.loopBars`, `lfo.*`, `section.bars`, `M.kindFields`, etc.) live outside `files/`, so exact schema bounds cannot be confirmed from `files/` alone; below each caller is flagged with what is certain in `files/` vs what depends on the external spec.

Ordered by how soon a person dragging past an end would hit them:

1. **Piano-roll pinch zoom — [daw-notes.js]** (`nearer`, bound to `S88Pinch.on` at line 462)
   - **Case:** Pinching in (zooming in past max) or pinching out (zooming out past min) on the piano roll.
   - **Trace:**
     - Line 452: `run('roll.zoom', { axis: 'x', to: Math.max(A.rollFit.least, sw() * f) })` — **no upper clamp** on `sw() * f` (and on a long pattern in a narrow pane, `A.rollFit.least` can also fall below a fixed `min`).
     - Line 453: `if (tall) run('roll.zoom', { axis: 'y', to: RH * f })` — **no lower or upper clamp at all**. Line 462 allows pinching out down to `RH > 7.1` and line 472 clamps `tallest()` to `7`, so one pinch-out step from `RH = 8` with `f = 0.8` sends `to: 6.4 < 7`; pinching in sends `RH * f` past the max row height.
   - **Seen:** Pinching past either zoom limit fails/refuses instead of stopping smoothly at the min/max (fast pinches stop short of the limit because the final step overshoots and is rejected).
   - **Certainty:** 100% certain the arguments are unclamped here; fails if `roll.zoom` declares `min`/`max` on `to` (strongly indicated by lines 462 and 472).

2. **Arrange ruler loop-bar drag — [daw-tracks.js]** (`loopBar`, calling `C.exec('transport.loopBars', now)`)
   - **Case:** Dragging on the empty loop strip to draw a loop past the right end of the song (or starting right on the left/right edge pixel), OR dragging the right loop handle (`end === 'to'`) in a short song whose length `bars` is less than one metre bar `u` (e.g. 1 bar in 5/4 where `u = 1.25`).
   - **Trace:**
     - Line 459 (`else`, drawing a new loop): `now = { from: least, to: Math.max(least + u, Math.ceil(Math.max(x0, x) / u - 0.1) * u) }` has **no upper clamp to `bars`** (unlike line 457). Whenever `bars` is not a multiple of `u` (`own()`, e.g. 3/4, 5/4, 7/8), dragging to `x = bars` produces `to > bars` (e.g. 5/4 with `bars = 4`: `to = 5`). Even in 4/4 (`u = 1`), starting at the right edge (`x0 = bars`) produces `from: bars, to: bars + 1`.
     - Line 449: `x0 = barAt(ev, strip)` is **not clamped** to `[0, bars]` (only `x` on line 452 is), so a subpixel left-edge press gives `least = -u < 0` (`from < 0`).
     - Line 457 (`end === 'to'`): `clamp(v, r0.from + u, bars)` uses `Math.max(lo, Math.min(hi, v))` ([daw-tracks.js]); if `r0.from + u > bars`, `clamp` returns `r0.from + u > bars`.
   - **Seen:** While dragging, the loop bar draws past the end (`lay(now)`); on pointer-up, `transport.loopBars` refuses `now` and the loop fails to set.
   - **Certainty:** 100% certain `now.to` can exceed `bars` (and `now.from` can be `< 0` or `=== bars`); fails if `transport.loopBars` declares `min: 0` / `max: bars` on `from`/`to`.

3. **LFO shape boundary-value drags (uncertain without schema maxes)** — [lfo-shape.js], [lfo-shape.js], [lfo-shape.js]
   - **LFO phase flag drag ([lfo-shape.js]):** Dragging past the right end clamps to `hi: 360` and calls `o.run('lfo.phase', { value: 360 }, id)`. Fails if `lfo.phase`'s schema max is `359` (cannot verify `359` vs `360` from `files/` alone; note line 152 does `(l.phase || 360) % 360`).
   - **LFO drawn-point drag ([lfo-shape.js]):** Dragging a point past the right end clamps to `1`, giving `at = Math.round(inShape(l, 1) * 1000) = 1000` and calling `o.run('lfo.point', { i, at: 1000, level }, id)`. Fails if `lfo.point`'s `at` max is `999` rather than `1000` (cannot verify from `files/` alone).
   - **LFO rate drag ([lfo-shape.js], [lfo-shape.js]):** Rounds *outside* `clamp`: `Math.round(clamp(..., M.LFO_RATE_LOW, 127) * 10) / 10`. Safe if `M.LFO_RATE_LOW` is a multiple of `0.1`; if not, dragging past the slow end can round `< M.LFO_RATE_LOW`.
   - *(Adjacent non-drag note: keyboard arrow keys on LFO `point` and `bend` handles at [lfo-shape.js] and [lfo-shape.js] have no clamp at all—`at: q[0] + dx * 10`, `level: q[1] + dy`, `bend: q[2] + (dx || dy) * 4`—and will definitely fail when pressing an arrow key past either end.)*

4. **Callers in `files/` that delegate clamping to helpers or ranges defined outside `files/` (cannot be verified from `files/` alone)**
   - **Section length grip drag — [daw-tracks.js]:** `g.X.stretch(ev, x.bars, ..., b => act('section.bars', { k, bars: b }))` — fails if `g.X.stretch` (outside `files/`) does not clamp `b` to `section.bars`'s `[min, max]`.
   - **Model-specific synth knobs — [daw.js]:** `K(nice(label), q.concat(key), { max: /^pos/.test(key) || key === 'dens' ? 127 : 100, ... })` hardcodes `0..100` (or `0..127`) instead of reading schema bounds; dragging a knob to its end would fail for any field in `M.kindFields(op)` whose schema range is narrower than `0..100` (or `0..127`).
   - **Everything going through `plain.js` (`valued`/`range`/`number`/`strip`)** ([plain.js], [plain.js], [plain.js]), **`daw-tracks.js:428` (`scrub`)**, **`lfo-shape.js:210-212` (`steps` drag)**, and **`envelope-box.js:211-230`:** all clamp cleanly to their control's `[lo, hi]` before calling their commands.
