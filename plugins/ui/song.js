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
/** the song as the engine plays it: a rack as the net it is (plugins/bake.mjs does the same to a preset) */
const played = doc => { const s = O.clone(H().expand ? H().expand(doc) : doc); if (s.tracks[0].patch.ops[0].type === 'NET') { delete s.micro; s.tables = []; } return s; };
/** the places two songs differ at, as [path, value]; null when one has a place the other has not */
function between(a, b) {
  const out = []; const walk = (x, y, path) => { if (x === y) return true; if (x && y && typeof x === 'object' && typeof y === 'object' && Array.isArray(x) === Array.isArray(y)) { const k = Object.keys(y); if (k.length !== Object.keys(x).length) return false; return k.every(q => q in x && walk(x[q], y[q], [...path, Array.isArray(y) ? +q : q])); } if (typeof x !== typeof y || typeof y === 'object') return false; out.push([path, y]); return out.length <= 200; };
  return walk(a, b, []) ? out : null;
}
function tell() {
  const page = root.S88Page, next = played(M.song), edits = sent && between(sent, next); sent = next; if (edits) page.edit(edits, M.song); else page.replace(next, M.song);
}
function set(doc, how = {}, ops = []) {
  if (doc === M.song) return; const t = performance.now(), same = how.merge && how.merge === last.merge && t - last.at < 1500; if (how.history !== false && !same) { Doc.history.push(M.song); if (Doc.history.length > 100) Doc.history.shift(); } last = { merge: how.merge, at: t };
  M.song = doc; Doc.listeners.forEach(f => f(how.history === false ? 'undo' : 'user', ops, ops)); clearTimeout(set.later); set.later = 0; tell();
}
/** the song as the shell has it, and where its parameters stand put into the panel's copy of it */
root.S88PluginSong = { open(page) { M.song = page.doc || page.song; Doc.history.length = 0; page.about.params.forEach((_, i) => this.stand(page, i)); sent = played(M.song); Doc.listeners.forEach(f => f('load', [], [])); },
  stand(page, i) { let s = M.song; for (const q of page.about.params[i].sets) { const p = page.p[i] * (q.t.length - 1), k = Math.min(q.t.length - 2, Math.floor(p)), v = q.t[k] + (q.t[k + 1] - q.t[k]) * (p - k); let o = s; for (const x of q.path) o = o == null ? o : o[x]; if (typeof o === 'number' && Math.abs(o - v) > 1e-4) s = O.applyAll(s, [O.set(q.path, v)]); } if (s !== M.song) { M.song = s; clearTimeout(set.later); set.later = setTimeout(() => { sent = played(M.song); }, 60); } } };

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
