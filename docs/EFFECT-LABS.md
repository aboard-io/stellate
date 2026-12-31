# Choose an effect by ear

Play a bass line through a small speaker. If the low notes disappear, open Fuzzlab and try **Keep the bottom**. Leave the low band clean and raise Drive on the upper band until you can follow the tune. Match the levels before you compare the two versions.

For another music program, see [the ten Lab plug-ins](LAB-PLUGINS.md).

## Choose a lab

| What do you want to hear? | Where to start |
| --- | --- |
| More harmonics on a quiet note | [Fuzzlab](../ui/docs/fuzzlab.md) |
| A sweep that follows the player | [Filterlab](../ui/docs/filterlab.md) |
| A bass line that makes room for the kick | [Limitlab](../ui/docs/limitlab.md) |
| A narrow cut that responds to a vowel | [Freqlab](../ui/docs/freqlab.md) |
| A rhythmic answer to a phrase | [Delaylab](../ui/docs/delaylab.md) |
| A longer tail without moving the first reflection | [Verblab](../ui/docs/verblab.md) |
| A second voice that moves in and out of tune | [Modlab](../ui/docs/modlab.md) |
| A harmony above a held note | [Pitchlab](../ui/docs/pitchlab.md) |
| A repeated slice of the last beat | [Beatlab](../ui/docs/beatlab.md) |
| A performance that changes with each overdub | [Looplab](../ui/docs/looplab.md), **Call and reply** |

## Hear what each layer contributes

Open the preset name at the top of a Lab. Start in **Basics** to hear the processor alone. In **Layers**, turn off the last part and listen to what reaches it. In **Motion**, follow the same phrase for several bars. In **Touch**, change the strength of the attack. **Interplay** combines sources so one movement can change the depth of another.

Try **Glass and dust** in Delaylab. The first echo stays clear while two grain taps move across the stereo field. A low reversed tap answers them. [Isolate the taps and change their timing](../ui/docs/delaylab.md). For a different kind of grain texture, use **Air in pieces** in Beatlab.

## Compare two overdubs in Looplab

Add Looplab to a track and choose **Overdubs → Call and reply**. Set decks A and D to the same length. Record a short phrase on A, then repeat it on D. Leave enough space at the end of each phrase for a reply.

Select **Overdub** on A, play the reply and press **Finish**. Do the same on D. Listen to the start of each loop. A keeps 15% of the previous pass, so the reply takes over. D keeps 95%, so the two phrases sound together.

Now choose **Motion → Three against four**. The recordings stay in place. A dips every three steps and D every four. Count twelve steps to hear the dips meet again.

## Route a strip

Open the [effects grid](../ui/docs/effects-rack.md) on a track, pad, bus or the Main strip. The grid keeps **slot numbers** for existing automation. **Cell numbers** mark positions, counted from zero across five columns. On a phone the same numbers run down the columns. A series continues back across the next row so its ends touch.

On an empty track, send the filtered note and an echo of the removed sound to the same room.

```spl
grid.put track=0 cell=0 type="FILTERLAB"
grid.put track=0 cell=1 type="VERBLAB"
grid.put track=0 cell=6 type="DELAYLAB"
grid.join track=0 from=6 to=1 kind="all"
grid.join track=0 from=0 to=6 kind="removed"
```

Use `from=-1` for the input tab and `from=-1 to=-1` for Direct. The input can take a split or `kind="nothing"`. Direct starts off. Choose `kind="none"` to remove a join. A grid file contains a single `grid.load` command. Change its track number before running it, or use `bus=-1` for the Main strip.

```spl
grid.join track=0 from=-1 to=0 kind="highs" split=55 level=75
grid.join track=0 from=-1 to=-1 kind="all" level=40
```

For a repeating motion, give a join up to sixteen sixteenth notes in `levels` or `splits`. Empty lists clear the sequence. Values run from 0 to 100. A frequency split runs from 20 to 20,000 Hz on a logarithmic scale. A level threshold runs from −60 to 0 dB. The sine wave runs from 0 to 20 Hz. Each depth adds up to 100 points in either direction. Reverse the join by swapping its ends. Moving a Lab keeps its lanes and all joins that still touch.

```spl
grid.join track=0 from=0 to=6 kind="highs" levels=[80,40,60,40] split=60 rate=0.5 splitDepth=15
insert.send track=0 slot=2 send=2 pattern=17 length=8
```

Send modes 0 through 3 mean Always, Loud notes, On a trigger and Hold. In `pattern`, bit zero opens the first step. Set `hears=1` to use the source chosen with `insert.key`. For a sequence of modes, give `sendSteps` up to sixteen values. An empty list returns control to the face.

## Follow the signal

```include
source:lab-signal
```

## Build a control

Read `EFFECT_LABS` in [EffectKit](../kits/effect-kit/SKILL.md) for the ordered controls. Choose a lab by ID. The optional [layout examples](../kits/effect-kit/faces.json) cover a subset of the labs. Use the ordered controls when a lab has no example.

For the editor, follow the [SPL frame](../ui/spl/libraries/labs/frame.spl) through [the layout compiler](../tools/spl_labs.mjs) to the [panel](../ui/kit/fx-labs.js). Verify the control indices with `node tests/labs-layout.test.mjs`. To check that an edit survives reopening a song, run `node tests/labs-song.test.mjs`.
