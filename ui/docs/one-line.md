# A song in one line

At the prompt a whole song fits in one line. This one is an acid track of a minute: a bass line, drums, a break, and a filter that opens.

```text
Am 126 AAaA;acid:0702041 xDB !9 ^2 cut20..85;drums:k8 c08 h2
```

First the words of the song, then its parts, with `;` between them. A part is the name of a sound, a colon, and its music. Every line on this page can be typed at the prompt, in [Script](room:script). Type `play` to hear it and `lines` for more of them.

A line that begins with the song's words makes a new song. A part alone, such as `bass:0 x8`, joins the song that is open, or takes the place of its part of that name. While the song plays, the new line takes over at the next bar. The arrow up brings the last line back.

## The words of the song

Table: What stands before the first part

| Word | What it says |
| --- | --- |
| `Am` `C` `F#m` `Bb` `Ddor` | The key. `m` is minor, no ending is major. Another scale is its first three letters or more: `dor` `phr` `lyd` `mix` `har` `blu` `pen` `pel` `hij`. |
| `126` | The tempo. |
| `3/4` | The metre. |
| `AABA` | The sections in their order. A small letter is that section without its drums. `A4` is `AAAA`. |
| `<0534>` | The harmony, a number a bar. Every part moves up by so many steps of the scale. |
| `swing60` | Swing, from 50 (even) to 75. |
| `bars4` | How long a section is. Otherwise it is as long as its longest part, and 8 bars at least. |

Left out, they are C major, 120, 4/4 and one section.

## Notes

`0` is the key note, `1` the next step of the scale, `7` the octave in a scale of seven notes, `-1` the step below. Digits written together are a note each. A bar is shared evenly by what is written in it.

Table: Notes

| Written | What it plays |
| --- | --- |
| `0 2 4 2` or `0242` | Four notes, a beat each |
| `0242\|5430` | Two bars |
| `0[23]4` | `2` and `3` share one place |
| `[0,2,4]` | A chord |
| `0.4_` | `.` or `~` is a rest, `_` holds the note before it. `4@3` lasts three places. |
| `3#` `2b` | A half step up or down |
| `<0 2 4>` | One of them each time round |
| `(12)` | The one note twelve steps up |
| `c4 eb g` | Notes by name |

## Rhythm

With an `x` word a part has a rhythm of its own. The notes are then taken in turn, one for each stroke, and begin again when they run out. In the acid line seven notes go round against six strokes, so the line keeps changing.

Each digit after the `x` is a beat, and its four bits are the four sixteenths: `8` strikes on the beat, `4` and `1` the sixteenths after and before it, `2` half way. Add them up: `A` is 8 and 2, eighth notes. `F` is all four. `0` is none. Ten to fifteen are `A` to `F`, in capitals.

Table: Rhythms

| Written | What it strikes |
| --- | --- |
| `x8` | Every beat |
| `x2` | Between the beats |
| `x08` | Beats two and four |
| `xA` | Eighths |
| `xF` | Sixteenths |
| `x(3,8)` | Three strokes spread evenly over eight sixteenths |
| `x..x..x.` | As drawn, a sign a sixteenth. `X` is louder. |

`!` and `^` take the same digits. `!8` makes the notes on each beat louder. `^2` slides into the notes half way between.

## Drums

`drums:` takes letters, each with its rhythm: `k` kick, `s` snare, `c` clap, `h` hat, `o` open hat, `t` tom, `r` rim, `b` bell or ride. `k8 c08 h2` is a kick on every beat, a clap on two and four, and a hat between the beats.

Other kits have names too: `breaks` `jazz` `brushes` `lofi` `boom` `electro` `rock` `hands` `tabla` `samba` `gamelan`. In a kit with other drums the letters mean its first, second and third pad, and so on. `jazz`, `brushes`, `samba` and `lofi` swing by themselves.

## The same again

Table: What repeats and what moves

| Written | What it does |
| --- | --- |
| `+2` `+-2` | The whole part two steps up, or down |
| `+<0 3 4 0>` | A move for each bar |
| `0242\|&` | A bar with only `&` in it: the bar before, again |
| `0242\|&-1*3` | Again, a step lower each time, three times |
| `0242\|531_\|&2` | The bar two bars back |
| `0242 &2` | After the notes, `&2` is another voice: the same line two bars later. That is a round. |
| `0242 &2+4` | The other voice is four steps higher. `&2*3` is three more voices, each two bars after the last. |
| `&i` `&r` | Upside down, backwards |

Two parts of the same bar are told apart by the bar line: `|&` is a bar, a space and `&2` a voice.

## Sections

` / ` with a space on each side begins the music of the next section: `bass:0 x8 / 3 xA` plays the first in A and the second in B. Rhythm, accents and voices go on into the next section until others are written. A part with one music plays it in every section. ` / &+4` is the section before, four steps up.

## Settings

A name and a number set the sound of a part. Two numbers move it slowly from the one to the other, over the whole song: `cut20..85`.

Table: Settings

| Word | What it sets |
| --- | --- |
| `cut` `res` `drive` | The filter, its resonance, its drive, 0 to 100 |
| `vol` `pan` | Level 0 to 100, place -100 to 100 |
| `echo` `room` | How much echo and room, 0 to 100 |
| `gate` | How much of each note sounds, 5 to 100 |
| `oct1` `oct-1` | Octaves up or down |
| `in2` `in2..3` | From the second section on, or in the second and third only |

## Arithmetic

A word with `t` in it is worked out for every sixteenth. `t` is the number of the sixteenth, from 0. `t*5%12` is a melody. In a rhythm the answer says yes or no: `x(t%3<1)` strikes every third sixteenth. There are `+ - * / %`, `< > ==`, `& ^ |`, and `prime(t)`, `fib(t)`, `bits(t)` (how many ones the number has in binary), `rnd(8)`, `sin` `abs` `floor` `min` `max`. Keep a melody inside its range with `%`.

```text
Dpen 120 AA;kalimba:t*5%12x(bits(t)%2);marimba:t%7*2x(prime(t));drums:k(3,8) h(fib(t%32))
```

## Sounds

Table: Names of sounds

| Kind | Names |
| --- | --- |
| Low | `bass` `acid` `sub` `reese` `upright` `cello` |
| Keys | `piano` `keys` `organ` `harpsichord` `comp` (piano chords kept close) `stab` `skank` |
| Tunes | `lead` `pluck` `chip` `violin` `viola` `flute` `oboe` `clarinet` `horn` `trumpet` `sax` `voice` `sitar` `koto` `guitar` `harp` |
| Struck | `kalimba` `marimba` `vibes` `bells` `music` (a music box) `saron` `kenong` `gong` |
| Held | `pad` `strings` `choir` `drone` `tanpura` |

The first letters are enough: `harps`. Any sound of the library can be used by its name. Each part already sits in its own octave, so `0` in the bass is low and `0` in the flute is high. Chords of `pad`, `comp` and `skank` stay in one octave as the harmony moves.
