# Handwriting Canvas

Choose a track in Arrange and open **Canvas**. When you go back to Arrange, the track in hand stays selected. An active badge in the top-right corner of the board shows the track, sound, drawing mode, pitch lock, and snap grid, while the ruler corner and pitch lines label the scale and beat subdivisions. As you draw, a live preview on the chalk lane shows the quantized rhythmic dots, pitch, and bar/beat position before you lift.

Tap the colored chalk at the bottom to switch tracks, add a layer, open the **Layers**, **Style & Sound**, **Clear**, and **More** submenus, or clear the active track. **Clear bars** starts with the bars in view; edit the first and last bar numbers to change the range. Tap the rhythm and **Snap** beside the chalk to change timing. **Board** has paper, zoom, Fit and Loop. The corner **+** opens chords, transitions and effects.

## Layers

A sliding or singing instrument starts with **One line at a time** on. Draw over a stretch to replace it, even at a different pitch. Turn that off to add notes freely. Choose **Add layer** to play a second line with the first. Each layer uses the track’s sound. Hiding a layer leaves it audible. Muting it keeps it on the board.

Canvas separates overlapping pitches in each pattern, starting with the highest simultaneous note. Three or more notes with the same start and duration form a chord band. A drum kit shares one layer by default. The first four layers can use separate voices in Notation.

Erase, move, copy and straighten notes from Arrange just like a line you drew. Editing an occurrence gives it a private pattern when needed. Other repeats keep playing as before. Undo restores the edit and its pattern in one step. **Clear track** also clears patterns outside the arrangement.

## Drawing and playback

| Tool | Pitched chalk | Drums |
| --- | --- | --- |
| Draw | Draw freehand. A thicker stroke plays louder. Tap for one note. | Tap to toggle a hit. Drag along a row to paint hits, or start on a hit to erase. Draw a taller tick for a louder hit. |
| Line | Draw across to hold a note or repeat it in the chosen rhythm. Draw uphill or downhill to play a scale run. | Play the rhythm on the row where you started. |
| Dots | Tap for a short note or drag to repeat along the grid. | Works like Draw. |
| Shade | Hold a chord and vary its volume with pressure. | Draw a soft roll. |
| Scribble | Turn back and forth for a tremolo, trill or run. | Draw a roll. |
| Slice | Cut a line into notes on the grid. | Cut a row into hits. |
| Eraser | Cut a slice or remove a whole mark. Choose a size and one or all chalks. | Erase individual hits or a roll. |
| Select | Click or draw around marks to move, copy, straighten, invert, reverse or remove them. | Select hits or rolls the same way. |

A pen’s eraser works on both the chalkboard and an open Piece of Paper. Tap the selected tool again for options. On a phone, tap **Tools** for the full list. Long press or right-click a mark for editing commands. Select a note and drag to move it.

Scale and pull affect pitch. Grid and snap affect timing. Changing the tempo changes playback speed while keeping the bends and roll hits in the same places in the score. Pressure swells play back with the song. On a track that follows chords, editing a chord can change the keys the grid needs to play the drawing.

Drawing writes notes directly into clips alongside ordinary notes. Playback and export use those clips. Editing a note in Arrange retires the corresponding mark. Marks beyond the end of the song do not count. **Duplicate chalk** copies the track, including its sound, grid music, lock, drawing and sticky notes. Moving or copying sections carries the drawings and notes in those bars. Shortening a section cuts off the part outside the retained bars.

## Sketch rhythm

In a song made from a genre, start with **Draw** or **Line**. The shaded time grid shows where a phrase can strike. A four-bar rhythm comes from the part’s patterns and the song’s meter. Draw the contour of the tune. Strong beats follow the chords and passing notes follow the scale. A chordal part can play several pitches at once.

On a generated part’s first layer, **One line at a time** is on by default. A sketch replaces the generated voices within its span. Add a layer to draw a second line over the original, or turn off **One line at a time** to stack phrases.

On drums, start low, climb to the top and come down again. The full intensity range fits the visible sheet even when the pad list scrolls. The line replaces hits in its span on the active layer. Height brings in more pads and subdivisions and plays them harder. Use **Dots** for individual hits.

Under **Straight**, pick **Try another rhythm** to vary the next line. Select an existing line first to keep its shape and vary its rhythm. Pick **Hold one note** or **Draw individual pads** to leave sketch mode. **Sketch rhythm** also works outside a genre, using the current track and meter.

For the same action from the map, use `chalk.rhythm` with `id: "genre"` and a variation number from 0 to 63 in `turn`. An optional `list` names the selected marks. Each stroke keeps its cycle, so playback and reopening do not reroll it.

## Four on the floor

Choose a drum track. Tap the rhythm beside the chalk, tap **100%** for Snap and choose **1/4** under **Straight**. Choose **Line** or hold Shift with **Draw**. Drag along the bottom row from the start of bar 1 to the start of bar 5. In 4/4 that gives 16 quarter-note kicks in Notation, starting at sixteenths 0, 4, 8 and ending at 60. The ending boundary belongs to the next line. Undo removes the whole line in one step.

The preview levels out near horizontal. Drag the circle at the right end to change the line. With **Select**, pick a line before choosing another rhythm to rewrite its hits. With nothing selected, a new choice leaves earlier lines alone. On pitched tracks, choose **Hold one note** for a sustained level line.

## Picking a rhythm

Each strip shows attacks from left to right. Larger dots play louder. In dense captures, taller columns show where more hits fall. Tap the play button to listen and tap the strip to choose it. The vertical guides on the board follow these dots. **Snap** pulls a mark toward the guides. At 0 a line can start off the grid, at 50 it moves halfway, and at 100 it plays the guide positions it crosses. The note editor offers the same picker under **Snap**.

Under **Yours**, set the number of hits and steps for a Euclidean rhythm. Drag the wheel or use its arrow keys to rotate the hits. **Capture from** can take starts from any track or one of its clips. The whole track includes leading rests. A clip begins at its own origin. Chords contribute one attack with the strongest velocity. Audio uses saved hit markers, sung note starts or, if neither exists, the start of each loop. Enter a name under **Save as** before choosing a strip to keep it with the song. The picker reopens on the selected rhythm. A capture keeps the original timing even after the source changes.

### Meter and timing

The picker shows the written meter and each strip’s duration. The cycle starts at song time zero. A named pattern fills one written bar except for son, rumba, cáscara and the 6/8 bell, which fill two. For example, a 3–2 clave spans 32 sixteenths in 4/4, 24 in 3/4 and 28 in 7/8. Fitting a traditional pattern to another meter is a drawing aid. Saved cycles and existing lines keep their timing if the meter changes. Pick a preset again to refit it.

Plain subdivisions start again each bar. In 7/8 a quarter grid lands at 0, 4, 8 and 12, then 14. Longer values and dotted or tuplet values that do not divide the bar carry across it. Dotted values last 1½ times the base, triplets fit three in two and quintuplets fit five in four. Offbeats fall halfway through each quarter. Backbeat always repeats beats 2 and 4 over four quarters, even across written bar lines.

Swing places the second eighth at the stated percentage of each quarter. Shuffle uses two thirds of a quarter or eighth. Gallop divides a quarter long–short–short and reverse gallop short–short–long. These restart at each bar and omit attacks past the bar line. Charleston uses beat 1 and the “and” of 2 in 4/4. Notes store fractional starts to the nearest hundredth of a track step.

### Pattern choices and variations

- The comparison in [Toussaint’s analysis of clave rhythms](https://jeff.cs.mcgill.ca/~godfried/publications/clave.pdf) gives the orientations used here for son, rumba, bossa, gahu, shiko and soukous. On the three side, rumba delays the last stroke of son by one pulse out of sixteen. The 2–3 choices exchange halves. Bossa uses the five-stroke guide. The Brazilian and African names identify specific timelines, each one part of a larger texture.
- Tresillo divides eight pulses 3+3+2 and cinquillo divides them 2+1+2+1+2. The [6/8 bell](https://journals.sagepub.com/doi/full/10.1177/2059204319873308) uses the seven-stroke standard pattern starting with 2+2+1+2+2+2+1. Players also count this cycle from other strokes.
- Cáscara uses the 2–3 shell part in the [Cuba lesson](../ui/spl/stoats/cuba.spl). Samba uses the repeating bass drum figure in the [Brazil lesson](../ui/spl/stoats/brazil.spl). Shell sticking, orchestration and accents vary.
- The **Drums** strips are single parts to layer. [Dembow](https://rhythmdictionary.com/p/reggaeton-dembow) uses the syncopated snare against a separate quarter kick. Half-time puts the snare on beat 3. Boom-bap and two-step are example kick parts. The breakbeat pair adds light snare pickups around the backbeat. These styles have many grooves. The accent choices are suggestions for sketching.

## Working with the ruler

- Scroll or pinch to move around. Choose a bar to move the playhead. **Fit** frames the song. Zoom out farther to reveal **+ 4 bars** beyond its end. You can also change section lengths in Arrange.
- Open a chord to hear it and choose a mood, degree, quality or length. Drag the right edge to resize it. The keyboard icon opens **Progressions**.
- Choose a transition at a section boundary to set its sound and length. The arrow in the left margin opens the first transition in view. **Vapor** is in the **Breath & space** group.
- Tap a drum pad name to hear it. Right-click the name to fill beats or eighths, or clear the pad.

## Effects and movement

Tap **+** or an empty bar in the strip below the chords for an effect or movement on the active chalk. Drag the body to move it or the right edge to resize it. Open a note to adjust its amount, replace it, copy it or peel it off. Overlapping notes on different settings share a picker. Notes on the same setting can meet at an edge.

Effect and movement notes use temporary automation and inserts for playback and export. The original curves, ranges and inserts stay in the song. A short fade inside each edge returns to the underlying sound. A note can be 1 to 128 beats long with an amount from 0% to 100%. Frozen, audio, hosted and redirected tracks keep their notes without compiling them into active effect lanes.

## Pieces of Paper

Tap a card with any tool to open it. Drag its title to move it or use its duplicate icon to copy the writing and settings. Undoing a duplicate returns you to the open original. Close the sheet to return to the chalkboard. Canceling a gesture discards the interrupted mark or erase.

Choose pencil on paper, chalk on slate or marker on glass. Pressure and speed shape the sound of contact, and faint vertical lines mark each beat of the loop. When **Angle** is tilted past 50°, the tip chatters and skips into rhythmic staccato dots; **Dots (>50°)** picks the skip cadence (`By hand` free chatter, `1/8`, `1/8 triplets`, `1/16`, `1/16 triplets`, or `1/32` roll) and shows whether skipping is active. The song clock plays the writing in a loop, and a miniature playhead follows it on the card. The writing makes a physical sound and stays separate from melodic chalk notes.

## Keyboard

Tab to the board, ruler buttons, notes, Paper cards or drum pads. Enter or Space activates a focused button. Delete or Backspace removes a focused effect or movement note. Arrow keys on Amount adjust the value while the menu stays open. Escape closes the menu.

The tool, Eraser size and zoom shortcuts work across Canvas except in text fields, sliders and menus. An open Paper has its own controls.

With the board focused, arrows move by pitch line or pad and along the grid. The board announces the pitch or pad, bar and beat. Tap Space for a dot. Press Enter to start a line, move with the arrows and press Enter again to finish it. With Select or Eraser, Enter selects or erases at the cursor. Arrows nudge selected marks.

| Action | Keys |
| --- | --- |
| Choose Draw, Line, Dots, Shade, Scribble, Slice, Eraser or Select | 1–8 |
| Use Line while drawing freehand | Shift and drag or Shift+Enter |
| Line, Slice, Eraser or Select | L, X, E or V |
| Smaller or larger Eraser | `[` or `]` |
| Zoom out, zoom in or fit | `-`, `=` or `0` |
| Pan | Space and drag, middle-button drag or two fingers |
| Cut, copy, paste or duplicate | Command or Ctrl with X, C, V or D |
| Select all, undo or redo | Command or Ctrl with A, Z or Shift+Z |
| Delete selected marks or cancel a selection | Delete or Backspace, or Escape to cancel |

## SPL

On an existing drum track with kick on pad zero, draw four bars in 4/4. The center of pad zero is 50. Each pad adds 100. Pitched lines use cents and can slope to an optional `end` pitch.

```spl
track.lock track=0 time=100
chalk.rhythm track=0 id="1/4"
chalk.line track=0 from=0 to=64 y=50
```

Change the first mark to clave, then save a rotated Euclidean rhythm for subsequent marks.

```spl
chalk.rhythm track=0 id="son-32" list=[0]
chalk.rhythm track=0 id="euclid" count=3 steps=8 turn=1 keep="Turned three"
```

Use `id="current"` to reuse the track’s current cycle, `source=1 clip=0` for the first clip on track 1, `saved=0` for the first saved rhythm or `hits=[0,3,6] period=8` for a custom cycle. The [shared rhythm table](../ui/os/music/rhythm.js) lists the IDs. Append `d`, `t` or `q` to subdivision IDs for dotted, triplet or quintuplet values.

Layer numbers start at zero in SPL. The track defaults to the selected track. A clear range starts at `from` and ends just before `to`, in sixteenths. This example draws two lines and clears bars 9–16.

```spl
chalk.layer layer=0 mono=true
chalk.draw strokes=[{k:0, m:[0,6000,90,256,6700,90]}]
chalk.layer add=true mono=true
chalk.draw strokes=[{k:0, m:[0,5500,90,256,6000,90]}]
chalk.remove from=128 to=256
```

Use `chalk.layer layer=1 mute=true` or `hide=true` independently, `chalk.straighten` to pull pitch curves toward scale degrees, `chalk.slice` to split strokes on a grid, `chalk.change` to shift/transpose strokes, and `chalk.set` to switch between `slide` and `keys` modes. In a command’s `list`, drawn strokes come first, then arranged attacks in clip order. Read the indices again after an edit.

## Implementation and tests

Each track stores its `stickies` in insertion order. A note records the recipe `id`, the starting `bar` (counting from zero, on a beat boundary), its length in `beats` and its `amount`. Commands use `t` for the track and `i` for the note index.

| Area | Files |
| --- | --- |
| Reading marks and writing grid notes | `ui/os/doc/chalk.js`, `ui/os/doc/lock.js`, `ui/os/app/chalk.js` |
| Section edits and automation | `ui/os/doc/score-follow.js`, `ui/os/app/sticky.js`, `ui/song-automation.js` |
| Paper sound and commands | `ui/spl/sketches/handwriting.spl`, `ui/os/app/handwriting.js` |
| Recipes and words | `ui/spl/libraries/sticky.spl`, `ui/handwriting-sticky.js`, `ui/locales/en/studio.ftl` |
| Drawing, controls and Paper editor | `ui/handwriting-sheet.js`, `ui/handwriting-art.js`, `ui/handwriting.js`, `ui/handwriting.css` |
| Regression tests | `tests/canvas.test.mjs`, `tests/canvas-sheet.test.mjs`, `tests/canvas-bend.test.mjs`, `tests/sticky.test.mjs` |
| Interaction and layout | `tests/browser/chalk.mjs`, `tests/browser/handwriting.mjs` |

After editing the recipe library, run `node tools/spl_sticky.mjs` to rebuild `ui/sticky-data.js`. After editing Fluent messages, run `node tools/l10n-build.mjs`.
