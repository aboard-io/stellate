import { spiralMesh } from '../parts/spiral/part.mjs';
import * as windbow from '../parts/windbow/part.mjs';
import * as bowedneck from '../parts/bowedneck/part.mjs';
import { carved, lapSeat } from '../parts/plucked/carve.mjs';
import { finishPlucked } from '../parts/plucked/finish.mjs';
import { pluckedSupport } from '../parts/plucked/shapes.mjs';
import { resolve } from 'node:path';
import { holders, mounted } from '../parts/holder/part.mjs';
import { bindStrike } from '../parts/stick/part.mjs';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { buildPlayMap } from './play-map.mjs';
import { resonator } from './instruments/resonator.mjs';
import library from '../ui/library.js';
import { workshop, baseOf, material, fields, fittedHeader } from './instruments/core.mjs';
import { fileURLToPath } from 'node:url';

const folder = path => new URL('../' + path + '/', import.meta.url);
const families = Object.create(null);
for (const file of readdirSync(folder('tools/instruments')).sort()) {
  if (!file.endsWith('.mjs')) continue;
  const family = await import('./instruments/' + file);
  if (family.compile) families[file.slice(0, -4)] = family;
}

const local = new Map();
export const instruments = new Map();
for (const dir of readdirSync(folder('instruments'), { withFileTypes: true })) {
  if (!dir.isDirectory()) continue;
  const path = 'instruments/' + dir.name + '/';
  for (const file of readdirSync(folder(path)).sort()) {
    if (!file.endsWith('.spl')) continue;
    const id = file.slice(0, -4);
    if (instruments.has(id)) throw Error('Duplicate instrument ' + id);
    instruments.set(id, path + file);
    const module = new URL('compiler.mjs', folder(path));
    if (existsSync(module)) local.set(id, await import(module.href));
  }
}

const fit = Symbol('fit');
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
export function readParts(name, seen = new Set()) {
  if (seen.has(name) || !instruments.has(name)) throw Error('Invalid use ' + name);
  seen.add(name);
  return parseParts(read(instruments.get(name)), new Set(seen), name);
}

const builders = { windbow, bowedneck };
function compiler({ family, owner, via }) {
  return local.get(owner) ?? builders[via] ?? families[family];
}

const fitFile = id => instruments.get(id)?.replace(/[^/]+$/, 'fit.json');
const exists = path => path && existsSync(new URL('../' + path, import.meta.url));

function readFit(id) {
  const path = fitFile(id);
  if (!exists(path)) return null;
  const source = read(path).trim();
  return source ? JSON.parse(source) : null;
}

// A bank is short for numbered parts. A joint to another bank pairs
// members by index. endX graduates x from the first to the last.
export function parseParts(text, seen = new Set(), owner) {
  const parts = {}, banks = new Set();
  for (const line of text.split('\n')) {
    let [type, id, ...set] = line.trim().split(/\s+/);
    if (!type || type.startsWith('#')) continue;
    if (type === 'use') {
      if (!id || set.length || parts[fit]) throw Error(line);
      Object.assign(parts, readParts(id, seen));
      if (local.has(owner)) parts[fit].owner = owner;
      parts[fit].source = id;
      const own = readFit(owner);
      if (own) parts[fit].data = own;
      continue;
    }
    if (type === 'fit') {
      const family = Object.hasOwn(families, id) || local.has(owner) ? id : 'brass';
      const name = id === family ? set.shift() : id;
      const { via, ...ref } = fields(set);
      if (via && !Object.hasOwn(builders,via)) throw Error(line);
      const familySpec = compiler({ family, owner, via });
      const op = familySpec.patchless || familySpec.models ? null : preset(name)?.ops[0];
      const model = familySpec.patchless ? 0 : familySpec.models?.[name] ?? op?.wave;
      if (!Number.isInteger(model) || !Object.values(ref).every(v => Number.isFinite(v) && v > 0)) throw Error(line);
      // A local compiler may use the same preset with a different part
      // graph. Its private reference cannot calibrate a family sketch.
      const stock = instruments.get(name);
      const custom = local.has(name) || (stock && /\bvia=/.test(read(stock)));
      const data = readFit(owner) ?? (custom && !via && !local.has(owner) ? null : readFit(name));
      parts[fit] = { ...ref, model, type: op?.type, family, name, owner, via, data };
      continue;
    }
    if (type === 'holder' && parts[fit]) {
      if (!holders.includes(id) || set.length) throw Error(line);
      parts[fit].holder = id;
      continue;
    }
    if (type === 'room' && !id && parts[fit]) continue;
    // Edits reuse the same field and material checks as a fresh part.
    if (type === 'set' || type === 'remove') {
      if (!id) throw Error(line);
      const keys = Object.keys(parts).filter(k => k === id || parts[k].bank === id);
      if (!keys.length || (type === 'remove' ? set.length : !set.length)) throw Error(line);
      const values = fields(set), rules = compiler(parts[fit]);
      for (const k of keys) {
        if (type === 'remove') { delete parts[k]; continue; }
        const p = parts[k], base = baseOf(p.type, parts[fit].family);
        for (const [key,v] of Object.entries(values)) {
          if (!Object.hasOwn(base,key) && !rules.optional?.includes(key)) throw Error(line);
          p[key] = v;
        }
        validate(p, values, rules, base, line);
      }
      continue;
    }
    const bank = type === 'bank';
    if (bank) { type = id; id = set.shift(); banks.add(id); }
    if (!/^[a-z]+$/.test(type) || !id || !parts[fit]) throw Error(line);
    const links = {};
    while (joints.includes(set[0])) {
      const [key, target] = set.splice(0, 2);
      if (!target || key in links) throw Error(line);
      links[key] = target;
    }
    if (set.some(s => !s.includes('='))) throw Error(line);
    const base = baseOf(type, parts[fit].family), values = fields(set);
    const count = bank ? values.count : 1;
    if (!Number.isInteger(count) || count < 1 || count > 128) throw Error(line);
    const geometric = bank && values.scale === 'geometric';
    if (geometric) delete values.scale;
    if (bank) delete values.count;
    const rules = compiler(parts[fit]);
    for (let i = 0; i < count; i++) {
      const name = bank ? id + i : id;
      if (name in parts) throw Error(line);
      const p = { ...base };
      for (const [k, v] of Object.entries(values)) {
        if (bank && /^end[A-Z]/.test(k)) continue;
        if (!Object.hasOwn(base, k) && !rules.optional?.includes(k)) throw Error(line);
        p[k] = v;
      }
      for (const [key, end] of Object.entries(values)) if (bank && /^end[A-Z]/.test(key)) {
        const k = key[3].toLowerCase() + key.slice(4);
        if (!Number.isFinite(p[k]) || !Number.isFinite(end)) throw Error(line);
        const t = i / Math.max(1, count - 1);
        if (geometric && k === 'length') p[k] = t===1 ? end : p[k]*(end/p[k])**t;
        else p[k] += (end - p[k]) * i / Math.max(1, count - 1);
      }
      validate(p, values, rules, base, line);
      parts[name] = { ...p, type, ...links, ...(bank && { bank: id, index: i, count }) };
    }
  }
  for (const p of Object.values(parts)) for (const key of joints)
    if (banks.has(p[key])) p[key] += p.index;
  // An unregistered sketch has no folder. Freeze it before any edits.
  if (parts[fit] && !parts[fit].data && (!owner || compiler(parts[fit]).inline) && compiler(parts[fit]).reference)
    parts[fit].data = reference(parts);
  return parts;
}

function validate(p, values, rules, base, line) {
  for (const [k, v] of Object.entries(p)) {
    if (!Object.hasOwn(base,k) && !rules.optional?.includes(k)) continue;
    if (typeof base[k] === 'string' && typeof v !== 'string') throw Error(line);
    if (typeof v === 'string') {
      if (rules.enums?.[k]?.includes(v)) continue;
      if (typeof base[k] !== 'string' || rules.enums?.[k]) throw Error(line);
      material(v);
    } else if (![v].flat().every(n => Number.isFinite(n) &&
        (n > 0 || (k === 'seat' && n === 0) || ['at', 'offset', 'angle', 'x', 'y', 'z'].includes(k)))) throw Error(line);
  }
  if (p.finish && values.of && !values.finish) p.finish = p.of === base.of ? base.finish : p.of;
}

const joints = ['after', 'feeds', 'from', 'over', 'to'];
function graph(parts) {
  const roots = [], children = new Map(), ordered = [], seen = new Set(), active = new Set();
  for (const [id, p] of Object.entries(parts)) {
    const ends = joints.filter(k => p[k]);
    if (!ends.length) roots.push(id);
    for (const k of ends) {
      if (!Object.hasOwn(parts, p[k])) throw Error('Missing joint ' + p[k]);
      if (!children.has(p[k])) children.set(p[k], []);
      children.get(p[k]).push(id);
    }
  }
  function visit(id) {
    if (active.has(id)) throw Error('Cycle at ' + id);
    if (seen.has(id)) return;
    seen.add(id);
    active.add(id);
    ordered.push(id);
    for (const next of children.get(id) || []) visit(next);
    active.delete(id);
  }
  roots.forEach(visit);
  if (ordered.length !== Object.keys(parts).length) throw Error('Cycle');
  const all = type => ordered.map(id => parts[id]).filter(p => p.type === type);
  return { ordered, children, roots, all };
}

export function reference(parts) {
  const ref = parts[fit], make = compiler(ref).reference;
  if (!make) throw Error('This family uses inline measures');
  return make(graph(parts), parts, ref);
}

export const assembleRoom = parts => assemble(parts, parts[fit], true);

export function assemble(parts, ref = parts[fit], room = false) {
  if (!ref) throw Error('Choose a fit');
  const shop = workshop(room ? ref.holder : 'none');
  const rules = compiler(ref);
  if (rules.reference && !ref.data) throw Error('Run --reference for ' + ref.owner);
  const g = graph(parts);
  const result = rules.compile(parts, ref, g, shop);
  if (room && !shop.support && ref.family==='guitar') pluckedSupport(shop,parts,g);
  const { extent, grams, draw, solids } = shop;
  if (!solids.length || solids.length > 25 || draw.some(q => q.piece > solids.length - 2))
    throw Error('Check members and the 24 piece limit');
  const group = result.group || 'wreckparts';
  const spl = ['stands ' + extent.map(v => Math.ceil(v)).join(' '),
    'weighs ' + Math.round(grams), solids.shift(), 'body ' + group + ' breaks x',
    ...solids.map(s => s + ' piece ' + group)].join('\n');
  if (!Number.isFinite(grams) || !(grams > 0) || !extent.every(v => v > 0) ||
      result.voices?.some(v => !(v.ratio > 0 && Number.isFinite(v.ratio))))
    throw Error('Check the measures of ' + ref.name);
  const spec = { ...result, source: ref.source, owner: ref.owner, name: ref.name, family: ref.family, grams, spl, draw };
  if (room && !shop.support && ref.holder && !['none','auto'].includes(ref.holder))
    shop.hold(ref.holder);
  const guitar = spec.family === 'guitar';
  // Electric bodies, plates and heads replace the measured stock.
  const carved = guitar && parts.top && ['electric-guitar','overdriven-guitar',
    'finger-bass','fretless-bass'].includes(spec.name);
  if (carved) {
    spec.draw = finishPlucked(spec, parts).draw;
    if (shop.support?.type === 'lap') {
      const tip = shop.support.tip ?? -12;
      shop.hold('lap', { ...shop.support, tip, seat: lapSeat(spec.draw, tip) });
    }
  }
  if (room && !shop.support) spec.masses = shop.boxes.map(b=>Math.max(.001,b.grams));
  const placed = shop.support ? mounted(spec,shop.boxes,shop.support) : spec;
  const out = guitar && !carved ? finishPlucked(placed, parts) : placed;
  if (room) out.play = buildPlayMap(out.owner || out.name, out, parts);
  return out;
}

export function header(name, spec, thing) {
  const custom = compiler(spec).header;
  if (custom) return custom(name, spec, thing);
  const hard = thing?.dials?.findIndex(d => d.id === 'HARD') ?? -1;
  const hook = spec.type === 'WILD' ? (thing?.dials?.findIndex(d => d.id === 'HANDSET') ?? -1) : -1;
  const turn = spec.type === 'WILD' ? (thing?.dials?.findIndex(d => d.id === 'TURN') ?? -1) : -1;
  const ops = spec.voices.map(v => mappedPatch(spec, v, hard >= 0).ops[0]);
  const layers = preset(spec.name).ops.filter(o => o.type !== 'OFF');
  if (layers.length === 1) return fittedHeader(name, spec, ops, hard, undefined, { hook, turn });
  const names = layers.map((_,i) => name + 'Layer' + i);
  const headers = layers.map((op,i) => fittedHeader(names[i],
    { ...spec, type: op.type, model: op.wave, tables: i ? {} : spec.tables },
    i ? ops.map(() => op) : ops, hard, op));
  return headers.join('\n') + 'namespace s88::parts { struct ' + name + ' : ' + names[0] +
    ' { using More = std::tuple<' + names.slice(1).join(', ') + '>; }; }\n';
}

// Smooth the two bouts and inset waist on the treble family. Sample both
// ribs and plates from the same curve, retaining every sound-hole station.
// Only the display mesh changes. The workshop also uses draw for physics.
/** @typedef {{ arch?: number[][]; line?: number[][]; depth?: number }} OutlinePiece */
/** @param {OutlinePiece[]} draw */
function trebleOutline(draw) {
  /** @type {Array<[number, number]>} */
  const knots = [[0,.015],[.08,.64],[.19,.825],[.32,.72],[.36,.755],
    [.39,.635],[.47,.55],[.54,.59],[.59,.79],[.62,.765],[.78,1],[.91,.81],[1,.015]];
  const slope = (/** @type {number} */ i) => {
    const a = knots[i], b = knots[i+1];
    return a && b ? (b[1]-a[1])/(b[0]-a[0]) : 0;
  };
  const tangent = (/** @type {number} */ i) => {
    if (!i || i === knots.length-1) return 0;
    const a = slope(i-1), b = slope(i);
    return a*b <= 0 ? 0 : 2*a*b/(a+b);
  };
  /** @param {number} u */
  function width(u) {
    const j = Math.max(1, knots.findIndex(q => q[0] >= u));
    const prev = knots[j-1] ?? [0, 0], cur = knots[j] ?? [1, 0];
    const [a,lo] = prev, [b,hi] = cur;
    const v = (u-a)/(b-a);
    if (j === 1) return lo+(hi-lo)*Math.sqrt(v);
    if (j === knots.length-1) return hi+(lo-hi)*Math.sqrt(1-v);
    return lo+(hi-lo)*v*v*(3-2*v)+(b-a)*v*(1-v)*((1-v)*tangent(j-1)-v*tangent(j));
  }
  return draw.map(q => {
    const field = q.arch ? 'arch' : q.line && q.depth ? 'line' : null;
    if (!field) return q;
    const rows = field === 'arch' ? q.arch : q.line;
    if (!rows) return q;
    const index = q.arch ? 1 : 2;
    const half = rows.reduce((a,r) => Math.abs(r[index] ?? 0) > Math.abs(a) ? (r[index] ?? 0) : a, 0);
    const x0 = rows[0]?.[0] ?? 0, length = (rows.at(-1)?.[0] ?? x0) - x0;
    /** @type {number[][]} */
    const out = [];
    for (let i = 0; i < rows.length; ++i) {
      const r = rows[i];
      if (!r) continue;
      const s = rows[i+1];
      const steps = s ? Math.max(1,Math.ceil(((s[0] ?? 0)-(r[0] ?? 0))*96/length)) : 1;
      for (let j = 0; j < steps; ++j) {
        const row = r.map((v,k) => j && s ? v+((s[k] ?? 0)-v)*j/steps : v);
        row[index] = half*width(((row[0] ?? 0)-x0)/length);
        out.push(row.map(x => +x.toFixed(5)));
      }
    }
    return { ...q, [field]: out };
  });
}

export function lookSource(id, spec) {
  const { path, draw, motions = {}, handles = [], wear, outlets = [spec.mouth?.at], play } = spec;
  // A Room player reports the key and its travel. Keep signed vectors
  // out of the byte channels, and share the offline fingering exactly.
  const frames = spec.frame && Array.from({ length: 128 }, (_, n) =>
    spec.frame(n, 1).flatMap((v, i) => v ? [i, +v.toFixed(5)] : []));
  // Emit optional drawing code only for fits using those features.
  const timed = spec.type === 'WILD';
  const features = { brass: spec.family === 'brass', carved: draw.some(q => q.outline), timed, standard: !timed, spiral: draw.some(q => q.spiral != null) };
  return read('parts/look.js').replace('INSTRUMENT', id)
    .replace(/^\/\/ @if (\w+)\n([\s\S]*?)^\/\/ @end\n/gm, (_, key, body) => features[key] ? body : '')
    .replace('/* carved surface */', () => carved.toString())
    .replace('/* spiral surface */', () => spiralMesh.toString() + '\n/** @type {Map<TableLookPiece, Array<{ v: number[]; groups: [number[], number[], number[]]; area: number }>>} */\nconst spirals = new Map();')
    .replace('DESCRIPTION', JSON.stringify({ path, draw: ['violin','viola','fiddle'].includes(id) ? trebleOutline(draw) : draw, motions, handles, wear, outlets, frames, stand: spec.stand, play }, null, 1)
      .replace(/\[[\d.,\s-]+\]/g, row => JSON.stringify(JSON.parse(row))));
}

// Offline and track builds use the actual fitted operator and its envelope.
// No Room registration is needed to play a work in progress.
let patches, pads;
function preset(name) {
  const title = name.replaceAll('-', ' ');
  patches ??= JSON.parse(read('ui/presets/patches.json'));
  const patch = library.named(patches, title + ', model')?.patch ??
    patches.find(q => q?.name?.toLowerCase().replaceAll('-', ' ') === title + ', model')?.patch;
  if (patch) return patch.instrument ? resonator(patch) : patch;
  pads ??= JSON.parse(read('ui/presets/kits.json'))
    .filter(k => k.name.endsWith(', model')).flatMap(k => k.kit);
  return library.named(pads, title);
}
export function performance(spec, note, force = 1, worn = {}) {
  const voice = spec.voices.findLast(v => note >= v.note) ?? spec.voices[0];
  const channels = spec.frame(note, force);
  const rule = spec.wear[voice.part];
  const damage = Math.max(0, Math.min(1, worn[voice.part] || 0));
  if (damage) channels[rule.channel] *= 1 - damage;
  if (spec.stroke) return { patch: null, channels, stroke: { ...spec.stroke,
    speed: spec.stroke.speed * force * (1 - damage) } };
  const patch = mappedPatch(spec, voice);
  if (damage) patch.ops[0].level *= 1 - rule.loss * damage;
  return { patch, channels };
}

function mappedPatch(spec, voice, dial = false) {
  const result = structuredClone(preset(spec.name)), op = result?.ops[0];
  if (!op || op.type !== spec.type || op.wave !== spec.model) throw Error('Wrong fit for ' + spec.name);
  const bound = spec.family === 'drum' && bindStrike(op, voice.controls, dial);
  for (const [key, ratio] of Object.entries(voice.controls || {})) {
    if (bound && key === 'pos') continue;
    if (!Number.isFinite(op[key]) || !(ratio > 0 && Number.isFinite(ratio))) throw Error('Bad ratio for ' + key);
    if (ratio !== 1) op[key] = Math.min(key.startsWith('pos') ? 127 : 100, op[key] * ratio);
  }
  if (voice.ratio !== 1) op.fine += 1200 * Math.log2(voice.ratio);
  return result;
}

// Author-owned Room files. Header and look are always generated separately.
export function roomFiles(id, spec) {
  if (!spec.voices || !/^[a-z][a-z0-9-]*$/.test(id)) throw Error('Expected a fitted study');
  const hand = !!spec.stroke, native = hand ? 'actuator' : 'fitted';
  const dial = hand ? 'SPEED' : 'LOUD';
  const title = id[0].toUpperCase() + id.slice(1).replaceAll('-', ' ');
  const sentence = hand ? 'Place the stick over a drum and play a key.' :
    'Play the ' + title.toLowerCase() + ' and hear how its parts respond.';
  const hard = spec.type === 'BUILT' && spec.family === 'drum';
  const page = JSON.stringify({
    id: 'table/' + id, shelf: 'instruments', plain: true, sentence
  }, null, 2) + '\n';
  const thing = `# @title ${title}
# @about ${sentence}
thing ${id} v1
  instrument ${id}
  native ${native}
  wears
  price ${hand ? .5 : 3}
  knob ${dial} = 50
  control ${dial} "${hand ? 'Speed' : 'Loudness'}" exp 0.25 4 "x" "${hand ? 'How fast the stick falls.' : 'The level in the Room.'}"
  main ${dial}
  ${hard ? 'knob HARD = 50\n  control HARD "Stick hardness" linear 0 2 "x" "Multiply the fitted strike for the next blow."' : ''}
  group "Player" ${dial}${hard ? ' HARD' : ''}
  ${hand ? '' : 'out "Body"'}
  when knocked "A hard blow can break the frame."
  when blown "Nothing."
  when wet "Nothing."
  when tied "${hand ? 'Nothing.' : 'The cord carries the sound.'}"
  when alone "The player waits for a key."
`.replace(/^ +$/gm, '');
  return { 'page.json': page, 'thing.spl': thing };
}

function room(id, spec) {
  const files = roomFiles(id, spec);
  if (exists('ui/table/things/' + id)) throw Error('Room id in use: ' + id);
  const dir = folder(instruments.get(id).replace(/[^/]+$/, 'room'));
  mkdirSync(dir);
  for (const [file, source] of Object.entries(files)) writeFileSync(new URL(file, dir), source);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), make = args[0] === '--room';
  if (args[0] === '--reference') {
    const parts = readParts(args[1]);
    console.log(JSON.stringify(reference(parts), null, 2));
    process.exit(0);
  }
  if (make) {
    args.shift();
    if (!args.length) throw Error('Choose a new instrument id');
  }
  for (const id of args.length ? args : instruments.keys()) {
    const file = id.endsWith('.spl');
    if (file && make) throw Error('--room requires a registered instrument');
    const owner = file && [...instruments].find(([,p]) =>
      fileURLToPath(new URL('../'+p,import.meta.url)) === resolve(id))?.[0];
    const spec = file ? assembleRoom(parseParts(readFileSync(id,'utf8'),new Set(),owner)) : assemble(readParts(id));
    if (make) room(id, spec);
    console.log(id, spec.family, spec.name, spec.model ?? 'Room', spec.spl.split('\n')[1]);
  }
}
