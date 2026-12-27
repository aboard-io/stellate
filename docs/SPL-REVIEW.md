# SPL as it is used

What the language is made of, counted over every script in `ui/spl` before any of it was changed. `node tools/spl-survey.mjs` counts it
again, and `node tools/spl-made.mjs` shows whether each script still makes what it made.

1,898 scripts, 191,763 lines, 1,722 functions, 324 tests. 1,741 of them run alone: 1,713 come to their end, and 28 want something that
their page gives them (a clip that is chosen, a panel's notes, a genre).

## What is used

- **Most of it is data.** 540 genres, 335 pieces of theory and the scores are one map each. `let` begins 8,053 lines, `def` 1,742, `if` 1,516,
  `for` 847, `while` 56, `repeat` 15.
- **338 of 2,158 commands.** `track.select` 348, `theory.use` 340, `note.add` 310, `pattern.len` 292, `patch.value` 269, `preset.load` 198.
- **1,699 of the arguments are `value=`**, and next come `t=` with 684 and `id=` with 516.
- **Most libraries are a lesson's or a rack's own words.** Of 1,399 names, 175 are called by no script. Nearly all of those are the
  tables of drums and themes that are found by a name that is put together.
- **SPL v2 was added and never moved into.** There are 105 `=>`, 36 types, 11 pipes, 4 `export`, 1 `a..b`, and no `f"..."`, `..=`, `...` or
  `let [a, b]`. `all`, `any`, `atan2`, `find`, `float32`, `log2`, `sign`, `sqrt` and `tan` are used by no script outside an effect.

## Two ways to say one thing

| Thing | Ways, and how often |
| --- | --- |
| Count | `range(8)` 218, `repeat 8 as i` 15, `0..8` 1, `0..=7` none |
| Text with a value in it | `"a" + x` 1,670, `str(x)` 508 (most of them beside a `+` that does the same), `format` 15, `f"{x}"` none |
| Call a function that is a value | `f(x)`, `call(f, x)` 3 |
| Say which track | `t=` in 300 commands, `track=`, `toT=`, `to=`, and `track.select` first |
| A word for removing | `remove` 44 commands, `del` 16, `delete` 10. For a second one: `dup` 11, `copy` 20 |
| An amount | `amount` 10 commands, `amt` 8. A strength: `vel`, `v`. A length: `len`, `length`, `l` |

**One letter means many things.** `k` is an operator, a clip, an LFO, a section, a cue, a sub, a loop, a send, an effect or a knob, and in
all it has 30 meanings in 358 commands. `i`, `p`, `n`, `j`, `g`, `v` and `d` are the same. Nobody can guess `chord.q p=0 i=2 value="MIN"`.

**One name is in two libraries 102 times** (`hearing`, `making`, `choosing`, `play`, `turn`, `part`). The one that was read last wins, and
nothing says so.

## Ten lines for one

- A list by its number: a loop over `song.tracks` to find `BASS`, since no command takes a name.
- `note.add notes=[{s: 0, n: 60, l: 4, v: 96}, ...]` where a line of notes would do. 310 times. The scores have short rows, `[0, "C4", 4]`.
- `song.micro[len(song.micro) - 1]` for the last one, 91 times in the racks. `[-1]` works and nobody knew.

## Errors that say nothing

| Written | Said | What the graph knew |
| --- | --- | --- |
| `track.level t=9 value=60` | `track.level REFUSED` | Four tracks, 0 to 3 |
| `track.level t="BASS" value=60` | `T IS "BASS", NOT INT` | Which one is BASS |
| `song.scale value="MINER"` | `song.scale REFUSED` | Every scale, `MINOR` among them |
| `preset.load for="patch" name="Acid bas"` | `preset.load REFUSED` | Every preset |
| `track.mode v="MONO"` | `V IS "MONO", NOT INT` | The word for each mode |
| `song.bpm value=5000` | nothing: another tempo is set | 1 to 1000 |
| `pitch("H4")` | line 33, which is in the library | The line that called it |
| `max()` | `-Infinity` | |

They are also in two voices, `WANTED ]` and `Add ] to close [`.

## What the graph knows and SPL does not use

`of` (what a number counts), `min`, `max`, `choices`, `unit`, `def`, `example`, `why` and `needs`. SPL uses only the names and types.
