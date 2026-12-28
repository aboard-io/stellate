import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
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

export const instruments = new Map();
for (const dir of readdirSync(folder('instruments'), { withFileTypes: true })) {
  if (!dir.isDirectory()) continue;
  const path = 'instruments/' + dir.name + '/';
  for (const file of readdirSync(folder(path)).sort()) {
    if (!file.endsWith('.spl')) continue;
    const id = file.slice(0, -4);
    if (instruments.has(id)) throw Error('Duplicate instrument ' + id);
    instruments.set(id, path + file);
  }
}

const fit = Symbol('fit');
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
export function readParts(name, seen = new Set()) {
  if (seen.has(name) || !instruments.has(name)) throw Error('Invalid use ' + name);
  seen.add(name);
  return parseParts(read(instruments.get(name)), new Set(seen));
}

// A bank is short for numbered parts. A joint to another bank pairs
// members by index. endX graduates x from the first to the last.
export function parseParts(text, seen = new Set()) {
  const parts = {}, banks = new Set();
  for (const line of text.split('\n')) {
    let [type, id, ...set] = line.trim().split(/\s+/);
    if (!type || type.startsWith('#')) continue;
    if (type === 'use') { Object.assign(parts, readParts(id, seen)); continue; }
    if (type === 'fit') {
      const family = Object.hasOwn(families, id) ? id : 'brass';
      const name = id === family ? set.shift() : id;
      const compiler = families[family];
      const model = compiler.patchless ? 0 : compiler.models ? compiler.models[name] : preset(name)?.ops[0].wave;
      const ref = fields(set);
      if (!Number.isInteger(model) || !Object.values(ref).every(v => Number.isFinite(v) && v > 0)) throw Error(line);
      const path = instruments.get(name)?.replace(/[^/]+$/, 'fit.json');
      const data = path && existsSync(new URL('../' + path, import.meta.url)) ? JSON.parse(read(path)) : {};
      parts[fit] = { ...ref, model, family, name, data };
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
    if (bank) delete values.count;
    const compiler = families[parts[fit].family];
    for (let i = 0; i < count; i++) {
      const name = bank ? id + i : id;
      if (name in parts) throw Error(line);
      const p = { ...base };
      for (const [k, v] of Object.entries(values)) {
        if (bank && /^end[A-Z]/.test(k)) continue;
        if (!Object.hasOwn(base, k) && !compiler.optional?.includes(k)) throw Error(line);
        p[k] = v;
      }
      for (const [key, end] of Object.entries(values)) if (bank && /^end[A-Z]/.test(key)) {
        const k = key[3].toLowerCase() + key.slice(4);
        p[k] += (end - p[k]) * i / Math.max(1, count - 1);
      }
      for (const [k, v] of Object.entries(p)) {
        if (typeof base[k] === 'string' && typeof v !== 'string') throw Error(line);
        if (typeof v === 'string') {
          if (compiler.enums?.[k]?.includes(v)) continue;
          if (typeof base[k] !== 'string' || compiler.enums?.[k]) throw Error(line);
          material(v);
        } else if (![v].flat().every(n => Number.isFinite(n) &&
            (n > 0 || ['at', 'offset', 'angle', 'x', 'y', 'z'].includes(k)))) throw Error(line);
      }
      if (p.finish && p.of !== base.of && !values.finish) p.finish = p.of;
      parts[name] = { ...p, type, ...links, ...(bank && { bank: id, index: i, count }) };
    }
  }
  for (const p of Object.values(parts)) for (const key of joints)
    if (banks.has(p[key])) p[key] += p.index;
  return parts;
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

export function assemble(parts, ref = parts[fit]) {
  if (!ref) throw Error('Choose a fit');
  const shop = workshop();
  const result = families[ref.family].compile(parts, ref, graph(parts), shop);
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
  return { ...result, name: ref.name, family: ref.family, grams, spl, draw };
}

export function header(name, spec, thing) {
  const custom = families[spec.family].header;
  if (custom) return custom(name, spec, thing);
  const ops = spec.voices.map(v => performance(spec, v.note).patch.ops[0]);
  return fittedHeader(name, spec, ops);
}

export function lookSource(id, spec) {
  const { path, draw, motions = {}, handles = [], wear, outlets = [spec.mouth?.at] } = spec;
  // A Room player reports the key and its travel. Keep signed vectors
  // out of the byte channels, and share the offline fingering exactly.
  const frames = spec.frame && Array.from({ length: 128 }, (_, n) =>
    spec.frame(n, 1).flatMap((v, i) => v ? [i, +v.toFixed(5)] : []));
  return read('parts/look.js').replace('INSTRUMENT', id)
    .replace('DESCRIPTION', JSON.stringify({ path, draw, motions, handles, wear, outlets, frames }, null, 1)
      .replace(/\[[\d.,\s-]+\]/g, row => JSON.stringify(JSON.parse(row))));
}

// Offline and track builds use the actual fitted operator and its envelope.
// No Room registration is needed to play a work in progress.
let patches;
function preset(name) {
  patches ??= JSON.parse(read('ui/presets/patches.json'));
  return library.named(patches, name.replaceAll('-', ' ') + ', model')?.patch;
}
export function performance(spec, note, force = 1, worn = {}) {
  const voice = spec.voices.findLast(v => note >= v.note) ?? spec.voices[0];
  const channels = spec.frame(note, force);
  const rule = spec.wear[voice.part];
  const damage = Math.max(0, Math.min(1, worn[voice.part] || 0));
  if (damage) channels[rule.channel] *= 1 - damage;
  if (spec.stroke) return { patch: null, channels, stroke: { ...spec.stroke,
    speed: spec.stroke.speed * force * (1 - damage) } };
  const result = structuredClone(preset(spec.name)), op = result?.ops[0];
  if (!op || op.type !== spec.type || op.wave !== spec.model) throw Error('Wrong fit for ' + spec.name);
  for (const [key, ratio] of Object.entries(voice.controls || {})) {
    if (!Number.isFinite(op[key]) || !(ratio > 0 && Number.isFinite(ratio))) throw Error('Bad ratio for ' + key);
    if (ratio !== 1) op[key] = Math.min(key.startsWith('pos') ? 127 : 100, op[key] * ratio);
  }
  if (voice.ratio !== 1) op.fine += 1200 * Math.log2(voice.ratio);
  if (damage) op.level *= 1 - rule.loss * damage;
  return { patch: result, channels };
}

// Author-owned Room files. Header and look are always generated separately.
function room(id, spec) {
  if (!spec.voices || !/^[a-z][a-z0-9-]*$/.test(id)) throw Error('Expected a fitted study');
  const hand = !!spec.stroke, native = hand ? 'actuator' : 'fitted';
  const dial = hand ? 'SPEED' : 'LOUD';
  const title = id[0].toUpperCase() + id.slice(1).replaceAll('-', ' ');
  const sentence = hand ? 'Place the stick over a drum and play a key.' :
    'Play the ' + title.toLowerCase() + ' and hear how its parts respond.';
  const dir = folder('ui/table/things/' + id);
  mkdirSync(dir);
  writeFileSync(new URL('page.json', dir), JSON.stringify({
    id: 'table/' + id, shelf: 'instruments', plain: true, sentence
  }, null, 2) + '\n');
  writeFileSync(new URL('thing.spl', dir), `# @title ${title}
# @about ${sentence}
thing ${id} v1
  instrument ${id}
  native ${native}
  wears
  price ${hand ? .5 : 3}
  knob ${dial} = 50
  control ${dial} "${hand ? 'Speed' : 'Loudness'}" exp 0.25 4 "x" "${hand ? 'How fast the stick falls.' : 'The level in the Room.'}"
  main ${dial}
  group "Player" ${dial}
  ${hand ? '' : 'out "Body"'}
  when knocked "A hard blow can break the frame."
  when blown "Nothing."
  when wet "Nothing."
  when tied "${hand ? 'Nothing.' : 'The cord carries the sound.'}"
  when alone "The player waits for a key."
`.replace(/^ +$/gm, ''));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), make = args[0] === '--room';
  if (args[0] === '--reference') {
    const parts = readParts(args[1]);
    const reference = families[parts[fit].family].reference;
    if (!reference) throw Error('This family uses inline measures');
    console.log(JSON.stringify(reference(graph(parts)), null, 2));
    process.exit(0);
  }
  if (make) {
    args.shift();
    if (!args.length) throw Error('Choose a new instrument id');
  }
  for (const id of args.length ? args : instruments.keys()) {
    const spec = assemble(readParts(id));
    if (make) room(id, spec);
    console.log(id, spec.family, spec.name, spec.model ?? 'Room', spec.spl.split('\n')[1]);
  }
}
