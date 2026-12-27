# The song in a script

<!-- language -->

`song` is the open song as a map, and `here` is a map of what is selected in the program. A script reads both and assigns neither: it changes the song by [commands](spl-commands.md). This chapter describes how to find a track, a pattern or a section in them.

## The shape of a song

A song is a map of values, maps and lists. These are the parts that scripts read most. [Song format](song-format.md) describes every field.

```text
song
  name  bpm  swing  key  scale
  tracks[t]
    name  mode  level  pan  mute  solo  sends  patch  kit  inserts  cur
    patterns[p]
      name  len
      notes[i]      s  n  l  v  p  r  o  g  a
      lanes[j]      dst  vals  play  on
      mangles[m]
  scenes[c]         id  name  pats  prog
  sections[k]       scene  bars
  progs[q]          name  chords
```

Every place in a list is counted from 0. The first track is `song.tracks[0]`.

```spl alone
say f"{song.name}, {song.bpm} beats per minute"
say f"{len(song.tracks)} tracks"
for t in song.tracks as i
  say f"{i} {t.name}"
end
```

```result
UNTITLED, 120 beats per minute
8 tracks
0 DRUMS
1 BASS
2 KEYS
3 PAD
4 PERC
5 LEAD
6 VOICE
7 TEXTURE
```

[`keys`](ref/functions.md#keys) lists the parts of any map, which is a quick way to see what a song holds.

```spl alone
say keys(song.tracks[2].patterns[0])
```

```result
["name", "len", "notes", "mangles", "lanes"]
```

## Notes

A note is a map. The parts have names of one letter.

Table: Parts of a note

| Part | Holds | Range | When not given |
| --- | --- | --- | --- |
| `s` | The step on which it starts, from 0 | 0 to 255 | 0 |
| `n` | The pitch, or the pad of a drum track | 0 to 127 | 60 |
| `l` | The length in steps | 0.01 to 256 | 1 |
| `v` | The velocity | 1 to 127 | 100 |
| `p` | The chance that it plays, in percent | 0 to 100 | 100 |
| `r` | The number of strokes in its length | 1 to 8 | 1 |
| `o` | The time before or after its step, in hundredths of a step | -100 to 100 | 0 |
| `g` | 1 to slide into it | 0, 1 | 0 |
| `a` | 1 for an accent | 0, 1 | 0 |

A part that has its usual value may be missing. Read it with [`??`](spl-expressions.md#a-value-in-place-of-none), as in `x.p ?? 100`.

### Writing notes

A script writes a note as a row: `[step, pitch, length, velocity]`. The pitch is a name or a number, and on a drum track the name of a pad. The length is 1 and the velocity 100 when they are left off. A map at the end gives any of the other parts.

```spl alone
track.select track="KEYS"
note.add notes=[[0, "C4", 4], [4, "Eb4", 2, 80], [8, "G4", 4, 100, {p: 50}]]
track.select track="DRUMS"
note.add notes=[[0, "KICK"], [4, "SNARE"], [8, "KICK"], [12, "SNARE", 1, 110]]
say song.tracks["KEYS"].patterns[0].notes[2].p
say [x.n for x in song.tracks["DRUMS"].patterns[0].notes]
```

```result
50
[0, 1, 0, 1]
```

What the song gives back is always the map. A command takes that too, so notes can be read, changed and written.

## What is a copy

`song` gives a copy of the song as it is at that moment. A change to the copy does not reach the song, and the copy does not follow the song.

```spl alone
let notes = song.tracks[2].patterns[0].notes
push(notes, {s: 0, n: 60, l: 4, v: 100})
say len(notes)
say len(song.tracks[2].patterns[0].notes)
```

```result
1
0
```

The usual way to change notes has three parts: read them, make a new list, and write it with a command. `notes.put` writes them in place of all that the pattern has, and `note.add` beside them.

```spl alone
track.select track=2
phrase.put track=2 text="c4 e4 g4 c5"
def up_a_step(note)
  note.n = note.n + 2
  return note
end
notes.put notes=map(song.tracks[2].patterns[0].notes, up_a_step)
for x in song.tracks[2].patterns[0].notes
  say f"{x.s}: {x.n}"
end
```

```result
0: 62
4: 66
8: 69
12: 74
```

> **Note:** Each `song` in a script takes a new copy of the part that is asked for. In a loop with many turns, read what you need once, before the loop.

## Paths

A path is a series of parts from `song` to one value, as in `song.tracks[2].patterns[0].notes[3].n`. A path that leads nowhere gives [`none`](spl-expressions.md#a-part-that-is-not-there), at whatever point it fails.

A path cannot be stored as such. Store the numbers that lead to the place, or write a function.

```spl alone
def pattern_at(t, p)
  return song.tracks[t].patterns[p]
end
say pattern_at(2, 0).len
say pattern_at(2, 9)
```

```result
16
none
```

## The selection

`here` tells what is selected. Commands that name no track or pattern work on these.

Table: Parts of here

| Part | Holds |
| --- | --- |
| `here.track` | The selected track, from 0 |
| `here.pattern` | The pattern of that track that is shown, from 0 |
| `here.section` | The selected section, from 0 |
| `here.pad` | The selected pad of a kit, from 0 |
| `here.op` | The selected operator of the sound, from 0 |
| `here.values` | The settings of the controls in a document. The [`widgets`](ref/lib-widgets.md) library reads them. |
| `here.tapeTimes` | A map from written durations, as in `"1/8"`, to steps |

```spl alone
track.select track=2
say here.track
say song.tracks[here.track].name
```

```result
2
KEYS
```

The console of the Studio gives a smaller `here`: `track`, `pat`, `section`, `key`, `scale` and `bpm`.

## Finding a track

Tracks can be moved and added, so a script that works on songs of other people looks for a track by its name.

```spl alone
def track_named(name)
  for t in song.tracks as i
    if upper(t.name) == upper(name)
      return i
    end
  end
  fail f"The song has no track {name}"
end
let bass = track_named("bass")
track.select track=bass
say here.track
```

```result
1
```

The field `mode` tells what a track is.

Table: The mode of a track

| `mode` | Track |
| --- | --- |
| 0 | POLY: chords, from a synthesizer |
| 1 | MONO: one note at a time |
| 3 | DRUMS: a kit of pads |
| 4 | An audio track |

```spl alone
for t in song.tracks as i
  if t.mode == 3
    say f"{i} {t.name}"
  end
end
```

```result
0 DRUMS
4 PERC
```

## Finding a pattern

A track has one or more patterns. The one that is selected is `here.pattern`, and [`pattern.launch`](ref/cmd-pattern.md#pattern-launch) selects another. The pattern that a track plays in a section is found through the scene.

```text
section  ->  scene id  ->  scene  ->  pats[track]  ->  pattern
```

```spl alone
def playing(k, t)
  let id = song.sections[k].scene
  for c in song.scenes
    if c.id == id
      return c.pats[t]
    end
  end
end
let p = playing(0, 2)
say p
say song.tracks[2].patterns[p].name
```

```result
0
A
```

The value -1 in `pats` means that the track rests in that scene.

## Finding a section

`song.sections` is the order of the song. Each section names a scene and has a length in bars. Two sections can name one scene. They play the same patterns then, and a change to a pattern is heard in both.

```spl alone
section.add
section.bars section=1 bars=4
let bar = 1
for s in song.sections as k
  say f"section {k} starts at bar {bar}"
  bar = bar + s.bars * (s.repeat ?? 1)
end
```

```result
section 0 starts at bar 1
section 1 starts at bar 9
```

The sum uses `repeat`, a part that a section has when it plays more than once in a row.

## A report on the song

The function goes through the song and counts the notes of each track.

```spl alone
track.select track=2
phrase.put track=2 text="c4 e4 g4 c5"
def count_notes(t)
  let n = 0
  for p in song.tracks[t].patterns
    n = n + len(p.notes)
  end
  return n
end
for t in 0..len(song.tracks)
  let n = count_notes(t)
  if n > 0
    say f"{song.tracks[t].name}: {n}"
  end
end
```

```result
KEYS: 4
```

## Related topics

- [Commands in a script](spl-commands.md)
- [Song format](song-format.md)
- [Time in a script](spl-time.md)
- [Types and values](spl-types.md)
