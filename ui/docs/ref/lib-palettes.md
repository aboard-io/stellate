# The palettes library

<!-- reference -->

The VSE-88 colour ROM. Row one is palette 1. Keep the rows in order.

```text
use "palettes"
```

Table: Functions of palettes

| Function | What it does |
| --- | --- |
| [`palettes`](#palettes) | The VSE-88 colour ROM. |

## palettes

```text
palettes()
```

The VSE-88 colour ROM. Row one is palette 1. Keep the rows in order so a saved picture still calls up the same colours. Each stop is RGB, one hexadecimal digit per gun. The chip travels out and back in 256 steps.
