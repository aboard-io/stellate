# The FILES page

<!-- reference -->

FILES is the page for songs, presets and starting points. It opens a saved song or a demo, and loads sounds, kits and patterns into the song. It also puts any part of the song back to a plain state.

The page has three tabs at the top: DISK BOX, PRESETS and INIT. The icon of a disk with a folder, beside the name of the song, opens the menu with SAVE AS, RENAME, EXPORT PNG and IMPORT.

A song is shown as a floppy disk. The colours of the disk and its label come from the contents of the song. Saved songs stay in the browser on this device. EXPORT PNG writes a copy as a picture file, which IMPORT reads.

To open a song or start an empty one replaces the song you have. STELLATE asks first. Save the song before you answer, to keep it.

## Saving a song

To keep the song on this device:

1. Click the name of the song at the top left.
2. Type a name.
3. Click the disk beside the name.
   The song appears under YOUR SONGS on FILES.

## Starting a new song

To begin with an empty song:

1. Save the song you have, to keep it.
2. Click the DISK BOX tab on FILES.
3. Click EMPTY SONG.
   STELLATE asks before it replaces the song.
4. Click REPLACE.
   The new song has a tempo of 120 BPM.

## Opening a song

To open a saved song or a demo:

1. Click the DISK BOX tab on FILES.
2. Click a disk under YOUR SONGS or DEMOS.
   STELLATE asks before it replaces the song.
3. Click OPEN.
   The song opens.

## Loading a sound into a track

To change the instrument of a track:

1. Select the track in the list on the left.
2. Click the PRESETS tab.
3. Click SOUNDS.
4. Click a category.
5. Click a preset.
   The panel on the right says where it goes.
6. Click LOAD.
   The track plays with the new sound.

## Loading a pattern from the library

To put ready-made notes into a pattern:

1. Select the track and open the pattern to fill.
2. Click the PRESETS tab on FILES.
3. Click LIBRARY.
4. Choose a feel in the list over the presets.
   The list shows only those.
5. Click a drum pattern for a drum track, or a theme for another track.
6. Click HEAR IT.
   The preset plays once on the track.
7. Click LOAD.
   The notes replace those of the pattern.

## Clearing a part of the song

To put a part back to a plain state:

1. Select the track that has the part.
2. Click the INIT tab on FILES.
3. Click the button of the part, such as INIT PATTERN.
   STELLATE asks first.
4. Click INIT.
   The part is empty, and Undo brings it back.

## Deleting a saved song

To remove a song from this device:

1. Click the DISK BOX tab on FILES.
2. Point at the disk under YOUR SONGS.
   A trash button appears on it.
3. Click the trash button.
4. Click DELETE.
   The song is removed, and Undo does not bring it back.

## The parts of the page

### The tabs

Place: The top of the page.

DISK BOX shows the songs. PRESETS shows the ready-made sounds, kits, effects and patterns. INIT shows the parts of the song that you can clear.

Commands: [`files.tab`](cmd-song.md#files-tab).

### Disk box

Place: The page, on the DISK BOX tab.

YOUR SONGS comes first and starts with EMPTY SONG, a new song at 120 BPM. DEMOS follows. Click a disk to open its song. A saved disk shows a trash button while you point at it, which deletes the song. The wheel and the scroll bar show more disks.

Commands: [`song.init`](cmd-song.md#song-init), [`song.put`](cmd-song.md#song-put), [`disk.open`](cmd-song.md#disk-open), [`disk.delete`](cmd-song.md#disk-delete).

### Presets: the lists

Place: The page, on the PRESETS tab.

The row of buttons chooses SOUNDS, KITS, EFFECTS, INSERTS, MANGLES, GROOVES, LIBRARY or VOICES. The list on the left holds the categories, and ALL shows every one. The list in the middle holds the presets. The field over it finds a part of a name, or a genre. USER marks a preset you saved.

Commands: [`presets.kind`](cmd-sound.md#presets-kind), [`presets.cat`](cmd-sound.md#presets-cat), [`presets.search`](cmd-sound.md#presets-search), [`presets.pick`](cmd-sound.md#presets-pick).

### Presets: the chosen one

Place: The right side, on the PRESETS tab.

The panel names the preset and says where it goes, such as the sound of the selected track, or the selected pad of a drum track. LOAD puts it there. An effect has SLOT A, SLOT B and SLOT C instead. DELETE removes a preset you saved. A double click in the list also loads.

Commands: [`preset.delete`](cmd-sound.md#preset-delete).

### Library

Place: The PRESETS tab, with LIBRARY chosen.

Drum patterns, and themes for BASS, KEYS and LEAD, from each genre. A list over the presets narrows them by feel or tempo. LOAD replaces the notes of the pattern that is open. A theme takes the key and scale of the song, and the tempo stays. HEAR IT plays the preset once before you load it, and also plays a groove.

Commands: [`presets.feel`](cmd-sound.md#presets-feel), [`preset.hear`](cmd-sound.md#preset-hear).

### Init

Place: The page, on the INIT tab.

Fourteen buttons, each for one part: SONG, TRACK, PATTERN, ALL PATTERNS, SOUND, KIT, OPERATOR, EFFECTS, INSERT, MANGLES, ARRANGEMENT, SCENES, MIX and TABLES. Point at a button to read what it clears. The parts of a track are those of the selected track. STELLATE asks before it clears.

Commands: [`init.part`](cmd-song.md#init-part).

## Related topics

- [Songs and files](../files.md)
- [The Library](../library.md)
- [Exporting](../exporting.md)
- [The song format](../song-format.md)
