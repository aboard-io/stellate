# Bad translator

A tune goes down the back stairs of an office band. Each of five colleagues
hears only what the one before played, and passes it on with complete
confidence. They all wear the same blue jacket and play the same horn.
Nobody has ever checked.

## The line

| Who | What goes wrong, and why |
| --- | --- |
| **Mrs Pell**, a dachshund. A very long jacket, very short legs | She doesn't jump. Every leap is one step the same way, and a step is a step. The rhythm is right. |
| **Mr Moss**, a tortoise. His shell has catches and a handle | He comes in a beat late. Near the end of every two bars he is on time again, and what was in the way is left out. The dice choose where. |
| **Mrs Abbott**, an elephant. Enormous ears | She never forgets the end. The last half of the pattern stands in for the rest. From four bars up, the dice may choose the last bar alone. |
| **Miss Fitch**, a mouse on three books. Eyes shut | It was a waltz. A strong beat, then two light ones, whatever the bar says. Now and then two is held over from one. In three she is right, and changes nothing. She is certain at all times. |
| **Colin**, a homing pigeon in slippers | He resolves a moving melody by step to the tonic in every bar. For chords or fewer than three attacks in a bar, he waits for the final cadence. |

Every version is in the scale, on the beats of the song's meter, and the
length of the pattern. Chords move together. A note keeps its slide,
offset, probability, repeats, words and expression. The lanes follow
the notes. Miss Fitch accents the first beat of three. She favours a
change of pitch within a busy beat and lets chords and words ring.

## Three trips down the stairs

The usual line, seed 7, pattern 0. Read pitches from left to right.
Each slash separates two bars in the four-bar examples. An equals sign
means the pitches repeat, even when the timing or accent changes.

* Acid Jam, ACID, SQUELCH

      Written  C2 C3 C2 Eb2 C2 G2 Bb2 C3 C2 Eb3
      Pell     C2 D2 C2 D2 C2 D2 Eb2 F2 Eb2 F2
      Moss     C2 D2 C2 D2 C2 D2 F2
      Abbott   D2 C2 D2 F2 D2 C2 D2 F2
      Fitch    D2 F2 D2 F2
      Colin    D2 F2 Bb1 C2

  Pell trades octave jumps for a flick between neighbours. Moss leaves
  beat one empty. Abbott makes a hook. Picking only the loudest attack
  gave Fitch four Ds. The alternating third now sets up Colin’s Bb–C.

* Choir, SOPRANO, VERSE 1

      Written  A4 Bb4 C5 C5 Bb4 / A4 G4 F4 G4
      Pell     =
      Moss     A4 Bb4 C5 Bb4 / A4 F4 G4
      Abbott   A4 F4 G4 / A4 F4 G4
      Fitch    =
      Colin    A4 F4 G4 / A4 F4 F4

  Pell has no leap to shrink. Moss drops a C and a G to catch up.
  Abbott’s two questions leave space for breath. Fitch’s accent moves
  from F to A across the repeat. Colin answers the second question.
  Resolving both to F had made the first one pointless.

* Fifty Hertz, CHORDS, FOLD. Each letter below stands for one voicing.
  A = A3 C4 E4, B = A3 C4 F4, C = G3 C4 E4, D = G3 B3 D4.

      Written  A A B B / C C D D
      Pell     =
      Moss     =
      Abbott   C C D D / C C D D
      Fitch    =
      Colin    C C D D / C C D A

  The bass already moves by step. Moss delays the first pair and
  Abbott keeps the common G under the repeated figure. Fitch puts
  weight on the offbeat without doubling the eight chord attacks.
  Colin’s single lift into A minor is enough to mark the ending.

## Seen and heard

| On the stairs | In the headphones |
| --- | --- |
| Where somebody stands, left to right | Their place from left to right. On a phone the stairs are steep, and the order is the same. |
| Their frame | Their version. All frames share one height and one length, so a tune can be followed down. |
| A blue note | Not what they were told: another pitch, time, length or loudness. A brown one is passed on as heard. |
| A dotted hole | A note they left out |
| A paler note | A quieter one |
| An orange note, and the horn with it | Sounding now |
| The next in line leans in, ears first | Nothing yet. They are listening. |
| **As written**, on the music stand | The pattern, before anybody helped |

*In turn*, each waits for the one before to finish. *As a round*, each comes
in a bar after the one before, and all of them say it twice.
For a pattern of a bar or less they wait about half its length.

Tap somebody to hear them alone, and again for everybody. Drag them up or
down the line, or to the door marked Home. Tap a face at the door to ask
them back. By keyboard: Tab, Enter, the arrows, and Delete for home. *Try again*
throws the dice again. *Keep one* writes the version you hear over the
pattern. *Keep all* adds every version to the track as a new pattern. Each is
one step of undo.

## Ten things overheard

1. Mrs Pell, on the stairs: “Nobody mentioned a jump.”
2. Mr Moss drops a note and arrives on time. “There. You’ll hardly miss it.”
3. Mr Moss, when there was a gap and he lost nothing: “I had it all along.”
4. Mrs Abbott has forgotten the first half. “I never forget an ending.”
5. Then she plays it again. “And it ends like that, too.”
6. Miss Fitch, in four: “It was a waltz. I was there.”
7. Miss Fitch, in three, where it is one: “As I have always said.”
8. Colin, at the final bar line: “And they all got home safely.”
9. *Try again* gets a different answer. “As I said the first time.”
10. Keep all five. “We all agree.”

And whoever goes home: “We’ll manage. We’ll say you said yes.”

## How it works

`ui/os/app/bad-translator.js` holds the five errors and the commands. One pure
pass writes the notes for the picture, the audition, Keep and a script. Each
player has dice of their own, from the seed and who they are, so that moving
them changes what they hear and not how they listen.

    mishear.line line="moss colin pell"        or usual, word, late, dance, short
    mishear.move who="fitch" to=0              to=-1 sends her home
    mishear.again seed=7
    mishear.how how="round"
    mishear.keep track=5 pattern=0 who="colin"           line= and seed= as well
    mishear.keepAll track=5 pattern=0

What is being tried is heard in the room and nowhere else. It is held by
`ui/os/app/audition.js`, which Ant farm uses too, and which can hold one thing
at a time. For the audition alone, each player is a further track with the
same instrument and a pan of their own, and the track itself is quiet. So a
mono lead can play a round, and the tune is heard in scenes where its track
rests. A song with no room for more tracks hears the line on the track itself,
in one place.

Hiding or closing the room, recording, changing songs, losing the pattern,
undo, redo and engine recovery all end the audition. Line, seed and playback
order are song settings. Only Keep writes the players’ notes.

## Left out

No accents, languages or nationalities: the joke is that everybody is sure. No
microphone, no real translation, no sixth player, no slider for how badly they
listen. No score, and nobody is told that they were wrong. Drums, recordings
and patterns with active mangles or sub-patterns stay with their own editors.
