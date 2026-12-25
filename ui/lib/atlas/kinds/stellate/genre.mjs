// A genre, its harmony, beat, players and dials. MIT
import { said, script } from './spl.mjs';
import { bars, join, list, sheet, table, word } from './common.mjs';

const roman = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const lanes = 'kick snare clap rim tom hat open ride perc shaker cowbell crash'.split(' ');

/** @param {string} s */
function title(s) {
  const t = s.replace(/_/g, ' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** @param {string} s */
function calm(s) {
  if (s !== s.toUpperCase()) return s;
  return title(s.toLowerCase()).replace(/\b(uk|us|edm|idm|ebm|dj|mc|r&b|usa|nyc)\b/gi, t => t.toUpperCase());
}

/** where the genre it is from is, if it is in the same folder @param {string} s @param {string} [path] */
function file(s, path = '') {
  const stem = s.toLowerCase().replace(/[-&]/g, '_').replace(/[^a-z0-9_]+/g, '-').replace(/^-|-$/g, '');
  return path.replace(/[^/]*$/, stem + '.spl');
}

/** @param {any} value @returns {string} */
function chord(value) {
  if (typeof value === 'number') return roman[value] || word(value);
  if (value?.chord !== undefined) return join([chord(value.chord), value.as], ' ');
  return word(value);
}

/** @param {any} value */
function either(value) {
  if (value && typeof value === 'object' && !value.says && !Array.isArray(value)) {
    return Object.keys(value).join(' or ');
  }
  return said(value);
}

/** @param {string} key */
function rank(key) {
  const i = lanes.indexOf(key);
  return i < 0 ? lanes.length : i;
}

/** @param {any} drums @param {number} group @param {string} name */
function beat(drums, group, name) {
  if (!drums || typeof drums !== 'object') return null;
  const keys = Object.keys(drums).filter(k => Array.isArray(drums[k]) && k !== 'then' && k);
  keys.sort((a, b) => rank(a) - rank(b));
  /** @type {[string, number[]][]} */
  const rows = [];
  let length = 16;
  for (const key of keys) {
    const cells = Array(64).fill(0);
    for (const hit of drums[key]) {
      const at = typeof hit === 'number' ? hit : hit?.at;
      if (!Number.isInteger(at) || at < 0 || at >= 64) continue;
      length = Math.max(length, at + 1);
      const chance = hit?.chance;
      if (hit?.hard) cells[at] = 1;
      else if (Number.isFinite(chance) && chance > 0 && chance <= 100) cells[at] = 0.3 + 0.4 * chance / 100;
      else cells[at] = hit?.soft ? 0.4 : 0.7;
    }
    if (cells.some(Boolean)) rows.push([title(key), cells]);
  }
  for (const row of rows) row[1].length = length;
  return rows.length ? {name, steps: {group, rows}} : null;
}

/** @param {any} harmony */
function chords(harmony) {
  const grid = [];
  for (const key of ['verse', 'chorus', 'bridge']) {
    const values = list(harmony?.[key]);
    const choices = Array.isArray(values[0]) ? values : [values];
    for (const [i, row] of choices.entries()) {
      const cells = list(row).map(chord);
      if (cells.length && cells.every(Boolean)) grid.push([i ? 'or' : title(key), cells]);
    }
  }
  const voicing = word(harmony?.voicing);
  return grid.length ? {name: voicing ? 'Harmony, in ' + voicing : 'Harmony', grid} : null;
}

/** @param {any} g */
function players(g) {
  const rows = [];
  for (const [name, part, sound, style] of [
    ['Drums', g.drums, g.drums?.kit, g.beat?.style],
    ['Bass', g.bass, g.bass?.sound, g.bassline?.style],
    ['Chords', g.chords, g.chords?.sound, g.comping?.style],
    ['Lead', g.lead, g.lead?.sound, g.melody?.style],
    ['Counter', g.counter, g.counter?.sound, g.counter?.plays]
  ]) {
    if (!part || part.plays === false) continue;
    const label = sound ? either(sound) : calm(word(part.player));
    const level = part.level;
    const sign = Number.isFinite(level) && level > 0 ? '+' : '';
    rows.push([name, label, style ? said(style) : word(part.plays), sign + word(level), part.reverb]);
  }
  return table('Players', ['Part', 'Sound', 'Plays', 'Level', 'Reverb'], rows, [3, 4]);
}

/** @param {any} g */
function melody(g) {
  const tune = [];
  const m = g.melody || {};
  if (list(m.range).length) tune.push(['Range', join(m.range, ' to ') + ' steps of the scale']);
  if (list(m.notes).length) tune.push(['Notes', join(m.notes, ' to ') + ' in a phrase']);
  for (const [k, n] of [['held', 'Held'], ['rests', 'Rests'], ['leaps', 'Leaps'],
    ['offbeat', 'Off the beat'], ['triplets', 'Triplets']]) {
    if (Number.isFinite(m[k])) tune.push([n, m[k] + '%']);
  }
  if (m.phrases) tune.push(['Phrases', either(m.phrases)]);
  if (Number.isFinite(g.feel?.swing) && g.feel.swing) tune.push(['Swing', g.feel.swing + '%']);
  return tune.length ? {name: 'Melody and feel', facts: tune} : null;
}

const READING = {
  defines: 'What makes it this', how: 'How it goes', rhythm: 'Rhythm', melody: 'Melody', harmony: 'Harmony',
  instruments: 'Instruments', form: 'Form', production: 'Production', story: 'Where it comes from',
  who: 'Who', where: 'Where', when: 'When', from: 'Came from', led: 'Led to', hear: 'Pieces to hear',
  cannot: 'What this cannot do', articles: 'Read in Wikipedia', sources: 'Where this is from', sure: 'How sure', own: 'Not from Wikipedia'
};

/** What the music is, from the script's own reading, as parts of a sheet. `say` gives the words for a key of READING.
 * @param {any} r @param {(key: string) => string} [say] @returns {any[]} */
export function reading(r, say = k => READING[/** @type {keyof typeof READING} */ (k)]) {
  if (!r) return [];
  const words = (/** @type {string[]} */ keys) => keys.map(k => {
    const v = r[k === 'led' ? 'led_to' : k];
    return [say(k), Array.isArray(v) ? v.join(k === 'own' ? '. ' : ', ') : word(v)];
  }).filter(f => f[1]);
  const part = (/** @type {string} */ k) => list(r[k]).length ? {name: say(k), list: r[k]} : null;
  const facts = (/** @type {string} */ k, /** @type {string[]} */ keys) => {
    const l = words(keys);
    return l.length ? {name: say(k), facts: l} : null;
  };
  return [part('defines'), facts('how', ['rhythm', 'melody', 'harmony', 'instruments', 'form', 'production']),
    facts('story', ['who', 'where', 'when', 'from', 'led']), part('hear'), part('cannot'),
    facts('sources', ['articles', 'own', 'sure'])].filter(Boolean);
}

/** @param {import('./common.mjs').File} file */
export function read({text, path}) {
  const {genre: g, reading: about} = script(text).lets;
  if (!word(g?.name)) return null;
  const from = word(g.from);
  const tempo = Array.isArray(g.tempo) ? join(g.tempo, ' to ') : word(g.tempo);
  const group = /^(6|9|12)\/8/.test(word(g.meter)) ? 6 : 4;
  const then = list(g.drums?.then);
  const dials = Object.entries(g.dials || {}).map(([k, v]) =>
    [title(k), typeof v === 'number' ? v / 100 : -1, v]);
  return sheet(calm(word(g.name)), g.about, [
    ['From', calm(from), file(from, path)], ['Year', g.year], ['Place', g.place],
    ['Tempo', tempo && tempo + ' bpm'], ['Meter', g.meter], ['Key', g.key && said(g.key)],
    ['Scale', g.scale], ['Form', title(word(g.form?.plan))]
  ], [
    ...reading(about),
    beat(g.drums, group, 'Beat'),
    ...then.map((d, i) => beat(d, group, then.length > 1 ? 'Beat, then ' + (i + 1) : 'Beat, then')),
    chords(g.harmony), players(g), bars('Dials', dials), melody(g)
  ]);
}
