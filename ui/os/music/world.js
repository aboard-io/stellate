// STELLATE 88 system software: MUSIC OF THE WORLD (docs/THEORY-PLAN.md). The rhythms, scales and tunings of
// ui/spl/theory, one thing in one file, gathered by tools/spl_world.mjs into ui/spl/theory/index.json. This reads a
// record and says what the program needs of it: a rhythm's strokes as steps, its hand signs along the cycle, a drum
// kit's pads; a scale's keys, the way it goes up and comes down, where it rests, the tuning that puts its exact cents
// on the twelve keys; and, for a song, what it knows about why it sounds as it does. Pure: no song kept, no engine, no
// drawing, no words for the screen (they are in the records, or the caller's). Defines window.S88World.
(function (root) {
'use strict';
const W = /** @type {S88WorldApi} */ ({});
/** @type {Map<string, WorldThing>} */
const things = new Map();
W.put = list => { for (const x of list) things.set(x.id, x); };
W.get = id => things.get(String(id || '').replace(/^spl\/theory\/|\.spl$/g, '')) || null;
W.all = kind => [...things.values()].filter(x => !kind || W.sort(x) === kind);
/** the subjects whose things are examples: a short score with what happens in it named. Their folder is the subject's name */
W.EXAMPLES = ['sound', 'melody', 'harmony', 'form', 'colour', 'words', 'writing', 'chance'];
W.sort = x => { const k = String(x.id || '').split('/')[0]; return /** @type {any} */ (W.EXAMPLES.includes(k) || (!k && x.bpm) ? 'example' : k || (x.pulses ? 'rhythm' : 'scale')); };
W.subject = x => { const k = String(x.id || '').split('/')[0]; return k === 'scale' || k === 'tuning' ? 'pitch' : k; };
const KEY = /** @type {Record<string, number>} */ ({ c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 });
/** one part's line as notes. A word is c4@8, [c4,e4]@8 or -@8 (nothing), its length in steps, and `|` is for the eye. bad: the first word that is none of these */
W.voice = text => { const notes = /** @type {any[]} */ ([]); let s = 0, bad = ''; for (const w of String(text || '').split(/\s+/)) { if (!w || w === '|') continue; const m = /^(-|\[?[a-g][#b]?\d(?:,[a-g][#b]?\d)*\]?)@(\d+)(!|\?)?$/.exec(w); if (!m) { bad = bad || w; continue; }
  if (m[1] !== '-') for (const q of m[1].replace(/[[\]]/g, '').split(',')) notes.push({ s, n: KEY[q[0]] + (q[1] === '#' ? 1 : q[1] === 'b' ? -1 : 0) + 12 * (+q[q.length - 1] + 1), l: +m[2], v: m[3] === '!' ? 116 : m[3] === '?' ? 62 : 92 }); s += +m[2]; } return { notes, len: s, bad }; };
W.score = x => { const parts = (x.parts || []).map(p => Object.assign({ name: p.name, sound: p.sound }, W.voice(p.text))); return { parts, len: Math.max(0, ...parts.map(p => p.len)), marks: x.marks || [] }; };
W.find = (kind, text) => { const q = plain(text); return W.all(kind).filter(x => [x.name, x.native, x.said, x.place, x.region, x.kind, x.id].some(v => plain(v).includes(q))); };
/** letters without their marks, small @param {unknown} v */
const plain = v => String(v || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// ======================================================================= rhythm
// strokes: a word a pulse, `|` for the eye, `-` nothing, `ti.ra.ki.ta` words that share a pulse
W.pulsesOf = text => String(text || '').split(/\s+/).filter(x => x && x !== '|').map(x => x.split('.'));
W.steps = r => (r.pulses || 0) * (r.step || 1);
W.rows = r => (r.kit || []).map(k => k.name);
W.hits = r => {
  const out = /** @type {WorldHit[]} */ ([]), rows = W.rows(r), st = r.step || 1, one = (/** @type {number} */ row, /** @type {number} */ at, /** @type {number} */ level, /** @type {string} */ word) => {
    const s = Math.floor(at + 1e-6), h = /** @type {WorldHit} */ ({ s, n: row, v: Math.max(1, Math.min(127, Math.round((((r.kit || [])[row] || {}).level || 96) * level))), o: Math.round((at - s) * 100) }); if (word) h.word = word; out.push(h); };
  W.pulsesOf(r.strokes).forEach((words, p) => words.forEach((w, i) => { if (w === '-') return;
    const pads = (r.hits || {})[w]; if (!pads) return; for (const name of pads) { const row = rows.indexOf(name); if (row >= 0) one(row, (p + i / words.length) * st, words.length > 1 && i ? 0.72 : 1, w); } }));
  for (const [name, line] of Object.entries(r.lines || {})) { const row = rows.indexOf(name); let k = 0; if (row < 0) continue;
    [...line].forEach((c, i) => { if (c === '.') return; const late = ((r.late || {})[name] || [])[k % (((r.late || {})[name] || []).length || 1)] || 0; ++k; one(row, i * st, c === 'X' ? 1.12 : c === 'o' ? 0.6 : 1, ''); const h = out[out.length - 1]; if (late) h.o = late; }); }
  return out.sort((a, b) => a.s - b.s || a.n - b.n);
};
// how long each row runs before it starts again, in steps, when a row has a length of its own (polymetre)
W.lengths = r => { const all = W.steps(r), rows = W.rows(r).map(n => { const l = (r.lines || {})[n]; return l ? l.length * (r.step || 1) : all; }); return rows.some(n => n !== all) ? rows : null; };
// where each part of the cycle starts, and what the hands do there
W.marks = r => { let p = 0; return (r.groups || []).map((len, i) => { const at = r.ends ? p + len - 1 : p, m = { step: at * (r.step || 1), pulse: at, len, sign: (r.hands || [])[i] || ((r.ends ? i === (r.groups || []).length - 1 : !i) ? 'start' : 'part') }; p += len; return m; }); };
W.meter = r => /** @type {any} */ ({ num: Math.min(32, r.pulses || 4), den: r.triple ? 8 : r.step === 1 ? 16 : r.step === 2 ? 8 : 4, groups: (r.groups || []).slice(), cycleName: String(r.name).slice(0, 24), step: r.step || 1 });
/** a rhythm as a song has it: at the song's own steps a pulse; and, turned, a cycle whose heavy stroke is its last, with that
 * stroke on the first beat of the bar, where a band that counts from one hears it */
W.fit = (r, m) => { let x = r; if (m && m.step && m.step !== r.step && !r.triple) x = Object.assign({}, r, { step: m.step }); if (!m || !m.turned || !r.ends) return x;
  const on = (/** @type {any[]} */ l) => l.slice(-1).concat(l.slice(0, -1)), o = /** @type {WorldThing} */ (Object.assign({}, x, { ends: false })); if (r.strokes) o.strokes = on(W.pulsesOf(r.strokes)).map(w => w.join('.')).join(' '); if (r.hands) o.hands = on(r.hands); if (r.counts) o.counts = on(r.counts);
  if (r.lines) o.lines = Object.fromEntries(Object.entries(r.lines).map(([k, l]) => [k, on([...l]).join('')])); if (r.late) o.late = Object.fromEntries(Object.entries(r.late).map(([k, l]) => [k, /[^.]$/.test((r.lines || {})[k] || '') ? on(l) : l])); return o; };
W.bpm = r => Math.max(20, Math.min(300, Math.round((r.tempo || 120) * (r.triple ? 1 / 3 : (r.step || 1) / 4))));
/** an even pattern of k hits over n steps, as near even as the steps allow: which records hold the same line */
W.line = (r, row) => { const st = r.step || 1; return W.hits(r).filter(h => W.rows(r)[h.n] === row).map(h => h.s / st); };

// ======================================================================= scales and tunings
const TWELVE = Array.from({ length: 12 }, (_, i) => i * 100);
// the key each step sits on: the nearest above or below, each key once (a half-flat stands on the natural it lowers)
W.keys = x => { const used = new Set(), n = (x.steps || []).length; return (x.steps || []).map((c, i) => { let k = Math.floor(c / 100 + 0.5); while (used.has(k) && k < 12) ++k; k = Math.min(k, 12 - (n - i)); while (used.has(k)) --k; used.add(k); return k; }); };
W.fits = x => (x.steps || []).length <= 12 && Math.abs((x.period || 1200) - 1200) < 1;
// the scale as a tuning of the twelve keys, set on the song's key: its own keys at their exact cents, the rest as they were
W.tuning = x => {
  const name = String(x.name).slice(0, 24), steps = x.steps || [];
  if (!W.fits(x)) return { name, scale: steps.slice(1).concat(x.period || 1200), root: 60 };
  const at = TWELVE.slice(), keys = W.keys(x); steps.forEach((c, i) => { at[keys[i]] = c; });
  for (let i = 1; i < 12; ++i) if (!keys.includes(i) && at[i] <= at[i - 1]) at[i] = at[i - 1] + 1; // (a key between two that crossed: in order still)
  for (let i = 10; i > 0; --i) if (!keys.includes(i) && at[i] >= at[i + 1]) at[i] = at[i + 1] - 1;
  if (at.every((c, i) => Math.abs(c - i * 100) < 0.5)) return null;
  return { name, scale: at.slice(1).concat(1200), keyed: 1 };
};
// the engine's own scale that shares most keys with this one: what its snapping and its chords go by
W.nearest = (x, scales) => { const mine = new Set(W.keys(x)); let best = 'CHROMATIC', bestD = 99; for (const [name, l] of Object.entries(scales)) { if (l.length > 11) continue; const d = l.filter(k => !mine.has(k)).length + [...mine].filter(k => !l.includes(k)).length; if (d < bestD) { best = name; bestD = d; } } return best; };
// a degree (1 the first note, 8 of a seven-note scale the first an octave up, 0 the last one below) as semitones from the key
W.degree = (x, d) => { const keys = W.fits(x) ? W.keys(x) : (x.steps || []).map((_, i) => i), n = keys.length, k = d - 1, o = Math.floor(k / n); return keys[((k % n) + n) % n] + o * (W.fits(x) ? 12 : n); };
W.degreeOf = (x, semis) => { const k = ((semis % 12) + 12) % 12, i = W.keys(x).indexOf(k); return i + 1; };
// what the scale says of one key: is it in it, on the way up, on the way down, a place to rest
W.say = (x, semis) => { const d = W.degreeOf(x, semis), n = (x.steps || []).length, has = (/** @type {number[] | undefined} */ l) => !l || l.some(q => ((q - 1) % n + n) % n === d - 1);
  return { degree: d, in: d > 0, up: d > 0 && has(x.up), down: d > 0 && has(x.down), rest: d > 0 && !!x.rests && has(x.rests), king: d > 0 && !!x.king && has([x.king]), name: d > 0 ? (x.names || [])[d - 1] || String(d) : '', off: d > 0 && W.fits(x) ? Math.round((x.steps || [])[d - 1] - ((semis % 12 + 12) % 12) * 100) : 0 }; };
// how it goes: up, down again, then its phrases, as notes in steps of a quarter beat
W.phrase = (x, root0 = 60) => {
  const n = (x.steps || []).length, full = Array.from({ length: n }, (_, i) => i + 1), out = /** @type {{ s: number, n: number, l: number, v: number }[]} */ ([]); let s = 0;
  const say = (/** @type {number[]} */ l, /** @type {number} */ each, /** @type {number} */ last) => { l.forEach((d, i) => { const end = i === l.length - 1, len = end ? last : each; out.push({ s, n: Math.max(0, Math.min(127, root0 + W.degree(x, d))), l: len, v: end ? 100 : 88 }); s += len; }); };
  if (W.sort(x) === 'tuning') { for (const p of x.phrases || [[1]]) { say(p, 2, 4); const at = s; for (const d of p) out.push({ s: at, n: Math.max(0, Math.min(127, root0 + W.degree(x, d))), l: 10, v: 84 }); s = at + 12; } return out; } // (one by one, then together)
  if (n > 12) { say(x.phrases && x.phrases[0] || [1], 4, 8); return out; }
  say((x.up || full).concat(n + 1), 2, 4); say((x.down || full).slice().reverse().reduce((/** @type {number[]} */ l, d) => l.concat(d), [n + 1]), 2, 4);
  for (const p of x.phrases || []) say(p, 2, 6);
  return out;
};

// what of the shelf a song still keeps to: another scale, tuning or metre chosen since, and it is let go
W.now = song => { const th = /** @type {any} */ (song).theory || {}, r = th.rhythm ? W.get(th.rhythm) : null, sc = th.scale ? W.get(th.scale) : null, tn = th.tuning ? W.get(th.tuning) : null, m = /** @type {any} */ (song).meter, M = root.S88;
  const tuned = (/** @type {WorldThing} */ x) => { const t = W.tuning(x); return (t ? t.name : '') === (song.tuning && song.tuning.name || ''); };
  return { rhythm: r && m && m.cycleName === String(r.name).slice(0, 24) ? W.fit(r, m) : null, scale: sc && (!M || song.scale === W.nearest(sc, M.SCALES)) && tuned(sc) ? sc : null, tuning: tn && tuned(tn) ? tn : null }; };

// ======================================================================= why does this work: what is in a song, named
// Each finding is { id, a } : which sentence (theory-why-ID in the words) and its numbers. Only what can be counted.
W.why = song => {
  const out = /** @type {{ id: string, a: Record<string, any>, thing?: string }[]} */ ([]), now = W.now(song), add = (/** @type {string} */ id, /** @type {any} */ a = {}, /** @type {string} */ thing = '') => out.push(thing ? { id, a, thing } : { id, a });
  const r = now.rhythm, sc = now.scale, key = song.key || 0;
  if (r) add('cycle', { name: r.name, n: r.pulses, groups: (r.groups || []).join(' + ') }, r.id);
  // a line of a drum, against the timelines we know (as long as itself or half: said once, the longest)
  song.tracks.forEach((/** @type {Track} */ tr, /** @type {number} */ t) => { const p = tr.patterns[tr.cur || 0]; if (!p || !p.notes.length || p.notes.length > 2000) return;
    if (tr.mode === 3) { if (r && t === W.trackOf(song)) { offs(tr, p, add); return; }
      const rows = new Map(); for (const n of p.notes) { if (!rows.has(n.n)) rows.set(n.n, new Set()); rows.get(n.n).add(n.s); }
      let hit = null; for (const [pad, at] of rows) { const len = (p.padSteps && p.padSteps[pad]) || p.len, k = known(at, len); if (k && (!hit || k.size > hit.size)) hit = Object.assign(k, { pad }); }
      if (hit) add('line', { part: tr.name, name: hit.x.name }, hit.x.id);
      const beats = back(rows, p.len); if (beats) add('backbeat', { part: tr.name });
      cross(rows, p, tr, add); offs(tr, p, add); return; }
    if (tr.mode > 1 && tr.mode !== 0) return;
    const w = new Array(12).fill(0); for (const n of p.notes) w[(((n.n - key) % 12) + 12) % 12] += n.l || 1; const total = w.reduce((a, b) => a + b, 0) || 1;
    if (sc && W.fits(sc)) { const out0 = w.reduce((a, x, k) => a + (W.say(sc, k).in ? 0 : x), 0) / total, rest = p.notes.filter((/** @type {any} */ n) => (n.l || 1) >= 3), on = rest.filter((/** @type {any} */ n) => W.say(sc, n.n - key).rest || W.say(sc, n.n - key).king).length;
      if (out0 < 0.02) add('inside', { part: tr.name, name: sc.name }, sc.id); else add('outside', { part: tr.name, name: sc.name, share: Math.round(out0 * 100) }, sc.id);
      if (rest.length > 1 && on / rest.length > 0.6) add('rests', { part: tr.name }); }
    else if (p.notes.length > 5) { const used = w.map((x, k) => x ? k : -1).filter(k => k >= 0); if (used.length === 5 && !used.some((k, i) => used.includes((k + 1) % 12))) add('five', { part: tr.name }); }
  });
  // (what several parts do is said once; of those outside, the three that are most)
  for (const id of ['inside', 'rests']) { const l = out.filter(f => f.id === id); if (l.length > 1) { l[0].a.part = l.map(f => f.a.part).join(', '); for (const f of l.slice(1)) out.splice(out.indexOf(f), 1); } }
  const far = out.filter(f => f.id === 'outside').sort((a, b) => b.a.share - a.a.share); for (const f of far.slice(3)) out.splice(out.indexOf(f), 1);
  const dt = song.tuning; if (dt && dt.name) add('tuning', { name: now.tuning ? now.tuning.name : sc ? sc.name : dt.name }, (now.tuning || sc || {}).id || '');
  if ((song.swing || 50) > 52) add('swing', { ratio: (/** @type {number} */ (song.swing) / (100 - /** @type {number} */ (song.swing))).toFixed(1) });
  return out;
};
W.trackOf = song => { const r = W.now(song).rhythm; return r ? song.tracks.findIndex((/** @type {Track} */ t) => t.mode === 3 && t.name === W.trackName(r)) : -1; };
W.trackName = r => String(r.name).toUpperCase().slice(0, 16);
/** a timeline whose hits are these steps, at any size and from the same start @param {Set<number>} at @param {number} len */
const known = (at, len) => { let best = null; for (const x of W.all('rhythm')) { if (x.kind !== 'timeline' && x.kind !== 'cross') continue; const row = W.rows(x)[0], l = W.line(x, row), n = x.pulses || 1, k = len / n; if (l.length < 3 || ![1, 2, 4].includes(k) && ![2, 4].includes(len / n)) continue;
  for (const reps of [1, 2]) { const u = len / (n * reps); if (!Number.isInteger(u)) continue; const want = new Set(); for (let q = 0; q < reps; ++q) for (const s of l) want.add((s + q * n) * u); if (want.size === at.size && [...want].every(s => at.has(s)) && (!best || want.size > best.size)) best = { x, size: want.size }; } } return best; };
/** the loud drum on two and four @param {Map<number, Set<number>>} rows @param {number} len */
const back = (rows, len) => { if (len % 16) return false; for (const at of rows.values()) { let ok = at.size <= len / 8 + 2; for (let b = 0; b < len; b += 16) if (!at.has(b + 4) || !at.has(b + 12) || at.has(b) || at.has(b + 8)) ok = false; if (ok) return true; } return false; };
/** two rows, one even in threes and one in twos or fours */
const cross = (/** @type {Map<number, Set<number>>} */ rows, /** @type {any} */ p, /** @type {any} */ tr, /** @type {any} */ add) => { const even = (/** @type {Set<number>} */ at, /** @type {number} */ len) => { const l = [...at].sort((a, b) => a - b), g = l[1] - l[0]; return l.length > 1 && l.every((s, i) => s === l[0] + i * g) && l.length * g === len ? g : 0; };
  const gaps = [...rows].map(([pad, at]) => even(at, (p.padSteps && p.padSteps[pad]) || p.len)).filter(Boolean); for (const a of gaps) for (const b of gaps) if (a > b && a % b && (2 * a === 3 * b || 3 * a === 4 * b || 4 * a === 5 * b)) { add('cross', { part: tr.name, a: 2 * a === 3 * b ? 3 : 3 * a === 4 * b ? 4 : 5, b: 2 * a === 3 * b ? 2 : 3 * a === 4 * b ? 3 : 4 }); return; } };
/** hits moved off the grid by hand */
const offs = (/** @type {any} */ tr, /** @type {any} */ p, /** @type {any} */ add) => { const l = p.notes.filter((/** @type {any} */ n) => Math.abs(n.o || 0) >= 6).length; if (l && l / p.notes.length > 0.05) add('late', { part: tr.name, n: l }); };

root.S88World = W;
if (typeof module !== 'undefined' && module.exports) module.exports = W;
})(typeof window !== 'undefined' ? window : globalThis);
