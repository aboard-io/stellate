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
  };
};
