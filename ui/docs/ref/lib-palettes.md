# The palettes library

<!-- reference -->

The palettes library holds the eight colour palettes of the video chip. A picture generator chooses one by its name.

```text
use "palettes"
```

The program reads this library itself before it compiles its first picture. A script can use it to name a palette or to copy its colours.

Table: Functions of palettes

| Function | What it does |
| --- | --- |
| [`palettes`](#palettes) | Returns the eight palettes in order. |

## palettes

```text
palettes()
```

Returns the eight palettes in order. Each is a list of a name and four colours, and a palette fills 256 entries by moving through the four colours and back again.

Returns: a list of eight lists. Each colour is three hexadecimal digits: red, green and blue, from 0 to F.

```spl alone
use "palettes"
for palette in palettes()
  say palette[0] + ": " + join(slice(palette, 1), " ")
end
```

```result
FIRE: 000 A00 F80 FF8
ICE: 003 06C 8EF FFF
ACID: 020 0F2 F0F 60A
MONO: 000 444 AAA FFF
SUNSET: 213 926 F73 FD6
RAINBOW: F00 FF0 0F4 08F
MIAMI: 205 F2A 2EE FFF
EARTH: 210 652 9A4 EDA
```

See also: [`design.pixel`](cmd-design.md#design-pixel).

## Related topics

- [Pictures that hear the music](../pictures.md)
- [Scenes, layers and transitions](../video.md)
