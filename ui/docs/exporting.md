# Exporting
<!-- guide -->

Exporting is taking a song, or a part of it, out of STELLATE for use somewhere else. A song can leave as a video with sound, as notation, as MIDI to another instrument, as a script, or as a file that STELLATE opens again.

## Purpose

Use this chapter to choose a way out. To keep a song for yourself, a file is enough: see [Songs and files](files.md).

## The ways out

Table: What leaves, where and as what

| What you want | Where | What you get |
| --- | --- | --- |
| Sound, with or without a picture | The full machine, **VID** page, **OUTPUT**, **RENDER KARAOKE** | A video file, `.webm` or `.mkv` |
| One part alone | The same, with the other tracks muted | A video file |
| Notation as a picture | [The score](#/score), **SVG** | An `.svg` file |
| Notation as text | [The score](#/score), **ABC** | ABC text that you copy |
| Notes to another instrument | The full machine, the MIDI page | MIDI messages as the song plays |
| The song, to open again | **SONG > Save** | A `.json` file, a picture or a link |
| The song as a script | **LIBRARY**, **SYSTEM**, **THIS SONG** | SPL text that you copy |

There is no command that saves a WAV file, a file for each track, or a MIDI file. The video has the sound at 48 kHz, and a video or audio editor can take it out. To have a MIDI file, record the MIDI messages in another program.

## Opening a song in the full machine

The video and MIDI are in the full machine, which is the page `machine.html` at the address of the Studio. It has a song of its own, so the song has to go there first.

To take a song from the Studio to the full machine:

1. Choose **SONG > Save > As a file (.json)** in the Studio.
   The browser saves the file.
2. Open the full machine.
3. Click the arrow beside the name of the song, at the top left.
   A menu opens.
4. Choose **IMPORT…**.
   The browser asks for a file.
5. Choose the file.
   The song is open in the full machine.

You can also drop the file on the page.

## Making a video with sound

The render plays the song faster or slower than it sounds, a frame at a time, and writes the picture and the sound to one file. It needs a browser that can encode video, such as a recent Chrome, Edge or Firefox.

To make a video of the open song:

1. Open the full machine with the song.
2. Click **VID**.
3. Click **OUTPUT**.
   The page shows the picture and the settings for it.
4. Click **RENDER KARAOKE**.
   The button changes to **STOP THE RENDER**, and the page shows how far it is.
5. Wait for the end.
   The browser saves the file. Its name is the name of the song.

Table: The video file

| Property | Value |
| --- | --- |
| Length | The whole song and 3 seconds more, for the last notes to end |
| Picture | Three times the size of the song's picture |
| Frames in a second | As the song has them: 25 or 30 |
| Sound | Stereo, 48 kHz |
| Kind | WebM, or MKV where the browser cannot write WebM |

The words of a singer appear over the picture when karaoke is on: see [Video](video.md). A song with no picture gives a video with a plain one.

## Taking out one part

A stem is a recording of one track or one group of tracks. To make a stem:

1. Open the song in the full machine.
2. Click **MIX**.
   The page shows a strip for each track.
3. Click the headphones at the foot of the strip that you want.
   Only that track plays.
4. Make a video, as in the procedure before.
   The sound of the file is that track alone.
5. Repeat for each track.

All of the files start at bar 1, so they fit together in another program. The send effects are in each file, for the track that you hear.

## Saving a score

To save a score as a picture:

1. Click **SCORE** in the top bar.
   The song appears on staves.
2. Choose which staves to show: see [The score](score.md).
3. Click **SVG**.
   The browser saves `stellate-score.svg`.

An SVG picture can be printed at any size, and drawing programs open it.

To copy a score as text:

1. Click **SCORE** in the top bar.
2. Click **ABC**.
   A window shows the score as ABC text.
3. Select the text and copy it.

ABC is a way to write notation in plain letters. Many programs turn it into a printed score or a MIDI file.

## Copying a song as a script

To copy the song as SPL:

1. Open [the script of the open song](#/source/songs/this-song).
2. Click **COPY**.
   The script is copied.

Paste it in a text file to keep it, or in the same window on another computer to make the song there.

## Sounds and tunings

The full machine can save some parts of a song by themselves.

Table: Parts that you can save

| Part | Where | What you get |
| --- | --- | --- |
| An FM voice | The **SOUND** page, with an FM6 operator | A `.syx` file that FM instruments read |
| A tuning | The tuning page | A `.scl` file, in the Scala format |
| The song with its recordings | The menu beside the name, **EXPORT PNG** | A picture that the full machine opens |

## In SPL

A script cannot write a file. It can say a part of the song as text for you to copy. This cell makes a short song and says the notes of its melody as a line that [`phrase.put`](ref/cmd-pattern.md#phrase-put) reads.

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

- A render uses the song as it is when you click the button. Changes that you make while it runs are not in the file.
- A solo or a mute is part of the song. Set it back after you make a stem.

## Related topics

- [Songs and files](files.md) for files, pictures and links
- [MIDI](midi.md) for sending notes to other instruments
- [Video](video.md) for the picture
- [The score](score.md) for notation
