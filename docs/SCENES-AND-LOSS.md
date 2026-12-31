# Scenes and loss

Two things that work with recordings: scenes, which are pictures cut to the song, and Loss, which copies a sound again and again until it wears away.

- [Make a film with scenes](#make-a-film-with-scenes)
- [Copy a sound until it wears away](#copy-a-sound-until-it-wears-away)
- [The five machines](#the-five-machines)
- [How it works](#how-it-works)

## Make a film with scenes

A [scene](../ui/docs/video.md) holds objects and transitions. To put those scenes in a picture track, choose Film for a clip. Other clips can show a camera, a drawing, a photo or a title.

[VideoLab](VIDEOLAB.md) mixes the tracks and adds effects. In Script, `video.track` adds a layer, `video.clip` cuts it to the song and `video.stage` inserts an effect. Set the opacity of the first layer with `video.set address="vid.lab.1.opacity" value=0.5`.

## Copy a sound until it wears away

Loss records a track and then copies the recording, and copies the copy. Alvin Lucier's *I Am Sitting in a Room* works this way.

1. Make a loop in Acid or Pulse, then tap **Wear it out in Loss**. Or open **Loss** in the Library, under Studios.
2. Choose a loop. Under **What to record**, raise one part.
3. Tap **Capture**. It starts at the next bar or beat and stops at the length you set, then plays by itself.
4. Choose a machine and tap **Age the tape**, or set the copying to **Recopy**. Each time round it makes a copy of the last copy.
5. Tap **Freeze this pass** to hold one. **Hear the original** compares them.

**Discard the copies** goes back to the recording. **Loop alone** plays the loop without the song. **Keep as my song** brings the song and its recordings into the Studio. [On a phone](IPHONE.md#try-loss-studio) goes through it step by step.

In SPL:

```spl
loss.send loop=0 track=1 value=100
loss.length loop=0 value="1 bar"
loss.set loop=0 key="medium" value=1
loss.set loop=0 key="speed" value="3.75 ips"
loss.set loop=0 key="copy" value=2
```

### How much of the original do you want?

**Song volume** is how loud the song is under the loops. Start at nothing and bring it up until you hear the first attack against the softened copy. It does not change what is recorded.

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

## How it works

The controls are data in [ui/loss](../ui/loss) and the sound is in the engine.

| Machine | Model |
| --- | --- |
| Digital | [LossMemory.h](../src/stellate88/LossMemory.h) |
| Tape | [TapeCopy.h](../src/stellate88/TapeCopy.h) |
| Room | [RoomCopy.h](../src/stellate88/RoomCopy.h): three pairs of walls, sound at 343 metres a second |
| Film, Disc | [SurfaceCopy.h](../src/stellate88/SurfaceCopy.h) |

They are simple models made for listening, not measurements of real equipment. The same seed gives the same damage. Recordings are 44.1 kHz stereo, and all loops share 30 seconds. [s88loss.cpp](../tests/s88loss.cpp) checks each machine, and [loss-phone.mjs](../tests/browser/loss-phone.mjs) the page.
