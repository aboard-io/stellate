// PRESETS ARE TESTS (docs/ROOM-PLAN.md, "Testing through the graph", 5): each script of ui/spl/room is run from an empty song, played for eight bars and stopped.
//   list()                 [{ id, file, title, about, first, src }]
//   play(m, p, bars)       { id, wrong, print, ... what was measured }
//                          and what it says is true of the sound: claims.json has what to take away, and how much that must change
//   alike(all)             the pairs that are nearly one and the same: [{ a, b, by }]
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { stands } from './holds.mjs';
import { sounds, playing, db } from './sound.mjs';

const CLAIMS = JSON.parse(readFileSync(new URL('claims.json', import.meta.url), 'utf8'));
const HOME = new URL('../../ui/spl/room/', import.meta.url), BANDS = 10, HOPS = 256;
export const list = () => (existsSync(HOME) ? readdirSync(HOME, { withFileTypes: true }).filter(d => d.isDirectory()).flatMap(d => readdirSync(new URL(d.name + '/', HOME)).filter(f => f.endsWith('.spl')).map(f => {
  const src = readFileSync(new URL(`${d.name}/${f}`, HOME), 'utf8'), of = k => new RegExp(`^# @${k} (.+)$`, 'm').exec(src)?.[1] || ''; return { id: `${d.name}/${f.slice(0, -4)}`, src, title: of('title'), about: of('about'), first: of('first') };
})).sort((a, b) => (a.id < b.id ? -1 : 1)) : []);

/** what it sounds like, small: how loud each of ten bands (two to three octaves of one pole each) is in each of 256 parts of the time, in dB over the quietest that counts */
function print(L, R) {
  const n = L.length, out = new Float32Array(BANDS * HOPS), low = new Float32Array(BANDS + 1), k = Array.from({ length: BANDS + 1 }, (_, i) => 1 - Math.exp(-2 * Math.PI * 40 * 2 ** (i * 0.9) / 48000)), size = Math.floor(n / HOPS);
  for (let h = 0; h < HOPS; ++h) { const sum = new Float64Array(BANDS); for (let i = h * size; i < (h + 1) * size; ++i) { const v = L[i] + R[i]; let was = 0; for (let b = 0; b <= BANDS; ++b) { low[b] += (v - low[b]) * k[b]; if (b) { const x = low[b] - was; sum[b - 1] += x * x; } was = low[b]; } } for (let b = 0; b < BANDS; ++b) out[h * BANDS + b] = Math.max(0, 80 + 10 * Math.log10(sum[b] / size + 1e-12)); }
  return out;
}
const mean = l => l.reduce((a, b) => a + b, 0) / l.length;
/** 1 the same, 0 nothing in common, both without their own middle */
const same = (a, b) => { const x = mean(a), y = mean(b); let u = 0, v = 0, w = 0; for (let i = 0; i < a.length; ++i) { const p = a[i] - x, q = b[i] - y; u += p * q; v += p * p; w += q * q; } return u / Math.sqrt(v * w + 1e-9); };

export async function play(m, p, bars = 8) {
  const wrong = [], no = (rule, says) => wrong.push({ rule, says }); for (const k of ['title', 'about', 'first']) if (!p[k]) no('told', `it has no @${k}`); if (/[.!?].*[.!?]/.test(p.about)) no('told', `more than one sentence: ${p.about}`);
  m.fresh();
  const r = await m.did('room.use', { preset: p.id.split('/')[1] }), t0 = Date.now();
  if (!r.ok || r.steps !== 1) return { id: p.id, wrong: [...wrong, { rule: 'script', says: r.threw || r.why || `opened in ${r.steps} steps` }] };
  wrong.push(...stands(m)); const s = m.table(); if (!s) return { id: p.id, wrong: [...wrong, { rule: 'one', says: 'there is no room in it' }] };
  for (const [ti, tr] of m.M.song.tracks.entries()) {
    let notes = 0;
    for (const q of tr.patterns || []) notes += q.notes?.length || 0;
    if (notes && tr.host?.id !== 'tabletop' && !(tr.stands >= 0) && tr.host?.id !== 'stand')
      no('chosen', `track ${ti} (${tr.name}) has ${notes} notes but is not a Room instrument`);
  }
  const bar = 240 / m.M.song.bpm, e = await playing(m), L = [], R = [], each = []; let first = -1, peak = 0, ms = 0;
  for (let b = 0; b < bars; ++b) { const q = e.render(bar, true); if (first < 0 && q.first >= 0) first = b * bar + q.first; peak = Math.max(peak, q.peak); ms += q.ms; each.push(db(q.rms)); L.push(q.L); R.push(q.R); }
  const flat = l => { const out = new Float32Array(l.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of l) { out.set(x, i); i += x.length; } return out; }, l = flat(L), rr = flat(R);
  if (!Number.isFinite(peak)) no('finite', 'there is a number in it that is none'); else if (peak > 16) no('limit', `its peak is ${peak.toFixed(1)}`); if (first < 0 || first > bar) no('heard', first < 0 ? `nothing in ${bars} bars` : `first heard after ${first.toFixed(1)} s, and a bar is ${bar.toFixed(1)}`);
  e.call('stop'); e.render(0.5); const a = e.render(1.5), z = e.render(1.5); if (z.rms > 1e-3 && z.rms > a.rms * 1.5 && z.rms > 10 ** (Math.max(...each) / 20) * 1.2) no('dies', `stopped, it is at ${db(a.rms).toFixed(0)} dB and then at ${db(z.rms).toFixed(0)}`);
  const claim = CLAIMS[p.id]; let took = null; if (!claim) no('told', 'claims.json does not say what to take away from it');
  else if (claim[0]) { const [line, least] = claim, w = await m.script(p.src + '\n' + line); if (!w.ok) no('told', `${line}: ${w.error}`); else { const o = await playing(m), q = o.render(4 * bar, true); let d = 0, was = 0; for (let i = 0; i < q.L.length; ++i) { d += (q.L[i] - l[i]) ** 2 + (q.R[i] - rr[i]) ** 2; was += l[i] ** 2 + rr[i] ** 2; } took = 10 * Math.log10(d / (was + 1e-12) + 1e-12); if (took < least) no('true', `${line} changes it by ${took.toFixed(0)} dB, and ${least} is asked`); } await m.script(p.src); }
  const kinds = [...new Set(s.things.filter(t => !m.T.plain(t.kind)).map(t => t.kind))].sort(); let left = 0, right = 0; for (let i = 0; i < l.length; ++i) { left += l[i] ** 2; right += rr[i] ** 2; }
  return { id: p.id, wrong, title: p.title, kinds, things: s.things.length, bpm: m.M.song.bpm, tracks: m.M.song.tracks.length, first, peak: db(peak), bars: each.map(x => Math.round(x)), side: Math.round(10 * Math.log10((right + 1e-9) / (left + 1e-9))), core: ms / (bars * bar * 10), after: db(z.rms), took, print: [...print(l, rr)], ms: Date.now() - t0 };
}
/** nearly one and the same: they sound alike all through, or the same things stand in both and they sound much alike */
export function alike(all) {
  const out = []; for (const [i, a] of all.entries()) for (const b of all.slice(0, i)) { if (!a.print || !b.print) continue; const by = same(a.print, b.print), kin = a.kinds.join() === b.kinds.join(); if (by > 0.95 || (kin && by > 0.85)) out.push({ a: a.id, b: b.id, by }); } return out;
}
