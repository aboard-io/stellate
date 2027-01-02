// WRITE, as a room: ways to begin a song. FROM A GENRE: one is chosen, what makes it what it is stands in plain words with its
// beat drawn, a few dials change it, and it is heard on an engine of its own while the open song stays as it is. Then it is written
// as a new song, or only a part or a sound of the open song is written again in its manner. Changed, it can be kept as a genre of
// your own. FROM AN IDEA: a few notes on a small grid, grown by copies that answer, vary, climb or turn over, and put in a part.
// The genre in hand is the draft of the design.genre.* commands; the song is changed by one edit. Fills S88Rooms.made.compose;
// the two pure parts, rewrite and grow, are window.S88Compose.
(function () {
'use strict';
const msg = window.S88L10n.t;
const Units = window.S88Units;
const M = window.S88, A = window.S88App, C = window.S88C, O = window.S88Ops, H = window.S88Chords, L = window.S88L, P = window.S88Plain, { h, icon, choice } = P, S = () => M.song, mod = (/** @type {number} */ a, /** @type {number} */ n) => ((a % n) + n) % n, clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v)), clone = O.clone;
const NS = 'http://www.w3.org/2000/svg', s = (/** @type {string} */ tag, o, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(o || {})) if (v != null && v !== false) e.setAttribute(k, v); e.append(...kids.flat(2).filter(x => x != null && x !== false)); return e; };
const perBar = tr => 16 / (M._internal.DIV_STEPS[tr.div] || 1), PLAY = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 4l14 8-14 8z"/></svg>', STOP = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 6h12v12H6z"/></svg>';

// ===================================================================== a genre's writing put into another song
/** a note some steps along the scale; one between two steps stays between them */
const along = (/** @type {number} */ n, /** @type {number} */ d, /** @type {number} */ key, /** @type {number[]} */ sc) => { const rel = n - key, o = Math.floor(rel / 12), pc = rel - o * 12; let k = 0; sc.forEach((x, i) => { if (x <= pc) k = i; }); const g = o * sc.length + k + d, o2 = Math.floor(g / sc.length); return key + o2 * 12 + (sc[g - o2 * sc.length] ?? 0) + pc - (sc[k] ?? 0); };
/** the step of the scale a sequence of chords starts from: a sound that follows the chords is written against it */
const homeOf = (song, scene) => { const p = song.progs.find(x => x.id === (scene || {}).prog), c = p && (p.home || p.chords[0]); if (!c) return 0; const sc = M.scaleSteps(song.scale) || M.SCALES.MAJOR, i = sc.indexOf(mod(H.rootPc(c, song) - (song.key || 0), 12)); return i < 0 ? 0 : i > sc.length / 2 ? i - sc.length : i; };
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
    return { ...(old || {}), name: old ? old.name : (sc2.name || 'PART').slice(0, 16), len: Math.max(1, Math.round(p.len * r)), mangles: old ? old.mangles || [] : [], lanes: old && old.len === Math.round(p.len * r) ? old.lanes || [] : [], subs: undefined, padSteps: undefined, spans: undefined, srcs: undefined, made: undefined, notes: p.notes.map(n => M.note({ ...n, s: n.s * r, l: Math.max(1, n.l * r), n: d ? clamp(along(n.n, d, out.key || 0, scale), 0, 127) : n.n })) }; };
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
const GROW = window.S88L10n.table(() => ([
  ['same', msg('compose-grow-again')],
  ['vary', msg('compose-grow-varied')],
  ['answer', msg('compose-grow-answer')],
  ['up', msg('compose-grow-higher')],
  ['down', msg('compose-grow-lower')],
  ['turn', msg('compose-grow-upside-down')],
  ['back', msg('compose-grow-backwards')]
]));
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
window.S88Compose = { rewrite, grow, GROW };

// ===================================================================== what a genre is, in words
const MODE = window.S88L10n.table(() => ({
  ION: msg('compose-mode-major'),
  DOR: msg('compose-mode-dorian-a-minor-key-with-a'),
  PHR: msg('compose-mode-phrygian-a-dark-minor-key'),
  LYD: msg('compose-mode-lydian-a-floating-major-key'),
  MIX: msg('compose-mode-mixolydian-a-bluesy-major-key'),
  AEO: msg('compose-mode-minor'),
  HAR: msg('compose-mode-harmonic-minor'),
  PMAJ: msg('compose-mode-a-five-note-major-scale'),
  HIJAZ: msg('compose-mode-hijaz'),
  SHUR: msg('compose-mode-shur'),
  HOMAYUN: msg('compose-mode-homayun'),
  CHAHARGAH: msg('compose-mode-chahargah'),
  PELOG: msg('compose-mode-pelog')
}));
const RICH = window.S88L10n.table(() => ({
  PLAIN: msg('compose-rich-plain-three-note-chords'),
  SEVENS: msg('compose-rich-four-note-seventh-chords'),
  NINE: msg('compose-rich-lush-ninth-chords'),
  DOM7: msg('compose-rich-bluesy-seventh-chords'),
  JAZZ: msg('compose-rich-jazz-chords-full-of-extra-notes')
})), DRUM = window.S88L10n.table(() => ({
  K: msg('compose-drum-kick'),
  S: msg('compose-drum-snare'),
  C: msg('compose-drum-clap'),
  H: msg('compose-drum-hat'),
  O: msg('compose-drum-open-hat'),
  T: msg('compose-drum-tom'),
  R: msg('compose-drum-rim'),
  B: msg('compose-drum-bell')
}));
const FORMS = window.S88L10n.table(() => ({
  SONG: msg('compose-forms-verses-and-choruses'),
  DANCE: msg('compose-forms-builds-and-drops'),
  HEAD: msg('compose-forms-a-tune-solos-then-the-tune'),
  BLUES: msg('compose-forms-twelve-bar-rounds'),
  DUB: msg('compose-forms-verses-that-fall-away-to-echoes'),
  ARC: msg('compose-forms-one-long-rise')
}));
/** a genre in a few lines, each a name and a sentence, from its own settings */
function says(g) {
  const L10n = window.S88L10n, commas = parts => L10n.list(parts, { type: 'unit', style: 'short' }), d = g.drums || {}, hit = (k, l) => l.filter(i => d[k]?.[i] && d[k][i] !== '.').length, steps = Math.max(...Object.values(d).map(x => x.length), 0);
  const between = g.bpmLo && g.bpmHi && g.bpmLo !== g.bpmHi, swung = g.feel?.swing > 57 || g.swing > 30;
  const line = (name, words) => [name, msg('compose-line', { words: words[0].toLocaleUpperCase(L10n.lang()) + words.slice(1) })];
  const out = [line(msg('compose-speed'), commas([
    between ? msg('compose-beats-a-minute-between', { from: g.bpmLo, to: g.bpmHi }) : msg('compose-beats-a-minute', { bpm: g.bpm }),
    swung ? msg('compose-swung') : msg('compose-straight')
  ]))];
  if (steps === 16) {
    const claps = hit('C', [4, 12]) === 2, hats = (d.H || '').split('').filter(c => c !== '.').length;
    out.push(line(msg('compose-beat'), commas([
      hit('K', [0, 4, 8, 12]) === 4 ? msg('compose-a-kick-on-every-beat') : hit('K', [0]) ? msg('compose-a-kick-that-moves') : /[^.]/.test(d.K || '') ? msg('compose-a-late-kick') : msg('compose-no-kick'),
      claps ? msg('compose-claps-on-two-and-four') : hit('S', [4, 12]) === 2 && msg('compose-a-snare-on-two-and-four'),
      hats > 11 ? msg('compose-quick-hats') : hats > 5 ? msg('compose-steady-hats') : hats && msg('compose-few-hats')
    ].filter(Boolean))));
  }
  const cycle = g.cycles?.[0], moves = cycle ? cycle.filter((x, i, l) => !i || x !== l[i - 1]).map(x => H.DEGREES[x]) : [];
  out.push(line(msg('compose-chords'), msg('compose-chords-in-scale', {
    chords: RICH[g.chord] || msg('compose-plain-chords'), scale: MODE[g.mode] || msg('compose-its-own-scale'),
    moves: commas(moves), count: moves.length
  })));
  // (a style's name often says what plays it: a "walking bass")
  const style = (who, word, say) => who?.style && (who.style.includes(word) ? who.style : say(who.style));
  const playing = [style(g.bassline, 'bass', s => msg('compose-style-bass', { style: s })), style(g.comping, 'chords', s => msg('compose-style-chords', { style: s })), style(g.melody, 'tune', s => msg('compose-style-tune', { style: s }))].filter(Boolean);
  if (playing.length) out.push(line(msg('compose-playing'), commas(playing)));
  const form = FORMS[g.plan] || msg('compose-its-own-form');
  out.push(line(msg('compose-shape'), g.secbars ? msg('compose-form-in-parts', { form, bars: g.secbars }) : form));
  return out;
}
const cap = x => x[0].toUpperCase() + x.slice(1);
const curve = v => { const f = [x => 0.45 + 0.3 * Math.sin(x * 9), x => 0.15 + 0.8 * x, x => 0.95 - 0.8 * x, x => 0.15 + 0.8 * Math.sin(x * Math.PI), x => 0.5 + 0.35 * Math.sin(x * 4 * Math.PI), () => 0.5][v]; return s('svg', { viewBox: '0 0 44 22', width: 44, height: 22, 'aria-hidden': 'true' }, s('path', { d: 'M' + Array.from({ length: 23 }, (_, i) => [i * 2, (21 - f(i / 22) * 20).toFixed(1)].join(' ')).join('L'), fill: 'none', stroke: 'currentColor', 'stroke-width': 2.5, 'stroke-linecap': 'round' })); };
const ENERGY = window.S88L10n.table(() => ([
  msg('compose-energy-as-it-goes'),
  msg('compose-energy-rises'),
  msg('compose-energy-falls'),
  msg('compose-energy-up-and-down'),
  msg('compose-energy-waves'),
  msg('compose-energy-level')
])), GROUP = window.S88L10n.table(() => ({
  TUNE: msg('compose-group-the-tune'),
  BAND: msg('compose-group-the-band'),
  LOW: msg('compose-group-the-bass'),
  CHORDS: msg('compose-group-the-chords'),
  DRUMS: msg('compose-group-the-drums'),
  TIME: msg('compose-group-time'),
  SOUND: msg('compose-group-the-mix')
})), SLIDER_LAYER = window.S88L10n.table(() => ({
  feel: msg('compose-slider-layer-feel'),
  drums: msg('compose-slider-layer-drums'),
  bass: msg('compose-slider-layer-bass'),
  harmony: msg('compose-slider-layer-harmony'),
  scale: msg('compose-slider-layer-scale'),
  ornament: msg('compose-slider-layer-ornament'),
  instruments: msg('compose-slider-layer-instruments'),
  formMix: msg('compose-slider-layer-formMix')
}));

// what is on the bench stays when the room is left: the idea, and how it was grown
const kept = { cell: [0, 0], tab: 'genre', edTab: 'beat', chordSec: 0, themeIdx: 0, addLane: 'T', idea: [{ s: 0, l: 2, d: 0 }, { s: 3, l: 1, d: 2 }, { s: 4, l: 4, d: 4 }, { s: 10, l: 2, d: 3 }, { s: 12, l: 4, d: 2 }], len: 16, how: ['same', 'vary', 'same', 'answer'], block: 1, oct: 1, seed: 1, family: '', words: '' };

window.S88Rooms.made.compose = async (el, g, id) => {
  await window.S88Rooms.need('room-compose.css', 'genre-dials.js');
  await Promise.all([g.browse.ready(), M.band.ready, L.refreshUser('genres').catch(() => {})]);
  const st = kept, U = window.S88State.U, D = () => U.design || {}, draft = () => D().g || null, run = (/** @type {string} */ c, /** @type {CommandArgs} */ a, /** @type {{ confirmed?: boolean; history?: boolean }} */ o) => { const r = C.exec(c, a, o); return r; };
  let on = '', busy = '', made = null, madeKey = '', timer = 0, gone = false, more = false, sure = ''; const T = () => { const t = clamp(g.U.t | 0, 0, S().tracks.length - 1), l = S().tracks; return l[t] && l[t].mode === 4 ? Math.max(0, l.findIndex(x => x.mode !== 4)) : t; }, K = () => clamp(g.U.k | 0, 0, S().sections.length - 1);
  const gPaint = () => { if (typeof g.paint === 'function') g.paint(); };
  const gNice = (/** @type {unknown} */ v) => typeof g.nice === 'function' ? String(g.nice(v)) : String(v ?? '');
  const drumName = (/** @type {string} */ k) => Object.entries(DRUM).find(([x]) => x === k)?.[1] || k;
  const say = (/** @type {string} */ t) => typeof g.say === 'function' && g.say(t), nameOf = (/** @type {unknown} */ x) => gNice(x).replace(/ mine$/i, ', mine');

  // ---- the genres there are
  const own = () => (L.user.genres || []).map(x => x.name), families = () => { const f = g.browse.shelves.find(x => x.id === 'genres').families.map(x => [x.name, x.items.filter(e => e.src && e.src.raw).map(e => e.src.raw)]).filter(x => x[1].length && x[0] !== 'Yours'); return own().length ? [['Yours', own().map(n => M.band.genre(n) || { name: n })], ...f] : f; };
  const pick = name => { hush(); if (!run('design.genre.open', { name })) return say(msg('compose-that-genre-is-not-here')); st.seed = 1 + Math.floor(Math.random() * 900); sure = ''; soon(); g.paint(); };
  const base = () => { const d = draft(); return d ? (own().includes(d.name) ? d.name : d.as || d.parent || d.name) : ''; }, changed = () => !!D().gdirty;
  /** the song the genre writes now, made once for each setting of it */
  const write = async () => { const d = draft(); if (!d) return null; const key = JSON.stringify([d, st.seed, A.band.bandMembers(), A.band.bandLength()]); if (key === madeKey && made) return made; madeKey = key; const name = changed() ? d.name : base();
    if (changed() || !M.band.genre(name)) { const o = (L.user.genres || []).map(x => { try { return typeof x.json === 'string' ? JSON.parse(x.json) : x.json; } catch (e) { return null; } }).filter(x => x && x.name !== d.name); M.band.setOwnGenres(o.concat([clone(d)])); if (A.genreParts) A.genreParts.GS.G0 = null; } // (the band reads the draft as one of yours)
    const p = A.bandMake(name, st.seed).then(x => { x = clone(x); if (x.band && !own().includes(x.band.genre)) x.band.genre = base(); return x; }); made = p; p.catch(() => { if (made === p) { made = null; madeKey = ''; } }); return p; };
  let shape = null; const soon = () => { clearTimeout(timer); timer = setTimeout(async () => { try { const x = await write(); if (gone) return; shape = x; const e = el.querySelector('.w-shape'); if (e) e.replaceWith(shapeEl()); if (on && !on.startsWith('world/')) hear(on, true); } catch (e) { shape = null; } }, 350); };

  // ---- heard, on the other engine
  const hush = () => { if (on) { if (busy === on) busy = ''; on = ''; if (A.beside.on === hear.id) C.exec('library.hush', {}); } };
  // (something else may be heard in its place, or it has been stopped)
  const unwatch = A.beside.watch(id => { if (on && busy !== on && id !== hear.id) { on = ''; g.paint(); } });
  const only = (song, k) => ({ ...song, sections: [song.sections[k]] });
  const studySong = async (/** @type {string} */ key) => {
    const response = await fetch('songs/tunings/' + key + '.json');
    if (!response.ok) throw Error(response.statusText);
    return response.json();
  };
  const songFor = async what => {
    if (what.startsWith('world/')) return studySong(what.slice(6));
    if (what === 'idea') return only(withIdea(), K());
    const x = await write(); if (!x) return null;
    if (what === 'song') return x;
    const r = rewrite(S(), x, what === 'part' ? { k: K() } : { t: T() });
    return r.touched.length ? (what === 'part' ? only(r.song, K()) : r.song) : null;
  };
  const hear = async (/** @type {string} */ what, again = false) => {
    opening++;
    if (on === what && !again) { hush(); return g.paint(); }
    if (g.playing()) g.play(); C.exec('library.hush', {}); on = busy = what; if (!again) g.paint();
    let x = null; try { x = await songFor(what); } catch (e) { /* said below */ }
    if (gone || on !== what) return;
    if (!x) { on = busy = ''; say(msg(what.startsWith('world/') ? 'compose-world-error' : 'compose-it-has-nothing-to-put-there')); return g.paint(); }
    const id2 = 'compose:' + what + (again ? '' : performance.now()); if (!again) hear.id = id2;
    const ok = await C.exec('song.hear', { song: x, id: hear.id });
    if (gone || on !== what) return; busy = ''; if (!ok && A.beside.on !== hear.id) on = ''; g.paint();
  };
  const put = async what => { if (busy) return; busy = 'put'; g.paint(); try { const x = await write(); if (!x || gone) return; hush(); const n = nameOf(base());
      if (what === 'song') { if (g.openSong(clone(x), n)) { g.U.k = 0; say(msg('compose-is-open-undo-brings-the-last', { value: n })); } }
      else { const r = rewrite(S(), x, what === 'part' ? { k: K() } : { t: T() }); if (!r.touched.length) say(msg('compose-this-genre-has-nothing-to-put')); else if (g.edit(O.diff(S(), r.song), what === 'part' ? 'PART FROM ' + base() : 'SOUND FROM ' + base())) say(msg('compose-rewritten', { name: (what === 'part' ? g.secName(K()) : g.nice(S().tracks[T()].name)) })); } } catch (e) { say(msg('compose-that-could-not-be-written')); } finally { busy = ''; if (!gone) g.paint(); } };

  // ---- parts of the page
  /** @param {string} label @param {string} k @param {[string | number, string][]} items @param {string | number} at @param {(v: string) => void} set */
  const select = (label, k, items, at, set) => { const e = h('select', { class: 'pl-pick', 'aria-label': label, 'data-k': k, onchange: () => { if (e instanceof HTMLSelectElement) set(e.value); } }, items.map(([v, t]) => h('option', { value: v, selected: String(v) === String(at) }, t))); return e; };
  const partPick = () => { const n = {}; return select(msg('compose-part'), 'w-part', S().sections.map((_, k) => { const t = g.secName(k); n[t] = (n[t] || 0) + 1; return [k, t + (n[t] > 1 ? ' ' + n[t] : '')]; }), K(), v => { g.U.k = +v; if (on && !on.startsWith('world/')) hear(on, true); g.paint(); }); }, soundPick = drums => select(msg('compose-sound'), 'w-sound', S().tracks.map((t, i) => (t.mode === 4 || (!drums && t.mode === 3) ? null : [i, g.nice(t.name)])).filter(Boolean), T(), v => { g.U.t = +v; if (on && !on.startsWith('world/')) hear(on, true); g.paint(); });
  const hearBut = (/** @type {string} */ what, /** @type {string} */ label) => h('button', { type: 'button', class: 'pl-b w-hear', 'data-k': 'hear-' + what, 'aria-pressed': String(on === what), 'aria-label': on === what ? msg('compose-stop-hearing', { name: label }) : msg('compose-hear-this', { name: label }), onclick: () => hear(what) }, h('span', { html: on === what ? STOP : PLAY }), on === what ? (busy === what ? msg('compose-writing') : msg('compose-stop')) : msg('compose-hear'));
  let opening = 0;
  const openStudy = async (/** @type {string} */ key, /** @type {string} */ mode) => {
    hush();
    const request = ++opening;
    try {
      const song = await studySong(key);
      if (gone || request !== opening || st.tab !== 'world') return;
      if (mode !== 'open') {
        song.name = g.blankSong().name;
        const clear = mode === 'lead' ? song.tracks.slice(0, 1) : song.tracks;
        for (const t of clear) for (const p of t.patterns) p.notes = [];
      }
      if (g.openSong(song, song.name)) {
        g.U.k = g.U.t = 0;
        g.U.tab = 'notes';
        g.U.shut = false;
        g.leave();
      }
    } catch (error) {
      if (!gone && request === opening) say(msg('compose-world-error'));
    }
  };
  const worldEl = () => h('div', null, h('p', null, msg('compose-world-help')), h('div', { class: 'w-world' }, [
    ['rai', msg('compose-world-rai-title'), msg('compose-world-rai-mode'), msg('compose-world-rai')],
    ['hijaz', msg('compose-world-hijaz-title'), msg('compose-world-hijaz-mode'), msg('compose-world-hijaz')],
    ['arab', msg('compose-world-arab-title'), msg('compose-world-arab-mode'), msg('compose-world-arab')],
    ['turkey', msg('compose-world-turkey-title'), msg('compose-world-turkey-mode'), msg('compose-world-turkey')],
    ['iran', msg('compose-world-iran-title'), msg('compose-world-iran-mode'), msg('compose-world-iran')],
    ['segah', msg('compose-world-segah-title'), msg('compose-world-segah-mode'), msg('compose-world-segah')],
    ['yaman', msg('compose-world-yaman-title'), msg('compose-world-yaman-mode'), msg('compose-world-yaman')],
    ['bhairav', msg('compose-world-bhairav-title'), msg('compose-world-bhairav-mode'), msg('compose-world-bhairav')],
    ['hamsadhwani', msg('compose-world-hamsadhwani-title'), msg('compose-world-hamsadhwani-mode'), msg('compose-world-hamsadhwani')],
    ['china', msg('compose-world-china-title'), msg('compose-world-china-mode'), msg('compose-world-china')],
    ['korea', msg('compose-world-korea-title'), msg('compose-world-korea-mode'), msg('compose-world-korea')],
    ['japan', msg('compose-world-japan-title'), msg('compose-world-japan-mode'), msg('compose-world-japan')],
    ['java', msg('compose-world-java-title'), msg('compose-world-java-mode'), msg('compose-world-java')],
    ['bali', msg('compose-world-bali-title'), msg('compose-world-bali-mode'), msg('compose-world-bali')],
    ['gyil', msg('compose-world-gyil-title'), msg('compose-world-gyil-mode'), msg('compose-world-gyil')],
    ['bati', msg('compose-world-bati-title'), msg('compose-world-bati-mode'), msg('compose-world-bati')],
  ].map(([key = '', title = '', mode = '', prompt = '']) => {
    const action = (/** @type {string} */ label, /** @type {string} */ kind) => h('button', { type: 'button', class: 'pl-b', 'data-k': kind + '-' + key,
      'aria-label': msg('compose-world-action', { action: label, title }), onclick: () => openStudy(key, kind) }, label);
    return h('section', { class: 'rcard', 'aria-label': title }, h('h4', null, mode), h('h3', null, title),
      h('p', null, prompt), h('div', { class: 'w-world-actions' }, hearBut('world/' + key, title),
        action(msg('compose-world-open'), 'open'), action(msg('compose-world-lead'), 'lead'), action(msg('compose-world-empty'), 'empty')));
  })));
  const chooser = (selectGenre = pick, now = base(), exclude = '') => {
    const F = selectGenre === pick ? families() : families().map(([family, list]) =>
      [family, list.filter(x => x.name !== exclude && !A.band.isStudy(x.name))]
    ).filter(([, list]) => list.length);
    const q = st.words.trim().toLowerCase();
    const fam = F.find(f => f[0] === st.family) ||
      F.find(f => f[1].some(x => x.name === now)) || F[0];
    st.family = fam[0];
    const list = q ? F.flatMap(f => f[1]).filter(x =>
      [x.name, x.place, x.tradition, x.family, ...(Array.isArray(x.tags) ? x.tags : [])].join(' ').toLowerCase().includes(q)
    ).slice(0, 60) : fam[1];
    const find = h('input', {
      class: 'pl-in', type: 'search', placeholder: msg('compose-find-a-genre'),
      'aria-label': msg('compose-find-a-genre'), 'data-k': 'find', value: st.words,
      oninput: () => {
        st.words = find.value;
        const at = find.selectionStart;
        paint();
        const n = el.querySelector('[data-k=find]');
        n.focus();
        n.setSelectionRange(at, at);
      },
    });
    const item = x => h('button', {
      type: 'button', class: 'pl-b' + (x.name === now ? ' on' : ' pl-q'),
      'data-k': 'g' + x.name, 'aria-pressed': String(x.name === now),
      onclick: () => selectGenre(x.name),
    }, h('span', null, g.nice(x.name)), h('small', null, x.year ? Units.year(x.year) : (x.tradition ? g.nice(x.tradition) : '')));
    return h('section', { class: 'rcard w-pick', 'aria-label': msg('compose-genres') },
      selectGenre === pick && h('div', { class: 'w-pick-new' },
        h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'g-blank', onclick: () => { hush(); run('design.genre.blank', {}, {}); st.seed = 1 + Math.floor(Math.random() * 900); sure = ''; soon(); gPaint(); } }, msg('genre-editor-blank')),
        h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'g-from-song', disabled: !(S().tracks && S().tracks.length), onclick: () => { hush(); run('design.genre.fromSong', {}, {}); st.seed = 1 + Math.floor(Math.random() * 900); sure = ''; soon(); gPaint(); } }, msg('genre-editor-from-song'))),
      find,
      !q && select(msg('compose-family'), 'family',
        F.map(f => [f[0], (window.S88LibraryFamilies?.title(f[0]) || gNice(f[0])) + ' (' + f[1].length + ')']), fam[0],
        v => { st.family = v; paint(); }),
      h('div', { class: 'w-list' }, list.length ? list.map(item)
        : h('p', { class: 'w-say' }, msg('compose-nothing-by-that-name'))));
  };
  const beatPic = d => { const rows = Object.keys(DRUM).filter(k => /[^.]/.test((d.drums || {})[k] || '')), n = Math.max(1, ...rows.map(k => d.drums[k].length)), W = 300, X = 62, w = (W - X) / n; if (!rows.length) return h('p', { class: 'w-say' }, msg('compose-no-drums')); return s('svg', { viewBox: `0 0 ${W} ${rows.length * 19}`, class: 'w-bars', role: 'img', 'aria-label': msg('compose-a-bar-of-its-drums') }, rows.flatMap((k, y) => [s('text', { x: 0, y: y * 19 + 13, 'font-size': 12 }, DRUM[k]), ...Array.from({ length: n }, (_, i) => { const c = d.drums[k][i] || '.', hit = c !== '.'; return s('rect', { x: X + i * w + 1, y: y * 19 + 2, width: w - 2, height: 15, rx: 3, class: 'w-' + (hit ? 'hit' : i % 4 ? 'off' : 'beat'), opacity: hit && c === c.toLowerCase() && c !== 'x' ? 0.5 : 1 }); })])); };
  const shapeEl = () => { const secs = shape && shape.band && shape.band.form, total = secs ? secs.reduce((a, x) => a + x.bars, 0) : 1; return h('div', { class: 'w-shape', role: 'img', 'aria-label': secs ? msg('compose-its-parts-list', { parts: window.S88L10n.list(secs.map(x => msg('compose-bars', { name: gNice(x.role), count: x.bars }))) }) : msg('compose-its-parts') }, secs ? secs.map(x => h('span', { style: { flex: x.bars, '--l': clamp(x.level || 40, 12, 100) + '%' }, title: msg('compose-bars', { name: gNice(x.role), count: x.bars }) }, h('i'), x.bars / total > 0.06 && h('small', null, gNice(x.role)))) : h('small', { class: 'w-say' }, msg('compose-writing'))); };
  const dialKnob = d => window.S88Controls?.control ? window.S88Controls.control({ id: 'dial' + d.name, k: d.name, label: gNice(d.label), min: 0, max: 100, def: d.rest, value: (draft()?.dials || {})[d.name] ?? d.rest, format: v => Math.round(Number(v)) + '', set: v => { run('design.genre.dial', { name: d.name, value: Math.round(Number(v)) }, {}); soon(); }, done: gPaint }) : h('span', null, '');
  /** @param {string} idk @param {string} label @param {number} min @param {number} max @param {number} value @param {number} def @param {(v: number) => void} set @param {(v: number) => string} format */
  const knob = (idk, label, min, max, value, def, set, format) => window.S88Controls?.control ? window.S88Controls.control({ id: idk, k: idk, label, min, max, def, value, format, shape: 'slider', set: v => { set(Math.round(Number(v))); soon(); }, done: gPaint }) : h('span', null, '');
  /** @returns {BandGenre | null} */
  const factory = () => M.band?.genre(base()) || null;
  /** @param {string} f @param {string} label */
  const pickOf = (f, label) => {
    const c = C.get('design.genre.pick');
    if (!c?.opts || !c?.get) return null;
    const opts = c.opts(C.ctx(), { f }) || [], at = c.get(C.ctx(), { f });
    const modeLabel = (/** @type {string} */ v) => cap((Object.entries(MODE).find(([k]) => k === v)?.[1] || v).split(',')[0] || v);
    const chordMap = { PLAIN: msg('compose-chords-plain'), SEVENS: msg('compose-chords-sevenths'), NINE: msg('compose-chords-ninths'), DOM7: msg('compose-chords-bluesy'), JAZZ: msg('compose-chords-jazz') };
    const chordLabel = (/** @type {string} */ v) => Object.entries(chordMap).find(([k]) => k === v)?.[1] || v;
    const planLabel = (/** @type {string} */ v) => cap(Object.entries(FORMS).find(([k]) => k === v)?.[1] || v);
    const word = (/** @type {string} */ v) => f === 'mode' ? modeLabel(v) : f === 'chord' ? chordLabel(v) : f === 'plan' ? planLabel(v) : gNice(v);
    return h('label', null, h('b', null, label), select(label, 'p' + f, opts.map((o, i) => [i, word(String(o && typeof o === 'object' && 'label' in o ? o.label : o))]), typeof at === 'number' || typeof at === 'string' ? at : 0, v => { run('design.genre.pick', { f, value: +v }, {}); soon(); gPaint(); }));
  };
  /** @param {number} m @param {string} label */
  const soundOf = (m, label) => {
    const c = C.get('design.genre.sound');
    if (!c?.opts || !c?.get) return null;
    const opts = c.opts(C.ctx(), { m }) || [], at = c.get(C.ctx(), { m });
    return opts.length ? h('label', null, h('b', null, label), select(label, 'snd' + m, opts.map((o, i) => [i, gNice(String(o && typeof o === 'object' && 'label' in o ? o.label : o || '').split(':').pop())]), typeof at === 'number' || typeof at === 'string' ? at : 0, v => { run('design.genre.sound', { m, value: +v }, {}); soon(); gPaint(); })) : null;
  };

  /** @param {BandGenre} d */
  const drumEditorEl = d => {
    const steps = M.band?.pulse(d.meter).steps || 16;
    const active = Object.keys(DRUM).filter(k => /[^.]/.test((d.drums || {})[k] || ''));
    const shown = active.length ? active : ['K', 'S', 'H'];
    const unused = Object.keys(DRUM).filter(k => !shown.includes(k));
    const gridRows = shown.map(lane => {
      const pat = String((d.drums || {})[lane] || '').padEnd(steps, '.').slice(0, steps);
      const lname = drumName(lane);
      return h('div', { class: 'w-drum-row', style: { '--steps': steps } },
        h('span', { class: 'w-drum-name' }, lname),
        h('div', { class: 'w-drum-steps' },
          Array.from({ length: steps }, (_, i) => {
            const ch = pat[i] || '.';
            const state = ch === 'X' ? 'accent' : ch === 'x' ? 'hit' : 'off';
            return h('button', {
              type: 'button',
              class: 'pl-b w-dstep ' + state + (i % 4 === 0 ? ' beat' : ''),
              'data-k': 'gdrum-' + lane + '-' + i,
              'aria-pressed': String(state !== 'off'),
              'aria-label': state === 'accent' ? msg('genre-accent', {name:lname, n:i+1}) : state === 'hit' ? msg('genre-hit', {name:lname, n:i+1}) : msg('genre-rest', {name:lname, n:i+1}),
              onclick: () => { run('design.genre.drum', { lane, step: i }, {}); soon(); gPaint(); },
            }, ch === 'X' ? '!' : ch === 'x' ? '•' : '');
          })));
    });
    return h('div', { class: 'w-ed-pane' },
      h('p', { class: 'w-say' }, msg('genre-editor-click-steps-to-toggle-hit-accent')),
      h('div', { class: 'w-drum-grid' }, gridRows),
      h('div', { class: 'w-ed-row' },
        unused.length > 0 && h('div', { class: 'w-inline-ctl' },
          select(msg('genre-editor-add-drum-lane'), 'add-lane', unused.map(k => [k, '+ ' + drumName(k)]), st.addLane && unused.includes(st.addLane) ? st.addLane : (unused[0] || 'T'), v => {
            st.addLane = v;
            run('design.genre.drum', { lane: v, step: 0 }, {});
            soon();
            gPaint();
          })),
        pickOf('kit', msg('genre-editor-kit')),
        soundOf(0, msg('compose-drums'))));
  };

  /** @param {BandGenre} d */
  const chordsEditorEl = d => {
    const secIdx = clamp(st.chordSec | 0, 0, 2);
    const cycle = (d.cycles && d.cycles[secIdx]) || [0, 5, 3, 4];
    const barLens = [2, 4, 8];
    const lenIdx = Math.max(0, barLens.indexOf(cycle.length));
    const degs = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
    return h('div', { class: 'w-ed-pane' },
      h('div', { class: 'w-ed-row' },
        choice(msg('genre-editor-chord-section'), [[0, msg('genre-editor-verse')], [1, msg('genre-editor-chorus')], [2, msg('genre-editor-bridge')]], secIdx, (/** @type {number | string} */ v) => { st.chordSec = +v; paint(); }),
        choice(msg('genre-editor-bars'), barLens.map((n, i) => [i, msg('genre-bar-count', {n})]), lenIdx, (/** @type {number | string} */ v) => { run('design.genre.bars', { c: secIdx, value: +v }, {}); soon(); gPaint(); })),
      h('div', { class: 'w-chord-bars' },
        cycle.map((deg, bar) => h('div', { class: 'w-chord-bar' },
          h('small', null, msg('genre-bar', {n:bar+1})),
          select(msg('genre-bar-chord', {n:bar+1}), 'gchord-' + secIdx + '-' + bar, degs.map((lbl, di) => [di, lbl]), deg | 0, v => {
            run('design.genre.cycle', { c: secIdx, bar, value: +v }, {});
            soon();
            gPaint();
          })))),
      h('div', { class: 'rg-lines fill w-fields' },
        pickOf('key', msg('genre-editor-key')),
        pickOf('mode', msg('compose-scale')),
        pickOf('chord', msg('compose-chords')),
        pickOf('follow', msg('genre-editor-follow-chords'))));
  };

  // Page whole beats when possible. Both grids use absolute step numbers, even on the last page.
  let themeStep = 0, pageWidth = 0;
  const resizeGrid = new ResizeObserver(([entry]) => {
    if (entry && entry.contentRect.width !== pageWidth && !gone) {
      pageWidth = entry.contentRect.width;
      paint();
    }
  });
  const stepsPage = (/** @type {number} */ count, /** @type {number} */ step, /** @type {(i:number)=>void} */ choose) => {
    const fit = Math.max(1, Math.floor((pageWidth - 36) / 44));
    const size = fit >= count ? count : fit >= 4 ? fit - fit % 4 : fit;
    const start = Math.floor(Math.min(step, count - 1) / size) * size, end = Math.min(count, start + size);
    const jump = (/** @type {number} */ i) => { choose(i); paint(); };
    const pager = size < count && h('div', { class: 'w-ed-row' },
      h('button', { type: 'button', class: 'pl-b', 'data-k': 'steps-prev', disabled: !start,
        'aria-label': msg('genre-editor-previous-steps'), onclick: () => jump(start - size) }, icon('left', 16)),
      h('span', { role: 'status' }, msg('genre-step-range', {start:start+1, end, count})),
      h('button', { type: 'button', class: 'pl-b', 'data-k': 'steps-next', disabled: end === count,
        'aria-label': msg('genre-editor-next-steps'), onclick: () => jump(end) }, icon('right', 16)));
    return { start, end, pager };
  };

  /** @param {BandGenre} d */
  const themesEditorEl = d => {
    const t = clamp(st.themeIdx | 0, 0, 2);
    const steps = M.band?.pulse(d.meter).steps || 16;
    const raw = String((d.themes && d.themes[t]) || '').padEnd(steps, '.');
    const twoBars = raw.length > steps;
    const rows = ['9', '7', '6', '5', '4', '3', '2', '1', 'a', '-'];
    const rowLabel = (/** @type {string} */ r) => r === '-' ? msg('genre-editor-hold') : r === 'a' ? '-1' : r;
    const shownSteps = raw.length;
    const { start, end, pager } = stepsPage(shownSteps, themeStep, i => { themeStep = i; });
    const themeInput = h('input', {
      class: 'pl-in',
      'data-k': 'gtheme-text',
      'aria-label': msg('genre-editor-theme-pattern'),
      value: raw.slice(0, shownSteps),
      onchange: (/** @type {Event} */ ev) => {
        const inp = ev.currentTarget;
        if (inp instanceof HTMLInputElement) {
          run('design.genre.type', { t, value: inp.value }, {});
          soon();
          gPaint();
        }
      },
    });
    return h('div', { class: 'w-ed-pane' },
      h('div', { class: 'w-ed-row' },
        choice(msg('genre-editor-instrument-theme'), [[0, msg('compose-bass')], [1, msg('compose-chords')], [2, msg('compose-tune')]], t, (/** @type {number | string} */ v) => { st.themeIdx = +v; paint(); }),
        h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'gtheme-len', onclick: () => { run('design.genre.length', { t }, {}); soon(); gPaint(); } }, twoBars ? msg('genre-editor-2-bars-1-bar') : msg('genre-editor-1-bar-2-bars'))),
      h('div', { class: 'w-theme-bar' },
        h('span', { class: 'w-say' }, msg('genre-editor-pattern-1-9-scale-a-c')),
        themeInput),
      h('div', { class: 'w-scroll' },
        pager, h('div', { class: 'w-theme-grid', style: { '--n': end - start } },
          rows.flatMap(r => [
            h('span', { class: 'w-rowname' + (r === '1' ? ' home' : '') }, rowLabel(r)),
            ...Array.from({ length: end - start }, (_, column) => {
              const i = start + column;
              const onCell = raw[i] === r;
              return h('button', {
                type: 'button',
                class: 'w-cell' + (i % 4 ? '' : ' beat') + (r === '1' ? ' home' : '') + (onCell ? ' on' : ''),
                'data-k': 'gnote-' + t + '-' + r + '-' + i,
                'aria-pressed': String(onCell),
                'aria-label': msg('genre-step', {n:i+1, name:rowLabel(r)}),
                onclick: () => { themeStep = i; run('design.genre.note', { t, step: i, value: r }, {}); soon(); gPaint(); },
              });
            })]))),
      h('div', { class: 'rg-lines fill w-fields' },
        soundOf(t + 1, [msg('compose-bass'), msg('compose-chords'), msg('compose-tune')][t] || ''),
        t === 1 && pickOf('keys', msg('genre-editor-keys-style')),
        t === 2 && pickOf('sent', msg('genre-editor-lead-phrasing')),
        t === 2 && pickOf('amp', msg('genre-editor-lead-amp'))));
  };

  /** @param {BandGenre} d */
  const sectionsEditorEl = d => {
    const secs = d.sections || [];
    const roles = ['INTRO', 'VERSE', 'CHORUS', 'BRIDGE', 'BUILD', 'DROP', 'BREAK', 'HEAD', 'SOLO', 'TAG', 'OUTRO'];
    const barChoices = [0, 1, 2, 4, 8, 12, 16, 24, 32];
    return h('div', { class: 'w-ed-pane' },
      h('div', { class: 'rg-lines fill w-fields' },
        pickOf('plan', msg('compose-shape')),
        pickOf('secbars', msg('genre-editor-default-section-bars'))),
      h('div', { class: 'w-ed-row' },
        h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'gsec-fill', onclick: () => { run('design.genre.sec.fill', {}, {}); soon(); gPaint(); } }, msg('genre-editor-customize-sections-from-form')),
        h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'gsec-add', onclick: () => { run('design.genre.sec.add', { role: 'VERSE' }, {}); soon(); gPaint(); } }, msg('genre-editor-add-section')),
        secs.length > 0 && h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'gsec-clear', onclick: () => { run('design.genre.sec.clear', {}, {}); soon(); gPaint(); } }, msg('genre-editor-reset-to-default-form'))),
      secs.length ? h('div', { class: 'w-sec-list' },
        secs.map((sec, idx) => h('div', { class: 'w-sec-row' },
          h('span', { class: 'w-say' }, '#' + (idx + 1)),
          select(msg('genre-section-role', {n:idx+1}), 'gsec-role-' + idx, roles.map((r, ri) => [ri, gNice(r)]), Math.max(0, roles.indexOf(sec.role)), v => {
            run('design.genre.sec.role', { i: idx, value: +v }, {}); soon(); gPaint();
          }),
          select(msg('genre-section-bars', {n:idx+1}), 'gsec-bars-' + idx, barChoices.map((b, bi) => [bi, b ? msg('genre-bar-count', {n:b}) : msg('genre-editor-auto')]), Math.max(0, barChoices.indexOf(sec.bars)), v => {
            run('design.genre.sec.bars', { i: idx, value: +v }, {}); soon(); gPaint();
          }),
          h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'gsec-del-' + idx, 'aria-label': msg('genre-remove-section', {n:idx+1}), onclick: () => { run('design.genre.sec.remove', { i: idx }, {}); soon(); gPaint(); } }, '×'))))
        : h('p', { class: 'w-say' }, msg('genre-standard', {name:gNice(d.plan || 'SONG')})));
  };

  /** @param {BandGenre} d */
  const feelEditorEl = d => {
    const f = factory();
    const pr = C.get('design.genre.practice');
    const prOpts = pr?.opts ? pr.opts(C.ctx(), {}) || [] : [];
    const prAt = pr?.get ? pr.get(C.ctx(), {}) : 0;
    return h('div', { class: 'w-ed-pane' },
      h('div', { class: 'rg-lines fill w-fields' },
        knob('w-swing', msg('genre-editor-swing'), 0, 90, d.swing || 0, f?.swing || 0, v => run('design.genre.num', { f: 'swing', value: v }, {}), v => Units.percent(Math.round(v))),
        knob('w-glue', msg('genre-editor-mix-glue'), 0, 9, d.glue ?? 4, f?.glue ?? 4, v => run('design.genre.rule', { f: 'glue', value: v }, {}), v => Math.round(v) + ''),
        pickOf('meter', msg('genre-editor-meter')),
        prOpts.length ? h('label', null, h('b', null, msg('genre-editor-ensemble')), select(msg('genre-editor-ensemble'), 'g-practice', prOpts.map((o, i) => [i, gNice(o && typeof o === 'object' && 'label' in o ? o.label : o)]), typeof prAt === 'number' || typeof prAt === 'string' ? prAt : 0, v => { run('design.genre.practice', { value: +v }, {}); soon(); gPaint(); })) : null),
      h('div', { class: 'w-ed-row' },
        [['hold', msg('genre-editor-hold-chords-2-bars')], ['anchor', msg('genre-editor-anchor-long-notes')], ['walk', msg('genre-editor-walking-bass-solos')]].map(([rk, rlbl]) => {
          const onR = Boolean(rk === 'hold' ? d.hold : rk === 'anchor' ? d.anchor : d.walk);
          return h('button', { type: 'button', class: 'pl-b' + (onR ? ' on' : ' pl-q'), 'data-k': 'grule-' + rk, 'aria-pressed': String(onR), onclick: () => { if (rk) { run('design.genre.rule', { f: rk, value: onR ? 0 : 1 }, {}); soon(); gPaint(); } } }, rlbl || '');
        })));
  };

  const middle = () => { const d = draft(); if (!d) return h('section', { class: 'rcard w-what' }, h('p', { class: 'rnone' }, msg('compose-choose-a-genre-to-begin'))); const f = factory(), mem = A.band.bandMembers(), names = (d.sounds || []).map(x => String(x).split(':').pop().split(',')[0]), dd = C.get('design.genre.density');
    const isOwn = own().includes(d.name);
    const edTabs = [['beat', msg('genre-editor-drums')], ['chords', msg('genre-editor-chords-key')], ['themes', msg('genre-editor-bass-keys-lead')], ['sections', msg('genre-editor-sections')], ['feel', msg('genre-editor-mix-feel')]];
    const hasUndo = (D().gundo?.length || 0) > 0, hasRedo = (D().gredo?.length || 0) > 0;
    const ddVal = Number(dd?.get ? dd.get(C.ctx(), {}) : 20);
    return h('section', { class: 'rcard w-what', 'aria-label': msg('compose-the-genre') },
      h('div', { class: 'w-guide' },
        h('span', null, msg('genre-editor-1-pick-a-genre-or-blank')),
        h('span', null, msg('genre-editor-2-edit-drums-chords-themes-feel')),
        h('span', null, msg('genre-editor-3-hear')),
        h('span', null, msg('genre-editor-4-keep-under-yours-write-into'))),
      h('div', { class: 'w-head' },
        h('h3', null, nameOf(isOwn ? d.name : base())),
        h('span', { class: 'w-say' }, [d.place, d.year && Units.year(d.year)].filter(Boolean).join(', ')),
        h('span', { class: 'sp' }),
        hasUndo && h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'g-undo', onclick: () => { run('design.genre.undo', {}, {}); soon(); gPaint(); } }, msg('genre-editor-undo')),
        hasRedo && h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'g-redo', onclick: () => { run('design.genre.redo', {}, {}); soon(); gPaint(); } }, msg('genre-editor-redo'))),
      h('div', { class: 'w-about' }, h('dl', null, says(d).map(([a, b]) => [h('dt', null, a), h('dd', null, b)])), h('div', { class: 'w-pic' }, beatPic(d))),
      h('div', { class: 'rg-lines fill w-dials' }, knob('w-bpm', msg('compose-speed'), 40, 220, d.bpm, f?.bpm || d.bpm, v => run('design.genre.num', { f: 'bpm', value: v }, {}), v => Units.bpm(v)), knob('w-density', msg('compose-drum-hits'), 0, 64, ddVal, 20, v => run('design.genre.density', { value: v }, {}), v => msg('compose-hits-a-bar', { count: Math.round(v) }))),
      h('div', { class: 'w-ed' },
        h('div', { class: 'w-ed-head' },
          h('h4', null, msg('genre-editor-author-edit-genre')),
          choice(msg('genre-editor-edit-section'), edTabs, st.edTab, (/** @type {string} */ v) => { st.edTab = v; paint(); })),
        st.edTab === 'beat' ? drumEditorEl(d)
          : st.edTab === 'chords' ? chordsEditorEl(d)
            : st.edTab === 'themes' ? themesEditorEl(d)
              : st.edTab === 'sections' ? sectionsEditorEl(d)
                : feelEditorEl(d)),
      h('div', { class: 'w-two' }, h('div', null, h('h4', null, msg('compose-energy')), h('div', { class: 'w-curves', role: 'group', 'aria-label': msg('compose-energy') }, ENERGY.map((t, v) => { const at = C.get('design.genre.curve').get({ s: S() }, {}) === v; return h('button', { type: 'button', class: 'pl-b' + (at ? ' on' : ''), 'data-k': 'curve' + v, 'aria-pressed': String(at), 'aria-label': t, title: t, onclick: () => { run('design.genre.curve', { value: v }); soon(); g.paint(); } }, curve(v)); }))),
        h('div', null, h('h4', null, msg('compose-length')), choice(msg('compose-length'), [['LOOP', msg('compose-one-part')], ['SHORT', msg('compose-32-bars')], ['FULL', msg('compose-whole-song')]], A.band.bandLength(), v => { run('band.length', { value: v }); soon(); g.paint(); }))),
      h('h4', null, msg('compose-who-plays')), h('div', { class: 'w-who' }, [msg('compose-drums'), msg('compose-bass'), msg('compose-chords'), msg('compose-tune')].map((t, m) => h('button', { type: 'button', class: 'pl-b' + (mem[m] ? ' on' : ''), 'data-k': 'm' + m, 'aria-pressed': String(!!mem[m]), onclick: () => { run('band.member', { m }); soon(); g.paint(); } }, h('b', null, t), h('small', null, names[m] ? g.nice(names[m]) : '')))),
      h('h4', null, msg('compose-the-song-it-writes')), shapeEl(),
      h('div', { class: 'w-foot' }, h('button', { type: 'button', class: 'pl-b', 'data-k': 'again', onclick: () => { st.seed = st.seed % 9000 + 1; soon(); say(msg('compose-another-one')); g.paint(); } }, msg('compose-another-take')), h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'w-more', 'aria-expanded': String(more), onclick: () => { more = !more; paint(); } }, msg('app-more'), icon(more ? 'back1' : 'fwd', 14)))); };
  const moreEl = () => { const d = draft(), all = window.S88GenreDials.DIALS, mine = Object.keys(d.dials || {}).concat(Object.keys(factory().dials || {})), shown = n => mine.includes(n), by = new Map(); for (const x of Object.values(all)) { if (st.every || shown(x.name)) by.set(x.group, (by.get(x.group) || []).concat(x)); }
    return h('section', { class: 'rcard w-more', 'aria-label': msg('compose-more-of-the-genre') }, h('h3', null, msg('compose-how-it-is-played'), h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'w-every', 'aria-pressed': String(!!st.every), onclick: () => { st.every = !st.every; paint(); } }, msg('compose-every-dial'))), h('div', { class: 'rg-lines fill w-fields' }, pickOf('mode', msg('compose-scale')), pickOf('chord', msg('compose-chords')), pickOf('plan', msg('compose-shape'))),
      h('div', { class: 'w-mods' }, [...by].map(([k, l]) => h('section', { class: 'pc-mod' }, h('h4', null, GROUP[k] || g.nice(k)), h('div', { class: 'rg-lines fill' }, l.map(x => { const e = dialKnob(x); e.title = x.about; return e; })))), !by.size && h('p', { class: 'w-say' }, msg('compose-this-genre-sets-none-turn-on')))); };
  const actions = () => { const d = draft(), sound = S().tracks[T()] || {}, isOwn = d && own().includes(d.name), card = (t, about, what, label, picker) => h('div', { class: 'w-act' }, h('b', null, t), picker || h('span', { class: 'w-say' }, about), h('div', { class: 'w-two-b' }, hearBut(what, t), h('button', { type: 'button', class: 'pl-b', 'data-k': 'put-' + what, disabled: busy === 'put', onclick: () => put(what) }, label)));
    return d && h('section', { class: 'rcard w-do', 'aria-label': msg('compose-what-to-do-with-it') }, h('h3', null, msg('compose-write-it')), card(msg('compose-a-new-song'), msg('compose-the-one-shown-here-your-song'), 'song', msg('compose-open-as-the-song')), card(msg('compose-one-part-of-this-song'), '', 'part', msg('compose-write-the-part-again'), partPick()), card(msg('compose-one-sound-of-this-song'), '', 'sound', msg('compose-write-the-sound-again'), soundPick(true)),
      h('h3', null, msg('compose-your-own-genre')), h('p', { class: 'w-say' }, isOwn ? (changed() ? msg('compose-changed-since-you-kept-it') : msg('compose-this-one-is-yours')) : msg('compose-change-the-dials-then-keep-it')), (() => { const go = () => { const n = box.value.trim(); if (!n) return box.focus(); if (M.band.isFactoryGenre(n.toUpperCase())) return say(msg('compose-there-is-a-genre-by-that')); Promise.resolve(run('design.genre.save', { value: n })).then(() => { say(msg('compose-is-kept-under-yours', { name: g.nice(n) })); st.family = 'Yours'; st.words = ''; madeKey = ''; soon(); g.paint(); if (g.browse.again) g.browse.again(); }); }, box = h('input', { class: 'pl-in', 'data-k': 'ownname', maxlength: 24, 'aria-label': msg('compose-its-name'), placeholder: msg('compose-its-name'), value: isOwn ? g.nice(d.name) : '', onkeydown: e => { if (e.key === 'Enter') go(); } }); return h('div', { class: 'w-keep' }, box, h('button', { type: 'button', class: 'pl-b', 'data-k': 'keep', onclick: go }, msg('compose-keep-it'))); })(),
      isOwn && h('button', { type: 'button', class: 'pl-b pl-q w-del', 'data-k': 'del', onclick: () => { if (sure !== d.name) { sure = d.name; return paint(); } sure = ''; Promise.resolve(run('design.genre.remove', { name: d.name }, { confirmed: true })).then(() => { say(msg('compose-is-removed', { name: g.nice(d.name) })); pick(d.as || 'HOUSE'); }); } }, sure === d.name ? msg('compose-press-again-to-remove-it-for') : msg('compose-remove-this-genre'))); };

  // ===================================================================== from an idea
  const scale = () => M.scaleSteps(S().scale) || M.SCALES.MAJOR, ROWS = [9, 8, 7, 6, 5, 4, 3, 2, 1, 0, -1, -2, -3], pitch = d => { const sc = scale(), o = Math.floor(d / sc.length); return clamp((S().key || 0) + 36 + 12 * (st.oct + 1) + 12 * o + sc[d - o * sc.length], 0, 127); };
  const line = () => grow(st.idea, st.len, st.how, scale().length);
  /** the open song with the line in the chosen sound, in this part alone */
  const withIdea = () => { const out = clone(S()), t = T(), k = K(), tr = out.tracks[t], sec = out.sections[k], r = perBar(tr) / 16; let sc = out.scenes.find(q => q.id === sec.scene); if (out.sections.filter(q => q.scene === sec.scene).length > 1) { let n = out.scenes.length + 1; while (out.scenes.some(q => q.id === 's' + n)) n++; sc = { ...clone(sc), id: 's' + n }; out.scenes.push(sc); sec.scene = sc.id; }
    const p = sc.pats[t], old = tr.patterns[p], shared = !old || out.scenes.some(q => q !== sc && q.pats[t] === p) || tr.patterns.length === 0, d = (tr.follow || 'DEGREE') === 'OFF' ? 0 : homeOf(out, sc), notes = line().map(n => M.note({ s: n.s * r, l: Math.max(1, n.l * r), n: pitch(n.d + d), v: n.s % 16 ? 96 : 108 })), next = { name: 'IDEA', len: Math.max(1, Math.round(st.len * st.how.length * r)), notes, lanes: [], mangles: [] };
    if (shared && tr.patterns.length < 64) { sc.pats[t] = tr.patterns.length; tr.patterns.push(next); } else tr.patterns[p] = { ...next, name: old.name }; return out; };
  const mini = (notes, len, w = 92, hh = 34) => { const ds = notes.map(n => n.d), lo = Math.min(-1, ...ds), hi = Math.max(5, ...ds); return s('svg', { viewBox: `0 0 ${w} ${hh}`, width: w, height: hh, 'aria-hidden': 'true' }, notes.map(n => s('rect', { x: n.s / len * w + 0.5, y: (hi - n.d) / (hi - lo + 1) * hh, width: Math.max(2, n.l / len * w - 1), height: Math.max(3, hh / (hi - lo + 1) - 0.5), rx: 1.5, fill: 'currentColor' }))); };
  const grid = () => {
    const n = st.len;
    st.cell = st.cell && st.cell[1] < n ? st.cell : [0, 0];
    const { start, end, pager } = stepsPage(n, st.cell[1], i => { st.cell = [st.cell[0], i]; });
    const e = h('div', { class: 'w-grid', role: 'grid', 'aria-label': msg('compose-the-idea-steps-across-notes-of'), style: { '--n': end - start } }), at = (d, i) => st.idea.find(x => x.d === d && i >= x.s && i < x.s + x.l), sc = scale();
    ROWS.forEach(d => { e.append(h('span', { class: 'w-rowname' + (mod(d, sc.length) ? '' : ' home') }, M.NOTE_NAMES[pitch(d) % 12])); for (let i = start; i < end; ++i) { const x = at(d, i), c = h('button', { type: 'button', role: 'gridcell', class: 'w-cell' + (i % 4 ? '' : ' beat') + (mod(d, sc.length) ? '' : ' home') + (x ? ' on' : '') + (x && x.s === i ? ' first' : '') + (x && x.s + x.l - 1 === i ? ' last' : ''), 'data-d': d, 'data-i': i, 'data-k': 'cell' + d + '.' + i, tabindex: st.cell[0] === d && st.cell[1] === i ? 0 : -1, 'aria-label': msg('compose-step', { value: M.NOTE_NAMES[pitch(d) % 12], index: (i + 1) }), 'aria-pressed': String(!!x) }); e.append(c); } });
    // one line at a time: a note put down cuts what it lands on
    const lay = (note, was) => { const end = note.s + note.l; st.idea = was.filter(x => !(x.s >= note.s && x.s < end)).map(x => (x.s < note.s && x.s + x.l > note.s ? { ...x, l: note.s - x.s } : x)).concat(note).sort((a, b) => a.s - b.s); };
    const cellAt = q => { const c = document.elementFromPoint(q.clientX, q.clientY); return c && c.closest && c.closest('.w-cell') && e.contains(c) ? [+c.dataset.d, +c.dataset.i] : null; }, redraw = () => { e.querySelectorAll('.w-cell').forEach(c => { const d = +c.dataset.d, i = +c.dataset.i, x = at(d, i); c.classList.toggle('on', !!x); c.classList.toggle('first', !!x && x.s === i); c.classList.toggle('last', !!x && x.s + x.l - 1 === i); }); }, ring = d => { if (S().tracks[T()].mode < 3) g.heard(T(), pitch(d), 96, 220); };
    e.addEventListener('pointerdown', ev => { const c = ev.target.closest('.w-cell'); if (!c || ev.button) return; ev.preventDefault(); const d = +c.dataset.d, i = +c.dataset.i, x = at(d, i), was = st.idea.filter(q => q !== x); st.cell = [d, i]; let far = false, last = d; e.setPointerCapture(ev.pointerId); P.dragging = true; const note = x ? { ...x } : { s: i, l: 1, d }; if (!x) { lay(note, was); redraw(); ring(d); }
      const go = q => { const z = cellAt(q); if (!z) return; if (!far && z[0] === d && z[1] === i) return; far = true; const m = x ? { s: clamp(x.s + z[1] - i, 0, n - x.l), l: x.l, d: z[0] } : { s: i, l: clamp(z[1] - i + 1, 1, n - i), d: z[0] }; lay(m, was); if (z[0] !== last) { last = z[0]; ring(last); } redraw(); }, end = () => { e.removeEventListener('pointermove', go); P.dragging = false; if (x && !far) st.idea = was; ideaChanged(); }; e.addEventListener('pointermove', go); e.addEventListener('pointerup', end, { once: true }); e.addEventListener('pointercancel', end, { once: true }); });
    e.addEventListener('keydown', ev => { let [d, i] = st.cell; const x = at(d, i), k = ev.key; if (k === 'Enter' || k === ' ') { if (x) st.idea = st.idea.filter(q => q !== x); else { lay({ s: i, l: 1, d }, st.idea); ring(d); } } else if (ev.shiftKey && x && (k === 'ArrowRight' || k === 'ArrowLeft')) { const l = clamp(x.l + (k === 'ArrowRight' ? 1 : -1), 1, n - x.s); lay({ ...x, l }, st.idea.filter(q => q !== x)); } else if (k === 'ArrowRight') i = Math.min(n - 1, i + 1); else if (k === 'ArrowLeft') i = Math.max(0, i - 1); else if (k === 'ArrowUp') d = Math.min(ROWS[0], d + 1); else if (k === 'ArrowDown') d = Math.max(ROWS.at(-1), d - 1); else return; ev.preventDefault(); ev.stopPropagation(); st.cell = [d, i]; ideaChanged(); const c = el.querySelector(`[data-k="cell${d}.${i}"]`); if (c) c.focus(); }); return [pager, e]; };
  const ideaChanged = () => { if (on === 'idea') hear('idea', true); g.paint(); };
  /** the notes the chosen sound plays here, as an idea: its top line, on the scale */
  const take = () => { const p = g.patAt(K(), T()), tr = S().tracks[T()], q = p != null && (p.notes ? p : tr.patterns[p]); if (!q || !q.notes.length || tr.mode === 3) return say(msg('compose-this-sound-plays-no-tune-here')); const r = 16 / perBar(tr), sc = scale(), top = new Map(); for (const n of q.notes) { const i = Math.round(n.s * r); if (i < 32 && (!top.has(i) || top.get(i).n < n.n)) top.set(i, n); } const l = [...top].sort((a, b) => a[0] - b[0]), low = Math.min(...l.map(x => x[1].n)); st.len = l.some(x => x[0] >= 16) ? 32 : 16; st.oct = clamp(Math.floor((low - (S().key || 0) - 36 + 4) / 12) - 1, 0, 3); const base0 = pitch(0);
    st.idea = l.map(([i, n], j) => { const rel = n.n - base0, o = Math.floor(rel / 12), pc = rel - o * 12; let k = 0; sc.forEach((x, y) => { if (x <= pc) k = y; }); return { s: i, l: Math.max(1, Math.min(Math.round(n.l * r), (l[j + 1] ? l[j + 1][0] : st.len) - i)), d: clamp(o * sc.length + k, -3, 9) }; }); st.cell = [0, 0]; ideaChanged(); };
  const ideaEl = () => { const L0 = scale().length, tr = S().tracks[T()]; if (tr.mode >= 3) g.U.t = Math.max(0, S().tracks.findIndex(x => x.mode < 3)); st.block = clamp(st.block, 0, st.how.length - 1); const all = line();
    return h('div', { class: 'w-idea' }, h('section', { class: 'rcard w-draw', 'aria-label': msg('compose-the-idea') }, h('div', { class: 'w-head' }, h('h3', null, msg('compose-the-idea')), choice(msg('compose-how-long'), [[16, msg('compose-one-bar')], [32, msg('compose-two-bars')]], st.len, v => { st.len = +v; st.idea = st.idea.filter(x => x.s < st.len).map(x => ({ ...x, l: Math.min(x.l, st.len - x.s) })); ideaChanged(); }), choice(msg('compose-how-high'), [[0, msg('compose-low')], [1, msg('compose-middle')], [2, msg('compose-high')]], st.oct, v => { st.oct = +v; ideaChanged(); }), h('span', { class: 'sp' }), h('button', { type: 'button', class: 'pl-b', 'data-k': 'take', onclick: take }, msg('compose-take-it-from', { name: g.nice(S().tracks[T()].name) })), h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'wipe', disabled: !st.idea.length, onclick: () => { st.idea = []; ideaChanged(); } }, msg('compose-clear'))), h('div', { class: 'w-scroll' }, grid()), h('p', { class: 'w-say' }, msg('compose-press-to-put-a-note-down'))),
      h('section', { class: 'rcard w-grow', 'aria-label': msg('compose-grown') }, h('h3', null, msg('compose-grown-into-a-line')), h('div', { class: 'w-blocks', role: 'group', 'aria-label': msg('compose-the-copies-in-order') }, st.how.map((k, i) => h('button', { type: 'button', class: 'pl-b' + (i === st.block ? ' on' : ''), 'data-k': 'b' + i, 'aria-pressed': String(i === st.block), onclick: () => { st.block = i; paint(); } }, mini(all.filter(n => n.s >= i * st.len && n.s < (i + 1) * st.len).map(n => ({ ...n, s: n.s - i * st.len })), st.len), h('small', null, i || k !== 'same' ? GROW.find(x => x[0] === k)[1] : msg('compose-the-idea')))), h('button', { type: 'button', class: 'pl-b w-add', 'data-k': 'badd', 'aria-label': msg('compose-add-a-copy'), disabled: st.how.length >= 8, onclick: () => { st.how.push('same'); st.block = st.how.length - 1; ideaChanged(); } }, icon('plus', 18))),
        h('h4', null, msg('compose-copy-is', { value: (st.block + 1) })), h('div', { class: 'w-kinds', role: 'group', 'aria-label': msg('compose-how-this-copy-goes') }, GROW.map(([k, t]) => h('button', { type: 'button', class: 'pl-b' + (st.how[st.block] === k ? ' on' : ''), 'data-k': 'k' + k, 'aria-pressed': String(st.how[st.block] === k), onclick: () => { st.how[st.block] = k; ideaChanged(); } }, mini(grow(st.idea, st.len, [k], L0), st.len, 60, 24), t)), h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'bdel', disabled: st.how.length < 2, onclick: () => { st.how.splice(st.block, 1); ideaChanged(); } }, msg('compose-remove-it'))),
        h('div', { class: 'w-place' }, h('b', null, msg('compose-put-it-in')), soundPick(false), partPick(), hearBut('idea', msg('compose-the-line')), h('button', { type: 'button', class: 'pl-b w-go', 'data-k': 'put-idea', disabled: !st.idea.length, onclick: () => { hush(); const next = JSON.parse(JSON.stringify(withIdea())), a = g.nice(S().tracks[T()].name), b = g.secName(K()); if (g.edit(O.diff(S(), next), 'AN IDEA GROWN')) say(msg('compose-plays-it-in', { track: a, part: b })); g.paint(); } }, msg('compose-write-it'))))); };

  // ===================================================================== genre slider
  // One ruler for the whole song. The smaller handles move the centres of the windows.
  let finder = '', pending = null, rest;
  const flush = () => {
    clearTimeout(rest);
    const edit = pending;
    pending = null;
    if (edit && !gone) edit();
  };
  const leaveSlider = () => {
    flush();
    finder = '';
    if (U.slider.comparing) run('band.sliderCompare', { on: false }, { history: false });
  };
  const sliderEl = () => {
    const sl = A.slider.state(), dest = A.slider.target(), src = A.slider.original();
    const GS = window.S88GenreSlider, tune = GS.extractTune(src, M.band);
    const source = A.slider.source();
    const from = source.inferred
      ? msg('compose-slider-near', { name: g.nice(source.name) }) : g.nice(source.name);
    const name = g.nice(sl.genre), second = g.nice(sl.blendGenre || '');
    const to = second ? msg('compose-slider-pair', { name, second }) : name;
    const position = value => msg('compose-slider-journey', { from, to, value });
    const pct = value => msg('compose-slider-percent', { value });
    const slideButton = (key, text, onclick, attrs = {}) => h('button', {
      type: 'button', class: 'pl-b pl-q', 'data-k': key, onclick, ...attrs,
    }, text);
    const act = (cmd, args) => {
      flush();
      run(cmd, args);
      g.paint();
    };
    const open = which => {
      finder = finder === which ? '' : which;
      st.words = st.family = '';
      paint();
      el.querySelector(finder ? '[data-k=find]' : '[data-k=sl-' + which + ']')?.focus();
    };
    const choose = genre => {
      const key = finder;
      finder = '';
      st.words = st.family = '';
      act('band.sliderTarget', key === 'genre'
        ? { genre, blend: '', mix: 0 }
        : { genre: sl.genre, blend: genre, mix: genre ? sl.blendAmount || 50 : 0 });
      el.querySelector('[data-k=sl-' + key + ']')?.focus();
    };
    const board = h('section', {
      class: 'rcard w-slider', 'aria-label': msg('compose-slider-controls'),
      style: { '--progress': sl.position / 100 },
    });
    const number = h('strong', null, pct(sl.position));
    const control = (id, label, value, def, format, cmd, args, draw) => {
      const done = () => {
        flush();
        A.slider.seal();
        g.paint();
      };
      const ctl = window.S88Controls.control({
        id, label, value, def, format, min: 0, max: 100, shape: 'slider', k: 'mix',
        set: (v, merge) => {
          if (draw) draw(v);
          // Keep the pointer responsive even for a score with hundreds of sections.
          pending = () => run(cmd, args(v), { merge });
          clearTimeout(rest);
          if (P.dragging) rest = setTimeout(flush, 110);
          else done();
        },
        done,
      });
      return ctl;
    };
    /** what it goes between, said at its two ends. (its own words say all of it, for a reader) */
    const between = (ctl, a, b) => {
      ctl.append(h('span', { class: 'w-sl-end', 'aria-hidden': 'true' }, a),
        h('span', { class: 'w-sl-end', 'aria-hidden': 'true' }, b));
      return ctl;
    };
    const master = control('sl-pos', msg('compose-slider-position'), sl.position, 0,
      position, 'band.slider', value => ({ value }), v => {
        number.textContent = pct(v);
        board.style.setProperty('--progress', v / 100);
      });
    const swap = slideButton('sl-compare', sl.comparing
      ? msg('compose-slider-hear-slid') : msg('compose-slider-hear-orig'),
    () => act('band.sliderCompare', {}), { class: 'pl-b', 'aria-pressed': String(sl.comparing) });
    const mix = slideButton('sl-blend', second || msg('compose-slider-mix-with'),
      () => open('blend'), {
        class: 'pl-b',
        'aria-expanded': String(finder === 'blend'),
        'aria-label': msg('compose-slider-add', { name: second || msg('compose-slider-none') }),
      });
    const tools = h('div', { class: 'w-sl-tools' },
      slideButton('sl-seed', msg('compose-slider-new-seed', { seed: sl.seed }),
        () => act('band.sliderSeed', { value: sl.seed % 9999 + 1 })),
      slideButton('sl-reset', msg('compose-slider-reset'), () => act('band.sliderReset', {})),
      slideButton('sl-keep', msg('compose-slider-keep'), () => act('band.sliderCommit', {})));
    board.append(h('div', { class: 'w-sl-bar' }, swap, mix, tools),
      h('div', { class: 'w-sl-ends' }, h('b', null, from), number,
        slideButton('sl-genre', [to, icon('down', 16)], () => open('genre'), {
          class: 'pl-b', 'aria-expanded': String(finder === 'genre'),
          'aria-label': msg('compose-slider-choose', { name: to }),
        })));
    if (finder) {
      const blend = finder === 'blend';
      board.append(h('div', { class: 'w-sl-bar' },
        h('b', null, blend ? msg('compose-slider-mix-with') : msg('compose-slider-target')),
        blend && second && slideButton('sl-clear', msg('compose-slider-unmix'), () => choose('')),
        slideButton('sl-cancel', msg('compose-slider-close'), () => open(finder))),
      chooser(choose, blend ? sl.blendGenre : sl.genre, blend ? sl.genre : ''));
      return board;
    }
    if (second) board.append(h('div', { class: 'w-sl-row' }, h('b', null, msg('compose-slider-mix-amount')),
      between(control('sl-mix', msg('compose-slider-mix-amount'),
        sl.blendAmount, 50, value => msg('compose-slider-journey', { from: name, to: second, value }),
        'band.sliderTarget', mix => ({ genre: sl.genre, blend: sl.blendGenre, mix })), name, second)));
    board.append(master);
    // (a sound nobody has named is called Init: its track says more)
    const named = tr => tr.sound || (/^init$/i.test(tr.patch?.name || '') ? '' : tr.patch?.name) || tr.name;
    const sound = tr => tr ? g.nice(named(tr).split(',')[0])
      : msg('compose-slider-none');
    const feel = (meter, bpm) => msg('compose-slider-speed', { meter, bpm });
    const scale = song => g.nice(song.tuning?.name || song.scale);
    const glue = song => msg('compose-slider-glue', { value: song.mix?.glue || 0 });
    const notes = tr => tr?.patterns.reduce((sum, p) => sum + p.notes.length, 0) || 0;
    const lead = src.tracks[tune.leadTrack], bass = src.tracks[tune.bassTrack];
    const drums = src.tracks.find(t => t.mode === 3);
    const chords = song => song.progs?.[0]?.chords || [];
    const sides = {
      feel: [feel(tune.pulse.name, src.bpm), dest.swing > 50
        ? msg('compose-slider-swing', { meter: dest.pulse.name })
        : feel(dest.pulse.name, dest.bpm)],
      drums: [sound(drums), dest.hasDrums ? sound(dest.drumTrack) : msg('compose-no-drums')],
      bass: [sound(bass), !bass ? msg('compose-slider-none')
        : dest.primaryName === 'DASTGAH' ||
          (dest.secondaryName === 'DASTGAH' && dest.blendAmount >= 70)
          ? msg('compose-slider-drone')
        : /walk|two/i.test(dest.bassStyle) ? msg('compose-slider-walk')
        : /drone/i.test(dest.bassStyle) ? msg('compose-slider-drone')
        : msg('compose-slider-roots')],
      harmony: [msg('compose-slider-count', { count: chords(src).length }),
        ({ JAZZ: msg('compose-chords-jazz'), NINE: msg('compose-chords-ninths'),
          DOM7: msg('compose-chords-bluesy'), SEVENS: msg('compose-chords-sevenths') }
        )[dest.chordStyle] || msg('compose-chords-plain')],
      scale: [scale(src), scale(dest)],
      ornament: [msg('compose-slider-notes', { count: notes(lead) }),
        dest.dials.trills ? msg('compose-slider-trills') : dest.dials.graces
          ? msg('compose-slider-grace') : msg('compose-slider-touch')],
      instruments: [sound(lead), sound(dest.roleTracks[3] || lead)],
      formMix: [glue(src), glue(dest)],
    };
    const changes = {
      feel: () => msg('compose-slider-tempo-now', { bpm: S().bpm, swing: S().swing }),
      drums: row => !dest.hasDrums ? msg('compose-slider-thin')
        : row.pos >= 85 ? msg('compose-slider-fills') : row.pos >= 65
          ? msg('compose-slider-kick') : row.pos >= 40 ? msg('compose-slider-backbeat')
          : msg('compose-slider-hats'),
      bass: row => row.pos <= 66 ? msg('compose-slider-bass-beat')
        : msg('compose-slider-bass-now', { style: sides.bass[1] }),
      harmony: () => msg('compose-slider-chords-now', { count: chords(S()).length }),
      scale: row => msg('compose-slider-retuned', { count: row.movedNotes }),
      ornament: row => msg('compose-slider-added', { count: row.addedOrns }),
      instruments: row => msg('compose-slider-swaps', { count: row.swaps }),
      formMix: row => row.pos >= 80 ? msg('compose-slider-arc') : msg('compose-slider-pan'),
    };
    const lane = row => {
      const id = row.id, label = SLIDER_LAYER[id], held = id in sl.held;
      const [a, b] = sides[id], [lo, hi] = GS.LAYERS.find(x => x.id === id).window;
      const mid = Math.round((lo + hi) / 2);
      const words = value => msg('compose-slider-at', { value, from: a, to: b, amount: row.pos });
      const ctl = control('sl-cross-' + id, msg('compose-slider-cross', { label }),
        sl.crossings[id] ?? mid, mid, words, 'band.sliderCross', value => ({ layer: id, value }));
      const hold = slideButton('sl-hold-' + id,
        label,
        () => act('band.sliderHold', { layer: id }), {
          'aria-pressed': String(held),
          'aria-label': held ? msg('compose-slider-release', { label })
            : msg('compose-slider-freeze', { label }),
        });
      const back = slideButton('sl-was-' + id, icon('undo', 15), () => act('band.sliderLayer', { layer: id, value: 0 }), {
        title: msg('compose-slider-was'), 'aria-label': msg('compose-slider-was-of', { label }), disabled: held && sl.held[id] === 0,
      });
      return h('div', { class: 'w-sl-row' + (held ? ' held' : '') },
        h('span', { class: 'w-sl-name' }, hold, back), between(ctl, a, b), row.changed && h('p', { class: 'w-sl-why' }, changes[id](row)));
    };
    board.append(h('div', { role: 'group', 'aria-label': msg('compose-slider-layers') },
      h('div', { class: 'w-sl-bar' },
        slideButton('sl-tune', msg('compose-slider-tune'), () => act('band.sliderTune', {}), { class: 'pl-b', 'aria-pressed': String(sl.tune) }),
        slideButton('sl-none', msg('compose-slider-pick'), () => act('band.sliderPick', {}), { class: 'pl-b', title: msg('compose-slider-pick-about') })),
      h('p', { class: 'w-sl-guide' }, msg('compose-slider-guide')), sl.account.map(lane)));
    return board;
  };

  const paint = () => { const top = el.scrollTop, list = el.querySelector('.w-list'), y = list ? list.scrollTop : 0;
    // (in one column it is heard and opened first, and the dials are under that)
    const phone = matchMedia('(max-width: 820px)').matches;
    const tabs = [['genre', msg('compose-from-a-genre')], ['slider', msg('compose-genre-slider')], ['idea', msg('compose-from-an-idea')], ['world', msg('compose-world')]];
    el.replaceChildren(
      h('div', { class: 'rbar w-from' },
        window.S88Rooms.title(msg('compose-write-a-song')),
        choice(msg('compose-begin-from'), tabs, st.tab, v => {
          hush();
          if (st.tab === 'slider') leaveSlider();
          opening++;
          st.tab = v;
          if (v === 'genre') soon();
          paint();
        })),
      st.tab === 'world' ? worldEl() : st.tab === 'idea' ? ideaEl() : st.tab === 'slider' ? sliderEl()
        : h('div', { class: 'w-body' + (more && draft() ? ' wide' : '') }, chooser(), phone && actions(), middle(), more && draft() && moreEl(), !phone && actions()));
    el.scrollTop = top; const l2 = el.querySelector('.w-list'); if (l2) { l2.scrollTop = y; if (!list) { const o = l2.querySelector('.on'); if (o) l2.scrollTop = o.offsetTop - 120; } } resizeGrid.disconnect();
    const w = el.querySelector('.w-scroll');
    if (w) resizeGrid.observe(w); };
  const asked = /[?&]genre=([^&]+)/.exec(id || '');
  const want = asked ? asked[1].toUpperCase() : draft() ? '' : S().band?.genre || 'HOUSE';
  if (/[?&]world=1/.test(id)) st.tab = 'world';
  else if (asked) st.tab = 'genre';
  else if (/[?&]slider=1/.test(id)) st.tab = 'slider';
  else if (/[?&]idea=1/.test(id)) st.tab = 'idea';
  if (want && !run('design.genre.open', { name: want }) && !draft()) {
    run('design.genre.open', { name: 'HOUSE' });
  }
  if (st.tab !== 'slider' && st.tab !== 'world') soon();
  return { paint, close: () => {
    unwatch();
    if (st.tab === 'slider') leaveSlider();
    gone = true;
    resizeGrid.disconnect();
    clearTimeout(timer);
    hush();
    A.designGenreSync();
  } };
};
})();
