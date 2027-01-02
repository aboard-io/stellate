// STELLATE 88 core: A PART WRITTEN FROM ELSEWHERE: a part or a sound of the open song written again in the manner of a genre (band.rewrite), and a few
// notes grown into a line by copies that answer, vary, climb or turn over (phrase.grow). Nothing is drawn here: the room Write
// (ui/room-compose.js) lets a person hear both before they are put in the song. What works them out is window.S88Compose:
//   rewrite(song, made, { k, t })    SONG with part K, or sound T, or all of it, written again from MADE, a song of a genre: { song, touched }
//   grow(notes, len, how, home)      the whole line of an idea
//   grown(song, { notes, len, how, oct, t, k })   SONG with that line in sound T, in part K alone
//   pitchOf(song, d, oct)            the note of a degree
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, O = window.S88Ops, H = window.S88Chords, clone = O.clone;
const mod = (/** @type {number} */ a, /** @type {number} */ n) => ((a % n) + n) % n, clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v));
const perBar = (/** @type {any} */ tr) => 16 / (/** @type {any} */ (M)._internal.DIV_STEPS[tr.div] || 1);
// ===================================================================== a genre's writing put into another song
/** a note some steps along the scale; one between two steps stays between them */
const along = (/** @type {number} */ n, /** @type {number} */ d, /** @type {number} */ key, /** @type {number[]} */ sc) => { const rel = n - key, o = Math.floor(rel / 12), pc = rel - o * 12; let k = 0; sc.forEach((x, i) => { if (x <= pc) k = i; }); const g = o * sc.length + k + d, o2 = Math.floor(g / sc.length); return key + o2 * 12 + (sc[g - o2 * sc.length] ?? 0) + pc - (sc[k] ?? 0); };
/** the step of the scale a sequence of chords starts from: a sound that follows the chords is written against it */
const homeOf = (/** @type {any} */ song, /** @type {any} */ scene) => { const p = song.progs.find(x => x.id === (scene || {}).prog), c = p && (p.home || p.chords[0]); if (!c) return 0; const sc = M.scaleSteps(song.scale) || M.SCALES.MAJOR, i = sc.indexOf(mod(H.rootPc(c, song) - (song.key || 0), 12)); return i < 0 ? 0 : i > sc.length / 2 ? i - sc.length : i; };
/** a note begins on a step; on a grid that is less fine, what is over goes in its offset (hundredths of a step) */
const onStep = (/** @type {number} */ at, o = 0) => { const s = Math.floor(at + 1e-6); return { s, o: clamp(Math.round(o + (at - s) * 100), -100, 100) }; };
const ROLE = (/** @type {string} */ n) => (/intro|verse|chorus|drop|build|bridge|break|solo|head|tag|outro/i.exec(n || '') || [''])[0].toUpperCase().replace('DROP', 'CHORUS');
/** the open song with SOUNDS (a set of tracks) written again from MADE, a song of a genre: everywhere, or in section K alone */
function rewrite(song, made, { k = null, t = null }) {
  const out = clone(song), from = clone(made), B = M.band, mine = B.membersOf(out), theirs = B.membersOf(from), move = ((mod((out.key || 0) - (from.key || 0), 12) + 5) % 12) - 5;
  // the genre's notes in this song's key and scale
  from.tracks.forEach((tr, i) => { if (tr.mode !== 3 && theirs[i] !== 0) for (const p of tr.patterns) p.notes.forEach(n => { n.n = clamp(n.n + move, 0, 127); }); }); from.key = out.key || 0; B.modeShift(from, out.scale || 'MAJOR');
  const scenes = x => Object.fromEntries(x.scenes.map(q => [q.id, q])), fs = scenes(from), starts = x => { let b = 0; return x.sections.map(q => { const at = b; b += q.bars || 4; return at / Math.max(1, x.sections.reduce((a, z) => a + (z.bars || 4), 0)); }); }, at0 = starts(out), at1 = starts(from), used = new Map();
  /** the genre's section most like this one: of the same kind, near the same place, where this member plays */
  const like = (i, f) => { const name = ROLE((out.scenes.find(q => q.id === out.sections[i].scene) || {}).name); let best = -1, score = 1e9; from.sections.forEach((q, j) => { const sc = fs[q.scene]; if (!sc || !(sc.pats[f] >= 0) || !from.tracks[f].patterns[sc.pats[f]].notes.length) return; const v = Math.abs(at1[j] - at0[i]) + (name && ROLE(sc.name) === name ? 0 : 1); if (v < score) { score = v; best = j; } }); return best; };
  const write = (tr, i, f, old) => { const j = like(i, f); if (j < 0) return null; const sc = fs[from.sections[j].scene], src = from.tracks[f], p = src.patterns[sc.pats[f]], r = perBar(tr) / perBar(src), sc2 = out.scenes.find(q => q.id === out.sections[i].scene), scale = M.scaleSteps(out.scale) || M.SCALES.MAJOR, d = tr.mode === 3 ? 0 : homeOf(out, sc2) - homeOf(from, sc);
    return { ...(old || {}), name: old ? old.name : (sc2.name || 'PART').slice(0, 16), len: Math.max(1, Math.round(p.len * r)), mangles: old ? old.mangles || [] : [], lanes: old && old.len === Math.round(p.len * r) ? old.lanes || [] : [], subs: undefined, padSteps: undefined, spans: undefined, srcs: undefined, made: undefined, notes: p.notes.map(n => M.note({ ...n, ...onStep(n.s * r, n.o || 0), l: Math.max(1, n.l * r), n: d ? clamp(along(n.n, d, out.key || 0, scale), 0, 127) : n.n })) }; };
  const rows = out.tracks.map((tr, i) => { if ((t != null && i !== t) || tr.mode === 4 || mine[i] < 0) return -1; const same = theirs.map((m, f) => (m === mine[i] && (from.tracks[f].mode === 3) === (tr.mode === 3) ? f : -1)).filter(f => f >= 0); if (!same.length) return -1; const n = used.get(mine[i]) || 0; used.set(mine[i], n + 1); return t != null ? same[0] : n < same.length ? same[n] : -1; });
  const touch = new Set();
  if (k != null) { // the part gets a scene of its own where others play the same one
    const sec = out.sections[k]; let scene = out.scenes.find(q => q.id === sec.scene); if (out.sections.filter(q => q.scene === sec.scene).length > 1) { let n = out.scenes.length + 1; while (out.scenes.some(q => q.id === 's' + n)) n++; scene = { ...clone(scene), id: 's' + n }; out.scenes.push(scene); sec.scene = scene.id; }
    rows.forEach((f, i) => { if (f < 0) return; const tr = out.tracks[i], p = scene.pats[i], shared = out.scenes.some(q => q !== scene && q.pats[i] === p), next = write(tr, k, f, tr.patterns[p]); if (!next) return; touch.add(i); if (p >= 0 && !shared) tr.patterns[p] = next; else if (tr.patterns.length < 64) { scene.pats[i] = tr.patterns.length; tr.patterns.push(next); } });
  } else rows.forEach((f, i) => { if (f < 0) return; const tr = out.tracks[i], done = new Set(); out.sections.forEach((sec, j) => { const p = (out.scenes.find(q => q.id === sec.scene) || { pats: [] }).pats[i]; if (!(p >= 0) || done.has(p) || !tr.patterns[p]) return; done.add(p); const next = write(tr, j, f, tr.patterns[p]); if (next) { tr.patterns[p] = next; touch.add(i); } }); });
  // (a line written for its own chords is drawn to the notes of these)
  if (t != null || k == null) for (const i of touch) if (out.tracks[i].mode !== 3) { const f = from.tracks[rows[i]].follow || 'DEGREE'; out.tracks[i].follow = f === 'OFF' ? 'CHORD TONES' : f; }
  return { song: JSON.parse(JSON.stringify(out)), touched: [...touch] };
}

// ===================================================================== an idea grown
/** NOTES ({s, l, d}: a step, a length, a degree above home) and how each copy of them is to go: the whole line. HOME: a scale's degrees in an octave */
function grow(notes, len, how, home = 7) {
  const idea = [...notes].sort((a, b) => a.s - b.s), first = idea[0] ? idea[0].d : 0, half = len / 2, near = d => Math.round(d / home) * home;
  const as = { same: l => l, up: l => l.map(n => ({ ...n, d: n.d + 1 })), down: l => l.map(n => ({ ...n, d: n.d - 1 })), turn: l => l.map(n => ({ ...n, d: 2 * first - n.d })), back: l => l.map(n => ({ ...n, s: len - n.s - n.l })).sort((a, b) => a.s - b.s),
    // (the first half as it was, the second a step away and back)
    vary: l => l.map((n, i) => (n.s < half ? n : { ...n, d: n.d + (i % 2 ? 1 : -1) })),
    // (the same rhythm, falling to home, and the last note held)
    answer: l => { const n = l.length; return l.map((x, i) => { const w = n > 1 ? i / (n - 1) : 1, d = i === n - 1 ? near(first) : Math.round(x.d * (1 - w) + (near(first) + (i % 2 ? 1 : 0)) * w); return { ...x, d, l: i === n - 1 ? Math.max(x.l, Math.min(len - x.s, 4)) : x.l }; }); } };
  return how.flatMap((k, i) => (as[k] || as.same)(idea).map(n => ({ s: n.s + i * len, l: n.l, d: n.d })));
}
const scaleOf = (/** @type {any} */ s) => M.scaleSteps(s.scale) || M.SCALES.MAJOR;
/** @param {any} s @param {number} d a degree above home @param {number} oct */
const pitchOf = (s, d, oct) => { const sc = scaleOf(s), o = Math.floor(d / sc.length); return clamp((s.key || 0) + 36 + 12 * (oct + 1) + 12 * o + sc[d - o * sc.length], 0, 127); };
/** @param {any} song @param {any} idea */
function grown(song, { notes, len, how, oct = 1, t, k }) {
  const out = clone(song), tr = out.tracks[t], sec = out.sections[k], r = perBar(tr) / 16; let sc = out.scenes.find((/** @type {any} */ q) => q.id === sec.scene);
  if (out.sections.filter((/** @type {any} */ q) => q.scene === sec.scene).length > 1) { let n = out.scenes.length + 1; while (out.scenes.some((/** @type {any} */ q) => q.id === 's' + n)) n++; sc = { ...clone(sc), id: 's' + n }; out.scenes.push(sc); sec.scene = sc.id; }
  const p = sc.pats[t], old = tr.patterns[p], shared = !old || out.scenes.some((/** @type {any} */ q) => q !== sc && q.pats[t] === p), d = (tr.follow || 'DEGREE') === 'OFF' ? 0 : homeOf(out, sc);
  const next = { name: 'IDEA', len: Math.max(1, Math.round(len * how.length * r)), notes: grow(notes, len, how, scaleOf(song).length).map(n => M.note({ ...onStep(n.s * r), l: Math.max(1, n.l * r), n: pitchOf(song, n.d + d, oct), v: n.s % 16 ? 96 : 108 })), lanes: [], mangles: [] };
  if (shared && tr.patterns.length < 64) { sc.pats[t] = tr.patterns.length; tr.patterns.push(next); } else tr.patterns[p] = { ...next, name: old ? old.name : next.name };
  return JSON.parse(JSON.stringify(out));
}
/** @type {any} */ (window).S88Compose = { rewrite, grow, grown, pitchOf };
// ===================================================================== the commands
const WAYS = ['same', 'vary', 'answer', 'up', 'down', 'turn', 'back'], place = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => (a.t != null && !c.s.tracks[a.t] ? 'There is no such track' : a.k != null && !c.s.sections[a.k] ? 'The song has no such part' : '');
/** the name of a genre as the band has it @param {string} n */
const genreOf = n => [n, n.toUpperCase()].find(x => M.band.genre(x)) || '';
/** what is written again, of a song that is there @param {CommandCtx} c @param {CommandArgs} a @param {any} song */
const again = (c, a, song) => rewrite(c.s, song, a.t != null ? { t: a.t } : { k: a.k });
/** @param {CommandCtx} c @param {CommandArgs} a */
const no = (c, a) => place(c, a) || ((a.t != null) === (a.k != null) ? 'Say which part of the song, k, or which track, t' : !a.genre && !a.song ? 'Name a genre, or give a song of one' : a.genre && !genreOf(a.genre) ? 'There is no genre called ' + a.genre
  : a.song && !(Array.isArray(a.song.tracks) && Array.isArray(a.song.sections) && a.song.band) ? 'Give a whole song that a genre has written' : a.song && !again(c, a, a.song).touched.length ? 'This genre has nothing to put there' : '');
/** the part it goes in: k, or the one in front @param {CommandArgs} a */
const partIn = a => a.k ?? (window.S88State.U.arrange.at | 0);
/** @param {CommandCtx} c @param {CommandArgs} a */
const noIdea = (c, a) => place(c, { ...a, k: partIn(a) }) || (!Array.isArray(a.notes) || !a.notes.length || !a.notes.every((/** @type {any} */ n) => n && Number.isInteger(n.d) && n.s >= 0 && n.l > 0) ? 'Give some notes as { s, l, d }: a step, a length, and a degree above home' : !(a.len >= 1 && a.len <= 64) ? 'The idea is 1 to 64 steps long' : a.how && (!a.how.length || a.how.length > 16 || a.how.some((/** @type {any} */ w) => !WAYS.includes(w))) ? 'Each copy goes one of these ways: ' + WAYS.join(', ')
  : c.s.tracks[a.t ?? c.t].mode > 2 ? 'Choose a track that plays keys' : '');
C.defs('generate', [
  { id: 'band.rewrite', outside: 'a genre writes its song first', args: { genre: 'str?', seed: 'int?', song: 'obj?', k: 'int?', t: 'int?' }, writes: ['tracks', 'scenes', 'sections'], label: (c, a) => (a.t != null ? 'THIS SOUND' : 'THIS PART') + ' FROM ' + String(a.genre || 'A GENRE').toUpperCase(), icon: 'pencil',
    when: (c, a) => !no(c, a), whyNot: no, tip: 'Write one part of the song (k), or one sound in all of it (t), again in the manner of a genre. It takes the key, the scale and the chords of this song', words: ['genre', 'style', 'compose', 'rewrite'],
    needs: () => null, gen: (c, r) => ({ genre: 'House', seed: 1 + Math.floor(r() * 90), k: Math.floor(r() * c.s.sections.length) }), examples: [{ say: 'The second part in the manner of House', args: { genre: 'House', seed: 3, k: 1 } }, { say: 'The bass alone', args: { genre: 'House', t: 1 } }],
    run: (c, a) => {
      const ops = (/** @type {any} */ song) => { const r = again({ ...c, s: M.song }, a, song); if (!r.touched.length) { window.S88Host.say('This genre has nothing to put there'); return false; } return O.diff(M.song, r.song); };
      if (a.song) return ops(a.song); const was = M.song.id;
      return A.bandMake(genreOf(a.genre), a.seed ?? 1).then((/** @type {any} */ song) => (M.song.id === was && !place({ ...c, s: M.song }, a) ? ops(song) : false)); } },
  { id: 'phrase.grow', args: { notes: 'list', len: 'int', how: 'list?', oct: 'int?', t: 'int?', k: 'int?' }, writes: ['tracks', 'scenes', 'sections'], label: 'GROW AN IDEA', icon: 'pencil', when: (c, a) => !noIdea(c, a), whyNot: noIdea,
    tip: 'A few notes grown into a line of copies, in one part of the song. how has a way for each copy: ' + WAYS.join(', ') + '. oct: 0 low, 1 in the middle, 2 high', words: ['idea', 'motif', 'develop', 'answer', 'vary', 'line'],
    gen: (c, r) => c.s.tracks[c.t].mode > 2 ? null : ({ notes: [0, 4, 8].map(s => ({ s, l: 2, d: Math.floor(r() * 7) })), len: 16, how: ['same', WAYS[Math.floor(r() * WAYS.length)]] }), examples: [{ say: 'Three notes, and their answer, on track 2', args: { notes: [{ s: 0, l: 2, d: 0 }, { s: 4, l: 2, d: 2 }, { s: 8, l: 4, d: 4 }], len: 16, how: ['same', 'answer'], t: 1, k: 0 } }],
    run: (c, a) => O.diff(c.s, grown(c.s, { notes: a.notes, len: a.len, how: a.how || ['same'], oct: a.oct ?? 1, t: a.t ?? c.t, k: partIn(a) })) }
]);
})();
