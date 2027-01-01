# MIDI setup

<!-- guide -->

Play the selected instrument from a keyboard, split a performance across tracks or turn a real knob to move a fader. Open MIDI setup from **Settings** in the song menu.

## Purpose

Use Keys for notes, Clock for timing and Controllers for knobs and pedals. In the plug-in, the host handles devices and routing.

## Play two tracks

To play bass and piano on different channels in the browser:

1. Turn on **Web MIDI** and allow access.
   The **Keys** tab lists the connected inputs.
2. Leave **Keys by channel** off and choose the piano under **All inputs play**.
   Check that you hear it before you split the channels.
3. Turn on **Keys by channel**.
4. Give the bass and piano different input channels. Set the keyboard to transmit on those channels.
   Each part now plays its own instrument.

The routing choice applies to all inputs. A key zone sends a range of notes to one track. It takes priority over the channel. If notes go to the wrong track, open its instrument tab. Under **All settings**, find **Which keys play it**. Drag the ends of the range. For individual note bends, choose the matching MPE zone and bend range in semitones. Lower uses channel 1 and Upper uses channel 16.

## Teach a knob

Open **Controllers**, select a track and choose **Level** or **Pan**. Press **Learn a controller** and turn the knob. Look for its number under **Learned controllers**. Press **Forget** to remove the assignment.

For another setting, choose **Learn on the page**. Touch a slider and move the controller. Open **Controllers** again and press **Stop learning on the page**.

## Set the tempo source

Under **Clock**, choose **Internal** to lead or **MIDI** to follow another device. Choose a clock input if several devices send timing. To lead an external instrument, choose an **Output port** from A to D. Select the instrument under **Device**. Turn on **Clock out**. Adjust **Offset** in milliseconds if its attack misses the beat.

Track channels and learned controls travel with the song. The clock settings stay on this machine.

## Related topics

- [Playing and recording MIDI](midi.md)
- [Loop a track in Looplab](looper.md#loop-a-track)
