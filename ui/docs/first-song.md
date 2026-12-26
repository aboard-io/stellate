# A first song

<!-- start -->

A song in STELLATE is a set of patterns, one or more for each track, and a list of parts that says which patterns play and for how long. This chapter makes songs in three ways: with a lesson that explains each choice, by hand in the editors, and as a script in this page. Each way takes about ten minutes.

## Learning with Write my first song

**Write my first song** is a lesson in which you write a short piece from the first note. It offers four styles: House, Minuet, Soul and Acoustic folk. Each style keeps a draft of its own in this browser, so you can stop and come back.

To open the lesson:

1. Show the browser with the button at the left of the bar, or press B.
2. Click **Learn**.
3. Click **Lessons**.
4. Click **Write my first song**.
5. Click **Start**.
   The four styles appear.
6. Click a style.

[Open the lesson now](#course:first/in)

House is a loop that goes round while you work, in ten steps. The first steps write the kick, the clap and the hats. Then come the bass, the chords and the hook. The last steps make a plan of the whole song and look back at it.

![A step of the house lesson: 1 play and stop, 2 the layers, 3 why the layer is there, 4 the sixteen steps of the bar, 5 what the lesson says of your pattern, 6 patterns to begin from](img/first-song-lesson.png)

To work through a step of House:

1. Read why the layer is there, at the left.
2. Click the small squares to write the pattern.
   The loop plays what you wrote, and the line under the squares says what it does and what might be better.
3. Click a pattern under **Start from one of these** if you want something to begin from.
4. Click the name of a layer in the row at the top to leave it out for a moment.
   You hear what that layer does.
5. Click **Next**.

**Do that** makes the change that the lesson suggests. **Take back** undoes your last change in the step.

In step 9 you say which layers play in each group of eight bars. On the last step, give the song a name and click **Open in Notes**. The lesson becomes your open song, with each layer on a track of its own.

## Starting with an empty song

An empty song has four tracks called Drums, Bass, Keys and Lead, and one part, Verse, which is 8 bars long.

To start with an empty song:

1. Choose **Start from scratch** under **Compose**. If a song is already open, click its name in the bar and choose **New song**.
   The song shows its four tracks.
2. Click the arrow beside the tempo in the bar.
3. Drag **Tempo** to 118.
4. Click the key in the bar, and choose A.
5. Click the key again, and choose **Minor**.
   The bar says A minor, and the chords over the tracks have changed with it.

## Writing the drums

The tab **Clip** in the editor under the song shows the notes of one track. For drums, each row is a drum and each column is a step. A bar has 16 steps, and 4 steps make a beat.

To make a beat:

1. Click the name of the track Drums.
   Its editor opens under the song.
2. Click the tab **Clip**.
3. Click **One bar**.
   The pattern has 16 steps, and repeats through the part.
4. Click the three dots beside Room kick, and choose **Fill every beat**.
   Four hits appear, one on each beat.
5. Click the three dots beside Room snare, and choose **Fill beats 2 and 4**.
6. Click the three dots beside Room hat, and choose **Fill every 2 steps**.
   Eight hits appear.
7. Press Space to hear the song.
   Listen for the snare on beats 2 and 4. Space stops it again.

![The finished beat: 1 the name of the track, 2 the tab Notes, 3 the length of the pattern, 4 the kick, 5 the snare, 6 the hats, 7 the three dots of a row](img/first-song-drums.png)

A click on an empty step adds one hit, and the [eraser](notes.md) takes hits away.

## Writing the bass

For the other tracks, each row is a pitch. The coloured rows are the key note of the song, here A.

To write a bass line:

1. Click the name of the track Bass.
   The editor shows the notes of the bass.
2. Click **One bar**.
3. Click the coloured row under C2, at the first step of the bar.
   A note 2 steps long appears.
4. Click the same row at the last step of beat 1.
5. Click it at the third step of beat 2, and at the third step of beat 3.
   The pattern has four notes.

To choose another sound for the bass:

1. Click the three dots on the head of the track Bass.
2. Choose **Replace instrument…**.
   The Library opens at the left, at the sounds.
3. Click the field **Search sounds, effects, songs**, and type `fat saw`.
4. Click **Fat saw bass**.
   The sound plays, and what you can do with it appears under the list.
5. Click **Use on**, which has the name of the track after it.
   The track takes the sound and its name.
6. Press B to hide the browser, when you want more room for the song.

## Writing chords

The tab **Clip** can write three notes of the scale at once. The names of the chords stand over the tracks, one for each bar: Am, Em, F and Dm.

To write four chords:

1. Click the name of the track Keys.
2. Click **4 bars**.
3. Choose **In the key** in the list **Rows**.
   Only the notes of A minor have rows, and each row says its name.
4. Choose **Triad** in the list **Writes**.
5. Press on the row A4 at the start of bar 1, and drag to the end of the bar.
   Three notes appear, as long as the bar.
6. Do the same on the row E4 in bar 2, F4 in bar 3 and D4 in bar 4.
7. Drag the level on the head of the track to the left, so that the chords do not cover the bass.

## Making the form of the song

So far one part repeats. A second part lets the song change. In the finished song, the first part has no bass, and the bass comes in with the second.

To add a part, and to take the bass out of the first:

1. Click the name Verse over the tracks. That chooses the part.
   Then click the ⋯ after its name. That is its menu.
2. Choose **Copy to vary**.
   A second Verse appears after the first.
3. Click the first block of the track Bass with the right button.
4. Choose **Leave it out here**.
   The block becomes an empty place in the first part.
5. Click **Back to the start** in the bar, press Space and wait for bar 9.
   The bass comes in there.

![The finished song: 1 the first part, without the bass, 2 the second part, 3 the bass, 4 the chords of the keys](img/first-song-parts.png)

**Rename…** in the menu of a part gives it another name, such as Chorus.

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
- [Notes and the note editor](notes.md) describes the tools of the tab **Clip**.
- [Arranging a song](timeline.md) describes the parts and the form of a song.
- [SPL](spl.md) starts the language from its first words.
