# Round 3: the odd faces

The five drum machines, the four complex voices, the Sextant and the four sequencers. Each finding of
docs/round-3/synths-a.md and synths-b.md was looked at in the code and in a picture before anything was changed.
Pictures: `odd-NAME-desk.jpg`, `odd-NAME-phone.jpg` beside this file.

## Mended

**All five drum machines.** The blue handles stand on what they change and go exactly where the hand goes. The rest of
the picture is a tap, or on a phone scrolls the page. A picture gives its `hands(c)`, and ui/kit/drum-bench.js draws
them and finds them. Steps and TUNE go through `S88Hold`: Escape or a second finger takes all of it back. A step
is lit as the finger passes it. On a phone a finger that goes up or down over the steps scrolls. With a real finger a draw across the steps stopped after the first one, because the lane was drawn again under the hand; now it waits. An accent that waits for
a hit stays with its pattern. Letters are 14 px.

| | |
| --- | --- |
| Mayfly | The top fly stays in the picture at every setting. A ring moves up as its drum is tuned up, with its name. The clap has no TUNE, and its handle says so |
| Sideboard | The puck lies under a rhythm's name, never on it, and in a dish at the corner when the beat is none of the twenty. Lines go only to rhythms that are heard. A press on a piece of wood plays that one |
| Jacquard | On a phone the eight steps follow what plays, and shortening a pattern never leaves an empty half. The drums are keys over the card. The tabs of 64 steps are 44 px |
| Looking Glass | The reflections go on to the end of the scale. Only the mirror is dragged; a press elsewhere sounds the drum |
| Cascade | The two handles are the chosen fall's own, on its lip and on its pool. No other fall is dragged |

**The four complex voices.** A handle's travel is its value's range. Where a value cannot follow (Roundelay's voices and
hub, Bellwether's two hands) the handle stays under the hand on a thread, and goes home when it is let go. JUST, OVER and
ODD ONLY are keys. In THICK a voice of Roundelay's has no step to pull. On a phone Brigade's breath and
Bellwether's WOOD and BELL are whole. Brigade's second line goes further out with each turn. Spindrift's RING moves its
handle.

**Sextant.** KEYS, how loud the high keys are, is on the face, and stays where it is put. At a desk there is one
envelope at a time, as on a phone, so its handles do not crowd. A disc stays whole in the picture. The sliders' caps are blue.

**Sequencers.** Purl: on a cable the handles are up on the two arms, and the crossing is seen. Proof: each handle of the
axiom is off its bar on a stem, 44 px from the next, and every bar is seen. All four: the room's own key says Loop, since
Play is the page's.

**The bar over a rack** no longer says the name that stands over it: Patch, Track 10. On a phone it is one row. This
is in ui/rack-studio.js, and so holds for every rack.

## Not so

- Purl's cable handles nearer than 44 px on a phone: they were 45 apart. That they hid the crossing was so.
- Sextant's words gone on a phone: the tabs under the graph say them.
- Frogs needs a hint for the heron: it stands on the bank with a blue handle.
- FLIP on Jacquard leaves step one where it is: on purpose. The downbeat stays, and the key's tip says so.

## Left

- Tide: a longer pull sends no stronger wave. The machine has one kind of wave (`surge` has no size), so this is not the face's to mend.
- Purl on a phone still has a handle on every stitch.
- Looking Glass has 17 drums, and one stands alone in the last row. Its lit keys are aqua, a colour of the case.
- On a phone the page's keyboard stands over the foot of a long face. It is the page's.
- The `classics` browser test asked for `.r-face h2`, which no page has, and stopped there before this work too. The line is out, and what comes after it passes.
