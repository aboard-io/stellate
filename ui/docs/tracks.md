# Tracks

<!-- guide -->

A track is one part of a song: a sound, the patterns that it plays, and its place in the mix. A song has 1 to 16 tracks. Each one stands as a row on the timeline.

## Purpose

This chapter covers the track as a whole: its kind, its name and order, whether it is heard, and which sound it has. The tracks share the sections, the chords and the tempo of the song.

For the notes of a track, see [Notes and the note editor](notes.md). For the parts of a sound, see [The sound of a track](sound.md). For levels, sends and effects, see [Mixing](mixing.md).

## The kinds of track

Table: The kinds of track

| Kind | Function |
| --- | --- |
| POLY | Plays a chord: several notes at once, each with its own voice. |
| MONO | Plays one note at a time. A new note takes the voice from the last one. |
| DRUMS | Plays a kit of 8 pads. Each row of its pattern is a pad, and each pad is a sound. |
| AUDIO | Plays recordings and not notes. See [Recording](recording.md). |

POLY and MONO tracks have the same sounds and the same controls. A sung part is a POLY or MONO track whose sound is a voice: see [Voices and lyrics](voices.md).

## The head of a track

![The head of a track: 1 the name, 2 mute, solo and zoom, 3 the menu of the track, 4 the volume, 5 the meter, 6 the four views, 7 the three LFOs](img/tracks-head.png)

Table: The head of a track

| Control | Function |
| --- | --- |
| **M** | Mutes the track. |
| **S** | Solos the track: the tracks that are not soloed go silent. |
| Zoom button | Makes the row fill the window. Press Escape to go back. |
| The arrow at the right | Opens the menu **Track actions**. |
| **VOL** | Sets the level, 0 to 100. A new song has 80. |
| Meter | Shows how loud the track is now. |
| **Arrange** | Shows the patterns of the track in the sections. |
| **Ops / Transforms** | Shows the [mangles](mangles.md) of the track. |
| **Automation Lanes** | Shows the [automation](automation.md) of the track. |
| **Sound & Mix** | Shows the sound, the effects and the mix of the track. |
| Three waves | Opens an LFO of the track with a click. A drag to a slider connects the LFO to it. See [Modulation](modulation.md). |

Table: The menu of a track

| Command | Function |
| --- | --- |
| **Play a note** | Plays one note with the sound of the track. |
| **Open the sound** | Changes the row to its sound and mix. |
| **Open Note Editor** | Opens the pattern in the note editor. On a drum track the name is **Open Drum Editor**. |
| **Tuning** | Gives the track its own [tuning](tunings.md). A drum track does not have this. |
| **Rename** | Changes the name, up to 24 characters. |
| **Duplicate** | Adds a copy of the track, with its patterns and its sound. |
| **Remove** | Removes the track and its patterns. |

## Adding and removing a track

To add a track:

1. Click **TRACK** in the bar at the top.
   A menu shows the four kinds of new track.
2. Click **Melodic / Acoustic Model** for a track that plays notes.
   A POLY track with a piano appears under the others.
3. Click **TRACK** again.
4. Click **Drums & Percussion** for a drum track.
   A drum track appears, with a kit like that of the first drum track.

**Neural Voice (VOX-ML)** adds a track that sings, and **Audio: recordings and sound files** adds one for [recordings](recording.md). A song that has 16 tracks takes no more: remove one first.

To remove a track:

1. Click the arrow at the right of the track's name.
2. Click **Remove**.
   The row goes away, and the tracks under it move up one number.

If a track has [a sound of its own in one section](#notes), the menu cannot remove it or a track over it. The command `track.remove` can: see [Running a command on the open song](#running-a-command-on-the-open-song).

Undo brings the track back.

## Naming a track

Tools and scripts look for a track by its name, so a name such as BASS or KEYS is useful in the REPL.

To rename a track:

1. Click the arrow at the right of the track's name.
2. Click **Rename**.
3. Type the new name.
4. Press Enter.
   The head shows the new name.

## Running a command on the open song

Some jobs have a command but no button in the Studio. The script of the open song can run them. The song is built first, and then the commands that you add at the end work on it.

To run a command on the open song:

1. Open [the script of the open song](#/source/songs/this-song).
2. Click after the last line, which is `song.put value=data`.
3. Press Enter.
4. Type `track.select t=` and the number of the track, counted from 0.
5. Press Enter.
6. Type the command, for example `patch.value key="glide" value=90`.
7. Click **APPLY**.
   The command has done its work, and the song is changed. A line in red shows a command that cannot run.

Undo takes the change back. [The commands](ref/cmd-track.md) are the same as in the cells of this manual.

## Changing the order of the tracks

The order has no effect on the sound. [`track.move`](ref/cmd-track.md#track-move) takes a track to another place, and the tracks are counted from 0. Add this line at the end of [the script of the open song](#running-a-command-on-the-open-song) to put the third track at the top:

```text
track.move from=2 to=0
```

The other tracks make room. The track keeps its sound, its patterns and its place in the mix.

## Muting and soloing

To hear one track alone:

1. Click **S** on the track.
   The button is lit, and the other tracks go silent.
2. Click **S** on a second track to hear the two together.
3. Click each lit **S** again.
   All the tracks are heard.

**M** has the opposite effect: it takes one track out. A mute belongs to the song and is saved with it. To take a track out for one section only, give that section no pattern for the track: see [Sections and the timeline](timeline.md).

## Sending tracks through a group

A group, also called a bus, is a channel that several tracks go through. One level, one mute and one set of effects then work on all of them. A song has up to 4 groups.

To send a track through a group:

1. Scroll the timeline to the row **BUSES**, under the tracks.
2. Click **BUS**.
   A group named SUB 1 appears.
3. Click **Sound & Mix** on the track.
4. Click **OUT**.
5. Click **SUB 1**.
   The track now goes to the group, and the group goes to the master.

[Mixing](mixing.md) describes the controls of a group.

## Mono, poly and glide

To make a track play one note at a time:

1. Click **Sound & Mix** on the track.
2. Click **POLY**.
   The button shows **MONO**. Of the notes that start together, one is heard.

Glide makes the pitch slide from the last note to the new one. It has two values, which [`patch.value`](ref/cmd-view.md#patch-value) sets. [Running a command on the open song](#running-a-command-on-the-open-song) tells how to use it on your own track.

Table: The glide values

| Key | Values | Function |
| --- | --- | --- |
| `glide` | 0 to 1000 ms | Sets how long the slide takes. 0 is no slide. |
| `glideMode` | 0 always, 1 legato, 2 slide | Chooses the notes that slide: all of them, those that overlap the last note, or those with a slide mark. |

The next cell plays a mono line with a glide of 90 ms in the mode legato. Notes that touch slide into each other, and a note after a rest starts on its pitch.

```spl
use "songs"
song.init
song.name value="GLIDE"
song.bpm value=100
track.select t=2
track.mode v=1
sound.init
patch.value key="cut" value=70
patch.value key="glide" value=90
patch.value key="glideMode" value=1
note.add notes=[{s: 0, n: 48, l: 5, v: 100}, {s: 4, n: 55, l: 3, v: 100}, {s: 8, n: 51, l: 5, v: 100}, {s: 12, n: 46, l: 2, v: 100}]
```

## Choosing a sound

A preset is a sound that is ready to use. Every preset is one of six kinds. The buttons at the left of the row **Sound & Mix** show the kind of the track, and the menu under them has the presets of that kind only.

Table: The kinds of sound

| Kind | Its sounds |
| --- | --- |
| **NEURON** | Up to four mixed voices, and the models that work out how an instrument moves |
| **CUBE** | Waves, and cubes of waves |
| **SAMPLE** | Recordings that notes play |
| **AUDIO** | Recordings that stand on the timeline as clips |
| **STUDIO** | Racks and studios, which open on a page of their own |
| **VOICE** | Voices that sing or speak words |

To change the kind, click another button. The track gets a sound of that kind, and its notes stay. If the track had a sound of that kind before, that sound comes back. Undo returns the track to what it was.

A drum track can be **NEURON**, **SAMPLE** or **AUDIO**. There are no kits of the other kinds.

To give a track another preset:

1. Click **Sound & Mix** on the track.
2. Click a kind of sound, if you want another.
3. Click the name of the sound, under the kinds.
   The families of that kind appear.
4. Point at a family, and at a group in it.
5. Click a preset.
   The track plays one note with the new sound, and takes the name of the preset.

A drum track shows [kits](drum-kits.md#choosing-a-kit) in the same place. The family **Init** has empty sounds to start from. In the REPL, `preset` and a name does this for the active track, and `kind` and a kind changes the kind. [The commands of the REPL](ref/ref-repl.md) lists the other words.

## Saving your own sound

A sound that you change stays in the song that uses it. The Studio has no list of your own sounds, but the script of a song has each sound as text, and you can copy it to another song.

To use a sound in another song:

1. Open [the script of the song](#/source/songs/this-song) that has the sound.
2. Find the line that has the name of the track after a `#`.
   The sound is under it, as `patch`.
3. Copy the text from the brace after `patch =` to the brace that closes it.
4. Open the other song.
5. Open its script.
6. Put the text in place of the sound of a track.
7. Click **APPLY**.
   The track has the sound.

## Splitting the keyboard with zones

A zone is a range of keys that plays one track. With no zones, a MIDI keyboard plays the active track. A song has up to 8 zones.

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
track.select t=1
zone.add
track.select t=2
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
preset.load for="patch" name="FM bass" t=1
preset.load for="patch" name="Soft saw pad" t=2
phrase.put t=1 bar=1 bars=1 text="[c2]@3 [c2]@1 ~@2 [eb2]@2 [g1]@8"
phrase.put t=2 bar=1 bars=1 text="[c4,eb4,g4]@16"
track.move from=2 to=0
let names = []
for t in song.tracks
  push(names, t.name)
end
say names
```

Listen for the bass line under one held chord. The names show that KEYS is now first.

The commands for a track are `track.add`, `track.mode`, `track.rename`, `track.dup`, `track.remove`, `track.move`, `track.mute`, `track.solo`, `track.level` and `track.pan`. [The track commands](ref/cmd-track.md) lists them all, with their arguments.

## Notes

- `track.mode` counts the kinds in the order of the first table: 0 POLY, 1 MONO, 2 DRUMS, 3 AUDIO.
- A song can give a track another sound in one section. The commands are [`sound.add`](ref/cmd-sound.md#sound-add) and [`sound.edit`](ref/cmd-sound.md#sound-edit).

## Related topics

- [The sound of a track](sound.md): the controls of the row **Sound & Mix**.
- [Mixing](mixing.md): levels, sends, groups and the master.
- [Drum kits](drum-kits.md): the 8 pads of a drum track.
- [MIDI](midi.md): connecting a keyboard.
- [The track commands](ref/cmd-track.md): every command, with its arguments.
