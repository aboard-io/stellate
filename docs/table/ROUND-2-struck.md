# Table, round 2: the snare drum, the marimba, the clavinet

What was found (ROUND-2.md), and what became of it. *Mended* has a test or a picture; *not true* was looked at and is not so; *left* says where it belongs.
Nobody here can hear: the sound was measured, and wants a listener. To listen: `node tools/listen/table.mjs snare` (or `marimba`, `clavinet`) makes
`NAME-dry` and `NAME-start`, and `marimba-later`, the coming apart; `node tools/listen/clavinet.mjs` the clavinet's settings.

Pictures: snare [desk](snare-desk.jpg), [near](snare-near.jpg), [phone](snare-phone.jpg); marimba [desk](marimba-desk.jpg), [near](marimba-near.jpg),
[phone](marimba-phone.jpg), [coming apart](marimba-apart.jpg); clavinet [desk](clavinet-desk.jpg), [near](clavinet-near.jpg), [phone](clavinet-phone.jpg).

## Under a finger

| Found | | How, and where |
|---|---|---|
| Six of 37 bars of the marimba can be hit | mended | Every bar, where it is drawn: `marimba/look.js` `touch`, `close`. Two fingers are a chord, a finger drawn along plays each. `tests/browser/table-bars.mjs` finds and taps along all 37, and all 60 keys of the clavinet, at 1440 and at 390 |
| The clavinet's close view asks the piano for places; its touches have no x and z | mended | Each look says where its own keys are (`spot`, `close`). `ui/table/piano-hand.js` and `stand.js` were changed for that, a few lines |
| The clavinet's engine has equal strips for keys | mended | White and black at their true places, one geometry with the drawing: `Clavinet.h` `keyAt` |
| The tuning wrench turns a string over the case | mended | It needs a pin under it: `Clavinet.h` `pinAt`. The tuner asks for the pins (`pins()`, of `table-ruin-2`) and goes from one to the next, here and on the drum's lugs |

## How they look

| Found | | How, and where |
|---|---|---|
| Snare: no lower skin, bare strips, the lever on another axis | mended | A lower skin; twenty coils, a plate at each end, straps under the hoop to a throw-off and to a butt plate, all on one line. Thrown off, the wires hang. The stand's arms were turned to keep clear of them |
| Snare: the sticks stop above the skin | mended | The tip's lowest point is solved against the skin, at the place that was struck; they come up from it by how hard they struck |
| Snare: the side stick is not one | mended | The left stick lies across: its tip on the skin, its shaft on the hoop |
| Marimba: the bars float | mended | Two cords through the still places of the bars, on pins; the undersides are scooped, the low ones most |
| Marimba: the tubes are not under the bars | mended | Each is under the middle of its bar |
| Marimba: a mallet sounds before it is there; one hand has two notes | mended | A hand for each note, in their order from the left, no two of one fist more than an octave apart. A fifth note at once is rolled. The head is on the bar when the note is told |
| Marimba: a mallet strikes a bar that is not there | mended | It goes down to the rail |
| Clavinet: the tip does not press thin strings to the anvil | mended | Its height comes from each wire's own thickness |

## The engine

| Found | | How, and where |
|---|---|---|
| R4 6. The seventh preparation on the snare is missed | mended | The cache has room for all twelve |
| R4 7. A coin in the air weighs; its flight goes to another coin; what rings keeps its old skin | mended | It weighs when it lies; it is known by weight and place; the skin that rings is tuned again |
| R4 8. The marimba's slide changes one bar | mended | Every bar that rings |
| R4 9. A voice that is taken clicks | mended | It is let down over five milliseconds: `Played.h` `Tails`, `Clavinet.h`. The vibraphone, the quills and the Geneva wheel have it too |
| R4 10. Overlapping impacts lose their softness | left | `Press.h` belongs to `table-ruin-2` |
| R4 11. Strikes ignore their own sample | mended | All three. On a snare that still rings, `Struck.cpp` takes the next blow in at the start of its next sixteen samples: up to a third of a millisecond late |
| R4 12. Silent and sounding runs use other dice | mended | What moves and what is counted comes before the question whether it is heard. A take from the middle has the same bars on the floor |

## The sound

| Heard | Measured before | Now |
|---|---|---|
| Snare: loud hits are identical | Ten strokes at 120 differ by 0.1 dB over 7 kHz, 0.5 dB below | 1.6 to 1.9 dB, the high against the low by more than 0.8. Each hand has its way; height, place, angle and grip each have dice of their own, wilder when it is loud; a loud one may catch the hoop |
| Snare: rolls are mechanical | Single strokes at one loudness, every 38 ms ±12 % | A hand drops its stick: bounces 43, 37, 29 ms apart, each softer, until the other hand comes. Low, the dial gives single strokes |
| Clavinet: loud notes exaggerated, soft ones lose their body | 37 dB from 20 to 127; +7 dB from 100 to 127 | 22 dB; +2 to 3 dB |
| Clavinet: the full mute only clicks | Gone in 29 ms | A short dull note, 140 ms |
| Clavinet: one pickup setting is thin | It is the two **against one another** (both, and the other way): 7 to 12 dB softer, 12 to 15 dB less under 300 Hz | Within 4 dB of the rest, with 4 to 10 dB less under 300 Hz. It is still the hollow one |
| Marimba (8) | | As it was. A bar that is lost under the others is let go, which costs a third less |

## The second reading

Ten points came later, made from the code of the earlier branch. Each was looked at first.

| Said | | What is so |
|---|---|---|
| 1. Snare: no lower head; one rod through both hoops | mended | The head was there by then. Now a rod from above and one from below meet in each lug, and the hoops have ears |
| 2. Snare: the rattle of the wires never sounds | half true | It did: the wires gave 12 to 16 dB over 2 kHz from 20 to 120 ms. But it was an even hiss that did not know of the skin. Now it buzzes with the skin's swing, the looser the more. With the gate as proposed the attack was 5 dB brighter, so it is set lower, and the level made up for |
| 3. Snare: the skin moves by the clock | mended | Both skins go out by what sounds |
| 4. Marimba: flat blocks, no cords, tubes beside the bars; the slide joined to nothing | mended | The first three were by then. The slide now has a rack and a wheel, and a lid turns in the mouth of every tube |
| 5. Marimba: the tubes of one bar only; what is laid is not taken up by a bar that rings | mended | The first was by then. Now clay and the saw bring a ringing bar down, and a cloth or the bar lifted off stop it. Water is still heard only from the next stroke |
| 6. Marimba: a loop without a bound | not a fault, changed | Notes are 0 to 127, so it ended. It is arithmetic now |
| 7. Clavinet: a voice that is taken clicks | was mended | `Tails` |
| 8. Clavinet: the wrench neither retunes a sounding string nor plucks it; a step cut in two misses `block()` | mended | It does both. A string that begins within a step gets its `block()`. No difference was ever heard from that |
| 9. Clavinet: eight keys without a machine; no rail in front; no legs; nothing plays it | mended, one not true | The strings go round a rail and to a machine under each key. A slip under the keys' fronts. Four legs: its keys are 73 cm up. The row of mallets plays it, as it does the marimba. The steel behind the keys is left: with the lid off that is what one sees, and white heads of 13.5 cm are not short |
| 10. Snare, marimba: a socket that throws the sound away | mended | Both lines are gone. The guitar has one too (`table-strings-2`) |
| Ruin: an axe through the drum does nothing | mended | A blade cuts the skin where it lands, as long and as aslant as it is: it hangs slack and loses its ring. The wrench turns a lug. At the start of the round it has a new skin |

Left: the tuner comes from above, and the clavinet's machines are under its keys, so its wrench stands on the key and not on the pin.

## The starts

All three begin dry and whole, with four written bars.

- **A marimba, coming apart** (R6, number 3). Four mallets play four bars. Then a row of steel mallets comes down behind it. Each blow wears the cords
  of the bar that it hits (the dial **Cords** says how worn they were); in the eighth bar the first gives way. It tips, rings the tubes on its way
  down and lies on the floor, and what should have struck it hits the frame. By the fifteenth bar six are gone. When the round begins again they are back.
- **A drum and two sticks**. Soft strokes between, the stick over the rim, and a roll that grows and goes from the edge to the middle. The coins are in the tray.
- **A clavinet with its lid off**. Its two bars, answered by two more.

`near` is in the three `page.json`, in the form that `table-strings-2` uses; the camera here does not read it yet.
