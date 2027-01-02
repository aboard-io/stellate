// STELLATE 88: THE CABINETS (SYS > RACK; docs/RACKS.md). A rack is a voice design in the song (song.micro), played by a
// track through the engine: here its modules stand in their rows as panels, with their knobs, stages and jacks, and the
// cables run from each output to the input it feeds. Every change is an edit of the song: one undo step, saved with it.
// The patch itself, its edits, and a rack's SPL script run on a song of its own are ui/os/core/racks.js, which DESIGN on
// the machine uses too; what the racks and modules are is ui/spl/racks.json (npm run spl:index). A rack in a Eurorack case
// (docs/EURORACK.md) is drawn to scale, with a drawer of modules, by ui/rack-case.js. Exports window.S88RackStudio.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;

const HP = () => root.S88HundredPanel, CL = () => root.S88Classics, WF = () => root.S88WholeFace, WH = () => root.S88Wholes, F = () => root.S88RackFaces, D = () => root.S88RackDress, LP = () => root.S88RackLamps, RK = () => root.S88RackKit, HW = () => root.S88HwControls, CP = () => root.S88CasePage, CU = () => root.S88RackCubePage, MX = () => root.S88MatrixPage, RP = () => root.S88RackPanel, PT = () => root.S88Parts, R = () => root.S88Racks, Doc = () => root.S88Doc, M = () => root.S88;
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const clone = x => JSON.parse(JSON.stringify(x));
const song = () => M() && M().song;
const NEW_TRACK = '+';
/** the rack file a module of SYS stands for, or '' */
const rackOfRoom = (id, path) => (/^(?:spl\/racks\/(.+)\.spl|rack:(.+))$/.exec(path) || []).slice(1).find(Boolean) || '';

/** @type {RackStudioInternalState} */
const state = {
  data: null,      // racks.json
  tab: 'eurorack', // a cabinet's id, or 'small'
  rack: '',        // the rack file shown ('' the one the track has)
  track: -1,
  scale: 1, fit: root.matchMedia && root.matchMedia('(pointer: coarse)').matches ? '' : 'wide', cables: true, // (fit: 'wide' as wide as the page and no smaller than can be read; 'all' the whole of it; '' the scale chosen)
  side: '',        // the drawer open: 'cube' or 'slots' (a case's own are ui/rack-case.js's)
  more: false,     // the More popover is open
  mode: 'desk',    // 'phone', 'mid' or 'desk'
  sel: '',         // the module picked: moved and removed by the bar
  pick: null,      // a cable in hand: { jack, module, lifted }
  key: 0, oct: 3,  // the note held (0 none); the keyboard's octave
  notes: null,     // the notes a rack brought, to be taken off when another is put in its place
  status: '', bad: false, busy: false,
  el: null, host: null, room: false,
  only: false,     // as an instrument's own face (ui/room-face.js): this track's rack, with no tabs and no choice of track
  card: false,     // in a card of Devices (ui/daw-racks.js): the panel alone and whole, however small. host.fits(box) hears how large it is
  seen: null,      // the song's design as last drawn
  turn: null,      // a knob being turned: { at, graph, was, timer }
};

// (a panel's layout is ui/os/core/rack-case.js's; its caps, colours and sections ui/kit/rack-faces.js's)
const H = 372, KS = () => root.S88RackCase, layout = (m, dialOf) => (HP() && HP().has(m) ? HP().layout(m, dialOf, state.narrow) : m.euro != null ? KS().panel(m, dialOf) : KS().layout(m, dialOf, { face: F().of(m), size: p => F().size(m, p.name) }));
/** a knob's dial, of the sort the real panel has */
const dialFor = (m, k, types) => { const d = F().dial(m, k, R().dial(k, types.get(k.node) || '', m.name)); if (k.name === 'BASE') d.note = true; return d; };

/** what a cable carries, by the jacks it joins: a sound, a control voltage, or a trigger */
const PULSES = /TRIG|GATE|PULSE|^STAGE|CLOCK|SHIFT|RESET|START|ADVANCE|STOP|PEAK|^HITS|^REST$|^COIN$|^T OUT|^END$|^V TRIG/;
const VOLTS = /CV|^ROW|PITCH|FREQ|^ENV|PRESSURE|WIDTH|STEPPED|SMOOTH|FLUCT|STORED|QUANT|HELD|RANDOM|WANDER|INV|RAMP|VEL|MOD$/;
const FUNCS = /ENV|281|280|248|911|SEQ|KEYBOARD|RIBBON|LFO|ATTENUATOR|256|257|RANDOM|UNCERTAINTY|TOUCH|FOLLOWER|FUNC|CV MIX|PANEL|SLOPES|OFFSETS|GLIDE|QUANTISER|SAMPLE HOLD|SWITCH|KEYS/;
function carries(c) {
  if (c.kind === 'j') return 'joint'; // (each end feels the other)
  const own = F().says(c.a, c.from) || F().says(c.b, c.to); if (own) return own; // (a panel that says what its jacks carry)
  if (PULSES.test(c.from.name) || PULSES.test(c.to.name) || /TRIGGERS|LOGIC/.test(c.a)) return 'pulse';
  return c.kind === 'c' || VOLTS.test(c.from.name) || FUNCS.test(c.a) ? 'cv' : 'audio';
}

// ======================================================================= drawing
/** what a cable in the GATE of a whole instrument does: '' for any other jack */
const keysSay = (m, j) => (j.dir === 'in' && j.name === 'GATE' && (state.wholes || []).some(q => q.name === m.name) ? msg(j.wired ? 'rack-studio-gate-in' : 'rack-studio-gate-free') : '');
/** what a jack is called aloud: its module and name, which way it goes, and what is in it */
function jackSay(m, j) {
  const ends = (state.rack3 ? state.rack3.cables : []).filter(c => (j.dir === 'out' ? c.from : c.to).node === j.node && (j.dir === 'out' ? c.from : c.to).port === j.port).map(c => (j.dir === 'out' ? c.b + ' ' + c.to.name : c.a + ' ' + c.from.name));
  return m.name + ' ' + j.name + ', ' + (j.dir === 'out' ? 'output' : 'input') + ', ' + (ends.length ? (j.dir === 'out' ? 'to ' : 'from ') + ends.join(' and ') : m.name === 'OUT' && j.dir === 'in' && m.jacks.some(q => q !== j && q.wired) ? 'plays what the other side plays' : 'free') + (keysSay(m, j) ? '. ' + keysSay(m, j) : '');
}
const jackHtml = (m, j, label) => {
  const held = state.pick, on = held && held.module === m.name && held.jack.node === j.node && held.jack.port === j.port && held.jack.dir === j.dir;
  return `<button type="button" class="rk-jack is-${j.dir}${j.kind === 'j' ? ' is-joint' : ''}${j.wired ? ' is-wired' : ''}${on ? ' is-held' : ''}" data-rk-jack="${j.dir}|${esc(j.node)}|${j.port}" data-rk-mod="${esc(m.name)}" tabindex="-1" aria-label="${esc(jackSay(m, j))}" title="${esc(m.name + ' ' + j.name)}: ${j.dir === 'out' ? 'an output. Drag a cable from it, or click it and then an input.' : j.wired ? 'an input with a cable. Click it to pull the cable out.' : 'an input. Drag a cable to it.'}${keysSay(m, j) ? ' ' + esc(keysSay(m, j)) : ''}">${D().jackIn(m, j)}${label == null ? '' : `<span>${esc(label || j.name)}</span>`}</button>`;
};
/** a control's reading, V in the units shown */
const reading = (v, d) => {
  if (d.names) return d.names[clamp(Math.round(v), 0, d.names.length - 1)];
  if (d.tell) return d.tell(v);
  if (d.note) return noteName(Math.round(v));
  const a = Math.abs(v), whole = d.step >= 1 && d.curve !== 'log', n = x => x.toFixed(whole && x === v || Math.abs(x) >= 99.95 ? 0 : Math.abs(x) >= 9.995 ? 1 : 2); // (three figures of any size, so a number keeps its width)
  if (a >= 1e6) return n(v / (a >= 1e9 ? 1e9 : 1e6)) + (a >= 1e9 ? 'G' : 'M');
  if (d.unit === 'Hz' && a >= 1000) return n(v / 1000) + ' kHz';
  if (d.unit === 'ms' && a >= 1000) return n(v / 1000) + ' s';
  return n(v) + (d.unit === '%' || d.unit === 'x' ? d.unit : d.unit ? ' ' + d.unit : '');
};
const lampsOf = m => LP().of(state.lamps, m);
/** a module of a matrix rack: a jack is a slider above or below, and on the panel only when a cord is in it (ui/kit/rack-panel.js) */
const matrixSpec = (g, types, corded) => m => RP().spec(m, { g, types, corded, dial: (m, k) => dialFor(m, k, types) });
function matrixHtml(m, look, g, at) {
  return RP().html(matrixSpec(g, state.types, state.corded)(m), { at, sel: state.sel === m.name, plate: look.plate, reading, jack: (j, name) => jackHtml(m, j, name), lamps: lampsOf(m), style: `--ink:${look.ink};` });
}
/** a module's panel, of its family's own parts (ui/kit/rack-dress.js); O: at, its place; stripe, the colour under its name */
const panelHtml = (m, look, o = {}) => D().html(m, layout(m, k => dialFor(m, k, state.types)), Object.assign({ lab: m.fx && M().LABS?.[m.fx.unit.slice(3)] ? msg('app-open') : '', look, sel: state.sel === m.name, reading, jack: (j, name) => jackHtml(m, j, name), lamps: lampsOf(m), running: !!(state.hold && state.key), out: state.mixer === m.name && state.rack3 ? state.rack3.modules.find(q => q.name === 'OUT' && !q.face) : null, outJack: (q, j) => jackHtml(q, j, '') }, o));
/** what the panel of a whole instrument is drawn with (ui/rack-whole.js) */
const faceOf = q => ({ dial: k => R().dial(k, k.type || state.types.get(k.node) || '', q.name), reading, track: state.track, rack: q.node.program || (state.wholes.length === 1 ? state.rack : ''), sel: state.sel === q.name, lamps: lampsOf(q.module), jack: (m, j) => jackHtml(m, j, ''), title: id => (state.data.racks.find(r => r.id === id) || { title: id }).title });
/** another of the programs of instrument NAME: the whole patch, where it is alone, or that instrument where it stands */
async function putProgram(name, id) {
  if (state.classic) return mountRack(id, { track: state.track }); if (state.busy) return false; finishTurn(); state.busy = true;
  try { if (await run('rack.program', { name, id }) === false) say(sentence(root.S88App.rackError || 'It has no such program'), true); else strike(); } finally { state.busy = false; draw(); }
  return true;
}
/** the family a rack without a case is of: its first module's */
const familyOf = rack => { const m = rack.modules.find(q => q.face); return m ? F().styleOf(m) : 'east'; };
/** its rows of panels; what is left of a shorter one is closed with a blank panel */
const railsHtml = (rows, look, group = list => list.map(q => q[1]).join('')) => rows.map((list, r) => `<div class="rk-rail" data-rk-row="${r}">${
  group((list || []).map((m, i) => [m.name, panelHtml(m, look(m), { at: r * 7 + i })]))}${blankHtml(look({ face: rows.flat()[0] && F().styleOf(rows.flat()[0]) }), r)}</div>`).join('');
const blankHtml = (look, r) => `<div class="rk-blank ${PT().metal(look.metal || 'satin')}${D().dark(look.plate) ? ' is-dark' : ''}" style="${PT().plate(look.plate, 60 + r, look.metal || 'satin')}"></div>`;
const ORDER = ['eurorack', 'cabinet-55', 'cabinet-35', 'cabinet-15', 'matrix-cabinet', 'west-cabinet', 'west-suitcase', 'hundred', 'switchback'];
const cabinetsOf = () => {
  const d = state.data; if (!d) return [];
  const named = [...new Set(d.racks.map(r => r.cabinet).filter(Boolean))].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  return named.map(id => ({ id, title: d.racks.find(r => r.id === id).title, patches: d.racks.filter(r => r.cabinet === id) })).concat([{ id: 'small', title: msg('rack-studio-small-racks'), patches: d.racks.filter(r => !r.cabinet) }]);
};
const opt = (v, label, on) => `<option value="${esc(v)}"${on ? ' selected' : ''}>${esc(label)}</option>`;
const barMode = el => {
  const w = (el && el.clientWidth) || root.innerWidth || 1280;
  return w < 760 ? 'phone' : w < 1180 ? 'mid' : 'desk';
};
const backMore = () => {
  const b = state.el && state.el.querySelector('[data-rk-act="more"]');
  if (b) b.focus({ preventScroll: true });
};
function closeMore(focus = false) {
  if (!state.more) return;
  state.more = false;
  draw();
  if (focus) backMore();
}
function tabsHtml() {
  if (state.only) return '';
  const items = cabinetsOf().map(c =>
    `<button type="button" class="rk-tab" data-rk-tab="${c.id}" aria-pressed="${state.tab === c.id}">${esc(c.title)}</button>`
  ).join('');
  return `<nav class="rkb rk-tabs pl" aria-label="Racks"><div class="pl-seg k-rove" role="toolbar" aria-label="Racks">${items}</div></nav>`;
}
/** where the rack's AUX OUTs go: one to choose for each that has a cord in it (docs/RACKS.md, Other outputs) */
function outsHtml(s) {
  const outs = root.S88Micro.auxPairs(rackNow().whole);
  if (!outs.length) return '';
  const to = s.tracks[state.track].auxOut || [];
  const places = [msg('rack-studio-main')].concat(
    (s.buses || []).map(g => g.name),
    (s.buses || []).length < M().MAX_BUSES ? [msg('rack-studio-new-group')] : []
  );
  const rows = outs.map(o =>
    `<label><b>Out ${o.n}</b><select class="pl-pick" data-rk-sel="aux${o.n}" aria-label="Aux output ${o.n}">${
      places.map((n, i) => opt(i, n, i === (to[o.n - 1] || 0))).join('')
    }</select></label>`
  ).join('');
  return `<div class="rkb-outs rg-lines fill" role="group" aria-label="${esc(msg('rack-studio-aux-outputs'))}" title="${esc(msg('rack-studio-aux-outputs-tip'))}">${rows}</div>`;
}
// A form is a draft until Keep. Pointing at a cap here never turns it.
let making = null;
function startMaking(module = '') {
  finishTurn();
  const t = state.track, d = root.S88Hosts.draft(song(), t, module);
  if (d.error) {
    if (making) { making.error = d.error; paintMaking(); }
    else say(d.error, true);
    return;
  }
  const scale = making?.scale ?? state.scale;
  state.side = '';
  state.more = false;
  making = { ...d, module, scale, at: 0, track: t, design: rackNow().at.design };
  draw();
}
function paintMaking() {
  const box = state.el.querySelector('.rk-make'), d = making;
  if (!box || !d) return;
  const { slots, at, list } = d, s = slots[at];
  const labels = {
    name: msg('rack-make-name'), family: msg('rack-make-family'), source: msg('rack-make-source'),
    save: msg('rack-make-save'), cancel: msg('rack-make-cancel'), label: msg('rack-make-label'),
    target: msg('rack-make-target'), start: msg('rack-make-start'), end: msg('rack-make-end'),
    flip: msg('rack-make-flip'), drop: msg('rack-make-drop'), left: msg('rack-make-left'),
    right: msg('rack-make-right'), replace: msg('rack-make-replace')
  };
  const word = k => esc(labels[k]);
  const named = (k, control) => esc(msg('rack-make-control-action',
    { action: labels[k], control }));
  const formKey = (act, k, control = '') =>
    `<button type="button" data-make="${act}" class="p-btn"
      ${control ? 'aria-label="' + named(k, control) + '"' : ''}>${word(k)}</button>`;
  const field = (id, label, v, n = 24) =>
    `<label>${word(label)}<input class="p-field" data-mk="${id}"
      ${id === 'family' ? 'list="mk-families"' : ''}
      maxlength="${n}" value="${esc(v)}"></label>`;
  const tabs = Array.from({ length: 8 }, (_, i) => {
    const title = slots[i]?.name || msg('rack-make-empty');
    const place = msg('rack-make-place', { number: i + 1 });
    return `<button type="button" class="k-seg-btn" data-make="slot${i}"
      aria-label="${esc(place + ' ' + title)}" aria-pressed="${i === at}"
      ${i > slots.length ? 'disabled' : ''}>${i + 1} ${esc(title)}</button>`;
  }).join('');
  const range = (x, i) => {
    const p = list.find(q => q.key === x.key);
    const unit = p.unit ? ' (' + p.unit + ')' : '';
    const end = (k, label) => `<label>${word(label)}${esc(unit)}
      <input type="number" class="p-field" data-mk="${k}" data-i="${i}"
        aria-label="${named(label, p.name + unit)}"
        min="${p.min}" max="${p.max}" step="any" value="${x[k]}"></label>`;
    return `<div class="mk-range" tabindex="-1"><b>${esc(p.name)}</b>
      ${end('from', 'start')}${end('to', 'end')}
      ${formKey('flip' + i, 'flip', p.name)}${formKey('drop' + i, 'drop', p.name)}</div>`;
  };
  const modules = state.rack3.modules.filter(m => !['OUT', 'KEYS'].includes(m.name));
  const families = new Set((root.S88Library?.items() || [])
    .filter(x => x.shelf === 'Instruments').map(x => x.family).filter(Boolean));
  const taken = root.S88Hosts.kept(d.name);
  box.innerHTML = `<div class="mk-actions"><strong>${esc(msg('rack-make'))}</strong>
    ${formKey('save', 'save')}${formKey('cancel', 'cancel')}</div>
    <div class="mk-fields">${field('name', 'name', d.name)}
    ${field('family', 'family', d.family)}
    <datalist id="mk-families">
      ${[...families].sort().map(x => opt(x, x, false)).join('')}
    </datalist>
    <label>${word('source')}<select class="p-field" data-mk="module">
    ${opt('', msg('rack-make-all'), !d.module)}
    ${modules.map(m => opt(m.name, m.name, m.name === d.module)).join('')}</select></label></div>
    <label class="mk-replace" ${taken ? '' : 'hidden'}>
      <input type="checkbox" data-mk="replace" ${d.replace ? 'checked' : ''}>
      ${word('replace')}</label>
    <div class="mk-tabs">${tabs}</div>
    <div class="mk-controls">${s ? field('label', 'label', s.name, 8) : ''}
      ${s && at > 0 ? formKey('left', 'left') : ''}
      ${s && at < slots.length - 1 ? formKey('right', 'right') : ''}
      ${s ? formKey('remove', 'drop', s.name || msg('rack-make-empty')) : ''}
      <label>${word('target')}<select class="p-field" data-mk="pick">
      ${opt('', msg('rack-make-empty'), true)}
      ${list.filter(p => !p.why).map(p => opt(p.key, p.name, false)).join('')}
      </select></label></div>
    <div role="status" class="mk-hint">${esc(d.error || msg('rack-make-hint'))}</div>
    ${s ? s.targets.map(range).join('') : ''}`;
  const more = state.el.querySelector('[data-make=more]');
  const count = s?.targets.length || 0;
  more.textContent = msg('rack-make-more', { count });
  const zoom = state.el.querySelector('[data-make=zoom]');
  zoom.textContent = msg(d.zoom ? 'rack-make-fit' : 'rack-make-zoom');
  more.hidden = !count;
  box.scrollTop = d.scroll || 0;
  d.scroll = 0;
  if (count === 1 && box.scrollHeight <= box.clientHeight + 1) more.hidden = true;
  for (const cap of state.el.querySelectorAll('[data-rk-node], [data-cl-wheel], [data-cl-pick]')) {
    const k = cap.dataset;
    const key = k.clWheel || k.clPick || k.rkNode + '.' + k.rkParam;
    cap.classList.toggle('mk-linked', !!s?.targets.some(x => x.key === key));
  }
  place();
}
function linkControl(key) {
  const d = making, { slots, at } = d, p = d.list.find(q => q.key === key);
  d.error = '';
  if (!p || p.why) d.error = p?.kind === 'switch' || p?.kind === 'choice'
    ? msg('rack-make-discrete') : msg('rack-make-fixed');
  else if (slots[at]?.targets.some(x => x.key === key)) d.error = msg('rack-make-linked');
  else {
    const target = root.S88Hosts.target(p);
    const current = slots[at] || { name: p.label.slice(0, 8), targets: [] };
    if (!current.targets.length) current.name = p.label.slice(0, 8);
    slots[at] = current;
    // Taking a control from another place moves it, including from a suggested knob.
    for (const slot of slots) slot.targets = slot.targets.filter(x => x.key !== key);
    current.targets.push(target);
    d.slots = slots.filter(slot => slot.targets.length || slot === current);
    d.at = d.slots.indexOf(current);
  }
  paintMaking();
}
function makeAction(id) {
  const d = making, { at, slots } = d, s = slots[at], i = Number(id.slice(4));
  d.error = '';
  const box = state.el.querySelector('.rk-make');
  if (id === 'more') {
    box.scrollTop = box.scrollHeight;
    box.querySelector('.mk-range:last-child')?.focus({ preventScroll: true });
    return;
  }
  if (id === 'zoom') {
    d.zoom = !d.zoom;
    state.el.querySelector('[data-make=zoom]').textContent =
      msg(d.zoom ? 'rack-make-fit' : 'rack-make-zoom');
    place();
    return;
  }
  if (id === 'cancel') { state.scale = d.scale; making = null; draw(); return; }
  if (id === 'save') {
    const { name, family, module, replace } = d;
    if (run('rack.instrument', { name, family, slots, module, replace: !!replace }) === false) {
      d.error = root.S88App.rackError;
      paintMaking();
      return;
    }
    state.scale = d.scale;
    making = null;
    if (module) { state.tab = 'small'; state.rack = ''; }
    say(msg('rack-make-saved', { name, family }));
    draw();
    state.host?.changed?.(d.track);
    return;
  }
  if (id.startsWith('slot')) d.at = i;
  if (id === 'remove') { slots.splice(at, 1); d.at = Math.min(at, slots.length); }
  if (id === 'left' || id === 'right') {
    d.at += id === 'left' ? -1 : 1;
    slots.splice(d.at, 0, ...slots.splice(at, 1));
  }
  if (/^(drop|flip)/.test(id)) d.scroll = box.scrollTop;
  if (id.startsWith('drop')) {
    s.targets.splice(i, 1);
    if (!s.targets.length) s.name = '';
  }
  if (id.startsWith('flip')) {
    const x = s.targets[i];
    [x.from, x.to] = [x.to, x.from];
  }
  paintMaking();
}
function bindMaking(el) {
  el.addEventListener('input', e => {
    const b = e.target, k = b.dataset.mk, d = making;
    if (!k || !d) return;
    const s = d.slots[d.at];
    if (k === 'label') {
      s.name = b.value;
      const tab = el.querySelector(`[data-make="slot${d.at}"]`);
      const title = b.value || msg('rack-make-empty');
      const place = msg('rack-make-place', { number: d.at + 1 });
      tab.textContent = d.at + 1 + ' ' + title;
      tab.setAttribute('aria-label', place + ' ' + title);
      el.querySelector('[data-make=remove]').setAttribute('aria-label',
        msg('rack-make-control-action', { action: msg('rack-make-drop'), control: title }));
    }
    if (k === 'name' || k === 'family') d[k] = b.value;
    if (k === 'name') {
      d.replace = false;
      el.querySelector('[data-mk=replace]').checked = false;
      const taken = root.S88Hosts.kept(d.name);
      el.querySelector('.mk-replace').hidden = !taken;
    }
    if (k === 'replace') d.replace = b.checked;
    if (k === 'from' || k === 'to') s.targets[b.dataset.i][k] = b.valueAsNumber;
  });
  el.addEventListener('change', e => {
    if (e.target.dataset.mk === 'module') startMaking(e.target.value);
    if (e.target.dataset.mk === 'pick' && e.target.value) linkControl(e.target.value);
  });
  const capture = ev => {
    if (!making) return;
    const cap = ev.target.closest('[data-rk-node], [data-cl-wheel], [data-cl-pick]');
    if (!cap && !ev.target.closest('.rk-case')) return;
    if (ev.type === 'keydown' && ev.key === 'Tab') return;
    if (ev.type === 'wheel' || ev.type === 'pointerdown' && ev.pointerType === 'touch') {
      ev.stopImmediatePropagation();
      return;
    }
    ev.preventDefault();
    ev.stopImmediatePropagation();
    if (!cap || !['click', 'keydown'].includes(ev.type) ||
        ev.type === 'keydown' && !['Enter', ' '].includes(ev.key)) return;
    const k = cap.dataset;
    linkControl(k.clWheel || k.clPick || k.rkNode + '.' + k.rkParam);
  };
  for (const type of ['pointerdown', 'click', 'dblclick', 'keydown', 'wheel']) {
    el.addEventListener(type, capture, true);
  }
  el.addEventListener('click', ev => {
    const id = ev.target.closest('[data-make]')?.dataset.make;
    if (id) makeAction(id);
  });
}

/** choices, those that say which group they are in (their third word) under its name */
const grouped = (l, to) => [...new Set(l.map(q => q[2] || ''))].map(k => { const mine = l.filter(q => (q[2] || '') === k).map(to).join(''); return k ? `<optgroup label="${esc(root.S88L10n.fromKey(k))}">${mine}</optgroup>` : mine; }).join('');
/** an instrument's own menu: what its page has beside the drawing (S88Wholes.menu), and Take it apart */
function unitMenu(x) {
  const nice = name => (root.S88MusicLabels ? root.S88MusicLabels.sentence(name) : name);
  const items = WH().menu(x).map(q => (q.choices
    ? `<label class="rkb-lbl"><span class="rkb-word">${esc(root.S88L10n.fromKey(q.say))}</span><select class="pl-pick" data-rk-unit="${esc(q.key)}" aria-label="${esc(x.name + ' ' + root.S88L10n.fromKey(q.say))}">${grouped(q.choices, ([v, name]) => opt(v, nice(name), v === q.value))}</select></label>`
    : `<button type="button" class="pl-b" data-rk-unit="${esc(q.key)}" ${q.run ? `data-rk-run="${esc(q.run)}"` : `value="${esc(q.set)}"`}>${esc(root.S88L10n.fromKey(q.say))}</button>`));
  if (x.whole.machine) items.push(...machineMenu(x));
  if ((CL().defs[x.whole.unit] || {}).more) items.push(`<button type="button" class="pl-b" data-rk-act="settings" aria-haspopup="dialog">${esc(msg('rack-more'))}</button>`);
  return items.join('') + (x.node.inner ? `<button type="button" class="pl-b" data-rk-act="apart" title="${esc(msg('rack-whole-apart-tip'))}">${esc(msg('rack-whole-apart'))}</button>` : '');
}
/** a drum machine's: its kits, and who the keys play (ui/os/core/rack-tracks.js) */
function machineMenu(x) {
  const q = state.wholes.find(w => w.name === x.name), DM = root.S88DrumMachines; if (!q) return [];
  const mine = root.S88ClassicDrums.trackOf(q.place).kit, kits = kitsOf().filter(k => (DM.of({ mode: 3, kit: k.kit }) || {}).id === x.whole.machine), now = kits.find(k => root.S88Ops.equal(k.kit, mine)), C = root.S88C, g = rackNow().whole, has = root.S88RackTracks.front(song(), state.track) === q.place.unit;
  const others = g.nodes.some(n => n.mod && n.mod !== x.name), can = has ? C.when('rack.keys', {}) : C.when('rack.keys', { name: x.name });
  return [`<label class="rkb-lbl"><span class="rkb-word">${esc(msg('rack-tracks-kit'))}</span><select class="pl-pick" data-rk-unit="kit" aria-label="${esc(x.name + ' ' + msg('rack-tracks-kit'))}">${now ? '' : opt('', msg('rack-tracks-own-kit'), true)}${kits.map(k => opt(k.name, k.name, k === now)).join('')}</select></label>`,
    others && can ? `<button type="button" class="pl-b" data-rk-unit="keys" value="${has ? '' : esc(x.name)}" title="${esc(msg('rack-tracks-keys-tip'))}">${esc(msg(has ? 'rack-tracks-give-rack' : 'rack-tracks-give-this'))}</button>` : ''];
}
const kitsOf = () => (root.S88L && root.S88L.presets.kits) || [];
/** a tap at AT has done what it does: its click, which comes after the page is drawn again, is not a press on what the bar has put
 * under the finger. (one somewhere else is another press) */
function spent(at) {
  const stop = ev => { if (Math.hypot(ev.clientX - at.x, ev.clientY - at.y) < 24) { ev.preventDefault(); ev.stopPropagation(); } };
  root.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => root.removeEventListener('click', stop, true), 150);
}
const faceHand = () => ({ track: state.track, turn: turnFace, done: finishTurn, note: press, off: () => letGo(), say });
/** one thing of that menu done */
function unitDo(b) {
  const name = state.sel || (state.classic || {}).name, words = b.getAttribute('aria-label') || b.textContent; if (!name) return; finishTurn();
  if (b.dataset.rkUnit === 'keys') { edit(words, 'rack.keys', b.value ? { name: b.value } : {}, words); draw(); return; }
  if (b.dataset.rkUnit === 'kit') { const q = state.wholes.find(w => w.name === name), k = kitsOf().find(z => z.name === b.value); if (q && k) root.S88ClassicDrums.run(q.place, 'sound.put', { sound: { kit: root.structuredClone(k.kit) } }, { label: k.name }); draw(); return; }
  if (b.dataset.rkRun ? run(b.dataset.rkRun, { name }, { label: words }) === false : !edit(words, 'rack.face', { name, set: { [b.dataset.rkUnit]: b.value } }, '')) draw(); else if (b.dataset.rkRun) say(msg('rack-whole-tune-in', { name }));
}

function barHtml(rack) {
  const s = song();
  const mode = state.mode = barMode(state.el);
  const isPhone = mode === 'phone', isDesk = mode === 'desk';
  const sel = state.sel;
  const cab = cabinetsOf().find(c => c.id === state.tab);
  const info = state.data.racks.find(r => r.id === state.rack) || {};
  const about = info.about || '';
  const nice = name => (root.S88MusicLabels ? root.S88MusicLabels.sentence(name) : name);
  const sameName = n => { const t = (cab && cab.patches.find(p => p.id === state.rack) || {}).title; return !!t && String(n).toLowerCase() === t.toLowerCase(); };
  const tracks = s.tracks
    .map((t, i) => ((t.mode === 3 || t.mode === 4) && !root.S88RackTracks.rackOf(s, i) ? '' : opt(i, i === state.track && sameName(t.name) ? msg('rack-studio-track') + ' ' + (i + 1) : (i + 1) + ' ' + nice(t.name), i === state.track)))
    .join('') + (s.tracks.length < (window.S88.MAX_TRACKS || 8) ? opt(NEW_TRACK, msg('rack-studio-new-track'), false) : '');
  const e = state.seen, nowRack = rackNow(), g = nowRack.graph;
  const cased = !!g.case, matrix = !!g.matrix;
  const now = cab && cab.patches.find(p => p.id === state.rack);
  const all = (g.looks || []).filter(l => l.metal);
  const looks = all.filter(l => l.style === all[0].style);
  const worn = R().lookOf(g, looks[0] && looks[0].style).name;
  const hasJuice = nowRack.whole.nodes.some(n => n.mod && !state.wholes.some(q => q.place && q.name === n.mod));

  // (the page's own heading has the name already: the key says what it opens, and a track that is called after it says only which it is)
  const headed = !state.only && !(state.tab === 'eurorack' && !g.case) && !!now;
  const patchBtn = `<button type="button" class="pl-b rkb-patch" data-rk-sel="patch" value="${esc(state.rack)}" aria-haspopup="dialog" aria-label="${esc(msg('rack-studio-patch') + (now ? ': ' + now.title : ''))}"><span>${esc(now && !headed ? now.title : msg('rack-studio-patch'))}</span><i aria-hidden="true">▾</i></button>`;
  const trackPick = `<label class="rkb-lbl rkb-track">${sameName((s.tracks[state.track] || {}).name) ? '' : `<span class="rkb-word">${esc(msg('rack-studio-track'))}</span>`}<select class="pl-pick" data-rk-sel="track" aria-label="${esc(msg('rack-studio-track'))}" title="${esc(msg('rack-studio-track'))}">${tracks}</select></label>`;
  const addBtn = CP().buttons(['modules']);
  const makeBtn = !nowRack.at ? '' : `<button type="button" class="pl-b" data-rk-act="instrument">${esc(msg('rack-make'))}</button>`;
  const againBtn = `<button type="button" class="pl-b" data-rk-act="again" title="${esc(msg('rack-studio-start-again-tip'))}">${esc(msg('rack-studio-start-again'))}</button>`;
  const cablesBtn = state.classic ? '' : `<button type="button" class="pl-b" data-rk-act="cables" aria-pressed="${state.cables}">${esc(msg('rack-studio-cables'))}</button>`;
  const juiceCtl = !hasJuice ? '' : HW().settingHtml({ label: msg('rack-studio-juice'), k: 'drive', value: e && e.juice || 0, def: 0, attrs: { title: msg('rack-studio-juice-tip'), 'data-rk-juice': '', 'data-rk-node': '', 'data-rk-param': '@juice' } });
  const colourCtl = looks.length <= 1 ? '' : `<label><b>${esc(msg('rack-studio-colour'))}</b><select class="pl-pick" data-rk-sel="colour" aria-label="${esc(msg('rack-studio-colour'))}">${looks.map(l => opt(l.name, nice(l.name), l.name === worn)).join('')}</select></label>`;
  const lookLines = colourCtl || juiceCtl ? `<div class="rg-lines fill">${colourCtl}${juiceCtl}</div>` : '';
  const zoomLabel = msg('rack-studio-zoom-level', { level: root.S88Units ? root.S88Units.percent(state.scale * 100) : pct() });
  const zoomCtl = `<div class="pl-seg rkb-zoom-seg" role="group" aria-label="${esc(msg('rack-studio-zoom'))}"><button type="button" data-rk-act="out" title="${esc(msg('rack-studio-zoom-out'))} (−)" aria-label="${esc(msg('rack-studio-zoom-out'))}">−</button><button type="button" class="rkb-zoom" data-rk-act="full" title="${esc(msg('rack-studio-full-tip'))}" aria-label="${esc(zoomLabel)}">${pct()}</button><button type="button" data-rk-act="in" title="${esc(msg('rack-studio-zoom-in'))} (+)" aria-label="${esc(msg('rack-studio-zoom-in'))}">+</button><button type="button" data-rk-act="fit" title="${esc(msg('rack-studio-fit-tip'))}" aria-pressed="${state.fit === 'all'}">${esc(msg('rack-studio-fit'))}</button></div>`;
  const moreBtn = `<button type="button" class="pl-b rkb-more" data-rk-act="more" aria-expanded="${state.more}" aria-controls="rk-more-pop">${esc(msg('rack-studio-more'))}<i aria-hidden="true">▾</i></button>`;
  const way = (act, sign, label) => `<button type="button" data-rk-act="${act}" title="${esc(label)}" aria-label="${esc(label)}">${sign}</button>`;
  const here = sel ? WH() && WH().at(nowRack.whole, sel) : state.classic && WH().at(nowRack.whole, state.classic.name), unit = here ? unitMenu(here) : '', apartBtn = sel ? unit : '', alone = sel ? '' : unit;
  const selBar = sel ? `<div class="rkb-sel" role="group" aria-label="${esc(sel)}"><b class="rkb-sel-name">${esc(sel)}</b><div class="pl-seg">${way('left', '◀', msg('rack-studio-move-left'))}${way('right', '▶', msg('rack-studio-move-right'))}${way('up', '▲', msg('rack-studio-move-up'))}${way('down', '▼', msg('rack-studio-move-down'))}</div>${apartBtn}<button type="button" class="pl-b rkb-bad" data-rk-act="remove">${esc(msg('rack-studio-take-out'))}</button>${g.case && !here ? `<button type="button" class="pl-b" data-rk-act="swap" aria-pressed="${state.swap === sel}">${esc(msg('rack-studio-swap'))}</button>` : ''}<button type="button" class="pl-b pl-q" data-rk-act="done">${esc(msg('rack-studio-done'))}</button></div>` : '';

  const linkCount = matrix
    ? msg('rack-studio-lines-count', { count: root.S88RackMatrix.lines(g).filter(l => l.outs.length && l.ins.length).length })
    : msg('rack-studio-cables-count', { count: rack.cables.length });
  const counts = e && e.wave && !state.classic
    ? msg('rack-studio-counts', { modules: rack.modules.length, links: linkCount, cycles: e.cost })
    : '';
  const voice = cased && e && e.wave ? CP().engine(e) : '';
  const metaHtml = about || counts || voice
    ? `<div class="rkb-meta">${about ? `<p class="rkb-about">${esc(about)}</p>` : ''}${counts ? `<p class="rkb-counts">${esc(counts)}</p>` : ''}${voice}</div>`
    : '';

  const grp = (cls, body) => (body ? `<div class="rkb-grp ${cls}">${body}</div>` : '');
  const popGroup = (id, title, body) => (body
    ? `<section class="rkb-pop-sec" aria-labelledby="${id}"><h4 id="${id}">${esc(title)}</h4>${body}</section>`
    : '');

  let rowHtml = '';
  let popPatch = '', popRack = '', popLook = '', popView = '';

  if (sel && isPhone) {
    state.more = false;
    rowHtml = selBar;
  } else if (sel) {
    const patchRow = state.only ? '' : patchBtn + (isDesk ? trackPick : '');
    const rackRow = cased ? CP().buttons(isDesk ? null : ['modules']) : addBtn;
    rowHtml = grp('is-patch', patchRow) + grp('is-rack', rackRow) + selBar + moreBtn;
    popPatch = metaHtml + (!state.only && !isDesk ? `<div class="rkb-pop-row">${trackPick}</div>` : '') + outsHtml(s) + `<div class="rkb-pop-acts">${againBtn}</div>`;
    popRack = `<div class="rkb-pop-acts">${cased && !isDesk ? CP().buttons(['case', 'spl']) : ''}${CU().buttons()}${makeBtn}${alone}</div>`;
    popLook = (cablesBtn ? `<div class="rkb-pop-acts">${cablesBtn}</div>` : '') + lookLines;
    popView = `<div class="rkb-pop-acts">${zoomCtl}</div>`;
  } else if (isPhone) {
    const patchRow = state.only ? '' : patchBtn + trackPick;
    const rackRow = cased ? CP().buttons(['modules']) : addBtn;
    rowHtml = patchRow + rackRow + moreBtn;
    popPatch = metaHtml + outsHtml(s) + `<div class="rkb-pop-acts">${againBtn}</div>`;
    popRack = `<div class="rkb-pop-acts">${cased ? CP().buttons(['case', 'spl']) : ''}${CU().buttons()}${makeBtn}${alone}</div>`;
    popLook = (cablesBtn ? `<div class="rkb-pop-acts">${cablesBtn}</div>` : '') + lookLines;
    popView = `<div class="rkb-pop-acts">${zoomCtl}</div>`;
  } else if (mode === 'mid') {
    const patchRow = state.only ? '' : patchBtn + trackPick;
    const rackRow = (cased ? CP().buttons() : addBtn) + CU().buttons();
    rowHtml = grp('is-patch', patchRow) + grp('is-rack', rackRow) + grp('is-view', zoomCtl) + moreBtn;
    popPatch = metaHtml + outsHtml(s) + `<div class="rkb-pop-acts">${againBtn}</div>`;
    popRack = `<div class="rkb-pop-acts">${makeBtn}${alone}</div>`;
    popLook = (cablesBtn ? `<div class="rkb-pop-acts">${cablesBtn}</div>` : '') + lookLines;
  } else {
    const patchRow = state.only ? '' : patchBtn + trackPick;
    const rackRow = (cased ? CP().buttons() : addBtn) + CU().buttons() + makeBtn;
    rowHtml = grp('is-patch', patchRow) + grp('is-rack', rackRow) + grp('is-look', cablesBtn) + grp('is-view', zoomCtl) + moreBtn;
    popPatch = metaHtml + outsHtml(s) + `<div class="rkb-pop-acts">${againBtn}</div>`;
    popRack = alone && `<div class="rkb-pop-acts">${alone}</div>`;
    popLook = lookLines;
  }

  const secs = [
    popGroup('rk-more-patch', msg('rack-studio-group-patch'), popPatch),
    popGroup('rk-more-rack', msg('rack-studio-group-rack'), popRack),
    popGroup('rk-more-look', msg('rack-studio-group-look'), popLook),
    popGroup('rk-more-view', msg('rack-studio-group-view'), popView),
  ].filter(Boolean).join('<hr>');
  const popHtml = state.more
    ? `<div id="rk-more-pop" class="pl-pop rkb-pop" role="region" aria-label="${esc(msg('rack-studio-more'))}" tabindex="-1">${secs}</div>`
    : '';
  const noteHtml = `<div class="rk-note${state.bad ? ' is-bad' : ''}"${state.status ? '' : ' hidden'}><span role="${state.bad ? 'alert' : 'status'}" class="${state.bad ? 'is-bad' : ''}">${esc(state.status)}</span>${mendBtn()}</div>`;
  return `<header class="rkb-head pl"><div class="rkb is-${mode}${sel ? ' is-sel' : ''}">${rowHtml}</div>${popHtml}</header>${noteHtml}`;
}
const noteName = n => ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][n % 12] + (Math.floor(n / 12) - 1);
function keysHtml() {
  const base = 12 * (state.oct + 1), { whites, keys } = root.S88Keybed.lay(base, base + 24);
  return `<div class="rk-keys"><button type="button" class="p-btn" data-rk-act="hold" aria-pressed="${state.hold ? 'true' : 'false'}" title="A key stays down until another is played">Hold</button><button type="button" class="p-btn" data-rk-act="oct-" title="An octave down" aria-label="An octave down">−</button><button type="button" class="p-btn" data-rk-act="oct+" title="An octave up" aria-label="An octave up">+</button><div class="rk-kbd k-rove" role="toolbar" aria-label="Keys" style="--n:${whites}">${keys.map(k => `<button type="button" class="${k.black ? 'rk-b' : 'rk-w'}${state.key === k.n ? ' is-down' : ''}"${k.black ? ` style="--x:${(k.x * whites).toFixed(3)}"` : ''} data-rk-key="${k.n}" aria-label="${noteName(k.n)}"></button>`).join('')}</div></div>`;
}

function rackNow() {
  const s = song(), h = R() && s ? root.S88RackTracks.rackOf(s, state.track) : null, e = h && h.e;
  return e ? { at: h.at, entry: e, whole: e.graph, graph: CU().seen(e.graph) } : null; // (graph: a cube's corner; whole: all of it)
}
/** what tells a control of the page from the others, so that it keeps the keyboard when the page is drawn again */
const HOLDS = ['data-rk-juice', 'data-cu-side', 'data-cu-act', 'data-cu-corner', 'data-cu-axis', 'data-cu-level', 'data-cu-into', 'data-cu-amt', 'data-cu-mode', 'data-cu-kind', 'data-cu-track', 'data-cu-path', 'data-cu-step', 'data-rc-act', 'data-rc-group', 'data-rc-kind', 'data-rc-case', 'data-rc-size', 'data-rc-q', 'data-rk-title', 'data-rk-act', 'data-rk-tab', 'data-rk-sel', 'data-rk-jack', 'data-rk-key', 'data-mx-key', 'data-mx', 'data-mx-link', 'data-mx-num'];
function draw() {
  let at = document.activeElement; const el = state.el; if (!el || !el.isConnected) return;
  let keep = ''; if (at && el.contains(at)) { at = at.closest('.rg-hold') || at; const a = HOLDS.find(x => at.hasAttribute(x)); keep = a ? `[${a}="${CSS.escape(at.getAttribute(a))}"]` : at.dataset.rkNode ? `[data-rk-node="${CSS.escape(at.dataset.rkNode)}"][data-rk-param="${CSS.escape(at.dataset.rkParam)}"]` : ''; }
  const field = at?.dataset.mk;
  const caret = field && at.selectionStart;
  if (field) {
    keep = `[data-mk="${CSS.escape(field)}"]`;
    if (at.dataset.i != null) keep += `[data-i="${at.dataset.i}"]`;
  }
  redraw(el); arrows(el);
  const own = keep && !el.contains(at) && el.querySelector(keep), next = own && own.querySelector('.rg') || own; if (next && document.activeElement !== next) { next.focus({ preventScroll: true }); const g = next.closest('.k-rove'); if (g && root.S88Kit) root.S88Kit.rove(g, next); }
  if (next && caret != null) next.setSelectionRange(caret, caret);
  if (el._rkRove) el._rkRove();
}
/** graph G of the page's track as it is drawn: { g, rack, held (its modules, folded), classic (a whole instrument by itself), P (its pieces), cased }. NARROW_: for a phone. What the hands need of it is in `state` */
function composed(g, narrow_) {
  state.types = new Map(g.nodes.map(n => [n.id, n.type]));
  const rack = g.case ? KS().faces(g) : R().rackOf(g); if (root.S88Hosts) { const list = root.S88Hosts.params(song(), state.track); for (const m of rack.modules) for (const k of m.knobs) { const p = list.find(q => q.slot >= 0 && q.node === k.node && q.param === k.param); if (p) { k.value = p.value / p.scale; k.slot = p.slot; } } }
  const first = rack.modules.find(m => m.face), rows = [], held = HP() && !g.case && !g.matrix ? HP().fold(rack.modules) : { list: rack.modules, mix: '' };
  state.mixer = held.mix; state.narrow = narrow_; // (a panel of the Hundred's stands otherwise on a phone)
  if (g.matrix) { const cords = rack.cables.filter(c => c.b !== 'OUT' && c.a !== 'KEYS'); for (const c of rack.cables) if (c.b === 'OUT') { const m = rack.modules.find(q => q.name === c.a); if (m) m.jacks = m.jacks.filter(j => j !== c.from); } rack.cables = cords; state.corded = new Set(rack.cables.flatMap(c => [c.from, c.to])); }
  for (const m of g.case ? [] : held.list) { if (!m.jacks.length && !m.knobs.length || g.matrix && !m.face && (m.name === 'OUT' || m.name === 'KEYS')) continue; const r = m.name === 'OUT' && !m.face ? rows.length - 1 : m.row || 0; (rows[r] = rows[r] || []).push(m); }
  if (!g.case) for (const m of rack.modules) if (!m.face) m.like = (first || {}).face || ''; // (the key and the output are of the rack's own metal)
  const metal = g.matrix && R().lookOf(g, 'east'), look = m => R().lookOf(g, F().styleOf(m)), box = g.matrix ? null : g.case ? D().box('euro', R().lookOf(g, 'east')) : D().box(familyOf(rack), look(first || {}), rack.modules.some(m => /^208 /.test(m.name)));
  state.wholes = WF() ? WF().of(g, rack, state.track) : []; const classic = WF() ? small(WF().alone(g, rack, state.track, state.narrow)) : null; // (a whole instrument by itself: its own panel, and nothing round it. In a case ui/rack-case.js draws it)
  state.rack3 = rack; state.graph = g; state.classic = classic; state.lamps = (classic ? [] : LP().list(rack.modules, g)).concat(WF() ? WF().eyes(classic ? [classic] : state.wholes) : []);
  // (what can change by itself is given to the page as pieces, and only a piece that is now another text is made again: ui/kit/keep.js)
  const P = KP().pieces(), frame = classic ? ' is-classic' : box ? ' ' + box.cls : '', narrow = state.narrow && held.list !== rack.modules && held.mix;
  const inside = classic ? P.group([[classic.name, WF().own(classic, faceOf(classic)), WF().from(classic)]]) : g.case ? CP().rails(g, rack, P.group) : g.matrix ? matrixRails(g, rows, metal, P.group) : railsHtml(rows, look, P.group);
  const finish = g.matrix ? MX().metal(metal) : classic ? '' : ` style="${box.style}"`;
  const cased = `<div class="rk-case${state.cables ? '' : ' no-cables'}${g.case ? ' has-case' : ''}${narrow ? ' is-narrow' : ''}${frame}"${finish}>${inside}<svg class="rk-cables" aria-hidden="true"></svg></div>`;
  return { g, rack, held, classic, P, cased };
}
function redraw(el) {
  const scroll = el.querySelector('.rk-view'), sx = scroll ? scroll.scrollLeft : 0, sy = scroll ? scroll.scrollTop : 0, list = el.querySelector('.rc-list'), ly = list ? list.scrollTop : 0, side = el.querySelector('.cu-drawer'), dy = side ? side.scrollTop : 0;
  const now = rackNow();
  if (state.data && state.tab === 'eurorack' && !state.only && !(now && now.graph.case)) { state.seen = now && now.entry; const c = cabinetsOf().find(x => x.id === 'eurorack'); el.innerHTML = `<div class="rk-page">${tabsHtml()}${state.status ? `<div class="rk-note" role="status"><span class="${state.bad ? 'is-bad' : ''}">${esc(state.status)}</span></div>` : ''}${CP().start(c ? c.patches : [])}</div>`; bindPage(el); tall(); return; } // (nothing is put in the song until one is chosen)
  if (!now || !state.data) { el.innerHTML = `<div class="rk-page">${tabsHtml()}<div class="rk-empty">${esc(state.status || 'Loading')}</div></div>`; bindPage(el); tall(); return; }
  const pending = root.S88RoomParts?.rackFaces?.(WH().list(now.graph));
  if (pending) {
    state.seen = now.entry;
    pending.then(() => { if (state.el === el && state.seen === now.entry) draw(); },
      error => { if (state.el === el) el.textContent = String(error); });
    return;
  }
  if (making && (making.track !== state.track || making.design !== now.at?.design)) {
    making = null;
  }
  if (making) making.scroll = el.querySelector('.rk-make')?.scrollTop || 0;
  state.seen = now.entry;
  const { g, rack, held, classic, P, cased } = composed(now.graph, !state.card && el.clientWidth > 0 && el.clientWidth < 700);
  const bones = [state.track, state.rack, cased].join('|');
  const drawer = state.card ? '' : state.side ? CU().drawer(now) : CP().drawer(g);
  const keys = state.card || classic && (classic.keys || classic.place) || held.list.some(m => m.jacks.some(j => j.name === 'PRESSURE') && HP() && HP().has(m)) ? '' : keysHtml();
  let fresh = making || el.querySelector('.rk-make') ? null : KP().again(el.querySelector('.rk-case'), bones, P, scopeOver), sameDrawer = false;
  const whole = !fresh;
  if (whole) {
    const head = making ? `<section class="rkb rk-make"></section>
      <div class="mk-tools">
        <button class="p-btn" type="button" data-make="more"></button>
        <button class="p-btn" type="button" data-make="zoom"></button>
      </div>` : barOf(rack);
    el.innerHTML = `<div class="rk-page">${head}<div class="rk-mid"><div class="rk-view"><div class="rk-size">${P.whole(cased)}</div></div>${drawer}</div>${keys}</div>`;
    KP().settle(el.querySelector('.rk-case'), bones, P);
    const d = el.querySelector('.rk-mid > .rc-drawer'); if (d) d._was = drawerIs(g, drawer);
  } else sameDrawer = around(el, g, barOf(rack), drawer, keys);
  const own = el.querySelector('.rk-case'); if (g.matrix) { bindMatrix(el); if (!whole) unlit(own); }
  if (WF()) WF().bind(own, classic ? [classic] : g.case ? state.wholes : [], faceHand());
  if (!making) placed(own);
  if (making) paintMaking();
  bindPage(el, whole ? null : fresh);
  // (a matrix has thousands of elements and few cords: it is measured again only when it has to be)
  if (whole || !g.matrix || fresh.other || el._rkFit !== state.fit) place(); else if (own.querySelector('.rk-cable') || fresh.some(n => n.querySelector('.rk-jack'))) hang();
  if (whole && el._rkSee) el._rkSee.observe(el.querySelector('.rk-view')); // (what is round it may settle after it is drawn)
  LP().watch(el, { graph: g, track: state.track, lamps: state.lamps, tell: lightKeys }); if (g.matrix) MX().lines(); PT().show(own);
  if (whole) { const view = el.querySelector('.rk-view'); view.scrollLeft = sx; view.scrollTop = sy; }
  if (!sameDrawer) { const l = el.querySelector('.rc-list'); if (l) l.scrollTop = ly; const d = state.side && el.querySelector('.cu-drawer'); if (d) d.scrollTop = dy; }
  CP().drawn(sameDrawer); if (state.side) CU().drawn();
}
/** each control of the panels says where in the song it is, as every slider of the page does: so its menu, an LFO put on it, a lane
 * over the song and a MIDI controller are what they are anywhere (ui/midi-knobs.js, ui/mod-drag.js) */
function placed(box) {
  const s = song(), t = state.track; if (!root.S88Hosts || !s.tracks[t] || !root.S88App.destAt) return;
  const list = root.S88Hosts.params(s, t).filter(p => !p.why), keys = new Set(list.map(p => p.key)), at = key => 'tracks.' + t + '.host:' + key;
  for (const e of box.querySelectorAll('[role=slider][data-rk-node]')) { const key = e.dataset.rkNode + '.' + e.dataset.rkParam; if (keys.has(key)) e.dataset.song = at(key); }
  for (const q of state.wholes) if (q.page) {
    const face = box.querySelector(`[data-wh-page="${CSS.escape(q.name)}"]`), Lab = root.S88SynthbookLab; if (!face) continue; const now = Lab.faceOf(q), all = Lab.controls(q.page.id);
    for (const e of face.querySelectorAll('[data-sb-knob], [data-sb-slider]')) {
      const k = e.dataset.sbKnob || e.dataset.sbSlider, c = all.get(k), p = c && Lab.knobOf(q, k, list); if (!c) continue;
      const v = Math.round(now[k] * 100), said = root.S88Units.percent(v), say = { role: 'slider', tabindex: 0, 'aria-label': c.name, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': v, 'aria-valuetext': said };
      for (const [n, x] of Object.entries(say)) e.setAttribute(n, x); if (p) e.dataset.song = at(p.key); if (e._rkKeys) continue; e._rkKeys = true;
      e.addEventListener('keydown', ev => { const by = { ArrowUp: 1, ArrowRight: 1, PageUp: 10, ArrowDown: -1, ArrowLeft: -1, PageDown: -10 }[ev.key]; if (!by) return; ev.preventDefault(); ev.stopPropagation(); const x = clamp(Lab.faceOf(state.wholes.find(z => z.name === q.name) || q)[k] + by / 100, 0, 1); turnFace(q.name, { [k]: x }, k); finishTurn(); state.el.querySelector(`[data-wh-page="${CSS.escape(q.name)}"] [data-sb-${e.dataset.sbKnob ? 'knob' : 'slider'}="${CSS.escape(k)}"]`)?.focus({ preventScroll: true }); });
    }
  }
}
const barOf = rack => (state.card ? '' : barHtml(rack));
const KP = () => root.S88Keep, stale = c => KP().stale(c);
const bindMatrix = el => MX().bind(el, { g: () => (rackNow() || {}).graph, rack: () => state.rack3, el: () => state.el, edit, say });
/** a matrix rack's cabinets: the end of each with its lines, and its modules */
const matrixRails = (g, rows, metal, group) => rows.map((list, r) => `<div class="rk-rail has-matrix pt-plate" data-rk-row="${r}" style="${PT().plate(metal.plate, 50 + r)}">${
  group([['', MX().ends(g, r, r < rows.length - 1, metal.plate)]])}<svg class="mx-lines is-a" aria-hidden="true"></svg><svg class="mx-lines is-b" aria-hidden="true"></svg>${
  group((list || []).map((m, i) => [m.name, matrixHtml(m, metal, g, r * 7 + i)]))}</div>`).join('');
/** a scope's screen goes on showing what it did until it is drawn again */
const scopeOver = (was, now) => { const screen = was.querySelector('.rc-scope'), body = screen && now.querySelector('.rk-body'); if (body) body.appendChild(screen); };
/** no line of a matrix stands out until the hand is on one */
const unlit = box => { box.classList.remove('mx-lit'); box.querySelectorAll('.mx-slot.is-lit').forEach(n => n.classList.remove('is-lit')); };
/** what the drawer was made from: its text, and the look its pictures of modules wear */
const drawerIs = (g, text) => text + JSON.stringify(R().lookOf(g, 'east'));
/** the bar, the keys and the drawer round a rack that is kept. True when the drawer was left alone */
function around(el, g, bar, drawer, keys) {
  const page = el.querySelector('.rk-page'), mid = page.querySelector('.rk-mid'), all = [...page.children], at = all.indexOf(mid);
  KP().blend(page, all.slice(0, at), bar, mid); KP().blend(page, all.slice(at + 1), keys, null);
  const was = [...mid.children].slice(1), one = was.length === 1 && was[0];
  if (!drawer && !one) return false;
  if (one && !state.side && one._was === drawerIs(g, drawer)) return true;
  if (one && state.side && one.matches('.cu-drawer')) { KP().blend(mid, was, drawer, null); return false; }
  for (const n of was) n.remove(); mid.insertAdjacentHTML('beforeend', drawer);
  if (mid.children[1]) mid.children[1]._was = drawerIs(g, drawer); return false;
}
const NEAREST = 4;
/** how near a whole instrument has to come for a finger: until its smallest control but the keys is 44 px */
function nearFor(unit) {
  const now = unit.getBoundingClientRect().width / unit.offsetWidth || 1;
  const small = [...unit.querySelectorAll('button, select, [tabindex], [data-rk-node], [data-rk-jack]')].filter(e => !e.matches('[data-rk-key], [data-sb-midi], [data-rk-title]')).map(e => { const r = e.getBoundingClientRect(); return Math.min(r.width, r.height) / now; }).filter(Boolean);
  return Math.min(NEAREST, Math.max(1.15, 44 / Math.min(44, ...small)));
}
/** a finger comes nearer to where it touched. A picture that is a control by itself, as a wave cube is, is as wide as the page then, and in the middle of it */
function comeNear(unit, x, y) {
  const one = [...unit.querySelectorAll('[data-near]')].find(e => { const r = e.getBoundingClientRect(); return x > r.left && x < r.right && y > r.top && y < r.bottom; }), Z = state.el._rkZoom; if (!one) { Z.about(nearFor(unit), x, y); return; }
  const k = state.scale * (state.el.querySelector('.rk-view').clientWidth - 8) / one.getBoundingClientRect().width; state.near = Math.min(0.6, k * 0.95); Z.about(k, x, y); one.scrollIntoView({ block: 'center', inline: 'center' });
}
/** the page has no height of its own but in an instrument's window: what is left of the Studio's */
function tall() {
  const el = state.el, page = el && el.querySelector('.rk-page'), long = state.classic && state.classic.spec && state.classic.spec.long && state.classic.spec;
  // (a panel made for a phone is as long as it is, and it is the room that is scrolled)
  if (page && long && state.fit === 'wide') { const v = el.querySelector('.rk-view'); page.style.height = Math.ceil(page.offsetHeight - v.offsetHeight + long.h * (v.clientWidth - 4) / long.w + 12) + 'px'; return; }
  if (el && el.querySelector('.rk-page') && (state.room || !state.only)) el.querySelector('.rk-page').style.height = Math.max(root.innerWidth < 720 ? 860 : 420, root.innerHeight - el.getBoundingClientRect().top - 10) + 'px';
}
/** how near a picture that is a control by itself (data-near) may be, to be seen whole at the side of the page */
const seenWhole = (box, view) => { const q = box.querySelector('[data-near]'); return q ? (view.clientWidth - 4) / (2 * q.offsetLeft + q.offsetWidth) : Infinity; };
/** a panel that has another form for a phone, on one (ui/kit/drum-bench.js) */
const small = face => (face && face.spec && face.spec.small && state.narrow ? { ...face, spec: face.spec.small, keys: face.spec.small.keys || (face.spec.small.line || {}).pegs } : face);
/** the cabinet at its scale, and its cables hung from jack to jack */
function place() {
  tall();
  const el = state.el, box = el && el.querySelector('.rk-case'), view = el && el.querySelector('.rk-view'); if (!box) return; el._rkFit = state.fit;
  const w = box.offsetWidth, h = box.offsetHeight;
  if (state.card) { state.near = 0; if (!view.clientWidth || !w) return; size(clamp(Math.min(view.clientWidth / w, view.clientHeight / h), 0.05, 2)); hang(); state.host?.fits?.(box); return; }
  if (making) {
    const fit = Math.min((view.clientWidth - 4) / w, (view.clientHeight - 4) / h, 2);
    size(making.zoom ? Math.max(1.5, fit * 2.5) : fit);
    hang();
    return;
  }
  if (state.narrow && !state.byHand && state.classic && state.classic.spec && state.classic.spec.phone) { size(view.clientWidth / w); hang(); return; } // (one with a layout of its own for a phone)
  // (a track's own, on a phone: it was seen whole in its card, so here it is as tall as the page, and a finger goes along it)
  if (state.only && state.el.clientWidth < 700 && !state.byHand && !(state.classic && state.classic.spec && state.classic.spec.long)) { const whole = (view.clientWidth - 4) / w; state.near = 0; size(clamp((view.clientHeight - 4) / h, Math.min(1, whole), Math.max(1.3, whole))); hang(); return; }
  state.near = state.byHand ? state.near : 0; const unit = state.narrow && g3() && !state.byHand && el.querySelector('.wh-unit'); // (on a phone a whole instrument is as wide as the page, and what stands beside it is along the case)
  if (unit) { size(clamp((view.clientWidth - 4) / unit.offsetWidth, 0.2, 1.3)); hang(); return; }
  if (state.fit === 'wide' && g3() && state.wholes.length) { size(clamp((view.clientWidth - 4) / w, 0.5, 1.3)); hang(); return; } // (the instrument and what is beside it)
  if (state.fit === 'wide' && state.classic && state.classic.spec && state.classic.spec.long) { size(clamp((view.clientWidth - 4) / w, 0.7, 1.8)); hang(); return; }
  size(state.fit === 'wide' && state.classic ? view.clientWidth < 600 ? clamp(Math.min((view.clientHeight - 16) / h, seenWhole(box, view)), 0.6, 1.2) : clamp(Math.min((view.clientWidth - 4) / w, (view.clientHeight - 4) / h), 0.7, 1.8) : state.fit === 'wide' || state.narrow && box.classList.contains('is-narrow') && !state.byHand ? clamp((view.clientWidth - 4) / w, 0.8, state.mixer ? 1.3 : 1) : state.fit === 'all' ? clamp(Math.min((view.clientWidth - 4) / w, (view.clientHeight - 4) / h), ZOOM.min, 2) : state.scale);
  hang();
}
const g3 = () => !!(state.graph && state.graph.case);
const ZOOM = { min: 0.1, max: 6 }, pct = () => Math.round(state.scale * 100) + '%';
/** the cabinet at the scale K (a transform: what is drawn is drawn again at it, so letters and dials stay sharp) */
function size(k) {
  const el = state.el, box = el.querySelector('.rk-case'), size = el.querySelector('.rk-size'), read = el.querySelector('.rkb-zoom'); state.scale = k;
  box.style.transform = k === 1 ? '' : `scale(${k})`; box.classList.toggle('is-small', k < 0.6); box.classList.toggle('is-tiny', k < 0.3); box.classList.toggle('is-far', k < (state.near || 0.6) && state.narrow && !!state.wholes.length); PT().near(box, k * root.devicePixelRatio > PT().LO); size.style.width = box.offsetWidth * k + 'px'; size.style.height = box.offsetHeight * k + 'px';
  if (read) { read.textContent = pct(); read.setAttribute('aria-label', msg('rack-studio-zoom-level',{level:root.S88Units.percent(state.scale*100)})); }
}
/** a scale chosen by hand, and no longer the page's */
const free = k => { if (state.card) return; state.byHand = true; if (state.fit) { state.fit = ''; const b = state.el.querySelector('[data-rk-act="fit"]'); if (b) { b.classList.remove('active'); b.setAttribute('aria-pressed', 'false'); } } size(k); };
const nearer = k => { const v = state.el.querySelector('.rk-view'), r = v.getBoundingClientRect(); state.el._rkZoom.about(k, r.left + v.clientWidth / 2, r.top + v.clientHeight / 2); };
const middle = (b, box) => { const r = b.querySelector('i').getBoundingClientRect(), o = box.getBoundingClientRect(); return { x: (r.left + r.width / 2 - o.left) / state.scale, y: (r.top + r.height / 2 - o.top) / state.scale }; };
const jackEl = (dir, node, port) => state.el.querySelector(`[data-rk-jack="${CSS.escape(dir + '|' + node + '|' + port)}"]`);
const AD = () => root.S88RackAdapters, cablePath = (a, b) => AD().cord(a, b);
/** a cable's colour, by what it carries (the same are in rack-studio.css) */
/** (and where several go in one jack, the adapter they share: ui/kit/rack-adapters.js) */
/** what an adapter should not cover: the jacks, then the controls */
let seen = null; const inTheWay = box => { if (!seen || seen.of !== state.rack3 || seen.box !== box) { const o = box.getBoundingClientRect(), at = (e, bad) => { const r = e.getBoundingClientRect(), k = state.scale; return { x: (r.left - o.left) / k, y: (r.top - o.top) / k, w: r.width / k, h: r.height / k, bad }; }; seen = { of: state.rack3, box, list: [...box.querySelectorAll('.rk-jack i')].map(e => at(e, 12)).concat([...box.querySelectorAll('.pt-hit, .pt-sw')].map(e => at(e, 5))) }; } return seen.list.slice(); };
const spots = new Map(); // (an adapter put somewhere else by hand, for as long as the page is open)
function hang() {
  const el = state.el, box = el && el.querySelector('.rk-case'), svg = el && el.querySelector('.rk-cables'); if (!svg || !state.rack3) return;
  svg.setAttribute('width', box.offsetWidth); svg.setAttribute('height', box.offsetHeight);
  const held = state.pick && state.pick.lifted, key = j => j.dir + '|' + j.node + '|' + j.port, dye = c => D().CORDS[carries(c)], at = new Map(), plugs = [], room = { w: box.offsetWidth, h: box.offsetHeight };
  const list = state.rack3.cables.map((c, i) => ({ c, i, a: jackEl('out', c.from.node, c.from.port), b: jackEl('in', c.to.node, c.to.port) })).filter(q => q.a && q.b && !(held && q.c.to.node === held.to && q.c.to.port === held.in && q.c.from.node === held.from && q.c.from.port === held.out));
  for (const q of list) for (const [j, e, w] of [[q.c.from, q.a, 'p'], [q.c.to, q.b, 'q']]) { const k = key(j); if (!at.has(k)) at.set(k, { k, j, e, ends: [] }); at.get(k).ends.push([q, w]); }
  let art = '', tails = ''; const full = [...at.values()].some(g => g.ends.length > 1) ? inTheWay(box) : [];
  for (const g of at.values()) {
    const n = g.ends.length, here = middle(g.e, box), one = state.rack3.modules.find(m => m.name === 'OUT' && m.jacks.includes(g.j)), other = one && one.jacks.find(j => j !== g.j && j.dir === 'in' && !at.has(key(j))), mate = other && jackEl('in', other.node, other.port);
    if (n < 2 && !mate) { const [q, w] = g.ends[0]; q[w] = here; plugs.push([g.e, dye(q.c)]); continue; }
    const kind = n < 2 ? 'both' : AD().kindOf(n, !mate && !!g.e.querySelector('.is-banana')), id = state.rack + '|' + state.track + '|' + g.k, x = AD().hub({ kind, at: here, to: mate ? middle(mate, box) : null, n, spot: spots.get(id), room, full, colors: g.ends.map(([q]) => dye(q.c)) });
    art += x.svg; if (x.box) full.push({ x: x.box[0], y: x.box[1], w: x.box[2], h: x.box[3], bad: 40 }); if (x.box) tails += `<button type="button" class="rk-ad-grip" tabindex="-1" data-rk-grip="${esc(id)}" data-rk-of="${esc(g.k)}" title="An adapter: what is plugged into it is added together. Drop a cable on it, or drag it out of the way." aria-label="Adapter" style="left:${x.box[0].toFixed(1)}px;top:${x.box[1].toFixed(1)}px;width:${x.box[2]}px;height:${x.box[3]}px"></button>`;
    g.ends.forEach(([q, w], i) => { q[w] = x.ends[i]; if (n > 1) { const say = (w === 'q' ? 'Cable from ' + q.c.a + ' ' + q.c.from.name : 'Cable to ' + q.c.b + ' ' + q.c.to.name) + ', in the adapter on ' + (w === 'q' ? q.c.b + ' ' + q.c.to.name : q.c.a + ' ' + q.c.from.name); tails += `<button type="button" class="rk-tail" data-rk-tail="${q.i}" data-rk-of="${esc(g.k)}" aria-label="${esc(say)}" title="${esc(say)}. Drag it out, or press Delete." style="left:${x.ends[i].x.toFixed(1)}px;top:${x.ends[i].y.toFixed(1)}px"></button>`; } });
  }
  const cords = `<g class="rk-ads">${art}</g>` + list.map(({ c, i, p, q }) => {
    const path = cablePath(p, q);
    return `<g class="rk-cable is-${carries(c)}${state.sel && c.a !== state.sel && c.b !== state.sel ? ' is-far' : ''}" data-i="${i}"><path class="rk-fall" d="${path.d}"/><path class="rk-shade" d="${path.d}"/><path class="rk-wire" d="${path.d}"/><path class="rk-shine" d="${path.d}"/>${AD().boot(path, 0)}${AD().boot(path, 1)}<path class="rk-arrow" d="M5,0L-4,4.4V-4.4Z" transform="${path.arrow}"/></g>`;
  }).join('') + '<path class="rk-loose" d=""/>';
  if (svg._was === cords) svg.querySelector('.rk-loose').setAttribute('d', ''); else { svg.innerHTML = cords; svg._was = cords; }
  D().plugs(box, plugs);
  let hold = box.querySelector('.rk-tails'); if (!hold) { hold = document.createElement('div'); hold.className = 'rk-tails'; svg.after(hold); } const was = document.activeElement && document.activeElement.dataset && hold.contains(document.activeElement) ? document.activeElement.dataset.rkTail : null; const same = hold._was === tails; if (!same) { hold.innerHTML = tails; hold._was = tails; } if (was != null && !same) { const e = hold.querySelector(`[data-rk-tail="${was}"]`); if (e) e.focus({ preventScroll: true }); }
  light();
}
/** an adapter dragged to where it is out of the way */
function dragAdapter(ev, b) {
  ev.preventDefault(); const box = state.el.querySelector('.rk-case'), id = b.dataset.rkGrip, x0 = b.offsetLeft + b.offsetWidth / 2, y0 = b.offsetTop + b.offsetHeight / 2;
  const move = e => { spots.set(id, { x: x0 + (e.clientX - ev.clientX) / state.scale, y: y0 + (e.clientY - ev.clientY) / state.scale }); if (box.isConnected) hang(); }, up = () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up); };
  document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
}

// ======================================================================= edits, each one undo step
const mendBtn = () => (state.mend ? ` <button type="button" class="pl-b" data-rk-act="mend">${esc(msg('rack-why-mend'))}</button>` : '');
/** MEND: [command, args], what would put it right: a button after the words */
const say = (text, bad = false, mend = null) => {
  if (state.card) { if (text && bad) state.host?.say?.(text); return; }
  state.status = text; state.bad = bad; state.mend = mend;
  const box = state.el && state.el.querySelector('.rk-note');
  if (!box) return;
  box.hidden = !text;
  box.classList.toggle('is-bad', !!bad);
  const n = box.querySelector('span');
  if (n) {
    n.textContent = text;
    n.className = bad ? 'is-bad' : '';
    n.setAttribute('role', bad ? 'alert' : 'status');
  }
  box.querySelector('[data-rk-act="mend"]')?.remove();
  box.insertAdjacentHTML('beforeend', mendBtn());
};
/** a command of the machine's on this rack's track; one of the rack's own is told the corner shown (os/app/modular.js) */
const run = (id, args, o) => { const own = (root.S88C.get(id).args || {}).corner; return root.S88C.exec(id, own ? { corner: CU().state.corner, ...args } : args, { at: { track: state.track }, ...o }); };
/** the patch changed by the command ID; what will not compile is refused, and says why */
function edit(label, id, args, done = '') {
  finishTurn(); const now = rackNow(); if (!now) return false;
  const was = plan(now.entry); root.S88App.rackError = '';
  if (run(id, args, { label }) === false) { const why = root.S88App.rackError; if (why) say(sentence(why), true); return false; }
  if (plan(rackNow().entry) !== was) strike(); say(done); draw(); return true;
}
/** what a held key plays: the program, the modules and the cables. A module moved to another place is none of these, and is not to be heard */
const program = e => e.wave.code.map(c => c.slice(0, 4).join()).join(';');
const plan = e => { const g = e.graph; return JSON.stringify([program(e), g.nodes.map(n => [n.id, n.type, n.unit, n.config]).sort((a, b) => (a[0] < b[0] ? -1 : 1)), g.wires.map(w => [w.from, w.out, w.to, w.in].join()).sort(), g.cube && g.cube.cords]); };
const sentence = t => { const s = String(t).trim(), low = /[a-z]/.test(s) ? s : s.charAt(0) + s.slice(1).toLowerCase(); return low + (/[.!?]$/.test(low) ? '' : '.'); };

/** a knob that is one of the instrument's twelve: only its number moves, with nothing compiled */
function moved(el, value) {
  const key = el.dataset.rkNode + '.' + el.dataset.rkParam, now = rackNow(); if (!now || !(now.graph.moves || []).some(m => m.node + '.' + m.param === key)) return false;
  finishTurn(); run('track.knob', { t: state.track, key, value }, { label: el.getAttribute('aria-label') || 'Knob', merge: 'rack ' + state.track + ' ' + key }); return true;
}
/** a knob turned: heard as it moves (the held voice takes the new number), written once when it comes to rest */
function turn(el, value, done) {
  const box = el.closest('.cl-face'), panel = box && state.wholes.find(q => q.name === box.dataset.rkModule)?.spec;
  const own = box && state.wholes.find(q => q.name === box.dataset.rkModule)?.place; if (own) { root.S88ClassicDrums.turn(own, el.dataset.rkNode + '.' + el.dataset.rkParam, value); return; } // (a drum machine's is its kit's, and no part of the rack)
  if (panel?.turn) {
    if (done) return;
    const key = el.dataset.rkNode + '.' + el.dataset.rkParam;
    panel.turn(state.track, { [key]: value }, el.getAttribute('aria-label'));
    return;
  }
  if (root.S88Hosts && moved(el, value)) return;
  const node = el.dataset.rkNode, name = el.dataset.rkParam, num = value / (Number(el.dataset.rkScale) || 1);
  turned(node, name, el.getAttribute('aria-label') || 'Knob', () => (name === '@juice' ? ['rack.juice', { value }] : ['rack.param', { node, name, value: num, even: true }]), done); // (as loud as it was: a knob that is a level is heard as one)
}
/** controls of a drawn face, by the names the drawing has for them: SET is { its name: 0 to 1 }. All that one GRIP moves is one step, however long it is HELD */
function turnFace(module, set, grip, held) {
  stale(state.el && state.el.querySelector(`.rk-case [data-rk-module="${CSS.escape(module)}"]`));
  const k = Object.keys(set)[0]; turned(module, 'grip ' + grip, module + (k === 'acts' ? '' : ' ' + k), t => ['rack.face', { name: module, set: t.set = { ...t.set, ...set } }], false, held);
}
function turned(node, name, label, to, done, held) {
  if (state.turn && (state.turn.node !== node || state.turn.name !== name)) finishTurn();
  if (!state.turn) { Doc().sync(); const now = rackNow(); if (!now) return; state.turn = { node, name, was: now.entry, next: 0, end: 0, label }; }
  const t = state.turn; t.to = to(t);
  if (!t.next) t.next = setTimeout(() => { t.next = 0; if (state.turn === t) run(t.to[0], { ...t.to[1], quick: true }, { label: t.label, trial: true }); }, 50);
  clearTimeout(t.end); if (done) finishTurn(); else if (!held) t.end = setTimeout(finishTurn, 500);
}
/** another song while a control turns, or a stage is held in: it does nothing there */
const meanwhile = (why, ops) => {
  if (why !== 'load' && !(ops || []).some(op => !op.path.length)) return;
  if (state.stage) state.stage = () => false;
  const t = state.turn; if (!t) return;
  state.turn = null; clearTimeout(t.next); clearTimeout(t.end);
};
function finishTurn() {
  Doc().sync(); const t = state.turn; if (!t) return; state.turn = null; clearTimeout(t.next); clearTimeout(t.end);
  Doc().tried(); root.S88App.rackError = ''; // (the tries taken off, and nothing else: the turn is one step)
  if (run(t.to[0], t.to[1], { label: t.label }) === false) { say(sentence(root.S88App.rackError || 'It cannot be turned there'), true); draw(); return; }
  const now = rackNow(); if (state.key && now && program(now.entry) !== program(t.was)) strike(); // (another program, not the same with a new number: the held key starts it)
  if (state.stage) state.stage(); // (a stage that is held in was taken off with them)
  state.seen = (rackNow() || {}).entry;
}

// ======================================================================= racks mounted on a track
const cache = new Map();
const fetchText = async path => { if (!cache.has(path)) { const r = await fetch(path); if (!r.ok) throw new Error('Could not read ' + path); cache.set(path, await r.text()); } return cache.get(path); };
const lib = name => { const at = state.data.libs[name]; return at ? fetchText('spl/libraries/' + at) : null; };
let loading = null;
const script = async src => { await root.S88Later?.sure(); return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Could not load ' + src)); document.body.appendChild(s); }); };
const ready = () => loading = loading || (async () => {
  if (!state.data) state.data = await (await fetch('spl/racks.json')).json();
  if (!root.S88Micro) await script('os/core/micro.js');
  if (!root.S88Racks) await script('os/core/racks.js');
  if (root.S88L) await root.S88L.presetsReady('kits');
  await root.S88Library?.ready().catch(() => {}); // (the names a rack of one's own may not have, and the families it may be in)
  /** @type {Record<string, string>} */
  const MACHINE_ABOUT = {
    boom: 'rack-tracks-about-boom', club: 'rack-tracks-about-club', mayfly: 'rack-tracks-about-mayfly',
    sideboard: 'rack-tracks-about-sideboard', jacquard: 'rack-tracks-about-jacquard',
    glass: 'rack-tracks-about-glass', cascade: 'rack-tracks-about-cascade', crate: 'rack-tracks-about-crate',
  };
  // (the drum machines have no script: each is its kit, on a track of its own)
  if (WH() && !state.data.racks.some(r => r.kit)) state.data.racks.push(...WH().ALL.filter(w => w.machine).map(w => { const ak = Object.hasOwn(MACHINE_ABOUT, w.id) ? MACHINE_ABOUT[w.id] : ''; return { id: w.id, title: w.title[0] + w.title.slice(1).toLowerCase(), design: root.S88DrumMachines.defs[w.machine].name, about: ak ? msg(ak) : '', cabinet: '', kit: w.kit }; }));
  // (a rack only looked at that leaves the song: its page is being closed)
  Doc().listeners.push(meanwhile, (why, _, __, more) => { if (!more?.look) Promise.resolve().then(() => refresh(why)); });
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
/** what rack file IT is built of, BUILT, put on its tracks, as one step */
function mounted(built, it, { track = null, fresh = false }) {
  Doc().sync(); const mark = Doc().mark(), taken = [], over = [];
  for (const x of built) {
    const cur = song(), t = track != null && !taken.length ? track : fresh && !taken.length && state.track >= 0 ? state.track : trackFor(cur, taken);
    const more = t === cur.tracks.length; if (more) root.S88C.exec('track.add', { mode: 0 });
    else if (!R().rackAt(cur, t) && !empty(cur.tracks[t])) over.push((t + 1) + ' ' + cur.tracks[t].name);
    const p = (song().tracks[t].patterns || [])[0], own = p && p.notes && p.notes.length && !same(p.notes, state.notes);
    if (root.S88C.exec('sound.put', { sound: { built: x, notes: !own }, ...(more ? { name: it.title.toUpperCase().slice(0, 16) } : {}) }, { at: { track: t }, label: it.title.toUpperCase() }) === false) throw new Error('The song holds 64 designs, and has them all');
    if (!taken.length) { state.track = t; state.notes = clone(x.notes); } taken.push(t);
  }
  Doc().gather(mark, it.title.toUpperCase());
  if (over.length) {
    const back = !Doc().looked() ? 'Undo brings' : 'If you change nothing here, closing it brings';
    state.status = `It plays track ${over.join(' and ')}, with the notes that were there. ${back} back the old sound.`;
  }
}
/** a drum machine put on a track: TRACK, the one in hand when it is FRESH, or a new one */
function machined(it, { track = null, fresh = false }) {
  Doc().sync(); const C = root.S88C, mark = Doc().mark(), at = track ?? (fresh && state.track >= 0 ? state.track : song().tracks.length), more = at === song().tracks.length, kit = kitsOf().find(k => k.name === it.kit);
  if (more && C.exec('track.add', { mode: 3 }) === false || more && at === song().tracks.length) throw new Error(C.whyNot('track.add', { mode: 3 }) || 'No track');
  for (const sound of [...(more ? [] : [{ patch: root.S88D.initPatch() }]), { kit: clone(kit.kit) }]) if (C.exec('sound.put', { sound, ...(more ? { name: it.title } : {}) }, { at: { track: at }, label: it.design }) === false) throw new Error(C.whyNot('sound.put', { sound }));
  state.track = at; Doc().gather(mark, it.design);
}
/** rack file ID built from its script and put on track T (its own choice when none); FRESH: even if a track has it already */
async function mountRack(id, { track = null, fresh = false } = {}) {
  if (state.busy) return false; state.busy = true;
  const info = () => state.data.racks.find(r => r.id === id);
  try {
    await ready(); const it = info(); if (!it) throw new Error('There is no rack called ' + id);
    finishTurn(); letGo();
    state.tab = it.cabinet || 'small'; state.rack = id; state.sel = ''; state.more = false; state.pick = null; state.status = ''; state.bad = false;
    // (wherever the song has it already, there it is looked at: one that stands by itself too)
    const isThis = (s, i) => {
      const at = R().rackAt(s, i);
      return at ? s.micro[at.design].name === it.design : !!it.kit && (root.S88RackTracks.alone(s, i) || {}).id === id;
    };
    const there = () => {
      const s = song(), t = s.tracks.findIndex((_, i) => isThis(s, i));
      if (t >= 0 && t !== state.track) { state.track = t; Promise.resolve().then(() => state.host?.changed?.(t)); }
      return t >= 0;
    };
    if (!fresh && track == null && there()) return true;
    const from = state.track;
    if (it.kit) {
      if (fresh || track != null) machined(it, { track, fresh });
      else Doc().look(it.design, () => { state.track = from; machined(it, {}); }, there);
      return true;
    }
    const b = await R().run(await fetchText('spl/racks/' + id + '.spl'), { lib });
    if (!b.ok) throw new Error(it.title + ', line ' + b.line + ': ' + b.error);
    // (opened, it is only looked at: ui/os/doc/store.js. Chosen in the page, it is a change like any other)
    if (fresh || track != null) mounted(b.built, it, { track, fresh });
    else Doc().look(it.title.toUpperCase(), () => { state.track = from; mounted(b.built, it, {}); }, there);
    return true;
  } catch (e) { state.status = String(e && e.message || e); state.bad = true; return false; }
  finally { state.busy = false; draw(); if (state.host && state.host.changed) state.host.changed(state.track); }
}

// ======================================================================= the key
function strike() { if (state.key) { const n = state.key; letGo(true); press(n); } }
/** the voice's PRESSURE, 0 to 1: what a MIDI keyboard's channel pressure is, on the track's own channel */
function lean(v) { const t = song() && song().tracks[state.track], ch = t && t.midiCh; if (ch && root.S88Web && root.S88Web.midi) root.S88Web.midi(0xD0 | ch - 1, Math.round(clamp(v, 0, 1) * 127), 0); }
/** N struck; HOW hard, 1 to 127 */
function press(n, how = 104) {
  letGo(true); const E = M(); if (!E) return; state.key = n; state.held = { t: state.track, live: !!(E.transport && E.transport.rec) }; LP().key(n); // (while the song records, a key is played into it. It is let go the way it was pressed)
  try { if (E.start) E.start(); E[state.held.live ? 'liveNoteOn' : 'noteOn'](state.track, n, how); } catch (_) { /* no engine yet */ }
  clearTimeout(state.ear); state.ear = setTimeout(silent, 250); // (once the key has sounded: listening takes a moment)
  showKeys(); clearInterval(state.watch); state.watch = setInterval(() => { if (!state.el || !state.el.isConnected || !state.el.offsetParent) letGo(); }, 400); // (the page left with a key down)
}
/** a key was played and nothing was heard: where the sound stops, and what would let it through (rack.why) */
function silent() {
  const now = rackNow(); if (!now || !now.at || !now.graph.case || state.asked === now.entry || state.turn || state.pick) return; state.asked = now.entry;
  const w = root.S88App.rackWhy(state.track); if (w) say(w.why + '.', true, w.mend); else if (state.mend) say('');
}
function letGo(quiet) { clearInterval(state.watch); if (!state.key) return; try { M()[state.held.live ? 'liveNoteOff' : 'noteOff'](state.held.t, state.key); } catch (_) { /* no engine */ } state.key = 0; LP().key(0); if (!quiet) { showKeys(); if (state.hold) running(); } }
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
  if (k.classList.contains('hp-plate')) { touchPlate(ev, k); return; }
  const first = noteOf(k); if (state.hold && state.key === first) { letGo(); return; } press(first);
  const move = e => { if (e.pointerId !== ev.pointerId) return; const at = document.elementFromPoint(e.clientX, e.clientY), b = at && at.closest && at.closest(KEY); if (b ? noteOf(b) !== state.key : state.key && !state.hold) { if (b) press(noteOf(b)); else letGo(); } };
  const up = e => { if (e.pointerId !== ev.pointerId) return; for (const [t, fn] of ENDS) document.removeEventListener(t, fn); if (!state.hold) letGo(); }, ENDS = [['pointermove', move], ['pointerup', up], ['pointercancel', up]];
  for (const [t, fn] of ENDS) document.addEventListener(t, fn);
}
/** a plate touched: how high on it (or how hard, where that is known) is its voltage, which moves as the finger does; slid along, the next plays */
function touchPlate(ev, k) {
  ev.preventDefault(); k.focus({ preventScroll: true, focusVisible: false }); const P = HP(); state.hold = false; running();
  const at = (b, e, fresh) => { const v = P.force(e, b); P.finger(b, v, e); if (fresh) { lean(v); press(noteOf(b), Math.max(1, Math.round(v * 127))); } else lean(v); };
  at(k, ev, true);
  const move = e => { if (e.pointerId !== ev.pointerId) return; const o = document.elementFromPoint(e.clientX, e.clientY), b = o && o.closest && o.closest('.hp-plate'); if (b) at(b, e, noteOf(b) !== state.key); else if (state.key) { P.lift(state.el); letGo(); lean(0); } };
  const up = e => { if (e.pointerId !== ev.pointerId) return; for (const [t, fn] of ENDS) document.removeEventListener(t, fn); P.lift(state.el); letGo(); lean(0); }, ENDS = [['pointermove', move], ['pointerup', up], ['pointercancel', up]];
  for (const [t, fn] of ENDS) document.addEventListener(t, fn);
}
/** the first plate's note: what START holds */
const baseNote = () => { const m = state.rack3 && state.rack3.modules.find(q => q.knobs.some(k => k.name === 'BASE')), k = m && m.knobs.find(q => q.name === 'BASE'), n = k && rackNow().graph.nodes.find(q => q.id === k.node); return k ? Math.round(n && n.p && n.p[k.param] != null ? n.p[k.param] : k.value) : 48; };
/** the clock's own button: it is in while the first plate is held by it */
function running() { const b = state.el && state.el.querySelector('[data-rk-act="run"]'), on = !!(state.hold && state.key); if (b) { b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', on ? msg('rack-studio-stop') : msg('rack-studio-start')); } if (root.dispatchEvent) root.dispatchEvent(new CustomEvent('s88rackrun', { detail: on })); }
/** a stage's plunger: while it is in, the sequencer goes to that stage at the next pulse and stays; with nothing playing, that stage is played */
function startStage(b, ev) {
  if (state.stage) return; const k = Number(b.dataset.rkStage), now = rackNow(), node = now && now.graph.nodes.find(n => n.type === 'STEPS' && state.rack3.modules.find(m => m.name === b.closest('[data-rk-module]').dataset.rkModule).nodes.includes(n.id)); if (!node) return;
  finishTurn(); const mine = !state.key; state.stage = () => run('rack.stage', { node: node.id, k, quick: true }, { label: 'STAGE ' + k, trial: true }); if (state.stage() === false) { state.stage = null; return; }
  b.classList.add('is-in'); LP().watch(state.el, { graph: rackNow().graph, track: state.track, lamps: state.lamps, tell: lightKeys }); if (mine) { state.hold = false; press(baseNote()); }
  const up = e => { if (ev.pointerId != null ? e.pointerId !== ev.pointerId : e.type === 'keyup' && e.code !== ev.code) return; for (const t of ENDS) document.removeEventListener(t, up, true); b.classList.remove('is-in'); if (mine) letGo();
    Doc().tried(); state.stage = null; state.seen = (rackNow() || {}).entry; if (state.el && state.el.isConnected) LP().watch(state.el, { graph: state.graph, track: state.track, lamps: state.lamps, tell: lightKeys }); }, ENDS = ev.pointerId != null ? ['pointerup', 'pointercancel'] : ['keyup', 'focusout'];
  for (const t of ENDS) document.addEventListener(t, up, true);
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
/** would a cable from A go into B? Any output goes into any input, the module's own too; a joint only into a joint, a spectrum or bands only into their own */
const fits = (a, b) => R().takes(state.rack3, a, b);
/** while a cable is in hand, every jack it could go into is lit */
function light() {
  const box = state.el && state.el.querySelector('.rk-case'); if (!box) return; const p = state.pick; box.classList.toggle('is-patching', !!p);
  for (const b of box.querySelectorAll('[data-rk-jack]')) { const to = p && jackOf(b); b.classList.toggle('is-open', !!p && !!to.jack && fits(p.jack, to.jack)); }
  for (const b of box.querySelectorAll('[data-rk-grip]')) { const e = p && jackEl(...b.dataset.rkOf.split('|')); b.classList.toggle('is-open', !!e && e.classList.contains('is-open')); }
}
/** a cable between two jacks, either way round */
function patch(a, b, lifted) {
  const p = R().plug(state.rack3, { ...a, lifted }, b); if (p.back) return false;
  if (p.why) { say(NO[p.why](), true); return false; }
  const from = p.from.module + ' ' + p.from.jack.name;
  return edit('PATCH ' + from, 'rack.wire', p.args, from + ' into ' + p.to.module + ' ' + p.to.jack.name);
}
const NO = {
  outs: () => msg('rack-studio-a-cable-goes-from-an-output'), ins: () => msg('rack-studio-a-cable-goes-from-an-output-2'),
  joint: () => msg('rack-studio-a-square-jack-is-a-joint'), bands: () => msg('rack-studio-that-output-carries-many-bands-at'),
};
function drop(pick) {
  state.pick = null;
  if (pick && pick.lifted) edit('UNPLUG ' + pick.module + ' ' + pick.jack.name, 'rack.unwire', { cords: [pick.lifted] }, pick.module + ' ' + pick.jack.name + ' unplugged'); else draw();
}
/** B: the jack; TAIL: the cable in its adapter that is taken hold of */
function startCable(ev, b, tail) {
  ev.preventDefault(); b.focus({ preventScroll: true });
  const j = jackOf(b), held = state.pick;
  if (held) { // the second jack of a click and a click
    state.pick = null; if (!patch(held, j, held.lifted)) draw(); return;
  }
  state.pick = R().grab(state.rack3, j, tail); const cable = state.pick.lifted, far = cable && j.jack.dir === 'out';
  if (ev.pointerType === 'touch') state.pick.finger = 1;
  hang(); const box = state.el.querySelector('.rk-case'), src = jackEl(state.pick.jack.dir, state.pick.jack.node, state.pick.jack.port), a = middle(src, box), at = { x: ev.clientX, y: ev.clientY }; let moved = false;
  src.classList.add('is-held'); stale(src);
  const loose = e => { const o = box.getBoundingClientRect(), p = { x: (e.clientX - o.left) / state.scale, y: (e.clientY - o.top) / state.scale }, line = state.el.querySelector('.rk-loose'); if (line) line.setAttribute('d', (state.pick && state.pick.jack.dir === 'in' ? cablePath(p, a) : cablePath(a, p)).d); };
  const move = e => { if (!state.pick) { stop(); return; } if (Math.hypot(e.clientX - at.x, e.clientY - at.y) > 5) moved = true; if (moved) root.S88Zoom.edge(state.el.querySelector('.rk-view'), e.clientX, e.clientY); if (moved || state.pick.stay) loose(e); };
  const up = e => {
    if (!state.pick) { stop(); return; }
    const over = document.elementFromPoint(e.clientX, e.clientY), of = over && over.closest && over.closest('[data-rk-of]'), to = of ? jackEl(...of.dataset.rkOf.split('|')) : over && over.closest && over.closest('[data-rk-jack]');
    if (!moved) { state.pick.stay = true; state.pick.finger = 0; say(cable ? msg('rack-studio-cable-in-hand',{far:far?'output':'input'}) : msg('rack-studio-click-other-end',{from:j.jack.dir})); document.removeEventListener('pointerup', up); return; }
    stop(); const pick = state.pick; state.pick = null;
    if (to && to !== b) { if (!patch(pick, jackOf(to), pick.lifted)) draw(); } else if (to === b) draw(); else drop(pick);
  };
  // (a second finger makes it a pinch: the cable goes back where it was. Nothing is drawn again, since the fingers are on what is there)
  const cancel = () => { stop(); if (!state.pick) return; state.pick = null; src.classList.remove('is-held'); hang(); };
  const stop = () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', cancel); };
  document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', cancel);
}
function neighbours(name) { const rows = [...state.el.querySelectorAll('.rk-rail')].map(r => [...r.querySelectorAll('[data-rk-module]')].map(m => m.dataset.rkModule).filter(n => !['KEYS', 'PANEL', 'OUT'].includes(n))), row = rows.findIndex(r => r.includes(name)); return { rows, row, i: row < 0 ? -1 : rows[row].indexOf(name) }; }
/** where the module picked goes, a step that WAY: {row, before}, or null when there is nowhere */
function step(way) {
  const { rows, row, i } = neighbours(state.sel); if (row < 0) return null;
  if (way === 'left') return i ? { row, before: rows[row][i - 1] } : null;
  if (way === 'right') return i < rows[row].length - 1 ? { row, before: rows[row][i + 2] } : null;
  if (way === 'up') return row ? { row: row - 1, before: rows[row - 1][i] } : null;
  return row === rows.length - 1 && rows[row].length === 1 ? null : { row: row + 1, before: (rows[row + 1] || [])[i] };
}
function shift(way) {
  if (rackNow().graph.case) return CP().shift(way);
  const to = step(way); if (to) edit('MOVE ' + state.sel, 'rack.move', { name: state.sel, row: to.row, ...(to.before ? { before: to.before } : {}) });
}
/** the arrows with nowhere to go say so (and keep the focus: a key held at the edge is not thrown out of the bar) */
function arrows(el) {
  const now = rackNow();
  if (!now || now.graph.case) return;
  for (const b of el.querySelectorAll('.rkb-sel [data-rk-act="left"], .rkb-sel [data-rk-act="right"], .rkb-sel [data-rk-act="up"], .rkb-sel [data-rk-act="down"]')) {
    b.setAttribute('aria-disabled', String(!step(b.dataset.rkAct)));
  }
}
function dragModule(ev, b) {
  if (rackNow().graph.case) return CP().dragModule(ev, b);
  const name = b.dataset.rkTitle, at = { x: ev.clientX, y: ev.clientY }; let moved = false, spot = null;
  if (['KEYS', 'PANEL', 'OUT'].includes(name)) return;
  const mark = () => { state.el.querySelectorAll('.is-before, .is-into').forEach(x => x.classList.remove('is-before', 'is-into')); };
  const move = e => {
    if (!moved && Math.hypot(e.clientX - at.x, e.clientY - at.y) < 6) return; moved = true; b.parentElement.classList.add('is-lifted'); stale(b); mark(); spot = null;
    const over = document.elementFromPoint(e.clientX, e.clientY), rail = over && over.closest('.rk-rail'); if (!rail) return;
    const next = [...rail.querySelectorAll('[data-rk-module]')].find(p => { const r = p.getBoundingClientRect(); return p.dataset.rkModule !== name && !['KEYS', 'PANEL'].includes(p.dataset.rkModule) && e.clientX < r.left + r.width / 2; });
    spot = { row: Number(rail.dataset.rkRow), before: next && next.dataset.rkModule !== 'OUT' ? next.dataset.rkModule : undefined }; (next || rail).classList.add(next ? 'is-before' : 'is-into');
  };
  const up = () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); mark();
    if (!moved) { state.sel = state.sel === name ? '' : name; draw(); spent(at); } else if (!spot || !edit('MOVE ' + name, 'rack.move', { name, row: spot.row, ...(spot.before ? { before: spot.before } : {}) })) draw(); };
  document.addEventListener('pointermove', move); document.addEventListener('pointerup', up);
}
async function addModule(def, spot = null) {
  const now = rackNow(); if (!now || state.busy) return; finishTurn(); state.busy = true;
  try {
    // (after the one picked, or at the end; in a case, where it was let go)
    // (with a cable in hand it goes where that cable does; for a module to be swapped, in its place)
    const held = state.pick, put = held ? R().along(state.rack3, held) : state.swap ? { instead: state.swap } : {}; state.pick = null; state.swap = '';
    const by = state.sel && !now.graph.case ? neighbours(state.sel) : null, next = by && by.row >= 0 ? by.rows[by.row][by.i + 1] : '', had = new Set(now.whole.nodes.map(n => n.mod)); root.S88App.rackError = '';
    if (await run('rack.module', { def, ...put, ...(spot ? { spot: { row: spot.row, x: spot.x } } : {}), ...(by && by.row >= 0 ? { row: by.row, ...(next ? { before: next } : {}) } : {}) }) === false) { say(sentence(root.S88App.rackError || 'It cannot be added'), true); return; }
    CP()?.found(); const more = rackNow().whole.nodes.find(n => n.mod && !had.has(n.mod)); if (more) { state.sel = more.mod; say(held || put.instead ? '' : msg('rack-studio-module-added', { module: more.mod })); }
  } finally { state.busy = false; draw(); const m = state.el.querySelector('[data-rk-module].is-sel'); if (m) m.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
}
/** a patch, picked by its picture */
function choose(what) {
  if (!state.data || state.busy || !RK()) return;
  if (state.more) { state.more = false; draw(); }
  const again = () => state.el.querySelector(`[data-rk-sel="${what}"]`);
  RK().pick({ title: msg('rack-studio-patch'), source: 'cabinet-patches', value: state.rack, again, pick: it => mountRack(it.id, { fresh: true }) });
}
/** a rack's script run, its first voice drawn small and large: [small, large] */
async function pictureOf(id, paint) {
  await ready(); if ((state.data.racks.find(r => r.id === id) || {}).kit) { const img = size => `<img src="kit/shelf/rack-${id}.webp" alt="" style="object-fit:contain;${size}">`; return [img('width:104px;height:44px'), img('width:100%;max-height:230px')]; }
  const b = await R().run(await fetchText('spl/racks/' + id + '.spl'), { lib }), g = b.ok && b.built.length ? b.built[0].graph : null;
  if (!g) return ['', ''];
  const types = new Map(g.nodes.map(n => [n.id, n.type]));
  if (g.matrix) { // (packed, as the page draws it)
    const rack = R().rackOf(g), of = matrixSpec(g, types, new Set()), rows = []; for (const m of rack.modules) if (m.face && (m.jacks.length || m.knobs.length)) (rows[m.row || 0] = rows[m.row || 0] || []).push(of(m));
    const list = rows.filter(Boolean), look = R().lookOf(g, 'east'); return [RP().picture(list, look, true, false), RP().picture(list, look, true, true)]; }
  if (g.case) { const at = new Map(KS().places(g).list.map(p => [p.name, p])), rack = KS().faces(g), base = R().lookOf(g, 'east'); for (const m of rack.modules) m.row = at.get(m.name).row; rack.modules.sort((a, b) => at.get(a.name).x - at.get(b.name).x);
    const look = m => CP().look(base, at.get(m.name)); return [paint(rack, look, types, false), paint(rack, look, types, true)]; }
  const rack = R().rackOf(g), first = rack.modules.find(m => m.face) || {};
  for (const m of rack.modules) if (!m.face) m.like = first.face || '';
  const look = m => R().lookOf(g, F().styleOf(m)); return [paint(rack, look, types, false), paint(rack, look, types, true)];
}
/** the keyboard's cable: Enter takes one from a jack, Enter puts it in another, Escape lets go, Delete pulls one out */
function byKey(b) {
  const x = jackOf(b), held = state.pick;
  if (!held) { state.pick = x; hang(); b.classList.add('is-held'); say(msg('rack-studio-jack-in-hand',{module:x.module,jack:x.jack.name,from:x.jack.dir})); return; }
  state.pick = null;
  if (held.jack.node === x.jack.node && held.jack.port === x.jack.port && held.jack.dir === x.jack.dir) { say(msg('rack-studio-let-go')); draw(); return; }
  if (!patch(held, x, held.lifted)) draw();
}
function pull(b) {
  const x = jackOf(b), list = R().cablesAt(state.rack3, x.jack);
  if (!list.length) { say(msg('rack-studio-no-cable',{module:x.module,jack:x.jack.name})); return; }
  edit('UNPLUG ' + x.module + ' ' + x.jack.name, 'rack.unwire', { cords: list.map(R().cordOf) }, x.module + ' ' + x.jack.name + ' unplugged');
}
const ACTS = {
  settings: () => { const n = state.sel || (state.classic || {}).name, x = n && state.wholes.find(q => q.name === n); if (!x) return; finishTurn(); if (state.more) { state.more = false; draw(); } root.S88RackLabFace.more(state.track, x, faceHand()); },
  apart: () => { const n = state.sel || (state.classic || {}).name; if (!n) return; state.sel = ''; state.more = false; if (!edit('TAKE APART ' + n, 'rack.apart', { name: n }, msg('rack-whole-taken-apart', { name: n }))) draw(); },
  more: () => {
    state.more = !state.more;
    draw();
    if (state.more) {
      const pop = state.el && state.el.querySelector('.rkb-pop');
      const coarse = root.matchMedia && root.matchMedia('(pointer: coarse)').matches;
      const first = !coarse && pop && pop.querySelector('button, select, input');
      if (first) first.focus({ preventScroll: true });
      else if (pop) pop.focus({ preventScroll: true });
    } else backMore();
  },
  done: () => {
    const was = state.sel;
    state.sel = '';
    draw();
    const t = was && state.el && state.el.querySelector(`[data-rk-title="${CSS.escape(was)}"]`);
    if (t) t.focus({ preventScroll: true });
  },
  instrument: () => { state.more = false; startMaking(); },
  again: () => { state.more = false; mountRack(state.rack, { fresh: true }); },
  cables: () => { state.cables = !state.cables; draw(); }, fit: () => { state.fit = state.fit === 'all' ? 'wide' : 'all'; draw(); }, in: () => nearer(state.scale * 1.25), out: () => nearer(state.scale / 1.25), full: () => nearer(1),
  undo: () => { finishTurn(); if (Doc().canUndo && Doc().canUndo()) { root.S88C.exec('edit.undo'); say(''); draw(); } },
  left: () => shift('left'), right: () => shift('right'), up: () => shift('up'), down: () => shift('down'),
  swap: () => { state.swap = state.swap === state.sel ? '' : state.sel; say(state.swap ? msg('rack-studio-swap-which', { module: state.swap }) : ''); if (state.swap) CP().ask(); else draw(); },
  mend: () => { const m = state.mend; if (m && edit('MEND', m[0], m[1])) state.ear = setTimeout(silent, 50); },
  remove: () => { const n = state.sel; state.sel = ''; if (!edit('REMOVE ' + n, 'rack.remove', { name: n }, n + ' taken out')) draw(); },
  run: () => { if (state.hold && state.key) { state.hold = false; letGo(); } else { state.hold = true; lean(0); press(baseNote(), 100); } running(); },
  hold: () => { state.hold = !state.hold; if (!state.hold) letGo(); draw(); }, 'oct-': () => { state.oct = clamp(state.oct - 1, 0, 6); letGo(); draw(); }, 'oct+': () => { state.oct = clamp(state.oct + 1, 0, 6); letGo(); draw(); },
};
/** EL is thrown away: nothing outside of it is listened to for it any more */
function leave(el) {
  el._rkOff?.abort();
  el._rkZoom?.stop();
  el._rkSee?.disconnect();
}
// Use the insert face on the current corner. The rack compiler and the
// document still own admission, undo, and any changes to live cords.
function openLab(mod) {
  finishTurn();
  const track=state.track, fx=root.S88RackFx;
  const get=()=>state.track===track && fx.labSlot(rackNow()?.graph,mod);
  const start=get();
  if (!start) return;
  root.S88Frames.openFxFace({
    id:'rack.'+track+'.'+mod, whole:true, rack:true, at:{}, dest:()=>null,
    song, get, nice:s=>s, color:'#0b75b8', paint:draw,
    run(cmd,args,merge) {
      const now=rackNow();
      if (!now || get()?.type!==start.type) return false;
      const graph=clone(now.graph);
      if (!fx.labSlot(graph,mod,cmd==='insert.mix'?{mix:args.value}:args)) {
        say(msg('labs-full'),true);
        return false;
      }
      const next=now.whole.cube?root.S88RackCube.put(now.whole,graph,CU().state.corner):graph;
      const r=root.S88RackTracks.change(song(),track,next);
      if (r.error) { say(r.error,true); return false; }
      return root.S88App.editBy(r.ops, start.type, merge);
    }
  });
}
function bindPage(el, only) {
  if (HW() && HW().bindKnobs) for (const at of only || [el.querySelector('.rk-case') || el]) HW().bindKnobs(at, (k, v, info) => { stale(k); turn(k, v, !!(info && info.done)); const names = k.getAttribute('aria-label') || '', m = state.rack3.modules.find(x => names.startsWith(x.name + ' ') && x.knobs.some(q => q.node === k.dataset.rkNode && q.param === k.dataset.rkParam)), q = m && m.knobs.find(x => x.node === k.dataset.rkNode && x.param === k.dataset.rkParam), d = q && R().dial(q, state.types.get(q.node) || '', m.name);
    if (q && q.name === 'BASE' && HP()) { HP().retune(state.el, v); stale(state.el.querySelector('.hp-plate')); if (state.hold && state.key && info && info.done) press(Math.round(v)); }
    const text = d ? reading(v, d) : null; if (text) say(names + ': ' + text); return text; });
  if (!only) HW()?.bindControls(el.querySelector('[data-rk-juice]')?.parentElement, (k, v, { done }) => turn(k, v, done));
  if (CP()) CP().bind(el, PAGE); CU().bind(el, PAGE); if (el._rkBound) return; el._rkBound = true;
  bindMaking(el); for (const type of ['input', 'change']) el.addEventListener(type, ev => stale(ev.target), true); // (what is typed or chosen is not in the text it was made from)
  el._rkOff = new AbortController();
  document.addEventListener('pointerdown', ev => {
    if (!state.more || state.el !== el || !el.isConnected) return;
    if (ev.target && ev.target.closest && ev.target.closest('.rkb-pop, [data-rk-act="more"]')) return;
    const pop = el.querySelector('.rkb-pop');
    const wasIn = !!(pop && pop.contains(document.activeElement));
    const hitsCtl = !!(ev.target && ev.target.closest && ev.target.closest('button, select, input, textarea, [tabindex], [role=slider]'));
    closeMore(wasIn && !hitsCtl);
  }, { capture: true, signal: el._rkOff.signal });
  el.addEventListener('pointerdown', ev => {
    if (ev.button > 0 || !ev.target.closest) return;
    if (state.pick && state.pick.finger) return; // (a second finger, while the first still holds a jack)
    const j = ev.target.closest('[data-rk-jack]'), t = ev.target.closest('[data-rk-title]'), k = ev.target.closest(KEY), stage = ev.target.closest('[data-rk-stage]');
    const tail = ev.target.closest('[data-rk-tail]'), grip = ev.target.closest('[data-rk-grip]'), of = (tail || grip) && jackEl(...(tail || grip).dataset.rkOf.split('|'));
    if (j) startCable(ev, j); else if (of && state.pick) startCable(ev, of); else if (tail) startCable(ev, of, state.rack3.cables[tail.dataset.rkTail]); else if (grip) dragAdapter(ev, grip);
    else if (state.pick) { const p = state.pick; drop(p); }
    else if (t) dragModule(ev, t);
    else if (stage) startStage(stage, ev);
    else if (k) startKey(ev, k);
  });
  el.addEventListener('click', ev => {
    const lab=ev.target.closest('[data-rk-lab]');
    if (lab) { openLab(lab.dataset.rkLab); return; }
    const far = ev.target.closest('.is-far .wh-unit'); if (far) { comeNear(far, ev.clientX, ev.clientY); return; }
    if (ev.detail === 0) { // (Enter or Space: a click with no pointer)
      const j = ev.target.closest('[data-rk-jack]'), t = ev.target.closest('[data-rk-title]'), k = ev.target.closest(KEY);
      if (j) { byKey(j); return; }
      if (t) { const n = t.dataset.rkTitle; state.sel = state.sel === n ? '' : n; draw(); return; }
      if (k) { const n = noteOf(k); if (state.key === n) letGo(); else { press(n); if (!state.hold) setTimeout(() => { if (state.key === n) letGo(); }, 500); } return; } // (Space, or a screen reader's press, has no end: a short note)
    }
    const sel = ev.target.closest('button[data-rk-sel]'); if (sel) { choose(sel.dataset.rkSel); return; }
    if (ev.target.closest('.rk-note') && !ev.target.closest('button') && !state.pick && state.status) { say(''); return; }
    const tab = ev.target.closest('[data-rk-tab]'), act = ev.target.closest('[data-rk-act]'), sw = ev.target.closest('.rk-sw, .pt-sw');
    if (tab) { const id = tab.dataset.rkTab; if (id === 'eurorack') { finishTurn(); letGo(); state.tab = id; state.status = ''; state.sel = ''; const t = casedTrack(); if (t >= 0) state.track = t; draw(); } else { const c = cabinetsOf().find(x => x.id === id), mine = c.patches.find(p => p.id === state.rack) || c.patches[0]; mountRack(mine.id); } }
    else if (ev.target.closest('button[data-rk-unit]')) unitDo(ev.target.closest('button[data-rk-unit]'));
    else if (act) ACTS[act.dataset.rkAct]();
    else if (sw) { const on = sw.getAttribute('aria-pressed') !== 'true', mark = Doc().mark(), t = state.track, mono = sw.dataset.clMono, name = sw.getAttribute('aria-label'); edit(sw.getAttribute('aria-label'), 'rack.param', { node: sw.dataset.rkNode, name: sw.dataset.rkParam, value: on ? 1 : 0 }, name + (on ? ' on' : ' off')); if (mono) { root.S88C.exec('track.mode', { v: on ? 1 : 0 }, { at: { track: t }, label: name }); Doc().gather(mark, name); } } // (UNISON: every voice on one key, so the track is MONO)
  });
  el.addEventListener('change', ev => {
    const own = ev.target.closest('select[data-rk-unit]'); if (own) { unitDo(own); return; }
    const q = ev.target.closest('[data-rk-sel]'); if (!q) return;
    if (/^aux\d$/.test(q.dataset.rkSel)) { const k = q.dataset.rkSel.slice(3) - 1; run('rack.aux', { k, to: Number(q.value) }); draw(); return; }
    if (q.dataset.rkSel === 'colour') { const name = q.value; edit('COLOUR ' + name, 'rack.look', { name }, name.toLowerCase()); return; }
    if (q.dataset.rkSel === 'track') {
      // (a rack only looked at goes from where it was, and what it took with it: it is to be on the track chosen, and there alone)
      const id = state.rack; letGo(); finishTurn(); Doc().lookDone(); const s = song(), t = q.value === NEW_TRACK ? s.tracks.length : Number(q.value), at = root.S88RackTracks.rackOf(s, t);
      if (at) { state.track = t; const it = state.data.racks.find(r => r.design === at.e.name); if (it) { state.rack = it.id; state.tab = it.cabinet || 'small'; } draw(); } else mountRack(id, { track: t });
    }
  });
  el.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && state.more) { ev.preventDefault(); ev.stopPropagation(); closeMore(true); return; }
    if (ev.target.closest('input, select, textarea')) return;
    const stage = ev.target.closest('[data-rk-stage]'); if (stage && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); ev.stopPropagation(); if (!ev.repeat) startStage(stage, ev); return; }
    const plate = ev.target.closest('.hp-plate'), by = plate && { ArrowRight: 1, ArrowLeft: -1 }[ev.key]; if (by) { const q = plate.parentElement.children[Number(plate.dataset.plate) + by]; if (q) { plate.tabIndex = -1; q.tabIndex = 0; q.focus({ preventScroll: true }); } ev.preventDefault(); ev.stopPropagation(); return; }
    const k = ev.target.closest(KEY); if (k && ev.key === 'Enter' && !ev.metaKey && !ev.ctrlKey && !ev.altKey) { typeKey(ev, k); return; }
    if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.closest('button')) { ev.stopPropagation(); return; } // (the button's own press, which the library behind would take for its list)
    if (ev.key === 'Escape' && state.pick) { const p = state.pick; p.lifted = null; drop(p); ev.stopPropagation(); }
    else if (ev.key === 'Escape' && state.sel) { ACTS.done(); ev.stopPropagation(); }
    else if ((ev.key === 'Delete' || ev.key === 'Backspace') && ev.target.closest('[data-rk-tail]')) { const c = state.rack3.cables[ev.target.closest('[data-rk-tail]').dataset.rkTail]; edit('UNPLUG ' + c.a + ' ' + c.from.name, 'rack.unwire', { cords: [{ to: c.to.node, in: c.to.port, from: c.from.node, out: c.from.port }] }, c.a + ' ' + c.from.name + ' unplugged from ' + c.b); ev.preventDefault(); ev.stopPropagation(); }
    else if ((ev.key === 'Delete' || ev.key === 'Backspace') && ev.target.closest('[data-rk-jack]')) { pull(ev.target.closest('[data-rk-jack]')); ev.preventDefault(); ev.stopPropagation(); }
    else if ((ev.key === 'Delete' || ev.key === 'Backspace') && state.sel && !ev.target.closest('.hw-ctl, .hw-knob')) { ACTS.remove(); ev.preventDefault(); ev.stopPropagation(); }
  });
  if (RK()) el._rkRove = RK().jacks(el, { module: '[data-rk-module]', jack: '[data-rk-jack]', id: x => x.dataset.rkJack || x.dataset.rkModule }).rove;
  el.addEventListener('focusin', ev => { // (the cable in hand, hung to the jack the keyboard is on)
    const j = state.pick && ev.target.closest('[data-rk-jack]'), line = j && el.querySelector('.rk-loose'); if (!line) return;
    const box = el.querySelector('.rk-case'), src = jackEl(state.pick.jack.dir, state.pick.jack.node, state.pick.jack.port); if (src && src !== j) line.setAttribute('d', (state.pick.jack.dir === 'in' ? cablePath(middle(j, box), middle(src, box)) : cablePath(middle(src, box), middle(j, box))).d);
  });
  el._rkZoom = root.S88Zoom.bind(el, { view: () => el.querySelector('.rk-view'), box: () => el.querySelector('.rk-case'), scale: () => state.scale, size: free, step: way => ACTS[way > 0 ? 'in' : 'out'](), all: () => ACTS.fit(), busy: () => !!state.pick, min: ZOOM.min, max: ZOOM.max });
  if (root.ResizeObserver) el._rkSee = new ResizeObserver(() => {
    if (state.el !== el) return;
    const thin = el.clientWidth > 0 && el.clientWidth < 700;
    const nextMode = barMode(el);
    if (state.card) place();
    else if (((state.mixer || state.classic && state.classic.spec && (state.classic.spec.small || state.classic.spec.long || state.classic.spec.phone)) && thin !== state.narrow) || nextMode !== state.mode) draw();
    else place();
  }); if (el._rkSee) el._rkSee.observe(el);
}

/** the page in CONTAINER: called at each of the Studio's own draws, so it draws again only when the song's rack has changed */
function mount(container, host) {
  if (!container) return;
  state.card = false; state.host = host; const same = state.el === container && container.querySelector('.rk-page'); state.el = container;
  if (!same) { stand(); if (state.only) state.tab = 'eurorack'; state.only = false; state.room = false; state.more = false; draw(); ready().then(() => { if (state.tab === 'eurorack') { const t = casedTrack(); if (t >= 0) { state.track = t; found(); } } draw(); }, () => {}); return; }
  refresh();
}
/** the song changed under the page (an undo, another surface's edit) */
function refresh(why) {
  if (!state.el || !state.el.isConnected || state.turn || state.busy || state.pick || state.stage || !R()) return;
  const now = rackNow();
  if (why === 'undo' || why === 'redo') {
    state.seen = null;
    state.status = '';
    state.bad = false;
    draw();
    return;
  }
  if (now ? now.entry !== state.seen : state.seen) {
    state.seen = null;
    if (!now && state.tab !== 'eurorack') state.status = 'This track has no rack now. Choose a cabinet above.';
    draw();
  }
}
/** what this page shows, for the address: each rack has one of its own, and the page of a cabinet says which patch it is on */
const stand = () => root.S88Rooms?.stand({
  shows: () => state.only ? '' : state.tab === 'eurorack' && !rackNow()?.graph.case ? 'sys:eurorack' : state.rack ? 'rack:' + state.rack : '',
  go: id => { if (state.data?.racks.some(r => r.id === id)) mountRack(id); else ready().then(() => mountRack(id)); },
});
/** the track with a case in it: this page's own, or the first */
const casedTrack = () => { const s = song(), has = i => { const at = R() && R().rackAt(s, i); return !!(at && s.micro[at.design].graph.case); }; return state.track >= 0 && has(state.track) ? state.track : s.tracks.findIndex((_, i) => has(i)); };
/** the rack file a track's rack came from, by its name */
const found = () => { const now = rackNow(), it = now && state.data.racks.find(r => r.design === now.entry.name); state.rack = it ? it.id : ''; };
/** what ui/rack-case.js uses of this page */
const PAGE = { state, stale: c => stale(c), rackNow, edit, addModule, panelHtml, faceOf, fetchText, say, lib, draw, song, mountRack, backMore, spent };
/** track T's rack in an instrument's window: its own page, without the other racks */
function mountTrack(container, t, host) {
  if (state.el === container && state.only && state.track === t && state.card === !!host?.card && container.querySelector('.rk-page')) { refresh(); return; }
  Object.assign(state, { card: !!host?.card, el: container, host, only: true, room: false, track: t, sel: '', more: false, pick: null, status: '', bad: false, seen: null });
  container.innerHTML = '<div class="rk-page"><div class="rk-empty">Loading</div></div>'; bindPage(container);
  return ready().then(() => { if (state.el !== container) return; const at = root.S88RackTracks.rackOf(song(), t), it = at && state.data.racks.find(r => r.design === at.e.name); state.rack = it ? it.id : ''; state.tab = it ? it.cabinet || 'small' : 'small'; draw(); }, () => {});
}
/** a rack file opened as a module (SYS > MODULES, SYSTEM's RUN, #/open/room/ID): the same page, with it on its track */
function mountRoom(container, id, host) {
  if (state.el === container && state.room === id && container.querySelector('.rk-page')) { mount(container, host); return; }
  state.card = false; state.only = false; state.el = container; state.host = host; state.room = id; state.tab = 'small'; state.more = false; state.status = ''; state.seen = null;
  container.innerHTML = '<div class="rk-page"><div class="rk-empty">Loading</div></div>'; bindPage(container);
  mountRack(id);
  stand();
}

// ======================================================================= the same panels on another page
// (a lesson's rack, ui/lesson-views-rack.js: a song of its own. What this page holds is put back after each.)
function lend(mine, work) {
  const was = {}; for (const k of ['el', 'types', 'graph', 'rack3', 'lamps', 'pick', 'sel', 'scale', ...Object.keys(mine)]) was[k] = state[k];
  Object.assign(state, { pick: null, sel: '' }, mine);
  try { return work(); } finally { Object.assign(state, was); }
}
/** GRAPH's modules in their rows: { html, rack, types, lamps } */
const panels = graph => {
  const rack = R().rackOf(graph), types = new Map(graph.nodes.map(n => [n.id, n.type])), first = rack.modules.find(m => m.face) || {}, rows = [];
  for (const m of rack.modules) { if (!m.face) m.like = first.face || ''; if (!m.jacks.length && !m.knobs.length) continue; const r = m.name === 'OUT' && !m.face ? Math.max(0, rows.length - 1) : m.row || 0; (rows[r] = rows[r] || []).push(m); }
  const lamps = LP().list(rack.modules, graph);
  const box = D().box(familyOf(rack), R().lookOf(graph, F().styleOf(first)), rack.modules.some(m => /^208 /.test(m.name)));
  return { rack, types, lamps, box, html: lend({ graph, types, rack3: rack, lamps }, () => railsHtml([...rows], m => R().lookOf(graph, F().styleOf(m)))) };
};
/** RACK's cables hung in EL's .rk-case, which is drawn at SCALE; PICK, the one in hand */
const hangIn = (el, rack, scale, pick) => lend({ el, rack3: rack, scale, pick: pick || null }, hang);
/** GRAPH as it stands, drawn whole in EL with its cables and with no hands on it, at its own size: what a picture of it is taken from
 * (ui/room/synth-panel.js). T, its track: a drum machine's face is its kit's. Gives { rack, types, wholes } */
const still = (el, graph, t = -1) => lend({ el, track: t, card: true, narrow: false, mixer: '', corded: null, wholes: [], classic: null, cables: true, scale: 1 }, () => {
  if (CP()) CP().hold(PAGE);
  const { rack, P, cased } = composed(graph, false); el.innerHTML = `<div class="rk-page"><div class="rk-mid"><div class="rk-view"><div class="rk-size">${P.whole(cased)}</div></div></div></div>`;
  PT().show(el.querySelector('.rk-case')); hang(); return { rack, types: state.types, wholes: state.wholes };
});
const sayJack = (rack, m, j) => lend({ rack3: rack }, () => jackSay(m, j));

root.S88RackStudio = { ready, refresh, leave, fetchText, lib, faceSet: (name, set, label) => edit(label, 'rack.face', { name, set }), panels, hangIn, still, sayJack, cablePath, reading, dialFor, pictureOf, cabinetsOf, mount, mountRoom, mountTrack, baseNote, act: name => ACTS[name](), rackOfRoom, mountRack, program: putProgram, layout, carries, state, H, stopAll: () => { finishTurn(); letGo(); LP().stop(); if (WF()) WF().stop(); } };
const soundKinds = Reflect.get(root, 'S88SoundKinds');
if (soundKinds && typeof soundKinds === 'object') Reflect.set(soundKinds, 'rackLoader', root.S88RackStudio);
})(typeof window !== 'undefined' ? window : globalThis);
