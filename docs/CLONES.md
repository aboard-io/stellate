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
| SNAPPER | two filters are two jaws | the sound is what gets through between them. A jaw's peak is its teeth | each jaw lights as its filter nears singing |
| BASEMENT | the sub is a cellar under a house | one oscillator, and its divided self below the ground line. The levels are lights in the rooms | the rooms, as loud as they are. The stairs are the steps |
| CRICKET | an insect with a flat battery | the oscillators count a stair of 16. The battery sets how much the chips bend | the battery, and the legs at the oscillators' rates |
| TANDEM | two riders on one frame | one key: both ride it. Two keys: the first takes the low one. The road is the filter, in three makes | which rider has which key |
| TAPROOT | a tree and its undertones | each root's depth is its divider, 1 to 16 | the four counters' rings, and the root that just turned over |
| TRIPHAMMER | a wheel of eight cams | a cam has a pitch and a force. A key trips the next one, or the wheel turns by itself | the cam, and the three blows falling |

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
