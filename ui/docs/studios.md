# Studios and rooms
<!-- guide -->

A studio is a small instrument or lesson with a screen of its own, written as one SPL script. A studio with a lesson in steps is called a room. Each one works on a song of its own, which you can keep.

## Purpose

Use a studio to work on one thing, such as a bass line, a break or a set of chords, with only the controls for it. Use a room to learn something by doing it.

To write a whole song, use [the timeline](timeline.md). For lessons that are documents, see the tutorials, such as [River from nothing](river.md).

## The kinds of studio

Table: The kinds of studio

| Kind | What it is | Examples |
| --- | --- | --- |
| Room | A lesson in steps on one instrument. | **ACID LINE**, **EAR TRAINING** |
| Desk | Panels, pads and pictures, laid out by the person who wrote it. | **DUB CARTRIDGE** |
| Loop studio | A drum kit and up to two bass lines, sized for a phone. | **ACID**, **PULSE** |
| Study | A script that makes a small piece with tape and grains. | **TAPE STUDY** |

The rooms use the surface that suits their subject.

Table: The surfaces of the rooms

| Surface | What you work on | Example |
| --- | --- | --- |
| `rack` | A modular synthesizer and its sequencer | **EAST COAST** |
| `counterpoint` | Two voices on a staff | **FUX** |
| `ear` | A question, and two or three answers to press | **EAR TRAINING** |
| `mix` | A song that plays with its faders down | **MIX** |
| `chords` | Four places for chords | **CHORDS** |
| `form` | The sections of a song as blocks | **FORM** |
| `melody` | A tune over four chords | **MELODY** |
| `dj` | Two decks and a mixer | **DJ** |
| `tape` | A tape machine | **TAPE** |
| `cube` | A space of sounds or chords | **CUBES** |
| `dnb` | A break and a bass | **DRUM AND BASS** |

[The studios](ref/page-studios.md) describes the parts of each one.

## The window of a room

![A room in the Library: 1 closes it, 2 keeps its song, 3 the buttons of the room, 4 the instrument, 5 the sequencer, 6 the main knobs, 7 the lesson](img/studios-room.png)

Table: The controls of a room

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **MODULES** | Button | None | Goes back to the Library. |
| **KEEP AS MY SONG** | Button | None | Replaces the open song with the song of the room. |
| **EDIT SPL** | Button | None | Opens the script of the room. |
| **MAKE YOUR OWN** | Button | None | Copies the script into an editor for you to change. |
| **START FRESH** | Button | None | Builds the room again from the beginning, and keeps what you made. |
| **LESSON** | Button | On | Shows or hides the lesson. |
| **OPEN IN EDITOR** | Button | None | Keeps the song of the room and opens it in the full machine. |
| **LEAVE** | Button | None | Closes the room and shows your own song. |
| **SKIP**, **BACK** | Button | None | Goes to the next step, or to the one before. |

The first three are in the Library around the room. The others belong to the room.

## Opening a room

To open a room from the Studio:

1. Click **LIBRARY** in the top bar.
2. Click **MODULES**.
3. Click **STUDIOS & LABS**.
   The list shows the studios.
4. Double-click **ACID LINE**.
   The room opens with its first step.

To leave, click **MODULES** at the top left. Your own song has not changed.

In the full machine, the **STUDIOS** page has the studios as cards. The buttons **PLAY**, **LESSONS**, **LOOPS** and **TOOLS** show only one kind of card.

## Doing a lesson

A step asks for one thing and waits until it hears or sees it.

To do a step of ACID LINE:

1. Read the sentence at the bottom of the room.
2. Click the squares of **KICK** at 1, 5, 9 and 13.
   The bar beside the sentence fills. When all four are there, the room says what you did and shows the next step.
3. Click **BACK** if you want to see the step again.

Click a number above the sentence to go to that step. The room does not close when the lesson is over, so you can go on with the song that you have. Click **LESSON** to hide the lesson and have more space.

## Keeping what you made

To take the song of a room into the Studio:

1. Click **KEEP AS MY SONG** above the room.
   The song of the room replaces the open song.
2. Click **TIMELINE**.
   The tracks show what you made.

> **Note:** Undo in the top bar brings back the song that was open before.

In the full machine, click **OPEN IN EDITOR** instead.

## Making a studio from parts

The studio builder makes a desk without a script. It is on the **STUDIOS** page of the full machine.

To make a desk:

1. Click **STUDIOS** in the full machine.
2. Click **STUDIO BUILDER**.
   The builder shows a list of parts, a layout and the settings of one part.
3. Drag a part from the list to the edge of a panel.
   The panel divides, and the part is in the new half.
4. Click **SAVE & RUN**.
   The desk opens, and its card is on the **STUDIOS** page.

## Writing a room

A room is a script that sets the name `room` to a map. To write one:

1. Open the **STUDIOS** page of the full machine.
2. Open the room nearest to your idea.
3. Click **MAKE YOUR OWN**.
   The script opens in the editor, with MY before its title.
4. Change the script.
5. Click **RUN**.
   Your room opens. Its card is on the **STUDIOS** page.

## In SPL

This script is a room of two steps. The first step waits for two notes. The second one turns the cutoff once to show it, and waits for you to turn it. Copy the script into the editor of the procedure above to open it as a room.

```spl
use "room"
let room = {
  title: "TWO NOTES",
  surface: "rack",
  setup: "racks/acid-pair",
  tempo: 100,
  track: 0,
  root: 36,
  keys: [0, 3, 7, 12],
  knobs: [knobrange("DIODE", "CUTOFF", "Cutoff", 0.5, 7)],
  lesson: [
    step("Play it", [], "Press any two keys.", played(2),
      "That is the sound as it comes. Now change it."),
    step("Brighter", [turn("DIODE", "CUTOFF", 5)], "Turn Cutoff up while you play.",
      turned("DIODE", "CUTOFF", "up", 4), "A higher cutoff lets more of the sound through.")
  ]
}
say room.title
```

Table: The fields of a room

| Field | Meaning |
| --- | --- |
| `title` | The name, in capitals. |
| `surface` | What the player works on. |
| `setup` | For a rack, the script that builds it. |
| `knobs` | The large controls: `knobrange` or `sliderrange`, each with a module, a knob, a label, a lowest and a highest value. |
| `steps` | `true` for a sequencer of 16 steps under the rack. |
| `tempo`, `track`, `kit`, `root`, `keys` | The state at the start. |
| `parts`, `drums` | A list of `voicepart` and a list of `drumrow`, when the room has more than one part. |
| `tuning` | The name of [a tuning](ref/ref-tunings.md). |
| `lesson` | The steps. |

[`step`](ref/lib-room.md#step) takes five values: the goal, what the room shows, the sentence that asks, the check and the sentence at the end. The check is what the room waits for, such as `played`, `turned`, `patched` or `hitson`. Choose a check for a result that the player can hear. There may be several ways to reach it, and all of them are right.

A desk uses the same map with the surface `sdk` and a `layout`. This one has three pads, and each plays a chord.

```spl
use "sdk"
let room = {
  title: "THREE CHORDS",
  surface: "sdk",
  keep_song: true,
  track: 1,
  layout: split_vw([
    jam_bar(),
    canvas_view("CHORDS", [
      pad_rect(0.04, 0.2, 0.28, 0.6, "Cm", "mB", act_chord(1, [48, 55, 60, 63], 100)),
      pad_rect(0.36, 0.2, 0.28, 0.6, "Fm", "mP", act_chord(1, [53, 60, 65, 68], 100)),
      pad_rect(0.68, 0.2, 0.28, 0.6, "Gm", "mG", act_chord(1, [55, 62, 67, 70], 100))
    ])
  ], [1, 8])
}
say room.title
```

With `keep_song: true` the desk works on the song that is open in the full machine. Without it, the desk starts from an empty song.

The libraries have all of the functions: [room](ref/lib-room.md) for rooms, [sdk](ref/lib-sdk.md) for desks, [studio](ref/lib-studio.md) for loop studios and [studios](ref/lib-studios.md) for studies.

## Notes

- A room in the Library is the full machine in a frame. It keeps what you made in each room, in this browser.
- **ACID** and **PULSE** also open by themselves, at `machine.html?studio=acid` and `machine.html?studio=pulse`. See [STELLATE on a phone](phone.md).
- The person who changes the program itself can check a file with `node tools/spl_verify.mjs`. The file `ui/spl/studios/README.md` describes the rest.

## Related topics

- [The Library](library.md) for finding a studio
- [Racks](racks.md) for the modules of a rack room
- [Counterpoint](counterpoint.md) for the course on two voices
- [Playing live](live.md) for the decks and the looper
- [Commands for rooms](ref/cmd-room.md) for the whole list
