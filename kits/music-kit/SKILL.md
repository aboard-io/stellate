# MusicKit

Use MusicKit to edit notes before sending them to a sequencer. It runs in Node and in browsers without an audio device.

## Snap a note to a grid

Each note uses pattern steps for start (`s`) and length (`l`). Pitch (`n`) and velocity (`v`) use MIDI values. On a sixteenth-note grid, a quarter note spans four steps.

```js
import { nameToMidi, midiToName, quantizeNotes, transposeNotes } from './kits/music-kit/index.mjs';

const input = [{ s: 3.7, n: nameToMidi('E♭4'), l: 2, v: 90 }];
const [note] = transposeNotes(quantizeNotes(input, 4), 2);
if (note) console.log(note.s, midiToName(note.n)); // 4 F4
```

Both edits return new notes. Transposition stops at the MIDI limits. A pitch outside 0..127 or a nonpositive grid throws a RangeError.

## Go further

Use `Phrase` for key-aware spelling, `Rhythm.euclid` for pulse positions and `Harmony` for voice checks. MusicKit reuses the workstation’s MIT-licensed [music library](../../ui/lib/music/index.mjs).
