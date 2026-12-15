# Faces

A face says what a panel shows. It is a list of commands; the machine draws each one as the control it is: a button,
a bar, a field, a choice.

```
# @face voice
use "faces"
let face = {
  title: "VOICE",
  cube: [setting("cut"), setting("res"), setting("fenv")],
  rows: [[setting("filter"), setting("drive"), setting("glide")], [setting("level")]],
  more: [[setting("bits"), command("track.dac")]]
}
```

| Part | What it is |
| --- | --- |
| `rows` | Always on the panel. Each row holds up to six commands, side by side. |
| `more` | Folded away until you press MORE. |
| `cube` | Three settings as one place: across, up, in depth. Cutoff, resonance and the envelope's amount make the filter's cube, its response read at every place and its envelope drawn through it. |
| `point` | Two settings as one dot: the first across, the second up. |
| `radar` | Read, for a face written before, and drawn as bars: its settings make a row (four at most) over `rows`. A radar's shape set nothing you could see, so the machine no longer draws one to drag. Write the settings in `rows`. |

To bring a setting out of MORE, move its line from `more` to `rows` and press RUN. The machine keeps your face and
shows it at once. Every control on a face can still be modulated: right-click it, or drag an LFO onto it.

| Word | Gives |
| --- | --- |
| `setting("cut")` | a setting of the voice, by its key |
| `command("track.dac")` | any command with no arguments |
| `commandwith("tuning.import", {where: "track"})` | a command with arguments |
| `named(cell, "GLIDE")` | the same control under another name |
| `drums(cell)`, `pitched(cell)` | only on a drum track, or only off one |
| `caption("WEAR")` | a caption over the rows that follow |
