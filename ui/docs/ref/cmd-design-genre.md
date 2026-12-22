# Genre design commands

<!-- reference -->

Genre design commands.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`design.genre.bars`](#design-genre-bars) | Chord cycle length. |
| [`design.genre.beat.add`](#design-genre-beat-add) | A copy of this bar, ready to change. |
| [`design.genre.beat.hit`](#design-genre-beat-hit) | Hit, accent, nothing. |
| [`design.genre.beat.remove`](#design-genre-beat-remove) | Sections playing it go back to the first. |
| [`design.genre.beat.rename`](#design-genre-beat-rename) | Give it another name. |
| [`design.genre.beat.set`](#design-genre-beat-set) | Lanes as K x...x... S ....x... |
| [`design.genre.blank`](#design-genre-blank) | Blank genre. |
| [`design.genre.cell`](#design-genre-cell) | Note, drag to paint. |
| [`design.genre.chords`](#design-genre-chords) | The chords of a section, a bar each, as numerals of the mode: II V I VI. |
| [`design.genre.code`](#design-genre-code) | Rules as SPL. |
| [`design.genre.codeExample`](#design-genre-codeexample) | Example rules. |
| [`design.genre.colour`](#design-genre-colour) | A member's colour: its insert, sends, LFO and place left to right. |
| [`design.genre.curve`](#design-genre-curve) | Energy across the song. |
| [`design.genre.cycle`](#design-genre-cycle) | A bar's chord. |
| [`design.genre.density`](#design-genre-density) | Drum hits a bar, the weakest taken away first, the strongest gaps filled first. |
| [`design.genre.drum`](#design-genre-drum) | Hit, accent, nothing. |
| [`design.genre.drums`](#design-genre-drums) | The drum pattern as text: lane letters K S C H O T R B, x a hit, X an accent. |
| [`design.genre.each`](#design-genre-each) | How often variations change. |
| [`design.genre.flag`](#design-genre-flag) | A band habit: ACID HARM HUMAN LOCK SQUARE LEADGTR LEAN SPLIT NOKIT TREM ROLLS. |
| [`design.genre.fromSong`](#design-genre-fromsong) | Its sections, chords, tunes and beats as a genre to change. |
| [`design.genre.hear`](#design-genre-hear) | The sketch at seed 1. Your song comes back after. |
| [`design.genre.hearStop`](#design-genre-hearstop) | Your song back as it was. |
| [`design.genre.hit`](#design-genre-hit) | Hit, accent, nothing. |
| [`design.genre.kin`](#design-genre-kin) | The genres nearest this one, their names with commas between. |
| [`design.genre.lane`](#design-genre-lane) | One drum's bar as text: x a hit, X an accent, a dot a rest. Empty, no drum. |
| [`design.genre.length`](#design-genre-length) | Two bars. |
| [`design.genre.lift`](#design-genre-lift) | Key change at the peak. |
| [`design.genre.listen`](#design-genre-listen) | Hear it alone. |
| [`design.genre.make`](#design-genre-make) | A new song of the sketch at seed 1, to keep. |
| [`design.genre.map`](#design-genre-map) | The genre's place on COMPOSE's map, 0 to 1 across and up, and how it got there. |
| [`design.genre.member`](#design-genre-member) | A band member: its sound, its chair, its look, its level trim and its tone. |
| [`design.genre.motion`](#design-genre-motion) | The insert mix follows this part's filter sweep or level. OFF removes it. |
| [`design.genre.must`](#design-genre-must) | Always this section. |
| [`design.genre.name`](#design-genre-name) | The genre's name and its family (none, and it is a family of its own). |
| [`design.genre.norep`](#design-genre-norep) | No section twice running. |
| [`design.genre.note`](#design-genre-note) | Note, again a rest. |
| [`design.genre.notes`](#design-genre-notes) | Notes. |
| [`design.genre.num`](#design-genre-num) | Tempo, swing. |
| [`design.genre.open`](#design-genre-open) | Copy a genre as yours. |
| [`design.genre.origin`](#design-genre-origin) | When and where the genre began, and whose date: stellate common parent. |
| [`design.genre.pick`](#design-genre-pick) | A setting. |
| [`design.genre.place`](#design-genre-place) | Where it began. |
| [`design.genre.practice`](#design-genre-practice) | How the players share space. |
| [`design.genre.prog.add`](#design-genre-prog-add) | A copy of this one, ready to change. |
| [`design.genre.prog.chord`](#design-genre-prog-chord) | Its degree, quality and beats. |
| [`design.genre.prog.chordAdd`](#design-genre-prog-chordadd) | Another chord, like the one before it. |
| [`design.genre.prog.chordRemove`](#design-genre-prog-chordremove) | The chords after it move up. |
| [`design.genre.prog.remove`](#design-genre-prog-remove) | Sections playing it go back to their default. |
| [`design.genre.prog.rename`](#design-genre-prog-rename) | Give it another name. |
| [`design.genre.prog.set`](#design-genre-prog-set) | Numerals of the mode, a quality after a colon, beats after a star. |
| [`design.genre.range`](#design-genre-range) | Slowest or fastest tempo. |
| [`design.genre.record`](#design-genre-record) | The genres the point passed, in order, a set list in the library. |
| [`design.genre.redo`](#design-genre-redo) | The change undone, again. |
| [`design.genre.remove`](#design-genre-remove) | Delete the genre. |
| [`design.genre.reseed`](#design-genre-reseed) | Another seed, heard. |
| [`design.genre.rows`](#design-genre-rows) | Lower degrees. |
| [`design.genre.rule`](#design-genre-rule) | A rule the band plays by: hold, anchor, walk or glue. |
| [`design.genre.save`](#design-genre-save) | Save as yours. |
| [`design.genre.score`](#design-genre-score) | Play a printed historical score in place of the genre's own writing. |
| [`design.genre.script`](#design-genre-script) | The genre as SPL. |
| [`design.genre.search`](#design-genre-search) | Find a genre. |
| [`design.genre.sec.add`](#design-genre-sec-add) | A section at the end. |
| [`design.genre.sec.bars`](#design-genre-sec-bars) | Bars. |
| [`design.genre.sec.beat`](#design-genre-sec-beat) | This section plays it. |
| [`design.genre.sec.clear`](#design-genre-sec-clear) | Back to the SONG form. |
| [`design.genre.sec.copy`](#design-genre-sec-copy) | Another like it, after it. |
| [`design.genre.sec.fill`](#design-genre-sec-fill) | The SONG form, to change. |
| [`design.genre.sec.keep`](#design-genre-sec-keep) | Chance it plays. |
| [`design.genre.sec.move`](#design-genre-sec-move) | Later. |
| [`design.genre.sec.parts`](#design-genre-sec-parts) | The parts a section plays, by name. |
| [`design.genre.sec.pick`](#design-genre-sec-pick) | Show what it plays. |
| [`design.genre.sec.prog`](#design-genre-sec-prog) | This section plays it. |
| [`design.genre.sec.remove`](#design-genre-sec-remove) | Delete this section. |
| [`design.genre.sec.reps`](#design-genre-sec-reps) | Times in a row. |
| [`design.genre.sec.role`](#design-genre-sec-role) | Section. |
| [`design.genre.sec.size`](#design-genre-sec-size) | Drag its end: bars, 0 the genre's. |
| [`design.genre.sec.to`](#design-genre-sec-to) | Drag it along the form. |
| [`design.genre.sec.tune`](#design-genre-sec-tune) | This section plays it. |
| [`design.genre.sec.use`](#design-genre-sec-use) | Any, the theme, or one variation. |
| [`design.genre.seed`](#design-genre-seed) | Same seed, same song. |
| [`design.genre.seq`](#design-genre-seq) | Open a theme or variation. |
| [`design.genre.sound`](#design-genre-sound) | A member's sound: the engine, then its preset. |
| [`design.genre.span`](#design-genre-span) | Shortest song, in bars. |
| [`design.genre.tags`](#design-genre-tags) | Tags, commas between. |
| [`design.genre.take`](#design-genre-take) | A pattern of THE LIBRARY. |
| [`design.genre.tradition`](#design-genre-tradition) | Group related music in the catalogue. |
| [`design.genre.tune.add`](#design-genre-tune-add) | A copy of this bass theme, ready to change. |
| [`design.genre.tune.cell`](#design-genre-tune-cell) | Note, drag to paint. |
| [`design.genre.tune.length`](#design-genre-tune-length) | One bar or two, the first bar copied. |
| [`design.genre.tune.remove`](#design-genre-tune-remove) | Sections playing it go back to the first. |
| [`design.genre.tune.rename`](#design-genre-tune-rename) | Give it another name. |
| [`design.genre.tune.set`](#design-genre-tune-set) | A step a character: 1-9, a-c, a dot to rest, a dash to hold. |
| [`design.genre.tuning`](#design-genre-tuning) | Tune the whole song using a preset from Chords. |
| [`design.genre.type`](#design-genre-type) | Theme as text: 1-9, a-c, . rest, - hold. |
| [`design.genre.undo`](#design-genre-undo) | The genre as it was before. |
| [`design.genre.var.add`](#design-genre-var-add) | A variation of the theme. |
| [`design.genre.var.kind`](#design-genre-var-kind) | How it varies. |
| [`design.genre.var.n`](#design-genre-var-n) | Degrees up, steps later, or every how many. |
| [`design.genre.var.remove`](#design-genre-var-remove) | Delete this variation. |
| [`design.genre.var.w`](#design-genre-var-w) | How often, beside the others: 0 never. |
| [`design.genre.vary`](#design-genre-vary) | Chance a section plays a variation. |
| [`design.genre.view`](#design-genre-view) | The form, and the parts each section plays. |
| [`design.genre.wander`](#design-genre-wander) | A set list of six genres walked from this one, each the nearest not yet played. |
| [`design.genre.year`](#design-genre-year) | Year it began. |
| [`design.genre.zoom`](#design-genre-zoom) | Larger. |

## design.genre.bars

```text
design.genre.bars c=WHOLE value=WHOLE
```

Chord cycle length.

Table: Arguments of design.genre.bars

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `c` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`design.genre.beat.add`](cmd-design-genre.md#design-genre-beat-add), [`design.genre.beat.hit`](cmd-design-genre.md#design-genre-beat-hit).

## design.genre.beat.add

```text
design.genre.beat.add [from=WHOLE] [name=TEXT] [value=TEXT] [sec=WHOLE]
```

A copy of this bar, ready to change.

Table: Arguments of design.genre.beat.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | whole number | No |  |  |  |
| `name` | string | No |  |  |  |
| `value` | string | No |  |  |  |
| `sec` | whole number | No |  |  |  |

See also: [`design.genre.beat.hit`](cmd-design-genre.md#design-genre-beat-hit), [`design.genre.beat.remove`](cmd-design-genre.md#design-genre-beat-remove).

## design.genre.beat.hit

```text
design.genre.beat.hit k=WHOLE lane=TEXT step=WHOLE value=TEXT [drag=TEXT]
```

Hit, accent, nothing.

Table: Arguments of design.genre.beat.hit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `lane` | string | Yes |  |  |  |
| `step` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |
| `drag` | string | No |  |  |  |

See also: [`design.genre.beat.add`](cmd-design-genre.md#design-genre-beat-add), [`design.genre.beat.remove`](cmd-design-genre.md#design-genre-beat-remove), [`design.genre.beat.rename`](cmd-design-genre.md#design-genre-beat-rename).

## design.genre.beat.remove

```text
design.genre.beat.remove k=WHOLE
```

Sections playing it go back to the first.

Table: Arguments of design.genre.beat.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`design.genre.beat.add`](cmd-design-genre.md#design-genre-beat-add), [`design.genre.beat.hit`](cmd-design-genre.md#design-genre-beat-hit), [`design.genre.beat.rename`](cmd-design-genre.md#design-genre-beat-rename), [`design.genre.beat.set`](cmd-design-genre.md#design-genre-beat-set).

## design.genre.beat.rename

```text
design.genre.beat.rename k=WHOLE value=TEXT
```

Give it another name.

Table: Arguments of design.genre.beat.rename

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`design.genre.beat.hit`](cmd-design-genre.md#design-genre-beat-hit), [`design.genre.beat.remove`](cmd-design-genre.md#design-genre-beat-remove), [`design.genre.beat.set`](cmd-design-genre.md#design-genre-beat-set).

## design.genre.beat.set

```text
design.genre.beat.set k=WHOLE value=TEXT [name=TEXT]
```

Lanes as K x...x... S ....x...

Table: Arguments of design.genre.beat.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |
| `name` | string | No |  |  |  |

See also: [`design.genre.beat.remove`](cmd-design-genre.md#design-genre-beat-remove), [`design.genre.beat.rename`](cmd-design-genre.md#design-genre-beat-rename).

## design.genre.blank

```text
design.genre.blank
```

Blank genre.

See also: [`design.genre.beat.rename`](cmd-design-genre.md#design-genre-beat-rename), [`design.genre.beat.set`](cmd-design-genre.md#design-genre-beat-set), [`design.genre.cell`](cmd-design-genre.md#design-genre-cell), [`design.genre.chords`](cmd-design-genre.md#design-genre-chords).

## design.genre.cell

```text
design.genre.cell t=WHOLE v=WHOLE step=WHOLE value=TEXT
```

Note, drag to paint.

Table: Arguments of design.genre.cell

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |
| `v` | whole number | Yes |  |  |  |
| `step` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`design.genre.beat.set`](cmd-design-genre.md#design-genre-beat-set), [`design.genre.blank`](cmd-design-genre.md#design-genre-blank), [`design.genre.chords`](cmd-design-genre.md#design-genre-chords), [`design.genre.code`](cmd-design-genre.md#design-genre-code).

## design.genre.chords

```text
design.genre.chords c=WHOLE value=TEXT [name=TEXT]
```

The chords of a section, a bar each, as numerals of the mode: II V I VI.

Table: Arguments of design.genre.chords

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `c` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |
| `name` | string | No |  |  |  |

See also: [`design.genre.blank`](cmd-design-genre.md#design-genre-blank), [`design.genre.cell`](cmd-design-genre.md#design-genre-cell), [`design.genre.code`](cmd-design-genre.md#design-genre-code), [`design.genre.codeExample`](cmd-design-genre.md#design-genre-codeexample).

## design.genre.code

```text
design.genre.code value=TEXT
```

Rules as SPL.

Table: Arguments of design.genre.code

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |

See also: [`design.genre.cell`](cmd-design-genre.md#design-genre-cell), [`design.genre.chords`](cmd-design-genre.md#design-genre-chords), [`design.genre.codeExample`](cmd-design-genre.md#design-genre-codeexample), [`design.genre.colour`](cmd-design-genre.md#design-genre-colour).

## design.genre.codeExample

```text
design.genre.codeExample [river=TRUE]
```

Example rules.

Table: Arguments of design.genre.codeExample

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `river` | true or false | No |  |  |  |

See also: [`design.genre.chords`](cmd-design-genre.md#design-genre-chords), [`design.genre.code`](cmd-design-genre.md#design-genre-code), [`design.genre.colour`](cmd-design-genre.md#design-genre-colour), [`design.genre.curve`](cmd-design-genre.md#design-genre-curve).

## design.genre.colour

```text
design.genre.colour m=WHOLE insert=TEXT amount=WHOLE mix=WHOLE chorus=WHOLE delay=WHOLE reverb=WHOLE lfo=TEXT depth=WHOLE sync=TEXT pan=WHOLE
```

A member's colour: its insert, sends, LFO and place left to right.

Table: Arguments of design.genre.colour

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `m` | whole number | Yes |  |  |  |
| `insert` | string | Yes |  |  |  |
| `amount` | whole number | Yes |  |  |  |
| `mix` | whole number | Yes |  |  |  |
| `chorus` | whole number | Yes |  |  |  |
| `delay` | whole number | Yes |  |  |  |
| `reverb` | whole number | Yes |  |  |  |
| `lfo` | string | Yes |  |  |  |
| `depth` | whole number | Yes |  |  |  |
| `sync` | string | Yes |  |  |  |
| `pan` | whole number | Yes |  |  |  |

See also: [`design.genre.code`](cmd-design-genre.md#design-genre-code), [`design.genre.codeExample`](cmd-design-genre.md#design-genre-codeexample), [`design.genre.curve`](cmd-design-genre.md#design-genre-curve), [`design.genre.cycle`](cmd-design-genre.md#design-genre-cycle).

## design.genre.curve

```text
design.genre.curve value=WHOLE
```

Energy across the song.

Table: Arguments of design.genre.curve

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`design.genre.codeExample`](cmd-design-genre.md#design-genre-codeexample), [`design.genre.colour`](cmd-design-genre.md#design-genre-colour), [`design.genre.cycle`](cmd-design-genre.md#design-genre-cycle), [`design.genre.density`](cmd-design-genre.md#design-genre-density).

## design.genre.cycle

```text
design.genre.cycle c=WHOLE bar=WHOLE value=WHOLE
```

A bar's chord.

Table: Arguments of design.genre.cycle

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `c` | whole number | Yes |  |  |  |
| `bar` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`design.genre.colour`](cmd-design-genre.md#design-genre-colour), [`design.genre.curve`](cmd-design-genre.md#design-genre-curve), [`design.genre.density`](cmd-design-genre.md#design-genre-density), [`design.genre.drum`](cmd-design-genre.md#design-genre-drum).

## design.genre.density

```text
design.genre.density value=WHOLE
```

Drum hits a bar, the weakest taken away first, the strongest gaps filled first.

Table: Arguments of design.genre.density

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`design.genre.curve`](cmd-design-genre.md#design-genre-curve), [`design.genre.cycle`](cmd-design-genre.md#design-genre-cycle), [`design.genre.drum`](cmd-design-genre.md#design-genre-drum), [`design.genre.drums`](cmd-design-genre.md#design-genre-drums).

## design.genre.drum

```text
design.genre.drum lane=TEXT step=WHOLE
```

Hit, accent, nothing.

Table: Arguments of design.genre.drum

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `lane` | string | Yes |  |  |  |
| `step` | whole number | Yes |  |  |  |

See also: [`design.genre.cycle`](cmd-design-genre.md#design-genre-cycle), [`design.genre.density`](cmd-design-genre.md#design-genre-density), [`design.genre.drums`](cmd-design-genre.md#design-genre-drums), [`design.genre.each`](cmd-design-genre.md#design-genre-each).

## design.genre.drums

```text
design.genre.drums value=TEXT
```

The drum pattern as text: lane letters K S C H O T R B, x a hit, X an accent.

Table: Arguments of design.genre.drums

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |

See also: [`design.genre.density`](cmd-design-genre.md#design-genre-density), [`design.genre.drum`](cmd-design-genre.md#design-genre-drum), [`design.genre.each`](cmd-design-genre.md#design-genre-each), [`design.genre.flag`](cmd-design-genre.md#design-genre-flag).

## design.genre.each

```text
design.genre.each value=WHOLE
```

How often variations change.

Table: Arguments of design.genre.each

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`design.genre.drum`](cmd-design-genre.md#design-genre-drum), [`design.genre.drums`](cmd-design-genre.md#design-genre-drums), [`design.genre.flag`](cmd-design-genre.md#design-genre-flag), [`design.genre.fromSong`](cmd-design-genre.md#design-genre-fromsong).

## design.genre.flag

```text
design.genre.flag name=TEXT [on=TRUE]
```

A band habit: ACID HARM HUMAN LOCK SQUARE LEADGTR LEAN SPLIT NOKIT TREM ROLLS.

Table: Arguments of design.genre.flag

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  |  |
| `on` | true or false | No |  |  |  |

See also: [`design.genre.drums`](cmd-design-genre.md#design-genre-drums), [`design.genre.each`](cmd-design-genre.md#design-genre-each), [`design.genre.fromSong`](cmd-design-genre.md#design-genre-fromsong), [`design.genre.hear`](cmd-design-genre.md#design-genre-hear).

## design.genre.fromSong

```text
design.genre.fromSong [show=TRUE]
```

Its sections, chords, tunes and beats as a genre to change.

Table: Arguments of design.genre.fromSong

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `show` | true or false | No |  |  |  |

See also: [`design.genre.each`](cmd-design-genre.md#design-genre-each), [`design.genre.flag`](cmd-design-genre.md#design-genre-flag), [`design.genre.hear`](cmd-design-genre.md#design-genre-hear), [`design.genre.hearStop`](cmd-design-genre.md#design-genre-hearstop).

## design.genre.hear

```text
design.genre.hear [i=WHOLE]
```

The sketch at seed 1. Your song comes back after.

Table: Arguments of design.genre.hear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | No |  |  |  |

See also: [`design.genre.flag`](cmd-design-genre.md#design-genre-flag), [`design.genre.fromSong`](cmd-design-genre.md#design-genre-fromsong), [`design.genre.hearStop`](cmd-design-genre.md#design-genre-hearstop), [`design.genre.hit`](cmd-design-genre.md#design-genre-hit).

## design.genre.hearStop

```text
design.genre.hearStop
```

Your song back as it was.

See also: [`design.genre.fromSong`](cmd-design-genre.md#design-genre-fromsong), [`design.genre.hear`](cmd-design-genre.md#design-genre-hear), [`design.genre.hit`](cmd-design-genre.md#design-genre-hit), [`design.genre.kin`](cmd-design-genre.md#design-genre-kin).

## design.genre.hit

```text
design.genre.hit v=WHOLE lane=TEXT step=WHOLE value=TEXT
```

Hit, accent, nothing.

Table: Arguments of design.genre.hit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | Yes |  |  |  |
| `lane` | string | Yes |  |  |  |
| `step` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`design.genre.hear`](cmd-design-genre.md#design-genre-hear), [`design.genre.hearStop`](cmd-design-genre.md#design-genre-hearstop), [`design.genre.kin`](cmd-design-genre.md#design-genre-kin), [`design.genre.lane`](cmd-design-genre.md#design-genre-lane).

## design.genre.kin

```text
design.genre.kin value=TEXT
```

The genres nearest this one, their names with commas between.

Table: Arguments of design.genre.kin

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |

See also: [`design.genre.hearStop`](cmd-design-genre.md#design-genre-hearstop), [`design.genre.hit`](cmd-design-genre.md#design-genre-hit), [`design.genre.lane`](cmd-design-genre.md#design-genre-lane), [`design.genre.length`](cmd-design-genre.md#design-genre-length).

## design.genre.lane

```text
design.genre.lane lane=TEXT value=TEXT
```

One drum's bar as text: x a hit, X an accent, a dot a rest. Empty, no drum.

Table: Arguments of design.genre.lane

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `lane` | string | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`design.genre.hit`](cmd-design-genre.md#design-genre-hit), [`design.genre.kin`](cmd-design-genre.md#design-genre-kin), [`design.genre.length`](cmd-design-genre.md#design-genre-length), [`design.genre.lift`](cmd-design-genre.md#design-genre-lift).

## design.genre.length

```text
design.genre.length t=WHOLE
```

Two bars.

Table: Arguments of design.genre.length

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |

See also: [`design.genre.kin`](cmd-design-genre.md#design-genre-kin), [`design.genre.lane`](cmd-design-genre.md#design-genre-lane), [`design.genre.lift`](cmd-design-genre.md#design-genre-lift), [`design.genre.listen`](cmd-design-genre.md#design-genre-listen).

## design.genre.lift

```text
design.genre.lift value=WHOLE
```

Key change at the peak.

Table: Arguments of design.genre.lift

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`design.genre.lane`](cmd-design-genre.md#design-genre-lane), [`design.genre.length`](cmd-design-genre.md#design-genre-length), [`design.genre.listen`](cmd-design-genre.md#design-genre-listen), [`design.genre.make`](cmd-design-genre.md#design-genre-make).

## design.genre.listen

```text
design.genre.listen t=WHOLE v=WHOLE
```

Hear it alone.

Table: Arguments of design.genre.listen

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |
| `v` | whole number | Yes |  |  |  |

See also: [`design.genre.length`](cmd-design-genre.md#design-genre-length), [`design.genre.lift`](cmd-design-genre.md#design-genre-lift), [`design.genre.make`](cmd-design-genre.md#design-genre-make), [`design.genre.map`](cmd-design-genre.md#design-genre-map).

## design.genre.make

```text
design.genre.make
```

A new song of the sketch at seed 1, to keep.

> **Note:** On the screen this command asks before it acts. In a script it acts at once.

See also: [`design.genre.lift`](cmd-design-genre.md#design-genre-lift), [`design.genre.listen`](cmd-design-genre.md#design-genre-listen), [`design.genre.map`](cmd-design-genre.md#design-genre-map), [`design.genre.member`](cmd-design-genre.md#design-genre-member).

## design.genre.map

```text
design.genre.map x=NUMBER y=NUMBER [placed=TEXT]
```

The genre's place on COMPOSE's map, 0 to 1 across and up, and how it got there.

Table: Arguments of design.genre.map

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `x` | number | Yes |  |  |  |
| `y` | number | Yes |  |  |  |
| `placed` | string | No |  |  |  |

See also: [`design.genre.listen`](cmd-design-genre.md#design-genre-listen), [`design.genre.make`](cmd-design-genre.md#design-genre-make), [`design.genre.member`](cmd-design-genre.md#design-genre-member), [`design.genre.motion`](cmd-design-genre.md#design-genre-motion).

## design.genre.member

```text
design.genre.member m=WHOLE [sound=TEXT] [who=TEXT] [look=TEXT] [trim=WHOLE] [tone=WHOLE]
```

A band member: its sound, its chair, its look, its level trim and its tone.

Table: Arguments of design.genre.member

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `m` | whole number | Yes |  |  |  |
| `sound` | string | No |  |  |  |
| `who` | string | No |  |  |  |
| `look` | string | No |  |  |  |
| `trim` | whole number | No |  |  |  |
| `tone` | whole number | No |  |  |  |

See also: [`design.genre.make`](cmd-design-genre.md#design-genre-make), [`design.genre.map`](cmd-design-genre.md#design-genre-map), [`design.genre.motion`](cmd-design-genre.md#design-genre-motion), [`design.genre.must`](cmd-design-genre.md#design-genre-must).

## design.genre.motion

```text
design.genre.motion m=WHOLE type=TEXT low=WHOLE high=WHOLE
```

The insert mix follows this part's filter sweep or level. OFF removes it.

Table: Arguments of design.genre.motion

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `m` | whole number | Yes |  |  |  |
| `type` | string | Yes |  |  |  |
| `low` | whole number | Yes |  |  |  |
| `high` | whole number | Yes |  |  |  |

See also: [`design.genre.map`](cmd-design-genre.md#design-genre-map), [`design.genre.member`](cmd-design-genre.md#design-genre-member), [`design.genre.must`](cmd-design-genre.md#design-genre-must), [`design.genre.name`](cmd-design-genre.md#design-genre-name).

## design.genre.must

```text
design.genre.must role=TEXT [on=TRUE]
```

Always this section.

Table: Arguments of design.genre.must

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `role` | string | Yes |  |  |  |
| `on` | true or false | No |  |  |  |

See also: [`design.genre.member`](cmd-design-genre.md#design-genre-member), [`design.genre.motion`](cmd-design-genre.md#design-genre-motion), [`design.genre.name`](cmd-design-genre.md#design-genre-name), [`design.genre.norep`](cmd-design-genre.md#design-genre-norep).

## design.genre.name

```text
design.genre.name value=TEXT [family=TEXT]
```

The genre's name and its family (none, and it is a family of its own).

Table: Arguments of design.genre.name

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |
| `family` | string | No |  |  |  |

See also: [`design.genre.motion`](cmd-design-genre.md#design-genre-motion), [`design.genre.must`](cmd-design-genre.md#design-genre-must), [`design.genre.norep`](cmd-design-genre.md#design-genre-norep), [`design.genre.note`](cmd-design-genre.md#design-genre-note).

## design.genre.norep

```text
design.genre.norep [on=TRUE]
```

No section twice running.

Table: Arguments of design.genre.norep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `on` | true or false | No |  |  |  |

See also: [`design.genre.must`](cmd-design-genre.md#design-genre-must), [`design.genre.name`](cmd-design-genre.md#design-genre-name), [`design.genre.note`](cmd-design-genre.md#design-genre-note), [`design.genre.notes`](cmd-design-genre.md#design-genre-notes).

## design.genre.note

```text
design.genre.note t=WHOLE step=WHOLE value=TEXT
```

Note, again a rest.

Table: Arguments of design.genre.note

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |
| `step` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`design.genre.name`](cmd-design-genre.md#design-genre-name), [`design.genre.norep`](cmd-design-genre.md#design-genre-norep), [`design.genre.notes`](cmd-design-genre.md#design-genre-notes), [`design.genre.num`](cmd-design-genre.md#design-genre-num).

## design.genre.notes

```text
design.genre.notes value=TEXT
```

Notes.

Table: Arguments of design.genre.notes

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |

See also: [`design.genre.norep`](cmd-design-genre.md#design-genre-norep), [`design.genre.note`](cmd-design-genre.md#design-genre-note), [`design.genre.num`](cmd-design-genre.md#design-genre-num), [`design.genre.open`](cmd-design-genre.md#design-genre-open).

## design.genre.num

```text
design.genre.num f=TEXT value=NUMBER
```

Tempo, swing.

Table: Arguments of design.genre.num

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `f` | string | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`design.genre.note`](cmd-design-genre.md#design-genre-note), [`design.genre.notes`](cmd-design-genre.md#design-genre-notes), [`design.genre.open`](cmd-design-genre.md#design-genre-open), [`design.genre.origin`](cmd-design-genre.md#design-genre-origin).

## design.genre.open

```text
design.genre.open name=TEXT
```

Copy a genre as yours.

Table: Arguments of design.genre.open

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  |  |

See also: [`design.genre.notes`](cmd-design-genre.md#design-genre-notes), [`design.genre.num`](cmd-design-genre.md#design-genre-num), [`design.genre.origin`](cmd-design-genre.md#design-genre-origin), [`design.genre.pick`](cmd-design-genre.md#design-genre-pick).

## design.genre.origin

```text
design.genre.origin year=WHOLE [place=TEXT] [source=TEXT]
```

When and where the genre began, and whose date: stellate common parent.

Table: Arguments of design.genre.origin

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `year` | whole number | Yes |  |  |  |
| `place` | string | No |  |  |  |
| `source` | string | No |  |  |  |

See also: [`design.genre.num`](cmd-design-genre.md#design-genre-num), [`design.genre.open`](cmd-design-genre.md#design-genre-open), [`design.genre.pick`](cmd-design-genre.md#design-genre-pick), [`design.genre.place`](cmd-design-genre.md#design-genre-place).

## design.genre.pick

```text
design.genre.pick f=TEXT value=WHOLE
```

A setting.

Table: Arguments of design.genre.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `f` | string | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`design.genre.open`](cmd-design-genre.md#design-genre-open), [`design.genre.origin`](cmd-design-genre.md#design-genre-origin), [`design.genre.place`](cmd-design-genre.md#design-genre-place), [`design.genre.practice`](cmd-design-genre.md#design-genre-practice).

## design.genre.place

```text
design.genre.place value=TEXT
```

Where it began.

Table: Arguments of design.genre.place

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |

See also: [`design.genre.origin`](cmd-design-genre.md#design-genre-origin), [`design.genre.pick`](cmd-design-genre.md#design-genre-pick), [`design.genre.practice`](cmd-design-genre.md#design-genre-practice), [`design.genre.prog.add`](cmd-design-genre.md#design-genre-prog-add).

## design.genre.practice

```text
design.genre.practice value=WHOLE
```

How the players share space.

Table: Arguments of design.genre.practice

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`design.genre.pick`](cmd-design-genre.md#design-genre-pick), [`design.genre.place`](cmd-design-genre.md#design-genre-place), [`design.genre.prog.add`](cmd-design-genre.md#design-genre-prog-add), [`design.genre.prog.chord`](cmd-design-genre.md#design-genre-prog-chord).

## design.genre.prog.add

```text
design.genre.prog.add [from=WHOLE] [name=TEXT] [value=TEXT] [sec=WHOLE]
```

A copy of this one, ready to change.

Table: Arguments of design.genre.prog.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | whole number | No |  |  |  |
| `name` | string | No |  |  |  |
| `value` | string | No |  |  |  |
| `sec` | whole number | No |  |  |  |

See also: [`design.genre.prog.chord`](cmd-design-genre.md#design-genre-prog-chord), [`design.genre.prog.chordAdd`](cmd-design-genre.md#design-genre-prog-chordadd).

## design.genre.prog.chord

```text
design.genre.prog.chord p=WHOLE i=WHOLE [deg=WHOLE] [q=TEXT] [beats=NUMBER] [drag=TEXT]
```

Its degree, quality and beats.

Table: Arguments of design.genre.prog.chord

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `p` | whole number | Yes |  |  |  |
| `i` | whole number | Yes |  |  |  |
| `deg` | whole number | No |  |  |  |
| `q` | string | No |  |  |  |
| `beats` | number | No |  |  |  |
| `drag` | string | No |  |  |  |

See also: [`design.genre.prog.add`](cmd-design-genre.md#design-genre-prog-add), [`design.genre.prog.chordAdd`](cmd-design-genre.md#design-genre-prog-chordadd), [`design.genre.prog.chordRemove`](cmd-design-genre.md#design-genre-prog-chordremove).

## design.genre.prog.chordAdd

```text
design.genre.prog.chordAdd p=WHOLE [at=WHOLE] [deg=WHOLE]
```

Another chord, like the one before it.

Table: Arguments of design.genre.prog.chordAdd

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `p` | whole number | Yes |  |  |  |
| `at` | whole number | No |  |  |  |
| `deg` | whole number | No |  |  |  |

See also: [`design.genre.prog.add`](cmd-design-genre.md#design-genre-prog-add), [`design.genre.prog.chord`](cmd-design-genre.md#design-genre-prog-chord), [`design.genre.prog.chordRemove`](cmd-design-genre.md#design-genre-prog-chordremove), [`design.genre.prog.remove`](cmd-design-genre.md#design-genre-prog-remove).

## design.genre.prog.chordRemove

```text
design.genre.prog.chordRemove p=WHOLE i=WHOLE
```

The chords after it move up.

Table: Arguments of design.genre.prog.chordRemove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `p` | whole number | Yes |  |  |  |
| `i` | whole number | Yes |  |  |  |

See also: [`design.genre.prog.chord`](cmd-design-genre.md#design-genre-prog-chord), [`design.genre.prog.chordAdd`](cmd-design-genre.md#design-genre-prog-chordadd), [`design.genre.prog.remove`](cmd-design-genre.md#design-genre-prog-remove), [`design.genre.prog.rename`](cmd-design-genre.md#design-genre-prog-rename).

## design.genre.prog.remove

```text
design.genre.prog.remove p=WHOLE
```

Sections playing it go back to their default.

Table: Arguments of design.genre.prog.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `p` | whole number | Yes |  |  |  |

See also: [`design.genre.prog.chordAdd`](cmd-design-genre.md#design-genre-prog-chordadd), [`design.genre.prog.chordRemove`](cmd-design-genre.md#design-genre-prog-chordremove), [`design.genre.prog.rename`](cmd-design-genre.md#design-genre-prog-rename), [`design.genre.prog.set`](cmd-design-genre.md#design-genre-prog-set).

## design.genre.prog.rename

```text
design.genre.prog.rename p=WHOLE value=TEXT
```

Give it another name.

Table: Arguments of design.genre.prog.rename

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `p` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`design.genre.prog.chordRemove`](cmd-design-genre.md#design-genre-prog-chordremove), [`design.genre.prog.remove`](cmd-design-genre.md#design-genre-prog-remove), [`design.genre.prog.set`](cmd-design-genre.md#design-genre-prog-set).

## design.genre.prog.set

```text
design.genre.prog.set p=WHOLE value=TEXT [name=TEXT]
```

Numerals of the mode, a quality after a colon, beats after a star.

Table: Arguments of design.genre.prog.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `p` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |
| `name` | string | No |  |  |  |

See also: [`design.genre.prog.remove`](cmd-design-genre.md#design-genre-prog-remove), [`design.genre.prog.rename`](cmd-design-genre.md#design-genre-prog-rename).

## design.genre.range

```text
design.genre.range f=TEXT value=WHOLE
```

Slowest or fastest tempo.

Table: Arguments of design.genre.range

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `f` | string | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`design.genre.prog.rename`](cmd-design-genre.md#design-genre-prog-rename), [`design.genre.prog.set`](cmd-design-genre.md#design-genre-prog-set), [`design.genre.record`](cmd-design-genre.md#design-genre-record), [`design.genre.redo`](cmd-design-genre.md#design-genre-redo).

## design.genre.record

```text
design.genre.record places=LIST
```

The genres the point passed, in order, a set list in the library.

Table: Arguments of design.genre.record

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `places` | list | Yes |  |  |  |

See also: [`design.genre.prog.set`](cmd-design-genre.md#design-genre-prog-set), [`design.genre.range`](cmd-design-genre.md#design-genre-range), [`design.genre.redo`](cmd-design-genre.md#design-genre-redo), [`design.genre.remove`](cmd-design-genre.md#design-genre-remove).

## design.genre.redo

```text
design.genre.redo
```

The change undone, again.

See also: [`design.genre.range`](cmd-design-genre.md#design-genre-range), [`design.genre.record`](cmd-design-genre.md#design-genre-record), [`design.genre.remove`](cmd-design-genre.md#design-genre-remove), [`design.genre.reseed`](cmd-design-genre.md#design-genre-reseed).

## design.genre.remove

```text
design.genre.remove name=TEXT
```

Delete the genre.

Table: Arguments of design.genre.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  |  |

> **Note:** On the screen this command asks before it acts. In a script it acts at once.

See also: [`design.genre.record`](cmd-design-genre.md#design-genre-record), [`design.genre.redo`](cmd-design-genre.md#design-genre-redo), [`design.genre.reseed`](cmd-design-genre.md#design-genre-reseed), [`design.genre.rows`](cmd-design-genre.md#design-genre-rows).

## design.genre.reseed

```text
design.genre.reseed
```

Another seed, heard.

See also: [`design.genre.redo`](cmd-design-genre.md#design-genre-redo), [`design.genre.remove`](cmd-design-genre.md#design-genre-remove), [`design.genre.rows`](cmd-design-genre.md#design-genre-rows), [`design.genre.rule`](cmd-design-genre.md#design-genre-rule).

## design.genre.rows

```text
design.genre.rows by=WHOLE
```

Lower degrees.

Table: Arguments of design.genre.rows

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `by` | whole number | Yes |  |  |  |

See also: [`design.genre.remove`](cmd-design-genre.md#design-genre-remove), [`design.genre.reseed`](cmd-design-genre.md#design-genre-reseed), [`design.genre.rule`](cmd-design-genre.md#design-genre-rule), [`design.genre.save`](cmd-design-genre.md#design-genre-save).

## design.genre.rule

```text
design.genre.rule f=TEXT value=WHOLE
```

A rule the band plays by: hold, anchor, walk or glue.

Table: Arguments of design.genre.rule

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `f` | string | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`design.genre.reseed`](cmd-design-genre.md#design-genre-reseed), [`design.genre.rows`](cmd-design-genre.md#design-genre-rows), [`design.genre.save`](cmd-design-genre.md#design-genre-save), [`design.genre.score`](cmd-design-genre.md#design-genre-score).

## design.genre.save

```text
design.genre.save value=TEXT
```

Save as yours.

Table: Arguments of design.genre.save

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |

See also: [`design.genre.rows`](cmd-design-genre.md#design-genre-rows), [`design.genre.rule`](cmd-design-genre.md#design-genre-rule), [`design.genre.score`](cmd-design-genre.md#design-genre-score), [`design.genre.script`](cmd-design-genre.md#design-genre-script).

## design.genre.score

```text
design.genre.score value=TEXT
```

Play a printed historical score in place of the genre's own writing.

Table: Arguments of design.genre.score

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |

See also: [`design.genre.rule`](cmd-design-genre.md#design-genre-rule), [`design.genre.save`](cmd-design-genre.md#design-genre-save), [`design.genre.script`](cmd-design-genre.md#design-genre-script), [`design.genre.search`](cmd-design-genre.md#design-genre-search).

## design.genre.script

```text
design.genre.script
```

The genre as SPL.

See also: [`design.genre.save`](cmd-design-genre.md#design-genre-save), [`design.genre.score`](cmd-design-genre.md#design-genre-score), [`design.genre.search`](cmd-design-genre.md#design-genre-search), [`design.genre.sec.add`](cmd-design-genre.md#design-genre-sec-add).

## design.genre.search

```text
design.genre.search value=TEXT
```

Find a genre.

Table: Arguments of design.genre.search

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |

See also: [`design.genre.score`](cmd-design-genre.md#design-genre-score), [`design.genre.script`](cmd-design-genre.md#design-genre-script), [`design.genre.sec.add`](cmd-design-genre.md#design-genre-sec-add), [`design.genre.sec.bars`](cmd-design-genre.md#design-genre-sec-bars).

## design.genre.sec.add

```text
design.genre.sec.add [role=TEXT] [bars=WHOLE] [reps=WHOLE] [keep=WHOLE] [bass=WHOLE] [keys=WHOLE] [lead=WHOLE] [drums=WHOLE]
```

A section at the end.

Table: Arguments of design.genre.sec.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `role` | string | No |  |  |  |
| `bars` | whole number | No |  |  |  |
| `reps` | whole number | No |  |  |  |
| `keep` | whole number | No |  |  |  |
| `bass` | whole number | No |  |  |  |
| `keys` | whole number | No |  |  |  |
| `lead` | whole number | No |  |  |  |
| `drums` | whole number | No |  |  |  |

See also: [`design.genre.sec.bars`](cmd-design-genre.md#design-genre-sec-bars), [`design.genre.sec.beat`](cmd-design-genre.md#design-genre-sec-beat).

## design.genre.sec.bars

```text
design.genre.sec.bars i=WHOLE value=WHOLE
```

Bars.

Table: Arguments of design.genre.sec.bars

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`design.genre.sec.add`](cmd-design-genre.md#design-genre-sec-add), [`design.genre.sec.beat`](cmd-design-genre.md#design-genre-sec-beat), [`design.genre.sec.clear`](cmd-design-genre.md#design-genre-sec-clear).

## design.genre.sec.beat

```text
design.genre.sec.beat i=WHOLE value=WHOLE
```

This section plays it.

Table: Arguments of design.genre.sec.beat

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`design.genre.sec.add`](cmd-design-genre.md#design-genre-sec-add), [`design.genre.sec.bars`](cmd-design-genre.md#design-genre-sec-bars), [`design.genre.sec.clear`](cmd-design-genre.md#design-genre-sec-clear), [`design.genre.sec.copy`](cmd-design-genre.md#design-genre-sec-copy).

## design.genre.sec.clear

```text
design.genre.sec.clear
```

Back to the SONG form.

See also: [`design.genre.sec.bars`](cmd-design-genre.md#design-genre-sec-bars), [`design.genre.sec.beat`](cmd-design-genre.md#design-genre-sec-beat), [`design.genre.sec.copy`](cmd-design-genre.md#design-genre-sec-copy), [`design.genre.sec.fill`](cmd-design-genre.md#design-genre-sec-fill).

## design.genre.sec.copy

```text
design.genre.sec.copy i=WHOLE
```

Another like it, after it.

Table: Arguments of design.genre.sec.copy

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |

See also: [`design.genre.sec.beat`](cmd-design-genre.md#design-genre-sec-beat), [`design.genre.sec.clear`](cmd-design-genre.md#design-genre-sec-clear), [`design.genre.sec.fill`](cmd-design-genre.md#design-genre-sec-fill), [`design.genre.sec.keep`](cmd-design-genre.md#design-genre-sec-keep).

## design.genre.sec.fill

```text
design.genre.sec.fill
```

The SONG form, to change.

See also: [`design.genre.sec.clear`](cmd-design-genre.md#design-genre-sec-clear), [`design.genre.sec.copy`](cmd-design-genre.md#design-genre-sec-copy), [`design.genre.sec.keep`](cmd-design-genre.md#design-genre-sec-keep), [`design.genre.sec.move`](cmd-design-genre.md#design-genre-sec-move).

## design.genre.sec.keep

```text
design.genre.sec.keep i=WHOLE value=WHOLE
```

Chance it plays.

Table: Arguments of design.genre.sec.keep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`design.genre.sec.copy`](cmd-design-genre.md#design-genre-sec-copy), [`design.genre.sec.fill`](cmd-design-genre.md#design-genre-sec-fill), [`design.genre.sec.move`](cmd-design-genre.md#design-genre-sec-move), [`design.genre.sec.parts`](cmd-design-genre.md#design-genre-sec-parts).

## design.genre.sec.move

```text
design.genre.sec.move i=WHOLE by=WHOLE
```

Later.

Table: Arguments of design.genre.sec.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `by` | whole number | Yes |  |  |  |

See also: [`design.genre.sec.fill`](cmd-design-genre.md#design-genre-sec-fill), [`design.genre.sec.keep`](cmd-design-genre.md#design-genre-sec-keep), [`design.genre.sec.parts`](cmd-design-genre.md#design-genre-sec-parts), [`design.genre.sec.pick`](cmd-design-genre.md#design-genre-sec-pick).

## design.genre.sec.parts

```text
design.genre.sec.parts [i=WHOLE] [prog=TEXT] [bass=TEXT] [keys=TEXT] [lead=TEXT] [drums=TEXT]
```

The parts a section plays, by name.

Table: Arguments of design.genre.sec.parts

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | No |  |  |  |
| `prog` | string | No |  |  |  |
| `bass` | string | No |  |  |  |
| `keys` | string | No |  |  |  |
| `lead` | string | No |  |  |  |
| `drums` | string | No |  |  |  |

See also: [`design.genre.sec.keep`](cmd-design-genre.md#design-genre-sec-keep), [`design.genre.sec.move`](cmd-design-genre.md#design-genre-sec-move), [`design.genre.sec.pick`](cmd-design-genre.md#design-genre-sec-pick), [`design.genre.sec.prog`](cmd-design-genre.md#design-genre-sec-prog).

## design.genre.sec.pick

```text
design.genre.sec.pick i=WHOLE
```

Show what it plays.

Table: Arguments of design.genre.sec.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |

See also: [`design.genre.sec.move`](cmd-design-genre.md#design-genre-sec-move), [`design.genre.sec.parts`](cmd-design-genre.md#design-genre-sec-parts), [`design.genre.sec.prog`](cmd-design-genre.md#design-genre-sec-prog), [`design.genre.sec.remove`](cmd-design-genre.md#design-genre-sec-remove).

## design.genre.sec.prog

```text
design.genre.sec.prog i=WHOLE value=WHOLE
```

This section plays it.

Table: Arguments of design.genre.sec.prog

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`design.genre.sec.parts`](cmd-design-genre.md#design-genre-sec-parts), [`design.genre.sec.pick`](cmd-design-genre.md#design-genre-sec-pick), [`design.genre.sec.remove`](cmd-design-genre.md#design-genre-sec-remove), [`design.genre.sec.reps`](cmd-design-genre.md#design-genre-sec-reps).

## design.genre.sec.remove

```text
design.genre.sec.remove i=WHOLE
```

Delete this section.

Table: Arguments of design.genre.sec.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |

See also: [`design.genre.sec.pick`](cmd-design-genre.md#design-genre-sec-pick), [`design.genre.sec.prog`](cmd-design-genre.md#design-genre-sec-prog), [`design.genre.sec.reps`](cmd-design-genre.md#design-genre-sec-reps), [`design.genre.sec.role`](cmd-design-genre.md#design-genre-sec-role).

## design.genre.sec.reps

```text
design.genre.sec.reps i=WHOLE value=WHOLE
```

Times in a row.

Table: Arguments of design.genre.sec.reps

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`design.genre.sec.prog`](cmd-design-genre.md#design-genre-sec-prog), [`design.genre.sec.remove`](cmd-design-genre.md#design-genre-sec-remove), [`design.genre.sec.role`](cmd-design-genre.md#design-genre-sec-role), [`design.genre.sec.size`](cmd-design-genre.md#design-genre-sec-size).

## design.genre.sec.role

```text
design.genre.sec.role i=WHOLE value=WHOLE
```

Section.

Table: Arguments of design.genre.sec.role

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`design.genre.sec.remove`](cmd-design-genre.md#design-genre-sec-remove), [`design.genre.sec.reps`](cmd-design-genre.md#design-genre-sec-reps), [`design.genre.sec.size`](cmd-design-genre.md#design-genre-sec-size), [`design.genre.sec.to`](cmd-design-genre.md#design-genre-sec-to).

## design.genre.sec.size

```text
design.genre.sec.size i=WHOLE bars=WHOLE [drag=TEXT]
```

Drag its end: bars, 0 the genre's.

Table: Arguments of design.genre.sec.size

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `bars` | whole number | Yes |  |  |  |
| `drag` | string | No |  |  |  |

See also: [`design.genre.sec.reps`](cmd-design-genre.md#design-genre-sec-reps), [`design.genre.sec.role`](cmd-design-genre.md#design-genre-sec-role), [`design.genre.sec.to`](cmd-design-genre.md#design-genre-sec-to), [`design.genre.sec.tune`](cmd-design-genre.md#design-genre-sec-tune).

## design.genre.sec.to

```text
design.genre.sec.to i=WHOLE to=WHOLE [drag=TEXT]
```

Drag it along the form.

Table: Arguments of design.genre.sec.to

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `to` | whole number | Yes |  |  |  |
| `drag` | string | No |  |  |  |

See also: [`design.genre.sec.role`](cmd-design-genre.md#design-genre-sec-role), [`design.genre.sec.size`](cmd-design-genre.md#design-genre-sec-size), [`design.genre.sec.tune`](cmd-design-genre.md#design-genre-sec-tune), [`design.genre.sec.use`](cmd-design-genre.md#design-genre-sec-use).

## design.genre.sec.tune

```text
design.genre.sec.tune i=WHOLE c=WHOLE value=WHOLE
```

This section plays it.

Table: Arguments of design.genre.sec.tune

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `c` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`design.genre.sec.size`](cmd-design-genre.md#design-genre-sec-size), [`design.genre.sec.to`](cmd-design-genre.md#design-genre-sec-to), [`design.genre.sec.use`](cmd-design-genre.md#design-genre-sec-use).

## design.genre.sec.use

```text
design.genre.sec.use i=WHOLE t=WHOLE value=WHOLE
```

Any, the theme, or one variation.

Table: Arguments of design.genre.sec.use

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `t` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`design.genre.sec.to`](cmd-design-genre.md#design-genre-sec-to), [`design.genre.sec.tune`](cmd-design-genre.md#design-genre-sec-tune).

## design.genre.seed

```text
design.genre.seed value=WHOLE
```

Same seed, same song.

Table: Arguments of design.genre.seed

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`design.genre.sec.tune`](cmd-design-genre.md#design-genre-sec-tune), [`design.genre.sec.use`](cmd-design-genre.md#design-genre-sec-use), [`design.genre.seq`](cmd-design-genre.md#design-genre-seq), [`design.genre.sound`](cmd-design-genre.md#design-genre-sound).

## design.genre.seq

```text
design.genre.seq t=WHOLE v=WHOLE
```

Open a theme or variation.

Table: Arguments of design.genre.seq

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |
| `v` | whole number | Yes |  |  |  |

See also: [`design.genre.sec.use`](cmd-design-genre.md#design-genre-sec-use), [`design.genre.seed`](cmd-design-genre.md#design-genre-seed), [`design.genre.sound`](cmd-design-genre.md#design-genre-sound), [`design.genre.span`](cmd-design-genre.md#design-genre-span).

## design.genre.sound

```text
design.genre.sound m=WHOLE value=WHOLE
```

A member's sound: the engine, then its preset.

Table: Arguments of design.genre.sound

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `m` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`design.genre.seed`](cmd-design-genre.md#design-genre-seed), [`design.genre.seq`](cmd-design-genre.md#design-genre-seq), [`design.genre.span`](cmd-design-genre.md#design-genre-span), [`design.genre.tags`](cmd-design-genre.md#design-genre-tags).

## design.genre.span

```text
design.genre.span f=TEXT value=WHOLE
```

Shortest song, in bars.

Table: Arguments of design.genre.span

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `f` | string | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`design.genre.seq`](cmd-design-genre.md#design-genre-seq), [`design.genre.sound`](cmd-design-genre.md#design-genre-sound), [`design.genre.tags`](cmd-design-genre.md#design-genre-tags), [`design.genre.take`](cmd-design-genre.md#design-genre-take).

## design.genre.tags

```text
design.genre.tags value=TEXT
```

Tags, commas between.

Table: Arguments of design.genre.tags

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |

See also: [`design.genre.sound`](cmd-design-genre.md#design-genre-sound), [`design.genre.span`](cmd-design-genre.md#design-genre-span), [`design.genre.take`](cmd-design-genre.md#design-genre-take), [`design.genre.tradition`](cmd-design-genre.md#design-genre-tradition).

## design.genre.take

```text
design.genre.take t=WHOLE name=TEXT
```

A pattern of THE LIBRARY.

Table: Arguments of design.genre.take

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |
| `name` | string | Yes |  |  |  |

See also: [`design.genre.span`](cmd-design-genre.md#design-genre-span), [`design.genre.tags`](cmd-design-genre.md#design-genre-tags), [`design.genre.tradition`](cmd-design-genre.md#design-genre-tradition), [`design.genre.tune.add`](cmd-design-genre.md#design-genre-tune-add).

## design.genre.tradition

```text
design.genre.tradition value=TEXT
```

Group related music in the catalogue.

Table: Arguments of design.genre.tradition

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |

See also: [`design.genre.tags`](cmd-design-genre.md#design-genre-tags), [`design.genre.take`](cmd-design-genre.md#design-genre-take), [`design.genre.tune.add`](cmd-design-genre.md#design-genre-tune-add), [`design.genre.tune.cell`](cmd-design-genre.md#design-genre-tune-cell).

## design.genre.tune.add

```text
design.genre.tune.add c=WHOLE [from=WHOLE] [name=TEXT] [value=TEXT] [sec=WHOLE]
```

A copy of this bass theme, ready to change.

Table: Arguments of design.genre.tune.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `c` | whole number | Yes |  |  |  |
| `from` | whole number | No |  |  |  |
| `name` | string | No |  |  |  |
| `value` | string | No |  |  |  |
| `sec` | whole number | No |  |  |  |

See also: [`design.genre.tune.cell`](cmd-design-genre.md#design-genre-tune-cell), [`design.genre.tune.length`](cmd-design-genre.md#design-genre-tune-length).

## design.genre.tune.cell

```text
design.genre.tune.cell c=WHOLE k=WHOLE step=WHOLE value=TEXT [drag=TEXT]
```

Note, drag to paint.

Table: Arguments of design.genre.tune.cell

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `c` | whole number | Yes |  |  |  |
| `k` | whole number | Yes |  |  |  |
| `step` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |
| `drag` | string | No |  |  |  |

See also: [`design.genre.tune.add`](cmd-design-genre.md#design-genre-tune-add), [`design.genre.tune.length`](cmd-design-genre.md#design-genre-tune-length), [`design.genre.tune.remove`](cmd-design-genre.md#design-genre-tune-remove).

## design.genre.tune.length

```text
design.genre.tune.length c=WHOLE k=WHOLE
```

One bar or two, the first bar copied.

Table: Arguments of design.genre.tune.length

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `c` | whole number | Yes |  |  |  |
| `k` | whole number | Yes |  |  |  |

See also: [`design.genre.tune.add`](cmd-design-genre.md#design-genre-tune-add), [`design.genre.tune.cell`](cmd-design-genre.md#design-genre-tune-cell), [`design.genre.tune.remove`](cmd-design-genre.md#design-genre-tune-remove), [`design.genre.tune.rename`](cmd-design-genre.md#design-genre-tune-rename).

## design.genre.tune.remove

```text
design.genre.tune.remove c=WHOLE k=WHOLE
```

Sections playing it go back to the first.

Table: Arguments of design.genre.tune.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `c` | whole number | Yes |  |  |  |
| `k` | whole number | Yes |  |  |  |

See also: [`design.genre.tune.cell`](cmd-design-genre.md#design-genre-tune-cell), [`design.genre.tune.length`](cmd-design-genre.md#design-genre-tune-length), [`design.genre.tune.rename`](cmd-design-genre.md#design-genre-tune-rename), [`design.genre.tune.set`](cmd-design-genre.md#design-genre-tune-set).

## design.genre.tune.rename

```text
design.genre.tune.rename c=WHOLE k=WHOLE value=TEXT
```

Give it another name.

Table: Arguments of design.genre.tune.rename

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `c` | whole number | Yes |  |  |  |
| `k` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`design.genre.tune.length`](cmd-design-genre.md#design-genre-tune-length), [`design.genre.tune.remove`](cmd-design-genre.md#design-genre-tune-remove), [`design.genre.tune.set`](cmd-design-genre.md#design-genre-tune-set).

## design.genre.tune.set

```text
design.genre.tune.set c=WHOLE k=WHOLE value=TEXT [name=TEXT]
```

A step a character: 1-9, a-c, a dot to rest, a dash to hold.

Table: Arguments of design.genre.tune.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `c` | whole number | Yes |  |  |  |
| `k` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |
| `name` | string | No |  |  |  |

See also: [`design.genre.tune.remove`](cmd-design-genre.md#design-genre-tune-remove), [`design.genre.tune.rename`](cmd-design-genre.md#design-genre-tune-rename).

## design.genre.tuning

```text
design.genre.tuning value=WHOLE
```

Tune the whole song using a preset from Chords.

Table: Arguments of design.genre.tuning

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`design.genre.tune.rename`](cmd-design-genre.md#design-genre-tune-rename), [`design.genre.tune.set`](cmd-design-genre.md#design-genre-tune-set), [`design.genre.type`](cmd-design-genre.md#design-genre-type), [`design.genre.undo`](cmd-design-genre.md#design-genre-undo).

## design.genre.type

```text
design.genre.type t=WHOLE value=TEXT
```

Theme as text: 1-9, a-c, . rest, - hold.

Table: Arguments of design.genre.type

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`design.genre.tune.set`](cmd-design-genre.md#design-genre-tune-set), [`design.genre.tuning`](cmd-design-genre.md#design-genre-tuning), [`design.genre.undo`](cmd-design-genre.md#design-genre-undo), [`design.genre.var.add`](cmd-design-genre.md#design-genre-var-add).

## design.genre.undo

```text
design.genre.undo
```

The genre as it was before.

See also: [`design.genre.tuning`](cmd-design-genre.md#design-genre-tuning), [`design.genre.type`](cmd-design-genre.md#design-genre-type), [`design.genre.var.add`](cmd-design-genre.md#design-genre-var-add), [`design.genre.var.kind`](cmd-design-genre.md#design-genre-var-kind).

## design.genre.var.add

```text
design.genre.var.add t=WHOLE kind=TEXT [n=WHOLE] [w=WHOLE] [text=TEXT] [name=TEXT]
```

A variation of the theme.

Table: Arguments of design.genre.var.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |
| `kind` | string | Yes |  |  |  |
| `n` | whole number | No |  |  |  |
| `w` | whole number | No |  |  |  |
| `text` | string | No |  |  |  |
| `name` | string | No |  |  |  |

See also: [`design.genre.var.kind`](cmd-design-genre.md#design-genre-var-kind), [`design.genre.var.n`](cmd-design-genre.md#design-genre-var-n).

## design.genre.var.kind

```text
design.genre.var.kind t=WHOLE v=WHOLE value=WHOLE
```

How it varies.

Table: Arguments of design.genre.var.kind

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |
| `v` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`design.genre.var.add`](cmd-design-genre.md#design-genre-var-add), [`design.genre.var.n`](cmd-design-genre.md#design-genre-var-n), [`design.genre.var.remove`](cmd-design-genre.md#design-genre-var-remove).

## design.genre.var.n

```text
design.genre.var.n t=WHOLE v=WHOLE value=WHOLE
```

Degrees up, steps later, or every how many.

Table: Arguments of design.genre.var.n

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |
| `v` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`design.genre.var.add`](cmd-design-genre.md#design-genre-var-add), [`design.genre.var.kind`](cmd-design-genre.md#design-genre-var-kind), [`design.genre.var.remove`](cmd-design-genre.md#design-genre-var-remove), [`design.genre.var.w`](cmd-design-genre.md#design-genre-var-w).

## design.genre.var.remove

```text
design.genre.var.remove t=WHOLE v=WHOLE
```

Delete this variation.

Table: Arguments of design.genre.var.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |
| `v` | whole number | Yes |  |  |  |

See also: [`design.genre.var.kind`](cmd-design-genre.md#design-genre-var-kind), [`design.genre.var.n`](cmd-design-genre.md#design-genre-var-n), [`design.genre.var.w`](cmd-design-genre.md#design-genre-var-w).

## design.genre.var.w

```text
design.genre.var.w t=WHOLE v=WHOLE value=WHOLE
```

How often, beside the others: 0 never.

Table: Arguments of design.genre.var.w

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |
| `v` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`design.genre.var.n`](cmd-design-genre.md#design-genre-var-n), [`design.genre.var.remove`](cmd-design-genre.md#design-genre-var-remove).

## design.genre.vary

```text
design.genre.vary value=WHOLE
```

Chance a section plays a variation.

Table: Arguments of design.genre.vary

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`design.genre.var.remove`](cmd-design-genre.md#design-genre-var-remove), [`design.genre.var.w`](cmd-design-genre.md#design-genre-var-w), [`design.genre.view`](cmd-design-genre.md#design-genre-view), [`design.genre.wander`](cmd-design-genre.md#design-genre-wander).

## design.genre.view

```text
design.genre.view value=WHOLE
```

The form, and the parts each section plays.

Table: Arguments of design.genre.view

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`design.genre.var.w`](cmd-design-genre.md#design-genre-var-w), [`design.genre.vary`](cmd-design-genre.md#design-genre-vary), [`design.genre.wander`](cmd-design-genre.md#design-genre-wander), [`design.genre.year`](cmd-design-genre.md#design-genre-year).

## design.genre.wander

```text
design.genre.wander [seed=WHOLE]
```

A set list of six genres walked from this one, each the nearest not yet played.

Table: Arguments of design.genre.wander

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `seed` | whole number | No |  |  |  |

See also: [`design.genre.vary`](cmd-design-genre.md#design-genre-vary), [`design.genre.view`](cmd-design-genre.md#design-genre-view), [`design.genre.year`](cmd-design-genre.md#design-genre-year), [`design.genre.zoom`](cmd-design-genre.md#design-genre-zoom).

## design.genre.year

```text
design.genre.year value=WHOLE
```

Year it began.

Table: Arguments of design.genre.year

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`design.genre.view`](cmd-design-genre.md#design-genre-view), [`design.genre.wander`](cmd-design-genre.md#design-genre-wander), [`design.genre.zoom`](cmd-design-genre.md#design-genre-zoom).

## design.genre.zoom

```text
design.genre.zoom value=WHOLE
```

Larger.

Table: Arguments of design.genre.zoom

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`design.genre.wander`](cmd-design-genre.md#design-genre-wander), [`design.genre.year`](cmd-design-genre.md#design-genre-year).
