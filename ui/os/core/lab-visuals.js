// THE VISUAL LAB, as the labs' store has it (lab-store.js): one picture and what is done to it, in the order it is done. The state is a
// thing of the song's video as the video keeps it (ui/os/app/film-cut.js), so what is seen here is what is seen there:
//   thing: { kind, name, what it shows, fx: [the steps, each { type, amount, a?, b?, set?, seed, off?, moves?, with?, marks? }], moves? }
//   home: { i, id, sc, was } where it stands in the video: its scene and its id, that scene's own name (sc) and what the picture was there
//   (was: a sum), so that nothing else is ever written over (ui/os/app/lab-visuals.js, home); null when it has not been put there; to: the scene it goes to, from 1 (0: any)
// moves: what moves a setting (ui/new-school.js, mover), beside the settings of the step, or of the picture, that it is about.
// A setting is called by its step and its own name, "2.amount", counted from 1, or by its name alone where it is the picture's.
// The page is ui/visual-lab.js, the commands ui/os/app/lab-visuals.js. Defines window.S88VisualLab.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const Store = root.S88LabStore, msg = root.S88L10n?.t || ((/** @type {string} */ id) => id); if (!Store) return;
const MOST = 16, MARKS = 120, TOOLS = ['SCRATCH', 'INK', 'CARMINE', 'PUNCH'], KINDS = ['MOVING', 'CLIP', 'PHOTO', 'VSE', 'SCENE'], copy = Store.clone;
/** @typedef {{ id: string, label: string, choices?: string[], default: string | number, min: number, max: number, step?: number, unit?: string }} FxKnobDef */
/** @typedef {{ id: string, name: string, a?: string, b?: string, set: Record<string, number | string>, knobs?: FxKnobDef[] }} FxDef */
const Film = () => root.S88App?.film;
/** @param {string} type @returns {FxDef | null} */
const FX = type => {
  const film = Film(), fn = film && Reflect.get(film, 'fxOf');
  return typeof fn === 'function' ? fn.call(film, type) || null : null;
};
const Moving = () => root.S88MovingPictures, School = () => root.S88NewSchool;
/** @param {unknown} v @param {number} lo @param {number} hi @param {number} d */
const num = (v, lo, hi, d) => (typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);
/** where and when a thing stands in its scene: the video's business. All else is the picture, and the lab keeps all of it, also what it has no control for */
const PLACE = ['id', 'layer', 'visible', 'blend', 'react', 'fadeIn', 'fadeOut', 'wipeIn', 'ease', 'at', 'len', 'keys', 'start', 'end', 'patch'];
/** what else is said in o, beside what n has already @template {object} T @param {T} n @param {unknown} o @param {string[]} not @returns {T} */
const rest1 = (n, o, not) => {
  if (o && typeof o === 'object') {
    for (const [k, v] of Object.entries(o)) if (!(k in n) && !not.includes(k) && v != null) Reflect.set(n, k, copy(v));
  }
  return n;
};
/** @param {unknown} v @param {string} [d] */
const text = (v, d = '') => (typeof v === 'string' ? v : d);

// <spl visuals> made by tools/content.mjs from ui/spl/rooms/visuals.spl: change it there
/** @type {S88VisualPreset[]} */
const PRESETS = [
  { id: 'newsreel', get name() { return msg('visual-look-newsreel'); }, steps: [{ type: 'DITHER', amount: 22, a: 10, b: 0 }, { type: 'SCRATCH', amount: 85, set: { lines: 45, dust: 45 } }, { type: 'GATE', amount: 80, set: { rate: 14, weave: 45, flicker: 40, edge: 60 } }] },
  { id: 'exposure', get name() { return msg('visual-look-exposure'); }, steps: [{ type: 'STRIPS', amount: 80, set: { how: 'Double exposure', late: 2, across: 18, down: 0, size: 125 } }, { type: 'GATE', amount: 40, set: { rate: 18, weave: 25, flicker: 15, edge: 50 } }] },
  { id: 'slipping', get name() { return msg('visual-look-slipping'); }, steps: [{ type: 'SLIP', amount: 32, set: { every: 2, hold: 25 } }, { type: 'SCRATCH', amount: 60, set: { lines: 20, dust: 25 } }, { type: 'GATE', amount: 70, set: { rate: 12, weave: 70, flicker: 20, edge: 35 } }] },
  { id: 'burning', get name() { return msg('visual-look-burning'); }, steps: [{ type: 'BURN', amount: 18, set: { across: 62, down: 42 }, moves: { amount: { by: 'BAR', deep: 60 } } }, { type: 'SCRATCH', amount: 70, set: { lines: 15, dust: 60 } }, { type: 'GATE', amount: 55, set: { rate: 16, weave: 50, flicker: 55, edge: 45 } }] },
  { id: 'negative', get name() { return msg('visual-look-negative'); }, steps: [{ type: 'STRIPS', amount: 100, set: { how: 'Difference', late: 1, across: 0, down: 0, size: 100 } }, { type: 'SPLIT', amount: 25, a: 0, b: 40 }] },
  { id: 'torn', get name() { return msg('visual-look-torn'); }, steps: [{ type: 'TEAR', amount: 25, set: { how: 'Slide', rate: 10 }, moves: { amount: { by: 'BEAT', deep: 60 } } }, { type: 'SPLIT', amount: 30, a: 0, b: 10 }] },
  { id: 'frozen', get name() { return msg('visual-look-frozen'); }, steps: [{ type: 'FREEZE', amount: 60, set: { every: 2, astray: 35 } }, { type: 'STUCK', amount: 20, a: 55, b: 30 }] },
  { id: 'smeared', get name() { return msg('visual-look-smeared'); }, steps: [{ type: 'TEAR', amount: 70, set: { how: 'Smear', rate: 6 } }, { type: 'SMEAR', amount: 35, a: 25, b: 45 }] },
  { id: 'underwater', get name() { return msg('visual-look-underwater'); }, steps: [{ type: 'BEND', amount: 14, set: { way: 'Across', waves: 3, speed: 25 } }, { type: 'BEND', amount: 10, set: { way: 'Down', waves: 2, speed: 18 } }, { type: 'STRIPS', amount: 35, set: { how: 'Double exposure', late: 0.5 } }] },
  { id: 'tape', get name() { return msg('visual-look-tape'); }, steps: [{ type: 'TAPE', amount: 60, a: 45, b: 40 }, { type: 'BEND', amount: 3, set: { way: 'Across', waves: 14, speed: 70 }, moves: { amount: { by: 'LEVEL', deep: 25 } } }] },
  { id: 'lamp', get name() { return msg('visual-look-lamp'); }, picture: { pic: 'lava', palette: 'HEAT', speed: 35, slant: 30, bend: 30 }, steps: [{ type: 'BEND', amount: 12, set: { way: 'Down', waves: 1.5, speed: 20 } }, { type: 'GATE', amount: 50, set: { rate: 24, weave: 10, flicker: 10, edge: 70 } }] },
  { id: 'flower', get name() { return msg('visual-look-flower'); }, picture: { pic: 'bloom', palette: 'VAPOR', speed: 40, slant: 80, bend: 60 }, steps: [{ type: 'MIRROR', amount: 100, a: 45, b: 0 }, { type: 'TUNNEL', amount: 55, a: 30, b: 58 }, { type: 'SMEAR', amount: 30, a: 25, b: 45 }] },
  { id: 'phosphor', get name() { return msg('visual-look-phosphor'); }, picture: { pic: 'tunnel', palette: 'PHOSPHOR', speed: 45, slant: 40, bend: 70 }, steps: [{ type: 'STRIPS', amount: 60, set: { how: 'Add light', late: 0.5, size: 110 } }, { type: 'TEAR', amount: 10, set: { how: 'Slide', rate: 8 }, moves: { amount: { by: 'LEVEL', deep: 45 } } }] },
];
// </spl>

// ---------------------------------------------------------------- the state, whole
/** @param {unknown} o @returns {{ moves?: Record<string, VisualMover> }} */
const movers = o => { const m = School()?.movers?.(o) || {}; return Object.keys(m).length ? { moves: m } : {}; };
/** @param {unknown} v @returns {v is S88VisualMark} */
const hasMark = v => v !== null;
/** @param {unknown} m @returns {S88VisualMark | null} */
const mark = m => {
  if (typeof m !== 'object' || m === null) return null;
  const mx = Reflect.get(m, 'x'), my = Reflect.get(m, 'y'), tool = Reflect.get(m, 'tool');
  if (!Array.isArray(mx) || !Array.isArray(my) || typeof tool !== 'string' || !TOOLS.includes(tool)) return null;
  // (across and down belong together: a place with only one of them is none)
  /** @type {[number, number][]} */
  const l = [];
  for (let i = 0; i < mx.length && l.length < 200; i++) {
    const px = mx[i], py = my[i];
    if (typeof px === 'number' && Number.isFinite(px) && typeof py === 'number' && Number.isFinite(py)) l.push([px, py]);
  }
  const of = (/** @type {0 | 1} */ k) => l.map(p => num(p[k], 0, 100, 0));
  return l.length ? { tool, wide: num(Reflect.get(m, 'wide'), .5, 40, 2), at: num(Reflect.get(m, 'at'), 0, 1, 0), x: of(0), y: of(1) } : null;
};
/** a step with every knob it has, and where nothing was said what the video takes (ui/video-engine.js, fxCard and settled); one that nobody here knows (a library that has not come) as it is @param {unknown} raw @returns {S88VisualStep} */
const step = raw => {
  const f = typeof raw === 'object' && raw !== null ? raw : {};
  const type = text(Reflect.get(f, 'type'));
  const q = FX(type);
  if (!q) return Object.assign({ type }, copy(f));
  /** @type {S88VisualStep} */
  const n = { type: q.id, amount: num(Reflect.get(f, 'amount'), 0, 100, 50), seed: Math.round(num(Reflect.get(f, 'seed'), 1, 9999, 1)), drive: text(Reflect.get(f, 'drive'), 'HELD') };
  if (q.a) n.a = num(Reflect.get(f, 'a'), 0, 100, 50);
  if (q.b) n.b = num(Reflect.get(f, 'b'), 0, 100, 50);
  const fset = Reflect.get(f, 'set');
  if (q.knobs) n.set = Object.fromEntries(q.knobs.map(x => {
    const v = typeof fset === 'object' && fset !== null ? Reflect.get(fset, x.id) : undefined;
    return [x.id, x.choices ? (typeof v === 'string' && x.choices.includes(v) ? v : x.default) : num(v, x.min, x.max, Number(x.default))];
  }));
  if (Reflect.get(f, 'off')) n.off = true;
  const fwith = Reflect.get(f, 'with');
  if (typeof fwith === 'object' && fwith !== null && Reflect.get(fwith, 'kind')) n.with = source(fwith);
  const fmarks = Reflect.get(f, 'marks');
  if (Array.isArray(fmarks)) { const l = fmarks.map(mark).filter(hasMark).slice(0, MARKS); if (l.length) n.marks = l; }
  return Object.assign(rest1(n, f, ['off', 'with', 'marks', 'moves']), movers(Reflect.get(f, 'moves')));
};
/** a picture as the lab has it: what it shows, and nothing of where it stands @param {unknown} raw @returns {S88VisualSource} */
const source = raw => {
  const o = typeof raw === 'object' && raw !== null ? raw : {};
  const rawKind = Reflect.get(o, 'kind');
  const kind = typeof rawKind === 'string' && KINDS.includes(rawKind) ? rawKind : 'MOVING';
  /** @type {S88VisualSource} */
  const n = { kind, name: '' };
  const P = Moving();
  if (kind === 'MOVING') {
    const pic = Reflect.get(o, 'pic'), pal = Reflect.get(o, 'palette');
    n.pic = typeof pic === 'string' && P?.PICTURES.some(p => p.id === pic) ? pic : 'plasma';
    n.palette = typeof pal === 'string' && P?.PALETTES[pal] ? pal : 'STELLATE';
    for (const [k, lo, hi, def] of P?.SETTINGS || []) Reflect.set(n, k, num(Reflect.get(o, k), lo, hi, def));
  } else if (kind === 'CLIP') {
    const clipFps = Reflect.get(o, 'clipFps');
    n.clip = text(Reflect.get(o, 'clip'), 'cat');
    n.rate = num(Reflect.get(o, 'rate'), .125, 8, typeof clipFps === 'number' && clipFps > 0 ? num(clipFps / 12, .125, 8, 1) : 1);
  } else if (kind === 'PHOTO') n.photo = text(Reflect.get(o, 'photo'), 'city-at-night.png');
  else if (kind === 'VSE') { n.gen = text(Reflect.get(o, 'gen'), 'GLOBE'); n.speed = num(Reflect.get(o, 'speed'), 0, 255, 64); }
  else { n.scene = text(Reflect.get(o, 'scene')); n.every = num(Reflect.get(o, 'every'), 0, 64, 0); }
  n.name = text(Reflect.get(o, 'name')) || (kind === 'MOVING' ? P?.PICTURES.find(p => p.id === n.pic)?.name || 'Picture' : kind === 'CLIP' ? (n.clip || '') : kind === 'PHOTO' ? (n.photo || '').replace(/\.\w+$/, '') : kind === 'VSE' ? (n.gen || '') : 'Scene');
  n.name = n.name.slice(0, 28);
  return Object.assign(rest1(n, o, [...PLACE, 'fx', 'moves']), movers(Reflect.get(o, 'moves')));
};
/** the steps of a look, whole @param {S88VisualPreset} p @returns {S88VisualStep[]} */
const stepsOf = p => p.steps.map(f => step({ ...copy(FX(f.type)?.set || {}), ...copy(f) }));
/** a thing of the video as the lab has it: the picture and its steps @param {unknown} raw @returns {S88VisualThing} */
const whole = raw => {
  const fxVal = typeof raw === 'object' && raw !== null ? Reflect.get(raw, 'fx') : null;
  const fxList = (Array.isArray(fxVal) ? fxVal : []).filter(f => typeof f === 'object' && f !== null && typeof Reflect.get(f, 'type') === 'string').slice(0, MOST).map(step);
  return { ...source(raw), fx: fxList };
};
/** @param {unknown} raw @returns {S88VisualLabState} */
const read = raw => {
  const o = typeof raw === 'object' && raw !== null ? raw : {};
  const h = Reflect.get(o, 'home');
  /** @type {S88VisualHome | null} */
  let home = null;
  if (typeof h === 'object' && h !== null) {
    const hi = Reflect.get(h, 'i'), hid = Reflect.get(h, 'id'), hsc = Reflect.get(h, 'sc'), hwas = Reflect.get(h, 'was');
    if (typeof hi === 'number' && Number.isInteger(hi) && typeof hid === 'string' && typeof hsc === 'string' && typeof hwas === 'string') home = { i: hi, id: hid, sc: hsc, was: hwas };
  }
  return { thing: whole(Reflect.get(o, 'thing') || {}), home, to: Math.round(num(Reflect.get(o, 'to'), 0, 512, 0)) };
};

// ---------------------------------------------------------------- the settings
/** @type {Record<string, string>} */
const SAID = { speed: 'visual-speed', slant: 'visual-slant', bend: 'visual-bend', along: 'visual-along', px: 'visual-across', py: 'visual-down', rate: 'visual-speed', every: 'visual-every', amount: 'visual-amount', seed: 'visual-other' };
/** @param {(string | number)[]} path @param {string} name @param {number} lo @param {number} hi @param {number} def @param {string} [unit] @param {number} [by] @returns {LabSettingDef} */
const dial = (path, name, lo, hi, def, unit = '', by = 1) => ({ path, name, lo, hi, step: by, int: by === 1, def, show: v => Math.round(v * 100) / 100 + unit });
/** the settings of a picture: [name, range, start, unit] @param {S88VisualSource} t @returns {[string, number, number, number, string, number?][]} */
const own = t => (t.kind === 'MOVING' ? (Moving()?.SETTINGS || []).map(([k, lo, hi, d]) => [k, lo, hi, d, '%']) : t.kind === 'CLIP' ? [['rate', .125, 8, 1, '×', .125]] : t.kind === 'VSE' ? [['speed', 0, 255, 64, '']] : t.kind === 'SCENE' ? [['every', 0, 64, 0, '', .25]] : []);
/** the knobs of a step, in the order they are shown: { k, label, lo, hi, def, step, unit } or { k, label, names } @param {S88VisualStep} f @returns {S88VisualKnob[]} */
const knobs = f => {
  const q = FX(f.type); if (!q) return [];
  /** @type {S88VisualKnob[]} */
  const l = [{ k: 'amount', label: msg(SAID.amount || 'visual-amount'), lo: 0, hi: 100, def: Number(q.set.amount ?? 50), step: 1, unit: '%', at: ['amount'] }];
  if (q.a) l.push({ k: 'a', label: q.a, lo: 0, hi: 100, def: Number(q.set.a ?? 50), step: 1, unit: '%', at: ['a'] });
  if (q.b) l.push({ k: 'b', label: q.b, lo: 0, hi: 100, def: Number(q.set.b ?? 50), step: 1, unit: '%', at: ['b'] });
  for (const x of q.knobs || []) l.push(x.choices ? { k: x.id, label: x.label, names: x.choices, at: ['set', x.id] } : { k: x.id, label: x.label, lo: x.min, hi: x.max, def: Number(x.default), step: x.step || 1, unit: x.unit || '', at: ['set', x.id] });
  return l;
};
/** @param {S88VisualLabState} s @param {string} key @returns {LabSettingDef | null} */
const setting = (s, key) => {
  const t = s.thing, m = /^(\d+)\.(\w+)$/.exec(String(key));
  if (m && m[1] && m[2]) {
    const i = +m[1] - 1, f = t.fx[i];
    if (!f) return null;
    const x = m[2] === 'seed' ? { k: 'seed', label: msg(SAID.seed || 'visual-other'), lo: 1, hi: 9999, def: 1, step: 1, unit: '', at: ['seed'] } : knobs(f).find(q => q.k === m[2]);
    const fx = FX(f.type);
    if (!x || !fx) return null;
    /** @type {(string | number)[]} */
    const path = ['thing', 'fx', i, ...x.at];
    const name = fx.name + ': ' + x.label;
    return x.names ? { path, name, names: x.names } : dial(path, name, x.lo ?? 0, x.hi ?? 100, x.def ?? 50, x.unit, x.step);
  }
  if (key === 'to') return dial(['to'], msg('visual-scene'), 0, 512, 0);
  const P = Moving();
  if (t.kind === 'MOVING' && key === 'pic' && P) return { path: ['thing', 'pic'], name: msg('visual-picture'), names: P.PICTURES.map(p => p.name), values: P.PICTURES.map(p => p.id), also: (_s, v) => { const found = P.PICTURES.find(p => p.id === v); return found ? [[['thing', 'name'], found.name]] : []; } };
  if (t.kind === 'MOVING' && key === 'palette' && P) return { path: ['thing', 'palette'], name: msg('visual-colours'), names: Object.keys(P.PALETTES) };
  const x = own(t).find(q => q[0] === key);
  return x ? dial(['thing', key], msg(SAID[key] || key), x[1], x[2], x[3], x[4], x[5]) : null;
};
/** @param {S88VisualLabState} s */
const keys = s => [...(s.thing.kind === 'MOVING' ? ['pic', 'palette'] : []), ...own(s.thing).map(x => x[0]), 'to', ...s.thing.fx.flatMap((f, i) => [...knobs(f).map(x => x.k), 'seed'].map(k => i + 1 + '.' + k))];
/** where the movers of a setting are kept, and its name there; null for one that nothing can move @param {S88VisualLabState} s @param {string} key */
const moverAt = (s, key) => {
  const x = setting(s, key), m = /^(\d+)\.(\w+)$/.exec(String(key));
  if (!x || x.names || key === 'to' || key === 'speed' || key === 'rate' || key === 'every' || m?.[2] === 'seed') return null;
  if (m && m[1] && m[2]) { const stepObj = s.thing.fx[+m[1] - 1]; return stepObj ? { of: stepObj, k: m[2] } : null; }
  return { of: s.thing, k: key };
};

// ---------------------------------------------------------------- what can be done
const NONE = 'There is no step ', FULL = 'A picture takes ' + MOST + ' steps at most';
/** @param {S88VisualLabState} s @param {unknown} n */
const there = (s, n) => (typeof n === 'number' ? s.thing.fx[n - 1] : undefined);
/** @type {Record<string, string>} */
const KIND_FIELD = { MOVING: 'pic', CLIP: 'clip', PHOTO: 'photo', VSE: 'gen', SCENE: 'scene' };
/** @typedef {{ thing?: unknown, kind?: unknown, of?: unknown, type?: unknown, at?: unknown, step?: unknown, to?: unknown, on?: unknown, control?: unknown, by?: unknown, tool?: unknown, wide?: unknown, x?: unknown, y?: unknown, value?: unknown }} VisualActArgs */
/** @param {S88VisualLabState} s @param {VisualActArgs} a */
const setSource = (s, a) => {
  const kindUp = String(a.kind || '').toUpperCase();
  const field = KIND_FIELD[kindUp] || 'of';
  const o = typeof a.thing === 'object' && a.thing !== null ? a.thing : { kind: kindUp, [field]: a.of };
  const okind = text(Reflect.get(o, 'kind'));
  if (!KINDS.includes(okind)) return 'A picture is ' + KINDS.join(', ');
  if (okind === 'SCENE' && !Reflect.get(o, 'scene')) return 'Say which scene of the video, by its id';
  const no = Film() && root.S88App.filmStock.unknown({ kind: okind, ...(Reflect.get(o, 'tapePrint') ? {} : { clip: okind === 'CLIP' ? Reflect.get(o, 'clip') : null }), photo: okind === 'PHOTO' && !String(Reflect.get(o, 'photo')).startsWith('data:') ? Reflect.get(o, 'photo') : null });
  if (no) return no;
  const P = Moving();
  if (okind === 'MOVING' && P && !P.PICTURES.some(p => p.id === Reflect.get(o, 'pic'))) return 'A moving picture is ' + P.PICTURES.map(p => p.id).join(', ');
  // (another moving picture keeps the colours and the shape a hand gave the last one)
  const was = s.thing, keep = okind === 'MOVING' && was.kind === 'MOVING' ? { ...was, name: '' } : {};
  s.thing = { ...source({ ...keep, ...o }), fx: was.fx };
  return undefined;
};
/** @type {Record<string, (s: S88VisualLabState, a: VisualActArgs) => string | undefined | void>} */
const acts = {
  source: setSource,
  add(s, a) {
    const q = FX(text(a.type)); if (!q) return 'There is no step called ' + a.type; if (s.thing.fx.length >= MOST) return FULL;
    const at = typeof a.at !== 'number' ? s.thing.fx.length : Math.max(0, Math.min(s.thing.fx.length, a.at - 1));
    s.thing.fx.splice(at, 0, step({ type: q.id, ...copy(q.set) }));
    return undefined;
  },
  remove(s, a) { if (!there(s, a.step) || typeof a.step !== 'number') return NONE + a.step; s.thing.fx.splice(a.step - 1, 1); return undefined; },
  shift(s, a) {
    const l = s.thing.fx;
    if (!there(s, a.step) || !there(s, a.to) || typeof a.step !== 'number' || typeof a.to !== 'number') return NONE + (there(s, a.step) ? a.to : a.step);
    if (a.step === a.to) return 'It is there already';
    const [moved] = l.splice(a.step - 1, 1);
    if (moved) l.splice(a.to - 1, 0, moved);
    return undefined;
  },
  on(s, a) { const f = there(s, a.step); if (!f) return NONE + a.step; if (a.on == null ? f.off : a.on) delete f.off; else f.off = true; return undefined; },
  moves(s, a) {
    const control = text(a.control);
    const x = moverAt(s, control); if (!x) return setting(s, control) ? 'Nothing can move that one' : 'There is no setting called ' + a.control + ' here';
    const { control: _c, by, ...more } = a;
    /** @type {Record<string, VisualMover>} */
    const m = { ...x.of.moves };
    if (!by) delete m[x.k];
    else {
      const sch = School();
      const q = sch?.mover?.({ deep: m[x.k]?.deep, ...more, by: String(by).toUpperCase() });
      if (!q) return 'What moves it is ' + (sch?.WAYS || []).join(', ');
      m[x.k] = q;
    }
    if (Object.keys(m).length) x.of.moves = m; else delete x.of.moves;
    return undefined;
  },
  strip(s, a) {
    const f = there(s, a.step); if (f?.type !== 'STRIPS') return 'That step has no second strip'; if (!a.kind && !a.thing) { delete f.with; return undefined; }
    /** @type {S88VisualLabState} */
    const t = { thing: { kind: 'MOVING', name: '', fx: [] }, home: null, to: 0 };
    const no = setSource(t, a); if (no) return no;
    const { fx: _fx, ...rest } = t.thing; f.with = rest;
    return undefined;
  },
  mark(s, a) {
    const f = there(s, a.step); if (f?.type !== 'SCRATCH') return 'That step is not drawn on'; const l = f.marks || []; if (l.length >= MARKS) return 'The film is full of marks';
    const m = mark({ tool: 'SCRATCH', ...a, ...(a.tool ? { tool: String(a.tool).toUpperCase() } : {}) }); if (!m) return 'A mark has a tool, ' + TOOLS.join(', ') + ', and places across and down, 0 to 100';
    m.x = m.x.map(v => Math.round(num(v, 0, 100, 0) * 10) / 10); m.y = m.y.map(v => Math.round(num(v, 0, 100, 0) * 10) / 10); f.marks = [...l, m];
    return undefined;
  },
  unmark(s, a) { const f = there(s, a.step); if (!f?.marks?.length) return 'There is no mark on it'; f.marks.pop(); if (!f.marks.length) delete f.marks; return undefined; },
  look(s, a) {
    const p = PRESETS.find(q => q.id === a.value || q.name === a.value); if (!p) return 'There is no look called ' + a.value;
    s.thing = { ...source(p.picture ? { kind: 'MOVING', ...p.picture } : s.thing), fx: stepsOf(p) };
    return undefined;
  },
};
/** what a hand did that is no setting, found again: another picture, a step in, out or about, a switch, a mark, a mover @param {S88VisualLabState} was @param {S88VisualLabState} is @returns {[string, object][]} */
const rest = (was, is) => {
  /** @type {[string, object][]} */
  const l = [];
  const a = was.thing.fx, b = is.thing.fx;
  /** @param {S88VisualThing} t */
  const bare = t => { const { fx: _fx, ...n } = t; return n; };
  /** @param {S88VisualStep[]} q */
  const shape = q => q.map(f => f.type).join();
  if (was.thing.kind !== is.thing.kind || ['clip', 'photo', 'gen', 'scene', 'tapePrint'].some(k => Reflect.get(was.thing, k) !== Reflect.get(is.thing, k))) l.push(['source', { thing: bare(is.thing) }]);
  if (b.length === a.length - 1) { const i = a.findIndex((f, k) => !Store.same(f, b[k])); if (i >= 0) l.push(['remove', { step: i + 1 }]); }
  else if (b.length === a.length + 1) { const i = b.findIndex((f, k) => !Store.same(f, a[k])); if (i >= 0 && b[i]) l.push(['add', { type: b[i].type, at: i + 1 }]); }
  else if (b.length === a.length && !Store.same(a, b)) {
    for (let i = 0, done = false; i < a.length && !done; i++) for (let j = 0; j < a.length && !done; j++) if (i !== j) {
      const q = a.slice(); const [mv] = q.splice(i, 1); if (mv) q.splice(j, 0, mv);
      if (Store.same(q, b)) { l.push(['shift', { step: i + 1, to: j + 1 }]); done = true; }
    }
    if (shape(a) === shape(b)) b.forEach((f, i) => {
      const prev = a[i];
      if (!prev) return;
      if (!!f.off !== !!prev.off) l.push(['on', { step: i + 1, on: !f.off }]);
      const last = f.marks?.at(-1);
      if (last && (f.marks?.length || 0) === (prev.marks?.length || 0) + 1) l.push(['mark', { step: i + 1, ...last }]);
    });
  }
  /** @param {S88VisualLabState} s @param {string} k */
  const at = (s, k) => { const x = moverAt(s, k); return x?.of.moves?.[x.k]; };
  if (shape(a) === shape(b)) for (const k of keys(is)) if (moverAt(is, k) && !Store.same(at(was, k), at(is, k))) l.push(['moves', { control: k, by: '', ...at(is, k) }]);
  return l;
};
Store.define({ id: 'visualLab', title: 'VISUAL LAB', fresh: () => read(null), read, setting, keys, acts, rest });
root.S88VisualLab = { KINDS, TOOLS, MOST, MARKS, PLACE, PRESETS, source, whole, step, stepsOf, knobs, own, moverAt };
})(typeof window !== 'undefined' ? window : globalThis);
