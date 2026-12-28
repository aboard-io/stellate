// THE HUNDRED'S PANELS (docs/RACKS.md): the nine numbered modules of ui/spl/libraries/modular/hundred.spl, each laid out by hand as
// a panel of its own: pale aluminium, thin leaning letters, fluted knobs under polished domes, bananas for voltages and small jacks
// in six-sided nuts for sounds, a plunger over every stage and twelve plates to touch. The parts are the kit's own
// (ui/kit/parts.js; tools/blender/hundred.py makes the ones only this cabinet has) and the hands are the rack page's.
//
//   P.has(module)                   it is one of them, and drawn here
//   P.layout(module, dialOf, narrow)   {w, h, cells, ...} as ui/os/core/rack-case.js's layout says it, for a picture; ITEMS, what stands where
//   P.html(module, L, o)            the panel. o: as ui/kit/rack-dress.js has it, and OUT, the rack's own output, whose jacks the mixer holds
//   P.fold(modules)                 the modules to draw: without the key and the output, where a panel here stands for them
//   P.force(ev, plate)              how hard a plate is touched, 0 to 1: a pen's or a finger's own pressure, else how high on it
//   P.finger(plate, force)          the light under the finger
//   P.retune(el, base)              the plates' notes, from BASE up
//
// A cabinet is three panels' width across; NARROW, for a phone, is one: the nine then stand under one another.
(function (root) {
'use strict';
const PT = () => root.S88Parts, HW = () => root.S88HwControls, T = () => root.S88Type, F = () => root.S88RackFaces, RF = () => root.S88RackDress, LP = () => root.S88RackLamps;
const f = v => String(Math.round(v * 100) / 100), esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const H = 372, THIRD = 420, FACE = 'lean', NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], note = n => NOTES[n % 12] + (Math.floor(n / 12) - 1);
if (PT() && root.document) { PT().add('hundred-stage', 'hundred-stage'); PT().add('hundred-touch', 'hundred-touch', 5); }
// a cap's colour says what it moves: pitch and time black, a level blue, what bends a sound red, chance ochre
const INK = { time: '#1a1b1e', level: '#2d567f', bend: '#8c2a22', chance: '#b8862f' };

// ======================================================================= what stands where
// a knob [name, x, y, r, colour, {label, big, nums}]; a jack [name, x, y, label]; a box round some of them [x, y, w, h, title]
const PANELS = {
  '140': { title: S88L10n.t('ui-hundred-panel-clock-title'), w: 156, boxes: [[8, 30, 140, 196], [8, 232, 140, 60, 'IN'], [8, 298, 140, 66, 'OUT']],
    knobs: [['TEMPO', 78, 82, 29, 'time', { big: 1, nums: 1 }], ['LENGTH', 78, 178, 15, 'time']], start: [32, 178], run: ['RUN', 124, 178],
    jacks: [['TEMPO CV', 46, 264], ['RESET', 110, 264], ['PULSES', 32, 334], ['ODD', 78, 334], ['EVEN', 124, 334]] },
  '165': { title: S88L10n.t('ui-hundred-panel-random-title'), w: 122, boxes: [[8, 30, 106, 196], [8, 232, 106, 60, 'IN'], [8, 298, 106, 66, 'OUT']],
    knobs: [['DRIFT', 61, 76, 19, 'chance', { nums: 1 }], ['RANGE', 61, 172, 19, 'chance', { nums: 1 }]],
    jacks: [['PULSE IN', 61, 264], ['DRIFT', 26, 334], ['RANDOM', 61, 334], ['NOISE', 96, 334]], lamps: [['VOLTAGE', 43.5, 354.5]] },
  '180': { title: S88L10n.t('ui-hundred-panel-envelope-title'), w: 142, boxes: [[8, 30, 126, 196], [8, 232, 126, 60, 'IN'], [8, 298, 126, 66, 'OUT']],
    knobs: [['ATTACK', 42, 82, 19, 'time'], ['DECAY', 100, 82, 19, 'time'], ['MODE', 71, 176, 15, 'time', { nums: 1 }]],
    jacks: [['PULSE IN', 71, 264], ['ENV', 42, 334], ['INVERT', 100, 334]] },
  '158': { title: S88L10n.t('ui-hundred-panel-oscillators-title'), w: 280, boxes: [[8, 30, 129, 196, 'A'], [143, 30, 129, 196, 'B'], [8, 232, 264, 60, 'IN'], [8, 298, 264, 66, 'OUT']],
    knobs: [['FREQ A', 72, 86, 29, 'time', { big: 1, nums: 1, label: S88L10n.t('ui-hundred-panel-frequency-label') }], ['WAVE A', 72, 182, 17, 'bend', { label: S88L10n.t('ui-hundred-panel-wave-label'), wave: 1 }], ['FREQ B', 208, 86, 29, 'time', { big: 1, nums: 1, label: S88L10n.t('ui-hundred-panel-frequency-label') }], ['WAVE B', 208, 182, 17, 'bend', { label: S88L10n.t('ui-hundred-panel-wave-label'), wave: 1 }]],
    jacks: [['PITCH A', 29, 264], ['WAVE CV A', 73, 264, 'WAVE A'], ['FM A', 117, 264], ['PITCH B', 163, 264], ['WAVE CV B', 207, 264, 'WAVE B'], ['FM B', 251, 264], ['OUT A', 73, 334], ['OUT B', 207, 334]] },
  '111': { title: S88L10n.t('ui-hundred-panel-modulation-title'), w: 140, boxes: [[8, 30, 124, 164, '1'], [8, 200, 124, 164, '2']], times: [[48, 152], [48, 324]],
    knobs: [['DEPTH 1', 70, 78, 21, 'bend', { nums: 1, label: S88L10n.t('ui-hundred-panel-depth-label') }], ['DEPTH 2', 70, 248, 21, 'bend', { nums: 1, label: S88L10n.t('ui-hundred-panel-depth-label') }]],
    jacks: [['IN 1', 28, 162], ['BY 1', 70, 162], ['OUT 1', 112, 162], ['IN 2', 28, 334], ['BY 2', 70, 334], ['OUT 2', 112, 334]] },
  '110': { title: S88L10n.t('ui-hundred-panel-gate-title'), w: 118, boxes: [[8, 30, 102, 164, '1'], [8, 200, 102, 164, '2']],
    jacks: [['IN 1', 33, 80, 'IN'], ['OUT 1', 85, 80, 'OUT'], ['CV 1', 33, 152, 'CV'], ['LEVEL 1', 85, 152, 'LEVEL'], ['IN 2', 33, 250, 'IN'], ['OUT 2', 85, 250, 'OUT'], ['CV 2', 33, 322, 'CV'], ['LEVEL 2', 85, 322, 'LEVEL']], lamps: [['CV 1', 59, 116], ['CV 2', 59, 286]] },
  '106': { title: S88L10n.t('ui-hundred-panel-mixer-title'), w: 302, boxes: [[8, 30, 208, 262], [222, 30, 72, 262], [8, 298, 208, 66, 'IN'], [222, 298, 72, 66, 'DESK']],
    knobs: [1, 2, 3, 4].flatMap(k => [['LEVEL ' + k, 34 + 52 * (k - 1), 94, 18, 'level', { label: S88L10n.t('ui-hundred-panel-level-label') }], ['PAN ' + k, 34 + 52 * (k - 1), 206, 18, 'time', { label: S88L10n.t('ui-hundred-panel-pan-label') }]]).concat([['MASTER', 264, 94, 24, 'level', { big: 1 }]]),
    jacks: [1, 2, 3, 4].map(k => ['IN ' + k, 34 + 52 * (k - 1), 334, String(k)]).concat([['LEFT', 241, 220], ['RIGHT', 276, 220]]), desk: [[241, 334], [276, 334]], heads: [1, 2, 3, 4].map(k => [String(k), 34 + 52 * (k - 1), 52]) },
};
const COLOURS = ['time', 'level', 'bend'];
/** eight stages in three rows: STEP apart, from X; the rest to its right, or, narrow, under it */
function sequencer(narrow) {
  const x0 = narrow ? 58 : 86, step = narrow ? 45.6 : 52, w = narrow ? THIRD : 630, last = x0 + 7 * step, right = last + 32, ys = [116, 184, 252], q = narrow ? { h: H + 78, at: [[64, 396], [160, 412], [248, 412], [336, 412]] } : { h: H, at: [[(right + w - 8) / 2, 80], [(right + w - 8) / 2, 176], [(right + w - 8) / 2, 246], [(right + w - 8) / 2, 334]] };
  const boxes = [[8, 30, (narrow ? w - 8 : right - 4) - 8, 262], [8, 298, (narrow ? w - 8 : right - 4) - 8, 66]]; if (narrow) boxes.push([8, 370, w - 16, 72]); else boxes.push([right + 2, 30, w - 10 - right, 262], [right + 2, 298, w - 10 - right, 66, 'OUT']);
  return { title: S88L10n.t('ui-hundred-panel-sequencer-title'), w, h: q.h, boxes, stages: Array.from({ length: 8 }, (_, i) => [x0 + i * step, 56]), rows: ['A', 'B', 'C'].map((l, i) => [l, narrow ? 22 : 32, ys[i]]), foot: ['STAGE', narrow ? 24 : 34, 334],
    knobs: ['A', 'B', 'C'].flatMap((l, r) => Array.from({ length: 8 }, (_, i) => [l + (i + 1), x0 + i * step, ys[r], narrow ? 14.5 : 16, COLOURS[r], { bare: 1 }])).concat([['STAGES', ...q.at[0], narrow ? 14 : 18, 'time', { nums: 1 }]]),
    jacks: ['A', 'B', 'C'].map((l, i) => ['ROW ' + l, narrow ? 22 : 32, ys[i] + 5, '']).concat(Array.from({ length: 8 }, (_, i) => ['STAGE ' + (i + 1), x0 + i * step, 334, String(i + 1)]), [['PULSE IN', ...q.at[1]], ['RESET', ...q.at[2]], ['PULSE OUT', ...q.at[3], narrow ? 'PULSE OUT' : 'PULSE']]) };
}
/** twelve plates, their notes under them, and what they send */
function touch(narrow) {
  const w = narrow ? THIRD : 630, by = narrow ? 33.4 : 41.4, pw = narrow ? 31.4 : 39.4, ph = narrow ? pw * 290 / 42 : 290, x0 = narrow ? 10 : 12, y0 = narrow ? 34 : 40, end = x0 + 12 * by + 6;
  const at = narrow ? [[56, 318], [154, 326], [246, 326], [338, 326]] : [[(end + w - 8) / 2, 82], [(end + w - 8) / 2, 188], [(end + w - 8) / 2, 264], [(end + w - 8) / 2, 334]];
  return { title: S88L10n.t('ui-hundred-panel-touch-title'), w, boxes: narrow ? [[8, 282, w - 16, 82]] : [[end, 30, w - 8 - end, 126], [end, 162, w - 8 - end, 202, 'OUT']], plates: Array.from({ length: 12 }, (_, i) => [x0 + by * i, y0, pw, ph]), names: narrow ? 264 : y0 + ph + 19,
    knobs: [['BASE', ...at[0], narrow ? 15 : 22, 'time', { nums: 1 }]], jacks: [['PRESSURE', ...at[1]], ['PULSE', ...at[2]], ['GATE', ...at[3]]] };
}
const number = m => (/^(1\d\d) /.exec(typeof m === 'string' ? m : m.name) || [])[1], ours = m => /^hundred/.test(m.face || '');
const specOf = (n, narrow) => (n === '123' ? sequencer(narrow) : n === '112' ? touch(narrow) : PANELS[n]);
/** every part of it has a place here: one with more is drawn by the common rule */
const has = m => { const s = ours(m) && specOf(number(m), false); return !!s && m.knobs.every(k => (s.knobs || []).some(q => q[0] === k.name) || s.run && s.run[0] === k.name) && m.jacks.every(j => (s.jacks || []).some(q => q[0] === j.name)); };
function layout(m, dialOf, narrow) {
  const s = specOf(number(m), narrow), cells = [], h = s.h || H, cell = (kind, part, x, y, r) => cells.push({ kind, part, x: x - r, y: y - 37 - (part.jack ? 14 : r), w: 2 * r, h: 2 * r });
  for (const [n, x, y, r, cap, o] of s.knobs || []) { const k = m.knobs.find(q => q.name === n); if (k) cell('knob', { kind: 'knob', name: n, knob: k, dial: dialOf(k), size: r > 24 ? 'lg' : 'sm', cap, at: [x, y, r, o || {}] }, x, y, r); }
  if (s.run) { const k = m.knobs.find(q => q.name === s.run[0]); if (k) cell('switch', { kind: 'switch', name: k.name, knob: k, dial: dialOf(k) }, s.run[1], s.run[2], 10); }
  for (const [n, x, y] of s.jacks || []) { const j = m.jacks.find(q => q.name === n && (n !== 'DRIFT' || q.dir === 'out')); if (j) cell('jack', { kind: 'jack', name: n, jack: j }, x, y, 12); }
  return { w: s.w, h, cells, tables: [], marks: [], posts: [], items: s };
}
/** the key and the output have no panel where these stand for them: the plates, and the mixer's own two jacks */
function fold(modules) {
  const plays = modules.some(m => number(m) === '112' && has(m)), mix = modules.filter(m => number(m) === '106' && has(m)).pop();
  return { list: modules.filter(m => m.face || !(m.name === 'KEYS' && plays || m.name === 'OUT' && mix)), mix: mix ? mix.name : '' };
}

// ======================================================================= a panel
const word = (t, x, y, size = 5.6, o = {}) => PT().print(t, { x, y, size, track: 0.2, wide: 0.96, anchor: 'middle', ...o });
const WAVES = { sine: 'M0,4C2,-1.4 4,-1.4 6,4S10,9.4 12,4', saw: 'M0,8L6,0V8L12,0V8' };
/** where a scale is numbered: its ends, or the places of a choice */
const scaleOf = (d, big) => { const at = u => F().short(HW().valueAt(u, d.min, d.max, d.curve), d.unit); return d.names ? d.names.map((n, i) => [i / (d.names.length - 1), n]) : d.note ? [[0, note(d.min)], [1, note(d.max)]] : big ? [0, 0.25, 0.5, 0.75, 1].map(u => [u, at(u)]) : [[0, at(0)], [1, at(1)]]; };
function knob(m, c, o) {
  const p = c.part, [x, y, r, q] = p.at, k = p.knob, d = p.dial, w = q.bare ? 2 * r + 13 : 2 * r + 30, h = q.bare ? 2 * r + 13 : 2 * r + 30, colour = INK[p.cap], v = k.value * d.scale;
  const mid = q.bare ? r + 6 + Math.max(0, (h - 2 * r - 12 - 7) / 2) : PT().middle(r, h);
  return HW().renderKnobHtml({ part: true, model: r > 21 ? 'bell' : 'dome', cap: colour, r, w, h, at: [x - w / 2, y - mid], bare: q.bare, label: q.bare ? '' : q.label || p.name, name: m.name + ' ' + p.name, min: d.min, max: d.max, step: d.step, value: v, def: v, unit: d.unit, curve: d.curve, stepped: !!d.names, bipolar: d.min < 0 && d.max > 0,
    valueText: o.reading(v, d), attrs: { 'data-rk-node': k.node, 'data-rk-param': k.param, 'data-rk-scale': d.scale }, nums: q.nums ? scaleOf(d, q.big) : null, set: [5.6, 0.18, 0.95], line: colour === INK.time ? o.look.ink : '' });
}
const html = (m, L, o) => T().use(FACE, () => panel(m, L, o));
function panel(m, L, o) {
  const s = L.items, look = o.look, W = L.w, tall = L.h, fine = [], ink = [], out = [], parts = [], RED = '#c7261b', no = number(m); let html = '';
  // (a lamp stands under the jack it is of; a plunger's is its own cap)
  const all = o.lamps || [], caps = new Set(), cap = name => { const l = all.find(q => q.of === name); if (l) caps.add(l); return l ? LP().html([l]) : ''; };
  // ---- the thin boxes, their titles let into the line
  for (const [x, y, w, h, t] of s.boxes || []) {
    if (!t) { fine.push(`M${f(x)},${f(y)}h${f(w)}v${f(h)}h${f(-w)}z`); continue; }
    const tw = PT().wide(t, 4.4, 0.24) + 7; fine.push(`M${f(x + 7 + tw)},${f(y)}H${f(x + w)}V${f(y + h)}H${f(x)}V${f(y)}H${f(x + 7)}`); ink.push(word(t, x + 7 + tw / 2, y + 2.2, 4.4, { track: 0.24 }));
  }
  // ---- its name, and its number at the other end of the line
  ink.push(PT().print(s.title, { x: 19, y: 20.5, size: 7, track: 0.26, class: 'rkp-name' }), PT().print(no, { x: W - 19, y: 20.5, size: 7, track: 0.2, anchor: 'end' }));
  // ---- the controls
  for (const c of L.cells) {
    const p = c.part, x = c.x + c.w / 2;
    if (c.kind === 'knob') { html += knob(m, c, o); const q = p.at[3]; if (q.wave) for (const [k, dx] of [['sine', -36], ['saw', 24]]) ink.push(`<path d="${WAVES[k]}" transform="translate(${f(x + dx)} ${f(p.at[1] + 8)})"/>`); continue; }
    if (c.kind === 'switch') { const on = p.knob.value >= 0.5; html += PT().toggle({ model: 'bat', on, label: S88L10n.t('ui-hundred-panel-run-label'), name: m.name + ' RUN', tip: S88L10n.t('ui-hundred-panel-run-on-the-clock-goes-round-tip'), cap: '#d9dbde', w: 30, h: 40, bare: true, k: 0.9, at: [x - 15, s.run[2] - 20], cls: 'rk-sw', attrs: { 'data-rk-node': p.knob.node, 'data-rk-param': p.knob.param } }); ink.push(word('RUN', x, s.run[2] + 26)); continue; }
    const [, jx, jy, label] = s.jacks.find(q => q[0] === p.name && (q[1] === x)), t = label == null ? p.name : label;
    html += `<div class="hp-jack" style="left:${f(jx - 15)}px;top:${f(jy - 15)}px">${o.jack(p.jack, '')}</div>`;
    if (!t) continue; const set = [5.2, 0.15, 0.92], wd = T().draw(t, { size: set[0], track: set[1], wide: set[2] }).w, q = { size: set[0], track: set[1], wide: set[2], anchor: 'middle', x: jx, y: jy - 15.6 };
    if (p.jack.dir === 'out') { parts.push(`<rect x="${f(jx - wd / 2 - 3)}" y="${f(jy - 23.2)}" width="${f(wd + 6)}" height="9.8"/>`); out.push(PT().print(t, q)); } else ink.push(PT().print(t, q));
  }
  for (const [t, x, y] of s.heads || []) ink.push(word(t, x, y, 7));
  for (const [x, y] of s.times || []) ink.push(`<path d="M${x - 2.4},${y + 7.6}l4.8,4.8m0,-4.8l-4.8,4.8"/><path d="M${x + 39.6},${y + 10}h5m-2,-2l2,2l-2,2"/>`);
  // ---- the clock: START, whose cap lights with the pulse
  if (s.start) { const [x, y] = s.start; html += plunger(x, y, 'START', RED, `data-rk-act="run" aria-pressed="${o.running ? 'true' : 'false'}" title="Start: holds the first plate down, and the clock runs. Press it again to stop"`, cap('PULSES')); ink.push(word('START', x, y + 26)); }
  // ---- the stages: a plunger each, lit while it plays, and its number
  (s.stages || []).forEach(([x, y], i) => { html += plunger(x, y, 'Stage ' + (i + 1), RED, `data-rk-stage="${i + 1}" title="Stage ${i + 1}: held down, the sequencer stays on it"`, cap('STAGE ' + (i + 1))); ink.push(word(String(i + 1), x, y + 24, 5)); });
  for (const [t, x, y] of s.rows || []) ink.push(word(t, x, y - 16, 8.4));
  if (s.foot) ink.push(word(s.foot[0], s.foot[1], s.foot[2] - 1, 4.5), word('GATES', s.foot[1], s.foot[2] + 8, 4.5));
  // ---- the plates
  if (s.plates) {
    const b = m.knobs.find(k => k.name === 'BASE'), base = b ? Math.round(b.value) : 48, board = '#1f5c93', art = PT().ink('hundred-touch', board);
    html += `<div class="hp-plates k-rove" role="toolbar" aria-label="Touch plates">${s.plates.map(([x, y, w, h], i) => `<button type="button" class="hp-plate" data-rk-key="${base + i}" data-plate="${i}" tabindex="${i ? -1 : 0}" aria-label="Plate ${i + 1}, ${note(base + i)}" style="left:${f(x)}px;top:${f(y)}px;width:${f(w)}px;height:${f(h)}px;--cap:${board};--pt-at:${art}"><i></i><b></b></button>`).join('')}</div><svg class="pt-ink hp-names" aria-hidden="true">${names(s, base)}</svg>`;
  }
  // ---- the rack's output, in the mixer's corner
  if (s.desk && o.out) s.desk.forEach(([x, y], i) => { const j = o.out.jacks.filter(q => q.dir === 'in')[i]; if (!j) return; html += `<div class="hp-jack" style="left:${x - 15}px;top:${y - 15}px">${o.outJack(o.out, j)}</div>`; ink.push(word('LR'[i], x, y - 15.6, 5.2)); });
  const own = new Map((s.lamps || []).map(([n, x, y]) => [n, [x, y]])), under = l => own.get(l.of) || (([, x, y]) => [x, y + 20.5])((s.jacks || []).find(q => l.by && q[0] === l.by.name) || ['', W - 28, 0]);
  html += root.S88LampPlaces.html(all.filter(l => !caps.has(l)).map(lamp => { const [x, y] = under(lamp); return { lamp, x, y }; }));
  const finish = look.metal || 'satin', at = o.at || 0, night = RF().dark(look.plate);
  const screws = [[8.5, 17], [W - 8.5, 17]].map(([x, y], i) => PT().screw(x, y, at * 3 + i * 5, 0.62)).join('');
  return `<section class="rk-mod is-hundred ${PT().metal(finish)}${night ? ' is-dark' : ''}${o.sel ? ' is-sel' : ''}" data-rk-module="${esc(m.name)}" data-face="${FACE}" aria-label="${esc(m.name)}" style="width:${W}px;height:${tall}px;${PT().plate(look.plate, at, finish)}--ink:${look.ink};--pt-pen:${T().pen(FACE)}px;--paper:${look.plate};">${screws}`
    + `<svg class="pt-ink rkp-ink" aria-hidden="true"><g class="rkp-back">${parts.join('')}</g><path class="hp-fine" d="${fine.join('')}"/>${ink.join('')}<g class="rkp-out">${out.join('')}</g></svg>`
    + `<button type="button" class="rk-title" data-rk-title="${esc(m.name)}" title="${esc(m.name)}. Click to pick it; drag it to another place.">${esc(m.name)}</button>${html}</section>`;
}
/** a red plunger in its nut; its lamp is the cap itself */
const plunger = (x, y, name, cap, attrs, lamp) => `<button type="button" class="hp-stage" aria-label="${esc(name)}" ${attrs} style="left:${f(x - 15)}px;top:${f(y - 15)}px;--cap:${cap};--pt-at:${PT().ink('hundred-stage', cap)};--pt-hot:${PT().ink('hundred-stage', '#ff5a3c')}">${lamp}</button>`;
const names = (s, base) => T().use(FACE, () => s.plates.map(([x, , w], i) => word(note(base + i), x + w / 2, s.names, 5)).join(''));

// ======================================================================= the hand on a plate
function force(ev, b) {
  if (ev.pointerType !== 'mouse' && ev.pressure > 0 && ev.pressure !== 0.5 && ev.pressure < 1) return Math.min(1, 0.1 + 0.9 * ev.pressure);
  const r = b.getBoundingClientRect(); return Math.max(0.04, Math.min(1, (r.bottom - ev.clientY) / r.height));
}
function finger(b, v, ev) {
  const box = b.closest('.hp-plates'); if (box) for (const q of box.querySelectorAll('.is-under')) if (q !== b) q.classList.remove('is-under');
  const r = b.getBoundingClientRect(); b.classList.add('is-under'); b.style.setProperty('--v', f(v)); if (ev) b.style.setProperty('--y', f(Math.max(0, Math.min(100, (ev.clientY - r.top) / r.height * 100))) + '%');
}
const lift = el => { for (const q of el.querySelectorAll('.hp-plate.is-under')) q.classList.remove('is-under'); };
function retune(el, base) {
  const box = el.querySelector('.hp-plates'), m = box && box.closest('.rk-mod'); if (!box) return; base = Math.round(base);
  box.querySelectorAll('.hp-plate').forEach((b, i) => { b.dataset.rkKey = base + i; b.setAttribute('aria-label', S88L10n.t('ui-hundred-panel-plate-value-value2-spoken', { value: String(i + 1), value2: String(note(base + i)) })); });
  m.querySelector('.hp-names').innerHTML = names(touch(m.offsetWidth < 500), base);
}
root.S88HundredPanel = { has, layout, html, fold, force, finger, lift, retune, note, THIRD };
})(typeof window !== 'undefined' ? window : globalThis);
