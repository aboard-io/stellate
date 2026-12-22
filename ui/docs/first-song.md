# A first song

<!-- start -->

A song in STELLATE is a set of patterns, one or more for each track, and a list of sections that says which patterns play and for how long. This chapter makes one short song twice: first by hand in the Studio, then as a script in this page. Each way takes about ten minutes.

## Starting with an empty song

The Studio opens with a finished song. The library has an empty one, INIT, with four tracks: DRUMS, BASS, KEYS and LEAD.

To start with the empty song:

1. Click **SONG** in the top bar.
2. Choose **Open > A song or score from the library**.
   The list of songs opens.
3. Click **INIT** in the list.
   Its description appears at the right.
4. Click **▶ LOAD SONG**.
   The timeline returns with four empty tracks and one section, LOOP, 4 bars long.
5. Drag **BPM** in the top bar until it says 118.
   An arrow key then moves it by 1 when the drag is not exact.
6. Click **C MINOR** in the top bar.
7. Choose A in the **Key** submenu.
   The button now says **A MINOR**.

## Drawing the drums

A pattern of one bar has 16 steps, and 4 steps make a beat. In the drum editor, each row is a drum and each column is a step. The numbers at the top count the beats.

To make a beat:

1. Click the empty pattern in the row of the track DRUMS.
   The drum editor opens.
2. Click **E** in the row **KICK** two times.
   Four hits appear, one on each beat. **E** spreads hits evenly, and each click adds one or more.
3. Click the row **SNARE** under the numbers 2 and 4.
   A hit appears at each place.
4. Click the row **HAT** at the third step of each beat.
   Four hits appear, half way between the kicks.
5. Click the row **HAT** at the last step of the bar.
6. Press Space to hear the pattern.
   The bar repeats. Listen for the snare on beats 2 and 4.
7. Press Space to stop.
8. Click the cross at the top right to close the editor.

![The drum editor with the finished beat: 1 the E button of the kick, 2 the snare, 3 the hats, 4 the cross that closes the editor](img/first-song-drums.png)

## Drawing the bass

In the note editor, each row is a pitch. A yellow row is the root of the key, here A.

To write a bass line:

1. Click the empty pattern in the row of the track BASS.
   The note editor opens.
2. Click the row A3 at the first step of the bar.
   A note 2 steps long appears.
3. Click the row A3 at the first step of beat 2.
4. Click the row C4 at the third step of beat 2.
5. Click the row A3 at the third step of beat 3.
6. Click the row G3 at the first step of beat 4.
   The pattern has five notes.
7. Press Command-A (Control-A on Windows and Linux) to select all the notes.
8. Click **−OCT** two times.
   The notes move down two octaves.
9. Click the cross to close the editor.

> **Note:** The last note that you drew stays selected. Without step 7, **−OCT** moves the last note alone.

To choose a sound for the bass:

1. Click the last of the four view buttons in the head of the track BASS.
   The row shows the sound of the track.
2. Click **INIT** at the left of the row.
   A menu of sounds opens.
3. Choose **Analog & Virtual Analog > Bass > FAT BASS**.
   The track takes the sound and its name.
4. Click the first view button to see the pattern again.

## Adding chords

The **CHORD** tool draws three notes of the scale at once. A pattern of 64 steps lasts four bars, so it has room for four chords.

To write four chords:

1. Click the empty pattern in the row of the track KEYS.
2. Click **64** in the top row of the note editor.
   The grid shows four bars.
3. Click **CHORD**.
4. Click the row A3 at the first step of bar 1.
   Three notes appear, 4 steps long.
5. Click the row F3 at the first step of bar 2.
6. Click the row C4 at the first step of bar 3.
7. Click the row G3 at the first step of bar 4.
8. Click **LEGATO**.
   Each chord now lasts until the next one.
9. Click the cross to close the editor.

Choose the sound of this track as you did for the bass. **Analog & Virtual Analog > Pad > POLY SYNTH** is the one that the script below uses. Then drag **VOL** in the head of the track to about 50, so that the chords do not cover the bass.

## Making the form of the song

So far one section repeats. A second section lets the song change. In the finished song, the first section has no bass, and the bass comes in with the second.

To add a section and to take the bass out of the first:

1. Click the section LOOP in the row **SECTIONS**.
2. Click **DUP** in it.
   A copy, LOOP 2, appears after it.
3. Click the pattern of the bass track under the first section.
   The note editor opens.
4. Click **DUP** in the top row of the editor.
   The first section now has a pattern of its own.
5. Click **CLEAR**.
6. Click the cross to close the editor.
   The bass track is empty under LOOP, and keeps its notes under LOOP 2.
7. Click the button at the left of **PLAY** to go to the start.
8. Click **PLAY**.
   The bass comes in at bar 5.

The browser keeps the song after each change. To keep a copy of your own, choose **SONG > Save > As a file (.json)**.

## Making a beat in SPL

SPL is the language in which STELLATE is scripted. The cells below make the same song. Click **RUN** on a cell to hear it. The cells do not change the song on your timeline.

In the drum rows, a letter or a dot is one step: `x` is a hit, `X` a loud one, `.` a rest. K is the kick, C the clap and H the closed hat. Listen for the kick on every beat.

```spl
use "songs"
song.init
song.name value="FIRST SONG"
song.bpm value=118
song.key value=9
song.scale value="MINOR"

drums(0, "DRUMS", "Club kit", 74, [0, 0, 10])
beat("FLOOR", {
  K: "x...x...x...x...",
  C: "....x.......x...",
  H: "..x...x...x...xx"
}, 100, 70, 118, 0)
```

`song.init` makes an empty song with eight tracks. The line that starts with `drums` sets up track 0. It gives a name, a kit, a level, and how much of the track goes to the echo, the chorus and the reverb. SPL counts tracks from 0. Key 9 is A, because C is 0.

## Adding the bass and the chords in SPL

This cell goes on from the first one, so its bar says "after 1". In its text, `a1` is the A of octave 1, `@2` makes a note 2 steps long, and `~` is a rest.

A note with no `@` lasts 4 steps. Listen for the bass between the kicks.

```spl
setup(1, 1, "BASS", 80, [0, 0, 0])
preset.load for="patch" name="Fat saw bass" t=1
phrase.put t=1 bar=1 bars=1 text="a1@2 ~@2 a1@2 c2@2 ~@2 a1@2 g1@4"
```

In the next cell, square brackets with commas stack notes into a chord. A bar line, `|`, only helps you read. The cell also sets an echo and a reverb that the chords go to. Listen for the echo in the gap after each chord.

```spl
setup(2, 0, "KEYS", 52, [30, 20, 35])
preset.load for="patch" name="Poly synth" t=2
preset.load for="fx" slot=0 name="Eighth ping-pong"
preset.load for="fx" slot=2 name="Big hall"
phrase.put t=2 bar=1 bars=4 text="[a3,c4,e4]@12 ~@4 | [f3,a3,c4]@12 ~@4 | [c4,e4,g4]@12 ~@4 | [g3,b3,d4]@12 ~@4"
```

## Adding controls

A cell can place controls on the page. This one makes a slider for the tempo, a knob for the filter of the bass, and a switch.

```spl
use "widgets"
let speed = slider("speed", "Tempo", 80, 160, 118)
let open = knob("open", "Bass filter", 20, 120, 60)
let hats = toggle("hats", "Busy hats", false)
```

The next cell uses them. Run it, then move the controls above while it plays. The cell runs again at each move and the music goes on from its place. A higher **Bass filter** makes the bass brighter.

```spl
song.bpm value=speed.value
track.select t=1
patch.value key="cut" value=open.value

track.select t=0
pattern.clear
beat("FLOOR", {
  K: "x...x...x...x...",
  C: "....x.......x...",
  H: hats.value ? "xxxXxxxXxxxXxxxX" : "..x...x...x...xx"
}, 100, 70, 118, 0)
```

## Making the form in SPL

[part](ref/lib-songs.md#part) sets one section: its place, its name, its length in bars, and the pattern that each of the eight tracks plays. `-1` is silence. The first three numbers are the drums, the bass and the keys. Listen for the bass at bar 5 and the drums at bar 9.

```spl
section.bars k=0 bars=4
part(0, "KEYS ALONE", 4, [-1, -1, 0, -1, -1, -1, -1, -1])
part(1, "BASS IN", 4, [-1, 0, 0, -1, -1, -1, -1, -1])
part(2, "ALL", 8, [0, 0, 0, -1, -1, -1, -1, -1])
part(3, "FLOOR", 4, [0, 0, -1, -1, -1, -1, -1, -1])
part(4, "ALL AGAIN", 8, [0, 0, 0, -1, -1, -1, -1, -1])
section.select k=0
say "This song has " + len(song.sections) + " sections."
```

To put this song on your timeline, click **OPEN IN THE TIMELINE** in the bar of the last cell. It takes the place of the open song, with every note and section ready to edit. Undo brings the other song back.

## Related topics

- [The Studio window](studio-window.md) names every part of the window.
- [Making changes](making-changes.md) describes sliders, menus, selection and Undo.
- [Notes and the note editor](notes.md) describes the tools of the editor.
- [The timeline](timeline.md) describes sections and the form of a song.
- [SPL](spl.md) starts the language from its first words.
