# Tests

<!-- language -->

A test is a few lines of SPL that say what must hold. It has a name, stands beside what it tests, and runs only when it is asked to. The libraries, effects, genres and instruments of the program are tested in this way.

## Syntax

```text
test "NAME" [ for NAME in LIST [ , NAME in LIST ... ] ]
  statements
  expect ...
end
```

A test stands at the top of a file, not inside another block. Its name says what holds, and two tests of a file cannot have the same name. A test without an `expect` fails.

```spl
def fifth(p)
  return p + 7
end

test "a fifth is seven semitones up"
  expect fifth(60) is 67
end
```

```result
ok    a fifth is seven semitones up
```

When a script runs to be played, its tests are passed over. They are read as text and cost nothing. **Run** under a cell of this manual runs the tests of the cell too.

## What a failure says

A failure gives the line, the text of the line, what was expected and what came.

```text wrong
def fifth(p)
  return p + 6
end
test "a fifth is seven semitones up"
  expect fifth(60) is 67
end
```

```result
Line 5: FAIL  a fifth is seven semitones up
        expect fifth(60) is 67
        wanted  67
        got     66
```

## Expectations

`expect` is followed by a value or a command, and then by one of these forms.

Table: Forms of expect

| Form | Holds when |
| --- | --- |
| `expect X` | `X` is true: not `false`, `none`, `0` or an empty text |
| `expect X < Y` | The comparison holds. Both sides are shown when it does not |
| `expect X is Y` | The two hold the same, however deep: numbers, texts, lists and maps |
| `expect X is not Y` | They differ |
| `expect X near Y` | Every number in `X` is within 0.001 of its number in `Y` |
| `expect X near Y within D` | The same, within `D` |
| `expect X between A and B` | `X` is a number from `A` to `B`, ends included |
| `expect X has Y` | The text has the text, the list has the item, or the map has the key |
| `expect X has {a: 1}` | The map, or an item of the list, has at least these fields |
| `expect X plays "C4 E4 G4"` | The notes have these pitches, first to last and low to high |
| `expect X plays [[0, "C4", 4]]` | The notes have these steps, pitches and lengths |
| `expect X repeats every N` | A list repeats after `N` items, or notes after `N` steps |
| `expect X fails "WORDS"` | `X` stops with a message that has these words. Case does not matter |
| `expect COMMAND fails "WORDS"` | The song refuses the command, for that reason |
| `expect COMMAND changes "PART"` | The command changes this part of the song and no other |
| `expect COMMAND changes nothing` | The song is the same after it |

`is` looks inside lists and maps. `==` asks whether two lists are one list, so use `is` to compare what they hold.

### Notes

A row of `plays` may be as short as `[step, pitch]`. What it leaves out is not compared. A pitch is a number or a name.

```spl
use "theory"

test "an A minor chord, and a bar of it"
  expect chord("A3", "MIN") plays "A3 C4 E4"
  let bar = map(chord("A3", "MIN"), p => {s: 0, n: p, l: 16, v: 90})
  expect bar plays [[0, "A3", 16], [0, "C4", 16], [0, "E4", 16]]
end
```

```result
ok    an A minor chord, and a bar of it
```

### Messages

Give the words of the message that matter, not all of it.

```spl
use "theory"

test "a scale that does not exist is refused"
  expect scale("NOPE") fails "Choose a scale"
end
```

```result
ok    a scale that does not exist is refused
```

### Commands

Each test begins with an empty song. `changes` compares the whole song before and after, so a command that also changes something else fails. It then checks that Undo gives the first song back, and that Redo makes the change again.

```spl
test "the tempo, and nothing else"
  expect song.bpm value=97 changes "bpm"
  expect song.bpm is 97
  expect song.bpm value="fast" fails "not a number"
end
```

```result
ok    the tempo, and nothing else
```

A part of the song is written as a script reads it, without `song.`: `"bpm"`, `"tracks[2].level"`. A name stands for all that is in it.

## Tables

`for` after the name runs the test once for each item of a list. A name in curly brackets in the title is replaced by its value.

```spl
use "euclid"

test "{row} is a rhythm people know" for row in [[8, 3, "X..X..X."], [8, 5, "X.X.XX.X"]]
  expect picture(row[0], row[1], 0) is row[2]
end
```

```result
ok    {row} is a rhythm people know (2 cases)
```

Every row runs, also after one has failed. With several names, every combination runs.

## Any value

An `any_` function in place of the list stands for any value of a kind. The test runs 100 times with values made up for it.

```spl
use "notes"

test "up and down again" for notes in any_notes(), by in any_int(0, 12)
  expect transpose_notes(transpose_notes(notes, by), -by) is notes
end
```

```result
ok    up and down again (100 cases)
```

When a value fails, the test looks for a simpler one that fails too: a shorter list, a number nearer 0. The report shows that one, the one first met and the seed.

```text wrong
def last_of(xs)
  return xs[3]
end
test "the last item" for xs in any_list(any_int(0, 9))
  expect last_of(xs + [5]) is 5
end
```

```result
Line 5: FAIL  the last item
        expect last_of(xs + [5]) is 5
        wanted  5
        got     none
        with    xs: []
        first seen with xs: [7, 9, 0, 1, 0, 0, 4, 5, 6, 9, 9]
        try 1 of 100, seed 388177
```

Table: Functions that make values

| Function | Stands for |
| --- | --- |
| `any_int(from, to)` | A whole number, ends included |
| `any_number(from, to)` | A number |
| `any_pitch()` | A pitch from 0 to 127. The simplest is 60 |
| `any_flag()` | `true` or `false` |
| `any_of(choices)` | An item of a list. The simplest is the first |
| `any_text(most)` | A text of up to `most` characters, 16 if left out |
| `any_list(of, most)` | A list of up to `most` items, 12 if left out |
| `any_notes(most)` | A list of notes, each with `s`, `n`, `l` and `v` |
| `any_map({a: any_int(0, 9)})` | A map with these fields |
| `any_made(of, f)` | What the function `f` makes of a value of `of` |

The values depend on the name of the test and its file only, so a test has the same ones on every computer and at every run.

## Sounds

`sound(bars, notes, tail)` plays the song without a loudspeaker and returns a map of measurements. `notes` are rows, played on the current track. Without them the song plays as it is. `tail` is the time that it goes on after the last bar, in seconds. It is 1 if left out.

```spl
test "a square wave is heard, does not clip, and ends"
  track.select track=2
  let s = sound(1, [[0, "A3", 8]])
  expect s.silent is false
  expect s.peak < 1
  expect s.loudness between -40 and -6
  expect s.strongest between 100 and 2000
  expect s.ends < 3
end
```

```result
ok    a square wave is heard, does not clip, and ends
```

Table: What sound returns

| Field | Is |
| --- | --- |
| `silent` | `true` if nothing is above -80 dB |
| `peak` | The largest sample. 1 is full scale |
| `over` | How many samples are at full scale or above |
| `broken` | How many samples are not numbers |
| `loudness` | The level of the parts that sound, in dB below full scale |
| `starts`, `ends` | When the sound begins and ends, in seconds, or `none` |
| `seconds` | The length of the recording |
| `centre` | The frequency that the energy lies around, in Hz |
| `strongest` | The strongest frequency, in Hz |
| `low`, `high` | The part of the energy below 200 Hz and above 4000 Hz, from 0 to 1 |
| `width` | 0 for the same sound on both sides, up to 1 for opposite sides |
| `drift` | How far the wave lies from the middle. It is near 0 in a healthy sound |

`effect_sound(name, knobs)` returns the same map for an effect that is given four plucked notes. `name` is a script such as `"effects/wah"`, or the text of an effect.

## Functions for tests

These functions exist only inside a test, together with those above.

Table: Functions that look at the program

| Function | Returns |
| --- | --- |
| `scripts(kind)` | The names of the scripts of a kind: `"effects"`, `"racks"`, `"genres"` |
| `script(name)` | The text of a script |
| `run_script(name)` | Runs a script, by its name or its text, on the song of this test. Returns `commands`, `said` and `made`, a map of its names |
| `presets(kind)` | The names of the presets for a kind |
| `reads(text)` | `none` if a text is correct SPL, or the first error |
| `meaning(text)` | A text that is the same for two scripts that differ only in layout |
| `tidied(text)` | A script in the standard layout |
| `song_script()` | The song as a script that makes it again |
| `functions(library)` | The functions of a library: maps with `name` and `takes` |
| `call_with(f, values)` | What `f` returns for a list of arguments |
| `run_with(name, values)` | The same for a function that runs commands, by its name: `"songs::intro"` |
| `here_is(fields)` | Sets what `here` holds for the rest of the test |

One test with `scripts` or `presets` as its list holds for a whole folder, also for what is added later.

```spl
test "{name} is a mangle that is read" for name in scripts("mangles")
  expect reads(script(f"mangles/{name}")) is none
end
```

## Isolation and limits

Each case starts again from the same place. The lines of the file outside its tests run first, then those of the test. The names, the song, the random numbers and the sound of one test never reach another.

Afterwards the open song is as it was, with its history of Undo.

A case may take 20 million steps. A loop without an end stops there and fails.

## Where tests stand

A test stands in the file of what it tests, or in a file beside it with `.test.spl` at the end of its name. `theory.test.spl` tests the library `theory.spl`. Such a file names its library with `use`. Its own functions are for its tests only.

## Running tests

In the [Script room](spl-tools.md#the-script-room), a script with a test has the button **Test**. It runs the tests on an empty song in the background, and the result stands beside the script.

At the [command line](repl.md), a test runs when it is written. `test` alone runs all those written there again, on the functions as they are now. With a name after it, it runs the tests that have that name, there or in the program.

```text
def up(p) return p + 7 end
test "a fifth" expect up(60) is 67 end
test
test theory
```

In a terminal, `tools/spl-test.mjs` runs the tests of the program or those of a file of your own.

```text
node tools/spl-test.mjs [ NAME ... ] [ --watch ] [ --list ] [ --json FILE ] [ --seed N ]
```

Table: Uses of tools/spl-test.mjs

| Form | Result |
| --- | --- |
| No name | Runs every test, then lists what no test touches |
| `theory` | Runs the tests of the files with this name or in this folder |
| `"a fifth up"` | Runs the tests whose names have these words |
| `my.test.spl` | Runs the tests of a file |
| `--watch` | Runs again what a change to a file can break |
| `--list` | Lists the tests |
| `--json FILE` | Writes the results to a file |
| `--seed N` | Uses the seed that a failure printed |

## Errors

Table: Messages of tests

| Message | Cause |
| --- | --- |
| `TEST WITHOUT END` | The test has no `end` |
| `A TEST GOES AT THE TOP, NOT INSIDE ANOTHER BLOCK` | The test stands in a function or a loop |
| `TWO TESTS ARE CALLED "X"` | Two tests of the file have the same name |
| `The test expects nothing. Say what must hold with expect` | No `expect` was reached, for instance in a loop over an empty list |
| `EXPECT READS IS, IS NOT, NEAR ...` | The word after the value is not one of the [forms](#expectations) |

## Related topics

- [Tools](spl-tools.md): the Script room and the programs for a terminal.
- [Error messages](spl-errors.md): the messages that `fails` can look for.
- [Functions](spl-functions.md): how to write what a test tests.
- [The command line](repl.md): writing SPL one line at a time.
