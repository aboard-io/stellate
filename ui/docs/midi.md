# MIDI

<!-- guide -->

MIDI is a standard way to send and to write down notes, controls and tempo, so that musical programs and instruments can exchange them. STELLATE plays from a MIDI keyboard, follows the knobs of a controller, and reads and writes MIDI files.

## Purpose

Connect a MIDI keyboard to play the sounds and to record notes by hand. Use a MIDI file to take the notes of a song to another music program, or to bring notes from one.

If the browser blocks MIDI, use [the computer keyboard](#playing-from-the-keys). See [MIDI setup](midi-setup.md) for inputs, controllers and clock settings.

## Playing from the keys

To play a track by hand, open **Clip** and press **Keys**. Click a key, or use the letters of the computer.

To play the chosen track:

1. Select a melody track. On a phone, open **Arrange** first.
2. Open **Clip**.
3. Press **Keys**.
   The keys show letters. A is C, S is D, and W is the black key between them.
4. Press A, D and G together. On a phone, tap the notes on the piano.
   The track plays a chord.

The buttons beside `C4` move the keys down and up by an octave. On a track of drums, the box shows a pad for each drum.

To play from a MIDI keyboard:

1. Connect the keyboard to the computer.
2. Choose **Settings > MIDI setup…** in the song menu.
3. Turn on **Web MIDI**.
   Allow MIDI access when the browser asks.
4. Under **Keys**, turn off **Keys by channel**. Choose the track under **All inputs play**.
5. Play a key.
   The chosen track sounds.

## Keeping what you played

Play the keys or pads, or use a MIDI keyboard. If you hear a phrase you want,
press **Keep take** in the bar. It uses the last track you played. If it is hidden, press the time and choose **Keep last take**. Each track remembers
five minutes of notes in memory. Closing the song clears them.

* With the song playing, the notes go where you played them. If a part went
  round several times, Keep takes the last complete pass with notes.
* With the song stopped, Keep suggests the tempo and where the first beat
  falls. Choose a tempo in beats per minute. The menu offers the estimate, half of it and twice it. A pickup starts
  in the bar before the first beat. **Keep song tempo** places the first
  note at the start of the chosen part. **Cancel** leaves the song alone.

The notes keep their strength and bends. The sustain pedal lengthens them.
With MPE they keep pressure and slide too. One **Undo** takes back the notes
and any change of tempo.

## Recording notes from the keys

To write what you play into a part:

1. Click the name of a part above the bars.
2. Click the name of a track.
3. Open **Clip** and press **Keys**.
4. Press **Record**.
   The part repeats and the record button lights up.
5. Play the notes.
6. Press **Record** again to finish.
   The notes are in the part, and you can [edit them](notes.md).

You can also press **Record** in the note editor, where you see the notes arrive, and **Step** there writes [one step at a time](notes.md#writing-one-step-at-a-time).

A part that had no notes on the track gets new ones. A part that has notes keeps them, and gets yours as well. **Click** plays the beat while you record. **Quantize**, beside **Click**, sets how far the notes move to the grid: 0 keeps them as you played them.

## Turning a knob from a controller

Almost any setting of the song can follow a knob or a fader on a MIDI controller. Real knobs let you move several settings at once, and without looking.

To teach a setting:

1. Click the setting on the page with the right button of the mouse.
2. Choose **Follow a controller**.
   A yellow line shows the setting that waits.
3. Move a knob on the controller.
   The setting on the page follows it from then on.

The same menu then has **Stop following controller**, with the number of the controller.

To teach several, open **MIDI setup…** and choose **Controllers**, then **Learn on the page**. Touch a setting on the page, move a knob on the controller, and go on with the next.

## Saving the notes as a MIDI file

To save a MIDI file:

1. Choose **Share > Export…** in the song menu.
   The [Export room](#room:export/in) opens.
2. Choose **The notes**.
3. Choose **MIDI** beside **Written as**.
4. Press **Export**.
   The browser saves a file with the name of the song and the ending `.mid`.

[Exporting the notes](exporting.md#exporting-the-notes) says what is in the file.

## Opening a MIDI file

Drop the file on the window. Its notes open as a new song, with a sound for each part, or join the song that is open. [Opening MIDI and MusicXML](files.md#opening-midi-and-musicxml) has the steps.

## Splitting the keyboard

A zone gives a range of keys to one track. Two zones side by side make a split, and two that overlap make a layer.

![The box for zones, with More open: 1 adds a zone, 2 the end of a zone, 3 the keyboard, 4 the track that a zone plays, 5 moves its notes up or down, 6 the softest note that it plays, 7 the MIDI channel, 8 removes the zone](img/midi-zones.png)

To give the low keys to one track and the high keys to another:

1. Click the name of the first track.
2. Open the instrument tab, press **All settings**, and move along it to the box **Which keys play it**.
3. Press **Add**.
   A bar for the track covers all the keys.
4. Click the name of the second track, and press **Add** in the same box.
   The bar of the first track now ends below C4, and the bar of the second starts there.
5. Drag an end of a bar to change where the tracks meet.

**More** has the other settings of the chosen zone. **Softest** and **Hardest** let a zone answer only to soft or to hard notes. **MIDI channel** lets it answer to one channel. **Take it away** removes it.

## The expression of one note

On an ordinary keyboard, a pitch bend moves every note. On an MPE keyboard, each finger bends, presses and slides its own note. MPE stands for MIDI polyphonic expression.

A song keeps this in the note itself. The key `x` of a note holds up to three lists:

Table: The expression of a note

| Key | Range | What the finger does |
| --- | --- | --- |
| `b` | −96 to 96 semitones | Bends the note. |
| `p` | 0 to 127 | Presses the key. |
| `y` | 0 to 127 | Slides along the key. 64 is the middle. |

Each list has pairs of a time and a value. The time is in steps from the start of the note. The value moves in a straight line from one pair to the next, and the last one stays. A list has up to 128 pairs. The command `note.add` leaves `x` out, so a script writes it into a copy of the song. The key `rv` holds the speed of the release.

The bend changes the pitch of every sound. Pressure and slide change what [the modulation](modulation.md) of the sound gives to the sources **Pressure** and **Finger slide**. The source **Pitch bend** follows the bend.

The next cell plays a chord of three notes. The middle note bends up a tone, and the top note opens its filter as the pressure grows.

```spl
use "songs"
song.init
song.name value="THREE FINGERS"
song.bpm value=80
setup(1, 0, "CHORD", 78, [0, 0, 30])
sound.init
track.select track=1
mod.wire source="PRESSURE" target="CUTOFF" amount=70
patch.value key="cut" value=50
note.add notes=[[0, "A3", 14, 90], [0, "C4", 14, 90], [0, "E4", 14, 90]]
let s = copy(song)
let notes = s.tracks[1].patterns[0].notes
notes[1].x = {b: [0, 0, 4, 0, 8, 2]}
notes[2].x = {p: [0, 0, 12, 127]}
song.put value=s
say song.tracks[1].patterns[0].notes[1].x
```

> **Note:** The tab **Clip** does not show this expression. It keeps it when you move or copy a note.

## In SPL

A script can set the zones, and the port and the channel of a track. The song keeps them. This script gives keys up to B3 to track 2 and the rest to track 3, and puts track 4 on port A, channel 5.

```spl
use "songs"
song.init
zone.add
zone.track value=1 zone=0
zone.hi value=59 zone=0
zone.add
zone.track value=2 zone=1
zone.lo value=60 zone=1
track.midiPort track=3 value=1
track.midiOutCh track=3 value=5
for z in song.zones as i
  say f"Zone {i + 1}: keys {z.lo} to {z.hi}, track {z.t + 1}"
end
```

[Commands for tracks, groups and zones](ref/cmd-track.md) lists the commands that start with `midi`, `track.midi` and `zone`. The commands [`midi.mpe`](ref/cmd-track.md#midi-mpe) and [`midi.mpeBend`](ref/cmd-track.md#midi-mpebend) say how an MPE keyboard divides its channels.

## Notes

- Middle C is C4, which is the MIDI note 60.
- In a MIDI file, the pads of a drum track are the notes 36 and up.
- With **All settings** on, the box **Playing** of the instrument tab has **MIDI in** and **MIDI out** under **More**. They choose the channel that a track listens to, and send its notes to another instrument.

## Related topics

- [MIDI setup](midi-setup.md) covers channels, controllers and the clock.

- [Songs and files](files.md) describes every file that you can open.
- [Exporting](exporting.md) describes every file that a song can become.
- [Recording loops](looper.md) shows how to layer a track in Looplab.
- [Playing live](live.md) describes the decks.
- [Modulation](modulation.md) describes pressure, slide and bend as sources.
- [The song format](song-format.md) lists every key of a note.
