# The modeller, rebuilt

The brief on 22 December 2026 was to rebuild the modeller and NEURON before adding more instruments. The goal was to let a fitted instrument share forces and signals with another model.

Sections 1–6 describe the design. Section 7 sets the acceptance tests. Compare those goals with the implementation report in section 9, which records the results and remaining gaps on that date.

To write a patch or add a unit, use [Working with the modeller](MODELLER-GUIDE.md).

## 1. What stands in the way now

At the start of the redesign, the fitted instruments and BUILT solved different parts of the problem.

| | The fitted instruments (PIANO, WIND, BRASS, GUITAR, STRUCK, PHYS) | BUILT |
| --- | --- | --- |
| Sound | fitted to recordings | not fitted |
| Joining parts | none: each is one closed function | real two-way joints between exciters, resonators and bodies |
| Input while sounding | one number a sample (`Tick(mem, pm)`), and `Ctl` once a block | one number for modulation, one for excitation |
| Memory | 4,096 floats and 2,048 bytes, the same for all | a pool built when the song loads |

NEURON joins four operators with a matrix of six modes. Every one is a one-way signal, one sample late. So nothing an operator does can push back on another, which is what makes a reed play a pipe or a string shake a bridge.

Three more limits:

- **A voice ends with its note.** Only what each instrument has arranged for itself carries over, so slurs, a bow already moving and a ringing body are special cases.
- **Nothing is shared between voices.** A crowd cannot ring in a piano's strings, and players in a section cannot affect each other.
- **`Ctl` has grown by a field for each instrument** (tongue, growl, bowMotion, brassMute). A new one needs the engine changed.

## 2. One interface for every model

A model declares what it is. The engine, the editor, SPL, the fitter and the tests all read the same declaration.

- **Inputs**, each with a name, unit, range, default, and rate (audio or control). Pitch, force, pressure, place, tension, size, damping and excitation have common names, so a modulation made for one instrument works on another. An instrument may add its own.
- **Outputs**: what it radiates (mono or side as well), and inner signals worth using, such as bridge velocity, contact force, mouth pressure.
- **Ports**: physical, two-way, mechanical or acoustic, with the impedance seen there. `Port.h` has the rules already.
- **Needs**: memory, slots, oversampling by part, and whether it takes unison.
- **Life**: what is reset at a note, what carries over, what belongs to the instrument and not the note.

There are no users to protect (decided 22 December 2026), so nothing has to sound as it did. Move the present kinds straight to the new interface, open their bridges, bells and bodies as ports, and delete what this replaces. A sound may change when the change is better or makes the design simpler.

## 3. Three lives

| Life | Holds | Examples |
| --- | --- | --- |
| Note | what one key does | a hammer's blow, a plucked string |
| Player | what one performer is doing, across notes | a bow's place and direction, breath, tongue, a singer's folds |
| Instrument | what all notes share | body, bridge, open strings, a crowd, a room |

A legato note takes over its player. A new note on a free player starts from rest. Work in the instrument life is done once for all its voices.

## 4. The player

A player turns notes, velocity, MPE, lanes and phrase marks into movements over time: bow speed and force, breath, lip, tongue, hand. It is a part like any other, so its movements can be modulated, recorded, drawn, or learned from measured playing. The engine stream turns MIDI and MPE into one value set for each note (`bend`, `press`, `slide`, `lift`, and their rate of change). The player reads that and nothing below it.

## 5. NEURON

- **Any model in any slot**, with all its inputs as destinations.
- **Two kinds of cable.** A signal, as now, from any output to any input. A joint, which is two-way and solved within the sample, between two ports.
- **Eight slots** or more, as a number the song's LIMITS can set.
- **Joints across voices** through the instrument life: every voice may drive a shared body, and hear it.
- **Everything can move during a note**, including size, material and shape. When a stored length or stiffness changes, the energy is accounted for, so growing a body cannot make it louder for nothing.
- One new format for patches and codes. The shipped presets, songs and demos are converted to it once, and the old readers are deleted.

### NEURON keeps changing

NEURON is never finished and never frozen. Any stream may improve it. While the rebuild is under way, changes go through the `modeller` branch so that two people do not rewrite one file.

Its patch is also something that moves. Cables, amounts, joints and even which model sits in a slot can change while a note sounds, by crossfade, with no click.

Ideas to build, best first:

1. **A cube of patches.** Eight corners, each a whole NEURON patch. The place in the cube is the sound, a path through it is a performance, and an MPE finger moves its own note through it.
2. **A rack in a slot, and NEURON as a module.** Either can hold the other, to a set depth.
3. **A cube as a body.** X is size, Y is material, Z is shape. A cello becomes a bell becomes a room while it is bowed.
4. **A patch that listens.** Another track, a kick or a voice sets where the patch is. The bass moves toward metal when the snare hits.
5. **Growth.** From one patch, make eight neighbours to hear, keep one, and go again. The kept ones are the corners of a cube.
6. **Memory.** A patch that drifts toward what has been played, and forgets slowly.
7. **Sections.** One patch, many players, each at a slightly different place in the cube, who hear each other.
8. **Patches as sequences.** Each step may carry a cable as well as a note.

## 6. Safety, cost and fitting

- A joint may lose energy and never makes any, except through a player's work, which is counted. Tests keep the books.
- A part that fails is reset and silenced alone. No allocation or lock while sounding.
- Oversampling is chosen by part. LIVE, HIGH and EXPORT quality set it.
- The fitter reads the declaration: names, ranges and defaults, with one native renderer for all models that plays notes and phrases. The hearing score is separate and can be changed.
- New sound-making code goes in new files. The fields added to `Ctl` for one instrument move into its declaration.

## 7. Done when these work

1. Every shipped preset, song and demo plays on the new modeller: in tune, at its level, not silent. A changed sound is measured against its recording, where there is one, and is no further from it.
2. A new model can be added in one file and a line in a list, and appears in the editor, SPL, NEURON and the fitter.
3. A reed plays a fitted cello string, two-way, in tune over two octaves.
4. A shout drives a piano's open strings, shared by all voices, and costs one set of strings.
5. A drum's shell grows to twice its size within a note, with no jump and no gained energy.
6. A bowed phrase of four slurred notes and a bow change plays on one player's unbroken state.
7. An MPE slide moves one note's bow place, and only that note's.
8. Random patches, joints and parameters for an hour of fuzzing: no fault, no runaway, no sample that is not a number.
9. Cost: the figure for each instrument and each joint is written down. More than today is fine where it sounds better.

## 8. Order

The original design depended on a shared declaration for each kind and on memory that followed the lifetime of a note, track or song. Opening ports then allowed the player, moving bodies and other units to exchange forces. Section 9 records which of the proposed checks ran.

## 9. Where it stands, 22 December 2026

How to write a patch or a unit is in [MODELLER-GUIDE.md](MODELLER-GUIDE.md).

| Item | State |
| --- | --- |
| 1. Shipped content | The presets and songs with stored hashes render as before, apart from those that play bowed strings: five presets and FUGUE STELLATE, which now have their wood. Nothing has been converted to a new format, and the old readers remain. |
| 2. A model in one file | True of units: one file, with `S88_UNIT(name)` in it, and no list to edit. It is then in NET patches and SPL. There is no editor for a patch yet, and the fitter does not read declarations. |
| 3. Reed on a cello | Passes: 0.9 to 3.9 cents flat over keys 36 to 60. |
| 4. Shout on a piano | Passes with a stand-in, the `crowd` unit on `open_strings`. One voice costs 34 and eight cost 57, where the strings alone are 24. No shouting voice exists. |
| 5. Growing drum | Passes: the energy never rises, the pitch falls an octave, no jump. |
| 6. Slurs | Passes: one string voice and one bow a track. The median dip is under 1 dB, from 5 to 7 on poly tracks. |
| 7. MPE | Passes, through the engine's own MPE: sliding one note changes the other by exactly nothing. |
| 8. Fuzzing | `tests/fuzz/fuzz_net.cpp`. It found a recorder driven past sense at 2,570 times full scale. A unit's output now bends over from 16 and stays under 32. It also found that the FM table was read one point past its end, in FM voices everywhere; mended. |
| 9. Cost | Below. |

Costs are for one voice, against one `osc` in a patch (about 30 ns a sample on a busy machine).

| Unit | Cost | Unit | Cost |
| --- | --- | --- | --- |
| open_strings | 24 | body | 3.8 |
| string | 4.4 | tube | 3.6 |
| cello | 3.2 | crowd | 2.7 |
| doorstop | 2.4 | wood (violin) | 2.2 |
| filter, delay, drive, noise, gain | 0.9 to 1.1 | hammer, bow, reed, lips, fold, jet | 0.5 |

A joint held rigid costs 1.0, a spring 1.2 and a turn 1.2. A cube of eight patches with two joints costs 14.

Added after the first machines and voices were built on units:

- **The song's time.** `Block::song` has the beat at the block's first sample, its step, the tempo and whether the song plays. Patches have `song.beat`, `song.bar` and `song.tempo`. A kind has `beat` and `running` beside `bpm`.
- **A kind as a unit** has its `detune`, `sub` and `pw` fields too.
- **The bowed strings keep books.** `work()` is what the bow gave and `lost()` is what is neither on the string nor gone through a port. The second must never fall. Over five ways of joining a cello, still and with every setting moving, it dips by at most 2.5% of the most the string held, which is the sample counted at one end or the other.
- **A player may belong to the instrument.** One bow, motor or press then plays every note's string, across the same 16-sample line as the other shared units. It has no note of its own: its pitch is 440 Hz and it is always held.
- **The plainest pairs work as first joined.** A jet played across `tube.edge`, the tube's new open end, is 5 to 8 cents sharp from 110 to 440 Hz at .07 to .31; on the shut end, `mouth`, it had jumped to other notes. A bow leans up to sixteen times its weight and sooner: a bell reaches .45 within a second, where it had stayed under .005. A plain wooden `body` also speaks, but two semitones flat: friction pulls a broad resonance down. `build/s88graph players` checks four pairs.

Still to do: ports on the piano, guitar, reeds, brass and struck models; quality settings; one format for patches; slots counted by LIMITS (the engine stream has the setting).

### Which other models are too smooth

`tools/model_lab/smooth.py`, recorded against modelled, the median note. Nothing was changed.

| Model | Scatter of the partials, dB | Scatter of their decay rates, octaves | Between the partials, first 120 ms, dB |
| --- | --- | --- | --- |
| Nylon guitar | 6.8, 5.1 | 0.4, 0.1 | -20, -14 |
| Steel guitar | 7.7, 3.5 | 0.5, 0.2 | -9, -7 |
| Electric guitar | 6.6, 7.7 | 0.5, 0.2 | -32, -33 |
| Upright bass | 6.9, 5.5 | 0.4, 0.4 | -12, -16 |
| Harp | 6.9, 3.8 | 0.5, 0.2 | -14, -20 |
| Ukulele | 6.4, 3.4 | 0.3, 0.1 | -16, -19 |
| Banjo | 6.3, 3.5 | 0.4, 0.1 | -11, -26 |
| Grand (PIANO) | 5.2, 4.9 | 0.7, 0.4 | -20, -23 |
| Stage grand | 5.4, 4.5 | 0.7, 0.1 | -20, -32 |
| Upright piano | 5.9, 4.5 | 0.8, 0.2 | -17, -30 |
| Harpsichord | 7.1, 6.6 | 0.7, 0.1 | -15, -21 |

Steel guitar, harp, ukulele and banjo are the smoothest. Except on the upright bass, the partials of the models die away too evenly, which a body joined two-way would change. The two struck pianos and the banjo lack the knock between the partials. Part of the scatter comes from where a string is plucked and from the room, and the steel guitar and ukulele have only 12 and 9 notes, so these are leads and not targets.

Drums are the other way round. Their scatter by twelfth octaves is 5.7 to 7.5 dB in the conga, bongo, frame drum, timpani, bass drum and toms, against 3.6 to 5.3 recorded: too few modes, not too smooth a body. The snare agrees (4.1 and 4.4).

## Research behind the listening tests

For most measured winds, two adjacent recorded notes differ by 5 to 6.6 dB when compared harmonic by harmonic. The best models scored 5 to 7 dB. At that scale a lower score on sustained notes can hide an unnatural attack, missing breath noise or a poor transition. Compare the [second score](FIT.md) with [listening tests](LISTENING-TESTS.md) before ranking a change.

The following research leads came from abstracts reviewed on 22 December 2026. Check the full papers and licences before relying on them.

| Gap | Lead | Note |
| --- | --- | --- |
| What people hear | [Thresholds for guitar models](https://hal.archives-ouvertes.fr/hal-01461755), [simulated and real trumpets](https://hal.archives-ouvertes.fr/hal-01504205), [inharmonicity](https://core.ac.uk/download/357253971.pdf) | weights for the new score |
| A score near to hearing | [Perceptual, neural, physical matching](https://arxiv.org/pdf/2301.02886), [similarity measures compared](https://webdocs.cs.ualberta.ca/~zaiane/postscript/sound_matching_IEEE.pdf) | the second finds that the best measure depends on the synthesizer, and advises listening tests |
| Bow force and speed | [Bowed responses of cello strings](https://zenodo.org/records/17782565), [cello bow kinematics](https://zenodo.org/records/10696680), [six cellists](https://zenodo.org/records/17207713) | robot and human |
| Bodies | [Bridge admittance of the violin family](http://mtg.upf.edu/system/files/publications/smac_adm_2013_v3.pdf), a 2026 violin set on Zenodo (10.5281/zenodo.18696785), Mores' 65 classical guitars | the first is a method with a passivity constraint |
| Direction | [Directivities of 41 instruments](https://arxiv.org/abs/2307.02110) | sources disagree on the licence, and two say non-commercial. Do not use until settled |
| Stable, cheap nonlinear parts | Scalar auxiliary variable methods, as in [a harpsichord model](https://arxiv.org/pdf/2612.14918) | known to drift in pitch after repeated blows unless corrected |
| Gradient fitting | [Differentiable modal synthesis](https://arxiv.org/abs/2407.05516), [a stable form](https://arxiv.org/abs/2601.10453) | tested on simulated strings, not on recordings |
