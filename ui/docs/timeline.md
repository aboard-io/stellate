# Arranging a song

<!-- guide -->

The song is what you see when STELLATE opens. Time runs from left to right in bars. Each row holds one kind of thing, such as the parts, the chords or the notes of a track.

## Purpose

Use this view to put the parts of a song in order, to set how long each one lasts, and to see which tracks play in it. The mix has [a chapter of its own](mixing.md).

To write the notes of a track, use [the tab Clip](notes.md). To read the song on staves, use [the score](score.md). To write a whole song from a genre first and arrange it afterwards, see [Genres](genres.md).

## Patterns, scenes and sections

A pattern is a list of notes that belongs to one track. A scene is a choice of one pattern, or none, for each track. A section puts one scene in the song for a number of bars.

The screen calls a section a part, and shows its name over the tracks. SPL and the commands use the three words.

Two parts can play the same scene. A change to one of them is then heard in both. A pattern that is shorter than its part repeats until the part ends.

A song has up to 512 sections and 64 scenes. A section lasts from 1 to 64 bars.

## The rows

![The song: 1 the menu Lanes, 2 the parts, 3 the chords, 4 the transitions, 5 the feel, 6 the tempo, 7 the video, 8 the head of a track, 9 a clip](img/timeline-rows.png)

Table: The rows of the song, from top to bottom

| Row | Function |
| --- | --- |
| Parts | Holds the parts in order. It stays in view at the top. |
| Chords | Shows [the chord](chords.md) of each stretch of bars. |
| **Transitions** | Holds the change of sound at the end of a part. |
| Feel | Holds a line for the energy of the song, and five others. |
| **Tempo** | Holds the changes of tempo. |
| **Video** | Holds [the scenes of the video](video.md). |
| Tracks | Holds one row for each track, with its notes or its recordings. |

A row is shown when the song has something in it: its chords, its transitions, its changes of tempo, the feel that you drew, or a video. The other rows are in the menu **Lanes**.

To show or hide a row:

1. Click **Lanes** at the left of the parts. On a phone it is the button with three lines, under the name of the song.
   A menu opens. A tick stands beside each row that is shown.
2. Choose **Chords**, **Transitions**, **Feel**, **Tempo** or **Video**.

A row that you show stays shown. A row that you hide, and that the song has something in, comes back with another song or the next time that you open the page.

The same menu can draw [a line of changes](automation.md) for the level of the whole song. For one track, click the curve in its head, or press A.

## Wider and narrower bars

A song fits the width of the window. To see the notes better, make the bars wider with the button **+** beside **Lanes**, and narrower with **−**. The names of the tracks stay in view.

Table: Ways to make the bars wider or narrower

| With | Do this |
| --- | --- |
| The buttons | Click **+** or **−** beside **Lanes**. |
| A wheel | Hold Ctrl, or Command on a Mac, and turn the wheel over the song. |
| A trackpad, or a finger on glass | Move two fingers apart, or together. |
| The keyboard | Choose something in the song, and press + or −. Press 0 to see the whole song. |

What is under the pointer, or between the fingers, stays where it is. When the song is wider than the window, two fingers on a trackpad move it sideways. On a phone, one finger does.

The command is `song.zoom by=2`.

## Moving and repeating

To hear one part again and again:

1. Double-click the name of the part over the tracks.
   The strip over the bar numbers marks its bars, and **Loop** in the bar turns on.
2. Click **Play**.
   The part plays, and starts again when it ends.
3. Click **Loop** in the bar to turn it off.
   The song plays on into the next part.

To repeat other bars, drag along the strip over the bar numbers.

**Back to start** puts the play line at the first bar. The number in the bar shows the bar and the beat, so 9.3 is the third beat of bar 9.

## The menu of a part

To open the menu of a part, click its name, and then click the three dots at its end. The right button of the mouse opens it too. On a phone, tap the name of the chosen part.

Table: The menu of a part

| Item | Function |
| --- | --- |
| **1 bar** to **16 bars** | Sets the length. |
| **Rename…** | Changes the name. |
| **Duplicate** | Copies the part. The clips can change separately, but their notes stay shared until you choose **Make unique**. |
| **Duplicate linked** | Puts the same part in again after this one. A change to one changes both. |
| **Move earlier**, **Move later** | Move the part one place. |
| **Edit chords…** | Opens the chords of the part in the editor under the song. |
| **Edit transition…** | Opens the transitions at the end of the part. |
| **Delete** | Takes the part out of the song. |

## Building the form of a song

To change the length of a part by a number of bars that the menu does not have:

1. Put the pointer on the right edge of the name of the part.
2. Drag to the right for more bars, or to the left for fewer.
   The later parts move with it.

To add a part at the end:

1. Go to the end of the row of parts, at the right.
2. Click the plus after the last part.
   Its tip says **Add part**.
   A copy of the last part appears after it.

To repeat a part with other notes:

1. Open the menu of the part.
2. Choose **Duplicate**.
   A copy appears after it. Both still play the same notes.
3. Open the menu of the copy, choose **Rename…** and type a name.
4. Click the block of the track under the name of the copy with the right button.
5. Choose **Make unique**.
   The track now has notes of its own in this part, and the first part keeps the original.

## Silence in a part

A track does not have to play in every part. Where it is silent, its row is empty.

To take a track out of a part:

1. Click the block of the track in that part with the right button.
2. Choose **Delete**.
   The place in the row becomes empty. The notes stay on the track.

To bring it in again:

1. Click the empty place with the right button.
   A menu lists the clips of the track, with the number of notes in each.
2. Choose a clip, or **New clip** to write another one.

On a touch screen there is no right button. In the **Clip** tab, **Make unique** and **Add notes here** do the same work.

## Adding a transition

A transition changes the sound of the whole mix during the last bars of a part. It starts late enough to end with the part.

To add a transition:

1. Find the end of the part in the row **Transitions**. If the song has no transition yet, choose **Transitions** in the menu **Lanes** first.
2. Click the plus there.
   A menu opens, with the transitions in groups such as **Rises** and **Falls away**.
3. Choose one, for example **Filter drop**.
   A block with its name appears before the next part, and the song plays so that you hear it.
4. Choose its length beside **Bars**, from a quarter of a bar to 4 bars.
5. Drag **Amount** to make it weaker or stronger.
6. Press Escape to close the menu.

Click the block to open its menu again. **Hear it** plays it once more, and **Remove** takes it out. [Section transitions](ref/ref-transitions.md) says what each one does.

## Changing the tempo during a song

To slow down or speed up:

1. Click **Lanes**, and choose **Tempo**. A song that changes its tempo shows the row already.
   The row appears over the tracks.
2. Click the row at the bar where the tempo changes, higher for faster.
   A point appears, with its tempo.
3. Drag the point up or down. To go faster or slower than the row shows, drag on past its edge.
4. Click it twice to remove it.

The three dots at the head of the row choose how the tempo moves inside each bar: **Steady**, **Starts faster** or **Starts slower**.

## Changing the tempo and the swing of the whole song

Tap the number in the bar on each beat, or press `F8`. Two taps set the tempo.
Keep tapping to steady it. Miss a beat or pause to start again.
One **Undo** takes back the run. A recording locked to the bars follows the change.

To tap with a pad, open the arrow beside the number and choose **Assign tap pad**.
Strike the pad once to choose it. From then on it sets the tempo instead of playing a note.
Use the same menu to give the pad back.

To change the tempo by ear:

1. Click the tempo in the bar, such as 104 bpm.
   A small menu opens, with **Tempo** and **Swing**.
2. Drag **Tempo**.
   The song changes speed at once.
3. Drag **Swing** to 58.
   Every other sixteenth note plays later.

Table: The menu of the tempo

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Tempo** | 1 to 1000 beats per minute | 110 | Sets the speed of the song. |
| ÷2, **×2** | | | Make the song half or twice as fast. |
| **Swing** | 50 to 75 | 50 | Sets how late every other sixteenth note is. At 50, all are even. |

To enter a number, double-click **Tempo** and type it. Decimals work, such as 92.5.
The up and down arrows change the tempo by 1. Hold **Shift** as you press them, or as you drag, to change it by 0.1.

Most of the bar covers 60 to 180. The slowest and the fastest tempos are near its ends.
At 1 beat a minute, a bar of four beats lasts four minutes. At 1000 it lasts a quarter of a second.

An echo in time with the song can last about three seconds at most.
At a slow tempo a longer one is halved until it fits, so it stays on the beat.
The effect shows both lengths: 1/4 → 1/8 means that 1/4 is chosen and 1/8 is heard.
The chopper, the cloud and the other effects that store sound follow the same rule.

[`song.bpm`](ref/cmd-song.md#song-bpm) sets the tempo from a script.

## Changing the feel along the song

The row **Feel** draws one line over the song. To show it, choose **Feel** in the menu **Lanes**. The name at its head, such as **Energy**, opens a menu that chooses the line.

Table: The lines of the feel

| Line | Function |
| --- | --- |
| **Energy** | Sets the velocity of the notes, and adds hi-hats when it is high. |
| **Complexity** | Removes notes off the beat when it is low, and adds notes when it is high. |
| **Tension** | Moves the weak notes further from the chord. |
| **Groove** | Sets the swing and the timing. |
| **Space** | Shortens the notes and adds rests. |
| **Warmth** | Lowers the highest notes. |

To make a song grow toward its end:

1. Click the name at the head of the row, and choose **Energy**.
2. Click the row to add a point.
3. Drag the point up or down.
   The line bends.
4. Double-click a point to remove it.

The same menu draws whole shapes for you, such as **Slow build** and **Build and drop**, under **Shape them all**. **As written** makes the lines flat again.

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
preset.load for="patch" name="Fat saw bass" track=1
phrase.put track=1 bar=1 bars=4 text="c2@2 ~@2 c2@4 g1@4 c2@4 | ab1@2 ~@2 ab1@4 eb2@4 ab1@4 | eb2@2 ~@2 eb2@4 bb1@4 eb2@4 | bb1@2 ~@2 bb1@4 f2@4 bb1@4"
setup(3, 0, "PAD", 50, [0, 30, 40])
preset.load for="patch" name="Soft saw pad" track=3
phrase.put track=3 bar=1 bars=4 text="[c4,eb4,g4]@16 | [c4,eb4,ab4]@16 | [bb3,eb4,g4]@16 | [bb3,d4,f4]@16"
setup(5, 0, "LEAD", 58, [35, 0, 25])
preset.load for="patch" name="Square lead" track=5
phrase.put track=5 bar=1 bars=4 text="g4@6 f4@2 eb4@8 | c5@6 bb4@2 ab4@8 | g4@4 bb4@4 g4@8 | f4@4 d4@4 bb3@8"
```

The next cell puts the patterns in five sections. `part` takes a position, a name and a length in bars. Then it takes one number for each track: the pattern to play, or -1 for none. The tracks enter one after another, and the drums leave in the fourth section.

```spl
section.bars section=0 bars=4
part(0, "PAD", 4, [-1, -1, -1, 0, -1, -1, -1, -1])
part(1, "BASS", 4, [-1, 0, -1, 0, -1, -1, -1, -1])
part(2, "ALL", 8, [0, 0, -1, 0, -1, 0, -1, -1])
part(3, "BREAK", 4, [-1, -1, -1, 0, -1, 0, -1, -1])
part(4, "ALL AGAIN", 8, [0, 0, -1, 0, -1, 0, -1, -1])
for x in song.sections as i
  say f"{i + 1}. {song.scenes[i].name}, {x.bars} bars"
end
```

[`section.copy`](ref/cmd-arrange.md#section-copy) does the work of **Duplicate**. With `vary`, it also gives one track a pattern of its own. Here the copy of the third section has another melody.

```spl
track.select track=5
section.copy section=2 vary=5
phrase.put track=5 bar=1 bars=4 text="eb5@6 d5@2 c5@8 | eb5@6 c5@2 ab4@8 | bb4@4 g4@4 eb5@8 | d5@4 f5@4 d5@8"
say f"The lead now has {len(song.tracks[5].patterns)} patterns, and the song {len(song.sections)} sections."
```

Choose a transition and a starting point with these two controls. The cell after them applies the transition to the last bar of a section. Listen for the change after 4 bars.

```spl
use "widgets"
let how = choice("how", "At the end of ALL", ["STUTTER", "SLOWDOWN", "BUILD", "FILTER DROP", "ECHO OUT", "REVERSE", "GATE", "BRAKE", "BREATH"], 2)
let where_ = slider("where", "Start from section", 1, 5, 3)
```

```spl
let names_ = ["STUTTER", "SLOWDOWN", "BUILD", "FILTER DROP", "ECHO OUT", "REVERSE", "GATE", "BRAKE", "BREATH"]
section.bars section=2 bars=4
section.transition section=2 mode=names_[how.value]
section.txLength section=2 value=2
repeat where_.value - 1
  section.remove section=0
end
say f"{names_[how.value]} over the last bar of a section. The song starts at section {where_.value}."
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
| [`section.txLength`](ref/cmd-arrange.md#section-txlength) | Sets the length and the start of a transition. |
| [`song.swing`](ref/cmd-song.md#song-swing) | Sets the swing. |

## Notes

- The command line has words for the tempo: `tempo 5 90` sets 90 beats per minute at bar 5, and `tempo off` removes the changes. [Its commands](ref/ref-repl.md) has the others.
- Removing a part does not remove its patterns. They stay on their tracks.
- The bars of the song always have 16 steps. The beats of a bar in [the score](score.md) can be another number.

## Related topics

- [The window](studio-window.md) describes the places of the window.
- [Tracks](tracks.md) describes the head of a track and its menu.
- [Automation](automation.md) moves a control along the song.
- [Section transitions](ref/ref-transitions.md) lists every transition.
- [Commands for the arrangement](ref/cmd-arrange.md) has each command with its arguments.
