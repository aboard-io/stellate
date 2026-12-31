// The Synthbook, as the labs' store has it (lab-store.js): the page it is open at, and the controls of each page by the names its
// drawing gives them (ui/synthbook-pages.js): cutoff (0 to 1), a switch (0 or 1), field.x and field.y a pad's place, pins.3.4 the pin
// in row 3, column 4, harm.5 the fifth bar, bd.1 the first step of a row. riff: the page plays its own tune while it is on.
//
// A page's sound is a rack (rackPath) or, for the drum machine, a drum track's kit (kit), and every control of the drawing sets
// something in it. What, is written beside the page: page.wire says for each control where it goes, 'place lo hi curve', more
// than one with a ; between. The places:
//   vcf.cut/b        a module's setting in the rack: its node, and which of the node's numbers
//   fx0/p1, fx0/mix  the first of the page's own effects (page.fx) on the track: a knob, its mix, its mode, on
//   kit/KICK.DECAY   a knob of the drum machine (drum-machines.js)
//   patch/glide, track/level, song/bpm
// The curves: none is even, log by ratio, sq by the square, int whole numbers. page.fixed: places set the same always; page.more(v): places
// worked out from several controls at once (a drawn wave, a vector's four corners). page.notes(v): a stepped page's pattern.
// The track the page is on follows each control as it moves (follow). The mono synth and the West Distributor are labs of their own.
// The player is rack-player.js, the commands ui/os/app/lab-synthbook.js, the page ui/synthbook.js.
(function (/** @type {any} */ root) {
'use strict';
const Store = root.S88LabStore, Pages = root.S88SynthbookPages; if (!Store || !Pages) return;
/** @type {any[]} */ const PAGES = Pages.PAGES; const num = (/** @type {any} */ v, /** @type {number} */ d) => (typeof v === 'number' && isFinite(v) ? Math.max(0, Math.min(1, v)) : typeof v === 'boolean' ? +v : d);
const pageOf = (/** @type {any} */ id) => PAGES.find(p => p.id === id), list = (/** @type {any} */ x) => x || [];
/** a page's controls: name -> { name for the eye, def, flag } (kept: the drawings do not change) @type {Map<string, Map<string, any>>} */
const seen = new Map();
const controls = (/** @type {string} */ id) => {
  const have = seen.get(id); if (have) return have; const out = new Map(), s = (pageOf(id) || {}).spec || {}, put = (/** @type {string} */ k, /** @type {string} */ name, /** @type {any} */ def, flag = false) => out.set(k, { name: String(name || k).toUpperCase(), def: num(def, 0.5), flag });
  for (const k of [...list(s.knobs), ...list(s.sliders)]) put(k.id, k.name || k.label, k.val);
  for (const k of list(s.rockers)) put(k.id, k.name || k.label, !!k.on, true);
  for (const k of list(s.xys)) { put(k.id + '.x', k.id + ' ACROSS', k.x0); put(k.id + '.y', k.id + ' UP', k.y0); }
  if (s.ribbon) put(s.ribbon.id, 'RIBBON', 0);
  for (const k of list(s.matrices)) for (let r = 0; r < k.rows; ++r) for (let c = 0; c < k.cols; ++c) put([k.id, r + 1, c + 1].join('.'), (k.rowLabels || [])[r] + ' TO ' + (k.colLabels || [])[c], list(k.def).some((/** @type {number[]} */ q) => q[0] === r + 1 && q[1] === c + 1), true);
  for (const k of list(s.bars)) for (let i = 0; i < (k.count || 16); ++i) put(k.id + '.' + (i + 1), (k.name || k.label || k.id) + ' ' + (i + 1), k.def[i]);
  for (const k of list(s.steps)) for (let i = 0; i < (k.count || 16); ++i) put(k.id + '.' + (i + 1), (k.label || k.id) + ' ' + (i + 1), !!list(k.def)[i], true);
  seen.set(id, out); return out;
};
const pct = (/** @type {number} */ v) => Math.round(v * 100) + '%', readPct = (/** @type {string} */ t) => { const n = parseFloat(t); return isNaN(n) ? null : /%/.test(t) || n > 1 ? n / 100 : n; };
const setting = (/** @type {any} */ s, /** @type {string} */ k) => {
  if (k === 'riff') return { path: ['riff'], name: 'RIFF', lo: 0, hi: 1, step: 1, int: true, def: 1, show: (/** @type {number} */ v) => (v ? 'ON' : 'OFF') };
  const c = controls(s.page).get(k), path = ['sheets', s.page, k]; return !c ? null : c.flag ? { path, name: c.name, lo: 0, hi: 1, step: 1, int: true, def: c.def, show: (/** @type {number} */ v) => (v ? 'ON' : 'OFF') } : { path, name: c.name, lo: 0, hi: 1, step: 0.01, def: c.def, show: pct, read: readPct };
};
/** a state whole: the open page's controls all there, another page's when it has been touched */
const read = (/** @type {any} */ o) => {
  o = o || {}; const page = pageOf(o.page) ? o.page : PAGES[0].id, was = o.sheets && typeof o.sheets === 'object' ? o.sheets : {}; /** @type {any} */ const sheets = {};
  for (const p of PAGES) { if (p.id !== page && !was[p.id]) continue; const q = was[p.id] || {}; sheets[p.id] = {}; for (const [k, c] of controls(p.id)) { const v = num(q[k], c.def); sheets[p.id][k] = c.flag ? Math.round(v) : v; } }
  return { page, riff: o.riff === undefined ? 1 : o.riff ? 1 : 0, sheets };
};
const squeezed = (/** @type {any} */ v) => String(v).toLowerCase().replace(/[^a-z0-9]/g, '');
const find = (/** @type {any} */ v) => PAGES.find(p => p.id === v || p.title === String(v).toUpperCase() || String(p.num) === String(v)) || (typeof v === 'string' ? PAGES.find(p => squeezed(v).includes(squeezed(p.id))) : undefined); // (or a title it had once: its id is in it)
/** @type {Record<string, (s: any, a: any) => any>} */
const acts = {
  open: (s, a) => { const p = find(a.value); if (!p) return 'The Synthbook has no page ' + a.value; s.page = p.id; Object.assign(s, read(s)); },
  /** the open page as it was drawn */
  reset: s => { delete s.sheets[s.page]; Object.assign(s, read(s)); },
};
// ---------------------------------------------------------------- what its controls set
/** where a control at V (0 to 1) puts a place that goes from LO to HI */
const bend = (/** @type {number} */ v, /** @type {any} */ w) => { const x = w.curve === 'log' ? w.lo * Math.pow(w.hi / w.lo, v) : w.lo + (w.hi - w.lo) * (w.curve === 'sq' ? v * v : v); return w.curve === 'int' ? Math.round(x) : +x.toPrecision(5); };
/** @type {Map<string, any[]>} */ const wires = new Map();
/** page P's wires: [{ control, place, lo, hi, curve }] */
const wiresOf = (/** @type {any} */ p) => { let l = wires.get(p.id); if (!l) wires.set(p.id, l = Object.entries(p.wire || {}).flatMap(([control, text]) => String(text).split(';').map(q => { const m = /^(.+?) (-?[\d.]+) (-?[\d.]+)(?: (\w+))?$/.exec(q.trim()); if (!m) throw new Error(p.id + ': ' + control + ' is wired to ' + q); return { control, place: m[1], lo: +m[2], hi: +m[3], curve: m[4] || '' }; }))); return l; };
/** all that a page's controls, at V, set: place -> value */
const places = (/** @type {any} */ p, /** @type {any} */ v) => { const out = new Map(Object.entries(p.fixed || {})); for (const w of wiresOf(p)) out.set(w.place, bend(v[w.control], w)); if (p.more) for (const [k, x] of Object.entries(p.more(v))) out.set(k, +(/** @type {number} */ (x)).toPrecision(5)); return out; };
const OUTSIDE = /^(fx\d|kit|strip|patch|track|song)\//;
/** the instrument in rack G that has the page's effects as its own (rack-whole.js), and the one place K, "fx0/mix", is of */
const fxOwner = (/** @type {any} */ g, /** @type {string} */ name = '') => (g ? root.S88Wholes.list(g).find((/** @type {any} */ x) => x.node.fx && (!name || x.name === name)) : null);
const fxAt = (/** @type {any} */ x, /** @type {string} */ k) => { const type = list((pageOf(x.whole.page) || {}).fx)[+k[2]]; const i = x.node.fx.findIndex((/** @type {any} */ q) => q.type === type); if (i < 0) return null; x.node.fx[i] = { ...x.node.fx[i] }; return x.node.fx[i]; };
/** places set in a rack's graph; how many. (What a macro of the rack moves is the drawing's now: the macro lets it go) */
const dial = (/** @type {any} */ g, /** @type {Map<string, any>} */ at, /** @type {string} */ name0 = '') => {
  let n = 0;
  for (const [k, value] of at) {
    if (/^fx\d\//.test(k)) { const x = fxOwner(g, name0), q = x && fxAt(x, k); if (q) { const key = k.slice(4), i = /^p(\d+)$/.exec(key); if (i) { q.p = q.p.slice(); q.p[+i[1]] = value; } else q[key] = value; ++n; } }
    if (OUTSIDE.test(k)) continue;
    const i = k.lastIndexOf('/'), own = k.slice(0, i), name = k.slice(i + 1), id = root.S88Wholes.find(g, own, name0) || own, node = root.S88Wholes.nodeOf(g, id); // (its rack is one instrument, and this a part inside: rack-whole.js)
     if (!node || !root.S88Micro.NODES[node.type].params.some((/** @type {any[]} */ q) => q[0] === name)) throw new Error('The rack has no ' + k);
    if (g.moves) g.moves = g.moves.filter((/** @type {any} */ m) => m.node !== id || m.param !== name); root.S88Racks.param(g, root.S88Micro.NODES, { id, name, value }); ++n;
  }
  return n;
};
/** the places outside the rack, as ops on track T of SONG, which has the page's sound */
const outside = (/** @type {any} */ p, /** @type {Map<string, any>} */ at, /** @type {any} */ song, /** @type {number} */ t) => {
  const O = root.S88Ops, tr = song.tracks[t], out = /** @type {any[]} */ ([]);
  const rk = p.kit ? null : root.S88Racks.rackAt(song, t), g = rk && song.micro[rk.design].graph, own = !!fxOwner(g), alone = !g || root.S88Wholes.list(g).length < 2;
  for (const [k, v] of at) {
    if (!OUTSIDE.test(k) || own && /^fx/.test(k) || !alone && /^(patch|track)/.test(k)) continue; const i = k.indexOf('/'), where = k.slice(0, i), key = k.slice(i + 1);
    if (where === 'song') out.push(O.set([key], Math.round(v)));
    else if (where === 'kit') out.push(...root.S88DrumMachines.ops(song, t, key, v).ops);
    else if (where === 'strip') { // (a pad's own high shelf, 64 flat: over its LEVEL's op, when that is moved too, since both are its strip)
      const pad = root.S88DrumMachines.of(tr).voices.findIndex((/** @type {any[]} */ x) => x[0] === key.split('.')[0]), path = ['tracks', t, 'kit', pad, 'strip'], was = out.find(o => o.path.join() === path.join());
      const strip = (was && was.value) || tr.kit[pad].strip || { level: 100, pan: 0, sends: [0, 0, 0], sendPre: [0, 0, 0], inserts: [], eq: null }, op = O.set(path, { ...strip, eq: { on: 1, low: 64, lowF: 64, mid: 64, midF: 55, midQ: 51, highF: 90, ...strip.eq, high: v } });
      if (was) out[out.indexOf(was)] = op; else out.push(op);
    }
    else if (where === 'track' || where === 'patch') out.push(O.set(['tracks', t, ...(where === 'patch' ? ['patch'] : []), key], v));
    else { const type = p.fx[+where.slice(2)], slot = list(tr.inserts).findIndex((/** @type {any} */ x) => x && x.type === type); if (slot >= 0) out.push(O.set(['tracks', t, 'inserts', slot, ...(/^p\d+$/.test(key) ? ['p', +key.slice(1)] : [key])], v)); }
  }
  return out;
};
// ---------------------------------------------------------------- the drawing as the face of an instrument in a rack
/** where on its way a control stands that has put its place at X: bend, back */
const unbend = (/** @type {number} */ x, /** @type {any} */ w) => { const v = w.curve === 'log' ? Math.log(Math.max(x, 1e-9) / w.lo) / Math.log(w.hi / w.lo) : w.hi === w.lo ? 0 : (x - w.lo) / (w.hi - w.lo); return Math.max(0, Math.min(1, w.curve === 'sq' ? Math.sqrt(Math.max(0, v)) : v)); };
/** the controls of the face of X ({ whole, node }, S88Wholes.at) as they stand: as it was last left, or read off its parts */
const faceOf = (/** @type {any} */ x) => {
  const p = pageOf(x.whole.page), out = read({ page: p.id }).sheets[p.id], had = { ...(x.node.sheet || {}) }, seen = new Set();
  for (const w of wiresOf(p)) if (!OUTSIDE.test(w.place) && !seen.has(w.control)) {
    const i = w.place.lastIndexOf('/'), n = x.node.inner.nodes.find((/** @type {any} */ q) => q.id === w.place.slice(0, i)), name = w.place.slice(i + 1), T = n && root.S88Micro.NODES[n.type].params.find((/** @type {any[]} */ q) => q[0] === name); if (!T) continue;
    seen.add(w.control); const v = unbend(n.p && n.p[name] != null ? +n.p[name] : +T[1], w), flag = (controls(p.id).get(w.control) || {}).flag; const stands = (/** @type {number} */ q) => Math.max(+T[2], Math.min(+T[3], bend(q, w))); /* (a part has its own ends, and a control may go past them) */ if (!(had[w.control] != null && Math.abs(stands(had[w.control]) - stands(v)) < 1e-4 * Math.abs(w.hi - w.lo))) had[w.control] = flag ? Math.round(v) : +v.toFixed(4);
  }
  return Object.assign(out, had);
};
/** what a panel with little room writes as letters */
const LONG = /** @type {Record<string, string>} */ ({ A: 'ATTACK', D: 'DECAY', S: 'SUSTAIN', R: 'RELEASE', RES: 'RESONANCE', NOIZ: 'NOISE', ENV: 'ENVELOPE', PWM: 'PULSE WIDTH' });
const written = new WeakMap();
/** what page P's panel calls the settings it moves: { 'node/param': name } @param {any} p @returns {Map<string, string>} */
const namesOf = p => { let m = written.get(p); if (!m) { m = new Map(); const all = controls(p.id); for (const w of wiresOf(p)) if (!m.has(w.place) && all.get(w.control)) { const n = String(all.get(w.control).name).replace(/\s+/g, ' ').toUpperCase(); m.set(w.place, w.control === 'cutoff' ? 'CUTOFF' : LONG[n] || n); } written.set(p, m); } return m; };
/** the setting of the rack that control K of the face of X moves first, out of LIST (S88Hosts.params): the one an LFO or a lane can move for it
 * @param {any} x @param {string} k @param {any[]} list */
const knobOf = (x, k, list) => {
  for (const w of wiresOf(pageOf(x.whole.page))) if (w.control === k && !OUTSIDE.test(w.place)) {
    const i = w.place.lastIndexOf('/'), node = w.place.slice(0, i), name = w.place.slice(i + 1), p = list.find(q => q.module === x.name && q.param === name && (q.node === node || q.node.endsWith('>' + node)) && !q.why); if (p) return p;
  }
  return null;
};
/** the ops of a turn from sheet A to B of page P on track T: its rack's parts (in instrument NAME), its effects, and its pattern while that is still its own */
const turnOps = (/** @type {any} */ p, /** @type {any} */ a, /** @type {any} */ b, /** @type {any} */ song, /** @type {number} */ t, name = '', quick = true) => {
  const O = root.S88Ops, old = places(p, a), at = new Map([...places(p, b)].filter(([k, v]) => old.get(k) !== v)), rk = p.kit ? null : root.S88Racks.rackAt(song, t), ops = outside(p, at, song, t);
  if (rk) {
    const g = Store.clone(song.micro[rk.design].graph), x = root.S88Wholes.list(g).find((/** @type {any} */ q) => q.whole.page === p.id && (!name || q.name === name)); if (x) x.node.sheet = { ...b };
    if (dial(g, at, name) || x) { const r = root.S88Racks.editOps(song, rk, g, { gain: true, quick }); if (r.error) return { error: r.error, ops: [] }; ops.push(...r.ops); }
  }
  if (p.notes) { const from = plain(p.notes(a)), to = p.notes(b), tr = song.tracks[t]; if (from !== plain(to)) tr.patterns.forEach((/** @type {any} */ q, /** @type {number} */ i) => { if (plain(q.notes) === from) ops.push(O.set(['tracks', t, 'patterns', i, 'notes'], to.map(full))); }); }
  return { error: '', ops };
};
/** the controls SET of a face in a rack turned (rack.face): the ops */
const turned = (/** @type {any} */ song, /** @type {number} */ t, /** @type {any} */ _at, /** @type {any} */ x, /** @type {any} */ set, /** @type {boolean} */ quick) => {
  const p = pageOf(x.whole.page), a = faceOf(x), b = { ...a }, all = controls(p.id);
  for (const [k, v] of Object.entries(set || {})) { if (k === 'as' && v === 'drawn') { Object.assign(b, read({ page: p.id }).sheets[p.id]); continue; } const c = all.get(k); if (!c) return { error: p.title + ' has no ' + k, ops: [] }; const n = num(v, c.def); b[k] = c.flag ? Math.round(n) : n; }
  return turnOps(p, a, b, song, t, x.name, quick);
};
/** what its page has beside the drawing, for its menu in a rack (os/core/rack-whole.js, menu): the controls as drawn, and its tune @param {any} x */
const menu = x => { const p = pageOf(x.whole.page); return [{ key: 'as', say: 'rack-whole-as-drawn', set: 'drawn' }, ...(p.notes || list(p.riff).length ? [{ key: '', say: p.notes ? 'rack-whole-steps' : 'rack-whole-riff', run: 'rack.tune' }] : [])]; };
/** the tune of the face of X, as notes: its steps or its riff, or null @param {any} x */
const tuneAt = x => { const p = pageOf(x.whole.page); return p && (p.notes || list(p.riff).length) ? tuneOf(p, faceOf(x)) : null; };
// ---------------------------------------------------------------- its sound
const st = () => Store.state('synthbook'), page = () => pageOf(st().page), nameOf = (/** @type {any} */ p) => p.title.slice(0, 24), sheet = (/** @type {any} */ s, /** @type {any} */ p) => s.sheets[p.id] || read({ page: p.id }).sheets[p.id];
const rack = () => { const p = page(); return { path: p.rackPath, name: nameOf(p) }; };
/** the page whose sound track T of SONG plays, or null: a kit is known by the name its patch has, a rack by its design's */
const pageAt = (/** @type {any} */ song, /** @type {number} */ t) => {
  const tr = song && song.tracks[t], R = root.S88Racks; if (!tr || !R) return null; if (tr.mode === 3) return PAGES.find(p => p.kit && tr.patch && tr.patch.name === nameOf(p) && root.S88DrumMachines.of(tr)) || null;
  const at = R.rackAt(song, t), name = at ? song.micro[at.design].name : ''; return (name && PAGES.find(p => !p.kit && (name === nameOf(p) || (name.startsWith(nameOf(p).slice(0, 20)) && / \d+$/.test(name) && nameOf(p).startsWith(name.replace(/ \d+$/, '')))))) || null;
};
/** the track a page's sound is on: the open page's (any: whichever page's), or -1 */
const track = (any = false, song = root.S88 && root.S88.song) => (song ? song.tracks.findIndex((/** @type {any} */ _, /** @type {number} */ t) => { const p = pageAt(song, t); return !!p && (any || p.id === st().page); }) : -1);
/** page P's tune at V as notes: { notes, len }: its steps, or its riff, each of its notes or chords BEAT steps long */
const tuneOf = (/** @type {any} */ p, /** @type {any} */ v) => {
  if (p.notes) return { notes: p.notes(v), len: p.len || 16 }; const beat = p.beat || 4, notes = list(p.riff).flatMap((/** @type {any} */ c, /** @type {number} */ i) => [].concat(c).map(n => ({ s: i * beat, n, l: beat * (p.held || 0.9), v: 100 })));
  return { notes, len: Math.max(16, list(p.riff).length * beat) };
};
const tune = () => { const p = page(); return tuneOf(p, sheet(st(), p)); };
const bpmOf = (/** @type {any} */ p, /** @type {any} */ v) => Math.round(places(p, v).get('song/bpm') || p.bpm || 120), bpm = () => { const p = page(); return bpmOf(p, sheet(st(), p)); };
/** what the page goes round while it is on: { notes, len, bpm }, or null; drone: the note it holds with its riff off */
const round = () => { const p = page(); return st().riff && (p.notes || list(p.riff).length) ? { ...tune(), bpm: bpm() } : null; };
const drone = () => page().drone || null;
/** ops that put the page's sound, BUILT (rack-player.js), on track T of SONG set as the drawing is. P and V: another page, with
 * its controls so (a record of the Synth Book is played beside the song, whatever page is open: ui/synthbook/play.js)
 * @param {any} song @param {number} t @param {any} built @param {any} [p] @param {any} [v] */
const mount = (song, t, built, p = page(), v = sheet(st(), p)) => {
  const O = root.S88Ops, M = root.S88, at = places(p, v), was = pageAt(song, t), tr = song.tracks[t], kept = list(tr.inserts).filter((/** @type {any} */ x) => x && x.type !== 'OFF' && !(was && list(was.fx).includes(x.type)));
  /** @type {any[]} */ let ops;
  if (p.kit) {
    const kit = root.S88L.loadPresets('kits').find((/** @type {{name: string}} */ k) => k.name === p.kit);
    if (!kit) throw new Error('The drum machine could not be read');
    ops = [O.set(['tracks', t, 'mode'], 3),
      O.replaceSound(['tracks', t, 'kit'], Store.clone(kit.kit).map(M.patch)),
      O.replaceSound(['tracks', t, 'patch'], M.patch({ name: nameOf(p) }))];
    if (tr.host) ops.push(O.set(['tracks', t, 'host'], null));
  }
  else { ops = root.S88Racks.mountOps(song, t, built, { notes: false }); if (!ops.length) return []; ops.push(O.set(['tracks', t, 'mode'], p.mono ? 1 : 0)); } // (one voice where the instrument has one, whatever the track was)
  const nextIns = (built.graph && fxOwner(built.graph) ? [] : list(p.fx)).map((/** @type {string} */ type) => M.insert({ type })).concat(kept);
  if (nextIns.length <= 15) {
    const grid = M.gridOf(tr, nextIns);
    ops.push(O.set(['tracks', t, 'inserts'], grid.inserts), O.set(['tracks', t, 'joins'], grid.joins));
  } else ops.push(O.set(['tracks', t, 'inserts'], nextIns));
  const next = O.applyAll(song, ops), more = outside(p, new Map([...at].filter(([k]) => k !== 'song/bpm')), next, t), empty = !song.tracks.some((/** @type {any} */ q) => list(q.patterns).some((/** @type {any} */ x) => list(x.notes).length));
  return ops.concat(more, empty ? [O.set(['bpm'], bpmOf(p, v))] : []); // (a song with nothing in it takes the page's own tempo)
};
/** a note as a pattern keeps it */
const full = (/** @type {any} */ n) => ({ p: 100, c: 0, r: 1, o: 0, g: 0, a: 0, ...n });
const plain = (/** @type {any[]} */ l) => JSON.stringify(l.map(n => [n.s, n.n, n.l, n.v, n.a || 0, n.g || 0]).sort((a, b) => a[0] - b[0] || a[1] - b[1]));
/** the track that has the page's sound moved with the drawing: ops. Its pattern too, while it is still the page's own
 * @param {any} was @param {any} is @param {any} [song] */
const follow = (was, is, song = root.S88 && root.S88.song) => {
  if (!song || was.page !== is.page) return []; const p = pageOf(is.page), t = song.tracks.findIndex((/** @type {any} */ _, /** @type {number} */ i) => { const q = pageAt(song, i); return !!q && q.id === p.id; }); if (t < 0 || !(p.wire || p.more)) return [];
  return turnOps(p, sheet(was, p), sheet(is, p), song, t).ops;
};
/** the song that solo() fills, one and the same every time: a new one would have ids of its own, and be a change to the engine */
/** @type {any} */ let bare = null;
/** a song of the page alone, for a player with an engine of its own: its track as it stands, its tune the only pattern */
const solo = (song = root.S88 && root.S88.song) => {
  const t = track(false, song), r = round(); if (t < 0 || !r) return null; if (!bare) { bare = root.S88Schema.readSong(root.S88.initSong(1)); bare.tracks[0].patterns = [root.S88Edits.newPattern('PAGE', 16)]; }
  const s = Store.clone(bare), tr = Store.clone(song.tracks[t]);
  Object.assign(s, { bpm: r.bpm, micro: song.micro, tables: song.tables, buses: song.buses, master: song.master }); s.tracks[0] = Object.assign(tr, { mute: 0, solo: 0, cur: 0, group: s.tracks[0].group, patterns: [{ ...s.tracks[0].patterns[0], len: r.len, notes: r.notes.map(full) }] }); return s;
};
Store.define({ id: 'synthbook', title: 'SYNTHBOOK', fresh: () => read(null), read, setting, keys: (/** @type {any} */ s) => ['riff', ...controls(s.page).keys()], acts, follow, rest: (/** @type {any} */ was, /** @type {any} */ is) => (was.page === is.page ? [] : [['open', { value: is.page }]]) });
root.S88SynthbookLab = { PAGES, rack, kit: () => !!page().kit, dial: (/** @type {any} */ g) => { const p = page(); return dial(g, places(p, sheet(st(), p))); }, track, pageAt, round, drone, tune, tuneOf, bpmOf, sheetOf: (/** @type {any} */ p) => read({ page: p.id }).sheets[p.id], set: dial, solo, mount, follow, controls, wiresOf, namesOf, knobOf, places, faceOf, turned, menu, tuneAt, pageOf };
})(typeof window !== 'undefined' ? window : globalThis);
