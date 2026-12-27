// WHAT IS SAID IN WORDS WHILE A MIX IS MADE: a choice by its word, a sound by its name, and what help sees in a band.
'use strict';
module.exports = (H, assert) => {
  const T = {}, M = H.M, C = window.S88C, Doc = window.S88Doc, A = window.S88App;
  const band = async does => { const was = Doc.clone ? Doc.clone(M.song) : JSON.parse(JSON.stringify(M.song)); try { await require('../../tools/compose/jobs.cjs').band({ C, M }); return await does(); } finally { Doc.load(was); } };

  T['mix words: a choice is taken by its word, and one that is not there names those that are'] = () => band(async () => {
    const at = { t: 3 }; await C.run('track.select', at);
    assert((await C.run('lfo.sync', { k: 1, value: '1 bar' })).ok);
    assert.strictEqual(M.LFO_DIVS[M.song.tracks[3].patch.lfo[1].div], '1 BAR');
    const no = await C.run('lfo.sync', { k: 1, value: 'a while' });
    assert(!no.ok && /1 BAR/.test(no.why), no.why);
  });
  T['mix words: a sound by a name that a recording shares goes on the track'] = () => band(async () => {
    const r = await C.run('library.use', { id: 'square lead', t: 3 });
    assert(r.ok, r.why); assert(/square lead/i.test(M.song.tracks[3].patch.name));
  });
  T['mix words: help sees the bass and the kick, until the bass makes room'] = () => band(async () => {
    const offers = () => C.help.next({ most: 9 }).map(q => q.command);
    assert(offers().includes('insert.makeRoom')); assert(offers().includes('mix.smart'));
    const q = C.help.next({ most: 9 }).find(x => x.command === 'insert.makeRoom'); assert((await C.run(q.command, q.args)).ok);
    await C.run('track.level', { t: 3, value: 60 }); await C.run('track.pan', { t: 3, value: 5 });
    assert(!offers().includes('insert.makeRoom')); assert(!offers().includes('mix.smart'));
    assert(A.kickOf(M.song));
  });
  T['mix words: no command is about something undefined'] = () => {
    for (const id of ['track.send', 'insert.param', 'mod.modulate', 'mod.remove', 'bus.level']) assert(!/undefined|NaN/.test(C.help.about(id).doc + C.help.about(id).label), C.help.about(id).doc);
  };
  return T;
};
