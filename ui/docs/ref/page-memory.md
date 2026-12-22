# The MEMORY page

<!-- reference -->

MEMORY shows how full the machine is: its ROM, its RAM and the card's disk, and how hard it is working as it plays.

The machine has a fixed amount of memory, as a real one did. The ROM holds the factory samples and wavetables. The RAM holds what the song brings of its own: samples you made or imported, tables you drew, the AUDIO tracks' takes. When the RAM is full, what does not fit is not loaded and plays nothing.

The EXPANDED card is a memory card for the machine: twice the slots for notes (512 for 256), 8 MB of RAM for 2, and a 40 MB disk for long samples and AUDIO takes. A song asks for the card, so a song made with it plays with it anywhere.

There is no tab for this page. Click the memory gauge on the top bar to open it. Three views share the page: MEMORY, what is where; CPU, how hard the machine works, live; and SYSTEM, a review of the machine as it runs.

## See what takes up the memory

To do this:

1. Click the memory gauge on the top bar.
2. Read the RAM bar, then THE SONG HOLDS for the largest items first.

## Make room for long samples

To do this:

1. Click CARD OUT, or the empty EXPANDED slot, to put the card in.
2. Long samples and AUDIO takes now go on the disk, and the RAM keeps its room.
3. To share the song with a machine without the card, read WHAT DOES NOT FIT first.

## Find what makes the sound click

To do this:

1. Choose CPU while the song plays.
2. Watch the LATE BLOCKS count and the graph of the last minute.
3. Choose SYSTEM and read WHAT IT COMES TO for the heaviest part and track.
4. To lighten it: fewer unison voices, no ACID filter, fewer inserts.

## The parts of the page

### View and card

Place: the top right.

MEMORY, CPU and SYSTEM change the view. CARD IN or CARD OUT shows whether the EXPANDED card is in; click it to put it in or take it out. EXPANDED in the SONGS menu on the top bar does the same.

Commands: [`memory.view`](cmd-song.md#memory-view), [`machine.expanded`](cmd-view.md#machine-expanded).

### Rom, ram and disk

Place: the top of the MEMORY view.

A bar for each store, coloured by what fills it, with how much is used of how much. A bar turns amber past 95 percent. Without the card the DISK bar says there is none. Under the bars, the key: a colour for each kind (LIBRARY, ROM TABLES, SAMPLES, LONG SAMPLES, DRAWN TABLES, AUDIO, CUBES) and how much of it there is.

### The slots

Place: the middle of the MEMORY view.

The EXPANDED card's slot, empty or with the card in (click it to change), then the ROM cards (PIANO, WINDS and the rest), each with its own memory. A ROM card says PLAYING when the song plays from it.

### The song holds

Place: the bottom left of the MEMORY view.

What the song holds of its own, the largest first: each item's name, its kind, its size and where it lives.

### What does not fit

Place: the bottom right of the MEMORY view.

Without the card: anything not loaded for lack of room, which stays silent. With the card in: what would not fit on the machine without it, and how full its RAM would be.

### The cpu view

Place: the whole page, with CPU chosen.

How much of each moment of sound the machine takes to make, as a percent, and its longest block; past 100 percent a block comes late, likely a click. Below: the last minute as a graph, the time by part (the voices, the desk, the sends, the master), the screen's own work, and each track's slots, voices and effects.

### The system view

Place: the whole page, with SYSTEM chosen.

THE MACHINE AS IT RUNS: the sample rate, the latency, the load, late blocks, the slots in use, the memory, the screen. Under it, WHAT IT COMES TO: whether there is room to spare, the heaviest part and track, and what to change when it is tight.

### The gm card

Place: MEMORY's GM slot (LO-RES: THE GM CARD: IN/OUT).

A card of 128 instruments and a drum kit, kept off the machine until it is put in. Put it in here, or from the PRESET menu's ROM CARDS. It holds its own memory, so it takes nothing from RAM.

Commands: [`machine.gm`](cmd-view.md#machine-gm).

### The archive card

Place: MEMORY's ARCHIVE slot (LO-RES: THE ARCHIVE CARD: IN/OUT).

A card of old voices and dance hits from public archives: counts, announcers, phrases, breaks, drum hits and shouts. Put it in here, or from the end of a SAMPLE operator's menu. Its samples come under SPOKEN and DANCE, and it takes nothing from RAM.

Commands: [`machine.archive`](cmd-view.md#machine-archive).
