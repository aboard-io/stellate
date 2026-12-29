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

// The point on the grand and the label center are in the artwork's 530 × 445 view.
const pianoParts = [
  { key: 'hammers', hue: 'grit',  icon: 'hammer', point: [210, 213, 94, 117], pair: ['hardness', 'strike'] },
  { key: 'strings', hue: 'pitch', icon: 'apart',  point: [319, 182, 407, 84], pair: ['stiffness', 'spread'] },
  { key: 'body',    hue: 'space', icon: 'room',   point: [360, 215, 426, 274], pair: ['decay', 'body'] },
  { key: 'setup',   hue: 'move',  icon: 'fork',   point: [307, 89, 160, 44], pair: ['lid', 'stretch'] },
].map(part => ({ ...part, label: 'model-lab-' + part.key, about: 'model-lab-' + part.key + '-about' }));
const touches = [[33, 'soft'], [80, 'medium'], [112, 'firm']];

// InstrumentKit validates that the SPL pairs are complete and in order.
// Only point to a physical part when the illustration supplies its position.
function groups(spec, art) {
  return spec.groups.map(({ label, about }, index) => {
    const [first, second] = spec.controls.slice(2 * index, 2 * index + 2);
    return {
      label, about, pair: [first.key, second.key], hue: first.hue, icon: first.icon,
      point: art.points?.[index],
    };
  });
}

// Grand 3, middle C. Interpolate STRIKE_AT between MIDI 54 and 63 in
// PianoProfiles.h, then apply the same multiplier as Piano.cpp.
const contact = value => (.1105 + (60 - 54) / (63 - 54) * (.0992 - .1105)) * 2 ** ((value / 127 - .5) * 1.18);

function svg(name, attrs, ...children) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  el.append(...children);
  return el;
}
const line = (d, stroke, width) => svg('path', { d, stroke, fill: 'none', 'stroke-width': width });

function pointer(part, color, title) {
  const [x, y, a, b] = part.point;
  const d = 'M' + x + ' ' + y + 'V' + b + 'H' + a;
  return svg('svg', { class: 'ml-pointer', viewBox: '0 0 530 445', 'aria-hidden': true },
    line(d, 'white', 4), line(d, color, 2),
    svg('circle', { cx: x, cy: y, r: 14, fill: color, opacity: .25 }),
    svg('circle', { cx: x, cy: y, r: 6, fill: color, stroke: 'white', 'stroke-width': 2.5 }),
    svg('rect', { x: a - 54, y: b - 16, width: 108, height: 32, rx: 8, fill: color }),
    svg('text', { x: a, y: b + 5, fill: 'white', 'text-anchor': 'middle' }, title));
}

// Guitar.cpp, pickupM in the fitted courses, in centimeters from the bridge.
// Plucking distance also depends on the stopped length and the player's hand.
const pickup = {
  'electric-guitar': 4.1565, 'muted-guitar': 4.4723, 'finger-bass': 15.272,
  'picked-bass': 6.114, 'fretless-bass': 4.7453, 'slap-bass': 5.7155, 'popped-bass': 10.392,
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
  // Built.cpp applies the zone level relative to 50 and exp2(offset / 150).
  if (id === 'gm-kit') return key.endsWith('pitch')
    ? n => (n - 50) * 8 + ' cents'
    : n => (20 * Math.log10(n / 50)).toFixed(1) + ' dB';
  if (key === 'tune' || key === 'tuning') return n => n + ' cents';
  if (key === 'strike' && id === 'concert-grand')
    return n => text('percent', { value: (100 * contact(n)).toFixed(1) });
  if (key === 'coil' && pickup[id])
    return n => (pickup[id] * 8 ** (n / 100 - .5)).toFixed(2) + ' cm';
  // Brass.cpp slide time constant and Tonewheel.cpp target horn rate.
  // StruckKeys.cpp stops the vanes at zero.
  if (key === 'motor') return n => (n ? .8 + 7.2 * (n / 100) ** 2 : 0).toFixed(2) + ' Hz';
  if (key === 'slide') return n => (25 * 12 ** (n / 127)).toFixed(1) + ' ms';
  if (key === 'rotor' && max === 127) return n =>
    (n / 127 < .06 ? 0 : .8 * 8.4 ** Math.max(0, (n / 127 - .3) / .7)).toFixed(2) + ' Hz';
  // Synth.cpp multiplies by the operator and patch levels divided by 100.
  if (['level', 'raise', 'second', 'trumpets', 'bone', 'chanter', 'drone'].includes(key))
    return n => (n ? (20 * Math.log10(n / 100)).toFixed(1) : '−∞') + ' dB';
  if (key === 'speed') return n => Math.round((n - 64) * 100 / 64) + '%';
  if (key === 'pan') return n => n === 0 ? '0' : Math.abs(n) + (n < 0 ? ' L' : ' R');
  if (min === 0 && max === 100) return n => n + '%';
  return String;
}

function typed(item, format, input) {
  const s = input.trim().replace('−', '-').replace(',', '.');
  if (!s) return NaN;
  if (s === '-∞ dB' && item.min === 0) return 0;
  if (Number.isFinite(Number(s))) return Number(s);
  if (item.key === 'pan' && /^\d+\s*[LR]$/i.test(s)) return parseInt(s) * (/L$/i.test(s) ? -1 : 1);
  const unit = format(item.max).replace(/^[-.\d]+/, '').trim();
  if (!unit || !s.endsWith(unit)) return NaN;
  const amount = s.slice(0, -unit.length).trim();
  if (!amount) return NaN;
  const n = Number(amount);
  let nearest = NaN, distance = Infinity;
  for (let i = item.min; i <= item.max; i++) {
    const d = Math.abs(parseFloat(format(i)) - n);
    if (d < distance) { nearest = i; distance = d; }
  }
  return nearest;
}

// Section views. The blue part travels with the contact or valve setting.
// A second handle controls how strongly the vibrating part is driven.
const actions = {
  'concert-grand': 'hammer', 'steel-guitar': 'bridge', 'nylon-guitar': 'bridge',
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
  'whistle': 'duct',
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
  'guitar-harmonics': 'pickup',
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

function mechanism(kind, spec, t, change, done, section, format, hammer) {
  const kit = spec.id === 'gm-kit';
  if (kit) kind = ['drum', 'disc', 'drum', 'triangle'][section];
  const ink = '#24374b', steel = '#8397a9', wood = '#ba7844';
  const blue = '#1366cd', tone = '#ed7219';
  const path = (d, fill, stroke = 'none', width = 2) =>
    svg('path', { d, fill, stroke, 'stroke-width': width });
  const rect = (x, y, width, height, fill, rx = 2) =>
    svg('rect', { x, y, width, height, fill, rx });
  const dot = (cx, cy, r, fill) => svg('circle', { cx, cy, r, fill });
  const series = (n, make) => Array.from({ length: n }, (_, i) => make(i));
  const frame = svg('g', {}), motion = svg('g', {});
  const el = svg('svg', { viewBox: '0 0 420 182', 'stroke-linejoin': 'round',
    'stroke-linecap': 'round', 'data-kind': kind, class: 'ml-section', role: 'group', 'aria-label': t(spec.title || 'model-lab-grand') }, frame, motion);
  const settings = spec.controls.slice(section * 2, section * 2 + 2);
  const readout = svg('text', { class: 'ml-reading', x: 210, y: 99, 'text-anchor': 'middle' });
  const tip = svg('g', { visibility: 'hidden', 'pointer-events': 'none' },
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
      'data-key': item.key },
      svg('title', {}, label + ' · ' + t(item.low) + ' – ' + t(item.high)),
      rect(-33, -33, 66, 66, 'transparent'),
      dot(0, 0, 15, 'white'), dot(0, 0, 12, blue), arrow);
    el.append(handle);
    handle.addEventListener('keydown', e => {
      const step = e.shiftKey ? 10 : 1;
      const v = values[item.key];
      const next = { ArrowLeft: v - step, ArrowRight: v + step, ArrowUp: v + step,
        ArrowDown: v - step, Home: item.min, End: item.max }[e.key];
      if (next == null) return;
      e.preventDefault();
      e.stopPropagation();
      change(item.key, next, 'key:' + spec.id + '.' + item.key);
      done?.();
    });
    begin[i] = e => {
      if (!e.isPrimary || e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      const tracks = paired ? [0, 1] : [i];
      const start = { ...values };
      const bounds = el.getBoundingClientRect();
      const scale = Math.min(bounds.width / 420, bounds.height / 182);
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
    const coil = (x, y) => [
      rect(x, y - 18, 66, 36, ink, 5), rect(x - 10, y - 5, 86, 10, steel),
      ...series(12, i => rect(x + 5 + 5 * i, y - 15, 3, 30, '#ce8a4b')),
    ];
    const wave = (x, y, w, amp) =>
      line(`M${x} ${y}q${w / 4} ${-amp} ${w / 2} 0t${w / 2} 0`, tone, 3);
    const key = settings[0].key;
    const second = settings[1].key;
    if (kind === 'bow' && section < 2) {
      // Across the strings, seen down the neck. In the side view the
      // bridge is on the left and the fingerboard runs off to the right.
      if (!section) {
        paired = true;
        const x = 18 + b * 92, y = 70 + 27 * a;
        base(path('M48 161Q210 45 372 161L345 170Q210 84 75 170Z', wood, ink),
          ...[97, 169, 241, 313].map((x, i) => dot(x, [133, 113, 113, 133][i], 5, ink)));
        moving(line(`M${x} ${y}Q204 ${209-y} ${x+280} ${y}`, '#dda963', 7),
          line(`M${x} ${y-10}q140 -55 280 2`, ink, 6),
          rect(x, y - 27, 48, 28, blue, 5), rect(x + 270, y - 14, 13, 16, blue),
          dot(205, 106, 7, tone), wave(154, 106, 103, 12 + 23 * a));
        vertical(0, x + 24, y - 13, 60);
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
      const x = 90 + 170 * a, y = 44 + 44 * b;
      base(rect(23, 94, 371, 51, wood), ...series(11, i => rect(38 + i*28, 84, 5, 17, steel)),
        line('M27 84H391', ink, 3));
      moving(rect(x - 17, 19, 34, 65, blue, 16), rect(314, y, 55, 19, ink, 7),
        wave(x, 84, 390 - x, 13 + b * 38));
      pin(0, x, 50, 170); vertical(1, 342, y + 8, 65);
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
      vertical(0, 370, y, 69); vertical(1, 72, 121 + 25 * b, 75);
    } else if (key === 'slide') {
      const x = 95 + a * 98;
      base(path('M42 57H266Q330 57 381 21V98Q330 72 266 72H42Z', '#e4b564', ink),
        line('M42 127H170M42 89H170', wood, 11));
      moving(line(`M${x-60} 89h78a19 19 0 0 1 0 38h-78`, blue, 10),
        path(`M${376-b*70} 64L395 36V93Z`, steel, ink), wave(45, 65, 244, 16));
      pin(0, x + 37, 108, 98); pin(1, 375 - b * 70, 64, -70);
    } else if ((key === 'tongue' && kind === 'cup') || key === 'reed' ||
        key === 'noise' || key === 'expression') {
      // Attack and tail. The left grip shapes the onset, the right
      // shows how much remains when the note has settled.
      const x = 53 + a * 126, size = 9 + 48 * b;
      base(line('M27 91H393', steel, 2));
      moving(...series(45, i => {
        const u = 34 + 8 * i;
        const r = u < x ? 61 * (u - 26) / (x - 26) : size + (61 - size) * Math.exp((x-u)/55);
        return rect(u, 91 - r, 5, 2*r, tone);
      }));
      pin(0, x, 37, 126); vertical(1, 351, 91 - size);
    } else if (key === 'tuning') {
      const x = 99 + 88 * a;
      base(rect(29, 26, 182, 15, wood), rect(258, 60, 118, 105, steel, 9),
        rect(270, 60, 94, 94, ink));
      moving(wave(31, 91, x, 53), line(`M270 95L364 ${95-60*b}`, blue, 9),
        wave(283, 126, 67, 27 * b));
      pin(0, x + 31, 91, 88); vertical(1, 364, 95 - 60 * b);
    } else if (second === 'tune' || second === 'tuning') {
      // Compare two strings against a fixed reference. Exaggerate cents so
      // the separation remains visible at phone size.
      const end = 384 - b * 74;
      base(rect(20, 20, 380, 142, '#e5ebf2', 18), rect(36, 34, 348, 114, ink, 10));
      base(line('M55 91H367M210 42V140', steel, 1));
      for (let i = 0; i < 3; ++i) {
        base(line('M' + (56 + i * 98) + ' 91q24 -58 49 0t49 0', '#afc1d0', 2));
        const width = (end - 56) / 3;
        const amount = key === 'touch' ? 58 + (i - 1) * a * 30 : 15 + a * 71;
        moving(wave(56 + width * i, 91, width, amount));
      }
      vertical(0, 81, 84 - 42 * a); pin(1, end, 91, -74);
    } else if (key === 'rotor') {
      // Horn and scanner.
      const phi = 2.8 * a - 1.4;
      base(dot(116, 90, 73, ink), dot(116, 90, 62, steel),
        dot(311, 90, 64, ink), ...series(16, i =>
          dot(311 + 49 * Math.cos(i * Math.PI / 8), 90 + 49 * Math.sin(i * Math.PI / 8), 6, wood)));
      moving(svg('g', { transform: 'rotate(' + (phi * 180 / Math.PI) + ' 116 90)' },
        path('M59 68Q116 106 173 68V112Q116 74 59 112Z', '#fff2d0'), dot(116, 90, 13, tone)),
        line('M311 90L' + (311 + 48 * Math.sin(2.8 * b - 1.4)) + ' ' + (90 - 48 * Math.cos(2.8 * b - 1.4)), tone, 6));
      vertical(0, 116 + 53 * Math.cos(phi), 90 + 53 * Math.sin(phi), 108);
      pin(1, 311 + 48 * Math.sin(2.8 * b - 1.4), 90 - 48 * Math.cos(2.8 * b - 1.4));
    } else if (key === 'click') {
      const y = 34 + 55 * a;
      base(rect(30, 101, 141, 14, wood), dot(151, 94, 7, ink),
        line('M42 57L151 ' + y, steel, 10), dot(42, 57, 10, ink),
        rect(232, 24, 150, 134, ink, 16), dot(307, 91, 58, steel), dot(307, 91, 47, ink));
      moving(dot(307, 91, 12 + b * 27, tone), line('M154 102H211V91H232', tone, 3));
      vertical(0, 151, y, 70); pin(1, 319 + b * 27, 91);
    } else if (key === 'bank' || key === 'second' || key === 'chanter' || key === 'trumpets') {
      // The two voices in a section, the reed banks or the drone.
      const pipe = key === 'chanter' || key === 'trumpets';
      for (let i = 0; i < 2; ++i) {
        const y = 48 + i * 87, amount = i ? b : a;
        const x = 83 + 233 * amount;
        if (pipe) base(path(`M36 ${y - 9}h270q42 0 77 -25v68q-35 -25 -77 -25H36Z`, wood));
        else base(...series(12, j => rect(45 + j * 28, y - 29 + j, 16, 56 - j * 2, steel, 5)),
          rect(35, y - 24, 348, 8, ink));
        moving(wave(50, y, 309, 9 + amount * 44));
        pin(i, x, y);
      }
    } else if (key === 'coil' || key === 'coils' || key === 'reach' || key === 'fret') {
      const x = 69 + a * 147;
      base(rect(22, 89, 376, 68, wood, 9), ...series(6, i => rect(241 + 27 * i, 85, 4, 65, steel)),
        line('M29 78H391', ink, 3), ...coil(x - 33, 111));
      if (key === 'coils') base(...coil(153, 46));
      if (key === 'reach' || key === 'coils') moving(rect(280, 24 + 32 * b, 68, 22, ink, 10));
      else moving(dot(313, 47, 10 + 19 * b, ink));
      moving(wave(37, 77, 335, 39 - b * 26));
      pin(0, x, 111); vertical(1, 313, 36 + b * 30, 75);
    } else if (key === 'tube' || key === 'tubes' || key === 'kettle') {
      const depth = 92 + 57 * a;
      if (kind === 'bar') {
        base(...series(6, i => rect(66 + i * 50, 77, 38, 86 - i * 5, steel, 8)),
          rect(46, 60, 324, 15, wood), rect(58, depth, 302, 8, ink));
      } else {
        base(path(`M52 60Q210 ${2 * depth - 60} 368 60Z`, wood),
          line('M46 60H374', ink, 6));
      }
      moving(wave(58, 59, 304, 16 + 43 * b), wave(80, depth - 12, 251, 39 * a));
      vertical(0, 105, depth, 70); vertical(1, 286, 65 + 16 * b, 80);
    } else if (key === 'stiffness' || key === 'spread' || key === 'octave' || key === 'body' || second === 'strings') {
      const y = 71 - a * 35;
      base(rect(32, 22, 356, 140, wood, 19), rect(49, 34, 13, 116, ink), rect(349, 34, 13, 116, ink));
      if (kind === 'bridge') base(dot(215, 91, 62, '#f3ce93'), dot(215, 91, 54, ink));
      else if (kind === 'pickup' || kind === 'clav') base(...coil(175, 88));
      else base(...series(3, i => line(`M${83 + 97*i} 143l64 -103`, '#e4af68', 12)));
      base(...series(4, i => line('M56 ' + (66 + i * 17) + 'H356', '#fcdfab', 1.5)));
      moving(wave(56, 66, 300, 17 + 55 * a), wave(56, 116, 300, 19 + 46 * b));
      vertical(0, 131, y); vertical(1, 281, 125 + 19 * b, 75);
    } else if (key === 'valve' || key === 'brass') {
      const y = 28 + 28 * a;
      base(rect(35, 82, 220, 29, '#dca84f'),
        path('M231 82Q325 82 380 25V163Q325 111 231 111Z', '#e8b54d'),
        rect(82, 48, 49, 111, ink, 7), rect(89, y, 35, 102, steel), rect(79, y, 55, 10, ink));
      moving(line('M40 96H82Q106 ' + (96 + a * 54) + ' 131 96H286', tone, 4));
      if (['bell', 'hand', 'mute'].includes(second)) moving(path(`M${322 - b * 70} 96L383 67V125Z`, steel, ink));
      else moving(wave(230, 97, 149, b * 76));
      vertical(0, 106, y + 6, 65); pin(1, 338 - b * 70, 96, -70);
    } else if (key === 'ring' || key === 'knock' || key === 'roll' || key === 'press' ||
        key === 'pulse' || key === 'tremolo' || key === 'shake' || key === 'throat') {
      const repeats = ['roll', 'press', 'pulse', 'tremolo', 'shake', 'throat'].includes(key);
      base(line('M29 91H393', steel, 2));
      const n = repeats ? Math.round(7 + 14 * (key === 'press' ? b : a)) : 20;
      const spacing = 342 / n;
      moving(...series(n, i => {
        const decay = key === 'ring' ? a : .25 + b * .75;
        const amp = repeats ? 30 + (21 * b + 9) * Math.cos(i * 1.15)
          : 62 * Math.exp(-i / (2 + decay * 26)) + (i === 0 ? b * 16 : 0);
        return rect(39 + i * spacing, 91 - amp, spacing * .65, 2 * amp, tone, 4);
      }));
      pin(0, 45 + a * 123, 51); pin(1, 242 + b * 123, 125);
    } else if (second === 'pan' || key === 'pan') {
      const where = key === 'pan' ? a : b, level = key === 'pan' ? b : a;
      const x = 92 + where * 236;
      base(...[22, 345].flatMap(left => [rect(left, 27, 53, 128, ink, 6),
        dot(left + 26, 58, 13, steel), dot(left + 26, 111, 21, steel), dot(left + 26, 111, 10, ink)]));
      moving(wave(84, 90, 252, 14 + level * 72), line('M' + x + ' 71v55', tone, 4));
      pin(key === 'pan' ? 0 : 1, x, 125); vertical(key === 'pan' ? 1 : 0, 146, 55 - level * 21);
    } else if (['cup', 'single', 'double', 'bag'].includes(kind)) {
      const y = 64 + b * 21, x = 82 + a * 30;
      if (kind === 'cup') {
        base(path('M141 25Q172 72 227 72H317Q353 72 384 37V145Q353 106 317 106H227Q172 106 141 152',
          '#e4b564', ink), path('M144 45Q171 81 227 81H326L375 60V121L326 97H227Q168 97 144 134Z', ink),
          rect(132, 18, 18, 55, wood, 8), rect(132, 106, 18, 55, wood, 8));
        moving(path(`M51 32Q157 44 126 ${y}L48 70M51 148Q157 136 126 ${180 - y}L48 109`, '#be785a'));
      } else {
        const both = kind !== 'single';
        base(path('M192 64L386 44V136L192 116Z', ink),
          path('M210 76L386 58V122L210 104Z', '#f0e5d2'),
          ...series(5, i => rect(216 + 7 * i, 58, 4, 64, steel)));
        if (kind === 'bag') base(rect(14, 28, 97, 126, '#963e39', 46));
        const top = both ? y : 84;
        moving(path(`M117 ${top}Q188 49 215 61V77L117 ${top+4}Z`, both ? wood : ink),
          path(`M117 ${180-y}Q188 131 215 119V103L117 ${176-y}Z`, wood));
      }
      moving(...series(3, i => line(`M${x - 46} ${82 + i * 8}L113 90H199`, tone, 2)),
        wave(199, 90, 176, a * 21));
      pin(0, x - 46, 90);
      if (kind === 'single') vertical(1, 146, 188 - y, -72);
      else vertical(1, 146, y - 9, 72);
    } else if (['jet', 'duct', 'bottle', 'pipes'].includes(kind)) {
      const dist = key === 'jet' ? 137 - 51 * a : 82 + 45 * a;
      const y = 57 + 48 * b;
      base(path('M206 88L277 59H394V79H278Z', ink),
        path(kind === 'bottle' ? 'M144 108V152H341V78' : 'M140 99V139H395', 'none', steel, 12),
        ...series(4, i => rect(274 + 28 * i, 47, 12, 33, '#e8eef4')));
      if (kind === 'pipes') base(...series(4, i => rect(274 + 28 * i, 85, 20, 82 - 13 * i, wood)));
      if (kind === 'duct') base(rect(24, 29, 120, 39, wood), rect(24, 85, 120, 49, wood));
      else base(path(`M22 25Q${dist} 31 ${dist} 65H22M22 136Q${dist} 129 ${dist} 90H22`, '#bb795d'));
      moving(...series(4, i => line(`M32 ${71 + i * 4}H${dist}Q180 78 225 ${y + i * 5}`, tone, 2)),
        wave(232, 110, 148, a * 22));
      pin(0, dist - 34, 78, key === 'jet' ? -76 : 76); vertical(1, 205, y, 70);
    } else if (['amp', 'bridge', 'banjo', 'pickup', 'zither'].includes(kind)) {
      const x = kind === 'amp' ? 132 : 94 + 211 * b;
      const y = 58 + 26 * a;
      const contact = kind === 'amp' ? b : (values.coil ?? 50) / 100;
      base(rect(24, 100, 368, 43, wood, 8), rect(47, 61, 16, 64, ink),
        rect(306, 79, 88, 28, ink), ...series(5, i => rect(310 + 18 * i, 76, 3, 8, steel)));
      if (kind === 'pickup' || kind === 'amp') {
        base(...coil(78 + contact * 147, 121), line('M56 133H366', ink, 3));
      } else if (kind === 'banjo') {
        base(path('M75 102Q180 215 290 102Z', steel),
          line('M78 102H290', '#ffe9b4', 8));
      } else if (kind === 'zither') {
        base(...series(6, i => line('M43 ' + (115 + i * 6) + 'h322', ink, 1.5)),
          path('M156 158L170 100L184 158Z', '#fae6bd'));
      } else {
        base(svg('ellipse', { cx: 177, cy: 122, rx: 56, ry: 21, fill: ink, stroke: '#efc38c', 'stroke-width': 4 }));
      }
      base(line('M28 72H392', ink, 2), dot(55, 72, 6, steel));
      moving(line(`M55 72L${x} ${y}L314 72`, tone, 3));
      if (['finger-bass', 'upright-bass', 'fretless-bass', 'slap-bass', 'popped-bass'].includes(spec.id)) {
        moving(path(`M${x-63} ${y-30}l50 28q34 8 21 -21l-46 -32`, '#d99678', blue));
      } else {
        moving(path(`M${x} ${y}q-56 -49 -4 -48q47 0 4 48`, '#a7c9ef', blue));
      }
      paired = kind !== 'amp';
      vertical(0, x, y - 24, 70);
      if (paired) moving(line(`M${x} ${y + 5}V131`, blue, 1.5));
      pin(1, kind === 'amp' ? 110 + b * 147 : x, kind === 'amp' ? 127 : 132, paired ? 211 : 147);
    } else if (kind === 'triangle') {
      const x = 60 + a * 80, y = 74 + b * 55;
      base(line('M277 148H136L210 22L277 132', steel, 12));
      moving(line('M' + x + ' 66L229 ' + y, ink, 9), wave(241, 71, 136, 14 + a * 32));
      pin(0, x, 66); vertical(1, 229, y, 70);
    } else if (['bar', 'disc', 'bell', 'agogo', 'block', 'pan', 'drum', 'course'].includes(kind)) {
      const fixed = kit || second === 'pressure' || second === 'grip';
      const x = fixed ? 158 : (second === 'rim' ? 210 : 114) + b * 103;
      const y = 45 + 17 * a;
      paired = !fixed;
      if (kind === 'bar') {
        base(...series(6, i => rect(79 + i * 46, 108, 32, 58 - i * 4, steel, 6)),
          path('M35 92H385V117H302Q210 89 118 117H35Z', wood),
          dot(105, 104, 4, ink), dot(315, 104, 4, ink));
      } else if (kind === 'bell') {
        // Strike the side of a single suspended tube, near its crown.
        const u = 189 + a * 35, v = 36 + b * 61;
        base(...series(3, i => rect(247 + i * 50, 19, 38, 148 - i * 13, '#d4a354', 5)),
          ...series(3, i => rect(254 + i * 50, 24, 6, 137 - i * 13, '#ffe6a8')),
          line('M219 30H397', ink, 4));
        moving(line(`M${u} ${v}l-132 38`, wood, 11), rect(u-24, v-19, 48, 38, ink, 6),
          wave(269, 91, 119, 15 + a * 55));
        paired = true;
        pin(0, u-132, v+38, 65); vertical(1, u, v, 61);
        return;
      } else if (kind === 'agogo') {
        base(path('M32 137L154 103H240L379 134V64L240 89H154L32 52Z', steel),
          line('M154 96Q180 154 245 96', ink, 7));
      } else if (kind === 'block') {
        base(rect(41, 91, 338, 76, wood, 7), rect(40, 120, 246, 16, ink, 7));
      } else if (kind === 'course') {
        base(path('M36 158L92 57H326L385 158Z', wood),
          ...series(8, i => line('M78 ' + (80 + 9 * i) + 'h254', '#fff2d0', 2)),
          line('M170 66V154M250 66V154', ink, 7));
      } else if (kind === 'disc') {
        base(path('M32 106Q183 103 193 89Q210 68 227 89Q237 103 388 106Q219 143 32 106', '#d5aa58'),
          rect(205, 75, 10, 93, steel));
      } else if (kind === 'drum' && spec.id !== 'kettle-drum') {
        base(rect(67, 88, 286, 73, wood, 12), rect(80, 98, 260, 49, '#fae1b8'),
          ...series(5, i => rect(83 + 61 * i, 92, 7, 64, steel)),
          line('M60 87H360M60 155H360', ink, 7));
        if (kit && !section) base(...series(4, i => wave(86, 143 + i * 4, 246, 5)));
      } else {
        base(path('M56 87Q210 247 364 87Z', kind === 'pan' ? steel : wood),
          line('M53 88H367', ink, 7), line('M70 96Q210 206 350 96', ink, 3));
      }
      const w = kit ? 300 - 96 * b : 300;
      moving(wave(59, 93, w, 10 + a * 22));
      if (kit && section === 2) {
        moving(path(`M42 ${y-24}q56 -10 94 10l42 27q-3 27 -63 1l-73 -8Z`, '#ca8262', ink));
      } else {
        moving(line(`M${x-79} ${y-10}L${x} ${y+10}`, wood, 10), dot(x, y+10, 19, ink));
      }
      vertical(0, x - 79, y - 10, 72);
      if (kit) pin(1, 59 + w, 93, -96);
      else if (paired) pin(1, x, y + 10, 103);
      else {
        const press = 34 + 47 * b;
        moving(rect(276, press - 18, 56, 31, blue, 13));
        vertical(1, 304, press, 65);
      }
    } else if (kind === 'comb' || kind === 'thumb') {
      const x = 210;
      base(...series(11, i => rect(48 + i * 30, 33, 22, 124 - Math.abs(i - 5) * 12, steel, 5)),
        rect(31, 47, 358, 20, wood), rect(32, 61, 355, 6, ink));
      if (kind === 'comb') base(rect(31, 7, 358, 35, ink, 12),
        ...series(14, i => dot(47 + i * 25, 14 + (i * 17 % 20), 4, '#e4b262')));
      moving(line(`M${x} 63q0 61 ${a * 28} 84`, tone, 5));
      const y = 70 + b * 76;
      moving(line(`M321 ${y}H${x + 21*a}`, wood, 8));
      pin(0, x + a * 28, 147); vertical(1, 321, y, 76);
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
      base(...series(6, i => rect(20 + i * 31, 20 + i * 14, 26, 134 - i * 14,
        i <= a * 5 ? steel : '#d6dfe6', 4)), rect(19, 145, 183, 15, wood),
        path('M255 161V115L280 106V20H385V161H367V39H297V120H270V161Z', ink),
        path('M294 108L327 130H294Z', wood));
      moving(line('M280 156V131Q283 101 328 92T344 49', tone, 4));
      pin(0, 34 + 155 * a, 119); vertical(1, 280, 147 - 44 * b);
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
        vertical(0, 345, y, -70); vertical(1, 132, 85 - 13 * b);
      } else {
        paired = true;
        vertical(0, x - 75, 145 - 25 * a); pin(1, x, 107, 100);
      }
    } else {
      const x = kind === 'hammer' ? 342 - 106 * b : 186 + 119 * b;
      const y = 139 - 28 * a;
      base(rect(25, 49, 17, 42, steel), rect(376, 49, 17, 42, steel),
        line('M30 61H390M30 70H390', ink, 2));
      moving(wave(36, 65, 349, 12 + 25 * a));
      if (kind === 'jack') {
        moving(rect(x - 14, 19, 28, 139, wood), rect(x - 8, 27, 16, 63, ink),
          path(`M${x} 80l-66 ${-8 - a * 12} 66 -4Z`, steel), dot(x, 83, 4, wood));
        paired = true;
        vertical(0, x - 69, 72 - 12 * a); pin(1, x, 132);
      } else if (kind === 'clav') {
        base(rect(85, 21, 26, 36, ink), rect(79, 53, 38, 9, wood),
          rect(54, y, 184, 18, wood), rect(84, 77, 28, y - 76, ink),
          ...coil(256, 107 - 73 * b));
        vertical(0, 98, y); vertical(1, 289, 107 - 73 * b);
      } else if (spec.id === 'concert-grand' && hammer) {
        // The projected shank's pivot is 4% in and the felt is at 91%.
        const left = x - 224;
        const top = y - 40;
        moving(svg('image', { href: hammer, x: left, y: top, width: 246, height: 98,
          transform: `rotate(-8 ${left} ${top})` }),
          line(`M${x} 62V${top+18}`, tone, 2));
        paired = true;
        vertical(0, x - 148, top + 20); pin(1, x, top + 18, -106);
      } else {
        moving(rect(44, 127, 65, 30, ink), line(`M77 135L${x} ${y - 12}`, wood, 10),
          dot(77, 135, 8, steel));
        moving(rect(x - 21, y - 34, 42, 46, wood, 19),
          rect(x - 21, y - 39, 42, 27, '#dcc2a2', 13));
        paired = true;
        vertical(0, x - 82, y - 4); pin(1, x, y - 23, -106);
      }
    }
  }
  return { el, draw };
}

/** Create a docked Model Lab panel. The caller supplies an instrument spec,
 * numeric control values and the localized text function t(id, args). The panel
 * copies the values, keeping only view, section and velocity in options.state.
 * Use element.sync(values) after an external edit to retain focus and gestures.
 * The host receives one change(key, value, gesture) per movement and owns undo.
 * hear(velocity, pitch) previews the spec's MIDI note, defaulting to C4.
 * Supply art.piano and art.hammer URLs for Concert grand, art.model otherwise.
 * Optional art.points[i] = [x, y, labelX, labelY] uses a 530 × 445 view.
 */
function face(options) {
  const { h, icon, choice } = root.S88Plain;
  const { control, HUES, ICONS } = root.S88Controls;
  const { t, spec, art, state = {} } = options;
  const text = (key, args) => t('model-lab-' + key, args);
  const kind = actions[spec.id];
  const grand = spec.id === 'concert-grand';
  const name = grand ? text('grand') : t(spec.title);
  const parts = grand ? pianoParts : groups(spec, art);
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
  state.mode ??= 'edit';
  state.section ??= 0;
  state.velocity ??= 80;

  const sliders = new Map();
  let closeUp;
  const button = (className, onclick, ...kids) => h('button', { type: 'button', class: className, onclick }, kids);
  const message = h('div', { class: 'ml-message', role: 'status' });
  const heading = (label, meta) => h('div', { class: 'ml-heading' }, h('h2', null, label), h('span', null, meta));
  const sign = name => h('span', { class: 'lab-sign', 'aria-hidden': 'true' },
    svg('svg', { viewBox: '0 0 24 24', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, line(ICONS[name] || ICONS.dial, 'currentColor', 2)));

  function adjust(key, value, gesture) {
    value = valid(key, value);
    values[key] = value;
    const bar = sliders.get(key);
    if (bar && bar.stands() !== value) bar.sees(value);
    else bar?.recenter?.();
    closeUp?.draw(values);
    options.change(key, value, gesture);
  }
  const formats = new Map(spec.controls.map(c => [c.key, reading(spec, c, text)]));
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
      k: key, id: spec.id + '.' + key, label: t(item.label), about: t(help),
      min: item.min, max: item.max, def: item.def, value: values[key], icon: item.icon, hue: item.hue,
      step: 1, arrow: 1, up: false, format: format(item), mid: midpoint(item),
      parse: input => typed(item, format(item), input), done: options.done,
      set(value, gesture) {
        adjust(key, value, gesture);
      },
    });
    const show = bar.sees;
    if (rack) bar.recenter = () => {
      const band = bar.querySelector('.mv-far');
      const moved = band && root.S88ModLive.moved(song);
      if (!moved) return;
      const [lo, hi] = moved.far().map(bar.shareOf);
      band.style.setProperty('--a', lo);
      band.style.setProperty('--b', hi);
    };
    bar.sees = v => {
      const next = valid(key, v);
      show(next);
      const changed = values[key] !== next;
      values[key] = next;
      bar.recenter?.();
      if (changed) closeUp?.draw(values);
    };
    // Plain handles single steps. Intercept only the larger Shift step.
    bar.addEventListener('keydown', e => {
      if (!e.shiftKey || e.target !== bar) return;
      const d = { ArrowLeft: -10, ArrowRight: 10, ArrowUp: 10, ArrowDown: -10 }[e.key];
      if (!d) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      adjust(key, values[key] + d, 'key:' + spec.id + '.' + key);
      options.done?.();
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

  const code = h('textarea', {
    class: 'ml-source', 'aria-label': text('settings'), spellcheck: 'false',
    autocapitalize: 'off', autocomplete: 'off', autocorrect: 'off',
    onkeydown(e) {
      e.stopPropagation();
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        apply();
      }
    },
    oninput() {
      revision++;
      clearError();
    },
  });
  const error = h('div', { class: 'ml-error', role: 'alert' });
  const commit = button('pl-b ml-apply', apply, t('tree-apply'));
  let revision = 0;
  const source = () => typeof options.source === 'function' ? options.source(values) : options.source ?? spec.source;
  function clearError() {
    error.textContent = '';
    code.setAttribute('aria-invalid', 'false');
  }
  function refresh() {
    revision++;
    clearError();
    code.value = source();
  }
  function explain(draft, problem) {
    const lines = draft.split('\n');
    const note = problem.message;
    const number = /^SPL line (\d+)/.exec(note);
    const item = spec.controls.find(c => note.startsWith(c.key + ' '));
    const row = number ? +number[1] - 1 : note.startsWith('Expected ')
      ? lines.findIndex(line => line.includes('family:')) : item ? lines.findIndex(line =>
      line.includes('"' + item.key + '"') || line.trim().startsWith(item.key + ':')) : -1;
    error.textContent = (row >= 0 && !number ? 'SPL line ' + (row + 1) + ' · ' : '') + note;
    code.setAttribute('aria-invalid', 'true');
    code.focus();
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
      const path = options.path.split('.');
      path[1] = Number(path[1]);
      const op = root.S88Ops.set(path, next.controls);
      if (!root.S88App.editBy([op], name)) throw new Error(t('daw-that-can-t-be-done-here'));
      sync(next.controls);
      clearError();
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
  function sync(next) {
    if (!Object.keys(next).some(key => values[key] !== next[key])) return;
    for (const key of Object.keys(next)) if (schema.has(key)) values[key] = valid(key, next[key]);
    for (const [key, bar] of sliders) {
      if (bar.stands() !== values[key]) bar.sees(values[key]);
    }
    closeUp?.draw(values);
    if (state.mode === 'spl') refresh();
  }
  function reset() {
    state.velocity = 80;
    mark(touch, 'vel', state.velocity);
    sync(defaults);
    if (state.mode === 'spl') refresh();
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
  const figure = h('div', { class: 'ml-figure' }, zone || null,
    h('img', { src: grand ? art.piano : art.model, alt: name, draggable: 'false' }));
  const detail = h('div', { class: 'ml-detail' });
  const picture = h('div', { class: 'ml-picture' }, figure);
  const lesson = h('div', { class: 'ml-lesson' });
  const view = h('div', { class: 'ml-view' });
  const body = h('div', { class: 'ff-body', 'data-scroll': 'model-lab' }, view);
  const el = h('article', { class: 'ff inside ff-lab model-lab', 'data-instrument': spec.id, 'aria-label': text('title') },
    h('div', { class: 'ml-frame' },
      h('header', { class: 'ff-head' },
        h('button', { type: 'button', class: 'pl-b pl-q ml-back', 'aria-label': text('close'), onclick: options.close },
          h('span', { class: 'ff-back', 'aria-hidden': 'true' })),
        h('div', { class: 'ml-identity' }, h('span', { class: 'ff-icon' }, icon(grand ? 'keys' : 'audio', 23)),
          h('h2', null, text('title')), h('span', { class: 'ml-name' }, name)),
        button('pl-b pl-q ml-reset', reset, icon('undo', 18), text('reset')), modes),
      body,
      h('footer', { class: 'ml-listen' }, h('span', null, text('touch')), touch,
        button('lab-btn ml-hear', hear, icon('play', 18), hearLabel)),
      message));
  el.classList.toggle('ml-fitted', !grand);
  el.classList.toggle('ml-cut', !!kind);
  function show() {
    revision++;
    if (zone) zone.value = state.note;
    const part = parts[state.section];
    const color = HUES[part.hue], title = t(part.label);
    sliders.clear();
    closeUp = null;
    message.textContent = '';
    body.scrollTop = 0;
    el.dataset.view = state.mode;
    tabs.hidden = state.mode !== 'edit';
    mark(tabs, 'part', state.section);
    figure.querySelector('.ml-pointer')?.remove();
    if (state.mode === 'edit') {
      if (!lesson.parentElement) view.replaceChildren(lesson, tabs, detail, picture);
      if (part.point) figure.append(pointer(part, color, title));
      closeUp = mechanism(kind, spec, t, adjust, options.done, state.section, format, art.hammer);
      closeUp.draw(values);
      lesson.replaceChildren(heading(title, grand ? text('middle') : name),
        h('div', { class: 'ml-diagram' }, closeUp.el), h('p', null, t(part.about)));
      detail.replaceChildren(group(part));
    } else if (state.mode === 'play') {
      view.replaceChildren(picture, detail);
      detail.replaceChildren(heading(text('controls'), name), ...parts.map(group));
    } else {
      view.replaceChildren(picture, detail);
      refresh();
      detail.replaceChildren(h('div', { class: 'ml-heading' }, h('h2', null, text('settings')),
        button('pl-b ml-copy', copy, text('copy')), commit), error, code);
    }
  }
  show();
  return Object.assign(el, { sync });
}

Object.assign(root, { S88ModelLab: { face } });
})(/** @type {typeof window & LabHost} */ (window));
