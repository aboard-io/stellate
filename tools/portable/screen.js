// The controller's screen, knobs and lights for one of our instruments (docs/CONTROLS.md, step 3). Schwung runs it in QuickJS: there
// is no page, no Node and no command graph here. It makes the view that ui/os/core/control-surface.js makes, from the
// instrument's own list of knobs (tools/portable/bake.mjs), and ui/controls-screen.js draws it.
//
// The knobs stand eight to a page. A finger on one shows it large. The jog wheel turns the page or moves in a list, its
// click opens the sounds or takes the one in front, and Back goes up until there is no more up: then the host has it.
// Shift + volume touch + jog click is Schwung's own way out, so with Shift down no click is ours.
// Defines globalThis.S88PadScreen(product, host): what Schwung calls chain_ui. HOST is there for the tests.
/**
 * @typedef {{id:string,name:string,short:string,min:number,max:number,unit:string,curve:string}} Knob
 * @typedef {[number,number,number,number]} Rectangle
 * @typedef {{W:number,H:number,draw:(view:object,options:{toast:string,out:Uint8Array|null})=>Uint8Array}} Screen
 */
(function (/** @type {typeof globalThis & {S88ControlScreen?:Screen,S88PadScreen?:object}} */ root) {
'use strict';
if (!root.S88ControlScreen) throw new Error('Load the control display first');
const Dots = root.S88ControlScreen, { W, H } = Dots;
const LINGER = 600, ASK = 250; // (ms: how long a knob stays large; how often the sound is asked)
const FRAME = 45, PAINT = 100; // (ms: no new picture sooner than this; the same one again after this)
const SENDS = 2, LIGHTS = 40; // (the most of each in one tick. The host's own limit for lights is about 60)
const CC = { click: 3, jog: 14, knob: 71, shift: 49, left: 62, right: 63 };
const NOTE = { volume: 8, step: 16, pad: 68 }, STEPS = 16, PADS = 32;
const COLOR = [0, 118, 125, 120]; // (dark, dim, lit, bright: grey, blue, white)
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));

/** what the host gives a module, by the names Schwung has for it */
/** @param {...unknown} args */
function call(/** @type {string} */ name, ...args) {
  try {
    const fn = Reflect.get(root, name);
    if (typeof fn === 'function') return fn.apply(root, args);
  } catch (e) { /* the host may be taking the surface back */ }
  return undefined;
}
const schwung = {
  time: () => (root.Date && typeof root.Date.now === 'function' ? root.Date.now() : undefined),
  get: (/** @type {string} */ key) => call('host_module_get_param', key),
  set: (/** @type {string} */ key, /** @type {string} */ value) => call('host_module_set_param', key, value),
  clear: () => call('clear_screen'), fill: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => call('fill_rect', x, y, w, h, 1),
  light: (/** @type {number} */ note, /** @type {number} */ color) => call('move_midi_internal_send', [0x09, 0x90, note, color]),
};
/** @returns {v is number} */
const integer = (/** @type {unknown} */ v, /** @type {number} */ max) => typeof v === 'number' && v >= 0 && v <= max && v === Math.floor(v);

/** a knob's value in words: 1.20 kHz, +3.0 st, 43 % */
function words(/** @type {Knob} */ k, /** @type {number} */ at) {
  const v = k.curve === 'log' ? k.min * Math.pow(k.max / k.min, at)
    : k.min + (k.max - k.min) * (k.curve === 'square' ? at * at : at);
  if (k.unit === 'Hz' && v >= 1000) return (v / 1000).toFixed(2) + ' kHz';
  const text = v.toFixed(k.unit === '%' || k.unit === 'Hz' ? 0 : k.unit === 'st' ? 1 : 2);
  return (k.unit === 'st' && +text > 0 ? '+' : '') + text + (k.unit ? ' ' + k.unit : '');
}
/** clicks of a wheel: 1 to 63 one way, 127 down to 65 the other */
const clicks = (/** @type {number} */ value) => (value === 0 || value === 64 ? 0 : value < 64 ? value : value - 128);
/** the dots as few rectangles: a run of dots, and as many rows down as it stays the same */
function boxes(/** @type {Uint8Array} */ dots) {
  const out = [];
  let above = new Map();
  for (let y = 0; y < H; ++y) {
    const here = new Map();
    for (let x = 0; x < W; ++x) {
      if (!dots[y * W + x]) continue;
      const from = x;
      while (x < W && dots[y * W + x]) ++x;
      const key = from * 256 + x, was = above.get(key), box = was || [from, y, x - from, 0];
      ++box[3];
      if (!was) out.push(box);
      here.set(key, box);
    }
    above = here;
  }
  return out;
}

root.S88PadScreen = function (/** @type {{name:string,presets:string[],knobs:Knob[]}} */ product, host = schwung) {
  const all = product.knobs, pages = Math.ceil(all.length / 8);
  const on = { path: 'Knobs', page: 0, row: 0, preset: 0, bpm: 120, playing: false, said: 'Loading' };
  const at = all.map(() => 0), waits = new Set(), last = all.map(() => -1e9);
  /** @type {number[]} */
  const held = [];
  const down = new Set();
  /** @type {Record<string,number>} */
  const lit = {};
  /** @type {number[]} */
  const direction = [];
  let shift = false, volume = false, ours = 0, linger = -1, lingerTill = 0, asked = -1e9, turned = -1e9;
  let changed = true, painted = -1e9;
  /** @type {Rectangle[]} */
  let picture = [];
  /** @type {Uint8Array|null} */
  let dots = null;

  // QuickJS builds without a wall clock still have the host's tick (~344 Hz).
  let elapsed = 0;
  /** @type {number|undefined} */
  let previous;
  function time(tick = false) {
    const t = host.time && host.time();
    if (typeof t === 'number' && isFinite(t) && t >= 0) {
      if (previous !== undefined) elapsed += Math.max(0, t - previous);
      previous = t;
    } else if (tick) elapsed += 1000 / 344;
    return elapsed;
  }

  // ==================================================================== the view
  function rows() {
    if (on.path === 'Sounds') return product.presets.map(label => ({ path: 'Sounds > ' + label, label, kind: 'action' }));
    const some = Array.from({ length: pages }, (_, p) => ({ path: 'Knobs ' + (p + 1), kind: 'place',
      label: 'Knobs ' + (p * 8 + 1) + ' to ' + Math.min(all.length, p * 8 + 8) }));
    return on.path ? [] : [{ path: 'Sounds', label: 'Sounds', kind: 'place' }, ...some];
  }
  /** the sound's name, but not the instrument's own twice */
  const sound = () => (product.presets[on.preset] === product.name ? '' : product.presets[on.preset]);
  const touched = () => (held.length ? held[held.length - 1] : time() < lingerTill ? linger : -1);
  function knobView(/** @type {number} */ k) {
    const q = all[on.page * 8 + k];
    if (!q) return null;
    const i = on.page * 8 + k, text = words(q, Number(at[i]));
    return { k, path: q.id, name: q.name, short: q.short, kind: 'turned', text, long: text, at: at[i], choices: 0,
      enabled: true, why: '', touched: held.indexOf(k) >= 0 };
  }
  function view() {
    const list = rows();
    return {
      path: on.path, title: on.path === 'Knobs' ? sound() : on.path || 'Menu',
      page: on.page, pages, track: { t: -1, name: product.name }, shows: on.path === 'Knobs' ? 'knobs' : 'menu',
      rows: list, row: clamp(on.row, 0, Math.max(0, list.length - 1)),
      knobs: Array.from({ length: 8 }, (_, k) => knobView(k)), touched: touched(),
      // (the controller plays its own pads and steps. They are here for when the host gives them to us: see onSurfaceClaimed)
      pads: Array.from({ length: PADS }, (_, k) => ({ k, kind: 'note', root: (NOTE.pad + k) % 12 === 0, down: down.has(k), enabled: true })),
      steps: Array.from({ length: STEPS }, (_, s) => (s < product.presets.length ? { s, on: s === on.preset, beat: true, now: false } : null)),
      bar: 0, bars: 1, bpm: on.bpm, playing: on.playing,
      said: on.said || (on.path === 'Sounds' ? 'Now ' + product.presets[on.preset] : ''),
    };
  }

  // ==================================================================== the sound: told, and asked
  const send = () => {
    let n = 0;
    for (const i of waits) { if (n++ === SENDS) break; waits.delete(i); const knob = all[i]; if (!knob) throw new RangeError("Knob index"); host.set(knob.id, Number(at[i]).toFixed(4)); }
  };
  /** what the sound has now, whoever changed it; a knob just turned here is left alone */
  function ask(/** @type {number} */ now) {
    if (waits.size || now - turned < LINGER || now - asked < ASK) return;
    asked = now;
    /** @type {{at:number[],preset:number,bpm:number,playing:number|boolean,error:string,ready:number|boolean}} */
    let r;
    try {
      const raw = host.get('now');
      if (typeof raw !== 'string' || raw.length > 8192) return;
      r = JSON.parse(raw);
    } catch (e) { return; }
    if (!r || !Array.isArray(r.at) || r.at.length !== at.length
        || !r.at.every(v => typeof v === 'number' && v >= 0 && v <= 1)
        || !integer(r.preset, product.presets.length - 1)) return;
    const was = JSON.stringify([on, at]);
    r.at.forEach((/** @type {number} */ v, /** @type {number} */ i) => { at[i] = v; });
    on.preset = r.preset;
    if (typeof r.bpm === 'number' && r.bpm > 0 && r.bpm < 1000) on.bpm = r.bpm;
    on.playing = r.playing === 1 || r.playing === true;
    const error = typeof r.error === 'string' ? r.error.slice(0, 80) : '';
    on.said = error || (r.ready === 1 || r.ready === true ? '' : 'Loading');
    if (JSON.stringify([on, at]) !== was) changed = true;
  }
  function pick(/** @type {number} */ i) {
    on.preset = i; waits.clear(); last.fill(-1e9); host.set('preset', String(i));
    asked = turned = -1e9; // (its knobs at once)
  }

  // ==================================================================== the hands
  /** one click is a hundredth; the faster they come, the more each is, up to ten */
  function turn(/** @type {number} */ k, /** @type {number} */ value) {
    const i = on.page * 8 + k, by = clicks(value), now = time();
    if (!all[i] || !by) return;
    // Already combined turns carry their own distance. A reversal starts fine.
    const speed = Math.abs(by) === 1 && direction[i] === by
      ? clamp((150 - (now - Number(last[i]))) / 125, 0, 1) : 0;
    direction[i] = by;
    at[i] = clamp(Number(at[i]) + by * (1 + 9 * speed) / 100, 0, 1);
    last[i] = turned = now; waits.add(i);
    linger = k; lingerTill = now + LINGER;
  }
  function touch(/** @type {number} */ k, /** @type {boolean} */ is) {
    const was = held.indexOf(k);
    if (was >= 0) held.splice(was, 1);
    if (is) held.push(k); else { linger = k; lingerTill = time() + LINGER; }
  }
  function jog(/** @type {number} */ by) {
    if (on.path === 'Knobs') { on.page = clamp(on.page + (by > 0 ? 1 : by < 0 ? -1 : 0), 0, pages - 1); lingerTill = 0; }
    else on.row = clamp(on.row + by, 0, rows().length - 1);
  }
  function open(/** @type {string} */ path) {
    on.path = path; on.row = path === 'Sounds' ? on.preset : 0;
  }
  function click() {
    if (on.path === 'Knobs') open('Sounds');
    else if (on.path === 'Sounds') pick(on.row);
    else if (on.row === 0) open('Sounds');
    else { on.page = on.row - 1; open('Knobs'); }
  }
  /** up one; false at the top, where Back is the host's */
  function back() {
    if (!on.path) return false;
    const from = on.path === 'Knobs' ? on.page + 1 : 0;
    open(''); on.row = from; changed = true;
    return true;
  }
  function midi(/** @type {number[]} */ data) {
    if (!data || data.length !== 3 || !integer(data[0], 255)
        || !integer(data[1], 127) || !integer(data[2], 127)) return;
    const kind = data[0] & 0xf0, a = data[1], b = data[2];
    if (kind === 0xb0) {
      if (a === CC.shift) shift = b > 0;
      else if (a === CC.jog) jog(clicks(b));
      else if (a === CC.click) { if (b && !shift && !volume) click(); }
      else if (a >= CC.knob && a < CC.knob + 8) turn(a - CC.knob, b);
      else if (a === CC.left || a === CC.right) { if (b && !shift && on.path === 'Knobs') jog(a === CC.left ? -1 : 1); }
      else return;
    } else if (kind === 0x90 || kind === 0x80) {
      const is = kind === 0x90 && b > 0;
      if (a === NOTE.volume) { volume = is; return; }
      if (a < 8) touch(a, is);
      else if (a >= NOTE.pad && a < NOTE.pad + PADS) { if (is) down.add(a - NOTE.pad); else down.delete(a - NOTE.pad); }
      else if ((ours & 2) && is && a >= NOTE.step && product.presets[a - NOTE.step] && a < NOTE.step + STEPS) pick(a - NOTE.step);
      else return;
    } else return;
    changed = true;
  }

  // ==================================================================== the picture and the lights
  function paint(/** @type {number} */ now, /** @type {ReturnType<typeof view>} */ v) {
    if (now - painted < (changed ? FRAME : PAINT)) return;
    if (changed) {
      dots = Dots.draw(v, { toast: v.said, out: dots });
      picture = boxes(dots);
    }
    painted = now; changed = false;
    host.clear();
    for (const [x, y, w, h] of picture) host.fill(x, y, w, h);
  }
  /** only what is ours, only what changed, and never too many: the rest go next time */
  function light(/** @type {ReturnType<typeof view>} */ v) {
    let n = 0;
    const one = (/** @type {number} */ note, /** @type {number} */ level) => {
      if (lit[note] === level || n === LIGHTS) return;
      lit[note] = level; ++n; host.light(note, Number(COLOR[level]));
    };
    if (ours & 1) v.pads.forEach((p, /** @type {number} */ k) => one(NOTE.pad + k, p.down ? 3 : p.root ? 2 : 1));
    if (ours & 2) v.steps.forEach((s, /** @type {number} */ k) => one(NOTE.step + k, !s ? 0 : s.on ? 3 : 1));
  }
  function tick() {
    const now = time(true);
    send(); ask(now);
    if (lingerTill && now >= lingerTill) { lingerTill = 0; changed = true; }
    if (!ours && now - painted < (changed ? FRAME : PAINT)) return;
    const v = view();
    paint(now, v); light(v);
  }
  return {
    init() {
      changed = true; asked = painted = turned = -1e9;
      shift = volume = false; lingerTill = held.length = 0;
      waits.clear(); down.clear(); last.fill(-1e9);
      for (const k in lit) delete lit[k];
    },
    tick, view, onMidiMessageInternal: midi, onMidiMessageExternal() {}, handleBack: back,
    /** the host lends us the pads (1) or the steps (2), or takes them back. Their lights are all new to us then */
    onSurfaceClaimed(/** @type {number} */ bits) {
      if (!integer(bits, 3)) bits = 0;
      const changedBits = ours ^ bits;
      ours = bits;
      for (const k in lit) if (changedBits & (+k >= NOTE.pad ? 1 : 2)) delete lit[k];
      if (changedBits & 1) down.clear();
    },
  };
};
})(globalThis);
