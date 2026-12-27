# Error messages

<!-- language -->

A script that is wrong stops at a line and says what is wrong there. This chapter has the messages you meet most, each with a script that causes it.

## How to read a message

A message is `Line N:` and a sentence. The sentence names the word as you wrote it, and says what would work when the program knows. A name with a slip in it is answered with the nearest name there is:

```text wrong
let counter = 1
say countr
```

```result
Line 2: There is no name countr. Did you mean counter?
```

A message from inside a library ends with the library and its line, after your own line. The first number is where to look:

```text wrong
use "pitch"
say pitch("F#")
```

```result
Line 2: Give the octave after the name, as in F#3 or Bb4. Check F# (in pitch, line 23)
```

Only one error is told in a run, because the script stops there. To see everything that looks wrong at once, use [`spl lint`](spl-tools.md). What becomes of the song is in [When a script fails](spl-evaluation.md#when-a-script-fails).

## Words and brackets

These are found before anything runs.

A line begins with a command, a word of SPL or a function. To print a value, put `say` in front.

```text wrong
tempo 120
```

```result
Line 1: What is tempo? The command is song.bpm
```

Some words of other languages are known, and answered with SPL's.

```text wrong
let ok = 1 > 0 && 2 > 1
```

```result
Line 1: In SPL it is and: a > 1 and b > 1
```

A text ends on the line where it begins. For a line break inside it, write `\n`.

```text wrong
say "one bar
```

```result
Line 1: Add " at the end of the text.
```

The line told is that of the open bracket.

```text wrong
let a = [1, 2
let b = 3
```

```result
Line 1: Add ] to close [
```

Two things stand side by side with nothing between them.

```text wrong
let n = 1 2
```

```result
Line 1: This does not belong at the end of the line: 2
```

```text wrong
let n = 4 +
```

```result
Line 1: Something is missing at the end of this line
```

## Blocks and names

Every `if`, `for`, `while`, `repeat` and `def` has its own `end`.

```text wrong
if 1 > 0
  say 1
```

```result
Line 1: This if has no end
```

```text wrong
say 1
end
```

```result
Line 2: This end has nothing to end
```

To count, go through a range.

```text wrong
for i in 4
  say i
end
```

```result
Line 1: for goes through a list, a text or a map
```

A name is made with `let` once, and set without it after that.

```text wrong
let n = 1
let n = 2
```

```result
Line 2: n is already a name: set it without let
```

```text wrong
n = 2
```

```result
Line 1: There is no name n. Make it with let
```

A function does not see the names of the script around it.

```text wrong
let total = 4
def half()
  return total / 2
end
say half()
```

```result
Line 3: There is no name total
```

```text wrong
def add(a, b)
  return a + b
end
say add(1)
```

```result
Line 4: add takes 2, not 1. Try add(a, b)
```

```text wrong
say 1
use "theory"
```

```result
it runs
```

```text wrong
use "rythm"
```

```result
Line 1: There is no library rythm. Did you mean rhythm?
```

## Values

[Types and values](spl-types.md) has the rules.

A part that a map does not have is `none`. This is the usual way to meet it.

```text wrong
say song.tempo_ + 1
```

```result
Line 1: + wants numbers, not none
```

```text wrong
say num("12 bars")
```

```result
Line 1: This is no number: 12 bars
```

```text wrong
say 16 % 0
```

```result
Line 1: This divides by 0
```

Places are counted from 0. To add to a list, use `push`.

```text wrong
let xs = [1, 2]
xs[2] = 3
```

```result
Line 2: There is no place 2 in a list of 2
```

```text wrong
let m = {}
m.a.b = 1
```

```result
Line 2: There is nothing at a
```

```text wrong
say pick([])
```

```result
Line 1: pick wants a list with something in it
```

## Commands

[Commands in a script](spl-commands.md) has the rules.

```text wrong
song.temp value=96
```

```result
Line 1: There is no command song.temp
```

```text wrong
pattern.length track=2 value=32
```

```result
Line 1: pattern.length takes no track. It takes value
```

```text wrong
track.select
```

```result
Line 1: track.select needs track=: the track, from 0
```

```text wrong
track.level 70
```

```result
Line 1: track.level is given its value by name: track.level value=70
```

A track is named or numbered.

```text wrong
track.select track="BAS"
```

```result
Line 1: track.select: there is no track "BAS". Did you mean "BASS"?
```

A command that cannot be done now says why.

```text wrong
preset.load for="patch" name="NO SUCH SOUND" track=2
```

```result
Line 1: preset.load cannot run here: There is no patch called NO SUCH SOUND
```

The song is read as a map, and changed by commands alone.

```text wrong
song.bpm = 120
```

```result
Line 1: The song changes by its commands, not by =: song.bpm value=120
```

## Limits

A run has [limits](spl-evaluation.md#limits), so that a mistake cannot stop the program.

The usual cause is a `while` whose test never becomes false.

```text wrong
let n = 1
while n > 0
  n = n + 1
end
```

```result
Line 2: This takes more than 50000000 steps. Is there a loop that does not end?
```

Give one command a longer list.

```text wrong
repeat 5001
  song.bpm value=100
end
```

```result
Line 2: This takes more than 5000 commands
```

A function that calls itself needs a case in which it does not.

```text wrong
def f(n)
  return f(n + 1)
end
f(0)
```

```result
Line 2: Functions call each other 256 deep at most
```

## Errors of a tutorial file

A tutorial is a file with [a map called `tutorial`](spl-blocks.md#tutorials). Its card shows these messages when the file is opened.

### `Write let tutorial = {title, about, finish, steps}`

The name `tutorial` holds something that is not a map.

```text wrong
let tutorial = 1
```

```result
Write let tutorial = {title, about, finish, steps}.
```

### `Give the tutorial its X`

The map has no `title`, `about` or `finish`, or one of them is empty.

```text wrong
let tutorial = {title: "One", finish: "Done.", steps: [
  {goal: "Tempo", ask: "Set BPM to 96.", at: "top", check: {bpm: 96}, recap: "Slower."}
]}
```

```result
Give the tutorial its about.
```

### `Give the tutorial its steps`

There is no list of steps, or it is empty.

```text wrong
let tutorial = {title: "One", about: "One step.", finish: "Done.", steps: []}
```

```result
Give the tutorial its steps.
```

### `X has no field called Y`

The tutorial, a step or a check has a name that is not one of its fields.

```text wrong
let tutorial = {title: "One", about: "One step.", finish: "Done.", steps: [
  {goal: "Tempo", ask: "Set BPM to 96.", at: "top", check: {bpm: 96}, recap: "Slower.", speed: 2}
]}
```

```result
Step 1 has no field called speed.
```

### `Step N needs its X`

A step has no `goal`, `ask` or `recap`.

```text wrong
let tutorial = {title: "One", about: "One step.", finish: "Done.", steps: [
  {goal: "Tempo", ask: "Set BPM to 96.", at: "top", check: {bpm: 96}}
]}
```

```result
Step 1 needs its recap.
```

### `Step N needs where it happens`

The `at` of a step is missing, or is none of the places that the message lists.

```text wrong
let tutorial = {title: "One", about: "One step.", finish: "Done.", steps: [
  {goal: "Tempo", ask: "Set BPM to 96.", at: "track 2", check: {bpm: 96}, recap: "Slower."}
]}
```

```result
Step 1 needs where it happens: top, mix, video, part 1, sound 2 or notes 1 3.
```

### `Step N needs a check`

A step has nothing that says when it is done.

```text wrong
let tutorial = {title: "One", about: "One step.", finish: "Done.", steps: [
  {goal: "Tempo", ask: "Set BPM to 96.", at: "top", recap: "Slower."}
]}
```

```result
Step 1 needs a check.
```

### `Step N checks nothing`

The check says where to look, such as `track`, and not what for.

```text wrong
let tutorial = {title: "One", about: "One step.", finish: "Done.", steps: [
  {goal: "Tempo", ask: "Set BPM to 96.", at: "top", check: {track: 1}, recap: "Slower."}
]}
```

```result
Step 1 checks nothing.
```

### `song is "yours"`

The `song` of a tutorial has another value.

```text wrong
let tutorial = {title: "One", song: "mine", about: "One step.", finish: "Done.", steps: [
  {goal: "Tempo", ask: "Set BPM to 96.", at: "top", check: {bpm: 96}, recap: "Slower."}
]}
```

```result
song is "yours", or left out for a new song.
```

## Related topics

- [How a script runs](spl-evaluation.md)
- [Grammar](spl-grammar.md)
- [Tools](spl-tools.md)
- [Troubleshooting](troubleshooting.md)
