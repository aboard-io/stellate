// The West Distributor, as the labs' store has it (lab-store.js): its settings by name and what can be done to it, over the state of
// ui/west-distributor-dsp.js. Names: mix2.3 channel 2's third input, mute2.3 it muted, level2 the channel into the distributor,
// pin2.c how much of it always goes to output C, vs2.c the knob C over dial 2, compass2.x where dial 2 stands, rate2 its turns a second.
// A lead takes one of the 20 voltages (1a to 4e: dial, output) to a place in the distributor (3c) or an input of the mixer (mix2.3).
// Its rack on a track (ui/spl/racks/west-distributor.spl) has a place for all of it and follows it: params, cables, tank. The power, and where the
// dials have turned to, are the player's (rack-player.js) and the page's: they are not kept. ui/os/app/lab-west.js makes the commands;
// the page (ui/west-distributor.js) and the plug-in's page run the same.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
/** @param {unknown} v @returns {v is WestDspApi} */
const isWestDsp = v => !!v && typeof v === 'object' && 'PRESETS' in v && 'createState' in v;
/** @type {unknown} */
const rawD = Reflect.get(root, 'S88WestDistributorDsp');
const Store = root.S88LabStore;
if (!isWestDsp(rawD) || !Store) return;
const D = rawD;
/** @param {unknown} v @returns {v is object} */
const isObj = v => !!v && typeof v === 'object';
/** @template T @param {number} n @param {(i: number) => T} f @returns {T[]} */
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const CH = range(4, i => i), OUT = ['a', 'b', 'c', 'd', 'e'];
const clamp = (/** @type {unknown} */ v, /** @type {number} */ lo, /** @type {number} */ hi, /** @type {number} */ d) => (typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, v)) : typeof v === 'boolean' ? +v : d);
const pct = (/** @type {number} */ v) => Math.round(v * 100) + '%';
const readPct = (/** @type {string} */ t) => { const n = parseFloat(t); return isNaN(n) ? null : /%/.test(t) || n > 1 ? n / 100 : n; };
/** @param {(string | number)[]} path @param {string} name @param {number} def @returns {LabSettingDef<WestState>} */
const knob = (path, name, def) => ({ path, name, lo: 0, hi: 1, step: 0.01, def, show: pct, read: readPct });
/** @param {(string | number)[]} path @param {string} name @param {number} def @returns {LabSettingDef<WestState>} */
const flag = (path, name, def) => ({ path, name, lo: 0, hi: 1, step: 1, int: true, def, show: v => (v ? 'ON' : 'OFF') });
const FIRST = D.PRESETS.sf1966, SCALES = Object.keys(D.SCALES);
/** a setting by its name @param {WestState} _ @param {string} id @returns {LabSettingDef<WestState> | null} */
function setting(_, id) {
  if (id === 'master') return knob(['master'], 'MASTER', FIRST.master);
  if (id === 'spring') return knob(['spring'], 'SPRING', FIRST.spring);
  if (id === 'orbit') return flag(['running'], 'ORBITS', 1);
  if (id === 'scale') return { path: ['scale'], name: 'SCALE', names: SCALES };
  if (id === 'root') return { path: ['rootMidi'], name: 'NOTE', lo: 24, hi: 72, step: 1, int: true, def: FIRST.rootMidi, show: v => 'C C#D D#E F F#G G#A A#B '.slice(v % 12 * 2, v % 12 * 2 + 2).trim() + (Math.floor(v / 12) - 1) };
  const m = /^(mix|mute|level|pin|vs|compass|rate)([1-4])(?:\.([a-e1-3xy]))?$/.exec(id);
  if (!m || !m[1] || !m[2]) return null;
  const c = +m[2] - 1, k = m[3], ch = 'CHANNEL ' + m[2] + ' ', o = k ? OUT.indexOf(k) : -1, n = k ? '123'.indexOf(k) : -1;
  const chInfo = D.CHANNELS[c], inpName = n >= 0 ? (chInfo?.inputs[n] ?? '') : '';
  if (m[1] === 'level' && !k) return knob(['distLevel', c], ch + 'LEVEL', FIRST.distLevel[c] ?? 0);
  if (m[1] === 'rate' && !k) return { path: ['rates', c], name: 'DIAL ' + m[2] + ' RATE', lo: 0, hi: 1, step: 0.01, def: FIRST.rates[c] ?? 0, show: v => v.toFixed(2) + ' Hz' };
  if (m[1] === 'mix' && n >= 0) return knob(['mixer', c, n], ch + inpName, FIRST.mixer[c]?.[n] ?? 0);
  if (m[1] === 'mute' && n >= 0) return flag(['inputMute', c, n], ch + inpName + ' MUTE', 0);
  if (m[1] === 'pin' && o >= 0 && k) return knob(['matrixBias', c, o], ch + 'TO ' + k.toUpperCase(), FIRST.matrixBias[c]?.[o] ?? 0);
  if (m[1] === 'vs' && o >= 0 && k) return knob(['vsKnobs', c, o], 'DIAL ' + m[2] + ' ' + k.toUpperCase(), FIRST.vsKnobs[c]?.[o] ?? 0);
  if (m[1] === 'compass' && (k === 'x' || k === 'y')) return { path: ['compass', c, k], name: 'DIAL ' + m[2] + ' ' + (k === 'x' ? 'ACROSS' : 'DOWN'), lo: -1, hi: 1, step: 0.01, def: 0, show: v => v.toFixed(2) };
  return null;
}
const KEYS = ['master', 'spring', 'scale', 'root', 'orbit', ...CH.flatMap(c => ['level' + (c + 1), 'rate' + (c + 1), ...['1', '2', '3'].flatMap(k => ['mix' + (c + 1) + '.' + k, 'mute' + (c + 1) + '.' + k]), ...OUT.flatMap(k => ['pin' + (c + 1) + '.' + k, 'vs' + (c + 1) + '.' + k]), 'compass' + (c + 1) + '.x', 'compass' + (c + 1) + '.y'])];
/** a voltage by its name (2c), and a place a lead can go (3a, mix2.3) */
const from = (/** @type {unknown} */ t) => { const m = /^([1-4])([a-e])$/i.exec(String(t || '').trim()); return m && m[1] && m[2] ? { ch: +m[1] - 1, out: OUT.indexOf(m[2].toLowerCase()) } : null; };
/** @param {unknown} t @returns {{ kind: 'mix' | 'dist', ch: number, idx: number } | null} */
const to = t => { const m = /^mix([1-4])\.([1-3])$/i.exec(String(t || '').trim()), d = from(t); return m && m[1] && m[2] ? { kind: 'mix', ch: +m[1] - 1, idx: +m[2] - 1 } : d ? { kind: 'dist', ch: d.ch, idx: d.out } : null; };
const leadName = (/** @type {number} */ ch, /** @type {string | undefined} */ name) => name === undefined ? NaN : (ch + 1) + name;
const fromName = (/** @type {WestLead} */ l) => leadName(l.fromCh, OUT[l.fromOut]);
const toName = (/** @type {WestLead} */ l) => (l.toKind === 'mix' ? 'mix' + (l.toCh + 1) + '.' + (l.toIdx + 1) : leadName(l.toCh, OUT[l.toIdx]));
/** @param {WestState} s @returns {WestState} */
const whole = s => { s.running = s.running ? 1 : 0; s.inputMute = s.inputMute.map(r => r.map(v => (v ? 1 : 0))); return JSON.parse(JSON.stringify(s)); };
/** @param {unknown} v @returns {v is WestLead} */
const isLead = v => isObj(v) && typeof Reflect.get(v, 'fromCh') === 'number' && typeof Reflect.get(v, 'fromOut') === 'number' && typeof Reflect.get(v, 'toCh') === 'number' && typeof Reflect.get(v, 'toIdx') === 'number';
/** the state whole and in range (a plug-in's, with what it says of power, is left without it) @param {unknown} o @returns {WestState} */
function read(o) {
  const preset = isObj(o) ? Reflect.get(o, 'preset') : undefined;
  const s = D.createState(typeof preset === 'string' ? preset : undefined);
  delete s.power;
  if (!isObj(o)) return whole(s);
  for (const k of KEYS) {
    const x = setting(s, k), v = x ? Store.at(o, x.path) : undefined;
    if (x && v !== undefined) {
      const g = Store.at(s, x.path.slice(0, -1)), key = x.path[x.path.length - 1];
      if (isObj(g) && key !== undefined) {
        const cur = Reflect.get(g, key);
        if (x.names) { if (typeof v === 'string' && x.names.includes(v)) Reflect.set(g, key, v); }
        else Reflect.set(g, key, clamp(v, x.lo ?? 0, x.hi ?? 1, Number(cur)));
      }
    }
  }
  const leads = Reflect.get(o, 'leads');
  for (const l of Array.isArray(leads) ? leads : []) if (isLead(l) && from(fromName(l)) && to(toName(l))) D.repatchLead(s, l.fromCh, l.fromOut, l.toKind === 'mix' ? 'mix' : 'dist', l.toCh, l.toIdx);
  return whole(s);
}
const lead = (/** @type {WestState} */ s, /** @type {{ ch: number, out: number }} */ f) => s.leads.find(l => l.fromCh === f.ch && l.fromOut === f.out);
/** @typedef {{ value?: unknown, from?: unknown, to?: unknown }} WestActArgs */
/** @type {Record<string, (s: WestState, a: WestActArgs) => string | undefined | void>} */
const acts = {
  /** one of the patches: the knobs, the pins, the scale and the note; the leads and the dials stay where they are */
  use: (s, a) => { const p = Object.values(D.PRESETS).find(x => x.id === a.value || x.name === String(a.value).toUpperCase()); if (!p) return 'There is no patch called ' + a.value; D.applyPreset(s, p.id); return; },
  lead: (s, a) => { const f = from(a.from), t = to(a.to); if (!f) return 'A lead starts at a voltage, 1a to 4e'; if (!t) return 'A lead goes to the distributor, 1a to 4e, or the mixer, mix1.1 to mix4.3'; D.repatchLead(s, f.ch, f.out, t.kind, t.ch, t.idx); return; },
  resetLeads: s => { D.resetLeads(s); },
  /** a pin of the distributor pressed: a little, a lot, or out */
  pin: (s, a) => { const f = from(a.to); if (!f) return 'The distributor has pins 1a to 4e'; D.toggleMatrixPin(s, f.ch, f.out); return; },
};
/** @param {WestState} was @param {WestState} is @returns {[string, object][]} */
function rest(was, is) {
  /** @type {[string, object][]} */
  const out = [];
  if (was.preset !== is.preset) out.push(['use', { value: is.preset }]);
  for (const l of is.leads) { const w = lead(was, { ch: l.fromCh, out: l.fromOut }); if (!w || toName(w) !== toName(l)) out.push(['lead', { from: fromName(l), to: toName(l) }]); }
  return out;
}
// ---------------------------------------------------------------- its rack
const RACK = 'WEST DISTRIBUTOR', R = () => root.S88Racks;
const TRIM = [[1, 0.8, 0.6], [1, 0.8, 1], [1.6, 1, 0.6], [2, 0.8, 0.7]]; // the twelve sources made as loud as one another
/** @param {string} a @param {string} b @param {number} v @returns {[string, string, number]} */
const row = (a, b, v) => [a, b, v];
/** all the state as the rack has it: [node, param, value]. A dial's hand is an angle and how far out it is; standing still it is only that,
 * turning it goes on from there. Its gate falls over each quarter turn @param {WestState} s @returns {[string, string, number][]} */
const params = s => [
  row('distributor.master', 'v', s.master),
  ...CH.flatMap(c => {
    const d = 'dial' + (c + 1) + '.', rawRate = s.rates[c] ?? 0, rate = s.running && rawRate > 0.005 ? rawRate : 0;
    const low = !rate ? 0.65 : c === 2 ? 0.08 : 0.22, scale = D.SCALES[s.scale] || D.SCALES.PENT || [0];
    const comp = s.compass[c] || { x: 0, y: 0 }, { x, y } = comp, baseOct = D.CHANNELS[c]?.baseOct ?? 0;
    const vs = s.vsKnobs[c] || [], bias = s.matrixBias[c] || [], mx = s.mixer[c] || [], mut = s.inputMute[c] || [], tr = TRIM[c] || [];
    return [
      row('distributor.level' + (c + 1), 'amt', s.distLevel[c] ?? 0), row(d + 'speed', 'hz', rate), row(d + 'on', 'amt', rate ? 1 : 0),
      row(d + 'from', 'v', ((Math.atan2(y, x) / (2 * Math.PI)) + 1) % 1), row(d + 'far', 'v', Math.min(1, Math.hypot(x, y))),
      row(d + 'hit', 'amt', rate ? 1 - low : 0), row(d + 'floor', 'v', low),
      ...range(4, q => row(d + 'notes', 'v' + (q + 1), baseOct + (s.rootMidi - 48 + (scale[(q + c * 2) % scale.length] ?? 0)) / 12)),
      // (the third of the first channel is no sound but how far its pitch is shaken. The middle's voltage does not turn: it is worked out here)
      ...range(3, k => row(c === 0 && k === 2 ? 'generators.shake' : 'mixer.m' + (c + 1) + (k + 1), 'amt', mut[k] ? 0 : (mx[k] ?? 0) * (tr[k] ?? 1))),
      ...range(5, k => row('distributor.pin' + (c + 1) + (OUT[k] ?? '').toUpperCase(), 'b', bias[k] ?? 0)),
      ...range(4, k => row(d + 'k' + (OUT[k] ?? '').toUpperCase(), 'amt', vs[k] ?? 0)),
      row(d + 'vE', 'v', (vs[4] ?? 0) * Math.max(0, 1 - 1.18 * (x * x + y * y))),
    ];
  }),
];
/** the 20 leads as cables of a graph: each voltage to the pin or the mixer's channel it is taken to, where several add up @param {MicroGraph} g @param {WestState} s */
const cables = (g, s) => {
  g.wires = g.wires.filter(w => !(/^dial\d\.v[A-E]$/.test(w.from) && /^(distributor\.pin|mixer\.open)/.test(w.to)));
  for (const l of s.leads) R().wire(g, root.S88Micro.NODES, { from: 'dial' + (l.fromCh + 1) + '.v' + (OUT[l.fromOut] ?? '').toUpperCase(), out: 0, to: l.toKind === 'mix' ? 'mixer.open' + (l.toCh + 1) : 'distributor.pin' + (l.toCh + 1) + (OUT[l.toIdx] ?? '').toUpperCase(), in: 0, add: true });
};
/** its parts set to the state (only what differs from WAS, where there is one) @param {MicroGraph} g @param {WestState} s @param {WestState | null | undefined} was */
const parts = (g, s, was) => {
  const old = was && params(was), led = !was || !Store.same(was.leads, s.leads);
  let n = led ? 1 : 0;
  if (led) cables(g, s);
  params(s).forEach(([id, name, value], i) => { if (old && old[i]?.[2] === value) return; ++n; R().param(g, root.S88Micro.NODES, { id, name, value }); });
  return n;
};
/** @typedef {{ inner: MicroGraph, fx?: Insert[], sheet?: unknown }} WholeWestNode */
/** @typedef {{ node: WholeWestNode, name: string, whole: { lab?: string } }} WholeWestEntry */
/** the whole instrument of graph G that is this one ({ node, name }: os/core/rack-whole.js), or null: its parts and its tank are inside it @param {MicroGraph} g @returns {WholeWestEntry | null} */
const unit = g => {
  /** @type {WholeWestEntry[]} */
  const list = root.S88Wholes ? root.S88Wholes.list(g) : [];
  return list.find(x => x.whole.lab === 'west') || null;
};
const SPRING = 55; // VerbLab SPACE
const wet = (/** @type {{ spring: number }} */ s) => Math.round(s.spring * 70);
/** Set the parts, tank and face of a whole instrument.
 * @param {WholeWestNode} n
 * @param {WestState} s
 * @param {WestState | null | undefined} was */
const set = (n, s, was) => {
  parts(n.inner, s, was);
  for (const x of n.fx || []) if (x.type === 'VERBLAB') { x.p[4] = SPRING; x.mix = wet(s); }
  n.sheet = read(s);
};
/** a graph of the rack set to the state, whole or taken apart @param {MicroGraph} g @param {WestState} s @param {WestState | null | undefined} [was] */
const dial = (g, s, was) => { const x = unit(g); if (!x) return parts(g, s, was); set(x.node, s, was); return 1; };
/** the state of the face of X ({ node }): as it was last left, and what has been turned at the parts since read off them @param {{ node: WholeWestNode }} x */
const faceOf = x => {
  const s = read(x.node.sheet), by = new Map(x.node.inner.nodes.map(n => [n.id, n]));
  const at = (/** @type {string} */ id, /** @type {string} */ name) => { const n = by.get(id), v = n?.p?.[name]; return typeof v === 'number' ? v : null; };
  /** @type {[RegExp, (m: RegExpExecArray, v: number) => void][]} */
  const back = [
    [/^distributor\.master\/v$/, (_, v) => { s.master = v; }],
    [/^distributor\.level(\d)\/amt$/, (m, v) => { if (m[1]) s.distLevel[+m[1] - 1] = v; }],
    [/^dial(\d)\.speed\/hz$/, (m, v) => { if (s.running && m[1]) s.rates[+m[1] - 1] = v; }],
    [/^mixer\.m(\d)(\d)\/amt$/, (m, v) => { if (!m[1] || !m[2]) return; const c = +m[1] - 1, k = +m[2] - 1, row = s.mixer[c], mut = s.inputMute[c], tr = TRIM[c]?.[k] ?? 1; if (row) row[k] = v / tr; if (mut) mut[k] = 0; }],
    [/^generators\.shake\/amt$/, (_, v) => { const row = s.mixer[0], mut = s.inputMute[0]; if (row) row[2] = v / (TRIM[0]?.[2] ?? 1); if (mut) mut[2] = 0; }],
    [/^distributor\.pin(\d)([A-E])\/b$/, (m, v) => { if (!m[1] || !m[2]) return; const row = s.matrixBias[+m[1] - 1]; if (row) row[OUT.indexOf(m[2].toLowerCase())] = v; }],
    [/^dial(\d)\.k([A-D])\/amt$/, (m, v) => { if (!m[1] || !m[2]) return; const row = s.vsKnobs[+m[1] - 1]; if (row) row[OUT.indexOf(m[2].toLowerCase())] = v; }],
    [/^dial(\d)\.(?:from|far)\/v$/, m => { if (!m[1]) return; const a = 2 * Math.PI * (at('dial' + m[1] + '.from', 'v') || 0), far = at('dial' + m[1] + '.far', 'v') || 0; s.compass[+m[1] - 1] = { x: far * Math.cos(a), y: far * Math.sin(a) }; }],
  ];
  for (const [id, name, value] of params(s)) { const v = at(id, name); if (v == null || Math.abs(v - value) < 1e-6) continue; for (const [re, put] of back) { const m = re.exec(id + '/' + name); if (m) { put(m, v); break; } } }
  const tank = (x.node.fx || []).find(q => q.type === 'VERBLAB'); if (tank && tank.mix !== wet(s)) s.spring = tank.mix / 70;
  return s;
};
/** the controls SET of its face in a rack turned (rack.face): by their names, and a lead by the voltage it is from (lead2.c: 'mix4.1'). The ops @param {Song} song @param {number} _t @param {{ design: number }} at @param {WholeWestEntry} x @param {object | null | undefined} controls @param {boolean} quick */
const turned = (song, _t, at, x, controls, quick) => {
  const was = faceOf(x), is = Store.clone(was);
  for (const [k, v] of Object.entries(controls || {})) {
    if (k === 'patch' || k === 'leads') {
      const no = k === 'patch' ? acts.use?.(is, { value: v }) : v === 'own' ? acts.resetLeads?.(is, {}) : 'The leads can only go back to their own';
      if (no) return { error: no, ops: [] };
      continue;
    }
    const l = /^lead([1-4])\.([a-e])$/.exec(k);
    if (l && l[1] && l[2]) { const no = acts.lead?.(is, { from: l[1] + l[2], to: v }); if (no) return { error: no, ops: [] }; continue; }
    const q = setting(is, k); if (!q) return { error: RACK + ' has no ' + k, ops: [] };
    const key = q.path[q.path.length - 1], target = Store.at(is, q.path.slice(0, -1)), n = clamp(v, q.lo ?? 0, q.hi ?? 1, NaN);
    if (q.names ? (typeof v !== 'string' || !q.names.includes(v)) : isNaN(n)) return { error: q.name + ' is not ' + v, ops: [] };
    if (isObj(target) && key !== undefined) Reflect.set(target, key, q.names ? v : q.int ? Math.round(n) : n);
  }
  const orig = song.micro?.[at.design]?.graph;
  if (!orig) return { error: RACK + ' has no graph', ops: [] };
  const g = Store.clone(orig), found = root.S88Wholes.at(g, x.name);
  if (!found?.node) return { error: RACK + ' is not in the rack', ops: [] };
  set(found.node, is, was);
  const r = R().editOps(song, at, g, { gain: true, quick });
  return { error: r.error || '', ops: r.error ? [] : r.ops };
};
/** what its page has beside the drawing, for its menu in a rack (os/core/rack-whole.js, menu) @param {{ node: WholeWestNode }} x */
const menu = x => {
  const s = faceOf(x);
  return [
    { key: 'patch', say: 'rack-whole-patch', value: s.preset, choices: Object.values(D.PRESETS).map(p => [p.id, p.name]) },
    { key: 'scale', say: 'rack-whole-scale', value: s.scale, choices: SCALES.map(n => [n, n]) },
    { key: 'leads', say: 'rack-whole-leads', set: 'own' },
  ];
};
/** A rack of parts uses the same spring tank on the track as the whole instrument.
 * @param {Song} song @param {number} t @param {{spring: number}} s */
const tank = (song, t, s) => {
  const at = R().rackAt(song, t), graph = at && song.micro?.[at.design]?.graph;
  if (graph && unit(graph)) return [];
  const i = (song.tracks[t]?.inserts || []).findIndex(x => x?.type === 'VERBLAB');
  return i < 0 ? [] : [
    root.S88Ops.set(['tracks', t, 'inserts', i, 'p', 4], SPRING),
    root.S88Ops.set(['tracks', t, 'inserts', i, 'mix'], wet(s)),
  ];
};
/** what the lab changed from WAS to IS, on a face that stands at NOW: its own hand turned the rest @param {WestState} was @param {WestState} is @param {WestState} now */
const moved = (was, is, now) => {
  const toState = Store.clone(now); toState.preset = is.preset;
  if (!Store.same(was.leads, is.leads)) toState.leads = Store.clone(is.leads);
  for (const k of KEYS) {
    const def = setting(is, k); if (!def) continue;
    const { path } = def, v = Store.at(is, path);
    if (v !== Store.at(was, path)) {
      const target = Store.at(toState, path.slice(0, -1)), key = path[path.length - 1];
      if (isObj(target) && key !== undefined) Reflect.set(target, key, v);
    }
  }
  return toState;
};
/** the track its rack plays on, or -1 @param {Song} [song] */
const track = (song = root.S88 && root.S88.song) => (song && R() ? song.tracks.findIndex((_, t) => {
  const at = R().rackAt(song, t); if (!at) return false;
  const m = song.micro?.[at.design]; if (!m?.graph) return false;
  return !!unit(m.graph) || m.graph.nodes.some(n => n.mod === 'DISTRIBUTOR') && m.name.startsWith(RACK);
}) : -1);
/** the rack moved with the lab: ops @param {WestState} was @param {WestState} is @param {Song} [song] @returns {Op[]} */
const follow = (was, is, song = root.S88 && root.S88.song) => {
  const t = track(song); if (t < 0) return [];
  const at = R().rackAt(song, t), orig = at && song.micro?.[at.design]?.graph;
  if (!at || !orig) return [];
  const g = Store.clone(orig), x = unit(g), ops = was.spring === is.spring ? [] : tank(song, t, is);
  if (x) { const now = faceOf(x); set(x.node, moved(was, is, now), now); }
  return x || parts(g, is, was) ? ops.concat(R().editOps(song, at, g, { gain: true, quick: true }).ops) : ops;
};
Store.define({ id: 'west', title: 'WEST DISTRIBUTOR', fresh: () => read(null), read, setting, keys: () => KEYS, acts, rest, follow });
const api = { dial, track, tank, unit, faceOf, turned, menu, ship: (/** @type {WholeWestNode} */ n) => set(n, read(null), null), RACK, fromName, toName };
/** @type {typeof globalThis & { S88WestLab?: typeof api }} */
const g = root;
g.S88WestLab = api;
})(typeof window !== 'undefined' ? window : globalThis);
