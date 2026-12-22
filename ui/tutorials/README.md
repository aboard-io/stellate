# Write a guided tutorial

A tutorial watches someone use the real controls and says what to do next. It never does the step for them. Each one here is a JSON file, with a title and a list of steps. They open in the Studio at addresses like `#/open/tutorial/return`, and in the older full machine from HELP.

If you want to explain something with sounds to play and code to change, write [a document](../docs/documents.md) instead. It is less work.

## Try one

A step names the command to watch for and what to say. Written as a script, a tutorial is a `tutorial` line and then `watch` lines:

```spl part
tutorial("Find the keys", {page: "notes"})
watch("track.select", "Select the third track.", {args: {t: 2}})
```

Run it in the full machine's SCRIPT page. Close the preview to go back to your own work. The machine shows its own JSON files this way when you open one there: `open tutorials/return`, then `open run`.

Values are written out: a tutorial may not calculate. Tracks and sections count from 0, and so `t: 2` is the third track. `node tools/spl.js --commands track.` lists commands with their arguments.

## The options

On `tutorial`: `page` (where it opens), `about`, `finish` (what to say at the end), `order` and `chapters`.

On `watch`:

| Option | Does |
| --- | --- |
| `args` | The arguments the command must have. Leave it out to accept any |
| `page` | Where the step happens |
| `done`, `miss` | What to say when it is right, and when it is not |
| `touch` | A short label and a hint for a phone |
| `focus` | The control to light, by its id. Without it the guide finds the one that gives the command |
| `pointer` | A place in the control as `[x, y]`, or a drag as `[x, y, x, y]`, each from 0 to 1 |
| `try` | What the automatic test does at this step |

A step for tempo, key, scale, track or a preset writes its own `touch` label from `args`.

## Check the music

These look at the notes after each edit, and follow Undo.

| For | Write | With |
| --- | --- | --- |
| Drum hits | `hits: [1, 5, 9, 13]` and `args: {pad: 0}` | `drum.hit`. Steps count from 1, as printed |
| How many steps are on | `steps: {track: 1, count: 6}` | `step.gate` |
| Two notes that differ, a slide, an accent | `steps: {track: 1}` | `step.pitch`, `step.slide`, `step.accent` |
| An accent changed in a copy | `steps: {track: 1, section: 1, compare: 0}` | `step.accent` |
| A note in a certain place | `part: {k: 2, t: 2, range: [13, 16]}` | `note.add` |
| These very notes | `part: {k: 0, t: 1, check: "notes"}` and `try: {notes: [...]}` | `note.add` |
| A note on every beat | `check: "beats"` and one example at 0 | `note.add` |
| A part with notes of its own | `separate: true` in `part` | `note.add`, `pattern.len` |
| A pattern's length | `part: {k: 0, t: 2}` and `args: {value: 12}` | `pattern.len` |
| How often a loop fits a section | `loopTrack: 2` | `section.bars` |

`section.copy`, `section.unlink`, `cell.copyNotes`, `file.save` and `file.export` have checks of their own. A cancelled save leaves the step open.

[Acid House](acid.json) uses the drum and slide checks, [Rock](rock.json) exact notes, [Minuet](minuet.json) beats, and [The Return](return.json) a part copied and changed.

## Hear a control move

`sweep` waits for the player to move a control one way and then back, while the track plays.

```spl part
tutorial("Brightness", {page: "sound"})
watch("patch.value", "Sweep Cut and come back.", {
  args: {key: "cut"},
  sweep: {track: 1, left: "Brighter. Ease left again.", right: "Darker. Ease right again."},
  touch: ["FILTER", "Drag CUTOFF slowly."]
})
```

They can start in either direction. Each cue may be 30 letters.

## Follow a return by ear

`listen` gives a cue for each section as it plays, 2 to 16 of them, starting at `args.k`.

```spl part
tutorial("Hear the return", {page: "arrange"})
watch("section.launch", "Play from the first section.", {
  args: {k: 0},
  listen: ["Remember the opening.", "What drops out?", "What comes back?"],
  done: "Does the return sound different after the middle?"
})
```

Next appears near the end of the last section's first bar. Stopping starts the listening again.

## Paint and film steps

[One Picture](mirror.json) shows these. `mark: {side: "left", span: 24}` on `paint.stroke` asks for paint on one half of the canvas and none on the other. `clipBar`, `trimFrom`, `midFade` and `clipState` check a clip on the video tracks, and `bar` where the playhead stands.

## Add yours

Save a JSON file here with a lowercase name, laid out like [return.json](return.json). Then run

```sh
npm run spl:index
npm run spl:check
node tools/test.mjs '/^help: (SPL|each tutorial)/'
```

The last one plays each tutorial through with the values in `try`. Commit the lists the first one writes.
