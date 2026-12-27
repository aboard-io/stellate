# Section transitions

<!-- reference -->

Lists the transitions, which change the whole mix for a short time to lead into the next section.

A transition takes the sound that is playing and plays it back changed. You place one at the end of a section, and it runs up to the first beat of the next one. **LENGTH** sets how long it is, from a quarter of a bar to 8 bars.

```spl alone
section.transition section=0 mode="STUTTER"
```

```result
song.sections[0].transition: added {"length":"1 BAR","mix":100,"seed":1,"mode":"STUTTER"}
```

Table: section transitions

| Name | Description |
| --- | --- |
| **STUTTER** | Repeats the last piece of the mix. The piece gets shorter over the length, from 1/4 to 1/32, or keeps one size. |
| **SLOWDOWN** | Slows the mix to a stop, and its pitch falls as on a tape machine. |
| **SPEED UP** | Starts the mix from a stop and brings it up to speed as the length ends. |
| **HALF TIME** | Plays the first half of each bar at half speed, an octave lower. |
| **DOUBLE TIME** | Plays the last beat twice in the time of one, an octave higher. |
| **REVERSE** | Plays the last bar backwards. A length under a bar plays the last beat backwards. |
| **SHUFFLE** | Cuts the last bar into sixteenths or eighths and plays them in another order. |
| **SCRATCH** | Moves the sound of the last beat forward and back, one eighth note for each stroke. |
| **GATE** | Cuts the mix on and off in a pattern of sixteen steps. |
| **BUILD** | Repeats a shorter and shorter piece while a high-pass filter takes the bass away. |
| **ECHO OUT** | Cuts the mix and lets its echoes, a dotted eighth apart, fade. |
| **FILTER DROP** | Closes a low-pass filter over the first half and opens it again over the second. |
| **PICKUP** | Repeats the last sixteenth of the bar, each time softer and darker, until the next section starts. |
| **AUTO** | Chains several of the others, one for each bar or beat, and ends on a fill. |
| **CHOPPER** | Cuts the mix into pieces on the grid. Each one plays as it is, repeats, runs backwards, jumps an octave or goes silent. |
| **SPLICER** | Records a bar as it plays and then plays its pieces back in another order. |
| **BRAKE** | Slows the mix to a stop over three quarters of the length and leaves the rest silent. |
| **BOUNCE** | Switches between half speed and double speed, twice. |
| **BACKSPIN** | Scratches for a quarter of the length and then plays backwards. |
| **VAPOUR** | Closes and opens a low-pass filter over the first half and echoes out over the second. |
| **TRIPWIRE** | Cuts the mix on and off for half the length, chops it for a quarter and ends in silence. |
| **RATCHET** | Plays at half speed, then repeats a shrinking piece, then ends on a build of half the length. |
| **TAKEOFF** | Brings the mix up to speed over half the length, doubles the speed and ends in echoes. |
| **BREATH** | Leaves the first half alone, goes silent for a quarter, and then echoes a pickup into the next section. |
| **DROPIFY** | Leaves the groove intact for nine sixteenths of the transition, tightens a filtered roll for five and cuts the last eighth to silence. Use two bars for a one-beat gap. |

## Related topics

- [Arranging a song](../timeline.md)
- [Playing live](../live.md)
- [Ageing and loss](../aging.md)
