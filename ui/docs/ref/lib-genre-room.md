# The genre-room library

<!-- reference -->

The genre-room library writes a lesson from the record of a genre. The lesson lets the player hear a song of the genre and then write one, a section and a part at a time.

```text
use "genre-room"
```

It brings in [`room`](lib-room.md), [`theory`](lib-theory.md), [`rhythm`](lib-rhythm.md), and their functions work too.

The machine gives a room script two things: `genre`, the record of the chosen genre, and `form`, the sections of the song. [`genre_room`](#genre-room) turns them into a room. The other functions put parts of the record into words, so a change to one sentence here changes the lesson of every genre.

The record is a map. The tempo is in `bpm`, and `meter` is a code such as "44" or "68". The scale is in `mode` and `subj`, the harmony in `chord` and `cycles`. A grid for each drum is in `drums`, such as `{K: "x...x..."}`. The letters are K for the kick, S the snare, C the clap, H the hat and O the open hat. The bass, the keys and the lead are in `themes`, as grids of scale degrees. The instruments that play them are in `who`.

The counting of a bar is in `pulse`: `steps` in a bar, `beat` the steps in a beat, `starts` the steps where the beats fall, and `name`. The examples here make small records by hand, with the fields that the function reads. The library brings in [room](lib-room.md), [theory](lib-theory.md) and [rhythm](lib-rhythm.md).

Table: Functions of genre-room

| Function | What it does |
| --- | --- |
| [`bar_steps`](#bar-steps) | Returns the number of steps in a bar of the genre. |
| [`beat_steps`](#beat-steps) | Returns the number of steps in a beat of the genre. |
| [`beats`](#beats) | Returns the number of beats in a bar of the genre. |
| [`meter_words`](#meter-words) | Returns the meter of the genre in words. |
| [`hits`](#hits) | Returns the steps where a grid has a hit, up to a number of steps. |
| [`counted`](#counted) | Returns a step as a musician counts it aloud. |
| [`counts`](#counts) | Returns several steps as a musician counts them, in one string. |
| [`lane`](#lane) | Returns the steps that a drum of the genre plays in the first bar. |
| [`on_beats`](#on-beats) | Tells whether a list of steps is every beat of the bar and nothing else. |
| [`kick_words`](#kick-words) | Returns a sentence about where the kick plays. |
| [`back_words`](#back-words) | Returns a sentence about the snare and the clap. |
| [`hat_words`](#hat-words) | Returns a sentence about the hats. |
| [`bass_words`](#bass-words) | Returns sentences about the bass: how many notes it plays, on which degrees of the scale, and how it meets the kick. |
| [`chord_words`](#chord-words) | Returns sentences about the chords: their kind, the mode, the numerals and how long each is held. |
| [`origin`](#origin) | Returns where a genre comes from: its notes if the record has some, and otherwise its family with its place. |
| [`pitch_words`](#pitch-words) | Returns the scale of the genre in words. |
| [`tempo_words`](#tempo-words) | Returns the tempo as a word: "slow" below 90 beats a minute, "medium" below 120, "quick" below 150 and "fast" from there on. |
| [`by_weight`](#by-weight) | Returns the sections of a song in the order in which the lesson writes them. |
| [`section_drums`](#section-drums) |  |
| [`drums_ask`](#drums-ask) | Returns what the lesson asks of the player for the drums of a section. |
| [`bass_ask`](#bass-ask) | Returns what the lesson asks of the player for the bass of a section. |
| [`keys_ask`](#keys-ask) | Returns what the lesson asks of the player for the keys of a section. |
| [`lead_ask`](#lead-ask) | Returns what the lesson asks of the player for the melody of a section. |
| [`why_for`](#why-for) | Why a part is written when it is, said the first time you write it. |
| [`ask_for`](#ask-for) | Returns what the lesson asks of the player for any part of a section. |
| [`section_words`](#section-words) | Returns a sentence about what a kind of section is for. |
| [`recap_for`](#recap-for) | Returns the idea to keep after a part is written. |
| [`study_room`](#study-room) | Returns a room for the study of a score. |
| [`practice_words`](#practice-words) | Returns what to listen for in the way the players share the work. |
| [`genre_room`](#genre-room) | Returns the room of a genre: one step to hear the band, a step for each part of each section, and one step to hear the finished song. |

## bar_steps

```text
bar_steps(g)
```

Returns the number of steps in a bar of the genre.

Table: Parameters of bar_steps

| Parameter | Type | Description |
| --- | --- | --- |
| `g` | map | The record of the genre. |

Returns: a whole number: 16 in 4/4, 12 in 3/4 and in 12/8.

```spl alone
use "genre-room"
say bar_steps({pulse: {steps: 16, beat: 4, starts: [0, 4, 8, 12]}})
```

```result
16
```

See also: [`beat_steps`](lib-genre-room.md#beat-steps), [`beats`](lib-genre-room.md#beats).

## beat_steps

```text
beat_steps(g)
```

Returns the number of steps in a beat of the genre.

Table: Parameters of beat_steps

| Parameter | Type | Description |
| --- | --- | --- |
| `g` | map | The record of the genre. |

Returns: a whole number: 4 when beats divide into sixteenths, 3 when they divide into three.

```spl alone
use "genre-room"
say beat_steps({pulse: {steps: 12, beat: 3, starts: [0, 3, 6, 9]}})
```

```result
3
```

See also: [`bar_steps`](lib-genre-room.md#bar-steps), [`counted`](lib-genre-room.md#counted).

## beats

```text
beats(g)
```

Returns the number of beats in a bar of the genre.

Table: Parameters of beats

| Parameter | Type | Description |
| --- | --- | --- |
| `g` | map | The record of the genre. |

Returns: a whole number.

```spl alone
use "genre-room"
say beats({pulse: {steps: 14, beat: 4, starts: [0, 4, 8]}})
```

```result
3
```

See also: [`bar_steps`](lib-genre-room.md#bar-steps), [`meter_words`](lib-genre-room.md#meter-words).

## meter_words

```text
meter_words(g)
```

Returns the meter of the genre in words.

Table: Parameters of meter_words

| Parameter | Type | Description |
| --- | --- | --- |
| `g` | map | The record of the genre. |

Returns: a string. A code it does not know gives "four beats a bar".

```spl alone
use "genre-room"
say meter_words({meter: "68"})
say meter_words({meter: "78"})
```

```result
two beats, each divided into three
seven eighths grouped 2 + 2 + 3
```

See also: [`tempo_words`](lib-genre-room.md#tempo-words), [`beats`](lib-genre-room.md#beats).

## hits

```text
hits(s, n)
```

Returns the steps where a grid has a hit, up to a number of steps.

Table: Parameters of hits

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | string | The grid, with a dot for each silent step. |
| `n` | whole number | How many steps to read. |

Returns: a list of steps, counted from 0.

```spl alone
use "genre-room"
say hits("x...x...x..x....", 16)
```

```result
[0, 4, 8, 11]
```

See also: [`lane`](lib-genre-room.md#lane), [`counts`](lib-genre-room.md#counts).

## counted

```text
counted(g, i)
```

Returns a step as a musician counts it aloud.

Table: Parameters of counted

| Parameter | Type | Description |
| --- | --- | --- |
| `g` | map | The record of the genre. |
| `i` | whole number | The step, counted from 0. |

Returns: a string such as "2 and".

```spl alone
use "genre-room"
let g = {pulse: {steps: 16, beat: 4, starts: [0, 4, 8, 12]}}
say counted(g, 0)
say counted(g, 6)
say counted(g, 7)
```

```result
1
2 and
2 a
```

See also: [`counts`](lib-genre-room.md#counts), [`count_aloud`](lib-rhythm.md#count-aloud).

## counts

```text
counts(g, steps)
```

Returns several steps as a musician counts them, in one string.

Table: Parameters of counts

| Parameter | Type | Description |
| --- | --- | --- |
| `g` | map | The record of the genre. |
| `steps` | list | Steps of the bar, counted from 0. |

Returns: a string, with commas between the steps.

```spl alone
use "genre-room"
let g = {pulse: {steps: 16, beat: 4, starts: [0, 4, 8, 12]}}
say counts(g, [0, 6, 10])
```

```result
1, 2 and, 3 and
```

See also: [`counted`](lib-genre-room.md#counted), [`hits`](lib-genre-room.md#hits).

## lane

```text
lane(g, k)
```

Returns the steps that a drum of the genre plays in the first bar.

Table: Parameters of lane

| Parameter | Type | Description |
| --- | --- | --- |
| `g` | map | The record of the genre. |
| `k` | string | The drum: "K" kick, "S" snare, "C" clap, "H" hat, "O" open hat. |

Returns: a list of steps, or an empty list when the genre does not use the drum.

```spl alone
use "genre-room"
let g = {pulse: {steps: 16, beat: 4}, drums: {K: "x...x...x...x...", C: "....x.......x..."}}
say lane(g, "C")
say lane(g, "S")
```

```result
[4, 12]
[]
```

See also: [`hits`](lib-genre-room.md#hits), [`kick_words`](lib-genre-room.md#kick-words).

## on_beats

```text
on_beats(g, steps)
```

Tells whether a list of steps is every beat of the bar and nothing else.

Table: Parameters of on_beats

| Parameter | Type | Description |
| --- | --- | --- |
| `g` | map | The record of the genre. |
| `steps` | list | Steps of the bar, counted from 0. |

Returns: `true` or `false`.

```spl alone
use "genre-room"
let g = {pulse: {steps: 16, beat: 4, starts: [0, 4, 8, 12]}}
say on_beats(g, [0, 4, 8, 12])
say on_beats(g, [0, 6, 8, 12])
```

```result
true
false
```

See also: [`lane`](lib-genre-room.md#lane), [`kick_words`](lib-genre-room.md#kick-words).

## kick_words

```text
kick_words(g)
```

Returns a sentence about where the kick plays.

Table: Parameters of kick_words

| Parameter | Type | Description |
| --- | --- | --- |
| `g` | map | The record of the genre. |

Returns: a string.

```spl alone
use "genre-room"
let g = {meter: "44", pulse: {steps: 16, beat: 4, starts: [0, 4, 8, 12]}, drums: {K: "x.....x...x....."}}
say kick_words(g)
```

```result
The kick plays on 1, 2 and, 3 and.
```

See also: [`back_words`](lib-genre-room.md#back-words), [`hat_words`](lib-genre-room.md#hat-words), [`bass_words`](lib-genre-room.md#bass-words).

## back_words

```text
back_words(g)
```

Returns a sentence about the snare and the clap. It starts with a space, so that it can follow `kick_words`.

Table: Parameters of back_words

| Parameter | Type | Description |
| --- | --- | --- |
| `g` | map | The record of the genre. |

Returns: a string, empty when neither plays.

```spl alone
use "genre-room"
let g = {pulse: {steps: 16, beat: 4, starts: [0, 4, 8, 12]}, drums: {C: "....x.......x..."}}
say back_words(g)
```

```result
 The clap comes on 2 and 4: the backbeat.
```

See also: [`kick_words`](lib-genre-room.md#kick-words), [`hat_words`](lib-genre-room.md#hat-words).

## hat_words

```text
hat_words(g)
```

Returns a sentence about the hats. It starts with a space, so that it can follow `back_words`.

Table: Parameters of hat_words

| Parameter | Type | Description |
| --- | --- | --- |
| `g` | map | The record of the genre. |

Returns: a string, empty when the hats have no simple pattern.

```spl alone
use "genre-room"
let g = {pulse: {steps: 16, beat: 4, starts: [0, 4, 8, 12]}, drums: {O: "..x...x...x...x."}}
say hat_words(g)
```

```result
 The open hat sits between the beats, pulling each one forward.
```

See also: [`kick_words`](lib-genre-room.md#kick-words), [`back_words`](lib-genre-room.md#back-words).

## bass_words

```text
bass_words(g)
```

Returns sentences about the bass: how many notes it plays, on which degrees of the scale, and how it meets the kick.

Table: Parameters of bass_words

| Parameter | Type | Description |
| --- | --- | --- |
| `g` | map | The record of the genre. |

Returns: a string.

```spl alone
use "genre-room"
let g = {pulse: {steps: 16, beat: 4, starts: [0, 4, 8, 12]}, drums: {K: "x...x...x...x..."}, themes: ["1..15...1..13..."]}
say bass_words(g)
```

```result
The bass plays 6 notes a bar, on scale degrees 1, 3, 5. 4 land with the kick, the rest between.
```

See also: [`kick_words`](lib-genre-room.md#kick-words), [`chord_words`](lib-genre-room.md#chord-words).

## chord_words

```text
chord_words(g)
```

Returns sentences about the chords: their kind, the mode, the numerals and how long each is held. A genre without chords gets words about its scale.

Table: Parameters of chord_words

| Parameter | Type | Description |
| --- | --- | --- |
| `g` | map | The record of the genre. |

Returns: a string.

```spl alone
use "genre-room"
let g = {follow: "DEG", keys: "STAB", chant: "", mode: "AEO", subj: "AEO", chord: "SEVENS", cycles: [[0, 5, 2, 6]], hold: 0}
say chord_words(g)
```

```result
The chords are seventh chords in natural minor: i VI III VII, a chord a bar.
```

See also: [`pitch_words`](lib-genre-room.md#pitch-words), [`bass_words`](lib-genre-room.md#bass-words).

## origin

```text
origin(g)
```

Returns where a genre comes from: its notes if the record has some, and otherwise its family with its place.

Table: Parameters of origin

| Parameter | Type | Description |
| --- | --- | --- |
| `g` | map | The record of the genre. |

Returns: a string.

```spl alone
use "genre-room"
say origin({family: "HOUSE", place: "Chicago"})
```

```result
HOUSE · Chicago
```

See also: [`tempo_words`](lib-genre-room.md#tempo-words), [`genre_room`](lib-genre-room.md#genre-room).

## pitch_words

```text
pitch_words(g)
```

Returns the scale of the genre in words. If the record has a tuning, the words name that too.

Table: Parameters of pitch_words

| Parameter | Type | Description |
| --- | --- | --- |
| `g` | map | The record of the genre. |

Returns: a string.

```spl alone
use "genre-room"
say pitch_words({subj: "PENT"})
say pitch_words({subj: "DOR"})
```

```result
minor pentatonic
dorian, a minor with a bright sixth
```

See also: [`chord_words`](lib-genre-room.md#chord-words).

## tempo_words

```text
tempo_words(g)
```

Returns the tempo as a word: "slow" below 90 beats a minute, "medium" below 120, "quick" below 150 and "fast" from there on.

Table: Parameters of tempo_words

| Parameter | Type | Description |
| --- | --- | --- |
| `g` | map | The record of the genre. |

Returns: a string.

```spl alone
use "genre-room"
say tempo_words({bpm: 122})
```

```result
quick
```

See also: [`meter_words`](lib-genre-room.md#meter-words), [`origin`](lib-genre-room.md#origin).

## by_weight

```text
by_weight(form)
```

Returns the sections of a song in the order in which the lesson writes them. The chorus, the drop and the head come first, the intro and the outro near the end.

Table: Parameters of by_weight

| Parameter | Type | Description |
| --- | --- | --- |
| `form` | list | The sections, each a map with `name` and `lead`, which says whether the lead plays there. |

Returns: a list of the same maps in another order.

```spl alone
use "genre-room"
let form = [{name: "INTRO", lead: false}, {name: "VERSE", lead: true}, {name: "CHORUS", lead: true}]
for sec in by_weight(form)
  say sec.name
end
```

```result
CHORUS
VERSE
INTRO
```

See also: [`weight`](lib-genre-room.md#functions-the-library-uses-itself), [`genre_room`](lib-genre-room.md#genre-room).

## section_drums

```text
section_drums(g, band)
```

Table: Parameters of section_drums

| Parameter | Type | Description |
| --- | --- | --- |
| `g` |  |  |
| `band` |  |  |

## drums_ask

```text
drums_ask(g, sec, band)
```

Returns what the lesson asks of the player for the drums of a section.

Table: Parameters of drums_ask

| Parameter | Type | Description |
| --- | --- | --- |
| `g` | map | The record of the genre. |
| `sec` | string | The name of the section, such as "CHORUS". |
| `band` |  |  |

Returns: a string.

```spl alone
use "genre-room"
let g = {pulse: {steps: 16, beat: 4, starts: [0, 4, 8, 12]}, drums: {K: "x...x...x...x...", C: "....x.......x..."}}
say drums_ask(g, "CHORUS")
```

```result
On the grid, write the CHORUS's drums. Put the kick on every beat, and the backbeat on 2 and 4.
```

See also: [`ask_for`](lib-genre-room.md#ask-for), [`bass_ask`](lib-genre-room.md#bass-ask).

## bass_ask

```text
bass_ask(g, sec, band)
```

Returns what the lesson asks of the player for the bass of a section.

Table: Parameters of bass_ask

| Parameter | Type | Description |
| --- | --- | --- |
| `g` | map | The record of the genre. |
| `sec` | string | The name of the section, such as "CHORUS". |
| `band` |  |  |

Returns: a string.

```spl alone
use "genre-room"
let g = {pulse: {steps: 16, beat: 4, starts: [0, 4, 8, 12]}, themes: ["1..15...1..13..."]}
say bass_ask(g, "VERSE")
```

```result
On the grid, write the VERSE's bass: about 6 notes in the bar, low down, on the degrees 1, 3, 5. The chords move it for you.
```

See also: [`ask_for`](lib-genre-room.md#ask-for), [`keys_ask`](lib-genre-room.md#keys-ask).

## keys_ask

```text
keys_ask(g, sec)
```

Returns what the lesson asks of the player for the keys of a section. It asks for chords when `keys` in the record is "STAB", and for a line otherwise.

Table: Parameters of keys_ask

| Parameter | Type | Description |
| --- | --- | --- |
| `g` | map | The record of the genre. |
| `sec` | string | The name of the section, such as "CHORUS". |

Returns: a string.

```spl alone
use "genre-room"
say keys_ask({keys: "STAB"}, "CHORUS")
```

```result
On the grid, write the CHORUS's keys as chords: two or three notes on the same step, short and on the rhythm. The chords after the first follow it.
```

See also: [`ask_for`](lib-genre-room.md#ask-for), [`lead_ask`](lib-genre-room.md#lead-ask).

## lead_ask

```text
lead_ask(g, sec)
```

Returns what the lesson asks of the player for the melody of a section.

Table: Parameters of lead_ask

| Parameter | Type | Description |
| --- | --- | --- |
| `g` | map | The record of the genre. |
| `sec` | string | The name of the section, such as "CHORUS". |

Returns: a string.

```spl alone
use "genre-room"
say lead_ask({}, "CHORUS")
```

```result
On the grid, write the CHORUS's melody: four notes or more, in the scale, with rests to breathe. Sing it first, then write it.
```

See also: [`ask_for`](lib-genre-room.md#ask-for), [`keys_ask`](lib-genre-room.md#keys-ask).

## why_for

```text
why_for(p)
```

Why a part is written when it is, said the first time you write it.

Table: Parameters of why_for

| Parameter | Type | Description |
| --- | --- | --- |
| `p` |  |  |

## ask_for

```text
ask_for(g, sec, p, band)
```

Returns what the lesson asks of the player for any part of a section.

Table: Parameters of ask_for

| Parameter | Type | Description |
| --- | --- | --- |
| `g` | map | The record of the genre. |
| `sec` | string | The name of the section, such as "CHORUS". |
| `p` | whole number | The part: 0 drums, 1 bass, 2 keys, 3 lead. |
| `band` |  |  |

Returns: a string.

```spl alone
use "genre-room"
say ask_for({keys: "LINE"}, "VERSE", 2)
```

```result
On the grid, write the VERSE's keys as a line: a few notes in the scale that move with the changes. The chords after the first follow it.
```

See also: [`drums_ask`](lib-genre-room.md#drums-ask), [`recap_for`](lib-genre-room.md#recap-for), [`writestep`](lib-room.md#writestep).

## section_words

```text
section_words(sec)
```

Returns a sentence about what a kind of section is for.

Table: Parameters of section_words

| Parameter | Type | Description |
| --- | --- | --- |
| `sec` | string | The name of the section, such as "CHORUS". |

Returns: a string. A name it does not know gets a general sentence.

```spl alone
use "genre-room"
say section_words("BRIDGE")
```

```result
The bridge goes somewhere new before coming home.
```

See also: [`recap_for`](lib-genre-room.md#recap-for).

## recap_for

```text
recap_for(g, sec, p, first, band)
```

Returns the idea to keep after a part is written.

Table: Parameters of recap_for

| Parameter | Type | Description |
| --- | --- | --- |
| `g` | map | The record of the genre. |
| `sec` | string | The name of the section, such as "CHORUS". |
| `p` | whole number | The part: 0 drums, 1 bass, 2 keys, 3 lead. |
| `first` | true or false | `true` for the first section written, which gives words about the genre. `false` gives words about the section. |
| `band` |  |  |

Returns: a string.

```spl alone
use "genre-room"
say recap_for({sent: "VARY"}, "CHORUS", 3, true)
say recap_for({sent: "VARY"}, "BRIDGE", 3, false)
```

```result
The lead changes each phrase a little. It is the part people sing back: the rest of the song is built to hold it.
The bridge has its lead. The bridge goes somewhere new before coming home.
```

See also: [`ask_for`](lib-genre-room.md#ask-for), [`section_words`](lib-genre-room.md#section-words).

## study_room

```text
study_room(g)
```

Returns a room for the study of a score. Its seven steps ask the player to listen, count, follow a part, change the tempo and compare two performances.

Table: Parameters of study_room

| Parameter | Type | Description |
| --- | --- | --- |
| `g` | map | The record of the study. Its `title`, `author`, `listen`, `question`, `answer`, `returnCue`, `instrument` and `edition` supply the words, and `cue` is the measure to play from. |

Returns: a map for `room`.

```spl alone
use "genre-room"
let g = {name: "STUDY", title: "Little Prelude", author: "J. S. Bach", instrument: "piano", edition: "my own",
  bpm: 80, meter: "34", pulse: {steps: 12, beat: 4, starts: [0, 4, 8]}, cue: 9,
  listen: "Listen to both hands.", question: "Which hand leads?", answer: "They take turns.", returnCue: "Hear the opening return."}
for s in study_room(g).lesson
  say f"{s.goal}: {s.ask}"
end
```

```result
Hear Little Prelude: Listen to both hands.
Count one bar: Set BPM at the top to less than 62. Count three beats a bar.
Follow one part: Which hand leads?
Tap the strong beats: Raise BPM at the top past 85. Tap only the strongest beats.
Hear the change: Hear the opening return.
Compare two takes: Press ANOTHER. Listen for a change in the attack, the speed or how close the players sound.
Try the opening again: Tap the pulse as you hum along with the tune.
```

See also: [`genre_room`](lib-genre-room.md#genre-room), [`listen_room`](lib-genre-ears.md#listen-room), [`passage`](lib-room.md#passage).

## practice_words

```text
practice_words(g)
```

Returns what to listen for in the way the players share the work. It starts with a space, so that it can follow another sentence.

Table: Parameters of practice_words

| Parameter | Type | Description |
| --- | --- | --- |
| `g` | map | The record of the genre. |

Returns: a string, empty when `practice` in the record is not "DRONE", "RESPONSE" or "INTERLOCK".

```spl alone
use "genre-room"
say practice_words({practice: "RESPONSE"})
```

```result
 Listen for one bar from the lead, then a bar from the keys.
```

See also: [`genre_room`](lib-genre-room.md#genre-room), [`listen_room`](lib-genre-ears.md#listen-room).

## genre_room

```text
genre_room(g, form)
```

Returns the room of a genre: one step to hear the band, a step for each part of each section, and one step to hear the finished song. When the record is a study, the room is that of `study_room`.

Table: Parameters of genre_room

| Parameter | Type | Description |
| --- | --- | --- |
| `g` | map | The record of the genre. |
| `form` | list | The sections of the song, each a map with `name`, `lead` and, if some parts rest, `parts`. |

Returns: a map for `room`.

```spl alone
use "genre-room"
let g = {name: "HOUSE", family: "HOUSE", place: "Chicago", bpm: 122, meter: "44", pulse: {steps: 16, beat: 4, starts: [0, 4, 8, 12]},
  mode: "AEO", subj: "AEO", follow: "DEG", chord: "SEVENS", cycles: [[0, 5, 2, 6]], hold: 0, chant: "", keys: "STAB", sent: "VARY", plan: "DANCE",
  drums: {K: "x...x...x...x..."}, themes: ["1..15...1..13..."], who: ["BASS", "ORGAN", "SYNTH"]}
let r = genre_room(g, [{name: "INTRO", lead: false, parts: [0, 1]}, {name: "DROP", lead: true}])
for s in r.lesson
  say s.goal
end
```

```result
Hear HOUSE
Write the drop's drums
Write the drop's bass
Write the drop's keys
Write the drop's lead
Write the intro's drums
Write the intro's bass
Hear your HOUSE song
```

See also: [`listen_room`](lib-genre-ears.md#listen-room), [`study_room`](lib-genre-room.md#study-room), [`writestep`](lib-room.md#writestep).

## Functions the library uses itself

These hold the words and make the small lists for the sentences above.

Table: Functions the library uses itself

| Function | What it does |
| --- | --- |
| `counts_list(g, steps)` | Returns the steps in `steps` as a list of strings, as a musician counts them. |
| `and_list(words)` | Returns the words in the list `words` as one string, with commas and an "and" before the last. |
| `degree_words(t, n)` | Returns the scale degrees that the grid `t` uses in its first `n` steps, sorted, as one string. |
| `mode_names()` | Returns the words for each code of a mode, such as "DOR". |
| `chord_names()` | Returns the words for each code of a kind of chord, such as "SEVENS". |
| `plays(g, k, otherwise)` | Returns the instrument that plays the pitched part `k` (0 bass, 1 keys, 2 lead), or `otherwise` when the record names none. |
| `sent_names()` | Returns the words for each way in which a lead shapes its phrases, such as "VARY". |
| `plan_names()` | Returns the words for each form of a song, such as "DANCE". |
| `weight(sec)` | Returns how early a section is written, from 0 for a chorus to 12 for a tag. |
| `part_name(p)` | Returns the name of the part `p`: "drums", "bass", "keys" or "lead". |

```spl alone
use "genre-room"
say and_list(["1", "2 and", "4"])
say part_name(1)
say mode_names().DOR
```

```result
1, 2 and and 4
bass
dorian, a minor with a bright sixth
```

## Related topics

- [Genres and the composer](../genres.md)
- [Rhythm from numbers](../rhythm.md)
- [Chords and voices](../chords.md)
