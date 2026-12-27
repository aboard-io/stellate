# The grooves library

<!-- reference -->

The `grooves` library holds what many genres share: chord changes by name, bars of drums, and sets of three themes. Use it with the library `genres`, which its drum bars need.

```text
use "grooves"
```

It brings in [`genres`](lib-genres.md), and their functions work too.

A bar of drums has the name `drums_` and one of the genres that play it, and a set of themes the name `themes_` and a genre. Any genre can use any of them.

Table: Functions of grooves

| Function | What it does |
| --- | --- |
| [`cycle`](#cycle) | Returns chord changes that players know by a name. |

## cycle

```text
cycle(name)
```

Returns chord changes that players know by a name.

Table: Parameters of cycle

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name, in capitals. |

Returns: a map with `name` and `chords`, for `verse`, `chorus` or `bridge`.

Errors: NO CHANGES CALLED X.

> **Note:** Dance and pop: HOUSE, FOUR, MINVAMP, ONE, DISCO, FIFTIES, SYNTH, POP, ANTHEM, UP45, AMBI, RELMIN, DROP, DRIVE, VAMP.

> **Note:** Bands and tradition: ROCK, PUNK, TWELVE, JAZZ, TWOFIVE, BOSSA, REGGAE, BOOM, GOSPEL, TANGO, JIG, PHRYG, CLASSIC, CADENCE, DORIAN, MIXOVAMP.

> **Note:** For parts of a song: VERSE, BRIDGE, TURN, OPEN, LIFT, DEPART, RISE, RETURN, RESOLVE, CLIMB, SWELL, ARISE, DRAMAT.

> **Note:** For a mood: DESC, MINOR, TENSION, DARK, STORM, STALK, PULSE, GROOVE, FLOAT, IV.

```spl alone
use "grooves"
say cycle("TWOFIVE")
say cycle("BOSSA").chords
use "genres"
genre("MINE", "")
verse(cycle("HOUSE"))
```

```result
{name: "TWOFIVE", chords: "II V I I"}
I II V I VI II V I
```

See also: [`verse`](lib-genres.md#verse), [`named`](lib-genres.md#named).

## Drum bars and themes

Each function takes nothing. A `drums_` function returns a map for `drums`, and a `themes_` function returns a list for `themes`, with the bass first, the keys second and the lead third. Here the and of a beat is the eighth note halfway to the next one.

Table: Drum bars and themes

| Function | What it does |
| --- | --- |
| `drums_bigroom()` | Kick on every beat, clap on 2 and 4, open hat on every and. |
| `drums_nu_jazz()` | Kick on every beat, snare on 2 and 4, closed hat on every and. |
| `drums_electro_body()` | Kick on every beat, snare on 2 and 4, hat on all sixteen steps. |
| `drums_bleep_techno()` | Kick on every beat and a hat on every and, with no snare. |
| `drums_girl_group()` | Kick on 1 and 3, snare on 2 and 4, hat in eighths. |
| `drums_psych_funk()` | Kick on 1, the and of 2, 3 and the and of 4, with a galloping hat. |
| `drums_boom_bap()` | Kick on 1, the and of 2 and the and of 3, snare on 2 and 4, hat in eighths. |
| `drums_rock()` | Kick on 1 and 3 with a pickup one step before 4, hat in eighths. |
| `drums_coastrock()` | Kick on 1, the and of 2 and 3, with an open hat at the end of the bar. |
| `drums_jangle_pop()` | Kick on 1, the and of 2 and 3, snare on 2 and 4, hat in eighths. |
| `drums_punk()` | Kick on every beat, snare on 2 and 4, hat in eighths. |
| `drums_death_metal()` | Kick in eighths, snare on every and, hat on all sixteen steps. |
| `drums_speed_metal()` | Kick on every beat, snare on every and, hat in eighths. |
| `drums_pop__punk()` | Kick on 1, the and of 2, 3 and the and of 4, hat in eighths. |
| `drums_ska_punk()` | Kick on 1 and 3, snare on 2 and 4, rim on every and. |
| `drums_blues()` | Kick on 1, the and of 2 and 3, with a shuffled hat. |
| `drums_sludge_metal()` | Half time: snare on 3 alone, kick on 1 and the and of 3, hat on the beats. |
| `drums_folk_rock()` | Kick on 1, the and of 2 and 3, hat in eighths and a rim on every and. |
| `drums_doom_metal()` | Kick on 1 and the and of 3, snare on 2 and 4, hat on the beats. |
| `drums_rap_rock()` | Kick on 1, 3 and the and of 4, snare on 2 and 4, hat on the beats. |
| `drums_j_jazz()` | Kick on 1 and 3, snare on 2 and 4, with a galloping hat. |
| `drums_reggae()` | One drop: kick and rim together on 3, hat on every and. |
| `drums_vaporwave()` | Half time: snare on 3, kick on 1 and the and of 3, hat on 2 and 4. |
| `drums_dramascore()` | A rim alone, every three steps from the start of the bar. |
| `drums_chip()` | Kick on 1, 3 and the and of 3, snare on 2 and 4, hat in eighths. |
| `drums_bolero()` | Hat in eighths under a rim that plays two sixteenths and holds back, with no kick. |
| `drums_filmi()` | Kick, a broken hat and a busy rim that answer one another, with no snare. |
| `drums_mtn_ctry()` | Kick on 1 and 3, snare on 2 and 4, hat on the beats. |
| `drums_synth_soul()` | Kick on 1 and 3, snare on 2 and 4, hat on every and. |
| `drums_tango()` | Kick on every beat, rim on 1, 3 and the and of 4. |
| `drums_new_wave()` | Kick on 1 and 3, snare on 2 and 4, hat on all sixteen steps. |
| `drums_shidaiqu()` | Kick on 1 and 3, snare on 2 and 4, with a shuffled hat. |
| `drums_west_swing()` | Kick on every beat, snare on 2 and 4, with a galloping hat. |
| `drums_mandopop()` | Kick on 1, the and of 2 and the and of 3, with a galloping hat. |
| `drums_fantasyscore()` | A tom alone on 1 and 3. |
| `drums_ballad()` | Kick on 1 and 3, rim on 2 and 4, nothing between. |
| `drums_breakbeat()` | Kick on 1 and twice from 3, snare on 2 and 4 with one more at the end of the bar. |
| `drums_klezmer()` | Kick on 1 and 3, rim on every beat. |
| `drums_firqa()` | Kick on 1, the and of 2 and 3 under a galloping rim, hat on 2 and 4. |
| `drums_kunqu()` | Hat on 2 and 4, rim on 1 and 3, with no kick. |
| `themes_house()` | Bass on the and of each beat, short chords, and a lead that climbs by steps. |
| `themes_techno()` | Broken bass, keys that run up and down the scale, and a lead of two long notes. |
| `themes_disco()` | Bass in octaves on the eighths, chords on 2 and 4, and a short falling lead. |
| `themes_funk()` | A bass with jumps and gaps, chords on every and, and a lively lead. |
| `themes_boom_bap()` | A slow bass, two held chords, and a lead with space round it. |
| `themes_rock()` | Root notes in eighths, chords in a riff, and a lead that climbs and falls. |
| `themes_punk()` | Root notes and chords in eighths, with a lead in quarter notes. |
| `themes_blues()` | A shuffled bass on 1, 5 and 6, chords after the beat, and one long note that falls to 1. |
| `themes_jazz()` | A bass that walks up the seventh chord, two chord strikes, and a lead of falling pairs. |
| `themes_ambient()` | One held note in the bass, one held chord, and three long notes on top. |
| `themes_chip()` | Bass in octaves, keys that run up and down a chord, and a lead made of its notes. |
| `themes_country()` | Bass on 1 and 5, chords on 2 and 4, and a lead that goes up three steps and back. |
| `themes_synthpop()` | Bass in eighths with octave jumps, two long chords, and a falling lead. |
| `themes_gospel()` | A bass that climbs to 6, chords that lean over the beat, and a slow lead. |
| `themes_trap()` | Two long bass notes, keys that never rest, and a late lead. |
| `themes_afrobeat()` | A syncopated bass, chords in pairs on the ands, and a lead with a call and an answer. |
| `themes_dub()` | A heavy bass with rests, chords on every and, and three long lead notes. |
| `themes_kraut()` | Bass and keys on the root in eighths, with two long notes above. |
| `themes_dream_pop()` | A slow bass, one held chord, and three long lead notes. |
| `themes_waltz()` | For 3/4: bass on 1, chords on 2 and 3, and a short falling lead. |
| `themes_ska()` | A walking bass in eighths, chords on every and, and a singing lead. |
| `themes_cumbia()` | Bass on 1, 5 and 1, chords on every and, and a winding lead. |
| `themes_tango()` | Bass on the beats with a push into the next bar, chords with it, and a falling lead. |
| `themes_polka()` | Bass on 1 and 5, chords on 2 and 4, and a lead that climbs an octave and returns. |
| `themes_highlife()` | A syncopated bass, keys that roll through the chord, and a bright lead. |
| `themes_swing()` | A walking bass, chords in short pushes, and a lead in quarter notes. |
| `themes_samba()` | Bass on the beat and a sixteenth before the next, with syncopated chords. |
| `themes_reggaeton()` | Bass and chords on a pattern of three, three and two, with a lead in quarter notes. |
| `themes_city_pop()` | Bass with octave jumps, long chords after the beat, and a lead that rises first. |
| `themes_ballad()` | Two bass notes a bar, keys that roll through the chord, and a slow lead. |
| `themes_garage()` | Bass on 1, 4 and 5 in eighths, chords in a riff, and a lead that falls to 1. |
| `themes_chorale()` | Three lines that move together, a chord on each beat. |
| `themes_bluegrass()` | Bass on 1 and 5, chords on every and, and a lead in running eighths. |
| `themes_mariachi()` | For 12 steps: bass on 1 and 5, chords after it, and a lead in quarter notes. |
| `themes_trip_hop()` | A long bass note with two more after it, one held chord, and a sparse lead. |
| `themes_salsa()` | A bass that leaves out beat 1, keys that roll through the chord, and a lead ahead of the beat. |
| `themes_ragtime()` | Bass on 1 and 5, chords on every and, and a syncopated lead. |
| `themes_big_beat()` | A pushing bass, chords that go with it, and two long lead notes. |
| `themes_merengue()` | Bass on 1 and 5, keys in running eighths, and a lead in quarter notes. |
| `themes_bachata()` | Bass on the beat and a step ahead of the next one, with keys that roll through the chord. |
| `themes_grunge()` | Bass on 1, 6 and 4 in eighths, chords in a riff, and four plain lead notes. |
| `themes_prog_rock()` | Bass that goes up and down an octave, two long chords, and a long lead. |
| `themes_yacht_rock()` | Bass with octave jumps, a chord on each beat, and a lead that rises first. |
| `themes_new_jack()` | A broken bass, chords one step after the beat, and a lead with short breaths. |
| `themes_g__funk()` | A bass with a slide to the octave, two held chords, and a high slow lead. |
| `themes_klezmer()` | Bass on 1 and 5, chords on 2 and 4, and a lead that falls below 1 and comes back. |
| `themes_fado()` | Bass on 1 and 5, keys in running eighths, and a sighing lead. |
| `themes_gamelan()` | Two long bass notes under two lines that run in opposite directions. |
| `themes_barbershop()` | Bass on 1 and 5, two long chords, and a lead in quarter notes. |

```spl alone
use "genres"
use "grooves"
say drums_breakbeat()
say themes_disco()
genre("MINE", "")
drums(drums_breakbeat())
themes(themes_disco())
design.genre.make
say song.name
```

```result
{K: "x.......xx......", S: "....x.......x..x", H: "x.x.x.x.x.x.x.x."}
["1.8.1.8.1.8.1.8.", "....5-......5-..", ".......5-4--3---"]
MINE 3
```

## Related topics

- [Genres and the composer](../genres.md)
- [Rhythm from numbers](../rhythm.md)
