# The piano's roll, its ruin, the machines and what is thrown

What it is and how it is used: [TABLE.md](../TABLE.md#the-pianos-roll-and-its-ruin). Pictures: [desk](piano-machines-desk.jpg),
[near](piano-machines-near.jpg), [phone](piano-machines-phone.jpg). To listen: `node tools/listen/piano-machines.mjs`.

## Files of its own

| | |
| --- | --- |
| `src/stellate88/PianoRoll.h`, `PianoWear.h` | the paper and what is worn, as numbers |
| `src/stellate88/PreparedRuin.h`, `.inl` | what worn, missing and snapped strings, bare hammers and a cracked board sound like |
| `src/stellate88/table/PianoLife.h` | both of them in the piano, and what a blow does to it |
| `src/stellate88/table/PianoBlow.h` | the case under a blow, what is loose on it, and how loud a blow may be |
| `src/stellate88/table/Rough.h` | a contact and a rattle that have no pitch: for the case, the machines' iron and the floor |
| `ui/table/works.js` | what turns the machines, drawn: chain, snail, roller, latch |
| `ui/table/piano-life.js`, `piano-roll.js` | the picture of it, and the hand on the paper |
| `ui/table/throw.js`, `throw-hand.js` | a flight worked out, and the tray, the hand and the picture of it |

They take the number of keys, the strings, the hammers' line and the case from `PianoScale.h` and the piano's own look.

## Lines inside the piano's own files

From `git diff -U0 origin/next`, on the day it was joined.

- **`PreparedStrings.h`** (5): the include, `WIRE` among what lies on strings, the member `ruin`, `friend class Ruin`, room for eight loose wires.
- **`PreparedStrings.cpp`** (24): what a loose wire is made of; `ruin.provision` and `ruin.reset`; no turning for a string that is gone
  (`turns`), and none hammered, dropped on or plucked (`strike`, `drop`, `pluck`); a worn hammer (`ruin.meets`, twice); `ruin.control`; a damper that
  is gone (`ruin.lifted`); a string that is still whipping stays awake (`ruin.busy`); the bang of a snapped one (`ruin.push`); a
  cracked board (`ruin.buzz`, `ruin.thin`); and the `.inl` at the end.
- **`table/PreparedPiano.h`** (about 60): `life` and `blow` as members, with their `provision`, `reset`, `begin`, `step`, `quiet`, `tell`, `worn` and `more`;
  the roll's pedals and keys beside the hands'; `harm()`, which says to `PianoLife` which part of this piano was hit; `struck()`, which gives a blow
  its wood and its limit; `spot()` over the strings; and in `hit()` less of the board under a blow on the lid, and none hard by the bridge.
- **`thing.spl`** (12): three knobs, `WEAR`, `PAPER` and `CATCHES`, their controls and groups, the words `roll` and `wears`, and the line said of it alone.
- **`look.js`** (9): `more` and `draw` go through `S88PianoLife`, the old `draw` is `body`; `bad = life.key(k)` leaves out a hammer, a damper or a string;
  `life.rest`; `touch` on a piano that leans, and the paper.
- **`piano-hand.js`** (6): `S88PianoRoll.make`, its begin, move and end, `ruin` and `retell`, and its part of the panel.
