# The desk in the Room, and the machines beside it

The Room lets you mix an arrangement from a 3D desk. Each strip controls a track or bus, and each effect insert appears as a separate machine. The design below dates from 28 December 2026. See [Built](#built) for the implementation and its limits.

## What it is

- The desk sends the same commands as the mixer, including `track.level`, `track.eq`, `bus.send` and `insert.bypass`. A turn creates one undo step. The mixer owns the state.
- Each insert has its own controls, settings and lamps. Two Delaylab inserts appear as two machines.
- Moving a case leaves the mix unchanged. Neither the desk nor the machines emit sound into the Room microphones.

## Like with like

Read a strip from the bottom up. Start at the fader and meter, then move through mute and solo, pan and width, sends in bus colors, low cut and EQ, insert lamps and output routing. Each EQ band has a knob with its frequency beside it. The same row serves the same purpose on every strip.

The proposed layout puts tracks in song order, followed by buses and a master section with loudness meters and listening controls. It groups machines by signal flow from drive through filter, dynamics, EQ, modulation, pitch, delay and reverb. Selecting a track lights the machines for its inserts.

## One maker

`S88SynthLook.make` builds the desk and effect cases from the same descriptions used for synthesizers. Each description lists plates, dials, sliders, switches, lamps, screens and lettering.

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

The built desk has 13 cm fader travel, blank panels over vacant bays and the master between two banks of strips. Machines follow signal order from left to right, with Beatlab last.

A machine follows its insert by owner (track, pad, bus or master), slot and lab type. Move an insert and the machine follows it. Remove the insert and the machine disappears in the same undo step. To move a case without changing keyboard focus, select the case itself.

### What stays on the mixer page

- Each drum opens a nested strip. Its `pad.level`, `pad.pan`, `pad.mute`, `pad.solo`, `pad.send`, `pad.out` and pad inserts stay there to keep a kit in one bay. MIDI To routes notes before audio.
- Add bus, bus name, colour, order and removal, add effect, `insert.remove`, add or remove send, and the channel menus edit the layout. The desk has a send to every legal destination. Each send has a Pre switch. Longer insert chains keep bypass lamps and leave wet levels to the page beyond four inserts per strip or eight on the master.
- Open channel, Devices, Bench, Stage, Console, Show inserts, Show sends, phone strip navigation and Back switch views. Balance for me and `mix.abForget` replace a mix or its reference, so stay in the menu.
- Lab faces carry the four main settings, Mix, routing, every permanent part and four recalls. The modulation matrix, clocks, step and tuning editors, advanced settings and full preset list need the lab editor.
