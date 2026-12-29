// Stellate 88 StudioKit — Layer 3 (MIT)
// Canonical catalog of mountable Atlas music views (incl. Quartet & 3D Room),
// Atlas plugin builder, and 5-file App Contract manifest validator.
import { definePlugin } from '../atlas-kit/index.mjs';

export const STUDIO_KINDS = Object.freeze([
  { id: 'arrangement', name: 'Arrangement', about: 'Multi-track sections, clips, and tempo timeline.' },
  { id: 'piano_roll', name: 'Piano Roll', about: 'Interactive pitched note editor with velocity and expression.' },
  { id: 'drum_grid', name: 'Drum Grid', about: 'Step sequencer and pad grid for drum kits and machines.' },
  { id: 'score', name: 'Score', about: 'Engraved multi-staff notation with Score Player marks and ABC.' },
  { id: 'mixer', name: 'Mixer', about: 'Channel strips, EQ, sends, buses, VCA groups, and master meter.' },
  { id: 'quartet', name: 'Quartet', about: '4-instrument meta-instrument blender pad and slot editor (replaces Neuron).' },
  { id: 'modular_rack', name: 'Modular Rack', about: 'Patchable modular synth rack with cables and classic cabinets.' },
  { id: 'model_workshop', name: 'Model Workshop', about: 'BUILT physical model graph editor (exciters, resonators, radiators).' },
  { id: 'chords', name: 'Chords & Fifths', about: 'Circle of Fifths, progression lane, and voice-leading matrix.' },
  { id: 'automation', name: 'Automation', about: 'ModKit LFOs, envelopes, and arrangement-spanning curves.' },
  { id: 'room_3d', name: '3D Room', about: 'RoomKit acoustic space, seating, microphones, and Studio Templates.' },
  { id: 'effect_lab', name: 'Effect Lab', about: 'EffectKit signal chain and interactive curve editor for the 10 Labs.' },
  { id: 'library_browser', name: 'Library', about: 'Unified Atlas browser for presets, scores, samples, and templates.' },
  { id: 'proto_canvas', name: 'Proto Canvas', about: 'Normalized 0..1 interactive shapes, XY orbs, and physics surface.' },
]);

const VALID_SHELLS = new Set(['daw', 'instrument', 'pocket']);

/** Build a Zoom Atlas plugin registering selected studio music kinds and view mounts. */
export function createStudioPlugin({ name = 'stellate/studio', version = '1', about = 'Stellate music views', kinds, views = {} } = {}) {
  const chosen = Array.isArray(kinds) && kinds.length
    ? STUDIO_KINDS.filter(k => kinds.includes(k.id))
    : STUDIO_KINDS;
  /** @type {Record<string, any>} */
  const pluginKinds = {};
  for (const k of chosen) {
    pluginKinds[k.id] = {
      name: k.name,
      say: item => `${item.name || k.name} — ${k.about}`,
      ...(views[k.id] ? { open: views[k.id] } : {}),
    };
  }
  return definePlugin({ name, api: 1, version, about, kinds: pluginKinds });
}

/** Validate a 5-file Prompt-to-App Contract manifest (`app.json`). */
export function validateAppManifest(manifest) {
  const errors = [];
  if (!manifest || typeof manifest !== 'object') {
    return { ok: false, errors: ['App manifest must be an object'] };
  }
  if (!manifest.id || !/^[a-z0-9-]+$/.test(String(manifest.id))) {
    errors.push('manifest.id must be lowercase kebab-case (a-z, 0-9, -)');
  }
  if (!manifest.title || typeof manifest.title !== 'string') {
    errors.push('manifest.title must be a non-empty string');
  }
  if (!Array.isArray(manifest.kits) || !manifest.kits.length) {
    errors.push('manifest.kits must list at least one Kit ID');
  }
  if (!VALID_SHELLS.has(manifest.shell)) {
    errors.push(`manifest.shell must be one of: ${[...VALID_SHELLS].join(', ')}`);
  }
  if (!manifest.entry || typeof manifest.entry !== 'string') {
    errors.push('manifest.entry must specify the app entry module path');
  }
  return { ok: errors.length === 0, errors };
}
