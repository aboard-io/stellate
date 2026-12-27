// The rooms' presets as the page has them, plain: { 'rooms frogs pond': data }. What tests/content.test.mjs takes prints of, and
// tools/content.mjs --prints writes: a script may say a thing in a shorter way than the room does, and what counts is what the room gets.
import { createRequire } from 'node:module';
import { join } from 'node:path';

/** @param {string} root the repository, or another copy of it */
export async function rooms(root) {
  const require = createRequire(join(root, 'x.js')), out = /** @type {Record<string, any>} */ ({}), plain = v => JSON.parse(JSON.stringify(v));
  const H = require('./tests/headless.js').boot(); await H.ready; const W = /** @type {any} */ (globalThis).window, msg = W.S88L10n.t;
  const put = (room, id, v) => { out['rooms ' + room + ' ' + id] = plain(v); };
  for (const room of ['frogs', 'tide', 'purl', 'proof']) for (const p of W.S88LabStore.get(room).presets) put(room, p.id, { name: msg(p.say), ...p.make() });
  for (const p of W.S88Fourth.START) put('fourth', p.id, { name: p.name, ...p.make() });
  for (const p of W.S88Sextant.PRESETS) put('sextant', p.id, { name: p.name, family: p.family, ...p.make() });
  for (const p of W.S88DroneTunings.LIST) put('tunings', p.id, p);
  for (const p of W.S88DroneKinds) put('drones', p.id, p);
  for (const [k, p] of Object.entries(W.S88WestDistributorDsp.PRESETS)) put('west', k, p);
  W.S88ModelDDsp ?? require('./ui/model-d-dsp.js'); const D = W.S88ModelDDsp;
  for (const [k, p] of Object.entries(D.PRESETS)) put('model-d', k, { ...p, riff: D.DEMO_RIFFS[k] });
  for (const [k, p] of Object.entries(W.S88App.fork.PRESETS)) put('forks', k, { name: msg('fork-preset-' + k), ...p });
  for (const [k, p] of Object.entries(W.S88App.stage.PRESETS)) put('stages', k, { name: msg('stage-preset-' + k), ...p });
  return out;
}
