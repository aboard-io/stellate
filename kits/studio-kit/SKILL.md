# StudioKit

Choose which music views your app supports and check the fields in its launch manifest.

## Register two kinds of item

```js
import { createStudioPlugin, validateAppManifest } from './kits/studio-kit/index.mjs';

const result = validateAppManifest({
  id: 'string-room',
  title: 'String room',
  kits: ['studio-kit', 'room-kit'],
  shell: 'instrument',
  entry: './surface.js',
});
if (!result.ok) throw new Error(result.errors.join('\n'));
const plugin = createStudioPlugin({ kinds: ['quartet', 'room_3d'] });
console.log(Object.keys(plugin.kinds)); // ['quartet', 'room_3d']
```

Select IDs from `STUDIO_KINDS`. Omit `kinds` to register every kind. The plugin provides names and descriptions. Pass a `views` object keyed by the same IDs to open your own editors.

## Check the launch fields

Choose a lowercase hyphenated ID and a shell from [AtlasKit](../atlas-kit/SKILL.md). The validator collects field errors in one pass. It does not load the entry module or check that each kit is installed. Run the app to verify those paths.

[Zoom Atlas](https://github.com/ftrain/zoom-atlas) validates and freezes the resulting plugin.
