# A very long goodnight

The rabbit tape machine again. It takes the place of the Tape Mountain (docs/TAPE-MOUNTAIN.md), on the same tape physics.

Two rabbits live at either end of one small hill. **Nell** would like to get **Bert** to bed: he has to be up at five. Bert
cannot bear the thought of somebody waving goodnight and going away thinking he had not seen them. So the goodnight goes
round on a loop of tape, comes back a little more worn, and has to be answered.

The echo is the joke. Everything funny is caused by what the sound or the tape is doing, and everything they do is heard.

## The picture

A grassy hump 90 cm high and 3 m across, with a little red door in each end. They share a chimney. One thick brown loop goes
over the top and comes back along the washing line between the doors. The heads are clothes pegs on the line. Nell has a brass
loudspeaker on a pram. Bert has a microphone on a stick. One screen, on a phone too: no camera, no scrolling, no cards, nothing
to read first. The controls are at the TOP, under the room's bar, never at the bottom. The ink, the cream paper and the
slightly misplaced colours stay.

It opens alive. Nell is waving. Bert's door is shut, with a brass knocker on it. Tap the knocker: *tock*, on the tape.

## What they do

Each has a cause measured on the tape or in the air, a picture, and a sound. They begin on a sixteenth of the song.

| Id | Cause | They | Heard |
|---|---|---|---|
| `NEARER` | the reply is under a quarter of what was sent | Bert brings the microphone closer at arm's length, so technically he is still going indoors | the dying repeats swell |
| `AWAY` | three replies in a row each louder | Nell turns the pram to the empty countryside, and goes on waving at Bert | the direct way drops, the hill's echo stays |
| `STEPS` | a steady howl | Bert takes tiny sideways steps, looking for the offending patch of grass | each step moves the howl's note |
| `AFTERYOU` | two playback heads sound together | each offers to let the other go first; Bert slides his peg along a sixteenth, and it returns over several laps | one hit becomes two |
| `WINDING` | a sound longer than two beats | Nell winds the washing line round her elbow while Bert still holds the other end | the pitch climbs until 0.85, then lets go and settles |
| `POLISH` | oxide on the playback head | Bert breathes on it and polishes it with the tail of his nightshirt. Considerable underpants | the treble comes back from 0.65, while he rubs |
| `MOTH` | the same loud accent four times round | Nell catches it between two fingers for 18 sixteenths, closing her hands at 0.45 | while she holds it that accent is gone from the loop, and comes back when she lets go |
| `BASKET` | what was sent has nearly worn away | Bert puts his ear to the wastebasket by the head | the LOSS head: what the tape has lost |

Over minutes: Bert comes back out wearing **one more item** each time a dying echo is revived, up to his good suit (spread
across the night, at least 16 laps apart, the hat never before four o'clock; the slippers remain, one always on the wrong side
of the door). A **footpath** wears into the grass where they walk, and Nell lays a paving stone where Bert keeps stopping to
tune the howl. The **kitchen clock** goes on five minutes a lap, so five o'clock is lap 108; at five Bert comes out with his
lunch, both stop their tricks, and Nell is asleep standing up, holding the loudspeaker. He turns it away from her.

They do not speak. Now and then a small handwritten exchange in the sky, two lines at most, the second after a good long wait.
Dry, short, kind. No exclamation marks, no puns, no whimsy for its own sake.

## The instrument

Drag the rabbits to move their wheels, the pram to move the loudspeaker, its bell to aim it, the stick to place the microphone,
the pegs to set the repeats, the tape itself to pull it. Hold anything for its exact value. The lap and the pegs keep to beats.
**Stay** plants both rabbits: nothing moves but what a hand moves. Every trick can be done by hand too.

## Who decides: the engine

What the rabbits do on their own is decided in the engine, from its own meters, on the song's sixteenths, with no clock and no
random number but one seeded by the song and the place in it. So a take is the same live, in an export, and with no page open.
It never edits the song and never makes a step of undo. The page only draws what the engine says.

    song.tapeTable.night = { on: 1, stay: 0, seed: 7, tricks: { NEARER: 1, … } }        (a trick at 0 is never done)

`A.tapeNow().night`, or null, is flat and cheap:

    { on, stay, now,              // now: the sixteenth it is. A trick has gone on for now - since
      clock,            // minutes past eight, 0..540: it stops at five
      dress,                      // 0..6, what Bert has on: nightshirt, dressing gown, scarf, trousers, waistcoat, jacket, hat
      asleep,                     // Nell, at five
      nell: { do, since, for, amount },   // do: '' or an id above; since: the sixteenth it began, for: how many; amount 0..1
      bert: { do, since, for, amount, in },   // in: true once he is indoors with the door shut
      stone,                      // where the paving stone is, in cm, or null
      heard, sent,                // the last reply and what was sent, 0..1
      howl,                       // Hz, 0 for none
      laps }

What is moved is found where it always is: the walk list (slots 0..3 speakers, 4..5 microphones, 6.. things), `tapeNow().headAt[k]`
(where each peg really is now, 0..1 of the lap, including a trick's live offset), `tapeNow().pos` (0..1), and the air.

Commands: `night.use` (lays out the hill, the loop, two wheels, two heads, one loudspeaker, one microphone, and starts it),
`night.stay { on? }`, `night.trick { id, on? }`, `night.do { id }` (now, by hand), `night.knock` (the knocker: one short wooden
hit into the microphone's place on the tape).

## The parts of the page

`ui/goodnight.js` is the room (`lab:tape-mountain`, whose title is now A very long goodnight): what is pressed, dragged, held and
read, the controls at the top, the handwritten lines, and the names for those who cannot see it. It draws nothing of the picture.
`ui/goodnight-art.js` is the picture, and knows no command and no song:

    const art = S88GoodnightArt.make(canvas, { still })      // still: reduced motion
    art.size(w, h, scale)
    art.draw(scene, seconds)                                 // seconds goes on evenly; the same scene and time, the same picture
    art.where(id) -> { x, y, r } | null                      // on the canvas, CSS pixels: 'nell' 'bert' 'pram' 'bell' 'stick' 'peg0'… 'tape' 'knocker' 'door0' 'door1' 'clock' 'sky'
    art.at(x, y) -> id | null                                // what is under a finger: nothing is smaller than 44 px
    art.ground(x, y) -> { cm, z }                            // where along the hill a point is, and how near

    scene = { night, now, bar, beat,                              // A.tapeNow().night, and the song's place
      tape: { points, length, at, level, wear, speed },      // at: where the splice is, 0..1 of the lap, from the engine
                                                             // level and wear: up to 256 along the loop, 0..1
      nell, bert, pram, stick: { x, y, z, turn, moving },    // cm. x along the hill, y how near the eye, z how high the ground is
                                                             // (a microphone carried or a pram turned is where the engine has it: the picture invents no move)
      pegs: [{ cm, kind, on, level }],                       // cm round the lap
       out,                  // out: how loud the loudspeaker is, 0..1
      held, chosen }                                         // ids
