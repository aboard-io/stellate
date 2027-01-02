'use strict';
// Hosted VST3/AU/CLAP plug-ins command tests (runs with deterministic mock host.* in tests/headless.js, zero native plug-ins required).
/** @param {{ frames(n: number): void }} H @param {typeof import('node:assert/strict')} assert */
module.exports = (H, assert) => {
  /** @param {string} k */
  const win = k => Reflect.get(globalThis.window, k);
  /** @typedef {{ uid?: string; pluginId?: string; isInstrument?: number; stateRef?: string; params?: Record<string, number>; macroMap?: ({ paramId: number } | null)[]; macros?: number[]; bypass?: number; preferFreeze?: number; frozenMediaId?: number; frozenHash?: string; state?: string }} PluginItem */
  /** @typedef {{ extPlugins: PluginItem[]; inserts: { ext: PluginItem & { format?: string } }[] }} PluginTrack */
  /** @typedef {{ name: string; tracks: PluginTrack[] }} PluginSong */
  /** @type {{ song: PluginSong; hosting: boolean; initSong(n: number): PluginSong; host: { listPlugins(): Promise<{ pluginId?: string }[]>; freezeSlot(t: number, s: number): Promise<{ ok?: boolean; frozenMediaId?: number; frozenHash?: string }> } }} */ const M = Object(win('S88'));
  /** @type {{ exec(id: string, args: object, opts?: object): unknown }} */ const C = Object(win('S88C'));
  /** @type {{ load(s: PluginSong): void; history: unknown[]; undo(): void; redo(): void }} */ const doc = Object(win('S88Doc'));
  /** @type {{ readSong(s: PluginSong): PluginSong; validate(s: PluginSong): unknown[] }} */ const Schema = Object(win('S88Schema'));
  /** @type {{ write(s: PluginSong): string }} */ const SPL = Object(win('S88SongSpl'));
  /** @type {{ goes(s: PluginSong, lane: object): object | null }} */ const Auto = Object(win('S88Automation'));
  const loadBlank = () => {
    const s = Schema.readSong(M.initSong(4));
    s.name = 'PLUGIN TEST';
    doc.load(s);
    H.frames(1);
  };

  return {
    'plugin: scan, load instrument & effect, bypass, param + undo, macroMap, stateRef, freeze, window, reload': async () => {
      loadBlank();
      const listed = await M.host.listPlugins();
      assert.ok(Array.isArray(listed) && listed.some(p => p.pluginId === 'builtin://synth' || p.pluginId === 'mock://synth'), 'mock host lists synth');
      assert.notEqual(C.exec('plugin.scan', { dirs: [] }), false);

      // Load hosted instrument into track 0
      assert.notEqual(C.exec('plugin.load', {
        t: 0, slot: 0, role: 'instrument',
        plugin: {
          pluginId: 'mock://synth', name: 'Mock Synth', vendor: 'STELLATE', format: 'VST3',
          latencySamples: 64, stateRef: 'sha256:' + '1'.repeat(64),
        },
      }), false);
      const inst = () => { const x = M.song.tracks[0]?.extPlugins[0]; assert.ok(x); return x; };
      assert.equal(inst().pluginId, 'mock://synth');
      assert.equal(inst().isInstrument, 1);
      assert.equal(inst().stateRef, 'sha256:' + '1'.repeat(64));

      // Load hosted effect into track 1 insert slot 0
      assert.notEqual(C.exec('plugin.load', {
        t: 1, slot: 0, role: 'effect',
        plugin: {
          pluginId: 'mock://effect', name: 'Mock Chorus', vendor: 'STELLATE', format: 'AU',
          latencySamples: 128, stateRef: 'sha256:' + '2'.repeat(64),
        },
      }), false);
      const fx = () => { const x = M.song.tracks[1]?.inserts[0]; assert.ok(x); return x; };
      assert.equal(fx().ext.pluginId, 'mock://effect');
      assert.equal(fx().ext.format, 'AU');

      // Param + gesture coalescing + undo/redo
      const h0 = doc.history.length;
      C.exec('plugin.param', { t: 0, slot: 0, paramId: 101, value: 0.25, name: 'Cutoff' }, { merge: 'pparam:t0.p0:101' });
      C.exec('plugin.param', { t: 0, slot: 0, paramId: 101, value: 0.72, name: 'Cutoff' }, { merge: 'pparam:t0.p0:101' });
      assert.equal(doc.history.length, h0 + 1, 'consecutive gesture edits coalesce to one undo step');
      assert.equal(inst().params?.['101'], 0.72);
      doc.undo();
      assert.equal(inst().params, undefined);
      doc.redo();
      assert.equal(inst().params?.['101'], 0.72);

      // Macro & macroMap
      assert.notEqual(C.exec('plugin.macroMap', { t: 0, slot: 0, index: 2, paramId: 101, name: 'Cutoff', lo: 0.1, hi: 0.9 }), false);
      assert.notEqual(C.exec('plugin.macro', { t: 0, slot: 0, index: 2, value: 0.65 }), false);
      assert.equal(inst().macroMap?.[2]?.paramId, 101);
      assert.equal(inst().macros?.[2], 0.65);

      // Bypass explicit value & toggle
      assert.notEqual(C.exec('plugin.bypass', { t: 0, slot: 0, value: 1 }), false);
      assert.equal(inst().bypass, 1);
      assert.notEqual(C.exec('plugin.bypass', { t: 0, slot: 0 }), false);
      assert.equal(inst().bypass, 0);

      // stateRef undoable change
      assert.notEqual(C.exec('plugin.state', { t: 0, slot: 0, stateRef: 'sha256:' + 'a'.repeat(64) }), false);
      assert.equal(inst().stateRef, 'sha256:' + 'a'.repeat(64));
      doc.undo();
      assert.equal(inst().stateRef, 'sha256:' + '1'.repeat(64));

      // Freeze slot + frozenHash
      const fr = await M.host.freezeSlot(0, 0);
      assert.ok(fr && fr.ok && (fr.frozenMediaId ?? 0) > 0 && !!fr.frozenHash?.startsWith('sha256:'));
      assert.notEqual(C.exec('plugin.freeze', { t: 0, slot: 0, frozen: 1, frozenMediaId: fr.frozenMediaId, frozenHash: fr.frozenHash }), false);
      assert.equal(inst().preferFreeze, 1);
      assert.equal(inst().frozenMediaId, fr.frozenMediaId);
      assert.equal(inst().frozenHash, fr.frozenHash);
      assert.equal(inst().state, 'Frozen');

      // Window open/close & crash/reload
      const wOpen = C.exec('plugin.window', { t: 0, slot: 0, open: 1 });
      const wClose = C.exec('plugin.window', { t: 0, slot: 0, open: 0 });
      assert.notEqual(wOpen, false);
      assert.notEqual(wClose, false);
      assert.notEqual(C.exec('plugin.state', { t: 0, slot: 0, state: 'Crashed' }), false);
      assert.equal(inst().state, 'Crashed');
      assert.notEqual(C.exec('plugin.reload', { t: 0, slot: 0 }), false);
      assert.notEqual(C.exec('plugin.state', { t: 0, slot: 0, state: 'Live' }), false);
      assert.equal(inst().state, 'Live');

      // Schema validation clean
      assert.deepEqual(Schema.validate(M.song), []);
    },

    'plugin: SPL round-trip keeps stateRef/macroMap/frozenHash and omits inline state blobs': () => {
      loadBlank();
      assert.notEqual(C.exec('plugin.load', {
        t: 0, slot: 0, role: 'instrument',
        plugin: {
          pluginId: 'mock://synth', name: 'Mock Synth', vendor: 'STELLATE', format: 'VST3',
          stateRef: 'sha256:' + '9'.repeat(64),
          frozenMediaId: 12,
          frozenHash: 'sha256:' + '3'.repeat(64),
          stateBlob: 'QUFB'.repeat(200),
          macroMap: [{ paramId: 42, name: 'Cutoff', lo: 0, hi: 1 }],
        },
      }), false);
      const src = SPL.write(M.song);
      assert.ok(src.includes('stateRef:'), 'SPL keeps stateRef');
      assert.ok(src.includes('frozenHash:'), 'SPL keeps frozenHash');
      assert.ok(src.includes('macroMap:'), 'SPL keeps macroMap');
      assert.ok(!src.includes('stateBlob'), 'SPL omits inline stateBlob');
      assert.ok(!src.includes('QUFBQUFB'), 'SPL never dumps inline base64');
    },

    'plugin: automation lanes resolve plugin:<slot>:<paramId> and plugin:<slot>:macro:<0..7>': () => {
      loadBlank();
      assert.notEqual(C.exec('plugin.load', {
        t: 0, slot: 0, role: 'instrument',
        plugin: { pluginId: 'mock://synth', name: 'Mock Synth', format: 'VST3' },
      }), false);
      const pTarget = Auto.goes(M.song, { target: { track: 0, param: 'plugin:0:101', lo: 0, hi: 1 } });
      const pInfo = pTarget && typeof pTarget === 'object' ? Reflect.get(pTarget, 'pluginTarget') : null;
      assert.ok(pInfo && pInfo.paramId === 101 && !pInfo.isMacro);
      const mTarget = Auto.goes(M.song, { target: { track: 0, param: 'plugin:0:macro:3', lo: 0, hi: 1 } });
      const mInfo = mTarget && typeof mTarget === 'object' ? Reflect.get(mTarget, 'pluginTarget') : null;
      assert.ok(mInfo && mInfo.macroIndex === 3 && mInfo.isMacro);
      assert.equal(Auto.goes(M.song, { target: { track: 0, param: 'plugin:0:macro:9' } }), null);
      assert.equal(Auto.goes(M.song, { target: { track: 3, param: 'plugin:0:101' } }), null);
    },

    'plugin: PLUGIN sound kind gated on M.hosting and preserves extPlugins in kindWas': () => {
      loadBlank();
      /** @type {{ allKinds(): { id: string }[]; kindOf(s: PluginSong, t: number): string; had(s: PluginSong, t: number): { extPlugins?: unknown[] } }} */
      const SK2 = Object(win('S88SoundKinds') || require('../../ui/sound-kinds.js'));
      const wasHosting = M.hosting;
      try {
        M.hosting = false;
        assert.ok(!SK2.allKinds().some(k => k.id === 'PLUGIN'), 'PLUGIN kind hidden when M.hosting is false');
        M.hosting = true;
        assert.ok(SK2.allKinds().some(k => k.id === 'PLUGIN'), 'PLUGIN kind visible when M.hosting is true');
        assert.notEqual(C.exec('plugin.load', {
          t: 0, slot: 0, role: 'instrument',
          plugin: { pluginId: 'mock://synth', name: 'Mock Synth', format: 'VST3' },
        }), false);
        assert.equal(SK2.kindOf(M.song, 0), 'PLUGIN');
        const snap = SK2.had(M.song, 0);
        assert.ok(Array.isArray(snap.extPlugins) && snap.extPlugins.length === 1, 'had() preserves extPlugins');
      } finally {
        M.hosting = wasHosting;
      }
    },

    'plugin: loading a second instrument replaces slot 0 and PLUGIN kind pick works without crashing': async () => {
      loadBlank();
      const wasHosting = M.hosting;
      try {
        M.hosting = true;
        // Load first instrument (no explicit slot -> slot 0)
        assert.notEqual(C.exec('plugin.load', {
          t: 0, role: 'instrument',
          plugin: { pluginId: 'mock://synth-a', name: 'Synth A', format: 'VST3', uniqueId: 1001, fileOrIdentifier: 'VST3:A' },
        }), false);
        assert.equal(M.song.tracks[0]?.extPlugins.length, 1);
        assert.equal(M.song.tracks[0]?.extPlugins[0]?.pluginId, 'mock://synth-a');

        // Load second instrument -> replaces slot 0 instead of appending a second instrument
        assert.notEqual(C.exec('plugin.load', {
          t: 0, role: 'instrument',
          plugin: { pluginId: 'mock://synth-b', name: 'Synth B', format: 'AU', uniqueId: 2002, fileOrIdentifier: 'AudioUnit:Synths/aumu,S88b,Emuv' },
        }), false);
        assert.equal(M.song.tracks[0]?.extPlugins.length, 1, 'replacing hosted instrument keeps single slot 0 entry');
        assert.equal(M.song.tracks[0]?.extPlugins[0]?.pluginId, 'mock://synth-b');
        assert.equal(Reflect.get(M.song.tracks[0]?.extPlugins[0] || {}, 'uniqueId'), 2002);
        assert.equal(Reflect.get(M.song.tracks[0]?.extPlugins[0] || {}, 'fileOrIdentifier'), 'AudioUnit:Synths/aumu,S88b,Emuv');

        // PLUGIN kind pick() on a fresh track without kindWas loads first available instrument and never crashes
        /** @type {{ connect(o: object): void; pick(t: number, kind: string): Promise<boolean>; kindOf(s: PluginSong, t: number): string }} */
        const SK2 = Object(win('S88SoundKinds') || require('../../ui/sound-kinds.js'));
        /** @type {string[]} */
        const said = [];
        SK2.connect({
          say: (/** @type {string} */ s) => said.push(s),
          hear() {}, changed() {}, ready: async () => {}, kits: () => [], patches: () => [],
        });
        const picked = await SK2.pick(1, 'PLUGIN');
        assert.equal(picked, true, 'pick(t, PLUGIN) succeeds when a scanned instrument exists');
        assert.equal(SK2.kindOf(M.song, 1), 'PLUGIN');
        assert.equal(M.song.tracks[1]?.extPlugins[0]?.pluginId, 'mock://synth');
      } finally {
        M.hosting = wasHosting;
      }
    },

    'plugin: PNG save/open round-trip keeps stateRef, extStates, frozenMediaId, warns on capture error, and survives hosting-off resave': async () => {
      loadBlank();
      /** @type {{ songPNG(name?: string): Promise<Uint8Array>; songFromPNG(b: Uint8Array): Promise<PluginSong | null>; mediaOf(s: PluginSong): number[] }} */
      const L = Object(win('S88L'));
      /** @type {{ toB64(u: Uint8Array): string; fromB64(b: string): Uint8Array; importSong(b: Uint8Array): Promise<{ json: string; extStates?: Record<string, Uint8Array> } | null> }} */
      const P = Object(win('S88PNG'));
      const wasHosting = M.hosting;
      const origAudioOut = Reflect.get(M, 'audioOut');
      const origAudioIn = Reflect.get(M, 'audioIn');
      const origHost = Reflect.get(M, 'host');
      try {
        M.hosting = true;
        // Put a state blob into the mock host store and load an instrument + frozen stem
        const rawState = new Uint8Array([10, 20, 30, 40, 50, 60, 70, 80]);
        const ref1 = await Reflect.get(origHost, 'saveStateBlob')(P.toB64(rawState));
        assert.ok(ref1.startsWith('sha256:'), 'mock host saves state blob');
        assert.notEqual(C.exec('plugin.load', {
          t: 0, slot: 0, role: 'instrument',
          plugin: {
            pluginId: 'mock://synth', name: 'Mock Synth', vendor: 'STELLATE', format: 'VST3',
            stateRef: ref1, frozenMediaId: 77, frozenHash: 'sha256:' + '4'.repeat(64), preferFreeze: 1,
          },
        }), false);
        assert.ok(L.mediaOf(M.song).includes(77), 'L.mediaOf includes plugin frozenMediaId');

        // Mock audioOut/audioIn for frozen stem take 77 -> remapped to 88 on open
        const fakePcm = P.toB64(new Uint8Array(32).fill(7));
        Reflect.set(M, 'audioOut', async (/** @type {number[]} */ ids) => ids.map(id => ({ id, name: 'FREEZE', rate: 48000, pcm: fakePcm })));
        Reflect.set(M, 'audioIn', async (/** @type {{ id: number }[]} */ items) => Object.fromEntries(items.map(it => [it.id, it.id + 11])));

        // Save as PNG while captureStates reports a new ref (with matching pluginId) for the live instrument's uid
        const instUid = M.song.tracks[0]?.extPlugins[0]?.uid;
        assert.ok(typeof instUid === 'string' && instUid.length > 0, 'plugin.load assigns a stable uid');
        const rawState2 = new Uint8Array([99, 98, 97, 96, 95, 94, 93, 92]);
        const ref2 = await Reflect.get(origHost, 'saveStateBlob')(P.toB64(rawState2));
        Reflect.set(M, 'host', {
          ...origHost,
          captureStates: async () => ({ refs: { [instUid]: ref2 }, plugins: { [instUid]: 'mock://synth' }, errors: [] }),
        });
        const png1 = await L.songPNG('ROUNDTRIP');
        const rawImported = await P.importSong(png1);
        assert.ok(rawImported && rawImported.extStates && rawImported.extStates[ref2], 'PNG stEs chunk carries captured extState blob');
        assert.deepEqual([...rawImported.extStates[ref2]], [...rawState2], 'extState bytes survive PNG deflate/inflate intact');

        // Open where hosting is OFF (browser/no native state store) -> keeps metadata, frozenMediaId (remapped), and extStates!
        M.hosting = false;
        Reflect.set(M, 'host', {
          ...origHost,
          captureStates: async () => ({ refs: {}, plugins: {}, errors: [] }),
          loadStateBlob: async () => '',
          saveStateBlob: async () => '',
        });
        const openedOff = await L.songFromPNG(png1);
        assert.ok(openedOff, 'song opens from PNG with hosting off');
        const pOff = openedOff.tracks[0]?.extPlugins[0];
        assert.equal(pOff?.stateRef, ref2, 'stateRef preserved when opened with hosting off');
        assert.equal(pOff?.frozenMediaId, 88, 'frozenMediaId remapped cleanly on PNG open');

        // Save again while hosting is OFF -> everything of theirs is kept!
        doc.load(openedOff);
        const png2 = await L.songPNG('RESAVED_OFF');
        const raw2 = await P.importSong(png2);
        assert.ok(raw2?.extStates?.[ref2], 're-saving with hosting off keeps embedded extStates blob');
        assert.deepEqual([...raw2.extStates[ref2]], [...rawState2], 'extState bytes intact after hosting-off re-save');
        const reopened = await L.songFromPNG(png2);
        assert.equal(reopened?.tracks[0]?.extPlugins[0]?.stateRef, ref2);
        assert.equal(reopened?.tracks[0]?.extPlugins[0]?.frozenMediaId, 99);

        // If captureStates fails for a slot, save warns and keeps last known stateRef (never silently dropped)
        M.hosting = true;
        Reflect.set(M, 'host', {
          ...origHost,
          captureStates: async () => ({ refs: {}, plugins: {}, errors: [{ slotId: instUid, name: 'Mock Synth', error: 'Worker crashed' }] }),
        });
        const pngWarn = await L.songPNG('WARN_SAVE');
        const warnings = Reflect.get(M, 'lastSaveWarnings');
        assert.ok(Array.isArray(warnings) && warnings.length === 1 && warnings[0].slotId === instUid, 'save records warning when state capture fails');
        const afterWarn = await L.songFromPNG(pngWarn);
        assert.equal(afterWarn?.tracks[0]?.extPlugins[0]?.stateRef, ref2, 'last known stateRef kept on capture failure');
      } finally {
        M.hosting = wasHosting;
        Reflect.set(M, 'audioOut', origAudioOut);
        Reflect.set(M, 'audioIn', origAudioIn);
        Reflect.set(M, 'host', origHost);
      }
    },

    'plugin: stale freeze detection catches note, setting, and tempo edits and clears on undo or re-freeze': () => {
      loadBlank();
      /** @type {{ hash(s: PluginSong, t: number, p: PluginItem): string; isStale(s: PluginSong, t: number, p: PluginItem): boolean }} */
      const PF = Object(win('S88PluginFreeze'));
      assert.notEqual(C.exec('plugin.load', {
        t: 0, slot: 0, role: 'instrument',
        plugin: {
          pluginId: 'mock://synth', name: 'Mock Synth', vendor: 'STELLATE', format: 'VST3',
          stateRef: 'sha256:' + '5'.repeat(64),
        },
      }), false);
      const inst = () => { const x = M.song.tracks[0]?.extPlugins[0]; assert.ok(x); return x; };

      // Freeze computes source fingerprint automatically when frozenHash is omitted
      assert.notEqual(C.exec('plugin.freeze', { t: 0, slot: 0, frozen: 1, frozenMediaId: 55 }), false);
      assert.ok(inst().frozenHash?.startsWith('sha256:'), 'plugin.freeze records deterministic source hash');
      assert.equal(PF.isStale(M.song, 0, inst()), false, 'fresh freeze matches its notes and settings');

      // Editing a note on track 0 marks the freeze stale; undoing restores fresh state
      assert.notEqual(C.exec('track.select', { t: 0 }), false);
      assert.notEqual(C.exec('note.add', { notes: [{ s: 0, n: 64, v: 100, l: 4 }] }), false);
      assert.equal(PF.isStale(M.song, 0, inst()), true, 'editing track notes marks freeze stale');
      doc.undo();
      assert.equal(PF.isStale(M.song, 0, inst()), false, 'undoing note edit clears stale flag');

      // Editing an unrelated track does NOT mark track 0 stale
      assert.notEqual(C.exec('track.select', { t: 2 }), false);
      assert.notEqual(C.exec('note.add', { notes: [{ s: 0, n: 48, v: 100, l: 4 }] }), false);
      assert.equal(PF.isStale(M.song, 0, inst()), false, 'editing another track keeps track 0 freeze fresh');

      // Editing a plug-in parameter marks the freeze stale; re-freezing clears it
      assert.notEqual(C.exec('plugin.param', { t: 0, slot: 0, paramId: 101, value: 0.42 }), false);
      assert.equal(PF.isStale(M.song, 0, inst()), true, 'changing a plug-in parameter marks freeze stale');
      assert.notEqual(C.exec('plugin.freeze', { t: 0, slot: 0, frozen: 1, frozenMediaId: 56 }), false);
      assert.equal(PF.isStale(M.song, 0, inst()), false, 're-freezing updates source hash and clears stale flag');

      // Changing song BPM marks freeze stale
      assert.notEqual(C.exec('song.bpm', { value: 138 }), false);
      assert.equal(PF.isStale(M.song, 0, inst()), true, 'changing song tempo marks freeze stale');
    },

    'plugin: MUST 1b/3/7/8/9 + LATER 8/9/10 — trust prompt, uid remove+undo capture, IDB persistence & missing-blob refusal, strict stamping, safeHostCall, corrupt/hash/limit PNG': async () => {
      loadBlank();
      /** @type {{ songPNG(name?: string): Promise<Uint8Array>; songFromPNG(b: Uint8Array): Promise<PluginSong | null>; clearExtStateMemory(): void; saveSong(o?: object): Promise<string> }} */
      const L = Object(win('S88L'));
      /** @type {{ toB64(u: Uint8Array): string; fromB64(b: string): Uint8Array; sha256Bytes(u: Uint8Array): string; MAX_EXT_STATE_TOTAL: number; exportSong(s: string, m: unknown, sm?: unknown[], ex?: Record<string, Uint8Array> | null): Promise<Uint8Array>; importSong(b: Uint8Array): Promise<{ json: string; extStates?: Record<string, Uint8Array>; extStateErrors?: string[] } | null>; chunks(b: Uint8Array): { type: string; data: Uint8Array }[]; encode(r: unknown, ex: Uint8Array, meta: unknown, extra: { type: string; data: Uint8Array }[]): Promise<Uint8Array> }} */
      const P = Object(win('S88PNG'));
      const wasHosting = M.hosting;
      const origHost = Reflect.get(M, 'host');
      const origIdb = Reflect.get(globalThis, 'indexedDB');
      const origMaxTotal = P.MAX_EXT_STATE_TOTAL;
      /** @type {Map<string, Uint8Array>} */
      const fakeIdbStore = new Map();
      // Minimal in-memory IndexedDB stand-in to test page-reload persistence of state blobs
      const fakeIdb = {
        open() {
          /** @type {{ result: object; onsuccess?: () => void }} */
          const req = {
            result: {
              objectStoreNames: { contains: () => true },
              createObjectStore() {},
              transaction() {
                /** @type {{ objectStore: () => object; oncomplete?: () => void }} */
                const tx = {
                  objectStore: () => ({
                    put: (/** @type {Uint8Array} */ val, /** @type {string} */ key) => { fakeIdbStore.set(key, val); },
                    get: (/** @type {string} */ key) => {
                      /** @type {{ result: Uint8Array | undefined; onsuccess?: () => void }} */
                      const greq = { result: fakeIdbStore.get(key) };
                      queueMicrotask(() => { if (typeof greq.onsuccess === 'function') greq.onsuccess(); });
                      return greq;
                    },
                  }),
                };
                queueMicrotask(() => { if (typeof tx.oncomplete === 'function') tx.oncomplete(); });
                return tx;
              },
            },
          };
          queueMicrotask(() => { if (typeof req.onsuccess === 'function') req.onsuccess(); });
          return req;
        },
      };
      try {
        Reflect.set(globalThis, 'indexedDB', fakeIdb);
        M.hosting = true;

        // --- MUST 3: uid + capturePluginStates before plugin.remove keeps edits in the SAME undo step!
        assert.notEqual(C.exec('plugin.load', {
          t: 0, slot: 0, role: 'instrument',
          plugin: { pluginId: 'mock://synth', name: 'Mock Synth', format: 'VST3', stateRef: 'sha256:' + '1'.repeat(64) },
        }), false);
        const uid0 = Reflect.get(M.song.tracks[0]?.extPlugins[0] || {}, 'uid');
        assert.ok(typeof uid0 === 'string' && uid0.length > 0, 'MUST 3: plugin.load sets descriptor uid');
        const liveBytes = new Uint8Array([42, 43, 44, 45, 46, 47, 48, 49]);
        const liveRef = 'sha256:' + P.sha256Bytes(liveBytes);
        Reflect.set(M, 'host', {
          ...origHost,
          captureStates: async () => ({ refs: { [uid0]: liveRef }, plugins: { [uid0]: 'mock://synth' }, errors: [] }),
          loadStateBlob: async (/** @type {string} */ r) => r === liveRef ? P.toB64(liveBytes) : '',
        });
        const histBefore = doc.history.length;
        await Reflect.get(M, 'capturePluginStates')();
        assert.equal(doc.history.length, histBefore, 'capturePluginStates adds no extra undo step');
        assert.notEqual(C.exec('plugin.remove', { t: 0, slot: 0, isInstrument: true }), false);
        assert.equal(doc.history.length, histBefore + 1, 'MUST 3: capture + remove is ONE undo step');
        assert.equal(M.song.tracks[0]?.extPlugins.length, 0);
        doc.undo();
        assert.equal(M.song.tracks[0]?.extPlugins[0]?.stateRef, liveRef, 'MUST 3: undo of remove restores captured live stateRef');
        assert.equal(Reflect.get(M.song.tracks[0]?.extPlugins[0] || {}, 'uid'), uid0, 'MUST 3: undo restores same uid');

        // Duplicating a track gives the copy a distinct uid
        assert.notEqual(C.exec('track.duplicate', { t: 0 }), false);
        const dupUid = Reflect.get(M.song.tracks[1]?.extPlugins[0] || {}, 'uid');
        assert.ok(typeof dupUid === 'string' && dupUid && dupUid !== uid0, 'MUST 3: duplicateTrack assigns a fresh uid');

        // --- MUST 8: lib.js stamps ONLY live first instrument & inserts with matching pluginId, NEVER kindWas.PLUGIN or 2nd instrument
        loadBlank();
        assert.notEqual(C.exec('plugin.load', {
          t: 0, slot: 0, role: 'instrument',
          plugin: { pluginId: 'mock://synth', name: 'LiveInst', format: 'VST3', stateRef: 'sha256:' + 'a'.repeat(64) },
        }), false);
        assert.notEqual(C.exec('plugin.load', {
          t: 0, slot: 1, role: 'effect',
          plugin: { pluginId: 'mock://effect', name: 'LiveFx', format: 'AU', stateRef: 'sha256:' + 'b'.repeat(64) },
        }), false);
        // Inject a secondary entry in extPlugins and a stashed kindWas.PLUGIN entry
        const draft = JSON.parse(JSON.stringify(M.song));
        const liveInstUid = draft.tracks[0].extPlugins[0].uid;
        const liveFxUid = draft.tracks[0].inserts[1].ext.uid;
        draft.tracks[0].extPlugins.push({
          slot: 1, uid: 'uid-second-inst', isInstrument: 1, pluginId: 'mock://synth',
          name: 'SecondInst', format: 'VST3', stateRef: 'sha256:' + 'c'.repeat(64),
        });
        draft.tracks[0].kindWas = {
          PLUGIN: {
            mode: 0,
            extPlugins: [{
              slot: 0, uid: 'uid-stashed', isInstrument: 1, pluginId: 'mock://synth',
              name: 'StashedInst', format: 'VST3', stateRef: 'sha256:' + 'd'.repeat(64),
            }],
          },
        };
        doc.load(draft);
        const newInstRef = 'sha256:' + P.sha256Bytes(new Uint8Array([1, 2, 3, 4]));
        const wrongFxRef = 'sha256:' + P.sha256Bytes(new Uint8Array([5, 6, 7, 8]));
        const stashedRef = 'sha256:' + P.sha256Bytes(new Uint8Array([9, 10, 11, 12]));
        Reflect.set(M, 'host', {
          ...origHost,
          captureStates: async () => ({
            refs: {
              [liveInstUid]: newInstRef,
              'uid-second-inst': stashedRef,
              'uid-stashed': stashedRef,
              [liveFxUid]: wrongFxRef,
            },
            plugins: {
              [liveInstUid]: 'mock://synth',
              'uid-second-inst': 'mock://synth',
              'uid-stashed': 'mock://synth',
              [liveFxUid]: 'mock://DIFFERENT-PLUGIN', // Mismatched pluginId!
            },
            errors: [],
          }),
          loadStateBlob: async (/** @type {string} */ r) => {
            if (r === newInstRef) return P.toB64(new Uint8Array([1, 2, 3, 4]));
            return '';
          },
        });
        const stampPng = await L.songPNG('STAMP_CHECK');
        const stampRaw = await P.importSong(stampPng);
        assert.ok(stampRaw);
        const stampSong = JSON.parse(stampRaw.json);
        assert.equal(stampSong.tracks[0].extPlugins[0].stateRef, newInstRef, 'MUST 8: live first instrument stamped');
        assert.equal(stampSong.tracks[0].extPlugins[1].stateRef, 'sha256:' + 'c'.repeat(64), 'MUST 8: secondary instrument NOT stamped');
        assert.equal(stampSong.tracks[0].kindWas.PLUGIN.extPlugins[0].stateRef, 'sha256:' + 'd'.repeat(64), 'MUST 8: kindWas.PLUGIN NOT stamped');
        assert.equal(stampSong.tracks[0].inserts[1].ext.stateRef, 'sha256:' + 'b'.repeat(64), 'MUST 8: mismatched pluginId NOT stamped');

        // --- MUST 1b & MUST 7: Opened file marks state untrusted until approved once; IndexedDB survives reload; missing blob warns & refuses silent overwrite!
        const blobBytes = new Uint8Array([71, 72, 73, 74, 75, 76]);
        const blobRef = 'sha256:' + P.sha256Bytes(blobBytes);
        loadBlank();
        assert.notEqual(C.exec('plugin.load', {
          t: 0, slot: 0, role: 'instrument',
          plugin: { pluginId: 'mock://synth', name: 'Mock Synth', format: 'VST3', stateRef: blobRef },
        }), false);
        const pngWithBlob = await P.exportSong(JSON.stringify(M.song), M, [], { [blobRef]: blobBytes });
        /** @type {string[][]} */ const untrustedCalls = [];
        /** @type {[string[], boolean][]} */ const approveCalls = [];
        M.hosting = false;
        Reflect.set(M, 'host', {
          ...origHost,
          loadStateBlob: async () => '',
          saveStateBlob: async () => '',
          markStateUntrusted: async (/** @type {string[]} */ refs) => { untrustedCalls.push(refs); return { ok: true }; },
          approveStates: async (/** @type {string[]} */ refs, /** @type {boolean} */ allow) => { approveCalls.push([refs, allow]); return { ok: true }; },
        });
        const opened7 = await L.songFromPNG(pngWithBlob);
        assert.ok(opened7);
        assert.ok(Reflect.get(M, 'pendingStateApproval').has(blobRef), 'MUST 1b: opened file stateRef marked pending approval');
        assert.deepEqual(untrustedCalls, [[blobRef]], 'MUST 1b: host.markStateUntrusted called for opened blob');
        await Reflect.get(M, 'approveOpenedStates')(true);
        assert.ok(!Reflect.get(M, 'pendingStateApproval').has(blobRef), 'MUST 1b: approveOpenedStates clears pending');
        assert.deepEqual(approveCalls, [[[blobRef], true]], 'MUST 1b: host.approveStates called once');

        // Simulate browser page reload: clear RAM cache, keep IndexedDB!
        doc.load(opened7);
        L.clearExtStateMemory();
        const savedAfterReload = await L.songPNG('RELOADED_OK');
        const reimported7 = await P.importSong(savedAfterReload);
        assert.ok(reimported7?.extStates?.[blobRef], 'MUST 7: blob recovered from IndexedDB after RAM cleared (page reload)');
        assert.deepEqual([...reimported7.extStates[blobRef]], [...blobBytes]);
        assert.equal((Reflect.get(M, 'lastSaveWarnings') || []).length, 0);

        // Save song into Songs, Yours so there IS an existing good file, then lose both RAM and IDB!
        await L.saveSong({ as: true });
        L.clearExtStateMemory();
        fakeIdbStore.clear();
        const missingPng = await L.songPNG('MISSING_WARN');
        assert.ok(missingPng instanceof Uint8Array);
        const missWarns = Reflect.get(M, 'lastSaveWarnings');
        assert.ok(Array.isArray(missWarns) && missWarns.some((/** @type {{ missingBlob?: boolean }} */ w) => w.missingBlob),
          'MUST 7: missing blob warns even when M.hosting is false');
        await assert.rejects(() => L.saveSong(), /missing/i, 'MUST 7: saveSong refuses to overwrite existing good file silently when blob is missing');

        // --- MUST 9: bridge.js safeHostCall reports error entry when host.captureStates throws!
        Reflect.set(M, 'host', origHost);
        const origOverride = Reflect.get(H, 'replyOverride');
        Reflect.set(H, 'replyOverride', (/** @type {string} */ cmd) => {
          if (cmd === 'host.captureStates') return null; // null result / failure on native plugin
          return undefined;
        });
        try {
          const capErr = await Reflect.get(origHost, 'captureStates')();
          assert.ok(Array.isArray(capErr.errors) && capErr.errors.length > 0,
            'MUST 9: bridge.js safeHostCall returns an error entry instead of silent empty errors');
        } finally {
          Reflect.set(H, 'replyOverride', origOverride);
        }

        // --- LATER 8, 9, 10: corrupt state chunk does not stop song open; hash mismatch rejected; total size limit throws clear message
        const goodB = new Uint8Array([1, 3, 5, 7, 9]);
        const goodRef = 'sha256:' + P.sha256Bytes(goodB);
        const badHashRef = 'sha256:' + 'f'.repeat(64); // hash does not match bytes!
        const pngWithMismatch = await P.exportSong(JSON.stringify(M.song), M, [], {
          [goodRef]: goodB,
          [badHashRef]: new Uint8Array([9, 9, 9]),
        });
        const resMismatch = await P.importSong(pngWithMismatch);
        assert.ok(resMismatch && resMismatch.extStates?.[goodRef] && !resMismatch.extStates?.[badHashRef],
          'LATER 9: hash mismatch blob rejected while valid blob kept');
        assert.ok(resMismatch.extStateErrors?.some(e => /hash mismatch/i.test(e)), 'LATER 9: hash mismatch reported');

        // Corrupt the deflate bytes of one entry inside stEs -> song STILL opens!
        const chunks = P.chunks(pngWithBlob);
        const stEs = chunks.find(c => c.type === 'stEs');
        assert.ok(stEs);
        const corruptData = stEs.data.slice();
        // Flip last 4 bytes of compressed deflate stream
        for (let i = corruptData.length - 4; i < corruptData.length; ++i) corruptData[i] = (corruptData[i] ?? 0) ^ 0xff;
        const pngCorrupt = await P.encode(
          Reflect.get(P, 'picture')({ ...M.song, clips: [], loop: [0, 1], band: null }, M),
          chunks.find(c => c.type === 'stLa')?.data || new Uint8Array(),
          null,
          [{ type: 'stEs', data: corruptData }],
        );
        const resCorrupt = await P.importSong(pngCorrupt);
        assert.ok(resCorrupt && typeof resCorrupt.json === 'string' && resCorrupt.json.length > 0,
          'LATER 8: one corrupt state chunk never stops a song from opening');
        assert.ok(resCorrupt.extStateErrors?.some(e => /corrupt/i.test(e)), 'LATER 8: corrupt state chunk reported');

        // Total size limit throws a clear message
        P.MAX_EXT_STATE_TOTAL = 16;
        await assert.rejects(
          () => P.exportSong(JSON.stringify(M.song), M, [], { [goodRef]: new Uint8Array(32).fill(1) }),
          /limit/i,
          'LATER 10: exceeding total state size limit throws a clear message',
        );
      } finally {
        P.MAX_EXT_STATE_TOTAL = origMaxTotal;
        M.hosting = wasHosting;
        Reflect.set(M, 'host', origHost);
        Reflect.set(globalThis, 'indexedDB', origIdb);
        L.clearExtStateMemory();
      }
    },

    'plugin: whatever takes a hosted plug-in out, undo gives it back as it last was; undo of a knob leaves its state alone': async () => {
      const origHost = Reflect.get(M, 'host'), origHosting = M.hosting;
      const old = 'sha256:' + '1'.repeat(64), live = 'sha256:' + '2'.repeat(64);
      const uidOf = (/** @type {PluginItem | undefined} */ p) => { assert.ok(p?.uid); return p.uid; };
      const load = (/** @type {string} */ role) => {
        loadBlank();
        assert.notEqual(C.exec('plugin.load', { t: 0, slot: 0, role, plugin: { pluginId: 'mock://a', name: 'A', format: 'VST3', stateRef: old } }), false);
      };
      const fx = () => M.song.tracks[0]?.inserts[0]?.ext, inst = () => M.song.tracks[0]?.extPlugins?.[0];
      let uid = '', asked = 0, inSong = false;
      const settle = async () => { for (let i = 0; i < 4; ++i) await Promise.resolve(); };
      try {
        M.hosting = true;
        Reflect.set(M, 'host', { ...origHost, captureStates: async () => {
          ++asked;
          inSong = [inst(), fx()].some(p => p?.uid === uid);
          return { refs: { [uid]: live }, plugins: { [uid]: 'mock://a' }, errors: [] };
        } });
        /** @type {[string, string, object][]} */ const ways = [
          ['effect', 'insert.remove', { t: 0, slot: 0 }], ['effect', 'track.remove', { t: 0 }], ['effect', 'plugin.remove', { t: 0, slot: 0 }],
          ['instrument', 'track.remove', { t: 0 }], ['instrument', 'plugin.remove', { t: 0, slot: 0 }], ['instrument', 'sound.put', { sound: { patch: Reflect.get(M, 'patch')({}) } }],
        ];
        for (const [role, id, args] of ways) {
          load(role); uid = uidOf(role === 'effect' ? fx() : inst()); asked = 0;
          const n = doc.history.length;
          assert.notEqual(C.exec(id, args, { at: { track: 0 } }), false, id);
          assert.equal(asked, 1, id + ' asks the host for the state');
          assert.ok(inSong, id + ' asks before the song has changed');
          assert.equal(doc.history.length, n + 1, id + ' is one step');
          await settle();
          doc.undo();
          const back = role === 'effect' ? fx() : inst();
          assert.equal(back?.uid, uid, id);
          assert.equal(back?.stateRef, live, id + ': undo gives back the live state');
          doc.redo(); await settle(); doc.undo();
          assert.equal((role === 'effect' ? fx() : inst())?.stateRef, live, id + ': and again');
          await settle();
        }
        // undone before the host has answered
        load('effect'); uid = uidOf(fx());
        C.exec('insert.remove', { t: 0, slot: 0 }); doc.undo();
        assert.equal(fx()?.stateRef, old);
        await settle();
        assert.equal(fx()?.stateRef, live, 'the state that comes late is still told to the song');

        // a knob, then a capture for another reason, then undo of the knob
        load('instrument'); uid = uidOf(inst());
        C.exec('plugin.param', { t: 0, slot: 0, paramId: 1, value: 0.3 });
        await Reflect.get(M, 'capturePluginStates')();
        assert.equal(inst()?.stateRef, live);
        doc.undo();
        assert.equal(inst()?.params, undefined, 'the knob is undone');
        assert.equal(inst()?.stateRef, live, 'and the captured state is not');
        doc.redo();
        assert.equal(inst()?.stateRef, live);
        // a state put there by hand is an edit: undo takes it back
        C.exec('plugin.state', { t: 0, slot: 0, stateRef: old });
        doc.undo();
        assert.equal(inst()?.stateRef, live);
      } finally { Reflect.set(M, 'host', origHost); M.hosting = origHosting; }
    },

    'plugin: a copied hosted plug-in has a uid of its own, and no two of a song share one': () => {
      const uids = () => M.song.tracks.flatMap(tr => [...(tr.extPlugins || []).map(p => p.uid), ...(tr.inserts || []).map(x => Reflect.get(x.ext || {}, 'uid'))]).filter(Boolean);
      const apart = (/** @type {number} */ n, /** @type {string} */ what) => { assert.equal(uids().length, n, what); assert.equal(new Set(uids()).size, n, what); };
      loadBlank();
      C.exec('plugin.load', { t: 0, slot: 0, role: 'effect', plugin: { pluginId: 'mock://fx', name: 'FX', format: 'AU' } });
      const first = uids()[0];
      for (const args of [{ t: 0, slot: 0 }, { t: 0, slot: 0, toT: 1 }]) assert.notEqual(C.exec('insert.copy', args), false);
      apart(3, 'insert.copy');
      assert.notEqual(C.exec('insert.copy', { t: 0, slot: 0, to: 0 }), false);
      apart(4, 'insert.copy before the original');
      assert.equal(Reflect.get(M.song.tracks[0]?.inserts[1]?.ext || {}, 'uid'), first, 'the original keeps its worker');
      // a whole sound put on another track
      loadBlank();
      C.exec('plugin.load', { t: 1, slot: 0, role: 'instrument', plugin: { pluginId: 'mock://synth', name: 'S', format: 'AU' } });
      const own = uids()[0];
      assert.notEqual(C.exec('sound.put', { sound: { mode: 0, extPlugins: JSON.parse(JSON.stringify(M.song.tracks[1]?.extPlugins)) } }, { at: { track: 0 } }), false);
      apart(2, 'sound.put');
      assert.equal(M.song.tracks[1]?.extPlugins[0]?.uid, own, 'the one that was there keeps its worker');
      // a file with two of one uid
      const raw = JSON.parse(JSON.stringify(M.song));
      raw.tracks[0].extPlugins[0].uid = own;
      raw.tracks[2].inserts = [{ type: 'EXT HW', ext: { uid: own, pluginId: 'mock://fx' } }];
      doc.load(raw);
      apart(3, 'readSong');
      assert.equal(uids()[0], own);
    },

    'plugin: freeze does the whole work, follows its plug-in, and can be stopped': async () => {
      const was = { ...M.host }, hosting = M.hosting, ref0 = 'sha256:' + '4'.repeat(64), ref1 = 'sha256:' + '5'.repeat(64);
      /** @type {((r: object) => void)[]} */ const waiting = [];
      let cancels = 0;
      const freezing = Object(win('S88App')).freezing, PF = Object(win('S88PluginFreeze'));
      const fresh = () => { loadBlank(); assert.notEqual(C.exec('plugin.load', { t: 0, slot: 0, role: 'instrument', plugin: { pluginId: 'mock://synth', name: 'S', format: 'AU', stateRef: ref0 } }), false); };
      const at = (/** @type {number} */ t) => M.song.tracks[t]?.extPlugins?.[0];
      const args = { t: 0, slot: 0, frozen: true }, made = { ok: true, frozenMediaId: 77, frozenHash: 'sha256:pcm', stateRef: ref1 };
      try {
        fresh(); M.hosting = false;
        assert.match(Object(C).whyNot('plugin.freeze', args), /in the app/); assert.match(Object(C).whyNot('plugin.freeze', { ...args, slot: 3 }), /no plug-in/);
        M.hosting = true;
        Object.assign(M.host, { freezeSlot: () => new Promise(resolve => { waiting.push(resolve); }), cancelExport: async () => { ++cancels; waiting.shift()?.({ ok: false, cancelled: true }); return true; } });
        // made, and one step to undo
        const steps = doc.history.length; let run = C.exec('plugin.freeze', args);
        assert.equal(freezing.size, 1); assert.match(Object(C).whyNot('plugin.freeze', args), /already/); waiting.shift()?.(made); assert.notEqual(await run, false);
        assert.equal(freezing.size, 0); assert.equal(at(0)?.frozenMediaId, 77); assert.equal(at(0)?.preferFreeze, 1); assert.equal(at(0)?.stateRef, ref1, 'the settings the host froze'); assert.equal(PF.isStale(M.song, 0, at(0)), false);
        assert.equal(doc.history.length, steps + 1); doc.undo(); assert.ok(!at(0)?.preferFreeze);
        // moved to another track meanwhile, gone meanwhile, or the notes changed
        fresh(); run = C.exec('plugin.freeze', args); assert.notEqual(C.exec('track.move', { from: 0, to: 1 }), false); waiting.shift()?.(made); await run; assert.equal(at(1)?.frozenMediaId, 77, 'the recording follows its plug-in'); assert.ok(!at(0));
        fresh(); run = C.exec('plugin.freeze', args); assert.notEqual(C.exec('plugin.remove', { t: 0, slot: 0 }), false); waiting.shift()?.(made); assert.equal(await run, false); assert.ok(!at(0));
        fresh(); run = C.exec('plugin.freeze', args); C.exec('track.select', { t: 0 }); assert.notEqual(C.exec('note.add', { notes: [{ s: 0, n: 64, v: 100, l: 4 }] }), false); waiting.shift()?.(made); await run; assert.equal(PF.isStale(M.song, 0, at(0)), true, 'notes written meanwhile leave it out of date');
        // stopped
        fresh(); run = C.exec('plugin.freeze', args); await C.exec('plugin.freeze', { ...args, frozen: false }); assert.equal(cancels, 1); await run; assert.ok(!at(0)?.preferFreeze); assert.equal(freezing.size, 0);
      } finally { Object.assign(M.host, was); M.hosting = hosting; }
    },

    'plugin: reload, window, scan and the settings that came with a song say how they went': async () => {
      const was = { ...M.host }, host = Object(M.host), X = Object(M), pending = X.pendingStateApproval;
      loadBlank();
      assert.notEqual(C.exec('plugin.load', { t: 0, slot: 0, role: 'instrument', plugin: { pluginId: 'mock://synth', name: 'S', format: 'AU' } }), false);
      const state = () => Reflect.get(M.song.tracks[0]?.extPlugins[0] || {}, 'state'), at = { t: 0, slot: 0 };
      try {
        C.exec('plugin.state', { ...at, state: 'Crashed' }); host.reloadPlugin = async () => ({ ok: false, error: 'NO' });
        assert.equal(await C.exec('plugin.reload', at), false); assert.equal(state(), 'Crashed');
        host.reloadPlugin = async () => ({ ok: true }); assert.equal(await C.exec('plugin.reload', at), true); assert.equal(state(), 'Live');
        host.openEditor = async () => ({ ok: false, error: 'NO WINDOW' }); assert.equal(await C.exec('plugin.window', at), false); assert.equal(Object(win('S88Host')).said.at(-1), 'NO WINDOW');
        let scanned = null; host.scanPlugins = async (/** @type {string[]} */ dirs) => { scanned = dirs; }; assert.equal(await C.exec('plugin.scan', {}), true); assert.deepEqual(scanned, []);
        assert.match(Object(C).whyNot('plugin.trust', { allow: true }), /wait/); X.pendingStateApproval = new Set(['sha256:x', 'sha256:y']);
        await C.exec('plugin.trust', { allow: false, refs: ['sha256:x'] }); assert.deepEqual([...X.pendingStateApproval], ['sha256:y']); await C.exec('plugin.trust', { allow: true }); assert.equal(X.pendingStateApproval.size, 0);
      } finally { Object.assign(M.host, was); X.pendingStateApproval = pending; X.declinedStateRefs?.delete('sha256:x'); }
    },

    'io: the sound device of this machine, in the app and in a browser': async () => {
      const X = Object(M), io = { ...X.io }, app = X.plugin, Host = Object(win('S88Host')), steps = doc.history.length;
      /** @type {unknown[]} */ const asked = [];
      let was = {};
      try {
        X.plugin = true; X.io.devices = async () => ({ outputs: [{ id: 'd1', name: 'Desk' }] }); X.io.configure = async (/** @type {object} */ c) => { asked.push(c); return { ok: true }; };
        assert.match(Object(C).whyNot('io.device', {}), /output, rate or buffer/); assert.match(Object(C).whyNot('io.device', { buffer: 'LIVE' }), /samples/);
        assert.equal(await C.exec('io.device', { output: 'desk', rate: 48000, buffer: 256 }), true); assert.deepEqual(asked, [{ output: 'd1', sampleRate: 48000, bufferSize: 256 }]);
        assert.equal(await C.exec('io.device', { output: 'Attic' }), false); assert.match(Host.said.at(-1), /Attic.*Desk/); X.io.configure = async () => ({ ok: false, error: 'BUSY' }); assert.equal(await C.exec('io.device', { rate: 96000 }), false);
        X.plugin = false; asked.length = 0;
        was = Host.use({ soundDevices: async () => ({ inputs: [], outputs: [{ id: 'b', name: 'Buds' }] }), soundOutput: async (/** @type {string} */ id) => { asked.push(id); return true; }, soundBuffer: (/** @type {string} */ w) => { asked.push(w); return true; } });
        assert.match(Object(C).whyNot('io.device', { rate: 48000 }), /browser/); assert.match(Object(C).whyNot('io.device', { buffer: 64 }), /AUTO, LIVE or SONGS/);
        assert.equal(await C.exec('io.device', { buffer: 'live', output: 'Buds' }), true); assert.equal(await C.exec('io.device', { output: '' }), true); assert.deepEqual(asked, ['LIVE', 'b', '']);
        assert.equal(doc.history.length, steps, 'no part of the song');
      } finally { X.plugin = app; Object.assign(X.io, io); Host.use(was); }
    },
  };
};
