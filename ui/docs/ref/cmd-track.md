# Track, group and zone commands

<!-- reference -->

Track, group and zone commands.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`group.add`](#group-add) | Add a group bus: send tracks to it, give it inserts, EQ, a level and sends. |
| [`group.eq`](#group-eq) | Group EQ. |
| [`group.eqOn`](#group-eqon) | The group's EQ on or off. |
| [`group.level`](#group-level) | Group level. |
| [`group.mute`](#group-mute) | Mute the group. Member tracks keep their own sends. |
| [`group.pan`](#group-pan) | Group pan. |
| [`group.remove`](#group-remove) | Remove the group and send its tracks to the master. |
| [`group.rename`](#group-rename) | Rename the group. |
| [`group.select`](#group-select) | Edit the inserts of the group. |
| [`group.send`](#group-send) | Group send. |
| [`group.sendPre`](#group-sendpre) | A send of the group is POST, so it fades with the level. |
| [`group.solo`](#group-solo) | Solo the group. Other solos stay on. |
| [`midi.clock`](#midi-clock) | Clock out. |
| [`midi.clockIn`](#midi-clockin) | The input the clock comes from. |
| [`midi.offset`](#midi-offset) | Offset. |
| [`midi.port`](#midi-port) | Device. |
| [`midi.source`](#midi-source) | Which tempo leads, the machine's or the host's. |
| [`midi.tab`](#midi-tab) | Midi tab. |
| [`midi.web`](#midi-web) | Play from a MIDI keyboard on this computer. |
| [`track.add`](#track-add) | Chords and pads, up to eight voices. |
| [`track.addPreset`](#track-addpreset) | A track playing a preset. |
| [`track.clock`](#track-clock) | At a new section, RESET starts the patterns again. FREE keeps counting. |
| [`track.dac`](#track-dac) | This track's converter. SONG is the song's, now CLEAN. |
| [`track.div`](#track-div) | How long each step is. |
| [`track.dup`](#track-dup) | Duplicate the selected track. |
| [`track.eq`](#track-eq) | Drums eq. |
| [`track.eqCut`](#track-eqcut) | DRUMS low cut: off. |
| [`track.eqOn`](#track-eqon) | DRUMS's EQ on or off. |
| [`track.follow`](#track-follow) | Follow the chords: OFF. |
| [`track.groove`](#track-groove) | The track played late, up to half a step, or early below 0. |
| [`track.human`](#track-human) | How loosely the track plays: each note a little off in time and level. |
| [`track.lang`](#track-lang) | The language its words are in: English, church Latin or Japanese. |
| [`track.level`](#track-level) | DRUMS level, -12.7dB. |
| [`track.midiCh`](#track-midich) | DRUMS's MIDI channel. |
| [`track.midiLocal`](#track-midilocal) | The machine plays it as well. |
| [`track.midiOutCh`](#track-midioutch) | The channel its notes go out on. |
| [`track.midiPort`](#track-midiport) | The port DRUMS's notes go out on. |
| [`track.mode`](#track-mode) | Track kind. |
| [`track.move`](#track-move) | Reorder the tracks. |
| [`track.mute`](#track-mute) | Mute DRUMS. |
| [`track.out`](#track-out) | DRUMS goes to MASTER. |
| [`track.pan`](#track-pan) | DRUMS pan. |
| [`track.para`](#track-para) | One filter and amp for every key, or the divided top octave of an organ. |
| [`track.paraTrig`](#track-paratrig) | Whether every new key, or only the first, starts the envelopes. |
| [`track.phase`](#track-phase) | Invert the polarity of DRUMS. |
| [`track.remove`](#track-remove) | Remove the selected track. |
| [`track.rename`](#track-rename) | Rename the track. |
| [`track.role`](#track-role) | DRUMS's role in the mix: AUTO (as DRUMS,BASS,KEYS,PAD,DRUMS,LEAD,VOICE,KEYS). |
| [`track.select`](#track-select) | Edit DRUMS. |
| [`track.send`](#track-send) | Send. |
| [`track.sendPre`](#track-sendpre) | A send of DRUMS is POST, so it fades with the level. |
| [`track.snap`](#track-snap) | Keep drawn notes in the scale. |
| [`track.solo`](#track-solo) | Solo DRUMS. |
| [`track.tuning`](#track-tuning) | This track's tuning. SONG is the song's, now EQUAL. |
| [`track.width`](#track-width) | DRUMS width: 0 mono, 100 as is, 200 wide (mono sum kept). |
| [`track.wordsFrom`](#track-wordsfrom) | Sing another track's words, each note the syllable sounding as it starts. |
| [`tuning.import`](#tuning-import) | A Scala file: a scale, or a keyboard map over the tuning there. |
| [`tuning.set`](#tuning-set) | Set a tuning. |
| [`zone.add`](#zone-add) | Play DRUMS from every key. |
| [`zone.ch`](#zone-ch) | The MIDI channel it listens on. ALL: any. |
| [`zone.clear`](#zone-clear) | Remove every zone: keys play the selected track. |
| [`zone.hi`](#zone-hi) | The highest key the zone takes. |
| [`zone.learn`](#zone-learn) | Press a key to set the lowest. |
| [`zone.lo`](#zone-lo) | The lowest key the zone takes. |
| [`zone.pedal`](#zone-pedal) | The sustain pedal holds its notes. |
| [`zone.remove`](#zone-remove) | Remove the zone. |
| [`zone.thru`](#zone-thru) | Send its keys out as played. |
| [`zone.tr`](#zone-tr) | Semitones up or down. A drum zone starts at pad 1. |
| [`zone.track`](#zone-track) | The track the zone plays. |
| [`zone.vhi`](#zone-vhi) | The hardest note it takes. |
| [`zone.vlo`](#zone-vlo) | The softest note it takes. |

## group.add

```text
group.add
```

Add a group bus: send tracks to it, give it inserts, EQ, a level and sends.

See also: [`group.eq`](cmd-track.md#group-eq), [`group.eqOn`](cmd-track.md#group-eqon).

## group.eq

```text
group.eq band=TEXT g=WHOLE value=WHOLE
```

Group EQ.

Table: Arguments of group.eq

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `band` | string | Yes |  |  |  |
| `g` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`group.add`](cmd-track.md#group-add), [`group.eqOn`](cmd-track.md#group-eqon), [`group.level`](cmd-track.md#group-level).

## group.eqOn

```text
group.eqOn g=WHOLE
```

The group's EQ on or off.

Table: Arguments of group.eqOn

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `g` | whole number | Yes |  |  |  |

See also: [`group.add`](cmd-track.md#group-add), [`group.eq`](cmd-track.md#group-eq), [`group.level`](cmd-track.md#group-level), [`group.mute`](cmd-track.md#group-mute).

## group.level

```text
group.level g=WHOLE value=NUMBER
```

Group level.

Table: Arguments of group.level

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `g` | whole number | Yes |  |  |  |
| `value` | number | Yes | 0 to 100 |  |  |

See also: [`group.eq`](cmd-track.md#group-eq), [`group.eqOn`](cmd-track.md#group-eqon), [`group.mute`](cmd-track.md#group-mute), [`group.pan`](cmd-track.md#group-pan).

## group.mute

```text
group.mute g=WHOLE
```

Mute the group. Member tracks keep their own sends.

Table: Arguments of group.mute

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `g` | whole number | Yes |  |  |  |

See also: [`group.eqOn`](cmd-track.md#group-eqon), [`group.level`](cmd-track.md#group-level), [`group.pan`](cmd-track.md#group-pan), [`group.remove`](cmd-track.md#group-remove).

## group.pan

```text
group.pan g=WHOLE value=NUMBER
```

Group pan.

Table: Arguments of group.pan

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `g` | whole number | Yes |  |  |  |
| `value` | number | Yes | -100 to 100 |  |  |

See also: [`group.level`](cmd-track.md#group-level), [`group.mute`](cmd-track.md#group-mute), [`group.remove`](cmd-track.md#group-remove), [`group.rename`](cmd-track.md#group-rename).

## group.remove

```text
group.remove g=WHOLE
```

Remove the group and send its tracks to the master.

Table: Arguments of group.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `g` | whole number | Yes |  |  |  |

See also: [`group.mute`](cmd-track.md#group-mute), [`group.pan`](cmd-track.md#group-pan), [`group.rename`](cmd-track.md#group-rename), [`group.select`](cmd-track.md#group-select).

## group.rename

```text
group.rename g=WHOLE value=TEXT
```

Rename the group.

Table: Arguments of group.rename

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `g` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`group.pan`](cmd-track.md#group-pan), [`group.remove`](cmd-track.md#group-remove), [`group.select`](cmd-track.md#group-select), [`group.send`](cmd-track.md#group-send).

## group.select

```text
group.select g=WHOLE
```

Edit the inserts of the group.

Table: Arguments of group.select

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `g` | whole number | Yes |  |  |  |

See also: [`group.remove`](cmd-track.md#group-remove), [`group.rename`](cmd-track.md#group-rename), [`group.send`](cmd-track.md#group-send), [`group.sendPre`](cmd-track.md#group-sendpre).

## group.send

```text
group.send g=WHOLE k=WHOLE value=NUMBER
```

Group send.

Table: Arguments of group.send

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `g` | whole number | Yes |  |  |  |
| `k` | whole number | Yes |  |  |  |
| `value` | number | Yes | 0 to 100 |  |  |

See also: [`group.rename`](cmd-track.md#group-rename), [`group.select`](cmd-track.md#group-select), [`group.sendPre`](cmd-track.md#group-sendpre), [`group.solo`](cmd-track.md#group-solo).

## group.sendPre

```text
group.sendPre g=WHOLE k=WHOLE
```

A send of the group is POST, so it fades with the level.

Table: Arguments of group.sendPre

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `g` | whole number | Yes |  |  |  |
| `k` | whole number | Yes |  |  |  |

See also: [`group.select`](cmd-track.md#group-select), [`group.send`](cmd-track.md#group-send), [`group.solo`](cmd-track.md#group-solo).

## group.solo

```text
group.solo g=WHOLE
```

Solo the group. Other solos stay on.

Table: Arguments of group.solo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `g` | whole number | Yes |  |  |  |

See also: [`group.send`](cmd-track.md#group-send), [`group.sendPre`](cmd-track.md#group-sendpre).

## midi.clock

```text
midi.clock p=WHOLE
```

Clock out.

Table: Arguments of midi.clock

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `p` | whole number | Yes |  |  |  |

See also: [`midi.clockIn`](cmd-track.md#midi-clockin), [`midi.offset`](cmd-track.md#midi-offset).

## midi.clockIn

```text
midi.clockIn [value=WHOLE]
```

The input the clock comes from.

Table: Arguments of midi.clockIn

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | No |  |  |  |

See also: [`midi.clock`](cmd-track.md#midi-clock), [`midi.offset`](cmd-track.md#midi-offset), [`midi.port`](cmd-track.md#midi-port).

## midi.offset

```text
midi.offset p=WHOLE [value=NUMBER]
```

Offset.

Table: Arguments of midi.offset

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `p` | whole number | Yes |  |  |  |
| `value` | number | No |  |  |  |

See also: [`midi.clock`](cmd-track.md#midi-clock), [`midi.clockIn`](cmd-track.md#midi-clockin), [`midi.port`](cmd-track.md#midi-port), [`midi.source`](cmd-track.md#midi-source).

## midi.port

```text
midi.port p=WHOLE [value=WHOLE]
```

Device.

Table: Arguments of midi.port

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `p` | whole number | Yes |  |  |  |
| `value` | whole number | No |  |  |  |

See also: [`midi.clockIn`](cmd-track.md#midi-clockin), [`midi.offset`](cmd-track.md#midi-offset), [`midi.source`](cmd-track.md#midi-source), [`midi.tab`](cmd-track.md#midi-tab).

## midi.source

```text
midi.source [value=WHOLE]
```

Which tempo leads, the machine's or the host's.

Table: Arguments of midi.source

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | No |  |  |  |

See also: [`midi.offset`](cmd-track.md#midi-offset), [`midi.port`](cmd-track.md#midi-port), [`midi.tab`](cmd-track.md#midi-tab), [`midi.web`](cmd-track.md#midi-web).

## midi.tab

```text
midi.tab v=WHOLE
```

Midi tab.

Table: Arguments of midi.tab

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | Yes |  |  |  |

See also: [`midi.port`](cmd-track.md#midi-port), [`midi.source`](cmd-track.md#midi-source), [`midi.web`](cmd-track.md#midi-web).

## midi.web

```text
midi.web
```

Play from a MIDI keyboard on this computer.

See also: [`midi.source`](cmd-track.md#midi-source), [`midi.tab`](cmd-track.md#midi-tab).

## track.add

```text
track.add mode=WHOLE
```

Chords and pads, up to eight voices.

Table: Arguments of track.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mode` | whole number | Yes |  |  |  |

See also: [`track.addPreset`](cmd-track.md#track-addpreset), [`track.clock`](cmd-track.md#track-clock).

## track.addPreset

```text
track.addPreset kind=TEXT name=TEXT
```

A track playing a preset.

Table: Arguments of track.addPreset

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `kind` | string | Yes |  |  |  |
| `name` | string | Yes |  |  |  |

See also: [`track.add`](cmd-track.md#track-add), [`track.clock`](cmd-track.md#track-clock), [`track.dac`](cmd-track.md#track-dac).

## track.clock

```text
track.clock value=NUMBER
```

At a new section, RESET starts the patterns again. FREE keeps counting.

Table: Arguments of track.clock

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  | RESET |  |

```spl alone
track.clock value="FREE"
```

```result
song.tracks[0].clock: added "FREE"
```

See also: [`track.add`](cmd-track.md#track-add), [`track.addPreset`](cmd-track.md#track-addpreset), [`track.dac`](cmd-track.md#track-dac), [`track.div`](cmd-track.md#track-div).

## track.dac

```text
track.dac value=NUMBER
```

This track's converter. SONG is the song's, now CLEAN.

Table: Arguments of track.dac

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  | SONG |  |

```spl alone
track.dac value="8-BIT"
```

```result
song.tracks[0].dac: added "8-BIT"
```

See also: [`track.addPreset`](cmd-track.md#track-addpreset), [`track.clock`](cmd-track.md#track-clock), [`track.div`](cmd-track.md#track-div), [`track.dup`](cmd-track.md#track-dup).

## track.div

```text
track.div value=NUMBER
```

How long each step is.

Table: Arguments of track.div

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 4 | 1 |  |

```spl alone
track.div value=4
```

```result
song.tracks[0].div: was 1, now 4
```

See also: [`track.clock`](cmd-track.md#track-clock), [`track.dac`](cmd-track.md#track-dac), [`track.dup`](cmd-track.md#track-dup), [`track.eq`](cmd-track.md#track-eq).

## track.dup

```text
track.dup
```

Duplicate the selected track.

See also: [`track.dac`](cmd-track.md#track-dac), [`track.div`](cmd-track.md#track-div), [`track.eq`](cmd-track.md#track-eq), [`track.eqCut`](cmd-track.md#track-eqcut).

## track.eq

```text
track.eq band=TEXT t=WHOLE value=NUMBER
```

Drums eq.

Table: Arguments of track.eq

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `band` | string | Yes |  |  |  |
| `t` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

```spl alone
track.eq t=6 band="midQ" value=50
```

```result
song.tracks[6].eq: added a map
```

See also: [`track.div`](cmd-track.md#track-div), [`track.dup`](cmd-track.md#track-dup), [`track.eqCut`](cmd-track.md#track-eqcut), [`track.eqOn`](cmd-track.md#track-eqon).

## track.eqCut

```text
track.eqCut t=WHOLE value=WHOLE
```

DRUMS low cut: off.

Table: Arguments of track.eqCut

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

```spl alone
track.eqCut t=6 value=87
```

```result
song.tracks[6].eq: added a map
```

See also: [`track.dup`](cmd-track.md#track-dup), [`track.eq`](cmd-track.md#track-eq), [`track.eqOn`](cmd-track.md#track-eqon), [`track.follow`](cmd-track.md#track-follow).

## track.eqOn

```text
track.eqOn t=WHOLE
```

DRUMS's EQ on or off.

Table: Arguments of track.eqOn

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |

```spl alone
track.eqOn t=6
```

```result
song.tracks[6].eq: added a map
```

See also: [`track.eq`](cmd-track.md#track-eq), [`track.eqCut`](cmd-track.md#track-eqcut), [`track.follow`](cmd-track.md#track-follow), [`track.groove`](cmd-track.md#track-groove).

## track.follow

```text
track.follow t=WHOLE value=WHOLE
```

Follow the chords: OFF.

Table: Arguments of track.follow

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

```spl alone
track.follow t=7 value=2
```

```result
song.tracks[7].follow: was "DEGREE", now "SEMITONE"
```

See also: [`track.eqCut`](cmd-track.md#track-eqcut), [`track.eqOn`](cmd-track.md#track-eqon), [`track.groove`](cmd-track.md#track-groove), [`track.human`](cmd-track.md#track-human).

## track.groove

```text
track.groove value=NUMBER
```

The track played late, up to half a step, or early below 0.

Table: Arguments of track.groove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | -100 to 100 | 0 |  |

```spl alone
track.groove value=68
```

```result
song.tracks[0].groove: was 0, now 68
```

See also: [`track.eqOn`](cmd-track.md#track-eqon), [`track.follow`](cmd-track.md#track-follow), [`track.human`](cmd-track.md#track-human), [`track.lang`](cmd-track.md#track-lang).

## track.human

```text
track.human value=NUMBER
```

How loosely the track plays: each note a little off in time and level.

Table: Arguments of track.human

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 0 |  |

```spl alone
track.human value=84
```

```result
song.tracks[0].human: was 0, now 84
```

See also: [`track.follow`](cmd-track.md#track-follow), [`track.groove`](cmd-track.md#track-groove), [`track.lang`](cmd-track.md#track-lang), [`track.level`](cmd-track.md#track-level).

## track.lang

```text
track.lang value=NUMBER
```

The language its words are in: English, church Latin or Japanese.

Table: Arguments of track.lang

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  | EN |  |

```spl alone
track.select t=1
track.lang value="JA"
```

```result
song.tracks[1].lang: added "JA"
```

See also: [`track.groove`](cmd-track.md#track-groove), [`track.human`](cmd-track.md#track-human), [`track.level`](cmd-track.md#track-level), [`track.midiCh`](cmd-track.md#track-midich).

## track.level

```text
track.level t=WHOLE value=NUMBER
```

DRUMS level, -12.7dB.

Table: Arguments of track.level

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |
| `value` | number | Yes | 0 to 100 |  |  |

```spl alone
track.level t=6 value=69
```

```result
song.tracks[6].level: was 80, now 69
```

See also: [`track.human`](cmd-track.md#track-human), [`track.lang`](cmd-track.md#track-lang), [`track.midiCh`](cmd-track.md#track-midich), [`track.midiLocal`](cmd-track.md#track-midilocal).

## track.midiCh

```text
track.midiCh t=WHOLE value=NUMBER
```

DRUMS's MIDI channel.

Table: Arguments of track.midiCh

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |
| `value` | number | Yes | 0 to 16 |  |  |

```spl alone
track.midiCh t=6 value=11
```

```result
song.tracks[6].midiCh: was 7, now 11
```

See also: [`track.lang`](cmd-track.md#track-lang), [`track.level`](cmd-track.md#track-level), [`track.midiLocal`](cmd-track.md#track-midilocal), [`track.midiOutCh`](cmd-track.md#track-midioutch).

## track.midiLocal

```text
track.midiLocal t=WHOLE
```

The machine plays it as well.

Table: Arguments of track.midiLocal

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |

```spl alone
track.midiLocal t=6
```

```result
song.tracks[6].midiLocal: added 0
```

See also: [`track.level`](cmd-track.md#track-level), [`track.midiCh`](cmd-track.md#track-midich), [`track.midiOutCh`](cmd-track.md#track-midioutch), [`track.midiPort`](cmd-track.md#track-midiport).

## track.midiOutCh

```text
track.midiOutCh t=WHOLE value=NUMBER
```

The channel its notes go out on.

Table: Arguments of track.midiOutCh

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |
| `value` | number | Yes | 1 to 16 |  |  |

```spl alone
track.midiOutCh t=6 value=11
```

```result
song.tracks[6].midiOutCh: added 11
```

See also: [`track.midiCh`](cmd-track.md#track-midich), [`track.midiLocal`](cmd-track.md#track-midilocal), [`track.midiPort`](cmd-track.md#track-midiport), [`track.mode`](cmd-track.md#track-mode).

## track.midiPort

```text
track.midiPort t=WHOLE value=NUMBER
```

The port DRUMS's notes go out on.

Table: Arguments of track.midiPort

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |
| `value` | number | Yes | 0 to 4 |  |  |

```spl alone
track.midiPort t=6 value=3
```

```result
song.tracks[6].midiPort: added 3
```

See also: [`track.midiLocal`](cmd-track.md#track-midilocal), [`track.midiOutCh`](cmd-track.md#track-midioutch), [`track.mode`](cmd-track.md#track-mode), [`track.move`](cmd-track.md#track-move).

## track.mode

```text
track.mode v=WHOLE
```

Track kind.

Table: Arguments of track.mode

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | Yes |  |  |  |

```spl alone
track.mode v=3
```

```result
song.tracks[0].mode: was 3, now 4
song.tracks[0].follow: was "OFF", now "DEGREE"
song.tracks[0].clips: added []
```

See also: [`track.midiOutCh`](cmd-track.md#track-midioutch), [`track.midiPort`](cmd-track.md#track-midiport), [`track.move`](cmd-track.md#track-move), [`track.mute`](cmd-track.md#track-mute).

## track.move

```text
track.move from=WHOLE to=WHOLE
```

Reorder the tracks.

Table: Arguments of track.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | whole number | Yes |  |  |  |
| `to` | whole number | Yes |  |  |  |

```spl alone
track.move from=6 to=5
```

```result
song.tracks[5].name: was "LEAD", now "VOICE"
song.tracks[5].color: was "SKY", now "PURPLE"
song.tracks[5].mode: was 1, now 0
song.tracks[5].midiCh: was 6, now 7
and 4 more changes
```

See also: [`track.midiPort`](cmd-track.md#track-midiport), [`track.mode`](cmd-track.md#track-mode), [`track.mute`](cmd-track.md#track-mute), [`track.out`](cmd-track.md#track-out).

## track.mute

```text
track.mute t=WHOLE
```

Mute DRUMS.

Table: Arguments of track.mute

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |

```spl alone
track.mute t=6
```

```result
song.tracks[6].mute: was 0, now 1
```

See also: [`track.mode`](cmd-track.md#track-mode), [`track.move`](cmd-track.md#track-move), [`track.out`](cmd-track.md#track-out), [`track.pan`](cmd-track.md#track-pan).

## track.out

```text
track.out t=WHOLE value=NUMBER
```

DRUMS goes to MASTER.

Table: Arguments of track.out

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |
| `value` | number | Yes | 0 to 4 |  |  |

```spl alone
track.out t=6 value=0
```

```result
song.tracks[6].out: added 0
```

See also: [`track.move`](cmd-track.md#track-move), [`track.mute`](cmd-track.md#track-mute), [`track.pan`](cmd-track.md#track-pan), [`track.para`](cmd-track.md#track-para).

## track.pan

```text
track.pan t=WHOLE value=NUMBER
```

DRUMS pan.

Table: Arguments of track.pan

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |
| `value` | number | Yes | -100 to 100 |  |  |

```spl alone
track.pan t=6 value=37
```

```result
song.tracks[6].pan: was 0, now 37
```

See also: [`track.mute`](cmd-track.md#track-mute), [`track.out`](cmd-track.md#track-out), [`track.para`](cmd-track.md#track-para), [`track.paraTrig`](cmd-track.md#track-paratrig).

## track.para

```text
track.para value=NUMBER
```

One filter and amp for every key, or the divided top octave of an organ.

Table: Arguments of track.para

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  | OFF |  |

See also: [`track.out`](cmd-track.md#track-out), [`track.pan`](cmd-track.md#track-pan), [`track.paraTrig`](cmd-track.md#track-paratrig), [`track.phase`](cmd-track.md#track-phase).

## track.paraTrig

```text
track.paraTrig value=NUMBER
```

Whether every new key, or only the first, starts the envelopes.

Table: Arguments of track.paraTrig

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  | ANY |  |

See also: [`track.pan`](cmd-track.md#track-pan), [`track.para`](cmd-track.md#track-para), [`track.phase`](cmd-track.md#track-phase), [`track.remove`](cmd-track.md#track-remove).

## track.phase

```text
track.phase t=WHOLE
```

Invert the polarity of DRUMS.

Table: Arguments of track.phase

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |

```spl alone
track.phase t=6
```

```result
song.tracks[6].phase: added 1
```

See also: [`track.para`](cmd-track.md#track-para), [`track.paraTrig`](cmd-track.md#track-paratrig), [`track.remove`](cmd-track.md#track-remove), [`track.rename`](cmd-track.md#track-rename).

## track.remove

```text
track.remove
```

Remove the selected track.

```spl alone
track.remove
```

```result
song.tracks length: was 8, now 7
song.scenes[0].pats length: was 8, now 7
```

See also: [`track.paraTrig`](cmd-track.md#track-paratrig), [`track.phase`](cmd-track.md#track-phase), [`track.rename`](cmd-track.md#track-rename), [`track.role`](cmd-track.md#track-role).

## track.rename

```text
track.rename t=WHOLE value=TEXT
```

Rename the track.

Table: Arguments of track.rename

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

```spl alone
track.rename t=6 value="T67"
```

```result
song.tracks[6].name: was "VOICE", now "T67"
```

See also: [`track.phase`](cmd-track.md#track-phase), [`track.remove`](cmd-track.md#track-remove), [`track.role`](cmd-track.md#track-role), [`track.select`](cmd-track.md#track-select).

## track.role

```text
track.role t=WHOLE value=NUMBER
```

DRUMS's role in the mix: AUTO (as DRUMS,BASS,KEYS,PAD,DRUMS,LEAD,VOICE,KEYS).

Table: Arguments of track.role

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

```spl alone
track.role t=6 value="PAD"
```

```result
song.tracks[6].role: was "AUTO", now "PAD"
```

See also: [`track.remove`](cmd-track.md#track-remove), [`track.rename`](cmd-track.md#track-rename), [`track.select`](cmd-track.md#track-select), [`track.send`](cmd-track.md#track-send).

## track.select

```text
track.select t=WHOLE
```

Edit DRUMS.

Table: Arguments of track.select

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |

```spl alone
track.select t=6
```

The song does not change.

See also: [`track.rename`](cmd-track.md#track-rename), [`track.role`](cmd-track.md#track-role), [`track.send`](cmd-track.md#track-send), [`track.sendPre`](cmd-track.md#track-sendpre).

## track.send

```text
track.send k=WHOLE t=WHOLE value=NUMBER
```

Send.

Table: Arguments of track.send

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `t` | whole number | Yes |  |  |  |
| `value` | number | Yes | 0 to 100 |  |  |

```spl alone
track.send t=6 k=2 value=40
```

```result
song.tracks[6].sends[2]: was 0, now 40
```

See also: [`track.role`](cmd-track.md#track-role), [`track.select`](cmd-track.md#track-select), [`track.sendPre`](cmd-track.md#track-sendpre), [`track.snap`](cmd-track.md#track-snap).

## track.sendPre

```text
track.sendPre k=WHOLE t=WHOLE
```

A send of DRUMS is POST, so it fades with the level.

Table: Arguments of track.sendPre

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `t` | whole number | Yes |  |  |  |

```spl alone
track.sendPre t=6 k=2
```

```result
song.tracks[6].sendPre: added [0,0,1]
```

See also: [`track.select`](cmd-track.md#track-select), [`track.send`](cmd-track.md#track-send), [`track.snap`](cmd-track.md#track-snap), [`track.solo`](cmd-track.md#track-solo).

## track.snap

```text
track.snap
```

Keep drawn notes in the scale.

```spl alone
track.snap
```

```result
song.tracks[0].snap: was 1, now 0
```

See also: [`track.send`](cmd-track.md#track-send), [`track.sendPre`](cmd-track.md#track-sendpre), [`track.solo`](cmd-track.md#track-solo), [`track.tuning`](cmd-track.md#track-tuning).

## track.solo

```text
track.solo t=WHOLE
```

Solo DRUMS.

Table: Arguments of track.solo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |

```spl alone
track.solo t=6
```

```result
song.tracks[6].solo: was 0, now 1
```

See also: [`track.sendPre`](cmd-track.md#track-sendpre), [`track.snap`](cmd-track.md#track-snap), [`track.tuning`](cmd-track.md#track-tuning), [`track.width`](cmd-track.md#track-width).

## track.tuning

```text
track.tuning value=WHOLE
```

This track's tuning. SONG is the song's, now EQUAL.

Table: Arguments of track.tuning

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

```spl alone
track.select t=1
track.tuning value=10
```

```result
song.tracks[1].tuning: added a map
```

See also: [`track.snap`](cmd-track.md#track-snap), [`track.solo`](cmd-track.md#track-solo), [`track.width`](cmd-track.md#track-width), [`track.wordsFrom`](cmd-track.md#track-wordsfrom).

## track.width

```text
track.width t=WHOLE value=NUMBER
```

DRUMS width: 0 mono, 100 as is, 200 wide (mono sum kept).

Table: Arguments of track.width

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |
| `value` | number | Yes | 0 to 200 |  |  |

```spl alone
track.width t=6 value=137
```

```result
song.tracks[6].width: added 137
```

See also: [`track.solo`](cmd-track.md#track-solo), [`track.tuning`](cmd-track.md#track-tuning), [`track.wordsFrom`](cmd-track.md#track-wordsfrom).

## track.wordsFrom

```text
track.wordsFrom value=NUMBER
```

Sing another track's words, each note the syllable sounding as it starts.

Table: Arguments of track.wordsFrom

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | -1 to 15 | -1 |  |

```spl alone
track.select t=1
track.wordsFrom value=7
```

```result
song.tracks[1].wordsFrom: added 6
```

See also: [`track.tuning`](cmd-track.md#track-tuning), [`track.width`](cmd-track.md#track-width).

## tuning.import

```text
tuning.import where=TEXT
```

A Scala file: a scale, or a keyboard map over the tuning there.

Table: Arguments of tuning.import

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `where` | string | Yes |  |  |  |

See also: [`tuning.set`](cmd-track.md#tuning-set).

## tuning.set

```text
tuning.set t=MAP where=TEXT
```

Set a tuning.

Table: Arguments of tuning.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | map | Yes |  |  |  |
| `where` | string | Yes |  |  |  |

See also: [`tuning.import`](cmd-track.md#tuning-import).

## zone.add

```text
zone.add
```

Play DRUMS from every key.

See also: [`zone.ch`](cmd-track.md#zone-ch), [`zone.clear`](cmd-track.md#zone-clear).

## zone.ch

```text
zone.ch z=WHOLE value=NUMBER
```

The MIDI channel it listens on. ALL: any.

Table: Arguments of zone.ch

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `z` | whole number | Yes |  |  |  |
| `value` | number | Yes | 0 to 16 |  |  |

See also: [`zone.add`](cmd-track.md#zone-add), [`zone.clear`](cmd-track.md#zone-clear), [`zone.hi`](cmd-track.md#zone-hi).

## zone.clear

```text
zone.clear
```

Remove every zone: keys play the selected track.

See also: [`zone.add`](cmd-track.md#zone-add), [`zone.ch`](cmd-track.md#zone-ch), [`zone.hi`](cmd-track.md#zone-hi), [`zone.learn`](cmd-track.md#zone-learn).

## zone.hi

```text
zone.hi z=WHOLE value=NUMBER
```

The highest key the zone takes.

Table: Arguments of zone.hi

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `z` | whole number | Yes |  |  |  |
| `value` | number | Yes | 0 to 127 |  |  |

See also: [`zone.ch`](cmd-track.md#zone-ch), [`zone.clear`](cmd-track.md#zone-clear), [`zone.learn`](cmd-track.md#zone-learn), [`zone.lo`](cmd-track.md#zone-lo).

## zone.learn

```text
zone.learn z=WHOLE end=TEXT
```

Press a key to set the lowest.

Table: Arguments of zone.learn

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `z` | whole number | Yes |  |  |  |
| `end` | string | Yes |  |  |  |

See also: [`zone.clear`](cmd-track.md#zone-clear), [`zone.hi`](cmd-track.md#zone-hi), [`zone.lo`](cmd-track.md#zone-lo), [`zone.pedal`](cmd-track.md#zone-pedal).

## zone.lo

```text
zone.lo z=WHOLE value=NUMBER
```

The lowest key the zone takes.

Table: Arguments of zone.lo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `z` | whole number | Yes |  |  |  |
| `value` | number | Yes | 0 to 127 |  |  |

See also: [`zone.hi`](cmd-track.md#zone-hi), [`zone.learn`](cmd-track.md#zone-learn), [`zone.pedal`](cmd-track.md#zone-pedal), [`zone.remove`](cmd-track.md#zone-remove).

## zone.pedal

```text
zone.pedal z=WHOLE
```

The sustain pedal holds its notes.

Table: Arguments of zone.pedal

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `z` | whole number | Yes |  |  |  |

See also: [`zone.learn`](cmd-track.md#zone-learn), [`zone.lo`](cmd-track.md#zone-lo), [`zone.remove`](cmd-track.md#zone-remove), [`zone.thru`](cmd-track.md#zone-thru).

## zone.remove

```text
zone.remove z=WHOLE
```

Remove the zone.

Table: Arguments of zone.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `z` | whole number | Yes |  |  |  |

See also: [`zone.lo`](cmd-track.md#zone-lo), [`zone.pedal`](cmd-track.md#zone-pedal), [`zone.thru`](cmd-track.md#zone-thru), [`zone.tr`](cmd-track.md#zone-tr).

## zone.thru

```text
zone.thru z=WHOLE value=NUMBER
```

Send its keys out as played.

Table: Arguments of zone.thru

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `z` | whole number | Yes |  |  |  |
| `value` | number | Yes | 0 to 4 |  |  |

See also: [`zone.pedal`](cmd-track.md#zone-pedal), [`zone.remove`](cmd-track.md#zone-remove), [`zone.tr`](cmd-track.md#zone-tr), [`zone.track`](cmd-track.md#zone-track).

## zone.tr

```text
zone.tr z=WHOLE value=NUMBER
```

Semitones up or down. A drum zone starts at pad 1.

Table: Arguments of zone.tr

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `z` | whole number | Yes |  |  |  |
| `value` | number | Yes | -48 to 48 |  |  |

See also: [`zone.remove`](cmd-track.md#zone-remove), [`zone.thru`](cmd-track.md#zone-thru), [`zone.track`](cmd-track.md#zone-track), [`zone.vhi`](cmd-track.md#zone-vhi).

## zone.track

```text
zone.track z=WHOLE value=NUMBER
```

The track the zone plays.

Table: Arguments of zone.track

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `z` | whole number | Yes |  |  |  |
| `value` | number | Yes | 0 to 7 |  |  |

See also: [`zone.thru`](cmd-track.md#zone-thru), [`zone.tr`](cmd-track.md#zone-tr), [`zone.vhi`](cmd-track.md#zone-vhi), [`zone.vlo`](cmd-track.md#zone-vlo).

## zone.vhi

```text
zone.vhi z=WHOLE value=NUMBER
```

The hardest note it takes.

Table: Arguments of zone.vhi

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `z` | whole number | Yes |  |  |  |
| `value` | number | Yes | 1 to 127 |  |  |

See also: [`zone.tr`](cmd-track.md#zone-tr), [`zone.track`](cmd-track.md#zone-track), [`zone.vlo`](cmd-track.md#zone-vlo).

## zone.vlo

```text
zone.vlo z=WHOLE value=NUMBER
```

The softest note it takes.

Table: Arguments of zone.vlo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `z` | whole number | Yes |  |  |  |
| `value` | number | Yes | 1 to 127 |  |  |

See also: [`zone.track`](cmd-track.md#zone-track), [`zone.vhi`](cmd-track.md#zone-vhi).
