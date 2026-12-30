# PublishKit

Exchange playable documents, studio links, WAV recordings and MIDI files.

```js
import { pack, unpack } from 'stellate88/publish-kit';
console.log(unpack("example",pack("example",{pitch:60})));
```

An app ID mismatch rejects the file before state changes. Song links include the song data. Invalid input throws a typed SDK error. See the [declarations](repo:kits/publish-kit/index.d.ts) for units and ownership.
