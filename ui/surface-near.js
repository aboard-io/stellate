// WHAT CAN BE TURNED ON THE MAP ITSELF (docs/SHELLS.md, "The plan"): near enough for a finger, a channel has its mute, solo, volume,
// pan and sends in it, an effect the two settings that one reaches for first, a place without an effect a button that adds one, and
// the master its fader. Where the channel is out of
// sight, a track has its mute, solo and volume under its name. They are the controls of the rest of the page, and what they change
// goes the same way. By a press beside them, the thing itself opens. Defines window.S88SurfaceNear(g).
(function (W) {
'use strict';
const M = W.S88, P = W.S88Plain, msg = W.S88L10n.t, { h } = P, S = () => M.song, busy = (/** @type {{ type?: string } | null | undefined} */ x) => !!x && x.type !== 'OFF';
/** how high the names of the stages are that are held along the top */ const TOP = 26;
const coarse = W.matchMedia('(pointer: coarse)');
/** a row of controls, in px: a finger needs more than a mouse */ const rowOf = () => coarse.matches ? 44 : 26;
/** two knobs side by side, with their names */ const KNOBS = { w: 156, h: 88 };
/** (what stands up as a fader where there is more room would stand over the picture here) */ const ROUND = { shape: 'cap' };

/** The first change of a page under a mouse that is over it costs Chrome a frame or two, once (30 to 50 ms, whatever changes). Here
 * that would be the first controls that appear, in the middle of a zoom. So something that nobody sees comes and goes before
 * @param {PointerEvent} e */
function firstChange(e) {
  if (e.pointerType !== 'mouse') return;
  W.removeEventListener('pointermove', firstChange);
  const none = h('i', { 'aria-hidden': 'true', style: 'position:fixed;width:1px;height:1px;visibility:hidden' });
  W.setTimeout(() => document.body.append(none), 50);
  W.setTimeout(() => none.remove(), 200);
}
W.addEventListener('pointermove', firstChange, { passive: true });

W.S88SurfaceNear = g => {
const { mute, solo, volume, place, meter, midiInto, midiTo } = g.TR, { fader } = P, { toLevel, toUp, dbText, INK } = W.S88DawTracks;
const nameOf = (/** @type {number} */ t) => g.nice(S().tracks[t]?.name || '');
/** the settings of an effect that matter most, by the look that the control of each has: large ones first */
const SIZES = 'LMS';
const chief = (/** @type {object[]} */ l) => [...l].sort((a, b) => SIZES.indexOf(W.S88Controls.look(a).size) - SIZES.indexOf(W.S88Controls.look(b).size)).slice(0, 2);

// ======================================================================= what there is, and how much room it needs
/** how much of the foot of an effect's card its knobs take, of a card so large. The picture has the rest */
const footOf = (/** @type {number} */ w, /** @type {number} */ h) => w >= KNOBS.w && h >= KNOBS.h + 56 ? KNOBS.h : 0;
/** Where the name of a bus is on its card, and each of its N effects under it: one has all of the room, more stand beside each other
 * @param {{ x: number, y: number, w: number, h: number }} box @param {number} n */
function busBox({ x, y, w, h }, n) {
  const bar = h >= 120 && w >= (coarse.matches ? 204 : 160) ? rowOf() + 6 : 0;
  const top = h >= 34 ? 17 + bar : 0, gap = Math.min(4, w * .02), each = (w - gap * (n - 1)) / Math.max(1, n);
  return { top, slots: h - top < 8 || each < 8 ? [] : Array.from({ length: n }, (_, i) => ({ x: x + i * (each + gap), y: y + top, w: each, h: h - top })) };
}
/** an effect of a track or of a bus @param {{ t?: number, g?: number, slot: number }} at @param {Insert} x */
function knobs(at, x) {
  const color = at.t == null ? g.busColor(at.g) : g.color(at.t), o = { size: 'S', color };
  const { params = [], mix } = M.INSERT_TYPES.find(q => q.name === x.type) || {}, path = [...at.t == null ? ['buses', at.g] : ['tracks', at.t], 'inserts', at.slot];
  const all = params.map((q, j) => ({ ...q, j, k: q.id })).filter(q => !q.list && M.insertUses(x, q.id));
  const l = chief(all).map(q => g.paramKnob([...path, 'p', q.j], q, /fader|slider/.test(W.S88Controls.look(q).shape) ? { ...o, ...ROUND } : o));
  return l.length > 1 ? l : [...l, g.K(msg('daw-amount'), [...path, 'mix'], { ...o, def: mix ?? 100 })];
}
const row = (name, control, cls = '') => h('div', { class: 'near-row' + cls }, name && h('span', { 'aria-hidden': 'true' }, name), control);
/** A channel: as many rows as there is room for, with unused sends too when they fit. narrow: the volume has a row of its own, as on a
 * phone, where a channel is higher than it is wide */
function strip(t, n, narrow) {
  const tr = S().tracks[t], name = nameOf(t), path = ['tracks', t], sends = n >= S().buses.length + 2 ? S().buses.map((_, k) => k) : sendsOf(t);
  const keys = [mute(t, name, tr), solo(t, name, tr)];
  if (midiInto(t) >= 0) return [h('div', { class: 'near-row' + (narrow ? ' both' : '') }, keys, !narrow && midiTo(t, 'near' + t)), narrow && row('', midiTo(t, 'near' + t))];
  const loud = volume('near.lv' + t, name, [...path, 'level'], tr.level, g.color(t));
  const extra = n - 2 - sends.length, needsSend = S().buses.length > sends.length;
  const outBtn = extra > Number(needsSend) && row(msg('mixer-output'), h('button', { type: 'button', class: 'midito', 'data-k': 'near.out' + t, 'aria-haspopup': 'menu',
    'aria-label': msg('mixer-out-of', { name, to: g.ways().goesTo({ t }) }), title: msg('mixer-goes-to-short', { to: g.ways().goesTo({ t }) }),
    onclick: e => g.ways().outMenu(e.currentTarget, { t }, name) }, h('span', null, g.ways().goesTo({ t })), P.icon('down', 12)));
  const addSend = extra > 0 && needsSend && row('', h('button', { type: 'button', class: 'hb', 'data-k': 'near.sendmenu' + t,
    'aria-haspopup': 'menu', 'aria-label': msg('mixer-add-send-to', { name }), title: msg('mixer-add-send-to', { name }),
    style: { width: 'auto', paddingInline: '6px', gap: '4px', fontSize: '12px' },
    onclick: e => g.ways().sendMenu(e.currentTarget, { t }) }, P.icon('plus', 13), h('span', null, msg('mixer-send'))));
  return [
    h('div', { class: 'near-row' + (narrow ? ' both' : '') }, keys, !narrow && loud), narrow && row('', loud),
    n > 1 && row(msg('track-pan'), place('near.pn' + t, name, [...path, 'pan'], tr.pan), narrow ? ' over' : ''),
    outBtn,
    ...(n > 2 ? sends : []).map(k => row(g.busName('bus' + k), P.slider({ id: `near.send${t}.${k}`, label: msg('mixer-send-of', { name, to: g.busName('bus' + k) }),
      value: tr.sends?.[k] || 0, def: 0, max: 100, color: g.busColor(k), set: (v, id) => g.ways().send({ t }, k, v, id), done: g.paint }))),
    addSend,
    meter(t),
  ];
}
const sendsOf = t => g.ways().sentTo({ t });
const narrow = (w, high) => high > w && w < 2 * rowOf() + 76;
function rowsIn(t, w, high) {
  const R = rowOf(), slim = narrow(w, high);
  if (w < (slim ? (coarse.matches ? 104 : 66) : 2 * R + 76)) return 0;
  const n = Math.floor((high - 6) / R) - Number(slim);
  if (n < 3 || w < 128) return Math.max(0, Math.min(n, 2));
  // A track with no sends yet must still be able to reach its first bus.
  const all = 2 + S().buses.length, active = 2 + sendsOf(t).length;
  return n >= active ? Math.min(n, all + 1) : 2;
}
const head = t => {
  const tr = S().tracks[t], name = nameOf(t);
  return [h('div', { class: 'near-row' }, mute(t, name, tr), solo(t, name, tr)), h('div', { class: 'near-row' }, midiInto(t) >= 0 ? midiTo(t, 'near' + t) : volume('near.lv' + t, name, ['tracks', t, 'level'], tr.level, g.color(t)))];
};
const master = () => [fader({ id: 'near.master', label: msg('daw-master'), value: toUp(S().master), def: toUp(80), max: 100, color: INK,
  format: up => dbText(toLevel(up)), set: (up, drag) => g.set(['master'], 'MAIN')(toLevel(up), drag), done: g.paint }), meter('master')];

/** another effect, in the first place that is empty */
const add = t => {
  const label = msg('mixer-add-effect-to', { name: nameOf(t) });
  return h('button', { type: 'button', class: 'near-add', 'data-k': 'near.add' + t, 'aria-haspopup': 'menu', 'aria-label': label, title: label,
    onclick: e => g.effectMenu(e.currentTarget, { t }) }, P.icon('plus', 15));
};

/** inline controls for a bus directly on its Map card */
function busControls(i, w, high, full) {
  const b = S().buses[i], name = g.busName('bus' + i), c = g.busColor(i), R = rowOf();
  const muteBtn = h('button', { type: 'button', class: 'hb m', 'data-k': `near.bus${i}.mute`, 'aria-pressed': String(!!b.mute),
    'aria-label': msg('daw-mute-button', { name }), title: msg('daw-mute'), onclick: () => g.act('bus.mute', { g: i }) }, msg('daw-mute-short'));
  const soloBtn = h('button', { type: 'button', class: 'hb s', 'data-k': `near.bus${i}.solo`, 'aria-pressed': String(!!b.solo),
    'aria-label': msg('daw-solo-button', { name }), title: msg('daw-solo'), onclick: () => g.act('bus.solo', { g: i }) }, msg('daw-solo-short'));
  const loud = volume('near.buslv' + i, name, ['buses', i, 'level'], b.level ?? 100, c, 100);
  const outTo = g.ways().goesTo({ g: i });
  const outBtn = h('button', { type: 'button', class: 'midito', 'data-k': 'near.busout' + i, 'aria-haspopup': 'menu',
    'aria-label': msg('mixer-out-of', { name, to: outTo }), title: msg('mixer-goes-to-short', { to: outTo }),
    onclick: e => g.ways().outMenu(e.currentTarget, { g: i }, name) }, h('span', null, outTo), P.icon('down', 12));
  const canFx = (b.inserts || []).filter(busy).length < 15;
  const fxBtn = canFx && h('button', { type: 'button', class: 'hb', 'data-k': 'near.busadd' + i, 'aria-haspopup': 'menu',
    'aria-label': msg('mixer-add-effect-to', { name }), title: msg('districts-add-effect'),
    style: full ? { width: 'auto', paddingInline: '6px', gap: '4px', fontSize: '12px' } : null,
    onclick: e => g.effectMenu(e.currentTarget, { g: i }) }, P.icon('plus', 13), full && h('span', null, msg('dock-fx')));
  if (full && high >= 2 * R + 12) {
    return [
      h('div', { class: 'near-row' }, muteBtn, soloBtn, loud),
      row(msg('mixer-output'), h('div', { style: { display: 'flex', gap: '4px', flex: '1', minWidth: '0', alignItems: 'center' } }, outBtn, fxBtn)),
      high >= 3 * R + 12 && row(msg('track-pan'), place('near.buspn' + i, name, ['buses', i, 'pan'], b.pan || 0)),
      meter('bus' + i),
    ];
  }
  return [h('div', { class: 'near-row' }, muteBtn, soloBtn, loud, w >= (coarse.matches ? 270 : 240) && outBtn, fxBtn)];
}

/** the cards that are near enough now: [name, the box, what is in it, whether it stands with the names at the left] */
function cards(at, edge) {
  const out = [], seen = q => q && q.x < at.w && q.y < at.h && q.x + q.w > edge && q.y + q.h > TOP;
  S().tracks.forEach((tr, t) => {
    const channel = at.of(`t${t}.strip`), n = seen(channel) ? rowsIn(t, channel.w, channel.h) : 0;
    if (n) {
      const slim = narrow(channel.w, channel.h);
      out.push([`strip${t}.${n}${slim ? '.slim' : ''}`, channel, () => strip(t, n, slim)]);
    }
    // (its name stands in the middle of what is seen of it, and they stand under that)
    const lane = at.of('t' + t), R = rowOf(), top = lane && Math.max(0, lane.y), high = lane ? Math.min(at.h, lane.y + lane.h) - top : 0, middle = top + high / 2;
    if (!n && edge >= 2 * R + 26 && high / 2 >= 2 * R + 16) out.push(['head' + t,
      { x: Math.max(0, lane.x) + 14, y: middle + 12, w: edge - 22, h: 2 * R }, () => head(t), true]);
    const chain = at.of(`t${t}.effects`);
    // (one that plays another's instrument goes through that one's effects)
    if (!seen(chain) || midiInto(t) >= 0) return;
    const grid = M.gridOf(tr), boxes = W.S88SurfacePlan.slots(chain.w, chain.h);
    const used = new Set(grid.inserts.filter(busy).map(x => x.cell));
    const free = boxes.findIndex((/** @type {unknown} */ _, /** @type {number} */ i) => !used.has(i));
    if (free >= 0) {
      const b = boxes[free], size = Math.min(R, b.w, b.h);
      const q = { x:chain.x + b.x + (b.w-size)/2, y:chain.y + b.y + (b.h-size)/2, w:size, h:size };
      if (size >= (coarse.matches ? 44 : 24) && seen(q)) out.push([`add${t}.${free}`, q, () => [add(t)]]);
    }
    grid.inserts.forEach((x,slot) => {
      if (!busy(x) || !boxes[x.cell]) return;
      const b = boxes[x.cell], foot = footOf(b.w,b.h);
      const q = { x:chain.x+b.x, y:chain.y+b.y+b.h-foot, w:b.w, h:foot };
      if (foot && seen(q)) out.push([`fx${t}.${slot}`, q, () => knobs({ t, slot }, x)]);
    });
  });
  S().buses.forEach((b, i) => {
    const q = at.of('bus' + i), l = (b.inserts || []).map((x, slot) => ({ x, slot })).filter(e => busy(e.x));
    if (!seen(q)) return;
    const R = rowOf(), head = q.h >= 34 ? 17 : 0;
    if (!l.length && q.w >= (coarse.matches ? 172 : 112) && q.h >= head + (coarse.matches ? 2 * R + 12 : R + 6)) {
      out.push([`busstrip${i}`, { x: q.x, y: q.y + head, w: q.w, h: q.h - head }, () => busControls(i, q.w, q.h - head, true)]);
    } else if (l.length && q.w >= (coarse.matches ? 204 : 160) && q.h >= 120) {
      out.push([`bushead${i}`, { x: q.x, y: q.y + head, w: q.w, h: R + 6 }, () => busControls(i, q.w, R + 6, false)]);
    }
    busBox(q, l.length).slots.forEach((box, j) => {
      const foot = footOf(box.w, box.h), entry = l[j];
      if (foot && entry) out.push([`bus${i}.${entry.slot}`, { ...box, y: box.y + box.h - foot, h: foot }, () => knobs({ g: i, slot: entry.slot }, entry.x)]);
    });
  });
  const whole = at.of('master');
  // The timeline lanes leave the space above the signal chain free.
  const song = at.of('song'), video = at.of('video'), wholeBand = at.of('whole');
  if (S().videoLab?.tracks.length && video && video.h >= 44 && seen(video))
    out.push(['pictures', video, () => [W.S88PictureView.lanes(g.bars())]]);
  if ((song && video && whole) || (whole && wholeBand)) {
    const x = song ? song.x + song.w + 10 : Math.max(edge + 8, whole.x + whole.w - 340);
    const y = Math.max(TOP + 4, (song || wholeBand).y);
    const w = whole.x + whole.w - x, maxH = video ? video.y - y - 6 : whole.y - y - 6;
    const height = Math.min(coarse.matches ? 44 : 40, maxH);
    const rect = { x, y, w, h: height };
    if (w >= 156 && height >= (coarse.matches ? 44 : 26) && seen(rect)) out.push(['actions', rect, () => {
      const button = (id, label, run, disabled = false) => h('button', {
        type: 'button', class: 'pl-b', 'data-k': id, title: label, 'aria-label': label, disabled, onclick: run,
      }, P.icon(id === 'map.mix' ? 'pMix' : 'plus', 15), h('span', null, label));
      return [
        button('map.track', msg('track-add'), e => g.TR.addMenu(e.currentTarget)),
        button('map.mix', msg('tabs-mix'), () => W.S88Surface.app.run('place.open', { id: 'mix' })),
        button('map.bus', msg('mixer-add-bus'), () => g.act('bus.add', {}), S().buses.length >= M.MAX_BUSES),
      ];
    }]);
  }
  if (seen(whole) && whole.w >= 96 && whole.h >= 220) out.push(['master', whole, master]);
  return out;
}

// ======================================================================= put where they are
/** @type {Map<string, { el: HTMLElement, made: number, w: number, h: number }>} */ const now = new Map();
let things = null, names = null, home = null;
/** BOX: over the map. edge: where the names at the left end that are held there. True: there is more to make */
function put(box, at, edge) {
  if (home !== box) {
    home = box;
    now.clear();
    box.replaceChildren(things = h('div', { class: 'near pl' }), names = h('div', { class: 'near pl' }));
  }
  things.style.clipPath = `inset(${TOP}px 0 0 ${Math.max(0, edge)}px)`;
  names.style.clipPath = `inset(${TOP}px 0 0 0)`;
  const list = cards(at, edge), ids = new Set(list.map(q => q[0]));
  for (const [id, { el }] of now) if (!ids.has(id) && !(P.dragging && el.contains(document.activeElement))) { el.remove(); now.delete(id); }
  let late = false;
  const until = performance.now() + 4;
  for (const [id, q, make, held] of list) {
    let one = now.get(id);
    // (what a hand is on stays as it is. A song that has changed has other values, and they are made anew, a few in a frame)
    if (!one || one.made !== g.tick && !P.dragging) {
      if (late) return true;
      const cls = id.replace(/[\d.].*$/, '');
      const el = one?.el || h('div', { class: 'near-card ' + (cls === 'busstrip' ? 'strip busstrip' : cls === 'bushead' ? 'strip bushead' : cls), role: 'group', 'aria-label': labelOf(id) });
      const focus = el.contains(document.activeElement) ? document.activeElement.dataset.k : null;
      el.replaceChildren(...make().filter(Boolean));
      if (focus) [...el.querySelectorAll('[data-k]')].find(e => e.dataset.k === focus)?.focus({ preventScroll: true });
      if (!one) (held ? names : things).append(el);
      late = performance.now() > until;
      now.set(id, one = { el, w: one?.w || 0, h: one?.h || 0, made: g.tick });
    }
    const { style } = one.el;
    style.transform = `translate(${q.x}px, ${q.y}px)`;
    if (one.w !== q.w) style.width = (one.w = q.w) + 'px';
    if (one.h !== q.h) style.height = (one.h = q.h) + 'px';
  }
  return false;
}
function labelOf(id) {
  const [, kind, n, slot] = /^([a-z]+)(\d*)\.?(\d*)/.exec(id);
  if (kind === 'pictures') return msg('picture-track');
  if (kind === 'actions') return msg('tabs-mix');
  if (kind === 'master') return msg('daw-master');
  if (kind === 'busstrip' || kind === 'bushead') return g.busName('bus' + n);
  if (kind === 'bus') return g.busName('bus' + n) + ', ' + g.nice(S().buses[n].inserts[slot].type);
  return kind === 'fx' ? nameOf(n) + ', ' + g.nice(S().tracks[n].inserts[slot].type) : nameOf(n);
}
return { put, footOf, busBox };
};
})(window);
