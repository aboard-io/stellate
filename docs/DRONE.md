# The Drone Lab

Four voices that sound without end, twelve LFOs, a circle of feedback, and two trays of inserts: a voice's own, before it is put in the room, and everybody's, after.
The page is `ui/drone-lab.js` (`#/open/lab/drone`), its settings `ui/drone-voices.js`, the kinds `ui/spl/rooms/drones.spl` (made whole in `ui/drone-kinds.js`), the tunings
`ui/spl/rooms/tunings.spl` (`ui/drone-tunings.js`), its styles in `ui/kit/labs.css`, the instrument `src/stellate88/Drone.cpp`.

## Where it lives

One track, whose first insert is a USER insert with a `drone`: the page's whole state, as JSON text. The track's newest note is the
root and its gate. As a studio on a track (`ui/os/core/host-studios.js`) it is one part and keeps two of the track's own inserts
after it. A value moved on the page is `setValues` on that text: the engine reads it off the audio thread and glides to it.

On its own page it is the song's lab: `song.labs.drone`, the same state, which the song's tracks do not play until it is kept on one
(KEEP IN SONG, `drone.keep`). Commands change it, in the song or on a track (`t`), and the page only draws and runs them:

| File | What it has |
|---|---|
| `ui/os/core/lab-store.js` | What every lab shares: where its state is, a setting by its name, a hand's change found again as commands |
| `ui/os/core/lab-drone.js` | The drone's settings and what can be done to it |
| `ui/os/app/lab-drone.js` | Its commands: `drone.set` and `drone.choose` for every control, `drone.use`, `drone.tie`, `drone.insert`, `drone.go` and the rest |
| `ui/os/core/drone-player.js` | Its sound while it is on no track: an engine of its own, which follows the song's drone |

Undo is the song's. A sound saved by name is an instrument like any other (`S88Hosts.saveState`), so a track can have it too; its
`preset` is `own:NAME`. The plug-in's page has no song and no commands: it is given the state and runs the same acts on it.

## The state

    { preset, root, oct, tuning, glide, drive, space, level, feed, spread, bank: [13],
      delay:   { time, div, feedback, tone, mix },
      orbit:   { for, speed, doppler },                    for: PHONES or SPEAKERS
      voices:  [{ cube, x, y, z, ratio, fine, level, pan, noise, color, mute, solo,
                  orbit, size, stretch, turn, tilt, period, start, back }] x 4,
      lfos:    [{ shape, rate, div, depth, phase, table, x, y, z }] x 12,
      modules: [{ kind, tune, tone, level }] x 8,
      inserts: [{ id, type, on, p }],                      ids 1 to 8 a voice's own (gear: 1 to 4), 9 to 16 everybody's
      routes:  [{ lfo, to, amt }],                         an LFO on a control
      ties:    [{ from, to, amt }],                        a line in the feedback circle: v1..v4, f1..f8
      wires:   [{ from, to, amt }],                        sound: v1..v4, fb, i1..i16, p1..p4, bank, into i.., p.., bank, out
      weight, secs, stops: { A..D: a state },              how it changes (below); stops are the page's, the engine never sees them
      travel:  { to, secs, n, at, hold, from: a state } }  the move it is on, or null

`ratio` is a place in the tuning's list of pitches. A control (`D.control`) has a `show` and a `read`, its inverse: what is typed is what
the readout shows, in its unit (`3/2`, `702 ct`, `90 s`, `1:30`, `0.5 Hz`, `L30`). The page fills in whatever is missing (`S88DroneVoices.state`).

## What an LFO can move

Everything with an id: `v1.ratio`, `f3.tune`, `lfo4.rate`, `bank.5`, `drive`, `delay.time`, `i2.p1`, `i2.mix`, a feedback line `v1>f2`, a wire
`v1:i2`. An amount is a share of the control's whole range at the LFO's peak. Each voice hears its own copy of every LFO, `spread`
degrees behind the voice before; what belongs to no voice hears the first voice's.

## Feedback

Twelve places in a circle, the voices and eight modules, with a line from any to any. Each line is heard one sample late. What
reaches a module loses its offset and is bent under full scale, x / sqrt(1 + x^2), then goes through the module (STRING, HOWL, ECHO,
FOLD, SHIFT, RING, BREATH), which gives back no more than it is given. What reaches a voice bends its phase. A module's LEVEL is how
much of it is heard, as the source `fb`. FEEDBACK scales every line; 80 is as drawn.

## Inserts

The order: a voice, its own inserts, its place (`p1`..`p4`: its level, and its pan or its orbit), the filter bank, the shared
inserts, the delay, the hall, DRIVE, LEVEL, the limit. A voice is placed after its own effects because an effect over sounds that
already have a place smears what tells the ears where they are; and its level comes after them, so LEVEL does not change how hard they
are driven. Sound that is not wired goes onward: a voice and its inserts to its place, the places and the feedback into the bank, the
bank and the shared inserts to OUT. `D.joins` says which wires can be: from before the room to after it only through a place. A voice's
own inserts can run into another's; the shared ones can run back into one another, which is a loop with a short delay.

The bank is LOW and twelve bands from 125 Hz to 5.6 kHz, half an octave apart, each a band-pass of Q 3.2, added up. LOW is six more of
the same (15.6 to 88 Hz) under one fader, not a low-pass: a low-pass beside these bands is half a turn out of step with them where they meet, and leaves a hole of
10 dB there. So a flat bank is flat within about a decibel from 16 Hz to 5 kHz, and it falls above: -3 dB at 8 kHz, -10 at 12. DRIVE is last, after the
delay and the hall and before LEVEL and the limit, so it holds the whole mix together. OUT lets go of any offset, before its limit and after, under 2 Hz: 16 Hz loses 0.1 dB.

## Orbits

With `orbit` on, a voice goes round the listener's head and its pan is not used. Its way is an ellipse with the head at one focus:
`size` is the long half (0.5 to 6 m), `stretch` the eccentricity (0 to 0.95), `turn` where the far end lies (0 ahead, 90 to the right),
`tilt` how far the plane leans, `period` the time of one turn (0.5 s to 5 minutes), `back` the other way round. It moves as Kepler has
it, fast when near and slow when far. `orbit.speed` scales all four, 50 as they are, a doubling each 12.5.

The place goes through PLACE's head (`Spatial.h`): the delay and shadow between the ears, dull behind, quieter with distance. For
headphones, each ear also has its own distance, so a voice that comes close is louder in that ear at every pitch. `orbit.doppler` is
how much of the true Doppler shift is heard, up to three times. It is never nearer than 0.2 m. Going in or out of orbit, or from
headphones to speakers, is a fade. The feedback circle hears the voice as it was before all this. Mono bass on the
Main strip brings what is under 120 Hz to the middle, and leaves the side of the rest.

## The delay

On everything that leaves, before the hall. A line a side, up to 6 s, each side's feedback into the other. `time` is 0 to 100 for
20 ms to 6 s, or `div` is a division of the bar (`LFO_DIVS`; one too long is halved until it fits). The time slides, by at most 3/4 of
a second a second, so what is in the line bends in pitch and does not click. FEEDBACK at its most gives back 0.96, less once the key is
let go; the loop is bent under full scale and loses its lowest end, so it stays bounded. The engine's own echoes move their time in
steps, which is why it is not one of them.

## Changing slowly, and Travel

`weight` is how many seconds a change takes, whoever makes it: a knob, a cable, a program. 0 is at once. The note keeps GLIDE for itself.

Travel moves from one state to another in 1 second to 4 hours. The state is always where the move is going; `travel.from` is where it came
from, `n` tells one move from the next. The engine keeps the time, so a hidden page does not stop it. A move told while the drone sounds
starts from whatever is sounding, so it can turn back or go to a third state from anywhere. Told of one as a note begins, the engine
starts at `from`, `at` of the way along: a song keeps `at` 0, so its note makes the move, and an export makes the same one. After a
move, STAY HERE (`D.stay`) drops `travel`, and then a song's note begins on the state itself. A new sound in the lab's place ends the
move too.

- A number goes from one end to the other, slow at both. A pitch goes by equal steps of pitch, across tunings too. A sound line goes by
  loudness, so what leaves one place and arrives at another adds up. A cable at one end only fades. An angle takes the short way.
- A state on another note takes the note there with it, in the time of the move and not of GLIDE.
- What has no middle: a voice's cube, a feedback module's kind, an insert (its type, kind, ON, or a knob that is a list), the order of
  the inserts, an LFO's shape or table or its beat, an orbit turned on or off or round. If any differs, two of the instrument sound,
  up to the delay, and one fades into the other. Everything they have alike has the same numbers and phases in both, and still moves.
  The level is held to what lies between the two. Mute and solo are levels, and fade.
- A third such state while two sound: the fainter goes first, in at most half a second, and then the change begins.
- A control moved during a move goes where it is put (over the weight), and the rest travels on. What is put in with no middle, such as
  an insert, is heard as far as the move has come.

On this machine a drone with two inserts costs 2% of a core, and 3.5% while two sound. `D.between(a, b, x)` is the same
move worked out as a state, for STORE, GO BACK and STAY HERE in the middle of one; a thing with no middle is the nearer end's. In the
song and in SPL the knobs are `weight`, `travel.to` (0 none, 1 to 4 for A to D), `travel.time` in seconds and `travel.store`.

Not done, and nearer now: a root in Hz (the engine's note is already a number of octaves), a list of ratios of one's own (the engine takes
any list as `ratios`; `D.ratioOf` reads one), and a feedback module's TUNE that follows the tuning.

## The pulse

A clock for all four voices, and a wheel of pegs for each. In the state: `pulse` `{rate, div, soft, swing}` (0..100 is 5 to 300
ticks a minute; `div` keeps the song's time instead) and for each voice `holes` (1 to 16), `pegs` (their heights, 0..100), `shut`
(how far the damper closes the voice) and `fall` (20 ms to 6 s). A tick moves every wheel on by one hole, so wheels of 5, 7 and 8
drift against each other. A peg opens its voice as high as the peg is. With `shut` at 0 a voice sounds on, as it always has.
`D.peg` puts one in or takes it out: the first lowers the damper, and without any it lifts. It is ahead of the feedback circle, so
what rings there is struck by it. The weight does not slow it: a peg answers at once. The count begins with the note. Lanes and scripts have `pulse.rate`, `v1.shut`, `v1.peg1` and so on.

## The machine

`ui/drone-machine.js` is the same state drawn as a line cut from an old textbook, black on white, chosen by PANEL or MACHINE at the top of the page (kept in the
browser, not in the sound). Its file's head says what each part stands for, and that of `ui/drone-desk.js` the parts that stand beside the wheels. What to keep when changing it:

- It holds no sound of its own: everything is read from the state (`shown`, which is on its way during a move) and from what the engine reports, and written to the state.
- No greys, gradients or colour: shade is ruled lines that swell and thin (`S88Engrave` in `ui/drone-tubes.js`). The light is fixed. A wheel turns under its shading.
- The seismograph stands where the panel has a voice's cube: the same `cube`, `x`, `y`, `z`. The hand pulls the line and `nearest` finds the place in the set whose wave comes closest to it, so the line goes near the hand, not always to it. A wave of one's own cannot be drawn: the engine plays only what is in the sets.
- The tubes are the engine's order: one from each wheel, through its own effects, into the room; one out of the room, through the bank and the effects for all, to the drive, the level and the horn. The echo and the hall are heard between the last effect and the drive, though they are drawn as the room. The four are nested (`lanes`), so none crosses another when the wheels change places. Each effect is a length of its tube with a drawing of its own, in `FX` in `ui/drone-tubes.js`. A new kind of effect needs one; without it a plain tube is drawn. Wires that leave the line are thin tubes behind it, and an effect nothing feeds is marked loose.
- A solid part is where the sound is, a dashed one where it is headed (`ghost`). The dashed one follows the hand at once, however heavy the weight.
- `D.through` puts a new effect in the way of the sound, `D.without` takes it out and joins the ends, and `D.carry` moves one, with its settings and what moves them, between a voice's own (`D.branch`) and the shared.
- A voice put down in the room is `orbit: 1, still: 1`. Let go while moving, it is no longer still.
- Everything the hand can take is in `grasp`, with the words that describe it. The desk's parts put theirs in `m.hits` as they are drawn. A part has a slider for the keyboard in `keys`.
- Wheels in mesh share a rim speed. The disc inside is the rhythm and turns on its own.
- `arrange` is each wheel's angle from the one before: only the drawing, saved with the sound.
- LFOs, feedback modules, the tuning, the effects' own knobs and the echo's feedback and tone are on the panel only.

## Checks

- `tests/s88drone.cpp`: pitch, glides, lines, orbits, colours of noise, trays, travel and weight, and random patches that must stay finite and bounded. `s88drone
  wild 60` runs only those; build it with the address and undefined-behaviour checks when the instrument changes.
- `tests/drone-lab.test.mjs`: every kind between -23 and -17.5 LUFS and under the limiter; the tunings' examples; every connection heard.
- `tests/browser/labs.mjs`: the page, by drag, tap and keyboard. `tests/browser/drone-machine.mjs`: the machine, each part by hand, and that it beats in time.
