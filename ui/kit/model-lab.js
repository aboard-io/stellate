// Model Lab. The host owns the patch, undo history and playback.
// Plain owns the InfoSlider gesture, typed input and keyboard handling.
/**
 * @typedef {typeof import('../lib/plain/index.js')} PlainKit
 * @typedef {import('../lib/plain/index.js').SemanticControlOptions & {
 *   k: string, icon: string, arrow: number, up: boolean
 * }} LabSlider
 * @typedef {{
 *   S88Plain: Pick<PlainKit, 'h' | 'icon' | 'choice'>,
 *   S88Controls: {HUES: PlainKit['HUES'], ICONS: PlainKit['CONTROL_ICONS'], control(o: LabSlider): HTMLElement},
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

/** Position the isolated shank and felt in the same coordinates as the pivot.
 * The diagram magnifies the travel of the strike point for small screens.
 */
function hammerDiagram(url, text) {
  const action = svg('image', { class: 'ml-action', href: url, x: 38, y: 48, width: 350, height: 139.5 });
  const head = svg('g', {},
    svg('path', { d: 'M356 18V65', stroke: '#dc394d', 'stroke-dasharray': '4 3', 'stroke-width': 1.6 }),
    svg('circle', { cx: 356, cy: 18, r: 4.5, fill: '#d82946', stroke: 'white', 'stroke-width': 1.3 }),
    svg('g', { transform: 'rotate(-6.5 53 62)' }, action),
    svg('circle', { cx: 53, cy: 62, r: 5, fill: '#6d4b30', stroke: '#f6d393', 'stroke-width': 2 }),
    svg('circle', { cx: 53, cy: 62, r: 1.5, fill: '#ffedcb' }),
    line('M52 70v41h33M383 76h18v28', '#99a1ac', 1),
    svg('text', { x: 91, y: 115 }, text('pivot')),
    svg('text', { x: 401, y: 121, 'text-anchor': 'middle' }, text('felt')));
  const el = svg('svg', { viewBox: '0 0 460 163', role: 'img', 'aria-label': text('hammers') },
    line('M20 17H440', '#845833', 2), line('M20 20H440', '#daac75', 1.6),
    line('M20 11v14M440 11v14', '#535d68', 4),
    svg('path', { d: 'M30 3H440', stroke: '#94a0ae', 'stroke-width': 6, 'stroke-dasharray': '1 9' }), head);
  return {
    el,
    draw({ strike }) {
      head.setAttribute('transform', 'translate(' + ((contact(64) - contact(strike)) * 696) + ' 0)');
    },
    hit() {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      for (const running of action.getAnimations()) running.cancel();
      action.animate([0, -4.9, 1, -.45, 0].map(a => ({ transform: 'rotate(' + a + 'deg)' })),
        { duration: 390, easing: 'ease-out' });
    },
  };
}

// The other three close-ups are schematics, not measured waveforms.
function diagram(part, color, url, text) {
  if (part.key === 'hammers') return hammerDiagram(url, text);
  const graph = line('', color, 3);
  const el = svg('svg', { viewBox: '0 0 460 144', 'aria-hidden': true, 'stroke-linecap': 'round' },
    svg('path', { d: 'M20 72H440', stroke: '#c1c6cc', 'stroke-dasharray': '3 4' }), graph);
  function draw({ spread, stiffness, decay, body, lid, stretch }) {
    let path;
    if (part.key === 'strings') {
      path = [-1, 0, 1].map(i => {
        const y = 72 + i * 21;
        const bend = y + i * spread * .48 - stiffness * .11;
        return 'M35 ' + y + 'Q222 ' + bend + ' 425 ' + y;
      }).join('');
    } else if (part.key === 'body') {
      path = 'M30 72';
      for (let i = 1; i <= 400; ++i) {
        const amplitude = (20 + body * .35) * Math.exp(-i / (42 + 2.5 * decay));
        path += 'L' + (30 + i) + ' ' + (72 + amplitude * Math.sin(i * .38)).toFixed(2);
      }
    } else {
      graph.setAttribute('stroke-width', '5');
      path = 'M115 101h231v15H115zm10 15v18m210-18v18M115 96l216 ' + (-82 * (1 - lid / 100));
      // An upward tuning curve shows how much the bass and treble diverge.
      const amount = stretch * .26;
      path += 'M134 ' + (72 + amount) + 'C170 72 290 72 326 ' + (72 - amount);
    }
    graph.setAttribute('d', path);
  }
  return { el, draw };
}

// Section views. The blue part travels with the contact or valve setting.
// A second handle controls how strongly the vibrating part is driven.
const actions = {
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

function mechanism(kind, spec, t, change, done, section = 0) {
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
    'stroke-linecap': 'round', class: 'ml-section', role: 'group', 'aria-label': t(spec.title) }, frame, motion);
  const settings = spec.controls.slice(section * 2, section * 2 + 2);
  const readout = svg('text', { class: 'ml-reading', x: 210, y: 99, 'text-anchor': 'middle' });
  const tip = svg('g', { visibility: 'hidden', 'pointer-events': 'none' },
    rect(66, 69, 288, 44, blue, 10), readout);
  let held;
  let values;
  const handles = settings.map(item => {
    const label = t(item.label);
    const handle = svg('g', { class: 'ml-grip', 'aria-label': label },
      svg('title', {}, label + ' · ' + t(item.low) + ' – ' + t(item.high)),
      svg('circle', { r: 1, stroke: 'transparent', 'stroke-width': 44, 'vector-effect': 'non-scaling-stroke' }),
      dot(0, 0, 13, 'white'), dot(0, 0, 11, blue),
      line('M-6 0H6M-3 -3L-6 0L-3 3M3 -3L6 0L3 3', 'white', 1.7));
    el.append(handle);
    handle.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      const start = values[item.key], span = item.max - item.min;
      const width = Math.max(120, el.getBoundingClientRect().width * .54);
      const move = ev => {
        const delta = (ev.clientX - e.clientX) / width;
        const v = Math.round(Math.max(item.min, Math.min(item.max, start + span * delta)));
        if (v !== values[item.key]) change(item.key, v, e.timeStamp);
      };
      const end = () => {
        held = null;
        tip.setAttribute('visibility', 'hidden');
        done?.();
      };
      const cancel = () => {
        if (values[item.key] !== start) change(item.key, start, e.timeStamp);
        end();
      };
      if (!root.S88Hold.start(e, { move, end, cancel })) return;
      held = item;
      readout.textContent = label + '  ' + start;
      tip.setAttribute('visibility', 'visible');
    });
    return handle;
  });
  el.append(tip);
  function draw(next) {
    values = next;
    if (held) readout.textContent = t(held.label) + '  ' + values[held.key];
    const [a, b] = settings.map(c => (values[c.key] - c.min) / (c.max - c.min));
    const pin = (i, x, y) => {
      x = Math.max(36, Math.min(384, x));
      y = Math.max(36, Math.min(146, y));
      handles[i].setAttribute('transform', 'translate(' + x + ' ' + y + ')');
    };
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
    if (second === 'tune') {
      // Compare two strings against a fixed reference. Exaggerate cents so
      // the separation remains visible at phone size.
      const end = 310 + b * 74;
      base(rect(20, 20, 380, 142, '#e5ebf2', 18), rect(36, 34, 348, 114, ink, 10));
      base(line('M55 91H367M210 42V140', steel, 1));
      for (let i = 0; i < 3; ++i) {
        base(line('M' + (56 + i * 98) + ' 91q24 -58 49 0t49 0', '#afc1d0', 2));
        const width = (end - 56) / 3;
        const amount = key === 'touch' ? 58 + (i - 1) * a * 30 : 15 + a * 71;
        moving(wave(56 + width * i, 91, width, amount));
      }
      pin(0, 81, 84 - 42 * a); pin(1, end, 91);
    } else if (key === 'rotor') {
      // Horn and scanner.
      const phi = 2.8 * a - 1.4;
      base(dot(116, 90, 73, ink), dot(116, 90, 62, steel),
        dot(311, 90, 64, ink), ...series(16, i =>
          dot(311 + 49 * Math.cos(i * Math.PI / 8), 90 + 49 * Math.sin(i * Math.PI / 8), 6, wood)));
      moving(svg('g', { transform: 'rotate(' + (phi * 180 / Math.PI) + ' 116 90)' },
        path('M59 68Q116 106 173 68V112Q116 74 59 112Z', '#fff2d0'), dot(116, 90, 13, tone)),
        line('M311 90L' + (311 + 48 * Math.sin(4 * b - 2)) + ' ' + (90 - 48 * Math.cos(4 * b - 2)), tone, 6));
      pin(0, 116 + 53 * Math.cos(phi), 90 + 53 * Math.sin(phi));
      pin(1, 311 + 48 * Math.sin(4 * b - 2), 90 - 48 * Math.cos(4 * b - 2));
    } else if (key === 'click') {
      const y = 34 + 55 * a;
      base(rect(30, 101, 141, 14, wood), dot(151, 94, 7, ink),
        line('M42 57L151 ' + y, steel, 10), dot(42, 57, 10, ink),
        rect(232, 24, 150, 134, ink, 16), dot(307, 91, 58, steel), dot(307, 91, 47, ink));
      moving(dot(307, 91, 12 + b * 27, tone), line('M154 102H211V91H232', tone, 3));
      pin(0, 151, y); pin(1, 319 + b * 27, 91);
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
      pin(0, x, 111); pin(1, 313, 36 + b * 30);
    } else if (key === 'tubes' || key === 'kettle') {
      const depth = 92 + 57 * a;
      if (key === 'tubes') {
        base(...series(6, i => rect(66 + i * 50, 77, 38, 86 - i * 5, steel, 8)),
          rect(46, 60, 324, 15, wood), rect(58, depth, 302, 8, ink));
      } else {
        base(path(`M52 60Q210 ${2 * depth - 60} 368 60Z`, wood),
          line('M46 60H374', ink, 6));
      }
      moving(wave(58, 59, 304, 16 + 43 * b), wave(80, depth - 12, 251, 39 * a));
      pin(0, 105, depth); pin(1, 286, 65 + 16 * b);
    } else if (key === 'stiffness' || key === 'spread' || key === 'octave' || key === 'body' || second === 'strings') {
      const y = 71 - a * 35;
      base(rect(32, 22, 356, 140, wood, 19), dot(215, 91, 62, '#f3ce93'), dot(215, 91, 54, ink),
        rect(49, 34, 13, 116, ink), rect(349, 34, 13, 116, ink));
      base(...series(4, i => line('M56 ' + (66 + i * 17) + 'H356', '#fcdfab', 1.5)));
      moving(wave(56, 66, 300, 17 + 55 * a), wave(56, 116, 300, 19 + 46 * b));
      pin(0, 131, y); pin(1, 281, 125 + 19 * b);
    } else if (key === 'valve' || key === 'brass') {
      const y = 17 + 32 * a;
      base(rect(35, 82, 220, 29, '#dca84f'),
        path('M231 82Q325 82 380 25V163Q325 111 231 111Z', '#e8b54d'),
        rect(82, 48, 49, 111, ink, 7), rect(89, y, 35, 102, steel), rect(79, y, 55, 10, ink));
      moving(line('M40 96H82Q106 ' + (96 + a * 54) + ' 131 96H286', tone, 4));
      if (second === 'bell') moving(path(`M${322 - b * 70} 96L383 67V125Z`, steel, ink));
      else moving(wave(230, 97, 149, b * 76));
      pin(0, 106, y + 6); pin(1, 338 - b * 70, 96);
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
    } else if (key === 'touch' || key === 'pan' || key === 'raise') {
      const where = key === 'pan' ? a : b, level = key === 'pan' ? b : a;
      const x = 92 + where * 236;
      base(...[22, 345].flatMap(left => [rect(left, 27, 53, 128, ink, 6),
        dot(left + 26, 58, 13, steel), dot(left + 26, 111, 21, steel), dot(left + 26, 111, 10, ink)]));
      moving(wave(84, 90, 252, 14 + level * 72), line('M' + x + ' 71v55', tone, 4));
      pin(key === 'pan' ? 0 : 1, x, 125); pin(key === 'pan' ? 1 : 0, 146, 65 - level * 33);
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
        moving(path(`M117 ${y}Q188 49 215 61V77L117 ${y + 4}Z`, both ? wood : ink),
          path(`M117 ${180 - y}Q188 131 215 119V103L117 ${176 - y}Z`, wood));
      }
      moving(...series(3, i => line(`M${x - 46} ${82 + i * 8}L113 90H199`, tone, 2)),
        wave(199, 90, 176, a * 21));
      pin(0, x - 46, 90); pin(1, 142, y - 9);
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
      pin(0, dist - 34, 78); pin(1, 205, y);
    } else if (['amp', 'bridge', 'banjo', 'pickup', 'zither'].includes(kind)) {
      const x = kind === 'amp' ? 132 : 94 + 211 * b;
      const y = 59 + 16 * a;
      const contact = kind === 'amp' ? b : (values.coil ?? 50) / 100;
      base(rect(24, 100, 368, 43, wood, 8), rect(47, 61, 16, 64, ink),
        rect(306, 79, 88, 28, ink), ...series(5, i => rect(310 + 18 * i, 76, 3, 8, steel)));
      if (kind === 'pickup' || kind === 'amp') {
        base(...coil(78 + contact * 147, 108), line('M56 133H366', ink, 3));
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
      moving(line(`M55 72L${x} ${y}L314 72`, tone, 3),
        path(`M${x} ${y}q-56 -49 -4 -48q47 0 4 48`, '#a7c9ef', ink));
      pin(0, x, y - 24);
      pin(1, kind === 'amp' ? 110 + b * 147 : x, kind === 'amp' ? 108 : 114);
    } else if (kind === 'triangle') {
      const x = 60 + a * 80, y = 74 + b * 55;
      base(line('M277 148H136L210 22L277 132', steel, 12));
      moving(line('M' + x + ' 66L229 ' + y, ink, 9), wave(241, 71, 136, 14 + a * 32));
      pin(0, x, 66); pin(1, 229, y);
    } else if (['bar', 'disc', 'bell', 'agogo', 'block', 'pan', 'drum', 'course'].includes(kind)) {
      const x = 119 + b * 191, y = 72 - 26 * a;
      if (kind === 'bar') {
        base(...series(6, i => rect(79 + i * 46, 108, 32, 58 - i * 4, steel, 6)),
          path('M35 92H385V117H302Q210 89 118 117H35Z', wood),
          dot(105, 104, 4, ink), dot(315, 104, 4, ink));
      } else if (kind === 'bell') {
        base(...series(4, i => rect(80 + i * 76, 22, 42, 143 - i * 7, '#d4a354', 6)),
          ...series(4, i => rect(87 + i * 76, 24, 6, 137 - i * 7, '#ffe6a8')),
          line('M46 41H374', ink, 4));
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
      moving(wave(59, 93, 301, 10 + a * 22), line(`M${x - 79} ${y - 10}L${x} ${y + 10}`, wood, 10),
        dot(x, y + 10, 20, ink));
      pin(0, x - 79, y - 10); pin(1, x, y + 10);
    } else if (kind === 'comb' || kind === 'thumb') {
      const x = 94 + b * 231;
      base(...series(11, i => rect(48 + i * 30, 33, 22, 124 - Math.abs(i - 5) * 12, steel, 5)),
        rect(31, 47, 358, 20, wood), rect(32, 61, 355, 6, ink));
      if (kind === 'comb') base(rect(31, 7, 358, 35, ink, 12),
        ...series(14, i => dot(47 + i * 25, 14 + (i * 17 % 20), 4, '#e4b262')));
      moving(line(`M${x} 63q0 61 ${a * 28} 84`, tone, 5));
      pin(0, x + a * 28, 147); pin(1, x, 43);
    } else if (kind === 'wheel') {
      const x = 36 + a * 128, y = 73 - 37 * b;
      base(...series(5, i => rect(21, 27 + 31 * i, 173, 8, steel)),
        ...series(5, i => rect(25 + a * [91, 120, 128, 54, 100][i], 20 + 31 * i, 22, 22, ink)),
        dot(310, 103, 60, ink), dot(310, 103, 46, steel), dot(310, 103, 24, ink),
        ...series(24, i => svg('g', { transform: 'rotate(' + i * 15 + ' 310 103)' },
          rect(305, 36, 10, 14, ink))), ...coil(205, 95));
      moving(wave(208, 24, 177, 10 + b * 25), dot(310, 103, 9, tone));
      pin(0, x, 93); pin(1, 237, y + 37);
    } else if (kind === 'reed') {
      const y = 95 - b * 49;
      base(rect(26, 97, 83, 30, steel), rect(342, 97, 53, 30, steel),
        rect(44, 77, 48, 20, ink), dot(68, 87, 6, wood),
        path(`M85 89Q205 88 322 ${y}v8Q195 96 85 97Z`, wood));
      moving(line(`M104 97Q238 102 324 ${108 + 47 * a}`, tone, 3),
        ...series(4, i => line(`M${125 + i * 36} ${69 - 33 * a}q0 26 14 33`, tone, 3)));
      pin(0, 179, 69 - 33 * a); pin(1, 322, y);
    } else if (kind === 'flue') {
      base(...series(6, i => rect(20 + i * 31, 20 + i * 14, 26, 134 - i * 14,
        i <= a * 5 ? steel : '#d6dfe6', 4)), rect(19, 145, 183, 15, wood),
        path('M255 161V115L280 106V20H385V161H367V39H297V120H270V161Z', ink),
        path('M294 108L327 130H294Z', wood));
      moving(line('M280 156V131Q283 101 328 92T344 49', tone, 4));
      pin(0, 34 + 155 * a, 119); pin(1, 280, 147 - 44 * b);
    } else if (kind === 'tine') {
      const offset = (k, v) => {
        const c = spec.controls.find(c => c.key === k);
        return (v - c.min) / (c.max - c.min);
      };
      const x = 115 + 100 * offset('strike', values.strike);
      const y = 55 + 58 * offset('pickup', values.pickup);
      base(rect(26, 38, 60, 70, ink), rect(48, 32, 180, 14, steel),
        dot(55, 67, 9, steel), rect(83, 82, 195, 5, ink),
        ...series(7, i => rect(234 + i * 4, 77, 3, 15, steel)), ...coil(313, y));
      moving(wave(86, 85, 190, 8 + values.ring * .3), line(`M${x - 60} 151L${x} 120`, wood, 9),
        rect(x - 14, 97, 28, 33, ink, 8));
      if (key === 'pickup') {
        pin(0, 345, y); pin(1, 132, 85 - 13 * b);
      } else {
        pin(0, x - 60, 145 - 25 * a); pin(1, x, 107);
      }
    } else {
      const x = 186 + 119 * b, y = 139 - 28 * a;
      base(rect(25, 49, 17, 42, steel), rect(376, 49, 17, 42, steel),
        line('M30 61H390M30 70H390', ink, 2));
      moving(wave(36, 65, 349, 12 + 25 * a));
      if (kind === 'jack') {
        base(rect(x - 14, 19, 28, 139, wood), rect(x - 8, 27, 16, 63, ink),
          path(`M${x} 80l-66 ${-8 - a * 12} 66 -4Z`, steel), dot(x, 83, 4, wood));
        pin(0, x - 58, 72 - 12 * a); pin(1, x, 132);
      } else if (kind === 'clav') {
        base(rect(85, 21, 26, 36, ink), rect(79, 53, 38, 9, wood),
          rect(54, y, 184, 18, wood), rect(84, 77, 28, y - 76, ink),
          ...coil(256, 107 - 73 * b));
        pin(0, 98, y); pin(1, 289, 107 - 73 * b);
      } else {
        base(rect(44, 127, 65, 30, ink), line(`M77 135L${x} ${y - 12}`, wood, 10),
          dot(77, 135, 8, steel));
        moving(rect(x - 21, y - 34, 42, 46, wood, 19),
          rect(x - 21, y - 39, 42, 27, '#dcc2a2', 13));
        pin(0, 77, y); pin(1, x, y - 23);
      }
    }
  }
  return { el, draw, hit() {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      motion.animate([{ transform: 'translateY(-5px)' }, { transform: 'none' }], { duration: 210 });
  } };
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
    closeUp?.draw(values);
    options.change(key, value, gesture);
  }
  function slider(key) {
    const item = schema.get(key);
    const edit = state.mode === 'edit';
    const low = t(item.low), high = t(item.high);
    const format = grand && edit && key === 'strike'
      ? n => text('percent', { value: (100 * contact(n)).toFixed(1) })
      : String;
    const help = parts.find(part => part.pair.includes(key)).about;
    const bar = control({
      song: options.path && options.path + '.' + key,
      k: key, id: spec.id + '.' + key, label: t(item.label), about: t(help),
      min: item.min, max: item.max, def: item.def, value: values[key], icon: item.icon, hue: item.hue,
      step: 1, arrow: 1, up: false, format, done: options.done,
      set(value, gesture) {
        adjust(key, value, gesture);
      },
    });
    const show = bar.sees;
    bar.sees = v => {
      const next = valid(key, v);
      show(next);
      if (values[key] === next) return;
      values[key] = next;
      closeUp?.draw(values);
    };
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

  const code = h('code');
  const source = () => typeof options.source === 'function' ? options.source(values) : options.source ?? spec.source;
  async function copy() {
    try {
      await navigator.clipboard.writeText(code.textContent);
      message.textContent = text('copied');
    } catch {
      const selection = window.getSelection();
      selection?.selectAllChildren(code);
      message.textContent = text('copy-failed');
    }
  }
  async function hear() {
    message.textContent = '';
    try {
      const started = options.hear(state.velocity, state.note);
      closeUp?.hit?.();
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
    if (state.mode === 'spl') code.textContent = source();
  }
  function reset() {
    state.velocity = 80;
    mark(touch, 'vel', state.velocity);
    sync(defaults);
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
  const view = h('div', { class: 'ml-view' }, h('div', { class: 'ml-picture' }, figure), tabs, detail);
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
    figure.querySelector('.ml-pointer, .ml-caption')?.remove();
    if (state.mode === 'edit') {
      if (!kind) figure.append(part.point ? pointer(part, color, title) :
        h('span', { class: 'ml-caption', 'aria-hidden': 'true', style: { '--ink': color } }, sign(part.icon), title));
      if (grand || kind) {
        closeUp = grand ? diagram(part, color, art.hammer, text)
          : mechanism(kind, spec, t, adjust, options.done, state.section);
        closeUp.draw(values);
      }
      detail.replaceChildren(h('div', { class: 'ml-lesson' },
        heading(title, grand ? text('middle') : name), h('p', null, t(part.about)),
        closeUp && h('div', { class: 'ml-diagram' }, closeUp.el)), group(part));
    } else if (state.mode === 'play') {
      detail.replaceChildren(heading(text('controls'), name), ...parts.map(group));
    } else {
      code.textContent = source();
      detail.replaceChildren(h('div', { class: 'ml-heading' }, h('h2', null, text('settings')),
        button('pl-b ml-copy', copy, text('copy'))), h('pre', { tabindex: 0 }, code));
    }
  }
  show();
  return Object.assign(el, { sync });
}

Object.assign(root, { S88ModelLab: { face } });
})(/** @type {typeof window & LabHost} */ (window));
