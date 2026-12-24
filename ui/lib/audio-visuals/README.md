# `@stellate88/audio-visuals` (`ui/lib/audio-visuals/`)

Measured DSP effect response drawings (`FxMeasure`, `FxPictures`) and seeded procedural hand-drawn modular synth paper SVG generation (`Sketch`). **License:** GPL-3.0-or-later.

## Quick start (zero build)

```html
<link rel="stylesheet" href="../../synthbook.css">
<div id="sketch"></div>
<div id="curve"></div>
<script type="module">
  import { drawEffectPicture, compileSketchPage } from './index.mjs';

  const fxData = await (await fetch('../../kit/fx-start.json')).json();
  const html = drawEffectPicture(fxData.FILTER, 260, 120, { color: '#d9541e' }).html;
  document.getElementById('curve').innerHTML = `<svg viewBox="0 0 260 120" width="260" height="120">${html}</svg>`;
  document.getElementById('sketch').innerHTML = compileSketchPage({
    title: 'Dual VCF', chapter: '1', year: '2026', viewBox: [0, -24, 620, 320],
    boxes: [{ x: 60, y: 58, w: 500, h: 210, label: 'LADDER FILTER' }],
    notes: [{ text: 'Self-oscillates around 78%', x: 92, y: 242 }],
  });
</script>
```

## Live demo
Open [`demo.html`](./demo.html).
