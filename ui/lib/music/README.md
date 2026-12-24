# `@stellate88/music` (`ui/lib/music/`)

Standalone music theory, counterpoint, 4-voice harmony, bassline/drum rule checkers, Euclidean/rank rhythms, ABC notation, and cellular automata — zero DOM, zero audio engine required. **License:** GPL-3.0-or-later.

## Quick start (Node 24 or Browser)

```js
import { Chords, Rhythm, Counterpoint, Automata } from './index.mjs';

console.log(Chords.intervals('MAJ7'));          // [0, 4, 7, 11]
console.log(Rhythm.euclid(16, 5));              // Euclidean 5-in-16 pattern
console.log(Automata.nameOf('W30'));            // Rule 30
```

## Live demo
Open [`demo.html`](./demo.html).
