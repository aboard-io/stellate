# The Fourth Hand, wide

What the clockwork becomes: a wide bench, ten mechanisms, one music box, and any instrument of the workstation at the end of
a hammer. [FOURTH-HAND.md](FOURTH-HAND.md) has how it works. This page has what changes, and at its end what is not done.

## The ten

Each takes its force from the train, and what it does loads it.

| | what one sees | what it is for |
|---|---|---|
| **Gear** | teeth in teeth | a rate: 16 teeth on 24 are 3 against 2 |
| **Music box** | a disc of pins under a comb of 49 tongues. One on a plate | the tune |
| **Hammer** | a cam lifts it, it falls on a real body: kick, snare, hats, crash, ride, toms, cowbell, block, bell, tambourine | the beat |
| **Step wheel** | a cross that stands, then steps | a turn that waits |
| **Adder** | two trains in, their half sum out | parts that drift from one another |
| **Chain** | two sprockets, as far apart as one likes | a rate carried across the bench |
| **Oval gears** | two ovals that push and hold back | swing inside a turn, and no beat lost over it |
| **Clutch** | a ratchet wheel that takes hold one turn in N | a fill each fourth bar |
| **Rod** | a pin off the middle draws a rod to and fro | moves any control of the workstation, as an LFO does |
| **Bellows** | a cam lifts the board, and the air holds a chord until it is down | long notes, for what sustains |

The chord cam goes: the chords come from the arrangement.

Three of these are one thing to the engine: a driven wheel whose place is a function of its driver's (`Way` in
`fourth/Train.h`: the cross, the ovals, the clutch). They differ in that function and its slope, and the slope is what loads
the driver.

## How a note gets to another instrument

A box, a hammer and the bellows each have `voice`: -1 its own steel, skins and reeds, or a track of the song.

1. *What it plays* has the song's tracks, and *A new instrument…*, which adds a track, gives it to the part and opens the
   library that tracks use. So any instrument will do, with its own strip in the mixer.
2. The engine has a road from an insert to another track: the Post Office's (`FxCtx::next`, `PostedNotes`). The event is
   pressed on that track as a key is, on its sample.
3. An insert runs after the voices of its block, so a note found there would be a block late. The movement therefore goes
   **before** the voices (`Engine::fourthAhead`): the train is stepped to the end of the block, what falls in it is posted at
   its sample, and the insert then sounds the same events. One movement, one clock, nothing in the page.
4. `voice` follows its track when tracks are moved, and is -1 when that track is gone.
5. The lab by itself plays on an engine of its own. It is given copies of the tracks it plays, empty, with the song's scenes,
   key and chords, so it sounds as it will in the song.

## Its notes

A pin is a note: `{ s, n, l, v }`. A pattern is one turn of the disc, whatever that takes in bars. `v` is how high the pin
stands. On a track the pins **are** the track's first pattern, so the workstation's note editor writes them, with all its
commands. The lab by itself keeps the same notes in `box.notes`. Its *Edit notes* button puts the machine on a track, and
opens the editor there.

When the notes are not those the machine came with, the box has a small badge. Press it to have the first ones back.

## Scale and chord

`lock`: OFF, SCALE or CHORD, the workstation's names. The comb is chromatic. The engine asks for the song's key, scale and
the chord **at the moment the pin lets go**, and that decides which tongue the pin is on: the nearest in the scale, or in the
chord. Notes posted to another track are locked alike. No list of scales of its own.

## The bench

256 by 128 mm. What a zoom and a pan are is what they are in the rest of the app: a pinch or ⌘ and the wheel about the
finger, a drag on bare plate, two fingers on a trackpad.

![At a desk](fourth/desk.jpg)

At 1440 by 900 it fills the room. The part in hand is a card in the corner where it covers the least.

    ┌──────────────────────────────────────────────────────────────────────────────────────────┐
    │ ▶ Play   Lullaby ▾   Lock: Chord ▾                        Sound ▾   To the song ▾   List │
    ├──────────────────────────────────────────────────────────────────────────────────────────┤
    │ Gear  Box  Hammer  Step  Adder  Chain  Oval  Clutch  Rod  Bellows                        │
    ├──────────────────────────────────────────────────────────────────────────────────────────┤
    │  (1)══( 24 )══(  40  )                 ◜◝            ___                                 │
    │   ┃       ╲        ╲──chain─────────── ( ) ══ box   ( ◎ ) ride      ┌──────────────────┐ │
    │   ┃        ( hammer )─▷ snare          ◟◞           ‾‾‾             │ Hammer  every bar│ │
    │  weight                                                             │ Strikes: Snare ▾ │ │
    │                                   the whole bench, edge to edge     │ Plays: itself ▾  │ │
    │                                                                     │ Steps ▪▫▫▪▫▫▪▫   │ │
    │                                                                     └──────────────────┘ │
    └──────────────────────────────────────────────────────────────────────────────────────────┘

At 390 by 844 the same bench is near, 95 mm of it across. The palette is two rows of five at the top. The card is at the foot.

![On a phone: near, a hammer in hand, the box's notes in the song's editor](fourth/phone.jpg)

    ┌──────────────────────────┐
    │ ▶ Play  Lullaby ▾  Sound ▾│
    │ Gear Box Hammer Step Adder│
    │ Chain Oval Clutch Rod Bel.│
    ├──────────────────────────┤
    │  (1)══( 24 )══(  40       │
    │   ┃      ╲                │  a finger on bare plate moves it
    │   ┃    ( hammer )▷ snare  │
    ├──────────────────────────┤
    │ Hammer          every bar │
    │ Strikes: Snare ▾          │
    │ Steps ▪▫▫▪▫▫▪▫            │
    └──────────────────────────┘

In a rack it keeps a panel of its own size, 1180 by 772, and there it sounds by itself: a rack's cords carry what it plays.

![In a rack](fourth/rack.jpg)

## Retired

The chord cam (`snail`), its `stairs`, the machine's own `scale` and its list. The strip with its pointer code, keys and
drawing. The commands `pin`, `move`, `unpin`, `step`, `restep`, `unstep`, `stairs`: `fourth.notes` says a
whole turn at once, `fourth.step` one step, and by hand the box's are the note editor's own. The page's own `gesture`: `S88Hold` has it. The second,
third and fourth disc.

## After the review

A reader's fifteen findings were looked at in the code. Fourteen were real and are mended; each has a test that failed or could not
be asked before, in `tests/s88fourth.cpp`, `tests/fourth-hand.test.mjs`, `tests/commands/fourth.js` and
`tests/browser/fourth-hand-holds.mjs`. The other, old saves, needs nothing: there are no users, and the repo has none.

- A wheel may turn at most 16 times for one of the first; one that would go faster is refused, and in a song it stands.
- A plate that is changed as it plays goes on from where it is, under a finger too. Bellows shut, and a posted note ends as its own wheel says.
- A tap in the palette finds its place in under 30 ms; it took 3 to 12 seconds.
- The drums: a kick with a knock, a snare with wires, cymbals that ring higher, less noise. No two strokes are alike, by how far
  off its middle the wheel stands. The two breaths meet. The ten starts lie between −23.0
  and −23.6 LUFS.
- On a phone the weight hangs in the first view, the foot is never covered, and the card folds.

A second reader's fourteen were looked at too. Six were mended above. Then:

- A hammer let go falls clear of its cam till it has struck: a soft spring struck 0 of 32 blows, and now strikes all of them. A
  fast roll still asks for a heavier weight, and the page says so.
- A hammer that plays a kit strikes the pad it is given: key 36 is the first pad. It took the fifth. What is written as notes has a
  kit of its own, a recorded drum for each thing struck.
- A drum tuned very high dies away at a slow sample rate, where it grew. Bellows behind a clutch run out of breath as it stands,
  and their board no longer drives the train as it falls.
- A crank pressed before the song starts plays the first beat. Put on the very track that a part played, the part sounds by itself.
- The step row shows its lines, and a finger scrolls past it. The weight is taken anywhere on its brass. A second box is refused
  before it is carried. The rod's tab is there on every track that it can move.

A third reading had ten more. Each is now a rule that holds for many machines made by dice, in `tests/fourth-hand-many.test.mjs`
(`SEED=7` for others), and not only for the reader's example:

- **Every step strikes once**, on 160 cams. One still in the air when the next step comes is struck there and then. A roll had given
  42 blows for 32 steps, or none.
- **Nothing is heard of a part that is gone**, on 72: taken out, set apart, or put in another's place. A bellows had sung for ever.
- **A hammer strikes the pad it is given**, on kits of 4 to 16 pads.
- **What is written as notes is what an instrument is told**, on 24, by sound: the engine says when each note is over, how loud it
  is and which chord it stands in. Clutches, step wheels and oval gears count in how long it takes to come round. A key played again
  comes up first, as in a pattern; it had sounded twice. A bellows whose wheel has stood for a beat is out of breath.
- **A turn given whole is what is there after**: Clear, Put back, another machine. An edit still keeps what had no room.
- **Use on ... puts in the machine that is open**, as it is. An empty track gets its tune; a track with a tune keeps its own, and
  neither says Edited.
- **The rod finds the effect it is on**, whatever places are empty before it. The ninth as well as the first. All of a track's effects are heard, not two.
- **The sound and the song hold the same** in whatever order things load while others are changed.
- **A clutch slips before it holds.** Its faces pass on no more than its grip, so what it drives is late to come up to speed: 0.4 of a
  sixteenth with one light wheel, 0.9 with three heavy ones, 1.3 with a weak grip. Then a heart piece draws it true, so nothing drifts,
  and each time is as the last. It rubs and knocks quietly, by itself some 20 dB under a machine; its face glows, and its pin and notch
  stand apart. Grip is a new setting of its card. Under a load past its grip it slips again.
- **Rolling chords** is a new machine to start from, `harp`: a step wheel moves the box a quarter of the way round twice a bar, so it
  rolls a chord in a sixteenth and lets it ring. A star now rubs on the hub that locks it; it had swung to and fro and plucked again.
- On a phone the steps come first on the card, all in view, and the card takes half the screen, not two thirds. A finger scrolls over
  them and writes nothing; held on a hit it sets how hard, and along the row it paints.

![Rolling chords: a step wheel moves the box](fourth/harp.jpg)

## What is not done

- **The strummer and the marble** are left out. A strummer is a box whose notes are close together; a marble was dice with a
  picture, until it has physics of its own.
- **The rod** moves the controls of its own track, and of tracks that have no machine of their own, only when the machine is a
  track's instrument. In a rack or in the lab it turns and moves nothing.
- **Left of the second reader's:** ovals and adders rub nothing; three hard
  hammers on small wheels behind a clutch may strike up to a step and a half otherwise if the song is begun just before, and a weak grip may lose blows; a heavy wheel runs up to a twentieth of a turn past
  a step wheel's stop, so a pin that stands just there may pluck twice; the pitch lock is by semitones; below its steps the hammer's card has to be scrolled.
- **What is written is the round that goes on.** A step wheel that starts in the middle of its swing strikes a little less the first
  time; the notes strike as later, and what comes just before the first step is struck with it when the song starts.
- **In a rack** a part cannot be given to a track, and the box's notes are changed by numbers in the plain view. On a phone the
  card may lie in a corner of the panel that is out of sight; the plain view has all of it.
- **Edit notes** from the lab puts the machine on a track first, and what is changed there is that track's machine, not the
  lab's.
- Seen in Chromium only, drawn by software: 17 to 22 ms a frame at 1440 by 720. Not measured on a phone, nor in another browser.
- `tests/browser/pulse-phone.mjs` and the command test `labs: what a hand does` fail here, and did before this work.
- The plain view keeps a list of notes of its own, for those who cannot use the editor.
- **Nobody has listened** since the drums were changed. Loudness, peaks and timing are measured. How it sounds is for an ear:
  `WAV=1 node tests/fourth-hand.test.mjs` writes each machine to `build/watch`, 18 s of each.
