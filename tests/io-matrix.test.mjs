// Unit tests for I/O Patchbay matrix commands, Low Latency Mode, hardware insert ping metadata,
// hosted plugin cards/macros/freeze/recovery commands, schema validation, and package registration.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const UI = path.join(ROOT, 'ui');
/** @param {string} rel */
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// Boot pure UI OS core in a minimal VM context (same load order as ui/os/packages.json).
const pkg = JSON.parse(read('ui/os/packages.json'));
const ctx = {
  console,
  setTimeout,
  clearTimeout,
  Math,
  Date,
  JSON,
  Array,
  Object,
  String,
  Number,
  Boolean,
  RegExp,
  Map,
  Set,
  Error,
  Promise,
  Uint8Array,
  Uint8ClampedArray,
  Int16Array,
  Uint16Array,
  Int32Array,
  Uint32Array,
  Float32Array,
  Float64Array,
  ArrayBuffer,
  DataView,
  TextEncoder,
  TextDecoder,
  URLSearchParams,
  performance: { now: () => Date.now() },
};
/** @type {object} */
const ctxObj = ctx;
Reflect.set(ctxObj, 'window', ctx);
Reflect.set(ctxObj, 'globalThis', ctx);
Reflect.set(ctxObj, 'self', ctx);
vm.createContext(ctx);

/** @param {string} full */
const runFile = full => vm.runInContext(fs.readFileSync(full, 'utf8'), ctx, { filename: full });
// the commands' own words come first, as in ui/script.html
for (const f of ['fluent.js', 'catalog.js', 'catalog-en.js', 'index.js']) runFile(path.join(UI, 'lib/l10n', f));
runFile(path.join(UI, 'model.js'));
runFile(path.join(UI, 'song-automation.js'));
for (const p of pkg.packages) {
  if (p.bootstrap) continue;
  for (const f of p.files) {
    const full = path.join(UI, 'os', p.dir, f);
    if (fs.existsSync(full)) runFile(full);
  }
}

/** @type {S88Model} */ const M = Object(Reflect.get(ctxObj, 'S88'));
/** @type {S88CApi} */ const C = Object(Reflect.get(ctxObj, 'S88C'));
/** @type {S88DocApi} */ const Doc = Object(Reflect.get(ctxObj, 'S88Doc'));
/** @type {S88SchemaApi} */ const Schema = Object(Reflect.get(ctxObj, 'S88Schema'));
/** @type {S88AutomationApi} */ const Auto = Object(Reflect.get(ctxObj, 'S88Automation'));
/** @type {{ NATIVES: [string, number][] }} */ const Micro = Object(Reflect.get(ctxObj, 'S88Micro'));

// 1. EXT HW insert registered consistently in model.js & micro.js
assert.ok(M.INSERT_TYPES.some(t => t.name === 'EXT HW'), 'model.js defines EXT HW insert type');
assert.equal(M.INS_COST['EXT HW'], 0, 'EXT HW insert cost is 0');
assert.ok(Micro.NATIVES.some(([nm, cost]) => nm === 'EXT HW' && cost === 0), 'micro.js NATIVES includes EXT HW');

// 2. Load a blank song into Doc and exercise every I/O & Plugin command (with undo/redo)
const song = Schema.readSong(M.initSong(4));
song.name = 'IO TEST';
Doc.load(song);

/** @param {string} id @param {object} [args] */
const exec = (id, args) => {
  const ok = C.exec(id, args);
  assert.notEqual(ok, false, `command ${id} failed`);
};

// Buses (mono + stereo up to 32 ch)
exec('io.bus.add', { dir: 'in', name: 'Vocals 3', width: 1, firstCh: 2 });
exec('io.bus.add', { dir: 'out', name: 'Ext HW 7-8', width: 2, firstCh: 6 });
assert.equal(M.song.io.inputBuses.length, 2, 'added named input bus');
assert.equal(M.song.io.inputBuses[1].name, 'Vocals 3');
assert.equal(M.song.io.inputBuses[1].width, 1);
assert.equal(M.song.io.outputBuses.length, 4, 'added named output bus');
exec('io.bus.rename', { dir: 'in', index: 1, name: 'Lead Vox' });
assert.equal(M.song.io.inputBuses[1].name, 'Lead Vox');

// Undo/redo sanity
assert.ok(Doc.canUndo(), 'bus rename is undoable');
C.exec('edit.undo');
assert.equal(M.song.io.inputBuses[1].name, 'Vocals 3');
C.exec('edit.redo');
assert.equal(M.song.io.inputBuses[1].name, 'Lead Vox');

// Track routing, multi-track arming, direct monitor & Cue A/B sends
exec('io.track.arm', { t: 0, value: 1 });
exec('io.track.arm', { t: 1, value: 1 });
exec('io.track.monitor', { t: 0, value: 'IN' });
exec('io.track.inputBus', { t: 0, value: 1 });
exec('io.track.outputBus', { t: 0, value: 3 });
exec('io.track.cueSend', { t: 0, cue: 0, value: 0.72 });
exec('io.track.cueSend', { t: 0, cue: 1, value: 0.25 });
assert.equal(M.song.tracks[0].arm, 1);
assert.equal(M.song.tracks[1].arm, 1);
assert.equal(M.song.tracks[0].monitor, 'IN');
assert.equal(M.song.tracks[0].inputBus, 1);
assert.equal(M.song.tracks[0].outputBus, 3);
assert.equal(M.song.tracks[0].cueSend[0], 0.72);
assert.equal(M.song.tracks[0].cueSend[1], 0.25);

// Low Latency Mode & Hardware Insert Ping
exec('io.lowLatency', { limitMs: 4.5, active: 1 });
assert.equal(M.song.io.lowLatencyLimitMs, 4.5);
assert.equal(M.song.io.lowLatencyActive, 1);

exec('io.hwInsert.set', { sendBus: 3, returnBus: 1, latencySamples: 373, calibrated: 1 });
assert.equal(M.song.io.hwInsert.latencySamples, 373);
assert.equal(M.song.io.hwInsert.calibrated, 1);

// MIDI In/Out/Clock/MPE routing
exec('io.midi.set', { portId: 'in:kb1', name: 'Master Keys', isInput: 1, enabled: 1, clock: 1, sync: 1, mpe: 1, offsetMs: -3 });
assert.equal(M.song.io.midiPorts.length, 1);
assert.equal(M.song.io.midiPorts[0].mpe, 1);
assert.equal(M.song.io.midiPorts[0].offsetMs, -3);

// Hosted plugin lifecycle: scan -> load -> param -> macro -> macroMap -> stateRef -> crash -> reload -> window -> freeze for Web -> bypass -> remove
exec('plugin.scan', { dirs: [] });
exec('plugin.load', {
  t: 0,
  slot: 0,
  role: 'effect',
  plugin: {
    pluginId: 'com.example.tape',
    name: 'Studio Tape',
    vendor: 'Example Audio',
    format: 'VST3',
    latencySamples: 128,
    stateRef: 'sha256:' + 'a'.repeat(64),
    state: 'Live',
  },
});
assert.equal(M.song.tracks[0].inserts[0].ext.pluginId, 'com.example.tape');
assert.equal(M.song.tracks[0].inserts[0].ext.stateRef, 'sha256:' + 'a'.repeat(64));
exec('plugin.param', { t: 0, slot: 0, paramId: 42, value: 0.37, name: 'Cutoff' });
assert.equal(M.song.tracks[0].inserts[0].ext.params['42'], 0.37);
C.exec('edit.undo');
assert.equal(M.song.tracks[0].inserts[0].ext.params, undefined);
C.exec('edit.redo');
assert.equal(M.song.tracks[0].inserts[0].ext.params['42'], 0.37);
exec('plugin.macro', { t: 0, slot: 0, index: 3, value: 0.84 });
assert.equal(M.song.tracks[0].inserts[0].ext.macros[3], 0.84);
exec('plugin.macroMap', { t: 0, slot: 0, index: 3, paramId: 42, name: 'Cutoff', lo: 0.1, hi: 0.9 });
assert.equal(M.song.tracks[0].inserts[0].ext.macroMap[3].paramId, 42);
assert.equal(M.song.tracks[0].inserts[0].ext.macroMap[3].name, 'Cutoff');
exec('plugin.state', { t: 0, slot: 0, stateRef: 'sha256:' + 'b'.repeat(64), latencySamples: 256 });
assert.equal(M.song.tracks[0].inserts[0].ext.stateRef, 'sha256:' + 'b'.repeat(64));
assert.equal(M.song.tracks[0].inserts[0].ext.latencySamples, 256);
C.exec('edit.undo');
assert.equal(M.song.tracks[0].inserts[0].ext.stateRef, 'sha256:' + 'a'.repeat(64));
exec('plugin.state', { t: 0, slot: 0, state: 'Crashed' });
assert.equal(M.song.tracks[0].inserts[0].ext.state, 'Crashed');
exec('plugin.reload', { t: 0, slot: 0 });
exec('plugin.state', { t: 0, slot: 0, state: 'Live' });
assert.equal(M.song.tracks[0].inserts[0].ext.state, 'Live');
exec('plugin.window', { t: 0, slot: 0, open: 1 });
exec('plugin.freeze', { t: 0, slot: 0, frozen: 1, frozenMediaId: 99, frozenHash: 'sha256:' + 'c'.repeat(64) });
assert.equal(M.song.tracks[0].inserts[0].ext.preferFreeze, 1);
assert.equal(M.song.tracks[0].inserts[0].ext.frozenMediaId, 99);
assert.equal(M.song.tracks[0].inserts[0].ext.frozenHash, 'sha256:' + 'c'.repeat(64));
assert.equal(M.song.tracks[0].inserts[0].ext.state, 'Frozen');
exec('plugin.bypass', { t: 0, slot: 0, value: 1 });
assert.equal(M.song.tracks[0].inserts[0].on, 0);
exec('plugin.bypass', { t: 0, slot: 0, value: 0 });
assert.equal(M.song.tracks[0].inserts[0].on, 1);
exec('plugin.bypass', { t: 0, slot: 0 });
assert.equal(M.song.tracks[0].inserts[0].on, 0);

// Automation target resolution for plugin:<slot>:<paramId> and plugin:<slot>:macro:<0..7>
const autoParam = Auto.goes(M.song, { target: { track: 0, param: 'plugin:0:42' } });
assert.ok(autoParam && autoParam.pluginTarget.paramId === 42 && !autoParam.pluginTarget.isMacro, 'plugin:<slot>:<paramId> automation target resolves');
const autoMacro = Auto.goes(M.song, { target: { track: 0, param: 'plugin:0:macro:3' } });
assert.ok(autoMacro && autoMacro.pluginTarget.isMacro && autoMacro.pluginTarget.macroIndex === 3, 'plugin:<slot>:macro:<0..7> automation target resolves');

// Schema validates full song with zero errors
const issues = Schema.validate(M.song);
assert.equal(issues.length, 0, 'schema issues: ' + JSON.stringify(issues));

// Clean remove bus & plugin
exec('io.bus.remove', { dir: 'in', index: 1 });
assert.equal(M.song.io.inputBuses.length, 1);
// (a track sent out of a later bus stays on that bus when one before it goes, and one whose bus goes comes out of the main one)
exec('io.track.outputBus', { t: 0, value: 3 }); exec('io.track.outputBus', { t: 1, value: 1 });
exec('io.bus.remove', { dir: 'out', index: 1 });
assert.deepEqual([M.song.tracks[0].outputBus, M.song.tracks[1].outputBus], [2, 0]);
assert.equal(M.song.io.outputBuses[2].name, 'Ext HW 7-8');
assert.deepEqual(M.song.io.cues.map(q => q.outBus), [0, 1], 'and the headphone cues follow');
exec('plugin.remove', { t: 0, slot: 0 });
assert.equal(M.song.tracks[0].inserts.filter(x=>x.ext).length, 0);

// 3. Registration checks & daw-plugins.js lifecycle (lazy M.hosting, crashed event, hidden Learn)
const roomsJs = read('ui/rooms.js');
assert.match(roomsJs, /\bio:\s*\{\s*get name\(\) \{ return msg\('rooms-io'\); \},\s*files:\s*\['room-io\.js'\]\s*\}/, 'room-io.js registered in ui/rooms.js');
assert.ok(JSON.parse(read('ui/page.json')).files.includes('daw-plugins.js'), 'daw-plugins.js registered in ui/page.json');
assert.ok(fs.existsSync(path.join(UI, 'room-io.js')) && fs.existsSync(path.join(UI, 'room-io.css')) && fs.existsSync(path.join(UI, 'daw-plugins.js')));

{
  // Load daw-plugins.js while M.hosting is false (before M.ready); verify lazy registration, crashed event, and hidden Learn
  const vm = await import('node:vm');
  /** @typedef {{ type: string; slotId: string; state?: string; paramId?: number; value?: number; name?: string }} MockHostEvent */
  /** @type {((ev: MockHostEvent) => void) | null} */
  let hostListener = null;
  /** @typedef {{ tag: string; props: object; kids: unknown[]; append(...a: unknown[]): void; replaceChildren(...a: unknown[]): void }} MockEl */
  /** @typedef {{ sections: Array<{ body(): MockEl }> }} MockPluginMod */
  /** @type {[string, (g: object) => MockPluginMod[]] | null} */
  let plugged = null;
  /** @type {[string, object][]} */
  const execCalls = [];
  /** @param {string} tag @param {object | null} props @param {...unknown} kids @returns {MockEl} */
  const mkEl = (tag, props, ...kids) => {
    const flat = kids.flat(Infinity).filter(x => x != null && x !== false);
    return { tag, ...props, props: props || {}, kids: flat, append(...a) { this.kids.push(...a); }, replaceChildren(...a) { this.kids = a; } };
  };
  /** @param {unknown} node @param {(n: MockEl) => boolean} pred @param {MockEl[]} [out] @returns {MockEl[]} */
  const findAll = (node, pred, out = []) => {
    if (!node || typeof node !== 'object' || !('tag' in node)) return out;
    /** @type {MockEl} */
    const el = Object(node);
    if (pred(el)) out.push(el);
    for (const k of el.kids || []) findAll(k, pred, out);
    return out;
  };
  /** @type {{ on: number; ext: { pluginId: string; name: string; format: string; state: string; frozenMediaId?: number; preferFreeze?: number; frozenHash?: string } }[]} */
  const initInserts = [{ on: 1, ext: { pluginId: 'clap://test', name: 'TestFX', format: 'CLAP', state: 'Live' } }];
  /** @type {{ slot: number; uid?: string; isInstrument?: number; pluginId: string; state?: string }[]} */
  const initExtPlugins = [];
  const fakeM = {
    pluginAddress: M.pluginAddress,
    hosting: false,
    plugin: true,
    song: { tracks: [{ extPlugins: initExtPlugins, inserts: initInserts }] },
    host: {
      /** @param {(ev: MockHostEvent) => void} fn */
      onEvent(fn) { hostListener = fn; },
      supportsParamTouch: false,
    },
  };
  const sandbox = {
    document: { head: { append() {} } },
    HTMLElement: class {},
    HTMLInputElement: class {},
    Element: class {},
    S88: fakeM,
    S88L10n: { t: (/** @type {string} */ id) => id },
    S88Plain: { h: mkEl, menu() {} },
    S88C: { exec: (/** @type {string} */ id, /** @type {object} */ args) => execCalls.push([id, args]), can: () => false },
    S88Daw: { plug: (/** @type {string} */ where, /** @type {(g: object) => MockPluginMod[]} */ fn) => { plugged = [where, fn]; } },
    /** @type {object | null} */ window: null,
  };
  sandbox.window = sandbox;
  vm.runInNewContext(read('ui/daw-plugins.js'), sandbox, { filename: 'ui/daw-plugins.js' });
  // The cards wait. The mixing page tells the grid of them, and calls them only where there is a plug-in.
  const mixing = read('ui/daw-mixing.js').split("// the track's hosted plug-ins")[1]?.split('\n\n')[0];
  assert.ok(mixing?.includes('S88Plugins.buildModule'), 'daw-mixing.js brings the hosted plug-ins');
  vm.runInNewContext('{ const M = S88, S = () => M.song; //' + mixing + '\n}', sandbox, { filename: 'ui/daw-mixing.js' });
  assert.ok(plugged, 'the mixing page registers the cards even when M.hosting is false at boot');
  /** @type {[string, (g: object) => MockPluginMod[]]} */
  const reg = plugged;
  assert.equal(reg[0], 'effects');
  const g = { U: { t: 0 }, act() {}, say() {} };
  const tr0 = fakeM.song.tracks[0];
  assert.ok(tr0);
  const origInserts = tr0.inserts;
  tr0.inserts = [];
  const cards = Reflect.get(sandbox, 'S88Plugins');
  Reflect.set(sandbox, 'S88Plugins', null);
  assert.equal(reg[1](g).length, 0, 'no plug-in and no hosting: the cards are not even asked for');
  Reflect.set(sandbox, 'S88Plugins', cards);
  assert.equal(cards.buildModule(g).length, 0, 'buildModule returns empty list while M.hosting is false and track has no plugins');
  // Song with hosted plugins opened while M.hosting is false shows Frozen/Missing pills and hides hosting buttons.
  tr0.inserts = [
    { on: 1, ext: { pluginId: 'clap://test', name: 'TestFX', format: 'CLAP', state: 'Live' } },
    { on: 1, ext: { pluginId: 'vst3://pad', name: 'FrozenPad', format: 'VST3', state: 'Live', frozenMediaId: 12, preferFreeze: 1 } },
  ];
  const offMods = reg[1](g);
  assert.equal(offMods.length, 1, 'buildModule shows existing plugins read-only when M.hosting is false');
  const offTree = offMods[0]?.sections[0]?.body();
  assert.ok(offTree);
  assert.equal(findAll(offTree, n => n.tag === 'button').length, 0, 'hosting buttons are hidden when M.hosting is false');
  const pills = findAll(offTree, n => typeof Reflect.get(n.props, 'class') === 'string' && String(Reflect.get(n.props, 'class')).includes('hp-state'));
  assert.deepEqual(pills.map(p => [Reflect.get(p.props, 'class'), p.kids[0]]), [
    ['hp-state Missing', 'plugins-state-missing'],
    ['hp-state Frozen', 'plugins-state-frozen'],
  ], 'M.hosting=false shows Missing and Frozen pills');
  // Stale frozen plugin shows Out of date pill and detail even when hosting is off, and Re-freeze button when hosting is on
  Reflect.set(fakeM, 'isFreezeStale', (/** @type {unknown} */ _s, /** @type {number} */ _t, /** @type {{ frozenHash?: string }} */ p) => p.frozenHash === 'sha256:stale');
  tr0.inserts = [
    { on: 1, ext: { pluginId: 'vst3://pad', name: 'StalePad', format: 'VST3', state: 'Frozen', frozenMediaId: 12, preferFreeze: 1, frozenHash: 'sha256:stale' } },
  ];
  const staleOffTree = reg[1](g)[0]?.sections[0]?.body();
  assert.ok(staleOffTree);
  assert.equal(findAll(staleOffTree, n => Reflect.get(n.props, 'class') === 'hp-stale').length, 1, 'stale freeze badge shown when M.hosting=false');
  fakeM.hosting = true;
  const staleOnTree = reg[1](g)[0]?.sections[0]?.body();
  assert.ok(staleOnTree);
  assert.equal(findAll(staleOnTree, n => n.tag === 'button' && n.kids.includes('plugins-refreeze')).length, 1, 'Re-freeze button shown for stale freeze when M.hosting=true');
  Reflect.set(fakeM, 'isFreezeStale', undefined);
  fakeM.hosting = false;
  tr0.inserts = origInserts;
  fakeM.hosting = true;
  const mods = reg[1](g);
  assert.equal(mods.length, 1, 'buildModule renders Hosted Plugins once M.hosting flips true after M.ready');
  const sec0 = mods[0]?.sections[0];
  assert.ok(sec0);
  const tree = sec0.body();
  const learnButtons = findAll(tree, n => n.tag === 'button' && n.kids.includes('plugins-learn'));
  assert.equal(learnButtons.length, 0, 'Learn button is hidden while host does not emit paramTouched');
  fakeM.host.supportsParamTouch = true;
  const secWithTouch = reg[1](g)[0]?.sections[0];
  assert.ok(secWithTouch);
  const treeWithTouch = secWithTouch.body();
  assert.equal(findAll(treeWithTouch, n => n.tag === 'button' && n.kids.includes('plugins-learn')).length, 8, 'Learn appears when host supports paramTouched');
  assert.ok(typeof hostListener === 'function', 'the mixing page listens to M.host.onEvent');
  /** @type {(ev: MockHostEvent) => void} */
  const fire = hostListener;
  fire({ type: 'crashed', slotId: 't0.p0', state: 'Crashed' });
  assert.deepEqual(JSON.parse(JSON.stringify(execCalls)), [['plugin.state', { t: 0, slot: 0, isInstrument:false, state: 'Crashed' }]], 'crashed event transitions plugin slot to Crashed');
  /** @type {unknown[]} */
  const calls = [];
  const host = {
    openEditor: (/** @type {string} */ id) => calls.push(id),
    closeEditor: (/** @type {string} */ id) => calls.push(id),
    reloadPlugin: (/** @type {string} */ id) => calls.push(id),
    getParams: (/** @type {string} */ id) => { calls.push(id); return []; },
    freezeSlot: (/** @type {unknown[]} */ ...args) => { calls.push(args); return { ok:true }; },
  };
  Object.assign(fakeM.host,host);
  const instrument = { slot:2, isInstrument:1, pluginId:'clap://keys', state:'Crashed' };
  Object.assign(fakeM.song.tracks[0] ?? {}, { extPlugins:[instrument] });
  const card = reg[1](g)[0]?.sections[0]?.body();
  for (const label of ['plugins-open-window','plugins-all-parameters','plugins-reload','plugins-freeze-for-web','plugins-learn']) {
    const button = findAll(card, n => n.tag === 'button' && n.kids.includes(label))[0];
    assert.ok(button,label);
    await Reflect.get(button.props,'onclick')({ preventDefault() {} });
  }
  const touch = { type:'paramTouched', slotId:'t0.inst', paramId:0xf1234567, name:'Gain', state:'Live' };
  fire(touch);
  fire({ type:'paramCommit', slotId:'t0.inst', paramId:101, value:0.62, name:'Cutoff', state:'Live' });
  fire({ type:'crashed', slotId:'t0.inst', state:'Crashed' });
  Reflect.set(M,'host',host);
  exec('plugin.load',{ t:0, slot:2, plugin:instrument });
  const loadedUid = M.song.tracks[0].extPlugins[0]?.uid;
  assert.ok(typeof loadedUid === 'string' && loadedUid.length > 0, 'plugin.load assigns a stable descriptor uid');
  for (const open of [1,0]) exec('plugin.window',{t:0,slot:2,open});
  exec('plugin.reload',{t:0,slot:2});
  assert.deepEqual(calls,['t0.inst','t0.inst','t0.inst',[0,2,true],loadedUid,loadedUid,loadedUid]);
  assert.deepEqual(JSON.parse(JSON.stringify(execCalls.slice(1))),[
    ['plugin.macroMap',{t:0,slot:2,isInstrument:true,index:0,paramId:touch.paramId,name:'Gain'}],
    ['plugin.param',{t:0,slot:2,isInstrument:true,paramId:101,value:0.62,name:'Cutoff'}],
    ['plugin.state',{t:0,slot:2,isInstrument:true,state:'Crashed'}],
  ]);

  // MUST 1b & MUST 3 UI checks on daw-plugins.js:
  // 1) State awaiting approval renders silent/frozen held notice + Load/Decline buttons
  const heldRef = 'sha256:' + 'e'.repeat(64);
  /** @type {boolean[]} */ const approveActions = [];
  Reflect.set(fakeM, 'pendingStateApproval', new Set([heldRef]));
  Reflect.set(fakeM, 'approveOpenedStates', async (/** @type {boolean} */ allow) => {
    approveActions.push(allow);
    Reflect.get(fakeM, 'pendingStateApproval').delete(heldRef);
  });
  Object.assign(fakeM.song.tracks[0] ?? {}, {
    extPlugins: [{ slot: 0, uid: 'uid-card-1', isInstrument: 1, pluginId: 'clap://keys', state: 'Live', stateRef: heldRef }],
    inserts: [],
  });
  const heldTree = reg[1](g)[0]?.sections[0]?.body();
  assert.ok(heldTree);
  const heldPill = findAll(heldTree, n => typeof Reflect.get(n.props, 'class') === 'string' && String(Reflect.get(n.props, 'class')).includes('hp-state'))[0];
  assert.equal(heldPill?.kids[0], 'plugins-state-held-silent', 'MUST 1b: held opened state shows silent held pill');
  const allowBtn = findAll(heldTree, n => Reflect.get(n.props, 'data-k') === 'hp-trust-allow')[0];
  assert.ok(allowBtn, 'MUST 1b: Load saved state button rendered');
  await Reflect.get(allowBtn.props, 'onclick')();
  assert.deepEqual(approveActions, [true], 'MUST 1b: clicking Load saved state approves once');

  // 2) parseSlot resolves events by descriptor uid even when track index != 0
  execCalls.length = 0;
  fire({ type: 'crashed', slotId: 'uid-card-1', state: 'Crashed' });
  assert.deepEqual(JSON.parse(JSON.stringify(execCalls)), [['plugin.state', { t: 0, slot: 0, isInstrument: true, state: 'Crashed' }]], 'MUST 3: parseSlot resolves uid');

  // 3) Remove needs no capture of its own and does not wait for one (M.pluginsLeave: tests/commands/plugins.js)
  /** @type {string[]} */ const removeSeq = [];
  const removeG = { U: { t: 0 }, act: (/** @type {string} */ id) => removeSeq.push(id), say() {} };
  const rmTree = reg[1](removeG)[0]?.sections[0]?.body();
  assert.ok(rmTree);
  const rmBtn = findAll(rmTree, n => n.tag === 'button' && n.kids.includes('app-remove'))[0];
  assert.ok(rmBtn, 'Remove button present');
  Reflect.get(rmBtn.props, 'onclick')();
  assert.deepEqual(removeSeq, ['plugin.remove'], 'Remove takes the plug-in out at once, before its place can change');

  // 4) A freeze that ends finds its plug-in by uid: moved meanwhile, gone meanwhile, or edited meanwhile
  {
    const ref0 = 'sha256:' + '4'.repeat(64), ref1 = 'sha256:' + '5'.repeat(64);
    const synth = (/** @type {string} */ uid) => ({ slot: 0, uid, isInstrument: 1, pluginId: 'clap://keys', state: 'Live', stateRef: ref0 });
    const track = (/** @type {string} */ uid, notes = 0) => ({ name: uid, mode: 0, patterns: [{ len: 16, notes: Array.from({ length: notes }, (_, s) => ({ s, n: 60, l: 1, v: 100 })) }], extPlugins: [synth(uid)], inserts: [] });
    const was = fakeM.song.tracks;
    /** @type {((r: object) => void)[]} */ const waiting = [];
    /** @type {unknown[]} */ const stamps = [];
    Reflect.set(fakeM.host, 'freezeSlot', () => new Promise(resolve => { waiting.push(resolve); }));
    Reflect.set(fakeM, 'pluginFreezeHash', Reflect.get(M, 'pluginFreezeHash'));
    Reflect.set(fakeM, 'stampPluginStates', (/** @type {unknown} */ cap) => { stamps.push(cap); return true; });
    Reflect.set(fakeM, 'findPlugin', (/** @type {string} */ uid) => {
      for (const [t, tr] of fakeM.song.tracks.entries()) for (const p of Reflect.get(tr, 'extPlugins') || []) if (p.uid === uid) return { t, p, isInst: true, slot: p.slot };
      return null;
    });
    const put = (/** @type {object[]} */ tracks) => { Reflect.set(fakeM, 'song', { ...fakeM.song, tracks }); };
    /** freeze track 0's plug-in, and put TRACKS in the song before the stem is ready @param {object[]} tracks */
    const freezeWhile = async tracks => {
      put([track('uid-a'), track('uid-b')]);
      /** @type {[string, { t?: number, slot?: number, frozenMediaId?: number, frozenHash?: string }][]} */ const acts = [];
      const face = reg[1]({ U: { t: 0 }, act: (/** @type {string} */ id, /** @type {{ t?: number, slot?: number, frozenMediaId?: number, frozenHash?: string }} */ a) => acts.push([id, a]), say() {} })[0]?.sections[0]?.body();
      assert.ok(face);
      const press = findAll(face, n => Reflect.get(n.props, 'data-k') === 'hp-freeze-0')[0];
      assert.ok(press);
      const done = Reflect.get(press.props, 'onclick')();
      put(tracks);
      waiting.shift()?.({ ok: true, frozenMediaId: 77, frozenHash: 'sha256:pcm', stateRef: ref1 });
      await done;
      return acts;
    };
    const atStart = Reflect.get(M, 'pluginFreezeHash')({ ...fakeM.song, tracks: [track('uid-a'), track('uid-b')] }, 0, { ...synth('uid-a'), stateRef: ref1 });
    const moved = await freezeWhile([track('uid-b'), track('uid-a')]);
    assert.deepEqual(moved.map(([id, a]) => [id, a.t, a.slot, a.frozenMediaId]), [['plugin.freeze', 1, 0, 77]], 'the stem follows its plug-in to track 1');
    assert.equal(moved[0]?.[1].frozenHash, atStart, 'the hash is of the song the freeze began with');
    assert.deepEqual(JSON.parse(JSON.stringify(stamps.pop())), { refs: { 'uid-a': ref1 }, plugins: { 'uid-a': 'clap://keys' } });
    assert.deepEqual(await freezeWhile([track('uid-b')]), [], 'the stem of a plug-in that has gone is dropped');
    const edited = await freezeWhile([track('uid-a', 3), track('uid-b')]);
    assert.equal(edited[0]?.[1].frozenHash, atStart);
    assert.notEqual(Reflect.get(M, 'pluginFreezeHash')(fakeM.song, 0, { ...synth('uid-a'), stateRef: ref1 }), atStart, 'notes written meanwhile leave the stem out of date');
    put(was);
  }

  // Imported sessions can contain both an instrument and insert zero.
  const both = Schema.readSong(M.initSong(1));
  both.tracks[0].extPlugins = [{...instrument,slot:0}];
  both.tracks[0].inserts = [{...M.insert({type:'EXT HW'}),ext:{pluginId:'clap://echo'}}];
  assert.ok(Doc.load(both));
  exec('plugin.window',{t:0,slot:0,isInstrument:false});
  exec('plugin.state',{t:0,slot:0,isInstrument:false,state:'Missing'});
  assert.equal(calls.at(-1),'t0.p0');
  assert.equal(M.song.tracks[0].inserts[0].ext.state,'Missing');
  assert.equal(M.song.tracks[0].extPlugins[0].state,'Crashed');

}

console.log('io-matrix & hosted plugins UI commands: ALL PASSED');
