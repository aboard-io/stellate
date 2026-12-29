# The Matrix Cabinet

[Stellate](README.md) · [the cabinets](RACKS.md) · [studios as instruments](STUDIO-INSTRUMENTS.md)

Route signals with sliding switches across a main cabinet and two wings. This design draws on published accounts of the 1970 ARP 2500. It includes 20 modules, 12 patches and two songs.

The cabinet behaves like other racks. It plays a track, opens in that track's window and saves its settings with the song.

Its panels are light brushed metal: **Colour** has aluminium, champagne, ice, mint and rose, each a look in `matrix.spl`
(`metal: "brushed"`). A module's stripe says what it does: blue oscillators, red filters, green
envelopes, orange sequencers, violet noise and holds. A cap's colour says what the control does: blue pitch and speed, violet
modulation, orange resonance and drive, white and grey levels. The choice is saved in the song, one undo step. The colours are ours.

The original patch tests checked silence, clipping, pitch and note release. No listening evaluation was recorded.

| What | Where |
| --- | --- |
| Its page | `#/open/room/matrix-cabinet`, or SYS > RACK > **Matrix Cabinet** |
| A patch | `#/open/room/matrix-cabinet-brass` (bass, bell, brass, duet, ping, random, sequence, siren, stepper, strings, wind) |
| As track 3's instrument | `#/…?over=instrument/2` |
| Songs | MATRIX ROOM, MATRIX MOTOR (`ui/spl/songs/`) |
| Modules, in SPL | `ui/spl/libraries/modular/matrix*.spl` |
| What a line joins | `ui/os/core/rack-matrix.js`; made into cords before compiling by `rack-passes.js` |
| The page's sliders | `ui/rack-matrix.js`, `ui/rack-matrix.css` |
| How a panel is packed | `ui/kit/rack-panel.js` |
| Its knobs, sliders, slots, plates and letters | `ui/kit/parts.js`, `ui/kit/lettering.js`; rendered by `tools/blender` |

## The matrix

Each cabinet has ten horizontal lines above the modules and ten below. Each jack has a slider. Move two sliders to the same line to connect the jacks. Return a slider to its name to disconnect it.

**Audio runs above and control signals below.** Oscillators, noise sources, filters and envelopes have sliders on both sides. Try using an oscillator as a control signal or an envelope as audio.

- A line has a colour and a number. It is bold between the jacks it joins, and dashed while it has only outputs or only
  inputs. A filled cap is an output, an open one an input, with the line's number in it.
- Mouse or finger: take a slider anywhere along its slot, by its name too, and drag; a band shows the line it will stand at.
  Or click the line. Click it where it stands to take it off.
- Keyboard: Tab to a slider; 1 to 9 and 0 pick a line, the up and down arrows move it, left and right go to the next slider,
  Delete is off.
- Pointing at a slider lights its line and says what it joins. A line's number at the left end does the same.
- **Link** at a line's end joins it to the same line of the cabinet under it.
- Two outputs on a line are averaged, as two sources of the same impedance on one wire are.
- A module from another cabinet can be added: its jacks become sliders below. A cord in an input takes it from the matrix.
- A line may feed a module back into itself: what comes back is one sample late ([RACKS.md](RACKS.md), Feedback).

## The keys

Press a key on the three-octave KEYBOARD, slide to another pitch and release. With keyboard focus, Enter holds the key and Space plays a short note. Lit keys show sounding notes. A red corner indicates a note beyond the visible range.

The panel, on-screen keyboard, computer keyboard, MIDI and song all play the same rack track. Each input supplies PITCH, GATE and VELOCITY with TRANSPOSE applied.

In SPL a patch is a list of lines:

```
use "matrix-systems"

track.select track=1
let r = rack("MY MATRIX")
let c = maincabinet(r)
sound(1, [c.osc1.saw, c.osc2.saw, c.filt.in1])
sound(10, [c.filt.amp])
control(1, [c.env.env1, c.filt.acv1])
control(2, [c.env.env2, c.filt.fcv1])
play(r, 400)
```

## The modules, and what they are after

| Module | After | Here |
| --- | --- | --- |
| 1004 OSCILLATOR | five waves at once, a mixer of them with inverted settings, FM, PWM | the same; KEYS off makes it a slow one, in Hz |
| 1023 TWO OSC | two oscillators, no pulse width | the same |
| 1016 NOISE | two uncorrelated noises, pink, slow random | the same |
| 1005 MODAMP | balanced modulator and amplifier | the same; MODULATE goes smoothly from A to the ring |
| 1006 FILTAMP | mixer, 24 dB ladder, amplifier | the same |
| 1047 FILTER | state variable, four outputs, very high resonance, voltage control of both | the same; PING knocks it |
| 1003, 1033, 1046 | two envelopes; two with a delay; four, two of them delayed | the same |
| 1036 SAMPLE HOLD | two holds, two noises, two controlled clocks | the same, with a lag |
| 1027 SEQUENCER | ten steps, three rows, 20 to 400 a minute | the same, and faster |
| 1050 MIXSEQ | a sequencer that opens the inputs of a mixer | two rows of four, or one of eight |
| 1045 VOICE | a whole voice on a panel | the same |
| STEREO MIX | | our own: four sounds, a level and a pan each, a control input for each pan, and LEFT and RIGHT out |
| KEYBOARD, OUTPUT | | our own. OUTPUT is in stereo: IN 1 on the left, IN 2 on the right, a PAN each. One alone is heard in the middle |

Sources: [the ARP 2500 module pages at till.com](https://till.com/arptech/modmain.htm),
[Sound on Sound](https://www.soundonsound.com/reviews/arp-2500),
[Discrete Synthesizers](https://www.discretesynthesizers.com/arptronics/arp2500.htm),
[Vintage Synth Explorer](https://www.vintagesynth.com/arp/2500), [Wikipedia](https://en.wikipedia.org/wiki/ARP_2500). They give
what each module held and little of its numbers. No source gave knob ranges, envelope times, resonance figures or which jack
met which matrix, so those are our choices: so is the split of sound above and control below, and the 1050's eight channels.
No circuit, panel drawing, patch book or wording was copied.

## What a voice costs

Measured in the browser's engine under node on a busy Mac, four notes held, a share of one core for one voice:
0.5% (bell) to 1.1% (stepper), 118 to 274 of the 512 instructions a voice may have. Only what is heard is compiled: the
modules nothing stands at cost nothing.

## Not done

- The 1026 preset voltages and the older single modules.
- Crosstalk between lines, which players disagreed about.
- A jack at the end of each line for the world outside.
- A small face for the matrix on the original machine's own screen; its DESIGN page shows the rack with cords only.
