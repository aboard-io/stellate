# Verblab

<!-- guide -->

Verblab puts a sound in a room. The first reflections tell you how near the walls are. The tail tells you how long the room rings.

## Purpose

Try **Small room** on drums. Turn **Tail** down to hear the first walls alone. Bring it back until the drums sound as if they share a room. Press **Listen** to hear the difference. Use **Compare** to choose between two rooms.

## Moving the walls

Under **Path**, choose a **Space**. **Size** spreads the echoes apart. Drag the first line to give the note a head start. For a gap on the beat, change **Wait** from **Free** to a note length. The longest wait is one second.

On **Room**, drag **High** left to shorten the cymbal wash. Move **Low** right to let the drum ring. The straight lines aim for a fall of 60 dB. At rest the two traces show what a click actually did, for up to six seconds. A recorded impulse needs the song, so its picture shows settings only.

Converted rooms start on **Original**. Their own four controls are under **Path**. Choose **Lab** to tune the room from the front.

## Keeping the note clear

Try **Ducked hall**. The source pushes the tail down while it plays. **Time** sets how soon it returns. Raise **Low cut** to keep bass out of the tail. The dry note and first walls keep their weight.

Choose a letter to change a part. **+** adds one. Use the arrows to change the order. **Early** and **Diffuser** come before the room. **Filter**, **Pitch**, **Gate**, **Freeze**, **Blur**, **Duck** and **Compress** work on the tail. Use up to eight letters, once per part.

## Holding a sound

Choose **Held air**. Play a chord and switch on **Freeze** at C while it fades. It holds the last 360 ms. Move **Blur** before or after it. Switch off Freeze to let go.

For a room of your own choose **Impulse**, then **Recording** and a sample in the song. The first eight seconds can be used. **Save as** and **Share .spl** keep the sample name. Keep the recording with the song.

## In SPL

Put a small room on the second track.

```spl
song.init
insert.add track=1 type="VERBLAB"
```

## Related topics

- [The effects rack](effects-rack.md) explains sends and returns.
- [Delaylab](delaylab.md) places individual repeats.
