import { createApp } from '../../kits/app-kit/index.mjs';
import * as splKit from '../../kits/spl-kit/builder.mjs';
import { loadWorkshop } from '../../kits/instrument-kit/index.mjs';
import { preview } from '../spl-preview.mjs';
import { audioSession } from '../audio.mjs';

const manifest = await (await fetch('./app.json')).json();
const palette = await splKit.loadSdkPalette();
const workshop = await loadWorkshop().catch(() => null);
const initialBlueprint = palette.templates[0]?.blueprint ?? splKit.normalizeBlueprint({
  kind: 'app',
  meta: { id: 'my-spl-app', title: 'My SPL App' },
  layout: { kind: 'col', items: [] },
});

export const app = createApp({
  manifest,
  initial: { blueprint: initialBlueprint, spl: splKit.blueprintToSpl(initialBlueprint) },
});

const audio = typeof Worker === 'function' ? audioSession(app, () => {}) : null;

const rootEl = document.getElementById('app');
if (rootEl && window.S88SplBuilder) {
  const mounted = window.S88SplBuilder.mount(rootEl, {
    splKit,
    palette,
    workshop,
    initialBlueprint: app.state.blueprint,
    onSplChange(spl, bp) {
      app.edit({ blueprint: bp, spl }, 'spl-edit');
    },
    ...preview(audio && {
      unlock: () => audio.unlock(),
      render: (...args) => audio.render(...args),
      play: (channels, note) => audio.play(channels, note),
      stop: () => audio.stop(),
      exportWave: project => audio.exportWave(project),
    }, workshop),
  });
  app.onClose(() => mounted.dispose());
}
