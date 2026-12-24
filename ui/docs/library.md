# The Library

<!-- guide -->

The Library is everything that comes with STELLATE: sounds, effects, songs, genres, racks, studios, pictures, lessons, scripts and this manual. The finder lists it, and the map shows it. You can look at a thing, hear it, use it, or go to the place where it stands.

## Purpose

Use the Library to find a sound for a track, a song to learn from, a studio to play in, or a page of this manual. What you keep yourself is in it too: your songs, your sounds and your scripts.

## The finder

![The finder: 1 the words that you look for, 2 a shelf with what matches, 3 the thing in hand, 4 hears it, 5 puts it on the chosen track, 6 goes to its place on the map](img/library-window.png)

The finder opens at the left of the window. The song stays in view and can go on playing.

Table: The finder

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Find anything** | Text | Empty | Shows what has these words in its name, its kind or its description. |
| A shelf | 12 shelves | None | Shows one kind of thing. The number is how many there are. |
| **Library** and the names after it | Button | None | Go back to the shelves, or to a group. |
| Cross | Button | None | Closes the finder. |

Table: The shelves

| Shelf | What it has |
| --- | --- |
| **Sounds** | Instruments and drum kits, by family. |
| **Effects** | Effects for a track, by family. |
| **Parts** | What a sound is built from: recordings, waves, models, and transforms for notes. |
| **Songs** | Your songs, the demo songs, bands and scores: see [Taking scores apart](scores.md). |
| **Genres** | Styles that the composer can write in: see [Genres](genres.md). |
| **Racks** | Modular synthesizers: see [Racks](racks.md). |
| **Studios** | Small instruments and desks: see [Studios and rooms](studios.md). |
| **Pictures** | Scenes that move with a song: see [Video](video.md). |
| **Learn** | Lessons, and pieces to follow along with. |
| **Scripts** | Scripts in SPL that you can read and change. |
| **Commands** | What you can do by typing. |
| **Manual** | The chapters of this manual. |

## Finding a thing

To find a thing by its name or its subject:

1. Click **Library** in the bar, or press the key /.
   The finder opens, ready for you to type.
2. Type a word, such as `acid`.
   The list shows what matches, shelf by shelf.
3. Click a line that says how many there are, such as "All 23", to see the rest of a shelf.
4. Press the down arrow until you reach the thing.
   It is now in hand, with its description at the foot. A sound plays.
5. Click one of its buttons.

Table: What you can do with the thing in hand

| Control | Function |
| --- | --- |
| **Hear** | Plays the thing. The open song does not change. |
| **Use on** and the name of a track | Puts a sound or an effect on the chosen track. |
| **Open** | Opens a song, a studio, a rack, a lesson or a page. |
| **Write a song** | Writes a new song in a genre. |
| **Change it first** | Opens the Compose room with the genre, before it writes. |
| **Show** | Goes to the place on the map where the thing stands. |
| **Put it away** | Lets go of the thing. |

A click on a line goes further than the arrow keys. A click on a studio, a rack, a lesson, a script or a chapter opens it. A click on a sound plays it.

> **Warning:** A click on a song opens it, and a click on a genre writes a song in it. Both replace the open song at once. Undo brings it back.

Table: The keys of the finder

| Key | Function |
| --- | --- |
| Down, Up | Go through the list. The thing that you reach is the one in hand. |
| Return | Does the first thing that you can do with the one in hand. |
| Escape | Clears the words, then goes back to the shelves, then closes the finder. |

## Finding a thing on the map

You can do the same with no finder. Click **Map** in the bar, then an area such as **Sounds**, and go on until you see the thing. Its controls and its buttons are on it.

An area is as large as its number of things, and the number stands beside its name when you are near.

## Hearing a song before you open it

To hear a song and keep the one that is open:

1. Open the finder, and click **Songs**.
2. Click a group, such as **Demo songs**.
3. Press the down arrow until you reach a song.
4. Click **Hear**.
   The song plays, and the button becomes **Stop**. The open song does not change.
5. Click **Stop**.

## Putting an effect on a track

To put an effect from the Library on a track:

1. Click the head of the track.
2. Open the finder, and click **Effects**.
   The list shows the families, such as Echo and Space.
3. Click an effect.
4. Click **Use on**, which has the name of the track after it.
   The effect is the last one of the track. The tab **Effects** shows it.

A track has a fixed number of places for effects. When all of them are taken, remove one first. [Effects](effects-rack.md) describes them.

## Making a song from a genre

To make a song in a genre:

1. Open the finder, and click **Genres**.
2. Click a family.
3. Press the down arrow until you reach a genre.
   Its players are named at the foot.
4. Click **Hear** to hear an example.
5. Click **Write a song**.
   A new song in that genre replaces the open one.

[Genres](genres.md) describes the Compose room and how to change a genre.

## Reading and changing a script

A script on the shelf **Scripts** opens in the Script room, where you can read it, change it and run it.

![The Script room: 1 the track that it works on, 2 plays a copy, 3 changes the open song, 4 keeps it as your own, 5 the script, 6 the answers, 7 the line for commands](img/library-source.png)

Table: The Script room

| Control | Function |
| --- | --- |
| **On** | Chooses the track that the script works on. |
| **Listen** | Runs the script on a copy and plays it. The open song does not change. |
| **Run on the song** | Runs the script on the open song. |
| **Keep as yours** | Keeps the script in this browser, on the shelf **Scripts**. |
| **Do it** | Runs the one line at the foot. |

To hear a script and then use it:

1. Open the finder, and click **Scripts**.
2. Click a group.
3. Click a script in it.
   The Script room opens with the text.
4. Click **Listen**.
   The script runs on a copy of the song, and you hear it.
5. Click **Run on the song**.
   The open song changes. Undo takes it back.

[Tools for SPL](spl-tools.md) describes the rest of the room.

## Notes

- Each thing has an address, such as [the keyboard sounds](#sounds.keys) or [the studio Acid](#studio:acid/in). A link to the address goes to it.
- A studio plays a song of its own. The open song is not changed until you keep what you made.

## Related topics

- [About this manual](about-manual.md) for the manual in the window
- [Songs and files](files.md) for your own songs
- [Studios and rooms](studios.md) for what you can do in a studio
- [Genres](genres.md) for making a song from a genre
- [The SPL language](spl.md) for how to read the scripts
