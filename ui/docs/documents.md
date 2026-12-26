# How these documents work

<!-- about -->

A document is a page of this manual whose examples can be run. An example is called a cell: a box of SPL, or of commands for the console, with a button that runs it. This chapter describes cells for a person who reads them and for a person who writes them.

## Running a cell

Cells play through a sound engine of their own. Your song does not change until you ask for it.

To run a cell:

1. Click **Run** under the cell, or **Hear** when the cell makes music.
   The result appears under the text. Music plays, and the button becomes **Stop**.
2. Click **Stop** to end the music.

Command-Return (Control-Return on Windows and Linux) runs the cell that you type in. Music also stops when you leave the page.

Table: The buttons of a cell

| Button | When it is there | Function |
| --- | --- | --- |
| **Run** | The cell makes no music | Runs the cell. |
| **Hear** | The cell makes music | Runs the cell and plays it. |
| **Stop** | The cell sounds | Stops the music. |
| **Use as the song** | The cell made a song | Makes the song of the cell your song. |
| **As it came** | You changed the cell | Puts back the text that came with the page. |

This cell makes a tune of two bars and opens on its staff. Listen for the pluck of a string on the notes G, A, B and D.

```spl staff
song.init
song.name value="ON A STAFF"
song.key value=7
song.scale value="MAJOR"
song.bpm value=100
preset.load for="patch" name="Plucked string, synth" t=2
phrase.put t=2 bar=1 bars=2 text="g4@2 a4@2 b4@4 d5@4 b4@4 | a4@2 g4@2 e4@4 g4@8"
```

## Changing a cell

To change a cell and hear the change:

1. Click in the text of the cell.
2. Type the change, for example another note.
   **As it came** appears under the cell.
3. Press Command-Return.
   The cell runs with the new text.
4. Click **As it came** to go back to the text of the page.

Your text and the places of the controls stay in this browser, for each page separately. When a cell has an error, the message starts with the number of the line, as in "Line 3: ...". [The errors of SPL](spl-errors.md) lists the messages.

To keep the music of a cell, click **Use as the song**. The song replaces the one that is open. Undo brings the other one back.

## What a cell shows

A page does not say how to show a result. The kind of result decides.

Table: What a cell makes, and what you see

| The cell makes | You see |
| --- | --- |
| A song | Its notes in time, with a line that moves along them while it plays. |
| Notes | A staff, or steps for drums when the keys are below 8. |
| An effect | Its parts and connections, and its settings. |
| A picture | The picture. |
| A control | The control, under the text. |
| A list of true and false, or of 0 and 1 | A row of steps. |
| Sixteen numbers or more | A plot. |
| Any other value | The value, printed. |

The last line of a cell is shown when it is a value. This cell makes a list of 64 numbers, one turn of a wave, so its result is a plot.

```spl
let wave = []
for i in range(64)
  push(wave, sin(i / 64 * 6.2832) + 0.4 * sin(i / 64 * 6.2832 * 3))
end
wave
```

## What a box runs after

A box is another name for a cell. Cells are counted from the top of the page. Running a cell first runs those cells, if they have changed. It never runs any other. Three rules decide.

- A name comes from the nearest cell above that makes it.
- A cell that reads or changes the song goes on from the nearest cell above that changed it. A cell whose first command is `song.init`, `song.put` or `band.newSong` starts a song of its own.
- A `use` line holds for the rest of the page. When two libraries have a function of the same name, the later library counts. Write the `use` line again in a cell that needs the other one.

Each cell works on a copy of what it is given, so running it twice gives the same result twice. Functions that choose at random start from the same place each time.

## Using the controls of a page

A page can place controls under a cell. They come from the library [widgets](ref/lib-widgets.md). Each function returns a map, and `value` in it is the present value of the control.

This cell makes one control of each kind.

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

The next cell uses the values. When you move a control, it runs again and prints the new ones. Music that plays goes on from its place.

```spl
say "slider " + a.value + ", knob " + b.value + ", switch " + c.value + ", choice " + d.value
say "pad " + e.x + " and " + e.y + ", steps " + f.value
say "grid " + g.value + ", cube " + h.x + " " + h.y + " " + h.z
say k.value
```

Table: Moving the controls of a page

| Control | By hand | By keyboard |
| --- | --- | --- |
| `slider` | Drag to the right or to the left. | Arrows move by 1, and Page Up and Page Down by 10. |
| `knob` | Drag along it. One that stands goes up and down. | Arrows move by 1, and Page Up and Page Down by 10. |
| Either of them, to its default | Double-click. | None |
| Pad | Drag the point. | Arrows move by 2, and Shift with an arrow by 10. |
| Steps and grid | Click a step, or drag over several. | Tab to a step, then press Return. |
| Wave cube | Drag the point. | Arrows move the point, and Shift with an arrow moves it in depth. |

## Writing a document

A document is a text file in the folder `ui/docs`. It is written in Markdown, and it can be read with no program at all. The code of a cell stands between two lines of three backquotes. The word after the first backquotes says what the cell is.

Table: The words that start a cell

| Word | The cell holds |
| --- | --- |
| `spl` | A script that can be run. |
| `spl staff` | The same, with the notes of its song on a staff. |
| `spl alone` | A script that depends on no other cell and does nothing until the reader runs it. |
| `repl` | Lines for the console, run one after another. |
| `repl new` | The same, from an empty song. |
| `text` | Text that cannot be run. |
| `text wrong` | A script that must fail, shown as an example of an error. |
| `result` | The output of the cell above, or the message of a wrong script. |

To add a document to the manual:

1. Create the file `ui/docs/my-page.md`.
2. Type its title on the first line, after a number sign.
3. Type its kind in a comment under the title, such as `guide` or `tutorial`.
4. Write the page to the shape of its kind, which `docs/MANUAL-STANDARD.md` gives.
5. Add `my-page` to the list of a part in `ui/docs/book.json`.
6. Run `node tools/docs_index.mjs` in a terminal.
   The page appears in the manual, on the shelf of its part.
7. Run `node tools/manual/check.mjs my-page`.
   The checker says "to the standard", or names the lines to correct.
8. Run `node tools/manual/cells.mjs my-page`.
   Every cell is run, and those that fail are named.

These files belong to the source of STELLATE. A copy on a web site cannot be changed from the browser.

## Related topics

- [About this manual](about-manual.md) describes the parts, the conventions and the search.
- [SPL](spl.md) is the first chapter about the language of the cells.
- [REPL commands](repl.md) describes the console, whose commands a `repl` cell holds.
- [Widgets](ref/lib-widgets.md) lists each control with its arguments.
