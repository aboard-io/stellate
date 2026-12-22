# The sideband library

<!-- reference -->

THE SINGLE SIDEBAND CORE: what a frequency shifter is made of, shared by the WEST 285 (west200-shapers.spl) and the.

```text
use "sideband"
```

It brings in [`racks`](lib-racks.md), and their functions work too.

Table: Functions of sideband

| Function | What it does |
| --- | --- |
| [`sideband`](#sideband) | The core in module M, the signal I (a node) moved by the carrier at HZ (a node whose output is the shift in real Hz), its outputs named UPNAME and DOWNNAME on the faceplate. |

## sideband

```text
sideband(m, i, hz, upname, downname)
```

The core in module M, the signal I (a node) moved by the carrier at HZ (a node whose output is the shift in real Hz), its outputs named UPNAME and DOWNNAME on the faceplate. Returns the nodes {up, down, sin, cos}: the sound shifted up and down, and the carrier's sine and cosine.

Table: Parameters of sideband

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `i` |  |  |
| `hz` |  |  |
| `upname` |  |  |
| `downname` |  |  |
