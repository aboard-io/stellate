# The simplification pass

One goal: simplicity and consistency. The rules are [HIG.md](HIG.md). This is the plan for applying them to the
whole machine, and the record of what was done.

## What the survey found

**The toolkit is already small; the pages go round it.** `kit.js` has one bar, one field, one button and one meter,
and every control can be bound to a command (`C.bind`), which knows its own label, range, tip and whether it can run.
But:

- 662 buttons are placed by hand in nine heights (18 at 256 places, 20 at 66, 16 at 34, 22, 24, 14, 30, 36, 28).
- `col: 'select'` is written 146 times and `'amber'` 101 times. Colour is chosen at the call site, so it means
  something different on each page.
- There are six kinds of heading. Page headers start their controls at seven different x offsets, all literals.
- A page's views are shown six ways: tabs, segments, rows of buttons, a toggle that renames the page, hidden child
  pages, and whole-page swaps.
- Two fonts are duplicates (`head` is `ui`, `label` is `small`).
- LO-RES already lays pages out as rows of commands (`LO.form`). HI-RES places every control by x and y.

**The command graph is large and flat.** 1,278 commands; 363 need another command first. The same thing is offered
in several places: the follow-chords menu four times, master level three times, the output meter twice in the
chrome, add-track three times, tuning twice, the console three times.

**Expert settings sit beside everyday ones.** SOUND shows DAC bits, rate and law next to cutoff. MIX's master strip
shows dither and tape. SAMPLE shows era, interpolation and codec. Empty things are drawn: SOUND's two unused
operators, DESIGN's empty node, knob and microcode panels, MOD's sixteen empty route groups.

**SPL can already do most of this.** A script can run 1,205 of the commands, and `C.describe` turns any command into
data. Panels, studios, rooms and loss panels are already declared as SPL or JSON and drawn by generic code.

## The idea

Three moves, in this order. Each makes the next one cheap.

1. **Make the element smart, not the page.** One call, `K.control`, draws the right element for a command and takes
   its colour from the panel it is in. `K.form` lays out rows of them. Then a panel is a list of command names.
2. **Declare what is pushed down in SPL.** A folded panel is a *face*: a script in `ui/spl/faces` that lists
   commands, rows and shapes. Pushing a control down is moving a line from a page's JavaScript into a face. The
   person can open the face and move it back.
3. **Replace groups of bars with a picture where one exists.** A radar for an operator's levels and a voice's
   character, an X-Y point for cutoff and resonance, the envelope's corners. Each handle stays a bound value, so
   MODULATE and AUTOMATE still work on it.

No new C++. New JavaScript only in the toolkit (the smart control, the form, the header, the fold, the two shapes)
and it replaces more page code than it adds.

## Stages

### 1. Institutions

- [x] `docs/HIG.md`: the rules.
- [ ] `tools/hig.mjs`: counts breaches per file (control heights off the scale, literal colours, literal header
      offsets, old font names, raw hex) against `tools/hig-baseline.json`; fails when a count rises. Run with the
      type check.
- [ ] Kit: a panel's colour reaches its bars, lit buttons and tabs.
- [ ] Kit: `K.control`, `K.form`, `K.more`.
- [ ] Kit: `V.header` lays out back, views and actions, and overflows into MORE.
- [ ] Kit: `K.radar`, `K.xy`.
- [ ] SPL: the `faces` library, `ui/spl/faces`, and the catalog's check of them.

### 2. Screens, worst first

Each page: header through `V.header`; views as tabs; expert controls into its face; empties removed; duplicates
turned into links; heights and colours onto the scale.

| Page | Keep on the page | Push down or remove |
|---|---|---|
| Chrome | transport, tempo, key, tabs, tracks, keys | the second output meter; ZONES and LOOPER shortcuts by the keyboard (they have pages) |
| SOUND | name, preset, operators in use, filter, envelope | DAC bits, rate, law, slop, age, cards, PARA, TRIG, tuning into VOICE's face; unused operators become one ADD; operator levels as a radar; cutoff and resonance as one point |
| MOD | LFOs, the routes that exist | the sixteen empty groups become one ADD ROUTE; drag an LFO onto a control |
| MIX | strips, sends, master level | master's gain match, mono, dither, tape, ceiling into the master's face; MOVES stays on PERFORM only |
| NOTES | tools, pattern, grid, velocity | human, groove, the lane tools row, glide and accent (SOUND's) into faces |
| ARRANGE | sections, grid, add and copy | the monitor column's copies of VID and MIX; follow menus per row |
| VID | picture, timeline, layers | the nine views become tabs with the rest in MORE; per-layer expert settings into faces |
| DESIGN | tools, designs, the patch | the empty NODE, KNOBS and MICROCODE panels until a node is chosen; the second console button |
| SAMPLE | library, waveform, USE, chop | era, interpolation, codec, import era into its face |
| CHORDS | progressions, the sequence, follow | tuning and SCL (SOUND's face has them) |
| The rest | | headers, views, heights, colours |

### 3. Workflows

- A command that needs a table operator, a cube, a group or a selection makes it (HIG 11).
- Drag an LFO onto any bound control to route it (HIG 10).
- One home per command; the other places become links (HIG 7).
- No confirmation where undo restores it.

### 4. Follow the graph

Walk every scope of the registry against the rules: each command has one home, a label of at most 12 characters, a
tip, and is reachable in at most three presses from its page. Fix what the walk finds; record the counts here.

## Record

Filled in as each stage lands.
