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
// Follow the operation through grouping, undo and redo. An index alone
// cannot identify a clip after a cut or a move across another clip.
const picks = new WeakMap();
window.S88Doc.listeners.push((why,applied,recorded)=>{
  const undo=why==='undo', replay=undo||why==='redo', ops=replay?recorded:applied;
  for(let k=0;k<ops.length;k++) {
    const i=undo?ops.length-1-k:k, entry=picks.get(ops[i]);
    if(!entry) continue;
    if(!replay && recorded[i]) {
      window.S88Doc.noted.add(recorded[i]);
      picks.set(recorded[i],entry);
    }
    st().clip=undo?entry.before:entry.after;
    st().sel=null;
  }
});
/** the track's clips replaced, in their order on the song, and the one in hand after @param {CommandCtx} c @param {any[]} list @param {any} [pick] @param {Op[]} [more] @returns {Op[]} */
const put = (c, list, pick, more = []) => {
  if (list.length > MOST) { Host.say('A track has ' + MOST + ' clips at most'); return []; }
  const l = list.slice().sort(by);
  // (a song is as long as its sections: one put past the end is given some, and they go when it does)
  const ops = window.S88Cells.fitted(c.s, more.concat([O.set(['tracks', c.t, 'clips'], l)]), Host.say);
  const op=ops.find(o=>o.path[0]==='tracks' && o.path[1]===c.t && o.path[2]==='clips');
  if(op) picks.set(op,{before:st().clip,after:pick?l.indexOf(pick):-1});
  return ops;
};
/** one clip made into another @param {CommandCtx} c @param {CommandArgs} a @param {any} n @returns {Op[]} */
const change = (c, a, n) => { const l = clips(c).slice(), k = kOf(c, a); if (!n || O.equal(l[k], n)) return []; l[k] = n; return put(c, l, n); };
const from = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => a.was || clipAt(c, a);
const free = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const x = clipAt(c, a); return !!x && !x.comp; }, known = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => free(c, a) && !!take(clipAt(c, a).media);
/** Several recordings together, for the commands that take several clips (cell.*All: arrange.js). Each is [track, bar it starts at, its
 * place on the track], the last left out where no two start together. They are told by the song as it was before any of them went */
const placeOf = (/** @type {Song} */ s, /** @type {number[]} */ [t, bar, k]) => { const l = /** @type {any} */ (s.tracks[/** @type {number} */ (t)]).clips || [], here = (/** @type {any} */ x) => !!x && Math.abs(x.at / 16 - Number(bar)) < 0.001; return k != null && here(l[k]) ? k : l.findIndex(here); };
A.recordings = {
  /** is a track one of recordings */
  on: s => s?.mode === 4,
  why: (s, q, copy = false) => { const x = /** @type {any} */ (s.tracks[q[0]]).clips?.[placeOf(s, q)]; return !x ? `No clip at [${q[0]}, ${q[1]}]` : x.comp && !copy ? 'This part belongs to a comp. Choose its parts in the lanes, or flatten the comp' : ''; },
  kept: (s, q) => { const x = /** @type {any} */ (s.tracks[q[0]]).clips[placeOf(s, q)], end = take(x.media) ? K.geo(x, T, clock(s)).end : x.at + 16; return { clip: O.clone(x), bars: (end - x.at) / 16, song: window.S88Doc.loads }; },
  /** their tracks with LIST off them, and MORE, { t, clip, at: a bar }, on them */
  put: (s, list, more = []) => {
    const ops = /** @type {Op[]} */ ([]);
    for (const t of new Set([...list.map(q => q[0]), ...more.map(x => x.t)])) {
      const off = new Set(list.filter(q => q[0] === t).map(q => placeOf(s, q))), l = (/** @type {any} */ (s.tracks[t]).clips || []).filter((/** @type {any} */ _, /** @type {number} */ i) => !off.has(i));
      for (const x of more) if (x.t === t) { const n = K.tidy({ ...x.clip, at: Math.max(0, x.at * 16) }); delete n.comp; l.push(n); }
      if (l.length > MOST) return { why: 'A track has ' + MOST + ' clips at most' };
      ops.push(O.set(['tracks', t, 'clips'], l.sort(by)));
    }
    return { ops: ops.length ? window.S88Cells.fitted(s, ops, Host.say) : [] };
  }
};
const WHY = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const x = clipAt(c, a); return c.tr.mode !== 4 ? 'Make this an AUDIO track first' : !x ? 'Select a clip first' : x.comp ? 'This part belongs to a comp. Choose its parts in the lanes, or flatten the comp' : 'This recording is not here'; };
const one = { k: 'int?' }, gen = () => ({}), needs = (/** @type {CommandCtx} */ c) => (c.tr.mode !== 4 ? /** @type {[string, CommandArgs]} */ (['track.mode', { v: 3 }]) : clips(c).length ? null : /** @type {[string, CommandArgs]} */ (['audio.import', {}]));
const base = { writes: ['tracks.*.clips', 'scenes', 'sections'], needs, whyNot: WHY, gen };
/** the settings of a clip that clip.set takes: their range, or how they are kept @type {Record<string, [number, number] | 'text' | 'word' | 'list'>} */
const SETTINGS = { curveIn:[-1,1], curveOut:[-1,1], name: 'text', gain: [-60, 24], pitch: [-48, 48], formantKeep: [0, 1], formant: [-12, 12], loopXfade: [0, 48000], loops: [1, 64], fadeIn: [0, 1e9], fadeOut: [0, 1e9], curve: [0, 2], mode: 'word', grain: [10, 500], flux: [0, 100], lock: [0, 1], bpm: [M.BPM_MIN, M.BPM_MAX], mute: [0, 1], rev: [0, 1], col: [0, 7], hits: 'list' };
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
  return put(c, list, was && was.comp !== n.id ? was : list.find(x => x.comp === n.id), [O.set(['tracks', c.t, 'comps'], l)]);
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
/** @param {CommandCtx} c @param {CommandArgs} a */
const pasteIssue = (c, a) => !A.clipKept ? 'Copy a clip first' : !A.clipKept.clip ? 'Notes were copied. Paste them on a track of notes' : c.tr.mode !== 4 ? 'Make this an AUDIO track first'
  : a.at < 0 ? 'There is no bar before the first' : clips(c).length >= MOST ? 'A track has ' + MOST + ' clips at most' : '';
/** @type {CommandSpec[]} */
const edits = [
  { ...base, id: 'clip.add', args: { clip: 'obj' }, needs: c => (c.tr.mode !== 4 ? ['track.mode', { v: 3 }] : null), label: 'ADD AUDIO', icon: 'plus', when: (c, a) => c.tr.mode === 4 && !!a.clip && clips(c).length < MOST, whyNot: c => c.tr.mode !== 4 ? 'Make this an AUDIO track first' : 'A track has ' + MOST + ' clips at most', tip: 'Put a clip of a recording on the track: its take (media), and where it starts (at, in sixteenths)',
    gen: c => { const t = (M.takes || []).find(x => x.kind === 'AUDIO'); return c.tr.mode === 4 && t ? { clip: { media: t.id, at: 0, lock: 0, bpm: c.s.bpm || 120 } } : null; }, run: (c, a) => { const n = K.tidy({ at: 0, ...a.clip }); delete n.comp; return put(c, clips(c).concat([n]), n); } },
  { id: 'clip.copy', args: one, needs, gen, label: 'COPY CLIP', icon: 'dup', whyNot: WHY, when: (c, a) => !!clipAt(c, a), tip: 'Keep this recording, to be pasted on any track of recordings',
    run: (c, a) => { const x = clipAt(c, a), end = take(x.media) ? K.geo(x, T, clock(c.s)).end : x.at + 16; A.clipKept = { clip: O.clone(x), bars: (end - x.at) / 16, song: window.S88Doc.loads }; } },
  { ...base, id: 'clip.paste', args: { at: 'num' }, label: 'PASTE CLIP', icon: 'dup', when: (c, a) => !pasteIssue(c, a), whyNot: pasteIssue, tip: 'The recording that was copied, put down at a bar of this track', needs: c => c.tr.mode !== 4 ? ['track.mode', { v: 3 }] : ['clip.copy', {}], gen: (_c, r) => ({ at: Math.floor(r() * 8) }),
    run: (c, a) => { const n = K.tidy({ ...A.clipKept.clip, at: a.at * 16 }); delete n.comp; return put(c, clips(c).concat([n]), n); } },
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
  { ...base, id: 'clip.media', args: { ...one, media: 'int', name: 'str?' }, label: 'ANOTHER RECORDING IN ITS PLACE', icon: 'swap', when: (c, a) => free(c, a) && !!take(a.media), whyNot: (c, a) => free(c, a) ? 'There is no such recording. Bring one in first' : WHY(c, a), tip: 'The clip plays another recording of this song, from its start to its end, with its place, loudness and pitch as they are',
    gen: c => { const x = clipAt(c, {}); return x ? { media: x.media } : null; }, examples: [{ say: 'Play recording 2 in the place of the first clip', args: { k: 0, media: 2 } }],
    run: (c, a) => { const { off, len, hits, ...kept } = clipAt(c, a); void off; void len; void hits; return change(c, a, K.tidy({ ...kept, media: a.media, ...(a.name ? { name: a.name.slice(0, 40) } : {}) })); } },
  { ...base, id: 'clip.crossfade', args: { ...one, ms: 'num?' }, label: 'CROSSFADE', icon: 'xfade', when: (c,a) => known(c,a) && !!crossfade(c,a), whyNot: (c,a) => known(c,a) ? 'A crossfade needs two clips that meet or overlap, with more sound past the join' : WHY(c,a), tip: 'Fade a clip into the one it meets or overlaps',
    run: (c, a) => {
      const pair = crossfade(c,a);
      if (!pair) return false;
      const {x,l,p,q,r} = pair;
      return put(c, l.map(y => (y === p ? r[0] : y === q ? r[1] : y)), x === p ? r[0] : r[1]);
    } },
  // its warp: the recording's own time against the song's
  { ...base, id: 'clip.mark', args: { ...one, frame: 'num?', at: 'num?', anchor: 'bool?' }, label: 'ADD MARKER', icon: 'pin', when: (c,a) => known(c,a) && !clipAt(c,a).rev && (a.frame!=null ? a.frame>=0 && a.frame<T.len(clipAt(c,a).media) : a.at>clipAt(c,a).at && a.at<K.geo(clipAt(c,a),T,clock(c.s)).end), whyNot: (c, a) => free(c, a) && clipAt(c, a).rev ? 'Markers are set with the clip forwards. Reverse it after' : known(c,a) ? 'Put the marker inside the clip' : WHY(c, a), tip: 'Pin a moment of the recording to its place on the song: a frame of it, or where it is heard (at)', gen: c => { const x = clips(c)[st().clip]; return { at: x ? x.at + 1 : 1 }; },
    run: (c, a) => { const x = clipAt(c, a), g = K.geo(x, T, clock(c.s)); let f = a.frame; if (f == null) { if (a.at == null || a.at <= x.at || a.at >= g.end) { Host.say('Put the marker inside the clip'); return []; } f = g.from + g.at(a.at) % g.len; } const ck=clock(c.s);
      if(a.anchor && !g.lock) {
        // A free take has no source tempo. Use its position on this song's
        // grid for each pin, including both edges, before enabling warp.
        const pins=[g.from,g.from+g.len];
        f=Math.round(f);
        if(f>g.from && f<g.from+g.len) pins.splice(1,0,f);
        return change(c,a,{...x,lock:1,marks:pins.map(frame=>[frame,g.place(frame-g.from)-x.at])});
      }
      const pinned=a.anchor?K.addMark(K.addMark(x,g.from,T,ck),g.from+g.len,T,ck):x;
      return change(c, a, K.addMark(pinned, f, T, ck)); } },
  { ...base, id: 'clip.markMove', args: { ...one, i: 'int', at: 'num', was: 'obj?' }, label: 'MOVE MARKER', icon: 'hand', when: (c, a) => known(c, a) && !!(clipAt(c, a).marks || [])[a.i], needs: () => ['clip.mark', { at: 1 }], tip: 'Drag a marker: the recording stretches to meet it', gen: () => ({ i: 0, at: 2 }), run: (c, a) => change(c, a, K.moveMark(from(c, a), a.i, a.at, T, clock(c.s))) },
  { ...base, id: 'clip.unmark', args: { ...one, i: 'int?' }, label: (c, a) => a.i == null ? 'CLEAR MARKERS' : 'REMOVE MARKER', icon: 'eraser', when: (c, a) => known(c, a) && !!(clipAt(c, a).marks || []).length && (a.i == null || !!clipAt(c, a).marks[a.i]), needs: () => ['clip.mark', { at: 1 }], tip: 'Take a marker away, or all of them', run: (c, a) => { const x = clipAt(c, a); return change(c, a, a.i == null ? K.tidy({ ...x, marks: [] }) : K.dropMark(x, a.i, T, clock(c.s))); } },
  { ...base, id:'clip.detect', label:'Find attacks', icon:'ear', args:{...one,what:'str?',sensitivity:'num?'},
    tip:'Find attacks and steady tempo. Read here.detected for bpm, down and hits.',
    when:(c,a)=>known(c,a) && (!a.what || ['transients','beats','all'].includes(a.what)),
    whyNot:(c,a)=>known(c,a)?'Choose transients, beats or all':WHY(c,a), gen:()=>null,
    run:async(c,a)=>{
      const clip=clipAt(c,a), g=K.geo(clip,T,clock(c.s)), result=await A.listenTake(clip.media,a.sensitivity);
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
  { ...comped, id: 'comp.make', args: { k: 'int?', len: 'num?', name: 'str?' }, label: 'MAKE COMP', icon: 'layers', needs, when: (c, a) => known(c, a) && T.len(clipAt(c,a).media)>0 && !!(clipAt(c, a).passes || []).length, whyNot: 'Select a recording made round a loop', walk: 'a loop recorded more than once round, which wants a microphone', gen: () => null, tip: 'Lay the passes of a recording made round a loop one under another, to choose the best of each',
    run: (c, a) => {
      const x = clipAt(c, a), ck = clock(c.s), len = a.len || x.looped || Math.max(1, Math.round(K.geo({ ...x, len: x.passes[0] - (x.from || 0), passes: null }, T, ck).steps)), n = K.compOf(x, len, T, ck, a.name || 'Comp ' + (comps(c).length + 1));
      const parts = K.compClips(n, T, ck);
      return put(c, clips(c).filter(y => y !== x).concat(parts), parts[0], [O.set(['tracks', c.t, 'comps'], comps(c).concat([n]))]);
    } },
  { ...comped, id: 'comp.choose', args: { id: 'str', lane: 'int', from: 'num?', to: 'num?' }, label: 'CHOOSE TAKE', icon: 'check', walk: 'a comp first (comp.make)', gen: () => null, tip: 'Play a part of the comp (sixteenths from its start) from one lane. With no part given, all of it',
    when: (c,a) => !!compAt(c,a)?.lanes[a.lane],
    run: (c, a) => { const x = compAt(c, a); return putComp(c, a.from == null ? { ...x, parts: [{ lane: a.lane, q: 0 }] } : K.choose(x, a.lane, a.from, a.to == null ? x.len : a.to)); } },
  { ...comped, id: 'comp.set', args: { id: 'str', name: 'str?', fade: 'num?', lane: 'int?', laneName: 'str?', laneCol: 'int?' }, label: 'EDIT COMP', noIcon: 'settings', walk: 'a comp first (comp.make)', gen: () => null, tip: 'A comp\'s name and its crossfade in ms, or the name and the colour of one of its lanes',
    run: (c, a) => { const x = compAt(c, a), n = { ...x }; if (a.name != null) n.name = a.name || 'Comp'; if (a.fade != null) n.fade = clamp(a.fade, 0, 500); if (a.lane != null) n.lanes = x.lanes.map((/** @type {any} */ l, /** @type {number} */ i) => (i === a.lane ? { ...l, ...(a.laneName == null ? {} : { name: a.laneName || 'Take' }), ...(a.laneCol == null ? {} : { col: clamp(a.laneCol | 0, 0, 7) }) } : l)); return putComp(c, n); } },
  { ...comped, id: 'comp.audition', args: { id: 'str', lane: 'int?' }, label: 'HEAR A TAKE', icon: 'ear', walk: 'a comp first (comp.make)', gen: () => null, tip: 'One lane of a comp alone, or, with none given, the comp. Nothing is kept: run it with no history',
    writes: [],
    run: (c, a) => {
      const {t}=c, comp=compAt(c,a), lane=a.lane;
      A.audition.hold('comp',lane==null ? null : {t,comp,lane,play(/** @type {Song} */ s) {
        const tracks=s.tracks.slice(), tr=tracks[t];
        if (!tr) return s;
        const list=(tr.clips||[]).filter(x=>x.comp!==comp.id);
        tracks[t]={...tr,clips:list.concat(K.compClips(comp,T,clock(s),lane)).sort(by)};
        return {...s,tracks};
      }});
      return true;
    } },
  { ...comped, id: 'comp.remove', args: { id: 'str' }, label: 'DELETE COMP', icon: 'trash', walk: 'a comp first (comp.make)', gen: () => null, tip: 'Take a comp and what it plays off the track', run: (c, a) => put(c, clips(c).filter(y => y.comp !== a.id), null, [O.set(['tracks', c.t, 'comps'], comps(c).filter(y => y.id !== a.id))]) },
];
// Range arguments count frames in playback order within a single pass.
// The clipboard holds a reference to a take, never a second copy of the PCM.
const ranges=['copy','cut','paste','trim','silence','reverse','ripple'];
/** @param {CommandCtx} c @param {CommandArgs} a */
function rangeIssue(c,a) {
  if(!known(c,a)) return WHY(c,a);
  const x=clipAt(c,a), g=K.geo(x,T,clock(c.s));
  if(g.loops!==1) return 'Split the loop into passes first';
  if(!ranges.includes(a.action)) return 'Choose a range edit';
  if(a.from<0 || a.from>g.len || (a.action!=='paste' && !(a.from<a.end && a.end<=g.len))) return 'Select frames inside the clip';
  if(a.action==='paste' && !(A.clipboardAudio && take(A.clipboardAudio.media))) return 'Copy some audio first';
  if(clips(c).length>254 && !['copy','trim'].includes(a.action)) return 'Make room for the split clips';
  return '';
}
/** @param {CommandCtx} c @param {CommandArgs} a */
function rangeEdit(c,a) {
  const x=clipAt(c,a), ck=clock(c.s), g=K.geo(x,T,ck);
  const left=g.place(a.from),right=a.action==='paste'?left:g.place(a.end);
  const before=a.from?K.trimEnd(x,left,T,ck):null;
  const after=right<g.end-1e-8?K.trimStart(x,right,T,ck):null;
  const others=clips(c).filter(y=>y!==x);
  if(a.action==='paste') {
    const pasted={media:A.clipboardAudio?.media ?? 0,...A.clipboardAudio,at:left};
    const shift=K.geo(pasted,T,ck).end-left;
    if(after) after.at=(after.at??0)+shift;
    for(let i=0;i<others.length;i++) if(others[i].at>=left && !others[i].comp)
      others[i]={...others[i],at:others[i].at+shift};
    return put(c,others.concat([before,pasted,after].filter(Boolean)),pasted);
  }
  const selected=K.trimEnd(K.trimStart(x,left,T,ck),right,T,ck);
  if(a.action==='trim') return change(c,a,selected);
  if(a.action==='copy'||a.action==='cut') A.clipboardAudio=selected;
  if(a.action==='copy') return true;
  if(before) before.fadeOut=0;
  if(after) after.fadeIn=0;
  if(a.action==='ripple') {
    if(after) after.at=left;
    for(let i=0;i<others.length;i++) if(others[i].at>=right && !others[i].comp)
      others[i]={...others[i],at:others[i].at-(right-left)};
  }
  const middle=a.action==='silence'?{...selected,mute:1}:a.action==='reverse'?{...selected,rev:+!x.rev}:null;
  return put(c,others.concat([before,middle,after].filter(Boolean)),middle||after||before);
}
/** @param {CommandCtx} c @param {CommandArgs} a */
function badPoints(c,a) {
  if(!known(c,a)) return WHY(c,a);
  const size=T.len(clipAt(c,a).media);
  return !Array.isArray(a.points)||a.points.length>4096||a.points.some((/** @type {unknown} */ p,/** @type {number} */ i,/** @type {number[][]} */ list)=>
    !Array.isArray(p)||p.length!==2||!Number.isInteger(p[0])||p[0]<0||p[0]>size||
    (i>0&&p[0]<=(list[i-1]?.[0]??0))||!Number.isFinite(p[1])||p[1]<-96||p[1]>24)
    ? 'Give ordered pairs of frame and gain from −96 to +24 dB':'';
}
/** @param {CommandCtx} c @param {CommandArgs} a @param {PrintTakeOptions} options */
async function renderClip(c,a,options) {
  const x=clipAt(c,a), g=K.geo(x,T,clock(c.s));
  const s={...c.s,tracks:c.s.tracks.map((tr,i)=>i===c.t?{...tr,clips:[{...x,mute:0}]}:tr)};
  const out=await A.printTake(s,c.t,1+x.at/16,g.end/16,{raw:true,tail:0,name:x.name||'Slices',...options});
  if(c.s!==M.song) throw Error('The song changed. Try again');
  return out;
}
/** @param {CommandCtx} c @param {CommandArgs} a */
async function normalize(c,a) {
  const x=clipAt(c,a), loud=a.mode==='LUFS';
  const m=await renderClip(c,a,{measure:true});
  if(!m || typeof m!=='object'||!('peak' in m)) throw Error('Could not measure this clip');
  const level=loud?m.lufsI:m.peak;
  if(!Number.isFinite(level)) throw Error(loud?'Choose at least 400 ms of sound':'There is no sound here');
  let gain=(a.target??(loud?-14:-1))-level;
  if(a.truePeak!=null) gain=Math.min(gain,a.truePeak-m.truePeak);
  gain+=x.gain||0;
  if(gain < -60 || gain > 24) throw Error('The target is outside the clip gain range');
  return change(c,a,{...x,gain});
}
const destinations=['markers','clips','kit','sampler','groove'];
/** @param {CommandCtx} c @param {CommandArgs} a */
function sliceIssue(c,a) {
  if(!known(c,a)) return WHY(c,a);
  const x=clipAt(c,a), g=K.geo(x,T,clock(c.s));
  if(x.rev || g.loops>1) return 'Consolidate the reversed or repeated clip first';
  if(!destinations.includes(a.to||'markers')) return 'Choose markers, clips, kit, sampler or groove';
  if(!['markers','transients','grid'].includes(a.by||'markers')) return 'Choose markers, transients or grid';
  if(a.grid!=null && !(a.grid>=.0625 && a.grid<=256)) return 'Choose a grid between 1/64 beat and 16 bars';
  if(a.sensitivity!=null && !(a.sensitivity>=0&&a.sensitivity<=100)) return 'Choose sensitivity from 0 to 100';
  if(a.points && (a.points.length>255 || a.points.some((/** @type {number} */ f,/** @type {number} */ i,/** @type {number[]} */ l)=>!Number.isInteger(f)||f<=g.from||f>=g.from+g.len||(i&&f<=(l[i-1]??0)))))
    return 'Give up to 255 ordered cut frames inside the clip';
  if(a.best!=null && (a.best<2||a.best>256||a.by!=='transients')) return 'Choose 2 to 256 slices by attacks';
  if(a.dest!=null) {
    const tr=c.s.tracks[a.dest];
    if(a.to!=='groove'||!tr||tr.mode===4||tr.freeze||!tr.patterns?.some((/** @type {Pattern} */ p)=>p.notes?.length))
      return 'Choose a track with editable notes';
    if(a.amount!=null && !(a.amount>=0 && a.amount<=100)) return 'Choose an amount from 0 to 100';
  }
  if(a.dest==null && ['sampler','kit','groove'].includes(a.to) && c.s.tracks.length>=A.maxTracks()) return 'Make room for another track';
  if(!a.points && (!a.by||a.by==='markers') && !x.slices?.some((/** @type {number} */ f)=>f>g.from&&f<g.from+g.len)) return 'Add a cut or find attacks first';
  return '';
}
/** @param {CommandCtx} c @param {CommandArgs} a */
async function slice(c,a) {
  const x=clipAt(c,a), ck=clock(c.s), g=K.geo(x,T,ck);
  /** @type {number[]} */
  let points=a.points||x.slices?.filter((/** @type {number} */ f)=>f>g.from&&f<g.from+g.len)||[];
  let hits=x.hits;
  if(a.by==='grid') {
    const q=a.grid??4;
    points=[];
    for(let i=1;i*q<g.steps-1e-7 && points.length<256;i++) points.push(g.from+Math.round(g.at(x.at+i*q)));
  } else if(a.by==='transients') {
    const result=await A.listenTake(x.media,a.sensitivity??50);
    if(c.s!==M.song) throw Error('The clip changed. Try again');
    hits=result.hits.filter(f=>f>=g.from&&f<g.from+g.len);
    points=hits.filter(f=>f>g.from+g.rate*.005);
    if(!points.length) throw Error('No more attacks found. Try a grid');
  }
  // Measure the attack itself, including manually placed cuts. Keep the
  // first slice and rank the other candidates, then restore playback order.
  /** @type {Float32Array | null | undefined} */
  let cached;
  let last=-1;
  /** @param {number} id @param {number} k */
  async function samples(id,k) {
    if(last!==k) {
      const library=window.S88Takes;
      if(library?.part) cached=await library.part(id,k);
      else {
        const data=await M.call('audioPcm',id,k*65536,Math.min(T.len(id),(k+1)*65536));
        cached=new Float32Array(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer);
      }
      last=k;
    }
    return cached;
  }
  /** @type {Map<number, number>} */
  const levels=new Map();
  if(a.best || a.to==='groove') {
    const candidates=[g.from,...points];
    const width=Math.round(.025*g.rate);
    for(let i=0;i<candidates.length;i++) {
      const start=candidates[i]??0, end=Math.min(start+width,candidates[i+1]??g.from+g.len);
      let peak=0;
      for(let f=start;f<end;) {
        const part=Math.floor(f/65536);
        const pair=await samples(x.media,part);
        const n=Math.min(end,65536*(part+1));
        for(;f<n;f++) {
          const at=2*(f%65536);
          peak=Math.max(peak,Math.abs(pair?.[at]??0),Math.abs(pair?.[at+1]??0));
        }
      }
      levels.set(start,peak);
    }
    if(c.s!==M.song) throw Error('The clip changed. Try again');
    if(a.best) points=points.slice().sort((p,q)=>(levels.get(q)??0)-(levels.get(p)??0)).slice(0,a.best-1).sort((p,q)=>p-q);
  }
  if(points.length>255) throw Error('Use a wider grid or lower sensitivity');
  const marked={...x,slices:points,...(hits?{hits}:{})};
  if(!a.to||a.to==='markers') return change(c,a,marked);
  const frames=[g.from,...points], ends=frames.slice(1).concat(g.from+g.len);
  const times=frames.map(f=>g.place(f-g.from));
  if(a.to==='clips') {
    if(clips(c).length+points.length>MOST) throw Error('A track holds 256 clips');
    // The analysis chooses cut positions only. Installing its hits would
    // also reset the vocoder at those positions in an unmarked clip.
    const parts=frames.map((from,i)=>K.tidy({...x,at:times[i]??0,from,len:(ends[i]??from)-from,slices:[],
      fadeIn:i?0:x.fadeIn||0,fadeOut:i===points.length?x.fadeOut||0:0}));
    return put(c,clips(c).filter(y=>y!==x).concat(parts),parts[0]);
  }
  const groove=a.to==='groove', kit=a.to==='kit';
  if(!groove && frames.length>(kit?16:32)) throw Error(kit?'Choose up to 16 pads':'Choose up to 32 keys');
  if(g.steps>256) throw Error('Choose up to 16 bars for a pattern');
  const name=(a.name||x.name||'Slices').slice(0,24);
  const peak=Math.max(1e-8,...levels.values());
  const notes=times.map((at,i)=>{
    const q=at-x.at, s=Math.min(255,Math.round(q));
    return M.note({s,o:(q-s)*100,n:groove?0:kit?i:60+i,v:groove?Math.round(20+107*(levels.get(frames[i]??0)??0)/peak):110,l:Math.max(.01,(times[i+1]??g.end)-at)});
  });
  if(groove && a.dest!=null) {
    const target=c.s.tracks[a.dest], amount=(a.amount??100)/100;
    if(!target || !amount) return [];
    // Offset is in hundredths of a destination step. Map the original
    // times before rounding, including triplet and half-step divisions.
    const size=M._internal.DIV_STEPS[target.div??1]||1;
    const period=Math.max(1,Math.round(g.steps/size));
    /** @type {Map<number, { v: number; o: number }>} */
    const slots=new Map();
    times.forEach((at,i)=>{
      const step=(at-x.at)/size, grid=Math.round(step), key=grid%period;
      const v=notes[i]?.v??100;
      const cur=slots.get(key);
      if(!cur||cur.v<v) slots.set(key,{v,o:(step-grid)*100});
    });
    // All patterns, including the ones used in several scenes, once each.
    /** @type {Op[]} */
    const ops=[];
    target.patterns.forEach((pat,i)=>{
      const changed=pat.notes.map(n=>{
        const hit=slots.get(Math.round(n.s)%period);
        if(!hit) return n;
        const o=(n.o||0)+amount*(hit.o-(n.o||0));
        return {...n,o,v:Math.round(n.v+amount*(hit.v-n.v))};
      });
      if(!O.equal(changed,pat.notes)) ops.push(O.set(['tracks',a.dest,'patterns',i,'notes'],changed));
    });
    return ops;
  }
  const patterns=[{name,len:Math.ceil(g.steps-1e-7),notes}];
  if(groove) {
    // A muted drum row can be copied to any pattern or saved as a groove.
    return window.S88Edits.addTrack(c.s,{mode:3,name,patterns,mute:1,follow:'OFF'});
  }
  const rate=Math.min(48000,M.sampleRate()||48000);
  const slices=times.map(t=>Math.round((ck.secs(t)-ck.secs(x.at))*rate));
  const out=await renderClip(c,a,{sampler:true,rate,name});
  if(!out||typeof out!=='object'||!('sample' in out)) throw Error('Could not render the slices');
  const {sample}=out;
  if(!(sample>=0)) throw Error('No room for the sample');
  const patch=(/** @type {number} */ i)=>M.patch({name:kit?'Slice '+(i+1):name,filter:0,slop:0,ops:[M.op({
    type:'SAMPLE',sample,slices,slice:kit?i:-2,keytrack:0,root:60,rrMode:0,
    env:{a:0,d:4000,s:100,r:5}
  })]});
  return window.S88Edits.addTrack(c.s,{mode:kit?3:0,name,patterns,follow:'OFF',patch:patch(0),
    ...(kit?{kit:frames.map((_,i)=>patch(i))}:{})});
}
/** @param {CommandCtx} c @param {CommandArgs} a */
function transferIssue(c,a) {
  if(!known(c,a)) return WHY(c,a);
  const dest=c.s.tracks[a.dest];
  if(!dest || dest===c.tr || dest.mode!==4 || dest.free) return 'Choose another audio track';
  if(dest.freeze) return 'Unfreeze the other track first';
  if((dest.clips?.length??0)>=MOST) return 'Make room on the other track';
  if(a.at<0) return 'Choose a place inside the song';
  return '';
}
const manual={...base,gen:()=>null};
edits.push(
  {...manual,id:'clip.transfer',label:'Move recording',icon:'hand',
    args:{...one,dest:'int',at:'num',copy:'bool?'},tip:'Move or copy this clip to another audio track at a song step.',
    when:(c,a)=>!transferIssue(c,a),whyNot:transferIssue,
    run:(c,a)=>{
      const dest=c.s.tracks[a.dest],x=clipAt(c,a);
      const added={...x,at:a.at}, next=[...dest.clips||[],added].sort(by);
      const ops=[O.set(['tracks',a.dest,'clips'],next)];
      if(!a.copy) ops.push(O.set(['tracks',c.t,'clips'],clips(c).filter(y=>y!==x)));
      return window.S88Cells.fitted(c.s,ops,Host.say);
    }},
  {...manual,id:'clip.range',label:'Edit range',icon:'vidWaves',args:{...one,action:'str',from:'int',end:'int?'},
    tip:'Edit a selection in frames from the start of the clip. Paste inserts at from.',
    when:(c,a)=>!rangeIssue(c,a),whyNot:rangeIssue,run:rangeEdit},
  {...manual,id:'clip.gainEnv',label:'Draw gain',icon:'xfade',args:{...one,points:'list'},
    tip:'Draw gain in dB between take frames. An empty list clears the line.',
    when:(c,a)=>!badPoints(c,a),whyNot:badPoints,run:(c,a)=>change(c,a,{...clipAt(c,a),gainEnv:a.points.map(p=>p.slice())})},
  {...manual,id:'clip.normalize',label:'Normalize',icon:'speaker',args:{...one,mode:'str?',target:'num?',truePeak:'num?'},
    tip:'Set clip gain for a sample peak or integrated loudness. Optionally limit true peak in dB.',
    when:(c,a)=>known(c,a)&&['peak','LUFS'].includes(a.mode??'peak')&&(a.target==null||a.target>=-60&&a.target<=0),
    whyNot:(c,a)=>known(c,a)?'Choose peak or LUFS with a target from −60 to 0':WHY(c,a),run:normalize},
  {...manual,id:'clip.slice',label:'Chop',icon:'drumKick',writes:['tracks','scenes','sections'],
    args:{...one,by:'str?',to:'str?',name:'str?',grid:'num?',points:'list?',sensitivity:'num?',best:'int?',dest:'int?',amount:'num?'},
    tip:'Chop at attacks, ordered take frames or a grid. Choose best attacks, play slices, or apply timing and accents to the notes on dest at amount percent.',
    when:(c,a)=>!sliceIssue(c,a),whyNot:sliceIssue,run:slice}
);

// Addressing a track in a script leaves the user's track in front.
C.defs('audio', edits.map(spec => {
  const {when,whyNot,run,on} = spec;
  const there = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) =>
    a.t == null ? c : {...c,t:a.t,tr:c.s.tracks[a.t]};
  /** @param {CommandCtx} c @param {CommandArgs} a */
  function refusal(c,a) {
    if (!c.tr) return 'Choose a track in this song';
    if (c.tr.freeze) return 'Unfreeze this track before editing clips';
    if (spec.id.startsWith('comp.')) {
      const x=compAt(c,a);
      if (x && (spec.id==='comp.choose' || spec.id==='comp.set' || spec.id==='comp.audition' && a.lane!=null)
          && x.lanes.some((/** @type {{media:number}} */ l)=>!T.len(l.media))) return 'This recording is not here';
      if (a.lane!=null && !x?.lanes[a.lane]) return 'Choose a lane in this comp';
      const end=a.to??x?.len;
      if (x && a.from!=null && (Math.min(a.from,end)<0 || Math.max(a.from,end)>x.len || Math.abs(end-a.from)<.02)) return 'Choose a range inside this comp';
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
