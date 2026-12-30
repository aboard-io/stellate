# NotationKit

Engrave a phrase and locate the notes under a moving playhead.

```js
import { scorePage } from 'stellate88/notation-kit';
console.log(scorePage({notes:[{n:60,s:0,l:4}],steps:16}).svg);
```

Lengths and positions are sixteenth notes. Notes outside a phrase are rejected. Invalid input throws a typed SDK error. See the [declarations](repo:kits/notation-kit/index.d.ts) for units and ownership.

The SVG uses the DAW Score room engraver. Bravura is embedded. For another face, choose an ID from `scoreFonts`, await `prepareScoreFont(id)`, then pass `{font:id}` to `scorePage`. Serve the outline packs from `ui/fonts/smufl/` in browser builds. The separate `abc` field is for interchange.
