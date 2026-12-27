# Tracks

<!-- guide -->

A track is one part of the music: a sound, the notes that it plays, and its place in the mix. A song has 1 to 32 tracks. Each one has a colour, and stands as a row in the song.

## Purpose

This chapter covers the track as a whole: its kind, its name and order, whether it is heard, and which sound it has. The tracks share the parts, the chords and the tempo of the song.

For the notes of a track, see [Notes and the note editor](notes.md). For its sound, see [The sound of a track](sound.md). For levels and effects, see [Mixing](mixing.md).

## The kinds of track

Table: The kinds of track

| Kind | Function |
| --- | --- |
| Drums | Plays a kit of 8 pads. Each row of its notes is a pad, and each pad is a sound. |
| Bass | Plays one note at a time. A new note takes the voice from the last one. |
| Keys, strings, voices, synths | Plays chords: several notes at once, each with its own voice. |
| Recordings | Plays recordings and not notes. See [Recording](recording.md). |

A track that sings is of the third kind, with a voice for its sound: see [Voices and lyrics](voices.md).

## The head of a track

![The head of a track: 1 the name, 2 solo, 3 mute, 4 the menu of the track, 5 the level, 6 the notes of the track, 7 the name in the editor](img/tracks-head.png)

Table: The head of a track

| Control | Function |
| --- | --- |
| The name | Chooses the track, and opens its editor under the song. |
| **S** | Plays this track alone, or with the others that have **S** on. |
| **M** | Silences the track. |
| Three dots | Open the menu of the track. |
| The wide bar | Sets the level of the track in the mix. |
| The narrow bar | Sets the place of the track between left and right. |

**S** is there on the chosen track, and on a track that has the pointer over it. On a phone, the head has the name, **M** and the three dots.

The head of a drum track has an arrow too. It opens the kit: a row for each drum under the track, with the level of the drum in its name, **M**, **S** and its [automation](automation.md). The button **more drums** at the end adds the drums that the song does not play, and says how many there are. The arrow closes the kit again.

## The menu of a track

Click the three dots on the head of a track to open its menu. A click with the right button of the mouse on the head opens it too.

Table: The menu of a track

| Item | Function |
| --- | --- |
| **Edit sound** | Opens the controls of the sound. |
| **Replace instrument…** | Opens the Library at the sounds. On a drum track it is **Replace kit…**. |
| **Find similar sounds** | Finds the sounds in the Library that are most like this one. |
| **MIDI to…** | Sends the notes of the track to another track's instrument. |
| **Add automation…** | Draws [a line](automation.md) that moves a control during the song. |
| **Microphone…** | Places a microphone in front of the sound. |
| **Rename…** | Changes the name. |
| **Duplicate** | Adds a copy of the track, with its notes and its sound. |
| **Move up**, **Move down** | Move the track one place. |
| **Freeze** | Plays a take in place of the instrument and effects. |
| **Unfreeze** | Brings back the original track. |
| **Bounce in place** | Makes an audio track and mutes the original. |
| **Bounce part** | Makes a copy of the chosen part as audio. |
| **Delete** | Deletes the track and its notes. |

## Freezing a track

Click the three dots on the head of the track and choose **Freeze**.
The track plays a recording of itself. Its instruments, inserts and EQ are
in the recording. The level, pan, sends and their changes over the song
still work. The group, returns and master still run as you listen.

The head says **Frozen**. If the tempo changes, or you edit the track
that keys a compressor, it says **Out of date**. Choose **Freeze again**
to hear the change. Choose **Unfreeze** to go back to the
original. Editing its notes, sound or effects unfreezes it in the same step.

## Bouncing in place

Choose **Bounce in place** in that menu. A new audio track appears beside
the original, which is now muted. To take only one part, select the part
first and choose **Bounce part**. The recording starts on
that part and includes the sound that dies away after it, up to 30 seconds.
**Undo** removes the copy and puts the old track back as it was.

## Adding and removing a track

To add a track:

1. Click **Add a sound**, under the last track.
   A menu shows the kinds of track.
2. Choose a kind, for example **Drums**.
   The new track appears under the others.

A sound file that you [drop on the window](files.md#dropping-a-file-on-the-window) makes a track of recordings by itself. A song that has 32 tracks takes no more: remove one first.

To remove a track:

1. Click the three dots on the head of the track.
2. Choose **Delete**.
   The row goes away, and the tracks under it move up.

Undo brings the track back.

## Naming and ordering the tracks

A script and the command line look for a track by its name, so a name such as Bass or Keys is useful. A track that gets a new sound can take the name of the sound.

Choose **Rename…** in the menu of the track to change its name, and **Move up** or **Move down** to change its place. The order has no effect on the sound.

## Running a command on the open song

Some jobs have a command and no button. The [Script room](#room:script/in) runs them on the open song.

To run a command on the open song:

1. Open the Script room.
   A script that does nothing yet appears, with a line for commands under it.
2. Click the line for commands, which says "One line. Try: bpm 120".
3. Type the command, for example `track.move from=2 to=0`.
4. Click **Do it**.
   The answer appears over the line, and the song is changed.

Undo takes the change back. A longer script goes in the field at the top, and **Run on the song** runs it. [The commands for tracks](ref/cmd-track.md) are the same as in the cells of this manual. SPL counts tracks from 0.

## Muting and soloing

To hear one track alone:

1. Click the name of the track.
2. Click **S** on it.
   The button is lit, and the other tracks go silent.
3. Click **S** on a second track to hear the two together.
4. Click each lit **S** again.
   All the tracks are heard.

**S** on one drum of an open kit does the same for that drum: the other drums and all the other tracks go silent. The **S** of the kit is lit with it. Click that one to hear the drum with the other tracks.

**M** has the opposite effect: it takes one track out. A mute belongs to the song and is kept with it. To take a track out of one part only, leave it out there: see [Silence in a part](timeline.md#silence-in-a-part).

## Sending tracks through a group

A group, also called a bus, is a channel that several tracks go through. One level and one mute then work on all of them. A song has up to 4 groups.

To send a track through a group:

1. Press X to open the mixer, click the three dots at the right of its head, and choose **Add group**.
   A strip for the group appears after the tracks.
2. Click **Master** at the top of the strip of a track.
3. Choose the group in the menu.
   The track now goes to the group, and the group goes to the master.

[Mixing](mixing.md) describes the controls of a group.

## One note at a time, and glide

A track of the kind **Bass** plays one note at a time. Glide makes the pitch slide from the last note to the new one.

To set the glide of a track:

1. Click the name of the track, and the tab **Devices**.
2. Press **All settings**, and find the box **Playing**.
3. Raise **Glide**.
   Each note slides from the one before.
4. Click **More** in the box.
5. Choose **When joined** beside **Glides**, if only notes that touch are to slide.

Table: The glide values in a script

| Key | Values | Function |
| --- | --- | --- |
| `glide` | 0 to 1000 ms | Sets how long the slide takes. 0 is no slide. |
| `glideMode` | 0 always, 1 legato, 2 slide | Chooses the notes that slide: all of them, those that overlap the last note, or those with a slide mark. |

The next cell plays a line with a glide of 90 ms in the mode legato. Notes that touch slide into each other, and a note after a rest starts on its pitch.

```spl
use "songs"
song.init
song.name value="GLIDE"
song.bpm value=100
track.select track=2
track.mode mode=1
sound.init
patch.value key="cut" value=70
patch.value key="glide" value=90
patch.value key="glideMode" value=1
note.add notes=[{s: 0, n: 48, l: 5, v: 100}, {s: 4, n: 55, l: 3, v: 100}, {s: 8, n: 51, l: 5, v: 100}, {s: 12, n: 46, l: 2, v: 100}]
```

## Choosing a sound

To give a track another sound:

1. Click the name of the track.
2. Click the three dots on its head, and choose **Replace instrument…**.
   The Library opens at the sounds, in groups such as **Analogue** and **Voices**.
3. Type a word, or click a group.
4. To hear a sound first, rest the pointer on its name, or hold your finger on it.
   It plays. The track keeps the sound it has.
5. Click the sound you want.
   The track has the sound, and its notes stay.

You can hear sounds while the song plays. A drum track takes [a kit](drum-kits.md#choosing-a-kit) in the same way, from **Drum kits**.

## Saving your own sound

A sound that you change stays in the song. To have it in other songs, save it as a preset.

To save a sound:

1. Click the name of the track, and the tab **Devices**.
2. Click the three dots of the instrument, and choose **Save preset**.
   A field asks for a name.
3. Type a name, and click **Save**.
   The sound is in the library, under that name.

The sound is kept in this browser. [The song format](song-format.md) shows how a sound is written as text.

## Splitting the keyboard with zones

A zone is a range of keys that plays one track. With no zones, a MIDI keyboard plays the active track. A song has up to 8 zones.

The box **Which keys play it**, among **All settings** on the tab **Devices**, draws the zones over a keyboard. Drag an end of a zone, or the whole of one. [Playing from MIDI](midi.md) has the steps.

Table: The commands for a zone

| Command | Range | Function |
| --- | --- | --- |
| [`zone.add`](ref/cmd-track.md#zone-add) | | Adds a zone for the selected track. The second zone splits the keyboard at middle C. |
| [`zone.lo`](ref/cmd-track.md#zone-lo), [`zone.hi`](ref/cmd-track.md#zone-hi) | 0 to 127 | Sets the lowest and the highest key. 60 is middle C. |
| [`zone.track`](ref/cmd-track.md#zone-track) | | Chooses the track that the zone plays. |
| [`zone.tr`](ref/cmd-track.md#zone-tr) | | Moves the notes of the zone up or down in semitones. |
| [`zone.ch`](ref/cmd-track.md#zone-ch) | 0 to 16 | Chooses a MIDI channel. 0 is all channels. |
| [`zone.vlo`](ref/cmd-track.md#zone-vlo), [`zone.vhi`](ref/cmd-track.md#zone-vhi) | | Sets the softest and the hardest velocity that the zone plays. |
| [`zone.clear`](ref/cmd-track.md#zone-clear) | | Removes every zone. |

The next cell splits the keyboard. The keys under middle C play track 1, and the others play track 2.

```spl
song.init
track.select track=1
zone.add
track.select track=2
zone.add
say song.zones
```

Two zones with the same keys play two tracks at once, which is a layer. To have zones in the open song, [run the commands on it](#running-a-command-on-the-open-song).

## In SPL

A script can make every track that a song needs. The next cell sets three tracks: a kit, a bass that plays one note at a time, and chords. It then moves the chords to the top.

```spl
use "songs"
song.init
song.name value="THREE TRACKS"
song.bpm value=112
drums(0, "KIT", "Electro kit", 84, [0, 0, 6])
setup(1, 1, "BASS", 80, [0, 0, 0])
setup(2, 0, "KEYS", 70, [10, 0, 20])
preset.load for="patch" name="FM bass" track=1
preset.load for="patch" name="Soft saw pad" track=2
phrase.put track=1 bar=1 bars=1 text="[c2]@3 [c2]@1 ~@2 [eb2]@2 [g1]@8"
phrase.put track=2 bar=1 bars=1 text="[c4,eb4,g4]@16"
track.move from=2 to=0
let names = []
for t in song.tracks
  push(names, t.name)
end
say names
```

Listen for the bass line under one held chord. The names show that KEYS is now first.

The commands for a track are `track.add`, `track.mode`, `track.rename`, `track.duplicate`, `track.remove`, `track.move`, `track.mute`, `track.solo`, `track.level` and `track.pan`. [The track commands](ref/cmd-track.md) lists them all, with their arguments.

## Notes

- `track.mode` counts the kinds in this order: 0 several notes, 1 one note, 2 drums, 3 recordings.
- A song can give a track another sound in one section. The commands are [`sound.add`](ref/cmd-sound.md#sound-add) and [`sound.edit`](ref/cmd-sound.md#sound-edit).

## Related topics

- [The sound of a track](sound.md): the controls of the tab **Devices**.
- [Mixing](mixing.md): levels, groups, shared effects and the master.
- [Drum kits](drum-kits.md): the 8 pads of a drum track.
- [MIDI](midi.md): connecting a keyboard.
- [The track commands](ref/cmd-track.md): every command, with its arguments.
