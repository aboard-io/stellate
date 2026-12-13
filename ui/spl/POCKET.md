# SPL pocket guide

Open **Design → Script**. Copy a block and choose **Run**. Both examples print answers without changing your piece.

## Find a key

```spl
use "music"
let home = pitch("C4")
say home
say notename(home + 12)
```

Expect `60` and `c5`. Try another starting key. A semitone is one step on the keyboard, counting black keys too. Twelve semitones make an octave.

## Ask the keyboard a question

```spl
use "music"
def distance(a, b)
  return pitch(b) - pitch(a)
end

let pair = {low: "Bb3", high: "F4"}
say distance(pair.low, pair.high)
```

The answer is `7`, a perfect fifth. Change `Bb3` to `A#3`. Does the distance in semitones change? Does the written interval still span five letter names?

## Read a script

| When you see | Read it as |
| --- | --- |
| `#` outside quotes | A comment to the end of the line |
| `let n = 4`, then `n = n + 1` | Name a value, then change it |
| `[2, 4]`, `xs[0]` | A list and its first item |
| `{low: 48}`, `pair.low` | A map and a named value |
| `if n == 4` … `else` … `end` | Choose a branch. Use `and`, `or`, `not` for conditions |
| `repeat 4 as i` … `end` | Count from 0 to 3 |
| `for x in xs as i` … `end` | Read each item and its position |
| `while n > 0` … `end` | Repeat while the condition holds |
| `use "music"` | Bring in [functions](libraries/music.spl) you can open and read |
| `say song.bpm` | Read the tempo and print it |
| `song.bpm value=124` | Change the tempo through the same command as the screen |

Start a new statement on a new line. Leave a bracket open to continue a list or map. Use double quotes for text. The other simple values are `true`, `false` and `none`.

## Follow a control

In **Commands**, choose a command to see its arguments. Press **Tab** to complete a name in Script. Read the suggested example before running it. A song or study can replace the current piece.

- [A note tool](panels/fold.spl) reads `here.notes` and returns edits for preview. The player decides whether to keep them.
- [A tutorial](tutorials/README.md) watches a command. It waits for the player to act.
- [A note mangle](mangles/drop.spl) compiles to note microcode. The chip runs it as notes pass through.
- [An effect](effects/tremolo.spl) compiles to DSP microcode. Open it in Script and use `open chip` in the console to inspect the instructions.
