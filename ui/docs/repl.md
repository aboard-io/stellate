# The command line

<!-- guide -->

The command line is a field under the script in [the Script room](#room:script/in), where you type a line and press Return to change the song. It has short commands for notes, sounds, tracks and sections. It is also called the REPL, which stands for read, evaluate, print and loop.

## Purpose

Use the command line when you know what you want and the mouse is slower. It suits writing notes, repeating an action on several tracks, and changes by an exact number. It also runs SPL, so you can try a line of a script on the open song.

To see and move notes with the mouse, use [the tab Clip](notes.md). To write a program that you keep, use [SPL](spl.md).

## The line and its answers

The [Script room](#room:script/in) has a script above and the command line under it. To open it, choose a script on the shelf **Scripts** of the Library and click **Open**. **New script** in its menu **More** gives an empty script.

![The foot of the Script room: 1 the answers, 2 the words that fit, 3 the current place, 4 the line, 5 runs the line](img/repl-line.png)

Every command works at the current place, which stands before the line: a track and a part. A line changes the open song at once, and Undo takes it back.

Table: The controls of the command line

| Control | Function |
| --- | --- |
| The line | Takes a command. |
| **Do it** | Runs the line. |
| The buttons over the line | Put a word in the line. With an empty line they are examples, and while you type they are the words that fit. |
| The text beside the buttons | Shows the form of the command, and what it does. |

Table: The keys of the line

| Key | Function |
| --- | --- |
| Return | Runs the line. |
| Tab | Completes the word, or shows the ones that fit. The arrow keys choose one, and Return takes it. With nothing to complete, Tab moves on. |
| Shift+Return | Starts a new line. Each line runs in its turn. |
| Up, Down | Goes through the lines that you typed before, and back to the one you had begun. |
| Escape | Lets the next Tab or Shift+Tab leave the line. Pressed twice, it empties the line. |

## Running a command

To run a command:

1. Click the line for commands in the Script room.
2. Type `bpm 112`.
3. Press Return.
   The answer appears over the line, and the tempo in the bar changes.

Some answers end with numbered choices, to hear the notes or to undo them for example. Type the number and press Return to run one. To run several commands at once, put a semicolon between them, as in `bpm 100; swing 58`.

## Choosing where a command works

`in` chooses the place. A track is its number, its name or the first letters of its name. `s` is a section, and `m` is one bar or a range of bars.

To write in one section only:

1. Type `in b s 3` and press Return.
   The words before the line name the bass track and the third part of the song.
2. Type `= c2 eb2 g2 bb2` and press Return.
   The notes go into this part alone. A pattern that other parts share is copied first.
3. Type `out` and press Return.
   The place goes up by one level.

Table: Lines that choose a place

| Line | Place |
| --- | --- |
| `in b` | The track whose name starts with b |
| `in 3` | Track 3 |
| `in b s 3` | That track in section 3 |
| `in b s 4 m 1-2` | Bars 1 and 2 of section 4 |
| `out` | One level up |
| `out all` | The song |
| `where` | The same place, printed with the tempo, key and number of notes |

## Writing notes

The cells here run lines of the command line, one after another. They work on a song that belongs to this page. The first cell sets the tempo, goes to the bass and writes four notes. They share the bar, so each lasts a quarter of it.

```repl new
bpm 112
in b
= c2 eb2 g2 bb2
```

`*` repeats a note. Sixteen notes that share a bar are sixteenths.

```repl
= c2 * 16
```

`unit` gives every note the same length, and the line takes as many bars as it needs. `unit off` returns to sharing the bar.

```repl
unit 1/8
= c2 c2 eb2 c2 f2 c2 bb1 c2
unit off
```

Table: Signs in a line of notes

| Sign | Meaning | Example |
| --- | --- | --- |
| `~` | A rest | `= c4 ~ e4 ~` |
| `\|` | The start of the next bar | `= c4 e4 \| g4 c5` |
| `[c4,e4,g4]` | A chord | `= [c4,e4,g4] [f4,a4,c5]` |
| `[c4 d4]` | Two notes in the time of one | `= c4 [d4 e4] f4 g4` |
| `@3` | A note three times as long as its neighbors | `= c4@3 g4` |
| `*4` | Four times | `= c4*4` |
| `(3,8)` | Three hits spread over eight steps | `= c4(3,8)` |

This cell uses groups. It plays a long chord, a rest, a late chord and a quick run of four notes.

```repl
in 3
= [c4,eb4,g4]@3 ~ [~ [bb3,d4,g4]]@2 [c4 d4 eb4 f4]@2
```

## Changing notes that are there

These commands change the notes at the current place. The numbers after `slide` and `accent` are steps, counted from 0. The line `cutoff 28 96` opens the filter through the pattern.

The command `gate` works on new notes only. It sets how much of its length each one sounds, so it stands before the notes here.

```repl new
bpm 126
in b
gate 55
= a1 a1 a2 a1 c2 a1 g1 a1 a1 e2 a1 a2 a1 g1 c2 b1
slide 2 9 14
accent 0 4 11
cutoff 28 96
```

Table: Commands for the notes of a pattern

| Command | Function |
| --- | --- |
| `up 2`, `down 2`, `oct 1` | Moves the notes by semitones or octaves. |
| `step 2` | Moves the notes along the scale. |
| `rev`, `inv` | Reverses the notes, or turns the tune upside down. |
| `harm 2` | Adds a second voice, two scale steps away. |
| `vel 40 110` | Makes the notes grow louder through the pattern. |
| `show` | Writes the notes into the line as text, ready to change. |
| `rows` | Prints the pattern as a grid. |

## Drums, rhythms and mangles

On a drum track, a line draws the bar. Give the name of a pad and then its steps. A capital X is a harder hit.

```repl
in d
drums kick x...x...x...x... clap ....x.......x... hat ..x...x...x...x.
```

`euclid` spreads hits evenly over steps. This is five hits in sixteen steps on the note E4.

```repl
in 4
euclid 5 16 e4
```

`mangle` adds a [mangle](mangles.md), which changes the notes as they play. ACID makes a bass line from a number. `mangle 1 off` turns it off.

```repl
in b
mangle acid seed 7 density 80 lock on
```

## In SPL

A line that is not a command runs as SPL. `1 + 2 * 3` prints 7. The commands make the same changes to the song as a script does, so a script can go on from them. This cell reads the bass line that the lines above made.

```spl
let bass = song.tracks[1].patterns[0]
say f"The bass has {len(bass.notes)} notes in {bass.len} steps."
for n in bass.notes
  if n.a
    say f"step {n.s} is accented"
  end
end
```

## Notes

- `alias zz=bpm 99` makes a command of your own. `alias` alone lists them all.
- `clear` empties the answers.
- `history` numbers the lines that you typed, and `!3` runs the third one again.
- A block, such as `for`, must be complete on one line: `for i in 0..3 say i end`.
- `unit`, `gate` and `style` stay as you set them until you change them.
- `help` lists the main commands, and `help compose`, `help mix` and `help spl` say more.

## Related topics

- [REPL commands](ref/ref-repl.md): every command, with its form and an example.
- [Notes and the note editor](notes.md): the same work with the mouse.
- [The Script room](spl-tools.md#the-script-room): the page around the command line.
- [Mangles and transform lanes](mangles.md): what the mangles do.
- [SPL](spl.md): the language behind the commands.
