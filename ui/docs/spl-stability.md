# Stability and versions

<!-- language -->

Stability is the degree to which a script gives the same result after the program is updated. SPL can change with any update, and a script does not state which version of the language it was written for. This page says which parts are watched by tests, and how to check your own scripts.

## What can change

Any part of the language can change: words, functions, libraries, commands, sounds and limits. A script that no longer agrees with the program stops with an [error message](spl-errors.md) at the line concerned. It is not translated.

A song does not depend on the scripts that made it. It holds notes, sounds and settings, and the built form of each effect and mangle block. Save the [song](files.md) as well as the script when the result matters.

## What is checked by tests

A test is a program that compares what STELLATE does with what is expected. These tests notice a change to the language.

Table: Tests of the language

| Test | What it notices |
| --- | --- |
| `tests/spl.test.mjs` | A change to the rules, the functions or the errors of the language, or a library that is not correct |
| `tests/spl-stdlib.test.mjs` | Another result from the libraries `theory`, `rhythm`, `notes` and `lists` |
| `npm run spl:check` | A script of the collection that cannot be read, or a list that is out of date |
| `tests/manual.test.mjs` | An example in this manual that does not run, an error message that differs from the one shown, or a command or function without an entry |

A change that is made on purpose is made in the tests and in this manual as well. The manual therefore describes the program that it comes with.

## Versions of a block

An [effect](effects.md) or [mangle](spl-mangles.md) block cannot state a version. The program that a block builds is stored in the song, so a later change to the script does not alter it.

The machine of a song has three versions: B, C and D. The song states which of them it uses, in `song.machine.dsp`. A new song uses D, and a song without the field uses B.

Table: The versions of the machine

| Version | What it changes |
| --- | --- |
| B | None: this is the sound of a song without the field. |
| C | `SHIMMER` and `ENSEMBLE` are wider and softer. |
| D | As C, and saws and pulses are clean up to the highest notes. |

The command [`machine.dsp`](ref/cmd-view.md#machine-dsp) changes between D and B. A script that needs version D tests the value first.

```spl alone
if (song.machine.dsp ?? "B") != "D"
  machine.dsp
end
say song.machine.dsp
```

```result
D
```

In the source of the program, the line `# @revision C` marks the script that is version C of the insert named by `# @insert`. `C` is the only value.

## Checking scripts after an update

To check a script:

1. Run the [verifier](spl-tools.md#the-verifier) on the file.
   It lists unknown commands and names without running the script.
2. Run the script with [`tools/spl.js`](spl-tools.md#running-a-script-from-a-terminal), or in a cell of [a document](documents.md).
   The first error stops it. Correct that line and run the script again.
3. Look at the song.
   A value that a command does not know [can be ignored](spl-commands.md#values-and-ranges) without an error.

## Tests in a script

A script can state what must be true, and stop when it is not. `fail` then gives the reason in the words of the writer.

```spl alone
song.init
song.scale value="DORIAN"
if song.scale != "DORIAN"
  fail "The scale DORIAN is not known"
end
track.select t=1
phrase.put t=1 text="d3 f3 a3 c4"
let count = len(song.tracks[1].patterns[0].notes)
if count != 4
  fail "Expected 4 notes and found " + count
end
say "checked"
```

```result
checked
```

- Call [`seed`](spl-evaluation.md#random-numbers) when a script uses chance, so that two runs can be compared.
- Do not call library functions whose names begin with an underscore. They are parts of the library, and are not described.
- Name every library that the script calls, even if [another library loads it](spl-modules.md#libraries-that-use-libraries).

## Related topics

- [Tools](spl-tools.md)
- [Error messages](spl-errors.md)
- [Modules](spl-modules.md)
