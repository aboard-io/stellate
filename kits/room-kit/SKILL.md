# RoomKit (`room-kit`) — Layer 2 | Env: node, browser

3D acoustic **Room** (distinct from UI **Places** in `AtlasKit`), aligned with `ui/table/things.js`, `ui/consoles.js` (Barron hall model & mic proximity), `ui/presets/{consoles,mics,library}.json`, and `library/studio-templates/`.

## Import
- Repo: `import * as RoomKit from './kits/room-kit/index.mjs'`
- Subpath: `import * as RoomKit from 'stellate88/room-kit'`

## API
- **data:** `ROOM_MATERIALS` (`CURTAIN`, `WOOD`, `PLASTER`, `STONE`, `FELT`, `GLASS`), `ROOM_LIMITS`
- **sync:** `estimateRt60(room)`, `seatAcoustics(hall, seat)`, `micProximity(lean, metres, freqHz?)`, `applyMicEq(baseEq, mic, metres?)`, `validateStudioTemplate(tpl, ctx?)`, `templateToSpl(tpl)`, `createRoomPart(initial?)`
- **async:** `loadConsoles()`, `loadMics()`, `loadLibraryIndex()`, `loadStudioTemplates(dir?)`, `loadStudioTemplate(id, dir?)`, `verifyStudioTemplate(tpl)`

## Example
```js
import { loadStudioTemplate, verifyStudioTemplate, seatAcoustics, templateToSpl } from './kits/room-kit/index.mjs';
const tpl = await loadStudioTemplate('string-quartet');
const check = await verifyStudioTemplate(tpl); // checks consoles, mics, library.json refs & quartet slots
const violin = seatAcoustics(tpl.room, tpl.instruments[0].seat);
const spl = templateToSpl(tpl);                // executable, zero-warning SPL matching commands.json
```

## Invariants
- Zero static `node:*` imports; `loadStudioTemplates()` reads `library/studio-templates/index.json` via `fetch()` in browsers or lazy `node:fs` in Node.
- Every template `instrument.ref` and `quartet.slots[].ref` must exist in `ui/presets/library.json` and use `SongKit.SOUND_KINDS` (`STUDIO`, never `RACK` or `NEURON`).
- `templateToSpl(tpl)` uses exact `ui/spl/commands.json` argument words (`beats`, `unit`, `track`, `width`, `by`, `height`, `walls`, `mix`, `section`, `bars`).
