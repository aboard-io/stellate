# The neon library

<!-- reference -->

Flat artwork for a 320 by 200 screen. Positions are centres.

```text
use "neon"
```

Table: Functions of neon

| Function | What it does |
| --- | --- |
| [`box`](#box) | Flat artwork for a 320 by 200 screen. |
| [`disc`](#disc) |  |
| [`caption`](#caption) |  |
| [`paper`](#paper) |  |
| [`outline`](#outline) |  |
| [`pose`](#pose) |  |
| [`glide`](#glide) |  |
| [`turn`](#turn) |  |

## box

```text
box(x, y, w, h, ink)
```

Flat artwork for a 320 by 200 screen. Positions are centres. Each new object starts at time zero. Keys use sixteenths of a bar.

Table: Parameters of box

| Parameter | Type | Description |
| --- | --- | --- |
| `x` |  |  |
| `y` |  |  |
| `w` |  |  |
| `h` |  |  |
| `ink` |  |  |

## disc

```text
disc(x, y, w, h, ink)
```

Table: Parameters of disc

| Parameter | Type | Description |
| --- | --- | --- |
| `x` |  |  |
| `y` |  |  |
| `w` |  |  |
| `h` |  |  |
| `ink` |  |  |

## caption

```text
caption(words, x, y, size, ink)
```

Table: Parameters of caption

| Parameter | Type | Description |
| --- | --- | --- |
| `words` |  |  |
| `x` |  |  |
| `y` |  |  |
| `size` |  |  |
| `ink` |  |  |

## paper

```text
paper(x, y, corners, ink)
```

Table: Parameters of paper

| Parameter | Type | Description |
| --- | --- | --- |
| `x` |  |  |
| `y` |  |  |
| `corners` |  |  |
| `ink` |  |  |

## outline

```text
outline()
```

## pose

```text
pose(t, x, y, scale, angle)
```

Table: Parameters of pose

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |
| `x` |  |  |
| `y` |  |  |
| `scale` |  |  |
| `angle` |  |  |

## glide

```text
glide(t, x, y)
```

Table: Parameters of glide

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |
| `x` |  |  |
| `y` |  |  |

## turn

```text
turn(t, angle)
```

Table: Parameters of turn

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |
| `angle` |  |  |
