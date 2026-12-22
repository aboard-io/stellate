# Tools

<!-- language -->

The tools for SPL are the editor and the console in the Studio, and two programs that are run from a terminal. The editor writes and runs a script, the console runs one line at a time, and the terminal programs run or check a file. There is no formatter: the layout of a script is [a matter of style](spl-style.md#layout).

## Choosing a tool

Table: Tools by task

| Task | Tool |
| --- | --- |
| Try one line on the open song | [The console](commands.md) |
| Change an example and hear it | A cell in this manual |
| Write a script, or read those of the program | [The SOURCE page](#the-source-page) |
| Write an effect, a mangle or a picture and see it at work | [A cell of a document](documents.md), or the SOURCE page |
| Run a script without the screen | [`tools/spl.js`](#running-a-script-from-a-terminal) |
| Find several mistakes at once | [`tools/spl_verify.mjs`](#the-verifier) |

## Cells in this manual

A cell is an example that can be changed and run in the page. **RUN** runs it and shows its notes, controls and text. A cell runs on a song of its own, not on the open song. [About this manual](about-manual.md) describes the buttons.

## The SOURCE page

The **SOURCE** page of the **LIBRARY** shows every script and library of the program, and an editor to change them.

![The SOURCE page: 1 the search field, 2 the kinds of script, 3 the scripts of the open kind, 4 the name, 5 the buttons, 6 the editor, 7 the state of the script, 8 the parts, 9 the details](img/spl-tools-source.png)

The first part of the page lists the kinds of script in five groups: Music, Sound, Pictures, Learning and The Studio. The scripts of the open kind stand under its name. The search field looks in every kind.

The part at the right has a picture of what the script makes and the list **Parts**. The parts are the functions and the `use` lines, each with its length. A click on one shows only that part in the editor, and **Whole file** shows everything. Under the parts are the details of the word at the cursor, and the functions that the script calls.

On a narrow window you see one part at a time. The buttons **FILES**, **PARTS** and **CODE** change it.

### Opening and running a script

To open and run a script:

1. Click **LIBRARY** in the top bar.
2. Click **SOURCE** in the row below.
3. Click **Songs** under Music.
4. Click **RIVER** in the list that appears under it.
   The script appears in the editor. The line under it says how long it is, and that it reads well.
5. Click **OPEN SONG**.
   The song that the script makes is opened, and the timeline is shown.

A script for a song runs from an empty song on an engine of its own. The open song is replaced only when the run has succeeded. **Undo** brings the former song back.

The first button has the name of what it does with the kind.

Table: The first button

| Kind | Button |
| --- | --- |
| Songs, Scores | **OPEN SONG** |
| Genres | **HEAR** |
| Effects | **ADD TO TRACK** |
| Racks, Courses, Follow along, Icon list, Studios | **OPEN** |
| Scenes | **WATCH** |
| Commands | **TRY IT** |
| The other kinds | None |

### Changing a script

To change a script and hear it:

1. Open the script, and change the text in the editor.
   The mark **UNSAVED** appears beside its name.
2. Read the line under the editor.
   When the script has an error, the line gives its number and the reason. Click the line to go to the place.
3. Press Cmd+S or Ctrl+S, or click **APPLY**.
   A song or an example runs, and its song replaces the open one. The text `The song is what is written here` appears.

**APPLY** changes nothing while the script has an error. What it does depends on the kind.

Table: What APPLY does

| Kind | Effect |
| --- | --- |
| Songs, Scores, Examples | Runs the script and opens its song. The browser keeps your copy. |
| Genres | Keeps the genre when it runs. |
| Theory, Screens | Puts the changed functions into use until the page is loaded again. |
| The other kinds | Checks the script, and does not keep the change. |

**REVERT** brings back the original. The changed text is not written to a file, so copy it with **COPY** to keep it elsewhere.

### Running a part of a script

**EVAL**, or Cmd+Enter or Ctrl+Enter, runs the selected text, or the line of the cursor when nothing is selected. The line and its answer appear under the editor, as in `say 1 + 2 | 3`. The text runs in the [Studio console](commands.md), on the open song, and has the limits of that console.

### Finding a function

To find where a function is used:

1. Click its name in the editor.
2. Click **USES**.
   A list appears under the editor, with the file and the line of each place.
3. Click a place in the list.
   The editor shows it.

**DEFINITION** lists the places where a function of that name is made. Escape closes the list. The search looks in the libraries and in the scripts that have been opened.

### Buttons of the SOURCE page

Table: Buttons of the SOURCE page

| Button | Effect |
| --- | --- |
| **APPLY** | Puts the changed text into use |
| **REVERT** | Brings back the original text |
| **EVAL** | Runs the selection or the line |
| **USES** | Lists the lines that use the name at the cursor |
| **DEFINITION** | Lists the places where the name at the cursor is made |
| **COPY** | Copies the text |
| **CONSOLE** | Shows or hides the console |

The console at the foot of the page has buttons that type a command for you, such as **help** and **show**.

### Keys of the SOURCE page

Table: Keys of the SOURCE page

| Key | Effect |
| --- | --- |
| Left, Right | From the kinds to the files, the parts and the editor, and back |
| Up, Down, Page Up, Page Down, Home, End | Through a list |
| Enter | To the editor |
| Escape | From the editor to the list, or closes the list of places |
| Tab | Completes a word in the editor |
| `/`, Cmd+F, Ctrl+F | To the search field |
| Cmd+Enter, Ctrl+Enter | **EVAL** |
| Cmd+S, Ctrl+S | **APPLY** |
| Cmd+Shift+N, Ctrl+Shift+N | **USES** |
| Cmd+Shift+M, Ctrl+Shift+M | **DEFINITION** |

## Colours of a script

The editor and the cells colour the words of a script by kind.

Table: Kinds of word

| Kind | Examples |
| --- | --- |
| Reserved word | `let`, `for`, `end` |
| Command | `song.bpm`, `note.add` |
| Function | `range`, `push` |
| Number and text | `96`, `"BASS"` |
| Comment | `# a remark` |

A command or function that keeps the colour of plain text is probably misspelt.

## Running a script from a terminal

`tools/spl.js` runs a script with the full program, without a screen or sound. It needs Node.js and the source of STELLATE. Run it from the folder of the source.

```text
node tools/spl.js SCRIPT.spl [ SONG.json ] [ --keep ]
node tools/spl.js --write SONG.json [ SCRIPT.spl ]
node tools/spl.js --commands [ --json ] [ PART ]
node tools/spl.js --reference [ TOPIC ... ]
node tools/spl.js --repl [ --keep ]
```

Table: Uses of tools/spl.js

| Form | Result |
| --- | --- |
| A script | Runs it on an empty song and prints what it says. The last line gives the number of commands and steps. |
| A script and a second name | Writes the song to that file as well |
| `--keep` | Begins with the first song of the program instead of an empty one |
| `--write` | Makes a script from a song |
| `--commands` | Lists the commands, or those with PART in their names |
| `--reference` | Prints the entries of a library or a command |
| `--repl` | Opens the [console of the terminal](commands.md#two-consoles) |

A script of two commands gives this.

```text
$ node tools/spl.js tempo.spl tempo.json
2 commands, 2 steps
wrote tempo.json
```

An error is printed as `FILE:LINE: MESSAGE`, and the program ends with status 1.

```text
$ node tools/spl.js wrong.spl
wrong.spl:2: AN EXPRESSION ENDS TOO SOON
```

## The verifier

`tools/spl_verify.mjs` reads a script without running it, and lists every mistake that it finds. It also builds an effect or an instrument, sends a sound through it and measures the result.

```text
node tools/spl_verify.mjs FILE.spl [ --json ] [ --audition SOUND.wav ]
```

This is its answer to a script with three mistakes.

```text
let total = 0
total = totl + 1
use "nosuchlib"
if total > 0
  say total
```

```text
FAIL [script] wrong.spl
  compile error: line 4: IF WITHOUT END
  ERROR wrong.spl:4:1 [E_SYN_UNCLOSED_BLOCK] Unclosed 'if' opened on line 4; add 'end'.
  ERROR wrong.spl:3:1 [E_USE_UNKNOWN] Unknown library "nosuchlib".
  WARNING wrong.spl:2:9 [W_UNDECLARED] Undeclared identifier 'totl'. -> Did you mean 'total'?
```

A finding has the file, the line, the column, a code and a text. The first letter of the code is `E` for an error or `W` for a warning. The status is 1 when there is an error.

Table: Codes of the verifier

| Begins with | About |
| --- | --- |
| `E_LEX` | Characters and strings |
| `E_SYN` | The form of statements and brackets |
| `E_LOOP` | `break` and `continue` outside a loop |
| `E_USE`, `E_CMD`, `W_CMD` | Libraries, commands and their arguments |
| `W_UNDECLARED` | A name or function that is not known |
| `E_META`, `W_ROOM_META` | The [details at the top of a file](spl-blocks.md#details-at-the-top-of-a-file) |
| `E_EFFECT`, `W_EFFECT` | An effect block |
| `E_INST`, `W_INST` | An instrument |
| `E_ROOM` | A studio |

`--json` prints the findings as JSON, for another program to read. `--audition` writes a sound file of the effect or instrument.

### Limits of the verifier

The verifier has a reader of its own, which is not the reader of the language. When the two differ, a run decides. It reports these correct scripts as wrong.

- A command with an argument that has the name of a reserved word, such as `for` in `preset.load for="patch"`
- A [mangle block](spl-mangles.md)
- A library of the racks, such as `use "east"`
- Some commands that exist, which it calls unknown

## Checking the collection

`npm run spl:check` checks the scripts, voices, transitions and lists that come with the program. It is for people who [add a file to STELLATE](libraries.md#adding-a-file-to-stellate). `npm run spl:index` builds the lists again after such a change.

## Related topics

- [Commands and the console](commands.md)
- [Error messages](spl-errors.md)
- [Script style](spl-style.md)
- [Writing a library](libraries.md)
