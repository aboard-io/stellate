// Every whole-sound replacement caller of point 1 must succeed on a track of another family,
// change the song, and undo in one step; single-operator edits and patch.sampler remain guarded;
// fm.slotSend and fm.import report the truth when nothing changed.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

/**
 * @typedef {{ type: string; sample?: number | string; wave?: number; engine?: number; singer?: number }} OpRec
 * @typedef {{ name?: string; filter?: number; ops?: OpRec[]; sampler?: { regions: { sample: number; lokey?: number; hikey?: number; lovel?: number }[] } }} PatchRec
 * @typedef {{ name: string; mode: number; patch?: PatchRec; kit?: PatchRec[]; host?: { id: string; state?: object } | null; sounds?: { name: string; patch?: PatchRec }[]; stands?: number }} TrackRec
 * @typedef {{ tracks: TrackRec[] }} SongRec
 * @typedef {{ group: string; best: number; idx: number[] }} SampleGroupRec
 * @typedef {{ name: string; patch?: PatchRec; kit?: PatchRec[] }} PresetRec
 * @typedef {{ slices?: number[] | undefined }} SampleRec
 * @typedef {{
 *   song: SongRec;
 *   samples: SampleRec[];
 *   cards?: Record<string, object | undefined>;
 *   cardIn?: ((name: string) => boolean) | undefined;
 *   patch(init?: object): PatchRec;
 *   op(init?: object): OpRec;
 * }} ModelApi
 * @typedef {{
 *   track: number; pad: number; op: number;
 *   sample: { sel: string };
 *   fmBank?: { kind: string; name: string; voices: number[][]; perfs: unknown[]; kept: unknown[] };
 * }} UiState
 * @typedef {{ ready: Promise<void>; M: ModelApi; U: UiState; reset(): void }} HeadlessHandle
 * @typedef {{
 *   INIT: { patch(): PatchRec };
 *   worldReady(): Promise<void>;
 *   maxTracks(): number;
 *   editBy(ops: object[], label: string): boolean;
 *   fmPatch(kind: string, fm: number[], name: string): PatchRec;
 *   fmImport(file: string, bytes: Uint8Array): Promise<{ ok: boolean; n: number; text: string }>;
 *   cubeOps(s: SongRec, id: number, name: string, src: number): object[];
 *   worldRhythmOps(s: SongRec, r: object): { ops: object[]; t: number } | null;
 *   worldExampleOps(s: SongRec, x: object): { ops: object[]; t: number } | null;
 *   colourRoom: { setOps(t: number, q: { fine?: number; level?: number }, patch: PatchRec): object[] };
 * }} AppApi
 * @typedef {{ exec(id: string, args: object, opts?: object): unknown }} CommandsApi
 * @typedef {{
 *   set(path: (string | number)[], value: unknown): object;
 *   replaceSound(path: (string | number)[], value: unknown): object;
 *   isSoundLoad(op: object): boolean;
 *   ours(ops: object[]): object[];
 *   clone<T>(v: T): T;
 * }} OpsApi
 * @typedef {{
 *   addTrack(s: SongRec, init: object): object[];
 *   newPattern(name: string, len: number): object;
 *   editSound(s: SongRec, t: number, p: number): object[];
 *   removeSound(s: SongRec, t: number, p: number): object[];
 * }} EditsApi
 * @typedef {{
 *   presets: { patches?: PresetRec[]; kits?: PresetRec[] };
 *   presetsReady(kind: string): Promise<void>;
 *   api(name: string, ...args: unknown[]): Promise<unknown>;
 *   fetchText(path: string): Promise<string>;
 * }} LibLoaderApi
 * @typedef {{
 *   history: unknown[];
 *   dispatch(ops: object[], opts?: object): boolean;
 *   undo(): boolean;
 *   seal(): void;
 * }} DocApi
 * @typedef {{ say: (text: string) => void }} HostApi
 * @typedef {{ INIT: Record<string, number[]>; setName(kind: string, fm: number[], name: string): number[]; single(kind: string, fm: number[]): Uint8Array }} FmApi
 * @typedef {{ run(src: string, host: object): Promise<{ ok?: boolean; error?: string; built?: object[] }>; mountOps(s: SongRec, t: number, built: object, opts?: object): object[] }} RacksApi
 * @typedef {{ rackOf(s: SongRec, t: number): { g: object } | null; start(s: SongRec, t: number, g: object): { error: string; ops: object[] }; back(s: SongRec, t: number, id: string, ops: object[]): object[] }} RackTracksApi
 * @typedef {{ items(): unknown[]; ready(): Promise<void> }} LibraryApi
 * @typedef {{ sampleGroups(): SampleGroupRec[] }} DataApi
 * @typedef {{ encodePresetUrl(track: object, base: string): { url: string } }} N9PackApi
 * @typedef {{ link(g: object, hash: string): Promise<boolean> }} DawFilesApi
 * @typedef {{ repl(src: string, song: SongRec, at: { track: number; section: number }, shelf: object): Promise<{ ok: boolean; error?: string; song: SongRec }> }} DocRunApi
 * @typedef {{ mount(s: SongRec, t: number, built: object, page: object, sheet: object): object[]; sheetOf(page: object): object }} SynthbookLabApi
 * @typedef {{ PAGES?: { id: string; kit?: string }[] }} SynthbookPagesApi
 * @typedef {{ whole?: (name: string, ref: number) => () => object[] }} SoundKindsApi
 * @typedef {{ id: string; name: string; item?: { kind: string; name?: string } }} BrowseEntry
 * @typedef {{
 *   shelves: { families: { items: BrowseEntry[] }[] }[];
 *   ready(): Promise<void>;
 *   again(): Promise<void>;
 *   get(id: string): BrowseEntry | undefined;
 *   use(entry: BrowseEntry, t: number): Promise<boolean>;
 * }} BrowseInstance
 * @typedef {{ ALL?: { id: string }[]; kitOf?: (id: string) => PatchRec[] | null }} DrumMachinesApi
 * @typedef {{ all(kind: string): { id: string }[] }} WorldApi
 * @typedef {{ stands: { changeVoice(s: SongRec, x: { slot: number; kind: string }, name: string): object[] } }} TabletopApi
 * @typedef {{ levels?: { id: string }[] }} StoatsGameApi
 */

/** @param {unknown} v @returns {v is { boot(): HeadlessHandle }} */
const isBoot = v => typeof v === 'object' && v !== null && typeof Reflect.get(v, 'boot') === 'function';
/** @param {unknown} v @returns {v is object} */
const isObj = v => typeof v === 'object' && v !== null;
/** @param {unknown} v @param {string} k @returns {unknown} */
const prop = (v, k) => (isObj(v) ? Reflect.get(v, k) : undefined);

const rawHeadless = createRequire(import.meta.url)('./headless.js');
assert.ok(isBoot(rawHeadless));
const H = rawHeadless.boot();
await H.ready;

/** @param {string} rel */
function loadScript(rel) {
  const code = fs.readFileSync(new URL('../ui/' + rel, import.meta.url), 'utf8');
  vm.runInThisContext(code, { filename: 'ui/' + rel });
}
if (!Reflect.get(globalThis, 'S88Plain')) {
  Reflect.set(globalThis, 'S88Plain', { h: () => ({}), icon: () => ({}), menu() {}, choice: () => ({}), slider: () => ({}) });
}
if (!Reflect.get(globalThis, 'S88Rooms')) {
  Reflect.set(globalThis, 'S88Rooms', { need: async (/** @type {string} */ f) => { if (/\.js$/.test(f)) loadScript(f); } });
}
if (!Reflect.get(globalThis, 'document')) {
  Reflect.set(globalThis, 'document', {
    createElement: () => ({ src: '' }),
    body: {
      append(/** @type {{ src?: string; onload?: (() => void) | null }} */ el) {
        if (el?.src) { loadScript(el.src); el.onload?.(); }
      },
    },
  });
}
for (const file of ['sound-kinds.js', 'n9-pack.js', 'daw-files.js', 'doc-run.js', 'repl-engine.js', 'os/core/lab-synthbook.js', 'audition.js', 'daw-effects.js', 'browse.js']) {
  loadScript(file);
}

/** @param {string} name @returns {unknown} */
const needGlobal = name => {
  const v = Reflect.get(globalThis, name);
  assert.ok(v != null, 'missing global ' + name);
  return v;
};

/** @param {unknown} v @returns {v is AppApi} */
const isApp = v => typeof prop(v, 'editBy') === 'function';
/** @param {unknown} v @returns {v is CommandsApi} */
const isCommands = v => typeof prop(v, 'exec') === 'function';
/** @param {unknown} v @returns {v is OpsApi} */
const isOps = v => typeof prop(v, 'replaceSound') === 'function' && typeof prop(v, 'isSoundLoad') === 'function';
/** @param {unknown} v @returns {v is EditsApi} */
const isEdits = v => typeof prop(v, 'editSound') === 'function';
/** @param {unknown} v @returns {v is LibLoaderApi} */
const isLibLoader = v => typeof prop(v, 'presetsReady') === 'function';
/** @param {unknown} v @returns {v is DocApi} */
const isDoc = v => typeof prop(v, 'dispatch') === 'function';
/** @param {unknown} v @returns {v is HostApi} */
const isHost = v => typeof prop(v, 'say') === 'function';
/** @param {unknown} v @returns {v is FmApi} */
const isFm = v => typeof prop(v, 'single') === 'function';
/** @param {unknown} v @returns {v is RacksApi} */
const isRacks = v => typeof prop(v, 'mountOps') === 'function';
/** @param {unknown} v @returns {v is RackTracksApi} */
const isRackTracks = v => typeof prop(v, 'back') === 'function';
/** @param {unknown} v @returns {v is LibraryApi} */
const isLibrary = v => typeof prop(v, 'items') === 'function';
/** @param {unknown} v @returns {v is DataApi} */
const isData = v => typeof prop(v, 'sampleGroups') === 'function';
/** @param {unknown} v @returns {v is N9PackApi} */
const isN9Pack = v => typeof prop(v, 'encodePresetUrl') === 'function';
/** @param {unknown} v @returns {v is DawFilesApi} */
const isDawFiles = v => typeof prop(v, 'link') === 'function';
/** @param {unknown} v @returns {v is DocRunApi} */
const isDocRun = v => typeof prop(v, 'repl') === 'function';
/** @param {unknown} v @returns {v is SynthbookLabApi} */
const isSynthbookLab = v => typeof prop(v, 'mount') === 'function';
/** @param {unknown} v @returns {v is SoundKindsApi} */
const isSoundKinds = v => isObj(v);
/** @param {unknown} v @returns {v is (g: object) => BrowseInstance} */
const isBrowseFn = v => typeof v === 'function';
/** @param {unknown} v @returns {v is WorldApi} */
const isWorld = v => typeof prop(v, 'all') === 'function';
/** @param {unknown} v @returns {v is TabletopApi} */
const isTabletop = v => typeof prop(prop(v, 'stands'), 'changeVoice') === 'function';
/** @param {unknown} v @returns {v is DrumMachinesApi} */
const isDrumMachines = v => isObj(v) && Array.isArray(prop(v, 'ALL'));
/** @param {unknown} v @returns {v is SynthbookPagesApi} */
const isSynthbookPages = v => isObj(v) && Array.isArray(prop(v, 'PAGES'));
/** @param {unknown} v @returns {v is StoatsGameApi} */
const isStoatsGame = v => isObj(v) && Array.isArray(prop(v, 'levels'));

const M = H.M;
const U = H.U;
const rawA = needGlobal('S88App'); assert.ok(isApp(rawA)); const A = rawA;
const rawC = needGlobal('S88C'); assert.ok(isCommands(rawC)); const C = rawC;
const rawO = needGlobal('S88Ops'); assert.ok(isOps(rawO)); const O = rawO;
const rawE = needGlobal('S88Edits'); assert.ok(isEdits(rawE)); const E = rawE;
const rawL = needGlobal('S88L'); assert.ok(isLibLoader(rawL)); const L = rawL;
const rawDoc = needGlobal('S88Doc'); assert.ok(isDoc(rawDoc)); const Doc = rawDoc;
const rawHost = needGlobal('S88Host'); assert.ok(isHost(rawHost)); const Host = rawHost;
const rawF = needGlobal('S88Fm'); assert.ok(isFm(rawF)); const F = rawF;
const rawRacks = needGlobal('S88Racks'); assert.ok(isRacks(rawRacks)); const Racks = rawRacks;
const rawRT = needGlobal('S88RackTracks'); assert.ok(isRackTracks(rawRT)); const RackTracks = rawRT;
const rawLib = needGlobal('S88Library'); assert.ok(isLibrary(rawLib)); const Lib = rawLib;
const rawD = needGlobal('S88D'); assert.ok(isData(rawD)); const D = rawD;
const rawN9 = needGlobal('S88N9Pack'); assert.ok(isN9Pack(rawN9)); const N9Pack = rawN9;
const rawDF = needGlobal('S88DawFiles'); assert.ok(isDawFiles(rawDF)); const DawFiles = rawDF;
const rawDR = needGlobal('S88DocRun'); assert.ok(isDocRun(rawDR)); const DocRun = rawDR;
const rawSB = needGlobal('S88SynthbookLab'); assert.ok(isSynthbookLab(rawSB)); const SynthbookLab = rawSB;
const rawSK = needGlobal('S88SoundKinds'); assert.ok(isSoundKinds(rawSK)); const SoundKinds = rawSK;
const rawBrowse = needGlobal('S88Browse'); assert.ok(isBrowseFn(rawBrowse)); const makeBrowse = rawBrowse;
const rawW = needGlobal('S88World'); assert.ok(isWorld(rawW)); const W = rawW;
const rawT = needGlobal('S88Tabletop'); assert.ok(isTabletop(rawT)); const Tabletop = rawT;

await Promise.all([
  L.presetsReady('patches'),
  L.presetsReady('kits'),
  L.presetsReady('ops'),
  A.worldReady(),
]);
if (!Lib.items().length) await Lib.ready();

/** Put track t into a known family (via replaceSound) so callers can replace it cross-family.
 * @param {number} t @param {'analog' | 'fm6' | 'sampler' | 'model' | 'voice' | 'drum'} fam */
function seedTrack(t, fam) {
  U.track = t;
  U.pad = 0;
  U.op = 0;
  if (fam === 'drum') {
    const kit = Array.from({ length: 8 }, (_, k) =>
      M.patch({ name: 'PAD ' + (k + 1), note: 36 + k, ops: [M.op({ type: 'OSC' }), M.op({}), M.op({}), M.op({})] }));
    assert.equal(Doc.dispatch([O.set(['tracks', t, 'mode'], 3), O.replaceSound(['tracks', t, 'kit'], kit)], { label: 'SEED' }), true);
    return;
  }
  const patches = L.presets.patches || [];
  const fmPreset = patches.find(p => p.patch?.ops?.[0]?.type === 'FM6');
  const pianoPreset = patches.find(p => p.patch?.ops?.[0]?.type === 'PIANO');
  const initFm6 = F.INIT.FM6 || [];
  /** @type {Record<string, PatchRec>} */
  const byFam = {
    analog: M.patch({ name: 'SEED ANALOG', ops: [M.op({ type: 'OSC', wave: 1 }), M.op({}), M.op({}), M.op({})] }),
    fm6: fmPreset?.patch ? M.patch(O.clone(fmPreset.patch)) : A.fmPatch('FM6', initFm6, 'SEED FM6'),
    sampler: M.patch({ name: 'SEED SAMPLER', filter: 0, ops: [M.op({ type: 'SAMPLE', sample: 0 }), M.op({}), M.op({}), M.op({})] }),
    model: pianoPreset?.patch ? M.patch(O.clone(pianoPreset.patch)) : M.patch({ name: 'SEED MODEL', ops: [M.op({ type: 'PIANO' }), M.op({}), M.op({}), M.op({})] }),
    voice: M.patch({ name: 'SEED VOICE', ops: [M.op({ type: 'VOICE', engine: 6, singer: 0 }), M.op({}), M.op({}), M.op({})] }),
  };
  const chosen = byFam[fam];
  assert.ok(chosen);
  const ops = [O.set(['tracks', t, 'mode'], 0), O.replaceSound(['tracks', t, 'patch'], chosen)];
  if (M.song.tracks[t]?.host) ops.push(O.set(['tracks', t, 'host'], null));
  assert.equal(Doc.dispatch(ops, { label: 'SEED' }), true);
}

/** Reset to a fresh song, seed track t to startFam, run action, assert song changed & 1 Undo restores exact song.
 * @param {string} name
 * @param {'analog' | 'fm6' | 'sampler' | 'model' | 'voice' | 'drum'} startFam
 * @param {(t: number) => unknown | Promise<unknown>} run
 * @param {(after: SongRec) => void} [verify]
 * @param {number} [t]
 * @param {(t: number) => void} [prep] */
async function checkOneUndo(name, startFam, run, verify, t = 1, prep) {
  H.reset();
  seedTrack(t, startFam);
  if (prep) prep(t);
  Doc.seal();
  const before = JSON.stringify(M.song);
  const h0 = Doc.history.length;
  const res = await run(t);
  assert.notEqual(res, false, `${name}: should succeed on ${startFam} track`);
  const after = JSON.stringify(M.song);
  assert.notEqual(after, before, `${name}: song must change`);
  assert.equal(Doc.history.length, h0 + 1, `${name}: must record exactly 1 undo step`);
  if (verify) verify(M.song);
  assert.ok(Doc.undo(), `${name}: undo must succeed`);
  assert.equal(JSON.stringify(M.song), before, `${name}: single Undo must restore exact song before`);
}

test('helper preservation: O.ours cross-realm and A.editBy keep isSoundLoad', async () => {
  const foreign = vm.runInNewContext('({ name: "X", ops: [{ type: "SAMPLE", sample: 0 }] })');
  assert.ok(isObj(foreign));
  const op = O.replaceSound(['tracks', 1, 'patch'], M.patch(foreign));
  const copied = O.ours([op]);
  assert.ok(copied[0]);
  assert.equal(O.isSoundLoad(copied[0]), true);

  await checkOneUndo('A.editBy replaceSound', 'analog', t => {
    const p = M.patch({ name: 'EDITED SAMPLE', ops: [M.op({ type: 'SAMPLE', sample: 0 }), M.op({}), M.op({}), M.op({})] });
    return A.editBy([O.replaceSound(['tracks', t, 'patch'], p)], 'SWAP SAMPLE');
  }, s => assert.equal(s.tracks[1]?.patch?.ops?.[0]?.type, 'SAMPLE'));
});

test('point 2: patch.sampler cannot change family without replaceSound, but region edits stay allowed', () => {
  H.reset();
  seedTrack(1, 'analog');
  const analogBefore = JSON.stringify(M.song);
  const map = { regions: [{ sample: 0, lokey: 0, hikey: 127 }] };
  assert.equal(Doc.dispatch([O.set(['tracks', 1, 'patch', 'sampler'], map)], { label: 'SNEAK' }), false);
  assert.equal(JSON.stringify(M.song), analogBefore);
  assert.equal(Doc.dispatch([O.set(['tracks', 1, 'patch'], M.patch({ name: 'SNEAK', sampler: map }))], { label: 'SNEAK2' }), false);
  assert.equal(JSON.stringify(M.song), analogBefore);

  Doc.seal();
  assert.notEqual(C.exec('sample.map', { t: 1, map, name: 'MAPPED' }), false);
  assert.ok(M.song.tracks[1]?.patch?.sampler);
  const mappedBefore = JSON.stringify(M.song);
  assert.equal(Doc.dispatch([O.set(['tracks', 1, 'patch', 'sampler'], undefined)], { label: 'DROP' }), false);
  assert.equal(JSON.stringify(M.song), mappedBefore);
  assert.notEqual(C.exec('sample.region', { t: 1, i: 0, values: { lovel: 10 } }), false);
  assert.equal(M.song.tracks[1]?.patch?.sampler?.regions[0]?.lovel, 10);
  assert.ok(Doc.undo());
  assert.equal(JSON.stringify(M.song), mappedBefore);
  assert.ok(Doc.undo());
  assert.equal(JSON.stringify(M.song), analogBefore);
});

test('single-operator edits stay guarded cross-family', () => {
  H.reset();
  seedTrack(1, 'analog');
  const before = JSON.stringify(M.song);
  assert.equal(C.exec('op.kind', { k: 0, type: 'SAMPLE' }), false);
  assert.equal(C.exec('op.put', { k: 0, op: { type: 'FM6' }, fresh: true }), false);
  assert.equal(C.exec('patch.set', { fields: [[['ops', 0, 'type'], 'SAMPLE']] }), false);
  assert.equal(C.exec('sound.voice', { k: 1, op: { type: 'FM6' } }), false);
  assert.equal(JSON.stringify(M.song), before);
});

test('point 3 & 1: fm.slotSend and A.fmImport cross-family + truthful refusal on FM4/drum', async () => {
  /** @type {string[]} */
  const said = [];
  const origSay = Host.say;
  const init6 = F.INIT.FM6 || [];
  const init4 = F.INIT.FM4 || [];
  Host.say = s => { said.push(String(s)); };
  try {
    await checkOneUndo('fm.slotSend FM6->analog', 'analog', t => {
      const voices = Array.from({ length: 32 }, () => init6.slice());
      assert.ok(voices[0]);
      F.setName('FM6', voices[0], 'CROSS FM6');
      U.fmBank = { kind: 'FM6', name: 'TEST', voices, perfs: [], kept: [] };
      said.length = 0;
      return C.exec('fm.slotSend', { i: 0, t });
    }, s => {
      assert.equal(s.tracks[1]?.patch?.ops?.[0]?.type, 'FM6');
      assert.ok(said.some(m => /CROSS FM6 to /.test(m)));
    });

    H.reset();
    seedTrack(1, 'analog');
    const beforeFm4 = JSON.stringify(M.song);
    const voices4 = Array.from({ length: 32 }, () => init4.slice());
    assert.ok(voices4[0]);
    F.setName('FM4', voices4[0], 'OLD FM4');
    U.fmBank = { kind: 'FM4', name: 'OLD', voices: voices4, perfs: [], kept: [] };
    said.length = 0;
    assert.equal(C.exec('fm.slotSend', { i: 0, t: 1 }), false);
    assert.equal(JSON.stringify(M.song), beforeFm4);
    assert.equal(said.some(m => /OLD FM4 to /.test(m)), false);

    const v6 = init6.slice();
    F.setName('FM6', v6, 'IMP SIX');
    const syx6 = F.single('FM6', v6);
    await checkOneUndo('A.fmImport FM6->analog', 'analog', async () => {
      said.length = 0;
      const r = await A.fmImport('imp6.syx', syx6);
      assert.equal(r.ok, true);
      return r.ok;
    }, s => assert.equal(s.tracks[1]?.patch?.ops?.[0]?.type, 'FM6'));

    H.reset();
    seedTrack(1, 'analog');
    const beforeImp4 = JSON.stringify(M.song);
    const v4 = init4.slice();
    F.setName('FM4', v4, 'IMP FOUR');
    const r4 = await A.fmImport('imp4.syx', F.single('FM4', v4));
    assert.equal(r4.ok, false);
    assert.equal(JSON.stringify(M.song), beforeImp4);

    H.reset();
    seedTrack(0, 'drum');
    const beforeDrum = JSON.stringify(M.song);
    const rDrum = await A.fmImport('imp6.syx', syx6);
    assert.equal(rDrum.ok, false);
    assert.equal(JSON.stringify(M.song), beforeDrum);
  } finally {
    Host.say = origSay;
  }
});

test('sound links #p= (daw-files.js) replace cross-family in 1 Undo', async () => {
  await checkOneUndo('#p= link FM6->analog', 'analog', async t => {
    const fmPatch = A.fmPatch('FM6', F.INIT.FM6 || [], 'LINK FM6');
    const { url } = N9Pack.encodePresetUrl({ name: 'LINK FM6', patch: fmPatch, vecOn: 0, vecX: 64, vecY: 64, vecOrbit: 0 }, '');
    const hash = url.slice(url.indexOf('#p='));
    const g = { U: { t }, edit: (/** @type {object[]} */ ops, /** @type {string} */ label) => A.editBy(ops, label), nice: String, say() {} };
    return DawFiles.link(g, hash);
  }, s => assert.equal(s.tracks[1]?.patch?.ops?.[0]?.type, 'FM6'));
});

test('Browse callers (mine patches/kits, ops single-op guard, recipes, sound-kinds) cross-family + 1 Undo', async () => {
  const g = { U: { t: 1, k: 0 }, edit: (/** @type {object[]} */ ops, /** @type {string} */ label) => A.editBy(ops, label), nice: String, say() {}, hearSoon() {}, playing: () => false, patAt: () => 0, secName: () => 'A' };
  const browse = makeBrowse(g);
  await browse.ready();

  const fmPatch = A.fmPatch('FM6', F.INIT.FM6 || [], 'USER FM');
  await L.api('savePreset', 'patches', 'USER FM', JSON.stringify({ name: 'USER FM', cat: 'USER', patch: fmPatch }));
  const userKit = Array.from({ length: 8 }, (_, k) => M.patch({ name: 'UK' + k, note: 36 + k, ops: [M.op({ type: 'SAMPLE', sample: 0 }), M.op({}), M.op({}), M.op({})] }));
  await L.api('savePreset', 'kits', 'USER KIT', JSON.stringify({ name: 'USER KIT', cat: 'USER', kit: userKit }));
  await browse.again();

  const minePatch = browse.get('mine:patches/USER FM');
  assert.ok(minePatch, 'mine:patches/USER FM present');
  await checkOneUndo('browse mine patch FM6->analog', 'analog', t => browse.use(minePatch, t),
    s => assert.equal(s.tracks[1]?.patch?.ops?.[0]?.type, 'FM6'));

  const mineKit = browse.get('mine:kits/USER KIT');
  assert.ok(mineKit, 'mine:kits/USER KIT present');
  await checkOneUndo('browse mine kit SAMPLE->OSC drum', 'drum', t => browse.use(mineKit, t),
    s => assert.equal(s.tracks[1]?.kit?.[0]?.ops?.[0]?.type, 'SAMPLE'));

  const allItems = browse.shelves.flatMap(sh => sh.families.flatMap(f => f.items));
  const fmOpEntry = allItems.find(e => e.item?.kind === 'ops' && e.item?.name);
  assert.ok(fmOpEntry, 'an ops entry exists in Browse');
  H.reset();
  seedTrack(1, 'fm6');
  const beforeOp = JSON.stringify(M.song);
  if (!/FM/i.test(fmOpEntry.name)) {
    assert.equal(await browse.use(fmOpEntry, 1), false, 'single-operator browse ops edit stays guarded cross-family');
    assert.equal(JSON.stringify(M.song), beforeOp);
  }

  const recipeEntry = allItems.find(e => e.item?.kind === 'recipes');
  if (recipeEntry) {
    await checkOneUndo('browse recipe -> fm6', 'fm6', t => browse.use(recipeEntry, t),
      s => assert.equal(s.tracks[1]?.patch?.ops?.[0]?.type, 'BUILT'));
  }

  const wholeOps = SoundKinds.whole ? SoundKinds.whole('TEST', 0)() : null;
  if (wholeOps?.[0]) assert.equal(O.isSoundLoad(wholeOps[0]), true);
});

test('GM (sound.gm, sound.builtGm, sound.builtHybrid) cross-family + 1 Undo', async () => {
  const origCardIn = M.cardIn;
  await checkOneUndo('sound.gm -> fm6', 'fm6', () => {
    M.cards = M.cards || {};
    M.cards.GM = {
      programs: Array.from({ length: 128 }, (_, p) => ({ p, name: 'PIANO ' + p, family: 'Piano', group: 'GM 001 PIANO', env: { a: 2, d: 1000, s: 80, r: 200 } })),
      drums: { name: 'STANDARD KIT', group: 'GM DRUMS', env: { a: 0, d: 500, s: 0, r: 100 } },
    };
    M.cardIn = name => name === 'GM' || (origCardIn ? origCardIn(name) : false);
    try { return C.exec('sound.gm', { value: 0 }); }
    finally { M.cardIn = origCardIn; }
  }, s => assert.equal(s.tracks[1]?.patch?.ops?.[0]?.type, 'SAMPLE'));

  await checkOneUndo('sound.builtGm -> fm6', 'fm6', () => C.exec('sound.builtGm', { value: 0 }));

  await checkOneUndo('sound.builtHybrid -> fm6', 'fm6', () => C.exec('sound.builtHybrid', { name: 'supersaw-board' }),
    s => assert.equal(s.tracks[1]?.patch?.ops?.[0]?.type, 'BUILT'));
});

test('Sample & Regions (sample.use, sample.play, sample.toKeys, sample.toKit, sample.map) cross-family + 1 Undo', async () => {
  const groups = D.sampleGroups();
  const g0 = groups[0];
  assert.ok(g0, 'at least one sample group exists');

  await checkOneUndo('sample.use -> analog', 'analog', t => C.exec('sample.use', { group: g0.group, t }),
    s => assert.equal(s.tracks[1]?.patch?.ops?.[0]?.type, 'SAMPLE'));

  await checkOneUndo('sample.use -> fm6', 'fm6', t => C.exec('sample.use', { group: g0.group, t }),
    s => assert.equal(s.tracks[1]?.patch?.ops?.[0]?.type, 'SAMPLE'));

  await checkOneUndo('sample.play -> fm6', 'fm6', () => {
    U.sample.sel = g0.group;
    return C.exec('sample.play', {});
  }, s => assert.equal(s.tracks[1]?.patch?.ops?.[0]?.type, 'SAMPLE'));

  const sampleObj = M.samples[g0.best];
  assert.ok(sampleObj);
  const origSlices = sampleObj.slices;
  sampleObj.slices = [0, 1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000];
  try {
    await checkOneUndo('sample.toKeys -> fm6', 'fm6', () => {
      U.sample.sel = g0.group;
      return C.exec('sample.toKeys', {});
    }, s => assert.equal(s.tracks[1]?.patch?.ops?.[0]?.type, 'SAMPLE'));

    await checkOneUndo('sample.toKit -> drum(OSC)', 'drum', () => {
      U.sample.sel = g0.group;
      return C.exec('sample.toKit', {});
    }, s => assert.equal(s.tracks[0]?.kit?.[0]?.ops?.[0]?.type, 'SAMPLE'), 0, () => {
      C.exec('song.init', {}, { confirmed: true });
      seedTrack(0, 'drum');
    });
  } finally {
    sampleObj.slices = origSlices;
  }

  await checkOneUndo('sample.map -> fm6', 'fm6', t => C.exec('sample.map', { t, map: { regions: [{ sample: 0, lokey: 0, hikey: 127 }] }, name: 'SFZ MAP' }),
    s => assert.ok(s.tracks[1]?.patch?.sampler));
});

test('Cube, Voice, Drums, Files init, Edits, Notation, Score cross-family + 1 Undo', async () => {
  await checkOneUndo('A.cubeOps (full tracks) -> fm6', 'fm6', t => {
    const ops = A.cubeOps(M.song, 99, 'MY CUBE', t);
    return Doc.dispatch(ops, { label: 'CUBE' });
  }, s => assert.equal(s.tracks[1]?.patch?.ops?.[0]?.type, 'TABLE'), 1, () => {
    while (M.song.tracks.length < A.maxTracks()) {
      Doc.dispatch(E.addTrack(M.song, { name: 'EXTRA', mode: 0 }), { history: false });
    }
  });

  await checkOneUndo('voice.sung', 'voice', t => C.exec('voice.sung', { t, as: 'FOLK' }));
  await checkOneUndo('drum.other -> OSC drum', 'drum', () => C.exec('drum.other', { pad: 0, by: 1 }));

  await checkOneUndo('init.part TRACK -> fm6', 'fm6', () => C.exec('init.part', { i: 1 }, { confirmed: true }),
    s => assert.equal(s.tracks[1]?.patch?.ops?.[0]?.type, A.INIT.patch().ops?.[0]?.type));
  await checkOneUndo('init.part SOUND -> fm6', 'fm6', () => C.exec('init.part', { i: 4 }, { confirmed: true }),
    s => assert.equal(s.tracks[1]?.patch?.ops?.[0]?.type, A.INIT.patch().ops?.[0]?.type));
  await checkOneUndo('init.part KIT -> drum(SAMPLE)', 'drum', () => C.exec('init.part', { i: 5 }, { confirmed: true }),
    undefined, 1, t => {
      const sampleKit = Array.from({ length: 8 }, (_, k) => M.patch({ name: 'S' + k, note: 36 + k, ops: [M.op({ type: 'SAMPLE', sample: 0 }), M.op({}), M.op({}), M.op({})] }));
      Doc.dispatch([O.replaceSound(['tracks', t, 'kit'], sampleKit)], { history: false });
    });

  await checkOneUndo('E.editSound fm6<->analog', 'analog', t =>
    Doc.dispatch(E.editSound(M.song, t, 1), { label: 'EDIT SOUND' }),
    s => assert.equal(s.tracks[1]?.patch?.ops?.[0]?.type, 'FM6'), 1, t => {
      const alt = { name: 'ALT FM', patch: A.fmPatch('FM6', F.INIT.FM6 || [], 'ALT FM') };
      Doc.dispatch([O.set(['tracks', t, 'sounds'], [alt])], { history: false });
    });

  await checkOneUndo('E.removeSound mixed sounds', 'analog', t =>
    Doc.dispatch(E.removeSound(M.song, t, 1), { label: 'REMOVE SOUND' }),
    s => assert.equal(s.tracks[1]?.sounds?.length, 1), 1, t => {
      const alt1 = { name: 'ALT FM', patch: A.fmPatch('FM6', F.INIT.FM6 || [], 'ALT FM') };
      const alt2 = { name: 'ALT SMP', patch: M.patch({ name: 'ALT SMP', ops: [M.op({ type: 'SAMPLE', sample: 0 }), M.op({}), M.op({}), M.op({})] }) };
      Doc.dispatch([O.set(['tracks', t, 'sounds'], [alt1, alt2])], { history: false });
    });

  const fmPreset = (L.presets.patches || []).find(p => p.patch?.ops?.[0]?.type === 'FM6');
  assert.ok(fmPreset, 'FM6 preset exists');
  await checkOneUndo('notation.attr.set patch -> analog', 'analog', t =>
    C.exec('notation.attr.set', { t, patch: fmPreset.name }),
    s => assert.equal(s.tracks[1]?.patch?.ops?.[0]?.type, 'FM6'));

  await checkOneUndo('score.begin -> fm6', 'fm6', () => C.exec('score.begin', { name: 'PIANO PIECE', bars: 4 }));
});

test('Racks, Hosts, Synth Book, REPL (doc-run) cross-family + 1 Undo', async () => {
  const rawDm = Reflect.get(globalThis, 'S88DrumMachines');
  const dm = isDrumMachines(rawDm) ? rawDm : null;
  const dmId = dm?.ALL?.[0]?.id;
  if (dmId) {
    await checkOneUndo('RackTracks.start -> drum(OSC)', 'drum', t => {
      const h = RackTracks.rackOf(M.song, t);
      if (!h) return Doc.dispatch([O.replaceSound(['tracks', t, 'patch'], M.patch({ name: 'RACK', ops: [M.op({ type: 'TABLE', table: 'A', live: 1 }), M.op({}), M.op({}), M.op({})] }))], { label: 'START' });
      const r = RackTracks.start(M.song, t, h.g);
      assert.equal(r.error, '');
      return Doc.dispatch(r.ops, { label: 'RACK START' });
    }, undefined, 1, t => {
      const kit = dm?.kitOf ? dm.kitOf(dmId) : null;
      if (kit) Doc.dispatch([O.replaceSound(['tracks', t, 'kit'], O.clone(kit))], { history: false });
    });
  }

  H.reset();
  seedTrack(1, 'analog');
  const backed = RackTracks.back(M.song, 1, 'unit1', [O.replaceSound(['tracks', 1, 'patch'], M.patch({ name: 'U', ops: [M.op({ type: 'SAMPLE', sample: 0 }), M.op({}), M.op({}), M.op({})] }))]);
  assert.equal(backed.some(op => O.isSoundLoad(op)), true);

  const rBuilt = await Racks.run(await L.fetchText('spl/racks/acid-box.spl'), {
    lib: async (/** @type {string} */ n) => (await L.fetchText('spl/libraries/' + n + '.spl')) || (await L.fetchText('spl/libraries/modular/' + n + '.spl')),
  });
  const firstBuilt = rBuilt?.ok ? rBuilt.built?.[0] : null;
  if (firstBuilt) {
    await checkOneUndo('Racks.mountOps -> fm6', 'fm6', t => {
      const ops = Racks.mountOps(M.song, t, firstBuilt, { notes: false });
      return Doc.dispatch(ops, { label: 'MOUNT RACK' });
    }, s => assert.equal(s.tracks[1]?.patch?.ops?.[0]?.type, 'TABLE'));
  }

  const rawPages = Reflect.get(globalThis, 'S88SynthbookPages');
  const sbPages = isSynthbookPages(rawPages) ? rawPages : null;
  const kitPage = (sbPages?.PAGES || []).find(p => p.kit);
  if (kitPage) {
    await checkOneUndo('S88SynthbookLab.mount kit -> fm6', 'fm6', t => {
      const ops = SynthbookLab.mount(M.song, t, {}, kitPage, SynthbookLab.sheetOf(kitPage));
      return Doc.dispatch(ops, { label: 'SYNTHBOOK KIT' });
    }, s => assert.equal(s.tracks[1]?.mode, 3));
  }

  H.reset();
  seedTrack(1, 'analog');
  const fmPreset = (L.presets.patches || []).find(p => p.patch?.ops?.[0]?.type === 'FM6');
  assert.ok(fmPreset);
  const replRes = await DocRun.repl('preset ' + fmPreset.name, M.song, { track: 1, section: 0 }, { patches: L.presets.patches, kits: L.presets.kits });
  assert.equal(replRes.ok, true, 'REPL preset load cross-family failed: ' + (replRes.error || ''));
  assert.equal(replRes.song.tracks[1]?.patch?.ops?.[0]?.type, 'FM6');
});

test('Theory, Stoats, Room tabletop/stand, Colour/Sound rooms cross-family + 1 Undo', async () => {
  const rhythm = W.all('rhythm')[0];
  assert.ok(rhythm);
  await checkOneUndo('A.worldRhythmOps -> OSC drum', 'drum', () => {
    const got = A.worldRhythmOps(M.song, rhythm);
    assert.ok(got);
    return Doc.dispatch(got.ops, { label: 'WORLD RHYTHM' });
  });

  const example = W.all('example')[0];
  assert.ok(example);
  await checkOneUndo('A.worldExampleOps -> fm6', 'fm6', () => {
    const got = A.worldExampleOps(M.song, example);
    assert.ok(got);
    return Doc.dispatch(got.ops, { label: 'WORLD EXAMPLE' });
  });

  const scale = W.all('scale')[0];
  assert.ok(scale);
  await checkOneUndo('theory.use scale -> fm6', 'fm6', () => C.exec('theory.use', { id: scale.id }));

  await checkOneUndo('A.colourRoom.setOps -> fm6', 'fm6', t => {
    const p = M.patch({ name: 'TUNED', ops: [M.op({ type: 'SAMPLE', sample: 0 }), M.op({}), M.op({}), M.op({})] });
    return Doc.dispatch(A.colourRoom.setOps(t, { fine: 12 }, p), { label: 'COLOUR SET' });
  }, s => assert.equal(s.tracks[1]?.patch?.ops?.[0]?.type, 'SAMPLE'));

  await checkOneUndo('hear.add -> song', 'fm6', () => C.exec('hear.add', {
    made: {
      bpm: 110, len: 16, micro: [],
      tracks: [{ name: 'MADE', patch: M.patch({ name: 'MADE', ops: [M.op({ type: 'SAMPLE', sample: 0 }), M.op({}), M.op({}), M.op({})] }), patterns: [E.newPattern('A', 16)], inserts: [], level: 80, pan: 0, sends: [0, 0, 0] }],
    },
  }), s => assert.equal(s.tracks.at(-1)?.patch?.ops?.[0]?.type, 'SAMPLE'));

  await checkOneUndo('room.use preset -> fm6', 'fm6', t => C.exec('room.use', { t, preset: 'first' }));

  H.reset();
  assert.notEqual(C.exec('room.use', { t: 0, preset: 'first' }), false);
  assert.notEqual(C.exec('room.add', { kind: 'singer', x: 10, y: 10 }), false);
  const singerTrack = M.song.tracks.findIndex(tr => (tr.stands ?? -1) >= 0 && tr.patch?.ops?.[0]?.type === 'VOICE');
  assert.ok(singerTrack >= 0, 'singer stand track added');
  const singerSlot = M.song.tracks[singerTrack]?.stands;
  if (typeof singerSlot !== 'number') throw new Error('Expected numeric singer slot');
  assert.equal(Doc.dispatch([O.replaceSound(['tracks', singerTrack, 'patch'], M.patch({ name: 'SEED SAMPLE', ops: [M.op({ type: 'SAMPLE', sample: 0 }), M.op({}), M.op({}), M.op({})] }))], { history: false }), true);
  Doc.seal();
  const standBefore = JSON.stringify(M.song);
  const standH0 = Doc.history.length;
  const voiceOps = Tabletop.stands.changeVoice(M.song, { slot: singerSlot, kind: 'singer' }, 'Folk');
  assert.ok(voiceOps[0] && O.isSoundLoad(voiceOps[0]), 'changeVoice returns replaceSound op');
  assert.equal(Doc.dispatch(voiceOps, { label: 'VOICE PRESET' }), true);
  assert.notEqual(JSON.stringify(M.song), standBefore);
  assert.equal(M.song.tracks[singerTrack]?.patch?.ops?.[0]?.type, 'VOICE');
  assert.equal(Doc.history.length, standH0 + 1);
  assert.ok(Doc.undo());
  assert.equal(JSON.stringify(M.song), standBefore);

  H.reset();
  await L.presetsReady('kits');
  const rawStoats = Reflect.get(globalThis, 'S88StoatsGame');
  const stoatsGame = isStoatsGame(rawStoats) ? rawStoats : null;
  const stoatsLevels = stoatsGame?.levels || [];
  if (stoatsLevels[0] && stoatsLevels[1]) {
    assert.notEqual(C.exec('stoats.level', { id: stoatsLevels[0].id }), false);
    const stTrack = M.song.tracks.findIndex(tr => tr.mode === 3 && tr.name === 'STOATS');
    if (stTrack >= 0) {
      seedTrack(stTrack, 'drum');
      Doc.seal();
      const b = JSON.stringify(M.song), h0 = Doc.history.length;
      assert.notEqual(C.exec('stoats.level', { id: stoatsLevels[1].id }), false);
      assert.notEqual(JSON.stringify(M.song), b);
      assert.equal(Doc.history.length, h0 + 1);
      assert.ok(Doc.undo());
      assert.equal(JSON.stringify(M.song), b);
    }
  }
});

test('an operator selection cannot discard another family or change a secondary layer', () => {
  H.reset();
  seedTrack(1,'analog');
  const group=D.sampleGroups()[0]?.group;
  assert.ok(group);
  const before=JSON.stringify(M.song);
  for (const op of [0,1]) assert.equal(C.exec('sample.use',{group,op,t:1}),false);
  assert.equal(JSON.stringify(M.song),before);
  const mixed=M.patch({ops:[M.op({type:'SAMPLE',sample:0}),M.op({type:'OSC'})]});
  assert.ok(Doc.dispatch([O.replaceSound(['tracks',1,'patch'],mixed)]));
  const layered=JSON.stringify(M.song);
  assert.equal(C.exec('sample.use',{group,op:1,t:1}),false);
  assert.equal(JSON.stringify(M.song),layered);
});
