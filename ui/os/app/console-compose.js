// STELLATE 88 core: THE CONSOLE as a place to compose (docs/STELLATE88.md 54): a cursor in the pattern being worked
// on, moved a note, a beat, a bar or a phrase at a time (the rotor), everything it lands on heard and said; a selection
// heard; the notes written as a line (os/music/phrase.js: the pattern languages' way, intervals, or a tracker's rows),
// shown to edit and written back, one undo step a line; the moves a phrase takes (up, step, oct, inv, rev, harm); and
// after each, what to do next as numbered links (a number typed follows one). What the surfaces draw beside it (the
// little roll): A.consolePreview. The console itself: os/app/console.js.
(function () {
'use strict';
const Host = window.S88Host;
const C = window.S88C, Doc = window.S88Doc, M = window.S88;
const A = window.S88App;
const U = window.S88State.U;
const PH = window.S88Phrase;
const K = A.consoleParts; // (os/app/console.js: its words, its log, where it is)
const BAR = 16, UNITS = /** @type {Record<string, number>} */ ({ note: 0, step: 1, beat: 4, bar: 16, phrase: 64 });
const STYLE_KEY = 's88.console.style';
const store = (() => { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; } })();
const cur = () => { const co = U.console; if (!co.cur) co.cur = { at: 0, unit: 'beat', sel: null, style: (store && store.getItem(STYLE_KEY)) || 'notes' }; return co.cur; };

// ============================================================ the pattern being worked on
/** @param {number} t */
const whereOf = t => { const tr = M.song.tracks[t]; if (!tr || !tr.patterns) return null; const p = A.patternIndex(t), pat = tr.patterns[p]; return pat ? { t, tr, p, pat, drum: tr.mode === 3 } : null; };
const where = () => whereOf(K.trackHere());
const keyOf = () => ({ key: M.song.key | 0, scale: (M.SCALES && M.scaleSteps(String(M.song.scale))) || String(M.song.scale || 'MAJOR') });
const lenOf = (/** @type {{ pat: {len: number} }} */ w) => Math.max(1, w.pat.len | 0 || BAR);
/** the span the cursor's unit covers: a note (from its start to the next), or the unit it is in */
const unitSpan = (/** @type {any} */ w) => {
  const c = cur(), L = lenOf(w);
  if (c.unit === 'note') { const ss = [...new Set(w.pat.notes.map((/** @type {any} */ x) => Math.floor(x.s)))].sort((a, b) => a - b); const s = ss.filter(x => x <= c.at).pop(); const from = s != null ? s : 0, nx = ss.find(x => x > from); return [from, nx != null ? nx : Math.min(L, from + 4)]; }
  const u = UNITS[c.unit] || 4, from = Math.floor(c.at / u) * u; return [from, Math.min(L, from + u)];
};
/** what is worked on: the selection, else the cursor's unit */
const span = (/** @type {any} */ w) => cur().sel || unitSpan(w);
/** the notes starting in [a, b), their place in the pattern too @param {any} w @param {number[]} sp */
const notesIn = (w, sp) => w.pat.notes.map((/** @type {any} */ x, /** @type {number} */ i) => ({ x, i })).filter((/** @type {any} */ o) => o.x.s >= sp[0] && o.x.s < sp[1]);
/** a span in words: "BAR 2 BEAT 3", "BARS 1 TO 2" */
const spanName = (/** @type {number[]} */ sp) => {
  const [a, b] = sp, bar = (/** @type {number} */ s) => Math.floor(s / BAR) + 1, beat = (/** @type {number} */ s) => Math.floor((s % BAR) / 4) + 1;
  if (b - a >= BAR && a % BAR === 0 && b % BAR === 0) return b - a === BAR ? 'BAR ' + bar(a) : 'BARS ' + bar(a) + ' TO ' + bar(b - 1);
  return 'BAR ' + bar(a) + ' BEAT ' + beat(a) + (a % 4 ? ' +' + (a % 4) : '') + (b - a > 4 ? ' TO BAR ' + bar(b - 1) + ' BEAT ' + beat(b - 1) : '');
};
/** the span written in the console's style @param {any} w @param {number[]} sp */
const text = (w, sp) => {
  const ns = notesIn(w, sp).map((/** @type {any} */ o) => ({ s: o.x.s, n: o.x.n, l: o.x.l })), k = keyOf(), st = cur().style;
  if (w.drum) return ns.length ? ns.map((/** @type {any} */ x) => 'PAD ' + (x.n + 1) + '@' + (x.s - sp[0])).join(' ') : '~';
  if (st === 'tracker') return PH.writeTracker(ns, { key: k.key, from: sp[0], steps: sp[1] - sp[0] });
  return PH.write(ns, { key: k.key, from: sp[0], steps: sp[1] - sp[0], mode: st === 'intervals' ? 'interval' : undefined, scale: /** @type {any} */ (k.scale) });
};
/** hear a span on the track, from its start @param {any} w @param {number[]} sp @param {{ s: number, n: number, l: number }[]} [ns] */
const hear = (w, sp, ns) => { const notes = (ns || notesIn(w, sp).map((/** @type {any} */ o) => o.x)).map(x => Object.assign({}, x, { s: x.s - sp[0] })); if (notes.length && A.hearPattern) A.hearPattern(w.t, { len: Math.max(1, sp[1] - sp[0]), notes }); };
/** say a span and hear it @param {any} w @param {number[]} sp */
const tell = (w, sp) => { K.out(spanName(sp) + ': ' + text(w, sp)); hear(w, sp); };
/** what to do next, as numbered links: a number typed runs its line @param {[string, string][]} ls */
const links = ls => { U.console.links = ls.map(l => ({ label: l[0], line: l[1] })); K.out(ls.map((l, i) => '[' + (i + 1) + '] ' + l[0]).join('  ')); };
K.links = links;
const NEXT = /** @type {[string, string][]} */ ([['HEAR', 'hear'], ['SHOW', 'show'], ['UNDO', 'undo'], ['NEXT', '>']]);

/** one undo step named by the line, whatever ran @param {string} label @param {() => void} f */
const step = (label, f) => { const h0 = Doc.history.length; Doc.seal(); Doc.begin(); try { f(); } finally { Doc.end(); Doc.collapse(h0, label.slice(0, 32)); } };
// A pitch change at a single onset keeps the player's timing and expression.
// Never guess which voice of a chord to change.
/** @param {{ x: Note, i: number }[]} old @param {{ s: number, n: number, l: number }[]} notes */
function pitchTargets(old, notes) {
  const unique = new Map(), seen = new Set();
  for (const o of old) unique.set(o.x.s, unique.has(o.x.s) ? null : o);
  for (const n of notes) {
    if (seen.has(n.s) || unique.get(n.s)?.x.l !== n.l) unique.delete(n.s);
    seen.add(n.s);
  }
  return unique;
}
/** write notes into [a, b) in place of those there (a note there before, at its place and pitch and as long: kept as it
 * was, its level and the rest) @param {any} w @param {number[]} sp @param {{ s: number, n: number, l: number }[]} ns @param {string} label */
const put = (w, sp, ns, label) => {
  if (U.track !== w.t) C.exec('track.select', { t: w.t });
  const old = notesIn(w, sp), keep = new Set(), add = [], targets = pitchTargets(old, ns);
  const edits = [];
  for (const x of ns) {
    const target = targets.get(x.s);
    if (!target) continue;
    keep.add(target.i);
    if (target.x.n !== x.n) edits.push({ i: target.i, n: x.n });
  }
  for (const x of ns) { if (targets.has(x.s)) continue; const o = old.find((/** @type {any} */ q) => !keep.has(q.i) && Math.abs(q.x.s - x.s) < 0.01 && q.x.n === x.n && Math.max(1, Math.round(q.x.l)) === x.l); if (o) keep.add(o.i); else add.push(x); }
  const gone = old.filter((/** @type {any} */ o) => !keep.has(o.i)).map((/** @type {any} */ o) => o.i).sort((a, b) => b - a);
  step(label, () => { for (const edit of edits) C.exec('note.edit', edit); for (const i of gone) C.exec('note.remove', { i }); if (add.length) C.exec('note.add', { notes: add.map(x => ({ s: x.s, n: x.n, l: x.l, v: 100 })) }); });
};
const need = () => { const w = where(); if (!w) { K.err('NO PATTERN HERE: in track NAME FIRST'); return null; } return w; };

const W = K.WORDS;
Object.assign(W, {
  unit: (/** @type {string[]} */ ws) => { const u = (ws[0] || '').toLowerCase(); if (!(u in UNITS)) return K.out('THE CURSOR MOVES A ' + cur().unit.toUpperCase() + '. unit note, step, beat, bar OR phrase');
    cur().unit = u; K.out('A ' + u.toUpperCase() + ' AT A TIME'); },
  '>': (/** @type {string[]} */ ws) => move(+(ws[0] || 1)), '<': (/** @type {string[]} */ ws) => move(-(ws[0] || 1)),
  next: (/** @type {string[]} */ ws) => move(+(ws[0] || 1)), prev: (/** @type {string[]} */ ws) => move(-(ws[0] || 1)),
  at: (/** @type {string[]} */ ws) => { const w = need(); if (!w) return; const m = /^(bar|beat|step)?\s*(\d+)$/.exec(ws.join(' ').toLowerCase()); if (!m) return K.err('at bar 3, at beat 5, at step 12');
    const k = +m[2], s = m[1] === 'bar' ? (k - 1) * BAR : m[1] === 'beat' ? (k - 1) * 4 : k; cur().at = Math.max(0, Math.min(lenOf(w) - 1, s)); cur().sel = null; tell(w, unitSpan(w)); },
  sel: (/** @type {string[]} */ ws) => {
    const w = need(); if (!w) return; const c = cur(), a = ws.join(' ').toLowerCase(), L = lenOf(w);
    if (a === 'none') { c.sel = null; return K.out('NOTHING SELECTED'); }
    if (a === 'all') c.sel = [0, L];
    else if (a === '+' || a === '-') { const u = c.unit === 'note' ? 4 : UNITS[c.unit], s0 = c.sel || unitSpan(w); c.sel = a === '+' ? [s0[0], Math.min(L, s0[1] + u)] : [s0[0], Math.max(s0[0] + 1, s0[1] - u)]; }
    else { const m = /^(?:(bar|beat|step)s?\s+)?(\d+)(?:\s*(?:-|to)\s*(\d+))?$/.exec(a);
      if (!a) c.sel = unitSpan(w);
      else if (!m) return K.err('sel, sel bar 3, sel 2-4 (in ' + c.unit + 'S), sel all, sel +, sel none');
      else { const u = m[1] ? UNITS[m[1]] : c.unit === 'note' ? BAR : UNITS[c.unit], x = +m[2], y = m[3] ? +m[3] : x; const sa = m[1] === 'step' ? x : (Math.min(x, y) - 1) * u, sb = m[1] === 'step' ? y + 1 : Math.max(x, y) * u; c.sel = [Math.max(0, sa), Math.min(L, sb)]; c.at = c.sel[0]; } }
    tell(w, /** @type {number[]} */ (c.sel)); links([['HEAR', 'hear'], ['SHOW', 'show'], ['UP AN OCTAVE', 'oct 1'], ['A THIRD ABOVE', 'harm']]);
  },
  hear: (/** @type {string[]} */ ws) => { const w = need(); if (!w) return; const sp = ws[0] === 'all' ? [0, lenOf(w)] : span(w); hear(w, sp); K.out('HEARING ' + spanName(sp)); },
  show: (/** @type {string[]} */ ws) => { const w = need(); if (!w) return; const sp = ws[0] === 'all' ? [0, lenOf(w)] : span(w), t = text(w, sp); if (ws[0] === 'all') { cur().at = 0; cur().sel = null; } K.out(spanName(sp) + ' (' + cur().style.toUpperCase() + '): ' + t); },
  rows: () => { const w = need(); if (!w) return; const sp = span(w), k = keyOf(); PH.rows(notesIn(w, sp).map((/** @type {any} */ o) => o.x), { key: k.key, from: sp[0], steps: sp[1] - sp[0] }).forEach((/** @type {string} */ r) => K.out(r)); },
  style: (/** @type {string[]} */ ws) => { const s = (ws[0] || '').toLowerCase().replace(/^interval$/, 'intervals').replace(/^note$/, 'notes');
    if (!/^(notes|intervals|tracker)$/.test(s)) return K.out('WRITTEN AS ' + cur().style.toUpperCase() + '. style notes, intervals OR tracker');
    cur().style = s; try { if (store) store.setItem(STYLE_KEY, s); } catch (e) { /* this run */ } K.out('WRITTEN AS ' + s.toUpperCase()); },
  '=': (/** @type {string[]} */ ws, /** @type {string} */ line) => write(line.replace(/^(=|write)\s*/, ''), line),
  write: (/** @type {string[]} */ ws, /** @type {string} */ line) => write(line.replace(/^(=|write)\s*/, ''), line),
  up: (/** @type {string[]} */ ws, /** @type {string} */ line) => moveBy(line, 'up', ws[0]), down: (/** @type {string[]} */ ws, /** @type {string} */ line) => moveBy(line, 'down', ws[0]),
  oct: (/** @type {string[]} */ ws, /** @type {string} */ line) => moveBy(line, 'oct', ws[0]), step: (/** @type {string[]} */ ws, /** @type {string} */ line) => moveBy(line, 'step', ws[0]),
  inv: (/** @type {string[]} */ ws, /** @type {string} */ line) => moveBy(line, 'inv'), rev: (/** @type {string[]} */ ws, /** @type {string} */ line) => moveBy(line, 'rev'),
  harm: (/** @type {string[]} */ ws, /** @type {string} */ line) => moveBy(line, 'harm', ws[0]), del: (/** @type {string[]} */ ws, /** @type {string} */ line) => moveBy(line, 'del'),
  copy: () => { const w = need(); if (!w) return; const sp = span(w); U.console.clip = { steps: sp[1] - sp[0], notes: notesIn(w, sp).map((/** @type {any} */ o) => ({ s: o.x.s - sp[0], n: o.x.n, l: o.x.l })) }; K.out('COPIED ' + spanName(sp)); },
  paste: (/** @type {string[]} */ ws, /** @type {string} */ line) => { const w = need(); if (!w) return; const cl = U.console.clip; if (!cl) return K.err('copy SOMETHING FIRST');
    const m = /bar\s+(\d+)/.exec(line), at = m ? (+m[1] - 1) * BAR : cur().at, sp = [at, Math.min(lenOf(w), at + cl.steps)];
    put(w, sp, cl.notes.map((/** @type {any} */ x) => ({ s: x.s + at, n: x.n, l: Math.max(1, Math.round(x.l)) })).filter((/** @type {any} */ x) => x.s < sp[1]), line); cur().sel = sp; tell(where(), sp); links(NEXT); },
});
// ============================================================ the phrase commands: what SPL composes with, and the words
// A span by from= and steps= (in steps), or bar= (from 1) and bars=. Each plans first (what it would write, or why it
// cannot: the command's when and whyNot, the word's error), then writes as one undo step.
const MAXLEN = 64, STYLES = /** @type {Record<string, string>} */ ({ notes: 'notes', note: 'notes', intervals: 'intervals', interval: 'intervals', tracker: 'tracker' });
/** @param {any} w @param {Record<string, any>} a @param {number} def (how long when it does not say; 0: to the pattern's end) @returns {number[]} */
const spanOf = (w, a, def) => { const from = a.from != null ? a.from | 0 : (Math.max(1, a.bar | 0 || 1) - 1) * BAR, n = a.steps != null ? a.steps | 0 : a.bars != null ? (a.bars | 0) * BAR : def; return [from, n > 0 ? from + n : Math.max(from + 1, lenOf(w))]; };
/** the melodic pattern a command works on, or why not @param {Record<string, any>} a @returns {any} */
const target = a => { const w = whereOf(a.t != null ? a.t : U.track); return !w ? { error: 'NO PATTERN ON THAT TRACK' } : w.drum ? { error: 'A DRUM TRACK: A PHRASE WANTS A MELODIC ONE' } : w; };
const badSpan = (/** @type {number[]} */ sp) => sp[0] < 0 || sp[1] > MAXLEN || sp[1] <= sp[0] ? 'A PATTERN HAS ' + MAXLEN + ' STEPS (4 BARS) AT MOST: A NEW PATTERN (pattern.new) FOR MORE' : '';
/** a line of notes into a span (or from a place, as long as the line); a pattern too short grows to the bar, unless
 * a.fit (the cursor's, mid bar: cut at the pattern's end) @param {Record<string, any>} a @returns {any} */
const planPut = a => {
  const w = target(a); if (w.error) return w;
  const src = String(a.text == null ? '' : a.text); if (!src.trim()) return { error: 'A LINE OF NOTES WANTED: text="c4 e g [a b]"' };
  const st = STYLES[String(a.style || cur().style).toLowerCase()]; if (!st) return { error: 'style IS notes, intervals OR tracker' };
  const k = keyOf(), sp0 = spanOf(w, a, -1), given = a.steps != null || a.bars != null, L = lenOf(w);
  const r = st === 'tracker' ? PH.readTracker(src) : PH.read(src, { key: k.key, scale: /** @type {any} */ (k.scale), mode: st === 'intervals' ? 'interval' : undefined, bars: given ? Math.max(1, Math.ceil((sp0[1] - sp0[0]) / BAR)) : undefined });
  if (!r.ok) return { error: (r.bar && r.bar > 1 ? 'BAR ' + r.bar + ', ' : '') + 'WORD ' + (r.at || '?') + ': ' + r.error };
  const from = sp0[0], to = given ? sp0[1] : a.fit ? Math.min(L, from + r.steps) : from + r.steps, sp = [from, to], bad = badSpan(sp); if (bad) return { error: bad };
  const ns = r.notes.map(x => ({ s: x.s + from, n: x.n, l: x.l })).filter(x => x.s < to).map(x => Object.assign(x, { l: Math.min(x.l, to - x.s) }));
  return { error: '', w, sp, ns, warn: r.warn, grow: to > L ? Math.ceil(to / BAR) * BAR : 0 };
};
/** the ways a span moves (phrase.move how=): by semitones, octaves, steps of the scale; upside down, backwards, a voice
 * added above (by: the interval, 3 a third), emptied @type {Record<string, (ns: any[], by: number | undefined, k: { key: number, scale: any }, sp: number[]) => any[]>} */
const MOVES = {
  up: (ns, by) => PH.transpose(ns, by == null ? 1 : by), down: (ns, by) => PH.transpose(ns, -(by == null ? 1 : by)), oct: (ns, by) => PH.transpose(ns, 12 * (by == null ? 1 : by)),
  step: (ns, by, k) => PH.diatonic(ns, by == null ? 1 : by, k.key, k.scale), inv: (ns, by, k) => PH.invert(ns, k.key, k.scale), rev: (ns, by, k, sp) => PH.retro(ns, sp[0], sp[1] - sp[0]),
  harm: (ns, by, k) => PH.harmonize(ns, by == null || by < 2 ? 2 : by - 1, k.key, k.scale), del: () => [],
};
/** @param {Record<string, any>} a @returns {any} */
const planMove = a => {
  const w = target(a); if (w.error) return w;
  const how = String(a.how || '').toLowerCase(), f = MOVES[how]; if (!f) return { error: 'how IS ' + Object.keys(MOVES).join(', ') };
  const sp = spanOf(w, a, 0), bad = badSpan(sp); if (bad) return { error: bad };
  const ns = notesIn(w, sp).map((/** @type {any} */ o) => ({ s: o.x.s, n: o.x.n, l: Math.max(1, Math.round(o.x.l)) }));
  if (!ns.length && how !== 'del') return { error: spanName(sp) + ' HAS NO NOTES' };
  return { error: '', w, sp, ns: f(ns, a.by == null ? undefined : +a.by, keyOf(), sp).filter(x => x.n >= 0 && x.n <= 127 && x.s >= sp[0] && x.s < sp[1]) };
};
/** a planned put or move, written: one undo step; the track shown stays the one it was @param {any} p @param {string} label */
const doPut = (p, label) => { const t0 = U.track; step(label, () => { if (U.track !== p.w.t) C.exec('track.select', { t: p.w.t }); if (p.grow) C.exec('pattern.length', { value: p.grow }); put(/** @type {any} */ (whereOf(p.w.t)), p.sp, p.ns, label); if (U.track !== t0) C.exec('track.select', { t: t0 }); }); };
/** a fugue from a figure (a span of the track: a bar from bar= when it does not say): a voice a melodic track, this
 * one first; stage= (1 to 6): only so far (os/music/phrase.js fugue). A pattern holds four bars: a longer fugue is laid
 * along the song, four bars a section (each voice's patterns FUGUE 2, FUGUE 3 ..., a scene of the same name each, from
 * the section chosen), so PLAY plays it through and a section loops alone. develop: HUMANIZE on each voice, and the
 * episode varied the second time its section comes round @param {Record<string, any>} a @returns {any} */
const planFugue = a => {
  const melodic = (/** @type {number} */ i) => { const x = M.song.tracks[i]; return !!x && x.mode !== 3 && x.mode !== 4 && (x.patterns || []).length > 0; };
  const given = Array.isArray(a.tracks) && a.tracks.length ? /** @type {number[]} */ (a.tracks.map((/** @type {any} */ x) => +x)) : null; // (the voices' tracks, the first the figure's)
  if (given && (given.length < 2 || given.length > 4 || new Set(given).size !== given.length || !given.every(melodic))) return { error: 'tracks IS TWO TO FOUR MELODIC TRACKS, EACH ONCE (FROM 0)' };
  const w = target(given ? Object.assign({}, a, { t: given[0] }) : a); if (w.error) return w;
  const sp = spanOf(w, a, BAR), fig = notesIn(w, sp).map((/** @type {any} */ o) => ({ s: o.x.s, n: o.x.n, l: Math.max(1, Math.round(o.x.l)) }));
  if (!fig.length) return { error: spanName(sp) + ' HAS NO NOTES: A FUGUE WANTS A FIGURE THERE' };
  const want = Math.max(2, Math.min(4, a.voices == null ? 3 : a.voices | 0)), stage = a.stage == null ? 6 : a.stage | 0; if (stage < 1 || stage > 6) return { error: 'stage IS 1 TO 6: ' + PH.FUGUE_STAGES.join(', ') };
  const ts = given || [w.t].concat(M.song.tracks.map((x, i) => i).filter(i => i !== w.t && melodic(i))).slice(0, want);
  if (ts.length < 2) return { error: 'A FUGUE WANTS TWO MELODIC TRACKS' };
  const k = keyOf(), r = PH.fugue(fig, { voices: ts.length, key: k.key, scale: /** @type {any} */ (k.scale), upto: stage });
  return { error: '', w, sp, ts, r, bars: Math.ceil(r.len / BAR), dev: !!a.develop && stage === 6, stage };
};
const CHUNK = 64, FNAME = (/** @type {number} */ c) => 'FUGUE ' + (c + 1);
/** @param {any} p @param {string} label @returns {string} (what there was no room for, if anything) */
const doFugue = (p, label) => {
  const { ts, r, dev } = p, t0 = U.track, n = Math.ceil(r.len / CHUNK); let full = '';
  const lenOfChunk = (/** @type {number} */ c) => Math.min(CHUNK, r.len - c * CHUNK), E0 = r.ends[2], ce = Math.floor(E0 / CHUNK);
  const sceneAt = (/** @type {number} */ k) => M.song.scenes.findIndex(c => c.id === (M.song.sections[k] || {}).scene), nameAt = (/** @type {number} */ k) => (M.song.scenes[sceneAt(k)] || { name: '' }).name;
  step(label, () => {
    if (n > 1 && A.playing && A.playing()) C.exec('transport.stop', {}); // (a pattern is chosen at once only when stopped)
    /** @type {number[][]} */ const pats = [];
    ts.forEach((/** @type {number} */ t, /** @type {number} */ v) => {
      C.exec('track.select', { t });
      const tr = () => M.song.tracks[t]; pats[v] = [tr().cur || 0];
      for (let c = 0; c < n && !full; ++c) {
        if (c) { // (the bars after the fourth: a pattern of its own, found by its name or made)
          let i = tr().patterns.findIndex(q => q.name === FNAME(c));
          if (i >= 0) C.exec('pattern.launch', { i }); else if (C.exec('pattern.new', {})) { i = tr().cur || 0; C.exec('pattern.name', { value: FNAME(c) }); } else { full = 'A TRACK HOLDS 16 PATTERNS'; break; }
          pats[v][c] = i;
        }
        const from = c * CHUNK, len = lenOfChunk(c), pat = tr().patterns[tr().cur || 0];
        C.exec('pattern.length', { value: len });
        for (let i = pat.notes.length - 1; i >= 0; --i) C.exec('note.remove', { i });
        const ns = r.voices[v].filter((/** @type {any} */ x) => x.s >= from && x.s < from + len).map((/** @type {any} */ x) => ({ s: x.s - from, n: x.n, l: Math.min(x.l, from + len - x.s), v: 100 - 6 * v }));
        if (ns.length) C.exec('note.add', { notes: ns });
        if (!dev) continue;
        const add = (/** @type {string} */ type, /** @type {Record<string, number>} */ q0) => { if (!C.exec('mangle.add', { type })) return; const q = tr().patterns[tr().cur || 0], i = (q.mangles || []).length - 1; for (const key of Object.keys(q0)) C.exec('mangle.param', { i, k: key, value: q0[key] }); };
        add('HUMANIZE', { time: 6, vel: 8 });
        const cb = Math.ceil(len / BAR); if (v < 2 && c === ce) add('DEVELOP', { word: M.DEVELOP_WORDS.indexOf(v ? 'BACKWARDS' : 'FLIPPED'), every: 2 * cb, on: cb + Math.floor((E0 - from) / BAR) + 1 });
      }
    });
    // the song: a section a pattern's worth, from the one chosen; sections a longer fugue left behind taken away
    const k0 = Math.max(0, Math.min(M.song.sections.length - 1, U.arrange.at | 0)), show = (/** @type {number} */ c) => ts.forEach((/** @type {number} */ t, /** @type {number} */ v) => { C.exec('track.select', { t }); if (pats[v][c] != null) C.exec('pattern.launch', { i: pats[v][c] }); });
    for (let c = 0; c < n && n > 1 && !full; ++c) {
      const k = k0 + c;
      if (c && nameAt(k) !== FNAME(c)) { show(c); C.exec('section.select', { k: k - 1 }); if (!C.exec('section.add', {})) { full = 'THE SONG HOLDS NO MORE SCENES'; break; } C.exec('scene.rename', { i: sceneAt(k), value: FNAME(c) }); }
      ts.forEach((/** @type {number} */ t, /** @type {number} */ v) => C.exec('cell.set', { k, t, p: pats[v][c] }));
      C.exec('section.bars', { k, bars: Math.ceil(lenOfChunk(c) / BAR) });
    }
    while (/^FUGUE \d+$/.test(nameAt(k0 + n)) && M.song.sections.length > 1) C.exec('section.remove', { k: k0 + n });
    if (n > 1) { show(0); C.exec('section.select', { k: k0 }); }
  });
  if (U.track !== t0) C.exec('track.select', { t: t0 });
  if (full) Host.say(full + ': THE FUGUE IS CUT SHORT');
  return full;
};
const SPAN = { t: 'int?', bar: 'int?', bars: 'int?', from: 'int?', steps: 'int?' };
const LINES = ['c4 e g c5', '0 2 4 [7 4]', 'c3 ~ eb g | f@3 d', '[c4,e,g]@2 d [e f]'];
C.defs('global', [
  { id: 'phrase.put', args: Object.assign({ text: 'str', style: 'str?' }, SPAN), label: 'A LINE OF NOTES', noIcon: 'typed', when: (c, a) => !planPut(a).error, whyNot: (c, a) => planPut(a).error,
    next: (c, a) => {
      const t = a.t ?? c.t, melodic = c.s.tracks.filter(x => x.mode !== 3 && x.mode !== 4).length;
      /** @type {{ command: string, args: object, why: string }[]} */
      const out = [{ command: 'phrase.move', args: { t, how: 'oct', by: 1 }, why: 'Shift register or invert/harmonize the phrase' }];
      if (melodic >= 2) out.unshift({ command: 'phrase.fugue', args: { t, voices: Math.min(3, melodic), stage: 3 }, why: 'Spin this motif into a fugue across melodic tracks' });
      return out;
    },
    tip: 'Notes as a line, into a track at a bar: text="c4 e g [a b]" bar=1', gen: (c, r) => c.drum ? null : { text: LINES[Math.floor(r() * LINES.length)], bar: 1 },
    run: (c, a) => { const p = planPut(a); doPut(p, 'A LINE OF NOTES'); for (const x of p.warn) Host.say(x); } },
  { id: 'phrase.move', args: Object.assign({ how: 'str', by: 'int?' }, SPAN), label: 'MOVE A PHRASE', noIcon: 'typed', when: (c, a) => !planMove(a).error, whyNot: (c, a) => planMove(a).error,
    tip: 'Move a span of notes: how=up, down, oct, step, inv, rev, harm or del', gen: (c, r) => c.drum || !c.pat.notes.length ? null : { how: ['up', 'down', 'step', 'inv', 'rev', 'harm'][Math.floor(r() * 6)], by: 1 + Math.floor(r() * 3) },
    run: (c, a) => doPut(planMove(a), 'MOVE A PHRASE') },
  { id: 'phrase.fugue', args: Object.assign({ voices: 'int?', develop: 'bool?', stage: 'int?', tracks: 'list?' }, SPAN), label: 'A FUGUE', noIcon: 'typed', when: (c, a) => !planFugue(a).error, whyNot: (c, a) => planFugue(a).error,
    needs: (_c, a) => { const w = target(a || {}); return !w.error && w.pat && !w.pat.notes.length ? ['phrase.put', { t: w.t, bar: 1, bars: 1, text: 'd5@4 a4@4 e5@8' }] : null; },
    next: () => [{ command: 'transport.play', args: {}, why: 'Hear the fugue entries together' }],
    tip: 'A fugue from a bar\'s figure, a voice a melodic track. stage=N stops at N of 6', gen: (c, r) => c.drum ? null : { voices: 2 + Math.floor(r() * 3), stage: 1 + Math.floor(r() * 6) },
    run: (c, a) => doFugue(planFugue(a), 'A FUGUE') },
]);
/** @param {string[]} ws @param {string} line */
function fugueWord(ws, line) {
  const w = need(); if (!w) return; if (w.drum) return K.err('A DRUM TRACK: A FUGUE WANTS A MELODIC ONE');
  const sp = span(w), dev = ws.includes('develop');
  const p = planFugue({ t: w.t, from: sp[0], steps: sp[1] - sp[0], voices: parseInt(ws.find(x => /^\d$/.test(x)) || '3', 10), develop: dev });
  if (p.error) return K.err(p.error + (/NO NOTES/.test(p.error) ? ' (sel bar 1)' : ''));
  doFugue(p, line); const { ts, r, bars } = p, secs = Math.ceil(r.len / CHUNK);
  K.out('A FUGUE IN ' + ts.length + ' VOICES, ' + bars + ' BARS' + (secs > 1 ? ' (' + secs + ' SECTIONS OF THE SONG)' : '') + ', FROM ' + spanName(sp) + ': ' + ts.map((/** @type {number} */ t, /** @type {number} */ v) => 'VOICE ' + (v + 1) + ' ' + M.song.tracks[t].name).join(', '));
  for (const l of r.plan) K.out(l);
  if (dev) K.out('THE MANGLES: HUMANIZE ON EACH; THE EPISODE\'S SECOND TIME ROUND FLIPPED IN VOICE 1, BACKWARDS IN VOICE 2');
  cur().sel = null; cur().at = 0; links([['PLAY IT', secs > 1 ? 'section.launch section=' + (U.arrange.at | 0) : 'play'], ['UNDO', 'undo'], ['SHOW VOICE 1', 'sel all'], ['LOOP', 'loop']]);
}
W.fugue = fugueWord;
/** the cursor moved by its unit, k times; what it lands on said and heard @param {number} k */
function move(k) {
  const w = need(); if (!w) return; const c = cur(), L = lenOf(w);
  if (!isFinite(k)) return K.err('> 2: TWO ' + c.unit.toUpperCase() + 'S ON');
  if (c.unit === 'note') { const ss = [...new Set(w.pat.notes.map((/** @type {any} */ x) => Math.floor(x.s)))].sort((a, b) => a - b); if (!ss.length) return K.out('NO NOTES');
    let i = ss.filter(x => x <= c.at).length - 1; i = Math.max(0, Math.min(ss.length - 1, i + k)); c.at = ss[i]; }
  else { const u = UNITS[c.unit]; c.at = Math.max(0, Math.min(L - 1, Math.floor(c.at / u) * u + k * u)); }
  c.sel = null; tell(w, unitSpan(w));
}
/** a line of notes written into the span (the selection, or from the cursor as long as the line) @param {string} src @param {string} line */
async function write(src, line) {
  const w = need(); if (!w) return; if (w.drum) return K.err('A DRUM TRACK: ITS HITS ARE ON NOTES');
  const c = cur(), sel = c.sel;
  /** @type {string | undefined} */ let style;
  if (isValue(src)) { const v = await phraseOf(src); if (v.error) return K.err(v.error); src = lineOf(v); style = 'notes'; } // (= x, = x | up 2: a phrase kept, moved)
  const p = planPut(Object.assign({ t: w.t, text: src, style, from: sel ? sel[0] : c.at, fit: !!(c.at % BAR) }, sel ? { steps: sel[1] - sel[0] } : {}));
  if (p.error) return K.err(p.error);
  doPut(p, line); for (const x of p.warn) K.out(x); c.sel = p.sp;
  K.out(spanName(p.sp) + ': ' + text(/** @type {any} */ (where()), p.sp)); hear(/** @type {any} */ (where()), p.sp); links(NEXT);
}
/** the span's notes moved (phrase.move's ways), written back in place @param {string} line @param {string} how @param {string} [by] */
function moveBy(line, how, by) {
  const w = need(); if (!w) return; if (w.drum) return K.err('A DRUM TRACK: ITS PADS DO NOT MOVE BY NOTES');
  const sp = span(w), n = by == null || by === '' ? undefined : parseInt(by, 10);
  const p = planMove({ t: w.t, from: sp[0], steps: sp[1] - sp[0], how, by: n == null || isNaN(n) ? undefined : n });
  if (p.error) return K.err(p.error);
  doPut(p, line); cur().sel = sp;
  if (how === 'del') K.out(spanName(sp) + ': EMPTY'); else { K.out(spanName(sp) + ': ' + text(/** @type {any} */ (where()), sp)); hear(/** @type {any} */ (where()), sp); }
  links(NEXT);
}

// ============================================================ a phrase as a value
// A phrase kept under a name is its line, a string of the session's (so a script reads it: phrase.put text=x):
//   x = sel            the selection (or the cursor's unit) kept as x        = x           written at the cursor
//   x | up 2 | rev     x moved, said and heard, nothing written              y = x | inv   kept as y; = x | harm: written
// The moves are phrase.move's (up, down, oct, step, inv, rev, harm). A | before a move's name is a pipe; any other is a
// bar line, as in a line of notes.
const PIPE = /^\s*(up|down|oct|step|inv|rev|harm)(?:\s+(-?\d+))?\s*$/i, NOTE = /^[a-g](#|b)?-?\d?$/i;
/** an expression's source and the moves piped after it @param {string} src */
const pipes = src => { const segs = String(src).split('|'); /** @type {{ how: string, by: number | undefined }[]} */ const moves = [];
  while (segs.length > 1) { const m = PIPE.exec(segs[segs.length - 1]); if (!m) break; moves.unshift({ how: m[1].toLowerCase(), by: m[2] == null ? undefined : +m[2] }); segs.pop(); }
  return { head: segs.join('|').trim(), moves }; };
const isName = (/** @type {string} */ s) => /^[a-z_]\w*$/i.test(s) && !NOTE.test(s) && K.names().includes(s);
/** is this a phrase by name or through a pipe, not a plain line of notes? @param {string} src */
const isValue = src => { const p = pipes(src); return p.moves.length > 0 || isName(p.head) || /^sel$/i.test(p.head); };
/** the phrase an expression gives: its notes from step 0 and how long it is @param {string} src @returns {Promise<any>} */
const phraseOf = async src => {
  const p = pipes(src), k = keyOf(); /** @type {PNote[]} */ let ns; let steps = BAR;
  if (/^sel$/i.test(p.head)) { const w = where(); if (!w || w.drum) return { error: 'NO MELODIC PATTERN HERE: in track NAME FIRST' }; const sp = span(w); steps = sp[1] - sp[0]; ns = notesIn(w, sp).map((/** @type {any} */ o) => ({ s: o.x.s - sp[0], n: o.x.n, l: Math.max(1, Math.round(o.x.l)) })); }
  else { let line = p.head;
    if (isName(line)) { const r = await K.runSpl('say ' + line, ''); line = r.ok ? String(r.out[0]) : ''; const rd = PH.read(line, { key: k.key, scale: /** @type {any} */ (k.scale) }); if (!line.trim() || !rd.ok) return { error: p.head + ' IS NOT A PHRASE (x = sel KEEPS ONE)' }; ns = rd.notes; steps = rd.steps; }
    else { const st = cur().style, rd = st === 'tracker' ? PH.readTracker(line) : PH.read(line, { key: k.key, scale: /** @type {any} */ (k.scale), mode: st === 'intervals' ? 'interval' : undefined }); if (!rd.ok) return { error: 'NOT A PHRASE: ' + rd.error }; ns = rd.notes; steps = rd.steps; } }
  for (const m of p.moves) ns = MOVES[m.how](ns, m.by, k, [0, steps]).filter(x => x.n >= 0 && x.n <= 127 && x.s >= 0 && x.s < steps);
  return { error: '', notes: ns, steps };
};
/** a phrase as its line, in notes (what a name keeps) @param {{ notes: PNote[], steps: number }} v */
const lineOf = v => { const k = keyOf(); return PH.write(v.notes, { key: k.key, steps: v.steps, scale: /** @type {any} */ (k.scale) }); };
K.before.push(async line => {
  const m = /^([a-z_]\w*)\s*=\s*(.+)$/i.exec(line), src = m ? m[2] : line;
  if (line.includes('\n') || !isValue(src) || (!m && (K.WORDS[line.split(/\s+/)[0]] || !pipes(src).moves.length))) return false; // (a word's own line; SPL's)
  if (m && (K.WORDS[m[1]] || NOTE.test(m[1]))) { K.err(m[1] + ' IS ' + (NOTE.test(m[1]) ? 'A NOTE' : 'A WORD OF THE CONSOLE') + ': ANOTHER NAME'); return true; }
  const v = await phraseOf(src); if (v.error) { K.err(v.error); return true; }
  const t = lineOf(v);
  if (m) { const set = JSON.stringify(t), r = await K.runSpl((K.names().includes(m[1]) ? '' : 'let ') + m[1] + ' = ' + set, ''); if (!r.ok) { K.err(String(r.error)); return true; } K.out(m[1] + ' = ' + t); links([['WRITE IT HERE', '= ' + m[1]], ['AN OCTAVE UP', m[1] + ' | oct 1'], ['UPSIDE DOWN', m[1] + ' | inv'], ['BACKWARDS', m[1] + ' | rev']]); }
  else { K.out(t); links([['WRITE IT HERE', '= ' + src]]); }
  const w = where(); if (w && !w.drum && v.notes.length && A.hearPattern) A.hearPattern(w.t, { len: v.steps, notes: v.notes });
  return true;
});

// ============================================================ the little roll's view
/** what the surfaces draw beside the console: the notes around the cursor (two bars, or the selection's), the cursor,
 * the selection, and the line being typed read as notes over them (ghosts) @param {string} [typing] */
A.consolePreview = typing => {
  const w = where(); if (!w) return null;
  const c = cur(), L = lenOf(w), sp = span(w), from = Math.max(0, Math.min(Math.floor(sp[0] / BAR) * BAR, L - 1)), to = Math.min(L, Math.max(from + 2 * BAR, Math.ceil(sp[1] / BAR) * BAR));
  const notes = notesIn(w, [from, to]).map((/** @type {any} */ o) => ({ s: window.S88Edits.noteStart(o.x), n: o.x.n, l: o.x.l }));
  /** @type {{ s: number, n: number, l: number }[]} */ let ghost = []; let error = '';
  const m = /^\s*(=|write)\s+(.*)$/.exec(typing || '');
  if (m && !w.drum) { const k = keyOf(), sel = c.sel;
    const r = c.style === 'tracker' ? PH.readTracker(m[2]) : PH.read(m[2], { key: k.key, scale: /** @type {any} */ (k.scale), mode: c.style === 'intervals' ? 'interval' : undefined, bars: sel ? Math.ceil((sel[1] - sel[0]) / BAR) : undefined });
    if (r.ok) { const at = sel ? sel[0] : c.at; const proposed = r.notes.map(x => ({ s: x.s + at, n: x.n, l: x.l })).filter(x => x.s < to);
      const targets = pitchTargets(notesIn(w, [from, to]), proposed);
      ghost = proposed.map(x => ({ ...x, s: window.S88Edits.noteStart(targets.get(x.s)?.x || x) })); } else error = r.error || ''; }
  return { from, to, notes, ghost, error, cursor: c.at, sel: c.sel, span: sp, drum: w.drum, unit: c.unit };
};
})();
