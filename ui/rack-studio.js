// STELLATE 88: THE CABINETS (SYS > RACK; docs/RACKS.md). A rack is a voice design in the song (song.micro), played by a
// track through the engine: here its modules stand in their rows as panels, with their knobs, stages and jacks, and the
// cables run from each output to the input it feeds. Every change is an edit of the song: one undo step, saved with it.
// The patch itself, its edits, and a rack's SPL script run on a song of its own are ui/os/core/racks.js, which DESIGN on
// the machine uses too; what the racks and modules are is ui/spl/racks.json (npm run spl:index). A rack in a Eurorack case
// (docs/EURORACK.md) is drawn to scale, with a drawer of modules, by ui/rack-case.js. Exports window.S88RackStudio.
(function (root) {
'use strict';

const F = () => root.S88RackFaces, LP = () => root.S88RackLamps, RK = () => root.S88RackKit, HW = () => root.S88HwControls, CP = () => root.S88CasePage, CU = () => root.S88RackCubePage, MX = () => root.S88MatrixPage, RP = () => root.S88RackPanel, PT = () => root.S88Parts, R = () => root.S88Racks, Doc = () => root.S88Doc, O = () => root.S88Ops, M = () => root.S88;
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const clone = x => JSON.parse(JSON.stringify(x));
const song = () => M() && M().song;
const NEW_TRACK = '+';
/** the rack file a module of SYS stands for, or '' */
const rackOfRoom = (id, path) => (/^spl\/racks\/(.+)\.spl$/.exec(path) || [])[1] || '';

const state = {
  data: null,      // racks.json
  tab: 'eurorack', // a cabinet's id, or 'small'
  rack: '',        // the rack file shown ('' the one the track has)
  track: -1,
  scale: 1, fit: root.matchMedia && root.matchMedia('(pointer: coarse)').matches ? '' : 'wide', cables: true, // (fit: 'wide' as wide as the page and no smaller than can be read; 'all' the whole of it; '' the scale chosen)
  side: '',        // the drawer open: 'cube' or 'slots' (a case's own are ui/rack-case.js's)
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

// (a panel's layout is ui/os/core/rack-case.js's; its caps, colours and sections ui/kit/rack-faces.js's)
const H = 372, KS = () => root.S88RackCase, layout = (m, dialOf) => (m.euro != null ? KS().panel(m, dialOf) : KS().layout(m, dialOf, { face: F().of(m), size: p => F().size(m, p.name) }));
/** a knob's dial, of the sort the real panel has */
const dialFor = (m, k, types) => F().dial(m, k, R().dial(k, types.get(k.node) || '', m.name));

/** what a cable carries, by the jacks it joins: a sound, a control voltage, or a trigger */
const PULSES = /TRIG|GATE|PULSE|^STAGE|CLOCK|SHIFT|RESET|START|ADVANCE|STOP|PEAK|^HITS|^REST$|^COIN$|^T OUT|^END$|^V TRIG/;
const VOLTS = /CV|^ROW|PITCH|FREQ|^ENV|PRESSURE|WIDTH|STEPPED|SMOOTH|FLUCT|STORED|QUANT|HELD|RANDOM|WANDER|INV|RAMP|VEL|MOD$/;
const FUNCS = /ENV|281|280|248|911|SEQ|KEYBOARD|RIBBON|LFO|ATTENUATOR|256|257|RANDOM|UNCERTAINTY|TOUCH|FOLLOWER|FUNC|CV MIX|PANEL|SLOPES|OFFSETS|GLIDE|QUANTISER|SAMPLE HOLD|SWITCH|KEYS/;
function carries(c) {
  if (c.kind === 'j') return 'joint'; // (each end feels the other)
  if (PULSES.test(c.from.name) || PULSES.test(c.to.name) || /TRIGGERS|LOGIC/.test(c.a)) return 'pulse';
  return c.kind === 'c' || VOLTS.test(c.from.name) || FUNCS.test(c.a) ? 'cv' : 'audio';
}

// ======================================================================= drawing
/** what a jack is called aloud: its module and name, which way it goes, and what is in it */
function jackSay(m, j) {
  const ends = (state.rack3 ? state.rack3.cables : []).filter(c => (j.dir === 'out' ? c.from : c.to).node === j.node && (j.dir === 'out' ? c.from : c.to).port === j.port).map(c => (j.dir === 'out' ? c.b + ' ' + c.to.name : c.a + ' ' + c.from.name));
  return m.name + ' ' + j.name + ', ' + (j.dir === 'out' ? 'output' : 'input') + ', ' + (ends.length ? (j.dir === 'out' ? 'to ' : 'from ') + ends.join(' and ') : 'free');
}
const jackHtml = (m, j, label, bare) => {
  const held = state.pick, on = held && held.module === m.name && held.jack.node === j.node && held.jack.port === j.port && held.jack.dir === j.dir;
  return `<button type="button" class="rk-jack is-${j.dir}${j.kind === 'j' ? ' is-joint' : ''}${j.wired ? ' is-wired' : ''}${on ? ' is-held' : ''}" data-rk-jack="${j.dir}|${esc(j.node)}|${j.port}" data-rk-mod="${esc(m.name)}" tabindex="-1" aria-label="${esc(jackSay(m, j))}" title="${esc(m.name + ' ' + j.name)}: ${j.dir === 'out' ? 'an output. Drag a cable from it, or click it and then an input.' : j.wired ? 'an input with a cable. Click it to pull the cable out.' : 'an input. Drag a cable to it.'}"><i${state.worn ? '' : ` style="--ring:${F().jack(m, j)}"`} class="is-${F().carries(m, j)}"></i>${label == null ? '' : `<span>${esc(label)}</span>`}</button>${bare ? '' : F().sign(m, j.name)}`;
};
/** a control's reading, V in the units shown */
const reading = (v, d) => {
  if (d.names) return d.names[clamp(Math.round(v), 0, d.names.length - 1)];
  const a = Math.abs(v), n = x => String(Number(x.toFixed(Math.abs(x) >= 100 ? 0 : Math.abs(x) >= 10 ? 1 : 2)));
  if (a >= 1e6) return n(v / (a >= 1e9 ? 1e9 : 1e6)) + (a >= 1e9 ? 'G' : 'M');
  if (d.unit === 'Hz' && a >= 1000) return n(v / 1000) + ' kHz';
  if (d.unit === 'ms' && a >= 1000) return n(v / 1000) + ' s';
  return n(v) + (d.unit === '%' || d.unit === 'x' ? d.unit : d.unit ? ' ' + d.unit : '');
};
function controlHtml(m, p, label, size, length) {
  const k = p.knob, d = p.dial, hw = HW(), tint = state.worn ? 'var(--rk-cap)' : F().tint(m, k.name), attrs = { 'data-rk-node': k.node, 'data-rk-param': k.param, 'data-rk-scale': d.scale };
  const at = Object.entries(attrs).map(([a, v]) => ` ${a}="${esc(v)}"`).join(''), name = m.name + ' ' + k.name;
  if (d.kind === 'switch') { const on = k.value >= 0.5; return `<button type="button" class="rk-sw${on ? ' is-on' : ''}" aria-pressed="${on}" aria-label="${esc(name)}" title="${esc(name)}: ${on ? 'on' : 'off'}" style="--tint:${tint}"${at}>${label ? `<span>${esc(label)}</span>` : ''}<i></i></button>`; }
  const o = { skin: 'm32', size, label: label || '', name, min: d.min, max: d.max, step: d.step, value: k.value * d.scale, def: k.value * d.scale, unit: d.unit, curve: d.curve, valueText: reading(k.value * d.scale, d), attrs };
  // (three places are a switch thrown three ways: a short slot)
  const slide = d.kind === 'slider' || d.kind === 'choice', ends = slide && label && !d.names && m.euro == null ? `<span class="rkf-ends" aria-hidden="true"><b>${F().short(d.max, d.unit)}</b><b>${F().short(d.min, d.unit)}</b></span>` : '';
  const html = slide ? hw.renderSliderHtml(Object.assign(o, { length: d.kind === 'choice' ? 24 : length })).replace(/( style=")/, `$1--k-cap:${tint};--k-acc:${state.worn ? 'var(--rk-acc)' : 'var(--fill)'};`) + ends : F().dress(hw.renderKnobHtml(o), m, k.name, d, size, !label, state.worn);
  return html.includes('data-rk-node') ? html : html.replace(/^(<\w+)/, '$1' + at); // (an older set of controls takes no attributes)
}
/** a module's lamps, by the name of what each is of */
const lampsOf = m => { const lit = new Map(); for (const l of state.lamps || []) if (l.module === m.name) lit.set(l.of, (lit.get(l.of) || []).concat(l)); return name => LP().html(lit.get(name)); };
/** a module of a matrix rack: a jack is a slider above or below, and on the panel only when a cord is in it (ui/kit/rack-panel.js) */
const matrixSpec = (g, types, corded) => m => RP().spec(m, { g, types, corded, dial: (m, k) => dialFor(m, k, types) });
function matrixHtml(m, look, g, at) {
  const P = F().plate(m, look, true); state.worn = false;
  return RP().html(matrixSpec(g, state.types, state.corded)(m), { at, sel: state.sel === m.name, plate: look.plate, reading, jack: (j, name) => jackHtml(m, j, name, true), lamps: lampsOf(m), style: `--ink:${look.ink};--ring:${P.ring};` });
}
function panelHtml(m, look, g) {
  const euro = m.euro != null;
  const by = state.types, L = layout(m, k => dialFor(m, k, by)), px = v => `${Math.round(v)}px`, own = state.worn = !euro && F().worn(g || state.graph, look), P = F().plate(m, look, own || euro);
  const lamps = lampsOf(m);
  const tables = L.tables.map(t => { const steps = t.rows.some(r => r.kind === 'slider') && t.gutter;
    return `<div class="rk-table${t.cols.length > 4 ? ' is-many' : ''}" style="left:${px(t.x)};top:0;width:${px(t.w)}"><div class="rk-cols" style="padding-left:${px(t.gutter)}">${t.cols.map(c => `<b class="rkf-col" style="width:${t.cw}px"><u>${esc(c)}</u>${t.staged ? lamps('STAGE ' + c) : ''}</b>`).join('')}</div>${
      t.rows.map(r => { const d = r.kind === 'slider' && r.cells.find(Boolean).dial; return `<div class="rk-row is-${r.kind}" style="top:${px(r.y)};height:${px(r.h)}">${t.gutter ? `<em style="width:${px(t.gutter)}">${esc(r.label)}${steps && d && !euro && t.gutter > 11 ? `<span class="rkf-ends" aria-hidden="true"><b>${F().short(d.max, d.unit)}</b><b>${F().short(d.min, d.unit)}</b></span>` : ''}</em>` : ''}${r.cells.map(p => `<span style="width:${t.cw}px">${!p ? '' : (p.jack ? jackHtml(m, p.jack, null, true) : controlHtml(m, p, '', 'sm', r.h - (t.cols.length > 4 ? 12 : 24))) + (t.staged && r.label === 'STAGE' ? '' : lamps(p.name))}</span>`).join('')}</div>`; }).join('')}</div>`; }).join('');
  const cells = L.cells.map(c => `<div class="rk-cell is-${c.kind}${c.part.size && c.part.size !== 'sm' ? ' is-' + c.part.size : ''}" style="left:${px(c.x)};top:${px(c.y)};width:${c.w}px;height:${c.h}px">${c.part.jack ? jackHtml(m, c.part.jack, c.part.name) : controlHtml(m, c.part, c.part.name, c.part.size || 'sm', c.h - 38)}${lamps(c.part.name)}</div>`).join('');
  const marks = L.marks.map(k => `<div class="rkf-mark${k.title ? '' : ' is-line'}${k.first ? ' is-first' : ''}" style="left:${px(k.x)};top:${px(k.y)};width:${px(k.w)}">${k.title ? `<b>${esc(k.title)}</b>${k.sign ? F().draw(k.sign) : ''}` : ''}</div>`).join('') + L.posts.map(x => `<div class="rkf-post" style="left:${px(x)}"></div>`).join('');
  return `<section class="rk-mod is-${F().styleOf(m)}${euro ? ' is-euro' : ''}${state.sel === m.name ? ' is-sel' : ''}" data-rk-module="${esc(m.name)}" style="width:${L.w}px;--plate:${P.plate};--ink:${P.ink};--head:${P.head};--line:${P.line};--out:${P.out};--outink:${P.outInk};--ring:${P.ring};--rk-cap:${P.cap};--rk-skirt:${look.skirt || '#111111'};--rk-ptr:${look.pointer || '#ffffff'};--rk-acc:${P.acc};--rk-trk:${P.slot}">
    <button type="button" class="rk-title" data-rk-title="${esc(m.name)}" title="${esc(m.name)}. Click to pick it; drag it to another place.">${esc(m.name)}</button><div class="rk-body">${marks}${tables}${cells}</div></section>`;
}
const ORDER = ['eurorack', 'cabinet-55', 'cabinet-35', 'cabinet-15', 'matrix-cabinet', 'west-cabinet', 'west-suitcase'];
const cabinetsOf = () => {
  const d = state.data; if (!d) return [];
  const named = [...new Set(d.racks.map(r => r.cabinet).filter(Boolean))].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  return named.map(id => ({ id, title: d.racks.find(r => r.id === id).title, patches: d.racks.filter(r => r.cabinet === id) })).concat([{ id: 'small', title: 'Small racks', patches: d.racks.filter(r => !r.cabinet) }]);
};
/** the patch in hand, drawn, in the bar */
const patchPic = () => (RK() ? RK().patchPicture(state.rack) : '');
const opt = (v, label, on) => `<option value="${esc(v)}"${on ? ' selected' : ''}>${esc(label)}</option>`;
function tabsHtml() {
  if (state.only) return '';
  return `<nav class="rkb rk-tabs" aria-label="Racks"><div class="k-seg k-rove" role="toolbar" aria-label="Racks">${cabinetsOf().map(c => `<button type="button" class="k-seg-btn rk-tab${state.tab === c.id ? ' active' : ''}" data-rk-tab="${c.id}" aria-pressed="${state.tab === c.id}">${esc(c.title)}</button>`).join('')}</div></nav>`;
}
function barHtml(rack) {
  const s = song(), cab = cabinetsOf().find(c => c.id === state.tab), about = (state.data.racks.find(r => r.id === state.rack) || {}).about || '';
  const tracks = s.tracks.map((t, i) => (t.mode === 3 || t.mode === 4 ? '' : opt(i, (i + 1) + ' ' + t.name, i === state.track))).join('') + (s.tracks.length < (window.S88.MAX_TRACKS || 8) ? opt(NEW_TRACK, 'New track', false) : '');
  const e = state.seen, cased = !!rackNow().graph.case, matrix = rackNow().graph.matrix, now = cab && cab.patches.find(p => p.id === state.rack), btn = (act, label, more = '') => `<button type="button" class="p-btn" data-rk-act="${act}"${more}>${label}</button>`;
  const way = (act, sign, name) => btn(act, sign, ` title="${name}" aria-label="${name}"`);
  return `<div class="rkb">
    ${state.only ? '' : `<button type="button" class="p-btn rkb-patch" data-rk-sel="patch" value="${esc(state.rack)}" aria-haspopup="dialog" aria-label="Patch: ${esc(now ? now.title : '')}. Change it"><span class="rkb-pic" aria-hidden="true">${patchPic()}</span><span>${esc(now ? now.title : 'PATCH')}</span><i aria-hidden="true">▾</i></button>
    <label class="rkb-lbl">Track <select class="p-field" data-rk-sel="track">${tracks}</select></label>`}
    ${CU().buttons()}${cased ? CP().buttons() : '<button type="button" class="p-btn" data-rk-sel="add" aria-haspopup="dialog">+ MODULE</button>'}
    ${rackNow().whole.nodes.some(n => n.mod) ? `<label class="rkb-lbl rkb-juice" title="What a real rack does to a sound: drive, fuller bass, an open top, oscillators that drift. 0 is none.">JUICE <input type="range" min="0" max="100" step="1" value="${e && e.juice || 0}" data-rk-juice aria-label="Juice"><output>${e && e.juice || 0}</output></label>` : ''}
    ${matrix ? `<label class="rkb-lbl">Colour <select class="p-field" data-rk-sel="colour">${(rackNow().graph.looks || []).filter(l => l.metal).map(l => opt(l.name, l.name.toLowerCase(), l.name === R().lookOf(rackNow().graph, 'east').name)).join('')}</select></label>` : ''}
    <div class="k-seg"><button type="button" class="k-seg-btn${state.cables ? ' active' : ''}" data-rk-act="cables" aria-pressed="${state.cables}">CABLES</button></div>
    <div class="k-seg" role="group" aria-label="Zoom"><button type="button" class="k-seg-btn" data-rk-act="out" title="Zoom out (-)" aria-label="Zoom out">−</button><button type="button" class="k-seg-btn rkb-zoom" data-rk-act="full" title="Back to 100%" aria-label="Zoom ${pct()}. Back to 100%">${pct()}</button><button type="button" class="k-seg-btn" data-rk-act="in" title="Zoom in (+)" aria-label="Zoom in">+</button><button type="button" class="k-seg-btn${state.fit === 'all' ? ' active' : ''}" data-rk-act="fit" title="The whole rack (0)" aria-pressed="${state.fit === 'all'}">FIT</button></div>
    ${state.sel ? `<div class="rkb-sel" role="group" aria-label="${esc(state.sel)}"><b>${esc(state.sel)}</b>${way('left', '◀', 'Move it left')}${way('right', '▶', 'Move it right')}${way('up', '▲', 'Move it up a row')}${way('down', '▼', 'Move it down a row')}${btn('remove', 'TAKE OUT')}</div>` : ''}
    <span class="rkb-gap"></span>
    ${state.only ? '' : btn('undo', 'UNDO')}${btn('again', 'START AGAIN', ' title="Put this patch back as it ships"')}
  </div><div class="rkb rk-note"><span role="status" class="${state.bad ? 'is-bad' : ''}">${esc(state.status || about)}</span><span>${e && e.wave ? `${rack.modules.length} modules, ${matrix ? root.S88RackMatrix.lines(rackNow().graph).filter(l => l.outs.length && l.ins.length).length + ' lines' : rack.cables.length + ' cables'}, ${e.cost} cycles` : ''}</span>${cased && e && e.wave ? CP().engine(e) : ''}</div>`;
}
const BLACK = [1, 3, 6, 8, 10], noteName = n => ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][n % 12] + (Math.floor(n / 12) - 1);
function keysHtml() {
  const base = 12 * (state.oct + 1), keys = []; let whites = 0;
  for (let i = 0; i < 25; ++i) { const b = BLACK.includes(i % 12); keys.push({ n: base + i, b, x: whites }); if (!b) ++whites; }
  return `<div class="rk-keys"><button type="button" data-rk-act="hold" aria-pressed="${state.hold ? 'true' : 'false'}" title="A key stays down until another is played">Hold</button><button type="button" data-rk-act="oct-" title="An octave down" aria-label="An octave down">−</button><button type="button" data-rk-act="oct+" title="An octave up" aria-label="An octave up">+</button><div class="rk-kbd k-rove" role="toolbar" aria-label="Keys" style="--n:${whites}">${keys.map(k => `<button type="button" class="${k.b ? 'rk-b' : 'rk-w'}${state.key === k.n ? ' is-down' : ''}"${k.b ? ` style="--x:${k.x}"` : ''} data-rk-key="${k.n}" aria-label="${noteName(k.n)}"></button>`).join('')}</div></div>`;
}

function rackNow() {
  const s = song(), at = R() && s ? R().rackAt(s, state.track) : null, e = at ? s.micro[at.design] : null;
  return e ? { at, entry: e, whole: e.graph, graph: CU().seen(e.graph) } : null; // (graph: a cube's corner; whole: all of it)
}
/** what tells a control of the page from the others, so that it keeps the keyboard when the page is drawn again */
const HOLDS = ['data-rk-juice', 'data-cu-side', 'data-cu-act', 'data-cu-corner', 'data-cu-axis', 'data-cu-level', 'data-cu-into', 'data-cu-amt', 'data-cu-mode', 'data-cu-kind', 'data-cu-track', 'data-cu-path', 'data-cu-step', 'data-rc-act', 'data-rc-group', 'data-rc-case', 'data-rc-size', 'data-rc-q', 'data-rk-title', 'data-rk-act', 'data-rk-tab', 'data-rk-sel', 'data-rk-jack', 'data-rk-key', 'data-mx-key', 'data-mx', 'data-mx-link', 'data-mx-num'];
function draw() {
  const at = document.activeElement, el = state.el; if (!el || !el.isConnected) return;
  let keep = ''; if (at && el.contains(at)) { const a = HOLDS.find(x => at.hasAttribute(x)); keep = a ? `[${a}="${CSS.escape(at.getAttribute(a))}"]` : at.dataset.rkNode ? `[data-rk-node="${CSS.escape(at.dataset.rkNode)}"][data-rk-param="${CSS.escape(at.dataset.rkParam)}"]` : ''; }
  redraw(el);
  const next = keep && el.querySelector(keep); if (next && document.activeElement !== next) { next.focus({ preventScroll: true }); const g = next.closest('.k-rove'); if (g && root.S88Kit) root.S88Kit.rove(g, next); }
  if (el._rkRove) el._rkRove();
}
function redraw(el) {
  const scroll = el.querySelector('.rk-view'), sx = scroll ? scroll.scrollLeft : 0, sy = scroll ? scroll.scrollTop : 0, list = el.querySelector('.rc-list'), ly = list ? list.scrollTop : 0, side = el.querySelector('.cu-drawer'), dy = side ? side.scrollTop : 0;
  const now = rackNow();
  if (state.data && state.tab === 'eurorack' && !state.only && !(now && now.graph.case)) { state.seen = now && now.entry; const c = cabinetsOf().find(x => x.id === 'eurorack'); el.innerHTML = `<div class="rk-page">${tabsHtml()}${state.status ? `<div class="rk-note" role="status"><span class="${state.bad ? 'is-bad' : ''}">${esc(state.status)}</span></div>` : ''}${CP().start(c ? c.patches : [])}</div>`; bindPage(el); tall(); return; } // (nothing is put in the song until one is chosen)
  if (!now || !state.data) { el.innerHTML = `<div class="rk-page">${tabsHtml()}<div class="rk-empty">${esc(state.status || 'Loading')}</div></div>`; bindPage(el); tall(); return; }
  state.seen = now.entry;
  state.types = new Map(now.graph.nodes.map(n => [n.id, n.type]));
  const g = now.graph, rack = g.case ? KS().faces(g) : R().rackOf(g); if (root.S88Hosts) { const list = root.S88Hosts.params(song(), state.track); for (const m of rack.modules) for (const k of m.knobs) { const p = list.find(q => q.slot >= 0 && q.node === k.node && q.param === k.param); if (p) { k.value = p.value / p.scale; k.slot = p.slot; } } }
  const style = m => /^west/.test(m.face || '') ? 'west' : 'east', first = rack.modules.find(m => m.face), rows = [];
  if (now.graph.matrix) { const cords = rack.cables.filter(c => c.b !== 'OUT' && c.a !== 'KEYS'); for (const c of rack.cables) if (c.b === 'OUT') { const m = rack.modules.find(q => q.name === c.a); if (m) m.jacks = m.jacks.filter(j => j !== c.from); } rack.cables = cords; state.corded = new Set(rack.cables.flatMap(c => [c.from, c.to])); }
  for (const m of g.case ? [] : rack.modules) { if (!m.jacks.length && !m.knobs.length || now.graph.matrix && !m.face && (m.name === 'OUT' || m.name === 'KEYS')) continue; const r = m.name === 'OUT' && !m.face ? rows.length - 1 : m.row || 0; (rows[r] = rows[r] || []).push(m); }
  if (!g.case) for (const m of rack.modules) if (!m.face) m.like = (first || {}).face || ''; // (the key and the output are of the rack's own metal)
  const metal = g.matrix && R().lookOf(g, 'east');
  state.rack3 = rack; state.graph = g; state.lamps = LP().list(rack.modules.filter(m => m.jacks.length), g);
  el.innerHTML = `<div class="rk-page">${tabsHtml()}${barHtml(rack)}<div class="rk-mid"><div class="rk-view"><div class="rk-size"><div class="rk-case${state.cables ? '' : ' no-cables'}${g.case ? ' has-case' : ''}"${g.matrix ? MX().metal(metal) : ''}>${
    g.case ? CP().rails(g, rack) : rows.map((list, r) => `<div class="rk-rail${now.graph.matrix ? ' has-matrix pt-plate' : ''}" data-rk-row="${r}"${now.graph.matrix ? ` style="${PT().plate(metal.plate, 50 + r)}"` : ''}>${now.graph.matrix ? MX().ends(now.graph, r, r < rows.length - 1, metal.plate) + '<svg class="mx-lines is-a" aria-hidden="true"></svg><svg class="mx-lines is-b" aria-hidden="true"></svg>' + (list || []).map((m, i) => matrixHtml(m, metal, now.graph, r * 7 + i)).join('') : (list || []).map(m => panelHtml(m, R().lookOf(now.graph, m.face ? style(m) : style(first || {})), now.graph)).join('')}</div>`).join('')}<svg class="rk-cables" aria-hidden="true"></svg></div></div></div>${state.side ? CU().drawer(now) : g.case ? CP().drawer(g) : ''}</div>${keysHtml()}</div>`;
  if (now.graph.matrix) MX().bind(el, { g: () => (rackNow() || {}).graph, rack: () => state.rack3, el: () => state.el, edit, say });
  bindPage(el); place(); LP().watch(el, { graph: g, track: state.track, lamps: state.lamps, tell: lightKeys }); if (g.matrix) { MX().lines(); PT().show(el.querySelector('.rk-case')); }
  const view = el.querySelector('.rk-view'); view.scrollLeft = sx; view.scrollTop = sy; if (g.case) { const l = el.querySelector('.rc-list'); if (l) l.scrollTop = ly; CP().drawn(); } if (state.side) { const d = el.querySelector('.cu-drawer'); d.scrollTop = dy; CU().drawn(); }
}
/** the page has no height of its own but in an instrument's window: what is left of the Studio's */
function tall() {
  const el = state.el;
  if (el && el.querySelector('.rk-page') && (state.room || !state.only)) el.querySelector('.rk-page').style.height = Math.max(root.innerWidth < 720 ? 860 : 420, root.innerHeight - el.getBoundingClientRect().top - 10) + 'px';
}
/** the cabinet at its scale, and its cables hung from jack to jack */
function place() {
  tall();
  const el = state.el, box = el && el.querySelector('.rk-case'), view = el && el.querySelector('.rk-view'); if (!box) return;
  const w = box.offsetWidth, h = box.offsetHeight;
  size(state.fit === 'wide' ? clamp((view.clientWidth - 4) / w, 0.8, 1) : state.fit === 'all' ? clamp(Math.min((view.clientWidth - 4) / w, (view.clientHeight - 4) / h), ZOOM.min, 2) : state.scale);
  hang();
}
const ZOOM = { min: 0.1, max: 6 }, pct = () => Math.round(state.scale * 100) + '%';
/** the cabinet at the scale K (a transform: what is drawn is drawn again at it, so letters and dials stay sharp) */
function size(k) {
  const el = state.el, box = el.querySelector('.rk-case'), size = el.querySelector('.rk-size'), read = el.querySelector('.rkb-zoom'); state.scale = k;
  box.style.transform = k === 1 ? '' : `scale(${k})`; box.classList.toggle('is-small', k < 0.6); if (rackNow().graph.matrix) PT().near(box, k * root.devicePixelRatio > PT().LO); size.style.width = box.offsetWidth * k + 'px'; size.style.height = box.offsetHeight * k + 'px';
  if (read) { read.textContent = pct(); read.setAttribute('aria-label', 'Zoom ' + pct() + '. Back to 100%'); }
}
/** a scale chosen by hand, and no longer the page's */
const free = k => { if (state.fit) { state.fit = ''; const b = state.el.querySelector('[data-rk-act="fit"]'); if (b) { b.classList.remove('active'); b.setAttribute('aria-pressed', 'false'); } } size(k); };
const nearer = k => { const v = state.el.querySelector('.rk-view'), r = v.getBoundingClientRect(); state.el._rkZoom.about(k, r.left + v.clientWidth / 2, r.top + v.clientHeight / 2); };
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
function edit(label, change, done = '', all = false) {
  const now = rackNow(); if (!now) return false;
  finishTurn();
  const g = clone(all ? now.whole : now.graph); if (change(g) === false) return false; // (ALL: the cube itself, not the corner shown)
  const r = R().editOps(song(), now.at, all ? g : CU().fold(now.whole, g));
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
  if (!state.turn) { const now = rackNow(); if (!now) return; state.turn = { node, name, at: now.at, was: now.entry, whole: now.whole, graph: clone(now.graph), next: 0, end: 0, label: el.getAttribute('aria-label') || 'Knob' }; }
  const t = state.turn; if (name === '@juice') t.graph.juice = value; else R().param(t.graph, root.S88Micro.NODES, { id: node, name, value: num });
  if (!t.next) t.next = setTimeout(() => { t.next = 0; if (state.turn !== t) return; const r = R().editOps(song(), t.at, CU().fold(t.whole, t.graph), { gain: true, quick: true }); if (!r.error) Doc().dispatch(r.ops, { label: t.label, history: false }); }, 50);
  clearTimeout(t.end); if (done) finishTurn(); else t.end = setTimeout(finishTurn, 500);
}
function finishTurn() {
  const t = state.turn; if (!t) return; state.turn = null; clearTimeout(t.next); clearTimeout(t.end);
  Doc().dispatch([O().set(['micro', t.at.design], t.was)], { label: t.label, history: false });
  const r = R().editOps(song(), t.at, CU().fold(t.whole, t.graph), { gain: true }); if (r.error) { say(sentence(r.error), true); draw(); return; } // (as loud as it was: a knob that is a level is heard as one)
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
  if (s.tracks.length < (window.S88.MAX_TRACKS || 8)) return s.tracks.length;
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
  letGo(true); const E = M(); if (!E) return; state.key = n; LP().key(n);
  try { if (E.start) E.start(); E.noteOn(state.track, n, 104); } catch (_) { /* no engine yet */ }
  showKeys(); clearInterval(state.watch); state.watch = setInterval(() => { if (!state.el || !state.el.isConnected || !state.el.offsetParent) letGo(); }, 400); // (the page left with a key down)
}
function letGo(quiet) { clearInterval(state.watch); if (!state.key) return; try { M().noteOff(state.track, state.key); } catch (_) { /* no engine */ } state.key = 0; LP().key(0); if (!quiet) showKeys(); }
// Two keyboards, the page's own along the bottom and the one printed on a KEYBOARD module, play the same track, so what is on
// the module's PITCH, GATE and VELOCITY is what any key gives them. A key is lit while its note sounds, whoever plays it.
const KEY = '[data-rk-key], [data-mx-key]', noteOf = b => Number(b.dataset.rkKey || b.dataset.mxKey); let sounding = [];
const lightKeys = notes => { sounding = notes.slice(); showKeys(); };
function showKeys() {
  if (!state.el) return; const on = n => n === state.key || sounding.includes(n);
  state.el.querySelectorAll(KEY).forEach(b => b.classList.toggle('is-down', on(noteOf(b))));
  state.el.querySelectorAll('.pt-keys').forEach(k => { k.classList.toggle('has-over', sounding.some(n => n > 83)); k.classList.toggle('has-under', sounding.some(n => n < 48)); });
}
/** a key pressed, and slid along from to others; let go anywhere, or with the page gone from view */
function startKey(ev, k) {
  const first = noteOf(k); if (state.hold && state.key === first) { letGo(); return; } press(first);
  const move = e => { if (e.pointerId !== ev.pointerId) return; const at = document.elementFromPoint(e.clientX, e.clientY), b = at && at.closest && at.closest(KEY); if (b ? noteOf(b) !== state.key : state.key && !state.hold) { if (b) press(noteOf(b)); else letGo(); } };
  const up = e => { if (e.pointerId !== ev.pointerId) return; for (const [t, fn] of ENDS) document.removeEventListener(t, fn); if (!state.hold) letGo(); }, ENDS = [['pointermove', move], ['pointerup', up], ['pointercancel', up]];
  for (const [t, fn] of ENDS) document.addEventListener(t, fn);
}
/** Enter holds the key the keyboard is on for as long as it is down (Space, which kit/kit.js makes a click, is a short note) */
function typeKey(ev, k) {
  ev.preventDefault(); ev.stopPropagation(); if (ev.repeat) return; const n = noteOf(k); if (state.hold && state.key === n) { letGo(); return; } press(n);
  const up = e => { if (e.type === 'keyup' && e.code !== ev.code) return; document.removeEventListener('keyup', up, true); document.removeEventListener('focusout', up, true); if (!state.hold && state.key === n) letGo(); };
  document.addEventListener('keyup', up, true); document.addEventListener('focusout', up, true);
}
root.addEventListener && root.addEventListener('blur', () => { if (!state.hold) letGo(); }); if (root.document && root.document.addEventListener) { root.document.addEventListener('visibilitychange', () => { if (root.document.hidden && !state.hold) letGo(); }); root.addEventListener('pagehide', () => letGo()); }

// ======================================================================= the hands
const jackOf = b => { const [dir, node, port] = b.dataset.rkJack.split('|'), m = state.rack3.modules.find(x => x.name === b.dataset.rkMod); return { module: m.name, jack: m.jacks.find(j => j.dir === dir && j.node === node && j.port === Number(port)) }; };
/** a cable between two jacks, either way round */
function patch(a, b, lifted) {
  const from = a.jack.dir === 'out' ? a : b, to = from === a ? b : a;
  if (from.jack.dir === to.jack.dir) { say(a.jack.dir === 'out' ? 'A cable goes from an output to an input, and both of those are outputs.' : 'A cable goes from an output to an input, and both of those are inputs.', true); return false; }
  if ((from.jack.kind === 'j') !== (to.jack.kind === 'j')) { say('A square jack is a joint. It takes a cable to another square one.', true); return false; }
  return edit('PATCH ' + from.module + ' ' + from.jack.name, g => {
    const N = root.S88Micro.NODES; if (lifted) R().unwire(g, N, lifted);
    if (from.jack.node === to.jack.node || (from.jack.kind === 'j') !== (to.jack.kind === 'j')) return false;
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
  state.pick = cable ? { module: cable.a, jack: cable.from, lifted: { to: j.jack.node, in: j.jack.port, from: cable.from.node } } : { module: j.module, jack: j.jack };
  hang(); const box = state.el.querySelector('.rk-case'), src = jackEl(state.pick.jack.dir, state.pick.jack.node, state.pick.jack.port), a = middle(src, box), at = { x: ev.clientX, y: ev.clientY }; let moved = false;
  src.classList.add('is-held');
  const loose = e => { const o = box.getBoundingClientRect(), p = { x: (e.clientX - o.left) / state.scale, y: (e.clientY - o.top) / state.scale }, line = state.el.querySelector('.rk-loose'); if (line) line.setAttribute('d', (state.pick && state.pick.jack.dir === 'in' ? cablePath(p, a) : cablePath(a, p)).d); };
  const move = e => { if (!state.pick) { stop(); return; } if (Math.hypot(e.clientX - at.x, e.clientY - at.y) > 5) moved = true; if (moved) root.S88Zoom.edge(state.el.querySelector('.rk-view'), e.clientX, e.clientY); if (moved || state.pick.stay) loose(e); };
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
  if (rackNow().graph.case) return CP().shift(way);
  const n = state.sel, { rows, row, i } = neighbours(n); if (row < 0) return;
  let to = row, before;
  if (way === 'left') { if (!i) return; before = rows[row][i - 1]; }
  if (way === 'right') { if (i === rows[row].length - 1) return; before = rows[row][i + 2]; }
  if (way === 'up') { if (!row) return; to = row - 1; before = rows[to][i]; }
  if (way === 'down') { if (row === rows.length - 1 && rows[row].length === 1) return; to = row + 1; before = (rows[to] || [])[i]; }
  edit('MOVE ' + n, g => R().moveModule(g, n, to, before));
}
function dragModule(ev, b) {
  if (rackNow().graph.case) return CP().dragModule(ev, b);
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
async function addModule(def, spot = null) {
  const now = rackNow(); if (!now || state.busy) return; finishTurn(); state.busy = true;
  try {
    const row = state.sel && !now.graph.case ? Math.max(0, neighbours(state.sel).row) : 0, r = await R().addModule(now.graph, def, row, lib);
    if (!r.ok) { say(sentence(r.error), true); return; }
    if (now.graph.case) { if (!CP().settle(r.graph, r.name, spot)) { say('No room for ' + r.name + ' there. Take a module out, or choose a larger case.', true); return; } }
    else if (state.sel) { const rows = neighbours(state.sel); R().moveModule(r.graph, r.name, row, rows.rows[row][rows.i + 1]); }
    const e = R().editOps(song(), now.at, CU().fold(now.whole, r.graph)); if (e.error) { say(sentence(e.error), true); return; }
    // (springs or repeats the module brings: the machine's insert on the track, when it has none)
    const tr = song().tracks[state.track], list = (tr.inserts || []).filter(q => q && q.type !== 'OFF'), more = r.inserts.filter(t => !list.some(q => q.type === t)).map(type => M().insert({ type }));
    if (more.length && list.length + more.length <= 3) e.ops.push(O().set(['tracks', state.track, 'inserts'], more.concat(list)));
    Doc().dispatch(e.ops, { label: 'ADD ' + r.name }); state.sel = r.name; say(r.name + ' added. Patch it to be heard.');
  } finally { state.busy = false; draw(); const m = state.el.querySelector('[data-rk-module].is-sel'); if (m) m.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
}
/** a patch or a module, picked by its picture */
function choose(what) {
  if (!state.data || state.busy || !RK()) return; const again = () => state.el.querySelector(`[data-rk-sel="${what}"]`);
  if (what === 'patch') RK().pick({ title: 'Patch', source: 'cabinet-patches', value: state.rack, again, pick: it => mountRack(it.id, { fresh: true }) });
  else RK().pick({ title: 'Add a module', source: 'cabinet-modules', again, pick: it => addModule(state.data.modules[Number(it.id)]) });
}
/** a rack's script run, its first voice drawn small and large: [small, large] */
async function pictureOf(id, paint) {
  await ready(); let g = null; const one = /^module:(\d+)$/.exec(id);
  if (one) { const r = await R().addModule(R().blank(), state.data.modules[Number(one[1])], 0, lib); if (r.ok) g = r.graph; }
  else { const b = await R().run(await fetchText('spl/racks/' + id + '.spl'), { lib }); if (b.ok && b.built.length) g = b.built[0].graph; }
  if (!g) return ['', ''];
  const types = new Map(g.nodes.map(n => [n.id, n.type]));
  if (g.matrix || one && /^matrix/.test(state.data.modules[Number(one[1])].lib)) { // (packed, as the page draws it)
    g.matrix = g.matrix || { set: {} }; const rack = R().rackOf(g), of = matrixSpec(g, types, new Set()), rows = []; for (const m of rack.modules) if (m.face && (m.jacks.length || m.knobs.length)) (rows[m.row || 0] = rows[m.row || 0] || []).push(of(m));
    const list = rows.filter(Boolean), look = R().lookOf(g, 'east'); return [RP().picture(list, look, true, false), RP().picture(list, look, true, true)]; }
  if (g.case) { const at = new Map(KS().places(g).list.map(p => [p.name, p])), rack = KS().faces(g), base = R().lookOf(g, 'east'); for (const m of rack.modules) m.row = at.get(m.name).row; rack.modules.sort((a, b) => at.get(a.name).x - at.get(b.name).x);
    const look = m => F().plate(m, CP().look(base, at.get(m.name)), true); return [paint(rack, look, types, false), paint(rack, look, types, true)]; }
  const rack = R().rackOf(g), first = rack.modules.find(m => m.face) || {}, style = m => (/^west/.test((m.face ? m : first).face || '') ? 'west' : 'east');
  for (const m of rack.modules) if (!m.face) m.like = first.face || '';
  const look = m => { const l = R().lookOf(g, style(m)); return F().plate(m, l, F().worn(g, l)); }; if (one) rack.modules = rack.modules.filter(m => m.face); return [paint(rack, look, types, false), paint(rack, look, types, true)];
}
/** the keyboard's cable: Enter takes one from a jack, Enter puts it in another, Escape lets go, Delete pulls one out */
function byKey(b) {
  const x = jackOf(b), held = state.pick;
  if (!held) { state.pick = x; hang(); b.classList.add('is-held'); say(x.module + ' ' + x.jack.name + ' in hand. Go to ' + (x.jack.dir === 'out' ? 'an input' : 'an output') + ' with the arrows or Tab and press Enter. Escape lets go.'); return; }
  state.pick = null;
  if (held.jack.node === x.jack.node && held.jack.port === x.jack.port && held.jack.dir === x.jack.dir) { say('Let go'); draw(); return; }
  if (!patch(held, x, held.lifted)) draw();
}
function pull(b) {
  const x = jackOf(b), out = x.jack.dir === 'out', list = state.rack3.cables.filter(c => (out ? c.from : c.to).node === x.jack.node && (out ? c.from : c.to).port === x.jack.port);
  if (!list.length) { say('No cable in ' + x.module + ' ' + x.jack.name); return; }
  edit('UNPLUG ' + x.module + ' ' + x.jack.name, g => { for (const c of list) R().unwire(g, root.S88Micro.NODES, { to: c.to.node, in: c.to.port }); return true; }, x.module + ' ' + x.jack.name + ' unplugged');
}
const ACTS = {
  again: () => mountRack(state.rack, { fresh: true }),
  cables: () => { state.cables = !state.cables; draw(); }, fit: () => { state.fit = state.fit === 'all' ? 'wide' : 'all'; draw(); }, in: () => nearer(state.scale * 1.25), out: () => nearer(state.scale / 1.25), full: () => nearer(1),
  undo: () => { finishTurn(); if (Doc().canUndo && Doc().canUndo()) { Doc().undo(); say(''); draw(); } },
  left: () => shift('left'), right: () => shift('right'), up: () => shift('up'), down: () => shift('down'),
  remove: () => { const n = state.sel; state.sel = ''; if (!edit('REMOVE ' + n, g => R().removeModule(g, n), n + ' taken out')) draw(); },
  hold: () => { state.hold = !state.hold; if (!state.hold) letGo(); draw(); }, 'oct-': () => { state.oct = clamp(state.oct - 1, 0, 6); letGo(); draw(); }, 'oct+': () => { state.oct = clamp(state.oct + 1, 0, 6); letGo(); draw(); },
};
function bindPage(el) {
  if (HW() && HW().bindKnobs) HW().bindKnobs(el.querySelector('.rk-case') || el, (k, v, info) => { turn(k, v, !!(info && info.done)); const names = k.getAttribute('aria-label') || '', m = state.rack3.modules.find(x => names.startsWith(x.name + ' ') && x.knobs.some(q => q.node === k.dataset.rkNode && q.param === k.dataset.rkParam)), q = m && m.knobs.find(x => x.node === k.dataset.rkNode && x.param === k.dataset.rkParam), d = q && R().dial(q, state.types.get(q.node) || '', m.name);
    const text = d ? reading(v, d) : null; if (text) say(names + ': ' + text); return text; });
  if (CP()) CP().bind(el, PAGE); CU().bind(el, PAGE); if (el._rkBound) return; el._rkBound = true;
  el.addEventListener('pointerdown', ev => {
    if (ev.button > 0 || !ev.target.closest) return;
    const j = ev.target.closest('[data-rk-jack]'), t = ev.target.closest('[data-rk-title]'), k = ev.target.closest(KEY);
    if (j) startCable(ev, j);
    else if (state.pick) { const p = state.pick; drop(p); }
    else if (t) dragModule(ev, t);
    else if (k) startKey(ev, k);
  });
  el.addEventListener('click', ev => {
    if (ev.detail === 0) { // (Enter or Space: a click with no pointer)
      const j = ev.target.closest('[data-rk-jack]'), t = ev.target.closest('[data-rk-title]'), k = ev.target.closest(KEY);
      if (j) { byKey(j); return; }
      if (t) { const n = t.dataset.rkTitle; state.sel = state.sel === n ? '' : n; draw(); return; }
      if (k) { const n = noteOf(k); if (state.key === n) letGo(); else { press(n); if (!state.hold) setTimeout(() => { if (state.key === n) letGo(); }, 500); } return; } // (Space, or a screen reader's press, has no end: a short note)
    }
    const sel = ev.target.closest('button[data-rk-sel]'); if (sel) { choose(sel.dataset.rkSel); return; }
    const tab = ev.target.closest('[data-rk-tab]'), act = ev.target.closest('[data-rk-act]'), sw = ev.target.closest('.rk-sw, .pt-sw');
    if (tab) { const id = tab.dataset.rkTab; if (id === 'eurorack') { finishTurn(); letGo(); state.tab = id; state.status = ''; state.sel = ''; const t = casedTrack(); if (t >= 0) state.track = t; draw(); } else { const c = cabinetsOf().find(x => x.id === id), mine = c.patches.find(p => p.id === state.rack) || c.patches[0]; mountRack(mine.id); } }
    else if (act) ACTS[act.dataset.rkAct]();
    else if (sw) { const on = sw.getAttribute('aria-pressed') !== 'true'; edit(sw.getAttribute('aria-label'), g => { R().param(g, root.S88Micro.NODES, { id: sw.dataset.rkNode, name: sw.dataset.rkParam, value: on ? 1 : 0 }); return true; }, sw.getAttribute('aria-label') + (on ? ' on' : ' off')); }
  });
  const juice = done => ev => { const q = ev.target.closest && ev.target.closest('[data-rk-juice]'); if (!q) return; const v = Number(q.value); q.nextElementSibling.textContent = String(v); turn({ dataset: { rkNode: '', rkParam: '@juice' }, getAttribute: () => 'JUICE' }, v, done); };
  el.addEventListener('input', juice(false)); el.addEventListener('change', juice(true));
  el.addEventListener('change', ev => {
    const q = ev.target.closest('[data-rk-sel]'); if (!q) return;
    if (q.dataset.rkSel === 'colour') { const name = q.value; edit('COLOUR ' + name, g => { g.look = name; return true; }, name.toLowerCase()); return; }
    if (q.dataset.rkSel === 'track') {
      const s = song(), t = q.value === NEW_TRACK ? s.tracks.length : Number(q.value), at = R().rackAt(s, t); letGo(); finishTurn();
      if (at) { state.track = t; const it = state.data.racks.find(r => r.design === s.micro[at.design].name); if (it) { state.rack = it.id; state.tab = it.cabinet || 'small'; } draw(); } else mountRack(state.rack, { track: t });
    }
  });
  el.addEventListener('keydown', ev => {
    if (ev.target.closest('input, select, textarea')) return;
    const k = ev.target.closest(KEY); if (k && ev.key === 'Enter' && !ev.metaKey && !ev.ctrlKey && !ev.altKey) { typeKey(ev, k); return; }
    if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.closest('button')) { ev.stopPropagation(); return; } // (the button's own press, which the library behind would take for its list)
    if (ev.key === 'Escape' && state.pick) { const p = state.pick; p.lifted = null; drop(p); ev.stopPropagation(); }
    else if ((ev.key === 'Delete' || ev.key === 'Backspace') && ev.target.closest('[data-rk-jack]')) { pull(ev.target.closest('[data-rk-jack]')); ev.preventDefault(); ev.stopPropagation(); }
    else if ((ev.key === 'Delete' || ev.key === 'Backspace') && state.sel && !ev.target.closest('.hw-ctl, .hw-knob')) { ACTS.remove(); ev.preventDefault(); ev.stopPropagation(); }
  });
  if (RK()) el._rkRove = RK().jacks(el, { module: '[data-rk-module]', jack: '[data-rk-jack]', id: x => x.dataset.rkJack || x.dataset.rkModule }).rove;
  el.addEventListener('focusin', ev => { // (the cable in hand, hung to the jack the keyboard is on)
    const j = state.pick && ev.target.closest('[data-rk-jack]'), line = j && el.querySelector('.rk-loose'); if (!line) return;
    const box = el.querySelector('.rk-case'), src = jackEl(state.pick.jack.dir, state.pick.jack.node, state.pick.jack.port); if (src && src !== j) line.setAttribute('d', (state.pick.jack.dir === 'in' ? cablePath(middle(j, box), middle(src, box)) : cablePath(middle(src, box), middle(j, box))).d);
  });
  el._rkZoom = root.S88Zoom.bind(el, { view: () => el.querySelector('.rk-view'), box: () => el.querySelector('.rk-case'), scale: () => state.scale, size: free, step: way => ACTS[way > 0 ? 'in' : 'out'](), all: () => ACTS.fit(), busy: () => !!state.pick, min: ZOOM.min, max: ZOOM.max });
  if (root.ResizeObserver) new ResizeObserver(() => { if (state.el === el) place(); }).observe(el);
}

/** the page in CONTAINER: called at each of the Studio's own draws, so it draws again only when the song's rack has changed */
function mount(container, host) {
  if (!container) return;
  state.host = host; const same = state.el === container && container.querySelector('.rk-page'); state.el = container;
  if (!same) { if (state.only) state.tab = 'eurorack'; state.only = false; state.room = false; draw(); ready().then(() => { if (state.tab === 'eurorack') { const t = casedTrack(); if (t >= 0) { state.track = t; found(); } } draw(); }, () => {}); return; }
  refresh();
}
/** the song changed under the page (an undo, another surface's edit) */
function refresh() {
  if (!state.el || !state.el.isConnected || state.turn || state.busy || state.pick || !R()) return;
  const now = rackNow(); if (now ? now.entry !== state.seen : state.seen) { state.seen = null; if (!now && state.tab !== 'eurorack') state.status = 'This track has no rack now. Choose a cabinet above.'; draw(); }
}
/** the track with a case in it: this page's own, or the first */
const casedTrack = () => { const s = song(), has = i => { const at = R() && R().rackAt(s, i); return !!(at && s.micro[at.design].graph.case); }; return state.track >= 0 && has(state.track) ? state.track : s.tracks.findIndex((_, i) => has(i)); };
/** the rack file a track's rack came from, by its name */
const found = () => { const now = rackNow(), it = now && state.data.racks.find(r => r.design === now.entry.name); state.rack = it ? it.id : ''; };
/** what ui/rack-case.js uses of this page */
const PAGE = { state, rackNow, edit, addModule, panelHtml, say, lib, draw, song, mountRack };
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

// ======================================================================= the same panels on another page
// (a lesson's rack, ui/lesson-views-rack.js: a song of its own. What this page holds is put back after each.)
function lend(mine, work) {
  const was = {}; for (const k of ['el', 'types', 'worn', 'graph', 'rack3', 'lamps', 'pick', 'sel', 'scale']) was[k] = state[k];
  Object.assign(state, { pick: null, sel: '' }, mine);
  try { return work(); } finally { Object.assign(state, was); }
}
/** GRAPH's modules in their rows: { html, rack, types, lamps } */
const panels = graph => {
  const rack = R().rackOf(graph), types = new Map(graph.nodes.map(n => [n.id, n.type])), first = rack.modules.find(m => m.face) || {}, rows = [];
  for (const m of rack.modules) { if (!m.face) m.like = first.face || ''; if (!m.jacks.length && !m.knobs.length) continue; const r = m.name === 'OUT' && !m.face ? Math.max(0, rows.length - 1) : m.row || 0; (rows[r] = rows[r] || []).push(m); }
  const lamps = LP().list(rack.modules.filter(m => m.jacks.length), graph), style = m => (/^west/.test((m.face ? m : first).face || '') ? 'west' : 'east');
  return { rack, types, lamps, html: lend({ graph, types, rack3: rack, lamps }, () => [...rows].map((list, r) => `<div class="rk-rail" data-rk-row="${r}">${(list || []).map(m => panelHtml(m, R().lookOf(graph, style(m)))).join('')}</div>`).join('')) };
};
/** RACK's cables hung in EL's .rk-case, which is drawn at SCALE; PICK, the one in hand */
const hangIn = (el, rack, scale, pick) => lend({ el, rack3: rack, scale, pick: pick || null }, hang);
const sayJack = (rack, m, j) => lend({ rack3: rack }, () => jackSay(m, j));

root.S88RackStudio = { ready, refresh, fetchText, lib, panels, hangIn, sayJack, cablePath, reading, dialFor, pictureOf, cabinetsOf, mount, mountRoom, mountTrack, rackOfRoom, mountRack, layout, carries, state, H, stopAll: () => { finishTurn(); letGo(); LP().stop(); } };
})(typeof window !== 'undefined' ? window : globalThis);
