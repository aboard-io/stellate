# DocKit

Find the command behind a task, explain why it is unavailable and show related reading.

## Read a playable chapter

```js
import { parsePlayableDoc, generateKitSummary } from './kits/doc-kit/index.mjs';

const markdown = ['# Geometry', '~~~spl alone', 'use "math"', '~~~'].join('\n');
const chapter = parsePlayableDoc(markdown, { id: 'geometry' });
console.log(chapter.cells[0]?.line); // 2, the opening fence
console.log(chapter.cells[0]?.uses); // ['math']
const kit = await generateKitSummary('room-kit');
console.log(kit.exports.includes('seatAcoustics')); // true
```

[Marked](https://github.com/markedjs/marked) reads the Markdown. DocKit collects complete, top-level SPL fences without executing them. Each cell records the closest heading, its flags and the library imports seen so far. The manual's cell runner handles execution and state dependencies.

## Explain a command

Pass a [CommandKit](../command-kit/SKILL.md) engine and chapters to `createContextualHelp({ graph, docs })`. Call `search(query)` for commands and up to five chapters. Then call `helpFor(id, args)`. If the command is unavailable, `why` explains the refusal and `way` lists prerequisite calls when known. Call `close()` when the help panel closes.

The compact kit summary follows local declaration files. Use the generated SDK reference for signatures and symbols imported from other libraries.
