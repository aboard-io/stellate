// THE RACK WITH NO PAGE, and a hand to work it. Where a jack, a knob or a module is comes from the case's own geometry (ui/os/core/rack-case.js),
// what a press on a jack comes to from the cable's own rules (ui/os/core/racks.js), what the drawer finds from its own search: the page
// (ui/rack-studio.js, ui/rack-case.js) asks the same functions. Only the windows are written here: the desk's of 1440 by 900 and the phone's
// of 390 by 844, as their styles have them.
//   const d = await rack(); await d.begin(); await d.add('LADDER'); d.cable('OSCILLATOR SAW', 'LADDER IN'); d.turn('LADDER CUTOFF', 2)
'use strict';
const { begin } = require('./session.cjs');
/** how far a knob's hand goes: the page's */ const dials = () => window.S88HwControls || (require('../../ui/hw-controls.js'), window.S88HwControls);
const SCREENS = {
  desk: { high: 900, view: { x: 12, y: 52, w: 1084, h: 760 }, drawer: { x: 1108, y: 52, w: 320, h: 760 }, touch: false },
  phone: { high: 844, view: { x: 6, y: 52, w: 378, h: 340 }, drawer: { x: 6, y: 400, w: 378, h: 330 }, touch: true },
};
const HEAD = 96, CARD = 190, RAIL = 26, GRIP = 12; // (the drawer's field and shelves; a card; what a row has beside its panels; a module's title)

/** @param {{ screen?: 'desk' | 'phone', H?: any }} [o] H: a headless app that runs already (a test's) */
async function rack({ screen = 'desk', H } = {}) {
  const b = H ? { H, C: window.S88C, M: window.S88, song: () => window.S88.song } : await begin(), { C, M } = b;
  const A = window.S88App, R = window.S88Racks, K = window.S88RackCase, { view, drawer, touch, high } = SCREENS[screen];
  const hand = C.hand, state = { t: 0, x: 0, y: 0, q: '', list: 0, held: null, sel: '', knob: null, offers: 0, blank: 0 };
  hand.clear();
  const here = () => window.S88RackTracks.rackOf(b.song(), state.t), graph = () => here()?.e.graph, faces = () => K.faces(graph());
  const run = (id, args = {}) => { M.song.tracks.length && (A.U.track = state.t); return C.exec(id, args, { confirmed: true, at: { track: state.t } }); };
  /** what the app offers after a step, and whether it has anything to say of a rack @param {any} v */
  const after = v => { const l = C.help.next({ most: 3 }); ++state.offers; if (!l.some(h => /^rack\./.test(h.command))) ++state.blank; return v; };

  // ---- where things are
  const typeOf = id => graph().nodes.find(n => n.id === id)?.type, dial = (m, k) => R.dial(k, typeOf(k.node), m.name);
  const wide = () => graph().case.hp * K.HP, scale = () => Math.max(0.8, Math.min(1, (view.w - 4) / wide()));
  const spots = m => { const L = K.panel(m, k => dial(m, k)), out = L.cells.map(c => ({ part: c.part, x: c.x + c.w / 2, y: c.y + c.h / 2 }));
    for (const t of L.tables) for (const r of t.rows) r.cells.forEach((p, i) => { if (p) out.push({ part: p, x: t.x + t.gutter + t.cw * (i + 0.5), y: t.y + r.y + r.h / 2 }); });
    return out; };
  /** a jack or a knob by the names on the panels: 'VCA IN 1'. DIR: which, where an input and an output have one name @param {string} name @param {string} [dir] */
  function part(name, dir) {
    const m = faces().modules.filter(x => name.startsWith(x.name + ' ')).sort((x, y) => y.name.length - x.name.length)[0], own = m && name.slice(m.name.length + 1); if (!m) return null;
    const jack = m.jacks.find(j => j.name === own && (!dir || j.dir === dir)), knob = m.knobs.find(k => k.name === own); return jack || knob ? { module: m, jack, knob } : null;
  }
  function point(place) {
    if (place.up != null) { const { up, ...at } = place, p = point(at); state.up = up; return p && { x: p.x, y: Math.max(0, Math.min(view.h, p.y - up)) }; } // (a knob's drag goes on over the bar and the keys)
    const g = graph(); if (!g) return null;
    const p = place.module ? null : part(place.jack || place.knob, place.dir), name = place.module || p?.module.name, at = K.places(g).list.find(m => m.name === name); if (!at) return null;
    let x = GRIP * 2, y = GRIP;
    if (p) { const c = spots(p.module).find(q => q.part.jack ? q.part.jack.name === p.jack?.name && q.part.jack.dir === p.jack?.dir : q.part.knob === p.knob || q.part.knob?.name === p.knob?.name); if (!c) return null; x = c.x; y = c.y; }
    const k = scale(); return { x: (at.x * K.HP + x) * k - state.x, y: (at.row * (K.H + RAIL) + y) * k - state.y };
  }
  const nearest = p => { let best = null, d = 16; for (const m of faces().modules) for (const j of m.jacks) { const q = point({ jack: `${m.name} ${j.name}`, dir: j.dir }), l = q && Math.hypot(q.x - p.x, q.y - p.y); if (l < d) { d = l; best = { module: m.name, jack: j }; } } return best; };
  const knobAt = p => { for (const m of faces().modules) for (const k of m.knobs) { const q = point({ knob: `${m.name} ${k.name}` }); if (q && Math.hypot(q.x - p.x, q.y - p.y) < 14) return { m, k }; } return null; };
  /** a cable in hand let go on a jack, or in the air: the page's patch() and drop() */
  const letGo = end => {
    const held = state.held; state.held = null; const p = end && R.plug(R.rackOf(graph()), held, end);
    if (p?.args) run('rack.wire', p.args); else if (!end && held.lifted) run('rack.unwire', { cords: [held.lifted] });
    state.why = p?.why || '';
  };
  let from = null, moved = false;
  hand.put('case', {
    box: () => view, point, place: p => { const j = nearest(p), k = !j && knobAt(p); return j ? { jack: `${j.module} ${j.jack.name}`, dir: j.jack.dir } : k ? { knob: `${k.m.name} ${k.k.name}` } : {}; },
    down(e) {
      from = e; moved = false; const j = nearest(e);
      if (j && state.held) { letGo(j); from = null; return; }
      if (j) { state.held = R.grab(R.rackOf(graph()), j); return; }
      const k = knobAt(e); if (k) state.knob = k; else { const m = faces().modules.find(q => { const at = point({ module: q.name }); return Math.abs(at.y - e.y) < GRIP && Math.abs(at.x - e.x) < GRIP * 2; }); if (m) { state.sel = m.name; A.U.rackSel = m.name; } }
    },
    move(e) { if (from && Math.hypot(e.x - from.x, e.y - from.y) > 5) moved = true; },
    up(e) {
      if (state.knob) { const { m, k } = state.knob, d = dial(m, k), W = dials(), u = W.normFor(k.value * d.scale, d.min, d.max, d.curve) + state.up / 160; state.knob = null;
        if (moved) run('rack.param', { node: k.node, name: k.param, value: W.valueAt(Math.max(0, Math.min(1, u)), d.min, d.max, d.curve) / d.scale, even: true }); }
      else if (state.held && moved && from) letGo(nearest(e));
      from = null;
    },
    scroll(x, y) { const k = scale(); state.x = Math.max(0, Math.min(wide() * k - view.w, state.x + x)); state.y = Math.max(0, Math.min(graph().case.rows * (K.H + RAIL) * k - view.h, state.y + y)); },
  });
  const found = () => K.seek(K.shelves(graph(), { all: A.splModules, song: b.song() }), state.q);
  hand.put('drawer', {
    box: () => ({ ...drawer, y: drawer.y + HEAD, h: drawer.h - HEAD }), place: p => found()[(Math.floor((p.y + state.list) / CARD) * 2) + (p.x > drawer.w / 2 ? 1 : 0)]?.d.title,
    point: ({ card }) => { const i = found().findIndex(f => K.titleOf(f.d) === card); return i < 0 ? null : { x: drawer.w * (i % 2 ? 0.75 : 0.25), y: Math.floor(i / 2) * CARD + CARD / 3 - state.list }; },
    down(e) { const f = found()[(Math.floor((e.y + state.list) / CARD) * 2) + (e.x > drawer.w / 2 ? 1 : 0)]; if (f) state.wait = add(f.d); },
    scroll(_, y) { state.list = Math.max(0, state.list + y); },
  });
  const add = async def => { const had = new Set(graph().nodes.map(n => n.mod)); const held = state.held, put = held ? R.along(R.rackOf(graph()), held) : state.swap ? { instead: state.swap } : {}; state.held = null; state.swap = ''; await run('rack.module', { def, ...put }); const m = graph().nodes.find(n => n.mod && !had.has(n.mod)); if (m) { state.sel = m.mod; A.U.rackSel = m.mod; } return m?.mod || ''; };

  // ---- what somebody does
  const key = (keys, f = () => {}) => hand.saw({ hand: 'key', on: 'keyboard', by: keys }, f), keysOf = touch ? { touch: true } : undefined;
  const button = (name, x, y, does) => { hand.put(name, { box: () => ({ x, y, w: 44, h: 36 }), down: () => { state.wait = does?.(); } }); return hand.press(name, undefined, keysOf); };
  const place = (name, dir) => ({ jack: name, ...(dir && { dir }) }), seen = q => { const p = point(q); return p && p.x >= 0 && p.y >= 0 && p.x <= view.w && p.y <= view.h; };
  const d = {
    ...b, hand, state, run, graph, part, button, key, screen,
    /** an empty case on a track of its own @param {number} [size] */
    async begin(size = 2) {
      await run('track.add', { mode: 0 }); state.t = b.song().tracks.length - 1; A.U.track = state.t; hand.clear();
      button('Suitcase', 420, 400, async () => { await run('op.modular', { k: 0, name: 'eurorack-empty' }); await run('rack.case', { size: K.CASES[size] }); }); await state.wait; return after(true);
    },
    /** the cable in an input is taken by its plug, and kept in hand: the next module goes into it */
    lift(z) { const f = place(z, 'in'); hand.reach('case', f); hand.press('case', f, keysOf); },
    /** the cable of an output, the same */
    take(a) { const f = place(a, 'out'); hand.reach('case', f); hand.press('case', f, keysOf); },
    /** the next module takes the place of this one */
    swap(name) { hand.reach('case', { module: name }); hand.press('case', { module: name }, keysOf); button('Swap', view.x + 340, 8, () => { state.swap = name; state.typing = true; }); },
    /** a module, by its name in the drawer. Its name in the rack comes back */
    async add(name) {
      // (the words are written, and Enter puts in the first they find; when that is another, the card is pressed)
      if (!state.typing) button('Find a module', drawer.x + 100, drawer.y + 6);
      state.q = name.toLowerCase(); state.list = 0; const first = found()[0], sure = first && K.titleOf(first.d) === name; state.wait = null;
      key('type ' + state.q + (sure ? ', Enter' : ''), () => { if (sure) state.wait = add(first.d); });
      if (!sure) { hand.reach('drawer', { card: name }); const l = hand.press('drawer', { card: name }, keysOf); if (!l.ok) throw Error(name + ': ' + l.why); }
      state.typing = false;
      return after(await state.wait);
    },
    /** a cable from an output into an input: one drag where both are in sight, else a press, the way there, and a press */
    cable(a, z) {
      const f = place(a, 'out'), t = place(z, 'in'); if (!point(f) || !point(t)) throw Error(`There is no ${point(f) ? z : a}`);
      if (!seen(f)) hand.reach('case', f);
      if (seen(t)) hand.drag('case', f, t, keysOf); else { hand.press('case', f, keysOf); hand.reach('case', t); hand.press('case', t, keysOf); }
      return after(!state.why);
    },
    /** the plug in an input pulled out: into the air, or into another input */
    pull(z, to) {
      const f = place(z, 'in'), air = { module: part(z, 'in').module.name }; hand.reach('case', f); const t = to ? place(to, 'in') : air;
      if (!to && !seen(air)) hand.reach('case', air);
      if (seen(t) && seen(f)) hand.drag('case', f, t, keysOf); else { hand.reach('case', f); hand.press('case', f, keysOf); hand.reach('case', t); hand.press('case', t, keysOf); }
      return after(true);
    },
    /** a knob turned to a number of its panel: its whole way is 160 px, so a long turn takes more than one drag */
    turn(name, to) {
      const at = { knob: name }; hand.reach('case', at);
      for (let i = 0; i < 4; ++i) {
        const { module: m, knob: k } = part(name), q = dial(m, k), W = dials(), n = v => W.normFor(v, q.min, q.max, q.curve), by = Math.round((n(to) - n(k.value * q.scale)) * 160); if (Math.abs(by) < 2) break;
        const p = point(at), up = Math.max(p.y + view.y - high, Math.min(p.y + view.y, by)); hand.drag('case', at, { ...at, up }, keysOf); if (up === by) break;
      }
      return after(true);
    },
    remove(name) { hand.reach('case', { module: name }); hand.press('case', { module: name }, keysOf); button('Remove', view.x + 300, 8, () => run('rack.remove', { name })); return after(true); },
    undo: () => after(key('cmd+z', () => run('edit.undo'))),
    /** a key held, and what is heard @returns {{ peak: number, moves: number }} */
    listen(secs = 1) { const h = R.hear(graph(), { secs }) || { peak: 0, moves: 0 }; hand.saw({ hand: 'listen', on: 'keys', at: `${h.peak.toFixed(2)} loud, moves ${h.moves.toFixed(2)}` }, () => {}); state.offer = h.peak < 0.01 ? A.rackWhy(state.t) : null; return h; },
    /** what the words after a silent key offer @returns {boolean} */
    mend() { const o = state.offer; if (!o?.mend) return false; button('Mend', view.x + 260, view.y + view.h - 30, () => run(o.mend[0], o.mend[1])); after(true); return true; },
    /** the cables, by the names on the panels */ cables: () => R.rackOf(graph()).cables.map(c => `${c.a} ${c.from.name} > ${c.b} ${c.to.name}`),
    knob: name => { const { module: m, knob: k } = part(name); return k.value * dial(m, k).scale; },
    /** how it went */
    weigh() {
      const l = hand.log, f = hand.friction(l.filter(m => m.hand !== 'listen'));
      return { motions: f.motions, idle: f.idle, refused: f.refused, switches: f.between, scrolls: f.scrolls, travel: f.travel, listens: l.length - f.motions, 'no help': `${state.blank} of ${state.offers}` };
    },
  };
  return d;
}
module.exports = { rack };
