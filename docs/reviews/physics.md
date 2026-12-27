# What two readers found in the physics engine


## Reader 1

**This branch is not ready to merge.** The choice of physics engine is promising. The browser currently ships the old sound engine, the new implementation violates real-time audio constraints, and several important outcomes are still decided independently of the physics engine.

I read `docs/PHYSICS.md` first, reviewed the changes against `origin/next`, excluding generated and vendored code from the diff, and inspected the relevant dependency internals separately. I changed nothing.

## Findings, worst first

### 1. Blocking — The browser ships the wrong engine

`ui/table/throw.js:39–41`, `ui/web-backend.js:369`, `tools/targets/web.mjs:36–40`

**Reproduced.** I loaded the checked-in WebAssembly, opened a song with a grand piano and threw a mallet at it.

- `setSong` returned `true`.
- `tabletopThrow` returned `null`.
- `tabletopBroken` returned `null`.
- The Table status contained no `bodies` field.

The binary still contains `tabletopThrown`, the removed interface. Neither `ui/s88engine.wasm` nor its loader changed on this branch. The release check verifies memory and sample loading, so this incompatibility can pass it.

Rebuild and commit the engine, update its cache version, and make the release check exercise the actual Table interface.

### 2. Blocking — Exhausting the body pool can corrupt memory

`src/stellate88/table/Marbles.h:97,158`, `Bodies.h:96–98`, `Swing.h:139`, `Anvil.h:65–68`

Add twelve eight-headed mallet machines, then a marble run. Move the marble run.

The 96 available body slots can already be occupied. `put()` returns `-1`, which the marble run stores and subsequently passes to `lead()`. That indexes `now->lead[-1]`. The anvil has a similar unchecked read in `Drop::looks()`.

I verified that the UI accepts this thirteen-machine arrangement. Guard every body reference and handle capacity failure consistently, including subsequent movement and rebuilding.

### 3. Blocking — The audio thread takes locks and allocates

`src/stellate88/Tabletop.cpp:226,241,431,713–714`  
`third_party/box3d/src/contact.c:531–549`, `physics_world.h:319–345`, `timer.c:463–470`

Two independent problems:

- `lies = s.thrown` grows an initially empty `std::vector` during processing, including when the first thrown object is saved.
- Box3D takes a mutex when allocating and releasing contact manifolds. Even with one worker, the lock calls remain. On Apple they call `pthread_mutex_lock`.

The allocation test in `tests/table/bodies.cpp:11–27` exercises neither the complete Table state nor native mutex calls.

Use fixed-capacity storage for saved throws and a genuinely lock-free single-worker configuration of the manifold allocator. Test the complete processing path.

### 4. Blocking — The arena can fail inside Box3D without recovery

`src/stellate88/Bodies.cpp:35–41,105–107,220,281–288,440–446,746`  
`third_party/box3d/src/core.c:216–239`

The 3 MiB allocator returns `nullptr` when full. Box3D subsequently performs unchecked `memcpy` and `memset` operations on allocation results.

The half-full admission check doesn't bound later contact growth, solver storage, or static shape creation. Moreover, `sends(Strike, …)` and `flies()` call `SetTransform` outside the allocator scope. Moving a proxy can grow the broad-phase arrays there.

Reserve sufficient capacity before playback, keep every allocating call within its arena scope, and reject an oversized scene safely before modifying the live world.

### 5. High — Seeking can monopolize the audio callback

`src/stellate88/Tabletop.cpp:467–499,712–725`

A jump runs every missing 16-sample movement step synchronously, including Box3D and fracture calculations. The 4 MiB snapshot album can run out, after which later checkpoints become unusable.

**Calculated:** At 48 kHz and 120 BPM, seeking near the end of a 64-bar round can require approximately **384,000 movement steps and 64,000 physics steps**. At the documented 200 µs per busy physics step, that alone represents 12.8 seconds of computation.

Prepare seeks outside the audio callback and publish the completed state at a block boundary.

### 6. High — The memory cost is much larger than the trial suggests

`src/stellate88/Bodies.cpp:20–25,119–121`, `Tabletop.cpp:203–205,277–304`

Every provisioned Table allocates the arena and snapshot infrastructure, including a Table with no moving bodies.

| Storage | MiB |
|---|---:|
| Physics arena | 3.00 |
| Snapshot album | 4.00 |
| Plain snapshot reservation | 0.50 |
| Arena tags | 0.047 |
| Sixteen instrument-body snapshots | 0.844 |
| **Minimum** | **8.39** |

That excludes the initial world snapshot, other checkpoint data, instruments, delay lines and the rest of the engine. Eight Tables exceed the initial 64 MiB by themselves. The hand module starts with another 4 MiB in separate memory.

Allocate according to actual scene requirements and include this storage in the song's memory admission calculation.

### 7. High — Saved damage, undo and reset can disagree

`src/stellate88/Tabletop.cpp:123–142,342–367,878–887`, `Bodies.cpp:886–911`

The live rebuild decision compares `wearing`, which includes `mends` and `worn` but excludes `broken`. Changing only broken boards or shard positions therefore leaves the existing physics world untouched until a restart or round boundary.

I confirmed that a valid `scars` edit can change `broken` without changing either of those other fields.

There are further persistence gaps. Bond fatigue is absent from the shard snapshot, restored pieces receive a fragility of `1`, and reset doesn't clear outstanding tosses.

Make the complete saved physical state participate in change detection. Test undo, redo, reload, reset and export against the same damaged piano.

### 8. High — Native control and audio threads can race

`src/stellate88/Tabletop.cpp:222–240,804–808,840–876`

`Reader` protects the lifetime of `State`. It doesn't protect its contents. `broken()` traverses live bodies and wounds while audio processing can change them. `scatter()` reads `q.one` before establishing that the producer has finished publishing the toss.

These are C++ data races in a multithreaded host. Publish immutable damage reports and use a properly synchronized command/result queue.

### 9. High — The solved impulse is discarded for the most important blows

`src/stellate88/Bodies.cpp:624–651,915–941`, `table/PreparedPiano.h:395–405`

Box3D supplies the actual normal impulse. Machines and thrown objects then replace it with a reconstructed impulse. The reconstruction even ignores the restitution ceiling applied to thrown objects.

**Calculated:** A brick hitting oak has a restitution ceiling of 0.08. The reconstruction uses approximately 0.406. For a central impact, the reconstructed impulse is about **30% too large**.

The piano subsequently uses yet another value, `1.3 × mass × speed`, for damage. Machine blows also use total movement speed, which can turn a grazing contact into a full-force strike.

Accumulate the actual solved impulses across the contact and use that same result for sound and damage.

### 10. High — Breaking things creates mass and energy

`src/stellate88/Bodies.cpp:704–708,778–785,813–858,880–883`  
`ui/table/things/piano/thing.spl:47–65,120–125`

A piano retains its specified 480 kg when a leg comes off. The detached leg gets additional mass calculated from its solids.

For the first leg I calculated:

- Detached physical mass of approximately **13.16 kg**.
- Fracture solver mass of approximately **18.55 kg**, because it counts the brass sphere as its bounding cube.

The fracture routine also gives fragments additional translation and rotation after the rigid-body collision has already been resolved. There is no corresponding subtraction from the rebounding body's energy.

Derive mass and inertia from the same geometry everywhere. Conserve momentum and account jointly for rebound, fracture work, fragment motion and vibration.

### 11. High — Invisible collision surfaces can remain after the piano moves or breaks

`src/stellate88/Bodies.cpp:471–493`, `table/Swing.h:79–96,110–116,137–149`

A machine targeting the piano creates a stationary 24 × 24 cm tile and disables collision with the piano's actual solids. The tile persists until replanning. All machine heads configured for tiles can meet it.

Move the piano after aiming, remove its lid, or break the board beneath the head. The tile can still stop a blow in empty space. A neighbouring machine can meet the same tile.

Use the actual instrument surface or a narrowly scoped collider that follows its owner and disappears immediately when that surface changes.

### 12. High — Material, contact duration and modal loudness frequently describe the wrong object

`tools/table-things.mjs:260–265`, `src/stellate88/table/Matter.h:98–105`, `Rings.h:41–71`, `Bodies.cpp:975–987`

I counted 39 instruments with standing solids. Only three specify materials for those solids. The remainder default to beech, including the gong, trombone and snare.

The Hertz expression has the expected speed dependence. Its inputs are frequently wrong. For example, with a 20 g steel head of radius 0.6 cm at 4 m/s, I calculated:

| Target | Contact duration |
|---|---:|
| Brass | 0.056 ms |
| Beech | 0.220 ms |

That difference substantially changes high-frequency excitation.

There are two additional problems. Fixed and led bodies can reach the modal gain calculation with zero grams, which becomes **0.5 g**, and mode excitation is selected by hashing world coordinates. Moving the whole instrument changes which modes sound for an otherwise identical strike.

Use actual surface materials, physical modal masses and mode shapes evaluated at the local contact point.

### 13. High — The sound can precede its own collision and vary with block size

`src/stellate88/Tabletop.cpp:573–582`, `table/PreparedPiano.h:291,392–396,474`, `Marbles.h:130,149`, `Rings.h:108–126`, `Bodies.cpp:855–858`

The physics step queues a sample-accurate blow. The subsequent instrument step immediately resets the newly queued piano offset to zero and subtracts the previous step from the marble offset. Fracture sounds also default to sample zero.

That puts the sound up to 15 samples early while the printed marble note retains its proper timestamp.

Separately, mode cleanup happens at processing-chunk boundaries. I numerically reproduced different tails from identical resonator coefficients processed in chunks of one and sixteen samples.

Age existing events before adding new ones, preserve the fracture timestamp, and perform voice retirement on a fixed sample schedule.

### 14. High — Several competing simulations still determine motion and destruction

Examples include:

- `Bodies.cpp:677–689` overwrites Box3D's ball rebound and position.
- `table/Marbles.h:132–134` assigns a fresh ballistic velocity after each bar.
- `Tabletop.cpp:583` and `Bodies.cpp:495–503` give nearby objects upward velocity without accounting for the corresponding energy.
- `table/TheDrop.h:85–103,128–131` prescribes the falling piano's trajectory and rebound through a kinematic body.
- `table/Snare.h:211–241` manually calculates stick and coin bounces.
- `table/PianoLife.h:77–100,193–196` selects several failures and ejection velocities using thresholds and pseudo-random values.
- `table/PianoBlow.h:26–38` invents subsequent rattles and secondary impacts.

The hand simulation also runs at 120 Hz, discards elapsed time beyond 50 ms per frame and communicates placements periodically. Audio physics runs at 500 Hz. `ui/table/stand.js:286–288` extrapolates yet another trajectory.

These are substantive exceptions to the stated single-engine design. The two worlds need explicit synchronization, and passive motion and damage should follow actual constraints and contact loads.

### 15. Release blocker — The dependency notices are missing from the web distribution

`third_party/box3d/LICENSE`, `third_party/box3d/src/verstable.h:412–426`, `third_party/box3d/src/qsort.h:1–21`, `ui/vendor/README.md:16`, `tools/targets/web.mjs:107`

Box3D uses MIT, as do the included Verstable and sorting implementations. The repository contains their notices. I found no corresponding complete notices delivered with the page. The vendor README's brief reference doesn't include the required permission text.

Include the applicable notices with the web and native distributions.

**Measured download sizes**

| Component | Raw | Gzip |
|---|---:|---:|
| Removed Rapier bundle | 4,340,292 B | 1,652,862 B |
| New hand module | 431,287 B | 177,827 B |
| Checked-in audio engine | 8,778,670 B | 3,683,966 B |

The hand module is a substantial saving. The actual new audio-engine increase remains unmeasured because its binary is stale. The 161 kB figure in `PHYSICS.md` is a trial result. Also, the offline asset list now includes the hand module during installation.

## The owner's wishes

| Wish | Assessment |
|---|---|
| Use a good, small physics engine | **Partly met.** Box3D is a credible, compact choice with useful comparative trials. Integration and memory management need work. |
| Let physical models and the engine determine destruction and sound | **Not met.** The implementation still overrides impulses, invents motion and selects damage independently. |
| Hear the smash when a hammer hits the piano | **Partly met.** The C++ source contains several promising sound paths. The checked-in browser engine cannot perform the new throw. |
| Follow the actual physics of the piano | **Partly met.** Strings, wear, fragment geometry and support loads are meaningful progress. Mass conservation, contact surfaces, energy transfer and structural response remain incorrect. |

## Verification

**Ran or computed:** Checked-in WebAssembly initialization, piano song loading, mallet throw and damage commands, three hand-landing cases (all passed), UI acceptance of the body-exhaustion arrangement, damage serialization, material coverage, compressed sizes, memory lower bounds, leg masses, contact durations, restitution and a numerical resonator block-size comparison.

**Source review only:** The rebuilt physics/audio integration, native concurrency, arena exhaustion, long seeks, fracture dynamics, phone performance, and full save/undo/export equivalence. I did not compile, rebuild, run file-writing tests or listen to a newly rendered smash. The read-only constraint was preserved.

**NOT READY**

## Reader 2

### Findings (worst first)

1. **Audio-thread mutex locks and UB `memcpy` of live OS mutexes on snapshot/restore**
   - `third_party/box3d/src/physics_world.h:L319-L346`, `third_party/box3d/src/timer.c:L86-L113`, `third_party/box3d/src/timer.c:L266-L294`, `third_party/box3d/src/timer.c:L446-L470`, `src/stellate88/Bodies.cpp:L136`, `src/stellate88/Bodies.cpp:L143`
   - **What happens:** Every contact manifold alloc/free during `b3World_Step` calls `b3LockMutex(world->manifoldAllocatorMutex)`, which calls `pthread_mutex_lock` (macOS, Linux, and Emscripten) or `EnterCriticalSection` (Windows) on the audio thread. Worse, `b3CreateMutex()` allocates the `b3Mutex` inside `Bodies::Arena`, and `Bodies::keep()`/`back()` bitwise `memcpy` that live `pthread_mutex_t`/`CRITICAL_SECTION` into `album` and overwrite it on jump/reset — explicit POSIX/Win32 undefined behavior that can corrupt or deadlock native plug-in builds.
   - **What should:** Because `d.workerCount = 1`, compile out or stub `b3Mutex` in Box3D (no lock on single-worker worlds), or keep it outside the snapshotted arena.

2. **Audio-thread crash paths: missing `Turned` allocator guard, unhandled `Arena::get` `nullptr`, and `head.loft` snapshot corruption**
   - `src/stellate88/Bodies.cpp:L39`, `src/stellate88/Bodies.cpp:L41`, `src/stellate88/Bodies.cpp:L107`, `src/stellate88/Bodies.cpp:L287`, `src/stellate88/Bodies.cpp:L445`, `third_party/box3d/src/body.c:L1102`, `third_party/box3d/src/broad_phase.h:L76-L77`, `third_party/box3d/src/arena_allocator.c:L168-L174`
   - **What happens:**
     - `Bodies::flies()` (`Bodies.cpp:445`, called from `Swing::comes`/`Drop::comes` inside `Thing::step`) and `Bodies::sends(const Strike&, Vec)` (`Bodies.cpp:287`) call `b3Body_SetTransform` **without** `Turned turn(engine->arena)`. If the move crosses `fatAABB`, `b3BroadPhase_MoveProxy` -> `b3BufferMove` -> `b3SetBitGrow`/`b3Array_Push` calls `b3Alloc` while `here == nullptr`; the allocator lambda returns `nullptr` and Box3D (`-DNDEBUG`) immediately dereferences it.
     - Whenever the non-coalescing 3 MB `Arena` fills (`head.top + n > GRAINS`, unchecked by `tile`/`hinge`/`rope`/`stands`/`b3World_Step`), `Arena::get` returns `nullptr` and Box3D crashes on NULL deref.
     - `Arena::get` tags the first `128 * 1024` byte block as `head.loft` so `Arena::each` skips it during snapshots. If `b3ArenaSync` (`arena_allocator.c:168-174`) ever grows the scratch arena past 128 KB, it frees `head.loft` back into `head.free[]`; any later persistent allocation reusing that block is silently omitted from `keep()`/`back()`, corrupting world state on jump.
   - **What should:** Guard every Box3D entry point with `Turned`, fail safely or pre-reserve capacity so `b3Alloc` cannot return `nullptr` mid-step, and track the actual scratch pointer (clearing/updating `head.loft` on free/grow) instead of guessing by size `128 * 1024`.

3. **Heap allocation on the audio thread and unsynchronized cross-thread data races**
   - `src/stellate88/Tabletop.cpp:L226`, `src/stellate88/Tabletop.cpp:L240-L241`, `src/stellate88/Tabletop.cpp:L431`, `src/stellate88/Tabletop.cpp:L845-L848`, `src/stellate88/Tabletop.cpp:L868-L877`, `src/stellate88/Tabletop.cpp:L888-L925`
   - **What happens:**
     - `std::vector<Spec::Lies> lies` is never reserved in `Unit::State::State()`, so `lies = s.thrown` in `scatter(s)` (`Tabletop.cpp:241`) and `beginRound()` (`Tabletop.cpp:431`) allocates on the audio thread whenever `s.thrown` grows.
     - `Unit::broken()` (`Tabletop.cpp:868`) and `Unit::report()` (`Tabletop.cpp:888`) run off the audio thread with only `Reader` (preventing `State` deletion, not mutation) while reading `t->bodies` (overwritten by `memcpy` in `Bodies::back`) and `t->lies` (reallocated by `lies = s.thrown`).
     - `Unit::toss()` (`Tabletop.cpp:845-848`) can select a slot with `is == Lain::LIES && body < 0` and write `q->one` concurrently with `scatter(s)` (`Tabletop.cpp:240`) seeing `is == Lain::LIES` and writing `q.one = -1`.
   - **What should:** Replace `std::vector<Spec::Lies> lies` with a fixed array `Spec::Lies lies[MOST_THROWN]` + count; publish `Report`/broken shards via a lock-free double buffer or snapshot queue; give `Toss` a clean SPSC/state-machine handoff where `scatter` transitions `LIES -> NONE` before `toss()` may reuse the slot.

4. **Memory budget is ~3× under-reckoned on a 64 MB mobile heap, plus unbudgeted 9 MB preview spikes and 128-world BSS**
   - `src/stellate88/Reckon.cpp:L123`, `src/stellate88/Tabletop.cpp:L204-L205`, `src/stellate88/Tabletop.cpp:L288`, `src/stellate88/Tabletop.cpp:L929`, `src/stellate88/Bodies.cpp:L21`, `src/stellate88/Bodies.cpp:L121`, `third_party/box3d/include/box3d/constants.h:L64`
   - **What happens:**
     - `Reckon.cpp:123` still budgets Tabletop at `kb(4096, 720, sr)` (4 MB total, 720 KB max contiguous block). `Unit::State` now allocates ~11–13 MB: `album` (4 MB contiguous), `Bodies::Arena::raw` (3 MB contiguous), `kept` (`16 * Place`, where `body[24][2304]` alone grew by +480 KB to 885 KB, >1 MB contiguous), `plain` (512 KB), `none` (~100 KB), plus all `Thing` instances. With `emscripten_resize_heap: () => 0` and `-sABORTING_MALLOC=0`, `Reckon` won't grow the 64 MB heap in time and `std::make_unique<State>` can throw `std::bad_alloc` or exhaust the 2 MB reserve on phones.
     - `tabletop::hits()` (`Tabletop.cpp:929`) allocates a fresh ~9 MB `Unit::State` per call without consulting `Reckon`.
     - `B3_MAX_WORLDS 128` puts ~400 KB of static `b3_worlds[128]` BSS into both `s88engine.wasm` and `ui/table/hand.wasm` (verified: `hand.wasm` `__stack_pointer = 679,616` with 256 KB stack = ~408 KB static data/BSS for a module that only ever uses 1 world).
   - **What should:** Update `Reckon.cpp:123` to match real `Unit::State` total and 4 MB piece size (and lazily allocate `Bodies`/`album` only for tables that use bodies, as `docs/PHYSICS.md:62` claims: *"One block for each Table that has bodies"* — currently allocated unconditionally for every Table); avoid allocating `album` in `tabletop::hits()`; override `B3_MAX_WORLDS` (e.g., 1 in `hand.wasm`, small N in engine).

5. **4,740× (+73 dB) loudness explosion when any free body hits a `Held::LED` or `Held::STILL` body**
   - `src/stellate88/Bodies.cpp:L981`, `src/stellate88/table/Rings.h:L58`
   - **What happens:** `World::sounds` passes `o.held == Held::FREE ? o.grams : 0.f` to `rings->strike(...)`. Inside `Rings::shape()`, `v.gain[k]` divides by `std::max(0.5f, grams)` — treating every `LED`/`STILL` body (piano lid/leaf hit by a loose marble, Airbed panels/suitcase, `TheDrop` body, Marbles stair parts when `its == false`) as weighing **0.5 g**. Computed: a 5.4 g marble at 300 cm/s hitting a 2,370 g piano lid plank yields modal peaks of **7,048** instead of **1.49** (4,740× too loud), slamming into `Rings::takes()` hard clipping.
   - **What should:** Pass the actual part/body mass `o.grams` (or part volume × material density, since `b3Body_ApplyMassFromShapes` is skipped for non-`FREE` bodies in `Bodies.cpp:233`).

6. **Saved song, undo, and reset break for `broken` state; pre-audio view hides saved breakage**
   - `src/stellate88/Tabletop.cpp:L123-L143`, `src/stellate88/Tabletop.cpp:L344`, `src/stellate88/Tabletop.cpp:L363-L367`, `src/stellate88/Tabletop.cpp:L878-L887`, `src/stellate88/Bodies.cpp:L910`, `ui/table/stand.js:L217`, `ui/table/stand.js:L286`
   - **What happens:**
     - `p.wearing` (`Tabletop.cpp:123-129`) hashes only `mends` and `worn`, never `broken`. Breaking only the piano lid/leaf, running `tabletop.scars`, and then **undoing** `scars` leaves `p.wearing` unchanged -> `mended == 0` -> the engine never restores the lid or removes shards.
     - `Unit::reset()` (`Tabletop.cpp:878`) does not clear `toss` (`Lain::ASKED`/`FLIES`/`LIES`), `filled`, or `kept[i].album`; an in-flight throw survives `reset()` via `catches()`/`releases()`.
     - `Bodies::breaks()` (`Bodies.cpp:910`) hardcodes `frail = 1` on reloaded broken shards instead of the thing's `WEAR` dial, so saved shards continue breaking even when `WEAR = 0` ("0 is never").
     - Before the engine starts (`!n.length`), `ui/table/stand.js:217` skips `T.asWorn(t)` whenever `t.worn` is empty even if `t.broken` is non-empty, and `stand.js:286` never renders saved loose shards from `t.broken`, so picture and saved state disagree until audio runs.
   - **What should:** Hash `s.broken` per slot into `p.wearing`; clear `toss`, `filled`, and `kept` in `Unit::reset()`; pass the thing's frailty when restoring shards; check `t.worn?.length || t.broken?.length` in `stand.js:217` and draw saved `t.broken` shards pre-audio.

7. **Box3D's solved impulse is discarded for machines and thrown objects, and `BITES` restitution is ignored (+65% impulse error)**
   - `src/stellate88/Bodies.cpp:L303`, `src/stellate88/Bodies.cpp:L638-L650`, `src/stellate88/table/Matter.h:L101`
   - **What happens:** Despite `docs/PHYSICS.md:36` citing Box3D's solved impulse as a decisive requirement, `Bodies::meets` overwrites `s.push` with a hand-written 2-body formula `s.grams * back_` for every machine head (`m.head.on`, lines 639-643) and every thrown object (`m.flung`, lines 644-650), ignoring multi-contact sharing and the target's rotational inertia. Worse, `Bodies::thrown()` (`Bodies.cpp:303`) sets `BITES` and shape restitution (`0.08` brick, `0.12` axe, `0.30` mallet) without setting `m.bounce` (left at `-1`). Line 638 then computes `bounces()` using raw material restitution (`0.85` for axe's `SPRING_STEEL`, `0.35` for brick), inflating `s.push` by up to **+65%** (axe on steel: `1.85 / 1.12 = 1.65×`). Additionally, `Matter.h:101` weights `bounces()` by `1 / E_along` (`of.stiff`) instead of `1 / E_across` (`of.stiff * of.across`), contradicting `both()` two lines above (13× stiffness weight error for spruce).
   - **What should:** Use Box3D's solved impulse `push_` (or aggregate across contact sub-steps cleanly), apply the same `BITES` restitution cap in `meets()` as in `bounce()`, and use `of.stiff * of.across` in `Matter.h:101`.

8. **Energy appears from nothing on fracture, maple piano legs ring as brass, and partial leg damage drops the entire piano**
   - `src/stellate88/Bodies.cpp:L848-L860`, `src/stellate88/Bodies.cpp:L879-L884`
   - **What happens:**
     - When `splits()` detaches a piece, the striking body already rebounded off the unbroken rigid lid/leg in `b3World_Step` with full post-collision kinetic energy; `splits()` never removes momentum/energy from the striker yet launches the detached piece at up to `sqrt(2 * energy / all)` plus spin and injects `sqrt(0.2 * (had - energy) / bits * all)` into `Rings` (for a piano leg: `6.92e5 g·cm/s`, driving `Rings.h` to amplitude **70.7** — 140× over the soft-clip knee).
     - `Bodies.cpp:856` hardcodes `s.of = f.part[0].of` for the crack sound regardless of which parts broke off. For `piano::leg0/1/2`, part 0 is the brass castor, so a snapped maple leg rings as **brass**.
     - `Bodies.cpp:879-884`: if `splits()` breaks off *any* sub-part of a `Form::solids` body, it unconditionally clears `*q_`, deletes all `f->solids`, and calls `hang()`, dropping the whole piano even if `stays != 0`.
   - **What should:** Deduct fracture + shard impulse/energy from the striker (or solve breakage before/with rebound), pick material from the heaviest part in `bit[p]`, calibrate fracture radiation gain, and only remove `f->solids` / call `hang()` when the load-bearing hold is actually lost (`stays == 0` or unsupported).

9. **`Bonds.h` CG solver fails to converge on the piano lid, miscomputes in-plane bending by 22×, and hardcodes the long prop even when shut**
   - `src/stellate88/table/Bonds.h:L43`, `src/stellate88/table/Bonds.h:L131`, `src/stellate88/table/Bonds.h:L153`, `ui/table/things/piano/thing.spl:L39`, `src/stellate88/Bodies.cpp:L817`
   - **What happens:**
     - Running an exact Python port of `Bonds.h` on the 18-part, 43-bond `piano::lid` struck at center outer plank (part 8, 5,850 N) hits the 48-iteration CG cap with huge unconverged residual (`3.13e7`) and breaks a remote bond (`3->4`, `near = 1.22`) and hinge (`0->-1`, `near = 1.04`) while the struck plank's bond (`7->8`) stays below 1 (`0.83`).
     - `Bonds.h:43,153` divides *all* non-torsional bending moment by the *minimum* section modulus `k.bends = x * y * min(x, y) / 6`. For a 44×2 cm lid board, in-plane bending is treated as **22× weaker** than reality.
     - `thing.spl:39` bakes the long-prop hold (`-34, 101, 0, 5900 N`) into `lid_holds` permanently, even when `LID = 0` (shut on the full rim) or `LID = 1` (short prop).
     - `Bodies.cpp:817` estimates part mass from the axis-aligned bounding box (`8 * half.x * half.y * half.z * dense`), making the `r = 5.5 cm` solid brass castor weigh **11.31 kg** in `Bonds` (and **5.92 kg** in Box3D) — heavier than the entire 6.65 kg maple leg.
   - **What should:** Precondition CG (Jacobi/block-diagonal) and allow more iterations when unconverged; separate bending moments along the two in-plane axes (`x*y^2/6` vs `y*x^2/6`); switch lid supports by lid state; compute sphere/cylinder volumes accurately and give the castor realistic hollow/wheel mass.

10. **`Rings.h` acoustics: stale modal shapes on multi-part/fractured bodies, 3.6× high transverse modes on thick blocks, and stereo-pan snaps on the table**
    - `src/stellate88/table/Rings.h:L46-L47`, `src/stellate88/table/Rings.h:L58`, `src/stellate88/table/Rings.h:L66`, `src/stellate88/table/Rings.h:L83`, `src/stellate88/table/Rings.h:L127`
    - **What happens:**
      - `Rings::wakes()` (`Rings.h:66`) only recomputes `shape()` when `d.of` or `d.lies` changes — never when `d.size` or `d.grams` changes. Hitting the thin beech handle then the thick beech head of a mallet, hitting different-sized maplePly lid planks, or re-striking a fractured shard whose mass just halved reuses the stale modal frequencies and gains.
      - Width bending modes (`bend * wide / (w * w)`, lines 46–47) omit the Timoshenko shear factor `thick` used on length modes; for a square-section block like the 13.6×13.6×51 cm piano leg, those modes are **3.6× too high** (11.6 kHz instead of 3.2 kHz). Using full area `l * w` in `v.gain[k]` (`Rings.h:58`) for every high bending mode ignores dipole/quadrupole cancellation, over-emphasizing high modes.
      - `Rings::table()` (`Rings.h:83,127`) writes only `bl[0], br[0]` and scales all 48 ringing table modes by it, causing an audible stereo jump/click on every new strike anywhere on the table.
    - **What should:** Key/invalidate `Voice` on `(size, grams)` as well as `(of, lies)`; apply Timoshenko correction to width modes and modal radiation roll-off for higher modes; pan each table strike (or smooth/per-mode pan) without snapping active modes.

11. **`Toss` slot leak and wall-clock vs audio-clock timeout deleting thrown items**
    - `src/stellate88/Tabletop.cpp:L240`, `src/stellate88/Tabletop.cpp:L270-L271`, `src/stellate88/Tabletop.cpp:L845`, `ui/table/throw.js:L40`, `ui/os/app/tabletop.js:L267`
    - **What happens:**
      - `lands()` (`Tabletop.cpp:271`) transitions `is` to `Lain::LIES` while leaving `q.body >= 0`. `Unit::toss()` (`Tabletop.cpp:845`) requires `o.body < 0` to reuse a slot, and `q.body` is only cleared when `s.thrown` changes (`scatter`) or on a jump (`catches`). Four throws without a `s.thrown` update permanently exhaust `toss[4]` so `tabletopThrow` returns `0` until reset/jump.
      - `ui/table/throw.js:40` polls `tabletopLies` on wall-clock time (`200 × 60 ms = 12 s`), whereas `LONGEST = 8 s` runs on audio time (`q.secs += w.dt`). If audio is suspended/throttled (common on mobile or before audio resume), `throw.js` times out, returns `null`, and `ui/os/app/tabletop.js:267` executes `tabletop.gather` — deleting a re-thrown object from the song while the audio engine still holds its `Toss` slot.
    - **What should:** Track `tabletopLies` against engine playback state or let `Unit::toss()` reclaim the oldest `Lain::LIES` slot (freeing its body on the audio thread via a dedicated state) so throws never permanently jam or lose items on suspended audio.

12. **Division-by-zero `NaN` inertia, `NaN` bodies never culled, and phantom broken piano leaf**
    - `src/stellate88/Bodies.cpp:L358`, `src/stellate88/Bodies.cpp:L596`, `src/stellate88/Bodies.cpp:L766`, `src/stellate88/table/PreparedPiano.h:L56-L61`, `src/stellate88/table/PreparedPiano.h:L160`, `src/stellate88/table/PreparedPiano.h:L186`
    - **What happens:**
      - `without()` (`Bodies.cpp:766`) and `weighs()` (`Bodies.cpp:358`) compute `grams / m.mass` without checking `m.mass > 0`; if all shapes are removed from a body (or zero-volume), `m.inertia` becomes `Inf`/`NaN` (`0 * Inf`).
      - Out-of-bounds culling (`Bodies.cpp:596`: `fabs(p.x) > 1900 || fabs(p.y) > 1900 || p.z < -30`) evaluates `false` for `NaN`, so a poisoned body is never removed.
      - `PreparedPiano::board()` (`PreparedPiano.h:56-61`) checks only `b.boards` (lid, `x in [-86, 137]`), never `b.leaves` (leaf, `x in [-118, -86]`). After all 5 leaf planks are smashed off, `face()` (`PreparedPiano.h:160,186`) still reports an intact `TOPLID` over the leaf area, making machines aim at thin air.
    - **What should:** Guard `m.mass > 1e-6f`; write the bounds check as `!(std::fabs(p.x) <= 1900 && std::fabs(p.y) <= 1900 && p.z >= -30)` (also checking `v`/`spin` finiteness); check `b.leaves` for `x < -86` in `PreparedPiano::board()`.

13. **Clock-seam glitches and minor block-size dependencies**
    - `src/stellate88/table/Bodies.h:L152`, `src/stellate88/Bodies.cpp:L373`, `src/stellate88/Bodies.cpp:L548`, `src/stellate88/Tabletop.cpp:L628`, `src/stellate88/Tabletop.cpp:L649-L650`, `src/stellate88/Tabletop.cpp:L714`, `src/stellate88/table/PreparedPiano.h:L492-L493`
    - **What happens:**
      - On a loop wrap with carrying bodies (`Bodies::seam(gone)`), `w.now` resets to `0` while `now->led` is not reset (making `since` negative in `Bodies.cpp:548`, skipping one tick of `LED` velocity extrapolation) and `Head::last` is not shifted by `-round` (so `Bodies::again()` in `Bodies.cpp:373` fails to deduplicate multi-point blows straddling a loop boundary).
      - Steady-state stepping uses fixed 16-sample sub-steps (`STEP = 16`), so core physics is largely block-size-invariant, **but**: `fly()` (`Tabletop.cpp:714`) runs at block start even when `into > 0` (non-16-aligned block size or post-short-step), spawning throws at `w.now * STEP` instead of `w.now * STEP - left`; `Tabletop.cpp:650` passes `q.when` instead of `std::max(0, q.when - into)` to `boards.rattle`; and `PreparedPiano.h:492-493` uses linear `k = n / (0.09 * rate)` for lid filter smoothing (varies slightly when `STEP` is split across blocks/MIDI events).
    - **What should:** Reset `now->led = 0` and shift `head.last -= round` in `Bodies::seam()`; pass `late = -float(left)` (or queue throws to step boundaries) in `fly()`; use `std::max(0, q.when - into)` on `Tabletop.cpp:650`.

14. **Hand-written physics, fake chatter, and wrong (`Of::BEECH`) materials remain beside Box3D**
    - `src/stellate88/table/Forms.h:L21-L380`, `src/stellate88/table/PreparedPiano.h:L275`, `src/stellate88/table/PreparedPiano.h:L405`, `src/stellate88/table/PianoLife.h:L81-L100`, `src/stellate88/Bodies.cpp:L678-L690`, `docs/PHYSICS.md:L193-L204`
    - **What happens:**
      - Every instrument except `piano` and `airbed` still defaults **all** of its solids to `Of::BEECH` in `Forms.h` — so a bronze gong, brass trombone, aluminium vibraphone, steel snare stand, and cast-iron anvil frame all collide, bounce, and ring in `Rings.h` as beech wood.
      - Piano breakage still bypasses `Bodies::tell` (`PreparedPiano::frail` returns `0`) and uses hand-written `push = q.grams * q.speed * 1.3f` (`PreparedPiano.h:405`, `PianoLife.h:90`), a hand-written leg load-transfer proxy (`0.11f * share`, `secs = 0.02f`, `PianoLife.h:94-100`), random/threshold rules for hammers/dampers/keys (`PianoLife.h:81,85,87`), and fake multi-touch chatter (`PianoBlow.h` `Rough<22>`, `Tabletop.cpp:296` `Rough<16> boards`, `Machine.h` `Rough<10>`).
      - Six subsystems still retain hand-written motion/destruction beside Box3D (`TheDrop.h`, `Airbed.h` suitcase, `Snare.h` stick/coins, `Ball.h` elastic, `Broken.h` cello/guitar, `Rough.h`), and `Bodies.cpp:678-690` manually overrides Box3D's ball bounce position/velocity (without collision checking on the teleported position).
    - **What should:** Assign true `of` materials in every `thing.spl`; feed solved impulses into `Bonds` without hand-written `1.3f` / `0.11f` proxies; retire `Rough.h` / `Broken.h` and migrate the remaining 6 subsystems as planned.

15. **Browser packaging/sync gaps: `hand.wasm` precached by SW, `hand.wasm` ignores broken piano parts, and checked-in `ui/s88engine.wasm` lacks the new C++ API**
    - `tools/targets/web.mjs:L107`, `ui/table/hands.js:L45`, `wasm/hand.cpp:L29-L39`, `wasm/hand.cpp:L80-L85`, `ui/s88engine.wasm`, `ui/table/throw-hand.js:L40`
    - **What happens:**
      - Removing `^lib\/rapier\/` from `tools/targets/web.mjs:107` without adding `^table\/hand\.wasm$` causes the service worker to precache `ui/table/hand.wasm` (177 KB gz) on initial install even for users who never open the Table (contradicting `ui/table/hands.js:3`).
      - `ui/table/hands.js` builds its `hand.wasm` world from static `T.bodies(s)` (ignoring `t.broken` / missing legs) and destroys/recreates the belt body every 120 Hz step (`hands.js:75`, `hand.cpp:81-84`), while `throw-hand.js:40` extrapolates thrown bodies linearly without gravity (unlike `stand.js:287`). Also `hand.cpp:29` leaks a `b3World` if `begin()` is called twice without `end()`.
      - Checked-in `ui/s88engine.wasm` was not rebuilt on this branch (verified: contains old `tabletopThrown`, lacks `tabletopLies`, `tabletopBroken`, `s88_b3World`), so serving `ui/` directly fails throw/scars calls until `sh wasm/build.sh` is run.
    - **What should:** Exclude `^table\/hand\.wasm$` from initial SW precache if lazy-loading is intended; guard `hand.cpp:begin()` against double-create and cache belt geometry when unchanged; rebuild `ui/s88engine.wasm` before merge.

---

### Licence & page-load size

- **Licences:**
  - `third_party/box3d`: **MIT** (Copyright 2026 Erin Catto, `third_party/box3d/LICENSE`).
  - Embedded third-party headers inside `third_party/box3d/src/`: `verstable.h` (**MIT**, Copyright 2023–2025 Jackson L. Allan) and `qsort.h` (**MIT**, Copyright 2013, 2017 Alexey Tourbin). All permissive MIT and compatible with the repo; note their copyright notices live only in source headers, not in `third_party/box3d/LICENSE` or `ui/vendor/README.md`.
  - Removed: `ui/lib/rapier/` (**Apache-2.0**). (`tools/physics-trial/rapier/` is benchmark-only and not shipped.)
- **Sizes measured in repo:**
  - Removed `ui/lib/rapier/rapier.js`: **4,340,292 B raw / 1,652,862 B gzipped (1.65 MB)**.
  - Added `ui/table/hand.wasm`: **431,287 B raw / 176,916 B gzipped (0.18 MB)** (matches `docs/PHYSICS.md:67`, though currently SW-precached per Finding 15).
  - Box3D in `s88engine.wasm`: `docs/PHYSICS.md:16` reports **+382 KB raw / +161 KB gzipped** (cannot verify directly on `ui/s88engine.wasm` because it has not been rebuilt on this branch). Box3D is thus shipped twice (~338 KB gz combined vs 1.65 MB gz for Rapier: ~1.31 MB net saving when the Table is used, +161 KB gz always-loaded in `s88engine.wasm`).

---

### Owner's wishes

1. **"Use a really good physics engine here … Use a smaller one of course."** — **Partly met.** Box3D 0.1.0 is genuinely small (~161–177 KB gz), deterministic, and fast, and cleanly replaces Rapier (1.65 MB gz). However, it is alpha software that already needed a solver patch (`totalNormalImpulse`), still locks OS mutexes on the audio thread, and its snapshot/memory integration (`Arena` + 4 MB `album` + `b3_worlds[128]`) has serious safety and 64 MB-budget holes (Findings 1, 2, 4).
2. **"But don't reinvent physics for destruction and sound. Build physically accurate models and let the engine do the work for sound and destruction."** — **Partly met.** Core rigid motion and contact detection moved to Box3D, and `Rings.h`/`Matter.h` derive modal pitch/contact time from material constants. However, destruction is a custom CG solver (`Bonds.h`, unconverged on the piano lid with 22× bending error) that creates energy on fracture; `Bodies.cpp` discards Box3D's solved impulse for machines and thrown objects and hand-corrects ball bounces; `Rough.h` fake chatter and 6 hand-written physics subsystems remain; and almost every non-piano instrument is still `Of::BEECH` (Findings 7–10, 14).
3. **"Do things make noise as they're smashed? If I hit the piano with a hammer I should hear the smash."** — **Partly met.** Hitting the piano with a hammer/mallet/axe/brick produces audible thuds, string/plate/lid response, and fracture snaps when planks/legs break off, and detached pieces ring as they fall. However, the impact sound on the piano case/lid still routes through `PianoBlow.h` (`Rough<22>` fake chatter), fracture snaps mis-assign brass to maple legs and clip heavily (`70.7` amplitude), marbles hitting the `LED` lid blow up by 4,740× (`grams = 0` bug), and no instrument other than the grand piano breaks into physical pieces (Findings 5, 8, 10, 14).
4. **"Follow the actual physics of the piano."** — **Partly met.** Sympathetic string resonance through air (`PreparedPiano.h:458-470`, reciprocity-calibrated), lid filtering, action geometry, and 3-leg tipping in Box3D are well-motivated. However, the lid always carries a hardcoded long-prop hold even when shut, the brass castor weighs 5.9–11.3 kg, leg/lid/key/hammer breakage mixes `Bonds.h` with hand-written proxy forces (`1.3×`, `0.11×`) and random rolls, and the broken leaf leaves a phantom surface (Findings 8, 9, 12, 14).

---

### What was checked by running/computing vs only read

- **Computed / verified by running Python & git commands (no files modified):**
  - Exact `git diff` inspection across all non-vendored/non-generated files (`origin/next...HEAD`).
  - Exact byte and gzip-9 sizes of `ui/s88engine.wasm` (HEAD and `origin/next`), `ui/table/hand.wasm`, and removed `ui/lib/rapier/rapier.js`; WASM binary section/global parsing (memory pages, code/data sizes, `__stack_pointer` BSS estimate); symbol scan of `ui/s88engine.wasm`.
  - Python port and numerical evaluation of `Matter.h` (`both`, `lasts`), `Rings.h` (`shape`, `left`, modal peaks for brick, marble-on-`LED`-lid bug, leg fracture), part masses for piano legs/keys/hammers, `Bonds.h` CG solver on actual `Forms.h` `piano::leg0` and 18-part `piano::lid`, and quaternion/matrix verification for `stand.js:lies`, `stand.js:body().tip`, `throw.js:turned`, and `PianoLife.h:129`.
- **Only read (not compiled/executed, to obey "Change nothing"):**
  - C++ unit/integration test binaries (`tests/table/bodies.test.mjs`, `piano-blows`, `throw.test.mjs`, `piano-air.test.mjs`, `s88room.cpp`) were not built or run because their scripts write build artifacts into `build/`. Audio-thread crashes, native mutex UB, and real-time audio/visual behavior were established by code trace and math rather than live execution.

**NOT READY**
