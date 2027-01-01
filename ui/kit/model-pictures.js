// A modelled instrument as it stands in the room: what it looks like, where it is played, and where the microphones are.
// The instruments and their sizes are S88ModelShapes (model-shapes.js); the engine puts its microphones by the same table.
//   S88ModelPictures.host({song, command, render})   the page, once: its song and how to change it
//   S88ModelPictures.tick(now)                       each frame: draws the pictures whose settings changed
//   S88ModelPictures.mics(track)                     the pair put up, or taken down
//   S88ModelPictures.ears(track)                     the pair alone, to lie over a photograph beside it (svg[data-mp-mics])
//   S88ModelPictures.pair(track, set, gesture)       their distance and pattern, from a control elsewhere on the page
//   S88ModelPictures.draw(op, patch, w, h, more)     one picture as SVG text, anywhere
//                                                    (more: { key, dry, bare, still }: still, nothing in it can be moved)
//
// WHAT MOVES AND WHAT STAYS. Whatever can be moved has a grip: a capsule in one blue, with its name and arrows for the ways it
// goes, and a rail for how far. Nothing else is that blue, and nothing that stays has a grip. Press what stays and the grips
// show themselves. The list of what moves is S88ModelShapes.moves: a part gets its grip by being in it.
//
// svg[data-mp="TRACK"] is a picture on the page; with data-mp-side, the one from the side. A part is dragged by its grip, its
// rail or itself, or moved by the arrow keys (Shift: finely); two quick taps, or Backspace, put it back where a new sound has
// it. A microphone goes two ways, so a screen reader has a slider for each: the grip is across, and data-g="Ly" or "Ry" down.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('../lib/l10n/index.js')).t;
const doc = root.document, X = root.S88ModelShapes;
/** @param {number} v @param {number} a @param {number} b */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), f1 = (/** @type {number} */ n) => String(+n.toFixed(1));
/** @type {Record<string, string>} */
const ESCAPED = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const esc = (/** @type {unknown} */ s) => String(s).replace(/[&<>"]/g, c => ESCAPED[c] ?? c);
/** @typedef {Partial<PatchSettings> & {instrument?: {id?: string} | undefined} | null | undefined} Sound a patch, as far as a picture reads it
 * @typedef {{k: number, turn: boolean, flip?: boolean, ox: number, oy: number, at?: string,
 *   to(p: ModelPoint): ModelPoint, from(q: ModelPoint): ModelPoint}} Lying metres to the picture's pixels, and back
 * @typedef {[number, number, number, number]} Box
 * @typedef {'L' | 'R'} Ear
 * @typedef {NonNullable<ReturnType<typeof scene>>} Scene
 * @typedef {Record<string, ModelPoint>} Offs where each capsule stands off its part
 * @typedef {{x: number, y: number, w: number}} Taken the middle of a capsule, and half its width
 * @typedef {{bare?: boolean, key?: number, rect?: Box | undefined, dry?: boolean, still?: boolean, held?: string, offs?: Offs}} More */

const MIC = { micPair: 0, micLX: 27, micLY: 62, micRX: 73, micRY: 62, micHeight: 32, micPattern: 1 };
/** @typedef {keyof typeof MIC} MicKey */
/** @type {MicKey[]} */
const SPOTS = ['micLX', 'micLY', 'micRX', 'micRY'];
const mic = (/** @type {Sound} */ patch, /** @type {MicKey} */ k) => {
  const v = Number(patch && patch[k]);
  return patch && patch[k] != null && Number.isFinite(v) ? v : MIC[k];
};
/** how far the microphones stand from it, in metres: Capture.h's own */
const NEAR = .12, REACH = .9, far = (/** @type {Sound} */ patch) => NEAR + REACH / 100 * clamp(mic(patch, 'micHeight'), 0, 100);

/** where the pair goes when it is first put up: either side of where the sound comes out @param {ModelShape} s */
function start(s) {
  const key = (s.k[0] + s.k[1]) / 2, a = X.source(s, 'hi', key), b = X.source(s, 'lo', key);
  const wide = Math.abs(s.hi[0][0] - s.hi[1][0]) > s.w * .3;
  const x = wide ? s.w / 2 : (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, off = wide ? s.w * .24 : clamp(s.w * .12, .07, .2);
  const at = (/** @type {number} */ v, /** @type {number} */ of) => Math.round(clamp(v / of * 100, 0, 100));
  return { micLX: at(x - off, s.w), micLY: at(y, s.d), micRX: at(x + off, s.w), micRY: at(y, s.d) };
}
/** the patch as drawn: a pair not put up yet, and never moved, waits at its start @param {Partial<Operator>} op @param {Sound} patch */
function ready(op, patch) {
  const s = X.of(op), fresh = s && patch && !mic(patch, 'micPair') && SPOTS.every(k => mic(patch, k) === MIC[k]);
  return fresh ? { ...patch, ...started(op, patch, s) } : patch;
}
/** the same, with the left microphone at the left of the photograph also where that was taken from the other side
 * @param {Partial<Operator>} op @param {Sound} patch @param {ModelShape} s */
function started(op, patch, s) {
  const at = start(s), z = scene(op, patch, 640, 400);
  return z?.v.flip ? { micLX: at.micRX, micLY: at.micRY, micRX: at.micLX, micRY: at.micLY } : at;
}
/** @type {Ear[]} */
const EARS = ['L', 'R'];
/** @param {ModelShape} s @param {Sound} patch @param {Ear} e @returns {ModelPoint} */
const place = (s, patch, e) => [s.w * mic(patch, `mic${e}X`) / 100, s.d * mic(patch, `mic${e}Y`) / 100];

// ================================================================== where things come in the picture
const RULES = [.02, .05, .1, .2, .5, 1], NARROW = 420, footOf = (/** @type {number} */ w) => (w < NARROW ? 40 : 24);
/** where a drawing in metres lies in w by h: a piano on its side where that is larger
 * @param {ModelShape} s @param {number} w @param {number} h @returns {Lying} */
function lie(s, w, h, foot = 20) {
  const H = h - foot, up = Math.min(w / s.w, H / s.d), over = Math.min(w / s.d, H / s.w), turn = !!s.lay && over > up * 1.25;
  const k = (turn ? over : up) * .97, ox = (w - (turn ? s.d : s.w) * k) / 2, oy = (H - (turn ? s.w : s.d) * k) / 2;
  return { k, turn, ox, oy,
    to: p => (turn ? [ox + (s.d - p[1]) * k, oy + p[0] * k] : [ox + p[0] * k, oy + p[1] * k]),
    from: q => (turn ? [(q[1] - oy) / k, s.d - (q[0] - ox) / k] : [(q[0] - ox) / k, (q[1] - oy) / k]),
    at: turn ? `matrix(0 ${k} ${-k} 0 ${ox + s.d * k} ${oy})` : `matrix(${k} 0 0 ${k} ${ox} ${oy})` };
}
/** Where an instrument is in its photograph, in the photograph's own 640 by 400: the photographs lie on one flat ground, so it is
 * what differs from the corner. The whole of it until it has been looked at.
 * @type {Map<string, Box>} */
const framed = new Map();
/** @type {Box} */
const WHOLE = [0, 0, 640, 400];
/** @param {string} src */
function frameOf(src) {
  const known = framed.get(src);
  if (known || !doc || typeof root.Image !== 'function') return known || WHOLE;
  framed.set(src, WHOLE);
  const img = new root.Image();
  img.onload = () => {
    try {
      const w = 160, h = 100, c = doc.createElement('canvas');
      c.width = w; c.height = h;
      const g = c.getContext('2d', { willReadFrequently: true });
      if (!g) return;
      g.drawImage(img, 0, 0, w, h);
      const box = bounds(g.getImageData(0, 0, w, h).data, w, h);
      if (box) { framed.set(src, box); looked = 0; root.S88Frames?.stir(); }
    } catch { /* a photograph that may not be read: the whole of it */ }
  };
  img.src = src;
  return WHOLE;
}
/** what is not the ground, in 640 by 400, with a little air round it, or null
 * @param {ArrayLike<number>} px @param {number} w @param {number} h @returns {Box | null} */
function bounds(px, w, h) {
  const off = (/** @type {number} */ i, /** @type {number} */ j) => Math.abs((px[i] ?? 0) - (px[j] ?? 0));
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; ++y) for (let x = 0; x < w; ++x) {
    const i = 4 * (y * w + x), far = off(i, 0) + off(i + 1, 1) + off(i + 2, 2);
    if (far > 36 || off(i + 3, 3) > 60) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  if (x1 - x0 < w / 10 || y1 - y0 < h / 10) return null;
  const kx = 640 / w, ky = 400 / h, air = 14;
  return [Math.max(0, x0 * kx - air), Math.max(0, y0 * ky - air), Math.min(640, (x1 + 1) * kx + air), Math.min(400, (y1 + 1) * ky + air)];
}
/** Where a place on the instrument comes in its photograph, drawn in rect [x, y, w, h]. Some were photographed from the side the
 * plan is not drawn from: where they are played says which, and then left is right.
 * @param {ModelShape} s @param {ModelTouch} t @param {Portrait} picture @param {Box} rect @returns {Lying} */
function onPhoto(s, t, picture, rect) {
  const f = frameOf(picture.src), kx = rect[2] / 640, ky = rect[3] / 400;
  const x0 = rect[0] + f[0] * kx, y0 = rect[1] + f[1] * ky, W = (f[2] - f[0]) * kx, H = (f[3] - f[1]) * ky;
  const seen = picture.points?.[1], drawn = t.at(.5)[0] / s.w - .5, there = seen ? ((seen[0] ?? 320) - 320) / 640 : 0;
  const flip = drawn * there < 0 && Math.min(Math.abs(drawn), Math.abs(there)) > .08;
  const across = (/** @type {number} */ v) => (flip ? 1 - v : v);
  return { k: W / s.w, turn: false, flip, ox: x0, oy: y0,
    to: p => [x0 + across(p[0] / s.w) * W, y0 + p[1] / s.d * H],
    from: q => [across((q[0] - x0) / W) * s.w, (q[1] - y0) / H * s.d] };
}
// A raw layer (including a fitted recording) can share the same body.
const bodies = new Map();
// Closest photographed resonator for the raw mechanisms without a panel.
const builtBodies = ['plucked-string', 'plucked-string', 'plucked-string', 'bowed-bar',
  'reed-flute', 'flute', 'synth-vowel-voice', 'trumpet', 'reed-flute', 'kettle-drum',
  'finger-bass', 'woodblock-and-log-drum', 'struck-plates-and-tongues', 'harp', 'prepared-piano'];
const physicalBodies = new Map([[0,'reed-flute'], [1,'flute'], [2,'violin'], [8,'plucked-string'],
  [18,'tabla'], [19,'tabla'], [20,'sample-hand-drums']]);
// Several pads share one model number. A brush or a side stick changes
// how the snare is played, and both hands play the same pair of tablas.
const drums = new Map([
  ['brush-snare','jazz-snare'],['side-stick','room-snare'],['jazz-hat','closed-hat'],
  ['jazz-tom','melodic-tom'],['dayan','tabla'],['bayan','tabla']
]);
/**
 * @param {Partial<Operator> | null | undefined} op
 * @param {Sound} [patch]
 */
function photo(op, patch) {
  let id = patch?.instrument?.id || op?.instrument;
  if (!id && op && root.S88?.INSTRUMENTS) {
    const built = op.type === 'BUILT' && op.inst?.instrument;
    const name = built || (op.type === 'PHYS' && root.S88.KINDS?.PHYS?.models?.[op.wave ?? 0]);
    if (name) {
      const raw = name.toLowerCase().replaceAll(' ','-'), body = drums.get(raw) || raw;
      if (root.S88InstrumentPhotos?.includes(body)) id = body;
    }
    const key = op.type + ':' + op.wave;
    if (!bodies.has(key)) {
      const match = Object.entries(root.S88.INSTRUMENTS).find(([,v]) => v.type === op.type && v.wave === op.wave);
      bodies.set(key, match?.[0]);
    }
    id ||= bodies.get(key);
  }
  if (!id && op?.type === 'BUILT') id = builtBodies[op.wave ?? 0];
  if (!id && op?.type === 'PHYS') id = physicalBodies.get(op.wave ?? 0);
  if (!id || !root.S88InstrumentPhotos?.includes(id)) return null;
  const file = 'kit/shelf/inst-' + id + '.webp';
  return { id, src: 'S88Plugin' in root ? file.replaceAll('/', '__') : file, points: root.S88InstrumentPoints?.[id] };
}
/**
 * @param {Partial<Operator>} op @param {Sound} patch @param {number} w @param {number} h
 * @param {More} [more] rect: where its photograph is, when it is drawn by the page
 */
function scene(op, patch, w, h, more = {}) {
  const s = X.of(op);
  if (!s) return null;
  const key = clamp(more.key || X.middle(s), s.k[0], s.k[1]), c = X.look(op, key), t = s.touch(c);
  const picture = photo(op, patch), height = h - (more.bare ? 20 : footOf(w));
  const scale = Math.min(w / 640, height / 400);
  /** @returns {ModelPoint} */
  const project = (/** @type {number[]} */ [x=0,y=0]) => [w/2+(x-320)*scale,height/2+(y-200)*scale];
  /** @type {Box} */
  const rect = more.rect || [w / 2 - 320 * scale, height / 2 - 200 * scale, 640 * scale, 400 * scale];
  return { picture, height, project, s, c, t, key, v: picture ? onPhoto(s, t, picture, rect) : lie(s, w, h, more.bare ? 20 : footOf(w)), now: t.field ? c.v(t.field) : .5, on: !!mic(patch, 'micPair') };
}
const words = (/** @type {Scene} */ z, /** @type {Sound} */ patch) => ({ how: z.t.say(z.now),
  mics: z.on ? msg('model-pictures-mics-away', { far: X.cm(far(patch)) }) : msg('model-pictures-no-mics') });

// Keep the image and the contacts in the same 640 by 400 space. Use the
// letterbox for the grips, reserving just enough space when the fit is close.
// Each grip owns a disjoint slot even at the two limits of its travel.
// corners: 2 where the microphones' switch has one too, at the end of the first bank.
/** @param {number} w @param {number} h @param {number} count @param {number} [corners] */
function layout(w, h, count, corners = 1) {
  const n = Math.ceil(count / 2) || 1, edge = count ? 44 : 0;
  const sides = h >= (n + 1) * edge && (w - 2 * edge) / 640 >= (h - 2 * edge) / 400;
  const scale = Math.min((w - (sides ? 2 * edge : 0)) / 640, (h - (sides ? 0 : 2 * edge)) / 400);
  const width = 640 * scale, height = 400 * scale;
  const left = (w - width) / 2, top = (h - height) / 2;
  // Leave the last corner free for the switch.
  const slot = (/** @type {number} */ i) => ((sides ? h : w) - (i < n && corners < 2 ? 0 : edge)) / n;
  /** @returns {ModelPoint} */
  function at(/** @type {number} */ i, /** @type {number} */ value) {
    const along = (i % n + .5) * slot(i) + (value - .5) * Math.min(96, slot(i) - edge) * (sides ? -1 : 1);
    const across = i < n ? edge / 2 : (sides ? w : h) - edge / 2;
    return sides ? [across, along] : [along, across];
  }
  return { width, height, left, top, scale, sides, at, slot, n };
}

/** @typedef {RangeControl} PortraitBar
 * @typedef {ModelPhoto} Portrait */
let gesture = 0;
const pinned = new Set();
let lastTouch = '', until = 0;
/** @param {Portrait} picture @param {string} name @param {PortraitBar[]} bars
 * @param {{track?: number | undefined, mics?: boolean}} [more] track: whose microphones stand over it; mics: with their switch in a corner */
function portrait(picture, name, bars, more = {}) {
  const { h } = root.S88Plain, points = picture.points;
  const img = h('img', { src: picture.src, loading: 'lazy', decoding: 'async', alt: name, draggable: 'false' });
  const box = h('div', { class: 'mp-portrait', role: 'group', 'aria-label': name }, img);
  const track = more.track, lamp = track != null && more.mics ? micButton(track) : null;
  if (track != null) box.append(ears(track));
  if (lamp) box.append(lamp);
  let timer = 0, closed = false;
  /** @type {ResizeObserver | undefined} */ let observer;
  /** @type {MutationObserver | undefined} */ let life;
  function close() {
    closed = true;
    clearTimeout(timer);
    observer?.disconnect();
    life?.disconnect();
  }
  img.addEventListener('error', () => { close(); box.replaceChildren(name); });
  if (!points?.length) return box;
  const controls = bars.filter(b => b.turn);
  if (!controls.length) return box;
  // Remember the switch across a dock repaint. Pointer focus must not
  // keep a touch preview alive once the finger has gone.
  const identity = picture.src + ':' + controls[0]?.dataset.k;
  const help = msg('model-pictures-handles-help');
  const pin = h('button', {type:'button', class:'mp-pin', title:help,
    'aria-label':msg('model-pictures-handles'), 'aria-description':help,
    'aria-pressed':String(pinned.has(identity))}, h('i', {'aria-hidden':'true'}));
  box.append(pin);
  let over = false, focused = false, touching = false;
  const reveal = (initial = false) => {
    if (closed || !initial && !box.isConnected) return close();
    clearTimeout(timer);
    const left = lastTouch === identity ? until - performance.now() : 0;
    box.classList.toggle('mp-open', over || focused || touching || left > 0 || pinned.has(identity));
    if (left > 0 && !touching) timer = setTimeout(reveal, Math.ceil(left));
  };
  pin.addEventListener('click', () => {
    if (pinned.has(identity)) pinned.delete(identity);
    else pinned.add(identity);
    pin.setAttribute('aria-pressed', String(pinned.has(identity)));
    reveal();
  });
  reveal(true); // constructed off the page, possibly during a touch
  box.addEventListener('pointerenter', (/** @type {PointerEvent} */ e) => {
    if (e.pointerType !== 'touch') { over = true; reveal(); }
  });
  box.addEventListener('pointerleave', (/** @type {PointerEvent} */ e) => {
    if (e.pointerType === 'touch') return;
    over = false;
    if (lastTouch === identity) until = 0;
    reveal();
  });
  // Hold ends at window capture, before the dock repaints. A replacement
  // portrait inherits the time left on the same instrument.
  const touch = (/** @type {PointerEvent} */ e) => {
    if (e.pointerType !== 'touch') return;
    touching = e.type === 'pointerdown';
    lastTouch = identity;
    until = performance.now() + 3000;
    reveal();
  };
  box.addEventListener('pointerdown', touch, true);
  box.addEventListener('pointerup', touch, true);
  box.addEventListener('pointercancel', touch, true);
  const schema = picture.id && root.S88InstrumentKit?.instrumentRegistry?.[picture.id]?.spec?.controls;
  const lines = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
  lines.setAttribute('aria-hidden', 'true');
  box.append(lines);
  let fit = layout(320, 288, controls.length);
  const contacts = controls.map((bar, i) => {
    const key = bar.dataset.param || bar.dataset.k?.split('.').pop();
    const index = schema ? schema.findIndex((/** @type {{key:string}} */ c) => c.key === key) : -1;
    const [x = 320, y = 200] = points[Math.floor((index < 0 ? i : index) / 2)] || [];
    return { x, y, bar, key, slot:i };
  });
  /** @param {PortraitBar} bar */
  const disabled = bar => bar.getAttribute('aria-disabled') === 'true' || bar.tabIndex < 0;
  // The same edit and undo boundary for a visible grip and the body itself.
  /** @param {PointerEvent} e @param {typeof contacts} candidates */
  function drag(e, candidates) {
    if (e.button || candidates.every(c => disabled(c.bar))) return;
    const id = 'portrait' + ++gesture;
    let vertical = fit.sides, start = 0, from = 0;
    /** @type {PortraitBar | undefined} */ let bar;
    const end = () => {
      if (!bar) return;
      bar.sees(bar.stands());
      bar.settle();
    };
    if (!root.S88Hold.start(e, {
      move(/** @type {PointerEvent} */ q) {
        const dx = q.clientX - e.clientX, dy = e.clientY - q.clientY;
        if (!bar) {
          if (!dx && !dy) return;
          // A projection normally serves two controls. Lock the axis on
          // the first move. A third setting can take a diagonal drag.
          let i = 0;
          if (candidates.length > 1) {
            vertical = Math.abs(dy) > Math.abs(dx);
            i = vertical ? 1 : 0;
            if (candidates.length > 2 && Math.abs(dx) * .6 < Math.abs(dy) && Math.abs(dy) * .6 < Math.abs(dx)) i = 2;
          }
          const selected = candidates[i]?.bar;
          if (!selected || disabled(selected)) return;
          bar = selected;
          start = bar.stands();
          from = bar.share;
          bar.sees(start, true);
        }
        if (disabled(bar)) return;
        bar.turn(from + (vertical ? dy : dx) / (q.shiftKey ? 600 : 120), id, true, start);
      },
      end, cancel() { bar?.turn(from, id, true, start); end(); }
    })) return;
    e.preventDefault(); e.stopPropagation();
    if (doc.activeElement instanceof HTMLElement && (box.contains(doc.activeElement) || controls.some(b => b === doc.activeElement))) {
      doc.activeElement.blur();
    }
    box.setPointerCapture?.(e.pointerId);
  }
  // Transparent hit areas allow ordinary scrolling everywhere else.
  const hits = points.map(() => h('span', {class:'mp-hit', 'aria-hidden':'true'}));
  box.append(...hits);
  box.addEventListener('pointerdown', (/** @type {PointerEvent} */ e) => {
    if (e.target instanceof Node && pin.contains(e.target)) return;
    const rect = box.getBoundingClientRect();
    let distance = 22;
    /** @type {typeof contacts[number] | undefined} */ let nearest;
    for (const c of contacts) {
      const d = Math.hypot(e.clientX-rect.left-fit.left-c.x*fit.scale, e.clientY-rect.top-fit.top-c.y*fit.scale);
      if (d < distance) { distance = d; nearest = c; }
    }
    if (nearest) {
      const {x,y} = nearest;
      drag(e, contacts.filter(c => c.x === x && c.y === y));
    }
  });
  const grips = contacts.map(contact => {
    const { x, y, bar, key } = contact;
    const stem = doc.createElementNS('http://www.w3.org/2000/svg', 'line');
    lines.append(stem);
    const label = bar.getAttribute('aria-label') || name;
    const grip = h('span', { class: 'ml-grip', role: 'slider', tabindex: disabled(bar) ? -1 : bar.tabIndex,
      'aria-disabled': bar.getAttribute('aria-disabled'), 'aria-label': label,
      'data-k': bar.dataset.k + '.photo', 'data-key': key }, h('i', {'aria-hidden':'true'}), h('span', {class:'mp-label', 'aria-hidden':'true'}, label));
    const point = h('span', {class:'mp-point', 'aria-hidden':'true'});
    box.append(point, grip);
    let held = false, hover = false;
    const light = () => {
      const on = held || hover || doc.activeElement === grip || doc.activeElement === bar;
      for (const part of [bar, grip, stem, point]) part.classList.toggle('mp-lit', on);
    };
    grip.addEventListener('pointerenter', (/** @type {PointerEvent} */ e) => {
      hover = e.pointerType !== 'touch'; light();
    });
    grip.addEventListener('pointerleave', () => { hover = false; light(); });
    grip.addEventListener('focus', () => { focused = true; reveal(); light(); });
    grip.addEventListener('blur', () => { focused = false; reveal(); light(); });
    bar.addEventListener('focus', light);
    bar.addEventListener('blur', light);
    /** @type {number|null} */ let now = null;
    /** @type {number[]|undefined} */ let reach;
    const draw = () => {
      const [cx, cy] = fit.at(contact.slot, held || now == null ? bar.share : now);
      grip.style.left = cx + 'px';
      grip.style.top = cy + 'px';
      if (!fit.sides) {
        const [center] = fit.at(contact.slot, .5);
        grip.style.setProperty('--offset', (center - cx) + 'px');
      }
      stem.setAttribute('x2', String(cx));
      stem.setAttribute('y2', String(cy));
    };
    const prior = bar.shown;
    bar.shown = live => {
      prior?.(live);
      held = !!live;
      light();
      for (const attr of ['min','max','now','text']) {
        const field = 'aria-value' + attr;
        grip.setAttribute(field, bar.getAttribute(field) || '');
      }
      grip.title = label + ' · ' + bar.getAttribute('aria-valuetext');
      draw();
    };
    bar.modulated = (v, range) => {
      if (range !== reach) {
        reach = range;
        grip.classList.toggle('routed', !!range);
        grip.style.setProperty('--lo', String(range?.[0] ?? 0));
        grip.style.setProperty('--hi', String(range?.[1] ?? 0));
      }
      if (now !== v) {
        now = v;
        point.classList.toggle('mp-moving', v != null);
        point.style.setProperty('--travel', ((v ?? .5) - .5) * 18 + 'px');
        draw();
      }
    };
    bar.shown(false);
    grip.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
      if (disabled(bar) || !/^(Arrow(Left|Right|Up|Down)|Page(Up|Down)|Home|End)$/.test(e.key)) return;
      e.stopPropagation(); e.preventDefault();
      // Let the range and any host-specific listeners choose the step.
      bar.dispatchEvent(new KeyboardEvent('keydown', {key:e.key, shiftKey:e.shiftKey, altKey:e.altKey, cancelable:true}));
      bar.settle();
    });
    grip.addEventListener('pointerdown', (/** @type {PointerEvent} */ e) => drag(e, [contact]));
    return () => {
      const px = fit.left + x * fit.scale, py = fit.top + y * fit.scale;
      stem.setAttribute('x1', String(px));
      stem.setAttribute('y1', String(py));
      point.style.left = px + 'px';
      point.style.top = py + 'px';
      grip.style.setProperty('--slot', fit.slot(contact.slot) + 'px');
      grip.classList.toggle('mp-last', contact.slot >= fit.n);
      grip.setAttribute('aria-orientation', fit.sides ? 'vertical' : 'horizontal');
      draw();
    };
  });
  observer = new ResizeObserver(entries => {
    if (closed || !box.isConnected) return close();
    for (const {contentRect: {width, height}} of entries) {
      if (!width || !height) continue;
      fit = layout(width, height, grips.length, lamp ? 2 : 1);
      lamp?.classList.toggle('mp-high', !fit.sides);
      Object.assign(img.style, {width:fit.width+'px',height:fit.height+'px',left:fit.left+'px',top:fit.top+'px'});
      // Keep keyboard order equal to the sliders. Visually place each bank
      // nearest its contacts and in projection order to avoid crossing stems.
      const across = fit.sides ? 'x' : 'y', along = fit.sides ? 'y' : 'x';
      const sorted = contacts.slice().sort((a,b) => a[across] - b[across]);
      const split = Math.ceil(sorted.length / 2);
      for (const start of [0,split]) {
        sorted.slice(start,start+split).sort((a,b) => a[along] - b[along])
          .forEach((c,i) => { c.slot = start+i; });
      }
      points.forEach(([x=320,y=200],i) => {
        const hit = hits[i];
        if (hit) { hit.style.left = fit.left+x*fit.scale+'px'; hit.style.top = fit.top+y*fit.scale+'px'; }
      });
      grips.forEach(update => update());
    }
  });
  observer.observe(box);
  // A hidden panel can disappear without a resize.
  if (typeof MutationObserver !== 'undefined') {
    life = new MutationObserver(() => { if (!box.isConnected) close(); });
    life.observe(doc, {childList:true, subtree:true});
  }
  return box;
}

/** Keep all eight in a single section. A prepacked pile bypasses shape
 * folding (including the envelope) and preserves the native binding order.
 * @param {Portrait} picture @param {string} name @param {PortraitBar[]} list @param {number} [track] whose microphones it has */
function panel(picture, name, list, track) {
  list.forEach(bar => bar.stand?.(false));
  const pile = root.S88Plain.h('div', { class:'rg-pile', style:{'--rows':4} }, list);
  return { cls:'inst mp-card', all:true, sections:[{ w:[1,1,99], fits:true,
    body:() => portrait(picture,name,list,{track,mics:true}), list:[Object.assign(pile,{across:2,down:99})] }] };
}

// ================================================================== a grip
const TALL = 26, REACHED = 44, NEXT = 40 /* (as near as two of them come, one over the other) */, wide = (/** @type {string} */ name) => 36 + String(name).length * 8.5;
/** arrows for the ways it goes: along one line, or anywhere @param {number} x @param {number} y @param {number} [turn] */
function arrows(x, y, turn) {
  const one = (/** @type {number} */ a) => `<path class="mp-arrow" transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(a)})" d="M-8 0H8M-4.5-3.5L-8 0L-4.5 3.5M4.5-3.5L8 0L4.5 3.5"/>`;
  return turn == null ? one(0) + one(90) : one(turn);
}
/** a microphone, small, in its capsule */
const micSign = (/** @type {number} */ x, /** @type {number} */ y) => `<path class="mp-arrow" transform="translate(${f1(x)} ${f1(y)})" d="M0-8a3 3 0 0 1 3 3v3a3 3 0 0 1-6 0v-3a3 3 0 0 1 3-3M-6-2a6 6 0 0 0 12 0M0 4v4"/>`;
/** g: {id, name, x, y: the middle of its capsule, turn, say, value, held, sign: drawn in place of its arrows}
 * @param {{id: string, name: string, label?: string, x: number, y: number, turn?: number, say: string, value: number, held: boolean, sign?: string, stem?: ModelPoint | null}} g */
function grip(g) {
  const w = wide(g.name), h = TALL, W = Math.max(REACHED, w), left = g.x - w / 2;
  return `<g class="mp-grab${g.held ? ' mp-held' : ''}" data-g="${g.id}" tabindex="0" role="slider" aria-label="${esc(g.label || g.name)}"`
    + ` aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(g.value)}" aria-valuetext="${esc(g.say)}">`
    + (g.stem ? `<path class="mp-stem" d="M${f1(g.stem[0])} ${f1(g.stem[1])}L${f1(g.x)} ${f1(g.y)}"/><circle class="mp-dot" cx="${f1(g.stem[0])}" cy="${f1(g.stem[1])}" r="4"/>` : '')
    + `<rect class="mp-ring" x="${f1(g.x - W / 2)}" y="${f1(g.y - REACHED / 2)}" width="${f1(W)}" height="${REACHED}"/>`
    + `<rect class="mp-cap" x="${f1(left)}" y="${f1(g.y - h / 2)}" width="${f1(w)}" height="${h}" rx="${h / 2}"/>`
    + (g.sign || arrows(left + 15, g.y, g.turn))
    + `<text class="mp-name" x="${f1(left + 26)}" y="${f1(g.y + 4.5)}">${esc(g.name)}</text></g>`;
}
/** a microphone's second way, for a screen reader: down. It is not a stop of the Tab key, since the arrows go both ways */
const down = (/** @type {Ear} */ id, /** @type {string} */ label, /** @type {number} */ value, /** @type {string} */ say) => `<g class="mp-grab mp-down" data-g="${id}y" tabindex="-1" role="slider" aria-orientation="vertical" aria-label="${esc(label)}"`
  + ` aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(value)}" aria-valuetext="${esc(say)}"/>`;
/** a rail: how far a part goes, with a stop at each end @param {ModelPoint[]} points */
function rail(points) {
  const first = points[0], last = points[points.length - 1], next = points[1], prior = points[points.length - 2];
  if (!first || !last || !next || !prior) return '';
  const long = Math.hypot(last[0] - first[0], last[1] - first[1]), tick = long < 40 ? 4 : 6;
  const d = points.map((p, i) => (i ? 'L' : 'M') + f1(p[0]) + ' ' + f1(p[1])).join('');
  const stop = (/** @type {ModelPoint} */ p, /** @type {ModelPoint} */ q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, x = -(q[1] - p[1]) / l * tick, y = (q[0] - p[0]) / l * tick;
    return `M${f1(p[0] - x)} ${f1(p[1] - y)}L${f1(p[0] + x)} ${f1(p[1] + y)}`; };
  const ends = stop(first, next) + stop(last, prior);
  return `<path class="mp-rail-edge" d="${d}${ends}"/><path class="mp-rail" d="${d}${ends}"/><path class="mp-rail-hit" d="${d}"/>`;
}
/** where a part's capsule stands off from the part: a side with room, clear of the others
 * @param {ModelPoint} at @param {string} name @param {number} w @param {number} h @param {Taken[]} taken @param {ModelPoint[]} [first] ways to try before the rest */
function standOff(at, name, w, h, taken, first = []) {
  const W = wide(name) / 2 + 4, H = TALL / 2 + 4, X1 = W + 26;
  /** @type {ModelPoint[]} */
  const ways = [...first, [0, 46], [0, -46], [X1, 0], [-X1, 0], [X1, 40], [-X1, 40], [X1, -40], [-X1, -40], [0, 86], [0, -86]];
  // (what is over the edge is brought in, so it is judged where it will be; and how much of another it would hide)
  const over = (/** @type {ModelPoint} */ p, /** @type {Taken} */ q) => Math.max(0, 1 - Math.abs(q.x - p[0]) / (q.w + W)) * Math.max(0, 1 - Math.abs(q.y - p[1]) / NEXT);
  const cost = (/** @type {ModelPoint} */ o) => {
    const x = at[0] + o[0], y = at[1] + o[1];
    /** @type {ModelPoint} */
    const p = [clamp(x, W, w - W), clamp(y, H, h - H)];
    return taken.reduce((n, q) => n + over(p, q) * 10, 0) + (Math.abs(p[0] - x) + Math.abs(p[1] - y)) / 100;
  };
  return ways.reduce((a, b) => (cost(b) < cost(a) ? b : a));
}
/** The microphones' capsules, each on its microphone unless the other's is there or the picture ends: then it stands off, on a stem
 * @param {Scene} z @param {Sound} patch @param {number} w @param {number} h @param {Offs} [offs] @param {Taken[]} [taken] */
function pair(z, patch, w, h, offs = {}, taken = [], always = false) {
  if (!z.on && !always) return [];
  return EARS.map(e => {
    const at = z.v.to(place(z.s, patch, e)), off = offs[e] = offs[e] || standOff(at, e, w, always ? h : h - footOf(w), taken, [[0, 0]]), W = wide(e) / 2 + 4;
    const x = clamp(at[0] + off[0], W, w - W), y = clamp(at[1] + off[1], TALL / 2 + 3, h - TALL / 2 - 2);
    taken.push({ x, y, w: W });
    return { id: e, part: at, x, y, stem: Math.hypot(x - at[0], y - at[1]) > 6 ? at : null };
  });
}
/** Every part that moves: its value, its rail, the part itself and its capsule, in the picture's own pixels.
 * offs: where each capsule stood off its part, kept while something is held so that none of them jumps to another side
 * @param {Scene} z @param {Sound} patch @param {number} w @param {number} h @param {Offs} [offs] */
function parts(z, patch, w, h, offs = {}) {
  const to = z.v.to, low = h - footOf(w);
  /** @type {Taken[]} */
  const taken = [];
  pair(z, patch, w, h, offs, taken);
  return X.moves(z.s, z.c).map(m => {
    const pts = z.picture?.points;
    const from = m.id === 'neck' ? 0 : m.id === 'touch' ? 1 : 2;
    const near = pts?.[from], end = pts?.[3];
    const onRail = (/** @type {number} */ f) => near && end ? z.project(near.map((x,i) => x + f*((end[i] ?? x)-x))) : to(m.at(f));
    const t = z.c.v(m.field), line = Array.from({ length: 25 }, (_, i) => onRail(i / 24)), at = onRail(t);
    const a = onRail(0), b = onRail(1), W = wide(m.name) / 2 + 4;
    const off = offs[m.id] = offs[m.id] || standOff(at, m.name, w, low, taken);
    taken.push({ x: at[0] + off[0], y: at[1] + off[1], w: W });
    return { ...m, onRail, t, line, a, b, part: at, value: t * 100, turn: Math.atan2(b[1] - a[1], b[0] - a[0]) * 57.2958, say: m.say(t),
      x: clamp(at[0] + off[0], W, w - W), y: clamp(at[1] + off[1], TALL / 2 + 3, low - TALL / 2 - 2) };
  });
}

// ================================================================== the pictures
/** a length in the picture's scale, and in words how it is played, or where what is held has come to
 * @param {Scene} z @param {number} w @param {number} h @param {string} say */
function foot(z, w, h, say) {
  const k = z.v.k, rule = RULES.filter(r => r * k < w * .3 && r * k >= 14).slice(-1)[0] || .02, x = w - 8 - rule * k;
  const label = rule >= 1 ? root.S88Units.metres(rule, { upTo: 2 })
    : msg('unit-centimetres-short', { value: root.S88Units.number(Math.round(rule * 100)) });
  const y = w < NARROW ? h - 26 : h - 8;
  return `<text class="mp-say" x="8" y="${h - 8}">${esc(say)}</text>`
    + `<path class="mp-rule" d="M${f1(x)} ${y - 5}v5H${w - 8}v-5"/><text class="mp-say" x="${f1(x - 6)}" y="${y}" text-anchor="end">${label}</text>`;
}
/** the picture, SVG text @param {Partial<Operator>} op @param {Sound} patch @param {number} w @param {number} h @param {More} [more] */
function draw(op, patch, w, h, more = {}) {
  patch = ready(op, patch);
  const z = scene(op, patch, w, h, more);
  if (!z) return '';
  const { s, v, t, picture, height } = z;
  const own = more.still ? [] : parts(z, patch, w, h, more.offs), held = more.held;
  const body = picture ? `<image href="${esc(picture.src)}" width="${w}" height="${height}" preserveAspectRatio="xMidYMid meet"/>` : '';
  const stems = own.map(m => `<g data-of="${m.id}">` + rail(m.line)
    + `<path class="mp-stem" d="M${f1(m.part[0])} ${f1(m.part[1])}L${f1(m.x)} ${f1(m.y)}"/><circle class="mp-dot" cx="${f1(m.part[0])}" cy="${f1(m.part[1])}" r="4"/></g>`).join('');
  // (as it lies in the picture: a piano on its side has its own width going down)
  /** @param {Ear} e @returns {ModelPoint} */
  const onIt = e => { const m = place(s, patch, e); return v.turn ? [s.d - m[1], m[0]] : v.flip ? [s.w - m[0], m[1]] : m; };
  /** @type {ModelPoint} */
  const over = v.turn ? [s.d, s.w] : [s.w, s.d];
  const spotOf = (/** @type {Ear} */ e) => { const m = onIt(e); return msg('model-pictures-mic-at', { across: X.cm(m[0]), down: X.cm(m[1]) }); };
  const taken = own.find(m => m.id === held), say = taken ? taken.say : held === 'L' || held === 'R' ? spotOf(held) : t.say(z.now);
  const still = (/** @type {ModelPoint} */ [x, y], /** @type {Ear} */ e) => `<circle class="mp-mic" cx="${f1(x)}" cy="${f1(y)}" r="9"/><text class="mp-ltr" x="${f1(x)}" y="${f1(y + 4)}">${e}</text>`;
  const ears = more.dry || !z.on ? '' : more.still ? EARS.map(e => still(v.to(place(s, patch, e)), e)).join('') : capsules(z, patch, w, h, more, onIt, over);
  return body + stems
    + own.map(m => grip({ ...m, held: held === m.id })).join('') + ears + (more.bare ? '' : foot(z, w, h, say));
}
/** the two microphones, each with a slider for either way it goes. always: also while the pair is down, waiting where it would start
 * @param {Scene} z @param {Sound} patch @param {number} w @param {number} h @param {More} more
 * @param {(e: Ear) => ModelPoint} onIt where one is on the instrument as it lies @param {ModelPoint} over how wide and deep that is */
function capsules(z, patch, w, h, more, onIt, over, always = false) {
  return pair(z, patch, w, h, more.offs, [], always).map(p => {
    const e = p.id, m = onIt(e), name = msg(e === 'L' ? 'model-pictures-left-mic' : 'model-pictures-right-mic');
    return down(e, msg('model-pictures-down', { name }), m[1] / over[1] * 100, msg('model-pictures-from-top', { far: X.cm(m[1]) }))
      + grip({ ...p, name: e, label: msg('model-pictures-across', { name }), value: m[0] / over[0] * 100, say: msg('model-pictures-from-left', { far: X.cm(m[0]) }), held: more.held === e, sign: micSign(p.x - wide(e) / 2 + 15, p.y) });
  }).join('');
}
/** the pair and nothing else, over a photograph that the page draws: up or down, they are always there to take
 * @param {Partial<Operator>} op @param {Sound} patch @param {number} w @param {number} h @param {More} more */
function drawEars(op, patch, w, h, more) {
  patch = ready(op, patch);
  const z = scene(op, patch, w, h, more);
  return z ? capsules(z, patch, w, h, more, e => { const m = place(z.s, patch, e); return z.v.flip ? [z.s.w - m[0], m[1]] : m; }, [z.s.w, z.s.d], true) : '';
}
/** what one microphone hears round itself, r at its most @param {number} kind @param {number} x @param {number} y @param {number} r */
function lobe(kind, x, y, r) {
  let d = '';
  for (let i = 0; i <= 48; ++i) {
    const a = i / 48 * 6.2832, g = kind === 0 ? 1 : kind === 1 ? .5 + .5 * Math.cos(a) : Math.abs(Math.cos(a));
    d += (i ? 'L' : 'M') + f1(x - Math.cos(a) * g * r) + ' ' + f1(y - Math.sin(a) * g * r);
  }
  return `<path class="mp-polar" d="${d}Z"/>`;
}
/** the side view's measures: the instrument's back, its front, and pixels a metre @param {ModelShape} s @param {number} w @param {number} h */
function across(s, w, h) {
  const deep = clamp(s.deep, .02, .8), k = Math.min((w - 60) / (deep + NEAR + REACH), (h - 90) / Math.min(s.d, 1.7));
  return { deep, k, x0: 14 + deep * k };
}
/** from the side: how thick it is, and how far off the microphones stand, to scale
 * @param {Partial<Operator>} op @param {Sound} patch @param {number} w @param {number} h @param {More} [more] */
function beside(op, patch, w, h, more = {}) {
  const s = X.of(op);
  if (!s) return '';
  const { deep, k, x0 } = across(s, w, h), y = (h - 60) / 2 + 6, half = Math.min(s.d, 1.7) * k * .36, d = far(patch), x = x0 + d * k;
  const r = clamp(h / 14, 14, 26), low = h - 42, on = !!mic(patch, 'micPair');
  /** @type {ModelPoint[]} */
  const line = [[x0 + NEAR * k, low], [x0 + (NEAR + REACH) * k, low]];
  const body = `<rect class="${s.heard ? 'mp-k' : 'mp-w'}" x="14" y="${f1(y - half)}" width="${f1(deep * k)}" height="${f1(half * 2)}" rx="3"/>`
    + `<path class="mp-floor" d="M${f1(x0)} 8V${f1(low + 12)}"/>`;
  if (!on) return body;
  const one = (/** @type {number} */ q) => lobe(mic(patch, 'micPattern'), x, y + q, r)
    + `<path class="mp-shaft" d="M${f1(x)} ${f1(y + q - 5)}h${f1(r * 1.4)}v10H${f1(x)}a5 5 0 0 1 0-10Z"/>`;
  const name = msg('model-pictures-distance'), W = wide(name) / 2 + 3;
  return body + `<g data-of="far">` + one(-r * 1.15) + one(r * 1.15) + rail(line) + `<path class="mp-stem" d="M${f1(x)} ${f1(y + r * 2.3)}V${f1(low)}"/></g>`
    + grip({ id: 'far', name, x: clamp(x, W, w - W), y: low, turn: 0, value: mic(patch, 'micHeight'), say: X.cm(d), held: more.held === 'far' })
    + `<text class="mp-say" x="${f1(w / 2)}" y="${h - 8}" text-anchor="middle">${esc(msg('model-pictures-off-it', { far: X.cm(d) }))}</text>`;
}

// ================================================================== on the page
/** @typedef {{svg: SVGSVGElement, id: string, t: number}} Under a picture, what in it can be moved, and its track
 * @typedef {Under & {pid: number, x: number, y: number, moved: boolean}} Pressed
 * @typedef {Pressed & {from: ModelPoint, gear: number, offs: Offs}} Dragged */
/** @type {ModelPicturesHost | null} */
let host = null;
let looked = 0;
/** @type {Dragged | null} */
let drag = null;
/** @type {Pressed | null} */
let pressed = null;
/** @type {{at: number, id?: string, t?: number}} */
let tapped = { at: -1e9 };
const said = new WeakMap(), middles = new WeakMap(), stood = new WeakMap() /* (where the capsules of a picture are) */;
const trackOf = (/** @type {number} */ t) => host?.song()?.tracks?.[t];
const patchOf = (/** @type {number} */ t) => { const tr = trackOf(t); return tr && tr.mode !== 3 ? tr.patch : null; };
/** @param {number} t @returns {Operator | null} */
const opOf = t => { const p = patchOf(t); return (root.S88?.layers?.(p) || p?.ops || [])[0] || null; };
/** the note in the middle of what the track plays: the picture shows its string, bar or pipe @param {number} t @returns {number} */
function keyOf(t) {
  const tr = trackOf(t), p = tr && Array.isArray(tr.patterns) && tr.patterns.find(q => q && q.notes && q.notes.length);
  if (!p) return 0;
  if (!middles.has(p.notes)) { const n = p.notes.map(q => q.n).sort((a, b) => a - b); middles.set(p.notes, n[n.length >> 1]); }
  return middles.get(p.notes);
}
const LOOKS = ['pos', 'posY', 'posZ', 'damp', 'snap', 'cons', 'sub', 'breath', 'dens', 'detune'];
/** @type {MicKey[]} */
const PAIR = ['micPair', ...SPOTS, 'micHeight', 'micPattern'];
const stamp = (/** @type {number} */ t, /** @type {Operator} */ op, /** @type {Sound} */ p) => [op.type, op.wave, keyOf(t), ...LOOKS.map(k => op[k]), ...PAIR.map(k => mic(p, k))].join();

/* Steps of undo: one for each drag and each putting back, and one for a run of arrow keys on one part. `turn` parts them */
let turn = 0, nudged = { id: '', at: 0 };
/** settings of the track's sound: its microphones', or its model's own
 * @param {number} t @param {Record<string, number>} set @param {string} label @param {boolean} [quiet] */
function put(t, set, label, quiet) {
  /** @type {[string | (string | number)[], number][]} */
  const fields = [];
  const p = patchOf(t), op = opOf(t);
  if (!p) return;
  if (set.micPair) { const from = op ? ready(op, p) : p; set = { ...Object.fromEntries(SPOTS.map(k => [k, mic(from, k)])), ...set }; }
  for (const [k, v] of Object.entries(set)) {
    const own = k in MIC;
    if ((own || !p.instrument) && (own ? p[k] : op?.[k]) !== v) fields.push([own ? k : ['ops', 0, k], v]);
  }
  if (fields.length) host?.command('patch.set', { fields }, { at: { track: t }, label, merge: ['mp', t, label, turn].join(':'), quiet });
  looked = 0;
}
const MICS = 'MICROPHONES';
/** the photograph that the pair lies over: where it is in their own picture, letterboxed as the page has it
 * @param {SVGSVGElement} svg @param {number} w @param {number} h @returns {Box | undefined} */
function under640(svg, w, h) {
  if (!svg.hasAttribute('data-mp-mics')) return undefined;
  const img = svg.parentElement?.querySelector('img'), a = img?.getBoundingClientRect(), b = svg.getBoundingClientRect();
  const [x, y, W, H] = a?.width && a.height ? [a.left - b.left, a.top - b.top, a.width, a.height] : [0, 0, w, h], k = Math.min(W / 640, H / 400);
  return [x + W / 2 - 320 * k, y + H / 2 - 200 * k, 640 * k, 400 * k];
}
/** a picture on the page as it is now: its scene, and what moves in it by its id
 * @param {SVGSVGElement} svg @param {number} t */
function now(svg, t) {
  const op = opOf(t);
  if (!op) return null;
  const p = ready(op, patchOf(t)), w = svg.clientWidth, h = svg.clientHeight, z = scene(op, p, w, h, { key: keyOf(t), rect: under640(svg, w, h) });
  return z && { op, p, w, h, z, part: (/** @type {string} */ id) => parts(z, p, w, h).find(m => m.id === id) };
}
/** where what is held was when it was taken, in the picture's own pixels, and how much slower than the hand it goes: a part with
 * little way to go is geared down, so that a finger can still set it */
const LEAST = 110;
/** @param {SVGSVGElement} svg @param {number} t @param {string} id @returns {{from: ModelPoint, gear: number} | null} */
function hold(svg, t, id) {
  const q = now(svg, t);
  if (!q) return null;
  if (id === 'L' || id === 'R') return { from: q.z.v.to(place(q.z.s, q.p, id)), gear: 1 };
  if (id === 'far') { const { k, x0 } = across(q.z.s, q.w, q.h); return { from: [x0 + far(q.p) * k, 0], gear: 1 }; }
  const m = q.part(id);
  if (!m) return null;
  const { a, b } = m;
  return { from: m.part, gear: Math.min(1, Math.hypot(b[0] - a[0], b[1] - a[1]) / LEAST) };
}
/** a move of what is held, to a place in the picture @param {SVGSVGElement} svg @param {number} t @param {string} id @param {number} x @param {number} y */
function to(svg, t, id, x, y) {
  const q = now(svg, t), pc = (/** @type {number} */ v) => Math.round(clamp(v * 100, 0, 100));
  if (!q) return;
  const s = q.z.s;
  if (id === 'L' || id === 'R') {
    const at = q.z.v.from([x, y]);
    return put(t, { micPair: 1, ['mic' + id + 'X']: pc(at[0] / s.w), ['mic' + id + 'Y']: pc(at[1] / s.d) }, MICS, true);
  }
  if (id === 'far') { const { k, x0 } = across(s, q.w, q.h); return put(t, { micPair: 1, micHeight: pc(((x - x0) / k - NEAR) / REACH) }, MICS, true); }
  const m = q.part(id), most = m ? X.most(m.field) : 0;
  let best = 0, least = 1e9;
  for (let i = 0; m && i <= most; ++i) {
    const p = m.onRail(i / most), d = Math.hypot(p[0] - x, p[1] - y);
    if (d < least) { least = d; best = i; }
  }
  if (m) put(t, { [m.field]: best }, m.name.toUpperCase(), true);
}
/** back to where a new sound has it @param {SVGSVGElement} svg @param {number} t @param {string} id */
function back(svg, t, id) {
  const q = now(svg, t);
  if (!q) return;
  const s0 = started(q.op, q.p, q.z.s), m = q.part(id);
  turn++;
  if (id === 'L' || id === 'R') put(t, { micPair: 1, ['mic' + id + 'X']: s0[`mic${id}X`], ['mic' + id + 'Y']: s0[`mic${id}Y`] }, MICS);
  else if (id === 'far') put(t, { micPair: 1, micHeight: MIC.micHeight }, MICS);
  else if (m) put(t, { [m.field]: root.S88.op({ type: q.op.type })[m.field] }, m.name.toUpperCase());
  turn++;
  host?.render();
}

/** @param {SVGSVGElement} svg @param {number} t */
function paint(svg, t) {
  const op = opOf(t), p = patchOf(t), w = svg.clientWidth, h = svg.clientHeight, side = svg.hasAttribute('data-mp-side');
  if (!op || !w || !h) return;
  const alone = svg.hasAttribute('data-mp-mics'), rect = under640(svg, w, h), shot = photo(op, p);
  const mine = drag && drag.t === t && drag.moved ? drag : null, held = mine?.id ?? '', offs = held && mine ? mine.offs : {};
  const key = [stamp(t, op, p), w, h, held, rect?.map(f1), shot && framed.get(shot.src)].join('|');
  if (said.get(svg) === key) return;
  said.set(svg, key);
  const had = svg.contains(doc.activeElement) && doc.activeElement?.getAttribute('data-g'), more = { key: keyOf(t), held, offs, rect };
  svg.innerHTML = side ? beside(op, p, w, h, more) : alone ? drawEars(op, p, w, h, more) : draw(op, p, w, h, more);
  if (alone) svg.classList.toggle('mp-down-pair', !mic(p, 'micPair'));
  svg.classList.toggle('mp-moving', !!held);
  if (root.S88Hold?.over) { svg.classList.add('mp-over'); for (const e of svg.querySelectorAll(OWN)) fingers(e); }
  if (!side && !held) stood.set(svg, offs);
  const z = scene(op, p, w, h, more);
  if (z) { const q = words(z, p); svg.setAttribute('aria-label', alone ? q.mics : side ? msg('model-picture-side', { microphones: q.mics }) : z.s.name + '. ' + q.how + '. ' + q.mics); }
  const g = had && gripOf(svg, had);
  if (g) g.focus({ preventScroll: true });
}
/** @returns {NodeListOf<SVGSVGElement>} */
const pictures = () => doc.querySelectorAll('svg[data-mp]');
function tick(/** @type {number | undefined} */ at) {
  const when = at || root.performance.now();
  if (!host || !doc || when - looked < 60) return;
  looked = when;
  for (const svg of pictures()) paint(svg, Number(svg.getAttribute('data-mp')) || 0);
}
/** what is taken hold of. For a finger it is so once it rests there or goes across (ui/kit/hold.js), since on a phone it may
 * only be passing over on its way down the page */
const OWN = '.mp-grab, [data-of]';
let begin = (/** @type {PointerEvent} */ _) => {}, touched = (/** @type {PointerEvent} */ _) => {};
const fingers = (/** @type {Element} */ e) => {
  const mine = (/** @type {(ev: PointerEvent) => void} */ f) => (/** @type {PointerEvent} */ ev) => { if (ev.pointerType === 'touch' && ev.target instanceof root.Element && ev.target.closest(OWN) === e) f(ev); };
  root.S88Hold.over(e, mine(ev => begin(ev)), mine(ev => touched(ev)));
};
/** The picture an event is in, and what in it can be moved, if it is on that: by its grip, its rail, or the part as drawn
 * @param {Event} ev @returns {Under | null} */
function under(ev) {
  const e = ev.target instanceof root.Element ? ev.target : null;
  /** @type {SVGSVGElement | null | undefined} */
  const svg = e?.closest('svg[data-mp]');
  if (!e || !svg) return null;
  const own = e.closest(OWN);
  const id = own?.getAttribute('data-g') || own?.getAttribute('data-of') || '';
  return { svg, id, t: Number(svg.getAttribute('data-mp')) || 0 };
}
/** @param {SVGSVGElement} svg @param {string} id @returns {SVGElement | null} */
const gripOf = (svg, id) => svg.querySelector(`.mp-grab[data-g="${id}"]`);
/** @type {ReturnType<typeof setTimeout> | undefined} */
let telling;
/** what stays was tapped: what moves shows itself, and it is said how to tell @param {SVGSVGElement} svg */
function tell(svg) {
  const any = !!svg.querySelector('.mp-grab'), say = svg.querySelector('.mp-say');
  svg.classList.remove('mp-look'); void svg.getBoundingClientRect(); svg.classList.toggle('mp-look', any);
  if (say) { say.setAttribute('role', 'status'); say.textContent = msg(any ? 'model-pictures-drag-the-blue' : 'model-pictures-nothing-moves'); }
  clearTimeout(telling);
  telling = setTimeout(() => { svg.classList.remove('mp-look'); said.delete(svg); }, 2400);
}
/** @type {Record<string, ModelPoint>} */
const STEP = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
/** an arrow key: the part goes the way the arrow points, as it lies in the picture @param {Under} q @param {ModelPoint} d @param {number} by */
function nudge(q, d, by) {
  const when = root.performance.now();
  if (nudged.id !== q.t + q.id || when - nudged.at > 1000) turn++;
  nudged = { id: q.t + q.id, at: when };
  const here = now(q.svg, q.t);
  if (!here) return;
  const at = (/** @type {MicKey} */ k) => mic(here.p, k), pc = (/** @type {number} */ v) => clamp(v, 0, 100);
  if (q.id === 'far') return put(q.t, { micPair: 1, micHeight: pc(Math.round(at('micHeight')) + (d[0] - d[1]) * by) }, MICS);
  if (q.id[0] === 'L' || q.id[0] === 'R') {
    if (q.id[1]) d = [0, d[1] - d[0]]; // (the slider that goes down only: every arrow is up or down)
    /** @type {ModelPoint} */
    const m = here.z.v.turn ? [d[1], -d[0]] : here.z.v.flip ? [-d[0], d[1]] : d, e = q.id[0];
    return put(q.t, { micPair: 1, ['mic' + e + 'X']: pc(at(`mic${e}X`) + m[0] * by), ['mic' + e + 'Y']: pc(at(`mic${e}Y`) + m[1] * by) }, MICS);
  }
  const m = here.part(q.id);
  if (!m) return;
  const { a, b } = m, most = X.most(m.field), along = (b[0] - a[0]) * d[0] + (b[1] - a[1]) * d[1];
  // (across its rail an arrow does as a slider's does: up and right for more)
  const way = Math.abs(along) > .5 ? Math.sign(along) : d[0] - d[1];
  put(q.t, { [m.field]: clamp(Math.round(m.t * most) + way * by, 0, most) }, m.name.toUpperCase());
}
function bind() {
  /** @param {PointerEvent} ev @param {Dragged} d */
  const go = (ev, d) => { const g = d.gear; to(d.svg, d.t, d.id, d.from[0] + (ev.clientX - d.x) * g, d.from[1] + (ev.clientY - d.y) * g); };
  const slack = (/** @type {PointerEvent} */ ev) => (ev.pointerType === 'touch' ? 8 : 2); // (a finger that taps is never quite still)
  const down = (/** @type {PointerEvent} */ ev, /** @type {boolean} */ sure) => {
    const q = under(ev);
    if (!q || ev.button || drag || !sure && q.id && ev.pointerType === 'touch' && root.S88Hold?.over) return;
    const at = q.id && hold(q.svg, q.t, q.id), one = { ...q, pid: ev.pointerId, x: ev.clientX, y: ev.clientY, moved: false };
    // (what stays takes nothing from the page: a finger on it scrolls, and only a tap is answered)
    if (!at) { pressed = one; return; }
    ev.preventDefault(); ev.stopPropagation();
    gripOf(q.svg, q.id)?.focus({ preventScroll: true });
    drag = { ...one, ...at, offs: stood.get(q.svg) || {} };
    turn++;
  };
  begin = ev => down(ev, true);
  touched = ev => { const q = under(ev); if (q) { gripOf(q.svg, q.id)?.focus({ preventScroll: true }); tap(q, ev); } };
  doc.addEventListener('pointerdown', (/** @type {PointerEvent} */ ev) => down(ev, false), true);
  root.addEventListener('pointermove', (/** @type {PointerEvent} */ ev) => {
    if (!drag || ev.pointerId !== drag.pid) return;
    if (!drag.moved && Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) > slack(ev)) {
      drag.moved = true;
      try { drag.svg.setPointerCapture(ev.pointerId); } catch { /* it has gone */ }
    }
    if (drag.moved) { ev.preventDefault(); go(ev, drag); }
  });
  /** two taps are two that ended, near each other and with no drag between @param {Under} q @param {PointerEvent} ev */
  function tap(q, ev) {
    const when = root.performance.now(), twice = tapped.id === q.id && tapped.t === q.t && when - tapped.at < 400;
    tapped = twice || ev.type !== 'pointerup' ? { at: -1e9 } : { at: when, id: q.id, t: q.t };
    if (twice && ev.type === 'pointerup') back(q.svg, q.t, q.id);
  }
  const end = (/** @type {PointerEvent} */ ev) => {
    if (pressed && ev.pointerId === pressed.pid) {
      if (ev.type === 'pointerup' && Math.hypot(ev.clientX - pressed.x, ev.clientY - pressed.y) <= 8) tell(pressed.svg);
      pressed = null;
    }
    if (!drag || ev.pointerId !== drag.pid) return;
    const was = drag;
    if (was.moved && ev.type === 'pointerup') go(ev, was);
    drag = null; looked = 0; turn++;
    if (was.moved) { tapped = { at: -1e9 }; host?.render(); } else tap(was, ev);
  };
  root.addEventListener('pointerup', end); root.addEventListener('pointercancel', end);
  doc.addEventListener('keydown', (/** @type {KeyboardEvent} */ ev) => {
    const d = STEP[ev.key], away = ev.key === 'Backspace' || ev.key === 'Delete';
    if ((!d && !away) || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    const q = under(ev);
    if (!q || !q.id) return;
    ev.preventDefault(); ev.stopPropagation();
    if (away) back(q.svg, q.t, q.id[0] === 'L' || q.id[0] === 'R' ? q.id[0] : q.id); else if (d) nudge(q, d, ev.shiftKey ? 1 : 5);
    tick(root.performance.now() + 100); host?.render();
  }, true);
}
/** the pair alone, over the photograph beside it: it lies over all of what holds that, and only the two take a hand
 * @param {number} t the track */
function ears(t) {
  const e = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
  e.setAttribute('class', 'mp mp-ears'); e.setAttribute('role', 'group'); e.setAttribute('data-mp', String(t)); e.setAttribute('data-mp-mics', '');
  return e;
}
/** the switch of the pair, for the corner of a photograph @param {number} t */
function micButton(t) {
  const on = !!pairOf(t).micPair, name = msg(on ? 'parts-take-the-microphones-down' : 'parts-put-up-two-microphones');
  const b = root.S88Plain.h('button', { type: 'button', class: 'mp-mics', 'data-k': 'mics', title: name, 'aria-label': msg('parts-microphones'),
    'aria-pressed': String(on), onclick: () => mics(t) });
  b.innerHTML = '<svg viewBox="-12 -12 24 24" aria-hidden="true">' + micSign(0, 0) + '</svg>';
  return b;
}
let reached = '';
/** their distance, or what they hear, from a control elsewhere: it puts them up. One gesture is one step of undo
 * @param {number} t @param {Record<string, number>} set @param {string} [gesture] */
function pairSet(t, set, gesture = '') {
  if (!gesture || gesture !== reached) turn++;
  reached = gesture;
  put(t, { micPair: 1, ...set }, MICS);
}
/** what the pair of a track is set to, all of it @param {number} t */
const pairOf = t => { const p = patchOf(t); return Object.fromEntries(PAIR.map(k => [k, mic(p, k)])); };
/** how far off, in words, at a setting from 0 to 100 @param {number} v */
const away = v => X.cm(far({ micHeight: v }));
const mics = (/** @type {number} */ t) => { const p = patchOf(t); if (p) { turn++; put(t, { micPair: mic(p, 'micPair') ? 0 : 1 }, MICS); turn++; host?.render(); } };

/** where a point of the instrument, in parts of its own width and depth, comes in a picture W by H
 * @param {Partial<Operator>} op @param {ModelPoint} at @param {number} w @param {number} h */
const spot = (op, [x, y], w, h, bare = false) => { const s = X.of(op); return s ? lie(s, w, h, bare ? 20 : footOf(w)).to([x * s.w, y * s.d]) : null; };
/** how it is played at its settings, in words @param {Partial<Operator>} op @param {Sound} patch @param {number} key */
const how = (op, patch, key) => { const z = scene(op, patch, 600, 400, { key }); return z ? words(z, patch).how : ''; };
root.S88ModelPictures = { photo, bounds, layout, portrait, panel, spot, how, ears, micSign, pair: pairSet, pairOf, away, lobe, host(/** @type {ModelPicturesHost} */ x) { if (!host && doc) { host = x; bind(); } }, tick, mics, draw, beside };
})(typeof window !== 'undefined' ? window : globalThis);
