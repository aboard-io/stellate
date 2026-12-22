# An effect's picture

A picture is the still face of an effect: a drawing of what the effect does, with the handles that change it placed
on the drawing. The ECHO's repeats are stems on the beat grid, and you drag the point right for a later repeat and up
for more of them. The filter's curve has its peak, and the point over it moves the cutoff across and the resonance
up. The radar showed values on unrelated axes, so the area it drew
meant nothing. A picture shows the effect's result instead.

`scope` stays as the live view of the sound. `picture` is the still face, measured once for each set of knob values.

## The five kinds

| Kind | Drawn | For | Handles |
|---|---|---|---|
| `taps` | level against time on the beat grid, a stem for each tap, shaded by its tone | echo, reverb, gates, envelopes | across a time, up a feedback or level, shade the tone |
| `response` | gain against frequency, log, 0 dB and the decades marked | filter, EQ, tone, wah, string | across the cutoff or pitch, up the resonance |
| `transfer` | output against input, over the line out = in; in dB for an effect that remembers level | drive, fuzz, folder, compressor, crusher | across a threshold or drive, up a ratio or shape |
| `cycle` | one period of the gain, up to two in a window of a power of two of beats; left and right when they differ | LFO, tremolo, autopan, chorus, flanger | up the depth, width the rate |
| `field` | a place in space, left to right against width; a span as wide as it spreads, on a stem | pan, width, doubler | across the place, up (or width) the width |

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
  `env` holds the level across the window. The probe runs over four beats and a quarter, so a repeat on the window's
  very end (a delay as long as the window) is still found, at 16 kHz (a tone cutoff up to 8 kHz shows) where the
  program's cost allows the whole run, else at 8 kHz.
- **response**: the spectrum of a click (4096 samples at 32 kHz, its FFT zero-padded to 16384): 64 log-spaced gains
  in dB (`hz`, `db`), each the loudest the spectrum is across its band. A comb's teeth are found where they are,
  so a string's lowest tooth, its pitch, stands at the pitch.
- **transfer**: a ramp from -1 to 1, after a lookahead's delay: 65 points of output (`y`) against input (`x`). An
  effect that remembers level (a compressor: at its defaults, a quiet tone comes out 3 dB or more quieter just after
  a loud one than alone) is measured instead with steady tones stepping up 2 dB at a time from -60 dB, each held
  30 ms: 31 points of the level out against the level in, in dB (`scale: 'db'`), where its threshold and ratio show.
  Which it is is decided once an effect, at its defaults, so the axes stay put while a knob moves.
- **cycle**: a steady tone goes in, and its gain is read over 128 points of one period (`gain`, `left`, `right`).
  The period (`beats`) is found by the autocorrelation of the gain, the longest found on either side or in their
  sum. It can also be given (`period`), or read from a `width` handle whose control counts beats or Hz; then three
  periods are run (16 beats at most). The period read is the last whole one in phase with the song that starts
  once the effect sounds (a delay is silent at first). When nothing moves, `flat` is set. (A chorus's gain at one
  tone is the comb of its moving delay: it moves with the depth and the rate, but it is not the delay itself.)
- **field**: a centred noise goes in (every frequency, so no one delay's comb leans it), and the probe reports the
  left and right levels, the `pan` (-1 left to 1 right) and the `width` (half of 1 minus the correlation of the two
  sides: 0 the sides alike, 0.5 unrelated, 1 opposite).

The probe is pure and deterministic, and its results are cached for each program by kind, tempo and knob values, the
64 used last kept. Its running time is limited by the program's cost: `PROBE_WORK` instruction-samples at most. A
first probe of a set of knobs takes up to about 100 ms, so a page that measures again while a handle is dragged
(`K.picture.dragging(id)`) passes `{ draft: true }`: a quarter of the work (taps at 8 kHz), cached apart, and the
whole measure once the drag lets go. A costly effect is measured
over a shorter run (`short`), and a runaway effect's output is clamped to finite numbers. An effect that someone
writes gets a true picture without extra work, and the picture changes as they edit it.

## K.picture

    K.picture(id, x, y, w, h, { kind, data, handles, col, beats, click, cmd, tip })

`data` is the probe's result. Each handle is `{ role, value (its knob's position, 0..1), set(v, merge), label,
text (the value said in units), unit, cmd, args, dir, def, hz }`.

- **Point handle.** `across` (and `width` on a cycle) moves the point left and right. `up` (and `width` on a field)
  moves it up and down. One or two roles share the point, which stands where its values are: across the drawing's
  width and up its height, each value's whole range (`1 - value` where `dir` is -1). So the point goes exactly where
  the pointer goes, and the drawing under it, measured again, shows what the values do. An axis with no handle puts
  the point in its middle. (Placed on a measured feature instead, the first repeat, the knee or the trough, the point
  moved against the drag or stood still on 40 of 69 factory handles: a feature need not follow its knob, and an
  effect's lines have no word to turn it round.) One exception, where the drawing's axis is the setting's own: on a
  `response`, an `across` handle with `hz` (its value in Hz: a control counted in Hz, not a list) stands at that
  frequency on the curve's log axis, on the peak or the corner it sets, and a drag sets the frequency under the pointer.
  FILTER's CUTOFF square sits on its resonant peak.
- **Rails.** `shade`, and any role left over, gets a rail at the right edge.
- **Dragging.** A drag moves each value by the distance dragged: the full width or height of the drawing covers the
  value's whole range. Shift moves a tenth as fast, and `dir: -1` makes right or up decrease the value. The values
  are set once a frame through `set`, with the drag's merge key, so one drag is one undo step.
- **Keys and resets.** The arrow keys move the handle pressed last a twentieth of its range, Shift a hundredth (an
  insert's knob holds no finer). Each key counts from the value the one before set, however fast they come. A
  double-click restores `def`, one undo step.
- **Sizes.** Under 40 px the picture is a glyph, and a click on it runs `o.click`. Under 70 px it is the picture
  alone. From 70 px up it shows the handles and their values in units under the drawing: each named with its value if
  all fit, else the point's values alone and each rail by its name (a rail has no other), else what fits. A word is
  drawn whole or left out.
- **Cycle window.** Unless `beats` is given, a cycle is drawn over the power of two of beats at or just past its
  period (a sixteenth to 16 beats), so one period, up to two, fills it: grid lines at its quarters, a line where the
  first period ends.
- **Pixel rules** (HIG rule 13): no alpha, one flat `well` behind the picture framed 1 px, what is read drawn 2 px,
  and guides 1 px. A handle is a 7 px square outlined 1 px dark, grabbed at least 13 px and 4 px past what is drawn,
  and its grab stays inside the frame's 1 px line (`K.picture.state(id).box` is the frame). The curves are `G.poly`
  and `G.line`, as the cube's lines are, so LOOK = SMOOTH strokes them antialiased; the stems, bars, guides and handles
  are fills and stay on whole pixels in either look.

- **EXPAND** (`o.expand`, a cube's id): the cube's own 13 px corner (`K.cube.corner`) at the top right, its column kept
  clear of the drawing and the rails. **Touch** (`o.touch`): every grab at least that, `LO.MIN` on LO-RES.
- **Measuring.** `K.picture.measure(id, src, knobs, kind, o)` asks the probe for what it keeps first (`o.peek`), and
  measures at most once a frame for the whole screen. A picture whose turn has not come shows the last it had of the
  same program until the next frame. It measures a draft while its handle is dragged, or while `o.draft` is set by the
  page, as when a cube's point is dragged or a path plays.

`K.picture.state(id).m` reports what the last frame drew, and `.data` what it was measured as, for the tests.
`tests/picture.test.mjs` covers the grammar and the probe, `tests/ui/picture-kit.js` the kit, and
`tests/ui/picture-faces.js` the faces on MIX, the built-ins' table and the SPL editor.

## The face of an effect (docs/HIG.md 14)

On HI-RES and LO-RES MIX, an insert whose effect has a picture shows it where its SETTING cube was (`V.fxPicture`,
ui/os/hires/pages/v-mix.js; `A.fxPicture`, ui/os/app/mix.js):

- **What is measured.** An SPL effect (USER) is measured from its own read (`V.effectRead`), at its knobs. A built-in is
  measured from its port (`S88Micro.PORTED`), with its kind and handles from `M.FX_PICTURE` (ui/model.js), beside
  `M.FX_CUBE`. Each entry is `kind id role [id role ...]`; an id may be `a|b`, b's handle once b is set (not 0), else
  a's: TREMOLO's `rate|sync width` moves RATE while SYNC is FREE and SYNC once it is a division, since then RATE does
  nothing. An insert the engine plays otherwise than its port is measured by the port that plays as it does
  (`M.FX_PICTURE_BY`): the ECHO insert is the machine echo synced (src/stellate88/Insert.cpp), its TIME a division
  from 1/16 to 1 BAR at the song's tempo, so it is measured by PING-PONG's port, the same echo synced, and each
  repeat stands on its division. A list setting is read across the knob's whole range, as the
  port reads it (index × 100 / (n - 1)). The probe is given the song's tempo. While the song plays, the cube's three
  settings are read where the insert's automation lanes have them (`A.fxAt`), so a recorded path moves the picture,
  and its point with it, as the cube's point moves. Until the first step is heard (`A.playStep` null) the settings are
  the stored ones.
- **Handles.** Each handle runs `insert.param`, the command the cube's drag uses, with the drag's merge key, so a drag
  is one undo step. Its value is said in the cube's units (`FxAxis.fmt`). The settings the handles move are not drawn
  as bars beside it, and the others are.
- **EXPAND.** The picture carries the cube's corner (`mx.fx.expand`). On LO-RES, EXPAND is a button beside the picture
  (`lo.mx.ic.t0`), WANDER under it (`lo.mx.ic.t1`). When the cube is laid over, the page draws the cube in the picture's place, so the overlay has its
  description, and the overlay draws the cube's read. For an effect with a picture, that read is the picture measured
  at the cube's point (`CubeRead.picture`), drawn large in the right column, at the live point while a path plays. It
  has no handles, since the point belongs to the cube. On LO-RES the overlay adds REC and WANDER under the fields. An
  effect with no picture keeps its cube as its face, as before.
- **The SPL editor.** The effect preview (`V.effectScope`, ui/os/hires/pages/v-design.js) shares its box with the
  picture of the draft's code at the draft's knobs (`V.effectPicture`): at the right of a wide box, or at the top of a
  tall one. Its handles turn the knobs (`spl.effect`, or `design.preview`). The preview held while the code is broken
  has no handles. Before PREVIEW, the code as it is read is drawn at the last knobs. A parse error keeps the last
  picture that read, of the same file: another file open that does not read shows none. LO-RES SCRIPT draws the same picture through `V.effectScope`.
