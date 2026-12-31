// THE SYNTH BOOK'S LIST (docs/SYNTH-BOOK.md, "The list"): every thing of the app that sounds or changes sound, worked out from the engine's
// own tables, and which of them has a page. Nobody writes the list, so a new model or effect is in it the day it is built.
//   await things()    [{ key, name, section }]: "op:GUITAR.KOTO" a model of the engine, "drum:RIM", "rack:quintet" a whole instrument,
//                     "effect:FUZZ" an insert, "filter:ACID 24", "circuit:one-cell" an effect written in SPL, "thing:gong" of the Table
//   await pages()     the pages, each with what it speaks for, and what is wrong with it
//   await list()      { pages, things, lacking }
import { readFileSync, readdirSync } from 'node:fs';
import { ready } from './bench.mjs';

const ui = new URL('../../ui/', import.meta.url), json = (/** @type {string} */ f) => JSON.parse(readFileSync(new URL(f, ui), 'utf8'));
const by = (/** @type {Record<string, string>} */ o) => new Map(Object.entries(o).flatMap(([s, l]) => l.split('|').map(x => [x, s])));
// where a thing that lacks a page would stand: this only sorts the printed list
const MODEL = by({ struck: 'PHYS.BELL|PHYS.BAR|PHYS.MALLET|PHYS.DISC|PIANO|STRUCK', plucked: 'PLUCK|GUITAR|PHYS.PIZZ VIOLINS|PHYS.PIZZ VIOLAS|PHYS.PIZZ CELLOS|PHYS.PIZZ BASSES', bowed: 'PHYS.BOWED|PHYS.VIOLIN|PHYS.VIOLA|PHYS.CELLO|PHYS.ARCO BASS|PHYS.VIOLINS|PHYS.VIOLAS|PHYS.CELLOS|PHYS.BASSES|PHYS.VIOL|PHYS.SARANGI|PHYS.JINGHU|PHYS.ERHU|NET',
  blown: 'BRASS|PHYS.JET|PHYS.TUBE|WIND.FLUTE|WIND.PICCOLO|WIND.RECORDER|WIND.PAN PIPES|WIND.SHAKUHACHI|WIND.OCARINA|WIND.BOTTLE|WIND.WHISTLE|WIND.NEY|WIND.KAVAL|WIND.QUENA|WIND.TIN WHISTLE', reeds: 'WIND|PHYS.REED|PHYS.ACCORDION|PHYS.HARMONICA|PHYS.REED ORGAN|PHYS.MELODICA|PHYS.TONEWHEEL|PHYS.PIPE ORGAN|PHYS.SHO|PHYS.KHAEN',
  skins: 'PHYS|HAND|DRUM', voices: 'VOICE|FORMANT', analogue: 'OSC|SHAPER', digital: 'FM|FM4|FM6|PD|TABLE|VECTOR|ADD|CHAOS|PHYS.SCANNED', grains: 'SPECTRA|SAMPLE|SPLICE|WILD' });
const EFFECT = { filter: 'filters', drive: 'distortion', wear: 'distortion', echo: 'echo', space: 'rooms', modulation: 'modulation', rhythm: 'modulation', pitch: 'pitch', dynamics: 'dynamics', time: 'echo',
  delay: 'echo', spectral: 'pitch', string: 'filters' };
const RACK = by({ skins: 'boom|club|mayfly|sideboard|jacquard|glass|cascade|triphammer', digital: 'sextant|fm6|phase|wavetable|vector|additive|wavecube|eightyfive', grains: 'tapekeys|sampler', reeds: 'tonewheel', plucked: 'machinebuilder' });
const modelSection = (/** @type {string} */ k) => (MODEL.get(k) || MODEL.get(k.split('.')[0]) || 'struck');
// Some fitted instruments have a wave outside the operator picker
// (the upright piano is wave 2). Count each such voice once.
const fittedKey = (/** @type {string} */ type, /** @type {number} */ wave) => 'model:' + type + '.' + wave;

// Picker position is independent of the underlying engine solver number.
export function filterChoices(M) {
  const source = readFileSync(new URL('spl/libraries/labs/filters.spl', ui), 'utf8');
  const rows = (/** @type {string} */ name) => JSON.parse(source.split('def ' + name + '()')[1].match(/\[[^\]]+\]/)[0]);
  const names = rows('types'), solvers = rows('solvers');
  return solvers.map((solver, i) => M.FILTERS[solver] ? 'filter:' + M.FILTERS[solver] : 'lab:' + names[i]);
}

export async function things() {
  const { M } = await ready(), out = [], add = (/** @type {string} */ key, /** @type {string} */ name, /** @type {string} */ section) => out.push({ key, name, section });
  const nice = (/** @type {string} */ s) => String(s).toLowerCase().replace(/^\w/, c => c.toUpperCase());
  for (const type of M.OPTYPES) {
    if (type === 'OFF' || type === 'DRUM') continue;
    const models = (M.KINDS[type] || {}).models;
    if (models) for (const m of models) add(`op:${type}.${m}`, `${nice(m)} (${type})`, modelSection(`${type}.${m}`));
    else add('op:' + type, nice(type) + ' oscillator', modelSection(type));
  }
  const fitted = new Set();
  for (const [id, { type, wave }] of Object.entries(M.INSTRUMENTS)) {
    const models = M.KINDS[type]?.models;
    if (!models || models[wave] || fitted.has(fittedKey(type, wave))) continue;
    fitted.add(fittedKey(type, wave));
    add(fittedKey(type, wave), nice(id.replaceAll('-', ' ')), modelSection(type));
  }
  for (const d of M.DRUM_MODELS) add('drum:' + d, nice(d), 'skins');
  for (const w of window.S88Wholes.ALL) add('rack:' + (w.id || w.unit), nice(w.title || w.id || w.unit), RACK.get(w.id || w.unit) || 'analogue');
  const inserts = M.INSERT_TYPES.filter(t => !['OFF', 'USER', 'EXT HW'].includes(t.name));
  for (const t of inserts) add('effect:' + t.name, nice(t.name), EFFECT[t.kind] || 'modulation');
  const multimode = inserts.find(t => t.name === 'MULTIMODE');
  for (const n of multimode ? multimode.modes : M.FILTERS.slice(1)) add('filter:' + n, nice(n), 'filters');
  for (const k of filterChoices(M).slice(1)) if (k.startsWith('lab:')) add(k, k.slice(4), 'filters');
  // (an effect in SPL that makes an insert of the engine is that insert: it is in the list once)
  const known = new Set(inserts.map(t => t.name));
  for (const e of json('spl/scripts.json').effects) if (!known.has(e.makes)) add('circuit:' + e.id, nice(e.name || e.id), EFFECT[e.folder] || 'distortion');
  for (const d of readdirSync(new URL('table/things/', ui))) if (!['in', 'out'].includes(d) && !d.includes('.')) add('thing:' + d, nice(d) + ', on the Table', 'table');
  return out;
}

/** what a sound of the library is made of, as keys of the list */
async function madeOf(name, all) {
  const { M, Play } = await ready();
  if (/^(effect|filter|lab):/.test(name)) return [name];
  if (name.startsWith('circuit:')) return [name];
  if (/^(drum|rack|thing):/.test(name)) return [name];
  if (/^op:/.test(name)) { const models = (M.KINDS[name.slice(3).split('.')[0]] || {}).models; return [models && !name.includes('.') ? name + '.' + models[0] : name]; }
  const page = Play.pageOf(name);
  // (a drum machine that is drawn speaks for its drums)
  if (page) { const unit = { 'west-distributor': 'west', 'mono3': 'walnut', polymod: 'quintet' }[page.id] || page.id, own = 'rack:' + unit; return [...(all.has(own) ? [own] : []), ...(page.kit ? parts((await Play.song({ sound: name, play: { riff: '' } })).tracks[0].kit, M) : [])]; }
  if (Play.machine(name)) { const unit = name.slice(6).replace(/-/g, ''); return all.has('rack:' + unit) ? ['rack:' + unit] : []; }
  const song = await Play.bare(name), t = song.tracks[0], patches = t.mode === 3 ? t.kit : [t.patch];
  return parts(patches, M);
}
const parts = (patches, M) => {
  return [...new Set(patches.flatMap(p => (p.ops || []).filter(o => o.type !== 'OFF' && o.level !== 0).map(o => {
    if (o.type === 'DRUM') return 'drum:' + M.DRUM_MODELS[o.wave || 0];
    const models = (M.KINDS[o.type] || {}).models;
    if (models && !models[o.wave || 0]) return fittedKey(o.type, o.wave);
    return 'op:' + o.type + (models ? '.' + models[o.wave || 0] : '');
  })))];
};

export async function pages(all) {
  const { Play } = await ready(), index = json('synthbook/pages/index.json'), out = [];
  for (const s of index) for (const [id, p] of Object.entries(json('synthbook/pages/' + s.id + '.json'))) {
    const faults = [], keys = new Set();
    try {
      const has = new Set((await Play.settings(p.sound, p.set || {})).map(q => q.name));
      const song = Play.works(p.sound) || Play.machine(p.sound) || Play.pageOf(p.sound) ? null : await Play.bare(p.sound); // (a dial patch.x is a place in the sound: ui/synthbook/desk.js)
      for (const k of Object.keys(p.dials)) if (!has.has(k) && !(song && Play.placesOf(song, k).length)) faults.push('has a dial ' + k + ', which ' + p.sound + ' has not. It has ' + [...has].join(', '));
      for (const row of p.draw || []) for (const k of row.slice(1)) if (typeof k === 'string' && !(k in (p.dials || {}))) faults.push('draw names ' + k + ', which is not in dials');
      for (const n of [p.sound, ...p.of || []]) for (const k of await madeOf(n, all)) { if (!all.has(k)) faults.push('speaks for ' + k + ', which is not in the list'); keys.add(k); }
    } catch (e) { faults.push(e.message); }
    out.push({ id: s.id + '/' + id, section: s.id, title: p.title, keys: [...keys], faults, lacksDials: Object.keys(p.dials).length < 3 });
  }
  return out;
}

export async function list() {
  const all = await things(), known = new Map(all.map(t => [t.key, t])), got = await pages(known), has = new Set(got.flatMap(p => p.keys));
  return { pages: got, things: all, lacking: all.filter(t => !has.has(t.key)), sections: json('synthbook/pages/index.json') };
}
