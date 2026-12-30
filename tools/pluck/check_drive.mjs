// Compare one setting at a time with release 1154. Read the retired settings
// from history so no second copy can find its way back into a factory voice.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import gm from '../../ui/os/doc/gm-table.js';
import { recordEngine } from '../../tests/model-recording.mjs';

const release = 'ff61bc40e';
/** @param {string} file */
const read = file => JSON.parse(execFileSync('git', ['show', release + ':' + file],
  { encoding: 'utf8', maxBuffer: 16 << 20 }));
const voices = read('tools/model-lab-voices.json');
/** @type {{patch: {instrument?: {id: string}}}[]} */
const bank = read('ui/presets/patches.json');
/** @param {object} patch */
async function render(patch) {
  const { x } = await recordEngine(patch, [40, 52, 59, 67], { vels: [43, 88, 115, 71], dur: .36, gap: .19 });
  assert(x.every(Number.isFinite));
  return createHash('sha256').update(new Uint8Array(x.buffer, x.byteOffset, x.byteLength)).digest('hex');
}

for (const id of ['overdriven-guitar', 'distortion-guitar']) {
  const { voice, patch } = voices[id];
  const raw = { ...patch, ops: [voice] };
  const factory = bank.find(p => p.patch.instrument?.id === id)?.patch;
  assert(factory);
  const base = await render(factory);
  assert.equal(await render(raw), base, id + ' expanded voice');
  console.log(id, base);
  const program = gm.patch(id === 'overdriven-guitar' ? 29 : 30, { patches: bank });
  assert.equal(program.instrument.id, id);
  const trimmed = await render(program);
  assert.notEqual(trimmed, await render({ ...program, gain: 0 }));
  console.log('GM gain', program.gain, trimmed.slice(0, 12));
  const { slots: [guitar, amp], cables } = voice.net;
  /** @param {string} name @param {Record<string, number>} target @param {string|number} key @param {number} value */
  async function change(name, target, key, value, before = base) {
    const old = target[key];
    assert(old !== undefined && old !== value);
    target[key] = value;
    const after = await render(raw);
    target[key] = old;
    const same = /^(amp\.p[1-6]|knob\.[3-6]|width|accent|env\.[dsr]|X)$/.test(name) || name.startsWith('knob.x');
    assert.equal(before === after, same, name);
    console.log(name, old, '->', value, before === after ? 'same' : after.slice(0, 12));
  }
  for (const k of ['level', 'gain', 'width', 'accent']) await change(k, raw, k, 0);
  await change('op.level', voice, 'level', 50);
  for (const k of ['d', 's', 'r']) await change('env.' + k, voice.env, k, 10);
  for (const k of ['pick', 'pickup']) await change('guitar.' + k, guitar.set, k, .15);
  await change('amp.level', amp, 'level', 0);
  for (const k of Object.keys(amp.set)) await change('amp.' + k, amp.set, k, 0);
  for (let i = 0; i < 6; i++) await change('rack.' + i, raw.rack, i, 100);
  await change('X', voice, 'pos', 127);
  for (const cable of cables) {
    await change(cable[0], cable, 2, 0);
    if (cable[0] === 'knob.x' || /^knob\.[3-6]$/.test(cable[0])) {
      const index = Number(cable[0].slice(-1)) - 1;
      const target = index >= 0 ? raw.rack : voice, key = index >= 0 ? index : 'pos';
      target[key] = 100;
      await change(cable[0] + ' at 100', cable, 2, 0, await render(raw));
      target[key] = 0;
    }
  }
  // Explicitly select one Tape stage, fully wet. All other stages default off.
  amp.unit = 'fx:lab';
  amp.config = { lab: 'FUZZLAB', p: [37.5,50,54,56,0,39,50,50,60,7,0,0,50,100,100,50] };
  amp.set = { mix: 100 };
  assert.equal(await render(raw), base, id + ' default Tape');
  await change('select Amp instead of Tape', amp.config.p, 9, 61);
  for (const i of [0,1,2,3,9,11,12,13,14,15]) await change('lab[' + i + ']', amp.config.p, i, i === 11 ? 50 : 0);
}
