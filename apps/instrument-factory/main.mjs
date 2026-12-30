import {
  createModelSpec,
  addPart,
  addJoin,
  setPlay,
  validateModelSpec,
  modelSpecToSpl,
} from '../../kits/model-kit/index.mjs';
import { song } from '../../kits/composition-kit/index.mjs';
import { loadWorkshop, createInstrument, instrumentToSpl } from '../../kits/instrument-kit/index.mjs';
const bank = await loadWorkshop();
const custom = 'Build your own',
  off = 'None';
const families = { Workbench: [custom], ...bank.families };
const voices = Object.values(families).flat();
const familyOf = (name) => Object.keys(families).find((k) => families[k].includes(name));
export const defaults = {
  a: custom,
  b: off,
  blend: 40,
  material: 45,
  size: 50,
  coupling: 48,
  resonator: 'Native',
  effect: 'Off',
  mix: 40,
  attack: 0,
  release: 50,
  reverse: 'Forward',
  lyrics: 'la',
  ...Object.fromEntries(Array.from({ length: 16 }, (_, i) => ['dial' + i, 50])),
};
export const initial = {
  ...defaults,
  exciter: 'mallet',
  body: 'bar',
  output: 'air',
  touch: 49,
  ring: 57,
  bpm: 108,
  sequence: [0, -1, 4, 7, -1, 9, 7, -1, 3, -1, 2, 5, 4, -1, 0, -1],
};
export const choices = {
  a: voices,
  b: [off, ...voices],
  resonator: bank.resonators,
  effect: bank.effects,
  reverse: ['Forward', 'Reverse'],
  exciter: ['mallet', 'plectrum', 'bow'],
  body: ['bar', 'plate.free', 'string.wave', 'drum'],
  output: ['air', 'body'],
};
export const names = {
  mallet: 'Mallet',
  plectrum: 'Pick',
  bow: 'Bow',
  bar: 'Wood bar',
  'plate.free': 'Metal plate',
  'string.wave': 'String',
  drum: 'Drumhead',
  air: 'Open air',
  body: 'Soundbox',
};
const gain = { mallet: [1.6, 4, 1, 2], plectrum: [190, 700, 12, 30], bow: [620, 950, 1, 80] };

export function instrument(s) {
  const m = createModelSpec(names[s.exciter] + ' · ' + names[s.body]);
  const a = s.touch / 100,
    b = s.ring / 100;
  const strike = {
    mallet: { K: 1e7 * 300 ** a },
    plectrum: { stiffness: 300 * 16 ** a },
    bow: { force: 0.3 + 3 * a, speed: 0.35 },
  };
  const bodies = {
    bar: { t60: 0.35 + 6 * b },
    'plate.free': { t60: 0.4 + 8 * b },
    'string.wave': { loss: 0.99 + 0.0096 * b, strike: 0.13 },
    drum: { radiation: 20 - 18 * b, strike: 0.55 },
  };
  addPart(m, 'hand', s.exciter, strike[s.exciter]);
  addPart(m, 'source', s.body, bodies[s.body]);
  addPart(m, 'out', s.output);
  addJoin(m, { excite: 'hand', on: 'source' });
  m.radiate.push({ from: 'source', to: 'out' });
  setPlay(m, { exciters: ['hand'], dampers: ['source'], soft: 0.3, loud: 1, release: 0.08 });
  m.gain = gain[s.exciter][choices.body.indexOf(s.body)];
  const check = validateModelSpec(m);
  if (!check.ok) throw new Error(check.errors.join(' '));
  return m;
}
function workbench(s) {
  const inst = instrument(s);
  const op = { type: 'BUILT', inst, ratio: 3, level: 100, env: { a: 0, d: 400, s: 100, r: 320 } };
  const patch = {
    name: inst.instrument,
    algo: 11,
    filter: 0,
    level: 90,
    ops: [op, { type: 'OFF' }, { type: 'OFF' }, { type: 'OFF' }],
  };
  return { name: inst.instrument, patch, inserts: [] };
}
function physical(s, ui) {
  const row = (key, label) =>
    ui.choices(
      key,
      label,
      choices[key].map((value) => [value, names[value]]),
    );
  return [
    row('exciter', '01 · Play with'),
    row('body', '02 · Vibrate'),
    row('output', '03 · Radiate'),
    ui.slider(
      'touch',
      s.exciter === 'bow' ? 'Pressure' : s.exciter === 'plectrum' ? 'Stiffness' : 'Hardness',
    ),
    ui.slider('ring', 'Resonance'),
  ];
}

// The same compiled SPL control metadata powers the DAW's instrument editor.
const specs = globalThis.S88InstrumentSpecs ?? {};
// Expose the actual operator fields. Each dial is bipolar around its preset.
function operatorControls(p) {
  const op = p.ops?.[0];
  if (!op || op.inst) return [];
  const fields = [];
  const add = (target, key, label, max = 127) => {
    if (Number.isFinite(target[key])) fields.push({ target, key, label, min: 0, max });
  };
  if (op.type === 'FM' || op.type === 'OSC') {
    p.ops.forEach((o, i) => {
      if (o.type !== 'OFF') add(o, 'level', 'Operator ' + (i + 1), 100);
    });
    if (op.type === 'FM') add(op, 'fb', 'Feedback', 100);
  } else if (op.type === 'VOICE') {
    add(op, 'breath', 'Breath', 100);
    add(op, 'cons', 'Consonants', 100);
  } else if (op.type === 'SAMPLE') {
    add(op, 'start', 'Sample start', 100);
  } else if (op.type === 'NET') {
    add(op, 'pos', 'Network X');
  } else {
    const names =
      op.type === 'PHYS' && op.wave === 33
        ? ['Drawbars', 'Percussion', 'Rotary']
        : op.type === 'WILD' && op.wave === 4
          ? ['Speed', 'Wear', 'Load']
          : ['X', 'Y', 'Z'];
    ['pos', 'posY', 'posZ'].forEach((key, i) => add(op, key, names[i]));
  }
  if (p.filter) {
    add(p, 'cut', 'Cutoff');
    add(p, 'res', 'Filter resonance');
  }
  return fields;
}
function layer(s, slot) {
  const name = s[slot];
  const voice = name === custom ? workbench(s) : bank.layer(name);
  const p = voice.patch,
    spec = specs[p.instrument?.id];
  const adjust = (original, min, max, i) => {
    const v = s['dial' + ((slot === 'a' ? 0 : 8) + i)];
    return Math.round(original + ((v - 50) / 50) * (v < 50 ? original - min : max - original));
  };
  if (!spec)
    operatorControls(p).forEach(({ key, target, min, max }, i) => {
      target[key] = adjust(target[key], min, max, i);
    });
  if (spec) {
    const controls = { ...p.instrument.controls };
    spec.controls.forEach(({ key, min, max }, i) => {
      controls[key] = adjust(controls[key], min, max, i);
    });
    p.instrument = createInstrument(spec, controls);
  }
  for (const op of p.ops ?? []) {
    if (op.type === 'OFF') continue;
    if (op.env) {
      if (s.attack) op.env.a = Math.round((op.env.a ?? 0) + (s.attack / 100) ** 2 * 800);
      if (s.release !== 50)
        op.env.r = Math.max(5, Math.min(8000, Math.round((op.env.r ?? 100) * 2 ** ((s.release - 50) / 15))));
    }
    if (op.type === 'SAMPLE' && s.reverse === 'Reverse') op.rev = 1;
  }
  return voice;
}
export function source(s) {
  if (s.a === custom) return modelSpecToSpl(instrument(s));
  const state = layer(s, 'a').patch.instrument;
  return state ? instrumentToSpl(state, specs[state.id]) : null;
}

// Both layers play one performance. Export a single MIDI part.
export const performance = (song) => song.tracks[0].patterns[0].notes;
export function project(state) {
  const s = { ...defaults, ...state };
  const layers = bank.combine(layer(s, 'a'), s.b === off ? undefined : layer(s, 'b'), s);
  const words = s.lyrics
    .trim()
    .split(/\s+/)
    .flatMap((word) => word.match(/.{1,24}/gu) ?? []);
  const parts = layers.map(({ name, level, patch }) => {
    const sings = patch.ops?.some((op) => op.type === 'VOICE');
    let word = 0;
    const notes = s.sequence.flatMap((n, i) =>
      n < 0
        ? []
        : [
            {
              s: i,
              n: 60 + n,
              l: Math.min(16 - i, sings ? 4 : 2),
              v: i % 4 ? 86 : 110,
              ...(sings && words[0] ? { w: words[word++ % words.length] } : {}),
            },
          ],
    );
    return { name, level, patch, notes, steps: 16 };
  });
  // The document schema allows 24 characters. Keep full names on the tracks.
  const names = parts.map((p) => p.name.split(',')[0]);
  const title = names.join(' + ');
  const short = names.map((name) => name.split(/ (?:on|in|under|into) /)[0]).join(' + ');
  const result = song(title.length <= 24 ? title : short.length <= 24 ? short : 'Factory duet', parts, s.bpm);
  result.tracks.forEach((t, i) => {
    t.inserts = layers[i].inserts;
  });
  return result;
}

export const recipes = {
  'Glass orchestra': ['Bowed glass, sampled', 'Glockenspiel, model', 'Bell', 'Short spring'],
  'Weather organ': ['Pipe organ, model', 'Wind harp, built', 'Tube', 'Slow rotary'],
  'Impossible piano': ['Grand piano, model', 'Gears in a growing bell', 'Bar', 'Bouncing-ball echo'],
  'Singing cello': ['Cello, model', 'Soprano, sung', 'String', 'Short spring'],
  'Clockwork coast': ['Music box, model', 'Seashore, model', 'Native', 'Skipping tape echo'],
  'Feedback garden': ['Two birds on one string', 'FM pluck', 'Bell', 'Shuffled echo'],
  'Room as instrument': ['Gear train', 'Stamping press', 'Room', 'Short spring'],
  'Drum on glass': ['Tabla, model', 'Small bird', 'Plate', 'Skipping tape echo'],
  'Worn choir': ['Choir on reels', 'Chant in a piano', 'Native', 'Tape drive'],
  'Bowed circuit': [custom, 'FM bell', 'Tube', 'Slow rotary'],
};
// Use the same model drawings as the studio sound browser. Browser-only,
// after AppKit has loaded Plain. Headless renders need no DOM.
export async function prepare() {
  await import('../../ui/kit/model-shapes.js');
  await import('../../ui/kit/model-pictures.js');
  await import('../../ui/surface-pictures.js');
}
export function builder(s, { h, menu }) {
  const slot = (id, title) => {
    const name = s[id],
      group = familyOf(name) ?? off;
    return h(
      'div',
      { class: 'slot' },
      menu('family' + id, title, id === 'b' ? [off, ...Object.keys(families)] : Object.keys(families), group),
      menu(id, 'Instrument', families[group] ?? [off], name),
    );
  };
  return [
    h('div', { class: 'layers' }, slot('a', 'A · Family'), slot('b', 'B · Family')),
    h(
      'div',
      { class: 'routing' },
      menu('recipe', 'Starting points', ['Choose a pairing…', ...Object.keys(recipes)], 'Choose a pairing…'),
      menu('resonator', 'Resonator', choices.resonator, s.resonator),
      menu('effect', 'Insert', choices.effect, s.effect),
    ),
  ];
}
export function update(s, key, v) {
  if (key === 'recipe') {
    if (!Object.hasOwn(recipes, v)) return s;
    const [a, b, resonator, effect] = recipes[v];
    return {
      ...s,
      ...defaults,
      a,
      b,
      resonator,
      effect,
      ...(a === custom ? { exciter: 'bow', body: 'string.wave' } : {}),
    };
  }
  if (key === 'familya' || key === 'familyb') return update(s, key.at(-1), families[v]?.[0] ?? off);
  if (key === 'a' || key === 'b') {
    for (let i = 0; i < 8; i++) s['dial' + ((key === 'a' ? 0 : 8) + i)] = 50;
    if (key === 'b' && s.b === off) s.blend = 40;
  }
  return { ...s, [key]: v };
}

export function panel(s, ui) {
  const slots = s.b === off ? ['a'] : ['a', 'b'];
  const patches = slots.map((id) => layer(s, id).patch);
  const { h, slider } = ui;
  const knobs = (...items) => h('div', { class: 'knobs' }, ...items);
  const controls = patches
    .map((p, i) => {
      const spec = specs[p.instrument?.id];
      const labels = spec ? spec.controls.map((c) => c.key) : operatorControls(p).map((c) => c.label);
      const model = p.ops?.find((op) => globalThis.S88ModelShapes?.of(op));
      const picture = model && globalThis.S88SurfacePictures.modelPic(model, p);
      if (!labels.length && !picture) return null;
      return h(
        'details',
        { class: 'native', open: i === 0 },
        h('summary', null, slots[i].toUpperCase() + ' · ' + s[slots[i]]),
        picture,
        knobs(
          ...labels.map((key, j) =>
            slider('dial' + (8 * i + j), key.replaceAll('_', ' '), {
              icon: spec?.controls[j]?.icon,
              hue: spec?.controls[j]?.hue,
            }),
          ),
        ),
      );
    })
    .filter(Boolean);
  const has = (type) => patches.some((p) => p.ops?.some((op) => op.type === type));
  const built = s.a === custom || s.b === custom;
  return [
    s.b !== off && slider('blend', 'A ← Balance → B'),
    ...(built ? physical(s, ui) : []),
    ...controls,
    has('VOICE') && ui.text('lyrics', 'Words · one per note'),
    has('SAMPLE') &&
      ui.choices(
        'reverse',
        'Playback',
        choices.reverse.map((v) => [v, v]),
      ),
    s.resonator !== 'Native' &&
      knobs(
        slider('coupling', 'Body mix'),
        slider('material', 'Skin → Metal'),
        slider('size', 'Body size'),
        !built && slider('ring', 'Decay'),
      ),
    s.effect !== 'Off' && slider('mix', 'Insert mix'),
    !built && patches.some((p) => p.ops) && knobs(slider('attack', 'Attack'), slider('release', 'Release')),
    !!controls.length && h('p', null, 'Model controls are relative. 50 restores the original setting.'),
  ].filter(Boolean);
}

// Signal path for preset layers. The lower trace uses the rendered stereo mix.
export function monitor(c, s, song, live, seconds, pcm, { label, box, disc, paper, accent, muted }) {
  if (s.a === custom && s.b === off && s.resonator === 'Native' && s.effect === 'Off') return false;
  const mint = '#70d7ae',
    ink = '#182522',
    dual = s.b !== off;
  const path = (x, y, endX, endY, color) => {
    c.beginPath();
    c.moveTo(x, y);
    c.bezierCurveTo(x + 82, y, endX - 82, endY, endX, endY);
    c.strokeStyle = color;
    c.lineWidth = 3;
    c.stroke();
  };
  const input = (id, y, color, level) => {
    const name = s[id],
      index = id === 'a' ? 0 : song.tracks.length - 1;
    const key = live[index]?.n;
    path(226, y, 390, 186, level ? color : muted);
    box(26, y - 44, 203, 88, ink);
    box(26, y - 44, 4, 88, color);
    label(44, y - 18, id.toUpperCase() + ' / ' + familyOf(name).toUpperCase(), color, 14);
    label(44, y + 7, (name === custom ? names[s.body] : name).split(',')[0], paper, 16);
    for (let k = 0; k < 13; k++) box(44 + k * 13, y + 18, 10, 9, key === 60 + k && level ? color : muted);
    disc(226, y, 7, color);
    if (level) disc(226, y, 4, ink);
  };
  input('a', dual ? 118 : 186, accent, dual ? 100 - s.blend : 100);
  if (dual) input('b', 254, mint, s.blend);
  path(407, 186, 610, 186, paper);
  disc(397, 186, 83, ink);
  const body = Math.max(0, choices.resonator.indexOf(s.resonator));
  for (let i = 0; i < 86; i++) {
    const angle = (i * Math.PI) / 43;
    const r = 65 + (body ? 7 : 2) * Math.cos(angle * (body + 1) + seconds * 5) * (1 + s.ring / 100);
    disc(397 + Math.cos(angle) * r, 186 + Math.sin(angle) * r, 2.5, i % 2 ? paper : mint);
  }
  c.textAlign = 'center';
  label(397, 181, s.resonator === 'Native' ? 'DRY' : s.resonator.toUpperCase(), paper, 21);
  label(397, 207, body ? s.coupling + '% WET' : 'BYPASS', mint, 14);
  c.textAlign = 'left';
  box(610, 144, 170, 84, ink);
  disc(610, 186, 6, paper);
  label(628, 171, s.effect === 'Off' ? 'DIRECT' : 'INSERT', mint, 14);
  label(628, 199, s.effect === 'Off' ? 'Output' : s.effect, paper, 13);
  if (pcm) {
    const offset = Math.floor(seconds * 48000);
    c.beginPath();
    for (let x = 0; x < 744; x++) c.lineTo(28 + x, 327 - Math.tanh((pcm[offset + 2 * x] ?? 0) * 4) * 31);
    c.strokeStyle = accent;
    c.lineWidth = 2;
    c.stroke();
  } else box(28, 327, 744, 1, muted);
  return true;
}
