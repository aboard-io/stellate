# The post office

A delay you play. Every note that comes in is a letter: it is weighed, put in a pigeonhole, and delivered later. It is the
insert `POST OFFICE` on a track, and a room, `lab:post-office`.

**Miss Frith** keeps the counter. She wants everything done correctly, however long that takes. **Len** does the deliveries.
He wants to go home with an empty bag, so he will not bring anything back. The longer she keeps a letter the more of it is
eaten by **the snail**, who wants paper. There is, officially, no snail.

Nobody here thinks anything has gone wrong.

## The picture

One wall of pigeonholes, eight across and four high, with a door at each end. The wall is one round of the post: Len walks
along it in time with the song, empties each hole as he comes to it, goes out of the right-hand door and in at the left. So
where a letter is on the wall is when it will be heard. Across the front is the counter: Miss Frith, brass scales, a bell, a
rubber stamp. One screen, on a phone too, controls at the top. It is cut paper, like the posters that asked people to post
early: flat shapes, no outlines, manila and pillar-box red. Nothing on it is there only to be looked at.

It opens alive: Len is walking, the snail is on the wall, and a card by the bell says to ring it. What is mailed is sound, and
the bell shows it: it goes into the only red envelope there is, with a bell on it, flies to its hole, and is out again and
ringing at the moment Len takes it. Every other envelope has its sound drawn where an address would be.

Over the holes is when they are heard, as a player counts it: `1 & 2 & 3 & 4 &` at 1 BAR. The one Len is at is lit.

Through the low window under the wall is the street. **The 88** is his bus. It nears as the quiet goes on, is at the stop
when a bar has passed, and goes back the way it came if anybody plays a note. When the shutter is down he is on it. A notice
on the front of the counter counts the bars without a snail. It says 0, but for one bar.

The controls are the bell, a mistake, AGAIN and MISTAKES. The rest is behind one button, Settings; on a desk the track and
the round are out as well.

## The ordinary rules

| | Measured | Heard |
|---|---|---|
| Weight | how loud a note is beside the last few | light ones come back in two holes' time, heavier in three, four, or six |
| Address | its pitch beside the last few | low notes on the left, high on the right: four rows, four places |
| Postmark time | its start, to the nearest sixteenth | it is delivered on the grid, even if it was posted late |
| Posted again | AGAIN | it is quieter, so it weighs less, so it comes back sooner each time |
| Stamped | the second time out and after | a thud in front of the note, and a little grit |
| Handled | every time it goes out | duller |

## What they do

Each begins on a sixteenth, has one cause, and is heard. MISTAKES is how many of the causes they act on: at 0, none. Each has a
switch of its own as well. The bell is never lost or returned: somebody rang it to hear it come back.

| Id | Cause | They | Heard |
|---|---|---|---|
| `SAW` | a note longer than a beat | the letter is too long for the hole. Miss Frith saws it into four | the long note comes back as four short pieces, on eighths |
| `RETURN` | the hole it should go in is taken | she stamps it and turns it round | backwards, ending exactly on the letter that was in the way |
| `NEXTDOOR` | three letters due at once, and Len has two hands. Once in three bars at the most: neighbours talk | he leaves one next door | through the wall, on the wrong side; or on another track's instrument |
| `SNAIL` | letters that wait | it goes to the one with longest to wait, a hole a beat, and eats | the top goes from that letter while it is there |
| `CLOSING` | nothing posted for a bar, and letters left | last collection. Len clears the wall and goes home | everything waiting, in order, on sixteenths |
| `LOST` | one good heavy letter, early on | it falls behind the wall. Nobody says so | one gap; then, 64 bars later, on the bar, that note |

**Over minutes.** The snail grows with every letter it starts, and the stamps it could not digest stay on its shell. At 48
Miss Frith, who has seen no snail, weighs it, stamps it and posts it. What is delivered is all the treble it ate, four bright
scraps on eighths, and a small snail comes in at the door. The lost letter is found after 64 bars, and goes out with an
apology for the delay.

**At rest** the shutter is down, Len has gone, and the snail has its head in. Silence in, silence out. The next note opens up.

Words are printed cards on the counter, one at a time, two lines at most, rarely. The office's voice: it admits nothing.

## The wrong instrument

NEXT DOOR says whose instrument Len leaves the letter with. It is OFF until a person chooses a track. Then the letter he
leaves is not played here: its note (from the track, not guessed from the sound) is pressed on that track, as a key would be,
at its due sample, and let go. It goes through that track's own level, mute and effects. It is never written into the song. A
note that arrived by post is never left next door again, so two post offices cannot send one letter to and fro. The mark goes
with the note, however slowly it speaks. The key down and the key up go out together or not at all, and the key up lets go of
the letter's own voice, never of the same key held by a hand. A track cannot be its own neighbour. With no note to give (a recording, the bell), it goes through the wall.

## The knobs

| | | |
|---|---|---|
| ROUND | 1/2 BAR, 1 BAR, 2 BARS, 4 BARS | how long Len takes along the wall: a hole is an eighth of it. Shorter by halves where the song is too slow for it to fit the tape: 4 BARS from 40 bpm, 1 BAR from 10 |
| SORTING | 0 to 100 | 0: every letter waits two holes, so AGAIN is a plain echo. 100: by weight |
| AGAIN | 0 to 100 | how much of a letter is posted again |
| STAMP | 0 to 100 | how hard she stamps |
| WEAR | 0 to 100 | what handling and teeth take off |
| MISTAKES | 0 to 100 | how often they do as above. 0: an office run properly |

and NEXT DOOR, a track or OFF; a switch for each of the six (SAW, RETURN, NEIGHBOUR, SNAIL, LAST ROUND, LOST); and the insert's
own MIX. Five presets start it off, two of them with nothing going wrong: plain eighths and plain quarters.

## By hand

Ring the bell and it is posted. Press a hole to put the last note in it. Drag a letter to another hole. Drag the snail. Press
Len for the last collection. None of this edits the song. Knobs do, one undo step each.

    post.use { t? }                    the insert on this track, or the one the song has
    post.bell · post.put { row, col } · post.move { row, col, toRow, toCol } · post.snail { row, col }
    post.do { id }                     one of the six, now
    post.nextDoor { track? }           whose instrument; none: OFF

## Who decides: the engine

`src/stellate88/PostOffice.cpp`, from the sound and the song's place in the bar: no clock and no dice, so a take is the same
live, in blocks of any size, and exported. 40 letters and 24 deliveries at once at most, in 26 seconds of 16-bit tape, made
off the audio thread. Each attack is given the note struck at its own sample (`StruckNotes`, FxPack.h). A bad number coming in
is taken for silence. A letter goes round ten times at most. The page (`ui/post-office.js`, its picture
`ui/post-office-art.js`) draws `status.post[t]`:

    { now, hole, letters: [[id, due, row, weight, times, eaten, flags]], snail: [row, col, size, out], ate,
      frith: [do, since, for], len: [do, since, for], shut, weighed: [id, at, weight], rung, lost, bar, quiet }

`now` and every time are sixteenths; `hole` is how many a hole is; flags: 1 turned round, 2 sawn, 4 for next door, 8 the bell. `quiet`
is how many sixteenths nothing has come in for: the bus is there at 16.
