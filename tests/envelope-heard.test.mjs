// No handle of an envelope is dead. One note on every kind of sound there is, with each handle taken to two far places as the page
// does it (D.envTouch, os/core/envelope-kinds.js), rendered and compared: what a hand moves is heard. Until then a sound that shapes its
// own notes is NATURAL, and the first shape laid over it changes nothing.
//   S88_ENGINE_DIR=build/all node tests/envelope-heard.test.mjs [KIND]     KIND alone, with its numbers
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { loudness, note, played } from './sound-kit.mjs';

const H = createRequire(import.meta.url)('./headless.js').boot(); await H.ready;
const { S88: M, S88C: C, S88D: D } = globalThis.window, only = process.argv[2] && process.argv[2].toUpperCase();
const HELD = 0.2, AFTER = 0.25;
const START = { a: 2, d: 400, s: 80, r: 300 }, clean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null));
/** the sound with CHANGE made to its envelope, 10 ms at a time */
const heard = (op, change) => { const env = clean({ ...START, ...(change && D.envTouch(op, START, change)) }); return loudness(note({ filter: 0, ops: [{ ...op, level: 80, env }] }, { fresh: true, skip: 0, secs: HELD, after: AFTER, rest: rings(op) ? 5 : 0.05 })); };
/** a gong is not done when its key is up, and the next note would be measured with it */
const rings = op => op.type === 'HAND' && M.KINDS.HAND.models[op.wave] === 'GONG';
const sum = (l, from, to) => l.slice(from / 10, to / 10).reduce((n, v) => n + v, 0);
/** how much of the louder one is not in the other, from one time to another */
const apart = (a, b, from, to) => { const x = sum(a, from, to), y = sum(b, from, to); return Math.max(x, y) > 1e-4 ? Math.abs(x - y) / Math.max(x, y) : NaN; };
/** what each handle does, beside FULL, the sound with an envelope over it that is open at once and stays so */
const HANDLES = {
  attack: (op, full) => apart(full, heard(op, { a: 2000 }), 0, 200),
  // (alone, where the sound has notes of its own: it brings its own sustain down)
  decay: op => { const s = D.envOwn(op) ? {} : { s: 20 }; return apart(heard(op, { d: 20, ...s }), heard(op, { d: 5000, ...s }), 40, 200); },
  sustain: (op, full) => apart(full, heard(op, { d: 20, s: 5 }), 40, 200),
  release: op => apart(heard(op, { r: 10 }), heard(op, { r: 4000 }), 220, 450),
  delay: (op, full) => apart(full, heard(op, { pts: D.envAs(START, 'DAHDSR', op).pts.map((p, i) => (i ? p : [150, 0, 0])), sus: 3 }), 0, 140),
};
const sounds = [...['OSC', 'FM', 'TABLE', 'PD', 'PLUCK', 'VOICE'].map(type => [type, 0, '']), ...Array.from({ length: 16 }, (_, i) => ['DRUM', i, 'circuit ' + (i + 1)]), ...Object.entries(M.KINDS).flatMap(([type, k]) => k.models.map((name, wave) => [type, wave, name]))];
const dead = [], silent = []; let n = 0, own = 0;
for (const [type, wave, name] of sounds) {
  if (only && type !== only) continue;
  const op = M.op({ type, ...(M.opTypeDefaults?.(type) || {}), wave }), says = type + (name ? ' ' + name : ''), plain = heard(op);
  // (made of a recording, which is not here; asked again, for the end of the sound before it can be in the first)
  const none = () => sum(heard(op), 0, 100) < 1e-4; if (sum(plain, 0, 450) < 1e-2 || M.KINDS[type]?.models[wave] === 'CROWD' && none() | none()) { silent.push(says); continue; }
  ++n; const got = {}, full = heard(op, { a: 0, s: 100 });
  for (const [handle, far] of Object.entries(HANDLES)) {
    // (a clap or a tap is over before the key is up: there is nothing left to let go)
    if (handle === 'release' && sum(full, 150, 200) < 0.12 * sum(plain, 0, 50)) continue;
    // (and a tick before it could fall)
    if ((handle === 'decay' || handle === 'sustain') && sum(full, 40, 200) < 1e-2) continue;
    got[handle] = far(op, full); if (!(got[handle] > 0.15)) dead.push(`${says}: ${handle} (${got[handle].toFixed(2)})`);
  }
  if (D.envOwn(op)) { ++own; assert.equal(D.envKind(START, op), 'NATURAL', says); let off = apart(plain, full, 0, 200);
    // (some hits are never twice the same: the nearest of a few)
    for (let i = 0; i < 6 && off > 0.1; ++i) off = Math.min(off, apart(heard(op), heard(op, { a: 0, s: 100 }), 0, 200));
    if (off > 0.15) dead.push(`${says}: the first shape changes it (${off.toFixed(2)})`); }
  if (only) console.log(says.padEnd(28), Object.entries(got).map(([k, v]) => k + ' ' + v.toFixed(2)).join('  '));
}
assert.deepEqual(dead, [], 'a handle that is not heard');
console.log(`ok   ${n} kinds of sound, ${own} of them with notes of their own: every handle is heard`);
if (silent.length) console.log('     not here without its recording: ' + silent.join(', '));
if (only) process.exit(0);

{ // by its commands: a piano is NATURAL until it is touched, and again when asked; each is one Undo
  const at = { track: 1 }, env = () => M.song.tracks[1].patch.ops[0].env, run = (id, a) => C.exec(id, { where: 'op', k: 0, ...a }, { at }), kind = () => D.envKind(env(), M.song.tracks[1].patch.ops[0]);
  // Change only the first operator. A family change replaces the whole sound.
  const original = structuredClone(M.song.tracks[1].patch);
  original.ops[0] = M.op({ ...original.ops[0], type: 'PIANO',
    ...M.opTypeDefaults('PIANO'), wave: 0, unison: 1 });
  assert.ok(C.exec('sound.put', { sound: { patch: original } }, { at }));
  const was = JSON.stringify(env()); assert.equal(kind(), 'NATURAL');
  run('env.put', { env: { a: 500 } }); assert.equal(kind(), 'ADSR'); assert.deepEqual([env().a, env().s, env().over], [500, 100, 1]); C.exec('edit.undo'); assert.equal(JSON.stringify(env()), was, 'one Undo');
  for (const k of D.envKinds({ type: 'PIANO' })) { run('env.kind', { kind: k }); assert.equal(kind(), k); } run('env.kind', { kind: 'NATURAL' }); assert.deepEqual([env().over, env().ring, env().pts], [undefined, undefined, undefined]);
  C.exec('env.value', { where: 'op', k: 0, key: 'r', value: 900 }, { at }); assert.deepEqual([kind(), env().ring, env().s], ['ADSR', 1, 100]); C.exec('edit.undo'); assert.equal(kind(), 'NATURAL');
  window.S88App.editBy([window.S88Ops.set(['tracks', 1, 'patch', 'ops', 0, 'env', 'd'], 900)], 'DECAY'); assert.deepEqual([env().d, env().s, env().over], [900, 50, 1], 'a decay has somewhere to go down to'); C.exec('edit.undo'); assert.equal(kind(), 'NATURAL');
  // the envelope that opens the filter, and Sweep: the first touch gives them something to open
  const patch = () => M.song.tracks[1].patch; H.write(s => Object.assign(s.tracks[1].patch, { filter: 0, cut: 110, fenv: 0 })); const play = () => loudness(note({ ...patch(), ops: patch().ops }, { fresh: true, secs: 0.4 })), dry = play();
  C.exec('env.put', { where: 'menv', k: 0, env: { d: 600 } }, { at }); assert.ok(patch().fenv > 0 && patch().filter && patch().cut < 100); assert.ok(apart(dry, play(), 0, 400) > 0.1, 'the free envelope is heard on a piano'); C.exec('edit.undo'); assert.deepEqual([patch().fenv, patch().filter, patch().cut], [0, 0, 110], 'one Undo');
  window.S88App.editBy([window.S88Ops.set(['tracks', 1, 'patch', 'fenv'], 60)], 'SWEEP'); assert.ok(patch().filter && patch().fenv === 60); assert.ok(apart(dry, play(), 0, 400) > 0.1, 'Sweep is heard on a piano'); C.exec('edit.undo'); assert.deepEqual([patch().fenv, patch().filter], [0, 0]);
  console.log('ok   Natural until it is touched, and again when it is asked for; Sweep and its envelope open a filter');
}
{ // no clicks: a held tone let go, closed and cut short never steps
  const step = (op, env) => { const x = note({ filter: 0, ops: [{ ...op, level: 60, env: clean({ ...START, ...D.envTouch(op, START, env) }) }] }, { skip: 0, secs: 0.3, after: 0.2 }), most = l => l.reduce((n, v, i) => (i ? Math.max(n, Math.abs(v - l[i - 1])) : 0), 0); return most(x.slice(12000)) / Math.max(1e-6, most(x.slice(2400, 12000))); };
  for (const type of ['PIANO', 'FM6', 'STRUCK', 'GUITAR', 'WIND']) { const op = M.op({ type, ...M.opTypeDefaults(type) }); for (const env of [{ r: 5 }, { a: 20, d: 60, s: 0 }, { r: 1500 }]) { const s = step(op, env); assert.ok(s < 1.6, `${type} ${JSON.stringify(env)}: a step of ${s.toFixed(2)}`); } }
  console.log('ok   no step at any turn');
}
{ // the hand still plays it: the pedal holds a note, many keys are many notes, legato keeps the note going, and more keys than voices do not click
  for (const type of ['PIANO', 'STRUCK', 'GUITAR', 'FM6']) {
    const op = M.op({ type, ...M.opTypeDefaults(type) }), over = env => ({ filter: 0, ops: [{ ...op, level: 50, env: clean({ ...START, ...D.envTouch(op, START, env) }) }] }), organ = over({ a: 0, d: 5, s: 100, r: 20 });
    const up = down => { const x = loudness(played(organ, [['pedal', down], ['on', 48], 0.2, ['off', 48], 0.3])); return x.slice(35, 45).reduce((a, b) => a + b) / x.slice(10, 20).reduce((a, b) => a + b); };
    assert.ok(up(127) > 0.2, `${type}: the pedal holds it (${up(127).toFixed(2)})`); assert.ok(up(0) < 0.05, `${type}: without it, it ends (${up(0).toFixed(3)})`);
    const loud = x => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length), one = loud(played(organ, [['on', 48], 0.2])), three = loud(played(organ, [['on', 48], ['on', 55], ['on', 64], 0.2])); assert.ok(three > one * 1.15, `${type}: three keys are three notes`);
    // (slow in, and a second key under it: legato does not begin again)
    const second = mode => { const x = loudness(played(over({ a: 300 }), [['on', 48], 0.5, ['on', 50], 0.15], mode)); return x.slice(51, 56).reduce((a, b) => a + b) / x.slice(44, 49).reduce((a, b) => a + b); };
    assert.ok(second(2) > 0.4, `${type}: legato goes on (${second(2).toFixed(2)})`);
    // (forty keys, faster than they end)
    const many = played(over({ a: 2, r: 3000 }), Array.from({ length: 40 }, (_, i) => [['on', 36 + i], 0.02, ['off', 36 + i]]).flat()), plain = played({ filter: 0, ops: [{ ...op, level: 50 }] }, Array.from({ length: 40 }, (_, i) => [['on', 36 + i], 0.02]).flat());
    const most = l => l.reduce((n, v, i) => (i ? Math.max(n, Math.abs(v - l[i - 1])) : 0), 0), top = l => l.reduce((n, v) => Math.max(n, Math.abs(v)), 0); assert.ok(many.every(Number.isFinite)); assert.ok(most(many) / top(many) < 1.5 * most(plain) / top(plain), `${type}: a stolen note clicks`);
  }
  console.log('ok   the pedal, chords, legato and stolen notes under an envelope laid over');
}
process.exit(0);
