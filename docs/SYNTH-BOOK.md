# The Synth Book: a guide for its writers

The Synth Book has one record for each thing that sounds. At the centre of a record are three things that define its sound, and each of them can be held away while the tune plays. The spec is the last part of [TABLE.md](TABLE.md). This page says how to write a record that is true, passes its audit, and is a pleasure to read.

## Where things are

| Path | What it is |
| --- | --- |
| `ui/synthbook/records/<family>/<name>.json` | The records. The path is the record's id: `model/wind/clarinet`. |
| `ui/synthbook/heard/<id>.json` | What the audit heard of it: made by the audit, never by hand. |
| `ui/synthbook/index.json` | The contents, and what has no record yet: made by the build. |
| `ui/synthbook/record.js` | The form: every field, how long it may be, and the checker. |
| `ui/synthbook/play.js`, `ear.js` | A record made into a song, and the measures. |
| `ui/synthbook/desk.js`, `page.js`, `page.css` | What is open, held and playing, and the page. |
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

Write short sentences about things that can be touched or heard. Use the word a player would use. Explain a technical word where it stands, or leave it out. Compare a sound with something only when the comparison helps to hear it. The names of makers belong in the history.

## When something will not play

The page is silent and says so. No oscillator, sample or other sound ever stands in for a thing the engine cannot play.
