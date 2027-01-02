// The genres you write in the Studio: one SPL script each (genre-spl.js), kept in this browser, new ones and factory ones
// you have changed. The console reads and writes the script here, and the band
// (stellate.js) plays what it makes. Defines window.S88GenreBook. No screen.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const G = root.S88GenreSpl, KEEP = 's88.genre-spl';
const slug = name => String(name).trim().toLowerCase().replace(/[^a-z0-9 ]/g, '_').replace(/ /g, '-'); // (as tools/genres.js names the files)
const book = { factory: new Map(), written: {}, places: new Map(), at: '' };
const band = () => root.S88 && root.S88.band, wholes = new Map();
const say = () => { const B = band(); wholes.clear(); if (B && B.setWrittenGenres) B.setWrittenGenres(Object.values(book.written).map(w => w.genre)); };
const store = () => !!root.S88Host.keep(KEEP, JSON.stringify(book.written));

/** the factory's genres (genres.json, or the band's genreBook()), then what was written here before */
function load(doc) {
  book.factory = new Map((doc.genres || []).map(g => [slug(g.name), g]));
  book.places = new Map((doc.genres || []).map(g => [g.name, [g.x, g.y]]));
  try { book.written = JSON.parse(root.S88Host.kept(KEEP) || '{}') || {}; } catch (e) { book.written = {}; }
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
  const m = G.read(root.S88Drawers ? root.S88Drawers.whole(r) : r); wholes.set(id, m); return m;
}
const written = id => Object.hasOwn(book.written, id), own = id => written(id) && !book.factory.has(id);
/** a genre's script: the one written here, or as it came */
async function source(id) {
  if (written(id)) return book.written[id].src;
  if (!book.factory.has(id)) throw new Error('There is no genre called ' + id);
  const r = await root.fetch('spl/genres/' + book.factory.get(id).folder + '/' + id + '.spl'), text = r.ok ? await r.text() : '';
  if (!/\bgenre\s*=/.test(text)) throw new Error('The script of ' + id + ' did not load');
  return text.replace(/\r\n/g, '\n');
}
/** @param {string} src what it makes: {map, whole, genre, errors: [{line, path, say}]} */
const run = src => { const P = band() ? band().presets() : { patches: [], kits: [] }, has = l => { const s = new Set(l.map(p => String(p.name).toUpperCase())); return n => s.has(String(n).toUpperCase()); }, D = root.S88D, bridge = root.S88SplBridge;
  return G.run(src, { Spl: root.S88Spl, of, sound: has(P.patches), kit: has(P.kits), tuning: n => D && D.tuningNamed ? D.tuningNamed(n) || undefined : undefined, host: bridge && bridge.getLibSource ? { lib: bridge.getLibSource } : {} }); };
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
const differences = (parent, whole) => (parent ? G.FIELDS : []).filter(f => !G.OWN.includes(f.path.split('.')[0])).map(f => [f.path, G.get(parent, f.path), G.get(whole, f.path)]).filter(([, a, b]) => JSON.stringify(a) !== JSON.stringify(b));
/** the names a script may use, for completion */
function words() {
  const B = band(), P = B ? B.presets() : { patches: [], kits: [] }, all = [...book.factory.values()], pick = f => [...new Set(all.map(f).filter(Boolean))].sort();
  const consoles = (root.S88App && root.S88App.consoles ? root.S88App.consoles() : []).map(c => c.name);
  return { genres: ids().map(k => record(k).name), sounds: P.patches.map(p => p.name), kits: P.kits.map(k => k.name), styles: pick(g => g.style), mixes: pick(g => g.tag), voices: pick(g => g.voice), inserts: (root.S88 && root.S88.INSERT_TYPES || []).map(t => t.name), tunings: (root.S88D && root.S88D.TUNINGS || []).map(t => t.name), consoles };
}

/** a script typed somewhere: kept if it runs. {id, name, differs} or {error, line} */
async function save(id, src) {
  const r = await run(src); if (!r.genre) return { error: r.errors[0].say, line: r.errors[0].line };
  const k = keep(id, src, r); if (k.error) return { error: k.error, line: (G.places(src).get('name') || { line: 1 }).line };
  book.at = k.id;
  return { id: k.id, name: r.genre.name, kept: k.kept, from: r.map.from, differs: differences(parentOf(r.map) || G.PLAIN, r.whole).map(d => d[0]) };
}
const spoken = p => p.replace(/[._]/g, ' '), listed = l => l.length ? l.slice(0, 12).map(spoken).join(', ') + (l.length > 12 ? ' and ' + (l.length - 12) + ' more' : '') : 'nothing';
/** what save says, for a line under an editor */
const told = r => (r.kept ? 'Kept' : 'It runs, but this browser has no room to keep it. COPY it') + (r.from ? '. Unlike ' + r.from + ': ' + listed(r.differs) : '');
/** the source browser's completions at a place in a genre's script (null: nothing here) */
function offer(text, caret) {
  const got = G.complete(text, caret, words()); if (!got.list.length) return null;
  return { word: text.slice(got.from, caret), replace: caret - got.from, items: got.list.slice(0, 14).map(w => ({ label: w.text, kind: w.about ? 'FIELD' : 'WORD', sig: w.about || '', insert: w.text, replace: caret - got.from, doc: w.about || '' })) };
}

// ---- the REPL's word: genre house, genre tempo [120, 126], genre hear, genre intel, genre list
const VERBS = { hear: 'Open a song of it and play', intel: 'Read its room, stage, era, microphones and tuning, and what else it keeps', list: 'Search and list genres: genre list [query]', edit: 'Open its page', differs: 'What it does not take from its parent', new: 'A genre of your own from this one: genre new NAME', back: 'As it came, or gone if it is yours' };
/** @type {GenreRole[]} */
const ROLES = ['drums', 'bass', 'chords', 'lead', 'percussion', 'drone', 'texture', 'counter', 'voice'];
/** what a new song of a genre gets from it @param {GenreSaidPlace} m */
const intelLines = m => {
  /** @type {string[]} */
  const parts = [];
  if (m.console) parts.push('console ' + m.console);
  if (m.era) parts.push('era ' + m.era);
  if (m.space?.ir) parts.push('VERBLAB IR ' + m.space.ir);
  if (m.space?.stage) parts.push('stage ' + m.space.stage + (m.space.size != null ? ' (size ' + m.space.size + ')' : ''));
  if (m.performer?.profile && m.performer.profile !== 'shelf') parts.push('tuned the way of ' + m.performer.profile);
  for (const k of ROLES) { const x = m[k]; if (x?.mic) parts.push(k + ' mic ' + x.mic); if (x?.space_lfo?.shape) parts.push(k + ' 3D LFO ' + x.space_lfo.shape); }
  if (m.transform?.steps?.length) parts.push('transform ' + m.transform.steps.map(s => s.tile).join('->'));
  return parts;
};
/** what it keeps, and nothing uses yet @param {GenreSaidPlace} m */
const keptLines = m => {
  /** @type {string[]} */
  const parts = [];
  const play = [m.performer?.ornament, m.performer?.timing, m.performer?.articulation].filter(Boolean).join('/');
  if (m.room) parts.push('room template ' + m.room);
  if (play) parts.push('performer ' + play);
  if (m.notation) parts.push('notation ' + Object.values(m.notation).join('/'));
  if (m.canvas) parts.push('canvas ' + Object.values(m.canvas).join('/'));
  if (m.performance) parts.push('performance ' + (m.performance.mode || 'normal') + (m.performance.fours ? ', trading fours' : ''));
  if (m.lead?.vocal?.style) parts.push('voice ' + m.lead.vocal.style);
  return parts;
};
async function repl(text, push, links, host) {
  await host.ready(); const said = text.trim(), first = (said.match(/^[\w.]+/) || [''])[0].toLowerCase(), rest = said.slice(first.length).replace(/^\s*[:=]?\s*/, ''), id = book.at && record(book.at) ? book.at : 'house', name = record(id).name;
  const show = k => { book.at = k; const m = of(record(k).name), extra = intelLines(m); push('out', m.name + (m.from ? ' from ' + m.from : '') + ' · ' + [].concat(m.tempo).join(' to ') + ' BPM · ' + G.say(m.scale).slice(1, -1) + ' · ' + [m.drums.kit, m.bass.sound, m.chords.sound, m.lead.sound].map(x => typeof x === 'string' ? x : Object.keys(x).join(' or ')).join(', ')); if (extra.length) push('out', '  ' + extra.join(' · ')); links([['HEAR', 'genre hear'], ['INTEL', 'genre intel'], ['DIFFERS', 'genre differs'], ['EDIT', 'genre edit']], push); };
  if (!said) return show(id);
  if (first === 'list') {
    const q = rest.toLowerCase();
    const matches = ids().map(k => ({ k, r: record(k) })).filter(({ r }) => !q || (r.name + ' ' + (r.tradition || '') + ' ' + (r.space?.ir || '') + ' ' + (r.era || '') + ' ' + (r.room || '') + ' ' + (r.place || '') + ' ' + (r.tags || []).join(' ')).toLowerCase().includes(q))
      .sort((a, b) => {
        const ae = a.r.name.toLowerCase() === q ? 0 : 1, be = b.r.name.toLowerCase() === q ? 0 : 1;
        if (ae !== be) return ae - be;
        const ai = a.r.space ? 0 : 1, bi = b.r.space ? 0 : 1;
        return ai - bi;
      });
    if (!matches.length) { push('err', 'No genres match "' + rest + '". Try: genre list jazz, genre list maqam, genre list house, genre list cathedral.'); return; }
    push('out', matches.length + ' genre' + (matches.length === 1 ? '' : 's') + (q ? ' matching "' + rest + '"' : '') + (matches.length > 15 ? ' (showing first 15)' : '') + ':');
    const slice = matches.slice(0, 15);
    slice.forEach(({ r }) => {
      const m = of(r.name), ex = intelLines(m);
      push('out', '  ' + r.name + ' · ' + [].concat(m.tempo).join('-') + ' BPM' + (m.scale ? ' · ' + G.say(m.scale).slice(1, -1) : '') + (ex.length ? ' · ' + ex.slice(0, 3).join(', ') : ''));
    });
    links(slice.slice(0, 5).map(({ r }) => [r.name, 'genre ' + r.name]), push);
    return;
  }
  if (first === 'intel') {
    const m = of(name), ex = intelLines(m), kept = keptLines(m);
    push('out', name + ' intelligence profile:');
    if (ex.length) ex.forEach(line => push('out', '  ' + line));
    else push('out', '  It sets no room, era or microphone. Set one with genre space.ir "jazz-club" or genre era "LP, 1975".');
    if (kept.length) push('out', '  Kept with the genre, and used by nothing yet: ' + kept.join(' · '));
    push('out', '  Help: #/docs/genres · #/docs/labs · #/docs/mixing');
    links([['HEAR', 'genre hear'], ['DIFFERS', 'genre differs']], push);
    return;
  }
  if (first === 'hear') { host.openComposed(await host.composeGenre(name, 1 + Math.floor(Math.random() * 99999)), name, true); push('out', 'A song of ' + name + '. UNDO brings yours back'); return; }
  if (first === 'edit') { host.openGenre(id); return; }
  if (first === 'differs') { const r = await run(await source(id)), P = r.map && parentOf(r.map); if (!P) { push('out', name + ' has no parent'); return; } for (const [p, a, b] of differences(P, r.whole)) push('out', spoken(p) + ': ' + (b === undefined ? 'none' : G.say(b)) + (a === undefined ? '' : '   (' + r.map.from + ': ' + G.say(a) + ')')); return; }
  if (first === 'new') { const n = (rest || fresh('MY ' + name)).replace(/"/g, '').toUpperCase(); const k = await root.S88C.run('genre.keep', { text: start(n, name) }); if (!k.ok) push('err', k.why); else show(k.gave.id); return; }
  if (first === 'back') { const k = await root.S88C.run('genre.back', { name: id }); if (!k.ok) { push('out', k.why); return; } if (!record(id)) { book.at = ''; push('out', name + ' is gone'); } else show(id); return; }
  const field = G.FIELD(first), group = G.GROUPS.includes(first);
  if (!field && !group) { const k = idOf(said.replace(/"/g, '')); if (k) return show(k); push('err', 'No genre or field called ' + said + G.near(first, [...Object.keys(VERBS), ...G.FIELDS.map(f => f.path)])); return; }
  if (!rest) { const v = G.get(of(name), first); push('out', spoken(first) + ': ' + (v === undefined ? 'none' : G.say(v)) + (field ? '   ' + field.about : '')); return; }
  const session = { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 }, v = await root.S88Spl.run('let v = ' + rest, { song: () => ({}), has: () => false, check: () => [], exec: () => false, whyNot: () => '', lib: () => null }, session);
  if (!v.ok) { push('err', v.error); return; }
  const k = await root.S88C.run('genre.keep', { was: id, text: G.put(await source(id), first, session.vars.get('v')) }); if (!k.ok) push('err', k.why); else { push('out', k.gave.name + ' ' + spoken(first) + ': ' + G.say(session.vars.get('v'))); links([['HEAR', 'genre hear'], ['EDIT', 'genre edit']], push); }
}
/** what may follow `genre ` in the REPL: [{label, insert, desc}] */
function offerLine(typed) {
  const t = typed.replace(/^\s+/, ''), m = /^([\w.]+)[ :=]+(.*)$/.exec(t), field = m && G.FIELD(m[1].toLowerCase());
  if (field) { const at = m[1] + ' ', path = field.path.split('.'), left = path.length > 1 ? 'let genre = {' + path[0] + ': {' + path[1] + ': ' : 'let genre = {' + path[0] + ': ', got = G.complete(left + m[2], left.length + m[2].length, words()), keep = m[2].slice(0, Math.max(0, got.from - left.length)); return got.list.slice(0, 12).map(w => ({ label: w.text, insert: 'genre ' + at + keep + w.text, desc: field.about })); }
  const q = t.toLowerCase(), hit = x => x.toLowerCase().startsWith(q), out = Object.entries(VERBS).filter(v => hit(v[0])).map(([v, d]) => ({ label: v, insert: 'genre ' + v + (v === 'new' ? ' ' : ''), desc: d }));
  if (q) out.push(...ids().map(i => record(i).name).filter(hit).map(n => ({ label: n, insert: 'genre ' + n, desc: msg('genre-a-genre') }))); out.push(...G.FIELDS.filter(f => hit(f.path)).map(f => ({ label: f.path, insert: 'genre ' + f.path + ' ', desc: f.about })));
  return out.slice(0, 12);
}
root.S88GenreBook = { save, told, offer, repl, offerLine, get at() { return book.at; }, set at(v) { book.at = v; }, load, ids, idOf, slug, record, of, source, run, keep, drop, written, own, parentOf, start, fresh, differences, words, place: name => book.places.get(name) || null };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88GenreBook;
})(typeof window !== 'undefined' ? window : globalThis);
