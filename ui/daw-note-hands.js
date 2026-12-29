// WHAT A HAND DOES IN THE GRID (ui/daw-notes.js draws it and hands the presses on). The table is in the manual (ui/docs/notes.md) and
// is kept here in one place, for notes and for drums, for a pointer and for a finger:
//   a note is a note whichever tool is in hand (Select, Pencil, Brush): a press chooses it, a drag moves it, a drag on its right
//   edge makes it longer, a double press takes it out. Shift keeps a drag straight, Alt leaves the note and moves a copy, Cmd is
//   off the grid. A press on a note of the other hand brings that hand to the front
//   on the empty grid the tool says what happens: Select draws a box, Pencil writes one note as long as it is dragged, Brush a run
//   of them along the row. One stroke of the Line, or of the pencil with Shift, is a line: a run where nothing is, and where notes are they keep their rhythm and take the line. With Alt it writes the very key that is pressed, in the key or not. The Eraser takes out all it touches, and moves nothing
// While the hand is at it nothing is written: what it will be is worked out here and drawn, and what a note passes over on its way is
// left alone. Let go, it is one command, so one step of Undo; a second finger, and it has never been. Defines window.S88DawNoteHands.
(function () {
'use strict';
const M = window.S88, E = window.S88Edits, MAC = /Mac|iP(hone|ad|od)/.test(navigator.platform || '');
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), round2 = v => Math.round(v * 100) / 100;
const at = E.noteStart, FAR = 4, TWICE = 400; // (px before a press is a drag; ms between two presses that are a double press)
/** which tool a number is: roll.tool */
const TOOL = { PENCIL: 0, SELECT: 1, BRUSH: 3, ERASER: 4, SCISSORS: 5, GLUE: 6, LOUD: 7, LINE: 8 };
const own = e => !!(e.metaKey || e.ctrlKey && !MAC);
/** a pointer's shape, drawn: where it points is x, y */
const cursor = (path, x, y, or) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${path}" stroke="#fff" stroke-width="5"/><path d="${path}" stroke="#1c1e21" stroke-width="2"/></svg>`)}") ${x} ${y}, ${or}`;
const SHAPES = {
  [TOOL.PENCIL]: cursor('M3 21l1.500-5L16.500 4l3.500 3.500L8 19.500zM14 6.500l3.500 3.500', 3, 23, 'crosshair'),
  [TOOL.LINE]: cursor('M3 18l6-9 5 5 7-9', 3, 20, 'crosshair'),
  [TOOL.BRUSH]: cursor('M20 4l-9.500 9.500M8 12.500l3.500 3.500M8.500 13c-3 0-3.500 2.500-3.500 4 0 1.500-1 2.500-2 3 4 .8 8.500 0 8.500-4.500', 4, 22, 'crosshair'),
  [TOOL.ERASER]: cursor('M4 15L14 5l6 6-9 9H8zM9 10l6 6', 7, 21, 'cell'),
  [TOOL.SCISSORS]: cursor('M7 3.500l10 13M17 3.500l-10 13M6 16a2.500 2.500 0 1 0 .1 0zM18 16a2.500 2.500 0 1 0 .1 0z', 13, 4, 'col-resize'),
  [TOOL.GLUE]: cursor('M2.500 9h7v6h-7zM14.500 9h7v6h-7zM9.500 12h5', 13, 13, 'cell'), [TOOL.LOUD]: 'ns-resize', [TOOL.SELECT]: 'default',
};

window.S88DawNoteHands = g => {
const { U } = g;
/** the last press that was only a press, for the second of two */ let tap = null;
/** what is chosen was written just now, and nobody has touched it since */ let born = false;
/** x: the open editor (ui/daw-notes.js) */
return x => {
  const { cv, drum, tr } = x, mono = tr.mode === 1 || tr.mode === 2, notes = () => x.pat().notes, wide = n => drum ? 1 : n.l;
  /** what is drawn in place of the pattern while a hand is at it: { notes, on, out } */ let shown = null;
  /** where the pointer is, and what a press there would do */ let ghost = null;
  /** Alt on the empty grid: the very key that is pressed, whatever the track is locked to */ let alt = false;
  const place = p => { const s = clamp(Math.round(p), 0, x.grid - 1); return { s, o: clamp(Math.round((p - s) * 100), -100, 100) }; };
  const beats=x.attackGrid;
  /** @param {number} s */
  function nearestIndex(s) {
    let lo=0,hi=beats.length;
    while(lo<hi) { const mid=(lo+hi)>>>1; if(beats[mid].s<s) lo=mid+1; else hi=mid; }
    return lo && (lo===beats.length || s-beats[lo-1].s<=beats[lo].s-s)?lo-1:lo;
  }
  /** @param {number} s */
  const nearest=s=>beats[nearestIndex(s)];
  const cell = s => { if(beats) return beats.length?nearest(s).s:x.grid; const k = x.snap() || 1; return round2(Math.floor(s / k + 1e-6) * k); };
  // Keep the requested key for the command (it reports a miss), preview the reachable one.
  const preview = (s, n) => x.pitch?.on ? x.pitch.nearest(place(s).s, n) : n;
  /** NEXT as it will be when the rule has seen it, with the notes ON chosen */
  const seen = (next, on) => {
    if (x.pitch?.on) for (const i of on) {
      const q = next[i];
      next[i] = { ...q, n: x.pitch.nearest(q.s, q.n) };
    }
    const { cut, gone } = E.overlaps(notes(), next, tr.mode), l = next.slice(), had = new Set(on), out = new Set(gone), idx = new Set();
    for (const [i, len] of cut) l[i] = { ...l[i], l: len };
    const left = l.filter((_, i) => { if (out.has(i)) return false; return true; });
    let k = 0; l.forEach((_, i) => { if (out.has(i)) return; if (had.has(i)) idx.add(k); ++k; });
    shown = { notes: left, on: idx, out: new Set() };
  };
  /** is it all as it was at the last look? Then a hand that has moved within one step of the grid has nothing to do */
  const unmoved = () => {
    let was = [];
    return (...now) => { const same = now.length === was.length && now.every((v, i) => v === was[i]); was = now; return same; };
  };
  const fresh = (s, n, l, like = {}) => ({ v: beats?.length?clamp(Math.round(100*nearest(s).weight),1,127):100, p: 100, r: 1, c: 0, g: 0, a: 0, ...like, ...place(s), n, l });
  /** the keys a hand asks for at a step, drawn to the track's lock (ui/os/app/lock.js): [{ n, x }], each once. With the grid let go (own) the lock is too */
  const locked = (s, ns, free = alt) => (free ? ns.map(n => ({ n })) : ns.map(n => x.lock(s, n)).filter((q, i, l) => l.findIndex(z => z.n === q.n) === i));
  /** a note that is there, at another key: the few cents that a lock gave it are the old key's */
  const rekeyed = (f, q) => { const { b, ...rest } = f.x || {}, held = b && b.length > 2 ? { b } : q.x || {}, all = { ...rest, ...held }; return { n: q.n, ...(f.x || q.x ? { x: all } : {}) }; };
  /** the last so many notes are chosen: those just written */
  const chooseLast = k => { const all = notes().length; x.run('sel.set', { idxs: Array.from({ length: k }, (_, i) => all - k + i) }); };
  const add = (list, label) => x.run('note.add', { notes: list.map(({ s, o, n, l, v, p, c, r, g: slide, a, rv, f, j, w, ph, cl, x: curves }) => ({ s, o, n, l, v, p, c, r, g: slide, a, rv, f, j, w, ph, cl, ...(curves ? { x: curves } : {}) })) }, null, label);
  /** is this the second press of two, in the same place? */
  const twice = (kind, s, n) => {
    const now = performance.now(), is = !!tap && tap.kind === kind && now - tap.when < TWICE && tap.key === x.key && Math.abs(tap.s - s) < 0.01 && tap.n === n;
    tap = is ? null : { kind, when: now, key: x.key, s, n };
    return is;
  };

  // ---- the edge of a note: just inside it, and, of one that is chosen, just outside too, but for a tool that writes there
  const edge = (w, touch) => {
    if (drum) return -1;
    const l = notes(), writes = x.tool() === TOOL.PENCIL || x.tool() === TOOL.BRUSH, out = writes ? 0 : touch ? 16 : 6, sel = x.sel(); // (past its end the pencil writes the next one)
    for (const i of sel) { const n = l[i]; if (!n || x.rowOf(n.n) !== x.rowOf(w.n)) continue; const end = x.x(at(n) + n.l), long = n.l * x.sw(), d = w.X - end; if (d <= out && d > -Math.min(touch ? 16 : 9, long / 3)) return i; }
    if (touch) return -1;
    const i = x.hit(w), n = l[i];
    return i >= 0 && (at(n) + n.l) * x.sw() - w.X < Math.min(8, n.l * x.sw() / 3) ? i : -1;
  };

  // ---- a note
  function onNote(ev, w, i, long) {
    const base = notes(), n0 = base[i], had = x.sel().includes(i), shift = ev.shiftKey, group = had ? x.sel().slice() : shift ? x.sel().concat(i) : [i];
    if (!had && !shift) x.run('sel.set', { idxs: [i] });
    if (!long) x.hear(n0.n, n0.v);
    const first = group.map(k => base[k]), r0 = x.rowOf(n0.n), rows = first.map(f => x.rowOf(f.n));
    const early = Math.min(...first.map(at)), late = Math.min(...first.map(f => x.len(f.n) - 1 - f.s)), up = Math.min(...rows), low = Math.max(...rows);
    let going = false, straight = '', last = n0.n, done = null;
    const as = unmoved();
    x.drag(ev, e => {
      const p = x.where(e), dx = p.X - w.X, dy = p.Y - w.Y, k = own(e) ? 0 : x.snap();
      if (!going && Math.hypot(dx, dy) < FAR) return false;
      if (!going) { going = true; if (!had && shift) x.run('sel.set', { idxs: group }); }
      if (long) {
        const end = at(n0) + n0.l, to = k ? Math.max(at(n0) + Math.min(k, 1), Math.round(p.s / k) * k) : p.s, least = k ? Math.min(k, 1) : 0.1, dl = (p.s > x.grid - 0.01 ? x.grid : to) - end;
        if (as(dl, least)) return false;
        const by = new Map(group.map((q, j) => [q, clamp(round2(first[j].l + dl), Math.min(least, first[j].l), Math.max(0.1, x.grid - at(first[j])))]));
        done = () => { x.run('notes.set', { to: group.map(q => [q, { l: by.get(q) }]) }, null, 'CHANGE NOTE LENGTH'); U.len = by.get(i); };
        return seen(base.map((n, q) => by.has(q) ? { ...n, l: by.get(q) } : n), group);
      }
      straight = e.shiftKey ? straight || (Math.abs(dx) >= Math.abs(dy) ? 'along' : 'up') : '';
      const raw = straight === 'up' ? 0 : p.s - w.s, ds = clamp(k && beats?.length && raw ? round2(nearest(at(n0)+raw).s-at(n0)) : k ? Math.round(raw / k) * k : round2(raw), -early, Math.max(0, late));
      const r1 = straight === 'along' ? r0 : clamp(r0 + x.rowOf(p.n) - x.rowOf(w.n), r0 - up, x.rows.length - 1 - (low - r0)), by = x.rows[r1] - x.rows[r0];
      if (as(ds, r1, own(e), !!e.altKey)) return false;
      const moved = first.map(f => {
        const pos = Number.isInteger(ds) ? { s: f.s + ds } : place(at(f) + ds);
        if (!by) return { ...f, ...pos };
        const q = drum ? { n: x.rows[x.rowOf(f.n) + r1 - r0] } : own(e) ? { n: f.n + by } : x.lock(pos.s, f.n + by);
        return { ...f, ...pos, ...rekeyed(f, q) };
      });
      const lead = moved[group.indexOf(i)], now0 = preview(lead.s, lead.n);
      if (now0 !== last) { last = now0; x.hear(last, n0.v); if (drum) U.pad = x.rows[r1]; }
      if (e.altKey) {
        done = () => { add(moved, 'COPY NOTES'); chooseLast(moved.length); };
        return seen(base.concat(moved), moved.map((_, j) => base.length + j));
      }
      done = ds || by ? () => x.run('notes.set', { to: group.map((q, j) => [q, { s: moved[j].s, o: moved[j].o || 0, n: moved[j].n, ...('x' in moved[j] ? { x: moved[j].x } : {}) }]) }, null, 'MOVE NOTES') : null;
      const now = new Map(group.map((q, j) => [q, moved[j]]));
      seen(base.map((n, q) => now.get(q) || n), group);
    }, () => {
      shown = null;
      if (going) { tap = null; done?.(); return; }
      if (shift) { tap = null; x.run('sel.toggle', { i }); return; }
      // (a step of a drum is on or off: what the pencil writes with a press, it takes out with a press)
      if (drum && !long && (x.tool() === TOOL.PENCIL || x.tool() === TOOL.BRUSH)) { x.run('notes.erase', { idxs: [i] }); return; }
      if (twice('note', at(n0), n0.n)) { x.run('notes.erase', { idxs: [i] }); return; }
      if (had && group.length > 1) x.run('sel.set', { idxs: [i] });
    });
  }

  // ---- the empty grid
  function box(ev) {
    const w = x.where(ev), was = ev.shiftKey ? x.sel().slice() : [];
    x.lasso(ev, was, () => {
      if (x.tool() !== TOOL.SELECT || own(ev) || !twice('empty', cell(w.s), w.n)) return false;
      write(cell(w.s), w.n, x.pitches(w.n)); return true;
    });
  }
  const usual = () => drum ? 1 : Math.max(U.len || Math.max(2, x.snap()), 0.1);
  /** as long as a new note at S is. A bar that has begun with the rhythm of the bar before it, or of the one two before, goes on with that
   * rhythm; else it is as long as the last one drawn. The ghost under the pointer shows it before the press */
  function long(s) {
    const bar = x.bar?.() || 0, was = usual(); if (drum || !bar) return was;
    const from = Math.floor(s / bar + 1e-6) * bar, of = a => notes().filter(q => at(q) >= a - 0.01 && at(q) < a + bar - 0.01).map(q => [round2(at(q) - a), q.l]).sort((a, b) => a[0] - b[0]);
    const mine = of(from).filter(q => q[0] < s - from - 0.01);
    for (const back of [2, 1]) {
      const a = from - back * bar; if (a < 0) continue;
      const l = of(a), here = l.find(q => Math.abs(q[0] - (s - from)) < 0.01), before = l.filter(q => q[0] < s - from - 0.01);
      if (here && before.length === mine.length && mine.every((q, i) => Math.abs(q[0] - before[i][0]) < 0.01 && Math.abs(q[1] - before[i][1]) < 0.1)) return here[1];
    }
    return was;
  }
  function write(s, n, ns = [n]) {
    if (s >= x.len(n)) return;
    const l = round2(Math.min(usual(), x.len(n) - s)), list = locked(s, ns).map(q => fresh(s, q.n, l, q.x && { x: q.x }));
    born = true;
    if (add(list) === false) return;
    chooseLast(list.length); list.forEach(q => x.hear(preview(q.s, q.n)));
  }
  function pencil(ev, w) {
    const s = cell(w.s), { n } = w; if (s >= x.len(n)) return;
    const base = notes(), ns = drum || mono ? [n] : x.pitches(n), keys = drum ? [{ n }] : locked(s, ns), room = x.len(n) - s;
    let l = round2(Math.min(long(s), room)), drawn = false;
    const make = () => { const list = keys.map(q => fresh(s, q.n, l, q.x && { x: q.x })); seen(base.concat(list), list.map((_, j) => base.length + j)); return list; };
    let list = make(); if (drum) U.pad = n;
    keys.forEach(q => x.hear(preview(s, q.n)));
    x.drag(ev, e => {
      if (drum) return false;
      const p = x.where(e), k = own(e) ? 0 : x.snap() || 0.25, was = l;
      if (!drawn && Math.abs(p.X - w.X) < FAR + 1) return false;
      drawn = true;
      const to = p.s > x.grid - 0.01 ? x.grid : k ? (Math.floor(p.s / k + 1e-6) + 1) * k : p.s;
      l = clamp(round2(to - s), k || 0.1, room);
      if (l === was) return false;
      list = make();
    }, () => { shown = null; born = true; if (add(list) === false) return; chooseLast(list.length); if (drawn && !drum) U.len = l; tap = { kind: 'born', when: performance.now(), key: x.key, s, n }; });
  }
  function brush(ev, w, line=false) {
    const base = notes(), k = x.snap() || 1, laid = new Map(), free = (s, n) => s < x.len(n) && !base.some(q => q.n === n && (drum ? Math.abs(at(q) - s) < 0.13 : s >= at(q) - 0.005 && s < at(q) + q.l - 0.005));
    if(beats && !beats.length) return;
    let last = { s: cell(w.s), n: w.n };
    const row = w.n; if (drum) U.pad = row;
    const dab = (s, n0) => {
      const [{ n, x: cents }] = drum ? [{ n: n0 }] : locked(s, [n0]), key = s + ':' + n;
      if (laid.has(key) || !free(s, n) || !beats && !drum && [...laid.values()].some(q => q.n === n && Math.abs(at(q) - s) < k - 0.01)) return;
      const next=beats && beats[nearestIndex(s)+1];
      const len=drum?1:round2(Math.min(k,x.len(n)-s,next?next.s-s:k));
      laid.set(key, fresh(s,n,len,cents && { x: cents }));
    };
    const make = () => {
      const list = [...laid.values()];
      seen(base.concat(list.map(q => ({ ...q, n: preview(q.s, q.n) }))), []);
    };
    const sound = (s, n) => x.hear(preview(s, drum ? n : locked(s, [n])[0].n));
    dab(last.s, row); sound(last.s, row); make();
    x.drag(ev, e => {
      const p = x.where(e), s1 = cell(p.s), n1 = line || e.shiftKey ? p.n : row;
      if (s1 === last.s && n1 === last.n) return false;
      const many = Math.round(Math.abs(s1 - last.s) / k), a = x.rowOf(last.n), b = x.rowOf(n1);
      if(beats && s1!==last.s) {
        const end=nearestIndex(s1), dir=Math.sign(s1-last.s);
        for(let j=nearestIndex(last.s);j!==end;) {
          j+=dir;
          const s=beats[j].s;
          dab(s,x.rows[Math.round(a+(b-a)*(s-last.s)/(s1-last.s))]);
        }
      } else for (let j = 1; j <= many; ++j) dab(round2(last.s + (s1 - last.s) * j / many), x.rows[Math.round(a + (b - a) * j / many)]);
      if (s1===last.s && n1 !== last.n) dab(s1, n1);
      if (n1 !== last.n) sound(s1, n1);
      last = { s: s1, n: n1 }; make();
    }, () => { shown = null; const list = [...laid.values()]; if (!list.length) return; x.run('sel.set', { idxs: [] }); add(list, 'ADD NOTES WITH THE BRUSH'); });
  }
  /** a line over notes that are there: a stroke with the pencil and Shift from where one of them sounds. They keep their rhythm and take
   *  its pitches: those that are chosen, where several are, or else all it passes. Not moved: it is a press on that note */
  function shape(ev, w, i) {
    const base = notes(), sel = x.sel(), only = sel.length > 1 && sel.some(j => at(base[j]) <= w.s + 0.01 && at(base[j]) + base[j].l > w.s) ? sel.slice() : null, // (chosen notes elsewhere are not what is drawn on)
      r2 = v => Math.round(v * 100) / 100, pitch = Y => x.rows[clamp(Math.floor(Y / x.RH()), 0, x.rows.length - 1)];
    const starts = [...new Set(base.filter((_, j) => !only || only.includes(j)).map(n => r2(at(n))))].sort((a, b) => a - b), from = starts.filter(s => s <= w.s + 0.01).pop() ?? w.s, laid = new Map([[from, w.Y]]);
    let last = w, going = false, to = [], line = [];
    const as = unmoved();
    x.drag(ev, e => {
      const p = x.where(e);
      if (!going && Math.hypot(p.X - w.X, p.Y - w.Y) < FAR) return false;
      going = true;
      if (Math.abs(p.s - w.s) < 1) laid.set(from, p.Y); // (straight up or down: the first one goes along)
      for (const s of starts) { const m = s + 0.5, a = Math.min(last.s, p.s), b = Math.max(last.s, p.s); if (s !== from && m >= a && m <= b) laid.set(s, b - a < 0.001 ? p.Y : last.Y + (p.Y - last.Y) * (m - last.s) / (p.s - last.s)); } // (at the middle of its first step, where a hand aims)
      last = p;
      line = [...laid].map(([s, Y]) => [s, pitch(Y)]).sort((a, b) => a[0] - b[0]);
      if (as(...line.flat())) return false;
      to = window.S88App.shaped(base, line, (s, n) => locked(s, [n])[0], only);
      const now = new Map(to), on = base.map((_, j) => j).filter(j => laid.has(r2(at(base[j]))) && (!only || only.includes(j)));
      seen(base.map((n, j) => now.has(j) ? { ...n, ...now.get(j) } : n), on);
      const top = base[on.at(-1)]; if (top) x.hear(preview(top.s, (now.get(on.at(-1)) || top).n));
    }, () => { shown = null; if (going) { if (to.length) x.run('notes.shape', { line, ...(only && { idxs: only }) }); } else if (i >= 0 && twice('note', at(base[i]), base[i].n)) x.run('notes.erase', { idxs: [i] }); else if (i >= 0) x.run('sel.toggle', { i }); });
  }
  /** a run: a stroke with the pencil and Shift. A note for each length of the last one, at the pitch where the stroke passes its middle */
  function stroke(ev, w) {
    if(beats) return brush(ev,w,true);
    const base = notes(), s0 = cell(w.s), room = x.len(w.n) - s0; if (room <= 0) return;
    const k = round2(Math.min(long(s0), room)), laid = new Map();
    /** is there something new in it since it was last drawn? */ let more = false;
    const lay = (j, Y) => {
      if (j < 0 || (j + 1) * k > room + 0.005) return;
      const row = clamp(Math.floor(Y / x.RH()), 0, x.rows.length - 1), s = round2(s0 + j * k), [q] = locked(s, [x.rows[row]]), had = laid.get(j);
      if (had?.n === q.n) return;
      if (base.some(o => o.n === q.n && s < at(o) + o.l - 0.005 && s + k > at(o) + 0.005)) return;
      laid.set(j, fresh(s, q.n, k, q.x && { x: q.x })); more = true; x.hear(preview(s, q.n));
    };
    const make = () => { const list = [...laid.values()]; seen(base.concat(list), list.map((_, j) => base.length + j)); return list; }, of = p => (p.s - s0) / k;
    let last = w;
    lay(0, w.Y); make();
    x.drag(ev, e => {
      const p = x.where(e), a = of(last), b = of(p);
      // (the middles that were passed since the last look, each at the height it was passed; and the one it is on its way to)
      for (let j = Math.max(1, Math.ceil(a - 0.45)); j + 0.45 <= b; ++j) lay(j, last.Y + (p.Y - last.Y) * (b === a ? 1 : clamp((j + 0.5 - a) / (b - a), 0, 1)));
      const j = Math.floor(b); if (j > 0 && !laid.has(j)) lay(j, p.Y);
      for (const q of [...laid.keys()]) if (q > j) { laid.delete(q); more = true; } // (back again: it takes them up)
      last = p;
      if (!more) return false;
      more = false; make();
    }, () => { shown = null; const list = [...laid.values()]; if (add(list, 'DRAW A RUN') !== false) chooseLast(list.length); });
  }
  function eraser(ev) {
    const out = new Set(); let last = x.where(ev), had = -1;
    const rub = to => {
      const many = Math.max(1, Math.ceil(Math.hypot(to.X - last.X, to.Y - last.Y) / 5));
      for (let j = 0; j <= many; ++j) { const X = last.X + (to.X - last.X) * j / many, Y = last.Y + (to.Y - last.Y) * j / many; for (const i of x.under(X, Y)) out.add(i); }
      last = to;
      if (out.size === had) return false;
      had = out.size;
      shown = { notes: notes(), on: new Set(), out };
      return true;
    };
    rub(last);
    x.drag(ev, e => rub(x.where(e)), () => { shown = null; if (out.size) x.run('notes.erase', { idxs: [...out] }); });
  }

  /** a press. True: the hand has it */
  function down(ev, w, i, touch) {
    const z = x.tool(), box1 = own(ev) && i < 0; ghost = null; born = false; alt = !!ev.altKey;
    if (z === TOOL.ERASER) return eraser(ev);
    if (box1) return box(ev);
    if (z === TOOL.SCISSORS) { if (i >= 0) x.run('note.split', { i, at: cutAt(w) }); return; }
    if (z === TOOL.GLUE) { if (i >= 0) x.run('note.join', { i }); return; }
    if (z === TOOL.LOUD) return i >= 0 ? x.louder(ev, i) : box(ev);
    if ((z === TOOL.LINE || z === TOOL.PENCIL && ev.shiftKey) && !drum && !alt && (i >= 0 || notes().some(n => at(n) <= w.s + 0.01 && at(n) + n.l > w.s + 0.01))) return shape(ev, w, i);
    if (z === TOOL.LINE && !drum) return stroke(ev, w);
    const end = edge(w, touch);
    if (end >= 0) return onNote(ev, w, end, true);
    if (i >= 0) { if (drum) U.pad = w.n; return onNote(ev, w, i, false); }
    // (a note of the other hand: that hand comes to the front. With Alt a note is written on it)
    if (!alt && x.other?.(w)) return;
    if (z === TOOL.PENCIL) return ev.shiftKey && !drum ? stroke(ev, w) : pencil(ev, w);
    if (z === TOOL.BRUSH) return brush(ev, w);
    return box(ev);
  }
  const cutAt = w => { const k = x.snap() || 1; return Math.round(w.s / k) * k; };

  /** the pointer goes over the grid: its shape, and the ghost of what a press will write. True: it is to be drawn again */
  function over(ev) {
    alt = !!ev.altKey;
    const w = x.where(ev), z = x.tool(), i = x.hit(w), any = ![TOOL.ERASER, TOOL.SCISSORS, TOOL.GLUE, TOOL.LOUD].includes(z), was = JSON.stringify(ghost);
    const end = any && z !== TOOL.LINE ? edge(w) : -1, empty = i < 0 && end < 0;
    cv.style.cursor = end >= 0 ? 'ew-resize' : i >= 0 && any && z !== TOOL.LINE ? ev.altKey ? 'copy' : 'move' : own(ev) ? 'crosshair' : SHAPES[z] || 'default';
    ghost = null;
    if (empty && !own(ev) && (z === TOOL.PENCIL || z === TOOL.BRUSH || z === TOOL.LINE)) {
      const s = cell(w.s), l = z === TOOL.BRUSH ? drum ? 1 : x.snap() || 1 : long(s);
      if (s < x.len(w.n)) ghost = { notes: (z === TOOL.PENCIL && !drum && !mono ? x.pitches(w.n, true) : [w.n]).map(n => (drum ? n : preview(s, locked(s, [n])[0].n))).map(n => ({ s, n, l: Math.min(l, x.len(n) - s) })), run: z === TOOL.BRUSH };
    } else if (z === TOOL.SCISSORS && i >= 0 && !drum) { const q = notes()[i], c = cutAt(w); if (c > at(q) && c < at(q) + q.l) ghost = { cut: c, n: q.n }; }
    else if (z === TOOL.ERASER && i >= 0) ghost = { out: i };
    return JSON.stringify(ghost) !== was;
  }
  return {
    /** (the next note goes beside one just written: the bin and the dots may not stand there) */
    get born() { return born; },
    down, over, edge, write, long, TOOL,
    /** what is drawn now: the pattern's notes, or what they will be */
    /** what a menu's choice would make of it (ui/daw-note-menu.js), or null */
    preview(l) { shown = l && { on: new Set(), ...l }; },
    now: () => shown || { notes: notes(), on: new Set(x.sel()), out: new Set(ghost?.out == null ? [] : [ghost.out]) },
    get ghost() { return shown ? null : ghost; }, get busy() { return !!shown; },
    away() { const had = !!ghost; ghost = null; return had; }, quit() { shown = null; ghost = null; tap = null; },
  };
};
};
window.S88DawNoteHands.TOOL = TOOL;
})();
