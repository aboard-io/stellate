# MIDI
<!-- guide -->

MIDI is a standard way for musical instruments and programs to send notes, controls and tempo to each other. The full machine reads MIDI from keyboards and other programs, and sends it to them.

## Purpose

Use MIDI to play STELLATE from a keyboard, or to give parts of a keyboard to different tracks. You can also play another instrument from a song, or keep two machines in time.

MIDI is in the full machine only, which is the page `machine.html` at the address of the Studio. The Studio has no MIDI. To play without a MIDI keyboard, use the keys on the screen or the computer keyboard: see [The Studio window](studio-window.md).

## What you need

The browser must have Web MIDI. Chrome, Edge and Firefox have it, and Safari does not. When the browser has no MIDI, the full machine says **No MIDI here**. Connect the instrument before you open the page, or at any time after.

A MIDI message has a channel, which is a number from 1 to 16. A keyboard sends on one channel, often channel 1. The channel decides which track plays.

## The MIDI page

To open the MIDI page:

1. Click **MIX** in the full machine.
2. Click **ALL TABS** at the bottom of the window.
   The tabs change to five large ones, and small buttons appear to the right of them.
3. Click **MIDI** among the small buttons.
   The page opens. It has three parts: **ZONES**, **OUT** and **CLOCK**.

The button that said **ALL TABS** now says **5-LENS**. Click it to have the other tabs again.

![The zones: 1 the keys of each zone, 2 learns a key, 3 the channels of the tracks, 4 switches MIDI on, 5 adds a zone](img/midi-zones.png)

## Playing from a keyboard

To play a track from a MIDI keyboard:

1. Connect the keyboard to the computer.
2. Open the MIDI page.
3. Click **WEB MIDI**.
   The browser asks for permission.
4. Allow it.
   The machine says that MIDI keyboards play now. It does this by itself the next time.
5. Set a track under **TRACKS ON MIDI CHANNELS** to the channel of the keyboard.
   The keyboard plays that track.

Track 1 is on channel 1 at first, track 2 on channel 2, and so on. When no track is on the channel of a message, the selected track plays. To make the keyboard follow the selected track, set to **OFF** the track that is on its channel.

On a drum track, the keys play the pads.

## Splitting the keyboard

A zone is a range of keys that plays one track. Two zones side by side make a split, and two that overlap make a layer. When a song has zones, they decide first. A track also hears the notes on its channel that no zone takes.

To play the bass with the left hand and another track with the right:

1. Select the bass track.
2. Open the MIDI page and click **ADD ZONE**.
   The first zone covers the whole keyboard.
3. Select the other track.
4. Click **ADD ZONE**.
   The keyboard is split at middle C, and the second zone has the upper half.
5. Click the button beside **HIGH** in the first row.
6. Press the highest key that the left hand needs.
   The zone ends at that key.

Table: The columns of a zone

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TRACK** | The tracks | The selected track | Chooses what the zone plays. |
| **LOW** | C-1 to G9 | C-1 | Sets the lowest key. The button beside it reads the next key that you press. |
| **HIGH** | C-1 to G9 | G9 | Sets the highest key. The button beside it reads the next key that you press. |
| **CHANNEL** | **ALL**, 1 to 16 | **ALL** | Chooses which channel the zone hears. |
| **TRANSPOSE** | -48 to 48 semitones | 0 | Moves the notes up or down. |
| **VEL LOW** | 1 to 127 | 1 | Leaves out notes that are softer. |
| **VEL HIGH** | 1 to 127 | 127 | Leaves out notes that are louder. |
| **PEDAL** | Button | On | Lets the pedals work in the zone. |
| **THRU** | **OFF**, A to D | **OFF** | Sends what you play to a port as well. |

On a drum track, the lowest key of the zone plays the first pad, and the keys above it play the next ones.

## Playing another instrument

A port is one instrument or program that the machine sends to. There are four, A to D.

![The outputs: 1 the part for output, 2 the device of a port, 3 its offset, 4 sends the clock, 5 the port of a track, 6 its channel, 7 plays the track here too, 8 switches MIDI on](img/midi-out.png)

To send a track to another instrument:

1. Click **WEB MIDI** if MIDI is off.
2. Click **OUT**.
3. Choose the instrument beside **A**.
4. Choose **A** under the name of the track.
5. Set the channel under it to the channel of the instrument.
6. Start the song.
   The instrument plays the notes of the track.
7. Click the blue button under the channel if you want to hear only the instrument.
   The button goes dark, and the track makes no sound here.

Table: The controls for output

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **DEVICE** | **NONE**, the devices | **NONE** | Chooses what the port sends to. |
| **OFFSET MS** | -100 to 200 | 0 | Sends earlier or later, in thousandths of a second. |
| **CLOCK** | Button | Off | Sends the tempo and the start and stop to the port. |
| Port of a track | **OFF**, A to D | **OFF** | Chooses where the track sends. |
| Channel of a track | 1 to 16 | The number of the track | Chooses the channel that it sends on. |
| The blue button | Button | On | Plays the track in the machine as well. |

If the other instrument sounds late, set **OFFSET MS** below 0. If it sounds early, set it above 0.

## Playing in time with another machine

The MIDI clock is a message that is sent 24 times in a beat. One machine sends it and the others follow.

To make another machine follow STELLATE:

1. Click **OUT**.
2. Choose the machine as the device of a port.
3. Click **CLOCK** in the same row.
   The machine starts, stops and keeps time with the song.

To make STELLATE follow another machine:

1. Click **CLOCK** at the top of the page.
2. Choose **MIDI** for **SOURCE**.
3. Choose the other machine for **INPUT**, or leave **ANY**.
4. Start the other machine.
   The song starts, and the lamp beside **LOCK** lights when the tempo is steady.

If the clock stops coming, the machine goes on alone after half a second. To use the tempo of the song again, set **SOURCE** to **INTERNAL**.

## Messages that are read

Table: MIDI in

| Message | What it does |
| --- | --- |
| Note on, note off | Plays and ends a note. The speed of the release is read too. |
| Channel pressure, key pressure | Moves what the sound gives to pressure: see [Modulation](modulation.md). |
| Pitch bend | Bends the notes up to 2 semitones. |
| Program change | Loads a General MIDI sound on the track. |
| Controller 1 | Moves the modulation wheel. |
| Controllers 5 and 65 | Set the time of the glide, and switch it on or off. |
| Controller 64 | Holds the notes. A half pedal holds them for less time. |
| Controller 66 | Holds only the notes that are down. |
| Controller 67 | Plays more softly. |
| Controllers 120, 121 and 123 | Stop the sound, reset the controls, and end the notes. |
| Clock, start, continue, stop, position | Move the song, when **SOURCE** is **MIDI**. |
| System exclusive | Loads FM voices, in the format of six-operator FM instruments. |

Other controllers are not read, and there is no way to give a controller to a knob. The looper is the one exception: it can learn a foot switch. See [Playing live](live.md) and [`loop.learn`](ref/cmd-loop.md#loop-learn).

## Messages that are sent

Table: MIDI out

| Message | When |
| --- | --- |
| Note on, note off | For each note of a track with a port, after its mangles. |
| Notes 36 to 43 | For the pads of a drum track, in order. |
| Pitch bend, pressure, controller 1 | When you play or a lane moves them. |
| Controller 7 | For a lane of the level. |
| Controller 10 | For a lane of the pan. |
| Controllers 71, 74 and 75 | For lanes of the resonance, the cutoff and the decay. |
| Controllers 91, 93 and 94 | For lanes of the sends C, B and A. |
| Clock, start, continue, stop, position | For a port with **CLOCK** on. |

## In SPL

A script can set zones, ports and channels. It cannot send a single message. This script gives keys up to B3 to track 1 and the rest to track 2, and puts track 3 on port A, channel 5. It runs in the console of the full machine.

```spl alone
use "songs"
song.init
zone.add
zone.track value=1 z=0
zone.hi value=59 z=0
zone.add
zone.track value=2 z=1
zone.lo value=60 z=1
track.midiPort t=3 value=1
track.midiOutCh t=3 value=5
for z in song.zones
  say z
end
```

[Commands for tracks, groups and zones](ref/cmd-track.md) lists the commands that start with `midi`, `track.midi` and `zone`.

## Notes

- The zones, ports and channels are saved with the song. The devices are saved in the browser, because another computer has other devices.
- The browser sends MIDI a moment before the sound, so that both arrive together.
- To make a MIDI file, record what the machine sends in another program.

## Related topics

- [Playing live](live.md) for the looper and playing over a song
- [Recording](recording.md) for keeping what you play
- [Modulation](modulation.md) for pressure, the wheel and velocity
- [Exporting](exporting.md) for the other ways out
