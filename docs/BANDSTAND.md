# The stage

An effect of the mix. Tracks, groups and single drums stand at places on a stage, and the place is heard: not only from which side a
sound comes, but how far away it is, off which walls it comes back, and the one room that everybody is in.

Mixer, **Stage**: the picture opens beside the strips (`ui/daw-stage.js`). On a phone it has the page to itself.

## Pan and stage are one number

**On the stage a strip's pan is its left and right.** There is no second one. Drag a track on the picture and its pan turns in the
mixer; turn the pan, by hand, by an LFO or by a line, and it walks on the picture. A strip that stands there has the stage's sign
before its pan. What a strip gets anew is one number, its **depth**, 0 at the front to 100 at the back.

- On the stage the pan is heard as a direction (level and time), and the plain balance of the strip is not used as well.
- Off the stage, or with the stage turned off, the pan is the balance that it always was. Nobody has to be moved back.
- A drum's place is its own pan and its kit's together, as they add up without a stage.

**Who can stand there** is what plays straight into the stage's place: the whole song, or one bus. A track in a group stands where its
group does, so the group is what is offered. A bus that is only sent to has no place. Who is not on it waits under the picture.

## What is heard

| | |
|---|---|
| Further back | softer, a little less than as 1 / r (`r^-0.7`: the back of a hall can still be followed); the treble that the air takes (more for each row than for the listener's own steps); narrower, and hard to a side no wider than stays on that side; a little later; more room against what comes straight |
| To a side | the bass a little softer at the far ear and the treble much; the bass later there, by up to 0.55 ms |
| The walls | one echo each from the left, the right and the back. One that comes later than about 50 ms would be heard as an echo, so it is soft and the room has its part |
| The room | one for all (`Reverb`), which gets a little less from who is near. It answers after the way to a wall (60 ms at most), has little under 170 Hz and over 5 kHz, and gets less the longer it rings |

A quarter of the way in (depth 25) a sound is as loud as it was, so that is where everybody comes on.

Between the ears the lateness is made by two all-pass filters and not by two delays, so the mix can be added to mono.

**Settings** of the whole: Size (4 to 42 m wide), Walls (how much they give back), Listener (from right in front to far back), Amount (at 0 every strip
is as its pan alone) and Level (12 dB each way).

**As loud as it was.** Places take level away, so the first Stage and each preset set the Level, by the faders and the places (`levelled`,
`ui/os/app/stage.js`) and never by what plays: it holds still, and a drag after it is heard as nearer or further. Samba, waltz and gamelan
stay within 0.7 LU of the plain song by every preset, and 54 of 56 mixes of eight songs within 1; the other two, a loud kit at the back,
come 1.1 and 1.3 LU softer. `tests/stage-loudness.test.mjs` holds three songs to it, and `node tools/stage_takes.mjs OUT` writes takes to listen to.

## What moves it

Pan and depth of every strip and the five settings take LFOs, envelopes, the wheel and lines, as other settings of the mix do:
`DEPTH`, `PAD n DEPTH`, `BUS A DEPTH`, `STAGE SIZE`, `STAGE WALLS`, `STAGE LISTENER`, `STAGE MIX`, `STAGE LEVEL`. What belongs to no track is moved by
the chosen track's movers. On the picture the icon is where a hand put it, the patch round it is as far as it is taken, and the
small disc is where it is now.

Nothing jumps. Places are smoothed over 15 ms, and a delay glides no faster than 0.02 samples a sample, so who runs to the
back drops by a third of a semitone at most. The lateness of the back is a third of the true one, for the players' sake.

## Commands

`stage.on`, `stage.bus`, `stage.size`, `stage.walls`, `stage.ear`, `stage.mix`, `stage.level`, `stage.place`, `stage.depth`, `stage.leave`, `stage.preset`
(`ui/os/app/stage.js`). The presets are content: `ui/spl/rooms/stages.spl`. In the song: `stage`, and `depth` on a track, a bus or a drum's strip.

## Its cost

`src/stellate88/Stage.h`. On one x86 core of a shared machine a strip takes 23 to 31 ns a sample at rest and 42 to 66 while it
moves, and the room 75 to 155. So 24 tracks and the room are 3 to 4.3 % of that core, and 5 to 8.3 % with all of them moving. A
song without a stage pays nothing. It has not been measured on a phone. `build/clang/s88stage` measures it.

## What it does not do

- The room and nothing else of it goes into the mix or the stage's bus: a stem of one track has its place and its walls, and no room.
- A sound's own place (PLACE) is not heard while its track, or a drum of its kit, stands on the stage.
- A frozen or bounced track is printed with no place and stands where it stood: its pan and depth, and their lines, stay live. An LFO or
  an envelope of the track itself on its depth or on a setting of the stage stops while it is frozen; one on its pan is in the print.
- A kit whose drums stand at places of their own can't be frozen or bounced: a print is one sound. A frozen kit thaws when they come on.
- Undo of the very first Stage while the song plays takes its parts away at once, and cuts what the room still holds.

![The stage beside the strips](bandstand/mixer-1440.jpg)

![On a phone](bandstand/phone-390.jpg)
