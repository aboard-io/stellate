// ANY SETTING THERE IS, as a control, from the song's schema: the DAW page's modules show these with More (ui/daw.js), and the surface
// close to (ui/daw-grid.js). A setting added to the schema is on both. Defines window.S88DawSettings: a function of the page's helpers (g).
(function () {
'use strict';
const msg = window.S88L10n.t;
const Units = window.S88Units;
const M = window.S88, O = window.S88Ops, A = window.S88App, P = window.S88Plain, SI = window.S88SynthIcons, Sch = window.S88Schema, { h } = P, CT = window.S88Controls, knob = CT.control;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), deep = (o, p) => p.reduce((x, k) => x == null ? x : x[k], o), S = () => M.song;
const T = window.S88Settings, { word, LISTS, kindOf, EQSAY } = T;

/** how the value of a turned setting reads on the page (d.text is how a command says it) */
const reads = d => v => {
  if (d.none && v < 0) return msg('settings-off');
  const how = { places: d.step >= 1 ? 0 : d.step >= 0.1 ? 1 : 2, sign: d.min < 0 && !!d.unit };
  const say = { Hz: d.curve ? Units.hz : null, ms: d.curve ? Units.ms : null, dB: Units.db, st: Units.semitones, m: d.min >= 0 ? Units.metres : null }[d.unit];
  if (say) return say(v, d.curve || say === Units.metres ? undefined : how);
  if (d.unit === 'cents') return Units.cents(v);
  if (d.unit === '\u00b0') return Units.degrees(v);
  return d.unit ? d.text(v) : Units.number(v, how);
};

window.S88DawSettings = g => {
const { nice, edit, K } = g, pad = (at, a, b, label) => { const F = OPF.fields, v = deep(S(), at); return CT.pad({ id: at.concat(a).join('.'), label, x: { label: msg('settings-x'), value: v[a] ?? 0, min: F[a].min, max: F[a].max }, y: { label: msg('settings-y'), value: v[b] ?? 0, min: F[b].min, max: F[b].max }, set: (q, id) => edit([O.set(at.concat(a), q[0]), O.set(at.concat(b), q[1])], 'PLACE IN THE CUBE', id), done: g.paint }); }, S = g.S || (() => M.song);
// ======================================================================= any setting there is, from the schema
const pick = (label, list, now, put, id) => h('label', { class: 'fld' }, h('select', { class: 'pl-pick', 'aria-label': label, 'data-k': id, onchange: e => put(e.target.selectedIndex) }, list.map((x, i) => h('option', { selected: i === now }, nice(x) || msg('settings-none')))), h('b', null, label));
/** one setting: a knob, a list, a switch or words. Nothing for what is not a setting (a drawing, a table of numbers) */
const one = (path, s, c, o = {}) => CT.tag(one1(path, s, c, o), path[path.length - 1], o.label || word(path[path.length - 1]));
/** what a track follows, by its command: OFF here leaves it moving when a chord changes, as it did */
const follows = (t, v) => window.S88C.exec('track.follow', { t, value: A.FOLLOWS.indexOf(v === 'OFF' && !S().tracks[t].still ? 'NOTES' : v) });
function one1(path, s, c, o = {}) {
  const k = path[path.length - 1], now = deep(S(), path), label = o.label || word(k), d = T.how(s, k, o), at = now ?? d.def, put = v => k === 'follow' ? follows(path[1], v) : edit([O.set(path, v)], label.toUpperCase());
  if (now === undefined && s.nullable) return null;
  if (k === 'singer') return pick(label,d.choices,at,value => {
    window.S88C.front({ track: path[1], ...(path[2] === 'kit' && { pad: path[3] }) });
    window.S88C.exec('voice.singer',{k:path.at(-2),value});
    g.paint();
  },path.join('.'));
  const FB = window.S88FilterBox, two = /2$/.test(k), sound = /^(filter|fshape)2?$/.test(k) && path.at(-3) !== 'ops';
  if (sound && /^filter/.test(k)) return window.S88ShapeBox.line({ name: label, ...FB.kind(path.slice(0, -1), k) });
  // (what bends a filter is another thing in each type, and is nothing in some)
  if (sound) { const type = deep(S(), path.slice(0, -1))['filter' + (two ? 2 : '')], n = M.FILTERS.indexOf(type) >= 0 ? M.FILTERS.indexOf(type) : type | 0; if (!M.filterUses(n, 'shape')) return null;
    return K(FB.shapeName(n), path, { max: 127, def: 64, color: c, format: FB.shapeSays(n) }); }
  // (an envelope of points has its settings in its own window: ui/kit/envelope-box.js)
  const own = window.S88EnvelopeBox.at(path.slice(0, -1).join('.'));
  if (own && (k !== 'r' && window.S88EnvelopeBox.drawn(own) || !/^[adsr]$/.test(k))) return null;
  if (d.control === 'chosen') return d.values && typeof d.values[0] !== 'string' ? null : pick(label, d.choices, d.values ? d.values.indexOf(at) : at, i => put(d.values ? d.values[i] : i), path.join('.'));
  if (d.control === 'switched' && s.bool) return h('div', { class: 'fld' }, h('button', { type: 'button', class: 'sw', role: 'switch', 'data-k': path.join('.'), 'aria-checked': String(!!at), 'aria-label': label, onclick: () => put(at ? 0 : 1) }, h('i')), h('b', null, label));
  if (d.curve) return knob({ id: path.join('.'), k, label, about: o.about, value: T.placeAt(d, at) * 100, color: c, format: v => reads(d)(T.valueAt(d, v / 100)), set: (v, id) => edit([O.set(path, T.valueAt(d, v / 100))], label.toUpperCase(), id), done: g.paint });
  if (s.t === 'int' || s.t === 'num') return K(label, path, { min: s.min, max: s.max, def: s.def, mid: d.mid, color: c, about: o.about, step: d.step || 1, format: d.none || s.max - s.min <= 20 && s.t === 'num' ? reads(d) : null });
  if (d.control === 'typed') return h('label', { class: 'fld' }, h('input', { class: 'pl-in', 'aria-label': label, 'data-k': path.join('.'), value: now ?? '', maxlength: s.max, onchange: e => put(e.target.value) }), h('b', null, label));
  return null;
}
const group = CT.modules;
/** every setting of a thing: its own first, then each part of it under its name. o.only, o.skip: which fields ('strip.insert': one of a part's) */
function every(path, s, c, title, o = {}) {
  const out = [], own = [], v = deep(S(), path); if (v == null || !s.fields) return out;
  for (const [k, f] of Object.entries(s.fields)) { if (o.only && !o.only.includes(k) || o.skip && o.skip.includes(k)) continue;
    if (f.t === 'obj' && v[k] && typeof v[k] === 'object') out.push(...every(path.concat(k), f, c, word(k), { skip: (o.skip || []).filter(q => q.startsWith(k + '.')).map(q => q.slice(k.length + 1)) }));
    else if (f.t === 'arr' && f.item && (f.item.t === 'num' || f.item.t === 'int') && Array.isArray(v[k]) && v[k].length && v[k].length <= 22 && f.item.max - f.item.min > 1) out.push(group(word(k), v[k].map((x, i) => v[k].length > 7 ? CT.bar({ id: path.concat(k, i).join('.'), label: String(i + 1), value: x, min: f.item.min, max: f.item.max, set: (n, id) => edit([O.set(path.concat(k, i), n)], word(k).toUpperCase(), id), done: g.paint }, i, v[k].length) : one(path.concat(k, i), f.item, c, { label: String(i + 1) }))));
    else own.push(one(path.concat(k), f, c, { owner: v, list: o.lists && o.lists[k], ...(o.says && o.says[k]) })); }
  const mine = group(title, own, kindOf(path)); return mine ? [mine, ...out] : out;
}
const PF = Sch.patch, OPF = Sch.op, MIXF = Sch.song.fields.mix, TF = Sch.track, FILT = ['filter', 'cut', 'res', 'fenv', 'keytrack', 'fshape', 'menv'], FILT2 = ['filter2', 'cut2', 'res2', 'fenv2', 'fshape2', 'push'], COL = ['drive', 'grit', 'crush', 'bits', 'rate', 'law', 'age', 'slop', 'width'];
/** the filter of the sound at D, then the second one, after the drive: only which it is until there is one */
const filters = (D, c) => { const [own, ...rest] = every(D, PF, c, msg('settings-filter'), { only: FILT }), on = (deep(S(), D) || {}).filter2; return [own, ...every(D, PF, c, msg('settings-second-filter'), { only: on ? FILT2 : ['filter2'] }), ...rest]; };
/** a layer: what every kind has, then its kind's own settings by the names they have there. What another kind has does nothing here, and is not shown */
function layer(D, c, j) { const op = deep(S(), D), { top, own, says } = T.layer(op), named = Object.fromEntries(own.filter(k => OPF.fields[k]).map(k => [k, says[k]]));
  const cube = op.type === 'TABLE', org = ['originX', 'originY', 'originZ'], set = cube && window.S88D.tableSets(S()).find(s => s.name === op.table),
    mine = cube ? own.filter(k => !['table', ...org].includes(k) && (!/^(pos|wrap)/.test(k) || !set || (set.dims?.[k.endsWith('Y') ? 1 : k.endsWith('Z') ? 2 : 0] ?? 1) > 1)) : op.type === 'VECTOR' ? own.filter(k => k !== 'pos' && k !== 'posY') : own;
  return [group(msg('settings-layer', { name: SI.ofOp(op).name, index: (j + 1) }), top.map(k => one(D.concat(k), OPF.fields[k], c, says[k])), T.BY.op), op.type === 'VECTOR' ? group(msg('settings-the-stick'), [pad(D, 'pos', 'posY', msg('settings-place'))]) : null, cube ? group(msg('lfo-shape-cube'), CT.cubeChoices(j, op.table, nice, (id, args) => {
    const u = window.S88App.U; u.track = D[1]; if (D[2] === 'kit') u.pad = D[3];
    window.S88C.exec(id, args); g.paint();
  })) : null, cube ? group(msg('settings-the-whole-cube-moved-by'), [h('div', { style: { width: '230px', height: '170px' } }, CT.cube({ id: D.concat('origin').join('.'), label: msg('settings-the-whole-cube-moved-by'), color: c, set, lo: -127, hi: 127, point: org.map(k => op[k] ?? 0), set3: (v, id) => edit(org.map((k, i) => O.set(D.concat(k), v[i])), 'CUBE ORIGIN', id), done: g.paint }))]) : null, ...every(D, OPF, c, msg('settings-its-own-settings'), { only: mine, says: named })]; }
const EQHZ = { lowF: M.eqLowHz, midF: M.eqMidHz, mid2F: M.eqMidHz, highF: M.eqHighHz, cut: M.eqLowHz, top: M.eqTopHz }, EDGE = new Set(['cut', 'top']);
const EQ0 = () => Object.assign({}, A.EQ_DEF, M.EQ_MORE());
const tones = (at, c, keys) => keys.map(k => { const E = at.concat('eq'), gain = !EQSAY[k], e = deep(S(), E); return knob({ id: E.concat(k).join('.'), k, label: k === 'cut' ? msg('settings-low-cut') : word(k), min: 0, max: 127, def: EQ0()[k], mid: gain, value: Object.assign(EQ0(), e)[k], color: c, format: EQHZ[k] ? v => v < 1 && EDGE.has(k) ? msg('settings-off') : Units.hz(EQHZ[k](v)) : EQSAY[k] ? v => Units.number(M.eqQ(v), { places: 1 }) : (v => Units.db(M.eqDb(v), { places: 1, sign: true })),
  set: (v, id) => { const e = deep(S(), E); edit([e && e.on !== 0 ? O.set(E.concat(k), v) : O.set(E, Object.assign({}, A.EQ_DEF, e, { on: 1, [k]: v }))], 'TONE', id + k + E.join('.')); }, done: g.paint }); });
const MICS = ['micPair', 'micLX', 'micLY', 'micRX', 'micRY', 'micHeight', 'micPattern'];
return { MICS, pad, word, LISTS, pick, one, BY: T.BY, kindOf, group, every, PF, OPF, MIXF, TF, FILT, FILT2, filters, COL, layer, tones };
};
})();
