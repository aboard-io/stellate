// Comments on the page by command (ui/os/app/feedback.js). There is no page here, so a small one stands in for ui/feedback.js.
'use strict';
module.exports = (H, assert) => {
  const { M } = H, C = window.S88C, A = window.S88App, Doc = window.S88Doc, T = {};
  T['feedback: with no page every command is refused'] = () => {
    for (const [id, args] of [['feedback.list'], ['feedback.choose'], ['feedback.add', { text: 'x' }], ['feedback.close', { id: 'a' }]]) assert.strictEqual(C.exec(id, args), false);
  };
  T['feedback: written, changed, closed and read, and none of it in the song or its undo'] = async () => {
    const all = [], was = JSON.stringify(M.song), steps = Doc.history.length;
    A.feedback = {
      notes: () => all, on: name => name === 'nothing' ? null : { name: name || 'This whole screen' },
      add: n => { all.push({ id: 'c' + all.length, state: 'open', answers: [], ...n }); return 'c' + (all.length - 1); },
      change: (id, more) => { Object.assign(all.find(n => n.id === id), more); return true; },
    };
    try {
      assert.strictEqual(await C.exec('feedback.add', { text: 'too loud', on: 'Play' }), 'c0');
      assert.strictEqual(await C.exec('feedback.add', { text: 'x', on: 'nothing' }), false);
      assert.strictEqual(C.exec('feedback.add', { text: ' ' }), false);
      assert.strictEqual(C.exec('feedback.close', { id: 'c9' }), false);
      await C.exec('feedback.edit', { id: 'c0', text: 'much too loud' });
      await C.exec('feedback.close', { id: 'c0' });
      assert.deepStrictEqual([all[0].text, all[0].state, all[0].thing.name], ['much too loud', 'closed', 'Play']);
      await C.exec('feedback.reopen', { id: 'c0' });
      assert.strictEqual((await C.exec('feedback.notes')).n, 1);
      await C.exec('feedback.remove', { id: 'c0' });
      assert.strictEqual((await C.exec('feedback.notes')).n, 0);
      assert.strictEqual(JSON.stringify(M.song), was);
      assert.strictEqual(Doc.history.length, steps);
    } finally { delete A.feedback; }
  };
  T['faults: listed and copied as text, and refused where nothing keeps them'] = async () => {
    assert.strictEqual(C.exec('faults.list'), false);
    const list = ['STELLATE  fault in Stoats\nTypeError: x', 'STELLATE  warning in the page\ny'], lines = [];
    window.S88Faults = { list, text: () => list.join('\n\n'), ready: async () => {}, did() {}, command: () => false };
    A.consoleList = s => { lines.push(s); return true; };
    try {
      assert.strictEqual(C.exec('faults.list').n, 2);
      assert.deepStrictEqual(lines, [list.join('\n\n')]);
      assert.deepStrictEqual(await C.exec('faults.copy'), { n: 2, text: list.join('\n\n') });
    } finally { delete window.S88Faults; delete A.consoleList; }
  };
  return T;
};
