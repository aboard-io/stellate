// WHAT IS INSIDE A THING OF THE LIBRARY WHEN YOU ARE CLOSE TO IT ON THE MAP (docs/SURFACE.md): a sound or an effect has its whole control panel,
// on a copy of its own that is heard as it is turned. The song is not touched until it is put on a sound there. Every setting is read
// from the song's schema, as on the song's own cards (ui/daw-settings.js). Defines window.S88SurfaceNear: a function of the page's
// helpers (g) and redraw(), which gives:
//   has(it)      true when IT has its panel: it.main, it.all and it.pic are then as a card's (ui/surface-map.js). want(it): make it
//   acts(it)     the buttons at its head. put(e): put on the sound that is chosen, as it now is; the id of where it went, or null
//   sig(e)       what a drawing of it must match. info(it): a thing with no panel, from close to
(function () {
'use strict';
const M = window.S88, O = window.S88Ops, C = window.S88C, A = window.S88App, P = window.S88Plain, SI = window.S88SynthIcons, CT = window.S88Controls, Au = window.S88Audition, { h, icon } = P;
const deep = (o, p) => p.reduce((x, k) => x == null ? x : x[k], o), KINDS = new Set(['patches', 'kits', 'programs', 'models', 'gm', 'drones', 'waves', 'recordings', 'ops', 'recipes', 'inserts', 'fx']);
window.S88SurfaceNear = (g, redraw) => {
const { nice } = g, made = new Map(), coming = new Map(), T0 = ['tracks', 0], PP = T0.concat('patch');
async function make(e) {
  const d = { song: O.clone(await g.browse.sample(e)), v: 0, touched: false, at: 0, turn: 0 }, S = () => d.song, c = e.c || '#3566bf';
  const paint = () => { d.v++; redraw(); }, edit = ops => { d.song = O.applyAll(d.song, ops); d.touched = true; sound(e, d); return true; };
  const K = (label, path, o = {}) => CT.control(Object.assign({ id: 'near.' + path.join('.'), k: path[path.length - 1], label, value: deep(S(), path) ?? o.def ?? 0, max: 100, color: c, set: v => edit([O.set(path, v)]), done: paint }, o));
  const G = window.S88DawSettings({ nice, edit, K, paint, S }), group = G.group, param = (path, q) => q.list ? G.pick(nice(q.label), q.list, Math.round((deep(S(), path) ?? q.def) - q.min), i => { edit([O.set(path, q.min + i)]); paint(); }) : K(nice(q.label), path, { min: q.min, max: q.max, def: q.def, mid: q.min < 0 });
  const tr = d.song.tracks[0], kind = e.item.kind, pics = g.pics;
  if (kind === 'inserts') { const I = T0.concat('inserts', 0), q = (tr.inserts || [])[0]; if (!q) return null; const def = M.INSERT_TYPES.find(y => y.name === q.type) || { params: [] }, all = () => def.params.map((p, j) => M.insertUses(q, p.id) && param(I.concat('p', j), p)).filter(Boolean).concat(K('Amount', I.concat('mix'), { def: def.mix ?? 100 })); d.main = () => all().slice(-6); d.all = () => [group('Its settings', all())]; d.pic = () => pics.fxSymbol(q.type, c); }
  else if (kind === 'fx') { const F = ['fx', 2], f = d.song.fx[2], defs = M.FX_PARAM_DEFS[f.type] || [], all = () => (M.FX_PARAMS[f.type] || []).map((n, j) => n && param(F.concat('p', j), defs[j] || { label: n, min: 0, max: 100, def: 50 })).filter(Boolean).concat(K('Level', F.concat('ret'), { def: 60 })); d.main = all; d.all = () => [group('Its settings', all())]; d.pic = () => pics.fxSymbol(f.type, c); }
  else if (tr.mode === 3) { const D = i => T0.concat('kit', i), names = g.padsOf(tr), one = (i, l) => K(l[0], D(i).concat(l[1]), l[2]), KN = [['Level', 'level', { max: 127 }], ['Tune', 'note', { min: 12, max: 84, format: v => M.noteName(v) }], ['Bright', 'cut', { max: 127 }]]; d.main = () => names.slice(0, 8).map((n, i) => K(n, D(i).concat('level'), { max: 127 })); d.all = () => names.map((n, i) => group(n, KN.map(l => one(i, l)))); }
  else if (tr.patch && tr.mode < 3) { const live = () => S().tracks[0].patch.ops.map((o, j) => j).filter(j => S().tracks[0].patch.ops[j].type !== 'OFF' && S().tracks[0].patch.ops[j].level > 0), l0 = live(); if (!l0.length) return null; const op = l0[0], env = k => G.one(PP.concat('ops', op, 'env', k), G.OPF.fields.env.fields[k], c);
    d.pic = () => { const p = S().tracks[0].patch; return pics.modelPic(p.ops[op], p) || pics.wavePic({ patch: { ...p, ops: [p.ops[op]] } }, c); };
    d.main = () => [K('Bright', PP.concat('cut'), { max: 127, def: 110 }), K('Edge', PP.concat('res'), { max: 127, def: 10 }), ...['a', 'd', 's', 'r'].map(env), K('Drive', PP.concat('drive'), { max: 127, def: 0 }), K('Width', PP.concat('width'), { def: 30 })];
    d.all = () => { const p = S().tracks[0].patch; return [...live().flatMap(j => [...G.layer(PP.concat('ops', j), c, j), ...G.every(PP.concat('ops', j, 'env'), G.OPF.fields.env, c, 'Shape of ' + SI.ofOp(p.ops[j]).name)]), ...G.every(PP, G.PF, c, 'Filter', { only: G.FILT }), ...G.every(PP, G.PF, c, 'Colour', { only: G.COL, lists: { rate: M.DAC_RATES } }), ...G.every(PP, G.PF, c, 'How it plays', { only: ['glide', 'glideMode', 'priority', 'voices', 'accent', 'level', 'gain'] })]; }; }
  else return null; return d;
}
let quiet = 0;
/** a panel's copy heard: the phrase again, or the one that is playing goes on with the change in it */
function sound(e, d, again) { clearTimeout(d.wait); d.wait = setTimeout(async () => { const now = performance.now(); if (again || now - d.at > 4000) { d.turn++; d.at = now; } clearTimeout(quiet); quiet = setTimeout(() => { Au.page.stop(); d.at = 0; }, 5200); try { await Au.page.play('near:' + e.id + '#' + d.turn, d.song); } catch (x) { g.say(String(x.message || x)); } }, again ? 0 : 150); }
const has = it => { const d = made.get(it.id); if (!d) return false; if (it.main !== d.main) Object.assign(it, { main: d.main, all: d.all, pic: d.pic, d3: d.d3 }); return true; };
const want = it => { if (made.has(it.id)) return Promise.resolve(made.get(it.id)); if (!it.e.item || !KINDS.has(it.e.item.kind)) { made.set(it.id, null); return Promise.resolve(null); } if (!coming.has(it.id)) coming.set(it.id, make({ ...it.e, c: it.c }).catch(() => null).then(d => { made.set(it.id, d); coming.delete(it.id); redraw(); return d; })); return coming.get(it.id); };
/** the sound a thing would go on: the one chosen, or the first it can go on */
const target = e => { const l = M.song.tracks, kit = e.item && e.item.kind === 'kits', free = e.item && /^(inserts|fx|effects|wear|chains|mangles|grooves)$/.test(e.item.kind), ok = tr => free || (kit ? tr.mode === 3 : tr.mode < 3), t = g.U.t; return l[t] && ok(l[t]) ? t : l.findIndex(ok); };
async function put(e) {
  const t = target(e), d = made.get(e.id); if (t < 0) { g.say('This song has nothing it can go on'); return null; } const kind = e.item && e.item.kind; let ok; Au.page.stop(); g.U.t = t;
  if (d && d.touched && d.song.tracks[0]) { const tr = d.song.tracks[0], have = (M.song.tracks[t].inserts || []).filter(x => x && x.type !== 'OFF'); if (kind === 'inserts' && have.length >= M.MAX_INSERTS) { g.say('This sound has all the effects it can hold'); return null; }
    if (kind === 'fx') { const k = Math.max(0, M.song.fx.findIndex(x => x.type === 'OFF' || x.type === d.song.fx[2].type)); ok = g.edit([O.set(['fx', k], O.clone(d.song.fx[2])), ...((M.song.tracks[t].sends || [])[k] ? [] : [O.set(['tracks', t, 'sends', k], 40)])], 'ADD ' + e.name.toUpperCase()); }
    else ok = g.edit(kind === 'inserts' ? [O.set(['tracks', t, 'inserts'], have.concat(O.clone(tr.inserts[0])))] : tr.mode === 3 ? [O.set(['tracks', t, 'kit'], O.clone(tr.kit))] : [O.set(['tracks', t, 'patch'], O.clone(tr.patch)), O.set(['tracks', t, 'name'], e.name.toUpperCase().slice(0, 24))], 'USE ' + e.name.toUpperCase()); if (ok !== false) { g.say(e.name + ' is on ' + nice(M.song.tracks[t].name)); if (!g.playing()) g.hearSoon(t); } }
  else ok = await g.browse.use(e, t);
  if (ok === false) return null; const n = (M.song.tracks[t].inserts || []).length - 1; return kind === 'inserts' ? `t${t}.fx${n}` : kind === 'fx' ? 'shared' : kind === 'kits' ? `t${t}.pad0` : `t${t}.sound`;
}
const button = (label, k, on, more = {}) => h('button', { type: 'button', class: 'pl-b', 'data-k': k, ...more, onclick: ev => { ev.stopPropagation(); on(ev); } }, label);
/** a command that wants a word: the place to write it, and Return does it */
const asks = c => { const q = c.prompt, call = (f, or = '') => { try { return typeof f === 'function' ? f(C.ctx(), {}) : f ?? or; } catch (x) { return or; } }; return h('input', { class: 'pl-in', 'aria-label': String(call(q.text, c.id)), placeholder: String(call(q.text)), value: call(q.value), maxlength: q.max || 20, onkeydown: ev => { ev.stopPropagation(); if (ev.key !== 'Enter') return; const v = ev.target.value.trim(); if (!v) return; if (!C.can(c.id, {})) return g.say(C.whyNot(c.id, {}) || 'Not here'); C.exec(c.id, { value: q.upper ? v.toUpperCase() : v }, { confirmed: true }); } }); };
const acts = (it, went) => { const e = it.e, d = made.get(e.id), t = target(e), on = g.browse.on === e.id; return h('span', { class: 'nacts' }, e.hear && button(on ? 'Stop' : 'Hear', 'hear', () => { if (d) sound(e, d, true); else g.browse.hear(e); }), e.src && e.src.prompt && e.use && asks(e.src), !e.item && e.use && !(e.src && e.src.prompt) && button(e.shelf === 'genres' ? 'Make a song of it' : e.shelf === 'songs' ? 'Open it' : 'Do it', 'use', () => e.shelf === 'commands' ? C.can(e.src.id, {}) ? C.exec(e.src.id, {}, { confirmed: true }) : g.say(C.whyNot(e.src.id, {}) || 'Not here') : g.browse.use(e, g.U.t)), e.item && e.use && t >= 0 && button('Put it on ' + nice(M.song.tracks[t].name), 'use', async () => { const to = await put(e); if (to) went(to); }),
  e.item && /^(patches|kits)$/.test(e.item.kind) && M.song.tracks.length < A.maxTracks() && button('Add it to the song', 'new', () => { const n = M.song.tracks.length; C.exec('track.addPreset', { kind: e.item.kind === 'kits' ? 'kit' : 'patch', name: e.item.name || e.name }); if (M.song.tracks.length > n) { g.U.t = n; g.paint(); g.say(e.name + ' is in the song'); went('t' + n); } }),
  e.del && button('Throw it away', 'del', ev => { const b = ev.currentTarget; if (b.dataset.sure) g.browse.remove(e).then(() => g.say(e.name + ' is gone')); else { b.dataset.sure = 1; b.textContent = 'Press again to throw it away'; } })); };
const facts = e => { const r = (e.src && e.src.raw) || {}; return [r.year != null ? (r.year < 0 ? -r.year + ' BC' : r.year) : '', r.place, r.tradition && !/Tradition:/.test(e.about) && nice(r.tradition), r.composer].filter(Boolean).join(', '); };
const info = (it, went) => { const e = it.e; return [e.about && h('p', null, e.about), facts(e) && h('p', { class: 'facts' }, facts(e)), acts(it, went)]; };
return { has, want, put, acts, info, sig: e => (g.browse.on === e.id) + '|' + (made.get(e.id) ? made.get(e.id).v : '') + '|' + (g.U.t || 0), keep: it => { const d = made.get(it.id); if (d) d.d3 = it.d3; } };
};
})();
