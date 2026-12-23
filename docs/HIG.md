# STELLATE 88: interface rules

These rules are strict. A rule that cannot be kept is changed here first. The numbers stay: code and tests name them.

They are for the Studio (`ui/index.html`), its lessons, its loops and its tutorials. Its screens are SPL
(`ui/spl/libraries/ui-*.spl`), with `ui/hw-controls.js` for knobs and sliders and `ui/raw.css` for the look. To see its
parts, open LIBRARY, COMPONENTS.

The aim is the fewest kinds of thing on screen. Many things on a screen is fine when they are clearly grouped; many
*kinds* of thing is not.

## 1. Few elements

Everything on screen is one of a few parts. A page never draws its own version of one.

| Element | For | In SPL |
|---|---|---|
| Button | an action, or a switch | `p_btn`, `p_sq`, `p_toggle` |
| Choice | one of a few | `p_seg` |
| Menu | one of many, or actions about one thing | `p_menu` |
| Knob, slider, bar | a value you set by ear or compare by eye ([16](#16-the-studios-knobs-and-sliders)) | `p_knob`, `p_fader`, `p_slider` |
| Field | a name, a search, a script | `p_field` |
| Cube | a place in a wave set | `p_cube` |
| Picture | an effect, a wave, an envelope | `p_fx_vis`, `p_wave` |

`p_cube` is the one control for a cube, and [fx-pictures.js](../ui/kit/fx-pictures.js) the one that draws an effect.
[Section 18](#18-the-studios-parts) has the rules the parts share.

## 2. Sizes

A control is 30 px high, 24 in a row's head, and 44 under a finger. Nothing pressed is smaller than 24. The sizes and the
spaces are variables at the top of `ui/raw.css`; a page does not write its own. Things in a column share their edges, so
names start on one line and values end on one line.

## 3. Type

The sizes are in `ui/raw.css`. A label is short and never cut off: if it does not fit, it is left out whole or the layout
changes. Sentences (lessons, help, tips) are sentence case. An action's label is a verb.

## 4. Color says what a thing belongs to

Color is never decoration and never the page's.

| Color | Means |
|---|---|
| a track's color | this is that track's |
| an effect family's color | this is that kind of effect |
| green | go: the main action, what is playing |
| red | recording; destroys something |
| amber | the thing chosen |

A control takes the color of what it belongs to. No hex colors outside the palette in `ui/raw.css`. Color is never the
only sign.

## 5. A page's head

A page starts with its name. Its views are a row of choices, never a button that renames the page. Its actions are few;
the rest go in a menu.

## 6. Three depths

| Depth | Where | What goes there |
|---|---|---|
| Always | on the page | what you touch every session |
| More | folded, or in a menu | what you set once a song |
| Deep | SPL, the console, the manual | what you set once in a while: codecs, bit depths, machine settings |

What a song keeps can be set by a command, so nothing pushed down is lost: it can be typed, scripted and found in the
manual. When in doubt, push it down.

## 7. One home

A thing has one home page. Elsewhere it may appear only as a link that goes there. The exceptions are the
transport, undo and redo, and a track's mute and solo.

## 8. Nothing for nothing

What is not there is not drawn. No empty panel, no row of empty slots, no caption over nothing: one button that
adds the first one. A control that cannot be used now is dimmed only when it will be usable on this page in a
moment; otherwise it is absent.

## 9. Show it

Whatever has a shape is drawn, wherever it is named, however small. A person should see what a setting does before they
hear it.

- A wave is its cycle, an envelope its level over a note, a filter its response, audio its waveform, a cube its waves
  and the point.
- A choice among shapes shows each shape in its menu, and the one chosen on the control.
- A list of sounds or effects shows each one's picture beside its name.
- A picture may exaggerate to be seen. It may not lie about which way is more.
- It stands still for a person who asks for less motion.

**The picture is the control.** Where a picture of the thing exists, you move the picture: an envelope's corners, an
effect's picture ([14](#14-pictures)), a cube's point. Use a point for two values turned together, a cube for three that
are one place, and knobs, sliders or bars for everything else.

## 10. Modulate from where you are

A value that can move is set moving where it stands: an LFO is beside the thing it moves, and a route's reach is drawn
on the control ([16](#16-the-studios-knobs-and-sliders)). Nobody has to go to another page first.

## 11. Fewer steps

- A command that needs something first makes it, with a default (a table operator, a group, a selection of
  everything). It does not send the person away to make it.
- No confirmation for what undo puts back.
- A prompt comes filled in with a good answer.
- A list's first row is the likely choice; a double-click does the obvious thing.

## 12. Declared, not drawn

A page is a list of parts in SPL, not drawing code. A lesson's panels are declared too, with the
[sdk library](../ui/spl/libraries/sdk.spl). A **face** ([ui/spl/faces](../ui/spl/faces/README.md)) lists the commands of
a panel, their rows and their shapes.

## 13. Cubes and paths

A cube is a place to be; a path is what you do there. [CUBE.md](CUBE.md) has the theory and what the song keeps.

**When a cube.** Three values that are one place are a cube; two are a point; one is a knob, a slider or a bar. The test,
all three or it stays separate: a small move makes a small change; each axis has a name from the field's own words
(DENSITY, not PARAM 2); the corners can be shown. A forced cube is worse than a slider.

**Every effect has a setting cube.** Its three most musical settings are data beside its definition (`M.FX_CUBE`, or an
SPL effect's `cube` line), and each axis says how it is read: STEP (a delay's divisions, a list), octaves (a cutoff),
decibels (a gain), decay (feedback, as repeats), slope (a ratio). An effect with a picture shows the picture.

**Paths.** Anything that changes over time is a path: an envelope, a morph, automation, a chord progression, a scene
order, a tune. A path is a named, colored thing in the song's paths. It belongs to no one cube.

**Hands.** A drag on the point moves it, one undo a drag. The arrow keys move it from wave to wave. A double-click puts it
in the middle.

## 14. Pictures

An effect's face shows what it does, measured from its own program ([PICTURES.md](PICTURES.md)). Its handles sit on the
drawing.

**When a picture.** When the effect's sound has a shape that its knobs move: repeats in time (taps), gain against
frequency (response), out against in (transfer), one period of a movement (cycle), a place (field). An SPL effect names
it (`picture`, `handle`); a built-in takes its port's, by data (`M.FX_PICTURE`). An effect whose sound has no such shape
(chance, noise, a key it listens to) shows its settings. Nothing is drawn that can be dragged but means nothing.

**Sizes.** By the shorter side: under 40 px a small drawing that opens the effect; from 70 px names and values under it,
each whole or left out.

**Handles.** One to three. Each is bound to the setting it already has, and a drag is one undo step. The point goes where
the pointer goes. While a handle is dragged the page may show a draft, and the whole picture when it is let go.

## 15. Icons

Every icon is an SVG in the icon library, `tools/icons/svg` (pointers in `tools/icons/svg/pointers`).
[METAPHORS.md](icons/METAPHORS.md) lists them, with what each one shows.

**The style.** A 24 x 24 grid, a round 2-unit stroke in `currentColor` (the ink the caller passes), plain shapes
(`path`, `circle`, `ellipse`, `rect`, `line`, `polyline`, `polygon`), at most one accent color, written
`style="fill:var(--accent,#rgb)"` (or `stroke:`): the color passed in, else its own. A detail may be 1, 1.5, 2.5 or 3
units and an echo may fade (`opacity`). Readable at 12 px.

**Adding one.** Draw `tools/icons/svg/<name>.svg`, its name with `:` written `.` and a space `+` (`fx:TAPE ECHO` is
`fx.TAPE+ECHO.svg`); a pointer adds `data-hot="x y"`. Then `node tools/make_icon_svgs.mjs` writes
`ui/kit/iconsvg.js`, and [icons.js](../ui/kit/icons.js) draws it. The library's Icon part
(`ui/components.html?c=icon`) shows them all.

**The check.** `node tools/make_icon_svgs.mjs --check` and `node tests/icons-svg.test.mjs` fail when an icon or a
pointer has no SVG, when a file breaks the style, or when `iconsvg.js` is stale.

## 16. The Studio's knobs and sliders

One family (`ui/hw-controls.js`, `ui/hw-controls.css`), on every rack, lab and SPL panel; SYS > COMPONENTS shows it.

**Which.** A **knob** for one setting turned by ear: a frequency, a resonance, a drive, a pan. A **slider** when the
eye compares values, or reads a place: an envelope's four times together, a mixer's levels, a filter's bands, a row of
steps, a crossfader. A **switch** for two states. In rows and lists, where there is no room for either, the **bar**
(`p_slider`), with its name and value inside it. In the DAW and on the surface, a control's shape, colour and
picture come from its job ([DAW.md](DAW.md)), so a group may hold a knob and a slider.

**Modules.** More than six controls together are divided into modules, each with a name of its own that says what the
module does: Pitch, Copies, Vibrato. Six is the most in one that has no reason to be longer. A long row that is one
thing (steps, partials, bands, a mixer's strips) is one module. `S88Controls.modules(title, controls, map)` does it.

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

**On a rendered panel** (every rack, `ui/kit/parts.js`) the same three are pictures of real ones, rendered by
`tools/blender`: `renderKnobHtml({part: true, cap: '#1f62c4'})`, and so the slider and the switch. Hands, keys and names are
the same; only the drawing differs. Cap colours say what a control is for, one colour for one job. Every word is printed in
the panel's own alphabet (`ui/kit/lettering.js`), its letters spaced by eye and its pen as fine as the word is small. A panel's names
are one size; a long one makes its column wider. The value takes the name's place while it is touched. Panels are packed, the
Matrix Cabinet's by `ui/kit/rack-panel.js` and the rest by `ui/os/core/rack-case.js`: each is as narrow as its parts can stand,
and knobs grow to fill their room.
Each family of racks has its own knobs, jacks, metal and case ([RACKS.md](RACKS.md#how-a-rack-is-drawn)); a new one picks from the
parts before it adds any. A picture comes only when a part that needs it is on the screen; until then each part is drawn flat in its place and colour.
Do not mix the two drawings on one panel. COMPONENTS, Panel parts, shows them.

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
- **A label is a verb if it does something**, and short enough to be read whole.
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
(`raw_ink_on`). Color is never the only sign.

**Motion** stops for a person who asks for less (`S88Kit.reduced()`), and a picture still shows its last state.

**Nothing there, or something wrong.** `p_empty` is an icon, what is missing and the button that adds it. `p_error` is
what went wrong and what to try.
