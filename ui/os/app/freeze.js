// The document keeps the instrument. Only the copy sent to the engine
// exchanges it for the take, so any source edit can thaw in the same step.
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, O = window.S88Ops;
const E = window.S88Edits, D = window.S88Doc, msg = /** @type {any} */ (window).S88L10n.t;
const live = ['level','pan','depth','sends','sendPre','mute','solo','out','vca','lossSends'];
const outside = new Set([...live,'name','color','role','cur','freeze','midiCh','midiPort','midiOutCh']);
const mixer = l => !l.target.module && !(l.target.pad >= 0) &&
  /^(level|pan|depth|send[A-H]?)$/.test(l.target.param);
const belongs = (l,t) => l.target?.track === t && !['master','bus','send'].includes(l.target.module);
A.printedLane = l => {
  const t = l.target?.track;
  return !!M.song?.tracks[t]?.freeze && belongs(l,t) && !mixer(l);
};
const mixed = l => /^(LEVEL|PAN|DEPTH|SEND [A-H])$/.test(l.dst);
const lanes = (tr,keep) => tr.patterns.map(p => ({
  ...p, lanes:(p.lanes || []).filter(l => mixed(l) === keep)
}));
const mixOf = tr => Object.fromEntries(live.filter(k => k in tr).map(k => [k,tr[k]]));
// The place on the stage is the mixer's: it stays live. Drums that stand
// apart are more than one place, and a take has only one.
const apart = (s,t) => s.tracks[t]?.mode === 3 && A.stage.drums(s,t).some(a => A.stage.stands(a,s));
/** @returns {boolean} whether its PLACE is in a take: on the stage it is not heard */
const around = (s,t) => (s.tracks[t]?.place?.render || 'OFF') !== 'OFF' && !A.stage.stands({ t },s);
// A new audio patch normally gets filter compensation. The printed
// signal has already had its trim, so disable that second adjustment.
const neutral = () => M.patch({ filter:0 });
function playback(tr,t,s) {
  if (!tr.freeze) {
    const to = E.playsInto(s,t);
    return to >= 0 && s.tracks[to]?.freeze ? { ...tr, mute:1 } : tr;
  }
  const patterns = lanes(tr,true).map(p => ({ name:p.name, len:p.len, notes:[], lanes:p.lanes }));
  return M.newTrack(t, { patch:neutral(), ...mixOf(tr), name:tr.name, color:tr.color, mode:4, patterns,
    div:tr.div, clock:tr.clock, shuffle:tr.shuffle, groove:tr.groove, cur:tr.cur, midiCh:0, clips:[{ media:tr.freeze.media, at:0, lock:0 }] });
}
A.frozenPlayback = s => {
  return { ...s, tracks:s.tracks.map((tr,t) => playback(tr,t,s)),
    automation:(s.automation || []).filter(l => {
      const t = l.target?.track;
      return !s.tracks[t]?.freeze || !belongs(l,t) || mixer(l);
    }) };
};
// Printed with no stage: its place is put to the take as that plays.
// The stem tap is after the strip, before the buses. Route to master (out 0)
// so PDC aligns to pdc.total, and clear track and bus solos so key inputs play.
A.printSource = (s,t) => {
  const tr = s.tracks[t], tracks = s.tracks.slice();
  tracks[t] = { ...tr, ...(tr.place && !around(s,t) ? { place:undefined } : {}), freeze:undefined, mute:0, solo:0, level:100, pan:0, vca:0, out:0,
    patterns:lanes(tr,false) };
  const buses = s.buses?.map(g => g.solo ? { ...g, solo:0 } : g);
  // No live return belongs to a printed source, including standing tracks.
  return { ...s, loops:undefined, loss:undefined, stage:undefined, tracks:tracks.map(x => x.solo ? { ...x, solo:0 } : x),
    ...(buses ? { buses } : {}),
    automation:(s.automation || []).filter(l => !belongs(l,t) || !mixer(l)) };
};
const sameRef = (a,b,ia,ib) => ia === ib || (ia >= 0 && ib >= 0 && a && b && b.tracks[ib] === a.tracks[ia]);
function sameInsert(a,b,sa,sb) {
  if (O.equal(a,b)) return true;
  if (!a || !b || a.type !== b.type) return false;
  if (!sameRef(sa,sb,a.key ?? -1,b.key ?? -1)) return false;
  return O.equal({ ...a, key:0 }, { ...b, key:0 });
}
function changed(a,b,sa = null,sb = null) {
  if (a === b) return false;
  if (!a || !b) return true;
  return Object.keys({ ...a,...b }).some(k => {
    if (outside.has(k) || O.equal(a[k],b[k])) return false;
    if (k === 'patterns') return !O.equal(lanes(a,false),lanes(b,false));
    if (k === 'inserts' && Array.isArray(a[k]) && Array.isArray(b[k]) && a[k].length === b[k].length)
      return a[k].some((x,i) => !sameInsert(x,b[k][i],sa,sb));
    if (k === 'insert') return !sameInsert(a[k],b[k],sa,sb);
    if (k === 'wordsFrom' || k === 'playsInto') return !sameRef(sa,sb,a[k] ?? -1,b[k] ?? -1);
    return true;
  });
}
function keys(tr,s,t) {
  const list = [...(tr.inserts || []), ...[tr,...(tr.sounds || [])].flatMap(sound => (sound.kit || []).flatMap(p => p?.strip?.inserts || []))];
  const inputs = (tr.patch?.n9Input || []).map(row => row[0]);
  if (tr.wordsFrom >= 0) inputs.push(tr.wordsFrom);
  const all = inputs.concat(list.flatMap(x => x?.key >= 0 ? [x.key] : []), E.handsOf(s,t));
  return [...new Set(all)].filter(i => i >= 0 && i < s.tracks.length);
}
function timelineOf(s,t) {
  const byId = new Map((s.scenes || []).map(sc => [sc.id,sc]));
  return (s.sections || []).map(sec => {
    const sc = byId.get(sec.scene);
    return [sec.bars, sec.repeat || 1, sec.pc?.[t] ?? -1,
      sc?.pats?.[t] ?? -1, sc?.padMute?.[t] ?? 0, sc?.prog || '', sc?.lanes || null];
  });
}
const GLOBAL = ['bpm','tempo','swell','swing','key','scale','progs','tuning','ref','seed','micro','tables','swingDiv'];
const sourceAuto = (song,t) => (song.automation || [])
  .filter(l => belongs(l,t) && !mixer(l)).map(l => ({ ...l, target:{ ...l.target, track:0 } }));
const allAuto = (song,t) => (song.automation || [])
  .filter(l => belongs(l,t)).map(l => ({ ...l, target:{ ...l.target, track:0 } }));
function priorTrack(before,s,t,media) {
  if (before.tracks.length === s.tracks.length && before.tracks[t]?.freeze?.media === media) return t;
  const hit = [];
  before.tracks.forEach((x,k) => { if (x?.freeze?.media === media) hit.push(k); });
  return hit.length === 1 ? hit[0] : (before.tracks[t]?.freeze?.media === media ? t : -1);
}
// A player's instrument can live on the Room track. Its speaker
// gain follows the live mixer and does not invalidate a print.
const bodies = new WeakMap();
function body(s,tr) {
  const slot = tr.host?.id === 'stand' ? tr.host.state.slot : tr.stands;
  if (!(slot >= 0)) return;
  if (!bodies.has(s)) {
    const room = s.tracks.find(x => x.host?.id === 'tabletop');
    bodies.set(s,new Map(room?.host.state.things.map(x => [x.slot,x])));
  }
  let thing = bodies.get(s).get(slot);
  if (!thing) return;
  if (thing.kind === 'speaker' || thing.kind === 'synth') {
    const { LEVEL, ...set } = thing.set || {};
    thing = { ...thing,set };
  }
  const {mics,walk,room,cloth,gestures,strings,cables} =
    s.tracks.find(x => x.host?.id === 'tabletop').host.state;
  const touches = q => q[0] === slot || q[2] === slot;
  const ties = strings?.filter(touches) || [], leads = cables?.filter(touches) || [];
  const linked = new Set([...ties,...leads].map(q => q[0] === slot ? q[2] : q[0]));
  const sources = [...linked].map(k => bodies.get(s).get(k));
  const hands = s.tracks.flatMap((x,t) => {
    if (x === tr || (x.stands !== slot &&
        !(x.host?.id === 'stand' && x.host.state.slot === slot))) return [];
    return [{patterns:x.patterns,mix:mixOf(x),timeline:timelineOf(s,t),lanes:allAuto(s,t)}];
  });
  return {thing,mics,walk,room,cloth,hands,sources,strings:ties,cables:leads,
    gestures:gestures?.filter(q => q[0] === slot || linked.has(q[0])) || []};
}
function sourceChanged(before,s,t,prev = t) {
  const tr = s.tracks[t], was = before.tracks[prev];
  if (!O.equal(body(before,was),body(s,tr))) return 'thaw';
  if (apart(s,t) && !apart(before,prev)) return 'thaw';
  if (changed(was,tr,before,s) || !O.equal(sourceAuto(before,prev),sourceAuto(s,t))) return 'thaw';
  if (GLOBAL.some(k => !O.equal(before[k],s[k])) || !O.equal(timelineOf(before,prev),timelineOf(s,t)) ||
    around(before,prev) !== around(s,t)) return 'stale';
  const curDeps = keys(tr,s,t), oldDeps = keys(was,before,prev);
  if (curDeps.length !== oldDeps.length) return 'stale';
  const depChanged = curDeps.some((i,idx) => {
    const j = oldDeps[idx];
    if (s.tracks[i] === before.tracks[j] && O.equal(timelineOf(before,j),timelineOf(s,i)) &&
        O.equal(allAuto(before,j),allAuto(s,i))) return false;
    return !O.equal(before.tracks[j],s.tracks[i]) ||
      !O.equal(timelineOf(before,j),timelineOf(s,i)) ||
      !O.equal(allAuto(before,j),allAuto(s,i));
  });
  return depChanged ? 'stale' : '';
}
A.freezeRule = (before,s) => {
  const ops = [];
  s.tracks.forEach((tr,t) => {
    const f = tr.freeze;
    if (!f) return;
    const prev = priorTrack(before,s,t,f.media);
    if (prev < 0) return;
    const state = sourceChanged(before,s,t,prev);
    if (state === 'thaw') ops.push(O.set(['tracks',t,'freeze'],undefined));
    else if (state === 'stale' && !f.stale) ops.push(O.set(['tracks',t,'freeze','stale'],1));
  });
  return ops;
};
let gen = 0;

D.listeners.push((why,ops) => {
  if (why === 'load' || ops.some(x => !x.path.length || (x.path.length === 1 && x.path[0] === 'tracks'))) ++gen;
});
const whyNot = (c,a) => {
  const t = a.t ?? c.t, to = E.playsInto(c.s,t);
  if (to < 0) return apart(c.s,t) ? msg('print-drums-apart',{ name:c.s.tracks[t].name }) : '';
  return msg('print-plays-into',{ name:c.s.tracks[t].name, to:c.s.tracks[to].name });
};
A.printRules = { keys, whyNot, sourceChanged, mixOf, mixer, belongs, lanes, generation:() => gen };
})();
