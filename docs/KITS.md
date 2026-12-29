# SDK architecture

Start with one kit. For example, [MusicKit](../kits/music-kit/SKILL.md) can transpose notes without opening a studio or creating an audio device. Each kit has an ES module entry, a TypeScript declaration and a short guide with a working example.

## Find a kit

Run `node tools/kits.mjs inspect` for the catalog or `node tools/kits.mjs inspect room-kit` for one guide and its declarations. The [manifest](../kits/manifest.json) records supported hosts, dependencies, source paths, upstream revisions and content packs.

| Layer | Responsibility | Example |
| --- | --- | --- |
| 0 | Language, commands, notes and songs | Store a chord change as an undoable edit. |
| 1 | Audio, video and SPL | Render samples or define an effect. |
| 2 | Views, controls and rooms | Place a microphone or bind a slider. |
| 3 | Studios, help and verification | Mount an editor or check a song. |

A kit can use a lower layer or a peer listed in its `uses` array. Cycles are forbidden. A kit may reuse a library under `ui/lib/`. Keep app startup, singleton wiring and product choices with the consumer.

## App layout

Use these files together when building a studio. The app manifest validator checks the shape of the manifest. Your app tests should also open the entry module and exercise the commands.

| File | What belongs here |
| --- | --- |
| `app.json` | An id, title, kit ids, entry path and shell (`daw`, `instrument` or `pocket`). |
| `commands.js` | State, permitted edits and undo behavior. |
| `sound.spl` | An instrument, effect or song written in SPL. |
| `surface.js` | Views and controls bound to commands. |
| `verify.test.mjs` | Command, theme and audio checks for the app. |

## Work in this repository

These packages are private to the checkout. Node resolves `stellate88/room-kit` through the root package exports. Browsers use module URLs. Importing `kits/index.mjs` brings in every namespace, including tools whose operations require Node.

From the checkout, run `npm ci` and `npm run kits:check`. Read the [SDK standard](handbook/standard.md) before changing an export. To build the [handbook](handbook/start.md), run `npm run docs:build` and `npm run docs:serve`. See [products](PRODUCTS.md) for ownership and [upstream credits](handbook/credits.md) before updating a library.
