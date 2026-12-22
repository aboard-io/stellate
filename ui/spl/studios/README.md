# Make a studio

[Acid](acid.spl) is both the [phone app](https://3.stellate.app/?studio=acid) and the instrument in **Design → Music Effect → Studios** on the web. Each studio keeps its own draft in the browser. **Full editor** brings that draft into Stellate.

[Pulse](pulse.spl) is a [drum studio](https://3.stellate.app/?studio=pulse). It uses the same player with a single part. Tap a pad to audition it. Choose **Hit** to enter hits, **Accent** to emphasize a hit or **Velocity** to change its strength. Swing applies to the whole song.

## Write a room

A room is a studio with a lesson: [East Coast](east-coast.spl), [West Coast](west-coast.spl), [West 200](west-200.spl),
[Acid Line](acid-line.spl) and [Fux](fux.spl). The file is data. It says `use "room"` and declares `let room = {...}`
with the constructors in the [room library](../libraries/room.spl):

- `title`, and `surface`: `"rack"` (a rack built by a `setup` script, played from its faceplates) or `"counterpoint"`.
- `tuning`, if the music needs one: `"RAST"`, `"BAYATI"`, `"SHUR"`, `"HOMAYUN"`, `"CHAHARGAH"`, `"SLENDRO"`, `"PELOG"`,
  `"JUST"`, `"PYTHAGOREAN"`, `"MEANTONE"`, `"19 EQUAL"` or `"24 EQUAL"`. The room opens in it.
- `steps: true` for a sixteen-step sequencer under the rack, `knobs` for the few controls drawn big, `tempo`, `track`.
  Each control is a `knobrange(module, knob, label, lo, hi)`, or a `sliderrange` of the same five for settings read
  against each other: an envelope's times, a mixer's levels. The first number is the left stop (a slider's bottom).
- `lesson`, a list of `step(goal, show, ask, check, recap)`. SHOW is what the room does once while you watch:
  `cable`, `uncable`, `turn`, `hold`, `listen`, `tune`, `setstep`, `slideon`, `accenton`. CHECK is what it waits for:
  `patched`, `unpatched`, `turned`, `played`, `tuned`, `slides`, `accents`, `changed`, or `both` of two.

To try one, open a room and press **Make your own**. The room's script opens in the editor as *My ...*. Change it
and press **Run**: it opens as your studio and stays on STUDIOS, tagged MINE. A mistake names its line.

Write a check as a result you can hear, not a single control. A player who gets there their own way, before the
lesson asks, is told *You found this yourself*, and the step counts. The recap offers **Hear before** and
**Hear after**. It shows the touches and seconds only when the player asks for them (**How it went**).

### Rooms from other musics

The machine has the tunings above, and samples such as darbuka, koto, sitar, shakuhachi and kalimba. A room in one of
those traditions should be written with someone who plays in it: their goals, their way of teaching, their words for
what you hear. Write it as a room like the others. The text is collected for translation like all script text
(`npm run spl:index`).

### A room written from data

[Genres](genres.spl) is one room for every genre in the catalogue, and it has you write a song in the genre. The
machine makes the band's song for the genre you picked, then empties it to a song to write: a scene group for each
kind of section (its chords still change underneath, so a bar of bass follows them), the band's own parts kept aside.
It hands the room two things: `genre`, the genre's record, and `form`, the song's sections
(`{name: "VERSE", lead: true, parts: [0, 1, 2, 3]}`). [genre-room](../libraries/genre-room.spl) writes the lesson
from them: hear the band, then the most important section first (the chorus, the drop, the head: where the melody
lives), a part at a time on NOTES, then the next section, until every section is yours. What it asks comes from the
genre: the kick read from the drummer's lanes ("put the kick on every beat"), the bass's degrees, chords stacked or a
line, a melody with room to breathe. `writestep(section, part, ...)` shows the band's part once and puts yours back;
`fits(section, part)` checks yours against the genre's rules as you write, each rule shown beside NOTES. Change a
sentence in genre-room and five hundred lessons change.

### A room that listens

[Ear Training](ear.spl) is the `ear` surface: a question played, two or three big buttons, nothing else on screen.
`earstep(goal, ask, choices, need, recap)` makes a step; a choice is `together(label, tones)` (a chord),
`oneafter(label, lines)` (a line, any of several) or `drumhit(label, pad)`, its tones in semitones from a root the room
picks each time. SHOW ME plays each choice once, named; then each pick counts, a wrong one names and plays what it
was, and `heard(need)` right finishes the step. Rooms may `use` the standard library (theory, rhythm, notes, lists), so
the chords come from `chord_tones("7")`, the scales from `scale("MINOR")`.

### Mix, Chords and Form

Three more surfaces, each one thing at a time, kept in their own files (logic `os/app/room-surfaces.js`, drawing
`os/hires/pages/v-room-surfaces.js`; a surface registers itself in `A.roomKinds` and `V.roomViews`).

- [Mix](mix.spl) (`mix`): a band's song playing, every fader down. `mixstep(goal, track, control, to, ask, check,
  recap)` names one control, "level", "pan" or "send" (to the reverb), drawn big; `between`, `under`, `panned` and
  `spaced` check it.
- [Chords](chords.spl) (`chords`): four places and seven numerals in the song's key. `chordstep(goal, ask, want, ends,
  recap)`: WANT the numerals asked ("" any chord), ENDS the numerals the fourth may be.
- [Form](form.spl) (`form`): the band's sections as blocks; your song an order of them, kept from step to step.
  `formstep(goal, ask, example, rules, recap)`, the rules `starts`, `opens`, `twice`, `before`, `ends`, `blocks`; the
  first one missing is named under the blocks. PLAY THE SONG plays the band's song in your order.

### The DJ decks

[DJ](dj.spl) (`dj`) is a lesson on two decks and a mixer (logic `os/app/dj.js`, drawing `os/hires/pages/v-dj.js`).
The same decks are a page of their own, the **DJ DECKS** tile on Studios, where any two songs load.

A deck holds one of the machine's songs: a genre's band, or the song you are writing. An engine of its own renders
it to sound off line (as Render Karaoke does), and the browser plays it, so the two decks keep their own tempos beside
the machine's transport. A deck goes round, so a record never runs out while you practise. Each has PLAY, CUE, SYNC,
a nudge each way, a PITCH of ±8% (tempo and key move together, as on a turntable), HI, MID and LOW that go all the
way to gone, and a fader; the crossfader runs between them. Along the top both decks scroll past on one time scale:
when tempo and beat match, their beat lines stand one over the other.

`room.records` names the two genres. A step is `djstep(goal, controls, set, show, ask, checks, recap)`.

- CONTROLS are the only ones drawn: `"play0"`, `"play1"`, `"nudge1"`, `"pitch1"`, `"low0"`, `"low1"`, `"xf"`
  (0 is deck A, the record playing; 1 is deck B, the one coming in).
- SET is how the decks stand when the step starts: `spin(k)`, `cued(k)`, `pitched(k, pct)`, `tempomatched(k)`,
  `offbeat(k, beats)`, `lowcut(k, db)`, `crossfader(x)`.
- SHOW is what the room does once: `"play"`, `"drop"`, `"nudge"`, `"tempo"`, `"match"`, `"bass"`, `"cross"`, `"mix"`.
- CHECKS must all hold: `spinning(k)`, `ontheone(tol)`, `locked(tol)`, `sametempo(tol)`, `lowat(k, lo, hi)`,
  `crossed(beats)`. The first one that does not hold is said under the beats ("B IS BEHIND: NUDGE IT AHEAD").

## Wire a studio tool

Open [Tape Loop](tool-tape-loop.spl) in Script. Find the three `Cx` nodes. Their values put the first three playback heads a quarter, a half and three quarters of the way around the tape. Try moving the first head to `0.125`. **Run** creates a separate patch in Music Effect Design. The original tool stays in the studio.

For a new tool, copy a `studios/tool-*.spl` file, keep four knobs and four starting values, and follow the [patch format](../README.md#wire-a-dsp-patch). Add its name to the appropriate card in `editorstudios()` in [the studio library](../libraries/studios.spl). The card chooses the order, control and two settings to compare. Regenerate the library with `npm run spl:index` and verify it with `npm run spl:check`.

## Read a studio study

Open **Design → Script → Open → Studios → Tape Study**. Find this call.

```spl
let loop = tool(0, "TAPE LOOP", [62, 68, 55, 45])
```

Click in the number `68`. The line below the editor tells you this is
**Again**, the second of four knobs. Again controls how much of the last
echo feeds back into the tape. The hint shows `68 = 64.6%` because the
feedback tops out at 95%. Click in `62` to see the full loop length in
milliseconds. The four heads are spaced a quarter of that time apart.

To explore the tools without playing or replacing the song, erase the
name between the quotes and press **Tab**. Type `TAPE ` and press **Tab**
again to complete the name. You can use this help in scripts that import
`use "studios"`. **Run** starts Tape Study with an empty song, so save
your current work first.

## Teach a variation

Tap the section number at the top right, then **Learn / Make a variation** in either phone app. The
[studio library](../libraries/studio.spl) supplies the words and the order
of the steps. In your studio map, replace `guide: variation(),` with this
shorter exercise to teach one action.

```spl
guide: {
  title: "Find a sound",
  steps: [
    {goal: "hit", ask: "Choose a drum and tap a step.",
     done: "Press Play. Can you hear where the pattern starts again?",
     miss: "Tap an empty step to put a hit back."}
  ]
},
```

Use up to four steps in order. **hit** checks for a drum hit inside its
loop on a pad that can sound. **copy** waits for a new section with its
own patterns. **vary** compares the drum hits in those two sections.
**compare** waits for the player to launch both and for playback to reach
the first changed step in each one. You can start at **copy** or finish after any step.

Add a `linked` message to **copy** to offer **Repeat** and explain why
the player needs to unlink the patterns before editing. Use `{original}`
and `{copy}` for the section numbers. Before the copy exists, `{copy}`
gives the position where it will go.

In **hit** and **vary**, use `late` when the section ends before the hit.
`{end}` gives the last step the section reaches. In **vary**, optional
`added` and `removed` messages replace `done` according to the first
audible difference. Try `removed: "Listen for the gap on step {step}."`
In the success messages and **compare**, `{drum}` and `{step}` match the
pad and numbered step highlighted in both rows.

Each step needs `ask` and `done`. Use `miss` to help someone who removes
the last hit or makes the two patterns identical again. Each message can
hold up to 160 characters. Running the lesson uses the same controls and
Undo history as editing a draft.

## Set a knob by name

To try Tape Loop on the first track of the current song, open a blank
script and run these two lines. The track needs a free insert slot.

```spl
use "studios"
tool(0, "TAPE LOOP", {length: 62, again: 68})
```

**Length** spaces the echoes. **Again** feeds them back. Open **Mix** to
hear how they interact. The two other knobs, **Tone** and **Mix**, keep
their factory settings. Undo removes the effect.

Type `len` inside the braces and press **Tab** to get `length: `.
Use underscores for spaces, as in `wow_rate` on **Wow and Flutter**.
To inspect a tool without adding it, try `say here.tools["TAPE LOOP"]`.

## Type what you hear

Try the same tool with measurements. Each knob accepts a whole number
from 0 to 100. Knobs that display units also accept a value in quotes.

```spl
use "studios"
tool(0, "TAPE LOOP", {length: "500ms", again: "57%", tone: "1.5kHz", mix: 50})
```

Place the caret in `"500ms"`. The hint reads **63 = 507ms**. Position 63
is the closest the chip can get to half a second. A bare `50` sets the
knob halfway along its travel, which gives a 346ms loop. On an exponential
control, equal moves multiply the time by the same factor.

Type `"500m` and press **Tab** for the rest of the unit. The editor checks
the range before offering a completion. Time accepts `ms` or `s`, frequency
accepts `Hz` or `kHz`, and a multiplier such as Grain Cloud pitch accepts
`"0.5x"` for half speed. Feedback on Tape Loop stops at 95%.

To keep all four echoes in time through a tempo change, give the whole
turn a musical length. Try this on a track with a clear attack.

```spl
use "studios"
let loop = tool(0, "TAPE LOOP", {length: "1 bar", again: "38%"})
```

At **1 bar** the heads are one beat apart. Change the length to
`"2 beats"` for two echoes per beat. You can also use `"1/8"`, `"dotted 1/8"`,
`"1/4"` or `"1.5 beats"`. Type `"1 ba` and press **Tab** to finish the word.
In **Mix → Inserts**, open **Loop** to change the length. **Free ms**
brings back the length slider. These choices apply to the factory Tape
Loop design. Editing its wiring leaves timing in your hands.

To change an existing Tape Loop, use `insert.duration t=0 slot=0 value="2 beats"`.
The tape holds up to one bar. Choose `"Free ms"` to return to milliseconds.
A number from 1 to 16 counts sixteenths. Zero returns to milliseconds.

### Set capture lengths in Loss

Set two loop lengths before recording. In Script, run the following on empty loops.

```spl
loss.length k=0 tracks=1 value="3 beats"
loss.length k=1 tracks=1 value="1 bar"
```

Open Loss. Loop 1 now takes three beats and loop 2 takes four. Undo reverses
both length settings together if you use it immediately after Run.

Raise a send to each loop, then press **REC 1+2** or run `loss.capture`.
The command records all empty track loops with a send. Existing takes
and external inputs stay untouched. If every loop uses Beat they start
on the next beat. Otherwise they wait for the next bar. Count how many
beats pass before the two beginnings meet again.

Type `"2 ba` and press Tab to finish `"2 bars"`. For an uneven loop try
`"7 steps"`. One step is a sixteenth. Loss accepts 1 to 64 steps. The
start grid stays where you set it. For an external input use
`loop.length k=2 value="dotted 1/8"` or choose `"Free"` to stop by hand.

To find a setting without adding an effect, ask the control directly.

```spl
let length = here.tools["TAPE LOOP"].controls[0]
say knobvalue(length, "0.5s")
```

Script checks direct literal settings
before running the study. For calculated settings, `tool` checks the
values before adding the effect. Undo reverses earlier edits from the run.

If a study uses `song.init` and then fails, look for **Song restored** in
Output. Stellate restores the previous song and its undo and redo history.
If another edit intervenes while the study is running, Stellate leaves the
edits in place so you can undo them separately. Playback stays stopped.

## Build a song

A section repeats its patterns for the number of bars you choose. The blue number is the section you’re editing. An amber line shows what’s playing. Tap another number to keep the same part open there. Tap the section number at the top right to get back to the song from any part. Tap a section, then choose **+** to insert an empty section after it. The **two pages** button starts with copies of all its patterns. You can change the copies without changing the original. Tap a part such as **303 A** or **808** to edit its pattern.

## Try a change

Open **Design → Script → Open → All folders → Studios → Acid**. Find this line.

```spl
  sliders: [takebar("cut", "Cutoff"), takebar("res", "Resonance"), takebar("fenv", "Env amount"), takebar("drive", "Drive")],
```

Change `takebar("drive", "Drive")` to `takebar("age", "Age")` and press **Run**.

With **303 A** open, double tap the Age graph in two places. Drag a handle, then tap the step count and shorten the loop. **Copy section** gives the copy its own shape. Tap **Reset** on Age and open section 1 to see the original curve. Use `tone("age", "Age")` for a single slider shared by all sections.

The preview starts empty and leaves your Acid draft alone. Use **Save** to keep a song from the preview. Close the preview to return to your code.

To change the bass sound, replace the name inside the quotes in `voice: "ACID BOX"` with `ACID RU` and press **Tab**. Choose **Run** to try ACID RUBBER. For a different drum kit, type `12-` inside the quotes after `kit` and press **Tab**. Move the cursor just after the number in `padbutton(1, "Snare")` to see which sound that pad plays. The label is yours to change.

Try replacing `res` with `drive` and the label with `Drive`. Type `dr` inside the first pair of quotes and press **Tab** to complete the key. The editor checks literal controls as you type. A message about `sliders[1]` points to the second slider because SPL counts from zero. **Run** also checks values your script calculates.

## Choose the lengths players can tap

In Acid, try replacing these two lists in the studio map and pressing **Run**.

```spl
  sectionBars: [1, 2, 3, 4, 6, 8],
  stepLengths: [4, 7, 8, 12, 15, 16],
```

Tap the step count on **303 A** and choose **15**. Tap the section number at the top right, open
the bar count below **Transition** and choose **3**. The bass plays three
full loops and three more steps. Tap its row to return to the bass.

## Start each part at a different length

In Acid, replace the `parts` line with this one.

```spl
  parts: [looppart(1, "303 A", 15), looppart(2, "303 B", 12), part(0, "808")],
```

Press **Run**, then **Play**. Watch the three amber lines. The first bass
wraps after 15 steps, the second after 12 and the drums after 16.
Change a length and press **Copy section**. The copy keeps your change.
Press **Add section** for empty patterns with the lengths in your file.
Opening a saved song keeps the player's lengths.

In **Design → Script**, open the pencil menu and choose **Studios** to see
all six drawings. Choosing one sets the script header. You can also type
`# @icon studioA` at the top of the script. When the little synth appears,
press **Tab** to finish `studioAcid`. The same preview works inside a pad,
tool or switch. Try typing `drumSn` inside the quotes of its `icon` field.

Drum icons follow the sound loaded on each pad. Switch kits and a ride
can take the place of a bell. For a custom button, replace
`padbutton(0, "Kick")` with `{pad: 0, label: "Kick", icon: "drumKick"}`.
Use the same idea for tools and switches, for instance
`{action: "accent", label: "Stress", icon: "noteAccent"}`. Choose a drawing
with both 12 and 24 pixel sizes from [the icon list](../../../docs/icons/METAPHORS.md).
Mute and Solo temporarily replace the pad picture. The length picker has its
own controls.

For a separate drum loop, replace `padbutton(1, "Snare")` with
`looppad(1, "Snare", 7)`. The snare wraps every seven steps even if you
change the kit length. Other drums still follow the kit. Tap **Kit** to
link the snare again, or open its step count to restore the SPL setting.

Open a part’s step count to see its loop alongside the other parts.
A separate drum or recorded move gets its own row. The optional
`hints.cycles` field supplies the instruction above these rows.

Try typing `par` at the start of a field in `let studio`. Press **Tab** to
complete `parts: `. Inside `hints`, try `dru` for `drums: `. The editor
shows what each hint teaches and can fix a typo such as `drmus` with
**Tab** just before the colon.

## What belongs in the file

Import `use "studio"` and build a map named `studio`. The [library](../libraries/studio.spl) supplies the control constructors. Lists set the order on screen. The first supported layout, `kind: "loop"`, places a drum kit and up to two mono instruments inside each song section. Each part and drum loops independently at any length from 1 to 256 steps.

| Field | What to give it |
| --- | --- |
| `title` | A distinct name for your saves, up to seven capitals and digits, starting with a letter. |
| `voice`, `kit` | Factory names from Sound. Omit the voice for a drum-only studio. |
| `sectionBars` | Optional list of one to eight different whole numbers from 1 to 256. Sets the shortcuts for section duration in bars. |
| `stepLengths` | Optional list of one to twelve different whole numbers from 1 to 256. Parts, individual drums and recorded moves share these shortcuts. The plus and minus buttons still cover the full range. |
| `parts` | Include `part(0, "Drums")` for the kit. Tracks 1 and 2 are optional mono voices. The first listed part opens on launch. Use `part(track, label)` for 16 steps or `looppart(track, label, steps)` to choose a starting length from 1 to 256 steps. |
| `sends` | Use `sendbar(slot, label)` for up to three effect sends. Slots 0, 1 and 2 start as Echo, Ensemble and Hall. |
| `pads` | One to eight controls. Use `padbutton(number, label)` to follow the kit or `looppad(number, label, steps)` for an independent 1–256 step loop. Drum slots run from 0 to 7. The first button starts selected. |
| `tools` | Include `stepbutton("hit", "Hit")` to enter hits. Add `accent` and `velocity` to edit them. Optional `mute` and `solo` buttons affect the selected drum across all sections. You can solo several drums. Mute takes priority. Add `stepbutton("length", "Steps")` to let players choose a separate loop length for each drum in a section. |
| `timing` | Optionally include `timebar("swing", "Swing")`. |
| `switches` | For mono voices, choose from `slide`, `accent` and `tie` with `stepbutton(action, label)`. |
| `group`, `sliders` | For mono voices, a group label and one to four sliders. Use `tone(key, label)` for a setting for that track across sections. Choose `cut`, `res`, `drive`, `fenv`, `age`, `glide`, `width` or `level`. |
| `takebar(key, label)` in `sliders` | A setting you can sketch with handles or record live. Each curve has its own step count and reset. Choose `cut`, `res`, `drive`, `fenv` or `age`. Use a key only once across both slider types. |
| `envelopes` | Optional panels for a mono part. `envpanel("filter", "Filter env")` edits the modulation envelope. `envpanel("amp", "Volume env")` edits the first operator’s volume envelope. Both use the graph from Sound. |
| `recordLabel` | Optional button text up to 14 characters. The default is **Record moves**. The button appears when the studio includes a `takebar`. |
| `guide` | Optional lesson in Sections. Use `variation()` or supply a title and steps. |
| `hints` | Instructions for `drums`, `start` (one section) and `song` (multiple sections). Include `bass` and `note` when using mono voices. |

Use each control once per list. The player supplies touch handling, playback, section editing, saving and undo. SPL builds the interface in an isolated session with access to the studio library. It cannot issue song commands while building the interface.

## Put useful Mangles first

The first buttons in **Add mangle** can be different for drums and bass. Try this field in place of Pulse’s `drumMangles`.

```spl
  drumMangles: [manglebutton("ECHO", "Repeat"), manglebutton("THIN", "Leave gaps")],
```

Press **Run**, open **Mangles → Add mangle** and choose **Repeat**. The control keeps your label. The line below it names ECHO and explains what it does. Tap power to compare with the steps you entered.

Use `bassMangles` for the mono parts. Each list is optional and takes one to four different buttons. Labels can have up to 12 characters. Inside the first pair of quotes, press **Tab** after a few letters to find a compatible transformation. The studio shows the other compatible choices below the shortcuts. Removing a shortcut leaves saved patterns intact.

## Add it to the menu

Copy the file here under a lowercase name such as `my-loop.spl`. Use letters, digits and hyphens. The name `preview` is reserved. Give the file its own `@title`, `@icon` and `@about`. Run `npm run spl:index` and `npm run spl:check`, then open `?studio=my-loop` on your local web build. Include the generated catalog in your change.

The instrument button beside **Save** opens the studio picker. Each app
supplies its own name, description and 12 and 24 pixel artwork through
`@title`, `@about` and `@icon`. The catalog reads these without loading the
other studios or their sounds.

[editorstudios()](../libraries/studios.spl) supplies the other four destinations.
Tape, Oscillator and Grains list the chip tools to show on the current
track. Rearrange the entries in a card's `tools` list to change their order.
Each entry gives the listener two settings to try on the same knob.

```spl
{name: "TAPE LOOP", knob: "LENGTH", values: [20, 80], labels: ["Short gaps", "Long gaps"],
 hint: "Four tape heads play the same sound. Can you hear the echoes alternate left and right?"}
```

Use the exact tool and knob names. Each label selects the value at the
same position in `values`. Run `npm run spl:index` to rebuild the catalog.
With the app running on port 8088, run `node tests/browser/studio-tools.mjs`
to check that every comparison points to a real knob.

Tape Loop uses `units: {len: "ms", fb: "%", tone: "Hz", mix: "%"}`
to display measurements. Each key names a KNOB node in the graph.
Use `ms` for seconds shown in milliseconds, `Hz` for frequency, `%` for
a fraction and `x` for a multiplier. The chip supplies the range and curve.
A knob can drive two nodes. Grain Cloud selects `size` for duration because
`rate` would show the number of grains per second instead. Leave a node
out to keep its 0 to 100 setting.

The card's `play` line appears above the keyboard or pads. Write a short
listening cue that works on either instrument. The knob named in each
tool's comparison sits beside the instrument. The other controls follow
in the order used by the chip.

The controls come from the graph's knob names and defaults. Each tool
uses one of the track's three insert slots. Use `?studio=tape` for Tape on Acid
or `?studio=tape&from=pulse` for Tape on Pulse. Opening the panel leaves the song unchanged. Loss
has its own phone player. Its three tabs get their order, names and hints
from the same table. The [machine controls](../loss/machines.spl) and
[LFO](../loss/motion.spl) are shared with the full editor. Keep the IDs
stable when you edit the labels, order or icons. The host handles navigation,
capture and audio storage. Choosing a studio never runs an example or puts
an effect on a track.

The other files here are studies. They build example projects when run. Only files using the studio library appear as playable apps.
