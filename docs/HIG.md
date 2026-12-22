# STELLATE 88: interface rules

These rules are strict. A rule that cannot be kept is changed here first. The numbers stay: code and tests name them.

There are two surfaces, and not every rule is for both.

| Working on | Read | Built with |
|---|---|---|
| The Studio (`ui/index.html`) | 4, 7, 8, 9, 11, [16](#16-the-studios-knobs-and-sliders), [17](#17-words), [18](#18-the-studios-parts) | SPL screens (`ui/spl/libraries/ui-*.spl`), `ui/hw-controls.js`, `ui/raw.css` |
| The full machine (`ui/machine.html`) and the plugins | All but 16 and 18 | The canvas toolkit, `ui/os/toolkit` |
| A phone studio | 4, 8, 11, 17 | `ui/studios` |

`node tools/hig.mjs` counts the breaches it can see in the full machine's source, and fails when any file's count
rises. The kit's lints catch the rest while a page draws. To see the Studio's parts, open LIBRARY, COMPONENTS.

The aim is the fewest kinds of thing on screen. Many things on a screen is fine when they are clearly grouped; many
*kinds* of thing is not.

## 1. Eight elements

Everything on screen is one of these, drawn by the toolkit (`ui/os/toolkit/kit.js`). A page never draws its own.

| Element | For | Call |
|---|---|---|
| Header | the page: its name, its views, its few actions | `V.header` |
| Panel | a group of controls that belong to one thing | `K.panel` |
| Button | an action, a switch, one of a few choices, a tab, a menu | `K.button`, `K.seg`, `K.tabs`, `K.menuButton` |
| Bar | a value you sweep by ear (level, cutoff, depth) | `K.bar` |
| Field | a value you set by number (steps, semitones, BPM) | `K.field` |
| Pick | one of many | `K.pick` |
| List | rows of the same kind of thing | `K.list` |
| Text | a name, a search, a script | `K.textField` |

A meter is a bar nobody can move. A **shape** is a picture that is its own control (an envelope, an effect's picture,
an X-Y point, a cube, a radar, a note grid): every handle on it is a bar's value drawn another way (rule 9).

**The cube** (`K.cube`) is the one shape for anything that is a place in three axes: an oscillator's wave set, an LFO's,
the sung vowels, the harmony lattice, the rhythm cube. A page describes it (its lattice, wrapped axes, the point as
three bound values or several named points (`points`, a stage: each its handle, one chosen), what is read at a place,
named places, paths) and never draws one of its own. One small button on it turns its view, remembered per cube: WIRE
(turned by a drag; a set one layer deep a sheet with its frames standing on it), SLICES (three pads; the default when
small), FRAMES (each corner's picture, the point lighting the corners it mixes), RIBBON (a path in time), TORUS (a
wrapped plane tiled). Paths are drawn and edited in every view of space, each with its own moving point; a path along
one axis (an envelope) stands on the line through the point with its times; with `lattice: 'marks'` the marks are the
only places a path stands on (a scene list). Its strip (`K.cubeBar`, one a page: `K.cube(..., {bar: false})` under it)
says what is under the pointer in the field's units, never cut short, the edited path's name, and holds WANDER, RETRACE
and REC (armed, or Cmd held, a drag of the point is recorded as a looping path); NEW, a path's name and clock, MAKE, DUP
and DEL are `K.paths` alone. A drag of empty WIRE turns it, coasting briefly to a stop when let go (still under
`K.still`); the point and a path's places each drag by their own handle; a press held still on a place plays it. The
song's paths are `K.paths`, ribbons to drag onto a cube; `K.cube.songAt` walks one by the song's time. It works at any
size by the ladder (rule 13, "Pixel rules"); under 40 px it is a glyph (ARRANGE's rows), a click its `o.click`. Any cube
40 px or larger is shown bigger by its corner's EXPAND, which lays it over the page (`K.cube.overlay`); CUBE shows four
views at once. No page keeps a cube picture of its own.

`K.control(id, x, y, w, h, cmd, args)` picks the element from the command itself (`C.describe`): an action is a
button, a switch a lit button, up to three choices are segments and more a pick, a counted number a field, any other
number a bar. New code uses it, or `K.form` for rows of them, so the choice is made in one place.

## 2. Sizes

- A control is `K.H` (18) high. The one primary action of a panel may be 24. Inside a grid or a dense table, 14.
  The one thing to press while music plays (PLAY on a deck, NEXT in a lesson) is 44, a finger's width, and there is
  at most one such kind of button on a screen. No other heights.
- Rows are `K.ROW` (22) apart. Gaps are 4 inside a panel, 6 at its edge, 8 between panels.
- A header is 26 high, a panel's title 18.
- **Tabular.** Named fields, bars and choices that share a left edge share a name width: the widest name's. So
  their boxes start on one line and end on one line, like a table's column, whatever each is called. The kit does it
  (`K.labelW`); a page does not pass `lw` to make one control differ from its neighbours. Two to a row is two columns,
  each lined up by itself. Values at the right of bars share a width too (`vw`, 40 unless the whole column says otherwise).
- Positions come from the layout helpers (`K.cols`, `K.flow`, `K.form`, the header's own layout), never from a
  number added to `r.x`.

## 3. Type

Four roles, and nothing else:

| Role | Font | Used for |
|---|---|---|
| `title` | 16 | the page's name; a lesson's step |
| `ui` | 11 | every label, value, button and list row |
| `small` | 8 | captions, text inside bars, tags |
| `big` | 22 | one readout a page is about; a lesson's sentence |

Labels are capitals and at most 12 characters. Sentences (lessons, help, tips) are sentence case. An action's label
is a verb. `head` and `label` are old names for `ui` and `small`; new code does not use them.

**The two looks** (`setup.look`, the song menu and LO-RES MORE: `G.look`). PIXEL is the pixel faces and every line on
the dot grid. SMOOTH is the system's sans (`small` 8, `ui` 11 on the desk) with lines, curves, discs and rings stroked
antialiased, and it is flat: a button is its face in a 1 px line (darker pressed), a well its face in its line, and
the words on a bar have no drop shadow. A page lays out the same in both: a string the sans draws wider than the pixel
face is drawn condensed to the pixel face's width (`G.tw` is the width drawn), so nothing PIXEL shows whole is cut in
SMOOTH. Icons stay the pixel icons in both looks. A curve is given unrounded points (`G.poly` walks them onto the dots
in PIXEL), so SMOOTH strokes it as it is.

## 4. Colour says what a thing belongs to

Colour is never decoration and never the page's.

| Colour | Means |
|---|---|
| a track's colour (`G.TRACK`) | this is that track's |
| an operator's colour | this is that operator's |
| a send's colour | this goes to that effect |
| `select` (blue) | the song's, or nobody's in particular |
| `plusDk` (green) | go: the primary action, what is playing |
| `rec` (red) | recording; destroys something |
| `amber` | the thing chosen; where a move is going |
| cyan M, red L badges | a route moves it; a lane moves it |

A panel is given its owner's colour (`K.panel(..., { col })`). Its bars, lit buttons and tabs take that colour by
themselves. A call site does not pass `col` unless the control belongs to something other than its panel. No hex
colours outside the palette (`gfx.js`). At most one green button in a panel.

## 5. The header

Every page starts with `V.header(r, title, icon, { col, back, views, actions })`.

- `back`: the page it came from, for a page with no tab of its own.
- `views`: the page's views, as tabs. A page's views are never buttons, never a toggle that renames the page.
- `actions`: at most five, laid out from the right. What does not fit goes in MORE, in order. An action is a
  command; values do not live in headers, except the name of the thing the page shows.
- The strip is the selected track's colour on a page about a track, grey on a page about the song.

## 6. Three depths

| Depth | Where | What goes there |
|---|---|---|
| Always | on the page | what you touch every session |
| MORE | folded in its panel, or the header's MORE | what you set once a song |
| Deep | SPL, the console, the manual | what you set once a studio: eras, codecs, bit depths, machine settings |

Everything is a command, so nothing pushed down is lost: it can be typed, scripted, and found in the manual. A
panel's fold is `K.more(id)`; it remembers. When in doubt, push it down.

## 7. One home

A command has one home screen. Elsewhere it may appear only as a link that goes there. The exceptions are the
transport, undo and redo, and a track's mute and solo.

## 8. Nothing for nothing

What is not there is not drawn. No empty panel, no row of empty slots, no caption over nothing: one button that
adds the first one. A control that cannot be used now is a ghost only when it will be usable on this screen in a
moment; otherwise it is absent.

## 9. Show it

Whatever has a shape is drawn, wherever it is named, however small. This is a rule, not a nicety: a person should see
what a setting does before they hear it.

| Thing | Its picture | From |
|---|---|---|
| a wave | one cycle | `D.waveFn` |
| an envelope | its level over a note | `D.envFn`, `K.envelopeGraph` |
| a filter | its response, at the cutoff and resonance set | `D.filterCurve` |
| an LFO | its cycle | `D.lfoArt`, `V.lfoPic` |
| a sound | its wave inside its envelope | `D.soundArt` |
| audio | its waveform | `V.audioWave` |
| a setting | what it does to a wave, moving | `D.settingArt`, `K.tiny` |
| an algorithm | its diagram | `G.algoArt` |
| a cube | its lattice, the point, its paths, what is read there | `K.cube` |
| a path | its ribbon, in its colour | `K.paths` |

- A setting that changes the sound shows the sound changed, moving, beside the control: fewer BITS, a wave in steps;
  a slower RATE, each sample held; DRIVE, the top pressed flat; AGE, the pitch drifting. The command carries it
  (`art: (ctx, args) => D.settingArt(key, value)`), so every surface that draws the command draws its picture
  (`K.control` does, at the control's right end). It may exaggerate to be seen; it
  may not lie about which way is more. It stands still for a person who asks for less motion.
- A choice among shapes shows each shape in its menu (`art` on the option), and the one chosen on the control.
- A list of sounds (presets, tracks, pads) shows each sound's picture beside its name.
- A chip, a tab or a title that stands for one of these carries it in small (14 by 10 is enough).
- The pictures are functions (`ui/os/core/defs.js`), not drawings: any surface plots them (`G.waveArt`).
- A new kind of thing with a shape gets its function there first, then its picture everywhere it is named.

### The picture is the control

Where a picture of the thing exists, you move the picture: an envelope's corners, an EQ's curve, an effect's
picture (docs/PICTURES.md), a filter's cutoff and resonance as one point. Each handle is bound to its command like any bar: it shows the M and L
badges, and a right-click offers MODULATE and AUTOMATE. A shape replaces the bars it stands for; it does not sit
beside them.

An effect draws what it does (docs/PICTURES.md). Use an X-Y point for two values turned together, a cube for three
that are a place (and the paths through it). Use bars for everything else, with one exception: a modelled instrument.

**The radar** (`K.radar`, `ui/os/toolkit/form.js`) is for one thing only: the numbers of one modelled instrument, a
kind's fields (`M.KINDS`, spec 57.9), one spoke each, clockwise from the top in the table's order. Its axes are no more
related than any other row of bars and its area still means nothing, so it is not used for a group of settings that
merely share a scale (the voice's KEY, DRIVE, WIDTH; THE SINGER's six; any page's levels: those stay bars). What
earns it here is the outline: a kind's numbers together are one instrument, its shape the instrument at a glance, and
a saved shape a sub-instrument. So the radar always shows two outlines, the shape now filled in the kind's own colour
(`G` `opPIANO`, `opWIND`, ...) and, dotted over it, the shape of the operator sound it was loaded as (none: the kind's
defaults), so any change shows. Never a radar without its ghost, and never a radar beside bars for the same values.
- Each corner is the field's bound control (`op.value`): drag it along its spoke (the value under the pointer, shift a
  quarter as fast, `K.pointHands`, the bar's own code), the wheel steps it, a double-click resets it, a right-click
  offers MODULATE and AUTOMATE for that field (the same destination the bar had). A press anywhere in the well takes
  the nearest spoke. A click on a name types the value. Pressed last, the arrow keys choose a spoke and step it.
- The spoke in hand shows its value where its name was, on the kind's colour.
- A route that moves a field: the name in the M badge's cyan, the M in the tooltip, and the reach of the routes drawn
  along the spoke in cyan (both ways for an LFO or RANDOM, one way for the rest).
- A field the model does not have is not a spoke (the shape is the model's own). Fewer than three numbers, or a box
  whose names will not fit round a shape at least 44 px across without touching, and the radar draws its spokes as bars,
  two a row, `K.ROW` apart, with the same hands: one element, two steps of its ladder. It is an ellipse where its box
  is wide (at most twice as wide as tall), so a card's short box still gives the shape room. Its names are 'small'.
- Above it on the card, one row: the operator sound it was loaded as (the pick of the kind's sounds, the star) and
  KEEP (`op.keep`), which saves the operator as an operator sound of your own and makes it the ghost.

## 10. Modulate from where you are

Any bound control: right-click, MODULATE. Or drag a source (an LFO's title, the mod envelope's) onto the control.
The MOD page is for looking at routes, not the only way to make them.

## 11. Fewer steps

- A command that needs something first makes it, with a default (a table operator, a group, a selection of
  everything). It does not send the person away to make it.
- No confirmation for what undo puts back.
- A prompt comes filled in with a good answer.
- A list's first row is the likely choice; a double-click does the obvious thing.

## 12. Declared, not drawn

A panel of ordinary controls is a list of commands, not layout code. `K.form` lays out rows of them. A page's
folded panels are **faces**: SPL scripts in `ui/spl/faces` that name the commands, their rows and their shapes
(`use "faces"`). A face is in the library like everything else, so a person can open it and change what their
machine shows. New controls go in a face before they go in JavaScript.

## 13. Cubes and paths

A cube is a place to be; a path is what you do there. The cubes are the style, the paths are the piece.

**When a cube.** Three values that are one place are a cube; two are an X-Y point; one is a bar. The test, all
three or it stays bars: a small move makes a small change; each axis has a name from the field's own words
(DENSITY, not PARAM 2); the corners can be shown. A group of bars that passes folds behind its cube: the cube is
the face, the bars are under MORE.

**Every effect has a SETTING cube.** It is the face of an effect with no picture, and behind EXPAND for one with a
picture (rule 14). Every insert's three most musical settings (data beside its definition:
`M.FX_CUBE`, or an SPL effect's `cube` line) are its point, and each axis says how it is read: STEP (a delay's
divisions, a list), octaves (a cutoff), decibels (a gain), decay (feedback, as repeats), slope (a ratio). The other
settings stay beside it as bars (on LO-RES under it). Its path is the effect's automation: its lanes, one round a pattern.

**Never a cube without a path.** Anything that changes over time is a path and is drawn as one: an envelope, a
morph, automation, a chord progression, a scene order, a tune. A path is a named, coloured thing in the song's
PATHS library; it belongs to no one cube and is laid on a cube by dragging it there. It is drawn (click places),
played (hold and move: the gesture is recorded and loops) or made (WANDER, a recipe, another path mirrored).

**Sizes.** By the ladder (below, "Pixel rules"): a glyph, the point on one face, two pads, the full view. Given the
page, four views at once. One view
strip and one set of path tools a page, not one a cube (`K.cubeBar`): it speaks for the cube under the pointer, says
each axis in the field's own units (BPM, metres, 0 to 15), never cut short (what fits least is dropped), names the
path being edited, and holds WANDER, RETRACE, REC, KEEP and the view (REC on a cube with no point is the page's take:
PERFORM's map); where the strip is short KEEP is dropped first, so REC stays. SLICES names each axis once before any
twice, at another corner of its pads if the first is taken, two names a space apart. NEW, a path's name and clock, MAKE, DUP and DEL
are the PATHS panel's (`K.paths`) and nowhere else. A path's name on the strip says how long one round is and is a
button: SLOWER, FASTER, SMOOTH, SIMPLER and EVEN change the path where it is (the same five a row in the PATHS panel).

**Hands.** A drag on the point moves it (one undo a drag); with several points each has its handle, a press
chooses it. A path's places drag by theirs, beside the point. A drag on empty space turns a WIRE cube and edits
nothing; a double-click squares it on. A click on empty space with a path selected adds a place (on fixed places,
a click on a mark adds it after the selected place). A path whose places are fixed in number (an envelope's stages)
adds and takes off none: its places drag, and empty space stays the point's. A modulator dropped on empty space moves
the cube's first axis, a path edited or not. Hover shows what is there; hold plays it. Arrow keys move the chosen point.
Points that stand on one another fan out round where they stand while the pointer is over them, a 1 px line back to
the place, so each can be pressed and dragged (the drag moves it as far as the pointer, from where it stands). With
REC armed, FRAMES is where the point is dragged, frame to frame, even on a cube whose frames add a place on a click.

**A set in a row.** A set one frame deep (dims `[n, 1, 1]`, as an LFO's shapes) in SLICES is one row, not pads: each
frame's picture over the line the point rides (lit for the two it is between), the cycle at the point a band over the
row (on a tall box the band takes what the row does not need). A click on a frame's picture goes to that frame
exactly; a drag from it blends into its neighbours. By touch the pictures are narrower than a finger, so the page's
named places are the buttons. Its frames are the names: none is written along the line.

**Colour.** A cube takes its owner's colour (rule 4): an operator's, the track's (PLACE, the filter, the chip, the
rhythm, the singer), none on a page about the song (grey). Its paths are that colour lighter, the selected path full.
The point is white in the cube's colour; the live point, where the engine is now, is white ringed amber, and the chosen
place is amber. The live point is drawn wherever the engine knows it: an operator's place, a path's, an LFO's
(`lfoPos`, its SHAPE routes in it), the filter's (`filtPos`: CUT and RES with their routes and lanes, ENV). No other colour on a cube.

**Pixel rules.** A cube is drawn on few pixels, so each thing has one size, in logical px (`K.cube.PIX`), and no
alpha: near edges (those in front of the middle) 2 px in the cube's light colour, far edges 1 px; no dotted lattice, but
the 8 corners as 3 px squares and at most 9 strong ticks an axis, 2 px wide and 7 long. The point is a solid white disc
7 px across, outlined 1 px dark, ringed 2 px in its colour, outlined again: 15 px (13 on a space under 60 px); its drop
line and floor shadow 1 px solid. The path edited is 2 px, the others 1 px; a place is a 7 px square outlined 1 px dark;
the leg under the pointer is drawn white; a place is grabbed twice in every view, FRAMES too: its reach (4 px past it)
under all the handles, its own 13 px square over them, so crowded places stay apart. A named place's button by touch says
its name whole (a word a line where it is tall and narrow) or a shorter true one (3/8), never cut short. Behind every cube one flat dark panel colour (`well`) and a 1 px frame. What
is read (a wave, a response) is drawn 2 px in the cube's colour. Text is the small pixel font only, on a dark backing;
an axis's name is whole or not drawn, outside the pad (in a band over it and under it); in WIRE out past its axis's
corner, never pushed back onto the cube's edges; always inside the cube's own box. Every handle is grabbed at
least 13 px square (26 px on LO-RES, `LO.MIN`) and 4 px past what is drawn; a drag of empty WIRE turns it only after
4 px. The **ladder**, by the picture's size (the shorter side, or a wide box's mean side, at most half again the
shorter): under 40 px a glyph; to 70 px the point on one face (X across, Y up), no lattice, no names; to 110 px SLICES as
two pads (X-Y and Z-Y; FRAMES, RIBBON and TORUS stay, unnamed); above, the view in full. Nothing jitters: a still cube
draws the same pixels frame after frame. `K.cube.state(id).m` says what was drawn, for the tests.

**EXPAND.** Every cube 40 px or larger has a 13 px EXPAND square at its top right (the CUBE page excepted: it is the
cube large already). It, or Enter on the cube last touched (`cube.focus`), lays that cube over the page: a large WIRE
with SLICES beside it and the RIBBON of its paths under them; down the right a field per axis in the field's own units
(the chosen point's, of several), bound to the same command, so a typed value is one undo step and a right-click still
modulates; what is read there drawn large; the page's own rows (`o.extra`) in one column; the song's PATHS. A drag with
Shift moves a tenth of the speed; arrow keys step the value (Shift with up and down: the third axis). The same square,
Escape or a click outside closes it, and the page behind is as it was (its view and turn kept apart). On LO-RES EXPAND
is a finger's button among the cube's own (REC, WANDER: a square on the cube would cover it) and makes the cube fill the
whole screen, the transport and the tabs covered: a band at the top with its name and BACK (a finger's size, the one way
back), SLICES under it with finger-sized fields. A field whose axis's places all have names (an LFO's shapes) is a list of
them to tap (the kit's menu, over the screen); a number is typed on the number pad in the units the field shows (3 for
3 M). A cube by touch that is only a
picture (no point of its own to place, no path to edit: the singer's) has no EXPAND: laid over the screen it would hold
nothing more.

**One main cube a page.** Other cubes on the page are small and open onto it.

**LO-RES** is a cube, a point and a path (`LO.cube`): SLICES under the finger (each pad two axes, the third the
next pad's), its named places big buttons beside it (a tap goes there, a hold adds it to the path), REC and WANDER, a
held gesture recorded as a path. Lists and fields remain only for what is not a place: a name, a file, a lyric.

**Where no cube.** A page whose values fail the test stays bars. A forced cube is worse than a slider.

## 14. Pictures

An effect's face shows what it does, measured from its own program (docs/PICTURES.md). Its handles sit on the
drawing.

**When a picture, a cube or bars.** A picture when the effect's sound has a shape that its knobs move: repeats in time
(taps), gain against frequency (response), out against in (transfer), one period of a movement (cycle), a place
(field). An SPL effect names it (`picture`, `handle`); a built-in takes its port's, by data (`M.FX_PICTURE`). An effect
whose sound has no such shape (chance, noise, pitch, a key it listens to) has its SETTING cube as its face. Values
that are neither a shape nor a place stay bars. No radar (that is a modelled instrument's alone, rule 9), and nothing
drawn that can be dragged but means nothing.

**Sizes.** By the shorter side: under 40 px a glyph; under 70 px the drawing alone; from 70 px the handles and their
values in units under it, each whole or left out.

**Handles.** One to three: a point (across and up) and rails (shade) at the right edge. Each handle is bound to the
command its setting already has, and a drag is one undo step. The point goes where the pointer goes. A frequency on a
response stands at that frequency on the curve (FILTER's square on its peak). A handle moves the setting that shapes
the drawing now (TREMOLO's SYNC once it is in time, else RATE), and while a path plays the point moves with it. Handles are
grabbed at least 13 px, or 26 px on LO-RES (`LO.MIN`), inside the frame. A still picture is measured once and kept.
While a handle is dragged, the page shows a draft of the picture, and the whole picture when the handle is let go.
The screen measures at most one picture a frame.

**The cube behind EXPAND.** The picture carries the cube's own EXPAND corner (on LO-RES, a finger's button beside it).
EXPAND shows the cube large, with the picture large beside it, drawn at the cube's point, or where a path has the point
while the song plays. REC, WANDER, RETRACE, KEEP and the PATHS panel are there (on LO-RES, REC and WANDER). The other
settings stay beside the face.

## 15. Icons

Every icon is drawn twice: as an SVG in the icon library, `tools/icons/svg` (pointers in `tools/icons/svg/pointers`),
and as a bitmap. PIXEL (the look, `G.look`) draws the bitmaps; SMOOTH draws the SVGs, antialiased at any scale, in the
box the bitmap would take. A new icon ships as an SVG first and its pixel form second.

**The style.** A 24 x 24 grid, a round 2-unit stroke in `currentColor` (the ink the caller passes), plain shapes
(`path`, `circle`, `ellipse`, `rect`, `line`, `polyline`, `polygon`), at most one accent colour, written
`style="fill:var(--accent,#rgb)"` (or `stroke:`): the colour passed in, else its own. A detail may be 1, 1.5, 2.5 or 3
units and an echo may fade (`opacity`). The same object as the bitmap, readable at 12 px. Draw it; never trace the
bitmap.

**Adding one.** Draw `tools/icons/svg/<name>.svg`, its name with `:` written `.` and a space `+` (`fx:TAPE ECHO` is
`fx.TAPE+ECHO.svg`); a pointer adds `data-hot="x y"`. Then `node tools/make_icon_svgs.mjs` writes
`ui/os/toolkit/iconsvg.js`, and the bitmap follows (tools/icons/src, `node tools/make_icons.mjs`). The library's
Icon part (`ui/components.html?c=icon`) shows them all.

**The check.** `node tools/make_icon_svgs.mjs --check` and `node tests/icons-svg.test.mjs` fail when an icon or a
pointer has no SVG, when a file breaks the style, or when `iconsvg.js` is stale. An icon without its SVG draws its
bitmap under SMOOTH until it has one.

## 16. The Studio's knobs and sliders

One family (`ui/hw-controls.js`, `ui/hw-controls.css`), on every rack, lab and SPL panel; SYS > COMPONENTS shows it.
The machine draws the same knob on its canvas (`G.knob`, `G.slider`).

**Which.** A **knob** for one setting turned by ear: a frequency, a resonance, a drive, a pan. A **slider** when the
eye compares values, or reads a place: an envelope's four times together, a mixer's levels, a filter's bands, a row of
steps, a crossfader. A **switch** for two states. In rows and lists, where there is no room for either, the **bar**
(`p_slider`), with its name and value inside it. Do not mix knobs and sliders inside one group.

**The drawing.** Flat: a cap, one line on it, and the travel in a ring (a slot) outside it. The line says where; the
ring's colour says how much. A knob turns 270 degrees. A value that goes both ways has a mark at zero and is lit from
there. A setting of 16 places or fewer has a mark at each. A route's reach is a thin blue band outside the ring, a dot
where it is now. Three sizes: `sm` a trim or a step, `md` the standard, `lg` the panel's one main control. The name is
above, the value under it with its unit, in no width of its own, so nothing moves as it changes. A panel's colours are a
skin (`SKINS`), and only colours.

**The hands.** Drag up or down (a slider along itself, or press where it should go). Shift is ten times finer.
The wheel, the arrows (with Shift, one step), Page Up and Page Down (a tenth), Home and End. A double-click resets.
Type a number, or click the value: `1.2k`, `240 ms`, `L30`. Hertz and times turn by ratio, so an octave is the same
turn anywhere. Zero holds a little. One drag is one undo step.

**In SPL.** `p_knob(label, lo, hi, step, value, text, action, opts)` and `p_fader(...)` with the same arguments;
`p_fader_bank([...])` puts sliders side by side. The options are in `ui-prim.spl`.

    p_knob("CUTOFF", 20, 20000, 1, hz, none, {do: "set_cut", quiet: true}, {unit: "Hz", def: 1000})
    p_fader("LEVEL", 0, 100, 1, level, none, {do: "set_level", quiet: true}, {unit: "%", vertical: false})

## 17. Words

For labels, help, lessons and these documents.

- **Short sentences, everyday words.** Say what to do and what to listen for. One question at a time.
- **The ear first, the term second.** "Notes that do not fall on the beat" comes before "syncopation".
- **Use the musician's name for a thing**: pattern, section, chord, echo. Do not make up names, and call a thing the
  same everywhere.
- **Sentence case** for headings, tips and sentences. Capitals only for the short labels on controls, and when a
  sentence names one: press RUN.
- **No marketing and no metaphors.** Say what it does. Leave out "powerful", "simply", "just" and "magic".
- **Numbers have units**: 1.2 kHz, 240 ms, 8 bars.
- **An error says what is wrong and what to try**, and names the line or the control. "Add ) to close (" is one.
- **A label is a verb if it does something**, and at most 12 characters in the full machine.
- **Say what is a guess**: which parts of a historical example we made up, and what a model leaves out.
- Words in a script are collected for translation. Put values in with `format`, and do not join sentences with `+`
  ([Words and translation](../ui/spl/CONTRIBUTING.md#words-and-translation)).

## 18. The Studio's parts

LIBRARY, COMPONENTS (`ui/components.html`) shows every part: its pieces, sizes, states, keys and address. The examples
are the Studio itself, running on a song that is not kept, so an example cannot differ from the app. A new part gets an
entry in `ui/kit/library-parts.js`. This section is the rules the parts share.

**Sizes.** A control is 30 px (`--btn-h`), one in a row's head 24 (`--sq`), one under a finger 44
(`@media (pointer: coarse)`), or 24 where a dense grid has no room. Nothing pressed is smaller than 24. Nothing runs off
a screen 390 px wide.

**The square.** Every option in a row's head is one 24 px square: a picture, or one letter (`p_sq`; `p_btn` with no
label). Its name is spoken, and shown on hover. Squares that belong together share their edges. A row's name comes
first, its options next, and its three LFOs last, at the right edge. An LFO is a faint line until it moves something.

**Many buttons.** Eight or more different buttons side by side are a fault
([BUTTON-CLUSTERS.md](ux/BUTTON-CLUSTERS.md)). Say what the person came to do, and then:

| They are | Make them |
| --- | --- |
| one of a few | `p_seg`, a row of choices, with a picture each when it has a shape |
| one of many | a picker: search, groups and a picture of each (`ui/kit/picker.js`) |
| done now and then | `p_more`, or a menu named by what it is about |
| done in order | `p_steps`, one main action a step |
| for what is selected | beside the selection, and only while there is one |

A grid that is played or drawn on (pads, steps, keys, a lattice) is an instrument, not a cluster.

**A picture tells the truth.** An effect's picture is what it did to a test sound, measured in the engine
(`ui/kit/fx-measure.js`). A picture that is only modelled, or a lamp nothing drives, is not drawn as if it were.

**An icon and a home.** Each effect, sound, picture, lab, course and page has an icon (`ui/kit/icons.js`), a preview,
one place in the LIBRARY and an address.

**Values on the thing itself.** What is set per note, clip or point is shown on it and changed there: a note carries its
own velocity as a line along its foot, and a drag on the note changes that note alone. A lane below shows them all.
Things chosen together keep their differences.

**An instrument opens in the window** (`ui/kit/window.js`), over the timeline and never instead of it: the song goes on,
and the page above a docked window ends where the window begins. A tab for each open instrument. What is inside fits any
width from 390 px.

**What joins what** (`ui/kit/patch.js`). A signal goes one way: a thin line with an arrow, as thick as it is strong. A
joint goes both ways: a double line between two diamonds. The two are told apart by their form, not only their colour. A
line never passes behind a part it is not joined to. The same patch is also a list, where everything can be done.

**A patch of models** (`ui/kit/net.js`). The patch, with what is in hand beside it: a unit's inputs in their own units, a
cable's amount, a joint's kind. Two players cannot be joined, and the picture does not let you try; for the rest the
engine says whether the patch plays, in one line at the foot. In a cube, one corner is edited at a time, and the place
between them is a dot on a square.

**Keys.** Tab goes from group to group; the arrows move inside one (`k-rove`). Enter or Space does it, Escape closes the
top thing and gives the focus back. Focus is a 3 px blue line. A thing that can be dragged can be moved by keys too.

**Contrast.** Words are 4.5 to 1, edges and marks 3 to 1. White on green, orange, cyan or amber is not: use `#111`
(`raw_ink_on`). Colour is never the only sign.

**Motion** stops for a person who asks for less (`S88Kit.reduced()`), and a picture still shows its last state.

**Nothing there, or something wrong.** `p_empty` is an icon, what is missing and the button that adds it. `p_error` is
what went wrong and what to try.
