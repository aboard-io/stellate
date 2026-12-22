# Scenes and loss

Two parts of the full machine that work with recordings: scenes, which are pictures cut to the song, and Loss, which copies a sound again and again until it wears away. They are on the VIDEO and LOOPER pages. Loss is also a [phone app](IPHONE.md#try-loss-studio). In the Studio, pictures play on the VIDEO row and open from the Library.

- [Make a film with scenes](#make-a-film-with-scenes)
- [Broadcast playlist](#broadcast-playlist)
- [Copy a sound until it wears away](#copy-a-sound-until-it-wears-away)
- [The five machines](#the-five-machines)
- [How it works](#how-it-works)

## Make a film with scenes

A **scene** is a picture that can play. A **clip** is one appearance of a scene. A **layer** holds clips, and there are four. A scene can be a painting, a moving drawing, a solid shape, a photograph, a title or [an SPL picture](../ui/docs/spl-pictures.md).

| To | Do this |
| --- | --- |
| Try a picture | Stop the song, open Scenes and choose one. It goes round silently until you place it |
| Put it in the film | Select a layer in Sequence, press the ruler where it should start, then Scene at Bar |
| Move a cut | Drag the edge between two clips |
| Fade between two | Drag the amber tab above the cut, then choose Dissolve or Wipe on the clip that comes in |
| Change every appearance | Select the clip, Edit Scene |
| Change only this one | Make Independent first. It gets its own drawing and colours |
| Play it differently | [Mangle](#change-how-a-clip-plays) |
| Hide or fade a layer | The eye, and Opacity under the timeline |

A clip with nothing chosen shows the layer's own picture, called Layer Default. A painting holds 64 frames. A song holds 8,000 cuts and other events, over 1,000 bars.

The amber bars on a layer mean the chip has more to draw than it can. Stop and use Cache Preview to see the finished picture for up to four seconds.

### Change how a clip plays

Mangle changes the clip you picked and no other: its speed, a loop inside it, backwards, mirrored, closer, or moving colours. Compare Before and After, then Apply. Each Pass changes it every time round: Bounce goes forward and back, Advance starts a sixteenth later, Trade Sides swaps left and right.

Save Variation makes a new scene of the result. In SPL it is [`vid.mangle`](../ui/docs/spl-pictures.md#change-one-clip).

## Broadcast playlist

For a show that repeats for hours without a song, open More, Broadcast Playlist.

1. Press **+** and pick a scene, or one of the machine's own pictures.
2. Add words, a clock or the weather, which is made up. Choose music, a length and a wipe.
3. Choose how often it comes round. Skip leaves it for later.
4. On Air starts, and Off Air goes back to your song.

A playlist keeps copies. If you change a painting, pick it again. The list is kept in this browser and not in the song. If it says Unsaved Playlist, the browser is full: take out a long entry.

## Copy a sound until it wears away

Loss records a track and then copies the recording, and copies the copy. Alvin Lucier's *I Am Sitting in a Room* works this way.

1. Open Looper, Loss Studio, and choose a loop.
2. Raise one track under Tracks. That is what it will record.
3. Play the song and press the red button. It starts at the next bar and stops at the length you set.
4. Choose a machine and press **Recopy**. Each time round it makes a copy of the last copy.
5. Press **Freeze** to hold one, and compare Original, First and Latest. Match plays them equally loud.

**Reset** goes back to the recording. **Once** makes a single copy. **Solo** plays the loop alone. **Stop All** stops the loops and leaves the song playing. The song keeps the original, the first copy and the latest.

In SPL:

```spl
loss.send k=0 t=1 value=100
loss.length k=0 value="1 bar"
loss.set k=0 key="medium" value=1
loss.set k=0 key="speed" value="3.75 ips"
loss.set k=0 key="copy" value=2
```

### How much of the original do you want?

**Song** at the top of the page is how loud the song is under the loops. Start at nothing and bring it up until you hear the first attack against the softened copy. It does not change what is recorded.

## The five machines

Record something short with a sharp attack: a door latch, a pencil tap, a spoken T.

| Machine | Try | Listen for |
| --- | --- | --- |
| **Digital** | 12 kHz, 12 bit, Linear. Ten copies | Where the edge of the sound went. At Native and 16 bit nothing changes, however many copies |
| **Tape** | Dropouts 50%, hiss and wow off | The same dip in the same place each time. Hiss is new on every copy. Ferric at 3.75 ips loses more than Metal at 15 |
| **Room** | Length 2.5 m, Reflections 60%, Damping hard. Six copies | A few low notes that ring, from 68.6 Hz up. Twice the length, half the pitch |
| **Film** | Slit from Point to 160 us | A wide slit blurs the attack. Dust stays where it is, and grain changes |
| **Disc** | 45 rpm, Scratch 30%, Crackle off | A click every 1.33 seconds, and every 1.8 at 33 1/3. Pre-echo is the next groove, heard one turn early |

Each loop has its own slow wave. Set it to Feedback, 40% and 3 beats on a loop of 4 beats, and each copy is worn at a different place. Freeze holds the sound and the wave goes on.

For a film, choose Latest, leave the loop playing and render as usual.

## How it works

The controls are data in [ui/loss](../ui/loss) and the sound is in the engine.

| Machine | Model |
| --- | --- |
| Digital | [LossMemory.h](../src/stellate88/LossMemory.h) |
| Tape | [TapeCopy.h](../src/stellate88/TapeCopy.h) |
| Room | [RoomCopy.h](../src/stellate88/RoomCopy.h): three pairs of walls, sound at 343 metres a second |
| Film, Disc | [SurfaceCopy.h](../src/stellate88/SurfaceCopy.h) |

They are simple models made for listening, not measurements of real equipment. The same seed gives the same damage. Recordings are 44.1 kHz stereo, and all loops share 30 seconds. [s88loss.cpp](../tests/s88loss.cpp) checks each machine, and [looper.js](../tests/ui/looper.js) the page.
