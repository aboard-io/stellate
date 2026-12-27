// What a pointer does, as commands (ui/os/app/pointer.js, C.hand), and how a page writes its real presses in the same words
// (ui/kit/seen.js): here with a window of its own and no page.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
module.exports = (H, assert) => {
  const { M } = H, C = window.S88C, T = {};
  const row = () => ({ box: () => ({ x: 0, y: 0, w: 160, h: 20 }), point: p => ({ x: p.s * 10, y: 10 }), up: e => C.exec('song.bpm', { value: 100 + Math.round(e.x / 10) }), scroll() {} });

  T['pointer: a press is a command, what comes of it is told, and it plays again'] = async () => {
    C.hand.clear(); const off = C.hand.put('row', row());
    const r = await C.run('pointer.press', { on: 'row', at: { s: 4 } });
    assert(r.ok, r.why); assert.strictEqual(M.song.bpm, 104); assert.deepStrictEqual(C.hand.log[0].did, ['song.bpm']);
    await C.run('pointer.drag', { on: 'row', at: { s: 1 }, to: { s: 9 }, keys: 'shift' });
    assert.strictEqual(M.song.bpm, 109); assert.deepStrictEqual(C.hand.log[1].keys, { shift: true });
    const log = C.hand.log.slice(0, 1), again = await C.run('pointer.play', { log });
    assert(again.ok, again.why); assert.strictEqual(M.song.bpm, 104);
    assert.strictEqual((await C.run('pointer.log', {})).gave.friction.made, 3);
    off();
  };
  T['pointer: no says why'] = async () => {
    const off = C.hand.put('row', row());
    assert.match((await C.run('pointer.press', { on: 'nothing such' })).why, /There is no nothing such here. You can point at .*row/);
    assert.match((await C.run('pointer.press', { on: 'row', at: { s: 99 } })).why, /out of sight/);
    assert.match((await C.run('pointer.pinch', { on: 'row', by: 2, at: { s: 1 } })).why, /one size/);
    assert.match((await C.run('pointer.press', { on: 'row', at: { s: 1 }, keys: 'hyper' })).why, /Use shift/);
    off();
  };
  T['pointer: a page writes every press, drag, wheel and key, and never what is typed'] = async () => {
    C.hand.clear();
    // (a clock of its own: what waits runs when the test says that so long has gone by)
    const soon = new Map(); let id = 0, t = 0;
    const later = (f, ms) => { soon.set(++id, [t + ms, f]); return id; }, wait = ms => { t += ms; for (const [k, [at, f]] of [...soon]) if (at <= t && soon.delete(k)) f(); };
    const W = Object.assign(new EventTarget(), { S88C: C, setTimeout: later, clearTimeout: id => { soon.delete(id); } }), rect = { left: 0, top: 0, width: 200, height: 100 };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../../ui/kit/seen.js'), 'utf8'), { window: W, Math, Object, String, WeakMap });
    const el = (o = {}) => { const e = { dataset: {}, tagName: 'BUTTON', textContent: '', parentElement: null, getAttribute: () => null, getBoundingClientRect: () => rect, ...o }; e.matches = q => !!o.is?.(q); e.closest = q => (o.typed && !/data-k/.test(q) || /data-k/.test(q) ? e : null); return e; };
    const send = (type, target, o = {}) => { const e = new Event(type); Object.defineProperty(e, 'target', { value: target }); Object.assign(e, { pointerId: 1, isPrimary: true, button: 0, clientX: 0, clientY: 0, pointerType: 'mouse', ...o }); W.dispatchEvent(e); };
    const play = el({ textContent: 'Play' }), notes = el({ tagName: 'CANVAS' }), field = el({ tagName: 'INPUT', typed: true, is: q => /^input:not/.test(q), textContent: 'my secret' });
    W.S88Seen.on(notes, 'notes', e => ({ s: e.clientX / 10 }));
    send('pointerdown', play); send('pointerup', play); C.exec('song.bpm', { value: 91 }); wait(5); // (as a click does)
    send('pointerdown', notes, { clientX: 20 }); C.exec('song.bpm', { value: 92 }); send('pointerup', notes, { clientX: 60 }); wait(5);
    send('wheel', notes, { deltaX: 0, deltaY: 30 }); send('wheel', notes, { deltaX: 0, deltaY: 40 }); wait(220);
    send('keydown', field, { key: 'q' }); send('keydown', play, { key: 'z', metaKey: true }); wait(5);
    const l = JSON.parse(JSON.stringify(C.hand.log.map(({ ok, travel, ...x }) => x)));
    assert.deepStrictEqual(l, [
      { hand: 'press', on: 'Play', did: ['song.bpm'] },
      { hand: 'drag', on: 'notes', at: { s: 2 }, to: { s: 6 }, did: ['song.bpm'] },
      { hand: 'scroll', on: 'notes', by: { x: 0, y: 70 }, did: [] },
      { hand: 'key', on: 'keyboard', by: 'z', keys: { own: true }, did: [] }]);
    send('pointerdown', field); send('pointerup', field); wait(5);
    assert(!JSON.stringify(C.hand.log).includes('secret'));
  };
  // the note editor with no page (tools/compose/desk.cjs), worked by the hand
  const at74 = async () => { const d = await require('../../tools/compose/desk.cjs').desk(H); C.hand.clear(); const r = await C.run('score.begin', { meter: '3/4', key: 'G', bars: 8 }); assert(r.ok, r.why); d.U.k = 0; d.U.t = 0; d.U.len = 4; d.run('track.select', { t: 0 }); d.tool('roll.draw'); return d; };
  const offers = () => C.help.next({ most: 5 }), of = (l, id) => l.find(h => h.command === id);
  T['pointer: the pencil goes on with the rhythm of the bar before, and a drag still says how long'] = async () => {
    const d = await at74();
    d.note(0, 74, 4); d.note(4, 79, 2); d.note(6, 78, 2); d.note(8, 79, 4);
    C.hand.press('notes', { s: 12, n: 72 }); C.hand.press('notes', { s: 16, n: 76 }); C.hand.press('notes', { s: 18, n: 74 });
    assert.deepStrictEqual(d.pat().notes.slice(4).map(n => n.l), [4, 2, 2]);
    d.note(20, 72, 2); assert.strictEqual(d.pat().notes.at(-1).l, 2);
  };
  T['pointer: one stroke with Shift writes a run in the key, and it is one step to undo'] = async () => {
    const d = await at74(); d.note(0, 74, 2);
    C.hand.drag('notes', { s: 2, n: 76 }, { s: 8.5, n: 81 }, { shift: true }, [{ s: 4.5, n: 78 }, { s: 6.5, n: 79 }]);
    assert.deepStrictEqual(d.pat().notes.map(n => [n.s, n.n, n.l]), [[0, 74, 2], [2, 76, 2], [4, 78, 2], [6, 79, 2], [8, 81, 2]]);
    window.S88Doc.undo(); assert.strictEqual(d.pat().notes.length, 1);
  };
  T['pointer: what the hand does is read for a shorter way, once, and a figure begun again can run on'] = async () => {
    const d = await at74();
    d.note(0, 74, 2); d.note(2, 76, 2); d.note(4, 78, 2);
    assert.strictEqual(of(offers(), 'pointer.show')?.args.way, 'run'); await C.run('pointer.show', { way: 'run' }); assert(!of(offers(), 'pointer.show'));
    for (const [s, n] of [[6, 79], [8, 81], [10, 79]]) d.note(s, n, 2);
    for (const [s, n] of [[12, 72], [14, 74], [16, 76]]) d.note(s, n, 2);
    const on = of(offers(), 'score.copy'); assert.deepStrictEqual([on?.args.bars, on?.args.to, on?.args.step], ['1', 2, -1], JSON.stringify(offers()));
    assert((await C.run(on.command, on.args)).ok); assert.deepStrictEqual(d.pat().notes.filter(n => n.s >= 12).map(n => n.n).sort(), [72, 74, 76, 78, 79, 78].sort());
  };
  T['score: the bars just written are heard once, and it stops by itself'] = async () => {
    const d = await at74(); d.note(24, 74, 4);
    assert.match(C.labelOf('score.hear', {}), /BARS 3-4/); assert((await C.run('score.hear', {})).ok);
    const on = () => { H.frames(2); return M.transport.playing; };
    assert.strictEqual(on(), true); H.wait(1000); assert.strictEqual(on(), true); H.wait(4000); assert.strictEqual(on(), false);
    assert.match((await C.run('score.hear', { bars: '99' })).why, /Choose bars within/);
  };
  T['score: a base that was laid is changed a bar at a time, and what a hand did to it is kept'] = async () => {
    const d = await at74(), first = C.help.next({ most: 3 })[0]; assert.strictEqual(first.command, 'score.under', JSON.stringify(first));
    assert((await C.run(first.command, { ...first.args, chords: 'G C D G Em Am D G' })).ok);
    const left = b => M.song.tracks[1].patterns[0].notes.filter(n => n.s >= b * 12 - 12 && n.s < b * 12).sort((x, y) => x.s - y.s || x.n - y.n).map(n => [n.s % 12, n.n, n.l]), was = left(5);
    d.hand2('left'); const [s, n] = [12, left(2)[0][1]]; C.hand.reach('notes', { s, n }); C.hand.drag('notes', { s, n }, { s: s + 2, n }); // (a note of bar 2 comes later)
    const moved = left(2).map(q => q[0]); assert(moved.includes(2), JSON.stringify(left(2)));
    const r = await C.run('score.chord', { bars: '2', chords: 'Am' }); assert(r.ok, r.why);
    assert.deepStrictEqual(left(2).map(q => q[0]).sort(), moved.sort()); assert(left(2).every(q => [9, 0, 4].includes(q[1] % 12)), JSON.stringify(left(2))); assert.deepStrictEqual(left(5), was);
    assert((await C.run('score.chord', { bars: '1-8', style: 'broken' })).ok); assert.strictEqual(left(1).length, 4);
    assert.match(window.S88Chords.toText(M.song.progs[0].chords), /^G Am D G/);
    await C.run('score.write', { bar: 3, right: 'g5@2 b5' });
    const h = of(offers(), 'score.chord'); assert.deepStrictEqual(h?.args, { bars: 3, chords: 'G' });
    assert.match((await C.run('score.chord', { bars: 1 })).why, /Enter a chord/); assert.match((await C.run('score.chord', { bars: 1, chords: 'H' })).why, /not a chord/);
  };
  T['pointer: one stroke gives notes that are there a new line, in their own rhythm'] = async () => {
    const d = await at74(); for (const [s, l] of [[0, 4], [4, 2], [6, 2], [8, 4], [12, 12]]) if (!d.pat().notes.some(n => n.s === s)) d.note(s, 74, l);
    const l = () => d.pat().notes.slice().sort((a, b) => a.s - b.s), had = l().map(n => [n.s, n.l]), first = l()[0].s;
    C.hand.reach('notes', { s: first, n: 73 });
    const m = C.hand.drag('notes', { s: first + 0.5, n: 71 }, { s: 13, n: 76 }, { shift: true }); assert(m.ok, m.why); assert.deepStrictEqual(m.did, ['notes.shape']);
    assert.deepStrictEqual(l().map(n => [n.s, n.l]), had); const n = l().filter(q => q.s <= 13).map(q => q.n); assert.strictEqual(n[0], 71); assert.strictEqual(n.at(-1), 76); assert(n.every((v, i) => !i || v >= n[i - 1]), n.join());
    assert((await C.run('notes.shape', { line: [[0, 79], [12, 67]] })).ok); assert.strictEqual(l()[0].n, 79);
    assert.match((await C.run('notes.shape', { line: [] })).why, /points/);
  };
  T['pointer: the Line does with one press what the pencil does with Shift, and a tap writes one note'] = async () => {
    const d = await at74(); d.tool('roll.line'); const had = 0, end = 0; assert.strictEqual(d.pat().notes.length, had);
    C.hand.reach('notes', { s: end, n: 72 }); C.hand.press('notes', { s: end, n: 72 }); assert.strictEqual(d.pat().notes.length, had + 1);
    const m = C.hand.drag('notes', { s: end, n: 74 }, { s: end + 0.4, n: 69 }); assert(m.ok, m.why); assert.strictEqual(d.pat().notes.length, had + 1); assert.strictEqual(d.pat().notes.find(n => n.s === end).n, 69);
  };
  T['pointer: what two guests stumbled on: chosen notes elsewhere, a double press with the Line, and a length that is dragged'] = async () => {
    const d = await at74(), l = () => d.pat().notes.slice().sort((a, b) => a.s - b.s).map(n => [n.s, n.n, n.l]); d.tool('roll.line');
    C.hand.press('notes', { s: 0, n: 72 }); C.hand.press('notes', { s: 12, n: 74 }); C.hand.press('notes', { s: 16, n: 76 });
    await C.exec('sel.set', { idxs: [1, 2] }); assert.strictEqual(d.sel().length, 2);
    const m = C.hand.drag('notes', { s: 0, n: 72 }, { s: 0, n: 71 }); assert.deepStrictEqual(m.did, ['notes.shape'], 'the notes that are chosen elsewhere hold it back'); assert.strictEqual(l()[0][1], 71);
    C.hand.twice('notes', { s: 12, n: 74 }); assert.deepStrictEqual(l().map(n => n[0]), [0, 16]);
    d.tool('roll.draw'); const long = l()[1][2]; C.hand.twice('notes', { s: 16, n: 76 }); d.note(16, 76, long + 2);
    assert.deepStrictEqual(C.help.next({ most: 9 }).filter(q => q.command === 'pointer.show').map(q => q.args.way), ['length']);
  };
  T['score: the seventh of the key colours a chord, and nobody is asked to change it'] = async () => {
    await C.run('score.begin', { meter: '3/4', key: 'Em', bars: 4 }); await C.run('score.under', { bars: '1-4', chords: 'C Am B7 Em' });
    const slip = () => C.help.next({ most: 9 }).find(q => q.command === 'score.chord' && /stands out/.test(q.why));
    await C.run('score.write', { bar: 1, right: 'b4@3' }); assert(!slip(), 'B on C: ' + slip()?.why);
    await C.run('score.write', { bar: 1, right: 'd5@3' }); assert(slip(), 'D on C');
    assert.match((await C.run('score.shade', { bars: '1-4', from: 'p', to: 'mf', arch: true })).said, /p to mf and back/);
  };
  return T;
};
