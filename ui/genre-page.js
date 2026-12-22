// The page of one genre (#/open/genre/house): its script and the pictures of it, side by side. A change to a picture is
// written in the script (genre-spl.js put), and the script, run, draws the pictures: one source. Each change is kept
// (genre-book.js) and heard at once in the section that is playing, on an engine of the page's own (doc-page.js player).
// Defines window.S88GenrePage {mount, stop, now}.
(function (root) {
'use strict';
const G = root.S88GenreSpl, Book = root.S88GenreBook;
const isMap = x => x != null && typeof x === 'object' && !Array.isArray(x), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), copy = v => JSON.parse(JSON.stringify(v)), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const deep = v => Array.isArray(v) && Array.isArray(v[0]);
const LANES = Object.keys(G.LANES), LANE_NAME = { kick: 'KICK', snare: 'SNARE', clap: 'CLAP', hat: 'HAT', open_hat: 'OPEN', tom: 'TOM', rim: 'RIM', bell: 'BELL' };
const PLAYERS = ['drums', 'bass', 'chords', 'lead', 'texture', 'voice'], ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const PANELS = { DIALS: G.FIELDS.map(f => f.path).filter(p => p.startsWith('dials.')), GROOVE: LANES.map(k => 'drums.' + k).concat(['drums.always', 'drums.never', 'drums.grooves', 'drums.then', 'drums.plays', 'drums.rolls', 'drums.with_bass', 'meter']), FEEL: ['tempo', 'feel.swing', 'feel.on', 'feel.loose'],
  HARMONY: G.FIELDS.map(f => f.path).filter(p => /^harmony\.|^(key|scale|tune_scale|tuning|practice)$/.test(p)), MELODY: G.FIELDS.map(f => f.path).filter(p => p.startsWith('melody.')), FORM: G.FIELDS.map(f => f.path).filter(p => p.startsWith('form.')), BAND: G.FIELDS.map(f => f.path).filter(p => /^(bass|chords|lead|texture|voice|style)\./.test(p)).concat(['kit', 'level', 'dark', 'pan', 'chorus', 'echo', 'reverb', 'effect', 'moves', 'grows'].map(k => 'drums.' + k)) };

function el(parent, tag, cls, text, attrs) { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; for (const [k, v] of Object.entries(attrs || {})) x.setAttribute(k, v); if (parent) parent.append(x); return x; }
function svg(parent, tag, attrs, text) { const x = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs || {})) x.setAttribute(k, v); if (text != null) x.textContent = text; if (parent) parent.append(x); return x; }
// (data-k names a control, so that focus comes back to it when its panel is drawn again)
function btn(parent, k, text, on, act, tip) { const b = el(parent, 'button', 'p-btn' + (on ? ' active t-blue' : ''), text, { type: 'button', 'data-k': k }); if (tip) { b.title = tip; b.setAttribute('aria-label', tip); } if (on != null) b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.onclick = act; return b; }
function menu(parent, k, label, items, at, pick) { const l = el(parent, 'label', 'gp-field', label), s = el(l, 'select', 'p-menu', null, { 'data-k': k }); for (const [v, t] of items) { const o = el(s, 'option', '', t); o.value = v; } s.value = String(at); s.onchange = () => pick(s.value); return s; }
function slide(parent, k, label, lo, hi, v, show, act) { const l = el(parent, 'label', 'gp-slide'); el(l, 'span', '', label); const out = el(l, 'output', '', show(v)), r = el(l, 'input', '', null, { type: 'range', min: lo, max: hi, step: 1, 'data-k': k, 'aria-valuetext': show(v) }); r.value = v; r.oninput = () => { out.textContent = show(+r.value); r.setAttribute('aria-valuetext', show(+r.value)); act(+r.value); }; return r; }
const press = (x, act) => { x.addEventListener('click', act); x.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(e); } }); };

const page = { now: null };
const live = me => page.now === me && !me.gone;

// ======================================================================= the script changes: from a picture, or typed
/** one field: what its parent has already is not said again; null takes away what the parent has */
function edit(me, path, v, hold) {
  if (!me.whole) return;
  const from = me.base ? G.get(me.base, path) : G.get(G.PLAIN, path); let src;
  if (v === null || v === undefined) src = G.put(me.src, path, from === undefined ? undefined : null); else src = G.put(me.src, path, me.base && same(v, from) ? undefined : v);
  if (v === null || v === undefined) G.set(me.whole, path, undefined); else G.set(me.whole, path, copy(v)); // (what a drag reads next, before the script has run)
  take(me, src, hold ? path : '');
}
/** the script is this now. hold: a drag on one field is one step for UNDO */
function take(me, src, hold, typed) {
  if (src === me.src) return;
  const t = Date.now(); if (!(hold && me.held === hold && t - me.heldAt < 900)) { me.past.push(me.src); if (me.past.length > 200) me.past.shift(); }
  me.held = hold; me.heldAt = t; me.ahead = []; put(me, src, typed);
}
function put(me, src, typed) { me.src = src; if (!typed && me.area) { me.area.value = src; } return run(me); }
function undo(me, back) { const a = back ? me.past : me.ahead, b = back ? me.ahead : me.past; if (!a.length) return; b.push(me.src); me.held = ''; put(me, a.pop()); }

async function run(me, first) {
  const turn = ++me.turn, r = await Book.run(me.src); if (!live(me) || turn !== me.turn) return;
  me.errors = r.errors;
  if (r.genre) {
    if (!first || Book.written(me.id)) {
      if (me.src === me.shipped) Book.drop(me.id);
      else { const k = Book.keep(me.id, me.src, r); if (k.error) me.errors = [{ line: (G.places(me.src).get('name') || { line: 1 }).line, path: 'name', say: k.error }]; else { if (!k.kept) me.note = 'NOT KEPT: THIS BROWSER HAS NO ROOM'; if (k.id !== me.id) { me.id = k.id; me.shipped = ''; named(me); } } }
    }
    if (!me.errors.length) { me.map = r.map; me.whole = r.whole; me.base = Book.parentOf(r.map); draw(me); sound(me); }
  }
  errors(me); head(me); if (me.view === 'differs') scriptPane(me);
}
function named(me) { const S = root.S88SysModules; if (S && S.runtime.workspace && S.runtime.workspace.type === 'workspace_genre') { Object.assign(S.runtime.workspace, { id: me.id, title: me.id.toUpperCase().replace(/-/g, ' ') }); if (S.onView) S.onView(); } }

// ======================================================================= the sound: the song it makes, one section of it round and round
const form = me => (me.song && me.song.band && me.song.band.form) || [];
function sound(me) { clearTimeout(me.wait); me.wait = setTimeout(async () => {
  const turn = ++me.made, was = form(me)[me.at], name = me.whole.name; let s = null;
  try { s = await me.host.composeGenre(name, me.seed, me.tune); } catch (e) { me.note = 'IT MADE NO SONG'; if (root.console) root.console.error(e); }
  if (!live(me) || turn !== me.made || !s) return; me.song = s;
  const f = form(me); let at = was ? f.findIndex(x => x.role === was.role && x.nth === was.nth) : -1; if (at < 0 && was) at = f.findIndex(x => x.role === was.role);
  if (at < 0 && me.at !== -1) at = f.reduce((b, x, i) => (x.level > f[b].level ? i : b), 0); me.at = me.at === -1 ? -1 : at;
  formPanel(me); if (me.on) play(me);
}, 30); }
/** the part of the song that is heard: the section picked, the player picked */
function cut(me) { const s = copy(me.song), f = form(me)[me.at]; if (f) { let bar = 0; s.sections = s.sections.filter(x => { const a = bar; bar += x.bars * (x.reps || 1); return a >= f.start && a < f.start + f.bars; }); if (!s.sections.length) s.sections = copy(me.song.sections); }
  if (me.solo) s.tracks.forEach((t, i) => { t.mute = i !== track(me, me.solo) ? 1 : 0; }); return s; }
const track = (me, who) => { const i = G.MEMBERS.indexOf(who); return i >= 0 ? i : me.song.tracks.findIndex(t => String(t.name).toUpperCase().startsWith(who.toUpperCase())); };
/** play the song as it is. One at a time: what changes while the engine takes one song goes to it next */
async function play(me) {
  if (!me.song) return; me.on = true; head(me); if (me.busy) { me.again = true; return; } me.busy = true;
  try { do { me.again = false; const at = me.id + ' ' + me.at, moved = me.from && me.from !== at; me.from = at; const ok = await me.player.play('genre', cut(me)); if (!live(me) || !me.on) break; if (!ok) { me.on = false; me.note = 'THE SOUND DID NOT START'; } else { me.note = ''; if (moved) await me.player.engine.call('locate', 0); } } while (me.again && me.on); }
  catch (e) { me.on = false; me.note = 'THE SOUND DID NOT START'; if (root.console) root.console.error(e); }
  me.busy = false; if (!live(me)) return; if (me.on && me.again) play(me); head(me); if (me.on) tick(me);
}
function halt(me) { me.on = false; me.from = ''; me.player.stop(); head(me); beat(me, -1); }
function tick(me) { if (me.ticking) return; me.ticking = true; const step = () => { if (!live(me) || !me.on || !me.box.isConnected) { me.ticking = false; if (live(me) && !me.box.isConnected) stop(); return; }
  const t = me.player.status && me.player.status.transport; if (t && t.playing) { const N = G.METERS[me.whole.meter] || 16, T = root.S88.band.pulse(me.whole.meter.replace('/', '')).transport, s = Math.floor(((t.posSteps % T) + T) % T * N / T); if (s !== me.step) beat(me, s); } root.requestAnimationFrame(step); }; root.requestAnimationFrame(step); }
function beat(me, s) { me.step = s; if (!me.box) return; me.box.querySelectorAll('.gp-now').forEach(x => x.classList.remove('gp-now')); if (s >= 0) me.box.querySelectorAll('[data-step="' + s + '"]').forEach(x => x.classList.add('gp-now')); }

// ======================================================================= the panels
/** draw into a panel, and give focus back to the control that had it */
function panel(me, name, body, tools) {
  const box = me.panels[name]; if (!box) return; const f = document.activeElement, k = f && box.contains(f) ? f.getAttribute('data-k') : null, scroll = [...box.querySelectorAll('[data-scroll]')].map(x => [x.dataset.scroll, x.scrollTop]);
  if (f && k && f.type === 'range') { me.redo = me.redo || new Set(); me.redo.add(name); f.onchange = () => { me.redo.delete(name); draw(me, name); }; return; } // (a slider under the finger stays the same element)
  box.textContent = ''; const h = el(box, 'div', 'gp-head'); el(h, 'h2', '', name);
  const own = (PANELS[name] || []).filter(p => me.map && me.map.from && G.get(me.map, p) !== undefined && !p.endsWith('.from'));
  if (own.length) { btn(h, 'as', 'AS ' + me.map.from.toUpperCase(), null, () => { let s = me.src; for (const p of own) s = G.put(s, p, undefined); take(me, s, ''); }, 'Take back what is changed here: as ' + me.map.from); }
  if (tools) tools(h); body(box);
  if (k) { const x = box.querySelector('[data-k="' + CSS.escape(k) + '"]'); if (x) x.focus({ preventScroll: true }); } if (me.want) { const x = box.querySelector('[data-k="' + me.want + '"]'); if (x) { me.want = ''; x.focus({ preventScroll: true }); } } for (const [n, y] of scroll) { const x = box.querySelector('[data-scroll="' + n + '"]'); if (x) x.scrollTop = y; }
}
const DRAW = {};
function draw(me, only) { for (const n of Object.keys(DRAW)) if (!only || n === only) DRAW[n](me); if (me.step >= 0) beat(me, me.step); }

// ---- how it is played: a slider a dial, the genre's own few and any other
DRAW.DIALS = me => panel(me, 'DIALS', box => {
  const D = root.S88GenreDials, w = me.whole.dials || {}, rows = el(box, 'div', 'gp-dials'), say = el(box, 'p', 'gp-say gp-about', '', { 'aria-live': 'off' }), tell = n => { me.dial = n; say.textContent = D.DIALS[n] ? D.DIALS[n].about : ''; };
  for (const n of D.NAMES) { if (w[n] === undefined) continue; const d = D.DIALS[n], x = el(rows, 'div', 'gp-dial'), r = slide(x, 'dial-' + n, d.label, 0, 100, w[n], v => v === d.rest ? (d.mid ? 'EVEN' : 'NONE') : d.mid ? (v > 50 ? '+' : '−') + Math.abs(v - 50) : v + '%', v => { tell(n); edit(me, 'dials.' + n, v, true); });
    r.title = d.about; r.setAttribute('aria-description', d.about); r.addEventListener('focus', () => tell(n)); r.addEventListener('pointerdown', () => tell(n)); btn(x, 'dialx-' + n, '−', null, () => { if (document.activeElement) document.activeElement.blur(); me.dial = ''; me.want = 'dial+'; edit(me, 'dials.' + n, null); }, 'Take ' + d.label + ' out'); }
  tell(w[me.dial] === undefined ? '' : me.dial);
}, h => { const D = root.S88GenreDials, w = me.whole.dials || {}, s = menu(h, 'dial+', '', [['', 'ADD']], '', n => { if (!n) return; if (document.activeElement) document.activeElement.blur(); me.dial = n; me.want = 'dial-' + n; edit(me, 'dials.' + n, D.DIALS[n].rest); }); s.setAttribute('aria-label', 'Add a dial');
  for (const g of D.GROUPS) { const l = D.NAMES.filter(n => D.DIALS[n].group === g && w[n] === undefined); if (!l.length) continue; const o = el(s, 'optgroup', '', null, { label: g }); for (const n of l) { const q = el(o, 'option', '', D.DIALS[n].label, { title: D.DIALS[n].about }); q.value = n; } } });

// ---- the drummer's bar: a hit's height is how often it is played
const hitsOf = (v, n) => { const a = Array(n).fill(null); for (const h of v || []) a[isMap(h) ? h.at : h] = { hard: !!(isMap(h) && h.hard), chance: (isMap(h) && h.chance) || 100 }; return a; };
const hitsTo = a => a.flatMap((h, at) => !h ? [] : !h.hard && h.chance >= 100 ? [at] : [Object.assign({ at }, h.hard ? { hard: true } : {}, h.chance < 100 ? { chance: h.chance } : {})]);
DRAW.GROOVE = me => panel(me, 'GROOVE', box => {
  const w = me.whole, N = G.METERS[w.meter] || 16, grid = el(box, 'div', 'gp-grid', null, { role: 'grid', 'aria-label': 'Drums' }); grid.style.setProperty('--steps', N); if (!w.drums.plays) grid.classList.add('off');
  const then = w.drums.then || [], bar = me.round = Math.min(me.round || 0, then.length), says = lane => drumsAt(w, bar, lane); // (its bars, where they go round)
  const at = me.cell || (me.cell = [0, 0]); at[1] = Math.min(at[1], N - 1);
  LANES.forEach((lane, r) => {
    const row = el(grid, 'div', 'gp-row', null, { role: 'row' }); el(row, 'span', 'gp-lane', LANE_NAME[lane], { role: 'rowheader' }); const hits = hitsOf(says(lane), N), must = (w.drums.always || {})[lane] || [], not = (w.drums.never || {})[lane] || [];
    hits.forEach((h, s) => { const c = el(row, 'button', 'gp-hit' + (h ? ' on' : '') + (h && h.hard ? ' hard' : '') + (s % 4 ? '' : ' beat') + (must.includes(s) ? ' must' : '') + (not.includes(s) ? ' not' : ''), null, { type: 'button', role: 'gridcell', 'data-k': lane + s, 'data-step': s, tabindex: r === at[0] && s === at[1] ? 0 : -1,
      'aria-label': LANE_NAME[lane] + ' ' + (s + 1) + ': ' + (must.includes(s) ? 'always' : not.includes(s) ? 'never' : !h ? 'off' : (h.hard ? 'hard' : 'on') + (h.chance < 100 ? ', ' + h.chance + '% of the time' : '')) }); if (h) c.style.setProperty('--p', h.chance + '%');
      c.onclick = () => { me.cell = [r, s]; hit(me, lane, s); }; });
  });
  grid.onkeydown = e => { const [r, s] = me.cell, go = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
    if (go) { e.preventDefault(); me.cell = [(r + go[0] + 8) % 8, (s + go[1] + N) % N]; grid.querySelector('[tabindex="0"]').tabIndex = -1; const c = grid.querySelector('[data-k="' + LANES[me.cell[0]] + me.cell[1] + '"]'); c.tabIndex = 0; c.focus(); return; }
    if (e.metaKey || e.ctrlKey || e.altKey) return; if (/^[0-9]$/.test(e.key)) { e.preventDefault(); chance(me, LANES[r], s, +e.key ? +e.key * 10 : 100); } else if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); const h = hitsOf(says(LANES[r]), N); h[s] = null; drumsTo(me, LANES[r], hitsTo(h)); } };
  const more = w.drums.grooves || []; if (more.length) el(box, 'p', 'gp-say', more.map(g => g.chance + '% ' + Object.keys(g).filter(k => k !== 'chance').join(' + ')).join(', ') + ' another way');
}, h => { const bar = el(h, 'div', 'gp-seg', null, { role: 'group', 'aria-label': 'What a tap does' }); for (const [k, t, tip] of [['hit', 'HIT', 'Off, on, hard'], ['chance', 'CHANCE', 'How often it is played: 100, 75, 50, 25%. On the keys, 1 to 9, and 0 for always'], ['always', 'ALWAYS', 'In every bar it is in'], ['never', 'NEVER', 'In no bar']]) btn(bar, k, t, me.brush === k, () => { me.brush = k; draw(me, 'GROOVE'); }).title = tip;
  const then = me.whole.drums.then || [], turn = l => edit(me, 'drums.then', l.length ? l : null), bars = el(h, 'div', 'gp-seg', null, { role: 'group', 'aria-label': 'Bar' }); if (then.length) for (let b = 0; b <= then.length; ++b) btn(bars, 'round' + b, String(b + 1), (me.round || 0) === b, () => { me.round = b; draw(me, 'GROOVE'); }, 'Bar ' + (b + 1));
  if (then.length < 3) btn(bars, 'round+', '+ BAR', null, () => { me.round = then.length + 1; turn([...copy(then), copy(then[then.length - 1] || {})]); }, 'Another bar, before the first comes round again'); if (me.round) btn(bars, 'round-', '−', null, () => { const b = me.round; me.round = b - 1; turn(then.filter((_, i) => i !== b - 1)); }, 'This bar out');
  if (then.length !== 3) btn(h, 'fills', 'FILLS', !me.whole.drums.steady, () => edit(me, 'drums.steady', !me.whole.drums.steady), 'A small fill every fourth bar');
  btn(h, 'plays', me.whole.drums.plays ? 'DRUMMER' : 'NO DRUMMER', me.whole.drums.plays, () => edit(me, 'drums.plays', !me.whole.drums.plays)); menu(h, 'meter', '', Object.keys(G.METERS).map(m => [m, m]), me.whole.meter, v => meter(me, v)).setAttribute('aria-label', 'Meter'); });
/** a drum in a bar of the round (0 the first; a later one that does not say is as the first), and written back */
const drumsAt = (w, bar, lane) => (bar && (w.drums.then[bar - 1] || {})[lane]) || w.drums[lane];
function drumsTo(me, lane, v) { const w = me.whole; if (!me.round) return edit(me, 'drums.' + lane, v); const l = copy(w.drums.then); if (same(v, w.drums[lane])) delete l[me.round - 1][lane]; else l[me.round - 1][lane] = v; edit(me, 'drums.then', l); }
function chance(me, lane, s, c) { const N = G.METERS[me.whole.meter] || 16, h = hitsOf(drumsAt(me.whole, me.round, lane), N); h[s] = { hard: !!(h[s] && h[s].hard), chance: c }; drumsTo(me, lane, hitsTo(h)); }
function hit(me, lane, s) { const w = me.whole, N = G.METERS[w.meter] || 16, h = hitsOf(drumsAt(w, me.round, lane), N), x = h[s];
  if (me.brush === 'chance') return chance(me, lane, s, x ? (x.chance > 75 ? 75 : x.chance > 50 ? 50 : x.chance > 25 ? 25 : 100) : 50);
  if (me.brush !== 'hit') { const p = 'drums.' + me.brush, m = copy(G.get(w, p) || {}), l = m[lane] || []; m[lane] = l.includes(s) ? l.filter(q => q !== s) : [...l, s].sort((a, b) => a - b); if (!m[lane].length) delete m[lane]; return edit(me, p, Object.keys(m).length ? m : null); }
  h[s] = !x ? { hard: false, chance: 100 } : !x.hard ? { hard: true, chance: x.chance } : null; drumsTo(me, lane, hitsTo(h)); }
/** another meter: what falls outside the new bar is left out, so that the script still runs */
function meter(me, v) { const N = G.METERS[v]; let s = G.put(me.src, 'meter', v); const w = me.whole, fit = (p, x) => { if (!same(x, G.get(w, p))) s = G.put(s, p, x); };
  for (const k of LANES) fit('drums.' + k, (w.drums[k] || []).filter(h => (isMap(h) ? h.at : h) < N)); for (const k of ['always', 'never']) if (w.drums[k]) fit('drums.' + k, Object.fromEntries(Object.entries(w.drums[k]).map(([a, l]) => [a, l.filter(x => x < N)])));
  for (const k of ['grooves', 'then']) if (w.drums[k]) s = G.put(s, 'drums.' + k, null); const cutLine = l => l.flatMap(([a, d, n]) => a < N && d ? [[a, d, Math.min(n, N - a)]] : []); for (const r of ['bass', 'chords', 'lead', 'texture', 'voice']) { const l = (w[r] || {}).line; if (l) fit(r + '.line', deep(l[0]) ? l.map(cutLine) : cutLine(l)); } take(me, s, ''); }

// ---- feel: tempo, and the second of each pair as a curve from the written time to the played one
const spread = v => { const l = [].concat(v); return [(l[0] + l[l.length - 1]) / 2, (l[l.length - 1] - l[0]) / 2]; }, spreadTo = (v, s, lo, hi) => { const a = clamp(Math.round(v - s), lo, hi), b = clamp(Math.round(v + s), lo, hi); return a === b ? a : [a, b]; };
DRAW.FEEL = me => panel(me, 'FEEL', box => {
  const w = me.whole, [t, ts] = spread(w.tempo), [sw, ss] = spread(w.feel.swing), row = el(box, 'div', 'gp-two'), side = el(row, 'div', 'gp-col'), S = 130;
  slide(side, 'tempo', 'TEMPO', 40, 220, Math.round(t), v => v + '', v => edit(me, 'tempo', spreadTo(v, spread(me.whole.tempo)[1], 20, 300), true));
  slide(side, 'tempo+', 'SPREAD', 0, 30, Math.round(ts), v => v ? '± ' + v : 'NONE', v => edit(me, 'tempo', spreadTo(spread(me.whole.tempo)[0], v, 20, 300), true));
  slide(side, 'swing', 'SWING', 50, 75, Math.round(sw), v => v + '%', v => edit(me, 'feel.swing', spreadTo(v, spread(me.whole.feel.swing)[1], 50, 75), true));
  slide(side, 'swing+', 'SPREAD', 0, 8, Math.round(ss), v => v ? '± ' + v : 'NONE', v => edit(me, 'feel.swing', spreadTo(spread(me.whole.feel.swing)[0], v, 50, 75), true));
  const g = svg(row, 'svg', { viewBox: '0 0 ' + S + ' ' + S, class: 'gp-curve', role: 'img', 'aria-label': 'Swing ' + sw + '%' }), y = v => S - v / 100 * S, dot = v => 'M0 ' + S + ' L' + S / 2 + ' ' + y(v) + ' L' + S + ' 0';
  for (const q of [0.25, 0.5, 0.75]) { svg(g, 'line', { x1: q * S, x2: q * S, y1: 0, y2: S, class: 'gp-rule' }); svg(g, 'line', { y1: q * S, y2: q * S, x1: 0, x2: S, class: 'gp-rule' }); } svg(g, 'path', { d: 'M0 ' + S + ' L' + S + ' 0', class: 'gp-straight' });
  if (ss) svg(g, 'path', { d: dot(sw - ss) + ' L' + S / 2 + ' ' + y(sw + ss) + ' Z', class: 'gp-range' }); svg(g, 'path', { d: dot(sw), class: 'gp-line' }); svg(g, 'circle', { cx: S / 2, cy: y(sw), r: 7, class: 'gp-dot' });
  const drag = e => { const b = g.getBoundingClientRect(), v = clamp(Math.round((1 - (e.clientY - b.top) / b.height) * 100), 50, 75); edit(me, 'feel.swing', spreadTo(v, spread(me.whole.feel.swing)[1], 50, 75), true); }; hold(g, drag);
}, h => { const s = el(h, 'div', 'gp-seg', null, { role: 'group', 'aria-label': 'What swings' }); for (const v of [8, 16]) btn(s, 'on' + v, v === 8 ? 'EIGHTHS' : 'SIXTEENTHS', me.whole.feel.on === v, () => edit(me, 'feel.on', v)); btn(h, 'loose', 'LOOSE', me.whole.feel.loose, () => edit(me, 'feel.loose', !me.whole.feel.loose), 'Players a little early or late'); });
/** a drag that goes on while its picture is drawn again */
function hold(x, move, up) { x.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); const go = q => move(q), end = q => { root.removeEventListener('pointermove', go); root.removeEventListener('pointerup', end); root.removeEventListener('pointercancel', end); if (up) up(q); }; root.addEventListener('pointermove', go); root.addEventListener('pointerup', end); root.addEventListener('pointercancel', end); move(e); }); }

// ---- several of a thing (a song takes one): 1 2 3 +
const listOf = (v, one) => one(v) ? v : [v === undefined ? [] : v];
function several(me, parent, k, v, one, write) { const l = listOf(v, one), i = me.nth[k] = Math.min(me.nth[k] || 0, l.length - 1), s = el(parent, 'div', 'gp-seg', null, { role: 'group', 'aria-label': 'Which of them' }); if (l.length > 1) l.forEach((_, j) => btn(s, k + 'n' + j, String(j + 1), i === j, () => { me.nth[k] = j; draw(me); }));
  if (l.length < 6) btn(s, k + 'n+', '+', null, () => { me.nth[k] = l.length; write([...l, copy(l[i])]); }, 'Another way, for some of the songs'); if (l.length > 1) btn(s, k + 'n-', '−', null, () => { const r = l.filter((_, j) => j !== i); write(r.length === 1 ? r[0] : r); }, 'Take this one out'); return i; }
const oneOf = (v, one, i, x) => { if (!one(v)) return x; const l = copy(v); l[i] = x; return l; };

const chordName = c => isMap(c) ? ROMAN[c.chord - 1] + (c.as ? ' ' + c.as : '') + (c.then ? ' · ' + chordName(c.then) : '') : ROMAN[c - 1];
// ---- harmony: the scale's seven chords round the circle of fifths, and the way from one to the next
DRAW.HARMONY = me => panel(me, 'HARMONY', box => {
  const w = me.whole, H = w.harmony, part = me.part, path = 'harmony.' + part, semis = (G.SEMIS[w.scale] || G.SEMIS.major), seven = semis.length === 7 ? semis : G.SEMIS.major, key = G.KEYS.indexOf([].concat(w.key)[0]), S = 250, mid = S / 2, R = 98;
  const parts = el(box, 'div', 'gp-tools'), seg = el(parts, 'div', 'gp-seg', null, { role: 'group', 'aria-label': 'Part of the song' }); for (const p of ['verse', 'chorus', 'bridge']) btn(seg, p, p.toUpperCase(), part === p, () => { me.part = p; me.bar = 0; draw(me, 'HARMONY'); });
  const i = several(me, parts, path, H[part], deep, v => edit(me, path, v)), full = listOf(H[part], deep)[i], row = full.map(G.degreeOf), write = r => edit(me, path, oneOf(H[part], deep, i, r)); me.bar = clamp(me.bar, 0, row.length - 1);
  const at = d => { const a = (((key + seven[d - 1]) * 7 % 12) - key * 7 % 12 + 12) % 12 / 12 * 2 * Math.PI - Math.PI / 2; return [mid + R * Math.cos(a), mid + R * Math.sin(a)]; };
  const two = el(box, 'div', 'gp-two'), g = svg(two, 'svg', { viewBox: '0 0 ' + S + ' ' + S, class: 'gp-circle', role: 'group', 'aria-label': 'Chords' }); svg(g, 'circle', { cx: mid, cy: mid, r: R, class: 'gp-ring' });
  row.forEach((d, b) => { const e = row[(b + 1) % row.length]; if (d === e) return; const [x, y] = at(d), [X, Y] = at(e), l = Math.hypot(X - x, Y - y), n = 21 / l; svg(g, 'line', { x1: x + (X - x) * n, y1: y + (Y - y) * n, x2: X - (X - x) * n, y2: Y - (Y - y) * n, class: 'gp-move' + (b === me.bar ? ' on' : ''), 'marker-end': 'url(#gp-arrow)' }); });
  const m = svg(svg(g, 'defs'), 'marker', { id: 'gp-arrow', viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 11, markerHeight: 11, markerUnits: 'userSpaceOnUse', orient: 'auto' }); svg(m, 'path', { d: 'M0 0 L8 4 L0 8 Z', class: 'gp-arrow' });
  for (let d = 1; d <= 7; ++d) { const [x, y] = at(d), s = (seven[(d + 1) % 7] - seven[d - 1] + 12) % 12, minor = s === 3, name = G.KEYS[(key + seven[d - 1]) % 12], c = svg(g, 'g', { class: 'gp-chord' + (row.includes(d) ? ' used' : '') + (row[me.bar] === d ? ' on' : ''), tabindex: 0, role: 'button', 'data-k': 'deg' + d, 'aria-label': 'Bar ' + (me.bar + 1) + ': ' + ROMAN[d - 1] + ', ' + name }); svg(c, 'circle', { cx: x, cy: y, r: 20 }); svg(c, 'text', { x, y: y + 1 }, minor ? ROMAN[d - 1].toLowerCase() : ROMAN[d - 1]); svg(c, 'text', { x, y: y + 12, class: 'sub' }, name);
    press(c, () => { const r = full.slice(); r[me.bar] = isMap(r[me.bar]) ? Object.assign({}, r[me.bar], { chord: d }) : d; me.bar = (me.bar + 1) % r.length; write(r); }); }
  const side = el(two, 'div', 'gp-col'), bars = el(side, 'div', 'gp-bars', null, { role: 'group', 'aria-label': 'Bars' }); full.forEach((c, b) => { const d = row[b], x = btn(bars, 'bar' + b, chordName(c), b === me.bar, () => { me.bar = b; draw(me, 'HARMONY'); }); x.setAttribute('aria-label', 'Bar ' + (b + 1) + ', ' + chordName(c)); });
  btn(bars, 'bar+', '+', null, () => write([...full, copy(full[full.length - 1])]), 'A bar more'); if (row.length > 1) btn(bars, 'bar-', '−', null, () => write(full.filter((_, b) => b !== me.bar)), 'This bar out');
  const now = full[me.bar], c = isMap(now) ? now : { chord: now }, turn = o => { const x = Object.assign({}, c, o); for (const k in x) if (x[k] === '' || x[k] === undefined) delete x[k]; write(full.map((q, b) => b === me.bar ? (Object.keys(x).length > 1 ? x : x.chord) : q)); }, t2 = isMap(c.then) ? c.then : { chord: c.then || '' }, kinds = [['', 'AS THE SCALE']].concat(Object.keys(G.QUALITIES).map(k => [k, k]));
  const cf = el(side, 'div', 'gp-fields'); menu(cf, 'quality', 'BAR ' + (me.bar + 1), kinds, c.as || '', v => turn({ as: v })); menu(cf, 'then', 'THEN', [['', 'THE SAME']].concat(ROMAN.map((r, d) => [d + 1, r])), t2.chord, v => turn({ then: v ? (t2.as ? { chord: +v, as: t2.as } : +v) : '' })); if (t2.chord) menu(cf, 'then as', 'AS', kinds, t2.as || '', v => turn({ then: v ? { chord: t2.chord, as: v } : t2.chord }));
  const f = el(side, 'div', 'gp-fields'); menu(f, 'key', 'KEY', G.KEYS.map(k => [k, k]).concat(Array.isArray(w.key) ? [['', w.key.join(' ')]] : []), Array.isArray(w.key) ? '' : w.key, v => v && edit(me, 'key', v));
  menu(f, 'scale', 'CHORDS IN', Object.keys(G.WORDS.scale).map(k => [k, k.toUpperCase()]), w.scale, v => edit(me, 'scale', v)); menu(f, 'tune', 'LINES IN', Object.keys(G.WORDS.tune_scale).map(k => [k, k.toUpperCase()]), w.tune_scale, v => edit(me, 'tune_scale', v)); menu(f, 'voicing', 'VOICING', Object.keys(G.WORDS.voicing).map(k => [k, k.toUpperCase()]), H.voicing, v => edit(me, 'harmony.voicing', v)); menu(f, 'follow', 'LINES MOVE BY', Object.keys(G.WORDS.follow).map(k => [k, k.toUpperCase()]), H.follow, v => edit(me, 'harmony.follow', v));
  const t = el(side, 'div', 'gp-tools'); for (const [k, n] of [['held', 'HELD'], ['settle', 'SETTLE'], ['lean', 'LEAN'], ['split', 'SPLIT'], ['blues', 'BLUES']]) btn(t, k, n, !!H[k], () => edit(me, 'harmony.' + k, !H[k])).title = G.FIELD('harmony.' + k).about;
});

// ---- form: the sections it makes, as wide as they are long and as high as they are loud; the line over them is its energy
function formPanel(me) { DRAW.FORM(me); }
DRAW.FORM = me => panel(me, 'FORM', box => {
  const w = me.whole, f = form(me), total = f.reduce((a, x) => a + x.bars, 0) || 1, W = 600, H = 120, wrap = el(box, 'div', 'gp-form'), g = svg(wrap, 'svg', { viewBox: '0 0 ' + W + ' ' + H, preserveAspectRatio: 'none', class: 'gp-energy', 'aria-hidden': 'true' });
  const row = el(wrap, 'div', 'gp-blocks', null, { role: 'group', 'aria-label': 'Sections' }); f.forEach((x, i) => { const b = btn(row, 'sec' + i, x.role, me.at === i, () => { me.at = i; formPanel(me); play(me); }, x.role + ', ' + x.bars + ' bars. Hear it'); b.style.flex = x.bars + ' 1 0'; b.style.setProperty('--h', x.level + '%'); });
  const list = Array.isArray(w.form.energy) ? w.form.energy : null, pts = list || Array.from({ length: 8 }, (_, i) => { const bar = i / 7 * (total - 0.01), s = f.find(x => bar >= x.start && bar < x.start + x.bars); return Math.round(s ? s.level : 50); }), X = i => 8 + i / (pts.length - 1) * (W - 16), Y = v => H - 6 - v / 100 * (H - 12);
  svg(g, 'polyline', { points: pts.map((v, i) => X(i) + ',' + Y(v)).join(' '), class: 'gp-line' + (list ? '' : ' auto') });
  const knobs = el(wrap, 'div', 'gp-knobs'); pts.forEach((v, i) => { const k = el(knobs, 'button', 'gp-knob', null, { type: 'button', role: 'slider', 'data-k': 'en' + i, 'aria-label': 'Energy ' + (i + 1) + ' of ' + pts.length, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': v }); k.style.left = X(i) / W * 100 + '%'; k.style.top = Y(v) / H * 100 + '%';
    const set = n => { const p = (Array.isArray(me.whole.form.energy) ? me.whole.form.energy : pts).slice(); p[i] = clamp(Math.round(n), 0, 100); edit(me, 'form.energy', p, true); }; hold(k, e => { const b = me.box.querySelector('.gp-energy').getBoundingClientRect(); set((1 - (e.clientY - b.top) / b.height) * 100); }); k.onkeydown = e => { const d = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5 }[e.key]; if (d) { e.preventDefault(); set(v + d); } }; });
  const l = w.form.sections; if (l) sections(me, box, l);
}, h => { const w = me.whole, plan = w.form.plan, F = form(me);
  btn(h, 'all', 'WHOLE SONG', me.at === -1, () => { me.at = me.at === -1 ? 0 : -1; formPanel(me); play(me); }, 'Hear all of it');
  menu(h, 'plan', 'PLAN', Object.keys(G.PLANS).map(k => [k, k.toUpperCase()]).concat(isMap(plan) ? [['', Object.keys(plan).join(' OR ').toUpperCase()]] : []), isMap(plan) ? '' : plan, v => v && edit(me, 'form.plan', v)); menu(h, 'bars', 'BARS', [8, 12, 16].map(v => [v, v]), w.form.bars, v => edit(me, 'form.bars', +v));
  menu(h, 'energy', 'ENERGY', Object.keys(G.WORDS.energy).map(v => [v, v.toUpperCase()]).concat(Array.isArray(w.form.energy) ? [['', 'DRAWN']] : []), Array.isArray(w.form.energy) ? '' : w.form.energy, v => v && edit(me, 'form.energy', v));
  if (w.form.sections) btn(h, 'plan-', 'BY ITS PLAN', null, () => edit(me, 'form.sections', null), 'Let the plan choose the sections'); else if (F.length) btn(h, 'fix', 'FIX SECTIONS', null, () => edit(me, 'form.sections', F.map(x => ({ role: x.role.toLowerCase(), bars: x.bars }))), 'Keep these sections in every song, and change them one by one'); });
function sections(me, box, l) { const row = el(box, 'ol', 'gp-secs'), write = r => edit(me, 'form.sections', r); l.forEach((s, i) => { const x = el(row, 'li', '', null), ch = o => write(l.map((q, j) => j === i ? Object.assign({}, q, o) : q)), nm = ' of section ' + (i + 1);
    menu(x, 'role' + i, '', G.ROLES.map(r => [r.toLowerCase(), r]), s.role, v => ch({ role: v })).setAttribute('aria-label', 'Kind' + nm); menu(x, 'len' + i, '', [2, 4, 6, 8, 12, 16, 24, 32].concat([2, 4, 6, 8, 12, 16, 24, 32].includes(s.bars) || !s.bars ? [] : [s.bars]).map(v => [v, v + ' BARS']), s.bars || 8, v => ch({ bars: +v })).setAttribute('aria-label', 'Length' + nm);
    menu(x, 'odds' + i, '', [100, 75, 50, 25].concat([100, 75, 50, 25].includes(s.chance || 100) ? [] : [s.chance]).map(v => [v, v === 100 ? 'ALWAYS' : v + '%']), s.chance || 100, v => { const q = Object.assign({}, s, { chance: +v }); if (+v === 100) delete q.chance; write(l.map((z, j) => j === i ? q : z)); }).setAttribute('aria-label', 'Chance' + nm);
    if (i) btn(x, 'up' + i, '↑', null, () => { const r = l.slice(); [r[i - 1], r[i]] = [r[i], r[i - 1]]; write(r); }, 'Earlier'); btn(x, 'dup' + i, '+', null, () => write([...l.slice(0, i + 1), copy(s), ...l.slice(i + 1)]), 'Another after it'); if (l.length > 1) btn(x, 'out' + i, '−', null, () => write(l.filter((_, j) => j !== i)), 'Take it out'); }); }

// ---- the melody engine: what it is told, and the tunes it makes of that. A tile is a tune: the first two bars of its verse
const Tune = root.S88Melody, stepsIn = w => root.S88.band.pulse(w.meter.replace('/', '')), WORD = k => k.replace(/_/g, ' ').toUpperCase();
const sketch = (me, seed) => { const w = me.whole, p = stepsIn(w), M = root.S88.band.MODES; return Tune.sketch(w.melody, seed, { N: p.steps, BT: p.beat, starts: p.starts, scale: M[G.WORDS.tune_scale[w.tune_scale]] || M.ION }); };
function writeLine(me) { const N = G.METERS[me.whole.meter], line = G.lineOf(sketch(me, me.tune ?? me.seed), N); let s = me.src; if (me.map.melody) s = G.put(s, 'melody', undefined); take(me, G.put(s, 'lead.line', line), ''); }
DRAW.MELODY = me => panel(me, 'MELODY', box => {
  const w = me.whole.melody; if (!w) { btn(box, 'maketunes', 'MAKE TUNES', null, () => { let s = me.src; if (me.map.lead && me.map.lead.line) s = G.put(s, 'lead.line', undefined); take(me, G.put(s, 'melody', { style: 'song' }), ''); }, 'A new tune for each song, in place of the written line'); return; }
  const N = G.METERS[me.whole.meter] || 16, T = Tune.params(w, N), say = el(null, 'p', 'gp-say gp-tunesay', '', { 'aria-live': 'off' }), about = (x, k, more) => { const t = more || Tune.FIELDS[k][1]; x.title = t; const f = () => { say.textContent = t; }; x.addEventListener('focusin', f); x.addEventListener('pointerdown', f); return x; }, set = (k, v, hold) => edit(me, 'melody.' + k, v, hold);
  const tiles = el(box, 'div', 'gp-tunes'), from = me.tunes || 0; for (let i = 0; i < 8; ++i) { const seed = !from && !i ? me.seed : 1 + (me.seed * 31 + (from + i) * 7919) % 99999, on = seed === (me.tune ?? me.seed), b = btn(tiles, 'tune' + i, null, on, () => { me.tune = seed; draw(me, 'MELODY'); me.on = true; sound(me); }, 'Tune ' + (from + i + 1)); roll(b, sketch(me, seed), N); }
  const all = el(box, 'div', 'gp-tunewords');
  const words = (k, list) => { const x = about(el(all, 'div', 'gp-words-of', null, { role: 'group', 'aria-label': WORD(k) }), k), v = isMap(T[k]) ? T[k] : { [T[k]]: 1 }; el(x, 'span', 'gp-lane', { by: 'MADE AS', phrases: 'BARS' }[k] || WORD(k)); for (const n of list) btn(x, k + ' ' + n, n.toUpperCase(), !!v[n], () => { const o = copy(v); if (o[n]) { if (Object.keys(o).length > 1) delete o[n]; } else o[n] = 2; set(k, namesTo(o)); }, (Tune.FIELDS[k][2] || {})[n] && typeof Tune.FIELDS[k][2][n] === 'string' ? Tune.FIELDS[k][2][n] : null); };
  words('by', Object.keys(Tune.WAYS)); words('shape', Object.keys(Tune.SHAPES)); words('phrases', [...new Set([...Object.keys(isMap(T.phrases) ? T.phrases : { [T.phrases]: 1 }), 'aaba', 'abac', 'abab', 'aaab', 'abcd'])]); words('chorus', Object.keys(Tune.CHORUS));
  for (const k of ['starts', 'ends']) { const x = about(el(all, 'div', 'gp-words-of', null, { role: 'group', 'aria-label': WORD(k) }), k); el(x, 'span', 'gp-lane', { starts: 'STARTS ON', ends: 'ENDS ON' }[k]); for (let d = 1; d <= 8; ++d) btn(x, k + d, String(d), T[k].includes(d), () => { const l = T[k].includes(d) ? T[k].filter(q => q !== d) : [...T[k], d].sort((a, b) => a - b); if (l.length) set(k, l); }); }
  const nums = el(box, 'div', 'gp-dials'), pair = (k, i, label, lo, hi) => about(slide(nums, k + i, label, lo, hi, T[k][i], v => v, v => { const l = T[k].slice(); l[i] = v || (l[i] > 0 ? -1 : 1); if (l[0] + (k === 'range' ? 2 : 0) <= l[1]) { T[k] = l; set(k, l, true); } }).parentNode, k);
  pair('notes', 0, 'FEWEST IN A BAR', 1, 16); pair('notes', 1, 'MOST IN A BAR', 1, 16); pair('range', 0, 'LOWEST', -9, 5); pair('range', 1, 'HIGHEST', 3, 14);
  for (const [k, [kind]] of Object.entries(Tune.FIELDS)) if (kind === 'percent') about(slide(nums, k, WORD(k), 0, 100, T[k], v => v + '%', v => set(k, v, true)).parentNode, k);
  const l = T.rhythms || [], beats = stepsIn(me.whole).beat, cells = about(el(box, 'div', 'gp-cells', null, { role: 'group', 'aria-label': 'RHYTHMS' }), 'rhythms'); if (l.length) l.forEach((cell, i) => { const n = Math.max(...cell) >= N ? 2 * N : N, row = el(cells, 'div', 'gp-cell'); row.style.setProperty('--steps', n); for (let s = 0; s < n; ++s) { const b = btn(row, 'r' + i + '-' + s, '', cell.includes(s), () => { const c = cell.includes(s) ? cell.filter(q => q !== s) : [...cell, s].sort((a, b) => a - b); set('rhythms', c.length ? l.map((x, j) => j === i ? c : x) : l.length > 1 ? l.filter((_, j) => j !== i) : null); }, 'Rhythm ' + (i + 1) + ', step ' + s); if (s % beats === 0) b.classList.add('beat'); }
    btn(row, 'rx' + i, '−', null, () => set('rhythms', l.length > 1 ? l.filter((_, j) => j !== i) : null), 'Take rhythm ' + (i + 1) + ' out'); });
  btn(cells, 'r+', l.length ? '+' : '+ RHYTHM', null, () => set('rhythms', [...l, Array.from({ length: Math.ceil(N / beats) }, (_, i) => i * beats)]), 'Another rhythm'); box.append(say);
}, h => { const w = me.whole.melody; if (!w) return; const s = menu(h, 'tunestyle', '', Object.keys(Tune.STYLES).map(n => [n, n.toUpperCase()]), w.style || 'song', v => { const m = me.map.melody && !me.map.melody.style && me.base?.melody?.style === v ? undefined : { style: v }; take(me, G.put(me.src, 'melody', same(me.base?.melody, m) ? undefined : m), ''); }); s.setAttribute('aria-label', 'Kind of tune'); s.title = Tune.STYLES[w.style || 'song'].about;
  btn(h, 'moretunes', 'MORE TUNES', null, () => { me.tunes = (me.tunes || 0) + 8; draw(me, 'MELODY'); }, 'Eight other tunes'); });
/** a line as a small picture */
function roll(b, text, N) { const l = G.lineOf(text, N).filter(n => n[1]), ds = l.map(n => n[1] > 0 ? n[1] : n[1] + 1), hi = Math.max(...ds) + 1, lo = Math.min(...ds) - 1, g = svg(b, 'svg', { viewBox: '0 0 ' + 2 * N + ' ' + Math.max(8, hi - lo), preserveAspectRatio: 'none', 'aria-hidden': 'true' }); svg(g, 'rect', { x: N - 0.1, y: 0, width: 0.2, height: 40, class: 'bar' }); l.forEach(([s, , n], i) => svg(g, 'rect', { x: s + 0.1, y: hi - ds[i] - 0.5, width: n - 0.2, height: 1, class: 'note' })); }

// ---- the band: a card a player, with its sounds, its line and its place in the mix
const namesOf = v => typeof v === 'string' ? { [v]: 1 } : v || {}, namesTo = o => { const k = Object.keys(o); return k.length === 1 ? k[0] : o; };
DRAW.BAND = me => panel(me, 'BAND', box => { const cards = el(box, 'div', 'gp-cards');
  for (const who of PLAYERS) { const w = me.whole[who], key = who === 'drums' ? 'kit' : 'sound', path = who + '.' + key, card = el(cards, 'section', 'gp-card', null, { 'aria-label': who }), h = el(card, 'div', 'gp-head'); el(h, 'h3', '', who.toUpperCase()); const extra = !G.MEMBERS.includes(who);
    if (extra && !(w && w.sound)) { btn(h, who + 'add', 'ADD', null, () => { let s = G.put(me.src, who + '.sound', Book.words().sounds.find(n => (who === 'voice' ? /, sung$/ : /\bpad$/).test(n)) || 'Warm pad'); if (!(w && w.line)) s = G.put(s, who + '.line', [[0, 1, 16]].map(([a, d, n]) => [a, d, Math.min(n, G.METERS[me.whole.meter])])); take(me, s, ''); }); continue; }
    btn(h, who + 'solo', 'HEAR ALONE', me.solo === who, () => { me.solo = me.solo === who ? '' : who; draw(me, 'BAND'); play(me); }); if (extra) btn(h, who + 'off', '−', null, () => take(me, G.put(me.src, who, undefined), ''), 'Take it out');
    const all = namesOf(w[key]), sum = Object.values(all).reduce((a, b) => a + b, 0), list = el(card, 'div', 'gp-sounds'); for (const [n, q] of Object.entries(all)) { const s = el(list, 'div', 'gp-sound'); btn(s, who + n, n, me.pick && me.pick.who === who && me.pick.name === n, () => { me.pick = me.pick && me.pick.who === who && me.pick.name === n ? null : { who, name: n, find: '', cat: '' }; draw(me, 'BAND'); }, 'Change ' + n);
      if (Object.keys(all).length > 1) { slide(s, who + 'w' + n, Math.round(100 * q / sum) + '%', 1, 10, Math.round(q) || 1, () => '', v => edit(me, path, Object.assign({}, all, { [n]: v }), true)).setAttribute('aria-label', 'How often ' + n); btn(s, who + 'x' + n, '−', null, () => { const o = Object.assign({}, all); delete o[n]; edit(me, path, namesTo(o)); }, n + ' out'); } }
    btn(list, who + '+', '+', me.pick && me.pick.who === who && !me.pick.name, () => { me.pick = me.pick && me.pick.who === who && !me.pick.name ? null : { who, name: '', find: '', cat: '' }; draw(me, 'BAND'); }, 'Another sound, for some of the songs');
    if (me.pick && me.pick.who === who) picker(me, card, path, all);
    if (who === 'lead' && me.whole.melody) btn(el(card, 'div', 'gp-tools'), 'leadwrite', 'WRITE A LINE', null, () => writeLine(me), 'One tune, written by hand, in every song');
    else if (who !== 'drums') lineBox(me, card, who); const mix = el(card, 'div', 'gp-mix');
    slide(mix, who + 'level', 'LEVEL', -60, 60, w.level || 0, v => (v > 0 ? '+' : '') + v / 2 + ' dB', v => edit(me, who + '.level', v, true)); if (!extra) { slide(mix, who + 'pan', 'PAN', -100, 100, w.pan || 0, v => v ? Math.abs(v) + (v < 0 ? ' L' : ' R') : 'CENTRE', v => edit(me, who + '.pan', v, true)); for (const k of ['echo', 'reverb']) slide(mix, who + k, k.toUpperCase(), 0, 127, w[k] || 0, v => v, v => edit(me, who + '.' + k, v, true)); } }
});
function picker(me, card, path, all) { const P = root.S88.band.presets(), rows = me.pick.who === 'drums' ? P.kits : P.patches, box = el(card, 'div', 'gp-pick'), top = el(box, 'div', 'gp-tools'), q = el(top, 'input', 'p-field', null, { type: 'search', placeholder: 'FIND', 'aria-label': 'Find a sound', 'data-k': 'find' }); q.value = me.pick.find;
  const cats = [...new Set(rows.map(p => p.cat).filter(Boolean))]; if (cats.length > 1) menu(top, 'cat', '', [['', 'ALL'], ...cats.map(c => [c, c])], me.pick.cat, v => { me.pick.cat = v; fill(); }).setAttribute('aria-label', 'Kind of sound'); const list = el(box, 'div', 'gp-tiles', null, { 'data-scroll': 'pick' });
  const fill = () => { list.textContent = ''; const f = me.pick.find.toUpperCase(); rows.filter(p => (!me.pick.cat || p.cat === me.pick.cat) && p.name.toUpperCase().includes(f)).slice(0, 150).forEach(p => { const b = btn(list, 'pick' + p.name, null, !!all[p.name], () => { const o = {}, was = me.pick.name; for (const [n, w] of Object.entries(all)) o[n === was ? p.name : n] = w; if (!was) o[p.name] = 1; me.pick.name = p.name; edit(me, path, namesTo(o)); if (!me.on) play(me); }); el(b, 'span', '', p.name); el(b, 'small', '', p.cat || ''); }); if (!list.firstChild) el(list, 'p', 'gp-say', 'NONE'); }; q.oninput = () => { me.pick.find = q.value; fill(); }; fill(); }

// ---- a player's line: steps across, the scale up. A drag draws a note, a tap on one takes it out
function lineBox(me, card, who) { const w = me.whole, N = G.METERS[w.meter] || 16, path = who + '.line', one = v => deep(v) && Array.isArray(v[0][0]), raw = (w[who] || {}).line || [], tools = el(card, 'div', 'gp-tools'), i = several(me, tools, path, raw, one, v => edit(me, path, v)), all = listOf(raw, one)[i] || [], long = Math.max(1, +me.long[path + i] || 0, ...all.map(([s, , l]) => Math.ceil((s + l) / N))), notes = all.filter(n => n[1]);
  const write = (l, hold) => { l = l.slice().sort((a, b) => a[0] - b[0]); if (long > 1 && !l.some(([s, , n]) => s + n > (long - 1) * N)) l.push([(long - 1) * N, 0, N]); edit(me, path, oneOf(raw, one, i, l), hold); }, C = long * N, ds = notes.map(n => n[1]), hi = Math.max(8, ...ds), lo = Math.min(1, ...ds), deg = []; for (let d = hi; d >= lo; --d) if (d) deg.push(d);
  menu(tools, who + 'long', '', [1, 2, 3, 4].map(n => [n, n === 1 ? '1 BAR' : n + ' BARS']), long, v => { const n = +v, p = path + i, l = Array.from({ length: n }, (_, b) => notes.filter(([s]) => Math.floor(s / N) === (b < long ? b : b % long)).map(([s, d, q]) => [s % N + b * N, d, Math.min(q, b < long ? n * N - s : N - s % N)])).flat(); me.long[p] = n; if (n > 1 && !l.some(([s, , q]) => s + q > (n - 1) * N)) l.push([(n - 1) * N, 0, N]); edit(me, path, oneOf(raw, one, i, l)); }).setAttribute('aria-label', who + ' line, how long before it comes round');
  const cw = 10, ch = 9, g = svg(card, 'svg', { viewBox: '0 0 ' + C * cw + ' ' + deg.length * ch, class: 'gp-lines ' + who, preserveAspectRatio: 'none', tabindex: 0, role: 'application', 'data-k': who + 'line', 'aria-label': who + ' line. Arrows move, Space puts a note or takes it out, Shift with the arrows makes it longer or shorter' });
  deg.forEach((d, r) => svg(g, 'rect', { x: 0, y: r * ch, width: C * cw, height: ch, class: d === 1 || d === 8 ? 'home' : 'row' })); for (let s = 0; s < C; ++s) svg(g, 'rect', { x: s * cw, y: 0, width: cw, height: deg.length * ch, class: 'step' + (s % 4 ? '' : ' beat'), 'data-step': s % N });
  for (const [s, d, l] of notes) svg(g, 'rect', { x: s * cw + 0.6, y: deg.indexOf(d) * ch + 0.8, width: l * cw - 1.2, height: ch - 1.6, class: 'note' }); const at = me.caret[who] || (me.caret[who] = [0, 1]); at[0] = Math.min(at[0], C - 1); if (!deg.includes(at[1])) at[1] = 1; svg(g, 'rect', { x: at[0] * cw, y: deg.indexOf(at[1]) * ch, width: cw, height: ch, class: 'caret' });
  const lay = (s, d, l) => [...notes.flatMap(([a, q, n]) => a >= s && a < s + l ? [] : a < s && a + n > s ? [[a, q, s - a]] : [[a, q, n]]), [s, d, Math.min(l, C - s)]], on = (s, d) => notes.find(n => n[1] === d && s >= n[0] && s < n[0] + n[2]);
  g.addEventListener('pointerdown', e => { if (e.button) return; const b = g.getBoundingClientRect(), pos = q => [clamp(Math.floor((q.clientX - b.left) / b.width * C), 0, C - 1), deg[clamp(Math.floor((q.clientY - b.top) / b.height * deg.length), 0, deg.length - 1)]], [s, d] = pos(e), was = on(s, d); let moved = false; me.caret[who] = [s, d]; const start = was ? was[0] : s;
    const go = q => { const [x] = pos(q); if (x === s && !moved) return; moved = true; const rest = notes.filter(n => n !== was), l = Math.max(1, x - start + 1); write([...rest.flatMap(([a, z, n]) => a >= start && a < start + l ? [] : a < start && a + n > start ? [[a, z, start - a]] : [[a, z, n]]), [start, d, Math.min(l, C - start)]], true); }, end = q => { root.removeEventListener('pointermove', go); root.removeEventListener('pointerup', end); root.removeEventListener('pointercancel', end); if (!moved && q.type === 'pointerup') write(was ? notes.filter(n => n !== was) : lay(s, d, 1)); };
    root.addEventListener('pointermove', go); root.addEventListener('pointerup', end); root.addEventListener('pointercancel', end); });
  g.onkeydown = e => { const go = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], [s, d] = me.caret[who], n = on(s, d); if (go && e.shiftKey && go[0] && n) { e.preventDefault(); const l = clamp(n[2] + go[0], 1, C - n[0]); const rest = notes.filter(q => q !== n && !(q[0] >= n[0] && q[0] < n[0] + l)); write([...rest, [n[0], d, l]], true); return; }
    if (go && !e.shiftKey) { e.preventDefault(); me.caret[who] = [clamp(s + go[0], 0, C - 1), deg[clamp(deg.indexOf(d) + go[1], 0, deg.length - 1)]]; draw(me, 'BAND'); } else if (e.key === ' ' || e.key === 'Enter' || e.key === 'Backspace') { e.preventDefault(); if (n) write(notes.filter(q => q !== n)); else if (e.key !== 'Backspace') write(lay(s, d, 1)); } }; }

// ---- the genres by likeness: near is alike. Open one, mix one in, or start a new one between them
const traits = new Map(), traitsOf = name => { const id = Book.slug(name); if (Book.written(id)) return G.traits(Book.of(name)); if (!traits.has(name)) traits.set(name, G.traits(Book.of(name))); return traits.get(name); };
DRAW.MAP = me => { clearTimeout(me.mapWait); me.mapWait = setTimeout(() => { if (live(me)) map(me); }, me.near ? 250 : 0); };
function map(me) { const all = new Map(Book.words().genres.map(n => [n, traitsOf(n)])); me.near = G.nearest(me.whole, all, 6); mapDraw(me); }
/** where it lies: its own place, or between the genres it is nearest */
const lies = me => { if (!Book.written(me.id) && Book.place(me.whole.name)) return Book.place(me.whole.name); let x = 0, y = 0, s = 0; for (const [n, d] of me.near || []) { const p = Book.place(n); if (!p) continue; const w = 1 / (0.02 + d) ** 2; x += p[0] * w; y += p[1] * w; s += w; } return s ? [x / s, y / s] : [0.5, 0.5]; };
const mapDraw = me => panel(me, 'MAP', box => {
  const W = 600, H = 400, P = 14, X = p => P + p[0] * (W - 2 * P), Y = p => P + p[1] * (H - 2 * P), g = svg(box, 'svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'gp-map', role: 'img', 'aria-label': 'Genres by likeness' }), here = lies(me), dots = [], group = me.whole.group;
  for (const n of Book.words().genres) { const p = Book.place(n); if (!p || n === me.whole.name) continue; const r = Book.record(Book.slug(n)); svg(g, 'circle', { cx: X(p), cy: Y(p), r: 3.2, class: r.tradition === group ? 'kin' : '' }); dots.push([n, X(p), Y(p)]); }
  const fs = 11 * W / (g.getBoundingClientRect().width || W), said = []; g.style.setProperty('--gp-fs', fs + 'px');
  // (a name that would lie on another is left out: the line under the map says the nearest)
  const label = (n, x, y, cls) => { const w = n.length * fs * 0.62 / 2, cx = clamp(x, w + 3, W - w - 3), cy = [y - 0.7 * fs, y + 1.6 * fs].find(v => v > fs && v < H - 3 && !said.some(q => Math.abs(q[0] - cx) < q[2] + w + 3 && Math.abs(q[1] - v) < fs * 1.1)); if (cy === undefined) return; said.push([cx, cy, w]); svg(g, 'text', { x: cx, y: cy, class: cls }, n); }; for (const [n] of me.near || []) { const p = Book.place(n); if (p) svg(g, 'line', { x1: X(here), y1: Y(here), x2: X(p), y2: Y(p), class: 'gp-tie' }); }
  svg(g, 'circle', { cx: X(here), cy: Y(here), r: 7, class: 'here' }); label(me.whole.name, X(here), Y(here), 'here'); const s = me.spot; if (s) { const p = s.name ? Book.place(s.name) : s.at; if (p) { svg(g, 'circle', { cx: X(p), cy: Y(p), r: 9, class: 'spot' }); if (s.name) label(s.name, X(p), Y(p), 'here'); } }
  for (const [n] of (me.near || []).slice(0, 4)) { const p = Book.place(n); if (p) label(n, X(p), Y(p), ''); }
  g.addEventListener('click', e => { const b = g.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * W, y = (e.clientY - b.top) / b.height * H, near = dots.map(d => [Math.hypot(d[1] - x, d[2] - y), d[0]]).sort((a, c) => a[0] - c[0])[0]; me.spot = near && near[0] < Math.max(7, 9 * W / b.width) ? { name: near[1] } : { at: [clamp((x - P) / (W - 2 * P), 0, 1), clamp((y - P) / (H - 2 * P), 0, 1)] }; mapDraw(me); });
  const row = el(box, 'div', 'gp-tools'); picked(me, row); const mix = me.map.blend; if (mix) for (const [n, v] of Object.entries(mix)) { const q = el(box, 'div', 'gp-tools'); slide(q, 'mix' + n, n, 1, 99, v, x => x + '%', x => edit(me, 'blend', Object.assign({}, me.map.blend, { [n]: x }), true)); btn(q, 'mixx' + n, '−', null, () => { const o = Object.assign({}, me.map.blend); delete o[n]; take(me, G.put(me.src, 'blend', Object.keys(o).length ? o : undefined), ''); }, n + ' out'); }
}, h => { const f = el(h, 'input', 'p-field gp-find', null, { list: 'gp-names', placeholder: 'FIND A GENRE', 'aria-label': 'Find a genre on the map', 'data-k': 'mapfind' }); f.onchange = () => { const id = Book.idOf(f.value); if (id) { me.spot = { name: Book.record(id).name }; mapDraw(me); } }; });
function picked(me, row) { const s = me.spot; if (!s) { el(row, 'span', 'gp-say', 'NEAREST: ' + (me.near || []).slice(0, 3).map(n => n[0]).join(', ')); return; }
  if (s.name) { el(row, 'strong', '', s.name); btn(row, 'go', 'OPEN', null, () => open(me, Book.idOf(s.name))); btn(row, 'blend', 'MIX WITH ' + me.whole.name, null, () => { if (Book.own(me.id)) { edit(me, 'blend', Object.assign({}, me.map.blend, { [s.name]: 40 })); return; } make(me, Book.fresh(me.whole.name.slice(0, 11) + ' ' + s.name.slice(0, 11)), me.whole.name, { [s.name]: 50 }); }); return; }
  const near = Book.words().genres.map(n => [n, Book.place(n)]).filter(x => x[1]).map(([n, p]) => [n, Math.hypot(p[0] - s.at[0], p[1] - s.at[1])]).sort((a, b) => a[1] - b[1]).slice(0, 3), blend = {}; near.slice(1).forEach(([n, d]) => { blend[n] = clamp(Math.round(100 * (near[0][1] + 0.01) / (near[0][1] + d + 0.02)), 5, 50); });
  btn(row, 'new', 'NEW HERE', null, () => make(me, Book.fresh('MY ' + near[0][0]), near[0][0], blend)); el(row, 'span', 'gp-say', near.map(n => n[0]).join(' + ')); }

// ======================================================================= the head, and the script
function make(me, name, from, blend) { const src = Book.start(name, from, blend, ''); Book.run(src).then(m => { if (!m.genre) { me.note = m.errors[0].say; head(me); return; } const k = Book.keep('', src, m); if (k.error) { me.note = k.error; head(me); } else open(me, k.id); }); }
function open(me, id) { const on = me.on; mount(me.box, id, me.host).then(() => { const now = page.now; named(now); if (on && now.id === id) { now.on = true; } }); }
function head(me) { const h = me.top; if (!h) return; const f = document.activeElement, k = f && h.contains(f) ? f.getAttribute('data-k') : null; if (f && k === 'open' && me.typing) return; h.textContent = '';
  const n = el(h, 'input', 'p-field gp-find', null, { list: 'gp-names', 'aria-label': 'Genre', 'data-k': 'open' }); n.value = me.whole ? me.whole.name : me.id; n.onfocus = () => { me.typing = true; n.select(); }; n.onblur = () => { me.typing = false; if (me.whole) n.value = me.whole.name; }; n.onchange = () => { const id = Book.idOf(n.value); if (id && id !== me.id) open(me, id); };
  btn(h, 'play', me.on ? '■ STOP' : '▶ PLAY', null, () => { if (me.on) halt(me); else play(me); }).classList.add('t-green'); btn(h, 'seed', 'ANOTHER SONG', null, () => { me.seed = 1 + Math.floor(Math.random() * 99999); me.tune = undefined; me.tunes = 0; draw(me, 'MELODY'); sound(me); }, 'Another song of this genre');
  btn(h, 'undo', 'UNDO', null, () => undo(me, true)).disabled = !me.past.length; btn(h, 'redo', 'REDO', null, () => undo(me, false)).disabled = !me.ahead.length;
  btn(h, 'copy', 'NEW FROM THIS', null, () => make(me, Book.fresh('MY ' + me.whole.name), me.whole.name)); btn(h, 'song', 'OPEN AS A SONG', null, () => { if (!me.song) return; halt(me); me.host.openComposed(me.song, me.whole.name); }, 'Open this song in the timeline');
  if (Book.own(me.id)) btn(h, 'drop', me.sure ? 'DELETE IT?' : 'DELETE', null, () => { if (!me.sure) { me.sure = true; head(me); return; } const to = me.map && me.map.from ? Book.idOf(me.map.from) : 'house'; Book.drop(me.id); open(me, to || 'house'); }); else if (Book.written(me.id)) btn(h, 'back', 'AS IT CAME', null, () => take(me, me.shipped, ''), 'Take back every change. UNDO brings them back');
  el(h, 'span', 'gp-say', me.note, { role: 'status' }); if (k) { const x = h.querySelector('[data-k="' + k + '"]'); if (x) x.focus({ preventScroll: true }); } }

function errors(me) { const b = me.bad; if (!b) return; b.textContent = ''; for (const e of me.errors.slice(0, 5)) { const x = el(b, 'button', 'gp-error', (e.line ? 'Line ' + e.line + ': ' : '') + e.say, { type: 'button' }); x.onclick = () => { const l = me.src.split('\n'), a = l.slice(0, e.line - 1).join('\n').length + (e.line > 1 ? 1 : 0); me.area.focus(); me.area.setSelectionRange(a, a + (l[e.line - 1] || '').length); me.area.scrollTop = Math.max(0, (e.line - 4) * 18); }; } if (me.area) me.area.classList.toggle('bad', !!me.errors.length); }
function scriptPane(me) { const box = me.script; if (!box) return; const was = me.area && document.activeElement === me.area; if (was && me.view === 'script') return; box.textContent = ''; const h = el(box, 'div', 'gp-head'), s = el(h, 'div', 'gp-seg', null, { role: 'group', 'aria-label': 'View' });
  for (const [k, t] of [['script', 'SCRIPT'], ['differs', me.map && me.map.from ? 'UNLIKE ' + me.map.from.toUpperCase() : 'ALL IT SAYS']]) btn(s, 'v' + k, t, me.view === k, () => { me.view = k; scriptPane(me); errors(me); });
  if (me.view === 'differs') { me.area = null; const t = el(box, 'table', 'gp-differs'); const short = v => v === undefined ? '' : G.say(v).replace(/^"|"$/g, ''); for (const [p, a, b] of Book.differences(me.base || G.PLAIN, me.whole)) { const r = el(t, 'tr'); el(r, 'th', '', p.replace('.', ' ').replace(/_/g, ' '), { scope: 'row' }); el(r, 'td', 'was', short(a)); el(r, 'td', '', short(b)); if (me.map.from) btn(el(r, 'td'), 'back' + p, '↶', null, () => take(me, G.put(me.src, p, undefined), ''), p + ' as ' + me.map.from); } me.bad = el(box, 'div', 'gp-errors', null, { role: 'alert' }); return; }
  const wrap = el(box, 'div', 'gp-code'), a = me.area = el(wrap, 'textarea', 'p-field', null, { spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', 'aria-label': 'Script', wrap: 'off' }); a.value = me.src; const pop = el(wrap, 'div', 'gp-words', null, { role: 'listbox' }); pop.hidden = true; me.bad = el(box, 'div', 'gp-errors', null, { role: 'alert' }); let got = null, at = 0;
  const shut = () => { pop.hidden = true; got = null; }, use = i => { const w = got.list[i], end = a.selectionStart, text = a.value; a.value = text.slice(0, got.from) + w.text + text.slice(end); const p = got.from + w.text.length; a.setSelectionRange(p, p); shut(); typed(); }, list = () => { pop.textContent = ''; got.list.slice(0, 12).forEach((w, i) => { const b = el(pop, 'button', i === at ? 'on' : '', null, { type: 'button', role: 'option', tabindex: -1, 'aria-selected': i === at }); el(b, 'b', '', w.text); el(b, 'span', '', w.about || ''); b.onpointerdown = e => { e.preventDefault(); use(i); }; }); where(); pop.hidden = false; }, where = () => { pop.style.top = (a.value.slice(0, a.selectionStart).split('\n').length * 18 + 8 - a.scrollTop) + 'px'; };
  const offer = force => { const c = a.selectionStart; if (a.selectionEnd !== c) return shut(); got = G.complete(a.value, c, me.words || (me.words = Book.words())); const w = a.value.slice(got.from, c); if (!got.list.length || (!force && !w) || got.list.some(x => x.text === w)) return shut(); at = 0; list(); }, typed = () => { clearTimeout(me.typeWait); me.typeWait = setTimeout(() => { if (live(me)) take(me, a.value, 'typing', true); }, 220); };
  a.oninput = () => { typed(); offer(false); }; a.onblur = shut; a.onscroll = where; a.onkeydown = e => { if (e.ctrlKey && e.key === ' ') { e.preventDefault(); offer(true); return; } if (!pop.hidden && got) { const n = Math.min(12, got.list.length); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; list(); return; } if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); use(at); return; } if (e.key === 'Escape') { e.stopPropagation(); shut(); return; } }
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); clearTimeout(me.typeWait); take(me, a.value, 'typing', true); play(me); } }; }

async function mount(box, id, host) {
  stop(); const me = page.now = { id: '', box, host: host || {}, src: '', shipped: '', map: null, whole: null, base: null, errors: [], turn: 0, made: 0, seed: 7, song: null, at: 0, solo: '', on: false, from: '', step: -1, brush: 'hit', part: 'verse', bar: 0, nth: {}, long: {}, caret: {}, pick: null, spot: null, past: [], ahead: [], held: '', heldAt: 0, view: 'script', note: '', panels: {}, player: root.S88DocPage.player() };
  box.textContent = ''; el(box, 'p', 'gp-say', 'Opening…');
  await me.host.ready(); if (!live(me)) return; me.id = Book.at = Book.idOf(id) || 'house';
  try { me.shipped = Book.own(me.id) ? '' : Book.written(me.id) ? await root.fetch('spl/genres/' + me.id + '.spl').then(r => r.text()) : ''; me.src = await Book.source(me.id); if (!Book.written(me.id)) me.shipped = me.src; } catch (e) { if (live(me)) box.textContent = e.message; return; } if (!live(me)) return;
  box.textContent = ''; const all = el(box, 'div', 'gp'); const names = el(all, 'datalist', '', null, { id: 'gp-names' }); for (const n of Book.words().genres) el(names, 'option').value = n; me.top = el(all, 'div', 'gp-top'); const main = el(all, 'div', 'gp-main'), pics = el(main, 'div', 'gp-pics'); for (const n of Object.keys(DRAW)) me.panels[n] = el(pics, 'section', 'gp-panel gp-' + n.toLowerCase(), null, { 'aria-label': n }); me.script = el(main, 'section', 'gp-panel gp-script', null, { 'aria-label': 'Script' });
  scriptPane(me); if (page.hear) { me.on = true; page.hear = false; } await run(me, true); if (live(me)) scriptPane(me); if (live(me)) errors(me);
}
function stop() { const me = page.now; page.now = null; if (!me) return; me.gone = true; clearTimeout(me.wait); clearTimeout(me.typeWait); clearTimeout(me.mapWait); me.player.end(); }
/** its script changed somewhere else: the source browser, the REPL */
function changed(id, src) { const me = page.now; if (me && me.id === id && me.src !== src) take(me, src, ''); }
root.S88GenrePage = Object.assign(page, { mount, stop, changed });
})(window);
