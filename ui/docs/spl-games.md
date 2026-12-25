# The game block

<!-- language -->

A game block says who walks, what they meet, and what comes of it. It draws nothing and keeps no time. The room that plays the game does both. [Stoats](#lab:stoats) plays games about drum patterns, and a block of your own gives it more levels.

This cell adds a level called A WALK. Run it, open [Stoats](#lab:stoats), and look at the end of the list of levels.

```spl
use "songs"
song.init
game "MINE"
  about "A walk with one stone in it."
  actor maud plays KICK
  actor tick plays HAT
  tile soft "o"
  tile hit "x"
  tile burrow "|"
  when anyone meets soft strike
  when anyone meets hit strike
  when anyone meets burrow go home

  level walk "A WALK"
    set tempo 100
    set sky "dusk"
    maud "x...x...x...x..."
    tick "x.o|"
    start tick "x..|"
end
say len(song.labs.stoats.own) > 0
```

## The form of a game

Table: The lines of a game

| Line | What it says |
| --- | --- |
| `about "TEXT"` | What the game is. |
| `actor NAME plays DRUM` | Somebody who walks, and what they sound. |
| `tile NAME "x"` | A thing on a path, and the sign that writes it. Pairs of a word and a value can follow, such as `strength 96`. |
| `when WHO meets TILE strike` | What happens when a walker gets to a thing. `WHO` is the name of an actor, or `anyone`. |
| `when WHO meets TILE go home` | The walker goes back to the start of the path. |
| `level NAME "TITLE"` | A place to play. The lines after it belong to it, up to the next `level`. |
| `set NAME VALUE` | A setting of the level. |
| `NAME "x...x..."` | The path of an actor in the level. |
| `start NAME "x......."` | What is on that path when a person arrives. Without it, the path as it is. |

A rule for one actor comes before a rule for `anyone`. A thing with no rule does nothing.

## Paths

A path is a row of paces, from left to right. A full stop is a pace with nothing on it. Every other pace has the sign of a tile.

Table: What can follow a sign

| Written | What it is |
| --- | --- |
| `x3` | Three in one pace. 2 to 8 can be used. |
| `x?` | There half of the time. |
| `x?25` | There 25 times in 100. |
| `x2?25` | Two in one pace, 25 times in 100. |

Everybody starts together and takes one pace at a time. A path that ends goes round again, so paths of different lengths move against each other. A path has at most 256 paces, a game at most 64 levels, 16 actors and 16 tiles.

## What Stoats reads

Stoats has its own actors and tiles. A game for it uses those names and signs, and it can leave out the ones that it does not need.

Table: The actors of Stoats

| Actor | Drum |
| --- | --- |
| `maud` | `KICK` |
| `orrin` | `SNARE` |
| `alder` | `CLAP` |
| `tick` | `HAT` |
| `fenn` | `OPEN` |
| `nettie` | `RIM` |
| `bram` | `BELL` |
| `otto` | `TOM` |

The tiles are `soft "o"`, `hit "x"`, `loud "X"` and `burrow "|"`.

Table: The settings of a level

| Setting | Value |
| --- | --- |
| `tempo` | Beats a minute. |
| `shuffle` | How late every second sixteenth is, from 0 to 100. |
| `found` | The shuffle when a person arrives. Without it, the same as `shuffle`. |
| `kit` | The name of a drum kit in the library. |
| `sky` | `"spring"`, `"dawn"`, `"noon"`, `"dusk"`, `"rain"`, `"autumn"`, `"storm"`, `"night"`, `"fog"` or `"snow"`. |

Paths without a burrow are 16 paces long. The block calls [`game.make`](ref/cmd-labs.md#game-make), so one Undo takes its levels out of the song. A second block replaces the first.

## Related topics

- [Stoats](studios.md#stoats): the room, and how to play it.
- [Blocks and other programs](spl-blocks.md): what all blocks share.
- [Rhythm](rhythm.md): drum patterns in a script.
