# Writing a library

<!-- language -->

A library is a file of functions that other scripts can use. A script gets the functions with one line, such as `use "euclid"`. This chapter gives the rules for a library, builds one, and says how a script is added to STELLATE.

## The rules of a library

- A library holds `def` blocks, comments and `use` lines, and nothing else. Any other statement at the top level gives an error, because it would run for every script that uses the library.
- A function can return a fixed table, which takes the place of a `let` at the top level.
- A name that starts with `_` is private. The scripts that use the library cannot see it.
- A library can use other libraries. Their functions then work in the script as well.
- The name of a library is the name of its file without `.spl`. It has lowercase letters, digits and hyphens, and at most 32 characters.
- `use` stands at the top level of a script. A library that does not exist stops the script.

[Modules](spl-modules.md) covers `use` itself: the order in which libraries are read, and what happens when two have the same name.

```spl alone
use "euclid"
say picture(16, 5, 0)
```

[Functions of the libraries](ref/index-spl.md) lists the libraries that STELLATE has.

## Building a library

The library in this chapter makes the patterns of English bell ringing. Each round sounds every bell once. From one round to the next, a bell can change places only with the bell beside it.

### Start with the smallest function

`swap` takes one round and changes neighbours over, in pairs, from the first or the second place. It returns a new list and leaves the old one as it was.

```spl
# one round with neighbours swapped in pairs, from place FROM (0 or 1)
def swap(round_, from)
  let out = copy(round_)
  for i in range(from, len(out) - 1, 2)
    out[i] = round_[i + 1]
    out[i + 1] = round_[i]
  end
  return out
end
say swap([1, 2, 3, 4, 5, 6], 0)
say swap([1, 2, 3, 4, 5, 6], 1)
```

### Build on it

The plain hunt changes over from the first place, then from the second, and so on. The bells are in order again after twice as many changes as there are bells.

```spl
# the plain hunt on N bells: a list of rounds, from 1 2 3 .. back to it
def hunt(n)
  let row = range(1, n + 1)
  let out = [row]
  repeat n * 2 as i
    row = swap(row, i % 2)
    push(out, row)
  end
  return out
end
for row in hunt(6)
  say join(map(row, str), " ")
end
```

Follow the 1 down the lines. It moves to the end, stays for one round, and comes back.

### Return data and not music

A function that returns a list of notes is more useful than one that writes in the song. The script that uses it can still move the notes, filter them or play them backwards. A note is a map with the step `s`, the pitch `n`, the length `l` and the velocity `v`.

```spl
# rounds as notes. TONES the pitch of each bell, EACH a bell's steps, GAP the steps left between two pairs of rounds
def ring(rounds, tones, each, gap)
  let out = []
  let at = 0
  for row in rounds as r
    for b in row as i
      push(out, {s: at, n: tones[b - 1], l: each * 4, v: i == 0 ? 104 : 84})
      at = at + each
    end
    at = at + (r % 2 == 1 ? gap : 0)
  end
  return out
end
```

### Use the functions

These cells use the three functions. The first makes controls and the second writes the notes.

```spl
use "songs"
use "theory"
use "widgets"
let bells = slider("bells", "Bells", 4, 8, 6)
let mode_ = choice("mode_", "Scale", ["MAJOR", "DORIAN", "MINOR", "PENTA MAJOR"], 0)
let pace = slider("pace", "Tempo", 60, 180, 116)
```

```spl
song.init
song.name value="PLAIN HUNT"
song.bpm value=pace.value
song.key value=2
let n = bells.value
let tones = reverse(scale_run("D4", mode_.selected, n))
let peal = ring(hunt(n), tones, 1, 1)
let last_ = peal[len(peal) - 1]
let steps_ = ceil((last_.s + 1) / 16) * 16
setup(2, 0, "BELLS", 80, [0, 0, 45])
preset.load for="patch" name="Tubular bells, sampled" t=2
track.select t=2
pattern.len value=steps_
note.add notes=peal
section.bars k=0 bars=ceil(steps_ / 16)
```

Listen for the first bell of each round, which is louder. The highest bell, which is number 1, moves one place later in each round.

## Testing a library

A test calls a function and compares the result with what must be true. Here, every round must have every bell once. No bell may move more than one place. `fault` returns an empty string for a correct list, or says what is wrong.

```spl
# "" when ROUNDS can be rung, or what is wrong
def fault(rounds)
  for row in rounds as r
    if str(sort(copy(row))) != str(range(1, len(row) + 1))
      return "Round " + str(r + 1) + " has not got every bell once"
    end
    if r > 0
      for b in row as i
        if abs(index(rounds[r - 1], b) - i) > 1
          return "Bell " + str(b) + " jumps in round " + str(r + 1)
        end
      end
    end
  end
  return ""
end
for n in range(4, 13)
  let wrong = fault(hunt(n))
  say str(n) + " bells: " + (wrong == "" ? "can be rung, " + str(len(hunt(n)) - 1) + " changes" : wrong)
end
say fault([[1, 2, 3, 4], [4, 1, 2, 3]])
```

The last line gives `fault` a round that cannot be rung. A test needs an example that fails, to show that it can find a mistake.

A library can also stop the script with [`fail`](spl-statements.md#fail) when it gets a wrong value:

```spl alone
def bells(n)
  if n < 3 or n > 12
    fail("bells: 3 to 12, not " + str(n))
  end
  return range(1, n + 1)
end
say bells(5)
```

### A larger function

Plain Bob is a longer pattern made from `swap`. It rings the plain hunt. Each time the first bell comes back, the first two bells stay and the others change over.

```spl
def bob(n)
  let row = range(1, n + 1)
  let out = [row]
  repeat 500
    repeat n * 2 as i
      if i == n * 2 - 1
        let kept = copy(row)
        row = swap(row, 0)
        row[0] = kept[0]
        row[1] = kept[1]
      else
        row = swap(row, i % 2)
      end
      push(out, row)
    end
    if str(row) == str(out[0])
      break
    end
  end
  return out
end
let rung = bob(6)
say str(len(rung) - 1) + " changes"
say fault(rung) == "" ? "Can be rung" : fault(rung)
```

```spl
song.init
song.name value="PLAIN BOB"
song.bpm value=132
song.key value=2
let tones = reverse(scale_run("D4", "MAJOR", 6))
let peal = ring(bob(6), tones, 1, 1)
let steps_ = 256
setup(2, 0, "BELLS", 80, [0, 0, 45])
preset.load for="patch" name="Tubular bells, sampled" t=2
track.select t=2
pattern.len value=steps_
def before(x)
  return x.s < 256
end
note.add notes=filter(peal, before)
section.bars k=0 bars=16
setup(3, 0, "VOICES", 54, [0, 20, 40])
preset.load for="patch" name="Warm pad, sampled" t=3
phrase.put t=3 bar=1 bars=4 text="[d3,a3,f#4]@16 | [b2,f#3,d4]@16 | [g2,d3,b3]@16 | [a2,e3,c#4]@16"
```

## Comments that people read

A comment directly above a `def` is the help of that function. The Studio shows it when a person types the name of the function, and the reference pages take their text from it. Write what the function returns, the unit of each argument, and one example.

```spl alone
# the pitch N semitones above middle C: up(7) is 67
def up(n)
  return 60 + n
end
say up(7)
```

The first lines of a library say what the whole library is for, and show one use of it.

## Trying a change to a library

To change a music library until the page is loaded again:

1. Open [the theory library](#/source/music/theory) in **LIBRARY**, **SYSTEM**.
2. Change a function in the editor.
3. Click **APPLY LIVE**.
   The line above the editor says `Accepted & live-reloaded`. Scripts now use the changed function.
4. Reload the page to go back to the original.

**APPLY LIVE** does this for the libraries in the list **Music & Theory**. A library in the list **SPL Core Libs** needs a change to its file.

To use functions of your own without a file, put them in a cell of a document. Every later cell of the document can use them.

## Adding a file to STELLATE

The scripts of STELLATE are files in the folder `ui/spl` of its source code. The commands in this section need Node.js and a copy of the source code. Run `npm ci` once before the first check.

To add a library:

1. Save the functions as `ui/spl/libraries/bells.spl`.
2. Run `npm run spl:index`.
   The command writes the lists that STELLATE reads. The new files belong to the change.
3. Run `npm run spl:check`.
   The command reads every script, compiles what can be compiled, and names each file and line with a mistake. It also fails when a list is out of date.
4. Run `python3 -m http.server 8088 --bind 127.0.0.1 --directory ui`.
   The Studio is at `http://127.0.0.1:8088/`.
5. Write `use "bells"` in a cell of a document, and call one of the functions.

Two commands work on one file. `node tools/spl.js FILE.spl` runs it. `node tools/spl_verify.mjs FILE.spl` says what it makes and whether there is a mistake.

### Where files go

Table: Folders of ui/spl

| Folder | Files |
| --- | --- |
| `libraries` | Functions that other scripts use. |
| `songs`, `scores`, `repertoire` | Songs, pieces in the public domain, and pieces worked out by SPL. |
| `examples` | Short scripts. |
| `effects` | [Effects](effects.md), in folders by family. |
| `mangles` | [Mangles](spl-mangles.md). |
| `voices`, `instruments`, `racks` | Waves, instruments made of parts, and modular synths. |
| `presets` | Sounds, kits, effect settings and grooves. |
| `genres` | What the composer knows of each genre. |
| `pictures`, `clip-mangles` | [Scenes and changes to a clip](spl-pictures.md). |
| `studios` | Studios and rooms. |
| `panels` | [Note tools](panels.md#a-note-tool). |
| `lessons`, `courses` | Lessons and courses. |
| `faces` | Which controls a panel shows. |

A folder can hold folders, one deep. A script is known by its kind and its name: `effects/filter/wah.spl` is `effects/wah`. Two files of one kind cannot have the same name. `node tools/import_midi.mjs` writes the folder `scores`, so do not edit its files.

### Tags

A tag is a comment line at the top of a file that starts with `@`. Tags come first, one to a line, and `use` follows them.

```text
# @title Paper iris
# @icon rx:VAPOUR
# @about Turn the square frames together, then spread their turns apart.
use "controls"
```

Table: Tags at the top of a file

| Tag | Value |
| --- | --- |
| `@title` | The name that people see. |
| `@about` | One or two sentences: what to do and what to listen for. |
| `@icon` | The name of a drawing. |
| `@author` | Your name. |
| `@factory 15` | The place in the list of effects. The file needs `@title`, `@icon` and `@about`. |
| `@insert NAME` | The effect with that name, written in SPL. It keeps the same controls in the same order. |
| `@voice 15` | The place in the list of waves. The file has one voice. |
| `@pixel 12` | The place in the list of pixel pictures and wipes. The file starts with `design.tool` and has plain values. |
| `@patch 18` | The place in the list of effect patches. The file uses `design.dsp`. |
| `@gallery NAME` | A collection of pictures. |
| `@section NAME` | A group of clip changes. The file ends with one `vid.mangle`. |
| `@pitched` | A note tool that does not work on drums. |

Songs remember the numbers of `@factory`, `@voice`, `@pixel` and `@patch`. Take the next free number, and do not change a number that is in use. A file without a number is still in the Library.

### Lessons

A lesson is a script in steps. A person goes through the steps one at a time, and `say` prints what they read.

```text
# @study 15 Hear a melody against a held note.
use "lesson"
lesson("HELD NOTE")

step("The low one")
song.init
preset.load for="patch" name="FM piano, sampled" t=2
track.select t=2
note.add notes=[{s: 0, n: 48, l: 16, v: 90}]
say "One note, four beats long."

step("A tune over it")
# @explore pitch last 2
note.add notes=[{s: 0, n: 64, l: 4, v: 90}, {s: 4, n: 67, l: 4, v: 90}]
say "Move the last two notes."
```

The number after `@study` is the place among the lessons.

Table: Tags inside a step

| Tag | What it does |
| --- | --- |
| `@explore pitch last 2` | Waits until the person changes the pitch of the last two notes. Other forms are `time last 1` and `move pad 0`. |
| `@try step.slide s=2` | Offers a command, which runs when the person presses it. |
| `@view picture` | Shows the picture, the `steps` or the `chords` during the step. Above the first step, it holds for all steps. |
| `@beats 8` | The length of the listening. It is 4 without the tag. |
| `@course counterpoint FUX` | A button to a course, at the end. |
| `@listen` | A paragraph about a piece to listen to. |

### Words for people

The words that a script shows are kept in one file, `ui/spl/strings.json`, so that they can be translated. `npm run spl:index` collects them from these places:

- what `say` and `fail` print
- the tags `@title`, `@about` and `@study`
- the values of a map under the names `title`, `about`, `tip`, `label` and `text`

Names of commands, presets, songs and knobs are not translated. Use [`format`](ref/functions.md#format) to put a value in a sentence, so that the sentence stays in one piece:

```spl alone
let knob_name = "Cutoff"
say format("Turn {knob} up", {knob: knob_name})
```

## Errors

```text wrong
use "nothere"
```

```result
Line 1: NO LIBRARY NOTHERE
```

`npm run spl:check` gives its errors with the name of the file and the line.

## Related topics

- [Modules](spl-modules.md): how `use` works.
- [Functions](spl-functions.md): `def`, arguments and `return`.
- [Style](spl-style.md): how the scripts of STELLATE are written.
- [Tools for SPL](spl-tools.md): the commands that run and check a script.
- [Documents](documents.md): writing a page with cells.
