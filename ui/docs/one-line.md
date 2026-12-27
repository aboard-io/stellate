# A song in one line

<!-- language -->

At the prompt a whole song fits in one line. This one is an acid track of a minute: a bass line, drums, a break, and a filter that opens.

```text
Am 126 AAaA;acid:0702041 xDB !9 ^2 %4[97642023467] %8+-2 cut20..85;drums:k8 c08 h2 %8s000F
```

First the words of the song, then its parts, with `;` between them. A part is the name of a sound, a colon, and its music. Every line on this page can be typed at the prompt, in [Script](room:script). Type `play` to hear it and `lines` for more of them.

A line that begins with the song's words makes a new song. A part alone, such as `bass:0 x8`, joins the song that is open, or takes the place of its part of that name. While the song plays, the new line takes over at the next bar. The arrow up brings the last line back.

## The words of the song

Table: What stands before the first part

| Word | What it says |
| --- | --- |
| `Am` `C` `F#m` `Bb` `Ddor` | The key. `m` is natural minor, no ending is major. Another scale is its first three letters or more: `dor` `phr` `lyd` `mix` `har` `blu` `pen` `pel` `hij`. |
| `126` | The tempo. |
| `3/4` | The metre. |
| `AABA` | The sections in their order. A small letter is that section without its drums. `A4` is `AAAA`. |
| `<0534>` | The harmony, a number a bar. Each part but the drums moves up by so many steps of the scale: `3` is the fourth, `4` the fifth, in `pen` and `blu` too. A part with the word `stay` does not move: for a tune that is written out. |
| `swing60` | Swing, from 50 (even) to 75. |
| `bars4` | Sections of 4 bars. Otherwise a section is as long as its longest part, and 8 bars at least. |

They can stand in any order. Left out, they are C major, 120, 4/4 and one section. A part shorter than its section repeats until the section ends, and so does the harmony.

## Notes

`0` is the key note, `1` the next step of the scale, `7` the octave in a scale of seven notes, `-1` the step below. Digits written together are a note each, with or without spaces: `31-1` is `3 1 -1`. A bar is shared evenly by what is written in it, so three places are three beats in 3/4 and long thirds in 4/4. A group in `[ ]` is one place.

Table: Notes

| Written | What it plays |
| --- | --- |
| `0 2 4 2` or `0242` | Four notes, a beat each |
| `0242\|5430` | Two bars |
| `0[23]4` | `2` and `3` share one place |
| `[0,2,4]` | A chord. `[0,2,4]\|[5,7,9]` is a chord a bar. |
| `0.4_` | `.` or `~` is a rest, each `_` holds the note before it for one more place, over a bar line too: `0__2\|_4`. |
| `3#` `2b` | A half step up or down |
| `<0 2 4>` | One of them each time round |
| `(12)` | The step 12, for steps above 9 |
| `c4 eb g` | Notes by name |

## Rhythm

With an `x` word, after its notes, a part has a rhythm of its own. The notes are then taken in turn, one for each stroke, and begin again when they run out. In the acid line seven notes go round against six strokes, so the line keeps changing.

Each digit after the `x` is a beat. Its four bits are the four sixteenths. `8` strikes on the beat and `2` half way. `4` strikes a sixteenth after the beat. `1` strikes a sixteenth before the next. Add them up: `A` is 8 and 2, eighth notes. `F` is all four. `0` is none. Ten to fifteen are `A` to `F`, in capitals.

Table: Rhythms

| Written | What it strikes |
| --- | --- |
| `x8` | Every beat |
| `x2` | Between the beats |
| `x08` | Beats two and four: two digits are two beats, and go round |
| `x800` | The first beat of three, in 3/4 |
| `xA` | Eighths |
| `xF` | Sixteenths |
| `x(3,8)` | Three strokes spread evenly over eight sixteenths. `x(1,64)` is once in four bars. |
| `x..x..x.` | As drawn, a sign a sixteenth. `X` is louder. |

`!` and `^` take the same digits. `!8` makes the notes on each beat louder. `^2` slides into the notes half way between.

## Drums

`drums:` takes letters, each with its rhythm. The drums are kick, snare, clap, hat, open, tom, rim and bell. Each goes by its first letter. `k8 c08 h2` is a kick on every beat, a clap on two and four, and a hat between. All the forms of rhythm are good here, without the `x`: `k(3,8)`, `kx..x....`, `hA`.

Another kit is another name in the place of `drums`, as in `jazz:k8 b(3,8)`: `breaks` `jazz` `brushes` `lofi` `boom` `electro` `rock` `hands` `tabla` `samba` `gamelan`. In a kit with other drums the letters are its pads in the order above: in `gamelan` `k` is the gong, `s` the kenong. A small letter in the sections leaves out every kit. `jazz`, `brushes`, `samba` and `lofi` swing by themselves.

## The same again

`&` means "the same again". Where it stands says what is taken. In a bar of its own it is the bar before. After ` / ` it is the section before. After a space at the end of the notes it is the whole line, in a new voice. What follows it says how it is changed.

Table: What repeats and what moves

| Written | What it does |
| --- | --- |
| `+2` `+-2` | The whole part two steps up, or down |
| `+<0 3 4 0>` | A move for each bar |
| `0242\|&` | A bar with only `&` in it: the bar before, again |
| `0242\|&-1*3` | Again, a step lower each time, three times |
| `0242\|531_\|&2` | The bar two bars back |
| `0242 &2` | After the notes, `&2` is another voice: the same line two bars later. That is a round. |
| `0242 &2+4` | The other voice is four steps higher. `&2*2` is two more voices, three in all, each two bars after the last. |
| `\|&i` `\|&r` | The bar before upside down, counted from its first note, or backwards |

A new voice has the same sound, unless the part has more names: in `oboe,cello:0242 &2-7` the cello is the second voice. More names than voices play the tune together, each in its own octave. For a tune of its own, write a part: `cello:.|.|0_4_`.

## Every fourth bar

`%4` before a word means: this word in every fourth bar only. The bars are counted in the section. A phrase that says the same thing three times and something else the fourth time has a beginning and an end. Any number is good, and a part can have more than one of these words.

Table: After `%4`

| Written | The fourth bar |
| --- | --- |
| `%4[5421]` | Other notes, in the part's own rhythm |
| `%4xF` | Another rhythm, for the same notes |
| `%4+2` `%4+-1` | Moved by steps |
| `%4i` `%4r` | Upside down, backwards |
| `%4_` | Nothing new: what sounds rings on |
| `%4.` | Silence |
| `%8s000F` | In the drums, every eighth bar: this pad in another rhythm, the others as they were |

`%8+-2` beside `%4[5421]` moves the second answer down. Then eight bars go by before anything returns. `%16` is more bars than most sections have, and is counted in the song.

## Sections

` / ` with a space on each side begins the music of the next letter: `bass:0 x8 / 3 xA` plays the first in every A, the second in every B. A third would be for C. Rhythm, accents and voices go on into the next section until others are written. A part with one music plays it in every section. ` / &+4` is the section before, four steps up, ` / &i` upside down. Settings are the part's, not a section's.

## Played with others

A new song is played as players would play it, with nothing written for that:

- The highest single line is the tune. Chords and patterns stand behind it, and so does the bass.
- Single lines in the same range are partners. They are of one weight and struck evenly, so that each fills the gaps of the other.
- The first beat is the strongest. In 3/4 the second and third are light. No two notes in a row are struck alike, and a line always sounds the same.
- In a round, each new voice has an octave of its own. The voice that comes in stands out, and the others step back. A bass comes in lighter, and the others step back further.
- The second time a section comes, the tune has a soft line at the octave, on a track of its own.

`vol` sets a part's level by hand, `&2+0` keeps a voice where the first one is, and `plain` in a part turns all of this off for it.

## Settings

A name and a number set the sound of a part, for the whole song and wherever they stand in it. Two or more numbers move it slowly from the one to the next, over the whole song: `cut20..85`, `echo0..80..20`.

Table: Settings

| Word | What it sets |
| --- | --- |
| `cut` `res` `drive` | The filter, its resonance, its drive, 0 to 100 |
| `vol` `pan` | Level 0 to 100, place -100 to 100 |
| `echo` `room` | How much echo and room, 0 to 100 |
| `gate` | How much of each note sounds, 5 to 100 |
| `oct1` `oct-1` | Octaves up or down |
| `in2` `in2..3` | From the second section on, or in the second and third only. `in1.75` comes in when three quarters of the first are over: a pickup. |

## Arithmetic

A word with `t` in it is worked out for every sixteenth. `t` is the number of the sixteenth, from 0. `t*5%12` is a melody. It is the same `t` in the notes and in the rhythm. In a rhythm, after `x` or a drum's letter, the answer says yes or no: `x(t%3<1)` strikes every third sixteenth. There are `+ - * / %`, `< > ==`, `& ^ |`, and `prime(t)`, `fib(t)`, `bits(t)` (how many ones the number has in binary), `rnd(8)`, `sin` `abs` `floor` `min` `max`. Keep a melody inside its range with `%`.

```text
Dpen 120 AA;kalimba:t*5%12x(bits(t)%2);marimba:t%7*2x(prime(t));drums:k(3,8) h(fib(t%32))
```

## Sounds

Table: Names of sounds

| Kind | Names |
| --- | --- |
| Low | `bass` `acid` `sub` `reese` `upright` `cello` |
| Keys | `piano` `keys` `organ` `harpsichord` `comp` (piano chords kept close) `stab` `skank` |
| Tunes | `tune` (a flute) `lead` `pluck` `chip` `violin` `viola` `flute` `oboe` `clarinet` `horn` `trumpet` `sax` `voice` `sitar` `koto` `guitar` `harp` |
| Struck | `kalimba` `marimba` `vibes` `bells` `music` (a music box) `saron` `kenong` `gong` |
| Held | `pad` `strings` `choir` `drone` `tanpura` |

The first letters are enough: `harps`. Any sound of the library can be used by its name. Each part already sits in its own octave, so `0` in the bass is low and `0` in the flute is high. Chords of `pad`, `comp` and `skank` stay in one octave as the harmony moves.

## Related topics

- [The command line](repl.md)
- [Notation in strings](spl-notation.md)
- [`song.line`](ref/cmd-song.md#song-line)
