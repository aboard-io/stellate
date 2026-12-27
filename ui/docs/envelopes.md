# Envelopes

<!-- guide -->

An envelope is a shape that runs once for each note: how the sound rises, where it stays, and how it goes. This chapter describes the kinds of envelope, and how to draw one of your own.

## Purpose

Use an envelope to make a sound a pluck, a swell or a hit. It can also open a filter as each note starts, and move a note that is held.

For a movement that repeats whatever the notes do, use an LFO: see [Modulation](modulation.md). For one that belongs to the song, use [automation](automation.md).

## The envelopes of a sound

Table: The envelopes that a sound has

| Envelope | What it shapes |
| --- | --- |
| **Loudness, all layers** | The loudness of every layer at once. It is there when a sound has several. |
| **Loudness**, or the name of a layer | The loudness of one layer. In an algorithm where the layer moves another, it changes the tone. |
| **Filter and free** | The cutoff, as far as **Sweep** on the filter says, and anything that a route from it moves. |

Each drum of a kit has envelopes of its own.

An envelope shows its name, its kind, and its shape. It is in the instrument on the tab **Devices**, and on the card of a drum. **All settings** has one for each layer in the box **Envelopes**.

- Drag a handle to change a stage. There is one each for **Attack**, **Decay**, **Sustain** and **Release**, and **DAHDSR** has **Delay** and **Hold** too. The handles never lie on each other, so a stage of no length can still be taken hold of. A handle shows its name and value while you hold it, or point at it.
- Press the kind, such as **ADSR**, to open its window.

## Instruments with a shape of their own

A piano string dies away by itself, and a damper ends it. A guitar, a bell, an FM voice and a drum shape their notes too. Their envelope is **Natural**: the instrument plays as it does, and the shape is drawn with a broken line.

To shape such an instrument, drag any handle, or choose another kind. The envelope is then laid over the instrument's own sound. It starts open and full, so that only what you move is heard:

- **Attack** fades the note in, which takes away the strike.
- **Decay** and **Sustain** bring it down while the key is held. **Decay** alone brings it down to half.
- **Release** cuts the note short, or lets it ring on after the key is up.

An envelope cannot make a string last longer than it does: it only turns down what is there. Choose **Natural** to have the instrument back as it was.

## Choosing a kind

To choose the kind of an envelope:

1. Click the name of the track.
2. Open the tab **Devices**.
3. Press the kind on the line **Envelope**.
   A window opens. At its top left are the envelopes of the sound.
4. Press the envelope that you want.
5. Press a kind.
   The sound has it at once. When the song is not playing, a note plays.
6. Press **Done**, or Escape.

![The window Envelope: 1 which envelope, 2 a point, 3 a handle that bends the line, 4 the point that is chosen, 5 what a point does, 6 the kinds, 7 the shapes to start from](img/envelopes-window.png)

Table: The kinds of envelope

| Kind | Shape |
| --- | --- |
| **Natural** | As the instrument plays it. Only an instrument that shapes its own notes has it. |
| **ADSR** | Attack, decay, sustain and release: up, down to a level, and away when the key goes up. |
| **DAHDSR** | The same, with a delay before it and a hold at the top. |
| **AD** | A hit: up, then away by itself, whatever the key does. |
| **Curved** | An ADSR with an attack and a decay that you can bend. |
| **Loop** | Goes round and round while a key is held. |
| **MSEG** | Any line, with 2 to 16 points. MSEG stands for multi-stage envelope generator. |

A new kind starts as near to the old shape as it can. A kind that you go back to is as you left it. All the kinds that you try are one step for Undo.

What is blue in the drawing can be dragged. The kinds with stages have a handle for each stage, with its name under it. In the others a round point moves to the side for its time, and up and down for its level where it has one. A square point is where the line waits until the key goes up, at the broken line **Key up**. A small ring bends the line, and arrows under it show a loop.

## The envelope of the filter

**Filter and free** does nothing until something listens to it. When you move it in a sound where nothing does, or turn up **Sweep** where there is no filter, the sound gets a low-pass filter with a lower cutoff for the envelope to open. Undo takes all of it back.

## Drawing one

To draw an envelope:

1. Press **MSEG** in the window, or one of the **Shapes to start from**.
   The line appears in the drawing.
2. Drag a point to the side or up and down.
   The points after it stay where they are.
3. Drag a ring up or down to bend the line between two points.
   To make it straight again, double-click the ring.
4. Double-click the line to put a point there.
5. Click a point with the right button of the mouse, or hold your finger on it.
   A menu shows what can be done with it.

The same is beside the drawing, for the point that is chosen: its **Time**, **Level** and **Bend** as numbers, and these buttons.

Table: What a point can do

| Button | Function |
| --- | --- |
| **Wait here** | The line waits at this point while the key is down, and goes on when it is let go. |
| **Loop from here** | A loop starts at this point. |
| **Loop to here** | The loop ends at this point, and goes back. |
| **Add a point** | Puts a point after this one. |
| **Remove** | Takes it away. |

Table: What the whole line can do

| Control | Function |
| --- | --- |
| **Release** | How long the sound lasts after the last point, when the line does not end at nothing. |
| **Loop** | **Forwards** goes back to the start of the loop at once. **Back and forth** turns round at each end. **Once, to the end** passes the point where it would wait, and stays at the last. |
| **In beats** | The points keep the time of the song, and follow its tempo. |
| **Snap to** | The points move by steps: parts of a bar in beats, or milliseconds. Hold Alt to move one freely. |
| **Upside down** | The line falls where it rose. |

> **Note:** In beats, the envelope follows the tempo of the song, and not a change of tempo within it.

With the keyboard, the arrow keys move the point that has the focus, five times as far with Shift. Delete removes it, and Enter opens its menu.

## In SPL

`env.kind` chooses the kind. `env.put` sets fields of an envelope. `env.shape` starts from a ready shape.

`where` is `op` for a layer and `menv` for the filter's. `env.kind` also takes `layers`, for all that sound.

```spl
song.init
track.select track=2
sound.init
env.kind where="op" operator=0 kind="LOOP"
env.put where="op" operator=0 envelope={pts: [[250, 100, 0], [250, 20, 40], [250, 100, -40]], ls: 0, le: 2, loop: "REPEAT", beats: 1, r: 300}
note.add notes=[{s: 0, n: 48, l: 14, v: 100}, {s: 0, n: 55, l: 14, v: 90}]
```

Each time of a point is in thousandths of a beat here, for `beats` is 1. Listen for two pulses in each beat.

The next cell draws a filter that opens in three steps.

```spl
song.init
track.select track=2
sound.init
patch.value key="cut" value=30
patch.value key="res" value=60
patch.value key="fenv" value=70
env.put where="menv" operator=0 envelope={pts: [[5, 30, 0], [200, 30, 0], [5, 60, 0], [200, 60, 0], [5, 100, 0], [600, 0, 60]], sus: -1}
note.add notes=[{s: 0, n: 36, l: 8, v: 100}, {s: 8, n: 39, l: 8, v: 100}]
```

[The commands of modulation](ref/cmd-modulation.md) list the arguments, and [the song format](song-format.md#envelope) lists the fields.

## Limits

- An envelope has 16 points at most.
- The envelope that moves a wave cube has four stages, and no other kind.

## Related topics

- [Filters](filters.md): what **Sweep** opens.
- [Modulation](modulation.md): routes from an envelope, and LFOs.
- [The sound of a track](sound.md): layers and algorithms.
