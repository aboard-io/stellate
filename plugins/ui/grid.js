// SPDX-License-Identifier: MIT
// The app's effects board (ui/daw-effects.js) over the plug-in's own fifteen slots. What the board asks for by command is done here, on the
// song that the shell keeps: places and joins by the same rules as the app's (M.gridEdit). A control the host has an address for is turned
// there; the rest goes to the shell in the song.
(function (win) {
'use strict';
/** @param {Window} w @returns {w is Window & PlugWindow} */
function ready(w) { return 'S88PluginInsert' in w; }
if (!ready(win)) throw Error('Missing S88PluginInsert');
const W = win, M = W.S88, V = W.S88PluginMoves, api = W.S88Face, { h } = W.S88Plain;
const MOST = 15, EVERY = 90;
/** @type {PlugOpenPage} */
let page;
const track = () => page.song.tracks[0];
const grid = () => M.gridOf(track());

// ---- the host's addresses: which parameter is which control of which slot. A slot keeps its number when it moves
/** @type {Map<string, number>} */
const places = new Map();
const nameOf = (/** @type {PlugParam} */ q) => ((q.slot ?? -1) >= 0 ? String(q.slot) : String(q.key).split('.').pop());
const slotOf = (/** @type {PlugParam} */ q) => Number(q.sets[0]?.path[3]);
/** how this effect reads that address: a deck's has its own range @param {PlugInsert} x @param {number} i */
const readAs = (x, i) => { const q = page.param(i); return ((q.slot ?? -1) >= 0 && page.about.sheet.effects?.[x.type]?.find(e => e.slot === q.slot)) || q; };
/** the parameter that turns K of X, or -1: most of a lab's controls have none (sheet.effects lists those that do), and a slot has addresses that only a deck uses
 * @param {PlugInsert} x @param {string | number} k */
function address(x, k) {
  const i = places.get(x.slotId + ':' + k) ?? -1;
  if (i < 0 || k === 'mix' || k === 'on') return i;
  return page.about.sheet.effects?.[x.type]?.some(e => e.slot === Number(k)) ? i : -1;
}
/** the song has parameter I where the host has it */
function follow(/** @type {number} */ i) {
  const q = page.param(i), x = track().inserts.find(x => x.slotId === slotOf(q)), k = nameOf(q);
  if (!x || k == null || address(x, k) !== i) return;
  const as = readAs(x, i), move = as.sets[0], v = Number(page.p[i]);
  if (k === 'on') { x.on = Number(v >= .5); return; }
  const now = k === 'mix' ? x.mix : x.p[Number(k)];
  if (!move || now == null || Math.abs(V.where(as, move, now) - v) < 1e-6) return;
  const to = Number(V.value(as, move, v));
  if (k === 'mix') x.mix = to; else x.p[Number(k)] = to;
}

// ---- what has no address goes with the whole song. The shell answers with the song it made of it, so what a hand did meanwhile is kept
/** @type {Map<string, [number, string | number, unknown]>} */
const later = new Map();
/** @type {ReturnType<typeof setTimeout> | null} */
let waiting = null;
function send() {
  if (waiting != null) clearTimeout(waiting);
  waiting = null; later.clear();
  page.replace(page.song, {});
}
/** @param {PlugInsert} x @param {string | number} k @param {unknown} v */
function write(x, k, v) { if (typeof k === 'number') x.p[k] = Number(v); else Reflect.set(x, k, v); }
/** @param {PlugInsert} x @param {string | number} k @param {unknown} v */
function keep(x, k, v) {
  write(x, k, v); later.set(x.slotId + ':' + k, [Number(x.slotId), k, v]);
  waiting ??= setTimeout(send, EVERY);
}
/** @param {PlugInsert} x @param {string | number} k @param {number} v */
function turn(x, k, v) {
  const i = address(x, k), as = i < 0 ? null : readAs(x, i), move = as?.sets[0];
  if (as && move) page.turn(i, V.where(as, move, v)); else keep(x, k, v);
}

// ---- the board's commands
/** the grid that a command would leave, or why not
 * @param {string} id @param {PlugGridArgs} a @returns {{ why: string, grid: PlugGrid }} */
function edit(id, a) {
  const g = grid(), x = g.inserts[a.slot ?? -1];
  let why = '';
  if (id === 'grid.put') why = g.inserts.filter(x => x.type !== 'OFF').length >= MOST ? 'The grid holds 15 effects.'
    : !M.LABS[a.type ?? ''] && a.type !== 'LOOPLAB' ? 'Choose an effect.' : M.gridEdit(g, 'put', { cell: a.cell, insert: M.insert({ type: a.type }) });
  else if (id === 'grid.move') why = M.gridEdit(g, 'move', a);
  else if (id === 'grid.join') why = M.gridEdit(g, 'join', a);
  else if (id === 'grid.load') {
    let parsed;
    try { parsed = JSON.parse(String(a.data)); } catch { return { why: 'Invalid grid data.', grid: g }; }
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.inserts)) return { why: 'Invalid grid data.', grid: g };
    Object.assign(g, parsed);
  }
  else if (!x) why = 'No insert in that slot';
  else if (id === 'insert.remove') { g.inserts.splice(g.inserts.indexOf(x), 1); Object.assign(g, M.gridOf(g)); }
  else if (id === 'insert.reset') g.inserts[Number(a.slot)] = { ...M.insert({ type: x.type }), on: x.on, cell: x.cell, slotId: x.slotId };
  else why = 'That is not in this plug-in.';
  return { why: why || M.gridError(g), grid: g };
}
/** @param {PlugGrid} g */
function put(g) {
  const tr = track(), taken = new Set(g.inserts.map(x => x.slotId));
  for (const x of g.inserts) if (x.slotId == null) { let id = 0; while (taken.has(id)) ++id; taken.add(id); x.slotId = id; }
  // (the shell keeps one slot at least: an empty grid is one that is off, and the sound goes straight through)
  const [first = { ...M.insert({ type: 'OFF' }), slotId: 0 }, ...rest] = g.inserts;
  tr.inserts = [first, ...rest];
  if (tr.inserts.some(x => x.type !== 'OFF')) tr.joins = g.joins; else delete tr.joins;
  send(); drawn = ''; dirty = true;
}
/** these turn what is there, and leave the grid as it is */
const DIRECT = ['insert.param', 'insert.mix', 'insert.bypass', 'insert.row', 'insert.send', 'insert.lab'];
const SETS = ['send', 'hears', 'threshold', 'length', 'pattern', 'sendSteps'];
/** @param {string} id @param {PlugGridArgs} a @returns {boolean} */
function exec(id, a) {
  const x = track().inserts[a.slot ?? -1];
  if (DIRECT.includes(id) && x) {
    if (id === 'insert.param' && a.k != null) { turn(x, a.k, Number(a.value)); return true; }
    if (id === 'insert.mix') { turn(x, 'mix', Number(a.value)); return true; }
    if (id === 'insert.bypass') { turn(x, 'on', 1 - x.on); drawn = ''; return true; }
    if (id === 'insert.row' && a.k != null) { const rows = M.rowsOf(x); rows[a.k] = Number(a.value); keep(x, 'rows', rows); return true; }
    if (id === 'insert.send') { for (const k of SETS) { const v = Reflect.get(a, k); if (v != null) keep(x, k, v); } return true; }
    if (id === 'insert.lab') {
      a.p?.forEach((v, k) => { if (v !== x.p[k]) turn(x, k, v); });
      if (a.mix != null) turn(x, 'mix', a.mix);
      if (a.on != null) turn(x, 'on', a.on);
      for (const k of /** @type {const} */ (['rows', 'labClock'])) if (a[k]) keep(x, k, a[k]);
      if (a.recall) keep(x, 'labRecall', (x.labRecall || 0) + 1);
      return true;
    }
  }
  const { why, grid: g } = edit(id, a);
  if (why) { say(why); return false; }
  put(g);
  return true;
}
const whyNot = (/** @type {string} */ id, /** @type {PlugGridArgs} */ a) => (DIRECT.includes(id) && track().inserts[a.slot ?? -1] ? '' : edit(id, a).why);
W.S88PluginInsert.commands({ exec, can: (id, a) => !whyNot(id, a), whyNot });

// ---- the page: the board, and over it the face of the effect that is open
const board = h('div', { class: 'pg-board' }), open = h('div', { class: 'pg-open' }), told = h('p', { class: 'pg-say', role: 'status' });
let dirty = false, drew = false, drawn = '', quiet = 0, settles = 0;
/** @param {string} text */
function say(text) { told.textContent = text; quiet = performance.now() + 4000; }
const nice = (/** @type {string} */ s) => s.charAt(0) + s.slice(1).toLowerCase();
/** what one effect's picture and face ask for. It is found by its number, which stays as the grid changes
 * @param {{ slot: number }} at @param {string} color */
function fxHost(at, color) {
  const id = track().inserts[at.slot]?.slotId, slot = () => track().inserts.findIndex(x => x.slotId === id);
  return { ...W.S88PluginInsert.measures(), single: true, id: 'tracks.0.inserts.' + id, get at() { return { t: 0, slot: slot() }; }, color, nice, sheet: page.about.sheet.faces?.[track().inserts[at.slot]?.type || ''], song: () => page.song,
    get: () => track().inserts[slot()], paint: () => { dirty = true; },
    run: (/** @type {string} */ command, /** @type {object} */ args) => exec(command, { ...args, slot: slot() }) };
}
const g = { color: () => page.about.accent, busColor: () => page.about.accent, nice, say, fxHost, fxName: (/** @type {PlugInsert | undefined} */ x) => nice(x?.type || ''),
  act: exec, paint: () => { dirty = true; }, enter() { /* (one page: there is nowhere else to go) */ } };
const held = new Set();
/** drawn anew when an effect or a join has changed; a control that moved is only shown */
function draw() {
  // (under a hand the board stays as it is: it holds what is being dragged)
  if (held.size) { W.S88FxFace.follow(); return; }
  drew = true;
  const tr = track(), now = JSON.stringify([tr.inserts.map(x => [x.slotId, x.type, x.cell, x.on]), tr.joins]);
  if (now !== drawn) {
    drawn = now;
    board.replaceChildren(W.S88DawEffects.card(g, { t: 0 }, page.about.name).el);
  } else tr.inserts.forEach(x => {
    const tile = board.querySelector(`[data-cell="${x.cell}"]`), pic = tile?.querySelector('.fs'), mix = tile?.querySelector('.lg-mix');
    if (pic && 'show' in pic && typeof pic.show === 'function') pic.show();
    if (mix) { mix.textContent = W.S88Units.percent(Math.round(x.mix)); mix.toggleAttribute('data-dry', Math.round(x.mix) === 0); }
    settles = performance.now() + 200;
  });
  W.S88FxFace.follow();
}
/** the preset that each effect is at, on its card. To know it is to compare the whole bank, so it waits until the controls are still */
function named() {
  track().inserts.forEach((x, slot) => {
    const b = board.querySelector(`[data-cell="${x.cell}"] .lg-sound`), word = b?.firstElementChild;
    const now = word && (W.S88Labs.sounds(fxHost({ slot }, page.about.accent))?.now?.label || W.S88L10n.t('fxface-preset'));
    if (!b || !word || !now || word.textContent === now) return;
    b.setAttribute('aria-label', [...(b.getAttribute('aria-label') || '').split(' · ').slice(0, 2), now].join(' · '));
    word.textContent = now;
  });
}
win.addEventListener('pointerdown', e => { if ('pointerId' in e && typeof e.pointerId === 'number') held.add(e.pointerId); }, true);
for (const name of ['pointerup', 'pointercancel']) win.addEventListener(name, e => { if ('pointerId' in e && typeof e.pointerId === 'number') held.delete(e.pointerId); }, true);
win.addEventListener('blur', () => { held.clear(); });

api.moved = i => { follow(i); dirty = true; };
api.opened = () => {
  if (!page) return;
  const tr = track();
  tr.inserts.forEach((x, i) => { x.slotId ??= i; });
  Object.assign(tr, { inserts: M.gridOf(tr).inserts, joins: M.gridOf(tr).joins });
  page.p.forEach((_, i) => follow(i));
  for (const [id, k, v] of later.values()) { const x = tr.inserts.find(x => x.slotId === id); if (x) write(x, k, v); }
  M.song = page.song; dirty = true;
};
api.measured = o => W.S88PluginInsert.measured(o, o.rows || []);
api.tick = now => {
  if (quiet && now > quiet) { quiet = 0; told.textContent = ''; }
  board.inert = !!open.firstChild;
  if (dirty) { drew = false; draw(); dirty = !drew; }
  if (settles && now > settles && !held.size) { settles = 0; named(); }
};
api.mount = async (el, p) => {
  page = p;
  await W.S88Icons.ready();
  p.about.params.forEach((q, i) => places.set(slotOf(q) + ':' + nameOf(q), i));
  W.S88PluginInsert.setup(p, say);
  W.S88FxFace.inside = () => open;
  api.opened?.();
  el.classList.add('pl', 'pg');
  el.replaceChildren(board, open, told);
  draw();
};
})(window);
