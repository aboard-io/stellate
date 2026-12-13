// THE ARCHIVE CARD on the screen (docs/STELLATE88.md 72; ui/os/app/archive.js): the song asks for it and the screen puts
// it in (the engine's answers to card and cards stand in here, and its samples are added to the screen's list as the
// engine would list them: what the engine does with the pack is tests/archive_card.test.mjs); its slot on MEMORY on both
// screens; the line that puts it in at the end of a SAMPLE operator's menu (both screens) and LO-RES's library; its
// samples under SPOKEN and DANCE, on an operator; out again, and its categories gone.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U } = H, C = window.S88C, A = window.S88App, S = window.S88Schema, Doc = window.S88Doc, D = window.S88D, LO = V.lo;
  const fs = require('fs'), path = require('path');
  const AR = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'ui', 'cards', 'archive.json'), 'utf8'));
  const T = {};
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  const settle = async () => { for (let i = 0; i < 4; ++i) { H.frames(1); await H.tick(2); } H.frames(1); };
  // the engine's side: card(name, on) puts it in or out (its samples after the rest, as Bank::loadCard adds them); cards() says so
  const engine = () => { const st = { in: false, calls: [], base: M.samples.length };
    const info = () => ({ ARCHIVE: { in: st.in, name: AR.name, samples: st.in ? AR.samples.length : 0, bytes: st.in ? AR.data.bytes : 0, cats: AR.cats } });
    H.replyOverride = (cmd, args) => {
      if (cmd === 'card' && args[0] === 'ARCHIVE') {
        st.calls.push(args[1]); st.in = !!args[1];
        M.samples.length = st.base;
        if (st.in) for (const s of AR.samples) M.samples.push({ name: s.name, group: s.group, vel: 1, rr: 1, cat: s.cat, data: new Float32Array(64), rate: s.rate, root: 60, loop: s.loop, slices: undefined, user: false, lo: 0, hi: 127, card: 'ARCHIVE', cardIn: 'ARCHIVE' });
        return info().ARCHIVE;
      }
      if (cmd === 'cards') return info();
      if (cmd === 'getSamples') return M.samples.map((s, i) => ({ index: i, name: s.name, group: s.group, cat: s.cat, card: s.card, len: s.data.length, user: s.user, slices: s.slices }));
      return undefined;
    };
    return st; };

  T['archive: THE ARCHIVE CARD put in from MEMORY; its samples under SPOKEN and DANCE in the sample menu, on an operator; out again, from both screens'] = async () => {
    const start = V.clone(M.song), st = engine();
    try {
      if (M.song.machine && M.song.machine.archive) { C.exec('machine.archive'); await settle(); }
      H.page('memory'); H.frames(1);
      assert(H.hit('mem.archive') && H.texts.some(x => x.s === 'ARCHIVE · EMPTY'), 'the ARCHIVE slot on MEMORY, empty');
      lints('MEMORY with the ARCHIVE slot empty');
      // out, a SAMPLE operator's menu ends with the line that puts it in
      const t = M.song.tracks.findIndex(x => x.mode === 0); V.selectTrack(t); U.op = 0;
      C.exec('op.kind', { k: 0, type: 'SAMPLE' });
      const sheet0 = LO.SHEETS.opSample({ k: 0 });
      assert(sheet0.items.some(i => i.cmd === 'machine.archive'), 'LO-RES: the operator\'s sample sheet puts the card in');
      assert(LO.SHEETS.sampleCats().items.some(i => i.cmd === 'machine.archive'), 'LO-RES: so does the library\'s category sheet');
      assert(!D.sampleCats().includes('SPOKEN') && !D.sampleCats().includes('DANCE'), 'out: no SPOKEN or DANCE');
      H.page('sound'); H.frames(1);
      const mb = K.hits.find(h => h.cmd === 'menu.opSample' || /^op0\.smp$|0smp$/.test(h.id)); assert(mb, 'SOUND: operator A\'s sample menu');
      H.clickId(mb.id); assert(K.menu && K.menu.opts.some(o => o.cmd === 'machine.archive' && o.label === 'THE ARCHIVE CARD: PUT IN'), 'HI-RES: the menu ends with the line that puts the card in');
      lints('the sample menu with the card out'); K.menu = null; H.page('memory'); H.frames(1);
      const n = Doc.history.length; H.clickId('mem.archive');
      assert.strictEqual(M.song.machine.archive, 1, 'the song asks for the card'); assert.strictEqual(Doc.history.length, n + 1, 'one undo step');
      assert.deepStrictEqual(S.validate(M.song), [], 'a valid song');
      await settle();
      assert(st.calls[0] === 1 && M.cardIn('ARCHIVE') && A.archiveCard(), 'the screen put it in: card(ARCHIVE, 1), and cards() says it is in');
      assert(H.texts.some(x => /ARCHIVE · IN/.test(x.s)) && H.texts.some(x => /115 SAMPLES|\d+ SAMPLES/.test(x.s)), 'the slot says so'); lints('MEMORY with THE ARCHIVE CARD in');
      // its samples: two categories of their own, each sample an instrument
      const cats = D.sampleCats(), gs = D.sampleGroups();
      assert(cats.includes('SPOKEN') && cats.includes('DANCE'), 'SPOKEN and DANCE among the categories: ' + cats.join());
      assert.strictEqual(gs.filter(g => g.cat === 'SPOKEN' || g.cat === 'DANCE').length, AR.samples.length, 'every sample of the card an instrument');
      assert(!LO.SHEETS.opSample({ k: 0 }).items.some(i => i.cmd === 'machine.archive') && LO.SHEETS.opSample({ k: 0 }).items.some(i => i.head === 'SPOKEN'), 'LO-RES: SPOKEN in the sheet, the card\'s line gone');
      C.exec('op.sample', { k: 0, group: 'ANN LADIES AND GENTLEMEN' });
      assert.strictEqual(M.song.tracks[t].patch.ops[0].sample, 'ANN LADIES AND GENTLEMEN', 'a phrase on operator A, by its name');
      assert(/ANN LADIES AND GENTLEMEN/.test(C.tipOf('op.sample', { k: 0, group: 'ANN LADIES AND GENTLEMEN' })), 'its tip names it');
      assert.deepStrictEqual(S.validate(M.song), [], 'a valid song');
      // the SAMPLE page lists them
      H.page('sample'); C.exec('sample.cat', { cat: 'DANCE' }); H.frames(1);
      assert(H.texts.some(x => x.s === 'BREAK 90 A'), 'SAMPLE: DANCE lists the breaks'); lints('SAMPLE on DANCE');
      // LO-RES: the slot's button
      C.exec('view.lores', { on: 1 }); H.frames(1); C.exec('lo.tab', { tab: 'more' }); C.exec('lo.card', { card: 'memory' }); H.frames(2);
      assert(K.hits.some(h => h.cmd === 'machine.archive'), 'LO-RES MEMORY: THE ARCHIVE CARD\'s button'); lints('LO-RES MEMORY');
      U.lo.card = ''; C.exec('view.lores', { on: 0 }); H.frames(1);
      // out: the song no longer asks; the screen takes it out; the categories go, the song keeps the name
      C.exec('machine.archive'); await settle();
      assert(st.calls[st.calls.length - 1] === 0 && !M.cardIn('ARCHIVE') && !D.sampleCats().includes('SPOKEN'), 'out: card(ARCHIVE, 0), and SPOKEN is gone');
      assert.strictEqual(M.song.tracks[t].patch.ops[0].sample, 'ANN LADIES AND GENTLEMEN', 'the song keeps the sample by name');
    } finally { K.menu = null; H.replyOverride = undefined; A.setSong(start); await settle(); }
  };
  return T;
};
