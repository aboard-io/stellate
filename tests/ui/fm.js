// FM6 and FM4 (docs/STELLATE88.md 70): an operator that is a whole FM voice. HI-RES: the card names the voice and draws
// its algorithm; EDIT opens the editor the width of all four (the voice's numbers, an operator a column), each number
// typed or dragged, an envelope's corner dragged; KEYS. A bank file read into user presets of its name, one voice put on
// the sound, the bank written back byte for byte, a bad one refused. LO-RES: the FM view, an operator at a time.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U } = H, C = window.S88C, F = window.S88Fm, A = window.S88App, Doc = window.S88Doc;
  const T = {};
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what + ' ' + JSON.stringify([...K.lint.values()])); };
  const poly = () => M.song.tracks.findIndex(t => t.mode === 0);
  const op0 = () => V.patch().ops[0];
  const named = (kind, n) => Array.from({ length: n }, (_, i) => { const v = F.INIT[kind].slice(); v[F.AT[kind].ALG] = i % F.ALGS[kind].length; v[F.opAt(kind, 1) + (kind === 'FM6' ? 16 : 10)] = 60 + i; return F.setName(kind, v, 'TEST ' + i); });

  T['fm: FM6 on HI-RES: the card names the voice, EDIT opens it wide; a number typed, a level dragged, an envelope corner dragged, KEYS; undo; NARROW'] = async () => {
    const start = V.clone(M.song);
    try {
      V.selectTrack(poly()); U.op = 0; H.page('sound');
      C.exec('op.kind', { k: 0, type: 'FM6' }); H.page('sound');
      assert.deepStrictEqual(op0().fm, F.INIT.FM6, 'a new FM6 operator: the INIT voice');
      assert(H.hit('op0.fm') && H.texts.some(x => x.s === 'INIT VOICE'), 'the card names its voice');
      assert(H.hit('op0.fmalg'), 'and draws its algorithm in the envelope\'s place');
      lints('the FM6 card');
      H.clickId('op0.fm');
      assert.strictEqual(V.fmWideOp(), 0, 'EDIT: the voice wide');
      for (let j = 1; j <= 6; j++) assert(H.hit('fm0.o' + j + '.sel') && H.hit('fm0.eg' + j) && H.hit('fm0.o' + j + '.lv'), 'operator ' + j + ': its column');
      assert(H.hit('fm0.alg') && H.hit('fm0.fb') && H.hit('fm0.name') && H.hit('fm0.diag'), 'the voice: its algorithm, feedback, name, diagram');
      lints('the FM6 editor');
      const n0 = Doc.history.length, ol1 = F.opAt('FM6', 1) + 16, cr2 = F.opAt('FM6', 2) + 18, l1 = F.opAt('FM6', 1) + 4;
      // typed: operator 2's coarse
      H.clickId('fm0.o2.COARSE'); H.type('3'); H.key('Enter');
      assert.strictEqual(op0().fm[cr2], 3, 'COARSE typed: 3');
      assert(H.texts.some(x => x.s === '3.00'), 'its ratio reads 3.00');
      // dragged: operator 1's level, to the left
      const lv = H.hit('fm0.o1.lv'); H.drag(lv.x + lv.w - 22, lv.y + lv.h / 2, lv.x + 24, lv.y + lv.h / 2);
      assert(op0().fm[ol1] < 99, 'LEVEL dragged down: ' + op0().fm[ol1]);
      // the envelope: L1's corner dragged down
      const eg = H.hit('fm0.eg1'), p1 = [eg.x + 3 + 0.03 / 0.65 * (eg.w - 7), eg.y + 3];
      H.drag(p1[0], p1[1], p1[0], p1[1] + eg.h / 2);
      assert(op0().fm[l1] < 99, 'the envelope\'s first corner dragged down: L1 ' + op0().fm[l1]);
      // the algorithm: its diagram follows
      C.exec('fm.value', { k: 0, i: F.AT.FM6.ALG, value: 31 }); H.page('sound');
      assert.strictEqual(op0().fm[F.AT.FM6.ALG], 31, 'algorithm 32');
      assert.deepStrictEqual(window.S88Schema.validate(M.song), [], 'the song valid');
      // KEYS: the keyboard scaling and velocity
      H.clickId('fm0.view1'); assert(H.hit('fm0.o1.BREAK') && H.hit('fm0.o6.R CURVE') && H.hit('fm0.pr0'), 'KEYS: break point, curves, the pitch envelope');
      lints('the FM6 editor\'s KEYS');
      H.clickId('fm0.view0');
      // undo, step by step back to INIT
      while (Doc.history.length > n0) Doc.undo();
      assert.deepStrictEqual(op0().fm, F.INIT.FM6, 'undone: INIT again');
      H.page('sound'); H.clickId('op0.wide'); assert.strictEqual(V.fmWideOp(), -1, 'NARROW');
    } finally { M.song = start; U.fmWide = -1; V.selectTrack(0); H.page('sound'); }
  };

  T['fm: FM4 on HI-RES: four columns with their waves; the engine takes the voice; files: a bank read into presets, one voice onto the sound, the bank written back the same bytes, a bad one refused'] = async () => {
    const start = V.clone(M.song), dl0 = window.S88Host.download;
    try {
      V.selectTrack(poly()); U.op = 1; H.page('sound');
      C.exec('op.kind', { k: 1, type: 'FM4' }); H.page('sound');
      C.exec('fm.wide', { k: 1 }); H.page('sound');
      for (let j = 1; j <= 4; j++) assert(H.hit('fm1.o' + j + '.WAVE') && H.hit('fm1.o' + j + '.EG SHIFT'), 'FM4 operator ' + j + ': its wave and EG shift');
      assert(!H.hit('fm1.o5.sel'), 'four columns');
      lints('the FM4 editor'); U.fmView = 1; lints('the FM4 editor\'s KEYS'); U.fmView = 0;
      C.exec('fm.value', { k: 1, i: F.xAt(1) + 3, value: 5 }); assert.strictEqual(V.patch().ops[1].fm[F.xAt(1) + 3], 5, 'a wave chosen');
      C.exec('fm.wide', { k: 1 });
      // a six-operator bank of 32 read: user presets in a category of the file's name, FILES shows them
      const voices = named('FM6', 32), bank = F.bank('FM6', voices);
      const r = await A.fmImport('my bank.syx', bank);
      assert(r.ok && r.n === 32, 'read: ' + r.text);
      const mine = (H.L.user.patches || []).filter(u => JSON.parse(u.json).cat === 'MY BANK');
      assert.strictEqual(mine.length, 32, 'thirty-two user presets in MY BANK');
      assert.strictEqual(U.page, 'files'); assert.strictEqual(U.files.cat, 'MY BANK', 'FILES shows the bank');
      // one loaded onto the sound, and played by the engine as a FM6 operator
      H.page('sound'); C.exec('preset.load', { for: 'patch', name: 'TEST 3' }); H.page('sound');
      assert.strictEqual(op0().type, 'FM6'); assert.deepStrictEqual(op0().fm, voices[3], 'TEST 3 on the sound, number for number');
      // the bank written back: the same bytes
      let got = null; window.S88Host.download = (name, bytes) => { got = { name, bytes }; return true; };
      C.exec('fm.exportBank', { k: 0 });
      assert(got && /MY_BANK\.syx$/.test(got.name), 'saved as ' + (got && got.name));
      assert.deepStrictEqual(Array.from(got.bytes), Array.from(bank), 'the bank written back is the file read, byte for byte');
      C.exec('fm.export', { k: 0 }); assert.deepStrictEqual(Array.from(got.bytes), Array.from(F.single6(voices[3])), 'one voice written');
      // one voice (four-operator, with its additional numbers) dropped: onto the sound in place
      H.page('sound');
      const v4 = named('FM4', 1)[0]; v4[F.xAt(2) + 3] = 6;
      const res = await V.openFiles([{ name: 'one.syx', bytes: F.single4(v4) }]);
      assert(res.ok && res.kind === 'voices', 'a dropped voice: ' + res.text);
      const o4 = V.patch().ops.find(o => o.type === 'FM4'); assert(o4 && o4.fm[F.xAt(2) + 3] === 6 && F.name('FM4', o4.fm) === 'TEST 0', 'the four-operator voice onto the FM4 operator, its wave with it');
      // a bad checksum: refused, saying why
      const bad = bank.slice(); bad[200] ^= 1;
      const rb = await A.fmImport('bad.syx', bad); assert(!rb.ok && /checksum/.test(rb.text), 'a damaged bank: ' + rb.text);
      assert.deepStrictEqual(window.S88Schema.validate(M.song), [], 'the song valid');
    } finally { window.S88Host.download = dl0; M.song = start; U.fmWide = -1; V.selectTrack(0); H.page('sound'); }
  };

  T['fm: LO-RES: the OPERATOR view\'s EDIT opens FM; an operator picked, its bars; the files and MIDI rows'] = async () => {
    const start = V.clone(M.song);
    C.exec('view.lores', { on: 1 }); H.frames(2);
    try {
      V.selectTrack(poly()); U.op = 0;
      C.exec('op.kind', { k: 0, type: 'FM6' });
      U.lo.scr = {}; C.exec('lo.card', { card: 'sound' }); C.exec('lo.view', { page: 'sound', v: 'op' }); H.frames(2);
      const edit = K.hits.find(h => h.cmd === 'lo.view' && h.args && h.args.v === 'fm');
      assert(edit && H.texts.some(x => /EDIT INIT VOICE/.test(x.s)), 'OPERATOR: EDIT names the voice');
      C.exec(edit.cmd, edit.args); H.frames(2); // (the row may sit under the tabs until scrolled: its command, as the touch runs it)
      lints('LO-RES FM');
      assert(H.texts.some(x => x.s === 'INIT VOICE'), 'FM: the voice by name: ' + H.texts.map(x => x.s).join(' | ').slice(0, 400));
      const ops = K.hits.filter(h => h.cmd === 'fm.op'); assert.strictEqual(ops.length, 6, 'six operators to pick');
      C.exec(ops[2].cmd, ops[2].args); H.frames(2); assert.strictEqual(U.fmOp, 3, 'operator 3 picked');
      // its rows, scrolled to with a finger's scroll: operator 3's LEVEL as a bar, touched near its left
      const want = F.opAt('FM6', 3) + 16, find = () => K.hits.find(x => x.cmd === 'fm.value' && x.args && x.args.i === want && x.y > 20 && x.y + x.h < H.G.H - 50);
      let lv = find(), seen = H.texts.some(x => /OPERATOR 3/.test(x.s));
      for (let n = 0; n < 60 && !lv; n++) { U.lo.scr['lo.fm'] = U.lo.scr['lo.fm'] || { y: 0, v: 0 }; U.lo.scr['lo.fm'].y += 16; H.frames(1); seen = seen || H.texts.some(x => /OPERATOR 3/.test(x.s)); lv = find(); }
      assert(seen && lv, 'operator 3\'s rows, and its LEVEL');
      H.click(lv.x + 3, lv.y + lv.h / 2); H.frames(1);
      assert(op0().fm[want] < 20, 'LEVEL touched near its left: ' + op0().fm[want]);
      let files = false; for (let n = 0; n < 80 && !files; n++) { U.lo.scr['lo.fm'].y += 16; H.frames(1); files = K.hits.some(h => h.cmd === 'fm.export') && K.hits.some(h => h.cmd === 'fm.listen'); }
      assert(files, 'the files and MIDI rows at the end');
    } finally { C.exec('view.lores', { on: 0 }); H.frames(2); U.fmOp = 1; M.song = start; V.selectTrack(0); H.page('sound'); }
  };
  T['fm: the bank page, both screens: a bank with a performance read; 32 slots; one moved, renamed, heard, sent; the bank saved with its performance; LO-RES\'s BANK'] = async () => {
    const start = V.clone(M.song), dl0 = window.S88Host.download, nt0 = M.noteOn, nf0 = M.noteOff;
    try {
      V.selectTrack(poly()); U.op = 0; H.page('sound');
      C.exec('op.kind', { k: 0, type: 'FM4' }); H.page('sound');
      const voices = named('FM4', 32), pd = Array(110).fill(0);
      pd[0] = 4; pd[2] = 3; pd[3] = 16; pd[5] = 127; pd[8] = 90; for (let i = 0; i < 10; i++) pd[100 + i] = 'SPLIT TWO '.charCodeAt(i);
      const file = new Uint8Array([...F.bank('FM4', voices), ...F.perf4(pd)]);
      const r = await A.fmImport('four bank.syx', file);
      assert(r.ok && /1 performance/.test(r.text), 'read: ' + r.text);
      assert(U.fmBank && U.fmBank.kind === 'FM4' && U.fmBank.perfs.length === 1 && U.fmBank.name === 'FOUR BANK', 'the bank page takes the file');
      H.page('sound'); C.exec('fm.wide', { k: 0 }); C.exec('fm.view', { v: 2 }); H.page('sound');
      for (let i = 0; i < 32; i++) assert(H.hit('fmb.s' + i), 'slot ' + (i + 1));
      for (let j = 0; j < 6; j++) assert(H.hit('fmb.a' + j), 'action ' + j);
      assert(H.texts.some(x => /SPLIT TWO: TEST 3/.test(x.s)), 'the performance and its instrument\'s voice');
      lints('the bank page');
      H.clickId('fmb.s5'); assert.strictEqual(U.fmSlot, 5, 'slot 6 picked');
      C.exec('fm.slotMove', { i: 5, d: -1 }); assert.strictEqual(F.name('FM4', U.fmBank.voices[4]), 'TEST 5', 'moved up'); assert.strictEqual(U.fmSlot, 4);
      assert(!C.when('fm.slotMove', { i: 0, d: -1 }), 'the first slot cannot go up');
      C.exec('fm.slotName', { i: 4, value: 'bright one' }); assert.strictEqual(F.name('FM4', U.fmBank.voices[4]), 'BRIGHT ONE', 'renamed');
      let notes = 0; M.noteOn = () => { notes++; }; M.noteOff = () => {};
      C.exec('fm.slotHear', { i: 7 }); assert.deepStrictEqual(op0().fm, voices[7], 'HEAR: the voice on the sound'); assert.strictEqual(notes, 1, 'and a note played');
      C.exec('fm.slotSend', { i: 4 }); assert.strictEqual(F.name('FM4', op0().fm), 'BRIGHT ONE', 'SEND: the slot onto the track');
      C.exec('fm.value', { k: 0, i: F.AT.FM4.ALG, value: 6 }); C.exec('fm.slotStore', { i: 31 }); assert.strictEqual(U.fmBank.voices[31][F.AT.FM4.ALG], 6, 'STORE: the sound\'s voice in slot 32');
      let got = null; window.S88Host.download = (name, bytes) => { got = { name, bytes }; return true; };
      C.exec('fm.bankSave', {});
      assert(got && /FOUR_BANK\.syx$/.test(got.name), 'saved as ' + (got && got.name));
      const back = F.parse(got.bytes);
      assert(back.voices.length === 32 && F.name('FM4', back.voices[4].fm) === 'BRIGHT ONE' && F.name('FM4', back.voices[5].fm) === 'TEST 4' && back.perfs.length === 1 && back.perfs[0].name === 'SPLIT TWO', 'the file: the order, the name, the performance');
      assert.deepStrictEqual(window.S88Schema.validate(M.song), [], 'the song valid');
      // LO-RES: BANK, a view under FM
      C.exec('view.lores', { on: 1 }); H.frames(2);
      try {
        U.lo.scr = {}; C.exec('lo.card', { card: 'sound' }); C.exec('lo.view', { page: 'sound', v: 'fmbank' }); H.frames(2);
        lints('LO-RES BANK');
        assert(K.hits.some(h => h.cmd === 'fm.slotHear') && K.hits.some(h => h.cmd === 'fm.bankSave') && K.hits.filter(h => h.cmd === 'fm.slot').length >= 2, 'BANK: its actions and slots ' + H.texts.map(x => x.s).join(' | ').slice(0, 600) + ' ' + [...new Set(K.hits.map(h => h.cmd))].join(','));
        assert(H.texts.some(x => /FOUR BANK/.test(x.s)), 'the bank by name');
        const s9 = () => K.hits.find(h => h.cmd === 'fm.slot' && h.args && h.args.i === 9 && h.y > 20 && h.y + h.h < H.G.H - 50);
        let hit = s9(); for (let n = 0; n < 40 && !hit; n++) { U.lo.scr['lo.fmb'] = U.lo.scr['lo.fmb'] || { y: 0, v: 0 }; U.lo.scr['lo.fmb'].y += 16; H.frames(1); hit = s9(); }
        assert(hit, 'slot 10 scrolled to'); C.exec(hit.cmd, hit.args); H.frames(1); assert.strictEqual(U.fmSlot, 9, 'slot 10 picked'); // (its command, as the touch runs it: the list may still be settling)
      } finally { C.exec('view.lores', { on: 0 }); H.frames(2); }
    } finally { window.S88Host.download = dl0; M.noteOn = nt0; M.noteOff = nf0; M.song = start; U.fmWide = -1; U.fmView = 0; U.fmBank = null; U.fmSlot = 0; V.selectTrack(0); H.page('sound'); }
  };
  T['fm: a performance SENT, both screens: its instruments tracks (voice, mono, transpose, detune, level, pan, channel), its split zones; one undo; full, it fills tracks'] = async () => {
    const start = V.clone(M.song);
    try {
      V.selectTrack(poly()); U.op = 0; H.page('sound');
      C.exec('op.kind', { k: 0, type: 'FM4' }); H.page('sound');
      const voices = named('FM4', 32), pd = Array(110).fill(0), ins = (i, o) => F.PERF.KEYS.forEach((k, j) => { if (o[k] != null) pd[i * 12 + j] = o[k]; });
      ins(0, { NOTES: 1, VOICE: 3, CH: 0, LOW: 0, HIGH: 59, DETUNE: 9, SHIFT: 12, VOL: 99, OUT: 1 });
      ins(1, { NOTES: 4, VOICE: 5, CH: 16, LOW: 60, HIGH: 127, DETUNE: 7, SHIFT: 24, VOL: 50, OUT: 3 });
      ins(2, { NOTES: 0, VOICE: 9, HIGH: 127 }); // (no notes: not played)
      for (let i = 0; i < 10; i++) pd[100 + i] = 'SPLIT TWO '.charCodeAt(i);
      const r = await A.fmImport('perf bank.syx', new Uint8Array([...F.bank('FM4', voices), ...F.perf4(pd)]));
      assert(r.ok && U.fmBank.perfs.length === 1, 'read: ' + r.text);
      H.page('sound'); C.exec('fm.wide', { k: 0 }); C.exec('fm.view', { v: 2 }); H.page('sound');
      assert(H.hit('fmb.ps0'), 'HI-RES: the performance\'s SEND'); lints('the bank page with SEND');
      while (M.song.tracks.length > 5) Doc.dispatch(window.S88Edits.removeTrack(M.song, M.song.tracks.length - 1), { label: 'T' }); // (room for two)
      const n0 = M.song.tracks.length, h0 = Doc.history.length;
      H.clickId('fmb.ps0');
      assert.strictEqual(M.song.tracks.length, n0 + 2, 'two instruments, two tracks');
      assert.strictEqual(Doc.history.length, h0 + 1, 'one undo step');
      const a = M.song.tracks[n0], b = M.song.tracks[n0 + 1], TR = F.AT.FM4.TRPS;
      assert(a.name === 'TEST 3' && a.mode === 1 && a.patch.ops[0].type === 'FM4' && a.patch.ops[0].fine === 4 && a.level === 100 && a.pan === -100 && a.midiCh === 1 && !a.mute, 'the first: ' + JSON.stringify({ n: a.name, m: a.mode, f: a.patch.ops[0].fine, l: a.level, p: a.pan, c: a.midiCh }));
      assert.strictEqual(a.patch.ops[0].fm[TR], voices[3][TR] - 12, 'its note shift on the voice\'s TRANSPOSE');
      assert.deepStrictEqual(a.patch.ops[0].fm.filter((v, i) => i !== TR), voices[3].filter((v, i) => i !== TR), 'its voice, slot 4');
      assert(b.name === 'TEST 5' && b.mode === 0 && b.level === 51 && b.pan === 0 && b.patch.ops[0].fine === 0, 'the second: poly, half level, centred');
      assert.deepStrictEqual(M.song.zones, [{ t: n0, lo: 0, hi: 59, ch: 1 }, { t: n0 + 1, lo: 60, hi: 127, ch: 0 }], 'the split: a zone each');
      assert.deepStrictEqual(window.S88Schema.validate(M.song), [], 'the song valid');
      Doc.undo(); assert.strictEqual(M.song.tracks.length, n0, 'undone, in one'); assert(!(M.song.zones || []).length || M.song.zones === start.zones, 'its zones too');
      // full: it fills the non-drum tracks from the selected one on
      const full = V.clone(M.song); while (full.tracks.length < A.maxTracks()) full.tracks.push(M.newTrack(full.tracks.length));
      const t0 = full.tracks.findIndex(q => q.mode !== 3), f = A.fmPerfOps(full, U.fmBank, 0, t0);
      assert(f.tracks.length === 2 && f.tracks[0] === t0 && f.tracks.every(t => full.tracks[t].mode !== 3) && f.tracks[1] > t0, 'full: filled ' + f.tracks);
      const d = window.S88Ops.applyAll(full, f.ops);
      assert(d.tracks.length === full.tracks.length && d.tracks[t0].name === 'TEST 3' && d.tracks[t0].patterns === full.tracks[t0].patterns, 'its patterns kept, its sound the voice');
      // LO-RES: BANK's SEND
      C.exec('view.lores', { on: 1 }); H.frames(2);
      try {
        U.lo.scr = {}; C.exec('lo.card', { card: 'sound' }); C.exec('lo.view', { page: 'sound', v: 'fmbank' }); H.frames(2);
        let hit = null; for (let n = 0; n < 60 && !hit; n++) { hit = K.hits.find(h => h.cmd === 'fm.perfSend'); if (!hit) { U.lo.scr['lo.fmb'] = U.lo.scr['lo.fmb'] || { y: 0, v: 0 }; U.lo.scr['lo.fmb'].y += 16; H.frames(1); } }
        assert(hit, 'LO-RES: the performance\'s SEND'); lints('LO-RES BANK with SEND');
        C.exec(hit.cmd, hit.args); assert.strictEqual(M.song.tracks.length, n0 + 2, 'LO-RES: sent');
      } finally { C.exec('view.lores', { on: 0 }); H.frames(2); }
    } finally { M.song = start; U.fmWide = -1; U.fmView = 0; U.fmBank = null; U.fmSlot = 0; V.selectTrack(0); H.page('sound'); }
  };
  return T;
};
