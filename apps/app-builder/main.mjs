import { createApp } from '../../kits/app-kit/index.mjs';
import * as splKit from '../../kits/spl-kit/builder.mjs';
import { loadWorkshop } from '../../kits/instrument-kit/index.mjs';
import { song } from '../../kits/composition-kit/index.mjs';
import { midi as exportMidiBytes } from '../../kits/publish-kit/index.mjs';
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

function downloadBytes(name, bytes, mime) {
  const blob = new Blob([bytes], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function buildPreviewSong(bp, state) {
  const bpm = Math.max(40, Math.min(240, Math.round(Number(state?.bpm || 112))));
  const steps = Array.isArray(state?.steps) ? state.steps : [1, 0, 1, 0, 1, 0, 1, 0];
  const notes = steps.flatMap((on, i) => (on ? [{ s: i, n: 60 + (i % 4) * 2, l: 2, v: 96 }] : []));
  const voices = bp.voices.length ? bp.voices : [{ id: 'lead', name: 'Lead' }];
  const tracks = voices.slice(0, 4).map((v, idx) => ({
    name: String(v.name || 'Voice').slice(0, 24),
    level: idx === 0 ? 88 : 74,
    notes: idx === 0 ? notes : notes.map(n => ({ ...n, n: Math.max(36, n.n - 12 * idx) })),
    steps: 16,
  }));
  return song((bp.meta.title || 'SPL App').slice(0, 24), tracks, bpm);
}

const rootEl = document.getElementById('app');
if (rootEl && globalThis.S88SplBuilder) {
  let playGen = 0;
  const mounted = globalThis.S88SplBuilder.mount(rootEl, {
    splKit,
    palette,
    workshop,
    initialBlueprint: app.state.blueprint,
    onSplChange(spl, bp) {
      app.edit({ blueprint: bp, spl }, 'spl-edit');
    },
    async onPlay(bp, state) {
      if (!audio) return;
      const gen = ++playGen;
      try {
        await audio.unlock();
        const channels = await audio.render(buildPreviewSong(bp, state));
        if (gen === playGen) audio.play(channels, false);
      } catch {
        // Headless or audio-restricted environments remain silent without crashing.
      }
    },
    onStop() {
      playGen++;
      try {
        audio?.stop();
      } catch {
        // Ignore stop errors when AudioContext was never unlocked.
      }
    },
    async onPlayNote(_voiceId, midiNote, vel, bp, state) {
      if (!audio) return;
      try {
        await audio.unlock();
        const channels = await audio.render(buildPreviewSong(bp, state), midiNote, vel);
        audio.play(channels, true);
      } catch {
        // Ignore note audition errors when worker audio is unavailable.
      }
    },
    async onExport(kind, bundle) {
      const bp = mounted.getBlueprint();
      const project = buildPreviewSong(bp, bp.state);
      if (kind === 'midi') {
        const notes = project.tracks[0]?.patterns?.[0]?.notes ?? [];
        downloadBytes(`${bundle.manifest.id}.mid`, exportMidiBytes(notes, project.bpm), 'audio/midi');
      } else if (kind === 'wav' && audio) {
        try {
          const wav = await audio.exportWave(project);
          downloadBytes(`${bundle.manifest.id}.wav`, wav, 'audio/wav');
        } catch {
          // Offline worker unavailable.
        }
      }
    },
  });
  app.onClose(() => {
    mounted.dispose();
    audio?.stop();
  });
}
