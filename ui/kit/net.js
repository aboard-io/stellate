// THE EDITOR OF A PATCH OF MODELS (the operator NET; docs/MODELLER-GUIDE.md has the patch's own form). The parts and what
// joins them are the kit's `patch`; beside it is what is in hand: a unit's inputs, a cable's amount, a joint's kind.
//   S88Kit.mount(el, {name: 'net', net, units, check, on, fixed})
//   net     a patch {v, name, slots, cables, joints} or a cube {v, name, cube: [patch, ...], place, paths}
//   units   what the engine's net.units gives          check(net) -> {ok, why, slots}, or a promise of it: net.check
//   on(net, done)   the net after a change; `done` is false while a slider is still moving. Then S88Kit.update with it.
// Nothing here makes a patch the engine would refuse for its ports: two players cannot be joined. The rest it says.
(function (root) {
'use strict';
const doc = root.document, K = root.S88Kit, h = K.h, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), copy = x => JSON.parse(JSON.stringify(x));
const NOTE = [['vel', 'Velocity', S88L10n.t('ui-net-how-fast-the-key-went-down-tip')], ['press', 'Pressure', S88L10n.t('ui-net-how-hard-it-is-held-tip')], ['slide', 'Slide', S88L10n.t('ui-net-where-the-finger-is-along-the-tip')], ['bend', 'Bend', '1 is 48 semitones; the pitch follows it already'], ['lift', 'Lift', S88L10n.t('ui-net-how-fast-the-key-came-up-tip')], ['dpress', S88L10n.t('ui-net-pressure-moving-tip'), ''], ['dslide', S88L10n.t('ui-net-slide-moving-tip'), ''], ['dbend', S88L10n.t('ui-net-bend-moving-tip'), ''], ['key', 'Key', S88L10n.t('ui-net-which-key-tip')], ['gate', 'Gate', S88L10n.t('ui-net-whether-it-is-down-tip')], ['age', 'Age', S88L10n.t('ui-net-its-first-four-seconds-tip')], ['random', 'Chance', S88L10n.t('ui-net-one-throw-of-the-dice-a-tip')],
  ['knob.x', 'Knob X', ''], ['knob.y', 'Knob Y', ''], ['knob.z', 'Knob Z', ''], ['in.audio', S88L10n.t('ui-net-other-operators-tip'), S88L10n.t('ui-net-those-that-modulate-this-one-tip')]];
const KINDS = { hold: ['Hold', S88L10n.t('ui-net-the-two-move-as-one-a-tip')], spring: ['Spring', S88L10n.t('ui-net-as-one-through-something-soft-tip')], turn: ['Turn', S88L10n.t('ui-net-the-movement-of-one-is-the-tip')] };
const LIVES = { note: ['Note', S88L10n.t('ui-net-starts-afresh-with-each-note-tip')], player: ['Player', S88L10n.t('ui-net-goes-on-through-a-slur-tip')], instrument: ['Shared', S88L10n.t('ui-net-one-for-all-the-notes-and-tip')] };
const LEVEL = { name: 'level', unit: 'times', lo: 0, hi: 4, def: 1, tip: S88L10n.t('ui-net-how-loud-it-is-heard-tip') }, PAN = { name: 'pan', unit: '', lo: -1, hi: 1, def: 0, tip: S88L10n.t('ui-net-left-to-right-tip') };
const ART = { PHYS: 'T_PHYS', ADD: 'T_ADD', SHAPER: 'T_SHAPER', FORMANT: 'T_FORMANT', CHAOS: 'T_CHAOS', FM6: 'T_FM6', FM4: 'T_FM4', PIANO: 'T_PIANO', WIND: 'T_WIND', BRASS: 'T_BRASS', GUITAR: 'T_GUITAR', STRUCK: 'T_STRUCK' };
const OWN = { osc: 'T_OSC', noise: 'pSound', envelope: 'laneCurve', lfo: 'laneGlide', filter: 'fx:FILTER', drive: 'fx:DRIVE', gain: 'speaker', delay: 'fx:ECHO', body: 'T_GUITAR', tube: 'T_WIND', reed: 'T_WIND', lips: 'T_BRASS', jet: 'T_WIND', fold: 'singer', hammer: 'T_STRUCK', open_strings: 'T_PIANO', nest: 'pMod', crowd: 'T_VOICE' };
const roleOf = u => ((u.port || []).some(p => p.role === 'law') ? 'law' : (u.port || []).length ? 'line' : '');
const BODY = [[/bar|plate|bolt|doorstop/, 'T_STRUCK'], [/tube|bore|duct|pipe|slide|wind/, 'T_WIND'], [/tract|folds/, 'singer'], [/drum/, 'T_DRUM']];
const iconOf = u => OWN[u.name] || (/^(part|play):|^doorstop$/.test(u.name) && (BODY.find(b => b[0].test(u.name)) || [])[1]) || ART[u.name.split(':')[0]] || (roleOf(u) === 'law' ? 'hand' : roleOf(u) === 'line' ? 'T_PLUCK' : 'pMod');
const FAMILY = u => { const k = u.name.split(':')[0]; return ART[k] ? S88L10n.t('ui-net-whole-instruments-value-notice', { value: String(({ PHYS: 'physical', ADD: 'additive', SHAPER: 'shapers', FORMANT: 'formants', CHAOS: 'chaos', FM6: 'FM', FM4: 'FM', PIANO: 'piano', WIND: 'winds', BRASS: 'brass', GUITAR: 'plucked', STRUCK: 'struck' }[k])) }) : roleOf(u) === 'law' ? 'Players' : roleOf(u) === 'line' ? 'Bodies' : 'Signals'; };
const nice = s => String(s || '').replace(/^(part|play):/, '').replace(/[._]/g, ' ').replace(/^./, c => c.toUpperCase());
const num = v => { const a = Math.abs(v); return a >= 100 ? v.toFixed(0) : a >= 10 ? String(+v.toFixed(1)) : a >= 1 || a === 0 ? String(+v.toFixed(2)) : String(+v.toPrecision(2)); };
const said = (v, i) => num(v) + (i.unit === 'times' ? '×' : i.unit === 'semitones' ? ' st' : i.unit ? ' ' + i.unit : '');

// ---- the patch in hand
const st = el => el._n;
const patchOf = el => { const n = st(el).net; return n.cube ? n.cube[Math.min(st(el).corner, n.cube.length - 1)] : n; };
const nameOf = s => s.name || s.unit;
const unitOf = (el, s) => st(el).units.get(s.unit) || { name: s.unit, tip: S88L10n.t('ui-net-this-unit-is-not-in-the-tip'), in: [], out: [], port: [] };
const inputs = (el, s) => [...(unitOf(el, s).in || []), LEVEL, PAN];
/** 'cello.tune' -> {i: the slot, id: 'tune'}; a slot's name may have dots, so the longest that fits */
function find(p, ref) {
  let best = null; p.slots.forEach((s, i) => { const n = nameOf(s); if ((ref === n || ref.startsWith(n + '.')) && (!best || n.length > best.n)) best = { i, n: n.length, id: ref.slice(n.length + 1) }; }); return best;
}
/** an end as the picture names it: 's2.tune', 'note.press', 'note.knob.x' */
function toPic(el, p, ref, out) {
  const f = find(p, ref); if (f) return 's' + f.i + '.' + (f.id || (out && ((unitOf(el, p.slots[f.i]).out || [])[0] || {}).name) || '');
  return /^(note|knob|in)\./.test(ref) ? 'note.' + ref.replace(/^note\./, '') : null;
}
function toRef(p, pic) { const i = pic.indexOf('.'), a = pic.slice(0, i), b = pic.slice(i + 1); return a === 'note' ? (/^(knob|in)\./.test(b) ? b : 'note.' + b) : nameOf(p.slots[+a.slice(1)]) + '.' + b; }
const cableIn = (el, c) => { const f = find(patchOf(el), c[1]); return f && inputs(el, patchOf(el).slots[f.i]).find(x => x.name === f.id); };
/** a cable's amount in the input's own words: 0.004 of 96 semitones is 0.38 semitones */
const sayCable = (el, c) => v => { const i = cableIn(el, c); return num(v) + '%' + (i && i.unit && i.curve !== 'log' ? ', ' + said(v / 100 * (i.hi - i.lo), i) : ''); };

function picture(el) {
  const s = st(el), p = patchOf(el), cables = p.cables || [], joints = p.joints || [];
  const C = cables.map((c, i) => ({ id: 'c' + i, from: toPic(el, p, c[0], true), to: toPic(el, p, c[1]), amount: (c[2] ?? 1) * 100, lo: -100, hi: 100, step: .1, say: sayCable(el, c) })).filter(c => c.from && c.to);
  const J = joints.map((j, i) => ({ id: 'j' + i, a: toPic(el, p, j[0]), b: toPic(el, p, j[1]), amount: ((j[3] || {}).amount ?? 1) * 100 })).filter(j => j.a && j.b);
  const used = new Set(C.flatMap(c => [c.from, c.to])), label = id => (NOTE.find(n => n[0] === id) || [0, id])[1];
  const outs = NOTE.map(n => n[0]).filter((id, i) => i < 4 || used.has('note.' + id));
  const parts = [{ id: 'note', name: 'Note', icon: 'mMONO', model: 'what the finger gives', colour: '#111111', life: 'note', ins: [], outs: [...outs.map(id => ({ id, name: label(id) })), ...(s.fixed ? [] : [{ id: '+', name: 'More' }])] }];
  p.slots.forEach((x, i) => { const u = unitOf(el, x), id = 's' + i;
    parts.push({ id, name: nice(nameOf(x)).toUpperCase(), model: u.tip, icon: iconOf(u), life: x.life || u.life, ins: [...inputs(el, x).filter(q => used.has(id + '.' + q.name)).map(q => ({ id: q.name, name: nice(q.name), unit: q.unit })), ...(s.fixed ? [] : [{ id: '+', name: 'Input' }])], outs: (u.out || []).map(o => ({ id: o.name, name: nice(o.name) })), ports: (u.port || []).map(o => ({ id: o.name, name: nice(o.name) })) }); });
  for (const q of parts) { const at = s.at.get(q.id === 'note' ? 'note' : nameOf(p.slots[+q.id.slice(1)])); if (at) Object.assign(q, at); }
  return { name: 'patch', parts, cables: C, joints: J, chosen: s.join, open: s.part, foot: false, fixed: s.fixed, view: s.view, fits: (a, b) => fits(el, a, b), on: c => heard(el, c) };
}
const portOf = (el, x) => (unitOf(el, patchOf(el).slots[+x.part.slice(1)]).port || []).find(q => q.name === x.id);
/** two players have nothing to play on: a joint needs at least one end that rings */
function fits(el, a, b) { if (a.dir !== 'port') return true; const x = portOf(el, a), y = portOf(el, b); return !!x && !!y && !(x.role === 'law' && y.role === 'law'); }

// ---- what is done to it
function push(el, done) { const s = st(el); if (done) ask(el); if (s.on) s.on(copy(s.net), done); }
/** the structure changed: all of it is drawn again */
const redo = el => { push(el, true); draw(el); };
const joint = (el, i) => { const j = patchOf(el).joints[i]; while (j.length < 3) j.push(kindOf(el, j)); if (!j[3]) j[3] = {}; return j; };
function kindOf(el, j) { if (j[2]) return j[2]; const p = patchOf(el), d = r => { const f = find(p, r), q = f && (unitOf(el, p.slots[f.i]).port || []).find(x => x.name === f.id); return q && q.domain; }; return d(j[0]) === d(j[1]) ? 'hold' : 'turn'; }
function heard(el, c) {
  const s = st(el), p = patchOf(el), n = c.id && +String(c.id).slice(1);
  if (c.what === 'open') { s.part = c.id; s.join = ''; s.wait = null; root.S88Patch.look(s.map, c.id); hand(el); return; }
  if (c.what === 'choose') { s.join = c.id; if (c.id) { s.part = ''; s.wait = null; root.S88Patch.look(s.map, ''); } hand(el); return; }
  if (c.what === 'move') { s.at.set(c.id === 'note' ? 'note' : nameOf(p.slots[+c.id.slice(1)]), { x: c.x, y: c.y }); K.update(s.map, picture(el)); return; }
  if (c.what === 'amount') { if (c.id[0] === 'c') p.cables[n][2] = +(c.value / 100).toFixed(5); else joint(el, n)[3].amount = +(c.value / 100).toFixed(4); push(el, !!c.done); return; }
  if (c.what === 'remove') { (c.id[0] === 'c' ? p.cables : p.joints).splice(n, 1); s.join = ''; redo(el); return; }
  if (c.what === 'cable') { if (/\.\+$/.test(c.from) || /\.\+$/.test(c.to)) { s.wait = { from: c.from, to: c.to }; s.part = s.join = ''; hand(el); const f = s.side.querySelector('select'); if (f) f.focus(); return; } cable(el, c.from, c.to); return; }
  if (c.what === 'joint') { const j = [toRef(p, c.a), toRef(p, c.b)]; j.push(kindOf(el, j)); (p.joints ??= []).push(j); s.join = 'j' + (p.joints.length - 1); s.part = ''; redo(el); }
}
function cable(el, from, to) { const s = st(el), p = patchOf(el); (p.cables ??= []).push([toRef(p, from), toRef(p, to), .3]); s.join = 'c' + (p.cables.length - 1); s.part = ''; s.wait = null; redo(el); K.announce('Joined'); }
function add(el, name) {
  const s = st(el), p = patchOf(el), has = new Set(p.slots.map(nameOf)); let base = name.replace(/^.*:/, '').replace(/\./g, ' ').toLowerCase(), n = base, i = 2; while (has.has(n)) n = base + ' ' + i++;
  if (p.slots.length >= 16) return; p.slots.push(n === name ? { unit: name } : { name: n, unit: name }); s.part = 's' + (p.slots.length - 1); s.join = ''; s.adding = false; redo(el);
}
function remove(el, i) {
  const s = st(el), p = patchOf(el), gone = r => { const f = find(p, r); return f && f.i === i; };
  p.cables = (p.cables || []).filter(c => !gone(c[0]) && !gone(c[1])); p.joints = (p.joints || []).filter(j => !gone(j[0]) && !gone(j[1])); p.slots.splice(i, 1); s.part = ''; redo(el);
}

// ---- beside it: what is in hand
const art = (n, z) => { const e = h('span.k-ico', { 'aria-hidden': 'true' }); if (root.S88Icons) root.S88Icons.draw(e, n, z || 16); return e; };
/** a number with its own range, in its own unit */
function slide(el, i, now, set, extra) {
  const log = i.curve === 'log' && i.lo > 0, HW = root.S88HwControls, round = v => (Math.abs(v) < (i.hi - i.lo) / 4000 ? 0 : +v.toPrecision(5));
  const r = root.S88Controls.control({ up: false,
    id: 'v' + i.name, k: i.name, label: nice(i.name), about: i.tip, value: now, min: i.lo, max: i.hi, step: log ? 1e-6 : (i.hi - i.lo) / 1000, def: i.def, mid: i.lo < 0 && i.hi > 0 ? 0 : undefined, disabled: st(el).fixed,
    curve: log && { to: u => HW.valueAt(u, i.lo, i.hi, 'log'), from: v => HW.normFor(v, i.lo, i.hi, 'log') },
    format: v => said(round(v), i), set: v => { set(round(v)); push(el, false); }, done: () => push(el, true),
  });
  return [r, ...[extra].flat().filter(Boolean)];
}
const lines = (...kids) => h('div.rg-lines.fill', {}, kids);
const seg = (label, list, now, go) => h('div.k-seg.k-rove', { role: 'radiogroup', 'aria-label': label }, list.map(([id, word, tip]) => h('button.k-seg-btn' + (id === now ? '.active' : ''), { role: 'radio', 'aria-checked': String(id === now), 'data-k': label + id, title: tip, onclick: () => { if (id !== now) go(id); } }, word)));
const del = (what, go) => h('button.p-btn.ico-only', { title: S88L10n.t('ui-net-remove-title'), 'aria-label': S88L10n.t('ui-net-remove-what-spoken', { what: String(what) }), 'data-k': 'del', onclick: go }, art('trash', 14));
function unitHand(el, i) {
  const s = st(el), p = patchOf(el), x = p.slots[i], u = unitOf(el, x), law = roleOf(u) === 'law';
  const from = name => (p.cables || []).map((c, n) => [c, n]).filter(([c]) => { const f = find(p, c[1]); return f && f.i === i && f.id === name; }).map(([c, n]) => h('button.kn-from', { 'data-k': 'c' + n, title: S88L10n.t('ui-net-the-cable-into-it-title'), onclick: () => { s.join = 'c' + n; s.part = ''; draw(el); } }, '← ' + c[0].replace(/^(note|knob)\./, '')));
  return [h('div.kn-title', {}, art(iconOf(u), 22), h('h3', {}, nice(nameOf(x))), s.fixed ? null : del(nice(nameOf(x)), () => remove(el, i))), h('p.kn-tip', {}, u.tip),
    seg(S88L10n.t('ui-net-life-label'), Object.entries(LIVES).filter(([k]) => !(law && k === 'instrument')).map(([k, v]) => [k, v[0], v[1]]), x.life || u.life || 'note', k => { x.life = k; redo(el); }),
    lines((u.in || []).map(q => slide(el, q, (x.set || {})[q.name] ?? q.def, v => { (x.set ??= {})[q.name] = v; }, from(q.name)))),
    lines(slide(el, LEVEL, x.level ?? (u.heard === false ? 0 : 1), v => { x.level = v; }, from('level')), slide(el, PAN, x.pan ?? 0, v => { x.pan = v; }, from('pan')))];
}
function joinHand(el, id) {
  const s = st(el), p = patchOf(el), n = +id.slice(1), pic = picture(el), kids = [];
  if (id[0] === 'c') { const c = pic.cables.find(x => x.id === id); if (!c) return []; kids.push(h('div.kn-title', {}, h('h3', {}, S88L10n.t('ui-net-cable-label'))), h('p.kn-tip', {}, 'A signal, one way.'), root.S88Patch.row(s.map, Object.assign({ what: 'cable', one: c.from, two: c.to }, c), true)); return kids; }
  const c = pic.joints.find(x => x.id === id); if (!c) return []; const raw = p.joints[n], k = kindOf(el, raw), o = raw[3] || {};
  kids.push(h('div.kn-title', {}, h('h3', {}, S88L10n.t('ui-net-joint-label'))), h('p.kn-tip', {}, S88L10n.t('ui-net-both-ways-each-pushes-on-the-notice')), root.S88Patch.row(s.map, Object.assign({ what: 'joint', one: c.a, two: c.b }, c), true), seg(S88L10n.t('ui-net-kind-label'), Object.entries(KINDS).map(([a, b]) => [a, b[0], b[1]]), k, v => { joint(el, n)[2] = v; redo(el); }), h('p.kn-tip', {}, KINDS[k] ? KINDS[k][1] : ''),
    lines(slide(el, { name: 'ratio', unit: 'times', lo: .001, hi: 1000, def: 1, curve: 'log', tip: S88L10n.t('ui-net-more-force-less-movement-if-it-tip') }, o.ratio ?? 1, v => { joint(el, n)[3].ratio = v; })));
  if (k === 'spring') for (const [q, tip] of [['stiff', S88L10n.t('ui-net-how-hard-the-spring-is-tip')], ['loss', S88L10n.t('ui-net-how-much-it-eats-tip')]]) kids.push(lines(slide(el, { name: q, unit: '', lo: 0, hi: 1, def: .5, tip }, o[q] ?? .5, v => { joint(el, n)[3][q] = v; })));
  return kids;
}
/** a cable dropped on MORE or INPUT: which one? */
function waitHand(el) {
  const s = st(el), p = patchOf(el), w = s.wait, parts = Object.fromEntries(picture(el).parts.map(x => [x.id, x])), split = r => [r.slice(0, r.indexOf('.')), r.slice(r.indexOf('.') + 1)], [a, ao] = split(w.from), [b, bi] = split(w.to);
  const pick = (label, opts) => h('select.p-field', { 'aria-label': label, 'data-k': label }, opts.map(([v, t]) => h('option', { value: v }, t)));
  const A = ao === '+' ? pick(S88L10n.t('ui-net-which-value-label'), NOTE.map(n => [n[0], n[1]])) : null, B = bi === '+' ? pick(S88L10n.t('ui-net-which-input-label'), inputs(el, p.slots[+b.slice(1)]).map(q => [q.name, nice(q.name) + (q.unit ? ' (' + q.unit + ')' : '')])) : null;
  return [h('div.kn-title', {}, h('h3', {}, S88L10n.t('ui-net-new-cable-label'))), h('p.kn-tip', {}, parts[a].name + ' to ' + parts[b].name), A, B, h('div.kn-do', {}, h('button.p-btn.active.t-blue', { 'data-k': 'join', onclick: () => cable(el, a + '.' + (A ? A.value : ao), b + '.' + (B ? B.value : bi)) }, 'Join'), h('button.p-btn', { 'data-k': 'no', onclick: () => { s.wait = null; hand(el); } }, 'Cancel'))];
}
function hand(el) {
  const s = st(el), p = patchOf(el), held = s.side.contains(doc.activeElement) && doc.activeElement.dataset.k; let kids;
  if (s.adding) { kids = [h('div.kn-title', {}, h('h3', {}, S88L10n.t('ui-net-add-a-unit-label')), h('button.p-btn.ico-only', { title: S88L10n.t('ui-net-close-title'), 'aria-label': S88L10n.t('ui-net-close-spoken'), onclick: () => { s.adding = false; hand(el); } }, art('del', 14)))]; const box = h('div.kn-pick'); kids.push(box); s.side.replaceChildren(...kids); s.side.classList.add('is-wide'); SOURCE.el = el; K.mount(box, { name: 'picker', label: S88L10n.t('ui-net-unit-label'), source: 'net-units' }); return; }
  s.side.classList.remove('is-wide');
  if (s.wait) kids = waitHand(el); else if (s.part && s.part !== 'note' && p.slots[+s.part.slice(1)]) kids = unitHand(el, +s.part.slice(1));
  else if (s.part === 'note') kids = [h('div.kn-title', {}, h('h3', {}, S88L10n.t('ui-net-note-label'))), h('dl.kn-facts', {}, NOTE.filter(n => n[2]).map(n => [h('dt', {}, n[1]), h('dd', {}, n[2])]))];
  else if (s.join) kids = joinHand(el, s.join); else kids = [h('p.k-empty-txt', {}, p.slots.length ? S88L10n.t('ui-net-choose-a-unit-a-cable-or-notice') : S88L10n.t('ui-net-add-a-unit-to-begin-notice'))];
  if (p.slots.length && !s.wait) { // (the units by name too: the list has no boxes to press)
    const now = /^s/.test(s.part) ? s.part : '', q = h('select.p-field', { 'aria-label': S88L10n.t('ui-net-unit-in-hand-spoken'), 'data-k': 'unit', onchange: () => { s.part = q.value; s.join = ''; root.S88Patch.look(s.map, s.part); hand(el); } }, now ? null : h('option', { value: '' }, S88L10n.t('ui-net-units-label')), p.slots.map((x, i) => h('option', { value: 's' + i, selected: now === 's' + i || null }, nice(nameOf(x))))); kids.unshift(q);
  }
  s.side.replaceChildren(...kids.flat(3).filter(Boolean)); for (const g of s.side.querySelectorAll('.k-rove')) K.rove(g);
  if (held) { const b = s.side.querySelector('[data-k="' + CSS.escape(held) + '"]'); if (b) b.focus({ preventScroll: true }); }
}

// ---- a cube: a patch at each corner, and a place between them
function cubeBar(el) {
  const s = st(el), n = s.net, all = n.cube || [n], N = all.length, axes = Math.round(Math.log2(N)), place = n.place || (n.place = [0, 0, 0]);
  const corners = N > 1 ? seg(S88L10n.t('ui-net-corner-label'), all.map((_, i) => [i, String(i + 1), 'Corner ' + (i + 1)]), Math.min(s.corner, N - 1), i => { s.corner = i; s.part = s.join = ''; draw(el); }) : null;
  const more = !s.fixed && N < 8 ? h('button.p-btn', { 'data-k': 'cube', title: N === 1 ? S88L10n.t('ui-net-a-second-patch-to-move-to-title') : S88L10n.t('ui-net-another-way-to-move-twice-the-title'), onclick: () => { if (!n.cube) { const { v, name, place: q, paths, ...rest } = n; for (const k of Object.keys(rest)) delete n[k]; n.cube = [rest]; } n.cube.push(...copy(n.cube)); s.corner = n.cube.length / 2; s.part = s.join = ''; redo(el); } }, art('cube16', 14), N === 1 ? 'Cube' : S88L10n.t('ui-net-more-corners-notice')) : null;
  if (N === 1) return [more];
  const dot = h('i.kn-dot', { 'aria-hidden': 'true' }), weight = i => axes && [0, 1, 2].slice(0, axes).reduce((w, a) => w * ((i >> a) & 1 ? place[a] : 1 - place[a]), 1), marks = all.map((_, i) => h('b', { 'aria-hidden': 'true', style: { left: (i & 1 ? 100 : 0) + '%', top: (axes > 1 ? (i & 2 ? 0 : 100) : 50) + '%', translate: (i & 4 ? 12 : axes > 2 ? -12 : 0) + 'px 0' } }, String(i + 1)));
  const set = () => { dot.style.left = place[0] * 100 + '%'; dot.style.top = (axes > 1 ? 100 - place[1] * 100 : 50) + '%'; marks.forEach((m, i) => { m.style.opacity = String(.35 + .65 * weight(i)); }); };
  const pad = h('div.kn-pad' + (axes === 1 ? '.is-line' : ''), {}, marks, dot), rows = ['x', 'y', 'z'].slice(0, axes).map((a, i) => slide(el, { name: a, unit: '', lo: 0, hi: 1, def: 0, tip: S88L10n.t('ui-net-the-place-between-the-corners-tip') }, place[i], v => { place[i] = v; set(); }, pathOf(el, a)));
  const move = ev => { const r = pad.getBoundingClientRect(); place[0] = +clamp((ev.clientX - r.left) / r.width, 0, 1).toFixed(3); if (axes > 1) place[1] = +clamp(1 - (ev.clientY - r.top) / r.height, 0, 1).toFixed(3); set(); rows.forEach((q, i) => { q[0].sees(place[i]); }); push(el, false); };
  if (!s.fixed) pad.addEventListener('pointerdown', ev => { if (ev.button) return; ev.preventDefault(); pad.setPointerCapture(ev.pointerId); move(ev); const up = () => { pad.removeEventListener('pointermove', move); pad.removeEventListener('pointerup', up); pad.removeEventListener('pointercancel', up); push(el, true); }; pad.addEventListener('pointermove', move); pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up); });
  set(); return [corners, more, h('div.kn-place', { role: 'group', 'aria-label': S88L10n.t('ui-net-place-in-the-cube-spoken') }, pad, h('div.kn-axes', {}, lines(rows)))];
}
/** what moves a note along an axis */
function pathOf(el, a) {
  const n = st(el).net, now = (n.paths || []).find(p => p[1] === a);
  const s = h('select.p-field', { 'aria-label': S88L10n.t('ui-net-what-moves-value-spoken', { value: String(a.toUpperCase()) }), 'data-k': 'path' + a, disabled: st(el).fixed || null, onchange: () => { n.paths = (n.paths || []).filter(p => p !== now); if (s.value) n.paths.push([s.value, a, now ? now[2] : 1]); redo(el); } }, h('option', { value: '' }, 'stays'), NOTE.filter(q => q[0] !== 'in.audio').map(q => { const ref = /^knob/.test(q[0]) ? q[0] : 'note.' + q[0]; return h('option', { value: ref, selected: now && now[0] === ref }, '← ' + q[1]); }));
  return s;
}

/** does it play? The engine's word, asked when the hand has stopped */
function ask(el) {
  const s = st(el); if (!s.check) return; const mine = ++s.asked; clearTimeout(s.timer);
  s.timer = setTimeout(async () => { let r = null; try { r = await s.check(copy(s.net)); } catch (e) { r = null; } if (mine !== s.asked || !el._n) return;
    s.say.className = 'kn-say' + (r && !r.ok ? ' is-bad' : ''); s.say.textContent = !r ? '' : r.ok ? S88L10n.t('ui-net-plays-slots-value-yes-slot-no-textContent', { slots: String(r.slots), value: (r.slots === 1) ? 'yes' : 'no' }) : r.why; }, 200);
}
function draw(el) {
  const s = st(el), held = el.contains(doc.activeElement) && doc.activeElement.dataset.k;
  s.bar.replaceChildren(...[s.fixed ? null : h('button.p-btn.active.t-blue', { 'data-k': 'add', disabled: patchOf(el).slots.length >= 16, title: patchOf(el).slots.length >= 16 ? S88L10n.t('ui-net-a-patch-holds-16-units-title') : S88L10n.t('ui-net-add-a-unit-title'), onclick: () => { s.adding = true; hand(el); const f = s.side.querySelector('input'); if (f) f.focus(); } }, art('plus', 14), 'UNIT'), ...cubeBar(el)].flat().filter(Boolean));
  if (s.map._kit) K.update(s.map, picture(el)); else K.mount(s.map, picture(el)); hand(el); for (const g of s.bar.querySelectorAll('.k-rove')) K.rove(g);
  if (held && !el.contains(doc.activeElement)) { const b = el.querySelector('[data-k="' + CSS.escape(held) + '"]'); if (b) b.focus({ preventScroll: true }); }
}
const SOURCE = { el: null };
if (K.picker) K.picker.source('net-units', {
  items: () => (SOURCE.el ? [...st(SOURCE.el).units.values()] : []).map(u => ({ id: u.name, label: nice(u.name.replace(/^[A-Z0-9]+:/, '').toLowerCase()), group: FAMILY(u), line: u.tip, words: u.name, art: iconOf(u), u })),
  facts: it => [['Inputs', String((it.u.in || []).length)], ['Joints', (it.u.port || []).map(p => nice(p.name)).join(', ') || 'none'], ['Cost', it.u.slots + (it.u.slots === 1 ? ' slot' : ' slots')]],
  pick: it => { if (SOURCE.el && SOURCE.el._n) add(SOURCE.el, it.id); },
});
const take = (el, spec) => Object.assign(st(el), { net: copy(spec.net || { v: 2, slots: [] }), units: new Map((spec.units || []).map(u => [u.name, u])), check: spec.check, on: spec.on, fixed: !!spec.fixed });
K.define('net', {
  mount(el, spec) {
    el.classList.add('kn'); el._n = { corner: 0, part: '', join: '', wait: null, adding: false, at: new Map(), asked: 0, timer: 0 }; take(el, spec);
    const s = st(el); s.bar = h('div.kn-bar', { role: 'group', 'aria-label': S88L10n.t('ui-net-patch-spoken') }); s.map = h('div.kn-map'); s.side = h('section.kn-side', { 'aria-label': S88L10n.t('ui-net-in-hand-spoken') }); s.say = h('div.kn-say', { role: 'status' });
    el.replaceChildren(s.bar, s.map, s.side, s.say); draw(el); ask(el);
  },
  update(el, spec) { const mine = st(el).net, was = JSON.stringify(mine); take(el, spec); if (JSON.stringify(st(el).net) === was) st(el).net = mine; else { const p = patchOf(el), s = st(el); if (s.part && s.part !== 'note' && !p.slots[+s.part.slice(1)]) s.part = ''; draw(el); ask(el); } }, // (its own change coming back changes nothing: the controls on the page hold the net they were drawn from)
  drop(el) { clearTimeout(st(el).timer); if (st(el).map._kit && st(el).map._kit.drop) st(el).map._kit.drop(st(el).map); el._n = null; },
});
root.S88Net = { find, fits };
})(window);
