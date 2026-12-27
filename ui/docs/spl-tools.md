# Tools

<!-- language -->

The tools for SPL are the Script room, and two programs that are run from a terminal. The Script room has an editor that writes and runs a script, and a line that runs one command at a time. There is no formatter: the layout of a script is [a matter of style](spl-style.md#layout).

## Choosing a tool

Table: Tools by task

| Task | Tool |
| --- | --- |
| Try one line on the open song | [The command line](repl.md) |
| Change an example and hear it | A cell in this manual |
| Write a script, or read those of the program | [The Script room](#the-script-room) |
| Write an effect, a mangle or a picture and see it at work | [A cell of a document](documents.md), or the Script room |
| Run a script without the screen | [`tools/spl.js`](#running-a-script-from-a-terminal) |
| Say what a script must do, and check it | [Tests](spl-tests.md) |
| Find what is wrong or left over without running it | [The linter](#the-formatter-and-the-linter) |
| Lay a script out | [The formatter](#the-formatter-and-the-linter) |
| Measure an effect or an instrument | [`tools/spl_verify.mjs`](#the-verifier) |

## Cells in this manual

A cell is an example that can be changed and run in the page. **Hear** plays it, and a cell with nothing to play has **Run** instead. A cell runs on a song of its own, not on the open song. [About this manual](about-manual.md) describes the buttons.

## The Script room

The [Script room](#room:script/in) shows one script, with an editor to change it and buttons to run it. The [command line](repl.md) is at its foot.

![The Script room: 1 the name of the script, 2 the track that it works on, 3 runs it on a copy, 4 runs it on the song, 5 keeps it, 6 the editor, 7 what the script changed, 8 the command line](img/spl-tools-script.png)

Table: The buttons of the Script room

| Button | Effect |
| --- | --- |
| **On** | Chooses the track that a command without a track works on. |
| **Listen** | Runs the script on a copy of the song and plays it. The open song does not change. |
| **Run on the song** | Runs the script on the open song. |
| **Test** | Runs the [tests](spl-tests.md) in the script. It is there when the script has one. |
| **Keep as yours** | Keeps the script in this browser under a name, on the shelf **Scripts**. |
| **More** | Opens a menu of scripts and files. |

Table: The menu More of the Script room

| Item | Effect |
| --- | --- |
| **New script** | Opens an empty script. |
| The names of your scripts | Open them. |
| **Open from library…** | Opens the Library at the shelf **Scripts**. |
| **New from song** | Writes the open song as a script. Running it makes the song again. |
| **Open file…**, **Save file** | Read and write a file with the text. |
| **Revert** | Takes out your changes to a script of the Library. |
| **Delete** | Deletes a script that you kept. |

### Opening and running a script

To open a script and run it:

1. Show the browser with the button at the left of the bar, or press B.
2. Click **Scripts**.
3. Click a group, such as **Mangles**.
4. Click a script in the list.
5. Click **Open**.
   The Script room opens with the text. What the script does stands beside it.
6. Choose a track beside **On**.
7. Click **Listen**.
   The script runs on a copy, and you hear the part that is open.
8. Click **Run on the song**.
   The box **What changed** lists the changes. A click on a line goes to the place that changed.

A script changes the whole song or nothing. When it stops at a mistake, the song is as it was. One Undo takes back the whole run.

Sliders and menus that a script declares stand beside it after a run. Move one, and the script runs again in place of the last run. A script that uses [the panels library](panels.md) has **Show it** instead, and a panel of its own.

### Changing a script

The editor keeps what you type, also when you leave the room or close the browser. It checks the text as you go, and a mistake has a line under the script with its number and the reason. Click that line to go to the place.

While you type a word, a list shows the words that fit, each with what it does.

Table: Keys of the editor

| Key | Effect |
| --- | --- |
| Up, Down | Goes through the list of words, when it is open. |
| Return, Tab | Takes the word that is lit in the list. |
| Control-Space | Opens the list at the cursor. |
| Tab | Moves the text in by two spaces, when no list is open. |
| Command-Return, Control-Return | Runs the script on the song. |
| Escape | Closes the list, or goes from the editor to **Run on the song**. |

### Changing the song as text

To change the open song as a script:

1. Choose **New from song** in the menu **More**.
   The song appears as text, with one part for each track.
2. Change a value.
3. Click **Run on the song**.
   The song is made again from the text. Undo brings the last one back.

A sound in this text says only what differs from an empty one.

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
wrong.spl:2: Something is missing at the end of this line
```

## The formatter and the linter

```text
npm run spl -- fmt FILE.spl [ --write ]
npm run spl -- lint [ FILE.spl ]
npm run spl -- one FILE.spl [ --write ]
```

Table: What each does

| Program | Does |
| --- | --- |
| `fmt` | Lays the script out: spaces, empty lines, and where a long line is broken. What the script does stays the same. |
| `lint` | Lists what is wrong or left over, each with its line: an unknown name, function, library or command, a wrong number of inputs, a value that is never used, a line that is never reached, one name in two libraries. |
| `one` | Puts older spellings into the one that SPL has now, such as `range(8)` into `0..8`. |

A comment `# lint: WHY` at the end of a line keeps the linter quiet about that line, and says why.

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
  compile error: line 4: This if has no end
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
