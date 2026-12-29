// S88App.chalk (docs/HANDWRITING.md): the song's commands for what is drawn on the sheet. What a mark is and which notes it
// makes is os/doc/chalk.js; what its lines are, os/doc/lock.js. The room and a script use the same commands. Draws nothing.
(function () {
'use strict';
const { S88: M, S88App: A, S88Ops: O, S88Edits: E, S88C: C, S88L: L, S88Chalk: K, S88Cells: Cells } = window;
const msg = /** @type {any} */ (window).S88L10n.t, icon = 'pencil';
const tOf = (c, a) => a.t ?? c.t;
const WRITES = ['tracks', 'scenes', 'sections'];

/** Apply base chalk ops and immediately mirror them into the song's patterns/clips in the same undo step. */
function withSync(s, targets, baseOps) {
  if (!baseOps.length) return [];
  let w = O.applyAll(s, baseOps);
  const ops = baseOps.slice();
  for (const t of targets) {
    if (!w.tracks[t] || w.tracks[t].mode === 4) continue;
    const r = K.write(w, t);
    if ('why' in r) {
      whyNot = r.why === 'full' ? msg('chalk-too-many') : r.why;
      window.S88Host.say(whyNot);
      return false;
    }
    if (r.ops?.length) {
      ops.push(...r.ops);
      w = O.applyAll(w, r.ops);
    }
  }
  return ops;
}
/** Find the pattern & note index matching a timeline note (at in sixteenths, n MIDI/pad) on track t. */
function findPatternNote(s, t, at, n) {
  const tr = s.tracks[t];
  if (!tr || tr.mode === 4 || !Cells) return null;
  const div = M._internal.DIV_STEPS[tr.div ?? 1] || 1;
  const targetStep = at / div, owns = K.visibleInk(s,t);
  for (const c of Cells.clips(s, t)) {
    if (targetStep < c.from - 0.6 || targetStep > c.to + 0.6) continue;
    for (const h of Cells.notes(s, t, c, true)) {
      if (h.quiet || h.note.ink && owns(h.at)) continue;
      const hAt = h.at + (h.note.o || 0) / 100;
      const noteN = tr.mode === 3 ? M.padOf(tr, h.note.n) : h.note.n;
      if (Math.abs(hAt - targetStep) < .0051 && noteN === n) {
        const part = (c.list || []).find(q => h.at >= q.from && h.at < q.to) || c.list?.[0];
        const p = part?.p ?? -1, pat = p >= 0 ? tr.patterns[p] : null;
        if (!pat) continue;
        const idx = pat.notes.indexOf(h.note);
        if (idx >= 0) return { p, pat, idx, part, div, h };
      }
    }
  }
  return null;
}
// A repeated pass is the same source. Crossing requires a different
// pattern in the adjacent cell, with its own clock phase.
function destination(s,t,hit,by) {
  const { part,pat,div,h } = hit;
  const at = h.at + (h.note.o || 0) / 100 + by / div;
  const raw = h.note.s + (h.note.o || 0) / 100 + by / div;
  if (!by || (raw >= 0 && raw < pat.len && at >= part.from && at < part.to))
    return { p:part.p, pat, step:raw };
  const k = part.k + Math.sign(by);
  const to = s.sections[k] && Cells.inPart(s,t,k).find(q => at >= q.from && at < q.to);
  if (!to || to.p === part.p) return null;
  return { p:to.p, pat:to.pat, step:(to.go + at - to.from) % to.pat.len };
}
/** Find the chalk stroke index matching a timeline note (at in sixteenths, n MIDI/pad) on track t. */
function findStrokeNote(s, t, at, n) {
  const tr = s.tracks[t];
  if (!tr || tr.mode === 4) return -1;
  const ink = K.of(tr);
  if (!ink.strokes?.length || !K.saved(s,t)) return -1;
  const drum = tr.mode === 3;
  const all = K.all(s, t);
  for (const r of all) {
    if (drum) {
      if (r.dots?.some(d => Math.abs(d.at - at) < .0051 && d.pad === n)) return r.i;
    } else {
      if (r.notes?.some(q => Math.abs(q.at - at) < .0051 && Math.round((q.c ?? 0) / 100) === n)) return r.i;
      if (r.dots?.some(d => Math.abs(d.at - at) < .0051 && Math.round((d.c ?? 0) / 100) === n)) return r.i;
    }
  }
  return -1;
}
function rubPatternNotes(s, t, path, wide, high) {
  const tr = s.tracks[t];
  if (!tr || tr.mode === 4 || !Cells) return [];
  const div = M._internal.DIV_STEPS[tr.div ?? 1] || 1, drum = tr.mode === 3;
  const L = window.S88Lock;
  const byPat = new Map(), owns = K.visibleInk(s,t);
  for (const c of Cells.clips(s, t)) {
    for (const h of Cells.notes(s, t, c, true)) {
      if (h.quiet || h.note.ink && owns(h.at)) continue;
      const a0 = (h.at + (h.note.o || 0) / 100) * div;
      const a1 = a0 + (drum ? 0.5 : (h.note.l || 1) * div);
      const ny = drum ? M.padOf(tr, h.note.n) * 100 + 50 : (L?.tuned(s, tr, L.follow(s, tr, a0, h.note.n)) ?? h.note.n * 100);
      const hit = path.some(([px, py]) => px >= a0 - wide && px <= a1 + wide && Math.abs(py - ny) <= Math.max(high, drum ? 45 : 55));
      if (hit) {
        const part = (c.list || []).find(q => h.at >= q.from && h.at < q.to) || c.list?.[0];
        const p = part?.p ?? -1;
        if (p < 0) continue;
        if (!byPat.has(p)) byPat.set(p, new Set());
        byPat.get(p).add(h.note.s + ':' + h.note.n);
      }
    }
  }
  const ops = [];
  for (const [p, dead] of byPat) {
    const pat = tr.patterns[p];
    const left = pat.notes.filter(q => q.ink || !dead.has(q.s + ':' + q.n));
    if (left.length !== pat.notes.length) ops.push(O.set(['tracks', t, 'patterns', p, 'notes'], left));
  }
  return ops;
}

// ---------------------------------------------------------------- the chalks of the box: a sound, and how its hand goes
const BOX = {
  melody: { sound: 'Violin, model', how: 'slide', to: 'key', pull: 80, mode: 0 },
  voice: { sound: 'Contralto, sung', how: 'slide', to: 'key', pull: 80, mode: 0 },
  flute: { sound: 'Flute, model', how: 'slide', to: 'key', pull: 80, mode: 0 },
  keys: { sound: 'Tine piano, model', how: 'keys', to: 'key', pull: 100, mode: 0 },
  bells: { sound: 'Vibraphone, model', how: 'keys', to: 'chord', pull: 100, mode: 0 },
  chords: { sound: 'Soft saw pad', how: 'slide', to: 'chord', pull: 100, mode: 0 },
  bass: { sound: 'Fretless bass, model', how: 'slide', to: 'chord', pull: 90, mode: 0 },
  drums: { kit: 'Room kit, model', how: 'keys', mode: 3 },
};
const name = id => msg('chalk-box-' + id);
function instrument(kind) {
  const q = BOX[kind], rec = recordOf(q);
  if (!rec) return null;
  return q.kit ? { kit: rec.kit.map((x,k) => M.patch({ note:36+k, ...A.clone(x) })) }
    : { patch: L.patchFrom(rec) };
}
const recordOf = q => L.presetNamed(q.kit ? 'kits' : 'patches', q.kit || q.sound);
/** an instrument that goes on sounding slides, one that is struck has keys. (A mono track, a bass, a lead and a voice slide) */
function howOf(tr) {
  if (tr.mode === 3) return 'keys';
  if (tr.mode === 1 || ['BASS', 'LEAD', 'VOICE'].includes(tr.role)) return 'slide';
  if (tr.patch?.ops?.some(o => o && (o.type === 'VOICE' || o.type === 'FORMANT'))) return 'slide';
  return /violin|viola|cello|string|flute|sax|voice|soprano|alto|tenor|singer|vocal|vowel|choir|sung|lead|pad|organ|horn|trumpet|clarinet|oboe|whistle|bow/i.test(tr.patch?.name || tr.name) ? 'slide' : 'keys';
}
const inkOf = tr => ({ ...K.of(tr), ...tr.chalk ? {} : { how: howOf(tr) } });
const set = (t, ink) => O.set(['tracks', t, 'chalk'], ink);

// ---------------------------------------------------------------- what can be wrong
const onTrack = (c, a) => { const tr = c.s.tracks[tOf(c, a)]; return !tr ? msg('hand-no-track') : tr.mode === 4 ? msg('chalk-audio') : ''; };
const strokesOf = (c, a) => inkOf(c.s.tracks[tOf(c, a)]).strokes;
const some = (c, a) => onTrack(c, a) || (strokesOf(c, a).length ? '' : msg('chalk-none'));
const picked = (c, a) => some(c, a) || (a.list && !a.list.every(i => Number.isInteger(i) && i >= 0 && i < strokesOf(c, a).length) ? msg('chalk-pick') : '');
const tooMany = l => { const w = K.wrong(l); return w === 'full' ? msg('chalk-full', { marks: K.MOST, points: K.POINTS }) : w ? msg('chalk-bad') : ''; };
const drawError = (c, a) => onTrack(c, a) || (!a.strokes?.length ? msg('chalk-bad') : K.wrong(a.strokes) === 'bad' ? msg('chalk-bad') : tooMany(strokesOf(c, a).concat(a.strokes)));
const boxError = (c, a) => !BOX[a.kind] ? msg('chalk-no-such') : c.s.tracks.length >= A.maxTracks() ? msg('hand-no-tracks') : !recordOf(BOX[a.kind]) ? msg('chalk-waits') : A.seatError(c.s);
const saveError = (c, a) => {
  if (a.t != null) return some(c, a) && !(c.s.tracks[a.t] && K.of(c.s.tracks[a.t]).put.length) ? some(c, a) : K.saved(c.s, a.t) ? msg('chalk-is-saved') : '';
  const l = K.drawn(c.s); return !l.length ? msg('chalk-none') : l.every(t => K.saved(c.s, t)) ? msg('chalk-is-saved') : '';
};
let whyNot = '';
const tick = r => ({ k: 0, m: [Math.floor(r() * 64) * 32, 4800 + Math.floor(r() * 24) * 100, 90, Math.floor(r() * 8 + 66) * 32, 6000, 100] });
const needsInk = c => (K.drawn(c.s).length ? null : ['chalk.draw', { t: 0, strokes: [{ k: 0, m: [0, 50, 90] }] }]);
/** how far each mark is seen from where the hand put it: the rubber rubs what is seen */
function seen(s, t) {
  const drum = s.tracks[t].mode === 3;
  return (r, raw) => {
    if (drum && r.dots?.length === 1 && raw.length === 1) return () => [r.dots[0].at - raw[0][0], r.dots[0].pad * 100 + 50 - raw[0][1]];
    const l = r.path || (r.dots?.length && r.dots.map(d => [d.at, d.pad != null ? d.pad * 100 + 50 : d.c ?? raw[0][1], 0]));
    if (!l || l.length < 2) return l && l.length === 1 && !drum ? () => [l[0][0] - raw[0][0], l[0][1] - raw[0][1]] : () => [0, 0];
    return x => {
      const span = Math.max(1e-6, raw.at(-1)[0] - raw[0][0]), f = Math.max(0, Math.min(1, (x - raw[0][0]) / span));
      const i = Math.max(0, Math.min(l.length - 1, Math.round(f * (l.length - 1))));
      let j = 0; while (j < raw.length - 2 && raw[j + 1][0] < x) ++j;
      const a = raw[j], b = raw[j + 1], g = b[0] > a[0] ? Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0]))) : 0;
      return drum ? [l[i][0] - x, r.roll ? l[i][1] - a[1] - (b[1] - a[1]) * g : 0] : [l[i][0] - x, l[i][1] - a[1] - (b[1] - a[1]) * g];
    };
  };
}
const anyDrawn = s => K.drawn(s).some(t => K.of(s.tracks[t]).strokes.length);
const anyVisibleDrawn = s => K.drawn(s).filter(t => !K.of(s.tracks[t]).hide && K.of(s.tracks[t]).strokes.length);
const rubError = (c, a) => {
  const okPath = a.path?.length > 0 && a.path.every(p => p?.length === 2 && p.every(Number.isFinite)) && a.wide > 0 && a.high > 0;
  if (!okPath) return msg('chalk-bad');
  if (a.all) return anyVisibleDrawn(c.s).length || c.s.tracks.some(tr => tr.mode !== 4 && tr.patterns?.some(p => p.notes?.length)) ? '' : msg('chalk-none');
  const on = onTrack(c, a); if (on) return on;
  const tr = c.s.tracks[tOf(c, a)];
  return strokesOf(c, a).length || tr.patterns?.some(p => p.notes?.length) ? '' : msg('chalk-none');
};
const removeError = (c, a) => {
  if (a.all) return anyDrawn(c.s) ? '' : msg('chalk-none');
  if (a.from != null && a.to != null) return some(c, a) || (Number.isFinite(a.from) && Number.isFinite(a.to) && a.to > a.from ? '' : msg('chalk-bad'));
  if (a.pad != null) return some(c, a) || (c.s.tracks[tOf(c, a)].mode === 3 && Number.isInteger(a.pad) && a.pad >= 0 ? '' : msg('chalk-bad'));
  return picked(c, a);
};
const pasteError = (c, a) => {
  const on = onTrack(c, a); if (on) return on;
  const w = K.wrong(a.strokes); if (!a.strokes?.length || w === 'bad') return msg('chalk-bad');
  if (w === 'full') return msg('chalk-full', { marks: K.MOST, points: K.POINTS });
  const b = K.box(a.strokes), by = a.at != null ? a.at - b.x0 / K.FINE : 0;
  const moved = K.change(a.strokes, { by, up: a.up || 0 });
  return tooMany(strokesOf(c, a).concat(moved));
};

C.defs('chalk', [
  { id: 'chalk.new', args: { kind: 'str', name: 'str?', lock: 'str?' }, writes: ['tracks', 'scenes.*.pats'], icon,
    label: () => msg('chalk-new'), tip: () => msg('chalk-new-tip'), when: (c, a) => !boxError(c, a), whyNot: boxError,
    gen: (c, r) => ({ kind: Object.keys(BOX)[Math.floor(r() * Object.keys(BOX).length)] }),
    run(c, a) {
      const q = BOX[a.kind], names = new Set(c.s.tracks.map(tr => tr.name));
      let as = a.name || name(a.kind); for (let n = 2; names.has(as); ++n) as = (a.name || name(a.kind)) + ' ' + n;
      const sound = instrument(a.kind);
      const to = q.to && (a.lock ? A.lock.made(c.s, a.lock) : { to: q.to });
      return E.addTrack(c.s, { name: as.slice(0, 24), mode: q.mode, follow: 'OFF', ...sound, chalk: { how: q.how, hide: 0, strokes: [], put: [], sum: 0, lines: [] }, lock: { to: 'semi', ...to, pull: q.pull ?? 100, grid: 1, time: q.mode === 3 ? 100 : 30 } });
    } },
  { id: 'chalk.draw', args: { strokes: 'list', t: 'int?' }, writes: WRITES, icon,
    label: () => msg('chalk-draw'), tip: () => msg('chalk-draw-tip'), when: (c, a) => !drawError(c, a), whyNot: drawError,
    gen: (c, r) => ({ strokes: [tick(r)] }),
    run(c, a) { const t = tOf(c, a), ink = inkOf(c.s.tracks[t]); return withSync(c.s, [t], [set(t, { ...ink, strokes: ink.strokes.concat(a.strokes) })]); } },
  { id: 'chalk.rub', args: { path: 'list', wide: 'num', high: 'num', whole: 'bool?', all: 'bool?', t: 'int?' }, writes: WRITES, icon: 'erase', needs: needsInk,
    label: () => msg('chalk-rub'), tip: () => msg('chalk-rub-tip'),
    when: (c, a) => !rubError(c, a), whyNot: rubError,
    gen: (c, r) => ({ path: [[r() * 32, 5000 + r() * 2000]], wide: 1, high: 200 }),
    run(c, a) {
      const targets = a.all ? c.s.tracks.map((_, i) => i).filter(i => c.s.tracks[i].mode !== 4 && !K.of(c.s.tracks[i]).hide) : [tOf(c, a)], ops = [], synced = [];
      for (const t of targets) {
        const ink = inkOf(c.s.tracks[t]), drum = c.s.tracks[t].mode === 3;
        if (ink.strokes.length) {
          const readAll = K.all(c.s, t);
          const left = K.rub(ink.strokes, a.path, a.wide, a.high, seen(c.s, t), { whole: !!a.whole, drum, all: readAll });
          if (left.length !== ink.strokes.length || !left.every((q, i) => q === ink.strokes[i])) { ops.push(set(t, { ...ink, strokes: left })); synced.push(t); }
        }
        ops.push(...rubPatternNotes(c.s, t, a.path, a.wide, a.high));
      }
      return synced.length ? withSync(c.s, synced, ops) : ops;
    } },
  { id: 'chalk.remove', args: { list: 'list?', from: 'num?', to: 'num?', pad: 'int?', all: 'bool?', t: 'int?' }, writes: WRITES, icon: 'trash', needs: needsInk,
    label: () => msg('chalk-remove'), tip: () => msg('chalk-remove-tip'), when: (c, a) => !removeError(c, a), whyNot: removeError, gen: () => ({}),
    run(c, a) {
      if (a.all) {
        const ts = K.drawn(c.s).filter(t => K.of(c.s.tracks[t]).strokes.length);
        return withSync(c.s, ts, ts.map(t => set(t, { ...inkOf(c.s.tracks[t]), strokes: [] })));
      }
      const t = tOf(c, a), tr = c.s.tracks[t], ink = inkOf(tr);
      if (a.from != null && a.to != null) {
        const left = K.clearRange(ink.strokes, a.from, a.to, tr.mode === 3, K.all(c.s, t));
        return left.length === ink.strokes.length && left.every((q, i) => q === ink.strokes[i]) ? [] : withSync(c.s, [t], [set(t, { ...ink, strokes: left })]);
      }
      if (a.pad != null) {
        const left = K.clearPad(ink.strokes, a.pad, K.all(c.s, t));
        return left.length === ink.strokes.length && left.every((q, i) => q === ink.strokes[i]) ? [] : withSync(c.s, [t], [set(t, { ...ink, strokes: left })]);
      }
      return withSync(c.s, [t], [set(t, { ...ink, strokes: a.list ? ink.strokes.filter((_, i) => !a.list.includes(i)) : [] })]);
    } },
  { id: 'chalk.paste', args: { strokes: 'list', at: 'num?', up: 'num?', t: 'int?' }, writes: WRITES, icon: 'copy', needs: needsInk,
    label: () => msg('chalk-paste'), tip: () => msg('chalk-paste-tip'),
    when: (c, a) => !pasteError(c, a), whyNot: pasteError,
    gen: (c, r) => ({ strokes: [tick(r)], at: Math.floor(r() * 32) }),
    run(c, a) {
      const t = tOf(c, a), ink = inkOf(c.s.tracks[t]), b = K.box(a.strokes), by = a.at != null ? a.at - b.x0 / K.FINE : 0;
      const made = K.change(a.strokes, { by, up: a.up || 0 });
      return withSync(c.s, [t], [set(t, { ...ink, strokes: ink.strokes.concat(made) })]);
    } },
  { id: 'chalk.change', args: { list: 'list?', by: 'num?', up: 'num?', wide: 'num?', flip: 'bool?', back: 'bool?', copy: 'bool?', t: 'int?' }, writes: WRITES, icon: 'hand', needs: needsInk,
    label: (c, a) => msg(a.copy ? 'chalk-copy' : 'chalk-change'), tip: () => msg('chalk-change-tip'),
    when: (c, a) => !picked(c, a) && (a.wide == null || (a.wide > 0 && a.wide <= 64)) && !(a.copy && tooMany(strokesOf(c, a).concat(a.list ? a.list.map(i => strokesOf(c, a)[i]) : strokesOf(c, a)))),
    whyNot: (c, a) => picked(c, a) || (a.copy && tooMany(strokesOf(c, a).concat(strokesOf(c, a)))) || msg('hand-bad-value', { low: 0, high: 64 }),
    gen: (c, r) => ({ by: Math.floor(r() * 16), up: Math.floor(r() * 12) * 100, copy: r() < .5 }),
    run(c, a) {
      const t = tOf(c, a), ink = inkOf(c.s.tracks[t]), list = a.list || ink.strokes.map((_, i) => i), made = K.change(list.map(i => ink.strokes[i]), a);
      return withSync(c.s, [t], [set(t, { ...ink, strokes: a.copy ? ink.strokes.concat(made) : ink.strokes.map((q, i) => { const j = list.indexOf(i); return j < 0 ? q : made[j]; }) })]);
    } },
  { id: 'chalk.straighten', args: { value: 'num', list: 'list?', t: 'int?' }, writes: WRITES, icon: 'scale', needs: needsInk,
    label: () => msg('chalk-straighten'), tip: () => msg('chalk-straighten-tip'), when: (c, a) => !picked(c, a) && a.value >= 0 && a.value <= 100, whyNot: (c, a) => picked(c, a) || msg('hand-bad-value', { low: 0, high: 100 }),
    gen: (c, r) => ({ value: Math.floor(r() * 101) }),
    run(c, a) { const t = tOf(c, a), ink = inkOf(c.s.tracks[t]); return withSync(c.s, [t], [set(t, { ...ink, strokes: ink.strokes.map((q, i) => (a.list && !a.list.includes(i) ? q : { ...q, q: a.value })) })]); } },
  { id: 'chalk.slice', args: { list: 'list?', cut: 'list?', grid: 'num?', triplets: 'bool?', to: 'str?', t: 'int?' }, writes: WRITES, icon: 'noteCut', needs: needsInk,
    label: () => 'Slice line', tip: () => 'Cut a drawn line into notes on the grid by key and scale',
    when: (c, a) => !picked(c, a) && (a.grid == null || (Number.isFinite(a.grid) && a.grid > 0 && a.grid <= 16)),
    whyNot: (c, a) => picked(c, a) || msg('chalk-bad'),
    gen: () => ({}),
    run(c, a) {
      const t = tOf(c, a), ink = inkOf(c.s.tracks[t]), readAll = K.all(c.s, t);
      const targets = a.cut?.length >= 2
        ? readAll.filter(r => !r.q.sid && K.crosses(r, a.cut)).map(r => r.i)
        : (a.list || ink.strokes.map((_, i) => i));
      if (!targets.length) return [];
      const lines = (ink.lines || []).slice();
      let nextId = Math.max(0, ...lines.map(x => x.id), ...ink.strokes.map(q => q.sid || 0)) + 1;
      const out = [];
      let changed = false, error = '', count = 0;
      ink.strokes.forEach((q, i) => {
        if (!targets.includes(i)) { out.push(q); return; }
        const pieces = K.sliceStroke(c.s, t, q, { grid: a.grid, triplets: !!a.triplets, to: a.to });
        if (pieces?.why) { error = pieces.why; return; }
        if (!pieces || !pieces.length) { out.push(q); return; }
        count += pieces.length;
        if (count > 256 || lines.length >= 256) { error = 'Slice up to 256 notes at once'; return; }
        const sid = nextId++;
        lines.push({ id: sid, orig: O.clone(q) });
        for (const piece of pieces) out.push({ ...piece, sid });
        changed = true;
      });
      if (error) { window.S88Host.say(whyNot = error); return false; }
      if (!changed) return [];
      if (tooMany(out)) return false;
      return withSync(c.s, [t], [set(t, { ...ink, strokes: out, lines })]);
    } },
  { id: 'chalk.unslice', args: { id: 'int?', list: 'list?', t: 'int?' }, writes: WRITES, icon: 'undo', needs: needsInk,
    label: () => 'Return to line', tip: () => 'Join sliced notes back into the original drawn line',
    when: (c, a) => !onTrack(c, a) && (inkOf(c.s.tracks[tOf(c, a)]).lines || []).length > 0,
    whyNot: (c, a) => onTrack(c, a) || msg('chalk-none'),
    gen: () => null,
    run(c, a) {
      const t = tOf(c, a), ink = inkOf(c.s.tracks[t]), lines = (ink.lines || []).slice();
      if (!lines.length) return [];
      const ids = new Set();
      if (a.id != null) ids.add(a.id);
      else if (a.list?.length) {
        for (const i of a.list) { const sid = ink.strokes[i]?.sid; if (sid) ids.add(sid); }
      }
      if (!ids.size) ids.add(lines.at(-1).id);
      const byId = new Map(lines.map(x => [x.id, x.orig]));
      const out = [], restored = new Set();
      for (const q of ink.strokes) {
        if (q.sid && ids.has(q.sid) && byId.has(q.sid)) {
          if (!restored.has(q.sid)) { out.push(O.clone(byId.get(q.sid))); restored.add(q.sid); }
          continue;
        }
        out.push(q);
      }
      if (!restored.size) return [];
      const keptLines = lines.filter(x => !restored.has(x.id));
      return withSync(c.s, [t], [set(t, { ...ink, strokes: out, lines: keptLines })]);
    } },
  { id: 'chalk.noteLocal', args: { at:'num', n:'int', t:'int?' }, writes: WRITES, icon:'dup',
    label: () => 'Make local', tip: () => 'Edit this pass on its own',
    when: (c,a) => !onTrack(c,a) && !!findPatternNote(c.s,tOf(c,a),a.at,a.n),
    whyNot: (c,a) => onTrack(c,a) || msg('chalk-none'),
    gen: () => null,
    run(c,a) {
      const t = tOf(c,a), hit = findPatternNote(c.s,t,a.at,a.n);
      const q = Cells.local(c.s,t,hit.part,hit.h.at);
      if (q.ops?.length) return q.ops;
      window.S88Host.say(whyNot = q.why || 'No room for another pattern');
      return false;
    } },
  { id: 'chalk.noteMove', args: { at: 'num', n: 'int', by: 'num?', up: 'int?', len: 'num?', t: 'int?' }, writes: WRITES, icon: 'hand',
    label: () => 'Move note', tip: () => 'Move or resize a song note directly on the Canvas',
    when: (c, a) => !onTrack(c, a) && (!!findPatternNote(c.s, tOf(c, a), a.at, a.n) || findStrokeNote(c.s, tOf(c, a), a.at, a.n) >= 0),
    whyNot: (c, a) => onTrack(c, a) || msg('chalk-none'),
    gen: () => null,
    run(c, a) {
      const t = tOf(c, a), tr = c.s.tracks[t], hit = findPatternNote(c.s, t, a.at, a.n);
      if (!hit) {
        const si = findStrokeNote(c.s, t, a.at, a.n);
        if (si < 0) return [];
        const ink = inkOf(tr);
        const moved = K.change([ink.strokes[si]], { by: a.by || 0, up: (a.up || 0) * 100 })[0];
        return withSync(c.s, [t], [set(t, { ...ink, strokes: ink.strokes.map((q, i) => (i === si ? moved : q)) })]);
      }
      const { p, pat, idx, div } = hit, orig = pat.notes[idx];
      const to = destination(c.s,t,hit,a.by || 0);
      if (!to) {
        window.S88Host.say(whyNot = 'No different pattern in the next cell');
        return false;
      }
      const rawStep = to.step;
      const newS = Math.max(0, Math.min(to.pat.len - 1, Math.round(rawStep)));
      const newO = Math.max(-50, Math.min(50, Math.round((rawStep - newS) * 100)));
      const maxN = tr.mode === 3 ? Math.max(0, M.padsOf(tr) - 1) : 127;
      const newN = Math.max(0, Math.min(maxN, orig.n + (a.up || 0)));
      const newL = a.len != null ? Math.max(0.05, Math.min(256, Math.round((a.len / div) * 1000) / 1000)) : orig.l;
      const moved = { ...orig, s:newS, o:newO, n:newN, l:newL };
      delete moved.ink;
      const path = ['tracks',t,'patterns'];
      if (p === to.p) return [O.set([...path,p,'notes',idx],moved)];
      return [O.remove([...path,p,'notes'],idx),
        O.insert([...path,to.p,'notes'],to.pat.notes.length,moved)];
    } },
  { id: 'chalk.noteRemove', args: { at: 'num', n: 'int', t: 'int?' }, writes: WRITES, icon: 'trash',
    label: () => 'Remove note', tip: () => 'Remove a song note directly on the Canvas',
    when: (c, a) => !onTrack(c, a) && (!!findPatternNote(c.s, tOf(c, a), a.at, a.n) || findStrokeNote(c.s, tOf(c, a), a.at, a.n) >= 0),
    whyNot: (c, a) => onTrack(c, a) || msg('chalk-none'),
    gen: () => null,
    run(c, a) {
      const t = tOf(c, a), hit = findPatternNote(c.s, t, a.at, a.n);
      if (!hit) {
        const si = findStrokeNote(c.s, t, a.at, a.n);
        if (si < 0) return [];
        const ink = inkOf(c.s.tracks[t]);
        return withSync(c.s, [t], [set(t, { ...ink, strokes: ink.strokes.filter((_, i) => i !== si) })]);
      }
      const next = hit.pat.notes.filter((_, i) => i !== hit.idx);
      return [O.set(['tracks', t, 'patterns', hit.p, 'notes'], next)];
    } },
  { id: 'chalk.set', args: { how: 'str?', hide: 'bool?', t: 'int?' }, writes: WRITES, icon,
    label: () => msg('chalk-set'), tip: () => msg('chalk-set-tip'), when: (c, a) => !onTrack(c, a) && (a.how == null || ['slide', 'keys'].includes(a.how)), whyNot: (c, a) => onTrack(c, a) || msg('chalk-bad'),
    gen: (c, r) => ({ how: r() < .5 ? 'slide' : 'keys' }),
    run(c, a) {
      const t = tOf(c, a), ink = inkOf(c.s.tracks[t]);
      const base = [set(t, { ...ink, ...a.how ? { how: a.how } : {}, ...a.hide != null ? { hide: a.hide ? 1 : 0 } : {} })];
      return ink.strokes.length ? withSync(c.s, [t], base) : base;
    } },
  { id: 'chalk.save', args: { t: 'int?' }, writes: ['tracks', 'scenes', 'sections'], icon: 'pPattern', needs: needsInk,
    label: () => msg('chalk-save'), tip: () => msg('chalk-save-tip'), when: (c, a) => !saveError(c, a), whyNot: saveError, gen: () => ({}),
    run(c, a) {
      let w = c.s; const ops = [];
      whyNot = '';
      for (const t of a.t != null ? [a.t] : K.drawn(c.s)) {
        if (K.saved(w, t)) continue;
        const r = K.write(w, t);
        if ('why' in r) { whyNot = r.why === 'full' ? msg('chalk-too-many') : r.why; window.S88Host.say(whyNot); return false; }
        ops.push(...r.ops); w = O.applyAll(w, r.ops);
      }
      return ops;
    } },
]);

function prunePut(put, fromBar, toBar) {
  const out = [];
  for (let i = 0; i < (put || []).length; i += 2) {
    const a = put[i], b = a + put[i + 1];
    if (b <= fromBar || a >= toBar) { out.push(a, put[i + 1]); continue; }
    if (a < fromBar) out.push(a, fromBar - a);
    if (b > toBar) out.push(toBar, b - toBar);
  }
  return out;
}
/** @param {any} s @param {number} t @param {number} fromBar @param {number} toBar @param {{ skipNotes?: boolean, barSteps?: number, fromStep?: number, toStep?: number }} [opts] */
function clearBarsOps(s, t, fromBar, toBar, opts = {}) {
  const tr = s?.tracks?.[t];
  if (!tr || tr.mode === 4 || !(toBar > fromBar)) return [];
  const ops = [];
  const barSixteenths = opts.barSteps || (/** @type {any} */ (window).S88Piece ? /** @type {any} */ (window).S88Piece.metre(s).bar : (s.meter ? (s.meter.num || 4) * 16 / (s.meter.den || 4) : 16));
  const fromSixteenths = opts.fromStep != null ? opts.fromStep : fromBar * barSixteenths;
  const toSixteenths = opts.toStep != null ? opts.toStep : toBar * barSixteenths;
  if (tr.chalk) {
    const ink = inkOf(tr);
    const nextStrokes = ink.strokes?.length ? K.clearRange(ink.strokes, fromSixteenths, toSixteenths, tr.mode === 3, K.all(s, t)) : ink.strokes;
    const nextPut = ink.put?.length ? prunePut(ink.put, fromBar, toBar) : ink.put;
    const strokesChanged = nextStrokes.length !== ink.strokes.length || !nextStrokes.every((q, i) => q === ink.strokes[i]);
    const putChanged = !O.equal(nextPut, ink.put);
    if (strokesChanged || putChanged) {
      ops.push(set(t, { ...ink, strokes: nextStrokes, put: nextPut }));
    }
  }
  if (!opts.skipNotes) {
    const div = M._internal?.DIV_STEPS?.[tr.div ?? 1] || 1;
    const cleared = new Set();
    let curSix = 0;
    for (let k = 0; k < (s.sections || []).length; ++k) {
      const sec = s.sections[k], secSix = (sec.bars || 4) * (sec.repeat || 1) * 16;
      const s0 = curSix, s1 = curSix + secSix;
      curSix = s1;
      if (s1 <= fromSixteenths + 1e-6 || s0 >= toSixteenths - 1e-6) continue;
      const sc = E.sceneOf(s, k), pi = sc?.pats?.[t] ?? -1, pat = pi >= 0 ? tr.patterns?.[pi] : null;
      if (!pat) continue;
      const lo = Math.max(0, fromSixteenths - s0) / div, hi = Math.min(secSix, toSixteenths - s0) / div;
      for (let off = 0; off < secSix / div; off += Math.max(1, pat.len)) {
        pat.notes.forEach((n, ni) => {
          const at = off + n.s;
          if (n.ink && n.s < pat.len && at >= lo - 1e-6 && at < hi - 1e-6) {
            const key = pi + ':' + ni;
            if (!cleared.has(key)) { cleared.add(key); ops.push(O.set(['tracks', t, 'patterns', pi, 'notes', ni, 'ink'], undefined)); }
          }
        });
      }
    }
  }
  return ops;
}

Object.assign(A, { chalk: { BOX: Object.keys(BOX), instrument, name, howOf, inkOf, clearBarsOps, prunePut, clip: null, why: () => whyNot, ready: () => Promise.all(['patches', 'kits'].map(k => L.presetsReady(k))) } });
})();
