# MIDI

<!-- guide -->

MIDI is a standard way to write down notes, controls and tempo, so that musical programs and instruments can exchange them. The Studio saves the notes of a song as a MIDI file. It does not read a MIDI keyboard, and it does not send notes to another instrument.

## Purpose

Use a MIDI file to take the notes of a song to another music program or to a program that prints scores. To play the Studio by hand, use [its keyboard on the screen](studio-window.md).

A song also keeps settings for MIDI: key zones, ports, channels and what a finger does during a note. You can change them here and in scripts. The last of them changes the sound in the Studio, and the others wait for a program that connects to instruments.

## Saving the notes as a MIDI file

To save a MIDI file:

1. Choose **SONG > Export: sound, stems, MIDI**.
   The [Export](#/?over=export) window opens.
2. Turn off **Mix**.
3. Choose **As played** or **As written** beside **MIDI**.
4. Click **Export**.
   The browser saves a file with the name of the song and the ending `.mid`.

**As played** has the notes that sound, with chance, swing, arpeggios and bends. **As written** has the notes of the patterns on the grid. [Exporting the notes](exporting.md#exporting-the-notes) says what is in each kind.

## Splitting the keyboard

A key zone gives a range of keys to one track. Two zones side by side make a split, and two that overlap make a layer.

![The key zones: 1 the keys of each zone, 2 the track, 3 the lowest key, 4 the highest key, 5 the channel, 6 removes the zone, 7 adds a zone](img/midi-zones.png)

To give the low keys to one track and the high keys to another:

1. Choose **SONG > Perform: looper, decks and zones**.
2. Click **KEY ZONES**.
3. Click **ADD A ZONE**.
   A zone for the selected track covers all the keys.
4. Drag **TO** to B3.
   The coloured bar above the keys ends there.
5. Click **ZONE**.
   A second zone appears.
6. Click the name of its track, and choose the other track.
7. Drag **FROM** of the second zone to C4.
   The two bars meet at middle C.

Table: The controls of a key zone

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| Track | The tracks of the song | The selected track | Chooses the track that the keys play. |
| **FROM** | C-1 to G9 | C-1 | Sets the lowest key. |
| **TO** | C-1 to G9 | G9 | Sets the highest key. |
| Channel | **ANY CHANNEL**, 1 to 16 | **ANY CHANNEL** | Chooses the MIDI channel that the zone listens to. |
| The bin | Button | None | Removes the zone. |
| **ZONE** | Button | None | Adds a zone for the selected track. |

> **Note:** The keyboard on the screen plays the selected track and not the zones. While a song has zones, a note that you click in the note editor sounds on the track of its zone.

## The expression of one note

On an ordinary keyboard, a pitch bend moves every note. On an MPE keyboard, each finger bends, presses and slides its own note. MPE stands for MIDI polyphonic expression.

A song keeps this in the note itself. The key `x` of a note holds up to three lists:

Table: The expression of a note

| Key | Range | What the finger does |
| --- | --- | --- |
| `b` | −96 to 96 semitones | Bends the note. |
| `p` | 0 to 127 | Presses the key. |
| `y` | 0 to 127 | Slides along the key. 64 is the middle. |

Each list has pairs of a time and a value. The time is in steps from the start of the note. The value moves in a straight line from one pair to the next, and the last one stays. A list has up to 128 pairs. The command `note.add` leaves `x` out, so a script writes it into a copy of the song. The key `rv` holds the speed of the release.

The bend changes the pitch of every sound. Pressure and slide change what [the modulation](modulation.md) of the sound gives to the sources **PRESSURE** and **SLIDE**. The source **BEND** follows the bend.

The next cell plays a chord of three notes. The middle note bends up a tone, and the top note opens its filter as the pressure grows.

```spl
use "songs"
song.init
song.name value="THREE FINGERS"
song.bpm value=80
setup(1, 0, "CHORD", 78, [0, 0, 30])
sound.init
track.select t=1
mod.wire src="PRESSURE" dst="CUTOFF" amt=70
patch.value key="cut" value=50
note.add notes=[{s: 0, n: 57, l: 14, v: 90}, {s: 0, n: 60, l: 14, v: 90}, {s: 0, n: 64, l: 14, v: 90}]
let s = copy(song)
let notes = s.tracks[1].patterns[0].notes
notes[1].x = {b: [0, 0, 4, 0, 8, 2]}
notes[2].x = {p: [0, 0, 12, 127]}
song.put value=s
say song.tracks[1].patterns[0].notes[1].x
```

> **Note:** The note editor does not show this expression. It keeps it when you move or copy a note.

## In SPL

A script can set the zones, and the port and the channel of a track. The song keeps them. This script gives keys up to B3 to track 2 and the rest to track 3, and puts track 4 on port A, channel 5.

```spl
use "songs"
song.init
zone.add
zone.track value=1 z=0
zone.hi value=59 z=0
zone.add
zone.track value=2 z=1
zone.lo value=60 z=1
track.midiPort t=3 value=1
track.midiOutCh t=3 value=5
for z in song.zones as i
  say "Zone " + str(i + 1) + ": keys " + z.lo + " to " + z.hi + ", track " + str(z.t + 1)
end
```

[Commands for tracks, groups and zones](ref/cmd-track.md) lists the commands that start with `midi`, `track.midi` and `zone`. The commands [`midi.mpe`](ref/cmd-track.md#midi-mpe) and [`midi.mpeBend`](ref/cmd-track.md#midi-mpebend) say how an MPE keyboard divides its channels. They have no effect without a keyboard.

## Notes

- Middle C is C4, which is the MIDI note 60.
- In a MIDI file, the pads of a drum track are the notes 36 and up.
- The Studio does not open MIDI files. To bring in a melody as text, use ABC in [the score](score.md).

## Related topics

- [Exporting](exporting.md) describes every file that a song can become.
- [Playing live](live.md) describes the looper and the decks.
- [Modulation](modulation.md) describes pressure, slide and bend as sources.
- [The song format](song-format.md) lists every key of a note.
