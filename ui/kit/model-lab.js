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
  const grand = spec.id === 'concert-grand';
  const name = grand ? text('grand') : t(spec.title);
  const parts = grand ? pianoParts : groups(spec, art);
  const pitch = spec.preview ?? 60;
  const hearLabel = pitch === 60 ? text('hear') : text('hear-note', { note: root.S88MusicLabels.noteName(pitch, true) });
  const schema = new Map(spec.controls.map(item => [item.key, item]));
  const defaults = Object.fromEntries(spec.controls.map(({ key, def }) => [key, def]));
  const values = { ...defaults, ...options.values };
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

  function slider(key) {
    const item = schema.get(key);
    const edit = state.mode === 'edit';
    const low = t(item.low), high = t(item.high);
    const format = grand && edit && key === 'strike'
      ? n => text('percent', { value: (100 * contact(n)).toFixed(1) })
      : String;
    const bar = control({
      k: key, id: spec.id + '.' + key, label: t(item.label), about: low + ' – ' + high,
      min: item.min, max: item.max, def: item.def, value: values[key], icon: item.icon, hue: item.hue,
      step: 1, arrow: 1, up: false, format, done: options.done,
      set(value, gesture) {
        values[key] = value;
        closeUp?.draw(values);
        options.change(key, value, gesture);
      },
    });
    bar.dataset.param = key;
    bar.setAttribute('aria-description', low + ' – ' + high);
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
      const started = options.hear(state.velocity, pitch);
      closeUp?.hit?.();
      if (await started === false) message.textContent = text('hear-failed');
    } catch {
      message.textContent = text('hear-failed');
    }
  }
  function sync(next) {
    if (!Object.keys(next).some(key => values[key] !== next[key])) return;
    Object.assign(values, next);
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
  const tabs = h('div', { class: 'lab-tabs ml-tabs', role: 'group', 'aria-label': text('parts') },
    parts.map((part, i) => h('button', {
      type: 'button', class: 'lab-btn', 'data-part': i, style: { '--ink': HUES[part.hue] },
      onclick() { state.section = i; show(); },
    }, sign(part.icon), t(part.label))));
  const figure = h('div', { class: 'ml-figure' }, h('img', { src: grand ? art.piano : art.model, alt: name, draggable: 'false' }));
  const detail = h('div', { class: 'ml-detail' });
  const view = h('div', { class: 'ml-view' }, h('div', { class: 'ml-picture' }, figure), tabs, detail);
  const body = h('div', { class: 'ff-body' }, view);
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
  function show() {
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
      figure.append(part.point ? pointer(part, color, title) :
        h('span', { class: 'ml-caption', 'aria-hidden': 'true', style: { '--ink': color } }, sign(part.icon), title));
      if (grand) {
        closeUp = diagram(part, color, art.hammer, text);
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
