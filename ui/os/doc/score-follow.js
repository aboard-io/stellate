// A SCORE'S LINES FOLLOW ITS MUSIC. A song read from a score says, by the sixteenth, where its phrases are, who has the tune, how
// held notes swell (`play`, docs/SCORE-PLAYER.md) and where it slows (`tempo`). Whichever command moves, copies, cuts or resizes a
// section, or moves a track, the lines go with the notes, in the same step of undo. So do the lines that any song has over it
// (`automation`): a filter that opens over a verse opens over it wherever it goes. No screen. Defines window.S88ScoreFollow.
//   follow(before, ops)   the ops that put `play`, `tempo` and `automation` right after those ops, or [] (a rule of S88Doc: store.js)
//
// Each section is kept as the pieces of the old song it is made of. The ops move the pieces about, and the lines are cut and
// joined again by them. A piece with no old music (an empty section, bars added to one) holds what was in force before it.
(function (root) {
'use strict';
const X = /** @type {any} */ ({});
/** @typedef {{a: number, len: number, blank?: boolean, more?: boolean, src?: number}} Piece from a sixteenth of the old song, so long. more: what a part was made longer by; src: how much of the old song is drawn out over it */
const O = () => root.S88Ops, round = (/** @type {number} */ x) => Math.round(x * 100) / 100;
const passOf = (/** @type {any} */ s) => (s.bars || 4) * 16, longOf = (/** @type {any} */ s) => passOf(s) * (s.repeat || 1);
const total = (/** @type {Piece[]} */ l) => l.reduce((n, p) => n + p.len, 0);

/** the first `len` sixteenths of some pieces @param {Piece[]} list @param {number} len @returns {Piece[]} */
function head(list, len) {
  const out = /** @type {Piece[]} */ ([]);
  for (const p of list) { if (len <= 0) break; out.push({ ...p, len: Math.min(p.len, len) }); len -= p.len; }
  return out;
}
/** a section's pieces for its new length: what it had, once through or cut, then more of its last time through, or nothing
 *  @param {Piece[]} had @param {any} was @param {any} is @returns {Piece[]} */
function resize(had, was, is) {
  const pass = passOf(was), want = passOf(is), n = is.repeat || 1, out = /** @type {Piece[]} */ ([]);
  if (pass === want && n === (was.repeat || 1)) return had;
  for (let k = 0; k < n; ++k) {
    const from = Math.min(k, (was.repeat || 1) - 1) * pass, one = head(tail(had, from), Math.min(pass, want));
    out.push(...one); if (total(one) < want) out.push({ a: 0, len: want - total(one), blank: true, more: true });
  }
  return out;
}
/** what is left after the first `skip` sixteenths @param {Piece[]} list @param {number} skip @returns {Piece[]} */
function tail(list, skip) {
  const out = /** @type {Piece[]} */ ([]);
  for (const p of list) { if (skip >= p.len) { skip -= p.len; continue; } out.push({ ...p, a: p.a + skip, len: p.len - skip }); skip = 0; }
  return out;
}
const sceneOf = (/** @type {any} */ song, /** @type {string} */ id) => (song.scenes || []).find((/** @type {any} */ x) => x.id === id);
/** whether two scenes play the same patterns: a copy of one, or the same one */
const alike = (/** @type {any} */ x, /** @type {any} */ y) => !!x && !!y && (x === y || JSON.stringify(x.pats) === JSON.stringify(y.pats));

/** the pieces of each section after one op @param {any} song before it @param {any} next after it @param {Piece[][]} pieces @param {any} op */
function sections(song, next, pieces, op) {
  const was = song.sections, is = next.sections, k = op.path[1];
  /** a section put in, where the op does not say which one it was made of (of): the music of the nearest that plays the same, else nothing @param {any} s @param {number} near @param {Set<number>} [used] */
  const put = (s, near, used) => {
    let best = -1, cost = Infinity; const scene = sceneOf(next, s.scene);
    was.forEach((/** @type {any} */ q, /** @type {number} */ i) => {
      if (!alike(scene, sceneOf(song, q.scene) || sceneOf(next, q.scene))) return;
      const c = Math.abs(i - near) + (q.scene === s.scene ? 0 : 0.5) + (longOf(q) === longOf(s) ? 0 : 0.25) + (used && used.has(i) ? 1000 : 0);
      if (c < cost) { best = i; cost = c; }
    });
    if (best < 0) return [{ a: 0, len: longOf(s), blank: true }];
    if (used) used.add(best); return resize(pieces[best], was[best], s);
  };
  if (op.path.length === 1 && op.op === 'splice') {
    const items = (op.items || []).map((/** @type {any} */ s) => (was[op.of] ? resize(pieces[op.of], was[op.of], s) : put(s, op.at - 1))); pieces.splice(op.at, op.n | 0, ...items); return pieces;
  }
  if (op.path.length === 1 && op.op === 'move') { pieces.splice(op.to, 0, ...pieces.splice(op.at, op.n)); return pieces; }
  if (op.path.length === 1) { const used = /** @type {Set<number>} */ (new Set()); return is.map((/** @type {any} */ s, /** @type {number} */ i) => was[i] && was[i].scene === s.scene && !used.has(i) ? (used.add(i), resize(pieces[i], was[i], s)) : put(s, i, used)); }
  if (typeof k !== 'number' || !was[k] || !is[k]) return pieces;
  // (another scene of the song played here brings its own music; a new one, made for this place alone, is this music changed)
  const other = is[k].scene !== was[k].scene && was.some((/** @type {any} */ q) => q.scene === is[k].scene);
  pieces[k] = other ? put(is[k], k) : resize(pieces[k], was[k], is[k]); return pieces;
}
/** where each track came from after one op: its old place, or -1 @param {number[]} from @param {any} song @param {any} op */
function tracks(from, song, op) {
  if (op.path.length !== 1) return from;
  if (op.op === 'move') { from.splice(op.to, 0, ...from.splice(op.at, op.n)); return from; }
  const find = (/** @type {any} */ t) => song.tracks.findIndex((/** @type {any} */ q) => q.name === t.name && q.patterns.length === (t.patterns || []).length);
  if (op.op === 'splice') {
    // (a copy of a track swells as it does)
    const items = (op.items || []).map((/** @type {any} */ t) => {
      const same = (/** @type {any} */ q) => !!q && JSON.stringify(q.patterns) === JSON.stringify(t.patterns);
      const k = same(song.tracks[op.at - 1]) ? op.at - 1 : song.tracks.findIndex(same); return k < 0 ? -1 : -2 - from[k];
    });
    from.splice(op.at, op.n | 0, ...items); return from;
  }
  return op.value.map((/** @type {any} */ t, /** @type {number} */ i) => song.tracks.length === op.value.length ? from[i] : from[find(t)] ?? -1);
}

X.pieces = new WeakMap();
/** @param {any} before @param {any[]} ops @returns {any[]} */
X.follow = (before, ops) => {
  const play = before?.play?.phrases?.length ? before.play : null, lanes = (before?.automation || []).some((/** @type {any} */ l) => l?.points?.length);
  const canvas = before?.tracks?.some((/** @type {any} */ t) => t.chalk || t.stickies?.length);
  const score = before?.score && typeof before.score === 'object' ? before.score : null;
  if (!before?.tempo?.length && !play && !lanes && !canvas && !score) return [];
  const root0 = (/** @type {any} */ op) => op.path[0], mine = ops.filter(op => root0(op) === 'sections' || root0(op) === 'tracks' && op.path.length === 1);
  if (!mine.length || ops.some(op => !op.path.length || root0(op) === 'play')) return [];
  let at = 0, song = before, from = before.tracks.map((/** @type {any} */ _, /** @type {number} */ i) => i);
  let pieces = before.sections.map((/** @type {any} */ s) => { const p = { a: at, len: longOf(s) }; at += p.len; return [p]; });
  for (const op of ops) {
    const next = O().apply(song, op);
    if (X.pieces.has(op)) pieces = X.pieces.get(op);
    else if (root0(op) === 'sections') pieces = sections(song, next, pieces, op); else if (root0(op) === 'tracks') from = tracks(from, song, op);
    song = next;
  }
  const list = joined(pieces.flat()), whole = list.length === 1 && !list[0].blank && list[0].a === 0 && list[0].len === at, kept = from.length === before.tracks.length && from.every((/** @type {number} */ x, /** @type {number} */ i) => x === i);
  if (!list.length && at && score && !ops.some(op=>root0(op)==='score')) {
    const {playMap,repeats,jumps,marks,bars,rests,...meta}=score;
    return [O().set(['score'],meta)];
  }
  if (!list.length || (whole && kept)) return [];
  const out = whole || ops.some(op => root0(op) === 'automation') ? [] : movements(before.automation || [], joined(drawn(pieces.flat())), at);
  if (canvas && !whole) song.tracks.forEach((/** @type {any} */ tr, /** @type {number} */ t) => {
    if (!tr.stickies?.length) return;
    const notes = /** @type {any[]} */ ([]);
    each(list, (p, at) => {
      if (p.blank) return;
      const a = p.a / 16, b = a + p.len / 16, by = at / 16 - a;
      for (const n of tr.stickies) {
        const left = Math.max(a, n.bar), right = Math.min(b, n.bar + n.beats / 4);
        if (left < right) notes.push({ ...n, bar: left + by, beats: (right - left) * 4 });
      }
    });
    out.push(O().set(['tracks', t, 'stickies'], notes.length ? notes : undefined));
  });
  if (score && !ops.some(op => root0(op) === 'score')) {
    const nextScore = remapScore(before, score, list, from, whole, kept);
    if (JSON.stringify(nextScore) !== JSON.stringify(score)) out.push(O().set(['score'], nextScore));
  }
  if (!whole && before.tempo?.length && !ops.some(op=>root0(op)==='tempo')) {
    const tempo=tempos(before,list);
    if (!O().equal(tempo,before.tempo)) out.push(O().set(['tempo'],tempo));
  }
  if (!play) return out;
  const now = { ...play };
  if (!whole) {
    now.phrases = phrases(play.phrases, list); now.tune = steps(play.tune || [], list, 1024);
    if (play.loud) now.loud = play.loud.map((/** @type {number[]} */ l) => swells(l, list));
  }
  if (!kept) {
    now.tune = (now.tune || []).map(([t, k]) => [t, from.indexOf(k)]).filter((/** @type {number[]} */ q) => q[1] >= 0).filter((/** @type {number[]} */ q, /** @type {number} */ i, /** @type {number[][]} */ l) => !i || q[1] !== l[i - 1][1]);
    if (now.tune.length) now.tune[0][0] = Math.min(now.tune[0][0], (play.tune[0] || [0])[0]);
    if (now.loud) now.loud = from.map((/** @type {number} */ k) => now.loud[k < -1 ? -2 - k : k] || []);
  }
  if (now.loud && !now.loud.some((/** @type {number[]} */ l) => l.length)) delete now.loud;
  return [...out, O().set(['play'], now)];
};
/** a line over a part that is made longer is drawn out over all of it: a filter that opens towards the drop still arrives there
 *  @param {Piece[]} list @returns {Piece[]} */
function drawn(list) {
  const out = /** @type {Piece[]} */ ([]);
  for (const p of list) { const l = out[out.length - 1]; if (p.more && l && !l.blank) out[out.length - 1] = { ...l, src: l.src ?? l.len, len: l.len + p.len }; else out.push({ ...p }); }
  return out;
}
/** pieces that follow on, made one @param {Piece[]} list @returns {Piece[]} */
function joined(list) {
  const out = /** @type {Piece[]} */ ([]);
  for (const p of list) { const l = out[out.length - 1]; if (l && !l.src && !p.src && !!l.blank === !!p.blank && (p.blank || l.a + l.len === p.a)) l.len += p.len; else out.push({ ...p }); }
  return out;
}
/** each piece and where it now is @param {Piece[]} list @param {(p: Piece, at: number, last: boolean, i: number) => void} f */
function each(list, f) { let at = 0; list.forEach((p, i) => { f(p, at, i === list.length - 1, i); at += p.len; }); return at; }

/** [beginning, highest place, ...] and the end: a cut begins a phrase, unless one begins within half a beat
 *  @param {number[]} flat @param {Piece[]} list */
function phrases(flat, list) {
  const old = flat.map((x, i) => [x, flat[i + 1]]).filter((_, i) => !(i % 2)), end = old.pop()?.[0] ?? 0, out = /** @type {number[][]} */ ([]); let last = 0;
  const all = each(list, (p, at, final) => {
    const b = p.a + p.len, inside = p.blank ? [] : old.filter(q => q[0] >= p.a && q[0] < b && q[0] < end), on = old.filter(q => q[0] < p.a).pop();
    if (!inside.length || inside[0][0] > p.a + 2) { const till = inside.length ? inside[0][0] : b, top = !p.blank && on && on[1] > p.a && on[1] < till ? on[1] : p.a + (till - p.a) * 0.6; out.push([at, at + top - p.a]); }
    for (const q of inside) out.push([at + q[0] - p.a, at + Math.min(b, q[1]) - p.a]);
    if (final) last = !p.blank && end > p.a && end <= b ? at + end - p.a : at + p.len;
  });
  const far = Math.min(last || all, all), kept = out.filter((q, i) => q[0] < far && (!i || q[0] > out[i - 1][0])).slice(0, 511);
  return [...kept, [far, far]].flat().map(round);
}
/** what holds until the next: [[at, what], ...] @param {number[][]} old @param {Piece[]} list @param {number} most */
function steps(old, list, most) {
  const out = /** @type {number[][]} */ ([]); let now = old.length ? old[0][1] : 0;
  const say = (/** @type {number} */ at, /** @type {number} */ v) => { now = v; if (out.length && out[out.length - 1][0] === at) out.pop(); if (!out.length || out[out.length - 1][1] !== v) out.push([round(at), v]); };
  if (old.length) each(list, (p, at) => {
    if (p.blank) { say(at, now); return; }
    say(at, (old.filter(q => q[0] <= p.a).pop() || old[0])[1]);
    for (const q of old) if (q[0] > p.a && q[0] < p.a + p.len) say(at + q[0] - p.a, q[1]);
  });
  return out.slice(0, most);
}
/** a line of [at, velocity, ...] @param {number[]} flat @param {Piece[]} list */
function swells(flat, list) {
  if (!flat.length) return [];
  const old = flat.map((x, i) => [x, flat[i + 1]]).filter((_, i) => !(i % 2)), out = /** @type {number[][]} */ ([]);
  // (two at one place are a jump: a piece begins after it, and ends before it)
  const value = (/** @type {number} */ t, /** @type {boolean} */ after) => {
    const a = old.filter(q => after ? q[0] <= t : q[0] < t).pop(), b = old.find(q => after ? q[0] > t : q[0] >= t);
    return !a ? old[0][1] : !b ? a[1] : a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]);
  };
  each(list, (p, at) => {
    if (p.blank) { const v = out.length ? out[out.length - 1][1] : old[0][1]; out.push([at, v], [at + p.len, v]); return; }
    out.push([at, value(p.a, true)], ...old.filter(q => q[0] > p.a && q[0] < p.a + p.len).map(q => [at + q[0] - p.a, q[1]]), [at + p.len, value(p.a + p.len, false)]);
  });
  return root.S88ScoreMarks.tidy(out.map(([t, v]) => [round(t), Math.round(v)])).slice(0, 4096);
}
/** the tempo's points, by the bar @param {any} song @param {Piece[]} list */
function tempos(song, list) {
  const old = song.tempo.slice().sort((/** @type {any} */ a, /** @type {any} */ b) => a.bar - b.bar), out = /** @type {any[]} */ ([]);
  const same = (/** @type {any} */ a, /** @type {any} */ b) => a.bpm === b.bpm && (a.to || 'HOLD') === 'HOLD' && (b.to || 'HOLD') === 'HOLD';
  const say = (/** @type {number} */ bar, /** @type {any} */ p) => { const q = { ...p, bar: Math.round(bar * 1000) / 1000 }; if (out.length && out[out.length - 1].bar === q.bar) out.pop(); if (!out.length || !same(out[out.length - 1], q)) out.push(q); };
  each(list, (p, at) => {
    const first = { bpm: song.bpm || 120, to: 'HOLD' }, on = p.blank ? out[out.length - 1] : old.filter((/** @type {any} */ q) => q.bar * 16 <= p.a + 0.01).pop();
    say(at / 16, on ? { ...on, to: p.blank ? 'HOLD' : on.to } : first); if (p.blank) return;
    for (const q of old) if (q.bar * 16 > p.a + 0.01 && q.bar * 16 < p.a + p.len - 0.01) say((at + q.bar * 16 - p.a) / 16, q);
  });
  return out;
}
/** the points of each automation line, where their bars went. A cut in a line that slopes leaves a point at each side of it
 * @param {any[]} lanes @param {Piece[]} list @param {number} end of the old song, in sixteenths */
function movements(lanes, list, end) {
  return lanes.flatMap((l, i) => {
    if (!l?.points?.length) return [];
    const points = line(l.points, list, end / 16);
    return JSON.stringify(points) === JSON.stringify(l.points) ? [] : [O().set(['automation', i, 'points'], points)];
  });
}
/** STEP: how near two points of a line can be, in bars. FLAT: what is no more off the line than this needs no point */
const STEP = 0.25, FLAT = 0.004;
/** @param {any[]} points @param {Piece[]} list @param {number} end */
function line(points, list, end) {
  const old = points.slice().sort((a, b) => a.bar - b.bar), last = old[old.length - 1], out = /** @type {any[]} */ ([]);
  const value = (/** @type {number} */ bar) => {
    const a = old.filter(q => q.bar <= bar).pop(), b = old.find(q => q.bar > bar);
    return !a ? old[0].val : !b ? a.val : a.val + (b.val - a.val) * (bar - a.bar) / (b.bar - a.bar);
  };
  /** cut: it is there for the cut alone. (So is what was at an end of the song, once it is inside it) */
  const put = (/** @type {number} */ bar, /** @type {any} */ p, cut = false) => {
    const near = out[out.length - 1];
    if (near && bar - near.bar < STEP / 2) { if (cut) return; out.pop(); }
    out.push({ ...p, bar: Math.round(bar * 1000) / 1000, ...(cut && { cut }) });
  };
  const at = (/** @type {number} */ bar) => ({ val: Math.round(value(bar) * 1000) / 1000, curve: 'linear' });
  let was = 0;
  const all = each(list, (p, start, final, i) => {
    const src = p.src ?? p.len, by = p.len / src, step = STEP / by, a = p.a / 16, b = a + src / 16, to = (/** @type {number} */ bar) => start / 16 + (bar - a) * by;
    // (a line arrives where its part ends; where it jumps there, the jump is the next part's)
    const jumps = b < end && old.some(q => q.bar === b) && old.some(q => q.bar < b && q.bar >= b - STEP);
    const ends = (final || list[i + 1]?.blank) && !jumps;
    if (p.blank) { put(start / 16, at(was), true); return; }
    was = ends ? b : b - step;
    const inside = old.filter(q => q.bar >= a && (ends ? q.bar <= b : q.bar < b));
    if (inside[0]?.bar !== a) put(start / 16, at(a), true);
    for (const q of inside) put(to(q.bar), { ...q, ...((q.bar === 0 || q.bar === end) && { cut: true }) });
    if (!ends) put(to(b - step), at(b - step), true);
  }) / 16;
  // (a line that went to the end of the song still does)
  if (last.bar >= end - STEP) put(all, at(was), true);
  for (let i = out.length - 2; i > 0; --i) {
    const [x, y, z] = [out[i - 1], out[i], out[i + 1]];
    if (y.cut && Math.abs(x.val + (z.val - x.val) * (y.bar - x.bar) / (z.bar - x.bar) - y.val) < FLAT) out.splice(i, 1);
  }
  return out.slice(0, 256).map(({ cut, ...q }) => q);
}
/** Remap/invalidate bar- and track-indexed metadata on `song.score` across Arrange section and track edits.
 * @param {any} before @param {any} score @param {Piece[]} list @param {number[]} from @param {boolean} whole @param {boolean} kept */
function remapScore(before, score, list, from, whole, kept) {
  const out = { ...score };
  const m0 = before.meter || { num: 4, den: 4 }, barSix = Math.max(1, Math.round((m0.num || 4) * 16 / (m0.den || 4)));
  const moved = /** @type {Map<number, number>} */ (new Map());
  const mapBar = (/** @type {number} */ i) => whole ? i : moved.get(i) ?? -1;
  if (!whole) {
    // score.bars can contain just the changes. Lay out all the old
    // measures first, then visit them in the new section order.
    const changes = new Map();
    (score.bars || []).forEach((/** @type {any} */ b, /** @type {number} */ i) => {
      if (b) changes.set(b.barIndex ?? i, b);
    });
    const reader=/** @type {any} */ (root.S88Score);
    let map=reader.timeline(before);
    const end=map.sections.at(-1)?.b||0;
    if (map.total>end+map.bar(map.count-1).len-1 || map.total<=end-16)
      map=reader.timeline({...before,score:{...score,playMap:null}});
    const positions=map.starts.map((/** @type {number} */ start,/** @type {number} */ i)=>{
      const old=map.pm.playOrder[i];
      return {old,mid:start+map.bar(old).len/2};
    });
    const seen=new Set(), order=/** @type {number[]} */ ([]);
    const bars = /** @type {any[]} */ ([]);
    let maxBars = 0;
    each(list, p => {
      if (p.blank) {
        for (let i=0;i<Math.max(1,Math.round(p.len/barSix));++i) order.push(maxBars++);
        return;
      }
      for (const { old, mid } of positions) {
        if (mid < p.a) continue;
        if (mid >= p.a + p.len) break;
        if (!seen.has(mid) && moved.has(old)) {
          order.push(/** @type {number} */ (moved.get(old)));
          seen.add(mid);
          continue;
        }
        seen.add(mid);
        order.push(maxBars);
        if (!moved.has(old)) moved.set(old, maxBars);
        const b = changes.get(old);
        if (b) bars.push({ ...b, barIndex: maxBars, number: String(maxBars + 1) });
        ++maxBars;
      }
    });
    if (score.bars) out.bars = bars;
    if (Array.isArray(score.repeats)) {
      out.repeats = score.repeats.map((/** @type {any} */ r) => {
        const fromBar = mapBar(r.fromBar), toBar = mapBar(r.toBar);
        if (fromBar < 0 || toBar < 0 || fromBar > toBar) return null;
        const endings = Array.isArray(r.endings) ? r.endings.map((/** @type {any} */ e) => {
          const ef = mapBar(e.fromBar), et = mapBar(e.toBar);
          return ef >= 0 && et >= 0 && ef <= et ? { ...e, fromBar: ef, toBar: et } : null;
        }).filter(Boolean) : undefined;
        return { ...r, fromBar, toBar, ...(endings ? { endings } : {}) };
      }).filter(Boolean);
    }
    if (Array.isArray(score.jumps)) {
      out.jumps = score.jumps.map((/** @type {any} */ j) => {
        const bar = mapBar(j.bar);
        if (bar < 0) return null;
        const targetBar = j.targetBar != null && j.targetBar >= 0 ? mapBar(j.targetBar) : j.targetBar;
        return { ...j, bar, ...(targetBar != null ? { targetBar } : {}) };
      }).filter(Boolean);
    }
    if (out.repeats?.length || out.jumps?.length) {
      // Arrange has already decided the playback order. A copied
      // occurrence is new music. A second pass is the same written bar.
      const last=list.at(-1);
      const pad=last && !last.blank && last.a+last.len===end
        ? Math.max(0,end-map.total) : 0;
      const n=Math.ceil((total(list)-pad)/barSix);
      if (!bars.some(b=>b.num) && order.length!==n) {
        order.length=Math.min(n,order.length);
        maxBars=order.reduce((m,w)=>Math.max(m,w+1),0);
        while (order.length<n) order.push(maxBars++);
      }
      const barToPlayed=Array.from({length:maxBars},()=>/** @type {number[]} */ ([]));
      order.forEach((w,i)=>barToPlayed[w].push(i));
      out.playMap={playOrder:order,playedToBar:order,barToPlayed,writtenBars:maxBars};
    } else {
      delete out.playMap;
    }
    if (Array.isArray(score.marks)) {
      out.marks = score.marks.map((/** @type {any} */ mk) => {
        if (mk.bar != null) {
          const b = mapBar(mk.bar);
          return b >= 0 ? { ...mk, bar: b } : null;
        }
        if (mk.t != null) {
          const ob = Math.floor((mk.t * 4 + 1e-6) / barSix), nb = mapBar(ob);
          return nb >= 0 ? { ...mk, t: nb * (barSix / 4) + (mk.t - ob * (barSix / 4)) } : null;
        }
        return mk;
      }).filter(Boolean);
    }
  }
  if (Array.isArray(score.rests)) {
    out.rests = score.rests.map((/** @type {any} */ r) => {
      const bar = mapBar(r.bar);
      if (bar < 0) return null;
      if (!kept && r.part != null) {
        const p2 = from.indexOf(r.part);
        if (p2 < 0) return null;
        return { ...r, bar, part: p2 };
      }
      return { ...r, bar };
    }).filter(Boolean);
  }
  if (!kept) {
    for (const field of ['clefs', 'transpose']) {
      if (!score[field]) continue;
      out[field] = {};
      from.forEach((old, t) => {
        const key = old < -1 ? -2 - old : old;
        const value = score[field]['t' + key] ?? score[field][key];
        if (value) out[field]['t' + t] = value;
      });
    }
    // Direction times use t too. Only bar-relative marks name a player.
    if (out.marks) out.marks = out.marks.flatMap((/** @type {any} */ m) => {
      if (m.bar == null || m.t == null) return [m];
      return from.flatMap((old, t) =>
        (old < -1 ? -2 - old : old) === m.t ? [{ ...m, t }] : []);
    });
  }
  if (!kept && Array.isArray(score.groups)) {
    out.groups = score.groups.map((/** @type {any} */ g) => {
      const fp = from.indexOf(g.fromPart), tp = from.indexOf(g.toPart);
      if (fp < 0 || tp < 0 || fp > tp) return null;
      return { ...g, fromPart: fp, toPart: tp };
    }).filter(Boolean);
  }
  return out;
}
root.S88ScoreFollow = X;
// Section edits travel with their automation and score changes. Only
// the originating page knows which old pieces the new sections contain.
/** @type {S88DocApi['rules'][number]} */
const followEdit = (was, _is, ops, o) => ops && o?.source !== 'remote' ? X.follow(was, ops) : null;
if (root.S88Doc) root.S88Doc.rules.push(followEdit);
if (typeof module !== 'undefined' && module.exports) module.exports = X;
})(typeof window !== 'undefined' ? window : globalThis);
