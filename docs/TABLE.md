# The Table: what we agreed to build, and by what rules

Three minds wrote sixty ideas apart from each other, then voted without knowing whose was whose. The owner's rule
was: if all three agree that it makes the instrument more unique and interesting, go ahead. These fourteen passed. Everything here is built to docs/PLUGIN-STANDARD.md, as
"experimental": a world of its own look, with sound as true as we can make it.

## The fourteen

| | What | What must be true of it |
| --- | --- | --- |
| `table/the-drop` | A piano on a rope over the table. Its strings sing with what is played beneath. One other thing can be done. | The crash is its own strings, board and frame, ringing on through it. It lands on the beat. One Undo hoists it again. Felt mutes the strings one does not want. |
| `table/fan` | A desk fan that turns its head. The first effect anybody used. | Wind is a field with a direction and shelter. What is light leans. Its sweep may keep to bars. |
| `table/airbed` | An air mattress with reeds and horns in its valves. | One shared chest: each note spends the air of the others. A pump and a regulator can keep it in tune. A marble can tip in and be let out. |
| `table/salt` | Salt on a bowed plate draws the places where a finger does no harm. | The grains and the damper use the same modes that sound. A brass weight holds a place. Few modes at a time. |
| `table/ball` | A ball trapped under a bat: a roll that closes into a note. | The bat works at every rebound, so the note can be held; it dies when the hand stops. Skin, tin or glass beneath. |
| `table/harp` | Five to seven bare strings, a ring that slides, a bottle, tape that rubs them, wind that sings them. | Sliding keeps the waves that are on the string. Turning the fan picks the partial. |
| `table/clavinet` | A clavinet with its lid off, to play, to pluck, to switch and to mute. | It rings between the key's rubber tip and the bridge, heard by two pickups in two places. The key up, yarn stops it. |
| `table/piano` | A concert grand, 274 cm, with 88 keys, three pedals and a lid, to play, to touch and to prepare. | What lies on a string is coupled to its partials where it lies, so its place matters. Taken off, the string is a piano's again. |
| `table/saw` | A hand saw: it clanks, until it is bent into an S. | The trapped mode and its loss follow from the curve; a poor S leaks. A bow of its own, so that one thumb is enough. |
| `table/mug` | Stir and tap: two octaves down, climbing home by itself. | Bubbles set the speed of sound and the loss. It clears in as many bars as one asks. Sound first: if it is only a swept resonance, stop. |
| `effect/third-copy` | An office copier for a bar of music. | The phase is kept where the picture is whole. Not watery: prove that before drawing the copier. |
| `effect/advance-notice` | The shadow that a drum throws before itself. | Without damage the round trip is silence. Printed first; live, its lateness is told to the mixer. |
| `sketch/handwriting` | Write, and hear the pen; it plays again in time. | Strokes and lifts are kept with their times. The squeal is kept from hurting. |
| `sketch/fork` | A sound slid over itself finds the scale that suits it. | Any model or take. Strong places marked, weak ones shown as weak. Attack and tail may differ. Writes to the Tuning room. |
| `model/loose-screw` | One fault, offered to every model: a part that touches from one side. | Passive, inside the energy accounts, checked at its extremes on hundreds of notes. Tight, it changes nothing. |
| `game/lost-property` | People describe a sound badly; you find it. | After the Synth Book records. Ten customers. Any sound that meets the measure is accepted. No marks. |

Voted down, so not built now: the bath, the escalator, the bicycle, the stadium, the marble lift, the piano movers,
the shared drum roll and forty more.

## The clockwork

The owner asked for more noisemakers and more clockworks, and for no animals or stories. The drum machine (`mainspring`, `pegwheel`) and the
drone clock (`stepgears`, `singwheel`, `needleplate`) came first. Then a list of fifteen went to a vote of three, each marking out of ten alone.

| | What | Marks | |
| --- | --- | --- | --- |
| `table/comb` | A music box: pins on a disc under a steel comb on a spruce box | 10, 9, 10 | built |
| `table/cam` | A wheel that is not round, and a rod that turns a dial of its neighbour | 9.5, 9, 9 | built |
| `table/marbles` | Marbles down a stair of tuned bars, with a fork in it | 9, 7, 9 | built |
| `table/tongues` | Eight tongues in one steel shell that all share | 9, 8, 8 | built |
| `table/springdrum` | A long spring on a skin: thunder, and all that shakes the table | 8.5, 8, 8 | built |
| `table/flywheel` | A crank or cord, a weight, and a run-down | 8, 7, 9 | built |
| `table/pendulum` | A bob between two things to strike; two of them fall in together through the wood | 9, 8, 7 | built |
| | Rubbed drum: a cloth on a stick on a skin, and a thumb | 9.5, 8, 5 | built, then taken off |
| `table/cog` | A gear that only hands the turning on | 6, 4, 6 | built, as hardware |
| `table/pipes` | Singing pipes, on flames and not on a bellows: a gauze in a glass pipe, and a screen on a belt that lets them sing by turns | 8, 7, 7 | built |
| `table/chimes` | Wind chimes: a sail, a clapper and six tubes, stirred by a window or a fan | 7.5, 7, 7 | built |
| `table/gong` | A gong lowered into water by a crank or a cam | 9.5 | built |
| `table/quills` | Tremolo wheel: a wheel of quills on two pairs of strings, let down by hand or by a cam | 9 | built |
| `table/geneva` | A Geneva wheel that brings six bars round one at a time, under a hammer that pegs lift | 9 | built |
| `table/vibraphone` | A vibraphone with vanes that a belt turns | 9 | built |
| | Ratchet | 8, 5, 5 | no |
| | Domino rail | 7, 6, 5 | no |
| | Bell tree | 6, 6, 4 | no |
| | Rain stick: heard as static | 3, 2, 2 | no |

The rubbed drum was heard as a rubber toy that is squeezed, in every one of three tries (5 for realism at best), and what is not heard as
itself is not shown. Its model is in the history at 1ac803f3e, `src/stellate88/table/Rubdrum.h`. It went wrong in this: a crank draws the
cloth out and back in one smooth curve, so each stroke swells and dies the same way, and a skin of four shapes answers nearly with one tone.
A next try needs a hand and not a crank (the pull starts with a jerk and changes its mind), a skin with its dozen shapes and the stick's own
length in it, a grip that is lost and found again within a stroke, and a recording of a real one to fit that to before it is drawn.

Added by the others, with marks from the one who thought of it: the gong lowered into water, a wheel of quills on a course of
strings, a Geneva wheel that brings six bars round one at a time, and a vibraphone with vanes that a belt turns (thought of
twice). All four are built. The last three play the engine's measured bars and strings (`src/stellate88/table/Played.h`).

## The rules of the table

**The five questions.** Every thing answers: what if I am knocked, blown on, made wet, tied to something, or left
alone? "Nothing" is an answer, but it is said in the declaration. So things work with things their makers never saw.

**What joins them.**
- Sound is led by a string somebody drew, from one thing to another. Only ends that fit light up while it is drawn.
  Sound that comes back round needs a delay and a bounded gain.
- Knocks go through the wood, wind goes through the air, and what falls, falls. These act by nearness, fade fast, and
  a cloth or one switch stops them. They never carry a track: tidying the table must not remix the song.
- Things that turn can be joined by a belt.

**Hearing.** A thing tied to the way out keeps its level wherever it stands. An untied thing sounds through the air.
The two microphones and any listening thing hear it later and more softly from farther away. Hold a string to hear what it carries.
A Harp answers the average of the other untied sources at its strings’ fundamentals. Each string loses part of
its vibration every sample and takes in at most that much from the room. At full HEARS the combined answer
returns at most three quarters of the strongest sound that arrived. A wired signal still drives the bridge directly.

**Water.** Choose Pour water on a thing to pour 20 grams there at the start of each round.
With the song stopped, setting or moving the pour wets the spot immediately.
The water stays over that spot when you move the thing. The highest solid beneath it gets wet.
Choose Stop pouring on the Table to clear the spot.

**Loose bodies.** Sixteen at most, in one small layer of the engine, stepped every 16 samples as the tape is. The first
crossing within a step is solved; ties go by a fixed order; mass, spin and speed are handed over once. Contacts that
sound are solved at the audio rate. What misses rolls on the floor and can be picked up.

**Time.** The song decides the events, physics what is between them. A thing bends its own physics slightly to land on
the beat, or says that it cannot. The start, the seed and the dated gestures are kept, with checkpoints for a jump in
the song, so what is heard live and what is exported are the same.
When the song plays into the next round, the movement starts again while the instruments and the room ring on.
A held key stays down. A fresh strike on the downbeat starts the voice again.
Looping back, seeking, playing from stopped or starting a new Table clears the sound first.

**Space.** The Tape Table's floor, rails, light and centimetres (ui/tape-room.js, ui/tape-studio.js). Nothing stands
in anything else; the nearest free place is shown while a thing is moved. Drag it by its foot; play it above. `0` or a
double tap shows everything; Back returns; far things are named pools of light; a quiet mark at the edge points to a
thing that sounds out of sight.

**Nothing goes through anything.** Two parts see to it, and the first has the last word.
- *The rule* (`ui/table/solid.js`) needs no library and runs in the page, a script and node alike. Each thing says what it is
  solid as. Whatever is added, moved, loaded or undone goes to the nearest free place. A cord is laid round what stands between
  its ends. A belt that something is in the way of comes off, and the tape stops a thing as a wall would.
- *The hand* (`ui/table/hands.js`) is Rapier, fetched when the Table is opened (1.65 MB gzipped, kept in `ui/lib/rapier`). While
  something is held it pushes what it meets, by weight: a fan shoves a drum, and no fan shoves a piano. It steps 1/120 s at a
  time, so the same shove ends the same. Until it has come, or without it, a drag goes by the rule alone.
- When the hand lets go, `tabletop.place` writes plain places through the rule, as one edit. A song holds no more than those, and
  plays the same without the library. A thing that was knocked over is stood up where it lies, for the engine has no lying down;
  the hand finds room for it before it stands up, leaving what it fell across in place.
- None of this is the sound's physics, which is `src/stellate88/table/World.h`, on the audio thread.

**What moves is what sounds.** A string is drawn as wide as it swings, a skin as far out as it is, a cage that rattles with its
highlights run together: all from what the engine reports. Silent, it is still. No wobble is made up for the picture.

**One look.** One warm lamp, one shader, a few materials (`ui/tape-materials.js`), and a small picture
of the room for what shines. It is dark where things touch, worked out from the same solids. Orange
means sound. No faces, no brands, nothing that is only decoration. Funny because it is true.

**On a phone.** 390 px wide is where it is designed: targets of 44 px, values above the thumb, 30 frames a second, 60
draw calls. Hidden or silent, it rests: two seconds after the last thing moved, no picture is drawn until something does. The
picture is drawn larger than it is shown, for smooth edges, and less so where the frames come slowly (`paced` in
`ui/tape-room.js`). The price in audio is declared and shown before a thing is added.

**In the song.** The table is a host on a track (`track.host`): an instrument whose notes go to one chosen thing, or an
effect that the track is played into. One edit for each drag, and every edit is a command.

**Wheels go aside together.** When something new is in the way of wheels that turn each other, the whole train makes room, and
stays in gear.

**In time.** While a clockwork or the tape goes by a clock of its own, a button at the top puts all of it on the song's
(`tabletop.inTime`), in one step. The first thing stood on a song with no table brings the table with it.

`node tools/rehearse.mjs table` plays the jobs people do here, with no page.

## A thing is one folder

    ui/table/things/fan/
      thing.spl     id, version, one sentence, size, weight, ends, settings, presets, price, the five answers
      look.js       its shape and handles, from the declared size; it reads state and keeps none
      page.json     its Synth Book record
    src/stellate88/table/Fan.h      only if SPL cannot say it, with the reason in the first line
    tests/table/fan.test.mjs        the five questions, energy, the same export twice and after a jump, silence is
                                    free, 390 px

A thing that reaches into another thing's folder is refused. Adding the hundredth is adding a folder.

## In this order

1. The table itself, by opening the Tape Table's room to other things, with the **fan** and the **ball** as its first
   guests: wind, falling, knocks and strings are then all there.
2. The **airbed**, the **harp** and **the drop**.
3. The **salt plate**, the **saw** and the **mug**.

The two effects, the two sketches and the loose screw do not wait for the table. Lost Property waits for Synth Book.

## Synth Book: one record for everything that sounds

At its centre are three things that define a sound, **each of which can be taken away while it plays**. The record
stands beside the SPL source and takes its settings and ranges from there.

    id          model/wind/clarinet
    sentence    A reed on a cylinder shut at one end.
    chain       makes, shapes, stands
    play        range, a riff of its own, how it wants to be played
    question    the one thing to listen for on this page
    defines     three of: what / listen / remove (which setting, to what) / then / measure (what must move, and which way)
    strange     a few states worth keeping, each to be heard at once
    relatives   and why
    history     who, where, when; the source, and how sure; what we inferred
    care        whose it is, and what is restricted
    computed    range, spectra, score against recordings, price

- A test takes each of the three away and checks that its measure moves as stated, at matched loudness, at three keys
  and two weights. A sweep of every setting then checks that the three are among the largest changes. If they are not,
  the page is wrong and the build says so.
- Everything that sounds and has no record is listed by name when the book is built.
- If the engine cannot play it, the page is silent. Nothing stands in for it.
- The 22 drawings that exist stay, as a view of the same records. The manual, the library's search, the help and Lost
  Property read the same records.
- Folders by family: `synth/`, `model/wind/`, `model/brass/`, `model/bowed/`, `model/plucked/`, `model/struck/`,
  `model/skin/`, `voice/`, `effect/`, `table/`.
