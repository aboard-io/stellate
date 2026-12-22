// The genres you write in the Studio: one SPL script each (genre-spl.js), kept in this browser, new ones and factory ones
// you have changed. The genre page, the source browser and the REPL all read and write the script here, and the band
// (stellate.js) plays what it makes. Defines window.S88GenreBook. No screen.
(function (root) {
'use strict';
const G = root.S88GenreSpl, KEEP = 's88.genre-spl';
const slug = name => String(name).trim().toLowerCase().replace(/[^a-z0-9 ]/g, '_').replace(/ /g, '-'); // (as tools/genres.js names the files)
const book = { factory: new Map(), written: {}, places: new Map() };
const band = () => root.S88 && root.S88.band, wholes = new Map();
const say = () => { const B = band(); wholes.clear(); if (B && B.setWrittenGenres) B.setWrittenGenres(Object.values(book.written).map(w => w.genre)); };
const store = () => { try { root.localStorage.setItem(KEEP, JSON.stringify(book.written)); return true; } catch (e) { return false; } };

/** the factory's genres (genres.json), then what was written here before */
function load(doc) {
  book.factory = new Map((doc.genres || []).map(g => [slug(g.name), g]));
  book.places = new Map((doc.genres || []).map(g => [g.name, [g.x, g.y]]));
  try { book.written = JSON.parse(root.localStorage.getItem(KEEP) || '{}') || {}; } catch (e) { book.written = {}; }
  for (const id of Object.keys(book.written)) if (!book.written[id].genre || typeof book.written[id].src !== 'string') delete book.written[id];
  say();
}
const record = id => (book.written[id] || {}).genre || book.factory.get(id) || null;
const flat = x => String(x).toLowerCase().replace(/[^a-z0-9]+/g, '');
/** a genre's id by its id, its name or an older address of it ('drum-bass') */
const idOf = x => { const id = slug(x); if (record(id)) return id; const f = flat(x); return ids().find(k => flat(k) === f || flat(record(k).name) === f) || ''; };
const ids = () => [...new Set([...book.factory.keys(), ...Object.keys(book.written)])];
/** a genre as its whole map: everything it says and everything it takes from its parent */
function of(name) {
  const id = slug(name); if (wholes.has(id)) return wholes.get(id);
  const r = record(id); if (!r) return null;
  const m = G.read(r); wholes.set(id, m); return m;
}
const written = id => Object.hasOwn(book.written, id), own = id => written(id) && !book.factory.has(id);
/** a genre's script: the one written here, or as it came */
async function source(id) {
  if (written(id)) return book.written[id].src;
  if (!book.factory.has(id)) throw new Error('There is no genre called ' + id);
  const r = await root.fetch('spl/genres/' + id + '.spl'), text = r.ok ? await r.text() : '';
  if (!/\bgenre\s*=/.test(text)) throw new Error('The script of ' + id + ' did not load');
  return text.replace(/\r\n/g, '\n');
}
/** @param {string} src what it makes: {map, whole, genre, errors: [{line, path, say}]} */
const run = src => { const P = band() ? band().presets() : { patches: [], kits: [] }, has = l => { const s = new Set(l.map(p => String(p.name).toUpperCase())); return n => s.has(String(n).toUpperCase()); }, D = root.S88D, bridge = root.S88SplBridge;
  return G.run(src, { Spl: root.S88Spl, of, sound: has(P.patches), kit: has(P.kits), tuning: n => ((D && D.TUNINGS || []).find(t => t.name === n.toUpperCase()) || {}).t, host: bridge && bridge.getLibSource ? { lib: bridge.getLibSource } : {} }); };
/** keep a script that ran: its id (a new name is a new genre), or {error}. was: the id it was kept under */
function keep(was, src, made) {
  const id = slug(made.genre.name);
  if (id !== was && record(id)) return { error: 'There is already a genre called ' + made.genre.name };
  if (id !== was && own(was)) delete book.written[was];
  book.written[id] = { src, genre: made.genre }; say();
  return { id, kept: store() };
}
/** forget what was written: a factory genre is as it came, one of yours is gone */
function drop(id) { if (!written(id)) return false; delete book.written[id]; say(); store(); return true; }
/** what a genre takes from its parent, and from what it mixes in */
const parentOf = m => { try { return m.from || m.blend ? G.resolve({ name: m.name, from: m.from, blend: m.blend }, of) : null; } catch (e) { return null; } };
/** a script for a new genre from others: from takes the first, the rest are mixed in */
function start(name, from, blend, head) { return G.write(Object.assign({ name, from }, blend && Object.keys(blend).length ? { blend } : {}), head); }
/** a name nothing has yet */
const fresh = base => { let n = String(base).slice(0, 20), i = 2; while (record(slug(n))) n = String(base).slice(0, 20) + ' ' + i++; return n; };
/** [path, what the parent has, what it has] for each field that differs */
const differences = (parent, whole) => (parent ? G.FIELDS : []).filter(f => !['name', 'from', 'blend', 'about', 'tags', 'score'].includes(f.path)).map(f => [f.path, G.get(parent, f.path), G.get(whole, f.path)]).filter(([, a, b]) => JSON.stringify(a) !== JSON.stringify(b));
/** the names a script may use, for completion */
function words() {
  const B = band(), P = B ? B.presets() : { patches: [], kits: [] }, all = [...book.factory.values()], pick = f => [...new Set(all.map(f).filter(Boolean))].sort();
  return { genres: ids().map(k => record(k).name), sounds: P.patches.map(p => p.name), kits: P.kits.map(k => k.name), styles: pick(g => g.style), mixes: pick(g => g.tag), bands: pick(g => g.archetype && g.archetype.toLowerCase().replace(/_/g, ' ')), voices: pick(g => g.voice), inserts: (root.S88 && root.S88.INSERT_TYPES || []).map(t => t.name), tunings: (root.S88D && root.S88D.TUNINGS || []).map(t => t.name) };
}
root.S88GenreBook = { load, ids, idOf, slug, record, of, source, run, keep, drop, written, own, parentOf, start, fresh, differences, words, place: name => book.places.get(name) || null };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88GenreBook;
})(typeof window !== 'undefined' ? window : globalThis);
