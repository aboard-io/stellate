# Track, bus and zone commands

<!-- reference -->

A track plays one part of the song: it has a sound, patterns and a strip in the mixer. These commands add, order and mix the tracks and the buses, tune them, and connect them to keyboards and other equipment.

Tracks, buses, sends and zones are counted from 0. A song has 1 to 32 tracks and up to 16 buses. A new song has the tracks DRUMS, BASS, KEYS, PAD, PERC, LEAD, VOICE and TEXTURE, so `t=2` is KEYS.

A command with the argument `t` acts on that track, selected or not. A track command without it, such as `track.human`, acts on the selected track, so use `track.select` first. Where a value is one of a list of names, give the name: `track.div value="1/8"`.

A track plays into a bus with `track.out` and sends some of its sound to one with `track.send`. A command that starts with `bus` needs a bus, and one that starts with `zone` needs a zone. Add them with `bus.add` and `zone.add`. A new song has no buses. A zone sends some of the keys of a keyboard to one track. With no zones, a keyboard plays the selected track or the track on its MIDI channel.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`bus.add`](#bus-add) | Adds a bus: a mixer strip that tracks play into or send to, on its way to the master. |
| [`bus.color`](#bus-color) | Sets the colour of a bus. |
| [`bus.drums`](#bus-drums) | Sends the drum tracks that have no bus to a bus of their own, named DRUMS, with a compressor on it. |
| [`bus.eq`](#bus-eq) | Sets one control of the EQ of a bus. |
| [`bus.eqOn`](#bus-eqon) | Turns the EQ of a bus on or off. |
| [`bus.fbLoop`](#bus-fbloop) | Sets how much of the bus goes round again in its feedback loop. |
| [`bus.level`](#bus-level) | Sets the fader of a bus. |
| [`bus.move`](#bus-move) | Moves a bus to another place among the buses. |
| [`bus.mute`](#bus-mute) | Silences a bus, or plays it again if it was silent. |
| [`bus.out`](#bus-out) | Sets where a bus plays into: the master, or another bus. |
| [`bus.pan`](#bus-pan) | Places a bus between left and right. |
| [`bus.remove`](#bus-remove) | Removes a bus. |
| [`bus.rename`](#bus-rename) | Renames a bus. |
| [`bus.select`](#bus-select) | Selects a bus in the mixer, so that its insert effects show. |
| [`bus.send`](#bus-send) | Sets how much of a bus goes to another bus. |
| [`bus.sendPre`](#bus-sendpre) | Changes a send of a bus between before and after its fader. |
| [`bus.solo`](#bus-solo) | Solos a bus, or stops soloing it. |
| [`bus.studio`](#bus-studio) | Adds three buses, DRUMS, BASS and MUSIC. |
| [`bus.vca`](#bus-vca) | Sets the VCA fader of a bus. |
| [`midi.byChannel`](#midi-bychannel) | Switch between routing keys to the selected track and routing each MIDI channel to its matching track. |
| [`midi.clock`](#midi-clock) | Turns the MIDI clock on a port on or off. |
| [`midi.clockIn`](#midi-clockin) | Chooses the MIDI input that the clock comes from, when the tempo follows MIDI. |
| [`midi.learn`](#midi-learn) | Makes a knob or a fader of the song follow a knob on a MIDI controller. |
| [`midi.move`](#midi-move) | Does what turning a MIDI controller does. |
| [`midi.mpe`](#midi-mpe) | Sets the zones for an MPE keyboard, where each finger bends, presses and slides its own note. |
| [`midi.mpeBend`](#midi-mpebend) | Sets how far a finger on an MPE keyboard bends its note at most. |
| [`midi.offset`](#midi-offset) | Sends everything on a MIDI port later or earlier, to make up for equipment that is slow or fast to answer. |
| [`midi.port`](#midi-port) | Chooses the MIDI output of the computer that a port sends to. |
| [`midi.source`](#midi-source) | Chooses which tempo leads: the song's own, or one from outside. |
| [`midi.web`](#midi-web) | Turns on MIDI in the browser, so that a MIDI keyboard plays STELLATE. |
| [`plugin.bypass`](#plugin-bypass) | Turns a plug-in off, or on again. |
| [`plugin.freeze`](#plugin-freeze) | Marks a plug-in to play from a frozen recording. |
| [`plugin.load`](#plugin-load) | Puts the name of a CLAP, AU or VST3 plug-in on a track. |
| [`plugin.macro`](#plugin-macro) | Sets one of the eight macro knobs of a plug-in. |
| [`plugin.remove`](#plugin-remove) | Takes a plug-in off a track. |
| [`plugin.state`](#plugin-state) | Notes how a plug-in is, such as live, missing or crashed. |
| [`track.add`](#track-add) | Adds a track at the end of the song and selects it. |
| [`track.addFree`](#track-addfree) | Adds a free track. |
| [`track.addPreset`](#track-addpreset) | Adds a track that plays a sound or a drum kit from the library. |
| [`track.autoMode`](#track-automode) | Keeps a word for how the track's fader would write automation. |
| [`track.auxOut`](#track-auxout) | Chooses where an aux output of a track's rack goes: with the rack's main output, or to a bus of its own. |
| [`track.bounceInPlace`](#track-bounceinplace) | Put the sound on a new audio track beside the original. |
| [`track.capture`](#track-capture) | On an audio track, print a new track from the given bar. |
| [`track.clock`](#track-clock) | Chooses what the patterns of the selected track do when a new section starts. |
| [`track.dac`](#track-dac) | Chooses the output converter of the selected track, which colors its sound. |
| [`track.div`](#track-div) | Sets how long each step of the selected track is. |
| [`track.drums`](#track-drums) | Shows or hides a row for each drum of a kit, under its track and in the mixer. |
| [`track.duplicate`](#track-duplicate) | Copies the selected track, or track `t`, with its sound, patterns and mixer settings. |
| [`track.dynamics`](#track-dynamics) | Sets how far apart the loud and soft notes of the track are. |
| [`track.eq`](#track-eq) | Sets one control of the EQ of a track. |
| [`track.eqCut`](#track-eqcut) | Sets the low cut of a track, which removes the sound below a frequency. |
| [`track.eqOn`](#track-eqon) | Turns the EQ of a track on or off. |
| [`track.follow`](#track-follow) | Chooses how the notes of a track follow the chord track of the song. |
| [`track.freeze`](#track-freeze) | Render a track with its inserts and EQ. |
| [`track.groove`](#track-groove) | Makes the selected track play late or early against the others. |
| [`track.hand`](#track-hand) | Select the other hand of the same instrument. |
| [`track.human`](#track-human) | Sets how loosely the selected track plays: each note is a little off in time and in level. |
| [`track.knob`](#track-knob) | Sets a knob of the instrument on a track, when the instrument is a studio or a rack. |
| [`track.knobs`](#track-knobs) | Sets several knobs of the instrument of a track in one step, when the instrument is a studio or a rack. |
| [`track.lang`](#track-lang) | Sets the language of the words that the selected track sings. |
| [`track.level`](#track-level) | Sets the fader of a track. |
| [`track.lock`](#track-lock) | Chooses the lines that notes are drawn to on a track, in the note editor and on the sheet of the Handwriting room. |
| [`track.lyric`](#track-lyric) | Sets the words that a singing track takes when it is played by hand, one for each note. |
| [`track.mic`](#track-mic) | Chooses the microphone that a track is heard through. |
| [`track.midiCh`](#track-midich) | Sets the MIDI channel that plays a track. |
| [`track.midiLocal`](#track-midilocal) | Chooses whether STELLATE plays a track itself while the track sends its notes to other equipment. |
| [`track.midiOutCh`](#track-midioutch) | Sets the MIDI channel on which a track sends its notes. |
| [`track.midiPort`](#track-midiport) | Chooses the MIDI port on which a track sends its notes. |
| [`track.mode`](#track-mode) | Changes the kind of the selected track. |
| [`track.move`](#track-move) | Moves a track to another place in the order and selects it. |
| [`track.mute`](#track-mute) | Silences a track, or plays it again if it was silent. |
| [`track.out`](#track-out) | Chooses where a track goes: straight to the master, or through a bus. |
| [`track.pan`](#track-pan) | Places a track between left and right. |
| [`track.para`](#track-para) | Makes the selected track paraphonic: all its notes share one filter and one amplifier. |
| [`track.paraTrig`](#track-paratrig) | Chooses which notes start the envelopes of a paraphonic track again. |
| [`track.phase`](#track-phase) | Inverts the polarity of a track, or puts it back. |
| [`track.playsInto`](#track-playsinto) | Makes the notes of a track play another track's instrument, as the two hands of a pianist play one piano. |
| [`track.remove`](#track-remove) | Removes the selected track, or track `t`, with its patterns and sound. |
| [`track.rename`](#track-rename) | Renames a track. |
| [`track.role`](#track-role) | Tells the automatic mixer what part a track plays. |
| [`track.select`](#track-select) | Selects a track. |
| [`track.send`](#track-send) | Sets how much of a track goes to a bus. |
| [`track.sendPre`](#track-sendpre) | Changes a send of a track between before and after its fader. |
| [`track.setTimeBase`](#track-settimebase) | Sets what the times of a free track are counted in. |
| [`track.shuffle`](#track-shuffle) | Plays every second sixteenth of the selected track late. |
| [`track.snap`](#track-snap) | Turns the scale snap of the selected track on or off. |
| [`track.solo`](#track-solo) | Solos a track, or stops soloing it. |
| [`track.studio`](#track-studio) | Gives a track a studio as its instrument, such as the Drone Lab. |
| [`track.tuning`](#track-tuning) | Gives the selected track a tuning of its own, or lets it use the tuning of the song. |
| [`track.unfreeze`](#track-unfreeze) | Return to the original notes, clips and effects. |
| [`track.vca`](#track-vca) | Makes the level of a track follow the VCA fader of a bus. |
| [`track.width`](#track-width) | Sets how wide a track is between left and right. |
| [`track.word`](#track-word) | Sets which word of the lyric the track sings next. |
| [`track.wordsFrom`](#track-wordsfrom) | Makes the selected track sing the words of another track. |
| [`tuning.carry`](#tuning-carry) | Moves notes written on twelve keys to the keys of the tuning that sound nearest, so the tune stays the same. |
| [`tuning.export`](#tuning-export) | Saves the tuning as a Scala file, which other synthesizers read. |
| [`tuning.import`](#tuning-import) | Opens a window to choose a Scala file, and uses it as a tuning. |
| [`tuning.kbm`](#tuning-kbm) | Saves which note each key plays, and the pitch it is tuned from, as a Scala keyboard map. |
| [`tuning.set`](#tuning-set) | Sets a tuning from a list of cents, for the song or for the selected track. |
| [`tuning.write`](#tuning-write) | Tunes the song, a track or the lines of a track's lock from one typed line. |
| [`zone.add`](#zone-add) | Adds a zone that plays the selected track. |
| [`zone.ch`](#zone-ch) | Sets the MIDI channel that a zone listens to. |
| [`zone.clear`](#zone-clear) | Removes every zone. |
| [`zone.hi`](#zone-hi) | Sets the highest key of a zone. |
| [`zone.learn`](#zone-learn) | Waits for a key, and makes it the lowest or the highest key of a zone. |
| [`zone.lo`](#zone-lo) | Sets the lowest key of a zone. |
| [`zone.pedal`](#zone-pedal) | Chooses whether the sustain pedal holds the notes of a zone. |
| [`zone.remove`](#zone-remove) | Removes one zone. |
| [`zone.thru`](#zone-thru) | Sends the keys that are played in a zone to a MIDI port as well, with the pedal and the pressure. |
| [`zone.tr`](#zone-tr) | Transposes the keys of a zone before they reach the track. |
| [`zone.track`](#zone-track) | Chooses the track that a zone plays. |
| [`zone.vhi`](#zone-vhi) | Sets the hardest velocity that a zone plays. |
| [`zone.vlo`](#zone-vlo) | Sets the softest velocity that a zone plays. |

## bus.add

```text
bus.add [type=TEXT] [name=TEXT] [preset=MAP]
```

Adds a bus: a mixer strip that tracks play into or send to, on its way to the master. Without arguments it has no effect on it.

Table: Arguments of bus.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `type` | string | No | the name of an insert |  | An effect to start with, such as `"VERBLAB"`. All of its sound goes through the effect. |
| `name` | string | No |  |  | The name. Without it, the name is that of the effect, or Bus 1, Bus 2 and so on. |
| `preset` | map | No |  |  | The settings of the effect, as a preset has them. |

Needs: fewer than 16 buses in the song. Changes: the song's list of buses. No track goes to the bus until `track.out` or `track.send` sends it there.

```spl alone
bus.add type="VERBLAB"
track.send track=2 send=0 value=40
say song.buses[0].name
```

```result
Verblab
```

See also: [`track.out`](cmd-track.md#track-out), [`track.send`](cmd-track.md#track-send), [`insert.add`](cmd-insert.md#insert-add), [Mixing](../mixing.md).

## bus.color

```text
bus.color bus=WHOLE value=TEXT
```

Sets the colour of a bus.

Table: Arguments of bus.color

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `bus` | whole number | Yes |  |  | The bus, counted from 0. |
| `value` | string | Yes | RED, ORANGE, YELLOW, GREEN, TEAL, SKY, PURPLE, PINK |  | The colour, by name. |

```spl alone
bus.add
bus.color bus=0 value="TEAL"
```

The song does not change.

See also: [`bus.rename`](cmd-track.md#bus-rename), [`bus.add`](cmd-track.md#bus-add).

## bus.drums

```text
bus.drums [track=WHOLE]
```

Sends the drum tracks that have no bus to a bus of their own, named DRUMS, with a compressor on it.

Table: Arguments of bus.drums

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | One drum track to send to the bus. Without it, every drum track that has no bus. |

Needs: a drum track that goes to the master, and room for a bus when the song has no drum bus. Changes: the buses, and the output of the drum tracks.

Errors: `bus.drums REFUSED` when every drum track has a bus, or the song has 16 buses already.

> **Note:** When a drum bus is there, the drums go to it and no bus is added.

```spl alone
bus.drums
say song.buses[0].name
```

```result
Drums
```

See also: [`bus.studio`](cmd-track.md#bus-studio), [`track.out`](cmd-track.md#track-out).

## bus.eq

```text
bus.eq band=TEXT bus=WHOLE value=WHOLE
```

Sets one control of the EQ of a bus.

Table: Arguments of bus.eq

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `band` | string | Yes | low, mid, midF, high, cut |  | `"low"`, `"mid"` and `"high"` are the gains of the three bands. `"midF"` is the frequency of the middle band, and `"cut"` is the low cut, which removes what is below it. |
| `bus` | whole number | Yes |  |  | The bus, counted from 0. |
| `value` | whole number | Yes | 0 to 127 |  | For a gain, 64 is 0 dB, 0 is -15 dB and 127 is +15 dB. For `"midF"`, 0 is 200 Hz and 127 is 8 kHz. For `"cut"`, 0 is off and 127 is 500 Hz. |

```spl alone
bus.add
bus.eq bus=0 band="low" value=80
```

```result
song.buses[0].eq: added a map
```

See also: [`bus.eqOn`](cmd-track.md#bus-eqon), [`track.eq`](cmd-track.md#track-eq), [Mixing](../mixing.md).

## bus.eqOn

```text
bus.eqOn bus=WHOLE
```

Turns the EQ of a bus on or off. Its settings are kept while it is off.

Table: Arguments of bus.eqOn

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `bus` | whole number | Yes |  |  | The bus, counted from 0. |

```spl alone
bus.add
bus.eq bus=0 band="low" value=80
bus.eqOn bus=0
```

```result
song.buses[0].eq.on: was 1, now 0
```

See also: [`bus.eq`](cmd-track.md#bus-eq), [`track.eqOn`](cmd-track.md#track-eqon).

## bus.fbLoop

```text
bus.fbLoop bus=WHOLE value=NUMBER
```

Sets how much of the bus goes round again in its feedback loop. A limiter holds the loop.

Table: Arguments of bus.fbLoop

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `bus` | whole number | Yes |  |  | The bus, counted from 0. |
| `value` | number | Yes | 0 to 100 |  | How much, in percent. 0 is none. |

Needs: a bus. Changes: the field `fbLoop` of the bus.

```spl alone
bus.add
bus.fbLoop bus=0 value=30
say song.buses[0].fbLoop
```

```result
30
```

See also: [`bus.level`](cmd-track.md#bus-level), [`bus.add`](cmd-track.md#bus-add).

## bus.level

```text
bus.level bus=WHOLE value=NUMBER
```

Sets the fader of a bus.

Table: Arguments of bus.level

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `bus` | whole number | Yes |  |  | The bus, counted from 0. |
| `value` | number | Yes | 0 to 100 |  | The level: 100 is 0 dB, 80 is -1.9 dB, 50 is -6 dB and 0 is silence. |

```spl alone
bus.add
bus.level bus=0 value=70
```

```result
song.buses[0].level: was 100, now 70
```

See also: [`bus.pan`](cmd-track.md#bus-pan), [`bus.mute`](cmd-track.md#bus-mute), [`track.level`](cmd-track.md#track-level).

## bus.move

```text
bus.move from=WHOLE to=WHOLE
```

Moves a bus to another place among the buses. What plays into it or sends to it stays with it.

Table: Arguments of bus.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | whole number | Yes |  |  | The bus, counted from 0. |
| `to` | whole number | Yes |  |  | Its new place, counted from 0. |

```spl alone
bus.add type="DELAYLAB"
bus.add type="VERBLAB"
bus.move from=1 to=0
say song.buses[0].name
```

```result
Verblab
```

See also: [`bus.add`](cmd-track.md#bus-add), [`track.move`](cmd-track.md#track-move).

## bus.mute

```text
bus.mute bus=WHOLE
```

Silences a bus, or plays it again if it was silent. The tracks that play into it keep their own sends.

Table: Arguments of bus.mute

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `bus` | whole number | Yes |  |  | The bus, counted from 0. |

```spl alone
bus.add
bus.mute bus=0
```

```result
song.buses[0].mute: was 0, now 1
```

See also: [`bus.solo`](cmd-track.md#bus-solo), [`track.mute`](cmd-track.md#track-mute).

## bus.out

```text
bus.out bus=WHOLE value=WHOLE
```

Sets where a bus plays into: the master, or another bus.

Table: Arguments of bus.out

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `bus` | whole number | Yes |  |  | The bus, counted from 0. |
| `value` | whole number | Yes | 0, or a bus that does not come back to this one |  | 0 is the master. 1 is the first bus, 2 the second, and so on. |

Needs: a bus. Changes: the field `out` of the bus.

Errors: `bus.out REFUSED` when the value is this bus, or one that already goes to it.

```spl alone
bus.add
bus.add
bus.out bus=0 value=2
say song.buses[0].out
```

```result
2
```

See also: [`track.out`](cmd-track.md#track-out), [`bus.add`](cmd-track.md#bus-add).

## bus.pan

```text
bus.pan bus=WHOLE value=NUMBER
```

Places a bus between left and right.

Table: Arguments of bus.pan

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `bus` | whole number | Yes |  |  | The bus, counted from 0. |
| `value` | number | Yes | -100 to 100 |  | -100 is full left, 0 is the center and 100 is full right. |

```spl alone
bus.add
bus.pan bus=0 value=-20
```

```result
song.buses[0].pan: was 0, now -20
```

See also: [`bus.level`](cmd-track.md#bus-level), [`track.pan`](cmd-track.md#track-pan).

## bus.remove

```text
bus.remove bus=WHOLE
```

Removes a bus. What played into it goes to the master, and what was sent to it is not sent. The buses after it move down by one number, and their tracks stay with them.

Table: Arguments of bus.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `bus` | whole number | Yes |  |  | The bus, counted from 0. |

```spl alone
bus.add
track.out track=0 value=1
bus.remove bus=0
```

```result
song.tracks[0].sends length: was 3, now 0
song.tracks[0].out: was 1, now 0
song.tracks[1].sends length: was 3, now 0
song.tracks[2].sends length: was 3, now 0
and 6 more changes
```

See also: [`bus.add`](cmd-track.md#bus-add), [`track.out`](cmd-track.md#track-out).

## bus.rename

```text
bus.rename bus=WHOLE value=TEXT
```

Renames a bus.

Table: Arguments of bus.rename

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `bus` | whole number | Yes |  |  | The bus, counted from 0. |
| `value` | string | Yes |  |  | The new name. Only the first 24 characters are kept. |

```spl alone
bus.add
bus.rename bus=0 value="DRUMS"
```

```result
song.buses[0].name: was "Bus 1", now "DRUMS"
```

See also: [`bus.add`](cmd-track.md#bus-add), [`track.rename`](cmd-track.md#track-rename).

## bus.select

```text
bus.select bus=WHOLE
```

Selects a bus in the mixer, so that its insert effects show.

Table: Arguments of bus.select

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `bus` | whole number | Yes |  |  | The bus, counted from 0. |

```spl alone
bus.add
bus.select bus=0
```

The song does not change.

See also: [`bus.add`](cmd-track.md#bus-add), [`insert.add`](cmd-insert.md#insert-add).

## bus.send

```text
bus.send bus=WHOLE send=WHOLE value=NUMBER
```

Sets how much of a bus goes to another bus.

Table: Arguments of bus.send

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `bus` | whole number | Yes |  |  | The bus, counted from 0. |
| `send` | whole number | Yes |  |  | The bus it goes to, counted from 0. |
| `value` | number | Yes | 0 to 100 |  | The amount. 0 sends nothing. |

```spl alone
bus.add
bus.add type="VERBLAB"
bus.send bus=0 send=1 value=30
```

```result
song.buses[0].sends length: was 0, now 2
```

See also: [`bus.sendPre`](cmd-track.md#bus-sendpre), [`track.send`](cmd-track.md#track-send).

## bus.sendPre

```text
bus.sendPre bus=WHOLE send=WHOLE
```

Changes a send of a bus between before and after its fader. A send before the fader stays up when the bus is turned down.

Table: Arguments of bus.sendPre

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `bus` | whole number | Yes |  |  | The bus, counted from 0. |
| `send` | whole number | Yes |  |  | The bus it goes to, counted from 0. |

```spl alone
bus.add
bus.add type="VERBLAB"
bus.sendPre bus=0 send=1
```

```result
song.buses[0].sendPre length: was 0, now 2
```

See also: [`bus.send`](cmd-track.md#bus-send), [`track.sendPre`](cmd-track.md#track-sendpre).

## bus.solo

```text
bus.solo bus=WHOLE
```

Solos a bus, or stops soloing it. Other solos stay on.

Table: Arguments of bus.solo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `bus` | whole number | Yes |  |  | The bus, counted from 0. |

```spl alone
bus.add
bus.solo bus=0
```

```result
song.buses[0].solo: was 0, now 1
```

See also: [`bus.mute`](cmd-track.md#bus-mute), [`track.solo`](cmd-track.md#track-solo).

## bus.studio

```text
bus.studio
```

Adds three buses, DRUMS, BASS and MUSIC. Each track is sent to its own.

Needs: room for three buses. Changes: the buses, and the output of every track.

```spl alone
bus.studio
say song.buses[2].name
```

```result
Music
```

See also: [`bus.drums`](cmd-track.md#bus-drums), [`bus.add`](cmd-track.md#bus-add).

## bus.vca

```text
bus.vca bus=WHOLE value=NUMBER
```

Sets the VCA fader of a bus. It turns the levels of the tracks that follow it up and down together.

Table: Arguments of bus.vca

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `bus` | whole number | Yes |  |  | The bus, counted from 0. |
| `value` | number | Yes | 0 to 200 |  | The level in percent. 100 leaves the tracks as they are. |

Needs: a bus, from `bus.add`.

```spl alone
bus.add
track.vca track=1 value=1
bus.vca bus=0 value=80
```

```result
song.buses[0].vca: added 80
```

See also: [`track.vca`](cmd-track.md#track-vca).

## midi.byChannel

```text
midi.byChannel
```

Switch between routing keys to the selected track and routing each MIDI channel to its matching track.

This command has no example here. In a plugin the host sends the MIDI.

See also: [`midi.clock`](cmd-track.md#midi-clock), [`midi.clockIn`](cmd-track.md#midi-clockin).

## midi.clock

```text
midi.clock port=WHOLE
```

Turns the MIDI clock on a port on or off. With the clock on, equipment on the port follows the tempo and the transport.

Table: Arguments of midi.clock

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `port` | whole number | Yes |  |  | The MIDI port, counted from 0: 0 is A, 1 is B, 2 is C and 3 is D. |

Changes: the setup of this computer, not the song.

```spl alone
midi.clock port=0
```

The song does not change.

See also: [`midi.offset`](cmd-track.md#midi-offset), [`midi.port`](cmd-track.md#midi-port), [`midi.source`](cmd-track.md#midi-source).

## midi.clockIn

```text
midi.clockIn [value=WHOLE]
```

Chooses the MIDI input that the clock comes from, when the tempo follows MIDI.

Table: Arguments of midi.clockIn

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | No |  |  | 0 is any input, and the inputs of the computer follow from 1. A name works too. Without it, 0. |

Changes: the setup of this computer, not the song.

Errors: `THE HOST SENDS THE CLOCK` in the plugin, where the host leads.

This command has no example here. It needs a browser with MIDI turned on. In the plugin, and on the machine that runs the examples, the host sends the clock.

See also: [`midi.source`](cmd-track.md#midi-source), [`midi.web`](cmd-track.md#midi-web).

## midi.learn

```text
midi.learn at=TEXT controller=WHOLE
```

Makes a knob or a fader of the song follow a knob on a MIDI controller. One controller moves one thing.

Table: Arguments of midi.learn

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `at` | string | Yes |  |  | The place of the setting in the song, such as `"tracks.2.level"`. A knob of a studio or a rack on a track is written `"tracks.2.host:NAME"`. |
| `controller` | whole number | Yes | −1 to 127 |  | The number of the controller. Below 0, the setting follows none. |

```spl alone
midi.learn at="tracks.2.level" controller=20
midi.move controller=20 value=64
say song.tracks[2].level
```

```result
50
```

See also: [`midi.move`](cmd-track.md#midi-move), [`zone.add`](cmd-track.md#zone-add).

## midi.move

```text
midi.move controller=WHOLE value=NUMBER
```

Does what turning a MIDI controller does. The setting that follows the controller moves.

Table: Arguments of midi.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `controller` | whole number | Yes | 0 to 127 |  | The number of the controller. |
| `value` | number | Yes | 0 to 127 |  | Where the controller is. |

Needs: a setting that follows the controller.

```spl alone
midi.learn at="tracks.1.pan" controller=21
midi.move controller=21 value=100
say song.tracks[1].pan
```

```result
57
```

See also: [`midi.learn`](cmd-track.md#midi-learn).

## midi.mpe

```text
midi.mpe [value=WHOLE]
```

Sets the zones for an MPE keyboard, where each finger bends, presses and slides its own note.

Table: Arguments of midi.mpe

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | No | 0 to 3 |  | 0 is OFF. 1 is LOWER, with channel 1 as the master and channels 2 to 16 for the fingers. 2 is UPPER, with channel 16 as the master and channels 1 to 15. 3 is TWO ZONES, of 7 fingers each. Without it, 0. |

Changes: the setup of this computer, not the song.

> **Note:** The notes of a zone play the track that listens to its master channel, or the selected track. A keyboard that sends the MPE configuration message sets its zone itself.

```spl alone
midi.mpe value=1
```

The song does not change.

See also: [`midi.mpeBend`](cmd-track.md#midi-mpebend), [Modulation](../modulation.md), [MIDI](../midi.md).

## midi.mpeBend

```text
midi.mpeBend [value=WHOLE]
```

Sets how far a finger on an MPE keyboard bends its note at most.

Table: Arguments of midi.mpeBend

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | No | 0 to 4 |  | The range: 0 is 2 semitones, 1 is 12, 2 is 24, 3 is 48 and 4 is 96. Without it, 0. |

Changes: the setup of this computer, not the song.

> **Note:** The keyboard has a setting for the same range. When the two differ, a slide between two keys ends on the wrong pitch.

```spl alone
midi.mpeBend value=3
```

The song does not change.

See also: [`midi.mpe`](cmd-track.md#midi-mpe), [Modulation](../modulation.md), [MIDI](../midi.md).

## midi.offset

```text
midi.offset port=WHOLE [value=NUMBER]
```

Sends everything on a MIDI port later or earlier, to make up for equipment that is slow or fast to answer.

Table: Arguments of midi.offset

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `port` | whole number | Yes |  |  | The MIDI port, counted from 0: 0 is A, 1 is B, 2 is C and 3 is D. |
| `value` | number | No | -100 to 200 ms |  | The time in milliseconds. A negative number is earlier. Without it, 0. |

Changes: the setup of this computer, not the song.

```spl alone
midi.offset port=0 value=-12
```

The song does not change.

See also: [`midi.clock`](cmd-track.md#midi-clock), [`midi.port`](cmd-track.md#midi-port).

## midi.port

```text
midi.port port=WHOLE [value=WHOLE]
```

Chooses the MIDI output of the computer that a port sends to.

Table: Arguments of midi.port

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `port` | whole number | Yes |  |  | The MIDI port, counted from 0: 0 is A, 1 is B, 2 is C and 3 is D. |
| `value` | whole number | No |  |  | 0 is none, and the outputs of the computer follow from 1. A name works too. Without it, 0. |

Changes: the setup of this computer, not the song.

Errors: `THE HOST ROUTES THE MIDI` in the plugin, where the host does this.

This command has no example here. It needs a browser with MIDI turned on and a device. In the plugin, and on the machine that runs the examples, the host routes the MIDI.

See also: [`track.midiPort`](cmd-track.md#track-midiport), [`midi.web`](cmd-track.md#midi-web), [`midi.offset`](cmd-track.md#midi-offset).

## midi.source

```text
midi.source [value=WHOLE]
```

Chooses which tempo leads: the song's own, or one from outside.

Table: Arguments of midi.source

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | No | 0 or 1 |  | 0 is the song's tempo. 1 is the clock at the MIDI input, or the host's tempo in the plugin. Without it, 0. |

Changes: the setup of this computer, not the song.

```spl alone
midi.source value=0
```

The song does not change.

See also: [`midi.clockIn`](cmd-track.md#midi-clockin), [`midi.clock`](cmd-track.md#midi-clock).

## midi.web

```text
midi.web
```

Turns on MIDI in the browser, so that a MIDI keyboard plays STELLATE. The browser asks for permission the first time.

Errors: `THE HOST SENDS THE MIDI` in the plugin, which needs no permission.

This command has no example here. It needs a browser that has MIDI, and a person to give permission.

See also: [`midi.port`](cmd-track.md#midi-port), [`track.midiCh`](cmd-track.md#track-midich), [`zone.add`](cmd-track.md#zone-add).

## plugin.bypass

```text
plugin.bypass track=WHOLE slot=WHOLE
```

Turns a plug-in off, or on again. The song keeps this. It does not change the sound yet.

Table: Arguments of plugin.bypass

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `slot` | whole number | Yes |  |  | The place of the plug-in on its track, from 0 to 3. |

Needs: a plug-in, from `plugin.load`.

```spl alone
plugin.load track=1 plugin={pluginId: "a", name: "ONE", format: "CLAP"}
plugin.bypass track=1 slot=0
```

```result
song.tracks[1].extPlugins[0].bypass: was 0, now 1
```

See also: [`plugin.remove`](cmd-track.md#plugin-remove).

## plugin.freeze

```text
plugin.freeze track=WHOLE slot=WHOLE frozen=TRUE|WHOLE [frozenMediaId=WHOLE]
```

Marks a plug-in to play from a frozen recording. Nothing makes the recording yet.

Table: Arguments of plugin.freeze

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `slot` | whole number | Yes |  |  | The place of the plug-in on its track, from 0 to 3. |
| `frozen` | true or false or whole number | Yes |  |  | `true` for the recording, `false` for the plug-in. |
| `frozenMediaId` | whole number | No |  |  | The recording, by its number. |

Needs: a plug-in, from `plugin.load`.

```spl alone
plugin.load track=1 plugin={pluginId: "a", name: "ONE", format: "CLAP"}
plugin.freeze track=1 slot=0 frozen=true
```

```result
song.tracks[1].extPlugins[0].preferFreeze: was 0, now 1
song.tracks[1].extPlugins[0].state: was "Live", now "Frozen"
```

See also: [`plugin.load`](cmd-track.md#plugin-load).

## plugin.load

```text
plugin.load track=WHOLE [slot=WHOLE] plugin=MAP
```

Puts the name of a CLAP, AU or VST3 plug-in on a track. The song keeps this. It does not change the sound yet.

Table: Arguments of plugin.load

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `slot` | whole number | No |  |  | The place of the plug-in on its track, from 0 to 3. Left out, it is the next free place. |
| `plugin` | map | Yes |  |  | The plug-in: its `pluginId`, `name`, `vendor`, `format` and `bundlePath`. |

```spl alone
plugin.load track=1 plugin={pluginId: "a", name: "ONE", format: "CLAP"}
say song.tracks[1].extPlugins[0].name
```

```result
ONE
```

See also: [`plugin.remove`](cmd-track.md#plugin-remove).

## plugin.macro

```text
plugin.macro track=WHOLE slot=WHOLE index=WHOLE value=NUMBER
```

Sets one of the eight macro knobs of a plug-in. The song keeps this. It does not change the sound yet.

Table: Arguments of plugin.macro

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `slot` | whole number | Yes |  |  | The place of the plug-in on its track, from 0 to 3. |
| `index` | whole number | Yes |  |  | The macro, from 0 to 7. |
| `value` | number | Yes |  |  | The position of the knob, from 0 to 1. |

Needs: a plug-in, from `plugin.load`.

```spl alone
plugin.load track=1 plugin={pluginId: "a", name: "ONE", format: "CLAP"}
plugin.macro track=1 slot=0 index=0 value=0.8
```

```result
song.tracks[1].extPlugins[0].macros[0]: was 0.5, now 0.8
```

See also: [`plugin.load`](cmd-track.md#plugin-load).

## plugin.remove

```text
plugin.remove track=WHOLE slot=WHOLE
```

Takes a plug-in off a track.

Table: Arguments of plugin.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `slot` | whole number | Yes |  |  | The place of the plug-in on its track, from 0 to 3. |

Needs: a plug-in, from `plugin.load`.

```spl alone
plugin.load track=1 plugin={pluginId: "a", name: "ONE", format: "CLAP"}
plugin.remove track=1 slot=0
```

```result
song.tracks[1].extPlugins length: was 1, now 0
```

See also: [`plugin.load`](cmd-track.md#plugin-load).

## plugin.state

```text
plugin.state track=WHOLE slot=WHOLE state=TEXT
```

Notes how a plug-in is, such as live, missing or crashed.

Table: Arguments of plugin.state

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `slot` | whole number | Yes |  |  | The place of the plug-in on its track, from 0 to 3. |
| `state` | string | Yes |  |  | `"Empty"`, `"Live"`, `"Frozen"`, `"Crashed"`, `"Loading"` or `"Missing"`. |

Needs: a plug-in, from `plugin.load`.

```spl alone
plugin.load track=1 plugin={pluginId: "a", name: "ONE", format: "CLAP"}
plugin.state track=1 slot=0 state="Missing"
```

```result
song.tracks[1].extPlugins[0].state: was "Live", now "Missing"
```

See also: [`plugin.load`](cmd-track.md#plugin-load).

## track.add

```text
track.add [mode=WHOLE] [kind=TEXT] [apart=TRUE] [name=TEXT]
```

Adds a track at the end of the song and selects it. Its name is its kind and its number, such as `POLY 8`.

Table: Arguments of track.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mode` | whole number | No | 0, 1, 3, 4 |  | The kind of track: 0 is POLY, which plays chords, 1 is MONO, which plays one note at a time, 3 is a drum track with eight pads, and 4 is an AUDIO track for recordings. |
| `kind` | string | No | KEYS, DRUMS, VOICE |  | A track with a sound of its own ready: `"KEYS"` is a grand piano, `"DRUMS"` the drum kit the song has or eight pads, and `"VOICE"` a singer with words. It is used in place of `mode`. |
| `apart` | true or false | No |  |  | `true` leaves the new track out of every scene, so no section plays it yet. |
| `name` | string | No |  |  | What to call it. |

Needs: fewer than 32 tracks in the song.

Errors: `track.add REFUSED` when the song has 32 tracks, or when `kind` is not one of the three.

```spl alone
track.select track=7
track.remove
track.add mode=1
```

```result
song.tracks length: was 7, now 8
song.scenes[0].pats length: was 7, now 8
```

See also: [`track.addPreset`](cmd-track.md#track-addpreset), [`track.duplicate`](cmd-track.md#track-duplicate), [`track.remove`](cmd-track.md#track-remove), [`track.mode`](cmd-track.md#track-mode).

## track.addFree

```text
track.addFree [kind=TEXT] [timeBase=TEXT] [fps=NUMBER] [name=TEXT]
```

Adds a free track. Its clips stand anywhere along the song, off the grid and outside the scenes.

Table: Arguments of track.addFree

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `kind` | string | No |  |  | What its clips hold: `"MIDI"` for notes, `"AUDIO"` for recordings. |
| `timeBase` | string | No |  |  | What its times are counted in: `"SECONDS"`, `"BEATS"` or `"SMPTE"`. |
| `fps` | number | No |  |  | The frames in a second, for SMPTE. |
| `name` | string | No |  |  | The name of the track. |

Needs: fewer than 32 tracks in the song.

```spl alone
track.addFree kind="MIDI" timeBase="BEATS"
free.clipAdd clip={start: 2, dur: 4, name: "ONE"}
say song.tracks[song.tracks.length - 1].name
```

```result
FREE MIDI 9
```

See also: [`free.clipAdd`](cmd-audio.md#free-clipadd), [`track.setTimeBase`](cmd-track.md#track-settimebase).

## track.addPreset

```text
track.addPreset kind=TEXT name=TEXT [as=TEXT]
```

Adds a track that plays a sound or a drum kit from the library. The track has the name of the preset, and a bass or a lead makes a MONO track.

Table: Arguments of track.addPreset

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `kind` | string | Yes | kit, patch |  | `"kit"` for a drum kit, or `"patch"` for a sound. |
| `name` | string | Yes |  |  | The name of the preset, in capitals as the library shows it. |
| `as` | string | No |  |  | The name of the track, up to 24 letters. Without it, the name of the preset. |

Needs: fewer than 32 tracks in the song.

> **Note:** A name that is not in the library adds nothing, and no error is given.

```spl alone
track.select track=7
track.remove
track.addPreset kind="patch" name="SUB BASS"
```

```result
song.tracks length: was 7, now 8
song.scenes[0].pats length: was 7, now 8
```

See also: [`track.add`](cmd-track.md#track-add), [`preset.load`](cmd-sound.md#preset-load).

## track.autoMode

```text
track.autoMode [track=WHOLE] mode=TEXT
```

Keeps a word for how the track's fader would write automation. The song stores it, and nothing records from it yet.

Table: Arguments of track.autoMode

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Left out, it is the selected track. |
| `mode` | string | Yes |  |  | `"READ"`, `"TOUCH"`, `"LATCH"` or `"WRITE"`. |

```spl alone
track.autoMode track=0 mode="READ"
```

```result
song.tracks[0].autoMode: added "READ"
```

See also: [`track.addFree`](cmd-track.md#track-addfree).

## track.auxOut

```text
track.auxOut output=WHOLE track=WHOLE value=NUMBER
```

Chooses where an aux output of a track's rack goes: with the rack's main output, or to a bus of its own.

Table: Arguments of track.auxOut

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `output` | whole number | Yes |  |  | The output, 0 to 3: AUX OUT 1 to 4 in the rack. |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `value` | number | Yes | 0 to 16 |  | 0 is the main output of the rack, 1 is the first bus, 2 the second, and so on. The number after the last bus adds a bus and sends the output to it. |

```spl alone
bus.add
track.auxOut track=1 output=0 value=1
```

```result
song.tracks[1].auxOut: added [1,0,0,0]
```

See also: [`track.out`](cmd-track.md#track-out), [`bus.add`](cmd-track.md#bus-add), [Modular racks](../racks.md).

## track.bounceInPlace

```text
track.bounceInPlace [track=WHOLE] [from=WHOLE] [to=WHOLE]
```

Put the sound on a new audio track beside the original. Mute the original track. Without a range, take the whole song.

Table: Arguments of track.bounceInPlace

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. |
| `from` | whole number | No |  |  | First bar, counting from 1. |
| `to` | whole number | No |  |  | Last bar to include, counting from 1. |

This command has no example here. Rendering needs the open song and its recordings.

See also: [`track.freeze`](cmd-track.md#track-freeze), [`track.unfreeze`](cmd-track.md#track-unfreeze).

## track.capture

```text
track.capture [track=WHOLE] [tempo=TEXT] [bar=WHOLE]
```

On an audio track, print a new track from the given bar. On an instrument, keep the notes played in the last five minutes. When stopped, leave out `tempo` to get the suggested tempo and first beat.

Table: Arguments of track.capture

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. |
| `tempo` | string | No |  |  | Use "use", "half" or "double" for the suggested tempo, or "keep" to stay at the song tempo. |
| `bar` | whole number | No |  |  | Where to start when stopped, counting from 0. Without it, the chosen part. |

This command has no example here. Play some notes on the page first.

See also: [MIDI](../midi.md), [`song.tapTempo`](cmd-song.md#song-taptempo).

## track.clock

```text
track.clock value=NUMBER
```

Chooses what the patterns of the selected track do when a new section starts.

Table: Arguments of track.clock

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes | RESET, FREE | RESET | `"RESET"` starts the pattern again from its first step. `"FREE"` lets it carry on, so that a pattern of an odd length keeps moving against the others. |

```spl alone
track.select track=2
pattern.length value=12
track.clock value="FREE"
```

```result
song.tracks[2].clock: added "FREE"
```

See also: [`track.div`](cmd-track.md#track-div), [`pattern.length`](cmd-pattern.md#pattern-length).

## track.dac

```text
track.dac value=NUMBER
```

Chooses the output converter of the selected track, which colors its sound.

Table: Arguments of track.dac

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes | SONG, LADDER, CLEAN, 8-BIT | SONG | `"SONG"` uses the converter of the song. `"LADDER"` is a little warm and grainy, with 16 bits at 39 kHz. `"CLEAN"` adds nothing, and `"8-BIT"` has 8 bits at 32 kHz. |

```spl alone
track.select track=0
track.dac value="8-BIT"
```

```result
song.tracks[0].dac: added "8-BIT"
```

See also: [`insert.add`](cmd-insert.md#insert-add), [Ageing and loss](../aging.md).

## track.div

```text
track.div value=NUMBER
```

Sets how long each step of the selected track is.

Table: Arguments of track.div

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 1/8, 1/16, 1/32, 1/8 T, 1/16 T | 1 | The note value of a step. T is a triplet. The place in the list, counted from 0, works too. |

> **Note:** At 1/8 a pattern takes twice as long to play as at 1/16.

```spl alone
track.select track=3
track.div value="1/8"
```

```result
song.tracks[3].div: was 1, now 0
```

See also: [`pattern.length`](cmd-pattern.md#pattern-length), [`track.clock`](cmd-track.md#track-clock), [`track.groove`](cmd-track.md#track-groove).

## track.drums

```text
track.drums track=WHOLE [on=TRUE]
```

Shows or hides a row for each drum of a kit, under its track and in the mixer.

Table: Arguments of track.drums

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The drum track, counted from 0. |
| `on` | true or false | No |  |  | `true` shows the rows and `false` hides them. Without it, the command changes from one to the other. |

Needs: a track in DRUMS.

> **Note:** The command changes what the page shows, and not the song.

This command has no example here. It opens rows on the page, so there is nothing to see in the song.

See also: [`pad.mute`](cmd-drum.md#pad-mute), [`pad.solo`](cmd-drum.md#pad-solo), [`track.mode`](cmd-track.md#track-mode).

## track.duplicate

```text
track.duplicate [track=WHOLE]
```

Copies the selected track, or track `t`, with its sound, patterns and mixer settings. The copy goes after it and becomes the selected track.

Table: Arguments of track.duplicate

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track to copy. Without it, the selected one. |

Needs: fewer than 32 tracks in the song.

```spl alone
track.select track=7
track.remove
track.select track=1
track.duplicate
```

```result
song.tracks length: was 7, now 8
song.scenes[0].pats length: was 7, now 8
```

See also: [`track.add`](cmd-track.md#track-add), [`track.move`](cmd-track.md#track-move), [`pattern.duplicate`](cmd-pattern.md#pattern-duplicate).

## track.dynamics

```text
track.dynamics value=NUMBER
```

Sets how far apart the loud and soft notes of the track are.

Table: Arguments of track.dynamics

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 200 | 100 | 100 plays the notes as they are written, 0 makes them all alike, and 200 puts them twice as far apart. |

Changes: the field `dynamics` of the selected track.

```spl alone
track.select track=2
track.dynamics value=60
say song.tracks[2].dynamics
```

```result
60
```

See also: [`sel.velocity`](cmd-select.md#sel-velocity), [`track.level`](cmd-track.md#track-level).

## track.eq

```text
track.eq band=TEXT track=WHOLE value=NUMBER
```

Sets one control of the EQ of a track.

Table: Arguments of track.eq

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `band` | string | Yes | low, lowF, mid, midF, midQ, high, highF, mid2, mid2F, mid2Q, top |  | `"low"`, `"mid"`, `"mid2"` and `"high"` are the gains of the four bands. `"lowF"`, `"midF"`, `"mid2F"` and `"highF"` are their frequencies. `"midQ"` and `"mid2Q"` are how narrow the two middle bands are. `"top"` is a high cut. |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `value` | number | Yes | 0 to 127 |  | For a gain, 64 is 0 dB, 0 is -15 dB and 127 is +15 dB. For a frequency, 0 to 127 is 20 to 500 Hz for the low band, 200 Hz to 8 kHz for the middle ones and 1.5 to 16 kHz for the high one. For the high cut, 0 is off and 127 is 2 kHz. |

Errors: `track.eq REFUSED` when `band` is not one of the names.

```spl alone
track.eq track=2 band="low" value=50
track.eq track=2 band="high" value=76
```

```result
song.tracks[2].eq.high: was 64, now 76
```

See also: [`track.eqCut`](cmd-track.md#track-eqcut), [`track.eqOn`](cmd-track.md#track-eqon), [`bus.eq`](cmd-track.md#bus-eq), [Mixing](../mixing.md).

## track.eqCut

```text
track.eqCut track=WHOLE value=WHOLE
```

Sets the low cut of a track, which removes the sound below a frequency.

Table: Arguments of track.eqCut

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `value` | whole number | Yes | 0 to 127 |  | 0 is off, 64 is 100 Hz and 127 is 500 Hz. |

```spl alone
track.eqCut track=3 value=64
```

```result
song.tracks[3].eq: added a map
```

See also: [`track.eq`](cmd-track.md#track-eq), [`track.eqOn`](cmd-track.md#track-eqon).

## track.eqOn

```text
track.eqOn track=WHOLE
```

Turns the EQ of a track on or off. Its settings are kept while it is off.

Table: Arguments of track.eqOn

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |

```spl alone
track.eq track=2 band="low" value=50
track.eqOn track=2
```

```result
song.tracks[2].eq.on: was 1, now 0
```

See also: [`track.eq`](cmd-track.md#track-eq), [`track.eqCut`](cmd-track.md#track-eqcut).

## track.follow

```text
track.follow track=WHOLE value=WHOLE
```

Chooses how the notes of a track follow the chord track of the song.

Table: Arguments of track.follow

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `value` | whole number | Yes | 0 to 3: OFF, DEGREE, SEMITONE, CHORD TONES |  | 0 plays the notes as they are written. 1 moves them with the chord inside the scale. 2 transposes them by the root of the chord, and 3 moves each one to the nearest tone of the chord. |

Errors: `A DRUM TRACK FOLLOWS NOTHING: ITS FOLLOW IS OFF` when a drum track is given 1 to 3.

```spl alone
track.follow track=1 value=3
```

```result
song.tracks[1].follow: was "DEGREE", now "CHORD TONES"
```

See also: [`track.snap`](cmd-track.md#track-snap), [`chords`](lib-classics.md#chords).

## track.freeze

```text
track.freeze [track=WHOLE]
```

Render a track with its inserts and EQ. A take plays in its place. The fader, pan and sends still work. Run again to bring an old take up to date.

Table: Arguments of track.freeze

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. |

This command has no example here. Rendering needs the open song and its recordings.

See also: [`track.unfreeze`](cmd-track.md#track-unfreeze), [`track.bounceInPlace`](cmd-track.md#track-bounceinplace).

## track.groove

```text
track.groove value=NUMBER
```

Makes the selected track play late or early against the others.

Table: Arguments of track.groove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | -100 to 100 | 0 | How late: 100 is half a step. A negative number is early. |

```spl alone
track.select track=1
track.groove value=15
```

```result
song.tracks[1].groove: was 0, now 15
```

See also: [`track.human`](cmd-track.md#track-human), [`song.swing`](cmd-song.md#song-swing), [`rhythm.feel`](cmd-pattern.md#rhythm-feel).

## track.hand

```text
track.hand [hand=TEXT]
```

Select the other hand of the same instrument.

Table: Arguments of track.hand

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `hand` | string | No |  |  | Choose "left" or "right". Leave it out to switch hands. |

This command has no example here. Choose an instrument with two hands first.

See also: [`track.freeze`](cmd-track.md#track-freeze), [`track.groove`](cmd-track.md#track-groove), [`track.human`](cmd-track.md#track-human), [`track.knob`](cmd-track.md#track-knob).

## track.human

```text
track.human value=NUMBER
```

Sets how loosely the selected track plays: each note is a little off in time and in level. The notes in the pattern do not change.

Table: Arguments of track.human

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 0 | The amount. 0 plays exactly what is written. |

```spl alone
track.select track=2
track.human value=25
```

```result
song.tracks[2].human: was 0, now 25
```

See also: [`track.groove`](cmd-track.md#track-groove), [`rhythm.feel`](cmd-pattern.md#rhythm-feel).

## track.knob

```text
track.knob track=WHOLE key=TEXT value=NUMBER
```

Sets a knob of the instrument on a track, when the instrument is a studio or a rack.

Table: Arguments of track.knob

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `key` | string | Yes |  |  | The knob. In the Drone Lab, `v1.level` is the level of voice 1. `weight` is how long a change takes. `travel.store` keeps the sound as A to D. `travel.to` starts a move to one of them. |
| `value` | number | Yes |  |  | The value, in the units of the knob. For `travel.store` and `travel.to`, 1 to 4 is A to D. |

```spl alone
track.studio track=0 id="drone"
track.knob track=0 key="travel.store" value=1
track.knob track=0 key="v1.level" value=20
track.knob track=0 key="travel.store" value=2
track.knob track=0 key="travel.time" value=600
track.knob track=0 key="travel.to" value=1
```

```result
song.tracks[0].host.state.voices[0].level: was 20, now 90
song.tracks[0].host.state.travel: was null, now a map
```

See also: [`track.studio`](cmd-track.md#track-studio).

## track.knobs

```text
track.knobs track=WHOLE set=MAP
```

Sets several knobs of the instrument of a track in one step, when the instrument is a studio or a rack.

Table: Arguments of track.knobs

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `set` | map | Yes |  |  | The knobs, a map from the name of each to its value, as `track.knob` takes them. |

Needs: a track whose instrument is a studio, with those knobs. Changes: the settings of the instrument.

Errors: `track.knobs REFUSED` when the track has no studio, or a knob has no such name.

```spl alone
track.studio track=0 id="drone"
track.knobs track=0 set={"v1.level": 20, "weight": 500}
```

```result
song.tracks[0].host.state.voices[0].level: was 90, now 20
song.tracks[0].host.state.weight: was 0, now 500
```

See also: [`track.knob`](cmd-track.md#track-knob), [`track.studio`](cmd-track.md#track-studio).

## track.lang

```text
track.lang value=NUMBER
```

Sets the language of the words that the selected track sings.

Table: Arguments of track.lang

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes | EN, LA, JA | EN | `"EN"` is English, `"LA"` is church Latin and `"JA"` is Japanese. |

Needs: a melodic track.

```spl alone
track.select track=6
track.lang value="LA"
```

```result
song.tracks[6].lang: added "LA"
```

See also: [`track.wordsFrom`](cmd-track.md#track-wordsfrom), [`words.set`](cmd-words.md#words-set), [Voices and lyrics](../voices.md#a-choir).

## track.level

```text
track.level track=WHOLE value=NUMBER
```

Sets the fader of a track.

Table: Arguments of track.level

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `value` | number | Yes | 0 to 100 |  | The level: 100 is 0 dB, 80 is -1.9 dB, 50 is -6 dB and 0 is silence. |

```spl alone
track.level track=2 value=65
```

```result
song.tracks[2].level: was 80, now 65
```

See also: [`track.pan`](cmd-track.md#track-pan), [`track.mute`](cmd-track.md#track-mute), [`bus.level`](cmd-track.md#bus-level), [Mixing](../mixing.md).

## track.lock

```text
track.lock [to=TEXT] [pull=NUMBER] [grid=NUMBER] [time=NUMBER] [track=WHOLE]
```

Chooses the lines that notes are drawn to on a track, in the note editor and on the sheet of the Handwriting room.

Table: Arguments of track.lock

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `to` | string | No |  |  | `key` (the scale of the song), `chord` (the chord of the moment), `semi` (every key), `free` (no lines), or the id of a scale or tuning from [Music of the world](../theory.md), such as `scale/java/pelog-nem`. |
| `pull` | number | No |  |  | How strongly pitch goes to the lines, 0 to 100. |
| `grid` | number | No |  |  | The grid for time, in sixteenths, 0.25 to 16. |
| `time` | number | No |  |  | How strongly the starts of marks go to the grid, 0 to 100. |
| `track` | whole number | No |  |  | The track, counted from 0. |

```spl alone
track.select track=2
track.lock to="chord" pull=80
```

```result
song.tracks[2].lock: added {"to":"chord","pull":80,"grid":1,"time":0}
```

See also: [`track.snap`](cmd-track.md#track-snap), [`song.scale`](cmd-song.md#song-scale), [`chalk.draw`](cmd-labs.md#chalk-draw).

## track.lyric

```text
track.lyric value=NUMBER
```

Sets the words that a singing track takes when it is played by hand, one for each note. The words of a song are on its notes: see `words.section`.

Table: Arguments of track.lyric

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  | The words, in small letters, apart by spaces. |

Needs: a track that is not DRUMS. Changes: the field `lyric` of the selected track.

```spl alone
track.select track=6
track.lyric value="oh river"
say song.tracks[6].lyric
```

```result
oh river
```

See also: [`track.word`](cmd-track.md#track-word), [`words.flow`](cmd-words.md#words-flow).

## track.mic

```text
track.mic value=TEXT [near=NUMBER] [track=WHOLE]
```

Chooses the microphone that a track is heard through. The song is mixed again so that it sits as the microphone hears it.

Table: Arguments of track.mic

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The name of the microphone: `"Ribbon"`, `"Large condenser"`, `"Small omni"`, `"Stage dynamic"`, `"Carbon"` or `"Direct"`. `"OFF"` leaves the track to the console. |
| `near` | number | No |  |  | How near the microphone is, 0 to 30. Without it, the distance the microphone is made for. |
| `track` | whole number | No |  |  | The track. Without it, the selected track. |

Changes: the field `mic` of the track, and the mix that follows from it.

Errors: `track.mic REFUSED` when no microphone has that name.

```spl alone
track.mic track=2 value="Ribbon" near=2
say song.tracks[2].mic
```

```result
{name: "Ribbon", near: 2}
```

See also: [`mix.console`](cmd-mix.md#mix-console), [`mix.era`](cmd-mix.md#mix-era).

## track.midiCh

```text
track.midiCh track=WHOLE value=NUMBER
```

Sets the MIDI channel that plays a track. The track hears the notes on that channel that no zone takes, and the program changes.

Table: Arguments of track.midiCh

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `value` | number | Yes | 0 to 16 |  | The channel. 0 is off. |

```spl alone
track.midiCh track=2 value=5
```

```result
song.tracks[2].midiCh: was 3, now 5
```

See also: [`zone.ch`](cmd-track.md#zone-ch), [`track.midiOutCh`](cmd-track.md#track-midioutch), [`midi.web`](cmd-track.md#midi-web).

## track.midiLocal

```text
track.midiLocal track=WHOLE
```

Chooses whether STELLATE plays a track itself while the track sends its notes to other equipment. Each call changes it from on to off, or back.

Table: Arguments of track.midiLocal

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |

Changes: the field `midiLocal` of the track, where 0 leaves the notes to the equipment.

```spl alone
track.midiPort track=5 value="A"
track.midiLocal track=5
```

```result
song.tracks[5].midiLocal: added 0
```

See also: [`track.midiPort`](cmd-track.md#track-midiport), [`track.midiOutCh`](cmd-track.md#track-midioutch).

## track.midiOutCh

```text
track.midiOutCh track=WHOLE value=NUMBER
```

Sets the MIDI channel on which a track sends its notes. A track that has none set uses its own number, so track 0 sends on channel 1.

Table: Arguments of track.midiOutCh

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `value` | number | Yes | 1 to 16 |  | The channel. |

```spl alone
track.midiPort track=5 value="A"
track.midiOutCh track=5 value=3
```

```result
song.tracks[5].midiOutCh: added 3
```

See also: [`track.midiPort`](cmd-track.md#track-midiport), [`track.midiCh`](cmd-track.md#track-midich).

## track.midiPort

```text
track.midiPort track=WHOLE value=NUMBER
```

Chooses the MIDI port on which a track sends its notes.

Table: Arguments of track.midiPort

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `value` | number | Yes | OFF, A, B, C, D |  | The port. `"OFF"` sends nothing. |

```spl alone
track.midiPort track=5 value="A"
```

```result
song.tracks[5].midiPort: added 1
```

See also: [`midi.port`](cmd-track.md#midi-port), [`track.midiOutCh`](cmd-track.md#track-midioutch), [`track.midiLocal`](cmd-track.md#track-midilocal).

## track.mode

```text
track.mode mode=WHOLE
```

Changes the kind of the selected track. A track that becomes a drum track gets a drum kit if it has none.

Table: Arguments of track.mode

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mode` | whole number | Yes | 0 to 3 |  | 0 is POLY, with up to 32 voices. 1 is MONO, with one note at a time and glide. 2 is a drum track with eight pads, and 3 is an audio track. |

> **Note:** The numbers are not those of `track.add`, where a drum track is 3. The song keeps them as in `track.add`, with 4 for audio.

```spl alone
track.select track=3
track.mode mode=1
```

```result
song.tracks[3].mode: was 0, now 1
```

See also: [`track.add`](cmd-track.md#track-add), [`track.para`](cmd-track.md#track-para).

## track.move

```text
track.move from=WHOLE to=WHOLE
```

Moves a track to another place in the order and selects it.

Table: Arguments of track.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | whole number | Yes |  |  | The track to move, counted from 0. |
| `to` | whole number | Yes |  |  | Its new place, counted from 0. The tracks between move over by one. |

```spl alone
track.move from=4 to=1
say song.tracks[1].name
```

```result
PERC
```

See also: [`track.duplicate`](cmd-track.md#track-duplicate), [`track.remove`](cmd-track.md#track-remove).

## track.mute

```text
track.mute track=WHOLE
```

Silences a track, or plays it again if it was silent.

Table: Arguments of track.mute

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |

```spl alone
track.mute track=4
```

```result
song.tracks[4].mute: was 0, now 1
```

See also: [`track.solo`](cmd-track.md#track-solo), [`track.level`](cmd-track.md#track-level), [`cell.set`](cmd-pattern.md#cell-set).

## track.out

```text
track.out track=WHOLE value=NUMBER
```

Chooses where a track goes: straight to the master, or through a bus.

Table: Arguments of track.out

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `value` | number | Yes | 0 to 16 |  | 0 is the master, 1 is the first bus, 2 the second, and so on. The number after the last bus adds a bus and sends the track to it. |

```spl alone
bus.add
track.out track=0 value=1
track.out track=4 value=1
```

```result
song.tracks[4].out: added 1
```

See also: [`bus.add`](cmd-track.md#bus-add), [`bus.remove`](cmd-track.md#bus-remove), [Mixing](../mixing.md).

## track.pan

```text
track.pan track=WHOLE value=NUMBER
```

Places a track between left and right.

Table: Arguments of track.pan

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `value` | number | Yes | -100 to 100 |  | -100 is full left, 0 is the center and 100 is full right. |

```spl alone
track.pan track=4 value=-35
```

```result
song.tracks[4].pan: was 0, now -35
```

See also: [`track.width`](cmd-track.md#track-width), [`track.level`](cmd-track.md#track-level), [`bus.pan`](cmd-track.md#bus-pan).

## track.para

```text
track.para value=NUMBER
```

Makes the selected track paraphonic: all its notes share one filter and one amplifier.

Table: Arguments of track.para

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes | OFF, PARA, DIVIDE | OFF | `"OFF"` gives each note its own filter. `"PARA"` shares one between the notes. `"DIVIDE"` also makes every note from one top octave, as an electronic organ does. |

Needs: a track in POLY.

```spl alone
track.select track=3
track.para value="PARA"
```

```result
song.tracks[3].para: added "PARA"
```

See also: [`track.paraTrig`](cmd-track.md#track-paratrig), [`track.mode`](cmd-track.md#track-mode).

## track.paraTrig

```text
track.paraTrig value=NUMBER
```

Chooses which notes start the envelopes of a paraphonic track again.

Table: Arguments of track.paraTrig

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes | ANY, FIRST | ANY | `"ANY"` is every new note. `"FIRST"` is only a note that is played when no other sounds. |

Needs: a selected track in POLY, with `track.para` at PARA or DIVIDE.

```spl alone
track.select track=3
track.para value="PARA"
track.paraTrig value="FIRST"
```

```result
song.tracks[3].paraTrig: added "FIRST"
```

See also: [`track.para`](cmd-track.md#track-para).

## track.phase

```text
track.phase track=WHOLE
```

Inverts the polarity of a track, or puts it back. Use it when two tracks with the same source cancel each other.

Table: Arguments of track.phase

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |

```spl alone
track.phase track=1
```

```result
song.tracks[1].phase: added 1
```

See also: [`track.width`](cmd-track.md#track-width), [`track.eq`](cmd-track.md#track-eq).

## track.playsInto

```text
track.playsInto [track=WHOLE] value=NUMBER
```

Makes the notes of a track play another track's instrument, as the two hands of a pianist play one piano. The track has no sound of its own then: it uses the sound, the level and the effects of the other track.

Table: Arguments of track.playsInto

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track. The selected one when it is left out. |
| `value` | number | Yes | 0 to 8 |  | 0 gives the track its own instrument again. 1 is the first track, 2 the second, and so on: one more than the number in `t`. The name of a track works too. |

Needs: two melodic tracks or two drum tracks, and a track that plays its own instrument to play into.

```spl alone
track.playsInto track=3 value=3
say f"{song.tracks[3].name} plays into {song.tracks[2].name}"
```

```result
PAD plays into KEYS
```

See also: [`track.mute`](cmd-track.md#track-mute), [`track.out`](cmd-track.md#track-out), [`track.wordsFrom`](cmd-track.md#track-wordsfrom).

## track.remove

```text
track.remove [track=WHOLE]
```

Removes the selected track, or track `t`, with its patterns and sound. The tracks after it move down by one number.

Table: Arguments of track.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track to remove. Without it, the selected one. |

Needs: two tracks or more, because a song keeps at least one.

```spl alone
track.select track=7
track.remove
```

```result
song.tracks length: was 8, now 7
song.scenes[0].pats length: was 8, now 7
```

See also: [`track.add`](cmd-track.md#track-add), [`track.duplicate`](cmd-track.md#track-duplicate).

## track.rename

```text
track.rename track=WHOLE value=TEXT
```

Renames a track.

Table: Arguments of track.rename

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `value` | string | Yes |  |  | The new name. Only the first 24 characters are kept. |

```spl alone
track.rename track=2 value="EPIANO"
```

```result
song.tracks[2].name: was "KEYS", now "EPIANO"
```

See also: [`track.role`](cmd-track.md#track-role), [`pattern.name`](cmd-pattern.md#pattern-name), [`bus.rename`](cmd-track.md#bus-rename).

## track.role

```text
track.role track=WHOLE value=NUMBER
```

Tells the automatic mixer what part a track plays.

Table: Arguments of track.role

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `value` | string | Yes | AUTO, DRUMS, BASS, LEAD, VOICE, PAD, KEYS, OTHER |  | The part. `"AUTO"` lets the mixer work it out. |

```spl alone
track.role track=5 value="LEAD"
```

```result
song.tracks[5].role: was "AUTO", now "LEAD"
```

See also: [`track.level`](cmd-track.md#track-level), [Mixing](../mixing.md).

## track.select

```text
track.select track=WHOLE
```

Selects a track. The commands that have no argument for a track act on the selected one, and the editors show it.

Table: Arguments of track.select

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |

Errors: `track.select REFUSED` when the song has no track `t`.

```spl alone
track.select track=2
pattern.name value="VERSE"
```

```result
song.tracks[2].patterns[0].name: was "A", now "VERSE"
```

See also: [`pattern.launch`](cmd-pattern.md#pattern-launch), [`track.add`](cmd-track.md#track-add).

## track.send

```text
track.send send=WHOLE track=WHOLE value=NUMBER
```

Sets how much of a track goes to a bus.

Table: Arguments of track.send

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `send` | whole number | Yes |  |  | The bus it goes to, counted from 0. |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `value` | number | Yes | 0 to 100 |  | The amount. 0 sends nothing. |

```spl alone
bus.add type="VERBLAB"
track.send track=2 send=0 value=40
```

```result
song.tracks[2].sends[0]: was 0, now 40
```

See also: [`track.sendPre`](cmd-track.md#track-sendpre), [`bus.add`](cmd-track.md#bus-add), [Mixing](../mixing.md).

## track.sendPre

```text
track.sendPre send=WHOLE track=WHOLE
```

Changes a send of a track between before and after its fader. A send before the fader stays up when the track is turned down.

Table: Arguments of track.sendPre

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `send` | whole number | Yes |  |  | The bus it goes to, counted from 0. |
| `track` | whole number | Yes |  |  | The track, counted from 0. |

```spl alone
bus.add type="VERBLAB"
track.send track=2 send=0 value=40
track.sendPre track=2 send=0
```

```result
song.tracks[2].sendPre: added [1]
```

See also: [`track.send`](cmd-track.md#track-send), [`bus.sendPre`](cmd-track.md#bus-sendpre).

## track.setTimeBase

```text
track.setTimeBase [track=WHOLE] timeBase=TEXT [fps=NUMBER] [convert=TRUE]
```

Sets what the times of a free track are counted in.

Table: Arguments of track.setTimeBase

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Left out, it is the selected track. |
| `timeBase` | string | Yes |  |  | `"SECONDS"`, `"BEATS"` or `"SMPTE"`. |
| `fps` | number | No |  |  | The frames in a second, for SMPTE. |
| `convert` | true or false | No |  |  | `true` keeps every clip where it sounds now. |

```spl alone
track.addFree kind="MIDI" timeBase="BEATS"
free.clipAdd clip={start: 2, dur: 4, name: "ONE"}
track.setTimeBase timeBase="SECONDS" convert=true
```

```result
song.tracks[8].timeBase: changed
song.tracks[8].freeClips[0].id: changed
song.tracks[8].freeClips[0].start: changed
song.tracks[8].freeClips[0].dur: changed
```

See also: [`track.addFree`](cmd-track.md#track-addfree).

## track.shuffle

```text
track.shuffle value=NUMBER
```

Plays every second sixteenth of the selected track late. The song's swing comes on top of it, so one track can shuffle against the others.

Table: Arguments of track.shuffle

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 0 | How late: 100 is half a sixteenth. |

```spl alone
track.select track=1
track.shuffle value=33
```

```result
song.tracks[1].shuffle: was 0, now 33
```

See also: [`track.groove`](cmd-track.md#track-groove), [`track.human`](cmd-track.md#track-human), [`song.swing`](cmd-song.md#song-swing).

## track.snap

```text
track.snap
```

Turns the scale snap of the selected track on or off. With it on, notes that are drawn or moved in the note editor stay in the scale of the song.

```spl alone
track.select track=2
track.snap
```

```result
song.tracks[2].snap: was 1, now 0
```

See also: [`track.follow`](cmd-track.md#track-follow), [`song.scale`](cmd-song.md#song-scale).

## track.solo

```text
track.solo track=WHOLE
```

Solos a track, or stops soloing it. While any track is soloed, the tracks that are not are silent.

Table: Arguments of track.solo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |

```spl alone
track.solo track=1
```

```result
song.tracks[1].solo: was 0, now 1
```

See also: [`track.mute`](cmd-track.md#track-mute), [`bus.solo`](cmd-track.md#bus-solo).

## track.studio

```text
track.studio track=WHOLE id=TEXT [preset=TEXT] [state=MAP] [name=TEXT]
```

Gives a track a studio as its instrument, such as the Drone Lab. The notes of the track then play it.

Table: Arguments of track.studio

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `id` | string | Yes |  |  | The studio: `"drone"` for the Drone Lab, or `"s85"` for Stellate 85. |
| `preset` | string | No |  |  | One of the ready sounds of the studio, in capitals. Without it, the studio starts with its first sound. |
| `state` | map | No |  |  | Everything the studio is set to, as it keeps it. It is used in place of `preset`. |
| `name` | string | No |  |  | The name of the track. Without it, the track keeps its own. |

```spl alone
track.studio track=0 id="drone" preset="BRONZE SHADOW"
```

```result
song.tracks[0].mode: was 3, now 0
song.tracks[0].host: added a map
```

See also: [`track.knob`](cmd-track.md#track-knob).

## track.tuning

```text
track.tuning value=WHOLE
```

Gives the selected track a tuning of its own, or lets it use the tuning of the song.

Table: Arguments of track.tuning

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 12 |  | The tuning by name, such as `"JUST"`, or by its place in the list of tunings. 0 uses the tuning of the song. |

Needs: a melodic track.

```spl alone
track.select track=3
track.tuning value="JUST"
```

```result
song.tracks[3].tuning: added a map
```

See also: [`tuning.set`](cmd-track.md#tuning-set), [`song.tuning`](cmd-song.md#song-tuning), [Tunings and scales](../tunings.md).

## track.unfreeze

```text
track.unfreeze [track=WHOLE]
```

Return to the original notes, clips and effects. Keep changes made to the mix.

Table: Arguments of track.unfreeze

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. |

This command has no example here. It needs a frozen track.

See also: [`track.freeze`](cmd-track.md#track-freeze).

## track.vca

```text
track.vca track=WHOLE value=WHOLE
```

Makes the level of a track follow the VCA fader of a bus. The track can go anywhere in the mix.

Table: Arguments of track.vca

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. Left out, it is the selected track. |
| `value` | whole number | Yes |  |  | The bus, counted from 1. 0 is none. |

Needs: a bus, from `bus.add`.

```spl alone
bus.add
track.vca track=1 value=1
```

```result
song.tracks[1].vca: added 1
```

See also: [`bus.vca`](cmd-track.md#bus-vca).

## track.width

```text
track.width track=WHOLE value=NUMBER
```

Sets how wide a track is between left and right.

Table: Arguments of track.width

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `value` | number | Yes | 0 to 200 |  | 0 is mono, 100 leaves the sound as it is and 200 is twice as wide. |

```spl alone
track.width track=3 value=150
```

```result
song.tracks[3].width: added 150
```

See also: [`track.pan`](cmd-track.md#track-pan), [`track.phase`](cmd-track.md#track-phase).

## track.word

```text
track.word value=NUMBER
```

Sets which word of the lyric the track sings next. 0 is the first.

Table: Arguments of track.word

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 99999 | 0 | The word, counted from 0. |

Needs: a track that is not DRUMS. Changes: the field `word` of the selected track.

```spl alone
track.select track=6
track.lyric value="oh river"
track.word value=1
say song.tracks[6].word
```

```result
1
```

See also: [`track.lyric`](cmd-track.md#track-lyric).

## track.wordsFrom

```text
track.wordsFrom value=NUMBER
```

Makes the selected track sing the words of another track. Each note sings the syllable that sounds in the other track when the note starts.

Table: Arguments of track.wordsFrom

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 8 | -1 | 0 gives the track its own words again. 1 is the first track, 2 the second, and so on: one more than the number in `t`. |

Needs: a melodic track.

```spl alone
track.select track=5
track.wordsFrom value=7
say f"LEAD sings the words of {song.tracks[6].name}"
```

```result
LEAD sings the words of VOICE
```

See also: [`track.lang`](cmd-track.md#track-lang), [`words.set`](cmd-words.md#words-set), [`note.word`](cmd-pattern.md#note-word).

## tuning.carry

```text
tuning.carry [back=TRUE] [track=WHOLE]
```

Moves notes written on twelve keys to the keys of the tuning that sound nearest, so the tune stays the same.

Table: Arguments of tuning.carry

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `back` | true or false | No |  |  | Moves them the other way, to the nearest key of twelve. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, every track with notes. |

Needs: a tuning whose octave is not twelve keys. Changes: the notes of the patterns.

```spl alone
phrase.put track=2 bar=1 bars=1 text="c4@8 g4@8"
tuning.write text="31 equal"
tuning.carry
```

```result
song.tracks[2].patterns[0].notes[1].n: was 67, now 78
```

See also: [`tuning.write`](cmd-track.md#tuning-write), [Tunings and scales](../tunings.md).

## tuning.export

```text
tuning.export where=TEXT
```

Saves the tuning as a Scala file, which other synthesizers read.

Table: Arguments of tuning.export

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `where` | string | Yes | song, track |  | `"song"` for the tuning of the song, or `"track"` for the track's own tuning when it has one. |

This command has no example here. The file is handed to the browser to save, and a script has no page to save it.

See also: [`tuning.set`](cmd-track.md#tuning-set), [`tuning.import`](cmd-track.md#tuning-import).

## tuning.import

```text
tuning.import where=TEXT
```

Opens a window to choose a Scala file, and uses it as a tuning. A file that ends in .scl is a scale, and one that ends in .kbm places a scale on the keys.

Table: Arguments of tuning.import

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `where` | string | Yes | song, track |  | `"track"` for the selected track, or `"song"` for the whole song. |

Errors: `Open a scale (.scl) before its keyboard map` when a .kbm file is chosen and there is no tuning yet.

This command has no example here. It needs a file that a person chooses.

See also: [`tuning.set`](cmd-track.md#tuning-set), [`track.tuning`](cmd-track.md#track-tuning), [Tunings and scales](../tunings.md).

## tuning.kbm

```text
tuning.kbm [where=TEXT]
```

Saves which note each key plays, and the pitch it is tuned from, as a Scala keyboard map.

Table: Arguments of tuning.kbm

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `where` | string | No |  |  | `song` for the whole song, `track` for the selected track. Without it, the song. |

```spl alone
tuning.kbm where="song"
```

The song does not change.

See also: [`tuning.import`](cmd-track.md#tuning-import), [`tuning.write`](cmd-track.md#tuning-write).

## tuning.set

```text
tuning.set [tuning=MAP] where=TEXT
```

Sets a tuning from a list of cents, for the song or for the selected track.

Table: Arguments of tuning.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `tuning` | map | No |  |  | The tuning: a map with `name`, a string, `scale`, the steps above the root in cents with the octave as the last one, and `root`, the key that the scale starts on. |
| `where` | string | Yes | song, track |  | `"track"` for the selected track, or `"song"` for the whole song. |

> **Note:** The map is not checked. Give `scale` its full list, or the tuning has no effect.

```spl alone
tuning.set where="song" tuning={name: "FIVE EQUAL", scale: [240, 480, 720, 960, 1200], root: 60}
```

```result
song.tuning: added a map
```

See also: [`track.tuning`](cmd-track.md#track-tuning), [`tuning.import`](cmd-track.md#tuning-import), [Tunings and scales](../tunings.md).

## tuning.write

```text
tuning.write text=TEXT [where=TEXT]
```

Tunes the song, a track or the lines of a track's lock from one typed line.

Table: Arguments of tuning.write

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `text` | string | Yes |  |  | The tuning, such as `19 equal`, `13 of 3/1`, a list of ratios or cents, `harmonics 8-16`, `fifths 696.6 x12`, a name from the list, or `A=415`. |
| `where` | string | No |  |  | `song`, `track` or `lock`. Without it, the song. |

Changes: the song's tuning and reference, or the track's.

```spl alone
tuning.write text="19 equal"
```

```result
song.tuning: added a map
```

See also: [`song.ref`](cmd-song.md#song-ref), [`tuning.carry`](cmd-track.md#tuning-carry), [`tuning.set`](cmd-track.md#tuning-set), [Tunings and scales](../tunings.md).

## zone.add

```text
zone.add
```

Adds a zone that plays the selected track. The first zone has the whole keyboard, and the next one divides it at middle C.

Needs: fewer than 8 zones.

```spl alone
track.select track=1
zone.add
track.select track=5
zone.add
say song.zones
```

```result
[{t: 1, lo: 0, hi: 59}, {t: 5, lo: 60, hi: 127}]
```

See also: [`zone.lo`](cmd-track.md#zone-lo), [`zone.hi`](cmd-track.md#zone-hi), [`zone.track`](cmd-track.md#zone-track), [`zone.remove`](cmd-track.md#zone-remove).

## zone.ch

```text
zone.ch zone=WHOLE value=NUMBER
```

Sets the MIDI channel that a zone listens to.

Table: Arguments of zone.ch

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `zone` | whole number | Yes |  |  | The zone, counted from 0. |
| `value` | number | Yes | 0 to 16 |  | The channel. 0 is every channel. |

```spl alone
zone.add
zone.ch zone=0 value=2
```

```result
song.zones[0].ch: added 2
```

See also: [`track.midiCh`](cmd-track.md#track-midich), [`zone.track`](cmd-track.md#zone-track).

## zone.clear

```text
zone.clear
```

Removes every zone. The keyboard then plays the selected track again.

Errors: `THERE ARE NO ZONES` when there is nothing to remove.

```spl alone
zone.add
zone.clear
```

```result
song.zones: removed
```

See also: [`zone.remove`](cmd-track.md#zone-remove), [`zone.add`](cmd-track.md#zone-add).

## zone.hi

```text
zone.hi zone=WHOLE value=NUMBER
```

Sets the highest key of a zone. If the lowest key is above it, the lowest key moves down to it.

Table: Arguments of zone.hi

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `zone` | whole number | Yes |  |  | The zone, counted from 0. |
| `value` | number | Yes | 0 to 127 |  | The key. 60 is middle C. |

```spl alone
zone.add
zone.hi zone=0 value=59
```

```result
song.zones[0].hi: was 127, now 59
```

See also: [`zone.lo`](cmd-track.md#zone-lo), [`zone.learn`](cmd-track.md#zone-learn).

## zone.learn

```text
zone.learn zone=WHOLE end=TEXT
```

Waits for a key, and makes it the lowest or the highest key of a zone. A second call for the same end stops waiting.

Table: Arguments of zone.learn

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `zone` | whole number | Yes |  |  | The zone, counted from 0. |
| `end` | string | Yes | lo, hi |  | `"lo"` for the lowest key, or `"hi"` for the highest. |

```spl alone
zone.add
zone.learn zone=0 end="hi"
```

The song does not change.

See also: [`zone.lo`](cmd-track.md#zone-lo), [`zone.hi`](cmd-track.md#zone-hi).

## zone.lo

```text
zone.lo zone=WHOLE value=NUMBER
```

Sets the lowest key of a zone. If the highest key is below it, the highest key moves up to it.

Table: Arguments of zone.lo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `zone` | whole number | Yes |  |  | The zone, counted from 0. |
| `value` | number | Yes | 0 to 127 |  | The key. 60 is middle C. |

```spl alone
zone.add
zone.lo zone=0 value=48
```

```result
song.zones[0].lo: was 0, now 48
```

See also: [`zone.hi`](cmd-track.md#zone-hi), [`zone.learn`](cmd-track.md#zone-learn).

## zone.pedal

```text
zone.pedal zone=WHOLE
```

Chooses whether the sustain pedal holds the notes of a zone. Each call changes it from on to off, or back. It is on in a new zone.

Table: Arguments of zone.pedal

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `zone` | whole number | Yes |  |  | The zone, counted from 0. |

```spl alone
zone.add
zone.pedal zone=0
```

```result
song.zones[0].pedal: added 0
```

See also: [`zone.track`](cmd-track.md#zone-track), [`zone.add`](cmd-track.md#zone-add).

## zone.remove

```text
zone.remove zone=WHOLE
```

Removes one zone. The zones after it move down by one number.

Table: Arguments of zone.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `zone` | whole number | Yes |  |  | The zone, counted from 0. |

```spl alone
zone.add
zone.remove zone=0
```

```result
song.zones: removed
```

See also: [`zone.clear`](cmd-track.md#zone-clear), [`zone.add`](cmd-track.md#zone-add).

## zone.thru

```text
zone.thru zone=WHOLE value=NUMBER
```

Sends the keys that are played in a zone to a MIDI port as well, with the pedal and the pressure.

Table: Arguments of zone.thru

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `zone` | whole number | Yes |  |  | The zone, counted from 0. |
| `value` | number | Yes | OFF, A, B, C, D |  | The port: `"OFF"`, `"A"`, `"B"`, `"C"` or `"D"`. The channel is the output channel of the zone's track. |

```spl alone
zone.add
zone.thru zone=0 value="A"
```

```result
song.zones[0].thru: added 1
```

See also: [`track.midiOutCh`](cmd-track.md#track-midioutch), [`midi.port`](cmd-track.md#midi-port).

## zone.tr

```text
zone.tr zone=WHOLE value=NUMBER
```

Transposes the keys of a zone before they reach the track.

Table: Arguments of zone.tr

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `zone` | whole number | Yes |  |  | The zone, counted from 0. |
| `value` | number | Yes | -48 to 48 |  | The number of semitones. A negative number is lower. |

> **Note:** In a zone that plays a drum track, the lowest key plays the first pad.

```spl alone
zone.add
zone.tr zone=0 value=-12
```

```result
song.zones[0].tr: added -12
```

See also: [`zone.lo`](cmd-track.md#zone-lo), [`zone.track`](cmd-track.md#zone-track).

## zone.track

```text
zone.track zone=WHOLE value=NUMBER
```

Chooses the track that a zone plays.

Table: Arguments of zone.track

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `zone` | whole number | Yes |  |  | The zone, counted from 0. |
| `value` | number | Yes | 0 to 8 |  | The track, counted from 0. |

```spl alone
zone.add
zone.track zone=0 value=1
```

```result
song.zones[0].t: was 0, now 1
```

See also: [`zone.add`](cmd-track.md#zone-add), [`track.select`](cmd-track.md#track-select).

## zone.vhi

```text
zone.vhi zone=WHOLE value=NUMBER
```

Sets the hardest velocity that a zone plays. Harder notes pass it by, so two zones on the same keys can play two sounds.

Table: Arguments of zone.vhi

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `zone` | whole number | Yes |  |  | The zone, counted from 0. |
| `value` | number | Yes | 1 to 127 |  | The velocity. If the softest one is above it, the softest one moves down to it. |

```spl alone
zone.add
zone.vhi zone=0 value=90
```

```result
song.zones[0].vhi: added 90
```

See also: [`zone.vlo`](cmd-track.md#zone-vlo), [`zone.add`](cmd-track.md#zone-add).

## zone.vlo

```text
zone.vlo zone=WHOLE value=NUMBER
```

Sets the softest velocity that a zone plays. Softer notes pass it by.

Table: Arguments of zone.vlo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `zone` | whole number | Yes |  |  | The zone, counted from 0. |
| `value` | number | Yes | 1 to 127 |  | The velocity. If the hardest one is below it, the hardest one moves up to it. |

```spl alone
zone.add
zone.vlo zone=0 value=91
```

```result
song.zones[0].vlo: added 91
```

See also: [`zone.vhi`](cmd-track.md#zone-vhi), [`zone.add`](cmd-track.md#zone-add).

## Related topics

- [Mixing](../mixing.md)
- [The sound of a track](../sound.md)
- [Tunings and scales](../tunings.md)
- [Chords and voices](../chords.md)
