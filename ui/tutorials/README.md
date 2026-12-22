# Tutorials

A tutorial is a card along the bottom of the Studio. It asks for one thing at a time, and the person does it with the real controls, on the open song. The card reads the song itself, so any way of doing a step counts, and Undo takes it back.

[The return](return.spl), [Acid house](acid.spl), [Rock](rock.spl), [Minuet](minuet.spl) and [One picture](mirror.spl) are the ones that ship. Each opens at `#/open/tutorial/NAME`, or from Library. [ui/tutorial.js](../tutorial.js) reads and shows them.

## Write one

A tutorial is one value, `let tutorial`. This is a whole one:

```spl
let tutorial = {
  title: "Three notes",
  about: "Write a short tune in C minor and hear it go round.",
  finish: "That is a loop. Change one note and play it again.",
  steps: [
    {
      goal: "Draw the tune",
      ask: "Click the KEYS clip on the timeline. Draw three notes, on three different rows.",
      at: "#/?track=3&over=notes/1/3", focus: ["clip 1 3", "notes"],
      check: {track: 3, notes: 3, pitches: 3},
      recap: "Three pitches are enough for people to remember.",
    },
    {
      goal: "Hear it",
      ask: "Close the notes and press PLAY.",
      at: "#/", focus: ["play"],
      check: {listen: 2},
      recap: "The pattern goes round once in every bar.",
    },
  ],
}
```

| Field | Is |
| --- | --- |
| `title`, `about`, `finish` | Its name, what it is for, and what to say at the end |
| `order` | Its place in the list, a number |
| `song` | `"yours"` to work in the open song. Without it, the tutorial starts a new empty song, and asks first when the open one has notes |
| `steps` | The steps, in order |

A step has a `goal` (a short heading), an `ask` (one or two sentences that name the controls as they are printed), a `check`, and a `recap` (what doing it showed). `at` is the address **Show me where** goes to. `focus` lists places to mark, from the outside in: the last one that is on screen gets the outline.

Tracks, sections and steps count from 1, as they do on screen.

## Checks

A check is a map. Everything in it has to be true. A list of maps is several checks.

These read a track's pattern. Say which with `track`, and `section` if it matters which one.

| Check | Is met when |
| --- | --- |
| `notes: 3` | There are at least three notes. `from` and `to` count only the ones that start on those steps. `below: 3` counts only the ones lower than every note of track 3 |
| `on: [1, 5, 9, 13]` | Something starts on each of those steps. `drum: 1` reads only the first row of a kit |
| `pitches: 2` | It uses at least two pitches |
| `beside: true` | Two notes start on steps side by side |
| `apart: 7` | Two notes that start together are seven semitones apart |
| `len: 12` | The pattern is 12 steps long |
| `long: 12` | One note lasts at least 12 steps |
| `slides: 1`, `accents: 1` | That many notes slide, or are accented |
| `in_key: true` | There are notes, and all are in the song's scale |

These read the song.

| Check | Is met when |
| --- | --- |
| `bpm: 124`, `key: "G"`, `scale: "MAJOR"` | The song says so |
| `sound: "Acid bass"` with `track` | The track has that preset |
| `sections: 2` | There are at least two sections |
| `bars: 2` with `section` | The section is two bars long |
| `silent: true` with `section` and `track` | The track has no notes there. `false` asks for some |
| `own: true` with `section` and `track` | The section plays a pattern unlike every other section's |
| `mixed: true` | The levels changed since the step began |
| `sweep: 40` with `track` | The filter moved over a range of 40 since the step began |
| `listen: 2`, `listen: [1, 2, 3]` | Two bars were heard, or those sections, one after the other |

These read the scenes added since the tutorial began: `scenes: 1` (how many), `things: true` (one has a shape in it), `side: "left"`, `mirror: true` (two shapes as far from the middle as each other), `change: true` (the change between them is no longer Crossfade) and `scene_bars: 1` (the first one's length).

## Places

`play`, `tempo`, `key`, `repl`, `mix`, `clip SECTION TRACK`, `clips TRACK`, `sound TRACK`, `sound menu`, `cut`, `notes`, `drum ROW`, `steps`, `pattern menu`, `section N`, `shorter N`, `copy N`, `new scene`, `add thing`, `across`, `thing`, `scene`, `copy scene`, `shorter scene`, `change`, `swap change`. They are listed in `PLACES` in [ui/tutorial.js](../tutorial.js), with the control each one stands for.

## Try it, and add it

Open a tutorial's source in Library, change it and press OPEN. Your copy opens as a card. A mistake is named in the card.

To add one to the Studio, save it here as `NAME.spl` in lowercase, add it to `LEARN_TUTORIALS` in [ui/spl-ui.js](../spl-ui.js), and run

```sh
npm run spl:index
npm run spl:check
node tests/browser/tutorials.mjs
```

The last one does every step with the pointer and the keys. Give yours its steps in `WALK` there. Commit the lists the first one writes.
