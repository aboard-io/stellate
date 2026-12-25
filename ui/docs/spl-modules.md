# Modules

<!-- language -->

A module of SPL is a library: a file of functions that a script loads with `use`. The program comes with libraries for pitch, scales, rhythm, lists, songs, controls and more. The [library reference](ref/lib-theory.md) describes the functions of each.

## Use

```text
use "NAME"
```

`use` loads a library and makes all its functions available to the script. It can stand on any line at the top level. The libraries are loaded [before the first statement runs](spl-evaluation.md#the-stages-of-a-run), so the usual place is at the top of the file.

```spl alone
use "euclid"
say picture(16, 5, 0)
```

```result
X...X..X..X..X..
```

The name is a string of small letters, digits and hyphens, up to 64 characters. A slash goes into a folder, as in `modular/east`. It is not a file name: there is no ending.

```text wrong
use "euclid.spl"
```

```result
Line 1: USE "A-LIBRARY" (NO .. OR LEADING /)
```

```text wrong
use "rythm"
```

```result
Line 1: NO LIBRARY RYTHM
```

A `use` inside a block or a function is an error.

```text wrong
def f()
  use "euclid"
end
```

```result
Line 2: USE GOES AT THE TOP
```

There is no form that loads one function, and no form that gives a library another name. The functions are called by their names alone, without the name of the library.

A library is loaded once, however many times it is named.

## What a library may hold

A library holds `def` and `use` lines, comments and nothing else. Loading it therefore changes nothing in the song and runs no work.

A library cannot have a variable of its own. For a table of values, make a function that returns it.

```spl alone
def minor_steps()
  return [0, 2, 3, 5, 7, 8, 10]
end
say minor_steps()[2]
```

```result
3
```

A statement of any other kind makes the library impossible to load: `LIBRARY X DOES MORE THAN DEF AND USE`. A mistake in the text of a library is reported as `LIBRARY X, LINE N:` and the message.

A function whose name begins with an underscore is meant for its own library. The language does not prevent a call to it. Such a function may change or disappear, so do not use one in a script.

## Libraries that use libraries

A library can have `use` lines. The libraries that it names are loaded first, and their functions are available to the script as well. A script that names a library can therefore call functions of a second one without naming it.

Do not rely on this. Name each library that the script itself calls. A library may stop using another one in a later version.

A run can load 128 libraries, counting those that others load.

## When two functions have one name

All functions of a run are in one table. When two have the same name, one is used everywhere, inside the libraries too.

Table: Which function is used

| Case | The function used |
| --- | --- |
| The script and a library | The one in the script |
| Two libraries | The one that was loaded last |
| A script and a built-in function | An error: a built-in name cannot be used again |
| Two in one file | An error: `F IS MADE TWICE` |

```spl alone
use "euclid"
def picture(steps, hits, turn)
  return "my own picture"
end
say picture(8, 3, 0)
```

```result
my own picture
```

> **Warning:** When a script makes a function with the name of a library's function, the library uses the new one also. If the new one behaves in another way, other functions of the library can fail. Give the function another name.

The [index of SPL](ref/index-spl.md) lists the functions of every library, so that a new name can be checked.

## Effects as functions

`use "fx-NAME"` loads the script of an effect that comes with the program, and makes one function, `fx_NAME`. Calling it adds the effect to the song's own programs. The [effects reference](effects.md) describes those scripts.

```spl alone
use "fx-echo"
fx_echo()
say song.micro[0].name
```

```result
SPL ECHO
```

## Where libraries are kept

Table: Places of libraries

| Library | Place |
| --- | --- |
| Those that come with the program | `ui/spl/libraries/NAME.spl` in the source, and under **SOURCE** in the Library |
| Factory effects | `ui/spl/effects/`, by the name `fx-NAME` |

A script cannot load a library from another file, from an address on the web or from another script. To share functions between your own scripts, copy them, or add a file to the source of the program. [Writing a library](libraries.md) gives the steps.

The folder `modular` below `ui/spl/libraries/` holds the libraries of the racks, such as [`east`](ref/lib-east.md) and [`racks`](ref/lib-racks.md). A script names them without the folder: `use "east"`.

## The libraries for scripts

Table: Libraries by subject

| Subject | Libraries |
| --- | --- |
| Pitch, scales and chords | [`pitch`](ref/lib-pitch.md), [`theory`](ref/lib-theory.md), [`intervals`](ref/lib-intervals.md), [`music`](ref/lib-music.md) |
| Rhythm | [`euclid`](ref/lib-euclid.md), [`rhythm`](ref/lib-rhythm.md) |
| Notes and lists | [`notes`](ref/lib-notes.md), [`lists`](ref/lib-lists.md) |
| Songs | [`songs`](ref/lib-songs.md) |
| Controls in a document | [`widgets`](ref/lib-widgets.md) |
| Panels and studios | [`panels`](ref/lib-panels.md), [`studio`](ref/lib-studio.md), [`controls`](ref/lib-controls.md) |
| Pictures | [`neon`](ref/lib-neon.md), [`palettes`](ref/lib-palettes.md) |

## Errors of modules

Table: Messages about libraries

| Message | Cause |
| --- | --- |
| `USE "A-LIBRARY"` | What follows `use` is not a string, or not a name of the allowed form. |
| `USE GOES AT THE TOP` | `use` stands inside a block. |
| `NO LIBRARY X` | There is no library of that name. |
| `LIBRARY X, LINE N: MESSAGE` | The library has a mistake at line N. |
| `LIBRARY X DOES MORE THAN DEF AND USE` | The library has another kind of statement at its top level. |
| `128 LIBRARIES AT MOST` | Too many libraries, counting those that others load. |
| `MESSAGE (IN F, LINE N)` | The function `f` of a library stopped at its line N. |

## Related topics

- [Writing a library](libraries.md)
- [Functions](spl-functions.md)
- [Built-in functions](ref/functions.md)
- [Stability](spl-stability.md)
