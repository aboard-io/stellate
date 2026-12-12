// VID's TIMELINE (2026-12-12): the cues across the song's bars, a row a channel; a click in a row makes a cue there
// (in where the channel is out, out where it is in) and picks it; a drag moves it; its settings beside the picture.
'use strict';
module.exports = (H, assert) => {
  const T = {}, M = H.M, V = H.V, C = window.S88C, vid = window.S88App.vid;
  T['timeline: VID\'s TIMELINE draws the song\'s sections and a row a channel; a click makes a cue, a drag moves it, one undo each; the strip edits it'] = async () => {
    const start = V.clone(M.song);
    try {
      H.page('vid'); C.exec('vid.view', { value: vid.VIEWS.indexOf('TIMELINE') }); H.frames(2);
      for (const i of [0, 1, 2, 3]) assert(H.hit('vid.tl.row' + i), 'channel ' + (i + 1) + '\'s row');
      assert(H.texts.some(x => x.s === 'SECTIONS'), 'the sections over the rows');
      const n0 = vid.cues(M.song).length, row = H.hit('vid.tl.row2');
      H.click(row.x + 120, row.y + row.h / 2); H.frames(1);
      const l = vid.cues(M.song); assert.strictEqual(l.length, n0 + 1, 'a click made a cue');
      const q = l[vid.ui().cue | 0]; assert(q && q.ch === 2 && q.do === 'WIPE OUT', 'on channel 3, out (it was in, with no cue): ' + JSON.stringify(q));
      const b0 = q.bar;
      H.frames(1); H.drag(row.x + 120, row.y + row.h / 2, row.x + 220, row.y + row.h / 2);
      const q2 = vid.cues(M.song)[vid.ui().cue | 0]; assert(q2 && q2.bar > b0, 'dragged later: bar ' + (b0 + 1) + ' to ' + (q2 && q2.bar + 1));
      assert(H.hit('vid.tl.wipe') && H.hit('vid.tl.del'), 'its wipe and DELETE beside the picture');
      V.undo(); assert.strictEqual(vid.cues(M.song)[vid.ui().cue | 0].bar, b0, 'undo: back where it was made');
      assert.deepStrictEqual(window.S88Schema.validate(M.song), [], 'the song valid');
    } finally { V.setSong(start); vid.ui().view = 0; H.frames(1); }
  };
  return T;
};
