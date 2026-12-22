# Exporting

<!-- guide -->

Exporting is saving a song, or a part of it, as files for other programs. The Export window makes a WAV file of the mix, a WAV file of each track, and a MIDI file of the notes.

## Purpose

Export a song to publish it, to finish it in another audio program, or to give its parts to somebody else. To keep a song so that STELLATE opens it again, save it as a file: see [Songs and files](files.md).

## The ways out

Table: What leaves, where and as what

| What you want | Where | What you get |
| --- | --- | --- |
| The song as sound | **SONG > Export: sound, stems, MIDI** | A `.wav` file |
| Each track as sound | The same, with **Stems** | A `.zip` file with a WAV file for each track |
| The notes | The same, with **MIDI** | A `.mid` file |
| Notation as a picture | [The score](#/score), **SVG** | An `.svg` file |
| Notation as text | [The score](#/score), **ABC** | ABC text that you copy |
| A tuning | [The tuning window](tunings.md) | A `.scl` file, in the Scala format |
| The song as a script | [The script of the song](#/source/songs/this-song), **COPY** | SPL text |
| The song, to open again | **SONG > Save** | A `.json` file, a picture or a link |

## Exporting the mix

To make a sound file of the song:

1. Choose **SONG > Export: sound, stems, MIDI**.
   The [Export](#/?over=export) window opens.
2. Leave **Mix** on, and **Stems** and **MIDI** off.
3. Choose the part of the song beside **Bars**.
4. Click **Export**.
   A bar shows the progress. The browser then saves the file, and the window shows its name, its size and the time that it took.

The window makes the sound faster than it plays, and the song does not have to play. **Export** becomes **Stop** while it works.

![The Export window: 1 the mix, 2 the stems, 3 the MIDI file, 4 the bars to export, 5 the time after the last bar, 6 the bits of a sample, 7 the rate, 8 starts](img/exporting-window.png)

Table: The controls of the Export window

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Mix** | ON, OFF | ON | Makes one file of the whole song, as you hear it. |
| **Stems** | ON, OFF | OFF | Makes a file for each track, group and send effect. |
| **MIDI** | None, As played, As written | None | Makes a MIDI file of the notes. |
| **Bars** | Whole song, the loop, a section, From and to | Whole song | Chooses the part to export. |
| **From**, **To** | The bars of the song | The whole song | Sets the first and the last bar. |
| **Tail** | None, 10 s at most, 30 s at most | 10 s at most | Waits for echoes and reverbs to end after the last bar. |
| **Bits** | 16, 24, 32 floating point | 24 | Sets how exactly each sample is stored. |
| **Rate** | 44.1, 48, 96 kHz | 48 kHz | Sets the number of samples in a second. |

**Loop** is in the list of **Bars** when the timeline has a loop. **From** and **To** appear when you choose **From and to**. The browser remembers the settings, but not the bars.

For a compact disc, choose 16 bits and 44.1 kHz. For work in another audio program, choose 24 bits and the rate of that program. A file of 32 bits cannot clip, so it keeps sounds that are louder than full scale.

## Exporting the stems

A stem is a sound file of one track or one group. All the stems start at the same moment and have the same length, so they fit together in another program.

To export the stems:

1. Open the Export window.
2. Turn on **Stems**.
3. Click **Export**.
   The browser saves one `.zip` file.

Table: The files in the folder

| File | Contents |
| --- | --- |
| `NAME.wav` | The mix, when **Mix** is on. |
| `Stems/01 DRUMS.wav` | A track after its effects, its fader and its place from left to right. |
| `Stems/Group 1 NAME.wav` | A group, with the tracks that play through it. |
| `Stems/In groups/` | The tracks of the groups, one by one. The files of the groups already have their sound. |
| `Stems/Send A PING-PONG.wav` | The return of a send effect. |
| `Stems/Rest of the mix.wav` | The sound that belongs to no track, such as the loops of the looper. |
| `Stems/Mix before the master.wav` | The sum of the stems. |
| `NAME.mid` | The notes, when **MIDI** is on. |
| `Tempo.txt` | The meter, and the place of each change of tempo. |
| `Read me.txt` | What the files are, and their settings. |

A folder has only the files that have a sound. A muted track has none. The effects of [the master](mixing.md) are in the mix and not in the stems.

To hear the same song in another program, put every stem at the start of the timeline, except those of `In groups` and the mix before the master.

## Exporting the notes

To make a MIDI file:

1. Open the Export window.
2. Turn off **Mix** if you want only the notes.
3. Choose **As played** or **As written** beside **MIDI**.
4. Click **Export**.
   The browser saves a `.mid` file, or a `.zip` file with the sound.

Table: The two kinds of MIDI file

| Kind | Contents |
| --- | --- |
| As played | The notes that sound, with their chords, arpeggios, swing, chance, pitch bends and controllers. |
| As written | The notes of the patterns on the grid, without chance, swing or [mangles](mangles.md). |

The file has one track for the tempo and the meter, and one for each track of the song that plays notes, also when it is empty. It has 960 ticks in a quarter note. The pads of a drum track are the notes 36 and up. It has no audio tracks.

## Saving a score

To save a score:

1. Click **SCORE** in the top bar.
   The song appears on staves.
2. Choose which part to show: see [The score](score.md).
3. Click **SVG**.
   The browser saves `stellate-score.svg`.
4. Click **ABC** for the same music as text.
   A field shows the text, and **COPY ABC** copies it.

An SVG picture can be printed at any size. ABC is a way to write notation in plain letters, and other programs can read it.

## Exporting from the console

The command [`export`](ref/ref-repl.md) does the same work. Without other words, it exports the mix of the whole song with the default settings.

```text
export
export stems midi 16 44.1
export mix bars 9-16 tail 0
export midi written section 2
export stop
```

The word `all` stands for the mix, the stems and the MIDI file as played. The word `loop` exports the loop of the timeline, and `32f` makes a file in floating point. The word `tail` takes up to 60 seconds.

## In SPL

A script cannot export a file. It can say a part of the song as text for you to copy. This cell makes a short song and says the notes of its melody as a line that [`phrase.put`](ref/cmd-pattern.md#phrase-put) reads.

```spl
use "songs"
song.init
song.name value="TEXT OUT"
song.bpm value=96
setup(0, 1, "TUNE", 74, [0, 0, 20])
preset.load for="patch" name="Tine piano, FM" t=0
phrase.put t=0 bar=1 bars=2 text="a4@4 c5@2 d5@2 e5@4 ~@4 | d5@2 c5@2 a4@8 ~@4"
def line_of(notes, length)
  let names = ["c", "c#", "d", "eb", "e", "f", "f#", "g", "ab", "a", "bb", "b"]
  let words = []
  let at = 0
  for x in notes
    if x.s > at
      push(words, "~@" + str(x.s - at))
    end
    push(words, names[x.n % 12] + str(floor(x.n / 12) - 1) + "@" + str(x.l))
    at = x.s + x.l
  end
  if at < length
    push(words, "~@" + str(length - at))
  end
  return join(words, " ")
end
say line_of(song.tracks[0].patterns[0].notes, 32)
```

The function works for a line of single notes, in order of time.

## Notes

- An export uses the song as it is when you click **Export**. A later change is not in the file.
- A solo counts, as it does when you play the song. Turn it off before you export.
- The window says how many samples of the mix go past full scale. Lower **OUT**, or choose 32 bits.
- A WAV file or a `.zip` file can have 4 GB at most.
- The Export window does not make a video.

## Related topics

- [Songs and files](files.md) saves a song to open it again.
- [Mixing](mixing.md) sets what the master adds to the mix.
- [MIDI](midi.md) says what else a song keeps for MIDI.
- [The score](score.md) shows the notes on staves.
- [Recording audio](recording.md) brings stems and other files into a song.
