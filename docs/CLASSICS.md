# The classics

[Stellate](README.md) · [the cabinets](RACKS.md) · [studios as instruments](STUDIO-INSTRUMENTS.md) · [the modeller](MODELLER-GUIDE.md)

Whole instruments, each of a kind of circuit that has been played for forty years, and some that are our own. The sounds are studied from published
figures and circuits. The faces of WALNUT, QUINTET and ORRERY are their own. This page is the survey and the plan, and then the record of what
was built, measured and left out. Each is called what it is: no maker or model is named here, in the app or in the code.

| Ours | What it is, and its circuit ideas | What it is here | State |
| --- | --- | --- | --- |
| SILVERFISH | one-oscillator bass line: a diode ladder, an accent that charges a capacitor, a slide | a unit in a rack, on a MONO track | built |
| BOOM MACHINE | analogue drums: resonators rung by a trigger, six square waves for the metal | a DRUMS kit of 16 pads, each its circuit | built |
| WALNUT | three oscillators, one voice: a mixer that drives a transistor ladder | a unit in a rack, on a MONO track | built |
| CLUB MACHINE | analogue drums with metal read from a memory: a kick with a hard front | a DRUMS kit of 11 pads, each its circuit | built |
| QUINTET | 5 voice: two oscillators each, the second and the envelope bending the first at audio rate, a choice of four filters | a unit in a rack, five voices | built |
| FIELD CASE | three oscillators, one voice, with cords: everything is wired already, and a plug breaks the wire | a unit in a rack, on a MONO track, with cords | built |
| ORRERY | 12 voice with a matrix: five envelopes, five LFOs, fifteen shapes of one filter | a unit in a rack, twelve voices | built |
| CHANDELIER | 6 voice, three oscillators each: a ladder to a voice, and the third oscillator bends the rest | a unit in a rack, six voices of three oscillators | built |
| PROMENADE | 6 voice + chorus: one oscillator and one under it, and delay lines that stand in for a second | a unit in a rack, six voices | built |
| TURNSTILE | four oscillators, one filter: they are shared out among the keys | a unit in a rack, one for its track, four oscillators | built |
| VESPERS | strings, choir and vocoder: every key divided from one clock, ten bands, a triple chorus of buckets | a unit in a rack, one for its track, every key at once | built |
| DRONE LAB | our own drone room ([DRONE](DRONE.md)) | a unit in a rack, one for its track | built |
| FOURTH HAND | our own clockwork ([FOURTH HAND](FOURTH-HAND.md)) | a unit in a rack, one for its track, turned by the song | built |
| WAVE CUBE | our own wave cubes ([CUBE](CUBE.md)) | a unit in a rack, as many voices as the track has | built |

Six monosynths and five drum machines came later: [more synths and drums](CLONES.md). Four with voices of their own kind, ROUNDELAY, BRIGADE, SPINDRIFT and
BELLWETHER: [COMPLEX VOICES](COMPLEX-VOICES.md).

BOOM and CLUB are the names the drum operator already uses for its two families.

## What was there

| Bit | State on 23 December 2026 |
| --- | --- |
| Ladder | `BLADDER`, `BPOLES`, `LADDER 24`, `ACID 24`. In tune and stable. The rack's saturates at its input only. It runs twice a sample, its curve averaged and its output filtered against aliasing |
| Diode ladder | `BDIODE`, `DIODE 24`. The coupled ladder with one high-pass in its loop. No coupling round it, no input or output high-pass, no resonance that changes with the accent |
| The five-voice's filters | `OTA 24` is near one of them. The other, and the difference between them, is missing |
| Oscillators | `BVCO` has a saw, pulse and triangle with sync. No shapes of a real one: the bent triangle, the drooping square, the triangle and saw mixed |
| `acid-box.spl`, `acid-pair.spl`, EURO ACID BOX | A saw, a filter, two envelopes. Accent is velocity, so there is no build-up, and no shortened decay. Glide is the track's |
| Accent and slide | The song's notes have both, as marks. The engine's own synth counts accents in a row. A rack or a unit is told neither |
| Drums | `Drums.cpp`: 12 models, sines with drawn envelopes. No resonator that is rung, no toms or claves of the smaller machine, no ride or crash, one kick each |
| Kits | 8 pads, in the engine and the interface. The smaller drum machine needs 16, the larger 11 |
| Monophony | The last key wins. No lowest-key priority, no single triggering by choice. A new note takes a new voice, so a filter, a capacitor or an oscillator's place is forgotten at each |
| Polyphony | 32 voices a track, and no way to ask for five |
| Voice differences | `VoiceCard.h` has them for the engine's synth. A unit is told a seed that changes with each note, not which voice it is |
| Units | 28 inputs at most. The two keyboards need more than 40 |
| Semi-modular | The rack's jacks replace a wire when a cord goes in. Nothing puts the wire back when it comes out, and nothing on the panel says what was there |
| Loops | Refused in a rack. WALNUT's output into its own input is one |
| Panels | One layout for every rack: modules side by side. None drawn as a whole instrument |
| JUICE | Works on a rack's voice. Our filters and mixers now do their own share, so it starts at 0 in these |

## Three questions

**Does a five-voice synth with modulation at audio rate fit a rack's limit?** Not well as SPL. A voice may have 512
instructions, the heaviest patch now takes 294, and its machine runs a sample at a time when it stands beside a model. The whole
synth would fit, but not at the two or four times oversampling its cross modulation and sync need. As a native unit each
voice oversamples only the part that needs it.

**Rack, studio or unit?** Each where it is strongest:

- **SILVERFISH, WALNUT, QUINTET and FIELD CASE are units** (`Unit.h`), each a module in a rack. The sound is C++, where a filter with a loop inside
  a sample belongs. As a module it has a jack for each of its inputs, so it takes cords and stands in a Eurorack case beside
  anything else. As a rack it already saves, undoes, exports, and has twelve knobs for lanes, controllers and LFOs.
- **The drum machines are kits.** Their patterns are then the song's own drum patterns with the song's own editor, and each voice
  has the mixer's strip that a pad has now: level, pan, sends, EQ, an insert. That is the individual output. No second sequencer.
- **FIELD CASE was to be SPL modules**, since its point is that you patch it. It became a unit with a jack for everything, 45 in and
  30 out. Its filter can then be solved whole and its oscillators run at twice the rate, and it is told which of its jacks have
  a cord in them (`Unit::plug`), which is all a normal is. Its cords are the rack's own.

**What does the engine need?**

1. `NoteOn` says whether the note is accented, whether it slides, and which of the track's voices plays it.
2. A MONO track may keep its voice from note to note, so what is charged stays charged. Its priority may be LAST, LOW or HIGH,
   and it may trigger once or each time.
3. A POLY track may be limited to a number of voices, taken in turn.
4. A unit may have 192 inputs and 32 outputs, and is told which have a cord in them.
5. A kit may have up to 16 pads. A kit of 8 is as it was.
6. Shared circuits in one new file, `Analog.h`: oscillators with sync and moving width without aliasing, the ladder with a pair
   saturating in each stage, both filters of the five-voice, the diode ladder with its coupling, charging envelopes, bridged-T resonators.

## One filter chip

`Analog.h` has one four-stage filter, `FilterChip`, that can be any of the old ones. A `Chip` says how much is across a stage before
it bends, how far to one side, how far a stage's output can go, how the way back bends, and how much of the bottom is kept as the
resonance rises. Three are set: clean, round (whose stages stop at one volt, on one side first) and ORRERY's own
(which keeps all of its bottom). Mixing its stages gives fifteen shapes. `StateFilter` is the two-pole filter with
its outputs mixed: low through notch to high, and band. QUINTET has the clean, the round and both of the two-pole's. ORRERY has all of them.

| Measured (`tests/classics.cpp`, `chips`) | Here | Published |
| --- | --- | --- |
| Fifteen shapes against their equations, the worst | within 0.0004 | |
| Loop gain that makes it sing, four stages; three | 4.0; 7.9 | 4; 8 |
| Own chip, bottom lost at a loop gain of 3.8 | 0.01 dB | none |
| At half its full level, clean: second and third harmonic | -74, -83 dB | mostly second |
| Two poles, Q at 0, 1/4, 1/2, 3/4 and 9/10 of the knob | .33, .57, .91, 1.7, 3.75 | the same, worked out from its parts |
| Two poles, its sharpest peak when played loud | 26 dB lower | its diodes damp it; no figure |
| Two poles, at its sharpest | does not sing | does not |

How softly the round chip's stages stop, how lopsided the clean one's are, and the sharpest Q of the two poles have no published
measure. Those were chosen.

## Each machine

**SILVERFISH.** One oscillator, saw or square, the square bent from the saw and its width moving with the pitch. The diode ladder
with its high-passes. The accent's capacitor kept between notes, so accents in a row climb. Accent shortens the decay. The
slide is a charge toward the new pitch, with the gate held. On its panel, two ways to write one ordinary pattern: the step lane
with pitch, accent and slide shown together, and FLOW, the old way: the pitches are one list and the times another, so a rest put
in moves every pitch after it along. PITCH and TIME turn one list round against the other. WRITE takes the pitches from the keys.

| Measured (`tests/classics.cpp`) | Here | Published |
| --- | --- | --- |
| Ladder against its own equations, 30 Hz to 9.5 kHz | within 1.1 dB, the worst at the top | |
| Loop gain that makes it sing | 17.0; 23.8 with the capacitors in the loop, so as sold it does not | 17.0 |
| Fall of the loudness, T20 | 3.53 s | 3.45 s |
| Slide | 22 ms to two thirds of the way | 22 ms |
| Sound left after a note ends | none 18 ms later | |
| Four accents in a row, how bright the fourth is over the first | 1.35 times | it climbs; no figure found |
| Aliasing, a saw at 1109 Hz | -80 dB | |

No figure was found for how far the envelope opens the filter, how much louder an accent is, or the square's exact width. Those
three were chosen. DRIVE, WILD and SWEEP are ours: what owners have had changed inside.

**BOOM MACHINE.** Resonators that are rung by a trigger, not sines: kick, toms, congas, rim, claves, the snare's two. Six squares for the
hats, cymbal and cowbell, free running and shared. Accent is the height of the trigger, so it changes the tone as well as the level.
Sixteen pads. The old machine shares a circuit between tom and conga, rim and claves, clap and maracas, so it plays eleven at once.
Here all sixteen play. A track is a BOOM MACHINE when its pads are these circuits in this order. Nothing else is kept in the song.

| Measured (`tests/classics.cpp`) | Here | Published |
| --- | --- | --- |
| Kick, pitch in its fourth cycle | 52.7 Hz | 48 to 58 in a paper on the circuit, 56 in the maker's table |
| Kick, decay at the shortest, middle, longest | 55, 312, 833 ms | 50, 300, 800 |
| Snare, its two resonators | 176, 336 Hz | 173, 336, worked out from the later parts |
| Toms, pitch | 96, 142, 194 Hz | 90, 135, 185 |
| Congas, pitch | 193, 289, 411 Hz | 185, 280, 400 |
| Claves; rim's high resonator | 2500; 1666 Hz | 2500; 1667 |
| Closed hat; open hat | 50; 423 ms | 50; 450 |
| Cymbal | 732 ms | 800 |
| Clap | 83 ms | 100 |
| Full accent | 10.5 dB | 9 to 12, from the trigger's 3.5 to 12 volts |

No figure was found for how loud each voice is against the others, or for the mix of the cymbal's three bands. Those were chosen.
TUNE on every voice, and DECAY and SNAPPY where the old panel has none, are ours.

**WALNUT.** Three oscillators that drift, the third a modulator when asked. The mixer drives the ladder. The output fed back to
the external input, inside the unit, where a loop can be. Contours that share the decay switch. Lowest key, single trigger.
The pitch wheel goes back to the middle when it is let go, and is no step of undo.

The panel is ivory in a walnut case. Each thing that sounds has a strip, with its level and a big lever in it. The filter is one
great knob, the contours are faders, and what the wheel moves stands by the wheel. The keys and the steps are one thing, the peg
board (`ui/kit/classic-pegs.js`): every key is the foot of a long bar, and every bar has a hole for each of sixteen steps. Press a
hole for a peg, pull it down to hold it, drag it across to another key, press it to take it out. An accent is a taller peg and a
slide is a cord between two. It is the track's own pattern. Forty programs, in five banks.

| Measured (`tests/classics.cpp`) | Here | Published |
| --- | --- | --- |
| Ladder against four equal poles | the same | 24 dB an octave, 12 down at the corner |
| Loop gain that makes it sing; EMPHASIS there | 4.0; 7.75 | 4; 7 to 8, the factory's trim |
| The makers' own test: CUTOFF at -1, EMPHASIS at 10 | 429 Hz | 440, trimmed by hand |
| Both keyboard switches, three octaves of keys | 3.02 octaves | 3 |
| Pulse widths | 50, 29, 15% | 50, 29, 15 |
| Attack set to 1 s; decay set to 3 s | 0.93 s; a time constant of 1.0 s | 1; a third of the knob |
| Aliasing, a saw at 2489 Hz | -72 dB | |

No old machine was at hand, so its filter's circuit was solved instead, ten transistors and the parts round them, all but
the amplifier after it (`tools/circuit`; `cmake --build build --target circuit_ladder`). Ours was then held against that:

| WALNUT's ladder | Here | The circuit |
| --- | --- | --- |
| Loop gain that makes it sing, cutoff at 60, 150, 440, 4000 Hz | 7.3, 5.2, 4.4, 4.0 | 7.3, 5.2, 4.4, 4.1 |
| Second harmonic, a 220 Hz sine at .2, .47, 1.4 in | -45, -38, -34 dB | the same |
| Third harmonic | -46, -31, -17 dB | the same |

Two things came of it. The 47K resistors the ladder plays into are felt when little current runs, so a low resonance dies, as it is
reported to on the real one. And its transistors are not alike. The circuit's values are the service manual's and, for the string of
resistors, a builder's list. The 10 volt supply, a gain of 300 and two millivolts between the pair at the foot were chosen.

The filter contour opens ten octaves at the top of its knob. That is worked out from the circuit; a printed specification says
four. How far the oscillators drift (a cent or two, over seconds), how hard the mixer drives the ladder, and how rough FEEDBACK
gets had no figures, and were chosen.

**CLUB MACHINE.** Kick, snare, toms, clap and rim as circuits. Hats, crash and ride made from metal of our own, since no recording goes in
the repository: they are of the kind, not a copy. SHUFFLE is the track's own (`track.shuffle`), on top of the song's swing, and
goes as far as the machine's seventh setting. A flam is a note's own number, `f`, the milliseconds from a light stroke to the
note, the same at every tempo. Any track may have either.

| Measured (`tests/classics.cpp`, `tests/classics.test.mjs`) | Here | Published |
| --- | --- | --- |
| Kick, its first five cycles against the maker's trace | within 13% | the trace reads to 10 or 15% |
| Kick, where it settles; how long it holds before it falls | 52 Hz; 88 ms | 49 to 55; 50 to 80 ms |
| Tom, second oscillator over the first | 1.49 | 1.47 to 1.50 |
| Toms, middle and high over low | 1.22, 1.50 | 1.22, 1.50 |
| Rim, its middle resonator; its length | 493 Hz; 12 ms | 495, from its parts; 15 to 18 |
| Closed hat; open hat | 82; 399 ms | 80; about 600 to nothing |
| Shuffle at the top, 120 BPM; a flam set to 24 ms | 62.5; 24 ms | 62.5; 10 to 38 in steps of 4 |

No figure was found for the toms' pitches in Hz (only how far apart they are), the snare's, the longest kick, or the spectra of
the hats and cymbals. Those were chosen. The hats and cymbals are the voices least like the old machine, which played recordings.

**QUINTET.** Five voices, each always itself. The filter's envelope and oscillator B to pitch A, width A and the filter, at audio
rate. Sync, unison, and a choice of four filters. The five voices have places of their own in stereo.

The panel is bottle-green enamel with ivory buttons that light. The four filters are four chips on show, each with a switch,
and the one that is heard glows. SHAPE goes from low through notch to high on the third. Five jewels are lit by the keys held, taken in turn.

A POLY track with `voices: 5` takes its voices in turn, and voice 3 is always the same voice 3. UNISON puts all five on the lowest
key and makes the track MONO. The five share one LFO by reading the engine's own clock (`SongClock::time`). Forty
programs, five banks of eight, are the same patches as the Patch list's.

| Measured (`tests/classics.cpp`) | Here | Published |
| --- | --- | --- |
| Filter against four equal poles; loop gain that makes it sing | the same; 4.0 | 24 dB an octave; 4 |
| Bottom lost at the edge of singing, the filter alone | 13.8 dB | 14 |
| RESONANCE where each voice sings, the voices at their most unlike | all by 9.2, within 1.4 marks | 7 to 9.5, within 1.5: the service limits |
| CUTOFF at 440 Hz and singing, clean and round | 441; 440 Hz | |
| Two octaves of keys move the filter | 2.02; 2.00 octaves | 2 |
| Attack, halfway through | .65 of the peak | .67: it aims at 1.3 times the peak |
| Aliasing, a saw at 2489 Hz; a synced saw at 880 Hz | -69; -68 dB | |
| CPU, five voices held, in the browser's engine | 10 to 12% of a core | |

No figure was found for how far POLY-MOD reaches (chosen: five octaves of envelope, three either way of oscillator B), how far the
filter's envelope opens it (ten), how long GLIDE takes, or how far apart the voices were left. SPREAD turns the last, and sits at a
few cents.

**FIELD CASE.** Three oscillators, filter, two envelopes, ring, sample and hold, noise, lag, voltage processors, follower, switch,
reverb. Its own wiring is drawn on the panel. A plug breaks it, and taking the plug out mends it.

Every jack is a voltage. A 1 in a cord is ten volts, an octave of pitch is one, and middle C is none. The box under a jack says what
is in it already. A cord takes its place, and the box goes dim. A script does the same: `fieldcase(rack("X"), {cutoff: 400},
[["held", "vcf_env"]])`. A cord is a sample late, and what is wired inside is not.

| Measured (`tests/classics.cpp`) | Here | Published |
| --- | --- | --- |
| Two octaves of keys; the slow range | 2.003 octaves; 2.9 Hz where 1000 is | 2; a 333rd of it |
| ADSR, longest attack; halfway up; decay at 10 s | 2.2 s; 6.3 V; a time constant of 2 s | 2.2; 6.3; 2, all from its parts |
| A second key | starts the ADSR again and not the AR | so |
| Filter: slider it starts to sing at; later and early at 1000 Hz | 0.54; 918, 965 Hz | about half |
| Highest it goes, later and early filter | 12.5; 18.4 kHz | 12, its fault; 35 |
| Ring modulator, two 5 V sines | within 10% of X Y / 5 | X Y / 5 |
| Lag at the right, to nine tenths | 0.50 s | 0.5 |
| Follower, to half and to nine tenths | 10; 33 ms | 10; 30 |
| Aliasing, a saw at 1046 Hz | -80 dB | |
| CPU, with springs | 5% of a core | |

No figure was found for how long the springs ring, for artists' patches, or for the colours of the sliders. Those were chosen: the
springs fall to a tenth in 0.6 s, and the sliders are white for sound, blue for control and red for what you reach for first. Of the
filter's own wiring only the moving part of a wave goes in, so that a key does not thump. The multiple is left out, as an output
takes any number of cords. The loudspeakers are only drawn.

**ORRERY.** Twelve voices, two oscillators each, nineteen shapes of filter on three chips. Five envelopes with a delay before them,
five LFOs, four ramps, three tracks that bend one thing into another, a lag, vibrato, and what the hand does, any of them moving
any of 38 things, twenty at a time. An envelope's length and an LFO's speed are among the things that can be moved. STACK puts up
to six circuits on a key.

The glass in the middle is a map of it, and can be set there. Each mover at work is a planet. How far it is from the sun is how long it
takes: near is quick, far is slow, from a hundredth of a second to a hundred. Pull it in and an LFO goes faster, or an envelope gets
shorter and keeps its shape. How far it is along the arc on its orbit is its depth. A thread goes from it to each thing it moves, and the
bead on the thread is how far: none in the middle, all of it by the thing, the other way by the planet. What has an ivory ring can be
moved, and the knobs go with it. Shift is ten times finer; press twice, or Home, to put it back; the arrows do it all. TOUCH, KEY, DICE
and the others the hand makes have no setting, so no ring. The sun is the last strike that was measured. Press a mover's stone and it is in the hand: its
settings are shown, and the bead beside each knob is how far it moves that knob. The list has every route, the ones without a bead too.
In a script: `orrery(rack("X"), {cutoff: 400}, [["lfo1", "width1", 0.5]])`. Forty-eight programs, in six banks.

| Measured (`tests/classics.cpp`) | Here | Published |
| --- | --- | --- |
| CUTOFF at 440 Hz and singing | 441 Hz | |
| In tune | within 1.1 cents | |
| Attack of 1 s; release of 1 s, .95 s after it | 0.91 s; -32 dB | |
| Deep FM, an octave apart: what is off its harmonics | under -80 dB | |
| Aliasing, a saw at 2489 Hz | -81 dB | |
| CPU, twelve voices, in the browser's engine | 30% of a core | |

No figure was found for the old machine's cutoff in Hz, its lag and decay times, or how far a full route moves anything but pitch.
Those were chosen. Its movers were set a hundred times a second; here it is every 16 samples. FM may run an oscillator backwards, which
the old one's could not, so that a deep bell stays in tune.

**WAVE CUBE.** Not after a machine: the TABLE operator's reading as a unit (`src/stellate88/UnitCube.cpp`), so that it stands in a
rack. A set of waves in up to three directions, and one point in it that is heard, blended from the eight waves round it. X, Y and Z
take cords a sample at a time. The key moves the point across, a harder strike moves it up, a fall from the strike moves it in depth,
and WANDER takes it round a closed way by the song's beat, so a song sounds the same each time. Its panel has the same cube as a
layer's page (`ui/kit/controls.js`), under the same hand, and the ball in it is where the newest note is, read from the unit's
outputs `at_x`, `at_y` and `at_z` as a lamp is.

A unit knows no song. The names of waves are looked up where an operator's are (`resolveTables`): the set found is kept under a mark
of what is in it (`keepSet`, `Tables.h`), and the mark goes in the unit's config as `at`. A patch without a wave cube is left as it is.

| Measured (`tests/rack-cube-whole.test.mjs`) | Here |
| --- | --- |
| Its first 24 partials against a TABLE operator at the same point, four sets | within 3% of the whole |
| Another set under a held note | no gap, and no jump over 1.6 times the wave's own |
| CPU, one cube, four voices | 4.8% of a core, 7.1% in the browser's engine (QUINTET at four voices 8.3% and 11.4%) |
| CPU, three cubes in one rack, four voices of each | 7.0% of a core, 10.2% in the browser's engine |

**CHANDELIER.** Six voices, each of three oscillators into a ladder of its own. `OscLanes.h` runs the three together, their corners
rounded over four samples, with the second locked to the first when asked. The mixer pushes the ladder, twice a sample, and
that is where three thicken. The third oscillator and the filter's contour bend the pitch and width of the first two, and the
filter: the third at audio rate, before the ladder, inside the same half sample. ONE SHOT lets each contour run its attack and
release whatever the key does. KEY TRACK makes both shorter up the keyboard. RESTART starts them from nothing at each key. UNISON gives one key all eighteen.

Its panel has a glass on which a beam draws a figure for each voice (`docs/DISPLAYS.md`): its three waves pushed along three
directions, after its own filter. Press a figure to take that voice in hand. Pull 1, 2 or 3 on the lines under them to one side and that oscillator is out by so many cents, and the
figure turns as it beats. The fourth line is its filter. TUNE puts them all straight and DETUNE sends them each another way, each one step of undo. So the differences between voices are the player's, on top of DRIFT, which is the machine's own.

| Measured (`tests/classics.cpp chandelier`, native) | Here |
| --- | --- |
| A over middle C, DRIFT shut | 440.000 Hz |
| What folds back at 2489 Hz: saw; pulse | -84; -88 dB |
| 2 locked to 1 at 880 Hz, what is not 880's own | -91 dB |
| The ladder sings from; its pitch at 440 | 7.2 marks of 10; 439.7 Hz |
| Three oscillators over one: LEVEL .3; LEVEL 1 | 1.68; 1.48 times as loud. The root of three is 1.73 |
| Six arms on one key, DRIFT .35 | 6.4 cents apart |
| ONE SHOT, a touch of a key against the same without it | 4.9 times as loud |
| KEY TRACK, a decay at A3 over the same at A5 | 2.0 |

**PROMENADE.** One oscillator and one under it, a filter of four stages, one envelope, six voices. Then the ensemble: up to three copies, a few
ms late, their delay moving to and fro. Its delays are in each voice and keep the song's time, so six voices move in step, and together are one
chorus for all of them. On the panel each copy's wave begins as late as it is on a rule of ms, sharp as it catches up and flat as it falls behind.

| Measured (`promenade`) | Here |
| --- | --- |
| What folds back of a saw at 2489 Hz | -96 dB |
| A copy, DELAY 6 and DEPTH 2 | 4.00 to 8.00 ms |
| Two voices' copies, apart | 0 |
| 5 ms late, standing still: 200 Hz over 100 Hz | 46 dB, a comb |

**TURNSTILE.** Four oscillators, one ladder, one contour of each kind. One key has all four, two have two each, four have one each.
Or each new key goes to the next oscillator, or all go to the last. RESTART strikes the contours at every key. On the panel the numbers of the oscillators stand at the keys they have,
and all of them go through the one filter: on the panel it cuts the partials of all four at one edge. How the four are handed out when keys come and go is our own rule.

| Measured (`turnstile`) | Here |
| --- | --- |
| Oscillators on the first key, with one, two, four down | 4, 2, 1 |
| A second key, filter shut meanwhile: how much louder with RESTART | 3.7 times |

**VESPERS.** Twelve tones of one clock, each halved for the octaves under it, so every key can be down. Strings at three
footages, two choirs through narrow bands, three lines of buckets a third of a turn apart. Ten bands listen at MIC and ten
answer, each two band-passes a little apart, and what is above 5 kHz in a voice goes straight through while a key is down, for the consonants. The panel is ten tubes that glow as far up as their bands are open now. A hand can set them, or AH, OH, OO and EE do.

| Measured (`vespers`) | Here |
| --- | --- |
| Its octaves, off two to one | 0 |
| What folds back at E7 | -68 dB |
| Forty-nine keys, everything as it stands: peak | 1.40 |
| A whistle at each band opens its own band most | 10 of 10 |
| MIC silent | nothing is let through |

**What they cost**, in wasm, six keys held, track and Main strip and all, the best of forty quarter seconds, three times over: CHANDELIER 12.6 to 13.2 % of one core, 15.6 to 17.9 with
the third oscillator bending the filter at audio rate, 6.5 with all eighteen on one key. QUINTET is 12.0 to 14.5 on the same machine. Each sounding voice of any rack costs more than 1 % before its circuit does anything.

Those are from before the ladder was made cheaper. It now has one division a stage, and when oscillator 3 bends only the filter, a block's corners are worked out side by side.
Measured since on a native build of the same C++, the same keys and the same way, three times over: with the bend 12.0 % where it was 13.0 to 13.8, without it 11.5 to 11.8 where it was 12.1 to 12.3, with the
bend also on a pitch 13.5 to 14.6 where it was 14.3 to 14.5. So the bend itself costs a third of what it did. In wasm it has not been measured again: from those, some 13 to 14 % is to be expected.
Six voices of ten seconds, in six settings, are the same as before to the last bit of a 32-bit sample, but for 0.001 % of the samples where the filter sings, which are off by 152 dB under the peak at most.
TURNSTILE has the same ladder, and is a fifth cheaper by itself.

No service manual was read for these four: the pages that have them could not be opened from where they were made. The published behaviour is from extracts of
reviews and manuals. How far the arms differ, the drive, the vowels, the delays and every loudness were chosen, and nobody has listened.

**DRONE LAB.** Our own drone room as a unit (`src/stellate88/UnitDrone.cpp`): the instrument an insert plays, driven by the notes and the
cords of a rack ([RACKS](RACKS.md), A lab is a unit with a state). Its waves are found as a wave cube's are, by their marks.

| Measured (`tests/rack-drone-whole.test.mjs`) | Here |
| --- | --- |
| Against the same program as a track's instrument, two programs | loudness within 1 dB, each octave within 3 dB on the average |
| An effect put in under a held note | no gap, and no jump over 1.6 times the sound's own |
| CPU, one drone, any number of keys | 4.1% of a core, 6.0% in the browser's engine (as a track's instrument 3.1% and 4.4%) |
| CPU, two drones in one rack | 6.5% of a core, 9.4% in the browser's engine |

**FOURTH HAND.** Our own clockwork as a unit (`src/stellate88/UnitFourth.cpp`): the instrument an insert plays, turned by the song's own place, with
a finger on its wheels as on its own page (`fourthTouch`, by the module's name).

| Measured (`tests/rack-fourth-whole.test.mjs`) | Here |
| --- | --- |
| Against the same one as a track's instrument, over the start and two jumps | loudness within 1 dB, correlation over 0.97 |
| CPU, as a track's instrument, the song running, in the browser's engine | 2.5% of a core, 0.65 of it for what is on the plate |
| The block in which the song jumps, its train turned ten sixteenths to catch the place | 0.2 ms of 2.7 |

**STELLATE 85** (docs/STELLATE-85.md; `UnitEighty.cpp`, `lab-s85.js`): no classic, and the last of the instruments with a page of their own to stand in a rack.

| Measured (`tests/rack-85-whole.test.mjs`) | Here |
| --- | --- |
| Loudness of each part, against the same part as a track of the song | within 0.5 dB |
| CPU, one, the song running | 5.2% of a core, 7.8% in the browser's engine (as four tracks of the song 3.9% and 5.9%); 2.0% while the song stands |
| CPU, two in one rack | 8.9% of a core, 13.1% in the browser's engine |

## Panels

One new file draws a whole instrument from a layout: `ui/kit/classic-panel.js`. It uses the rendered parts and their hands, keys and
names (`ui/kit/parts.js`, `ui/hw-controls.js`). The parts only these need are rendered by `tools/blender/classics.py`. They load
when shown, and fall back to flat drawing. The parts shared with the modular racks stay with the work on those.

## Order

1. The engine's five changes, and `Analog.h`.
2. SILVERFISH: sound, measures, presets, patterns, panel.
3. BOOM MACHINE, WALNUT, CLUB MACHINE, QUINTET, FIELD CASE, each whole before the next, each its own commit.
4. A short song with the first six: SIX IN A ROOM (`ui/spl/songs/six-in-a-room.spl`), two minutes in A minor.

5. The second round: the chip, WALNUT's and QUINTET's own faces, their programs, and ORRERY.

All five are done.

## Limits known from the start

- Twelve of a rack's knobs can be automated at once, here as in every rack.
- `EURO ACID BOX`, `EURO DRUM88` and `MONO32` stay as modules. So do the acid racks, which show how one is patched.
- Nobody here can listen. What is measured is set beside published figures, with their source. What has none is said to have none.
