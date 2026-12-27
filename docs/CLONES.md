# The clones

[Stellate](README.md) · [the classics](CLASSICS.md) · [the cabinets](RACKS.md) · [the Synth Book](SYNTH-BOOK.md)

One maker, Behringer, has rebuilt most of the well-known synthesizers. This page is the list of them, which of those architectures
we have, and what ours are. The makers' names are in this document and in the history in the Synth Book, never on a panel.

## Monosynths

### The survey

Made on 27 December 2026 from a web search's summaries. The container's network lets no page be opened, so nothing here was read
at its source: check a row before you build on it. "Heard for" is common opinion, not a measurement.

| Their clone | After | Architecture | Heard for | Ours |
| --- | --- | --- | --- | --- |
| Model D, Poly D, D Mini | Moog Minimoog | three oscillators, mixer, 24 dB ladder | the mixer driving the ladder | WALNUT |
| TD-3 | Roland TB-303 | one oscillator, diode ladder, sequencer | accent and slide | SILVERFISH |
| 2600 | ARP 2600 | three oscillators, ring, spring, cords | everything patched already | FIELD CASE |
| K-2 | Korg MS-20 | two oscillators, a high-pass and a low-pass that both sing | the scream | **SNAPPER** |
| MS-1 | Roland SH-101 | one oscillator, a sub from a divider, four sliders, a step sequencer | weight, and short envelopes | **BASEMENT** |
| Wasp Deluxe | EDP Wasp | two digital oscillators, a filter of logic chips, touch keys | rasp | **CRICKET** |
| Odyssey | ARP Odyssey | two oscillators, two keys at once, three filters over the years | sync, and the two notes | **TANDEM** |
| Spice | Moog Subharmonicon | two oscillators and four divided from them, four rhythm dividers, two rows | chords that grow downward | **TAPROOT** |
| Edge | Moog DFAM | two oscillators, FM, noise, ladder, eight steps | struck metal | **TRIPHAMMER** |
| Pro-1 | Sequential Pro-One | two oscillators, sync, poly-mod, 24 dB | modulation at audio rate | QUINTET with UNISON has the sound, not its sequencer |
| Crave | Moog Mother-32 | one oscillator, ladder, 32 steps, cords | the small one with cords | no. WALNUT and the cabinets are near |
| CAT | Octave The Cat | two oscillators with subs, mono or duo, cross modulation | dirt | no. TANDEM is near |
| MonoPoly | Korg Mono/Poly | four oscillators, sync, cross modulation, arpeggio | four round one key | no |
| Kobol Expander | RSF Kobol | two oscillators that slide from shape to shape, 24 dB | the shapes between shapes | no |
| Toro | Moog Taurus | two oscillators, ladder, bass | the pedals | no. WALNUT is near |
| Synthi AKS, AKS Mini | EMS VCS 3 | three oscillators, a pin matrix, a diode ladder | the matrix | the drawn cabinet ([RACKS](RACKS.md)) |
| JT-2, UB-1 | Jupiter-8, Matrix voices | a voice or two of a polyphonic | | see the polyphonic section |

Not found: the "double-tracking one with two of everything". No clone by that maker came up. Not confirmed: PHARA-O, GRIND, and the
filters in PROTON.

### What was built

Each is a unit (`src/stellate88/Unit*.cpp`), a rack that mounts whole, with a jack for every input and its own drawing
(`ui/kit/classics/`), twelve presets, eight front knobs, and a page in the Synth Book. The word in its library is its name:
`include "modular/monos"`.

| Ours | Its idea | What the drawing teaches | What its lamps say |
| --- | --- | --- | --- |
| SNAPPER | two filters are two edges of a band | the sound is what gets through between them, ribbon behind ribbon on a green tube (`docs/DISPLAYS.md`) | the note's partials, as high as the filters leave them |
| BASEMENT | one oscillator, and all it can be at once | a line for each of its waves over the same four turns, on a white tube, and what comes out under them (`docs/DISPLAYS.md`) | what comes out, as the filter has it now |
| CRICKET | two counters on a battery | rows of dies that count, each half as fast as the one over it: four of them added up are a saw of sixteen steps | the rows run as it sounds, and dim with the battery |
| TANDEM | two oscillators on two keys | one against the other as a figure, still when they are in a whole ratio; beside it the filter, in three makes | the figure's turning is their beat; under it the key that each has |
| TAPROOT | two tones and their undertones | each tone is rings on a field of dies, and one divided by 1 to 16 makes one ring in that many brighter | the four counters' marks as they come round, and a bulb over the step that is heard |
| TRIPHAMMER | eight steps, each a blow | a mark for each as high as its pitch and as bright as its force. A key strikes the next one, or they run by themselves | the step, its blow as it dies away, and the pitch as it falls |

### The circuits

New shared blocks are in `src/stellate88/Monos.h` and `MonoUnit.h`: a chip of four amplifiers, the two-pole pair with diodes (high and
low), the logic-chip filter, a ring of two integrators, a counted oscillator, an oscillator with sync, contours that charge. They run
at twice the rate, each filter solved with no delay in its loop.

Measured by `build/monos` (`tests/monos.cpp`), in the native build:

| | |
| --- | --- |
| The pair of diode filters against the circuit's equation, small signal | within 0.001 dB |
| Self-oscillation of those, 110 Hz to 3.5 kHz | within 3.5 cents |
| Slopes | 12 dB an octave for the two-pole ones, 24 for the ladder and the chip |
| The instruments' own tuning | within 2.3 cents |
| Self-oscillation over five octaves | SNAPPER 14 cents, BASEMENT 31, TANDEM's three 1, 34 and 25 |
| Aliasing | below −60 dB |
| Blocks of 8 against 16 | no difference |
| A sample, one voice, on a busy shared machine | 134 to 330 ns. Not a proof of the budget |

The 72 presets are trimmed to the loudness of the others (`tools/rack_levels.mjs`). Played for five seconds each with their own
patterns, all 72 sound, none has an offset, and four touch the master's limiter (`snapper-kick`, `tandem-picnic`, `tandem-sprint`,
`triphammer-chain`). The pages' 60 controls are each heard, and none
clicks or drops out under a held note (`tests/synthbook-real.test.mjs`). The 18 claims in the six records pass the book's ear.

### Chosen, not measured

- No machine was here, and nobody has listened. How far the diodes, the last of TANDEM's filters and the logic chips bend is by ear of nobody:
  it follows the published circuits where they give a figure and is a choice where they do not.
- CRICKET's stair of 16 and its battery are ours. How the old one made its saw was not confirmed.
- TAPROOT's rhythm dividers go to 16. The range of the original's was not confirmed.
- Two limits of the native test were moved while it was written: folding from −66 to −60 dB, and the greatest peak from 1.5 to 1.9.

### To hear

Each rack brings a pattern of its own: put it on a track and press play. Ten seconds of each: `snapper-shriek`, `snapper-throat`, `basement-stairs`, `cricket-rasp`,
`tandem-duet`, `tandem-puncture`, `taproot-ivy`, `taproot-clock`, `triphammer-anvil`, `triphammer`. What to listen for: does SNAPPER scream or
only whistle, does BASEMENT weigh enough, is CRICKET's rasp a pleasure.

### Next

MonoPoly's four oscillators round one key, and the Kobol's shapes between shapes: the two whose sound nothing here has.

### Where it came from

[Behringer, an encyclopedia's list](https://www.wikiwand.com/en/articles/Behringer) · [K-2](https://www.musicradar.com/news/behringer-reveals-all-about-k-2-its-korg-ms-20-analogue-synth-clone) ·
[MS-20](https://en.wikipedia.org/wiki/Korg_MS-20) · [the MS series](https://www.perfectcircuit.com/signal/korg-ms-series-history) · [SH-101](https://www.soundonsound.com/reviews/roland-sh101-retrozone) ·
[Electronic Dream Plant](https://en.wikipedia.org/wiki/Electronic_Dream_Plant) · [Wasp](https://www.soundonsound.com/reviews/edp-wasp) · [Odyssey](https://en.wikipedia.org/wiki/ARP_Odyssey) and
[its filters](https://www.musicradar.com/news/why-does-everyone-love-the-arp-odyssey) · [Subharmonicon](https://www.soundonsound.com/reviews/moog-subharmonicon) ·
[DFAM](https://www.synthtopia.com/content/2018/01/11/moog-announces-dfam-drummer-from-another-mother-analog-percussion-synth/) ·
[Kobol Expander](https://www.thomann.co.uk/behringer_kobol_expander.htm) · [Toro](https://www.thomann.de/be/behringer_toro.htm)

## Polyphonics

Read on 27 December 2026 from extracts that a search gave. The pages themselves could not be opened, so a fact here is only as good as the extract. "Status" is what the newest extract said, and may be wrong by now. The last column is common knowledge of the kind, not from the extracts.

| Theirs | After | What it is made of | Status | Ours | What is special |
| --- | --- | --- | --- | --- | --- |
| DeepMind 6, 12 | loosely the Juno-106 | 6 or 12 voices, two oscillators each, four effects | out since 2016 | the Synth Book's Juno-60, and any POLY track | a matrix of modulation, and effects as a part of the voice |
| Poly D | the Model D, with a fourth oscillator | four oscillators, one ladder: paraphonic | out | **TURNSTILE** | the oscillators are shared out among the keys |
| Pro-800 | Sequential Prophet-600 | 8 voices, 16 oscillators | out | QUINTET, the kind before it | the second oscillator and the envelope bend the first |
| UB-Xa | Oberheim OB-Xa | 16 voices in two halves, two filters | out | ORRERY has the later kind and the two-pole filter | two sounds at once |
| Wave | PPG Wave | 8 voices, stepped tables of waves into an analogue filter | out | the Synth Book's PPG, WAVE CUBE | the grain of a short table under a round filter |
| VC340 | Roland VP-330 | every key at once from one clock, two choirs, a vocoder of ten bands, a bucket ensemble | out | **VESPERS** | a voice opens the strings, band by band |
| Solina | the Eminent and ARP string ensemble | every key at once, sections, a triple bucket chorus | out | the Synth Book's string ensemble, and VESPERS | three delays that never agree |
| Polyeight | Korg Polysix | 8 voices, one oscillator and one under it, chorus, phaser and ensemble | to order; accounts differ | **PROMENADE** | the chorus stands in for the second oscillator |
| JN-80 | Roland Juno-60 | 8 voices, one oscillator and one under it, a stereo chorus | out in October 2026 | the Synth Book's Juno-60 | two speeds of chorus, and both at once |
| Polivoks | Formanta Polivoks | two oscillators, one key or two, a filter that growls | to order | no | the filter has no capacitors in the usual place, and is unruly |
| CS Mini | one part of a Yamaha CS-80 | accounts differ: one voice or three | to order | no | two filters in a row, and a ring modulator |
| DS-80 | Yamaha CS-80 | 8 voices of two layers | shown in 2019, not found on sale | no | touch on each key |
| Pro-16, JT-16 | Prophet-5 and -10; Jupiter-8 | 16 voices, by their names | not found on sale | QUINTET for the first | |
| none found | Moog Memorymoog | 6 voices, 18 oscillators, 6 ladders | | **CHANDELIER** | three oscillators pressing on one ladder |

**What we built, and why those.** CHANDELIER was asked for. Of the kinds that we lacked, three teach something the others do not: a chorus in place of an oscillator, one filter for many
keys, and a voice that opens strings. The hybrid with digital waves was the fourth. We have two of that kind already. The Polivoks filter and the two-layer CS-80 kind are the best of what is left.

### Memorymoog, as far as the extracts go

- 18 oscillators (CEM3340), envelopes on chips (CEM3310), a 24 dB transistor ladder for each voice. A review and a parts list disagree about the amplifier: CA3080 or CEM3360.
- Oscillator 2 can be locked to 1. Voice modulation goes from oscillator 3 and the filter's contour to the pitch and width of 1 and 2, and to the filter. The contour can also shape how much of oscillator 3 goes.
- Oscillator 3 runs from 0.2 Hz to 8 kHz.
- Unconditional contour: attack and release run whole, whatever the key does. Keyboard follow: shorter times higher up.
- Return to zero is told in two ways: that the contour starts from nothing at a new key, or that an old note's release is cut off. Ours is the first.

### Where the polyphonics came from

- Memorymoog: [Sound on Sound](https://www.soundonsound.com/reviews/moog-memorymoog), [Perfect Circuit](https://www.perfectcircuit.com/signal/moog-memorymoog-history), [Cherry Audio's manual of its own](https://docs.cherryaudio.com/cherry-audio/instruments/memorymode/vca), [Vintage Digital](https://www.vintagedigital.com.au/moog-memorymoog/), [a table of its parts](https://www.interlogic.jpn.org/memorymoog/spec.html), [Wikipedia](https://en.wikipedia.org/wiki/Memorymoog)
- VP-330: [Sound on Sound](https://www.soundonsound.com/reviews/roland-vp330-vocoder-plus), [Great Synthesizers](https://greatsynthesizers.com/)
- Choruses: [Florian Anwander on the Roland string choruses](https://www.florian-anwander.de/roland_string_choruses/)
- What is out: [MusicRadar's list](https://www.musicradar.com/news/all-the-synths-and-drum-machines-behringer-has-announced-and-their-current-release-status), [Behringer](https://www.behringer.com/), [Synth Anatomy on the CS Mini](https://synthanatomy.com/2026/11/behringer-cs-mini-do-you-want-a-3-voice-cs-80-inspired-portable-analog-synth.html), [Dubspot on the Polyeight](https://blog.dubspot.com/behringer-polyeight-2026), [The Synth Source](https://thesynthsource.com/), [MusicTech on the DS-80](https://musictech.net/news/gear/behringer-cs-80-clone-ds-80-bbreakthrough-update)

## Drum machines

As of December 2026. This rests on searches of the press and of reference pages: most of the pages themselves could not be opened
from where it was written, so a figure here is as those pages were quoted. The sources are at the end of the section.

| Theirs | After | The architecture | What is special in its sound | Ours |
| --- | --- | --- | --- | --- |
| RD-6 | Roland TR-606, 1981 | Analogue. A kick of two resonators, a snare, two toms, six square waves for hats and cymbal. The clap is their addition | Small, dry, much treble. The six squares, high-passed, are nearly all one hears of the metal | **MAYFLY**, new |
| RD-8, RD-8 MkII | Roland TR-808, 1980 | Analogue. Bridged-T resonators, six squares, noise | The long kick; toms and congas that hum; the ringing cymbal | BOOM MACHINE. Its steps now have chance, roll and tune |
| RD-9 | Roland TR-909, 1983 | Hybrid: analogue drums, recorded hats, crash and ride | A kick with a hard front; a snare of two oscillators; metal at a clock | CLUB MACHINE, whose metal is our own. Its steps as BOOM's |
| RD-78 | Roland CR-78, 1978 | Analogue, preset rhythms. They give it 15 sounds, 34 of the old rhythms and 32 patterns of one's own | Short polite rings, noise through narrow band-passes, a metallic beat of three high tones, a guiro, a tambourine | **SIDEBOARD**, new |
| LM Drum | LinnDrum, 1982, and LM-1, 1980 | Sampled, with analogue filters on some voices | 8 bits, companded; the pitch is the clock, 28 to 35 kHz; most voices have no filter after them; the hat's memory loops all the time and a gate opens on it | **LOOKING GLASS**, new. Nothing in it was recorded |
| BDS-3 | Simmons SDS-3, about 1978 | Analogue, four like channels, played from pads | An oscillator and noise, both bent by one envelope | **CASCADE**, new, nearer to the later SDS-V |
| Syncussion SY-1 | Pearl Syncussion SY-1, 1979 | Analogue, two channels, with an LFO | Sweeps and zaps, two oscillators for each | CASCADE's toms with BEND at its top (its *Disco* kit). An LFO is a route from the track |
| Edge | Their own, in the manner of Moog's DFAM | Two oscillators, noise, a filter, an eight-step sequencer of pitch and velocity | Percussion out of a monosynth | Not here as a machine. A rack can be patched so |

Relatives nobody has cloned:

| The machine | Why it matters | Ours |
| --- | --- | --- |
| Eko ComputeRhythm, 1972 | Usually called the first programmable drum machine. Sixteen steps on six rows of lit buttons, a slider and an output for each drum, rhythms kept on punched cards. Made in Recanati, Italy; perhaps 15 to 20 are left | **JACQUARD**, new |
| Simmons SDS-V, 1981 | A module for each drum: noise level, tone level, bend, decay, the noise's filter, a click | **CASCADE**, new |

### The five

Each is a drum track with its own circuits (`src/stellate88/DrumsMore.cpp`), a panel (`ui/kit/classics`), twelve kits
(`ui/spl/presets/kits/more-machines.spl`), twenty beats (`ui/kit/drum-beats.js`), a page in the Synth Book, a rack that mounts whole
with a jack for each drum, and an example to listen to (`ui/spl/examples/drums-NAME.spl`).

| Machine | Its circuits | Its one idea |
| --- | --- | --- |
| MAYFLY | Two rung resonators in the kick; toms that bend from the stroke; six squares for both hats and the cymbal, which steal from one another | A phosphor grid. A drum is rings, as wide as it is long and as close as it is high; over them stand the six square waves, and pulled apart they detune |
| SIDEBOARD | Small resonators, noise through band-passes, three tones for the metal beat, a guiro that scrapes over notches | A map of marquetry in dyed veneers. Each rhythm is a place in it. The puck stands between them, and what is played is likelier the nearer it is |
| JACQUARD | A coil and a capacitor for each drum. COIL is how full the core is driven, and a full core rings sharp | The card is the pattern. Flip it, turn it, shift it, or stack two and see which holes the light still gets through |
| LOOKING GLASS | The drums are worked out by us, kept in 8 bits by a μ-law, read by a clock that TUNE turns, and held between readings. The hat's memory loops all the time | The spectrum with a mirror in it, at half the clock. Turn TUNE and the mirror moves, and the drum's reflection with it |
| CASCADE | A triangle that falls, noise through a four-pole filter that falls with it, the click of the stick | Each drum is a fall: the lip is where the pitch starts, the pool is where it lands, the spray is the noise. Drag either end |

In all of them a second stroke loads what still rings, drums that are struck together pull each other down a little, and an accent
changes the tone and not only the level. LOOKING GLASS is the exception, as it should be: its accent is only louder, and its snare is
the same each time.

On each step, in these five and in BOOM and CLUB: a hit, an accent, a chance, a roll, a tune. The steps are the notes of the
track's pattern (`drum.step`, `drum.tune`, `drum.beat`), so the note editor shows the same, and changes it.

### The drums, measured

`tests/drum-clones.cpp`. *Published* is somebody else's figure. *Ours* means that no figure was found, and the number is only where
we chose to put it, held there by the test. Most are ours.

| | Here | Wanted |
| --- | --- | --- |
| MAYFLY kick, lower ring; its decay | 62 Hz; 80 ms | 60 Hz; 86 ms (Q 7), published |
| MAYFLY kick, upper ring | 128 Hz | 130 Hz, published |
| MAYFLY cymbal, its six squares | at 245, 306, 365, 415, 437, 619 Hz, each 27 dB or more over what is beside it | the same six, published from a simulation |
| MAYFLY snare; tom; closed hat, open hat, cymbal | 205 Hz, 50 ms; 167 Hz, 110 ms; 43, 305, 545 ms | ours |
| SIDEBOARD kick; snare; rim; claves | 64 Hz, 110 ms; 225 Hz; 1726 Hz; 2352 Hz, 32 ms | ours |
| SIDEBOARD low conga, high bongo; maracas; cymbal; guiro | 206, 624 Hz; 36 ms; 275 ms; 18 notches | ours |
| JACQUARD kick; tom; bell; cymbal | 57 Hz; 175 Hz; 816 Hz; 403 ms | ours |
| JACQUARD kick with its core full | starts 1.4 times as high as it ends | over 1.25, ours |
| LOOKING GLASS bell, an octave down | 281.6 Hz, from 563.1 | half, since the clock is |
| LOOKING GLASS, the first image of that bell | 36 dB under it | 34 dB, what holding each step makes |
| LOOKING GLASS hat, struck twice; snare, struck twice | not alike; the same to the sample | published; what a memory does |
| CASCADE kick; tom, both unbent | 50; 104 Hz | ours |
| CASCADE tom, a triangle: third harmonic over first | 0.109 | 0.111 |
| CASCADE tom's noise, two octaves up | 69 dB down; the filter shuts as the drum falls | a four-pole low-pass, published. 48 dB standing still |

Through the whole engine, the examples of 13 seconds: peaks at or under the master's ceiling of -1 dB, -18 to -21 dB on average, silence
when nothing plays, 8 to 11% of one core of a shared machine, of which 1% is the engine alone. A voice costs 13 to 360 ns a
sample (the older drums, 12 to 235). All kits of all five were run: none has an offset, and the largest jump from one sample to the next in a drum
that rings is under 0.15, which is its stroke.

**Not the same with every block size.** The same song twice is the same to the bit. With blocks of 64 in place of 128 the engine puts a
note one sample aside now and then, and drums whose oscillators run on between hits then start elsewhere in their wave. BOOM and
CLUB do this too, and did before.

**Nobody has listened.** All of this was made and measured by a program.

### Where the drum machines came from

- RD-78: [MusicRadar](https://www.musicradar.com/music-tech/behringer-releases-rd-78-a-usd199-roland-cr-78-clone-that-promises-to-bring-the-magic-of-the-70s-and-80s-back-to-life); the CR-78: [Wikipedia](https://en.wikipedia.org/wiki/Roland_CR-78), [Cherry Audio's manual](https://docs.cherryaudio.com/cherry-audio/instruments/cr-78/voice-edit)
- LM Drum: [MusicRadar](https://www.musicradar.com/music-tech/drum-machines/behringer-releases-lm-drum-a-usd399-linndrum-clone-that-its-calling-the-rebirth-of-a-legend); the LinnDrum: [Wikipedia](https://en.wikipedia.org/wiki/LinnDrum), [Vintage Synth Explorer](https://www.vintagesynth.com/linn-electronics/linndrum), [Electric Druid](https://electricdruid.net/?p=71361)
- BDS-3: [Gearnews](https://www.gearnews.com/behringer-sds-3-drum-synths/); the SDS-V: [Wikiwand](https://www.wikiwand.com/en/articles/Simmons_SDS-V)
- Syncussion SY-1: [Synthtopia](https://www.synthtopia.com/content/2024/06/03/behringer-syncussion-sy-1-drum-synth-now-shipping-priced-at-199/), [MusicTech](https://musictech.com/news/gear/behringer-syncussion-sy-1-drum-percussion-synth/)
- What is announced and what is out: [MusicRadar](https://www.musicradar.com/music-tech/synths/were-here-to-break-the-barriers-and-put-powerful-instruments-into-the-hands-of-real-musicians-not-collectors-heres-the-2025-update-on-all-the-synths-and-drum-machines-that-behringer-has-announced-that-arent-in-the-shops-yet), [Internet Tattoo](https://www.internettattoo.com/blog/behringer-drum-machines-guide), [drumsynthesizer.com](https://drumsynthesizer.com/blog/behringer-analog-drum-machine-shootout/)
- The TR-606's kick: [D. Schmidt, Monash University](https://users.monash.edu/~dschmidt/tr606/bd.html)
- The ComputeRhythm: [Reverb](https://reverb.com/news/an-eko-of-future-past-rare-drum-machine-still-fascinates-50-years-on), [Synthtopia](https://www.synthtopia.com/content/2021/08/30/the-eko-computerhythm-a-rare-programmable-space-age-drum-machine/)
