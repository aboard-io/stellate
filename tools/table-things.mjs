// The things that stand on the table (docs/TABLE-THINGS.md). Reads every ui/table/things/NAME/thing.spl and writes what the
// page and the engine know of them, one line a thing, in the order of their names:
//   ui/table/things.js  ui/locales/en/table-things.ftl  src/stellate88/table/Dials.h  src/stellate88/table/Kinds.h
//
//   node tools/table-things.mjs            write them
//   node tools/table-things.mjs --check    change nothing: put the five questions to every thing, and say what is missing
//   node tools/table-things.mjs --check fan
// When two people have each added a thing, take either side of a conflict in the generated files and run it again.
import { catalog, files as materialFiles } from './materials.mjs';
import gm from '../ui/os/doc/gm-table.js';
import { roomFiles, instruments, readParts, assembleRoom, header, lookSource, performance as perform } from './instrument.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const { materials: MATERIALS, walls: WALLS } = catalog(), FOLDER = path.join(root, 'ui/table/things'), WOOD = 'src/stellate88/table';
const CURVES = ['linear', 'exp', 'choice'], HANDLES = ['up', 'across'];
/** the solids a thing is made of for the others, and what is said of each (ui/table/solid.js) */
export const SOLIDS = { box: ['X', 'Y', 'LOW', 'W', 'D', 'H'], cylinder: ['X', 'Y', 'LOW', 'R', 'H'], sphere: ['X', 'Y', 'LOW', 'R'], capsule: ['X', 'Y', 'LOW', 'R', 'LONG'] };
/** what a thing may be made of (Materials.h, which tools/materials.mjs writes, and the few more in Matter.h) */
export const STUFFS = [...Object.keys(MATERIALS), ...[...fs.readFileSync(path.join(root, WOOD, 'Matter.h'), 'utf8')
  .matchAll(/^ {4}\{ ?"([A-Za-z]+)",/gm)].map(m => m[1])];
/** the most pegs one wheel holds (World.h's MOST_PINS) */
export const MOST_PINS = 48;
/** the kinds a thing can stand with on the shelf one adds from (page.json: shelf) */
export const KINDS = ['instruments', 'singers', 'synths', 'machines', 'tape', 'film', 'rooms'];
/** the folders of the library that a whole room to begin with can stand in (start.json: folder. ui/kit/shelf.js has their names) */
export const FOLDERS = ['first', 'bands', 'clockwork', 'tape', 'film', 'synths', 'quiet', 'disasters', 'how'];
export const QUESTIONS = ['knocked', 'blown', 'wet', 'tied', 'alone'];

/** one line of a declaration in words, and what stands in quotes whole */
const words = line => [...line.matchAll(/"([^"]*)"|(\S+)/g)].map(m => (m[1] ?? m[2]));

/** an upright pane in triangles: ['shard', x, y, low, w, d, h, and its corners, x and high, three of them] */
function shatter([, x, y, low, w, d, h], n, m) {
  let seed = 7; const r = (/** @type {number} */ v) => Math.round(v * 1e3) / 1e3, some = () => { seed = Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((seed ^ (seed >>> 13)) >>> 0) / 2 ** 32; };
  const at = Array.from({ length: m + 1 }, (_, j) => Array.from({ length: n + 1 }, (__, i) => { const u = 0.62 * (some() - 0.5), v = 0.62 * (some() - 0.5); return [r(x + w * ((i + (i && i < n ? u : 0)) / n - 0.5)), r(low + h * (j + (j && j < m ? v : 0)) / m)]; }));
  return at.slice(1).flatMap((up, j) => up.slice(1).flatMap((c, i) => { const a = at[j][i], b = at[j][i + 1], e = up[i]; return some() < 0.5 ? [[a, b, c], [a, c, e]] : [[a, b, e], [b, c, e]]; }))
    .map(t => { const X = t.map(p => p[0]), Z = t.map(p => p[1]), l = Math.min(...X), lo = Math.min(...Z); return ['shard', r((l + Math.max(...X)) / 2), y, lo, r(Math.max(...X) - l), d, r(Math.max(...Z) - lo), ...t.flat()]; });
}

/** thing.spl read: { thing, wrong: [what is the matter] } */
export function parse(text, name = '') {
  /** @type {number | undefined} */
  let nativeCount;
  const t = { nativeCount, id: '', v: 1, title: '', about: '', dials: [], groups: [], ins: [], outs: [], belt: false, prints: false,
    one: false, handles: [], presets: [], when: {}, main: '', native: '', price: null, size: null, grams: null, of: '', solids: [], stuffs: [], moves: [], bodies: [], gear: null, pins: false };
  const wrong = [], rests = {};
  const dial = (/** @type {string} */ id) => t.dials.find(d => d.id === id);
  text.split('\n').forEach((raw, n) => {
    const say = (/** @type {string} */ what) => wrong.push(`line ${n + 1}: ${what}`);
    const tag = /^#\s*@(title|about)\s+(.+)/.exec(raw);
    if (tag) { t[tag[1]] = tag[2].trim(); return; }
    const line = raw.trim();
    if (!line || line[0] === '#') return;
    const [w, ...a] = words(line), num = k => (Number.isFinite(+a[k]) && a[k] !== '' ? +a[k] : (say(`${w}: a number goes here`), 0));
    if (w === 'thing') { t.id = a[0]; t.v = +String(a[1] || 'v1').slice(1) || 1; }
    else if (w === 'knob') rests[a[0]] = num(2);
    else if (w === 'visual') t.nativeCount = t.dials.length;
    else if (w === 'native') t.native = a[0];
    else if (w === 'stands') t.size = [num(0), num(1), num(2)];
    else if (w === 'weighs') t.grams = num(0);
    else if (w === 'of') { t.of = a[0]; if (!STUFFS.includes(a[0])) say(`of what is one of ${STUFFS.join(', ')}`); }
    else if (w === 'body') { // body NAME: something of it that goes its own way, or that only its own bodies meet. Its parts come after it
      // breaks x|y|z: it can break, and its grain runs so. stands: and the thing stands on it (Bonds.h)
      const b = { name: a[0], parts: [], made: [], holds: [], grain: -1, solids: 0n, stands: a.at(-1) === 'stands' };
      if (!/^[a-z][a-z0-9_]*$/.test(a[0] || '')) say('body NAME, in small letters'); if (a[1] === 'breaks') b.grain = ['x', 'y', 'z'].indexOf(a[2]); if (a.length > 1 && b.grain < 0) say('body NAME [breaks x|y|z [stands]]: which way its grain runs'); t.bodies.push(b);
    } else if (w === 'hold') { // hold X Y LOW NEWTONS [NEWTONMETRES]: what the last body hangs from there, and stands. Without the last it is a hinge
      const b = t.bodies.at(-1); if (!b || b.grain < 0) { say('a hold is of a body that breaks: say body NAME breaks x first'); return; }
      b.holds.push([num(0), num(1), num(2), num(3), a[4] === undefined ? 0 : num(4)]);
    } else if (w === 'solid' || w === 'part') {
      const own = w === 'part' ? t.bodies.at(-1) : null, moves = a.at(-1) === 'moves' && !!a.pop(), cut = a.indexOf('cut') > 0 ? a.splice(a.indexOf('cut'), 3).slice(1).map(Number) : null, whose = a.at(-2) === 'piece' ? t.bodies.find(b => b.name === a.at(-1)) : null; if (whose) a.splice(-2); const falls = a.indexOf('shatter') > 0 ? a.splice(a.indexOf('shatter'), 3).slice(1).map(Number) : null; const made = a.indexOf('of', 1), of = made > 0 ? a.splice(made, 2)[1] : '';
      if (w === 'part' && !own) { say('a part is of a body: say body first'); return; }
      if (of && !STUFFS.includes(of)) say(`of what is one of ${STUFFS.join(', ')}`);
      if (own && a[0] === 'shard') { // shard X1 Z1 X2 Z2 X3 Z3 THICK: one of those, about its body's own middle
        const [x1, z1, x2, z2, x3, z3, d] = a.slice(1, 8).map(Number), X = [x1, x2, x3], Z = [z1, z2, z3]; if (!(d > 0) || ![...X, ...Z].every(Number.isFinite)) { say('part shard X Z X Z X Z THICK'); return; }
        own.parts.push(['shard', 0, 0, Math.min(...Z), Math.max(...X) - Math.min(...X), d, Math.max(...Z) - Math.min(...Z), x1, z1, x2, z2, x3, z3]); own.made.push(of); own.shaped = true; return;
      }
      const says = SOLIDS[a[0]], n = says?.length, ways = a[0] === 'box' ? ['turn', 'tip'] : a[0] === 'capsule' ? ['turn'] : [];
      if (!says) { say(`a solid is ${Object.keys(SOLIDS).join(', ')}`); return; }
      const rim = a.at(-1) === 'rim', q = [a[0], ...says.map((_, k) => num(k + 1))], more = a.slice(n + 1, rim ? -1 : undefined);
      for (let k = 0; k < more.length; k += 2) if (!ways.includes(more[k])) say(`solid ${a[0]} ${says.join(' ')}${ways.map(x => ` [${x} DEGREES]`).join('')}`); else q[n + 1 + ways.indexOf(more[k])] = num(n + 2 + k);
      for (let k = n + 1; k < q.length; ++k) q[k] ||= 0;
      if (own) { if (q.slice(4, n + 1).some(v => !(v > 0))) say('a part has some size'); if (rim) say('a part of a body stands at no rim');
        // cut N M: along its width into N, across its depth into M, for where it breaks
        if (falls) { // shatter N M: an upright pane, N along and M up, and each of those over a corner into two: 2 N M shards. No two are alike, and always the same ones
          if (a[0] !== 'box' || q[7] || q[8] || !(falls[0] >= 1 && falls[1] >= 1)) say('shatter N M is of a box that lies straight'); for (const p of shatter(q, falls[0], falls[1])) { own.parts.push(p); own.made.push(of); } own.shaped = true; return;
        }
        const [m, n_] = cut || [1, 1]; if (cut && (a[0] !== 'box' || q[7] || q[8] || !(m >= 1 && n_ >= 1))) say('cut N M is of a box that lies straight'); const r = (/** @type {number} */ v) => Math.round(v * 1e3) / 1e3;
        for (let j = 0; j < n_; ++j) for (let i = 0; i < m; ++i) { const p = q.slice(); if (cut) { p[1] = r(q[1] + q[4] * ((i + 0.5) / m - 0.5)); p[2] = r(q[2] + q[5] * ((j + 0.5) / n_ - 0.5)); p[4] = r(q[4] / m); p[5] = r(q[5] / n_); } own.parts.push(p); own.made.push(of); own.shaped = true; }
        return; }
      if (whose) { if (!whose.shaped) { whose.parts.push(q); whose.made.push(of); } /* (or it has its own parts, and then they say what falls) */ whose.solids |= 1n << BigInt(t.solids.length); if (whose.grain < 0) say('a piece is of a body that breaks'); }
      t.stuffs.push(of); if (moves) t.moves.push(t.stuffs.length - 1); // (it is no solid of the engine's: the thing leads a body there, Bodies::faces)
      if (q[3] < 0) say('a solid stands on the table, not in it'); if (q.slice(4, n + 1).some(v => !(v > 0))) say('a solid has some size');
      if (rim) { if (!t.gear) say('a solid stands at the rim of a gear: say gear first'); (t.gear?.rim || []).push(t.solids.length); }
      t.solids.push(q);
    } else if (w === 'price') t.price = num(0);
    else if (w === 'control') {
      if (!CURVES.includes(a[2])) say(`${a[0]}: a control is ${CURVES.join(', ')}`);
      t.dials.push({ id: a[0], name: a[1], curve: a[2], lo: num(3), hi: num(4), unit: a[5] || '', hint: a[6] || '' });
    } else if (w === 'switch') t.dials.push({ id: a[0], name: a[1], curve: 'switch', lo: 0, hi: 1, unit: '', hint: a[2] || '' });
    else if (w === 'mark') { const d = dial(a[0]); if (d) (d.marks ||= []).push([num(1), a[2]]); else say(`mark: there is no ${a[0]}`); }
    else if (w === 'main') { t.main = a[0]; if (a.length > 1) t.mod = a.slice(1); }
    else if (w === 'group') t.groups.push([a[0], a.slice(1)]);
    else if (w === 'in' || w === 'out') t[w + 's'].push(a[0]);
    else if (w === 'belt') { t.belt = [num(0), num(1), num(2), num(3)]; if (!(t.belt[3] > 0)) say('belt X Y HIGH R: where the wheel is that it goes round'); }
    else if (w === 'gear') { // gear HOW-MANY STEP HIGH [drives | alone]: a toothed wheel lying flat about its middle, of so many steps (a number, or the control that says) of so many cm. alone: when nothing turns it, it goes by itself
      const n = Number.isFinite(+a[0]) ? +a[0] : a[0]; t.gear = { steps: n, step: num(1), high: num(2), drives: a.includes('drives'), alone: a.includes('alone'), reach: a.includes('reach') ? +a[a.indexOf('reach') + 1] : 9.2, rim: [], arbors: [] };
      if (!(t.gear.step > 0) || !(t.gear.high > 0)) say('gear STEPS CENTIMETRES HIGH [drives] [reach CENTIMETRES]');
    } else if (w === 'arbor') { // arbor X Y RATIO: its teeth are not about its middle but here, and go by RATIO as far. As many as it has
      if (!t.gear || !(num(2) > 0)) say('arbor X Y RATIO, after gear'); else t.gear.arbors.push([num(0), num(1), num(2)]);
    } else if (w === 'lever') { t.lever = num(0); if (!(t.lever > 0) || !t.gear) say('lever CENTIMETRES, after gear: how far beyond its rim the end is that pushes');
    } else if (w === 'pins') { // pins [STEP:HIGH ...]: it holds pegs, and how they stand in a new one
      t.pins = true; if (a.length) t.pegs = a.map(q => q.split(':').map(Number)); if (t.pegs?.some(q => q.length !== 2 || q.some(v => !Number.isFinite(v)))) say('pins STEP:HIGH STEP:HIGH ...');
    }
    else if (w === 'faces') t.faces = num(0); // faces DEGREES: how it is turned when it is put there
    else if (w === 'strings') t.strings = [num(0), num(1)]; // strings LOWEST HIGHEST: a finger plucks them and rests on them, one to a key (look.js's `touch` finds which)
    else if (w === 'lays') t.lays = a; // lays THIS THAT ...: what one may lay on it, in the engine's order (Put::lies)
    else if (w === 'takes') { // takes WHAT "Name" LO HI "unit" "hint": what can be put in, on or through it, and how much of it there can be. In the engine's order too
      (t.takes ||= []).push({ what: a[0], name: a[1], lo: num(2), hi: num(3), unit: a[4] || '', hint: a[5] || '' }); (t.lays ||= []).push(a[0]);
      if (!a[1] || !(num(3) > num(2)) || num(3) > 127) say('takes WHAT "Name" LO HI "unit" "hint", HI 127 at the most');
    }
    else if (w === 'made') { // made PART "Name" HOW-MANY USUAL OTHER ...: a part that can be of another material (ui/table/materials.json), and how many there are of it, each for itself. In the engine's order (Put::of)
      (t.made ||= []).push({ part: a[0], name: a[1], many: num(2), of: a.slice(3) }); if (!a[1] || !(num(2) >= 1) || a.length < 5) say('made PART "Name" HOW-MANY USUAL OTHER ...');
      for (const m of a.slice(3)) if (!MATERIALS[m]) say(`made ${a[0]}: there is no material ${m}`);
    }
    else if (w === 'roll') t.roll = true; // it plays a roll of paper by itself (Put::roll)
    else if (w === 'wears') t.wears = true; // it can be ruined and mended (Put::worn)
    else if (w === 'prints') t.prints = true;
    else if (w === 'only') t.one = true;
    else if (w === 'handle') { t.handles.push([a[0], a[1]]); if (!HANDLES.includes(a[1])) say(`a handle is ${HANDLES.join(', ')}`); }
    else if (w === 'preset') { const set = {}; for (let k = 1; k + 1 < a.length; k += 2) set[a[k]] = num(k + 1); t.presets.push([a[0], set]); }
    else if (w === 'when') t.when[a[0]] = a[1] || '';
    else say(`there is no such word as ${w}`);
  });
  for (const d of t.dials) { if (d.id in rests) d.rest = rests[d.id]; else wrong.push(`${d.id} has no knob line to say where it rests`); }
  if (t.gear && typeof t.gear.steps === 'string') { const d = dial(t.gear.steps); if (!d || d.curve !== 'choice') wrong.push(`the gear's steps are ${t.gear.steps}, which is no choice of whole numbers`); }
  if (t.pins && !t.gear) wrong.push('pegs stand on a gear, and it has none');
  for (const id of Object.keys(rests)) if (!dial(id)) wrong.push(`the knob ${id} has no control`);
  for (const b of t.bodies) { if (!b.parts.length) wrong.push(`the body ${b.name} has no part`); if (b.grain >= 0 && b.parts.length > 24) wrong.push(`the body ${b.name} is cut into more than 24 parts`); }
  if (name && t.id !== name) wrong.push(`it calls itself ${t.id} in the folder ${name}`);
  return { thing: t, wrong };
}

const read = p => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null);
const gmRoom = JSON.parse(read(path.join(root, 'ui/table/gm-room.json'))).things;
export const names = () => fs.readdirSync(FOLDER).filter(n => fs.existsSync(path.join(FOLDER, n, 'thing.spl'))).sort();
export const load = name => {
  const source = id => read(path.join(FOLDER, id, 'thing.spl'));
  let text = source(name), spec;
  text = text.replace(/^  instrument ([a-z0-9-]+)$/m, (_, id) => {
    spec = assembleRoom(readParts(id));
    return spec.spl;
  });
  const parent = /^  like ([a-z-]+)$/m.exec(text);
  if (parent) {
    const declaration = source(parent[1])?.split(/^  instrument [a-z0-9-]+$/m)[1];
    if (!declaration) throw Error('Expected an instrument in ' + parent[1]);
    // Keep dial indices stable when overriding a control.
    const inherited = declaration.replace(/^  control (\w+) .*$/gm, (row, key) => {
      const local = new RegExp('^  control ' + key + ' .*$', 'm').exec(text);
      if (!local) return row;
      text = text.replace(local[0], '');
      return local[0];
    });
    text = text.replace(parent[0], inherited);
  }
  const q = parse(text, name);
  if (spec) {
    q.mouth = spec.mouth || (spec.stand && { at: spec.outlets[0], r: 3 });
    q.instrument = spec;
    if (spec.stand) q.thing.holder = spec.holder;
    if (spec.voices && !spec.stroke) {
      q.thing.keys = true;
      const active = perform(spec, 64).patch.ops.filter(o => o.type !== 'OFF' && o.level > 0);
      // A layered preset can own its GM program, never a single layer's fallback.
      if (active.length === 1 && spec.type !== 'BUILT' && spec.type !== 'NET' &&
        (spec.name === name || spec.type === 'WILD'))
        q.thing.sounds = active[0].type + ':' + active[0].wave;
      const program = gm.entries.find(e => gmRoom[e.prog] === name &&
        e.modelPreset?.toLowerCase() === spec.name.replaceAll('-', ' ') + ', model');
      if (program) q.thing.gm = [program.prog, active.map(o => o.type + ':' + o.wave).join('+')];
    }
    q.thing.wear = spec.voices ? { joint: { slot: 2 }, fray: { indexed: spec.voices.length, depth: 50 } } : spec.wear;
  }
  try { const near = JSON.parse(read(path.join(FOLDER, name, 'page.json')) || '{}').near; if (near) q.thing.near = near; } catch { /* (check says that it does not read) */ }
  try { const shelf = JSON.parse(read(path.join(FOLDER, name, 'page.json')) || '{}').shelf; if (shelf) q.thing.shelf = shelf; } catch { /* (the same) */ }
  try { const sounds = JSON.parse(read(path.join(FOLDER, name, 'page.json')) || '{}').sounds; if (sounds) q.mouth = sounds; } catch { /* (the same) */ }
  if (spec?.stand) {
    const { centre, span } = spec.stand;
    q.thing.near = { ...q.thing.near, at: centre, wide: span[0]+12, high: span[1]+12,
      from: q.thing.near?.from ?? 12, down: q.thing.near?.down ?? 10 };
  }
  return q;
};
/** what is wrong with a near view, in words: { at: [x, HIGH, z], wide, high, from, down, phone: { the same, where a narrow screen wants another } } */
const nearly = n => {
  const all = (q, some) => ['wide', 'high'].every(k => (some && q[k] == null) || q[k] > 0) && ((some && !q.at) || (Array.isArray(q.at) && q.at.length === 3 && q.at.every(Number.isFinite))) && ['from', 'down'].every(k => q[k] == null || Number.isFinite(q[k]));
  return all(n) && (!n.phone || all(n.phone, true)) ? '' : 'near is { "at": [x, HIGH, z], "wide": cm, "high": cm }, and if you like "from" and "down", in degrees, and "phone" with what differs there';
};
/** what is wrong with where it sounds from, in words: { at: [x, HIGH, z], r: cm, way: [x, HIGH, z], wide: degrees } */
const loudly = s => {
  const three = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
  return three(s.at) && (s.span == null || Number.isFinite(s.span) && s.span > 0) && s.r > 0 && (s.wide == null && s.way == null || s.wide > 0 && s.wide <= 180 && three(s.way) && Math.hypot(...s.way) > 0) ? '' : 'sounds is { "at": [x, HIGH, z], "r": cm }, and if it points somewhere "way": [x, HIGH, z] and "wide": degrees';
};
const upper = (/** @type {string} */ s) => s.split(/[-_]/).map(w => (w[0] || '').toUpperCase() + w.slice(1)).join('');
const cId = (/** @type {string} */ s) => s.replace(/-/g, '_');
const js = (/** @type {unknown} */ s) => JSON.stringify(s);

/** what is wrong with one thing, in sentences */
export function check(name) {
  const here = f => path.join(FOLDER, name, f), { thing: t, wrong } = load(name), say = w => wrong.push(w);
  const dial = id => t.dials.some(d => d.id === id), others = names().filter(n => n !== name);
  // ---- the five questions
  for (const q of QUESTIONS) if (!t.when[q]) say(`it does not say what happens when it is ${q === 'blown' ? 'blown on' : q === 'tied' ? 'tied to something' : q === 'alone' ? 'left alone' : q}. "Nothing." is an answer`);
  for (const q of Object.keys(t.when)) if (!QUESTIONS.includes(q)) say(`nobody asks what happens when it is ${q}`);
  // ---- what it is
  if (!/^[a-z][a-z0-9-]*$/.test(t.id)) say('its name is small letters');
  if (!t.title) say('it has no @title'); if (!t.about) say('it has no @about'); else if (t.about.length > 130) say('its @about is one short sentence');
  if (!t.size) say('it does not say how large it stands (stands W D H, in centimetres)');
  if (t.grams == null) say('it does not say what it weighs (weighs GRAMS)');
  if (!t.solids.length && !t.gear) say(`it does not say how it is solid (solid ${Object.keys(SOLIDS).join(' | ')} ..., in centimetres): the others would go through it`);
  if (t.price == null) say('it does not say its price (price PERCENT of one core)');
  if ((t.nativeCount ?? t.dials.length) > 24) say('it has more than 24 dials'); if (t.ins.length > 4 || t.outs.length > 4) say('it has more than four ends that go in or come out');
  for (const d of t.dials) {
    if (!d.hint) say(`${d.id} has no hint`);
    if (d.curve === 'exp' && !(d.lo > 0)) say(`${d.id}: an exp control begins above 0`);
    if (!t.groups.some(([, l]) => l.includes(d.id))) say(`${d.id} is in no group`);
  }
  for (const [g, l] of t.groups) for (const id of l) if (!dial(id)) say(`the group ${g} names ${id}, which there is not`);
  for (const [p, set] of t.presets) for (const id of Object.keys(set)) if (!dial(id)) say(`the preset ${p} sets ${id}, which there is not`);
  for (const [id] of t.handles) if (!dial(id)) say(`a handle moves ${id}, which there is not`);
  for (const id of t.mod || []) if (!dial(id)) say('no dial to modulate: ' + id);
  if (t.dials.length && !dial(t.main)) say('it has no main dial');
  // ---- its picture
  const look = read(here('look.js'));
  if (!look) say('it has no look.js');
  else {
    if (!look.includes(`S88TableLook('${name}'`)) say(`look.js does not call S88TableLook('${name}', ...)`);
    for (const bad of ['document', 'fetch(', 'addEventListener', 'getContext', 'S88C', 'Math.random', 'Date.now']) if (look.includes(bad)) say(`look.js uses ${bad}: it draws from what it is given, and nothing else`);
    for (const o of others) if (look.includes(`things/${o}`)) say(`look.js reaches into ${o}`);
  }
  // ---- its record
  const text = read(here('page.json')); let page = null;
  try { page = text && JSON.parse(text); } catch (e) { say('page.json does not read: ' + e.message); }
  if (!text) say('it has no page.json');
  if (page) {
    if (page.id !== 'table/' + name) say(`page.json's id is not table/${name}`);
    if (!page.sentence) say('page.json has no sentence');
    if (!KINDS.includes(page.shelf)) say(`page.json says its shelf: ${KINDS.join(', ')}`);
    if (page.near && nearly(page.near)) say('page.json: ' + nearly(page.near));
    if (page.sounds && loudly(page.sounds)) say('page.json: ' + loudly(page.sounds));
    if (!page.plain) {
      for (const k of ['chain', 'play', 'question', 'defines', 'strange', 'relatives']) if (!page[k]) say(`page.json has no ${k}`);
      if ((page.defines || []).length !== 3) say('page.json says three things that define it');
      for (const d of page.defines || []) for (const k of t.dials.length ? ['what', 'listen', 'remove', 'then', 'measure'] : ['what', 'listen']) if (!d[k]) say(`page.json: ${d.what || 'one'} has no ${k}`); else if (k === 'remove' && !dial(d.remove.set)) say(`page.json: ${d.what} removes ${d.remove.set}, which there is not`);
      for (const s of page.strange || []) if (!t.presets.some(([p]) => p === s.name)) say(`page.json: ${s.name} is no preset of it`);
    }
  }
  // ---- a whole table to start from, if it brings one
  const tables = ['start.json', ...more(name)].map(f => read(here(f))).filter(Boolean);
  for (const table of tables) try { const q = JSON.parse(table), all = names(); if (!q.id || !q.name) say('start.json has an id and a name'); if (!FOLDERS.includes(q.folder)) say(`start.json says its folder: ${FOLDERS.join(', ')}`); for (const x of q.things || []) if (!all.includes(x.kind)) say(`start.json puts ${x.kind} on the table, which there is not`); if (!(q.things || []).some(x => x.kind === name)) say(`start.json has no ${name} in it`); if (tied(q) !== !!q.cord) say(`${q.id}: ${q.cord ? 'says why it has a cord to the way out, and has none' : 'has a cord to the way out, so no microphone hears it. Untie it, or say why in "cord"'}`); } catch (e) { say('start.json does not read: ' + e.message); }
  // ---- its half of the engine
  if (t.native) {
    const file = `${WOOD}/${upper(t.native)}.h`, c = read(path.join(root, file));
    if (!c) say(`there is no ${file}`);
    else {
      if (!/^\/\/.*\n(\/\/.*\n)*/.exec(c)?.[0].includes('SPL')) say(`${file} does not begin by saying why it is not in SPL`);
      if (t.prints !== /\bw\.hit\(/.test(c)) say(t.prints ? `it says prints, and ${file} never calls hit()` : `${file} calls hit(), and thing.spl does not say prints`);
      for (const m of c.matchAll(/#include "([^"]+)"/g)) if (!/^(PartsPlayer\.h|World\.h|Materials\.h|Thing\.h|Dials\.h|Board\.h|Pins\.h|Beaten\.h|Played\.h|Blown\.h|Rung\.h|Tubes\.h|Wires\.h|ClavStrings\.h|Strung\.h|Broken\.h|Press\.h|PianoScale\.h|Keybed\.h|Fingering\.h|PianoLife\.h|PianoBlow\.h|Machine\.h|Loudspeaker\.h|Rough\.h|Player\.h|SingingBody\.h|Bodies\.h|Matter\.h|Under\.h|Swing\.h|\.\.\/)/.test(m[1])) say(`${file} includes ${m[1]}: a thing knows the table and no other thing`);
      for (const bad of ['rand(', 'std::random', 'time(', 'steady_clock']) if (new RegExp('\\b' + bad.replace('(', '\\(')).test(c)) say(`${file} uses ${bad}: chance comes from World::dice, so a take is the same twice`);
    }
  }
  if (!page?.plain && !fs.existsSync(path.join(root, `tests/table/${name}.test.mjs`))) say(`there is no tests/table/${name}.test.mjs`);
  return wrong;
}

/** Human words go to Fluent. The song, commands and presets keep their keys. */
function wordsForTable(things, starts, way) {
  const lines = ['# Written by tools/table-things.mjs from thing.spl and start.json.'];
  const hints = new Map();
  const twoWays = /\b(?:notes?|keys?|bars?|voices?|tracks?|scales?|parts?|rests?|takes?|heads?|pads?)\b/i;
  const clear = /\d|\btakes? (?:it|one|away|back|out|off|from|the)\b/i;
  const word = (/** @type {string} */ id, /** @type {string} */ text, note = '') => {
    if (!text) return '';
    const key = 'tablething-' + id;
    if (/^camera-(dial|group)-/.test(id) || key.endsWith('-hint') || key.includes('-when-')) hints.set(key, text); // English waits here, see tools/l10n-build.mjs
    const plain = String(text).trim();
    if (note && twoWays.test(plain) && !clear.test(plain) && plain.split(/\s+/).length <= 2) {
      lines.push('# ' + note.replace(/\s+/g, ' ').trim());
    }
    lines.push(key + ' = ' + text);
    return '@' + key;
  };
  for (const t of things) {
    const rawTitle = t.title, rawAbout = t.about || '';
    lines.push('', '# ' + rawTitle);
    const say = (/** @type {string} */ field, /** @type {string} */ text, note = '') => word(t.id + '-' + field, text, note);
    t.title = say('title', t.title, rawAbout);
    t.about = say('about', t.about);
    for (const key of QUESTIONS) t.when[key] = say('when-' + key, t.when[key]);
    for (const list of ['ins', 'outs']) t[list] = t[list].map((v, i) => say(list + '-' + i, v, `${rawTitle}: ${list === 'outs' ? 'sound output' : 'input'} (${rawAbout || v})`));
    for (const [i, group] of t.groups.entries()) group[0] = say('group-' + i, group[0], `${rawTitle}: control group (${rawAbout || group[0]})`);
    for (const [i, preset] of t.presets.entries()) preset.push(say('preset-' + i, preset[0], `${rawTitle}: preset name`));
    for (const q of t.takes || []) {
      const qNote = `${rawTitle}: ${q.hint || q.name}`;
      for (const key of ['name', 'unit', 'hint']) q[key] = say('takes-' + q.what + '-' + key, q[key], key === 'hint' ? '' : qNote);
    }
    for (const q of t.made || []) q.name = say('made-' + q.part.toLowerCase(), q.name, `${rawTitle}: physical ${q.part.toLowerCase()} material`);
    for (const d of t.dials) {
      const base = 'dial-' + d.id.toLowerCase() + '-';
      const dNote = `${rawTitle} — ${d.name}${d.hint ? ': ' + d.hint : ''}`;
      for (const key of ['name', 'unit', 'hint']) d[key] = say(base + key, d[key], key === 'hint' ? '' : dNote);
      for (const [i, mark] of (d.marks || []).entries()) mark[1] = say(base + 'mark-' + i, mark[1], `${dNote} (setting option)`);
    }
  }
  lines.push('', '# Whole tables');
  for (const p of starts) p.name = word('start-' + p.id, p.name);
  const row = ({ stuffs: _s, moves: _m, of: _, bodies, ...t }) => '  ' + js(bodies?.length ? { ...t, bodies: bodies.map(b => [b.name, ...b.parts]), ...(bodies.some(b => b.grain >= 0) ? { breaks: true } : {}) } : t).replace(/"@(tablething-[a-z0-9_-]+)"/g, (_, id) =>
    hints.has(id) ? `hint('${id}',${js(hints.get(id))})` : `msg('${id}')`) + ',';
  const data = way + `(function () {
'use strict';
const root = typeof window !== 'undefined' ? window : globalThis;
const msg = root.S88L10n?.t || (id => id);
const hint = root.S88L10n?.fromSource || ((_id, text) => text);
const table = root.S88L10n?.table || (make => make());
root.S88RoomFinishes = ${JSON.stringify(WALLS)};
root.S88TableThings = table(() => [
${things.map(row).join('\n')}
]);
root.S88TableStarts = table(() => [
${starts.map(row).join('\n')}
]);
})();
`;
  return { 'ui/table/things.js': data, 'ui/locales/en/table-things.ftl': lines.join('\n') + '\n' };
}

/** the starts with several players in a room: ui/table/bands/NAME.json. Theirs is no one thing's */
const BANDS = () => { const at = path.join(root, 'ui/table/bands'); return fs.existsSync(at) ? fs.readdirSync(at).filter(f => f.endsWith('.json')).sort().map(f => JSON.parse(read(path.join(at, f)))) : []; };
/** has a start a cord to the way out? What is tied has left the air: moving a microphone changes nothing */
const tied = s => (s.strings || []).some(q => !q[5] && (s.things || []).some(t => t.slot === q[2] && t.kind === 'out'));
/** the tables it brings beside its first: start-NAME.json */
const more = n => fs.readdirSync(path.join(FOLDER, n)).filter(f => /^start-.+\.json$/.test(f)).sort();
/** The files, as they should be. */
export function written() {
  const all = names().map(load), list = all.map(q => q.thing), mouths = new Map(all.map(q => [q.thing, q.mouth])), WAY = '// written by tools/table-things.mjs from ui/table/things/*/thing.spl. Change those, and run it again\n';
  // A frame has no bonds to solve after the main joints have failed.
  // Keep the lowest shoe on the parent. Use the actual rails and tubes,
  // replacing a drum's hollow envelope by staves, not a solid wood plug.
  for (const t of list) {
    if (t.holder || !t.solids.length || t.bodies.some(b => b.stands)) continue;
    const loose = t.solids.map((q, i) => ({ q, i, of: t.stuffs[i] || t.of || 'beech' }))
      .filter(({ i }) => !t.moves.includes(i) && !t.bodies.some(b => b.solids >> BigInt(i) & 1n));
    const top = ([type, , , z, r, d, h]) => z + (type === 'box' ? h : type === 'cylinder' ? d : 2 * r);
    loose.sort((a, b) => top(a.q) - top(b.q));
    if (!loose.length) continue;
    if (loose.length === 1 && t.solids.length === 1) {
      // A single cabinet or column shears at the two cross rails.
      // The bottom third stays on the parent, with its own collision face.
      const { q, i, of } = loose[0], h = q[0] === 'box' ? 6 : 5;
      if (!['box', 'cylinder'].includes(q[0])) continue;
      loose.length = 0;
      for (let part = 0; part < 3; ++part) {
        const section = q.slice();
        section[h] /= 3;
        section[3] += part * section[h];
        loose.push({ q: section, i, of });
      }
      t.bodies.push({ name: 'footing', parts: [loose[0].q], made: [of], holds: [], grain: -1, solids: 0n, stands: false });
    }
    if (loose.length === 1 && all.some(q => q.thing === t && q.instrument))
      t.shoe = [loose[0].q, loose[0].of];
    if (loose.length < 2) continue;
    const shoe = loose.shift();
    // Leave one low member on the frame. The other members become
    // separately supported, in the same axes as the original solids.
    const sections = [];
    for (const { q, i, of } of loose) {
      const [type, x, y, z, r, h] = q;
      const add = shape => sections.push({ shape, i, of });
      if (type === 'cylinder' && r > 8 && h > 6) {
        const wall = of === 'springSteel' ? .8 : 1;
        for (let j = 0; j < 8; ++j) {
          const a = j * Math.PI / 4, R = r * .92;
          add(['box', x + R * Math.cos(a), y + R * Math.sin(a), z, wall, .73 * r, h, j * 45]);
        }
      } else add(q);
    }
    for (let j = 0; j < sections.length;) {
      let end = Math.min(j + 24, sections.length);
      while (sections[end]?.i === sections[end - 1].i) --end;
      const row = sections.slice(j, end);
      t.bodies.push({ name: 'wreck' + j, parts: row.map(p => p.shape), made: row.map(p => p.of),
        holds: [], grain: 0, solids: row.reduce((m, p) => m | 1n << BigInt(p.i), 0n), stands: false });
      j = end;
    }
    t.shoe = [shoe.q, shoe.of];
    t.finishes = sections.map(p => p.of);
  }
  const starts = names().flatMap(n => [read(path.join(FOLDER, n, 'start.json')), ...more(n).map(f => read(path.join(FOLDER, n, f)))]).filter(Boolean).map(s => JSON.parse(s)).concat(BANDS()).map(({ cord: _why, ...s }) => s);
  // Solo starts describe a close pair in the original instrument frame.
  for (const start of starts) if (start.things?.length === 1 && start.mics) {
    const [t] = start.things, holder = list.find(k => k.id === t.kind)?.holder;
    if (!holder) continue;
    const [x,z,h] = holder.shift, a = (t.turn || 0)*Math.PI/180;
    start.mics = start.mics.map(([u,v,w]) => [u+x*Math.cos(a)-z*Math.sin(a),
      v+x*Math.sin(a)+z*Math.cos(a), Math.min(220,w+h)].map(n => Math.round(n*10)/10));
  }
  const f = v => { const s = String(v); return /[.e]/.test(s) ? s + 'f' : s + '.f'; };
  // The trailing visual controls belong to the song and the look alone.
  const visual = new Map();
  for (const t of list) if (t.nativeCount != null) visual.set(t, t.dials.splice(t.nativeCount));
  const own = list.filter(t => t.dials.length);
  const dials = WAY + `#pragma once\n#include "Thing.h"\n\nnamespace s88 {\nnamespace tabletop {\nnamespace dials {\n` + own.map(t => `struct ${cId(t.id)} {\n    enum { ${t.dials.map(d => d.id).join(', ')} };\n    static constexpr Dial LIST[] = {\n${t.dials.map(d => `        { "${d.id}", ${d.curve.toUpperCase()}, ${f(d.lo)}, ${f(d.hi)}, ${f(d.rest)} },`).join('\n')}\n    };\n};\n`).join('') + '} // namespace dials\n} // namespace tabletop\n} // namespace s88\n';
  const solid = ([shape, ...values]) => {
    if (shape === 'capsule') values.splice(5, 0, 0); // no height before turn
    return `Solid::${shape.toUpperCase()}, ${values.map(f).join(', ')}`;
  };
  const weights = new Map(all.map(q => [q.thing, q.instrument?.masses]));
  const shape = (t,q) => {
    const mass = weights.get(t)?.[t.solids.indexOf(q)];
    return mass ? `Solid{ ${solid(q)} }.weighed(${f(mass)})` : `{ ${solid(q)} }`;
  };
  const parts = t => t.solids.map(q => `    ${shape(t,q)},`);
  const of = (t, one) => `Of::${(one || t.of || 'beech').replace(/[A-Z]/g, c => '_' + c).toUpperCase()}`;
  const shifts = t => t.solids.reduce((n, _, i) => n | (t.gear?.rim.includes(i) ? 1 << i : 0), 0);
  const gears = t => { const g = t.gear, at = g && typeof g.steps === 'string' ? t.dials.findIndex(d => d.id === g.steps) : -1; return g ? `, { ${f(g.step)}, ${f(g.high)}, ${at < 0 ? f(g.steps) : '0.f'}, ${at}, ${shifts(t)}u, ${g.drives}, ${t.pins}, ${f(g.reach)} }` : ''; };
  const mouth = t => { const m = mouths.get(t); if (!m) return ''; const [x, h, z] = m.way || [1, 0, 0], l = Math.hypot(x, h, z); return `${t.gear ? '' : ', {}'}, { true, { ${[m.at[0], m.at[2], m.at[1]].map(f).join(', ')} }, { ${[x / l, z / l, h / l].map(v => f(+v.toFixed(5))).join(', ')} }, ${f(m.r)}, ${f(m.wide || 0)}${m.span ? ', ' + f(m.span) : ''} }`; };
  // Static supports only need dynamics once a throw or a fall releases them.
  const goes = t => t.bodies.some(b => b.name !== 'footing' && b.name !== 'holder' && !b.name.startsWith('wreck')) || !!t.native && /\bbodies\b|\bletGo\(|"Swing\.h"/.test(read(path.join(root, WOOD, `${upper(t.native)}.h`)) || ''); // (it has bodies of its own, or puts some there)
  const shapes = list.map(t => [
    `inline const Of ${cId(t.id)}_of[] = { ${[...t.stuffs, ''].map(q => of(t, q)).join(', ')} };`,
    `inline const Solid ${cId(t.id)}_parts[] = {`, ...(t.solids.length ? parts(t) : ['    { Solid::BOX, 0.f, 0.f, 0.f, 0.01f, 0.01f, 0.01f },']), '};',
  ].join('\n')).join('\n');
  const templates = new Map(all.filter(q => q.instrument)
    .map(q => [q.thing, upper(q.thing.id) + 'Parts']));
  const player = t => upper(t.native) + (templates.has(t) ? '<parts::' + templates.get(t) + '>' : '');
  // Players carry their operator buffers inline, including any layered
  // voices. Graph models (NET) also allocate a small pool on provision.
  const large = new Set(['piano', 'automaton', 'harp', 'geneva']);
  const reserve = new Map(all.filter(q => q.thing.native && !large.has(q.thing.id))
    .map(({ thing:t, instrument:s }) => [t, s && s.type === 'NET'
      ? '(sizeof(' + player(t) + ') + 1023) / 1024 + 1120'
      : s && s.type === 'BUILT'
        ? '(sizeof(' + player(t) + ') + 1023) / 1024 + 560'
        : '(sizeof(' + player(t) + ') + 1023) / 1024 + 32']));
  const make = t => t.native ? '[]() -> Thing* { return new ' + player(t) + '(); }' : 'nullptr';
  const kinds = WAY + `#pragma once\n#include "Forms.h"\n#include "World.h"\n${[...templates.values()].map(n => '#include "' + n + '.h"\n').join('')}${[...new Set(list.map(t => t.native).filter(Boolean))].map(name => `#include "${upper(name)}.h"\n`).join('')}\nnamespace s88 {\nnamespace tabletop {\nconstexpr int KINDS = ${list.length};\ninline const Kind KIND[KINDS] = {\n`
    + list.map(t => `    { "${t.id}", ${t.dials.length ? `dials::${cId(t.id)}::LIST` : 'nullptr'}, ${t.dials.length}, ${t.size.map(f).join(', ')}, ${f(t.grams)}, ${t.ins.length}, ${t.outs.length},\n      ${cId(t.id)}_parts, ${t.solids.length}, ${make(t)}${gears(t) || ', {}'}${mouth(t).replace(/^, \{\}/, '') || ', {}'},\n      ${cId(t.id)}_of, ${t.bodies.length ? `forms::${cId(t.id)}::LIST` : 'nullptr'}, ${t.bodies.length}, ${goes(t)}, ${!!t.wears}${t.moves.length ? `, 0x${t.moves.reduce((n, i) => n | 1n << BigInt(i), 0n).toString(16)}ull` : reserve.has(t) ? ', 0' : ''}${reserve.has(t) ? ', ' + reserve.get(t) : ''} },\n`).join('') + '};\n} // namespace tabletop\n} // namespace s88\n';
  const forms = WAY + `// the solids that things are for one another, and the bodies they are made of: forms::THING::NAME is its number, and LIST[that] the body itself (Bodies.h)\n#pragma once\n#include "Bodies.h"\n\nnamespace s88 {\nnamespace tabletop {\n${shapes}\n\nnamespace forms {\n` + list.filter(t => t.bodies.length).map(t => `namespace ${cId(t.id)} {\n    enum { ${t.bodies.map(b => b.name.toUpperCase()).join(', ')} };\n`
    + t.bodies.map(b => `    inline const Part ${b.name}[] = {\n${b.parts.map((q, i) => `        { ${shape(t,q)}, ${of(t, b.made[i])} },`).join('\n')}\n    };\n`).join('')
    + t.bodies.filter(b => b.holds.length).map(b => `    inline const Bolt ${b.name}_holds[] = { ${b.holds.map(h => `{ { ${h.slice(0, 3).map(f).join(', ')} }, ${f(h[3] * 1e5)}, ${f(h[4] * 1e7)} }`).join(', ')} };\n`).join('')
    + `    inline const Form LIST[] = {\n${t.bodies.map(b => `        { "${b.name}", ${b.name}, ${b.parts.length}${b.grain < 0 ? '' : `, ${b.grain}, ${b.holds.length ? b.name + '_holds' : 'nullptr'}, ${b.holds.length}, 0x${b.solids.toString(16)}ull, ${b.stands}`} },`).join('\n')}\n    };\n}\n`).join('') + '} // namespace forms\n} // namespace tabletop\n} // namespace s88\n';
  const walls = Object.entries(WALLS).map(([id, w]) => {
    if (!/^[A-Z]+$/.test(id) || !(w.back > 0 && w.back < 1 && w.dull > 0 && w.dull < 24000)
      || w.colour.length !== 3 || !w.colour.every(x => x >= 0 && x <= 1) || !Number.isInteger(w.texture)) throw Error('Invalid room finish ' + id);
    return `    { "${id}", ${f(w.back)}, ${f(w.dull)} },`;
  });
  const wallFile = '// Generated by tools/table-things.mjs from ui/table/materials.json\n' + walls.join('\n') + '\n';
  const instruments = {};
  for (const { thing, instrument: spec } of all) if (spec) {
    const id = thing.id;
    instruments[WOOD + '/' + upper(id) + 'Parts.h'] = header(upper(id) + 'Parts', spec, thing);
    instruments['ui/table/things/' + id + '/look.js'] = lookSource(id, spec);
  }
  for (const [t, extra] of visual) t.dials.push(...extra);
  return { ...instruments, ...wordsForTable(list, starts, WAY), [`${WOOD}/Walls.inc`]: wallFile, [`${WOOD}/Forms.h`]: forms, [`${WOOD}/Dials.h`]: dials, [`${WOOD}/Kinds.h`]: kinds };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const asks = process.argv.includes('--check'), one = process.argv.slice(2).find(a => a[0] !== '-');
  let bad = 0;
  // An instrument can own all its Room sources alongside its fit.
  for (const [id, file] of instruments) {
    const room = path.join(root, path.dirname(file), 'room');
    const automatic = /^\s*room\s*$/m.test(read(path.join(root,file)));
    if (!automatic && !fs.existsSync(room)) continue;
    const defaults = automatic ? roomFiles(id, assembleRoom(readParts(id))) : {};
    const files = Object.fromEntries(['thing.spl', 'page.json', 'start.json'].map(name =>
      [name, read(path.join(room, name)) ?? defaults[name] ?? null]));
    const target = path.join(FOLDER, id);
    if (!asks) fs.mkdirSync(target, { recursive: true });
    for (const [name,source] of Object.entries(files)) {
      const dest = path.join(target, name);
      if (source === null && name === 'start.json') continue;
      if (source === null) throw Error('Missing ' + name + ' for ' + id);
      if (read(dest) === source) continue;
      if (asks) { console.log('Regenerate ' + dest); ++bad; }
      else fs.writeFileSync(dest, source);
    }
  }
  if (asks) for (const n of one ? [one] : names()) for (const w of check(n)) { console.log(`${n}: ${w}`); ++bad; }
  for (const n of asks ? [] : names()) for (const w of load(n).wrong) { console.log(`${n}: ${w}`); ++bad; }
  if (!bad || asks) for (const [f, text] of Object.entries({ ...materialFiles(), ...written() })) {
    if (read(path.join(root, f)) === text) continue;
    if (asks) { console.log(`${f} is not what the things say now: node tools/table-things.mjs`); ++bad; }
    else { fs.writeFileSync(path.join(root, f), text); console.log('wrote ' + f); }
  }
  if (!bad && asks) console.log(`${one || names().length + ' things'}: all five questions answered`);
  process.exit(bad ? 1 : 0);
}
