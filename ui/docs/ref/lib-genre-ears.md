# The genre-ears library

<!-- reference -->

The genre-ears library writes a listening lesson from the record of a genre. The band plays a song of the genre, and the player hears it a part at a time.

```text
use "genre-ears"
```

It brings in [`genre-room`](lib-genre-room.md), and their functions work too.

The player mutes parts with the buttons of the band and changes the swing or the tempo. At the end the band plays another song made by the same rules. Its words come from the [genre-room](lib-genre-room.md) library, which this one brings in. That page describes the record.

Table: Functions of genre-ears

| Function | What it does |
| --- | --- |
| [`listen_room`](#listen-room) | Returns the room of a listening lesson. |

## listen_room

```text
listen_room(g)
```

Returns the room of a listening lesson. The steps depend on the genre: one with much swing is played straight, and one with little is played faster. When the record is a study, the room is that of `study_room`.

Table: Parameters of listen_room

| Parameter | Type | Description |
| --- | --- | --- |
| `g` | map | The record of the genre. |

Returns: a map for `room`, with `listen` set to `true`.

```spl alone
use "genre-ears"
let g = {name: "HOUSE", family: "HOUSE", place: "Chicago", bpm: 122, swingPercent: 50, meter: "44", pulse: {steps: 16, beat: 4, starts: [0, 4, 8, 12]},
  mode: "AEO", subj: "AEO", follow: "DEG", chord: "SEVENS", cycles: [[0, 5, 2, 6]], hold: 0, chant: "", keys: "STAB", sent: "VARY", plan: "DANCE", secbars: 16,
  drums: {K: "x...x...x...x..."}, themes: ["1..15...1..13..."], who: ["BASS", "ORGAN", "SYNTH"]}
for s in listen_room(g).lesson
  say s.goal + ": " + s.ask
end
```

```result
Hear HOUSE: Listen to this HOUSE song as it plays. What moves first: your foot, your head, or nothing yet?
Find the pulse: Mute every part but DRUMS. Count along out loud: 1, 2, 3, 4.
Push the tempo: Raise BPM at the top past 142. Does it still sound like HOUSE?
Hear the bass against the kick: Mute every part but DRUMS and BASS. Listen for the notes that land with the kick.
Hear the chords: Mute LEAD alone. Listen to the organ and hum the lowest note of each chord.
Hear the lead: Bring every part back. Follow the synth through the other sounds.
Make another: Tap along with the lead. Press ANOTHER for a new song from the same rules, and tap again.
```

See also: [`genre_room`](lib-genre-room.md#genre-room), [`study_room`](lib-genre-room.md#study-room), [`hearing`](lib-room.md#hearing).

## Related topics

- [Genres and the composer](../genres.md)
- [Rhythm from numbers](../rhythm.md)
