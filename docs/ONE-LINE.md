# A song in one line

The owner's challenge: "Write a song in one line. An acid track, a minuet. As few characters as possible using math."
How it is written is in the manual (ui/docs/one-line.md). This page says why it is so, and keeps the records.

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
2. A word means one thing by its first sign: `x` when, `!` how hard, `^` slid into, `+` where to, `&` the same again, a name and a number how it sounds.
3. A rhythm is one language in all four places: digits whose bits are the sixteenths, `(3,8)`, arithmetic, or drawn.
4. No word names a style. `acid` is a sound. The songs come from the same few forms.
5. In a line, digits together are always a note each. In a phrase after `=` two digits are still one number (`10`), as scripts have it, and three or more are a note each. This is the one difference between the two.

The reader is pure: ui/os/music/one-line.js, with the arithmetic in formula.js. The command `song.line` puts the result in the song, so scripts have it too. The prompt's side is ui/repl-line.js.

## The records

Each is a script in ui/spl/lines, checked by tests/one-line.test.mjs: it sounds, has more than one part, stays in its scale but for the notes that are meant to leave it, and is no longer than here.

| Song | Characters | Line |
| --- | --- | --- |
| Acid | 60 | `Am 126 AAaA;acid:0702041 xDB !9 ^2 cut20..85;drums:k8 c08 h2` |
| Blues | 85 | `Amix 96 <000033004304> swing66 AA;up:0245;comp:[2b,6]x2;sax:4[67]2b0\|.;jazz:k8 b(3,8)` |
| Drone | 48 | `Dhij 60;drone:[0,4];tanpura:4770;flute:<0 1 2 1>` |
| Dub | 98 | `Am 144 AaAA <0030>;bass:04742xA38;skank:[0,2,4]x2 echo60;drums:k08 r02 hA;clarinet:.\|.\|4764x(2,16)` |
| Fugue | 95 | `C 92 AAB;organ:7453\|[43][21]0_\|[76]5_4\|48_[76]\|7675\|4[56][56]5\|7[87]_[65]\|46_[78] / 7 &2+4 &4-7` |
| Gamelan | 73 | `Cpel 100 AA;saron:1312\|4310;kenong:4x08;vibes:t*3%5x8;gamelan:k(1,64) s08` |
| Jungle | 60 | `Fm 168 aAAA <0053>;breaks:kA030 s0949 hA;reese:0;pad:[0,2,4]` |
| Lo-fi | 76 | `Dm 82 AA <0364>;keys:[0,2,4,6];up:0.4 0x9;lofi:k90 s08 hA;vibes:t*4%7x(5,16)` |
| Only maths | 89 | `Dpen 120 AA;kalimba:t*5%12x(bits(t)%2);marimba:t%7*2x(prime(t));drums:k(3,8) h(fib(t%32))` |
| Minuet | 157 | `G 120 3/4 AABB;harpsi:479\|864\|752\|[32]1_\|[34]57\|427\|531\|21_ / 468\|[98]85\|53#1\|4_.\|864\|7[67]4\|[54][32]1\|0_.;cello:0\|&-1*6\|-3 / -3\|-4#\|-7-6_\|-3\|-4\|-5\|-4-6-3\|-7` |
| Phases | 44 | `Edor 144 AA;marimba:0145610541652xF &.0625*2` |
| Round | 51 | `C 112;music:0120\|&\|234_\|&\|[45][43]20\|&\|0-30_\|& &2*3` |
| Samba | 83 | `G 104 AaAA <0145>;guitar:[2,4,6]x(5,16);up:04xB;samba:k8 hF b(7,16);flute:4.67\|8_64` |
| Techno | 66 | `Fm 132 AaAA;stab:[0,2,4]x(3,16) cut30..90;bass:0x2;drums:k8 c08 h2` |
| Waltz | 71 | `F 168 3/4 AABA <0514>;up:0;comp:.[2,4][2,4];violin:424\|7_6 / 9_7\|5[67]8` |

The minuet's tune and the fugue's subject are ours. The round is the old one everybody knows. The fugue's four pairs of bars were found by a search that let no strong beat be a dissonance that does not resolve, and no fifths or octaves run in parallel, in any of the ways the three voices meet.

## What three newcomers stumbled on

Three helpers wrote eighteen songs from the manual page alone. Sixteen were read at once. What changed after them:

- `31-1` and `6#_` are read inside a run of digits.
- `_` holds over a bar line.
- `stay` keeps a written-out tune from moving with the harmony.
- In `pen` and `blu` a harmony of 3 is the fourth, not the third note of the scale.
- `tune` is a sound.
- The page says that short parts repeat, what `&` takes by where it stands, how to choose a kit, and that drums take every form of rhythm.

## What was measured

The first 32 seconds of each, at 48 kHz: peaks from -9.7 to -1.0 dB, no sample over, loudness (RMS) from -16.9 to -23.4 dB. Single-sample jumps are at the starts of notes only: a drum's attack, and in the acid line the edges of its saw, 9 to 18 ms apart, which is its pitch. Nobody has listened to them.

## Left

- A section has no key of its own: a line moves by steps, with `#` and `b` for the notes outside.
- Settings hold for the whole song, not for a section.
- No tempo curve, so no slowing down at the end.
