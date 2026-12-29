# The desk in the Room, and the machines beside it

The arrangement plays in the Room. Its channels come together at a mixing desk.
Each effect lab can stand beside it as a machine with knobs and lamps.

## What it is

- The desk is the song's mixer, seen as an object. A strip is a track or a bus. Every fader, knob and button is one of the mixer's own
  commands (`track.level`, `track.eq`, `bus.send`, `insert.bypass` ...). There is no second mixer, no new state, and a turn is one step of undo.
- A machine is one insert of the song: its lab, its settings, its lamps. Two Delaylabs in the song are two machines.
- The cases make no sound. Adding a new lab patches a real mixer insert.
  Standing an existing insert at the desk leaves its audio path alone.

## Add and take

Add → Machines lists every effect in `S88.LABS`, followed by the song's
unplaced lab inserts with their channel and slot. You can have several of
the same type. The two ways to place a machine are

```js
S88C.exec('room.add', {kind:'machine', lab:'DELAYLAB', x:120, y:80})
S88C.exec('room.add', {kind:'machine', insert:'t0.0.FUZZLAB', x:200, y:80})
```

The first command finds the bus named Room or makes one at unity. It appends
the lab with the same settings and Mix as a new mixer insert. The tabletop
carries the room microphones. Each player has a separate close pickup or
speaker strip. All these strips use the Room bus as their output. A parallel
send from one of them into that same path would double it, so it is cleared.
A newly seated player joins the same path. Other tracks keep their routing.

The tabletop's former bus follows Room. If that would create a loop the
command explains why and leaves the song alone. So do the limits on buses,
the effects budget, the number of things and the track needed for a new Room.
Machines process the signal in insert order, regardless of floor position.

The second command stands an existing insert. `room.take` removes a Room
bus insert with its case, closes the gap and moves later socket addresses with
their inserts. The bus stays. For other channels only the case goes away.
An add or take is one undo step, including any routing or track changes.

## Like with like

From the bottom of a strip, as the hand meets it: fader and meter; mute, solo; pan and width; sends, each in its bus's colour; low cut and EQ, a knob
a band and its frequency beside it; inserts, one lamp each; where it goes. Strips stand as the tracks stand in the song, then the buses, then the master with the
loudness meters and the listening controls. The same row does the same job on every strip.
When seating an arrangement, the desk groups existing machines by drive, filter, dynamics, EQ, modulation, pitch, delay, reverb and beat. A track's inserts light their machine when the track is chosen.

## One maker

`S88SynthLook.make` builds the desk and effect cases from the same descriptions used for synthesizers. Each description lists plates, dials, sliders, switches, lamps, screens and lettering.

- `ui/room/desk.js`: the song to plates. A control has `command` and `args` where a synth's has `param`.
- `ui/room/machine.js`: a lab's face and parts (from the SPL labs) to plates.
- The hand (`ui/room/synth-hand.js`) runs `command` where there is one.
- Lamps and meters read what the page's mixer reads. No new traffic from the engine.

The lower panel carries power, four main controls, Mix, four recall keys,
routing, the permanent parts in lettered columns and four LFOs. The recalls
use the editor's miniature plots. Each LFO uses the lab oscillator settings
and the shared modulation chip wave, with a moving phase marker.

The head above the panel depends on the kind of lab. Delaylab has exposed
tape reels, Verblab a spring tank and Fuzzlab four glass tubes. Filterlab
sweeps across a bank of columns. Limitlab drives a needle. Freqlab lights
two banks of band indicators. Modlab has opposed phase wheels, Pitchlab a
rotary head and Beatlab stepped cam lights. They use the channel peak and
lab settings. These are visual indicators, not separate spectrum or gain
reduction measurements. With no signal, the moving parts hold still.

Photograph the cases with `node tools/shelf_thumbs.mjs '^machine-'`.
This stages each one in the Room and frames it with `room.look`. The
drawer uses `ui/kit/shelf/machine-TYPE.webp`. While a photo is loading,
the actual model can stand in for it.

## Size

Life size: a strip 4 cm wide, 24 of them in a frame of 1.2 m with the middle section, 90 cm deep, its top leaning to the hands. More tracks widen it in buckets of eight, to 48; beyond that it pages, a bank at a time, by a command.
On a phone, tap a strip or lab module to come close enough for 44 px targets. Tap outside to step back. Room focus offers the cabinets, then the strips and their controls.

## Checks

- `tests/room/labroom.test.mjs` covers the mixer path, refusals, undo,
  reopening the song and stereo engine renders with the machines on and off.
- `tests/room/desk.test.mjs` exercises the hand, commands, labels, touch
  areas, signal indicators, outlines, draw batches and uploads at rest.
- `tests/room/hud.test.mjs` checks the drawer at desk and phone sizes.

## Built

The built desk has 13 cm fader travel, blank panels over vacant bays and the master between two banks of strips. Machines follow signal order from left to right, with Beatlab last.

A machine follows its insert by owner (track, pad, bus or master), slot and lab type. Move an insert and the machine follows it. Remove the insert and the machine disappears in the same undo step. To move a case without changing keyboard focus, select the case itself.

### What stays on the mixer page

- Each drum opens a nested strip. Its `pad.level`, `pad.pan`, `pad.mute`, `pad.solo`, `pad.send`, `pad.out` and pad inserts stay there to keep a kit in one bay. MIDI To routes notes before audio.
- Add bus, bus name, colour, order and removal, add effect, `insert.remove`, add or remove send, and the channel menus edit the layout. The desk has a send to every legal destination. Each send has a Pre switch. Longer insert chains keep bypass lamps and leave wet levels to the page beyond four inserts per strip or eight on the master.
- Open channel, Devices, Bench, Stage, Console, Show inserts, Show sends, phone strip navigation and Back switch views. Balance for me and `mix.abForget` replace a mix or its reference, so stay in the menu.
- Lab faces carry the four main settings, Mix, routing, every permanent part, four LFOs and four recalls. The modulation matrix, clocks, step and tuning editors, advanced settings and full preset list need the lab editor.
