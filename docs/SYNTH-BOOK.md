# The Synth Book: a guide for its writers

The Synth Book is the reference library of everything in the app that sounds or changes sound. It stands in Learn, under "How sounds work":
sections by kind of sound and kind of effect, and one page for each idea. A page has a sketch, a sound to put in or keys to play, three to six
sliders, and what comes out.

## A page, in ten lines

1. `node tools/synthbook.mjs pages` prints what has no page yet, by section. Take one: `effect:HALL`.
2. Open its section, `ui/spl/sounds/rooms.spl`, and copy a page near it. The key is its address: `rooms/hall`.
3. `title`: what it is, 40 letters at most. No maker's name, here or in the key.
4. `say`: two or three sentences. What it is, and what to listen for.
5. `sound`: what plays. `patches:`, `racks:`, `thing:gong` (of the Table), `page:` (a drawing), `op:GUITAR.KOTO` (a model by itself), or for an effect
   `effect:HALL`, `filter:ACID 24`, `circuit:one-cell`.
6. `dials`: three to six settings that matter most, `{size: "Size"}`. An empty name is the source's own. Give a wrong one and step 9 lists them all.
7. `input` for an effect: `voice`, `drums`, `chord`, `noise` or `track`. `riff` for a sound that has no record: `"C3- E3 G3"`.
8. `draw`: only where the thing has no shape of its own: `[["room", "size", "damping"]]`. `of`: other things it speaks for.
9. `node tools/content.mjs`, `node tools/synthbook.mjs pages`, then `node tests/synthbook-pages.test.mjs rooms/hall`, which plays it.
10. Look at it, at 390 and at 1440 pixels, sketched and plain: `#lab:synthbook/in@rooms/hall`.

What a page says a slider does is measured: `tests/synthbook-facts.test.mjs` plays the page with the slider down and up. A page that
says "raise it and it gets duller" gets a row there. The dials of a record's page come from what the record takes away; where those are not
to be turned on its drawing, `dials` in `ui/spl/sounds/index.spl` names others, and a dial that is not there fails the test.

One file to a section, so two people can write in two sections at once. Commit the script, `ui/synthbook/pages/` and
`tests/golden/synthbook-lacking.txt`. If two branches clash in a made file, take either and run step 9 again.

### Pins on a page without a record

Give three dials a comparison each. For example, `pins: {strike: [0, "Darker"], ...}` puts a button below Strike.
Press it to turn Strike to zero. Press again to go back to the page's starting value. You can still slide it by hand.
The page shows just the dials you wrote. A pin and its slider turn the same control.

Write for the instrument's register. Give a drum a rhythm, using different keys only for different strokes or drums.
Play the chord, repeat or held note that the words ask the reader to hear.
Run `node tools/synthbook/pins.mjs skins/janggu` to hear the written tune once as it stands and once per pin.
It prints the change in the wave, brightness, level and attack. An effect gets a pass with the effect off too.
The comparisons describe what we inferred from these renders. They say nothing about the history or construction of a real instrument.
Keep the three things of a full record and its separate audit for a lesson with sources and a history.

Name the change a musician can make, like a longer ring or fewer players. Check the actual direction against the model.
Reserve Brighter and Darker for a change in slope of more than ten percent within 3 dB of the original level.
At or below −48 dBFS RMS or 16 dB down, move the pin or say Almost silent.
The checker also measures both channels for clipping through the full phrase. A negative `trim` in dB on a sound
page turns down all its comparisons together.

Where two bodies share a voice, use `of` to list the other sounds. Use `fittings` in the index for a record.
Include the Table fittings of that voice. Track EQ and fine tuning make poor stand-ins for an instrument's controls.
For a choice found only in Filter Lab, use `lab:` followed by its picker name.
The contents, Learn search and page command use these names. The index also keeps former titles in `aliases`.
Put the page in its chapter's `order` in index.spl, familiar names first. The first six have pictures in the contents.
Use `photo` for the instrument itself and a drawing for a sound without its own picture.

### The drawing

The book shows modeled instruments and Room instruments with the same photographs as the Sound tab.
Run `node tools/shelf_thumbs.mjs --instruments` to refresh them. Racks keep their panels and the notebook keeps its drawings.
A patch without a model shows its wave, filter and envelope. Use `draw` for effects and other diagrams.
Each diagram has one to three blocks. A page dial or a number from 0 to 1 controls each block.

| Block | Its settings | Block | Its settings |
| --- | --- | --- | --- |
| `wave` | from round to sharp | `heads` | time, feedback, wow |
| `noise` | how rough | `plate` | decay, damping |
| `sway` | rate, depth | `spring` | length, bounce |
| `filter` | cutoff, resonance | `room` | size, damping |
| `peak` | where, how sharp | `ring` | frequency, shape |
| `peaks` | vowel, size | `squeeze` | threshold, ratio |
| `comb` | delay, feedback | `curve` | attack, release |
| `bend` | drive | `square` | across, up |
| `steps` | bits, rate | | |

A thing of the Table is alone there, tied to the way out. A cog, a cam or a wheel has nothing to play like that: about a third of them are silent, and
belong in the page of something they move.

A new block is a function of a few lines in `BLOCKS`, and a name for it, `sketch-block-…`, in `ui/locales/en/play.ftl`. What moves in it is what is
heard: `at.vu` is how loud it is now. `synthbook.sketch` turns the hand off for the whole book: the same lines, straight, and the app's own type.

What goes into an effect is seen behind what comes out. That picture of the dry sounds is made by `node tools/synthbook.mjs dry`, after a change of `DRY` in
`ui/synthbook/play.js`.

The notebook's drawings have dials with names as short as a panel's. `words` in `ui/spl/sounds/index.spl` gives them whole ones.

A record (below) is a page by itself: its sentence, its question, its sound, and as sliders what can be taken away. A page that names it with
`record:` has the page's words and sliders instead, and leads to the record. `ui/spl/sounds/index.spl` says in which section each family of records is.

## The list

`tools/synthbook/pages.mjs` works out everything that should have a page from the engine's own tables. Nobody writes that list.
What still lacks one is in `tests/golden/synthbook-lacking.txt`, which the tool only ever shortens. A new model, instrument or effect that is neither
on a page nor in that file fails `tests/synthbook-pages.test.mjs`.

## Records

A record says why a thing sounds as it does. At the centre of a record are three things that define its sound, and each of them can be held away while the tune plays. The spec is the last part of [TABLE.md](TABLE.md). This page says how to write a record that is true, passes its audit, and is a pleasure to read.

## Where things are

| Path | What it is |
| --- | --- |
| `ui/synthbook/records/<family>/<name>.json` | The records. The path is the record's id: `model/wind/clarinet`. |
| `ui/synthbook/heard/<id>.json` | What the audit heard of it: made by the audit, never by hand. |
| `ui/synthbook/index.json` | The contents, and what has no record yet: made by the build. |
| `ui/synthbook/record.js` | The form: every field, how long it may be, and the checker. |
| `ui/synthbook/play.js`, `ear.js` | A record made into a song, and the measures. |
| `ui/synthbook/desk.js` | What is open, turned, held and playing. |
| `ui/synthbook/leaf.js`, `leaf.css` | A page with its sliders. |
| `ui/synthbook/page.js`, `page.css` | The contents, and a record. |
| `tools/synthbook.mjs`, `tools/synthbook/` | The build, the audit and the trials. |

The families are folders, in the order of the book: `model/struck`, `model/plucked`, `model/bowed`, `model/wind`, `model/free-reed`, `model/brass`, `model/skin`, `model/electric`, `voice`, `synth/prehistory`, `synth/modular`, `synth/analog`, `synth/digital`, `synth/sampling`, `effect`, `table`. A new family is one line of `FAMILIES` in `record.js`.

A record never repeats what the source declares. It names a setting, and says only where it goes to when the thing is taken away. The page works out the range, the size, the cost, the drawing and the distance from recordings by itself.

## The work, step by step

1. Choose a sound that has no record: `node tools/synthbook.mjs` lists every one by name.
2. Listen to it, and to what its settings do:

       node tools/synthbook.mjs try patches:oboe-model C4,G4,C6
       node tools/synthbook.mjs try patches:oboe-model C4,G4,C6 '{"breath":45}'

   The first line lists the settings, then moves each to both its ends and says which measures follow on every key at both touches. The second tries one state.
3. Write down what makes it sound like itself before you look at the numbers. Then find the setting that takes it away and the measure that tells.
4. Copy the record of a relative, and write yours.
5. Audit it. One record takes 25 to 90 seconds:

       node tools/synthbook.mjs audit oboe

6. When it passes, build the contents with `node tools/synthbook.mjs`, open the page, and hold each pin with your eyes shut.

`node tools/synthbook.mjs audit` with no name runs every record that has changed since it was last heard, four at a time. A change of words alone needs no new audit.

## The three things

- Each is something a listener can hear, and has a plain name: *a tube shut at one end*, not *odd harmonics*.
- `remove` takes the thing away, and nothing else. Setting `model` to another instrument swaps the body, and the drawing with it.
- `listen` says what is there now. `then` says what is left without it. Never say only that it sounds worse.
- `at` is where the pin goes in: parts of the drawing's own width and depth, each 0 to 1. Voices and synthesizers have no `at`. Their pins stand at the link of the chain that `on` names.
- `measure` names the one number that must move, and which way. A measure with a range or a partial takes it in `of`. `ear.js` has the list.
- A drum machine has another drum under each key. Its three `play` keys are three pads, and `measure.keys` says which of them a thing is about: `"keys": ["C-1"]`.
- One hand can hold two settings away at once, when a player would hear them as one thing: a filter's resting place and its push, a click and a ping.

## What the audit asks

- Each of the three is taken away on three keys, at a soft and a hard touch, three times each. The measure must move the way you said in all six, by more than an ear needs and by more than the sound varies by itself.
- Then every setting goes to both its ends. If more than a few settings that the record does not name change the sound more than one of your three, that thing does not define the sound, and the record fails.
- How loud each state is played is worked out from the tune, so nothing is told by loudness.

A failure is a finding. Read it as a question about the sound first and about the measure second. The usual reasons:

| What it says | What it usually means |
| --- | --- |
| The measure went the right way on two keys and not on the third | The thing is true of part of the range. Say which part, and choose keys there, or choose another thing. |
| The measure moved less than the sound's own spread | The sound is rough by nature. Measure something steadier. |
| Settings that are not named move it more | You have written about a detail. Look at what the sweep puts at the top. |
| Nothing sounds without it | Taking the breath from a flute proves nothing. Take part of it. |

Never change a measure's least step, or the audit, to let one record through.

## The other fields

- **sentence**: what it is, in one plain sentence.
- **question**: one thing to listen for, that a listener can answer by holding a pin.
- **chain**: what makes the sound, what shapes it, where it stands.
- **play**: the audit's three keys, a tune of its own, how fast, and how it wants to be played. In a tune a note is a beat. `,` makes it a half, `;` a quarter, `-` two and `=` four. `_` is a rest, `C4+E4` a chord, `!` a heavy note and `?` a light one.
- **strange**: one to four states that no player would choose. Each must sound.
- **relatives**: other records by id, or sounds of the library, with the reason in a few words.
- **history**: in your own words. Each line names its sources by their place in the list, from 0, and says how sure it is: `known`, `likely` or `told`. `inferred` says what we worked out for ourselves or guessed about this model. Open the source before you name it.
- **care**: for an instrument that belongs to a living or a sacred practice, whose it is, and what to know before playing it.

## The words

Write short sentences about things that can be touched or heard. Use the word a player would use. Explain a technical word where it stands, or leave it out. Compare a sound with something only when the comparison helps to hear it. No maker is named, in the history either: say the decade, the place and the idea. A source is cited by its own title.

## When something will not play

The page is silent and says so. No oscillator, sample or other sound ever stands in for a thing the engine cannot play.
