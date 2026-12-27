# Modulation sources

<!-- reference -->

Lists the sources of a route: what can move a control as a note plays.

A route joins a source to a destination by an amount. Some sources go from 0 to 1 and push the control one way. Others go from -1 to 1 and move it both ways. Each note has its own copy of most sources.

```spl alone
mod.wire source="VELOCITY" target="CUTOFF" amount=40
mod.wire source="LFO 2" target="PAN" amount=60
```

```result
song.tracks[0].kit[0].mod[1].src: was 0, now 3
song.tracks[0].kit[0].mod[1].dst: was "OFF", now "PAN"
song.tracks[0].kit[0].mod[1].amt: was 0, now 60
```

Table: modulation sources

| Name | Description |
| --- | --- |
| **MOD ENV** | Follows the modulation envelope of the note, from 0 to 1. |
| **LFO 1** | Follows LFO 1. It goes from -1 to 1, or from 0 to 1 with UNI on. |
| **LFO 2** | Follows LFO 2, with the range of LFO 1. |
| **GLOBAL LFO** | Follows one sine that takes four beats and that every track shares, from -1 to 1. |
| **VELOCITY** | Gives how hard the note is played, from 0 to 1. |
| **KEY** | Gives the pitch of the note. It is 0 at middle C, 1 two octaves above and -1 two octaves below. |
| **MOD WHEEL** | Follows the modulation wheel, from 0 to 1. |
| **RANDOM** | Gives each note a random value from -1 to 1 that stays for the whole note. |
| **AMP ENV** | Follows the loudness envelope of the operators that are heard, from 0 to 1. |
| **LANE** | Follows the first lane of the pattern. A value of 64 gives 0, and the ends give -1 and 1. |
| **SINGER** | Follows the mouth of a singing voice, from -1 when it is closed to 1 when it is open. |
| **LFO 3** | Follows LFO 3, with the range of LFO 1. |
| **LFO 4** | Follows LFO 4, with the range of LFO 1. |
| **RELEASE VEL** | Gives how fast the key is released, from 0 to 1. It is 0 while the key is down. |
| **PRESSURE** | Follows how hard the key is pressed after the note starts, from 0 to 1. |
| **PATH 1 X** | Gives the X place of path 1 of the sound, from 0 to 1. |
| **PATH 1 Y** | Gives the Y place of path 1, from 0 to 1. |
| **PATH 1 Z** | Gives the Z place of path 1, from 0 to 1. |
| **PATH 2 X** | Gives the X place of path 2, from 0 to 1. |
| **PATH 2 Y** | Gives the Y place of path 2, from 0 to 1. |
| **PATH 2 Z** | Gives the Z place of path 2, from 0 to 1. |
| **PATH 3 X** | Gives the X place of path 3, from 0 to 1. |
| **PATH 3 Y** | Gives the Y place of path 3, from 0 to 1. |
| **PATH 3 Z** | Gives the Z place of path 3, from 0 to 1. |
| **PATH 4 X** | Gives the X place of path 4, from 0 to 1. |
| **PATH 4 Y** | Gives the Y place of path 4, from 0 to 1. |
| **PATH 4 Z** | Gives the Z place of path 4, from 0 to 1. |
| **SLIDE** | Follows where the finger is along the key, from controller 74. It goes from -1 to 1, and 0 is where the finger rests. |
| **BEND** | Follows the bend of the note. An octave up is 1 and an octave down is -1, and it goes on to 4 octaves. It adds the pitch bend of the keyboard and the bend of the finger. |
| **ROD** |  |

## Related topics

- [Modulation](../modulation.md)
- [Wave cubes](../cubes.md)
