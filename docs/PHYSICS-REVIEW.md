**I would hold the merge.** There are paths that can stall the audio thread, and starting in the middle does not reproduce continuous playback. The new flings have a reproducible timing error.

I reviewed the requested files, the relevant callers, and the existing tests. I left `third_party/box3d` alone. Nothing was changed or built. **Read** means the fault follows directly from the code. **Inferred** means the failure depends on runtime conditions I have not measured.

Paths below are relative to `src/stellate88/` unless otherwise indicated.

## Audio thread and memory

### 1. An empty saved place can cause thousands of physics steps in one audio block — Read

`Tabletop.cpp:546–547, 572–582, 675–700, 851–865`  
`Bodies.cpp:206–225, 235–242, 579–580`

When there are no moving bodies, `keep()` omits the physics picture. Restoring that place restores `w.now` but leaves the physics clock `now->next` at the beginning of the round.

If a fling occurs immediately on restoration, the body is created before `Bodies::step()` catches up. It can then experience the entire elapsed round in one call. Adopting a newly provisioned engine for the first hand throw has the same problem.

The `PACE` limit does not bound this inner loop.

**Smallest mend:** Save the physics clock even for empty places. On adoption, advance the empty world to the current time before accepting bodies. Compute skipped empty ticks arithmetically.

### 2. Printing hits runs a second simulation on the AudioWorklet — Read

`Tabletop.cpp:1122–1144`, `Commands.cpp:406–409`  
`ui/web-backend.js:966–974, 990–1002`, `ui/worklet.js:318–331, 457–464`

`tabletopHits` constructs another complete Table, provisions its instruments and physics world, then simulates the requested interval synchronously. The 20,000-hit limit does not bound the work for a song that produces few hits.

The browser sends this command to the worklet. Running between callbacks still occupies the thread that must deliver the next 128 samples, in 2.67 ms.

**Smallest mend:** Route `tabletopHits` through the existing compute worker alongside `fourthHits`. Bound the requested time interval and avoid falling back to the worklet during playback.

### 3. The first throw and some edits escape the memory allowance — Read

`Tabletop.cpp:379–395, 1024–1034`  
`Bodies.cpp:23–27, 134–162`  
`Insert.cpp:90–96, 203–205`, `Parts.cpp:288–292, 325–331`, `Reckon.cpp:122`

A Table without physics can acquire it through `toss()` or an edit adding flings. `Bodies::make()` takes a mutex and allocates the arena, pictures and world. In the browser this occurs on the worklet's command path.

The allowance considers an existing tabletop unit already provisioned, even when it has no physics engine. A hand throw bypasses that calculation altogether. The new allocation is roughly 8–9 MiB against an initial 64 MiB heap.

**Smallest mend:** Make physics readiness part of `madeFor()`. Charge the first throw against the same allowance and provision the world before live use. Refuse the operation cleanly when memory is unavailable.

### 4. Arena pressure can stop physics permanently while time continues — Read; exhaustion inferred

`Bodies.cpp:29–55, 119–130, 143–165, 579, 629`  
`table/Shapes.h:27–34`

Box3D can request memory during stepping and shape creation. Those requests go through the private arena, which is appropriate for real-time use, but the arena's `top` never decreases when blocks are returned.

Once `top` exceeds the spare-space threshold, `fits(0)` prevents every subsequent physics tick. The clock advances anyway. Bodies can remain suspended indefinitely. A failed allocation also returns null without a defined recovery path in the wrapper.

The documented 1,024-contact ceiling is not enforced in the reviewed wrapper. I cannot establish the internal ceiling without reviewing Box3D.

**Smallest mend:** Separate admission of new bodies from permission to step existing ones. Reserve and verify the maximum stepping requirement independently, including fragmentation. Make allocation failure an explicit, recoverable Table fault.

### 5. A song can prescribe unbounded work through gestures — Read

`Tabletop.cpp:192–200, 616–625, 654–660`  
`ui/os/core/tabletop.js:354`

Gesture lanes and their points have no limit. Every active dial scans every lane at each 16-sample step, including during catch-up. Duplicate lanes multiply that work. The binary search also assumes ordered points, which the reader does not enforce.

At 48 kHz this code runs 3,000 times per second before catch-up multiplies it.

**Smallest mend:** Compile one validated, ordered lane per slot and dial, impose a total point allowance, and store its index directly.

## Jumps, loops, edits and export

### 6. A jump reconstructs movement but loses the preceding sound — Read

`Tabletop.cpp:337–347, 490–499, 560–605, 699–711, 725–805, 863–872`  
`table/World.h:132–135, 278–281`

`restart()` clears resonators, board sound, the room, feedback and instrument voices. Catch-up runs `step()` with `silent` set, without running `sound()` or replaying the intervening track notes.

A jump into a ringing piano, a sustained note, a feedback path or the decay of a brick strike therefore starts with different sound. The reconstruction also assumes the current tempo throughout the preceding interval. Live catch-up emits silence while export proceeds immediately.

**Smallest mend:** Replay the actual historical controls, tempo and notes through the sound-producing path into discarded buffers. For fast starts, prepare that state away from the audio callback. Movement-only pictures cannot establish sample equality.

### 7. A fling can happen twice, disappear at a loop boundary, or launch early — Read

`Tabletop.cpp:593, 675–680, 880–896`  
`table/Thrown.h:36–41`

The event test uses separately computed floating-point interval endpoints.

I checked the arithmetic at 120 BPM and 48 kHz. For a fling at `0.144` sixteenths, the preceding interval ends at `0.14400000000000002` and the next begins at `0.144`. Both accept the event during reconstruction.

A round whose length is a fractional number of samples can also begin slightly after zero, skipping a fling at zero. The time within the 16-sample step is discarded altogether.

**Smallest mend:** Schedule flings by integer sample position, consume each once with a cursor saved in `Place`, and pass the within-step offset through `thrown::put()` to `Bodies::put()`.

### 8. The carried microphones are absent from saved places — Read

`Tabletop.cpp:337–347, 360, 493, 533–545, 569–582, 663–684, 810–836`

`micAt()` computes a target. The actual microphone position follows it through a stateful smoother. `Place` saves neither microphone. Restoration starts the smoother at the round's beginning and skips its history before the saved step.

There is another error on a jump between rounds. `restart()` calls `micAt()` before `beginRound()` assigns the new round number.

**Smallest mend:** Save and restore both smoothed positions. Assign the destination round before evaluating the walk. Restore or replay the corresponding microphone delay and gain histories.

### 9. Undoing a fling does not undo its consequences — Read

`Tabletop.cpp:413–466, 533–553, 850–866`

A new spec serial updates the standing things and saved damage. It does not reconstruct the current round when the fling list changes.

Remove a fling that has already happened and its brick, broken boards and damage can remain. Add an earlier fling and it never happens in that round. Subsequent pictures can capture this inconsistent state under the new serial. Changing the round length can likewise leave the old round number in use.

**Smallest mend:** Detect changes to historical events and round length, invalidate affected pictures, and reconstruct from the earliest affected point. Preserve the separate treatment of live hand throws.

### 10. Some mechanical state lies outside the pictures, and silent replay skips physical work — Read

`Tabletop.cpp:545, 580–582`  
`table/Anvil.h:12–19, 28–35, 65–69`  
`table/Machine.h:112–119`, `table/Swing.h:137–150`

The anvil's `weight` and `looks` are outside its copied `Body`. The saved Box3D world can therefore contain an anvil built for a different weight from the one its controller remembers.

More importantly, `Looks::now()` suppresses work during silent replay. The anvil uses it to recompute its landing height and replace collision tiles. That changes its physical trajectory.

**Smallest mend:** Move the remembered weight and physical scheduling state into `Body`. Run landing and collision queries on identical schedules during replay and playback.

### 11. Ring decay depends on audio block boundaries — Read

`table/Rings.h:104–128`  
`table/World.h:246`, `Tabletop.cpp:907–930`

The resonators round small components to zero and retire voices at the end of each portion of `play()`. Those portions depend on host block size and intervening note events.

A one-sample callback can erase a small quadrature component that a longer callback would carry through the next oscillation. It can also free a voice earlier, affecting a later strike.

**Smallest mend:** Perform settling and retirement at fixed sample-clock boundaries, independently of host buffer subdivision.

## Concurrency and limits

### 12. The throw mailbox has a data race — Read

`Tabletop.cpp:280–305, 317–332, 1024–1043`

`toss()` writes ordinary fields including `one` before publishing `ASKED`. The audio thread's `scatter()` reads `q.one` before checking the atomic state. It may therefore read the field while the producer is writing it.

Reusing a `LIES` entry also leaves the old published state visible while its payload is being replaced. The reader counter protects the lifetime of `State`, not these fields.

This matters particularly in the native host, where the message and audio threads really are concurrent.

**Smallest mend:** Give each slot an explicit producer-owned state and acquire ownership before accessing its payload. Prefer a fixed single-producer/single-consumer request queue and separately published results.

### 13. Running out of room can destroy material without creating its replacement — Read

`Bodies.cpp:437–449, 463–477, 794–808, 853–866, 903–932, 969–983`  
`table/Bodies.h:38–40, 196, 212`, `table/Swing.h:69–73, 89, 104–107`

`drops()` removes the original solids before `fork()` can fail. `splits()` similarly commits the new part mask and destroys shapes before all replacement bodies exist. A failed fork leaves missing material, yet the function returns the intended piece count.

Loading saved shards bypasses the 40-piece limit. The 24-entry wound table can also fill independently. Hinges and ropes can silently fail their capacity check while their controller proceeds as though attached.

**Smallest mend:** Reserve bodies, shapes, wound records and required joints before committing a break or machine change. On failure, retain the previous intact state. Apply the same limits to restored shards.

### 14. Invalid numbers can reach arithmetic before they are rejected — Read

`Tabletop.cpp:131–135, 150, 755–758`  
`Bodies.cpp:251–252, 637–652, 704–712`  
`table/Bodies.h:41–42`

The JSON reader rejects nonfinite numbers, but permits finite values up to `1e12`. The wear hash performs signed arithmetic and converts `how * 16` to `int` without first bounding it. Both can overflow.

After simulation, contact processing runs before invalid bodies are removed. A nonfinite distance or velocity can reach the rolling-contact integer conversions. The audio peak check can also overlook NaNs because `std::max` need not propagate them.

**Smallest mend:** Validate wear fields before hashing, use unsigned arithmetic for hashes, validate scale and body state before contact processing, and test samples explicitly with `isfinite()`.

## Physics

### 15. Restitution, fracture and sound use inconsistent energy accounts — Read

`Bodies.cpp:73–79, 331–338, 695–696, 704–717, 752–756, 895–931`  
`table/Thrown.h:22–23, 39–41`, `table/Matter.h:99–105`

The solver caps a thrown brick's restitution at `0.08`. The subsequent effective-mass calculation ignores that cap and recomputes restitution from the material pair. For brick on oak it obtains about `0.444`. An ideal central impact by the 2,300 g brick consequently reports about **1,720 g** to the sound and fracture calculations.

The fracture calculation can then spend the incoming energy independently on both sides. Glass distributes leftover impulse without deducting the kinetic energy already given to the directly struck shard.

Sliding sound has a related problem. Its synthetic impulses use half the body's mass regardless of normal load, and the slip calculation omits the other body's angular velocity.

**Smallest mend:** Use the same effective restitution everywhere. Establish one available energy budget per contact, debit fracture and shard motion against it, and derive sliding excitation from both bodies' contact-point velocities and the solved contact load.

## What appears sound

- **Units.** The conversions for density, Young's modulus, strength, fracture energy, gravity and impulse are consistent with centimetres, grams and seconds. The rectangular section modulus and plate bending term have the expected dimensions. The fracture solver uses the weakest bending axis as an approximation.
- **Ordinary allocation inside `Unit::process()`.** I found no direct general-heap allocation or mutex acquisition in the reviewed steady-state callback. The plain-picture vector is capacity-checked before resizing. Box3D's arena requests and the browser command path are the qualifications above.
- **Bounded fracture solver.** The conjugate-gradient calculation has 48 iterations at most, and fracture has six rounds at most.
- **Wear and shard publication.** `Page` uses atomic payload words and leaves retrying to the reader. The normal `report()` caller runs on the audio side.
- **Engine duplication.** `table/World.h:401–428` still searches ordinary solids by hand, and `table/Swing.h:91–95, 145–149` repeatedly samples overlaps. These are candidates for engine casts. The instrument-specific `face()` queries and the sample-time bounce correction have purposes beyond ordinary rigid-body collision detection.

The principal test gap is `tests/table/bricks.test.mjs:14–16`. Its middle-start test compares damage and body count. It never compares the audio. `tests/table/safe.cpp:144–151` likewise compares body reports after catch-up. Neither establishes the required playback/export equality.
=== SECOND READER ===
### Faults (most serious first)

1. **Unbounded physics catch-up on the audio thread after late `bodies.adopt()`** (Priority 1, 2)
   - **Where:** Tabletop.cpp:851, Bodies.cpp:206-225, Bodies.cpp:568-580
   - **What goes wrong and when:** On a table that begins without `goes(s)` (no moving things, thrown items, shards, or flings), `bodies.ready()` is false while `w.now` keeps advancing. When the user later throws something (`Unit::toss`) or edits the song to add a moving thing/fling, `bodies.adopt()` calls `bodies.bare(w)`, which restores `engine->none`/`engine->plain` and resets `now->next = 0` while `w.now` is still large. `fly()` or `take()` then sets `now->moving = true`, and `Bodies::step()` runs `while (now->next - DT < to) { if (now->moving && fits(0)) tick(w); now->next += DT; }` for the entire elapsed time (`w.now * STEP / (sr * DT)` steps—e.g. 15,000 `b3World_Step` calls after 30 s) inside one audio callback, stalling the audio thread and collapsing the whole trajectory into one 16-sample step at `s.when = 0`.
   - **Sureness:** Read.
   - **Smallest mend:** At the end of `Bodies::bare(const World& w)` (or immediately after `bodies.bare(w)` at `Tabletop.cpp:851`), set `now->next = std::ceil(double(w.now) * STEP / sr / DT) * DT;`.

2. **`jump()` wipes `best->album` before restoring it when `kept[0]` is from another round or serial** (Priority 2, 1)
   - **Where:** Tabletop.cpp:565-583
   - **What goes wrong and when:** After a mid-round edit (`s.serial` bumped) or after jumping into the middle of round `r`, later entries like `kept[2]` hold `(s.serial, r)` while `kept[0]` still holds an older `serial` or `round`. On a subsequent jump past `kept[2]` within round `r`, line 566 selects `best = &kept[2]`, then line 570 runs `if (kept[0].round != r || kept[0].serial != s.serial) forget();`, setting `p.album = -2` on every `Place` including `*best`. Line 580 then skips `bodies.back(...)`, while lines 574–582 still restore `w.now = best->step`, `w.loose`, and every `Thing::body()` (with body handles from `best->step`) on top of `restart()`'s step-0 `bodies` (`now->next == 0`), desynchronizing all body IDs and triggering catch-up from `0` to `best->step` in one block.
   - **Sureness:** Read.
   - **Smallest mend:** Track the album's own `(round, serial)` (or only call `forget()` when `!best` and before copying, never invalidating `best->album`).

3. **Data race on `w.air[i].line` (`std::vector<float>`) between `Unit::provision()` and audio-thread `hear()`** (Priority 3)
   - **Where:** Tabletop.cpp:385, Tabletop.cpp:773, Tabletop.cpp:811-813, Tabletop.cpp:999-1000
   - **What goes wrong and when:** When `sr` is unchanged, `Unit::provision()` runs off the audio thread on the live `State` and executes `w.air[i].line.assign(n, 0.f)` if `k->out && line.empty()`. If slot `i` currently holds a no-output thing (e.g. a machine, so `line` is empty) and any other thing listens (`w.hears != 0`), the audio thread calls `hear(i, ...)` -> `a.line.empty()` / `a.line.size()` every step while the main thread replaces slot `i` with an instrument and mutates the `std::vector` header without synchronization (UB / crash).
   - **Sureness:** Read.
   - **Smallest mend:** Pre-allocate all `MOST_THINGS` `w.air[i].line` vectors once in `State::State(double rate)` (~192 KB at 48 kHz) instead of lazily in `State::provision()`.

4. **Data race on `State::Toss` fields between main-thread `Unit::toss()` and audio-thread `scatter()` / `scatter(s)`** (Priority 3)
   - **Where:** Tabletop.cpp:280, Tabletop.cpp:291, Tabletop.cpp:299, Tabletop.cpp:1029-1033
   - **What goes wrong and when:** `Unit::toss()` reuses any slot with `is != ASKED && is != FLIES && o.body < 0`, which includes slots still in `Lain::LIES` (after `scatter(s)`, `catches()`, or the `UNSAID` timeout sets `body = -1`). While `q->is` is still `LIES`, `Unit::toss()` writes `q->one`, `q->what`, `q->at`, `q->v`, `q->spin` non-atomically. Concurrently on the audio thread, `scatter()` reads `q.one` when `q.is == LIES` (line 291) and `scatter(s)` writes `q.one = -1` when `q.is == LIES` (line 299)—a data race that can also overwrite the newly submitted `q->one`.
   - **Sureness:** Read.
   - **Smallest mend:** Transition `q->is` to `Lain::NONE` (acquire-release) before mutating `Toss` payload fields in `Unit::toss()`, or have the audio thread move `LIES` to `GONE` whenever it clears `q.body = -1` so `Unit::toss()` only reuses `NONE`/`GONE` slots.

5. **Null `b3BodyId` passed to Box3D when a standing body did not fit and is cracked or loaded broken** (Priority 4)
   - **Where:** Bodies.cpp:197, Bodies.cpp:954, Bodies.cpp:978 (Box3D: `third_party/box3d/src/body.c:2396-2400`)
   - **What goes wrong and when:** When `!fits(k->parts + 1)`, `Bodies::stands()` returns early leaving `now->stand[slot + 1] == 0`. Both `Bodies::cracks(slot, form, ...)` (line 954) and `Bodies::breaks()` (line 978) pass `b3LoadBodyId(now->stand[slot + 1])` unconditionally to `without()` -> `b3Body_GetShapes()`. With `-DNDEBUG`, `index1 == 0` reads `world->bodies.data[-1]` out of bounds (crash / WASM trap).
   - **Sureness:** Read.
   - **Smallest mend:** Guard both sites with `if (now->stand[slot + 1]) without(...)`, matching `Bodies::drops()` at line 863.

6. **Unclamped / non-finite JSON fields in `walk`, `mics`, `turn`, `worn`, and `broken` from a stranger's song** (Priority 4)
   - **Where:** Tabletop.cpp:88, Tabletop.cpp:133-135, Tabletop.cpp:150, Tabletop.cpp:211-219, Bodies.cpp:194-199, World.h:104-110
   - **What goes wrong and when:** Valid JSON numbers such as `1e308` overflow to `+inf` when cast to `float`.
     - `s.mic[m]` and `s.walk[m]` (lines 213, 216–217) are unclamped; `+inf` turns `mic[m]` into `NaN` on the next `step()` (`inf - inf` at line 684), producing `NaN` in `Air::delay()` (`std::min(NaN, cap)` returns `NaN`) and `uint32_t(NaN)` at `World.h:110` (UB / WASM trap). Unclamped `walk` timestamps (`t[0].num(0)`) can also overflow `next->first - last->first` at line 671.
     - `p.turn` (line 88) is unclamped; `1e308` produces `NaN` in `about({0, 0, 1}, p.turn)`, passed straight to `b3CreateBody` / `b3Body_SetTransform` in `Bodies::stands()` (no `fine()` check).
     - `int(o.how * 16)` (line 135) and `int64_t(q[k].num(0) * 16)` (line 150) convert unclamped values directly to signed integers (UB / WASM trap).
     - `gestures` timestamps (`Tabletop.cpp:199`) are not checked for monotonic order before `std::upper_bound` at line 655.
   - **Sureness:** Read.
   - **Smallest mend:** Clamp `mic`, `walk` coords/times, `p.turn`, `o.how`, and `q[k]` (rejecting non-finite values and non-increasing `gestures` timestamps) in `read()`, and check `fine()` in `Bodies::stands()`.

7. **Box3D `Arena` exhaustion returns `nullptr` (crash) and lacks `fits()` in `hang()`; Box3D reallocates internal buffers during `b3World_Step`** (Priority 1, 4)
   - **Where:** Bodies.cpp:37-44, Bodies.cpp:145, Bodies.cpp:165, Bodies.cpp:579, Bodies.cpp:827 (Box3D: `core.c:161-168,224`, `physics_world.c:195,939,1179`, `arena_allocator.c:153-175`)
   - **What goes wrong and when:** `Arena` never coalesces freed blocks or lowers `head.top`. `Bodies::make()` passes small initial `d.capacity = { 64, 64, 32, 32, 128 }` (vs `MOST_SHAPES = 2048`, `S88_MOST_CONTACTS = 1024`), and Box3D allocates only 128 KB for `taskContexts[0].arena`. Growing Box3D containers, `b3HullMap` (for distinct shard hulls), or `b3ArenaSync()` / `b3GrowStack()` during `b3World_Step` bumps `head.top` across size classes. Once `head.top > GRAINS - SPARE`, `fits(0)` becomes permanently false and `Bodies::step()` (line 579) silently freezes physics; if a step, `Bodies::hang()` (no `fits()` check), or multi-shape creation exceeds the remaining `SPARE` (768 KB), `Arena::get()` returns `nullptr` and Box3D (`-DNDEBUG`) dereferences it.
   - **Sureness:** Read for the null-dereference path, non-coalescing, small `d.capacity`, 128 KB worker arena, and missing `fits()` in `hang()`; inferred that a heavy breaking/sharding/gear-modulating scene can exhaust `SPARE`.
   - **Smallest mend:** Size `d.capacity` in `Bodies::make()` near the configured limits so arrays do not grow mid-song, check `fits(0)` in `Bodies::hang()`, and guard/pre-size the worker `b3Arena`.

8. **`Place` misses `mic[2]`, `laid[]`, and `leant`/`nLeant`; `beginRound()` does not snap `mic[2]`; `keep()` captures unsaved `LIES` tosses and skips wounded empty tables** (Priority 2)
   - **Where:** Tabletop.cpp:305, Tabletop.cpp:337-347, Tabletop.cpp:493, Tabletop.cpp:503-524, Tabletop.cpp:534-554, Tabletop.cpp:573-583, Tabletop.cpp:683-689
   - **What goes wrong and when:**
     - `mic[2]` is smoothed (`w.dt * 8`) in `step()`. `restart()` snaps `mic` to round-start `micAt()`, `Place` never saves/restores `mic[2]`, and `beginRound()` never snaps `mic[2]`. Jumping to a kept `Place` restarts `mic` from round-start instead of the walked position; looping across rounds glides `mic` from the end of the previous round while jumping to round `r+1` snaps it.
     - `keep()` runs before line 687 un-leans `leant`, so `p.put` stores cam-offset dials while `leant`/`nLeant` is neither saved in `Place` nor cleared in `restart()`/`beginRound()`.
     - `tossing()` (line 305) returns false once a hand-thrown body enters `Lain::LIES` (up to `UNSAID = 10 s`), so `keep()` snapshots unsaved user throws into `album`, while `laid[]` is omitted from `Place` and can alias the wrong body index after `jump()`.
     - When `!bodies.any() && bodies.still()` (line 547), `keep()` sets `p.album = -1` and skips saving `bodies`, dropping `now->off[]`, `now->wound[]`, and `now->next` phase if a wounded table has no active bodies at that checkpoint.
   - **Sureness:** Read.
   - **Smallest mend:** Store/restore `mic[2]`, `laid`, and `leant`/`nLeant` in `Place`; snap `mic` and clear `nLeant = 0` in `beginRound()`; treat `q.is == LIES && q.body >= 0` as `tossing()`; save `bodies` in `keep()` whenever `bodies.ready()` (or when `off`/`wound` is non-empty).

9. **Downbeat `flings` (`f.at == 0`) are skipped on round 1+ for non-integer-sample rounds; `flings` also drop sub-step timing and survive undo mid-round** (Priority 2)
   - **Where:** Tabletop.cpp:675-681, Tabletop.cpp:882-894, Tabletop.cpp:296-302
   - **What goes wrong and when:** At a round seam during playback/export (`Tabletop.cpp:882`), `pos = clk.pos16 + clk.inc16 * i` lands up to 1 sample past `double(round + 1) * all` whenever `16 * bars / inc16` is not an exact integer (e.g., 127 BPM at 48 kHz). In `flings()`, `pos = w.pos16 - double(round) * 16 * s.bars > 0`, so any fling with `f.at == 0` fails `f.at >= pos` and is never thrown on round 1+, whereas jumping to round 1 sets `w.pos16 = start` exactly and throws it. `flings()` also omits sub-step `late`, and editing/undoing `s.flings` mid-round leaves already-flung `slot == -1` bodies alive until the round ends.
   - **Sureness:** Read.
   - **Smallest mend:** Use `w.now == 0 ? 0.0 : pos` as the lower bound in `flings()`, pass `late = float(std::max(0., (f.at - pos) / w.inc16))` through `thrown::put`, and clear/re-sync flung bodies when `s.flings` changes in `take()`.

10. **Continuous playback with `carries()` (`Marbles`) diverges from starting in the middle or jumping to round `r`, and `beginRound()` ignores `hands`** (Priority 2)
    - **Where:** Tabletop.cpp:503-524, Tabletop.cpp:572, Tabletop.cpp:889
    - **What goes wrong and when:** Across a round seam during playback (`goesOn = true`), if `Marbles` (`carries() == true`) has free bodies, `beginRound()` keeps them and calls `bodies.seam(gone)` instead of `bodies.bare(w)`, carrying both marble trajectories and the shifted 500 Hz `now->next` phase into round `r+1`. Starting or jumping into round `r+1` calls `restart(s, r+1)` (`goesOn = false`), which destroys the marbles and resets `now->next = 0`, so middle-of-song playback differs from playing from the start. Also, line 516 calls `aim(s, i, nullptr, 1)` (ignoring `hands`), snapping dials away from the 8 track knobs and gliding back over ~20 ms at every round boundary.
    - **Sureness:** Read.
    - **Smallest mend:** Pass `hands` into `beginRound()`/`restart()` for `aim()`; to satisfy middle-equals-start, reset `carries()` bodies at round boundaries like other things (or catch up from round 0 when a `carries()` thing is on the table).

11. **Wrong effective mass and fracture energy for thrown objects (`BITES` ignored) and sub-threshold impacts** (Priority 5)
    - **Where:** Bodies.cpp:695, Bodies.cpp:728, Bodies.cpp:752, Thrown.h:23,40-41
    - **What goes wrong and when:** For brick, coin, mallet, and axe, `Thrown.h` leaves `m.bounce = -1` and caps Box3D restitution via `Bodies::thrown()` (`BITES`, e.g. `0.08` for brick, `0.12` for axe). `Bodies::meets()` reconstructs `s.grams = push_ / (speed * (1 + e))` at line 695 (and `back_` at line 728) from raw material `springs`, ignoring both the `BITES` cap and Box3D's `restitutionThreshold = 8` (below which Box3D solves with `e = 0`). For an axe (`SPRING_STEEL` `0.85`, capped at `0.12`) hitting glass (`0.92`), line 695 divides by `1.90` instead of `1.12`, underestimating `s.grams` and `energy = 0.5 * s.grams * speed^2` by 41% (25% for a brick on oak; up to 48% for `4 < speed < 8`).
    - **Sureness:** Read.
    - **Smallest mend:** Store the `BITES` cap on `Moving` (or read `b3Shape_GetSurfaceMaterial`) and evaluate the same `bounce()` callback logic as Box3D, returning `0` when `speed < 8`.

12. **NaN inertia, vanishing broken pieces, and silent breakage cutoff when limits are hit** (Priority 4)
    - **Where:** Bodies.cpp:811-817, Bodies.cpp:862-865, Bodies.cpp:904-915, Bodies.h:196, Tabletop.cpp:138-140
    - **What goes wrong and when:**
      - `without()` (line 816) computes `grams / m.mass` without checking `m.mass > 0`; if all shapes are removed from a `hung` (`whole`) body, `m.mass == 0` passes a `NaN` inertia tensor to `b3Body_SetMassData`.
      - `drops()` (lines 862–864) removes solids from the standing body *before* calling `fork()`, and `splits()` (lines 904–915) checks `MOST_BODIES` / `MOST_PIECES` but not `fits(total_shapes)` before stripping the parent body; when `fork()` returns `-1`, broken pieces vanish permanently.
      - `now->wound[24]` has only 24 slots across the whole table (vs `MOST_PIECES = 40` plus standing forms); once full, `cracks()` silently stops breaking and `tires()` drops wear.
      - `Tabletop.cpp:138-140` resets `int many = 0` per thing instead of per table, allowing up to `24 * 64 = 1536` shards from a stranger's song while `says()` only exports `MOST_SHARDS * 2 = 128`.
    - **Sureness:** Read.
    - **Smallest mend:** Guard `m.mass > 0` in `without()`; verify `fork()` / `fits()` before stripping solids in `drops()` and `splits()`; expand `wound` to `MOST_PIECES + 24`; enforce `s.broken.size() < MOST_SHARDS * 2` globally in `read()`.

13. **Double-checked locking bug in `Bodies::make()` leaks an 8.6 MB `Engine` and a `b3World` slot** (Priority 3)
    - **Where:** Bodies.cpp:134-154
    - **What goes wrong and when:** `Bodies::make()` checks `owned.load(acquire)` before locking `making`, but does not re-check `owned` after acquiring the lock. Concurrent off-audio calls (e.g. `Unit::provision()` and `Unit::toss()` in a native host) both construct an `Engine` (8.6 MB out of the 64 MB budget + 1 of 128 Box3D worlds); the second overwrites `owned` and leaks the first (or leaves `~Bodies()` freeing the wrong one if the audio thread already `adopt()`ed the first).
    - **Sureness:** Read.
    - **Smallest mend:** Add `if (owned.load(std::memory_order_relaxed)) return;` immediately after acquiring `making`.

14. **Physics inaccuracies in bending section modulus, cross-grain bar modes, and post-step ball bounce fixup** (Priority 5)
    - **Where:** Bonds.h:91,199, Rings.h:45-47, Bodies.cpp:723-735
    - **What goes wrong and when:**
      - `Bonds.h:91,199` uses `k.bends = x * y * std::min(x, y) / 6` for *all* bending moments (`sqrt(turn^2 - twist^2) / k.bends`), making in-plane (edgewise) bending of thin boards or glass panes weaker by `max(x, y) / min(x, y)` (up to ~50×).
      - `Rings.h:46-47` omits the Timoshenko shear factor `1 / sqrt(1 + 12 * t * t / (w * w))` on the width-wise modes (`bend * wide / (w * w)` and `2.757f * ...`), pushing those modes up to 3.6× too high for thick bars/bricks (`t ≈ w`).
      - `Bodies.cpp:730-734` teleports a bouncing sphere along `n` over up to `since = 6 * dt` (12 ms) without checking for intervening obstacles, and unconditionally adds `+0.0005f * G` to `v.z` (line 734) even on horizontal wall bounces (`n.z == 0`), injecting `+0.49 cm/s` upward velocity on every wall bounce.
    - **Sureness:** Read.
    - **Smallest mend:** Split bending moment onto the bond's two cross-section axes (`W_1 = x*y*y/6`, `W_2 = y*x*x/6`) in `Bonds.h:199`; apply `1 / sqrt(1 + 12*t*t/(w*w))` to the `w`-modes in `Rings.h:46-47`; clamp `since <= dt` and scale the `+0.0005f * G` term in `Bodies.cpp:734` by `n * n.z`.

15. **Hand-rolled downward shape sweep and hinge angle that Box3D already provides** (Priority 6)
    - **Where:** Swing.h:53-57, Swing.h:145-150, Bodies.cpp:494-516
    - **What goes wrong and when:** `Drop::looks()` sweeps straight down in 2 cm increments plus 12 bisection steps via `Bodies::touches()` (`b3World_OverlapShape`), doing dozens to ~100 BVH overlap queries in one audio step and risking stepping completely past a horizontal surface thinner than 2 cm. Box3D already implements `b3World_CastShape()` (`third_party/box3d/include/box3d/box3d.h:104`), which finds the exact first contact in one sweep. Similarly, `Swing::angle()` recomputes the revolute twist angle manually instead of using `b3RevoluteJoint_GetAngle()`.
    - **Sureness:** Read.
    - **Smallest mend:** Add a `Bodies::cast(int body, Vec move)` wrapper around `b3World_CastShape` for `Drop::looks()`, and expose `b3RevoluteJoint_GetAngle` for hinged bodies.

---
### Parts that are sound

- **Steady-state audio-thread locks and heap allocation** (`Unit::process`, `Bodies::step`, `Bonds.h`, `Rings.h`, `Page::write`): no locks (`workerCount = 1`; Box3D's `manifoldAllocatorMutex` calls are removed in `physics_world.h`; `Page` is an atomic seqlock with proper acquire/release fences) and no system heap allocations (`engine->plain.resize()` is guarded by `size() <= capacity()`).
- **`Unit::Reader` / `Unit::kept` reclamation on rate change** (Tabletop.cpp:987-1014): sequentially consistent `readers` increment before `state.load()` paired with `state.store()` before `readers.load()` prevents freeing a `State` while a block is in flight.
- **`B3_MAX_WORLDS` exhaustion handling** (Bodies.cpp:147): cleanly aborts `Bodies::make()` without storing `owned` or leaking `Engine`.
- **Core CGS physics & scaling** (Matter.h, Materials.h, Thrown.h, Bodies.cpp:127-128,394-405,458-461,624, Rings.h:44-59,97-101,141-149): unit conversions (GPa → `1e10 dyn/cm²`, MPa → `1e7 dyn/cm²`, kJ/m² → `1e6 erg/cm²`), Hertz contact duration `lasts()`, acoustic monopole radiation, Euler-Bernoulli free-bar fundamentals, 16-gon cylinder density factor (`1.0261722`), quadratic air drag (`0.0012 * drag`), rolling resistance, and arm inertia/spring scaling are dimensionally consistent.
- **Custom `Arena` snapshotting vs Box3D's `world_snapshot.c`**: keeping raw `Arena` `memcpy` is justified because Box3D's `world_snapshot.c` is internal and calls `b3Alloc` during restore; similarly, `b3Shape_ApplyWind` assumes kg/m³ (`1.225 / volumeUnits`), so keeping manual CGS air drag in `Bodies.cpp:624` is justified.
