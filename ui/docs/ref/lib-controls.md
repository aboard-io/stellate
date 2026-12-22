# The controls library

<!-- reference -->

A control is a map. Read its value in your script and put it anywhere in panel.

```text
use "controls"
```

Table: Functions of controls

| Function | What it does |
| --- | --- |
| [`setting`](#setting) | A control is a map. |
| [`slider`](#slider) |  |
| [`steps`](#steps) |  |
| [`choice`](#choice) | The saved value is the index. |
| [`field`](#field) | One line of editable text. |

## setting

```text
setting(key, initial)
```

A control is a map. Read its value in your script and put it anywhere in panel.

Table: Parameters of setting

| Parameter | Type | Description |
| --- | --- | --- |
| `key` |  |  |
| `initial` |  |  |

## slider

```text
slider(key, label, low, high, initial)
```

Table: Parameters of slider

| Parameter | Type | Description |
| --- | --- | --- |
| `key` |  |  |
| `label` |  |  |
| `low` |  |  |
| `high` |  |  |
| `initial` |  |  |

## steps

```text
steps(key, label, initial)
```

Table: Parameters of steps

| Parameter | Type | Description |
| --- | --- | --- |
| `key` |  |  |
| `label` |  |  |
| `initial` |  |  |

## choice

```text
choice(key, label, options, initial)
```

The saved value is the index. Read selected for the name next to it.

Table: Parameters of choice

| Parameter | Type | Description |
| --- | --- | --- |
| `key` |  |  |
| `label` |  |  |
| `options` |  |  |
| `initial` |  |  |

## field

```text
field(key, label, limit, initial)
```

One line of editable text. The value is data, never a line of SPL.

Table: Parameters of field

| Parameter | Type | Description |
| --- | --- | --- |
| `key` |  |  |
| `label` |  |  |
| `limit` |  |  |
| `initial` |  |  |
