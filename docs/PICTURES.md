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

[picture.js](../ui/os/toolkit/picture.js) draws it, in the full machine's MIX page and its effect editor. The Studio draws its own, [fx-pictures.js](../ui/kit/fx-pictures.js): a test sound is played through the effect in a second engine, in a Worker ([fx-measure.js](../ui/kit/fx-measure.js)), so every insert and send has one at any settings. The ones at the settings an effect starts with are kept in `ui/kit/fx-start.json`; after a change to an effect's sound, write them again with `node tools/make_fx_pictures.mjs`. AUTO-TALENT follows notes, so its map is worked out from its settings.

- A drag across the whole picture is the knob's whole range. Shift moves a tenth as fast, and a double click goes back to the start.
- One drag is one Undo.
- Under 40 pixels it is a small drawing that opens the effect. From 70 it has names and values under it.
- The machine's own effects have pictures too, where their SPL twin plays the same. `M.FX_PICTURE` in [model.js](../ui/model.js) lists them. The rest show their settings as a [cube](CUBE.md).
