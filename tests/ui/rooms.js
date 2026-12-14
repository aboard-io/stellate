// STUDIOS as rooms (os/app/rooms.js, os/hires/pages/v-studios.js) and MODULAR (os/app/modular.js): the tiles, a room's
// lesson loop (goal, show and put back, do with every touch counted, recap), leaving puts the song back; a rack chosen
// as an operator plays LIVE, and a module from the libraries' ADD MODULE menu joins the rack.
'use strict';
module.exports = (H, assert) => {
  const T = {}, M = H.M, V = H.V, A = window.S88App, C = window.S88C, U = window.S88State.U;
  T['rooms: the tiles list rooms, loop and editor studios; East Coast teaches by showing, counting and recapping'] = async () => {
    const start = V.clone(M.song), name = start.name;
    try {
      const tiles = A.roomTiles();
      assert(tiles.some(t => t.id === 'east-coast' && t.kind === 'room') && tiles.some(t => t.id === 'fux' && t.kind === 'room'), 'rooms');
      assert(tiles.some(t => t.kind === 'loop') && tiles.some(t => t.kind === 'editor'), 'loop and editor studios');
      H.page('studios'); H.frames(1); assert(H.hit('st.tile.east-coast'), 'a tile to click');
      await C.exec('room.open', { name: 'east-coast' }); H.frames(1);
      assert.strictEqual(U.room.id, 'east-coast'); assert.strictEqual(U.page, 'studios');
      assert(A.roomRack(), 'its rack'); assert(H.hit('room.knob.0') && H.hit('room.showBtn'), 'big knobs and SHOW ME');
      U.room.step = 0; U.room.phase = 'goal';
      assert(!A.roomMet(), 'the start leaves the mixer unpatched');
      const say = () => A.rackSay(A.roomRack(), 'VOICE');
      const h0 = window.S88Doc.history.length;
      const shown = C.exec('room.show'); // (the demonstration patches, plays, then puts it back: its time passed here)
      for (let i = 0; i < 40 && U.room.phase === 'show'; ++i) { H.wait(250); await H.tick(1); }
      await shown;
      assert.strictEqual(U.room.phase, 'do'); assert(!say().includes('MIXER OUT INTO LADDER IN'), 'put back');
      assert.strictEqual(window.S88Doc.history.length, h0, 'no history left by the demonstration');
      const out = A.rackOf(A.roomRack(), 'VOICE').modules.find(m => m.name === 'MIXER').jacks.find(j => j.name === 'OUT');
      const inn = A.rackOf(A.roomRack(), 'VOICE').modules.find(m => m.name === 'LADDER').jacks.find(j => j.name === 'IN');
      C.exec('design.wire', { from: out.node, out: out.port, to: inn.node, in: inn.port });
      assert.strictEqual(U.room.touches, 1, 'the touch counted'); assert(!A.roomMet(), 'a key still to play');
      C.exec('keys.play', { n: 36, tap: true });
      A.roomTick(); assert.strictEqual(U.room.phase, 'recap'); assert(U.room.done[0] && U.room.stats[0].touches === 1, 'recapped with what it took');
      await C.exec('room.next'); assert.strictEqual(U.room.step, 1); assert.strictEqual(U.room.phase, 'goal');
      C.exec('room.lesson'); H.frames(1); assert(!H.hit('room.showBtn'), 'the lesson off'); C.exec('room.lesson');
      C.exec('room.leave'); assert.strictEqual(U.room.id, ''); assert.strictEqual(M.song.name, name, 'the song put back');
    } finally { if (U.room.id) C.exec('room.leave'); A.setSong(JSON.stringify(start)); if (typeof localStorage !== 'undefined') localStorage.removeItem('s88.rooms'); }
  };
  T['rooms: MODULAR puts a rack on the operator LIVE, and ADD MODULE adds one from the libraries'] = async () => {
    const start = V.clone(M.song), design = { ...U.design };
    try {
      V.selectTrack(1);
      await C.exec('op.modular', { k: 1, name: 'west' });
      const op = M.song.tracks[1].patch.ops[1];
      assert.strictEqual(op.type, 'TABLE'); assert(op.live, 'live'); assert(C.can('op.rack', { k: 1 }));
      assert.strictEqual(U.track, 1, 'the track stays');
      await C.exec('op.rack', { k: 1 });
      const n0 = A.rackOf(A.designProg(M.song).graph, 'VOICE').modules.length;
      assert(A.modularModules().length >= 15, 'the libraries offer modules');
      await C.exec('design.module', { lib: 'east', fn: 'ladder' });
      const R = A.rackOf(A.designProg(M.song).graph, 'VOICE');
      assert.strictEqual(R.modules.length, n0 + 1); const m = R.modules.find(q => q.name === 'LADDER FILTER');
      assert(m && m.face === 'west:filter', 'in the rack\'s own style'); assert(!A.designProg(M.song).error, 'it compiles');
    } finally { Object.assign(U.design, design); A.setSong(JSON.stringify(start)); }
  };
  return T;
};
