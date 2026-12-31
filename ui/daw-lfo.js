// AN LFO'S CARD, beside the instrument that it moves (ui/daw-moving.js puts it there), and laid out as one: which of the four over it, at
// the left what it is, large, to be taken hold of (ui/kit/lfo-shape.js), with the stock shapes to begin from, and at the right its
// settings: what it moves, how it runs and its shape. An LFO that reads its shape out of a wave cube has the cube there too, with the
// point in it; the three ways of the point are settings like any other, and another LFO or an envelope can be put on them.
// Defines window.S88DawLfo(g, o): the card, for ui/daw-grid.js. o: what ui/daw-moving.js knows of the sound.
(function () {
'use strict';
const W = window, M = W.S88, D = W.S88D, P = W.S88Plain, V = W.S88Movers, Shape = W.S88LfoShape, Units = W.S88Units, msg = W.S88L10n.t, { h, icon } = P;
const BLUE = '#0b7fc4', CUBE = 13, DRAWN = 11, AXES = ['pos', 'posY', 'posZ'], LONGEST = 5000, SMALL = '(max-width: 820px), (max-height: 559px)'; // (as ui/mod-bar.css has it)
/** the shapes to begin from, in the order that they are looked for */
const STOCK = () => [[0, 'sine'], [1, 'triangle'], [2, 'up'], [3, 'down'], [4, 'square'], [10, 'rise'], [9, 'bounce'], [7, 'smooth'], [6, 'hold'], ['line', 'line'], ['steps', 'steps'], [CUBE, 'cube']];
const LINE = [[0, -100, 0], [250, 60, 40], [500, -20, 0], [750, 100, -40], [1000, -100, 40]], RUNS = ['note', 'once', 'free', 'shared'];
/** @type {Record<string, string>} */
const LFO_CUBES = { shapes: 'lfo-cube-shapes', swells: 'lfo-cube-swells', ramps: 'lfo-cube-ramps', steps: 'lfo-cube-steps', gates: 'lfo-cube-gates', walks: 'lfo-cube-walks' };
/** @type {Record<string, string>} */
const LFO_SHAPES = { sine: 'lfo-shape-sine', triangle: 'lfo-shape-triangle', up: 'lfo-shape-up', down: 'lfo-shape-down', square: 'lfo-shape-square', rise: 'lfo-shape-rise', bounce: 'lfo-shape-bounce', smooth: 'lfo-shape-smooth', hold: 'lfo-shape-hold', line: 'lfo-shape-line', steps: 'lfo-shape-steps', cube: 'lfo-shape-cube' };
/** @type {Record<string, string>} */
const LFO_RUNS = { note: 'lfo-runs-note', once: 'lfo-runs-once', free: 'lfo-runs-free', shared: 'lfo-runs-shared' };
/** @type {Record<string, string>} */
const LFO_WAYS = { peak: 'lfo-way-peak', count: 'lfo-way-count', edge: 'lfo-way-edge', curve: 'lfo-way-curve', build: 'lfo-way-build', order: 'lfo-way-order', glide: 'lfo-way-glide', rhythm: 'lfo-way-rhythm', length: 'lfo-way-length', fall: 'lfo-way-fall', walk: 'lfo-way-walk', paces: 'lfo-way-paces', steps: 'lfo-way-steps' };
const nameOfSet = (g, name) => ((name === 'LFO SHAPES' || M.SLOW[name]) ? msg(LFO_CUBES[name.slice(4).toLowerCase()] || 'lfo-cube-shapes') : g.nice(name));

W.S88DawLfo = (g, o) => {
  const { X, t, pad, run, hear, paint, routes, dst } = o, at0 = ['tracks', t, ...(pad >= 0 ? ['kit', pad] : ['patch'])];
  const fresh = W.S88Schema.def(W.S88Schema.patch.fields.lfo.item), lfo = k => ({ ...fresh, ...o.now().lfo?.[k] });
  const moves = k => routes().filter(q => q.r.src === V.LFOS[k]), used = k => routes().some(q => V.uses(q.r, V.LFOS[k]));
  if (X.lfo == null) X.lfo = Math.max(0, V.LFOS.findIndex((_, k) => used(k)));
  const i = X.lfo, l = lfo(i), path = [...at0, 'lfo', i], song = path.join('.'), cubed = l.shape === CUBE;
  let count = 0; const gesture = () => 'lfocard' + performance.now() + '.' + ++count;
  /** a command of this LFO. An older sound may not have all four: the missing one is made first, in the same step */
  const act = (id, args = {}, merge = gesture()) => { if (!o.now().lfo?.[i]) run('lfo.put', { k: i, lfo: {} }, merge); return run(id, { k: i, ...args }, merge); };
  const put = (what, merge) => act('lfo.put', { lfo: what }, merge), then = f => (...a) => { f(...a); hear(); paint(); };

  // ================================================================== the picture
  const plot = Shape.plot({ name: msg('moving-wave', { index: i + 1 }), song, lfo: () => lfo(i), bpm: () => M.song.bpm, run: (id, args, merge) => { act(id, args, merge); follow(); }, done: () => { hear(); paint(); },
    morph: () => { const at = cubed && W.S88ModLive.cube(path); return at ? Object.fromEntries(AXES.map((k, n) => [k, at[n]])) : null; },
    live: used(i) && (time => W.S88ModLive.lfo(t, pad, i, time)) });
  const sets = cubed && D.tableSets(M.song), rom = cubed && sets.find(q => q.name === l.table);
  const cube = cubed && W.S88Controls.cube({ id: song + '.cube', label: msg('daw-place-in', { name: nameOfSet(g, l.table) }), color: BLUE, set: rom, point: AXES.map(k => l[k] || 0),
    live: () => (used(i) ? W.S88ModLive.cube(path) : null), far: () => W.S88ModLive.cubeFar(path), set3: (v, id) => { put(Object.fromEntries(AXES.map((k, n) => [k, v[n]])), id); plot.redraw(); follow(); }, done: then(() => {}) });
  /** the shape that is chosen: 'line' and 'steps' are the two that a hand draws */
  const drawn = l.pts?.length ? 'line' : 'steps', now = l.shape === DRAWN ? drawn : l.shape === 5 ? 4 : l.shape === 8 ? 'steps' : l.shape === 12 ? 6 : l.shape;
  function choose(id) {
    if (id === now && ![5, 8, 12].includes(l.shape)) return;
    const merge = gesture();
    // (a drawing goes on from the shape that was there, or is as it was left)
    if (id === 'line') put({ shape: DRAWN, pts: l.pts?.length ? l.pts : D.lfoPoints(l) || LINE }, merge);
    else if (id === 'steps') { const from = Array.from({ length: 16 }, (_, k) => Math.round((D.lfoPoints(l) || l.shape === CUBE ? M.lfoShapeAt(l.shape, (k + 0.5) / 16, { ...l, glide: 0, skew: 0 }) : Math.sin(k * 2.4)) * 100)); put({ shape: DRAWN, pts: [], steps: l.steps?.length && l.shape !== DRAWN ? l.steps : from }, merge); }
    else if (id === CUBE) put({ shape: CUBE, ...(l.table === 'LFO SHAPES' && { table: 'LFO SWELLS', pos: 40, posY: 30, posZ: 40 }) }, merge);
    else act('lfo.shape', { value: id }, merge);
  }
  const art = id => {
    if (id === CUBE) return h('span', { html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.500"/></svg>' }).firstChild;
    return Shape.tile(id === 'line' ? { shape: DRAWN, pts: l.pts?.length ? l.pts : LINE } : id === 'steps' ? { shape: DRAWN, steps: [-60, 40, -20, 90, 10, -80, 60, -40] } : { shape: id });
  };
  const stock = h('div', { class: 'lf-stock', role: 'radiogroup', 'aria-label': msg('moves-shape') }, STOCK().map(([id, name]) => h('button', { type: 'button', class: 'pl-b' + (id === CUBE ? ' cube' : ''), role: 'radio', 'aria-checked': String(id === now), 'data-k': 'lfoshape.' + id, 'aria-label': msg(LFO_SHAPES[name] || 'lfo-shape-sine'), title: msg(LFO_SHAPES[name] || 'lfo-shape-sine'), onclick: then(() => choose(id)) }, art(id))));
  const near = !matchMedia(SMALL).matches && [...document.querySelectorAll('.dockhead .mvbar')].some(e => e.getClientRects().length);
  const picture = () => h('div', { class: 'lf' + (cubed ? ' cubed' : ''), style: { overflow: 'hidden' } }, !near && stock, cube && h('div', { class: 'lf-cube' }, cube), plot.el);

  // ================================================================== the settings
  /** one as a line. Its place in the song is its id, so a controller can be taught to move it, and another LFO can be put on it */
  const line = (k, label, more = {}) => W.S88Controls.control({ id: [...path, k].join('.'), k, label, value: l[k] ?? 0, min: 0, max: 100, def: fresh[k] ?? 0, color: BLUE, set: (v, m) => { more.does ? more.does(v, m) : act('lfo.' + k, { value: v }, m); plot.redraw(); cube?.to(AXES.map(q => lfo(i)[q] || 0)); }, done: () => { hear(); paint(); }, ...more });
  const list = (label, k, names, at, go) => h('label', { class: 'fld' }, h('select', { class: 'pl-pick', 'aria-label': label, 'data-k': [...path, k].join('.'), onchange: e => then(go)(e.target.selectedIndex) }, names.map((x, n) => h('option', { selected: n === at }, x))), h('b', null, label));
  const ms = v => Units.ms(v), runs = RUNS.filter(q => q !== 'shared' || pad < 0);
  const time = [
    list(msg('lfo-runs'), 'runs', runs.map(q => msg(LFO_RUNS[q] || 'lfo-runs-note')), runs.indexOf(W.S88App.lfoRuns(l)), n => act('lfo.runs', { how: runs[n] })),
    list(msg('moves-in-time'), 'div', M.LFO_DIVS.map((d, n) => (n ? Shape.speed({ div: n }) : msg('mixer-off'))), l.div || 0, n => act('lfo.sync', { value: n })),
    !l.div && line('rate', msg('lfo-rate'), { min: Math.min(0, l.rate), max: 127, step: 0.1, format: v => Shape.hz(0.02 * 2 ** (v / 127 * 12)) }),
    line('phase', msg('lfo-phase'), { icon: 'triangle', max: 360, format: v => Units.degrees(v) }),
    line('wait', msg('lfo-wait'), { max: LONGEST, step: 10, format: ms }), line('delay', msg('lfo-fade'), { max: LONGEST, step: 10, format: ms })];
  const ways = M.SLOW[l.table]?.[0], dims = rom?.dims || [1, 1, 1];
  const cubes = cubed && [...new Set([...sets.map(q => q.name), l.table])];
  const wave = [
    ...(cubed ? [list(msg('moves-which-cube'), 'table', cubes.map(n => nameOfSet(g, n)), cubes.indexOf(l.table), n => put({ table: cubes[n], shape: CUBE })),
      ...AXES.map((k, n) => dims[n] > 1 && line(k, ways ? msg('lfo-way', { axis: 'XYZ'[n] || '', name: msg(LFO_WAYS[ways[n]?.toLowerCase() || ''] || 'lfo-way-peak') }) : 'XYZ'[n], { max: 127, does: (v, m) => put({ [k]: v }, m), format: v => Units.percent(v / 1.27) }))] : []),
    line('skew', msg('lfo-skew'), { icon: 'diamond', min: -100, mid: true }), line('glide', msg('lfo-smooth'), { icon: 'triangleDown' }),
    h('div', { class: 'fld' }, h('button', { type: 'button', class: 'sw', role: 'switch', 'aria-checked': String(!!l.uni), 'aria-label': msg('moves-only-up'), 'data-k': [...path, 'uni'].join('.'), onclick: then(() => act('lfo.uni')) }, h('i')), h('b', null, msg('moves-only-up')))];
  /** what a hand on the picture or the cube sets is seen on its line */
  function follow() { const q = lfo(i); for (const e of [...time, ...wave, deep]) if (e?.sees) e.sees(q[e.dataset.k.split('.').pop()] ?? 0); }
  const wire = e => o.targets(e.currentTarget, '', d => { run('mod.wire', { src: 'LFO ' + (i + 1), dst: d, amt: V.first(d), lfo: {} }); hear(); paint(); });
  const deep = line('depth', msg('lfo-depth')), to = [deep, ...moves(i).map(o.reach), h('button', { type: 'button', class: 'pl-b', 'data-k': 'lfoto', 'aria-haspopup': 'menu', disabled: routes().length >= M.MAX_ROUTES, onclick: wire }, icon('plus', 13), h('span', null, msg('moving-add')))];

  // ================================================================== which of the four: its wave and its number. It is dragged from here too
  const drag = W.S88ModDrag(g), tabs = h('div', { class: 'lf-tabs', role: 'tablist', 'aria-label': msg('moving-lfos') }, V.LFOS.map((src, k) => {
    const name = msg('moving-wave', { index: k + 1 }), what = moves(k).map(q => dst(q.r.dst)).join(', '), open = () => { if (X.lfo === k) return; X.lfo = k; paint(); };
    const e = h('button', { type: 'button', class: 'mvchip lfo' + (used(k) ? '' : ' idle'), role: 'tab', 'aria-selected': String(k === i), 'data-held': '', 'data-k': 'lfo' + k, 'aria-label': what ? msg('moving-from-to', { source: name, target: what }) : name, title: what || null }, Shape.tile({ ...lfo(k), phase: 0 }), h('span', null, String(k + 1)));
    drag.grab(e, src, open);
    e.addEventListener('click', ev => { if (!ev.detail) open(); });
    e.addEventListener('keydown', ev => { const by = { ArrowRight: 1, ArrowLeft: -1 }[ev.key]; if (!by) return; ev.preventDefault(); ev.stopPropagation(); X.lfo = (k + by + 4) % 4; paint(); document.querySelector(`[data-k=lfo${X.lfo}]`)?.focus(); });
    return e;
  }));
  return { id: 'lfos' + t, name: msg('moving-lfos'), title: near ? stock : tabs, all: true, cls: 'lfocard',
    actsW: g.U.modOpen ? 44 : 0,
    acts: g.U.modOpen ? [h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'lfo.close', 'aria-label': msg('dock-close'), title: msg('dock-close'), style: { position: 'relative', zIndex: '2' }, onclick: () => { g.U.modOpen = null; paint(); } }, icon('close', 14))] : [],
    sections: [{ body: picture, w: cubed && near ? [3, 5, 8] : [2, 4, 6], fits: true },
    { name: msg('moving-what-it-moves'), list: to }, { name: msg('lfo-time'), list: time.filter(Boolean) }, { name: msg('moves-shape'), list: wave.filter(Boolean) }] };
};
})();
