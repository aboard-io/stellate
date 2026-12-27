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
    assert.match((await C.run('pointer.press', { on: 'nothing such' })).why, /There is no nothing such in front. There is .*row/);
    assert.match((await C.run('pointer.press', { on: 'row', at: { s: 99 } })).why, /out of sight/);
    assert.match((await C.run('pointer.pinch', { on: 'row', by: 2, at: { s: 1 } })).why, /one size/);
    assert.match((await C.run('pointer.press', { on: 'row', at: { s: 1 }, keys: 'hyper' })).why, /keys are/);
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
  return T;
};
