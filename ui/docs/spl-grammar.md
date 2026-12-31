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
number   = ( digit { digit } [ "." { digit } ]
           | "." digit { digit } )
           [ ( "e" | "E" ) [ "+" | "-" ] digit { digit } ]
string   = '"' { character | "\" character } '"'
fstring  = 'f"' { character | "\" character
           | "{{" | "}}" | "{" expr "}" } '"'
comment  = "#" { character }
letter   = "A" ... "Z" | "a" ... "z"
digit    = "0" ... "9"
```

A `name` that a script makes cannot be a [reserved word](spl-lexical.md#reserved-words). One made by `def` or `for`, or a parameter, cannot be the name of a built-in function either.

## Scripts and statements

```text
script     = { top newline }
top        = use | def | test | block | statement
body       = { ( def | statement ) newline }

use        = "use" string [ "as" name ]
def        = [ "export" ] "def" name "(" [ params ] ")"
             [ "->" type ] newline body "end"
params     = param { "," param } [ "," ]
param      = name [ ":" type ] [ "=" expr ]
type       = "num" | "str" | "bool" | "list" | "map"
           | "fn" | "none" | "any"

statement  = let | assign | if | repeat | for | while
           | "break" | "continue"
           | "return" [ expr ]
           | "say" expr | "fail" expr
           | call | command

let        = "let" ( name | names | fields ) "=" expr
names      = "[" name { "," name } [ "," "..." name ] "]"
fields     = "{" field { "," field } "}"
field      = name [ ":" name ]
assign     = place "=" expr
place      = name { "." name | "[" expr "]" }

if         = "if" expr newline body
             { "elif" expr newline body }
             [ "else" newline body ]
             "end"
repeat     = "repeat" expr newline body "end"
for        = "for" name "in" expr [ "as" name ] newline
             body "end"
while      = "while" expr newline body "end"

command    = name "." name { "." name } { argument }
argument   = name "=" expr

test       = "test" string [ "for" name "in" expr ] newline
             { ( expect | statement ) newline } "end"
expect     = "expect" expr
             [ "is" [ "not" ] expr | "has" expr
             | "between" expr "and" expr ]

block      = ( "effect" | "mangle" | "game" ) ( name | string )
             newline { line newline } "end"
```

An empty line can stand anywhere. These rules add to the grammar.

- `break` and `continue` stand inside a loop of the same function.
- `return` stands inside a `def`.
- `export` and `use` stand at the top.
- The first name of a `place` is not `song` or `here`.
- Two functions of a script have different names, and so have the parameters of one function.
- A parameter after one with a value has a value too.
- [Tests](spl-tests.md) has every form of `expect`.
- The lines inside a block follow the [grammar of that block](spl-blocks.md#what-may-stand-in-a-block).

## Expressions in the grammar

```text
expr       = pipe [ "?" expr ":" expr ]
pipe       = none_or { "|" ( name | call ) }
none_or    = or { "??" or }
or         = and { "or" and }
and        = not { "and" not }
not        = "not" not | equal
equal      = order { ( "==" | "!=" ) order }
order      = range { ( "<" | "<=" | ">" | ">=" ) range }
range      = sum [ ".." sum [ "by" sum ] ]
sum        = product { ( "+" | "-" ) product }
product    = sign { ( "*" | "/" | "%" ) sign }
sign       = "-" sign | value

value      = number | string | fstring | function
           | "true" | "false" | "none" | part
part       = first { "[" expr "]" | "." name
                   | "?." ( name | "[" expr "]" ) }
first      = "song" | "here" | name | call | list | map
           | "(" expr ")"

function   = ( name | "(" [ params ] ")" ) "=>" expr
call       = name "(" [ given ] ")"
given      = expr { "," expr } { "," argument } [ "," ]
           | argument { "," argument } [ "," ]
list       = "[" [ item { "," item } [ "," ] ] "]"
           | "[" expr "for" name "in" expr [ "as" name ]
             [ "if" expr ] "]"
item       = [ "..." ] expr
map        = "{" [ entry { "," entry } [ "," ] ] "}"
entry      = ( name | string ) ":" expr | "..." expr
```

- The name of an `entry` can be a reserved word.
- A built-in function takes its values without names.
- After `..`, a number that begins with a point has a space before it.
- `map`, `filter`, `find`, `any` and `all` take a list and a function. In a `pipe` they take the function alone.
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
track.select track=2              # command
say tones                         # say
```

```result
[72, 55]
```

## How the grammar is checked

A test makes thousands of scripts from the rules on this page, and SPL has to read each one. It then lays them out, checks them and runs them, and none may stop with anything but an SPL error.

## Related topics

- [Lexical structure](spl-lexical.md)
- [Statements](spl-statements.md)
- [Expressions](spl-expressions.md)
- [Error messages](spl-errors.md)
