# The Library
<!-- guide -->

The Library is the window that holds everything that comes with STELLATE: songs, genres, studios, racks, effects, pictures, lessons and this manual. You can look at an item, hear it, open it, or read the script that makes it.

## Purpose

Use the Library to find something to play, to learn from or to put in your own song. The page beside it, **SOURCE**, shows the scripts of all these items and lets you change them.

Your own songs are not in the Library. To open one that you saved, see [Songs and files](files.md). To load a sound on a track, use the list of sounds on the track itself: see [Sound](sound.md).

## The Library window

The **LIBRARY** button in the top bar opens the Library at the place that you used last. Three buttons under the top bar choose the page.

Table: The pages

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TIMELINE** | Button | None | Closes the Library and shows the tracks. |
| **LIBRARY** | Button | On | Shows the items of the program, with a picture of each. |
| **SOURCE** | Button | None | Shows the scripts, an editor and a console. |

![The Library: 1 the three pages, 2 the kinds, 3 the search field, 4 the list, 5 the picture of the item, 6 what you can do with it, 7 the facts about it](img/library-window.png)

The window has three parts. The first holds the kinds of item, the second the list of one kind, and the third the item that you chose. The number beside a kind is the number of items in it. On a narrow window you see one part at a time, and the buttons **KINDS** and **LIST** go back.

Table: The kinds

| Kind | What it has |
| --- | --- |
| **Everything** | Every item of the other kinds. |
| **Songs** | Demo songs, bands and scores: see [Taking scores apart](scores.md). |
| **Studios** | Small instruments, lessons and desks: see [Studios and rooms](studios.md). |
| **Racks** | Modular synthesizers: see [Racks](racks.md). |
| **Effects** | Effects that you can put on a track, by family, and the chains that make a sound old. |
| **Pictures** | Scenes that move with a song: see [Video](video.md). |
| **Learn** | Lessons, pieces to follow along with, this manual and the list of icons. |
| **Genres** | Genres that the composer can write in, by family: see [Genres](genres.md). |

A click on a kind opens it and shows its groups under it, such as **Demo songs**, **Bands** and **Scores**.

The first button of the third part opens the item. Its name says how.

Table: What you can do with an item

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **OPEN SONG** | Button | None | Replaces the open song with this song or score. |
| **MAKE A SONG** | Button | None | Replaces the open song with a new one in this genre, and opens the composer. |
| **ADD TO TRACK** | Button | None | Puts an effect in the first free insert of the selected track. |
| **WATCH** | Button | None | Opens a picture and plays it. |
| **READ** | Button | None | Opens a page of the manual. |
| **OPEN** | Button | None | Opens a studio, a lesson or a rack. |
| **HEAR**, **STOP** | Button | Stopped | Plays a song or a genre and leaves the open song alone. |
| **MAKE MY OWN** | Button | None | Makes a copy of a genre and opens it in the genre editor. |
| **EDIT SPL** | Button | None | Opens the script of the item in **SOURCE**. |

> **Warning:** **OPEN SONG** and **MAKE A SONG** replace the open song at once. Undo in the top bar brings it back.

## Finding and opening an item

To find an item by its name or its subject:

1. Click **LIBRARY** in the top bar.
   The Library opens.
2. Click **Everything**.
3. Type a word in the field **Search the library**.
   The list shows only the items that have the word in their name or description. The numbers beside the kinds count the matches.
4. Click a kind to see its matches first.
   The other matches follow under **Elsewhere**.
5. Click an item.
   The third part shows its picture and describes it.
6. Click its first button.
   The item opens.

Escape or **CLEAR SEARCH** empties the field.

Table: The keys of the Library

| Key | Function |
| --- | --- |
| Up, Down, Page Up, Page Down | Move through the list, also while you type in the field. |
| Return | Opens the selected item. A double-click does the same. |
| A letter | Goes to the search field and types there. |
| Escape | Clears the search. With no search, it goes back to the timeline. |

## Hearing a song before you open it

To hear a song and keep the one that is open:

1. Click **Songs**.
2. Click a song.
   The third part shows its tempo, its length and its tracks.
3. Click **HEAR**.
   The song plays, and the button becomes **STOP**. The open song does not change.
4. Click **STOP**.

## Putting an effect on a track

To put an effect from the Library on a track:

1. Click the track on the timeline to select it.
2. Click **LIBRARY**.
3. Click **Effects**.
   The list shows the families, such as Echo and Distortion.
4. Click an effect.
   The third part shows its knobs.
5. Click **ADD TO TRACK**.
   The timeline returns and shows the effects of the track, with the new one in the first free insert.

A track has a fixed number of inserts. When all of them are taken, remove one first. [Effects](effects-rack.md) describes the inserts.

## Making a song from a genre

To make a song in a genre:

1. Click **Genres**.
   The families appear under it.
2. Click a genre in the list.
   The third part shows its tempo, where it comes from, its players and the genres near it.
3. Click **HEAR** to hear an example.
4. Click **MAKE A SONG**.
   A new song replaces the open one, and the composer opens at this genre.

[Genres](genres.md) describes the composer and the genre editor.

## Reading and changing a script

**SOURCE** shows the scripts that make the songs, genres, studios, effects and screens. **EDIT SPL** on an item opens it there.

![The scripts: 1 the search field, 2 the kinds of script and the scripts of one kind, 3 the name, 4 the buttons, 5 the script, 6 the state of the script, 7 the parts of the script](img/library-source.png)

To change the open song through its script:

1. Click **SOURCE**.
2. Click **Songs** under Music.
   The songs appear under it. The first is the open one.
3. Click **This Song**.
   The script appears in the middle.
4. Change the script. For example, change the number after `bpm`.
5. Click **APPLY**.
   The song changes to what the script says.

The browser keeps your copy of a song that came with the program. **REVERT** brings the original back. A change to the libraries of music theory lasts until the page is loaded again. For most other scripts, **APPLY** checks the change and does not keep it. [Tools](spl-tools.md#the-source-page) describes every button and key of the page.

## Notes

- Each item has an address, such as [the song RIVER](#/library/songs/song:river) or [its script](#/source/songs/river). A link to the address opens the item.
- A studio opens inside the Library with a song of its own. The open song is not changed until you click **KEEP AS MY SONG**.

## Related topics

- [About this manual](about-manual.md) for the manual inside the Library
- [Songs and files](files.md) for your own songs
- [Studios and rooms](studios.md) for what you can do in a room
- [Genres](genres.md) for making a song from a genre
- [The SPL language](spl.md) for how to read the scripts
