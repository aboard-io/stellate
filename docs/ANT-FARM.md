# Ant farm

**Mr Pike, foreman**, has six arms. Five are needed to keep the plan
open. The sixth indicates a tunnel which the men have already dug.
Between two panes of glass in purple earth, very small, interchangeable
ants take sugar to work. Only Pike has a face.

## The works

Open `#lab:ant-farm/in`. Play the song. Tap the great concertina plan
to have it redrawn. Compare with Original. Keep replaces the current
pattern in place, including in the scenes that use it. Undo once to
have the whole old pattern back. Leave without keeping and the men
take the tunnels with them.

| Behind the glass | In the track |
| --- | --- |
| A chamber with its pitch cut into the wall | Up to five lead pitches in the song scale. Higher up is written higher. The lit sign gives the pitches sounding now, including chord following. |
| An ant arrives with a crumb | A note on a pattern step. Its weight, length, timing, expression, words and playing instructions travel with it. |
| Several ants under one plank | A chord. The strongest voice picks the tunnel. Every voice moves the same number of scale degrees. |
| A fork ends in a little heap of earth | A weak attack buried. Its place stays empty. |
| A short cut | Bring a long leap closer using a chamber already on the way. |
| A stack of sugar | One piece per note, larger for louder notes. Stores can send a quieter helping half a beat later, rounded up to the next step. |
| A bright worn trail | The winning bar gets one return. Watch where the ants turn off the old trail and how they get home. |

The seed settles close votes. Change policy to favour a shorter walk,
more hoarding or a longer tea break. Keep the first attack. Count bars
in the song's meter and beats in the track's steps. Leave a tie across
the bar line alone and keep the approach to a slide.

The last full bar can answer an earlier one. Keep the opening, turn
a step up or down in the scale and aim for the tonic at the end.
Stores can fit a softer passing note into the space before it.
The lanes follow their steps. A lane with its own cycle keeps it.
A short last stretch doesn't owe anybody a repeat.

## Minutes, in order of business

1. On picking a favourite, “We asked everyone in this tunnel.”
2. On the return, “We got home by mistake. Put it in the plan.”
3. After a short cut, “We've moved upstairs downstairs.”
4. After burying a note, “That vacancy has been filled in.”
5. Two gaps, “Tea now runs from tea to tea.”
6. A single pitch, “All journeys are now local.”
7. A chord, “One plank. Everyone’s on board.”
8. Unfold another plan, “Destroy all copies of the previous original.”
9. Keep, “Temporary arrangements made permanent.”

## Where it runs

`ants.plan seed=7 preset="stores"` sets the lab's working instructions.
`ants.keep track=5 pattern=0 seed=7 preset="stores"` also works by itself. The other
policies are `short` and `tea`. One pure pass in `ui/os` writes the same
ordinary notes for the room's audition, Keep and a script. The existing
sequencer handles swing, starts, stops, repeats and export. The picture
reads its track step.

Only the live transport hears the plan. Saves, exports, Smart Mix and
Jam use the written pattern. Arming MIDI returns to Original. Choose
Original before recording audio or slicing to a kit. Hiding the room,
loading a song or losing the pattern ends the audition.

No C++ clock, dice on a frame, extra sound,
population figures or permanent colony in the score. Leave drums,
recordings, empty patterns and patterns with active mangles or
variant regions to their own editors.
