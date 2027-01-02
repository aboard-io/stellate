# STELLATE 88: interface rules

Use these rules to review controls across Stellate. If a requirement needs to change, update this guide first. Keep the numbers stable because code and tests refer to them.

The main page (`ui/index.html`) and framed studios, labs, racks and lessons (`ui/room.html`) share variables from `ui/kit/plain.css`. Reuse the [controls](DAW.md#controls) in `ui/kit/plain.js` and `ui/kit/controls.js`. Inside a frame, `ui/room.css` also styles components from `ui/kit/labs.js`, `ui/kit/kit.js` and `ui/hw-controls.js`.

**Visual hierarchy.** Use a light gray background, raised white buttons with rounded corners and soft shadows, and inset fields and selected values. Reserve dark ink for the primary action and active states. Avoid decorative outlines and keep keyboard focus visible. Set labels in Avenir and reserve `--code` for code.

Hardware panels, STELLATE 85 and drawn worlds keep their distinct visual styles. Use shared controls around and above them.

Group related controls before adding new control types. A large panel can stay readable when every group uses familiar parts.

Instruments and effects have a stricter standard of their own, and it says which of them may look like nothing else: [PLUGIN-STANDARD.md](PLUGIN-STANDARD.md).

## 1. Few elements

Everything on screen is one of a few parts. A page never draws its own version of one.

| Element | For | On the page |
|---|---|---|
| Button | an action, or a switch | `S88Plain.action`, `S88Plain.h('button')` |
| Choice | one of a few | `S88Plain.choice` |
| Menu | one of many, or actions about one thing | `S88Plain.menu` |
| Knob, slider, bar | a value you set by ear or compare by eye ([16](#16-the-studios-knobs-and-sliders)) | `S88Plain.knob`, `fader`, `slider`; `S88Controls.control` chooses |
| Field | a name, a search, a script | an input; in a frame, class `p-field` |
| Cube | a place in a wave set | `S88Controls.cube` |
| Picture | an effect, a wave, an envelope | `ui/daw-parts.js` |

[Section 18](#18-the-studios-parts) has the rules the parts share.

## 2. Sizes

Use size and spacing variables from `ui/kit/plain.css`. Standard desktop buttons are 30 px high. Compact rows allow 24 px and touch targets need at least 44 px. The smallest interactive target is 24 px. Align names and values to common column edges.

Use `S88Plain.action(label, props, options)` for a labeled button. The default is a raised white button. Use `variant: 'primary'` for the main action, `'quiet'` for a supporting action, `'toggle'` with `aria-pressed` for a switch, and `'danger'` for destructive actions. Pass a command ID as `command` to use its icon, or choose a `symbol` from the library. The caller supplies `onclick`. Keep the label meaningful on its own. Use `compact: true` in dense desktop rows.

InfoSliders share the fill and notch colors in `ui/kit/plain.css`. Set the track color through `--c` so horizontal controls and vertical faders use the same contrast.

## 3. Type

Use the type scale in `ui/kit/plain.css`. Keep readable text at least 11 px high and use tabular figures for changing numbers. Write short labels in sentence case. Start action labels with a verb. When space runs out, change the layout or omit an optional label in full. Keep the accessible name.

## 4. Color says what a thing belongs to

Color is never decoration and never the page's.

| Color | Means |
|---|---|
| a track's color | this is that track's |
| an effect family's color | this is that kind of effect |
| green | go: the main action, what is playing |
| red | recording; destroys something |
| dark ink | what is on, or chosen |

A control takes the color of what it belongs to. No hex colors outside the palette in `ui/kit/plain.css`. Color is never the
only sign.
Each numbered effect part keeps its slot color and line pattern across views, with a heavier neutral line for the combined result.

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
[sdk library](../ui/spl/libraries/sdk.spl).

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

Every icon is an SVG in the icon library, `tools/icons/svg`.
[METAPHORS.md](icons/METAPHORS.md) lists them, with what each one shows.

**The style.** A 24 x 24 grid, a round 2-unit stroke in `currentColor` (the ink the caller passes), plain shapes
(`path`, `circle`, `ellipse`, `rect`, `line`, `polyline`, `polygon`), at most one accent color, written
`style="fill:var(--accent,#rgb)"` (or `stroke:`): the color passed in, else its own. A detail may be 1, 1.5, 2.5 or 3
units and an echo may fade (`opacity`). Readable at 12 px.

**Adding one.** Draw `tools/icons/svg/<name>.svg`, its name with `:` written `.` and a space `+` (`fx:TAPE ECHO` is
`fx.TAPE+ECHO.svg`). Then `node tools/make_icon_svgs.mjs` writes
`ui/kit/iconsvg.js`, and [icons.js](../ui/kit/icons.js) draws it.

**The check.** `node tools/make_icon_svgs.mjs --check` and `node tests/icons-svg.test.mjs` fail when an icon
has no SVG, when a file breaks the style, or when `iconsvg.js` is stale.

## 16. The Studio's knobs and sliders

One family (`ui/hw-controls.js`, `ui/hw-controls.css`), on every rack, lab and SPL panel.

**Which.** A **knob** for one setting turned by ear: a frequency, a resonance, a drive, a pan. A **slider** when the
eye compares values, or reads a place: an envelope's four times together, a mixer's levels, a filter's bands, a row of
steps, a crossfader. A **switch** for two states. In rows and lists, where there is no room for either, the **bar**
(`p_slider`), with its name and value inside it. In the DAW and on the surface, a control's shape, colour and
picture come from its job ([DAW.md](DAW.md)), so a group may hold a knob and a slider.

**Modules.** Split groups of more than six controls into named modules such as Pitch, Copies and Vibrato. A row of steps, partials, bands or mixer strips can stay together because users compare adjacent values. Use `S88Controls.modules(title, controls, map)`.

**The drawing.** Flat: a cap, one line on it, and the travel in a ring (a slot) outside it. The line says where; the
ring's colour says how much. A knob turns 270 degrees. A value that goes both ways has a mark at zero and is lit from
there. A setting of 16 places or fewer has a mark at each. A route's reach is a thin blue band outside the ring, a dot
where it is now. Three sizes: `sm` a trim or a step, `md` the standard, `lg` the panel's one main control. The name is
above, the value under it with its unit, in no width of its own, so nothing moves as it changes. A panel's colours are a
skin (`SKINS`), and only colours.

**Gestures.** Drag knobs vertically and sliders along their track. Press the desired point on a slider to jump there. On hardware controls, Shift makes a drag ten times finer. Use the wheel or arrows, Shift with an arrow for one step, Page Up or Page Down for a tenth of the range and Home or End for the limits. Double-click to reset. Type a number or click the value to enter `1.2k`, `240 ms` or `L30`. Frequency and time use ratios, so each octave takes the same turn. Values near zero snap gently to it.

```include
source:plain-value-gestures
```

**In SPL.** `p_knob(label, lo, hi, step, value, text, action, opts)` and `p_fader(...)` with the same arguments;
`p_fader_bank([...])` puts sliders side by side. The options are in `ui-prim.spl`.

    p_knob("Cutoff", 20, 20000, 1, hz, none, {do: "set_cut", quiet: true}, {unit: "Hz", def: 1000})
    p_fader("Level", 0, 100, 1, level, none, {do: "set_level", quiet: true}, {unit: "%", vertical: false})

**On a rendered panel** (every rack, `ui/kit/parts.js`) the same three are pictures of real ones, rendered by
`tools/blender`: `renderKnobHtml({part: true, cap: '#1f62c4'})`, and so the slider and the switch. Hands, keys and names are
the same; only the drawing differs. Cap colours say what a control is for, one colour for one job. Every word is printed in
the panel's own alphabet (`ui/kit/lettering.js`), its letters spaced by eye and its pen as fine as the word is small. A panel's names
are one size; a long one makes its column wider. The value takes the name's place while it is touched. Panels are packed, the
Matrix Cabinet's by `ui/kit/rack-panel.js` and the rest by `ui/os/core/rack-case.js`: each is as narrow as its parts can stand,
and knobs grow to fill their room.
Each family of racks has its own knobs, jacks, metal and case ([RACKS.md](RACKS.md#how-a-rack-is-drawn)); a new one picks from the
parts before it adds any. A picture comes only when a part that needs it is on the screen; until then each part is drawn flat in its place and colour.
Do not mix the two drawings on one panel.

## 17. Words

For labels, help, lessons and these documents.

- **Short sentences, everyday words.** Say what to do and what to listen for. One question at a time.
- **The ear first, the term second.** "Notes that do not fall on the beat" comes before "syncopation".
- **Use the musician's name for a thing**: pattern, section, chord, echo. Do not make up names, and call a thing the
  same everywhere.
- **Sentence case** everywhere, labels too: Start again, not START AGAIN. Capitals only for abbreviations (LFO, EQ, MIDI, CV,
  SPL), for notes and chords, and for what is printed on a hardware panel. `S88MusicLabels.sentence` turns a song's own names.
- **No marketing and no metaphors.** Say what it does. Leave out "powerful", "simply", "just" and "magic".
- **Numbers have units**: 1.2 kHz, 240 ms, 8 bars.
- **An error says what is wrong and what to try**, and names the line or the control. "Add ) to close (" is one.
- **A label is a verb if it does something**, and short enough to be read whole.
- **Say what is a guess**: which parts of a historical example we made up, and what a model leaves out.
- Words in a script are collected for translation. Put values in with `format`, and do not join sentences with `+`
  ([Words and translation](../ui/spl/CONTRIBUTING.md#words-and-translation)).

## 18. The Studio's parts

The rules the parts share, in the rooms that open in a frame.

**Sizes.** A control is 30 px (`--btn-h`), one under a finger 44
(`@media (pointer: coarse)`), or 24 where a dense grid has no room. Nothing pressed is smaller than 24. Nothing runs off
a screen 390 px wide.

**Many buttons.** Eight or more different buttons side by side are a fault.
Say what the person came to do, and then:

| They are | Make them |
| --- | --- |
| one of a few | a row of choices, with a picture each when it has a shape |
| one of many | a picker: search, groups and a picture of each (`ui/kit/picker.js`) |
| done now and then | **More**, or a menu named by what it is about |
| done in order | steps, one main action a step |
| for what is selected | beside the selection, and only while there is one |

A grid that is played or drawn on (pads, steps, keys, a lattice) is an instrument, not a cluster.

**A picture tells the truth.** An effect's picture is what it did to a test sound, measured in the engine
([PICTURES.md](PICTURES.md)). A picture that is only modelled, or a lamp nothing drives, is not drawn as if it were.

**An icon and a home.** Each effect, sound, picture, lab, course and page has an icon (`ui/kit/icons.js`), a preview,
one place in the library and an address.

**Values on the thing itself.** What is set per note, clip or point is shown on it and changed there: a note carries its
own velocity as a line along its foot, and a drag on the note changes that note alone. A lane below shows them all.
Things chosen together keep their differences.

**An instrument opens in a room**, and the song goes on. What is inside fits any width from 390 px.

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
as the ink. Color is never the only sign.

**Motion** stops for a person who asks for less (`S88Kit.reduced()`), and a picture still shows its last state.

**Nothing there, or something wrong.** An empty place has an icon, what is missing and the button that adds it. An
error says what went wrong and what to try.

## 19. Menus and lists

What is in a menu is data: `ui/os/app/menus.js` names the commands of each, and `ui/menu-rows.js` draws them. A script reads the same
rows with `view.menu`. `tests/menu-rows.test.mjs` checks the first two rules.

1. **Eight rows at most** at each level. What is left goes under a name that says what it is for.
2. **One order everywhere:** open or edit, add, change, move, share, delete. Delete is last and alone.
3. **Actions, choices and places stay apart.** A choice shows what is chosen. Going somewhere else is in View.
4. **Each thing has one home.** The tempo, the meter, the key and the metronome are under the time, and nowhere else.
5. **A list of more than twelve has a field to find in.** A dropdown that long opens as a menu, with its groups as smaller menus (`ui/kit/plain.js`).

The tree of commands that hardware, the text interface and the search show (`ui/os/core/menu.js`) has nine tops: Song, Arrange, Track, Mix,
Room, Video, Studios, Browser and Settings. A family of commands too big for one place is split by what its commands are for (`SPLIT`
there). No place may hold more than 24 things: `tests/graph.test.mjs`.
