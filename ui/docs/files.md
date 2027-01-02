# Songs and files

<!-- guide -->

A song is one piece of work: its tracks, notes, sounds, mix, chords and pictures. One song is open at a time. You can keep copies of it in the browser, save it as a picture of a disk, or send it as a link.

## Purpose

This chapter describes how to keep a song, how to open it again and how to bring in files from other programs. It also describes how to read a song as text.

To make a sound file, a MIDI file or a video of a song, see [Exporting](exporting.md). To open a song that comes with the program, see [The Library](library.md).

## Where the song is kept

The browser keeps the open song as you work, and it is there when you reopen STELLATE. It is a working copy and not a safe one:

- Opening another song replaces it.
- Clearing the browser's data for the site removes it, and removes your saved songs too.
- Another browser or another computer does not have it.

Table: The ways to keep a song

| Way | What you get | When to use it |
| --- | --- | --- |
| **Save** | The song in this browser, under Songs, Yours in the Library. | As you work. |
| **Save as…** | Another one there, under another name. | For versions of a song. |
| **Share > Save as disk** | A PNG picture of a floppy disk, with the whole song and its recordings in its dots. | For every song that you want to keep, and to move a song. |
| Copy a link | An address that holds the song. | To send a small song in a message. |

> **Warning:** A link does not have the recordings of the song. A disk has them.

### In another music program

When STELLATE 88 runs as a plug-in, the music program saves the whole song in its own session, with its recordings, its film and what the labs are set to. You do not have to save the song in STELLATE too. The session does not keep these:

- The steps that you can undo.
- A rack, a pattern or a value that you are only trying.
- The place where you were on the page.

A change goes to the session about half a second after your hand rests.

## The menu of the song

Click the song name at the left of the bar. On a phone, tap the menu button there.

Table: The menu of the song

| Item | Function |
| --- | --- |
| **New > New song** | Opens an empty song with four tracks. |
| **New > New piano piece…** | Opens an empty piece for two hands. |
| **New > Compose…** | Opens the Compose room: see [Genres](genres.md). |
| **New > Playground**, **New > Genre studio** | Make a song from genres, or design one. |
| **New > Start page** | Shows the choices that the page began with. |
| **Open > Songs…** | Opens the Library at the songs, with yours first. |
| **Open > File…** | Opens a file from your computer. |
| **Open > Previous versions** | Opens the song as it was before. |
| **Save** | Saves the song in this browser, in place of what you saved before. |
| **Save as…** | Saves the song under another name, and leaves what you saved before as it was. |
| **Rename…** | Changes the name of the song. |
| **Share > Bounce song** | Renders the song to an audio take. |
| **Share > Bounce options…** | Sets range, format, and destination before bouncing. |
| **Share > Export…** | Opens [the Export room](exporting.md). |
| **Share > Save as disk** | Saves the picture that holds the song. |
| **Share > Copy link** | Copies the address that holds the song. |
| **Settings > MIDI setup…** | Choose inputs, outputs, controllers and a clock. |
| **Settings > Language** | Chooses the language of the page. |
| **Settings > Note names** | Chooses how notes are called. |
| **Settings > Shortcuts** | Chooses the keys for the most used commands. |
| **Settings > Open source** | Opens [the credits and licenses](credits.md). |

![The menu of the song: 1 the name that opens it, 2 opens a file, 3 saves the song, 4 opens the Export room, 5 saves a disk, 6 copies a link](img/files-picture.png)

## Saving

To save the open song:

1. Open the song menu at the left of the bar.
2. Choose **Save**, or press Command-S. Ctrl-S also works.
   A message says that the song is saved, under Songs, Yours.

The next **Save** replaces what you saved before. If you rename the song, its saved song has the new name after the next **Save**.

To keep a version and go on with another:

1. Choose **Save as…** in the menu of the song, or press Shift-Command-S.
2. Write a name.
3. Click **Save**.
   The open song has the new name, and **Save** goes there from now on.

To open a saved song:

1. Choose **Open > Songs…** in the menu of the song.
   The Library opens at the songs.
2. Click **Yours**.
3. Click the song.
4. Click **Open**.
   The song replaces the open one. Undo brings the other one back.

## Saving a disk and opening it

To save a song as a disk, choose **Share > Save as disk** in the song menu. The browser saves a picture with the name of the song. The dots on its label are the song.

To open a disk:

1. Choose **Open > File…** in the menu of the song.
   The browser asks for a file.
2. Choose the picture.
   The song replaces the open one.

The dots have spare information, so a picture that a message service has changed a little can still open. A picture that has been made much smaller cannot.

## Dropping a file on the window

You can also drag a file from the desktop onto the window instead of choosing **Open > File…**.

Table: The files that STELLATE opens

| File | What happens |
| --- | --- |
| A disk, `.png` | Opens the song in it. |
| A song as text, `.json`, `.s88` or `.spl` | Opens the song. |
| MIDI, `.mid`, `.midi` | Opens the notes as a new song. |
| MusicXML, `.musicxml`, `.mxl`, `.xml` | Opens the score as a new song. |
| Sound, such as `.wav`, `.aif`, `.flac`, `.mp3`, `.m4a`, `.ogg` | Goes into the open song. |
| A tuning, `.scl` or `.kbm` | Opens [the Tuning room](tunings.md) with it. |

To put a sound file in the song:

1. Drag the file from the desktop over the song, and do not let go.
   A mark follows the pointer and says where the sound goes, such as "Bar 46, a new row".
2. Move to the bar where the sound is to start.
3. Let go.
   A track of recordings appears with the sound, and the instrument tab shows it.

Table: Where a sound file can go

| You let go over | What the sound becomes |
| --- | --- |
| The bars of the song | A recording on a new track, at that bar. |
| A track of recordings | A recording on that track. |
| A pad of a drum track, on the instrument tab | The sample of that pad. |
| The sound of a track | A sound that the notes of the track play. |

Several files that you drop together follow one another. One Undo takes them all out. [Recording](recording.md) describes what you can do with a recording.

## Opening MIDI and MusicXML

Most programs for music can save MIDI, and most programs for notation can save MusicXML. STELLATE opens both.

To open such a file:

1. Choose **Open > File…** in the menu of the song, or drop the file on the window.
   The notes become a new song, and a card opens.
2. Read the card.
   It lists each part with the sound that plays it. Under **Not quite the same** it says what could not be taken over.
3. Click **Done** to keep the new song.
   To have the parts in the song that was open before, click the button that starts with **Add to**.

![The card after a MIDI file: 1 what came in, 2 each part with its sound, 3 adds the parts to the song that was open, 4 keeps the new song](img/files-notes-card.png)

Undo brings back the song that was open. A song has 32 tracks at most, so a song that is full takes no parts.

## Sending a song as a link

To send a song as a link:

1. Choose **Share > Copy link** in the song menu.
   A message says that the link is copied.
2. Paste the link in a message.

A person who opens the link sees the song in STELLATE. The song is in the address itself, and no server keeps it. Some message services cut a long address, and a very long song gives no link at all. Send a disk in that case.

## Going back

**Undo** and **Redo** are the two arrows in the bar. The keys are Command-Z and Command-Shift-Z, or Control in place of Command. Undo also takes back the opening of a song. The list of steps is empty when the page is loaded again.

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
preset.load for="patch" name="Tine piano, FM" track=2
phrase.put track=2 bar=1 bars=2 text="[a3,c4,e4]@8 [g3,b3,d4]@8 | [f3,a3,c4]@16"
for k in keys(song)
  say f"{k}: {type(song[k])}" + (type(song[k]) == "list" ? f" of {len(song[k])}" : "")
end
```

This cell reads single values. The last line counts the tracks. A whole song can be too long for one string.

```spl
say song.tracks[2].name
say song.tracks[2].patterns[0].notes[0]
say song.sections
say len(song.tracks)
```

A track, a pattern and a sound are maps too, so a script can copy them. This cell gives the sound of track 2 to track 5 and writes a line for it. Listen for the same piano an octave higher.

```spl
let s = copy(song)
s.tracks[5].name = "KEYS, HIGHER"
s.tracks[5].patch = copy(song.tracks[2].patch)
s.tracks[5].patch.name = "TINE EP 2"
s.tracks[5].mode = 0
s.tracks[5].level = 60
track.select track=5
song.put value=s
phrase.put track=5 bar=1 bars=2 text="~@2 e5@2 d5@2 c5@2 ~@4 b4@4 | a4@6 c5@2 e5@8"
say song.tracks[5].patch.name
```

[`song.put`](ref/cmd-song.md#song-put) replaces the whole song with a map. [The song format](song-format.md) names every field.

## Notes

- A cell of this manual makes a song of its own. **Use as the song** on a cell puts it in place of the open one, and then you can keep it.
- There is no project with several songs in it.
- The browser also keeps what you typed in a cell of the manual, your sounds and [your scripts](library.md#reading-and-changing-a-script).

## Related topics

- [Exporting](exporting.md) for sound files, video and notes for other programs
- [The Library](library.md) for songs that come with the program
- [The song format](song-format.md) for what a file holds
- [Recording](recording.md) for work on a recording
