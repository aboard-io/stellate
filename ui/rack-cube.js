// STELLATE 88: a rack as a cube, and the other layers of its sound (docs/RACK-CUBE.md), two drawers of the rack page
// (ui/rack-studio.js). Cube: eight patches of the rack, one a corner; a corner picked is the patch the panels show and change,
// and the point between them is dragged, or carried by a path. Slots: the track heard by TRACK IN, what the other three slots
// are, how much of each comes in at SLOTS, and what the rack does to them. The corners are os/core/rack-cube.js.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const C8 = () => root.S88RackCube, M = () => root.S88, O = () => root.S88Ops;
/** @param {unknown} s */
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** @param {number} v @param {number} lo @param {number} hi */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** @template T @param {T} x @returns {T} */
const clone = x => JSON.parse(JSON.stringify(x));
const S = { corner: 0, raf: 0 }; let P = null;
const AX = ['pos', 'posY', 'posZ'], W = 280, H = 226, KEEP = 6; // (KEEP: the phase a slot sends in at 100, which SLOTS takes back out)
/** @type {[string, number[]][]} */
const PATHS = [['Round', [0, 1, 3, 2]], ['Every corner', [0, 1, 3, 2, 6, 7, 5, 4]], ['Across', [0, 7]], ['Up and over', [0, 4, 7, 3]]];
/** @type {[number, string][]} */
const STEPS = [[3, '4 beats'], [4, '2 beats'], [5, '1 beat'], [6, '1/2 beat'], [7, '1/4 beat']];
const MODES = ['Off', 'Phase', 'Ring', 'Subtract', 'Excite', 'Fold', 'Follow'], WAVES = [[0, 'Sine'], [1, 'Triangle'], [2, 'Saw'], [3, 'Pulse'], [6, 'Noise']], LETTER = 'ABCD';
/** where (x, y, z), 0 to 1, is drawn @param {number} x @param {number} y @param {number} z @returns {[number, number]} */
const spot = (x, y, z) => [26 + x * 160 + z * 68, 200 - y * 126 - z * 48];
/** @param {number[]} p */
const spotOf = p => spot(p[0] ?? 0, p[1] ?? 0, p[2] ?? 0);
const patchNow = () => { const now = P.rackNow(); return { now, t: P.state.track, k: now.at.op, patch: P.song().tracks[P.state.track].patch }; };
/** @param {string} id @param {Record<string, string | number | boolean | number[] | (string | number)[][] | object | undefined>} args @param {string} label @param {string} [merge] */
const run = (id, args, label, merge) => root.S88C.exec(id, args, { at: { track: P.state.track }, label, merge });
/** places of the sound the rack is in, each [path, value] @param {string} label @param {...[string | string[], unknown]} fields */
const write = (label, ...fields) => run('patch.set', { fields }, label);
/** @param {string | number} v @param {string} name @param {boolean} [on] */
const option = (v, name, on) => `<option value="${esc(v)}"${on ? ' selected' : ''}>${esc(name)}</option>`;
/** a setting, 0 to 100: data-cu-KEY="I" says which, to HANDS below */
const slide = (label, key, i, v, more) => root.S88HwControls.settingHtml({ label, value: v, unit: '%', attrs: { ['data-cu-' + key]: i }, ...more });
/** @param {string} label @param {string} key @param {string} options */
const choose = (label, key, options) => `<label><b>${esc(label)}</b><select class="pl-pick" data-cu-${key}>${options}</select></label>`;
/** settings and choices, as lines of the grid (docs/GRID.md, "In a room") @param {...string} rows */
const lines = (...rows) => `<div class="pl"><div class="rg-lines fill">${rows.join('')}</div></div>`;

const pathOf = (patch, op) => (op.drive > 0 && (patch.paths || [])[op.drive - 1]) || null;
const pathName = path => { if (!path) return ''; const key = q => q.map(p => [p.x, p.y, p.z].join()).join(), i = PATHS.findIndex(([, l]) => key(l.map(k => { const a = C8().at(k); return { x: a[0], y: a[1], z: a[2] }; })) === key(path.places)); return i < 0 ? 'own' : String(i); };
function cubeHtml(now) {
  const g = now.whole; if (!g.cube) return '<div class="cu-none"><button type="button" data-cu-act="make">Make a cube</button><p>Eight patches of this rack, one on each corner. Knobs and cords are mixed by where the point stands between them.</p></div>';
  const { patch, k } = patchNow(), op = patch.ops[k], at = AX.map(a => (op[a] || 0) / 127), path = pathOf(patch, op), name = pathName(path), d = C8().differs(g), line = (/** @type {number} */ a, /** @type {number} */ b) => { const p = spotOf(C8().at(a).map(q => q / 127)), q = spotOf(C8().at(b).map(x => x / 127)); return `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}"/>`; };
  const edges = [[0, 1], [0, 2], [1, 3], [2, 3], [4, 5], [4, 6], [5, 7], [6, 7], [0, 4], [1, 5], [2, 6], [3, 7]].map(([a, b]) => line(a ?? 0, b ?? 0)).join(''), foot = spot(at[0] ?? 0, 0, at[2] ?? 0), dot = spotOf(at);
  return `<div class="cu-pad" style="width:${W}px;height:${H}px"><svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${edges}<line class="cu-drop" x1="${foot[0]}" y1="${foot[1]}" x2="${dot[0]}" y2="${dot[1]}"/><circle class="cu-live" r="7" cx="-20" cy="-20"/></svg>
    ${Array.from({ length: 8 }, (_, i) => { const p = spotOf(C8().at(i).map(q => q / 127)); return `<button type="button" class="cu-corner" data-cu-corner="${i}" aria-pressed="${S.corner === i}" aria-label="Corner ${i + 1}" style="left:${p[0]}px;top:${p[1]}px">${i + 1}</button>`; }).join('')}
    <span class="cu-dot" data-cu-dot style="left:${dot[0]}px;top:${dot[1]}px"></span></div>
    ${lines(...(path ? [] : ['X', 'Y', 'Z'].map((a, i) => slide(a, 'axis', i, Math.round((at[i] ?? 0) * 100)))),
    choose('Path', 'path', option('', 'None', !path) + PATHS.map(([n], i) => option(i, n, name === String(i))).join('') + (name === 'own' ? option('own', 'Its own', true) : '')),
    path ? choose('Each corner', 'step', STEPS.map(([v, n]) => option(v, n, (path.places[1] || {}).sync === v)).join('')) : '')}
    <h3>Corner ${S.corner + 1}</h3><p>The panels show this corner. A knob or a cord changed there is changed at this corner only. ${d.knobs} knob${d.knobs === 1 ? '' : 's'} and ${d.cords} cord${d.cords === 1 ? '' : 's'} differ now.</p>
    <div class="cu-acts"><button type="button" data-cu-act="vary">Vary the knobs</button><label>Copy to <select data-cu-copy>${option('', '', true)}${Array.from({ length: 8 }, (_, i) => (i === S.corner ? '' : option(i, 'Corner ' + (i + 1)))).join('')}</select></label><button type="button" data-cu-act="flat">Keep only this corner</button></div>`;
}
/** the route from slot A to slot B in the matrix: [from, to, mode, amount] */
const link = (patch, a, b) => (patch.opLinks || []).find(r => r[0] === a && r[1] === b) || null;
const designs = () => { const s = P.song(), mine = patchNow().now.at.design; return (s.tables || []).filter(t => t.design >= 0 && t.design !== mine && s.micro[t.design] && s.micro[t.design].graph && s.micro[t.design].tool === 'VOICE' && s.micro[t.design].graph.nodes.some(n => n.mod)); };
const kindOf = op => (op.type === 'OFF' ? '' : op.type === 'OSC' && WAVES.some(w => w[0] === op.wave) ? 'w' + op.wave : op.type === 'TABLE' && op.live && designs().some(t => t.name === op.table) ? 'r' + op.table : 'own');
const hung = now => P.song().tracks.flatMap((tr, i) => ((tr.inserts || []).some(x => x && x.type === 'USER' && x.prog === now.at.design) ? [i] : []));
function hang(i) {
  const { now } = patchNow(); if (run('rack.effect', { t: i }, 'RACK AS EFFECT') === false) { P.say(msg('rack-cube-that-track-has-three-effects-already'), true); return; }
  const tr = P.song().tracks[i]; P.say(msg('rack-cube-on-track',{name:tr.name,index:tr.inserts.findLastIndex(x => x && x.type === 'USER' && x.prog === now.at.design) + 1}));
}
function slotsHtml(now) {
  const { t, k, patch } = patchNow(), s = P.song(), row = (patch.trackIn || []).find(r => r[1] === k), has = n => now.whole.nodes.some(q => q.type === n), slots = now.whole.nodes.some(n => /\.back$/.test(n.id) && n.type === 'EXPR');
  const add = (title, name) => `<button type="button" data-cu-add="${title}">Add ${name}</button>`;
  return `<h3>From another track</h3>${lines(choose('Track', 'track', option('', 'None', !row) + s.tracks.map((tr, i) => (i === t ? '' : option(i, (i + 1) + ' ' + tr.name, row && row[0] === i))).join('')))}${has('KEY') ? '' : `<p>The TRACK IN module hears it.</p>${add('EURO TRACK IN', 'TRACK IN')}`}
    <h3>The other slots</h3><p>This rack is slot ${LETTER[k]} of the track's sound.${slots ? '' : ' The SLOTS module is where the others come in.'}</p>${slots ? '' : add('EURO SLOTS', 'SLOTS')}
    ${[0, 1, 2, 3].filter(i => i !== k).map(i => { const op = patch.ops[i] || { type: 'OFF' }, kind = kindOf(op), into = link(patch, i, k), out = link(patch, k, i), a = into && into[2] === 1 ? Math.round(Math.abs(into[3]) / KEEP * 100) : 0;
      return `<fieldset class="cu-slot"><legend>Slot ${LETTER[i]}</legend>${lines(
        choose('Sound', `kind="${i}"`, option('', 'Off', !kind) + WAVES.map(w => option('w' + w[0], w[1], kind === 'w' + w[0])).join('') + designs().map(q => option('r' + q.name, 'Rack ' + q.name, kind === 'r' + q.name)).join('') + (kind === 'own' ? option('own', op.type, true) : '')),
        ...(kind ? [slide('Heard', 'level', i, Math.round(op.level), { k: 'level' }), slide('Into the rack', 'into', i, clamp(a, 0, 100), { k: 'send' }), choose('Rack does', `mode="${i}"`, MODES.map((m, q) => option(q, m, (out ? out[2] : 0) === q)).join(''))] : []),
        kind && out ? slide('How much', 'amt', i, Math.abs(out[3]), { min: 1, k: 'depth' }) : '')}</fieldset>`; }).join('')}
    <p><a href="#/?track=${t + 1}&view=sound">Open the track’s sound</a></p>
    <h3>As an effect</h3>${has('KEY') ? `<p>The rack can hang on a track, always playing. TRACK IN is then that track.${hung(now).map(i => ` It is on <a href="#/?track=${i + 1}">${esc(s.tracks[i].name)}</a>.`).join('')}</p>${lines(choose('Put it on', 'hang', option('', 'Choose a track', true) + s.tracks.map((tr, i) => (hung(now).includes(i) ? '' : option(i, (i + 1) + ' ' + tr.name, false))).join('')))}` : '<p>A rack with a TRACK IN module can hang on a track as an effect.</p>'}`;
}
const drawer = now => `<aside class="rc-drawer cu-drawer" aria-label="${P.state.side === 'cube' ? 'Cube' : 'Slots'}">${P.state.side === 'cube' ? cubeHtml(now) : slotsHtml(now)}</aside>`;
// (a drum machine has one patch, not eight; and while one has the keys, the track's voice and its slots do not play)
const buttons = () => [['cube', 'Cube'], ['slots', 'Slots']].filter(([k]) => { const now = P.rackNow(), T = root.S88RackTracks; return !now || !T.has(now.whole) || k === 'slots' && T.front(P.song(), P.state.track) === T.RACK; })
  .map(([k, n]) => `<button type="button" class="pl-b" data-cu-side="${k}" aria-pressed="${P.state.side === k}">${n}</button>`)
  .join('');

// ======================================================================= the hands
const point = at => run('op.point', { k: patchNow().k, free: true, ...Object.fromEntries(['x', 'y', 'z'].flatMap((a, i) => (at[i] != null ? [[a, clamp(at[i], 0, 1)]] : []))) }, 'POINT', 'rack point');
const corner = i => { S.corner = i; point(C8().at(i).map(q => q / 127)); P.state.seen = null; P.draw(); };
const ACTS = {
  make: () => { S.corner = 0; P.edit('CUBE', 'rack.cube', {}, 'Eight corners, all the same so far. Pick one and change it.'); },
  vary: () => { P.edit('VARY CORNER ' + (S.corner + 1), 'rack.vary', {}, 'Corner ' + (S.corner + 1) + ' varied'); },
  flat: () => { P.edit('ONE PATCH', 'rack.flat', {}, 'One patch again'); },
};
const slotOp = (p, i, v, own) => { while (p.ops.length < 4) p.ops.push(M().op({})); const was = p.ops[i], base = was.type === 'OFF' ? { ...M().op({}), env: clone(own.env), level: 0 } : was; p.ops[i] = v === '' ? { ...base, type: 'OFF' } : v[0] === 'w' ? { ...base, type: 'OSC', wave: Number(v.slice(1)), live: 0 } : { ...base, type: 'TABLE', table: v.slice(1), live: 1 }; };
/** a setting turned: one hand on it is one step of undo, whichever name it is given here */
const HANDS = {
  cuAxis(i, v) { const at = [null, null, null]; at[i] = v / 100; point(at); show(); },
  cuLevel(i, v) { root.S88App.editBy([O().set(['tracks', P.state.track, 'patch', 'ops', i, 'level'], v)], 'SLOT LEVEL', 'slot level' + i); },
  cuInto(i, v) { const { patch, k } = patchNow(), mat = (patch.opLinks || []).filter(r => !(r[0] === i && r[1] === k)); if (v > 0) mat.push([i, k, 1, v / 100 * KEEP]); write('INTO THE RACK', ['opLinks', mat], 'slot into' + i); },
  cuAmt(i, v) { const { patch, k } = patchNow(), r = link(patch, k, i); if (!r) return; const mat = (patch.opLinks || []).filter(q => !(q[0] === k && q[1] === i)); if (v > 0) mat.push([k, i, r[2], v]); write('RACK DOES', ['opLinks', mat], 'slot amt' + i); },
};
function bind(el, page) {
  P = page;
  root.S88HwControls.bindControls(el.querySelector('.cu-drawer'), (at, v) => { const k = Object.keys(HANDS).find(q => at.dataset[q] != null); HANDS[k](Number(at.dataset[k]), v); });
  if (el._cuBound) return; el._cuBound = true;
  el.addEventListener('pointerdown', ev => {
    const pad = ev.target.closest('.cu-pad'); if (!pad || ev.button > 0 || ev.target.closest('[data-cu-corner]') && !ev.target.closest('[data-cu-dot]')) return; ev.preventDefault();
    const { patch, k } = patchNow(), z = (patch.ops[k].posZ || 0) / 127, id = ev.pointerId, box = pad.getBoundingClientRect(), go = e => { if (e.pointerId !== id) return; const x = (e.clientX - box.left - 26 - z * 68) / 160, y = (200 - (e.clientY - box.top) - z * 48) / 126; point([x, y]); show(); };
    const end = e => { if (e.pointerId !== id) return; document.removeEventListener('pointermove', go); document.removeEventListener('pointerup', end); document.removeEventListener('pointercancel', end); P.draw(); };
    document.addEventListener('pointermove', go); document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end); if (!ev.target.closest('[data-cu-dot]')) go(ev);
  });
  el.addEventListener('click', ev => {
    const q = s => ev.target.closest(s), side = q('[data-cu-side]'), c = q('[data-cu-corner]'), a = q('[data-cu-act]'), add = q('[data-cu-add]');
    if (side) {
      const wasMore = P.state.more;
      P.state.more = false;
      P.state.side = P.state.side === side.dataset.cuSide ? '' : side.dataset.cuSide;
      P.draw();
      if (wasMore) P.backMore?.();
    }
    else if (c) corner(Number(c.dataset.cuCorner)); else if (a) ACTS[a.dataset.cuAct]();
    else if (add) { const d = P.state.data.modules.find(m => m.title === add.dataset.cuAdd); if (d) P.addModule(d); }
  });
  el.addEventListener('change', ev => {
    const e = ev.target, d = e.dataset, v = e.value, n = Number(v);
    if (d.cuPath != null) { const { patch: p, k } = patchNow(), op = p.ops[k], was = pathOf(p, op), list = (p.paths || []).slice(), drive = ['ops', k, 'drive'];
      if (v === '') write('PATH', [drive, 0]); else if (v !== 'own') { const path = C8().path(PATHS[n][1], was && was.places[1] ? was.places[1].sync || 5 : 5); if (was) list[op.drive - 1] = path; else { if (list.length > 3) list.pop(); list.push(path); } write('PATH', ['paths', list], [drive, was ? op.drive : list.length]); } }
    else if (d.cuStep != null) { const { patch: p, k } = patchNow(), list = clone(p.paths); list[p.ops[k].drive - 1].places.forEach(q => { q.sync = n; }); write('PATH TIME', ['paths', list]); }
    else if (d.cuHang != null) { if (v !== '') hang(n); }
    else if (d.cuCopy != null) { if (v !== '') P.edit('COPY CORNER', 'rack.copy', { from: S.corner, to: n }, 'Corner ' + (S.corner + 1) + ' copied to corner ' + (n + 1)); return; }
    else if (d.cuTrack != null) { const { patch: p, k } = patchNow(), l = p.trackIn || [], r = l.find(q => q[1] === k); write('TRACK IN', ['trackIn', l.filter(q => q !== r).concat(v === '' ? [] : [[n, k, r ? r[2] : 0, r ? r[3] : 0]])]); }
    else if (d.cuKind != null) { if (v !== 'own') { const { patch, k } = patchNow(), i = Number(d.cuKind), p = clone(patch), mat = p.opLinks || []; slotOp(p, i, v, p.ops[k]); // (a slot turned on comes into the rack)
      write('SLOT ' + LETTER[i], ['ops', p.ops], ['opLinks', v === '' ? mat.filter(r => r[0] !== i && r[1] !== i) : link(p, i, k) ? mat : mat.concat([[i, k, 1, KEEP]])]); } }
    else if (d.cuMode != null) { const { patch, k } = patchNow(), dst = Number(d.cuMode), r = link(patch, k, dst), mat = (patch.opLinks || []).filter(q => !(q[0] === k && q[1] === dst)); mat.push([k, dst, n, r ? r[3] : 50]); write('RACK DOES', ['opLinks', mat]); }
    else return;
    P.draw();
  });
}
/** the point where it is now, without drawing the page again */
function show() {
  const el = P.state.el, dot = el && el.querySelector('.cu-dot'); if (!dot) return; const { patch, k } = patchNow(), at = AX.map(a => (patch.ops[k][a] || 0) / 127), p = spotOf(at), f = spot(at[0] ?? 0, 0, at[2] ?? 0), l = el.querySelector('.cu-drop'); dot.style.left = p[0] + 'px'; dot.style.top = p[1] + 'px';
  for (const [a, v] of /** @type {const} */ ([['x1', f[0]], ['y1', f[1]], ['x2', p[0]], ['y2', p[1]]])) l.setAttribute(a, String(v)); el.querySelectorAll('[data-cu-axis]').forEach(i => i.sees(Math.round((at[Number(i.dataset.cuAxis)] ?? 0) * 100)));
}
/** the ring where the newest voice reads it: what a path, a lane or an LFO makes of the point */
function drawn() {
  cancelAnimationFrame(S.raf); const el = P.state.el, ring = el && el.querySelector('.cu-live'); if (!ring) return; const { t, k } = patchNow();
  const step = () => { if (!ring.isConnected) return; const at = (M().cubePos && M().cubePos[t] || [])[k], p = at ? spot(at[0] / 127, at[1] / 127, at[2] / 127) : [-20, -20]; ring.setAttribute('cx', p[0]); ring.setAttribute('cy', p[1]); S.raf = requestAnimationFrame(step); }; step();
}
/** the rack as the page shows it: the corner picked, when it is a cube */
const seen = g => { if (!g.cube) { S.corner = 0; return g; } return C8().view(g, S.corner); };
root.S88RackCubePage = { drawer, buttons, bind, drawn, seen, state: S };
})(typeof window !== 'undefined' ? window : globalThis);
