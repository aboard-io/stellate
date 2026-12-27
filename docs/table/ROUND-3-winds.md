# Round 3: the winds

What the two reviews of round 3 said of the trombone, the clarinet and the player behind both, checked in the code first. Nobody has listened to it.

## Mended

| | What | Where |
| :- | :- | :- |
| Player | After a jump he went on blowing on a guess for as long as the jump took, emptied the bell and kicked the valve. He now stops after a second, and looks at the keys of the place he came to | `Blown.h` Mouth::step |
| Player | A third quick note took a horn that might still ring. There are three horns now, the quietest is taken, and what it still gave goes to nothing in 3 ms | `Blown.h` begin, tick |
| Trombone | The hammer struck on after Stop | `Trombone.h` hammer |
| Trombone | The hammer left no mark. Each blow dents the bell a little, each less than the one before, 40 % at the most; only the hardest are felt at the joint | `Trombone.h` hammer, dented |
| Trombone | Pressure gathered behind the water however freely the air got out. Now only where the water stands nearly as deep as he can push | `Trombone.h` water |
| Trombone | "Motorboat": thirteen bubbles a second in a held note, all alike. Now about three, small ones and a few that glug, and their distances spread by more than 0.4 of their mean | `Trombone.h` water |
| Both | A round of a loop began with the damage of the last, a jump to the same place without it | `seam` in both |
| Both | An old bubble could sound at a jump | `fresh` in both |
| Trombone | The blue ring round the bell is a clip; mutes are aluminium, fibre, copper and rubber with one blue tag; a slide that was taken off is not blue; the rods are sprung tubes and say so; at WATER 0 the tank is nearly empty; the water is less cyan; the phone shows the wheel | `trombone/look.js`, `page.json` |
| Clarinet | Where the air gets out is read from the fingers as they stand, and on a rest it is at the top. The water then comes up inside, and has to be pushed out again | `Clarinet.h` opening, water |
| Clarinet | The sliver, the fork and three side keys never moved. They are the fingerings a player takes by the note he comes from | `Clarinet.h` fingering |
| Clarinet | Fingers go round the pipe to what they press, and the thumb lies on its hole and the register key at once | `clarinet/look.js` |
| Clarinet | Reed, keys and fingers are in the near view, and on a phone above the toolbar. The mouthpiece is crystal, so that the reed behind it is seen; the painted window is gone | `clarinet/look.js`, `page.json` |

## Not so

- **Writing past `Deeds::MOST`** (12): no. A song lays 12 things on a thing at most (`Thing.h` MOST_LAID), and every addition after those asks first (`Trombone.h` done, `Clarinet.h` done).
- **MIDI 83 with the air out at the wrong hole**: the place was right. Over the clarinet the first finger's hole is a vent and not the end of the pipe. It is now worked out so, and not looked up.
- **The third quick note clicks**: the code could do it, but in no song tried did it: a horn that is left is stopped by the tongue and is all but silent some 20 ms on. Mended all the same; it has no test that failed before.
- **"carried to 50"** (`tests/browser/instruments.mjs`, the clarinet at 1440): it passed here 15 times out of 15, alone and six at once. The drag was 15 pixels long, so another size of the picture may well have lost it. It is now four times as long. The cause was not seen.

## Open

- The lower joint is 20.5 cm. A clarinet of about 1930 in a museum has 23.6 (and an upper one of 18.7, where this has 21.2). Its holes are set by the notes here, and the C sharp hole, which is on the upper joint, stands 32.7 cm up: so the joint can move by 1 cm and no more. Left as it is.
- The jump cannot know a note's end: he may blow up to a second too long in a jump that begins in the middle of one.

# Paper

A sheet before a comb (`ui/table/things/paper`, `src/stellate88/table/Sheet.h`; the roll of paper in the engine has the name Paper already). It stands
beside the bell on its own stand: **Trombone into paper** is its start.

- The sheet is three light pieces with the comb close behind. Sound pushes it, and only where it reaches the teeth is there a buzz. Under that the partials over a pure
  tone are 150 dB down; over it they are 8 dB down, and what lies between them 60 dB under those. There is no noise source in it.
- Tissue buzzes first, then writing paper, foil the brightest, card last, which dulls what is behind it. It hears the air with no string.
- It tears by how hard it slaps: a third at a time, and what is torn off is silent. That comes from the sound, so a jump brings a new sheet, as a new round does.
- A slap swallows most of its own blow. With a springier one the buzz was chaotic: the same song came out otherwise in blocks of another size.
- The kinds' numbers (weight aside) are set by hand and not measured.

# Sound into the winds

- A tube that nobody blows answers what sounds into its bell, or into its mouthpiece by a cord, at its own resonances: `src/stellate88/table/Bore.h`. They follow the slide, the
  fingers (at BREATH 0 a key only presses them), what was taken off, holes, dents, and the water inside. With water before the bell it hears nothing.
- One that is blown gets the sound into the model's own open end (`Deeds::far`), where it adds to what comes back to the lips.
- Each has a dial, **Hears**, and a second way in, "What sounds into its bell", for a cord.
- Two trombones bell to bell: only one thing on a table has the keys, so one is blown and the other rings along. By where the silent one has its slide, the blown note is 1 cent high or 7
  low (cords at full), and as loud as alone within 2 dB. Through the air it is less than a cent. With twice the coupling they howl, so it is no stronger.
- `tests/table/tubes.test.mjs`; both are in the ring of `hearing.test.mjs`.

# The alto saxophone

The eighth instrument (`ui/table/things/saxophone`, `src/stellate88/table/Saxophone.h`). **Saxophone into a snare** is its start: the same phrase twice, the snare's lever off and then on,
then a low soft one, then a growl. The bell looks at the drum and the drum hears it through the air. With the wires on there is 6 to 18 dB more above the middle.
For this `claude/r3-struck` is merged here, whose snare has the lever and hears.

- It is the engine's own reed on a cone. The second partial is there, where a clarinet's is not, and the octave key goes up an octave on the same fingers.
- **Clicks.** Measured, since nobody here can hear: what is over 5 kHz in each 1.5 ms where notes begin, end, are slurred or tongued, against the held notes about it, on ten pairs of notes at
  three strengths. The middle of them is 1 to 3 dB under the held notes. The worst is 3 dB over, at the bottom B flat, and no louder than the clarinet's by much. There was one, 7 dB over, in a soft tongued step
  over the octave break: the jaw moved in one jump. It takes its time now.
- Subtone comes by itself, soft and low: the jaw drops and the lip lies on more of the reed. Growl is a dial.
- The pads thud under the note, the low ones more. They were 18 dB under it at first, which was too much, and are a quarter of that now.
- Water stays in the bow. Only the lowest notes go through it: they rock about their octave as bubbles go up the bell. A plain wall of water, as the clarinet has, left a cone nothing but a whistle.
- It answers what sounds into its bell as the others do, but not through a full bow.

Open: nobody has listened to it. The dent and the break by a blow are the old way, as the clarinet's, until the physics is under the Table. High notes hardly move the snare's wires: low and loud ones do.

# What is merged here

`claude/r3-struck` (the snare) and `claude/r3-strings` (the cello, the guitar, the hearing, and `next` as it was then). The one conflict was a list of headers in `tools/table-things.mjs`; both
sides kept theirs. The tests of the seven instruments touched, of the paper, the tubes and the hearing pass on what came out.
