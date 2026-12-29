# Using STELLATE 88 without seeing it

To edit by keyboard, start with F6 to move between regions. For a text-only workflow, enter commands in the REPL or run an SPL file in a terminal. The alpha has keyboard support, but end-to-end screen reader use still needs testing.

## What works now

- **Navigate the song.** Press F6 to move between regions. In the note editor, move with the arrow keys and press Enter to insert a note. Shift with an arrow resizes a clip. See [keyboard shortcuts](../ui/docs/ref/ref-keys.md).
- **Adjust a value.** Focus a knob or slider to find its name, value and unit. Use arrows for small changes, Page Up or Page Down for larger ones and Home or End for the limits.
- **Type a command.** Try `track bass ; vol 40` or `in s 2` in the REPL. Use Tab for completion and read the response below the line.
- **Run a script.** In a terminal, `node tools/spl.js SONG.spl SONG.json` writes a song and prints the script's messages. Start with [the language guide](../ui/spl/README.md).
- **Use lessons and loop studios.** Lessons, Acid, Pulse, Loss and tutorials share the main controls. In loop studios the keyboard can place notes, move steps and draw curves.
- **Read and navigate.** Documents expose headings, text, boxes and buttons. Pages honor the system's reduced-motion preference.

## What does not

- A name on a waveform or effect picture does not explain the shape it shows.
- Keyboard checks in `tests/browser/keyboard-song.mjs` cannot establish whether a musician can finish a song with VoiceOver, NVDA or JAWS.
- Long songs have many Tab stops because each clip takes focus. Use F6 to move to another region.

## The plan

**Proposed keyboard layout.** The table below describes a dedicated browser interface built from [the song's commands](../ui/os/README.md). These shortcuts are design proposals. Use the [current reference](../ui/docs/ref/ref-keys.md) for available shortcuts.

| Key | Does |
| --- | --- |
| Arrows | The next step, track or control at this level |
| Enter, Escape | Into a track, pattern or step, and out |
| W | Says where you are: "track 7, SINGER, pattern A, step 5, C3" |
| Space | Plays and stops, anywhere |
| / | Finds any command by its name |

Design targets include auditioning notes on focus, speaking values and units, using cues in addition to color and reaching 7:1 text contrast.

Test the frame, navigation and note entry with blind musicians before extending the layout to the arrangement, mixer and sound editors. Include a keyboard path to every command in the test plan.
