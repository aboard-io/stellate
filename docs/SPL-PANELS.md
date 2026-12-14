# Make a musical tool in SPL

To share your panel, save it as a plain text file under [ui/spl/panels](../ui/spl/panels). Follow the [contribution guide](../ui/spl/README.md#your-first-pull-request) to add it to Notes.

## Try several tools

Choose **Tools** in Notes. Try a transformation and close it to return to the same notes. You can switch between built-in tools without a prompt. If you edit the script, Stellate asks before replacing it. Save your changes in Design before switching.

## Open a panel by touch

In Notes, open the view menu at the top left and choose **Tools**. Pick a tool or choose **Run open panel** for the script in Design. The heading shows whether the tool sees a selection or every note. Scroll down for the preview and listening buttons. Grey notes show the pattern, green notes show additions or new positions, and red notes will disappear. Close with **×** to discard a preview. Applying an edit or making a SUB takes one undo step.

## Find a broken control

In **Design → Script**, try this small panel.

```spl
use "panels"
let title = "Switches"
let panel = [
  steps("gate", "Gate", [1, 0, 1, 0])
]
```

Change the last zero to `2` and press **Run**. The editor names **Gate** and marks line 4, where you made the switches. A switch can be on (`1`) or off (`0`). Correct the value and press **Run** again. If you build a control inside a helper function, the mark takes you to the constructor inside that function. Picture controls use the same checks.

To try a note error, add `let changes = [newnote(0, 0, 1, 130)]` below the panel. Press **Run**. The editor marks the line and tells you that velocity runs from 1 to 127. Change the last argument to `100` and run again. The preview leaves your pattern untouched. If several edits come from one loop, **Edit 2** means the second item in the changes list.

## Light up the keys

Choose **Notes → Tools → Name the interval**. Count C, D, E, F. The fourth letter tells you why C to F♯ is a fourth. Choose **Spell as Gb4**. The count now reaches G, the fifth letter. The same two keys stay lit, six semitone steps apart.

The [study](../ui/spl/panels/interval.spl) uses one pair of names for the keys, label and distance. Try a fixed pair in Script.

```spl
use "panels"
use "pitch"
let title = "Same keys?"
let pair = interval("C4", "Gb4")
let panel = [keylights(pair.name, pitch("C4"), pair.keys)]
```

The keyboard spans one C to the next, inclusive. The first key in the list lights amber and the others light blue. An empty list clears the lights. `interval` keeps the spelling, counts both letters in `number` and returns a signed distance in `semitones`. The keys are in the order you gave them. Try reversing the pair.

## Change one return

In Arrange, open a pattern that plays in several sections. Choose **Edit Notes**, then **Tools** and [Moving accents](../ui/spl/panels/accent.spl). Turn up Strength and compare the original with the preview.

If you went straight to Notes, choose **One Section** (**Section** on touch). Look for the bar range you want. The same scene can appear twice. Pick the later range to change just its return. Moving a slider keeps that choice. You can change your mind until you keep the edit.

**All uses** changes every return. Choose **Only section** to let this one stand out. The section number follows the cell you opened, even during playback. Close the preview and the sections still share a pattern. Keep the accents or save the alternating loop and Stellate makes the copy and the edit together. Undo once to rejoin the original.

The editor supplies this choice automatically. The SPL file describes the edit once.

## Move the hats and hold the beat

In **Notes**, select the hi-hats in a drum pattern. Choose **Tools → Drifting rhythm**. Set **Step shift** to 1, **Variations** to 3 and **Loops each** to 1. Press **Hear the cycle**. Tap along with the kick. When do the hats meet it?

On the first pass you hear your original pattern. The hats move one step later on the second pass, two steps later on the third and three steps later on the fourth. A hit at the end wraps to the start. The kick and snare stay put. Try a negative shift and listen for the difference.

Choose **Make a looping SUB**. The letters A through D below the grid are now ordinary editable variations. Click a letter to see its notes. Set B to two repeats. How long does it take to get home to A? One undo reverses the repeat edit. A second undoes creation of the SUB.

## Play with the space after a note

Select one snare hit with a little silence after it and choose **Tools → Ripple**. The four switches represent the original hit and three possible echoes. Turn off switch 1. Can you still hear where the snare used to land? Turn up **Spacing** and listen to the echoes separate.

The red line through a note marks it for removal. Amber outlines show proposed notes. **Keep the ripples** writes the phrase. **Ripple every other loop** lets the original answer it. Try the same switches on a short melody. [The script](../ui/spl/panels/ripple.spl) decides which echoes fit before the end of the pattern and how much softer each should be.

## Move the accent

Select a phrase with a rest in it. Choose **Moving accents** in Notes. Tap a steady beat while you compare **Original** and **With accents**. At **Every** 3 and **Skip** 0, the first, fourth and seventh attacks stand out. Move **Skip** to 1. Can you keep tapping the same beat?

**Attacks** counts from the first selected note. Notes starting together count once, so a chord moves as a unit. **Steps** counts from the start of the pattern, including empty steps. Try both on the same selection. Turn **Strength** below zero to soften the chosen notes.

[Moving accents](../ui/spl/panels/accent.spl) uses `levels("White marks the original")` to show each input note in time order, low pitch first for simultaneous notes. The white mark shows the original velocity. Green bars grew, amber bars shrank and grey bars stayed put. A removed note leaves only its mark. If there are more notes than pixels, each column shows the highest velocity in its group before and after. Use `roll` to show added notes.

## Write a control

Start with four different pitches on consecutive steps. Open **Design → Script**, paste this script and press **Run**. Compare the two versions. Move the slider down to hear the same notes fall an octave.

```text
use "panels"
let title = "Octave partners"
let amount = slider("oct", "Octaves", -2, 2, 1)
let panel = [amount, roll("Listen to the offbeats")]
let changes = []
for note in here.notes as i
  if note.s % 2 == 1
    let pitch = note.n + 12 * amount.value
    push(changes, {i: i, n: clamp(pitch, 0, 127)})
  end
end
push(panel, button("before", "Original"))
push(panel, button("after", "With partners"))
push(panel, button("stop", "Stop"))
push(panel, button("apply", "Keep"))
```

Change `note.s % 2 == 1` to `note.s % 3 == 0`. Run again. Where does the accent land as you count four beats? Try putting the roll first by swapping the two items in the panel list.

## What the script can see

- `here.notes` contains the selected notes, or all visible notes when nothing is selected. Each note has a step `s` and pitch or drum pad `n`. Notes hidden by shortening a row stay in the pattern and out of the tool.
- `here.lengths[i]` gives the loop length for `here.notes[i]`. On drums, this follows the pad. On pitched tracks, it equals `here.length`.
- `here.order` lists the indices of those notes sorted by step and then pitch. Loop through it when the order matters.
- `here.track`, `here.pattern` and `here.length` identify the current track, pattern and its length in steps.
- `here.values` holds the values the player has changed. A control reads its own key. Every gesture runs the script again. Run starts over with the defaults.

## Follow each drum

Set one pad to five steps and another to twenty. Select a hit on the
last step of each and open **Drifting rhythm**. With Step shift at 1,
both hits move to the first step of their own row. Try a negative shift.

[Drift](../ui/spl/panels/drift.spl) reads `here.lengths[i]` inside the
loop. [Ripple](../ui/spl/panels/ripple.spl) uses the same length to
stop echoes at the end of the pad. **Hear the cycle** advances the SUB
once per kit pass. The five-step pad keeps counting across that boundary.

## What the script returns

Set `title` to a string and `panel` to a list. Its order is the order on screen. Use conditions, loops and functions to build it. Give each slider, choice, text field and bank of switches its own key.

| Expression | What it does |
| --- | --- |
| `slider("turn", "Rotation", -8, 8, 1)` | Returns a control whose `.value` is an integer. |
| `field("name", "Name", 24, "MARA ELLIS")` | Edits one line. Read the string in `.value`. |
| `choice("face", "Typeface", ["NEWS", "ROUND"], 0)` | Opens a menu. Read `.selected` for the name and `.value` for its position, starting at zero. |
| `steps("gate", "Steps", [1, 0, 1, 0])` | Returns one to twelve switches. Read `.value` as a list of zeroes and ones. |
| `presetbutton("turn", "Reverse", -turn.value)` | Sets a control to a value calculated by the script. |
| `caption("Try the other steps.")` | Writes a short line of guidance. |
| `roll("Before and after")` | Draws the original in grey and the proposed notes in green. |
| `levels("Velocity")` | Compares [input and proposed velocities](#move-the-accent) for the selection. |
| `button("after", "Listen")` | Calls a host action. Choose `before`, `after`, `sequence`, `stop` or `apply`. |

### Check a button in Script

Choose a melodic track and open **panels/orbit**. In `button("after", "Hear the rotation")`, put the cursor just after `after` and before the quote. The hint explains what the button does. Replace `after` with `af` and press **Tab** to complete the action.

Replace the line containing **Swap inside and outside** with a reset button. Orbit already uses all its rows.

```spl
push(panel, presetbutton("turn", "Reset rotation", 0))
```

Type `tu` inside the first pair of quotes and press **Tab**. The hint gives the slider’s label and range. A preset uses the key you gave the control, even if you rename its variable. **Run** checks the controls that actually appear, including any you create inside a loop. Try a value of `20` to see the error on the reset button’s line. Put it back to `0` to try the preview.

## Change notes

Set `changes` to a list of edits. To change an existing note, reference its zero-based input index `i` once. All indices refer to the input before any changes. The host keeps words and any field you omit.

- `push(changes, {i: 0, v: 80})` changes the first input note's velocity.
- `push(changes, newnote(2, 64, 1, 72))` puts a new E on the third step. Use a pad number from 0 to 7 instead of a pitch on drums. New notes use absolute pattern steps and may extend beyond the selection.
- `push(changes, omitnote(0))` removes the first input note. The host refuses to remove a note carrying words or phonemes.

Choose what stays selected after Apply with an optional `focus` variable. Undo restores the input selection and Redo selects the result again.

- `"result"` keeps the surviving selection and includes new notes. Starting with the whole pattern leaves it unselected. This is the default.
- `let focus = "changed"` selects edited and new notes. Moving accents uses this so you can adjust just the accents next. Notes already at the velocity limit stay out if their value stayed the same.
- `"added"` selects only new notes.
- `"none"` clears the selection.

An empty selection gives the next panel the whole pattern.

A panel cannot run machine commands or change the pad of an existing hit. A pattern holds up to 4,096 notes, and a SUB variation holds up to 1,024.

| Field | Range |
| --- | --- |
| `n` pitch | 0 to 127 |
| `v` velocity | 1 to 127 |
| `s` start step | 0 to `here.lengths[i] - 1` for hit `i`. New hits must fit their destination pad. |
| `l` duration in steps | 0.01 to 256 |
| `o` onset offset in hundredths of a step | -100 to 100 |
| `p` probability | 0 to 100 |
| `r` ratchet count | 1 to 8 |
| `g` slide and `a` accent | 0 or 1 |

Only duration and onset offset accept fractions. The quick audition plays the current track's pitches, timing, durations and velocities. Use song playback to hear probability, ratchets, slides, accents, other SUBs and the rest of the ensemble.

## Turn an edit into a cycle

Add these lines to Octave partners above.

```text
let answer = {rep: 1, changes: changes}
push(panel, button("sequence", "Hear all four loops"))
push(panel, loopbutton("Answer every fourth loop", 3, [answer]))
```

The second argument is the number of times to play the original. The list contains up to 15 variations, each with 1 to 16 repeats. Every variation reads from the same original notes. [Drift](../ui/spl/panels/drift.spl) uses a loop to calculate a different shift for each variation. [Orbit](../ui/spl/panels/orbit.spl) rotates a subset of pitches. [Fold](../ui/spl/panels/fold.spl) changes its controls when no notes cross the mirror pitch.

**Keep** writes the current edit directly. The **loop button** keeps the original as A and stores the variations in a SUB. Either operation takes one undo step. The SUB covers all the changed notes and their destinations. Other notes inside that rectangle play unchanged on every pass. A cycle cannot overlap another SUB. Choose a smaller phrase or another pattern if it does.

## Revise a cycle without losing your edits

Try this with a four-letter Drift cycle. Give B three repeats in Notes. Choose A, then open the source button beside **Repeats**. It asks before replacing the editor contents. Press **Run** in Design and change **Step shift** to 2.

The **Compare** list on the left starts with the saved versions. A row marked **Same** has matching notes and repeats. Click C to use its new SPL version. Leave B as **Saved**. Listen to **Saved**, then **Choice**. The second playback should keep the three repeats on B and change where the hits land in C.

On the small display, choose **Notes → Subs → A → Source**. Press **Run** in Script to open the controls. Change **Step shift** to 2. Scroll down and tap **Replace C**. Compare **Saved** and **Draft**, then check that the last line reads **Changing C**.

**Use all SPL** selects every difference. **Reset choices** returns to the saved versions. If the script changes the number of variations, selecting a new letter adds it and selecting **Remove** drops an old one. At least two letters must remain. Changing a control or running again resets your choices.

Choose **Update SUB** and confirm to keep the result. One undo restores the previous notes, repeat counts, source and controls. A script cannot replace a neighboring SUB. If a new cycle would reach into another one, try a shorter shift.

Saving the song keeps the variations, source, controls and the selected notes' locations. Reopening the source with A visible restores that selection by step, pitch and occurrence among unisons. If notes have moved, select the phrase again. Older songs may lack this information. Playback reads stored variations and never runs the saved source.

## Let the player write the caption

Open [Lower third](../ui/spl/pictures/tv-lower-third.spl) and pause halfway through. Type a longer name in **Name** and press Return. The sign stays put as the type shrinks. On touch, tap **OK**. Escape or **Cancel** discards the typing.

```spl
use "controls"
let name = field("name", "Name", 24, "Studio A")
let panel = [name]
motion.new bars=1 palette=[[1,0,0,3],[2,15,15,15]]
motion.bg value=1
motion.add kind="TEXT" text=name.value font="ROUND" x=160 y=100 h=22 fit=200 col=2
motion.air ch=0
```

The third argument of `field` limits the line to 1 through 24 characters. An empty value hides the lettering. The field stores what you type, including quotes, separately from the program. A Notes panel can also put a field in its list and use `.value` as a label.

Try **São Paulo** in both fields of Evening news. The bold and italic headlines draw **SÃO PAULO**, with common Latin accents. Cartridge faces use the chip’s ASCII alphabet, so the report reads **Sao Paulo**. Your saved text keeps its spelling. A missing character appears as **?**.

For a text shape, `h` sets the desired height and `fit` sets an optional width in stage pixels before animation. A short line keeps its size. Longer lines shrink to fit. Once a cartridge face reaches four pixels high, Motion compresses the line horizontally before sending it to the chip. For clearer letters, shorten the caption or give it more room.

## Choose a font by name

In [Evening news](../ui/spl/pictures/tv-news.spl), pause the globe at step 24. Switch **Typeface** from News to Techno. Both lines have the same words. Techno needs more room, so the program changes the letter height as you change the face.

```spl
use "controls"
use "broadcast"
let face = choice("face", "Typeface", ["NEWS", "TECHNO", "ROUND", "SPORT"], 0)
let heights = [15, 12, 13, 14]
let panel = [face]
motion.new bars=1
lettering("EVENING REPORT",face.selected,160,100,heights[face.value],8)
motion.air ch=0
```

The last argument picks the starting row. Give the menu 2 to 64 different names, each up to 32 characters. The song stores the position with the source. If you reorder the names, reorder any matching lists such as `heights` too.

In a Notes panel, import `panels` and use the same `choice` function. A preset button takes the position. For example, `presetbutton("face", "Use Round", 2)` selects the third name above.

## Let the picture keep time

[Peak hold](../ui/spl/pictures/80-levels.spl) imports `controls`, which supplies `choice`, `slider` and `steps`. A row of switches holds one to twelve zeroes or ones. The program decides what they mean. In this loop, eight switches cover eight beats.

Each beat has two poses. At pose `j`, `floor(j/2)%8` picks the switch for that beat. Pose 16 returns to switch zero so the picture loops. Change the divisor to 1 and watch the same pattern repeat twice as fast. Pause first to compare individual poses.

The picture panel has six rows. Allow one per slider, menu or text field and two per bank of switches. Preview rebuilds the scene privately. Run keeps the poses, source and control values in the scene. Playback reads the poses. Opening a song never evaluates the scene source. To share your switches as defaults, edit the list in the SPL file.

**Script** in Motion or Solid opens the [saved panel](../ui/spl/README.md#reopen-a-loop). The editor rebuilds the scene with the saved settings and compares it with the stored shapes before allowing Update. A mismatch, including a change in a library, offers Copy instead. The editor keeps the existing slot, channel routing and painted frames during Update. Only colours changed by the controls replace palette entries.

## Give a voice its own controls

Run [EAST](../ui/spl/racks/east.spl) on a fresh song. Hold a low note. Raise **Brightness** until you hear the buzz above the bass. Now move **Pulse**. Can you make the note sound thin without making it quieter?

Open the voice in **Design → SPL**. Look for these two lines.

```spl
design.control k=0 label="Brightness" group="Filter" unit="%" tip="Hold a low note and open the filter. Listen for the buzz above the bass."
design.control k=1 label="Pulse" group="Oscillator" low=50 high=96 unit="%" tip="Change the width of the first oscillator's pulse."
```

Change "Pulse" to "Width". Move that whole line above Brightness, keeping its number `k=1`. Watch the draft as you type. The oscillator now comes first. Try **Revert** to put it back, or **Apply** to play the revised panel in Design and Sound. Its setting stays where you left it. The width starts at 50% because EAST adds the knob's signal to a half-cycle pulse. The wiring sets that behavior. The label and range explain it to the player.

A control describes a knob already in the graph. Number knobs from zero. Keep labels within 16 characters, units within five and listening tips within 140. For a live voice, knob zero follows the operator's position and the remaining declared controls adjust the design across its live instances.

| Program | Native values | Try it |
| --- | --- | --- |
| Voice | 0–127 for position, 0–100 for knobs 1–3 | [WEST](../ui/spl/racks/west.spl) |
| Insert | 0–100 | [Tremolo](../ui/spl/effects/modulation/tremolo.spl.spl) uses the equivalent declaration inside an effect block |
| Video | 0–255 for settings 0–7 | [Rings](../ui/spl/pictures/rings.spl) uses video channel 1 |

The default display is linear from 0 to 100. Set `scale="exp"` for a positive exponential range or `scale="steps"` for a display with integer endpoints. These scales only change the readout. Use `scale="switch"` without a range or unit to toggle between the native endpoints. On video, a source and an effect can share a setting. The source supplies the label and the tip identifies the second use.


## Arrange the panel

Controls appear in declaration order. Give related controls the same `group` of up to 16 characters. Each group begins where its first control appears. The knob number keeps its original automation and signal connection. Design shows headings when space permits. The compact controls on the playing pages carry the group name in their tips.

In an effect block, put a group line before its controls. Keep the knob declarations in their original order. Try swapping the two control lines in [Echo](../ui/spl/effects/delay/echo.spl.spl).

```spl
group "Rhythm"
control TIME "Delay" steps 1 16 "/16" "Count the delay in sixteenths. Four makes one beat."
control FEEDBACK "Repeats" linear 0 100 "%" "Feed a little of each echo back to hear another."
```

The draft in **Design → SPL** is read-only. It shows how the proposed labels, groups and scales look at the current settings. The waveform, video output, sound and microcode still belong to the running program. The editor previews literal top-level `design.control` declarations and effect blocks. Use **Apply** to evaluate expressions, loops and functions.
