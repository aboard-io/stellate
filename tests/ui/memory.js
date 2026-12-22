// The EXPANDED card and the MEMORY page (docs/STELLATE88.md section 45), against the real engine's tally (the harness
// sends it 'budget'): the gauge on the top bar opens the page; the ROM, RAM and DISK bars, the card's slot and the ROM
// cards' slots; the card put in and taken out from its slot (one undo step); cubes on the card's disk listed under
// WITHOUT THE CARD when they would not fit the period machine; the lints.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U } = H, C = window.S88C, S = window.S88Schema, Doc = window.S88Doc, O = window.S88Ops;
  const T = {};
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  // (the song committed to the engine first, on the screen's clock; then the engine's own answer, and the page's copy refreshed)
  const tally = async () => { H.wait(500); await H.tick(4); const R = await M.call('budget'); V.budgetAsk(); H.frames(1); for (let i = 0; i < 4; ++i) await H.tick(2); H.frames(1); return R; };

  T['memory: the gauge opens MEMORY; ROM, RAM and DISK as they fill; the card in its slot, in and out; what does not fit without it'] = async () => {
    if (M.song.machine && M.song.machine.expanded) { C.exec('machine.expanded'); H.wait(1500); await H.tick(3); } // (RIVER asks for the card: begin without it)
    C.exec('memory.view', { value: 0 }); // (the stores: a walk may have left CPU or SYSTEM)
    const start = V.clone(M.song);
    H.page('arrange'); H.frames(1);
    assert(H.hit('t.budget'), 'the gauge is on the top bar');
    H.clickId('t.budget'); assert.strictEqual(U.page, 'memory', 'it opens MEMORY');
    let R = await tally();
    assert(R.rom > 0 && R.romUsed > 0 && Array.isArray(R.items) && Array.isArray(R.cards) && R.period, 'the engine\'s tally, item by item: ' + Object.keys(R));
    H.frames(1); ['mem.rom', 'mem.ram', 'mem.slot'].forEach(id => assert(H.hit(id), id + ' is drawn'));
    assert(!H.hit('mem.disk') && !H.hit('mem.without'), 'no disk without the card, and nothing that does not fit: neither is drawn');
    assert(H.texts.some(x => /EXPANDED · EMPTY SLOT/.test(x.s)), 'the card\'s slot is empty');
    lints('MEMORY without the card');
    // the card in, from its slot: one undo step; the disk appears
    const n = Doc.history.length; H.clickId('mem.slot');
    assert.strictEqual(M.song.machine.expanded, 1, 'the card is in'); assert.strictEqual(Doc.history.length, n + 1, 'one undo step'); assert.deepStrictEqual(S.validate(M.song), []);
    R = await tally(); assert(R.disk === 40 << 20 && R.ram === 8 << 20, 'a 40 MB disk and 8 MB of RAM: ' + R.disk + ' ' + R.ram);
    // three cubes of 1 MB: on the disk with the card; without, more than the period machine's 2 MB. A take is not counted: it has a room of its own
    const pcm = Buffer.alloc(1 << 20); for (let i = 0; i < 1 << 19; ++i) pcm.writeInt16LE(Math.round(Math.sin(i / 7) * 8000), i * 2);
    const cubes = []; for (const name of ['CUBE A', 'CUBE B', 'CUBE C']) cubes.push({ name, media: await M.call('audioPut', 0, { kind: 'CUBE', name, pts: 1024, dims: [8, 8, 8] }, pcm.toString('base64')), dims: [8, 8, 8] });
    assert(cubes.every(q => q.media > 0), 'three cubes'); await M.refreshTakes(); Doc.dispatch([O.set(['cubes'], cubes)], { label: 'CUBES' }); assert.deepStrictEqual(S.validate(M.song), []);
    R = await tally();
    const it = R.items.find(x => x.name === 'CUBE C'); assert(it && it.store === 'disk' && it.kind === 'cubes', 'a cube on the disk: ' + JSON.stringify(it));
    assert(R.takes && R.takes.room > 1e8 && R.kinds.audio === undefined, 'the takes have their own room'); const id = cubes[2].media;
    assert(R.period.out.some(o => o.name === 'CUBE C' && o.why === 'ram'), 'WITHOUT THE CARD names it');
    H.frames(1); assert(H.texts.some(x => /CUBE C/.test(x.s) && /NO ROOM/.test(x.s)), 'said plainly'); assert(H.hit('mem.disk') && H.hit('mem.without'), 'the disk, and what would not fit without the card');
    lints('MEMORY with the card and cubes on its disk');
    // the card out: a cube is not loaded, and the page says so
    C.exec('machine.expanded'); R = await tally();
    assert(R.unloaded.some(u => u.id === id), 'without the card the last is not loaded'); H.frames(1);
    assert(H.texts.some(x => /NOT LOADED/.test(x.s)), 'the page says what is not loaded');
    // (LO-RES's MEMORY card is drawn and linted by the LO-RES walk, tests/ui/lores.js)
    assert.strictEqual(V.errors.length, 0);
    Doc.load(start); H.frames(1);
  };
  return T;
};
