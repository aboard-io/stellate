# Telltale, Taproot and Triphammer

<!-- guide -->

Telltale, Taproot and Triphammer are three small semi-modular instruments. Each has a sequencer of its own and plays without cables. Trivet is a case with all three in it, played from one keyboard.

## Purpose

Use Telltale for a tune that changes a little each time it repeats, Taproot for chords that change at several rates, and Triphammer for percussion. In Trivet you can use the rhythm of one instrument to play another.

## Making a sound

To play a tune on Telltale and keep a variation of it:

1. Choose a track.
2. Click **Racks** in the browser.
3. Click *Telltale*.
   The panel opens with a pattern of sixteen steps.
4. Hold a key.
   A red line marks the steps as they play.
5. Drag one of the blue tabs up or down.
   The number on the tab gives the pitch in semitones above or below the key.
6. Click the tab to change how the step plays.
   The choices in order are a rest, a note, an accent, a tie, two notes and three notes.
7. Turn **RETELL** up.
   The yellow marks show the notes you hear. The tabs stay where you put them.
8. Click **KEEP** when you hear a variation you want.
   The button shows **KEPT** and the number of the variation. The same variation plays each time.

## Telltale and the written tune

Telltale has one oscillator, a filter and up to 32 steps. A thick yellow mark is an accent. A mark that reaches the next step is a tie. A mark in two or three parts is a repeated note.

With **RETELL** up, a note can move to the next note of the song's scale or by an octave. Two steps can exchange pitches. A note can become a rest, a rest can become a note, and a step can repeat. A changed step can also go back to what you wrote.

Click **KEPT** to let the tune change again. To return to the written tune, called TRUTH, turn **RETELL** down to zero. The same tune and settings give the same succession of variations each time you play the song.

**ECHO** is for a second voice. The jack **ECHO** gives the pitch that Telltale played some steps ago, and **ECHO G** gives the gate, the signal that holds the note on. Connect them to **PITCH** and **GATE** on another instrument to hear the tune a second time behind the first.

## Taproot and the four rings

Taproot has two oscillators. Each gives two more tones, called roots, by dividing its frequency by a whole number from 1 to 16. A division by 2 gives the octave below, and a division by 4 gives two octaves below.

The large window shows the first oscillator in red and the second in green. A root at `1/3` makes every third ring brighter. Drag its tab down for a larger divisor, or to the right for more sound.

The small window shows four divisions of the clock. Each of these four rings counts from 1 to 16 pulses before it starts again. Drag the number under the second mark of a ring to change the count.

The buttons **1** and **2** beside a ring choose which row of four steps it advances. You can choose either row, both or neither. The lamps show which step of each row you hear.

With **RAIN** at zero, the four roots share one envelope, which sets how their loudness changes over time. With **RAIN** all the way up, each ring plucks its own root. The lower roots take longer to die away.

## Triphammer and the two wheels

Triphammer strikes two oscillators, noise and an anvil. The anvil has eight tones that ring together. It can still be ringing when the sound of the oscillators has died away.

The height of each mark in the window gives the pitch of a step, and its brightness gives the force of the blow. Drag the tab under the mark to change the pitch. Drag the slider under the lamp to change the force. All the way down leaves the blow out.

One wheel reads the pitches and another reads the forces. Each can have from one to eight steps. With eight pitches and five forces, the two wheels come back to their starting places together after 40 steps.

With **BOUNCE** up, the hammer strikes again before the next step. Each blow is softer than the one before it, and the time between blows gets shorter.

## The clock jacks

In a [rack](racks.md), the jacks are on a strip at the right of each instrument. With nothing in the **CLOCK** input, all three count the beats of the song. With a cable in it, each rise of the signal counts as one pulse instead.

Table: The clock jacks

| Jack | Function |
| --- | --- |
| **CLOCK** in | Advances Telltale or Triphammer one step, or gives the four rings of Taproot one pulse to count. |
| **RESET** in | Returns Telltale to the start, starts all four rings and both rows of Taproot again, or puts Triphammer before its first step. |
| **CLOCK** out | Gives one pulse per step on Telltale and Triphammer, and one per pulse the rings count on Taproot. |
| **ROUND** on Telltale | Gives a pulse each time the tune starts again. |
| **RING 1** to **RING 4** on Taproot | Give a pulse each time the corresponding ring comes around. |
| **STRUCK** on Triphammer | Gives a pulse for every blow, including the bounces. |

Table: The four cables between the instruments in Trivet

| From | To |
| --- | --- |
| Telltale **CLOCK** | Taproot **CLOCK** |
| Telltale **CLOCK** | Triphammer **CLOCK** |
| Telltale **ROUND** | Triphammer **RESET** |
| Telltale **ECHO** | Taproot **PITCH** |

The three sounds go to the output of the case. Taproot has a left and a right output. Only the pitch of the echo goes to Taproot. Its rings still decide when the notes sound.

## Settings

Table: Settings of Telltale

| Control | Function |
| --- | --- |
| **RUN** | Plays the steps while you hold a key. Off, each key plays one note. |
| **STEPS** | Sets the length of the tune, from 1 to 32 steps. |
| **BEAT**, **SWING**, **GATE** | Set the length of a step, how late every second step is, and how long each note is held. |
| **RETELL** | Sets how much the tune changes each time around. |
| **TELLER** | Chooses the starting number for the variations. |
| **ECHO** | Sets how far behind the tune the two echo jacks are, from 0 to 16 steps. |
| **WAVE**, **WIDTH**, **SUB**, **NOISE** | Set the mixture of saw and pulse, the width of the pulse, the amount of the lower tone and the amount of noise. |

Table: Settings of Taproot

| Control | Function |
| --- | --- |
| **RUN**, **BEAT** | Start the rings when you hold a key and set the note value they count. With **RUN** off, each key plays one note. |
| **ROW 1**, **ROW 2** | Choose what each row changes, the oscillator (**OSC**), its two roots (**SUBS**) or **BOTH**. |
| **OCTAVES**, **SCALE** | Set how far a step can move the pitch and which notes it can take. |
| **RAIN** | Changes from one envelope for all the roots to a separate pluck for each. |
| **RING** | Sets how long the plucked roots take to die away. |
| **SPREAD** | Moves the roots apart to the left and right. |

Table: Settings of Triphammer

| Control | Function |
| --- | --- |
| **RUN**, **BEAT** | Turn the wheels while you hold a key and set the length of a step. With **RUN** off, each key advances the wheels one step. |
| **HOW MANY**, **FORCES** | Set the number of pitches and the number of forces on the two wheels. |
| **LEVEL** under **ANVIL** | Sets how much of the anvil you hear. The jack **ANVIL** gives the anvil alone. |
| **TUNE** under **ANVIL** | Sets the pitch of the anvil against the key. |
| **METAL** | Changes the sound from a bar to a bell to a plate. |
| **RING** | Sets how long the anvil rings, from 0.03 to 12 seconds. |
| **BOUNCE** | Sets how much the hammer bounces after a blow. |

## Presets

Table: Presets to try

| Preset | What to listen for |
| --- | --- |
| Telltale Gossip | A pattern on one pitch that takes in other notes as it repeats. |
| Telltale Elbow | Seven steps against the beat of the song. |
| Taproot Seedling | One oscillator and one root. |
| Taproot Ivy | Four rings counting 2, 3, 5 and 7 pulses. |
| Triphammer Anvil | A long ring and repeated blows. |
| Triphammer Chain | Each key plays the next step. |
| Trivet, Roots First | Taproot clocks Telltale from **RING 1** and Triphammer from **RING 2**. **RING 4** resets Telltale. |
| Trivet, Smithy | Triphammer clocks Telltale from **STRUCK** and Taproot from **CLOCK**. Telltale supplies both pitches. |
| Trivet, Vigil | Telltale clocks both instruments and sends its echo pitch to Taproot, with no reset cable to Triphammer. |

## Related topics

- [Modular racks](racks.md) for opening the case and connecting the jacks.
- [Tracks](tracks.md) for playing an instrument in the song.
- [Modulation](modulation.md) for moving a setting while the song plays.
