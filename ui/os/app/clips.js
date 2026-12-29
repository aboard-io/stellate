// STELLATE 88 core: the clips of an AUDIO track (docs/machine/recording.md 44.9 to 44.11): each edit of one as a command, no
// drawing. The arithmetic is ui/os/doc/clips.js. k is the clip's place on the track in front (none given: the one chosen), at a
// place on the song in sixteenths from its start. A clip a comp plays is the comp's: its lanes choose what it is, or it is flattened.
// was: a drag gives the clip as it was when it began, so that a trim in and out again loses nothing.
(function () {
'use strict';
const Host = window.S88Host, M = window.S88, U = window.S88State.U, C = window.S88C, O = window.S88Ops, A = window.S88App, K = window.S88Clips, clamp = Host.clamp;
const MOST = 256;
const st = () => { if (!U.audio) U.audio = { clip: 0, sel: null, fx: 0, gain: -6, in: 2, out: 0, count: 1 }; return U.audio; };
const take = (/** @type {number} */ id) => (M.takes || []).find(t => t.id === id);
/** the takes as the arithmetic asks for them */
const T = { rate: (/** @type {number} */ id) => { const t = take(id); return (t && t.rate) || 48000; }, len: (/** @type {number} */ id) => { const t = take(id); return t ? t.frames : 0; } };
/** @type {Song | null} */ let clockOf = null; /** @type {any} */ let clockNow = null;
const clock = (/** @type {Song} */ s) => { if (clockOf !== s) { clockOf = s; clockNow = K.clock(s, M.tempoMap ? M.tempoMap(s) : null); } return clockNow; };
/** @type {(c: CommandCtx) => any[]} */ const clips = c => (c.tr.mode === 4 ? c.tr.clips || [] : []);
/** @type {(c: CommandCtx) => any[]} */ const comps = c => /** @type {any} */ (c.tr).comps || [];
/** @type {(c: CommandCtx, a: CommandArgs) => number} */ const kOf = (c, a) => (a.k == null ? st().clip : a.k);
/** @type {(c: CommandCtx, a: CommandArgs) => any} */ const clipAt = (c, a) => clips(c)[kOf(c, a)];
const by = (/** @type {any} */ a, /** @type {any} */ b) => a.at - b.at || 0;
/** the track's clips replaced, in their order on the song, and the one in hand after @param {CommandCtx} c @param {any[]} list @param {any} [pick] @param {Op[]} [more] @returns {Op[]} */
const put = (c, list, pick, more = []) => {
  if (list.length > MOST) { Host.say('A track has ' + MOST + ' clips at most'); return []; }
  const l = list.slice().sort(by);
  // (a song is as long as its sections: one put past the end is given some, and they go when it does)
  const ops = window.S88Cells.fitted(c.s, more.concat([O.set(['tracks', c.t, 'clips'], l)]), Host.say);
  if (ops.length) { st().clip = pick ? l.indexOf(pick) : -1; st().sel = null; }
  return ops;
};
/** one clip made into another @param {CommandCtx} c @param {CommandArgs} a @param {any} n @returns {Op[]} */
const change = (c, a, n) => { const l = clips(c).slice(), k = kOf(c, a); if (!n || O.equal(l[k], n)) return []; l[k] = n; return put(c, l, n); };
const from = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => a.was || clipAt(c, a);
const free = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const x = clipAt(c, a); return !!x && !x.comp; }, known = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => free(c, a) && !!take(clipAt(c, a).media);
const WHY = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const x = clipAt(c, a); return c.tr.mode !== 4 ? 'Make this an AUDIO track first' : !x ? 'Select a clip first' : x.comp ? 'This part belongs to a comp. Choose its parts in the lanes, or flatten the comp' : 'This recording is not here'; };
const one = { k: 'int?' }, gen = () => ({}), needs = (/** @type {CommandCtx} */ c) => (c.tr.mode !== 4 ? /** @type {[string, CommandArgs]} */ (['track.mode', { v: 3 }]) : clips(c).length ? null : /** @type {[string, CommandArgs]} */ (['audio.import', {}]));
const base = { writes: ['tracks.*.clips', 'scenes', 'sections'], needs, whyNot: WHY, gen };
/** the settings of a clip that clip.set takes: their range, or how they are kept @type {Record<string, [number, number] | 'text' | 'word' | 'list'>} */
const SETTINGS = { name: 'text', gain: [-60, 24], pitch: [-48, 48], formantKeep: [0, 1], formant: [-12, 12], loopXfade: [0, 48000], loops: [1, 64], fadeIn: [0, 1e9], fadeOut: [0, 1e9], curve: [0, 2], mode: 'word', grain: [10, 500], flux: [0, 100], lock: [0, 1], bpm: [M.BPM_MIN, M.BPM_MAX], mute: [0, 1], rev: [0, 1], col: [0, 7], hits: 'list' };
A.CLIP_SETTINGS = SETTINGS;
/** @param {any} clip @param {Record<string, any>} set @param {boolean} real its recording is here, so its length is known */
const settled = (clip, set, real) => {
  const o = { ...clip };
  for (const k in set) { const r = SETTINGS[k]; if (!r) throw new Error('a clip has no ' + k); o[k] = Array.isArray(r) ? clamp(Number(set[k]) || 0, r[0], r[1]) : r === 'text' ? String(set[k]).slice(0, 40) : set[k]; }
  if (real && ('loops' in set || 'fadeIn' in set || 'fadeOut' in set)) {
    const g = K.geo(o, T, clock(M.song));
    const first = 'fadeIn' in set && !('fadeOut' in set) ? 'fadeOut' : 'fadeIn';
    return K.fades(o, g.len * g.loops, first);
  }
  return K.tidy(o);
};
/** @type {(c: CommandCtx, a: CommandArgs) => any} */ const compAt = (c, a) => comps(c).find(x => x.id === a.id);
/** a comp changed, and the clips it plays made again @param {CommandCtx} c @param {any} n @param {number} [solo] */
const putComp = (c, n, solo) => {
  const l = comps(c).slice(), k = l.findIndex(x => x.id === n.id); if (k < 0) l.push(n); else l[k] = n;
  const list = clips(c).filter(x => x.comp !== n.id).concat(K.compClips(n, T, clock(c.s), solo)), was = clips(c)[st().clip];
  return put(c, list, was && !was.comp ? was : null, [O.set(['tracks', c.t, 'comps'], l)]);
};
const compWhy = 'There is no comp here. Select a recording made round a loop, and make one', compNeeds = () => /** @type {[string, CommandArgs]} */ (['comp.make', {}]);
const comped = { writes: ['tracks.*.clips', 'tracks.*.comps', 'scenes', 'sections'], whyNot: compWhy, needs: compNeeds, when: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !!compAt(c, a), gen: (/** @type {CommandCtx} */ c) => comps(c).length ? { id: comps(c)[0].id } : null };

/** @param {CommandCtx} c @param {CommandArgs} a */
function crossfade(c,a) {
      const x = clipAt(c, a), l = clips(c), ck = clock(c.s), end = (/** @type {any} */ y) => K.geo(y, T, ck).end, near = l.filter(y => y !== x && take(y.media) && !y.comp);
      let p = x, q = near.filter(y => y.at > x.at && y.at <= end(x) + 0.05).sort(by)[0];
      if (!q) { p = near.filter(y => y.at < x.at && end(y) >= x.at - 0.05).sort((m, n) => n.at - m.at)[0]; q = x; }
      const r = p && q && K.crossfade(p, q, a.ms || 20, T, ck);
  return r ? {p,q,r,x,l} : null;
}
/** @param {CommandCtx} c @param {CommandArgs} a */
function issue(c,a) {
  if (!free(c,a)) return WHY(c,a);
  const set = a.set;
  if (!set || !Object.keys(set).length) return 'Choose a clip setting';
  for (const k of Object.keys(set)) {
    if (!Object.hasOwn(SETTINGS,k)) return 'A clip has no setting called ' + k;
    if (Array.isArray(SETTINGS[k]) && !Number.isFinite(set[k])) return k + ' takes a number';
  }
  if (set.mode && !['BEATS','TEXTURE','TONES','FULL','REPITCH'].includes(set.mode)) return 'Choose BEATS, TEXTURE, TONES, FULL or REPITCH';
  if ((set.formantKeep || set.formant) && (set.mode || clipAt(c,a).mode || 'FULL') !== 'FULL') return 'Choose FULL for formants';
  if (set.hits && !Array.isArray(set.hits)) return 'Give the attacks as a list of frames';
  return '';
}
/** @param {CommandCtx} c @param {CommandArgs} a */
function splitIssue(c,a) {
  if (!known(c,a)) return WHY(c,a);
  const n = K.split(clipAt(c,a),a.at,T,clock(c.s)).length;
  if (n < 2) return 'Cut inside the clip';
  return clips(c).length+n-1 > MOST ? 'Make space for the split clips' : '';
}
/** @type {CommandSpec[]} */
const edits = [
  { ...base, id: 'clip.add', args: { clip: 'obj' }, needs: c => (c.tr.mode !== 4 ? ['track.mode', { v: 3 }] : null), label: 'ADD AUDIO', icon: 'plus', when: (c, a) => c.tr.mode === 4 && !!a.clip && clips(c).length < MOST, whyNot: c => c.tr.mode !== 4 ? 'Make this an AUDIO track first' : 'A track has ' + MOST + ' clips at most', tip: 'Put a clip of a recording on the track: its take (media), and where it starts (at, in sixteenths)',
    gen: c => { const t = (M.takes || []).find(x => x.kind === 'AUDIO'); return c.tr.mode === 4 && t ? { clip: { media: t.id, at: 0, lock: 0, bpm: c.s.bpm || 120 } } : null; }, run: (c, a) => { const n = K.tidy({ at: 0, ...a.clip }); return put(c, clips(c).concat([n]), n); } },
  { ...base, id: 'clip.move', args: { ...one, at: 'num', was: 'obj?' }, label: 'MOVE CLIP', icon: 'hand', when: free, tip: 'Put a clip somewhere else on the song, in sixteenths from its start', gen: (c, r) => ({ at: Math.floor(r() * 64) }), run: (c, a) => change(c, a, K.move(from(c, a), a.at)) },
  { ...base, id: 'clip.trim', args: { ...one, start: 'num?', end: 'num?', was: 'obj?' }, label: 'TRIM CLIP', icon: 'ruler', when: known, tip: 'Move the start or the end of a clip to a place on the song. What it plays stays where it is', gen: c => { const x = clips(c)[st().clip]; return x ? { start: x.at + 1 } : {}; },
    run: (c, a) => { let n = from(c, a); if (a.start != null) n = K.trimStart(n, a.start, T, clock(c.s)); if (a.end != null) n = K.trimEnd(n, a.end, T, clock(c.s)); return change(c, a, n); } },
  { ...base, id: 'clip.slip', args: { ...one, by: 'num', was: 'obj?' }, label: 'SLIP CLIP', icon: 'slide', when: known, tip: 'Move the recording under a clip that stays where it is, in frames', gen: (c, r) => ({ by: Math.floor(r() * 2000) }), run: (c, a) => change(c, a, K.slip(from(c, a), a.by, T, clock(c.s))) },
  { ...base, id: 'clip.split', args: { ...one, at: 'num' }, label: 'SPLIT CLIP', icon: 'del', when: (c,a) => !splitIssue(c,a), whyNot: splitIssue, tip: 'Cut a clip in two at a place on the song', gen: c => { const x = clips(c)[st().clip]; return { at: x ? x.at + 1 : 1 }; },
    run: (c, a) => { const x = clipAt(c, a), l = K.split(x, a.at, T, clock(c.s)); return put(c, clips(c).filter(y => y !== x).concat(l), l.find((/** @type {any} */ y) => y.at >= a.at - 1e-6) || l[l.length - 1]); } },
  { ...base, id: 'clip.duplicate', args: { ...one, grid: 'num?' }, label: 'DUPLICATE CLIP', icon: 'dup', when: (c,a) => free(c,a) && clips(c).length < MOST, whyNot: (c,a) => free(c,a) ? 'A track holds 256 clips' : WHY(c,a), tip: 'The same clip again, after this one, on the grid if one is given', run: (c, a) => { const x = clipAt(c, a), end = take(x.media) ? K.geo(x, T, clock(c.s)).end : x.at + 16, n = { ...x, at: a.grid ? Math.ceil((end - 1e-6) / a.grid) * a.grid : end }; return put(c, clips(c).concat([n]), n); } },
  { ...base, id: 'clip.remove', args: one, label: 'DELETE CLIP', short: 'REMOVE', icon: 'trash', when: free, tip: 'Take a clip off the track. Its recording stays, for Undo', run: (c, a) => put(c, clips(c).filter((_, i) => i !== kOf(c, a))) },
  { ...base, id: 'clip.reverse', args: one, label: 'REVERSE CLIP', icon: 'flip', when: free, on: (c, a) => !!(clipAt(c, a) || {}).rev, tip: 'Play a clip backwards. The recording is not changed', run: (c, a) => { const x = clipAt(c, a); return change(c, a, { ...x, rev: x.rev ? 0 : 1 }); } },
  { ...base, id: 'clip.speed', args: { ...one, value: 'num' }, label: 'CLIP SPEED', icon: 'studioTape', when: (c, a) => {
      if (!known(c, a)) return false;
      const x = clipAt(c, a);
      return a.value == null || a.value >= 1 / 16 && a.value <= 16
        && K.atSpeed(x, a.value, T, clock(c.s)) !== x;
    },
    whyNot: (c, a) => known(c, a) ? 'That speed is outside the range for this clip' : WHY(c, a),
    tip: 'Play a clip slower or faster, as tape does: its pitch goes with it. 1 is as recorded, 0.5 half as fast and an octave down', gen: () => ({ value: 0.5 }),
    run: (c, a) => change(c, a, K.atSpeed(clipAt(c, a), clamp(a.value, 1 / 16, 16), T, clock(c.s))) },
  { ...base, id: 'clip.mute', args: one, label: 'MUTE CLIP', icon: 'mute', when: free, on: (c, a) => !!(clipAt(c, a) || {}).mute, tip: 'Silence one clip', run: (c, a) => { const x = clipAt(c, a); return change(c, a, { ...x, mute: x.mute ? 0 : 1 }); } },
  { ...base, id: 'clip.set', args: { ...one, set: 'obj' }, label: 'EDIT CLIP', noIcon: 'settings', when: (c,a) => !issue(c,a), whyNot: issue, tip: 'Settings of a clip: its name, gain (dB), pitch and formant (semitones), formantKeep, loops, loopXfade (frames), fades (frames) and their curve, its tempo (bpm) and whether it keeps to the song\'s (lock), its warp mode, grain and flux, its colour, its attacks (hits)', gen: (c, r) => ({ set: { gain: -Math.floor(r() * 12) } }),
    run: (c, a) => change(c, a, settled(clipAt(c, a), a.set, !!take(clipAt(c, a).media))) },
  { ...base, id: 'clip.crossfade', args: { ...one, ms: 'num?' }, label: 'CROSSFADE', icon: 'xfade', when: (c,a) => known(c,a) && !!crossfade(c,a), whyNot: (c,a) => known(c,a) ? 'A crossfade needs two clips that meet or overlap, with more sound past the join' : WHY(c,a), tip: 'Fade a clip into the one it meets or overlaps',
    run: (c, a) => {
      const pair = crossfade(c,a);
      if (!pair) return false;
      const {x,l,p,q,r} = pair;
      return put(c, l.map(y => (y === p ? r[0] : y === q ? r[1] : y)), x === p ? r[0] : r[1]);
    } },
  // its warp: the recording's own time against the song's
  { ...base, id: 'clip.mark', args: { ...one, frame: 'num?', at: 'num?' }, label: 'ADD MARKER', icon: 'pin', when: (c,a) => known(c,a) && !clipAt(c,a).rev && (a.frame!=null ? a.frame>=0 && a.frame<T.len(clipAt(c,a).media) : a.at>clipAt(c,a).at && a.at<K.geo(clipAt(c,a),T,clock(c.s)).end), whyNot: (c, a) => free(c, a) && clipAt(c, a).rev ? 'Markers are set with the clip forwards. Reverse it after' : known(c,a) ? 'Put the marker inside the clip' : WHY(c, a), tip: 'Pin a moment of the recording to its place on the song: a frame of it, or where it is heard (at)', gen: c => { const x = clips(c)[st().clip]; return { at: x ? x.at + 1 : 1 }; },
    run: (c, a) => { const x = clipAt(c, a), g = K.geo(x, T, clock(c.s)); let f = a.frame; if (f == null) { if (a.at == null || a.at <= x.at || a.at >= g.end) { Host.say('Put the marker inside the clip'); return []; } f = g.from + g.at(a.at) % g.len; } return change(c, a, K.addMark(x, f, T, clock(c.s))); } },
  { ...base, id: 'clip.markMove', args: { ...one, i: 'int', at: 'num', was: 'obj?' }, label: 'MOVE MARKER', icon: 'hand', when: (c, a) => known(c, a) && !!(clipAt(c, a).marks || [])[a.i], needs: () => ['clip.mark', { at: 1 }], tip: 'Drag a marker: the recording stretches to meet it', gen: () => ({ i: 0, at: 2 }), run: (c, a) => change(c, a, K.moveMark(from(c, a), a.i, a.at, T, clock(c.s))) },
  { ...base, id: 'clip.unmark', args: { ...one, i: 'int?' }, label: (c, a) => a.i == null ? 'CLEAR MARKERS' : 'REMOVE MARKER', icon: 'eraser', when: (c, a) => known(c, a) && !!(clipAt(c, a).marks || []).length && (a.i == null || !!clipAt(c, a).marks[a.i]), needs: () => ['clip.mark', { at: 1 }], tip: 'Take a marker away, or all of them', run: (c, a) => { const x = clipAt(c, a); return change(c, a, a.i == null ? K.tidy({ ...x, marks: [] }) : K.dropMark(x, a.i, T, clock(c.s))); } },
  { ...base, id:'clip.detect', label:'Find attacks', icon:'ear', args:{...one,what:'str?'},
    tip:'Find attacks and steady tempo. Read here.detected for bpm, down and hits.',
    when:(c,a)=>known(c,a) && (!a.what || ['transients','beats','all'].includes(a.what)),
    whyNot:(c,a)=>known(c,a)?'Choose transients, beats or all':WHY(c,a), gen:()=>null,
    run:async(c,a)=>{
      const clip=clipAt(c,a), g=K.geo(clip,T,clock(c.s)), result=await A.listenTake(clip.media);
      if (M.song!==c.s) throw Error('The song changed while listening. Try again');
      const hits=result.hits.filter(f=>f>=g.from && f<g.from+g.len).slice(0,20000);
      A.detected={...result.tempo,hits};
      if (a.what==='beats' && !result.tempo) throw Error('No steady tempo found');
      if (!hits.length) throw Error('No attacks found in this clip');
      return change(c,a,{...clip,hits});
    } },
  { ...base, id: 'clip.fit', args: { ...one, bpm: 'num', down: 'num?', hits: 'list?' }, label: 'FIT TEMPO', icon: 'metro', when: known, tip: 'Say what tempo a recording is at, and which frame its first downbeat is: it plays at the song\'s', gen: () => ({ bpm: 100 }),
    run: (c, a) => { const x = clipAt(c, a), bpm = M.bpmIn(a.bpm), n = a.down == null ? { ...x, lock: 1, bpm, marks: [] } : K.fit(x, bpm, a.down, T, clock(c.s)); return change(c, a, K.tidy(a.hits ? { ...n, hits: a.hits } : n)); } },
  { ...base, id: 'clip.straighten', args: { ...one, grid: 'num?', amount: 'num?', hits: 'list?' }, label: 'STRAIGHTEN', icon: 'noteQuantise', when: (c,a) => known(c,a) && !clipAt(c,a).rev && !!(clipAt(c,a).hits?.length || a.hits?.length), whyNot: (c, a) => known(c,a) && !clipAt(c,a).rev ? 'Find attacks or give their frames first' : free(c, a) && clipAt(c, a).rev ? 'Straighten the clip forwards. Reverse it after' : WHY(c, a), tip: 'Move the attacks of a recording to the grid (in sixteenths), by so much of the way (0 to 100)', gen: () => ({ hits: [100, 9000, 20000] }),
    run: (c, a) => { const x = clipAt(c, a), n = K.straighten({ ...x, hits: x.hits && x.hits.length ? x.hits : a.hits || [] }, a.grid || 2, (a.amount == null ? 100 : a.amount) / 100, T, clock(c.s)); if (!n) { Host.say('There is nothing to straighten'); return []; } if (!n.mode) n.mode = 'BEATS'; return change(c, a, n); } },
  // comps: a recording made round a loop, the best of each pass
  { ...comped, id: 'comp.make', args: { k: 'int?', len: 'num?', name: 'str?' }, label: 'MAKE COMP', icon: 'layers', needs, when: (c, a) => known(c, a) && !!(clipAt(c, a).passes || []).length, whyNot: 'Select a recording made round a loop', walk: 'a loop recorded more than once round, which wants a microphone', gen: () => null, tip: 'Lay the passes of a recording made round a loop one under another, to choose the best of each',
    run: (c, a) => {
      const x = clipAt(c, a), ck = clock(c.s), len = a.len || x.looped || 16 * Math.max(1, Math.round(K.geo({ ...x, len: x.passes[0] - (x.from || 0), passes: null }, T, ck).steps / 16)), n = K.compOf(x, len, T, ck, a.name || 'Comp ' + (comps(c).length + 1));
      return put(c, clips(c).filter(y => y !== x).concat(K.compClips(n, T, ck)), null, [O.set(['tracks', c.t, 'comps'], comps(c).concat([n]))]);
    } },
  { ...comped, id: 'comp.choose', args: { id: 'str', lane: 'int', from: 'num?', to: 'num?' }, label: 'CHOOSE TAKE', icon: 'check', walk: 'a comp first (comp.make)', gen: () => null, tip: 'Play a part of the comp (sixteenths from its start) from one lane. With no part given, all of it',
    run: (c, a) => { const x = compAt(c, a); return putComp(c, a.from == null ? { ...x, parts: [{ lane: a.lane, q: 0 }] } : K.choose(x, a.lane, a.from, a.to == null ? x.len : a.to)); } },
  { ...comped, id: 'comp.set', args: { id: 'str', name: 'str?', fade: 'num?', lane: 'int?', laneName: 'str?', laneCol: 'int?' }, label: 'EDIT COMP', noIcon: 'settings', walk: 'a comp first (comp.make)', gen: () => null, tip: 'A comp\'s name and its crossfade in ms, or the name and the colour of one of its lanes',
    run: (c, a) => { const x = compAt(c, a), n = { ...x }; if (a.name != null) n.name = a.name || 'Comp'; if (a.fade != null) n.fade = clamp(a.fade, 0, 500); if (a.lane != null) n.lanes = x.lanes.map((/** @type {any} */ l, /** @type {number} */ i) => (i === a.lane ? { ...l, ...(a.laneName == null ? {} : { name: a.laneName || 'Take' }), ...(a.laneCol == null ? {} : { col: clamp(a.laneCol | 0, 0, 7) }) } : l)); return putComp(c, n); } },
  { ...comped, id: 'comp.audition', args: { id: 'str', lane: 'int?' }, label: 'HEAR A TAKE', icon: 'ear', walk: 'a comp first (comp.make)', gen: () => null, tip: 'One lane of a comp alone, or, with none given, the comp. Nothing is kept: run it with no history',
    run: (c, a, opts) => { if (opts) opts.history=false; const x = compAt(c, a), l = clips(c).filter(y => y.comp !== x.id).concat(K.compClips(x, T, clock(c.s), a.lane == null ? -1 : a.lane)).sort(by); return [O.set(['tracks', c.t, 'clips'], l)]; } },
  { ...comped, id: 'comp.remove', args: { id: 'str' }, label: 'DELETE COMP', icon: 'trash', walk: 'a comp first (comp.make)', gen: () => null, tip: 'Take a comp and what it plays off the track', run: (c, a) => put(c, clips(c).filter(y => y.comp !== a.id), null, [O.set(['tracks', c.t, 'comps'], comps(c).filter(y => y.id !== a.id))]) },
];
// Addressing a track in a script leaves the user's track in front.
C.defs('audio', edits.map(spec => {
  const {when,whyNot,run,on} = spec;
  const there = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) =>
    a.t == null ? c : {...c,t:a.t,tr:c.s.tracks[a.t]};
  /** @param {CommandCtx} c @param {CommandArgs} a */
  function refusal(c,a) {
    if (!c.tr) return 'Choose a track in this song';
    if (c.tr.freeze) return 'Unfreeze this track before editing clips';
    if (spec.id.startsWith('comp.') && a.lane != null) {
      const x=compAt(c,a);
      if (!x?.lanes[a.lane]) return 'Choose a lane in this comp';
      if (a.from!=null && (a.from<0 || (a.to??x.len)>x.len || (a.to??x.len)-a.from<.02)) return 'Choose a range inside this comp';
    }
    if (!when || when(c,a)) return '';
    return (typeof whyNot==='function' ? whyNot(c,a) : whyNot) || 'Choose a clip first';
  }
  return {...spec,args:{...spec.args,t:'int?'},
    when:(c,a)=>!refusal(there(c,a),a), whyNot:(c,a)=>refusal(there(c,a),a),
    ...(on ? {on:(/** @type {CommandCtx} */ c,/** @type {CommandArgs} */ a)=>on(there(c,a),a)} : {}),
    run:(c,a,o)=>run?.(there(c,a),a,o)};
}));
})();
