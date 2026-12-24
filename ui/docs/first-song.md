# A first song

<!-- start -->

A song in STELLATE is a set of patterns, one or more for each track, and a list of parts that says which patterns play and for how long. This chapter makes one short song twice: first by hand, then as a script in this page. Each way takes about ten minutes.

## Starting with an empty song

STELLATE opens with a finished song, River. An empty song has four tracks: Drums, Bass, Keys and Lead.

To start with an empty song:

1. Choose **New song** in the menu of the song, which the name at the left of the bar opens.
   The tracks of the empty song take the place of River.
2. Click **Map** in the bar.
   The map appears, with the song at the right.
3. Click **Song** in the bar.
   The song fills the window. Its one part, Verse, is 8 bars long.
4. Turn the wheel of the mouse back, or pinch on the trackpad, until you see all four tracks.
5. Click the tempo in the bar.
6. Drag **Tempo** to 118.
7. Click the key in the bar.
8. Choose A and **Minor** in the menu.
   The bar now says A minor, and the chords have changed with it.

## Writing the drums

The tab **Notes** in the drawer shows the notes of one track. For drums, each row is a drum and each column is a step. A bar has 16 steps, and 4 steps make a beat.

To make a beat:

1. Click the head of the track Drums.
2. Click the tab **Notes**.
3. Click **1 bar**.
   The pattern has 16 steps, and repeats through the part.
4. Click the name Room kick at the left.
   The panel at the right shows what you can do with the whole row.
5. Click **Beat** in the panel.
   Four hits appear, one on each beat.
6. Click the row Room snare at 1.2 and at 1.4.
   A hit appears at each place.
7. Click the name Room hat.
8. Click **2 steps** in the panel.
   Eight hits appear.
9. Press Space to hear the song.
   Listen for the snare on beats 2 and 4. Space stops it again.

![The finished beat: 1 the head of the track, 2 the tab Notes, 3 the length of the pattern, 4 the kick, 5 the snare, 6 the hats, 7 a hit on every beat](img/first-song-drums.png)

## Writing the bass

For the other tracks, each row is a pitch. The coloured row is the key note of the song, here A.

To write a bass line:

1. Click the head of the track Bass.
   The drawer shows the notes of the bass.
2. Click **1 bar**.
3. Click the coloured row under C3, at the first step of the bar.
   A note 2 steps long appears.
4. Click the same row at the last step of beat 1.
5. Click it at the third step of beat 2, and at the third step of beat 3.
   The pattern has four notes.

To choose another sound for the bass:

1. Click the button with three dots in the drawer.
2. Choose **Change the sound**.
   The finder opens at the sounds.
3. Type `fat saw`.
4. Click **Fat saw bass**.
5. Click **Use on** at the foot, which has the name of the track after it.
   The track takes the sound and its name.
6. Click the cross to close the finder.

## Writing chords

The Notes tab can write three notes of the scale at once. The names of the chords stand over the tracks, one for each bar: Am, Em, F and Dm.

To write four chords:

1. Click the head of the track Keys.
2. Click **4 bars** in the tab **Notes**.
3. Choose **Triad** in the list beside **Writes**.
4. Press on the row A4 at the start of bar 1, and drag to the end of the bar.
   Three notes appear, as long as the bar.
5. Do the same on the row E4 in bar 2, F4 in bar 3 and D4 in bar 4.
6. Drag the level in the head of the track to the left, so that the chords do not cover the bass.

> **Note:** A row that is not in the scale of A minor takes one note and no chord. A line at the foot says so.

## Making the form of the song

So far one part repeats. A second part lets the song change. In the finished song, the first part has no bass, and the bass comes in with the second.

To add a part, and to take the bass out of the first:

1. Click the name Verse over the tracks.
2. Click it again.
   The menu of the part opens.
3. Choose **Copy to vary**.
   A second Verse appears after the first.
4. Click the first Verse.
5. Click the head of the bass.
6. Click **Make this one different** in the tab **Notes**.
   The bass now has notes of its own in the first part.
7. Press Command-A (Control-A on Windows and Linux) to select all its notes.
8. Press Delete.
9. Click **Back to the start** in the bar, press Space and wait for bar 9.
   The bass comes in there.

![The finished song: 1 the first part, without the bass, 2 the second part, 3 the bass, 4 the chords of the keys](img/first-song-parts.png)

**Rename** in the menu of a part gives it another name, such as Chorus.

The browser keeps the song after each change. To have a copy that stays, choose **Keep a copy** in the menu of the song: see [Songs and files](files.md).

## Making a beat in SPL

SPL is the language in which STELLATE is scripted. The cells below make the same song. Click **Hear** on a cell to hear it. The cells do not change your song.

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

This cell goes on from the first one, so it says "after 1". In its text, `a1` is the A of octave 1, `@2` makes a note 2 steps long, and `~` is a rest.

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

The next cell uses them. Run it, then move the controls while it plays. The cell runs again at each move and the music goes on from its place. A higher **Bass filter** makes the bass brighter.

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

To work on this song yourself, click **Use as the song** on the last cell. It takes the place of the open song, with every note and section ready to edit. Undo brings the other song back.

## Related topics

- [The window](studio-window.md) names every part of the window.
- [Making changes](making-changes.md) describes knobs, menus and Undo.
- [Notes and the note editor](notes.md) describes the tools of the tab **Notes**.
- [The page of the song](timeline.md) describes the parts and the form of a song.
- [SPL](spl.md) starts the language from its first words.
