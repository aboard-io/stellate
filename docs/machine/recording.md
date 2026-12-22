# Recording, MIDI and the looper

This page covers sound and signals that cross the edge of the machine: recording the input, editing what you recorded, playing other instruments by MIDI, keeping time with them, and looping what you play.

## 44. The AUDIO track and the recorder

A track has one of four kinds: POLY, MONO, DRUMS or AUDIO. An AUDIO track plays recordings instead of notes. Notes sent to it are refused, and its patterns are kept but silent.

The code is in `src/stellate88`: `Take.h` (a take), `Audio.cpp` (the store and the readers), `TakeEdit.cpp` and `Stretch.cpp` (the editor) and `Warp.cpp` (playing clips). The commands are in `ui/os/app/audio.js`.

### 44.1 Takes and clips

A **take** is a recording: stereo, 32-bit float, at its own rate. A recording is made at the engine's rate and a file keeps the rate it came with ([44.12](#4412-how-a-take-is-kept)). Each take has a number. It is stored apart from the tracks, in the studio's media store.

A **clip** puts part of a take on a track. A track holds up to 256 clips in `clips`.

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
| `grain`, `flux` | 10 to 500 ms, 0 to 100 | 100, 25 | for TEXTURE |
| `marks` | up to 4096 `[frame, sixteenths]` | none | markers |
| `hits` | up to 20,000 frames | none | its attacks |

Clips may overlap, and then they add. The clip's sound goes through the track's inserts, EQ, sends and fader like any other sound.

A clip at its own tempo and pitch comes out sample for sample as it was recorded, times its gain, when the take is at the engine's rate. That holds under a tempo curve too, if the tempo is the clip's own for as long as the clip lasts. A locked clip at another tempo is stretched, and its pitch does not change.

### 44.2 Recording

You choose a bar to start, a bar to stop, and how many bars of click to hear first. The transport plays from the first click. Recording starts and stops on the exact samples of those bars. With no stop bar, it runs until you press STOP. A take can be an hour long at most, or less if memory runs out.

When recording stops, the take goes on the track as one clip. One UNDO takes it off.

You play along with what you hear, and you hear it late. The recorder places the input earlier by that delay, so the take lines up with the other tracks ([61.5](#615-delay-monitoring-and-saving)).

| Where the machine runs | The input |
| --- | --- |
| browser | the microphone, after you allow it |
| standalone app | the first two inputs of the audio device |
| plugin | an optional stereo input, off until you route something to it |
| native machine | the computer's default recording device |

### 44.3 Import

The engine reads WAV (8, 16, 24 or 32 bits, and floating point) and AIFF. The browser and the plugin decode other formats, such as MP3 and FLAC, and hand the engine the samples. A mono file becomes two equal channels. A file with more than two keeps the first two. A file keeps its own rate, and is read at the engine's as it plays.

You can also drop a file on the machine. See [section 29](screens.md#29-dropping-files-on-the-machine) in [the screens](screens.md).

### 44.4 Memory

Takes have a room of their own: 1 GB, 8 bytes a frame, which is 46 minutes at 48 kHz. They do not count against the machine's RAM or its disk ([section 22](song.md#22-the-budget) in [the song](song.md)). When there is no room, a recording, an import or an edit is refused. `budget` answers `takes`, with `used` and `room` in bytes.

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

The commands a script or a button uses are `audio.*`. List them with `node tools/spl.js --commands audio.`

### 44.8 The AUDIO page

The AUDIO page shows the song's bars with the clips on them, the chosen take below, then the tools, the clip's settings, the recorder and the list of takes. SAMPLE's AUDIO button opens it, and so does a click on an AUDIO track in ARRANGE. On LO-RES it is a card with three views: CLIPS, EDIT and RECORD.

Tests: `tests/s88audio.cpp`, `tests/s88capture.cpp`, `tests/capture.test.mjs` and `tests/ui/audio.js`.

### 44.9 The Studio's clip page, and warping

Song menu, **Audio clips**, opens the page. So does a click on a clip in the timeline, or the address `over=clips/<track>`. TRACK, **Audio** adds a track for it. Drop sound files on it: a WAV keeps its own rate, anything else is decoded by the browser.

| To | Do |
| --- | --- |
| move a clip, trim it | drag it, drag an edge |
| fade | drag the dot at a top corner. Two clips that meet or overlap: **Crossfade** |
| keep its place and move the sound inside | **Slip**, then drag |
| go off the grid for one drag | hold Alt |
| edit by key | arrows move and change gain, Shift+arrows move a bar, S split, D duplicate, R reverse, X crossfade, M marker, 0 mute, comma and full stop transpose, [ and ] choose |
| move or zoom the view | drag the background or scroll; pinch, or Ctrl and scroll |

`clip` and `clips` in the REPL, and `track.clip` in SPL, make the same edits.

A clip that follows the song's tempo is warped. `bpm` is its own tempo. Markers (`marks`) tie a frame of the take to a sixteenth of it, and what is between two markers is stretched evenly. **Transpose** changes the pitch, in semitones and fractions of one, and leaves the time alone.

| `mode` | For | How |
| --- | --- | --- |
| `BEATS` | drums | slices at the attacks (`hits`), each played at its own speed |
| `TONES` | one voice or instrument | overlapping pieces, each moved to where it matches what came before |
| `TEXTURE` | noise, pads | grains. `grain` is their length in ms, `flux` their scatter |
| `FULL` | anything, and a whole mix | a phase vocoder with its phases locked to the peaks, begun again at each attack |
| `REPITCH` | tape | speed and pitch together |

`FULL` is what a clip has when it says nothing. `BEATS` and `FULL` want the attacks, so the page finds them by itself when a clip is locked to the tempo. The code is `Warp.cpp`; the edits are pure functions in `ui/clip-ops.js`.

### 44.10 What a recording says of itself

**Find attacks** and **Find tempo** listen in a worker (`ui/clip-analysis.js`), to the first twenty minutes. The tempo comes with the first downbeat, which goes on a bar. It is sometimes half or double the real one: **Half** and **Double** put that right. **Straighten** puts a marker on each attack and moves it to the grid, all the way or part of it.

### 44.11 Takes round a loop, and comps

**Record takes** records round the loop, or four bars from the cursor if there is none. Each time round is a lane. Drag across a lane to use that part of it.

A comp is data on the track (`track.comps`): lanes, each a take and a frame to begin at, and parts, each a lane and the sixteenth it begins. The takes are never changed. Its clips are made from it, with an equal-power crossfade at each join, and carry `comp` so that they are edited through the lanes. **Hear it alone** plays one lane. **Flatten** makes one new take of the comp.

### 44.12 How a take is kept

There is one kind of take: 32-bit float, stereo, up to an hour long. What is over full scale is kept. It is stored in parts of 65,536 frames, so a recording grows without ever moving. The recorder, the importers, the editor, the looper's saved loops and KEEP all make this kind.

The editor writes a new take part by part. A paste between takes of different rates is converted with a windowed sinc; the 1 kHz test tone stays within -80 dB of itself. The looper still plays from 16-bit buffers of its own, and what it saves is exactly what it plays.

The browser keeps takes in IndexedDB (`ui/takes.js`), and a saved song file carries them, up to 300 MB.

Tests: `tests/s88clips.cpp`, `tests/s88audio.cpp`, `tests/clips.test.mjs`, `tests/browser/studio-clips.mjs`.

## 60. MIDI out and the clock

A track can play another instrument. The machine can also lead another machine's tempo, or follow it.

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
| native machine | the computer's MIDI devices ([60.6](#606-midi-out-from-the-native-machine)) |

Each port has an offset in milliseconds, to line up a slow or early instrument. In the plugin a negative offset delays everything else, including the audio, and the plugin reports that delay to the host.

### 60.4 The clock in

The machine follows one of three clocks: INTERNAL, which is its own, MIDI, or HOST in a plugin.

For MIDI, it fits a straight line through the last beat of ticks and takes the tempo from that, so uneven ticks do little harm. It leans at most 4% faster or slower to catch up. If it is a whole sixteenth away, it jumps. If no tick comes for half a second, it stops following. The same method is written twice: `ui/clockin.js` for the browser and `src/stellate88/ClockIn.h` for the native machine.

A plugin does not follow MIDI clock. It follows the host.

### 60.5 The MIDI page

The page has three tabs.

| Tab | What is on it |
| --- | --- |
| ZONES | which keys play which track. See [section 59](singing-and-samples.md#59-key-zones) in [singing and samples](singing-and-samples.md) |
| OUT | each port's device and offset, and each track's port, channel and local switch |
| CLOCK | the source, the input, a lamp that shows it is locked, and which ports carry the clock |

A zone can also send its keys straight out on a port as you play them (`thru`, 0 for off or 1 to 4).

Tests: `tests/s88midiout.cpp`, `tests/clockin.test.mjs`, `tests/midi.test.mjs` and `tests/ui/zones.js`.

### 60.6 MIDI out from the native machine

The sound thread puts each event in a queue with the time its sound will be heard. A second thread sends it at that time. This is `src/machine/MidiOut88.h`. On a Mac it uses CoreMIDI. On other systems the native machine has no MIDI library and sends nothing. The test is `tests/s88nativemidi.cpp`.

## 61. The looper

The looper records a phrase and plays it back in time while you play more over it. The code is `src/stellate88/Looper.h` and `Looper.cpp`.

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

### 61.4 The page

LOOPER shows the input's level and a row for each loop. The loop button beside the keyboard opens it. On LO-RES it is a card under MORE. The commands are `loop.*`:

```spl
# Record exactly one bar into the first loop, and play it a little quieter.
loop.length k=0 value=16
loop.level k=0 value=80
```

### 61.5 Delay, monitoring and saving

**Delay.** Sound takes time to leave the machine and to come back in. The looper records earlier by that time, so a loop falls on the beat. A browser and the native machine report the time themselves. A plugin cannot know it. TRIM adds or removes up to 100 ms by hand.

**MONITOR** lets you hear the input through the loop's route. It is off when the machine starts, because a microphone near a speaker will howl.

**Saving.** A loop that is playing or stopped is saved with the song. `song.loops` holds an entry for each: the loop's number, its take, its length in steps, where it starts, and its level, fade and route.

Tests: `tests/s88looper.cpp` and `tests/ui/looper.js`. The loss machines, which record from tracks and wear the sound down, are in [SCENES-AND-LOSS.md](../SCENES-AND-LOSS.md).
