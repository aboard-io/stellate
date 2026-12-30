# Twelve plug-ins

Each row is one host identity in AU, VST3
and CLAP. The catalog owns the codes. Drone Lab and Loop Lab keep their codes. The catalog retires every other
previous code, including the universal instrument. There are no aliases. One shell reads one content-deduplicated archive per format. Scanning reads
only the descriptors and preset names. Each product opens its bank once on
first successful creation. The engine's table and sample lookups run on a
scratch song to identify the resources a program needs, including its layers,
kit, networks and inserts. A failed read names the missing entry and the
next request retries it.

Instances in one loaded binary share sample frames and wave data, including
the mip levels of resident card cubes. The first request builds a cube
under its shared preparation lock. Later copies reuse the same levels
and offsets. A replaceable streamed piece stays local. Formant synthesis
needs no sample library. A sample-backed LPC source still requests its
recording. Each Studio keeps its own loop
metadata and usage stamps. The host releases the bank references after
Studio shuts down. AU, VST3 and CLAP each link a private runtime. Loading
several formats into one host process opens a separate archive and can
allocate a separate copy of each library for each format.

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
decay and age. Model reserves another 101 addresses for instrument
destinations. Older physical operators use their own engine field names,
filtered by the model number. Model includes built instruments, physical
networks, hand percussion and tuned model drums. Drum kits stay together.
The browser keeps the app's family and kind for every sound, including
nature sounds and effects.

On a kit the fourth position controls Accent across all pads. The other
positions edit the first pad. More has the kit accent and level, fine tune
and decay for each present pad up to 16. FM exposes operator level and
feedback, or the FM6 macros. Voice uses the active vocal engine's controls,
including effort, ring and pan for singer cards. Cubic exposes the available
axes. A one-dimensional set gets velocity response and either unison
detune for multiple voices or pan for a single voice. Vector sequencing
gets step length and blend.

Each position reads its destination in the loaded song. An omitted
bipolar value reads as zero in its native units. A drum tuned several
semitones down keeps a fine adjustment around that pitch. At the exact
standing position the runtime restores the original number. Moving a
cutoff cannot switch a filter on, moving detune cannot add a voice and
decay cannot reset sustain. Where a gesture would need a second edit,
the panel offers a sounding destination such as pan, sustain or an EQ band.
[Response settings](../plugins/responses.json) identify the sounds that
need a different taper or band. Exponential travel gives more space to
low drive or high resonance. A fine taper slows near the original setting.
Pickup pairs, brass mutes, player counts, section scores, sung vowel
choices and the stepped cube use named positions on the slider.
The stepped cube starts its walk with Y and Z almost halfway up, so
those sliders offer the three distinct starting waves. Fine tune moves
each active operator by the same number of cents. Section spread stops
at 48 and the tabla strike moves from the center toward the rim. Host
addresses and normalized ranges stay fixed as the names change.

Rack starts with the machine panel's assigned controls. The app's
assignment command connects [cabinet controls](../plugins/rack-panels.json)
in signal order. The bank keeps the generators’ seeds in that order and
measures knob movement from the exact starting value of each control.
[Rack strip assignments](../plugins/rack-strips.json)
list zero-based positions by picker reference where a jack has no audible
path. Turnstile and Vespers use the shared instruments' panel pots.
Autonomous arrangements use four bands of track EQ in the first four
positions. Sympathy feeds its insert from a played oscillator. The five
quadraphonic West Distributor patches retain their speaker matrices and
cords. Their strip has Fold, FM, four channel levels, Master and Spring.
The next six addresses cover the four dial rates, sine and mute.
Host values for the
eight roles are percentages. The destination tables in each bank row
translate these into the current sound's range, including envelope curves.
The [parameter ledger](../plugins/param-ids.json) records ranges and IDs. Keep the existing Drone and Loop lists.
Model and Voice accept MPE and CLAP note expression. Clockwork reads
tempo and beat position from transport. Eight room scores use tabletop
inserts. The ninth uses Machine Builder's Lullaby gear train and treats
transport play as the crank. The two controls are level and cloth, or
level and felt on the gear train. A note port sends mechanical strikes,
with a 10 ms gate. Retrigger and transport stop close notes early. Stop and
reset callbacks have no event output, so pending releases go to the next
writable queue. Live tabletop jumps use the engine's paced simulation.
Offline rendering resolves the complete position before generating audio.

## Routing decisions

Export the family device and one grid per populated strip, including audio
and returns. Keep Loop in the graph so its input and clock see exactly the
same branch and latency. Keep cells and joins in state. Reserve nine
addresses for each of 15 slots. Mix and On work across Labs. The next
six follow the first six parameter positions in the Lab. The last one
maps position nine, which keeps Beat Lab Freeze available to a host.
Keep these 135 addresses in order. Append 42 addresses per slot for the
41 remaining Loop controls and Fuzz Return, for 765 in total. Loop therefore
supports all four decks on every branch. Keep the engine ranges and choices
at the host boundary. Each insert saves a zero-based slotId independent of
its cell and list position. Older documents start with list positions.
Processors follow those IDs on reorder. A Loop palette leaves the deck
transport, recording and length intact. Deck audio lasts for the session.
The 310 single Lab palettes also supply three serial chains. Verb spaces
and the Fuzz return are prepared before entering the render callback.
Enabled Labs contribute their declared tails along the longest path.
A playing Loop or frozen Lab can hold indefinitely. Use the engine's own
routing and delay compensation. See [set exchange](PLUGIN-SETS.md) for the offline checks.

## Rendering and verification

The producer resolves destinations against each engine snapshot before
publication. At each host event the adapter splits the block. The engine
applies changed controls in timestamp order after accepting the snapshot.
The editor reconstructs the document off the audio thread. Instrument
state keeps the loaded song and the ordered changes to its parameters.
Replaying those changes preserves the original reference for the filter,
including when two controls share a destination. Earlier states without
an edit list still load as complete songs.
Offline Grid activation prepares processors for factory program events
that arrive before the first editor tick.

Run the native plug-in checks after the unsigned build. Use
`ctest --test-dir build/native -V -R '^plugin_bank$'` for the full table.
By default four parallel jobs compare both channels of every program and its reopened
state with the app engine at 44.1 and 96 kHz with blocks of 64 and 512.
Each program also opens in a fresh instance. Its reference starts with
the same empty performance history and the full libraries available.
They check bypass after the fade, including the delay on a dry effect.
The legacy distributor comparison feeds its original normalized controls
into a separate instance of the paper instrument.

Run `build/native/editor-check build/native/plugin_data ID save` from
the repository root for each catalog ID. This checks every parameter
individually, including addresses with no destination in that preset.
It compares both channels bit for bit on synchronized hosts, with a
note on the selected drum pad, a rolling clock or stereo effect input.
Optional integers after `save` select the first preset and stride.

The eight `plugin_strip_` tests cover 1,793 instrument presets and 14,344
controls. Clockwork, Drone Lab and the two effects have separate parameter
layouts. Each comparison starts two fresh hosts, first testing equal settings
for identical output, then moving one control to opposite ends. The phrase
includes a hard strike, channel pressure, overlapping notes and release.
It retries quiet differences with a longer hold and different velocity.
A 512-frame stereo window must have a difference above −70 dBFS RMS and
above 5% of the louder endpoint. The floor rejects near-silence and the
relative limit rejects tiny changes on loud notes. For a pure gain change
5% corresponds to about 0.45 dB. This is an audio regression threshold.
Perceived differences also depend on the spectrum and the listener.

The eight `plugin_touch_` tests render the same strike on synchronized
instances for the untouched preset, its standing value, a half-percent
move toward the longer side and 33 positions from minimum to maximum.
The first 1,024 stereo frames at 44.1 kHz expose attack discontinuities.
The standing render must match bit for bit. Measure total travel by
summing the RMS distances between successive positions. This counts
changes that reverse direction or return to the same timbre. Below
−70 dBFS use that floor as the scale. Linear gain would spend 0.5% of
the total on the nudge and 3.125% on a sweep step. Allow 5% and 20%
respectively for curved responses and quantization. A selector must
stay identical between detents and on the nudge. The endpoint tests
above cover changes heard only later in the note. Feedback and converter
wear also get a one-millionth move from zero. Its RMS difference must
stay within 0.2% of the largest excursion from zero, with the same
floor. The crossfades end at one native unit out of 127.

The bank audition uses MIDI 60 at velocity 100, or 36 on kits, a rolling clock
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
