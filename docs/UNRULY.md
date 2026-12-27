# Frogs, Tide, Purl, Proof

Four sequencers in Studios, under Labs. Each is one picture, and the picture is the machine: what is drawn is worked out by the same sum as the
notes. A track plays it in place of its own patterns while it runs. Nothing is written until Keep.

| | What goes on | What a hand does | What it is good for |
|---|---|---|---|
| **Frogs** | Each frog calls at its own pace, hears its neighbours and moves its call into a gap | Drag a frog: near ones take turns. Pull the ring with four arrows on to the field (the heron), or tap the field: those near it fall quiet | Interlocking parts, hocket, drums that leave room for one another |
| **Tide** | Waves run up a beach and sound each rock they pass, going up and coming back. The tide decides which rocks are reached; a second moon keeps it from repeating | Drag a rock along the beach (its place in the run), or up and down it: halfway is struck most, a low rock drowns at high water, a high one waits for a big wave. Pull the water's edge up, or tap the sea: a big wave | Arpeggios that swell and thin by themselves over many bars |
| **Purl** | A tune is cast on, a note to a stitch, and each row works the row under it. A cable crosses two notes and comes home when the cable does | Tap a stitch twice for the next kind. Drag it down: dropped, a rest that runs until it is picked up | Variation that is strict, and comes round |
| **Proof** | Line 1 is an axiom. Every other line follows from lines above it by a rule: backwards, upside down, its halves exchanged, two together. The last line is the first, shown | Tap a line and it opens. The axiom: drag its notes. Another: strike it out, say why, or rest it on another. All that rests on it changes, and nothing else | A theme and its development, eight or sixteen bars of it |

Each is light on a display (docs/DISPLAYS.md): what has been is dim, what sounds is brightest, and what comes next is seen before it is heard. Under each but Proof's are its notes, on a strip of phosphor; those of what is chosen are lit, and what sounds is orange. What can be
dragged is blue. In Proof the lines are the notes.

All four:

- **Another** is another seed. The same seed and settings give the same notes, bar 1 or bar 900.
- Notes are in the song's scale, or the track's own. On a kit they are pads. On a mono track, one at a time.
- **Goes on** plays the next bars after these. Off, these bars repeat. Loop in the room loops the open scene, because a song starts every pattern again at each section.
- **Keep** writes a pattern of what is heard now: one step of Undo. **Also moves** draws a lane with it: the noise of the pond, the height of the water, the rows of the cloth, how far a line is from its axiom.
- Every act is a command (`frogs.heron`, `tide.surge`, `purl.stitch`, `proof.strike`, and `use next roll keep set` for each), so a script plays them too.

A jack is reached through the track: a rack on the track gets the notes as its pitch and gate, and Also moves gives a knob of it the lane.

## Files

`ui/os/core/seq-kit.js` is what they share: a hash in place of a random number, the scale, the bar, the notes made fit to keep.
`ui/os/core/lab-*.js` are the machines: a state in the song, and `run(state, track, first step, steps)`, a sum with nothing kept between calls.
`ui/os/app/unruly.js` has the commands and what is heard: a ring of two halves, so that the next bars are always there before they are wanted.
`ui/unruly.js` is the room, `ui/unruly-art.js` the light and the handles on it.

A new one needs a lab with `S88SeqKit.define`, an entry in `IDS`, a picture, and its words in `unruly.ftl`.

Tests: `node tools/test.mjs "/^(unruly|frogs|tide|purl|proof):/"` and `node tests/browser/run.mjs unruly`.

Not known: nobody has listened yet. That they are in the scale, in time, the same again and never one bar over and over is measured. That they are good is not.
