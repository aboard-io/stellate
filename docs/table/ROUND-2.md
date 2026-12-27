# The Table, second round

The seven instruments and the piano's machines stand on `next`. A strict reader went through every picture and file, and a listener heard
them blind. The verdict on all thirteen was **not ready**. This is what they found, and who mends what. The owner sees them when a
second reading says that they are ready.

**Each finding is a claim.** Check it in the code first. Mend it if it is true, and say so if it is not, with the line that shows it.

## What was heard

| | alone, dry | in its start | said |
|---|---|---|---|
| trombone | 7 (soft lips) and 6; known as a trombone, 85 to 95% sure | 2 | soft notes are airy and nearly swallowed; loud ones are good; under water with the hammer "an unstable model" |
| clarinet | 6; known as a single reed, 75% sure | 3 | stable and in tune, lifeless: square starts and stops, notes that change like an organ's; **a hard reed and a soft one could not be told apart** |
| cello | | 5 | "oscillator-like sustain", rasp, awkward high notes |
| guitar | | 7 | too even: vary the stroke, let the fingers be heard a little |
| snare | | 7 | loud hits are identical, rolls are mechanical |
| marimba | | 8 | |
| clavinet | | 7, 7, 6, 7 | loud notes exaggerated, soft ones lose their body, the full mute only clicks, one pickup setting is thin |

**A start begins with the instrument as it is**: dry, whole, well played for four bars, so that anybody knows what it is. Then things
happen to it, one after another: the water rises, the hammer comes, a leg goes.

The ruin and the throwing (blows, falls, breaking strings, the machines at work) scored 3 to 7. The best had a continuous mechanism under
them and a story in time. The faults, in order:

1. **Almost everything has a musical pitch.** Knocks, drops and collisions sound like chosen notes. Real things also scrape, flex, chatter
   and set off what lies near. A contact begins with a rough, short, unpitched sound with its body above 150 Hz, and a hard blow goes on for a
   moment: loose strings, screws, the lid, the stool. (Not hiss: the owner hears steady noise as static.)
2. **Nothing that is struck answers.** A blow has to disturb what plays: the roll slips, the wheel loses a tooth, the speed sags and recovers.
3. Repeated blows are evenly spaced and alike. They vary, as an impatient person's would.
4. When the loud part ends, one pure high tone hangs on over nothing.
5. A machine that stops runs down; its parts stop at different times.

## Who mends what

Everybody keeps to the files named. Where a mend needs a shared file that is another's, write the smallest change, say so in the commit
message, and keep the old call working.

| branch | has | files |
|---|---|---|
| `claude/table-ruin-2` | the ground they all stand on, the five machines, the roll, the throwing, the ruin | `World.h`, `Press.h`, `Thing.h`, `Pins.h`, `Struck.cpp`, `Mallets.h`, `Axe.h`, `Tuner.h`, `Anvil.h`, `Boot.h`, `PianoBlow.h`, `PianoLife.h`, `PreparedPiano.h` and the piano's own files; `ui/table/{piano-*,throw*}.js`; the looks of piano, mallets, axe, tuner, anvil, boot |
| `claude/table-winds-2` | trombone, clarinet | `Trombone.h`, `Clarinet.h`, `Blown.h`, their looks and starts |
| `claude/table-strings-2` | cello, guitar, and the near view | `Cello.h`, `Guitar.h`, their looks and starts; `ui/table/{grip-hand,hands,stand,page}.js` |
| `claude/table-struck-2` | snare, marimba, clavinet | `Snare.h`, `Marimba.h`, `Clavinet.h`, `Played.h`, `Rung.h`, their looks and starts |

**The first thing on `table-ruin-2`, pushed by itself as soon as it is right:** a key off the paper is checked before it is used as an index
(`PianoRoll.h`), and the query that finds what a blow hits returns the surface, the place and the normal that it found. The other branches
merge that commit.

**The near view** (`table-strings-2`): each thing's `page.json` may have `near`, the place that a player touches and how much of the thing is
in sight there, and the camera goes there when the thing is opened alone or is pressed twice. Every owner writes `near` for their own things.

Three chains to build, one each for ruin, winds and struck: they are under R6. The page draws nothing at rest and each start stays under
a quarter of one core.

When it is done: new pictures over the old ones (`docs/table/NAME-{desk,near,phone}.jpg`, the finger's view close enough to see the contact),
a table in the branch's own `docs/table/ROUND-2-NAME.md` with a line for each finding (mended, not true, or left, and where), the takes in
`tools/listen/` brought up to date with one dry take for each instrument, and "ready for review: ..." in the last commit's message.

## What was read

"H" is seen in the pictures or in the code, "M" is a strong guess. `trombone:68` is `ui/table/things/trombone/look.js:68`, `Trombone.h:136` is
in `src/stellate88/table/`.

### R1. What he will notice first

| Priority | Fault | Confidence | Where | Smallest mend |
|---|---|---|---|---|
| 1 | The clarinet resembles a black pipe under a red accordion. Almost all the characteristic silver keywork is missing. | H | `pictures/clarinet-desk.jpg`, `clarinet:17–43` | Add the two linked banks of keys, rings, thumb and register mechanisms. |
| 2 | The instruments are quite small in the room. Zooming into the clarinet, guitar and cello centres the mechanism or neck and loses the part that makes the sound. | H | `pictures/clarinet-near.jpg`, `pictures/guitar-near.jpg`, `pictures/cello-near.jpg` | Give each instrument a close view centred on its playing contact. |
| 3 | The piano's brick looks like a blue rubber eraser. It obscures a substantial part of the keyboard on the phone. The engine calls it wood. | H | `pictures/piano-machines-phone.jpg`, `throw-hand.js:18,27`, `throw.js:23` | Give it rough clay faces, recessed holes, a blue grip and masonry impact hardness. Keep its credible 2.3 kg mass. |
| 4 | Most moving mechanisms float, miss or pass through their targets. The slide arm misses its grip by 6 cm. The cello bow misses the strings. The guitar picks move away from them. | H | Detailed below | Establish a real contact point for each mechanism and derive its pose from that point. |
| 5 | There are gears, but little visible transmission from the gears to the work. Several machines look electrically animated. | H | `mallets:28–48`, `axe:21–30`, `boot:21–30`, `tuner:21–27` | Add one working follower, connecting rod or chain from each driven wheel to its output. |
| 6 | The trombone is difficult to read through the tank. The water, glass, dark brass and pegboard merge, particularly on the phone. | H | `pictures/trombone-desk.jpg`, `pictures/trombone-phone.jpg` | Reduce glass tint, brighten the bell's reflected edge, give the water a distinct surface and silhouette the hammer against a quiet background. |
| 7 | The blue convention is unreliable. A missing mute still has a touch target. The entire boot, anvil and first mallet head are blue irrespective of material. | H for drawing, M for interpretation | `trombone:74,103–108`, `boot:29`, `anvil:28`, `mallets:47` | Keep the working materials visible. Put blue on the actual grip, adjustment or release. Show a blue socket where an absent part can be fitted. |

The original grand has improved substantially. There is a soundboard, lid, 52 white and 36 black keys, and a credible 2.35 cm white-key spacing. The string schedule is eight singles, five doubles and 75 triples, totalling 243 strings, with the wound bass at the correct end. Three pedals are appropriate for this grand. The hand code supports playing, pressing pedals and touching strings.

See `piano:11–43,141–152,215–250,266–275`, `Piano.h:133`, `piano-hand.js:62–76`.

I would preserve those improvements.

### R2. The seven instruments

#### Clarinet

**Most likely to provoke the original piano complaint.**

- **H — The proportions are reasonable.** A 66 cm instrument with roughly a 14 mm bore and one reed is credible. The visible eight pads are a drastic simplification of a common Boehm clarinet's 17 keys and six rings. There are no convincing open finger holes, register vent, thumb mechanism, trill keys or little-finger tables. `clarinet:6–8,13–20,35–43`. Add recessed holes and the characteristic key groups. Eight mechanical fingers can operate linked keys.
- **H — The pads face the wrong way.** The little circular assemblies are turned about the wrong axis for their radial placement. Their operating rods have no connecting elbows to the fingers. `clarinet:19,35–42`. Orient each pad along its hole normal and join it to a rocking lever.
- **H — The mouthpiece cannot convincingly be blown.** The reed is a rectangular strip against a rotationally symmetric, capped mouthpiece. The mouth has no believable beak, flat facing or reed window. `clarinet:17–18,32–33,58–59`. Cut a flat lay and window, taper the reed and close the rubber lips around the tip.
- **H — Fingering and water disagree.** At MIDI 51 the eight pads settle closed, while the water calculation assumes an outlet about 3.28 cm above the bell. Several different pitches have identical visible fingerings. `Clarinet.h:25–27,52–64,101–102,133`. Use a fingering table containing a register vent and derive the water outlet from the actual open holes.

#### Trombone

The principal measurements are good. A 21.6 cm bell, two slide legs, return bows, water key and about 56.75 cm of maximum extension make sense for a straight tenor. Seven normal slide positions are represented. A straight trombone needs no bank of piston valves.

- **H — The slide is moved by an arm that touches air.** Its grip is at `low + 58`, the arm at `low + 52`, midway between the tubes. `trombone:30–31,65–68`. Raise the arm 6 cm and give it a visible clamp around the grip.
- **M — The hammer appears to catch the flare with its edge.** At the nominal strike angle the centre of its face is approximately 9 mm outside the brass. The lower edge can just clip it. `trombone:6–7,43,90–91`. Calculate the angle from the local flare radius and place the face tangent to it.
- **H — The hammer continues to strike after the bell has been removed and dropped to the bottom.** `trombone:51,71–73,91`, `Trombone.h:127–136,192–199`. Disable the strike or follow the displaced bell.
- **H — The tank is a solid box.** A thrown object can land on an invisible roof across the water. The clarinet jar has the same problem. `looks/trombone/thing.spl:18`, `looks/clarinet/thing.spl:17`. Use thin wall and bottom colliders.

This is the best candidate for the owner's demonstration, once those contacts work.

#### Cello

The 75 cm body, approximately 35.5/24.2/44.9 cm bout and waist widths, 12 cm ribs, 69 cm string length, four strings, four pegs and approximately 70 cm bow are credible.

- **H — It looks unfinished up close.** The waist lacks distinct projecting corners, the bridge is a blank plate, the f-holes are applied dark strokes, and the four equally thick strings terminate at the nut. `cello:6–11,20–32,44–53`. Shape the corners, cut the bridge feet and openings, recess the f-holes and run progressively thinner strings to the pegs.
- **H — Bow hair misses the string.** At full pressure and centre stroke, the offset is 5 mm. Hair half-thickness and string radius account for about 1.7 mm, leaving approximately 3.3 mm of air. `cello:15,30–32,65–67`. Set the offset from the actual hair and string radii.
- **H — The mechanical elbow changes the lengths of its rods.** The offset used to construct the elbow is not perpendicular to the shoulder-to-frog vector. `cello:64–69`. Use a perpendicular unit vector in the elbow calculation, with a reach limit.
- **H — The saw's visible teeth and audible teeth disagree.** The drawing has roughly one tooth per centimetre. The engine uses 3.2, and its tooth rate omits the velocity multiplier applied to the visible drawing motion. `cello:33–35`, `Cello.h:135,153–161`. Advance tooth phase from actual bow displacement.

#### Guitar

The classical guitar outline and scale are credible. Six strings, three wound basses, three plain trebles, six tuning machines and 19 correctly spaced equal-tempered frets are present.

- **H — The strings are exceptionally heavy.** Approximately 1.8 mm for all three basses and 1.1 mm for all three trebles. The solid paddle head and pegs also look more like a steel-string guitar. `guitar:5–10,16–25`. Graduate the gauges, add classical rollers and slots, and show the bridge tie block and saddle.
- **H — The fretting machine runs off its rails.** The tracks end around 53 cm. The nineteenth fret is at 44.69 cm, with its carriage near 45.49 cm. `guitar:8,23,43`. Extend the rails to below the last carriage position.
- **H — The plucking fingers withdraw as they cross the string.** By the time a fingertip crosses the centre laterally, its nearest end is already about 4.4 mm forward of the string. `guitar:23,35,41–44`. Move through the string, displace it sideways, then release and retract.
- **H — The sound hole is effectively a black cover.** Things put inside can disappear behind the dark disc. `guitar:19–21,47–53`. Cut an opening in the face and recess a dark interior.
- **H — A screw affects every string at full mass.** The picture shows two screws between particular strings. `guitar:48`, `Guitar.h:88–96`. Apply each mass only to the adjacent strings and divide its mass between them.

#### Snare

A 35.6 × 14 cm shell is a conventional 14 × 5½-inch snare. Eight lugs are entirely legitimate. Two hoops and tension rods are present.

- **H — Its defining component is incomplete.** There is no resonant bottom skin. Thirteen straight strips hang beneath the shell without straps to the throw-off and butt plate. The lever is on a different axis. `snare:15–22,31–34`. Add a thin underside head, connected end straps and visibly coiled wires. A typical 20-strand set would read immediately.
- **H — The wooden sticks stop above the head.** The target is already 7 mm high before the rebound is added. The small rounded tip cannot bridge that gap. `snare:7–8,22,29–39`. Solve the lowest point of the tip against the membrane at maximum stroke.
- **H — The side-stick sound has no corresponding side-stick action.** The tip is near the middle, with the handle about 11 cm above the head. The shaft clears the hoop. `snare:35–38`, `Snare.h:103–108`. Lay one stick across the head, with the shaft striking the hoop.

#### Marimba

Thirty-seven bars from C3 through C6, comprising 22 naturals and 15 accidentals, and 37 graduated resonators are correct for a three-octave instrument. The nominal 62–8.2 cm tube progression is credible.

- **H — The bars float.** They are plain rectangular boards without the characteristic underside tuning arches, suspension cord or visible supporting pins. A pin mesh exists but is unused. `marimba:13–18,30`. Add two suspension lines through the nodal points and scoop the low bars.
- **H — Resonators are displaced from the centres of the bars.** The low natural is centred at 16.8 cm in depth, its tube at 7 cm. `marimba:6,13`. Centre the tube mouths beneath the bars.
- **H — A mallet can sound a note before arriving.** At 60 Hz the first visible frame covers only about 53% of the move to a new bar. Rebound has already begun. A fast chord can also reuse the same hand. `marimba:26–34`, `Marimba.h:78–82`. Reserve a hand for each simultaneous note, land at the event, then interpolate the recovery.
- **H — Removed bars are still struck at their old height.** The engine correctly substitutes a frame impact. The picture needs to descend to the frame too. `marimba:27–34`, `Marimba.h:60`.

#### Clavinet

This is the strongest reconstruction. The 120 × 39 × 15 cm case, 60-note F1–E6 keyboard, 35 white and 25 black keys, 60 individual strings and tuning points, two pickups, six switches, mute and woven damping yarn make a persuasive instrument. The complicated interior is worth retaining.

- **H — Dropped objects and machines use the wrong keyboard geometry.** The hand uses real white and black key positions. The engine divides the keyboard into equal 1.371 cm semitone strips. For example, the centre of the drawn B4 is 16.45 cm across, which `keyAt()` resolves to MIDI 70, B♭4. It can also strike black keys at the exposed white-key fronts. `clavinet:19,93–101`, `Clavinet.h:86,98–103,183–188`. Share the white-key positions, black-key offsets and depth test.
- **M — The tangent does not reliably clamp the higher strings against the anvil.** At full dip the nominal gap is about 0.6 mm, larger than the thinnest drawn wire. `clavinet:9,20,53–59,73–79`. Derive the final tangent position from each wire's radius and the anvil surface.
- **H — The tuning wrench can change a string even over the case.** A failed string lookup falls back to a clamped key index. `Clavinet.h:172–178`. Require an actual pin intersection.

### R3. The five piano machines and the roll

#### A shared fault affecting nearly every blow

**H — The engine discards the height of the thing it finds.**

`World.h:253–294` finds a target using its static solids. The downward machines generally submit a blow at height 1 cm. The selected instrument receives that same height.

The piano tests whether the blow is near the sloping lid in `PreparedPiano.h:227–234`. A blow at 1 cm fails that test even where the raised lid is directly overhead. The code can then select the strings underneath. The guitar and cello also derive their strike positions from this near-floor coordinate.

The visible grand can lean and lose legs while the collision solids remain standing level. See `looks/piano/thing.spl:24–82` and `piano-life.js:49–67`.

**Mend this before polishing individual machines.** Return the first actual surface, position and normal from the contact query. Use that same information for animation, sound and wear. Include the lid and the current lean of the instrument.

| Machine | What the owner will see or hear | Where | Smallest mend |
|---|---|---|---|
| **Mallets** | **H.** One to eight arms are supported, but all use the middle mallet's roof height. Every head is drawn 2.4 cm wide even when the engine uses 1.2 cm steel. The pin disc is at 6 cm and the axle at 43.5 cm with no working connection. | `mallets:5,15–17,28–48`, `Mallets.h:22–27,46–53,60–66,74–75` | Report each landing height, scale each head to its selected material and connect pins to spring-loaded followers. |
| **Axe** | **H.** The 12.4 cm cutting edge is two open side surfaces. The engine uses 11 cm. Its deepest point penetrates the nominal landing plane by 6.5 mm. The carriage can still be moving when the engine hits the next position. | `axe:9–16,24–29`, `Axe.h:12,30–35` | Close the wedge, use one edge profile and complete carriage travel before release. |
| **Tuner** | **H.** The wrench visits evenly spaced points, while the grand has staggered pins and multiple pins per note. It turns 0.37 revolution per stroke regardless of twist direction or amount. The feather is separate from the action. | `tuner:21–26`, `Tuner.h:15–17,33–41,46`, `piano:104,131`, `PianoLife.h:110–119` | Select a real pin, seat the socket, turn by the actual signed adjustment, then pluck that string visibly. |
| **Anvil** | **H.** Two pulleys have no rope connecting them across the jib. At maximum lift the anvil can intersect the jib. The fall-speed formula is correct, but a new blow can deliver full energy without completing the rewind. | `anvil:21–29`, `Anvil.h:29–46` | Complete the rope path, include anvil height in clearance and calculate velocity from the height actually attained. |
| **Boot** | **H.** The boot is miniature. Its swing is clamped to zero for reaches from 16 through 20.7 cm. The engine can nevertheless kick at 6.5 cm above the floor and search another 12.5 cm ahead of the toe. | `boot:5–15,24–30`, `Boot.h:40–45`, `World.h:280` | Use a full-size boot and calculate impact from the transformed sole and toe. Remove the invisible extension. |
| **Paper roll** | **H.** Two spools, 88 note lanes and two pedal lanes are present. The paper is 73 cm wide with 8 mm spacing, far wider than a conventional roughly 28.6 cm player-piano roll. Both spools turn at the same angular speed despite their changing radii. | `piano-life.js:18,33–37,87–100`, `piano-roll.js:32–39` | Reduce the tracker and paper width together, scale the tear gesture accordingly and turn each spool by distance divided by radius. |

**One particularly important missed promise — H.** The dropping anvil cannot directly break a grand's leg through this damage path. Only a low lateral strike qualifies for `LEG`. A vertical strike is classified as a different part. `PreparedPiano.h:232–248`, `PianoLife.h:75–79`, versus `TABLE.md:81`. Pass a portion of a heavy downward load through to the nearest supporting leg.

### R4. Engine faults, in likely order of audible impact

These are static findings. The consequences marked **M** need listening or a running test to establish severity.

| Priority | Finding | Confidence | Where and smallest mend |
|---|---|---|---|
| 1 | **Saved destruction changes the piano.** Saving records how many strings broke and their average tuning. Loading breaks the first strings and invents a new tuning distribution. A selectively detuned unison will sound different after reopening. | H | `PianoWear.h:34–52,60–78`. Persist the broken-string mask and individual tuning offsets. |
| 2 | **Heavy wear can disappear.** The serializer can need 620 entries, while the limit is 400. The soundboard crack and legs come last and can be lost. | H | `PianoWear.h:60–78`, `Thing.h:27`. Pack wear per key and reserve space for structural damage. Report overflow. |
| 3 | **The breaking-string whistle can cancel itself.** A snap starts a whipping wire before the sound engine receives its broken flag. The next control update can clear it. Ordinary refresh takes up to 22 steps. | H | `PianoLife.h:36–43`, `PianoWear.h:103–120`, `PreparedRuin.inl:70–87,100–116`. Publish the affected wire's new state immediately, preserving the active snap. |
| 4 | **The trombone can bubble with no breath and remain choked without its bell.** Pressure depends on note velocity. Detached parts can drain and refill in the same update. | H | `Trombone.h:98–120,145–148,192–198`. Include breath in the flow and pressure. Return after detached drainage and clear the obstruction. |
| 5 | **Wind state can diverge when jumping into a take.** Held note and pressure information used by water and fingering is in the sound object, whose updates are skipped during silent stepping. | H for state dependency, M for resulting sound | `Blown.h:38–64`, `Trombone.h:100–107,198–205`, `Clarinet.h:53–60,99–102`. Keep held note, velocity and physical openings in the saved movement state. |
| 6 | **Snare preparations can stop updating.** The comparison cache contains 22 floats. Three header values leave room for only six complete preparations, although twelve are allowed. Editing the seventh with the count unchanged can leave the old sound. | H | `Snare.h:54–61`, `Thing.h:25`. Size both caches to `3 + 3 * MOST_LAID` or compare a revision number. |
| 7 | **Airborne coins continue to weigh down the snare.** Six coins receive flight state. Removing an earlier coin can transfer its motion to the next one. Changes to skin modes and wire decay can also leave an existing hit's coefficients stale. | H | `Snare.h:58–85,133–150,180–182`, `Struck.cpp:243–259`. Track coins by identity, unload airborne masses and refresh coefficients when the skin changes. |
| 8 | **Marimba tube control changes only the last hand's bar.** Previously ringing notes of a chord and notes struck by external machines can retain the old setting. | H | `Marimba.h:84–89`, `Played.h:90`. Update every active bar voice. |
| 9 | **Fast playing can click.** The eleventh active marimba voice or fifteenth clavinet voice can overwrite a live oscillator and clear its buffers abruptly. | H for discontinuity risk, M for audibility | `Marimba.h:69`, `Played.h:60–65,91–95`, `Clavinet.h:21,71–76`. Keep a short preallocated fading tail for stolen voices. |
| 10 | **Overlapping impacts lose their intended softness.** Starting another pressure envelope dumps a linear estimate of the previous remaining impulse into the resonator at once. The actual envelope is a raised cosine. | H | `Press.h:15–27`. Accumulate overlapping short envelopes in a fixed buffer. |
| 11 | **Several strikes ignore their sample offset.** The mechanical click can be scheduled correctly while the instrument starts earlier, especially on the snare, marimba and clavinet. | H | `Snare.h:156–159`, `Marimba.h:56–63`, `Clavinet.h:172–181`, `PreparedPiano.h:236–242`. Queue the instrument excitation at `q.when`, as the trombone already does. |
| 12 | **Silent and audible runs can consume different random sequences.** Some movement counters advance only when sound is rendered. | H | `Snare.h:163`, `Marimba.h:95`, `Clavinet.h:119–126`. Advance counters and physical events before testing `w.silent`. |
| 13 | **Hand movement of the trombone slide misses the marble rattle.** The previous slide position is captured after the manual value was installed. | H | `Trombone.h:161,204–206`. Capture the old position before `done()`. |
| 14 | **Separate piano throws interfere with one another.** A global flying timer suppresses newly resting key presses. `pressed` also survives `reset()` until recomputed. | H | `World.h:126`, `PianoLife.h:25–26,47–52,95–97`. Track arrival per object and clear the pressed mask on reset. |
| 15 | **The thrown axe can cut with its back or handle.** Sharpness is based on absolute orientation, without identifying the contacting collider. Contact speed also uses an absolute value, admitting separating contacts. | H for calculation, M for audible frequency | `throw.js:70–80`, `PreparedPiano.h:254–262`. Require a closing contact on the actual cutting edge. Project width once. |

#### Audio-thread load and bounds

**The roll is the first safety fix I would make.**

- **H — Potential out-of-bounds write.** `World.h:15` stores a hole's key in a `uint8_t`. `PianoRoll.h:30,35,57–58` indexes four 32-bit words using `key >> 5`. Values 128–255 index beyond those arrays. The check in `PianoLife.h:41` happens too late. Reject invalid keys before either bit operation, ideally allowing only 0, 1 and 21–108. The supplied files do not establish whether an upstream parser already prevents this.
- **H — Pathological roll workload.** `PianoRoll.h:50–58` searches backwards by the longest hole, then scans forward every 16 samples. One long held note can make it revisit all 4,096 entries. At 48 kHz that is about **12.3 million visits per second per piano**. Duplicate overlapping holes can issue multiple fresh strikes of the same key in one step. Maintain an active set and coalesce starts before exciting a key.
- **H — Bounded, potentially expensive mallet scheduling.** `Pins.h:57–64` compares pins against other pins during passage. There can be 48 pins. Precompute their neighbours when the pattern changes.
- **H — Unbounded work was not demonstrated for valid inputs.** The most concerning loops have finite collection limits. I would not certify real-time performance from these files alone. The complete rendering host and several underlying physical-model implementations are absent.

### R5. Under a finger

The phone pictures show a usable surrounding interface. Playing the actual objects remains much weaker.

| Fault | Confidence | Where | Smallest mend |
|---|---|---|---|
| Only **six of 37 marimba bars** have direct hand-hit targets. | H | `marimba:48–51`, `Marimba.h:89` | Hit-test every visible bar's footprint. The engine already accepts them. |
| Guitar and cello pegs are much closer together than a fingertip. A drag can commit before the automatic close-up resolves the ambiguity. | H | `grip-hand.js:11,17,23,38–45,52–54` | Magnify a crowded group on initial contact, then choose and drag in the same gesture. |
| The clavinet shares a close-up routine that asks the grand piano for positions. Its touch records omit the `x` and `z` coordinates used by that routine. | H for mismatch, M for runtime outcome | `piano-hand.js:23,32–39,67,76`, `clavinet:29,93–101` | Use the selected instrument's geometry and return consistent contact coordinates. |
| Guitar strings cannot be individually plucked by hand through the supplied grip definitions. The body and controls are available. | H | `guitar:56–63`, `Guitar.h:140–144` | Ray-test the six strings and excite the crossed string with drag velocity. |
| A cancelled paper gesture can leave its speed setting behind. Separate fingers can also write competing speeds. | H | `piano-hand.js:52,116,160`, `piano-roll.js:32–39` | Give each roll one gesture owner and call the same release routine on cancellation. |

One visual rule would help throughout. A blue grip should remain visible at normal phone scale, and touching it should always operate the part underneath it. The pictures currently require too much hunting.

### R6. Is it wild enough?

**Partly.** The water, removable parts, preparations, flying objects and cumulative damage are excellent ingredients. What is missing is the spectacle of one mechanical event visibly causing the next.

Three inexpensive additions would make a substantial difference.

1. **The drowning trombone.** Drive the water valve and slide from opposite sides of one eccentric wheel. The hammer lands on the offbeat while the bellows sustain the note. Let a pressure burst kick the valve back open. The sound mechanisms already exist.
2. **The vindictive piano.** A snapped string releases the waiting boot. The kick releases the suspended anvil. The anvil jars the tuner into its next pin. Reuse the existing knock and `WAITS` machinery, with a visible latch at each release.
3. **The disintegrating marimba.** Repeated steel blows loosen a bar, which drops onto the tubes and rings them on its way down. The next stroke hits the exposed frame. Reuse the lifted-bar state, falling-object path and frame sound.
