# Faces

A face says which controls a panel of the full machine shows, and which it folds away. It is a list of commands, and the machine draws each as the control it is. There is one so far, [voice.spl](voice.spl), for the VOICE panel on SOUND.

```spl part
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
| `cube` | Three settings as one place: across, up, in depth. The voice uses cutoff, resonance and envelope amount. |
| `point` | Two settings as one dot: the first across, the second up. |

To bring a setting out of MORE, open the file in SCRIPT, move its line from `more` to `rows` and press RUN. The machine keeps your face and shows it at once.

| Word | Gives |
| --- | --- |
| `setting("cut")` | a setting of the voice, by its key |
| `command("track.dac")` | any command with no arguments |
| `commandwith("tuning.import", {where: "track"})` | a command with arguments |
| `named(cell, "GLIDE")` | the same control under another name |
| `drums(cell)`, `pitched(cell)` | only on a drum track, or only off one |
| `caption("WEAR")` | a caption over the rows that follow |
