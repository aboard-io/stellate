# Lexical structure

<!-- language -->

The lexical structure of SPL is the set of rules by which the characters of a script become words: names, numbers, text and signs. The other chapters of this reference start from those words. A script is read whole before any of it runs, so a mistake described here stops a script before it changes the song.

## Characters and lines

A script is plain text. Outside strings and comments, SPL uses the letters `A` to `Z` and `a` to `z`, the digits, the underscore, white space and the signs in [Operators and signs](#operators-and-signs). A string or a comment can hold any Unicode character.

A statement ends where its line ends. There is no sign that ends a statement, and one line cannot hold two statements.

```text wrong
let a = 1; let b = 2
```

```result
Line 1: WHAT IS ;?
```

White space is a space, a tab or a carriage return. It separates words and has no other meaning. A line can be indented by any amount, and an empty line has no effect.

```spl alone
let a=1
      let   b   =   2
say a+b
```

```result
3
```

## Continuing a statement on the next line

A statement goes on to the next line only while a round, square or curly bracket is open. Inside brackets, line breaks count as spaces, and comments may stand at the end of any line.

```spl alone
let kit = [
  "kick",   # pad 1
  "snare",  # pad 2
]
let total = (1 +
  2 +
  3)
say kit
say total
```

```result
["kick", "snare"]
6
```

An operator at the end of a line does not continue the statement.

```text wrong
let total = 1 +
  2
```

```result
Line 1: AN EXPRESSION ENDS TOO SOON
```

A long command is continued by a bracket in one of its values.

```spl alone
track.select t=2
note.add notes=[
  {s: 0, n: 60, l: 4},
  {s: 4, n: 64, l: 4},
  {s: 8, n: 67, l: 8},
]
say len(song.tracks[2].patterns[0].notes)
```

```result
3
```

## Comments

A comment begins with `#` and ends at the end of its line. A `#` inside a string is part of the string. There is no comment that covers several lines: put `#` at the start of each.

```spl alone
# this line is a comment
say "C#4"  # and so is this part
```

```result
C#4
```

Two uses of comments are read by the program, though they do not change what a script does.

- A comment on the lines directly over a `def`, with no empty line between, is the description of that function. The Studio shows it in its inspector.
- Comments at the top of a file in the form `# @title WORDS` are the file's details. [Details at the top of a file](spl-blocks.md#details-at-the-top-of-a-file) lists them.

## Names

A name begins with a letter or an underscore. Letters, digits and underscores follow, in any number.

```text
name    = ( letter | "_" ) { letter | digit | "_" }
letter  = "A" ... "Z" | "a" ... "z"
digit   = "0" ... "9"
```

Capital and small letters are different: `Total` and `total` are two names. An accented letter cannot stand in a name.

```text wrong
let café = 1
```

```result
Line 1: WHAT IS é?
```

A dotted name is several names joined by dots with no space, as in `song.bpm`. At the start of a statement it names a [command](spl-commands.md). In an expression it reads [a part of a map](spl-expressions.md#reading-a-part).

## Reserved words

These words belong to the language and cannot be used as names.

```text
and     as      break   continue  def     elif    else    end
fail    false   for     here      if      in      let     none
not     or      repeat  return    say     song    true    use
while
```

Reserved words are written in small letters. `Let` and `LET` are ordinary names.

```text wrong
let end = 16
```

```result
Line 1: END IS A RESERVED WORD: PICK ANOTHER NAME
```

A reserved word can be the name of a part of a map, both in the map and after a dot.

```spl alone
let m = {end: 16, in: 2}
say m.end + m.in
```

```result
18
```

The names of the [built-in functions](ref/functions.md) are not reserved words. A variable made with `let` can have such a name, and the function still works. A function, one of its parameters or a `for` variable cannot.

```spl alone
let max = 3
say max(max, 10)
```

```result
10
```

`effect` and `mangle` begin a [block](spl-blocks.md) only when another name or a string follows them on the line. Elsewhere they are ordinary names.

## Number literals

A number is written in decimal, with an optional fraction and an optional exponent.

```text
number   = ( digits [ "." { digit } ] | "." digits ) [ exponent ]
exponent = ( "e" | "E" ) [ "+" | "-" ] digits
digits   = digit { digit }
```

Table: Forms of a number

| Written | Value | Remark |
| --- | --- | --- |
| `16` | 16 | |
| `2.5` | 2.5 | |
| `.5` | 0.5 | The digit before the point can be left out. |
| `1.` | 1 | The digits after the point can be left out. |
| `1e3` | 1000 | `e3` multiplies by 10 to the power 3. |
| `25e-2` | 0.25 | |
| `007` | 7 | A zero in front has no meaning. |

A sign is not part of the number. `-3` is the operator [minus](spl-expressions.md#arithmetic) before the number 3, and the result is the same. There is no form for hexadecimal, no binary form, and no separator between groups of digits.

```text wrong
say 0x10
```

```result
Line 1: MORE THAN WANTED: x10
```

A letter directly after a number is an error of the same kind. The part of the text that could not be read is named in the message.

```text wrong
let note = 4c
```

```result
Line 1: MORE THAN WANTED: c
```

## String literals

A string is text between two double quotes on one line. The backslash gives the character after it another meaning.

Table: Escapes in a string

| Written | Character |
| --- | --- |
| `\n` | A line break |
| `\t` | A tab |
| `\"` | A double quote |
| `\\` | A backslash |
| `\` and any other character | That character |

```spl alone
say "a \"quoted\" word"
say "C:\\songs"
say "line one\nline two"
```

```result
a "quoted" word
C:\songs
line one
line two
```

A string cannot be continued on the next line. Join two strings with `+`, or put `\n` where a line break is wanted.

```text wrong
let words = "one
two"
```

```result
Line 1: Add " at the end of the text.
```

Single quotes and curly quotes do not make a string. Text that was copied from a word processor often has curly quotes.

```text wrong
say 'hello'
```

```result
Line 1: WHAT IS '?
```

## Text that stands for music

SPL has no literal for a note, a chord or a duration. They are written as strings, and the function or command that receives the string reads it.

```spl alone
use "pitch"
say pitch("C4")
say pitch("F#3")
track.select t=2
phrase.put t=2 text="c4 e4 g4"
```

```result
60
54
```

`c4` without quotes is a name, and it has no value until a script gives it one. Every form of musical text is described in [Notation in strings](spl-notation.md).

```text wrong
say c4
```

```result
Line 1: NO NAME C4
```

## Operators and signs

The signs of the language are these.

```text
+    -    *    /    %    =    ==   !=   <    <=   >    >=
?    :    ??   ?.   (    )    [    ]    {    }    ,    .
```

Table: What each sign is for

| Sign | Use | Described in |
| --- | --- | --- |
| `+` `-` `*` `/` `%` | Arithmetic. `+` also joins text and lists. | [Arithmetic](spl-expressions.md#arithmetic) |
| `==` `!=` `<` `<=` `>` `>=` | Comparison | [Comparison](spl-expressions.md#comparison) |
| `=` | A value for a name, a part or an argument | [Assignment](spl-statements.md#assignment) |
| `?` with `:` | A choice between two values | [The conditional](spl-expressions.md#the-conditional) |
| `??` | A value to use in place of `none` | [A value in place of none](spl-expressions.md#a-value-in-place-of-none) |
| `.` `?.` `[ ]` | A part of a list, a map or a string | [Reading a part](spl-expressions.md#reading-a-part) |
| `( )` | Order of work, or the values given to a function | [Calls](spl-expressions.md#calls) |
| `[ ]` `{ }` | A list, a map | [Lists](spl-types.md#lists), [Maps](spl-types.md#maps) |
| `,` | Between items | |

A sign of two characters is written with no space inside it. The longest sign that fits is taken, so `?.` is one sign. In a conditional, put a space between `?` and a number that begins with a point.

A sign that is not in the table is an error. The sign is named in the message.

```text wrong
let a = 2 ^ 3
```

```result
Line 1: WHAT IS ^?
```

## Where a comma may stand

A comma stands between the items of a list, the entries of a map, the values of a call and the parameters of a function. One more comma after the last item is allowed in a list, in a map and in the parameters of a `def`. It is not allowed in a call.

```spl alone
say [1, 2, 3,]
say {a: 1, b: 2,}
```

```result
[1, 2, 3]
{a: 1, b: 2}
```

```text wrong
say max(1, 2,)
```

```result
Line 1: WHAT IS )?
```

## Errors in reading words

Table: Messages that come from this chapter's rules

| Message | Cause |
| --- | --- |
| `WHAT IS X?` | `X` is not a sign of the language, or a statement begins with something that cannot begin one. |
| `Add " at the end of the text.` | A string has no closing quote on its line. |
| `Add ) to close (` | A bracket is still open where the script ends. The same message names `[` and `{`. |
| `Remove the extra )` | A closing bracket has no partner. |
| `MORE THAN WANTED: X` | A statement was complete, and `X` stood after it. |

[Error messages](spl-errors.md) has every message, with a script that causes it.

## Related topics

- [Types and values](spl-types.md)
- [Grammar](spl-grammar.md)
- [Notation in strings](spl-notation.md)
- [Script style](spl-style.md)
