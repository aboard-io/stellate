# Switchback

<!-- guide -->

Switchback is a modular cabinet of thirty-two panels in four rows. Six of its slopes can each serve as an envelope, a slow oscillator, an audio oscillator, a divider or a lag. The cables decide which job a slope does.

## Purpose

Use Switchback to build a sound and the sequence that plays it. You can set the time between notes by the height of a track, or play four rows of settings from the keys.

## Making a sound

In the first patch, a slope controls the loudness. It rises while you hold a key and falls when you let go.

To make the note fall away even while you hold the key:

1. Click **Racks** in the browser.
2. Choose *Switchback*.
   The cabinet appears in the instrument tab.
3. Hold a key.
   You hear the wave and the filter change as a car goes around a track.
4. Click **IN A** on **TWO SLOPES 1**.
   You have the end of the cable from **GATE** on **KEYS**.
5. Click **TRIG A** on the same panel.
   The cable now runs from **GATE** to **TRIG A**.
6. Hold a key again.
   The sound rises and falls once.
7. Turn **FALL A** down.
   The next note dies away sooner.

## Patching a slope

A square ring marks a jack for a pulse. A round ring marks one for a voltage. The name of an output stands on a small plate. To run a cable, click the output and then the input, or drag from one to the other.

An output can feed several inputs. Signals at the same input add together. To take out a cable, click its input and then an empty place in the case.

**TWO SLOPES 1**, **TWO SLOPES 2** and **TWO SLOPES 3** each have an A slope and a B slope. The examples use A. Each starts with the slope unpatched.

### An envelope

An envelope is a voltage that changes over the course of a note. To make it open the first of **FOUR GATES** once per note:

1. Connect **GATE** on **KEYS** to **TRIG A**.
2. Connect **OUT A** to **EXP 1** on **FOUR GATES**.
   A sound at **IN 1** rises to full level and falls away at **OUT 1**.

For a note that lasts as long as the key is down, move the cable from **TRIG A** to **IN A**.

### A slow oscillator

To open and close a filter repeatedly:

1. Connect **END A** to **TRIG A** on the same slope.
   Each time the slope finishes falling, it starts rising again.
2. Set **RISE A** to 0.9 seconds and **FALL A** to 1.4 seconds.
3. Connect **OUT A** to **FREQ CV** on **Q FILTER 1**.
   The filter opens slowly and takes longer to close.

### An audio oscillator

To play the slope from the keys:

1. Connect **END A** to its own **TRIG A**.
2. Set **RISE A** and **FALL A** to about 0.00191 seconds each.
   The slope now repeats about 262 times a second.
3. Connect **NOTE** on **KEYS** to **TIME A**.
4. Connect **WAVE A** to **IN 1** on **MIXER**.
   The first channel carries a triangle wave that follows the keys.

### A divider

A slope ignores triggers while it rises and falls. To get one cycle for every two pulses:

1. Connect **PULSE** on **TOUCH** to **TRIG A**.
2. Set **KEYS** on **TOUCH** to 0 and **RATE** to 2 Hz.
3. Set **RISE A** to 0.6 seconds and **FALL A** to 0.1 seconds.
   The second pulse arrives while the slope is rising. The third starts it again.
4. Connect **END A** to **TRIG B**.
   The B slope starts once a second.

### A lag

A lag limits how fast a voltage can change. To make the pitch glide between notes:

1. Connect **NOTE** on **KEYS** to **IN A**.
2. Connect **OUT A** to **TIME B** of a slope patched as an audio oscillator, in place of the direct cable from **NOTE**.
   The pitch glides up at the rate set by **RISE A** and down at the rate set by **FALL A**.

## The ride

**THE RIDE** is a sequencer with eight posts. The sliders **H1** to **H8** set their heights. A pulse at **START** sets the car moving from the first post. It runs fast through dips and slowly over high points.

**HEIGHT** and **SPEED** give voltages. **POST** gives a pulse as the car passes each post. **FALLS** is high all the way downhill. In *Big Dipper*, **POST** goes to **PING** on **Q FILTER 1**. Moving a post changes both the tune and the time between notes.

## Touch

**TOUCH** has sixteen stages of four settings each. With **KEYS** at 0, a clock advances the sequence. With **KEYS** at 1, the key you hold selects the stage.

**ROW A**, **ROW B**, **ROW C** and **ROW D** give the four voltages of that stage. **ALL** gives their sum. **PULSE** is high for the first half of each stage.

## Settings

Table: Settings and jacks of a slope

| Control | Function |
| --- | --- |
| **RISE A**, **FALL A** | Set how long the slope takes to go up and come down. |
| **RISE CV A**, **FALL CV A** | Speed up one part of the cycle by one octave per volt. |
| **TIME A** | Speeds up both parts together by one octave per volt. |
| **OUT A**, **WAVE A** | Give the slope as a control voltage and as a sound centered on zero. |
| **END A** | Stays high while the slope is at rest. |

Table: Settings of the sequencers

| Panel | Control | Function |
| --- | --- | --- |
| **THE RIDE** | **GRAVITY**, **DRAG** | Set how strongly the car accelerates downhill and how quickly it loses speed. |
| **THE RIDE** | **CHAIN** | Pulls the car from the last post to the first. At 0 there is no pull. |
| **THE RIDE** | **PUSH**, **BRAKE** | Push the car either way or hold it still. |
| **TOUCH** | **COUNT**, **RATE** | Set the number of stages and the speed of the internal clock. At 0 Hz it stands still. |
| **TOUCH** | **CLOCK**, **RESET**, **HOLD** | Advance one stage, return to the first or stay at the present stage. |

Table: The other panels by job

| Job | Panels | Function |
| --- | --- | --- |
| Playing | **KEYS** | Gives pitch, gate, the initial strike, its strength and the pressure on the key. |
| Timing | **DIVIDE**, **LOGIC** | Divide a clock by 2, 3, 4, 5 or 8 and combine pulses. |
| Changing a voltage | **SMOOTH STEPPED**, **NOISE**, **LONG ENVELOPE** | Smooth or hold a voltage, supply noise or give an envelope with a delay. |
| Comparing | **COMPARE**, **PEAK TROUGH** | Compare a voltage with a level or pick the highest, middle and lowest of three. |
| Passing notes along | **HAND DOWN**, **NEAREST NOTE** | Pass a voltage down three stages or move it to the nearest note of a scale. |
| Routing | **SWITCHES**, **PROCESSOR** | Switch signals, fade between them or add them in different amounts. |
| Making sound | **TIMBRE OSC 1**, **TIMBRE OSC 2**, **PITCH OSC** | Give two waves whose shape you can change and an oscillator with four waves at once. |
| Changing a wave | **THREE SHAPERS**, **MULTIPLIERS**, **BALANCE** | Round or fold waves, or multiply one sound by another. |
| Filtering | **Q FILTER 1**, **Q FILTER 2**, **SLOPE FILTER**, **TEN BANDS** | Ring when struck, separate a band from the rest or adjust ten fixed bands. |
| Phase and delay | **PHASE**, **BUCKETS** | Move notches through the sound or delay it by up to 85 milliseconds. |
| Level and position | **FOUR GATES**, **PAN**, **MIXER** | Control four levels, place a sound among four speakers or mix four sounds. |

## Presets

Table: Patches of Switchback

| Preset | What to listen for |
| --- | --- |
| Switchback | The car changes the waves and opens the filter. |
| One Slope | Two slopes play nearly in tune and a third plays an octave below. |
| Undertow | Four slopes divide one oscillator into a shifting minor chord. |
| Big Dipper | Two filters ring as the car passes posts and runs downhill. |
| Palm Reader | Sixteen keys give sixteen sounds at one pitch. |
| Three Blind Mice | Three voices play the same line one step apart. |
| Penny Arcade | One clock divided three ways plays a drum pattern of sixty steps. |
| Crooked Stairs | A rising line repeats while the offbeats move. |
| Barker | A bass wave folds further when you strike harder. |
| Ghost Train | Three slow waves change a drone as you hold a low key. |

## Related topics

- [Modular racks](racks.md) covers cables, modules and saving a patch.
- [The Switchback library](ref/lib-switchback.md) builds the cabinet in SPL.
