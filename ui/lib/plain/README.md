# `@stellate88/plain` (`ui/lib/plain/`)

Zero-dependency accessible audio UI primitives (`knob`, `fader`, `slider`, `choice`, `menu`), semantic hue-coded audio parameter controls (`control`, `modules`, `pad`, `bar`), and Stellate's 445-icon SVG set (`Icons`). **License:** GPL-3.0-or-later.

Every drag emits a stable `dragId` across pointer moves so consumers (like [`@stellate88/ops`](../ops/README.md)) can collapse a whole knob drag into one undo step.

## Quick start (zero build)

```html
<link rel="stylesheet" href="./theme.css">
<body class="pl">
  <div id="app"></div>
  <script type="module">
    import { defs, knob, fader, choice } from './index.mjs';
    const app = document.getElementById('app');
    app.append(
      defs(),
      knob({ label: 'Cutoff', value: 1400, min: 40, max: 12000, def: 1400, color: '#d9541e', format: v => `${Math.round(v)} Hz`, set: (v, dragId) => console.log({ v, dragId }) }),
      fader({ label: 'Level', value: 78, min: 0, max: 100, color: '#22875a', set: v => console.log(v) }),
      choice('Mode', [['lp', 'LP'], ['bp', 'BP'], ['hp', 'HP']], 'lp', m => console.log(m)),
    );
  </script>
</body>
```

## Theme tokens
Override CSS variables on `.pl` (or set `data-theme="dark"` on `<html>`):
`--pl-bg`, `--pl-surface`, `--pl-ink`, `--pl-muted`, `--pl-border`, `--pl-accent`, `--pl-well`, `--pl-lift`, `--pl-sunk`.

## Live demo
Open [`demo.html`](./demo.html).
