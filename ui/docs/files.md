# Songs and files
<!-- guide -->

A song is one piece of work: its tracks, notes, sounds, mix, chords and pictures. The Studio has one song open at a time, and you can save it as a file, as a picture or as a link.

## Purpose

This chapter describes how to keep a song, how to open it again and how to go back to an earlier state. It also describes how to read a song as text.

To make a video or an audio recording of a song, see [Exporting](exporting.md). To open a song that comes with the program, see [The Library](library.md).

## Where the song is kept

The browser keeps the open song as you work. Each change is stored less than a second after you make it, and the song is there when you open the Studio again. The browser keeps this one song and no list of songs.

It is a working copy and not a safe one:

- Opening another song replaces it.
- Clearing the browser's data for the site removes it.
- Another browser or another computer does not have it.

Save the song as a file when you want to keep it. To keep several versions, save several files and give each a name.

Table: The ways to save a song

| Way | What you get | When to use it |
| --- | --- | --- |
| **As a file (.json)** | A text file with the whole song. | For every song that you want to keep. |
| **As a picture** | A PNG picture of a floppy disk with the song in its dots. | To send a song as an image. |
| **As a link (copied)** | An address that holds the song. | To send a small song in a message. |

> **Warning:** A recording that you brought into the Studio is not in the file, the picture or the link. The song has only its number. Keep the recording itself, and see [Samples](samples.md).

## The song menu

The **SONG** menu in the top bar has these commands for files.

Table: The commands for files

| Command | Function |
| --- | --- |
| **Open > A song or score from the library** | Opens the songs of [the Library](library.md). |
| **Open > A file (.json)** | Opens a song file from your computer. |
| **Open > A saved picture** | Opens a song from a picture. |
| **Open > The demo song** | Opens RIVER. |
| **Save > As a file (.json)** | Saves the song in your downloads. |
| **Save > As a picture** | Opens the picture window. |
| **Save > As a link (copied)** | Copies an address that holds the song. |

![The picture window: 1 the picture of the song, 2 saves it, 3 opens another one](img/files-picture.png)

## Saving a song as a file

To save the open song:

1. Click **SONG** in the top bar.
   The menu opens.
2. Choose **Save > As a file (.json)**.
   The browser saves a file. Its name is the name of the song and ends in `.s88.json`.

## Opening a song from a file

To open a song that you saved:

1. Save the open song if you want to keep it.
2. Choose **SONG > Open > A file (.json)**.
   The browser asks for a file.
3. Choose the file.
   The song replaces the open one.

Undo in the top bar brings back the song that was open before.

## Saving and opening a picture

To save a song as a picture:

1. Choose **SONG > Save > As a picture**.
   A window shows a floppy disk. The dots on its label are the song.
2. Click **DOWNLOAD PNG**.
   The browser saves the picture.

To open a song from a picture:

1. Choose **SONG > Open > A saved picture**.
2. Click **LOAD FLOPPY**.
   The browser asks for a picture.
3. Choose the picture.
   The song replaces the open one.

You can also drop the picture on the Studio. The dots have spare information, so a picture that a message service has changed a little can still open. A picture that has been made much smaller cannot.

## Sending a song as a link

To send a song as a link:

1. Choose **SONG > Save > As a link (copied)**.
   A message says that the link is copied.
2. Paste the link in a message.

A person who opens the link sees the song in the Studio. The song is in the address itself, and no server keeps it. A long song makes an address of several thousand characters, which some message services cut. Send a file in that case.

## Going back

Undo and Redo are the two arrows in the top bar. The keys are Command-Z and Command-Shift-Z, or Control in place of Command on Windows and Linux. Undo also takes back the opening of a song. The list of steps is empty when the page is loaded again.

## Renaming a song

The name of a song is in its script. To change it:

1. Open [the script of the open song](#/source/songs/this-song).
   The script starts with the name, the tempo and the key.
2. Change the text after `name:`. Keep the quotation marks.
3. Click **RUN / OPEN**.
   The song has the new name. The next file that you save has it too.

## Files in the full machine

The full machine is the page `machine.html` at the address of the Studio. Its songs are separate from the song of the Studio, and it keeps them in another way.

Table: Differences between the Studio and the full machine

| | The Studio | The full machine |
| --- | --- | --- |
| Keeps the open song by itself | Yes | No |
| Keeps a list of songs in the browser | No | Yes, on the **FILES** page |
| Saves | `.json`, picture, link | Picture |
| Opens | `.json`, Studio picture, link | `.json`, its own picture |
| Recordings travel with the song | No | Yes, in the picture |

The two kinds of picture are not the same, and neither program opens the picture of the other. To take a song from the Studio to the full machine, use a `.json` file. [The FILES page](ref/page-files.md) describes the commands of the full machine.

To save a song in the full machine:

1. Click the name field at the top left, and type a name.
2. Click the disk button beside the name.
   The song is in the list on the **FILES** page.

> **Warning:** Save before you close or reload the full machine. A song that you have not saved is lost.

## In SPL

A script can read any part of the open song. The song is a map, and `keys` gives the names of its fields. This cell makes a song of two tracks and says what it holds.

```spl
use "songs"
song.init
song.name value="LOOK INSIDE"
song.bpm value=104
drums(0, "DRUMS", "Club kit", 74, [0, 0, 8])
beat("BEAT", {K: "x...x...x...x...", H: "..x...x...x...x."}, 104, 70, 118, 0)
setup(2, 0, "KEYS", 70, [0, 0, 20])
preset.load for="patch" name="Tine piano, FM" t=2
phrase.put t=2 bar=1 bars=2 text="[a3,c4,e4]@8 [g3,b3,d4]@8 | [f3,a3,c4]@16"
for k in keys(song)
  say k + ": " + type(song[k]) + (type(song[k]) == "list" ? " of " + str(len(song[k])) : "")
end
```

This cell reads single values. The last line says about how many characters the file has.

```spl
say song.tracks[2].name
say song.tracks[2].patterns[0].notes[0]
say song.sections
say len(str(song))
```

A track, a pattern and a sound are maps too, so a script can copy them. This cell gives the sound of track 2 to track 5 and writes a line for it. Listen for the same piano an octave higher.

```spl
let s = copy(song)
s.tracks[5].name = "KEYS, HIGHER"
s.tracks[5].patch = copy(song.tracks[2].patch)
s.tracks[5].patch.name = "TINE EP 2"
s.tracks[5].mode = 0
s.tracks[5].level = 60
track.select t=5
song.put value=s
phrase.put t=5 bar=1 bars=2 text="~@2 e5@2 d5@2 c5@2 ~@4 b4@4 | a4@6 c5@2 e5@8"
say song.tracks[5].patch.name
```

[`song.put`](ref/cmd-song.md#song-put) replaces the whole song with a map. [The song format](song-format.md) names every field.

## Notes

- A cell of this manual makes its own song. **OPEN IN THE TIMELINE** on a cell puts it in the Studio, where you can save it.
- There is no project with several songs in it. Use a folder on your computer.
- The browser also keeps what you typed in a cell of the manual, and your copies of the scripts in [the Library](library.md#reading-and-changing-a-script).

## Related topics

- [Exporting](exporting.md) for video, scores and other ways out
- [The Library](library.md) for songs that come with the program
- [The song format](song-format.md) for what a file holds
- [Samples](samples.md) for recordings
