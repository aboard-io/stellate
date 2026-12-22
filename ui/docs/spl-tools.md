# Tools

<!-- language -->

The tools for SPL are the editor and the console in the Studio, and two programs that are run from a terminal. The editor writes and runs a script, the console runs one line at a time, and the terminal programs run or check a file. There is no formatter: the layout of a script is [a matter of style](spl-style.md#layout).

## Choosing a tool

Table: Tools by task

| Task | Tool |
| --- | --- |
| Try one line on the open song | [The console](commands.md) |
| Change an example and hear it | A cell in this manual |
| Write a script, or read those of the program | [The SYSTEM page](#the-system-page) |
| Write an effect, a mangle or a picture and see it at work | The editor in the full machine |
| Run a script without the screen | [`tools/spl.js`](#running-a-script-from-a-terminal) |
| Find several mistakes at once | [`tools/spl_verify.mjs`](#the-verifier) |

## Cells in this manual

A cell is an example that can be changed and run in the page. **RUN** runs it and shows its notes, controls and text. A cell runs on a song of its own, not on the open song. [About this manual](about-manual.md) describes the buttons.

## The SYSTEM page

The **SYSTEM** page of the **LIBRARY** shows every script and library of the program, and an editor to change them.

![The SYSTEM page: 1 the domains, 2 the modules, 3 the outline, 4 the buttons that run, 5 the buttons that change and search, 6 the state of the script, 7 the editor, 8 the inspector, 9 the console](img/spl-tools-system.png)

- The domains are the kinds of script. The modules are the scripts of the chosen kind.
- The outline lists the functions, the variables and the `use` lines of the script. A click on one shows only that part in the editor.
- The inspector describes the word at the cursor, the names that the script uses and the functions that it calls.

### Opening and running a script

To open and run a script:

1. Click **LIBRARY** at the top of the window.
2. Click **SYSTEM** in the row below.
3. Click **Examples** under 1 DOMAINS.
4. Click **ANSWER** under 2 MODULES.
   The script appears in the editor, and the bar over it shows **PARSE OK**.
5. Click **RUN / OPEN**.
   The song that the script makes is opened, and the timeline is shown.

A script for a song is run from an empty song on a machine of its own. The open song is replaced only when the run has succeeded. **Undo** brings the former song back.

### Changing a script

To change a script and hear it:

1. Open the script, and change the text in the editor.
   The mark **UNSAVED** appears beside its name.
2. Read the bar over the editor.
   It shows **PARSE OK**, or **PARSE ERROR** with the line and the reason. Click the bar to go to the line.
3. Press Cmd+S or Ctrl+S, or click **APPLY LIVE**.
   The script runs, and the open song is replaced. The text `The song is what is written here.` appears, followed by what the script says.

**APPLY LIVE** does nothing while the bar shows an error. For a library, it puts the changed functions into use in the console at once. **REVERT** brings back the text as it was when the script was opened. The changed text is not written to a file.

### Running a part of a script

**EVAL**, or Cmd+Enter or Ctrl+Enter, runs the selected text, or the line of the cursor when nothing is selected. The line and its answer appear under the bar, as in `=> say 1 + 2 | 3`. The text runs in the [Studio console](commands.md), on the open song, and has the limits of that console.

### Buttons of the SYSTEM page

Table: Buttons of the SYSTEM page

| Button | Effect |
| --- | --- |
| **RUN / OPEN** | Runs the script and opens its result |
| **EVAL** | Runs the selection or the line |
| **DEF ONLY** | Shows only the part chosen in the outline |
| **FULL FILE** | Shows the whole script |
| **APPLY LIVE** | Puts the changed text into use |
| **REVERT** | Brings back the text that was opened |
| **CALLERS** | Lists the lines that call the function |
| **DEFS** | Lists the places where a function of that name is made |
| **COPY** | Copies the text |
| **CONSOLE** | Shows or hides the console |
| **HELP** | Shows or hides the inspector |

### Keys of the SYSTEM page

Table: Keys of the SYSTEM page

| Key | Effect |
| --- | --- |
| Left, Right | To the next column |
| Up, Down | To the next row of the column |
| Enter | To the editor |
| Escape | From the editor to the columns |
| Tab | Completes a word in the editor |
| `/` | To the filter field |
| Cmd+Enter, Ctrl+Enter | **EVAL** |
| Cmd+S, Ctrl+S | **APPLY LIVE** |
| Cmd+Shift+N, Ctrl+Shift+N | **CALLERS** |
| Cmd+Shift+M, Ctrl+Shift+M | **DEFS** |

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
| `--repl` | Opens the [console of the full machine](commands.md#two-consoles) |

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
