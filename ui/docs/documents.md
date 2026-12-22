# How these documents work

<!-- Start here 4 -->

A document is a text file, `ui/docs/NAME.md`. It is ordinary Markdown and reads well with no machine at all. The boxes in it are fenced code marked `spl` or `repl`, and those can be run.

## The two kinds of box

| Fence | What it holds |
| --- | --- |
| `spl` | A script. |
| `repl` | Lines as you type them at the REPL, one after another. |

Any other fence is text to read. A box does not say what it makes. What it makes decides how it is shown.

| It makes | You see |
| --- | --- |
| A song | Its notes in time, a staff, a scope, and a playhead when it plays |
| Notes | A staff, or drum steps when the keys are below 8 |
| An effect | What feeds what, and its knobs |
| A picture | The picture |
| A knob, slider, pad, grid or cube | That control, under the box |
| A list of true and false, or 0 and 1 | A row of steps |
| Sixteen numbers or more | A plot |
| Anything else | The value, printed |

One word may follow the kind: `roll`, `staff` or `scope`, to open a song on that view. `repl new` starts from an empty song.

```spl staff
song.init
song.name value="ON A STAFF"
song.key value=7
song.scale value="MAJOR"
song.bpm value=100
preset.load for="patch" name="KS PLUCK" t=2
phrase.put t=2 bar=1 bars=2 text="g4@2 a4@2 b4@4 d5@4 b4@4 | a4@2 g4@2 e4@4 g4@8"
```

## What a box shows

The last line of a box is shown if it is a value. A list of numbers becomes a plot.

```spl
let wave = []
for i in range(64)
  push(wave, sin(i / 64 * 6.2832) + 0.4 * sin(i / 64 * 6.2832 * 3))
end
wave
```

## What a box runs after

A box has a number, and beside it the numbers of the boxes it runs after. There are three rules.

- A name you use comes from the nearest box above that makes it.
- A box that changes or reads the song goes on from the nearest box above that changed the song. A box whose first command is `song.init`, `song.put` or `band.newSong` starts a song of its own.
- `use` holds for the rest of the page. When two libraries have a function of the same name, the later one is used. Write the `use` you mean again in the box that needs it.

Running a box runs what it needs first, if that has changed. It never runs anything else. A box gets a copy of what it is given, so running one twice gives the same thing twice, and the dice start from the same place each time.

## Controls

These come from the `widgets` library. Each returns a map, and its `value` is what the control says now.

```spl
use "widgets"
let a = slider("a", "A slider", 0, 100, 40)
let b = knob("b", "A knob", 0, 100, 60)
let c = toggle("c", "A switch", true)
let d = choice("d", "A choice", ["ONE", "TWO", "THREE"], 1)
let e = xypad("e", "Across", "Up", 30, 70)
let f = steps("f", "A row of steps", [1, 0, 0, 1, 0, 0, 1, 0])
let g = stepgrid("g", "A grid", ["HIGH", "LOW"], ["x...x...", "..x...x."])
let h = wavecube("h", "SAW", 60, 40, 20)
let k = field("k", "Some words", 40, "type here")
```

Move one and this box runs again, because it uses them.

```spl
say "slider " + a.value + ", knob " + b.value + ", switch " + c.value + ", choice " + d.value
say "pad " + e.x + " and " + e.y + ", steps " + f.value
say "grid " + g.value + ", cube " + h.x + " " + h.y + " " + h.z
say k.value
```

## Your changes

Edit any box. Your text and the controls as you left them stay in this browser. RESET puts back what the document came with. Command or Control and Return runs the box you are in.

Every heading and every box has an address: click a heading, or a box's number, and copy it from the address bar.

## Writing one

1. Make `ui/docs/my-page.md`. Start it with a `#` title.
2. Under the title put a comment with its shelf and its place on it, such as `Sounds 6`, in the form this page uses. The shelves are Start here, Pieces, Writing, Sounds, Arranging and mixing, Pictures, Scripting, The Studio and Follow along.
3. Write. Put SPL in fences marked `spl`.
4. Run `node tools/docs_index.mjs`, which lists it in the Library.
5. Run `node tests/browser/docs.mjs my-page`, which runs every box on it.
