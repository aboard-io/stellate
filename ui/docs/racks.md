# Modular racks

<!-- guide -->

A modular rack is an instrument made of modules that cables join. Each module does one job, such as an oscillator, a filter or an envelope. A cable carries a sound, a control voltage or a trigger from an output to an input.

## Purpose

Use a rack to build a sound whose parts and order you choose. The racks are in the [library, under RACK](#/rack). A rack can also be written as a script, and it then plays a track of the song.

<!-- to write: The rack page: the racks to choose from, the bar of buttons, the panels, the keyboard -->
## Opening the racks

To see the racks:

1. Click **LIBRARY** in the bar at the top.
2. Click **RACK**.
   The page of the racks opens.

<!-- to write: Choosing a rack and playing it from the keys -->
<!-- to write: Patching: connecting two jacks, moving a cable, removing a cable -->
<!-- to write: Turning a knob, and connecting a value to an LFO of the track -->
<!-- to write: Modules: adding, moving and removing a module, and its cost -->
<!-- to write: Sequencers, triggers and clocks in a rack -->
<!-- to write: Putting a rack on a track of the song, and keeping its notes -->
<!-- to write: The figure of a rack, and the table of its controls -->

## Sending parts of a rack to the mixer

The module **AUX OUT** has four more outputs, each in stereo with a level. Each one can go to its own bus in the mixer, where it has a level, an equaliser, effects and sends.

To give each drum of a rack its own bus:

1. Open the rack **Buttons apart**.
   Its kick, snare and hats have a cable to outputs 1, 2 and 3.
2. In the bar above the rack, set **Out 1** to **New group**.
3. Do the same for **Out 2** and **Out 3**.
   The mixer has three more buses, one for each drum.

An output set to **Main** plays with the rest of the rack. All of them start there. The bar shows only the outputs with a cable.

The effects, the equaliser and the volume of the track do not change an output that goes to a bus. **M** and **S** on the track do. A song has up to four buses.

## In SPL

The next cell builds a small voice from modules and puts it on a track. `patch` runs a cable from an output to an input.

```spl
use "racks"
use "songs"
song.init
song.name value="SMALL RACK"
song.bpm value=100
track.select t=1
let r = rack("SMALL RACK")
let osc = vco(r, "OSC")
let filt = vcf(r, "FILTER")
let short = env(r, "SHORT", 1, 220, 0.12)
let long = env(r, "LONG", 1, 500, 0.5)
let amp = vca(r, "AMP")
patch(r.keys, osc.key)
patch(osc.saw, filt.input)
patch(short.out, filt.cv)
patch(filt.out, amp.input)
patch(long.out, amp.cv)
patch(amp.out, r.out)
play(r, 600)
phrase.put t=1 bar=1 bars=1 text="a1@4 a1@2 a2@2 c2@4 g1@4"
```

Listen for the filter, which opens at the start of each note and closes again.

`track.auxOut` sends an output of a rack to a bus. `k` is the output, from 0 to 3, and `value` is the bus. Zero is the main output of the rack.

```spl
group.add
track.auxOut t=1 k=0 value=1
say song.tracks[1].auxOut
```

<!-- to write: A table of the functions for a rack, and the cabinets that a script can open -->

## Related topics

- [The sound of a track](sound.md): sounds made from four operators.
- [Mixing](mixing.md): the buses.
- [The rack library](ref/lib-racks.md): the functions that make modules and cables.
- [Filters](filters.md): the filter that every track has.
- [Modulation](modulation.md): LFOs and envelopes outside a rack.
