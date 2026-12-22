# The MEMORY page

<!-- reference -->

MEMORY shows how much of its memory a song uses, and how much of the computer's time the sound takes. It also puts cards in and out of the machine, which add memory or instruments.

The gauge beside the console button in the top bar opens the page. It has three views: MEMORY for the stores and the cards, CPU for the work of the moment, and SYSTEM for a summary in words.

Memory has limits that STELLATE keeps to on every computer, so that a song plays the same everywhere. The ROM, 16 MB, holds the samples and wavetables that come with the program. The RAM holds what the song brings: your samples, the tables you draw and the takes of AUDIO tracks.

The EXPANDED card gives a song 8 MB of RAM instead of 2, a disk of 40 MB, and 512 slots for notes instead of 256. A slot is one operator of one voice. The card belongs to the song, and stays in when the song is opened elsewhere.

When the RAM is full, what does not fit is not loaded and stays silent. The page lists it.

## Finding what fills the memory

To see which samples take the most room:

1. Click the memory gauge in the top bar.
   MEMORY opens.
2. Read the RAM bar.
3. Read THE SONG HOLDS from the top.
   The largest item comes first.

## Making room for long samples

To give a song more memory:

1. Open MEMORY.
2. Click the EXPANDED card, when it says EMPTY SLOT.
   The RAM bar shows 8 MB, and a DISK bar appears.
3. Load the samples.
   Long samples and takes go to the disk.

## Checking that a song works without the card

To prepare a song for a smaller memory:

1. Open MEMORY with the EXPANDED card in.
2. Read the list that says WITHOUT THE CARD.
3. Shorten or remove the samples in the list.
4. Click the EXPANDED card.
   It goes out, and NOT LOADED names anything that still has no room.

## Adding the General MIDI sounds

To use the 128 sounds of the GM card:

1. Open MEMORY.
2. Click the GM card.
   It says GOING IN while it loads.
3. Open the presets of a track.
   The sounds are in the list.

## Finding the cause of a click

To see which track asks too much of the computer:

1. Start playback.
2. Open MEMORY.
3. Click CPU.
4. Read LATE BLOCKS.
   A count that rises means that the sound was late.
5. Click SYSTEM.
   WHAT IT COMES TO names the heaviest part and track.
6. Remove inserts from that track, or lower its number of voices.

## The parts of the page

### Memory, cpu and system

Place: The top of the page.

Three buttons that change the view. MEMORY shows the stores and the cards, CPU the load of the last second, and SYSTEM a report.

Commands: [`memory.view`](cmd-song.md#memory-view).

### Rom, ram and disk

Place: The top of the MEMORY view.

One bar for each store, with the amount used and the size. The writing turns amber when the store is over 95% full. The DISK bar shows only with the EXPANDED card in. The colours under the bars name what fills them, such as LIBRARY, SAMPLES, LONG SAMPLES, DRAWN TABLES, AUDIO and CUBES.

### Expanded

Place: The first card of the MEMORY view.

Click the card to put it in or to take it out. EXPANDED in the menu of the song does the same, and Undo returns. With the card out, a song has 2 MB of RAM, no disk and 256 slots.

Commands: [`machine.expanded`](cmd-view.md#machine-expanded).

### Gm

Place: The second card of the MEMORY view.

Puts in 128 instruments in the order of General MIDI, and a drum kit. The sounds appear in the lists of presets. The card has a memory of its own and takes nothing from the RAM. It loads when you put it in, and the slot says GOING IN for that time.

Commands: [`machine.gm`](cmd-view.md#machine-gm).

### Archive

Place: The third card of the MEMORY view.

Puts in old recordings from public archives: voices that count and announce, phrases, breaks, drum hits and shouts. The samples appear under SPOKEN and DANCE in the list of a SAMPLE operator. The card has a memory of its own.

Commands: [`machine.archive`](cmd-view.md#machine-archive).

### The rom cards

Place: After the ARCHIVE card.

BRASS, GUITARS, PIANO, STRINGS, VOICES and WINDS are always in. Each shows its size and how many wavetables and samples it holds. A card says PLAYING while the song uses it.

### The song holds

Place: Under the cards, when the song has samples, tables or takes.

A list of what the song brings, the largest first. Each row has the name, the kind, the size and the store where it lies.

### What does not fit

Place: Beside THE SONG HOLDS.

With the EXPANDED card out, NOT LOADED lists what has no room and stays silent. With the card in, the list names what would not fit without it, and the RAM the song would then use.

### Cpu

Place: The page, with CPU chosen.

The large figure is the part of real time that the sound takes, as an average of the last second. LONGEST BLOCK is the worst moment, and over 100% it can cause a click. LATE BLOCKS counts those. Under them are the last minute as a graph, the load of each part, the work of the screen, and the slots and load of each track.

### System

Place: The page, with SYSTEM chosen.

A report of the sample rate, the latency, the load, the late blocks, the slots in use, the memory and the screen. WHAT IT COMES TO says whether there is room to spare. It names the part and the track that work hardest, and what to change when there is little room.

## Related topics

- [Memory and the budget](../memory.md)
- [Troubleshooting](../troubleshooting.md)
- [Limits](../limits.md)
