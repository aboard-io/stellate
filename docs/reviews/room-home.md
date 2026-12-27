Ordered worst first. Every item was verified by reading the code only (nothing changed).

---

### 1. Opening a Room or player track's Face crashes (`404` + `TypeError`), and its preset menu corrupts Room presets
- **Where:** [tabletop.js](ui/os/core/tabletop.js#L607), [tabletop.js](ui/os/core/tabletop.js#L625), [track-studio.js](ui/track-studio.js#L26-L28), [room-parts.js](ui/room-parts.js#L84), [room-face.js](ui/room-face.js#L31), [room-face.js](ui/room-face.js#L39)
- **What goes wrong:**
  1. Both `tabletop` and `stand` register `face: 'frame', frame: { kind: 'lab', id: 'table' }`.
  2. Put a Room on Track 1 (e.g. `#room/first`, or add a player track with `stand.add`), select that track in Arrange → **Sound** → click **Open studio** (`daw-voice.js:40`, `g.enter('room:face')`) or **Open it** from Neuron (`room-neuron.js:291`).
  3. `room-face.js:31` embeds `room.html#track:<T>`. `room-parts.js:84` loads `['track', 'studio', 'studio']` (neither `table` nor `S88LessonRoom`).
  4. `track-studio.js:26` fetches `spl/studios/table.spl` (does not exist in `ui/spl/studios/` → 404), then line 28 calls `R.mountRoom(el, { id: 'table', ... })` and evaluates `root.S88LessonRoom.kernel`, throwing `TypeError: Cannot read properties of undefined (reading 'kernel')`.
  5. Additionally, picking any preset from the Face bar's preset `<select>` on a `tabletop` track (`room-face.js:39`) executes `instrument.state` directly instead of `room.use`, skipping `room.tape.use`, `p.players` creation/cleanup, `p.riff`, and `p.brings`.
- **Sureness:** Certain.
- **Smallest mend:** In `daw-voice.js` / `room-neuron.js` (or `room-face.js`), route `tabletop` and `stand` tracks to `g.enter('room')` instead of `room.html#track:<T>`, and if `room-face.js:39` remains reachable for `tabletop`, dispatch `room.use` instead of `instrument.state`.

---

### 2. `room-parts.js` still lists `'table'` instead of `'room'` in `VIDEO`, so opening `#room` fresh skips `videoReady()` — breaking TVs, `room.clip`, and poisoning the 3D solid cache for the whole session
- **Where:** [room-parts.js](ui/room-parts.js#L76), [room.html](ui/room.html#L58), [video-engine.js](ui/video-engine.js#L646-L658), [video-engine.js](ui/video-engine.js#L1842)
- **What goes wrong:**
  1. Reload the page fresh (do not open the Video editor or Video row), navigate straight to `#room/videotape`, and record a loop (or set a TV's `HEAD` to `Straight`).
  2. `room.html:58` checks `S88RoomParts.VIDEO.includes(id.replace(/^lab:/, ''))`. Because the Room's id is now `'room'` (`surface.js:505`), `['visuals', 'table'].includes('room')` is `false`, so `videoReady()` (`daw-rows.js:580`) never runs.
  3. `S88SolidLib`, `S88VideoFx`, `S88VideoGlitch`, `S88VideoGPU`, `kit/video.js` (`S88Video`), `ensureVseStarted`, and `S88VideoEngine.plugIn()` are never loaded or invoked.
  4. On TVs and `room.clip`: every `video-fx` card, glitch effect, and codec wipe is skipped; VSE objects fall back to 2D procedural drawings instead of GPU/WASM VSE; and `getMesh('SOLID3D', obj)` (`video-engine.js:647-657`) substitutes `TORUS3D` for every 3D solid in the default film (Duck, Teapot, Pineapple) **and caches that torus under `'SOLID:CREATURES/DUCK'` in `rt.meshCache`**. Even after later opening the Video editor (which loads `S88SolidLib`) and exporting, those 3D solids stay donuts for the rest of the session.
- **Sureness:** Certain.
- **Smallest mend:** Include `'room'` in `VIDEO` (`ui/room-parts.js:76`) — or better, call `videoReady()` lazily when a `screen` exists in the Room — and do not cache the `TORUS3D` fallback in `rt.meshCache` when `root.S88SolidLib` is absent (`video-engine.js:657`).

---

### 3. Television pictures and `room.clip` disagree across live playback, seeking/jumping, and exported film
- **Where:** [videotape.js](ui/videotape.js#L21-L26), [videotape.js](ui/videotape.js#L49), [videotape.js](ui/videotape.js#L58-L71), [tape-table.js](ui/os/app/tape-table.js#L153-L160), [tape-table.js](ui/os/app/tape-table.js#L256), [tape-table.js](ui/os/app/tape-table.js#L440), [video-engine.js](ui/video-engine.js#L2066-L2069), [video-engine.js](ui/video-engine.js#L2671)
- **What goes wrong:**
  1. **`clip()` discards `head`, `T.back`, and `loopBars`:** In `#room/videotape` (Head 1 at `at=0.06`, Head 3 at `at=0.45`), record a loop and run `room.clip` (**Put in film**) on the Head 3 TV. `videotape.js:68-71` does `void head;` and iterates `place = i / 64`, ignoring `T.heads[head - 1].at` and `T.back`, so Head 1 and Head 3 export identical clips out of phase with what Head 3 displays. It also omits `loopBars` on the created `CLIP`, so `video-engine.js:2067` stretches one lap across the whole scene (`localFrac`) instead of looping at the tape's bar length.
  2. **`songAt()` renders at hardcoded 120 BPM and whatever `E.W`/`E.H` shape was last set:** `videotape.js:24` calls `E.still()` without `{ bpm: Number(song.bpm) || 120 }` (`video-engine.js:2671` defaults to `bpm: 120`), and never calls `E.setShape(p.shape || 'WIDE')` before sizing `sheet`. Non-120 BPM songs and `SQUARE`/`TALL` films render differently on TVs and `room.clip` than in Video playback/export.
  3. **`ranTo()` advances while the tape is stopped (`always = 0`) and wall-clock throttle drops jumps:** When `t.run === 1`, `t.always === 0`, and transport is stopped (`n.speed === 0`), `videotape.js:49` only checks `t.run === 0`, extrapolating `pos` forward up to `0.25s` and snapping back 20×/s so a stopped TV jitters. Also `videotape.js:61` returns the stale cached canvas if `picture()` is called within 34 ms of the previous draw, so seeking transport or changing `SHOWS`/`HEAD` right after a draw shows the pre-jump frame when idle.
  4. **Stale/missed `tapeTable.took` beat:** `room.tape.clear` (`tape-table.js:256`) and `room.tape.chord`/`room.tape.drone` (`tape-table.js:440`, which loads directly into `PLAY` via `tablePut` without entering `REC`) never clear/reset `tapeTable.took`. Record at bar 8, then **Take the tape off** and **Add a sound → Chord**: `tapeTable.took` stays at beat 28 instead of `0`, so TVs film bar 8+ instead of bar 1. Likewise, a short loop whose `REC` completes between two 20 Hz status ticks never captures `took`.
- **Sureness:** Certain.
- **Smallest mend:** In `videotape.js`: compute `place = head > 0 ? wrap((T.back ? -i / 64 : i / 64) - T.heads[head - 1].at) : i / 64` in `clip()` and set `loopBars: T.lock === 'BARS' ? T.bars : 0`; call `E.setShape(p.shape || 'WIDE')` and pass `{ bpm: Number(song.bpm) || 120 }` to `E.still()`; check `!(n.speed > 0)` in `ranTo()`; skip the 34 ms throttle when `shows`/`head`/`rev` or `!taped` beat changed. In `tape-table.js`: clear `tapeTable.took` in `room.tape.clear` and reset it to `0` on `tablePut` (and capture `took` on `RECORD` start or from engine status).

---

### 4. Cannot switch between Room presets sharing the same `(kinds, tape)` via Library or URL hash
- **Where:** [page.js](ui/table/page.js#L514-L522), [tabletop.js](ui/os/core/tabletop.js#L578-L579), [pegwheel/start.json](ui/table/things/pegwheel/start.json#L2)
- **What goes wrong:**
  1. Open `#room/first` (*Fan*) or `#room/drums` (*Clockwork drum machine*).
  2. Click *Fan in the air* (`#room/air`) or *Five wheels that cross* (`#room/crossing`) in the Library (or set `location.hash`).
  3. `page.js:514` checks `like = p => kinds(p) === kinds(table()) && (!p.tape || M.song.tapeTable?.name === p.tape)`. Both pairs (`first`/`air`: `fan,in,out`; `drums`/`crossing`: `mainspring` + 5× `pegwheel`) have identical sorted `kinds` and no `tape`.
  4. Line 518 updates `begun = v` (changing the URL hash to `#room/air` or `#room/crossing`), then line 519 hits `if (other && like(start)) return;`, leaving the previous room loaded untouched.
- **Sureness:** Certain.
- **Smallest mend:** Record the starting preset `id` on the room state (or check `begun === v` when `like(start)` is true, plus compare `from`/`strings`/thing positions) instead of matching only sorted `kinds`.

---

### 5. `.pl.tb button` overrides `.tt-stop` and `.tt-span`, misaligning and overlapping the tape time-lane buttons
- **Where:** [table.css](ui/table/table.css#L65), [tape-table.css](ui/tape-table.css#L40), [tape-table.css](ui/tape-table.css#L44), [room-parts.js](ui/room-parts.js#L67)
- **What goes wrong:**
  1. Open `#room/bark` or `#room/videotape` and inspect the `.tt-lane` bar in the Tape machine panel.
  2. `table.css` loads after `tape-table.css` (`room-parts.js:67`) and applies `.pl.tb button { min-width: 44px; min-height: 44px; }` (specificity `0,2,1`), overriding `.tt .tt-stop` and `.tt .tt-span` (`0,2,0`, `min-width: 0; min-height: 0;`).
  3. Every `.tt-stop` inflates from 24×24 to 44×44 while keeping `top: calc(50% - 12px); margin-left: -12px; line-height: 24px;`, shifting every head/log stop 10 px down and 10 px right off its true position on the lane and overflowing below `.tt-lane`; narrow `.tt-span` buttons inflate to 44 px wide/tall and overlap neighboring spans. (`tests/browser/room-tape.mjs:29` skipped `!e.closest('.tt-lane')`.)
- **Sureness:** Certain.
- **Smallest mend:** Change `table.css:65` to `.pl.tb button:not(.tt-span):not(.tt-stop)`, and give `.tt-stop` a centered 44×44 hit area (`top: 0; margin-left: -22px; width: 44px; height: 44px;`) drawing the 24 px dot via `::before` so phone touch targets stay ≥ 44 px without offsetting or overlapping.

---

### 6. Television (`screen`) hit testing, frustum culling, and solid collision miss what is drawn when resized or raised
- **Where:** [screen/look.js](ui/table/things/screen/look.js#L14-L18), [screen/thing.spl](ui/table/things/screen/thing.spl#L10-L14), [tabletop.js](ui/os/core/tabletop.js#L69), [tape-room.js](ui/tape-room.js#L514), [stand.js](ui/table/stand.js#L260)
- **What goes wrong:**
  1. Add a `Television` and select its built-in **Wall** preset (`SIZE = 85` → 139 cm wide, `RISE = 36` → 74 cm high) or raise `Height` (`RISE = 100` → 180 cm high).
  2. `screen/look.js` scales and raises the cabinet up to 164 cm wide and 225 cm tall, with no `hull`, while `screen/thing.spl:10-14` and `sizeOf()` remain fixed at `48 × 20 × 49 cm`.
  3. Clicking/dragging the upper or outer screen misses completely (`tape-room.js:514` only tests `y = 7.4..44.1 cm` with radius `17.3 cm`), zooming in on a raised/wide TV frustum-culls the whole TV away (`stand.js:260` culls at `y = 24.5 cm`, radius `29 cm`), and solid collision lets a wide Wall TV clip through neighboring things.
- **Sureness:** Certain.
- **Smallest mend:** Make `sizeOf`/`solidsOf` account for `screen`'s `SIZE`/`RISE` (and add `hull(set)` in `screen/look.js` and height-aware pick points / culling radius in `stand.js:243,260`).

---

### 7. Room 3D meshes, cords, and TV textures go permanently blank after WebGL context loss/restore
- **Where:** [stand.js](ui/table/stand.js#L111-L125), [stand.js](ui/table/stand.js#L176-L196), [tape-room.js](ui/tape-room.js#L235)
- **What goes wrong:**
  1. Open `#room/videotape` and trigger `webglcontextlost` followed by `webglcontextrestored` (e.g. mobile Safari backgrounding or GPU reset).
  2. `tape-room.js:235` rebuilds its own GL programs/buffers/textures, and `optics.js:330` drops its cache on `webglcontextlost`.
  3. `stand.js` has no `webglcontextrestored` handler: `made`, `own`, `cords`, `asked`, and `films` keep dead `WebGLVertexArrayObject`/`WebGLBuffer`/`WebGLTexture` handles from the lost context (and `films` retains matching `f.stamp`, skipping re-upload), so things, strings, and TVs fail to render until the Room is reopened.
- **Sureness:** Certain.
- **Smallest mend:** Notify `stand.js` from `tape-room.js:235`'s `back()` handler (or attach a `webglcontextrestored` listener in `stand.js`) to clear `made`, `cords`, `asked`, `films` and rebuild `own`.

---

### 8. Room re-renders 3D WebGL at 60 fps forever whenever a tape exists in the song (even with no tape machine in the Room or tape stopped), and spins `requestAnimationFrame` while hidden
- **Where:** [page.js](ui/table/page.js#L479), [page.js](ui/table/page.js#L492-L494)
- **What goes wrong:**
  1. Record a tape in `#room/bark`, then either stop it (`room.tape.run` off) or switch to `#room/first` (a Room with no `tape` machine).
  2. `stirs()` (`page.js:479`) checks `A.tapeNow()?.state === 'PLAY' || A.tapeNow()?.state === 'REC'` without checking `taped()` or whether the tape is actually turning (`speed > 0`). The Room redraws the entire 3D WebGL scene (shadows, reflections, optics) at 60 fps indefinitely while nothing moves.
  3. Separately, `frame()` (`page.js:493`) schedules `requestAnimationFrame(frame)` unconditionally even when `document.hidden`, `stage.hidden` (Plain view), or idle.
- **Sureness:** Certain.
- **Smallest mend:** Gate the tape clause in `stirs()` on `!!taped() && (A.tapeNow()?.state === 'REC' || (A.tapeNow()?.state === 'PLAY' && Math.abs(A.tapeNow()?.speed || 0) > 1e-4))`, and pause/resume the RAF loop on `visibilitychange` / idle / input.

---

### 9. Focusable canvas handles (`tb-turn`, `tb-out`) do nothing with the keyboard, and closing the Room leaks timers / drag state
- **Where:** [page.js](ui/table/page.js#L281-L282), [page.js](ui/table/page.js#L329), [page.js](ui/table/page.js#L510), [tape.js](ui/table/tape.js#L165), [tape.js](ui/table/tape.js#L210), [throw-hand.js](ui/table/throw-hand.js#L87)
- **What goes wrong:**
  1. **Dead keyboard buttons:** `paintHandles()` (`page.js:281-282`) creates focusable `<button>` elements for rotate (`tb-turn`) and output sockets (`tb-out`) with `onclick: () => {}` and only a `pointerdown` listener. Tabbing to them and pressing Enter/Space does nothing.
  2. **Leaked timers & drag state on close:** `page.off()` (`page.js:510`) never calls `clearTimeout(lingers)` (`page.js:329`) or `tray?.off()` (`throw-hand.js:87`, leaving module-level `held` set if closed mid-drag). And `parts.off()` (`tape.js:210`) never clears a pending `q.wait` timeout (`tape.js:165`), so closing the Room within 160 ms of pressing the tape still executes `room.tape.pull { cm: 0, hold: true }` after unmount, holding the tape stopped.
- **Sureness:** Certain.
- **Smallest mend:** Give `tb-turn` / `tb-out` keyboard `onclick` actions (e.g. turn 15° / open lead-to menu) or set `tabindex: -1`; track pending `q.wait` in `tape.js` and clear it in `parts.off()`; call `clearTimeout(lingers)` and `tray?.off()` in `page.off()`.

---

### 10. Two ways to the same thing disagree: `room.clip` `HEAD` gate vs UI panel, and Tape Speed dial range vs command range
- **Where:** [tabletop.js](ui/os/app/tabletop.js#L54), [tabletop.js](ui/os/app/tabletop.js#L212), [page.js](ui/table/page.js#L224), [tape.js](ui/table/tape.js#L118), [tape-table.js](ui/os/app/tape-table.js#L271)
- **What goes wrong:**
  1. `screen`'s `HEAD` is `choice 0 4`. Setting `room.set { slot, key: 'HEAD', value: 10 }` gives raw value `10 > 0` while `Math.round(T.meant(dial, 10)) === 0` (*Straight*). `page.js:224` hides **Put in film** via `T.meant(...) > 0`, whereas `clipNo()` (`ui/os/app/tabletop.js:54`) checks raw `T.value(t, 'HEAD') > 0`, allowing `room.clip` to run on a Straight TV and pass `head: 0`.
  2. `room.tape.speed` (`tape-table.js:271`) allows `2..80 cm/s`, while the Room Tape panel dial (`tape.js:118`) clamps to `4.75..38.1 cm/s`. Loading a song or running a script with speed `2` or `60 cm/s` displays a clamped value in the UI and touching the dial snaps it into `[4.75, 38.1]`.
- **Sureness:** Certain.
- **Smallest mend:** Check `Math.round(T.meant(T.dial(T.kind('screen'), 'HEAD'), T.value(t, 'HEAD'))) > 0` in `clipNo()`, and align `tape.js:118`'s min/max with `room.tape.speed` (`2..80`).

---

### 11. `A.tabletopRule` moves the tape machine box without collision settling
- **Where:** [tabletop.js](ui/os/app/tabletop.js#L327-L332)
- **What goes wrong:**
  1. Place another thing close beside the `tape` machine box, then move a tape post/log (`room.tape.move`) or resize the tape (`room.tape.bars`) so `loopOf(b).box` shifts toward that thing.
  2. `A.tabletopRule` (`ui/os/app/tabletop.js:331`) overwrites `tracks[t].host.state.things[i]` (`x`, `y`) directly without running `T.state(..., loop(is))` / `Solid.near`, allowing the tape machine box to land overlapping the neighbor until the next `room.*` edit jumps them apart.
- **Sureness:** High.
- **Smallest mend:** Run the updated state through `T.state(..., loop(is))` (or `Solid.near`) inside `A.tabletopRule`.

---

### 12. Heavy work done when `#room` opens that could wait (4.24 MB Rapier bundle, 56 `look.js` files, 33 unrelated CSS sheets)
- **Where:** [page.js](ui/table/page.js#L292), [room-parts.js](ui/room-parts.js#L89), [room.html](ui/room.html#L9-L44)
- **What goes wrong:**
  1. Open `#room` (even the empty preset picker, Plain view, or a 3-thing room).
  2. `room.html:9-44` synchronously loads 33 CSS files for unrelated rooms (`rack-*.css`, `stellate-85.css`, `model-d.css`, `synthbook.css`, `drone-machine.css`, `fourth-hand.css`, `sextant.css`, `lesson-acoustics.css`, `lesson-production.css`, etc.).
  3. `room-parts.js:89` fetches and evaluates all 56 `table/things/*/look.js` files (395 KB, 56 HTTP requests) plus `optics.js`, `piano-life.js`, `piano-roll.js`, and `throw-hand.js` up front before showing `#room`.
  4. `page.js:292` calls `Hands.load()` unconditionally on mount, fetching and initializing the 4.24 MB `ui/lib/rapier/rapier.js` physics bundle even when the Room is empty, in Plain view, or before the user ever drags an object.
- **Sureness:** Certain.
- **Smallest mend:** Defer `Hands.load()` until a room is loaded in 3D and first interacted with (drag/key nudge); load `table/things/<kind>/look.js` on demand for kinds actually in `state.things`; move room-specific stylesheets from `room.html` into `S88RoomParts.STYLES`.

---

### 13. Non-finite (`NaN`/`Infinity`) numbers in glass lens shader, tape dish ring, vertical pin slider, piano tap, and `room.gesture`
- **Where:** [optics.js](ui/room/optics.js#L233), [optics.js](ui/room/optics.js#L256-L259), [tape-room.js](ui/tape-room.js#L470), [page.js](ui/table/page.js#L65), [piano-hand.js](ui/table/piano-hand.js#L129), [tabletop.js](ui/os/core/tabletop.js#L334), [tabletop.js](ui/os/core/tabletop.js#L570)
- **What goes wrong:**
  - `optics.js:233,256,259`: In the `LENS` fragment shader, `(side * h - e.z) / r.z` has no guard for `abs(r.z) < 0.001` (unlike `SCOPE` at line 236) and `side = sign(e.z)` is `0` when `e.z == 0`, producing `Inf`/`NaN` at edge-on viewing angles.
  - `tape-room.js:470`: On a loaded song with `tapeTable.dish > 0` and no wrapping things (`schema.js:474` allows `things` length `0`), `on.reduce(...) / on.length` divides by `0` and uploads `NaN` in the ring `model` uniform.
  - `page.js:65`: `(b.bottom - 22 - y) / (b.height - 57)` divides by `0` or flips sign when `.tb-pin`'s height (`min(46%, 230px)`) is `<= 57px` on a short landscape viewport, sending `NaN` to `room.set`.
  - `piano-hand.js:129`: `(g.from[0] - a[0]) / (b[0] - a[0])` divides by `0` if keys 62 and 64 project to the same screen X from a side-on camera angle.
  - `ui/os/core/tabletop.js:334,570`: `gesture` and `state()` do not check `l.every(Number.isFinite)` on `gestures[i][2]` (unlike `pour` and `thrown`), allowing `NaN`/`Infinity` into `state.gestures` (which serializes as `null` in saved JSON).
- **Sureness:** Certain (`optics.js`, `tape-room.js`, `tabletop.js`); High (`page.js`, `piano-hand.js`).
- **Smallest mend:** Guard `abs(r.z) < 1e-4` and `side = e.z >= 0. ? 1. : -1.` in `optics.js`; guard `if (on.length)` in `tape-room.js:470`; use `Math.max(1, b.height - 57)` in `page.js:65`; guard `Math.abs(b[0] - a[0]) > 1e-3` in `piano-hand.js:129`; require `g[2].every(Number.isFinite)` in `ui/os/core/tabletop.js:334,567`.
