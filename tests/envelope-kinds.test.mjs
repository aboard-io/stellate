// Every kind of envelope (ui/os/core/envelope-kinds.js), chosen by its command, reaches the engine and shapes the sound as it is
// drawn; in the song's beats too; and a drawn one is made of points, bends, a place to wait and a loop.
//   S88_ENGINE_DIR=build/heap node tests/envelope-kinds.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { loudness, note } from './sound-kit.mjs';

const H = createRequire(import.meta.url)('./headless.js').boot(); await H.ready;
const { S88: M, S88C: C, S88D: D, S88Doc: Doc, S88App: A } = globalThis.window, ok = s => console.log('ok   ' + s);
const at = { track: 1 }, patch = () => M.song.tracks[1].patch, env = () => patch().ops[0].env, run = (id, a = {}) => C.exec(id, { where: 'op', k: 0, ...a }, { at });
const sent = () => JSON.parse(M.songForEngine()).tracks[1].patch.ops[0].env;
/** the level of ENV at MS, the key held for HELD: worked out from its points as the page draws them */
function level(env, ms, held) {
  const p = D.envPoints(env), gate = D.envGate(env), r = env.r; let t = 0, from = 0;
  const wait = env.loop === 'REPEAT' || env.loop === 'ALTERNATE' ? null : gate;
  for (let i = 0; i < p.length; ++i) {
    if (ms < t + p[i][0]) return (from + (p[i][1] - from) * D.envBend((ms - t) / p[i][0], p[i][2])) / 100;
    t += p[i][0]; from = p[i][1];
    if (i === wait) { if (ms < held) return from / 100; t = Math.max(t, held); }
  }
  return from / 100 * Math.exp(-4.6 * (ms - t) / r);
}
/** a wave with ENV, 10 ms at a time, as a share of what it is wide open */
const wave = env => ({ ops: [{ type: 'OSC', wave: 0, level: 30, env }] }), full = loudness(note(wave({ a: 0, d: 10, s: 100, r: 10 }), { secs: 0.3 })).reduce((a, b) => a + b, 0) / 30;
const heard = (e, o = {}) => loudness(note(wave(e), { skip: 0, ...o })).map(v => v / full);
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a.toFixed(2)} and not ${b.toFixed(2)}`);

const START = { a: 60, d: 300, s: 40, r: 200 };
const plain = () => { run('env.kind', { kind: 'ADSR' }); run('env.put', { env: START }); };
{
  for (const kind of D.ENV_KINDS) {
    plain(); if (kind !== 'ADSR') assert.equal(run('env.kind', { kind }), true);
    assert.equal(D.envKind(env()), kind); assert.equal(D.envKind(sent()), kind, 'the engine has a ' + kind);
    if (kind === 'LOOP') continue;
    const e = env(), got = heard(e, { secs: 0.8, after: 0.5 });
    for (const ms of [35, 65, 125, 205, 305, 505, 705, 845, 905, 1005]) near(got.slice(ms / 10 - 1.5, ms / 10 + 1.5).reduce((a, b) => a + b, 0) / 3, level(e, ms, 800), 0.1, kind + ' at ' + ms + ' ms');
  }
  assert.deepEqual(Doc.errors, []); ok('each kind is chosen by its command, reaches the engine and is heard as it is drawn');
}
{
  const as = kind => { plain(); run('env.kind', { kind }); return heard(env(), { secs: 0.8, after: 0.3 }); }, was = as('ADSR'), far = kind => Math.max(...as(kind).map((v, i) => Math.abs(v - was[i])));
  assert.ok(far('CURVE') < 0.2 && far('DRAWN') < 0.2, 'bent and drawn begin as the sound was'); for (const k of ['DAHDSR', 'AD', 'LOOP']) assert.ok(far(k) > 0.3, k + ' is another sound');
  plain(); run('env.kind', { kind: 'AD' }); const short = heard(env(), { secs: 0.03, after: 0.5 }); assert.ok(short[10] > 0.4, 'a hit goes on when the key is up at once');
  plain(); run('env.put', { env: { a: 5, d: 100 } }); run('env.kind', { kind: 'LOOP' }); const round = heard(env(), { secs: 1.2 }), dips = round.filter((v, i) => i > 1 && i < round.length - 2 && v < 0.6 && v <= round[i - 1] && v < round[i + 1] && v <= round[i - 2]).length; assert.ok(dips >= 4 && dips <= 8, dips + ' times down in 1.2 s, 200 ms each');
  ok('a bend and a drawing start from the sound there is; a hit, a hold and a loop are other sounds');
}
{ // back and forth
  for (const from of D.ENV_KINDS) for (const to of D.ENV_KINDS) { plain(); run('env.kind', { kind: from }); run('env.kind', { kind: to }); assert.equal(D.envKind(env()), to, from + ' to ' + to); }
  for (const kind of ['DAHDSR', 'CURVE']) { plain(); run('env.kind', { kind }); run('env.kind', { kind: 'ADSR' }); assert.deepEqual([env().a, env().d, env().s, env().r, env().pts], [60, 300, 40, 200, undefined], kind + ' and back'); }
  assert.equal(C.can('env.kind', { where: 'op', k: 0, kind: 'NONE' }), false); ok('any kind can be made of any other');
}
{ // in beats: the engine is sent ms, which follow the tempo
  plain(); C.exec('song.bpm', { value: 120 }); run('env.kind', { kind: 'DRAWN' }); run('env.put', { env: { pts: [[0, 100, 0], [250, 100, 0], [0, 0, 0], [250, 0, 0]], sus: -1, ls: -1, le: -1 } });
  run('env.beats'); assert.equal(env().beats, 1); assert.deepEqual(env().pts.map(p => p[0]), [0, 500, 0, 500]); assert.deepEqual(sent().pts.map(p => p[0]), [0, 250, 0, 250]);
  C.exec('song.bpm', { value: 60 }); assert.deepEqual(sent().pts.map(p => p[0]), [0, 500, 0, 500]); assert.deepEqual(env().pts.map(p => p[0]), [0, 500, 0, 500], 'the song is as it was');
  run('env.point', { i: 1, key: 't', value: 750 }); assert.equal(sent().pts[1][0], 750, 'a change after it was sent is sent');
  C.exec('song.bpm', { value: 120 }); run('env.beats'); assert.equal(env().beats, undefined); assert.equal(env().pts[1][0], 375); ok('an envelope keeps the time of the song');
}
{ // the shapes to start from
  for (const shape of Object.keys(A.MSEG_SHAPES)) { run('env.shape', { shape }); const e = env(), got = heard(e, { secs: 1 }); assert.ok(got.length && ['DRAWN', 'LOOP', 'AD'].includes(D.envKind(e)), shape); assert.ok(e.pts.length <= M.MSEG_MAX); }
  assert.deepEqual(Doc.errors, []); ok(Object.keys(A.MSEG_SHAPES).length + ' shapes to start from');
}
{ // every layer at once
  C.exec('op.kind', { k: 1, type: 'OSC' }, { at }); C.exec('op.value', { k: 1, key: 'level', value: 60 }, { at }); C.exec('env.kind', { where: 'layers', kind: 'AD' }, { at });
  assert.deepEqual([0, 1].map(k => D.envKind(patch().ops[k].env)), ['AD', 'AD']); C.exec('edit.undo'); assert.notEqual(D.envKind(patch().ops[1].env), 'AD'); ok('one choice for every layer, and one step');
}
console.log('envelope kinds: all passed'); process.exit(0);
