# Make a studio

[Acid](acid.spl) is both the [phone app](https://3.stellate.app/?studio=acid) and the instrument in **Design → Music Effect → Studios** on the web. Each studio keeps its own draft in the browser. **Full editor** brings that draft into Stellate.

## Try a change

Open **Design → Script → Open → All folders → Studios → Acid**. Find this line.

```spl
  sliders: [tone("cut", "Cutoff"), tone("res", "Resonance"), tone("drive", "Drive")],
```

Replace `tone("res", "Resonance")` with `tone("fenv", "Envelope")`. Press **Run**. The second slider now controls the filter envelope of the bass voice. The preview starts empty and leaves the saved Acid draft alone. Use **Save** to keep a song from a preview. Close the preview to return to your code.

## What belongs in the file

Import `use "studio"` and build a map named `studio`. The [library](../libraries/studio.spl) supplies the control constructors. Lists set the order on screen. The first supported layout, `kind: "loop"`, places two sixteen-step mono instruments and a drum kit inside each song section.

| Field | What to give it |
| --- | --- |
| `title` | A distinct name for your saves, up to seven capitals and digits, starting with a letter. |
| `voice`, `kit` | Factory names from Sound. |
| `parts` | One `part(track, label)` for each track. Track 0 is drums. Tracks 1 and 2 are mono voices. |
| `sends` | Use `sendbar(slot, label)` for up to three effect sends. Slots 0, 1 and 2 start as Echo, Ensemble and Hall. |
| `pads` | One to eight `padbutton(number, label)` controls. Drum slots run from 0 to 7. The first button starts selected. |
| `switches` | Choose from `slide`, `accent` and `tie` with `stepbutton(action, label)`. |
| `group`, `sliders` | A group label and one to four `tone(key, label)` controls. Keys include `cut`, `res`, `drive`, `fenv`, `glide`, `age`, `width` and `level`. These control the voice across the song. Record cutoff and resonance to override them for one pattern. |
| `hints` | Instructions for `bass`, a selected `note`, `drums` and `song`. |

Use each control once per list. The player supplies touch handling, playback, section editing, saving and undo. SPL builds the interface in an isolated session with access to the studio library. It cannot issue song commands while building the interface.

## Add it to the menu

Copy the file here under a lowercase name such as `my-loop.spl`. Use letters, digits and hyphens. The name `preview` is reserved. Give the file its own `@title`, `@icon` and `@about`. Run `npm run spl:index` and `npm run spl:check`, then open `?studio=my-loop` on your local web build. Include the generated catalog in your change.

The other files here are studies. They build example projects when run. Only files using the studio library appear as playable apps.
