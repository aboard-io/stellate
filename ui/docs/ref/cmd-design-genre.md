# Genre design commands

<!-- reference -->

The `design.genre` commands write a genre: a sketch from which the band composes whole songs. It holds a tempo, a beat, three themes, chords, players, a form and rules.

Every command here works on the genre that is open, so an example starts with `design.genre.open` or `design.genre.blank`. The genre is a sketch beside the song. The song stays as it is until `design.genre.make` composes a new one, so most examples say that the song does not change. Three **themes** belong to the bass, the keys and the lead. A theme is text with one character for each step. The characters `1` to `9` are degrees of the scale over the chord, and `a` to `c` are one to three degrees below it. A dot is a rest and a dash holds the note. Drums are written the same way with `x` for a hit, `X` for an accent and a dot for a rest, and a letter for each drum: K kick, S snare, C clap, H hat, O open hat, T tom, R rim and B bell. In 4/4 a bar has 16 steps.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`design.genre.bars`](#design-genre-bars) | Sets how many bars the chords of a section take before they repeat. |
| [`design.genre.beat.add`](#design-genre-beat-add) | Adds a bar of drums to the genre. |
| [`design.genre.beat.hit`](#design-genre-beat-hit) | Sets one step of a bar of drums. |
| [`design.genre.beat.remove`](#design-genre-beat-remove) | Deletes a bar of drums. |
| [`design.genre.beat.rename`](#design-genre-beat-rename) | Renames a bar of drums. |
| [`design.genre.beat.set`](#design-genre-beat-set) | Writes a bar of drums as text. |
| [`design.genre.blank`](#design-genre-blank) | Opens a new genre with a plain start: 120 beats a minute, 4/4, a simple beat and three short themes. |
| [`design.genre.cell`](#design-genre-cell) | Sets one step of a theme or of one of its variations. |
| [`design.genre.chords`](#design-genre-chords) | Sets the chords of a section as text, one chord for each bar. |
| [`design.genre.code`](#design-genre-code) | Gives the genre rules of its own as an SPL script, which the band asks while it composes. |
| [`design.genre.codeExample`](#design-genre-codeexample) | Puts a script of example rules into the genre, in place of the one it has. |
| [`design.genre.colour`](#design-genre-colour) | Sets the effects of a player, its slow movement and its place from left to right. |
| [`design.genre.curve`](#design-genre-curve) | Sets how the energy goes from the start of a song to its end. |
| [`design.genre.cycle`](#design-genre-cycle) | Sets the chord of one bar in the chords of a section. |
| [`design.genre.density`](#design-genre-density) | Sets how many hits the drums have in a bar. |
| [`design.genre.dial`](#design-genre-dial) | Sets one habit of a genre's players, such as how often the bass walks or how often a trill comes in, from 0 to 100. |
| [`design.genre.drum`](#design-genre-drum) | Changes one step of the drums in turn: a rest becomes a hit, a hit an accent, and an accent a rest. |
| [`design.genre.drums`](#design-genre-drums) | Sets the whole bar of drums as text. |
| [`design.genre.each`](#design-genre-each) | Sets how often the band makes a new choice between a theme and its variations. |
| [`design.genre.feel`](#design-genre-feel) | Sets the swing that the whole band plays. |
| [`design.genre.field`](#design-genre-field) | Sets any field that a genre's script can have, by its path. |
| [`design.genre.flag`](#design-genre-flag) | Switches a habit of the band on or off. |
| [`design.genre.fromSong`](#design-genre-fromsong) | Makes a genre from the open song: its tempo, its sections, its chords, its melodies and its beats. |
| [`design.genre.hear`](#design-genre-hear) | Composes a song from the genre and plays it, or plays one section over and over. |
| [`design.genre.hearStop`](#design-genre-hearstop) | Stops the playing from `design.genre.hear` and brings the open song back as it was. |
| [`design.genre.hit`](#design-genre-hit) | Sets one step of the drums or of one of their variations. |
| [`design.genre.idiom`](#design-genre-idiom) | Takes the habits of the drummer, the singer, the form and the mix from a genre that comes with STELLATE. |
| [`design.genre.kin`](#design-genre-kin) | Names the genres that are closest to this one. |
| [`design.genre.lane`](#design-genre-lane) | Sets the bar of one drum as text and leaves the other drums alone. |
| [`design.genre.length`](#design-genre-length) | Changes a theme from one bar to two, or back to one. |
| [`design.genre.lift`](#design-genre-lift) | Sets whether the song moves to a higher key at its peak. |
| [`design.genre.listen`](#design-genre-listen) | Plays a theme, the drums or a variation alone, over and over. |
| [`design.genre.make`](#design-genre-make) | Composes a new song from the genre with the present seed, and puts it in place of the open song. |
| [`design.genre.map`](#design-genre-map) | Sets where the genre stands on the map of genres. |
| [`design.genre.member`](#design-genre-member) | Describes a player of the band: the sound, the part, the look on the stage, the level and the tone. |
| [`design.genre.motion`](#design-genre-motion) | Puts an effect on a player whose strength moves with the part, as its filter opens or its level rises. |
| [`design.genre.must`](#design-genre-must) | Makes every song of the genre have a section of this role, or stops that. |
| [`design.genre.name`](#design-genre-name) | Names the genre and the family it belongs to. |
| [`design.genre.norep`](#design-genre-norep) | Stops the same section from playing twice in a row, or allows it again. |
| [`design.genre.note`](#design-genre-note) | Puts a note on one step of a theme. |
| [`design.genre.notes`](#design-genre-notes) | Writes a note about the genre, for the people who use it. |
| [`design.genre.num`](#design-genre-num) | Sets the tempo or the swing of the genre. |
| [`design.genre.open`](#design-genre-open) | Opens a genre to change it. |
| [`design.genre.origin`](#design-genre-origin) | Writes down when and where the genre began, all at once. |
| [`design.genre.pick`](#design-genre-pick) | Sets one of the choices that describe a genre, such as its meter or its scale. |
| [`design.genre.place`](#design-genre-place) | Writes down where the genre began. |
| [`design.genre.practice`](#design-genre-practice) | Chooses how the players make room for each other. |
| [`design.genre.prog.add`](#design-genre-prog-add) | Adds a chord progression to the genre. |
| [`design.genre.prog.chord`](#design-genre-prog-chord) | Changes one chord of a progression: its degree, its kind or its length. |
| [`design.genre.prog.chordAdd`](#design-genre-prog-chordadd) | Adds a chord to a progression, a copy of the chord before it. |
| [`design.genre.prog.chordRemove`](#design-genre-prog-chordremove) | Deletes a chord from a progression. |
| [`design.genre.prog.remove`](#design-genre-prog-remove) | Deletes a chord progression. |
| [`design.genre.prog.rename`](#design-genre-prog-rename) | Renames a chord progression. |
| [`design.genre.prog.set`](#design-genre-prog-set) | Writes the chords of a progression as text. |
| [`design.genre.range`](#design-genre-range) | Sets the slowest or the fastest tempo at which the band plays the genre. |
| [`design.genre.record`](#design-genre-record) | Makes a set list of the genres nearest to a list of places, in the same order. |
| [`design.genre.redo`](#design-genre-redo) | Makes again the change that `design.genre.undo` took back. |
| [`design.genre.remove`](#design-genre-remove) | Deletes a saved genre from this computer. |
| [`design.genre.reseed`](#design-genre-reseed) | Moves on to the next seed and plays the song it gives. |
| [`design.genre.rows`](#design-genre-rows) | Moves the grid of the open theme to show higher or lower degrees. |
| [`design.genre.rule`](#design-genre-rule) | Sets one of the four rules by which the band plays. |
| [`design.genre.save`](#design-genre-save) | Saves the genre on this computer, so that the band can play it in any song. |
| [`design.genre.score`](#design-genre-score) | Makes the genre play a printed score of dice music and not its own themes. |
| [`design.genre.script`](#design-genre-script) | Writes the genre as an SPL script and opens the script editor on it. |
| [`design.genre.search`](#design-genre-search) | Shows only the genres whose names contain some text, in the list on the design page. |
| [`design.genre.sec.add`](#design-genre-sec-add) | Adds a section to the end of the form. |
| [`design.genre.sec.bars`](#design-genre-sec-bars) | Chooses the length of a section from a list of usual lengths. |
| [`design.genre.sec.beat`](#design-genre-sec-beat) | Chooses the bar of drums that a section plays. |
| [`design.genre.sec.clear`](#design-genre-sec-clear) | Deletes all sections, so that the genre uses its ready-made form again. |
| [`design.genre.sec.copy`](#design-genre-sec-copy) | Adds a copy of a section after it. |
| [`design.genre.sec.fill`](#design-genre-sec-fill) | Writes out the ready-made form of the genre as sections, so that each can be changed. |
| [`design.genre.sec.keep`](#design-genre-sec-keep) | Sets how likely it is that a section plays at all. |
| [`design.genre.sec.move`](#design-genre-sec-move) | Moves a section one place earlier or later. |
| [`design.genre.sec.parts`](#design-genre-sec-parts) | Chooses by name everything that a section plays: its chords, its themes and its drums. |
| [`design.genre.sec.pick`](#design-genre-sec-pick) | Selects a section, so that the page shows what it plays. |
| [`design.genre.sec.prog`](#design-genre-sec-prog) | Chooses the chord progression that a section plays. |
| [`design.genre.sec.remove`](#design-genre-sec-remove) | Deletes a section from the form. |
| [`design.genre.sec.reps`](#design-genre-sec-reps) | Sets how many times a section plays in a row. |
| [`design.genre.sec.role`](#design-genre-sec-role) | Sets what a section is for. |
| [`design.genre.sec.size`](#design-genre-sec-size) | Sets the length of a section to any number of bars. |
| [`design.genre.sec.to`](#design-genre-sec-to) | Moves a section to another place in the form. |
| [`design.genre.sec.tune`](#design-genre-sec-tune) | Chooses the theme that a part plays during a section. |
| [`design.genre.sec.use`](#design-genre-sec-use) | Chooses whether a part plays its theme or one of its variations during a section. |
| [`design.genre.seed`](#design-genre-seed) | Sets the number from which the band decides everything that is left to chance. |
| [`design.genre.seq`](#design-genre-seq) | Opens a theme, the drums or one of their variations on the design page. |
| [`design.genre.sound`](#design-genre-sound) | Chooses the sound of a player from the sounds that the genres of STELLATE use for it. |
| [`design.genre.span`](#design-genre-span) | Sets the shortest or the longest song that the genre makes. |
| [`design.genre.tags`](#design-genre-tags) | Sets words by which the genre can be found. |
| [`design.genre.take`](#design-genre-take) | Copies a pattern of the library into the genre, as its drums or as a theme. |
| [`design.genre.tradition`](#design-genre-tradition) | Groups the genre with related music in the list of genres. |
| [`design.genre.tune.add`](#design-genre-tune-add) | Adds a theme for the bass, the keys or the lead. |
| [`design.genre.tune.cell`](#design-genre-tune-cell) | Sets one step of a theme. |
| [`design.genre.tune.length`](#design-genre-tune-length) | Changes a theme from one bar to two, or back to one. |
| [`design.genre.tune.remove`](#design-genre-tune-remove) | Deletes a theme. |
| [`design.genre.tune.rename`](#design-genre-tune-rename) | Renames a theme. |
| [`design.genre.tune.set`](#design-genre-tune-set) | Writes a theme of the bass, the keys or the lead as text. |
| [`design.genre.tuning`](#design-genre-tuning) | Chooses the tuning of the songs in this genre. |
| [`design.genre.type`](#design-genre-type) | Sets a whole theme as text. |
| [`design.genre.undo`](#design-genre-undo) | Takes back the last change to the genre. |
| [`design.genre.var.add`](#design-genre-var-add) | Adds a variation of a theme or of the drums. |
| [`design.genre.var.kind`](#design-genre-var-kind) | Changes how a variation is made from its theme. |
| [`design.genre.var.n`](#design-genre-var-n) | Sets the amount of a variation. |
| [`design.genre.var.remove`](#design-genre-var-remove) | Deletes a variation. |
| [`design.genre.var.w`](#design-genre-var-w) | Sets how often the band chooses a variation beside the other variations of the part. |
| [`design.genre.vary`](#design-genre-vary) | Sets how likely it is that the band plays a variation and not the original. |
| [`design.genre.view`](#design-genre-view) | Chooses the part of the genre that the design page shows. |
| [`design.genre.wander`](#design-genre-wander) | Makes a set list of six genres that starts near this one. |
| [`design.genre.year`](#design-genre-year) | Writes down the year in which the genre began. |
| [`design.genre.zoom`](#design-genre-zoom) | Draws the steps of the open theme one size larger or smaller. |

## design.genre.bars

```text
design.genre.bars section=WHOLE value=WHOLE
```

Sets how many bars the chords of a section take before they repeat.

Table: Arguments of design.genre.bars

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section: 0 verse, 1 chorus or 2 bridge. |
| `value` | whole number | Yes |  |  | 0 for 2 bars, 1 for 4 bars or 2 for 8 bars. |

```spl alone
design.genre.blank
design.genre.bars section=0 value=2
```

The song does not change.

See also: [`design.genre.chords`](cmd-design-genre.md#design-genre-chords), [`design.genre.cycle`](cmd-design-genre.md#design-genre-cycle).

## design.genre.beat.add

```text
design.genre.beat.add [from=WHOLE] [name=TEXT] [value=TEXT] [section=WHOLE]
```

Adds a bar of drums to the genre. A genre holds up to 16 of them, and sections choose between them.

Table: Arguments of design.genre.beat.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | whole number | No |  |  | The bar to copy, counted from 0. Left out, the one the selected section plays. |
| `name` | string | No |  |  | The name, up to 16 characters. Left out, the next free letter. |
| `value` | string | No |  |  | The drums as text, as in `design.genre.drums`. Left out, a copy of `from`. |
| `section` | whole number | No |  |  | The section that plays it from now on, counted from 0. Left out, none. |

```spl alone
design.genre.blank
design.genre.beat.add name="HALF" value="Kx....... S........x......."
```

The song does not change.

See also: [`design.genre.beat.set`](cmd-design-genre.md#design-genre-beat-set), [`design.genre.sec.beat`](cmd-design-genre.md#design-genre-sec-beat), [`design.genre.drums`](cmd-design-genre.md#design-genre-drums).

## design.genre.beat.hit

```text
design.genre.beat.hit beat=WHOLE lane=TEXT step=WHOLE value=TEXT [drag=TEXT]
```

Sets one step of a bar of drums.

Table: Arguments of design.genre.beat.hit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `beat` | whole number | Yes |  |  | The bar, counted from 0. |
| `lane` | string | Yes |  |  | The drum: "K" kick, "S" snare, "C" clap, "H" hat, "O" open hat, "T" tom, "R" rim or "B" bell. |
| `step` | whole number | Yes |  |  | The step, counted from 0 at the start of the bar. |
| `value` | string | Yes |  |  | "x" for a hit, "X" for an accent or "." for a rest. |
| `drag` | string | No |  |  | A name for one movement of the mouse. Changes with the same name are undone together. Left out, each change is undone alone. |

```spl alone
design.genre.blank
design.genre.beat.hit beat=0 lane="C" step=12 value="X"
```

The song does not change.

See also: [`design.genre.beat.set`](cmd-design-genre.md#design-genre-beat-set), [`design.genre.hit`](cmd-design-genre.md#design-genre-hit).

## design.genre.beat.remove

```text
design.genre.beat.remove beat=WHOLE
```

Deletes a bar of drums. Sections that played it go back to the first bar.

Table: Arguments of design.genre.beat.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `beat` | whole number | Yes |  |  | The bar, counted from 0. |

Needs: a genre with two bars of drums or more.

```spl alone
design.genre.blank
design.genre.beat.add name="HALF" value="Kx....... S........x......."
design.genre.beat.remove beat=1
```

The song does not change.

See also: [`design.genre.beat.add`](cmd-design-genre.md#design-genre-beat-add).

## design.genre.beat.rename

```text
design.genre.beat.rename beat=WHOLE value=TEXT
```

Renames a bar of drums.

Table: Arguments of design.genre.beat.rename

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `beat` | whole number | Yes |  |  | The bar, counted from 0. |
| `value` | string | Yes |  |  | The name, up to 16 characters. A number is added when another bar has the name. |

```spl alone
design.genre.blank
design.genre.beat.rename beat=0 value="STRAIGHT"
```

The song does not change.

See also: [`design.genre.beat.set`](cmd-design-genre.md#design-genre-beat-set).

## design.genre.beat.set

```text
design.genre.beat.set beat=WHOLE value=TEXT [name=TEXT]
```

Writes a bar of drums as text.

Table: Arguments of design.genre.beat.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `beat` | whole number | Yes |  |  | The bar, counted from 0. One place past the last adds a new one. |
| `value` | string | Yes |  |  | The letter of each drum followed by its steps. |
| `name` | string | No |  |  | A new name, up to 16 characters. Left out, the name stays. |

```spl alone
design.genre.blank
design.genre.beat.set beat=0 value="K x.....x.x..... S ....x.......x..."
```

The song does not change.

See also: [`design.genre.beat.hit`](cmd-design-genre.md#design-genre-beat-hit), [`design.genre.beat.add`](cmd-design-genre.md#design-genre-beat-add), [`design.genre.drums`](cmd-design-genre.md#design-genre-drums).

## design.genre.blank

```text
design.genre.blank
```

Opens a new genre with a plain start: 120 beats a minute, 4/4, a simple beat and three short themes.

```spl alone
design.genre.blank
```

The song does not change.

See also: [`design.genre.open`](cmd-design-genre.md#design-genre-open), [`design.genre.name`](cmd-design-genre.md#design-genre-name), [`design.genre.drums`](cmd-design-genre.md#design-genre-drums).

## design.genre.cell

```text
design.genre.cell track=WHOLE variation=WHOLE step=WHOLE value=TEXT
```

Sets one step of a theme or of one of its variations.

Table: Arguments of design.genre.cell

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The part: 0 bass, 1 keys or 2 lead. |
| `variation` | whole number | Yes |  |  | 0 for the theme itself, 1 for its first variation, 2 for its second, and so on. |
| `step` | whole number | Yes |  |  | The step, counted from 0 at the start of the bar. |
| `value` | string | Yes |  |  | A degree from "1" to "9", "a", "b" or "c", or "." for a rest or "-" to hold. |

> **Note:** A variation that is changed by hand becomes a pattern of its own and no longer follows the theme.

```spl alone
design.genre.blank
design.genre.cell track=2 variation=0 step=8 value="5"
```

The song does not change.

See also: [`design.genre.note`](cmd-design-genre.md#design-genre-note), [`design.genre.hit`](cmd-design-genre.md#design-genre-hit), [`design.genre.var.add`](cmd-design-genre.md#design-genre-var-add).

## design.genre.chords

```text
design.genre.chords section=WHOLE value=TEXT [name=TEXT]
```

Sets the chords of a section as text, one chord for each bar.

Table: Arguments of design.genre.chords

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section: 0 verse, 1 chorus or 2 bridge. |
| `value` | string | Yes |  |  | From 1 to 16 chords as numerals of the scale, such as "II V I VI". |
| `name` | string | No |  |  | A name for the chords. Left out, none. |

```spl alone
design.genre.blank
design.genre.chords section=1 value="I V VI IV"
```

The song does not change.

See also: [`design.genre.cycle`](cmd-design-genre.md#design-genre-cycle), [`design.genre.prog.set`](cmd-design-genre.md#design-genre-prog-set).

## design.genre.code

```text
design.genre.code value=TEXT
```

Gives the genre rules of its own as an SPL script, which the band asks while it composes.

Table: Arguments of design.genre.code

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The script, up to 8000 characters. An empty string removes it. |

```spl alone
design.genre.blank
design.genre.code value="def variation(part, section, bar, now)\n  return now\nend"
```

The song does not change.

See also: [`design.genre.codeExample`](cmd-design-genre.md#design-genre-codeexample), [`design.genre.view`](cmd-design-genre.md#design-genre-view).

## design.genre.codeExample

```text
design.genre.codeExample [river=TRUE]
```

Puts a script of example rules into the genre, in place of the one it has.

Table: Arguments of design.genre.codeExample

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `river` | true or false | No |  |  | `true` loads the rules of the piece River, which are longer. Left out, a short example. |

```spl alone
design.genre.blank
design.genre.codeExample
```

The song does not change.

See also: [`design.genre.code`](cmd-design-genre.md#design-genre-code).

## design.genre.colour

```text
design.genre.colour member=WHOLE insert=TEXT amount=WHOLE mix=WHOLE chorus=WHOLE delay=WHOLE reverb=WHOLE lfo=TEXT depth=WHOLE sync=TEXT pan=WHOLE
```

Sets the effects of a player, its slow movement and its place from left to right. All of them are set together.

Table: Arguments of design.genre.colour

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `member` | whole number | Yes |  |  | The player: 0 drums, 1 bass, 2 keys or 3 lead. |
| `insert` | string | Yes |  |  | "OFF", "SOFT", "HARD", "FUZZ", "CRUSH", "CHOR", "PHASR" or "FLANG". |
| `amount` | whole number | Yes | 0 to 100 |  | The strength of that effect. |
| `mix` | whole number | Yes | 0 to 100 |  | How much of that effect is heard. |
| `chorus` | whole number | Yes | 0 to 127 |  | How much is sent to the chorus. |
| `delay` | whole number | Yes | 0 to 127 |  | How much is sent to the delay. |
| `reverb` | whole number | Yes | 0 to 127 |  | How much is sent to the reverb. |
| `lfo` | string | Yes |  |  | The movement: "NONE", "TREM" of the level, "WOB" of the filter or "VIB" of the pitch. |
| `depth` | whole number | Yes | 0 to 100 |  | How strong the movement is. |
| `sync` | string | Yes |  |  | The speed of the movement: "FREE", "8", "4", "2" or "1" for a note length, "2BAR" or "4BAR". |
| `pan` | whole number | Yes | -64 to 64 |  | The place, from -64 at the left to 64 at the right. |

```spl alone
design.genre.blank
design.genre.colour member=2 insert="CHOR" amount=40 mix=50 chorus=20 delay=10 reverb=30 lfo="TREM" depth=15 sync="4" pan=-20
```

The song does not change.

See also: [`design.genre.member`](cmd-design-genre.md#design-genre-member), [`design.genre.motion`](cmd-design-genre.md#design-genre-motion).

## design.genre.curve

```text
design.genre.curve value=WHOLE
```

Sets how the energy goes from the start of a song to its end.

Table: Arguments of design.genre.curve

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 0 AUTO as the form does, 1 RISE, 2 FALL, 3 ARC up and down again, 4 WAVE or 5 FLAT. |

```spl alone
design.genre.blank
design.genre.curve value=3
```

The song does not change.

See also: [`design.genre.lift`](cmd-design-genre.md#design-genre-lift), [`design.genre.pick`](cmd-design-genre.md#design-genre-pick).

## design.genre.cycle

```text
design.genre.cycle section=WHOLE bar=WHOLE value=WHOLE
```

Sets the chord of one bar in the chords of a section.

Table: Arguments of design.genre.cycle

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section: 0 verse, 1 chorus or 2 bridge. |
| `bar` | whole number | Yes |  |  | The bar of the chords, counted from 0. |
| `value` | whole number | Yes | 0 to 6 |  | The degree of the scale that the chord stands on, counted from 0: 0 is `I`, 3 is `IV` and 4 is `V`. |

```spl alone
design.genre.blank
design.genre.cycle section=0 bar=3 value=4
```

The song does not change.

See also: [`design.genre.chords`](cmd-design-genre.md#design-genre-chords), [`design.genre.bars`](cmd-design-genre.md#design-genre-bars), [`design.genre.prog.chord`](cmd-design-genre.md#design-genre-prog-chord).

## design.genre.density

```text
design.genre.density value=WHOLE
```

Sets how many hits the drums have in a bar. The weakest hits go first, and new hits fill the strongest places first.

Table: Arguments of design.genre.density

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 48 |  | The number of hits. |

```spl alone
design.genre.open name="HOUSE"
design.genre.density value=10
```

The song does not change.

See also: [`design.genre.drums`](cmd-design-genre.md#design-genre-drums), [`design.genre.drum`](cmd-design-genre.md#design-genre-drum).

## design.genre.dial

```text
design.genre.dial name=TEXT value=WHOLE
```

Sets one habit of a genre's players, such as how often the bass walks or how often a trill comes in, from 0 to 100. At its usual value the dial is left out of the genre.

Table: Arguments of design.genre.dial

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The name of the dial, such as "trills", "walking", "fills" or "ghosts". |
| `value` | whole number | Yes |  |  | 0 for never, 100 for as much as it can. |

```spl alone
design.genre.dial name="trills" value=40
```

The song does not change.

See also: [`design.genre.open`](cmd-design-genre.md#design-genre-open), [`design.genre.save`](cmd-design-genre.md#design-genre-save).

## design.genre.drum

```text
design.genre.drum lane=TEXT step=WHOLE
```

Changes one step of the drums in turn: a rest becomes a hit, a hit an accent, and an accent a rest.

Table: Arguments of design.genre.drum

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `lane` | string | Yes |  |  | The drum: "K" kick, "S" snare, "C" clap, "H" hat, "O" open hat, "T" tom, "R" rim or "B" bell. |
| `step` | whole number | Yes |  |  | The step, counted from 0 at the start of the bar. |

```spl alone
design.genre.open name="HOUSE"
design.genre.drum lane="C" step=12
```

The song does not change.

See also: [`design.genre.hit`](cmd-design-genre.md#design-genre-hit), [`design.genre.lane`](cmd-design-genre.md#design-genre-lane), [`design.genre.drums`](cmd-design-genre.md#design-genre-drums).

## design.genre.drums

```text
design.genre.drums value=TEXT
```

Sets the whole bar of drums as text.

Table: Arguments of design.genre.drums

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The letter of each drum followed by its steps. A drum that is left out is silent, and an empty string clears the bar. |

```spl alone
design.genre.blank
design.genre.drums value="Kx...x...x...x... S....x.......x... H..x...x...x...x."
```

The song does not change.

See also: [`design.genre.lane`](cmd-design-genre.md#design-genre-lane), [`design.genre.drum`](cmd-design-genre.md#design-genre-drum), [`design.genre.beat.set`](cmd-design-genre.md#design-genre-beat-set).

## design.genre.each

```text
design.genre.each value=WHOLE
```

Sets how often the band makes a new choice between a theme and its variations.

Table: Arguments of design.genre.each

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 0 every section, 1 every bar, 2 every two bars or 3 every four bars. |

```spl alone
design.genre.blank
design.genre.each value=3
```

The song does not change.

See also: [`design.genre.vary`](cmd-design-genre.md#design-genre-vary), [`design.genre.var.w`](cmd-design-genre.md#design-genre-var-w).

## design.genre.feel

```text
design.genre.feel swing=WHOLE on=WHOLE
```

Sets the swing that the whole band plays.

Table: Arguments of design.genre.feel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `swing` | whole number | Yes |  |  | The swing in percent. 50 is even, and 66 is close to a triplet. |
| `on` | whole number | Yes |  |  | The notes that swing: 8 for eighth notes, or 16 for sixteenth notes. |

```spl alone
design.genre.blank
design.genre.feel swing=62 on=16
```

The song does not change.

See also: [`design.genre.num`](cmd-design-genre.md#design-genre-num).

## design.genre.field

```text
design.genre.field path=TEXT value=ANY
```

Sets any field that a genre's script can have, by its path. With no value, the field goes back to its usual state.

Table: Arguments of design.genre.field

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `path` | string | Yes |  |  | The field: the part of the script, a dot, and the name, such as "lead.chop", "bass.loop" or "chords.opens". |
| `value` | any value | Yes |  |  | What to put there, as the script has it: a number, a text, or true and false. Leave it out to take the field away. |

```spl alone
design.genre.open name="HOUSE"
design.genre.field path="lead.chop" value="often"
```

The song does not change.

See also: [`design.genre.open`](cmd-design-genre.md#design-genre-open), [`design.genre.dial`](cmd-design-genre.md#design-genre-dial), [`design.genre.save`](cmd-design-genre.md#design-genre-save).

## design.genre.flag

```text
design.genre.flag name=TEXT [on=TRUE]
```

Switches a habit of the band on or off.

Table: Arguments of design.genre.flag

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | "ACID", "HARM", "HUMAN", "LOCK", "SQUARE", "LEADGTR", "LEAN", "SPLIT", "NOKIT", "TREM" or "ROLLS". |
| `on` | true or false | No |  |  | `true` for on or `false` for off. Left out, it changes to the other. |

> **Note:** "ACID" adds slides and accents to the bass. "HARM" adds a second voice to the lead in choruses. "HUMAN" plays a little early or late. "TREM" repeats long notes of the lead quickly, and "ROLLS" adds drum rolls at the end of a bar.

> **Note:** "NOKIT" leaves the drums out. "SQUARE" keeps every section at its full length. "SPLIT" puts another chord before some V chords. "LEADGTR" gives the lead to a guitar. "LOCK" adds steady hats when the bass plays few notes. "LEAN" lets some bars end on a chord that leads to the next.

```spl alone
design.genre.blank
design.genre.flag name="HUMAN" on=true
```

The song does not change.

See also: [`design.genre.rule`](cmd-design-genre.md#design-genre-rule), [`design.genre.practice`](cmd-design-genre.md#design-genre-practice).

## design.genre.fromSong

```text
design.genre.fromSong [show=TRUE]
```

Makes a genre from the open song: its tempo, its sections, its chords, its melodies and its beats. The band can then compose new songs like it.

Table: Arguments of design.genre.fromSong

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `show` | true or false | No |  |  | `true` also opens the design page. Left out, the page stays as it is. |

```spl alone
design.genre.fromSong show=true
```

The song does not change.

See also: [`design.genre.open`](cmd-design-genre.md#design-genre-open), [`design.genre.save`](cmd-design-genre.md#design-genre-save), [`design.genre.make`](cmd-design-genre.md#design-genre-make).

## design.genre.hear

```text
design.genre.hear [section=WHOLE]
```

Composes a song from the genre and plays it, or plays one section over and over. The same command stops it, and the open song comes back as it was.

Table: Arguments of design.genre.hear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | No |  |  | The section, counted from 0. Left out, the whole song. |

```spl alone
design.genre.open name="HOUSE"
design.genre.hear
design.genre.hear
```

```result
song.name: changed
song.bpm: changed
song.swing: changed
song.key: changed
and 40 more changes
```

See also: [`design.genre.hearStop`](cmd-design-genre.md#design-genre-hearstop), [`design.genre.make`](cmd-design-genre.md#design-genre-make), [`design.genre.reseed`](cmd-design-genre.md#design-genre-reseed).

## design.genre.hearStop

```text
design.genre.hearStop
```

Stops the playing from `design.genre.hear` and brings the open song back as it was.

Needs: a genre that is being heard.

```spl alone
design.genre.open name="HOUSE"
design.genre.hear
design.genre.hearStop
```

```result
song.name: changed
song.bpm: changed
song.swing: changed
song.key: changed
and 40 more changes
```

See also: [`design.genre.hear`](cmd-design-genre.md#design-genre-hear).

## design.genre.hit

```text
design.genre.hit variation=WHOLE lane=TEXT step=WHOLE value=TEXT
```

Sets one step of the drums or of one of their variations.

Table: Arguments of design.genre.hit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `variation` | whole number | Yes |  |  | 0 for the drums themselves, 1 for their first variation, 2 for the second, and so on. |
| `lane` | string | Yes |  |  | The drum: "K" kick, "S" snare, "C" clap, "H" hat, "O" open hat, "T" tom, "R" rim or "B" bell. |
| `step` | whole number | Yes |  |  | The step, counted from 0 at the start of the bar. |
| `value` | string | Yes |  |  | "x" for a hit, "X" for an accent or "." for a rest. |

```spl alone
design.genre.blank
design.genre.hit variation=0 lane="K" step=14 value="x"
```

The song does not change.

See also: [`design.genre.drum`](cmd-design-genre.md#design-genre-drum), [`design.genre.cell`](cmd-design-genre.md#design-genre-cell), [`design.genre.beat.hit`](cmd-design-genre.md#design-genre-beat-hit).

## design.genre.idiom

```text
design.genre.idiom value=TEXT
```

Takes the habits of the drummer, the singer, the form and the mix from a genre that comes with STELLATE.

Table: Arguments of design.genre.idiom

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The name of the genre, such as "HOUSE". |

```spl alone
design.genre.blank
design.genre.idiom value="HOUSE"
```

The song does not change.

See also: [`design.genre.open`](cmd-design-genre.md#design-genre-open).

## design.genre.kin

```text
design.genre.kin value=TEXT
```

Names the genres that are closest to this one.

Table: Arguments of design.genre.kin

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | Up to 64 names with commas between them. An empty string removes them all. |

```spl alone
design.genre.blank
design.genre.kin value="HOUSE, DISCO"
```

The song does not change.

See also: [`design.genre.map`](cmd-design-genre.md#design-genre-map), [`design.genre.tradition`](cmd-design-genre.md#design-genre-tradition).

## design.genre.lane

```text
design.genre.lane lane=TEXT value=TEXT
```

Sets the bar of one drum as text and leaves the other drums alone.

Table: Arguments of design.genre.lane

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `lane` | string | Yes |  |  | The drum: "K" kick, "S" snare, "C" clap, "H" hat, "O" open hat, "T" tom, "R" rim or "B" bell. |
| `value` | string | Yes |  |  | One character for each step: "x", "X" or ".". An empty string silences the drum. |

```spl alone
design.genre.blank
design.genre.lane lane="O" value="..x...x...x...x."
```

The song does not change.

See also: [`design.genre.drums`](cmd-design-genre.md#design-genre-drums), [`design.genre.drum`](cmd-design-genre.md#design-genre-drum).

## design.genre.length

```text
design.genre.length track=WHOLE
```

Changes a theme from one bar to two, or back to one. Two bars start as the same bar twice.

Table: Arguments of design.genre.length

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The part: 0 bass, 1 keys or 2 lead. |

```spl alone
design.genre.open name="HOUSE"
design.genre.length track=2
```

The song does not change.

See also: [`design.genre.type`](cmd-design-genre.md#design-genre-type), [`design.genre.tune.length`](cmd-design-genre.md#design-genre-tune-length).

## design.genre.lift

```text
design.genre.lift value=WHOLE
```

Sets whether the song moves to a higher key at its peak.

Table: Arguments of design.genre.lift

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 0 AUTO as the form does, 1 never, 2 up one semitone, 3 up two or 4 up three. |

```spl alone
design.genre.blank
design.genre.lift value=2
```

The song does not change.

See also: [`design.genre.curve`](cmd-design-genre.md#design-genre-curve).

## design.genre.listen

```text
design.genre.listen track=WHOLE variation=WHOLE
```

Plays a theme, the drums or a variation alone, over and over.

Table: Arguments of design.genre.listen

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The part: 0 bass, 1 keys, 2 lead or 3 drums. |
| `variation` | whole number | Yes |  |  | 0 for the theme itself, 1 for its first variation, 2 for its second, and so on. |

```spl alone
design.genre.open name="HOUSE"
design.genre.listen track=3 variation=0
```

The song does not change.

See also: [`design.genre.hear`](cmd-design-genre.md#design-genre-hear), [`design.genre.seq`](cmd-design-genre.md#design-genre-seq).

## design.genre.make

```text
design.genre.make
```

Composes a new song from the genre with the present seed, and puts it in place of the open song.

> **Note:** On the screen this command asks before it acts. In a script it acts at once.

> **Note:** `edit.undo` brings the old song back.

```spl alone
design.genre.open name="HOUSE"
design.genre.seed value=303
design.genre.make
```

```result
song.name: was "UNTITLED", now "HOUSE MINE 3"
song.bpm: was 120, now 127
song.swing: was 50, now 55
song.scale: was "MINOR", now "DORIAN"
and 39 more changes
```

See also: [`design.genre.hear`](cmd-design-genre.md#design-genre-hear), [`design.genre.seed`](cmd-design-genre.md#design-genre-seed), [`band.newSong`](cmd-band.md#band-newsong).

## design.genre.map

```text
design.genre.map x=NUMBER y=NUMBER [placed=TEXT]
```

Sets where the genre stands on the map of genres.

Table: Arguments of design.genre.map

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `x` | number | Yes | 0 to 1 |  | The place from left to right. |
| `y` | number | Yes | 0 to 1 |  | The place from bottom to top. |
| `placed` | string | No |  |  | A word for how the place was found. Left out, "map". |

```spl alone
design.genre.blank
design.genre.map x=0.4 y=0.7
```

The song does not change.

See also: [`design.genre.kin`](cmd-design-genre.md#design-genre-kin), [`design.genre.tradition`](cmd-design-genre.md#design-genre-tradition).

## design.genre.member

```text
design.genre.member member=WHOLE [sound=TEXT] [who=TEXT] [look=TEXT] [trim=WHOLE] [tone=WHOLE]
```

Describes a player of the band: the sound, the part, the look on the stage, the level and the tone.

Table: Arguments of design.genre.member

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `member` | whole number | Yes |  |  | The player: 0 drums, 1 bass, 2 keys or 3 lead. |
| `sound` | string | No |  |  | The sound, as an engine and a preset such as "FM6:ORGAN", or as "PATCH:" and the name of a patch. Left out, it stays. |
| `who` | string | No |  |  | The name of the part, such as "BASS". The drummer has none. Left out, it stays. |
| `look` | string | No |  |  | The instrument the player is drawn with, for the keys and the lead. Left out, it stays. |
| `trim` | whole number | No | -60 to 60 |  | A change to the level in half decibels, so -8 is 4 dB softer. Left out, it stays. |
| `tone` | whole number | No | 0 to 3 |  | How dark the player sounds, from 0 open to 3 darkest. Left out, it stays. |

```spl alone
design.genre.blank
design.genre.member member=2 sound="FM6:ORGAN" trim=-8
```

The song does not change.

See also: [`design.genre.sound`](cmd-design-genre.md#design-genre-sound), [`design.genre.colour`](cmd-design-genre.md#design-genre-colour), [`design.genre.motion`](cmd-design-genre.md#design-genre-motion).

## design.genre.motion

```text
design.genre.motion member=WHOLE type=TEXT low=WHOLE high=WHOLE
```

Puts an effect on a player whose strength moves with the part, as its filter opens or its level rises.

Table: Arguments of design.genre.motion

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `member` | whole number | Yes |  |  | The player: 0 drums, 1 bass, 2 keys or 3 lead. |
| `type` | string | Yes |  |  | The effect by name, such as "BBD". "OFF" removes it. |
| `low` | whole number | Yes | 0 to 100 |  | How much of the effect is mixed in when the part is at its lowest. |
| `high` | whole number | Yes | 0 to 100 |  | How much of the effect is mixed in when the part is at its highest. |

```spl alone
design.genre.blank
design.genre.motion member=2 type="DELAYLAB" low=8 high=24
```

The song does not change.

See also: [`design.genre.colour`](cmd-design-genre.md#design-genre-colour), [`design.genre.member`](cmd-design-genre.md#design-genre-member).

## design.genre.must

```text
design.genre.must role=TEXT [on=TRUE]
```

Makes every song of the genre have a section of this role, or stops that.

Table: Arguments of design.genre.must

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `role` | string | Yes |  |  | The role, in capitals, as in `design.genre.sec.add`. |
| `on` | true or false | No |  |  | `true` for on or `false` for off. Left out, it changes to the other. |

```spl alone
design.genre.blank
design.genre.must role="BRIDGE" on=true
```

The song does not change.

See also: [`design.genre.sec.keep`](cmd-design-genre.md#design-genre-sec-keep), [`design.genre.norep`](cmd-design-genre.md#design-genre-norep).

## design.genre.name

```text
design.genre.name value=TEXT [family=TEXT]
```

Names the genre and the family it belongs to.

Table: Arguments of design.genre.name

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The name, up to 24 characters. It turns into capitals. |
| `family` | string | No |  |  | The family, up to 24 characters. Left out, the genre is a family of its own. |

```spl alone
design.genre.blank
design.genre.name value="HARBOR HOUSE" family="HOUSE"
```

The song does not change.

See also: [`design.genre.save`](cmd-design-genre.md#design-genre-save), [`design.genre.tradition`](cmd-design-genre.md#design-genre-tradition).

## design.genre.norep

```text
design.genre.norep [on=TRUE]
```

Stops the same section from playing twice in a row, or allows it again.

Table: Arguments of design.genre.norep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `on` | true or false | No |  |  | `true` stops it and `false` allows it. Left out, it changes to the other. |

```spl alone
design.genre.blank
design.genre.norep on=true
```

The song does not change.

See also: [`design.genre.must`](cmd-design-genre.md#design-genre-must), [`design.genre.sec.reps`](cmd-design-genre.md#design-genre-sec-reps).

## design.genre.note

```text
design.genre.note track=WHOLE step=WHOLE value=TEXT
```

Puts a note on one step of a theme. The same note given again makes the step a rest.

Table: Arguments of design.genre.note

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The part: 0 bass, 1 keys or 2 lead. |
| `step` | whole number | Yes |  |  | The step, counted from 0 at the start of the bar. |
| `value` | string | Yes |  |  | A degree from "1" to "9", "a", "b" or "c", or "." for a rest or "-" to hold. |

```spl alone
design.genre.open name="HOUSE"
design.genre.note track=0 step=0 value="1"
```

The song does not change.

See also: [`design.genre.cell`](cmd-design-genre.md#design-genre-cell), [`design.genre.type`](cmd-design-genre.md#design-genre-type).

## design.genre.notes

```text
design.genre.notes value=TEXT
```

Writes a note about the genre, for the people who use it.

Table: Arguments of design.genre.notes

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The note, up to 400 characters. An empty string removes it. |

```spl alone
design.genre.blank
design.genre.notes value="Leave space for the singer in the second verse."
```

The song does not change.

See also: [`design.genre.tags`](cmd-design-genre.md#design-genre-tags), [`design.genre.origin`](cmd-design-genre.md#design-genre-origin).

## design.genre.num

```text
design.genre.num field=TEXT value=NUMBER
```

Sets the tempo or the swing of the genre.

Table: Arguments of design.genre.num

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `field` | string | Yes |  |  | "bpm" for the tempo or "swing". |
| `value` | number | Yes |  |  | Beats a minute from 40 to 240, or the swing from 0 to 90, where 0 is even. |

```spl alone
design.genre.blank
design.genre.num field="bpm" value=96
```

The song does not change.

See also: [`design.genre.range`](cmd-design-genre.md#design-genre-range), [`design.genre.pick`](cmd-design-genre.md#design-genre-pick).

## design.genre.open

```text
design.genre.open name=TEXT
```

Opens a genre to change it. A genre that comes with STELLATE is copied first, and the original stays as it is.

Table: Arguments of design.genre.open

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The name of the genre, such as "HOUSE", "DISCO" or "WALTZ". |

```spl alone
design.genre.open name="DISCO"
```

The song does not change.

See also: [`design.genre.blank`](cmd-design-genre.md#design-genre-blank), [`design.genre.search`](cmd-design-genre.md#design-genre-search), [`design.genre.fromSong`](cmd-design-genre.md#design-genre-fromsong), [`design.genre.save`](cmd-design-genre.md#design-genre-save).

## design.genre.origin

```text
design.genre.origin year=WHOLE [place=TEXT] [source=TEXT]
```

Writes down when and where the genre began, all at once.

Table: Arguments of design.genre.origin

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `year` | whole number | Yes |  |  | The year. |
| `place` | string | No |  |  | The place. Left out, none. |
| `source` | string | No |  |  | Who gives the year: "stellate", "common" for common knowledge, or "parent" for the genre it comes from. Left out, "common". |

```spl alone
design.genre.blank
design.genre.origin year=1974 place="PHILADELPHIA"
```

The song does not change.

See also: [`design.genre.year`](cmd-design-genre.md#design-genre-year), [`design.genre.place`](cmd-design-genre.md#design-genre-place).

## design.genre.pick

```text
design.genre.pick field=TEXT value=WHOLE
```

Sets one of the choices that describe a genre, such as its meter or its scale.

Table: Arguments of design.genre.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `field` | string | Yes |  |  | The choice: "meter", "key", "mode" the scale of the chords, "subj" the scale of the themes, "follow", "chord", "plan" the form, "secbars", "keys", "sent" the phrasing of the lead, "kit" or "amp". |
| `value` | whole number | Yes |  |  | The place in the list of that choice, counted from 0. |

> **Note:** "meter" counts through 4/4, 3/4, 12/8, 2/4, 6/8, 5/4, 5/8, 7/8, 9/8 and 3/8 from 0. "key" counts semitones from C.

> **Note:** "mode" and "subj" are 0 major, 1 dorian, 2 phrygian, 3 lydian, 4 mixolydian, 5 minor or 6 harmonic minor, and go on. "follow" is 0 by degree, 1 by semitone or 2 not at all.

> **Note:** "plan" is 0 SONG, 1 DANCE, 2 HEAD, 3 BLUES, 4 DUB, 5 ARC, 6 AABA, 7 STROPHIC, 8 RAP, 9 PUNK, 10 RONDO or 11 EDM. "secbars" is 0 for sections of 8 bars, 1 for 12 or 2 for 16.

```spl alone
design.genre.blank
design.genre.pick field="meter" value=1
```

The song does not change.

See also: [`design.genre.num`](cmd-design-genre.md#design-genre-num), [`design.genre.rule`](cmd-design-genre.md#design-genre-rule), [`design.genre.flag`](cmd-design-genre.md#design-genre-flag).

## design.genre.place

```text
design.genre.place value=TEXT
```

Writes down where the genre began.

Table: Arguments of design.genre.place

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The place, up to 32 characters. It turns into capitals, and an empty string removes it. |

```spl alone
design.genre.blank
design.genre.place value="Philadelphia"
```

The song does not change.

See also: [`design.genre.year`](cmd-design-genre.md#design-genre-year), [`design.genre.origin`](cmd-design-genre.md#design-genre-origin).

## design.genre.practice

```text
design.genre.practice value=WHOLE
```

Chooses how the players make room for each other.

Table: Arguments of design.genre.practice

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 0 AUTO as the style does, 1 DRONE where the lowest part holds the home note, 2 RESPONSE where lead and keys take turns, 3 INTERLOCK where they share the eighth notes, or 4 FLEXIBLE where all lean on the beat together. |

```spl alone
design.genre.blank
design.genre.practice value=2
```

The song does not change.

See also: [`design.genre.flag`](cmd-design-genre.md#design-genre-flag), [`design.genre.rule`](cmd-design-genre.md#design-genre-rule).

## design.genre.prog.add

```text
design.genre.prog.add [from=WHOLE] [name=TEXT] [value=TEXT] [section=WHOLE]
```

Adds a chord progression to the genre. A genre holds up to 16 of them.

Table: Arguments of design.genre.prog.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | whole number | No |  |  | The progression to copy, counted from 0. Left out, the one the selected section plays. |
| `name` | string | No |  |  | The name, up to 16 characters. Left out, one is made up. |
| `value` | string | No |  |  | The chords as text, as in `design.genre.prog.set`. Left out, a copy of the chords of `from`. |
| `section` | whole number | No |  |  | The section that plays it from now on, counted from 0. Left out, none. |

```spl alone
design.genre.blank
design.genre.prog.add name="TURN" value="II V I VI"
```

The song does not change.

See also: [`design.genre.prog.set`](cmd-design-genre.md#design-genre-prog-set), [`design.genre.sec.prog`](cmd-design-genre.md#design-genre-sec-prog), [`design.genre.chords`](cmd-design-genre.md#design-genre-chords).

## design.genre.prog.chord

```text
design.genre.prog.chord progression=WHOLE chord=WHOLE [degree=WHOLE] [kind=TEXT] [beats=NUMBER] [drag=TEXT]
```

Changes one chord of a progression: its degree, its kind or its length.

Table: Arguments of design.genre.prog.chord

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `progression` | whole number | Yes |  |  | The chord progression, counted from 0. The first three are for the verse, the chorus and the bridge. |
| `chord` | whole number | Yes |  |  | The chord, counted from 0. |
| `degree` | whole number | No | 0 to 6 |  | The degree of the scale, counted from 0: 0 is `I`, 3 is `IV` and 4 is `V`. Left out, it stays. |
| `kind` | string | No |  |  | The kind of chord, such as "MIN" or "MAJ7". An empty string is the kind that the genre uses. Left out, it stays. |
| `beats` | number | No |  |  | The length in beats, up to 64. Left out, it stays. |
| `drag` | string | No |  |  | A name for one movement of the mouse. Changes with the same name are undone together. Left out, each change is undone alone. |

```spl alone
design.genre.blank
design.genre.prog.chord progression=0 chord=3 degree=4 kind="7"
```

The song does not change.

See also: [`design.genre.prog.set`](cmd-design-genre.md#design-genre-prog-set), [`design.genre.prog.chordAdd`](cmd-design-genre.md#design-genre-prog-chordadd).

## design.genre.prog.chordAdd

```text
design.genre.prog.chordAdd progression=WHOLE [at=WHOLE] [degree=WHOLE]
```

Adds a chord to a progression, a copy of the chord before it.

Table: Arguments of design.genre.prog.chordAdd

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `progression` | whole number | Yes |  |  | The chord progression, counted from 0. The first three are for the verse, the chorus and the bridge. |
| `at` | whole number | No |  |  | The place of the new chord, counted from 0. Left out, the end. |
| `degree` | whole number | No | 0 to 6 |  | The degree of the scale, counted from 0. Left out, that of the chord before it. |

Needs: a progression of fewer than 32 chords.

```spl alone
design.genre.blank
design.genre.prog.chordAdd progression=0 degree=4
```

The song does not change.

See also: [`design.genre.prog.chord`](cmd-design-genre.md#design-genre-prog-chord), [`design.genre.prog.chordRemove`](cmd-design-genre.md#design-genre-prog-chordremove).

## design.genre.prog.chordRemove

```text
design.genre.prog.chordRemove progression=WHOLE chord=WHOLE
```

Deletes a chord from a progression. The chords after it move up.

Table: Arguments of design.genre.prog.chordRemove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `progression` | whole number | Yes |  |  | The chord progression, counted from 0. The first three are for the verse, the chorus and the bridge. |
| `chord` | whole number | Yes |  |  | The chord, counted from 0. |

Needs: a progression of two chords or more.

```spl alone
design.genre.blank
design.genre.prog.chordRemove progression=0 chord=3
```

The song does not change.

See also: [`design.genre.prog.chordAdd`](cmd-design-genre.md#design-genre-prog-chordadd).

## design.genre.prog.remove

```text
design.genre.prog.remove progression=WHOLE
```

Deletes a chord progression. Sections that played it go back to the one for their role.

Table: Arguments of design.genre.prog.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `progression` | whole number | Yes |  |  | The chord progression, counted from 0. The first three are for the verse, the chorus and the bridge. |

Needs: a genre with two progressions or more.

```spl alone
design.genre.blank
design.genre.prog.remove progression=2
```

The song does not change.

See also: [`design.genre.prog.add`](cmd-design-genre.md#design-genre-prog-add).

## design.genre.prog.rename

```text
design.genre.prog.rename progression=WHOLE value=TEXT
```

Renames a chord progression.

Table: Arguments of design.genre.prog.rename

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `progression` | whole number | Yes |  |  | The chord progression, counted from 0. The first three are for the verse, the chorus and the bridge. |
| `value` | string | Yes |  |  | The name, up to 16 characters. A number is added when another progression has the name. |

```spl alone
design.genre.blank
design.genre.prog.rename progression=1 value="HOOK"
```

The song does not change.

See also: [`design.genre.prog.set`](cmd-design-genre.md#design-genre-prog-set).

## design.genre.prog.set

```text
design.genre.prog.set progression=WHOLE value=TEXT [name=TEXT]
```

Writes the chords of a progression as text.

Table: Arguments of design.genre.prog.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `progression` | whole number | Yes |  |  | The chord progression, counted from 0. The first three are for the verse, the chorus and the bridge. |
| `value` | string | Yes |  |  | Up to 32 chords as numerals from "I" to "VII". A kind of chord can follow after a colon and a length in beats after a star, as in "II:M7 V:7*2 I". |
| `name` | string | No |  |  | A new name, up to 16 characters. Left out, the name stays. |

> **Note:** One place past the last progression adds a new one. A chord with no length lasts a bar.

> **Note:** The kinds of chord are MAJ, MIN, 7, MAJ7, M7, DIM, M7B5, AUG, SUS2, SUS4, 6, M6, 9, ADD9, MIN9, 11, 13 and 5.

```spl alone
design.genre.blank
design.genre.prog.set progression=0 value="II:M7 V:7 I:MAJ7*8"
```

The song does not change.

See also: [`design.genre.prog.chord`](cmd-design-genre.md#design-genre-prog-chord), [`design.genre.prog.add`](cmd-design-genre.md#design-genre-prog-add), [`design.genre.chords`](cmd-design-genre.md#design-genre-chords).

## design.genre.range

```text
design.genre.range field=TEXT value=WHOLE
```

Sets the slowest or the fastest tempo at which the band plays the genre.

Table: Arguments of design.genre.range

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `field` | string | Yes |  |  | "lo" for the slowest or "hi" for the fastest. |
| `value` | whole number | Yes | 40 to 240 |  | Beats a minute. 0 removes both limits. |

```spl alone
design.genre.blank
design.genre.range field="hi" value=128
```

The song does not change.

See also: [`design.genre.num`](cmd-design-genre.md#design-genre-num).

## design.genre.record

```text
design.genre.record places=LIST
```

Makes a set list of the genres nearest to a list of places, in the same order.

Table: Arguments of design.genre.record

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `places` | list | Yes |  |  | A list of two places or more. Each is a map with `x` for the tempo, `y` for the swing and `z` for the density, each from 0 to 127. |

Changes: the song gets the list as a path in its library of paths.

```spl alone
design.genre.open name="HOUSE"
design.genre.record places=[{x: 40, y: 0, z: 30}, {x: 60, y: 20, z: 50}, {x: 90, y: 0, z: 70}]
```

```result
song.paths: added a list of 1
```

See also: [`design.genre.wander`](cmd-design-genre.md#design-genre-wander).

## design.genre.redo

```text
design.genre.redo
```

Makes again the change that `design.genre.undo` took back.

Needs: a change that was taken back, with no other change since.

```spl alone
design.genre.blank
design.genre.num field="bpm" value=96
design.genre.undo
design.genre.redo
```

The song does not change.

See also: [`design.genre.undo`](cmd-design-genre.md#design-genre-undo), [`edit.redo`](cmd-song.md#edit-redo).

## design.genre.remove

```text
design.genre.remove name=TEXT
```

Deletes a saved genre from this computer.

Table: Arguments of design.genre.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The name of the genre. |

Needs: a genre from `design.genre.save`. The genres that come with STELLATE stay.

> **Note:** On the screen this command asks before it acts. In a script it acts at once.

```spl alone
design.genre.blank
design.genre.save value="HARBOR HOUSE"
design.genre.remove name="HARBOR HOUSE"
```

The song does not change.

See also: [`design.genre.save`](cmd-design-genre.md#design-genre-save).

## design.genre.reseed

```text
design.genre.reseed
```

Moves on to the next seed and plays the song it gives.

> **Note:** The open song comes back when the playing stops.

```spl alone
design.genre.open name="HOUSE"
design.genre.reseed
```

```result
song.name: changed
song.bpm: changed
song.swing: changed
song.key: changed
and 40 more changes
```

See also: [`design.genre.seed`](cmd-design-genre.md#design-genre-seed), [`design.genre.hear`](cmd-design-genre.md#design-genre-hear).

## design.genre.rows

```text
design.genre.rows by=WHOLE
```

Moves the grid of the open theme to show higher or lower degrees.

Table: Arguments of design.genre.rows

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `by` | whole number | Yes |  |  | -1 for higher or 1 for lower. |

Errors: Refused at the top and at the bottom of the grid.

```spl alone
design.genre.blank
design.genre.rows by=1
```

The song does not change.

See also: [`design.genre.zoom`](cmd-design-genre.md#design-genre-zoom), [`design.genre.seq`](cmd-design-genre.md#design-genre-seq).

## design.genre.rule

```text
design.genre.rule field=TEXT value=WHOLE
```

Sets one of the four rules by which the band plays.

Table: Arguments of design.genre.rule

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `field` | string | Yes |  |  | "hold" keeps each chord two bars. "anchor" moves long notes onto the chord. "walk" lets the bass walk during solos. "glue" presses the band together. |
| `value` | whole number | Yes |  |  | 0 or 1, or from 0 to 9 for "glue". |

```spl alone
design.genre.blank
design.genre.rule field="walk" value=1
```

The song does not change.

See also: [`design.genre.flag`](cmd-design-genre.md#design-genre-flag), [`design.genre.practice`](cmd-design-genre.md#design-genre-practice).

## design.genre.save

```text
design.genre.save value=TEXT
```

Saves the genre on this computer, so that the band can play it in any song.

Table: Arguments of design.genre.save

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The name, up to 24 characters. It turns into capitals. A name that a genre of STELLATE has is refused. |

```spl alone
design.genre.blank
design.genre.save value="HARBOR HOUSE"
```

The song does not change.

See also: [`design.genre.remove`](cmd-design-genre.md#design-genre-remove), [`design.genre.name`](cmd-design-genre.md#design-genre-name), [`design.genre.make`](cmd-design-genre.md#design-genre-make).

## design.genre.score

```text
design.genre.score value=TEXT
```

Makes the genre play a printed score of dice music and not its own themes.

Table: Arguments of design.genre.score

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | "waltz-1793", or an empty string to go back to the themes. |

```spl alone
design.genre.open name="WALTZ"
design.genre.score value="waltz-1793"
```

The song does not change.

See also: [`design.genre.make`](cmd-design-genre.md#design-genre-make), [`design.genre.seed`](cmd-design-genre.md#design-genre-seed).

## design.genre.script

```text
design.genre.script
```

Writes the genre as an SPL script and opens the script editor on it.

```spl alone
design.genre.open name="HOUSE"
design.genre.script
```

The song does not change.

See also: [`design.genre.code`](cmd-design-genre.md#design-genre-code), [`design.genre.save`](cmd-design-genre.md#design-genre-save).

## design.genre.search

```text
design.genre.search value=TEXT
```

Shows only the genres whose names contain some text, in the list on the design page.

Table: Arguments of design.genre.search

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The text, up to 24 characters. An empty string shows all genres. |

```spl alone
design.genre.search value="JAZZ"
```

The song does not change.

See also: [`design.genre.open`](cmd-design-genre.md#design-genre-open).

## design.genre.sec.add

```text
design.genre.sec.add [role=TEXT] [bars=WHOLE] [repeats=WHOLE] [keep=WHOLE] [bass=WHOLE] [keys=WHOLE] [lead=WHOLE] [drums=WHOLE]
```

Adds a section to the end of the form. A form of its own takes the place of the ready-made one that `design.genre.pick` chose.

Table: Arguments of design.genre.sec.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `role` | string | No |  |  | "INTRO", "VERSE", "CHORUS", "BRIDGE", "BUILD", "DROP", "BREAK", "HEAD", "SOLO", "TAG" or "OUTRO". Left out, the role of the section before it. |
| `bars` | whole number | No | 0 to 64 |  | The length in bars. 0 or left out, the length the genre gives a section. |
| `repeats` | whole number | No | 1 to 8 |  | How many times it plays in a row. Left out, once. |
| `keep` | whole number | No |  |  | The chance that it plays, in percent. Left out, 100. |
| `bass` | whole number | No |  |  | What the bass plays: -1 the choice of the band, 0 the theme, 1 its first variation, and so on. Left out, -1. |
| `keys` | whole number | No |  |  | What the keys play, counted in the same way. Left out, -1. |
| `lead` | whole number | No |  |  | What the lead plays, counted in the same way. Left out, -1. |
| `drums` | whole number | No |  |  | What the drums play, counted in the same way. Left out, -1. |

Needs: fewer than 24 sections.

```spl alone
design.genre.blank
design.genre.sec.add role="INTRO" bars=4
design.genre.sec.add role="VERSE" bars=16
```

The song does not change.

See also: [`design.genre.sec.fill`](cmd-design-genre.md#design-genre-sec-fill), [`design.genre.sec.parts`](cmd-design-genre.md#design-genre-sec-parts), [`design.genre.sec.size`](cmd-design-genre.md#design-genre-sec-size), [`design.genre.sec.copy`](cmd-design-genre.md#design-genre-sec-copy).

## design.genre.sec.bars

```text
design.genre.sec.bars section=WHOLE value=WHOLE
```

Chooses the length of a section from a list of usual lengths. `design.genre.sec.size` sets any length.

Table: Arguments of design.genre.sec.bars

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section of the form, counted from 0. |
| `value` | whole number | Yes |  |  | 0 the length the genre gives, 1 for 1 bar, 2 for 2, 3 for 4, 4 for 8, 5 for 12, 6 for 16, 7 for 24 or 8 for 32 bars. |

```spl alone
design.genre.blank
design.genre.sec.add role="VERSE"
design.genre.sec.bars section=0 value=4
```

The song does not change.

See also: [`design.genre.sec.size`](cmd-design-genre.md#design-genre-sec-size), [`design.genre.sec.reps`](cmd-design-genre.md#design-genre-sec-reps).

## design.genre.sec.beat

```text
design.genre.sec.beat section=WHOLE value=WHOLE
```

Chooses the bar of drums that a section plays.

Table: Arguments of design.genre.sec.beat

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section of the form, counted from 0. |
| `value` | whole number | Yes |  |  | The bar, counted from 0. -1 is the first bar, and -2 lets chance decide. |

```spl alone
design.genre.blank
design.genre.beat.add name="HALF" value="Kx....... S........x......."
design.genre.sec.add role="BREAK"
design.genre.sec.beat section=0 value=1
```

The song does not change.

See also: [`design.genre.beat.add`](cmd-design-genre.md#design-genre-beat-add), [`design.genre.sec.parts`](cmd-design-genre.md#design-genre-sec-parts).

## design.genre.sec.clear

```text
design.genre.sec.clear
```

Deletes all sections, so that the genre uses its ready-made form again.

Needs: a genre with sections of its own.

```spl alone
design.genre.blank
design.genre.sec.fill
design.genre.sec.clear
```

The song does not change.

See also: [`design.genre.sec.fill`](cmd-design-genre.md#design-genre-sec-fill), [`design.genre.sec.remove`](cmd-design-genre.md#design-genre-sec-remove).

## design.genre.sec.copy

```text
design.genre.sec.copy section=WHOLE
```

Adds a copy of a section after it.

Table: Arguments of design.genre.sec.copy

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section of the form, counted from 0. |

Needs: fewer than 24 sections.

```spl alone
design.genre.blank
design.genre.sec.add role="VERSE" bars=8
design.genre.sec.copy section=0
```

The song does not change.

See also: [`design.genre.sec.add`](cmd-design-genre.md#design-genre-sec-add), [`design.genre.sec.to`](cmd-design-genre.md#design-genre-sec-to).

## design.genre.sec.fill

```text
design.genre.sec.fill
```

Writes out the ready-made form of the genre as sections, so that each can be changed.

```spl alone
design.genre.blank
design.genre.sec.fill
```

The song does not change.

See also: [`design.genre.sec.add`](cmd-design-genre.md#design-genre-sec-add), [`design.genre.sec.clear`](cmd-design-genre.md#design-genre-sec-clear), [`design.genre.pick`](cmd-design-genre.md#design-genre-pick).

## design.genre.sec.keep

```text
design.genre.sec.keep section=WHOLE value=WHOLE
```

Sets how likely it is that a section plays at all. Each new song decides again.

Table: Arguments of design.genre.sec.keep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section of the form, counted from 0. |
| `value` | whole number | Yes |  |  | 0 always, 1 for 75 percent, 2 for 50 or 3 for 25. |

```spl alone
design.genre.blank
design.genre.sec.add role="BRIDGE"
design.genre.sec.keep section=0 value=2
```

The song does not change.

See also: [`design.genre.must`](cmd-design-genre.md#design-genre-must), [`design.genre.sec.add`](cmd-design-genre.md#design-genre-sec-add).

## design.genre.sec.move

```text
design.genre.sec.move section=WHOLE by=WHOLE
```

Moves a section one place earlier or later.

Table: Arguments of design.genre.sec.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section of the form, counted from 0. |
| `by` | whole number | Yes |  |  | -1 for earlier or 1 for later. |

Errors: Refused when the section is at that end already.

```spl alone
design.genre.blank
design.genre.sec.fill
design.genre.sec.move section=1 by=1
```

The song does not change.

See also: [`design.genre.sec.to`](cmd-design-genre.md#design-genre-sec-to), [`design.genre.sec.copy`](cmd-design-genre.md#design-genre-sec-copy).

## design.genre.sec.parts

```text
design.genre.sec.parts [section=WHOLE] [progression=TEXT] [bass=TEXT] [keys=TEXT] [lead=TEXT] [drums=TEXT]
```

Chooses by name everything that a section plays: its chords, its themes and its drums.

Table: Arguments of design.genre.sec.parts

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | No |  |  | The section, counted from 0. Left out, the last one. |
| `progression` | string | No |  |  | The name of a chord progression. Left out, it stays. |
| `bass` | string | No |  |  | The name of a bass theme. Left out, it stays. |
| `keys` | string | No |  |  | The name of a keys theme. Left out, it stays. |
| `lead` | string | No |  |  | The name of a lead theme. Left out, it stays. |
| `drums` | string | No |  |  | The name of a bar of drums. Left out, it stays. |

Errors: Refused when the genre has no part of a given name.

> **Note:** "ANY" lets chance decide, and an empty string goes back to the usual choice.

```spl alone
design.genre.blank
design.genre.tune.add part=2 name="HOOK" value="5-3-1---5-6-8---"
design.genre.sec.add role="CHORUS"
design.genre.sec.parts lead="HOOK" progression="CHORUS"
```

The song does not change.

See also: [`design.genre.sec.prog`](cmd-design-genre.md#design-genre-sec-prog), [`design.genre.sec.tune`](cmd-design-genre.md#design-genre-sec-tune), [`design.genre.sec.beat`](cmd-design-genre.md#design-genre-sec-beat).

## design.genre.sec.pick

```text
design.genre.sec.pick section=WHOLE
```

Selects a section, so that the page shows what it plays. New progressions, themes and drums then start as copies of what it plays.

Table: Arguments of design.genre.sec.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section, counted from 0. -1 selects none. |

```spl alone
design.genre.blank
design.genre.sec.fill
design.genre.sec.pick section=2
```

The song does not change.

See also: [`design.genre.sec.parts`](cmd-design-genre.md#design-genre-sec-parts), [`design.genre.prog.add`](cmd-design-genre.md#design-genre-prog-add).

## design.genre.sec.prog

```text
design.genre.sec.prog section=WHOLE value=WHOLE
```

Chooses the chord progression that a section plays.

Table: Arguments of design.genre.sec.prog

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section of the form, counted from 0. |
| `value` | whole number | Yes |  |  | The progression, counted from 0. -1 is the one for the role of the section, and -2 lets chance decide. |

```spl alone
design.genre.blank
design.genre.sec.add role="SOLO"
design.genre.sec.prog section=0 value=1
```

The song does not change.

See also: [`design.genre.prog.add`](cmd-design-genre.md#design-genre-prog-add), [`design.genre.sec.parts`](cmd-design-genre.md#design-genre-sec-parts).

## design.genre.sec.remove

```text
design.genre.sec.remove section=WHOLE
```

Deletes a section from the form.

Table: Arguments of design.genre.sec.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section of the form, counted from 0. |

```spl alone
design.genre.blank
design.genre.sec.fill
design.genre.sec.remove section=1
```

The song does not change.

See also: [`design.genre.sec.add`](cmd-design-genre.md#design-genre-sec-add), [`design.genre.sec.clear`](cmd-design-genre.md#design-genre-sec-clear).

## design.genre.sec.reps

```text
design.genre.sec.reps section=WHOLE value=WHOLE
```

Sets how many times a section plays in a row.

Table: Arguments of design.genre.sec.reps

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section of the form, counted from 0. |
| `value` | whole number | Yes |  |  | 0 once, 1 twice, 2 three times or 3 four times. |

```spl alone
design.genre.blank
design.genre.sec.add role="CHORUS"
design.genre.sec.reps section=0 value=1
```

The song does not change.

See also: [`design.genre.sec.bars`](cmd-design-genre.md#design-genre-sec-bars), [`design.genre.norep`](cmd-design-genre.md#design-genre-norep).

## design.genre.sec.role

```text
design.genre.sec.role section=WHOLE value=WHOLE
```

Sets what a section is for. The role decides which chords it takes and how much of the band plays.

Table: Arguments of design.genre.sec.role

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section of the form, counted from 0. |
| `value` | whole number | Yes |  |  | 0 INTRO, 1 VERSE, 2 CHORUS, 3 BRIDGE, 4 BUILD, 5 DROP, 6 BREAK, 7 HEAD, 8 SOLO, 9 TAG or 10 OUTRO. |

```spl alone
design.genre.blank
design.genre.sec.fill
design.genre.sec.role section=0 value=4
```

The song does not change.

See also: [`design.genre.sec.add`](cmd-design-genre.md#design-genre-sec-add), [`design.genre.must`](cmd-design-genre.md#design-genre-must).

## design.genre.sec.size

```text
design.genre.sec.size section=WHOLE bars=WHOLE [drag=TEXT]
```

Sets the length of a section to any number of bars.

Table: Arguments of design.genre.sec.size

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section of the form, counted from 0. |
| `bars` | whole number | Yes | 0 to 64 |  | The length. 0 is the length that the genre gives a section. |
| `drag` | string | No |  |  | A name for one movement of the mouse. Changes with the same name are undone together. Left out, each change is undone alone. |

```spl alone
design.genre.blank
design.genre.sec.add role="VERSE"
design.genre.sec.size section=0 bars=12
```

The song does not change.

See also: [`design.genre.sec.bars`](cmd-design-genre.md#design-genre-sec-bars), [`design.genre.span`](cmd-design-genre.md#design-genre-span).

## design.genre.sec.to

```text
design.genre.sec.to section=WHOLE to=WHOLE [drag=TEXT]
```

Moves a section to another place in the form.

Table: Arguments of design.genre.sec.to

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section of the form, counted from 0. |
| `to` | whole number | Yes |  |  | The new place, counted from 0. |
| `drag` | string | No |  |  | A name for one movement of the mouse. Changes with the same name are undone together. Left out, each change is undone alone. |

```spl alone
design.genre.blank
design.genre.sec.fill
design.genre.sec.to section=3 to=1
```

The song does not change.

See also: [`design.genre.sec.move`](cmd-design-genre.md#design-genre-sec-move), [`design.genre.sec.copy`](cmd-design-genre.md#design-genre-sec-copy).

## design.genre.sec.tune

```text
design.genre.sec.tune section=WHOLE part=WHOLE value=WHOLE
```

Chooses the theme that a part plays during a section.

Table: Arguments of design.genre.sec.tune

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section of the form, counted from 0. |
| `part` | whole number | Yes |  |  | The part: 0 bass, 1 keys or 2 lead. |
| `value` | whole number | Yes |  |  | The theme, counted from 0. -1 is the first theme, and -2 lets chance decide. |

```spl alone
design.genre.blank
design.genre.tune.add part=2 name="HOOK" value="5-3-1---5-6-8---"
design.genre.sec.add role="CHORUS"
design.genre.sec.tune section=0 part=2 value=1
```

The song does not change.

See also: [`design.genre.tune.add`](cmd-design-genre.md#design-genre-tune-add), [`design.genre.sec.parts`](cmd-design-genre.md#design-genre-sec-parts).

## design.genre.sec.use

```text
design.genre.sec.use section=WHOLE track=WHOLE value=WHOLE
```

Chooses whether a part plays its theme or one of its variations during a section.

Table: Arguments of design.genre.sec.use

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section of the form, counted from 0. |
| `track` | whole number | Yes |  |  | The part: 0 bass, 1 keys, 2 lead or 3 drums. |
| `value` | whole number | Yes |  |  | 0 lets the band choose, 1 is the theme, 2 the first variation, 3 the second, and so on. |

```spl alone
design.genre.blank
design.genre.var.add track=2 kind="THIN"
design.genre.sec.add role="VERSE"
design.genre.sec.use section=0 track=2 value=2
```

The song does not change.

See also: [`design.genre.var.add`](cmd-design-genre.md#design-genre-var-add), [`design.genre.sec.parts`](cmd-design-genre.md#design-genre-sec-parts), [`design.genre.sec.tune`](cmd-design-genre.md#design-genre-sec-tune).

## design.genre.seed

```text
design.genre.seed value=WHOLE
```

Sets the number from which the band decides everything that is left to chance. The same genre with the same number gives the same song.

Table: Arguments of design.genre.seed

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 1 to 9999 |  | The seed. |

```spl alone
design.genre.open name="HOUSE"
design.genre.seed value=303
```

The song does not change.

See also: [`design.genre.reseed`](cmd-design-genre.md#design-genre-reseed), [`design.genre.make`](cmd-design-genre.md#design-genre-make), [`design.genre.hear`](cmd-design-genre.md#design-genre-hear).

## design.genre.seq

```text
design.genre.seq track=WHOLE variation=WHOLE
```

Opens a theme, the drums or one of their variations on the design page.

Table: Arguments of design.genre.seq

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The part: 0 bass, 1 keys, 2 lead or 3 drums. |
| `variation` | whole number | Yes |  |  | 0 for the theme itself, 1 for its first variation, 2 for its second, and so on. |

```spl alone
design.genre.blank
design.genre.seq track=3 variation=0
```

The song does not change.

See also: [`design.genre.view`](cmd-design-genre.md#design-genre-view), [`design.genre.var.add`](cmd-design-genre.md#design-genre-var-add).

## design.genre.sound

```text
design.genre.sound member=WHOLE value=WHOLE
```

Chooses the sound of a player from the sounds that the genres of STELLATE use for it.

Table: Arguments of design.genre.sound

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `member` | whole number | Yes |  |  | The player: 0 drums, 1 bass, 2 keys or 3 lead. |
| `value` | whole number | Yes |  |  | The place in the list of sounds, counted from 0. |

```spl alone
design.genre.blank
design.genre.sound member=1 value=1
```

The song does not change.

See also: [`design.genre.member`](cmd-design-genre.md#design-genre-member), [`design.genre.colour`](cmd-design-genre.md#design-genre-colour).

## design.genre.span

```text
design.genre.span field=TEXT value=WHOLE
```

Sets the shortest or the longest song that the genre makes.

Table: Arguments of design.genre.span

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `field` | string | Yes |  |  | "lo" for the shortest or "hi" for the longest. |
| `value` | whole number | Yes | 0 to 512 |  | The length in bars. 0 removes the limit. |

> **Note:** When the shortest passes the longest, the other one moves with it.

```spl alone
design.genre.blank
design.genre.span field="hi" value=96
```

The song does not change.

See also: [`design.genre.must`](cmd-design-genre.md#design-genre-must), [`design.genre.sec.keep`](cmd-design-genre.md#design-genre-sec-keep).

## design.genre.tags

```text
design.genre.tags value=TEXT
```

Sets words by which the genre can be found.

Table: Arguments of design.genre.tags

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | Up to 12 words or short phrases with commas between them. They turn into capitals, and an empty string removes them all. |

```spl alone
design.genre.blank
design.genre.tags value="DARK, SLOW, LATE"
```

The song does not change.

See also: [`design.genre.notes`](cmd-design-genre.md#design-genre-notes), [`design.genre.tradition`](cmd-design-genre.md#design-genre-tradition).

## design.genre.take

```text
design.genre.take track=WHOLE name=TEXT
```

Copies a pattern of the library into the genre, as its drums or as a theme.

Table: Arguments of design.genre.take

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The part: 0 drums, 1 bass, 2 keys or 3 lead. |
| `name` | string | Yes |  |  | The name of the pattern in the library. |

Errors: Refused when the library has no pattern of that name for the part.

```spl alone
design.genre.open name="SWING"
design.genre.take track=3 name="GYPSY JAZZ LEAD"
```

The song does not change.

See also: [`design.genre.type`](cmd-design-genre.md#design-genre-type), [`design.genre.drums`](cmd-design-genre.md#design-genre-drums).

## design.genre.tradition

```text
design.genre.tradition value=TEXT
```

Groups the genre with related music in the list of genres.

Table: Arguments of design.genre.tradition

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The name of the group, such as "JAZZ". An empty string removes it. |

```spl alone
design.genre.blank
design.genre.tradition value="JAZZ"
```

The song does not change.

See also: [`design.genre.name`](cmd-design-genre.md#design-genre-name), [`design.genre.kin`](cmd-design-genre.md#design-genre-kin), [`design.genre.tags`](cmd-design-genre.md#design-genre-tags).

## design.genre.tune.add

```text
design.genre.tune.add part=WHOLE [from=WHOLE] [name=TEXT] [value=TEXT] [section=WHOLE]
```

Adds a theme for the bass, the keys or the lead. Each part holds up to 16 themes, and sections choose between them.

Table: Arguments of design.genre.tune.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | whole number | Yes |  |  | The part: 0 bass, 1 keys or 2 lead. |
| `from` | whole number | No |  |  | The theme to copy, counted from 0. Left out, the one the selected section plays. |
| `name` | string | No |  |  | The name, up to 16 characters. Left out, the next free letter. |
| `value` | string | No |  |  | The steps as text. Left out, a copy of `from`. |
| `section` | whole number | No |  |  | The section that plays it from now on, counted from 0. Left out, none. |

```spl alone
design.genre.blank
design.genre.tune.add part=2 name="HOOK" value="5-3-1---5-6-8---"
```

The song does not change.

See also: [`design.genre.tune.set`](cmd-design-genre.md#design-genre-tune-set), [`design.genre.sec.tune`](cmd-design-genre.md#design-genre-sec-tune), [`design.genre.type`](cmd-design-genre.md#design-genre-type).

## design.genre.tune.cell

```text
design.genre.tune.cell part=WHOLE theme=WHOLE step=WHOLE value=TEXT [drag=TEXT]
```

Sets one step of a theme.

Table: Arguments of design.genre.tune.cell

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | whole number | Yes |  |  | The part: 0 bass, 1 keys or 2 lead. |
| `theme` | whole number | Yes |  |  | The theme, counted from 0. |
| `step` | whole number | Yes |  |  | The step, counted from 0 at the start of the bar. |
| `value` | string | Yes |  |  | A degree from "1" to "9", "a", "b" or "c", or "." for a rest or "-" to hold. |
| `drag` | string | No |  |  | A name for one movement of the mouse. Changes with the same name are undone together. Left out, each change is undone alone. |

```spl alone
design.genre.blank
design.genre.tune.cell part=2 theme=0 step=4 value="8"
```

The song does not change.

See also: [`design.genre.tune.set`](cmd-design-genre.md#design-genre-tune-set), [`design.genre.cell`](cmd-design-genre.md#design-genre-cell).

## design.genre.tune.length

```text
design.genre.tune.length part=WHOLE theme=WHOLE
```

Changes a theme from one bar to two, or back to one. Two bars start as the same bar twice.

Table: Arguments of design.genre.tune.length

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | whole number | Yes |  |  | The part: 0 bass, 1 keys or 2 lead. |
| `theme` | whole number | Yes |  |  | The theme, counted from 0. |

```spl alone
design.genre.blank
design.genre.tune.length part=2 theme=0
```

The song does not change.

See also: [`design.genre.tune.set`](cmd-design-genre.md#design-genre-tune-set), [`design.genre.length`](cmd-design-genre.md#design-genre-length).

## design.genre.tune.remove

```text
design.genre.tune.remove part=WHOLE theme=WHOLE
```

Deletes a theme. Sections that played it go back to the first theme of the part.

Table: Arguments of design.genre.tune.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | whole number | Yes |  |  | The part: 0 bass, 1 keys or 2 lead. |
| `theme` | whole number | Yes |  |  | The theme, counted from 0. |

Needs: a part with two themes or more.

```spl alone
design.genre.blank
design.genre.tune.add part=0 name="WALK" value="1-2-3-5-1-2-3-5-"
design.genre.tune.remove part=0 theme=1
```

The song does not change.

See also: [`design.genre.tune.add`](cmd-design-genre.md#design-genre-tune-add).

## design.genre.tune.rename

```text
design.genre.tune.rename part=WHOLE theme=WHOLE value=TEXT
```

Renames a theme.

Table: Arguments of design.genre.tune.rename

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | whole number | Yes |  |  | The part: 0 bass, 1 keys or 2 lead. |
| `theme` | whole number | Yes |  |  | The theme, counted from 0. |
| `value` | string | Yes |  |  | The name, up to 16 characters. A number is added when another theme of the part has the name. |

```spl alone
design.genre.blank
design.genre.tune.rename part=0 theme=0 value="RIFF"
```

The song does not change.

See also: [`design.genre.tune.set`](cmd-design-genre.md#design-genre-tune-set).

## design.genre.tune.set

```text
design.genre.tune.set part=WHOLE theme=WHOLE value=TEXT [name=TEXT]
```

Writes a theme of the bass, the keys or the lead as text.

Table: Arguments of design.genre.tune.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | whole number | Yes |  |  | The part: 0 bass, 1 keys or 2 lead. |
| `theme` | whole number | Yes |  |  | The theme, counted from 0. One place past the last adds a new one. |
| `value` | string | Yes |  |  | One character for each step, for one bar or two. |
| `name` | string | No |  |  | A new name, up to 16 characters. Left out, the name stays. |

```spl alone
design.genre.blank
design.genre.tune.set part=2 theme=0 value="1-3-5-3-1-3-5-8-"
```

The song does not change.

See also: [`design.genre.tune.cell`](cmd-design-genre.md#design-genre-tune-cell), [`design.genre.tune.add`](cmd-design-genre.md#design-genre-tune-add), [`design.genre.type`](cmd-design-genre.md#design-genre-type).

## design.genre.tuning

```text
design.genre.tuning value=WHOLE
```

Chooses the tuning of the songs in this genre.

Table: Arguments of design.genre.tuning

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 0 EQUAL, 1 `JUST`, 2 PYTHAGOREAN, 3 MEANTONE, 4 19 EQUAL, 5 24 EQUAL, 6 RAST, 7 BAYATI, 8 SHUR, 9 HOMAYUN, 10 CHAHARGAH, 11 SLENDRO or 12 PELOG. |

```spl alone
design.genre.blank
design.genre.tuning value=1
```

The song does not change.

See also: [`design.genre.pick`](cmd-design-genre.md#design-genre-pick).

## design.genre.type

```text
design.genre.type track=WHOLE value=TEXT
```

Sets a whole theme as text.

Table: Arguments of design.genre.type

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The part: 0 bass, 1 keys or 2 lead. |
| `value` | string | Yes |  |  | One character for each step, for one bar or two. Characters that mean nothing in a theme are left out. |

```spl alone
design.genre.open name="HOUSE"
design.genre.type track=0 value="1-..1-..5-..1-3-"
```

The song does not change.

See also: [`design.genre.note`](cmd-design-genre.md#design-genre-note), [`design.genre.length`](cmd-design-genre.md#design-genre-length), [`design.genre.tune.set`](cmd-design-genre.md#design-genre-tune-set).

## design.genre.undo

```text
design.genre.undo
```

Takes back the last change to the genre. The genre has its own list of changes, apart from the song.

Needs: a change to take back.

```spl alone
design.genre.blank
design.genre.num field="bpm" value=96
design.genre.undo
```

The song does not change.

See also: [`design.genre.redo`](cmd-design-genre.md#design-genre-redo), [`edit.undo`](cmd-song.md#edit-undo).

## design.genre.var.add

```text
design.genre.var.add track=WHOLE kind=TEXT [amount=WHOLE] [weight=WHOLE] [text=TEXT] [name=TEXT]
```

Adds a variation of a theme or of the drums. The band plays it in place of the original from time to time.

Table: Arguments of design.genre.var.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The part: 0 bass, 1 keys, 2 lead or 3 drums. |
| `kind` | string | Yes |  |  | "UP" moves it by degrees, "SHIFT" plays it later, "THIN" removes notes, "ORN" adds ornaments, "FILL" adds a fill, "REV" plays it backward, and "EDIT" is a copy to change by hand. "UP" and "ORN" are for themes and "FILL" is for drums. |
| `amount` | whole number | No |  |  | The amount: degrees for "UP", steps for "SHIFT", from 1 to 4 for the others. Left out, 2 for "UP", "SHIFT" and "THIN", and 1 for the rest. |
| `weight` | whole number | No |  |  | How often it is chosen beside the others, from 0 for never to 9. Left out, 1. |
| `text` | string | No |  |  | The steps of an "EDIT". Left out, a copy of the open pattern. |
| `name` | string | No |  |  | The name of an "EDIT", up to 12 characters. Left out, "EDIT". |

Needs: fewer than six variations of the part.

```spl alone
design.genre.blank
design.genre.var.add track=2 kind="UP" amount=2
```

The song does not change.

See also: [`design.genre.var.kind`](cmd-design-genre.md#design-genre-var-kind), [`design.genre.var.n`](cmd-design-genre.md#design-genre-var-n), [`design.genre.var.w`](cmd-design-genre.md#design-genre-var-w), [`design.genre.vary`](cmd-design-genre.md#design-genre-vary).

## design.genre.var.kind

```text
design.genre.var.kind track=WHOLE variation=WHOLE value=WHOLE
```

Changes how a variation is made from its theme.

Table: Arguments of design.genre.var.kind

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The part: 0 bass, 1 keys, 2 lead or 3 drums. |
| `variation` | whole number | Yes |  |  | The variation, counted from 1. |
| `value` | whole number | Yes |  |  | For a theme: 0 UP, 1 SHIFT, 2 THIN, 3 ORN, 4 REV or 5 EDIT. For the drums: 0 SHIFT, 1 THIN, 2 FILL, 3 REV or 4 EDIT. |

```spl alone
design.genre.blank
design.genre.var.add track=2 kind="UP"
design.genre.var.kind track=2 variation=1 value=2
```

The song does not change.

See also: [`design.genre.var.add`](cmd-design-genre.md#design-genre-var-add), [`design.genre.var.n`](cmd-design-genre.md#design-genre-var-n).

## design.genre.var.n

```text
design.genre.var.n track=WHOLE variation=WHOLE value=WHOLE
```

Sets the amount of a variation.

Table: Arguments of design.genre.var.n

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The part: 0 bass, 1 keys, 2 lead or 3 drums. |
| `variation` | whole number | Yes |  |  | The variation, counted from 1. |
| `value` | whole number | Yes |  |  | Degrees from -7 to 7 for "UP", steps from 0 to 31 for "SHIFT", or from 1 to 4 for "THIN", "ORN" and "FILL". |

Needs: a variation that has an amount. "REV" and "EDIT" have none.

```spl alone
design.genre.blank
design.genre.var.add track=2 kind="UP"
design.genre.var.n track=2 variation=1 value=4
```

The song does not change.

See also: [`design.genre.var.kind`](cmd-design-genre.md#design-genre-var-kind), [`design.genre.var.w`](cmd-design-genre.md#design-genre-var-w).

## design.genre.var.remove

```text
design.genre.var.remove track=WHOLE variation=WHOLE
```

Deletes a variation. Sections that asked for it choose freely again.

Table: Arguments of design.genre.var.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The part: 0 bass, 1 keys, 2 lead or 3 drums. |
| `variation` | whole number | Yes |  |  | The variation, counted from 1. |

```spl alone
design.genre.blank
design.genre.var.add track=2 kind="REV"
design.genre.var.remove track=2 variation=1
```

The song does not change.

See also: [`design.genre.var.add`](cmd-design-genre.md#design-genre-var-add).

## design.genre.var.w

```text
design.genre.var.w track=WHOLE variation=WHOLE value=WHOLE
```

Sets how often the band chooses a variation beside the other variations of the part.

Table: Arguments of design.genre.var.w

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The part: 0 bass, 1 keys, 2 lead or 3 drums. |
| `variation` | whole number | Yes |  |  | The variation, counted from 1. |
| `value` | whole number | Yes | 0 to 9 |  | 0 is never. A variation at 6 is chosen twice as often as one at 3. |

```spl alone
design.genre.blank
design.genre.var.add track=3 kind="FILL"
design.genre.var.w track=3 variation=1 value=3
```

The song does not change.

See also: [`design.genre.vary`](cmd-design-genre.md#design-genre-vary), [`design.genre.each`](cmd-design-genre.md#design-genre-each).

## design.genre.vary

```text
design.genre.vary value=WHOLE
```

Sets how likely it is that the band plays a variation and not the original.

Table: Arguments of design.genre.vary

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 100 |  | The chance in percent. A new genre has 50. |

```spl alone
design.genre.blank
design.genre.vary value=30
```

The song does not change.

See also: [`design.genre.each`](cmd-design-genre.md#design-genre-each), [`design.genre.var.w`](cmd-design-genre.md#design-genre-var-w).

## design.genre.view

```text
design.genre.view value=WHOLE
```

Chooses the part of the genre that the design page shows.

Table: Arguments of design.genre.view

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 0 the form, 1 the variations, 2 the settings and the sounds, 3 tempo, swing and density as a cube, 4 the rules of the song, 5 the code or 6 the date, the place and the notes. |

```spl alone
design.genre.blank
design.genre.view value=1
```

The song does not change.

See also: [`design.genre.seq`](cmd-design-genre.md#design-genre-seq), [`design.genre.rows`](cmd-design-genre.md#design-genre-rows).

## design.genre.wander

```text
design.genre.wander [seed=WHOLE]
```

Makes a set list of six genres that starts near this one. Each step goes to one of the nearest genres in tempo, swing and density.

Table: Arguments of design.genre.wander

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `seed` | whole number | No |  |  | The number that decides the walk. The same number gives the same list. Left out, a new walk each time. |

Changes: the song gets the list as a path in its library of paths.

```spl alone
design.genre.open name="HOUSE"
design.genre.wander seed=12
```

```result
song.paths: added a list of 1
```

See also: [`design.genre.record`](cmd-design-genre.md#design-genre-record), [`design.genre.density`](cmd-design-genre.md#design-genre-density).

## design.genre.year

```text
design.genre.year value=WHOLE
```

Writes down the year in which the genre began.

Table: Arguments of design.genre.year

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | -3000 to 3000 |  | The year. A number below 0 is a year before the common era. |

```spl alone
design.genre.blank
design.genre.year value=1974
```

The song does not change.

See also: [`design.genre.place`](cmd-design-genre.md#design-genre-place), [`design.genre.origin`](cmd-design-genre.md#design-genre-origin).

## design.genre.zoom

```text
design.genre.zoom value=WHOLE
```

Draws the steps of the open theme one size larger or smaller.

Table: Arguments of design.genre.zoom

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 1 for larger or -1 for smaller. |

Errors: Refused at the largest and the smallest of the four sizes.

```spl alone
design.genre.blank
design.genre.zoom value=1
```

The song does not change.

See also: [`design.genre.rows`](cmd-design-genre.md#design-genre-rows).

## Related topics

- [Genres and the composer](../genres.md)
- [Generative music](../generative.md)
- [Rhythm from numbers](../rhythm.md)
