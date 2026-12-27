# Content in SPL

What a musician or a designer wrote, and somebody may want to read, change or add to, is **content**. It is written in SPL, under
`ui/spl`. What reads it, draws it or makes sound of it is **machinery**, and stays in JavaScript and C++.

The page does not run these scripts as it starts. `tools/content.mjs` runs them beforehand and writes the files that the page loads,
as `tools/genres.js` and `tools/presets.js` do for genres and presets. The page starts as fast as it did.

    node tools/content.mjs                what the scripts make, written
    node tools/content.mjs --check        whether it is up to date
    node tools/content.mjs styles bassline funk    one thing, printed
    node tools/content.mjs --prints       after a change that was meant

A script leaves its data in a name: `let styles = {...}`. The tool looks each thing over and says what is wrong with its file and its line.
The words in it that people read (`about`, a name) stay in the script. The tool also puts them in `ui/locales/en/content.ftl`, each with an id, for
the translators.

A room's things go into the room's own file, between `// <spl frogs>` and `// </spl>`, so the page loads as many files as it did. Do not edit
between those lines.

`tests/content.test.mjs` holds the page's files to the scripts, and holds a print of each thing, taken from the JavaScript or the JSON that it was
before it was moved here (`tests/golden/content.txt`).

## To add one

Open the script, copy a thing near your idea, give it a name of its own, and run the tool. Then `--prints`, because a new thing has no print yet.
To add a kind, add an entry to `KINDS` in `tools/content.mjs`.

## What there is

"Moved" is done. "Stays" has its reason.

| Place | Holds | How many | Goes | Why |
| --- | --- | --- | --- | --- |
| `ui/generators/*-styles.js`, `beat.js`, `flow.js` | How a player plays, by name | 352 | Moved: [ui/spl/styles](../ui/spl/styles) | A genre names them. A musician adds to them |
| `ui/os/core/lab-frogs.js`, `lab-tide.js`, `lab-purl.js`, `lab-proof.js` | Presets of the unruly sequencers | 16 | Moved: [ui/spl/rooms](../ui/spl/rooms) | Settings and notes |
| `ui/os/core/lab-yard.js` | Starts of the Yard | 12 | Moved: [ui/spl/rooms](../ui/spl/rooms) | Settings and things |
| `ui/os/core/lab-fourth.js` | Plates that stand ready in the Fourth Hand | 7 | Moved: `fourth.spl` | Tunes on pins |
| `ui/os/core/lab-sextant.js` | The Sextant's sounds | 32 | Moved: `sextant.spl` | Sounds. The levels that a tool measures for them stay beside it |
| `ui/os/core/lab-sextant.js` | How it makes a new sound of a family | 8 | Stays | Functions with chance in them |
| `ui/drone-kinds.js`, `ui/drone-tunings.js` | Drones, and tunings with chords to begin from | 41, 23 | Moved: `drones.spl`, `tunings.spl` | Sounds, scales and what is said of them |
| `ui/west-distributor-dsp.js`, `ui/model-d-dsp.js` | Presets, and riffs to try them with | 5, 6 and 6 | Moved: `west.spl`, `model-d.spl` | Sounds and notes |
| `ui/stoats/*.json` | STOATS' patterns, by family | 278 in 24 | Moved: [ui/spl/stoats](../ui/spl/stoats) | Rhythms, and what to listen for |
| `ui/synthbook/pages/*.json` | The Synth Book's pages | 17 sections | Written here: [ui/spl/sounds](../ui/spl/sounds) | What to listen for in each thing that sounds |
| `ui/transitions/*.json` | Transitions | 25 | Moved: [ui/spl/film](../ui/spl/film) | Steps in words |
| `ui/wipes/*.json` | Wipes, as graphs | 372 in 63 | Moved: `wipes-*.spl` | Pictures |
| `ui/backdrops/*.json` | Backdrops | 13 | Moved: `backdrops.spl` | A picture and its settings |
| `ui/loss/*.json` | The Loss Studio's panels | 7 | Moved: `loss.spl` | Controls, ranges and words |
| `ui/stellate.js` `LYRICS`, `IDIOMS` | Words to sing, and chord progressions, by style | 18, 23 | Moved: [ui/spl/band](../ui/spl/band) | Written by a songwriter |
| `ui/stellate.js` `FILLS`, `DRUMMERS`, `STYLE_SOUND`, `MIX_PROFILES` | Drum fills; how a style is drummed, placed and mixed | 18, 38, 39, 12 | Moved: `fills.spl`, `drummers.spl`, `spaces.spl`, `mixes.spl` | A drummer's and a mixer's judgement |
| `ui/stellate.js` `STYLE_RULES`, `STYLE_RX`, `BY_SOUND` | Which genre is which style | 38, 22 | Stays | Search patterns: code |
| `ui/os/app/chip.js` `STARTS`, `ui/os/app/vintage.js` `MSEG_SHAPES` | Chips and envelopes to begin from | 9, 10 | Moved: [ui/spl/starts](../ui/spl/starts), `chips.spl` and `envelopes.spl` | Sounds |
| `ui/os/app/video.js` `PRESETS` | Settings of the picture sources | 14 sources | Moved: `pictures.spl` | Pictures |
| `ui/os/app/one-line.js` `SOUNDS` | What a part's name stands for in a one-line song | 55 | Moved: `sounds.spl` | A choice of sounds |
| `ui/stoats-land.js` `SKY` | Skies | 10 | Moved: `skies.spl` | Colours |
| `ui/stellate.js` `WHO` and the table above it | Which sound of the library a player's name is | 69 | Stays | A translation from the old names, not a choice |
| `ui/stellate-85-voices.js` | The sounds of the 85, as eight digits | 4 lists | Stays | The digits are its own notation, and the pads are made by functions |
| `ui/studio-labs.js` `LOSS_PRESETS` | Media that wear | 5 | Stays | Each has a function that draws it |
| `ui/room-house.js` `IDEAS` | Patterns to begin a step of the lesson from | 7 steps | Stays | Each is tied to a step of the page, and its words to its place |
| `ui/studio-runner.js` `DEFAULT_GENRES` | Genres for a lesson that names none | 6 | Stays | A stand-in for when there is no genre. Only the first is used |
| `ui/os/doc/limits.js`, `ui/model.js` `FIR_PRESETS`, `ui/os/app/driver.js` `DRV_PRESETS` | Old machines' limits and filters | | Stays | The engine has the same tables in C++ |
| `ui/os/music/chord-habits.js`, `scales.js` | What follows what, and scales | | Stays | Counted from pieces, or read by the engine |
| `ui/os/core/micro-*.js`, `ui/generators/shelf.js` | Effects, pictures, rhythms of the world | | Was SPL already | Made from `ui/spl` by their own tools |
| `ui/kit/classics/*.js` | The drawn synths' panels | 32 | Not now | See below |
| `ui/table/things/*/start.json`, `ui/spl/effects` | The Table's starts, and effects | | Not looked at | Other people hold them |

## A panel in SPL

This is a survey only. Nothing here reads such a script yet.

A panel in `ui/kit/classics` is mostly data: its size, its colours, and a list of controls with a place, a size and a word. What is not data is
short: `body` and `print` are functions that call a pen (`P.plate`, `P.word`, `P.path`). As data, each call is a row that starts with the pen's
word. This is `ui/kit/classics/silverfish.js`, whole:

```spl part
# @title Silverfish
# @about A small silver box, seven silver knobs, and its steps in a dark window.
let silver = "#c3c7cc"
let dark = "#24272c"
let steel = "#d4d7da"

def small(k, x, label, cap, w = 58, begin = 0)
  return {k: k, x: x, y: 74, r: 14, model: "knurl", cap: cap, label: label, def: begin, w: w}
end
def big(k, x, label, cap)
  return {k: k, x: x, y: 74, r: 23, model: "knurl", cap: cap, label: label, w: 88}
end

let panel = {
  face: "din", w: 900, h: 432, ink: "rgba(24, 26, 31, 0.9)",
  body: [
    ["plate", 0, 0, 900, 432, silver, "brushed", 3, "cl-body"],
    ["plate", 690, 28, 184, 92, "#a9adb3", "brushed", 9, "cl-inset"],
    ["plate", 16, 136, 868, 280, dark, "satin", 5, "cl-inset"],
  ],
  print: [
    ["word", "SILVERFISH", 26, 25, {size: 11, track: 0.3, anchor: "start", wide: 1.05, face: "square", slant: 0.24, pen: 1.6}],
    ["path", "M152,20H672"],
    ["word", "INSIDE", 782, 24, {size: 4.6}],
  ],
  controls: [
    small("tune", 48, "TUNING", steel, 56),
    {k: "wave", x: 108, y: 74, r: 14, model: "knurl", cap: steel, label: "WAVE", def: 0, w: 60, nums: [[0, "SAW"], [1, "SQR"]]},
    big("cutoff", 180, "CUT OFF", steel), big("resonance", 262, "RESONANCE", steel), big("env", 344, "ENV MOD", steel),
    big("decay", 426, "DECAY", steel), big("accent", 508, "ACCENT", steel), big("volume", 624, "VOLUME", steel),
    small("drive", 724, "DRIVE", dark), small("wild", 782, "WILD", dark), small("sweep", 840, "SWEEP", dark, 58, 1),
  ],
  line: {x: 82, y: 150, low: 24, octaves: 4, col: 48, h: 126,
    caps: {note: "#d4d7da", accent: "#e0402c", on: "#f0b429", off: "#4a4e55", rest: "#5a5f67"}},
}
```

- **Panels with their own hands** (`jacquard.js`, `dronelab.js` and others that draw while they are played) keep a JavaScript file for the drawing. Only their plates, words and controls would move.
- **Panels that count** (`boom.js` lays its columns out from the machine's list of voices) can count in SPL as well, but need that list. `tools/content.mjs` could hand it to the script.
- **The words on a panel** are drawn, not translated, so they need no ids.
