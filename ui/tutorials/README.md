# Write a guided tutorial

The machine's own tutorials are data, a JSON file each here: the header fields, then `steps`, each a `watch` (the
command), a `say` and that step's options. Script shows one as the `tutorial` and `watch` calls below, and a
tutorial of your own is written that way.

Open **Design → Script → Open → Tutorials** and choose [The Return](return.json). Change an instruction and press **Run**. The preview waits for your actions. Close it with **X** to return to your own work. You can also type `open tutorials/return` and then `open run` in the console.

This complete example teaches one control without adding anything to the song.

```spl
tutorial("Find the keys", {page: "notes"})
watch("track.select", "Select the third track.", {args: {t: 2}})
```

Change `t` and the guide moves its highlight, correction and touch prompt together. The first track is 0. A track step inherits the opening page unless you give it its own. On Notes and Sound the guide supplies a touch prompt automatically. Add `done` to name something worth listening for after the player chooses the track.

[Acid House](acid.json) uses one set of checks for both screens. A `hits` list
supplies the drum prompt and progress count. Give a `steps` watch a short
`touch` label and hint. The editor finds eligible notes on the current
eight-step page, points to the page arrow if needed and opens the matching
Slide or Accent tool when the player taps the guide.

For a chord, give the notes the same start in `try.notes` and use
`part.check: "notes"` as in [Rock](rock.json). The touch roll includes the
requested pitches even outside the scale. It lights the next key and fits
the stack when space allows. This leaves the song key and scale intact.

A `file.save` or `file.export` step waits for the storage or export result.
A cancelled download leaves the step open so the player can retry.

For touch lessons, the guide opens Setup for tempo, key and scale. A
`preset.load` step with a patch or kit name opens the picker at that sound.
The player chooses it. Track, tempo, key, scale and preset steps can derive their
touch labels from `args`. On checked note steps the guide shows your short
`touch` hint above the grid and derives the drag range from the example.
See [Minuet](minuet.json) for a complete lesson. A `file.save` step waits for
storage to confirm the write before offering Next.

## Hear a control move

[Acid House](acid.json) waits for a live filter sweep. Try this while a
loop is playing on the second track.

```spl
tutorial("Brightness", {page: "sound"})
watch("patch.value", "Sweep Cut and come back.", {
  args: {key: "cut"},
  sweep: {track: 1, left: "Brighter. Ease left again.", right: "Darker. Ease right again."},
  pointer: [0.38, 0.5, 0.73, 0.5],
  touch: ["FILTER", "Drag CUTOFF slowly."]
})
```

The player can start in either direction. Moving a fifth of the
control's range brings up the cue for the way back. Moving back a tenth
completes the comparison. The player chooses where to leave the control.
Keep each cue within 30 characters. A stopped transport or a change on
another track cannot complete the step.

## Change an accent in a copy

After **Copy Notes**, use `steps: {track: 1, section: 1, compare: 0}`
on a `step.accent` watch. The guide marks notes present in both patterns
and checks that an accent changed in the second section. Undoing that
change reopens the step. Section and track numbers start at zero.

## Follow a return by ear

On a song with three sections, try this listening step.

```spl
tutorial("Hear the return", {page: "arrange"})
watch("section.launch", "Play from the first section.", {
  args: {k: 0},
  listen: ["Remember the opening.", "What drops out?", "What comes back?"],
  done: "Does the return sound different after the middle?"
})
```

Give `listen` one short cue per consecutive section, starting at `args.k`.
Use 2 to 16 cues of up to 30 characters each. The guide follows the
song clock, so two appearances of a shared scene get their own prompts.
**Next** appears on the last sixteenth of the first bar of the final
section. Stop and launch again to retry, or choose **Skip** to move on.

To teach independent loop lengths, name the pattern and the target step count.

```spl
tutorial("A shorter loop", {page: "notes"})
watch("pattern.len", "Set STEPS to 12 on the third track.", {
  part: {k: 0, t: 2},
  args: {value: 12}
})
```

The guide checks the third track in the first section. On the small display,
tap the guide to open **Pattern** and enter the length on the keypad.
Changing another pattern prompts Undo. Setting the right pattern to 13
asks for one step less. The guide follows Undo and Redo. Add
`separate: true` inside `part` if this section needs its own copy.

To show how a short pattern fills a section, add `loopTrack` to a length step.
The track number starts at zero. The guide reads the pattern in that section
and counts its full loops and remaining steps as the player changes BARS.
The two rows show ruler bars and pattern repeats. Amber marks a partial
repeat. This diagram takes the place of the usual Arrange guide.

```spl
watch("section.bars", "Set BARS to 3. Watch how often the keys return.", {
  args: {k: 0, bars: 3},
  loopTrack: 2
})
```

On touch, the prompt opens the selected section. The player sets its length.
The count follows changes to track speed and pattern length. The target is
the number of bars, so a resting track can still pass the step.

To teach copying, watch `cell.copyNotes` with `args: {k: 2, t: 2}` for the third section and third track. The guide distinguishes opening the original, starting empty and copying the notes. If an edit changes a shared pattern, it counts the affected sections. The Undo highlight follows the actual edit and disappears when another edit takes its place. See [The Return](return.json) for the following drawing step with `separate: true`.

Press **Tab** inside the first quoted word of `watch` to complete a command name. The editor shows its argument names as you type the options. It checks the keys in `args` and `try` before the guide opens.

Start with one `tutorial` call followed by one or more `watch` calls. Each takes literal values. Stellate reads the whole file before opening the first step. The command in a watch is the action the player takes. Running a tutorial never performs that action for them.

| Option | How it works |
| --- | --- |
| `page` | Set the starting page in the header or the destination of a step. |
| `args` | Match each named command argument. Track and section indices start at zero. Omit this to accept any arguments. |
| `hits` | Check one drum row against the printed steps 1 through 16. Supply `args: {pad: 0}` for the first row. List each step once. The guide marks missing and extra hits and follows Undo. See [Acid House](acid.json). |
| `steps` | Check a mono pattern in Notes as the player edits it. Use `steps: {track: 1, count: 6}` on `step.gate` for at least six gates in the first bar. The player chooses where. With `steps: {track: 1}`, `step.pitch` looks for two adjacent pitches that differ, `step.slide` for a slide into the second of such a pair, and `step.accent` for a note with an accent. Undo and Redo update the result. |
| `focus` | Highlight a control by its screen ID. Without it the guide looks for a control that issues the watched command. |
| `pointer` | Point at a position inside the control with `[x,y]`, or demonstrate a drag with `[fromX,fromY,toX,toY]`. Each coordinate runs from 0 to 1. The demonstration cannot click or edit. |
| `miss` and `done` | Give a correction for an incorrect attempt and a short confirmation for success. The player decides when to continue. |
| `touch` | Give a short action label and hint. Every step needs a supplied or automatic prompt to appear on touch. See [One Picture](mirror.json) for supported pickers. |
| `try` | Provide arguments for the automated walkthrough. These do not constrain the player's choices. |

To teach placement while leaving pitch to the player, set `part` on a `note.add` step. For example, `part: {k: 2, t: 2, separate: true, range: [13, 16]}` asks for a note starting on one of the last four steps of a 16-step pattern. The section and track count from zero. The inclusive range uses the step numbers printed on the grid. Both displays highlight the same strip. Moving the last matching note outside it or undoing the copy reopens the task. Omit `separate` when shared notes are welcome.

For a task with several notes, the guide can read the existing `try.notes` example. It checks the live pattern after each edit. You only enter the example once.

| Option inside `part` | What counts |
| --- | --- |
| `check: "notes"` | Match each example by pitch, starting step and length. The player can enter them in any order. Velocity and extra notes are free. See the guitar in [Rock](rock.json). |
| `check: "beats"` | Give one example starting at zero. Its length divides the pattern into equal spans. Each span needs a note that starts there and lasts that long. Any pitch counts. See the harpsichord in [Minuet](minuet.json). |

Choose one check or a range per step. The guide shows the next missing position, follows the pitch row for an exact note, and points to the edge of a note that needs resizing. Undo and Redo change the count.

To teach arrangement, use the command and its usual arguments. For example, `watch("section.copy", "Choose Copy Scene.", {args: {k: 0}})` asks for a new scene just after the first section. The guide checks the order and scene links. If the player presses Repeat, it explains that the two sections share a scene and highlights Undo while the addition is the latest edit. The same checks work for Repeat, Add Section and Add. Bar counts, rests and private copies of notes follow Undo and Redo too.

To show how a repeat becomes an independent scene, start with two linked
sections. The guide opens Arrange and checks that the player actually
unlinks the requested section. In the touch editor, tapping the guide
opens the correct section and leaves **Unlink** to the player.

```spl
watch("section.unlink", "Unlink the second section.", {args: {k: 1}})
```

The new scene initially points to the same patterns. Follow with
`cell.copyNotes` to give one part independent notes, as in [Acid House](acid.json).
Players can also use **Copy Notes** directly on a linked section.

For section-specific checks, see `part` in [The Return](return.json). For clip position, tool, fade and trim checks, see [One Picture](mirror.json). Those checks use the current song, so Undo can change what the guide asks for.

To contribute, save a lowercase, hyphenated filename here. Give the header an optional numeric `order` and a `finish` prompt. Run `npm run spl:index`, then `npm run spl:check` and `node tools/test.mjs '/^help: (SPL|each tutorial)/'`. Include the generated catalog with the source.

### Guide a brush stroke

In [One Picture](mirror.json), the player leaves half the canvas clear for a reflection.
Add `mark: {side: "left", span: 24}` to a `paint.stroke` watch to highlight the
left half. Use `"right"` for the other half. The active frame needs at least
24 painted pixels spanning 24 pixels horizontally or vertically. Any paint
in the opposite half blocks Next. Undo, Redo and erasing update the result.
Choose a span from 1 to 160 in picture pixels, independent of screen size.

### Guide a shared cut

Use a one-based entrance bar and a length in bars. For example, this step
moves the second entrance to bar 2 when the two clips touch.

```spl
watch("vid.clipLength", "Drag the dotted end to bar 2.", {
  page: "vid", clipBar: 1, args: {value: 1},
  touch: ["FIRST CLIP", "Drag dots to bar 2."]
})
```

The guide checks the length of the current painting on layer 1. Dragging
either side of the shared cut or setting LEN counts. On a compact display,
tap the guide to select the clip and enter LEN. For the next step, see
`midFade` and `trimFrom` in [One Picture](mirror.json). The preview stays
bright while the player finds the middle half of the dissolve.
