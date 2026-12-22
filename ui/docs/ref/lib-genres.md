# The genres library

<!-- reference -->

A genre's own words (ui/spl/genres/*.spl): what the band is given to write songs from, said the way a player would.

```text
use "genres"
```

It brings in [`euclid`](lib-euclid.md), and their functions work too.

Table: Functions of genres

| Function | What it does |
| --- | --- |
| [`genre`](#genre) | ---- the start a new genre, NAME, of FAMILY ("" for a family of its own), its drummer's bar empty. |
| [`tradition`](#tradition) | The musical grouping in the catalogue, independent of the source template. |
| [`tempo`](#tempo) | Beats a minute, and how far the off-beats lean late (0 straight, to 90). |
| [`motion_insert`](#motion-insert) | Mix a built-in insert with the part's sweep or swell. |
| [`dice_score`](#dice-score) | An optional historical score game available in Compose. |
| [`temperament`](#temperament) | A named tuning from Chords, resolved when compiling the genre. |
| [`practice`](#practice) | How the players share space. |
| [`meter`](#meter) | Set the meter before writing the parts. |
| [`key`](#key) | The key the songs start in ("A", "C#"), the mode the chords are built in, the scale the themes walk. |
| [`harmony`](#harmony) | How rich the chords are (PLAIN SEVENS NINE DOM7 JAZZ) and how the themes move with them (DEG by degrees, SEMI by semitones, NONE: they stay). |
| [`form`](#form) | The form a song takes (SONG DANCE HEAD BLUES DUB ARC) and the bars of a full section (8, 12 or 16). |
| [`changes`](#changes) | ---- the changes: a bar a chord, numerals of the mode ("II V I VI"), or one of the named ones (cycle("HOUSE"), in the grooves library). |
| [`named`](#named) | Changes with a name of their own: verse(named("TWELVE", "I I I I IV IV I I V IV I I")). |
| [`verse`](#verse) |  |
| [`chorus`](#chorus) |  |
| [`bridge`](#bridge) |  |
| [`drums`](#drums) | ---- the drummer's bar: a map, a lane a letter (K kick, S snare, C clap, H hat, O open hat, T tom, R rim, B bell), each a line of x (a hit), X (an accent) and . |
| [`lane`](#lane) | One drum alone: said one after another under a ruler, the bar reads as a score. |
| [`four`](#four) | Lines a drummer says in a word (16 steps). |
| [`backbeat`](#backbeat) |  |
| [`offbeats`](#offbeats) |  |
| [`eighths`](#eighths) |  |
| [`sixteenths`](#sixteenths) |  |
| [`spread`](#spread) | N hits spread as evenly as STEPS allow, turned ROT steps (euclid: 3 in 8, 5 in 16 ...). |
| [`themes`](#themes) | ---- the themes: the bass's, the keys', the lead's. |
| [`bassline`](#bassline) | One theme alone, by its chair. |
| [`comp`](#comp) |  |
| [`tune`](#tune) |  |
| [`drummer`](#drummer) | ---- the band. |
| [`bass`](#bass) | The bass: the sound, who plays it, whether it walks in solos (1). |
| [`keyplayer`](#keyplayer) | The keys: the sound, who plays and how they look, and whether the theme is played as chords (STAB) or as a line (LINE). |
| [`chair3`](#chair3) | (the keys' old name, as the factory's scripts say it). |
| [`lead`](#lead) | The lead: the sound, who and their look, how the sentences go (VARY LONG HOLD AABB), the amp (NONE CLEAN WAH JAZZ DRIVE CRUNCH FUZZ NYLON WASH). |
| [`colour`](#colour) | A member's colour (0 drums, 1 bass, 2 chair 3, 3 lead): the insert (OFF SOFT HARD FUZZ CRUSH CHOR PHASR FLANG), how much and how wet; the chorus, delay and reverb sends; the LFO (NONE TREM WOB VIB), its depth and division (FREE 8 4 2 1 2BAR 4BAR); the pan, left below 0. |
| [`rules`](#rules) | How the band plays together: HOLD (1: chords that change every bar are held two), ANCHOR (1: long notes off the chord are moved onto it), GLUE (how hard the band is pressed together), and its habits (ACID HARM HUMAN LOCK SQUARE LEADGTR LEAN SPLIT NOKIT TREM ROLLS). |
| [`began`](#began) | ---- where it comes from: the year it began (negative: BC), the place ("" if nobody agrees), whose date it is. |
| [`placed`](#placed) | Its place on COMPOSE's map (0..1 across and up) and how it was put there; the genres nearest it. |
| [`notes`](#notes) | ---- what it is (GENRE DESIGN's ABOUT): notes, tags, a tempo range (a song's tempo picked in it by the seed). |
| [`tags`](#tags) |  |
| [`tempos`](#tempos) |  |
| [`variation`](#variation) | ---- variations of theme T (0 bass, 1 keys, 2 lead): KIND UP (N degrees), SHIFT (N steps later), THIN (to every Nth beat), ORN (a neighbour after every Nth note), REV (backwards); W its weight, 0..9. |
| [`edited`](#edited) | One written out, a step a character as a theme (the drums: lane letters, each its steps). |
| [`vary`](#vary) | How often (percent) a section plays a variation rather than the theme. |
| [`section`](#section) | ---- a form of its own, a section at a time: ROLE (INTRO VERSE CHORUS BRIDGE BUILD DROP BREAK HEAD SOLO TAG OUTRO), BARS (0 the genre's section), REPS in a row, KEEP the chance it plays (percent); what the bass, keys and lead play there: -1 any, 0 the theme, K its variation K. |
| [`sectiondrums`](#sectiondrums) | And what the drums play there too: -1 any, 0 their pattern, K their variation K. |
| [`each`](#each) | ---- the rules a song keeps (GENRE DESIGN's RULES) variations change each N bars (0 each section). |
| [`songlength`](#songlength) | The song's length in bars, at least LO and at most HI (0 any). |
| [`must`](#must) | The sections every song has. |
| [`norepeat`](#norepeat) | Never the same section twice running. |
| [`energy`](#energy) | The energy across the song: AUTO RISE FALL ARC WAVE FLAT. |
| [`keychange`](#keychange) | The key change at the peak: -1 none, 0 now and then, 1 to 3 up that many semitones. |
| [`rulescode`](#rulescode) | The genre's rules as SPL the generator calls: sections(form), variation(part, section, bar, now), bar(part, section, bar, steps). |
| [`prog`](#prog) | ---- a genre as a sketch song: named parts, and what each section of its own form plays progression I (from 0: VERSE CHORUS BRIDGE are 0 1 2, more after them), its name and its chords: numerals of the mode, a quality after a colon (MAJ MIN 7 MAJ7 M7 DIM ...), beats after a star ("I VI:MIN IV V:7*2"); none of either: the genre's CHORDS, a bar. |
| [`dropprog`](#dropprog) | Progression I taken out (the ones after it move up). |
| [`theme`](#theme) | Theme I of a chair ("bass", "keys" or "lead"; 0 is the chair's first, what themes() says), its name and its steps. |
| [`drumbar`](#drumbar) | Drum bar I (0 is the first, what drums() says), its name and its lanes, as drums() takes them. |
| [`sectionplays`](#sectionplays) | What the last section plays, each part by its name: "" its default (the progression its role plays, the first theme, the first drum bar), "ANY" one the dice choose. |
| [`fromsong`](#fromsong) | ---- a genre from the open song, to change: its sections, progressions, themes and drum bars (NEW GENRE FROM THIS SONG), in place of genre(). |

## genre

```text
genre(name, family)
```

---- the start a new genre, NAME, of FAMILY ("" for a family of its own), its drummer's bar empty.

Table: Parameters of genre

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |
| `family` |  |  |

## tradition

```text
tradition(group)
```

The musical grouping in the catalogue, independent of the source template.

Table: Parameters of tradition

| Parameter | Type | Description |
| --- | --- | --- |
| `group` |  |  |

## tempo

```text
tempo(bpm, swing)
```

Beats a minute, and how far the off-beats lean late (0 straight, to 90).

Table: Parameters of tempo

| Parameter | Type | Description |
| --- | --- | --- |
| `bpm` |  |  |
| `swing` |  |  |

## motion_insert

```text
motion_insert(m, device, low, high)
```

Mix a built-in insert with the part's sweep or swell. Member 0..3, mix in percent. Use "OFF" to remove it. Swap the two percentages to fade the effect out as the part opens.

Table: Parameters of motion_insert

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `device` |  |  |
| `low` |  |  |
| `high` |  |  |

## dice_score

```text
dice_score(id)
```

An optional historical score game available in Compose.

Table: Parameters of dice_score

| Parameter | Type | Description |
| --- | --- | --- |
| `id` |  |  |

## temperament

```text
temperament(name)
```

A named tuning from Chords, resolved when compiling the genre.

Table: Parameters of temperament

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |

## practice

```text
practice(name)
```

How the players share space. AUTO keeps the style defaults.

Table: Parameters of practice

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |

## meter

```text
meter(m)
```

Set the meter before writing the parts. 12/8 uses triplet steps, the rest sixteenths.

Table: Parameters of meter

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |

## key

```text
key(note, mode, scale)
```

The key the songs start in ("A", "C#"), the mode the chords are built in, the scale the themes walk.

Table: Parameters of key

| Parameter | Type | Description |
| --- | --- | --- |
| `note` |  |  |
| `mode` |  |  |
| `scale` |  |  |

## harmony

```text
harmony(chords, follow)
```

How rich the chords are (PLAIN SEVENS NINE DOM7 JAZZ) and how the themes move with them (DEG by degrees, SEMI by semitones, NONE: they stay).

Table: Parameters of harmony

| Parameter | Type | Description |
| --- | --- | --- |
| `chords` |  |  |
| `follow` |  |  |

## form

```text
form(plan, bars)
```

The form a song takes (SONG DANCE HEAD BLUES DUB ARC) and the bars of a full section (8, 12 or 16).

Table: Parameters of form

| Parameter | Type | Description |
| --- | --- | --- |
| `plan` |  |  |
| `bars` |  |  |

## changes

```text
changes(c, x)
```

---- the changes: a bar a chord, numerals of the mode ("II V I VI"), or one of the named ones (cycle("HOUSE"), in the grooves library).

Table: Parameters of changes

| Parameter | Type | Description |
| --- | --- | --- |
| `c` |  |  |
| `x` |  |  |

## named

```text
named(name, chords)
```

Changes with a name of their own: verse(named("TWELVE", "I I I I IV IV I I V IV I I")).

Table: Parameters of named

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |
| `chords` |  |  |

## verse

```text
verse(x)
```

Table: Parameters of verse

| Parameter | Type | Description |
| --- | --- | --- |
| `x` |  |  |

## chorus

```text
chorus(x)
```

Table: Parameters of chorus

| Parameter | Type | Description |
| --- | --- | --- |
| `x` |  |  |

## bridge

```text
bridge(x)
```

Table: Parameters of bridge

| Parameter | Type | Description |
| --- | --- | --- |
| `x` |  |  |

## drums

```text
drums(lanes)
```

---- the drummer's bar: a map, a lane a letter (K kick, S snare, C clap, H hat, O open hat, T tom, R rim, B bell), each a line of x (a hit), X (an accent) and . (a rest).

Table: Parameters of drums

| Parameter | Type | Description |
| --- | --- | --- |
| `lanes` |  |  |

## lane

```text
lane(letter, line)
```

One drum alone: said one after another under a ruler, the bar reads as a score.

Table: Parameters of lane

| Parameter | Type | Description |
| --- | --- | --- |
| `letter` |  |  |
| `line` |  |  |

## four

```text
four()
```

Lines a drummer says in a word (16 steps).

## backbeat

```text
backbeat()
```

## offbeats

```text
offbeats()
```

## eighths

```text
eighths()
```

## sixteenths

```text
sixteenths()
```

## spread

```text
spread(n, steps, rot)
```

N hits spread as evenly as STEPS allow, turned ROT steps (euclid: 3 in 8, 5 in 16 ...).

Table: Parameters of spread

| Parameter | Type | Description |
| --- | --- | --- |
| `n` |  |  |
| `steps` |  |  |
| `rot` |  |  |

## themes

```text
themes(three)
```

---- the themes: the bass's, the keys', the lead's. A step a character: 1..9 a degree of the scale, a b c one to three degrees below 1, . a rest, - the note before held; one bar, or two.

Table: Parameters of themes

| Parameter | Type | Description |
| --- | --- | --- |
| `three` |  |  |

## bassline

```text
bassline(line)
```

One theme alone, by its chair.

Table: Parameters of bassline

| Parameter | Type | Description |
| --- | --- | --- |
| `line` |  |  |

## comp

```text
comp(line)
```

Table: Parameters of comp

| Parameter | Type | Description |
| --- | --- | --- |
| `line` |  |  |

## tune

```text
tune(line)
```

Table: Parameters of tune

| Parameter | Type | Description |
| --- | --- | --- |
| `line` |  |  |

## drummer

```text
drummer(sound, kit, level, tone)
```

---- the band. LEVEL is the member's level in half dB, TONE its low-pass (0 open .. 3 dark) the drummer: the sound, the kit's character (10 TIGHT DEEP 80 STD PERC).

Table: Parameters of drummer

| Parameter | Type | Description |
| --- | --- | --- |
| `sound` |  |  |
| `kit` |  |  |
| `level` |  |  |
| `tone` |  |  |

## bass

```text
bass(sound, who, walk, level, tone)
```

The bass: the sound, who plays it, whether it walks in solos (1).

Table: Parameters of bass

| Parameter | Type | Description |
| --- | --- | --- |
| `sound` |  |  |
| `who` |  |  |
| `walk` |  |  |
| `level` |  |  |
| `tone` |  |  |

## keyplayer

```text
keyplayer(sound, who, look, plays, level, tone)
```

The keys: the sound, who plays and how they look, and whether the theme is played as chords (STAB) or as a line (LINE).

Table: Parameters of keyplayer

| Parameter | Type | Description |
| --- | --- | --- |
| `sound` |  |  |
| `who` |  |  |
| `look` |  |  |
| `plays` |  |  |
| `level` |  |  |
| `tone` |  |  |

## chair3

```text
chair3(sound, who, look, plays, level, tone)
```

(the keys' old name, as the factory's scripts say it).

Table: Parameters of chair3

| Parameter | Type | Description |
| --- | --- | --- |
| `sound` |  |  |
| `who` |  |  |
| `look` |  |  |
| `plays` |  |  |
| `level` |  |  |
| `tone` |  |  |

## lead

```text
lead(sound, who, look, sentence, amp, level, tone)
```

The lead: the sound, who and their look, how the sentences go (VARY LONG HOLD AABB), the amp (NONE CLEAN WAH JAZZ DRIVE CRUNCH FUZZ NYLON WASH).

Table: Parameters of lead

| Parameter | Type | Description |
| --- | --- | --- |
| `sound` |  |  |
| `who` |  |  |
| `look` |  |  |
| `sentence` |  |  |
| `amp` |  |  |
| `level` |  |  |
| `tone` |  |  |

## colour

```text
colour(m, insert, amount, mix, chorus, delay, reverb, lfo, depth, sync, pan)
```

A member's colour (0 drums, 1 bass, 2 chair 3, 3 lead): the insert (OFF SOFT HARD FUZZ CRUSH CHOR PHASR FLANG), how much and how wet; the chorus, delay and reverb sends; the LFO (NONE TREM WOB VIB), its depth and division (FREE 8 4 2 1 2BAR 4BAR); the pan, left below 0.

Table: Parameters of colour

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `insert` |  |  |
| `amount` |  |  |
| `mix` |  |  |
| `chorus` |  |  |
| `delay` |  |  |
| `reverb` |  |  |
| `lfo` |  |  |
| `depth` |  |  |
| `sync` |  |  |
| `pan` |  |  |

## rules

```text
rules(hold, anchor, glue, habits)
```

How the band plays together: HOLD (1: chords that change every bar are held two), ANCHOR (1: long notes off the chord are moved onto it), GLUE (how hard the band is pressed together), and its habits (ACID HARM HUMAN LOCK SQUARE LEADGTR LEAN SPLIT NOKIT TREM ROLLS).

Table: Parameters of rules

| Parameter | Type | Description |
| --- | --- | --- |
| `hold` |  |  |
| `anchor` |  |  |
| `glue` |  |  |
| `habits` |  |  |

## began

```text
began(year, place, source)
```

---- where it comes from: the year it began (negative: BC), the place ("" if nobody agrees), whose date it is.

Table: Parameters of began

| Parameter | Type | Description |
| --- | --- | --- |
| `year` |  |  |
| `place` |  |  |
| `source` |  |  |

## placed

```text
placed(x, y, how, kin)
```

Its place on COMPOSE's map (0..1 across and up) and how it was put there; the genres nearest it.

Table: Parameters of placed

| Parameter | Type | Description |
| --- | --- | --- |
| `x` |  |  |
| `y` |  |  |
| `how` |  |  |
| `kin` |  |  |

## notes

```text
notes(text)
```

---- what it is (GENRE DESIGN's ABOUT): notes, tags, a tempo range (a song's tempo picked in it by the seed).

Table: Parameters of notes

| Parameter | Type | Description |
| --- | --- | --- |
| `text` |  |  |

## tags

```text
tags(words)
```

Table: Parameters of tags

| Parameter | Type | Description |
| --- | --- | --- |
| `words` |  |  |

## tempos

```text
tempos(lo, hi)
```

Table: Parameters of tempos

| Parameter | Type | Description |
| --- | --- | --- |
| `lo` |  |  |
| `hi` |  |  |

## variation

```text
variation(t, kind, n, w)
```

---- variations of theme T (0 bass, 1 keys, 2 lead): KIND UP (N degrees), SHIFT (N steps later), THIN (to every Nth beat), ORN (a neighbour after every Nth note), REV (backwards); W its weight, 0..9. T 3 the drums: SHIFT, THIN, FILL (the last N beats a roll), REV.

Table: Parameters of variation

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |
| `kind` |  |  |
| `n` |  |  |
| `w` |  |  |

## edited

```text
edited(t, line, w, name)
```

One written out, a step a character as a theme (the drums: lane letters, each its steps).

Table: Parameters of edited

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |
| `line` |  |  |
| `w` |  |  |
| `name` |  |  |

## vary

```text
vary(pct)
```

How often (percent) a section plays a variation rather than the theme.

Table: Parameters of vary

| Parameter | Type | Description |
| --- | --- | --- |
| `pct` |  |  |

## section

```text
section(role, bars, reps, keep, low, mid, top)
```

---- a form of its own, a section at a time: ROLE (INTRO VERSE CHORUS BRIDGE BUILD DROP BREAK HEAD SOLO TAG OUTRO), BARS (0 the genre's section), REPS in a row, KEEP the chance it plays (percent); what the bass, keys and lead play there: -1 any, 0 the theme, K its variation K.

Table: Parameters of section

| Parameter | Type | Description |
| --- | --- | --- |
| `role` |  |  |
| `bars` |  |  |
| `reps` |  |  |
| `keep` |  |  |
| `low` |  |  |
| `mid` |  |  |
| `top` |  |  |

## sectiondrums

```text
sectiondrums(role, bars, reps, keep, low, mid, top, drums)
```

And what the drums play there too: -1 any, 0 their pattern, K their variation K.

Table: Parameters of sectiondrums

| Parameter | Type | Description |
| --- | --- | --- |
| `role` |  |  |
| `bars` |  |  |
| `reps` |  |  |
| `keep` |  |  |
| `low` |  |  |
| `mid` |  |  |
| `top` |  |  |
| `drums` |  |  |

## each

```text
each(n)
```

---- the rules a song keeps (GENRE DESIGN's RULES) variations change each N bars (0 each section).

Table: Parameters of each

| Parameter | Type | Description |
| --- | --- | --- |
| `n` |  |  |

## songlength

```text
songlength(lo, hi)
```

The song's length in bars, at least LO and at most HI (0 any).

Table: Parameters of songlength

| Parameter | Type | Description |
| --- | --- | --- |
| `lo` |  |  |
| `hi` |  |  |

## must

```text
must(roles)
```

The sections every song has.

Table: Parameters of must

| Parameter | Type | Description |
| --- | --- | --- |
| `roles` |  |  |

## norepeat

```text
norepeat()
```

Never the same section twice running.

## energy

```text
energy(curve)
```

The energy across the song: AUTO RISE FALL ARC WAVE FLAT.

Table: Parameters of energy

| Parameter | Type | Description |
| --- | --- | --- |
| `curve` |  |  |

## keychange

```text
keychange(n)
```

The key change at the peak: -1 none, 0 now and then, 1 to 3 up that many semitones.

Table: Parameters of keychange

| Parameter | Type | Description |
| --- | --- | --- |
| `n` |  |  |

## rulescode

```text
rulescode(text)
```

The genre's rules as SPL the generator calls: sections(form), variation(part, section, bar, now), bar(part, section, bar, steps).

Table: Parameters of rulescode

| Parameter | Type | Description |
| --- | --- | --- |
| `text` |  |  |

## prog

```text
prog(i, name, chords)
```

---- a genre as a sketch song: named parts, and what each section of its own form plays progression I (from 0: VERSE CHORUS BRIDGE are 0 1 2, more after them), its name and its chords: numerals of the mode, a quality after a colon (MAJ MIN 7 MAJ7 M7 DIM ...), beats after a star ("I VI:MIN IV V:7*2"); none of either: the genre's CHORDS, a bar.

Table: Parameters of prog

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |
| `name` |  |  |
| `chords` |  |  |

## dropprog

```text
dropprog(i)
```

Progression I taken out (the ones after it move up).

Table: Parameters of dropprog

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |

## theme

```text
theme(chair, i, name, line)
```

Theme I of a chair ("bass", "keys" or "lead"; 0 is the chair's first, what themes() says), its name and its steps.

Table: Parameters of theme

| Parameter | Type | Description |
| --- | --- | --- |
| `chair` |  |  |
| `i` |  |  |
| `name` |  |  |
| `line` |  |  |

## drumbar

```text
drumbar(i, name, lanes)
```

Drum bar I (0 is the first, what drums() says), its name and its lanes, as drums() takes them.

Table: Parameters of drumbar

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |
| `name` |  |  |
| `lanes` |  |  |

## sectionplays

```text
sectionplays(changes, low, mid, top, kit)
```

What the last section plays, each part by its name: "" its default (the progression its role plays, the first theme, the first drum bar), "ANY" one the dice choose.

Table: Parameters of sectionplays

| Parameter | Type | Description |
| --- | --- | --- |
| `changes` |  |  |
| `low` |  |  |
| `mid` |  |  |
| `top` |  |  |
| `kit` |  |  |

## fromsong

```text
fromsong()
```

---- a genre from the open song, to change: its sections, progressions, themes and drum bars (NEW GENRE FROM THIS SONG), in place of genre().
