# An effect's picture

A picture is the still face of an effect: a drawing of what the effect does, with the handles that change it placed
on the drawing. The ECHO's repeats are stems on the beat grid, and you drag the first repeat later or higher. The
filter's curve has its peak, and you drag the peak. The radar showed values on unrelated axes, so the area it drew
meant nothing. A picture shows the effect's result instead.

`scope` stays as the live view of the sound. `picture` is the still face, measured once for each set of knob values.

## The five kinds

| Kind | Drawn | For | Handles |
|---|---|---|---|
| `taps` | level against time on the beat grid, a stem for each tap, shaded by its tone | echo, reverb, gates, envelopes | across a time, up a feedback or level, shade the tone |
| `response` | gain against frequency, log, 0 dB and the decades marked | filter, EQ, tone, wah, de-esser | the peak (or the corner): across the cutoff, up the resonance |
| `transfer` | output against input, over the line out = in | drive, fuzz, folder, compressor, gate, crusher | the knee: across a threshold or drive, up a ratio or shape |
| `cycle` | one period of the gain, repeated along the beats; left and right when they differ | LFO, tremolo, autopan, chorus, flanger | the trough: up the depth, width the rate |
| `field` | a place in space, left to right against width; a span as wide as it spreads | pan, width, ping-pong, doubler | the point |

## The grammar

Two interface lines go in an effect with `faceplate`, `meter`, `signal`, `scope` and `control`
(`ui/os/core/spl-effect.js`):

    picture taps              one of taps, response, transfer, cycle, field; at most one picture line an effect
    handle TIME across        a knob, then one of across, up, shade, width; one to three handle lines

Each role appears once, each knob has at most one handle, and the knob must already have a `control` (not a `switch`).
The handle lines can come before or after the picture line. An effect with no picture line keeps its existing face.
These lines add no instructions and don't change the knob order or the automation addresses. The face that is read
carries `face.picture = { kind, handles: [{ knob, k, role }] }`. Each mistake is reported at its line in plain words,
for example `Use handle KNOB across, up, shade or width.`

## How it is measured

No effect has drawing code of its own. `S88Effect.probe(read, knobs, kind, { bpm, sr })` runs the effect's own
compiled program offline (`S88Micro.machine`), from the start of the song, on the test signal for the kind:

- **taps**: a click goes in. The level is read in frames of a 32nd of a beat, and a tap is placed where the level
  peaks, given as `{ t (beats), level, tone }`. A tone of 1 is as bright as the click, and lower values are darker.
  `env` holds the level across the window. The probe runs at 8 kHz over four beats.
- **response**: the spectrum of a click: 64 log-spaced gains in dB (`hz`, `db`). It runs at 32 kHz on 4096 samples.
- **transfer**: a ramp from -1 to 1, after a lookahead's delay: 65 points of output (`y`) against input (`x`).
- **cycle**: a steady tone goes in, and its gain is read over 128 points of one period (`gain`, `left`, `right`).
  The period (`beats`) is found by the autocorrelation of the gain, the longest found on either side or in their
  sum. It can also be given (`period`), or read from a `width` handle whose control counts beats or Hz. When nothing
  moves, `flat` is set.
- **field**: a centred tone goes in, and the probe reports the left and right levels, the `pan` (-1 left to 1
  right) and the `width` (1 minus the correlation of the two sides: 0 is a point).

The probe is pure and deterministic, and its results are cached for each program by kind, tempo and knob values. Its
running time is limited by the program's cost: `PROBE_WORK` instruction-samples at most. A costly effect is measured
over a shorter run (`short`), and a runaway effect's output is clamped to finite numbers. An effect that someone
writes gets a true picture without extra work, and the picture changes as they edit it.

## K.picture

    K.picture(id, x, y, w, h, { kind, data, handles, col, beats, click, cmd, tip })

`data` is the probe's result. Each handle is `{ role, value (its knob's position, 0..1), set(v, merge), label,
text (the value said in units), unit, cmd, args, dir, def }`.

- **Point handle.** `across` (and `width` on a cycle) moves the point left and right. `up` (and `width` on a field)
  moves it up and down. One or two roles share the point, which sits where the drawing shows them: the first repeat,
  the peak or the corner, the knee, the trough, the place.
- **Rails.** `shade`, and any role left over, gets a rail at the right edge.
- **Dragging.** A drag moves each value by the distance dragged: the full width or height of the drawing covers the
  value's whole range. Shift moves a tenth as fast, and `dir: -1` makes right or up decrease the value. The values
  are set once a frame through `set`, with the drag's merge key, so one drag is one undo step.
- **Keys and resets.** The arrow keys move the handle pressed last, and Shift makes a tenth of a step. A double-click
  restores `def`.
- **Sizes.** Under 40 px the picture is a glyph, and a click on it runs `o.click`. Under 70 px it is the picture
  alone. From 70 px up it shows the handles and their values in units under the drawing. A value is drawn in full or
  left out.
- **Pixel rules** (HIG rule 13): no alpha, one flat `well` behind the picture framed 1 px, what is read drawn 2 px,
  and guides 1 px. A handle is a 7 px square outlined 1 px dark, grabbed at least 13 px and 4 px past what is drawn,
  and its grab stays inside the frame.

`K.picture.state(id).m` reports what the last frame drew, for the tests: `tests/picture.test.mjs` covers the grammar
and the probe, and `tests/ui/picture-kit.js` covers the kit.
