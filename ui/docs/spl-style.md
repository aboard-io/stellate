# Script style

<!-- language -->

Style is the set of choices that the language leaves open: names, spaces, comments and the division of a script into functions. This chapter describes the style of the scripts that come with the program. A script in another style runs in the same way.

## Layout

- Put two spaces before each line inside a block, and two more for a block in that block.
- Put one space on each side of an operator and after a comma.
- Put no space around the `=` of a command's argument. `value=96` is then seen as one piece, and an assignment such as `n = 96` as another.
- Put no space inside brackets: `[1, 2]` and `{s: 0, n: 60}`.
- Leave an empty line between parts of a script and between functions.
- Keep a line under about 120 characters. Break a longer one inside a bracket.

Table: Layout

| Write | Not |
| --- | --- |
| `let half = steps / 2` | `let half=steps/2` |
| `song.bpm value=96` | `song.bpm value = 96` |
| `push(notes, {s: 0, n: 60})` | `push( notes,{s:0,n:60} )` |

## Names of things

Use small letters, with an underscore between words. Say what a value is, and not what type it has.

Table: Names

| For | Use | Example |
| --- | --- | --- |
| A value | A noun | `root`, `bar_steps` |
| A list | A plural | `notes`, `hits` |
| A function that returns a value | A noun for the value | `scale_run`, `euclid` |
| A function that changes the song | A verb, or the name of what it makes | `part`, `setup` |
| A test | A word that reads as true or false | `loud`, `in_scale` |
| A function for use in its own library only | An underscore in front | `_triad_info` |

Short names are the custom for the values that every script about notes has. They are the names that commands and notes use.

Table: Short names

| Name | Value |
| --- | --- |
| `t` | A track |
| `p` | A pattern |
| `k` | A section |
| `s`, `n`, `l`, `v` | The step, pitch, length and velocity of a note |
| `i` | A place in a list |

A name such as `sum`, `max` or `index` hides nothing, but it makes a line hard to read when the function of that name occurs too. Scripts in this manual write `total` or add an underscore, as in `steps_`.

## Lists of notes

Write a note as a map, with its parts in the order `s`, `n`, `l`, `v`. Leave out the parts that have their usual value, except in a first example.

```spl alone
let notes = [
  {s: 0, n: 36, l: 2, v: 110},
  {s: 6, n: 36, l: 2, v: 90},
  {s: 10, n: 43, l: 4, v: 100},
]
track.select track=1
note.add notes=notes
say len(song.tracks[1].patterns[0].notes)
```

```result
3
```

For more than a few notes with the same parts, write rows and make the maps in one place.

```spl alone
use "notes"
let bass = note_rows([[0, 36, 2], [6, 36, 2], [10, 43, 4]], 100)
say bass[2]
```

```result
{s: 10, n: 43, l: 4, v: 100}
```

A melody that a person would sing is easier to read as a [phrase](spl-notation.md#phrases). A rhythm is easier to read as a [drum row](spl-notation.md#drum-rows). Use numbers for lines that the script computes.

## Numbers with a meaning

Give a number a name when its meaning is not visible.

```spl alone
let bar = 16
let bars = 4
let hits = []
for s in 0..bar * bars by bar / 2
  push(hits, s)
end
say hits
```

```result
[0, 8, 16, 24, 32, 40, 48, 56]
```

Table: Numbers

| Write | Not |
| --- | --- |
| `for s in range(0, 4 * bar, 8)` | `for s in range(0, 64, 8)` |
| `pitch("C3")` | `48` |
| `song.key value="Bb"` | `song.key value=10` |

## When to make a function

Make a function in these cases.

- The same lines occur twice with different values.
- A group of lines has a purpose that can be named.
- A value is worked out in several steps and only the result is used.

Do not make one for a single line that is used once.

A function that returns notes is more useful than one that writes them in the song. The script that calls it can still move them, repeat them or put them on another track.

```spl alone
def pulse(n, from, to, gap)
  let out = []
  for s in from..to by gap
    push(out, {s: s, n: n, l: 1, v: 90})
  end
  return out
end
track.select track=0
note.add notes=pulse(3, 0, 16, 2) + pulse(0, 0, 16, 8)
say len(song.tracks[0].patterns[0].notes)
```

```result
10
```

Return early for the case with nothing to do, so that the main work is not inside an `if`.

## When to make a library

Move functions to a [library](libraries.md) when a second script needs them. Until then, keep them in the script that uses them, above the first command.

A library is for people who have not read it. Every function has a comment, its names cannot be mistaken for those of another library, and it stops with a clear message when a value is wrong.

## Comments in scripts

Write a comment for what the code cannot show: the reason, the unit, the source of a number. Do not repeat the code in words.

Table: Comments

| Write | Not |
| --- | --- |
| `let late = 12  # hundredths of a step` | `let late = 12  # set late to 12` |
| `# the bass rests in bar 4, for the fill` | `# loop over bars` |

A comment over a `def` says what the function returns, and names its parameters in capital letters.

```spl alone
# the steps of N hits spread over STEPS places, from the first
def spread(n, steps)
  let out = []
  for i in 0..n
    push(out, floor(i * steps / n))
  end
  return out
end
say spread(3, 8)
```

```result
[0, 2, 5]
```

Begin a script with one or two lines on what it makes and how it is meant to be used.

## Words for people

Text that a script shows is read by somebody who has not seen the script.

- Write whole sentences in `fail`, and say what to do: `"Give a whole number of bars. Check " + n`.
- Name the value that was wrong.
- Use `say` for results, not for each stage of the work. Remove the lines that you added to find a mistake.
- Write names of tracks, patterns and songs as the program does, in capital letters, with up to 24 characters for a song.

Table: Messages of a script

| Write | Not |
| --- | --- |
| `fail "Use 1 to 8 voices. Check " + n` | `fail "bad n"` |
| `say len(notes) + " notes"` | `say "done!!"` |

## A script for a song

A script that makes a song has a usual order.

- `use` lines
- functions
- `song.init`, the name, the tempo, the key and the scale
- for each track: its sound, its level, and its patterns
- the sections
- effects and the mix

Begin with `song.init`, so that the result does not depend on what was open. Leave it out of a script that changes the song which is open.

```spl
use "songs"
song.init
song.name value="FOUR BARS"
song.bpm value=100
song.key value="D"
song.scale value="DORIAN"

setup(1, 1, "BASS", 80, [0, 0, 0])
preset.load for="patch" name="Fat saw bass" track=1
phrase.put track=1 text="d2 _ a1 c2 | d2 _ f2 e2 | g1 _ d2 f2 | a1 _ c2 a1"

section.bars section=0 bars=4
```

## Tools for style

There is no program that formats a script. The editor puts two spaces after a line that begins a block. [Tools](spl-tools.md) describes what checks a script.

## Related topics

- [Tools](spl-tools.md)
- [Writing a library](libraries.md)
- [Lexical structure](spl-lexical.md)
- [Recipes](spl-cookbook.md)
