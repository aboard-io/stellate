# The lamps of a rack

Watch a module's lamps to trace signal through a rack. Every module has at least one lamp. Brightness follows the reading continuously and falls to zero in silence.

The `lamps` function in `ui/kit/rack-faces.js` selects lamps for built-in modules, custom modules and effects used as modules. Use the first table to interpret a reading and the second to see what each module measures.

| Colour | Kind | What it shows |
| --- | --- | --- |
| Red | level | How loud a sound is. A mixer's burns white past full scale |
| Amber, green | volt | A voltage: amber above nought, green below, brighter the further from it |
| Amber | open, cut | How far a gate or an amplifier is open; a filter's cutoff, 30 Hz to 16 kHz |
| Blue | pulse, stage, key, set | A gate or clock; the stage a sequencer is on; a key held; a switch that is on |

Lamp colors follow cable colors. On the 100, the red START and stage caps light up directly, as on the original hardware.

| Module | Before | Now |
| --- | --- | --- |
| Oscillators, noise, voices, drums, strings and pipes | none | level of what leaves it |
| LFOs, envelopes, slopes, random, sample and hold, offsets, attenuators | 281, 266, 257, 208 ENVELOPE and RANDOM | the voltage at each output, or one for several |
| Filters | none | cutoff, and level out |
| VCAs, gates, low pass gates | 292, 208 GATES, 110 | how far each is open; level out, but for those three |
| Mixers | 207 | level of each channel after its slider, and of the mix |
| Outputs | none | level, left and right |
| Effects: delay, reverb, phaser, shifter, folder, drive, body | none | level in, level out |
| Filter banks | 296 | level out; the 296 its strongest band too |
| Sequencers, switches, trigger patterns | 960, 962, 245, 246, 248, 208, 123 | one a stage, and the clock |
| Clocks, dividers, detectors, triggers | 230, 140, 208 PULSER | each pulse |
| Keyboards, ribbon, touch | none | a key held; pressure or velocity |
| Multiples, matrices, control panels | none | the strongest of what passes |
| Chandelier | a flame for each oscillator | how loud that voice is now, by how much of the oscillator is in the mix |
| Promenade | the walkers | where each copy is now, in ms, as the unit says it. They stand still when nothing sounds |
| Turnstile | the four numbers, the keys and the gate | the key each oscillator has, how loud it is, and how open the filter is now |
| Vespers | the slats, the light behind them, MIC | how open each shutter is now, how loud it is, and what comes in at MIC |
| Orrery, Quintet, Walnut, Silverfish, Field Case, 3 Oscillator Mono | their own | unchanged (`ui/kit/classic-panel.js`) |

## How it is measured

The page sends the engine a list of outputs (`rackLook`, at most 128). The engine looks at them every eighth sample of one
voice, the newest whose key is down, and sends the least, the most and the last of each 30 times a second
(`src/stellate88/RackLook.h`). Nothing is allocated on the audio thread, nothing is measured when no rack is on screen, and
watching changes no sample (`tests/lamp-taps.test.mjs`). A chord's other voices are not shown.

The key and switch lamps are the page's own knowledge. With an older engine, and in lessons, the page works out the control
side itself; what it cannot know has a line across it.

`node tests/browser/rack-lamps.mjs` checks that each module has a lamp, clear of every control, jack, screw and word.
