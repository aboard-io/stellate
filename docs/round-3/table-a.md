# The Table — second reading

**I would hold the demonstration.** The instruments are substantially better. The snare and clavinet are the closest. The largest remaining problem is that the thing the musician sees being struck, the thing the engine strikes, and the thing that suffers damage are still sometimes three different things.

I inspected the supplied pictures, including the phone views, and traced the supplied engine, drawing and hand code. I changed nothing. There are no listening takes in this folder, and some underlying sound models and shared drawing routines are absent. I have distinguished confirmed faults from risks that need a running or listening test.

For brevity, `Snare.h` means `engine/table/Snare.h`, `snare:37` means `looks/snare/look.js:37`, and the picture names are relative to `pictures/`.

## 1. What the owner will notice first — R1

| # | Verdict | Finding |
|---|---|---|
| 1 | **PARTLY** | The clarinet now has recognisable keywork. Its most characteristic half is still practically invisible in the close view. Several keys never move. `clarinet-near.jpg`, `clarinet-phone.jpg`, `clarinet:21–44`. |
| 2 | **PARTLY** | Cello, guitar and snare now come in very well. The clarinet loses the lower joint, the marimba loses nearly all four playing heads on the phone, and the grand's machines are difficult to identify individually. `clarinet-phone.jpg`, `marimba-phone.jpg`, `piano-machines-phone.jpg`. |
| 3 | **PARTLY** | The brick has holes, clay colour, a blue band, 2.3 kg and hard impact. Its surface is still rendered as felt. None of the new phone pictures demonstrates a brick lying across the keyboard. `hand/throw-hand.js:18–41`, `hand/throw.js:20–23`. |
| 4 | **PARTLY** | The original slide-arm and ordinary bow gaps are addressed. The high cello positions, guitar release, external marimba blows and several piano machines still disagree with their targets. Detailed below. |
| 5 | **PARTLY** | There are now actual followers, rods, chains and latches. The mallet linkage is visible in the code. The common cam implementation is absent from this folder, and several outputs still follow independent calculated positions. `mallets:47–56`, `axe:32–38`, `boot:29–40`, `tuner:26–35`. |
| 6 | **MENDED** | The trombone reads much more clearly through the tank. The pale backing, visible surface and brass outline work. The phone still sacrifices part of the wheel. |
| 7 | **PARTLY** | The boot, anvil and mallet materials are much improved. An absent mute has a socket. But a detached slide retains its blue grip without a slide target, and the cello's invisible saw guide retains a drag target. `trombone:87–99,136–140`, `cello:110–116`. |

**Keep the grand's recovered proportions.** I found no reason to reopen the 88-key layout, 243-string schedule, soundboard or three pedals. Three is correct for this grand. `looks/piano/look.js:11–43,215–250`, `engine/Piano.h:133`.

The new piano pictures do a poor job of showing those achievements. All three look predominantly down into the instrument from the other end.

## 2. The instruments — R2

### Clarinet

This remains the most conspicuous reconstruction problem. In the phone picture the eye gets a red mouth, a long expanse of black barrel, a few silver fittings and a forest of machinery disappearing under the toolbar. A clarinettist wants to see the two connected banks of keys.

| Original finding | Verdict | Evidence |
|---|---|---|
| Missing Boehm keywork and openings | **PARTLY** | Six rings and much more mechanism are present. The sliver, fork and three side keys have `down: 0`. The holes are dark surface geometry. `clarinet:17–37,103,123–128`. |
| Pads facing wrongly, disconnected rods | **PARTLY** | Radial placement and rocking levers are much better. Multi-purpose fingers still move using their home angle. The thumb chooses the register touch instead of also covering its hole. `clarinet:42,46–82,149–152`. |
| Mouthpiece and reed | **PARTLY** | Better beak and reed. The window is a black applied shape. The front view hides almost everything that would demonstrate the reed working. `clarinet:83–89,133`, `clarinet-phone.jpg`. |
| Fingering and water | **PARTLY** | MIDI 51 is improved. The outlet remains a separate pitch lookup. MIDI 83 exposes L1 roughly 40.8 cm above the bell, yet selects an outlet at 23.6 cm. On a rest the fingers rise and the outlet stays where it was. `Clarinet.h:31–46,82–107`, `clarinet:17`. |

The water discrepancy is audible in principle. It determines which notes drown.

### Cello

The outline now has corners, but they look like sharp fins. The lower pair is almost level with the bridge. The bridge resembles a small pale buckle and the f-holes resemble long slits with round ends. The broad, uniform orange face makes those shapes particularly apparent. See `cello-near.jpg` and `cello-phone.jpg`.

| Original finding | Verdict | Evidence |
|---|---|---|
| Unfinished body, bridge, f-holes and strings | **PARTLY** | Genuine openings, bridge feet, graduated strings and peg runs now exist. Refine the corners, bridge outline and f-hole wings. `cello:6–21,43–65,85–90`. |
| Bow hair misses string | **PARTLY** | Ordinary centre contact is solved. At MIDI 84 the remaining A string is about 14.5 cm long. Maximum bow placement is 19.3 cm from the bridge. The contact calculation extrapolates beyond the stop. `Cello.h:98–104`, `cello:26–31`. |
| Elbow changes rod lengths | **MENDED** | Perpendicular construction in `cello:36`. |
| Saw teeth disagree with sound | **MENDED** | Both use two teeth per centimetre and bow displacement. `cello:8,70`, `Cello.h:189–195,229–233`. |

A new contact fault is worth fixing with the bow. The active stopping finger is drawn **1.9 cm below the point where the string bends**. Its tip radius cannot cover that error. `cello:71,83–93`.

### Guitar

The body is convincing. The six strings, slotted head, roller arrangement and bridge treatment are much better. The red plucking mechanism appears to have only four fingers in the photograph. Six are constructed, but neighbouring fingers visually merge. The fretting carriages can also occupy nearly the same length of rail.

| Original finding | Verdict | Evidence |
|---|---|---|
| Heavy strings and incorrect head | **MENDED** | `guitar:10,36–64,92–95`. |
| Fretting rails too short | **MENDED** | `guitar:60–66,98–99`. |
| Picks withdraw instead of plucking | **PARTLY** | They now displace the string. The engine sounds first, then the pictured finger begins a pull lasting about 46 ms before release. At high frets the chosen plucking place can be beyond the free string altogether. `guitar:22,29,81–96`, `Guitar.h:81–100`. |
| Covered sound hole | **MENDED** | `guitar:36–53`. |
| Screw weighs on all six strings | **MENDED** | Adjacent pair only, half mass each. `Guitar.h:26,114–118`. |

**New preparation fault.** Remove the first screw and the surviving screws change which strings they load. Both drawing and sound assign gaps by the surviving list order. `guitar:78,89,119`, `Guitar.h:114–118`.

### Snare

The shell, two hoops, eight lugs, proportions and ordinary stick pose look right. The close-up is one of the strongest pictures.

| Original finding | Verdict | Evidence |
|---|---|---|
| Missing lower head and incomplete snares | **PARTLY** | Lower skin, twenty strands, plates and straps exist. Each strand is a ribbed solid of revolution, giving a corrugated-rod appearance instead of a wound wire. `snare:35–38,55,62–65`. |
| Stick stops above head | **MENDED** | The contact calculation includes the actual tip profile. `snare:9–14,68–73`. |
| No side-stick action | **PARTLY** | A proper laid stick now exists. During a roll the engine alternates hands even for the side-stick note, while only the left stick can assume the laid pose. `Snare.h:163–189,216–225`, `snare:50,70–73`. |

There is a second, smaller hand problem. The direct skin target is a single preset hit at a fixed radial position. The musician cannot yet simply tap any point on that large, inviting white head and hear that location. `snare:89–92`, `Snare.h:273`.

### Marimba

The count is right. The two rows, gaps, cords and tubes make a much better instrument. The boards look exceptionally uniform and bright in the close shot, but the striking machine is the larger problem.

| Original finding | Verdict | Evidence |
|---|---|---|
| Floating rectangular bars | **MENDED** | Suspension pins, cords and different underside arches are present. `marimba:24–40`. |
| Resonators off centre | **MENDED** | `marimba:7–12,24–40`. |
| Sound before arrival and reused hands | **MENDED** | Internal hands are reserved and snap to the chosen bar at the hit. `Marimba.h:101–123,161–178`, `marimba:53–57`. |
| Missing bars still struck at old height | **PARTLY** | Internal heads descend to the rail. The external steel machine still finds the intact rectangular top. `looks/marimba/thing.spl:15`, `Marimba.h:190–207`, `marimba:54–68`. |

**The new resonator mechanism does not mesh.** With the tubes shut, the rack runs up to 67 cm. The first wheel is centred at 79.7 cm with radius 1.5 cm. There is approximately **11.2 cm of air** between them. `marimba:7,12,40,59–60`.

### Clavinet

The 60-note keyboard, 35 whites, 25 blacks, pickups, switches and string fan remain persuasive. The mechanisms deserve the close view. Unfortunately the floating mute slider occupies a throwing-tool position in `clavinet-near.jpg` and `clavinet-phone.jpg`.

| Original finding | Verdict | Evidence |
|---|---|---|
| Incorrect keyboard geometry | **MENDED** | White spacing, black offsets and key depth are now respected. `Clavinet.h:29–45,133–143,227–234`. |
| Tangent fails to clamp treble wire | **PARTLY** | The tangent uses the wire radius. The wire itself slopes over the anvil and stays fixed during depression. At the highest note its underside remains approximately 0.37 mm above the anvil. `clavinet:9–22,41,63,70,85–92`. |
| Wrench tunes over empty case | **PARTLY** | The arbitrary clamped-key fallback is gone. A supplied key is still accepted without a pin intersection, and the advertised pins are at key-top height. The real tuning points are underneath. `Clavinet.h:215–221,235–243`, `clavinet:41–42`. |

## 3. The piano machines — R3

The new `Met` result is a significant improvement. The engine can now return the surface, position and normal, and the piano solves against its lid and lean. `World.h:271–315,334–354`, `PreparedPiano.h:120–178`.

**Shared contact fault — PARTLY.** The animation and damage paths have yet to agree completely. The machines still calculate starting clearance from static solids, some receivers use `q.at` while others use `q.met.at`, and the height used for the picture can be old. `World.h:325–354`, `Machine.h:94–108`, `Snare.h:264–271`, `Marimba.h:190–199`.

| Machine | Verdict | What remains |
|---|---|---|
| Mallets | **PARTLY** | Head sizes and followers are improved. Heights are refreshed one arm every 256 movement steps. Eight arms can take 683 ms to refresh at 48 kHz. The height encoding allows only 16 cm below the highest head. The actual strike does not update that height. `Mallets.h:56–84,90–99`. |
| Axe | **PARTLY** | Closed wedge and consistent 11 cm edge. The carriage eases toward its destination while the blow uses the exact destination immediately. Abrupt changes can still separate them. `axe:10–13,32–38`, `Axe.h:31–39`. |
| Tuner | **PARTLY** | Real pin coordinates and signed turns are present. A lone pin is discarded, the displayed height uses the first pin in the row, a broken selected wire redirects the wrench to another wire, and the pluck excites the unison. `Tuner.h:33–40,57–73`, `PianoLife.h:149–158`, `engine/PreparedStrings.cpp:546–562`. |
| Anvil | **PARTLY** | Rope and overhead clearance are improved. Timed drops use a predicted rewind fraction. Even zero lift receives at least 2% of full drop energy. `Anvil.h:26–28,35–49`, `anvil:29–44`. |
| Boot | **PARTLY** | Much better size, material and reach. Reaches 16–18.2 cm remain clamped. All three collision rays use the height of the maximum requested reach, including when the boot meets something much nearer. `Boot.h:13–28,58–64`, `boot:29–37`, `looks/boot/thing.spl:36`. |
| Paper roll | **MENDED** | Corrected paper width, tracker, tear scaling and spool radii. `hand/piano-life.js:18–21,87–101`, `hand/piano-roll.js:7,38–42`. |
| Anvil can break a supporting leg | **MENDED** | Heavy downward loads now reach the nearest surviving leg. `PianoLife.h:79–83`, `engine/PianoWear.h:137–142`. |

The tuner's feather is another visible miss. Its fully lowered tip ends about 1.3 cm **above the pin**, with the string lower still. `tuner:32–35`.

## 4. Sound and engine — R4

### What was heard in the first reading

These are assessments of the changes I could establish. **No fresh auditory verdict is possible from this folder.**

| Instrument | Verdict | What changed or remains uncertain |
|---|---|---|
| Trombone | **PARTLY** | Breath, articulation and impact gain have changed. Underwater stability and swallowed soft notes need listening. `Blown.h:95–154`, `Trombone.h:246,322–343`. |
| Clarinet | **PARTLY** | Reed strength and breath articulation are passed through. The actual reed implementation is absent. `Clarinet.h:116,134–152`, `Blown.h:38–67`. |
| Cello | **PARTLY** | Vibrato, attack, bow pace and variation are present. High-note tuning and sustained tone remain unverified. `Cello.h:75–91,189–205`, `docs/ROUND-2-strings.md:64–69`. |
| Guitar | **PARTLY** | Stroke and handling variation are present. The perceptibility of the finger noise is unknown. `Guitar.h:55–58,75–100`. |
| Snare | **PARTLY** | Real variation in left/right force, angle, location and rebound. The side-stick roll conflict remains. `Snare.h:150–190,216–225`. |
| Marimba | **MENDED** | No original dry-tone defect was specified. The new falling-bar sound has a separate fault below. |
| Clavinet | **PARTLY** | Velocity compression, pickup compensation and reduced full-mute damping are present. Their musical effect needs listening. `Clavinet.h:82–84,111–118,192–199`. |

**Four clean bars before trouble — PARTLY.** The wind, bowed-string, guitar and marimba starts mostly respect that order. The supplied waltz already has a missing damper, wear and active machinery. `looks/mallets/start.json:1`. The clavinet start remains an ordinary four-bar riff.

### The five general sound complaints

| # | Verdict | Finding |
|---|---|---|
| 1. Everything pitched | **PARTLY** | `Rough.h:17–65` and `PianoBlow.h:19–43` introduce substantial transient and rattle modelling. Several other impact paths still excite fixed resonators alone. `Guitar.h:102–104`, `Cello.h:93–95`, `Marimba.h:143–150`. |
| 2. Nothing answers a blow | **MENDED** | Rolls slip, wheels sag and loose mechanisms can lose phase. `Machine.h:32–50`, `PianoLife.h:79–84`. |
| 3. Repeated blows identical | **PARTLY** | Strength changes, but timing variation generally requires an explicit looseness setting. `Machine.h:75–84`, `Pins.h:69–71`. |
| 4. Pure high tone left hanging | **PARTLY** | The new rough contacts have short decays. The whole instrument mix cannot be cleared by inspecting that layer alone. `Rough.h:26–45,88–104`, `PreparedPiano.h:397–406`. |
| 5. Machines run down | **PARTLY** | The shafts coast and click. The coasting angle is added after stroke scheduling, so the moving shaft cannot finish another ordinary stroke from its remaining momentum. `Machine.h:52–84`, `Mallets.h:43–50`. |

### Every numbered engine finding

| R4 | Verdict | Result |
|---|---|---|
| 1. Saved destruction | **MENDED** | Individual surviving tunings and broken-string masks persist. `engine/PianoWear.h:35–58,68–88`. |
| 2. Wear capacity | **MENDED** | 800 entries cover the format's maximum, with structure first. `Thing.h:27`, `engine/PianoWear.h:68–88`. |
| 3. Breaking whistle | **MENDED** | A direct snap publishes the broken wire immediately. `engine/PianoWear.h:114–124`, `engine/PreparedRuin.inl:101–116`. |
| 4. Breathless bubbles and detached bell | **MENDED** | Breath enters flow and detachment drains and returns. `Trombone.h:134–149,215–218`. |
| 5. Wind state during jumps | **PARTLY** | Movement state is saved, but intervening musical events are not replayed. `engine/Tabletop.cpp:373–403,719–724,750–764`, `Blown.h:52–66`. |
| 6. Snare preparation cache | **MENDED** | Both caches now accommodate all twelve preparations. `Snare.h:43–46,83–97`. |
| 7. Airborne coins and skin refresh | **PARTLY** | Only six coins have flight state. Matching by mass and position cannot distinguish identical coins. Coefficient refresh relies on a small tuning perturbation whose consumer is absent. `Snare.h:61,67–80,92–109,243–246`. |
| 8. Marimba tube control | **MENDED** | All active bar slots receive the control. `Marimba.h:181`, `Played.h:130–131`. |
| 9. Stolen voices click | **MENDED** | Those two instruments now preserve fading tails. `Played.h:19–35,93–103`, `Clavinet.h:105–111`. Other retrigger faults remain below. |
| 10. Overlapping pressure | **PARTLY** | Four independent envelopes. A fifth still dumps the displaced envelope's remainder into the resonator at once. `Press.h:12–34`. |
| 11. Sample offsets | **PARTLY** | Ordinary single strikes are improved. Piano ordering and overlapping repeated notes still defeat the offsets. See below. |
| 12. Silent random sequences | **PARTLY** | The three named counters improve. Guitar and cello still bypass the counter on silent knocks. `Guitar.h:102–104,175`, `Cello.h:93–95,219`. |
| 13. Slide rattle | **MENDED** | Previous position is captured before movement. `Trombone.h:232–234`. |
| 14. Independent throws | **PARTLY** | Existing arrivals retain individual countdowns, and reset clears the mask. Every newly observed arrival still inherits the global maximum flight time. `engine/Tabletop.cpp:199–209`, `PianoLife.h:121–135`. |
| 15. Thrown axe cutting | **PARTLY** | Signed closing speed and collider selection are fixed. The impact position still averages all contacts, including other parts of the axe. A blade can cut away from its actual contact. `hand/throw.js:75–86`. |

### Audio-thread load and bounds

| Original finding | Verdict | Result |
|---|---|---|
| Invalid paper key indexing | **MENDED** | Valid pipe checks precede indexing. `engine/PianoRoll.h:19–52,99–106`. |
| Repeated full roll scans and duplicates | **MENDED** | Per-pipe history and a travelling cursor replace the repeated scan. Simultaneous starts coalesce. |
| Mallet neighbour scheduling | **NOT** | The nested search remains, bounded at 48 pins. `Pins.h:57–68`. |
| Real-time bounds | **PARTLY** | No infinite valid-input loop established. A position-dependent synchronous catch-up remains in the audio path. `engine/Tabletop.cpp:373–401,683–696`. |

**The quarter-core requirement is not met.** The supplied report itself records 33% during parts of the vindictive piano and a higher sustained cost for the waltz. `docs/ROUND-2-ruin.md:68–74`. I could not independently measure that or verify idle drawing.

## 5. New engine faults, in order of likely notice

### 1. Stop can leave the trombone hammer working

**Confirmed scheduling fault.** The transport substitutes a positive tempo increment when stopped and advances the position while the room remains awake. The hammer tests the increment and the bell, with no test of `w.running`. A ringing trombone can therefore receive another scheduled hammer blow after Stop.

`engine/Tabletop.cpp:694–719`, `Trombone.h:177–198,379–383`.

Whether it sustains itself indefinitely depends on the decay and sleep timing.

### 2. Repeated notes can sound before their scheduled strike

**Confirmed.** Schedule two hits on the same marimba bar or clavinet key at samples 5 and 12 of one movement step. The second marks the first voice as departing and replaces its wait. The playback loop allows a departing voice to sound during that wait. The first note can begin at sample zero.

`Played.h:89–113,132–138`, `Clavinet.h:99–111,267–268`.

The new fading tails address voice stealing. They do not address this ordering error.

### 3. A thrown piano blow loses its timestamp

**Confirmed.** The throw calculates `when` correctly. `hits()` delivers it before the instrument's movement step. The piano's step then changes every queued offset to zero. Damage and wrench action already happen synchronously. The string renderer splits at queued impacts, but the case and plate are rendered across the entire buffer afterwards.

`engine/Tabletop.cpp:208–218,473–475`, `PreparedPiano.h:215,299–301,323–329,391–405`.

There is also a thirteenth-blow fallback that plays immediately when the twelve-entry queue fills.

### 4. Jumping into the same music produces a different instrument

**Confirmed state divergence.** The jump restores movement snapshots and advances `step()` silently. It never replays the intervening key events. Wind releases are explicitly suppressed during those steps. The first live step occurs before the current held-key mask is copied.

`engine/Tabletop.cpp:360–403,693,719–724,750–764`, `Blown.h:52–66`.

A held wind note can therefore retain an obsolete fingering or disappear. Bubble counters restored without their sound-side `heard` counters can also cause an old bubble to sound at the jump.

A related discrepancy occurs on looping. The snare repairs its skin and the marimba replaces its bars, while the two wind `seam()` methods do nothing. A normal repeat and a jump to that repeat can have different accumulated damage. `Snare.h:203`, `Marimba.h:160`, `Clarinet.h:141–143`, `Trombone.h:264–265`.

### 5. A seventh snare coin flies according to the drummer's right hand

**Confirmed wrong index.** Coin heights occupy entries 4–9. Entry 10 is the right stick's hit count and entry 11 is strike position. The drawing reads `4 + coin` for every coin.

Coin seven rises a centimetre per right-hand hit until the counter wraps. Coin eight follows the strike location. Further coins have no supplied height. All remain legal preparations.

`Thing.h:25`, `Snare.h:23,67–80,302–306`, `snare:76–78`, `hand/grip-hand.js:96–99`.

### 6. A marimba that comes apart can still be played in mid-air

**Confirmed.** The steel machine sees a single 88.6 cm-high slab. Natural bars reach 84.9 cm and accidentals 88.3 cm. The slab remains after a bar falls. The engine chooses a nearest note even over gaps.

`looks/marimba/thing.spl:15`, `marimba:7,55–63`, `Marimba.h:46–58,190–207`.

There is a second sound fault. All falling bars share one air resonator and one brass resonator. A new fall retunes the earlier one's ringing modes. The global tube-opening update also reopens the resonator of a falling bar that was started expressly without one.

`Marimba.h:39,145–150,181`, `Rung.h:29–36`, `Played.h:131`.

### 7. The busiest parts of the disaster silently discard impacts

**Confirmed capacity behaviour.** The snare has eight queued excitations, each auxiliary resonator has four, and a machine has eight clatter events. Once full, additional events vanish. The piano instead performs its excess event immediately.

`Snare.h:40,131–137`, `Rung.h:13–14,34–36`, `Machine.h:122–130`, `PreparedPiano.h:299–301`.

This is especially relevant when several coins land together or several bars fall at once.

### 8. Rapid repeated wind attacks and cello plucks can click

**Confirmed discontinuity risk. Audibility unverified.**

- The trombone alternates between two wind voices. A third sufficiently quick tongued attack clears the first voice's buffers while its exponential tail may still be substantial. `Trombone.h:246`, `Blown.h:114–126,144–149`.
- Plucking the same cello string again clears the active pizzicato buffers without a tail or state transfer. `Cello.h:144–151`.
- Cello pizzicato also omits the preparation data supplied to the bowed model. A pencil's direct loading is absent from that control path. `Cello.h:89–91,126–127,134–142`.

### 9. The tuner's 4,096th turn can wreck the wrong way

**Confirmed arithmetic error.** `twist()` subtracts two absolute angles whose stroke numbers wrap modulo 4096. At the wrap, a positive adjustment becomes approximately **−4095 times** the requested adjustment. The reverse setting produces an enormous positive turn capable of snapping a string.

`Tuner.h:39–40,71`, `PianoLife.h:149–158`.

### 10. Seeking can monopolise an audio callback

**Confirmed workload, duration unmeasured.** A cold jump executes every intervening 16-sample movement step synchronously. At 48 kHz, one minute means 180,000 steps before the next output. A snapshot reduces that work when available. There is no callback work budget.

`engine/Tabletop.cpp:373–401,683–696`.

The same replay can consume live pending throws because it calls the ordinary step with throw processing enabled. `engine/Tabletop.cpp:393–401,473–475,685`.

Voice stealing adds bounded but potentially expensive work. Each stolen voice renders another 256 samples immediately on the audio thread. `Played.h:19–35`, `Clavinet.h:105–108`.

**Two things I could not establish.** I found no demonstrated numerical runaway. A final soft limiter does not establish internal model stability. Also, the wind preparation loops append without checking `Deeds::MOST`, but its definition is absent, so I cannot establish an out-of-bounds write. `Clarinet.h:117–125`, `Trombone.h:219–230`.

## 6. Under a finger — R5

| Finding | Verdict | Result |
|---|---|---|
| Six marimba targets | **MENDED** | All 37 bar footprints are tested. `marimba:86–94`. |
| Crowded tuning pegs | **MENDED** | The hand now waits for magnification and selection before committing. `hand/grip-hand.js:26–37,55–66`. |
| Clavinet uses grand geometry | **MENDED** | The selected instrument supplies its own touch and close geometry. `hand/piano-hand.js:23–44`, `clavinet:106–115`. |
| Individual guitar plucks | **MENDED** | Projection, ordered crossings and drag velocity are present. `hand/grip-hand.js:39–43,52–64`. |
| Cancelled and competing paper gestures | **MENDED** | One owner and a shared release path. `hand/piano-hand.js:52,71,161`, `hand/piano-roll.js:14–18,35–42`. |
| Blue controls usable at phone scale | **PARTLY** | The clarinet toolbar covers the playing mechanism, the clavinet mute overlaps the throw controls, and the grand's machine handles are tiny. See the respective phone pictures. |

One new touch problem affects playing quickly. A keyboard or marimba drag tests only the latest pointer position, so intermediate keys can disappear from a fast glissando. The guitar already finds the strings crossed between events. `hand/piano-hand.js:89`, `hand/grip-hand.js:42–43,62–64`.

## 7. Is it wild enough? — R6

| Chain | Verdict | Finding |
|---|---|---|
| Drowning trombone | **PARTLY** | The eccentric, opposed rods, offbeat hammer and valve kick exist. Burst pressure accumulates even when air flows freely. The rods change length, and the built-in hammer never enters the damage path. `Trombone.h:125–165,194–198,290–314`, `trombone:117–124`. |
| Vindictive piano | **PARTLY** | The snap sends a real shock and the machines have waiting latches. Every waiting latch receives generic nearby shocks, including ordinary blows. The intended sequence depends on placement and thresholds. Several simultaneous snapped strings also overwrite one `popped` value. `PianoLife.h:35–39,63–66`, `engine/PianoWear.h:26,119`, `World.h:215–226`, `Machine.h:89`. |
| Disintegrating marimba | **PARTLY** | The most successful spectacle. Repeated steel impacts genuinely loosen bars. The descent and eight subsequent impacts are separately scripted, the falling bars share resonators, and the collision slab survives. `marimba-apart.jpg`, `Marimba.h:125–151`, `marimba:15–17,62`, `looks/marimba/thing.spl:15`. |

The marimba is the best starting point for the owner's requested chaos. Make a falling bar an actual moving object capable of striking another bar, knocking a tube loose or fouling the next mallet. The present chain ends just when the interesting consequences should begin.

## 8. The twelve decisions

These are demonstration-readiness decisions, including the physical behaviour and phone experience.

| | Verdict | The one change that would do most |
|---|---|---|
| Trombone | **NOT READY** | Make the hammer obey the transport and progressively damage the bell it actually strikes. |
| Clarinet | **NOT READY** | Make the visible open holes determine the effective outlet and show the whole working key bank. |
| Cello | **NOT READY** | Derive the stopping finger and bow contact from the same remaining length of string. |
| Guitar | **NOT READY** | Sound the note at the visible release of each displaced string. |
| Snare | **NOT READY** | Give every permitted coin its own persistent flight state and correct height. |
| Marimba | **NOT READY** | Replace the permanent collision slab with individually removable bars. |
| Clavinet | **NOT READY** | Make the moving tangent, wire and anvil actually meet. |
| Mallets | **NOT READY** | Use the actual contact returned by each blow for that head's landing pose. |
| Axe | **NOT READY** | Release only when the carriage has reached the physical cutting position. |
| Tuner | **NOT READY** | Seat, turn and pluck the same surviving individual wire. |
| Anvil | **NOT READY** | Derive every impact from measured lift, including zero lift. |
| Boot | **NOT READY** | Sweep the moving sole and toe through their real arc. |

**First repair for the whole Table:** make each impact carry one actual contact, one sample time and one identity all the way through drawing, sound and damage. That would improve more of this demonstration than adding another machine.