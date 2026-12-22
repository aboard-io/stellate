# The Library
<!-- guide -->

The Library is the window that holds everything that comes with STELLATE: songs, genres, studios, lessons, effects, pictures, scripts and this manual. You can look at an item, hear it, open it, or read the script that makes it.

## Purpose

Use the Library to find something to play, to learn from or to put in your own song. It also has the place where you edit scripts.

Your own songs are not in the Library. To open one that you saved, see [Songs and files](files.md). To load a sound on a track, use the list of sounds on the track itself: see [Sound](sound.md).

## The Library window

The **LIBRARY** button in the top bar opens the Library at the part that you used last. The row of buttons under the top bar chooses the part.

Table: The parts of the Library

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TIMELINE** | Button | None | Closes the Library and shows the tracks. |
| **MODULES** | Button | None | Opens the list of everything that you can run. |
| **RACK** | Button | None | Opens the modular rack: see [Racks](racks.md). |
| **SYSTEM** | Button | None | Opens the scripts and a console. |
| **COMPONENTS** | Button | None | Opens examples of the parts that a panel can have. |

![The modules: 1 the parts of the Library, 2 the categories, 3 the list and its search field, 4 the inspector, 5 what you can do with the item, 6 a preview](img/library-modules.png)

**MODULES** has three panes. The first has the categories, the second has the items of a category, and the third describes the selected item.

Table: The categories

| Category | What it has |
| --- | --- |
| **ALL** | Every item of the other categories. |
| **MANUAL** | This manual, with its own tree and search: see [About this manual](about-manual.md). |
| **STUDIOS & LABS** | Studios and rooms: see [Studios and rooms](studios.md). |
| **SONGS & PIECES** | Songs, and pieces written as SPL scripts. |
| **GENRES** | Genres that the composer can write in: see [Genres](genres.md). |
| **LEARN & TUTS** | Courses and lessons. |
| **RACKS & FX** | Modular racks, and effects that you can put on a track. |
| **SAMPLES & AGING** | Sample discs, and chains that make a sound old. |
| **VIDEO SCENES** | Pictures that move with a song: see [Video](video.md). |

The buttons of the inspector depend on the item.

Table: The inspector

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **LOAD SONG** | Button | None | Replaces the open song with this one. |
| **RUN AS MUSIC** | Button | None | Runs the script of a piece, and replaces the open song with the result. |
| **MAKE A SONG** | Button | None | Replaces the open song with a new one in this genre, and opens the composer. |
| **START MY OWN FROM IT** | Button | None | Makes a copy of a genre for you to change. |
| **INSTALL ON TRACK** | Button | None | Puts an effect in the first free insert of the selected track. |
| **WATCH** | Button | None | Plays a video scene. |
| **OPEN / RUN** | Button | None | Opens a studio, a lesson, a course or a rack. |
| **EDIT SPL** | Button | None | Opens the script of the item in **SYSTEM**. |
| **AUDITION SONG** | Button | None | Plays the song without opening it. The button changes to **STOP**. |

> **Warning:** **LOAD SONG**, **RUN AS MUSIC** and **MAKE A SONG** replace the open song at once. Undo in the top bar brings it back.

## Finding and opening an item

To find an item by its name or its subject:

1. Click **LIBRARY** in the top bar.
   The Library opens.
2. Click **MODULES**.
3. Click **ALL** in the first pane.
4. Type a word in the field at the top of the second pane.
   The list shows only the items that have the word in their name, category or description.
5. Click an item.
   The third pane describes it.
6. Click the first button in the third pane.
   The item opens, and the button says how.

In the field, the Up and Down keys move through the list, and Return opens the selected item. Double-click an item to open it without the third pane. A click on another category clears the field.

## Hearing a song before you open it

To hear a song and keep the one that is open:

1. Click **SONGS & PIECES**.
2. Click a song.
   The third pane shows its tempo, its key and its tracks.
3. Click **AUDITION SONG**.
   The song plays. The open song does not change.
4. Click **STOP**.

## Putting an effect on a track

To put an effect from the Library on a track:

1. Click the track on the timeline to select it.
2. Click **LIBRARY**, and open **MODULES** if it is not open.
3. Click **RACKS & FX**.
4. Click an effect. Its badge shows its cost, as a number of cycles.
5. Click **INSTALL ON TRACK**.
   The effect is in the first free insert of the track.

A track has a fixed number of inserts. When all of them are taken, remove one first. [Effects](effects-rack.md) describes the inserts.

## Reading and changing a script

**SYSTEM** shows the scripts that make the songs, genres, studios, effects and screens.

![The scripts: 1 the kinds of script, 2 the scripts of a kind, 3 the parts of a script, 4 the buttons, 5 a filter for the lists, 6 the script, 7 the inspector, 8 the console](img/library-system.png)

Table: The buttons of SYSTEM

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **RUN / OPEN** | Button | None | Opens what the script makes. A song or a piece replaces the open one. |
| **EVAL** | Button | None | Runs the selected lines, or the line of the cursor. Command-Return does the same. |
| **DEF ONLY** | Button | Off | Shows only the part that is selected in the outline. |
| **FULL FILE** | Button | On | Shows the whole script. |
| **APPLY LIVE** | Button | None | Checks the script and uses it at once. Command-S does the same. |
| **REVERT** | Button | None | Brings back the script that came with the program. |
| **CALLERS** | Button | None | Lists the places that use the selected function. |
| **DEFS** | Button | None | Lists where a name is defined. |
| **COPY** | Button | None | Copies the script. |
| **CONSOLE** | Button | On | Shows or hides the console. |
| **HELP** | Button | On | Shows or hides the inspector. |

To change a song through its script:

1. Click **SYSTEM**.
2. Click **Songs** in the first list.
3. Click **THIS SONG** to see the open song, or another name to see that one.
   The script appears under the lists.
4. Change the script. For example, change the number after `bpm`.
5. Click **APPLY LIVE**.
   The song changes to what the script says.

The browser keeps your copy of a song that came with the program. **REVERT** removes the copy. A change to a library lasts until the page is loaded again. For most other scripts, **APPLY LIVE** checks the change and does not keep it.

## Notes

- Each item has an address, such as [the song RIVER](#/modules/songs/song:river) or [its script](#/source/songs/river). A link to the address opens the item.
- A studio opens inside the Library with a song of its own. The open song is not changed until you click **KEEP AS MY SONG**.
- The buttons under the console type a command for you.

## Related topics

- [About this manual](about-manual.md) for the manual inside the Library
- [Songs and files](files.md) for your own songs
- [Studios and rooms](studios.md) for what you can do in a room
- [Genres](genres.md) for making a song from a genre
- [The SPL language](spl.md) for how to read the scripts
