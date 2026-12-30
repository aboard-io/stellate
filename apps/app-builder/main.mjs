import { createApp } from '../../kits/app-kit/index.mjs';
import * as splKit from '../../kits/spl-kit/builder.mjs';
import { loadWorkshop } from '../../kits/instrument-kit/index.mjs';
import { song } from '../../kits/composition-kit/index.mjs';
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

function buildPreviewSong(bp, state) {
  const bpm = Number(state?.bpm || 112);
  const steps = Array.isArray(state?.steps) ? state.steps : [1, 0, 1, 0, 1, 0, 1, 0];
  const notes = steps.flatMap((on, i) => (on ? [{ s: i, n: 60 + (i % 4) * 2, l: 2, v: 96 }] : []));
  return song(bp.meta.title.slice(0, 24) || 'SPL App', [{ name: bp.voices[0]?.name || 'Lead', level: 88, notes, steps: 16 }], bpm);
}

const rootEl = document.getElementById('app');
if (rootEl && globalThis.S88SplBuilder) {
  const mounted = globalThis.S88SplBuilder.mount(rootEl, {
    splKit,
    palette,
    workshop,
    initialBlueprint: app.state.blueprint,
    onSplChange(spl, bp) {
      app.edit({ blueprint: bp, spl }, 'spl-edit');
    },
    onPlay(bp, state) {
      try {
        audio?.play(buildPreviewSong(bp, state));
      } catch {
        // Headless or audio-restricted browser environments stay silent without erroring.
      }
    },
    onStop() {
      try {
        audio?.stop();
      } catch {
        // Ignore stop errors when audio context was never unlocked.
      }
    },
    onPlayNote(_voiceId, midi, vel, bp, state) {
      try {
        audio?.note(buildPreviewSong(bp, state), midi, vel);
      } catch {
        // Ignore note audition errors when worker audio is unavailable.
      }
    },
  });
  app.onClose(() => {
    mounted.dispose();
    audio?.stop?.();
  });
}
