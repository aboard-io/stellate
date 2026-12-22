# The modelling plan

Agreed on 22 December 2026. It covers every modelled instrument. How one is fitted now is in [the fit](FIT.md).

## Why the present score is not enough

The score is the mean difference, harmonic by harmonic, on held notes. The best winds stand at 5 to 7 dB, and two neighbouring keys of one recorded instrument differ by 5 to 6.6 dB on most winds. A lower figure no longer says that a model sounds better. What the score leaves out is attacks, change over time, noise between harmonics, releases and the joins between notes.

## In order

The foundation comes first: [the modeller, rebuilt](MODELLER.md). It carries items 2, 3, 5, 6 and 7 below, and no more instruments are added until its ports are open.

1. **Judge better.** A blind listening page. A second score made of attack, each harmonic's course, noise, release and joins, weighted by what people can hear. Then find which figures agree with the listener.
2. **One body engine.** Many modes, measured at the bridge, shared by strings, guitars and pianos. It must be passive: a body never gives back more than it took. Starts when the strings and engine streams are merged.
3. **Unbroken state.** A new note starts from what the instrument was doing, in every family, as the cello now does. Fit phrases as well as notes.
4. **The player.** Bow, breath and finger movements learned from measured playing, and driving any model.
5. **Contact.** Finer time steps at the bow, reed, lips, hammer and pick only.
6. **Coupling and direction.** Sympathetic strings, shells, players in a section, and radiation that changes with pitch and angle.
7. **Quality.** More work for a solo or an export, less for a busy mix.
8. **Gradient fitting**, first on modal models (struck, plucked), where it is proven best.
9. **A small learned correction**, last, and only for what 1 to 8 cannot reach.

## Research to use

Found by a web search on 22 December 2026 and read as summaries, not in full. Check each paper, and each licence, before relying on it.

| Gap | Lead | Note |
| --- | --- | --- |
| What people hear | [Thresholds for guitar models](https://hal.archives-ouvertes.fr/hal-01461755), [simulated and real trumpets](https://hal.archives-ouvertes.fr/hal-01504205), [inharmonicity](https://core.ac.uk/download/357253971.pdf) | weights for the new score |
| A score near to hearing | [Perceptual, neural, physical matching](https://arxiv.org/pdf/2301.02886), [similarity measures compared](https://webdocs.cs.ualberta.ca/~zaiane/postscript/sound_matching_IEEE.pdf) | the second finds that the best measure depends on the synthesizer, and advises listening tests |
| Bow force and speed | [Bowed responses of cello strings](https://zenodo.org/records/17782565), [cello bow kinematics](https://zenodo.org/records/10696680), [six cellists](https://zenodo.org/records/17207713) | robot and human |
| Bodies | [Bridge admittance of the violin family](http://mtg.upf.edu/system/files/publications/smac_adm_2013_v3.pdf), a 2026 violin set on Zenodo (10.5281/zenodo.18696785), Mores' 65 classical guitars | the first is a method with a passivity constraint |
| Direction | [Directivities of 41 instruments](https://arxiv.org/abs/2307.02110) | sources disagree on the licence, and two say non-commercial. Do not use until settled |
| Stable, cheap nonlinear parts | Scalar auxiliary variable methods, as in [a harpsichord model](https://arxiv.org/pdf/2612.14918) | known to drift in pitch after repeated blows unless corrected |
| Gradient fitting | [Differentiable modal synthesis](https://arxiv.org/abs/2407.05516), [a stable form](https://arxiv.org/abs/2601.10453) | tested on simulated strings, not on recordings |

## Research nobody seems to have done

- Which faults give a model away in a phrase. No study of slurs and joins was found. Our own listening page can answer it for us.
- Gradient fitting of a full instrument to recordings.
- Recordings still missing: oud, shakuhachi, pan pipes, melodica, tonewheel organ. For bowed strings, playing that is known to have no vibrato.
