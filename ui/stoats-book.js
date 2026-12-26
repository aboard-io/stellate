// The book of Stoats (docs/STOATS.md): the drum patterns of ui/stoats/*.json, put in order. What leads to what, the way from
// the easiest, what is like what, looking for one, and how well each was built. It draws nothing and knows no words of its own.
(function (root) {
'use strict';
const KEY = 's88.stoats', GRID = { 16: 16, 8: 8, '8t': 12 }; // (the steps of a whole note)
const TIMES = [['slow', 0, 84], ['walk', 85, 109], ['dance', 110, 134], ['fast', 135, 400]], METRES = ['four', 'three', 'six', 'odd'];

/** a row's strokes: { tile, count } or null; short when it ends before the others and comes round by itself */
function cells(row) {
  const out = [], text = String(row).replace(/\s/g, ''), short = text.endsWith('|');
  for (const m of text.matchAll(/([xXo.|])(\d*)/g)) if (m[1] !== '|') out.push(m[1] === '.' ? null : { tile: { x: 'hit', X: 'loud', o: 'soft' }[m[1]], count: +m[2] || 1 });
  return Object.assign(out, { short });
}
/** a pattern with what can be worked out from it: its paths, the steps of a bar and where the beats begin */
function pattern(p, family, index) {
  const [num, den] = (p.metre || '4/4').split('/').map(Number), whole = GRID[p.grid || '16'], triple = den === 8 && whole === 12, bar = triple ? num : num * whole / den, beat = triple ? 3 : whole / 4;
  const drums = Object.fromEntries(Object.entries(p.drums).map(([k, r]) => [k, cells(r)])), len = Math.max(...Object.values(drums).map(c => (c.short ? 0 : c.length)));
  const kind = p.groups && new Set(p.groups).size > 1 || [5, 7, 11].includes(num) ? 'odd' : num === 3 ? 'three' : num % 3 === 0 && den === 8 ? 'six' : 'four';
  return { ...p, metre: p.metre || '4/4', family: family.id, index, drums, len, bar, bars: len / bar, whole, kind, groups: p.groups || Array(Math.ceil(bar / beat)).fill(beat), kit: p.kit || family.kit, sky: p.sky || family.sky, to: [] };
}
/** the strokes of a pattern as places in a bar that every grid shares, for telling two apart or finding two alike */
const strokes = p => { const out = new Set(); for (const [k, c] of Object.entries(p.drums)) for (let s = 0; s < p.len; ++s) if (c[s % c.length]) out.add(k + ':' + Math.round(s * 48 / p.whole)); return out; };

function make(index, files) {
  const families = index.families.map(id => { const f = files.find(x => x.id === id); return { ...f, patterns: f.patterns.map((p, i) => pattern(p, f, i)) }; });
  const all = families.flatMap(f => f.patterns), by = new Map(all.map(p => [p.id, p])), rank = new Map(all.map((p, i) => [p.id, i]));
  for (const p of all) for (const id of p.from) by.get(id)?.to.push(p.id);
  // the way from the easiest: the easiest that is ready, and ready means that what it comes from has been
  const path = [], left = new Set(all), been = new Set(), order = (a, b) => a.level - b.level || rank.get(a.id) - rank.get(b.id), sorted = [...all].sort(order);
  while (left.size) { const p = sorted.find(q => left.has(q) && q.from.every(id => been.has(id) || !by.has(id))) || sorted.find(q => left.has(q)); left.delete(p); been.add(p.id); path.push(p); }
  const marks = new Map(all.map(p => [p.id, strokes(p)]));
  const share = (a, b) => { let n = 0; for (const k of a) if (b.has(k)) ++n; return n / (a.size + b.size - n || 1); };
  /** the pattern most like this one that is not simply where it comes from or leads @param {string} id @param {(p: any) => boolean} [ok] */
  function like(id, ok = () => true) {
    const p = by.get(id), near = new Set([id, ...p.from, ...p.to]); let best = null, top = -1;
    for (const q of all) { if (near.has(q.id) || !ok(q)) continue; const v = share(marks.get(id), marks.get(q.id)) + (q.metre === p.metre ? 0.15 : 0) + (Math.abs(q.tempo - p.tempo) < 15 ? 0.05 : 0) + (q.family === p.family ? 0.05 : 0) - Math.abs(q.level - p.level) * 0.04; if (v > top) { top = v; best = q; } }
    return best;
  }
  /** the next after this one: where it leads, then the rest of its family, then the way */
  function next(id, done = () => false) {
    const p = by.get(id), f = families.find(x => x.id === p.family), open = q => q && q.id !== id && !done(q.id), near = p.to.map(x => by.get(x)).filter(open).sort((a, b) => Number(b.family === p.family) - Number(a.family === p.family) || order(a, b));
    return near.find(q => q.level <= p.level + 1) || f.patterns.slice(p.index + 1).find(open) || path.slice(path.indexOf(p)).find(open) || path.find(open) || null;
  }
  const names = new Map(families.map(f => [f.id, f.name])), plain = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const text = new Map(all.map(p => [p.id, plain([p.name, names.get(p.family), p.adds, p.why, p.metre, p.tempo].join(' '))]));
  /** what fits every word written and every filter chosen; the names first @param {{ words?: string, time?: string, metre?: string, level?: number }} q */
  function find({ words = '', time = '', metre = '', level = 0 } = {}) {
    const ask = plain(words).split(/\s+/).filter(Boolean), pace = TIMES.find(t => t[0] === time), hit = p => ask.every(w => text.get(p.id).includes(w)) && (!pace || (p.tempo >= pace[1] && p.tempo <= pace[2])) && (!metre || p.kind === metre) && (!level || p.level === level);
    const first = p => (ask.length && ask.every(w => plain(p.name).includes(w)) ? 0 : 1); return all.filter(hit).sort((a, b) => first(a) - first(b) || rank.get(a.id) - rank.get(b.id));
  }
  /** a pattern of the book with these very strokes, whatever their size; not `but` @param {string[]} set as strokes() makes them */
  function known(set, whole, len, but) { return all.find(p => p.id !== but && p.whole === whole && p.len === len && marks.get(p.id).size === set.size && [...set].every(k => marks.get(p.id).has(k))) || null; }
  return { index, families, all, by, path, get: id => by.get(id) || null, like, next, find, known, strokes };
}

// ---------------------------------------------------------------- how well each was built: 3 by ear, 2 with hints, 1 with a look
const read = () => { try { const v = JSON.parse(root.localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
const grade = id => { const n = read()[id]; return n >= 1 && n <= 3 ? n : 0; };
/** the best is kept */
const keep = (id, n) => { const all = read(); if ((all[id] || 0) >= n) return; all[id] = n; try { root.localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* (a page that may keep nothing) */ } };

let book = null;
/** read the book, once: { book, text } where text is what S88App.stoats.learn takes */
const load = () => book = book || (async () => {
  const get = async name => { const r = await root.fetch(new URL(`stoats/${name}.json`, root.document.baseURI)); if (!r.ok) throw Error(name + ' ' + r.status); return r.json(); };
  const index = await get('index'), files = await Promise.all(index.families.map(get)); return { book: make(index, files), text: JSON.stringify({ kits: index.kits, families: files }) };
})().catch(e => { book = null; throw e; });
root.S88StoatsBook = { make, load, cells, strokes, grade, grades: read, keep, TIMES, METRES };
})(window);
