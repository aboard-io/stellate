'use strict';
// Hosted VST3/AU/CLAP plug-ins command tests (runs with deterministic mock host.* in tests/headless.js, zero native plug-ins required).
/** @param {{ frames(n: number): void }} H @param {typeof import('node:assert/strict')} assert */
module.exports = (H, assert) => {
  /** @param {string} k */
  const win = k => Reflect.get(globalThis.window, k);
  /** @typedef {{ pluginId?: string; isInstrument?: number; stateRef?: string; params?: Record<string, number>; macroMap?: ({ paramId: number } | null)[]; macros?: number[]; bypass?: number; preferFreeze?: number; frozenMediaId?: number; frozenHash?: string; state?: string }} PluginItem */
  /** @typedef {{ extPlugins: PluginItem[]; inserts: { ext: { pluginId?: string; format?: string } }[] }} PluginTrack */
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

        // Save as PNG while captureStates reports a new ref for t0.inst
        const rawState2 = new Uint8Array([99, 98, 97, 96, 95, 94, 93, 92]);
        const ref2 = await Reflect.get(origHost, 'saveStateBlob')(P.toB64(rawState2));
        Reflect.set(M, 'host', {
          ...origHost,
          captureStates: async () => ({ refs: { 't0.inst': ref2 }, errors: [] }),
        });
        const png1 = await L.songPNG('ROUNDTRIP');
        const rawImported = await P.importSong(png1);
        assert.ok(rawImported && rawImported.extStates && rawImported.extStates[ref2], 'PNG stEs chunk carries captured extState blob');
        assert.deepEqual([...rawImported.extStates[ref2]], [...rawState2], 'extState bytes survive PNG deflate/inflate intact');

        // Open where hosting is OFF (browser/no native state store) -> keeps metadata, frozenMediaId (remapped), and extStates!
        M.hosting = false;
        Reflect.set(M, 'host', {
          ...origHost,
          captureStates: async () => ({ refs: {}, errors: [] }),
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
          captureStates: async () => ({ refs: {}, errors: [{ slotId: 't0.inst', name: 'Mock Synth', error: 'Worker crashed' }] }),
        });
        const pngWarn = await L.songPNG('WARN_SAVE');
        const warnings = Reflect.get(M, 'lastSaveWarnings');
        assert.ok(Array.isArray(warnings) && warnings.length === 1 && warnings[0].slotId === 't0.inst', 'save records warning when state capture fails');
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
  };
};
