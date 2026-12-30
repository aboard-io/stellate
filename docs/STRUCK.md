# STRUCK: struck and plucked keyboards, bars and bells by physical model, fitted to recordings

The STRUCK operator models the contact and vibration of 18 instruments. Choose a MODEL to change the instrument. For example, the **Vibraphone, model** patch uses VIBES.

| Family | MODEL values |
| --- | --- |
| Electric keyboards | TINE, REED, PLUCKREED, CLAV, STAGE GRAND |
| Strings | HARPSICHORD, UPRIGHT, GRAND |
| Bars, bells and other percussion | MARIMBA, VIBES, XYLOPHONE, GLOCK, CELESTA, CROTALES, CHIMES, MUSIC BOX, KALIMBA, STEEL PAN |

The 22 December 2026 implementation used [StruckKeys.cpp](../src/stellate88/StruckKeys.cpp), `StruckKeys.h` and `StruckKeysTables.inc`. NEURON programs 171–173 and 181–182 share its tine, reed, electric clavichord, marimba and vibraphone voices.

**Check one fit.** The vibraphone example needs external reference recordings. The repository stores the fitted values in `tools/fit/struck/fitted/*.json`.

```sh
sh tools/fit/struck/build.sh
python3 tools/fit/struck/fit.py vibes
python3 tools/fit/struck/where.py vibes
python3 tools/fit/struck/baseline.py vibes "Vibraphone, model"
python3 tools/fit/struck/listen.py vibes
```

Review errors by register, dynamic, frequency band and time. Open `build/listen/index.html` to compare both versions with the recording. The separate `tables.py` step writes every fit to `StruckKeysTables.inc` at matched loudness.

**Steel pan exception.** The strike was tuned separately. Repeating the general fit for the pan can discard those adjustments. See the final section for the key-by-key procedure.

## The voice

1. **The blow.** A mass is thrown at the thing it strikes, over a spring that stiffens as it is squeezed (`F = K d^p`, with a
   loss that follows the speed: Hunt and Crossley 1975, Stulov 1995), stepped four times a sample until they part. So a
   harder blow is shorter and brighter by itself, and the bar's own movement pushes back. `TAU` is the time of contact at
   full speed, `FELT` is p, `LIGHT` the hammer's mass against the mode's (over 1 in a piano's treble, where the hammer
   outweighs the string), `VLO` the speed at velocity 0. `FIRM` is the share of the spring that is plain, so the softest blow
   has an end: without it soft high notes sank under their own knock. A plucked
   instrument (`PLUCK`) is drawn aside and let go instead: every mode starts at its place, blunted by the time the edge takes.
2. **The modes.** Each a decaying sinusoid. A bar's, tine's or reed's are described one by one, each a line of pitch, decay
   and level over the keyboard; a string's follow from its stiffness, its three losses (`LOSS0 + LOSS1 f + LOSS2 f^2`, f in kHz),
   the place it is struck, and the board's response in half octaves. A string swings two ways, the second losing less.
3. **The air.** A tube under a bar is a resonator driven by the lowest mode. A bar is heard by its acceleration, so the
   push of the blow itself is not heard as a thump. The vibraphone's fans open and shut the tube.
4. **The pickup.** A tine moves a coil's flux, a reed the charge on its plate: both through `1 / (1 + u^2)` of their place,
   so the harmonics come from the swing against the pickup's width, and grow as the note is played harder (Falaize and
   Helie 2017). Then the coil's own resonance.
5. **The knock.** Two bands of noise driven by the blow's force: the contact, and the frame or case behind it.
6. **The pan.** Each mode is driven by the square of the bending of those under it (`FEED`): the octave and twelfth swell
   in. Never by its own, which would run away.
7. **The board.** `RISE` is how long a board or box takes to fill, in milliseconds: the sound comes up, the knock does not wait.
8. **Note off.** What has a damper is damped over some ten milliseconds, at `DAMPT`; what has none rings on. The harpsichord's
   jack falls back past its string and is heard to land.

Each key differs a little from its neighbour, always in the same way (`VARY`), and each blow lands a little elsewhere.

## Parts of the electric clavichord

What a player of one uses is part of its voice, so it is in the device, in automation and in presets, and on the Table.

| Control | Field | What it is |
|---|---|---|
| PICKUPS | `cons` | four settings, a quarter each: under the strings, over them, both, both turned against each other |
| ROCKERS | `sub` | the four tone switches, sixteen settings. 0 is all of them down, 100 all up, which is silent |
| MUTE | `breath` | the slider at the end: loss on every mode, the high ones most, also while a string rings |
| TIP | `dens` | the rubber's age. 50 as it was fitted, under it crisp, over it dull. Old tips hold the string after the key is up, no two for as long, and some let go twice |

A song that sets none of them sounds as it did while its keys are down, at velocity 100: compared over six keys, the same to the
last bit. Two things are new in every song:

- **The bite.** The fitted voice got louder with the touch and hardly brighter: at F1 its spectral centroid went from 445 Hz to 452 Hz over
  the range of the touch. It now goes from 232 Hz to 765 Hz. Velocity 100 is where it was.
- **The let-go.** The key up, the tip leaves the anvil. The string is then one long one with the part behind the anvil, so its pitch falls a
  little (0.6 to 2.8 semitones), and the yarn has it from the first moment. How loud that is depends on what the string still held: much
  after a short note, next to nothing after a long one, less with the mute in.

How it is made, where that is not plain from the table:

- **The pickups.** The published model has the bridge pickup 4 cm from the bridge under every string, and the other from 18.5 cm (the lowest) to
  6.5 cm (the highest). The one over the strings is put at those 4 cm. The one under them stays where it was fitted: against the three
  samples it is 3.8 dB off there, 4.2 dB at the bridge, 4.4 dB at the published middle. On the Table it is drawn at the published place, so
  there the picture and the sound differ. Set against each other the two are balanced at the lowest partial, and evened out from key to key.
- **The tone switches.** Four gentle ways into one load, which add up to the plain sound with all of them down. With SOFT up, E3 loses some 2 dB.
  (They were filters of 24 dB an octave, and took 45 dB.) BRILLIANT has a coil's resonance, near 3 kHz.
- **No resonance of the pickups themselves.** The published measurement has them level within 1 dB, and the samples ask for none.
- **The mute** all the way in leaves a chuck, 30 dB down in some 25 to 30 ms. Two of the keys measured take 50 and 70.
- **The touch.** Harder than velocity 100 a string starts up to 4 cents sharp and settles. Under 57 a note is a ghost: shorter and duller.
  A key pressed on after its note bends it with the ordinary pitch bend only: the engine gives a model no pressure of its own.

Chosen, and measured on no instrument: the lengths of the strings (74 cm to 14 cm), 2.5 cm behind the anvil, the corners of the four switches
(380, 600, 2600 and 3000 Hz), how much the bite is, and how long old rubber sticks. The coil's 3 kHz comes from two values read off a damaged
excerpt. The sources and what they do say are in [TABLE-MODELS.md](TABLE-MODELS.md).

To listen: `node tools/listen/clavkeys.mjs` writes four short WAVs into `build/listen/clavkeys`: the pickups in turn, the mute, the wah, a bass line.

`node tests/clavkeys-parts.test.mjs` holds all this.

## The fit

Every fifth key is held out: never measured, never fitted, and the judge of the result. Pitches, decays, stiffness and
losses are measured from the recordings, not searched. The rest is moved by damped least squares until the notes, rendered
by the engine's own code, match the recordings in third octaves over ten stretches of time (`hear.py`). The error is in dB,
weighted by how much is heard there. For scale, two neighbouring recorded keys of one instrument differ by 8 to 10 dB.

Two things cost most to find. A room's rumble under 20 Hz, cut across where a note starts, leaks over every band of the
strike: the recordings are high-passed first. And a narrow-band measurement cuts a pair of close modes, or a long ring,
short: what rings longer than 0.3 s is measured again over its whole length.

A fit is also held to an instrument's own range of loudness: a soft blow's ring may fall 38 dB under the hardest, a middling
one's 21 (`MOST` in `fit.py`). The recordings say little there, and without it a fit may leave a soft note nearly silent.

## How close

Average error in dB on the held-out keys, every sound played through the whole engine at the velocities the recordings
are marked with (`baseline.py`). Less is closer.

| Instrument | Nearest sound before | Before | Now |
|---|---|---|---|
| Tine | the voice NEURON had | 10.7 | 6.0 |
| Reed | the voice NEURON had | 10.2 | 6.6 |
| Pluckreed | SAMPLED EP | 14.3 | 6.1 |
| Harpsichord | HARPSICHORD (samples) | 7.7 | 6.7 |
| Stage grand | MODEL GRAND | 9.6 | 6.8 |
| Upright | MODEL GRAND | 9.9 | 9.5 |
| Grand | MODEL GRAND | 8.8 | 7.3 |
| Marimba | the voice NEURON had | 12.5 | 6.0 |
| Vibraphone | the voice NEURON had | 12.4 | 6.2 |
| Xylophone | XYLOPHONE | 14.2 | 7.1 |
| Glockenspiel | TABLE BELLS | 19.1 | 8.8 |
| Celesta | CELESTA | 10.6 | 7.4 |
| Crotales | FM BELL | 18.8 | 10.3 |
| Chimes | TUBULAR BELLS | 12.9 | 8.7 |
| Kalimba | KALIMBA | 15.0 | 8.4 |
| Steel pan | STEEL PANS | 13.8 | 9.1 |

What is weak. The electric clavichord and the music box were set from three of the engine's own samples each: nothing was held out,
nothing is proved. The chimes had 22 recordings, four held out, and fit those they saw much better (4.7 against 8.8). The
upright's soft layer was played softer than it is marked: at its own speed it is 7.3. Soft high notes on the pianos are too
bright. The crotales' soft notes and the pan's upper partials are the furthest off.

Tried and left out: a random difference from key to key (0.1 dB worse), a scatter of phase from the board on struck strings
(0.5 dB worse), and letting a pan's modes drive themselves (unstable).

## The steel pan's strike, by ear

On 22 December 2026 the owner called the steel pan good but its attack too plosive. Against the recordings, note for note, the strike's noise sat too
low and rang too long (365 to 1365 Hz, and a thump of 0.7 s), and the partials above 1.8 kHz swelled in where the real ones are there at once: a dull burst
that opens. The noise is now at 1.8 to 2.9 kHz and 13 ms, the thump 0.2 s, the mallet a third quicker, and the partials near the fourth harmonic
start 4 dB higher. The median error over the first 0.4 s, by band, register and dynamic, on strokes held out: 6.1 to 5.3 dB. These numbers were fitted apart
from `fit.py`, so running that for the pan again would lose them. Still wrong: from 1.8 to 3.6 kHz the first 12 ms are about 9 dB short.

On 25 December its partials were fitted again, key by key (`tools/fit/struck/pan.py`, which leaves the strike alone). The third to the eighth had stood 15 to
20 dB too high after the swell, because `recordings.py` had missed half the recordings: those of the second session, which has all the low octave's softer strokes.
On keys held out the partials' error went from 9.3 to 5.9 dB. The strike came nearer at the middle strengths (4.8 to 3.3 dB by band) and a little further at
the hardest (5.2 to 5.7: it is duller there than the recording above 1.8 kHz).

## Kettle drum

**Kettle drum, built** and GM 47 play the [BUILT kettle](../ui/spl/instruments/kettle.spl).
The [mallet](../src/stellate88/PortNet.h#L864) drives a [membrane over an air spring](../src/stellate88/PortNet.h#L610).
Velocity sets mallet speed. Where the mallet lands changes how strongly each mode
sounds through the Bessel function evaluated at that radius.

For the direct preset, [kindStart](../src/stellate88/KindVoice.cpp#L579) varies
just those two inputs. These amounts are **judgments**. Add a uniform offset
up to ±0.08 to normalized velocity and a triangular offset with standard
deviation 0.012 to the normalized rim control. Above 220 Hz reduce both
in proportion to the period to keep high notes even. Clamp both to 0–1.
The written stroke takes its dice from the song seed, track, position, key
and operator. A live stroke uses its count in place of song position.

A bend or slur that retunes the head draws no new stroke. Tuning, contact,
decay and key-up retain their release 1154 behavior. Short and long notes
both ring freely. The standalone KETTLE operator and custom graphs are unchanged.
See [the stroke tests](../tests/struck-variety.test.mjs).
