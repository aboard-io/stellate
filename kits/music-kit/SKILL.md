# MusicKit (`music-kit`) — Layer 0 | Env: node, browser

Pure music theory, counterpoint, harmony, bass, drums, Euclidean rhythm, ABC notation, and cellular automata (`ui/lib/music/`).

## Import
- Repo: `import * as MusicKit from './kits/music-kit/index.mjs'`
- Subpath: `import * as MusicKit from 'stellate88/music-kit'`

## API
- **sync (modules):** `Chords`, `Phrase`, `Counterpoint`, `Harmony`, `Bass`, `Drums`, `Rhythm`, `Abc`, `Automata`
- **sync (pitch/note helpers):** `midiToName(midi)`, `nameToMidi(name)`, `transposeNotes(notes, semitones)`, `quantizeNotes(notes, grid?)`

## Example
```js
import { Chords, Rhythm, midiToName, nameToMidi } from './kits/music-kit/index.mjs';
Chords.intervals('MAJ7');            // [0, 4, 7, 11]
Rhythm.euclid(16, 5);                // 5 integer hits across 16 steps
nameToMidi(midiToName(60));          // 60 ('C4')
```

## Invariants
- Pure JS with zero DOM, zero audio-engine, and zero `node:*` dependencies.
- Never reads or sets `globalThis.S88`.
