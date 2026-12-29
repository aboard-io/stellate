// @ts-check
// IS A THEME GOOD? It is tried on every kind of thing, at each depth, in each state and mode. Each answer says where, what was
// found, what was wanted and what to write in its place, for a person or a program. No page in it. MIT
import { FaultError as AtlasError, fault, words } from '../../../command-graph/faults.js';
import { PARTS } from '../core/look.js';
import { BLIND, apart, atLight, lab, ratio, seenBy } from './color.js';
import { NEED, STATE, compile } from './compile.js';
import { FILLS, faultsOf, themeOf } from './theme.js';

/** @typedef {import('./theme.js').Theme} Theme */
/** @typedef {import('./theme.js').Fault} Fault */
/** @typedef {import('./compile.js').Look} Look */
/** @typedef {import('../../../../../types/check.js').CheckPart} CheckPart */
/** @typedef {{ part: CheckPart, ok: boolean, tried: number, faults: Fault[] }} Part */

/** how far apart two kinds are, at least, in OKLab, where 0.02 is only just seen */
const APART = { all: 0.05, blind: 0.03 };
/** a phone, how wide a letter is at size 1, and how many letters of a heading are seen without a cut */
const PHONE = 390, LETTER = 0.58, NAME = 14;
/** a name and its sort @type {readonly (readonly [string, string])[]} */
const THINGS = [['folder', 'folder'], ['thing', 'leaf'], ['code', 'file'], ...Object.keys(PARTS).map(k => /** @type {const} */ ([k, 'part']))];
const FEELS = /** @type {const} */ (['chosen', 'pointed', 'lit', 'live', 'changed']);

/** @param {Theme | string} what a theme, or the name of one @param {{ only?: readonly CheckPart[] }} [o]
 * @returns {Promise<{ ok: boolean, parts: Part[] }>} */
async function check(what, o = {}) {
  const theme = typeof what === 'string' ? themeOf(what) : what;
  if (!theme || 'api' in theme && theme.api || 'regions' in theme && theme.regions) throw new AtlasError([fault('check.what', 'check()',
    typeof what === 'string' ? `"${what}"` : 'something else', 'a theme, or the name of one that was made',
    "check({ name: 'mine', color: { accent: '#1846c7' } })")]);
  /** @type {Part[]} */ const parts = [];
  const wants = (/** @type {CheckPart} */ part) => !o.only || o.only.includes(part);
  const put = (/** @type {CheckPart} */ part, /** @type {{ tried: number, faults: Fault[] }} */ q) => {
    if (wants(part)) parts.push({ part, ok: !q.faults.length, ...q });
  };
  const wrong = faultsOf(theme);
  put('shape', { tried: Object.keys(theme).length, faults: [...wrong, ...wrong.length ? [] : idle(theme)] });
  if (!wrong.length) {
    const light = compile(kind(theme), 'light'), looks = [light, compile(kind(theme), 'dark')];
    put('reading', reading(theme, looks));
    put('kinds', kinds(looks));
    put('targets', targets(light));
  } else if (o.only?.every(p => p !== 'shape')) parts.push({ part: 'shape', ok: false, tried: 1, faults: wrong });
  return { ok: parts.every(p => p.ok), parts };
}
/** (what refuses to be put right is still looked at) @param {Theme} t @returns {Theme} */
const kind = t => t.repair === 'reject' ? { ...t, repair: 'auto' } : t;

/** Rules that nothing is left of, since a later one always wins @param {Theme} theme */
function idle({ name, rules = [], modes = {} }) {
  /** @type {Fault[]} */ const out = [];
  /** @typedef {import('./theme.js').Rule} Rule */
  const flat = (/** @type {Rule['kind']} */ v) => [v].flat();
  const wider = (/** @type {Rule} */ a, /** @type {Rule} */ b) => (!a.kind || b.kind && flat(b.kind).every(k => flat(a.kind).includes(k)))
    && (a.depth == null || b.depth != null && String(a.depth) === String(b.depth)) && !a.where && (!a.state || a.state === b.state);
  rules.forEach((r, i) => {
    const by = rules.findIndex((q, j) => j > i && wider(q, r) && Object.keys(r.set).every(k => k in q.set));
    if (by > 0) out.push(fault('theme.idle', `${name} rules[${i}]`, `nothing of it is seen: rules[${by}] is later and sets the same`,
      'rules from the general to the special, since the last that fits wins', `put rules[${i}] after rules[${by}], or take it out`));
  });
  if (!modes.dark && !modes.light && name !== 'paper') out.push(fault('theme.dark', `${name} modes`, 'no dark mode',
    'colors for a dark window too', "modes: { dark: { color: { ground: '#14120e', surface: '#1d1a15', ink: '#f6f0e2' } } }"));
  return out;
}

/** Words and edges, on what is really under them @param {Theme} theme @param {Look[]} looks */
function reading(theme, looks) {
  /** @type {Fault[]} */ const faults = [];
  let tried = 0;
  looks = [...looks, compile(kind(theme), 'contrast')];
  for (const look of looks) {
    const need = NEED[look.mode];
    faults.push(...look.faults);
    for (const k of FILLS) {
      ++tried;
      const c = look.colors, got = ratio(c.on[k], c[k]);
      if (got < need.word) faults.push(fault('theme.contrast',
        look.name + ' ' + look.mode + ' on-' + k, got + ' to 1',
        need.word + ' to 1', 'choose another ' + k));
    }
    for (const [name, sort] of THINGS) for (const color of look.colors.series) for (const depth of [0, 1, 2, 4])
      for (const open of [0, 0.5, 1]) for (const state of [0, ...FEELS.map(s => STATE[s])]) {
        const r = look.row({ kind: name, sort, color, depth, open, state, layer: -1, heat: state === STATE.live ? 0.5 : 0 });
        for (const [what, ink, on, least] of /** @type {[string, string, string, number][]} */ ([
          ['name', r.ink, r.now, need.word], ['note', r.note, r.now, need.word], ['sign', r.sign, r.now, need.edge],
          ['page note', r.pageNote, r.paper, need.word], ['page sign', r.pageSign, r.paper, need.edge],
          ['words', r.pageInk, r.paper, need.word], ['edge', r.rim, r.paper, need.edge],
          ['frame', r.frame, look.colors.ground, need.edge]])) {
          ++tried;
          const got = ratio(ink, on);
          if (got < least && faults.length < 40) faults.push(fault('theme.contrast',
            `${look.name} ${look.mode} the ${what} of a ${name} at depth ${depth}`,
            `${ink} on ${on}, ${got.toFixed(2)} to 1`, `${least} to 1`, `another tint or fill in the rule for ${name}`));
        }
      }
  }
  return { tried, faults };
}

/** Kinds are told apart by a sign and a word, and their colors by everybody who sees colors in one of four ways
 * @param {Look[]} looks */
function kinds(looks) {
  /** @type {Fault[]} */ const faults = [];
  let tried = 0;
  /** @type {Map<string, string>} */ const said = new Map();
  for (const [name, [sign,, word]] of Object.entries(PARTS)) {
    const key = sign + ' ' + word;
    ++tried;
    if (!sign || !word || said.has(key)) faults.push(fault('theme.sign', name, `"${key}"`, 'a sign and a word that no other kind has',
      'give it a word of its own'));
    said.set(key, name);
  }
  for (const look of looks) {
    const { series } = look.colors;
    const near = (/** @type {string} */ a, /** @type {string} */ b) => {
      for (const how of /** @type {(import('./color.js').Blind | '')[]} */ (['', ...Object.keys(BLIND)])) {
        const d = how ? apart(seenBy(a, how), seenBy(b, how)) : apart(a, b), least = how ? APART.blind : APART.all;
        if (d < least) return { how, d, least };
      }
      return null;
    };
    series.forEach((b, j) => {
      for (const [i, a] of series.slice(0, j).entries()) {
        ++tried;
        const bad = near(a, b);
        if (!bad) continue;
        const from = lab(b)[0], steps = Array.from({ length: 60 }, (/** @type {undefined} */ _, k) => from + (k % 2 ? -1 : 1) * (k + 2) / 150);
        const free = steps.map(l => l > 0.05 && l < 0.97 ? atLight(b, l) : '').find(c => c
          && series.every((q, k) => k === j || !near(q, c)));
        faults.push(fault('theme.apart', `${look.name} ${look.mode} color.series[${j}]`,
          `"${b}" looks like series[${i}], "${a}", to ${bad.how ? 'somebody with ' + bad.how : 'everybody'}: ${
            bad.d.toFixed(3)} apart`, `${bad.least} apart, so that two kinds are not taken for one`,
          free ? `series[${j}]: '${free}'` : `another hue for series[${j}], or one color less`));
        break;
      }
    });
  }
  return { tried, faults };
}

/** Sizes that hold on a phone, and under a finger @param {Look} look */
function targets({ name, type, space, open, shape }) {
  /** @type {Fault[]} */ const faults = [];
  const room = PHONE - 2 * space.pad;
  /** @param {boolean} good @param {string} code @param {string} at @param {string} found @param {string} wanted
   * @param {string} repair */
  const ask = (good, code, at, found, wanted, repair) => {
    if (!good) faults.push(fault(code, `${name} ${at}`, found, wanted, repair));
  };
  const list = (/** @type {readonly number[]} */ sizes) => `[${sizes.join(', ')}]`;
  const largest = Math.floor(room / NAME / LETTER);
  ask(type.steps[5] <= largest, 'theme.phone', 'type.steps[5]', `${type.steps[5]} px`,
    `a name of ${NAME} letters on one line at ${PHONE} px`,
    `steps: ${list(type.steps.map(n => Math.min(n, largest)))}`);
  const up = [...type.steps].sort((a, b) => a - b);
  ask(String(up) === String(type.steps), 'theme.order', 'type.steps', String(type.steps),
    'sizes from small to large', `steps: ${list(up)}`);
  ask(new Set(type.steps).size === 6 && type.steps[4] >= 1.5 * type.steps[0], 'theme.levels', 'type.steps', String(type.steps),
    'six sizes, the fifth half as large again as the first, so that levels are seen', 'steps: [11, 12, 14, 17, 21, 26]');
  ask(space.target >= 44, 'theme.target', 'space.target', `${space.target} px`, '44 px or more for a finger', 'target: 44');
  ask(open.at <= room, 'theme.open', 'open.at', `${open.at} px`, `${room} or less, or nothing ever opens on a phone`, `at: ${Math.min(240, room)}`);
  ask(space.pad >= 6 || shape.corner < 8, 'theme.pad', 'space.pad', `${space.pad} px beside corners of ${shape.corner}`,
    'words that do not touch a corner', 'pad: 8');
  return { tried: 6, faults };
}

/** What a report says, as text @param {import('../../../../../types/check.js').Report} r */
const tell = r => r.parts.map(p => {
  const how = p.ok ? 'good' : p.faults.length + ' to put right';
  return [`${p.part.padEnd(8)}  ${how}, ${p.tried.toLocaleString('en')} tried`, ...p.faults.map(words)].join('\n');
}).join('\n');

export { check, tell };
