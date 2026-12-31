import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { FluentBundle, FluentResource } from '@fluent/bundle';
import { InstrumentKit } from '../kits/index.mjs';
import {
  MAIN_CONTROL_SLOTS,
  SIX_INSTRUMENT_FAMILIES,
  createInstrument,
  extractFamilyControls,
  formatControlValue,
  instrumentToSpl,
  projectFamilyControls,
  readInstrumentSpec,
  readInstrumentState,
  validateMainControlLayout,
} from '../kits/instrument-kit/index.mjs';
import { glass } from './gestures/glass.mjs';
import { language } from '../tools/spl_tests.mjs';
import { A, C, Doc, M, O, init, engine, Hosts } from './hosts-kit.mjs';
import patchesBank from '../ui/presets/patches.json' with { type: 'json' };

/**
 * @typedef {import('../kits/instrument-kit/index.d.ts').SixInstrumentFamily} SixInstrumentFamily
 * @typedef {import('../kits/instrument-kit/index.d.ts').FamilyInstrumentEntry} FamilyInstrumentEntry
 * @typedef {import('../kits/instrument-kit/index.d.ts').MainControlBinding} MainControlBinding
 * @typedef {import('../kits/instrument-kit/index.d.ts').PatchControlValues} PatchControlValues
 * @typedef {import('../kits/instrument-kit/index.d.ts').InstrumentSpec} InstrumentSpec
 * @typedef {{ validate(song: unknown): string[]; checkOp(doc: unknown, op: unknown): string[]; patch: { fields: { n9Mat?: object; n9Input?: object; algo?: object } } }} SongSchema
 */

/**
 * @param {unknown} value
 * @returns {value is SongSchema}
 */
function isSongSchema(value) {
  if (!value || typeof value !== 'object') return false;
  const validate = Reflect.get(value, 'validate');
  const patch = Reflect.get(value, 'patch');
  return typeof validate === 'function' && !!patch && typeof patch === 'object' && !!Reflect.get(patch, 'fields');
}
const rawSchema = Reflect.get(window, 'S88Schema');
if (!isSongSchema(rawSchema)) throw new Error('Expected window.S88Schema from headless boot');
const schema = rawSchema;

const { S88Spl } = language();
/** @param {string} rel */
const read = rel => readFileSync(new URL('../' + rel, import.meta.url), 'utf8');

const manifest = Object.fromEntries(SIX_INSTRUMENT_FAMILIES.map(id=>[id,InstrumentKit.instrumentRegistry[id]]));

/** @type {{ S88InstrumentKit?: typeof import('../kits/instrument-kit/index.mjs'); S88InstrumentSpecs?: Record<string, InstrumentSpec & { readonly source: string }>; S88InstrumentFamilies?: Record<SixInstrumentFamily, FamilyInstrumentEntry> }} */
const browserWindow = {};
runInNewContext(read('ui/kit/instrument-specs.js'), { window: browserWindow });
if (!browserWindow.S88InstrumentKit || !browserWindow.S88InstrumentSpecs || !browserWindow.S88InstrumentFamilies) {
  throw new Error('Expected S88InstrumentKit, S88InstrumentSpecs, and S88InstrumentFamilies from ui/kit/instrument-specs.js');
}
const browserKit = browserWindow.S88InstrumentKit;
const bundledSpecs = browserWindow.S88InstrumentSpecs;
const bundledFamilies = browserWindow.S88InstrumentFamilies;

/** @type {{ S88Plain: Record<string, never>; S88Controls?: { ICONS: Record<string, string>; HUES: Record<string, string> } }} */
const controlsCtx = { S88Plain: {} };
runInNewContext(read('ui/kit/controls.js'), controlsCtx, { filename: 'ui/kit/controls.js' });
if (!controlsCtx.S88Controls) throw new Error('Expected S88Controls from ui/kit/controls.js');
const { ICONS, HUES } = controlsCtx.S88Controls;

/** @type {{ S88Words?: { en?: string[] } }} */
const l10nRoot = {};
runInNewContext(read('ui/lib/l10n/catalog-en.js'), { globalThis: l10nRoot });

/** @param {unknown} err @param {string} code @param {string} [path] */
function isTaggedError(err, code, path) {
  if (!(err instanceof Error)) return false;
  const rec = new Map(Object.entries(err));
  if (rec.get('code') !== code) return false;
  return path === undefined || rec.get('path') === path;
}

test('all six families are declared in SPL, registered in InstrumentKit, and bundled for the workstation', async () => {
  assert.deepEqual([...SIX_INSTRUMENT_FAMILIES], ['rack', 'analog', 'cubic', 'fm', 'sampler', 'drums']);
  assert.equal(InstrumentKit.SIX_INSTRUMENT_FAMILIES, SIX_INSTRUMENT_FAMILIES);
  assert.equal(InstrumentKit.MAIN_CONTROL_SLOTS, MAIN_CONTROL_SLOTS);
  assert.deepEqual(Object.keys(manifest), [...SIX_INSTRUMENT_FAMILIES]);
  assert.deepEqual(Object.keys(bundledFamilies), [...SIX_INSTRUMENT_FAMILIES,'voice']);
  assert.equal(existsSync(new URL('../kits/instrument-kit/families.json',import.meta.url)),false);
  assert.deepEqual([...browserKit.SIX_INSTRUMENT_FAMILIES], [...SIX_INSTRUMENT_FAMILIES]);
  assert.deepEqual(JSON.parse(JSON.stringify(browserKit.MAIN_CONTROL_SLOTS)), JSON.parse(JSON.stringify(MAIN_CONTROL_SLOTS)));

  /** @type {{ instruments: Array<{ id: string }> }} */
  const scriptsIndex = JSON.parse(read('ui/spl/scripts.json'));
  const indexedInstruments = new Set(scriptsIndex.instruments.map(item => item.id));

  for (const familyId of SIX_INSTRUMENT_FAMILIES) {
    const entry = manifest[familyId];
    assert.ok(entry);
    const bundled = bundledFamilies[familyId];
    assert.equal(entry.family, familyId);
    assert.equal(entry.id, familyId);
    assert.equal(entry.path, `ui/spl/instruments/families/${familyId}.spl`);
    assert.ok(indexedInstruments.has(familyId), `${familyId} should appear in ui/spl/scripts.json`);

    const source = read(entry.path);
    const spec = await readInstrumentSpec(source, S88Spl);
    assert.deepEqual(JSON.parse(JSON.stringify(bundled.spec)), JSON.parse(JSON.stringify(spec)));
    assert.deepEqual(JSON.parse(JSON.stringify(bundled.bindings)), JSON.parse(JSON.stringify(entry.bindings)));
    assert.equal(bundled.preview, entry.preview);
    assert.equal(spec.family, familyId);
    assert.equal(spec.id, familyId);
    assert.equal(spec.source, source);
    assert.deepEqual(await readInstrumentState(source, spec, S88Spl), createInstrument(spec));
  }
});

test('every family places eight main controls in the same standardized positions with valid units, icons, hues and English copy', () => {
  const ftl = read('ui/locales/en/family-lab.ftl');
  const bundle = new FluentBundle('en');
  assert.deepEqual(bundle.addResource(new FluentResource(ftl)), []);

  const catalogBundle = new FluentBundle('en');
  const enSources = l10nRoot.S88Words?.en ?? [];
  assert.ok(enSources.length > 0);
  for (const src of enSources) {
    assert.deepEqual(catalogBundle.addResource(new FluentResource(src)), []);
  }

  assert.deepEqual(
    MAIN_CONTROL_SLOTS.map(s => [s.index, s.group, s.role]),
    [
      [0, 0, 'tone'],
      [1, 0, 'edge'],
      [2, 1, 'voice_a'],
      [3, 1, 'voice_b'],
      [4, 2, 'attack'],
      [5, 2, 'decay'],
      [6, 3, 'level'],
      [7, 3, 'tune'],
    ],
  );

  for (const familyId of SIX_INSTRUMENT_FAMILIES) {
    const { spec, bindings } = bundledFamilies[familyId];
    const report = validateMainControlLayout(spec, bindings);
    assert.equal(report.ok, true, `${familyId}: ${JSON.stringify(report.issues)}`);
    assert.equal(report.issues.length, 0);
    if (!spec.groups || !spec.title) throw new Error(`${familyId}: missing groups or title`);
    assert.equal(spec.groups.length, 4);
    assert.equal(spec.controls.length, 8);
    assert.equal(bindings.length, 8);

    const levelCtrl = spec.controls[6];
    const levelBind = bindings[6];
    const tuneCtrl = spec.controls[7];
    const tuneBind = bindings[7];
    if (!levelCtrl || !levelBind || !tuneCtrl || !tuneBind) {
      throw new Error(`${familyId}: missing standardized level or tune slots`);
    }

    // Every family puts Level in slot 6 (dB) and Tune in slot 7 (-50..50 cents)
    assert.equal(levelCtrl.key, 'level');
    assert.equal(levelBind.role, 'level');
    assert.equal(levelBind.unit, 'dB');
    assert.equal(tuneCtrl.key, 'tune');
    assert.equal(tuneBind.role, 'tune');
    assert.equal(tuneBind.unit, 'cents');
    assert.equal(tuneCtrl.min, -50);
    assert.equal(tuneCtrl.max, 50);
    assert.equal(tuneCtrl.def, 0);

    for (let i = 0; i < 8; i++) {
      const slot = MAIN_CONTROL_SLOTS[i];
      const ctrl = spec.controls[i];
      const bind = bindings[i];
      if (!slot || !ctrl || !bind) throw new Error(`${familyId}: missing slot ${i}`);
      assert.equal(bind.index, slot.index);
      assert.equal(bind.role, slot.role);
      assert.equal(bind.key, ctrl.key);
      assert.equal(bind.min, ctrl.min);
      assert.equal(bind.max, ctrl.max);
      assert.equal(bind.def, ctrl.def);
      assert.ok(ctrl.icon && Object.hasOwn(ICONS, ctrl.icon), `${familyId}.${ctrl.key}: unknown icon ${String(ctrl.icon)}`);
      assert.ok(ctrl.hue && Object.hasOwn(HUES, ctrl.hue), `${familyId}.${ctrl.key}: unknown hue ${String(ctrl.hue)}`);

      for (const sampleVal of [bind.min, bind.def, bind.max]) {
        const text = formatControlValue(bind, sampleVal);
        assert.equal(typeof text, 'string');
        assert.ok(text.length > 0);
        if (bind.unit === 'Hz') assert.match(text, /\b(?:Hz|kHz)$/);
        else if (bind.unit === 'ms') assert.match(text, /\b(?:ms|s)$/);
        else if (bind.unit === 'dB') assert.match(text, /dB$/);
        else if (bind.unit === 'cents') assert.match(text, /cents$/);
        else if (bind.unit === '%') assert.match(text, /%$/);
      }
    }

    const msgIds = [
      spec.title,
      ...spec.groups.flatMap(g => [g.label, g.about]),
      ...spec.controls.flatMap(c => [c.label ?? '', c.low ?? '', c.high ?? '']),
    ];
    for (const id of msgIds) {
      assert.ok(id && bundle.getMessage(id)?.value, `${familyId}: missing ${id} in family-lab.ftl`);
      assert.ok(id && catalogBundle.getMessage(id)?.value, `${familyId}: missing ${id} in catalog-en.js`);
    }
  }
});

test('projectFamilyControls and extractFamilyControls round-trip cleanly across all ranges without mutating inputs', async () => {
  for (const familyId of SIX_INSTRUMENT_FAMILIES) {
    const { spec, bindings } = bundledFamilies[familyId];
    for (const pick of ['min', 'def', 'mid', 'max']) {
      /** @type {Record<string, number>} */
      const overrides = {};
      for (const c of spec.controls) {
        overrides[c.key] = pick === 'min' ? c.min
          : pick === 'max' ? c.max
          : pick === 'def' ? c.def
          : Math.trunc((c.min + c.max) / 2);
      }
      const state = createInstrument(spec, overrides);
      const frozenState = Object.freeze({ ...state, controls: Object.freeze({ ...state.controls }) });
      const frozenBindings = Object.freeze(bindings.map(b => Object.freeze({ ...b })));

      const projected = projectFamilyControls(frozenState, frozenBindings);
      const restored = extractFamilyControls(spec, frozenBindings, projected);
      assert.deepEqual(restored, state, `${familyId} (${pick}) projection round-trip failed`);

      const compactSpl = instrumentToSpl(state);
      const fullSpl = instrumentToSpl(state, spec);
      assert.deepEqual(await readInstrumentState(compactSpl, spec, S88Spl), state);
      assert.deepEqual(await readInstrumentState(fullSpl, spec, S88Spl), state);
    }
  }

  // Exact 1-to-1 bijection across every integer step for envelope ms and signed rack tune
  const analog = bundledFamilies.analog;
  for (let v = 0; v <= 100; v++) {
    const state = createInstrument(analog.spec, { attack: v, decay: v });
    const projected = projectFamilyControls(state, analog.bindings);
    const extracted = extractFamilyControls(analog.spec, analog.bindings, projected);
    assert.equal(extracted.controls['attack'], v, `attack ${v} failed bijection`);
    assert.equal(extracted.controls['decay'], v, `decay ${v} failed bijection`);
  }

  const rack = bundledFamilies.rack;
  for (let cents = -50; cents <= 50; cents++) {
    const state = createInstrument(rack.spec, { tune: cents });
    const projected = projectFamilyControls(state, rack.bindings);
    assert.equal(projected.ops?.[0]?.fine, cents);
    assert.equal(projected.rack?.[7],state.controls.drive,'Drive must stay put');
    const extracted = extractFamilyControls(rack.spec, rack.bindings, projected);
    assert.equal(extracted.controls['tune'], cents, `rack tune ${cents} failed bijection`);
  }
});

test('layout validation and control helpers reject malformed inputs with typed errors or structured issues', () => {
  const analog = bundledFamilies.analog;
  const firstBinding = analog.bindings[0];
  if (!firstBinding) throw new Error('Expected binding at slot 0');

  // Invalid call boundaries throw typed Kit errors
  assert.throws(
    () => Reflect.apply(validateMainControlLayout, undefined, [null]),
    err => err instanceof TypeError && isTaggedError(err, 'INVALID_TYPE', 'spec'),
  );
  assert.throws(
    () => Reflect.apply(validateMainControlLayout, undefined, [analog.spec, 'bad']),
    err => err instanceof TypeError && isTaggedError(err, 'INVALID_TYPE', 'bindings'),
  );
  assert.throws(() => formatControlValue(firstBinding, 128), err => err instanceof RangeError && isTaggedError(err, 'OUT_OF_RANGE', 'value'));
  assert.throws(() => formatControlValue(firstBinding, 12.5), err => err instanceof TypeError && isTaggedError(err, 'INVALID_TYPE', 'value'));
  assert.throws(
    () => projectFamilyControls({ family: 'analog', id: 'analog', controls: { cutoff: 78 } }, analog.bindings),
    err => err instanceof TypeError && isTaggedError(err, 'MISSING_FIELD'),
  );
  assert.throws(
    () => extractFamilyControls(analog.spec, analog.bindings, { cut: Number.NaN }),
    err => err instanceof TypeError && isTaggedError(err, 'INVALID_TYPE', 'patch.cut'),
  );

  // Structural spec/binding layout mistakes are collected cleanly without throwing
  const swappedControls = [...analog.spec.controls];
  const slot6 = swappedControls[6];
  const slot7 = swappedControls[7];
  if (!slot6 || !slot7 || !analog.spec.groups) throw new Error('Expected slots 6, 7 and groups');
  swappedControls[6] = slot7;
  swappedControls[7] = slot6;
  const badReport = validateMainControlLayout(
    { ...analog.spec, controls: swappedControls, groups: analog.spec.groups.slice(0, 3) },
    analog.bindings,
  );
  assert.equal(badReport.ok, false);
  assert.ok(badReport.issues.some(i => i.path === 'spec.groups'));
  assert.ok(badReport.issues.some(i => i.path === 'spec.controls[6]' && i.code === 'INVALID_SLOT'));
  assert.ok(badReport.issues.some(i => i.path === 'spec.controls[7]' && i.code === 'INVALID_SLOT'));
  assert.ok(badReport.issues.some(i => i.path === 'bindings[6].key' && i.code === 'MISMATCH'));
});

const registry = InstrumentKit.instrumentRegistry;
const starters = Object.values(registry).filter(e => e.seed || e.id === 'concert-grand');

test('fitted strips keep the stored gesture and read the physical control at home', () => {
  /** @param {string} id */
  function fitted(id) {
    const entry = registry[id];
    assert.ok(entry);
    return {instrument:createInstrument(entry.spec)};
  }
  for (const id of ['tap-shoes','guiro','gong-ageng','choir-aahs','helicopter','gunshot','applause']) {
    const sound = fitted(id);
    const panel = InstrumentKit.instrumentPanel(sound);
    assert.equal(new Set(panel.map(d => d.binding.target)).size,8,id);
    assert.ok(!panel.some(d => d.binding.target === 'model.touch'),id);
    assert.deepEqual(InstrumentKit.projectNativeSound(sound),sound);
  }
  const rotor = fitted('helicopter');
  assert.equal(InstrumentKit.instrumentPanel(rotor)[2]?.value,75);
  assert.equal(InstrumentKit.projectNativeSound(rotor,{velocity:40}).modelVelocity,40);
  for (const id of ['string-ensemble','pizzicato-strings']) {
    const sound = fitted(id);
    sound.instrument.controls.speed = 110;
    const players = InstrumentKit.instrumentPanel(sound)[1];
    assert.ok(players);
    assert.equal(formatControlValue(players.binding,players.value),id==='string-ensemble'?'7':'4');
    assert.deepEqual(InstrumentKit.projectNativeSound(sound),sound);
    assert.equal(InstrumentKit.projectNativeSound(sound,{players:2}).instrument?.controls.speed,16);
  }
  const organ = fitted('drawbar-organ');
  organ.instrument.controls.scanner = 38;
  const scan = InstrumentKit.instrumentPanel(organ)[5];
  assert.ok(scan);
  assert.equal(formatControlValue(scan.binding,scan.value),'Vibrato');
  assert.deepEqual(InstrumentKit.projectNativeSound(organ),organ);
  assert.equal(InstrumentKit.projectNativeSound(organ,{scan:2}).instrument?.controls.scanner,100);
});

test('every registered panel binds the actual eight destinations and refuses relabelling', () => {
  assert.equal(Object.keys(registry).length,177);
  assert.deepEqual(new Set(starters.map(e => e.family)),new Set(InstrumentKit.INSTRUMENT_FAMILIES));
  for (const entry of Object.values(registry)) {
    const {panel,bindings} = entry;
    if (!entry.seed) {
      assert.deepEqual(new Set([...panel.controls,...entry.extra??[]].filter(c=>entry.spec.controls.includes(c))),new Set(entry.spec.controls));
      assert.equal(panel.groups?.[3]?.label,'family-lab-pair-output');
    }
    assert.ok(validateMainControlLayout(panel,bindings).ok,entry.id);
    assert.equal(bindings[6]?.key,'level');
    assert.match(bindings[7]?.key ?? '',/^tun(e|ing)$/);
    const wrong = bindings.map((b,i) => ({...b,target:bindings[7-i]?.target ?? ''}));
    assert.equal(validateMainControlLayout(panel,wrong).ok,false);
    const state = createInstrument(panel);
    assert.throws(()=>projectFamilyControls(state,wrong));
    const patch = projectFamilyControls(state,bindings);
    assert.deepEqual(extractFamilyControls(panel,bindings,patch).controls,state.controls);
    for (const other of starters) {
      if (entry.id === other.id) continue;
      assert.throws(()=>extractFamilyControls(other.panel,other.bindings,patch));
      assert.throws(()=>projectFamilyControls({...state,id:other.id,family:other.family},bindings));
    }
  }
});

/** @param {number} note */
async function hear(note) {
  const e = await engine(Hosts.expand(M.song));
  e.call('noteOn',0,note,100);
  const a = e.stereo(.5);
  e.call('noteOff',0,note,64);
  const b = e.stereo(.2);
  return Float32Array.from([...a.l,...a.r,...b.l,...b.r]);
}

function device() {
  const {win,root} = glass(['ui/kit/plain.js','ui/sound-kinds.js','ui/daw-devices.js'], {
    innerWidth:1360, S88:M, S88App:A, S88Ops:O, S88Hosts:Hosts, S88InstrumentKit:InstrumentKit,
    S88DawTracks:{}, S88DawMixing:()=>({}), S88L10n:{t:String,fromKey:String}
  });
  const h = Reflect.get(win,'S88Plain').h;
  /** @type {{set:(v:number,drag:string)=>void,value:number}[]} */
  const knobs = [];
  const dock = Reflect.get(win,'S88DawDevices')({
    U:{t:0,pad:0,open:new Set()}, TR:{midiInto:()=>-1}, nice:String, color:String, tint:String,
    edit:A.editBy,
    /** @param {string} _label @param {unknown[]} _path @param {typeof knobs[number]} options */
    K(_label,_path,options) { knobs.push(options); return h('div'); },
    D:{
      /** @param {HTMLElement} body @param {object[]} cards */
      lay(body,cards) { cards.forEach(()=>body.append(h('div'))); }
    }
  });
  return {picker:Reflect.get(win,'S88SoundKinds'),draw() {
    knobs.length = 0;
    dock.draw(root);
    assert.equal(knobs.length,8);
    return knobs;
  }};
}

test('picker previews mount the same native devices as the declarations',async () => {
  const {picker,draw} = device();
  const items = picker.starters();
  assert.equal(items.length,8);
  for (const item of items) {
    await init(1);
    const put = await picker.itemOps(0,item);
    assert.ok(Doc.dispatch(put(M.song),{label:item.ref}));
    const tr = M.song.tracks[0], patch = tr.mode === 3 ? tr.kit[0] : tr.patch;
    assert.equal(InstrumentKit.instrumentId(patch),item.ref);
    assert.deepEqual(draw().map(k=>k.value),InstrumentKit.instrumentPanel(patch).map(c=>c.value));
  }
});

test('SPL, named sound, load, native controls, undo, redo and reopening sound the same in WASM',async () => {
  const dock = device();
  for (const entry of starters) {
    const {id,spec,bindings,preview,panel} = entry;
    await init(1);
    const before = JSON.stringify(M.song);
    const run = await A.splRun(spec.source);
    assert.ok(run.ok,id+' '+run.error);
    assert.notEqual(JSON.stringify(M.song),before,id);
    const after = JSON.stringify(M.song);
    assert.equal(C.exec('edit.undo'),true);
    assert.deepEqual(M.song,JSON.parse(before),id+' undo');
    assert.equal(C.exec('edit.redo'),true);
    assert.deepEqual(M.song,JSON.parse(after),id+' redo');
    assert.deepEqual(schema.validate(M.song),[],id);
    const baseline = await hear(preview);
    assert.ok(baseline.every(Number.isFinite) && baseline.some(x=>Math.abs(x)>.001),id+' is silent');
    assert.ok(Doc.load(JSON.parse(after)));
    assert.deepEqual(await hear(preview),baseline,id+' reopened');
    const path = id === 'drums' ? ['tracks',0,'kit',0] : ['tracks',0,'patch'];
    const live = () => O.get(M.song,path);
    assert.equal(InstrumentKit.instrumentId(live()),id);
    const state = extractFamilyControls(panel,bindings,live());
    assert.deepEqual(projectFamilyControls(state,bindings),live(),id);
    const dials = InstrumentKit.instrumentPanel(live());
    assert.equal(dials.length,8);
    for (const {binding} of dials) {
      /** @param {number} value */
      const render = async value => {
        const change = InstrumentKit.controlEdit(binding,value);
        const prior = JSON.stringify(M.song);
        const dial = dock.draw()[binding.index];
        assert.ok(dial);
        dial.set(value,id+'.'+binding.key);
        assert.deepEqual(M.song,O.apply(JSON.parse(prior),O.set(path.concat(change.path),change.value)),id+'.'+binding.key);
        assert.equal(extractFamilyControls(panel,bindings,live()).controls[binding.key],value);
        const audio = await hear(preview);
        assert.ok(audio.every(Number.isFinite));
        Doc.undo();
        assert.deepEqual(M.song,JSON.parse(prior));
        return audio;
      };
      const min = await render(binding.min), max = await render(binding.max);
      assert.ok(min.some((x,i)=>Math.abs(x-Number(max[i]))>.001),id+'.'+binding.key);
    }
    assert.ok(Doc.load(JSON.parse(before)));
    assert.ok(await C.exec('instrument.load',{id,t:0}),id);
    assert.deepEqual(await hear(preview),baseline,id+' load');
    assert.ok(Doc.load(JSON.parse(before)));
    const instrument = createInstrument(spec);
    assert.ok(C.exec('sound.put',{sound:{patch:{instrument}}}),id);
    assert.deepEqual(await hear(preview),baseline,id+' put');
    const raw = JSON.parse(before);
    raw.tracks[0].mode = 0;
    raw.tracks[0].patch = {instrument};
    assert.ok(Doc.load(raw),id+' named open');
    assert.equal(InstrumentKit.instrumentId(live()),id);
    assert.deepEqual(schema.validate(M.song),[],id);
  }
});

test('a native view keeps exact times, sample and grain state and changes only one field', async () => {
  for (const name of ['Fat saw bass','Grain piano','Grain choir','Bell dust','FM piano, 6-op','Grand piano, sampled']) {
    const original = M.patch(patchesBank.find(x=>x.name===name)?.patch);
    const id = InstrumentKit.instrumentId(original);
    const entry = id && registry[id];
    assert.ok(entry);
    const view = extractFamilyControls(entry.panel,entry.bindings,original);
    assert.equal(JSON.stringify(projectFamilyControls(view,entry.bindings)),JSON.stringify(original));
    for (const declaration of [undefined,entry.panel]) {
      const source = instrumentToSpl(view,declaration);
      /** @type {import('../kits/instrument-kit/index.d.ts').InstrumentState} */
      const saved = await readInstrumentState(source,entry.panel,S88Spl);
      assert.equal(JSON.stringify(projectFamilyControls(saved,entry.bindings)),JSON.stringify(original),name);
      if (name === 'Fat saw bass') {
        await init(1);
        const run = await A.splRun(source);
        assert.ok(run.ok,run.error);
        assert.deepEqual(M.song.tracks[0].patch,original);
      }
    }
    view.controls.level = 37;
    assert.deepEqual(projectFamilyControls(view,entry.bindings),{...original,level:37});
  }
});

test('native SPL snapshots keep the complete drum kit and rack graph and reject retagging',async () => {
  for (const id of ['drums','rack']) {
    await init(1);
    assert.ok(await C.exec('instrument.load',{id}));
    const entry = registry[id], tr = M.song.tracks[0];
    assert.ok(entry);
    const native = id === 'drums' ? {kit:tr.kit} :
      {...tr.patch,graph:M.song.micro[Hosts.at(M.song,0).design].graph};
    const view = extractFamilyControls(entry.panel,entry.bindings,native);
    const source = instrumentToSpl(view);
    const saved = await readInstrumentState(source,entry.panel,S88Spl);
    assert.equal(JSON.stringify(projectFamilyControls(saved,entry.bindings)),JSON.stringify(native));
    const original = JSON.stringify(M.song);
    const bad = source.replace('let instrument_native = ', 'let instrument_native = "null" # ');
    assert.equal((await A.splRun(bad)).ok,false);
    assert.equal(JSON.stringify(M.song),original);
    assert.throws(()=>instrumentToSpl({...view,id:'voice',family:'voice'}));
  }
});

test('invalid open, in-place retagging and nested legacy edits are refused without losing the song',async () => {
  await init(1);
  assert.ok(await C.exec('instrument.load',{id:'analog'}));
  const before = JSON.stringify(M.song), n = Doc.history.length;
  for (const id of ['missing','analog','concert-grand']) {
    const raw = JSON.parse(before);
    raw.tracks[0].patch = {instrument:{id,family:'voice',controls:{}}};
    assert.equal(Doc.load(raw),false);
    assert.equal(C.exec('sound.put',{sound:{patch:raw.tracks[0].patch}}),false);
  }
  assert.equal(C.when('op.kind',{k:0,type:'SAMPLE'}),false);
  assert.equal(C.when('op.shape',{k:0,table:'ANALOG CUBE'}),false);
  assert.equal(C.when('op.put',{k:0,op:{type:'TABLE',table:'ANALOG CUBE'}}),false);
  assert.equal(C.exec('sound.put',{sound:{patch:{...M.song.tracks[0].patch,algo:3}}}),false);
  assert.equal(C.exec('preset.load',{for:'patch',name:'Touch matrix'}),false);
  assert.equal(C.exec('sound.put',{sound:{patch:{...M.song.tracks[0].patch,n9Mat:[[0,1,1,50]]}}}),false);
  assert.equal(JSON.stringify(M.song),before);
  assert.equal(Doc.history.length,n);
  const old = JSON.parse(before);
  old.tracks[0].patch = M.patch({ops:[M.op({type:'FM4'})],n9Mat:[[0,1,1,50]]});
  assert.ok(Doc.load(old));
  const saved = JSON.stringify(M.song), audio = await hear(60);
  assert.ok(audio.some(x=>Math.abs(x)>.001));
  assert.equal(C.when('fm.value',{k:0,i:0,value:2}),false);
  assert.match(C.whyNot('fm.value',{k:0,i:0,value:2}),/read-only/);
  for (const path of [['ops',0,'fm',0],['n9Mat',0,3],['algo']])
    assert.equal(Doc.dispatch([O.set(['tracks',0,'patch',...path],2)],{label:'retired'}),false);
  assert.ok(await C.exec('instrument.load',{id:'analog'}));
  Doc.undo();
  assert.deepEqual(M.song,JSON.parse(saved));
  assert.deepEqual(await hear(60),audio);
});

test('existing Model Lab instruments, Granular, and five modeled instruments remain intact while Neural 9 and four-op FM authoring are retired', () => {
  // 1. All Model Lab specs intact
  /** @type {string[]} */
  const approved = JSON.parse(read('kits/instrument-kit/instruments.json'));
  assert.equal(approved.length, 170);
  assert.deepEqual(Object.keys(bundledSpecs), approved);

  // 2. Five new modeled instruments remain registered and intact
  /** @type {Record<string, { family: string }>} */
  const voices = JSON.parse(read('tools/model-lab-voices.json'));
  for (const id of ['cornett', 'shehnai', 'blown-bottle', 'whistle', 'melodic-tom']) {
    assert.ok(approved.includes(id), `${id} missing from instruments.json`);
    assert.ok(Object.hasOwn(voices, id), `${id} missing from model-lab-voices.json`);
    assert.ok(Object.hasOwn(bundledSpecs, id), `${id} missing from S88InstrumentSpecs`);
  }

  // 3. Granular stays intact
  assert.ok(M.OPTYPES.includes('SPECTRA'));
  assert.ok(M.KINDS.SPECTRA.models.includes('GRAINS'));
  for (const name of ['Grain piano', 'Grain choir', 'Bell dust']) {
    const preset = patchesBank.find(p => p.name === name);
    assert.ok(preset, `Granular preset "${name}" must stay intact`);
    assert.equal(preset.patch.ops?.[0]?.type, 'SPECTRA');
  }

  // 4. Neural 9 authoring is retired (read-only legacy playback compat remains)
  assert.equal(existsSync(new URL('../ui/spl/instruments/neural-morph.spl', import.meta.url)), false);
  assert.equal(existsSync(new URL('../ui/spl/instruments/hybrids/neural-reed-synth.spl', import.meta.url)), false);
  assert.equal(existsSync(new URL('../ui/spl/instruments/hybrids/glass-choir-pluck.spl', import.meta.url)), false);
  assert.match(read('ui/spl/presets/programs/programs.spl'), /let presets = \[\]/);
  assert.match(read('ui/spl/presets/recipes/recipes.spl'), /let presets = \[\]/);
  assert.match(read('ui/room-neuron.js'), /neuron-retired-title/);
  /** @type {{ S88SoundKinds?: { IDS: string[] } }} */
  const kindsWin = {};
  runInNewContext(read('ui/sound-kinds.js'), { window: kindsWin, globalThis: kindsWin, require: (/** @type {string} */ id) => id === './lib/l10n/index.js' ? { t: (/** @type {string} */ k) => k } : {} });
  assert.ok(kindsWin.S88SoundKinds && !kindsWin.S88SoundKinds.IDS.includes('NEURON'));
  for (const cmd of ['neuron.route', 'neuron.clear', 'sound.join', 'sound.feed', 'op.model']) {
    assert.equal(C.when(cmd, { k: 0, src: 0, dst: 1, from: 0, to: 1, mode: 1, amt: 50 }), false, `${cmd} should be retired`);
  }
  assert.ok(Object.hasOwn(schema.patch.fields, 'n9Mat'));
  assert.ok(Object.hasOwn(schema.patch.fields, 'n9Input'));
  assert.ok(schema.checkOp({ tracks: [{ patch: { n9Mat: [] } }] }, { op: 'set', path: ['tracks', 0, 'patch', 'n9Mat'], value: [[0, 1, 1, 50]] }).length > 0);
  assert.deepEqual(schema.checkOp({ tracks: [{ patch: { n9Mat: [[0, 1, 1, 50]] } }] }, { op: 'set', path: ['tracks', 0, 'patch', 'n9Mat'], value: [] }), []);

  // 5. Four-operator FM authoring is retired (Digital bass migrated onto FM6; read-only compat remains)
  assert.equal(C.when('sound.algo', { value: 0 }), false);
  assert.equal(C.when('op.kind', { k: 0, type: 'FM4' }), false);
  assert.ok(schema.checkOp({ tracks: [{ patch: { ops: [{ type: 'OSC' }] } }] }, { op: 'set', path: ['tracks', 0, 'patch', 'ops', 0, 'type'], value: 'FM4' }).length > 0);
  assert.ok(M.OPTYPES.includes('FM4'), 'legacy FM4 read-only compat remains in OPTYPES');
  assert.ok(Object.hasOwn(schema.patch.fields, 'algo'), 'legacy algo read-only compat remains in schema');
  assert.equal(patchesBank.some(p => p.patch.ops?.some(o => o.type === 'FM4')), false, 'no factory patch should author FM4');
  const migratedBass = patchesBank.find(p => p.name === 'Digital bass, 6-op');
  assert.ok(migratedBass, 'migrated Digital bass, 6-op preset must exist');
  assert.equal(migratedBass.patch.ops?.[0]?.type, 'FM6');
});

test('refusing an unresolved engine name leaves the last sound playable', async () => {
  await init(1);
  assert.ok(await C.exec('instrument.load',{id:'analog'}));
  const e = await engine(M.song);
  for (const id of ['unknown','analog','concert-grand']) {
    const bad = JSON.parse(JSON.stringify(M.song));
    bad.tracks[0].patch = {instrument:{family:'analog',id,controls:{}}};
    assert.equal(e.call('setSong',JSON.stringify(bad)),false,id);
  }
  e.call('noteOn',0,60,100);
  assert.ok(e.play(.2).some((/** @type {number} */ v)=>Math.abs(v)>.001));
});

test('six edited settings coexist and each replacement undoes the entire change',async () => {
  await init(6);
  for (const [t,id] of SIX_INSTRUMENT_FAMILIES.entries()) {
    const {spec,bindings} = bundledFamilies[id];
    const controls = Object.fromEntries(bindings.map(b=>[b.key,Math.trunc((b.min+b.max)/2)+1]));
    const edited = createInstrument(spec,controls);
    const instrument = await readInstrumentState(instrumentToSpl(edited,spec),spec,S88Spl);
    const before = JSON.stringify(M.song);
    assert.ok(C.exec('sound.put',{sound:{patch:{instrument}}},{at:{track:t}}));
    const after = JSON.stringify(M.song);
    const tr = M.song.tracks[t], patch = id==='drums' ? tr.kit[0] : tr.patch;
    assert.deepEqual(extractFamilyControls(spec,bindings,patch).controls,edited.controls,id);
    if (id==='rack') {
      assert.ok(Hosts.at(M.song,t));
      assert.equal(patch.rack.length,12);
      const saved = {...patch,rack:patch.rack.slice(),graph:M.song.micro[Hosts.at(M.song,t).design].graph};
      saved.rack[0] = 43.581;
      const result = InstrumentKit.projectNativeSound(saved,{tune:17});
      assert.deepEqual(result,{...saved,ops:[{...saved.ops[0],fine:17},...saved.ops.slice(1)]});
    }
    assert.equal(C.exec('edit.undo'),true);
    assert.deepEqual(M.song,JSON.parse(before));
    assert.equal(C.exec('edit.redo'),true);
    assert.deepEqual(M.song,JSON.parse(after));
  }
  assert.deepEqual(schema.validate(M.song),[]);
  assert.equal(M.song.tracks[5].mode,3);
});

test('Digital bass converts the old serial stack to FM6 units', () => {
  const bass = patchesBank.find(p => p.name === 'Digital bass, 6-op');
  assert.ok(bass);
  const p = bass.patch, slot = p.ops?.[0];
  assert.deepEqual([p.algo, p.filter, p.level, p.gain, bass.level], [11, 0, 90, 3.59, 3.59]);
  assert.deepEqual(p.ops?.map(o => o.type), ['FM6', 'OFF', 'OFF', 'OFF']);
  assert.ok(slot && 'fm' in slot && 'posY' in slot);
  assert.deepEqual([slot.level, slot.pos, slot.posY], [100, 64, 64]);
  const fm = slot.fm;
  assert.ok(fm && fm.length === 155);
  assert.deepEqual(fm.slice(126, 145), [99, 99, 99, 99, 50, 50, 50, 50, 0, 5, 1, 35, 0, 0, 0, 1, 0, 3, 24]);
  for (const at of [84, 105]) {
    assert.deepEqual(fm.slice(at + 4, at + 8), [0, 0, 0, 0]);
    assert.equal(fm[at + 16], 0);
  }

  // The dB mode maps 0..99 back to the old integer rate and level steps.
  // Check every byte against the original controls, including both shaped modulators.
  assert.ok('fmDb' in slot && 'fmWave' in slot);
  assert.equal(slot.fmDb, 1);
  assert.deepEqual(slot.fmWave, [0, 0, 0, 4, 0, 2]);
  const scaled = (/** @type {number} */ v, top = 31) => Math.round(v * 99 / top);
  for (const [op, level, vel, ratio, d1r, d1l, d2r] of /** @type {const} */ ([
    [3, 99, 2, .5, 10, 10, 4], [4, 75, 5, .5, 14, 6, 6],
    [5, 60, 0, 1, 12, 8, 5], [6, 55, 0, 1, 12, 8, 5],
  ])) {
    const at = (6 - op) * 21;
    assert.deepEqual(fm.slice(at, at + 21), [
      99, scaled(d1r), scaled(d2r), scaled(9, 15), 99, scaled(d1l, 15), 0, 0,
      39, 0, 0, 0, 0, 0, 0, vel, level, 0, Math.floor(ratio), 0, 7,
    ], `FM6 operator ${op}`);
  }
});

test('FM6 song settings validate and survive local bank edits', async () => {
  await init(1);
  const bass = patchesBank.find(p => p.name === 'Digital bass, 6-op');
  assert.ok(bass);
  const path = ['tracks', 0, 'patch'];
  Doc.dispatch([O.set(['tracks', 0, 'mode'], 0), O.set(path, structuredClone(bass.patch))], { label: 'FM6' });
  assert.deepEqual(schema.validate(M.song), []);
  for (const value of [[9, 0, 0, 0, 0, 0], [1, 2], [0, 0, 0, 0, 0, -1]]) {
    assert.ok(schema.checkOp(M.song, { op: 'set', path: path.concat('ops', 0, 'fmWave'), value }).length);
  }
  assert.equal(C.exec('fm.slotStore', { i: 0 }), true);
  const op = path.concat('ops', 0);
  Doc.dispatch([O.set(op.concat('fmWave'), [8, 7, 6, 5, 4, 3]), O.set(op.concat('fmDb'), 0)], { label: 'WAVE' });
  assert.deepEqual(O.get(M.song, op.concat('fmWave')), [8, 7, 6, 5, 4, 3]);
  assert.equal(C.exec('fm.slotSend', { i: 0, t: 0 }), true);
  assert.deepEqual(O.get(M.song, op.concat('fmWave')), [0, 0, 0, 4, 0, 2]);
  assert.equal(O.get(M.song, op.concat('fmDb')), 1);
  assert.deepEqual(schema.validate(M.song), []);
});

test('a family is fixed across fresh, silent, secondary and aggregate operator writes',async () => {
  await init(1);
  await C.exec('instrument.load',{id:'analog'});
  const saved = JSON.stringify(M.song);
  /** @type {[string,object][]} */
  const cases=[
    ['op.put',{k:0,op:{type:'SAMPLE'},fresh:true}],
    ['patch.set',{fields:[[['ops',0,'type'],'SAMPLE']]}],
    ['op.kind',{k:0,type:'OFF'}],['op.kind',{k:1,type:'SAMPLE'}],
    ['sound.voice',{k:1,op:{type:'FM6'}}]
  ];
  for(const [id,args] of cases) {
    assert.equal(C.when(id,args),false);
    assert.match(C.whyNot(id,args),/replace|family/i);
  }
  const song=JSON.parse(saved);
  song.tracks[0].patch.ops[0].type='SAMPLE';
  for(const path of [[],['tracks'],['tracks',0],['tracks',0,'patch','ops'],['tracks',0,'patch','ops',0]]) {
    assert.equal(Doc.dispatch([O.set(path,O.get(song,path))],{label:'swap'}),false);
    assert.equal(JSON.stringify(M.song),saved);
  }
  song.tracks[0].layers=[{patch:{instrument:{id:'missing',family:'model',controls:{}}}}];
  const e=await engine(M.song);
  assert.equal(e.call('setSong',JSON.stringify(song)),false);
  const analog=registry.analog;
  assert.ok(analog);
  await assert.rejects(readInstrumentState(analog.spec.source+'\nlet instrument_native = "{"',analog.panel,S88Spl),
    e=>isTaggedError(e,'SYNTAX_ERROR','native'));
});


test('the original routing algorithms load, Neural settings stay in old songs',async () => {
  await init(1);
  C.exec('track.mode',{v:0});
  const routed=patchesBank.filter(p=>p.patch.algo!=null && p.patch.algo!==11);
  assert.equal(routed.length,29);
  for (const {name} of [...routed,{name:'Bird on a cello'}]) {
    const args={for:'patch',name};
    assert.ok(C.exec('preset.load',args),name+' '+C.whyNot('preset.load',args));
  }
  assert.equal(C.exec('patch.set',{fields:[[['n9Mat',0,3],14]]}),false);
  assert.match(C.whyNot('patch.set',{fields:[[['n9Mat',0,3],14]]}),/read-only/);
  for (const name of ['Answered piano','Touch matrix','Touch coupled']) {
    const args={for:'patch',name};
    assert.equal(C.exec('preset.load',args),false);
    assert.match(C.whyNot('preset.load',args),/no patch/i);
  }
});

test('rack moves follow graph destinations after slot reordering',async () => {
  await init(1);
  await C.exec('instrument.load',{id:'rack'});
  const tr=M.song.tracks[0], graph=structuredClone(M.song.micro[Hosts.at(M.song,0).design].graph);
  const p={...tr.patch,graph};
  const before=InstrumentKit.instrumentPanel(p);
  const cutoff=graph.moves.find((/** @type {{slot:number}} */ m)=>m.slot===0);
  const other=graph.moves.find((/** @type {{slot:number}} */ m)=>m.slot===5);
  cutoff.slot=5;
  other.slot=0;
  assert.deepEqual(before[0]?.path,['rack',0]);
  assert.deepEqual(InstrumentKit.instrumentPanel(p)[0]?.path,['rack',5]);
  assert.equal(C.exec('op.live',{k:0}),false);
  assert.ok(C.whyNot('op.live',{k:0}));
});

test('a model design cannot replace a sampler through an operator command',async () => {
  await init(1);
  assert.ok(await C.exec('instrument.load',{id:'sampler'}));
  const before=JSON.stringify(M.song);
  const args={k:0,net:{v:2,name:'Reed',slots:[{unit:'fold'}]}};
  assert.equal(C.when('design.net',args),false);
  assert.match(C.whyNot('design.net',args),/replace|family/i);
  assert.equal(JSON.stringify(M.song),before);
});
