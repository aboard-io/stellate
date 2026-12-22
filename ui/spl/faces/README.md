# Faces

A face lists the commands of a panel: the ones that are always there, and the ones folded away. There is one so far, [voice.spl](voice.spl), for a voice's settings. `ui/os/app/faces.js` reads it. No page of the Studio draws a face now.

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
| `more` | Folded away. |
| `cube` | Three settings as one place: across, up, in depth. The voice uses cutoff, resonance and envelope amount. |
| `point` | Two settings as one dot: the first across, the second up. |

| Word | Gives |
| --- | --- |
| `setting("cut")` | a setting of the voice, by its key |
| `command("track.dac")` | any command with no arguments |
| `commandwith("tuning.import", {where: "track"})` | a command with arguments |
| `named(cell, "GLIDE")` | the same control under another name |
| `drums(cell)`, `pitched(cell)` | only on a drum track, or only off one |
| `caption("WEAR")` | a caption over the rows that follow |
