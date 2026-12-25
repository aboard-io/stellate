// The song under a rack's panel or a drum machine's, in a plug-in. In the app a panel changes the song by the machine's commands
// (ui/os/app); here there is one track, with no notes, and this is the little of the machine those commands ask for: the song, what
// is done to it and undone, and what goes to the engine. The rack's own commands are the app's file (ui/os/app/modular.js), as it is.
(function (root) {
'use strict';
const M = root.S88, O = root.S88Ops, specs = new Map(), nothing = () => {}, H = () => root.S88Hosts, now = { track: 0, op: 0, pattern: 0 };
M.track = 0; M.start = nothing; M.MAX_TRACKS = 1; M.status = null;
const Doc = root.S88Doc = { history: [], listeners: [], rules: [], errors: [], sync: nothing, mark: () => Doc.history.length, gather: nothing, collapse: nothing, canUndo: () => Doc.history.length > 0 };
root.S88State = { U: now }; root.S88Host = { say: nothing, now: () => performance.now(), confirm: async () => true }; root.S88SplHome = { act: nothing };
root.S88App = { splFiles: { racks: [] }, splMetadata: {}, splModules: [], designProg: () => null, rackError: '', editBy: nothing }; root.S88L = { fetchText: p => root.fetch(p).then(r => r.text()) };

let sent = null, last = { merge: null, at: 0 };
const V = root.S88PluginMoves, played = doc => V.played(H(), O, doc);
/** the cords of a patch bay, in a word: when they change, its settings are elsewhere in what it is worked out to */
const cords = () => { const g = (M.song.micro || [])[0]?.graph; return g ? JSON.stringify([g.cables, g.nodes.map(n => n.id)]) : ''; }; let joined = '', bay = false;
/** the places two songs differ at, as [path, value]; null when one has a place the other has not */
function between(a, b) {
  const out = []; const walk = (x, y, path) => { if (x === y) return true; if (x && y && typeof x === 'object' && typeof y === 'object' && Array.isArray(x) === Array.isArray(y)) { const k = Object.keys(y); if (k.length !== Object.keys(x).length) return false; return k.every(q => q in x && walk(x[q], y[q], [...path, Array.isArray(y) ? +q : q])); } if (typeof x !== typeof y || typeof y === 'object') return false; out.push([path, y]); return out.length <= 200; };
  return walk(a, b, []) ? out : null;
}
function tell() {
  const page = root.S88Page, next = played(M.song), edits = sent && between(sent, next), now = bay ? cords() : ''; sent = next;
  let map = null; if (now !== joined) { joined = now; map = page.map = V.numbers(H(), O, M.song, page.about.params); }
  const turned = page.turned(next); if (edits) page.edit(edits, M.song, turned, map); else page.replace(next, M.song, turned, map);
}
function set(doc, how = {}) {
  if (doc === M.song) return; const no = Doc.rules.map(f => f(M.song, doc)).find(r => r && r.no); if (no) { root.S88App.rackError = no.no; return; }
  const t = performance.now(), same = how.merge && how.merge === last.merge && t - last.at < 1500; if (how.history !== false && !same) { Doc.history.push(M.song); if (Doc.history.length > 100) Doc.history.shift(); } last = { merge: how.merge, at: t };
  M.song = doc; Doc.listeners.forEach(f => f('edit', [], [])); clearTimeout(set.later); set.later = 0; tell();
function set(doc, how = {}, ops = []) {
  M.song = doc; Doc.listeners.forEach(f => f(how.history === false ? 'undo' : 'user', ops, ops)); clearTimeout(set.later); set.later = 0; tell();
}
/** the song as the shell has it, and where its parameters stand put into the panel's copy of it */
root.S88PluginSong = { open(page) { M.song = page.doc || page.song; Doc.history.length = 0; bay = page.about.params.some(q => q.sets[0].path[0] === 'micro'); page.about.params.forEach((_, i) => this.stand(page, i)); clearTimeout(set.later); sent = played(M.song); joined = bay ? cords() : ''; Doc.listeners.forEach(f => f('edit', [], [])); },
  /** a setting of the panel's own is put there by its name, as the panel does it; one of the twelve knobs, and a drum's, in its place in the song */
  stand(page, i) {
    const q = page.about.params[i], x = page.p[i]; let s = M.song;
    if (page.about.kind === 'rack' && q.sets[0].path[3] !== 'rack') { const v = V.real(q, V.snap(q, x)) * (q.scale || 1), was = has(q.key); if (was == null || Math.abs(was - v) > Math.abs(q.max - q.min) * (q.scale || 1) * 1e-5) s = O.applyAll(s, H().setOps(s, 0, q.key, v).ops || []); }
    else for (const m of q.sets) { const v = V.value(q, m, x), o = V.at(s, m.path); if (typeof o === 'number' && Math.abs(o - v) > 1e-4) s = O.applyAll(s, [O.set(m.path, v)]); }
    if (s !== M.song) { M.song = s; panel = null; clearTimeout(set.later); set.later = setTimeout(() => { sent = played(M.song); }, 60); } } };
/** what the panel has a setting at, asked once for a song */
let panel = null, asked = null; const has = key => { if (!panel || asked !== M.song) { asked = M.song; panel = new Map(H().panelParams(M.song, 0).map(p => [p.key, p.value])); } return panel.get(key); };
root.S88PluginSong = { open(page) { M.song = page.doc || page.song; Doc.history.length = 0; page.about.params.forEach((_, i) => this.stand(page, i)); sent = played(M.song); Doc.listeners.forEach(f => f('load', [], [])); },

root.S88C = { defs(_, list) { for (const x of list) specs.set(x.id, x); }, get: id => specs.get(id) || {},
  exec(id, args = {}, o = {}) {
    if (id === 'edit.undo') { const was = Doc.history.pop(); if (was) set(was, { history: false }); return !!was; }
    const x = specs.get(id); if (!x) return false; const s = M.song, c = { s, t: 0, tr: s.tracks[0], p: 0, k: 0, drum: s.tracks[0].mode === 3 }; if (typeof x.when === 'function' && !x.when(c, args)) return false;
    const ops = x.run(c, args); if (ops === false) return false; if (!ops || !ops.length) return true; let to = O.applyAll(s, ops);
    for (const f of Doc.rules) { const more = f(s, to); if (more && !Array.isArray(more)) return false; if (more) to = O.applyAll(to, more); } // (what must hold of the song, as the app asks it: ui/os/doc/store.js)
    set(to, o, ops); return true; } };
root.S88C.defs('plugin', [
  { id: 'track.knob', run: (c, a) => H().setOps(c.s, 0, a.key, +a.value).ops || false },
  { id: 'track.knobs', run: (c, a) => { let s = c.s; const ops = []; for (const [key, v] of Object.entries(a.set)) { const x = H().setOps(s, 0, key, +v).ops || []; if (x.length) { ops.push(...x); s = O.applyAll(s, x); } } return ops; } },
  { id: 'track.mode', run: (c, a) => [O.set(['tracks', 0, 'mode'], a.v)] },
]);
M.noteOn = (_, n, v) => root.S88Page.note(n, v); M.noteOff = (_, n) => root.S88Page.note(n, 0); M.call = async () => null; M.on = M.on || nothing;
})(window);
