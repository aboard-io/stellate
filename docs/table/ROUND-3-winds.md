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
