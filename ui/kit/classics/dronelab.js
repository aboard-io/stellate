// THE DRONE LAB's panel (ui/kit/classic-panel.js): the machine of its own page, wheels, tubes, room and all (ui/drone-machine.js), whole,
// under a strip with its name, where it started from, its tuning and what the hand is on. Each in a rack is a machine of its own. What
// the hand does to it is one turn of its face, made of the lab's own acts (ui/os/core/rack-lab.js); what moves is what its unit says.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const W = 1320, TOP = 46, H = TOP + 1108, INK = '#111', NAME = 'drone';
const M = () => root.S88, L = () => root.S88RackLabs, D = () => root.S88DroneVoices;
/** @param {string} id @param {Record<string, string | number>} [o] */
const msg = (id, o) => root.S88L10n.t(id, o);
/** @param {unknown} t */
const esc = t => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
/** the parts of the plate that a phone brings near, each as wide as the page: x, y, w, h @type {Array<[number, number, number, number]>} */
const NEAR = [[240, 218, 610, 364], [244, 4, 626, 214], [0, 0, 240, 526], [0, 526, 240, 582], [240, 582, 620, 278], [860, 0, 460, 214], [860, 214, 460, 430], [240, 860, 540, 248], [780, 860, 540, 248]];

/** @typedef {{ id: number; type: string }} DroneInsert */
/** @typedef {{ lfo: number; to: string; amt: number }} DroneRoute */
/** @typedef {{ from: string; to: string }} DroneTie */
/** @typedef {Record<string, unknown> & { travel?: { n: number }; inserts: DroneInsert[]; routes: DroneRoute[]; ties: DroneTie[] }} DroneState */

/** how it looks at rest, for the module list and the library @type {Map<string, string>} */
const drawn = new Map();
/** @param {ClassicFace} face */
function still(face) {
  if (!root.S88DroneMachine || !L()) return ''; const s = L().drone.state(face), key = D().spec(s); let url = drawn.get(key);
  if (!url) { try { url = root.S88DroneMachine.make().picture(s, 660); } catch { return ''; } if (drawn.size > 11) { const first = drawn.keys().next().value; if (first !== undefined) drawn.delete(first); } drawn.set(key, url); }
  return `<img class="dm-still" alt="" src="${url}">`;
}
/** @param {ClassicFace} face */
const chooser = face => /** @type {Array<{ key: string; say: string; value: string; choices: Array<[string, string]> }>} */ (L().drone.menu(face)).map(q => `<select data-dm-menu="${q.key}" aria-label="${esc(face.name + ' ' + msg(q.say))}" title="${esc(msg(q.say))}">${q.choices.some(c => c[0] === q.value) ? '' : '<option value="" selected></option>'}${q.choices.map(([v, t]) => `<option value="${esc(v)}"${v === q.value ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`).join('');

/** the machines there are, by track and name: one drawn again goes on from where its wheels stand @type {Map<string, S88DroneMachineInstance>} */
const made = new Map();
/** @param {HTMLElement} box @param {number} track @param {ClassicFace} face @param {ClassicHand} [hand] @returns {ClassicTickReturn} */
function live(box, track, face, hand) {
  if (!hand || !root.S88DroneMachine) return () => {};
  const id = track + ' ' + face.name; let X = made.get(id); if (!X) { X = root.S88DroneMachine.make(); made.set(id, X); } const m = X.state, T = root.S88True;
  /** @param {string} text */
  const tell = text => { if (m.said) m.said.textContent = text; }, rack = root.S88RackLabFace.hold(track, face, hand, { id: NAME, busy: () => !!m.drag, tell }), { st, now, run: inside } = rack;
  /** @type {{ n: number; x: number } | null} */ let moved = null;
  const progress = () => { const s = /** @type {DroneState} */ (st()), t = s.travel, n = /** @type {{ moved?: number; bands?: unknown } | null} */ (now()); if (!t) { moved = null; return 1; } if (n) moved = { n: t.n, x: (n.moved ?? -1) >= 0 ? (n.moved ?? 1) : 1 }; return moved && moved.n === t.n ? moved.x : 0; };
  /** @type {Record<string, unknown> | null} */ let on = null; let n = 0, when = 0;
  const draw = X.mount(box, { st, now, progress, tell, bpm: () => M().song.bpm || 120, voice: () => {}, add: () => {}, again: () => {}, run: inside, bands: () => { const q = now(); return q && q.bands; },
    shown: () => { const s = /** @type {DroneState} */ (st()), x = progress(); if (!s.travel || x >= 1) return s; const t = root.performance.now(); if (!on || n !== s.travel.n || t - when > 90) { on = D().here(s, x); n = s.travel.n; when = t; } return on; },
    push: () => rack.push(), done: rack.done });
  const pic = box.querySelector('.dm-still'); if (pic) pic.remove();
  box.addEventListener('change', ev => { const s = ev.target instanceof Element ? /** @type {HTMLSelectElement | null} */ (ev.target.closest('select[data-dm-menu]')) : null; if (!s || !s.value || !s.dataset.dmMenu) return; ev.stopPropagation(); rack.set({ [s.dataset.dmMenu]: s.value }, s.getAttribute('aria-label')); });
  // an effect to put in, at each tube's plus: the page's own list, on it but not seen
  const over = box.querySelector('.dm-keys'); if (over) for (const old of over.querySelectorAll('.dm-add')) old.remove();
  const F = root.S88Icons.FAMILIES, all = D().EFFECTS();
  /** @param {string} e */
  const family = e => (root.S88Icons.effect(e) || {}).family ?? '';
  /** @type {Array<[string, string[]]>} */
  const groups = [...Object.keys(F).map(k => /** @type {[string, string[]]} */ ([F[k]?.word ?? '', all.filter(e => family(e) === k)])), /** @type {[string, string[]]} */ ([msg('app-more'), all.filter(e => !F[family(e)])])].filter(q => q[1].length);
  /** @param {string} t */
  const nice = t => (root.S88MusicLabels ? root.S88MusicLabels.sentence(t) : t);
  const adds = [0, 1, 2, 3, 4].map(i => { const s = document.createElement('select'), what = i < 4 ? msg('rack-drone-add-voice', { n: i + 1 }) : msg('rack-drone-add-all'); s.className = 'dm-add'; s.setAttribute('aria-label', what); s.title = what; s.innerHTML = `<option value="">${esc(what)}</option>` + groups.map(([g, l]) => `<optgroup label="${esc(nice(g))}">${l.map(e => `<option value="${esc(e)}">${esc(nice(e))}</option>` + D().sounds(e).map(q => `<option value="${esc(e + ':' + q.name)}">\u2003${esc(q.label)}</option>`).join('')).join('')}</optgroup>`).join('');
    s.addEventListener('change', ev => { ev.stopPropagation(); const [type, sound] = s.value.split(':'); s.value = ''; if (type) inside('insert', Object.assign({ type }, sound ? { sound } : {}, i < 4 ? { v: i + 1 } : {}), what); }); if (over) over.append(s); return s; });
  const pace = T.pace(box), see = () => {
    const t = root.performance.now(); if (!pace.due(t, !!m.drag)) return; draw(t); if (!m.adds || !m.L) return;
    const s = /** @type {DroneState} */ (st()), L0 = m.L; adds.forEach((e, i) => { const p = m.adds?.[i]; if (!p) return; const x = (p[0] / L0.W * 100).toFixed(2) + '%', y = (p[1] / L0.H * 100).toFixed(2) + '%'; if (e.style.left !== x) e.style.left = x; if (e.style.top !== y) e.style.top = y; const full = s.inserts.filter(q => D().tray(q.id) === (i < 4 ? 1 : 2)).length >= D().TRAY; if (e.disabled !== full) e.disabled = full; });
  };
  see.pause = () => rack.stop(); return see;
}
/** what the machine has no place for, first: what the LFOs move, and what each feedback is and where it runs. And every other setting of the lab's
 * @param {HTMLElement} el @param {number} track @param {ClassicFace} face @param {ClassicHand} hand */
function more(el, track, face, hand) {
  if (!hand) throw new Error('Drone Lab needs a rack hand');
  /** @template T @param {number} n @param {(i: number) => T} f */
  const range = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1));
  /** @param {string} t */
  const end = t => (t[0] === 'v' ? msg('drone-lab-voice-number', { index: t.slice(1) }) : msg('rack-drone-feedback-n', { n: t.slice(1) }));
  /** @type {Array<[string, string]>} */
  const NODES = D().NODES.map(t => [t, end(t)]);
  /** the lab's settings in groups, by the start of their names @param {DroneState} s */
  const parts = s => { const keys = root.S88LabStore.get(NAME).keys(s), is = (/** @type {RegExp} */ r) => keys.filter(k => r.test(k)); return [
    { id: 'note', title: msg('rack-drone-note'), keys: is(/^(root|oct|glide|weight|travel\.time|drive|space|level|feed|spread)$/) }, ...range(4, n => ({ id: 'v' + n, title: end('v' + n), keys: is(new RegExp('^v' + n + '\\.')) })),
    { id: 'feed', title: msg('drone-lab-feedback-circle'), keys: is(/^f\d\./) }, ...range(12, n => ({ id: 'lfo' + n, title: msg('drone-lab-lfo-number', { index: n }), keys: is(new RegExp('^lfo' + n + '\\.')) })),
    { id: 'delay', title: msg('rack-drone-delay'), keys: is(/^delay\./) }, { id: 'pulse', title: msg('rack-drone-pulse'), keys: is(/^pulse\./) }, { id: 'place', title: msg('rack-drone-place'), keys: is(/^(orbit|arrange)/) }, { id: 'bank', title: msg('rack-drone-bank'), keys: is(/^bank\./) },
    ...s.inserts.map(x => ({ id: 'i' + x.id, title: nice(x.type), keys: is(new RegExp('^i' + x.id + '\\.')) })), { id: 'wires', title: msg('rack-drone-tubes'), keys: is(/:/) }].filter(g => g.keys.length); };
  /** @param {string} t */
  const nice = t => (root.S88MusicLabels ? root.S88MusicLabels.sentence(t) : t);
  /** @param {DroneState} s @param {string} k */
  const name = (s, k) => { const c = D().control(s, k), t = c ? nice(c.name) : k; return /^bank/.test(k) ? msg('rack-drone-bank') + ' ' + t : t; };
  /** @param {string} k */
  const goes = k => !/^weight$|\.holes$|^travel\./.test(k);
  let lfo = '1', to = 'v1.x', from = 'v1', into = 'f1';
  /** what an LFO can move, under the same names as the settings are @param {DroneState} s */
  const places = s => parts(s).map(g => ({ name: g.title, list: g.keys.filter(k => goes(k) && D().control(s, k)).map(k => /** @type {[string, string]} */ ([k, name(s, k)])) })).filter(g => g.list.length);
  /** @param {RackLabListKit} kit @param {{ dial: HTMLElement | null; k: string; away: () => void; name: string }} o */
  const line = (kit, o) => kit.h('li', null, o.dial, kit.btn(o.k, msg('rack-drone-take-away'), o.away, { icon: 'bin', say: msg('rack-drone-take-away') + ': ' + o.name }));
  /** @param {Record<string, unknown>} raw @param {RackLabListKit} kit */
  const routes = (raw, kit) => { const s = /** @type {DroneState} */ (raw); return kit.h('div', { class: 'rk-set-body' },
    kit.h('div', { class: 'rk-set-new' }, kit.pick('r.lfo', msg('rack-drone-lfo'), lfo, range(12, n => /** @type {[string, string]} */ ([String(n), msg('drone-lab-lfo-number', { index: n })])), v => { lfo = v; }), kit.pick('r.to', msg('rack-drone-moves'), to, places(s), v => { to = v; }), kit.btn('r.add', msg('rack-drone-connect'), () => kit.rack.run('connect', { lfo: +lfo, to }, msg('rack-drone-connect')), { icon: 'plus' })),
    kit.h('ul', { class: 'rk-set-lines' }, s.routes.map(r => { const label = msg('drone-lab-from-to', { from: msg('drone-lab-lfo-number', { index: r.lfo }), to: name(s, r.to) }); return line(kit, { name: label, k: 'r.' + r.lfo + r.to, away: () => kit.rack.run('disconnect', { lfo: r.lfo, to: r.to }, label), dial: amount(label, r.lfo + '>' + r.to, r.amt, -100, 30, v => { r.amt = v; kit.rack.push(s, !!root.S88Plain.dragging); }, kit.rack.done) }); }))); };
  /** @param {string} label @param {string} k @param {number} value @param {number} min @param {number} def @param {(v: number) => void} set @param {() => void} done */
  const amount = (label, k, value, min, def, set, done) => root.S88Controls?.control({ k, id: k, label, value, min, max: 100, step: 1, def, mid: min < 0, size: 'M', shape: 'dial', format: (/** @type {number} */ v) => Math.round(v) + '%', set, done }) ?? null;
  /** @param {Record<string, unknown>} raw @param {RackLabListKit} kit */
  const ties = (raw, kit) => { const s = /** @type {DroneState} */ (raw); return kit.h('div', { class: 'rk-set-body' },
    kit.h('div', { class: 'rk-set-new' }, kit.pick('t.from', msg('rack-drone-from'), from, NODES, v => { from = v; }), kit.pick('t.to', msg('rack-drone-into'), into, NODES, v => { into = v; }), kit.btn('t.add', msg('rack-drone-connect'), () => kit.rack.run('tie', { from, to: into }, msg('rack-drone-connect')), { icon: 'plus' })),
    kit.h('ul', { class: 'rk-set-lines' }, s.ties.map(t => { const label = msg('drone-lab-from-to', { from: end(t.from), to: end(t.to) }); return line(kit, { name: label, k: 't.' + t.from + t.to, away: () => kit.rack.run('untie', { from: t.from, to: t.to }, label), dial: kit.one(s, t.from + '>' + t.to, label) }); }))); };
  return root.S88RackLabFace.list(el, track, face, hand, { id: NAME, groups: raw => { const s = /** @type {DroneState} */ (raw), all = parts(s), i = all.findIndex(g => g.id === 'feed'), [feed] = i >= 0 ? all.splice(i, 1) : [undefined];
    /** @type {RackLabListGroup[]} */ const out = [{ id: 'routes', title: msg('rack-drone-routes'), open: true, is: [s.routes, s.inserts.map(x => x.id)], body: routes }];
    if (feed) out.push({ ...feed, open: true, is: s.ties, body: ties });
    return [...out, ...all]; } });
}
root.S88Classics.define('dronelab', { more, face: 'geo', w: W, h: H, ink: INK, controls: [], tick: live,
  body: (P, face) => P.plate(0, 0, W, H, '#ffffff', 'satin', 6, 'cl-body') + still(face) + `<div class="dm-top">${chooser(face)}</div>` + NEAR.map(([x, y, w, h]) => `<i class="dm-region" data-near aria-hidden="true" style="left:${x}px;top:${y + TOP}px;width:${w}px;height:${h}px"></i>`).join(''),
  print: P => P.word('DRONE LAB', 22, 30, { size: 10, track: 0.24, wide: 1.05, pen: 1.8, anchor: 'start' }) });
})(typeof window !== 'undefined' ? window : globalThis);
