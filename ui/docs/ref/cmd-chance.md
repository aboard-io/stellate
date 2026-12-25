# Commands for rules and chance

<!-- reference -->

A lesson on rules and chance has a small machine that makes music from a rule or a die. These commands work the machine.

They work only while such a lesson is open. The lessons are in [the music of the world](../theory.md). A machine that throws dice has a number, its **seed**: the same number gives the same music.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`chance.do`](#chance-do) | Does one thing that the machine can do: throws, swaps two bells, puts a note in, or shows a card. |
| [`chance.keep`](#chance-keep) | Puts what the rule has made in the song that you came from. |
| [`chance.seed`](#chance-seed) | Gives the machine a new number, or goes back to one. |
| [`chance.set`](#chance-set) | Changes one setting of the machine in the lesson. |

## chance.do

```text
chance.do name=TEXT [at=WHOLE] [to=WHOLE]
```

Does one thing that the machine can do: throws, swaps two bells, puts a note in, or shows a card.

Table: Arguments of chance.do

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The name of the move. |
| `at` | whole number | No |  |  | Where: a place, a bar or a player, counted from 0. |
| `to` | whole number | No |  |  | Which note or choice goes there. |

Needs: an open lesson on rules and chance.

This command has no example here. It works only inside a lesson on rules and chance, which needs the screen.

See also: [Music of the world](../theory.md).

## chance.keep

```text
chance.keep
```

Puts what the rule has made in the song that you came from.

Needs: an open lesson on rules and chance.

This command has no example here. It works only inside a lesson on rules and chance, which needs the screen.

See also: [Music of the world](../theory.md).

## chance.seed

```text
chance.seed [value=WHOLE]
```

Gives the machine a new number, or goes back to one. The same number gives the same music.

Table: Arguments of chance.seed

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | No |  |  | The number. Without it, the next one is thrown. |

Needs: an open lesson on rules and chance.

This command has no example here. It works only inside a lesson on rules and chance, which needs the screen.

See also: [Music of the world](../theory.md).

## chance.set

```text
chance.set name=TEXT value=NUMBER
```

Changes one setting of the machine in the lesson.

Table: Arguments of chance.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The name of the setting, for example `"shift"` or `"pull"`. |
| `value` | number | Yes |  |  | Its new value. |

Needs: an open lesson on rules and chance.

This command has no example here. It works only inside a lesson on rules and chance, which needs the screen.

See also: [Music of the world](../theory.md).

## Related topics

- [Music of the world](../theory.md)
