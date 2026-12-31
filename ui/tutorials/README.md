# Tutorials

A tutorial is a small card that stays on the page while the person works. It asks for one thing at a time, and the person does it with the real controls, on the open song. The card reads the song itself, so any way of doing a step counts. In classic lessons, a completed step stays done after Undo. The two club lessons instead check the current song before recommending another change. What the step talks about has a ring round it when it is on the screen, and **Show me** goes there.

In a classic lesson, when a step is done, the thing the person did is marked in its own colour, on the beats, and the `recap` is read out and shown. The music finishes its round and is heard once more whole, 4 to 12 seconds, and the next step comes on a bar line. If nothing plays there is a short pause, long enough to read the `recap`. **Next** goes on at once and **Stay** stays. The card also waits while something is held, a menu is open, a name is being typed or the song is still being changed. [ending.js](../os/core/ending.js) says how long, and [done.js](../kit/done.js) draws the mark. The learning rooms use both.

[The return](return.spl), [A big drop](drop.spl), [A much bigger drop](bigger.spl), [Acid house](acid.spl), [Rock](rock.spl), [Minuet](minuet.spl) and [One picture](mirror.spl) are the ones that ship. Each is in the Library, under Learn. [card.js](card.js) reads and shows them.

New tutorials offer a four-step Stellate basics tour before opening their song. Its examples use a separate diagram. Skip for now and finishing the tour leave the offer enabled. Dismiss and don’t show again hides it across tutorials in this browser. Resuming an active lesson goes directly to the saved step.

## Write one

A tutorial is one value, `let tutorial`. This is a whole one:

```spl
let tutorial = {
  title: "Three notes",
  about: "Write a short tune and hear it go round.",
  finish: "That is a loop. Change one note and play it again.",
  steps: [
    {
      goal: "Draw the tune",
      ask: "Press Show me to open the clip of Keys. Write three notes, on three different rows.",
      at: "notes 1 3", focus: ["tab:clip", "notes"],
      check: {track: 3, notes: 3, pitches: 3},
      recap: "Three pitches are enough for people to remember.",
    },
    {
      goal: "Hear it",
      ask: "Press Play.",
      at: "top", focus: ["play"],
      check: {listen: 2},
      recap: "The notes go round once every two bars.",
    },
  ],
}
```

| Field | Is |
| --- | --- |
| `title`, `about`, `finish` | Its name, what it is for, and what to say at the end |
| `order` | Its place in the list, a number |
| `song` | `"yours"` to work in the open song. Without it, the tutorial starts a new empty song, and asks first when the open one has notes |
| `start` | How that new song is prepared: `bpm`, `key`, `scale`, `len` (steps before the notes go round), `bars` (of the first part), `chords` (`[["i", "MIN", 4]]`: what the lane of chords says) and `sounds` (`[[3, "Cello, model"]]`, or with a level from 0 to 100: `[[2, "GM synth bass 1", 56]]`). Its sounds do not follow the chords, so what is written is what is heard |
| `steps` | The steps, in order |

A step has a `goal` (a short heading), a `why` (the reason a musician would give, in terms of what is heard), an `ask` (one or two sentences that name the controls as they are printed), a `check`, and a `recap` (what doing it showed). `at` is where **Show me** goes: `top`, `part 2`, `notes 1 3` (part 1, sound 3), `sound 3`, `mix` or `video`. `focus` lists places to mark, from the outside in: the last one that is on the screen gets the ring.

A step can have a button of its own, for something the page has no control for: `do: {say: "Make them 3 beats long", run: "pattern.length", args: {value: 12}}` runs that command on the part and sound of `at`.

The same button can write an example: `do: {say: "Write it for me", notes: [[1, "A1", 4], [7, "C2"]]}`, each note as its step, its name, its length and, if you like, its velocity. For one row of a kit, `drum: 1, notes: [1, 5, 9, 13]`. `own: true` first gives the part notes of its own. Make the example good music in its style: people learn from what they hear.

The music goes round while the person works. So ask for Play early, and don't ask them to stop.

Sounds, parts and steps count from 1, as they do on the screen.

## Checks

A check is a map. Everything in it has to be true. A list of maps is several checks.

These read a sound's notes. Say which with `track`, and `part` if it matters which one.

| Check | Is met when |
| --- | --- |
| `notes: 3` | There are at least three notes. `from` and `to` count only the ones that start on those steps. `below: 3` counts only the ones lower than every note of sound 3 |
| `on: [1, 5, 9, 13]` | Something starts on each of those steps. `drum: 1` reads only the first row of a kit |
| `soft: 78` | All hits on the specified drum row have velocity at most 78. There must be at least one hit |
| `transition: "DROPIFY"`, `span: "2 BARS"` | The selected part ends with this transition and length |
| `pitches: 2` | It uses at least two pitches |
| `beside: true` | Two notes start on steps side by side |
| `apart: 7` | Two notes that start together are seven semitones apart |
| `len: 12` | The notes go round every 12 steps |
| `between: 4` | Notes start on at least four places that are not on a beat |
| `ends: ["G", "B"]` | The last note is one of these letters |
| `long: 12` | One note lasts at least 12 steps |
| `slides: 1`, `accents: 1` | That many notes slide, or are accented |
| `in_key: true` | There are notes, and all are in the song's scale |

These read the song.

| Check | Is met when |
| --- | --- |
| `meter: "3/4"` | The song has this time signature |
| `changed: 2` with `part` and `track` | Two positions have a different pitch from the first part at the same time |
| `off: [2, 4]` | No notes start on those steps, optionally on one drum row |
| `rest: 4` | The last four steps of the pattern are clear on all rows |
| `bpm: 124`, `key: "G"`, `scale: "MAJOR"` | The song says so |
| `sound: "Acid bass"` with `track` | It plays that sound |
| `parts: 2` | There are at least two parts |
| `bars: 2` with `part` | The part is two bars long |
| `silent: true` with `part` and `track` | The sound has no notes there. `false` asks for some |
| `own: true` with `part` and `track` | The part plays notes unlike every other part's |
| `mixed: true` | The levels changed since the step began |
| `sweep: 40` with `track` | The filter moved over a range of 40 since the step began |
| `listen: 2`, `listen: [1, 2, 3]` | Two bars were heard, or those parts, one after the other |

These read the video scenes added since the tutorial began: `scenes: 1` (how many), `things: true` (one has a shape in it), `side: "left"`, `mirror: true` (two shapes as far from the middle as each other), `change: true` (how the second comes in has changed) and `scene_bars: 2` (the first one's length).

## Places

| Where | Places |
| --- | --- |
| The bar at the top | `play`, `start`, `tempo`, `key`, `metre`, `library`. On a phone the last ones are in the menu of the song, and the ring goes round that |
| The strip of parts | `part:N`, `end:N` (its right end, which is dragged), `add part`, `transition:N` |
| The tabs below | `tab:clip`, `tab:devices`, `tab:mixer` |
| A sound | `sound` (Replace), `pick:NAME` (in the list, and then the button that uses it), `cut` (Bright: the point on the filter's curve) |
| The notes | `notes`, `drum:ROW`, `fill:ROW` (the menu beside its name), `under` (the velocity strip), `only` (Make unique), `double`, `more`, `less`, `transforms`, `lane:glide` (its button, and then the lane) |
| The mixer | `console`, `balance` |
| The video | `new scene`, `copy scene`, `scene:N`, `shapes`, `circle`, `thing`, `place`, `change`, `bars:N` |

They are in `PLACES` in [card.js](card.js), with the control each one stands for.

## Add one

Save it here as `NAME.spl` in lowercase and run

```sh
npm run spl:index
npm run spl:check
node tests/browser/run.mjs room-learn
node tests/browser/run.mjs lessons-walk
```

Commit the lists the first one writes. [lessons-walk.mjs](../../tests/browser/lessons-walk.mjs) does every step of the shipped lessons with the mouse: give a new one its steps there.


## Goal-guided lessons

See [creative goals](../../docs/CREATIVE-GOALS.md). Give every step a unique fact, an array of earlier facts it needs in `after`, one `do` gesture and a live check. The `goal`, `ask`, optional `why`, `recap` and `do.say` fields in these steps hold Fluent message IDs. Keep the text in the locale files. The map resolves the words for the receiving surface.

The guide waits for the learner to choose the next change. A completed gesture can be heard again. The route is recalculated from current checks and remembered listening evidence. `anchor: [33, 4]` means MIDI note 33 starts on the first square and lasts at least four sixteenths.


For a planned lesson like [Minuet](minuet.spl), supply `plans` and a `copy` prefix. Each plan lists fact IDs in the order a person tries them. A `{wait:"fact"}` entry records a suggestion that would be premature. Contrasting plans replace hand-coded `after` lists. The binder generates controls and editor locations for meter, listening, phrase copies and note examples. An example replaces the pattern from its first step onward, preserving earlier notes. Supply the five messages named `prefix-fact-goal`, `-why`, `-ask`, `-say` and `-recap` in Fluent. Test through `node tools/rehearse.mjs minuet`.
