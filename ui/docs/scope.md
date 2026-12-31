# Oscilloscope

<!-- tutorial -->

See a sound, measure a note and use the moving trace in a film.

## What you make

Put a cello wave on a green tube, measure the pitch with two cursors and send the picture to a second screen.

## Before you start

Use an empty track so the Table can supply its own notes. On a track that already has notes, the instrument plays those instead.

## Find the tube

Open **Bowed wave** in the Table. Press **Play**. Select the green tube and choose **Oscilloscope**. The cord from the cello lets you see its sound. You can unplug it without silencing the cello.

The Table follows the recorded song. Press **Live** on its panel to see a note as you play it by hand. The clip keeps following the song.

You can also choose **Oscilloscope** from a track or bus menu, the mixer menu for the Main strip, or an effect menu. That panel listens live. Close it with Escape. Tab moves between controls and the arrow keys turn a knob one step at a time.

## Count a wave

Choose **Steady wave**. Each square across takes 2 ms. Each square up is 100 mV. A peak of one volt represents full scale in the app.

Turn **Time / div** until you see a few repeats. Turn **Volts / div** down to enlarge a quiet wave.

Choose **Rising** and set **Trigger level** halfway up a rise. The sweep starts where the wave crosses that level. If the wave misses it, **Auto** keeps sweeping.

Press **Hold**, turn **Cursors** on and put the two lines on neighboring crests. Read the time between them and the voltage of each input at both lines.

A repeat every 5 ms means 200 cycles a second. The note name is the nearest note at that rate. Putting the lines two cycles apart gives a reading an octave lower.

For a drum, start with **Snare attack**. Choose **One single hit**. Press **Arm single** before the stroke. The first crossing holds the trace. Choose **Auto** to run again. Try **Long** phosphor to see the last few sweeps fade.

## Compare two sounds

With no cord, A follows the left of the mix and B the right. Pick another source for A and B follows its right side. Pick an effect for A alone to compare the left side before and after processing. **Chop** puts A above B. **A − B** shows the difference. Processing delays can contribute to that difference.

Choose **Left against right** to draw A across and B up. Identical signals give a rising diagonal. Reverse one and it falls. Pick a second instrument for B to draw one against the other. Use the time view for cursor measurements.

## Put the tube in a film

Choose the Table scope as a clip in the monitor, the video synth’s **In**, the Visual Lab or a film scene. A scope in slot 2 is called `scope:2`. The first picture can take a moment while the song plays through a measuring pass. Playback and film export use 25 pictures a second.

## Where to go next

- [Video synth](video-synth.md) explains how to change the picture.
- [Video](video.md) covers scenes and film clips.
