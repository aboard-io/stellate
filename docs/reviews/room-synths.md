Here are the real faults found in the changed files, ordered worst first.

---

### 1. All cached synth panels turn black (`GL_INVALID_OPERATION`) after leaving and returning to the Room
- **Files & lines:** [ui/room/synth.js:173](ui/room/synth.js#L173), [ui/tape-room.js:583](ui/tape-room.js#L583)
- **What goes wrong:** `sets` and `mine` in `ui/room/synth.js` are module-level caches that outlive a Room mount.
  1. Open the Table lab (`lab:table`) with a synth in the room so `put(room, q, 'far')` / `'near'` creates WebGL textures on `q.farIn` / `q.nearIn`.
  2. Leave the Table lab (`S88Table.stop()` -> `room.end()` at `ui/tape-room.js:583`), which loses the WebGL2 context and removes `webglcontextrestored`, **without** clearing `q.tex` on `pictures`.
  3. Return to the Table lab (`mount()` creates a new `room` and new WebGL2 context).
  4. `put(room, q, name)` at `ui/room/synth.js:173` only checks `if (has && has.tex) return has.tex;` — it does **not** check `has.room === room`. It hands the dead `WebGLTexture` from the previous context to the new context, causing `GL_INVALID_OPERATION` on `gl.bindTexture` every frame and rendering every cached synth panel black.
- **Certainty:** Certain.
- **Smallest mend:** In `ui/tape-room.js:583` (`end`), add `for (const q of pictures) q.tex = null; pictures.clear();`. In `ui/room/synth.js:173` (`put`), check `if (has && has.tex && has.room === room) return has.tex;` and store `room` on `q[name + 'In']`.

---

### 2. Every `.pt-sw` toggle switch (bat levers and slide switches) vanishes in near view and cannot be used
- **Files & lines:** [ui/room/synth-panel.js:38](ui/room/synth-panel.js#L38), [ui/room/synth-panel.js:43](ui/room/synth-panel.js#L43), [ui/room/synth-panel.js:82](ui/room/synth-panel.js#L82), [ui/room/synth.js:227](ui/room/synth.js#L227), [ui/room/synth.js:271](ui/room/synth.js#L271)
- **What goes wrong:**
  1. Put any rack using `.pt-sw` switches (e.g., `fieldcase`, Hundred-panel RUN bat switches, or any modular rack with `renderToggleHtml` switches) in the Room and zoom near it.
  2. In `ui/kit/parts.css:75`, `.pt-sw i` has `width: 0; height: 0` (its visuals are absolutely positioned `::before`/`::after`), so `i.getBoundingClientRect()` returns `width: 0, height: 0`.
  3. `ui/room/synth-panel.js:43` passes `i` to `put(bat ? 'lever' : 'slide', i, ...)`, and line 38 filters with `r.width + r.height > 0 || is === 'knob' && el.getClientRects().length` — silently dropping **every** `lever` and `slide` switch from `p.parts`.
  4. Meanwhile `BARE` (`ui/room/synth-panel.js:82`) sets `.pt-sw i { visibility: hidden !important }`, erasing the switches (and slide slots) from the near texture as well. Every `.pt-sw` switch disappears completely in near view.
  5. Additionally, once included, `ui/room/synth.js:227` computes `on` for `e.is === 'slide'` and never uses `on` or `e.k` (drawing `S.thumb` stationary at `z` at scale `s`), and `w: 0, h: 0` gives `under()` (`ui/room/synth.js:271`) a zero-size box.
- **Certainty:** Certain.
- **Smallest mend:** In `ui/room/synth-panel.js:38`, allow `el.getClientRects().length` for `'lever'` and `'slide'` too; on line 43 set `w: 22 * k, h: 32 * k`; on line 82 change `.pt-sw i` to `.pt-sw.is-bat i,.pt-sw:not(.is-bat) i::after`. In `ui/room/synth.js:227`, place `S.thumb` at `z + (on ? -6.2 : 6.2) * e.k * s` with scale `s * e.k`.

---

### 3. Clicking `.rk-sw` buttons (`as: 'key'`, `'press'`, `'lamp'`) on classic synths in the Room does nothing
- **Files & lines:** [ui/room/synth-hand.js:10](ui/room/synth-hand.js#L10), [ui/room/synth-hand.js:33-34](ui/room/synth-hand.js#L33-L34), [ui/room/synth-live.js:26](ui/room/synth-live.js#L26), [ui/room/synth-live.js:35](ui/room/synth-live.js#L35), [ui/room/synth-live.js:55](ui/room/synth-live.js#L55)
- **What goes wrong:**
  1. Put a classic synth with `.rk-sw` buttons (`brigade`, `promenade`, `chandelier`, `snapper`, `basement`, `wavecube`, `orrery`, `quintet`, `triphammer`, `roundelay`, `spindrift`, `cricket`, `turnstile`, `tandem`) in the Room and zoom near it.
  2. Click any `.rk-sw` toggle button (e.g., UNISON, ODD ONLY, GATE, ROUND, RUN, STEPS).
  3. `synth-panel.js:49` classifies them as `is: 'button'`, which is excluded from `SOLID` (`synth-hand.js:10`), so `synth-hand.js:34` delegates to `L.press()` -> `el.click()` (`synth-live.js:55`).
  4. Neither `RS().still(stage, ...)` (`ui/rack-studio.js:1281`) nor `WF().bind(...)` attaches the `.rk-sw` click handler (which lives in `bindPage` at `ui/rack-studio.js:1165-1169`), so the click is dropped with no effect.
- **Certainty:** Certain.
- **Smallest mend:** In `ui/room/synth-live.js` `begin()`, attach a delegated `click` listener on `stage` for `.rk-sw, .pt-sw` that runs `rack.param` at `{ at: { track: t } }` (and toggles `track.mode` in the same undo step when `data-cl-mono` is set, matching `ui/rack-studio.js:1169`).

---

### 4. Clicking a program button (`[data-cl-program]`) on a synth in the Room mutates the wrong track
- **Files & lines:** [ui/room/synth-live.js:31](ui/room/synth-live.js#L31), [ui/rack-studio.js:91-94](ui/rack-studio.js#L91-L94), [ui/rack-studio.js:1123-1127](ui/rack-studio.js#L1123-L1127)
- **What goes wrong:**
  1. Open Rack Studio (or a track's rack window) on track 0. `RS().state.el` is set and `RS().state.track = 0`; `leave(el)` (`ui/rack-studio.js:1123`) never clears `state.el`.
  2. Open the Room and zoom near a synth with program buttons (e.g., Walnut, Orrery, Quintet) standing on track 2.
  3. `ui/room/synth-live.js:31` checks `if (!RS().state.el) { RS().state.types = types; RS().state.track = t; }` — skipped because `RS().state.el` is already truthy.
  4. Click a program button on track 2's synth. `classic-panel.js:131` calls `RS.program(name, id)` -> `putProgram` (`ui/rack-studio.js:91-93`), which operates on stale `state.track` (**track 0**) and stale `state.classic` instead of track 2, overwriting track 0's instrument.
- **Certainty:** Certain.
- **Smallest mend:** Pass `track` to `RS.program(name, id, track)` (or handle `[data-cl-program]` clicks directly in `ui/room/synth-live.js` with `S88C.exec('rack.program', { name, id }, { at: { track: t } })`) instead of relying on global `RS().state.track` / `state.classic`.

---

### 5. Playing a synth's keys in the Room always passes `NaN` velocity
- **Files & lines:** [ui/room/synth-hand.js:25](ui/room/synth-hand.js#L25), [ui/room/synth-hand.js:31](ui/room/synth-hand.js#L31), [ui/room/synth-hand.js:42](ui/room/synth-hand.js#L42), [ui/room/synth.js:268](ui/room/synth.js#L268)
- **What goes wrong:** `S88RoomSynth.under()` (`ui/room/synth.js:268`) returns `{ key: { ...e, name }, deep: ..., far: ... }` — `deep` is on `q`, **not** on `q.key`.
  1. Press or glissando across a synth's keyboard in the Room.
  2. `ui/room/synth-hand.js:31` calls `hard(q.key)` and line 42 calls `hard(k)`.
  3. `hard` (`line 25`) evaluates `Math.round(clamp(48 + 74 * undefined, 30, 122))` === **`NaN`**, passing `NaN` as velocity to `M.noteOn` / `M.liveNoteOn` (and `M.playedKey`). Key-depth velocity never works, and non-finite `NaN` enters the note-on path (serialized as `null` over JSON and silently defaulted to 100 in `Commands.cpp`).
- **Certainty:** Certain.
- **Smallest mend:** Pass `hard(q)` on line 31 and `hard(h.q)` on line 42 of `ui/room/synth-hand.js`.

---

### 6. Room canvas and panel stop updating on undo, `stand.leave`, `stand.by` (to nobody), or external knob edits
- **Files & lines:** [ui/table/page.js:257](ui/table/page.js#L257), [ui/table/page.js:471](ui/table/page.js#L471), [ui/table/page.js:486](ui/table/page.js#L486)
- **What goes wrong:** `key()` (`ui/table/page.js:257`) only hashes `[track(), M.song.tracks[track()]?.host?.state || 0, M.song.key, M.song.scale, tapeTable, tapeNow()?.state]`, omitting other tracks' `.stands`, `.host`, `.patch`, `.kit`, and `M.song.micro`.
  1. Stand a synth on track 1 in the Room, zoom near, turn a knob, and wait > 2 s so `stirs()` becomes idle.
  2. Undo (`Ctrl+Z` / `edit.undo`), or turn a knob from a MIDI controller / DAW strip / command. `M.song` changes, but `tracks[room].host.state` does not.
  3. At line 486, `key() === stamp` so `paint()` is skipped and `stamp` does not change; at line 471, `stirs()` returns `false`, so `room.draw(secs)` is skipped. The 3D knob stays frozen at the pre-undo position.
  4. Likewise, running `stand.leave { t: 1 }` or `stand.by { slot }` (to nobody) only edits `tracks[1].stands`, leaving `tracks[room].host.state` untouched — the Thing panel keeps displaying the old player/rod/hear controls and the 3D synth keeps drawing the old rack instead of reverting to a blank block.
- **Certainty:** Certain.
- **Smallest mend:** Include standing tracks' `stands`, `host?.id`, `name`, and synth tracks' `patch`/`kit`/`micro` references (or a version counter bumped whenever `M.song !== was` and any track has `stands >= 0` or changed `stands`) in `key()` / `stirs()` at `ui/table/page.js:257,471`.

---

### 7. `stand.put` to another instrument leaves `track.stands` dangling; `track.remove` on the Room track leaves `track.stands` to hijack a future Room
- **Files & lines:** [ui/os/app/stand.js:91](ui/os/app/stand.js#L91), [ui/os/doc/edits.js:203-207](ui/os/doc/edits.js#L203-L207)
- **What goes wrong:**
  - **Part A (`stand.js:91`):** Track 1 (with a rack) stands at a synth (`tracks[1].stands === 0`). Run `stand.put { t: 1, kind: 'piano' }` when no idle piano exists on the table. Line 91 sets `tracks[1].host` to the new piano **without** clearing `tracks[1].stands` (whereas line 120 in `DOES.by` clears it when an idle piano happens to exist — two paths of `stand.put` disagree). Track 1 now has both `host: stand(slot: 1)` and `stands: 0`: `turning(song)` (`ui/os/core/hosts.js:535`) still compiles synth rod/ear for track 1, and running `stand.leave { t: 1 }` clears `host` (`away()` checks `host?.id === ID` first) so Track 1 immediately snaps back to standing at the synth instead of leaving the Room.
  - **Part B (`edits.js:203-207`):** Track 1 stands at synth slot 0 (`tracks[1].stands = 0`), Track 2 is the Room (`host.id === 'tabletop'`). Delete Track 2 via `track.remove { t: 2 }`. `E.removeTrack` leaves `tracks[1].stands = 0` intact. Later run `stand.add { kind: 'trombone' }`: the new Room puts a trombone at slot 0, and Track 1 silently hijacks slot 0 (the trombone).
- **Certainty:** Certain.
- **Smallest mend:** In `ui/os/app/stand.js:91`, include `...(s.tracks[t].stands >= 0 ? [O.set(['tracks', t, 'stands'], undefined)] : [])`. In `ui/os/doc/edits.js:203-207`, when removing a track whose `host?.id === 'tabletop'`, also clear `stands` (and `'stand'` hosts) on remaining tracks.

---

### 8. Drum-machine voice/mode/page buttons never update the 3D panel, and dragging across steps fails off-screen
- **Files & lines:** [ui/room/synth.js:153](ui/room/synth.js#L153), [ui/room/synth-live.js:25](ui/room/synth-live.js#L25), [ui/room/synth-live.js:40](ui/room/synth-live.js#L40) (interacting with `ui/kit/classic-drums.js:108`)
- **What goes wrong:**
  1. Put `kit:boom` (or `kit:club`) in the Room and zoom near it.
  2. Click another voice button (e.g. Snare), or a mode (`ACCENT`/`ROLL`/`TUNE`/`CHANCE`), `FLAM`, or `PAGE`. `classic-drums.js` updates its local `state` and redraws the hidden DOM without changing `M.song`. Because `check()` (`ui/room/synth.js:153`) returns early when `c && c.song === song && c.q === q`, it never re-photographs the panel — the 3D drum machine stays stuck displaying Kick selected and Kick's steps.
  3. Even when `M.song` does change (clicking a step), `check()` produces a new `made` object, causing `synth-live.js:40` (`on.set !== set`) to tear down and rebuild `stage` from scratch 300 ms later, aborting any active pointer drag (`el.isConnected` becomes false).
  4. Dragging across `[data-cl-step]` buttons to paint multiple steps fails because `stage` sits at `left: -30000px` (`synth-live.js:25`), so `document.elementFromPoint(e.clientX, e.clientY)` in `classic-drums.js:108` always returns `null` outside the viewport.
- **Certainty:** Certain.
- **Smallest mend:** Bump a revision counter in `synth-live.js` `wokeBy(q)` and include it in `check()`'s guard (`ui/room/synth.js:153`); in `synth-live.js:40`, update `on.set = set` in place when `on.key === set.key` instead of calling `begin()`. In `classic-drums.js:108`, fall back to rect hit-testing across `box.querySelectorAll('[data-cl-step]')` when `elementFromPoint` returns `null`.

---

### 9. Tall cabinet synths use hardcoded 14 cm height for picking, framing, and culling — missing clicks on the upper ~80% and clipping them
- **Files & lines:** [ui/table/stand.js:240](ui/table/stand.js#L240), [ui/table/stand.js:257](ui/table/stand.js#L257)
- **What goes wrong:** `ui/table/things/synth/thing.spl:7` sets `stands 60 38 14`, so `k.size[2]` is always `14` cm, whereas `z = T.sizeOf(t)` (`ui/os/core/tabletop.js:71`) gives the true height (`Math.max(t.box[2], 48)`, up to ~100 cm for multi-row Eurorack/matrix cabinets).
  1. Put a tall Eurorack or matrix cabinet in the Room.
  2. `ui/table/stand.js:240` passes `h: k.size[2]` (14) instead of `z[2]`.
  3. `room.pick()` (`ui/tape-room.js:519`) only tests pick spheres up to `0.9 * g.h = 12.6` cm off the floor, so clicking or double-clicking the upper ~80% of a tall cabinet misses completely.
  4. `corners()` (`ui/tape-room.js:379`) frames the cabinet as 14 cm tall, clipping its top off-screen in `room.all()` / `room.go()`.
  5. `ui/table/stand.js:257` culls with `small(t.x, t.y, Math.max(...T.sizeOf(t)) * 0.6, k.size[2] / 2)` (7 cm up, centered at `(t.x, t.y)`), so panning to look at the upper cabinet or at a loudspeaker moved far away via `stand.speaker` culls the whole synth and makes its loudspeaker disappear.
- **Certainty:** Certain.
- **Smallest mend:** Use `h: z[2]` at `ui/table/stand.js:240` and `z[2] / 2` (with `z = T.sizeOf(t)`) at line 257; for synths whose `horn` is far from `(0, 0)`, check `small` against both the case and the speaker position.

---

### 10. Stale `bodies()` cache after `stand.speaker` or `stand.by` leaves ghost shadows, wrong hit-testing, and misrouted cables
- **Files & lines:** [ui/table/stand.js:139](ui/table/stand.js#L139)
- **What goes wrong:** `bodies()` caches `T.bodies(state)` using `key = state.things.map(t => [t.slot, t.kind, t.x.toFixed(2), t.y.toFixed(2), t.turn.toFixed(1)]).join() + ...`, which omits `t.box` and `t.horn`.
  1. Put a synth in the Room, then move/turn its loudspeaker (`stand.speaker { slot, x: 200, y: -50, turn: 90 }`) or reassign a differently sized rack (`stand.by { slot, track }`).
  2. `t.x`, `t.y`, `t.turn` did not change, so `bodies()` returns the old `list_`.
  3. `feet()` keeps drawing a contact shadow on empty floor at the speaker's old location (and none at its new one), `sees()` ray-tests against the old boxes, and `laidLine()` routes cables around the old box and straight through the new one.
- **Certainty:** Certain.
- **Smallest mend:** Include `t.box, t.horn` in the `key` array at `ui/table/stand.js:139`.

---

### 11. `Tabletop::Unit::reset()` never clears `w.knob`, so the first audio block after Stop / Reset / Jump uses a stale rod knob offset
- **Files & lines:** [src/stellate88/Tabletop.cpp:946-954](src/stellate88/Tabletop.cpp#L946-L954), [src/stellate88/Tabletop.cpp:386-398](src/stellate88/Tabletop.cpp#L386-L398), [src/stellate88/Process.cpp:792-809](src/stellate88/Process.cpp#L792-L809)
- **What goes wrong:** `Engine::renderSpan(0, n)` (`Process.cpp:809`) calls `turnKnobs()` **before** `Tabletop::process()` runs for the block, reading `u->knob(tr.stands)` (`Tabletop.cpp:957`, `t->w.knob[slot] * 0.01f`).
  1. Play a song where a cam rod turns a synth's knob until `w.knob[slot]` is non-zero (e.g. +50).
  2. Stop playback (calling `Unit::reset()` at `Tabletop.cpp:946`). `w.knob` is never zeroed.
  3. Strike a note live while stopped, or restart from bar 0: on the first block (and while Tabletop sleeps), `turnKnobs()` applies the stale rod offset from before Stop instead of 0, so playback differs from a fresh render/export.
- **Certainty:** Certain.
- **Smallest mend:** Add `std::fill_n(t->w.knob, MOST_THINGS, 0.f);` in `Unit::reset()` (`Tabletop.cpp:952`) and `std::fill_n(w.knob, MOST_THINGS, 0.f);` in `State::beginRound()` (`Tabletop.cpp:390`).

---

### 12. Phone touch targets < 44 px (with hit-zone mismatch) on live-panel buttons & keys; no keyboard way to turn a synth's knobs or move its loudspeaker from the Room
- **Files & lines:** [ui/room/synth-live.js:48-50](ui/room/synth-live.js#L48-L50), [ui/room/synth.js:268-269](ui/room/synth.js#L268-L269), [ui/table/page.js:196-212](ui/table/page.js#L196-L212)
- **What goes wrong:**
  - **Phone touch targets < 44 px:** `synth.js:269` uses `pad = (touch ? 22 : 4) / px` (44 screen px diameter) down to `px = 0.32`, whereas `synth-live.js:49` uses `pad = touch ? 7 : 1` in **panel pixels**. On a 390 px phone (`px ≈ 0.32–0.56`), `.cl-small` (29×21 panel px) and `.cl-btn` (24×24 panel px) only have ~12–21 screen-px touch targets (far under 44 px), and taps 8–22 screen px from a button are accepted by `synth.js:269` (`under`) then rejected by `synth-live.js:49` (`press` returns `null`), falling through to room panning. Likewise, `synth.js:268` allows touching synth keys down to 4 screen px wide (`unit / (k * long) * l.s * e.w > 4`) with no 44 px touch threshold or zoom-in like `piano-hand.js`.
  - **No keyboard way in the Room:** In `thingSets` (`ui/table/page.js:196-212`), a `synth` only exposes `Played by`, `Rod turns`, `Hear the room`, `Presets`, `Pour`, `Take`, and `Loudspeaker` `LEVEL`. Unlike every other Room instrument (whose controls appear in `thingSets` / Plain view) and `tape` (which has an "Open Tape Table" button at line 221), a keyboard user in the Room has no keyboard way to turn a synth's panel knobs/switches (not even a button to open its rack page) and no keyboard/Plain-view controls to move or turn its loudspeaker (`stand.speaker`).
- **Certainty:** Certain.
- **Smallest mend:** Pass `q.px` into `L.press(slot, x, y, touch, px)` and use `pad = (touch ? 22 : 4) / (px || 1)` at `ui/room/synth-live.js:49` (and raise the touch key width floor or zoom-in on `touch` at `ui/room/synth.js:268`). In `ui/table/page.js:196-212`, add an "Open rack" button (or the synth's main controls) and Plain-view loudspeaker X/Y/Turn controls (`stand.speaker`) when `t.kind === 'synth'`.

---

### 13. Hidden live synth DOM runs a 60 FPS `requestAnimationFrame` loop (and wakes WebGL draws) for 20 seconds when nothing shows
- **Files & lines:** [ui/room/synth-live.js:12](ui/room/synth-live.js#L12), [ui/room/synth-live.js:25](ui/room/synth-live.js#L25), [ui/room/synth-live.js:29](ui/room/synth-live.js#L29), [ui/room/synth-live.js:35-36](ui/room/synth-live.js#L35-L36), [ui/table/page.js:242](ui/table/page.js#L242), [ui/table/page.js:471](ui/table/page.js#L471)
- **What goes wrong:**
  1. Zoom near a classic synth or drum machine in the Room (`synth-live.js:35` calls `WF().bind` -> `CL().bind`, which starts an unconditional 60 FPS `requestAnimationFrame` loop at `ui/kit/classic-panel.js:169-174` while `q.box.offsetParent` is truthy — and `q.box.offsetParent` is the `position: fixed` off-screen `stage`).
  2. Switch to **Plain view** (`page.js:242` hides the 3D stage; `page.js:486` returns early), or zoom out so the synth is far (no longer `place === 0`), or let the Room go idle.
  3. `synth-live.js` leaves `stage` mounted for 20 seconds (`STILL = 20000`), burning 60 FPS RAF ticks and 500 ms timer callbacks while nothing is displayed. Worse, while zoomed out (synth far, glass/lamps not drawn), any display/lamp mutation on the hidden `stage` triggers `q.eye` (`synth-live.js:29`), uploading unseen WebGL textures via `copy()` and calling `wake()` (`stand.waits = true`), which forces `page.js:471` (`stirs`) to keep drawing full WebGL frames for 20 seconds.
- **Certainty:** Certain.
- **Smallest mend:** Call `root.S88RoomLive?.stop()` when entering Plain view (`ui/table/page.js:244`) and whenever a drawn frame has no `near && place === 0` synth (or when `page.js` goes idle while not playing).

---

### 14. Single-clicking one control then another knob on the same synth within 330 ms resets the second knob to default
- **Files & lines:** [ui/room/synth-hand.js:51](ui/room/synth-hand.js#L51)
- **What goes wrong:** `pressed` only stores `[now, g.slot]` and not `g.p.key`:
  1. Click Knob A (or any switch/button) on a synth without dragging.
  2. Within 330 ms, single-click Knob B on the same synth.
  3. `now - pressed[0] < 330 && pressed[1] === g.slot && g.p && !g.tap` evaluates `true`, immediately resetting Knob B to `g.p.def`.
- **Certainty:** Certain.
- **Smallest mend:** Store `[now, g.slot, g.p?.key || '']` in `pressed`, check `pressed[2] === g.p.key`, and reset `pressed = [0, -1, '']` once a double-click fires.
