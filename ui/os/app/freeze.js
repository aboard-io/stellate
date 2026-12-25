// The document keeps the instrument. Only the copy sent to the engine
// exchanges it for the take, so any source edit can thaw in the same step.
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, O = window.S88Ops;
const E = window.S88Edits, D = window.S88Doc;
const live = ['level','pan','sends','sendPre','mute','solo','out','vca','lossSends'];
const outside = new Set([...live,'name','color','role','cur','freeze','midiCh','midiPort','midiOutCh']);
const mixer = l => !l.target.module && !(l.target.pad >= 0) &&
  /^(level|pan|send[A-H])$/.test(l.target.param);
const belongs = (l,t) => l.target?.track === t && !['master','bus','send'].includes(l.target.module);
A.printedLane = l => {
  const t = l.target?.track;
  return !!M.song?.tracks[t]?.freeze && belongs(l,t) && !mixer(l);
};
const mixed = l => /^(LEVEL|PAN|SEND [A-H])$/.test(l.dst);
const lanes = (tr,keep) => tr.patterns.map(p => ({
  ...p, lanes:(p.lanes || []).filter(l => mixed(l) === keep)
}));
const mixOf = tr => Object.fromEntries(live.filter(k => k in tr).map(k => [k,tr[k]]));
// A new audio patch normally gets filter compensation. The printed
// signal has already had its trim, so disable that second adjustment.
const neutral = () => M.patch({ filter:0 });
function playback(tr,t) {
  if (!tr.freeze) return tr;
  const patterns = lanes(tr,true).map(p => ({ name:p.name, len:p.len, notes:[], lanes:p.lanes }));
  return M.newTrack(t, { patch:neutral(), ...mixOf(tr), name:tr.name, color:tr.color, mode:4, patterns,
    div:tr.div, cur:tr.cur, midiCh:0, clips:[{ media:tr.freeze.media, at:0, lock:0 }] });
}
M.playFrozen = s => {
  if (!s?.tracks?.some(tr => tr.freeze)) return s;
  return { ...s, tracks:s.tracks.map(playback),
    automation:(s.automation || []).filter(l => {
      const t = l.target?.track;
      return !s.tracks[t]?.freeze || !belongs(l,t) || mixer(l);
    }) };
};
// The stem tap is after the strip. Hold its gain at one and remove
// mixer moves in this private copy. Leave all key inputs playing.
A.printSource = (s,t) => {
  const tr = s.tracks[t], tracks = s.tracks.slice();
  tracks[t] = { ...tr, freeze:undefined, mute:0, solo:0, level:100, pan:0, vca:0,
    patterns:lanes(tr,false) };
  return { ...s, tracks:tracks.map(x => x.solo ? { ...x, solo:0 } : x),
    automation:(s.automation || []).filter(l => !belongs(l,t) || !mixer(l)) };
};
function changed(a,b) {
  if (a === b) return false;
  if (!a || !b) return true;
  return Object.keys({ ...a,...b }).some(k => {
    if (outside.has(k) || O.equal(a[k],b[k])) return false;
    if (k === 'patterns') return !O.equal(lanes(a,false),lanes(b,false));
    return true;
  });
}
function keys(tr) {
  const list = [...(tr.inserts || []), tr.insert, ...(tr.kit || []).map(p => p.strip?.insert)];
  const inputs = (tr.patch?.n9Input || []).map(row => row[0]);
  if (tr.wordsFrom >= 0) inputs.push(tr.wordsFrom);
  return inputs.concat(list.flatMap(x => x?.key >= 0 ? [x.key] : []));
}
D.rules.push((before,s) => {
  if (!before) return;
  const ops = [];
  s.tracks.forEach((tr,t) => {
    const f = tr.freeze;
    if (!f || before.tracks[t]?.freeze?.media !== f.media) return;
    const source = song => (song.automation || []).filter(l => belongs(l,t) && !mixer(l));
    if (changed(before.tracks[t],tr) || !O.equal(source(before),source(s))) {
      ops.push(O.set(['tracks',t,'freeze'],undefined));
      return;
    }
    if (f.stale) return;
    const global = ['bpm','tempo','swell','swing','key','scale','progs','sections','scenes','tuning','seed','micro','tables','swingDiv'];
    const stale = global.some(k => !O.equal(before[k],s[k])) || keys(tr).some(i =>
      !O.equal(before.tracks[i],s.tracks[i]) ||
      !O.equal(before.automation?.filter(l => belongs(l,i)),s.automation?.filter(l => belongs(l,i))));
    if (stale) ops.push(O.set(['tracks',t,'freeze','stale'],1));
  });
  return ops;
});
function bounce(s,t,media,from) {
  const tr = s.tracks[t], n = s.tracks.length;
  const ops = E.addTrack(s,{ patch:neutral(), ...mixOf(tr), mode:4, name:(tr.name.slice(0,17) + ' audio'),
    mute:0, clips:[{ media, at:(from-1)*16, lock:0 }] });
  if (!ops.length) return false;
  ops.push(O.set(['tracks',t,'mute'],1),O.set(['tracks',t,'solo'],0));
  const moves = (s.automation || []).filter(l => belongs(l,t) && mixer(l));
  for (const l of moves) ops.push(O.insert(['automation'],s.automation.length,
    { ...l,id:M.newId(),target:{ ...l.target,track:n } }));
  return ops.concat(E.moveTrack(O.applyAll(s,ops),n,t+1));
}
async function print(c,a,copy) {
  const s = c.s, t = a.t ?? c.t, from = a.from ?? 1, to = a.to ?? E.songBars(s);
  if (!s.tracks[t] || from < 1 || to < from || to > E.songBars(s) ||
    (copy && s.tracks.length >= A.maxTracks()) || !A.printTake) return false;
  const last = D.history.at(-1);
  const media = await A.printTake(A.printSource(s,t), t, from, to);
  // Status updates can change the current pattern during a render.
  // Reject a new song or intervening edits, and build on the latest status.
  const now = M.song;
  if (!media || media < 1 || last !== D.history.at(-1) ||
      now.sections !== s.sections || now.bpm !== s.bpm ||
      now.tracks.length !== s.tracks.length || changed(s.tracks[t],now.tracks[t])) return false;
  return copy ? bounce(now,t,media,from) : [O.set(['tracks',t,'freeze'],{ media })];
}
C.defs('track', [
  { id:'track.freeze', label:'Freeze track', icon:'mAUDIO', args:{ t:'int?' },
    tip:'Render the instrument and effects. Keep level, pan and sends live.',
    writes:['tracks'], run:(c,a) => print(c,a,false) },
  { id:'track.unfreeze', label:'Unfreeze track', icon:'mAUDIO', args:{ t:'int?' },
    tip:'Play the original instrument and effects again.', writes:['tracks'],
    when:(c,a) => !!c.s.tracks[a.t ?? c.t]?.freeze, whyNot:'Freeze this track first.',
    run:(c,a) => [O.set(['tracks',a.t ?? c.t,'freeze'],undefined)] },
  { id:'track.bounceInPlace', label:'Bounce in place', icon:'mAUDIO',
    args:{ t:'int?', from:'int?', to:'int?' },
    tip:'Render the track or a range of bars beside it and mute the original.',
    run:(c,a) => print(c,a,true) }
]);
})();
