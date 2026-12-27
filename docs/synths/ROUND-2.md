# The twenty new instruments: round 2

What a first reviewer read in the code and saw in the pictures, what a listener heard blind, and what was measured here. Twenty instruments and four
sequencers; none passed yet. Each point is a claim until you have found it in the code: check first, mend, and say at the end which were wrong.

## What was heard

One phrase from each, blind, out of 10: Taproot 9, Chandelier 9, Brigade 9, Cascade 9, Snapper 8, Promenade 8, Bellwether 8, Looking Glass 8, Tandem 7, Vespers 7,
Cricket 6, Sextant 6, Roundelay 6, Sideboard 6, Mayfly 5, Turnstile 4, Spindrift 4, Jacquard 4.

Basement 2 and Triphammer 4 were the phrase's fault, not the circuit's: it began at 41 Hz with the octave under it. At a bass's height Basement is 8 and
Triphammer 7. Do not change Basement's circuit. (What may be worth it: the sub less loud than the saw as it comes, so that a low line keeps its pitch.)

The one change the listener asked of each: Snapper, its brightest peak tamed. Cricket, a filter that closes a little on a held note. Tandem, less top as the
keys go up. Taproot, a little more body to the shortest notes. Triphammer, a longer decay. Chandelier, a longer release. Promenade, less wavering. Vespers, a
softer top. Sextant, a quiet overtone that moves. Bellwether, softer attacks high up. Roundelay, less in the low middle. Brigade, less bright attacks high up.
Spindrift, a smoother top. Mayfly, a smoother metal. Sideboard, the splash down. Jacquard, a kick with a real low end. Looking Glass, its ticks not all alike.
Cascade, the toms' fall under a control.

## A. The sound (src/stellate88, ui/spl/racks, ui/spl/presets/kits)

1. **Turnstile**: `share()` hands a lifted key's oscillator over at once. The four keys of a chord do not rise in the same block, so all four oscillators end on
   the last key and the chord rings on as one lone note. When keys only go up, wait some 25 ms before sharing out again; if all are up by then the chord is let go
   as it was. A new key acts at once. A key struck again inside the wait is a new key.
2. **Bellwether** (`UnitBellwether:75-86`, `Coast.h:51-54`): with both envelopes at nothing about a quarter of the signal still passes, and `done()` cuts it off.
3. **Looking Glass** (`DrumsMore:180-233`): the clock goes on in a `while` without a bound, 10 or 11 turns a sample at the extremes, each up to 14 sines. Work the
   memories out before playing, bound the clock. It is so slow that its late report of the playing pattern undoes the hand's own choice: `ONLY=glass node
   tests/browser/drum-bench.mjs` fails about every second time at `pat-` after `new`. Mend the cost, and also the road: a report older than the hand's choice
   must not win.
4. **Clicks when a voice is taken or a setting jumps**: Chandelier:37,108-111,142, Promenade:52-68, Cricket:35-36 (wave), Basement:37 (which envelope), Turnstile:76
   (volume). Tails of 3-5 ms, settings over 5-10 ms. `tests/clicks.test.mjs` and `tools/click_sweep.mjs` show how it is measured here.
5. **Folding back**: Tandem's ring (:38), Triphammer's FM source (:37), Cascade's bent triangle (`DrumsMore:264,275`), Sideboard's bell under a bend; and
   `OscLanes.h:66` may overflow: `8.0 * inc[k]`.
6. **What reset leaves behind**: Taproot's dividers, Turnstile's four keys, Basement's noise, Snapper's hold, Triphammer's waiting stroke. A test for all twenty: a unit
   that has played and is reset gives the same samples as a new one.
7. **Vespers:62-99**: the lowest two octaves share one divider setting; the 4' part stops suddenly at its limit.
8. **Triphammer:21-56**: both oscillators jump to nothing at each blow, also over a tail that rings. Let them run. Try force to the power 1.3, a decay of .5 s, less dive.
9. **Spindrift:28-117**: bright steady noise drives both combs. As it comes: breath about .25, colour .40, top .35, and a little of the pulse. After a value that
   is no number its whole chain must be cleared.
10. **The drum machines**: Jacquard's kick 56 Hz, 230 ms, half the bend, snare 4 dB down. Mayfly's bands Q 2 and 1.8, half the drive. Sideboard's cymbal 5 dB down, the
    highest band halved, 280 ms.
11. **Time in seconds, not in blocks or samples**: Triphammer:35, Spindrift:69-72, Brigade:108,124, `MonoUnit.h:33`. The same sound at 44.1, 48 and 96 kHz.
12. **The first note's cost**: the folder's table of 33,024 values is made on the first block (`Coast.h:37-39`); Brigade builds 1,024 stages again when a setting moves (:45-98).
13. **Brigade's pitch when bowed**: about 5 cents flat at .75, 7 at full, none at 0. Correct by bow, tone and key; never sharpen the whole.
14. What Chandelier costs in the wasm engine with six keys down and the bend at audio rate: measure it (it was only measured natively).

## B and C. The faces

The rules, in the owner's words: phone first; wrap, never sideways; few words; whatever moves in the drawing is blue and can be dragged, nothing else is that blue;
nothing leaves its border; every label can be read; like with like.

1. **On a phone ten panels are a window onto a desk.** Snapper loses a jaw, Taproot a tree, Vespers seven shutters of ten, Triphammer its bars, Sextant two discs
   of six and its graphs. A phone gets its own layout: the whole drawing first, as wide as the phone and really playable there, then the controls in their labelled groups,
   wrapped, one under the other. Only up and down. The drum machines' bench (`ui/kit/drum-bench.js`) already does it so; make one shared way for all, not ten.
2. **Size of print and of targets**, measured in CSS pixels as shown, not in the drawing's units: 12 at the least, 14 for a control's name; 44 under a finger, 36 at a desk.
   Now too small: Basement's steps and legends, the program buttons' numbers, the drum machines' short names, Jacquard's holes (21 x 17), Chandelier's grips (36).
3. **Out of the border**: Snapper's jaws at their ends (-25 and 837 of 812), Basement's lower cellar (432 of 420), Taproot's deepest root, Sideboard's puck.
4. **Colour**: in the drawings the grips are red, cream, gold and orange. What can be dragged in a drawing is the one blue of the design system; scenery that is
   blue is another colour. The knobs of the panel stay knobs in the panel's own colours.
5. **Said twice or more**: the name up to four times; on the drum machines a tempo and transport that the page already has, "no beat yet", and two pictures of one
   pattern (Jacquard's card and the grid). One name, one pattern to edit.
6. **Sentences on the faces**: Bellwether, Roundelay, Brigade, Spindrift, Sextant, Frogs, Tide, Purl, Proof. Take them off; what a drawing cannot say by itself goes in
   the hint of the control, or the drawing is changed until it does.
7. **A drawing must be the way to play the thing.** Turnstile's shows who has which key and lets nobody touch it: let a hand drag an oscillator onto a key. Vespers'
   shutters move and nothing is heard while the mix is down: the first drag opens it. Looking Glass writes 28 kHz where the mirror is at 14. Roundelay's lower
   handles stand closer than 44 px. The water in Frogs and Tide can be dragged and does not look it. Proof's steps are 16 px wide on a phone: choosing one opens it large.
8. **Cascade** looks too much like a machine that everybody knows: sixteen buttons in groups of red, yellow, blue and white on black. Its own colours and grouping. Look at
   Mayfly (silver and orange) and Chandelier (rows of lit buttons) with the same eye.
9. **The best ideas**, which set the measure for the others: Tide (move a rock and see which waves reach it, with the notes under it), Taproot (pull a root down and the
   pitch divides), Snapper's jaws, Sextant's discs.

## Who does what

- **A** `claude/synths-joined`: the sound. src/, ui/spl/racks, ui/spl/presets, and the engine's tests.
- **B** `claude/faces-keys`: Snapper, Basement, Cricket, Tandem, Taproot, Triphammer, Chandelier, Promenade, Turnstile, Vespers, and the shared phone layout
  (`ui/kit/scene.js`, `classic-hands.js`, and what it needs in the panels' own shared code). First commit: the shared layout with Taproot on it, pushed at once, for C to build on.
- **C** `claude/faces-odd`: the five drum machines (`drum-bench.js`), Bellwether, Roundelay, Brigade, Spindrift, Sextant, and the four sequencers (`unruly*.js`).

Pictures of every face at 1440 x 900 and 390 x 844 before and after, looked at by the maker, go with each branch in docs/synths/ (under 200 KB each). When done, the last
commit begins "ready for review". Two other models review it again, and the sounds are heard again, before the owner sees it.

## The shared layout (`ui/kit/classic-lay.js`)

One layout for a desk and a phone. A face says what belongs together and what its picture is; where the knobs stand follows from
that. Taproot (`ui/kit/classics/taproot.js`) is the shortest example. To use it:

- `S88ClassicLay.define(id, {...})` in place of `S88Classics.define`. The head of the file lists every field.
- `groups`: `ladder: ['LADDER', [['cutoff', 'CUTOFF', { r: 24 }], ...]]`. A control is `[input, name, { as, ... }]`; `as` is a knob if left out,
  or `key` (on or off, its name in it), `keys` (several of those under one name), `pick` (one of several keys), `fader`, `slider`, `wheel`, `paddle` (a `key` on a phone).
  `names: [...]` makes a selector that shows the word it stands at. A `'|'` among the controls begins a new line.
- `desk`: `{ w, h, draw, areas }`. An area is `[x, y, w, h, ['ladder', 'loud filter']]`: rows of groups; what is over is shared out. To be
  shown at its own size on a 1440 x 900 screen a panel is at most 1180 x 724 with keys of its own, and 1180 x 636 without.
- `phone`: `{ h, order }`. The picture is 380 wide and `h` high (546 is what fits above the keys), then the programs, then the groups,
  wrapped. The page's own keys stay at the foot of the screen.
- The picture is either `scene(G)`, that gives an `S88Scene.make({ box: G.box, least: G.Z.finger / 2, ... })`, or whatever `body(P, face, G)`,
  `over` and `tick(box, track, face, hand, G)` draw (a canvas will do) in `G.box`. `G.phone` says which of the two it is for.
- What is dragged is drawn with `S88Scene.bead(way)` or `tab(w, h, way)`, in the one blue; what is pressed with `S88Scene.key(w, h)`, cream.
- `S88Scene.audition(hand)` and `S88Scene.sayer(box)` give a picture of your own the note that is heard while something is pulled in
  silence, and the value over the finger. A picture made with `S88Scene.make` has both already.
- If `w` and `h` at the desk change, change them in `ui/os/core/rack-whole.js` too: a case takes the face's size from there.
- A picture that uses `S88ClassicHands` (`of(box, track, face, hand)`) has the note and the value too. Its grips take `also()`, what the first
  pull sets beside; `place` and `back`, an axis that is not even; and `free`, a hand that sets more than one input (Turnstile's oscillators).
- A step line under a panel (`ui/kit/classic-line.js`) has two forms: `desk`, three keys a step, and `phone`, eight steps in a row and one key
  each, which TIME, ACCENT or SLIDE says the meaning of.
- `node tests/browser/faces-fit.mjs <rack>` measures a face at both sizes.

## B, the faces of the ten: what was done

B1 to B8 are done for the ten. Pictures: `<name>-desk.jpg` and `<name>-phone.jpg` here, the phone's from the top of the panel to its foot.

Measured by `tests/browser/faces-fit.mjs` at 1440 x 900 and 390 x 844, all ten: nothing outside the panel, the drawing or the screen; print from
12 px, no word on another; targets from 44 px on the phone and 36 px at the desk; no blue but on what is dragged. One exception is allowed: the piano
keys at the desk, 22 px and less across, as wide as fits. `classics-hands.mjs` and `monos.mjs` pull the drawings at both sizes.

New to play: an oscillator of Turnstile is carried to another key (its octave and pitch, one Undo; what it is out of tune by stays). Vespers' first pull
of a cord, or a vowel, puts SHUTTERS at 8 in the same Undo. Something pulled in silence is heard, and its value stands over the finger.

**Claims that were wrong, or half so**

- B2, Chandelier's grips were 36: their round was already 46 across; what was drawn of them was 11 to 14. Now 20 and more.
- B7, Vespers: true of the programs that come with SHUTTERS down, the first among them; not of all.
- B8, Chandelier: no look of a known machine was found in the drawing, but the rows of small lit switches had it. They are now keys with a word or a wave
  on them, under what they belong to, in the panel's cream and tallow yellow.

- From the second reader (ROUND-2-SECOND.md, part 4 and 5): right about the phone, the borders, the colours and the small targets, all mended. Chandelier and
  Turnstile did use one maker's words: EMPHASIS and CONTOUR are now PEAK and ENVELOPE, and the two key switches one group. Volume and the outside input
  of Basement stand with the other controls again. Not so any more: that Turnstile's and Vespers' drawings do nothing.

- The same test sets everything as low and as high as it goes and looks at the drawings again. It found two that the pictures had not: Chandelier's last candle
  and Promenade's stride left the desk's drawing at their ends. Both mended. Snapper's sources (RING, EXT) no longer stand among the filter's settings.

**Doubts**

- The second reader finds Tandem's bicycle a joke that teaches little. It stays: both saddles, the chain and the sign are pulled and heard. The owner should say.

- Carrying one oscillator of Turnstile when all four have a key of their own shifts it from the key it has: it does not hand it that key. The engine
  deals the keys out itself.
- Turnstile's range is what octave and pitch reach; past the ends of the drawn keys it stops.
- Chandelier on a phone is long: about three and a half screens under the drawing. It has 66 controls.
- Nobody has held these on a real phone: a browser of a phone's size was used, and the sound was not listened to.

**Tests that fail, before this work as after it** (run on both): `drum-bench.mjs` at `pat-` after `new`, and not only for Looking Glass: Sideboard now and
then, Jacquard each time (A3). `classics.mjs` for `boom` and `club`, which wait for a heading `.r-face h2` that does not come.

**Older panels that do not fit** (`OLDER=1 node tests/browser/faces-fit.mjs`; not mended here):

| panel | on a phone it is wide | smallest print | what else |
|---|---|---|---|
| Field case | 1262 | 5.2 | targets from 22 |
| Walnut | 1290 | 4.8 | small targets |
| Quintet | 1290 | 6.4 | targets from 19 |
| Orrery | 1290 | 4.4 | targets from 12 |
| Silverfish | 900 | 6.9 | targets from 24 |
| Wave cube | 990 | 6.9 | targets from 24 |
| Drone lab | 1320 | 9.7 | small targets |
| Fourth hand | 760 | 7.9 | targets from 26, a line of text outside |
| Stellate 85 | 1000 | 8.7 | |
| Sextant (C) | 1230 | 12 | targets from 30 at the desk |
| Bellwether, Roundelay, Brigade, Spindrift (C) | fits | 9 | a blue that is not dragged |
