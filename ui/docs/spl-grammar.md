# Grammar

<!-- language -->

The grammar states which texts are scripts of SPL. It is written in EBNF, a notation in which each rule names a part and gives its form. A text that follows it can still fail when it runs, because a name has no value or a command refuses.

## Notation

Table: Signs of the notation

| Sign | Meaning |
| --- | --- |
| `a = b` | The part `a` has the form `b` |
| `"let"` | These characters |
| `a b` | `a`, and after it `b` |
| A vertical line | One or the other |
| `[ a ]` | `a` or nothing |
| `{ a }` | `a` any number of times, also none |
| `( a )` | A group |
| `newline` | The end of a line that is not inside brackets |

## Words

[Lexical structure](spl-lexical.md) describes these rules in full. White space and comments can stand between any two words.

```text
name     = ( letter | "_" ) { letter | digit | "_" }
dotted   = name { "." name }
number   = ( digit { digit } [ "." { digit } ]
           | "." digit { digit } )
           [ ( "e" | "E" ) [ "+" | "-" ] digit { digit } ]
string   = '"' { character | "\" character } '"'
comment  = "#" { character }
letter   = "A" ... "Z" | "a" ... "z"
digit    = "0" ... "9"
```

A `name` that is made by `let`, `def`, `for`, `repeat` or as a parameter cannot be a [reserved word](spl-lexical.md#reserved-words). One made by `def` or `for`, or a parameter, cannot be the name of a built-in function either.

## Scripts and statements

```text
script     = { top newline }
top        = use | def | statement
body       = { ( def | statement ) newline }

use        = "use" string
def        = "def" name "(" [ param { "," param } [ "," ] ] ")" newline
             body "end"
param      = name [ "=" expr ]

statement  = let | assign | if | repeat | for | while
           | "break" | "continue"
           | "return" [ expr ]
           | "say" expr | "fail" expr
           | call | command | block

let        = "let" name "=" expr
assign     = place "=" expr
place      = name { "." name | "[" expr "]" }

if         = "if" expr newline body
             { "elif" expr newline body }
             [ "else" newline body ]
             "end"
repeat     = "repeat" expr [ "as" name ] newline body "end"
for        = "for" name "in" expr [ "as" name ] newline body "end"
while      = "while" expr newline body "end"

command    = name "." name { "." name } { argument }
argument   = name "=" expr

block      = ( "effect" | "mangle" ) ( name | string ) [ "makes" ] newline
             { line newline } "end"
```

An empty line can stand anywhere. These rules add to the grammar.

- `break` and `continue` stand inside a loop of the same function.
- `return` stands inside a `def`.
- The first name of a `place` is not `song` or `here`.
- `makes` can follow the name of a `mangle` only.
- The string of `use` has 1 to 32 small letters, digits and hyphens.
- Two functions of a script have different names, and so have the parameters of one function.
- The lines inside a block follow the [grammar of that block](spl-blocks.md#what-may-stand-in-a-block).

## Expressions in the grammar

```text
expr       = none_or [ "?" expr ":" expr ]
none_or    = or { "??" or }
or         = and { "or" and }
and        = not { "and" not }
not        = "not" not | equal
equal      = order { ( "==" | "!=" ) order }
order      = sum { ( "<" | "<=" | ">" | ">=" ) sum }
sum        = product { ( "+" | "-" ) product }
product    = sign { ( "*" | "/" | "%" ) sign }
sign       = "-" sign | "not" not | value

value      = number | string | part
part       = first { "[" expr "]" | "." name
                   | "?." ( name | "[" expr "]" ) }
first      = "true" | "false" | "none" | "song" | "here"
           | name | call | list | map | "(" expr ")"

call       = name "(" [ expr { "," expr } [ "," ] ] ")"
list       = "[" [ expr { "," expr } [ "," ] ] "]"
map        = "{" [ entry { "," entry } [ "," ] ] "}"
entry      = ( name | string ) ":" expr
```

- The name of an `entry` can be a reserved word.
- A `call` of `call` has at least one value. One of `map`, `filter`, `find`, `any` or `all` has exactly two.
- `__proto__`, `prototype` and `constructor` cannot be names of an `entry`, of an `argument` or after a dot.

[Precedence](spl-expressions.md#precedence) shows the levels as a table.

## Newlines inside brackets

A `newline` inside `( )`, `[ ]` or `{ }` counts as a space. It does not end the statement.

```spl alone
let chords = [
  {root: "C4", kind: "MIN"},
  {root: "Ab3", kind: "MAJ"},
]
say len(chords)
```

```result
2
```

## A script and its parts

The script below has one example of most rules. Every line is named after its rule in a comment.

```spl alone
use "pitch"                       # use
def octave(name, up)              # def
  return pitch(name) + up * 12    # return
end
let tones = []                    # let
for n in ["C3", "G3"] as i        # for
  if i == 0                       # if
    push(tones, octave(n, 1))     # call
  else
    push(tones, octave(n, 0))
  end
end
tones[0] = tones[0] + 12          # assign
track.select track=2                  # command
say tones                         # say
```

```result
[72, 55]
```

## How the grammar was checked

The rules on this page were written as a program and compared with the reader of the language. Both were given every script that comes with STELLATE, and thousands of copies with a random mistake. They agreed on each text, whether it is a script or not. Scripts with blocks were left out, since blocks have readers of their own.

## Related topics

- [Lexical structure](spl-lexical.md)
- [Statements](spl-statements.md)
- [Expressions](spl-expressions.md)
- [Error messages](spl-errors.md)
