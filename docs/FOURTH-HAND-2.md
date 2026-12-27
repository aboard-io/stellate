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

1. The chooser is the library that tracks use. A sound chosen there is put on a track of its own, and the part plays that
   track. A track that is there already can be chosen too. So any instrument will do, with its own strip in the mixer.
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
commands. The lab by itself keeps the same notes in `box.notes`. Its *Notes* button puts the machine on a track, and
opens the editor there.

When the notes are not those the machine came with, the box has a small badge. Press it to have the first ones back.

## Scale and chord

`lock`: OFF, SCALE or CHORD, the workstation's names. The comb is chromatic. The engine asks for the song's key, scale and
the chord **at the moment the pin lets go**, and that decides which tongue the pin is on: the nearest in the scale, or in the
chord. Notes posted to another track are locked alike. No list of scales of its own.

## The bench

256 by 128 mm. What a zoom and a pan are is what they are in the rest of the app: a pinch or ⌘ and the wheel about the
finger, a drag on bare plate, two fingers on a trackpad.

At 1440 by 900 it fills the room. The part in hand is a card over the corner that has the most free room.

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

At 390 by 844 the same bench is near, 112 mm of it across. The palette wraps at the top. The card is under the plate.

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

In a rack it keeps a panel of its own size, and there it sounds by itself: a rack's cords carry what it plays.

## Retired

The chord cam (`snail`), its `stairs`, the machine's own `scale` and its list. The strip with its pointer code, keys and
drawing. The commands `pin`, `move`, `unpin`, `step`, `restep`, `unstep`, `stairs`: `fourth.notes` and `fourth.steps` say a
whole turn at once, and by hand it is the note editor's own. The page's own `gesture`: `S88Hold` has it. The second,
third and fourth disc.
