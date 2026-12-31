# Exporting

<!-- guide -->

Exporting is saving a song, or a part of it, as files for other programs. The Export room makes a sound file of the song, a file of each sound, the notes as MIDI or MusicXML, and a video.

## Purpose

Export a song to publish it, to finish it in another audio program, or to give its parts to somebody else. To keep a song so that STELLATE opens it again, save it as a disk: see [Songs and files](files.md).

## The ways out

Table: What leaves, where and as what

| What you want | Where | What you get |
| --- | --- | --- |
| The song as sound | [The Export room](#room:export/in), **The song** | A `.wav` file |
| Each track as sound | The same, **Each sound** | A `.zip` file with a WAV file for each track |
| The notes for a music program | The same, **The notes** as MIDI | A `.mid` file |
| The notes for a notation program | The same, **The notes** as MusicXML | A `.musicxml` file |
| The pictures with the song | The same, **Video** | A video file |
| A project for another studio | The same | `.dawproject`, `.als`, or `.abl` |
| Notation as a picture | [Notation](score.md), **File > Score as SVG** | An `.svg` file |
| The song, to open again | **Export > Save as disk** in the song menu | A `.png` picture |

## Exporting the song as sound

To make a sound file of the song:

1. Open the song menu at the left of the bar and choose **Export > Export…**.
   The Export room opens.
2. Leave **The song** on, and the other three tiles off.
3. Drag over the parts that you want, or click **The whole song**.
4. Read the last line.
   It says how long the file is and about how large.
5. Click **Export**.
   A line shows the progress, and then the browser saves the file.

The room makes the sound faster than it plays, and the song does not have to play.

![The Export room: 1 what to make, 2 the bars, 3 the first and the last bar, 4 the quality, 5 the rate, 6 the time after the last bar, 7 the Main strip, 8 what comes out, 9 starts](img/exporting-window.png)

Table: The controls of the Export room

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **The song** | ON, OFF | ON | Makes one file of the whole song, as you hear it. |
| **Each sound** | ON, OFF | OFF | Makes a file for each track and each bus. |
| **The notes** | ON, OFF | OFF | Makes a file of the notes. |
| **Video** | ON, OFF | OFF | Makes a video of [the pictures](video.md) with the song. |
| **The whole song** | ON, OFF | ON | Takes every bar. |
| **From bar**, **To bar** | The bars of the song | The whole song | Set the first and the last bar. |
| **Quality** | 16-bit, 24-bit, 32-bit | 24-bit | Sets how exactly each sample is stored. |
| **Rate** | 44.1, 48, 96 kHz | 48 kHz | Sets the number of samples in a second. |
| **The end** | Cut, Rings 10 s, Rings 30 s | Rings 10 s | Waits for echoes to end after the last bar. |
| **Main** | 8 choices | The song's own | Chooses how the song is finished. It is part of the song, so you hear it here too. |

For a compact disc, choose 16-bit and 44.1 kHz. For work in another audio program, choose 24-bit and the rate of that program. A file of 32 bits cannot clip, so it keeps sounds that are louder than full scale.

## Exporting each sound

A stem is a sound file of one track or one bus. All the stems start at the same moment and have the same length, so they fit together in another program.

To export the stems:

1. Open the Export room.
2. Click **Each sound**.
3. Click **Export**.
   The browser saves one `.zip` file.

Table: The files in the folder

| File | Contents |
| --- | --- |
| `NAME.wav` | The song, when **The song** is on. |
| `Stems/01 DRUMS.wav` | A track after its effects, its level and its place from left to right. |
| `Stems/Bus 1 NAME.wav` | A bus after its effects and its level, with all that plays into it and is sent to it. |
| `Stems/In buses/` | The tracks that play into a bus, one by one. The files of the buses already have their sound. |
| `Stems/Rest of the mix.wav` | The sound that belongs to no track, such as the loops. |
| `Stems/Mix before the master.wav` | The sum of the stems. |
| `Tempo.txt` | The meter, and the place of each change of tempo. |
| `Read me.txt` | What the files are, and their settings. |

A folder has only the files that have a sound. A silent track has none. The effects of [the Main strip](mixing.md) are in the song and not in the stems.

To hear the same song in another program, put every stem at the start of the timeline, except those of `In buses` and the mix before the Main strip.

## Exporting the notes

To make a file of the notes:

1. Open the Export room.
2. Click **The notes**, and turn off **The song** if you want only the notes.
   Three more choices appear.
3. Choose **MIDI**, **MusicXML** or **Both** beside **Written as**.
4. Choose **As they are played** or **As they are written**.
5. Click **Export**.
   The browser saves the file, or a `.zip` file when there are several.

Table: The choices for the notes

| Choice | Contents |
| --- | --- |
| **MIDI** | A `.mid` file for a sequencer or an audio program. It has 960 ticks in a quarter note. |
| **MusicXML** | A score for a notation program. |
| **One for each sound too** | A MIDI file for every track, beside the one with all of them. |
| **As they are played** | The notes that sound, with their chords, arpeggios, swing and chance. |
| **As they are written** | The notes of the patterns, without chance, swing or [transforms](mangles.md). |

The pads of a drum track are the notes 36 and up in the MIDI file. Tracks of recordings have no notes, so they are not in it.
The format has no tempo under 3.58 beats a minute. For a slower song, one beat is written as 4 or 8 quarter notes at a faster tempo, so the notes last as long as in the song. The export says so.

## Exporting a video

To make a video of the song:

1. Open the Export room.
2. Click **Video**.
3. Choose the bars.
4. Click **Export**.
   The room draws every picture, which takes longer than the sound.

[Video](video.md) describes how to make the pictures.

## Exporting from the command line

The command [`export`](ref/ref-repl.md) does the same work. Without other words, it exports the mix of the whole song.

```text
export
export stems midi 16 44.1
export mix bars 9-16 tail 0
export midi written section 2
export stop
```

The word `all` stands for the mix, the stems and the MIDI file as played, and `32f` makes a file in floating point. The word `tail` takes up to 60 seconds.

## In SPL

A script cannot export a file. It can say a part of the song as text for you to copy. This cell makes a short song and says the notes of its melody as a line that [`phrase.put`](ref/cmd-pattern.md#phrase-put) reads.

```spl
use "songs"
song.init
song.name value="TEXT OUT"
song.bpm value=96
setup(0, 1, "TUNE", 74, [0, 0, 20])
preset.load for="patch" name="Tine piano, FM" track=0
phrase.put track=0 bar=1 bars=2 text="a4@4 c5@2 d5@2 e5@4 ~@4 | d5@2 c5@2 a4@8 ~@4"
def line_of(notes, length)
  let names = ["c", "c#", "d", "eb", "e", "f", "f#", "g", "ab", "a", "bb", "b"]
  let words = []
  let at = 0
  for x in notes
    if x.s > at
      push(words, f"~@{x.s - at}")
    end
    push(words, f"{names[x.n % 12] + str(floor(x.n / 12) - 1)}@{x.l}")
    at = x.s + x.l
  end
  if at < length
    push(words, f"~@{length - at}")
  end
  return join(words, " ")
end
say line_of(song.tracks[0].patterns[0].notes, 32)
```

The function works for a line of single notes, in order of time.

## Notes

- An export uses the song as it is when you click **Export**. A later change is not in the file.
- A solo counts, as it does when you play the song. Turn it off before you export.
- The room says when the song was too loud. Lower the level of the song in **Mix**, or choose 32-bit.
- A WAV file or a `.zip` file can have 4 GB at most. The Export room says how long the chosen bars last, and refuses a length that does not fit.

## Related topics

- [Songs and files](files.md) saves a song to open it again.
- [Mixing](mixing.md) sets what the Main strip adds to the song.
- [MIDI](midi.md) says what else a song keeps for MIDI.
- [The score](score.md) shows the notes on staves.
- [Recording audio](recording.md) brings stems and other files into a song.
