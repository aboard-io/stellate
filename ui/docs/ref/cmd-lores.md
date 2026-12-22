# Small screen commands

<!-- reference -->

On a phone or another small screen, the program shows LO-RES pages: one thing at a time, with large controls. These commands move through those pages and set what a tap does. They change the screen, not the song.

Turn the small display on with `view.lores on=1`, and off with `view.lores on=0`. The commands here work at any time, but you see their effect only on that display.

Four tabs are always there: PLAY, NOTES, ARRANGE and MIX. The fifth, MORE, is a list of all the other pages. Each page there is a card.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`lo.alone`](#lo-alone) | Chooses what a change to a section on the ARRANGE tab does. |
| [`lo.card`](#lo-card) | Opens a page from the MORE tab, or goes back to the list of pages. |
| [`lo.drv.tab`](#lo-drv-tab) | Chooses which table the DRIVER card shows. |
| [`lo.explain`](#lo-explain) | Turns help on or off. |
| [`lo.fx`](#lo-fx) | Chooses which shared effect the MIX tab shows. |
| [`lo.len`](#lo-len) | Sets how long the notes are that a tap draws. |
| [`lo.lfo`](#lo-lfo) | Chooses which LFO the MOD card shows. |
| [`lo.melody.bar`](#lo-melody-bar) | Chooses which bar of the tune you write in, in the melody studio. |
| [`lo.page`](#lo-page) | Shows the next steps of the pattern on the NOTES tab, or the ones before. |
| [`lo.scroll`](#lo-scroll) | Moves the grid of notes on the NOTES tab. |
| [`lo.set`](#lo-set) | Chooses which controls the PLAY tab shows as bars. |
| [`lo.sheet`](#lo-sheet) | Opens a list to choose from, such as the tracks or the patterns. |
| [`lo.sheetClose`](#lo-sheetclose) | Closes the list that `lo.sheet` opened, with no choice made. |
| [`lo.tab`](#lo-tab) | Opens one of the five tabs. |
| [`lo.tipClose`](#lo-tipclose) | Closes the card that says what a control does. |
| [`lo.tool`](#lo-tool) | Chooses what a tap does to a step of the selected track. |
| [`lo.track`](#lo-track) | Selects the next track or the one before. |
| [`lo.view`](#lo-view) | Chooses which part of a page to show. |
| [`lo.zoom`](#lo-zoom) | Makes the notes on the NOTES tab larger or smaller. |

## lo.alone

```text
lo.alone
```

Chooses what a change to a section on the ARRANGE tab does. It changes the scene in every section that plays it, or makes a new scene for this section alone.

Changes: the screen, not the song.

```spl alone
lo.alone
lo.alone
```

The song does not change.

See also: [`section.unlink`](cmd-arrange.md#section-unlink), [`section.copy`](cmd-arrange.md#section-copy).

## lo.card

```text
lo.card card=TEXT
```

Opens a page from the MORE tab, or goes back to the list of pages.

Table: Arguments of lo.card

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `card` | string | Yes |  |  | The page: `"chords"`, `"sound"`, `"keys"`, `"setup"`, `"sample"`, `"files"`, `"band"`, `"looper"`, `"help"` or another name in the list. The value `""` is the list. |

Changes: the screen, not the song.

```spl alone
view.lores on=1
lo.card card="keys"
lo.card card=""
view.lores on=0
```

The song does not change.

See also: [`lo.tab`](cmd-lores.md#lo-tab), [`lo.view`](cmd-lores.md#lo-view).

## lo.drv.tab

```text
lo.drv.tab tab=WHOLE
```

Chooses which table the DRIVER card shows.

Table: Arguments of lo.drv.tab

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `tab` | whole number | Yes |  |  | The table: 0 is ARP, 1 is WAVE, 2 is PULSE and 3 is FILTER. |

Changes: the screen, not the song.

```spl alone
view.lores on=1
lo.card card="driver"
lo.drv.tab tab=1
view.lores on=0
```

The song does not change.

See also: [`lo.card`](cmd-lores.md#lo-card), [Chip sounds and the music driver](../chips.md).

## lo.explain

```text
lo.explain
```

Turns help on or off. While it is on, a tap on a control shows a card that says what the control does.

Changes: the screen, not the song.

```spl alone
lo.explain
lo.explain
```

The song does not change.

See also: [`lo.tipClose`](cmd-lores.md#lo-tipclose).

## lo.fx

```text
lo.fx k=WHOLE
```

Chooses which shared effect the MIX tab shows.

Table: Arguments of lo.fx

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The effect: 0 is A, 1 is B and 2 is C. |

Changes: the screen, not the song.

```spl alone
view.lores on=1
lo.tab tab="mix"
lo.view page="mix" v="fx"
lo.fx k=1
view.lores on=0
```

The song does not change.

See also: [`fx.type`](cmd-mix.md#fx-type), [`lo.view`](cmd-lores.md#lo-view).

## lo.len

```text
lo.len [v=WHOLE]
```

Sets how long the notes are that a tap draws.

Table: Arguments of lo.len

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | No |  |  | The length: 0 is 1 step, 1 is 2 steps, 2 is 4, 3 is 8 and 4 is 16. Without it, the command goes to the next length. |

Changes: the screen, not the song.

```spl alone
lo.len v=2
```

The song does not change.

See also: [`lo.tool`](cmd-lores.md#lo-tool), [`note.add`](cmd-pattern.md#note-add).

## lo.lfo

```text
lo.lfo k=WHOLE
```

Chooses which LFO the MOD card shows.

Table: Arguments of lo.lfo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The LFO, counted from 0. |

Changes: the screen, not the song.

```spl alone
view.lores on=1
lo.card card="mod"
lo.lfo k=1
view.lores on=0
```

The song does not change.

See also: [`lo.card`](cmd-lores.md#lo-card), [Modulation](../modulation.md).

## lo.melody.bar

```text
lo.melody.bar b=WHOLE
```

Chooses which bar of the tune you write in, in the melody studio.

Table: Arguments of lo.melody.bar

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `b` | whole number | Yes |  |  | The bar, counted from 0. |

Needs: the melody studio, from `room.open name="melody"`. Changes: the screen, not the song.

```spl alone
room.open name="melody"
lo.melody.bar b=1
```

The song does not change.

See also: [`room.melody.tap`](cmd-room.md#room-melody-tap), [`room.melody.half`](cmd-room.md#room-melody-half).

## lo.page

```text
lo.page d=WHOLE
```

Shows the next steps of the pattern on the NOTES tab, or the ones before. A page has 16 steps, or 8 in the steps view.

Table: Arguments of lo.page

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes |  |  | The direction: 1 is the next steps and -1 is the ones before. |

Needs: a pattern that is longer than one page. Changes: the screen, not the song.

```spl alone
track.select t=2
pattern.len value=32
lo.page d=1
lo.page d=-1
```

The song does not change.

See also: [`lo.scroll`](cmd-lores.md#lo-scroll), [`pattern.len`](cmd-pattern.md#pattern-len).

## lo.scroll

```text
lo.scroll axis=TEXT [d=WHOLE] [to=NUMBER]
```

Moves the grid of notes on the NOTES tab.

Table: Arguments of lo.scroll

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `axis` | string | Yes |  |  | The direction to move in: `"x"` is along the steps and `"y"` is up and down the notes. |
| `d` | whole number | No |  |  | How far to move, and which way. Each 1 is 8 steps later or 3 notes higher, and a negative number goes the other way. |
| `to` | number | No |  |  | The row to go to, for `"y"`, in place of `d`. |

Changes: the screen, not the song.

```spl alone
lo.scroll axis="x" d=1
lo.scroll axis="y" d=-2
```

The song does not change.

See also: [`lo.zoom`](cmd-lores.md#lo-zoom), [`lo.page`](cmd-lores.md#lo-page).

## lo.set

```text
lo.set v=WHOLE
```

Chooses which controls the PLAY tab shows as bars.

Table: Arguments of lo.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | Yes |  |  | The controls: 0 is TONE (cutoff, resonance and decay), 1 is DRIVE (drive, filter envelope and age), 2 is MIX (level, pan and send A), 3 is SENDS, 4 is EQ and 5 is PADS, for a drum track. |

Changes: the screen, not the song.

```spl alone
view.lores on=1
lo.tab tab="play"
lo.set v=3
view.lores on=0
```

The song does not change.

See also: [`lo.tab`](cmd-lores.md#lo-tab), [Playing live](../live.md).

## lo.sheet

```text
lo.sheet [args=MAP] [cmd=TEXT] [i=WHOLE] [k=WHOLE] kind=TEXT [mode=TEXT] [op=WHOLE] [p=WHOLE] [page=TEXT] [slot=WHOLE] [t=WHOLE] [title=TEXT]
```

Opens a list to choose from, such as the tracks or the patterns.

Table: Arguments of lo.sheet

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `args` | map | No |  |  | The arguments of `cmd`, as a map. |
| `cmd` | string | No |  |  | The command whose choices are listed, for the `"pick"` list. |
| `i` | whole number | No |  |  | The item, counted from 0, for a list about one of several things. |
| `k` | whole number | No |  |  | The section, effect or lane, counted from 0, for a list about one of them. |
| `kind` | string | Yes |  |  | The list, such as `"tracks"`, `"patterns"`, `"grooves"`, `"presets"`, `"inserts"`, `"songs"`, `"pick"` or `"views"`. |
| `mode` | string | No |  |  | What the list does with an insert: `"move"` or `"copy"`. |
| `op` | whole number | No |  |  | The operator, for a list about one: 0 is A and 3 is D. |
| `p` | whole number | No |  |  | The chord sequence, counted from 0, for a list about chords. |
| `page` | string | No |  |  | The page whose parts are listed, for the `"views"` list. |
| `slot` | whole number | No |  |  | The insert, counted from 0, for a list about one insert. |
| `t` | whole number | No |  |  | The track, counted from 0, for a list about one track. |
| `title` | string | No |  |  | The title of the list. Without it, the list has its usual title. |

Changes: the screen, not the song.

```spl alone
view.lores on=1
lo.sheet kind="tracks"
lo.sheetClose
lo.sheet kind="views" page="mix"
lo.sheetClose
view.lores on=0
```

The song does not change.

See also: [`lo.sheetClose`](cmd-lores.md#lo-sheetclose).

## lo.sheetClose

```text
lo.sheetClose
```

Closes the list that `lo.sheet` opened, with no choice made.

Needs: an open list. Changes: the screen, not the song.

```spl alone
lo.sheet kind="patterns"
lo.sheetClose
```

The song does not change.

See also: [`lo.sheet`](cmd-lores.md#lo-sheet).

## lo.tab

```text
lo.tab tab=TEXT
```

Opens one of the five tabs.

Table: Arguments of lo.tab

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `tab` | string | Yes |  |  | The tab: `"play"`, `"notes"`, `"arrange"`, `"mix"` or `"more"`. |

Changes: the screen, not the song.

```spl alone
view.lores on=1
lo.tab tab="mix"
view.lores on=0
```

The song does not change.

See also: [`lo.card`](cmd-lores.md#lo-card), [`lo.view`](cmd-lores.md#lo-view), [`view.lores`](cmd-view.md#view-lores).

## lo.tipClose

```text
lo.tipClose
```

Closes the card that says what a control does.

Needs: a card on the screen. `lo.explain` opens one. Changes: the screen, not the song.

```spl alone
lo.explain
lo.tipClose
```

The song does not change.

See also: [`lo.explain`](cmd-lores.md#lo-explain).

## lo.tool

```text
lo.tool value=WHOLE
```

Chooses what a tap does to a step of the selected track.

Table: Arguments of lo.tool

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | The tool. For a drum track: 0 is HIT, 1 is ACCENT, 2 is ACCENT ALL, 3 is LOUDNESS, 4 is SUB, 5 is MUTE and 6 is SOLO. For another track: 0 is TIE, 1 is SLIDE and 2 is ACCENT. |

Changes: the screen, not the song.

```spl alone
track.select t=0
lo.tool value=1
```

The song does not change.

See also: [`lo.len`](cmd-lores.md#lo-len), [`lo.page`](cmd-lores.md#lo-page).

## lo.track

```text
lo.track d=WHOLE
```

Selects the next track or the one before. On the MIX tab, the master strip comes after the last track.

Table: Arguments of lo.track

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes |  |  | The direction: 1 is the next track and -1 is the one before. |

Needs: no open list. `lo.sheetClose` closes one. Changes: the screen, not the song.

```spl alone
lo.track d=1
```

The song does not change.

See also: [`track.select`](cmd-track.md#track-select), [`lo.sheet`](cmd-lores.md#lo-sheet).

## lo.view

```text
lo.view page=TEXT v=TEXT
```

Chooses which part of a page to show.

Table: Arguments of lo.view

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `page` | string | Yes |  |  | The page, such as `"mix"`, `"notes"` or `"chords"`. |
| `v` | string | Yes |  |  | The part of the page. NOTES has `"grid"`, `"steps"`, `"words"`, `"edit"`, `"lanes"`, `"mangles"`, `"pattern"` and `"track"`. MIX has `"strip"`, `"inserts"`, `"pads"`, `"groups"`, `"fx"` and `"master"`. ARRANGE has `"song"`, `"section"`, `"scenes"`, `"form"` and `"auto"`. |

Changes: the screen, not the song.

```spl alone
view.lores on=1
lo.tab tab="mix"
lo.view page="mix" v="fx"
view.lores on=0
```

The song does not change.

See also: [`lo.tab`](cmd-lores.md#lo-tab), [`lo.card`](cmd-lores.md#lo-card).

## lo.zoom

```text
lo.zoom d=WHOLE
```

Makes the notes on the NOTES tab larger or smaller. There are 3 sizes.

Table: Arguments of lo.zoom

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes |  |  | The direction: 1 is larger and -1 is smaller. |

Changes: the screen, not the song.

```spl alone
lo.zoom d=1
lo.zoom d=-1
```

The song does not change.

See also: [`lo.scroll`](cmd-lores.md#lo-scroll), [`lo.page`](cmd-lores.md#lo-page).

## Related topics

- [Follow along: Minuet](../play-minuet.md)
- [Playing live](../live.md)
- [Notes and the note editor](../notes.md)
