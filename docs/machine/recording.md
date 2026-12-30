# Recording, MIDI and the looper

Use an AUDIO track to record and arrange a performance, a loop to overdub while playing, or MIDI to drive another instrument.

- [Record a take](#442-recording) with a count-in and a sample-accurate stop.
- [Edit clips](#441-takes-and-clips) without changing the original recording.
- [Send notes and synchronize clocks](#60-midi-out-and-the-clock) with other machines.
- [Overdub a loop](#61-the-looper) and keep it as a recording.

## 44. The AUDIO track and the recorder

Choose AUDIO when a track should play recordings. POLY, MONO and DRUMS play notes. An AUDIO track rejects incoming notes but keeps its patterns silent, so you can switch back without losing them.

[Audio.cpp](../../src/stellate88/Audio.cpp) manages the store and readers. [TakeEdit.cpp](../../src/stellate88/TakeEdit.cpp) and [Stretch.cpp](../../src/stellate88/Stretch.cpp) implement edits. [Warp.cpp](../../src/stellate88/Warp.cpp) plays the clips. The Studio exposes these operations through [audio commands](../../ui/os/app/audio.js).

### 44.1 Takes and clips

A **take** holds the samples. Recording uses the engine’s sample rate. Importing a file preserves its original rate. The Studio assigns each take a media number and stores it separately from the tracks. See [take storage](#4412-how-a-take-is-kept).

A **clip** places a range of that take on a track. Each track can hold up to 256 entries in `clips`. The start position uses musical time, while the source range and fades use audio frames.

| Field | Range | Default | Meaning |
| --- | --- | --- | --- |
| `media` | 1 and up | required | the take's number |
| `at` | 0 to 1,048,576 | 0 | where it starts, in sixteenths. Bar 2 is 16 |
| `from`, `len` | frames | 0, 0 | which part of the take plays. `len` 0 plays to the end |
| `loops` | 1 to 64 | 1 | how many times it plays in a row |
| `fadeIn`, `fadeOut` | frames | 0, 0 | fades over the whole run of loops |
| `gain` | -60 to 24 dB | 0 | level |
| `lock` | 0 or 1 | 1 | 1 keeps the clip on its bars at any tempo. 0 plays it at its own speed |
| `bpm` | 20 to 300 | 120 | the tempo it was played at |
| `pitch` | -48 to 48 semitones | 0 | transposes it, in time. A fraction is allowed |
| `rev`, `mute` | 0 or 1 | 0 | plays it backwards; silences it |
| `curve` | 0, 1, 2 | 0 | the fades: smooth, equal power, straight |
| `mode` | BEATS, TONES, TEXTURE, FULL, REPITCH | FULL | how it is fitted to the tempo ([44.9](#449-the-studios-clip-page-and-warping)) |
| `formantKeep`, `formant` | 0 or 1, −12 to 12 semitones | 0, 0 | in FULL, keep the spectral envelope while transposing, or move it by the chosen amount |
| `loopXfade` | 0 to 48,000 frames | 0 | length of the two ramps at each loop join. Exposed joins have a minimum of 2 ms |
| `cuts` | up to 4096 source frames | none | internal joins made by the take editor. Playback softens them without writing the recording |
| `grain`, `flux` | 10 to 500 ms, 0 to 100 | 100, 25 | for TEXTURE |
| `marks` | up to 4096 `[frame, sixteenths]` | none | markers |
| `hits` | up to 20,000 frames | none | its attacks |
| `sung` | up to 20,000 notes | none | [pitch, timing and voice edits](../PITCH.md#what-is-kept) in frames of the take |

Clips may overlap, and then they add. The clip's sound goes through the track's inserts, EQ, sends and fader like any other sound.

A clip at its own tempo and pitch comes out sample for sample as it was recorded, times its gain, when the take is at the engine's rate. That holds under a tempo curve too, if the tempo is the clip's own for as long as the clip lasts. A locked clip at another tempo is stretched, and its pitch does not change.

### 44.2 Recording

Choose the start bar, an optional stop bar and the number of count-in bars. The transport starts with the click. Recording starts and stops on the exact samples of the selected bars. With no stop bar, press **Stop** to finish. The maximum duration is one hour, subject to available memory.

The new take appears on the track as a single clip. Undo once to remove it. To compensate for what you hear late while playing along, the recorder shifts the input earlier by the [monitoring delay](#615-delay-monitoring-and-saving).

| Where the machine runs | The input |
| --- | --- |
| browser | the microphone, after you allow it |
| standalone app | the first two inputs of the audio device |
| plugin | an optional stereo input, off until you route something to it |

**Hear yourself** routes the input through the audio track. **Off** silences the input. **Auto** monitors an armed track while stopped. **In** also monitors during playback. Use headphones. The looper has a separate monitor. The standalone app reads the device’s round-trip latency. The count ends on the nearest sample, including when a beat ends inside a processing block.

### 44.3 Import

The engine reads WAV (8, 16, 24 or 32 bits, and floating point) and AIFF. The browser and the plugin decode other formats, such as MP3 and FLAC, and hand the engine the samples. A mono file becomes two equal channels. A file with more than two keeps the first two. A file keeps its own rate, and is read at the engine's as it plays.

You can also drop a file on the Studio's clip page ([44.9](#449-the-studios-clip-page-and-warping)).

### 44.4 Memory

Takes have a room of their own: 1 GB, 8 bytes a frame, which is 46 minutes at 48 kHz. They do not count against the song's RAM ([section 22](song.md#22-the-budget) in [the song](song.md)). When there is no room, a recording, an import or an edit is refused. `budget` answers `takes`, with `used` and `room` in bytes.

Takes are saved inside the song file.

### 44.5 The editor

Select part of a take, then choose a tool.

| Tool | What it does |
| --- | --- |
| CUT, COPY, PASTE | as in a text editor |
| SILENCE | clears the part |
| REVERSE | turns it backwards |
| NORMALISE | raises its peak to 0.1 dB under full scale |
| FADE IN, FADE OUT | fades across the part |
| GAIN | changes its level by the decibels you set. Nothing is cut off past full scale |
| CROP | keeps only the part |
| EFFECT | runs one of the track's inserts, or its EQ, over the part and keeps the result |
| STRETCH | makes it many times longer at the same pitch, up to twenty minutes on the screen. The window is 1,024 to 65,536 frames |

Every edit makes a new take and points the clip at it. The old take is kept while the song or its undo list needs it. UNDO brings back the exact bytes.

TRIM is different: it changes which part of the take the clip plays, and makes no new take.

### 44.6 SMART MIX

SMART MIX measures an AUDIO track by playing its clips. It does not estimate it from notes, as it does for other tracks. It guesses the track's role from its name: VOX is a voice, and LOOP is drums. You can set the role yourself. See [the mix](mix.md).

### 44.7 The engine's calls

| Call | What it does |
| --- | --- |
| `audioImport`, `audioImportPcm` | adds a file, or samples already decoded |
| `audioList`, `audioPeaks`, `audioPcm` | lists the takes, gives the lines of a waveform, gives the samples (float for a take, 16-bit for a cube) |
| `audioPut` | puts back a take or a cube under its number. A take is `{name, bpm, rate}` and float samples, with `open` and `more` when it arrives in pieces |
| `audioEdit`, `audioClipboard` | runs a tool from 44.5, and says how much the clipboard holds |
| `audioRecord`, `audioRecStop` | starts and stops recording |
| `audioGc` | forgets the takes that are not on a list |
| `audioHash` | a checksum, for the tests |
| `sungFind` | finds notes and a pitch curve in one voice or instrument. Pass `{media, from, len}` in take frames. A length of zero runs to the end |
| `sungState` | returns `{ready, making}`. The second field lists the take numbers still being fixed |

A clip with sung edits plays a second take of the same length. Only the parts touched by edits cost extra room.
During a live edit the old sound plays until the replacement is ready. An offline render waits for the new sound.
The recording and its checksum stay the same. The analysis curve stays out of the song.

The commands a script or a button uses are `audio.*`. List them with `node tools/spl.js --commands audio.`

### 44.8 Bounce

**Bounce** prints the clip or selection in front of you. In the track menu it prints the track. **Bounce song** saves the master. Open **Bounce options** to change the destination or sound. Enter positions as bar.beat, starting at 1.1. Keep working while the progress bar runs. **Cancel** leaves the song alone. Each choice runs [the same command](../../ui/os/app/bounce.js). The track and clip numbers start at zero. A selection starts at `from` and stops just before `end`, in sixteenths from the beginning of the song.

```spl
bounce.run what="selection" track=2 from=128 end=256 tap="postFx" sends=false tail="auto" to="inPlace"
bounce.unbounce track=2
bounce.run what="clip" track=2 clip=0 tap="raw" tail="none" to="newTrack"
bounce.run what="group" bus=0 sends=true tail="wrap" to="sampler" name="Break"
sample.chop how="8 PARTS"
bounce.run what="song" tap="master" tail="fixed" seconds=2 to="file" format="24" stems=true
```

| Choice | What it does |
| --- | --- |
| `what` | `clip` plays just that clip. `selection` takes part of a track. `track`, `group` and `song` default to the whole song. A group is a bus and the tracks routed to it. |
| `tap` | `raw` takes the input of the track or bus effects. `postFx` includes the effects and EQ. `postFader` includes level and pan. `master` includes master processing. Turn on `sends` to include returns. For a song the default is the master with returns. |
| `tail` | `none` crops continuing playback. `fixed` adds `seconds` or `bars`. `auto` waits for half a second below −90 dBFS, longer for effects with long gaps. `wrap` adds the tail to the beginning, repeating as needed, and softens the seam. The automatic limit is 30 seconds. Set `maxTail` to change it. |
| `to` | `inPlace` keeps a way back. `newTrack` adds an audio track and leaves the source playing unless `mute=true`. `sampler` selects a new stereo sample and sets loop points on a wrapped render. `file` saves stereo WAV at `16`, `24` or `32f`. Set `stems=true` on a song master for a ZIP with stems. |

A dry clip or audio selection bounced in place replaces the selected material. Its recording stays in the song. An in-place selection with effects replaces only that interval. The instrument and effects keep running, so a held note continues after the end. The printed selection ends there too. Choose **New track** to let a tail ring past the selection. For a single track with sends, choose **After fader** or **Master**. Other in-place jobs add a track and mute the source clip or tracks. A post-effects track print keeps its level, pan, mixer automation and unprinted sends live. A master print played in the song goes through the master again.

Undo the change once or use **Unbounce** on either track after reopening. The song keeps the source clips, comp choices and mixer links. Keep the source track in the song. Files and sampler imports are separate assets. A stereo bounce to **Sampler** keeps the balance between channels and uses up to 48 kHz. If the whole print cannot fit, Sampler refuses it. **Cancel** returns to the tab that opened the options.

`track.freeze` keeps the instrument editable behind the recording. `track.bounceInPlace` takes an optional pair of inclusive bar numbers starting at 1. `track.capture` on an audio track prints a new track, starting at the given zero-based bar. On an instrument it keeps the recent notes. `sample.resample` defaults to the first two bars. `clip.consolidate` joins an audio selection before track effects. `comp.flatten` plays the chosen lanes through the clip engine and replaces them with one recording.

### Editing a recording

Select the recording and open **Clip**. On a phone tap the chosen clip again. In **Recording**, the Record button, input meter and **Hear yourself** monitor come first. The same editor sits below the controls. A tap in the small overview jumps to another clip or centers the zoom. Drag across the stereo wave to select. Tap once to place the cursor. **Fit** fills the view with the selection, or with the entire clip when nothing is selected. **Samples** goes straight to individual frames. Use **Pan** to scroll by touch. **Spectrum** shows the frequencies under the wave.

- **Edit** snaps to beats, a nearby zero crossing or the nearest attack. Use the arrow keys for individual frames, Shift to extend, S to split and the usual select all, cut, copy and paste keys. Space previews up to 30 seconds of the original stereo recording. Escape stops the preview. Hold Alt while dragging to slip the source under a stationary clip.
- **Fade** responds to both directions. Drag inward to lengthen a fade and vertically to bend it. Use **Crossfade** on two clips that meet or overlap. **Loop blend** is in milliseconds. **Gain** draws a line in dB. Tap for a point, then drag it. Normalize the clip to a peak or to integrated loudness.
- **Warp** adds a pin where you tap. Drag the pin to change its beat. The grid follows. In FULL, pitch and formant can move separately in semitones. **Tune notes** opens the sung notes. **Wave** returns to the recording.
- **Chop** finds attacks or cuts on the grid. Drag sensitivity, tap to add a cut, drag it to move it, or select it and press Delete. Tap pads or play A S D F and the keys to their right with the wave in focus. **Clips** splits in time. **Sampler** maps up to 32 slices from C4. **Drum pads** maps up to 16. Both create a track with the rhythm of the recording. **Best 16** keeps the start and the 15 loudest other attacks, in order. **Groove** shows the cuts it uses to transfer timing and accents to matching steps in every pattern of a note track. Without cuts it previews detected attacks and leaves the source unchanged. Choose the destination, set **Amount** from 0 to 100 percent, then **Apply**. One undo restores the notes. **New track** keeps the groove as a muted drum pattern.

All these edits leave the original take intact. A selection in `clip.range` counts playback frames from the start of one pass. The end is exclusive. Gain points, pins and slice markers use absolute frames of the take. Marker numbers start at zero. Each example below is a separate edit.

```spl
clip.range track=2 clip=0 action="copy" from=1000 end=4800
clip.range track=2 clip=0 action="paste" from=9600
clip.range track=2 clip=0 action="silence" from=240 end=960
clip.set track=2 clip=0 set={fadeIn:720,curveIn:0.3,pitch:2,formant:-1}
clip.gainEnv track=2 clip=0 points=[[0,0],[2400,-6],[4800,0]]
clip.normalize track=2 clip=0 mode="LUFS" target=-14 truePeak=-1
clip.mark track=2 clip=0 frame=6000 anchor=true
clip.markMove track=2 clip=0 marker=1 at=4
clip.transfer track=2 clip=0 dest=3 at=16 copy=true
clip.slice track=2 clip=0 by="transients" sensitivity=65 best=16
clip.slice track=2 clip=0 to="groove" dest=1 amount=60
clip.slice track=2 clip=0 points=[6000,12000] to="kit"
clip.slice track=2 clip=0 by="grid" grid=2 to="sampler"
```

### 44.9 The Studio's clip page, and warping

Open **Recording** to add a file or record a take. PCM WAV files keep their own sample rate. The browser decodes other formats. For long WAV files, the page reads and saves 65,536 stereo frames at a time. The engine requests parts from browser storage as the transport advances. A bounce reads the same parts and stores its result as a new take.

In **Clip**, drag the current clip in the overview to move it on the song. In **Edit**, select the part to keep and press **Trim**. Open **More** to duplicate, mute or remove a clip. Use **Warp** to fit a recording to the song.

The commands `clip.*` and `comp.*` make the same edits from the REPL and from SPL.

A clip that follows the song's tempo is warped. `bpm` is its own tempo. Markers (`marks`) tie a frame of the take to a sixteenth of it, and what is between two markers is stretched evenly. **Transpose** changes the pitch, in semitones and fractions of one, and leaves the time alone.

| `mode` | For | How |
| --- | --- | --- |
| `BEATS` | drums | slices at the attacks (`hits`), each played at its own speed |
| `TONES` | one voice or instrument | overlapping pieces, each moved to where it matches what came before |
| `TEXTURE` | noise, pads | grains. `grain` is their length in ms, `flux` their scatter |
| `FULL` | anything, and a whole mix | a phase vocoder with its phases locked to the peaks, begun again at each attack |
| `REPITCH` | tape | speed and pitch together |

**Tape speed** (`clip.speed`) plays a clip as a tape machine does at another speed: at half speed it is twice as long and an octave lower, at double speed half as long and an octave higher. It goes from a sixteenth of the speed to 16 times it, and makes the clip `REPITCH`. Backwards, loops, trims and fades stay as they are.

`FULL` is what a clip has when it says nothing. `BEATS` and `FULL` want the attacks, so opening **Warp** starts analysis if they are missing. For short resident recordings the engine also detects isolated attacks after silence. The playback code is in `Warp.cpp`. The edits are pure functions in `ui/os/doc/clips.js`.

### 44.10 What a recording says of itself

**Find attacks** and **Find its tempo** listen in a worker (`ui/clip-analysis.js`), to the first twenty minutes. The tempo comes with the first downbeat, which goes on a bar. If it finds half or double the tempo, set the BPM with `clip.set`. **Straighten** puts a marker on each attack and moves it to the grid, all the way or part of it.

Find attacks before stretching drums in FULL. An unmarked attack can spread into the preceding sound. The analysis keeps a steady tempo and the first downbeat in `here.detected` for the next command. Use `here.takes` to look up recording IDs and `here.comps[track][index]` for a comp ID.

```spl
clip.detect track=0 clip=0 what="all"
clip.fit track=0 clip=0 bpm=here.detected.bpm down=here.detected.down
clip.straighten track=0 clip=0 grid=1 amount=75
clip.set track=0 clip=0 set={mode:"FULL",pitch:5,formantKeep:1,formant:-0.5,loops:4,loopXfade:480}
```

### 44.11 Takes round a loop, and comps

In **Recording**, set the starting bar, choose a loop length under **Takes**, then press Record. Each time round is a lane. Drag across a lane to use that part of it.

A comp is data on the track (`track.comps`): lanes, each a take and a frame to begin at, and parts, each a lane and the sixteenth it begins. The takes are never changed. Its clips are made from it, with an equal-power crossfade at each join, and carry `comp` so that they are edited through the lanes. **Hear it alone** plays one lane. **Flatten** makes one new take of the comp.

### 44.12 How a take is kept

Recordings use 32-bit floating-point samples. [Take.h](../../src/stellate88/Take.h) defines how a take grows without copying previous audio.

```include
cpp-stellate88-take#s88take
```

The editor writes a new take one part at a time. When a paste crosses sample rates, the windowed sinc converter keeps the 1 kHz test signal’s error below −80 dB. The looper plays from its own 16-bit buffers and saves the same samples it plays.

The browser keeps takes in IndexedDB (`ui/takes.js`), and a saved song file carries them, up to 300 MB.

In the browser, a take longer than 5.5 seconds stays in that storage, and the engine has a few seconds of it at a time ([Long recordings](../ARCHITECTURE.md#long-recordings)).

See the tests for [clips in the engine](../../tests/s88clips.cpp), [audio storage](../../tests/s88audio.cpp), [clip commands](../../tests/clips.test.mjs) and [clip visibility at different zoom levels](../../tests/browser/map-clips.mjs).

## 60. MIDI out and the clock

Send a track’s notes to an external instrument or synchronize two transports. Choose one device to send the clock and let the other follow it.

### 60.1 A track's notes out

What goes out is what the track plays, after mangles and chords. A drum pad goes out as note 36 plus the pad's number.

| Field on a track | Range | Default | Meaning |
| --- | --- | --- | --- |
| `midiPort` | 0 to 4 | 0 | 0 is off. 1 to 4 are ports A to D |
| `midiOutCh` | 1 to 16 | the track's number | the channel |
| `midiLocal` | 0 or 1 | 1 | 0 silences the machine's own sound for the track |

Bend, pressure and the mod wheel are sent too. So are the automation lanes that have a usual controller number:

| Lane | Controller |
| --- | --- |
| LEVEL | 7 |
| PAN | 10 |
| RES | 71 |
| CUTOFF | 74 |
| DECAY | 75 |
| SEND C | 91 |
| SEND B | 93 |
| SEND A | 94 |

STOP and ALL OFF release every note that was sent. The engine writes the events of each audio block in order, in `src/stellate88/MidiOut.cpp`.

### 60.2 The clock out

A port can carry MIDI clock: 24 ticks a beat, following the tempo. Playing from the top sends a start. Playing from elsewhere sends the position and a continue. A jump sends a stop, the new position and a continue.

### 60.3 Where the events go

| Where the machine runs | Where MIDI goes |
| --- | --- |
| plugin | the plugin's MIDI output, all ports together. The host sorts them by channel |
| browser | the devices you choose, through Web MIDI. The choice is kept in the browser under `s88.midi` |

Each port has an offset in milliseconds, to line up a slow or early instrument. In the plugin a negative offset delays everything else, including the audio, and the plugin reports that delay to the host.

### 60.4 The clock in

The machine follows one of three clocks: INTERNAL, which is its own, MIDI, or HOST in a plugin.

For MIDI, it fits a straight line through the last beat of ticks and takes the tempo from that, so uneven ticks do little harm. It leans at most 4% faster or slower to catch up. If it is a whole sixteenth away, it jumps. If no tick comes for half a second, it stops following. The same method is written twice: `ui/clockin.js` for the browser and `src/stellate88/ClockIn.h` for C++.

A plugin does not follow MIDI clock. It follows the host.

### 60.5 Where it is set

See [key zones](singing-and-samples.md#59-key-zones) for the ranges of notes. [MIDI](../../ui/docs/midi.md) in the manual says what else it sets and what it does not play. The rest are commands: `midi.*`, `track.midiCh` and the clock's.

A zone can also send its keys straight out on a port as you play them (`thru`, 0 for off or 1 to 4).

Tests: `tests/s88midiout.cpp`, `tests/clockin.test.mjs`, `tests/midi.test.mjs`.

## 61. The looper

Record a phrase, then play another part while it repeats in time. [Looper.h](../../src/stellate88/Looper.h) defines the loop states. [Looper.cpp](../../src/stellate88/Looper.cpp) implements them.

### 61.1 The loops

There are four loops. Each holds up to 30 seconds of stereo sound. A loop is EMPTY, ARMED (waiting for the bar), REC, PLAY, DUB or STOP.

| Action | What it does |
| --- | --- |
| REC | records from the next bar line |
| PLAY | ends a recording at the next bar line and plays it |
| DUB | adds what you play to the loop |
| STOP | silences it at the next bar line |
| UNDO, REDO | takes off the last layer, or puts it back |
| CLEAR | empties it at once |
| HALF, DOUBLE | keeps the first half, or makes it twice as long with a copy |
| REVERSE | plays it backwards |

| Setting | Range | Default | Meaning |
| --- | --- | --- | --- |
| STEPS | 0 to 64 sixteenths | 0 | how long to record. 0 is FREE: until you press PLAY |
| LEVEL | 0 to 200% | 100 | loudness |
| FADE | 0 to 100% | 100 | how much of the old sound stays on each pass of an overdub |
| THROUGH | OFF or a track | OFF | OFF goes to the master. A track sends the loop through that track's inserts and fader |

If the transport is stopped and no loop holds sound, a FREE recording starts at once, and its length sets the song's tempo. The looper picks the number of bars that puts the tempo from 80 to 160.

A loop stays on the bars. If you change the tempo, the loop changes speed.

UNDO goes back up to eight layers. The layers share one buffer, so a long loop has fewer. A loop over 15 seconds has one.

### 61.2 The footswitch

One press moves the chosen loop on: EMPTY to REC, REC to PLAY, PLAY to DUB, DUB to PLAY. The key is F2. From MIDI it is controller 80, or the next controller you move after pressing LEARN.

### 61.3 KEEP

KEEP copies a loop to the AUDIO track in front, as a clip locked to the tempo.

### 61.4 The commands

The commands are `loop.*`. Loss and the **Room** Looper use them. To record a microphone or stop a saved loop, open **Room** and add **Looper** from **Machines**. Looplab in the FX grid has separate takes that last for the session.

```spl
# Record exactly one bar into the first loop, and play it a little quieter.
loop.length loop=0 value=16
loop.level loop=0 value=80
```

### 61.5 Delay, monitoring and saving

**Delay.** Sound takes time to leave the machine and to come back in. The looper records earlier by that time, so a loop falls on the beat. A browser reports the time itself. A plugin cannot know it. TRIM adds or removes up to 100 ms by hand.

**MONITOR** lets you hear the input through the loop's route. It is off when the machine starts, because a microphone near a speaker will howl.

**Saving.** A loop that is playing or stopped is saved with the song. `song.loops` holds an entry for each: the loop's number, its take, its length in steps, where it starts, and its level, fade and route.

Tests: `tests/s88looper.cpp` and `tests/commands/looper.js`. The loss machines, which record from tracks and wear the sound down, are in [SCENES-AND-LOSS.md](../SCENES-AND-LOSS.md).
