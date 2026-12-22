# The Studio window

<!-- start -->

The Studio is the first page of STELLATE and the place where you make songs. Its window has a top bar that stays in view, and under it the timeline, the overview or one of the other pages. This chapter names each part and says how to move between them.

![The Studio window: 1 the top bar, 2 the console, 3 the rows of the song, 4 the heads of the rows, 5 the head of a track, 6 the patterns of a track, 7 the playhead](img/studio-window-parts.png)

## The top bar

The top bar holds what you need at any time. An arrow at the right end of a button means that it opens a menu.

Table: The top bar, from left to right

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| Return to start | Button | None | Puts the playhead at bar 1. |
| **PLAY**, **STOP** | Button | Stopped | Starts and stops the song. Space does the same. |
| Undo | Button | None | Takes back the last change. |
| Redo | Button | None | Makes the change again. |
| Loop | Button | Hidden | Ends the loop. It appears while a bar or a section repeats, and names it. |
| **BPM** | 20 to 300 | 120 | Sets the tempo in beats per minute. |
| Meter | Menu | 4/4 | Sets the beats of a bar, and the swing. |
| **OUT** | 0 to 100% | 85% | Sets the output level. |
| Meters | None | None | Show the level of the left and right channels. |
| Key | Menu | C major | Sets the key, the scale and the tuning. |
| **SONG** | Menu | None | Opens, saves, composes and performs. |
| **TRACK** | Menu | None | Adds a track with notes, a voice, drums or recordings. |
| **OVERVIEW** | ON, OFF | OFF | Shows [the whole song on one screen](#the-overview). The key O does the same. |
| **STAFF** | ON, OFF | OFF | Shows the patterns of the timeline on staves. |
| **SCORE** | Button | None | Opens [the score](score.md). |
| **LIBRARY** | Button | None | Opens [the library](library.md), which also holds this manual. |
| Keyboard | ON, OFF | OFF | Shows a piano keyboard at the foot of the window. |
| Look | Button | None | Opens the colours, lines and sizes of the page. |
| Processor load | Button | None | Opens a panel of what the sound engine uses. |
| **?** | Button | None | Shows help for the control that you click next. F1 shows it for the control under the pointer. |

Hold the pointer over a button that has only a picture to read its name.

Table: The menu SONG

| Item | Holds |
| --- | --- |
| **Open** | A song from the library, a file, a saved picture, and the demo song. |
| **Save** | The song as a file, as a picture that holds the song, or as a link. |
| **Export: sound, stems, MIDI** | [The export window](exporting.md). |
| **Audio clips: record, edit, warp** | [The window for recordings](recording.md). |
| **Compose** | A song by steps from a genre, from a motif or from an energy curve, and the genre editor. |
| **Perform: looper, decks and zones** | [The stage](live.md). |
| **Samples** | [The sample importer](samples.md). |
| **Voice test** | A page for trying the sung voices. |
| **Routing** | [The connections of the mix](mixing.md). |

A window that is too narrow for the bar puts the controls after **TRACK** in one menu, **MORE**.

## The rows of the timeline

Under the top bar, time runs from left to right. A line, the playhead, moves across all the rows while the song plays. Scroll down to see the lower rows and to the right to see later bars. The heads of the rows stay at the left.

Table: The rows, from top to bottom

| Row | Function |
| --- | --- |
| **REPL** | Holds the console, a line for typed commands, with its answers under it. |
| **BARS** | Holds the bar numbers. |
| **TEMPO** | Holds the changes of tempo. The button with a metronome in the row above shows and hides it. |
| **SECTIONS** | Holds the sections of the song. |
| **CHORDS** | Holds the chord of each stretch of bars. |
| **TRANSITIONS** | Holds the change of sound at the end of a section. |
| **CURVES** | Holds six curves that shape the song: **ENERGY**, **COMPLEXITY**, **TENSION**, **GROOVE**, **SPACE** and **WARMTH**. |
| **VIDEO** | Holds the scenes of the picture, with a small view of it. |
| Tracks | Holds one row for each track. |
| **BUSES** | Holds the groups that tracks can play through. |
| **FX** | Holds the three effects that all the tracks share. |
| **FINAL MIX** | Holds the meters of the mix, its equalizer and its last effects. |

[The timeline](timeline.md) describes the rows above the tracks, and [Mixing](mixing.md) the rows below them. The three small waves in the head of each row are oscillators that can move a control. [Modulation](modulation.md) describes them.

## The console

The console is the line at the top of the timeline. The dark label before the field shows the song, the track and the pattern that a command works on.

Table: The controls of the console

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| Field | Text | Empty | Takes a command or a line of SPL. |
| **RUN** | Button | None | Runs the line. Return does the same. |
| Undo | Button | None | Takes back the last command. |
| Clear | Button | None | Empties the list of answers. |
| Open SYS Console | Button | None | Opens [the scripts of the program](spl-tools.md#the-source-page), with the console under them. |
| Zoom | Button | None | Fills the window with the console. |

[The console](repl.md) describes its commands.

## The head of a track

![The head of a track: 1 the name, 2 mute, 3 solo, 4 zoom, 5 the track menu, 6 the volume, 7 the four views, 8 the three oscillators](img/studio-window-track.png)

Table: The controls in the head of a track

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **M** | ON, OFF | OFF | Silences the track. |
| **S** | ON, OFF | OFF | Silences every track that is not solo. |
| Zoom | Button | None | Fills the window with the row. |
| Track actions | Menu | None | Plays a note, opens the sound or the editor, renames, copies or removes the track. |
| **VOL** | 0 to 100 | 80 | Sets the level of the track. The meter beside it shows the sound. |
| Views | 4 buttons | Arrange | Choose what the row shows. |
| Oscillators | 3 | None | Open the settings of an oscillator, or connect it to a control by a drag. |

Table: The four views of a track, from left to right

| View | The row shows |
| --- | --- |
| Arrange | The patterns, under their sections. A click on one opens [the note editor](notes.md). |
| Ops / Transforms | [The mangles](mangles.md), which change the notes as they play. |
| Automation Lanes | [The curves](automation.md) that move the controls of the track. |
| Sound & Mix | The sound, the filter, the envelopes, the insert effects, the equalizer and the sends. |

The same four buttons in the row **BARS** set the view of every track at once.

To see the sound of one track:

1. Click the last view button in the head of the track.
   The row grows, and shows the sound from left to right.
2. Scroll to the right to reach the effects and the sends.
3. Click the first view button to see the patterns again.

## The overview

The overview shows the whole song on one screen. Each column is a section, as wide as its number of bars, and each line is a track. Use it to see the form of a long song and to go to a place in it.

![The overview: 1 the length of the song, 2 the sections, 3 how much plays in each bar, 4 a track with its level, 5 the notes of a track in a section, 6 the scenes of the picture, 7 the playhead](img/studio-window-overview.png)

The dark graph under the sections shows how many tracks play in each bar. A grey place has no notes. A dashed line in a place is a change of level over time.

To go to a place in the song:

1. Click **OVERVIEW** in the top bar, or press O.
   The overview replaces the timeline. The song goes on if it plays.
2. Click a section at the top.
   The playhead goes to the start of the section.
3. Click the place where a track and a section meet.
   The timeline returns, with that section and that track selected.

Table: What the overview does

| Action | Effect |
| --- | --- |
| Double-click a place | Opens its notes in [the note editor](notes.md), over the overview. An empty place gets a new pattern. |
| Click the name of a track | Opens the row of the track in the whole window. |
| Click a scene in the line **VIDEO** | Opens the scenes of [the picture](video.md). |
| **M**, **S** | Silences the track, or every other track. |
| Arrow keys | Move from place to place. Home and End go to the first and the last. |
| Return | Opens the notes of the place. |
| O, Escape | Goes back to the timeline. |

## The pages that cover the timeline

**SCORE** and **LIBRARY** open a page in place of the timeline. The top bar stays, so the song can play while you look. Each page has a **TIMELINE** button that goes back.

Table: The pages of the library

| Page | Function |
| --- | --- |
| **LIBRARY** | Shows the songs, studios, racks, effects, pictures, lessons and genres, and this manual. |
| **SOURCE** | Shows the SPL scripts of all these, with an editor and a console. |

In **LIBRARY**, the first column holds the kinds, the second the list, and the third the item with its picture. The field over the list leaves out the items that do not match what you type.

To open something from the library:

1. Click **LIBRARY**.
2. Click a kind, such as **Songs**.
3. Click a name in the list.
   The third column describes it and shows its buttons.
4. Click the first button of the third column.
   A song loads, and a studio opens. A double-click on the name does the same.

## Windows, zoom and going back

Some controls open a window over the page: the note editor, the chord window, the step composer and others. A row can also fill the page.

To work on one row in the whole window:

1. Click the zoom button in the head of the row.
   The row fills the window under a black bar with its name.
2. If you want the next row, click **NEXT**. The arrow beside it goes to the row before.
3. Click **EXIT ZOOM**.

Escape closes the topmost window. If no window is open, it ends the zoom, then it goes back from a page, and then it ends a loop. When notes are selected in the note editor, the first press only removes the selection.

## Addresses

The address of the browser follows what you look at. `#/score` is the score, `#/track/2` is track 2 in the whole window, and `#/docs/notes` is a chapter of this manual. You can keep an address as a bookmark, and the browser's back button returns to the page before.

An address leads to a place in the Studio, and it does not hold the song. To send a song, use **SONG > Save > As a link (copied)**.

## Changing the look

The look of the page changes nothing in the song.

Table: The panel of the look

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| Colours | **PAPER**, **CHALK**, **SLATE**, **OBSIDIAN** | **PAPER** | Sets the colours. The first three are light, and **OBSIDIAN** is dark. |
| Lines | **THIN**, **BOLD**, **HEAVY** | **THIN** | Sets the thickness of the lines. |
| Size of the controls | **COMPACT**, **STANDARD**, **ROOMY** | **STANDARD** | Sets the height of the controls and the space around them. |
| Effects | **TINTED**, **PLAIN**, **DARK SCREEN** | **TINTED** | Sets how an effect looks: in the colour of its family, with colour in its title only, or with its picture on black. |
| **MORE** | Button | Closed | Shows the two sliders below. |
| **SLIDER COLOUR** | 20 to 75% | 36% | Sets how strong the colour of a slider is. |
| **EFFECT PICTURES** | 38 to 84 pixels | 56 pixels | Sets the height of the pictures in the effects. |

To use a dark page:

1. Click the look button, the third from the right in the top bar.
   The panel opens.
2. Click **OBSIDIAN**.
   The page changes at once.
3. Click the cross to close the panel.

## Related topics

- [Making changes](making-changes.md) describes how to move, type, select and undo.
- [The timeline](timeline.md) describes sections, tempo, meter and the energy curves.
- [Every control](ref/ref-controls.md) lists the controls of the Studio with their ranges.
- [Keys](ref/ref-keys.md) lists the keyboard shortcuts.
