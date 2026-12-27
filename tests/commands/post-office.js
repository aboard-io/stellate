// THE POST OFFICE's commands (docs/POST-OFFICE.md; ui/os/app/post-office.js): opening one is an insert and one undo step;
// what a hand does in it reaches the engine and leaves the song alone; NEXT DOOR goes where its track goes.
// What is heard is tests/s88post.cpp's.
'use strict';
module.exports = (H, assert) => {
  const { M } = H, C = window.S88C, A = window.S88App, Doc = window.S88Doc, T = {};
  const run = async (id, args) => { const r = await C.exec(id, args || {}); await H.tick(3); H.frames(2); await H.tick(2); return r; };
  const at = t => A.inserts(M.song.tracks[t]).find(x => x.type === 'POST OFFICE');
  const sent = n => H.calls.slice(n).filter(c => c[0] === 'postAct');
  const valid = () => assert.deepStrictEqual(window.S88Schema.validate(M.song), [], 'schema valid');

  T['post: post.use puts the insert on a track in one undo step, once'] = async () => {
    await H.ready;
    assert(!C.can('post.bell', {}), 'no bell before there is a counter');
    await run('post.use', { t: 1 });
    assert.deepStrictEqual(at(1).p.slice(0, 7), [1, 70, 50, 40, 40, 50, 0]);
    assert.strictEqual(at(1).mix, 50);
    valid();
    assert(!C.can('post.use', { t: 1 }), 'one to a track');
    H.undo();
    assert(!at(1), 'one undo step');
    for (let k = 0; k < 3; ++k) await run('insert.add', { t: 1, type: 'DRIVE' });
    assert(C.when('post.use', { t: 1 }), 'never full');
  };

  T['post: the bell, a hole, a letter, the snail and a mistake are played, not written'] = async () => {
    await H.ready;
    await run('track.select', { t: 0 });
    await run('post.use', { t: 2 });
    const n = H.calls.length, song = JSON.stringify(M.song), steps = Doc.history.length;
    await run('post.bell');
    await run('post.put', { row: 1, col: 6 });
    await run('post.move', { row: 1, col: 6, toRow: 3, toCol: 0 });
    await run('post.snail', { row: 2, col: 2 });
    await run('post.do', { id: 'NEXTDOOR' });
    const slot = A.inserts(M.song.tracks[2]).indexOf(at(2));
    assert.deepStrictEqual(sent(n), [['postAct', 2, slot, 'BELL'], ['postAct', 2, slot, 'PUT', 14], ['postAct', 2, slot, 'MOVE', 14, 24],
      ['postAct', 2, slot, 'SNAIL', 18], ['postAct', 2, slot, 'DO', 'NEXTDOOR']]);
    assert.strictEqual(JSON.stringify(M.song), song);
    assert.strictEqual(Doc.history.length, steps);
    for (const [id, args] of [['post.put', { row: 4, col: 0 }], ['post.move', { row: 0, col: 0, toRow: 0, toCol: 8 }], ['post.do', { id: 'FIRE' }]])
      assert(!C.can(id, args), id + ' ' + JSON.stringify(args));
  };

  T['post: NEXT DOOR is off, is another track, and follows it when tracks move or go'] = async () => {
    await H.ready;
    await run('post.use', { t: 1 });
    assert.strictEqual(at(1).p[6], 0, 'off until chosen');
    assert(!C.can('post.nextDoor', { t: 1, track: 1 }), 'not its own neighbour');
    await run('post.nextDoor', { t: 1, track: 3 });
    assert.strictEqual(at(1).p[6], 4);
    valid();
    await run('track.move', { from: 3, to: 0 });
    const t = M.song.tracks.findIndex((_, k) => at(k));
    assert.strictEqual(at(t).p[6], 1, 'the track it named is now the first');
    await run('track.remove', { t: 0 });
    assert.strictEqual(at(t - 1).p[6], 0, 'and OFF when it is gone');
    await run('post.nextDoor', { t: t - 1, track: 0 });
    await run('post.nextDoor', { t: t - 1 });
    assert.strictEqual(at(t - 1).p[6], 0, 'no track: nobody');
    valid();
  };

  T['post: of two on a track, the hand and the picture have the first that is on'] = async () => {
    await H.ready;
    await run('post.use', { t: 1 });
    const first = A.postOffice(M.song, 1).slot;
    await run('insert.add', { t: 1, type: 'POST OFFICE' });
    assert.strictEqual(A.postOffice(M.song, 1).slot, first);
    await run('insert.bypass', { t: 1, slot: first });
    assert.strictEqual(A.postOffice(M.song, 1).slot, first + 1, 'the first is bypassed');
    const n = H.calls.length;
    await run('post.bell', { t: 1 });
    assert.deepStrictEqual(sent(n), [['postAct', 1, first + 1, 'BELL']]);
  };

  T['post: a mistake has a switch, and a plain one is a preset: one undo step each'] = async () => {
    await H.ready;
    await run('post.use', { t: 1 });
    const slot = A.postOffice(M.song, 1).slot, steps = Doc.history.length;
    await run('insert.param', { t: 1, slot, k: 7, value: 0 });
    assert.strictEqual(at(1).p[7], 0);
    await run('preset.load', { for: 'insert', name: 'Plain eighths by post', t: 1, slot });
    assert.deepStrictEqual(at(1).p.slice(0, 8), [0, 0, 60, 0, 20, 0, 0, 1]);
    assert.strictEqual(Doc.history.length, steps + 2);
    valid();
  };

  T['post: a script can open one and work in it'] = async () => {
    await H.ready;
    const n = H.calls.length, r = await A.splRun('post.use track=0\npost.bell\npost.do id="CLOSING"');
    assert(r.ok, JSON.stringify(r.error || ''));
    await H.tick(3);
    assert(at(0));
    assert.deepStrictEqual(sent(n).map(c => c[3]), ['BELL', 'DO']);
    assert(window.S88Menu.of('post.bell'), 'and it has a place in the menus');
  };
  return T;
};
