# AnalysisKit

Measure pitch, note boundaries and spectra in a recording.

```js
import { pitch } from 'stellate88/analysis-kit';
console.log(pitch(new Float32Array(4096),48000));
```

Supply finite mono PCM and an integer sample rate. Silence has zero pitch. Invalid input throws a typed SDK error. See the [declarations](repo:kits/analysis-kit/index.d.ts) for units and ownership.
