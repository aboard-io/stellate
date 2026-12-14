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

### Institutions
- `docs/HIG.md`, and `tools/hig.mjs` with its baseline, run with the type check (`npm run` typecheck chain).
- Kit (`ui/os/toolkit/form.js`): `K.control`, `K.form`, `K.more`, `K.radar`, `K.xy`, `K.source`. A panel's `own`
  colour reaches its bars, lit buttons and shapes. `V.header` lays out back, views and actions, with MORE.
- Commands that know themselves: a value command may give `choices` and `fmtOf` by its arguments, so
  `patch.value` knows FILTER is a list and GLIDE reads in ms. `track.tuning` lists its tunings.
- Faces (`ui/os/app/faces.js`, `ui/spl/faces`, `use "faces"`): the VOICE panel is `faces/voice.spl`. RUN on a face
  keeps yours. The catalog checks every face.
- Pictures (`ui/os/core/defs.js`): `D.filterCurve`, `D.envFn`, `D.soundArt`, `D.lfoArt`. Drawn under the filter's
  point, in the filter, LFO and preset menus, on the LFO chips, beside the sound's name, on every track row, and
  (`D.eqArt`) beside each MIX strip's EQ switch.
- Moving pictures: `D.settingArt(key, value)` gives a setting's effect on a wave as a function of place and
  time (BITS in steps, RATE held, LAW, AGE, CARDS, DRIVE, GLIDE, ACCENT and more); the `patch.value` command
  carries it as `art`, so `K.control` draws it (`K.tiny`) in any cell wide enough, and the radar shows the point
  in hand. Still for a person who asks for less motion.

### Screens
| Page | What changed |
|---|---|
| Chrome | one output meter (the status line's); each track row shows its sound |
| SOUND | header through `V.header`, KIND one menu; VOICE is a face: cutoff and resonance one point over the filter's curve, six amounts a radar, the converter, tuning, wear and PARA under MORE; LFO chips to drag onto controls |
| SOUND, operators | one MORE for all four cards: unison, sub, pitch mod, pan, velocity and the envelope's numbers under it; folded, the envelope is a picture as tall as the card, dragged by its corners; an empty slot is its tile alone; CHIP is a kind among the kinds (`chip.op`); the chip's and driver's tick tables sit beside the LFOs, one home each |
| MOD | only groups with a route are drawn; one ADD ROUTE; header through `V.header` |
| MIX | header actions; strips in their track's colour; the master's once-a-song settings under MORE; MOVES lives on PERFORM only |
| NOTES | one header (patterns as tabs), one tool row, one fold; glide and accent left to SOUND |
| VID | five views as tabs, the rest under MORE; one fold a panel; BLEND has one home; CLIPS lists what is there, with one ADD |
| SAMPLE, AUDIO, CHORDS, TABLE | headers through `V.header`; era and codec, tuning, under folds; empty rows and boxes gone; VOICES and FIFTHS are tabs |
| DESIGN | the seven tools are the header's tabs; NEW, USE, FACTORY, STUDIOS in the header; empty DESIGNS and NODE panels not drawn; knob names and microcode under one fold |
| ARRANGE | the monitor column removed, the timeline takes the width; ARRANGE and PERFORM as tabs; zoom, follow, track copy and delete under MORE |
| COMPOSE | its own UNDO button removed (the command stays); search over the list; one primary a panel |
| HELP, FILES, MIDI, LOOPER, MEMORY | tabs are the header's; ICONS under MORE; LOOPER's CC and LEARN in the body |
| CHIP, DRIVER, PLACE | back to their parent in the header; an empty page is one ADD button; the track's colour |
| STUDIOS, DJ, FM, VOICE, PAINT | one header; heights on the scale (lesson buttons were 44 and 48); empty captions gone |
| SOUND, cubes | an expanded cube is laid over the page (the four cards and the voice panel not drawn under it): its set, path, rule, wrap, origin and axes down the left, every view as tabs; a CUBE LFO's chip is its cube |
| CUBE (was TABLE) | the CUBE view is four of the kit's views at once instead of its own turned picture; GALLERY a view of its own; GENERATE one menu for the ways a set is made |
| CHORDS | three views as tabs (CUBE, VOICES, FIFTHS); under CUBE the chord row's WALK buttons fold away, the arrows in the cube are them |
| NOTES | the RHYTHM menu becomes a panel (its menu kept as the panel's MORE) |
| MOD | the CUBE LFO's SHAPE and Y bars become its cube; PATHS one row of sources |
| CHIP, VOICE, ARRANGE, PERFORM | their own cube drawings (the tick bars alone, V.cubeView's wire, V.cubeGlyph) are K.cube |

### Workflows
- `table.place`, `table.playFrom`, `table.morphTo`, `table.aimAt`, `morph.on`, `morph.aimPoint`, `morph.from` make
  the TABLE operator or the cube they need.
- `lfo.step` and `lfo.steps` set the shape to DRAWN. `drv.row.add`, `drv.value`, `drv.ops` add the driver.
- `track.out` offers A NEW GROUP. Audio COPY, SILENCE and the fades take the whole take when nothing is selected.
- `mix.flat` and `spl.update` no longer ask (undo restores them). Five rename prompts come filled in.
- Drag an LFO onto a control (SOUND): `mod.modulate` with `src` and `stay`.

### Left for a later pass
- The walks were not run: folded controls may need their fold opened there.
- Families that could fold into one command with an argument: the 43 `menu.*` openers, the room players, the
  hear-once commands. Each is named in key bindings, scripts and the manual, so it is its own change.
- `init.part` still asks for all parts; only SONG needs to (needs `confirm` as a function in the registry).
- `v-desk.js` (shared by MIX's foot) and the LO-RES pages have not had this pass. LO-RES has no pages for the
  rooms or the decks (`room.*`, `dj.*`), so the parity test fails as it did before the pass.
- Stage 4 (every command: one home, a tip, three presses) was not walked as a whole.
- `V.header` cannot put an action under MORE on purpose (HELP makes its own); DESIGN has two microcode folds.
- Breaches left, by `tools/hig.mjs`: colour 31, text 62, height 23, font 6, offset 5 (673 at the start).
- Insert filters and the master EQ on MIX, and LO-RES, do not draw their curves yet (HIG 9). A strip's EQ does.
