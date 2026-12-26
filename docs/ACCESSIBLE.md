# Using STELLATE 88 without seeing it

STELLATE 88 has no surface made for a screen reader yet. This says what works now, what does not, and the plan.

## What works now

- **The Studio is a web page.** Its buttons, menus and fields are ordinary HTML, and its knobs and sliders say their name, value and unit. They move with the arrows, Page Up and Down, Home and End.
- **The REPL line does by typing what the buttons do.** `track bass ; vol 40` and `in s 2` answer in words under the line. Tab completes a command.
- **SPL makes a whole song with no screen.** `node tools/spl.js SONG.spl SONG.json` runs in a terminal and prints what the script says. Start with [the language guide](../ui/spl/README.md).
- **Lessons, Acid, Pulse, Loss and the tutorials** are built from the Studio's own buttons, lists and sliders. In the loop studios the keys can place notes, move steps and draw curves.
- **Documents** in the app are headings, text, boxes and buttons.
- **The Studio's song can be made with the keyboard alone.** F6 goes round the parts of the window. The arrows go from place to place in the notes, and Enter writes one there and says so. Shift and the arrows make a clip longer or shorter. [All the keys](../ui/docs/ref/ref-keys.md).
- **Less motion.** The pages follow the system's setting for reduced motion.

## What does not

- **Pictures drawn as you work**, such as a waveform or an effect's shape, have a name but no reading of what they show.
- **No one has yet made a song in the Studio with VoiceOver, NVDA or JAWS.** The keys have a test (`tests/browser/keyboard-song.mjs`), and a screen reader has none.
- **Every clip is a stop of Tab.** In a long song, F6 is the quick way past them.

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
