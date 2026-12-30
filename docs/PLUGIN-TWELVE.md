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
For a kit the fixed strip edits the first pad. A rack can leave positions
unbound when a control is fixed or needs an input. Host values for the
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

## Verification still needed

The family window shares a slider strip and uses the current patch's
labels, controls and artwork. The specialized app editors and all their
gestures have yet to be checked or reproduced. Check sizing, accessibility,
picture matches and the active parameter readouts in a host.

The adapter splits audio at incoming parameter timestamps. The insert
path reads atomics for those slices. Instrument changes still go through
the Studio worker and offline processing waits for that worker. Verify
sample placement for instruments and remove that wait before release.
The native comparisons cover fixture tracks and grids. They do not
establish bit identity for every preset across rates and transport seeks.
