// @ts-check
// A SONG AS A SPACE for the atlas (docs/ZUI.md): time runs to the right and tracks run down, at every distance, so one bar is one place.
//   far     the parts of the song, each a block as long as it lasts
//   nearer  its tracks, a region wherever something plays
//   nearer  a region's notes, at their time and pitch
// It is made from the song's data alone, with no page and no engine, so a terminal or a plug-in can have it too. Ids are stable while a song is
// edited (part, track), so an address keeps its meaning. MIT
(function (root) {
'use strict';
/** @typedef {import('./lib/atlas/index').Chunk} Chunk @typedef {import('./lib/atlas/index').Source} Source */
const HUE = /** @type {Record<string, string>} */ ({ RED: '#e52521', ORANGE: '#f06a00', YELLOW: '#ffb800', GREEN: '#00a859', SKY: '#0099cc', BLUE: '#1d5bff', PURPLE: '#7b2cbf', PINK: '#e5488a', GRAY: '#8a8a80' });
const hue = (/** @type {string} */ c) => /^#[0-9a-f]{6}$/i.test(c || '') ? c : HUE[String(c || '').toUpperCase()] || HUE.GRAY;
const hash = (/** @type {string} */ s) => { let h = 2166136261; for (let i = 0; i < s.length; ++i) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], pitch = (/** @type {number} */ n) => NOTES[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1);
/** where the heading of a thing is, as a share of its height: the same rule as math.js's head */
const headOf = (/** @type {number} */ aspect) => Math.min(0.12, 0.08 * aspect);

/** columns, one row a node @param {string} id @param {string} name @param {number} aspect @param {string} color @param {number} size @param {string} note */
function table(id, name, aspect, color, size, note) {
  const c = /** @type {any} */ ({ v: 1, id, rev: '', aspect, ids: [], up: [], rects: [], names: [], kind: [], kinds: [], color: [], colors: [], more: [], size: [], notes: [] }), pick = (/** @type {string[]} */ l, /** @type {string} */ v) => { const i = l.indexOf(v); return i < 0 ? l.push(v) - 1 : i; };
  const add = (/** @type {{ id: string, up: number, r: number[], name: string, kind: string, color: string, more?: number, size?: number, note?: string }} */ n) => { c.ids.push(n.id); c.up.push(n.up); c.rects.push(...n.r.map(v => Math.round(v * 1e7) / 1e7)); c.names.push(n.name); c.kind.push(pick(c.kinds, n.kind)); c.color.push(pick(c.colors, n.color)); c.more.push(n.more || 0); c.size.push(n.size || 0); c.notes.push(n.note || ''); return c.ids.length - 1; };
  add({ id, up: -1, r: [0, 0, 1, 1], name, kind: id === 'song' ? 'song' : id.includes('/t') ? 'region' : 'section', color, more: 1, size, note });
  return { add, done: () => { c.rev = hash(JSON.stringify([c.ids, c.rects, c.names, c.color, c.notes])); return /** @type {Chunk} */ (c); } };
}

/** @param {() => any} song reads the song as it is now @param {{ wide?: number }} [o] wide: width / height of the whole song */
function create(song, o = {}) {
  /** the parts in order, with where they start, in bars */
  const parts = () => { const s = song(), byId = new Map((s.scenes || []).map((/** @type {any} */ q, /** @type {number} */ i) => [q.id, { q, i }])); let at = 0; return (s.sections || []).map((/** @type {any} */ sec, /** @type {number} */ i) => { const f = /** @type {any} */ (byId.get(sec.scene)) || { q: { name: '?', pats: [] } }, bars = Math.max(1, +sec.bars || 1), r = { i, bars, at, scene: f.q, sec }; at += bars; return r; }); };
  const steps = (/** @type {any} */ s) => +s.barSteps || 16, asp = () => { const l = parts(), bars = l.length ? l[l.length - 1].at + l[l.length - 1].bars : 1; return o.wide || Math.min(40, Math.max(1.6, bars / 24)); };
  /** the pattern a track plays in a part */
  const plays = (/** @type {any} */ p, /** @type {any} */ t, /** @type {number} */ i) => { const n = (p.scene.pats || [])[i]; return n >= 0 && t.patterns ? t.patterns[n] || null : null; };
  /** the inside of a thing under its heading */
  const inner = (/** @type {number} */ a) => { const h = headOf(a), g = 0.012; return { x: g / Math.max(1, a), y: h, w: 1 - 2 * g / Math.max(1, a), h: 1 - h - g }; };

  // where a part is in the song, and a track in a part: said once, so that the place a thing has and the shape its own chunk says are the same
  /** @param {any} p @param {number} bars @param {number} a */
  const partAt = (p, bars, a) => { const f = inner(a), w = f.w * p.bars / bars, g = Math.min(0.0008, w * 0.05); return [f.x + f.w * p.at / bars + g, f.y, w - 2 * g, f.h]; };
  /** @param {number} j @param {number} n @param {number} a */
  const trackAt = (j, n, a) => { const f = inner(a), h = f.h / Math.max(1, n); return [f.x, f.y + j * h + h * 0.05, f.w, h * 0.9]; };
  const all = (/** @type {any[]} */ l) => { const q = l[l.length - 1]; return q ? q.at + q.bars : 1; }, partShape = (/** @type {any} */ p, /** @type {any[]} */ l) => { const a = asp(), r = partAt(p, all(l), a); return a * r[2] / r[3]; };

  function whole() {
    const s = song(), l = parts(), a = asp(), bars = all(l), t = table('song', s.name || 'Song', a, '#4a4a44', bars, (s.bpm || 120) + ' bpm');
    for (const p of l) t.add({ id: 'song/p' + p.i, up: 0, r: partAt(p, bars, a), name: p.scene.name || 'Part', kind: 'section', color: hue(p.scene.color), more: 1, size: p.bars, note: 'bar ' + (p.at + 1) });
    return t.done();
  }
  /** @param {number} i */
  function part(i) {
    const s = song(), l = parts(), p = l[i]; if (!p) throw Error(S88L10n.t('ui-library-song-there-is-no-part-i-error', { i: String(i) })); const a = partShape(p, l), t = table('song/p' + i, p.scene.name || 'Part', a, hue(p.scene.color), p.bars, 'bar ' + (p.at + 1));
    s.tracks.forEach((/** @type {any} */ tr, /** @type {number} */ j) => { const q = plays(p, tr, j), has = q && (q.notes || []).length, clip = !has && (tr.clips || []).some((/** @type {any} */ c) => c && (c.at == null || c.at / steps(s) < p.at + p.bars && (c.at + (c.len || 1)) / steps(s) > p.at)); if (has || clip) t.add({ id: `song/p${i}/t${j}`, up: 0, r: trackAt(j, s.tracks.length, a), name: tr.name, kind: 'region', color: hue(tr.color), more: has ? 3 : 2, size: has ? q.notes.length : 0, note: has ? q.name : 'recording' }); });
    return t.done();
  }
  /** a region's notes: the pattern again and again for as long as the part lasts @param {number} i @param {number} j */
  function region(i, j) {
    const s = song(), l = parts(), p = l[i], tr = s.tracks[j], q = p && tr && plays(p, tr, j); if (!q) throw Error(S88L10n.t('ui-library-song-nothing-plays-there-error')); const pa = partShape(p, l), r = trackAt(j, s.tracks.length, pa), a = pa * r[2] / r[3], t = table(`song/p${i}/t${j}`, tr.name, a, hue(tr.color), q.notes.length, q.name), f = inner(a), div = tr.div > 0 ? tr.div : 1, long = p.bars * steps(s) * div, len = Math.max(1, q.len || long);
    let lo = Infinity, hi = -Infinity; for (const n of q.notes) { lo = Math.min(lo, n.n); hi = Math.max(hi, n.n); } const mid = (lo + hi) / 2, span = Math.max(12, hi - lo + 1), top = mid + span / 2, drum = tr.mode === 3; let left = 598;
    for (let k = 0; k * len < long && left > 0; ++k) for (const [m, n] of q.notes.entries()) { const at = k * len + n.s; if (at >= long || left-- <= 0) continue; t.add({ id: `song/p${i}/t${j}/n${k}.${m}`, up: 0, r: [f.x + f.w * at / long, f.y + f.h * (top - n.n - 0.5) / (span + 1), f.w * Math.min(n.l || 1, long - at) / long * 0.96, f.h / (span + 1) * 0.9], name: n.w || (drum ? '' : pitch(n.n)) || 'hit ' + n.n, kind: 'note', more: 4, color: hue(tr.color), size: n.v == null ? 100 : n.v }); }
    return t.done();
  }
  const get = (/** @type {string} */ id) => { const m = /^song(?:\/p(\d+)(?:\/t(\d+))?)?$/.exec(id); if (!m) throw Error(S88L10n.t('ui-library-song-there-is-no-id-error', { id: String(id) })); return m[2] != null ? region(+m[1], +m[2]) : m[1] != null ? part(+m[1]) : whole(); };
  /** @type {Set<(ids: string[]) => void>} */ const ears = new Set(); /** @type {Map<string, string>} */ const told = new Map();
  return /** @type {Source & { touch: () => string[] }} */ ({ root: 'song', async chunk(id) { const c = get(id); told.set(id, c.rev); return c; },
    async content(id) { const m = /^song\/p(\d+)\/t(\d+)$/.exec(id), p = m && parts()[+m[1]], tr = m && song().tracks[+m[2]], q = p && tr && plays(p, tr, +(m || [])[2]), lines = q ? q.notes.map((/** @type {any} */ n) => `${String(n.s).padStart(4)}  ${pitch(n.n).padEnd(4)} ${String(n.l).padStart(3)}  ${n.v == null ? 100 : n.v}${n.w ? '  ' + n.w : ''}`) : []; return { id, rev: hash(lines.join()), type: 'text', lines, from: 0, total: lines.length, spans: [], classes: [] }; },
    async search(q, limit = 20) { const w = q.toLowerCase(), out = /** @type {import('./lib/atlas/index').Hit[]} */ ([]), s = song(); for (const p of parts()) { const n = p.scene.name || 'Part'; if (n.toLowerCase().includes(w)) out.push({ id: 'song/p' + p.i, name: n, kind: 'section', path: [s.name], score: 1 }); s.tracks.forEach((/** @type {any} */ t, /** @type {number} */ j) => { const q2 = plays(p, t, j); if (q2 && q2.notes.length && (t.name + ' ' + q2.name).toLowerCase().includes(w)) out.push({ id: `song/p${p.i}/t${j}`, name: t.name, kind: 'region', path: [s.name, n], score: 0.8 }); }); } return out.sort((a, b) => b.score - a.score).slice(0, limit); },
    async path(id) { const p = id.split('/'), out = []; for (let i = 1; i < p.length; ++i) out.push(p.slice(0, i).join('/')); return out.length ? out : ['song']; },
    watch(changed) { ears.add(changed); return () => { ears.delete(changed); }; },
    /** the song was changed: only the chunks that are different are said, so moving one note asks for one region again and not for the song */
    touch() { const out = []; for (const [id, rev] of told) { let now = ''; try { now = get(id).rev; } catch { /* gone */ } if (now !== rev) { out.push(id); if (now) told.set(id, now); else told.delete(id); } } if (out.length) for (const f of ears) f(out); return out; } });
}
const api = { create, pitch };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
/** @type {any} */ (root).S88AtlasSong = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
