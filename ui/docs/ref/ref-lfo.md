# LFO shapes and rates

<!-- reference -->

Lists the shapes of an LFO, the slow wave that moves a control for you.

An LFO goes round its shape again and again at its rate. Most shapes go from -1 to 1, so a routed control moves both above and below its own setting. With **UNI** on, the shape goes from 0 to 1 and moves the control one way.

```spl alone
lfo.shape k=0 value=1
mod.wire src="LFO 1" dst="CUTOFF" amt=55
```

```result
song.tracks[0].kit[0].mod[0].src: was 0, now 2
song.tracks[0].kit[0].mod[0].dst: was "OFF", now "CUTOFF"
song.tracks[0].kit[0].mod[0].amt: was 0, now 55
```

Table: lfo shapes and rates

| Name | Description |
| --- | --- |
| **SINE** | Swings smoothly up and down, for vibrato and slow sweeps. |
| **TRIANGLE** | Moves in straight lines up and down. |
| **SAW UP** | Rises in a line, then drops back at once. |
| **SAW DOWN** | Jumps up at once, then falls in a line. On a level it repeats like a series of plucks. |
| **SQUARE** | Stays up for half the cycle and down for the other half. On the pitch it trills between two notes. |
| **PULSE** | Stays up for a fifth of the cycle and down for the rest. |
| **SAMPLE & HOLD** | Jumps to a new random level each cycle and stays there. |
| **SMOOTH RANDOM** | Glides from one random level to the next, with no jumps. |
| **STEPS** | Steps through a fixed pattern of eight uneven levels. |
| **BOUNCE** | Rises in an arch and turns sharply at the bottom, as a ball does. |
| **EXPO RISE** | Rises slowly and then fast, and drops back at the end. |
| **DRAWN** | Follows the steps you draw. GLIDE smooths the move into each step. |
| **GLIDE S&H** | Moves to a new random level each cycle. GLIDE sets how much of the cycle the move takes. |
| **CUBE** | Reads a frame of a wave set as its shape. SHAPE moves between the frames. |

## Divisions of an LFO

FREE, 1/32, 1/16 T, 1/16, 1/16 DOT, 1/8 T, 1/8, 1/8 DOT, 1/4 T, 1/4, 1/4 DOT, 1/2 T, 1/2, 1/2 DOT, 1 BAR, 2 BARS, 3 BARS, 4 BARS, 8 BARS, 16 BARS, 32 BARS.

## Related topics

- [Modulation](../modulation.md)
- [A sound with three directions](../cubes.md)
