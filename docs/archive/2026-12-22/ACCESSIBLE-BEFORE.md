# An accessible STELLATE 88 (design for review)

Roadmap "At the very end", step 9. A design to review with Paul before anything is built. Nothing here is built yet.

## Who it is for

- **Blind musicians**, with a screen reader: VoiceOver on the Mac and iPhone, NVDA and JAWS on Windows. They make a
  pattern, a song and a mix by keyboard alone, and hear where they are.
- **Low-vision musicians**, with or without a magnifier: large type, high contrast, nothing that depends on colour
  alone, and nothing drawn smaller than the system's text size.

Both play the same machine as everyone else: the same songs, the same commands, the same sound. An accessible song
is just a song.

## What it is built on

- **The commands** (`ui/os/core/commands.js`). Every one of the 590-odd commands has:
  - a label and a tooltip in plain words;
  - its arguments declared by type (`args: { t: 'int', value: 'num' }`);
  - its `when` (can it run now) and its `whyNot` (why not, in words);
  - for a value, its range and its formatted value (`C.bind`).

  This surface needs nothing more from a command. A control here is a command and its arguments, as it is on LO-RES.
- **The kernel** (`ui/os/doc`): the song, its ops and its undo, which no surface touches but through commands.
- **LO-RES's structure** (`ui/os/lores`): five tabs and MORE's cards, each page a short list of rows (a value, a
  choice, a button), and sheets for picking. It already says every command's way in (`lo-parity.js`). That list is
  the accessible surface's map: if LO-RES reaches a command, this surface reaches it the same way.

## The surface: real DOM, not the canvas

HI-RES and LO-RES draw into a canvas, which a screen reader cannot read. This surface is HTML the browser and the
plugin's web view already render: headings, lists, buttons, sliders and live regions, with ARIA only where HTML has no
element. It is a third surface, chosen in SETUP (and by `?a11y=1`), kept per machine, never per song. The canvas
surfaces stay as they are.

- **Pages** are LO-RES's pages, each a `<main>` with an `<h1>` (NOTES, PLAY, ARRANGE, MIX, SOUND …). A view is an
  `<h2>` section; a row is a list item holding one control.
- **Controls**:
  - a value is `<input type="range">`, with `aria-valuetext` set to the command's formatted value ("CUTOFF, 1.2
    kilohertz"; units spoken in words);
  - a choice is a `<select>`, or a list of radio buttons when it has four options or fewer;
  - a button is a `<button>`, with `aria-pressed` for a toggle;
  - a command that cannot run now is shown disabled, with its `whyNot` as the description.
- **Live regions**: one polite region for what just happened (the status line: "Added a note, C3, step 5"); one
  assertive region only for the transport and for errors.
- **Type and contrast**: the system's font at the system's size and up (rem units, nothing fixed in pixels); a light
  and a dark theme, both at WCAG AAA contrast (7:1) for text; focus always drawn, thick, never by colour alone.

## Moving around: one tree, the same keys everywhere

The machine is a fixed tree, and every page is a place in it:

```
SONG
  TRACK 1 … 8   (its sound, its mix strip)
    PATTERN A … P
      STEP 1 … 64   (and, on a pitched track, its notes by pitch)
  SECTIONS      (the arrangement: each section, what it plays)
  MIX           (the strips, the effects, SMART MIX)
```

| key | what it does |
|---|---|
| arrows | move within a level: the next step, the next track, the next control |
| Enter | go in a level (a track to its patterns, a step to its notes) |
| Escape | come out a level |
| W | where am I: "SONG RIVER, track 7 SINGER, pattern A, step 5 of 16, C3, held 2 steps" |
| Space | play and stop, from anywhere, always |
| R | record; L loop |
| Ctrl/Cmd-Z, Shift-Z | undo, redo, each saying what it undid ("Undid: added a note") |
| / | the command palette: type part of a command's label, Enter runs it (every command, by its label) |

The keys never change meaning from page to page. Where a page needs more (NOTES's note entry), they are letters that
type there and nowhere else, and W says which are live.

## Notes: a grid you move through and hear

- A pattern is a grid: left and right by step, up and down by pitch (by drum pad on a drum track).
- Each move is spoken briefly: "step 5, C3, long note", "step 6, empty". With **sound on focus** (on by default) the
  note plays as it is reached, at the track's sound, short, so a melody can be read by ear by running along it.
- **Entering a note**: type its name (C, D#, Bb; a number changes the octave), or play it on a MIDI keyboard or the
  computer keys; Enter adds it, Delete takes it away. A note's length and velocity are its own small list (Enter on a
  note).
- **Reading back**: a key plays the pattern from the cursor as a phrase, and another speaks it as text ("C3 quarter, E3
  quarter, G3 half").
- Words (the singer's): typed on the note, as NOTES's WORDS does now, and spoken back with their syllables.

## Arranging and mixing

- **The song** is a list of sections in order, each saying its scene and its length ("Section 3: CHORUS, 8 bars").
  Moving one is a command with two arrows (up, down), as LO-RES's ARRANGE already has; scenes and SUBs are named items.
- **The mix** is a list of strips, one per track, each the same short list: level, pan, mute, solo, the inserts by
  name, the sends.
- **SMART MIX's numbers in words**: its report ("the bass is loud by 3 decibels; the vocal sits under the keys") is
  already text (`S88Text`). Here it is read as a list.

## Sound as information (earcons)

Short, quiet sounds, mixed under the music and never in the song's output:
- one for record armed, one for loop on and off, one for "can't" (a command refused);
- a tick for each bar while counting in.

They can be turned off in SETUP. They are the machine's own (a few notes from the ROM), not system sounds.

## What LO-RES and HI-RES learn from it

- **Where am I** (W) on both: the status line says the same sentence.
- **The transport always one key away** (Space already, everywhere: check that every page leaves it alone).
- **Spoken values**: the formatted value of every command, in words, becomes the tooltip's second line.

## How it is tested

- **The walk**, as HI-RES and LO-RES are walked: every command LO-RES reaches, reached on this surface by keyboard
  alone (Tab, arrows, Enter, the palette), with the invariants after every step.
- **The tree's lint**: every control has a name; every value has a text; no two controls on a page share a name; the
  heading order has no gaps; focus never lands on nothing.
- **axe-core** on every page (in node, with jsdom), no violations at WCAG 2.2 AA, and AAA contrast.
- **By hand**: VoiceOver on a Mac and an iPhone, NVDA on Windows, making a pattern and a song. Best of all, with a
  blind musician (Paul: who?).

## The first build (after review)

1. The surface's frame: the tree, the keys, W, the transport, the live regions, the palette.
2. NOTES: a pattern made by keyboard alone, heard on focus, read back.
3. ARRANGE: a song of sections made from those patterns.
4. The walk and the lints for what exists.

Then MIX, SOUND and the rest, page by page, each with its walk.

## Decided (Paul, 2026-12-08)

Paul: "Own screen but don't build yet just plan browser first."

- **Its own surface**, as designed here. HI-RES and LO-RES are not made to read aloud.
- **The browser first.** The plugin comes after, once the browser surface is walked and used by hand.
- **Planned, not built.** It stays at the very end of the roadmap (step 9) with LO-RES and the skins.

## The plan, browser first

The browser build is the same files as the web app (`ui/`), so nothing waits on the plugin's web view.

1. **The frame.** `ui/os/a11y/` beside `ui/os/lores/`: the tree, the keys, W, the transport, the two live regions,
   the palette. Chosen by `?a11y=1` and in SETUP, kept in `localStorage`. The canvas is not drawn while it is up (the
   engine and the kernel run as they do).
2. **NOTES**: a pattern by keyboard alone, heard on focus, read back as a phrase and as text.
3. **ARRANGE**: a song of sections made from those patterns.
4. **Its tests**: a walk by keyboard (every command LO-RES reaches), the tree's lint, axe-core at WCAG 2.2 AA with
   AAA contrast. Run in the quick suite as LO-RES's walk is.
5. **MIX, SOUND**, then MORE's cards, page by page, each with its walk.
6. **By hand**: VoiceOver in Safari on a Mac and an iPhone, NVDA in Firefox and Chrome on Windows.

Browser specifics:
- The browser leaves Space, the arrows and Escape to the page, so the key table holds as written. Browser keys that
  must not be taken: Cmd/Ctrl-L, -T, -W, -R and Tab's own order.
- Audio starts only after a key or a click (the autoplay rule): the first key on the surface starts the engine and
  says so.
- Safari, Chrome and Firefox each in the walk, since their screen readers read ARIA differently.

The plugin afterwards: a DAW owns Space and the arrows, so in the plugin the surface takes keys only while it has
focus, says so when it takes and loses it, and offers the transport on a key the host leaves alone (to be chosen with
each host tried: Logic, Live, Reaper).

## Still open

1. Sound on focus: on by default? (Proposed: on.)
2. Is there a blind musician we could show it to early?
