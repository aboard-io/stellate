// STELLATE 88: a rack as a cube, and the other slots of its Neural 9 (docs/RACK-CUBE.md), two drawers of the rack page
// (ui/rack-studio.js). Cube: eight patches of the rack, one a corner; a corner picked is the patch the panels show and change,
// and the point between them is dragged, or carried by a path. Slots: the track heard by TRACK IN, what the other three slots
// are, how much of each comes in at SLOTS, and what the rack does to them. The corners are os/core/rack-cube.js.
(function (root) {
'use strict';
const C8 = () => root.S88RackCube, R = () => root.S88Racks, M = () => root.S88, O = () => root.S88Ops, Doc = () => root.S88Doc;
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), clone = x => JSON.parse(JSON.stringify(x));
const S = { corner: 0, raf: 0 }; let P = null;
const AX = ['pos', 'posY', 'posZ'], W = 280, H = 226, KEEP = 6; // (KEEP: the phase a slot sends in at 100, which SLOTS takes back out)
const PATHS = [['Round', [0, 1, 3, 2]], ['Every corner', [0, 1, 3, 2, 6, 7, 5, 4]], ['Across', [0, 7]], ['Up and over', [0, 4, 7, 3]]], STEPS = [[3, '4 beats'], [4, '2 beats'], [5, '1 beat'], [6, '1/2 beat'], [7, '1/4 beat']];
const MODES = ['Off', 'Phase', 'Ring', 'Subtract', 'Excite', 'Fold', 'Follow'], WAVES = [[0, 'Sine'], [1, 'Triangle'], [2, 'Saw'], [3, 'Pulse'], [6, 'Noise']], LETTER = 'ABCD';
/** where (x, y, z), 0 to 1, is drawn */
const spot = (x, y, z) => [26 + x * 160 + z * 68, 200 - y * 126 - z * 48];
const patchNow = () => { const now = P.rackNow(); return { now, t: P.state.track, k: now.at.op, patch: P.song().tracks[P.state.track].patch }; };
const write = (label, change, merge) => { const { t, k, patch } = patchNow(), p = clone(patch); change(p, p.ops[k], k); Doc().dispatch([O().set(['tracks', t, 'patch'], p)], { label, merge }); };
const whole = (label, change, done) => P.edit(label, change, done, true);
const option = (v, name, on) => `<option value="${esc(v)}"${on ? ' selected' : ''}>${esc(name)}</option>`;
const slide = (label, key, v, max, show) => `<label class="cu-row"><span>${esc(label)}</span><input type="range" min="0" max="${max}" step="1" value="${v}" data-cu-${key} aria-label="${esc(label)}"><output>${show}</output></label>`;

const pathOf = (patch, op) => (op.drive > 0 && (patch.paths || [])[op.drive - 1]) || null;
const pathName = path => { if (!path) return ''; const key = q => q.map(p => [p.x, p.y, p.z].join()).join(), i = PATHS.findIndex(([, l]) => key(l.map(k => { const a = C8().at(k); return { x: a[0], y: a[1], z: a[2] }; })) === key(path.places)); return i < 0 ? 'own' : String(i); };
function cubeHtml(now) {
  const g = now.whole; if (!g.cube) return '<div class="cu-none"><button type="button" data-cu-act="make">Make a cube</button><p>Eight patches of this rack, one on each corner. Knobs and cords are mixed by where the point stands between them.</p></div>';
  const { patch, k } = patchNow(), op = patch.ops[k], at = AX.map(a => (op[a] || 0) / 127), path = pathOf(patch, op), name = pathName(path), d = C8().differs(g), line = (a, b) => { const p = spot(...C8().at(a).map(q => q / 127)), q = spot(...C8().at(b).map(x => x / 127)); return `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}"/>`; };
  const edges = [[0, 1], [0, 2], [1, 3], [2, 3], [4, 5], [4, 6], [5, 7], [6, 7], [0, 4], [1, 5], [2, 6], [3, 7]].map(([a, b]) => line(a, b)).join(''), foot = spot(at[0], 0, at[2]), dot = spot(...at);
  return `<div class="cu-pad" style="width:${W}px;height:${H}px"><svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${edges}<line class="cu-drop" x1="${foot[0]}" y1="${foot[1]}" x2="${dot[0]}" y2="${dot[1]}"/><circle class="cu-live" r="7" cx="-20" cy="-20"/></svg>
    ${Array.from({ length: 8 }, (_, i) => { const p = spot(...C8().at(i).map(q => q / 127)); return `<button type="button" class="cu-corner" data-cu-corner="${i}" aria-pressed="${S.corner === i}" aria-label="Corner ${i + 1}" style="left:${p[0]}px;top:${p[1]}px">${i + 1}</button>`; }).join('')}
    <span class="cu-dot" data-cu-dot style="left:${dot[0]}px;top:${dot[1]}px"></span></div>
    ${path ? '' : ['X', 'Y', 'Z'].map((a, i) => slide(a, 'axis="' + i + '"', Math.round(at[i] * 100), 100, Math.round(at[i] * 100) + '%')).join('')}
    <label class="cu-row"><span>Path</span><select data-cu-path>${option('', 'None', !path)}${PATHS.map(([n], i) => option(i, n, name === String(i))).join('')}${name === 'own' ? option('own', 'Its own', true) : ''}</select></label>${path ? `<label class="cu-row"><span>Each corner</span><select data-cu-step>${STEPS.map(([v, n]) => option(v, n, (path.places[1] || {}).sync === v)).join('')}</select></label>` : ''}
    <h3>Corner ${S.corner + 1}</h3><p>The panels show this corner. A knob or a cord changed there is changed at this corner only. ${d.knobs} knob${d.knobs === 1 ? '' : 's'} and ${d.cords} cord${d.cords === 1 ? '' : 's'} differ now.</p>
    <div class="cu-acts"><button type="button" data-cu-act="vary">Vary the knobs</button><label>Copy to <select data-cu-copy>${option('', '', true)}${Array.from({ length: 8 }, (_, i) => (i === S.corner ? '' : option(i, 'Corner ' + (i + 1)))).join('')}</select></label><button type="button" data-cu-act="flat">Keep only this corner</button></div>`;
}
/** the route from slot A to slot B in the matrix: [from, to, mode, amount] */
const link = (patch, a, b) => (patch.n9Mat || []).find(r => r[0] === a && r[1] === b) || null;
const relink = (p, a, b, mode, amt) => { p.n9Mat = (p.n9Mat || []).filter(r => !(r[0] === a && r[1] === b)).concat(mode > 0 && amt ? [[a, b, mode, amt]] : []); };
const designs = () => { const s = P.song(), mine = patchNow().now.at.design; return (s.tables || []).filter(t => t.design >= 0 && t.design !== mine && s.micro[t.design] && s.micro[t.design].graph && s.micro[t.design].tool === 'VOICE' && s.micro[t.design].graph.nodes.some(n => n.mod)); };
const kindOf = op => (op.type === 'OFF' ? '' : op.type === 'OSC' && WAVES.some(w => w[0] === op.wave) ? 'w' + op.wave : op.type === 'TABLE' && op.live && designs().some(t => t.name === op.table) ? 'r' + op.table : 'own');
const hung = now => P.song().tracks.flatMap((tr, i) => ((tr.inserts || []).some(x => x && x.type === 'USER' && x.prog === now.at.design) ? [i] : []));
function hang(i) {
  const s = P.song(), { now } = patchNow(), list = clone(s.tracks[i].inserts || []); let at = list.findIndex(x => !x || x.type === 'OFF'); if (at < 0) at = list.length;
  if (at >= (M().MAX_INSERTS || 3)) { P.say('That track has three effects already.', true); return; }
  list[at] = root.S88Hosts.effectOf(s, now.at.design); Doc().dispatch([O().set(['tracks', i, 'inserts'], list)], { label: 'RACK AS EFFECT' }); P.say('On ' + s.tracks[i].name + ' as effect ' + (at + 1));
}
function slotsHtml(now) {
  const { t, k, patch } = patchNow(), s = P.song(), row = (patch.n9Input || []).find(r => r[1] === k), has = n => now.whole.nodes.some(q => q.type === n), slots = now.whole.nodes.some(n => /\.back$/.test(n.id) && n.type === 'EXPR');
  const add = (title, name) => `<button type="button" data-cu-add="${title}">Add ${name}</button>`;
  return `<h3>From another track</h3><label class="cu-row"><span>Track</span><select data-cu-track>${option('', 'None', !row)}${s.tracks.map((tr, i) => (i === t ? '' : option(i, (i + 1) + ' ' + tr.name, row && row[0] === i))).join('')}</select></label>${has('KEY') ? '' : `<p>The TRACK IN module hears it.</p>${add('EURO TRACK IN', 'TRACK IN')}`}
    <h3>The other slots</h3><p>This rack is slot ${LETTER[k]} of the track's Neural 9.${slots ? '' : ' The SLOTS module is where the others come in.'}</p>${slots ? '' : add('EURO SLOTS', 'SLOTS')}
    ${[0, 1, 2, 3].filter(i => i !== k).map(i => { const op = patch.ops[i] || { type: 'OFF' }, kind = kindOf(op), into = link(patch, i, k), out = link(patch, k, i), a = into && into[2] === 1 ? Math.round(Math.abs(into[3]) / KEEP * 100) : 0;
      return `<fieldset class="cu-slot"><legend>Slot ${LETTER[i]}</legend><label class="cu-row"><span>Sound</span><select data-cu-kind="${i}">${option('', 'Off', !kind)}${WAVES.map(w => option('w' + w[0], w[1], kind === 'w' + w[0])).join('')}${designs().map(q => option('r' + q.name, 'Rack ' + q.name, kind === 'r' + q.name)).join('')}${kind === 'own' ? option('own', op.type, true) : ''}</select></label>${kind ? slide('Heard', 'level="' + i + '"', Math.round(op.level), 100, Math.round(op.level) + '%') + slide('Into the rack', 'into="' + i + '"', clamp(a, 0, 100), 100, a + '%')
        + `<label class="cu-row"><span>Rack does</span><select data-cu-mode="${i}">${MODES.map((m, q) => option(q, m, (out ? out[2] : 0) === q)).join('')}</select>${out ? `<input type="range" min="1" max="100" value="${Math.abs(out[3])}" data-cu-amt="${i}" aria-label="How much">` : ''}</label>` : ''}</fieldset>`; }).join('')}
    <p><a href="#/?track=${t + 1}&view=sound">Open Neural 9</a></p>
    <h3>As an effect</h3>${has('KEY') ? `<p>The rack can hang on a track, always playing. TRACK IN is then that track.${hung(now).map(i => ` It is on <a href="#/?track=${i + 1}">${esc(s.tracks[i].name)}</a>.`).join('')}</p><label class="cu-row"><span>Put it on</span><select data-cu-hang>${option('', 'Choose a track', true)}${s.tracks.map((tr, i) => (hung(now).includes(i) ? '' : option(i, (i + 1) + ' ' + tr.name, false))).join('')}</select></label>` : '<p>A rack with a TRACK IN module can hang on a track as an effect.</p>'}`;
}
const drawer = now => `<aside class="rc-drawer cu-drawer" aria-label="${P.state.side === 'cube' ? 'Cube' : 'Slots'}">${P.state.side === 'cube' ? cubeHtml(now) : slotsHtml(now)}</aside>`;
const buttons = () => [['cube', 'CUBE'], ['slots', 'SLOTS']].map(([k, n]) => `<button type="button" class="p-btn${P.state.side === k ? ' active' : ''}" data-cu-side="${k}" aria-pressed="${P.state.side === k}">${n}</button>`).join('');

// ======================================================================= the hands
const point = (at, label = 'POINT') => write(label, (p, op) => { AX.forEach((a, i) => { if (at[i] != null) op[a] = Math.round(clamp(at[i], 0, 1) * 1270) / 10; }); op.drive = 0; }, 'rack point');
const corner = i => { S.corner = i; point(C8().at(i).map(q => q / 127)); P.state.seen = null; P.draw(); };
/** how far a knob goes, in its node's own numbers: what VARY may do with it (nothing, to a level, a pitch or a count of beats) */
const reach = (g, n, p) => { const label = n.knobs[p]; if (/^(LEVEL|MASTER|VOLUME|SMOOTH|TUNE|TRANSPOSE|PITCH|FINE|OCTAVE|BEATS|STEPS|CV|STEP|ROOT)/.test(label)) return null; const T = root.S88Micro.NODES[n.type].params.find(q => q[0] === p), d = R().dial({ name: label, node: n.id, param: p, value: n.p[p] ?? T[1], min: T[2], max: T[3], ...(n.dial && n.dial[p] ? { dial: n.dial[p] } : {}) }, n.type, n.mod);
  return d.kind === 'switch' || d.kind === 'choice' || d.names || d.step >= 1 && d.max - d.min < 17 ? null : { lo: Math.max(T[2], d.min / d.scale), hi: Math.min(T[3], d.max / d.scale), log: d.curve !== 'lin' }; };
const ACTS = {
  make: () => { S.corner = 0; whole('CUBE', g => { C8().start(g); return true; }, 'Eight corners, all the same so far. Pick one and change it.'); },
  // as many of its knobs as the voice has room to mix: all, then fewer
  vary: () => { const now = P.rackNow(), g = now.whole, all = new Map(); let out = null;
    for (const part of [1, 0.6, 0.35, 0.2, 0.1, 0.05]) { const some = new Map(); out = C8().vary(g, S.corner, 0.35, (n, p) => { const key = n.id + '.' + p; if (!all.has(key)) all.set(key, reach(g, n, p)); if (!some.has(key)) some.set(key, Math.random() < part); return some.get(key) ? all.get(key) : null; }); if (!R().editOps(P.song(), now.at, out).error) break; out = null; }
    if (!out) { P.say('This voice has no room for more knobs that differ.', true); return; }
    whole('VARY CORNER ' + (S.corner + 1), q => { for (const k of Object.keys(q)) delete q[k]; Object.assign(q, out); return true; }, 'Corner ' + (S.corner + 1) + ' varied'); },
  flat: () => { const k = S.corner; S.corner = 0; whole('ONE PATCH', g => { const out = C8().flat(g, k); delete g.cube; Object.assign(g, out); return true; }, 'One patch again'); },
};
const slotOp = (p, i, v, own) => { while (p.ops.length < 4) p.ops.push(M().op({})); const was = p.ops[i], base = was.type === 'OFF' ? { ...M().op({}), env: clone(own.env), level: 0 } : was; p.ops[i] = v === '' ? { ...base, type: 'OFF' } : v[0] === 'w' ? { ...base, type: 'OSC', wave: Number(v.slice(1)), live: 0 } : { ...base, type: 'TABLE', table: v.slice(1), live: 1 }; };
function bind(el, page) {
  P = page; if (el._cuBound) return; el._cuBound = true;
  el.addEventListener('pointerdown', ev => {
    const pad = ev.target.closest('.cu-pad'); if (!pad || ev.button > 0 || ev.target.closest('[data-cu-corner]') && !ev.target.closest('[data-cu-dot]')) return; ev.preventDefault();
    const { patch, k } = patchNow(), z = (patch.ops[k].posZ || 0) / 127, id = ev.pointerId, box = pad.getBoundingClientRect(), go = e => { if (e.pointerId !== id) return; const x = (e.clientX - box.left - 26 - z * 68) / 160, y = (200 - (e.clientY - box.top) - z * 48) / 126; point([x, y]); show(); };
    const end = e => { if (e.pointerId !== id) return; document.removeEventListener('pointermove', go); document.removeEventListener('pointerup', end); document.removeEventListener('pointercancel', end); P.draw(); };
    document.addEventListener('pointermove', go); document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end); if (!ev.target.closest('[data-cu-dot]')) go(ev);
  });
  el.addEventListener('click', ev => {
    const q = s => ev.target.closest(s), side = q('[data-cu-side]'), c = q('[data-cu-corner]'), a = q('[data-cu-act]'), add = q('[data-cu-add]');
    if (side) { P.state.side = P.state.side === side.dataset.cuSide ? '' : side.dataset.cuSide; P.draw(); }
    else if (c) corner(Number(c.dataset.cuCorner)); else if (a) ACTS[a.dataset.cuAct]();
    else if (add) { const d = P.state.data.modules.find(m => m.title === add.dataset.cuAdd); if (d) P.addModule(d); }
  });
  el.addEventListener('input', ev => {
    const d = ev.target.dataset, v = Number(ev.target.value), out = ev.target.parentElement && ev.target.parentElement.querySelector('output'); if (d.cuAxis != null) { const at = [null, null, null]; at[d.cuAxis] = v / 100; point(at); show(); }
    else if (d.cuLevel != null) write('SLOT LEVEL', p => { p.ops[d.cuLevel].level = v; }, 'slot level' + d.cuLevel);
    else if (d.cuInto != null) write('INTO THE RACK', (p, op, k) => relink(p, Number(d.cuInto), k, 1, v / 100 * KEEP), 'slot into' + d.cuInto);
    else if (d.cuAmt != null) write('RACK DOES', (p, op, k) => { const r = link(p, k, Number(d.cuAmt)); if (r) relink(p, k, Number(d.cuAmt), r[2], v); }, 'slot amt' + d.cuAmt); else return;
    if (out) out.textContent = v + '%';
  });
  el.addEventListener('change', ev => {
    const e = ev.target, d = e.dataset, v = e.value, n = Number(v);
    if (d.cuPath != null) write('PATH', (p, op) => { if (v === 'own') return; if (v === '') { op.drive = 0; return; } const was = pathOf(p, op), sync = was && was.places[1] ? was.places[1].sync || 5 : 5, path = C8().path(PATHS[n][1], sync), list = (p.paths || []).slice(); if (was) list[op.drive - 1] = path; else { if (list.length > 3) list.pop(); list.push(path); op.drive = list.length; } p.paths = list; });
    else if (d.cuStep != null) write('PATH TIME', (p, op) => { const path = pathOf(p, op); path.places.forEach(q => { q.sync = n; }); });
    else if (d.cuHang != null) { if (v !== '') hang(n); }
    else if (d.cuCopy != null) { if (v !== '') whole('COPY CORNER', g => { C8().copy(g, S.corner, n); return true; }, 'Corner ' + (S.corner + 1) + ' copied to corner ' + (n + 1)); return; }
    else if (d.cuTrack != null) write('TRACK IN', (p, op, k) => { const r = (p.n9Input || []).find(q => q[1] === k); p.n9Input = (p.n9Input || []).filter(q => q !== r).concat(v === '' ? [] : [[n, k, r ? r[2] : 0, r ? r[3] : 0]]); });
    else if (d.cuKind != null) { if (v !== 'own') write('SLOT ' + LETTER[d.cuKind], (p, op, k) => { slotOp(p, Number(d.cuKind), v, op); if (v === '') p.n9Mat = (p.n9Mat || []).filter(r => r[0] !== Number(d.cuKind) && r[1] !== Number(d.cuKind)); else if (!link(p, Number(d.cuKind), k)) relink(p, Number(d.cuKind), k, 1, KEEP); }); }
    else if (d.cuMode != null) write('RACK DOES', (p, op, k) => { const r = link(p, k, Number(d.cuMode)); relink(p, k, Number(d.cuMode), n, r ? r[3] : 50); });
    else return;
    P.draw();
  });
}
/** the point where it is now, without drawing the page again */
function show() {
  const el = P.state.el, dot = el && el.querySelector('.cu-dot'); if (!dot) return; const { patch, k } = patchNow(), at = AX.map(a => (patch.ops[k][a] || 0) / 127), p = spot(...at), f = spot(at[0], 0, at[2]), l = el.querySelector('.cu-drop'); dot.style.left = p[0] + 'px'; dot.style.top = p[1] + 'px';
  for (const [a, v] of [['x1', f[0]], ['y1', f[1]], ['x2', p[0]], ['y2', p[1]]]) l.setAttribute(a, v); el.querySelectorAll('[data-cu-axis]').forEach(i => { if (i !== document.activeElement) i.value = Math.round(at[i.dataset.cuAxis] * 100); i.parentElement.querySelector('output').textContent = Math.round(at[i.dataset.cuAxis] * 100) + '%'; });
}
/** the ring where the newest voice reads it: what a path, a lane or an LFO makes of the point */
function drawn() {
  cancelAnimationFrame(S.raf); const el = P.state.el, ring = el && el.querySelector('.cu-live'); if (!ring) return; const { t, k } = patchNow();
  const step = () => { if (!ring.isConnected) return; const at = (M().cubePos && M().cubePos[t] || [])[k], p = at ? spot(at[0] / 127, at[1] / 127, at[2] / 127) : [-20, -20]; ring.setAttribute('cx', p[0]); ring.setAttribute('cy', p[1]); S.raf = requestAnimationFrame(step); }; step();
}
/** the rack as the page shows it: the corner picked, when it is a cube */
const seen = g => { if (!g.cube) { S.corner = 0; return g; } return C8().view(g, S.corner); };
/** an edit of what is shown, taken back into the whole */
const fold = (g, shown) => (g.cube ? C8().put(g, shown, S.corner) : shown);
root.S88RackCubePage = { drawer, buttons, bind, drawn, seen, fold, state: S };
})(typeof window !== 'undefined' ? window : globalThis);
