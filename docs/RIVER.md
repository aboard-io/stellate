# How a tune comes back

RIVER is the song that opens first. It is written so that its tune waits: the chorus starts at bar 29 and the lead comes in at bar 37. This is about waiting, and about ways to bring a tune back.

[The song's script](../ui/spl/songs/river.spl) is in the Library at `#/source/songs/river`.

## Listen to the wait

Play from bar 29. The pad plays the same pattern while the music round it changes. What told you it was the chorus before the tune came in?

Then move the lead's first pattern to bar 29 and play it again. Which is better?

## Use the same shape for another band

[River form](../ui/spl/libraries/river-form.spl) is that shape as SPL: 96 bars, with who plays in each section. In the full machine, open DESIGN, GENRE, choose Synthpop, then CODE, RIVER FORM and HEAR IT.

1. At bar 37 the lead plays a call, and at bar 41 an answer. Bells join the answer. The drums and bass play on as before.
2. At bar 61 the drums and bass stop. The keys are the ones from bar 9.
3. At bar 73 a choir comes in, and the call and answer return twice.

In the script, find `for landing in [0, 1]` and change `LEAD: "ANSWER"` to `LEAD: "REST"` inside it. Now the bells answer by themselves. Sing a line against them.

A name, such as `CROWN`, stands for one pattern. Use the name again and the pattern comes back, and a change to its notes changes both. `REST` is silence. A player you leave out plays what the genre would. In a section, `roots: [1, 0, 4]` sets the chords: the first step of the scale, the genre's own choice, then the fourth.

A `players()` function adds musicians to the genre's four:

```spl
def players()
  return [{name: "HARP", role: "KEYS", sound: "HARP", theme: "1---5---3---5---"}]
end
```

## Three ways composers did it

**Give the tune's work to the other hand.** Mozart, Piano Sonata in C, K. 545, first movement. In bars 5 to 8 the right hand runs up and down. When the passage returns, the right hand runs again in bars 46 to 49, and then in bars 50 to 53 the left hand does it lower down. The wait is twice as long, and the busy hand gets a rest. Read [bars 1 to 9](<https://vmirror.imslp.org/files/imglnks/usimg/a/a9/IMSLP56442-PMLP01855-Mozart_Werke_Breitkopf_Serie_20_KV545.pdf#page=1>) and [the change of hands](<https://vmirror.imslp.org/files/imglnks/usimg/a/a9/IMSLP56442-PMLP01855-Mozart_Werke_Breitkopf_Serie_20_KV545.pdf#page=3>) in the 1878 edition.

**Make the landing heavier.** Beethoven, Piano Sonata in F minor, Op. 2 No. 1, first movement. The opening starts softly before the beat, with the left hand silent. At bar 101 the same tune lands on the beat, loud, over a low chord. It takes the same eight bars and feels heavier. Compare [the opening](<https://vmirror.imslp.org/files/imglnks/usimg/0/04/IMSLP51707-PMLP01446-Beethoven_Werke_Breitkopf_Serie_16_No_124_Op_2_No_1.pdf#page=5>) with [the return](<https://vmirror.imslp.org/files/imglnks/usimg/0/04/IMSLP51707-PMLP01446-Beethoven_Werke_Breitkopf_Serie_16_No_124_Op_2_No_1.pdf#page=7>) in the 1862 edition.

**Stop everyone but one.** Beethoven, Fifth Symphony, first movement. At bar 21 the violins hold a long note. When it returns at bar 268, an oboe plays alone inside the pause while the orchestra waits. Read it in the [orchestral score](https://s9.imslp.org/files/imglnks/usimg/3/3d/IMSLP979324-PMLP1586-Beethoven%2C_L._van_-_5._Symphonie_in_c-mopll%2C_Op._67.pdf).

The second way is what River form does at bar 73: the same patterns, with a choir under them. For the first, copy the phrase, paste it on a lower track in the next section and check the octave. The third the machine cannot do: its clock does not wait for a player.

The Studio has a page to work through, [Follow along: The return](../ui/docs/play-return.md), at `#/docs/play-return`.
