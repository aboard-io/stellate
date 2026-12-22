# Using STELLATE 88 without seeing it

STELLATE 88 has no surface made for a screen reader yet. This says what works now, what does not, and the plan. The full design, agreed on 8 December 2026, is in [the archive](archive/2026-12-22/ACCESSIBLE-BEFORE.md).

## What works now

- **The Studio is a web page.** Its buttons, menus and fields are ordinary HTML, and its knobs and sliders say their name, value and unit. They move with the arrows, Page Up and Down, Home and End.
- **The REPL line does by typing what the buttons do.** `track bass ; vol 40` and `in s 2` answer in words under the line. Tab completes a command.
- **SPL makes a whole song with no screen.** `node tools/spl.js SONG.spl SONG.json` runs in a terminal and prints what the script says. Start with [the language guide](../ui/spl/README.md).
- **Lessons, Acid, Pulse, Loss and the tutorials** are built from the Studio's own buttons, lists and sliders. In the loop studios the keys can place notes, move steps and draw curves.
- **Documents** in the app are headings, text, boxes and buttons.
- **Less motion.** The pages follow the system's setting for reduced motion.

## What does not

- **Pictures drawn as you work**, such as a waveform or an effect's shape, have a name but no reading of what they show.
- **The timeline and the note editor** in the Studio are made for a pointer. No one has yet tried to make a song in it with VoiceOver, NVDA or JAWS, and there is no test for it.

## The plan

A page of its own, in the browser first: real headings, lists, sliders and buttons made from [the song's commands](../ui/os/README.md), with the song as one tree to walk. Every command can already describe itself: its name, its kind of control, its value and why it cannot run.

| Key | Does |
| --- | --- |
| Arrows | The next step, track or control at this level |
| Enter, Escape | Into a track, pattern or step, and out |
| W | Says where you are: "track 7, SINGER, pattern A, step 5, C3" |
| Space | Plays and stops, anywhere |
| / | Finds any command by its name |

Notes sound as you reach them. Every value has words. Nothing depends on colour alone, and text meets a contrast of 7 to 1.

It would come in this order: the frame and the keys, notes, the arrangement, a test that reaches every command by keyboard, the mix, then sounds. It has to be tried with blind musicians, and we have not yet found one to work with.
