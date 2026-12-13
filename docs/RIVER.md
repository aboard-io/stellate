# The late entrance

Open RIVER in Arrange. Watch the pad and the lead. The pad keeps playing one pattern while the music around it changes. The chorus begins at bar 29. The lead waits until bar 37. What made you hear the chorus before the tune came in?

## Try it with another band

Save your piece first. In Design → Genre, open Synthpop. Choose Code → River Form → Hear It. River Form replaces the rules in the editor and Hear It makes a new piece.

1. Listen from bar 29. At bar 37 the lead plays a call, then an answer at 41. Bells join the answer. The rhythm section keeps playing the same patterns underneath.
2. At bar 61 the drums and bass drop out. Listen for the keys you heard at bar 9.
3. At bar 73 a choir enters. The call and answer return twice. Find `for landing in [0, 1]` in [the score](../ui/spl/libraries/river-form.spl). Change `LEAD: "ANSWER"` to `LEAD: "REST"` inside that repeat and press Hear It again. Hear the bells reply on their own at bars 77 and 85. Sing a line against them.

A name remembers the first sounding pattern for that player. Reusing the name links the pattern, so changes to its notes travel with it. Use Copy Notes in Arrange to change just one occurrence. Leave a player out of the map to let the genre choose what to play. Use REST to ask for silence.

## When a tune returns

In **Design → Genre**, open a genre and choose **Code → Returns**. On the small display, open **Genres → Song → When a tune returns**. You can read the study with your own piece open. Back takes you to the same draft. The study points to the printed scores below. It does not play the sonatas.

### Mozart gives the other hand a turn

Open the Allegro of the Piano Sonata in C, K. 545. Count the written bars once, skipping repeat signs. The scan calls this Sonata No. 15. The K. number identifies the piece across editions.

| Follow | First time | Return |
| --- | --- | --- |
| Where the tune starts | Bars 1–4 open on the C an octave above middle C over a broken chord. | Bars 42–45 start a fourth higher on F. The same rocking motion is underneath. |
| Who plays the fast notes | In bars 5–8 the right hand runs up and down. The left punctuates it with pairs of notes. | In bars 46–49 the right hand runs again. In bars 50–53 the left hand takes over in a lower register. The right hand supplies the pairs. |
| How long you wait | After four bars of runs, the rising broken chords begin at bar 9. | Eight bars of runs pass before the corresponding figure at bar 54. |

Cover the bottom staff at bar 50. What happened to the tune? Now uncover it. You can double the length of a passage while giving the busiest player a rest from the hard work.

Read the [opening](<https://vmirror.imslp.org/files/imglnks/usimg/a/a9/IMSLP56442-PMLP01855-Mozart_Werke_Breitkopf_Serie_20_KV545.pdf#page=1>), [return](<https://vmirror.imslp.org/files/imglnks/usimg/a/a9/IMSLP56442-PMLP01855-Mozart_Werke_Breitkopf_Serie_20_KV545.pdf#page=2>) and [exchange of hands](<https://vmirror.imslp.org/files/imglnks/usimg/a/a9/IMSLP56442-PMLP01855-Mozart_Werke_Breitkopf_Serie_20_KV545.pdf#page=3>) in Breitkopf & Härtel’s 1878 edition, plate W.A.M. 545, printed pages 174–176. The [edition catalogue](<https://imslp.org/wiki/Piano_Sonata_No.16_in_C_major,_K.545_(Mozart,_Wolfgang_Amadeus)>) lists this public-domain scan as 56442.

### Beethoven changes the landing

In the first movement of the Piano Sonata in F minor, Op. 2 No. 1, count the first full bar as 1. Start listening a beat early.

| Follow | Opening, bars 1–8 | Return, bars 101–108 |
| --- | --- | --- |
| The first attack | A soft pickup leads into a climb. The left hand rests through bar 1. | The right hand enters on the downbeat at the same height as the first downbeat of bar 1. A low left-hand chord lands with it, forte. |
| The end of the climb | Short answers draw closer together. There is a pause in bar 8. | The answers come back and the pause still falls in the eighth bar, 108. |

Tap only when the left hand enters. The second entrance feels heavier even though the phrase takes the same number of full bars. What would you lose if you doubled the tune all the way through?

Compare [printed page 1](<https://vmirror.imslp.org/files/imglnks/usimg/0/04/IMSLP51707-PMLP01446-Beethoven_Werke_Breitkopf_Serie_16_No_124_Op_2_No_1.pdf#page=5>) with [the last two lines of page 3](<https://vmirror.imslp.org/files/imglnks/usimg/0/04/IMSLP51707-PMLP01446-Beethoven_Werke_Breitkopf_Serie_16_No_124_Op_2_No_1.pdf#page=7>) in Breitkopf & Härtel’s collected edition, series 16, plate B.124. The [edition catalogue](<https://imslp.org/wiki/Piano_Sonata_No.1,_Op.2_No.1_(Beethoven,_Ludwig_van)>) dates this public-domain printing to 1862, scan 51707. The [movement analysis](https://www.beethoven.ru/en/node/1272) confirms the paired eight-bar spans.

### Find the difference in River Form

Follow **CALL** for four bars and **ANSWER** for four more. Compare bars 37–44 with 73–80. Both spans use the same lead patterns. The second brings in the choir on the call, then keeps it under the bells in the answer. Mute the choir for the second pass. Can you still tell which pass you are hearing from the drums alone?

The [SPL form](../ui/spl/libraries/river-form.spl) gives the band a section length and each player a part. The [pattern writer](../ui/stellate.js) keeps a separate list of names for each player. Returning to a name reuses the pattern even when the harmony changes. The [River test](../tests/ui/design.js) checks those links and entrances.

That gives you Beethoven’s option of changing the weight of a return within the same span. Mozart’s exchange needs another decision. Giving two players the same name for a part does not transfer the notes between them. To pass a line down, select the phrase in Notes and use Copy. In Arrange, choose New Notes for a lower player in the next four-bar scene. Open that pattern in Notes, paste and check the octave. Listen to the join with the first player muted. Does the new player sound like a continuation or an interruption?

## Who gets the pause?

In the first movement of Beethoven’s Fifth Symphony, listen through the first pause after the opening motto has begun to travel around the orchestra. At measure 21, listen to the violins hold the note. Now listen to the return at measure 268. The oboe gets a solo **inside the pause**. The orchestra waits. Try conducting an even beat through both passages. Where do you have to watch the soloist to know when to start again?

Compare the opening and the Adagio in the [orchestral score](https://s9.imslp.org/files/imglnks/usimg/3/3d/IMSLP979324-PMLP1586-Beethoven%2C_L._van_-_5._Symphonie_in_c-mopll%2C_Op._67.pdf). The [score catalogue](https://imslp.org/wiki/Symphony_No.5,_Op.67_(Beethoven,_Ludwig_van)) also lists the 1862 Breitkopf & Härtel edition, plate B.5. The [measure comparison](https://www.davidbardschwarz.com/pdf/ATII.test.pdf#page=3) identifies the corresponding pauses.

In River Form, compare bars 41–44 with 77–80. Follow just the bells. Look for the two lines containing `LEAD: "ANSWER"` in the [SPL](../ui/spl/libraries/river-form.spl). Both bring back the bells’ ECHO. The second adds the choir’s CROWN and changes the parts for keys and drums. Both replies last four bars.

**What the engine can express.** A named part keeps its identity while the other players change. The section length applies to everyone in whole bars. A pause held until one player finishes would need a cue within the bar and a way to resume the shared clock. Adding a longer section alone would leave the pulse running.

## The same voices, a different chord

Try Synthpop with seed 1. Compare the first beat of bars 73 and 81. On the first pass the choir joins the keys on B-flat major. On the second it sings D minor. Listen for F, the note the two chords share. Does the melody seem to settle sooner?

The two scenes share the choir pattern CROWN. Their chord progressions differ. Change `for landing in [0, 1]` to `for landing in [0, 0]` and choose Hear It again. Now the same players enter on the original chord both times.

In a section, `roots: [1, 0, 4]` puts the tonic in the first bar, keeps the genre’s second bar and puts the fourth degree in the third. Use 1 through 7 for the scale degree. The genre supplies the type of chord. Zero and omitted bars leave its choices intact. Parts with chord following move with the new chord. A part with Follow off keeps its pitches.

## Invite another player

The four switches in Compose control roles. The SPL function `players()` can add up to four named musicians to the starting group. The whole song has eight tracks. In River Form, BELLS shares the LEAD switch. CHOIR shares KEYS.

```spl
def players()
  return [{name: "HARP", role: "KEYS", sound: "HARP", theme: "1---5---3---5---"}]
end
```

Try this on its own in Code. The harp plays where the genre calls for keys. To give it specific entrances, include `HARP: "RIPPLE"` in one section’s `parts` and again when the ripple returns. Once a guest has a cue, it rests in sections without one. Choose a unique name of up to twelve letters, digits or underscores starting with a letter. A DRUMS player takes a kit. BASS, KEYS and LEAD use patches. Omit sound or theme to inherit the genre’s choice.

## Give the entrance a picture

In the original RIVER, open VID → Timeline → Music. Follow the start of the purple lead row down to a channel. Click there to change the picture. Drag the cue one bar earlier. Does the new picture predict the entrance or distract from it? Undo and compare.

## What the form controls

With seeds 3, 27 and 57, the ordinary Synthpop arrangements ran 76, 72 and 70 bars. Deep House and Acid House each ran 88, 88 and 104. With River Form, all nine ran 96 bars. The notes differed across seeds in each genre. The 20 sections appeared as 24 editable entries because four eight-bar verses split into four-bar patterns.

The [genre tests](../tests/ui/design.js) check the rests, entrances and returning pattern references. In Chromium, saving Synthpop seed 1 and reopening after reload preserved the 20-part form, 24 entries, 23 scenes, six progressions, chord following and the notes on all six tracks. The original has eight instruments. The example borrows its shape, keeps the genre’s core band and adds a bell and a choir.
