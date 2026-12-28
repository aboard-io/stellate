# The desk in the Room, and the machines beside it

Plan, 28 December 2026. The arrangement plays in the Room; its channels come together at a large mixing desk, and each effect lab is a machine
with knobs and lamps, standing at the desk.

## What it is

- The desk is the song's mixer, seen as an object. A strip is a track or a bus. Every fader, knob and button is one of the mixer's own
  commands (`track.level`, `track.eq`, `bus.send`, `insert.bypass` ...). There is no second mixer, no new state, and a turn is one step of undo.
- A machine is one insert of the song: its lab, its settings, its lamps. Two Delaylabs in the song are two machines.
- Neither changes the sound. They have no place among the microphones, and are not heard.

## Like with like

From the bottom of a strip, as the hand meets it: fader and meter; mute, solo; pan and width; sends, each in its bus's colour; low cut and EQ, a knob
a band and its frequency beside it; inserts, one lamp each; where it goes. Strips stand as the tracks stand in the song, then the buses, then the master with the
loudness meters and the listening controls. The same row does the same job on every strip.
The machines stand in the order of the sound: drive, filter, dynamics, EQ, modulation, pitch, delay, reverb. A track's inserts light their machine when the track is chosen.

## One maker

`S88SynthLook.make` builds a body out of plates, dials, sliders, switches, lamps, screens and lettering, which are data. The desk and the machines are such data:

- `ui/room/desk.js`: the song to plates. A control has `command` and `args` where a synth's has `param`.
- `ui/room/machine.js`: a lab's face and parts (from the SPL labs) to plates.
- The hand (`ui/room/synth-hand.js`) runs `command` where there is one.
- Lamps and meters read what the page's mixer reads. No new traffic from the engine.

So a new lab has a machine, and a new strip control its knob, with no drawing by hand.

## Size

Life size: a strip 4 cm wide, 24 of them in a frame of 1.2 m with the middle section, 90 cm deep, its top leaning to the hands. More tracks widen it in buckets of eight, to 48; beyond that it pages, a bank at a time, by a command.
On a phone, tap a strip or lab module to come close enough for 44 px targets. Tap outside to step back. Room focus offers the cabinets, then the strips and their controls.

## Order of work

1. The desk's body from any song, with live faders, meters and lamps. Mute, solo, level, pan by hand.
2. EQ, sends, inserts, buses, master.
3. The machine maker, with Delaylab first; then the other eight.
4. In `stand.all`: a place for the desk in front of the players, the machines at its two sides.

## What is checked

- Every control of the page's mixer is on the desk, or is named here with a reason (a test compares the two lists).
- A turn in the Room and the same turn in the mixer leave the same song.
- The song sounds bit for bit the same with a desk in the Room and without.
- 48 strips and nine machines: no more than 25 draw calls beyond a synth's, and a frame at rest costs nothing.
- Pictures at desk and phone size, near and far, read by a person's eye and by two other models.

## Built

A 13 cm throw, vacant bays blanked off, the master between the two banks and machines in signal order from left to right, Beatlab last. Each follows a socket (track, pad, bus or master, slot and lab type). Moving an insert carries its machine with it. Removing the insert takes the machine away in the same undo step. Pick the case to move it without changing who plays the keyboard.

### What stays on the mixer page

- Each drum opens a nested strip. Its `pad.level`, `pad.pan`, `pad.mute`, `pad.solo`, `pad.send`, `pad.out` and pad inserts stay there to keep a kit in one bay. MIDI To routes notes before audio.
- Add bus, bus name, colour, order and removal, add effect, `insert.remove`, add or remove send, and the channel menus edit the layout. The desk has a send to every legal destination. Each send has a Pre switch. Longer insert chains keep bypass lamps and leave wet levels to the page beyond four inserts per strip or eight on the master.
- Open channel, Devices, Bench, Stage, Console, Show inserts, Show sends, phone strip navigation and Back switch views. Balance for me and `mix.abForget` replace a mix or its reference, so stay in the menu.
- Lab faces carry the four main settings, Mix, routing, every permanent part and four recalls. The modulation matrix, clocks, step and tuning editors, advanced settings and full preset list need the lab editor.
