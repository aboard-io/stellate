# The SPL files

The songs, effects, pictures, studios and lessons that come with STELLATE are SPL files in this folder, and so is most of the Studio's own screen. You can read any of them, change it and run it.

The language is in the manual, which opens in the app at `#/docs`:

| Chapter | What it is for |
| --- | --- |
| [A tour of SPL](../docs/spl.md) | The language, from the first line to a library |
| [The cookbook](../docs/spl-cookbook.md) | Short scripts for common work |
| [Statements](../docs/spl-statements.md), [expressions](../docs/spl-expressions.md), [the grammar](../docs/spl-grammar.md) | The rules |
| [Errors](../docs/spl-errors.md) | Every message, its cause and its cure |
| [Effects](../docs/effects.md), [mangles](../docs/spl-mangles.md), [pictures](../docs/spl-pictures.md), [controls and note tools](../docs/panels.md) | The kinds of program that a script can hold |
| [Writing a library](../docs/libraries.md) | A file that other scripts use |

For the files themselves:

| Page | What it is for |
| --- | --- |
| [Adding a file](CONTRIBUTING.md) | Where files go, the lines at the top, the checks, translation |
| [Studios](studios/README.md), [faces](faces/README.md), [tutorials](../tutorials/README.md) | The files that have a layout of their own |

To run a script from the command line:

```bash
node tools/spl.js ui/spl/lessons/fugue.spl
```
