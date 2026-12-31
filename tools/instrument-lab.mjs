// Compile the approved instrument declarations and ship the same SDK functions
// to the workstation's classic script loader. Run with --check in CI.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { FluentBundle, FluentResource } from '@fluent/bundle';
import ts from 'typescript-api';
import {
  SIX_INSTRUMENT_FAMILIES, MAIN_CONTROL_SLOTS,
  createInstrument, instrumentToSpl, readInstrumentSpec, readInstrumentState,
} from '../kits/instrument-kit/index.mjs';
import { declarations } from '../kits/instrument-kit/registry.mjs';
import { language } from './spl_tests.mjs';
import { modelVoices } from './model-zones.mjs';

/** @param {string} name */
const path = name => new URL('../' + name, import.meta.url);
/** @param {string} name */
const read = name => readFileSync(path(name), 'utf8');
const output = 'ui/kit/instrument-specs.js';
const ids = JSON.parse(read('kits/instrument-kit/instruments.json'));
if (!Array.isArray(ids) || ids.length === 0 || new Set(ids).size !== ids.length) {
  throw new Error('List each approved instrument ID exactly once');
}

// Only approved models reach the workstation. Match the actual sound bindings
// in order so a display pair cannot quietly switch to another parameter.
const voices = await modelVoices();
assert.deepEqual([...ids].sort(), Object.keys(voices).sort(), 'Instrument allowlist and model voices disagree');

/** @param {string} id @param {import('../kits/instrument-kit/index.js').InstrumentSpec} spec */
function checkBindings(id, spec) {
  const voice = voices[id];
  assert.equal(spec.id, id, id + ': wrong instrument ID');
  assert.equal(spec.family, voice.family, id + ': wrong family');
  assert.equal(spec.preview, voice.preview, id + ': wrong preview key');
  assert.equal(spec.controls.length, 8, id + ': expected eight controls');
  const keys = spec.controls.map(c => c.key);
  assert.deepEqual(keys, Object.keys(voice.bindings), id + ': control order differs from voice bindings');
  assert.deepEqual(Object.fromEntries(spec.controls.map(c => [c.key, [c.min, c.max]])), voice.limits, id + ': control limits differ');
  assert.deepEqual(Object.fromEntries(spec.controls.map(c => [c.key, c.def])), voice.defaults, id + ': control defaults differ');
}

// Use the workstation's icon and colour catalogue without bringing up a DOM.
const context = { S88Plain: {} };
runInNewContext(read('ui/kit/controls.js'), context, { filename: 'ui/kit/controls.js' });
const { ICONS, HUES } = context.S88Controls;
const { S88Spl } = language();
/** @type {Record<string,import('../kits/instrument-kit/index.js').InstrumentSpec>} */
const specs = {};
const alike = new Map(), wide = '0 127';
for (const id of ids) {
  if (typeof id !== 'string' || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(id)) throw new Error('Invalid instrument ID: ' + id);
  const source = read('ui/spl/instruments/' + id + '.spl');
  const spec = await readInstrumentSpec(source, S88Spl);
  checkBindings(id, spec);
  const {type,wave,voice,second,bindings}=voices[id];
  const instrument=createInstrument(spec);
  const limits = Object.fromEntries(spec.controls.map(({key, min, max}) => [key, [min, max]]));
  const definition = {
    family: spec.family, type, wave, limits, bindings, second: second?.type,
    slots: voice.inst?.zones ? voice.inst.slots ?? 8 : undefined,
  };
  const controls = Object.entries(limits).map(([key, l]) => [key, bindings[key], ...(l.join(' ') === wide ? [] : l)].join(' ')).join(', ');
  const { family, slots } = definition;
  if (!alike.has(controls)) alike.set(controls, []);
  alike.get(controls).push([id, Object.values(instrument.controls).join(':'), family, type, wave, ...(second || slots ? [voices[id].extra ? [second.type, ...voices[id].extra.map((/** @type {{type:string}} */ o)=>o.type)].join('+') : second?.type || '-'] : []), ...(slots ? [slots] : [])].join(' '));

  for (const control of spec.controls) {
    if (!Object.hasOwn(ICONS, control.icon ?? '')) throw new Error(id + ' uses an unknown icon: ' + control.icon);
    if (!Object.hasOwn(HUES, control.hue ?? '')) throw new Error(id + ' uses an unknown hue: ' + control.hue);
    for (const field of ['label', 'low', 'high']) {
      if (!Reflect.get(control,field)) throw new Error(id + '.' + control.key + ' needs ' + field);
    }
  }
  specs[id] = spec;
}

// The SPL is the sole source of ranges, default values and labels.
// Destinations are in display order, including the actual Silverfish slots.
const outputs = ['patch.level', 'op.fine'];
const filter = ['patch.cut', 'patch.res'];
const envelope = ['op.env.a', 'op.env.d'];
/** @type {Record<string,string[]>} */
const targets = {
  rack: ['rack.0','rack.1','rack.6','rack.7','rack.2','rack.3','rack.10','op.fine'],
  analog: [...filter,'op.sub','op.detune',...envelope,...outputs],
  cubic: [...filter,'op.pos','op.posY',...envelope,...outputs],
  fm: ['op.pos','op.fb','op.fm.103','op.fm.139','op.fm.105','op.posY',...outputs],
  sampler: [...filter,'op.start','patch.age','op.env.a','op.env.r',...outputs],
  drums: ['op.pos','patch.cut','patch.drive','patch.age','op.snap','op.env.d',...outputs],
  voice: [...filter,'patch.drive','patch.age',...envelope,'patch.level','op.singFine'],
};
/** @type {Record<string,{family:string;id:string;preview:number|undefined;path:string;bindings:unknown[];built?:unknown}>} */
const familyManifest = {};
const familyBundle = new FluentBundle('en');
assert.deepEqual(
  familyBundle.addResource(new FluentResource(read('ui/locales/en/family-lab.ftl'))),
  [],
  'ui/locales/en/family-lab.ftl must parse cleanly',
);
for (const familyId of [...SIX_INSTRUMENT_FAMILIES,'voice']) {
  const file = 'ui/spl/instruments/families/' + familyId + '.spl';
  const source = read(file);
  const spec = await readInstrumentSpec(source, S88Spl);
  assert.equal(spec.family, familyId);
  assert.equal(spec.id, familyId);
  specs[familyId] = spec;
  for (const control of spec.controls) {
    if (!control.icon || !Object.hasOwn(ICONS, control.icon ?? '')) throw new Error(familyId + ' uses an unknown icon: ' + String(control.icon));
    if (!control.hue || !Object.hasOwn(HUES, control.hue ?? '')) throw new Error(familyId + ' uses an unknown hue: ' + String(control.hue));
  }
  if (!spec.title || !spec.groups) throw new Error(familyId + ': missing title or groups');
  /** @type {string[]} */
  const msgIds = [
    spec.title,
    ...spec.groups.flatMap(g => [g.label, g.about]),
    ...spec.controls.flatMap(c => [c.label ?? '', c.low ?? '', c.high ?? '']),
  ];
  for (const msgId of msgIds) {
    assert.ok(msgId && familyBundle.getMessage(msgId)?.value, familyId + ': missing Fluent message ' + msgId);
  }
  const defaults = createInstrument(spec);
  assert.deepEqual(await readInstrumentState(source, spec, S88Spl), defaults, familyId + ': SPL initial state mismatch');
  const roundTripSpl = instrumentToSpl(defaults, spec);
  assert.deepEqual(await readInstrumentState(roundTripSpl, spec, S88Spl), defaults, familyId + ': SPL round-trip mismatch');
  const bindings = spec.controls.map(({key,min,max,def},index) => {
    const target = targets[familyId]?.[index];
    assert.ok(target && MAIN_CONTROL_SLOTS[index]);
    const unit = index === 6 ? 'dB' : index === 7 ? 'cents' :
      target.startsWith('op.env.') ? 'ms' : target === 'patch.cut' ? 'Hz' : '%';
    return { index, role: MAIN_CONTROL_SLOTS[index].role, key, target, unit, min, max, def };
  });
  familyManifest[familyId] = { family:familyId, id:familyId, path:file, preview:spec.preview, bindings };
}

// Select the physical controls by name. Leave the entire fitted model in the deep editor.
/** @type {Record<string,string[]>} */
const main = {};
// The same fitted keys can reach very different mechanisms (Kinds.cpp).
// Keep the fitted state intact. Choose the eight device controls here, before
// the app and the plug-in read the registry. Names follow the sounding field.
const drive = 'patch.drive', wear = 'patch.age', drift = 'patch.slop', touch = 'patch.modelVelocity';
/** @type {Record<string,string[]>} */
const panelLabels = {};
/** @type {Record<string,number>} */
const velocity = {};
/** @type {Record<string,number>} */
const players = {};
/** @param {string} id @param {string[]} fields @param {string} names */
function face(id,fields,names) {
  const labels=names.split(' ');
  assert.equal(labels.length,fields.length,id);
  panelLabels[id]=labels.map(name=>'family-lab-face-'+name);
  for(const key of panelLabels[id]) assert.ok(familyBundle.getMessage(key),key);
  const {bindings,voice}=voices[id];
  main[id]=fields.concat('level',bindings.tuning?'tuning':'tune').map(field=>{
    if(field.startsWith('patch.')) return field;
    if(bindings[field]) return 'model.'+field;
    assert.ok(field==='level'||field==='tune',id+' '+field);
    return field==='level'?'patch.level':'patch.tuningCents';
  });
  if(fields.includes(touch)) velocity[id]=voice.vel;
}

for (const id of ids) {
  const keys = Object.keys(voices[id].bindings);
  const used = new Set(['level','tune','tuning']);
  const take = (/** @type {string} */ choices) => {
    const key = choices.split(' ').find(k => keys.includes(k) && !used.has(k));
    if (key) used.add(key);
    return key;
  };
  const front = take('attack tongue knock click chiff strike fret touch valve handslevel');
  const tail = take('decay damping ring roll palm flutter scanner shake handspitch');
  const rest = keys.filter(k => !used.has(k));
  const six = [rest.shift(),rest.shift(),rest.shift(),rest.shift(),front || rest.shift(),tail || rest.shift()];
  assert.ok(six.every(Boolean),id);
  // Some touch and sympathetic controls are intentionally subtle or depend on
  // a second key. Keep them on the model, with a direct timbre control up front.
  const alt = new Map([['strings','patch.drive'],['sympathy','patch.drive'],['pulse','patch.age'],['knock','patch.drive']]);
  if(id==='nylon-guitar')alt.set('pick','patch.cut');
  main[id] = six.concat('level',keys.includes('tuning') ? 'tuning' : 'tune').map(k =>
    k && keys.includes(k) ? alt.get(k) ?? 'model.' + k : k === 'level' ? 'patch.level' : 'patch.tuningCents');
  const {type,wave}=voices[id];
  // The rock organ runs through the speaker graph, with a smoothed scanner.
  if(id==='rock-organ') main[id][5]=wear;
  if(type==='HAND') {
    // HAND owns its envelope and ignores operator velocity. Only selected
    // skin drums on this strip use the player's stroke variation.
    const skin=(wave>=6 && wave<=12) || wave===18;
    const variation=skin && wave!==9;
    const apart=wave<=1, metal=wave>=13 && wave<=15, rub=wave===16, jaw=wave===17;
    // Speed only changes a repeated shake, not the single bell stroke.
    const pitch=metal || wave===5;
    const pressure=skin || apart || jaw;
    const color=wave<=2?'room':wave<=5?'speed':rub?'wet':jaw?'mouth':'place';
    face(id,['stick',pressure?'press':wear,variation?'touch':drive,'pan',
      pitch?drift:'strike',rub?drift:'roll'],[
      rub?'rub':jaw?'pluck':'strike',apart?'spread':jaw?'breath':skin?'press':'wear',
      variation?'vary':'drive','pan',pitch?'drift':color,rub?'drift':'damp'].join(' '));
  }
  if(type==='FORMANT' || type==='WILD') {
    // These sound effects have neither a performing hand nor a bow.
    const fields=['stick','press',touch,'pan','strike','roll'];
    let names;
    switch(wave) {
      case 4: names='vowel spread touch pan size soft'; break;
      case 3: names='breath sweep touch pan shape size'; break;
      case 14: fields[5]=drive; names='slap flight touch pan distance drive'; break;
      case 15: names='power distance touch pan place echo'; break;
      case 16: fields[1]=wear; names='pace wear touch pan soft hall'; break;
      case 17: names='strike loose touch pan spread ring'; break;
      case 18: names='speed bright touch pan reach ring'; break;
      case 19: names='effort pitch touch pan mouth length'; break;
      case 20: fields[1]=wear; fields[2]='patch.crush'; fields[5]=drive; names='rise wear crush pan bright drive'; break;
      case 21: names='force grit touch pan seats length'; break;
      default: throw Error(id);
    }
    face(id,fields,names);
  }
  if(type==='PHYS' && (wave===3 || wave===6))
    face(id,['mallet',drift,wear,touch,'strike','decay'],'mallet drift wear touch place decay');
  if(type==='PHYS' && wave>=35 && wave<=42) {
    // posZ counts players. On bowed sections damp is late vibrato.
    const pizz=wave>=39;
    players[id]=pizz?4:8;
    face(id,['pressure','speed',pizz?touch:'place','body','open',drive],
      pizz?'finger players touch body open drive':'bow players place body open drive');
  }
  if(id==='string-quartet' || id==='sarangi')
    face(id,['pressure','speed','place','body','open',touch],'bow speed place body open touch');
  if(['bouzouki','cavaquinho','charango','qanun','santur'].includes(id))
    face(id,id==='santur'?['mallet','strike',drive,'body','strings','ring']:
      ['pick','pluck',drive,'body','strings','ring'],
      (id==='santur'?'mallet strike':'pick pluck')+' drive body strings ring');
}
const patches = JSON.parse(read('ui/presets/patches.json'));
const fm = patches.find((/** @type {{name:string}} */ p) => p.name === 'FM piano, 6-op').patch.ops[0].fm;
const seeds = {
  rack: {type:"TABLE",live:1,table:"SILVERFISH"},
  analog: {type:'OSC',wave:2,unison:2},
  cubic: {type:'TABLE',table:'ANALOG CUBE',posZ:64},
  sampler: {type:'SAMPLE',sample:'GRAND PIANO'},
  voice: {type:'VOICE',engine:5,voiceType:1,style:1},
  fm: {type:'FM6',fm},
  drums: {type:'DRUM',wave:0,keytrack:0},
};
// Compile the approved graph with the same rack compiler the workstation uses.
const { boot } = await import('../tests/headless.js');
const host = boot();
await host.ready;
const rack = await Reflect.get(window,"S88Racks").run(read('ui/spl/racks/silverfish.spl'), {
  lib: (/** @type {string} */ name) => {
    try { return read('ui/spl/libraries/modular/'+name+'.spl'); }
    catch { return read('ui/spl/libraries/'+name+'.spl'); }
  }
});
assert.ok(rack.ok,rack.error);
const {entry,op,patch,inserts,mode,name} = rack.built[0];
assert.deepEqual(entry.graph.moves.map((/** @type {{node:string}} */ m) => m.node.split('_').pop()).slice(0,11),
  ['cutoff','resonance','env','decay','accent','tune','wave','drive','wild','sweep','volume']);
assert.ok(familyManifest.rack);
familyManifest.rack.built = {entry,op,patch,inserts,mode,name};
// Keep each verbatim declaration once. The data-only subset is checked against
// the SPL interpreter above, including comments, field names and defaults.
const sources=Object.fromEntries(Object.entries(specs).map(([id,s])=>[id,s.source]));
// Rack voicings are measured separately, since they require the private engine.
// These are hand-selected bindings, stored once in the declaration block.
const racks = declarations.racks;
assert.ok(racks);
for (const [name,order] of Object.entries(racks.byTable)) {
  assert.ok((order.length===8 || name==="SYMPATHY" && !order.length) && order.every(k=>Number.isInteger(k) && k>=-3 && k<racks.params.length),name);
}
const compiled = {sources,main,panelLabels,velocity,players,seeds,families:familyManifest,racks};
const annotation = "/** @type {import('./spec.d.ts').InstrumentSources} */";
const data = 'const declarations = ' + JSON.stringify(compiled) + ';';
/** @param {string} file @param {string} text */
function emit(file, text) {
  if (process.argv.includes('--check')) assert.ok(read(file) === text, file + ' is stale');
  else writeFileSync(path(file), text);
}
const types = ['// BEGIN INSTRUMENTS', '// Generated by tools/instrument-lab.mjs.', 'const admissionRows = ['];
for (const [controls, who] of alike) types.push('  ' + JSON.stringify([controls, who.join(', ')]) + ',');
const operator=read('kits/instrument-kit/spec.mjs').split('function operatorFamily(op) {')[1]?.split('\n}')[0];
assert.ok(operator);
types.push('];', 'const starterRows = [');
for (const [id,entry] of Object.entries(familyManifest)) {
  const controls=specs[id]?.controls.map(c=>[c.key,'-',c.min,c.max].join(' ')).join(', ');
  types.push('  '+JSON.stringify([controls,id+' 0 '+entry.family+' starter 0'])+',');
}
types.push('];','M.operatorFamily = op => {'+operator+'\n};','// END INSTRUMENTS');
const model='ui/model.js';
emit(model,read(model).replace(/\/\/ BEGIN INSTRUMENTS[\s\S]*?\/\/ END INSTRUMENTS/,types.join('\n')));
const sdk = ts.transpileModule(read('kits/instrument-kit/spec.mjs'), {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext,
    newLine: ts.NewLineKind.LineFeed, removeComments: false,
  },
}).outputText
  .replace(/import\(['"]\.\/index\.d\.ts['"]\)/g, "import('../../kits/instrument-kit/index.js')")
  .replace(/^import .*$/gm, '').replace(/^export /gm, '');
const code = [
  '// Generated by node tools/instrument-lab.mjs. Edit the SPL declaration or InstrumentKit.',
  'window.S88InstrumentKit = (function () {',
  "'use strict';",
  annotation.replace('./spec.d.ts','../../kits/instrument-kit/spec.js'), data, sdk.trimEnd(),
  'return { projectNativeSound, controlEdits, instrumentPanel, soundIssue, instrumentRegistry, instrumentId, controlEdit, INSTRUMENT_FAMILIES, SIX_INSTRUMENT_FAMILIES, MAIN_CONTROL_SLOTS, createInstrument, readInstrumentSpec, readInstrumentState, instrumentToSpl, validateMainControlLayout, formatControlValue, projectFamilyControls, extractFamilyControls };',
  '})();',
  'window.S88DrumZones = ' + JSON.stringify(voices['gm-kit'].voice.inst.zones.map(
    ({ lo, inst, rackPair }) => [lo, inst.instrument, rackPair]), null, 2) + ';',
  'window.S88InstrumentSpecs = Object.fromEntries(Object.values(window.S88InstrumentKit.instrumentRegistry).filter(e => !e.seed).map(e => [e.spec.id,e.spec]));',
  'window.S88InstrumentFamilies = Object.fromEntries(Object.values(window.S88InstrumentKit.instrumentRegistry).filter(e => e.seed).map(e=>[e.id,e]));', '',
].join('\n');
const browser = {window:{S88InstrumentKit:{instrumentRegistry:{}}}};
runInNewContext(code,browser);
for (const [id,entry] of Object.entries(browser.window.S88InstrumentKit.instrumentRegistry))
  assert.deepEqual(JSON.parse(JSON.stringify(Reflect.get(entry,'spec'))),JSON.parse(JSON.stringify(specs[id])),id);
emit(output,code);
