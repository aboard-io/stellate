// The transition track (2026-12-12): a section's TRANSITION picked on ARRANGE's TRANSITIONS row, kept in the song, and
// played by the engine over the section's last bars as the song plays.
'use strict';
const fs = require('fs'), path = require('path');
module.exports = (H, assert) => {
  const T = {}, M = H.M, V = H.V, C = window.S88C;
  T['transitions: a section\'s TRANSITION picked on the row, its length, NONE; kept in the song; the engine runs it over the last bars'] = async () => {
    const start = V.clone(M.song);
    try {
      H.page('arrange'); H.frames(1);
      assert(H.hit('song.tx'), 'the TRANSITIONS row');
      C.exec('section.transition', { k: 0, mode: 'SLOWDOWN' }); H.frames(1);
      assert.deepStrictEqual(M.song.sections[0].transition && M.song.sections[0].transition.mode, 'SLOWDOWN', 'the first section ends by SLOWDOWN');
      C.exec('section.txLen', { k: 0, value: 2 }); assert.strictEqual(M.song.sections[0].transition.length, '1 BAR', 'over its last bar');
      assert.deepStrictEqual(window.S88Schema.validate(M.song), [], 'the song valid');
      assert(H.texts.some(x => x.s === 'TRANSITIONS'), 'the row named');
      V.undo(); assert.strictEqual(M.song.sections[0].transition.length, '1 BAR', 'undo: the length as it was'); V.redo();
      // the row clicked over a section: its menu, NONE first after the heading
      const h = H.hit('song.tx'); H.click(h.x + 4, h.y + 8); H.frames(1);
      assert(H.K.menu && H.K.menu.id === 'song.txmenu', 'a click opens the menu');
      H.K.menu = null;
      // heard: the engine with and without it, from the top in SONG; they differ only in the section's last bar
      const root = path.join(__dirname, '..', '..', 'ui'), S88Engine = require(path.join(root, 's88engine.js')), sr = 48000;
      const render = async (/** @type {Song} */ song) => { const m = await S88Engine({ wasmBinary: fs.readFileSync(path.join(root, 's88engine.wasm')), print() {}, printErr() {} });
        const str = (/** @type {string} */ x) => { const n = m.lengthBytesUTF8(x) + 1, q = m._malloc(n); m.stringToUTF8(x, q, n); return q; };
        const call = (/** @type {string} */ cmd, /** @type {unknown[]} */ ...a) => { const x = str(cmd), y = str(JSON.stringify(a)); m._s88_call(x, y); m._free(x); m._free(y); };
        m._s88_init(sr, 128); call('setSong', JSON.stringify(song)); call('transport', { mode: 'SONG' }); call('play');
        const bar = 60 / song.bpm * 4, n = Math.ceil((song.sections[0].bars + 1) * bar * sr / 128), out = new Float32Array(n * 128);
        for (let b = 0; b < n; ++b) { m._s88_process(128); out.set(m.HEAPF32.subarray(m._s88_out_left() >> 2, (m._s88_out_left() >> 2) + 128), b * 128); } return out; };
      const plain = V.clone(M.song); delete plain.sections[0].transition;
      const a = await render(plain), b = await render(M.song), bar = 60 / M.song.bpm * 4 * sr, bars = M.song.sections[0].bars;
      let first = -1, last = -1; for (let i = 0; i < a.length; ++i) if (Math.abs(a[i] - b[i]) > 1e-4) { if (first < 0) first = i; last = i; }
      assert(first >= 0, 'the transition is heard');
      assert(first > (bars - 1) * bar - 0.1 * bar && first < (bars - 1) * bar + 0.05 * bar, 'it starts as the section\'s last bar does: ' + (first / bar).toFixed(2) + ' bars');
      assert(last < bars * bar + 0.05 * bar, 'and is over as the next section starts: ' + (last / bar).toFixed(2) + ' bars');
      C.exec('section.transition', { k: 0, mode: '' }); assert.strictEqual(M.song.sections[0].transition, null, 'NONE takes it away');
    } finally { V.setSong(start); H.frames(1); }
  };
  return T;
};
