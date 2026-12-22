# Error messages

<!-- language -->

An error message names the line at which a script stopped and the reason. This chapter lists the messages of the language, in the order in which a run can meet them. Each has a script that causes it, the message, and what to change.

## How to read a message

A message has the form `Line N: MESSAGE`. Lines are counted from 1. For a statement on several lines, the number is that of the line in which the mistake was found.

Words of the script appear in capital letters in most messages, whatever they are in the script. `NO NAME C4` is about the name `c4`. In this chapter, `X` in a heading stands for such a word.

Only one error is reported in a run, because the script stops there. Correct it and run the script again. The [verifier](spl-tools.md#the-verifier) reports several at once.

What becomes of the song is described in [When a script fails](spl-evaluation.md#when-a-script-fails).

## Errors in reading words

These come first, while the text is divided into words. [Lexical structure](spl-lexical.md) has the rules.

### `WHAT IS X?`

`X` is a sign that SPL does not have, or the beginning of a line that is not a statement. Remove the sign. For a line that should print a value, put `say` in front. For a function, add the brackets.

```text wrong
tempo 120
```

```result
Line 1: WHAT IS TEMPO?
```

### `Add " at the end of the text`

A string has no closing quote on its line. Add the quote. A string cannot go on to the next line: use `\n` for a line break.

```text wrong
say "one bar
```

```result
Line 1: Add " at the end of the text.
```

### `Add ) to close (`

A round, square or curly bracket is still open at the end of the script. The line in the message is that of the open bracket. Close it.

```text wrong
let a = [1, 2
let b = 3
```

```result
Line 1: Add ] to close [
```

### `Remove the extra )`

A closing bracket has no partner. Remove it, or add the opening one.

```text wrong
say max(1, 2))
```

```result
Line 1: Remove the extra )
```

### `Use ] instead of )`

A bracket is closed by one of another kind. The message gives the line of the opening bracket.

```text wrong
say [1, 2)
```

```result
Line 1: Use ] instead of ) to close [ on line 1
```

## Errors in expressions

These are found before the script runs. [Expressions](spl-expressions.md) has the rules.

### `AN EXPRESSION ENDS TOO SOON`

A value is missing at the end of a line: after `=`, after an operator, or after a word such as `say`, `if` or `in`. Write the value, or continue the line inside brackets.

```text wrong
let tempo =
```

```result
Line 1: AN EXPRESSION ENDS TOO SOON
```

### `MORE THAN WANTED`

The statement was complete and more words followed. Common causes are two values with no operator between them, a letter after a number, and a second statement on the line.

```text wrong
let a = 1 2
```

```result
Line 1: MORE THAN WANTED: 2
```

### `WANTED X`

A sign that belongs to a form is missing: `:` in a map or a conditional, `,` between items, or a closing bracket. Add it at that place.

```text wrong
say {a 1}
```

```result
Line 1: WANTED :
```

### `A MAP'S NAMES ARE WORDS OR STRINGS`

A name in a map literal is a number or another sign. Put it in quotes. To use a name that is worked out, set the part afterwards: `m[n] = v`.

```text wrong
let names = {60: "C4"}
```

```result
Line 1: A MAP'S NAMES ARE WORDS OR "STRINGS"
```

### `NO NAME __proto__`

Three names cannot be used in a map: `__proto__`, `prototype` and `constructor`. Choose another.

```text wrong
let m = {"constructor": 1}
```

```result
Line 1: NO NAME constructor
```

### `WANTED A NAME OR [ AFTER ?.`

Nothing that can be read follows `?.`. Write a name or an index after it.

```text wrong
let m = {}
say m?.
```

```result
Line 2: WANTED A NAME OR [ AFTER ?.
```

### `X IS A RESERVED WORD, NOT A NAME`

A word of the language stands where a value is wanted. Use another name.

```text wrong
say end
```

```result
Line 1: END IS A RESERVED WORD, NOT A NAME
```

### `CALL WANTS A FUNCTION`

`call` has no values in its brackets. Give it the name of a function first.

```text wrong
say call()
```

```result
Line 1: CALL WANTS A FUNCTION: call(f, ...)
```

### `MAP WANTS (LIST, FN)`

`map`, `filter`, `find`, `any` or `all` has the wrong number of values. Give a list and the name of a function.

```text wrong
say map([1, 2])
```

```result
Line 1: MAP WANTS (LIST, FN)
```

## Errors in statements

These are found before the script runs. [Statements](spl-statements.md) and [Functions](spl-functions.md) have the rules.

### `LET WANTS A NAME`

What follows `let` is not a plain name. A part of a map is set without `let`.

```text wrong
let note.v = 80
```

```result
Line 1: LET WANTS A NAME
```

### `LET WANTS =`

The sign `=` is missing after the name.

```text wrong
let tempo 120
```

```result
Line 1: LET WANTS =
```

### `X IS A RESERVED WORD: PICK ANOTHER NAME`

A word of the language is used as a name. [Reserved words](spl-lexical.md#reserved-words) lists them.

```text wrong
let in = 3
```

```result
Line 1: IN IS A RESERVED WORD: PICK ANOTHER NAME
```

### `X IS RESERVED (ONE OF SPL'S OWN FUNCTIONS)`

A function, a parameter or a `for` variable has the name of a built-in function. Choose another name.

```text wrong
for index in [1, 2]
  say index
end
```

```result
Line 1: INDEX IS RESERVED (ONE OF SPL'S OWN FUNCTIONS): PICK ANOTHER NAME
```

### `END WITH NOTHING TO END`

There are more lines with `end` than blocks. Remove one, or add the line that begins the block.

```text wrong
say 1
end
```

```result
Line 2: END WITH NOTHING TO END
```

### `IF WITHOUT END`

A block has no `end`. The first word is that of the block: `IF`, `REPEAT`, `FOR`, `WHILE`, `DEF`, `EFFECT` or `MANGLE`. The line is the one that begins it.

```text wrong
if song.bpm > 100
  say "fast"
```

```result
Line 1: IF WITHOUT END
```

### `ELSE WITHOUT IF`

There is no open `if`, or the `if` has an `else` already.

```text wrong
else
  say 1
end
```

```result
Line 1: ELSE WITHOUT IF
```

### `ELIF WITHOUT IF`

There is no open `if`, or the line comes after its `else`. Put every `elif` before the `else`.

```text wrong
if true
  say 1
else
  say 2
elif false
  say 3
end
```

```result
Line 5: ELIF WITHOUT IF
```

### `REPEAT N, OR REPEAT N AS A NAME`

Something other than `as` and a name follows the count.

```text wrong
repeat 4 times
  say 1
end
```

```result
Line 1: REPEAT N, OR REPEAT N AS A NAME
```

### `FOR WANTS A NAME`

What follows `for` is not a plain name.

```text wrong
for 3 in [1, 2]
end
```

```result
Line 1: FOR WANTS A NAME: FOR X IN XS
```

### `FOR X IN XS`

The word `in` is missing after the name.

```text wrong
for x of [1, 2]
  say x
end
```

```result
Line 1: FOR X IN XS
```

### `FOR X IN XS, OR FOR X IN XS AS I`

Something other than `as` and a name follows the list.

```text wrong
for x in [1, 2] by 2
  say x
end
```

```result
Line 1: FOR X IN XS, OR FOR X IN XS AS I
```

### `AS WANTS A NAME`

What follows `as` is not a plain name.

```text wrong
for x in [1, 2] as 3
  say x
end
```

```result
Line 1: AS WANTS A NAME
```

### `BREAK OUTSIDE A LOOP`

`break` is not inside a `repeat`, `for` or `while` of the same function. To stop a function, use `return`.

```text wrong
if song.bpm > 100
  break
end
```

```result
Line 2: BREAK OUTSIDE A LOOP
```

### `CONTINUE OUTSIDE A LOOP`

The same, for `continue`.

```text wrong
continue
```

```result
Line 1: CONTINUE OUTSIDE A LOOP
```

### `A FUNCTION IS MADE AT THE TOP`

A `def` stands inside another block. Move it out. A function given to `map` must have its `def` at the top level too.

```text wrong
repeat 2
  def f()
    return 1
  end
end
```

```result
Line 2: A FUNCTION IS MADE AT THE TOP, NOT INSIDE ANOTHER BLOCK
```

### `DEF WANTS A NAME`

No plain name follows `def`.

```text wrong
def 3()
end
```

```result
Line 1: DEF WANTS A NAME
```

### `DEF F(A, B)`

The brackets after the name of a function are missing, or two parameters have no comma between them.

```text wrong
def louder
  return 1
end
```

```result
Line 1: DEF F(A, B)
```

### `A FUNCTION'S INPUTS ARE NAMES`

A parameter is not a plain name. SPL has no default values. Use [`fill`](ref/functions.md#fill).

```text wrong
def louder(by = 10)
  return by
end
```

```result
Line 1: DEF F(A, B)
```

### `X TWICE`

Two parameters have the same name.

```text wrong
def add(n, n)
  return n
end
```

```result
Line 1: N TWICE
```

### `X IS MADE TWICE`

Two functions of the script have the same name. Rename one.

```text wrong
def f()
  return 1
end
def f()
  return 2
end
```

```result
Line 4: F IS MADE TWICE
```

### `RETURN OUTSIDE A FUNCTION`

`return` is not inside a `def`. To print a value, use `say`.

```text wrong
return 4
```

```result
Line 1: RETURN OUTSIDE A FUNCTION
```

### `USE GOES AT THE TOP`

`use` is inside a block. Move it to the top of the script.

```text wrong
if true
  use "euclid"
end
```

```result
Line 2: USE GOES AT THE TOP
```

### `USE "A-LIBRARY"`

What follows `use` is not a string, or the string is not a name of small letters, digits and hyphens.

```text wrong
use euclid
```

```result
Line 1: USE "A-LIBRARY"
```

### `THE SONG CHANGES BY ITS COMMANDS, NOT BY =`

A part of `song` or `here` is assigned. Use the [command](spl-commands.md) for that setting.

```text wrong
song.tracks[0].name = "KIT"
```

```result
Line 1: THE SONG CHANGES BY ITS COMMANDS, NOT BY =
```

### `A COMMAND'S ARGUMENTS ARE NAME=VALUE`

A value after a command has no name. Most commands with one setting call it `value`.

```text wrong
song.bpm 96
```

```result
Line 1: A COMMAND'S ARGUMENTS ARE NAME=VALUE
```

### `NO ARGUMENT X`

An argument has one of the three names that no map can have.

```text wrong
song.bpm __proto__=1
```

```result
Line 1: NO ARGUMENT __proto__
```

## Errors while loading libraries

These come after the text is read and before the first statement. [Modules](spl-modules.md) has the rules.

### `NO LIBRARY X`

No library has the name. The [library reference](ref/lib-theory.md) lists them.

```text wrong
use "rythm"
```

```result
Line 1: NO LIBRARY RYTHM
```

## Errors about names and functions

These come when a statement is reached.

### `NO NAME X`

The name has no value yet. When a name of nearly the same spelling exists, the message proposes it. Inside a function, a name of the script is not known: give it to the function in the brackets.

```text wrong
let counter = 1
say countr
```

```result
Line 2: NO NAME COUNTR. Did you mean counter?
```

### `NO NAME X here`

The name differs from one of the script in capital letters only. Write it in the same way.

```text wrong
let Total = 1
say total
```

```result
Line 2: NO NAME TOTAL here. A function sees what it is given: put it in the brackets
```

### `NO NAME X: LET MAKES ONE`

A value is given to a name that was never made. Use `let` the first time.

```text wrong
tempo = 120
```

```result
Line 1: NO NAME TEMPO: LET MAKES ONE
```

### `X IS ALREADY A NAME: SET IT WITHOUT LET`

`let` is used a second time for a name. Remove the word `let`.

```text wrong
let n = 1
let n = 2
```

```result
Line 2: N IS ALREADY A NAME: SET IT WITHOUT LET
```

### `NO FUNCTION X`

No function has the name. The `use` line of its library may be missing. A dotted name before a bracket gives this message too, since commands take no brackets.

```text wrong
say euclid(8, 3, 0)
```

```result
Line 1: NO FUNCTION EUCLID
```

### `F TAKES 2, GOT 1`

A function made with `def` was called with another number of values than it has parameters.

```text wrong
def add(a, b)
  return a + b
end
say add(1)
```

```result
Line 4: ADD TAKES 2, GOT 1. Try add(a, b)
```

### `CALL WANTS A FUNCTION'S NAME, NOT X`

The first value of `call` is not the name of a function made with `def`. A built-in function cannot be called in this way.

```text wrong
say call(3)
```

```result
Line 1: CALL WANTS A FUNCTION'S NAME, NOT 3
```

### `MAP WANTS A FUNCTION'S NAME`

The second value of `map`, `filter`, `find`, `any` or `all` is not the name of a function.

```text wrong
say map([1, 2], 3)
```

```result
Line 1: MAP WANTS A FUNCTION'S NAME
```

### `MAP WANTS A LIST`

The first value of `map`, `filter`, `find`, `any` or `all` is not a list.

```text wrong
say map(5, abs)
```

```result
Line 1: MAP WANTS A LIST
```

### `MAP RUNS NO FUNCTION THAT RUNS A COMMAND: F`

The function given to `map` or a relation of it runs a command, itself or through another function. Use a `for` loop.

```text wrong
def fast(n)
  song.bpm value=n
end
map([100, 120], fast)
```

```result
Line 4: MAP RUNS NO FUNCTION THAT RUNS A COMMAND: FAST
```

### `CALL RUNS NO FUNCTION THAT RUNS A COMMAND: F`

The same, for `call`. Call the function by its name.

```text wrong
def fast(n)
  song.bpm value=n
end
call(fast, 120)
```

```result
Line 4: CALL RUNS NO FUNCTION THAT RUNS A COMMAND: FAST
```

## Errors about values

These come when a statement is reached. [Types and values](spl-types.md) has the rules.

### `X WANTS NUMBERS`

An operator or a number function was given something else. `X` is the operator or the function. A common cause is a part that does not exist, which gives `none`.

```text wrong
say song.tempo_ + 1
```

```result
Line 1: + WANTS NUMBERS
```

### `MINUS WANTS A NUMBER`

A minus sign stands before something that is not a number.

```text wrong
say -"3"
```

```result
Line 1: MINUS WANTS A NUMBER
```

### `DIVIDED BY 0`

The right side of `/` or `%` is 0.

```text wrong
say 16 % 0
```

```result
Line 1: DIVIDED BY 0
```

### `NOT A NUMBER: X`

`num` was given a text that is not a number.

```text wrong
say num("12 bars")
```

```result
Line 1: NOT A NUMBER: 12 bars
```

### `REPEAT WANTS A NUMBER, 0 OR MORE`

The count of a `repeat` is negative, or is not a number.

```text wrong
repeat "4"
  say 1
end
```

```result
Line 1: REPEAT WANTS A NUMBER, 0 OR MORE
```

### `FOR WANTS A LIST, A STRING OR A MAP`

`for` was given a number, a boolean or `none`. To count, use `range`.

```text wrong
for i in 4
  say i
end
```

```result
Line 1: FOR WANTS A LIST, A STRING OR A MAP
```

### `NO PLACE 2 IN A LIST OF 2`

A place that does not exist is set. Places are counted from 0. To add an item, use `push`.

```text wrong
let xs = [1, 2]
xs[2] = 3
```

```result
Line 2: NO PLACE 2 IN A LIST OF 2
```

### `A LIST'S PLACES ARE WHOLE NUMBERS`

The index of a list is a fraction or a string. Use `floor`.

```text wrong
let xs = [1, 2]
xs[0.5] = 3
```

```result
Line 2: A LIST'S PLACES ARE WHOLE NUMBERS
```

### `ONLY A LIST OR A MAP HAS PARTS TO SET`

A part of a string, a number, a boolean or `none` is set.

```text wrong
let name = "kick"
name[0] = "K"
```

```result
Line 2: ONLY A LIST OR A MAP HAS PARTS TO SET
```

### `NOTHING AT X`

A part in the middle of an assignment does not exist. Make it first, as in `m.a = {}`.

```text wrong
let m = {}
m.a.b = 1
```

```result
Line 2: NOTHING AT A
```

### `NO SUCH PART: X`

A part has one of the three names that no map can have.

```text wrong
let m = {}
m["constructor"] = 1
```

```result
Line 2: NO SUCH PART: constructor
```

### `SLICE WANTS A LIST OR A STRING`

`slice` was given another type.

```text wrong
say slice(5, 1)
```

```result
Line 1: SLICE WANTS A LIST OR A STRING
```

### `JOIN WANTS A LIST`

`join` was given another type.

```text wrong
say join("abc", ",")
```

```result
Line 1: JOIN WANTS A LIST
```

### `KEYS WANTS A MAP`

`keys` was given another type.

```text wrong
say keys([1, 2])
```

```result
Line 1: KEYS WANTS A MAP
```

### `PUSH WANTS A LIST`

`push` was given another type first. The list comes before the item.

```text wrong
push(60, [])
```

```result
Line 1: PUSH WANTS A LIST
```

### `POP WANTS A LIST`

`pop` was given another type.

```text wrong
pop("abc")
```

```result
Line 1: POP WANTS A LIST
```

### `SORT WANTS A LIST`

`sort` was given another type.

```text wrong
say sort("cba")
```

```result
Line 1: SORT WANTS A LIST
```

### `SUM WANTS A LIST OF NUMBERS`

`sum` was given another type, or a list with something other than numbers.

```text wrong
say sum([1, "2"])
```

```result
Line 1: SUM WANTS A LIST OF NUMBERS
```

### `RANGE WANTS NUMBERS`

`range` was given something else, or a distance of 0.

```text wrong
say range(0, 10, 0)
```

```result
Line 1: RANGE WANTS NUMBERS
```

### `SEED WANTS A NUMBER`

`seed` was given another type.

```text wrong
seed("a")
```

```result
Line 1: SEED WANTS A NUMBER
```

### `RANDINT WANTS NUMBERS`

`randint` was given another type.

```text wrong
say randint("a", 2)
```

```result
Line 1: RANDINT WANTS NUMBERS
```

### `PICK WANTS A LIST WITH SOMETHING IN IT`

`pick` was given another type or an empty list. Test the length first.

```text wrong
say pick([])
```

```result
Line 1: PICK WANTS A LIST WITH SOMETHING IN IT
```

### `FORMAT WANTS A STRING AND A MAP`

`format` was given other types.

```text wrong
say format("{n} bars", 4)
```

```result
Line 1: FORMAT WANTS A STRING AND A MAP
```

### `Use a whole number from 0 to 100 for this knob`

`knobvalue` was given a text that it cannot read for a control without units.

```text wrong
say knobvalue({}, "5 ms")
```

```result
Line 1: Use a whole number from 0 to 100 for this knob.
```

### `Use LOW to HIGH in quotes`

`knobvalue` was given a value outside the range of the control, or in another unit. The message gives the range.

```text wrong
say knobvalue({label: "CUTOFF", low: 20, high: 20000, unit: "Hz", scale: "exp"}, "5 ms")
```

```result
Line 1: CUTOFF. Use 20Hz to 20000Hz in quotes or a whole number from 0 to 100.
```

## Errors about limits

A run has [limits](spl-evaluation.md#limits), so that a mistake cannot stop the program.

### `MORE THAN 50000000 STEPS`

The run is too long. The usual cause is a `while` whose test never becomes false. A line at a console has a smaller number in the message.

```text wrong
let n = 1
while n > 0
  n = n + 1
end
```

```result
Line 2: MORE THAN 50000000 STEPS
```

### `MORE THAN 5000 COMMANDS`

Too many commands in one run. Give one command a longer list.

```text wrong
repeat 5001
  song.bpm value=100
end
```

```result
Line 2: MORE THAN 5000 COMMANDS
```

### `REPEAT 1048576 AT MOST`

The count of a `repeat` is too large.

```text wrong
repeat 2000000
end
```

```result
Line 1: REPEAT 1048576 AT MOST
```

### `CALLS 256 DEEP AT MOST`

Functions call one another more than 256 deep. A function that calls itself needs a case in which it does not.

```text wrong
def f(n)
  return f(n + 1)
end
f(0)
```

```result
Line 2: CALLS 256 DEEP AT MOST
```

### `A STRING OF 65536 AT MOST`

`+` would make a longer string.

```text wrong
let s = "x"
repeat 17
  s = s + s
end
```

```result
Line 3: A STRING OF 65536 AT MOST
```

### `A LIST OF 65536 AT MOST`

A list would be longer.

```text wrong
say len(range(70000))
```

```result
Line 1: A LIST OF 65536 AT MOST
```

### `A LIST OF 0 TO 65536`

`list` was given a length outside these limits.

```text wrong
say list(-1, 0)
```

```result
Line 1: A LIST OF 0 TO 65536
```

### `FILL GOES 32 DEEP AT MOST`

A map given to `fill` has more than 32 maps inside one another.

```text wrong
let a = {}
let b = a
repeat 40
  b.x = {}
  b = b.x
end
say fill(a, a)
```

```result
Line 7: FILL GOES 32 DEEP AT MOST
```

## Errors of commands

[Commands in a script](spl-commands.md) has the rules.

### `NO COMMAND X`

No command that a script can give has the name. A near spelling follows when there is one.

```text wrong
song.temp value=96
```

```result
Line 1: NO COMMAND song.temp
```

### `X: TAKES NO Y`

The command has no argument with that name. When the name is `t`, select the track first with `track.select`.

```text wrong
pattern.len t=2 value=32
```

```result
Line 1: PATTERN.LEN: TAKES NO T
```

### `X: NEEDS Y`

An argument that the command must have is missing.

```text wrong
track.select
```

```result
Line 1: TRACK.SELECT: NEEDS T
```

### `X: Y IS V, NOT T`

The value of an argument has the wrong type. `INT` is a whole number, `NUM` a number, `STR` a string, `BOOL` true or false, `OBJ` a map.

```text wrong
track.select t="BASS"
```

```result
Line 1: TRACK.SELECT: T IS "BASS", NOT INT
```

### `X REFUSED`

The command cannot be done now. The reason follows when the command gives one. [Refusal](spl-commands.md#refusal) lists what to check when it does not.

```text wrong
preset.load for="patch" name="NO SUCH SOUND" t=2
```

```result
Line 1: preset.load REFUSED
```

### `X ASKS FOR A VALUE: GIVE IT VALUE=`

The command asks for a text when it is clicked. In a script, give it as `value`.

```text wrong
track.rename t=2
```

```result
Line 1: track.rename ASKS FOR A VALUE: GIVE IT VALUE=
```

## Errors of a tutorial file

A tutorial is a file of [`tutorial` and `watch`](spl-blocks.md#tutorials) calls. It is read in another way than a script, and has messages of its own.

### `Add a watch step`

The file has a `tutorial` line and nothing after it.

```text wrong
tutorial("FIRST NOTES")
```

```result
Line 1: Add a watch step.
```

### `Expected watch here`

Another statement stands after the `tutorial` line. A tutorial has no logic.

```text wrong
tutorial("FIRST NOTES")
say "hello"
```

```result
Line 2: Expected watch here.
```

### `Give tutorial a name and an options map`

The first value is not a string, or the second is not a map.

```text wrong
tutorial(1)
```

```result
Line 1: Give tutorial a name and an options map.
```

### `Unknown tutorial option X`

The map has a name that `tutorial` or `watch` does not know.

```text wrong
tutorial("FIRST NOTES", {color: "red"})
watch("song.bpm", "Set the tempo")
```

```result
Line 1: Unknown tutorial option color
```

### `Did you mean X?`

The first value of a `watch` is not a command.

```text wrong
tutorial("FIRST NOTES")
watch("song.bpn", "Set the tempo")
```

```result
Line 2: Did you mean song.bpm?
```

### `Duplicate tutorial field X`

A name occurs twice in a map of options.

```text wrong
tutorial("PULSE", {about: "a", about: "b"})
watch("song.bpm", "Set the tempo")
```

```result
Line 1: Duplicate tutorial field about
```

### `Use a literal value in a tutorial`

A value is worked out or read from a name. Write it out.

```text wrong
tutorial("PULSE")
watch("song.bpm", "Set " + "the tempo")
```

```result
Line 2: Use a literal value in a tutorial.
```

### `Keep only tutorial and watch calls in this file`

The file has a `use` or a `def`.

```text wrong
use "pitch"
tutorial("PULSE")
watch("song.bpm", "Set the tempo")
```

```result
Line 2: Keep only tutorial and watch calls in this file.
```

### `Give watch a name and an options map`

The third value of `watch` is not a map.

```text wrong
tutorial("PULSE")
watch("song.bpm", "Set the tempo", 3)
```

```result
Line 2: Give watch a name and an options map.
```

### `Check the value of X`

An option has a value of the wrong type or out of its range.

```text wrong
tutorial("PULSE")
watch("song.bpm", "Set the tempo", {page: 3})
```

```result
Line 2: Check the value of page
```

### `Write an instruction for X`

The second value of `watch` is empty.

```text wrong
tutorial("PULSE")
watch("song.bpm", "")
```

```result
Line 2: Write an instruction for song.bpm
```

### `In args use X: instead of Y: for Z`

The command has no argument of this name, and one that is near.

```text wrong
tutorial("PULSE")
watch("song.bpm", "Set the tempo", {args: {valu: 96}})
```

```result
Line 2: In args use value: instead of valu: for song.bpm
```

### `X takes no Y`

The command has no argument of this name.

```text wrong
tutorial("PULSE")
watch("song.init", "Start again", {args: {speed: 96}})
```

```result
Line 2: song.init takes no speed
```

### `No command X in a tutorial`

No command has this name or a similar one. The message is `No command X`.

```text wrong
tutorial("PULSE")
watch("song.zzzzqq", "Set the tempo")
```

```result
Line 2: No command song.zzzzqq
```

### Options that belong to one command

Some options of `watch` are for certain commands only. The message says which command and which values the option needs.

```text wrong
tutorial("PULSE")
watch("song.bpm", "Paint", {mark: {side: "left", span: 9}})
```

```result
Line 2: Use mark with paint.stroke, side "left" or "right" and span from 1 to 160 pixels.
```

```text wrong
tutorial("PULSE")
watch("song.bpm", "Turn it", {sweep: {track: 1}})
```

```result
Line 2: Use sweep with patch.value, args.key, a track from 0 to 7 and short left and right listening hints.
```

```text wrong
tutorial("PULSE")
watch("song.bpm", "Listen", {listen: ["One", "Two"]})
```

```result
Line 2: Use listen with section.launch and a starting section k in args.
```

```text wrong
tutorial("PULSE")
watch("song.bpm", "Loop it", {loopTrack: 1})
```

```result
Line 2: Use loopTrack with section.bars and a track index from 0 to 7.
```

```text wrong
tutorial("PULSE")
watch("section.bars", "Make it longer", {loopTrack: 1})
```

```result
Line 2: Give section.bars a section k from 0 to 511 and bars from 1 to 256 in args.
```

```text wrong
tutorial("PULSE")
watch("section.unlink", "Unlink it")
```

```result
Line 2: Give section.unlink a section index from 0 to 511 in args.k.
```

```text wrong
tutorial("PULSE")
watch("pattern.len", "Make it longer", {part: {k: 0, t: 1}})
```

```result
Line 2: Give pattern.len a value from 1 to 256 steps in args.
```

```text wrong
tutorial("PULSE")
watch("song.bpm", "Set the steps", {steps: {track: 1}})
```

```result
Line 2: Use steps with a track index and step.gate, step.pitch, step.slide or step.accent.
```

```text wrong
tutorial("PULSE")
watch("step.accent", "Set the accents", {steps: {track: 1, section: 2, compare: 2}})
```

```result
Line 2: For step.accent choose two different sections from 0 to 511 in section and compare.
```

```text wrong
tutorial("PULSE")
watch("step.pitch", "Set the pitch", {steps: {track: 1, count: 2}})
```

```result
Line 2: Use count with step.gate and choose 1 to 16 notes.
```

```text wrong
tutorial("PULSE")
watch("song.bpm", "Play it", {hits: [1, 5]})
```

```result
Line 2: Use hits with drum.hit and args containing only a pad from 0 to 7.
```

```text wrong
tutorial("PULSE")
watch("track.select", "Choose a track", {args: {t: -1}})
```

```result
Line 2: Choose a track index starting at 0.
```

```text wrong
tutorial("PULSE")
watch("note.add", "Write a note", {part: {k: -1, t: 1}})
```

```result
Line 2: Give part a section k and a track t.
```

```text wrong
tutorial("PULSE")
watch("note.add", "Write a note", {part: {k: 0, t: 1, bar: 2}})
```

```result
Line 2: Use k, t, separate, check and range in part. Set separate to true or false.
```

```text wrong
tutorial("PULSE")
watch("note.add", "Write a note", {part: {k: 0, t: 1, check: "tune"}})
```

```result
Line 2: Use part.check "beats" or "notes" with note.add, without range or args.
```

```text wrong
tutorial("PULSE")
watch("note.add", "Write a note", {part: {k: 0, t: 1, check: "notes"}, try: {notes: []}})
```

```result
Line 2: Give try.notes up to 32 distinct notes with step s, pitch n and length l.
```

```text wrong
tutorial("PULSE")
watch("note.add", "Write a note", {part: {k: 0, t: 1, check: "beats"}, try: {notes: [{s: 4, n: 60, l: 1}]}})
```

```result
Line 2: For beats, put one example at step zero in try.notes.
```

```text wrong
tutorial("PULSE")
watch("note.add", "Write a note", {part: {k: 0, t: 1, range: [8, 4]}})
```

```result
Line 2: For note.add, give range a first and last step from 1 to 256.
```

## Messages of the transition editor

A script that holds one [`section.transition`](ref/cmd-arrange.md#section-transition) with `steps` is checked while it is written in the editor of the full machine. When such a script is run elsewhere, the command itself refuses.

Table: Messages of the transition editor

| Message | Remedy |
| --- | --- |
| `Unknown transition "X".` | Use the name of a transition that exists, or add `steps`. |
| `Name the move in 1 to 15 uppercase letters, spaces or digits. Start with a letter.` | Correct `mode`. |
| `Use 1 to 16 transition steps.` | Shorten the list, or add a step. |
| `Step N. Write {op: "DRY", parts: 1}.` | Write the step as a map. |
| `Step N. Duplicate X.` | Remove one of the two. |
| `Step N. Unknown X. Use op and parts.` | Remove the name. |
| `Step N. Add op.` or `Add parts.` | Add the part that is missing. |
| `Step N. Unknown operation "X".` | Use an operation from the list that Tab shows inside the quotes. |
| `Step N. AUTO needs the whole transition.` | Use `AUTO` or `SPLICER` as the only step. |
| `Step N. Use a whole number from 1 to 16 for parts.` | Correct `parts`. |

## Messages without an example

These depend on something outside the script.

Table: Other messages

| Message | Cause and remedy |
| --- | --- |
| `LIBRARY X, LINE N: MESSAGE` | A library has a mistake at its line N. Correct the library. |
| `LIBRARY X DOES MORE THAN DEF AND USE` | A library has a statement that is not `def` or `use`. Move it into a function. |
| `128 LIBRARIES AT MOST` | Too many libraries, counting those that others load. |
| `MESSAGE (IN F, LINE N)` | The function `f` of a library stopped at its line N. The message in front is that of the function. |
| `CALLS TOO DEEP` | An expression has too many brackets or calls inside one another for the browser. Divide it into several statements. |
| `Open the tutorial in Stellate.` | A tutorial was run by a tool that has no screen. |
| Any other text | A `fail` in the script or in a library, or a [block](spl-blocks.md) with a reader of its own. |

Libraries write their messages in ordinary sentences, such as `Start with A to G, as in C4. Check H2`. The page of each function lists them.

## Related topics

- [How a script runs](spl-evaluation.md)
- [Grammar](spl-grammar.md)
- [Tools](spl-tools.md)
- [Troubleshooting](troubleshooting.md)
