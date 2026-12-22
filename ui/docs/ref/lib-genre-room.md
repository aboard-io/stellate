# The genre-room library

<!-- reference -->

A GENRE ROOM: a lesson in any genre, read from the genre itself (use "genre-room"). The machine hands the room the.

```text
use "genre-room"
```

It brings in [`room`](lib-room.md), [`theory`](lib-theory.md), [`rhythm`](lib-rhythm.md), and their functions work too.

Table: Functions of genre-room

| Function | What it does |
| --- | --- |
| [`bar_steps`](#bar-steps) | Steps in a bar, and steps in a beat: 4/4 counts sixteenths, 3/4 twelve sixteenths, 12/8 twelve triplet eighths. |
| [`beat_steps`](#beat-steps) |  |
| [`beats`](#beats) |  |
| [`meter_words`](#meter-words) |  |
| [`hits`](#hits) | The steps of the first bar where a lane (or a theme) plays: "x...x..." -> [0, 4]. |
| [`counted`](#counted) | A step as it is counted aloud: 0 -> "1", 2 -> "1 and", 1 -> "1 e", 3 -> "1 a" (triplets: "1", "1 trip", "1 let"). |
| [`counts_list`](#counts-list) |  |
| [`and_list`](#and-list) | "a", "a and b", "a, b and c". |
| [`counts`](#counts) |  |
| [`lane`](#lane) |  |
| [`on_beats`](#on-beats) | Every step of the list is a beat, and every beat is there. |
| [`kick_words`](#kick-words) |  |
| [`back_words`](#back-words) |  |
| [`hat_words`](#hat-words) |  |
| [`degree_words`](#degree-words) |  |
| [`bass_words`](#bass-words) |  |
| [`mode_names`](#mode-names) |  |
| [`chord_names`](#chord-names) |  |
| [`chord_words`](#chord-words) |  |
| [`plays`](#plays) |  |
| [`sent_names`](#sent-names) |  |
| [`plan_names`](#plan-names) |  |
| [`origin`](#origin) | A map date is a reference point, not a claim about the birth of a tradition. |
| [`pitch_words`](#pitch-words) |  |
| [`tempo_words`](#tempo-words) |  |
| [`weight`](#weight) | How much a section carries, by its name: the chorus, the drop or the head first (where the melody lives), the intro and the outro last. |
| [`by_weight`](#by-weight) |  |
| [`part_name`](#part-name) |  |
| [`drums_ask`](#drums-ask) |  |
| [`bass_ask`](#bass-ask) |  |
| [`keys_ask`](#keys-ask) |  |
| [`lead_ask`](#lead-ask) |  |
| [`ask_for`](#ask-for) |  |
| [`section_words`](#section-words) | What a kind of section is for, said when you start writing it. |
| [`recap_for`](#recap-for) | The first time a part is written, what the genre does with it; after that, what this section asks of it. |
| [`study_room`](#study-room) |  |
| [`practice_words`](#practice-words) | How the parts of a tradition's ensemble share the work, said while you listen (the genre's practice). |
| [`genre_room`](#genre-room) |  |

## bar_steps

```text
bar_steps(g)
```

Steps in a bar, and steps in a beat: 4/4 counts sixteenths, 3/4 twelve sixteenths, 12/8 twelve triplet eighths.

Table: Parameters of bar_steps

| Parameter | Type | Description |
| --- | --- | --- |
| `g` |  |  |

## beat_steps

```text
beat_steps(g)
```

Table: Parameters of beat_steps

| Parameter | Type | Description |
| --- | --- | --- |
| `g` |  |  |

## beats

```text
beats(g)
```

Table: Parameters of beats

| Parameter | Type | Description |
| --- | --- | --- |
| `g` |  |  |

## meter_words

```text
meter_words(g)
```

Table: Parameters of meter_words

| Parameter | Type | Description |
| --- | --- | --- |
| `g` |  |  |

## hits

```text
hits(s, n)
```

The steps of the first bar where a lane (or a theme) plays: "x...x..." -> [0, 4].

Table: Parameters of hits

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |
| `n` |  |  |

## counted

```text
counted(g, i)
```

A step as it is counted aloud: 0 -> "1", 2 -> "1 and", 1 -> "1 e", 3 -> "1 a" (triplets: "1", "1 trip", "1 let").

Table: Parameters of counted

| Parameter | Type | Description |
| --- | --- | --- |
| `g` |  |  |
| `i` |  |  |

## counts_list

```text
counts_list(g, steps)
```

Table: Parameters of counts_list

| Parameter | Type | Description |
| --- | --- | --- |
| `g` |  |  |
| `steps` |  |  |

## and_list

```text
and_list(words)
```

"a", "a and b", "a, b and c".

Table: Parameters of and_list

| Parameter | Type | Description |
| --- | --- | --- |
| `words` |  |  |

## counts

```text
counts(g, steps)
```

Table: Parameters of counts

| Parameter | Type | Description |
| --- | --- | --- |
| `g` |  |  |
| `steps` |  |  |

## lane

```text
lane(g, k)
```

Table: Parameters of lane

| Parameter | Type | Description |
| --- | --- | --- |
| `g` |  |  |
| `k` |  |  |

## on_beats

```text
on_beats(g, steps)
```

Every step of the list is a beat, and every beat is there.

Table: Parameters of on_beats

| Parameter | Type | Description |
| --- | --- | --- |
| `g` |  |  |
| `steps` |  |  |

## kick_words

```text
kick_words(g)
```

Table: Parameters of kick_words

| Parameter | Type | Description |
| --- | --- | --- |
| `g` |  |  |

## back_words

```text
back_words(g)
```

Table: Parameters of back_words

| Parameter | Type | Description |
| --- | --- | --- |
| `g` |  |  |

## hat_words

```text
hat_words(g)
```

Table: Parameters of hat_words

| Parameter | Type | Description |
| --- | --- | --- |
| `g` |  |  |

## degree_words

```text
degree_words(t, n)
```

Table: Parameters of degree_words

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |
| `n` |  |  |

## bass_words

```text
bass_words(g)
```

Table: Parameters of bass_words

| Parameter | Type | Description |
| --- | --- | --- |
| `g` |  |  |

## mode_names

```text
mode_names()
```

## chord_names

```text
chord_names()
```

## chord_words

```text
chord_words(g)
```

Table: Parameters of chord_words

| Parameter | Type | Description |
| --- | --- | --- |
| `g` |  |  |

## plays

```text
plays(g, k, otherwise)
```

Table: Parameters of plays

| Parameter | Type | Description |
| --- | --- | --- |
| `g` |  |  |
| `k` |  |  |
| `otherwise` |  |  |

## sent_names

```text
sent_names()
```

## plan_names

```text
plan_names()
```

## origin

```text
origin(g)
```

A map date is a reference point, not a claim about the birth of a tradition.

Table: Parameters of origin

| Parameter | Type | Description |
| --- | --- | --- |
| `g` |  |  |

## pitch_words

```text
pitch_words(g)
```

Table: Parameters of pitch_words

| Parameter | Type | Description |
| --- | --- | --- |
| `g` |  |  |

## tempo_words

```text
tempo_words(g)
```

Table: Parameters of tempo_words

| Parameter | Type | Description |
| --- | --- | --- |
| `g` |  |  |

## weight

```text
weight(sec)
```

How much a section carries, by its name: the chorus, the drop or the head first (where the melody lives), the intro and the outro last. A name not listed sits in the middle, ahead if the lead plays in it.

Table: Parameters of weight

| Parameter | Type | Description |
| --- | --- | --- |
| `sec` |  |  |

## by_weight

```text
by_weight(form)
```

Table: Parameters of by_weight

| Parameter | Type | Description |
| --- | --- | --- |
| `form` |  |  |

## part_name

```text
part_name(p)
```

Table: Parameters of part_name

| Parameter | Type | Description |
| --- | --- | --- |
| `p` |  |  |

## drums_ask

```text
drums_ask(g, sec)
```

Table: Parameters of drums_ask

| Parameter | Type | Description |
| --- | --- | --- |
| `g` |  |  |
| `sec` |  |  |

## bass_ask

```text
bass_ask(g, sec)
```

Table: Parameters of bass_ask

| Parameter | Type | Description |
| --- | --- | --- |
| `g` |  |  |
| `sec` |  |  |

## keys_ask

```text
keys_ask(g, sec)
```

Table: Parameters of keys_ask

| Parameter | Type | Description |
| --- | --- | --- |
| `g` |  |  |
| `sec` |  |  |

## lead_ask

```text
lead_ask(g, sec)
```

Table: Parameters of lead_ask

| Parameter | Type | Description |
| --- | --- | --- |
| `g` |  |  |
| `sec` |  |  |

## ask_for

```text
ask_for(g, sec, p)
```

Table: Parameters of ask_for

| Parameter | Type | Description |
| --- | --- | --- |
| `g` |  |  |
| `sec` |  |  |
| `p` |  |  |

## section_words

```text
section_words(sec)
```

What a kind of section is for, said when you start writing it.

Table: Parameters of section_words

| Parameter | Type | Description |
| --- | --- | --- |
| `sec` |  |  |

## recap_for

```text
recap_for(g, sec, p, first)
```

The first time a part is written, what the genre does with it; after that, what this section asks of it.

Table: Parameters of recap_for

| Parameter | Type | Description |
| --- | --- | --- |
| `g` |  |  |
| `sec` |  |  |
| `p` |  |  |
| `first` |  |  |

## study_room

```text
study_room(g)
```

Table: Parameters of study_room

| Parameter | Type | Description |
| --- | --- | --- |
| `g` |  |  |

## practice_words

```text
practice_words(g)
```

How the parts of a tradition's ensemble share the work, said while you listen (the genre's practice).

Table: Parameters of practice_words

| Parameter | Type | Description |
| --- | --- | --- |
| `g` |  |  |

## genre_room

```text
genre_room(g, form)
```

Table: Parameters of genre_room

| Parameter | Type | Description |
| --- | --- | --- |
| `g` |  |  |
| `form` |  |  |
