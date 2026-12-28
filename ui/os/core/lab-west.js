// The West Distributor, as the labs' store has it (lab-store.js): its settings by name and what can be done to it, over the state of
// ui/west-distributor-dsp.js. Names: mix2.3 channel 2's third input, mute2.3 it muted, level2 the channel into the distributor,
// pin2.c how much of it always goes to output C, vs2.c the knob C over dial 2, compass2.x where dial 2 stands, rate2 its turns a second.
// A lead takes one of the 20 voltages (1a to 4e: dial, output) to a place in the distributor (3c) or an input of the mixer (mix2.3).
// Its rack on a track (ui/spl/racks/west-distributor.spl) has a place for all of it and follows it: params, cables, tank. The power, and where the
// dials have turned to, are the player's (rack-player.js) and the page's: they are not kept. ui/os/app/lab-west.js makes the commands;
// the page (ui/west-distributor.js) and the plug-in's page run the same.
(function (/** @type {any} */ root) {
'use strict';
const D = root.S88WestDistributorDsp, Store = root.S88LabStore; if (!D || !Store) return;
const range = (/** @type {number} */ n, /** @type {(i: number) => any} */ f) => Array.from({ length: n }, (_, i) => f(i)), CH = range(4, i => i), OUT = ['a', 'b', 'c', 'd', 'e'], clamp = (/** @type {any} */ v, /** @type {number} */ lo, /** @type {number} */ hi, /** @type {number} */ d) => (typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, v)) : typeof v === 'boolean' ? +v : d);
const pct = (/** @type {number} */ v) => Math.round(v * 100) + '%', readPct = (/** @type {string} */ t) => { const n = parseFloat(t); return isNaN(n) ? null : /%/.test(t) || n > 1 ? n / 100 : n; };
const knob = (/** @type {(string | number)[]} */ path, /** @type {string} */ name, /** @type {number} */ def) => ({ path, name, lo: 0, hi: 1, step: 0.01, def, show: pct, read: readPct });
const flag = (/** @type {(string | number)[]} */ path, /** @type {string} */ name, /** @type {number} */ def) => ({ path, name, lo: 0, hi: 1, step: 1, int: true, def, show: (/** @type {number} */ v) => (v ? 'ON' : 'OFF') });
const FIRST = D.PRESETS.sf1966, SCALES = Object.keys(D.SCALES);
/** a setting by its name @param {any} _ @param {string} id */
function setting(_, id) {
  if (id === 'master') return knob(['master'], 'MASTER', FIRST.master); if (id === 'spring') return knob(['spring'], 'SPRING', FIRST.spring);
  if (id === 'orbit') return flag(['running'], 'ORBITS', 1); if (id === 'scale') return { path: ['scale'], name: 'SCALE', names: SCALES };
  if (id === 'root') return { path: ['rootMidi'], name: 'NOTE', lo: 24, hi: 72, step: 1, int: true, def: FIRST.rootMidi, show: (/** @type {number} */ v) => 'C C#D D#E F F#G G#A A#B '.slice(v % 12 * 2, v % 12 * 2 + 2).trim() + (Math.floor(v / 12) - 1) };
  const m = /^(mix|mute|level|pin|vs|compass|rate)([1-4])(?:\.([a-e1-3xy]))?$/.exec(id); if (!m) return null; const c = +m[2] - 1, k = m[3], ch = 'CHANNEL ' + m[2] + ' ', o = k ? OUT.indexOf(k) : -1, n = k ? '123'.indexOf(k) : -1;
  if (m[1] === 'level' && !k) return knob(['distLevel', c], ch + 'LEVEL', FIRST.distLevel[c]);
  if (m[1] === 'rate' && !k) return { path: ['rates', c], name: 'DIAL ' + m[2] + ' RATE', lo: 0, hi: 1, step: 0.01, def: FIRST.rates[c], show: (/** @type {number} */ v) => v.toFixed(2) + ' Hz' };
  if (m[1] === 'mix' && n >= 0) return knob(['mixer', c, n], ch + D.CHANNELS[c].inputs[n], FIRST.mixer[c][n]);
  if (m[1] === 'mute' && n >= 0) return flag(['inputMute', c, n], ch + D.CHANNELS[c].inputs[n] + ' MUTE', 0);
  if (m[1] === 'pin' && o >= 0) return knob(['matrixBias', c, o], ch + 'TO ' + k.toUpperCase(), FIRST.matrixBias[c][o]);
  if (m[1] === 'vs' && o >= 0) return knob(['vsKnobs', c, o], 'DIAL ' + m[2] + ' ' + k.toUpperCase(), FIRST.vsKnobs[c][o]);
  if (m[1] === 'compass' && (k === 'x' || k === 'y')) return { path: ['compass', c, k], name: 'DIAL ' + m[2] + ' ' + (k === 'x' ? 'ACROSS' : 'DOWN'), lo: -1, hi: 1, step: 0.01, def: 0, show: (/** @type {number} */ v) => v.toFixed(2) };
  return null;
}
const KEYS = ['master', 'spring', 'scale', 'root', 'orbit', ...CH.flatMap(c => ['level' + (c + 1), 'rate' + (c + 1), ...['1', '2', '3'].flatMap(k => ['mix' + (c + 1) + '.' + k, 'mute' + (c + 1) + '.' + k]), ...OUT.flatMap(k => ['pin' + (c + 1) + '.' + k, 'vs' + (c + 1) + '.' + k]), 'compass' + (c + 1) + '.x', 'compass' + (c + 1) + '.y'])];
/** a voltage by its name (2c), and a place a lead can go (3a, mix2.3) */
const from = (/** @type {any} */ t) => { const m = /^([1-4])([a-e])$/i.exec(String(t || '').trim()); return m && { ch: +m[1] - 1, out: OUT.indexOf(m[2].toLowerCase()) }; };
const to = (/** @type {any} */ t) => { const m = /^mix([1-4])\.([1-3])$/i.exec(String(t || '').trim()), d = from(t); return m ? { kind: 'mix', ch: +m[1] - 1, idx: +m[2] - 1 } : d ? { kind: 'dist', ch: d.ch, idx: d.out } : null; };
const fromName = (/** @type {any} */ l) => (l.fromCh + 1) + OUT[l.fromOut], toName = (/** @type {any} */ l) => (l.toKind === 'mix' ? 'mix' + (l.toCh + 1) + '.' + (l.toIdx + 1) : (l.toCh + 1) + OUT[l.toIdx]);
/** the state whole and in range (a plug-in's, with what it says of power, is left without it) */
function read(/** @type {any} */ o) {
  const s = D.createState((o || {}).preset); delete s.power; if (!o) return whole(s);
  for (const k of KEYS) { const x = setting(s, k), v = /** @type {any} */ (x) && Store.at(o, /** @type {any} */ (x).path); if (x && v !== undefined) { const q = /** @type {any} */ (x), g = Store.at(s, q.path.slice(0, -1)), key = q.path[q.path.length - 1]; g[key] = q.names ? (q.names.includes(v) ? v : g[key]) : clamp(v, q.lo, q.hi, +g[key]); } }
  for (const l of Array.isArray(o.leads) ? o.leads : []) if (l && from(fromName(l)) && to(toName(l))) D.repatchLead(s, l.fromCh, l.fromOut, l.toKind === 'mix' ? 'mix' : 'dist', l.toCh, l.toIdx);
  return whole(s);
}
const whole = (/** @type {any} */ s) => { s.running = s.running ? 1 : 0; s.inputMute = s.inputMute.map((/** @type {any[]} */ r) => r.map(v => (v ? 1 : 0))); return JSON.parse(JSON.stringify(s)); };
const lead = (/** @type {any} */ s, /** @type {any} */ f) => s.leads.find((/** @type {any} */ l) => l.fromCh === f.ch && l.fromOut === f.out);
/** @type {Record<string, (s: any, a: any) => any>} */
const acts = {
  /** one of the patches: the knobs, the pins, the scale and the note; the leads and the dials stay where they are */
  use: (s, a) => { const p = /** @type {any[]} */ (Object.values(D.PRESETS)).find(x => x.id === a.value || x.name === String(a.value).toUpperCase()); if (!p) return S88L10n.t('ui-lab-west-there-is-no-patch-called-value-notice', { value: String(a.value) }); D.applyPreset(s, p.id); },
  lead: (s, a) => { const f = from(a.from), t = to(a.to); if (!f) return 'A lead starts at a voltage, 1a to 4e'; if (!t) return 'A lead goes to the distributor, 1a to 4e, or the mixer, mix1.1 to mix4.3'; D.repatchLead(s, f.ch, f.out, t.kind, t.ch, t.idx); },
  resetLeads: s => { D.resetLeads(s); },
  /** a pin of the distributor pressed: a little, a lot, or out */
  pin: (s, a) => { const f = from(a.to); if (!f) return S88L10n.t('ui-lab-west-the-distributor-has-pins-1a-to-notice'); D.toggleMatrixPin(s, f.ch, f.out); },
};
function rest(/** @type {any} */ was, /** @type {any} */ is) {
  /** @type {[string, any][]} */ const out = []; if (was.preset !== is.preset) out.push(['use', { value: is.preset }]);
  for (const l of is.leads) { const w = lead(was, { ch: l.fromCh, out: l.fromOut }); if (!w || toName(w) !== toName(l)) out.push(['lead', { from: fromName(l), to: toName(l) }]); } return out;
}
// ---------------------------------------------------------------- its rack
const RACK = 'WEST DISTRIBUTOR', R = () => root.S88Racks;
const TRIM = [[1, 0.8, 0.6], [1, 0.8, 1], [1.6, 1, 0.6], [2, 0.8, 0.7]]; // the twelve sources made as loud as one another
/** all the state as the rack has it: [node, param, value]. A dial's hand is an angle and how far out it is; standing still it is only that,
 * turning it goes on from there. Its gate falls over each quarter turn */
const params = (/** @type {any} */ s) => /** @type {[string, string, number][]} */ ([
  ['distributor.master', 'v', s.master],
  ...CH.flatMap(c => {
    const d = 'dial' + (c + 1) + '.', rate = s.running && s.rates[c] > 0.005 ? s.rates[c] : 0, low = !rate ? 0.65 : c === 2 ? 0.08 : 0.22, scale = D.SCALES[s.scale] || D.SCALES.PENT, { x, y } = s.compass[c];
    return [
      ['distributor.level' + (c + 1), 'amt', s.distLevel[c]], [d + 'speed', 'hz', rate], [d + 'on', 'amt', rate ? 1 : 0], [d + 'from', 'v', ((Math.atan2(y, x) / (2 * Math.PI)) + 1) % 1], [d + 'far', 'v', Math.min(1, Math.hypot(x, y))],
      [d + 'hit', 'amt', rate ? 1 - low : 0], [d + 'floor', 'v', low], ...range(4, q => [d + 'notes', 'v' + (q + 1), D.CHANNELS[c].baseOct + (s.rootMidi - 48 + scale[(q + c * 2) % scale.length]) / 12]),
      // (the third of the first channel is no sound but how far its pitch is shaken. The middle's voltage does not turn: it is worked out here)
      ...range(3, k => [c === 0 && k === 2 ? 'generators.shake' : 'mixer.m' + (c + 1) + (k + 1), 'amt', s.inputMute[c][k] ? 0 : s.mixer[c][k] * TRIM[c][k]]), ...range(5, k => ['distributor.pin' + (c + 1) + OUT[k].toUpperCase(), 'b', s.matrixBias[c][k]]),
      ...range(4, k => [d + 'k' + OUT[k].toUpperCase(), 'amt', s.vsKnobs[c][k]]), [d + 'vE', 'v', s.vsKnobs[c][4] * Math.max(0, 1 - 1.18 * (x * x + y * y))],
    ];
  }),
]);
/** the 20 leads as cables of a graph: each voltage to the pin or the mixer's channel it is taken to, where several add up */
const cables = (/** @type {any} */ g, /** @type {any} */ s) => {
  g.wires = g.wires.filter((/** @type {any} */ w) => !(/^dial\d\.v[A-E]$/.test(w.from) && /^(distributor\.pin|mixer\.open)/.test(w.to)));
  for (const l of s.leads) R().wire(g, root.S88Micro.NODES, { from: 'dial' + (l.fromCh + 1) + '.v' + OUT[l.fromOut].toUpperCase(), out: 0, to: l.toKind === 'mix' ? 'mixer.open' + (l.toCh + 1) : 'distributor.pin' + (l.toCh + 1) + OUT[l.toIdx].toUpperCase(), in: 0, add: true });
};
/** its parts set to the state (only what differs from WAS, where there is one) */
const parts = (/** @type {any} */ g, /** @type {any} */ s, /** @type {any} */ was) => { const old = was && params(was), led = !was || !Store.same(was.leads, s.leads); let n = led ? 1 : 0; if (led) cables(g, s); params(s).forEach(([id, name, value], i) => { if (old && old[i][2] === value) return; ++n; R().param(g, root.S88Micro.NODES, { id, name, value }); }); return n; };
/** the whole instrument of graph G that is this one ({ node, name }: os/core/rack-whole.js), or null: its parts and its tank are inside it */
const unit = (/** @type {any} */ g) => (root.S88Wholes ? root.S88Wholes.list(g) : []).find((/** @type {any} */ x) => x.whole.lab === 'west') || null;
const wet = (/** @type {any} */ s) => Math.round(s.spring * 70);
/** the whole instrument N, a MODEL, set to the state: its parts, its tank, and what its face says */
const set = (/** @type {any} */ n, /** @type {any} */ s, /** @type {any} */ was) => { parts(n.inner, s, was); for (const x of n.fx || []) if (x.type === 'SPRING') x.mix = wet(s); n.sheet = read(s); };
/** a graph of the rack set to the state, whole or taken apart */
const dial = (/** @type {any} */ g, /** @type {any} */ s, /** @type {any} */ was) => { const x = unit(g); if (!x) return parts(g, s, was); set(x.node, s, was); return 1; };
/** the state of the face of X ({ node }): as it was last left, and what has been turned at the parts since read off them */
const faceOf = (/** @type {any} */ x) => {
  const s = read(x.node.sheet), by = new Map(x.node.inner.nodes.map((/** @type {any} */ n) => [n.id, n])), at = (/** @type {string} */ id, /** @type {string} */ name) => { const n = by.get(id); return n && n.p && typeof n.p[name] === 'number' ? n.p[name] : null; };
  const back = /** @type {[RegExp, (m: RegExpExecArray, v: number) => void][]} */ ([
    [/^distributor\.master\/v$/, (_, v) => { s.master = v; }], [/^distributor\.level(\d)\/amt$/, (m, v) => { s.distLevel[+m[1] - 1] = v; }], [/^dial(\d)\.speed\/hz$/, (m, v) => { if (s.running) s.rates[+m[1] - 1] = v; }],
    [/^mixer\.m(\d)(\d)\/amt$/, (m, v) => { const c = +m[1] - 1, k = +m[2] - 1; s.mixer[c][k] = v / TRIM[c][k]; s.inputMute[c][k] = 0; }], [/^generators\.shake\/amt$/, (_, v) => { s.mixer[0][2] = v / TRIM[0][2]; s.inputMute[0][2] = 0; }],
    [/^distributor\.pin(\d)([A-E])\/b$/, (m, v) => { s.matrixBias[+m[1] - 1][OUT.indexOf(m[2].toLowerCase())] = v; }], [/^dial(\d)\.k([A-D])\/amt$/, (m, v) => { s.vsKnobs[+m[1] - 1][OUT.indexOf(m[2].toLowerCase())] = v; }],
    [/^dial(\d)\.(?:from|far)\/v$/, m => { const a = 2 * Math.PI * (at('dial' + m[1] + '.from', 'v') || 0), far = at('dial' + m[1] + '.far', 'v') || 0; s.compass[+m[1] - 1] = { x: far * Math.cos(a), y: far * Math.sin(a) }; }],
  ]);
  for (const [id, name, value] of params(s)) { const v = at(id, name); if (v == null || Math.abs(v - value) < 1e-6) continue; for (const [re, put] of back) { const m = re.exec(id + '/' + name); if (m) { put(m, v); break; } } }
  const tank = (x.node.fx || []).find((/** @type {any} */ q) => q.type === 'SPRING'); if (tank && tank.mix !== wet(s)) s.spring = tank.mix / 70; return s;
};
/** the controls SET of its face in a rack turned (rack.face): by their names, and a lead by the voltage it is from (lead2.c: 'mix4.1'). The ops */
const turned = (/** @type {any} */ song, /** @type {number} */ t, /** @type {any} */ at, /** @type {any} */ x, /** @type {any} */ controls, /** @type {boolean} */ quick) => {
  const was = faceOf(x), is = Store.clone(was);
  for (const [k, v] of Object.entries(controls || {})) {
    if (k === 'patch' || k === 'leads') { const no = k === 'patch' ? acts.use(is, { value: v }) : v === 'own' ? acts.resetLeads(is, {}) : S88L10n.t('ui-lab-west-the-leads-can-only-go-back-notice'); if (no) return { error: no, ops: [] }; continue; }
    const l = /^lead([1-4])\.([a-e])$/.exec(k); if (l) { const no = acts.lead(is, { from: l[1] + l[2], to: v }); if (no) return { error: no, ops: [] }; continue; }
    const q = /** @type {any} */ (setting(is, k)); if (!q) return { error: S88L10n.t('ui-lab-west-rack-has-no-k-error', { RACK: String(RACK), k: String(k) }), ops: [] }; const i = q.path.length - 1, to = Store.at(is, q.path.slice(0, -1)), n = clamp(v, q.lo, q.hi, NaN);
    if (q.names ? !q.names.includes(v) : isNaN(n)) return { error: S88L10n.t('ui-lab-west-name-is-not-v-error', { name: String(q.name), v: String(v) }), ops: [] }; to[q.path[i]] = q.names ? v : q.int ? Math.round(n) : n;
  }
  const g = Store.clone(song.micro[at.design].graph); set(root.S88Wholes.at(g, x.name).node, is, was); const r = R().editOps(song, at, g, { gain: true, quick }); return { error: r.error || '', ops: r.error ? [] : r.ops };
};
/** what its page has beside the drawing, for its menu in a rack (os/core/rack-whole.js, menu) @param {any} x */
const menu = x => { const s = faceOf(x); return [
  { key: 'patch', say: 'rack-whole-patch', value: s.preset, choices: Object.values(D.PRESETS).map((/** @type {any} */ p) => [p.id, p.name]) },
  { key: 'scale', say: 'rack-whole-scale', value: s.scale, choices: SCALES.map(n => [n, n]) }, { key: 'leads', say: 'rack-whole-leads', set: 'own' }]; };
/** its tank on the track, where it is not whole: how much of it is heard */
const tank = (/** @type {any} */ song, /** @type {number} */ t, /** @type {any} */ s) => { const at = R().rackAt(song, t); if (at && unit(song.micro[at.design].graph)) return []; const i = ((song.tracks[t] || {}).inserts || []).findIndex((/** @type {any} */ x) => x && x.type === 'SPRING'); return i < 0 ? [] : [root.S88Ops.set(['tracks', t, 'inserts', i, 'mix'], wet(s))]; };
/** what the lab changed from WAS to IS, on a face that stands at NOW: its own hand turned the rest */
const moved = (/** @type {any} */ was, /** @type {any} */ is, /** @type {any} */ now) => {
  const to = Store.clone(now); to.preset = is.preset; if (!Store.same(was.leads, is.leads)) to.leads = Store.clone(is.leads);
  for (const k of KEYS) { const { path } = /** @type {any} */ (setting(is, k)), v = Store.at(is, path); if (v !== Store.at(was, path)) Store.at(to, path.slice(0, -1))[path[path.length - 1]] = v; } return to;
};
/** the track its rack plays on, or -1 */
const track = (song = root.S88 && root.S88.song) => (song && R() ? song.tracks.findIndex((/** @type {any} */ _, /** @type {number} */ t) => { const at = R().rackAt(song, t); if (!at) return false; const g = song.micro[at.design].graph; return !!unit(g) || g.nodes.some((/** @type {any} */ n) => n.mod === 'DISTRIBUTOR') && song.micro[at.design].name.startsWith(RACK); }) : -1);
/** the rack moved with the lab: ops @param {any} was @param {any} is @param {any} [song] */
const follow = (was, is, song = root.S88 && root.S88.song) => { const t = track(song); if (t < 0) return []; const at = R().rackAt(song, t), g = Store.clone(song.micro[at.design].graph), x = unit(g), ops = was.spring === is.spring ? [] : tank(song, t, is); if (x) { const now = faceOf(x); set(x.node, moved(was, is, now), now); } return x || parts(g, is, was) ? ops.concat(R().editOps(song, at, g, { gain: true, quick: true }).ops) : ops; };
Store.define({ id: 'west', title: S88L10n.t('ui-lab-west-west-distributor-title'), fresh: () => read(null), read, setting, keys: () => KEYS, acts, rest, follow });
root.S88WestLab = { dial, track, tank, unit, faceOf, turned, menu, /** a whole one as it ships: its parts as its face says, @param {any} n */ ship: n => set(n, read(null), null), RACK, fromName, toName };
})(typeof window !== 'undefined' ? window : globalThis);
