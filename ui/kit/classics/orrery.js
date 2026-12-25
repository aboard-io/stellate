// ORRERY's panel (ui/kit/classic-panel.js): twelve voices in which anything moves anything, so the panel is about what moves what.
// In the glass the movers are planets, going round as fast as they really do, with a thread of light from each to what it
// moves. Under it is a stone for each mover. Press one and it is in the hand: its own settings are shown, and the bead beside every
// knob is how far that mover moves that knob. All twenty routes are listed as well, and can be set there. (docs/CLASSICS.md)
(function (root) {
'use strict';
const W = 1290, H = 886, NIGHT = '#141c36', BLACK = '#0b0f1e', BRASS = '#c79c4e', IVORY = '#ece3cc', INK = 'rgba(236, 226, 198, 0.95)', C = { x: 645, y: 281, r: 172 }, DOMES = 520, LEAF = 650, TENS = [[0, '0'], [0.5, '5'], [1, '10']];
const AMBER = '#ffae3d', BLUE = '#4fa9ff', GREEN = '#5fd68a', VIOLET = '#a98bff', ROSE = '#ff7fa0', PALE = '#e9dfc4';
// the movers, in the engine's own order (src/stellate88/UnitOrrery.cpp)
const five = (n, w, c, k = 5) => Array.from({ length: k }, (_, i) => ({ k: n + (i + 1), name: w + ' ' + (i + 1), cap: c }));
const FROM = [null, ...five('env', 'ENV', AMBER), ...five('lfo', 'LFO', BLUE), { k: 'vib', name: 'VIB', cap: ROSE }, ...five('ramp', 'RAMP', GREEN, 4), ...five('track', 'TRACK', VIOLET, 3), { k: 'lag', name: 'LAG', cap: ROSE },
  ...[['key', 'How high the key is'], ['velocity', 'How hard it was struck'], ['press', 'How hard it is held'], ['wheel', 'The second wheel'], ['bend', 'The pitch wheel'], ['dice', 'A new number for every key'], ['voice', 'Which of the twelve it is']].map(([k, says]) => ({ k, name: k.toUpperCase().replace('VELOCITY', 'TOUCH'), cap: PALE, says }))];
const each = (t, k = 5) => Array.from({ length: k }, (_, i) => t.replace('#', i + 1));
const TO = ['', 'PITCH', 'PITCH 1', 'PITCH 2', 'WIDTH 1', 'WIDTH 2', 'LEVEL 1', 'LEVEL 2', 'NOISE', 'FM', 'CUTOFF', 'RESONANCE', 'DRIVE', 'LOUDNESS', 'PAN', 'DETUNE', 'GLIDE', 'VIBRATO', ...each('LFO # SPEED'), ...each('LFO # DEPTH'), ...each('ENV # TIME'), ...each('ENV # DEPTH'), 'LAG'];
const ENVF = 1, LFOF = 6, VIB = 11, RAMP = 12, TRACK = 16, LAG = 19, KEY = 20, ROUTES = 20, SPEED = 18, DEPTH = 23, TIME = 28, EDEPTH = 33;
const knob = (k, x, y, label, more) => ({ k, x, y, r: 16, model: 'knurl', cap: IVORY, point: '#1a1a22', label, w: 60, nums: TENS, ...more }), sw = (k, x, y, label, more) => ({ k, x, y, as: 'press', cap: IVORY, lit: AMBER, label, ...more });
const SAW = 'M-6,4L5,-4V4', TRI = 'M-7,4L0,-4L7,4', PULSE = 'M-7,4V-4H0V4H7V-4', R1 = 158, R2 = 286, R3 = 414;
const osc = (n, y) => [knob('freq' + n, 62, y, 'PITCH', { r: 20, w: 76, nums: [[0, '-2'], [0.4, '0'], [1, '3']] }), knob('fine' + n, 124, y, 'FINE', { nums: [[0, '-'], [0.5, '0'], [1, '+']] }), sw('tri' + n, 178, y, 'TRI', { glyph: TRI }), sw('saw' + n, 220, y, 'SAW', { glyph: SAW }), sw('pulse' + n, 262, y, 'PULSE', { glyph: PULSE }), knob('width' + n, 322, y, 'WIDTH'), knob('vol' + n, 392, y, 'LEVEL', { r: 18 })];
const leaves = [], leaf = (id, list) => leaves.push(...list.map(c => ({ ...c, leaf: id }))), slow = { nums: undefined };
for (let i = 1; i <= 5; ++i) {
  leaf('env' + i, [knob(`env${i}_delay`, 66, LEAF, 'DELAY', slow), ...['attack', 'decay', 'sustain', 'release'].map((k, j) => ({ k: `env${i}_${k}`, x: 134 + 44 * j, y: LEAF - 4, as: 'fader', w: 30, h: 96, cap: AMBER, label: '', word: ['ATTACK', 'DECAY', 'SUSTAIN', 'RELEASE'][j] })), knob(`env${i}_depth`, 332, LEAF, 'DEPTH'), sw(`env${i}_loop`, 398, LEAF, 'LOOP')]);
  leaf('lfo' + i, [knob(`lfo${i}_rate`, 78, LEAF, 'SPEED', { r: 24, w: 80, ...slow }), { k: `lfo${i}_wave`, x: 184, y: LEAF, r: 18, model: 'selector', label: 'WAVE', w: 100, nums: [[0, 'TRI'], [0.2, 'UP'], [0.4, 'DOWN'], [0.6, 'SQUARE'], [0.8, 'STEPS'], [1, 'DRIFT']] }, { k: `lfo${i}_start`, x: 292, y: LEAF, r: 16, model: 'selector', label: 'EACH KEY', w: 90, nums: [[0, 'FREE'], [0.5, 'AGAIN'], [1, 'ONCE']] }, knob(`lfo${i}_depth`, 386, LEAF, 'DEPTH')]);
  if (i < 5) leaf('ramp' + i, [knob('ramp' + i, 90, LEAF, 'TIME', { r: 26, w: 90, ...slow })]);
  if (i < 4) leaf('track' + i, [1, 2, 3, 4, 5].map(j => ({ k: `track${i}_${j}`, x: 180 + 48 * (j - 1), y: LEAF - 4, as: 'fader', w: 30, h: 96, cap: VIOLET, label: '', word: ['LOW', '', 'MIDDLE', '', 'HIGH'][j - 1] })));
}
leaf('vib', [knob('vib_rate', 78, LEAF, 'SPEED', { r: 22, w: 80, ...slow }), knob('vib', 170, LEAF, 'DEPTH')]); leaf('lag', [knob('lag_time', 210, LEAF, 'TIME', { r: 22, w: 80, ...slow })]);
const controls = [...osc(1, R1), ...osc(2, R2),
  knob('noise', 62, R3, 'NOISE'), sw('sync_1', 124, R3, 'SYNC'), knob('fm', 184, R3, 'FM'), sw('fm_to', 238, R3, 'TO FILTER'), { k: 'stack', x: 296, y: R3, r: 15, model: 'selector', label: 'STACK', w: 62, nums: [1, 2, 3, 4, 5, 6].map((n, i) => [i / 5, String(n)]) }, knob('detune', 350, R3, 'DETUNE'), knob('glide', 408, R3, 'GLIDE'),
  { k: 'chip', x: 990, y: 136, as: 'chips', cap: '#14161c', by: 96, chips: ['OWN', 'CLEAN', 'ROUND'], tips: ['Its own: the bottom stays whatever the resonance', 'Clean until it clips', 'One volt and no further: round, and it loses its bottom as it rings'] },
  { k: 'cutoff', x: 1200, y: 186, r: 42, model: 'ribs', cap: IVORY, point: '#1a1a22', label: 'CUTOFF', w: 150, nums: [[0, '0'], [0.25, '2'], [0.5, '5'], [0.75, '7'], [1, '10']] },
  knob('resonance', 880, R2 + 8, 'RESONANCE'), knob('drive', 946, R2 + 8, 'DRIVE'), knob('env_cut', 1012, R2 + 8, 'ENV 1', { nums: [[0, '-'], [0.5, '0'], [1, '+']] }), knob('follow', 1078, R2 + 8, 'KEYS', { nums: [[0, '0'], [0.5, '1'], [1, '2']] }),
  knob('touch', 880, R3, 'LOUDER'), knob('touch_cut', 946, R3, 'BRIGHTER'), knob('spread', 1012, R3, 'UNLIKE'), knob('wide', 1078, R3, 'APART'), knob('tune', 1140, R3, 'TUNE', { nums: [[0, '-2'], [0.5, '0'], [1, '2']] }), knob('volume', 1212, R3 - 4, 'VOLUME', { r: 23, w: 80 }), ...leaves];
// what a bead sets: the route's end, by the knob it stands beside
const BEADS = { tune: 1, freq1: 2, freq2: 3, width1: 4, width2: 5, vol1: 6, vol2: 7, noise: 8, fm: 9, cutoff: 10, resonance: 11, drive: 12, volume: 13, wide: 14, detune: 15, glide: 16 };
const domeX = i => 57 + 47 * (i - 1);
// the nineteen shapes, drawn from their own equations: p is one stage, 1 / (1 + jw)
const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], poly = (cs, p) => cs.reduceRight((s, c) => { const q = mul(s, p); return [q[0] + c, q[1]]; }, [0, 0]);
const SHAPES = [['Low, 24 dB an octave', [0, 0, 0, 0, 1]], ['Low, 18', [0, 0, 0, 1]], ['Low, 12', [0, 0, 1]], ['Low, 6', [0, 1]], ['High, 18', [1, -3, 3, -1]], ['High, 12', [1, -2, 1]], ['High, 6', [1, -1]], ['Band, 12 a side', [0, 0, 4, -8, 4]], ['Band, 6 a side', [0, 2, -2]], ['Notch', [1, -2, 2]], ['Phase', [1, -3, 6, -4]],
  ['High 12 and low 6', [0, 2, -4, 2]], ['High 18 and low 6', [0, 2, -6, 6, -2]], ['Notch and low 6', [0, 1, -2, 2]], ['Phase and low 6', [0, 1, -3, 6, -4]], ['Two poles: low', 0], ['Two poles: notch', 1], ['Two poles: high', 2], ['Two poles: band', 3]];
function curve(q) {
  const out = []; for (let i = 0; i <= 38; ++i) {
    const w = 2 ** ((i / 38 - 0.5) * 9), i2 = 1 / (1 + w * w); let m;
    if (Array.isArray(q)) m = Math.hypot(...poly(q, [i2, -w * i2])); else { const re = 1 - w * w, im = 0.55 * w, d = Math.hypot(re, im); m = [1, Math.abs(re), w * w, 0.7 * w][q] / d; }
    out.push((i / 2).toFixed(1) + ',' + (3 - Math.max(-28, Math.min(9, 20 * Math.log10(m + 1e-6))) * 9 / 28).toFixed(1));
  } return 'M' + out.join('L');
}
const PT = () => root.S88Parts, title = (P, t, x0, x1, y) => P.word(t, (x0 + x1) / 2, y, { size: 6.4, track: 0.34 });
// six banks: the best, sky and weather, bows and voices, struck things, clocks and hands, horns and basses and reeds
const PROGRAMS = 'orrery aurora carillon clockwork herald silk mantra solstice perihelion tides cathedral eclipse nebula monsoon glacier thunderhead gossamer rosin chorister vespers tundra lantern driftwood oracle temple icicle parlor locket porcelain pebble anvil chapel raindrop spindle fireflies abacus wicker quicksilver copper beacon comet bronze undertow kestrel antler zephyr marsh granite'.split(' ').map(n => (n === 'orrery' ? n : 'orrery-' + n));
const beadHtml = (k, c) => { const r = c.r || 16, x = c.x + r * 0.78 + 9, y = c.y - r * 0.78 - 9; return `<div class="or-bead" data-or-bead="${BEADS[k]}" role="slider" tabindex="0" aria-orientation="vertical" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0" aria-label="How far it moves ${TO[BEADS[k]].toLowerCase()}" style="left:${(x - 11).toFixed(1)}px;top:${(y - 11).toFixed(1)}px"><svg viewBox="-11 -11 22 22" aria-hidden="true"><circle class="bd-ring" r="8.4"/><path class="bd-arc"/><circle class="bd-ball" r="4.6"/></svg></div>`; };
const option = (list, blank) => list.map((t, i) => (i || blank ? `<option value="${i}">${i ? t.name || t : blank}</option>` : '')).join('');
const orbit = i => 27 + 5.1 * (i - 1); // (nineteen of them, the envelopes nearest the sun)
function glass() {
  let stars = '', rnd = 7; const next = () => (rnd = rnd * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 110; ++i) { const a = next() * 6.283, d = Math.sqrt(next()) * 168; stars += `<circle class="or-star" cx="${(d * Math.cos(a)).toFixed(1)}" cy="${(d * Math.sin(a)).toFixed(1)}" r="${(0.25 + 0.65 * next() ** 3).toFixed(2)}"/>`; }
  return `<div class="or-glass" style="left:${C.x - C.r}px;top:${C.y - C.r}px;width:${2 * C.r}px;height:${2 * C.r}px" role="img" aria-label="What moves what, as it moves"><svg viewBox="-172 -172 344 344" aria-hidden="true"><defs><radialGradient id="or-sun"><stop offset="0" stop-color="#fffbe8"/><stop offset=".35" stop-color="#ffd27a"/><stop offset="1" stop-color="#ff9a2a" stop-opacity="0"/></radialGradient></defs>${stars}<g data-or="orbits">${Array.from({ length: 19 }, (_, i) => `<circle class="or-orbit" r="${orbit(i + 1).toFixed(1)}"/>`).join('')}</g><circle data-or="sun" r="26" fill="url(#or-sun)"/><g data-or="rays"></g><g data-or="planets"></g><g data-or="words" class="or-word"></g></svg></div>`;
}
root.S88Classics.define('orrery', { face: 'low', w: W, h: H, ink: INK, controls,
  body: P => P.plate(0, 0, W, H, BLACK, 'satin', 1, 'cl-body') + P.plate(12, 12, W - 24, 62, '#101730', 'satin', 4, 'cl-inset') + P.plate(12, 82, W - 24, 396, NIGHT, 'satin', 5, 'cl-raised') + P.plate(12, 486, W - 24, 72, BRASS, 'brushed', 6, 'cl-raised') + P.plate(12, 566, 492, 178, NIGHT, 'satin', 2, 'cl-raised') + P.plate(512, 566, W - 524, 178, '#080c1a', 'satin', 7, 'cl-inset') + P.plate(12, 752, W - 24, 128, BLACK, 'satin', 9, 'cl-inset'),
  print: P => P.word('ORRERY', 38, 51, { size: 17, track: 0.55, wide: 1.15, pen: 2, anchor: 'start' }) + title(P, 'ONE', 34, 420, 102) + title(P, 'TWO', 34, 420, 230) + title(P, 'BETWEEN THEM', 34, 420, 358) + title(P, 'FILTER', 850, 1130, 102) + title(P, 'TOUCH', 850, 976, 358) + title(P, 'TWELVE VOICES', 982, 1108, 358) + title(P, 'OUT', 1114, 1250, 358)
    + [[34, 426, 210], [34, 426, 338], [864, 1256, 338]].map(q => P.line(q[0], q[2], q[1], q[2])).join('') + `<g style="--pt-ink:#1d1608">${FROM.map((q, i) => (q ? P.word(q.name, domeX(i), 550, { size: 4.9, track: 0.12 }) : '')).join('')}</g>`
    + PROGRAMS.slice(0, 8).map((_, i) => P.word(String(i + 1), 1000 + 32 * i, 67, { size: 4.6 })).join('') + P.word('PITCH', 58, 874, { size: 4.6 }) + P.word('WHEEL', 118, 874, { size: 4.6 }) + P.word('BANK', 972, 67, { size: 4.6 }),
  over: P => glass() + SHAPES.map(([t, q], i) => `<button type="button" class="or-shape" data-cl-pick="" data-or-shape data-to="${i}" aria-pressed="false" aria-label="Filter shape: ${t}" title="${t}" style="left:${860 + 28.6 * (i % 10) - (i > 9 ? -14 : 0)}px;top:${i > 9 ? 214 : 190}px;--cap:#2a3350;--pt-at:${PT().ink('cl-tile', '#2a3350')}"><svg viewBox="0 0 19 12" aria-hidden="true"><path d="${curve(q)}"/></svg></button>`).join('')
    + FROM.map((q, i) => (q ? `<button type="button" class="or-mover" data-or-mover="${i}" aria-pressed="false" aria-label="${q.name} in the hand" title="${q.name}${q.says ? ': ' + q.says.toLowerCase() : ''}. Press, and the beads say how far it moves each thing" style="left:${domeX(i) - 19}px;top:${DOMES - 19}px;--cap:${q.cap};--pt-at:${PT().ink('cl-dome', q.cap)}"></button>` : '')).join('')
    + Object.keys(BEADS).map(k => beadHtml(k, controls.find(c => c.k === k))).join('')
    + [1, 2, 3].map(i => `<label class="cl-leaf or-from" data-cl-leaf="track${i}" hidden style="left:34px;top:${LEAF - 12}px;width:100px"><select data-or-set="track${i}_from" aria-label="Track ${i} bends">${option(FROM)}</select></label>`).join('') + `<label class="cl-leaf or-from" data-cl-leaf="lag" hidden style="left:34px;top:${LEAF - 12}px;width:100px"><select data-or-set="lag_from" aria-label="Lag slows">${option(FROM)}</select></label>`
    + `<svg class="pt-ink" aria-hidden="true" data-or="hand"></svg>`
    + `<div class="or-routes" style="left:524px;top:575px;width:742px" role="group" aria-label="The twenty routes">${Array.from({ length: ROUTES }, (_, i) => `<div class="or-route is-free" data-or-route="${i + 1}"><select data-or-set="m${i + 1}_from" aria-label="Route ${i + 1}: what moves">${option(FROM, '-')}</select><select data-or-set="m${i + 1}_to" aria-label="Route ${i + 1}: what it moves">${option(TO, '-')}</select><div class="or-amount" role="slider" tabindex="0" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0" aria-label="Route ${i + 1}: how far"><i></i></div><button type="button" class="or-off" aria-label="Route ${i + 1} off" title="Off">×</button></div>`).join('')}</div>`,
  tick: (box, track) => alive(box, track),
  programs: { x: 900, first: 1000, by: 32, y: 50, cap: IVORY, list: PROGRAMS },
  wheels: [{ k: 'bend', x: 58, y: 811, back: true, name: 'pitch wheel', cap: IVORY }, { k: 'wheel', x: 118, y: 811, name: 'modulation wheel', cap: BLUE }],
  keys: { x: 164, y: 758, low: 24, high: 108, white: '#f0e8d2', black: '#151b30' },
});


// ======================================================================= what is set, and its hands
let hand = 6; // (the mover in the hand stays there from patch to patch)
function alive(box, track) {
  const HS = root.S88Hosts, put = (set, label, merge) => { // (several at once are one step back)
    const was = root.S88.song; root.S88C.exec('track.knobs', { t: track, set: Object.fromEntries(Object.keys(set).map(k => [keys[k], set[k] * scale[k]])) }, { label, ...(merge ? { merge } : {}) });
    if (root.S88.song !== was) { const RS = root.S88RackStudio, at = HS.at(root.S88.song, track); if (RS && at) RS.state.seen = root.S88.song.micro[at.design]; look(); } }; // (this panel shows it already: the page is not drawn again under the hand)
  const keys = {}, val = {}, scale = {}; // (a panel's numbers are what is read on it; these are the engine's)
  let seen = null, routes = [];
  /** the numbers as the song has them, and everything that shows one */
  function look() {
    const tr = root.S88.song.tracks[track], a = tr && HS.at ? HS.at(root.S88.song, track) : null, g = a && root.S88.song.micro[a.design]; if (g === seen && tr.patch.rack === look.rack) return; seen = g; look.rack = tr.patch.rack;
    for (const p of HS.params(root.S88.song, track)) { const m = /\.i_(\w+)$/.exec(p.node); if (m || /i_/.test(p.node)) { const k = m ? m[1] : p.node.slice(p.node.indexOf('i_') + 2); keys[k] = p.key; scale[k] = p.scale || 1; val[k] = p.value / scale[k]; } }
    routes = Array.from({ length: ROUTES }, (_, i) => ({ i: i + 1, from: Math.round(val[`m${i + 1}_from`]), to: Math.round(val[`m${i + 1}_to`]), amount: val[`m${i + 1}_amount`] })); shown();
  }
  const used = q => q.from > 0 && q.to > 0, of = to => routes.find(q => q.from === hand && q.to === to);
  function shown() {
    const colour = FROM[hand].cap; box.style.setProperty('--hand', colour);
    box.querySelectorAll('[data-or-shape]').forEach(b => { const on = +b.dataset.to === Math.round(val.shape); b.classList.toggle('is-in', on); b.setAttribute('aria-pressed', String(on)); });
    box.querySelectorAll('[data-or-mover]').forEach(b => { const i = +b.dataset.orMover, on = i === hand; b.classList.toggle('is-in', on); b.classList.toggle('is-used', routes.some(q => used(q) && q.from === i) || i === 2 || i === 1 && val.env_cut !== 0); b.setAttribute('aria-pressed', String(on)); });
    box.querySelectorAll('[data-cl-leaf]').forEach(e => { e.hidden = e.dataset.clLeaf !== FROM[hand].k; });
    box.querySelectorAll('[data-or-bead]').forEach(b => { const to = +b.dataset.orBead, q = of(to), v = q ? q.amount : 0, a = v * 2.6, x = 8.4 * Math.sin(a), y = -8.4 * Math.cos(a); b.classList.toggle('is-on', !!q && v !== 0); b.classList.toggle('is-moved', routes.some(r => used(r) && r.to === to)); b.setAttribute('aria-valuenow', Math.round(v * 100)); b.setAttribute('aria-valuetext', `${FROM[hand].name} moves ${TO[to].toLowerCase()} by ${Math.round(v * 100)}`); b.title = `${FROM[hand].name} to ${TO[to]}: ${Math.round(v * 100)}`; b.querySelector('.bd-arc').setAttribute('d', v ? `M0,-8.4A8.4,8.4 0 ${Math.abs(a) > Math.PI ? 1 : 0} ${a > 0 ? 1 : 0} ${x.toFixed(2)},${y.toFixed(2)}` : ''); });
    box.querySelectorAll('[data-or-set]').forEach(s => { const v = String(Math.round(val[s.dataset.orSet])); if (s.value !== v) s.value = v; });
    box.querySelectorAll('[data-or-route]').forEach(e => { const q = routes[+e.dataset.orRoute - 1], a = e.querySelector('.or-amount'); e.classList.toggle('is-free', !used(q)); e.style.setProperty('--hand', used(q) ? FROM[q.from].cap : '#51607f'); a.setAttribute('aria-valuenow', Math.round(q.amount * 100)); a.style.setProperty('--l', (q.amount < 0 ? 50 + 50 * q.amount : 50) + '%'); a.style.setProperty('--n', 50 * Math.abs(q.amount) + '%'); a.title = Math.round(q.amount * 100); });
    const h = box.querySelector('[data-or="hand"]'), q = FROM[hand], drives = hand === 1 ? 'IT OPENS THE FILTER' : hand === 2 ? 'IT IS THE LOUDNESS' : q.says ? q.says.toUpperCase() : /^track/.test(q.k) ? 'BENDS' : q.k === 'lag' ? 'SLOWS' : '';
    root.S88Type.at(box, () => { const P = root.S88Classics.kit; h.innerHTML = `<g style="--pt-ink:${q.cap}">${P.word(q.name, 34, 588, { size: 9, track: 0.34, pen: 1.4, anchor: 'start' })}</g>` + (drives ? P.word(drives, q.says ? 34 : /^BENDS|^SLOWS/.test(drives) ? 34 : 488, q.says ? LEAF : /^BENDS|^SLOWS/.test(drives) ? LEAF - 20 : 588, { size: 5.2, anchor: q.says || /^BENDS|^SLOWS/.test(drives) ? 'start' : 'end' }) : ''); });
    layout();
  }
  /** the mover in the hand moves TO by V: its route, or the first free one */
  function route(to, v, merge) {
    const q = of(to) || routes.find(r => !used(r)); if (!q) { box.querySelector('.or-routes').animate([{ opacity: 0.3 }, { opacity: 1 }], 350); return; }
    put(v === 0 && !merge ? { [`m${q.i}_from`]: 0, [`m${q.i}_to`]: 0, [`m${q.i}_amount`]: 0 } : { [`m${q.i}_from`]: hand, [`m${q.i}_to`]: to, [`m${q.i}_amount`]: v }, `${FROM[hand].name} TO ${TO[to]}`, merge);
  }
  const round = v => Math.round(Math.max(-1, Math.min(1, v)) * 100) / 100; let grips = 0;
  function pulled(el, get, set, across) {
    el.addEventListener('pointerdown', ev => { if (ev.button) return; ev.preventDefault(); ev.stopPropagation(); el.focus({ preventScroll: true }); el.setPointerCapture(ev.pointerId); const was = get(), at = across ? ev.clientX : ev.clientY, k = box.getBoundingClientRect().width / W, merge = 'orrery ' + track + ' ' + ++grips; el.classList.add('is-dragging');
      const move = e => { let v = was + (across ? e.clientX - at : at - e.clientY) / k / 70; if (Math.abs(v) < 0.025) v = 0; if (round(v) !== get()) set(round(v), merge); }, up = () => { el.classList.remove('is-dragging'); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); if (get() === 0) set(0); };
      el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); });
    el.addEventListener('dblclick', () => set(0));
    el.addEventListener('keydown', ev => { const by = { ArrowUp: 0.01, ArrowRight: 0.01, ArrowDown: -0.01, ArrowLeft: -0.01, PageUp: 0.1, PageDown: -0.1 }[ev.key]; if (by) set(round(get() + by), 'orrery key ' + track); else if (ev.key === 'Delete' || ev.key === 'Backspace' || ev.key === 'Home') set(0); else return; ev.preventDefault(); ev.stopPropagation(); });
  }
  box.querySelectorAll('[data-or-bead]').forEach(b => { const to = +b.dataset.orBead; pulled(b, () => { const q = of(to); return q ? q.amount : 0; }, (v, merge) => { if (v || of(to)) route(to, v, merge); }); });
  box.querySelectorAll('[data-or-route]').forEach(e => { const i = +e.dataset.orRoute; pulled(e.querySelector('.or-amount'), () => routes[i - 1].amount, (v, merge) => put({ [`m${i}_amount`]: v }, 'ROUTE ' + i, merge), true); e.querySelector('.or-off').addEventListener('click', () => put({ [`m${i}_from`]: 0, [`m${i}_to`]: 0, [`m${i}_amount`]: 0 }, 'ROUTE ' + i + ' OFF')); });
  box.addEventListener('change', ev => { const s = ev.target.closest('[data-or-set]'); if (!s) return; ev.stopPropagation(); const k = s.dataset.orSet, m = /^m(\d+)_/.exec(k), more = m && routes[+m[1] - 1].amount === 0 ? { [`m${m[1]}_amount`]: 0.3 } : {}; put({ [k]: +s.value, ...more }, 'ROUTE'); });
  box.addEventListener('click', ev => {
    const s = ev.target.closest('[data-or-shape]'); if (s) { ev.stopImmediatePropagation(); put({ shape: +s.dataset.to }, 'FILTER SHAPE'); return; }
    const b = ev.target.closest('[data-or-mover]'); if (b) { hand = +b.dataset.orMover; shown(); }
  }, true);
  box.addEventListener('keydown', ev => { const b = ev.target.closest('[data-or-mover]'), by = b && { ArrowRight: 1, ArrowLeft: -1 }[ev.key]; if (!by) return; const q = box.querySelector(`[data-or-mover="${+b.dataset.orMover + by}"]`); if (q) q.focus({ preventScroll: true }); ev.preventDefault(); ev.stopPropagation(); });

  // ===================================================================== the glass
  // Deterministic movers follow the settings; hits come from a real engine tap (M.watch). No chance or guessed velocity.
  const part = k => box.querySelector(`[data-or="${k}"]`), from = Array(FROM.length).fill(0), to = Array(TO.length).fill(0), env = Array.from({ length: 5 }, () => ({ at: 0, v: 0, t: 0, a: 0 })), lfo = Array.from({ length: 6 }, () => ({ ph: 0, over: false }));
  let threads = [], bodies = [], ends = [], age = 9, down = '', voice = 0, glow = 0, last = 0, hitLevel = 0;
  let stopHits = null;
  if (root.S88 && typeof root.S88.watch === 'function') {
    try {
      stopHits = root.S88.watch({ t: track }, 'hits', d => {
        if (d.live && d.hits.length) hitLevel = d.hits[d.hits.length - 1].level;
      }, { hz: 30 });
    } catch (e) { stopHits = null; }
  }
  function layout() {
    const live = routes.filter(q => used(q) && q.amount), goals = [...new Set(live.map(q => q.to))].sort((a, b) => a - b), shownBy = new Set([...live.map(q => q.from), hand]), fixed = [...shownBy].filter(i => i >= KEY);
    ends = goals.map((d, i) => { const a = (i + 0.5) / goals.length * 6.2832 - 1.5708; return { d, x: 163 * Math.cos(a), y: 163 * Math.sin(a), a }; });
    part('orbits').querySelectorAll('circle').forEach((c, i) => c.classList.toggle('is-used', shownBy.has(i + 1)));
    part('planets').innerHTML = [...shownBy].map(i => `<g data-i="${i}"><circle r="8.5" fill="${FROM[i].cap}" opacity=".2"/>${i === hand ? '<circle r="7.4" fill="none" stroke="#fff" stroke-width=".9"/>' : ''}<circle r="${i >= KEY ? 3 : 4.4}" fill="${FROM[i].cap}"/><circle cx="-1.2" cy="-1.4" r="1.1" fill="#fff" opacity=".75"/></g>`).join('');
    bodies = [...part('planets').children].map(g => { const i = +g.dataset.i, n = fixed.indexOf(i), a = n < 0 ? 0 : (n + 0.5) / fixed.length * 6.2832 + 0.4; return { i, g, halo: g.firstChild, x: 0, y: 0, fix: n < 0 ? null : [132 * Math.cos(a), 132 * Math.sin(a)] }; });
    part('rays').innerHTML = live.map(q => `<path class="or-ray" stroke="${FROM[q.from].cap}"/>`).join('') + ends.map(e => `<circle cx="${e.x.toFixed(1)}" cy="${e.y.toFixed(1)}" r="2.6" fill="#f3dca4"/>`).join('');
    const rays = part('rays').children; threads = live.map((q, k) => ({ q, el: rays[k], b: bodies.find(b => b.i === q.from), e: ends.find(e => e.d === q.to) })); ends.forEach((e, k) => { e.el = rays[live.length + k]; });
    root.S88Type.at(box, () => { part('words').innerHTML = ends.map(e => { const c = Math.cos(e.a), s = Math.sin(e.a), side = Math.abs(c) > 0.35, x = side ? e.x - 7 * Math.sign(c) : e.x, y = e.y + (side ? 1.8 : s > 0 ? -7 : 11); return root.S88Classics.kit.word(TO[e.d], x, y, { size: 4.6, track: 0.12, anchor: side ? (c > 0 ? 'end' : 'start') : 'middle' }); }).join(''); });
  }
  const at = (p, x) => { const i = Math.min(3, Math.max(0, Math.floor((x + 1) * 2))), f = (x + 1) * 2 - i; return p[i] + (p[i + 1] - p[i]) * f; };
  function runEnv(e, dt, k, times) {
    const g = s => val[`env${k}_${s}`], A = g('attack') * times, D = g('decay') * times, S = g('sustain'), R = g('release') * times;
    if (e.at === 1) { e.t += dt; e.a = 0.02; if (e.t >= g('delay') * times) e.at = 2; } if (e.at === 2) { e.v = 1.3 - (1.3 - e.v) * Math.exp(-dt * 1.466 / Math.max(3e-4, A)); e.a = 0.05 + 0.3 * e.v; if (e.v >= 1) { e.v = 1; e.at = 3; } }
    else if (e.at === 3) { e.v = S + (e.v - S) * Math.exp(-4 * dt / Math.max(1e-3, D)); e.a = 0.35 + 0.3 * (1 - (e.v - S) / Math.max(0.02, 1 - S)); if (val[`env${k}_loop`] >= 0.5 && Math.abs(e.v - S) < 0.02) { e.at = 1; e.t = 0; } } else if (e.at === 4) { e.v *= Math.exp(-4 * dt / Math.max(1e-3, R)); e.a = Math.min(1, 0.65 + 0.35 * (1 - e.v)); if (e.v < 1e-3) { e.at = 0; e.v = 0; e.a = 0; } }
  }
  // Waves 0..3 (triangle, ramp up/down, square) follow the settings; random waves (4..5) stay at 0 without inventing steps.
  const wave = (l, w) => { const p = l.over ? 0 : l.ph; return w === 0 ? (p < 0.25 ? 4 * p : p < 0.75 ? 2 - 4 * p : 4 * p - 4) : w === 1 ? 2 * p - 1 : w === 2 ? 1 - 2 * p : w === 3 ? (p < 0.5 ? 1 : -1) : 0; };
  function step(dt, held) {
    const now = held.join(), fresh = held.filter(n => !down.split(',').includes(String(n)));
    if (now !== down) {
      down = now;
      if (fresh.length) {
        for (const e of env) { e.at = 1; e.t = 0; }
        for (let i = 0; i < 5; ++i) if (Math.round(val[`lfo${i + 1}_start`])) Object.assign(lfo[i], { ph: 0, over: false });
        age = 0; from[KEY] = Math.max(-1, Math.min(1, (fresh[0] - 60) / 60)); from[KEY + 1] = hitLevel; from[KEY + 5] = 0; voice = (voice + 1) % 12; from[KEY + 6] = voice / 5.5 - 1;
      } else if (!held.length) for (const e of env) if (e.at) e.at = 4;
    }
    age += dt; const times = d => 2 ** (-4 * Math.max(-2, Math.min(2, to[d])));
    for (let i = 0; i < 5; ++i) { runEnv(env[i], dt, i + 1, times(TIME + i)); from[ENVF + i] = env[i].v * Math.max(0, val[`env${i + 1}_depth`] + to[EDEPTH + i]); }
    for (let i = 0; i < 6; ++i) { const l = lfo[i], hz = i < 5 ? Math.min(200, val[`lfo${i + 1}_rate`] * 2 ** (5 * to[SPEED + i])) : val.vib_rate; l.ph += Math.min(0.5, hz * dt); if (l.ph >= 1) { l.ph -= Math.floor(l.ph); if (i < 5 && Math.round(val[`lfo${i + 1}_start`]) === 2) l.over = true; } from[i < 5 ? LFOF + i : VIB] = wave(l, i < 5 ? Math.round(val[`lfo${i + 1}_wave`]) : 0) * (i < 5 ? Math.max(0, val[`lfo${i + 1}_depth`] + to[DEPTH + i]) : 1); }
    for (let i = 0; i < 4; ++i) from[RAMP + i] = Math.min(1, age / Math.max(1e-3, val['ramp' + (i + 1)])); from[KEY + 3] = val.wheel; from[KEY + 4] = val.bend / 7;
    for (let i = 1; i <= 3; ++i) from[TRACK + i - 1] = at([1, 2, 3, 4, 5].map(j => val[`track${i}_${j}`]), Math.max(-1, Math.min(1, from[Math.round(val[`track${i}_from`])] || 0))); from[LAG] += ((from[Math.round(val.lag_from)] || 0) - from[LAG]) * Math.min(1, 3 * dt / Math.max(1e-3, val.lag_time));
    to.fill(0); for (const q of routes) if (used(q)) to[q.to] += q.amount * from[q.from];
  }
  const still = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  look(); shown();
  return () => {
    if (!box.isConnected) { if (stopHits) { stopHits(); stopHits = null; } return; }
    look(); if (val.shape == null) return; const t = root.performance.now(), dt = Math.min(0.1, (t - last) / 1000); if (still && t - last < 500) return; last = t;
    const held = (root.S88.status && root.S88.status.heldNotes && root.S88.status.heldNotes[track]) || []; step(dt, held); glow += ((held.length ? 1 : 0) - glow) * Math.min(1, dt * 6); part('sun').setAttribute('r', (17 + 8 * glow + 5 * glow * from[2]).toFixed(1));
    for (const b of bodies) {
      const i = b.i, v = from[i]; if (b.fix) [b.x, b.y] = b.fix; else { const a = (i < LFOF ? env[i - 1].a : i <= VIB ? (i < VIB ? lfo[i - LFOF].ph : lfo[5].ph) : i < TRACK ? 0.98 * from[i] : 0.5 + 0.45 * v) * 6.2832 - 1.5708, r = orbit(i); b.x = r * Math.cos(a); b.y = r * Math.sin(a); }
      b.g.setAttribute('transform', `translate(${b.x.toFixed(2)},${b.y.toFixed(2)})`); b.halo.setAttribute('r', (5 + 7 * Math.min(1.2, Math.abs(v))).toFixed(1));
    }
    const sum = {}; for (const { q, el, b, e } of threads) { const v = Math.min(1.2, Math.abs(from[q.from])), k = Math.sqrt(Math.abs(q.amount)) * v; sum[q.to] = (sum[q.to] || 0) + q.amount * from[q.from]; el.setAttribute('d', `M${b.x.toFixed(1)},${b.y.toFixed(1)}Q${(0.62 * (b.x + e.x) - 0.16 * (b.y - e.y)).toFixed(1)},${(0.62 * (b.y + e.y) + 0.16 * (b.x - e.x)).toFixed(1)} ${e.x.toFixed(1)},${e.y.toFixed(1)}`); el.setAttribute('stroke-opacity', (0.12 + 0.75 * Math.min(1, k * 1.6)).toFixed(2)); el.setAttribute('stroke-width', (0.6 + 2.6 * k).toFixed(2)); }
    for (const e of ends) e.el.setAttribute('r', (2 + 4.5 * Math.min(1, Math.sqrt(Math.abs(sum[e.d] || 0)))).toFixed(1));
  };
}
})(typeof window !== 'undefined' ? window : globalThis);
