---

### 1. Point-by-point check of [ROUND-2.md]

#### What was heard (code & starts; no audio files exist in this folder, so audible verdicts still require ears)

| Finding | Verdict | Evidence / what remains |
|---|---|---|
| Starts begin dry and whole for 4 bars | **PARTLY** | Trombone, clarinet, cello, guitar, marimba, clavinet, and vindictive piano are dry for 4 bars; [looks/snare/start.json:14-15] starts its `ROLL`/`PLACE` gesture at step 52 (3.25 bars). |
| Seven instruments' sound fixes (soft trombone, clarinet reed/slurs, cello sustain/rasp, guitar stroke variation, snare hits/rolls, clavinet dynamics/mute/pickups) | **PARTLY** | Code changes are present in [Blown.h], [Trombone.h], [Clarinet.h], [Cello.h], [Guitar.h], [Snare.h], [Clavinet.h], but makers' notes admit nobody has listened yet, and cello high notes remain ~10 cents flat ([ROUND-2-strings.md:67]). |
| Ruin #1: almost everything has a musical pitch | **MENDED** | Unpitched multi-touch chatter and rattles >= 158 Hz added via [Rough.h], [PianoBlow.h], [Machine.h:118-137], [Tabletop.cpp:614-622]; plate decay cut to 0.07–0.26 s ([PreparedPiano.h:178]). Needs listening. |
| Ruin #2: nothing struck answers | **MENDED** | Paper slips/recovers ([PianoRoll.h:76,86-91], [PianoLife.h:88]); machines sag and lose a tooth ([Machine.h:31-48]). |
| Ruin #3: repeated blows evenly spaced and alike | **PARTLY** | Contact chatter varies, and timing/force vary when `LOOSE > 0`, but at default `LOOSE = 0` ([looks/axe/thing.spl:11], [looks/anvil/thing.spl:11], [looks/boot/thing.spl:12]) spacing is strictly uniform in [Machine.h:75] and there is no impatient close follow-up blow. |
| Ruin #4: pure high tone hangs on | **MENDED** | Undamped top strings (`q.open`) skipped in [PreparedRuin.inl:137] and damped to 0.2× speed in [PreparedRuin.inl:88]. Needs listening. |
| Ruin #5: machine stops dead | **MENDED** | Per-machine coast-down with slowing clicks in [Machine.h:50-60]. |

#### R1. What he will notice first

| # | Finding | Verdict | Where / notes |
|---|---|---|---|
| 1 | Clarinet black pipe without keywork | **MENDED** | 17 keys, 6 rings, thumb/register/trill/pinky mechanisms in [looks/clarinet/look.js:23-37,65-75]. |
| 2 | Small in room; near views lose playing contact | **PARTLY** | Good on cello, guitar, snare, marimba, clavinet. **Not good** on clarinet ([pictures/clarinet-near.jpg], [pictures/clarinet-phone.jpg], [looks/clarinet/page.json:9]): reed is on the back facing away, top 60% is bare pipe/jar rim, and phone toolbar covers the keys. Also [looks/mallets/page.json:102] (`y = 10`, floor disc) and [looks/anvil/page.json:102] (`y = 18`, winch drum) miss the contact, and none of the piano/machine `near` cameras were tested or pictured. |
| 3 | Brick looks like blue eraser; hides phone keyboard; engine calls it wood | **PARTLY** | Code fixed: clay mesh with 3 holes + blue band ([hand/throw-hand.js:18-26,39]), `STONE` hardness and 2300 g ([hand/throw.js:17,20]). **Not verified visually**: the brick does not appear in [pictures/piano-machines-desk.jpg], [piano-machines-near.jpg], or [piano-machines-phone.jpg], despite [ROUND-2-ruin.md:12] saying "Seen". |
| 4 | Mechanisms float, miss, or pass through targets | **PARTLY** | Original slide arm, bow hair gap, guitar pick retreat, snare sticks, axe edge, and boot reach are mended—but **new** geometry/contact faults remain: clavinet bridge/pickup/vibration are mirrored across Z ([looks/clavinet/look.js:56,98]), guitar plucking fingers interpenetrate ([looks/guitar/look.js:27,67,86]), guitar tuning buttons float off the headstock ([looks/guitar/look.js:24,65]), and clavinet tuner wrench stands on top of the keys ([Clavinet.h:241]). |
| 5 | Gears with no visible transmission | **MENDED** | Followers/rods/chains/snails/worm/ropes added across all five machines ([looks/mallets/look.js:15-16,55-56], [looks/axe/look.js:29-35], [looks/tuner/look.js:23-34], [looks/anvil/look.js:36-42], [looks/boot/look.js:30-38]). |
| 6 | Trombone unreadable through tank | **MENDED** | Pale backboard, clear glass, water surface line, brighter brass ([pictures/trombone-desk.jpg], [trombone-near.jpg], [trombone-phone.jpg]). |
| 7 | Blue convention unreliable | **PARTLY** | Mended on the 5 machines, thrown objects, and trombone's absent-mute touch target. Still broken on instruments: cello's bright blue frog `clasp` ([looks/cello/look.js:105], [pictures/cello-near.jpg]) has **no grip** in `grips()` ([looks/cello/look.js:110-116]); whole objects are still painted solid blue: all 4 fitted trombone mutes ([looks/trombone/look.js:81]), cello pegs/mute/pencil ([looks/cello/look.js:88,93,96]), guitar capo/screws/cloth ([looks/guitar/look.js:97-99]), snare coins/cloth/jug ([looks/snare/look.js:76-78]), marimba clay/cloth/jug ([looks/marimba/look.js:70-74]), and piano pedals/preparations ([looks/piano/look.js:187-191,234]). |

#### R2. The seven instruments

- **Clarinet**
  - Eight pads instead of keywork: **MENDED** ([looks/clarinet/look.js:23-37,65-75]).
  - Pads face wrong way / disconnected rods: **MENDED** (`out()` rotates pad normal along `(+sin a, 0, +cos a)` with curved `arm()` to each rod/rocker, [looks/clarinet/look.js:61,68,72]).
  - Mouthpiece cannot be blown: **PARTLY** — beak, flat lay, window, tapered reed, and ligature exist in code ([looks/clarinet/look.js:76-79,132]), but face `-Z` away from the camera, so they cannot be seen in any picture ([pictures/clarinet-near.jpg], [clarinet-phone.jpg]).
  - Fingering and water disagree: **MENDED** (unified `GRIP`/`HIGH`/`HOLE` table with register key, [Clarinet.h:26-44]).
- **Trombone**
  - Slide arm misses grip by 6 cm: **MENDED** (both `grip` and `arm` at `y = 58` with clamp and screw, [looks/trombone/look.js:47,76-77]).
  - Hammer catches flare with edge: **MENDED** (tangent at 43° matching local `atan(dw/dx) = 43.4°`, face center lands at `x = 13.37` vs flare `13.36` at `y = 117.49`, [looks/trombone/look.js:8,28,92]).
  - Hammer keeps striking without bell: **MENDED** ([Trombone.h:166], [looks/trombone/look.js:26]).
  - Tank & clarinet jar are solid boxes: **MENDED** (thin walls + floor, open top: [looks/trombone/thing.spl:19-23], [looks/clarinet/thing.spl:17-37]).
- **Cello**
  - Unfinished up close (corners, bridge, f-holes, equal strings): **PARTLY** — f-holes are recessed and strings are graduated to the pegs ([looks/cello/look.js:8,44-49,87]), but the bridge is squat (~7.2 cm tall, no side kidneys, [looks/cello/look.js:53,62]) and C-bout corners stick out as flat triangular fins ([pictures/cello-near.jpg]).
  - Bow hair misses string: **MENDED** in contact math ([looks/cello/look.js:29-31]), though the bow itself is rotated 90° sideways (see Section 2).
  - Elbow changes rod lengths: **MENDED** (perpendicular projection, fixed `ROD = 38`, [looks/cello/look.js:36]).
  - Saw visible vs audible teeth disagree: **MENDED** (`PITCH = 2` in both [Cello.h:30,224-228] and [looks/cello/look.js:8,71]; minor stale text `"Three teeth"` left in [looks/cello/page.json:24]).
- **Guitar**
  - Heavy strings / paddle head: **PARTLY** — gauges (`THICK`), slotted head, rollers, and tie block are added ([looks/guitar/look.js:10,54-63]), but the 6 tuning buttons stick out sideways floating 1.2 cm from the side plates ([looks/guitar/look.js:24,65], [pictures/guitar-desk.jpg]).
  - Fretting machine runs off rails: **MENDED** (`runs` down to `42.6` vs 19th-fret carriage `45.24`, [looks/guitar/look.js:69]).
  - Plucking fingers withdraw as they cross: **PARTLY** — nose now stays behind string through `SLIP` and displaces it ([looks/guitar/look.js:85-93]), but `2 * REST + 0.80 = 1.68 cm > 1.10 cm` string spacing causes adjacent fingers to interpenetrate ([pictures/guitar-near.jpg]).
  - Sound hole is a black cover: **MENDED** (cut opening + dark back/brace/label, [looks/guitar/look.js:35,51]).
  - Screw affects every string at full mass: **MENDED** (half mass on `gap` and `gap + 1`, [Guitar.h:106]).
- **Snare**
  - Missing lower skin / bare wire strips / misaligned throw-off: **MENDED** in code (lower head, 20 coiled strands, end plates, straps, aligned throw-off and butt plate, [looks/snare/look.js:39-44,65-68]), though none of the 3 pictures show the underside.
  - Sticks stop above head: **MENDED** (`touching()` solves tip lowest point against `y = HIGH`, [looks/snare/look.js:11-13,70-71]).
  - Side-stick has no side-stick action: **MENDED** (`laid()` rests tip on skin and shaft on hoop, [looks/snare/look.js:16-17,70-71]).
- **Marimba**
  - Bars float: **MENDED** (2 nodal cords, pins, 4 scooped underside profiles `bar0..bar3`, [looks/marimba/look.js:27-35]).
  - Resonators displaced from bar centers: **MENDED** ([looks/marimba/look.js:24]).
  - Mallet sounds before arriving / chord reuses hand: **MENDED** (4-hand allocator in [Marimba.h:91-112]; snaps to contact on hit frame and interpolates recovery, [looks/marimba/look.js:55,66]).
  - Removed bars struck at old height: **MENDED** (descends to `railY(bar) + 0.3`, touching rail top, [looks/marimba/look.js:53,66]).
- **Clavinet**
  - Engine uses equal semitone strips: **MENDED** (`middle()`/`keyAt()` matches drawn white/black geometry, [Clavinet.h:30-46]).
  - Tangent doesn't clamp thin strings to anvil: **MENDED** (`hangs(k)` sets final dip gap to exact `2 * thick(k)`, [looks/clavinet/look.js:21,79,95]).
  - Tuning wrench tunes over case: **MENDED** (requires pin proximity in [Clavinet.h:216-222]).

#### R3. The five piano machines and the roll

| Item | Verdict | Where / notes |
|---|---|---|
| Shared fault: engine discards hit height / lid / lean | **PARTLY** | `World::meet` ([World.h:250-291]) and `PreparedPiano::face` ([PreparedPiano.h:111-166]) return surface/normal/lid/lean—**but** (1) `PreparedPiano::face` misclassifies any throw with `go.z >= -0.7` as `CASE` ([PreparedPiano.h:122,147-163]), breaking default throws onto strings; and (2) `World::blow` leaves `b.at.z = 1` for downward blows ([World.h:304]) while [Snare.h:258,265], [Marimba.h:168], and [Clavinet.h:215] still read `q.at` instead of `q.met.at`. |
| Mallets | **MENDED** | Per-arm height (`LOWER` in `told[11]`), scaled heads, pin-to-arm followers ([Mallets.h:59-64,69,98-100], [looks/mallets/look.js:6,46-56]). |
| Axe | **MENDED** | Closed 11 cm wedge (`shut`), exact surface landing (`+0.02 cm`), carriage arrives before drop ([Axe.h:12,31], [looks/axe/look.js:11-14,37], [pictures/piano-machines-near.jpg]). |
| Tuner | **PARTLY** | Visits real staggered piano pins, turns by signed amount, plucks with feather ([Tuner.h:18-40,56,73], [looks/tuner/look.js:27-34]). Still uses `row.at[0].z` for every pin ([Tuner.h:58]), and on clavinet stands on the keys instead of the pins underneath ([Clavinet.h:241]). |
| Anvil | **MENDED** | Full rope path over both pulleys, jib height clears anvil (`TOP = max(JIB, roof + high + big + 2.6)`), fall speed from actual height wound ([Anvil.h:36], [looks/anvil/look.js:27,40-41]). |
| Boot | **PARTLY** | Full size (`SIZE = 2.3`), stops at target, extra 12.5 cm extension removed ([Boot.h:16-26,59-61], [looks/boot/look.js:6,32]). Still has a small 16–18.2 cm dead band ([looks/boot/thing.spl:35] vs `FROM = 18.2`), and tests collisions at constant `high(reach)` instead of along the toe's arc ([Boot.h:19]). |
| Paper roll | **MENDED** | 28.6 cm width, 0.2822 cm spacing, scaled tear gesture, radius-dependent spool rotation ([hand/piano-life.js:18-19,86-88], [hand/piano-roll.js:7,36]). |
| Anvil cannot break a grand's leg | **MENDED** | Heavy downward blows (`joules > 25`) pass load to nearest intact leg ([PianoLife.h:87]). |

#### R4. Engine faults & audio-thread bounds

| # | Finding | Verdict | Where / notes |
|---|---|---|---|
| 1 | Saved destruction changes piano | **MENDED** | Exact broken-string mask (`WHICH + gone`) and per-string `TUNE_1..3` persisted ([PianoWear.h:46-48,71-80]). |
| 2 | Heavy wear disappears (400 vs 620) | **MENDED** | `MOST_WORN = 800` ([Thing.h:27]), worst case is `4 + 88*8 = 708`, legs/crack serialized first ([PianoWear.h:68-69]). |
| 3 | Breaking-string whistle cancels itself | **MENDED** | `snap()` publishes `worn()` immediately ([PianoWear.h:123]) and `Strings::turns()` skips flying whips via `ruin.flies()` ([PreparedStrings.cpp:150]). |
| 4 | Trombone bubbles without breath / choked without bell | **MENDED** | `push()` scales with `b.he.air` ([Trombone.h:106,120]); `!deep` drains and returns early, `done()` sets `wet = 0` ([Trombone.h:125,201]). |
| 5 | Wind state diverges on jump | **PARTLY** | `Mouth` moved into saved `Body` ([Blown.h:22,122]), **but** `!w.silent` in [Blown.h:49] traps `held = 1` from a `kept` snapshot across silent catch-up (see Section 3). |
| 6 | Snare 7th preparation missed | **MENDED** | `SEEN = 6 + 3 * MOST_LAID` ([Snare.h:42,78-88]). |
| 7 | Airborne coins weigh down snare / stale coefficients | **MENDED** | Tracked by `(key, at)` in `counted()`, excluded via `air >> i & 1`, refreshed via `turned & 1` bump + `struck::control` ([Snare.h:61-99,246]). |
| 8 | Marimba tube control updates one bar | **MENDED** | `bars.open(float)` updates every active slot ([Marimba.h:158], [Played.h:127]). |
| 9 | Fast playing clicks on marimba/clavinet voice steal | **MENDED** | 256-sample cosine fade `Tails` added ([Played.h:18-33,76-78,94], [Clavinet.h:106-109]); minor edge case if stolen voice still has `wait > 0`. |
| 10 | Overlapping impacts dump linear estimate | **MENDED** | 4 simultaneous raised-cosine envelopes in [Press.h:12-36]. |
| 11 | Strikes ignore sample offset `q.when` | **MENDED** | Queued at `when` in [Snare.h:120-128,287], [Marimba.h:89,173], [Clavinet.h:99,265], [PreparedPiano.h:301-305,392]. |
| 12 | Silent vs audible runs consume different RNG | **PARTLY** | Mended in Snare, Marimba, Clavinet; still present in [Cello.h:205] and [Guitar.h:170] (`knocked()` skips `hit()` and `++b.blows` when `w.silent`). |
| 13 | Manual trombone slide misses marble rattle | **MENDED** | `from = b.slide` captured before update ([Trombone.h:216-218]). |
| 14 | Separate piano throws interfere; `pressed` survives `reset()` | **MENDED** | Per-object `came[]` wait timers and `pressed` cleared in `reset()` ([PianoLife.h:26,122-135]). |
| 15 | Thrown axe cuts with back/handle; abs speed | **MENDED** | 3 colliders + signed closing speed + single edge-width calculation ([hand/throw.js:24,70,77-79]). |
| Roll OOB write | **MENDED** | `Paper::pipe()` checked before indexing ([PianoRoll.h:21,35,45-46,77]), parser clamps 0–127 ([Tabletop.cpp:99]). |
| Roll pathological scan | **PARTLY** | Steady-state is incremental, **but** any `Spec` edit bumps `r.cut` and forces a 4,096-hole rescan on the audio thread ([Tabletop.cpp:49,104,259], [PianoRoll.h:29-41]); loop wrap also walks all holes backwards. |
| Mallet `Pins.h` O(48²) scan | **NOT** | Still scans `for (int k = 1; k < many; ++k)` inside `for (int i = 0; i < many; ++i)` ([Pins.h:57-66]). |
| Under 25% of one core | **PARTLY** | Makers' notes report vindictive piano reaches 33% after the leg breaks and the waltz exceeds it ([ROUND-2-ruin.md:67-68]). |

#### R5. Under a finger & R6. Chains

| Finding | Verdict | Where / notes |
|---|---|---|
| R5.1 Only 6 of 37 marimba bars playable | **MENDED** | All 37 bars hit-tested ([looks/marimba/look.js:85-96]). |
| R5.2 Crowded guitar/cello pegs | **MENDED** | Magnifies on touch and selects/drags in one gesture ([hand/grip-hand.js:23-34,47,56]). |
| R5.3 Clavinet asks piano for close-up / omits x, z | **MENDED** | `its(slot)` uses instrument's own `spot()`/`close()` ([hand/piano-hand.js:28-35]), clavinet returns `x, z` ([looks/clavinet/look.js:31-35,110-112]). |
| R5.4 Guitar strings not individually pluckable | **MENDED** | `wires()` + ray/cross-strum + `Guitar::hand()` ([looks/guitar/look.js:124], [hand/grip-hand.js:36-46,53-56], [Guitar.h:156]). |
| R5.5 Cancelled paper drag / competing fingers | **MENDED** | Single owner per roll ([hand/piano-hand.js:63]), `drop()` always calls `paper.free()` ([hand/piano-hand.js:48,114], [hand/piano-roll.js:17]). |
| R6.1 Drowning trombone chain | **MENDED** | [Trombone.h:109-158], [looks/trombone/look.js:94-99], [looks/trombone/start.json]. |
| R6.2 Vindictive piano chain | **MENDED** | [PianoLife.h:33-38], [looks/boot/start.json], visible latches in machine looks. |
| R6.3 Disintegrating marimba chain | **MENDED** | [Marimba.h:113-141], [looks/marimba/look.js:15-18,60], [pictures/marimba-apart.jpg]. |

---

### 2. What an instrument owner will still see wrong in the new pictures (ordered by how soon he notices)

1. **Clavinet bridge, upper pickup, and vibrating strings are mirrored the wrong way** ([pictures/clavinet-desk.jpg], [pictures/clavinet-near.jpg], [looks/clavinet/look.js:56,98]): `K.turn` rotates `+X` toward `+Z`, so `-Math.atan2(...)` mirrors the maple bridge and black pickup straight out into the back-right corner, forming an X across the treble strings while the bass/mid string ends float in air. Vibrating string bellies (`turn: -slant(k)`) also skew toward the bass instead of along the strings. Also on [clavinet-near.jpg] and [clavinet-phone.jpg], the floating `Mute` slider sits directly on top of the leftmost bottom toolbar button.
2. **Guitar plucking fingers fuse into four lumpy blobs, tuning buttons float off the headstock, and fretting rails dangle in air** ([pictures/guitar-near.jpg], [pictures/guitar-phone.jpg], [pictures/guitar-desk.jpg]): `REST = 0.44 cm` plus `0.80 cm` tube diameter (`1.68 cm`) exceeds the `1.10 cm` string spacing ([looks/guitar/look.js:27,67]), so adjacent red fingers deeply interpenetrate. Classical tuning buttons point sideways at `x = ±5.1 cm` with 1.2 cm of air to the side plates instead of pointing backward behind the slotted head ([looks/guitar/look.js:24,65]). The two grey fretting rails stop abruptly in mid-air over the spruce upper bout above the rosette ([looks/guitar/look.js:69]).
3. **Cello bow is rotated 90° sideways, bridge is squat and under-carved, and the blue frog clasp is fake** ([pictures/cello-near.jpg], [pictures/cello-phone.jpg], [pictures/cello-desk.jpg]): the bow stick sits directly in front of the hair (`+Z`) instead of above it (`+Y`), so white hair peeks above the stick and a plain black frog sticks out toward the player ([looks/cello/look.js:68]). The bridge is ~7.2 cm tall (wider than tall instead of ~11 cm tall) with one circular hole and no side kidneys ([looks/cello/look.js:53,62]); the bright blue frog `clasp` next to the blue guide is not interactive ([looks/cello/look.js:105,110]); C-bout corners flare out as flat triangular fins with no purfling; all four pegs and the whole practice mute are solid blue.
4. **Clarinet reed is invisible and the `near`/phone views frame bare pipe while hiding the keywork** ([pictures/clarinet-near.jpg], [pictures/clarinet-phone.jpg]): the cane reed, flat lay, and ligature screws sit on `-Z` facing away from the camera ([looks/clarinet/look.js:5,132]), so the mouthpiece still reads as a black wedge plugged into a red funnel. `near` is centred at `y = 52` ([looks/clarinet/page.json:9]), filling the top 60% with bare upper pipe, glass rim, and wire cage while burying the keys behind the phone toolbar and cutting off the lower joint (which is ~5 cm too short at 20.5 cm, [looks/clarinet/look.js:11]) and bell.
5. **Marimba mallet rail cuts straight across the natural bars, bars look bright orange pine, and blue grips disappear in `near`/`phone`** ([pictures/marimba-near.jpg], [pictures/marimba-phone.jpg]): the silver carriage rail at `[106, 30]` ([looks/marimba/look.js:6]) sits right over the player's natural row; the bar colour reads bright peach-orange rather than rosewood; neither blue grip is visible in the close playing views.
6. **Trombone bell wears a chunky blue rubber ring and tank water reads like painted cyan backing** ([pictures/trombone-near.jpg], [pictures/trombone-phone.jpg], [pictures/trombone-desk.jpg]): the blue mute `socket` wraps the whole bell rim like a bumper ([looks/trombone/look.js:55,81]), fitted mutes are solid blue, and with `WATER = 0` (`-10 cm` below bell) the entire lower slide still stands submerged in the cyan backdrop.
7. **Snare underside and wires are never shown, and stick stands look like a forest of mic stands** ([pictures/snare-desk.jpg], [pictures/snare-near.jpg], [pictures/snare-phone.jpg]): all three shots look from above, so the bottom head and 20-strand wires are invisible; on phone the throw-off lever is half-clipped and `Way out` overlaps the axe toolbar button.
8. **Piano machines lack close-ups for Mallets, Tuner, Anvil, Boot, and the clay Brick** ([pictures/piano-machines-desk.jpg], [piano-machines-near.jpg], [piano-machines-phone.jpg]): `near` shows only the axe; the brick is absent; the boot is buried behind the bottom-left phone buttons; piano pedals are solid blue instead of brass ([looks/piano/look.js:234]).

---

### 3. New faults in the engine (traced, ordered by how soon the owner will notice)

1. **Default tapped throws (axe, mallet, ball) at the piano strings are misclassified as `CASE` and never touch or cut a string** — *sure*:
   - [hand/throw.js:97-103] launches non-key piano throws from `72 cm` aside and `42 cm` above with `secs = 0.2`, arriving at `vh ≈ 359 cm/s`, `vz ≈ -308 cm/s` (`way.z ≈ -0.65`).
   - [Tabletop.cpp:207] calls `w.blow(q.blow, q.slot)` (`slot >= 0`), which invokes [World.h:301] `meet(b.at - b.way * 6, b.way, 12, slot)`.
   - [PreparedPiano.h:122] enters the top-down lid/strings/keys branch only if `go.z < -0.7f`. `-0.65` fails that check, falls into the horizontal wall loop ([PreparedPiano.h:147-163]), finds `61.8 <= q.z <= 101 && inside(q.x, q.y)` at `d = 0`, and returns `m.part = CASE`. [PreparedPiano.h:317,323] trusts `q.met.part`, so any throw arriving flatter than 44.4° onto the open strings, keys, or lid becomes a case knock.
2. **Only one instrument per Table can report `more()` state to the UI** — *sure*:
   - [Tabletop.cpp:780-781] stops at the first slot with `more() > 0` (`&& r.whose < 0`). Round 2 added `more()` to [Marimba.h:204] (loose/falling bars) and [Snare.h:313] (lugs/cuts) alongside [PreparedPiano.h:444] and [Clavinet.h:287]. Put any two of those four on the same Table and the second instrument's keys/bars/cuts freeze visually.
3. **Any UI edit during piano-roll playback rescans up to 4,096 holes on the audio thread AND corrupts velocities of notes starting on that step** — *sure*:
   - Every `read()` increments `s.serial` and assigns `p.roll.cut = s.serial` ([Tabletop.cpp:49,104,259]).
   - [PianoRoll.h:29-41] sees `cut != r.cut`, rescans all `many` holes, and resets `past = 0`. Then `const int fresh = paper.to(at)` ([PianoRoll.h:103]) returns `fresh = 0`, so `paper.how(k, 0)` ([PianoRoll.h:50]) walks `before[]` all the way to hole `0`, replacing a newly-triggered soft note's velocity with the loudest velocity that key ever had earlier in the roll.
4. **Jumping into a held bowed cello note leaves the cello silent while the bow visibly plays** — *sure*:
   - [Cello.h:99] returns early during `w.silent`, leaving `voice[b.string].on == false`. When audio resumes, [Cello.h:176-183] skips slots with `!v.on` and never starts the voice (unlike [Blown.h:122]).
5. **Jumping from a checkpoint with a held wind note traps `Mouth::held == 1` across silent catch-up, draining the tank and kicking the trombone valve** — *sure*:
   - [Tabletop.cpp:336-345] restores a `kept` body and steps with `w.silent = true`. [Blown.h:49] skips releasing `held` when `w.silent` is true, so [Trombone.h:120-150] and [Clarinet.h:80-90] blow continuously through all silent bars, emptying `b.in`, bursting bubbles, and firing `b.kick = 1`.
6. **Clicks on rapid re-pluck / re-tongue / mid-step steal** — *sure*:
   - **Cello pizzicato**: [Cello.h:132] `memset`s a ringing plucked string's `st`/`buf` directly to zero without `guitar::inherit` or a fade tail.
   - **Trombone & Clarinet**: [Blown.h:111-118,136] has only 2 voices decaying over ~420 ms (`1 - 22/sr`); a third fresh/tongued note within that window wraps `now ^= 1` onto a still-ringing voice and `memset`s it to zero.
   - **Marimba & Clavinet `Tails` on `wait > 0`**: stealing a slot scheduled later in the same step (`wait > 0`) in [Played.h:76-78,94] or [Clavinet.h:106-109] renders 256 samples immediately at `at = 0`, producing an early ghost transient.
7. **Downward machine blows on Snare, Marimba, and Clavinet ignore true hit height (`q.met.at`)** — *sure*:
   - [World.h:304] leaves `b.at.z = 1` for downward blows; [Snare.h:258,265], [Marimba.h:168], and [Clavinet.h:215] still read `q.at` instead of `q.met.at`, so downward hits on a low stand/leg still trigger skin, bar, or key strikes.
8. **Simultaneously falling marimba bars retune each other's ringing tubes** — *sure*:
   - [Marimba.h:133] shares single `air` and `brass` `Rung` banks across all 37 bars; a second falling bar hitting a tube calls `air.tuned(...)`, jumping the pitch of the first bar's still-ringing tube.
9. **`c.clock` is 16× too slow in Cello and Guitar** — *unit bug sure; audible effect uncertain* (`Bowed.cpp` and `Guitar.cpp` are not in this folder):
   - `w.now` counts 16-sample steps ([Tabletop.cpp:414]), so [Cello.h:84] and [Guitar.h:47] pass `double(w.now) / sr` (1/16 s per real second) instead of `double(w.now) * double(w.dt)` (used in [Cello.h:122] and [Blown.h:97]).
10. **Boundedness note**: no unbounded audio-thread loops were found in the supplied files (`Rough::play`, `Press`, `Paper`, `Pins` all have finite caps), though `Paper::take` (4,096 holes on any `Spec` edit), `Paper::to` (4,096 holes on loop wrap), `Pins::pass` (48²), and `Played::block` (synchronous 256-sample tail renders) can spike a single 16-sample step. External model implementations (`Brass.cpp`, `Reed.cpp`, `Bowed.cpp`, `Guitar.cpp`, `Struck.cpp`, `StruckKeys.cpp`, `Wood.h`, `ModeBank.h`) are absent from this folder, so I cannot certify real-time bounds inside them.

---

### 4. Verdict on the twelve

- **Trombone** — **NOT READY**: fix the trapped held note during silent jumps ([Blown.h:49]) and replace the chunky blue bell-rim bumper / solid-blue mutes with real material + small blue grips.
- **Clarinet** — **NOT READY**: re-aim the `near`/phone view (and/or turn the clarinet) so the cane reed, flat lay, and full Boehm keywork are actually visible instead of hidden on the back and behind the phone toolbar.
- **Cello** — **NOT READY**: rotate the bow 90° so the stick sits above the hair, sculpt a full-height bridge with kidneys, and remove the non-interactive blue frog clasp (and restart held bowed notes after a jump in [Cello.h:176]).
- **Guitar** — **NOT READY**: slim/space the six red plucking fingers so they stop fusing into four blobs and mount the six classical tuning buttons properly behind the slotted headstock.
- **Snare** — **NOT READY**: fix `Tabletop.cpp:781` so its `more()` cuts/lugs work beside other instruments, read `q.met.at` in [Snare.h:265], and give a camera angle that shows the bottom head and 20-strand wires.
- **Marimba** — **NOT READY**: move the thick silver mallet rail off the player's natural bars (darken the peach wood toward rosewood) and fix [Tabletop.cpp:781] so falling bars still animate on a multi-instrument table.
- **Clavinet** — **NOT READY**: fix the mirrored `-Math.atan2` / `-slant(k)` sign in [looks/clavinet/look.js:56,98] so the bridge, pickup, and vibrating strings align with the harp, and move the `Mute` slider off the left toolbar button.
- **Mallets** — **NOT READY**: point [looks/mallets/page.json:102] `near` at the mallet heads rather than the floor disc (`y = 10`) and verify the follower linkage and scaled heads in a close-up picture.
- **Axe** — **READY**: the clockwork machine is visually verified and mechanically sound; the one thing that would do most for it is a listening pass (and fixing [PreparedPiano.h:122] so the *thrown* axe can actually cut piano strings).
- **Tuner** — **NOT READY**: verify socket seating on staggered piano pins in a close-up picture, use each pin's own height ([Tuner.h:58]), and stop [Clavinet.h:241] from putting the wrench on top of the keys.
- **Anvil** — **NOT READY**: point [looks/anvil/page.json:102] `near` at the anvil/jib contact instead of the floor winch (`y = 18`) and verify the rope, pulleys, and clearance in a close-up picture.
- **Boot** — **NOT READY**: verify the full-size boot and sole contact in an unobstructed close-up (it is behind the phone toolbar in [pictures/piano-machines-phone.jpg]) and test impact along the toe's arc instead of constant `high(reach)` ([Boot.h:19]).
