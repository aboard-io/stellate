# AtlasKit

Choose a layout for a music app and describe what each item in it can do.

## Pick a shell

Use `daw` for a map beside a list, `instrument` for a map on its own and `pocket` for a compact list. All three open items over the main region. The first two switch to the phone shell below 820 and 640 scaled pixels respectively.

```js
import { MUSIC_SHELLS, defineShell } from './kits/atlas-kit/index.mjs';

const editor = defineShell({
  ...MUSIC_SHELLS.daw,
  name: 'sample-editor',
  columns: [280, '*'],
});
console.log(editor.regions['main']?.view); // map
```

Atlas validates and freezes each shell. For a different layout, copy the preset and replace the fields you need. Size tracks with a number in scaled pixels, `'auto'` or `'*'` for the remaining space.

## Add content

Use `fromRows` for a table or `fromTree` for nested items. To supply custom views, see [StudioKit](../studio-kit/SKILL.md). Before shipping a theme, run `await check(theme)` and read `tell(report)` for suggested fixes.

[Zoom Atlas](https://github.com/ftrain/zoom-atlas) supplies the layout engine, plugins and theme checks. Update its vendored copy with `node tools/atlas-vendor.mjs`.
