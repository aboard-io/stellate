// A FILTER'S TYPE, wherever there is a filter: on its line, by name and by the curve it makes, and in a window where every type of the
// library (M.FILTER_LIB) is drawn and said in a few words, in families. The curves are S88D.filterCurve's, what the engine makes.
// Defines window.S88FilterBox:
//   lend(g)                    the page's helpers (ui/daw.js): its knobs, its commands, and the note that is played
//   open(path, which)          the window for the sound at PATH: ['tracks', t, 'patch'] or a pad's. which: 'filter' or 'filter2'
//   openInsert(at, path)       for a MULTIMODE effect at {t, slot}, {g, slot} or {t, pad}
//   kind(path, key), kindOfInsert(at, path)   what says the type and opens the window, for headed() and line()
//   name(type), shapeName(type), shapeSays(type)(v)   what a type and its SHAPE are called, and what SHAPE stands at
(function (root) {
'use strict';
const M = root.S88, D = root.S88D, P = root.S88Plain, B = root.S88ShapeBox, CT = root.S88Controls, U = root.S88Units, { h } = P, msg = root.S88L10n.t;
const deep = (o, p) => p.reduce((x, k) => x?.[k], o), song = () => M.song;
let g = null, visit = 0;
const lend = helpers => { g = helpers; };

// ================================================================== the words
const key = n => n.toLowerCase().replace('+', 'plus').replace(/-$/, 'minus').replace(/[^a-z0-9]+/g, '-');
const typeOf = v => { const n = M.FILTERS.indexOf(v); return n >= 0 ? n : v | 0; };
const name = type => msg('filter-type-' + key(M.FILTERS[type]));
const about = type => msg('filter-about-' + key(M.FILTERS[type]));
const shapeName = type => { const n = (M.FILTER_LIB[type] || [])[3]; return n ? msg('filter-shape-' + key(n)) : ''; };
const MIXES = ['low', 'band', 'high'], CHIP = ['low', 'low-band', 'band', 'band-high', 'high', 'low-high', 'all'];
/** what SHAPE stands at, 0 to 127, in the type's own terms */
const SAYS = {
  PEAK: s => U.db((s - 0.5) * 36, { places: 0, sign: true }), TILT: s => U.db((s - 0.5) * 12, { places: 1, sign: true }), SLOPE: s => U.db(s * 24, { places: 0 }),
  'LADDER 24': s => U.db(24 - 18 * s, { places: 0 }), PHASER: s => String(2 + 2 * Math.floor(s * 5 + 0.5)), BUTTER: s => String(2 + 2 * Math.min(3, Math.floor(s * 4))),
  VOWEL: s => 'AEIOU'[Math.round(s * 4)], THROAT: s => 'UOIEA'[Math.round(s * 4)], 'LED 12': s => msg(s >= 0.5 ? 'filter-on' : 'filter-off'),
  'CHIP 12': s => msg('filter-mix-' + CHIP[Math.min(6, Math.floor(s * 7))]), 'DUAL 12': s => U.hz(20 * 2 ** (9 * s)),
  'SVF 24': s => msg('filter-mix-' + MIXES[Math.round(s * 2)]), 'MULTI 12': s => msg('filter-mix-' + MIXES[Math.round(s * 2)]), 'SVF MORPH': s => msg('filter-mix-' + ['low', 'notch', 'high'][Math.round(s * 2)]),
};
const shapeSays = type => { const f = SAYS[M.FILTERS[type]]; return f ? v => f(v / 127) : v => String(Math.round(v)); };

// ================================================================== what is chosen from
/** SHAPE where a small picture of a type says most */
const POSE = { PEAK: 112, TILT: 112, FLANGE: 118, 'SVF MORPH': 8, 'SVF 24': 64, 'MULTI 12': 64, 'POLE MIX': 64, 'CHIP 12': 90, 'LED 12': 100, SLOPE: 50, 'LADDER 24': 0, 'DUAL 12': 60, LPG: 64, RESONATOR: 0, THROAT: 120, VOWEL: 0 };
const points = (type, cut, res, shape, n = 64) => { const c = D.filterCurve(type, cut, res, shape); return Array.from({ length: n + 1 }, (_, i) => [i / n, c(i / n)]); };
const drawn = type => points(type, { comb: 60, voice: 88, low: 78 }[D.filterFamily(type)] || 66, 74, POSE[M.FILTERS[type]] ?? 64, 200);
let groups = null;
const families = off => (groups ||= D.FILTER_FAMILIES.map(([id, names]) => ({ id, name: msg('filter-family-' + id), short: msg('filter-jump-' + id), items: names.map(n => M.FILTERS.indexOf(n)).map(type => ({ id: type, name: name(type), about: about(type), points: drawn(type) })) })),
  off ? [{ id: 'off', items: [{ id: 0, name: name(0), about: about(0), points: points(0) }] }, ...groups] : groups);

// ================================================================== where a filter is
const KEYS = { filter: { cut: 'cut', res: 'res', shape: 'fshape', sweep: 'fenv', free: 110 }, filter2: { cut: 'cut2', res: 'res2', shape: 'fshape2', sweep: 'fenv2', free: 127 } };
const whereOf = path => ({ track: +path[1], pad: path[2] === 'kit' ? +path[3] : null });
/** the filter of a sound, or its second */
function ofSound(path, which) {
  const k = KEYS[which], at = whereOf(path), hear = () => { if (!g.playing()) g.hearSoon(at.track, at.pad ?? undefined); };
  const patch = () => deep(song(), path), type = () => typeOf(patch()?.[which] ?? (which === 'filter' ? 1 : 0)), knob = (label, f, o) => g.K(label, path.concat(f), { hear, up: false, ...o });
  return { id: path.concat(which).join('.'), off: true, gone: () => !patch(), type, shape: () => patch()[k.shape] ?? 64, hear,
    pick: (value, merge, kept) => root.S88C.exec('filter.type', { value, which: which === 'filter2' ? 2 : 1, ...kept }, { merge, at: at.pad == null ? { track: at.track } : at }),
    kept: () => ({ cut: patch()[k.cut] ?? k.free, res: patch()[k.res] ?? 0, shape: patch()[k.shape] ?? 64 }),
    cut: () => knob(msg('filter-cutoff'), k.cut, { max: 127, def: k.free }), res: () => knob(msg('filter-edge'), k.res, { max: 127, def: which === 'filter' ? 10 : 0 }),
    shaped: t => knob(shapeName(t), k.shape, { max: 127, def: D.filterStart(t).shape, format: shapeSays(t) }),
    rest: () => [knob(msg('filter-sweep'), k.sweep, { min: -127, max: 127, def: 0, mid: true, about: msg('filter-sweep-about') }), knob(msg('filter-follow'), 'keytrack', { max: 100, def: 30, about: msg('filter-follow-about') }), swept(at)] };
}
/** the envelope that Sweep opens it with */
const swept = at => { const e = root.S88EnvelopeBox.strip({ t: at.track, pad: at.pad, which: 'menv' }); e.classList.add('sb-whole'); return e; };
/** the one of a MULTIMODE effect: its settings go from 0 to 100, and its type is its mode */
function ofInsert(at, path) {
  const x = () => deep(song(), path), T = M.INSERT_TYPES.find(y => y.name === 'MULTIMODE'), hear = () => { if (at.t != null && !g.playing()) g.hearSoon(at.t, at.pad); };
  const knob = (label, i, o) => g.K(label, path.concat('p', i), { k: ['cut', 'res', 'fshape', 'drive'][i], def: T.params[i].def, hear, up: false, ...o });
  return { id: path.concat('mode').join('.'), off: false, gone: () => x()?.type !== 'MULTIMODE', type: () => (x().mode | 0) + 1, shape: () => (x().p[2] ?? 50) * 1.27, hear,
    pick: (value, merge) => root.S88C.exec('insert.mode', { slot: 0, ...at, value: value - 1 }, { merge }), kept: () => ({}),
    // (under the names they have on the effect's card)
    cut: () => knob(g.nice(T.params[0].label), 0), res: () => knob(g.nice(T.params[1].label), 1), shaped: t => knob(shapeName(t), 2, { def: (M.shapeStart(t - 1) ?? 50), format: v => shapeSays(t)(v * 1.27) }),
    rest: () => [knob(msg('filter-drive'), 3), g.K(msg('filter-amount'), path.concat('mix'), { def: 100, hear, up: false })] };
}

// ================================================================== the window
function show(title, note, color, places, at) {
  const mark = 'filter' + (++visit), kept = places.map(() => new Map()), first = places[at];
  let shelf = null, shelfOf = -1;
  const choose = value => {
    const q = places[at], was = q.type(); if (was === value) return q.hear();
    if (was) kept[at].set(was, q.kept());
    q.pick(value, mark, kept[at].get(value)); q.hear(); g.paint();
  };
  B.window({ id: 'filter', title, note, color, back: first.id, gone: () => places.some(q => q.gone()), ready: box => (shelf.chosen()?.scrollIntoView({ block: 'center' }), box.body.scrollTop = 0),
    draw(body, box) {
      const q = places[at], type = q.type(), uses = k => type > 0 && M.filterUses(type, k);
      const parts = type ? { cut: q.cut(), ...(uses('res') && { res: q.res() }) } : {}, shaped = uses('shape') && q.shaped(type);
      const big = CT.response(parts, { label: name(type), color: CT.HUES.tone, open: true, keys: ['cut', 'res'], lines: true }, () => [q.type(), q.shape()]);
      if (shaped) { const was = shaped.shown; shaped.shown = live => { was?.(live); big.redraw(); }; }
      const step = (i, n) => h('button', { type: 'button', 'aria-pressed': String(i === at), 'data-k': 'filterbox.' + i, onclick: () => { at = i; box.show(); } }, h('small', null, msg('filter-place-' + (i + 1))), h('b', null, name(n)));
      const lines = l => h('div', { class: 'rg-pile sb-pile' }, l.filter(Boolean).map(e => (e.stand?.(false), e)));
      const side = h('div', { class: 'sb-side' },
        places.length > 1 && h('div', { class: 'sb-chain', role: 'group', 'aria-label': msg('filter-chain') }, step(0, places[0].type()), h('i', { 'aria-hidden': 'true' }), step(1, places[1].type())),
        h('div', { class: 'sb-big' }, big), h('p', { class: 'sb-say', 'aria-live': 'polite' }, h('b', null, name(type)), ' ', about(type)),
        type > 0 && lines([M.filterUses(type, 'cutoff') && parts.cut, parts.res, shaped, ...q.rest()]),
        places.length > 1 && places[1].type() > 0 && places[0].type() > 0 && [h('h4', null, msg('filter-between')), lines(q.between())]);
      if (shelfOf !== at) { shelfOf = at; shelf = B.tiles({ id: 'filtertype', label: msg('filter-types'), groups: families(q.off), now: () => places[at].type(), pick: choose }); body.replaceChildren(side, shelf); }
      else { body.firstChild.replaceWith(side); shelf.show(); }
    } });
}
const soundName = path => { const t = song().tracks[+path[1]], q = deep(song(), path); return path[2] === 'kit' ? g.padsOf(t)[+path[3]] : g.nice(q?.name && q.name !== 'INIT' ? q.name : t.name); };
function open(path, which = 'filter') {
  const hear = () => { if (!g.playing()) g.hearSoon(whereOf(path).track, whereOf(path).pad ?? undefined); };
  const between = () => [g.K(msg('filter-push'), path.concat('push'), { min: -24, max: 24, def: 0, mid: true, hear, up: false, format: v => U.db(v), about: msg('filter-push-about') }), g.K(msg('filter-drive'), path.concat('drive'), { max: 127, def: 0, hear, up: false })];
  show(msg('filter-title'), soundName(path), CT.HUES.tone, ['filter', 'filter2'].map(k => ({ ...ofSound(path, k), between })), which === 'filter2' ? 1 : 0);
}
const openInsert = (at, path) => show(msg('filter-title'), at.t != null ? g.nice(song().tracks[at.t].name) : '', CT.HUES.tone, [ofInsert(at, path)], 0);
const said = (type, id, go) => ({ word: name(type), label: msg('filter-choose', { now: name(type) }), id, open: go });
const kind = (path, which) => said(ofSound(path, which).type(), path.concat(which).join('.'), () => open(path, which));
const kindOfInsert = (at, path) => said(ofInsert(at, path).type(), path.concat('mode').join('.'), () => openInsert(at, path));

root.S88FilterBox = { lend, open, openInsert, kind, kindOfInsert, name, shapeName, shapeSays, get ready() { return !!g; } };
})(typeof window !== 'undefined' ? window : globalThis);
