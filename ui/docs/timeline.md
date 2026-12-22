# The timeline

<!-- guide -->

The timeline is the first page of the Studio. Time runs from left to right in bars, and each row holds one kind of event: sections, chords, transitions, tempo, pictures or the patterns of a track.

## Purpose

Use the timeline to put the parts of a song in order, to set how long each one lasts, and to see which tracks play in it. The rows below the tracks hold the mix, which has [a chapter of its own](mixing.md).

To write the notes inside a pattern, use [the note editor](notes.md). To read the song on staves, use [the score](score.md). To make a whole song from a genre first and arrange it afterwards, see [genres](genres.md).

## Patterns, scenes and sections

A pattern is a list of notes that belongs to one track. A scene is a choice of one pattern, or none, for each track. A section puts one scene in the song for a number of bars.

Two sections can play the same scene. A change to one of its patterns is then heard in both. A pattern that is shorter than its section repeats until the section ends.

A song has up to 512 sections and 64 scenes. A section lasts from 1 to 64 bars.

## The rows

![The timeline: 1 the top bar, 2 the bars, 3 the sections, 4 the chords, 5 the transitions, 6 the curves, 7 the pictures, 8 the first track, 9 the four views of a track](img/timeline-rows.png)

Table: The rows of the timeline, from top to bottom

| Row | Function |
| --- | --- |
| **REPL** | Takes [commands that you type](repl.md). |
| **BARS** | Shows the bar numbers. A click moves the playback position, and a double-click repeats the bar. |
| **TEMPO** | Holds changes of tempo. The button "Tempo curve" in the **BARS** row opens and closes it. |
| **SECTIONS** | Holds the sections in order. |
| **CHORDS** | Shows the chord of each stretch of bars. A click opens [the chord window](chords.md). |
| **TRANSITIONS** | Holds the change of sound at the end of each section. |
| **CURVES** | Holds six curves that change the notes of the whole song. |
| **VIDEO** | Holds [the scenes of the picture](video.md). |
| Tracks | Holds one row for each track, with its patterns, or with [its audio clips](recording.md). |
| **BUSES** | Holds the groups that tracks play through. |
| **FX** | Holds the three effects that the tracks share. |
| **FINAL MIX** | Holds a strip for each track, and the master. |

The three small waves at the head of a row are its low-frequency oscillators. [Modulation](modulation.md) describes them.

## The top bar

Table: Controls of the top bar

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **PLAY**, **STOP** | Button | Stopped | Starts and stops the song. Space does the same. |
| **BPM** | 20 to 300 beats per minute | 120 | Sets the tempo. |
| Meter | 12 meters, and others in a window | 4/4 | Sets the beats of a bar. |
| **OUT** | 0 to 100% | 85% | Sets the output level of the song. |
| Key | 12 keys, with scales and tunings | C major | Sets the key, the scale and [the tuning](tunings.md). |
| **SONG** | Menu | None | Opens, saves, composes, performs and routes. |
| **TRACK** | Menu | None | Adds [a track](tracks.md). A song has 16 at most. |
| **OVERVIEW** | ON, OFF | OFF | Shows [the whole song on one screen](studio-window.md). The key O does the same. |
| **STAFF** | ON, OFF | OFF | Shows the patterns on staves, in wider bars. |
| **SCORE** | Button | None | Opens [the score](score.md). |
| **LIBRARY** | Button | None | Opens [the Library](library.md). |

## Moving and repeating

To repeat one section while you work on it:

1. Double-click the name of the section in the **SECTIONS** row.
   The section plays and repeats. A button with its name appears beside **PLAY**.
2. Press Escape to stop repeating.
   The song plays on into the next section.

To repeat one bar, double-click its number in the **BARS** row. To start from another place, click a bar number once. Without a pointer, [the arrow keys](access.md#moving-on-the-timeline) do the same work.

## Building the form of a song

To change the length of a section:

1. Click the section.
   The buttons **−**, **+** and **DUP** appear in it, with a cross.
2. Click **+** to add a bar, or **−** to remove one.
   The number between the buttons changes, and the later sections move.
3. Hold Shift and click **+** to add 4 bars.

You can also drag the right edge of a section.

To add a section:

1. Click the section that the new one follows.
2. Click the plus sign at the head of the **SECTIONS** row.
   An empty section of 4 bars appears after it.
3. Click an empty place in the row of a track, under the new section.
   The note editor opens on a new pattern.

To repeat a section with changes:

1. Click the section.
2. Click **DUP**.
   A copy appears after it, with a new scene. "INTRO" becomes "INTRO 2".
3. Click a pattern in the copy.
   The note editor opens.
4. In the note editor, choose **PATTERN > Duplicate the pattern** before you change the notes.
   The copy now has a pattern of its own, and the first section keeps the original.

To remove a section, select it and click its cross, or press Delete.

To move a section to another place:

1. Click the **REPL** field.
2. Enter `in s 3` to choose section 3.
3. Enter `section move 1`.
   Section 3 becomes section 1, and the others move along.
4. Enter `in /` to leave the section.

> **Note:** A section cannot be dragged to another place in its row.

## Adding a transition

A transition changes the sound of the whole mix during the last bars of a section. It starts late enough to end with the section.

To add a transition:

1. Click **+ Trans** in the last bar of the section.
2. Choose **Mode > STUTTER**.
   The block takes the name of the transition. Its length is 1 bar.
3. Choose **Length > 2 BARS** from the same menu.
   The block becomes 2 bars long.
4. Double-click the name of the section to hear it.

Choose **Clear Transition** in the same menu to remove it. The menu has nine modes. Of these, **STUTTER** and **ECHO OUT** change the sound.

The engine has 24 transitions. [The list](ref/ref-transitions.md) says what each one does, and `section.transition` sets any of them from a script.

## Changing the tempo during a song

To slow down or speed up:

1. Click "Tempo curve", the button at the head of the **BARS** row.
   The **TEMPO** row opens.
2. Click the row at the bar where the tempo changes, higher for faster.
   A point appears. The first click also adds a point at bar 1 with the tempo of the song.
3. Drag the point up or down.
   The tempo changes from 20 to 300 beats per minute.
4. Click the point to choose how the tempo moves on to the next one.
   The shape changes from **LINE** to **LATE**, **EARLY** and **HOLD**.

Double-click a point to remove it. **CLEAR** returns to one tempo.

Table: Controls of the tempo row

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| Point | 20 to 300 beats per minute | None | Sets the tempo at a beat. Shift while you drag places it on a sixteenth note. |
| Shape | **HOLD**, **LINE**, **LATE**, **EARLY** | **LINE** | Sets how the tempo moves to the next point: not at all, evenly, mostly at the end, or mostly at the start. |
| **SWELL** | −50 to 50% | 0% | Speeds up inside every bar and gives the time back before the bar ends. |
| **CLEAR** | Button | None | Removes the points. |

## Changing the meter and the swing

To change the meter:

1. Click the meter in the top bar.
2. Choose a meter from the menu.
   The button shows the new meter. New patterns are one bar of it long.
3. Choose **Another meter, and swing** for a meter that is not in the menu.
   A window opens with the number of beats, the size of a beat and the swing.
4. Drag **SWING** to 58%.
   Every other sixteenth note plays later.
5. Click **DONE**.

Table: Controls of the meter window

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SWING** | 50 to 75% | 50% | Sets how late every other sixteenth note is. At 50%, all are even. |
| Pictures of meters | 14 meters | 4/4 | Chooses a meter: in twos, threes and fours, in beats of three, or uneven. |
| **Any other** | 1 to 32 beats | 4 | Sets the number of beats in a bar. |
| **over** | 1, 2, 4, 8, 16 | 4 | Sets the note that is one beat. |

The meter does not change the patterns that are there. To fit the patterns of a section to it, select the section and choose the last command of the meter menu, "Make this section's patterns one bar long".

> **Note:** The bars of the timeline always have 16 steps. The meter changes the grid of the note editor, the score, the chords and the length of new patterns.

## Shaping the song with the energy curves

The six curves of the **CURVES** row are **ENERGY**, **COMPLEXITY**, **TENSION**, **GROOVE**, **SPACE** and **WARMTH**. They rewrite the notes of the song from a copy of the original, so you can apply them again and again.

Table: Effect of the energy curves

| Curve | Function |
| --- | --- |
| **ENERGY** | Sets the velocity of the notes, and adds hi-hats when it is high. |
| **COMPLEXITY** | Removes notes off the beat when it is low, and adds notes when it is high. |
| **TENSION** | Moves the weak notes further from the chord. |
| **GROOVE** | Sets the swing and the timing. |
| **SPACE** | Shortens the notes and adds rests. |
| **WARMTH** | Lowers the highest notes. |

To make a song grow towards its end:

1. Click **ENERGY** at the head of the **CURVES** row.
2. Click the thick line to add a point.
3. Drag the point up or down.
   The line bends. The notes do not change yet.
4. Click the green tick.
   The notes of every track change, and each section has patterns of its own. This is one step to undo.

The arrow beside the tick opens a menu.

Table: The menu of the curves

| Command | Function |
| --- | --- |
| **Another shape** | Replaces the six curves with the next ready shape: wave, build, drop, climax or flat. |
| **Apply while drawing** | Applies each change when you release the mouse. |
| **Start again** | Makes the curves flat, and brings back the original notes. |

Double-click a point to remove it.

## Choosing what a track shows

Four buttons under the name of a track change what its row shows. The same buttons in the **BARS** row change every track.

Table: Views of a track

| View | Function |
| --- | --- |
| [Arrange](#/?rows=2.arrange) | Shows the patterns. |
| [Ops / Transforms](#/?rows=2.ops) | Shows [the mangles](mangles.md) that change a pattern while it plays. |
| [Automation Lanes](#/?rows=2.lanes) | Shows [the automation](automation.md) of the track. |
| [Sound & Mix](#/?rows=2.sound) | Shows [the sound](sound.md) and [the strip](mixing.md) of the track. |

To make one row fill the page, click the square at its head. **NEXT** goes to the next track, and **EXIT ZOOM** or Escape returns.

## In SPL

These cells build a short song from four patterns. `setup`, `beat` and `part` come from [the songs library](ref/lib-songs.md). The first cell plays a loop of 4 bars with drums, bass, a pad and a lead.

```spl
use "songs"
song.init
song.name value="ROWS"
song.bpm value=112
song.key value=0
song.scale value="MINOR"
sequence(0, [["i", "MIN"], ["VI", "MAJ"], ["III", "MAJ"], ["VII", "MAJ"]])
drums(0, "DRUMS", "Club kit", 72, [0, 0, 8])
beat("MAIN", {K: "x...x...x...x...", C: "....x.......x...", H: "..x...x...x...x."}, 100, 70, 118, 0)
setup(1, 1, "BASS", 74, [0, 0, 0])
preset.load for="patch" name="Fat saw bass" t=1
phrase.put t=1 bar=1 bars=4 text="c2@2 ~@2 c2@4 g1@4 c2@4 | ab1@2 ~@2 ab1@4 eb2@4 ab1@4 | eb2@2 ~@2 eb2@4 bb1@4 eb2@4 | bb1@2 ~@2 bb1@4 f2@4 bb1@4"
setup(3, 0, "PAD", 50, [0, 30, 40])
preset.load for="patch" name="Soft saw pad" t=3
phrase.put t=3 bar=1 bars=4 text="[c4,eb4,g4]@16 | [c4,eb4,ab4]@16 | [bb3,eb4,g4]@16 | [bb3,d4,f4]@16"
setup(5, 0, "LEAD", 58, [35, 0, 25])
preset.load for="patch" name="Square lead" t=5
phrase.put t=5 bar=1 bars=4 text="g4@6 f4@2 eb4@8 | c5@6 bb4@2 ab4@8 | g4@4 bb4@4 g4@8 | f4@4 d4@4 bb3@8"
```

The next cell puts the patterns in five sections. `part` takes a position, a name and a length in bars. Then it takes one number for each track: the pattern to play, or -1 for none. The tracks enter one after another, and the drums leave in the fourth section.

```spl
section.bars k=0 bars=4
part(0, "PAD", 4, [-1, -1, -1, 0, -1, -1, -1, -1])
part(1, "BASS", 4, [-1, 0, -1, 0, -1, -1, -1, -1])
part(2, "ALL", 8, [0, 0, -1, 0, -1, 0, -1, -1])
part(3, "BREAK", 4, [-1, -1, -1, 0, -1, 0, -1, -1])
part(4, "ALL AGAIN", 8, [0, 0, -1, 0, -1, 0, -1, -1])
for x in song.sections as i
  say str(i + 1) + ". " + song.scenes[i].name + ", " + x.bars + " bars"
end
```

[`section.copy`](ref/cmd-arrange.md#section-copy) does the work of **DUP**. With `vary`, it also gives one track a pattern of its own. Here the copy of the third section has another melody.

```spl
track.select t=5
section.copy k=2 vary=5
phrase.put t=5 bar=1 bars=4 text="eb5@6 d5@2 c5@8 | eb5@6 c5@2 ab4@8 | bb4@4 g4@4 eb5@8 | d5@4 f5@4 d5@8"
say "The lead now has " + len(song.tracks[5].patterns) + " patterns, and the song " + len(song.sections) + " sections."
```

Choose a transition and a starting point with these two controls. The cell after them applies the transition to the last bar of a section. Listen for the change after 4 bars.

```spl
use "widgets"
let how = choice("how", "At the end of ALL", ["STUTTER", "SLOWDOWN", "BUILD", "FILTER DROP", "ECHO OUT", "REVERSE", "GATE", "BRAKE", "BREATH"], 2)
let where_ = slider("where", "Start from section", 1, 5, 3)
```

```spl
let names_ = ["STUTTER", "SLOWDOWN", "BUILD", "FILTER DROP", "ECHO OUT", "REVERSE", "GATE", "BRAKE", "BREATH"]
section.bars k=2 bars=4
section.transition k=2 mode=names_[how.value]
section.txLen k=2 value=2
repeat where_.value - 1
  section.remove k=0
end
say names_[how.value] + " over the last bar of a section. The song starts at section " + where_.value + "."
```

Table: Commands for sections

| Command | Function |
| --- | --- |
| [`section.append`](ref/cmd-arrange.md#section-append) | Adds a section for a scene at the end. |
| [`section.bars`](ref/cmd-arrange.md#section-bars) | Sets the length of a section. |
| [`section.move`](ref/cmd-arrange.md#section-move) | Moves a section to another place. |
| [`section.remove`](ref/cmd-arrange.md#section-remove) | Removes a section. |
| [`section.unlink`](ref/cmd-arrange.md#section-unlink) | Gives a section a scene of its own. |
| [`section.transition`](ref/cmd-arrange.md#section-transition) | Puts a transition at the end of a section. |
| [`section.txLen`](ref/cmd-arrange.md#section-txlen) | Sets the length and the start of a transition. |
| [`song.swing`](ref/cmd-song.md#song-swing) | Sets the swing. |

## Notes

- The **REPL** field has commands for the tempo: `tempo 5 90` sets 90 beats per minute at bar 5, and `tempo off` removes the changes. [The list of its commands](ref/ref-repl.md) has the others.
- **Start again** in the menu of the curves restores the notes as they were before you first applied them. Edits that you made after that are lost.
- Removing a section does not remove its patterns. They stay on their tracks.

## Related topics

- [Tracks](tracks.md) describes the head of a track row and its menu.
- [Automation](automation.md) moves a control along the song.
- [Mixing](mixing.md) describes the rows below the tracks.
- [Section transitions](ref/ref-transitions.md) lists every transition.
- [Commands for the arrangement](ref/cmd-arrange.md) has each command with its arguments.
