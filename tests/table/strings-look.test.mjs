// The cello's hand and bow, and the guitar's fingers, where the engine has them (ui/table/things/cello/look.js, guitar/look.js).
//   node tests/table/strings-look.test.mjs
import assert from 'node:assert/strict';
import { drawn } from './drawn.mjs';

const far = (p, q) => Math.hypot(...p.map((v, k) => v - q[k])), mid = l => l.reduce((a, p) => a.map((v, k) => v + p[k] / l.length), [0, 0, 0]);
// ---- the cello: at every note of its highest string the finger is where the string bends, and the bow between that and the bridge
for (const PLACE of [0, 100]) for (const stop of [3, 12, 20, 27]) {
  const l = drawn('cello', { set: { PLACE }, told: [3, stop, 0, 1, 0, 0, 0, 0, 0, 0] }), y = 41 + 69 * 2 ** (-stop / 12), fingers = l.filter(p => p.name === 'finger'), hair = mid(l.find(p => p.name === 'hair').points)[1];
  const bend = l.filter(p => p.name === 'string').flatMap(p => p.points).filter(p => Math.abs(p[1] - y) < 0.12); assert(bend.length, 'the string bends at ' + y);
  const off = Math.min(...fingers.flatMap(p => p.points).map(p => far(p, mid(bend)))); assert(off < 0.8, `${stop} semitones up the finger is ${off.toFixed(1)} cm from where the string bends`);
  assert(hair > 41.8 && hair < y - 1, `${stop} semitones up, PLACE ${PLACE}: the hair at ${hair.toFixed(1)}, the finger at ${y.toFixed(1)}`);
}
// ---- the guitar: no finger is in the next one, whichever way each has gone; and a string is let go as it is heard, not after
const s = [1, -1, 1, -1, 1, -1].map(way => ({ plucks: 0, go: 1, way, fret: 0, on: 0, by: false })), told = n => [...Array(6).fill(32 * n), ...Array(6).fill(0)];
for (const flip of [1, -1]) {
  const l = drawn('guitar', { told: told(0), keep: { s: s.map(q => ({ ...q, way: q.way * flip })) } }).filter(p => p.name === 'tip').map(p => p.points.map(q => q[0]));
  for (let i = 1; i < 6; ++i) assert(Math.max(...l[i - 1]) < Math.min(...l[i]), `finger ${i} is ${(Math.max(...l[i - 1]) - Math.min(...l[i])).toFixed(2)} cm in the next`);
}
const keep = {}, strings = n => drawn('guitar', { told: told(n), keep }).filter(p => p.name === 'string').flatMap(p => p.points).filter(p => p[1] > 30 && p[1] < 45).map(p => p[0]); strings(0);
const rest = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5], aside = Math.max(...strings(1).map(x => Math.min(...rest.map(r => Math.abs(x - r * 1.09))))); assert(aside > 0.2, `as a string is heard it is ${aside.toFixed(2)} cm out of its place`);
// ---- each finger that stops a string has a rail of its own: any two may be at one fret
const at = drawn('guitar', { told: [...Array(6).fill(32 + 6), ...Array(6).fill(0)] }).filter(p => p.name === 'sleeve').map(p => mid(p.points)); at.forEach((p, i) => at.slice(i + 1).forEach(q => assert(far(p, q) > 0.85, 'two carriages are in one place')));
console.log('ok');
