# The room library

<!-- reference -->

A ROOM: a curated studio. It chooses its instruments and effects (a SETUP script run on a fresh song), a SURFACE.

```text
use "room"
```

Table: Functions of room

| Function | What it does |
| --- | --- |
| [`cable`](#cable) | Plug a cable from an output to an input, by faceplate names: cable("OSC 1 SAW", "LADDER IN"). |
| [`uncable`](#uncable) | Pull the cable out of an input: uncable("LADDER IN"). |
| [`turn`](#turn) | Set a knob on a module: turn("LADDER", "CUTOFF", 3). |
| [`tune`](#tune) | Lay a tuning on the song, by name (EQUAL, JUST, PYTHAGOREAN, MEANTONE, RAST, BAYATI, SHUR, HOMAYUN, CHAHARGAH, SLENDRO, PELOG, 19 EQUAL, 24 EQUAL): tune("RAST"). |
| [`hold`](#hold) | Hold a key for MS milliseconds (a MIDI note number). |
| [`listen`](#listen) | Play the room's pattern for MS milliseconds. |
| [`passage`](#passage) | Start one transport block before a musical measure, counting repeats. |
| [`note`](#note) | Say something while the demonstration runs. |
| [`setstep`](#setstep) | Put note N on step S (0 is the first), or a rest when N is 0. |
| [`slideon`](#slideon) | Slide into step S from the note before it. |
| [`accenton`](#accenton) | Accent step S: struck harder, the filter opened further. |
| [`slides`](#slides) | The pattern has at least N slides. |
| [`accents`](#accents) | The pattern has at least N accents. |
| [`changed`](#changed) | The pattern differs from where the step began in at least N steps (a note, a rest, a slide or an accent). |
| [`hear`](#hear) | Only these members play, the rest muted: hear([0, 1]) is the drums and the bass. |
| [`tempo`](#tempo) | Set the tempo, in beats a minute. |
| [`swing`](#swing) | Set the swing: 50 straight, 66 a triplet shuffle. |
| [`another`](#another) | The band writes another song from the same genre, at the next seed, and plays it: a new example (yours stays). |
| [`example`](#example) | Hear the band's own song for MS milliseconds, every part; then yours comes back. |
| [`write`](#write) | Write the band's PART (0 drums, 1 bass, 2 keys, 3 lead) of SECTION ("CHORUS") into yours, to show how, and play it. |
| [`patched`](#patched) | A cable from FROM into TO, by faceplate names. |
| [`unpatched`](#unpatched) |  |
| [`turned`](#turned) | A knob turned past a value: turned("LADDER", "CUTOFF", "below", 4). |
| [`played`](#played) | N keys played, or the pattern played, since the step began. |
| [`listened`](#listened) | The room's music heard for SECS seconds in this step: a step of listening, done when it has been heard. |
| [`tuned`](#tuned) | The song is in the tuning NAME. |
| [`hearing`](#hearing) | Only these members play: hearing([0]) is the drums alone. |
| [`faster`](#faster) | The tempo above BPM. |
| [`slower`](#slower) | The tempo below BPM. |
| [`swung`](#swung) | The swing past a value: swung("below", 53). |
| [`fits`](#fits) | Your PART of SECTION fits the genre's rules: its kicks where the genre puts them, its notes in the scale... |
| [`ran`](#ran) | You used a command since the step began: ran("room.another"). |
| [`passes`](#passes) | A counterpoint course's phase passes its check (Fux). |
| [`both`](#both) | All of a list of checks: both(patched(...), turned(...)). |
| [`together`](#together) | A choice heard as a chord: its tones together, in semitones from a root the room picks each time. |
| [`oneafter`](#oneafter) | A choice heard as a line: its tones one after another. |
| [`drumhit`](#drumhit) | A choice heard as one drum: the kit's pad (0 KICK, 1 SNARE, 2 CLAP, 3 HAT, 4 OPEN, 5 TOM, 6 RIM, 7 BELL). |
| [`hearchoices`](#hearchoices) | SHOW: each choice played once, named. |
| [`heard`](#heard) | Done when you have picked right N times. |
| [`earstep`](#earstep) | A listening step: the choices shown once, then questions until NEED are right. |
| [`fader`](#fader) | Set a track's fader (0 to 100), its pan (-100 left to 100 right), or its send to the reverb (0 to 100). |
| [`panto`](#panto) |  |
| [`spacing`](#spacing) |  |
| [`slowly`](#slowly) | SHOW: the step's own control moved slowly to VALUE, the song playing. |
| [`between`](#between) | Done when track T's fader is between LO and HI. |
| [`under`](#under) | Done when track T sits under track REF: its fader LO to HI below REF's. |
| [`panned`](#panned) | Done when track T is panned at least AMOUNT, either way. |
| [`spaced`](#spaced) | Done when track T's reverb send is between LO and HI. |
| [`mixstep`](#mixstep) | A mixing step: one CONTROL ("level", "pan" or "send") of track T, shown moved to TO, then yours. |
| [`spin`](#spin) | ---- the DJ decks: two records, A playing and B coming in (the "dj" surface) how a step finds the decks. |
| [`cued`](#cued) | Stopped, at the record's first beat. |
| [`pitched`](#pitched) | The record's speed, in per cent (the pitch fader: -8 to 8). |
| [`tempomatched`](#tempomatched) | The record's tempo set to the other deck's. |
| [`offbeat`](#offbeat) | The record put BEATS from the other deck's beat (0 on it; -0.25 a quarter of a beat behind). |
| [`lowcut`](#lowcut) | The record's LOW, in dB (0 full; -26 gone). |
| [`crossfader`](#crossfader) | The crossfader: 0 all A, 100 all B. |
| [`djshow`](#djshow) | SHOW: the room does it once. |
| [`spinning`](#spinning) | Done when deck K is playing. |
| [`ontheone`](#ontheone) | Done when B came in on the one: its bar within TOL beats of A's. |
| [`locked`](#locked) | Done when the two beats are within TOL of a beat of each other. |
| [`sametempo`](#sametempo) | Done when the two tempos are within TOL BPM. |
| [`lowat`](#lowat) | Done when deck K's LOW is between LO and HI dB. |
| [`crossed`](#crossed) | Done when the crossfader has gone from A to B, taking BEATS or more. |
| [`djstep`](#djstep) | A DJ step: the CONTROLS it shows ("play0" "play1" "nudge1" "pitch1" "low0" "low1" "xf"), how the decks stand (SET), what the room shows, and what done is (every one of CHECKS). |
| [`tapeshow`](#tapeshow) | ---- the tape: a phrase on a strip of tape, going round (the "tape" surface) SHOW: the room does it once. |
| [`atspeed`](#atspeed) | Done when the speed is between LO and HI (1 as recorded, 0.5 half, 2 double), held a moment. |
| [`backwards`](#backwards) | Done when the tape runs backwards, held a moment. |
| [`cutout`](#cutout) | Done when a piece has been taken off the tape. |
| [`spliced`](#spliced) | Done when a piece has been spliced in at another place. |
| [`looped`](#looped) | Done when the tape goes round a loop of LO to HI seconds. |
| [`drifting`](#drifting) | Done when a second loop, of another length, has drifted against the first for SECS seconds. |
| [`headmoved`](#headmoved) | Done when the record head has moved along the tape (the echo's delay). |
| [`feedingback`](#feedingback) | Done when FEEDBACK is at AMOUNT or over (1 runs away), held a moment. |
| [`worn`](#worn) | Done when the tape has had a little WEAR, then a lot. |
| [`overdubbed`](#overdubbed) | Done when N passes at another speed, or backwards, were recorded over the tape. |
| [`tapestep`](#tapestep) | A tape step: the CONTROLS it lights ("speed" "reverse" "feedback" "gap" "wear" "record" "tools"), how the tape stands (SET: fresh, speed, reverse, feedback, gap, wear, tool, cuts, loop, second), what the room shows, and what done is (every one of CHECKS). |
| [`tapelisten`](#tapelisten) | A tape step of listening: done when the tape has gone round for SECS seconds, then a big NEXT. |
| [`tapehear`](#tapehear) | A tape step that is done, then heard: when CHECKS are met it says GOOD and waits for a big NEXT. |
| [`progression`](#progression) | SHOW: these four chords put in and played. |
| [`chordstep`](#chordstep) | A chord step: find WANT, four numerals ("" any chord); ENDS, if not empty, the numerals the fourth may be. |
| [`cubeshow`](#cubeshow) | SHOW: the room moves the cube once while you watch: "glide" (the point corner to corner), "wander" (a path drawn), "wrap" (X a circle), "step" (the nearest wave alone), "lfo" (an LFO's shape swept), "walk" (chords a move apart), "sweep" (hits added), "ticks" (the chip sets the point). |
| [`point_moved`](#point-moved) | Done when the point has moved N (X, Y and Z added up, 0..127 each). |
| [`path_drawn`](#path-drawn) | Done when the sound's point walks a path of N places or more. |
| [`axis_wrapped`](#axis-wrapped) | Done when an axis is a circle. |
| [`read_stepped`](#read-stepped) | Done when the cube is read a frame at a time. |
| [`lfo_bent`](#lfo-bent) | Done when the keys' LFO 1 has moved N along its cube of shapes (0..127). |
| [`chords_walked`](#chords-walked) | Done when the song's last N chords are each one move from the one before. |
| [`density_swept`](#density-swept) | Done when the drum row's hits have gone up or down by N. |
| [`chip_ticked`](#chip-ticked) | Done when the chip sets the point on N ticks or more, not all the same. |
| [`cubestep`](#cubestep) | A cube step: its CUBE ("wave", "lfo", "harmony", "rhythm", "chip") drawn in VIEW ("slices", "wire", "frames", "ribbon", "torus"), what you are asked, what the room shows (SHOW, as cubeshow), when it is done (CHECK) and the idea to keep. |
| [`arrange`](#arrange) | SHOW: an order shown for a moment, then yours back. |
| [`starts`](#starts) | What the order must be: rules, all of them. |
| [`opens`](#opens) |  |
| [`twice`](#twice) |  |
| [`before`](#before) |  |
| [`ends`](#ends) |  |
| [`blocks`](#blocks) |  |
| [`formstep`](#formstep) | A form step: the song so far must keep RULES (a list); EXAMPLE an order that does, shown. |
| [`tuneshow`](#tuneshow) | SHOW: the room writes a good answer to WHAT and plays it, then puts yours back. |
| [`tuned_as`](#tuned-as) | Done when the tune does WHAT. |
| [`tunestep`](#tunestep) | A tune step: what you are after, what to do, WHAT the notes must do, the idea to keep. |
| [`tunehear`](#tunehear) | A tune step that is done, then heard: when WHAT is met it says GOOD and goes round until NEXT. |
| [`step`](#step) | GOAL: a short line, what you are after. |
| [`writestep`](#writestep) | A step that has you write PART of SECTION on its grid: SHOW ME plays the band's own, the rules kept counted as you go. |
| [`phasestep`](#phasestep) | A counterpoint phase, run as a step: the course's own card, example and check, with the room's recap. |
| [`bigknob`](#bigknob) | A knob drawn big beside the surface: bigknob("LADDER", "CUTOFF", "Brightness"). |
| [`knobrange`](#knobrange) | A big knob with the travel worth having: from LO at its left stop to HI at its right. |
| [`sliderrange`](#sliderrange) | The same drawn as a slider: for settings read against each other, an envelope's times side by side, a mixer's levels: sliderrange("281 FUNCTIONS 1", "ATTACK 1", "Rise", 0.01, 1). |
| [`voicepart`](#voicepart) | One of the room's parts: voicepart(0, "808") the drum machine, voicepart(1, "303 A") a voice with its own rack. |
| [`drumrow`](#drumrow) | A row of the drum machine: the kit's pad (0 KICK, 1 SNARE, 2 CLAP, 3 HAT, 4 OPEN) and what to call it. |
| [`onpart`](#onpart) | This step is on one of the room's parts: onpart(0, step(...)) is the drum machine's. |
| [`hitson`](#hitson) | The drum machine has PAD on each of these steps (0 is the first): hitson(0, [0, 4, 8, 12]) is a kick on every beat. |
| [`hasnotes`](#hasnotes) | The part's line has at least N notes. |
| [`haspitches`](#haspitches) | The part's line uses at least N different pitches. |

## cable

```text
cable(from, to)
```

Plug a cable from an output to an input, by faceplate names: cable("OSC 1 SAW", "LADDER IN").

Table: Parameters of cable

| Parameter | Type | Description |
| --- | --- | --- |
| `from` |  |  |
| `to` |  |  |

## uncable

```text
uncable(to)
```

Pull the cable out of an input: uncable("LADDER IN").

Table: Parameters of uncable

| Parameter | Type | Description |
| --- | --- | --- |
| `to` |  |  |

## turn

```text
turn(module, knob, value)
```

Set a knob on a module: turn("LADDER", "CUTOFF", 3).

Table: Parameters of turn

| Parameter | Type | Description |
| --- | --- | --- |
| `module` |  |  |
| `knob` |  |  |
| `value` |  |  |

## tune

```text
tune(name)
```

Lay a tuning on the song, by name (EQUAL, JUST, PYTHAGOREAN, MEANTONE, RAST, BAYATI, SHUR, HOMAYUN, CHAHARGAH, SLENDRO, PELOG, 19 EQUAL, 24 EQUAL): tune("RAST"). A room declares its own as `tuning: "RAST"`.

Table: Parameters of tune

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |

## hold

```text
hold(note, ms)
```

Hold a key for MS milliseconds (a MIDI note number).

Table: Parameters of hold

| Parameter | Type | Description |
| --- | --- | --- |
| `note` |  |  |
| `ms` |  |  |

## listen

```text
listen(ms)
```

Play the room's pattern for MS milliseconds.

Table: Parameters of listen

| Parameter | Type | Description |
| --- | --- | --- |
| `ms` |  |  |

## passage

```text
passage(measure, steps, ms)
```

Start one transport block before a musical measure, counting repeats.

Table: Parameters of passage

| Parameter | Type | Description |
| --- | --- | --- |
| `measure` |  |  |
| `steps` |  |  |
| `ms` |  |  |

## note

```text
note(text)
```

Say something while the demonstration runs.

Table: Parameters of note

| Parameter | Type | Description |
| --- | --- | --- |
| `text` |  |  |

## setstep

```text
setstep(s, n)
```

Put note N on step S (0 is the first), or a rest when N is 0.

Table: Parameters of setstep

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |
| `n` |  |  |

## slideon

```text
slideon(s)
```

Slide into step S from the note before it.

Table: Parameters of slideon

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |

## accenton

```text
accenton(s)
```

Accent step S: struck harder, the filter opened further.

Table: Parameters of accenton

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |

## slides

```text
slides(n)
```

The pattern has at least N slides.

Table: Parameters of slides

| Parameter | Type | Description |
| --- | --- | --- |
| `n` |  |  |

## accents

```text
accents(n)
```

The pattern has at least N accents.

Table: Parameters of accents

| Parameter | Type | Description |
| --- | --- | --- |
| `n` |  |  |

## changed

```text
changed(n)
```

The pattern differs from where the step began in at least N steps (a note, a rest, a slide or an accent).

Table: Parameters of changed

| Parameter | Type | Description |
| --- | --- | --- |
| `n` |  |  |

## hear

```text
hear(members)
```

Only these members play, the rest muted: hear([0, 1]) is the drums and the bass.

Table: Parameters of hear

| Parameter | Type | Description |
| --- | --- | --- |
| `members` |  |  |

## tempo

```text
tempo(bpm)
```

Set the tempo, in beats a minute.

Table: Parameters of tempo

| Parameter | Type | Description |
| --- | --- | --- |
| `bpm` |  |  |

## swing

```text
swing(percent)
```

Set the swing: 50 straight, 66 a triplet shuffle.

Table: Parameters of swing

| Parameter | Type | Description |
| --- | --- | --- |
| `percent` |  |  |

## another

```text
another()
```

The band writes another song from the same genre, at the next seed, and plays it: a new example (yours stays).

## example

```text
example(ms)
```

Hear the band's own song for MS milliseconds, every part; then yours comes back.

Table: Parameters of example

| Parameter | Type | Description |
| --- | --- | --- |
| `ms` |  |  |

## write

```text
write(section, part)
```

Write the band's PART (0 drums, 1 bass, 2 keys, 3 lead) of SECTION ("CHORUS") into yours, to show how, and play it.

Table: Parameters of write

| Parameter | Type | Description |
| --- | --- | --- |
| `section` |  |  |
| `part` |  |  |

## patched

```text
patched(from, to)
```

A cable from FROM into TO, by faceplate names.

Table: Parameters of patched

| Parameter | Type | Description |
| --- | --- | --- |
| `from` |  |  |
| `to` |  |  |

## unpatched

```text
unpatched(to)
```

Table: Parameters of unpatched

| Parameter | Type | Description |
| --- | --- | --- |
| `to` |  |  |

## turned

```text
turned(module, knob, way, value)
```

A knob turned past a value: turned("LADDER", "CUTOFF", "below", 4).

Table: Parameters of turned

| Parameter | Type | Description |
| --- | --- | --- |
| `module` |  |  |
| `knob` |  |  |
| `way` |  |  |
| `value` |  |  |

## played

```text
played(n)
```

N keys played, or the pattern played, since the step began.

Table: Parameters of played

| Parameter | Type | Description |
| --- | --- | --- |
| `n` |  |  |

## listened

```text
listened(secs)
```

The room's music heard for SECS seconds in this step: a step of listening, done when it has been heard.

Table: Parameters of listened

| Parameter | Type | Description |
| --- | --- | --- |
| `secs` |  |  |

## tuned

```text
tuned(name)
```

The song is in the tuning NAME.

Table: Parameters of tuned

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |

## hearing

```text
hearing(members)
```

Only these members play: hearing([0]) is the drums alone.

Table: Parameters of hearing

| Parameter | Type | Description |
| --- | --- | --- |
| `members` |  |  |

## faster

```text
faster(bpm)
```

The tempo above BPM.

Table: Parameters of faster

| Parameter | Type | Description |
| --- | --- | --- |
| `bpm` |  |  |

## slower

```text
slower(bpm)
```

The tempo below BPM.

Table: Parameters of slower

| Parameter | Type | Description |
| --- | --- | --- |
| `bpm` |  |  |

## swung

```text
swung(way, percent)
```

The swing past a value: swung("below", 53).

Table: Parameters of swung

| Parameter | Type | Description |
| --- | --- | --- |
| `way` |  |  |
| `percent` |  |  |

## fits

```text
fits(section, part)
```

Your PART of SECTION fits the genre's rules: its kicks where the genre puts them, its notes in the scale...

Table: Parameters of fits

| Parameter | Type | Description |
| --- | --- | --- |
| `section` |  |  |
| `part` |  |  |

## ran

```text
ran(command)
```

You used a command since the step began: ran("room.another").

Table: Parameters of ran

| Parameter | Type | Description |
| --- | --- | --- |
| `command` |  |  |

## passes

```text
passes()
```

A counterpoint course's phase passes its check (Fux).

## both

```text
both(a, b)
```

All of a list of checks: both(patched(...), turned(...)).

Table: Parameters of both

| Parameter | Type | Description |
| --- | --- | --- |
| `a` |  |  |
| `b` |  |  |

## together

```text
together(label, tones)
```

A choice heard as a chord: its tones together, in semitones from a root the room picks each time.

Table: Parameters of together

| Parameter | Type | Description |
| --- | --- | --- |
| `label` |  |  |
| `tones` |  |  |

## oneafter

```text
oneafter(label, alts)
```

A choice heard as a line: its tones one after another. ALTS, a list of lines, any one of them.

Table: Parameters of oneafter

| Parameter | Type | Description |
| --- | --- | --- |
| `label` |  |  |
| `alts` |  |  |

## drumhit

```text
drumhit(label, pad)
```

A choice heard as one drum: the kit's pad (0 KICK, 1 SNARE, 2 CLAP, 3 HAT, 4 OPEN, 5 TOM, 6 RIM, 7 BELL).

Table: Parameters of drumhit

| Parameter | Type | Description |
| --- | --- | --- |
| `label` |  |  |
| `pad` |  |  |

## hearchoices

```text
hearchoices()
```

SHOW: each choice played once, named.

## heard

```text
heard(n)
```

Done when you have picked right N times.

Table: Parameters of heard

| Parameter | Type | Description |
| --- | --- | --- |
| `n` |  |  |

## earstep

```text
earstep(goal, ask, choices, need, recap)
```

A listening step: the choices shown once, then questions until NEED are right.

Table: Parameters of earstep

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` |  |  |
| `ask` |  |  |
| `choices` |  |  |
| `need` |  |  |
| `recap` |  |  |

## fader

```text
fader(t, value)
```

Set a track's fader (0 to 100), its pan (-100 left to 100 right), or its send to the reverb (0 to 100).

Table: Parameters of fader

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |
| `value` |  |  |

## panto

```text
panto(t, value)
```

Table: Parameters of panto

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |
| `value` |  |  |

## spacing

```text
spacing(t, value)
```

Table: Parameters of spacing

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |
| `value` |  |  |

## slowly

```text
slowly(value)
```

SHOW: the step's own control moved slowly to VALUE, the song playing.

Table: Parameters of slowly

| Parameter | Type | Description |
| --- | --- | --- |
| `value` |  |  |

## between

```text
between(t, lo, hi)
```

Done when track T's fader is between LO and HI.

Table: Parameters of between

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |
| `lo` |  |  |
| `hi` |  |  |

## under

```text
under(t, ref, lo, hi)
```

Done when track T sits under track REF: its fader LO to HI below REF's.

Table: Parameters of under

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |
| `ref` |  |  |
| `lo` |  |  |
| `hi` |  |  |

## panned

```text
panned(t, amount)
```

Done when track T is panned at least AMOUNT, either way.

Table: Parameters of panned

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |
| `amount` |  |  |

## spaced

```text
spaced(t, lo, hi)
```

Done when track T's reverb send is between LO and HI.

Table: Parameters of spaced

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |
| `lo` |  |  |
| `hi` |  |  |

## mixstep

```text
mixstep(goal, t, control, to, ask, check, recap)
```

A mixing step: one CONTROL ("level", "pan" or "send") of track T, shown moved to TO, then yours.

Table: Parameters of mixstep

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` |  |  |
| `t` |  |  |
| `control` |  |  |
| `to` |  |  |
| `ask` |  |  |
| `check` |  |  |
| `recap` |  |  |

## spin

```text
spin(k)
```

---- the DJ decks: two records, A playing and B coming in (the "dj" surface) how a step finds the decks. Deck 0 is A, deck 1 is B.

Table: Parameters of spin

| Parameter | Type | Description |
| --- | --- | --- |
| `k` |  |  |

## cued

```text
cued(k)
```

Stopped, at the record's first beat.

Table: Parameters of cued

| Parameter | Type | Description |
| --- | --- | --- |
| `k` |  |  |

## pitched

```text
pitched(k, pct)
```

The record's speed, in per cent (the pitch fader: -8 to 8).

Table: Parameters of pitched

| Parameter | Type | Description |
| --- | --- | --- |
| `k` |  |  |
| `pct` |  |  |

## tempomatched

```text
tempomatched(k)
```

The record's tempo set to the other deck's.

Table: Parameters of tempomatched

| Parameter | Type | Description |
| --- | --- | --- |
| `k` |  |  |

## offbeat

```text
offbeat(k, beats)
```

The record put BEATS from the other deck's beat (0 on it; -0.25 a quarter of a beat behind).

Table: Parameters of offbeat

| Parameter | Type | Description |
| --- | --- | --- |
| `k` |  |  |
| `beats` |  |  |

## lowcut

```text
lowcut(k, db)
```

The record's LOW, in dB (0 full; -26 gone).

Table: Parameters of lowcut

| Parameter | Type | Description |
| --- | --- | --- |
| `k` |  |  |
| `db` |  |  |

## crossfader

```text
crossfader(x)
```

The crossfader: 0 all A, 100 all B.

Table: Parameters of crossfader

| Parameter | Type | Description |
| --- | --- | --- |
| `x` |  |  |

## djshow

```text
djshow(what)
```

SHOW: the room does it once. WHAT: "play", "drop", "nudge", "tempo", "match", "bass", "cross", "mix".

Table: Parameters of djshow

| Parameter | Type | Description |
| --- | --- | --- |
| `what` |  |  |

## spinning

```text
spinning(k)
```

Done when deck K is playing.

Table: Parameters of spinning

| Parameter | Type | Description |
| --- | --- | --- |
| `k` |  |  |

## ontheone

```text
ontheone(tol)
```

Done when B came in on the one: its bar within TOL beats of A's.

Table: Parameters of ontheone

| Parameter | Type | Description |
| --- | --- | --- |
| `tol` |  |  |

## locked

```text
locked(tol)
```

Done when the two beats are within TOL of a beat of each other.

Table: Parameters of locked

| Parameter | Type | Description |
| --- | --- | --- |
| `tol` |  |  |

## sametempo

```text
sametempo(tol)
```

Done when the two tempos are within TOL BPM.

Table: Parameters of sametempo

| Parameter | Type | Description |
| --- | --- | --- |
| `tol` |  |  |

## lowat

```text
lowat(k, lo, hi)
```

Done when deck K's LOW is between LO and HI dB.

Table: Parameters of lowat

| Parameter | Type | Description |
| --- | --- | --- |
| `k` |  |  |
| `lo` |  |  |
| `hi` |  |  |

## crossed

```text
crossed(beats)
```

Done when the crossfader has gone from A to B, taking BEATS or more.

Table: Parameters of crossed

| Parameter | Type | Description |
| --- | --- | --- |
| `beats` |  |  |

## djstep

```text
djstep(goal, controls, set, show, ask, checks, recap)
```

A DJ step: the CONTROLS it shows ("play0" "play1" "nudge1" "pitch1" "low0" "low1" "xf"), how the decks stand (SET), what the room shows, and what done is (every one of CHECKS).

Table: Parameters of djstep

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` |  |  |
| `controls` |  |  |
| `set` |  |  |
| `show` |  |  |
| `ask` |  |  |
| `checks` |  |  |
| `recap` |  |  |

## tapeshow

```text
tapeshow(what)
```

---- the tape: a phrase on a strip of tape, going round (the "tape" surface) SHOW: the room does it once. WHAT: "hear", "half", "double", "reverse", "cut", "splice", "loop", "drift", "echo", "wear", "sos", "piece".

Table: Parameters of tapeshow

| Parameter | Type | Description |
| --- | --- | --- |
| `what` |  |  |

## atspeed

```text
atspeed(lo, hi)
```

Done when the speed is between LO and HI (1 as recorded, 0.5 half, 2 double), held a moment.

Table: Parameters of atspeed

| Parameter | Type | Description |
| --- | --- | --- |
| `lo` |  |  |
| `hi` |  |  |

## backwards

```text
backwards()
```

Done when the tape runs backwards, held a moment.

## cutout

```text
cutout()
```

Done when a piece has been taken off the tape.

## spliced

```text
spliced()
```

Done when a piece has been spliced in at another place.

## looped

```text
looped(lo, hi)
```

Done when the tape goes round a loop of LO to HI seconds.

Table: Parameters of looped

| Parameter | Type | Description |
| --- | --- | --- |
| `lo` |  |  |
| `hi` |  |  |

## drifting

```text
drifting(secs)
```

Done when a second loop, of another length, has drifted against the first for SECS seconds.

Table: Parameters of drifting

| Parameter | Type | Description |
| --- | --- | --- |
| `secs` |  |  |

## headmoved

```text
headmoved()
```

Done when the record head has moved along the tape (the echo's delay).

## feedingback

```text
feedingback(amount)
```

Done when FEEDBACK is at AMOUNT or over (1 runs away), held a moment.

Table: Parameters of feedingback

| Parameter | Type | Description |
| --- | --- | --- |
| `amount` |  |  |

## worn

```text
worn()
```

Done when the tape has had a little WEAR, then a lot.

## overdubbed

```text
overdubbed(n)
```

Done when N passes at another speed, or backwards, were recorded over the tape.

Table: Parameters of overdubbed

| Parameter | Type | Description |
| --- | --- | --- |
| `n` |  |  |

## tapestep

```text
tapestep(goal, controls, set, show, ask, checks, recap)
```

A tape step: the CONTROLS it lights ("speed" "reverse" "feedback" "gap" "wear" "record" "tools"), how the tape stands (SET: fresh, speed, reverse, feedback, gap, wear, tool, cuts, loop, second), what the room shows, and what done is (every one of CHECKS).

Table: Parameters of tapestep

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` |  |  |
| `controls` |  |  |
| `set` |  |  |
| `show` |  |  |
| `ask` |  |  |
| `checks` |  |  |
| `recap` |  |  |

## tapelisten

```text
tapelisten(goal, controls, set, show, ask, secs, recap)
```

A tape step of listening: done when the tape has gone round for SECS seconds, then a big NEXT.

Table: Parameters of tapelisten

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` |  |  |
| `controls` |  |  |
| `set` |  |  |
| `show` |  |  |
| `ask` |  |  |
| `secs` |  |  |
| `recap` |  |  |

## tapehear

```text
tapehear(goal, controls, set, show, ask, checks, recap)
```

A tape step that is done, then heard: when CHECKS are met it says GOOD and waits for a big NEXT.

Table: Parameters of tapehear

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` |  |  |
| `controls` |  |  |
| `set` |  |  |
| `show` |  |  |
| `ask` |  |  |
| `checks` |  |  |
| `recap` |  |  |

## progression

```text
progression(chords)
```

SHOW: these four chords put in and played.

Table: Parameters of progression

| Parameter | Type | Description |
| --- | --- | --- |
| `chords` |  |  |

## chordstep

```text
chordstep(goal, ask, want, ends, recap)
```

A chord step: find WANT, four numerals ("" any chord); ENDS, if not empty, the numerals the fourth may be.

Table: Parameters of chordstep

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` |  |  |
| `ask` |  |  |
| `want` |  |  |
| `ends` |  |  |
| `recap` |  |  |

## cubeshow

```text
cubeshow(what)
```

SHOW: the room moves the cube once while you watch: "glide" (the point corner to corner), "wander" (a path drawn), "wrap" (X a circle), "step" (the nearest wave alone), "lfo" (an LFO's shape swept), "walk" (chords a move apart), "sweep" (hits added), "ticks" (the chip sets the point).

Table: Parameters of cubeshow

| Parameter | Type | Description |
| --- | --- | --- |
| `what` |  |  |

## point_moved

```text
point_moved(n)
```

Done when the point has moved N (X, Y and Z added up, 0..127 each).

Table: Parameters of point_moved

| Parameter | Type | Description |
| --- | --- | --- |
| `n` |  |  |

## path_drawn

```text
path_drawn(n)
```

Done when the sound's point walks a path of N places or more.

Table: Parameters of path_drawn

| Parameter | Type | Description |
| --- | --- | --- |
| `n` |  |  |

## axis_wrapped

```text
axis_wrapped()
```

Done when an axis is a circle.

## read_stepped

```text
read_stepped()
```

Done when the cube is read a frame at a time.

## lfo_bent

```text
lfo_bent(n)
```

Done when the keys' LFO 1 has moved N along its cube of shapes (0..127).

Table: Parameters of lfo_bent

| Parameter | Type | Description |
| --- | --- | --- |
| `n` |  |  |

## chords_walked

```text
chords_walked(n)
```

Done when the song's last N chords are each one move from the one before.

Table: Parameters of chords_walked

| Parameter | Type | Description |
| --- | --- | --- |
| `n` |  |  |

## density_swept

```text
density_swept(n)
```

Done when the drum row's hits have gone up or down by N.

Table: Parameters of density_swept

| Parameter | Type | Description |
| --- | --- | --- |
| `n` |  |  |

## chip_ticked

```text
chip_ticked(n)
```

Done when the chip sets the point on N ticks or more, not all the same.

Table: Parameters of chip_ticked

| Parameter | Type | Description |
| --- | --- | --- |
| `n` |  |  |

## cubestep

```text
cubestep(goal, cube, view, ask, show, check, recap)
```

A cube step: its CUBE ("wave", "lfo", "harmony", "rhythm", "chip") drawn in VIEW ("slices", "wire", "frames", "ribbon", "torus"), what you are asked, what the room shows (SHOW, as cubeshow), when it is done (CHECK) and the idea to keep.

Table: Parameters of cubestep

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` |  |  |
| `cube` |  |  |
| `view` |  |  |
| `ask` |  |  |
| `show` |  |  |
| `check` |  |  |
| `recap` |  |  |

## arrange

```text
arrange(order)
```

SHOW: an order shown for a moment, then yours back.

Table: Parameters of arrange

| Parameter | Type | Description |
| --- | --- | --- |
| `order` |  |  |

## starts

```text
starts(name)
```

What the order must be: rules, all of them.

Table: Parameters of starts

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |

## opens

```text
opens(names)
```

Table: Parameters of opens

| Parameter | Type | Description |
| --- | --- | --- |
| `names` |  |  |

## twice

```text
twice(name)
```

Table: Parameters of twice

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |

## before

```text
before(first, then)
```

Table: Parameters of before

| Parameter | Type | Description |
| --- | --- | --- |
| `first` |  |  |
| `then` |  |  |

## ends

```text
ends(name)
```

Table: Parameters of ends

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |

## blocks

```text
blocks(n)
```

Table: Parameters of blocks

| Parameter | Type | Description |
| --- | --- | --- |
| `n` |  |  |

## formstep

```text
formstep(goal, ask, example, rules, recap)
```

A form step: the song so far must keep RULES (a list); EXAMPLE an order that does, shown.

Table: Parameters of formstep

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` |  |  |
| `ask` |  |  |
| `example` |  |  |
| `rules` |  |  |
| `recap` |  |  |

## tuneshow

```text
tuneshow(what)
```

SHOW: the room writes a good answer to WHAT and plays it, then puts yours back.

Table: Parameters of tuneshow

| Parameter | Type | Description |
| --- | --- | --- |
| `what` |  |  |

## tuned_as

```text
tuned_as(what)
```

Done when the tune does WHAT.

Table: Parameters of tuned_as

| Parameter | Type | Description |
| --- | --- | --- |
| `what` |  |  |

## tunestep

```text
tunestep(goal, ask, what, recap)
```

A tune step: what you are after, what to do, WHAT the notes must do, the idea to keep.

Table: Parameters of tunestep

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` |  |  |
| `ask` |  |  |
| `what` |  |  |
| `recap` |  |  |

## tunehear

```text
tunehear(goal, ask, what, recap)
```

A tune step that is done, then heard: when WHAT is met it says GOOD and goes round until NEXT.

Table: Parameters of tunehear

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` |  |  |
| `ask` |  |  |
| `what` |  |  |
| `recap` |  |  |

## step

```text
step(goal, show, ask, check, recap)
```

GOAL: a short line, what you are after. SHOW: a list of actions. ASK: what to do on the screen, in your hands. CHECK: when it is done. RECAP: the idea to keep, said with GOOD as the next step comes.

Table: Parameters of step

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` |  |  |
| `show` |  |  |
| `ask` |  |  |
| `check` |  |  |
| `recap` |  |  |

## writestep

```text
writestep(section, part, goal, ask, recap)
```

A step that has you write PART of SECTION on its grid: SHOW ME plays the band's own, the rules kept counted as you go.

Table: Parameters of writestep

| Parameter | Type | Description |
| --- | --- | --- |
| `section` |  |  |
| `part` |  |  |
| `goal` |  |  |
| `ask` |  |  |
| `recap` |  |  |

## phasestep

```text
phasestep(phase, goal, recap)
```

A counterpoint phase, run as a step: the course's own card, example and check, with the room's recap.

Table: Parameters of phasestep

| Parameter | Type | Description |
| --- | --- | --- |
| `phase` |  |  |
| `goal` |  |  |
| `recap` |  |  |

## bigknob

```text
bigknob(module, knob, label)
```

A knob drawn big beside the surface: bigknob("LADDER", "CUTOFF", "Brightness").

Table: Parameters of bigknob

| Parameter | Type | Description |
| --- | --- | --- |
| `module` |  |  |
| `knob` |  |  |
| `label` |  |  |

## knobrange

```text
knobrange(module, knob, label, lo, hi)
```

A big knob with the travel worth having: from LO at its left stop to HI at its right. It reads in per cent, the way a knob on a panel is read: knobrange("DIODE", "CUTOFF", "Cutoff", 0.5, 7).

Table: Parameters of knobrange

| Parameter | Type | Description |
| --- | --- | --- |
| `module` |  |  |
| `knob` |  |  |
| `label` |  |  |
| `lo` |  |  |
| `hi` |  |  |

## sliderrange

```text
sliderrange(module, knob, label, lo, hi)
```

The same drawn as a slider: for settings read against each other, an envelope's times side by side, a mixer's levels: sliderrange("281 FUNCTIONS 1", "ATTACK 1", "Rise", 0.01, 1).

Table: Parameters of sliderrange

| Parameter | Type | Description |
| --- | --- | --- |
| `module` |  |  |
| `knob` |  |  |
| `label` |  |  |
| `lo` |  |  |
| `hi` |  |  |

## voicepart

```text
voicepart(track, label)
```

One of the room's parts: voicepart(0, "808") the drum machine, voicepart(1, "303 A") a voice with its own rack.

Table: Parameters of voicepart

| Parameter | Type | Description |
| --- | --- | --- |
| `track` |  |  |
| `label` |  |  |

## drumrow

```text
drumrow(pad, label)
```

A row of the drum machine: the kit's pad (0 KICK, 1 SNARE, 2 CLAP, 3 HAT, 4 OPEN) and what to call it.

Table: Parameters of drumrow

| Parameter | Type | Description |
| --- | --- | --- |
| `pad` |  |  |
| `label` |  |  |

## onpart

```text
onpart(track, s)
```

This step is on one of the room's parts: onpart(0, step(...)) is the drum machine's.

Table: Parameters of onpart

| Parameter | Type | Description |
| --- | --- | --- |
| `track` |  |  |
| `s` |  |  |

## hitson

```text
hitson(pad, steps)
```

The drum machine has PAD on each of these steps (0 is the first): hitson(0, [0, 4, 8, 12]) is a kick on every beat.

Table: Parameters of hitson

| Parameter | Type | Description |
| --- | --- | --- |
| `pad` |  |  |
| `steps` |  |  |

## hasnotes

```text
hasnotes(n)
```

The part's line has at least N notes.

Table: Parameters of hasnotes

| Parameter | Type | Description |
| --- | --- | --- |
| `n` |  |  |

## haspitches

```text
haspitches(n)
```

The part's line uses at least N different pitches.

Table: Parameters of haspitches

| Parameter | Type | Description |
| --- | --- | --- |
| `n` |  |  |
