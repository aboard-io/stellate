### System Flow: Playing vs. Resting, Song Copies, and Removable Layers

#### 1. Thread & Message Flow (Safari + `sound-ahead.js`)
* **AudioWorklet (`s88-ahead` in [ui/sound-ahead.js:35-77])**: Runs **375×/s** (`128` frames @ `48 kHz` = `2.67 ms`, checked). Copies `2 × 128` floats from `SharedArrayBuffer` (`BYTES = 295,040 B`), calls `Date.now()` **375×/s**, `Atomics.add(H, BEAT, 1)` **375×/s**, and `Atomics.notify(H, BEAT)` **93.75×/s** (`!(at & 3)`) **both while playing and while completely stopped**.
* **Ahead Worker ([ui/sound-ahead.js:80-169] hosting `S88Processor` from [ui/worklet.js:338-623])**: Wakes **93.75×/s** (even at rest) to render 4 blocks through WASM `_s88_process(128)`, copy stereo outputs sample-by-sample in JS, run `GlitchMeter`/`StepMeter`, and every `13` blocks (**28.85×/s**, `34.67 ms`) call `tidy()` → `_s88_status` → `Studio::statusInto` ([src/stellate88/Studio.cpp:1882-2406]), slicing a ~5–9 KB UTF-8 buffer out of `HEAPU8` and transferring it via `postMessage` to the main thread **whether playing or resting**. (On non-Ahead browsers where `turns: true`, [ui/worklet.js:353, 616] adds a `TURN` ping-pong = **86.5 `postMessage`s/s** at rest.)
* **Web Backend & Bridge ([ui/web-backend.js:546-553], [ui/bridge.js:858-947])**: **28.85×/s** forever, decodes UTF-8 (`TextDecoder`), `JSON.parse`s ~140–190 JS objects/arrays, scans all **273** `M.PARAMS` in `applyParams(st.params)` (**7,875 `M.paramGet` calls/s**), copies 15 per-track status arrays, checks `st.cur[t] !== tr.cur` (emitting `M.onEngineOps`), and fans out to every status listener:
  * `M.onLoops` ([ui/os/app/wakes.js:15] → [ui/os/app/looper.js:52-57])
  * `M.onTapeTable` ([ui/os/app/wakes.js:9] → [ui/os/app/tape-table.js:152-158])
  * `M.onLeft` / `M.onGrown` ([ui/daw.js:62-72])
  * `M.onStatus` chain ([ui/os/app/course.js:270] → [ui/os/app/console-teach.js:150])
  * `M.statusTo` (`Set` in [ui/bridge.js:946-948], used by rack lamps/rooms)
* **Page & Kernel ([ui/os/app/ready.js], [ui/os/doc/store.js], [ui/surface.js], [ui/daw.js])**: Runs **3 permanent `requestAnimationFrame` loops** (60–120 Hz) and **4 permanent `setInterval` timers** (8 Hz, 16.7 Hz, 5 Hz, 1/30 Hz) that never stop when the transport stops. Note: `A.beat` in [ui/os/app/ready.js:24-30] is **only** called by studio/lesson frames ([ui/lesson-room.js:161], [ui/loop-studio.js:778], [ui/tape-table.js:325]); the main DAW page instead runs a second, separate automation engine (`X.run`) in [ui/daw.js:557].

#### 2. Live Copies of the Song Held Simultaneously (Checked)
Benchmarked against shipped songs ([ui/songs/init.json]: `58,445 B`, `544` object/array nodes; [ui/songs/river.json]: `150,098 B`, `9` tracks, `29` patterns, `699` notes, `2,034` nodes; [ui/songs/band-afrobeat.json]: `335,861 B`, `8` tracks, `93` patterns, `1,624` notes, `5,773` nodes):
1. **`M.song`** ([ui/os/doc/store.js:14]): live structural-sharing JS tree.
2. **`shadow`** ([ui/os/doc/store.js:14, 128]): full `JSON.parse(JSON.stringify(M.song))` clone kept solely for `Doc.sync()` mutation policing.
3. **`sent`** ([ui/bridge.js:389, 636]): full `JSON.parse(JSON.stringify(song))` clone kept solely to re-diff changes `Doc.dispatch` already knew.
4. **`Studio::doc`** ([src/stellate88/Studio.h]): C++ `s88::Json` DOM tree in WASM heap.
5. **`Engine` active `Snapshot::song`** ([src/stellate88/Studio.cpp:47]): compiled C++ `s88::Song` read by DSP.
6. **`Studio::last`** ([src/stellate88/Studio.cpp:48]): duplicate `std::unique_ptr<Song>` copy of `Snapshot::song` kept for partial `editSong` rebuilds.
7. **`localStorage['s88_daw_song']` + IndexedDB `s88_daw_snaps` (up to 8 copies)** ([ui/kept-song.js:13, 27, 47]): serialized every 30 s and 600 ms post-edit.

#### 3. Whole Layers or Paths That Can Be Removed Outright
1. **The `bridge.js` whole-song diff layer (`sent` clone + `patchEdits` + `songEdits`) AND the `store.js` `shadow` + `Doc.sync()` diff layer** (Finding 2): `Doc.dispatch(ops)` already has exact minimal `Op[]`; throwing `ops` away at `M.commit()` and re-diffing two separate deep clones is pure redundant machinery.
2. **The reverse-command lookup layer (`A.editBy` → `C.settersOf` + `o.expect`) on UI controls** (Finding 6): DAW sliders know which setting they edit at construction, yet emit raw ops and search the entire command registry backwards on every `pointermove`.
3. **Main-thread JS playback arrangement automation (`daw-rows.js` `X.run` + `os/app/automation.js` `A.auto.tick` + `hand`/`rested` shadow map)** (Finding 7): two duplicate JS runners doing main-thread command/schema/DOM round-trips for curves the C++ engine already holds in `doc["automation"]`.
4. **The boot dummy-song round-trip (`web-backend.js` `initSong`/`river` `setSong` → `bridge.js` `fetchSong` → `ready.js` `Doc.load` → `web-backend.js` `M.resendSong`)** (Finding 8): replaced seconds later by `daw.js` `openPage()`.

---

### The Ten Findings That Save the Most (Best First)

---

#### 1. Full-Page DOM & 6K Canvas Teardown on `paint()` — Triggered Mid-Playback on Every Pattern Switch (`cur`) and Every Knob Release (`done: paint`)
* **Files & lines**:
  * [ui/bridge.js:897-902] (`st.cur[t] !== tr.cur` → `M.onEngineOps`)
  * [ui/daw.js:499-510] (`heardMove` calling `paint()` when `o.path.at(-1) === 'cur'`)
  * [ui/surface.js:48-53] (`plant()` `JSON.stringify(Places.tree(...))`), [ui/surface.js:272-310] (`song` & `work` `replaceChildren`), [ui/surface.js:643-663] (`wholeRows`), [ui/surface.js:1166-1187] (`repaint`)
  * [ui/daw-tracks.js:542-621] (`arrange` creating new `<canvas>` per track and bus), [ui/daw.js:180] (`sized`)
  * [ui/daw.js:200, 623, 646], [ui/kit/controls.js:194] (`done: paint` on knobs/faders)
* **What happens now, how often, and what it costs**:
  * **While playing**: Every time the engine crosses into a section where *any* track's active pattern index `cur` changes (`bridge.js:900`), `heardMove` sees `o.path.at(-1) === 'cur'` (`daw.js:501`) and schedules a full-page `paint()`.
  * **While editing (playing or resting)**: Every structural command *and* every pointer release on a knob/fader with `done: paint` triggers the same full `repaint()`.
  * **Cost of one `repaint()`**:
    1. `plant()` builds the entire navigation/shelf/track tree and `JSON.stringify`s it (`surface.js:50`).
    2. `g.keep()` queries `[...document.querySelectorAll('.surface, [data-scroll]')]` twice (`daw.js:476, 481`).
    3. `song.paint` (`surface.js:275`) destroys the arrangement DOM via `box.replaceChildren(...g.arrange(box))`, allocates a **brand-new `<canvas>`** for every track (`daw-tracks.js:581`) and every group/FX/master bus (`line 616`), sets `cv.width = Math.round(w * d)` (`d = Math.min(2, devicePixelRatio)` = `2` on 6K, `ROW = 58` CSS px → `116` physical px), and draws every note of every visible section (`699`–`1,624` notes via `fillRect`). On a 6K display (~`3008` CSS px wide window, `room ≈ 2820` CSS px + `2 * PAD (1200)` = up to `4020` CSS px = `8040 × 116 × 4 B = 3.73 MB` RGBA per canvas; for `river.json` across `9` tracks + `3` buses at `w ≈ 2400–4020` CSS px), **one `paint()` allocates, rasterizes, and orphans 26–45 MB of WebKit IOSurface/canvas backing stores** (up to **74 MB** on a 16-track + 4-bus song), then immediately forces synchronous layout via `getBoundingClientRect()` on `.surface` and every `.arr .head` in `wholeRows()` (`surface.js:644, 650`).
    4. `work.paint` (`surface.js:290-309`) simultaneously destroys and rebuilds the entire open dock (`DV.draw` / `MX.draw` / `N.notes`, **~500–1,400 DOM & SVG nodes**), firing `S88ModLive`'s `document.body` `MutationObserver` (`mod-live.js:252`), which runs `querySelectorAll` across the document. Total main-thread stop on 6K Safari: **20–55 ms** (exceeding Safari's 20 ms budget in a single frame).
  * **Checked vs. Inferred**: Call chain, `ROW = 58`, `PAD = 600`, `d = Math.min(2, dpr)`, track/note counts, and forced `getBoundingClientRect()` after `replaceChildren` are **checked**. Physical window width (`~3008` CSS px at 2× on 6016×3384 6K) and resulting 20–55 ms Safari IOSurface/layout duration are **inferred** from the byte/node counts.
* **What to do instead**:
  1. Stop calling full `paint()` on engine `cur` changes in `heardMove` ([ui/daw.js:499-507]); only repaint the Notes roll if Notes is open on that track without a pinned `editCell`, or toggle `[data-pat]` classes in Remix view:
     ```js
     function heardMove(ops) {
       if (ops.some(o => o.op !== 'set' || (typeof o.value !== 'number' && o.path.at(-1) !== 'cur'))) { paint(); Face.follow(); return; }
       let curChanged = false;
       for (const { path, value } of ops) {
         if (path[0] === 'tracks' && path[2] === 'cur') {
           if (U.view === 'remix' || (!U.shut && U.tab === 'notes' && +path[1] === U.t && !A.U.roll.editCell)) curChanged = true;
           continue;
         }
         const at = CSS.escape(path.join('.')), loud = window.S88DawTracks.isLevel(path.join('.'));
         for (const e of document.querySelectorAll(`[data-k="${at}"], [data-song="${at}"]`))
           if (e.sees) e.sees(loud ? window.S88DawTracks.toUp(value) : value);
       }
       if (curChanged) paint('work');
       Face.follow();
     }
     ```
  2. Remove `done: paint` from scalar controls whose value does not alter control topology (`level`, `pan`, `master`, `swing`, `send`, synth knobs)—`valued()` in [ui/kit/plain.js:42] already updated the DOM control.
  3. Split `paint(what)` into dirty targets (`'bar'`, `'song'`, `'work'`) and reuse persistent `<canvas>` elements keyed by track/bus ID in `daw-tracks.js` instead of allocating new canvases on every render.
* **What could break**: In Remix view, the active pattern highlight on `cur` transitions must update via class toggle or `paint('song')`; controls whose change reveals/hides sibling controls (e.g., filter mode or operator type) already use `choice`/menus (not `range` `done`), so keeping `paint('work')` on mode/type switches preserves conditional UI.
* **How to measure that it worked**: Play `songs/river.json` (`?demo=river`) across section boundaries in Safari Web Inspector → Timelines (JavaScript & Layout/Rendering): verify `repaint()` calls during playback drop from **1 per section change to 0**, canvas memory allocations during playback drop to **0 MB**, and no main-thread frame exceeds **5 ms** across section transitions.

---

#### 2. Remove the Dual Whole-Song Diff Layers (`bridge.js` `sent` + `patchEdits`/`songEdits` AND `store.js` `shadow` + `Doc.sync`) Broken by `JSON.parse(JSON.stringify)` Reference Destruction

**Done.** The JSON copies were what made it dear, as is said here: both are gone. The store compares nothing. The bridge still goes
from the song it sent to the song now, by reference, and passes by all that is the same object. One value in Afrobeat, sent: 6.4 ms,
now 0.3 ms. The operations are not forwarded: what is sent is not always the document (a studio is expanded, a look is heard).

* **Files & lines**:
  * [ui/os/doc/store.js:14, 33, 128, 183, 211, 540-570] (`shadow = O.clone(M.song)`, `Doc.sync()`, `M.commit()` called with no args)
  * [ui/bridge.js:437-501] (`alike`, `patchEdits`, `songEdits`)
  * [ui/bridge.js:616-637] (`sendPlayed` storing `sent = JSON.parse(JSON.stringify(song))`)
* **What happens now, how often, and what it costs**:
  * `S88Doc.dispatch(ops)` ([ui/os/doc/store.js:181]) receives the exact `Op[]` (`set`/`splice`/`move`) and updates `M.song` immutably with structural sharing via `O.applyAll` ([ui/os/doc/ops.js:23-68]).
  * Yet `store.js` first diffs `M.song` against `shadow` (`O.diff(shadow, M.song)` in `Doc.sync()`), deep-clones `ops` (`O.clone(ops)` = `JSON.parse(JSON.stringify(ops))`) to advance `shadow` (`line 211`), and then calls `M.commit()` (`line 33`) **with zero arguments—throwing `ops` away**.
  * Every 50 ms (**20×/s** during any knob drag or live automation), `sendPlayed()` (`bridge.js:595`) tries to rediscover what changed by calling `patchEdits(sent, song)` (`line 617`).
  * **The reference-identity bug**: `bridge.js:636` initializes `sent = JSON.parse(JSON.stringify(song))` (and mutates `sent` with `JSON.parse(JSON.stringify(v))` at `lines 622, 627, 665`). Because `sent` is a fresh JSON clone, **zero objects or arrays in `sent` ever share `===` identity with `M.song`**.
  * Consequently, `if (x === y) return true;` at `bridge.js:450` **fails on every single node in the entire song** (`2,034` nodes in `river.json`; `5,773` nodes in `band-afrobeat.json`). Worse, at `line 458`, for every pattern (`93` in `band-afrobeat.json`), it calls `alike(x, y)` (`line 437`), which runs `Object.keys(o).filter(k => o[k] !== undefined)` twice on **every pattern and every one of the 1,624 note objects**!
  * **Reckoned cost**:
    * On a single knob drag (20 commits/s) on `band-afrobeat.json`: `patchEdits` walks all **5,773** objects/arrays and allocates **~10,200 temporary JS arrays per commit = ~204,000 array allocations/s** of pure GC garbage.
    * On *any* non-patch edit (e.g., adding 1 note or editing a scene), `patchEdits` walks until failure, then `songEdits(sent, song)` (`line 488`) walks all **5,773** nodes *a second time* (`x === y` fails everywhere again), allocating **4,651 `Set`s + ~15,000 `Array`s**, and `line 627` runs `sent['tracks'] = JSON.parse(JSON.stringify(song['tracks']))` (~300 KB serialize+parse = **4–8 ms stop**).
  * **Checked vs. Inferred**: Every line of `sent`, `patchEdits`, `alike`, `songEdits`, `shadow`, `Doc.sync`, and the `2,034` / `5,773` node counts are **checked**. The 4–8 ms Safari serialize+parse time on 300 KB is **inferred**.
* **What to do instead (Remove both whole-song diff layers)**:
  1. Forward committed ops from `S88Doc` directly to `bridge.js` (`M.commit(ops)`), accumulating `[path, value]` pairs in a `Map` keyed by path string and dispatching `setValues` (if all paths satisfy `isMixPath` / `inPatch`) or `editSong` directly in $O(\text{ops})$ without touching unchanged tracks or keeping `sent`!
  2. For any remaining diff caller (e.g., `hosts.expand` studio tracks or preview restore), **keep `sent = song` (the immutable structural-sharing object reference from `O.applyAll`, never `JSON.parse(JSON.stringify(song))`)**:
     ```js
     // ui/bridge.js:617-637 — keep structural sharing so x === y short-circuits unchanged subtrees in O(1)!
     if (edits) {
       sendEdit('setValues', ...);
       sent = song; // O(1), preserves === on all untouched tracks, patterns, and notes
       return;
     }
     if (places) {
       if (places.length) void sendEdit('editSong', places)...;
       sent = song; // O(1), eliminates 300 KB JSON.parse(JSON.stringify(song[k]))
       return;
     }
     ...
     sent = song && (song.v || 0) >= 3 ? song : null;
     ```
  3. Replace the remaining 3 `Doc.sync()` sites ([ui/os/app/console-teach.js:76, 109, 420] and [ui/os/app/spl-test.js:410]) with explicit `Doc.dispatch` ops, then **remove `shadow` and `Doc.sync()` from production `store.js`** (or enable `Object.freeze` / `shadow` only in test runs).
* **What could break**: If any legacy caller mutates `M.song` in place without `Doc.dispatch`, `sent === song` would hide that mutation (converting the 4 `Doc.sync` callers above and running `tests/headless.js` with `Object.freeze` in dev catches any stray in-place write immediately).
* **How to measure that it worked**: Wrap `sendPlayed()` with `performance.now()` while dragging a filter cutoff knob on `band-afrobeat.json`: `patchEdits` node visits drop from **5,773 to ~12** (or **0** when forwarding `ops`), temporary array allocations drop from **~204,000/s to <100/s**, and `sendPlayed()` drops from **2–8 ms to <0.05 ms**.

---

#### 3. Replace the 28.85 Hz Cross-Thread JSON Status Firehose & 7,875/sec `params` Lookups with `SharedArrayBuffer` Telemetry and Sleep-at-Rest
* **Files & lines**:
  * [src/stellate88/Studio.cpp:1882-2406] (`Studio::statusInto`, especially `speechNow.area[44]` at `1938-1940` and `paramsFromJson` at `2388-2399`)
  * [src/stellate88/Model.cpp:2787-2795] (`paramsFromJson`)
  * [ui/worklet.js:495-513, 612-617] (`tidy()`, `m.HEAPU8.slice(...)`, `postMessage`)
  * [ui/sound-ahead.js:101-115] (`held` queue & `tell()`)
  * [ui/web-backend.js:546-553] (`statusDecode.decode`)
  * [ui/bridge.js:825-947] (`applyParams`, `onStatus`, `M.statusTo`, `M.onLoops`, `M.onTapeTable`)
* **What happens now, how often, and what it costs**:
  * Every `1,664` audio frames (**28.85×/s**, `34.67 ms`) **forever—both playing and completely stopped**:
    1. `Studio::statusInto` builds a **~5–9 KB JSON string** containing ~30 top-level fields, `nt × 8` `activity` floats, 44 vocal-tract floats (`speechNow.area` even when `voiced == 0`), 4 `looper` objects, `tapeTable`, `mix` bands/pads/LUFS, and **all 273 host `params` floats** (`Studio.cpp:2388` walks `doc` via `paramsFromJson(doc, now)` = **7,875 C++ `Json` lookups/s**, and serializes all 273 floats even when `std::memcmp(now, lastParams, sizeof(now)) == 0` at `line 2391`!).
    2. `worklet.js:506` allocates a fresh `Uint8Array` via `m.HEAPU8.slice(...)` and transfers `text.buffer` via `postMessage` to the main thread.
    3. Main thread runs `TextDecoder.decode` (`web-backend.js:548`) + `JSON.parse` (`bridge.js:860`), allocating **~140–190 JS objects/arrays per tick (~4,500–5,500 objects/s = ~170–260 KB/s of GC churn at rest)**.
    4. `bridge.js:921` calls `applyParams(st.params)`, running `M.paramGet(s, i)` across all 273 parameters (**7,875 JS lookups/s at rest**), allocates `Float32Array.from(st.tape)` 3.6×/s (`line 918`), copies 15 per-track arrays, and runs `A.loopsHeard()` (`looper.js:52`) & `A.tapeHeard()` (`tape-table.js:153`).
  * **Checked vs. Inferred**: Block cadence (`13 × 128 = 1664` frames = `28.85 Hz` @ `48 kHz`), `M.NUM_PARAMS = 273`, unconditional serialization of `params` and `speechNow.area[44]`, and all main-thread listeners are **checked**. Exact JSON payload size (~5–9 KB depending on track count and active modulations) is **inferred** from the serialized fields in `Studio.cpp:1882-2406`.
* **What to do instead**:
  1. **Omit unchanged `params` and silent `speechNow.area` in C++** ([src/stellate88/Studio.cpp:1938, 2388-2399]): only call `paramsFromJson` when `doc` or a ramp/host parameter changed, and only emit `"params":[...]` when `memcmp(now, lastParams, sizeof(now)) != 0`. In `bridge.js:921`, `if (st.params) applyParams(st.params);` drops from **7,875 calls/s to 0/s** whenever no perform ramp/host automation is moving.
  2. **Write hot numeric telemetry directly into the existing `SharedArrayBuffer` in `sound-ahead.js`**: Safari only activates `sound-ahead.js` when `SharedArrayBuffer` is available (`sound-ahead.js:154`). Add a 2 KB `Float32Array` telemetry slot ring in `sab` for `{ posSteps, playing, meters[33], masterLR[2], playStep[32], busGr, trackGr[32] }` read zero-copy on `requestAnimationFrame` with **zero JSON, zero `postMessage`, and zero GC**.
  3. **Throttle JSON `status` to event-driven / 0 Hz at rest**: When `!playing && voices == 0 && masterMeter < 1e-5 && !rec && !looperActive`, send **one** resting status and then **0 messages/s** until state changes.
* **What could break**: JUCE plugin and non-SAB fallback don't use `sound-ahead.js`'s `sab`—keep JSON `status` for those backends (which still benefit immediately from omitting unchanged `params`, omitting silent `speechNow.area`, and dropping to 2 Hz / 0 Hz when silent). Any test polling `M.status` updates gets the final resting status immediately on stop.
* **How to measure that it worked**: Count `onStatus` invocations and bytes in `web-backend.js:546` over 10 seconds at rest and 10 seconds playing: at rest, status messages/s drop from **28.85/s (~200 KB/s) to 0/s (0 B/s)**; while playing, main-thread `JSON.parse` & `applyParams` time drops by **>90%**.

---

#### 4. Put the Three Perpetual 60–120 Hz `requestAnimationFrame` Loops & Three Perpetual `setInterval` Pollers to Sleep at Rest (Stopping 240–480 Idle SVG Mutations/s and 8 Layout Reads/s)
* **Files & lines**:
  * [ui/daw.js:547-568] (`frame()` rAF loop #1)
  * [ui/surface.js:1200-1206] (`frame()` rAF loop #2)
  * [ui/daw-playing.js:209-225] (`loopBody` `tick()` rAF loop #3 — `a.setAttribute('stroke-dasharray', ...)` on 4 SVGs every frame)
  * [ui/kit/fx-pictures.js:248-256] (`look()` 10 Hz / rAF loop #4 when effect cards are visible)
  * [ui/surface.js:751-764] (`setInterval(settled, 125)` → `Where.read()` layout reads at [ui/surface-where.js:50, 75])
  * [ui/daw-tracks.js:55, 488-503] (`setInterval(turn, 60)` duplicating `TR.frame()` `turn()`, plus `querySelectorAll('.lvl')` + `Math.log10` every frame)
  * [ui/mod-live.js:260] (`setInterval(..., 200)`)
* **What happens now, how often, and what it costs**:
  * Even when the song is **completely stopped and silent**:
    1. `daw-playing.js:217` (mounted on the default Sound tab) runs at 60–120 Hz and unconditionally calls `a.setAttribute('stroke-dasharray', '0 263.89378290154264')` on 4 `.arc` `<circle>` elements every frame (**240–480 redundant SVG DOM mutations/s**), marking the SVG render tree dirty on every vblank in Safari!
    2. `daw.js:555` runs at 60–120 Hz (doesn't even stop when `document.hidden`!), calling `clock(b)`, `S88ModelPictures.tick()` (`querySelectorAll('svg[data-mp]')` every 60 ms), `TR.frame()` (`querySelectorAll('.lvl')` + `Math.log10` + `style.setProperty('--m', ...)` on 10–35 meters every frame even when all meters are `0`), and `querySelectorAll('.gr')` (`classList.toggle` on every gain-reduction LED).
    3. `surface.js:1200` runs a separate 60–120 Hz rAF loop polling `A.capture.fresh()` and `g.recording()`.
    4. `surface.js:764` runs `setInterval(settled, 125)` (**8×/s forever**), calling `here()` → `Where.read()`, which reads `.offsetWidth`, `.clientWidth`, `.scrollLeft`, and `getBoundingClientRect()` on dock cards—forcing synchronous layout 8×/s right after the rAF loops dirtied styles/SVG attributes!
    5. `daw-tracks.js:55` runs `setInterval(turn, 60)` (**16.7×/s forever**), duplicating `turn()` already called inside `TR.frame()` (`line 502`).
  * **Checked vs. Inferred**: All 3 rAF loops, 3+ intervals, unconditional `setAttribute('stroke-dasharray')`, unguarded `document.querySelectorAll('.lvl')`/`.gr`, and `getBoundingClientRect()` inside `settled()` are **checked**. Display vblank rate (60 Hz standard / 120 Hz ProMotion) is **inferred**.
* **What to do instead**:
  1. Collapse into **one** demand-driven frame loop in `daw.js` that stops scheduling `requestAnimationFrame` as soon as `!playing() && metersAtZero && !P.dragging && !g.recording()` (and when `document.hidden`), re-woken by `M.statusTo` (when `playing` or `masterMeter > 0`), pointer/key input, or `Doc.listeners`:
     ```js
     let raf = 0;
     const wakeFrame = () => { if (!raf && !document.hidden) raf = requestAnimationFrame(frame); };
     // At end of frame():
     const loud = on || M.masterMeter > 1e-4 || M.meters.some(v => v > 1e-4) || P.dragging || LENT.recording?.();
     if (loud && !document.hidden) raf = requestAnimationFrame(frame); else raf = 0;
     ```
  2. In [ui/daw-playing.js:217], cache the previous dash string (`if (dash !== prev[k]) { prev[k] = dash; a.setAttribute('stroke-dasharray', dash); }`) and drive `tick` from the single frame loop instead of a private permanent rAF.
  3. Delete `surface.js:1200` `frame()` (call `bar()` when `A.capture` records or transport state changes), delete `daw-tracks.js:55` `setInterval(turn, 60)`, replace `mod-live.js:260` `setInterval` with `M.statusTo.add(...)`, and replace `surface.js:764` `setInterval(settled, 125)` with a `250 ms` `setTimeout` scheduled only on `scroll`, `resize`, `hashchange`, or `Doc.listeners`.
* **What could break**: Loop-turn fade scheduling (`daw-tracks.js` `turn()`) only acts when `loop.on && playing()` (`daw-tracks.js:35`), which is covered while `frame()` is awake during playback (or better, handled natively by the engine's loop points). Capture's "Keep take" button (`A.capture.fresh()`) must notify `bar()` when notes arrive in `capture.js`.
* **How to measure that it worked**: Open Safari Web Inspector → Timelines with the song stopped: verify **0 `requestAnimationFrame` callbacks, 0 style recalculations, 0 layout passes, and 0 composite paints** occur over a 5-second idle window.

---

#### 5. Let the Safari Ahead-Worker & `s88-ahead` AudioWorklet Sleep When Silent, Scale Wakeups to `WANT`, and Replace 3-Pass JS Sample Loops
* **Files & lines**:
  * [ui/sound-ahead.js:44-76] (`s88-ahead.process`: `Date.now()`, `Atomics.add`, `Atomics.notify` every 4th block)
  * [ui/sound-ahead.js:124-147] (`make()`, `run()`, `Atomics.wait`)
  * [ui/worklet.js:60-93] (`StepMeter.scan` 2-pass per-sample JS loop)
  * [ui/worklet.js:573-582] (scalar JS sample copy loop + `meter.mix`)
* **What happens now, how often, and what it costs**:
  * **At rest (Safari window visible)**: `AudioContext` stays `'running'` whenever the tab is visible ([ui/web-backend.js:317-324] only suspends on hidden coarse-pointer/touch devices or `250 ms` hidden). Every `2.67 ms` (**375×/s**):
    * `s88-ahead.process` copies 256 zero floats, calls **`Date.now()` 375×/s** on the real-time audio thread (`sound-ahead.js:71`), executes `Atomics.add(H, BEAT, 1)` **375×/s**, and calls `Atomics.notify(H, BEAT)` every 4th block (**93.75 kernel thread wakeups/s**, `line 74`).
    * The Worker wakes **93.75×/s** to call WASM `_s88_process(128)` **375×/s** over silence and copy `96,000` zero samples/s in JS loops (`worklet.js:575-580`).
  * **While playing (`WANT = 90` blocks = `240 ms` ahead, [ui/sound-buffer.js:18])**:
    * Even with 90 blocks buffered, `!(at & 3)` wakes the Worker every 4 blocks (`10.7 ms` = **93.75 Hz**) instead of letting it render batches of ~24–32 blocks (`~15 Hz`), sacrificing cache locality and burning 6× extra cross-thread wakeups.
    * On every sounding block, after copying 256 floats sample-by-sample in JS (`worklet.js:575-580`), `StepMeter.scan` (`worklet.js:60-93`) loops over all 128 stereo samples **twice more in JS** (`Math.abs`, `Math.hypot` = **288,000 scalar JS sample iterations/s** total).
  * **Checked vs. Inferred**: `375` blocks/s @ `48 kHz`, `!(at & 3)` = `93.75` `Atomics.notify`/s, `Date.now()` every block, `WANT = 90` (`0.24 s`), and the 3 separate 128-sample JS loops per block are **checked**. Kernel futex wakeup overhead and CPU cache miss cost are **inferred**.
* **What to do instead**:
  1. **Scale `Atomics.notify` batch threshold to `WANT` and sample `Date.now()` once every 16 blocks** in [ui/sound-ahead.js:71-75]:
     ```js
     if ((++this.n & 15) === 0) {
       const now = Date.now() / 1000;
       T[WALL] = now; T[BEHIND] = now - root.currentTime;
     }
     const ready = made - this.at, step = Math.max(1, H[WANT] >> 2);
     if (!load(H, IDLE) && (ready < H[WANT] - step || ready < 8)) {
       Atomics.add(H, BEAT, 1); Atomics.notify(H, BEAT);
     }
     ```
     When `WANT = 90` (song playback), Worker wakeups drop from **93.75/s to ~16.3/s** (rendering 23 blocks cleanly in L1/L2 cache per wakeup); when `WANT = 4` (live keyboard hand), `step = 1`, waking every block (`2.67 ms`) with zero added latency.
  2. **Park the Worker completely when the engine is silent (`H[IDLE] = 1`)**: After `_s88_process` produces 64 consecutive silent blocks while `!playing && !H[MICON] && !clockOn`, set `Atomics.store(H, IDLE, 1)` and sleep in `Atomics.wait(H, SENT, got)` (**0 Hz wakeups, 0% Worker CPU**). `port.postMessage` on the main thread clears `H[IDLE] = 0` and wakes `SENT`/`BEAT` instantly on any note, transport, or edit message.
  3. **Use `out[0].set(samples.subarray(l, l + n))`** in [ui/worklet.js:575-580] and move `StepMeter` jump detection (or gated peak check) into C++ `Engine::process` so JS makes **0 per-sample loops**.
* **What could break**: External MIDI clock input (`this.clockOn`) or armed audio/looper input (`H[MICON]`) requires the engine to keep ticking while stopped—keep `IDLE = 0` whenever `H[MICON] || clockOn || looperRunning || tapeTableRunning`.
* **How to measure that it worked**: Count Worker loop iterations (`watch()` calls in `sound-ahead.js:116`) per second: verify **0/s at rest** (down from 93.75/s) and **~16/s during hands-off playback** (down from 93.75/s), while `S88Glitches` reports 0 dry blocks.

---

#### 6. Eliminate Per-`pointermove` Reverse-Command Search (`A.editBy` / `C.settersOf`) and Dual Whole-Song Invariant Walks (`2× S.invariants`)

**Done, but for the search.** Invariants are looked at only in the parts that are new, and once. The search for the command that sets
a place was measured in node: 0.002 to 0.011 ms of the 0.03 to 0.1 ms that a value takes through `A.editBy`. It stays. A slider's
values are not gathered to one a frame.

* **Files & lines**:
  * [ui/kit/plain.js:62-75] (`valued` calling `o.set(v, id)` synchronously on every raw `pointermove`)
  * [ui/daw.js:73-80] (`set` → `edit` → `A.editBy`)
  * [ui/os/app/shell.js:419-441] (`A.editBy` → `C.settersOf` → `C.exec` with `expect`)
  * [ui/os/core/commands.js:343-391, 443-460] (`C.settersOf`, `C.exec`)
  * [ui/os/doc/store.js:181-237] (`Doc.dispatch` running `S.invariants(M.song)` *and* `S.invariants(d)` at `line 198`, plus all `Doc.rules` and `O.clone` on every drag tick)
  * [ui/os/doc/schema.js:511-570] (`S.invariants`)
* **What happens now, how often, and what it costs**:
  * On macOS Safari with a trackpad or high-rate mouse, dragging any slider/fader/XY handle fires **60–240 `pointermove` events/s**. `plain.js:64` runs `put` → `o.set(v, id)` synchronously on every event without frame coalescing (and 2× per event on 2D XY strips/pads!).
  * Each call goes through `A.editBy([O.set(path, v)])` (`shell.js:419`), which **reverse-searches the command registry** via `C.settersOf(op.path, op.value)` (`commands.js:443` — `withFront`, `placesNow`, `markedPath`, `C.checkArgs`, `C.when`), then runs `C.exec` with `expect: r => same(r, [op])`.
  * `C.exec` calls `Doc.dispatch(r, { label, merge })` (`store.js:181`), which on **every single `pointermove` of a volume fader or filter cutoff**:
    1. Runs `Doc.sync()` (`O.diff(shadow, M.song)`).
    2. Runs `S.checkOp(d, op)`.
    3. Runs **`S.invariants(M.song)` AND `S.invariants(d)`** (`store.js:198`): walking **every track, every pattern (`93`), every pattern lane, every SUB overlap pair, every scene (`pats` bounds & unique IDs), every section (`pc` bounds & scene ref), every chord progression, and every marker in the entire song TWICE**—even though `M.song` was already validated on the previous tick and changing `tracks.0.level` cannot possibly violate scene/pattern/SUB invariants!
    4. Runs all 6 `Doc.rules` (`sameMangles`, `oneAtATime`, `tapeRule`, 3 `rackRules`).
    5. Clones forward & inverse ops via `JSON.parse(JSON.stringify)` (`store.js:211, 217-220`) and fires all `Doc.listeners` (including `S88ModLive`'s full-track `JSON.stringify` at `mod-live.js:244`!).
  * **Checked vs. Inferred**: Synchronous `pointermove` → `A.editBy` → `C.settersOf` → `C.exec` → `2× S.invariants` → `6× Doc.rules` → `3× O.clone` → `Doc.listeners` is **checked**. Pointer event rate (60–240 Hz on macOS) is **inferred**.
* **What to do instead**:
  1. **Remove `S.invariants(M.song)` before-check** in [ui/os/doc/store.js:198] (`M.song` is already invariant-checked on load and after every accepted dispatch!), and skip `S.invariants(d)` + `Doc.rules` when every op is a scalar leaf `set` outside structural/rule paths (`tracks.*.patterns.*.mangles`, `kit`, `scenes`, `sections`, `progs`, `markers`, `tapeTable`, `micro`, `units`):
     ```js
     const STRUCTURAL = /^(scenes|sections|progs|markers|theory)$|^tracks\.\d+\.(cur|mode|kit|sounds)$|^tracks\.\d+\.patterns(\.\d+\.(len|lanes|subs))?$/;
     const needsInvariants = ops.some(o => o.op !== 'set' || !o.path.length || typeof o.value === 'object' || STRUCTURAL.test(o.path.join('.')));
     const after = needsInvariants ? S.invariants(d) : [];
     ```
  2. **Coalesce slider `pointermove` commits to `requestAnimationFrame`** (paint the slider thumb immediately via CSS `--n` on `pointermove`, flush `o.set` once per frame and on `pointerup`), and resolve `[cmdId, fixedArgs]` **once** when constructing `K(label, path)` instead of calling `A.editBy` / `C.settersOf` on every move.
* **What could break**: `store.js:198` currently tolerates a song loaded with a pre-existing broken invariant (`after.filter(e => !before.includes(e))`). Keeping a single boolean `let songClean = !S.invariants(M.song).length` updated on `Doc.load` preserves that exact tolerance without running `S.invariants(M.song)` on every edit!
* **How to measure that it worked**: Run `tests/headless.js` to verify 100% command/schema equivalence, and profile 1,000 `set(['tracks', 0, 'level'])` calls on `band-afrobeat.json`: CPU time per scalar edit drops by **>85%**.

---

#### 7. Remove the Two Duplicate JS Live Arrangement-Automation Runners & Cross-Thread Echo Loop (Move `song.automation` Playback into the C++ Engine)
* **Files & lines**:
  * [ui/daw.js:557] (`X.run(...)` every rAF)
  * [ui/daw-rows.js:393-471] (`run(bar)`, `drumRun`, `knobRun`, `rest`, `rested` whole-song clone)
  * [ui/song-automation.js:97-138] (`findEngineParamIdx` scanning 273 `S88.PARAMS`, `goes`)
  * [ui/os/app/ready.js:24-26] & [ui/os/app/automation.js:273-290] (duplicate `A.auto.tick()` runner!)
  * [ui/os/app/shell.js:433] (`for (const op of ops)` un-batched `A.editBy`)
  * [ui/bridge.js:825-855, 921] (`applyParams` echoing `M.ramp` back into `M.onEngineOps`)
* **What happens now, how often, and what it costs**:
  * First, arrangement automation playback is **implemented twice in two places**: `X.run(bar)` in `ui/daw-rows.js:396` (used by the DAW page, supporting linear curves + drums + host knobs) and `A.auto.tick()` in `ui/os/app/automation.js:273` (used by `A.beat` in rooms, supporting `exp`/`log`/`smooth`/`step` + `offset` mode!).
  * Second, trace what `X.run(bar)` does **every animation frame (60–120 Hz) during playback** of an automated song:
    * For every active lane, `AU.goes` calls `findEngineParamIdx` (`song-automation.js:97`), linearly scanning up to **273 `S88.PARAMS`** entries per lane per frame.
    * **Path A (`q.path` / `drumRun` / studio tracks)**: Pushes ops and calls `A.editBy(ops, 'LANES', null, { played: true })`. Because `A.editBy` (`shell.js:433`) executes `for (const op of ops)` **individually without batching**, *N* lanes moving in one frame trigger ***N* separate `C.settersOf` → `C.exec` → `Doc.dispatch` → `2× S.invariants` → `Doc.rules` → `heardMove` (`querySelectorAll`) cycles** in a single frame, plus `M.commit()` → `patchEdits` walking all 5,773 song nodes!
    * **Path B (`q.index` via `M.ramp`)**: Sends `call('ramp', q.index, x, 'JUMP')` (`postMessage` Main → Worker) → Worker mutates `Studio::doc` via `paramToJson` → 34 ms later `Studio::statusInto` scans all 273 params via `paramsFromJson` and sends `st.params` back (`postMessage` Worker → Main) → `bridge.js` `applyParams` sees `M.paramGet(s, i) !== p[i]`, emits `M.onEngineOps` → `Doc.fromEngine` mutates `M.song` and clones `shadow` → `heardMove` queries the DOM!
    * And because JS mutated `M.song` with transient playback values, `daw-rows.js:457-471` has to maintain `hand` and clone the entire song via `O.clone(song)` in `rested()` (`Doc.atRest`) whenever `Doc.own()` or autosave reads the song while playing!
  * **Checked vs. Inferred**: Both automation files, `273`-entry linear scan, un-batched `A.editBy` loop, `M.ramp` → `status.params` → `applyParams` → `Doc.fromEngine` echo loop, and `rested()` `O.clone` are **checked**. With 8 moving lanes, ~160–240 dispatches/messages per second is **inferred** from step resolution (`1 / q.half`).
* **What to do instead (Remove both JS playback runners and the `hand`/`rested` shadow)**:
  * Evaluate `song.automation` **natively inside C++ `Engine` on the audio clock** (alongside pattern `lanes` and `play.loud`; `Studio::doc` *already* receives `song.automation`, and offline export in `export-page.js` gets sample-accurate curves automatically without JS stepping).
  * Have the engine apply `automation` as a live modulation/target offset on top of `Snapshot::song`'s base values (never overwriting `M.song` or `Studio::doc`!). Then:
    * Delete `X.run`, `rest`, `hand`, `rested`, and `Doc.atRest` in [ui/daw-rows.js:393-493].
    * Delete `A.auto.tick` in [ui/os/app/automation.js:273-290] and unify curve evaluation (`linear`/`exp`/`log`/`smooth`/`step`) in one shared helper for UI drawing only.
    * Drive visual knob indicators passively from `S88ModLive` / SAB telemetry without mutating `M.song`.
* **What could break**: `host:` studio macro knobs (`ui/os/core/hosts.js`) expand one track macro into multiple underlying engine track parameters in JS (`H.expand`); either expand `host:` automation lanes in `playedSong()` when sending to the engine, or keep `host:` evaluation in JS using direct `setValues` without mutating `M.song`.
* **How to measure that it worked**: Play an 8-lane automated song on Safari: verify `Doc.dispatch` and `M.commit` calls during hands-off playback drop to **0/s**, `Doc.own()` requires **0 clones**, and automation timing becomes audio-block accurate (2.67 ms) even if the main thread stalls.

---

#### 8. Remove the Redundant Boot Song Pre-Load, WASM Round-Trip, and Post-Bank `M.resendSong()` (5× `Studio::publish()` & 4× Main-Thread Song Loads at Startup)
* **Files & lines**:
  * [ui/web-backend.js:376-380] (`setSong(initial || JSON.stringify(M.initSong(4)))` + `loadBanks().then(() => { M.resendSong(); M.flush(); })`)
  * [src/stellate88/Studio.cpp:15-27, 42-63] (`loadLibrary` calls `publish()`, `loadTables` calls `publish()`)
  * [ui/bridge.js:644-680, 1572] (`await fetchSong()` → `call('getSong')` + `sent = JSON.parse(JSON.stringify(M.song))`)
  * [ui/os/app/ready.js:11-16] (`Doc.load(M.song)`)
  * [ui/daw.js:779-786] (`openPage()` replacing it with `kept` or `blank()`, plus `setTimeout(home, 200)` in `open()` at `line 158`)
* **What happens now, how often, and what it costs**:
  * On every normal browser page load (`index.html`, without `?demo=river`):
    1. `web-backend.js:378` stringifies `M.initSong(4)` (`58,445 B`) and sends `setSong` to the Worker → C++ parses JSON and runs **`Studio::publish()` #1** (`songFromJson` + `last` copy).
    2. `bridge.js:1572` calls `await fetchSong()`, asking the Worker (`getSong`) to dump that exact JSON *back* to a string across `postMessage`, `JSON.parse`s it, runs `M.migrateSong`, and clones **`sent = JSON.parse(JSON.stringify(M.song))`**.
    3. `ready.js:11` calls `Doc.load(M.song)`, which runs `S.migrate` (another `JSON.parse(JSON.stringify)` + 7 migration walks), `S.validate` (all 544 nodes), clones **`shadow = O.clone(M.song)`**, and triggers `M.commit()` → `patchEdits`.
    4. `daw.js:779-786` (`openPage`) immediately **discards that song** and loads the user's saved `kept` song (e.g., `150–336 KB`) or `blank()`, running `Doc.load` #2 (full clone + 7 migration walks + full `S.validate` + `shadow` clone) and `M.setSong` (`JSON.stringify` + `sent` clone + `postMessage`) → C++ **`Studio::publish()` #2**.
    5. Seconds later, while the user is already interacting with the page, `loadBanks()` finishes streaming the sample and wavetable manifests: `Studio::loadLibrary` (`Studio.cpp:18`) runs **`Studio::publish()` #3**, `Studio::loadTables` (`Studio.cpp:25`) runs **`Studio::publish()` #4**, and then `web-backend.js:379` runs **`M.resendSong(); M.flush();`**—which sets `sent = null`, **synchronously `JSON.stringify`s and `JSON.parse(JSON.stringify)`-clones the entire 150–336 KB song on the main thread** (`8–20 ms` main-thread stall!), transfers it to the Worker, and triggers C++ `Json::parse` + **`Studio::publish()` #5** even though `Studio::doc` in C++ *already had the song and already re-published it in steps #3 and #4*!
  * **Checked vs. Inferred**: All 5 `Studio::publish()` triggers and all 4 main-thread song parse/clone passes are **checked** directly in code. The 8–20 ms main-thread freeze when `banked` resolves on a 150–336 KB song is **inferred**.
* **What to do instead**:
  1. Delete `M.resendSong(); M.flush();` from `loadBanks().then(...)` in [ui/web-backend.js:379] (`Studio::loadLibrary` and `Studio::loadTables` already call `publish()` in C++ against `Studio::doc`; only `revive()` after a Worker crash needs `M.resendSong()`, which it already calls at `web-backend.js:294`).
  2. In browser mode (`!juce && !native`), do not `setSong(M.initSong(4))` in `web-backend.js:378` or `await fetchSong()` in `bridge.js:1572`; initialize `M.song` lightweightly on the main thread and let `openPage()` (`daw.js:779-786`) perform **one** `Doc.load` and **one** `setSong` to the Worker.
* **What could break**: Headless/non-DAW test pages that load `bridge.js` + `ready.js` without `daw.js` expect `M.song` to exist after `M.ready`—if `!M.song`, `ready.js` can initialize `Doc.load(M.initSong(4))` lazily only when `daw.js` isn't present, or `daw.js` can supply the initial song before `ready.js`.
* **How to measure that it worked**: Log `Studio::publish` count and main-thread `JSON.stringify` bytes from navigation start until 5 seconds after `loadBanks`: `Studio::publish` calls drop from **5 to 2** (1 song load + 1 combined bank load), `getSong` boot round-trips drop from **1 to 0**, and the post-boot main-thread stall when ROM manifests finish disappears (**0 ms**).

---

#### 9. Stop Unconditional 30-Second Autosave & 600 ms Save From Triple-Stringifying Unchanged Songs and Blocking Main Thread on `localStorage.setItem`

**Done.** One text, of the parts that are new, and none when the song is the same object. It is made when the page is idle and no hand
is on anything. The small store is still written first, and at once; playback does not put it off.

* **Files & lines**:
  * [ui/kept-song.js:27-76] (`put`, `putSnapshot`, `startAutosave` `flush`)
  * [ui/daw-rows.js:495] (`const plain = () => O.clone(window.S88Doc.own())`)
  * [ui/daw.js:570-579, 793] (`save()` 600 ms timer + `startAutosave(..., 30000)`)
* **What happens now, how often, and what it costs**:
  * **Every 30 seconds forever—even at complete rest with zero edits, or right in the middle of playback**:
    `startAutosave` ([ui/kept-song.js:72]) calls `flush(false)` (`lines 61-69`):
    1. Calls `getSong()` → `X.plain()` (`daw-rows.js:495`) → `O.clone(Doc.own())`, which runs **`JSON.parse(JSON.stringify(song))`** (**Serialize #1 + Parse #1**) just to hand `s` to `JSON.stringify`!
    2. Calls `put(s)` (`kept-song.js:27`), which runs **`JSON.stringify(s)`** (**Serialize #2**) and synchronously writes `localStorage.setItem('s88_daw_song', raw)` (**blocking Safari's main thread** on synchronous storage/IPC!).
    3. Calls `putSnapshot(s)` (`kept-song.js:35-38`), which runs **`JSON.stringify(s)`** (**Serialize #3**) and hashes every character in JS (`hashStr(raw)`, 150,098–335,861 iterations) before discovering `h === lastSnapHash`!
  * **600 ms after every edit (`daw.js:574`)**: `flushSong()` runs `S88KeptSong.put(X.plain())` (**Serialize #1 + Parse #1 + Serialize #2 + synchronous `localStorage.setItem`**), often firing **mid-playback** right after a user adjusts a knob!
  * **Reckoned cost**: On `band-afrobeat.json` (`335,861 B`), every 30-second tick does **3 full stringifies + 1 full parse + 1 FNV-1a scan = 1.34 MB of synchronous JSON/string work + a blocking `localStorage.setItem` write (~10–25 ms main-thread freeze)** even when nothing changed!
  * **Checked vs. Inferred**: All 3 `JSON.stringify`s, 1 `JSON.parse`, `hashStr`, lack of dirty-check in `flush()`, and synchronous `localStorage.setItem` are **checked**. The 10–25 ms Safari main-thread stall on 336 KB is **inferred**.
* **What to do instead**:
  1. Never `O.clone` before `JSON.stringify` (`Doc.own()` is immutable!), skip `flush` completely when `Doc.own() === lastSavedRef`, stringify **once**, and write asynchronously to IndexedDB during normal operation (only touching synchronous `localStorage` if <64 KB on `pagehide`, and deferring the 600 ms / 30 s write until transport stops or user rests if >5 ms):
     ```js
     // ui/daw-rows.js:495
     const plain = () => window.S88Doc.own(); // zero clone; immutable structural-sharing root

     // ui/kept-song.js
     let lastSaved = null, lastRaw = '';
     function put(s) {
       if (s === lastSaved) return lastRaw;
       lastSaved = s; lastRaw = JSON.stringify(s);
       large('stellate_song', 'song', 'readwrite', q => q.put(lastRaw, KEY), true);
       return lastRaw;
     }
     // In flush(force):
     const s = getSong?.();
     if (!s?.tracks?.length || (!force && s === lastSaved)) return;
     const raw = put(s); // stringifies at most ONCE, reuses raw in putSnapshot!
     putSnapshotRaw(s, raw, { ...getMeta?.(), force });
     ```
  2. In `kept-song.js:21`, cache the open `IDBDatabase` handle instead of calling `await indexedDB.databases()` + `indexedDB.open(...)` + `db.close()` on every single read/write!
* **What could break**: `get()` reads `small.get(KEY) || await large(...)` (`kept-song.js:28`)! If `localStorage` still holds an older version of `KEY` from a previous session while newer saves go only to IndexedDB, `small.get(KEY)` would shadow IndexedDB—so call `small.drop(KEY)` once when writing to IndexedDB (which `line 27` already does on quota overflow).
* **How to measure that it worked**: Time `flush(false)` with `performance.now()` over 2 minutes at rest: cost every 30 s drops from **10–25 ms (1.34 MB JSON churn) to 0.001 ms (1 pointer equality check)**; post-edit save drops from **2× stringify + 1× parse + sync `localStorage` to 1× stringify + async IDB**.

---

#### 10. Remove `S88ModLive`'s Global `document.body` `MutationObserver` & Per-Edit Mod/LFO `JSON.stringify`, and Disconnect Leaked `ResizeObserver`s
* **Files & lines**:
  * [ui/mod-live.js:198-221, 244-259] (`written()` `JSON.stringify` on every `Doc` dispatch; `MutationObserver` on `document.body` `{ childList: true, subtree: true }` calling `scan()`)
  * [ui/kit/controls.js:101] (`new ResizeObserver(() => paint()).observe(cv)` never disconnected in `S88Controls.cube`)
  * [ui/doc-views.js:164], [ui/tape-table.js:202], [ui/life-lab.js:52] (`ResizeObserver`s never disconnected)
* **What happens now, how often, and what it costs**:
  * **On every non-played `Doc` edit (60–240×/s during any fader/knob drag!)**: `S88ModLive`'s `Doc.listeners` callback ([ui/mod-live.js:255-259]) calls `written()` (`line 244`), mapping over **every track and every kit pad in the song** and calling `JSON.stringify(...)` on all modulation routes and LFO objects (including 32-step `steps` and 16-point `pts` arrays) just to check if `mod` or `lfo` changed—ignoring the `ops` parameter passed right into the listener!
  * **On every DOM insertion anywhere in `document.body`** (every `g.paint()`, toast `.say`, menu popup, or room mount): `S88ModLive`'s `MutationObserver` on `document.body` (`{ childList: true, subtree: true }`, `lines 252-254`) walks `[...q.addedNodes]` calling `e.querySelector('.rg[data-k], .rg[data-song], .rg-strip, .pc-pad, .fxp')` and triggers `scan()` (`lines 198-221`), which unobserving/re-observing `IntersectionObserver` across **every control in the entire `document`** (`document.querySelectorAll`), rebuilds all `marks`, and draws them synchronously in the microtask checkpoint right after `replaceChildren`.
  * **Observer leaks across repaints**: Every time `work.paint` rebuilds the Sound dock on a track with wavecube controls, `S88Controls.cube` ([ui/kit/controls.js:101]) creates `const ro = new ResizeObserver(() => paint()); ro.observe(cv);` and **never calls `ro.disconnect()`** when `replaceChildren` detaches the old dock (unlike `fx-pictures.js:285`, which tracks `views` and calls `ro.disconnect()`). Each `paint()` leaks active `ResizeObserver` instances + `<canvas>` closures (`G`, `trail`, 2D context) until GC/observation teardown; the same missing `disconnect()` appears in [ui/doc-views.js:164], [ui/tape-table.js:202], and [ui/life-lab.js:52].
  * **Checked vs. Inferred**: `written()` `JSON.stringify` on every `Doc` listener call, `{ childList: true, subtree: true }` `MutationObserver` on `document.body`, full-document `scan()`, and missing `ro.disconnect()` in all 4 files are **checked**. Accumulated retained canvas memory per 50 Sound-tab repaints (~15–40 MB depending on cube canvas count/DPR) is **inferred**.
* **What to do instead**:
  1. **Inspect `ops` directly instead of `JSON.stringify`ing all tracks' `mod`/`lfo`**, and **delete the global `document.body` `MutationObserver`** (call `S88ModLive.scan(box)` explicitly from `work.paint` only on the container that was just redrawn):
     ```js
     // ui/mod-live.js:255 — O(ops.length), zero allocations, zero JSON.stringify
     const touchesMod = ops => ops.some(o => !o.path.length || (o.path[0] === 'tracks' && (o.path.length <= 3 || o.path.includes('mod') || o.path.includes('lfo'))));
     W.S88Doc.listeners.push((why, ops, _rec, more) => {
       if (more?.played) return;
       if (why === 'load' || touchesMod(ops)) dirty = true;
       stir();
     });
     ```
  2. In [ui/kit/controls.js:101-106], store `e._ro = ro` on every cube (whether `o.live` or not) and disconnect it when `!e.isConnected` inside `follow()` (or better, use a **single shared module-level `ResizeObserver`** storing callbacks in a `WeakMap<Element, () => void>`, so detached canvases are collected automatically without per-widget observer objects!).
* **What could break**: Dynamically opened popovers/menus with `.rg` controls (like `tempoMenu` in `daw.js:133`, which has `bpm` and `swing` ranges) won't trigger `S88ModLive.scan` if `MutationObserver` is removed unless `P.menu` calls `S88ModLive?.scan(pop)` when opening a menu (1 line in `ui/kit/plain.js`).
* **How to measure that it worked**: Check `S88ModLive.spent` (`mod-live.js:225`) and profile a fader drag + 50 Sound-tab switches in Safari Web Inspector → Memory / Timelines: `written()` `JSON.stringify` time during fader drags drops to **0 ms**, microtask `MutationObserver` spikes after `paint()` disappear, and detached `<canvas>` count in heap snapshots stays **0**.
