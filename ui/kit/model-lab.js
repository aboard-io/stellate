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
 *   S88Controls: {HUES: PlainKit['HUES'], ICONS: PlainKit['CONTROL_ICONS'], control(o: LabSlider): HTMLElement},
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

function mechanism({ spec, t, done, art, path: pathPrefix }, part, section, change, format, keyboard, anchors) {
  const { hammer } = art;
  const kit = spec.id === 'gm-kit';
  const kind = kit ? ['drum', 'disc', 'drum', 'triangle'][section] : action(spec);
  const ink = '#24374b', steel = '#8397a9', wood = '#ba7844';
  const blue = '#1366cd', tone = '#ed7219';
  const path = (d, fill, stroke = 'none', width = 2) =>
    svg('path', { d, fill, stroke, 'stroke-width': width });
  const rect = (x, y, width, height, fill, rx = 2) =>
    svg('rect', { x, y, width, height, fill, rx });
  const dot = (cx, cy, r, fill) => svg('circle', { cx, cy, r, fill });
  const series = (n, make) => Array.from({ length: n }, (_, i) => make(i));
  const frame = svg('g', {}), motion = svg('g', {});
  const el = svg('svg', { viewBox: anchors ? '0 0 640 400' : '0 0 420 182', 'stroke-linejoin': 'round',
    'stroke-linecap': 'round', 'data-kind': kind, class: anchors ? 'ml-pointer' : 'ml-section', role: 'group', 'aria-label': t(part.label) }, frame, motion);
  const settings = spec.controls.slice(section * 2, section * 2 + 2);
  const readout = svg('text', { class: 'ml-reading', x: 210, y: 99, 'text-anchor': 'middle' });
  const tip = svg('g', { 'aria-hidden': true, visibility: 'hidden', 'pointer-events': 'none' },
    rect(19, 69, 382, 44, ink, 10), readout);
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
    const arrow = line('M-6 0H6M-3 -3L-6 0L-3 3M3 -3L6 0L3 3', 'white', 1.7);
    arrows.push(arrow);
    // A 66-unit square is at least 44 CSS pixels at the minimum diagram size.
    const handle = svg('g', { class: 'ml-grip', role: 'slider', tabindex: 0,
      'aria-label': label, 'aria-valuemin': item.min, 'aria-valuemax': item.max,
      'aria-description': t(item.low) + ' – ' + t(item.high) + '. ' + t(part.about),
      ...(pathPrefix && { 'data-song': pathPrefix + '.' + item.key, 'data-k': pathPrefix + '.' + item.key + (anchors ? '.photo' : '.grip') }),
      'data-key': item.key },
      svg('title', {}, label + ' · ' + t(item.low) + ' – ' + t(item.high)),
      rect(-33, -33, 66, 66, 'transparent'),
      dot(0, 0, 15, 'white'), dot(0, 0, 12, blue), arrow);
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
        ? 'translate(0 62)' : 'translate(0 -62)');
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
        base(line('M'+x+' '+y+'L'+cx+' '+cy,blue,3),dot(x,y,5,blue));
        handles[i].setAttribute('transform','translate('+cx+' '+cy+') scale(1.4)');
      }
      return;
    }
    const coil = (x, y) => [
      rect(x, y - 18, 66, 36, ink, 5), rect(x - 10, y - 5, 86, 10, steel),
      ...series(12, i => rect(x + 5 + 5 * i, y - 15, 3, 30, '#ce8a4b')),
    ];
    const wave = (x, y, w, amp) =>
      line(`M${x} ${y}q${w / 4} ${-amp} ${w / 2} 0t${w / 2} 0`, tone, 3);
    const id = spec.id, brass = '#e4b564', skin = '#f7deb5', copper = '#bd673e';
    const upright = id === 'upright-piano' || id === 'honky-tonk-piano';
    const bridges = id === 'koto' || id === 'gayageum';
    const frets = id !== 'fretless-bass' && id !== 'upright-bass' && id !== 'shamisen' && !bridges;
    const plate = ['celesta', 'vibraphone', 'glockenspiel'].includes(id) ? steel : wood;
    const resonators = () => {
      if (id === 'gyil') {
        for (let i = 0; i < 5; i++) {
          const x = 80 + 64*i;
          base(rect(x-11, 96, 22, 25, wood), dot(x, 139-i*2, 27-i, copper), dot(x+8, 140-i*2, 7, skin));
        }
      } else if (id === 'celesta') base(...series(4, i => rect(62 + i*75, 98, 70, 61, wood, 4)),
        ...series(4, i => rect(71 + i*75, 108, 52, 40, ink, 4)));
      else if (id !== 'glockenspiel') base(...series(6, i => rect(68 + i*50, 96, 34, 69 - i*5, steel, 6)));
    };
    const fHole = (x, y) => line(`M${x} ${y}c-14 -19 -23 19 5 0s21 18 5 11`, ink, 5);
    // Three successive attacks show variation independently of loudness.
    const strokes = (x, y, variation) => base(...series(3, i => {
      const h = 17 + (i - 1) * variation * 14;
      return rect(x + 20*i, y - h, 10, 2*h, blue, 4);
    }));
    const key = settings[0].key;
    const second = settings[1].key;
    if (kind === 'bow' && section < 2) {
      // Across the strings, seen down the neck. In the side view the
      // bridge is on the left and the fingerboard runs off to the right.
      if (!section) {
        paired = true;
        const x = 18 + b * 92, y = 70 + 27 * a;
        base(path('M48 161Q210 45 372 161L345 170Q210 84 75 170Z', wood, ink),
          ...(id === 'haegeum' ? [178, 231] : [97, 169, 241, 313]).map((x, i) => dot(x, id === 'haegeum' ? 112 : [133, 113, 113, 133][i], 5, ink)));
        moving(line(`M${x} ${y}Q204 ${209-y} ${x+280} ${y}`, '#dda963', 7),
          line(`M${x} ${y-10}q140 -55 280 2`, ink, 6),
          rect(x, y - 27, 48, 28, blue, 5), rect(x + 270, y - 14, 13, 16, blue),
          dot(205, 106, 7, tone), wave(154, 106, 103, Math.abs(values.speed - 64) / 64 * (12 + 23 * a)));
        vertical(0, x + 24, 95 - 52*a);
        pin(1, x + 275, y - 6, 92);
      } else {
        const x = 96 + a * 155, y = 121 - b * 36;
        base(rect(34, 124, 352, 20, wood, 10), path('M38 124L52 73H65L80 124Z', wood, ink),
          path('M235 111L395 82V107L235 122Z', ink), line('M21 88L55 74H399', ink, 3));
        moving(rect(x - 12, 22, 24, 50, blue, 6), line(`M${x-10} 72h20`, wood, 6),
          wave(58, 74, 330, 47 - b * 38), rect(297, y - 10, 55, 18, blue, 7));
        pin(0, x, 45, 155); vertical(1, 325, y);
      }
    } else if (key === 'position') {
      const x = 90 + 170 * a, y = 65 - 44 * b;
      base(rect(23, 94, 371, 51, wood), ...series(11, i => rect(38 + i*28, 84, 5, 17, steel)),
        line('M27 84H391', ink, 3));
      moving(rect(x - 17, 19, 34, 65, blue, 16), rect(314, y, 55, 19, ink, 7),
        wave(x, 84, 390 - x, 13 + b * 38));
      pin(0, x, 50, 170); vertical(1, 342, y + 13, -44);
    } else if (key === 'decay' && kind === 'hammer') {
      // Soundboard ribs carry the bridge. Ring time controls the tail.
      base(rect(21, 20, 378, 142, wood, 14),
        ...series(7, i => line(`M${46+i*48} 148l41 -114`, '#efc38c', 9)),
        line('M42 100Q198 73 377 92', ink, 11));
      const end = 123 + 147 * a;
      moving(...series(14, i => {
        const r = (18 + 37*b) * Math.exp(-i / 8);
        return line(`M${50 + i*(end-50)/13} ${93-r}v${2*r}`, tone, 6);
      }), wave(280, 91, 99, 18 + b * 72));
      pin(0, end, 92, 147); vertical(1, 355, 79 - 43*b);
    } else if (key === 'lid') {
      const y = 28 + a * 69;
      base(rect(35, 106, 346, 37, ink, 8), rect(55, 132, 16, 34, ink), rect(339, 132, 16, 34, ink));
      moving(line(`M41 101L376 ${y}`, blue, 9), dot(41, 101, 8, wood),
        line(`M235 101L299 ${101 + (y-101)*.77}`, wood, 6),
        line(`M70 ${121+25*b}Q172 124 213 ${121-25*b}`, tone, 4));
      pin(0, 259+111*a, y, 111); pin(1, 70+136*b, 121+25*b);
    } else if (key === 'slide') {
      const x = 95 + a * 98;
      base(path('M42 57H266Q330 57 381 21V98Q330 72 266 72H42Z', '#e4b564', ink),
        line('M42 127H170M42 89H170', wood, 11));
      moving(line(`M${x-60} 89h78a19 19 0 0 1 0 38h-78`, blue, 10),
        path(`M${376-b*70} 64L395 36V93Z`, steel, ink), wave(45, 65, 244, 16));
      pin(0, x + 37, 108, 98); pin(1, 302+80*b, 124, 80);
    } else if (key === 'tongue' && kind === 'cup') {
      const x = 164 - 115*a;
      base(line('M23 91H398', steel, 2));
      moving(...series(46, i => {
        const u = 27 + 8*i;
        const h = u < x ? 52*(u-23)/(x-23) : 44 + 19*b*Math.sin(i*1.5);
        return rect(u, 91-h, 5, 2*h, tone);
      }));
      vertical(0, 112, 144-73*a); vertical(1, 333, 75-40*b);
    } else if (key === 'reed') {
      // The reed flexes less as it stiffens. The attack has its own rise time.
      base(rect(26, 94, 146, 20, ink), rect(26, 73, 39, 21, steel));
      moving(line(`M59 85Q119 85 178 ${39 + 40*a}`, wood, 5 + 7*a),
        line(`M216 138L${358-118*b} 54H394`, tone, 6));
      pin(0, 48+115*a, 112, 115); pin(1, 245+118*b, 137, 118);
    } else if (key === 'noise' || key === 'knock' || second === 'knock') {
      const impact = second === 'knock' ? b : a;
      base(line('M22 91H395', steel, 2));
      moving(...series(8, i => {
        const h = 4 + impact*(65 - 6*i)*(i%2 ? .6 : 1);
        return rect(36 + i*9, 91-h, 5, 2*h, tone);
      }));
      if (key === 'spread' || key === 'octave') {
        moving(wave(128, 70, 248, 50), wave(128, 118, key === 'octave' ? 124 : 248-45*a, key === 'octave' ? a*50 : 50));
        pin(0, 183+148*a, 73); vertical(1, 63, 144-b*58);
      } else if (key === 'ring') {
        moving(...series(19, i => wave(118+14*i, 91, 14, 72*Math.exp(-i/(2+20*a)))));
        pin(0, 181+a*168, 55); vertical(1, 63, 144-b*58);
      } else {
        moving(wave(124, 91, 139, second === 'level' ? 84*b : 45));
        if (second !== 'level') strokes(282, 91, b);
        vertical(0, 69, 148-a*99); vertical(1, 365, 136-91*b);
      }
    } else if (key === 'tuning') {
      const w = 187-88*a, angle = b*Math.PI/2;
      base(rect(29, 26, 182, 15, steel), rect(258, 60, 118, 105, steel, 9),
        rect(270, 60, 94, 94, ink));
      moving(wave(218-w, 91, w, 53),
        line(`M317 101l${-42*Math.cos(angle)} ${42*Math.sin(angle)}M317 101l${42*Math.cos(angle)} ${-42*Math.sin(angle)}`, blue, 9),
        dot(317, 101, 6, brass));
      pin(0, 218-w, 91, 88); vertical(1, 367, 130 - 88*b);
    } else if (second === 'tune' || second === 'tuning') {
      // Compare two strings against a fixed reference. Exaggerate cents so
      // the separation remains visible at phone size.
      const width = 98 + (.5-b)*20;
      base(rect(20, 20, 380, 142, '#e5ebf2', 18), rect(36, 34, 348, 114, ink, 10));
      base(line('M55 91H367M210 42V140', steel, 1));
      for (let i = 0; i < 3; ++i) {
        base(line('M' + (63 + i*98) + ' 91q24.5 -58 49 0t49 0', '#afc1d0', 2));
        const amount = key !== 'level' ? 58 + (i - 1) * a * 30 : 15 + a * 71;
        moving(wave(210 + width*(i-1.5), 91, width, amount));
      }
      vertical(0, 81, 84 - 42 * a); pin(1, 260+74*b, 137, 74);
    } else if (key === 'rotor') {
      // Horn and scanner.
      const phi = 1.4 - 2.8*a;
      base(dot(116, 90, 73, ink), dot(116, 90, 62, steel),
        dot(311, 90, 64, ink), ...series(16, i =>
          dot(311 + 49 * Math.cos(i * Math.PI / 8), 90 + 49 * Math.sin(i * Math.PI / 8), 6, wood)));
      moving(svg('g', { transform: 'rotate(' + (phi * 180 / Math.PI) + ' 116 90)' },
        path('M59 68Q116 106 173 68V112Q116 74 59 112Z', '#fff2d0'), dot(116, 90, 13, tone)),
        line('M311 90L' + (311 + 48 * Math.sin(2.8 * b - 1.4)) + ' ' + (90 - 48 * Math.cos(2.8 * b - 1.4)), tone, 6));
      vertical(0, 116 + 53 * Math.cos(phi), 90 + 53 * Math.sin(phi), -108);
      pin(1, 311 + 48 * Math.sin(2.8 * b - 1.4), 90 - 48 * Math.cos(2.8 * b - 1.4));
    } else if (key === 'click') {
      const y = 34 + 55 * a;
      base(rect(30, 101, 141, 14, wood), dot(151, 94, 7, ink),
        line('M42 57L151 ' + y, steel, 10), dot(42, 57, 10, ink),
        rect(232, 24, 150, 134, ink, 16), dot(307, 91, 58, steel), dot(307, 91, 47, ink));
      moving(dot(307, 91, 12 + b * 27, tone), line('M154 102H211V91H232', tone, 3));
      pin(0, 44+107*a, 128, 107); pin(1, 319 + b * 27, 91);
    } else if (key === 'bank' || key === 'second' || key === 'chanter' || key === 'trumpets') {
      for (let i = 0; i < 2; ++i) {
        const y = 48 + i*87, amount = i ? b : a;
        if (key === 'chanter' && i) base(...series(3, j => rect(40, y-24+18*j, 331-62*j, 13, wood)));
        else if (key === 'chanter' || key === 'trumpets')
          base(path(`M36 ${y-9}h270q42 0 77 -25v68q-35 -25 -77 -25H36Z`, key === 'chanter' ? wood : brass));
        else base(...series(12, j => rect(45+j*28, y-29+j, 16, 56-j*2, steel, 5)),
          rect(35, y-24, 348, 8, ink));
        const gain = key === 'bank' ? (i ? 1-a : a)*(1-.5*b) : amount;
        moving(wave(50, y, 309, 62*gain));
        pin(i, 83 + 233*amount, y, 233);
      }
    } else if (key === 'coils') {
      const select = Math.min(3, Math.floor(values.coils / 25));
      base(line('M22 83H395', ink, 3), ...coil(83, 111), ...coil(195, 52),
        ...series(4, i => dot(45+i*39, 40, 7, i === select ? tone : steel)));
      if (select !== 1) moving(line('M90 94H142', tone, 5));
      if (select !== 0) moving(line('M202 69H254', select === 3 ? blue : tone, 5));
      moving(rect(305, 126-44*b, 60, 14, wood), wave(35, 82, 309, 42-38*b));
      pin(0, 45+39*select, 40, 117); vertical(1, 335, 134-44*b);
    } else if (key === 'reach') {
      const x = 175+126*a;
      base(rect(34, 89, 354, 55, wood), rect(61, 70, 10, 47, ink), line('M30 72H390', ink, 3));
      moving(path(`M${x} 86q-47 -53 0 -49q47 -4 0 49`, blue),
        line(`M66 72L${x} 86L388 72`, tone, 3),
        rect(45, 16+37*b, 63, 20, '#ce805b', 10), wave(66, 73, 317, 42-37*b));
      pin(0, x, 51, 126); pin(1, 45+95*b, 128, 95);
    } else if (key === 'fret' || second === 'neck') {
      const hand = key === 'fret' ? a : b, x = 55+133*hand;
      base(rect(24, 89, 214, 47, wood), ...series(7, i => rect(42+i*29, 83, 4, 53, steel)),
        line('M26 81H230', ink, 3));
      moving(rect(x-12, 20, 24, 62, blue, 12));
      if (key === 'fret') {
        base(rect(270, 21, 125, 140, ink, 8), dot(333, 91, 52, steel));
        moving(wave(281, 91, 104, 21+68*b));
        vertical(1, 333, 135-82*b);
      } else {
        moving(...series(10, i => wave(242+i*15, 91, 15, 86*Math.exp(-i/(1+13*a)))));
        pin(0, 260+115*a, 47);
      }
      pin(key === 'fret' ? 0 : 1, x, 50, 133);
    } else if (key === 'coil' && pickup[id]) {
      const x = 69+a*147;
      base(rect(22, 89, 376, 68, wood, 9), line('M29 78H391', ink, 3), ...coil(x-33, 111));
      if (frets) base(...series(6, i => rect(254+25*i, 85, 4, 65, steel)));
      strokes(270, 43, b);
      moving(wave(37, 77, 335, 33));
      pin(0, x, 111, 147); vertical(1, 360, 122-83*b);
    } else if (key === 'tube' || key === 'tubes' || key === 'kettle') {
      if (kind === 'bar') {
        resonators();
        base(rect(46, 72, 324, 16, plate), rect(58, 91, 302*(1-a), 9, ink));
      } else base(path('M52 72Q210 256 368 72Z', copper), line('M46 72H374', ink, 6));
      moving(wave(80, 124, 251, 55*a), ...series(15, i => wave(65+20*i, 58, 20, 60*Math.exp(-i/(1+18*b)))));
      vertical(0, 105, 146-45*a); pin(1, 216+138*b, 46);
    } else if (key === 'stiffness') {
      base(rect(34, 26, 14, 129, wood), rect(368, 26, 14, 129, wood));
      for (let i = 0; i < 3; ++i) {
        const y = 50+i*43;
        base(line(`M48 ${y}H368`, ink, 1+4*a));
        if (id === 'electric-grand') base(rect(333, y-12, 33, 24, ink));
        if (second === 'ring') {
          moving(...series(10, j => wave(48+j*32, y, 32, 35*Math.exp(-j/(1+14*b)))));
        } else moving(wave(48, y, 301+(1-i)*18*b, 31));
      }
      vertical(0, 95, 133-79*a); pin(1, 211+130*b, 133);
    } else if (key === 'body' || key === 'coil') {
      if (id === 'haegeum') {
        base(rect(60, 82, 325, 18, wood, 6), dot(107, 91, 73, copper), dot(107, 91, 65, skin),
          rect(99, 63, 10, 57, wood), line('M26 79H384M26 103H384', ink, 2));
      } else if (kind === 'bow' || id === 'upright-bass') {
        base(path('M22 91Q30 0 128 32Q177 65 229 28Q378 -14 397 91Q378 195 229 154Q177 117 128 150Q30 182 22 91Z', wood, ink),
          fHole(203, 56), fHole(203, 122), rect(225, 59, 10, 64, skin));
      } else if (kind === 'banjo' || id === 'shamisen') {
        base(rect(62, 18, 288, 146, skin, kind === 'banjo' ? 73 : 19), line('M30 91H382', ink, 3));
      } else if (id === 'sitar') {
        base(dot(117, 90, 77, wood), rect(131, 53, 255, 75, wood, 12),
          ...series(6, i => line(`M${204+i*29} 56q-16 32 0 68`, brass, 5)),
          ...series(7, i => line(`M94 ${61+9*i}H382`, ink, 1.5)),
          rect(86, 51, 35, 76, skin, 12));
      } else if (kind === 'course' || bridges) {
        base(path('M25 149L74 32H343L392 149Z', wood), ...series(9, i => line(`M75 ${50+10*i}H344`, skin, 2)));
        if (bridges) base(...series(8, i => path(`M${100+26*i} ${52+10*i}l9 -15 9 15Z`, ink)));
        else base(line('M128 45V138M278 45V138', ink, 6));
      } else base(rect(30, 23, 355, 136, wood, 39), dot(205, 91, 54, ink));
      moving(wave(42, 87, 202, 24+82*a));
      if (second === 'touch') strokes(267, 90, b);
      else moving(...series(3, i => wave(242, 65+29*i, 125, 39*b)));
      vertical(0, 101, 131-82*a); vertical(1, 352, 131-82*b);
    } else if (key === 'brass' || key === 'valve') {
      const horn = second === 'hand', cornett = id === 'cornett';
      if (key === 'brass') {
        // The brighter the brass, the steeper the leading edge of each cycle.
        const n = second === 'players' ? 1+Math.round(3*b) : 1;
        for (let i = 0; i < n; i++) {
          const y = 91+(i-(n-1)/2)*35;
          moving(...series(3, j => line(`M${33+j*69} ${y+13}q${30-a*29} -50 69 0`, tone, 4)));
        }
        vertical(0, 69, 139-90*a);
        if (second === 'players') { pin(1, 252+115*b, 91, 115); return; }
      } else {
        base(rect(24, 83, 219, 20, cornett ? wood : brass));
        if (cornett) base(...series(5, i => dot(52+i*39, 93, 6, ink)), dot(130, 93, 6*a, skin));
        else if (horn) base(dot(128, 93, 43, ink), line(`M90 ${93-29*a}L166 ${93+29*a}`, brass, 13));
        else base(rect(85, 55, 41, 94, ink), rect(93, 25+32*a, 25, 87, steel), rect(82, 25+32*a, 47, 10, ink));
        pin(0, 53+128*a, 40, 128);
      }
      if (second === 'attack') {
        moving(line(`M241 139L${374-109*b} 53H394`, tone, 6));
        pin(1, 269+107*b, 139, 107);
      } else {
        base(path('M233 82Q326 82 381 26V160Q326 108 233 108Z', cornett ? wood : brass));
        if (horn) {
          const x = 372-64*b;
          moving(path(`M405 132L${x} 112q-17 -7 -24 -31q-2 -10 9 -8l15 9l-8 -33q0 -15 13 -9L405 91Z`, '#be785a', ink));
        }
        else moving(path(`M${367-71*b} 95L394 67V123Z`, steel, ink));
        pin(1, 252+111*b, 142, 111);
      }
    } else if (key === 'roll' || key === 'press') {
      const roll = key === 'press' ? b : a, n = roll ? 3+Math.round(10*roll) : 1;
      const gain = second === 'velocity' ? 1-.7*b : second === 'raise' ? .3+.7*b : 1;
      if (key === 'press') {
        base(path('M30 105Q105 164 180 105Z', wood, ink));
        moving(line(`M30 105Q105 ${105+34*a} 180 105`, skin, 7), rect(92, 62+17*a, 26, 43, blue, 12));
      }
      base(line('M29 91H393', steel, 2));
      moving(...series(n, i => {
        const span = key === 'press' ? 191 : 348;
        const x = 386-span+i*span/n, width = Math.min(103, (span-10)/n)*(key === 'press' ? 1-.38*a : 1);
        return wave(x, 91, width, 92*gain);
      }));
      pin(0, 45+a*123, 46); pin(1, 242+b*123, 135);
    } else if (key === 'ring') {
      // Plucked strings decay while sympathetic strings ring on.
      base(line('M32 59H386M32 121H386', steel, 2));
      moving(...series(16, i => wave(34+22*i, 59, 22, 56*Math.exp(-i/(1+23*a)))));
      if (second === 'touch') strokes(241, 127, b);
      else moving(...series(5, i => wave(44+65*i, 121, 65, 51*b)));
      pin(0, 45+a*123, 45); vertical(1, 332, 144-56*b);
    } else if (key === 'pulse' || key === 'tremolo' || key === 'shake' || key === 'throat' || key === 'expression') {
      // Depth and rate are distinct. Player variation affects successive strokes.
      if (key === 'expression') strokes(86, 91, a);
      else if (key === 'throat') {
        base(path(`M26 64Q108 ${-10+68*a} 186 64V118Q108 ${192-68*a} 26 118Z`, skin, wood));
        moving(wave(37, 91, 135, 16+33*a));
      } else moving(...series(3, i => wave(26+i*56, 91, 56, 68*a)));
      if (second === 'touch') strokes(281, 91, b);
      else if (second === 'temper') moving(wave(222, 78, 138, 39), wave(222, 109, 138-32*b, 39));
      else moving(...series(13, i => wave(220+i*13, 91, 13, b*(second === 'flutter' ? 44 : 20+36*Math.sin(7*i)))));
      pin(0, 45+a*123, 44); pin(1, 242+b*123, 139);
    } else if (second === 'pan' || key === 'pan') {
      const where = key === 'pan' ? a : b, level = key === 'pan' ? b : a;
      const x = 92 + where * 236;
      base(...[22, 345].flatMap(left => [rect(left, 27, 53, 128, ink, 6),
        dot(left + 26, 58, 13, steel), dot(left + 26, 111, 21, steel), dot(left + 26, 111, 10, ink)]));
      moving(wave(84, 90, 252, key === 'touch' ? 34 : 14 + level * 72), line('M' + x + ' 71v55', tone, 4));
      if (key === 'touch') strokes(215, 54, a);
      pin(key === 'pan' ? 0 : 1, x, 125); vertical(key === 'pan' ? 1 : 0, 146, 55 - level * 21);
    } else if (['cup', 'single', 'double', 'bag'].includes(kind)) {
      const y = 64 + b * 21, x = 82 + a * 30;
      if (kind === 'cup') {
        if (id === 'cornett') {
          base(path('M137 50Q167 81 201 81L383 52V128L201 99Q167 99 137 130Z', wood, ink),
            path('M138 62Q166 87 201 87L383 67V113L201 93Q166 93 138 118Z', ink),
            ...series(5, i => dot(235+31*i, 76-i*5, 6, ink)));
        } else base(path('M141 25Q172 72 227 72H317Q353 72 384 37V145Q353 106 317 106H227Q172 106 141 152',
          brass, ink), path('M144 45Q171 81 227 81H326L375 60V121L326 97H227Q168 97 144 134Z', ink),
          rect(132, 18, 18, 55, wood, 8), rect(132, 106, 18, 55, wood, 8));
        moving(path(`M51 32Q157 44 126 ${y}L48 70M51 148Q157 136 126 ${180 - y}L48 109`, '#be785a'));
      } else {
        const both = kind !== 'single';
        if (id === 'clarinet') base(rect(192, 64, 194, 52, ink), rect(210, 76, 176, 28, skin));
        else base(path('M192 64L386 44V136L192 116Z', ink), path('M210 76L386 58V122L210 104Z', skin));
        if (!both) base(...series(5, i => rect(216+7*i, 58, 4, 64, steel)));
        if (kind === 'bag') base(rect(14, 22, 202, 136, '#963e39', 45), rect(189, 54, 29, 72, wood));
        const top = both ? y : 84;
        moving(path(`M117 ${top}Q188 49 215 61V77L117 ${top+4}Z`, both ? wood : ink),
          path(`M117 ${180-y}Q188 131 215 119V103L117 ${176-y}Z`, wood));
      }
      moving(...series(3, i => line(`M${x - 46} ${82 + i * 8}L113 90H199`, tone, 2)),
        wave(199, 90, 176, a * 21));
      pin(0, x - 46, 90);
      vertical(1, 146, 188 - y, -72);
    } else if (key === 'jet') {
      // Travel time along the jet and rise of the attack, independent of aim.
      const x = 91+107*a;
      base(line('M30 91H207M228 141H393', steel, 2));
      moving(...series(3, i => line(`M35 ${83+8*i}H${x}`, tone, 3)),
        path(`M${x} 91l20 -19v38Z`, ink),
        line(`M233 139L${371-110*b} 56H394`, tone, 6));
      pin(0, x, 91, 107); pin(1, 269+107*b, 139, 107);
    } else if (kind === 'lips') {
      base(path('M28 89C26 19 159 11 237 47L333 60L377 82H301Q190 34 70 90Q203 150 301 98H377L333 124L237 137C130 179 28 154 28 89Z', '#bd7257'));
      moving(wave(68, 91, 191, 24+66*a), ...series(3, i => line(`M236 ${86+i*4}H350l46 ${23-46*b}`, tone, 3)));
      vertical(0, 152, 136-86*a); vertical(1, 352, 127-74*b);
    } else if (['jet', 'duct', 'bottle', 'pipes'].includes(kind)) {
      if (kind === 'pipes') {
        base(...series(6, i => path(`M${153+i*42} 88v${73-8*i}h33V88`, 'none', wood, 7)));
      } else if (kind === 'bottle') {
        base(path('M148 88v21Q41 131 91 164H293Q349 133 206 109V88', 'none', steel, 8));
      } else if (id === 'ocarina') {
        base(path('M142 88C111 173 331 191 387 113Q397 63 248 67L206 88', skin, wood, 6),
          ...series(4, i => dot(245+32*i, 112, 8, ink)));
      } else {
        base(path('M206 88L277 59H394V79H278Z', ink), line('M140 88V139H395', steel, 10),
          ...series(4, i => rect(281+28*i, 56, 12, 26, '#e8eef4')));
      }
      const y = 88-33*b;
      if (kind === 'duct') base(rect(24, 33, 120, 43, wood), rect(24, 98, 120, 39, wood));
      else base(path('M22 31Q119 30 128 76H22M22 135Q111 127 128 99H22', '#bb795d'));
      moving(...series(3, i => line(`M32 ${84+i*4}H143Q180 88 206 ${y-4+i*4}`, tone, 1+2*a)),
        wave(150, 126, kind === 'pipes' ? 34 : 104, 11+35*a));
      pin(0, 39+83*a, 88, 83); vertical(1, 206, y);
    } else if (['amp', 'bridge', 'banjo', 'pickup', 'zither'].includes(kind)) {
      const x = kind === 'amp' ? 152 : 91 + 203*b;
      const y = 65 - 16*a;
      const contact = kind === 'amp' ? b : (values.coil ?? 50)/100;
      base(rect(24, 100, 368, 48, wood, 8));
      if (bridges) base(path('M38 132L55 70L72 132Z', skin, ink));
      else {
        base(rect(47, 71, 16, 54, ink), rect(306, 79, 88, 28, ink));
        if (id === 'sitar') base(...series(4, i => line(`M${314+i*21} 101q7 -49 14 0`, brass, 3)));
        else if (frets) base(...series(5, i => rect(310+18*i, 76, 3, 8, steel)));
      }
      if (kind === 'pickup' || kind === 'amp') {
        base(...coil(78 + contact * 147, 121), line('M56 133H366', ink, 3));
      } else if (kind === 'banjo' || id === 'shamisen') {
        base(rect(25, 100, 267, 49, skin, kind === 'banjo' ? 24 : 5), line('M29 100H295', ink, 4));
      } else if (id === 'upright-bass') {
        base(fHole(126, 118), fHole(229, 118));
      } else if (kind === 'zither') {
        base(...series(6, i => line('M43 ' + (108 + i * 6) + 'h322', ink, 1.5)));
        if (bridges) base(...series(5, i => path(`M${81+i*46} ${115+6*i}l10 -24 10 24Z`, skin)));
        else base(rect(34, 77, 57, 16, skin, 7), dot(161, 128, 32, wood));
      } else {
        base(svg('ellipse', { cx: 177, cy: 122, rx: 56, ry: 21, fill: ink, stroke: '#efc38c', 'stroke-width': 4 }));
      }
      base(line('M28 72H392', ink, 2), dot(55, 72, 6, steel));
      moving(line(`M55 72L${x} ${y}L314 72`, tone, 3));
      if (['nylon-guitar', 'finger-bass', 'upright-bass', 'fretless-bass', 'slap-bass', 'popped-bass'].includes(spec.id)) {
        moving(path(`M${x-63} ${y-30}l50 28q34 8 21 -21l-46 -22`, '#d99678', blue));
      } else {
        moving(path(`M${x} ${y}q-56 -49 -4 -48q47 0 4 48`, '#a7c9ef', blue));
      }
      paired = kind !== 'amp';
      vertical(0, x, y - 6, -60);
      if (paired) moving(line(`M${x} ${y + 5}V131`, blue, 1.5));
      pin(1, kind === 'amp' ? 110 + b * 147 : x, kind === 'amp' ? 127 : 132, paired ? 203 : 147);
    } else if (kind === 'triangle') {
      const x = 60 + a * 80, y = 129 - b * 55;
      base(line('M277 148H136L210 22L277 132', steel, 12));
      moving(line('M' + x + ' 66L229 ' + y, ink, 9), wave(241, 71, 136-65*b, 14 + a * 32));
      pin(0, x, 66); vertical(1, 229, y);
    } else if (['bar', 'disc', 'bell', 'agogo', 'block', 'pan', 'drum', 'course'].includes(kind)) {
      const fixed = kit || second === 'pressure' || second === 'grip';
      const x = fixed ? 158 : (second === 'rim' ? 210 : 114) + b * 103;
      const y = 71 - 28 * a;
      paired = !fixed;
      if (kind === 'bar') {
        resonators();
        base(plate === wood ? path('M35 92H385V117H302Q210 89 118 117H35Z', wood)
          : rect(35, 92, 350, 14, plate), dot(105, 104, 4, ink), dot(315, 104, 4, ink));
      } else if (kind === 'bell') {
        // Strike the side of a single suspended tube, near its crown.
        const u = 189 + a * 35, v = 97 - b * 61;
        base(...series(3, i => rect(247 + i * 50, 19, 38, 148 - i * 13, '#d4a354', 5)),
          ...series(3, i => rect(254 + i * 50, 24, 6, 137 - i * 13, '#ffe6a8')),
          line('M219 30H397', ink, 4));
        moving(line(`M${u} ${v}l-132 38`, wood, 11), rect(u-24, v-19, 48, 38, ink, 6),
          wave(269, 91, 119, 15 + a * 55));
        paired = true;
        pin(0, u-132, v+38, 65); vertical(1, u, v, -61);
        return;
      } else if (kind === 'agogo') {
        base(path('M32 137L154 103H240L379 134V64L240 89H154L32 52Z', steel),
          line('M154 96Q180 154 245 96', ink, 7));
      } else if (kind === 'block') {
        base(rect(41, 91, 338, 76, wood, 7), rect(40, 120, 246, 16, ink, 7));
      } else if (kind === 'course') {
        base(path('M36 158L92 57H326L385 158Z', wood),
          ...(id === 'santur'
            ? series(20, i => line('M78 ' + (78 + 14*Math.floor(i/4) + 2*(i%4)) + 'h254', '#fff2d0', 1))
            : series(8, i => line('M78 ' + (80 + 9 * i) + 'h254', '#fff2d0', 2))),
          line('M94 66V154M302 66V154', ink, 7));
      } else if (kind === 'disc') {
        base(path('M32 106Q183 103 193 89Q210 68 227 89Q237 103 388 106Q219 143 32 106', '#d5aa58'),
          rect(205, 75, 10, 93, steel));
      } else if (id === 'taiko' || kit && section === 2) {
        base(path('M71 89Q37 125 78 159H342Q383 125 349 89Z', wood, ink),
          rect(60, 84, 300, 18, skin, 7), ...series(13, i => dot(77+22*i, 99, 3, ink)));
      } else if (kind === 'pan') {
        base(path('M44 88Q210 155 376 88V131Q210 185 44 131Z', steel, ink),
          ...series(6, i => line(`M${55+i*51} ${91+i*(5-i)*4}q24 16 47 0`, ink, 3)));
      } else if (kind === 'drum' && spec.id !== 'kettle-drum') {
        base(rect(67, 88, 286, 73, wood, 12), rect(80, 98, 260, 49, '#fae1b8'),
          ...series(5, i => rect(83 + 61 * i, 92, 7, 64, steel)),
          line('M60 87H360M60 155H360', ink, 7));
        if (kit && !section) base(...series(4, i => wave(86, 143 + i * 4, 246, 5)));
      } else {
        base(path('M56 87Q210 247 364 87Z', copper),
          line('M53 88H367', ink, 7), line('M70 96Q210 206 350 96', ink, 3));
      }
      const w = kit ? 300 - 96 * b : 300;
      moving(wave(359-w, 93, w, 10 + a * 22));
      if (kit && section === 2) {
        moving(path(`M42 ${y-24}q56 -10 94 10l42 27q-3 27 -63 1l-73 -8Z`, '#ca8262', ink));
      } else if (id === 'celesta') {
        moving(line(`M${x-89} ${y-10}L${x} ${y+9}`, wood, 8),
          rect(x-19, y-6, 38, 36, skin, 14), rect(x-11, y-4, 22, 19, wood, 8));
      } else {
        moving(line(`M${x-79} ${y-10}L${x} ${y+10}`, wood, 10), dot(x, y+10, 19, ink));
      }
      vertical(0, x - (id === 'celesta' ? 89 : 79), y - (kit && section === 2 ? 0 : 10));
      if (kit) pin(1, 254 + 96*b, 93, 96);
      else if (paired) pin(1, x, y + 10, 103);
      else {
        const press = 34 + 47 * b;
        moving(rect(276, press - 18, 56, 31, blue, 13));
        pin(1, 249 + 103*b, 135, 103);
      }
    } else if (kind === 'comb') {
      // A pinned cylinder lifts the free end of a comb tooth.
      base(rect(25, 32, 41, 120, ink), ...series(8, i => rect(60, 34+i*15, 185-i*4, 8, steel)),
        dot(303, 91, 63, brass), dot(303, 91, 48, wood), dot(303, 91, 11, ink),
        ...series(12, i => svg('g', { transform: 'rotate(' + i*30 + ' 303 91)' }, rect(300, 19, 6, 11, ink))));
      const x = 133+100*b;
      moving(line(`M62 86Q${x} 86 239 ${78-32*a}`, tone, 6), line(`M${x} 133V86`, blue, 2));
      vertical(0, 247, 70-35*a); pin(1, x, 140, 100);
    } else if (kind === 'thumb') {
      base(...series(11, i => rect(48+i*30, 33, 22, 124-Math.abs(i-5)*12, steel, 5)),
        rect(31, 47, 358, 20, wood), rect(32, 61, 355, 6, ink));
      const y = 74+69*b;
      moving(line(`M210 63q0 61 ${a*28} 84`, tone, 5), rect(219, y-12, 115, 24, '#ce805b', 12));
      pin(0, 152+77*a, 126); pin(1, 298+72*b, y, 72);
    } else if (kind === 'wheel') {
      const x = 36 + a * 102, y = 73 - 37 * b;
      base(...series(5, i => rect(21, 27 + 31 * i, 133, 8, steel)),
        ...series(5, i => rect(25 + a * [91, 99, 102, 54, 100][i], 20 + 31 * i, 22, 22, ink)),
        dot(310, 103, 60, ink), dot(310, 103, 46, steel), dot(310, 103, 24, ink),
        ...series(24, i => svg('g', { transform: 'rotate(' + i * 15 + ' 310 103)' },
          rect(305, 36, 10, 14, ink))), ...coil(161, 103));
      moving(wave(208, 24, 177, 10 + b * 25), dot(310, 103, 9, tone));
      pin(0, x, 93); vertical(1, 210, y + 37);
    } else if (kind === 'reed') {
      const y = 95 - b * 49;
      base(rect(26, 97, 83, 30, steel), rect(342, 97, 53, 30, steel),
        rect(44, 77, 48, 20, ink), dot(68, 87, 6, wood),
        path(`M85 89Q205 88 322 ${y}v8Q195 96 85 97Z`, wood));
      moving(line(`M104 97Q238 102 324 ${108 + 47 * a}`, tone, 3),
        ...series(4, i => line(`M${125 + i * 36} ${69 - 33 * a}q0 26 14 33`, tone, 3)));
      vertical(0, 179, 69 - 33 * a); vertical(1, 322, y);
    } else if (kind === 'flue') {
      if (key === 'stops') {
        base(...series(6, i => rect(20+i*41, 20+i*14, 34, 134-i*14, i<=a*5 ? steel : '#d6dfe6', 4)),
          rect(19, 145, 241, 15, wood));
        moving(...series(4, i => line(`M${285+i*26} 152v${-33-87*b}l-7 11m7 -11l7 11`, tone, 4)));
        pin(0, 37+205*a, 119, 205); vertical(1, 324, 119-85*b);
      } else {
        const y = 42+44*a;
        base(path('M78 162V116H104V21H228V161H206V42H126V122H99V162Z', steel),
          path(`M126 ${y}l34 -23V${y}Z`, ink), path('M127 109L174 128H127Z', wood));
        moving(line(`M115 159V123Q119 105 133 ${y}`, tone, 4),
          ...series(9, i => wave(251+i*16, 94, 16, b*95*Math.exp(-i/4))));
        pin(0, 52+103*a, 129, 103); vertical(1, 316, 134-92*b);
      }
    } else if (kind === 'tine') {
      const offset = (k, v) => {
        const c = spec.controls.find(c => c.key === k);
        return (v - c.min) / (c.max - c.min);
      };
      const x = 115 + 100 * offset('strike', values.strike);
      const y = 113 - 58 * offset('pickup', values.pickup);
      base(rect(26, 38, 60, 70, ink), rect(48, 32, 180, 14, steel),
        dot(55, 67, 9, steel), rect(83, 82, 195, 5, ink),
        ...series(7, i => rect(234 + i * 4, 77, 3, 15, steel)), ...coil(313, y));
      moving(wave(86, 85, 190, 8 + values.ring * .3), line(`M${x-75} ${145-25*values.hammer/127}L${x} 120`, wood, 9),
        rect(x - 14, 97, 28, 33, ink, 8));
      if (key === 'pickup') {
        vertical(0, 345, y, -70); vertical(1, 132, 85 - 30 * b);
      } else {
        paired = true;
        vertical(0, x - 75, 145 - 25 * a); pin(1, x, 107, 100);
      }
    } else {
      if (upright) {
        const y = 141-88*b, x = 104+51*a;
        base(rect(262, 15, 16, 152, wood), line('M232 17V165M241 17V165', ink, 3));
        moving(line(`M${x} 151L${x+33} ${y}H212`, wood, 10), rect(181, y-18, 49, 36, skin, 15),
          rect(184, y-12, 18+17*a, 24, wood, 10), line(`M237 18Q${283+38*a} ${y} 237 165`, tone, 3));
        pin(0, x, 142); vertical(1, 222, y, -88);
        return;
      }
      // Put the bridge at the left so moving right travels toward the middle.
      const fromBridge = kind === 'hammer' || kind === 'jack';
      if (fromBridge) {
        for (const group of [frame, motion]) group.setAttribute('transform', 'translate(420 0) scale(-1 1)');
      }
      const x = 342 - 106*b;
      const y = 139 - 28 * a;
      base(rect(25, 49, 17, 42, steel), rect(376, 49, 17, 42, steel),
        line('M30 61H390M30 70H390', ink, 2));
      moving(wave(36, 65, 349, 12 + 25 * a));
      if (kind === 'jack') {
        // The moving contact is the quill tip. The jack travels with it.
        const jack = x-64;
        moving(rect(jack-14, 19, 28, 139, wood), rect(jack-8, 27, 16, 63, ink),
          path(`M${jack} 80L${x} ${72-30*a}L${jack} 68Z`, skin, ink), dot(jack, 83, 4, steel));
        paired = true;
        vertical(0, 420-x, 72-30*a); pin(1, 420-jack, 143, 106);
      } else if (kind === 'clav') {
        base(rect(85, 21, 26, 36, ink), rect(79, 53, 38, 9, wood),
          rect(54, y, 184, 18, wood), rect(84, 88, 28, y-87, ink));
        moving(rect(80-10*b, 70, 36+20*b, 22, '#885445', 4+7*b),
          line(`M150 72Q207 ${27+35*b} 338 72`, tone, 4));
        vertical(0, 98, y); vertical(1, 289, 130-78*b);
      } else if (spec.id === 'concert-grand' && hammer) {
        // The projected shank's pivot is 4% in and the felt is at 91%.
        const left = x - 224;
        const top = y - 40;
        moving(svg('image', { href: hammer, x: left, y: top, width: 246, height: 98,
          transform: `rotate(-8 ${left} ${top})` }),
          line(`M${x} 62V${top+18}`, tone, 2));
        paired = true;
        vertical(0, 420-x+148, top+20); pin(1, 420-x, top+18, 106);
      } else {
        moving(rect(44, 127, 65, 30, ink), line(`M77 135L${x} ${y - 12}`, wood, 10),
          dot(77, 135, 8, steel));
        moving(rect(x - 21, y - 34, 42, 46, wood, 19),
          rect(x - 21, y - 39, 42, 27, '#dcc2a2', 13));
        paired = true;
        vertical(0, 420-x+82, y-4); pin(1, 420-x, y-23, 106);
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
        const path = options.path.split('.').map(p => /^\d+$/.test(p) ? Number(p) : p);
        const ops = keys.map(key => root.S88Ops.set([...path, key], next.controls[key]));
        if (!root.S88App.editBy(ops, name)) throw new Error(t('daw-that-can-t-be-done-here'));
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
      await navigator.clipboard.writeText(code.value);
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
  const zone = zones && h('select', {
    class: 'ml-zone', 'aria-label': text('zone'), title: text('zone'),
    onchange() {
      state.note = Number(zone.value);
      state.section = zones.find(([key]) => key === state.note)[2];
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
        figure.replaceChildren(...(zone ? [zone] : []), name);
      } }) : name);
  const detail = h('div', { class: 'ml-detail' });
  const picture = h('div', { class: 'ml-picture' }, figure);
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
        button('pl-b pl-q ml-reset', reset, icon('undo', 18), text('reset')),
        h('a', { class: 'pl-b pl-q ml-sources', href: '#docs:sources/' + spec.id, title: t('synthbook-sources') }, t('synthbook-sources')),
        modes),
      h('footer', { class: 'ml-listen' }, h('span', null, text('touch')), touch,
        button('lab-btn ml-hear', hear, icon('play', 18), hearLabel)),
      body, message));
  el.classList.toggle('ml-fitted', !grand);
  el.classList.toggle('ml-cut', !!kind);
  function show() {
    seal();
    revision++;
    if (zone) zone.value = state.note;
    const part = parts[state.section];
    const title = t(part.label);
    sliders.clear();
    closeUp = overlay = null;
    message.textContent = '';
    el.dataset.view = state.mode;
    tabs.hidden = state.mode !== 'edit';
    mark(tabs, 'part', state.section);
    figure.querySelector('.ml-pointer')?.remove();
    picture.replaceChildren(figure);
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
        const body = root.S88ModelPictures.portrait({id:spec.id, src:pictureUrl, points}, name, [...sliders.values()]);
        for (const grip of body.querySelectorAll('.ml-grip')) keyboard(grip);
        picture.replaceChildren(body, ...(zone ? [zone] : []));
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
