// The look (ui/os/toolkit/gfx.js G.look, the command setup.look): PIXEL, the pixel fonts and every line walked onto
// the dot grid, or SMOOTH, the system's sans (measured here from tests/ui/fonts/sans-widths.json) and lines drawn
// antialiased. SMOOTH holds the lints on every page of both surfaces; PIXEL draws as it did; the choice is kept.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U, G } = H, C = window.S88C, LO = V.lo;
  const T = {};
  const withStore = f => { const st = new Map(), had = global.localStorage; global.localStorage = { getItem: k => (st.has(k) ? st.get(k) : null), setItem: (k, v) => st.set(k, String(v)), removeItem: k => st.delete(k) };
    try { return f(st); } finally { if (had === undefined) delete global.localStorage; else global.localStorage = had; G.setLook('pixel', false); } };
  const of = m => Math.max(0, M.song.tracks.findIndex(t => (t.mode === 2 ? 1 : t.mode) === m));
  // every draw call of a frame drawn now (no time passes, nothing new from the engine: only the look can change it):
  // fills, rects, images and words, with their colour and face
  const calls = () => { const out = []; H.spy((k, a, font) => out.push(k + JSON.stringify(a.map(v => typeof v === 'number' ? +v.toFixed(4) : typeof v === 'object' ? '' : v)) + G.g.fillStyle + font)); V.draw(); H.spy(null); return out.join('\n'); };
  // SOUND, MIX, ARRANGE, MOD and a LO-RES card: drawn in PIXEL, in SMOOTH, and in PIXEL again, the same as the first
  const roundTrip = () => { const out = [], still = K.still; K.still = true; // (still: the cube's glyph eases from frame to frame, whatever the look)
    const one = name => { const a = calls(); C.exec('setup.look', { value: 'smooth' }); const s = calls(); C.exec('setup.look', { value: 'pixel' }); calls(); const b = calls(); // (the second: a column's label widths are the frame before's, K.labelW)
      if (a === s) out.push(name + ': SMOOTH drew nothing other'); if (a !== b) out.push(name + ': PIXEL\'s draw calls changed'); };
    V.selectTrack(of(0)); for (const p of ['sound', 'mix', 'arrange', 'mod']) { H.page(p); one(p); }
    C.exec('view.lores', { on: 1 }); H.frames(1); C.exec('lo.card', { card: 'sound' }); H.frames(1); one('LO-RES SOUND'); C.exec('view.lores', { on: 0 }); K.still = still; H.frames(1); return out; };

  T['look: SMOOTH on every HI-RES and LO-RES page, the text, overlap and bounds lints clean; PIXEL draws as before after'] = () => withStore(() => {
    C.exec('setup.look', { value: 'smooth' }); H.frames(1);
    assert.strictEqual(G.look, 'smooth'); assert(/-apple-system/.test(G.FONTS.ui.css) && G.FONTS.label.size >= 9, 'the system sans, its labels raised: ' + G.FONTS.label.css);
    const bad = new Set();
    const lint = where => {
      K.lint.clear(); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
      G.texts = []; G.clips = []; H.frames(1); const t = G.texts; G.texts = null;
      for (const l of K.lint.values()) bad.add(where + ': overflow ' + l.id + ' "' + l.text + '" ' + l.need + '/' + l.have);
      for (const s of K.textCheck(t, K.hits)) bad.add(where + ': ' + s);
      for (const s of K.overlapCheck()) bad.add(where + ': overlap ' + s);
      for (const s of K.boundsCheck()) bad.add(where + ': ' + s);
    };
    let n = 0;
    for (const m of [3, 0, 1]) { V.selectTrack(of(m)); for (const p of V.pages.concat([{ key: 'perform' }])) { H.page(p.key); lint(p.key + ' (' + m + ')'); n++; } }
    K.openMenu('x', 10, 30, 100, V.songMenu().filter(it => !it.sep).map(it => Object.assign(C.itemOpts(it.cmd, it.args), it)), -1, () => {}, null, 'menu.song'); lint('the song menu'); K.menu = null;
    C.exec('view.lores', { on: 1 }); H.frames(2);
    try {
      for (const w of [320, 433]) { LO.grid = { w, h: 200, d: 2 }; H.frames(1);
        for (const m of [3, 0, 1]) { V.selectTrack(of(m)); for (const p of LO.pages) { if (p.tab === 'more') C.exec('lo.card', { card: p.key }); else C.exec('lo.tab', { tab: p.key });
          for (const v of LO.viewsOk(p).length ? LO.viewsOk(p) : [{ key: null }]) { if (v.key) U.lo.view[p.key] = v.key; lint('LO-RES ' + w + ' ' + p.key + '/' + (v.key || '') + ' (' + m + ')'); n++; } } } }
      assert(H.hit('lo.look') || (C.exec('lo.card', { card: 'more' }), H.frames(1), H.hit('lo.look')), 'LOOK in LO-RES\'s MORE');
      for (let i = 0; i < 20 && !(H.hit('lo.look').h >= 20); ++i) { LO.scrollBy('lo.more', 16); H.frames(1); } // (the button in view)
      { const b = H.hit('lo.look'); G.texts = []; H.frames(1); const said = G.texts.filter(q => q.x >= b.x && q.x < b.x + b.w && q.y >= b.y && q.y < b.y + b.h).map(q => q.s); G.texts = null;
        assert(said.some(s => /^LOOK: (SMOOTH|PIXEL)$/.test(s)), 'LO-RES LOOK says its look on the button (no tooltip by touch): ' + JSON.stringify(said)); }
    } finally { LO.grid = null; C.exec('view.lores', { on: 0 }); H.frames(1); }
    assert(n > 300, n + ' pages and views');
    assert.deepStrictEqual([...bad].slice(0, 30), [], bad.size + ' findings under SMOOTH');
    assert.deepStrictEqual(V.errors, [], 'a page threw');
    C.exec('setup.look'); assert.strictEqual(G.look, 'pixel', 'a press without a value: the other look');
    assert.deepStrictEqual(roundTrip(), [], 'PIXEL as it was, after SMOOTH has been round every page');
  });

  T['look: setup.look is kept, and a reload opens in it; the song menu offers it'] = () => withStore(st => {
    assert(V.songMenu().some(it => it.cmd === 'setup.look'), 'in the song menu');
    C.exec('setup.look', { value: 'smooth' }); assert.strictEqual(st.get('s88.look'), 'smooth', 'kept');
    assert.strictEqual(C.labelOf('setup.look', {}), 'LOOK: SMOOTH');
    // a reload: gfx.js run anew, with the store as the browser keeps it
    const vm = require('vm'), fs = require('fs'), path = require('path');
    const win = {}, ctx = { window: win, localStorage: global.localStorage, Math, Map, Set, Object, String, Array, JSON, DOMMatrix: undefined };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../../ui/os/toolkit/gfx.js'), 'utf8'), ctx);
    assert.strictEqual(win.S88G.look, 'smooth', 'the reload opens SMOOTH'); assert(/-apple-system/.test(win.S88G.FONTS.ui.css), 'in the system sans');
    C.exec('setup.look', { value: 'pixel' }); assert.strictEqual(st.get('s88.look'), 'pixel');
    const win2 = {}; vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../../ui/os/toolkit/gfx.js'), 'utf8'), Object.assign(ctx, { window: win2 }));
    assert.strictEqual(win2.S88G.look, 'pixel'); assert(/Departure Mono/.test(win2.S88G.FONTS.ui.css), 'PIXEL\'s fonts');
  });
  return T;
};
