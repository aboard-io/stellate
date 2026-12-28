// JUICE (src/stellate88/Juice.h): what a real rack's parts do to its sound. On by default, as loud with it as without, brighter
// on top where a rack is dark, its notes' fronts kept, its pitch true, and nothing at all at 0.
import assert from 'node:assert/strict';
import { M, Hosts, engine, init, mountRack, clone, R } from './hosts-kit.mjs';
const SR = 48000, dB = v => 10 * Math.log10(v + 1e-14), iir = (x, b, a) => { const y = new Float64Array(x.length); let p = 0, q = 0, r = 0, s = 0; for (let i = 0; i < x.length; ++i) { const v = b[0] * x[i] + b[1] * p + b[2] * q - a[0] * r - a[1] * s; q = p; p = x[i]; s = r; r = v; y[i] = v; } return y; };
const power = x => { let s = 0; for (const v of x) s += v * v; return s / x.length; };
const loud = x => dB(power(iir(iir(x, [1.53512485958697, -2.69169618940638, 1.19839281085285], [-1.69065929318241, 0.73248077421585]), [1, -2, 1], [-1.99004745483398, 0.99007225036621])));
const high = (x, hz) => { let y = x; for (let k = 0; k < 4; ++k) { const w = 2 * Math.PI * hz / SR, al = Math.sin(w) / 1.414, c = Math.cos(w), n = 1 + al; y = iir(y, [(1 + c) / 2 / n, -(1 + c) / n, (1 + c) / 2 / n], [-2 * c / n, (1 - al) / n]); } return power(y); };
const front = x => { let m = 0; for (let i = 0; i < 0.03 * SR; ++i) m = Math.max(m, Math.abs(x[i])); return m; };
const play = async (song, juice) => { const s = clone(song); for (const m of s.micro) m.juice = juice; const e = await engine(s), out = []; let f = 0; for (const n of [33, 45, 52, 57]) { e.midi(0x90, n, 105); const x = e.play(0.9); f += dB(front(x) ** 2) / 4; out.push(...x); e.midi(0x80, n, 0); out.push(...e.play(0.35)); } assert(out.every(v => Number.isFinite(v) && Math.abs(v) < 1.5)); return { out, loud: loud(out), top: dB(high(out, 4000)) - loud(out), f }; };
const at = [], tops = [], fronts = [];
for (const id of ['eurorack', 'eurorack-swarm', 'cabinet-15', 'cabinet-15-bass', 'matrix-cabinet', 'matrix-cabinet-bass', 'west-cabinet', 'west-208', 'acid-box', 'east-coast']) {
  await init(2); await mountRack(id, 0); const song = clone(M.song), e = song.micro[R.rackAt(song, 0).design]; assert.equal(e.juice, R.JUICE, id + ' has it');
  const a = await play(song, 0), b = await play(song, R.JUICE), again = await play(song, R.JUICE);
  assert.deepEqual(b.out, again.out, id + ': the same twice'); /* (the swarm's 2.8 was hidden while both were clipped to one height, and is 3.2 since the starter song has no echo of its own) */ assert(Math.abs(b.loud - a.loud) < 3.5, `${id}: ${(b.loud - a.loud).toFixed(1)} dB louder`); fronts.push(b.f - a.f); at.push(b.loud - a.loud); tops.push(b.top - a.top);
}
const mid = l => { const o = l.slice().sort((a, b) => a - b), h = o.length >> 1; return o.length % 2 ? o[h] : (o[h - 1] + o[h]) / 2; }; /* (1.18 with that echo, 1.23 dry) */ assert(Math.abs(mid(at)) < 1.3, 'as loud'); assert(mid(fronts) > -1.5, 'the front of a note is kept: ' + fronts.map(v => v.toFixed(1))); assert(mid(tops) > 2.5, 'a top that was not there: ' + tops.map(v => v.toFixed(1)));
// it answers the hand, on the whole instruments too: a hard note is not a soft one made louder. (How unlike the two are, once as loud. These three hear no touch of their own)
{ const apart = async (song, j) => { const of = async v => { const s = clone(song); for (const m of s.micro) { m.juice = j; if (m.graph) m.graph.juice = j; } const e = await engine(Hosts.expand(s)); e.midi(0x90, 45, v); return e.play(0.6); }; const a = await of(25), b = await of(127); let ab = 0, aa = 0, bb = 0; a.forEach((x, i) => { ab += x * b[i]; aa += x * x; bb += b[i] * b[i]; }); return dB((bb - ab * ab / aa) / bb); };
  for (const id of ['walnut', 'quintet', 'field-case']) { await init(2); await mountRack(id, 0); const song = clone(M.song), none = await apart(song, 0), some = await apart(song, 100); console.log(id.padEnd(12), 'soft against hard: without', none.toFixed(1), 'with', some.toFixed(1), 'dB'); assert(none < -60 && some > -25, id + ': JUICE answers the hand'); } }
// it goes with the rack: set in SPL, kept by an edit, and 0 is a number too
{ const g = clone(M.song.micro[R.rackAt(M.song, 0).design].graph); g.juice = 0; assert.equal(R.entry(g, 'A').juice, 0); g.juice = 73; assert.equal(R.entry(g, 'A').juice, 73); }
console.log('juice: ' + at.length + ' racks, loudness ' + mid(at).toFixed(1) + ' dB, over 4 kHz ' + mid(tops).toFixed(1) + ' dB'); process.exit(0);
