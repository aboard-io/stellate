# Verblab

<!-- guide -->

Verblab puts a sound in a room. The first reflections tell you how near the walls are. The tail tells you how long the room rings.

## Purpose

To place a voice close to you:

1. Choose **Small room**.
2. Play a phrase.
   Short reflections surround the voice.
3. Lower **Mix** to bring back more of the original.

Try **Small room** on drums. Turn **Tail** down to hear the first walls alone. Bring it back until the drums sound as if they share a room. Press **Listen** to hear the difference. Use **Compare** to choose between two rooms.

## Moving the walls

Under **Output**, choose a **Space**. **Size** spreads the echoes apart. Drag the first line to give the note a head start. For a gap on the beat, change **Wait** from **Free** to a note length. The longest wait is one second.

On **Room**, drag **High** left to shorten the cymbal wash. Move **Low** right to let the drum ring. The straight lines show when the sound should drop by 60 dB. Stop playback to see two curves from a test click. They show how the sound actually fades over six seconds. For a recorded impulse, the graph shows only the settings.

## Keeping the note clear

Try **Ducked hall**. The source pushes the tail down while it plays. **Time** sets how soon it returns. Raise **Low cut** to keep bass out of the tail. The dry note and first walls keep their weight.

Choose a letter to change a part. **+** adds one. Use the arrows to change the order. **Early** and **Diffuser** come before the room. **Filter**, **Pitch**, **Gate**, **Freeze**, **Blur**, **Duck** and **Compress** work on the tail. Use up to eight letters, once per part.

## Holding a sound

Choose **Held air**. Play a chord and switch on **Freeze** at C while it fades. It holds the last 360 ms. Move **Blur** before or after it. Switch off Freeze to let go.

To use a recorded room, set **Space** to **Impulse**. Under **Recording**, choose a sample from the song. The first eight seconds can be used. **Save as** and **Share .spl** keep the sample name. Keep the recording with the song.

## Choosing what goes in

**Send** changes what enters the effect. A sound already inside can finish. **Mix** sets how much of the result you hear.

* **Always** lets every note through.
* **Loud notes** opens the send above a threshold. Listen to the input or use **Hears** to let another sound open it.
* **On a trigger** opens the send on a hit from the chosen track or drum. To draw a rhythm, choose the pattern, mark the steps and set the length. Each step lasts a sixteenth note.
* **Hold** keeps new notes out and repeats up to two seconds of the sound inside. Choose another mode to let it fade away. With the face in focus, hold H for a moment and release it to return to the previous choice.

## Preset folders

Open the preset name to browse 52 presets. Use the arrows to step through sounds while the same phrase plays.

Table: A starting point in each Verblab folder

| Folder | Preset | Listen for |
| --- | --- | --- |
| Repair | Bass cabinet wall | A large closed cabinet adds body just behind the direct bass. |
| Warm | Gold snare wash | A plate gives the snare a soft bright rim between hits. |
| Move | Glass string shimmer | The high glass strings drift into focus as the piano settles. |
| Break | Side spring rattle | Only the stereo edges clatter against a spring behind the beat. |
| Space | Atrium crossing | A tall glass room spreads out behind the bus without crowding the bass. |

## In SPL

Put a small room on the second track.

```spl
song.init
insert.add track=1 type="VERBLAB"
```

## Related topics

- [The effects rack](effects-rack.md) explains sends and returns.
- [Delaylab](delaylab.md) places individual repeats.
