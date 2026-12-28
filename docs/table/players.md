# The kick drum, and the machines that play

## The kick drum (`src/stellate88/table/Kick.h`)

A shell 51 × 36 cm that lies on two spurs. One looks in through a clear skin on the player's side. In it is a pillow that can be pulled out at the front.
It stands on `struck::Skin`: the two kick drums the kit already has (docs/STRUCK.md), as its two skins. The pillow, the hole, the beater left
in the skin, water, a slit and a torn place each change how long the modes ring and how high they lie.

What one stroke has in it, dB of the whole over 0.3 s (one key, velocity 100, no room):

| | 20-60 | 60-120 | 120-250 | 250-500 | 500-1000 | 1-2k | 2-4k | 4-9k | 20 dB down | 40 dB down |
|---|---|---|---|---|---|---|---|---|---|---|
| usual | -12 | -1 | -10 | -20 | -20 | -39 | -37 | -40 | 0.09 s | 0.15 s |
| soft | -12 | -1 | -10 | -21 | -26 | -46 | -46 | -49 | 0.09 s | 0.15 s |
| hard | -12 | -1 | -10 | -20 | -19 | -37 | -35 | -37 | 0.09 s | 0.15 s |
| no pillow | -13 | -1 | -10 | -21 | -18 | -35 | -33 | -36 | 0.1 s | 0.18 s |
| whole open | -17 | -1 | -11 | -23 | -22 | -41 | -39 | -42 | 0.32 s | 0.96 s |
| no front | -10 | -1 | -8 | -17 | -17 | -38 | -36 | -39 | 0.08 s | 0.14 s |
| wood | -12 | -1 | -11 | -19 | -15 | -26 | -25 | -27 | 0.09 s | 0.15 s |
| rim | -11 | -1 | -14 | -27 | -27 | -38 | -35 | -38 | 0.09 s | 0.15 s |
| water | -6 | -2 | -11 | -14 | -27 | -36 | -34 | -37 | 0.07 s | 0.1 s |
| slit | -6 | -3 | -7 | -14 | -21 | -20 | -20 | -20 | 0.06 s | 0.1 s |

What is left when everything under 150 Hz is taken away is 6 to 17 dB under the whole, which a test holds: a small loudspeaker has a drum too.
Eight equal strokes differ by a quarter of a dB to 3 dB in each of four bands.

To listen: `S88_ENGINE_DIR=build/mine node tools/listen/table.mjs kick` (eight strokes, one swell, two bars, two left in the skin; then the start).

## The players (`src/stellate88/table/Player.h`, and a page each)

| | stands by | what it does | what is its own |
|---|---|---|---|
| **Foot** | the kick drum | a cam treads a board, a chain on a sprocket throws the beater, a spring brings it back | the beater is a body on a hinge ([PHYSICS.md](../PHYSICS.md)). Buried or let off. A second stroke before the spring has it back has less way to gather speed on, and is softer |
| **Sticks** | the snare | two arms that throw a stick, and a third on the lever of the wires | each stick is a body on a hinge and bounces by itself; a press makes the bounces come closer, and a long note is a roll of them |
| **Slide** | the trombone | a rack and pinion on the slide, a bellows and a valve at the lips | it leaves in time for the next place, or is late if there is no time. Loose, it runs past and has to find it. A long note empties the bellows |
| **Bow** | the cello | a rocker holds the frog, and a wheel swings it to and fro | a new stroke for a new note, and it turns where the hair ends |
| **Fingers** | piano, cello, guitar, clarinet | ten rods with pads | they are there before the note. Beside a bow or picks they only stop the strings |
| **Picks** | the guitar | a wheel of picks that runs across the strings | one pick to a note |

Each plays its own small tune, a roll of paper, or the keys of its track. It has a rim: belts and wheels turn it, and without them its own weight does.
A new one is a page on `Player.h`: `reaches` (is there such a part near me), `ahead` (what comes next), `notes` (now, on this sample), `down` and `up`. Its look
is on `S88Works.player`, and `tests/table/players.mjs` holds it to what they all owe in one call, `plays(...)`.

### In time

A machine and a key of the track, the same note on each instrument, compared where the two sounds are most alike: foot 16 to 19 samples apart (0.4 ms), sticks 4, slide 0 to 4,
fingers 3, picks 0, bow 0 to 6 with each note alone (under a string that still rings the comparison means nothing). The first sound of a bowed note is on the same sample.
The same in blocks of any size, and after a jump.

What is thrown needs time to come. On the first beat of a round, and on a key played by hand, the foot is 4 ms late; the sticks are 0.3 ms late there.

### What a stick does

One stroke, leaned on fully: it lands at 499 ms, and then at 531, 551, 565, 575, 583, 589, 595 and 601. Leaned on a third: 499, 578, 635, 672. Not at all: once, and the hand has it.
The skin gives back two thirds of its speed, which is chosen; when it lands again follows from that and from the finger.

### Wear

`WEAR` says how fast, and at 0 never. At 100 a player lasts some sixty strokes, at 1 some thousands. `WORN` is where it begins. How worn it is, o from 0 to 1, does this:

- **the chain**: late by up to 0.95 · o^1.6 of a sixteenth. At 120 to the minute that is 17 ms at 30 %, 52 ms at 60 %, 119 ms at the end;
- **the cam**: up to twice as hard, or a quarter softer;
- **the screw**: beside its place, by more and more;
- over 60 % a stroke may break something: a slit in a skin, a slide thrown off, a string cut; over 80 % it misses some.

*Mend everything* in its panel makes it new, and so does the beginning of the next round, for it and for what it broke.

These numbers are chosen, not measured on a machine. What is physical is what follows from them: a blow is grams and speed, and the instrument decides what that does to it.

## The two bands (`tools/table-band.mjs` writes `ui/table/bands/`)

**The band that nobody plays**: 32 bars in G minor, 100 to the minute, swung, A A B A. One spring in the middle and six belts from machine to machine; the spring's wheel is 1.6 times
as large as a player's, and so their rims turn 1.6 times as fast. **The band that falls apart**: the same at 112, each machine wearing at its own pace. In the last eight bars every
player is over 60 % worn, and the slide has been on the floor since about bar 24. The next round begins whole.

Each instrument alone lies within 9 dB of the others, which a test holds. The five with their machines take 37 to 40 % of a core here, on a shared machine: half of it is the piano's and the cello's strings.

To listen: `S88_ENGINE_DIR=build/mine node tools/listen/players.mjs [foot | sticks | slide | bow | fingers | picks | nobody | apart | all]`, each player as it stands and worn, and all of both bands.

![](band-nobody-desk.jpg)
![](bow-near.jpg)

## On the engine, and not yet

The foot and the sticks are bodies of the one physics engine. The other four still go by a reckoning of their own. As real parts they are:

| | bodies (cm, g) | joints | driven by | what gives first |
|---|---|---|---|---|
| **Slide** | the outer slide 75 long, 230; a rack 70 × 1 × 1 of steel, 540; a pinion of 3 cm, 90 | slide and rack on one rail along the horn; the pinion on a hinge; a clasp between rack and brace | a motor on the pinion with a most it can pull. Late is then what it is when the way is too long | the clasp: the slide goes on by itself and falls |
| **Bow** | the bow 74 long, 80; a rocker 45, 260; a wheel of 6.6, 700 | rocker and wheel on hinges, a rod between them; the bow on the string is a touch that is leaned on and rubs | a motor on the wheel | the clasp at the frog, then hair by hair |
| **Fingers** | ten rods 30 × 0.5, 45 each, a pad of felt or rubber, 3 | each on a rail, down the string or key, with a spring under it | a weight let down on the rod | the rod's nut: the finger comes down beside the place |
| **Picks** | a wheel of 5, 60, with six picks of nylon, 1 each | hinge, on a carriage of 180 on a rail across the strings | a motor for the wheel, one for the carriage | a pick, at its root |
| **Foot** | is there: beater 90 at 17.6. To come: shoe 420, board 18 × 6, 310 | board and leg on hinges, a chain as a rope of one length | the crank | the chain, then the beater's nut |
| **Sticks** | is there: stick 46 at 38 | | | the stick, at its neck |

For that the ground (`table/Bodies.h`) lacks: a rail (a joint that slides) with a motor and a most force, a motor on a hinge, a joint between two bodies, and the load on a joint with what it bears.
With the last of these, `WEAR` is no longer a formula but how much less each joint bears, and what falls off is a body that falls.

## Doubts

- Wear in the foot and the sticks is still the formula above. Only the blow that comes of it is the engine's.
- Nobody has heard any of it: it was measured. The kick, the balance of the band and the tune itself want ears first.
- The foot is a second pedal beside the one the kick drum brings. With the foot there, the drum's own beater only stands about.
- Worn fingers on the piano are mostly late; a wrong key is rare.
- Over a whole song the wear is one line from new to ruin. A machine that stumbles and catches itself would be funnier.
