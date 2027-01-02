// The courses: counterpoint, harmony, bass, drums, chords and form. Each says what its lessons, its board and its rules are
// (COURSES); ui/room-learn.js draws them. The rules themselves and the lessons' texts are ui/learn-engine.js's (S88Learn).
// noteBoard is the grid a lesson's line is written on (ui/lesson-views-notes.js). Defines window.S88Course.
(function (root) {
'use strict';
const doc = root.document, L = () => root.S88Learn, K = () => root.S88Kit;
const h = (what, attrs, ...kids) => K().h(what, attrs, ...kids);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const copy = v => JSON.parse(JSON.stringify(v)), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pc = n => ((n % 12) + 12) % 12;
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], note = n => NAMES[pc(n)] + (Math.floor(n / 12) - 1);
const MAJOR = [0, 2, 4, 5, 7, 9, 11];

/** a rule's text, which the checkers write in capitals, as a sentence: the names of notes, chords and numerals keep theirs */
function sentence(text) {
  const s = String(text || '').replace(/\(([A-G][#b]?)\)|[A-Za-z][A-Za-z']*[#\d]*/g, (w, only) => only || /[a-z]/.test(w) || /^[B-G]$|^[A-G]#?\d$|^[A-G]#$|^(II|III|IV|V|VI|VII|I)\d*$/.test(w) ? w : w.toLowerCase());
  return s.replace(/^\s*[a-z]|\. +[a-z]/g, m => m.toUpperCase()).replace(/([^.!?])$/, '$1.');
}

// ---- what is remembered: each course's lesson, what was written in it, what was passed
const S = () => { const p = L().state.progress; for (const k of ['drafts', 'done', 'at', 'pick']) p[k] = p[k] || {}; return p; };

// ======================================================================= the courses
// each: count, lesson(i) {title, ask, text[], recap}, blank(i) the draft to begin with, empty(d), check(i, d) {ok, say, bad:
// [unit]}, sound(i, d, which) {events, bpm, end} or null, answer(i), board, and, when there is any, load / score
const parsed = id => (L().state.courses[id] || { phases: [] }).phases;
const rule = (f, alt) => String(f.check || ':' + alt).split(':')[1] || alt;
const lessonOf = f => ({ title: sentence(f.title).replace(/\.$/, ''), ask: f.task, text: f.cards || [], recap: '' });
const verdict = (r, what, fine) => { const m = (r.marks || [])[0]; return { ok: !!r.ok, say: r.ok ? fine : m ? (m.rule === 'empty' ? '' : what + ' ' + m.unit + ': ') + sentence(m.text) : '', mark: r.ok ? null : m || null, bad: [...new Set((r.marks || []).map(x => x.unit))] }; };
const span = (lists, by, lo, hi) => { const ns = lists.flat().map(x => x.n); return [Math.max(lo, Math.min(...ns) - by), Math.min(hi, Math.max(...ns) + by)]; };
const long = (l, ms, least) => Math.max(least, l * ms * 0.92);

const COURSES = {
  counterpoint: {
    name: 'Counterpoint', phases: () => parsed('counterpoint'),
    lesson: i => { const f = parsed('counterpoint')[i], x = L().FUX_LESSON[i] || {}; return { title: x.goal || f.title, ask: x.ask || f.task, text: (f.cards || []).concat(f.task || []), recap: x.recap || '' }; },
    pick: i => S().pick[i] || 0,
    key(i) { return 'fux:' + i + ':' + this.pick(i); },
    blank(i) { return copy(L().getFuxPair(parsed('counterpoint')[i], this.pick(i), 'task').cp); }, empty: d => !d.length,
    grid(i, d, demo) { const f = parsed('counterpoint')[i]; return L().computeFuxGrid(f, { pickIdx: this.pick(i), cp: d, demo, coachMode: L().state.fux.coachMode, key: f.key || 0, scale: f.scale || 'MAJOR' }); },
    check(i, d) { const g = this.grid(i, d); return { ok: g.ok, say: g.say, bad: [...new Set(g.marks.map(m => m.unit))], grid: g }; },
    answer(i) { return copy(L().getFuxPair(parsed('counterpoint')[i], this.pick(i), 'task').model); },
    sound(i, d, which) {
      const f = parsed('counterpoint')[i]; if (which === 'example' && !f.hasExample) return null;
      const p = L().getFuxPair(f, this.pick(i), which === 'example' ? 'example' : 'task'), bpm = f.bpm || 80, ms = 15000 / bpm, cp = which === 'example' ? p.cp : d;
      return { bpm, end: Math.max(...p.cf.map(n => n.s + n.l)), play: host => (which === 'line' ? [] : p.cf).map(n => ({ at: n.s, fn: () => host.playNote(host.melodicTrack(1), n.n, long(n.l, ms, 180), 78) })).concat((which === 'given' ? [] : cp).map(n => ({ at: n.s, fn: () => host.playNote(host.melodicTrack(0), n.n, long(n.l, ms, 180), 104) }))) };
    },
    view(i, d, demo) {
      const g = this.grid(i, d, demo), wrong = new Set(g.marks.map(m => m.at)), c = g.coach, last = g.cols[g.cols.length - 1].s, len = s => (s >= last ? g.end - s : g.grain);
      const v = { rows: g.rows, end: g.end, from: g.cols[0].s, slots: g.slots.map(s => ({ s, l: len(s) })), bars: g.cols.map((q, u) => ({ s: q.s, l: q.l, text: 'BAR ' + (u + 1), state: demo ? '' : g.bars[u].ok ? 'ok' : g.bars[u].tag ? 'bad' : '' })), notes: [], ghosts: [], ways: [], foot: [] };
      for (const q of g.cf) v.notes.push({ s: q.s, l: q.l, n: q.n, tone: 'given', text: note(q.n) });
      for (const q of g.cp) v.notes.push({ s: q.s, l: q.l, n: q.n, tone: demo ? 'example' : wrong.has(q.s) ? 'bad' : 'mine', text: note(q.n) });
      for (const q of g.verts) v.foot.push({ s: q.at, text: String(q.num), tone: wrong.has(q.at) ? 'bad' : q.kind === 'dissonant' ? 'warn' : 'ok' });
      if (c.showGhosts && c.at >= 0) for (const q of c.ghosts) { const way = q.status === 'viable' ? [{ s: c.at, n: q.n }].concat(q.thread || []) : null; v.ghosts.push({ s: c.at, l: len(c.at), n: q.n, text: way ? String(q.iv) : '', good: !!way, way }); if (way && q === c.best) v.way = way; }
      if (c.showGhosts && c.deadEnd && c.backtrack) v.back = c.backtrack.thread;
      v.say = (s, n) => { const under = g.cf.find(q => s >= q.s && s < q.s + q.l), gh = v.ghosts.find(q => q.s === s && q.n === n); return (under ? 'over ' + note(under.n) : '') + (gh ? (gh.good ? ', allowed' : ', leads nowhere') : ''); };
      return v;
    },
    touch(i, d, s, n, host) { const g = this.grid(i, d), cf = g.cf.find(c => s >= c.s && s < c.s + c.l), next = L().struckFuxNote(g, s, n, d); if (cf) host.playNote(host.melodicTrack(1), cf.n, 380, 72); if (next.some(x => x.s === s)) host.playNote(host.melodicTrack(0), n, 420, 104); return next; },
    legend: [['given', 'Cantus'], ['mine', 'Yours'], ['good', 'Allowed']],
    helps(i, d, r) { // what the coach can do about it, by the message
      const g = r.grid, c = g.coach, back = c.deadEnd && c.backtrack ? c.backtrack : null, out = []; if (r.ok || !d.length) return out;
      const at = g.issue ? g.issue.at : back ? back.at : c.at, cf = g.cf.find(q => at >= q.s && at < q.s + q.l), to = back ? back.alt : c.best ? c.best.n : null, now = g.cp.find(q => q.s === at);
      if (cf && to != null) out.push(['Hear a better note', host => { const two = (n, t, v) => ({ at: t, fn: () => { host.playNote(host.melodicTrack(1), cf.n, 400, 74); host.playNote(host.melodicTrack(0), n, 400, v); } }); const evs = now && now.n !== to ? [two(now.n, 0, 100), two(to, 3.5, 108)] : [two(to, 0, 108)]; L().scheduleSequence('course-fix', evs, { stepMs: 140, totalSteps: 7 }); }]);
      if (back) out.push(['Go back to bar ' + back.unit, null, d.filter(x => x.s < back.at)]);
      return out;
    },
    score: (i, d) => { const f = parsed('counterpoint')[i], p = L().getFuxPair(f, S().pick[i] || 0, 'task'); return L().twoVoiceToAbc(f.title, d, p.cf, f.bpm || 80, { upperName: 'LINE', lowerName: 'CANTUS', lowerClef: 'treble' }); },
    load: (i, d) => { const f = parsed('counterpoint')[i], p = L().getFuxPair(f, S().pick[i] || 0, 'task'); return [[{ name: 'CANTUS', notes: p.cf, len: 64 }, { name: 'LINE', notes: d, len: 64 }], 'COUNTERPOINT ' + f.title]; },
  },

  harmony: {
    name: 'Harmony', phases: () => parsed('harmony'), lesson: i => lessonOf(parsed('harmony')[i]),
    blank: i => ({ low: copy(parsed('harmony')[i].taskLow), high: copy(parsed('harmony')[i].taskHigh) }), empty: d => !d.low.length && !d.high.length,
    answer: i => ({ low: copy(parsed('harmony')[i].ansLow), high: copy(parsed('harmony')[i].ansHigh) }),
    check(i, d) { const f = parsed('harmony')[i], H = root.S88Harmony, v = H.fromTracks([d.low, d.high]); return verdict(H.check({ voices: v.voices.slice(0, 4), track: v.track, key: f.key || 0, scale: f.scale || 'MAJOR', rules: rule(f, 'shapes') }), 'Chord', 'All four voices hold. Listen to them.'); },
    sound(i, d, which) { const f = parsed('harmony')[i], bpm = f.bpm || 72, ns = which === 'example' ? f.exLow.concat(f.exHigh) : d.low.concat(d.high); return ns.length ? { bpm, end: Math.max(...ns.map(n => n.s + n.l)), play: host => ns.map(n => ({ at: n.s, fn: () => host.playNote(host.melodicTrack(0), n.n, long(n.l, 15000 / bpm, 260), 84) })) } : null; },
    view(i, d, demo) {
      const f = parsed('harmony')[i], H = root.S88Harmony, low = demo ? f.exLow : d.low, high = demo ? f.exHigh : d.high, all = [f.exLow, f.exHigh, f.ansLow, f.ansHigh, d.low, d.high], n = Math.round(Math.max(...all.flat().map(x => x.s + x.l)) / 8);
      const [lo, hi] = span(all, 2, 40, 81), rows = [], r = demo || this.empty(d) ? { bad: [] } : this.check(i, d); for (let m = hi; m >= lo; m--) if (MAJOR.includes(pc(m))) rows.push(m);
      const slots = Array.from({ length: n }, (_, k) => ({ s: k * 8, l: 8 })), at = s => low.concat(high).filter(x => x.s === s);
      return { rows, end: n * 8, from: 0, slots, split: 60, notes: low.map(x => [x, 'low']).concat(high.map(x => [x, 'mine'])).map(([x, t]) => ({ s: x.s, l: x.l, n: x.n, tone: demo ? 'example' : r.bad.includes(x.s / 8 + 1) ? 'bad' : t, text: note(x.n) })),
        bars: slots.map((q, k) => { const id = at(q.s).length ? H.identify(at(q.s).map(x => x.n), f.key || 0, f.scale || 'MAJOR') : null; return { s: q.s, l: 8, text: id ? id.name : String(k + 1), state: demo || !at(q.s).length ? '' : r.bad.includes(k + 1) ? 'bad' : 'ok' }; }),
        say: (s, m) => (m < 60 ? 'lower' : 'upper') + ' voices' };
    },
    touch(i, d, s, n, host) { const a = n < 60 ? d.low : d.high, k = a.findIndex(x => x.s === s && x.n === n); if (k >= 0) a.splice(k, 1); else { a.push({ s, n, l: 8, v: 90 }); host.playNote(host.melodicTrack(0), n, 420, 96); } return d; },
    legend: [['mine', 'Alto and soprano, C4 and up'], ['low', 'Bass and tenor']],
    score: (i, d) => { const f = parsed('harmony')[i]; return L().twoVoiceToAbc(f.title, d.high, d.low, f.bpm || 72, { upperName: 'UPPER', lowerName: 'LOWER', lowerClef: 'bass' }); },
    load: (i, d) => [[{ name: 'LOWER', notes: d.low, len: 64 }, { name: 'UPPER', notes: d.high, len: 64 }], 'HARMONY ' + parsed('harmony')[i].title],
  },

  bass: {
    name: 'Bass lines', phases: () => parsed('bass'), lesson: i => lessonOf(parsed('bass')[i]), tool: 'note', len: 0,
    blank: i => copy(parsed('bass')[i].taskCp), empty: d => !d.length, answer: i => copy(parsed('bass')[i].ansCp),
    grain: i => ((root.S88Bass.RULESETS || {})[rule(parsed('bass')[i], 'roots')] || { grid: 4 }).grid,
    check(i, d) { const f = parsed('bass')[i]; return verdict(root.S88Bass.check({ chords: f.taskChords, bass: d, key: f.key || 0, scale: f.scale || 'MAJOR', rules: rule(f, 'roots'), mono: true, len: 64 }), 'Bar', 'The line holds. Listen to it under the chords.'); },
    sound(i, d, which) { const f = parsed('bass')[i], ex = which === 'example', bpm = f.bpm || 100, ms = 15000 / bpm, bn = ex ? f.exCp : d; return bn.length ? { bpm, end: 64, play: host => (ex ? f.exChordNotes : f.taskChordNotes).map(n => ({ at: n.s, fn: () => host.playNote(host.melodicTrack(1), n.n, long(n.l, ms, 200), 64) })).concat(bn.map(n => ({ at: n.s, fn: () => host.playNote(host.melodicTrack(0), n.n, long(n.l, ms, 140), n.a ? 120 : 102) }))) } : null; },
    view(i, d, demo) {
      const f = parsed('bass')[i], g = this.grain(i), line = demo ? f.exCp : d, chords = demo && f.exChords.length ? f.exChords : f.taskChords, [lo, hi] = span([f.exCp, f.ansCp, d], 2, 24, 60), rows = [], r = demo || !d.length ? { bad: [] } : this.check(i, d); for (let m = hi; m >= lo; m--) rows.push(m);
      const mark = r.mark, chord = s => chords.find(c => s >= c.s && s < c.s + c.l);
      return { rows, end: 64, from: 0, slots: Array.from({ length: 64 / g }, (_, k) => ({ s: k * g, l: g })), beat: 4,
        shade: chords.flatMap(c => rows.filter(n => pc(n) === c.root).map(n => ({ s: c.s, l: c.l, n }))),
        notes: line.map(x => ({ s: x.s, l: x.l, n: x.n, tone: demo ? 'example' : mark && mark.at === x.s && mark.n === x.n ? 'bad' : 'mine', text: (x.a ? '>' : '') + (x.g ? '/' : '') + (x.l >= 4 ? note(x.n) : '') })),
        bars: chords.map((c, k) => ({ s: c.s, l: c.l, text: c.name, state: demo || !d.some(x => x.s >= c.s && x.s < c.s + c.l) ? '' : r.bad.includes(k + 1) ? 'bad' : 'ok' })),
        say: (s, n) => { const c = chord(s); return c ? (pc(n) === c.root ? 'the root of ' : 'under ') + c.name : ''; } };
    },
    touch(i, d, s, n, host) {
      const g = this.grain(i), had = d.find(x => x.s === s && x.n === n), t = this.needs(i, 'slides') ? this.tool : 'note', same = had && !!had.a === (t === 'accent') && !!had.g === (t === 'slide');
      d = d.filter(x => x.s !== s); if (same) return d;
      const next = Math.min(64, ...d.filter(x => x.s > s).map(x => x.s)); for (const x of d) if (x.s < s && x.s + x.l > s) x.l = s - x.s; // (one note at a time: a new one ends the one before)
      const x = { s, n, l: Math.min(this.lens(i) && this.len ? this.len : g, next - s), v: t === 'accent' ? 120 : 100 }; if (t === 'accent') x.a = 1; if (t === 'slide') x.g = 1;
      host.playNote(host.melodicTrack(0), n, 280, 102); return d.concat(x).sort((a, b) => a.s - b.s);
    },
    needs: (i, what) => (((root.S88Bass.RULESETS || {})[rule(parsed('bass')[i], 'roots')] || {}).need || []).includes(what),
    lens(i) { const g = this.grain(i); return g === 1 ? [[1, '1/16'], [2, '1/8'], [4, '1/4']] : g === 4 ? [[4, '1/4'], [8, '1/2'], [12, '3/4']] : null; },
    legend: [['mine', 'Yours'], ['root', 'The chord’s root']],
    load: (i, d) => { const f = parsed('bass')[i]; return [[{ name: 'CHORDS', notes: f.taskChordNotes, len: 64 }, { name: 'BASS', notes: d, len: 64 }], 'BASS ' + f.title]; },
  },

  drums: {
    name: 'Drum grooves', phases: () => parsed('drums'), lesson: i => lessonOf(parsed('drums')[i]), tool: 'hit', bar: 0, board: 'drums',
    blank: i => ({ hits: copy(parsed('drums')[i].taskHits), swing: 50 }), empty: d => !d.hits.length,
    answer: i => { const f = parsed('drums')[i]; return { hits: copy(f.ansHits), swing: f.ansSwing || f.swing || 50 }; },
    check(i, d) { return verdict(root.S88Drums.check({ hits: d.hits, len: 64, swing: d.swing, swingDiv: 16, rules: rule(parsed('drums')[i], 'floor') }), 'Bar', 'The groove holds. Listen to it.'); },
    sound(i, d, which) {
      const f = parsed('drums')[i], ex = which === 'example', hits = ex ? f.exHits : d.hits, sw = ex ? f.swing || 50 : d.swing, bpm = f.bpm || 120; if (!hits.length) return null;
      return { bpm, end: 64, play: host => hits.flatMap(x => Array.from({ length: Math.max(1, x.r || 1) }, (_, k) => ({ at: x.s + (x.s % 2 ? (sw - 50) / 50 : 0) + k / Math.max(1, x.r || 1), fn: () => host.playDrum(x.n, x.a ? 122 : x.v || 96) }))) };
    },
    load: (i, d) => [[{ name: 'DRUMS', notes: d.hits, len: 64, isDrum: true }], 'DRUMS ' + parsed('drums')[i].title],
  },

  chords: {
    name: 'Chords', board: 'chords', phases: () => L().CHORDS_STUDIO_STEPS, lesson: i => { const x = L().CHORDS_STUDIO_STEPS[i]; return { title: x.goal, ask: x.ask, text: [], recap: x.recap }; },
    want: i => L().CHORDS_STUDIO_STEPS[i].want.map((w, k) => (w ? L().ROMAN_NUMS.indexOf(w) : [0, 5, 3, 4][k])),
    blank: () => [-1, -1, -1, -1], empty: d => d.every(x => x < 0), answer(i) { const w = this.want(i); return [0, 1, 2, 3].map(k => (k < w.length ? w[k] : -1)); },
    check(i, d) { const x = L().CHORDS_STUDIO_STEPS[i], R = L().ROMAN_NUMS, bad = x.want.findIndex((w, k) => d[k] >= 0 && w && R[d[k]] !== w), ok = x.want.every((w, k) => (w ? R[d[k]] === w : d[k] >= 0)) && (!x.ends.length || x.ends.includes(R[d[3]])); return { ok, say: ok ? x.recap : bad >= 0 ? 'Chord ' + (bad + 1) + ' is ' + R[d[bad]] + '. It wants ' + x.want[bad] + '.' : d.every(q => q >= 0) && x.ends.length ? 'End on ' + x.ends.join(' or ') + '.' : '', bad: bad >= 0 ? [bad + 1] : [] }; },
    sound(i, d, which) { const list = (which === 'example' ? this.want(i) : d).map((x, k) => [x, k]).filter(x => x[0] >= 0); return list.length ? { bpm: 100, end: (list[list.length - 1][1] + 1) * 4, play: host => list.map(([x, k]) => ({ at: k * 4, fn: () => this.strike(x, host) })) } : null; },
    load(i, d) { // (a bar to each, in the key of the song, and the song has the chords too)
      const key = root.S88.song.key || 0, R = L().ROMAN_NUMS;
      return [[{ name: 'CHORDS', chords: true, len: 64, notes: d.flatMap((x, k) => (x < 0 ? [] : L().diatonicChordMidis(x, key).map(n => ({ s: k * 16, n, l: 16, v: 86 })))) }], 'CHORDS',
        d.filter(x => x >= 0).map(x => ({ deg: R[x], q: ['MAJ', 'MIN', 'MIN', 'MAJ', 'MAJ', 'MIN', 'DIM'][x], inv: 0, beats: 4 }))];
    },
    strike(x, host) { const s = host.getSong && host.getSong(); for (const n of L().diatonicChordMidis(x, s ? s.key || 0 : 0)) host.playNote(host.melodicTrack(0), n, 560, 86); },
  },

  form: {
    name: 'Song form', board: 'form', phases: () => L().FORM_STUDIO_STEPS, lesson: i => { const x = L().FORM_STUDIO_STEPS[i]; return { title: x.goal, ask: x.ask, text: [], recap: x.recap }; },
    parts: ['INTRO', 'VERSE', 'CHORUS', 'BRIDGE', 'OUTRO'], blank: i => (i ? L().FORM_STUDIO_STEPS[i - 1].example.slice() : []), empty: d => !d.length, answer: i => L().FORM_STUDIO_STEPS[i].example.slice(), sound: () => null,
    check(i, d) {
      const miss = L().FORM_STUDIO_STEPS[i].rules.find(r => !(r.first ? d[0] === r.first : r.prefix ? r.prefix.every((k, n) => d[n] === k) : r.twice ? d.filter(k => k === r.twice).length > 1 : r.before ? d.indexOf(r.before[0]) >= 0 && d.indexOf(r.before[1], d.indexOf(r.before[0]) + 1) > 0 : r.last ? d[d.length - 1] === r.last : d.length >= r.min));
      const low = s => s.toLowerCase(), text = r => (r.first ? 'Start with the ' + low(r.first) : r.prefix ? 'Begin ' + r.prefix.map(low).join(', ') : r.twice ? 'The ' + low(r.twice) + ' comes twice' : r.before ? 'A ' + low(r.before[0]) + ', then a ' + low(r.before[1]) : r.last ? 'End with the ' + low(r.last) : r.min + ' sections or more') + '.';
      return { ok: !miss, say: miss ? (d.length ? text(miss) : '') : L().FORM_STUDIO_STEPS[i].recap, bad: [] };
    },
  },
};

// ======================================================================= the boards
/** notes on a grid of steps and pitches: a pointer writes where it lands; the arrows move a cursor and Enter writes there */
function noteBoard(page) {
  const NS = 'http://www.w3.org/2000/svg', say = h('span.k-sr', null, 'The arrows move, Enter writes or takes out a note.'); say.id = 'crs-how';
  const names = h('div.crs-names', { 'aria-hidden': 'true' }), svg = doc.createElementNS(NS, 'svg'), head = h('div.crs-play', { 'aria-hidden': 'true', hidden: true }), box = h('div.crs-grid', { tabindex: 0, role: 'application', 'aria-describedby': say.id }, svg, head), roll = h('div.crs-roll', null, box), el = h('div.crs-board', null, names, roll, say);
  let v = null, k = 1, H = 24, cur = { i: 0, r: 0 }, seenAt = '', over = null; const TOP = 26;
  svg.setAttribute('aria-hidden', 'true');
  const X = s => (s - v.from) * k, Y = n => TOP + v.rows.indexOf(n) * H;
  const line = (way, cls) => { const p = way.filter(q => v.rows.includes(q.n)).map(q => { const t = v.slots.find(x => x.s === q.s) || { l: 4 }; return [X(q.s) + t.l * k / 2, Y(q.n) + H / 2]; }); return `<polyline class="${cls}" points="${p.map(q => q.join(',')).join(' ')}"/>` + p.map(q => `<circle class="${cls}" cx="${q[0]}" cy="${q[1]}" r="4"/>`).join(''); };
  const cellAt = e => { const b = svg.getBoundingClientRect(), s = v.from + (e.clientX - b.left) / k, r = Math.floor((e.clientY - b.top - TOP) / H), i = v.slots.findIndex(q => s >= q.s && s < q.s + q.l); return i < 0 || r < 0 || r >= v.rows.length ? null : { i, r }; };
  const place = c => { const t = v.slots[c.i], n = v.rows[c.r], b = v.bars.findIndex(q => t.s >= q.s && t.s < q.s + q.l), bar = v.bars[b], step = v.slots.filter(q => bar && q.s >= bar.s && q.s < t.s).length + 1, on = v.notes.find(q => q.n === n && t.s >= q.s && t.s < q.s + q.l); return note(n).replace('#', ' sharp ') + ', ' + (bar && bar.l > t.l ? 'bar ' + (b + 1) + ', place ' + step : 'place ' + (b + 1)) + (v.say ? ', ' + v.say(t.s, n) : '') + ', ' + (on ? (on.tone === 'given' ? 'the cantus' : 'a note') : 'empty'); };
  const mark = () => { for (const g of svg.querySelectorAll('.crs-cur,.crs-over')) g.remove(); let html = '';
    const at = over || (box.matches(':focus-visible') ? cur : null); if (at && !page.playing) { const t = v.slots[at.i], n = v.rows[at.r], gh = v.ghosts && v.ghosts.find(q => q.s === t.s && q.n === n && q.way); html = (gh ? `<g class="crs-over">${line(gh.way, 'is-way is-hot')}</g>` : '') + `<rect class="${over ? 'crs-over' : 'crs-cur'}" x="${X(t.s) + 1.5}" y="${Y(n) + 1.5}" width="${t.l * k - 3}" height="${H - 3}"/>`; }
    if (html) svg.insertAdjacentHTML('beforeend', html); };
  const press = c => page.touch(v.slots[c.i].s, v.rows[c.r]);
  box.addEventListener('pointermove', e => { const c = cellAt(e), t = c ? c.i + '.' + c.r : ''; if (t === seenAt) return; seenAt = t; over = c; mark(); });
  box.addEventListener('pointerleave', () => { over = null; seenAt = ''; mark(); });
  box.addEventListener('click', e => { const c = cellAt(e); if (c) { cur = c; press(c); } });
  box.addEventListener('focus', () => { mark(); }); box.addEventListener('blur', mark);
  box.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return; const go = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], Home: [-999, 0], End: [999, 0], PageUp: [0, -7], PageDown: [0, 7] }[e.key];
    if (go) { cur = { i: clamp(cur.i + go[0], 0, v.slots.length - 1), r: clamp(cur.r + go[1], 0, v.rows.length - 1) }; over = null; mark(); const t = v.slots[cur.i], x = X(t.s); if (x < roll.scrollLeft || x + t.l * k > roll.scrollLeft + roll.clientWidth) roll.scrollLeft = x - 40; K().announce(place(cur)); }
    else if (e.key === 'Enter' || e.key === ' ') { if (!e.repeat) { over = null; press(cur); K().announce(place(cur)); } }
    else return;
    e.preventDefault(); e.stopPropagation();
  });
  let first = true;
  return { el, draw(next) {
    v = next; H = root.matchMedia && root.matchMedia('(pointer: coarse)').matches ? 30 : 24;
    const least = Math.min(...v.slots.map(q => q.l)), wide = v.end - v.from; k = Math.max(roll.clientWidth / wide, H / least) || 1;
    const w = Math.floor(wide * k), bot = TOP + v.rows.length * H, high = bot + (v.foot ? 24 : 0), p = [];
    v.bars.forEach((b, i) => { p.push(`<rect class="crs-bar${i % 2 ? ' is-odd' : ''}" x="${X(b.s)}" y="${TOP}" width="${b.l * k}" height="${bot - TOP}"/><text class="crs-bar-t is-${b.state || 'none'}" x="${X(b.s) + b.l * k / 2}" y="17">${b.state === 'ok' ? '✓ ' : b.state === 'bad' ? '! ' : ''}${esc(b.l * k < 62 ? b.text.replace('BAR ', '') : b.text)}</text>`); });
    for (const q of v.shade || []) p.push(`<rect class="crs-shade" x="${X(q.s)}" y="${Y(q.n)}" width="${q.l * k}" height="${H}"/>`);
    v.rows.forEach((n, r) => p.push(`<line class="crs-line${pc(n) === 0 ? ' is-c' : ''}" x1="0" x2="${w}" y1="${TOP + (r + 1) * H}" y2="${TOP + (r + 1) * H}"/>`));
    for (const q of v.slots) p.push(`<line class="crs-line${v.beat && q.s % v.beat ? '' : ' is-beat'}" x1="${X(q.s)}" x2="${X(q.s)}" y1="${TOP}" y2="${bot}"/>`);
    for (const b of v.bars) p.push(`<line class="crs-line is-bar" x1="${X(b.s)}" x2="${X(b.s)}" y1="${TOP}" y2="${bot}"/>`);
    const cell = (q, cls) => `<rect class="${cls}" x="${X(q.s) + 2}" y="${Y(q.n) + 2}" width="${Math.max(6, q.l * k - 4)}" height="${H - 4}"/>`, word = (q, cls, t) => (t ? `<text class="crs-t ${cls}" x="${X(q.s) + q.l * k / 2}" y="${Y(q.n) + H / 2 + 4}">${esc(t)}</text>` : '');
    for (const q of v.ghosts || []) if (v.rows.includes(q.n)) p.push(cell(q, q.good ? 'crs-ghost' : 'crs-ghost is-dead'), word(q, 'is-ghost', q.text));
    if (v.way && v.way.length > 1) p.push(line(v.way, 'is-way')); if (v.back && v.back.length) p.push(line(v.back, 'is-back'));
    for (const q of v.notes) if (v.rows.includes(q.n)) p.push(cell(q, 'crs-note is-' + q.tone), word(q, 'is-' + q.tone, (q.tone === 'bad' ? '! ' : '') + (q.l * k > 30 || q.text.length < 2 ? q.text : '')));
    for (const q of v.foot || []) p.push(`<text class="crs-foot is-${q.tone}" x="${X(q.s) + 12}" y="${bot + 17}">${esc(q.text)}</text>`);
    svg.setAttribute('width', w); svg.setAttribute('height', high); svg.innerHTML = p.join(''); box.style.width = w + 'px'; box.style.height = high + 'px'; head.style.height = bot - TOP + 'px'; head.style.top = TOP + 'px';
    names.innerHTML = v.rows.map((n, r) => `<span class="${pc(n) === 0 ? 'is-c' : ''}" style="top:${TOP + r * H}px;height:${H}px">${note(n)}</span>`).join(''); names.style.height = high + 'px';
    box.setAttribute('aria-label', page.c.name + (page.playing === 'example' ? ', the example' : ', your notes') + ': ' + v.slots.length + ' places by ' + v.rows.length + ' notes');
    if (first && w) { first = false; const at = v.notes.length ? v.rows.indexOf(v.notes[0].n) : v.rows.length >> 1; cur = { i: 0, r: clamp(at, 0, v.rows.length - 1) }; }
    cur = { i: clamp(cur.i, 0, v.slots.length - 1), r: clamp(cur.r, 0, v.rows.length - 1) }; mark();
  }, tick(step) { head.hidden = step < 0; if (step < 0 || !v) return; const q = K().reduced() ? (v.slots.filter(t => t.s <= step).pop() || v.slots[0]).s : step, x = X(q); head.style.transform = `translateX(${x}px)`; if (x > roll.scrollLeft + roll.clientWidth - 20 || x < roll.scrollLeft) roll.scrollLeft = x - 20; } };
}

/** a course by its name, with its lessons here. null: there is none of that name */
async function bring(id) {
  const c = Object.hasOwn(COURSES, id) ? COURSES[id] : null, all = L().state.courses;
  if (c && !['chords', 'form'].includes(id) && !all[id]) {
    const text = await root.S88L.fetchText('spl/courses/' + id + '.spl');
    if (typeof text !== 'string') throw new Error(root.S88L10n.t('learn-its-lessons-are-not-here'));
    all[id] = L().parseCourseSpl(id, text);
  }
  return c;
}
/** what is written in lesson I of it so far, or what it begins with */
const draft = (id, i) => { const c = COURSES[id]; return S().drafts[c.key ? c.key(i) : id + ':' + i] || c.blank(i); };

root.S88Course = { sentence, noteBoard, COURSES, bring, draft };
})(typeof window !== 'undefined' ? window : globalThis);
