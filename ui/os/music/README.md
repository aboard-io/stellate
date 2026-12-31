# music: music theory

Chords and harmony, the same everywhere the song needs them: the schema, the commands, the pages, and the composer.
It holds no state and does no drawing.

## Public API: `S88Chords`

- `QUALS`, `DEGREES`, `ROOTS`: the chord qualities, the degrees in a key, and the twelve roots.
- `name(chord, song)`: a chord's name as the screen shows it.
- `spell(chord, song, low)`: its notes.
- `rootPc(chord, song)`: its root's pitch class.
- `intervals(q)`: a quality's intervals.
- `qualityName(q)` gives the full name used by Notes and the studio chord picker. The model's `S88.chordKeys(chord, song)` gives the pitch class, spelled name and interval above the root for each member.
- `rootNames(song, current)` spells twelve pitch classes using the key signature, preserving an existing root or bass spelling. `noteName(n, song)` adds the octave for a MIDI note.
- `scaleTriads(song)` lists triads whose members belong to the selected scale.
- `diatonic(degree, song)`: the quality a degree takes in the song's key and scale.
- `suggest(chord, song)`: what usually comes next.
- `voiceLead(a, b)`: how the voices move from one chord to the next.
- `readHarmony(notes, song, length, {bar, beat, pickup})` reads a line of chords from pitched notes `{s, n, l}`. All input times are in sixteenths. Each chord lasts `beats` quarter notes. Give a pickup only when there is no padding to the first bar line.
- `fromText(text, bars, song)` and `toText(chords)`: chords to and from the one-line form.
- `LIBRARY`: the named sequences.
- The harmony cube (docs/CUBE.md, part two): the lattice `LATTICE` [3, 4, 2] (major thirds, minor thirds, quality,
  the first two circles). `place(chord, song)` and `chordAt(place, song)` convert a chord and a place written from
  home, both ways (sevenths and other colours as `add`; DIM, M7B5, AUG, SUS and power chords ride on their root's
  place with their own quality `q`); `pathOf`, `chordsOf` a whole sequence. `MOVES`, `move(place, mv)`, `walk(chord,
  song, mv)`: P, L, R and a fifth UP or DOWN. `frameMove(song, mv)`, `modulateNote`, `modulateChord`: a key change,
  everything written in the key moved by its degree.

It prefers the engine's tables (`S88.CHORD_QUALITIES`, `S88.spellChord` ...) and falls back to its own.

## Public API: `S88Phrase`

A phrase as a line of text, in the manner of the live-coding pattern languages: a bar divided evenly among what is
written in it (THE CONSOLE's writing and reading of notes).

- `read(text, o)` and `write(notes, o)`: the line to notes `{s, n, l}` and back; `o.mode` `'interval'` reads and writes
  each note from the one before.
- `readTracker(text, o)`, `writeTracker(notes, o)`, `rows(...)`, `tname(n)`: the tracker's form, a row a step.
- `transpose`, `diatonic`, `invert`, `retro`, `harmonize`, `stepBy`, `scaleOf`, `name`: moves on a phrase.
- `fugue(subject, o)`: a fugue from a figure, a voice each (exposition, episode, stretto, close).

## Public API: `S88PhraseVary`

Pure pitch and rhythm phrase variation transforms over notation note lists (`vary(notes, opts)`, `apply(notes, opts)`),
reusing `S88Phrase` scale/diatonic helpers and enforcing `oneAtATime` voice separation:

- `KINDS`, `list()`: catalog of variation transforms (`repeat`, `transpose`, `sequence`, `invert`, `retro`,
  `diminution`, `augmentation`, `embellish`, `harmonize`, `arpeggiate`, `alberti`, `simplify`, `shape`, `ending`).
- `vary(notes, o)` / `apply(notes, o)`: returns `{ notes, span }` with collision-safe offsets and durations.

## Public API: `S88Formula`

Arithmetic in a line of notes: `t*3%8`, `prime(t)`. `starts(text, i)`: does one begin here; `read(text, i)`: `{ f(t, n), end }`; `FUNCS`.

## Public API: `S88OneLine`

A song in one line (docs/ONE-LINE.md). `read(text, o)`: `{ ok, head, sections, tracks, bars }`, or `{ error, word, at }`;
`head`, `partOf`, `pieces`, `words`: its pieces; `loop(notes, steps, bar)`: the shortest pattern that plays the same.

## Public API: `S88Counterpoint`

Two lines by the rules of the old teaching books (COURSES, docs/STELLATE88.md 54.1).

- `check({cf, cp, species, key, scale})`: what they would mark in a line against a cantus, `{ok, marks, verts}`; a
  mark is `{at, voice, rule, text, unit}`, the text in the house voice.
- `verticals(cf, cp)`: the interval at each place either line strikes, its figure, kind and the motion into it.
- `mends({cf, cp, species, key, scale})`: for each mark, the nearest mend where one is cheap (one note of the line
  moved, a half step to a fifth, clearing that mark and making no other), `{mark, i, s, from, to, text}`, or null.
- `cantus(cf, key, scale)`: a cantus held to the books' rules for one, `{ok, faults}`. `noteName(n)`: C5, F#4.
- `name`, `num`, `kind`, `motion`, `SPECIES`, `RULES`: the words for intervals, their kinds and the rules.

## Public API: `S88Harmony`

Four voices in the old chorale style (COURSES' HARMONY, docs/STELLATE88.md 54.21).

- `check({voices, key, scale, rules, track})`: four voices (bass to soprano) read as chords and marked: ranges,
  spacing, crossing and overlap, doubling, parallels between any two voices, hidden fifths and octaves, the leading
  tone, sevenths, second inversions, the cadence; `{ok, marks, chords, verts, cadence}`.
- `identify(notes, key, scale)`: a chord's root, quality, inversion, degree and name (`V65`); `chords(voices, ...)`.
- `fromTracks(lists)`, `split(notes, k)`: voices from tracks (two staves, or a voice a track).
- `cadenceOf(a, b, key)`, `RULES`, `RULESETS`, `RANGE`, `VOICES`; `course(ctx)`: the course runner's reader.

## Public API: `S88Bass`

A bass line against the chords (COURSES' BASS LINES, 54.22).

- `check({chords, bass, key, scale, rules, mono, len})`: roots at the changes, chord tones on the strong beats,
  approach notes, range, the grid and notes a bar, the key, and for the acid line MONO, slides and accents.
- `fromNotes(notes)`, `fromSequence(chords, song, len)`: the chords from a chord track, or from a chord sequence.
- `RULES`, `RULESETS`, `RANGE`; `course(ctx)`.

## Public API: `S88Drums`

A drum groove (COURSES' DRUM GROOVES, 54.23).

- `check({hits, len, swing, swingDiv, rules})`: kick, backbeat and hats per family of groove, the hats' loudness,
  ghost notes, swing, a roll, the clave, a broken kick, a fill with the groove held before it.
- `PADS`, `RULES`, `RULESETS`, `CLAVES`; `course(ctx)`.

## Public API: `S88Rhythm`

The rhythm cube (docs/CUBE.md, part two): a bar read by RANK. Each step has a rank; density d plays the d lowest, so
each density holds the one below and a place gives the same bar every time.

- `metric(n)`, `syncopated(n)`: the two built-in rankings (the strong beats first; the 3-3-2 first, then the weak steps).
- `euclid(n, k, rot)`, `fromHits(hits, n)`, `corner(spec, n)`: a recipe or a bar's hits as a ranking.
- `mix(a, b, f)`, `turn(rank, t)`, `rankAt(cube, at)`, `read(cube, at)`: a place [DENSITY, SYNCOPATION, TURN] read.
- `nearest(hits, cube)`: the place nearest a bar.
- `FEELS`, `feel(a, b, f, n)`, `feelNote(feel, step, accent)`: feels as kernels (offset, dB a step), two mixed.

## Public API: `S88Abc`

Bidirectional ABC 2.2 music notation engine and SMuFL-proportioned vector engraver (Phase 5).

- `patternToAbc(pat, opts)` and `abcToPattern(abc, opts)`: convert Stellate patterns (including chords, ties, key signatures, accidentals, clefs, and lyrics `w:`) to and from standard ABC 2.2 text.
- `engrave(input, opts)`: produces standalone SVG, structured canvas draw ops, clickable note hit-boxes, and `stepToX(step)` playhead coordinates.
- `renderAbc2Svg(abc, opts)`: pluggable adapter delegating to `window.abc2svg` when loaded, falling back to `engrave()`.
- `engraveLine(parts, opts)`: staves in one line of music, as wide as it needs (or on a grid of equal bars, `barWidth`), with the clefs and the key as a drawing of their own; every note says when it sounds (`data-s0`, `data-s1`, in steps of the song), and `marks` says where each step is. `lineStep(parts, opts)`: the least width of a step on such a grid.
- `svgFile(abc, opts)`: a score on lines of a page's width, as one SVG file with its font.

## Public API: `S88Automata`

Cellular automata as music, for LifeLab and LIFE SUBs; the engine has the same in `src/stellate88/Life.cpp`.

- `begin({rule, rows, cols, wrap, seed, fill, cells, end})`: a run; `frame(g)` its picture g, `length()` how many before it starts again.
- `notes(frame, rows, cols, {most, join, v, flat, fresh})`: a picture's notes.
- `RULES`, `FAMILIES`, `shape(name, rows, cols, rule)`, `shapesFor(rule)`: what there is to choose from.
- `parse(text)`, `typed(text)`, `nameOf(rule)`: a rule's text, what a person types, what it is called.

## Public API: `S88Chance`

The machines of the lessons on rules and chance (`chance.js`): pure functions over plain data.

- `machines`: each has `start(settings)`, `acts`, `score(state)` (its notes) and `facts(state)` (what a lesson checks).
- `set(kind, state, name, value)`: one setting changed, held to what it may be.
- `thing(kind, state, name)`: what it has made, as an example of the theory shelf.
- `dice(seed)`, `next(seed)`: the same seed gives the same throws.

## Public API: `S88World`

The theory shelf (docs/THEORY-PLAN.md): the records of ui/spl/theory, by id.

- `put(list)`, `get(id)`, `all(kind)`, `find(kind, text)`, `sort(x)`: the shelf. `A.worldReady()` fills it.
- A rhythm: `steps`, `rows`, `hits`, `lengths` (rows with a length of their own), `marks` (the parts of the cycle and what the
  hands do), `meter`, `bpm`.
- A scale or tuning: `keys` (the key each note sits on), `tuning` (the twelve keys at its cents), `nearest` (the engine's scale
  most like it), `degree`, `say` (what it says of one key: in it, on the way up, down, a rest), `phrase`.
- A song: `now(song)` (what of the shelf it still keeps to), `why(song)` (what is in it, named, with only what can be counted).

## Public API: `S88Changes`, `S88ChordHelp`, `S88ChordWhy`, `S88ChordHabits`

The chords of the harmony lessons, and what a chord does where it stands.

- `S88Changes`: a chord as a word counted from home (`I`, `ii7`, `bVI`). `read`, `tones`, `name`, `wordOf` (the word for some keys),
  `voices` (each to its nearest note), `play(places, {key, manner})` (what the chords and the bass play, as the shelf writes it),
  `partial(k)` and `tuning()` (the partials of one low note).
- `S88ChordHelp.say(song, bar)`: `{does, a, next, thing}`, or null: a message and its words, the chords that often come next as the
  song holds them, and a thing on the shelf to hear it by. `find(song, bar)`: which chord sounds there.
- `S88ChordWhy.at(list, key, i, {turns})`: why chord `i` is there: `{id, kind, head, says, a, facts, next}`. `facts` are read from the
  notes that sound: which stay, which move and how far, what the bass does.
- `S88ChordWhy.offers(list, key, i, {turns, set})`: up to eight chords to add after `i` (or to put in its place). Five are what most often comes there; the others are of the kinds that are missing:
  home, away, tension, surprise and colour. `inversions(list, key, i)`: its inversions by their lowest note, each with a reason, the
  one that leads best marked. `smooth(list, key)`: the inversions that ask the least of the bass.

## Files

- `S88ChordHabits`: `{major, minor}`, what chord follows what in the progressions of the genres and how many times, by root over
  home and kind. Written by `node tools/chord_habits.mjs`; `--test` says how often the chord that came next is offered.
- `theory.js`
- `phrase.js`
- `phrase-vary.js` (`S88PhraseVary`): pure phrase variation transforms (`vary`, `apply`, `KINDS`, `list`)
- `counterpoint.js`
- `harmony.js`
- `bassline.js`
- `drums.js`
- `rhythm.js`
- `abc.js`
- `automata.js`
- `../../generators/shelf.js` exports `S88TheoryShelf`, the compact rhythm, scale and tuning records available before the full shelf opens.
- `world.js`
- `line.js` (`S88Line`): a melody in the notes of a scale: reading it, its bends and ornaments, its shape, a scale's phrases
- `tuning-line.js` (`S88TuningLine`): a tuning typed as a line (`read(text, {key, now})` gives `{t, ref, name}` or `{error, word, at}`; `write(t)` gives a line that reads back), and
  the pitch of a key: `pitchOf(song, track, n)` in semitones with its fraction, at the song's reference (`song.ref`, a note and its pitch); `placeOf` the same with A at 69 whatever its pitch
- `octave.js` (`S88Octave`): how a tuning whose octave is not twelve keys lies on them: `of(song, track)` is null in twelve, else has `per` (keys to the octave), `key`, `steps`,
  what each key is called and which key each note of a chord is on (docs/TUNING-OCTAVES.md)
- `find-chords.js` (into `S88Chords`): harmony from the notes already written
- `chord-kinds.js` (into `S88Chords`): every kind of chord from its symbol or its notes, and its symbol from its notes
- `scales.js` (`S88Scale`): every scale by name or by its notes, however it is written, and its name from its notes
- `accompany.js` (`S88Accompany`): chords for a tune, ways to play them under it, and quicker notes between long ones
- `chance.js`
- `transform-tiles.js` (`S88TransformTiles`): pure musical transformation tiles across six families (`pitch`, `time`, `shape`, `voices`, `choice`, `flow`) and multi-voice counterpoint verification (`checkVoices`)
- `transforms.js` (`S88Transforms`): visual transformation grid evaluator (`run`), pure grid editors, lossless SPL round-trip (`toSpl`, `fromSpl`), and built-in presets (`PRESETS`, `fugue-4`, `canon`, `round`, `variations`, `call-answer`, `drum-fill`, `walking-bass`)

Uses: engine.
