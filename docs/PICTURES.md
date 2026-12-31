# The picture on an effect

An effect can show what it does: an echo's repeats on the beat, a filter's curve, a compressor's knee. The picture has handles on it, and dragging one turns the knob. It is measured by running the effect, so it is right for an effect you wrote yourself, and it changes as you edit.

This is for people who write effects or work on the machine. To make video, see [Drawing pictures in SPL](../ui/docs/spl-pictures.md).

## Give an effect one

Two lines, among the effect's other interface lines ([Writing effects](../ui/docs/effects.md)):

```spl
effect "SLAP"
  knob TIME = 25
  knob FEEDBACK = 40
  control TIME "Delay" linear 20 500 "ms" "Wait this long for the repeat."
  control FEEDBACK "Repeats" linear 0 90 "%" "Feed a little of each echo back."
  picture taps
  handle TIME across
  handle FEEDBACK up
  line echo = 1
  let secs = 0.02 + TIME * 0.48
  let back = tap(echo, secs)
  write(echo, (left + right) * 0.5 + back * FEEDBACK * 0.9)
  left = left + back * 0.6
  right = right + back * 0.6
end
```

| Picture | Shows | Good for |
| --- | --- | --- |
| `taps` | Each repeat as a stem on the beats, darker for a duller one | Echoes |
| `response` | How much of each frequency gets through | Filters, wahs, strings |
| `transfer` | What comes out for what goes in | Drives and compressors |
| `cycle` | One turn of a repeating change | Tremolo, chorus, flanger |
| `field` | Where the sound is between the speakers, and how wide | Doublers, wideners |
| `dip` | One dip on its beat, over the hits it hears | Pumps |
| `loudness` | The last two bars: as it came in, what went out, and how far it was turned down | Compressors, limiters, gates |
| `curve` | What comes out for what goes in, with where the sound now lies on it | Drives, fuzzes, clippers |
| `harmonics` | One low note, and what the effect adds above it | Beside a `curve` |
| `filter` | What a filter lets through at rest and as a note starts, over the live spectrum | Synthesizers |
| `contour` | One note over time: how the filter opens, and how loud it is | Beside a `filter` |
| `notes` | Pitch over time: the line that came in and the line that goes out, over the notes allowed | Tuning |

`dip`, `loudness` and the five after them are drawn by [fx-shapes.js](../ui/kit/fx-shapes.js) for the face of an effect ([the standard](PLUGIN-STANDARD.md), 4). They find their settings by name.

| Picture | Needs | Takes, where the effect has them |
| --- | --- | --- |
| `dip` | `DEPTH`, `LENGTH`, `EVERY` | `BEND`, `HOLD`, `AHEAD`, `ON`, `PATTERN`, `LOWS` |
| `loudness` | `THRESHOLD` | `RATIO`, `ATTACK`, `RELEASE` |
| `curve`, `harmonics` | nothing: the effect's own program is run | |
| `filter` | `CUTOFF` in Hz, `EMPHASIS` from 0 to 10, `CONTOUR` in octaves | |
| `contour` | `ATTACK` and `DECAY` in seconds, `SUSTAIN` in % | `LOUD_ATTACK`, `LOUD_DECAY`, `LOUD_SUSTAIN`, `LET_GO` |
| `notes` | `SPEED` in ms, `AMOUNT` in % | `EASE`, `ROOT`, `SCALE`, `FOLLOW` |

A second picture goes `beside` the first, with handles of its own: `beside harmonics`, and then `handle TONE across`. The word at the side is the lesser of the two.

While the engine measures the sound itself, the picture says Live. With a test sound it says Test, and drawn from the settings alone, Settings.

| Handle | Moves |
| --- | --- |
| `across` | Left and right: a time, a frequency, a drive |
| `up` | Up and down: a depth, a feedback, a resonance |
| `width` | On `cycle` the length of a turn, on `field` how wide |
| `shade` | A bar at the side: how bright |

Use one to three handles, each role once, on knobs that have a `control` line and are not switches. The lines cost the chip nothing.

Leave the picture out when nothing there shows what the effect does. A gate that opens by chance, noise, a compressor that listens to another track, or a ring modulator has no still picture. If a handle's knob does not change the picture, take it off: `node tests/picture.test.mjs` checks this for every effect in the Library.

## How it is measured

`S88Effect.probe` in [spl-effect.js](../ui/os/core/spl-effect.js) runs the effect's own program on a test sound.

| Picture | The test | What is read |
| --- | --- | --- |
| `taps` | One click, over four beats and a quarter | The time, level and brightness of each peak |
| `response` | One click | 64 gains in dB, evenly spaced by ear |
| `transfer` | A slow ramp from -1 to 1 | Output against input. If the effect remembers how loud things were, steady tones 2 dB apart from -60 dB, in dB |
| `cycle` | A steady tone | Its level through one turn, found from the sound or from the `width` handle |
| `field` | Noise in the centre | Left, right, place and width |

The answer depends only on the program, the knobs and the tempo, and the last 64 are kept. The work is limited, so a heavy effect is measured over a shorter time. While a handle is being dragged it does a quarter of the work, and the whole when you let go.

## Where it is drawn

Beside the effect's own knobs, wherever the effect is: on a track, on one drum of a kit, on a group, on a channel's gate and compressor, and in the shared effects. On the map and in the Library it is on the effect's card from close to. The Main strip has no effects to add, and so no such picture.

[fx-pictures.js](../ui/kit/fx-pictures.js) draws it and holds the handle. [fx-measure.js](../ui/kit/fx-measure.js) measures it: a test sound is played through the effect in an engine of its own, in a Worker, never the one that plays. So a picture is the engine's answer, for the built-in effects and for yours. AUTO-TALENT alone is drawn from its settings. What each effect looks like at the settings it starts with is kept in `ui/kit/fx-start.json`. Make it again with `node tools/make_fx_pictures.mjs` when an effect, its starting settings or the measuring changes.

- One handle turns two knobs, one across and one up. The knobs turn with it, and it goes where a knob takes it.
- The change goes through `insert.param`, `fx.param` or `fx.div`, the commands that the knobs and scripts use. One drag is one Undo.
- Across a filter or a compressor the handle stands at its own frequency or level. On other pictures the whole width is the knob's whole range.
- Shift moves a tenth as fast. The arrow keys move it, and Home or a double click goes back to the start.
- While the song plays, a picture that goes round with it shows where it is.
- In the plug-in there is no engine to spare. There `S88Effect.probe` measures the effects that have an SPL twin, which `M.FX_PICTURE` in [model.js](../ui/model.js) lists, and yours.
