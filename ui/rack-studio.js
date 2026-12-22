// STELLATE 88: THE CABINETS (SYS > RACK; docs/RACKS.md). A rack is a voice design in the song (song.micro), played by a
// track through the engine: here its modules stand in their rows as panels, with their knobs, stages and jacks, and the
// cables run from each output to the input it feeds. Every change is an edit of the song: one undo step, saved with it.
// The patch itself, its edits, and a rack's SPL script run on a song of its own are ui/os/core/racks.js, which DESIGN on
// the machine uses too; what the racks and modules are is ui/spl/racks.json (npm run spl:index). The Web Audio rig that
// was here first (ui/eurorack-studio.js) is the EURORACK tab. Exports window.S88RackStudio.
(function (root) {
'use strict';

const HW = () => root.S88HwControls, MX = () => root.S88MatrixPage, R = () => root.S88Racks, Doc = () => root.S88Doc, O = () => root.S88Ops, M = () => root.S88;
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const clone = x => JSON.parse(JSON.stringify(x));
const song = () => M() && M().song;
const NEW_TRACK = '+';
/** the studios that are a rack to look at (spl/studios, surface: "rack"), by the rack file each sets up */
const STUDIOS = {'east-coast': 'east-coast', 'west-coast': 'west-coast', 'west-200': 'west-200', cabinet: 'cabinet-55'};
/** the rack file a module of SYS stands for, or '' */
const rackOfRoom = (id, path) => /^spl\/racks\//.test(path) ? id : /^spl\/studios\//.test(path) ? STUDIOS[id] || '' : '';

const state = {
  data: null,      // racks.json
  tab: 'eurorack', // 'eurorack', or a cabinet's id, or 'small'
  rack: '',        // the rack file shown ('' the one the track has)
  track: -1,
  scale: 1, fit: true, cables: true,
  sel: '',         // the module picked: moved and removed by the bar
  pick: null,      // a cable in hand: { jack, module, lifted }
  key: 0, oct: 3,  // the note held (0 none); the keyboard's octave
  notes: null,     // the notes a rack brought, to be taken off when another is put in its place
  status: '', bad: false, busy: false,
  el: null, host: null, room: false,
  only: false,     // in an instrument's window (ui/host-window.js): this track's rack, with no tabs and no choice of track
  seen: null,      // the song's design as last drawn
  turn: null,      // a knob being turned: { at, graph, was, timer }
};

// ======================================================================= the panel: where each part goes
// A module with three or more of a kind numbered alike (a sequencer's stages, a bank's bands, a quad's four channels) has
// them in a table, a column each. The rest is a grid of knobs over the module's jacks. All panels are one height.
const H = 368, HEAD = 26, PAD = 7, BODY = H - HEAD - PAD * 2, CELL = 60;
const TALL = { jack: 34, switch: 44, choice: 60, knob: 60, slider: 104 };

/** a table's sliders grown to fill HEIGHT */
function stretch(t, height) {
  const n = t.rows.filter(r => r.kind === 'slider').length, more = n ? clamp(Math.floor((height - t.least) / n), 0, 60) : 0; let y = 14;
  for (const r of t.rows) { r.h = r.least + (r.kind === 'slider' ? more : 0); r.y = y; y += r.h; }
}
/** a module's parts placed on its panel: { w, h, tables: [{x, y, gutter, cw, cols, rows: [{label, h, cells}]}], cells: [{x, y, w, h, kind, part}] }
 * @param {any} m a module of S88Racks.rackOf @param {(k: any) => any} dialOf */
function layout(m, dialOf) {
  const parts = m.knobs.map(k => ({ kind: dialOf(k).kind, name: k.name, knob: k, dial: dialOf(k) })).concat(m.jacks.map(j => ({ kind: 'jack', name: j.name, jack: j })));
  const groups = new Map();
  for (const p of parts) {
    const q = /^(.*?)\s*(\d+)$/.exec(p.name); if (!q) continue;
    const key = (p.jack ? p.jack.dir : 'k') + ':' + q[1]; if (!groups.has(key)) groups.set(key, { label: q[1], at: new Map() }); groups.get(key).at.set(q[2], p);
  }
  const numbered = [...groups.values()].filter(g => g.at.size >= 3), wide = Math.max(0, ...numbered.map(g => g.at.size)), tables = [];
  let x = PAD;
  // (a pair of a quad's beside its fours, QUAD 2 and QUAD 4, belongs in the table too)
  const rows = numbered.concat(wide ? [...groups.values()].filter(g => g.at.size === 2 && wide === 4 && g.label && !numbered.includes(g)) : []);
  const ORDER = ['choice', 'knob', 'slider', 'switch', 'jack'], rank = g => { const p = [...g.at.values()][0]; return ORDER.indexOf(p.kind) * 2 + (p.jack && p.jack.dir === 'out' ? 1 : 0); };
  rows.sort((a, b) => rank(a) - rank(b) || (a.label.length === 1 && b.label.length === 1 ? a.label.localeCompare(b.label) : 0));
  const loose = parts.filter(p => !rows.some(g => [...g.at.values()].includes(p)));
  if (rows.length) {
    let left = rows.slice();
    while (left.length) {
      const cols = [...new Set(left.flatMap(g => [...g.at.keys()]))].sort((a, b) => a - b), many = cols.length > 4, take = [];
      const least = g => { const k = [...g.at.values()][0].kind; return k === 'jack' ? 26 : k === 'switch' ? 26 : k === 'slider' ? 52 : many ? 40 : 52; };
      let sum = 14; for (const g of left) if (sum + least(g) <= BODY) { sum += least(g); take.push(g); }
      if (!take.length) take.push(left[0]);
      left = left.filter(g => !take.includes(g));
      const names = cols.filter(c => take.some(g => g.at.has(c))), plain = take.every(g => !g.label), gutter = plain ? 0 : Math.max(...take.map(g => g.label.length)) * 5.4 + 7, cw = many || take.every(g => [...g.at.values()][0].kind === 'jack') ? 30 : 44;
      const list = take.map(g => ({ label: g.label, kind: [...g.at.values()][0].kind, h: 0, y: 0, least: least(g), cells: names.map(c => g.at.get(c) || null) }));
      const t = { x, y: 0, gutter, cw, cols: names, rows: list, least: sum, w: gutter + cw * names.length }; stretch(t, BODY); tables.push(t); x += t.w + 8;
    }
  }
  const cells = [], of = (...kinds) => loose.filter(p => kinds.includes(p.kind)), jacks = dir => loose.filter(p => p.jack && p.jack.dir === dir);
  const blocks = [[of('knob', 'choice'), TALL.knob], [of('switch'), TALL.switch], [of('slider'), TALL.slider], [jacks('in'), TALL.jack], [jacks('out'), TALL.jack]].filter(b => b[0].length);
  const tall = cols => blocks.reduce((sum, [list, h]) => sum + Math.ceil(list.length / cols) * h, 0);
  /** the grid of the rest, COLS wide at X: controls from TOP down, jacks at the foot */
  const put = (x0, top, cols) => {
    let y = top; const foot = blocks.filter(b => b[0][0].jack).reduce((sum, [list, h]) => sum + Math.ceil(list.length / cols) * h, 0);
    for (const [list, h] of blocks) { if (list[0].jack && y < BODY - foot) y = BODY - foot; list.forEach((p, i) => cells.push({ x: x0 + (i % cols) * CELL, y: y + Math.floor(i / cols) * h, w: CELL, h, kind: p.kind, part: p })); y += Math.ceil(list.length / cols) * h; }
  };
  if (blocks.length) {
    // under the table when there is room for it there, else beside it
    const t = tables.length === 1 ? tables[0] : null, under = t ? Math.floor((t.w + 4) / CELL) : 0;
    if (t && under && t.least + tall(under) + 6 <= BODY) { const h = BODY - tall(under) - 6; stretch(t, h); put(t.x, h + 6, under); x = t.x + t.w; }
    else { const s = of('slider').length; let cols = s >= 8 && !(s % 4) ? 4 : 1; while (tall(cols) > BODY) ++cols; put(x, 0, cols); x += cols * CELL; }
  } else x -= 8;
  return { w: Math.max(Math.round(x + PAD), 74), h: H, tables, cells };
}

/** what a cable carries, by the jacks it joins: a sound, a control voltage, or a trigger */
const PULSES = /TRIG|GATE|PULSE|^STAGE|CLOCK|SHIFT|RESET|START|ADVANCE|STOP|PEAK|^T OUT|^END$|^V TRIG/;
const VOLTS = /CV|^ROW|PITCH|FREQ|^ENV|PRESSURE|WIDTH|STEPPED|SMOOTH|FLUCT|STORED|QUANT|HELD|RANDOM|WANDER|INV|RAMP|VEL|MOD$/;
const FUNCS = /ENV|281|280|248|911|SEQ|KEYBOARD|RIBBON|LFO|ATTENUATOR|256|257|RANDOM|UNCERTAINTY|TOUCH|FOLLOWER|FUNC|CV MIX|PANEL/;
function carries(c) {
  if (PULSES.test(c.from.name) || PULSES.test(c.to.name)) return 'pulse';
  return c.kind === 'c' || VOLTS.test(c.from.name) || FUNCS.test(c.a) ? 'cv' : 'audio';
}

// ======================================================================= drawing
const jackHtml = (m, j, label) => {
  const held = state.pick, on = held && held.module === m.name && held.jack.node === j.node && held.jack.port === j.port && held.jack.dir === j.dir;
  return `<button type="button" class="rk-jack is-${j.dir}${j.wired ? ' is-wired' : ''}${on ? ' is-held' : ''}" data-rk-jack="${j.dir}|${esc(j.node)}|${j.port}" data-rk-mod="${esc(m.name)}" title="${esc(m.name + ' ' + j.name)}: ${j.dir === 'out' ? 'an output. Drag a cable from it, or click it and then an input.' : j.wired ? 'an input with a cable. Click it to pull the cable out.' : 'an input. Drag a cable to it.'}"><i></i>${label == null ? '' : `<span>${esc(label)}</span>`}</button>`;
};
/** a control's reading, V in the units shown */
const reading = (v, d) => {
  if (d.names) return d.names[clamp(Math.round(v), 0, 2)];
  const a = Math.abs(v), n = x => String(Number(x.toFixed(Math.abs(x) >= 100 ? 0 : Math.abs(x) >= 10 ? 1 : 2)));
  if (d.unit === 'Hz' && a >= 1000) return n(v / 1000) + ' kHz';
  if (d.unit === 'ms' && a >= 1000) return n(v / 1000) + ' s';
  return n(v) + (d.unit === '%' || d.unit === 'x' ? d.unit : d.unit ? ' ' + d.unit : '');
};
function controlHtml(m, p, label, size, length) {
  const k = p.knob, d = p.dial, hw = HW(), attrs = { 'data-rk-node': k.node, 'data-rk-param': k.param, 'data-rk-scale': d.scale };
  const at = Object.entries(attrs).map(([a, v]) => ` ${a}="${esc(v)}"`).join(''), name = m.name + ' ' + k.name;
  if (d.kind === 'switch') { const on = k.value >= 0.5; return `<button type="button" class="rk-sw${on ? ' is-on' : ''}" aria-pressed="${on}" aria-label="${esc(name)}" title="${esc(name)}: ${on ? 'on' : 'off'}"${at}>${label ? `<span>${esc(label)}</span>` : ''}<i></i></button>`; }
  const o = { skin: 'm32', size, label: label || '', name, min: d.min, max: d.max, step: d.step, value: k.value * d.scale, def: k.value * d.scale, unit: d.unit, curve: d.curve, valueText: reading(k.value * d.scale, d), attrs };
  const html = d.kind === 'slider' && hw.renderSliderHtml ? hw.renderSliderHtml(Object.assign(o, { length })) : hw.renderKnobHtml(o);
  return html.includes('data-rk-node') ? html : html.replace(/^(<\w+)/, '$1' + at); // (an older set of controls takes no attributes)
}
function panelHtml(m, look, g) {
  // (a matrix rack: a jack is a slider above or below, and on the panel only when a cord is in it)
  const whole = m; if (g.matrix) m = { ...m, jacks: m.jacks.filter(j => state.corded.has(j)) };
  const by = state.types, L = layout(m, k => R().dial(k, by.get(k.node) || '', m.name)), px = v => `${Math.round(v)}px`;
  const tables = L.tables.map(t => `<div class="rk-table${t.cols.length > 4 ? ' is-many' : ''}" style="left:${px(t.x)};top:0;width:${px(t.w)}"><div class="rk-cols" style="padding-left:${px(t.gutter)}">${t.cols.map(c => `<b style="width:${t.cw}px">${esc(c)}</b>`).join('')}</div>${
    t.rows.map(r => `<div class="rk-row is-${r.kind}" style="top:${px(r.y)};height:${px(r.h)}">${t.gutter ? `<em style="width:${px(t.gutter)}">${esc(r.label)}</em>` : ''}${r.cells.map(p => `<span style="width:${t.cw}px">${!p ? '' : p.jack ? jackHtml(m, p.jack) : controlHtml(m, p, '', 'sm', r.h - (t.cols.length > 4 ? 12 : 24))}</span>`).join('')}</div>`).join('')}</div>`).join('');
  const cells = L.cells.map(c => `<div class="rk-cell is-${c.kind}" style="left:${px(c.x)};top:${px(c.y)};width:${c.w}px;height:${c.h}px">${c.part.jack ? jackHtml(m, c.part.jack, c.part.name) : controlHtml(m, c.part, c.part.name, 'sm', c.h - 38)}</div>`).join('');
  if (g.matrix) L.w = Math.max(L.w, MX().width(g, whole));
  const dark = look.style !== 'west', track = dark ? '#5b5f68' : '#b5a987';
  const panel = `<section class="rk-mod${state.sel === m.name ? ' is-sel' : ''}" data-rk-module="${esc(m.name)}" style="width:${L.w}px;--plate:${look.plate};--ink:${look.ink};--head:${look.head};--out:${look.out};--outink:${look.outInk};--ring:${look.ring};--rk-cap:${dark ? look.cap : look.skirt};--rk-ptr:${dark ? '#111111' : '#ffffff'};--rk-acc:${dark ? '#ffb800' : '#cf3326'};--rk-trk:${track}">
    <button type="button" class="rk-title" data-rk-title="${esc(m.name)}" title="${esc(m.name)}. Click to pick it; drag it to another place.">${esc(m.name)}</button><div class="rk-body">${tables}${cells}</div></section>`;
  return g.matrix ? `<div class="mx-mod">${MX().strip(g, whole, 'a', L.w)}${panel}${MX().strip(g, whole, 'b', L.w)}</div>` : panel;
}
const cabinetsOf = () => {
  const d = state.data; if (!d) return [];
  const named = [...new Set(d.racks.map(r => r.cabinet).filter(Boolean))].sort((a, b) => ['cabinet-55', 'cabinet-35', 'cabinet-15', 'matrix-cabinet', 'west-cabinet', 'west-suitcase'].indexOf(a) - ['cabinet-55', 'cabinet-35', 'cabinet-15', 'matrix-cabinet', 'west-cabinet', 'west-suitcase'].indexOf(b));
  return named.map(id => ({ id, title: d.racks.find(r => r.id === id).title, patches: d.racks.filter(r => r.cabinet === id) })).concat([{ id: 'small', title: 'Small racks', patches: d.racks.filter(r => !r.cabinet) }]);
};
const opt = (v, label, on) => `<option value="${esc(v)}"${on ? ' selected' : ''}>${esc(label)}</option>`;
function tabsHtml() {
  if (state.only) return '';
  return `<nav class="rk-tabs" aria-label="Racks">${[{ id: 'eurorack', title: 'Eurorack' }].concat(cabinetsOf()).map(c => `<button type="button" class="rk-tab" data-rk-tab="${c.id}" aria-pressed="${state.tab === c.id}">${esc(c.title)}</button>`).join('')}</nav>`;
}
function barHtml(rack) {
  const s = song(), cab = cabinetsOf().find(c => c.id === state.tab), about = (state.data.racks.find(r => r.id === state.rack) || {}).about || '';
  const tracks = s.tracks.map((t, i) => (t.mode === 3 || t.mode === 4 ? '' : opt(i, (i + 1) + ' ' + t.name, i === state.track))).join('') + (s.tracks.length < 8 ? opt(NEW_TRACK, 'New track', false) : '');
  const e = state.seen, groups = [['Cabinet', /^cabinet/], ['Matrix', /^matrix/], ['West', /^west/], ['Small', /^east$/]];
  const add = groups.map(([label, re]) => `<optgroup label="${label}">${state.data.modules.map((m, i) => (re.test(m.lib) ? opt(i, m.title.replace(/^(CABINET|MATRIX|WEST(?= \d{3} )) /, ''), false) : '')).join('')}</optgroup>`).join('');
  return `<div class="rk-bar">
    ${state.only ? '' : `<label>Patch <select data-rk-sel="patch">${cab ? cab.patches.map(p => opt(p.id, p.title, p.id === state.rack)).join('') : ''}</select></label>`}
    <button type="button" data-rk-act="again" title="Put this patch back as it ships">Start again</button>
    ${state.only ? '' : `<label>Track <select data-rk-sel="track">${tracks}</select></label>`}
    <label>Module <select data-rk-sel="add"><option value="">Add</option>${add}</select></label>
    <span class="rk-move">${state.sel ? `<b>${esc(state.sel)}</b><button type="button" data-rk-act="left" title="Move it left">◀</button><button type="button" data-rk-act="right" title="Move it right">▶</button><button type="button" data-rk-act="up" title="Move it up a row">▲</button><button type="button" data-rk-act="down" title="Move it down a row">▼</button><button type="button" data-rk-act="remove">Remove</button>` : ''}</span>
    <button type="button" data-rk-act="cables" aria-pressed="${state.cables}">Cables</button>
    <button type="button" data-rk-act="fit" aria-pressed="${state.fit}">Fit</button>
    ${state.only ? '' : '<button type="button" data-rk-act="undo">Undo</button>'}
  </div><div class="rk-note" role="status"><span class="${state.bad ? 'is-bad' : ''}">${esc(state.status || about)}</span><span>${e && e.wave ? `${rack.modules.length} modules, ${rackNow().graph.matrix ? root.S88RackMatrix.lines(rackNow().graph).filter(l => l.outs.length && l.ins.length).length + ' lines' : rack.cables.length + ' cables'}, ${e.cost} cycles` : ''}</span></div>`;
}
const BLACK = [1, 3, 6, 8, 10];
function keysHtml() {
  const base = 12 * (state.oct + 1), white = [], black = [];
  for (let i = 0; i < 25; ++i) { const n = base + i, b = BLACK.includes(i % 12); (b ? black : white).push({ n, x: white.length }); }
  return `<div class="rk-keys"><button type="button" data-rk-act="hold" aria-pressed="${state.hold ? 'true' : 'false'}" title="A key stays down until another is played">Hold</button><button type="button" data-rk-act="oct-" title="An octave down">−</button><button type="button" data-rk-act="oct+" title="An octave up">+</button><div class="rk-kbd" style="--n:${white.length}">${white.map(k => `<button type="button" class="rk-w${state.key === k.n ? ' is-down' : ''}" data-rk-key="${k.n}" aria-label="Key ${k.n}"></button>`).join('')}${black.map(k => `<button type="button" class="rk-b${state.key === k.n ? ' is-down' : ''}" style="--x:${k.x}" data-rk-key="${k.n}" aria-label="Key ${k.n}"></button>`).join('')}</div></div>`;
}

function rackNow() {
  const s = song(), at = R() && s ? R().rackAt(s, state.track) : null, e = at ? s.micro[at.design] : null;
  return e ? { at, entry: e, graph: e.graph } : null;
}
/** what tells a control of the page from the others, so that it keeps the keyboard when the page is drawn again */
const HOLDS = ['data-rk-title', 'data-rk-act', 'data-rk-tab', 'data-rk-sel', 'data-rk-jack', 'data-rk-key', 'data-mx', 'data-mx-link', 'data-mx-num'];
function draw() {
  const at = document.activeElement, el = state.el; if (!el || !el.isConnected) return;
  let keep = ''; if (at && el.contains(at)) { const a = HOLDS.find(x => at.hasAttribute(x)); keep = a ? `[${a}="${CSS.escape(at.getAttribute(a))}"]` : at.dataset.rkNode ? `[data-rk-node="${CSS.escape(at.dataset.rkNode)}"][data-rk-param="${CSS.escape(at.dataset.rkParam)}"]` : ''; }
  redraw(el);
  const next = keep && el.querySelector(keep); if (next && document.activeElement !== next) next.focus({ preventScroll: true });
}
function redraw(el) {
  const scroll = el.querySelector('.rk-view'), sx = scroll ? scroll.scrollLeft : 0, sy = scroll ? scroll.scrollTop : 0;
  if (state.tab === 'eurorack') {
    if (!el.querySelector('.rk-euro')) { letGo(); el.innerHTML = `<div class="rk-page">${tabsHtml()}<div class="rk-euro"></div></div>`; bindPage(el); }
    root.S88Eurorack.mount(el.querySelector('.rk-euro'), state.host); return;
  }
  const now = rackNow();
  if (!now || !state.data) { el.innerHTML = `<div class="rk-page">${tabsHtml()}<div class="rk-empty">${esc(state.status || 'Loading')}</div></div>`; bindPage(el); return; }
  state.seen = now.entry;
  state.types = new Map(now.graph.nodes.map(n => [n.id, n.type]));
  const rack = R().rackOf(now.graph); if (root.S88Hosts) { const list = root.S88Hosts.params(song(), state.track); for (const m of rack.modules) for (const k of m.knobs) { const p = list.find(q => q.slot >= 0 && q.node === k.node && q.param === k.param); if (p) { k.value = p.value / p.scale; k.slot = p.slot; } } }
  const style = m => /^west/.test(m.face || '') ? 'west' : 'east', first = rack.modules.find(m => m.face), rows = [];
  if (now.graph.matrix) { const cords = rack.cables.filter(c => c.b !== 'OUT' && c.a !== 'KEYS'); for (const c of rack.cables) if (c.b === 'OUT') { const m = rack.modules.find(q => q.name === c.a); if (m) m.jacks = m.jacks.filter(j => j !== c.from); } rack.cables = cords; state.corded = new Set(rack.cables.flatMap(c => [c.from, c.to])); }
  for (const m of rack.modules) { if (!m.jacks.length && !m.knobs.length || now.graph.matrix && !m.face && (m.name === 'OUT' || m.name === 'KEYS')) continue; const r = m.name === 'OUT' && !m.face ? rows.length - 1 : m.row || 0; (rows[r] = rows[r] || []).push(m); }
  state.rack3 = rack;
  el.innerHTML = `<div class="rk-page">${tabsHtml()}${barHtml(rack)}<div class="rk-view"><div class="rk-size"><div class="rk-case${state.cables ? '' : ' no-cables'}">${
    rows.map((list, r) => `<div class="rk-rail${now.graph.matrix ? ' has-matrix' : ''}" data-rk-row="${r}">${now.graph.matrix ? MX().ends(now.graph, r, r < rows.length - 1) + '<svg class="mx-lines is-a" aria-hidden="true"></svg><svg class="mx-lines is-b" aria-hidden="true"></svg>' : ''}${(list || []).map(m => panelHtml(m, R().lookOf(now.graph, m.face ? style(m) : style(first || {})), now.graph)).join('')}</div>`).join('')}<svg class="rk-cables" aria-hidden="true"></svg></div></div></div>${keysHtml()}</div>`;
  if (now.graph.matrix) MX().bind(el, { g: () => (rackNow() || {}).graph, rack: () => state.rack3, el: () => state.el, edit, say });
  bindPage(el); place(); if (now.graph.matrix) MX().lines();
  const view = el.querySelector('.rk-view'); view.scrollLeft = sx; view.scrollTop = sy;
}
/** the cabinet at its scale, and its cables hung from jack to jack */
function place() {
  const el = state.el, box = el && el.querySelector('.rk-case'), view = el && el.querySelector('.rk-view'); if (!box) return;
  // (a module's stage has no height of its own: what is left of the window)
  if (state.room) el.querySelector('.rk-page').style.height = Math.max(420, root.innerHeight - el.getBoundingClientRect().top - 10) + 'px';
  const w = box.offsetWidth, h = box.offsetHeight;
  state.scale = state.fit ? clamp((view.clientWidth - 4) / w, 0.7, 1) : 1;
  box.style.transform = state.scale === 1 ? '' : `scale(${state.scale})`;
  const size = el.querySelector('.rk-size'); size.style.width = w * state.scale + 'px'; size.style.height = h * state.scale + 'px';
  hang();
}
const middle = (b, box) => { const r = b.querySelector('i').getBoundingClientRect(), o = box.getBoundingClientRect(); return { x: (r.left + r.width / 2 - o.left) / state.scale, y: (r.top + r.height / 2 - o.top) / state.scale }; };
const jackEl = (dir, node, port) => state.el.querySelector(`[data-rk-jack="${CSS.escape(dir + '|' + node + '|' + port)}"]`);
function cablePath(a, b) {
  const far = Math.hypot(b.x - a.x, b.y - a.y), sag = Math.min(90, 18 + far * 0.16), c1 = { x: a.x + (b.x - a.x) * 0.2, y: a.y + sag }, c2 = { x: a.x + (b.x - a.x) * 0.8, y: b.y + sag };
  const at = t => { const u = 1 - t; return { x: u * u * u * a.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * b.x, y: u * u * u * a.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * b.y }; };
  const p = at(0.62), q = at(0.6), turn = Math.atan2(p.y - q.y, p.x - q.x) * 180 / Math.PI;
  return { d: `M${a.x.toFixed(1)},${a.y.toFixed(1)}C${c1.x.toFixed(1)},${c1.y.toFixed(1)} ${c2.x.toFixed(1)},${c2.y.toFixed(1)} ${b.x.toFixed(1)},${b.y.toFixed(1)}`, arrow: `translate(${p.x.toFixed(1)},${p.y.toFixed(1)}) rotate(${turn.toFixed(0)})` };
}
function hang() {
  const el = state.el, box = el && el.querySelector('.rk-case'), svg = el && el.querySelector('.rk-cables'); if (!svg || !state.rack3) return;
  svg.setAttribute('width', box.offsetWidth); svg.setAttribute('height', box.offsetHeight);
  const held = state.pick && state.pick.lifted;
  svg.innerHTML = state.rack3.cables.map((c, i) => {
    if (held && c.to.node === held.to && c.to.port === held.in) return '';
    const a = jackEl('out', c.from.node, c.from.port), b = jackEl('in', c.to.node, c.to.port); if (!a || !b) return '';
    const p = middle(a, box), q = middle(b, box), path = cablePath(p, q);
    return `<g class="rk-cable is-${carries(c)}${state.sel && c.a !== state.sel && c.b !== state.sel ? ' is-far' : ''}" data-i="${i}"><path class="rk-shade" d="${path.d}"/><path class="rk-wire" d="${path.d}"/><circle class="rk-plug" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="5"/><circle class="rk-end" cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="5"/><path class="rk-arrow" d="M7,0L-5,6V-6Z" transform="${path.arrow}"/></g>`;
  }).join('') + '<path class="rk-loose" d=""/>';
}

// ======================================================================= edits, each one undo step
const say = (text, bad = false) => { state.status = text; state.bad = bad; const n = state.el && state.el.querySelector('.rk-note span'); if (n) { n.textContent = text; n.className = bad ? 'is-bad' : ''; } };
/** the patch changed by CHANGE and written back; what will not compile is refused, and says why */
function edit(label, change, done = '') {
  const now = rackNow(); if (!now) return false;
  finishTurn();
  const g = clone(now.graph); if (change(g) === false) return false;
  const r = R().editOps(song(), now.at, g);
  if (r.error) { say(sentence(r.error, now.graph.matrix ? 'line' : 'cable'), true); return false; }
  Doc().dispatch(r.ops, { label }); strike(); say(done); draw(); return true;
}
const sentence = (t, what = 'cable') => { const s = String(t).trim(), low = /[a-z]/.test(s) ? s : s.charAt(0) + s.slice(1).toLowerCase(); return /loop without/i.test(low) ? `That ${what} makes a loop. A voice has no delay to run it through, so it was not put in.` : low + (/[.!?]$/.test(low) ? '' : '.'); };

/** a knob that is one of the instrument's twelve: only its number moves, with nothing compiled */
function moved(el, value) {
  const key = el.dataset.rkNode + '.' + el.dataset.rkParam, now = rackNow(); if (!now || !(now.graph.moves || []).some(m => m.node + '.' + m.param === key)) return false;
  finishTurn(); const r = root.S88Hosts.setOps(song(), state.track, key, value); if (r.ops.length) Doc().dispatch(r.ops, { label: el.getAttribute('aria-label') || 'Knob', merge: 'rack ' + state.track + ' ' + key }); return true;
}
/** a knob turned: heard as it moves (the held voice takes the new number), written once when it comes to rest */
function turn(el, value, done) {
  if (root.S88Hosts && moved(el, value)) return;
  const node = el.dataset.rkNode, name = el.dataset.rkParam, num = value / (Number(el.dataset.rkScale) || 1);
  if (state.turn && (state.turn.node !== node || state.turn.name !== name)) finishTurn();
  if (!state.turn) { const now = rackNow(); if (!now) return; state.turn = { node, name, at: now.at, was: now.entry, graph: clone(now.graph), next: 0, end: 0, label: el.getAttribute('aria-label') || 'Knob' }; }
  const t = state.turn; R().param(t.graph, root.S88Micro.NODES, { id: node, name, value: num });
  if (!t.next) t.next = setTimeout(() => { t.next = 0; if (state.turn !== t) return; const r = R().editOps(song(), t.at, t.graph, { gain: true, quick: true }); if (!r.error) Doc().dispatch(r.ops, { label: t.label, history: false }); }, 50);
  clearTimeout(t.end); if (done) finishTurn(); else t.end = setTimeout(finishTurn, 500);
}
function finishTurn() {
  const t = state.turn; if (!t) return; state.turn = null; clearTimeout(t.next); clearTimeout(t.end);
  Doc().dispatch([O().set(['micro', t.at.design], t.was)], { label: t.label, history: false });
  const r = R().editOps(song(), t.at, t.graph); if (r.error) { say(sentence(r.error), true); draw(); return; }
  Doc().dispatch(r.ops, { label: t.label });
  const code = e => e.wave.code.map(c => c.slice(0, 4).join()).join(';');
  if (state.key && code(r.entry) !== code(t.was)) strike(); // (another program, not the same with a new number: the held key starts it)
  state.seen = (rackNow() || {}).entry;
}

// ======================================================================= racks mounted on a track
const cache = new Map();
const fetchText = async path => { if (!cache.has(path)) { const r = await fetch(path); if (!r.ok) throw new Error('Could not read ' + path); cache.set(path, await r.text()); } return cache.get(path); };
const lib = name => { const at = state.data.libs[name]; return at ? fetchText('spl/libraries/' + at) : null; };
let loading = null;
const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Could not load ' + src)); document.body.appendChild(s); });
const ready = () => loading = loading || (async () => {
  if (!state.data) state.data = await (await fetch('spl/racks.json')).json();
  if (!root.S88Micro) await script('os/core/micro.js');
  if (!root.S88Racks) await script('os/core/racks.js');
  Doc().listeners.push(() => { Promise.resolve().then(refresh); });
})().catch(e => { loading = null; throw e; });

const melodic = t => t && t.mode !== 3 && t.mode !== 4;
const empty = t => (t.patterns || []).every(p => !p || !(p.notes || []).length);
/** the track a rack goes on: the one this page has, or one that plays nothing yet, or a new one, or the current one */
function trackFor(s, taken = []) {
  const free = i => melodic(s.tracks[i]) && !taken.includes(i);
  if (free(state.track) && R().rackAt(s, state.track)) return state.track;
  const e = s.tracks.findIndex((t, i) => free(i) && empty(t) && !R().rackAt(s, i)); if (e >= 0) return e;
  if (s.tracks.length < 8) return s.tracks.length;
  const now = state.host && state.host.melodicTrack ? state.host.melodicTrack() : 0; return free(now) ? now : s.tracks.findIndex((_, i) => free(i));
}
const same = (a, b) => JSON.stringify((a || []).map(n => [n.s, n.n, n.l, n.v])) === JSON.stringify((b || []).map(n => [n.s, n.n, n.l, n.v]));
/** rack file ID built from its script and put on track T (its own choice when none); FRESH: even if a track has it already */
async function mountRack(id, { track = null, fresh = false } = {}) {
  if (state.busy) return false; state.busy = true;
  const info = () => state.data.racks.find(r => r.id === id);
  try {
    await ready(); const it = info(); if (!it) throw new Error('There is no rack called ' + id);
    finishTurn(); letGo();
    state.tab = it.cabinet || 'small'; state.rack = id; state.sel = ''; state.pick = null; state.status = ''; state.bad = false;
    const s = song(), have = s.tracks.findIndex((_, i) => { const at = R().rackAt(s, i); return at && s.micro[at.design].name === it.design; });
    if (!fresh && track == null && have >= 0) { state.track = have; return true; }
    const b = await R().run(await fetchText('spl/racks/' + id + '.spl'), { lib });
    if (!b.ok) throw new Error(it.title + ', line ' + b.line + ': ' + b.error);
    Doc().sync(); const from = Doc().history.length, taken = [], over = [];
    for (const x of b.built) {
      const cur = song(), t = track != null && !taken.length ? track : fresh && !taken.length && state.track >= 0 ? state.track : trackFor(cur, taken);
      if (t === cur.tracks.length) {
        const tr = M().newTrack(t, { name: it.title.toUpperCase().slice(0, 16), mode: 0, level: 80 });
        Doc().dispatch([O().set(['tracks'], cur.tracks.concat([tr])), O().set(['scenes'], (cur.scenes || []).map(sc => Object.assign({}, sc, { pats: (sc.pats || []).concat([0]) })))], { label: 'ADD TRACK' });
      }
      else if (!R().rackAt(cur, t) && !empty(cur.tracks[t])) over.push((t + 1) + ' ' + cur.tracks[t].name);
      const p = (song().tracks[t].patterns || [])[0], own = p && p.notes && p.notes.length && !same(p.notes, state.notes);
      const ops = R().mountOps(song(), t, x, { notes: !own }); if (!ops.length) throw new Error('The song holds 64 designs, and has them all');
      Doc().dispatch(ops, { label: it.title.toUpperCase() });
      if (!taken.length) { state.track = t; state.notes = clone(x.notes); } taken.push(t);
    }
    Doc().collapse(from, it.title.toUpperCase());
    if (over.length) state.status = 'It plays track ' + over.join(' and ') + ', with the notes that were there. Undo brings back the old sound.';
    return true;
  } catch (e) { state.status = String(e && e.message || e); state.bad = true; return false; }
  finally { state.busy = false; draw(); if (state.host && state.host.changed) state.host.changed(state.track); }
}

// ======================================================================= the key
function strike() { if (state.key) { const n = state.key; letGo(true); press(n); } }
function press(n) {
  letGo(true); const E = M(); if (!E) return; state.key = n;
  try { if (E.start) E.start(); E.noteOn(state.track, n, 104); } catch (_) { /* no engine yet */ }
  showKeys(); clearInterval(state.watch); state.watch = setInterval(() => { if (!state.el || !state.el.isConnected || !state.el.offsetParent) letGo(); }, 400); // (the page left with a key down)
}
function letGo(quiet) { clearInterval(state.watch); if (!state.key) return; try { M().noteOff(state.track, state.key); } catch (_) { /* no engine */ } state.key = 0; if (!quiet) showKeys(); }
function showKeys() { if (state.el) state.el.querySelectorAll('[data-rk-key]').forEach(b => b.classList.toggle('is-down', Number(b.dataset.rkKey) === state.key)); }

// ======================================================================= the hands
const jackOf = b => { const [dir, node, port] = b.dataset.rkJack.split('|'), m = state.rack3.modules.find(x => x.name === b.dataset.rkMod); return { module: m.name, jack: m.jacks.find(j => j.dir === dir && j.node === node && j.port === Number(port)) }; };
/** a cable between two jacks, either way round */
function patch(a, b, lifted) {
  const from = a.jack.dir === 'out' ? a : b, to = from === a ? b : a;
  if (from.jack.dir === to.jack.dir) { say(a.jack.dir === 'out' ? 'A cable goes from an output to an input, and both of those are outputs.' : 'A cable goes from an output to an input, and both of those are inputs.', true); return false; }
  return edit('PATCH ' + from.module + ' ' + from.jack.name, g => {
    const N = root.S88Micro.NODES; if (lifted) R().unwire(g, N, lifted);
    if (from.jack.node === to.jack.node) return false;
    R().wire(g, N, { from: from.jack.node, out: from.jack.port, to: to.jack.node, in: to.jack.port }); return true;
  }, from.module + ' ' + from.jack.name + ' into ' + to.module + ' ' + to.jack.name);
}
function drop(pick) {
  state.pick = null;
  if (pick && pick.lifted) edit('UNPLUG ' + pick.module + ' ' + pick.jack.name, g => { R().unwire(g, root.S88Micro.NODES, pick.lifted); return true; }, pick.module + ' ' + pick.jack.name + ' unplugged'); else draw();
}
function startCable(ev, b) {
  ev.preventDefault(); b.focus({ preventScroll: true });
  const j = jackOf(b), held = state.pick;
  if (held) { // the second jack of a click and a click
    state.pick = null; const back = held.lifted && held.lifted.to === j.jack.node && held.lifted.in === j.jack.port && j.jack.dir === 'in';
    if (back || held.jack === j.jack || !patch(held, j, held.lifted)) draw(); return;
  }
  const cable = j.jack.dir === 'in' && state.rack3.cables.find(c => c.to.node === j.jack.node && c.to.port === j.jack.port);
  state.pick = cable ? { module: cable.a, jack: cable.from, lifted: { to: j.jack.node, in: j.jack.port } } : { module: j.module, jack: j.jack };
  hang(); const box = state.el.querySelector('.rk-case'), src = jackEl(state.pick.jack.dir, state.pick.jack.node, state.pick.jack.port), a = middle(src, box), at = { x: ev.clientX, y: ev.clientY }; let moved = false;
  src.classList.add('is-held');
  const loose = e => { const o = box.getBoundingClientRect(), p = { x: (e.clientX - o.left) / state.scale, y: (e.clientY - o.top) / state.scale }, line = state.el.querySelector('.rk-loose'); if (line) line.setAttribute('d', (state.pick && state.pick.jack.dir === 'in' ? cablePath(p, a) : cablePath(a, p)).d); };
  const move = e => { if (!state.pick) { stop(); return; } if (Math.hypot(e.clientX - at.x, e.clientY - at.y) > 5) moved = true; if (moved || state.pick.stay) loose(e); };
  const up = e => {
    if (!state.pick) { stop(); return; }
    const over = document.elementFromPoint(e.clientX, e.clientY), to = over && over.closest && over.closest('[data-rk-jack]');
    if (!moved) { state.pick.stay = true; say(cable ? 'The cable is in your hand. Click another input, or an empty place to take it out.' : 'Now click the ' + (j.jack.dir === 'out' ? 'input it goes to.' : 'output it comes from.')); document.removeEventListener('pointerup', up); return; }
    stop(); const pick = state.pick; state.pick = null;
    if (to && to !== b) { if (!patch(pick, jackOf(to), pick.lifted)) draw(); } else if (to === b) draw(); else drop(pick);
  };
  const stop = () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); };
  document.addEventListener('pointermove', move); document.addEventListener('pointerup', up);
}
function neighbours(name) { const rows = [...state.el.querySelectorAll('.rk-rail')].map(r => [...r.querySelectorAll('[data-rk-module]')].map(m => m.dataset.rkModule).filter(n => !['KEYS', 'PANEL', 'OUT'].includes(n))), row = rows.findIndex(r => r.includes(name)); return { rows, row, i: row < 0 ? -1 : rows[row].indexOf(name) }; }
function shift(way) {
  const n = state.sel, { rows, row, i } = neighbours(n); if (row < 0) return;
  let to = row, before;
  if (way === 'left') { if (!i) return; before = rows[row][i - 1]; }
  if (way === 'right') { if (i === rows[row].length - 1) return; before = rows[row][i + 2]; }
  if (way === 'up') { if (!row) return; to = row - 1; before = rows[to][i]; }
  if (way === 'down') { if (row === rows.length - 1 && rows[row].length === 1) return; to = row + 1; before = (rows[to] || [])[i]; }
  edit('MOVE ' + n, g => R().moveModule(g, n, to, before));
}
function dragModule(ev, b) {
  const name = b.dataset.rkTitle, at = { x: ev.clientX, y: ev.clientY }; let moved = false, spot = null;
  if (['KEYS', 'PANEL', 'OUT'].includes(name)) return;
  const mark = () => { state.el.querySelectorAll('.is-before, .is-into').forEach(x => x.classList.remove('is-before', 'is-into')); };
  const move = e => {
    if (!moved && Math.hypot(e.clientX - at.x, e.clientY - at.y) < 6) return; moved = true; b.parentElement.classList.add('is-lifted'); mark(); spot = null;
    const over = document.elementFromPoint(e.clientX, e.clientY), rail = over && over.closest('.rk-rail'); if (!rail) return;
    const next = [...rail.querySelectorAll('[data-rk-module]')].find(p => { const r = p.getBoundingClientRect(); return p.dataset.rkModule !== name && !['KEYS', 'PANEL'].includes(p.dataset.rkModule) && e.clientX < r.left + r.width / 2; });
    spot = { row: Number(rail.dataset.rkRow), before: next && next.dataset.rkModule !== 'OUT' ? next.dataset.rkModule : undefined }; (next || rail).classList.add(next ? 'is-before' : 'is-into');
  };
  const up = () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); mark();
    if (!moved) { state.sel = state.sel === name ? '' : name; draw(); } else if (!spot || !edit('MOVE ' + name, g => R().moveModule(g, name, spot.row, spot.before))) draw(); };
  document.addEventListener('pointermove', move); document.addEventListener('pointerup', up);
}
async function addModule(def) {
  const now = rackNow(); if (!now || state.busy) return; finishTurn(); state.busy = true;
  try {
    const row = state.sel ? Math.max(0, neighbours(state.sel).row) : 0, r = await R().addModule(now.graph, def, row, lib);
    if (!r.ok) { say(sentence(r.error), true); return; }
    if (state.sel) { const rows = neighbours(state.sel); R().moveModule(r.graph, r.name, row, rows.rows[row][rows.i + 1]); }
    const e = R().editOps(song(), now.at, r.graph); if (e.error) { say(sentence(e.error), true); return; }
    // (springs or repeats the module brings: the machine's insert on the track, when it has none)
    const tr = song().tracks[state.track], list = (tr.inserts || []).filter(q => q && q.type !== 'OFF'), more = r.inserts.filter(t => !list.some(q => q.type === t)).map(type => M().insert({ type }));
    if (more.length && list.length + more.length <= 3) e.ops.push(O().set(['tracks', state.track, 'inserts'], more.concat(list)));
    Doc().dispatch(e.ops, { label: 'ADD ' + r.name }); state.sel = r.name; say(r.name + ' added. Patch it to be heard.');
  } finally { state.busy = false; draw(); const m = state.el.querySelector('.rk-mod.is-sel'); if (m) m.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
}
const ACTS = {
  again: () => mountRack(state.rack, { fresh: true }),
  cables: () => { state.cables = !state.cables; draw(); }, fit: () => { state.fit = !state.fit; draw(); },
  undo: () => { finishTurn(); if (Doc().canUndo && Doc().canUndo()) { Doc().undo(); say(''); draw(); } },
  left: () => shift('left'), right: () => shift('right'), up: () => shift('up'), down: () => shift('down'),
  remove: () => { const n = state.sel; state.sel = ''; if (!edit('REMOVE ' + n, g => R().removeModule(g, n), n + ' taken out')) draw(); },
  hold: () => { state.hold = !state.hold; if (!state.hold) letGo(); draw(); }, 'oct-': () => { state.oct = clamp(state.oct - 1, 0, 6); letGo(); draw(); }, 'oct+': () => { state.oct = clamp(state.oct + 1, 0, 6); letGo(); draw(); },
};
function bindPage(el) {
  if (HW() && HW().bindKnobs) HW().bindKnobs(el.querySelector('.rk-case') || el, (k, v, info) => { turn(k, v, !!(info && info.done)); const names = k.getAttribute('aria-label') || '', m = state.rack3.modules.find(x => names.startsWith(x.name + ' ') && x.knobs.some(q => q.node === k.dataset.rkNode && q.param === k.dataset.rkParam)), q = m && m.knobs.find(x => x.node === k.dataset.rkNode && x.param === k.dataset.rkParam), d = q && R().dial(q, state.types.get(q.node) || '', m.name);
    const text = d ? reading(v, d) : null; if (text) say(names + ': ' + text); return text; });
  if (el._rkBound) return; el._rkBound = true;
  el.addEventListener('pointerdown', ev => {
    if (state.tab === 'eurorack' || ev.button > 0 || !ev.target.closest) return;
    const j = ev.target.closest('[data-rk-jack]'), t = ev.target.closest('[data-rk-title]'), k = ev.target.closest('[data-rk-key]');
    if (j) startCable(ev, j);
    else if (state.pick) { const p = state.pick; drop(p); }
    else if (t) dragModule(ev, t);
    else if (k) { const n = Number(k.dataset.rkKey); if (state.hold && state.key === n) letGo(); else { press(n); if (!state.hold) document.addEventListener('pointerup', () => letGo(), { once: true }); } }
  });
  el.addEventListener('click', ev => {
    if (ev.detail === 0) { // (Enter or Space: a click with no pointer)
      const j = ev.target.closest('[data-rk-jack]'), t = ev.target.closest('[data-rk-title]'), k = ev.target.closest('[data-rk-key]');
      if (j) { const x = jackOf(j), held = state.pick; if (held) { state.pick = null; if (!patch(held, x, held.lifted)) draw(); } else { state.pick = x; j.classList.add('is-held'); say('Now choose the ' + (x.jack.dir === 'out' ? 'input it goes to.' : 'output it comes from.')); } return; }
      if (t) { const n = t.dataset.rkTitle; state.sel = state.sel === n ? '' : n; draw(); return; }
      if (k) { const n = Number(k.dataset.rkKey); if (state.key === n) letGo(); else press(n); return; }
    }
    const tab = ev.target.closest('[data-rk-tab]'), act = ev.target.closest('[data-rk-act]'), sw = ev.target.closest('.rk-sw');
    if (tab) { const id = tab.dataset.rkTab; if (id === 'eurorack') { finishTurn(); letGo(); state.tab = id; draw(); } else { if (root.S88Eurorack && root.S88Eurorack.stopAll) root.S88Eurorack.stopAll(); const c = cabinetsOf().find(x => x.id === id), mine = c.patches.find(p => p.id === state.rack) || c.patches[0]; mountRack(mine.id); } }
    else if (act) ACTS[act.dataset.rkAct]();
    else if (sw) { const on = sw.getAttribute('aria-pressed') !== 'true'; edit(sw.getAttribute('aria-label'), g => { R().param(g, root.S88Micro.NODES, { id: sw.dataset.rkNode, name: sw.dataset.rkParam, value: on ? 1 : 0 }); return true; }, sw.getAttribute('aria-label') + (on ? ' on' : ' off')); }
  });
  el.addEventListener('change', ev => {
    const q = ev.target.closest('[data-rk-sel]'); if (!q) return;
    if (q.dataset.rkSel === 'patch') mountRack(q.value, { fresh: true });
    else if (q.dataset.rkSel === 'add' && q.value !== '') addModule(state.data.modules[Number(q.value)]);
    else if (q.dataset.rkSel === 'track') {
      const s = song(), t = q.value === NEW_TRACK ? s.tracks.length : Number(q.value), at = R().rackAt(s, t); letGo(); finishTurn();
      if (at) { state.track = t; const it = state.data.racks.find(r => r.design === s.micro[at.design].name); if (it) { state.rack = it.id; state.tab = it.cabinet || 'small'; } draw(); } else mountRack(state.rack, { track: t });
    }
  });
  el.addEventListener('keydown', ev => {
    if (state.tab === 'eurorack' || ev.target.closest('input, select')) return;
    if (ev.key === 'Escape' && state.pick) { const p = state.pick; p.lifted = null; drop(p); ev.stopPropagation(); }
    else if ((ev.key === 'Delete' || ev.key === 'Backspace') && state.sel && !ev.target.closest('.hw-ctl, .hw-knob')) { ACTS.remove(); ev.preventDefault(); ev.stopPropagation(); }
  });
  if (root.ResizeObserver) new ResizeObserver(() => { if (state.el === el && state.tab !== 'eurorack') place(); }).observe(el);
}

/** the page in CONTAINER: called at each of the Studio's own draws, so it draws again only when the song's rack has changed */
function mount(container, host) {
  if (!container) return;
  state.host = host; const same = state.el === container && container.querySelector('.rk-page'); state.el = container;
  if (!same) { if (state.only) state.tab = 'eurorack'; state.only = false; state.room = false; if (state.tab !== 'eurorack') ready().then(draw, () => {}); draw(); if (!state.data) ready().then(() => { const n = container.querySelector('.rk-tabs'); if (n) n.outerHTML = tabsHtml(); }, () => {}); return; }
  if (state.tab === 'eurorack') { draw(); return; }
  refresh();
}
/** the song changed under the page (an undo, another surface's edit) */
function refresh() {
  if (!state.el || !state.el.isConnected || state.tab === 'eurorack' || state.turn || state.busy || state.pick || !R()) return;
  const now = rackNow(); if (now ? now.entry !== state.seen : state.seen) { state.seen = null; if (!now) state.status = 'This track has no rack now. Choose a cabinet above.'; draw(); }
}
/** track T's rack in an instrument's window: its own page, without the other racks */
function mountTrack(container, t, host) {
  if (state.el === container && state.only && state.track === t && container.querySelector('.rk-page')) { refresh(); return; }
  Object.assign(state, { el: container, host, only: true, room: false, track: t, sel: '', pick: null, status: '', bad: false, seen: null });
  container.innerHTML = '<div class="rk-page"><div class="rk-empty">Loading</div></div>'; bindPage(container);
  ready().then(() => { if (state.el !== container) return; const at = R().rackAt(song(), t), it = at && state.data.racks.find(r => r.design === song().micro[at.design].name); state.rack = it ? it.id : ''; state.tab = it ? it.cabinet || 'small' : 'small'; draw(); }, () => {});
}
/** a rack file opened as a module (SYS > MODULES, SYSTEM's RUN, #/open/room/ID): the same page, with it on its track */
function mountRoom(container, id, host) {
  if (state.el === container && state.room === id && container.querySelector('.rk-page')) { mount(container, host); return; }
  state.only = false; state.el = container; state.host = host; state.room = id; state.tab = 'small'; state.status = ''; state.seen = null;
  container.innerHTML = '<div class="rk-page"><div class="rk-empty">Loading</div></div>'; bindPage(container);
  mountRack(id);
}

root.S88RackStudio = { mount, mountRoom, mountTrack, ready, refresh, fetchText, lib, rackOfRoom, mountRack, layout, carries, state, H, BODY, stopAll: () => { finishTurn(); letGo(); } };
})(typeof window !== 'undefined' ? window : globalThis);
