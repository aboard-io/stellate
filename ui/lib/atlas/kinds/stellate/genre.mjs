// A genre: its harmony, its beat, its players and its dials (ui/spl/genres). MIT
import { said, script } from './spl.mjs';

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const LANES = ['kick', 'snare', 'clap', 'rim', 'tom', 'hat', 'open', 'ride', 'perc', 'shaker', 'cowbell', 'crash'];
const title = (/** @type {string} */ s) => { const t = s.replace(/_/g, ' '); return t[0].toUpperCase() + t.slice(1); };
/** LOUD NAMES as they are said: "GRAND OPERA" is Grand opera, and UK STEPPERS keeps its UK */
const calm = (/** @type {string} */ s) => s === s.toUpperCase() ? title(s.toLowerCase()).replace(/\b(uk|us|edm|idm|ebm|dj|mc|r&b|usa|nyc)\b/gi, t => t.toUpperCase()) : s;
const file = (/** @type {string} */ s) => 'ui/spl/genres/' + s.toLowerCase().replace(/[-&]/g, '_').replace(/[^a-z0-9_]+/g, '-').replace(/^-|-$/g, '') + '.spl';
/** one chord, by its number @param {any} c @returns {string} */
const chord = c => typeof c === 'number' ? ROMAN[c] || String(c) : c && typeof c === 'object' && c.chord !== undefined ? chord(c.chord) + (c.as ? ' ' + c.as : '') : said(c);
/** one sound, or several with how often each is had @param {any} v */
const either = v => v && typeof v === 'object' && !v.says && !Array.isArray(v) ? Object.keys(v).join(' or ') : said(v);
/** @param {any} v one of these, or a list of them @returns {any[][]} */
const several = v => Array.isArray(v) && Array.isArray(v[0]) ? v : [v];

/** @param {{ text: string, name: string }} file */
export function read({ text }) {
  const g = script(text).lets.genre;
  if (!g || typeof g.name !== 'string') return null;
  /** @type {any[]} */ const parts = [];
  /** @type {any[]} */ const facts = [];
  const fact = (/** @type {string} */ n, /** @type {any} */ v, /** @type {string} */ to = '') => { if (v !== undefined && v !== null && v !== '') facts.push(to ? [n, said(v), to] : [n, said(v)]); };
  if (typeof g.from === 'string') fact('From', calm(g.from), file(g.from));
  if (g.year) fact('Year', String(g.year));
  fact('Place', g.place);
  if (g.tempo) fact('Tempo', Array.isArray(g.tempo) ? g.tempo.join(' to ') + ' bpm' : g.tempo + ' bpm');
  fact('Meter', g.meter);
  if (g.key) fact('Key', said(g.key));
  fact('Scale', g.scale);
  if (g.form?.plan) fact('Form', title(said(g.form.plan)));

  const steps = (/** @type {any} */ d) => {
    const lanes = Object.keys(d).filter(k => Array.isArray(d[k]) && k !== 'then').sort((a, b) => (LANES.indexOf(a) + 99) % 99 - (LANES.indexOf(b) + 99) % 99);
    const all = lanes.flatMap(k => d[k].map((/** @type {any} */ s) => typeof s === 'number' ? s : s?.at));
    const n = Math.max(16, ...all.filter(Number.isFinite).map((/** @type {number} */ s) => s + 1)), row = /** @type {Array<[string, number[]]>} */ ([]);
    for (const k of lanes) {
      const cells = Array(Math.min(64, n)).fill(0);
      for (const s of d[k]) { const at = typeof s === 'number' ? s : s?.at; if (cells[at] !== undefined) cells[at] = typeof s === 'number' ? 0.7 : s.hard ? 1 : s.chance ? 0.3 + 0.4 * s.chance / 100 : s.soft ? 0.4 : 0.7; }
      if (cells.some(Boolean)) row.push([title(k), cells]);
    }
    return row;
  };
  const beat = g.drums && typeof g.drums === 'object' ? steps(g.drums) : [];
  // (in six-eight and the like a beat is three steps, or as its meter says)
  const group = /^(6|9|12)\/8/.test(said(g.meter)) ? 6 : 4;
  if (beat.length) parts.push({ name: 'Beat', steps: { group, rows: beat } });
  (Array.isArray(g.drums?.then) ? g.drums.then : []).forEach((/** @type {any} */ d, /** @type {number} */ i, /** @type {any[]} */ l) => { const r = d && typeof d === 'object' ? steps(d) : []; if (r.length) parts.push({ name: l.length > 1 ? `Beat, then ${i + 1}` : 'Beat, then', steps: { group, rows: r } }); });

  const harmony = ['verse', 'chorus', 'bridge'].flatMap(k => g.harmony?.[k] ? several(g.harmony[k]).filter(l => l.length).map((l, i) => /** @type {[string, string[]]} */ ([i ? 'or' : title(k), l.map(chord)])) : []);
  if (harmony.length) parts.push({ name: g.harmony.voicing ? 'Harmony, in ' + said(g.harmony.voicing) : 'Harmony', grid: harmony });

  const players = [['Drums', g.drums, g.drums?.kit, g.beat?.style], ['Bass', g.bass, g.bass?.sound, g.bassline?.style], ['Chords', g.chords, g.chords?.sound, g.comping?.style], ['Lead', g.lead, g.lead?.sound, g.melody?.style], ['Counter', g.counter, g.counter?.sound, g.counter?.plays]]
    .filter(p => p[1] && p[1].plays !== false)
    .map(([n, p, sound, plays]) => [n, sound ? either(sound) : p.player ? calm(said(p.player)) : '', plays ? said(plays) : typeof p.plays === 'string' ? p.plays : '', p.level === undefined ? '' : (p.level > 0 ? '+' : '') + p.level, p.reverb === undefined ? '' : String(p.reverb)]);
  // (a column that no one has anything in is not there)
  const has = [0, 1, 2, 3, 4].filter(i => players.some(p => p[i]));
  if (players.length) parts.push({ name: 'Players', table: { names: has.map(i => ['Part', 'Sound', 'Plays', 'Level', 'Reverb'][i]), right: has.map(i => i > 2), rows: players.map(p => has.map(i => p[i])) } });

  const dials = Object.entries(g.dials || {}).filter(([, v]) => typeof v === 'number').map(([k, v]) => /** @type {[string, number, string]} */ ([title(k), Math.min(1, Math.max(0, /** @type {number} */ (v) / 100)), String(v)]));
  if (dials.length) parts.push({ name: 'Dials', bars: dials.sort((a, b) => b[1] - a[1]) });

  const m = g.melody || {}, tune = [];
  if (Array.isArray(m.range)) tune.push(['Range', m.range.join(' to ') + ' steps of the scale']);
  if (Array.isArray(m.notes)) tune.push(['Notes', m.notes.join(' to ') + ' in a phrase']);
  for (const [k, n] of [['held', 'Held'], ['rests', 'Rests'], ['leaps', 'Leaps'], ['offbeat', 'Off the beat'], ['triplets', 'Triplets']]) if (typeof m[k] === 'number') tune.push([n, m[k] + '%']);
  if (m.phrases) tune.push(['Phrases', either(m.phrases)]);
  if (g.feel?.swing) tune.push(['Swing', g.feel.swing + '%']);
  if (tune.length) parts.push({ name: 'Melody and feel', facts: tune });
  return { name: calm(g.name), ...(typeof g.about === 'string' ? { about: g.about } : {}), facts, parts };
}
