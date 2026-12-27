## 1. Blockers, worst first

- **Sixty synths cannot fit.** `ui/os/core/tabletop.js:16,312–320` caps the room at 24 things and silently discards excess slots on load. `src/stellate88/table/Thing.h:19–24` repeats that limit, with 24 dials and four inputs per thing. Raising constants alone breaks 32-bit hearing and sleep masks (`src/stellate88/Tabletop.cpp:266,342–345`). Assign this engine work first.
- **The synth has nowhere to keep its patch.** `ui/os/core/tabletop.js:318–320` discards undeclared fields. `stand` builds a silent player (`:621–629`), and `ui/os/app/stand.js:10,79` rejects synths. Rack edits address a track's compiled design (`ui/os/core/racks.js:545–561`). Agree on patch ownership, parameter addresses and voice routing before Home and Synths diverge.
- **Tape is two data models.** `ui/table/page.js:338` deliberately collapses every head and post into one thing. `ui/os/app/tape-table.js:9,296–316` permits 48 objects plus four heads, with shifting indices. Give components stable identities and retain one authoritative path solver. `ui/videotape.js:18–31,45–53` resamples a scene by reel position and prints JPEGs. Recording camera history requires actual frame storage.
- **The rename collides.** `tape.grab` is a sampler command (`ui/os/app/sample.js:154`). The loop uses `tapeTable.*`, including `use`, `add`, `move` and `take`, already Table verbs. Reserve `room.tape.*` now. `room.*` also controls studios (`ui/os/app/rooms.js:1277–1308`).
- **The seams leak.** Aim, television sources, patch persistence and removal all need Home's state and commands. Presets currently come from `T.START`, not scripts (`ui/table/page.js:502–508`). Assign the loader and shared schemas now. Regenerate the four conflicting outputs once after merging (`tools/table-things.mjs:3`).

## 2. Camera

**One hook is insufficient** (`docs/ROOM-PLAN.md:38–47`).

- `ui/tape-room.js:437–453,481–484` advances by display time, eases live readings and generates random dust. `ui/table/stand.js:192–216` integrates motion again. Separate simulation from drawing. Produce immutable, seeded snapshots at song-frame times, checkpoint follow and tape history, and record otherwise transient gestures.
- `ui/tape-room.js:319,465–477` culls for the main eye and draws to the canvas. The second view draws solids only. Add `render(snapshot, eye, target)` with per-eye culling, complete offscreen colour/depth passes and no selection marks. Keep the renderer alive outside the page (`ui/table/page.js:498`).
- **Feedback needs a defined frame rate.** Read previous-frame textures, write separate targets, swap all cameras together. Bound history explicitly at eight generations and reconstruct it on seeks. Cache by song revision, camera, frame and remaining depth. Export retries must never advance feedback (`ui/video-engine.js:2496–2509`). Integrate source validation, readiness and exact frames too (`ui/os/app/film-stock.js:140`, `ui/video-engine.js:1231–1250,2642–2646`).
- The environment cube contains the hall (`ui/tape-materials.js:184–193`). Glass draws its nearest face and casts no shadow (`ui/tape-room.js:181–182,402–404`). Add clipped reflected views through mirror apertures, bounded bounces and multiplicative coloured transmission for floor lighting. The existing KALEID merely flips four images (`ui/video-engine.js:1312–1318`).

## 3. Phone cost

`docs/TABLE.md:211–214` allows 33 ms and 60 draws. At an illustrative 40 knobs × 60 synths, separate knob solids imply **2.83 million cross-instrument solid pairs** per near frame (`ui/table/stand.js:242`). Lamp simulation can run at 12 kHz per graph (`ui/kit/rack-signals.js:15,35`).

Use one case collider, analytic knob picking and constrained angles, activating mechanical contacts only where engaged. Instance shared cap meshes separately from cases, atlas static lettering and distant panels, update visible lamps from engine readings. Existing batching retains the largest part layout per kind (`ui/tape-batch.js:99–114`). Separate near and far batches. Measure on hardware with mirrors enabled. These are estimates.

## 4. Proof

`docs/ROOM-PLAN.md:73–93` misses independent evidence of correctness. `needs` prepares generic fixtures, `add` generates fans, and throws and gestures have no generator (`ui/os/app/tabletop.js:63–67,172,191,274`). Add explicit negative cases, multi-device cycles, removal followed by slot reuse, mute/solo leakage, tape reversal, feedback seeks, mirror occlusion, flash-rate checks and sustained phone measurements.

**Least worthwhile is part 3 in full after every command.** Live touches leave no edit (`ui/os/app/tabletop.js:82–86`), and seeking clears ringing sound (`docs/TABLE.md:180–185`). Keep cheap structural checks per step. Sample expensive replay checks at meaningful boundaries.

## 5. Ten presets

1. **Borrowed Choir** — Hold silent piano keys and sweep a synth speaker past their strings.
2. **Rust Canon** — Offset two playback heads until the damaged picture and brass answer in thirds of a bar.
3. **Underwater Waltz** — Let a three-lobed rhythm dunk a ringing gong beneath a mirrored waterline.
4. **Last Revolution** — Pull one flywheel to drive vibraphone tremolo and a slowing camera orbit.
5. **Acid Carpenter** — Move a cam between two bass machines to trade filter accents.
6. **Rain Check** — Wet half a wind harp and hear its beating disappear as it dries.
7. **Eight Hands** — Film a mallet through its own television until eight earlier strokes surround it.
8. **Glass Organ** — Belt coloured panes to singing pipes so each opening paints the floor.
9. **Ghost Drum** — Tune a synth until an untouched snare supplies the backbeat.
10. **The Missing Note** — Tear the piano roll where the camera catches its reflection, leaving the harp to finish the phrase.

NOT READY