# `@stellate88/surface` (`ui/lib/surface/`)

Zero-dependency semantic-zooming 2D canvas + DOM stage, extracted directly from Stellate 88's surface UI. **License:** GPL-3.0-or-later.

## Files to copy
- `camera.js` — camera framing (`holdRect`), cursor-anchored `zoomAtPoint`, van Wijk & Nuij `flyTrajectory`, `createWheelClassifier`, `isVisible`, `fitScaledBox`
- `layout.js` — hierarchical strip/treemap packer (`packStrips`, `packFolder`, `grid`, `buildTree`, `divide`)
- `stage.mjs` — `ZoomStage` DOM + Canvas engine with LOD 0..3 hysteresis, minimap, keyboard nav, Escape stack
- `surface.css` — default styling for `ZoomStage`
- `index.mjs` / `index.d.ts` — ES module entry and TypeScript definitions

## Quick start (zero build)

```html
<link rel="stylesheet" href="./surface.css">
<div id="stage" style="width:100vw;height:100vh"></div>
<script type="module">
  import { ZoomStage, buildTree, packFolder } from './index.mjs';

  const [root] = buildTree([{
    id: 'atlas', name: 'Modules', color: '#3566bf',
    items: [
      { id: 'cam', name: 'Camera', subtitle: 'van Wijk & Nuij flight' },
      { id: 'lay', name: 'Layout', subtitle: 'Strip treemap packer' },
    ],
  }]);
  const { folders, tiles } = packFolder(root, 0, 0, 1400, 900);
  const items = [
    ...folders.map(f => ({ id: f.node.id, name: f.node.name, kind: 'folder', x: f.x, y: f.y, w: f.w, h: f.h, head: f.head, color: f.node.c })),
    ...tiles.map(t => ({ id: t.e.id, name: t.e.name, subtitle: t.e.subtitle, kind: 'card', x: t.x, y: t.y, w: t.w, h: t.h, color: t.up.node.c })),
  ];
  const stage = new ZoomStage(document.getElementById('stage'), { items });
</script>
```

## Live demo
Open [`demo.html`](./demo.html) (or browse the full hub at [`../index.html`](../index.html)).

## Controls
- **Pan:** drag, two-finger scroll
- **Zoom:** pinch, mouse wheel, `+` / `−`, or HUD buttons
- **Focus:** click a card or folder (`F` to re-frame)
- **Back out:** `Escape` (walks the selection stack), `0` fits everything
- **Navigate:** arrow keys between cards, click/drag minimap
