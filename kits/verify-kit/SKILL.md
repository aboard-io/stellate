# VerifyKit

Check commands, theme readability and offline audio before handing an app to someone else.

## Check an audio change

The mock host produces a 440 Hz test tone when running and silence when stopped. Compare the two passes without opening an audio device.

```js
import { createMockHost } from './kits/audio-kit/index.mjs';
import { verifyAudio } from './kits/verify-kit/index.mjs';

const host = createMockHost();
try {
  const result = await verifyAudio(host, engine => engine.start(), {
    minPeak: 0.1,
    mutateFn: engine => engine.stop(),
    requireChange: true,
  });
  console.log(result.ok, (result.deltaRms ?? 0) > 0); // true true
} finally {
  host.dispose();
}
```

For real measurements, supply an [AudioKit](../audio-kit/SKILL.md) offline host. Set a positive `minPeak` to catch silence in the first pass. Both passes must have finite, unclipped samples. A nonzero difference can also come from playback advancing. Reset playback to compare the same passage. Dispose of the host when finished.

## Interpret a report

- `verifyCommandParts` uses [Command Graph](https://github.com/ftrain/command-graph). Check `whole` for coverage, `broken` for a failing path, `sweep.defects` for commands that refuse what they offer, `sweep.unreached` for commands that need an example, and `vouch.issues` for incorrect help. Put rules about order in `explore.trace`: they are asked of every way through the states it saw, and of random walks where it could not see them all.
- `verifyTheme` uses [Zoom Atlas](https://github.com/ftrain/zoom-atlas). Read `text` for contrast and target-size advice.
- `verifyApp` runs only the checks you supply. Use StudioKit to validate the manifest separately.
