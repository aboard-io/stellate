# The games library

<!-- reference -->

Hands a [game block](../spl-games.md) to the room that plays it, which is Stoats.

```text
use "games"
```

Table: Functions of games

| Function | What it does |
| --- | --- |
| [`game_build`](#game-build) | Gives Stoats the levels of a game. |

## game_build

```text
game_build(text)
```

Gives Stoats the levels of a game. A `game` block calls it.

Table: Parameters of game_build

| Parameter | Type | Description |
| --- | --- | --- |
| `text` | string | The game, from its first line to its `end`. |

This function has no example here. A game block does it. See [The game block](../spl-games.md).

## Related topics

- [The game block](../spl-games.md)
