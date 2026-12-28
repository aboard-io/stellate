import { readFileSync } from 'node:fs';
import library from '../ui/library.js';
import { workshop, baseOf, material, fields, fittedHeader } from './instruments/core.mjs';
import * as brass from './instruments/brass.mjs';
import * as woodwind from './instruments/woodwind.mjs';
import * as string from './instruments/string.mjs';
import * as struck from './instruments/struck.mjs';
import * as keys from './instruments/keys.mjs';

const families = { brass, woodwind, string, struck, keys };
const fit = Symbol('fit');
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
export function readParts(name, seen = new Set()) {
  if (seen.has(name) || !/^[a-z-]+$/.test(name)) throw Error('Invalid use ' + name);
  seen.add(name);
  return parseParts(read('instruments/' + name + '/' + name + '.spl'), seen);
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
      const model = families[family].models[name];
      const ref = fields(set);
      if (!Number.isInteger(model) || !Object.values(ref).every(v => Number.isFinite(v) && v > 0)) throw Error(line);
      parts[fit] = { ...ref, model, family, name };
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
    const base = baseOf(type), values = fields(set);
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
  return { ...result, name: ref.name, family: ref.family, spl, draw };
}

export function header(name, spec, thing) {
  return (families[spec.family].header ?? fittedHeader)(name, spec, thing);
}

export function lookSource(id, spec) {
  const { path, draw, motions = {}, handles = [], wear, outlets = [spec.mouth?.at] } = spec;
  return read('parts/look.js').replace('INSTRUMENT', id)
    .replace('DESCRIPTION', JSON.stringify({ path, draw, motions, handles, wear, outlets }, null, 1)
      .replace(/\[[\d.,\s-]+\]/g, row => JSON.stringify(JSON.parse(row))));
}

// Offline and track builds use the actual fitted operator and its envelope.
// No Room registration is needed to play a work in progress.
let patches;
export function performance(spec, note, force = 1, worn = {}) {
  patches ??= JSON.parse(read('ui/presets/patches.json'));
  const found = library.named(patches, spec.name + ', model');
  if (!found || !spec.voices) throw Error('Expected a fitted track study');
  const { patch } = found;
  const voice = spec.voices.findLast(v => note >= v.note) ?? spec.voices[0];
  const result = structuredClone(patch), op = result.ops[0];
  op.type = spec.type;
  op.wave = spec.model;
  const channels = spec.frame(note, force);
  const rule = spec.wear[voice.part];
  const damage = Math.max(0, Math.min(1, worn[voice.part] || 0));
  if (voice.ratio !== 1) op.fine += 1200 * Math.log2(voice.ratio);
  if (damage) {
    op.level *= 1 - rule.loss * damage;
    channels[rule.channel] *= 1 - damage;
  }
  return { patch: result, channels };
}
