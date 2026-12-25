# The preset library

Every sound, kit, effect, phrase and part in the app is in one tree, under one kind of name, and found through one small
program. The presets are SPL in [`ui/spl/presets`](../ui/spl/presets); `node tools/presets.js` runs them, checks the rules
below and writes `ui/presets/*.json` and the index, `ui/presets/library.json`.

Nobody has listened to the library as a whole. What this page says about how a preset sounds comes from measurements and
from how the preset is built.

## The rule for a name

1. Say what it is, in plain words and sentence case: `Warm bass`, `Slow strings`, `Small hall`.
2. If it copies an instrument, put how it is made after a comma: `Grand piano, sampled`, `Grand piano, model`.
3. An invented sound needs no comma. Name it for its character first, then its kind: `Rubber acid bass`.
4. A kit ends in "kit", an effect chain in "chain", a drone in "drone".
5. At most 24 characters. No model numbers, years, brands or people.

The words after the comma are fixed:

| Word | What it promises |
|---|---|
| model | Worked out from how the instrument moves. No recording is played |
| sampled | A recording |
| cube | A cube of short waves taken from a recording, moved through by touch and time |
| FM | Four operators bending one another |
| 6-op, 4-op | One six-operator or four-operator FM voice |
| synth | Plain synthesis, named for what it is like |
| sung, spoken | The singer or the reader: type the words |
| built | Parts joined at their ports ([INSTRUMENT.md](INSTRUMENT.md)) |
| neural | A whole NEURON sound |

`node tools/library.js` checks all of it: names, places, tags, that each name is used once, and that a preset saying "model" or "6-op" has such an operator. `tools/presets.js` runs the same check and stops on a
fault, so a preset that breaks the rule cannot be written.

## The kinds of sound

A track has one kind of sound: NEURON, CUBE, SAMPLE, AUDIO, STUDIO or VOICE. The buttons are at the start of its sound row,
and the menu beside them has that kind's sounds only. The rule is in [`ui/sound-kinds.js`](../ui/sound-kinds.js), under
THE RULE, and nowhere else:

- A sound is filed by its loudest source. Waves, cubes, phase distortion and vector sounds are CUBE, a recording that notes
  play is SAMPLE, and one that says words is VOICE.
- Every other source is worked out by a model or a formula, and is NEURON: the physical models, FM, grains, noise.
- Four mixed voices are NEURON whatever is in them.
- A kit is SAMPLE when most of its pads are recordings, else NEURON. There are no kits of the other kinds.
- A rack, a drone or a studio is STUDIO.
- A recording with a pitch is SAMPLE. A drum hit or a found sound is AUDIO, and goes on the timeline as a clip.

`tests/sound-kinds.test.mjs` fails if a sound in the library has no kind, or a list is neither a kind's nor known not to be
a sound.

## The tree

A preset has a shelf, a family (`cat`) and a group. The one list of places is
[`tree.spl`](../ui/spl/presets/tree.spl).

| Shelf | Families |
|---|---|
| Instruments | Init, Keys, Guitar, Bass, Strings, Brass, Woodwind, Voice, Mallets, Synth, Texture, Drums |
| Kits | Init, Drums (acoustic, electronic, percussion, chip) |
| Effects | Init, Space, Echo, Modulation, Drive, Dynamics, Filter, Pitch, Rhythm, Wear, Chains |
| Phrases | Grooves, Mangles |
| Parts | Operators, Neural parts, Waves, Recordings, Racks, Effect circuits, Aging machines |

The family is the instrument or the job. How a sound is made is never a place in the tree: the old FM6, FM4, S84, CHIP and
SAMPLED categories are now the word after the comma, or a tag. Chip sounds keep a group in Synth because they are an idiom
of their own.

## Tags

A tag says what the place cannot. Some are given by hand, some are read from the sound.

| About | Tags |
|---|---|
| Engine (read) | analog, wavetable, fm, physical, sampled, additive, spectral, formant, chaos, vector, built, sung, neural, chip |
| Character | bright, dark, slow, long, heavy (measured), soft, wide, growl, noise |
| Playing | held, short, legato, glide, slide, chord, harmony, arpeggio, drone, accent |
| Articulation | hammer, mallet, pick, finger, slap, mute, palm-mute, arco, pizzicato, tremolo, breath, swell, vibrato |
| Voice | lyrics, spoken, vowel, aah, ooh |
| Control | mpe: the three axes of an MPE key are used |

Register is not a tag. `home` is the note a preset is previewed and levelled at. A preset without one is levelled at C3 (48)
and previewed at its family's.

## Where everything lives

| Kind | How many | Where | Loaded by |
|---|---|---|---|
| patches | 388 | `ui/spl/presets/patches/*.spl` | `ui/presets/patches.json` |
| kits | 37 | `ui/spl/presets/kits/*.spl` | `ui/presets/kits.json` |
| fx (send effects) | 34 | `ui/spl/presets/fx` | `ui/presets/fx.json` |
| inserts | 127 | `ui/spl/presets/inserts` | `ui/presets/inserts.json` |
| chains | 8 | `ui/spl/presets/chains` | `ui/presets/chains.json` |
| mangles, grooves | 28, 20 | `ui/spl/presets/mangles`, `grooves` | `ui/presets/*.json` |
| ops (one operator) | 132 | `ui/spl/presets/ops` | `ui/presets/ops.json` |
| programs (NEURON) | 32 | `ui/spl/libraries/universal-gm.spl` | the NEURON engine, by number |
| models (NEURON) | 85 | the engine; listed in `ui/spl/presets/models` | by the engine's name |
| gm (General MIDI card) | 128 | `ui/os/app/gm.js`, `ui/cards/gm.json`; listed in `ui/spl/presets/gm` | the card, by number |
| drones | 36 | the drone lab; listed in `ui/spl/presets/drones` | the lab |
| recipes (NEURON) | 84 | the NEURON editor; listed in `ui/spl/presets/recipes` | the editor |
| waves | 93 | `ui/tables.json` | table name |
| recordings | 242 | `ui/samples.json` | sample name |
| racks | 242 | `ui/spl/racks` | rack id |
| effects (circuits) | 49 | `ui/micro` | file name |
| wear (aging machines) | 7 | `ui/loss` | file name |

The first eight kinds are the presets proper. The rest keep their data where it was, and the index lists them so that one
search finds everything; `ref` is the name or number each goes by at home. The engine itself still uses its own names for
models and recipes. Genres choose instruments by name (`ui/genres.json`) and are not presets.

## One sound for each thing

The library holds a sound because it does something no other does. In December 2026 it went from 817 presets to 697, and
these went:

- cubes that copied a piano, a guitar, a bass, a wind, a brass or a bowed instrument that has a recording or a model
- 4-op, 6-op and FM imitations of acoustic instruments
- the early models that a better model replaced: reed pipe, jet flute, wood bar, rosin string, the first concert grand
- near duplicates: extra pads, leads, chip sounds, drones and choirs, and inserts and spaces a few settings apart

An instrument may still have both a recording and a model. Many genres play the recordings, and the models are being
rebuilt. When a model is the better of the two, and someone has listened to say so, its recording can go.

WILD then added 43 sounds and 15 operators ([WILD.md](WILD.md)): people shouting, birds, machines and ice. They brought two places to the
tree, Machines in Texture and Wild in Operators.

There are no old names. A preset is found by the name it has, in any case: `S88Library.named(list, name)`.
[`tests/preset-uses.test.mjs`](../tests/preset-uses.test.mjs) reads every script, lesson, tutorial and page, and every
genre, and fails if one names a preset that is not in the library.

## Looking things up

[`ui/library.js`](../ui/library.js) draws nothing. A picker is drawn from what it returns.

    await S88Library.ready()
    S88Library.search('warm', { shelf: 'Instruments', tags: ['held'] })
    S88Library.tree({ shelf: 'Effects' })
    S88Library.tags(items)
    S88Library.similar(item.id)
    S88Library.phrase(item)
    await S88Library.load(item)

`search` puts the best match first and looks at the name, tags, group and description. `phrase` gives a few notes
at the item's home, or a bar of drums. `icon` is the family's own key; `glyph` is the nearest icon there is today. `similar`
and `cost` come from a survey, not from anyone's ear.

## Sounds like one another

`ui/presets/alike.json` has a fingerprint of every sound that can be heard, and of every drum of every kit: 53 numbers for
how bright, long, noisy, harmonic, rough, thick and wide it is, how it starts and how it moves
([`ui/alike-ear.js`](../ui/alike-ear.js)). [`ui/alike.js`](../ui/alike.js) says what is near what and how two sounds differ.

    node tools/make_alike.mjs            after a preset, a rack or a recording changes: measures only those
    node tools/make_alike.mjs --all      after the engine or the ear changes: about two minutes on 16 cores
    node tools/judge_alike.mjs           how good the neighbours are, against chance and against the names

Each is played by the built engine, one note at its home. Loudness is kept apart, from four notes, and is only used to play
the sounds of a list equally loud. `tests/alike.test.mjs` fails when a sound has no fingerprint or an old one.

## Adding a preset

    push(presets, patch({
      name: "Warm bass", cat: "Bass", group: "Synth bass", tags: ["held"],
      about: "A low saw behind a closed filter.",
      patch: {algo: 3, cut: 80, ops: [{type: "OSC", wave: 2}]},
    }))

1. Put it in the file for its family and run `node tools/presets.js`.
2. Give `home` if it is not played around C3 (48).
3. Measure it for [the list of sounds like one](#sounds-like-one-another): `node tools/make_alike.mjs`.
4. Level it: `build/s88level presets ui --write --only "Warm bass"`, then `node tools/presets.js` again.
5. Survey it, if you like: `build/s88survey ui --only "Warm bass"`.

**Bowed strings.** Strings has groups for Violin, Viola, Cello and Double bass. Name them `Violin, model`,
`Viola, model` and so on; a different way of playing goes in front (`Pizzicato viola, model`) and in the tags (`arco`,
`pizzicato`, `tremolo`). If the operator type is new, add it to `MADE` and `ENGINE` in `tools/library.js`.

**MPE.** An MPE preset goes in the family of what it sounds like, with the tag `mpe`. It gets no family of its own.

**Renaming or removing.** Change the name, or take the preset out, then run `node tests/preset-uses.test.mjs`. It lists each
place that still says the old one.

## Levels

Each patch is trimmed to -20 LUFS alone, at its home, over the loudest 400 ms of a two-second note. Speaking presets are
measured on their own words and singers on a held vowel. No trim may take a preset over -1 dBFS.
