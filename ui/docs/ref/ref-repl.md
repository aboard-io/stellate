# REPL commands

<!-- reference -->

## Compose

Table: Compose commands

| Command | Write | What it does | Example |
| --- | --- | --- | --- |
| `=` | `= <notes / [chord] / ~ / />` | Write a phrase directly to the active pattern. | `= c4 e g c5 / b4 g f d` |
| `write` | `write <phrase>` | Replace active pattern notes with a phrase. | `write c4 e g b` |
| `append` | `append <phrase>` | Append a phrase on the next bar boundary. | `append a4 g4 e4 c4` |
| `show` | `show` | Print active pattern as phrase text & prefill editor. | `show` |
| `rows` | `rows` | Display active pattern as step-grid rows. | `rows` |
| `style` | `style <notes/intervals/tracker>` | Switch phrase display/input notation mode. | `style intervals` |
| `hear` | `hear` | Audition the active pattern immediately. | `hear` |
| `abc` | `abc [ABC notes]` | Export active pattern to ABC or import ABC notes. | `abc CDEF / G2E2` |
| `up` | `up <semitones>` | Transpose active pattern up by semitones. | `up 2` |
| `down` | `down <semitones>` | Transpose active pattern down by semitones. | `down 2` |
| `oct` | `oct <octaves>` | Shift active pattern by octaves (e.g. 1 or -1). | `oct 1` |
| `unit` | `unit [1/1/1/2/1/4/1/8/1/16/off]` | Give every note you write one length, over as many bars as it takes. off: a bar is shared by what is in it. | `unit 1/8` |
| `gate` | `gate [5..100]` | How much of its length each note you write sounds, in percent. | `gate 50` |
| `step` | `step <degrees>` | Move notes diatonically within song scale. | `step 2` |
| `inv` | `inv` | Invert melody intervals around first note. | `inv` |
| `rev` | `rev` | Reverse pattern note order (retrograde). | `rev` |
| `harm` | `harm [degrees]` | Add a diatonic harmony voice (default 2 = third). | `harm 2` |
| `copy` | `copy` | Copy active pattern notes to REPL clipboard. | `copy` |
| `paste` | `paste` | Paste REPL clipboard into active pattern. | `paste` |
| `del` | `del` | Clear all notes from active pattern. | `del` |
| `add` | `add <midi 0..127>` | Append a single MIDI note to active pattern. | `add 60` |
| `chord` | `chord <sym1> <sym2> ...` | Set the active scene chord progression. | `chord C Am F G` |
| `len` | `len [1..256]` | Show or set active pattern length in steps (1..256). | `len 19` |
| `euclid` | `euclid <hits> [steps=16] [pitch]` | Generate an evenly-spaced Euclidean rhythm or motif. | `euclid 5 16` |
| `cloud` | `cloud [low-high ...] [hits n ...] [vel n ...] [hold n ...] [low/mid/high/even] [bars n] [seed n] [chromatic] / cloud again` | Notes at random in the key, inside bounds that move: two values go from the first to the last. again: another draw. | `cloud c3-c4 c5-c6 hits 4 12 vel 40 110 low` |
| `vel` | `vel [1..127 ...] [slow/fast]` | How loud the notes are, filled in from the first to the last. slow: most of the change comes late; fast: early. | `vel 40 110` |
| `pitch` | `pitch [note ...] [slow/fast] [chromatic]` | The pitch of the notes, filled in from the first to the last in the key; their rhythm stays. | `pitch c3 c5` |
| `hold` | `hold [steps ...] [slow/fast]` | How long the notes sound, in steps or as 1/8, filled in from the first to the last. | `hold 0.5 4` |
| `cascade` | `cascade <1..32> [step n ...] [up n ...] [every n ...] [fade %] [on steps]` | Each note sets off later ones, each from the one before: scale steps, semitones, steps later, softer. | `cascade 4 step 2 every 3 fade 20` |
| `slide` | `slide [steps] / slide off [steps]` | Glide into the notes on these steps (numbered from 0, as rows shows them). | `slide 3 7 10-11` |
| `accent` | `accent [steps] / accent off [steps]` | Accent the notes on these steps (numbered from 0, as rows shows them). | `accent 0 6 12` |
| `sub` | `sub <from-to> [low-high] = <phrase> / <phrase> / sub <n> <a..p/add/dup/rep/del/keep>` | Make some steps change as the pattern loops: what is there now is A, each phrase a variant after it. | `sub 12-15 = c5 g4 / ~` |
| `drums` | `drums [kick x... snare ....x... hat x.x.]` | Write drum rows by name (x a hit, X a hard one, . a rest); the pads not named stay. Alone: show the rows. | `drums kick x... snare ....x... hat x.x.` |
| `mangle` | `mangle [name] [setting value ...] / mangle <n> <setting value .../on/off/del>` | Add or change what plays on top of the pattern: ACID, ARP, ROLL, ECHO, HUMANIZE ... | `mangle acid seed 7 density 80` |

## Sound

Table: Sound commands

| Command | Write | What it does | Example |
| --- | --- | --- | --- |
| `preset` | `preset <name>` | Fuzzy-load a Neural9, model, or voice preset. | `preset SPEECH NARRATOR` |
| `cutoff` | `cutoff [0..127 ...] / cutoff off` | Hold the filter cutoff, or sweep it through several values, over the pattern or measures. | `cutoff 20 110` |
| `mono` | `mono` | One note at a time on this track, so slides glide. | `mono` |
| `poly` | `poly` | Chords on this track. | `poly` |

## Session

Table: Session commands

| Command | Write | What it does | Example |
| --- | --- | --- | --- |
| `bpm` | `bpm <20..300>` | Set song tempo in beats per minute. | `bpm 122` |
| `tempo` | `tempo <bar> <bpm> [line/hold/late/early] / tempo swell <-50..50> / tempo off` | Bend the tempo: a point at a bar and how it goes on to the next, or a swell in every bar. | `tempo 5 90` |
| `swing` | `swing <50..75>` | Set global groove swing amount (50 straight .. 75 hard). | `swing 58` |
| `bars` | `bars <1..32>` | Resize active section length in bars. | `bars 8` |
| `meter` | `meter [num/den]` | Show or set song time signature (e.g. 4/4, 3/4, 7/8, 11/8, 13/16). | `meter 7/8` |
| `section` | `section [add [bars]/copy/repeat/remove/move <n>]` | List the sections, or change the one you are in. | `section copy` |
| `key` | `key <C..B> [scale]` | Set song root key and optional scale. | `key A MINOR` |
| `scale` | `scale <SCALE>` | Set song scale for composition & transforms. | `scale DORIAN` |
| `tuning` | `tuning <name/equal/list>` | Set song alternate tuning or temperament (just, pythagorean, meantone, 19 equal, rast, pelog, slendro). | `tuning just` |
| `play` | `play` | Start song playback. | `play` |
| `stop` | `stop` | Stop song playback. | `stop` |
| `undo` | `undo` | Undo the last edit. | `undo` |
| `redo` | `redo` | Redo the previously undone edit. | `redo` |
| `in` | `in <track> [s <n>] [m <from-to>] / in /` | Enter a track, section, measure range, or compound scope. | `in b s 4 m 1-4` |
| `out` | `out [all]` | Pop back up one context level (or all to song root). | `out` |
| `where` | `where` | Show active song, track, pattern, BPM & key. | `where` |
| `ls` | `ls [tracks/scenes/presets]` | List tracks, scenes, or available presets. | `ls tracks` |
| `help` | `help [compose/mix/spl]` | Show console help or a focused topic. | `help compose` |
| `alias` | `alias [name=cmd]` | List or define custom command shortcuts. | `alias g=view score` |
| `history` | `history` | Show recent commands (rerun with !N). | `history` |
| `stats` | `stats` | Show SPL runtime stats and loaded libraries. | `stats` |
| `clear` | `clear` | Clear the REPL output log. | `clear` |

## Mix

Table: Mix commands

| Command | Write | What it does | Example |
| --- | --- | --- | --- |
| `master` | `master <0..100>` | Set final mix master output level (0..100). | `master 85` |
| `track` | `track <n/name> / track add <poly/mono/drums> [name] / track rename <name> / track remove` | Select a track by number or name; add, rename or remove one. | `track bass` |
| `mute` | `mute [track]` | Toggle mute on active or specified track. | `mute 1` |
| `solo` | `solo [track]` | Toggle solo on active or specified track. | `solo lead` |
| `vol` | `vol [track] <0..100>` | Set track mixer level (0..100). | `vol 80` |
| `pan` | `pan [track] <-50..50>` | Set track stereo pan (-50 L .. 50 R). | `pan -15` |

## View

Table: View commands

| Command | Write | What it does | Example |
| --- | --- | --- | --- |
| `view` | `view <room>` | Switch workstation room. | `view sound` |

## Spl

Table: Spl commands

| Command | Write | What it does | Example |
| --- | --- | --- | --- |
| `let` | `let <name> = <expr>` | Bind a variable in the persistent SPL session. | `let root = 60` |
| `repeat` | `repeat <n> as <i> ... end` | Run an SPL block n times. | `repeat 4 as i say i end` |
| `for` | `for <x> in <list> ... end` | Iterate over a list in SPL. | `for n in [60,64,67] say n end` |
| `def` | `def <name>(args) ... end` | Define a reusable SPL function. | `def dbl(x) return x * 2 end` |
| `say` | `say <expr>` | Print an SPL expression to the REPL log. | `say map([1,2,3], str)` |
| `song.bpm` | `song.bpm value=<20..300>` | SPL command: set song BPM. | `song.bpm value=128` |
| `song.key` | `song.key value="<C..B>"` | SPL command: set song root key. | `song.key value="D"` |
| `song.scale` | `song.scale value="<SCALE>"` | SPL command: set song scale. | `song.scale value="DORIAN"` |
| `transport.play` | `transport.play` | SPL command: start playback. | `transport.play` |
| `transport.stop` | `transport.stop` | SPL command: stop playback. | `transport.stop` |
| `track.select` | `track.select t=<idx> / name="<name>"` | SPL command: switch active track. | `track.select t=0` |
| `track.mute` | `track.mute t=<idx> value=<true/false>` | SPL command: mute or unmute track. | `track.mute t=0 value=true` |
| `track.solo` | `track.solo t=<idx> value=<true/false>` | SPL command: solo or unsolo track. | `track.solo t=0 value=true` |
| `track.vol` | `track.vol t=<idx> value=<0..100>` | SPL command: set track volume. | `track.vol t=0 value=75` |
| `note.add` | `note.add step=<s> pitch=<n> len=<l> vel=<v>` | SPL command: add a note to active pattern. | `note.add step=0 pitch=60 len=4 vel=100` |
| `phrase.put` | `phrase.put text="<phrase>" [step=0]` | SPL command: write a phrase into active pattern. | `phrase.put text="c4 e g b"` |
| `view.set` | `view.set name="<room>"` | SPL command: switch workstation room. | `view.set name="score"` |
