// Model Lab. The host owns the patch, undo history and playback.
// Plain owns the InfoSlider gesture, typed input and keyboard handling.
/**
 * @typedef {typeof import('../lib/plain/index.js')} PlainKit
 * @typedef {Omit<import('../lib/plain/index.js').SemanticControlOptions, 'mid'> & {
 *   k: string, icon: string, arrow: number, up: boolean, song?: string,
 *   mid?: number, parse(input: string): number, ofSong?(value: number): number
 * }} LabSlider
 * @typedef {{
 *   S88Plain: Pick<PlainKit, 'h' | 'icon' | 'choice'>,
 *   S88Controls: {HUES: PlainKit['HUES'], ICONS: PlainKit['CONTROL_ICONS'], control(o: LabSlider): RangeControl},
 *   S88InstrumentKit: {
 *     readInstrumentState(source: string, spec: object, spl: S88SplApi):
 *       Promise<{controls: Record<string, number>}>
 *   },
 *   S88MusicLabels: {noteName(note: number, octave: boolean): string}
 * }} LabHost
 */
(function (root) {
'use strict';

const pianoParts = [
  { key: 'hammers', hue: 'grit',  icon: 'hammer', pair: ['hardness', 'strike'] },
  { key: 'strings', hue: 'pitch', icon: 'apart',  pair: ['stiffness', 'spread'] },
  { key: 'body',    hue: 'space', icon: 'room',   pair: ['decay', 'body'] },
  { key: 'setup',   hue: 'move',  icon: 'fork',   pair: ['lid', 'stretch'] },
].map(part => ({ ...part, label: 'model-lab-' + part.key, about: 'model-lab-' + part.key + '-about' }));
const touches = [[33, 'soft'], [80, 'medium'], [112, 'firm']];

// InstrumentKit validates that the SPL pairs are complete and in order.
// Only point to a physical part when the illustration supplies its position.
/**
 * @param {{groups:{label:string,about:string}[],controls:{key:string,hue:string,icon:string}[]}} spec
 */
function groups(spec) {
  return spec.groups.map(({ label, about }, index) => {
    const [first, second] = spec.controls.slice(2 * index, 2 * index + 2);
    if (!first || !second) throw Error(label);
    return {
      label, about, pair: [first.key, second.key], hue: first.hue, icon: first.icon,
    };
  });
}

// Grand 3, middle C. Interpolate STRIKE_AT between MIDI 54 and 63 in
// PianoProfiles.h, then apply the same multiplier as Piano.cpp.
const contact = (/** @type {number} */ value) => (.1105 + (60 - 54) / (63 - 54) * (.0992 - .1105)) * 2 ** ((value / 127 - .5) * 1.18);

function svg(/** @type {string} */ name, attrs, ...children) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  el.append(...children);
  return el;
}
const line = (d, stroke, width) => svg('path', { d, stroke, fill: 'none', 'stroke-width': width });

// GuitarTables.h, pickupM in the fitted courses, in centimeters from the bridge.
// Plucking distance also depends on the stopped length and the player's hand.
const pickup = {
  'electric-guitar': 4.156, 'muted-guitar': 4.472, 'finger-bass': 15.27,
  'overdriven-guitar': 4.156, 'distortion-guitar': 4.156,
  'picked-bass': 6.114, 'fretless-bass': 4.745, 'slap-bass': 5.715, 'popped-bass': 10.39,
};

function midpoint({ key, min, max }) {
  if (min < 0 && max > 0) return 0;
  if (key === 'speed') return 64;
  if (key.endsWith('pitch') || (key.endsWith('level') && min === 15)) return 50;
}

// Keep the stored integer for editing. An explicit unit in typed input
// selects the nearest display value, including nonlinear scales.
function reading(spec, item, text) {
  const { key, min, max } = item;
  const { id } = spec;
  // BuiltKind.cpp applies the zone level relative to 50 and exp2(offset / 150).
  if (id === 'gm-kit') return key.endsWith('pitch')
    ? n => (n - 50) * 8 + ' cents'
    : n => (20 * Math.log10(n / 50)).toFixed(1) + ' dB';
  if (key === 'tune' || key === 'tuning') return n => n + ' cents';
  if (key === 'strike' && id === 'concert-grand')
    return n => text('model-lab-percent', { value: (100 * contact(n)).toFixed(1) });
  if (key === 'coil' && pickup[id])
    return n => (pickup[id] * 8 ** (n / 100 - .5)).toFixed(2) + ' cm';
  // Brass.cpp slide time constant and Tonewheel.cpp target horn rate.
  // StruckKeys.cpp stops the vanes at zero.
  if (key === 'motor') return n => (n ? .8 + 7.2 * (n / 100) ** 2 : 0).toFixed(2) + ' Hz';
  if (key === 'slide') return n => (25 * 12 ** (n / 127)).toFixed(1) + ' ms';
  if (key === 'rotor') return n =>
    (n / max < .06 ? 0 : .8 * 8.4 ** Math.max(0, (n / max - .3) / .7)).toFixed(2) + ' Hz';
  // Synth.cpp multiplies by the operator and patch levels divided by 100.
  if (['level', 'raise', 'second', 'trumpets', 'bone', 'chanter', 'drone'].includes(key))
    return n => (n ? (20 * Math.log10(n / 100)).toFixed(1) : '−∞') + ' dB';
  if (key === 'speed') return n => Math.round((n - 64) * 100 / 64) + '%';
  if (key === 'pan') return n => n === 0 ? '0' : Math.abs(n) + (n < 0 ? ' L' : ' R');
  if (min === 0 && max === 100) return n => n + '%';
  return String;
}

function typed(item, format, input) {
  const clean = s => s.replace(/[\u2066-\u2069]/g, '').trim().replace('−', '-').replace(',', '.').toLowerCase();
  const s = clean(input);
  if (!s) return NaN;
  if (Number.isFinite(Number(s))) return Number(s) || 0;
  if (item.key === 'pan') {
    const pan = /^([+-]?(?:\d+\.?\d*|\.\d+))\s*([lr])$/.exec(s);
    return pan ? Math.abs(Number(pan[1])) * (pan[2] === 'l' ? -1 : 1) || 0 : NaN;
  }
  const unit = clean(format(item.max)).replace(/^[-.\d]+/, '').trim();
  if (/^-(inf|∞)\s*(db)?$/.test(s) && unit === 'db' && item.min === 0) return 0;
  const suffix = unit.startsWith('%') && s.endsWith('%') ? '%' : unit;
  if (!suffix || !s.endsWith(suffix)) return NaN;
  const amount = s.slice(0, -suffix.length).trim();
  const n = Number(amount);
  if (!amount || !Number.isFinite(n)) return NaN;
  let nearest = NaN, distance = Infinity;
  for (let i = item.min; i <= item.max; i++) {
    const d = Math.abs(parseFloat(clean(format(i))) - n);
    if (d < distance) { nearest = i; distance = d; }
  }
  return nearest;
}

// Section views. The blue part travels with the contact or valve setting.
// A second handle controls how strongly the vibrating part is driven.
const actions = {
  viola: 'bow', 'double-bass': 'bow', 'string-quartet': 'bow', 'violin-section': 'bow',
  'viola-section': 'bow', 'cello-section': 'bow', 'bass-section': 'bow', 'string-ensemble': 'bow',
  'slow-strings': 'bow', 'tremolo-strings': 'bow', fiddle: 'bow', 'bass-viol': 'bow',
  sarangi: 'bow', erhu: 'bow', jinghu: 'bow', 'bass-clarinet': 'single', contrabassoon: 'double',
  'plunger-trumpet': 'cup', 'plunger-trombone': 'cup', 'tin-whistle': 'duct',
  ney: 'jet', kaval: 'jet', quena: 'jet', 'uilleann-pipes': 'bag',
  'subtone-tenor-sax': 'single', 'growl-tenor-sax': 'single', 'funk-alto-sax': 'single',
  'reed-piano': 'tine', 'pluck-reed-piano': 'tine', 'tonewheel-organ': 'wheel',
  melodica: 'reed', sho: 'reed', khaen: 'reed', 'steel-disc': 'disc', 'bell-plate': 'bar',
  'concert-grand': 'hammer', 'steel-guitar': 'bridge', 'nylon-guitar': 'bridge',
  haegeum: 'bow', gyil: 'bar', santur: 'course', gayageum: 'zither',
  violin: 'bow', cello: 'bow',
  'french-horn': 'cup', trumpet: 'cup', cornett: 'cup', flugelhorn: 'cup',
  trombone: 'cup', tuba: 'cup', flute: 'jet',
  oboe: 'double', bassoon: 'double', clarinet: 'single', 'alto-sax': 'single',
  celesta: 'bar', marimba: 'bar', vibraphone: 'bar', 'melodic-tom': 'drum',
  'gm-kit': 'drum',
  'taiko': 'drum',
  'piccolo': 'jet',
  'recorder': 'duct',
  'pan-pipes': 'pipes',
  'blown-bottle': 'bottle',
  'shakuhachi': 'jet',
  'whistle': 'lips',
  'ocarina': 'duct',
  'muted-trumpet': 'cup',
  'brass-section': 'cup',
  'soprano-sax': 'single',
  'tenor-sax': 'single',
  'baritone-sax': 'single',
  'english-horn': 'double',
  'bagpipe': 'bag',
  'shehnai': 'double',
  'electric-guitar': 'pickup',
  'muted-guitar': 'pickup',
  'overdriven-guitar': 'amp',
  'distortion-guitar': 'amp',
  'guitar-harmonics': 'bridge',
  'upright-bass': 'bridge',
  'finger-bass': 'pickup',
  'picked-bass': 'pickup',
  'fretless-bass': 'pickup',
  'slap-bass': 'pickup',
  'popped-bass': 'pickup',
  'sitar': 'zither',
  'banjo': 'banjo',
  'shamisen': 'bridge',
  'koto': 'zither',

  'glockenspiel': 'bar',
  'music-box': 'comb',
  'xylophone': 'bar',
  'tubular-bells': 'bell',
  'kalimba': 'thumb',
  'crotales': 'disc',
  'steel-pan': 'pan',
  'dulcimer': 'course',
  'kettle-drum': 'drum',
  'agogo': 'agogo',
  'woodblock': 'block',
  'drawbar-organ': 'wheel',
  'percussion-organ': 'wheel',
  'rock-organ': 'wheel',
  'pipe-organ': 'flue',
  'harmonium': 'reed',
  'accordion': 'reed',
  'harmonica': 'reed',
  'bandoneon': 'reed',
  'upright-piano': 'hammer', 'honky-tonk-piano': 'hammer', 'electric-grand': 'hammer',
  'tine-piano': 'tine', harpsichord: 'jack', 'clav-keys': 'clav',
};

function action(spec) {
  return actions[spec.id] || (spec.controls[0].key === 'pick' ? 'bridge' : 'drum');
}

let nextDiagram = 0;

function mechanism({ spec, t, done, art, path: pathPrefix }, part, section, change, format, keyboard, anchors) {
  const uid = 'ml' + (++nextDiagram) + '-';
  /** @param {string} id */
  const ref = id => 'url(#' + uid + id + ')';
  const kit = spec.id === 'gm-kit';
  const kind = kit ? ['drum', 'disc', 'drum', 'triangle'][section] : action(spec);
  // Editorial drafting palette: warm archival materials with crisp navy-charcoal contours.
  const ink = '#203040', steel = ref('steel'), wood = ref('wood');
  const woodDark = ref('woodDark'), mahogany = ref('mahogany'), brass = ref('brass');
  const copper = ref('copper'), skin = ref('skin'), ebony = ref('ebony');
  const blue = '#1658b5', blueFace = ref('grip'), tone = '#d95b16', underfelt = '#9e3336';
  /** @param {string} id @param {[number, string, number?][]} stops */
  const grad = (id, stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1) =>
    svg('linearGradient', { id: uid + id, x1, y1, x2, y2 },
      ...stops.map(([offset, color, opacity]) => svg('stop', { offset, 'stop-color': color, ...(opacity != null && { 'stop-opacity': opacity }) })));
  /** @param {string} id @param {[number, string][]} stops */
  const rgrad = (id, stops, cx = .42, cy = .36, r = .68) =>
    svg('radialGradient', { id: uid + id, cx, cy, r },
      ...stops.map(([offset, color]) => svg('stop', { offset, 'stop-color': color })));
  const defs = svg('defs', {},
    grad('wood', [[0, '#edd0a3'], [.35, '#d4a369'], [.8, '#b57b42'], [1, '#925b2a']]),
    grad('woodDark', [[0, '#8d5b37'], [.4, '#663a21'], [1, '#442414']]),
    grad('mahogany', [[0, '#a64d32'], [.45, '#7c321f'], [1, '#501e12']]),
    grad('ebony', [[0, '#3a4654'], [.38, '#202b37'], [1, '#121922']]),
    grad('brass', [[0, '#fff0c2'], [.24, '#e5b864'], [.62, '#c08732'], [1, '#8c5d1d']]),
    grad('copper', [[0, '#f2b896'], [.28, '#cc774a'], [.7, '#994b28'], [1, '#6b2f17']]),
    grad('steel', [[0, '#eef3f7'], [.26, '#c2cdd8'], [.65, '#8a9aad'], [1, '#5c6c7f']]),
    rgrad('skin', [[0, '#fffaf0'], [.58, '#f0dfc0'], [1, '#d2b487']], .44, .34, .75),
    rgrad('feltSoft', [[0, '#fffdf8'], [.52, '#f2e8d6'], [.86, '#dfd0b6'], [1, '#c8b494']], .45, .3, .75),
    rgrad('feltHard', [[0, '#f7f1e3'], [.48, '#e3d3b8'], [.82, '#c2ab86'], [1, '#9c8360']], .48, .28, .72),
    rgrad('grip', [[0, '#3b82e6'], [.55, '#1757b8'], [1, '#0e3c85']], .38, .3, .75),
    grad('soundboard', [[0, '#f3e1ba'], [.5, '#e2c28b'], [1, '#c89b5d']], 0, 0, 1, 1),
    svg('filter', { id: uid + 'sh', x: '-20%', y: '-20%', width: '140%', height: '160%' },
      svg('feDropShadow', { dx: 0, dy: 2.2, stdDeviation: 2.2, 'flood-color': '#182430', 'flood-opacity': .18 }))
  );
  /** @param {string} d @param {string} fill @param {string} [stroke] @param {number} [width] */
  const path = (d, fill, stroke = ink, width = 1.25) =>
    svg('path', { d, fill, stroke, 'stroke-width': width });
  /** @param {number} x @param {number} y @param {number} width @param {number} height @param {string} fill @param {number} [rx] @param {string} [stroke] @param {number} [sw] */
  const rect = (x, y, width, height, fill, rx = 2, stroke = ink, sw = 1.15) =>
    svg('rect', { x, y, width, height, fill, rx, ...(stroke && { stroke, 'stroke-width': sw }) });
  /** @param {number} cx @param {number} cy @param {number} r @param {string} fill @param {string} [stroke] @param {number} [sw] */
  const dot = (cx, cy, r, fill, stroke = ink, sw = 1) =>
    svg('circle', { cx, cy, r, fill, ...(stroke && { stroke, 'stroke-width': sw }) });
  const series = (n, make) => Array.from({ length: n }, (_, i) => make(i));
  const frame = svg('g', {}), motion = svg('g', {});
  const el = svg('svg', { viewBox: anchors ? '0 0 640 400' : '0 0 420 182', 'stroke-linejoin': 'round',
    'stroke-linecap': 'round', 'data-kind': kind, class: anchors ? 'ml-pointer' : 'ml-section', role: 'group', 'aria-label': t(part.label) }, frame, motion, defs);
  const settings = spec.controls.slice(section * 2, section * 2 + 2);
  const readout = svg('text', { class: 'ml-reading', x: 210, y: 97, 'text-anchor': 'middle' });
  const tip = svg('g', { 'aria-hidden': true, visibility: 'hidden', 'pointer-events': 'none', filter: ref('sh') },
    rect(26, 70, 368, 42, ebony, 8, '#4f6073', 1), readout);
  let held;
  let values;
  const axes = [];
  // A finger on a part moves the part and not the page. (touch-action is not
  // heeded on a group inside an SVG.)
  const hold = (node, when = () => true) => node.addEventListener('touchstart',
    e => { if (when(e)) e.preventDefault(); }, { passive: false });
  const begin = [];
  const arrows = [];
  let paired = false;
  const handles = settings.map((item, i) => {
    const label = t(item.label);
    const arrow = line('M-5.5 0H5.5M-2.8 -2.8L-5.5 0L-2.8 2.8M2.8 -2.8L5.5 0L2.8 2.8', '#ffffff', 1.6);
    arrows.push(arrow);
    // A 66-unit square is at least 44 CSS pixels at the minimum diagram size.
    const handle = svg('g', { class: 'ml-grip', role: 'slider', tabindex: 0,
      'aria-label': label, 'aria-valuemin': item.min, 'aria-valuemax': item.max,
      'aria-description': t(item.low) + ' \u2013 ' + t(item.high) + '. ' + t(part.about),
      ...(pathPrefix && { 'data-song': pathPrefix + '.' + item.key, 'data-k': pathPrefix + '.' + item.key + (anchors ? '.photo' : '.grip') }),
      'data-key': item.key },
      svg('title', {}, label + ' \u00b7 ' + t(item.low) + ' \u2013 ' + t(item.high)),
      svg('rect', { x: -33, y: -33, width: 66, height: 66, fill: 'transparent' }),
      svg('circle', { cx: 0, cy: 0, r: 14, fill: '#fbf9f5', stroke: '#203040', 'stroke-opacity': .22, 'stroke-width': 1, filter: ref('sh') }),
      svg('circle', { cx: 0, cy: 0, r: 11, fill: blueFace, stroke: '#ffffff', 'stroke-width': 1.2 }), arrow);
    el.append(handle);
    keyboard(handle);
    handle.addEventListener('keydown', e => {
      const step = e.shiftKey ? 10 : 1;
      const v = values[item.key];
      const next = { ArrowLeft: v - step, ArrowRight: v + step, ArrowUp: v + step,
        ArrowDown: v - step, PageUp: v + 10, PageDown: v - 10, Home: item.min, End: item.max }[e.key];
      if (next == null) return;
      e.preventDefault();
      e.stopPropagation();
      if (change(item.key, next, 'key:' + item.key)) done?.();
    });
    begin[i] = e => {
      if (!e.isPrimary || e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      const tracks = paired ? [0, 1] : [i];
      const start = { ...values };
      const bounds = el.getBoundingClientRect();
      const scale = anchors ? Math.min(bounds.width / 640, bounds.height / 400) : Math.min(bounds.width / 420, bounds.height / 182);
      const move = ev => {
        for (const j of tracks) {
          const { key, min, max } = settings[j];
          const [dx, dy] = axes[j];
          const delta = dx ? (ev.clientX - e.clientX) / dx : (ev.clientY - e.clientY) / dy;
          const raw = start[key] + (max - min) * delta / scale;
          const v = Math.round(Math.max(min, Math.min(max, raw)));
          if (v !== values[key]) change(key, v, e.timeStamp);
        }
      };
      const end = () => {
        held = null;
        tip.setAttribute('visibility', 'hidden');
        done?.();
      };
      const cancel = () => {
        for (const { key } of settings) if (values[key] !== start[key]) change(key, start[key], e.timeStamp);
        end();
      };
      if (!root.S88Hold.start(e, { move, end, cancel })) return;
      handle.setPointerCapture?.(e.pointerId);
      handle.focus({ preventScroll: true });
      held = i;
      tip.setAttribute('transform', e.clientY < bounds.top + bounds.height / 2
        ? 'translate(0 60)' : 'translate(0 -60)');
      readout.textContent = label + '  ' + format(item)(start[item.key]);
      tip.setAttribute('visibility', 'visible');
    };
    handle.addEventListener('pointerdown', begin[i]);
    hold(handle);
    return handle;
  });
  // Let a finger land anywhere on the tool between its two grips.
  const tool = e => paired && e.target.getAttribute('stroke') !== tone;
  motion.addEventListener('pointerdown', e => { if (tool(e)) begin[0](e); });
  hold(motion, tool);
  el.append(tip);
  function draw(next) {
    values = next;
    const [a, b] = settings.map((item, i) => {
      const value = values[item.key], shown = format(item)(value);
      handles[i].setAttribute('aria-valuenow', value);
      handles[i].setAttribute('aria-valuetext', shown);
      if (held === i) readout.textContent = t(item.label) + '  ' + shown;
      return (value - item.min) / (item.max - item.min);
    });
    // Signed travel along each axis. A paired tool has two separate
    // keyboard stops but either grip can carry the tool diagonally.
    const pin = (i, x, y, dx = 140, dy = 0) => {
      if (paired) motion.setAttribute('class', 'ml-tool');
      axes[i] = [dx, dy];
      x = Math.max(34, Math.min(386, x));
      y = Math.max(34, Math.min(148, y));
      handles[i].setAttribute('transform', 'translate(' + x + ' ' + y + ')');
      handles[i].setAttribute('aria-orientation', dx ? 'horizontal' : 'vertical');
      handles[i].setAttribute('cursor', paired ? 'move' : dx ? 'ew-resize' : 'ns-resize');
      arrows[i].setAttribute('transform', dy ? 'rotate(90)' : 'rotate(0)');
    };
    const vertical = (i, x, y, travel = -90) => pin(i, x, y, 0, travel);
    frame.replaceChildren();
    motion.replaceChildren();
    const base = (...nodes) => frame.append(...nodes);
    const moving = (...nodes) => motion.append(...nodes);
    if (anchors) {
      // Both grips edit the same controls as the cutaway. Keep the stem
      // rooted on the projected contact even when the capsule moves.
      const [x,y] = anchors[section];
      paired = kind === 'bow' && section < 2;
      for (const [i,value] of [a,b].entries()) {
        const up = paired && section === i;
        const cx = Math.max(168, Math.min(472, x)) + (paired ? (i ? 60 : -60) : 0) + (up ? 0 : (value-.5)*120);
        const cy = Math.max(110, Math.min(290, y)) + (i ? 48 : -48) - (up ? (value-.5)*120 : 0);
        axes[i] = up ? [0,-120] : [120,0];
        arrows[i].setAttribute('transform', up ? 'rotate(90)' : 'rotate(0)');
        handles[i].setAttribute('aria-orientation',up ? 'vertical' : 'horizontal');
        base(line('M'+x+' '+y+'L'+cx+' '+cy,blue,3),dot(x,y,5,blue,ink,1));
        handles[i].setAttribute('transform','translate('+cx+' '+cy+') scale(1.4)');
      }
      return;
    }
    // Subtle archival drafting baseline + calibrated tick marks.
    /** @param {number} x0 @param {number} x1 @param {number} y */
    const ruler = (x0, x1, y, step = 16, h = 4) => {
      let d = `M${x0} ${y}H${x1}`;
      for (let x = x0; x <= x1; x += step) d += `M${x} ${y - h / 2}V${y + h / 2}`;
      return svg('path', { d, stroke: '#9aa4ae', 'stroke-opacity': .45, 'stroke-width': .8, fill: 'none' });
    };
    base(svg('rect', { x: 8, y: 8, width: 404, height: 166, rx: 6, fill: 'none', stroke: '#bfb8aa', 'stroke-opacity': .45, 'stroke-width': .75 }));
    const coil = (x, y) => [
      rect(x, y - 19, 66, 38, ebony, 5, ink, 1.3),
      rect(x - 10, y - 5, 86, 10, steel, 2, ink, 1.1),
      ...series(12, i => rect(x + 5 + 5 * i, y - 15, 3.2, 30, copper, 1, '#5e2912', .4)),
      svg('path', { d: `M${x + 6} ${y - 16}H${x + 60}`, stroke: '#ffffff', 'stroke-opacity': .22, 'stroke-width': 1 }),
    ];
    const wave = (x, y, w, amp) =>
      line(`M${x} ${y}q${w / 4} ${-amp} ${w / 2} 0t${w / 2} 0`, tone, 2.5);
    const id = spec.id;
    const upright = id === 'upright-piano' || id === 'honky-tonk-piano';
    const bridges = id === 'koto' || id === 'gayageum';
    const frets = id !== 'fretless-bass' && id !== 'upright-bass' && id !== 'shamisen' && !bridges;
    const plate = ['celesta', 'vibraphone', 'glockenspiel'].includes(id) ? steel : wood;
    const resonators = () => {
      if (id === 'gyil') {
        for (let i = 0; i < 5; i++) {
          const x = 80 + 64 * i;
          base(rect(x - 11, 96, 22, 25, wood), dot(x, 139 - i * 2, 27 - i, copper), dot(x + 8, 140 - i * 2, 7, skin));
        }
      } else if (id === 'celesta') base(...series(4, i => rect(62 + i * 75, 98, 70, 61, wood, 4)),
        ...series(4, i => rect(71 + i * 75, 108, 52, 40, ebony, 4)));
      else if (id !== 'glockenspiel') base(...series(6, i => rect(68 + i * 50, 96, 34, 69 - i * 5, steel, 6)));
    };
    const fHole = (x, y) => path(`M${x} ${y}c-14 -19 -23 19 5 0s21 18 5 11`, 'none', ink, 4.5);
    // Three successive attacks show variation independently of loudness.
    const strokes = (x, y, variation) => base(...series(3, i => {
      const h = 17 + (i - 1) * variation * 14;
      return rect(x + 20 * i, y - h, 10, 2 * h, blueFace, 4, ink, .8);
    }));
    // Sculpted 3-layer piano hammer head: mahogany core -> crimson underfelt -> wool crown.
    // As hardness (h: 0..1) rises, the felt compresses from plump/fluffy to tight/dense.
    /** @param {number} cx @param {number} cy @param {number} h */
    const drawHammerHead = (cx, cy, h, angle = 0, tack = false) => {
      const plump = 1 - h; // 1 = soft fluffy, 0 = hard compact
      const wTop = 18 + 7 * plump;      // half-width of felt shoulders
      const crownY = cy - (26 + 8 * plump);
      const feltFill = h > .55 ? ref('feltHard') : ref('feltSoft');
      const g = svg('g', { transform: `rotate(${angle} ${cx} ${cy})`, filter: ref('sh') });
      // Outer wool felt pear silhouette
      g.append(path(
        `M${cx - 10} ${cy + 14}` +
        `C${cx - wTop} ${cy + 4} ${cx - wTop - 2} ${cy - 14} ${cx - 8} ${crownY + 4}` +
        `Q${cx} ${crownY - 5 - 3 * plump} ${cx + 8} ${crownY + 4}` +
        `C${cx + wTop + 2} ${cy - 14} ${cx + wTop} ${cy + 4} ${cx + 10} ${cy + 14}Z`,
        feltFill, ink, 1.3));
      // Subtle wool fiber hatching when soft, tight sheen arc when hard
      if (plump > .25) {
        g.append(svg('path', {
          d: `M${cx - wTop + 5} ${cy - 4}q5 -8 10 -12M${cx + wTop - 5} ${cy - 4}q-5 -8 -10 -12M${cx - 12} ${cy - 14}q12 -6 24 0`,
          stroke: '#b59f80', 'stroke-opacity': (.18 + .32 * plump).toFixed(2), 'stroke-width': 1, fill: 'none',
        }));
      }
      if (h > .35) {
        g.append(svg('path', {
          d: `M${cx - 8} ${crownY + 5}Q${cx} ${crownY - 3} ${cx + 8} ${crownY + 5}`,
          stroke: '#ffffff', 'stroke-opacity': (.35 + .45 * h).toFixed(2), 'stroke-width': (1 + 1.4 * h).toFixed(1), fill: 'none',
        }));
      }
      // Crimson underfelt compression band
      g.append(path(
        `M${cx - 7.5} ${cy + 12}` +
        `C${cx - 14 - 3 * plump} ${cy + 3} ${cx - 13 - 2 * plump} ${cy - 9} ${cx - 5} ${cy - 14 - 2 * plump}` +
        `Q${cx} ${cy - 18 - 2 * plump} ${cx + 5} ${cy - 14 - 2 * plump}` +
        `C${cx + 13 + 2 * plump} ${cy - 9} ${cx + 14 + 3 * plump} ${cy + 3} ${cx + 7.5} ${cy + 12}Z`,
        underfelt, '#5d1c1e', .9));
      // Tapered mahogany wood molding core
      g.append(path(
        `M${cx - 5} ${cy + 12}L${cx - 7.5} ${cy + 1}Q${cx - 6} ${cy - 9} ${cx} ${cy - 11}Q${cx + 6} ${cy - 9} ${cx + 7.5} ${cy + 1}L${cx + 5} ${cy + 12}Z`,
        mahogany, ink, .9));
      // Optional brass thumb-tack pin for honky-tonk prepared piano
      if (tack) {
        g.append(path(`M${cx - 5} ${crownY + 1}Q${cx} ${crownY - 3} ${cx + 5} ${crownY + 1}Z`, brass, ink, .9));
      }
      return g;
    };
    const key = settings[0].key;
    const second = settings[1].key;
    if (kind === 'bow' && section < 2) {
      // Across the strings, seen down the neck. In the side view the
      // bridge is on the left and the fingerboard runs off to the right.
      if (!section) {
        paired = true;
        const x = 18 + b * 92, y = 70 + 27 * a;
        base(
          path('M48 161Q210 42 372 161L345 170Q210 82 75 170Z', wood, ink, 1.4),
          path('M68 164Q210 66 352 164', 'none', '#7d4d24', 1.1),
          ...(id === 'haegeum' ? [178, 231] : [97, 169, 241, 313]).map((sx, i) => dot(sx, id === 'haegeum' ? 112 : [133, 113, 113, 133][i], 4.5, ebony, steel, 1)));
        // Pernambuco bow stick, tensioned horsehair ribbon, ebony frog with pearl eye
        moving(
          line(`M${x} ${y}Q204 ${209 - y} ${x + 280} ${y}`, '#f7efe0', 5.5),
          line(`M${x} ${y}Q204 ${209 - y} ${x + 280} ${y}`, '#b79e72', 1),
          line(`M${x} ${y - 10}q140 -55 280 2`, mahogany, 5.5),
          rect(x, y - 27, 48, 28, ebony, 4, ink, 1.2),
          dot(x + 24, y - 13, 4.5, skin, brass, .9),
          rect(x + 269, y - 14, 13, 16, skin, 2, ink, 1),
          dot(205, 106, 6.5, tone, '#ffffff', 1.5),
          wave(154, 106, 103, Math.abs(values.speed - 64) / 64 * (12 + 23 * a)));
        vertical(0, x + 24, 95 - 52 * a);
        pin(1, x + 275, y - 6, 92);
      } else {
        const x = 96 + a * 155, y = 121 - b * 36;
        base(
          ruler(50, 390, 148, 24, 4),
          rect(34, 124, 352, 20, wood, 6),
          path('M38 124L52 71H65L80 124Z', wood, ink, 1.3),
          dot(59, 98, 5, '#593319', ink, .8),
          path('M235 111L395 82V107L235 122Z', ebony, ink, 1.2),
          line('M21 88L55 74H399', steel, 2.2));
        moving(rect(x - 12, 22, 24, 50, blueFace, 6), line(`M${x - 10} 72h20`, wood, 6),
          wave(58, 74, 330, 47 - b * 38), rect(297, y - 10, 55, 18, blueFace, 7));
        pin(0, x, 45, 155); vertical(1, 325, y);
      }
    } else if (key === 'position') {
      const x = 90 + 170 * a, y = 65 - 44 * b;
      base(ruler(34, 384, 152, 28, 5), rect(23, 94, 371, 51, woodDark, 4),
        ...series(11, i => rect(38 + i * 28, 84, 5, 17, steel, 1, ink, .7)),
        line('M27 84H391', steel, 2.6));
      moving(rect(x - 17, 19, 34, 65, blueFace, 15), rect(314, y, 55, 19, ebony, 7),
        wave(x, 84, 390 - x, 13 + b * 38));
      pin(0, x, 50, 170); vertical(1, 342, y + 13, -44);
    } else if (key === 'decay' && kind === 'hammer') {
      // Soundboard ribs carry the bridge. Ring time controls the tail.
      base(rect(21, 20, 378, 142, ref('soundboard'), 12, ink, 1.3),
        ...series(7, i => line(`M${46 + i * 48} 150l41 -118`, '#b7894f', 6)),
        ...series(7, i => line(`M${46 + i * 48} 150l41 -118`, '#f6dfaf', 1.4)),
        path('M42 100Q198 71 377 92', 'none', ebony, 10),
        path('M42 100Q198 71 377 92', 'none', '#5c6b78', 1.5));
      const end = 123 + 147 * a;
      moving(...series(14, i => {
        const r = (18 + 37 * b) * Math.exp(-i / 8);
        return line(`M${50 + i * (end - 50) / 13} ${93 - r}v${2 * r}`, tone, 5.2);
      }), wave(280, 91, 99, 18 + b * 72));
      pin(0, end, 92, 147); vertical(1, 355, 79 - 43 * b);
    } else if (key === 'lid') {
      const y = 28 + a * 69;
      base(ruler(42, 376, 152, 24, 4),
        rect(35, 106, 346, 35, ebony, 6),
        rect(55, 134, 16, 32, ebony, 2), rect(339, 134, 16, 32, ebony, 2),
        rect(45, 103, 326, 5, brass, 1.5, ink, .7));
      moving(line(`M41 101L376 ${y}`, ebony, 8), line(`M41 101L376 ${y}`, '#4f6073', 1.5),
        dot(41, 101, 7, brass),
        line(`M235 101L299 ${101 + (y - 101) * .77}`, wood, 5.5),
        line(`M70 ${121 + 25 * b}Q172 124 213 ${121 - 25 * b}`, tone, 3.5));
      pin(0, 259 + 111 * a, y, 111); pin(1, 70 + 136 * b, 121 + 25 * b);
    } else if (key === 'slide') {
      const x = 95 + a * 98;
      base(path('M42 57H266Q330 57 381 21V98Q330 72 266 72H42Z', brass, ink, 1.4),
        line('M42 127H170M42 89H170', brass, 9));
      moving(line(`M${x - 60} 89h78a19 19 0 0 1 0 38h-78`, blueFace, 8.5),
        path(`M${376 - b * 70} 64L395 36V93Z`, steel, ink, 1.2), wave(45, 65, 244, 16));
      pin(0, x + 37, 108, 98); pin(1, 302 + 80 * b, 124, 80);
    } else if (key === 'tongue' && kind === 'cup') {
      const x = 164 - 115 * a;
      base(line('M23 91H398', steel, 1.5), ruler(28, 390, 152, 24, 4));
      moving(...series(46, i => {
        const u = 27 + 8 * i;
        const h = u < x ? 52 * (u - 23) / (x - 23) : 44 + 19 * b * Math.sin(i * 1.5);
        return rect(u, 91 - h, 4.5, 2 * h, tone, 1, 'none', 0);
      }));
      vertical(0, 112, 144 - 73 * a); vertical(1, 333, 75 - 40 * b);
    } else if (key === 'reed') {
      // The reed flexes less as it stiffens. The attack has its own rise time.
      base(rect(26, 94, 146, 20, ebony, 3), rect(26, 73, 39, 21, steel, 2), ruler(216, 392, 148, 22, 4));
      moving(line(`M59 85Q119 85 178 ${39 + 40 * a}`, wood, 5 + 6.5 * a),
        line(`M216 138L${358 - 118 * b} 54H394`, tone, 4.5));
      pin(0, 48 + 115 * a, 112, 115); pin(1, 245 + 118 * b, 137, 118);
    } else if (key === 'noise' || key === 'knock' || second === 'knock') {
      const impact = second === 'knock' ? b : a;
      base(line('M22 91H395', steel, 1.5), ruler(26, 390, 152, 26, 4));
      moving(...series(8, i => {
        const h = 4 + impact * (65 - 6 * i) * (i % 2 ? .6 : 1);
        return rect(36 + i * 9, 91 - h, 4.8, 2 * h, tone, 1, 'none', 0);
      }));
      if (key === 'spread' || key === 'octave') {
        moving(wave(128, 70, 248, 50), wave(128, 118, key === 'octave' ? 124 : 248 - 45 * a, key === 'octave' ? a * 50 : 50));
        pin(0, 183 + 148 * a, 73); vertical(1, 63, 144 - b * 58);
      } else if (key === 'ring') {
        moving(...series(19, i => wave(118 + 14 * i, 91, 14, 72 * Math.exp(-i / (2 + 20 * a)))));
        pin(0, 181 + a * 168, 55); vertical(1, 63, 144 - b * 58);
      } else {
        moving(wave(124, 91, 139, second === 'level' ? 84 * b : 45));
        if (second !== 'level') strokes(282, 91, b);
        vertical(0, 69, 148 - a * 99); vertical(1, 365, 136 - 91 * b);
      }
    } else if (key === 'tuning') {
      const w = 187 - 88 * a, angle = b * Math.PI / 2;
      base(rect(29, 26, 182, 15, steel, 2), rect(258, 60, 118, 105, steel, 9),
        rect(270, 68, 94, 86, ebony, 6), ruler(34, 212, 152, 22, 4));
      moving(wave(218 - w, 91, w, 53),
        line(`M317 101l${-40 * Math.cos(angle)} ${40 * Math.sin(angle)}M317 101l${40 * Math.cos(angle)} ${-40 * Math.sin(angle)}`, blueFace, 8),
        dot(317, 101, 6, brass));
      pin(0, 218 - w, 91, 88); vertical(1, 367, 130 - 88 * b);
    } else if (second === 'tune' || second === 'tuning') {
      // Precision scope plate comparing two strings against a fixed reference.
      const width = 98 + (.5 - b) * 20;
      base(rect(20, 20, 380, 142, steel, 14, ink, 1.3), rect(34, 32, 352, 118, ebony, 8, '#0c1218', 1.2));
      base(svg('path', { d: 'M55 91H367M210 40V142M112 40V142M308 40V142', stroke: '#4d6175', 'stroke-opacity': .45, 'stroke-width': .8 }));
      for (let i = 0; i < 3; ++i) {
        base(line('M' + (63 + i * 98) + ' 91q24.5 -58 49 0t49 0', '#7e93a8', 1.6));
        const amount = key !== 'level' ? 58 + (i - 1) * a * 30 : 15 + a * 71;
        moving(wave(210 + width * (i - 1.5), 91, width, amount));
      }
      vertical(0, 81, 84 - 42 * a); pin(1, 260 + 74 * b, 137, 74);
    } else if (key === 'rotor') {
      // Horn and scanner.
      const phi = 1.4 - 2.8 * a;
      base(dot(116, 90, 72, ebony), dot(116, 90, 61, steel),
        dot(311, 90, 64, ebony), ...series(16, i =>
          dot(311 + 49 * Math.cos(i * Math.PI / 8), 90 + 49 * Math.sin(i * Math.PI / 8), 5.5, brass)));
      moving(svg('g', { transform: 'rotate(' + (phi * 180 / Math.PI) + ' 116 90)' },
        path('M59 68Q116 106 173 68V112Q116 74 59 112Z', skin), dot(116, 90, 12, tone, '#fff', 1.2)),
        line('M311 90L' + (311 + 48 * Math.sin(2.8 * b - 1.4)) + ' ' + (90 - 48 * Math.cos(2.8 * b - 1.4)), tone, 5.5));
      vertical(0, 116 + 53 * Math.cos(phi), 90 + 53 * Math.sin(phi), -108);
      pin(1, 311 + 48 * Math.sin(2.8 * b - 1.4), 90 - 48 * Math.cos(2.8 * b - 1.4));
    } else if (key === 'click') {
      const y = 34 + 55 * a;
      base(rect(30, 101, 141, 14, wood), dot(151, 94, 7, ebony),
        line('M42 57L151 ' + y, steel, 8.5), dot(42, 57, 9, ebony),
        rect(232, 24, 150, 134, ebony, 14), dot(307, 91, 56, steel), dot(307, 91, 45, '#19222c'));
      moving(dot(307, 91, 12 + b * 27, tone, '#ffd5b8', 1.2), line('M154 102H211V91H232', tone, 2.8));
      pin(0, 44 + 107 * a, 128, 107); pin(1, 319 + b * 27, 91);
    } else if (key === 'bank' || key === 'second' || key === 'chanter' || key === 'trumpets') {
      for (let i = 0; i < 2; ++i) {
        const y = 48 + i * 87, amount = i ? b : a;
        if (key === 'chanter' && i) base(...series(3, j => rect(40, y - 24 + 18 * j, 331 - 62 * j, 13, woodDark)));
        else if (key === 'chanter' || key === 'trumpets')
          base(path(`M36 ${y - 9}h270q42 0 77 -25v68q-35 -25 -77 -25H36Z`, key === 'chanter' ? wood : brass, ink, 1.3));
        else base(...series(12, j => rect(45 + j * 28, y - 29 + j, 16, 56 - j * 2, steel, 4)),
          rect(35, y - 24, 348, 8, ebony, 2));
        const gain = key === 'bank' ? (i ? 1 - a : a) * (1 - .5 * b) : amount;
        moving(wave(50, y, 309, 62 * gain));
        pin(i, 83 + 233 * amount, y, 233);
      }
    } else if (key === 'coils') {
      const select = Math.min(3, Math.floor(values.coils / 25));
      base(line('M22 83H395', steel, 2.8), ...coil(83, 111), ...coil(195, 52),
        ...series(4, i => dot(45 + i * 39, 40, 7, i === select ? tone : steel)));
      if (select !== 1) moving(line('M90 94H142', tone, 4.5));
      if (select !== 0) moving(line('M202 69H254', select === 3 ? blue : tone, 4.5));
      moving(rect(305, 126 - 44 * b, 60, 14, wood, 3), wave(35, 82, 309, 42 - 38 * b));
      pin(0, 45 + 39 * select, 40, 117); vertical(1, 335, 134 - 44 * b);
    } else if (key === 'reach') {
      const x = 175 + 126 * a;
      base(rect(34, 89, 354, 55, wood, 5), rect(61, 70, 10, 47, ebony, 2), line('M30 72H390', steel, 2.5));
      moving(path(`M${x} 86q-47 -53 0 -49q47 -4 0 49`, blueFace, ink, 1.2),
        line(`M66 72L${x} 86L388 72`, tone, 2.8),
        rect(45, 16 + 37 * b, 63, 20, '#ce805b', 10), wave(66, 73, 317, 42 - 37 * b));
      pin(0, x, 51, 126); pin(1, 45 + 95 * b, 128, 95);
    } else if (key === 'fret' || second === 'neck') {
      const hand = key === 'fret' ? a : b, x = 55 + 133 * hand;
      base(rect(24, 89, 214, 47, woodDark, 4), ...series(7, i => rect(42 + i * 29, 83, 4, 53, steel, 1)),
        line('M26 81H230', steel, 2.6));
      moving(rect(x - 12, 20, 24, 62, blueFace, 12));
      if (key === 'fret') {
        base(rect(270, 21, 125, 140, ebony, 8), dot(333, 91, 52, steel));
        moving(wave(281, 91, 104, 21 + 68 * b));
        vertical(1, 333, 135 - 82 * b);
      } else {
        moving(...series(10, i => wave(242 + i * 15, 91, 15, 86 * Math.exp(-i / (1 + 13 * a)))));
        pin(0, 260 + 115 * a, 47);
      }
      pin(key === 'fret' ? 0 : 1, x, 50, 133);
    } else if (key === 'coil' && pickup[id]) {
      const x = 69 + a * 147;
      base(rect(22, 89, 376, 68, mahogany, 9), line('M29 78H391', steel, 2.6), ...coil(x - 33, 111));
      if (frets) base(...series(6, i => rect(254 + 25 * i, 85, 4, 65, steel, 1)));
      strokes(270, 43, b);
      moving(wave(37, 77, 335, 33));
      pin(0, x, 111, 147); vertical(1, 360, 122 - 83 * b);
    } else if (key === 'tube' || key === 'tubes' || key === 'kettle') {
      if (kind === 'bar') {
        resonators();
        base(rect(46, 72, 324, 16, plate, 3), rect(58, 91, 302 * (1 - a), 9, ebony, 2));
      } else base(path('M52 72Q210 256 368 72Z', copper, ink, 1.4), line('M46 72H374', ebony, 5));
      moving(wave(80, 124, 251, 55 * a), ...series(15, i => wave(65 + 20 * i, 58, 20, 60 * Math.exp(-i / (1 + 18 * b)))));
      vertical(0, 105, 146 - 45 * a); pin(1, 216 + 138 * b, 46);
    } else if (key === 'stiffness') {
      base(rect(34, 26, 14, 129, woodDark, 2), rect(368, 26, 14, 129, woodDark, 2), ruler(48, 368, 158, 28, 4));
      for (let i = 0; i < 3; ++i) {
        const y = 50 + i * 43;
        base(line(`M48 ${y}H368`, steel, 1.2 + 3.8 * a));
        if (id === 'electric-grand') base(rect(333, y - 12, 33, 24, ebony, 3));
        if (second === 'ring') {
          moving(...series(10, j => wave(48 + j * 32, y, 32, 35 * Math.exp(-j / (1 + 14 * b)))));
        } else moving(wave(48, y, 301 + (1 - i) * 18 * b, 31));
      }
      vertical(0, 95, 133 - 79 * a); pin(1, 211 + 130 * b, 133);
    } else if (key === 'body' || key === 'coil') {
      if (id === 'haegeum') {
        base(rect(60, 82, 325, 18, wood, 6), dot(107, 91, 73, copper), dot(107, 91, 65, skin),
          rect(99, 63, 10, 57, woodDark, 2), line('M26 79H384M26 103H384', steel, 1.8));
      } else if (kind === 'bow' || id === 'upright-bass') {
        base(path('M22 91Q30 0 128 32Q177 65 229 28Q378 -14 397 91Q378 195 229 154Q177 117 128 150Q30 182 22 91Z', wood, ink, 1.5),
          fHole(203, 56), fHole(203, 122), rect(225, 59, 10, 64, skin, 2));
      } else if (kind === 'banjo' || id === 'shamisen') {
        base(rect(62, 18, 288, 146, skin, kind === 'banjo' ? 73 : 19), line('M30 91H382', steel, 2.5));
      } else if (id === 'sitar') {
        base(dot(117, 90, 77, wood), rect(131, 53, 255, 75, wood, 12),
          ...series(6, i => line(`M${204 + i * 29} 56q-16 32 0 68`, brass, 4.5)),
          ...series(7, i => line(`M94 ${61 + 9 * i}H382`, steel, 1.3)),
          rect(86, 51, 35, 76, skin, 12));
      } else if (kind === 'course' || bridges) {
        base(path('M25 149L74 32H343L392 149Z', wood), ...series(9, i => line(`M75 ${50 + 10 * i}H344`, skin, 1.8)));
        if (bridges) base(...series(8, i => path(`M${100 + 26 * i} ${52 + 10 * i}l9 -15 9 15Z`, ebony)));
        else base(line('M128 45V138M278 45V138', ebony, 5));
      } else base(rect(30, 23, 355, 136, ref('soundboard'), 34), dot(205, 91, 54, ebony));
      moving(wave(42, 87, 202, 24 + 82 * a));
      if (second === 'touch') strokes(267, 90, b);
      else moving(...series(3, i => wave(242, 65 + 29 * i, 125, 39 * b)));
      vertical(0, 101, 131 - 82 * a); vertical(1, 352, 131 - 82 * b);
    } else if (key === 'brass' || key === 'valve') {
      const horn = second === 'hand', cornett = id === 'cornett';
      if (key === 'brass') {
        const n = second === 'players' ? 1 + Math.round(3 * b) : 1;
        base(ruler(33, 390, 152, 24, 4));
        for (let i = 0; i < n; i++) {
          const y = 91 + (i - (n - 1) / 2) * 35;
          moving(...series(3, j => line(`M${33 + j * 69} ${y + 13}q${30 - a * 29} -50 69 0`, tone, 3.2)));
        }
        vertical(0, 69, 139 - 90 * a);
        if (second === 'players') { pin(1, 252 + 115 * b, 91, 115); return; }
      } else {
        base(rect(24, 83, 219, 20, cornett ? wood : brass, 3));
        if (cornett) base(...series(5, i => dot(52 + i * 39, 93, 6, ebony)), dot(130, 93, 6 * a, skin));
        else if (horn) base(dot(128, 93, 43, ebony), line(`M90 ${93 - 29 * a}L166 ${93 + 29 * a}`, brass, 12));
        else base(rect(85, 55, 41, 94, ebony, 3), rect(93, 25 + 32 * a, 25, 87, steel, 2), rect(82, 25 + 32 * a, 47, 10, brass, 3));
        pin(0, 53 + 128 * a, 40, 128);
      }
      if (second === 'attack') {
        moving(line(`M241 139L${374 - 109 * b} 53H394`, tone, 5));
        pin(1, 269 + 107 * b, 139, 107);
      } else {
        base(path('M233 82Q326 82 381 26V160Q326 108 233 108Z', cornett ? wood : brass, ink, 1.4));
        if (horn) {
          const x = 372 - 64 * b;
          moving(path(`M405 132L${x} 112q-17 -7 -24 -31q-2 -10 9 -8l15 9l-8 -33q0 -15 13 -9L405 91Z`, '#c78466', ink, 1.2));
        }
        else moving(path(`M${367 - 71 * b} 95L394 67V123Z`, steel, ink, 1.2));
        pin(1, 252 + 111 * b, 142, 111);
      }
    } else if (key === 'roll' || key === 'press') {
      const roll = key === 'press' ? b : a, n = roll ? 3 + Math.round(10 * roll) : 1;
      const gain = second === 'velocity' ? 1 - .7 * b : second === 'raise' ? .3 + .7 * b : 1;
      if (key === 'press') {
        base(path('M30 105Q105 164 180 105Z', wood, ink, 1.3));
        moving(line(`M30 105Q105 ${105 + 34 * a} 180 105`, skin, 6.5), rect(92, 62 + 17 * a, 26, 43, blueFace, 12));
      }
      base(line('M29 91H393', steel, 1.6));
      moving(...series(n, i => {
        const span = key === 'press' ? 191 : 348;
        const x = 386 - span + i * span / n, width = Math.min(103, (span - 10) / n) * (key === 'press' ? 1 - .38 * a : 1);
        return wave(x, 91, width, 92 * gain);
      }));
      pin(0, 45 + a * 123, 46); pin(1, 242 + b * 123, 135);
    } else if (key === 'ring') {
      // Plucked strings decay while sympathetic strings ring on.
      base(line('M32 59H386M32 121H386', steel, 1.6), ruler(32, 386, 152, 26, 4));
      moving(...series(16, i => wave(34 + 22 * i, 59, 22, 56 * Math.exp(-i / (1 + 23 * a)))));
      if (second === 'touch') strokes(241, 127, b);
      else moving(...series(5, i => wave(44 + 65 * i, 121, 65, 51 * b)));
      pin(0, 45 + a * 123, 45); vertical(1, 332, 144 - 56 * b);
    } else if (key === 'pulse' || key === 'tremolo' || key === 'shake' || key === 'throat' || key === 'expression') {
      if (key === 'expression') strokes(86, 91, a);
      else if (key === 'throat') {
        base(path(`M26 64Q108 ${-10 + 68 * a} 186 64V118Q108 ${192 - 68 * a} 26 118Z`, skin, woodDark, 1.4));
        moving(wave(37, 91, 135, 16 + 33 * a));
      } else moving(...series(3, i => wave(26 + i * 56, 91, 56, 68 * a)));
      if (second === 'touch') strokes(281, 91, b);
      else if (second === 'temper') moving(wave(222, 78, 138, 39), wave(222, 109, 138 - 32 * b, 39));
      else moving(...series(13, i => wave(220 + i * 13, 91, 13, b * (second === 'flutter' ? 44 : 20 + 36 * Math.sin(7 * i)))));
      pin(0, 45 + a * 123, 44); pin(1, 242 + b * 123, 139);
    } else if (second === 'pan' || key === 'pan') {
      const where = key === 'pan' ? a : b, level = key === 'pan' ? b : a;
      const x = 92 + where * 236;
      base(...[22, 345].flatMap(left => [rect(left, 27, 53, 128, ebony, 7),
        dot(left + 26, 58, 13, steel), dot(left + 26, 111, 21, steel), dot(left + 26, 111, 10, ebony)]));
      moving(wave(84, 90, 252, key === 'touch' ? 34 : 14 + level * 72), line('M' + x + ' 71v55', tone, 3.8));
      if (key === 'touch') strokes(215, 54, a);
      pin(key === 'pan' ? 0 : 1, x, 125); vertical(key === 'pan' ? 1 : 0, 146, 55 - level * 21);
    } else if (['cup', 'single', 'double', 'bag'].includes(kind)) {
      const y = 64 + b * 21, x = 82 + a * 30;
      if (kind === 'cup') {
        if (id === 'cornett') {
          base(path('M137 50Q167 81 201 81L383 52V128L201 99Q167 99 137 130Z', wood, ink, 1.3),
            path('M138 62Q166 87 201 87L383 67V113L201 93Q166 93 138 118Z', ebony),
            ...series(5, i => dot(235 + 31 * i, 76 - i * 5, 6, ebony)));
        } else base(path('M141 25Q172 72 227 72H317Q353 72 384 37V145Q353 106 317 106H227Q172 106 141 152',
          brass, ink, 1.4), path('M144 45Q171 81 227 81H326L375 60V121L326 97H227Q168 97 144 134Z', ebony),
          rect(132, 18, 18, 55, wood, 7), rect(132, 106, 18, 55, wood, 7));
        moving(path(`M51 32Q157 44 126 ${y}L48 70M51 148Q157 136 126 ${180 - y}L48 109`, '#c98567', ink, 1.2));
      } else {
        const both = kind !== 'single';
        if (id === 'clarinet') base(rect(192, 64, 194, 52, ebony, 3), rect(210, 76, 176, 28, skin, 2));
        else base(path('M192 64L386 44V136L192 116Z', ebony), path('M210 76L386 58V122L210 104Z', skin));
        if (!both) base(...series(5, i => rect(216 + 7 * i, 58, 4, 64, brass, 1)));
        if (kind === 'bag') base(rect(14, 22, 202, 136, '#8f3a38', 45), rect(189, 54, 29, 72, woodDark, 3));
        const top = both ? y : 84;
        moving(path(`M117 ${top}Q188 49 215 61V77L117 ${top + 4}Z`, both ? wood : ebony),
          path(`M117 ${180 - y}Q188 131 215 119V103L117 ${176 - y}Z`, wood));
      }
      moving(...series(3, i => line(`M${x - 46} ${82 + i * 8}L113 90H199`, tone, 1.8)),
        wave(199, 90, 176, a * 21));
      pin(0, x - 46, 90);
      vertical(1, 146, 188 - y, -72);
    } else if (key === 'jet') {
      const x = 91 + 107 * a;
      base(line('M30 91H207M228 141H393', steel, 1.6), ruler(34, 204, 152, 22, 4));
      moving(...series(3, i => line(`M35 ${83 + 8 * i}H${x}`, tone, 2.5)),
        path(`M${x} 91l20 -19v38Z`, ebony),
        line(`M233 139L${371 - 110 * b} 56H394`, tone, 4.5));
      pin(0, x, 91, 107); pin(1, 269 + 107 * b, 139, 107);
    } else if (kind === 'lips') {
      base(path('M28 89C26 19 159 11 237 47L333 60L377 82H301Q190 34 70 90Q203 150 301 98H377L333 124L237 137C130 179 28 154 28 89Z', '#c57a5e', ink, 1.3));
      moving(wave(68, 91, 191, 24 + 66 * a), ...series(3, i => line(`M236 ${86 + i * 4}H350l46 ${23 - 46 * b}`, tone, 2.5)));
      vertical(0, 152, 136 - 86 * a); vertical(1, 352, 127 - 74 * b);
    } else if (['jet', 'duct', 'bottle', 'pipes'].includes(kind)) {
      if (kind === 'pipes') {
        base(...series(6, i => path(`M${153 + i * 42} 88v${73 - 8 * i}h33V88`, 'none', wood, 6.5)));
      } else if (kind === 'bottle') {
        base(path('M148 88v21Q41 131 91 164H293Q349 133 206 109V88', 'none', steel, 7));
      } else if (id === 'ocarina') {
        base(path('M142 88C111 173 331 191 387 113Q397 63 248 67L206 88', skin, woodDark, 5),
          ...series(4, i => dot(245 + 32 * i, 112, 7.5, ebony)));
      } else {
        base(path('M206 88L277 59H394V79H278Z', ebony), line('M140 88V139H395', steel, 9),
          ...series(4, i => rect(281 + 28 * i, 56, 12, 26, '#e8eef4', 2)));
      }
      const y = 88 - 33 * b;
      if (kind === 'duct') base(rect(24, 33, 120, 43, wood, 4), rect(24, 98, 120, 39, wood, 4));
      else base(path('M22 31Q119 30 128 76H22M22 135Q111 127 128 99H22', '#c48365', ink, 1.2));
      moving(...series(3, i => line(`M32 ${84 + i * 4}H143Q180 88 206 ${y - 4 + i * 4}`, tone, 1 + 1.8 * a)),
        wave(150, 126, kind === 'pipes' ? 34 : 104, 11 + 35 * a));
      pin(0, 39 + 83 * a, 88, 83); vertical(1, 206, y);
    } else if (['amp', 'bridge', 'banjo', 'pickup', 'zither'].includes(kind)) {
      const x = kind === 'amp' ? 152 : 91 + 203 * b;
      const y = 65 - 16 * a;
      const contact = kind === 'amp' ? b : (values.coil ?? 50) / 100;
      base(rect(24, 100, 368, 48, wood, 7));
      if (bridges) base(path('M38 132L55 70L72 132Z', skin, ink, 1.2));
      else {
        base(rect(47, 71, 16, 54, ebony, 2), rect(306, 79, 88, 28, ebony, 3));
        if (id === 'sitar') base(...series(4, i => line(`M${314 + i * 21} 101q7 -49 14 0`, brass, 2.8)));
        else if (frets) base(...series(5, i => rect(310 + 18 * i, 76, 3, 8, steel, 1)));
      }
      if (kind === 'pickup' || kind === 'amp') {
        base(...coil(78 + contact * 147, 121), line('M56 133H366', steel, 2.5));
      } else if (kind === 'banjo' || id === 'shamisen') {
        base(rect(25, 100, 267, 49, skin, kind === 'banjo' ? 24 : 5), line('M29 100H295', ebony, 3.5));
      } else if (id === 'upright-bass') {
        base(fHole(126, 118), fHole(229, 118));
      } else if (kind === 'zither') {
        base(...series(6, i => line('M43 ' + (108 + i * 6) + 'h322', steel, 1.2)));
        if (bridges) base(...series(5, i => path(`M${81 + i * 46} ${115 + 6 * i}l10 -24 10 24Z`, skin)));
        else base(rect(34, 77, 57, 16, skin, 6), dot(161, 128, 32, woodDark));
      } else {
        base(svg('ellipse', { cx: 177, cy: 122, rx: 56, ry: 21, fill: ebony, stroke: '#ebd2a7', 'stroke-width': 4 }));
      }
      base(line('M28 72H392', steel, 1.8), dot(55, 72, 5.5, brass));
      moving(line(`M55 72L${x} ${y}L314 72`, tone, 2.6));
      if (['nylon-guitar', 'finger-bass', 'upright-bass', 'fretless-bass', 'slap-bass', 'popped-bass'].includes(spec.id)) {
        moving(path(`M${x - 63} ${y - 30}l50 28q34 8 21 -21l-46 -22`, '#d99678', ink, 1.2));
      } else {
        moving(path(`M${x} ${y}q-56 -49 -4 -48q47 0 4 48`, copper, ink, 1.2));
      }
      paired = kind !== 'amp';
      vertical(0, x, y - 6, -60);
      if (paired) moving(line(`M${x} ${y + 5}V131`, blue, 1.3));
      pin(1, kind === 'amp' ? 110 + b * 147 : x, kind === 'amp' ? 127 : 132, paired ? 203 : 147);
    } else if (kind === 'triangle') {
      const x = 60 + a * 80, y = 129 - b * 55;
      base(line('M277 148H136L210 22L277 132', steel, 11));
      moving(line('M' + x + ' 66L229 ' + y, ebony, 8), wave(241, 71, 136 - 65 * b, 14 + a * 32));
      pin(0, x, 66); vertical(1, 229, y);
    } else if (['bar', 'disc', 'bell', 'agogo', 'block', 'pan', 'drum', 'course'].includes(kind)) {
      const fixed = kit || second === 'pressure' || second === 'grip';
      const x = fixed ? 158 : (second === 'rim' ? 210 : 114) + b * 103;
      const y = 71 - 28 * a;
      paired = !fixed;
      if (kind === 'bar') {
        resonators();
        base(plate === wood ? path('M35 92H385V117H302Q210 89 118 117H35Z', wood, ink, 1.3)
          : rect(35, 92, 350, 14, plate, 3), dot(105, 104, 4, ebony), dot(315, 104, 4, ebony));
      } else if (kind === 'bell') {
        const u = 189 + a * 35, v = 97 - b * 61;
        base(...series(3, i => rect(247 + i * 50, 19, 38, 148 - i * 13, brass, 5)),
          ...series(3, i => rect(254 + i * 50, 24, 6, 137 - i * 13, '#fff3cd', 1, 'none', 0)),
          line('M219 30H397', ebony, 3.5));
        moving(line(`M${u} ${v}l-132 38`, wood, 9.5), rect(u - 24, v - 19, 48, 38, ebony, 6),
          wave(269, 91, 119, 15 + a * 55));
        paired = true;
        pin(0, u - 132, v + 38, 65); vertical(1, u, v, -61);
        return;
      } else if (kind === 'agogo') {
        base(path('M32 137L154 103H240L379 134V64L240 89H154L32 52Z', steel, ink, 1.3),
          line('M154 96Q180 154 245 96', ebony, 6));
      } else if (kind === 'block') {
        base(rect(41, 91, 338, 76, wood, 7), rect(40, 120, 246, 16, ebony, 7));
      } else if (kind === 'course') {
        base(path('M36 158L92 57H326L385 158Z', wood),
          ...(id === 'santur'
            ? series(20, i => line('M78 ' + (78 + 14 * Math.floor(i / 4) + 2 * (i % 4)) + 'h254', '#fff2d0', 1))
            : series(8, i => line('M78 ' + (80 + 9 * i) + 'h254', '#fff2d0', 1.8))),
          line('M94 66V154M302 66V154', ebony, 6.5));
      } else if (kind === 'disc') {
        base(path('M32 106Q183 103 193 89Q210 68 227 89Q237 103 388 106Q219 143 32 106', brass, ink, 1.3),
          rect(205, 75, 10, 93, steel, 2));
      } else if (id === 'taiko' || kit && section === 2) {
        base(path('M71 89Q37 125 78 159H342Q383 125 349 89Z', mahogany, ink, 1.4),
          rect(60, 84, 300, 18, skin, 7), ...series(13, i => dot(77 + 22 * i, 99, 3, brass)));
      } else if (kind === 'pan') {
        base(path('M44 88Q210 155 376 88V131Q210 185 44 131Z', steel, ink, 1.4),
          ...series(6, i => line(`M${55 + i * 51} ${91 + i * (5 - i) * 4}q24 16 47 0`, ebony, 2.5)));
      } else if (kit || kind === 'drum' && spec.id !== 'kettle-drum') {
        base(rect(67, 88, 286, 73, wood, 10), rect(80, 98, 260, 49, skin, 4),
          ...series(5, i => rect(83 + 61 * i, 92, 7, 64, steel, 1.5)),
          line('M60 87H360M60 155H360', steel, 6));
        if (kit && !section) base(...series(4, i => wave(86, 143 + i * 4, 246, 5)));
      } else {
        base(path('M56 87Q210 247 364 87Z', copper, ink, 1.4),
          line('M53 88H367', ebony, 6), line('M70 96Q210 206 350 96', '#6b2f17', 2));
      }
      const w = kit ? 300 - 96 * b : 300;
      moving(wave(359 - w, 93, w, 10 + a * 22));
      if (kit && section === 2) {
        moving(path(`M42 ${y - 24}q56 -10 94 10l42 27q-3 27 -63 1l-73 -8Z`, '#ca8262', ink, 1.2));
      } else if (id === 'celesta') {
        moving(line(`M${x - 89} ${y - 10}L${x} ${y + 9}`, wood, 7),
          drawHammerHead(x, y + 6, .55, 180));
      } else {
        moving(line(`M${x - 79} ${y - 10}L${x} ${y + 10}`, wood, 8.5), dot(x, y + 10, 17, ebony, brass, 1.2));
      }
      vertical(0, x - (id === 'celesta' ? 89 : 79), y - (kit && section === 2 ? 0 : 10));
      if (kit) pin(1, 254 + 96 * b, 93, 96);
      else if (paired) pin(1, x, y + 10, 103);
      else {
        const press = 34 + 47 * b;
        moving(rect(276, press - 18, 56, 31, blueFace, 13));
        pin(1, 249 + 103 * b, 135, 103);
      }
    } else if (kind === 'comb') {
      base(rect(25, 32, 41, 120, ebony, 4), ...series(8, i => rect(60, 34 + i * 15, 185 - i * 4, 8, steel, 2)),
        dot(303, 91, 63, brass), dot(303, 91, 48, wood), dot(303, 91, 11, ebony),
        ...series(12, i => svg('g', { transform: 'rotate(' + i * 30 + ' 303 91)' }, rect(300, 19, 6, 11, ebony, 1))));
      const x = 133 + 100 * b;
      moving(line(`M62 86Q${x} 86 239 ${78 - 32 * a}`, tone, 5), line(`M${x} 133V86`, blue, 1.8));
      vertical(0, 247, 70 - 35 * a); pin(1, x, 140, 100);
    } else if (kind === 'thumb') {
      base(...series(11, i => rect(48 + i * 30, 33, 22, 124 - Math.abs(i - 5) * 12, steel, 5)),
        rect(31, 47, 358, 20, woodDark, 4), rect(32, 61, 355, 6, brass, 2));
      const y = 74 + 69 * b;
      moving(line(`M210 63q0 61 ${a * 28} 84`, tone, 4.5), rect(219, y - 12, 115, 24, '#ce805b', 12));
      pin(0, 152 + 77 * a, 126); pin(1, 298 + 72 * b, y, 72);
    } else if (kind === 'wheel') {
      const x = 36 + a * 102, y = 73 - 37 * b;
      base(...series(5, i => rect(21, 27 + 31 * i, 133, 8, steel, 2)),
        ...series(5, i => rect(25 + a * [91, 99, 102, 54, 100][i], 20 + 31 * i, 22, 22, ebony, 3)),
        dot(310, 103, 60, ebony), dot(310, 103, 46, steel), dot(310, 103, 24, ebony),
        ...series(24, i => svg('g', { transform: 'rotate(' + i * 15 + ' 310 103)' },
          rect(305, 36, 10, 14, ebony, 1))), ...coil(161, 103));
      moving(wave(208, 24, 177, 10 + b * 25), dot(310, 103, 9, tone, '#fff', 1.2));
      pin(0, x, 93); vertical(1, 210, y + 37);
    } else if (kind === 'reed') {
      const y = 95 - b * 49;
      base(rect(26, 97, 83, 30, steel, 4), rect(342, 97, 53, 30, steel, 4),
        rect(44, 77, 48, 20, ebony, 3), dot(68, 87, 6, wood),
        path(`M85 89Q205 88 322 ${y}v8Q195 96 85 97Z`, brass, ink, 1.2));
      moving(line(`M104 97Q238 102 324 ${108 + 47 * a}`, tone, 2.8),
        ...series(4, i => line(`M${125 + i * 36} ${69 - 33 * a}q0 26 14 33`, tone, 2.5)));
      vertical(0, 179, 69 - 33 * a); vertical(1, 322, y);
    } else if (kind === 'flue') {
      if (key === 'stops') {
        base(...series(6, i => rect(20 + i * 41, 20 + i * 14, 34, 134 - i * 14, i <= a * 5 ? steel : '#e1e7ee', 4)),
          rect(19, 145, 241, 15, wood, 3));
        moving(...series(4, i => line(`M${285 + i * 26} 152v${-33 - 87 * b}l-7 11m7 -11l7 11`, tone, 3.2)));
        pin(0, 37 + 205 * a, 119, 205); vertical(1, 324, 119 - 85 * b);
      } else {
        const y = 42 + 44 * a;
        base(path('M78 162V116H104V21H228V161H206V42H126V122H99V162Z', steel, ink, 1.3),
          path(`M126 ${y}l34 -23V${y}Z`, ebony), path('M127 109L174 128H127Z', wood, ink, 1.2));
        moving(line(`M115 159V123Q119 105 133 ${y}`, tone, 3.5),
          ...series(9, i => wave(251 + i * 16, 94, 16, b * 95 * Math.exp(-i / 4))));
        pin(0, 52 + 103 * a, 129, 103); vertical(1, 316, 134 - 92 * b);
      }
    } else if (kind === 'tine') {
      const offset = (k, v) => {
        const c = spec.controls.find(c => c.key === k);
        return (v - c.min) / (c.max - c.min);
      };
      const x = 115 + 100 * offset('strike', values.strike);
      const y = 113 - 58 * offset('pickup', values.pickup);
      base(ruler(82, 278, 154, 24, 4),
        rect(26, 38, 60, 70, ebony, 5), rect(48, 32, 180, 14, steel, 3),
        dot(55, 67, 8, brass), rect(83, 82, 195, 5, steel, 2),
        ...series(7, i => rect(234 + i * 4, 77, 3, 15, brass, 1, 'none', 0)), ...coil(313, y));
      moving(wave(86, 85, 190, 8 + values.ring * .3),
        line(`M${x - 75} ${145 - 25 * values.hammer / 127}L${x} 118`, wood, 7.5),
        drawHammerHead(x, 114, values.hammer / 127, 0));
      if (key === 'pickup') {
        vertical(0, 345, y, -70); vertical(1, 132, 85 - 30 * b);
      } else {
        paired = true;
        vertical(0, x - 75, 145 - 25 * a); pin(1, x + 2, 142, 100);
      }
    } else {
      if (upright) {
        const y = 141 - 88 * b, x = 104 + 51 * a;
        base(
          rect(256, 15, 22, 152, ref('soundboard'), 3),
          ...series(6, i => line(`M258 ${28 + i * 24}L276 ${22 + i * 24}`, '#b7894f', 2)),
          rect(226, 15, 18, 8, brass, 1.5), rect(226, 160, 18, 8, brass, 1.5),
          line('M232 23V160M240 23V160', steel, 2.2),
          ruler(232, 232, 23, 20, 0));
        moving(
          line(`M${x} 151L${x + 33} ${y}H205`, wood, 8),
          dot(x, 151, 6, brass),
          drawHammerHead(206, y, a, 90, id === 'honky-tonk-piano'),
          line(`M237 23Q${275 + 32 * a} ${y} 237 160`, tone, 2.4));
        pin(0, x, 142); vertical(1, 294, y, -88);
        return;
      }
      // Put the bridge at the left so moving right travels toward the middle.
      const fromBridge = kind === 'hammer' || kind === 'jack';
      if (fromBridge) {
        for (const group of [frame, motion]) group.setAttribute('transform', 'translate(420 0) scale(-1 1)');
      }
      const x = 342 - 106 * b;
      const y = 139 - 28 * a;
      // Precision machined cast-iron/brass string frame + double-wound steel strings + strike ruler.
      base(
        ruler(42, 376, 36, 24, 5),
        rect(22, 46, 22, 48, brass, 3), rect(376, 46, 22, 48, brass, 3),
        dot(33, 56, 3, steel), dot(33, 84, 3, steel), dot(387, 56, 3, steel), dot(387, 84, 3, steel),
        line('M36 61H384M36 70H384', steel, 2.2));
      moving(wave(36, 65, 349, 12 + 25 * a));
      if (kind === 'jack') {
        const jack = x - 64;
        moving(rect(jack - 14, 19, 28, 139, wood, 3), rect(jack - 8, 27, 16, 63, ebony, 2),
          path(`M${jack} 80L${x} ${72 - 30 * a}L${jack} 68Z`, skin, ink, 1.2), dot(jack, 83, 4, brass));
        paired = true;
        vertical(0, 420 - x, 72 - 30 * a); pin(1, 420 - jack, 143, 106);
      } else if (kind === 'clav') {
        base(rect(85, 21, 26, 36, ebony, 3), rect(79, 53, 38, 9, wood, 2),
          rect(54, y, 184, 18, wood, 3), rect(84, 88, 28, y - 87, ebony, 2));
        moving(rect(80 - 10 * b, 70, 36 + 20 * b, 22, '#885445', 4 + 7 * b),
          line(`M150 72Q207 ${27 + 35 * b} 338 72`, tone, 3.2));
        vertical(0, 98, y); vertical(1, 289, 130 - 78 * b);
      } else {
        // Grand / Electric-Grand sculpted felt hammer cutaway (replacing the red hammer.svg).
        const pivotX = 77, pivotY = 138;
        const headX = x, headY = y - 16;
        const angleDeg = Math.atan2(headY - pivotY, headX - pivotX) * 180 / Math.PI;
        base(
          svg('path', { d: `M${x} 72V${headY + 12}`, stroke: '#b89f82', 'stroke-opacity': .45, 'stroke-width': 1, 'stroke-dasharray': '3 3', fill: 'none' }),
          rect(44, 128, 66, 26, ebony, 4, ink, 1.2),
          rect(52, 131, 50, 5, '#465464', 1, 'none', 0),
          dot(pivotX, pivotY, 7.5, brass, ink, 1.1));
        moving(
          // Hornbeam shank with slight taper & shadow
          svg('g', { filter: ref('sh') },
            line(`M${pivotX} ${pivotY}L${headX} ${headY + 4}`, wood, 7.5),
            line(`M${pivotX} ${pivotY - 1.5}L${headX} ${headY + 2.5}`, '#f8e6c4', 1.2)),
          dot(pivotX, pivotY, 3, ebony),
          // Sculpted 3-layer wool felt hammer head responding visibly to hardness (a)
          drawHammerHead(headX, headY, a, Math.max(-14, Math.min(14, angleDeg * .18))),
          // Crisp contact impact arc on the strings
          svg('path', {
            d: `M${x - (16 - 7 * a)} 65Q${x} ${65 - (10 + 14 * a)} ${x + (16 - 7 * a)} 65`,
            stroke: tone, 'stroke-width': (1.4 + 1.4 * a).toFixed(1), 'stroke-opacity': (.4 + .5 * a).toFixed(2), fill: 'none',
          }));
        paired = true;
        vertical(0, 420 - x + 108, y + 4);
        pin(1, 420 - x, 42, 106);
      }
    }
  }
  return { el, draw };
}

let nextPanel = 0;

/** Create a docked Model Lab panel. The caller supplies an instrument spec,
 * numeric control values and the localized text function t(id, args). The panel
 * copies the values and keeps view settings and unfinished SPL in options.state.
 * Use element.sync(values) after an external edit to retain focus and gestures.
 * The host receives one change(key, value, gesture) per movement and owns undo.
 * hear(velocity, pitch) previews the spec's MIDI note, defaulting to C4.
 * The optional hammer image belongs to the action diagram.
 */
function face(options) {
  const { h, icon, choice } = root.S88Plain;
  const { control, HUES, ICONS } = root.S88Controls;
  const { t, spec, state = {} } = options;
  const text = (key, args) => t('model-lab-' + key, args);
  const kind = action(spec);
  const grand = spec.id === 'concert-grand';
  const name = grand ? text('grand') : t(spec.title);
  const parts = grand ? pianoParts : groups(spec);
  const zones = spec.id === 'gm-kit' && root.S88DrumZones;
  const pitch = spec.preview ?? 60;
  state.note ??= pitch;
  const hearLabel = zones ? text('hear-zone') : pitch === 60 ? text('hear')
    : text('hear-note', { note: root.S88MusicLabels.noteName(pitch, true) });
  const schema = new Map(spec.controls.map(item => [item.key, item]));
  const defaults = Object.fromEntries(spec.controls.map(({ key, def }) => [key, def]));
  const values = { ...defaults };
  const valid = (key, v) => {
    const { min, max, def } = schema.get(key);
    return Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : def;
  };
  for (const key of schema.keys()) values[key] = valid(key, options.values?.[key]);
  const saved = { ...values }; // bar.sees also follows live automation.
  state.mode ??= 'edit';
  state.section ??= 0;
  state.velocity ??= 80;

  const sliders = new Map();
  let closeUp, overlay;
  const button = (className, onclick, ...kids) => h('button', { type: 'button', class: className, onclick }, kids);
  const message = h('div', { class: 'ml-message', role: 'status' });
  const heading = (label, meta) => h('div', { class: 'ml-heading' }, h('h2', null, label), h('span', null, meta));
  const sign = name => h('span', { class: 'lab-sign', 'aria-hidden': 'true' },
    svg('svg', { viewBox: '0 0 24 24', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, line(ICONS[name] || ICONS.dial, 'currentColor', 2)));

  // A held key repeats within one edit. Releasing it or leaving the control ends that edit.
  let keyDown = false;
  function seal() {
    if (keyDown) options.seal?.();
    keyDown = false;
  }
  function keyboard(control) {
    control.addEventListener('keyup', seal);
    control.addEventListener('blur', seal);
  }
  function adjust(key, value, gesture) {
    value = valid(key, value);
    if (values[key] === value) return false;
    keyDown = String(gesture).startsWith('key:');
    saved[key] = values[key] = value;
    const bar = sliders.get(key);
    if (bar && bar.stands() !== value) bar.sees(value);
    else bar?.recenter?.();
    { closeUp?.draw(values); overlay?.draw(values); }
    options.change(key, value, gesture);
    return true;
  }
  const formats = new Map(spec.controls.map(c => [c.key, reading(spec, c, t)]));
  const format = item => formats.get(item.key);
  function slider(key) {
    const item = schema.get(key);
    const edit = state.mode === 'edit';
    const low = t(item.low), high = t(item.high);
    const help = parts.find(part => part.pair.includes(key)).about;
    const song = options.path && options.path + '.' + key;
    // ModLive reads rack slots from the factory patch. Public model edits
    // live on instrument.controls, so translate that offset on the bar.
    const binding = root.S88?.INSTRUMENTS?.[spec.id]?.bindings[key];
    const rack = binding?.startsWith('rack.') && song;
    const track = rack && Number(song.split('.')[1]);
    const slot = rack && Number(binding.slice(5));
    const ofSong = rack ? n => n + values[key] - (root.S88.song.tracks[track]?.patch.rack?.[slot] ?? 50)
      : undefined;
    const bar = control({
      song, ofSong,
      k: key, id: song || spec.id + '.' + key, label: t(item.label), about: t(help),
      min: item.min, max: item.max, def: item.def, value: values[key], icon: item.icon, hue: item.hue,
      step: 1, arrow: 1, up: false, format: format(item), mid: midpoint(item),
      parse: input => typed(item, format(item), input), done: options.done,
      set(value, gesture) {
        adjust(key, value, gesture);
      },
    });
    keyboard(bar);
    const show = bar.sees;
    if (rack) bar.recenter = () => {
      const band = bar.querySelector('.mv-far');
      const live = root.S88Frames?.modLive;
      const moved = band && live?.moved(song);
      if (!moved) return;
      const [lo, hi] = moved.far().map(bar.shareOf);
      band.style.setProperty('--a', lo);
      band.style.setProperty('--b', hi);
      const now = live?.still && bar.querySelector('.mv-now');
      if (now) now.style.transform = 'translateX(' + (hi * 100).toFixed(1) + '%)';
    };
    bar.sees = (v, live) => {
      const next = valid(key, v);
      show(next, live);
      const changed = values[key] !== next;
      values[key] = next;
      bar.recenter?.();
      if (changed) { closeUp?.draw(values); overlay?.draw(values); }
    };
    // Plain handles single steps. Intercept only the larger Shift step.
    bar.addEventListener('keydown', e => {
      if (!e.shiftKey || e.target !== bar) return;
      const d = { ArrowLeft: -10, ArrowRight: 10, ArrowUp: 10, ArrowDown: -10 }[e.key];
      if (!d) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (adjust(key, values[key] + d, 'key:' + key)) options.done?.();
    }, true);
    bar.dataset.param = key;
    bar.setAttribute('aria-description', low + ' – ' + high + '. ' + t(help));
    sliders.set(key, bar);
    if (!edit) return bar;
    return h('div', null, bar, h('div', { class: 'ml-bounds' }, h('span', null, low), h('span', null, high)));
  }
  function group(part) {
    const title = t(part.label);
    const bars = part.pair.map(slider);
    return h('div', { class: 'lab-block', role: 'group', 'aria-label': title, style: { '--ink': HUES[part.hue] } },
      state.mode === 'edit' ? bars : [h('h3', null, title), h('div', { class: 'ml-pair' }, bars)]);
  }

  const errorId = 'ml-error-' + ++nextPanel;
  const code = h('textarea', {
    'aria-describedby': errorId, 'aria-errormessage': errorId, 'aria-keyshortcuts': 'Control+Enter Meta+Enter',
    class: 'ml-source', 'aria-label': text('settings'), spellcheck: 'false',
    autocapitalize: 'off', autocomplete: 'off', autocorrect: 'off',
    onkeydown(e) {
      e.stopPropagation();
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        apply();
      }
    },
    /** @this {HTMLTextAreaElement} */
    oninput() {
      state.draft = this.value;
      revision++;
      clearError();
    },
  });
  const error = h('div', { id: errorId, class: 'ml-error', role: 'alert' });
  const commit = button('pl-b ml-apply', apply, t('tree-apply'));
  let revision = 0;
  const source = () => typeof options.source === 'function' ? options.source(saved) : options.source ?? spec.source;
  function clearError() {
    error.textContent = '';
    code.setAttribute('aria-invalid', 'false');
  }
  function refresh(keepDraft = false) {
    if (!keepDraft) delete state.draft;
    revision++;
    clearError();
    if (state.mode === 'spl') code.value = state.draft ?? source();
  }
  function explain(draft, problem) {
    const lines = draft.split('\n');
    const note = String(problem?.message ?? problem);
    const number = /^SPL line (\d+)/.exec(note);
    const key = /^(?:Initial state disagrees with default|Missing control|Unknown control): (.+?)\.?$/.exec(note)?.[1]
      ?? spec.controls.find(c => note.startsWith(c.key + ' '))?.key;
    const stateLine = lines.findIndex(line => line.includes('instrument_state'));
    let row = number ? +number[1] - 1 : -1;
    if (!number && key) {
      row = lines.findLastIndex(line => line.includes('"' + key + '"') || line.includes(key + ':') || line.includes('.' + key));
      if (row < 0 || (note.startsWith('Initial state') && row < stateLine)) row = stateLine;
    } else if (note.startsWith('Expected ')) row = lines.findIndex(line => line.includes('family:'));
    error.textContent = (row >= 0 && !number ? 'SPL line ' + (row + 1) + ' · ' : '') + note;
    code.setAttribute('aria-invalid', 'true');
    if (lines[row] != null) {
      const start = lines.slice(0, row).reduce((sum, line) => sum + line.length + 1, 0);
      code.setSelectionRange(start, start + lines[row].length);
    }
  }

  // Run the isolated InstrumentKit session first. A parse may finish after
  // another keystroke, a preset switch, an undo or a second Apply.
  async function apply() {
    const draft = code.value, token = ++revision;
    const stale = () => token !== revision || !el.isConnected || state.mode !== 'spl';
    try {
      const next = await root.S88InstrumentKit.readInstrumentState(draft, spec, root.S88Spl);
      if (stale()) return;
      const keys = Object.keys(next.controls).filter(key => saved[key] !== next.controls[key]);
      if (keys.length && options.path) {
        const path = options.path.split('.'), [, track, kind, pad] = path, own = path.slice(kind === 'kit' ? 4 : 3);
        const fields = keys.map(key => [[...own, key], next.controls[key]]);
        if (root.S88C.exec('patch.set', { fields }, { label: name, at: { track: +track, ...(kind === 'kit' && { pad: +pad }) } }) === false) throw new Error(t('daw-that-can-t-be-done-here'));
      } else if (keys.length) {
        if (!options.change) throw new Error(t('daw-that-can-t-be-done-here'));
        for (const key of keys) options.change(key, next.controls[key], token);
      }
      if (keys.length) sync(next.controls);
      else refresh();
      options.done?.();
    } catch (problem) {
      if (!stale()) explain(draft, problem);
    }
  }
  async function copy() {
    try {
      if (root.S88C ? !await root.S88C.exec('text.copy', { text: code.value }) : await navigator.clipboard.writeText(code.value)) throw Error('not copied');
      message.textContent = text('copied');
    } catch {
      code.select();
      message.textContent = text('copy-failed');
    }
  }
  async function hear() {
    message.textContent = '';
    try {
      const started = options.hear(state.velocity, state.note);
      if (await started === false) message.textContent = text('hear-failed');
    } catch {
      message.textContent = text('hear-failed');
    }
  }
  function sync(next, reset = false) {
    mics?.sync();
    let edited = false, redraw = false;
    for (const key of Object.keys(next)) {
      if (!schema.has(key)) continue;
      const value = valid(key, next[key]);
      if (saved[key] !== value) edited = true;
      else if (!reset && root.S88?.transport?.playing) continue;
      if (values[key] !== value) redraw = true;
      saved[key] = values[key] = value;
    }
    // Ending a live preview can move a slider without changing the draft.
    if (edited || reset) refresh();
    if (!redraw) return;
    for (const [key, bar] of sliders) {
      if (bar.stands() !== values[key]) bar.sees(values[key]);
    }
    { closeUp?.draw(values); overlay?.draw(values); }
  }
  function reset() {
    state.velocity = 80;
    mark(touch, 'vel', state.velocity);
    sync(defaults, true);
    options.reset();
  }

  function mark(el, attr, value) {
    for (const child of el.children) child.setAttribute('aria-pressed', String(child.dataset[attr] === String(value)));
  }
  function selector(label, items, value, attr, pick) {
    const el = choice(text(label), items.map(([key, name]) => [key, text(name)]), value, selected => {
      mark(el, attr, selected);
      pick(selected);
    });
    el.className = 'ff-seg';
    Array.from(el.children).forEach((child, i) => child.setAttribute('data-' + attr, items[i][0]));
    return el;
  }
  const modes = selector('view', ['play', 'edit', 'spl'].map(key => [key, key]), state.mode, 'mode', mode => {
    state.mode = mode;
    body.scrollTop = 0;
    show();
  });
  const touch = selector('touch', touches, state.velocity, 'vel', velocity => { state.velocity = velocity; });
  /** @param {unknown} el @returns {el is HTMLSelectElement} */
  const isSelect = el => !!el && (typeof HTMLSelectElement !== 'undefined' ? el instanceof HTMLSelectElement : typeof el === 'object' && 'value' in el);
  const zone = zones && h('select', {
    class: 'ml-zone', 'aria-label': text('zone'), title: text('zone'),
    onchange() {
      if (!isSelect(zone)) return;
      state.note = Number(zone.value);
      state.section = zones.find(([key]) => key === state.note)?.[2] ?? 0;
      show();
      hear();
    },
  }, zones.map(([key, label]) => h('option', { value: key }, key + ' · ' + label)));
  const tabs = h('div', { class: 'lab-tabs ml-tabs', role: 'group', 'aria-label': text('parts') },
    parts.map((part, i) => h('button', {
      type: 'button', class: 'lab-btn', title: t(part.about), 'data-part': i, style: { '--ink': HUES[part.hue] },
      onclick() {
        state.section = i;
        if (zones) state.note = [38, 42, 63, 81][i];
        show();
      },
    }, sign(part.icon), t(part.label))));
  const points = root.S88InstrumentPoints?.[spec.id];
  let pictureUrl = root.S88InstrumentPhotos?.includes(spec.id) && 'kit/shelf/inst-' + spec.id + '.webp';
  const figure = h('div', { class: 'ml-figure' }, zone || null,
    pictureUrl ? h('img', { src: pictureUrl, loading: 'lazy', alt: name, draggable: 'false',
      onerror() {
        pictureUrl = false;
        overlay = null;
        figure.replaceChildren(...(zone ? [zone] : []), name, ...(mics ? [mics.ears()] : []));
      } }) : name);
  // The microphones stand in every view: two over the photograph, and under it their switch, what they hear and how far off
  // they are. Moving or setting any of it puts them up.
  const drawn = (/** @type {string} */ inside) => {
    const e = svg('svg', { viewBox: '-12 -12 24 24', 'aria-hidden': 'true', class: 'ml-mic-sign' });
    e.innerHTML = inside;
    return e;
  };
  /** @param {S88ModelPicturesApi} Pictures @param {number} track */
  function microphones(Pictures, track) {
    const was = Pictures.pairOf(track), song = 'tracks.' + track + '.patch.micHeight';
    const lamp = button('lab-btn ml-mic-on', () => { Pictures.mics(track); sync(); }, drawn(Pictures.micSign(0, 0)), h('span', null, t('parts-microphones')));
    lamp.dataset.k = 'mics';
    const hears = h('div', { class: 'ff-seg', role: 'group', 'aria-label': t('parts-pickup') },
      ['parts-omni', 'parts-cardioid', 'parts-figure-8'].map((key, kind) => {
        const one = button('', () => { Pictures.pair(track, { micPattern: kind }); options.done?.(); sync(); },
          drawn('<g transform="rotate(90)">' + Pictures.lobe(kind, kind === 1 ? 7 : 0, 0, kind === 1 ? 14 : 9) + '</g>'));
        one.dataset.hears = String(kind);
        one.title = t(key);
        one.setAttribute('aria-label', t(key));
        return one;
      }));
    const bar = control({
      song, k: 'micHeight', id: song, label: t('parts-distance'), about: t('parts-distance-of-the-microphones'), min: 0, max: 100, def: 32,
      value: was.micHeight, icon: 'dial', hue: 'space', step: 1, arrow: 1, up: false, format: Pictures.away,
      parse: (/** @type {string} */ input) => typed({ key: 'micHeight', min: 0, max: 100 }, Pictures.away, input), done: options.done,
      set(/** @type {number} */ value, /** @type {string} */ gesture) { Pictures.pair(track, { micHeight: Math.round(value) }, 'far' + gesture); sync(); },
    });
    keyboard(bar);
    const el = h('div', { class: 'ml-mics', role: 'group', 'aria-label': t('parts-microphones') }, lamp, hears, bar);
    function sync() {
      const now = Pictures.pairOf(track), on = !!now.micPair;
      el.classList.toggle('ml-mics-off', !on);
      lamp.setAttribute('aria-pressed', String(on));
      lamp.title = t(on ? 'parts-take-the-microphones-down' : 'parts-put-up-two-microphones');
      mark(hears, 'hears', now.micPattern);
      if (bar.stands() !== now.micHeight) bar.sees(now.micHeight);
    }
    sync();
    return { el, sync, ears: () => Pictures.ears(track) };
  }
  /** @type {number | null | undefined} */
  const track = options.track;
  const mics = track != null && root.S88ModelPictures ? microphones(root.S88ModelPictures, track) : null;
  if (mics) figure.append(mics.ears());
  const detail = h('div', { class: 'ml-detail' });
  const picture = h('div', { class: 'ml-picture' }, figure, mics?.el || null);
  const lesson = h('div', { class: 'ml-lesson' });
  const view = h('div', { class: 'ml-view' });
  const body = h('div', { class: 'ff-body', 'data-scroll': 'model-lab' }, view);
  const el = h('article', { class: 'ff inside ff-lab model-lab', 'data-instrument': spec.id, 'aria-label': text('title') },
    h('div', { class: 'ml-frame' },
      h('header', { class: 'ff-head' },
        (!options.replace || options.close) && h('button', { type: 'button', class: 'pl-b pl-q ml-back', 'aria-label': text('close'), onclick: options.close },
          h('span', { class: 'ff-back', 'aria-hidden': 'true' })),
        options.replace && h('button', { type: 'button', class: 'pl-b', 'data-k': 'sound', onclick: options.replace }, t('dev-replace')),
        h('div', { class: 'ml-identity' }, h('span', { class: 'ff-icon', 'aria-hidden': 'true' }, icon(grand ? 'keys' : 'audio', 23)),
          h('h2', null, text('title')), root.S88InstrumentName?.button(options.track, name, grand ? 'synth:PIANO' : 'synth:PHYS') || h('span', { class: 'ml-name' }, name)),
        modes,
        Object.assign(button('pl-b pl-q ml-reset', reset, icon('undo', 18), h('span', null, text('reset'))), { title: text('reset') }),
        h('a', { class: 'pl-b pl-q ml-sources', href: '#docs:sources/' + spec.id, title: t('synthbook-sources') }, t('synthbook-sources'))),
      h('footer', { class: 'ml-listen' }, h('span', null, text('touch')), touch,
        button('lab-btn ml-hear', hear, icon('play', 18), hearLabel)),
      body, message));
  el.classList.toggle('ml-fitted', !grand);
  el.classList.toggle('ml-cut', !!kind);
  function show() {
    seal();
    revision++;
    if (isSelect(zone)) zone.value = String(state.note);
    const part = parts[state.section];
    const title = t(part.label);
    sliders.clear();
    closeUp = overlay = null;
    message.textContent = '';
    el.dataset.view = state.mode;
    tabs.hidden = state.mode !== 'edit';
    mark(tabs, 'part', state.section);
    figure.querySelector('.ml-pointer')?.remove();
    picture.replaceChildren(figure, ...(mics ? [mics.el] : []));
    if (zone) figure.append(zone);
    if (state.mode === 'edit') {
      if (!lesson.parentElement || view.firstElementChild !== picture) view.replaceChildren(picture, lesson, tabs, detail);
      if (points && pictureUrl) {
        overlay = mechanism(options, part, state.section, adjust, format, keyboard, points);
        overlay.draw(values);
        figure.append(overlay.el);
      }
      closeUp = mechanism(options, part, state.section, adjust, format, keyboard);
      closeUp.draw(values);
      lesson.replaceChildren(heading(title, grand ? text('middle') : name),
        h('div', { class: 'ml-diagram' }, closeUp.el), h('p', null, t(part.about)));
      detail.replaceChildren(group(part));
    } else if (state.mode === 'play') {
      view.replaceChildren(picture, detail);
      detail.replaceChildren(heading(text('controls'), name), ...parts.map(group));
      if (pictureUrl && root.S88ModelPictures) {
        const body = root.S88ModelPictures.portrait({id:spec.id, src:pictureUrl, points}, name, [...sliders.values()], mics && track != null ? { track } : {});
        for (const grip of body.querySelectorAll('.ml-grip')) keyboard(grip);
        picture.replaceChildren(body, ...(zone ? [zone] : []), ...(mics ? [mics.el] : []));
      }
    } else {
      view.replaceChildren(picture, detail);
      refresh(true);
      detail.replaceChildren(h('div', { class: 'ml-heading' }, h('h2', null, text('settings')),
        button('pl-b ml-copy', copy, text('copy')), commit), error, code);
    }
  }
  show();
  return Object.assign(el, { sync });
}

Object.assign(root, { S88ModelLab: { face, reading } });
})(/** @type {typeof window & LabHost} */ (window));
