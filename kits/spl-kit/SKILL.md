# SPLKit

Connect Stellate Programming Language commands to a CommandKit graph in a browser or Node. The host resolves dotted SPL names against the graph’s colon-separated commands.

## Make a change through the host

```js
import { createSplHost } from './kits/spl-kit/index.mjs';
import { createEngine } from './kits/command-kit/index.mjs';
import { createModPart } from './kits/mod-kit/index.mjs';

const graph = createEngine({ parts: [createModPart()] });
const host = createSplHost({ graph });
const args = { src: 'LFO1', dst: 'cutoff', amt: 40 };
const result = host.exec('mod.wire', args);
if (!result.ok) throw new Error(result.why);
console.log(graph.slices['mod']?.routes.length); // 1
```

Use `host.check` before enabling a control and `host.whyNot` for a readable explanation. Use `loadSplSpec()` to look up command arguments and library exports. A missing catalogue returns null.

## Build or verify

Use `compileSplStudioToAtlas` for a declarative layout. It returns a shell, plugin and tree for [AtlasKit](../atlas-kit/SKILL.md).

In Node, call `await verifySplFile(path)` to run the [SPL verifier](../../tools/spl_verify.mjs). Read `ok`, `diagnostics` and `compile` before using the result. Missing files reject the promise.

## Visual App Builder

Use the App Builder helpers (`loadSdkPalette`, `APP_TEMPLATES`, `blueprintToSpl`, `parseSplApp`, `validateBlueprint`, `blueprintToAppBundle`, and `buildLlmPrompt`) to turn declarative `use "app"` SPL programs into visual forms, standalone AppKit bundles, and LLM co-creation briefs across all 25 Stellate SDK kits.
