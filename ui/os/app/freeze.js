// The document keeps the instrument. Only the copy sent to the engine
// exchanges it for the take, so any source edit can thaw in the same step.
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, O = window.S88Ops;
const E = window.S88Edits, D = window.S88Doc;
const msg = /** @type {any} */ (window).S88L10n.t;
const live = ['level','pan','sends','sendPre','mute','solo','out','vca','lossSends'];
const outside = new Set([...live,'name','color','role','cur','freeze','midiCh','midiPort','midiOutCh']);
const mixer = l => !l.target.module && !(l.target.pad >= 0) &&
  /^(level|pan|send[A-H]?)$/.test(l.target.param);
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
function playback(tr,t,s) {
  if (!tr.freeze) {
    const to = E.playsInto(s,t);
    return to >= 0 && s.tracks[to]?.freeze ? { ...tr, mute:1 } : tr;
  }
  const patterns = lanes(tr,true).map(p => ({ name:p.name, len:p.len, notes:[], lanes:p.lanes }));
  return M.newTrack(t, { patch:neutral(), ...mixOf(tr), name:tr.name, color:tr.color, mode:4, patterns,
    div:tr.div, clock:tr.clock, shuffle:tr.shuffle, groove:tr.groove, cur:tr.cur, midiCh:0, clips:[{ media:tr.freeze.media, at:0, lock:0 }] });
}
M.playFrozen = s => {
  if (!s?.tracks?.some(tr => tr.freeze)) return s;
  return { ...s, tracks:s.tracks.map((tr,t) => playback(tr,t,s)),
    automation:(s.automation || []).filter(l => {
      const t = l.target?.track;
      return !s.tracks[t]?.freeze || !belongs(l,t) || mixer(l);
    }) };
};
// The stem tap is after the strip, before groups. Route to master (out 0)
// so PDC aligns to pdc.total, and clear track & group solos so key inputs play.
A.printSource = (s,t) => {
  const tr = s.tracks[t], tracks = s.tracks.slice();
  tracks[t] = { ...tr, freeze:undefined, mute:0, solo:0, level:100, pan:0, vca:0, out:0,
    patterns:lanes(tr,false) };
  const groups = s.groups?.map(g => g.solo ? { ...g, solo:0 } : g);
  return { ...s, tracks:tracks.map(x => x.solo ? { ...x, solo:0 } : x),
    ...(groups ? { groups } : {}),
    automation:(s.automation || []).filter(l => !belongs(l,t) || !mixer(l)) };
};
const sameRef = (a,b,ia,ib) => ia === ib || (ia >= 0 && ib >= 0 && a && b && b.tracks[ib] === a.tracks[ia]);
function sameInsert(a,b,sa,sb) {
  if (O.equal(a,b)) return true;
  if (!a || !b || a.type !== b.type) return false;
  if (!sameRef(sa,sb,a.key ?? -1,b.key ?? -1)) return false;
  return O.equal({ ...a, key:0 }, { ...b, key:0 });
}
// Another maker's plug-in is what its KEY names, wherever that track has gone.
const samePlugin = (a,b,sa,sb) => sameRef(sa,sb,a.key ?? -1,b.key ?? -1) &&
  O.equal({ ...a, key:0, latencySamples:0 },{ ...b, key:0, latencySamples:0 });
function changed(a,b,sa = null,sb = null) {
  if (a === b) return false;
  if (!a || !b) return true;
  return Object.keys({ ...a,...b }).some(k => {
    if (outside.has(k) || O.equal(a[k],b[k])) return false;
    if (k === 'patterns') return !O.equal(lanes(a,false),lanes(b,false));
    if (k === 'inserts' && Array.isArray(a[k]) && Array.isArray(b[k]) && a[k].length === b[k].length)
      return a[k].some((x,i) => !sameInsert(x,b[k][i],sa,sb));
    if (k === 'extPlugins' && a[k]?.length === b[k]?.length)
      return a[k].some((x,i) => !samePlugin(x,b[k][i],sa,sb));
    if (k === 'insert') return !sameInsert(a[k],b[k],sa,sb);
    if (k === 'wordsFrom' || k === 'playsInto') return !sameRef(sa,sb,a[k] ?? -1,b[k] ?? -1);
    return true;
  });
}
function keys(tr,s,t) {
  const list = [...(tr.inserts || []), tr.insert, ...(tr.kit || []).map(p => p.strip?.insert)];
  const inputs = (tr.patch?.n9Input || []).map(row => row[0]);
  if (tr.wordsFrom >= 0) inputs.push(tr.wordsFrom);
  const all = inputs.concat(list.concat(tr.extPlugins || []).flatMap(x => x?.key >= 0 ? [x.key] : []), E.handsOf(s,t));
  return [...new Set(all)].filter(i => i >= 0 && i < s.tracks.length);
}
/** the tracks that a track's sound is made of: itself, and all that it listens to */
A.printNeeds = (s,t) => {
  const all = new Set([t]);
  for (const i of all) for (const k of keys(s.tracks[i],s,i)) all.add(k);
  return [...all];
};
/** the tracks heard in a take made now: a frozen one among them is its own take, whatever that was made of. Not itself */
const heardIn = (s,t) => {
  const all = new Set([t]);
  for (const i of all) if (i === t || !s.tracks[i].freeze) for (const k of keys(s.tracks[i],s,i)) all.add(k);
  return [...all].slice(1);
};
// ---- other makers' plug-ins. Where one cannot be opened its take is all there is of it, so an edit does not throw that away.
const plugins = tr => (tr?.extPlugins || []).filter(p => !p.bypass);
const away = tr => plugins(tr).filter(p => !M.host?.has(p));
/** the tracks that would be silent, or not themselves, on a machine without their plug-ins; none where nothing can freeze them */
A.unfrozen = s => M.plugin && M.hosting ? s.tracks.flatMap((tr,t) =>
  plugins(tr).length && (!tr.freeze || tr.freeze.stale) && !away(tr).length ? [t] : []) : [];
function timelineOf(s,t) {
  const byId = new Map((s.scenes || []).map(sc => [sc.id,sc]));
  return (s.sections || []).map(sec => {
    const sc = byId.get(sec.scene);
    return [sec.bars, sec.repeat || 1, sec.pc?.[t] ?? -1,
      sc?.pats?.[t] ?? -1, sc?.padMute?.[t] ?? 0, sc?.prog || '', sc?.lanes || null];
  });
}
const GLOBAL = ['bpm','tempo','swell','swing','key','scale','progs','tuning','seed','micro','tables','swingDiv'];
const sourceAuto = (song,t) => (song.automation || [])
  .filter(l => belongs(l,t) && !mixer(l)).map(l => ({ ...l, id:0, target:{ ...l.target, track:0 } })); // (a copied track's have other names)
const allAuto = (song,t) => (song.automation || [])
  .filter(l => belongs(l,t)).map(l => ({ ...l, id:0, target:{ ...l.target, track:0 } }));
function priorTrack(before,s,t,media) {
  if (before.tracks.length === s.tracks.length && before.tracks[t]?.freeze?.media === media) return t;
  const hit = [];
  before.tracks.forEach((x,k) => { if (x?.freeze?.media === media) hit.push(k); });
  return hit.length === 1 ? hit[0] : (before.tracks[t]?.freeze?.media === media ? t : -1);
}
// (a take that is out of date sounds as it did)
const asHeard = tr => tr.freeze?.stale ? { ...tr, freeze:{ media:tr.freeze.media } } : tr;
function sourceChanged(before,s,t,prev = t) {
  const tr = s.tracks[t], was = before.tracks[prev];
  if (changed(was,tr,before,s) || !O.equal(sourceAuto(before,prev),sourceAuto(s,t))) return 'thaw';
  if (GLOBAL.some(k => !O.equal(before[k],s[k])) || !O.equal(timelineOf(before,prev),timelineOf(s,t))) return 'stale';
  const curDeps = heardIn(s,t), oldDeps = heardIn(before,prev);
  if (curDeps.length !== oldDeps.length) return 'stale';
  const depChanged = curDeps.some((i,idx) => {
    const j = oldDeps[idx];
    if (s.tracks[i] === before.tracks[j] && O.equal(timelineOf(before,j),timelineOf(s,i)) &&
        O.equal(allAuto(before,j),allAuto(s,i))) return false;
    return !O.equal(asHeard(before.tracks[j]),asHeard(s.tracks[i])) ||
      !O.equal(timelineOf(before,j),timelineOf(s,i)) ||
      !O.equal(allAuto(before,j),allAuto(s,i));
  });
  return depChanged ? 'stale' : '';
}
D.rules.push((before,s) => {
  if (!before) return;
  const ops = [];
  s.tracks.forEach((tr,t) => {
    const f = tr.freeze;
    if (!f) return;
    const prev = priorTrack(before,s,t,f.media);
    if (prev < 0) return;
    const state = sourceChanged(before,s,t,prev);
    if (state === 'thaw' && !plugins(tr).length) ops.push(O.set(['tracks',t,'freeze'],undefined));
    else if (state === 'thaw' && !away(tr).length) { if (f.stale !== 2) ops.push(O.set(['tracks',t,'freeze','stale'],2)); }
    else if (state && !f.stale) ops.push(O.set(['tracks',t,'freeze','stale'],1));
  });
  return ops;
});
// ---- the take of a track with plug-ins goes when they play, not when somebody would like them to: that they are listed, or were
// here last week, is no promise. The app opens them first (and keeps them for the song); until then the take is heard, and where
// they do not open it stays, which the track says (Frozen, out of date)
const chainOf = tr => JSON.stringify(plugins(tr).map(p => [p.format,p.pluginId,p.stateRef || '']));
const failed = new Map(); // a take -> the plug-ins that did not open for it: not tried again and again
const opening = new Set(); // takes whose plug-ins are being opened
/** '' once the plug-ins of the track with that take play, or why not */
async function canPlay(media) {
  for (;;) {
    const at = M.song.tracks.find(tr => tr.freeze?.media === media), chain = at && chainOf(at);
    if (!at) return ' ';
    const loads = D.loads, r = await M.host.canPlay(plugins(at));
    if (D.loads !== loads) return ' '; // (another song: whatever was wrong is not its affair)
    const now = M.song.tracks.find(tr => tr.freeze?.media === media);
    if (!now) return ' ';
    if (chainOf(now) !== chain) continue;
    if (!r?.ok) failed.set(media,chain); else failed.delete(media);
    return r?.ok ? '' : String(r?.why || ' ');
  }
}
async function thaw(media) {
  const step = D.history[D.history.length - 1];
  opening.add(media);
  let why;
  try { why = await canPlay(media); } finally { opening.delete(media); }
  const t = M.song.tracks.findIndex(tr => tr.freeze?.media === media);
  if (why || t < 0 || M.song.tracks[t].freeze.stale !== 2) return;
  if (D.future.length) return; // (somebody is going back and forth: it waits for the next edit, and nothing they could redo is lost)
  // (one step with the edit that it was for, if nothing was done since)
  const top = D.history[D.history.length - 1], from = D.history.length, op = [O.set(['tracks',t,'freeze'],undefined)];
  if (top && top === step && top.merge) { D.dispatch(op,{ label:top.label, merge:top.merge }); return; }
  if (D.dispatch(op,{ label:msg('print-thaw') }) && top && top === step) D.collapse(from - 1,top.label);
}
D.listeners.push(why => {
  if (!M.hosting || !['user','inplace','redo'].includes(why) || !M.host?.here()) return;
  for (const tr of M.song.tracks) if (tr.freeze?.stale === 2 && !opening.has(tr.freeze.media) && failed.get(tr.freeze.media) !== chainOf(tr)) void thaw(tr.freeze.media);
});
function bounce(s,t,media,from) {
  const tr = s.tracks[t], n = s.tracks.length;
  const ops = E.addTrack(s,{ patch:neutral(), ...mixOf(tr), mode:4, name:(tr.name.slice(0,17) + ' audio'),
    mute:0, clips:[{ media, at:(from-1)*16, lock:0 }] });
  if (!ops.length) return false;
  ops.push(O.set(['tracks',t,'mute'],1),O.set(['tracks',t,'solo'],0));
  const moves = (s.automation || []).filter(l => belongs(l,t) && mixer(l));
  let count = (s.automation || []).length;
  for (const l of moves) {
    if (count >= 64) break;
    ops.push(O.insert(['automation'],count++,{ ...l, id:M.newId(), target:{ ...l.target, track:n } }));
  }
  return ops.concat(E.moveTrack(O.applyAll(s,ops),n,t+1));
}
let gen = 0;
const printing = new Map(); // each track that is being rendered -> how to stop it
const whys = new Map(); // each track -> why its last came to nothing
/** why a track's last render (or the last of any) came to nothing, if there is more to say than that. Read once. */
A.printWhy = (t = [...whys.keys()].pop()) => { const said = whys.get(t) || ''; whys.delete(t); return said; };
A.isPrinting = t => printing.has(t);
const hearing = new Map();
/** who is told how far a track's render is (0..1); null: nobody any more */
A.hearPrint = (t,fn) => { if (fn) hearing.set(t,fn); else hearing.delete(t); };
/** a take that came to nothing is not kept: it would fill the room there is for them until the app is closed */
const drop = async media => {
  if (!(media >= 1) || !M.audioGc || !M.refreshTakes) return;
  await M.refreshTakes();
  await M.audioGc(M.takes.map(x => x.id).filter(id => id !== media));
  await M.refreshTakes();
};
D.listeners.push((why,ops) => {
  if (why === 'load' || ops.some(x => !x.path.length || (x.path.length === 1 && x.path[0] === 'tracks'))) ++gen;
});
async function print(c,a,copy) {
  let s = c.s;
  const t = a.t ?? c.t, from = a.from ?? 1, to = a.to ?? E.songBars(s);
  if (!s.tracks[t] || from < 1 || to < from || to > E.songBars(s) ||
    (copy && s.tracks.length >= A.maxTracks()) || !A.printTake || printing.has(t)) return false;
  const no = why => { whys.delete(t); if (why) whys.set(t,why); return false; };
  no('');
  const lost = A.printNeeds(s,t).flatMap(i => i !== t && s.tracks[i].freeze ? [] : away(s.tracks[i]));
  if (lost.length) return no(msg('print-plugin-away',{ plugin:lost[0].name || lost[0].pluginId }));
  const startGen = gen, stop = new AbortController();
  printing.set(t,stop);
  let media;
  try {
    // a knob turned in a plug-in's window just now is not in the song yet: that comes first
    if (A.printNeeds(s,t).some(i => !s.tracks[i].freeze && plugins(s.tracks[i]).length)) {
      const why = await M.host.settle();
      if (why || gen !== startGen) return no(why);
      s = M.song;
    }
    media = await A.printTake(A.printSource(s,t), t, from, to,
      { signal:stop.signal, progress:p => hearing.get(t)?.(p) });
  }
  catch (e) { return no(String(e?.message || '')); }
  finally { printing.delete(t); }
  // Reject a new song, track-list change, or any edit to this track's source.
  const now = M.song;
  if (stop.signal.aborted || !media || media < 1 || gen !== startGen || now.tracks.length !== s.tracks.length ||
      (copy && now.tracks.length >= A.maxTracks()) || sourceChanged(s,now,t)) {
    await drop(media);
    return no(stop.signal.aborted ? msg('print-stopped') : '');
  }
  return copy ? bounce(now,t,media,from) : [O.set(['tracks',t,'freeze'],{ media })];
}
C.defs('track', [
  { id:'track.freeze', label:'Freeze track', icon:'mAUDIO', args:{ t:'int?' },
    tip:'Render the instrument and effects. Keep level, pan and sends live.',
    writes:['tracks'], run:(c,a) => print(c,a,false) },
  { id:'track.unfreeze', label:'Unfreeze track', icon:'mAUDIO', args:{ t:'int?' },
    tip:'Play the original instrument and effects again.', writes:['tracks'],
    when:(c,a) => !!c.s.tracks[a.t ?? c.t]?.freeze, whyNot:'Freeze this track first.',
    run:(c,a) => {
      const t = a.t ?? c.t, tr = c.s.tracks[t], lost = away(tr), media = tr.freeze.media;
      const stays = why => { window.S88Host?.say(msg('print-take-stays',{ why })); return false; };
      if (lost.length) return stays(msg('plugins-not-here',{ plugin:lost[0].name || lost[0].pluginId, more:lost.length - 1 })); // (its take is all there is of it here)
      if (!plugins(tr).length) return [O.set(['tracks',t,'freeze'],undefined)];
      return canPlay(media).then(why => {
        const now = M.song.tracks.findIndex(x => x.freeze?.media === media);
        return why || now < 0 ? why.trim() ? stays(why) : false : [O.set(['tracks',now,'freeze'],undefined)];
      });
    } },
  { id:'track.freezeStop', label:'Stop rendering', icon:'stop', args:{ t:'int?' },
    tip:'Give up the freeze or the bounce under way.', gen:() => null, walk:'a render under way, on a page',
    when:(c,a) => printing.has(a.t ?? c.t), whyNot:'Nothing is being rendered.',
    run:(c,a) => { printing.get(a.t ?? c.t)?.abort(); } },
  { id:'track.bounceInPlace', label:'Bounce in place', icon:'mAUDIO',
    args:{ t:'int?', from:'int?', to:'int?' },
    tip:'Render the track or a range of bars beside it and mute the original.',
    run:(c,a) => print(c,a,true) }
]);
})();
