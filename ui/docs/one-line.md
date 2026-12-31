# A song in one line

<!-- language -->

At the prompt a whole multi-section song fits in one line — roughly the length of a post (240–300 characters), while a short phrase still works to add a single part. This acid track has a bass line, a pad, syncopated stabs, a quiet break (`a`), a B section (`/`), and sweeping filter and echo automation:

```text
Am 126 AAaB <a f d e>; acid:a1 a2 a1 c2 a1 e2 b1 xDB !9 ^2 %4[c3 a2 g e c a1 c2 d e g a] %8+-2 cut20..85 res60 stay / f1 f2 e1 g2 a1 c2 e1 xDB; pad:[0,2,4]x8 room15..55; stab:.|[0,2,4]x(3,16) echo0..60..15 / [0,2,4]x(5,16); drums:k8 c08 h2 %8s000F / k8 c08 hA %4s000B
```

First the words of the song, then its parts, with `;` between them. A part is the name of a sound, a colon, and its music. Every line on this page can be typed at the prompt, in [Script](room:script). Type `play` to hear it and `lines` for all 15 full compositions.

A line that begins with the song's words makes a new song. A part alone, such as `bass:a x8`, joins the song that is open, or takes the place of its part of that name. While the song plays, the new line takes over at the next bar. The arrow up brings the last line back.

## The words of the song

Table: What stands before the first part

| Word | What it says |
| --- | --- |
| `Am` `C` `F#m` `Bb` `Ddor` | The key. `m` is natural minor, no ending is major. Another scale is its first three letters or more: `dor` `phr` `lyd` `mix` `har` `blu` `pen` `pel` `hij`. |
| `126` | The tempo. |
| `3/4` | The meter. |
| `AABA` | The sections in their order. A small letter is that section without its drums. `A4` is `AAAA`. |
| `<Am F C G>` | The harmony, a chord a bar. It sounds only where a part plays [steps](#notes-as-steps), as in `comp:[0,2,4]`. `<Am!2 F G>` has two bars of the first. See [Harmony](#harmony). |
| `swing60` | Swing, from 50 (even) to 75. |
| `bars4` | Sections of 4 bars. Otherwise a section is as long as its longest part or its harmony, and 8 bars at least: twelve chords make twelve bars. |

They can stand in any order. Left out, they are C major, 120, 4/4 and one section. A part shorter than its section repeats until the section ends, and so does the harmony.

## Notes

Write the notes by their names. A bar is shared evenly by what is written in it, so three names are three beats in 3/4 and long thirds in 4/4. A group in `[ ]` is one place. Capitals and small letters are the same here.

Table: Notes by name

| Written | What it plays |
| --- | --- |
| `c e g e` or `cege` | Four notes, a beat each |
| `c e g e\|a g f _` | Two bars |
| `c [d e] g` | `d` and `e` share one place |
| `[c,e,g]` | A chord. `[c,e,g]\|[f,a,c5]` is a chord a bar. |
| `c . e _` | `.` or `~` is a rest, each `_` holds the note before it for one more place. |
| `f#` | A half step up |
| `eb` | A half step down, where the key has that flat |
| `<c e g>` | One of them each time round |
| `c5` | The octave. `c4` is the middle c. |

Table: Longer notes, chords and rests, in 4/4

| Written | What it plays |
| --- | --- |
| `c _ e _` | Two half notes |
| `c [_ d] e f` | A dotted quarter and an eighth, then two quarters. A `_` that comes first in a bracket holds the note before the bracket. |
| `c d e f\|_ g a b` | A tie: the `f` goes on over the bar line for one more beat. `\|[_ g]` ties it for half a beat. |
| `[c,e,g]\|[f,a,c5]` | Two chords, each held for a bar |
| `c e g e\|.` | A bar of music, then a bar of rest in this part |
| `[c,e,c5] d` | The number in a chord holds to the end of the chord. After it the octave of its first note goes on, so this `d` is `d4`. |

A plain letter is a plain note in every key: an `e` in `Cm` is e, and e flat is `eb`. So a natural needs no sign.

A part begins in its own octave, and stays there until a number says another. The number carries on from there, over the bar lines too. The octave changes at `c`, as on a keyboard: the note below `c5` is `b4`. So a tune that steps down from it is `c5 b4 a`, and `c5 b a` leaps up to `b5`. The prompt says so when it sees such a leap. A part's own octave comes again at the start of each section, and after a `%` word. A number can stand in a longer word too: `gabc5`.

Table: The octave a part begins in

| Octave | Sounds |
| --- | --- |
| 2 | `bass` `acid` `sub` `reese` `upright` `cello` `drone` `gong` |
| 3 | `horn` `tanpura` `sitar` |
| 5 | `flute` `music` |
| 4 | All the others: `tune`, `piano`, `violin`, `pad` and the rest |

A space always parts two notes. Where letters are written together, the key decides what a `b` after a letter is: a flat if the key has that flat, else the note `b`.

Table: The same letters in two keys

| Written | In `G` | In `Cm` |
| --- | --- | --- |
| `a b` | a, b | a, b |
| `ab` | a, b | a flat |
| `gabc` | g, a, b, c | g, a flat, c |
| `eb4` | e, then `b4` | e flat |

For a flat that the key does not have, write the sharp of the note below: `d#` for e flat, `a#` for b flat. The prompt says so when a word such as `eb` is two notes. Chords with a capital are always as named: `<Bb F C>` is good in every key. There is no `h`.

## Notes as steps

A number is a step of the scale: `0` is the key note, `1` the next, `7` the octave in a scale of seven notes, `-1` the step below. It fits a part that follows the chords. Under `<Am F C G>` the bass `0` plays the root of each chord, and `[0,2,4]` plays each chord whole.

- A note that is named is the note that sounds. The harmony does not move it.
- A step moves with the harmony: `0` is the root of the bar's chord, `2` its third, `4` its fifth and `6` its seventh.
- One part can have both: in `a . 0 4` the `a` stays and the steps move. Steps are counted from the part's own octave, whatever name stands before them.

Digits written together are a note each: `0242` is `0 2 4 2`, and `31-1` is `3 1 -1`. The step 12 is `(12)`. `3#` and `2b` are a half step up or down. After a name a number is always an octave, so leave a space: `a 4`. All the signs of the table above are good for steps too.

## Harmony

`<Am F C G>` gives each bar a chord, and begins again after the last. A capital names a chord as a song book does: `C`, `Cm`, `C7`, `Cm7`, `Cmaj7`, `Cdim`, `Caug`, `Csus4`, `C6`, `Bb`, `F#m`. Parts written in [steps](#notes-as-steps) play it. Notes with names and drums do not change.

- A chord may have notes from outside the key. In `Am`, the chord `E` has a g sharp, and every part that plays the third of that bar plays it.
- The seventh of `E7` sounds in a part that plays the step `6`: `[0,2,4,6]`. Without one, the chord is heard as `E`.
- Small letters are roots alone, with the chord that the key has there: `<a f c g>` in `Am` is `<Am F C G>`. Steps say the same: `<0 5 2 6>`.
- In `pen`, `blu` and other keys that have no seven notes, a chord only moves the parts. Write roots there: `Eblu <e!4 a!2 e!2 b a e b>`. For real sevenths, take a key of seven notes: `Emix <E7!4 A7!2 E7!2 B7 A7 E7 B7>`.
- A part with the word `stay` does not follow the harmony, steps or not.

```text
Am 100 <Am F C E7>;bass:0 x8;pad:[0,2,4,6];violin:e5 _ c5 b4|a _ _ c5|e5 _ d5 c5|b4 _ g# _
```

## Rhythm

With an `x` word, after its notes, a part has a rhythm of its own. The notes are then taken in turn, one for each stroke, and begin again when they run out. `c e gx8` is `c e g c`, a beat each. In the acid line seven notes go round against six strokes, so the line keeps changing.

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
| `+<0 3 4 0>` | A move for each bar, in steps |
| `cege\|&` | A bar with only `&` in it: the bar before, again |
| `cege\|&-1*3` | Again, a step lower each time, three times |
| `cege\|afd_\|&2` | The bar two bars back |
| `cege &2` | After the notes, `&2` is another voice: the same line two bars later. That is a round. |
| `cege &2+4` | The other voice is four steps higher. `&2*2` is two more voices, three in all, each two bars after the last. |
| `\|&i` `\|&r` | The bar before upside down, counted from its first note, or backwards |

A new voice has the same sound, unless the part has more names: in `oboe,cello:cege &2-7` the cello is the second voice. More names than voices play the tune together, each in its own octave. For a tune of its own, write a part: `cello:.|.|c_g_`.

## Every fourth bar

`%4` before a word means: this word in every fourth bar only. The bars are counted in the section. A phrase that says the same thing three times and something else the fourth time has a beginning and an end. Any number is good, and a part can have more than one of these words.

Table: After `%4`

| Written | The fourth bar |
| --- | --- |
| `%4[agfd]` | Other notes, in the part's own rhythm |
| `%4xF` | Another rhythm, for the same notes |
| `%4+2` `%4+-1` | Moved by steps |
| `%4i` `%4r` | Upside down, backwards |
| `%4_` | Nothing new: what sounds rings on |
| `%4.` | Silence |
| `%8s000F` | In the drums, every eighth bar: this pad in another rhythm, the others as they were |

`%8+-2` beside `%4[agfd]` moves the second answer down. Then eight bars go by before anything returns. `%16` is more bars than most sections have, and is counted in the song.

## Sections

` / ` with a space on each side begins the music of the next letter: `bass:a x8 / d xA` plays the first in every A, the second in every B. A third would be for C. Rhythm, accents and voices go on into the next section until others are written. A part with one music plays it in every section. ` / &+4` is the section before, four steps up, ` / &i` upside down. Settings are the part's, not a section's.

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
| `oct1` `oct-1` | Moves the part's own octave up or down. A name with a number is where the number says. |
| `in2` `in2..3` | From the second section on, or in the second and third only. `in1.75` comes in when three quarters of the first are over: a pickup. |

## Arithmetic

A word with `t` in it is worked out for every sixteenth. `t` is the number of the sixteenth, from 0. `t*5%12` is a melody. It is the same `t` in the notes and in the rhythm. In a rhythm, after `x` or a drum's letter, the answer says yes or no: `x(t%3<1)` strikes every third sixteenth. There are `+ - * / %`, `< > ==`, `& ^ |`, and `prime(t)`, `fib(t)`, `bits(t)` (how many ones the number has in binary), `rnd(8)`, `sin` `abs` `floor` `min` `max`. Keep a melody inside its range with `%`.

```text
Dpen 120 AABA; kalimba:t*5%12x(bits(t)%2) %4x(t%3<1) pan-45..45 / t*3%10x(bits(t+1)%2); marimba:t%7*2x(prime(t)) %8r echo0..50..15 / t%5*3x(t%4<2); bass:t%4x(t%8<1) cut25..80 / 0240x8; drums:k(3,8) h(fib(t%32)) %4s000F / k8 s08 h(bits(t)%2)
```

## Full post-length compositions

Each of the fifteen starter songs in `lines` is a complete 240–300 character composition combining multi-section form (`AAaB`, `AABACA`, `AABB`), harmony cycles (`<...>`), `/` section changes, `%4` turnarounds, `&` rounds, and parameter sweeps (`cut20..85`, `echo0..60..15`). Three contrasting examples:

```text
C 92 AABACA; oboe,flute,cello:c5 g4 a f | [g f] [e d] c _ | [c5 b4] a _ g | g d5 _ [c b4] | c5 b4 c5 a4 | g [a b] [a b] a | c5 [d c] _ [b4 a] | g b _ [c5 d] / c5 [d c] b4 a | g f e d / e5 d c b4 | a g f e &2+4 &4-7; strings:c4 _ g _ / a _ e _ / f _ g _ room20..50
```

```text
Am 144 AaBA <Am Am Dm Em>; bass:04742xA38 %4[0]x(3,8) / 0742x8 %2+-1; skank:[0,2,4]x2 echo0..60..15 / [0,2,4]x(3,8); drums:k08 r02 hA %8s000B / k8 r08 hF %4s000F; clarinet:.|.|4764x(2,16) room20..60 / 7642x(3,8) %4_; pad:[0,4]x8 cut30..75 / [0,2,4]x4
```

```text
F 168 3/4 AABACA <F Dm Gm C F Dm C F>; up:0 / 3 | 4 | 0 | 2 / 5 | 2 | 4 | 0; comp:.[2,4][2,4] room15..50 / .[0,2][2,4]; violin:c5 a4 c5 | d6 _ c | d5 bb4 d5 | g _ _ | c a4 c5 | d6 _ c | g5 e g | f _ _ / a5 _ f | bb [c6 d] e | bb5 _ g | g _ _ / d6 c bb5 | a g f | g a e | f _ _ echo0..45..15 stay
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

The first letters are enough: `harps`. Any sound of the library can be used by its name. Each part already sits in its own octave, so `c` in the bass is low and `c` in the flute is high. A step chord of `pad`, `comp` and `skank` stays in one octave as the harmony moves.

## Related topics

- [The command line](repl.md)
- [Notation in strings](spl-notation.md)
- [`song.line`](ref/cmd-song.md#song-line)
