import { song } from '../kits/composition-kit/index.mjs';
import { midi as exportMidiBytes } from '../kits/publish-kit/index.mjs';

/** @typedef {import('../kits/spl-kit/builder.js').AppBlueprint} AppBlueprint */
/** @typedef {import('../kits/instrument-kit/index.js').Workshop} Workshop */
/** @typedef {import('../ui/types/spl-builder.js').S88SplBuilderOptions} Options */

/** @param {string} name @param {Uint8Array} bytes @param {string} mime */
function downloadBytes(name, bytes, mime) {
  const blob = new Blob([new Uint8Array(bytes)], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/**
 * One sixteenth per step. Keep the final note inside the section.
 * @param {AppBlueprint} bp
 * @param {AppBlueprint['state']} state
 * @param {Workshop | null} workshop
 * @param {string} [voiceId]
 */
export function buildPreviewSong(bp, state, workshop, voiceId) {
  const bpm = Math.max(40, Math.min(240, Math.round(Number(state.bpm) || 112)));
  const steps = Array.isArray(state.steps) ? state.steps.slice(0, 256) : [1, 0, 1, 0, 1, 0, 1, 0];
  const length = Math.max(16, steps.length);
  const notes = steps.flatMap((on, i) => on ? [{ s: i, n: 60 + (i % 4) * 2, l: Math.min(2, length - i), v: 96 }] : []);
  const solo = bp.voices.find(v => v.id === voiceId);
  const voices = solo ? [solo] : bp.voices.slice(0, 4);
  /** @type {(import('../kits/composition-kit/index.js').Track & {inserts?: import('../kits/instrument-kit/workshop.js').VoiceLayer['inserts']})[]} */
  const tracks = [];
  const presets = new Set(Object.values(workshop?.families ?? {}).flat());
  for (const [i, v] of voices.entries()) {
    const part = {
      name: v.name.trim().slice(0, 24) || v.id,
      notes: notes.map(n => ({ ...n, n: Math.max(36, n.n - 12 * i) })),
      steps: length,
      level: i ? 74 : 88,
    };
    if (workshop && v.kind === 'factory') {
      const layers = [v.voiceA, v.voiceB].filter(name => presets.has(name)).map(name => workshop.layer(name));
      if (!layers[0]) {
        tracks.push(part);
        continue;
      }
      const resonator = workshop.resonators.find(r => r === (state.resonator ?? v.resonator)) ?? 'Native';
      const balance = Number(state.blend ?? v.blend);
      const blend = Math.max(0, Math.min(100, Math.round(Number.isFinite(balance) ? balance : v.blend)));
      for (const layer of workshop.combine(layers[0], layers[1], { blend, resonator })) {
        tracks.push({ ...part, ...layer });
      }
    } else if (workshop && v.kind === 'synth' && presets.has(v.preset)) {
      const { patch, inserts } = workshop.layer(v.preset);
      tracks.push({ ...part, patch, inserts });
    } else tracks.push(part);
  }
  if (!tracks.length) tracks.push({ name: 'Lead', notes, steps: length });
  const project = song((bp.meta.title.trim() || bp.meta.id).slice(0, 24), tracks, bpm);
  // CompositionKit builds patterns. Retain each workshop layer's insert chain.
  return { ...project, tracks: project.tracks.map((track, i) => ({ ...track, inserts: tracks[i]?.inserts ?? [] })) };
}

/**
 * Shared by the editor and exported apps. Invalidate pending renders on Stop.
 * @param {Pick<ReturnType<typeof import('./audio.mjs').audioSession>, 'unlock'|'render'|'play'|'stop'|'exportWave'> | null} audio
 * @param {Workshop | null} workshop
 * @returns {Pick<Options, 'onPlay'|'onStop'|'onPlayNote'|'onExport'>}
 */
export function preview(audio, workshop) {
  let playGen = 0;
  return {
    async onPlay(bp, state) {
      if (!audio) return;
      const gen = ++playGen;
      try {
        await audio.unlock();
        if (gen !== playGen) return;
        const channels = await audio.render(buildPreviewSong(bp, state, workshop));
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
    async onPlayNote(voiceId, midiNote, vel, bp, state) {
      if (!audio) return;
      const gen = playGen;
      try {
        await audio.unlock();
        if (gen !== playGen) return;
        const channels = await audio.render(buildPreviewSong(bp, state, workshop, voiceId), midiNote, vel);
        if (gen === playGen) audio.play(channels, true);
      } catch {
        // Ignore note audition errors when worker audio is unavailable.
      }
    },
    async onExport(kind, bundle, bp, state) {
      if (kind !== 'wav' && kind !== 'midi') return;
      try {
        const project = buildPreviewSong(bp, state, workshop);
        if (kind === 'midi') {
          const notes = project.tracks[0]?.patterns?.[0]?.notes ?? [];
          downloadBytes(`${bundle.manifest.id}.mid`, exportMidiBytes(notes, project.bpm), 'audio/midi');
        } else if (audio) {
          const wav = await audio.exportWave(project);
          downloadBytes(`${bundle.manifest.id}.wav`, wav, 'audio/wav');
        }
      } catch (error) {
        console.warn('SPL export failed', error);
      }
    },
  };
}
