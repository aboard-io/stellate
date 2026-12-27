# A song in one line

The owner's challenge: "Write a song in one line. An acid track, a minuet. As few characters as possible using math."
How it is written is in the manual (ui/docs/one-line.md). This page says why it is so, and keeps the songs.

## Before

In the language as it was, the acid track took 327 characters and the minuet 516, both with everything a song needs. Where they went:

- **Setting up a sound**: `preset Acid bass; mono; unit 1/16; gate 50; oct -2`. Now a part's name brings its sound, octave, length and echo (`SOUNDS`, ui/os/app/one-line.js).
- **Going there first**: `in 2`, `in d s 2`. Now a part says its own name.
- **Spaces between digits**, and `@2` on nearly every note of the minuet. Now `0242` is four notes and `_` holds one.
- **The rhythm drawn a sign a step**: `x...x...x...x...`. Now `x8`.
- **Sections copied, then changed by hand**: `section copy; in d s 2; drums k .`. Now `AAaA`.
- **A curve as a list of points**: `auto.add track=1 param="cutoff" points=[...]`, 78 characters. Now `cut20..85`.
- **What could not be said**: a raised fourth in steps of the scale (`3#`), a bar of three beats without counting sections in sixteens.

## The rules

1. A line with the song's words is a new song, one Undo. A part alone joins the open one. Playing, both take over at the bar.
2. A word means one thing by its first sign: `x` when, `!` how hard, `^` slid into, `+` where to, `&` the same again, `%4` in every fourth bar, a name and a number how it sounds.
3. A rhythm is one language in all four places: digits whose bits are the sixteenths, `(3,8)`, arithmetic, or drawn.
4. No word names a style. `acid` is a sound. The songs come from the same few forms.
5. In a line, digits together are always a note each. In a phrase after `=` two digits are still one number (`10`), as scripts have it, and three or more are a note each. This is the one difference between the two.

The reader is pure: ui/os/music/one-line.js, with the arithmetic in formula.js. The command `song.line` puts the result in the song, so scripts have it too. The prompt's side is ui/repl-line.js.

## Names first

The owner heard all fifteen and wrote: "The fifteen songs are great but let me use note names in the language it's okay if it's a little longer". So names are the first way to write and digits the second, and length is no longer the measure.

1. Letters written together are a note each: `gabc`, `f#gab`. Anywhere the line takes a digit it takes a name.
2. A space always parts two notes. In letters written together the key decides, in a word of two letters too: `ab` is a flat where the key has it, else a and b. The owner's words: "Accept spaces in one line songs for notes otherwise follow the key". A flat that the key has not is written as a sharp (`d#`), and the prompt says so. Where a script or a command writes one note, `eb4` is that note in any key, since what is there already must sound as it did.
3. A number after a name is its octave, one digit, and carries on until another. A part, a section and a word after `%` begin in the part's own octave, the same in every key. After a chord it is the octave of the chord's first note, so the same chord can be written the same way twice. Phrases in scripts have the same rule, from octave 4.
4. A name is the note that sounds. The harmony and the closed voicing of `pad` move steps only. A move that is written (`+2`, `&+1`, `%4i`) moves both.
5. Steps count from the part's own octave, whatever name stands before them.
6. `<Am F C G>`: a capital is that chord and no other. The steps of the bar are bent to it, so `E` in `Am` has its g sharp in every part. A small letter or a number is a root, with the key's own chord.
7. A chord that cannot be had is refused with what would do: one with no third, one over a bass of its own, one in a scale that has no seven notes.

What clashed, and how it is settled: `x`, `!` and `^` come before a digit or a capital, so `cegxA` is three notes and a rhythm. `c` and `b` are a clap and a bell in the drums only. `i` and `r` stand only after `&` or `%`. `cut`, `echo` and the other settings each have a letter that is no note. `Eblu` is E in the blues, `Eb` is e flat. `h` is refused, and `b` offered.

### Why the octave carries on

The other rule, "the nearest to the note before", was tried on the same music. Numbers needed:

| Tune | Carries on | Nearest |
| --- | --- | --- |
| Minuet, tune and bass | 21 | 5 |
| Fugue | 13 | 3 |
| Waltz | 8 | 2 |
| Twinkle | 0 | 2 |
| A bass on root and fifth | 4 | 3 |

Nearest is shorter. But it plays `c c g g a a g`, a bass of `c g` and the chord `[c,g]` wrong, and says nothing. A changed note moves all that come after it, and to know one note's octave all those before it must be walked through. With numbers one looks left to the last one. Scripts already read it that way. Its own trap is the step across `c`: `c5 b` is a seventh up. The prompt sees that leap and says what to write.

### Two newcomers with the page alone

They wrote ten lines: Twinkle in two keys, two blues, rounds, a walking bass under `Am F C G E`, a tune in C minor with both b flat and b. Nine gave the notes they expected, note for note. One left out the name of the part, and the error blamed the key: now it says that notes stand in a part. Both looked for the octave each sound begins in. It moved with the key then. Now it does not, and the page has the table. A pianist asked whether the key signature applies to a plain `e`: the page now says no.

Two more wrote five lines each. Both put a dotted note as `f# [_ e]`, which was refused: now a `_` that begins a bracket holds the note before it. One wrote `[d,f,a,c5]` twice and got the second an octave up, since the 5 carried on: now it does not. The page has a table of long notes, ties, held chords and bars of rest.

## The songs

Each is a script in ui/spl/lines, checked by tests/one-line.test.mjs: it sounds, has more than one part, stays in its scale but for the notes that are meant to leave it, and gives note for note what it gave in digits. The digit lines, 51 to 156 characters, are kept in the test.

| Song | Line |
| --- | --- |
| Acid | `Am 126 AAaA; acid:a1 a2 a1 c2 a1 e2 b1 xDB !9 ^2 %4[c3 a2 g e c a1 c2 d e g a] %8+-2 cut20..85; drums:k8 c08 h2 %8s000F` |
| Blues | `Amix 96 <a!4 d!2 a!2 e d a e> swing66 AA; up:0245 %4[7654]; comp:[2b,6]x2; sax:4[67]2b0\|. %4[[54]2b0_]; jazz:k8 b(3,8)` |
| Drone | `Dhij 60 AA; drone:[d,a]; tanpura:a d4 d d3; flute:<d eb f# eb> %4[bb _ a f#] %8+-2` |
| Dub | `Am 144 AaAA <Am Am Dm Am>; bass:04742xA38 %4[0]x(3,8); skank:[0,2,4]x2 echo60; drums:k08 r02 hA %8s000B; clarinet:.\|.\|4764x(2,16)` |
| Fugue | `C 92 AAB; oboe,flute,cello:c5 g4 a f \| [g f] [e d] c _ \| [c5 b4] a _ g \| g d5 _ [c b4] \| c5 b4 c5 a4 \| g [a b] [a b] a \| c5 [d c] _ [b4 a] \| g b _ [c5 d] / c5 &2+4 &4-7` |
| Gamelan | `Cpel 100 AA;saron:1312\|4310\|5453\|4120;kenong:_\|...4;vibes:t*4%5xA %4_;gamelan:k(1,64)` |
| Jungle | `Fm 168 AAaA <Fm Fm Db Bbm>; breaks:kA030 s0949 hA %4s094F in1.75; reese:0 %2[0_7_]; pad:[0,2,4]` |
| Lofi | `Dm 82 AA <Dm Gm C Am>; keys:[0,2,4,6]; up:0.4 0x9 %4[0246]x8; lofi:k90 s08 hA %4k9A; vibes:t*4%7x(5,16) %2_` |
| Maths | `Dpen 120 AA;kalimba:t*5%12x(bits(t)%2) %4x(t%3<1);marimba:t%7*2x(prime(t)) %8r;drums:k(3,8) h(fib(t%32))` |
| Minuet | `G 120 3/4 AABB; harpsi:d5 g b \| a f# d \| g e b4 \| [c5 b4] a _ \| [c5 d] e g \| d b4 g5 \| e c a4 \| b a _ / d5 f# a \| [b a] a e \| e c# a4 \| d5 _ . \| a f# d \| g [f# g] d \| [e d] [c b4] a \| g _ .; harp:g3 \| f# \| e \| d \| c \| b2 \| a \| d3 / d3 \| c# \| g2 a _ \| d3 \| c \| b2 \| c3 a2 d3 \| g2` |
| Phases | `Edor 144 AA; marimba:e f# b c#5 d f#4 e c#5 b4 f# d5 c# g4 xF &.0625*2; up:e1 \| c#2 \| a1 \| b` |
| Round | `C 112; music:c d e c \| & \| e f g _ \| & \| [g a] [g f] e c \| & \| c g4 c5 _ \| & &2*3` |
| Samba | `G 104 AaAA <G Am D Em>; guitar:[2,4,6]x(5,16); up:04xB; samba:k8 hF b(7,16) %4s000F; flute:d5 . f# g \| b _ g e \| a . c6 d \| c _ b5 g` |
| Techno | `Fm 132 AbBA; stab:[f,ab,c5]x(3,16) %4+-1 cut30..90 / [db5,f,ab] [c,eb,g] x(5,16) %4x(7,16); bass:f1 x2 / db2 x2 %2+-1; drums:k8 c08 h2 %8s000F` |
| Waltz | `F 168 3/4 AABA <F Dm Gm C F Dm C F>; up:0; comp:.[2,4][2,4]; violin:c5 a4 c5 \| d6 _ c \| d5 bb4 d5 \| g _ _ \| c a4 c5 \| d6 _ c \| g5 e g \| f _ _ / a5 _ f \| bb [c6 d] e \| bb5 _ g \| g _ _ \| a _ f \| bb [c6 d] e \| e _ c \| f5 _ _` |

Parts that follow the chords stay in steps, since there `0` says "the root". Only maths stays arithmetic, and Gamelan keeps numbers, as its players write it.

The minuet's tune and the fugue's subject are ours. The round is the old one everybody knows. The fugue's four pairs of bars were found by a search that let no strong beat be a dissonance that does not resolve, and no fifths or octaves run in parallel, in any of the ways the three voices meet.

## What three newcomers stumbled on

Three helpers wrote eighteen songs from the manual page alone. Sixteen were read at once. What changed after them:

- `31-1` and `6#_` are read inside a run of digits.
- `_` holds over a bar line.
- `stay` keeps a written-out tune from moving with the harmony.
- In `pen` and `blu` a harmony of 3 is the fourth, not the third note of the scale.
- `tune` is a sound.
- The page says that short parts repeat, what `&` takes by where it stands, how to choose a kit, and that drums take every form of rhythm.

## A phrase that answers itself

A listener heard five of the songs and said: "better at producing convincing short patterns than developing musical ideas". Three signs were tried on those five.

| Sign | Costs | What it does |
| --- | --- | --- |
| `+<0 0 0 2>` (there already) | 11 | Moves the fourth bar. The shape and the rhythm stay as they were. |
| the fourth bar turned over by itself | 4 | A new shape in most, never a new rhythm, and nobody chooses the ending. |
| `%4` and any word | 4 to 16 | A new shape, a new rhythm, a written ending, a fill, a rest or a note that rings, by one rule. |

The third is kept, and `%4i` is the second. The songs that use it:

- **Acid**: the fourth bar falls from the top and climbs back, and the eighth does it two steps lower.
- **Techno**: a second half with two chords in turn, which comes first without the drums.
- **Gamelan**: a tune of four bars. The kenong strikes once in two bars and rings.
- **Fugue**: oboe, flute and cello, by `oboe,flute,cello:`.
- **Jungle**: the drums come in two bars early, by `in1.75`.
- **Blues, drone, dub, lo-fi, maths, samba, waltz**: an ending, a fill or a rest in every second, fourth or eighth bar. The waltz now ends at home.
- **Minuet, phases and round** have none. The minuet's strains are written out, and the other two are one idea on purpose. Phases has a slow bass under it, so that it goes somewhere.

`node tools/lines_wav.mjs` writes 20 seconds of each to build/listen/lines, to be listened to.

## Played with others

Eight songs were heard again: "excessive uniformity of attack, poor separation between foreground and accompaniment, repetition without enough development". The answer is in the reader and not in the lines, so it costs no characters.

- **Roles**: the highest single line with three notes or more is the tune (a round's or a fugue's voices are, where there are any). A single line ten semitones or more under it is the bass. The rest stands under. Their levels are 1.25, 0.7 and 0.5 of their own. Level does this and not velocity, since 24 steps of velocity are only 1 to 2 dB in most of these sounds.
- **Partners**: other single lines within five semitones of the tune, on average, make parts of one weight, each at its own level and without the metre's accents. A single line beside them that marks the cycle, such as the kenong, keeps its own level too. A listener found the gamelan worse with a tune in front: "the loud bell strikes dominate". The saron was 8 dB over the vibraphone, and is now within 1 dB of it.
- **Accents**: a table for each metre, plus -4 to 4 worked out from the part's name and the place. It comes round every four bars, so a pattern is four bars long at least.
- **Entries**: a lane over the song moves the level of each voice: 1 for the one that comes in, 0.6 for the others. When a bass comes in it is 0.7, and 0.45 for the others, since a listener found the fugue crowded from there on. A hand on that fader is overruled by the lane, as with any lane.
- **The octave**: a track of its own, at 0.4 of the tune's level. It goes under the tune where over it would be too high.

How far the tune is in front of everything pitched, over 16 seconds, with the bass counted:

| Song | Before | Now |
| --- | --- | --- |
| Samba | -5.3 dB | 1.0 dB |
| Waltz | -4.5 dB | 1.6 dB |
| Drone | -1.6 dB | 5.3 dB |
| Blues | -2.3 dB | 3.7 dB |
| Lo-fi | -9.3 dB | -2.2 dB |

This was with the sampled sounds. They are modelled now.

**Two faults that the listeners heard and nobody had seen.** When the fixed sends became buses, these songs lost their echo and their room, since a new song has no buses. Now a part that wants one makes it. And tools/lines_wav.mjs did not move what a lane moves, so the acid and the techno were heard with their filters standing still.

`node tools/listen/lines.mjs REVISION` writes each song before and after, 40 seconds, as loud as each other, to build/listen/lines-ab.

## Left

- A section has no key of its own: a line moves by steps, with `#` and `b` for the notes outside.
- Settings hold for the whole song, not for a section.
- No tempo curve, so no slowing down at the end.
