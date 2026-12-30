# Twelve plug-ins

Each row is one host identity in AU, VST3
and CLAP. The catalog owns the codes. Drone Lab and Loop Lab keep their codes. The catalog retires every other
previous code, including the universal instrument. There are no aliases. One shell reads one content-deduplicated archive per format.

| Device | Factory content and editor |
| --- | --- |
| Model | Physical models including piano, guitar, strings, brass, winds and struck sounds. Show the current instrument and its controls. |
| Rack | Rack patches including Silverfish, Walnut, Quintet, Field Case, Orrery, Hundred and West Distributor. Expose the assigned panel controls. |
| Analog | Oscillator patches, filter and envelope |
| Cubic | Table patches and cube coordinates |
| FM | Operator patches and modulation |
| Sampler | Sample patches with the factory ROM |
| Voice | Vocal patches and singer cards |
| Drums | Kits including Boom and Club Machine, with playable pads starting at MIDI 36 |
| Clockwork | Room clockwork scores including wheels, combs, Geneva mechanisms, marbles, mallets, pendulums and gears. Derive phase from the host beat, render sound and send strikes to available note outputs. |
| Drone Lab | The four-voice desk, tunings, motion and feedback |
| Effects Grid | Stereo insert graph with serial paths, branches, joins, Lab recalls and optional key input |
| Loop Lab | Independent four-deck looper with the existing palette and transport controls |

## Presets and automation

Compile the app library at build time. Use one ordered bank for the searchable
picture picker, AU factory presets, VST3 unit program list and CLAP discovery.
Check the product on load. A program number is local to its product. CLAP discovery prefixes the
eight-digit position with the catalog ID and a slash. The adapter rejects
keys from a different product. Saved components also carry the product ID.
Keep the shell and bank out of app startup. Instrument panels measure
1347 × 376 with sliders and minimum 44 px targets.

Reserve the first eight addresses in instrument-kit order for tone, edge,
source A, source B, front, tail, level and tune. Bind those roles to the
current sound and keep their host IDs fixed. The next six addresses are cutoff, resonance, drive, filter envelope,
decay and age. Model and Drums reserve another 101 addresses, one for each
model destination. The editor shows only destinations mapped by the patch.
For a kit the fixed strip edits the first pad. Four fixed-pitch racks
use Pan in the last position. Sympathy takes the played initial oscillator
at its audio inlet. The five autonomous West Distributor programs keep
the original paper instrument alongside the SPL racks. Their strip has
Fold, FM, two channel levels, two dial rates, Master and Spring. The next
six addresses cover the other two levels and rates, sine and mute.
Host values for the
eight roles are percentages. The destination tables in each bank row
translate these into the current sound's range, including envelope curves.
The [parameter ledger](../plugins/param-ids.json) records ranges and IDs. Keep the existing Drone and Loop lists.
Model and Voice accept MPE and CLAP note expression. Clockwork reads
tempo and beat position from transport. Eight room scores use tabletop
inserts. The ninth uses Machine Builder's Lullaby gear train and treats
transport play as the crank. The two controls are level and cloth, or
level and felt on the gear train. A note port sends mechanical strikes,
with release at the following block boundary.

## Routing decisions

Export the family device and one grid per populated strip, including audio
and returns. Keep Loop in the graph so its input and clock see exactly the
same branch and latency. Keep cells and joins in state. Reserve nine
addresses for each of 15 slots. Mix and On work across Labs. The next
six follow the first six parameter positions in the Lab. The last one
maps position nine, which keeps Beat Lab Freeze available to a host.
That gives 135 addresses regardless of the topology. The grid retains
other controls and timing data in its state. The 310 factory choices
come from ten Lab banks, each a starting point for a new graph.
A slot keeps its addresses when its effect changes. Use the engine's own
routing and delay compensation. See [set exchange](PLUGIN-SETS.md) for the offline checks.

## Rendering and verification

The producer resolves destinations against each engine snapshot before
publication. At each host event the adapter splits the block. The engine
applies changed controls in timestamp order after accepting the snapshot.
Save and editor reads reconstruct the document off the audio thread.
Offline Grid activation prepares processors for factory program events
that arrive before the first editor tick.

Run the native plug-in checks after the unsigned build. Use
`ctest --test-dir build/native -V -R '^plugin_bank$'` for the full table.
Four parallel jobs compare both channels of every program and its reopened
state with the app engine at 44.1 and 96 kHz with blocks of 64 and 512.
They check bypass after the fade, including the delay on a dry effect.
The legacy distributor comparison feeds its original normalized controls
into a separate instance of the paper instrument.

The audition uses MIDI 60 at velocity 100, or 36 on kits, a rolling clock
for mechanical scores and a stereo test signal for effects. The loudness
column uses the engine's integrated meter over one second at 44.1 kHz
in 512-frame blocks, three seconds for Clockwork. A silent attack gets
up to two seconds. Quiet means below −48 dBFS RMS or below the meter gate.
Gated-out sounds have no LU reading. Clipping means an absolute sample
peak of at least one in any run. These readings describe the test notes.

`plugin_panel` runs the compact instrument panels, keyboard gestures and
picture browser in the Node DOM. `plugin_picker` checks the reference,
category, image bytes and fallback artwork against the app picker.
Clockwork scores and insert palettes use their own groups because the
instrument picker does not list them. The native editor test checks frame
resizing, real-time and offline parameter placement and allocation counts.
