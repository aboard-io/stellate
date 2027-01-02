// S88App.stoats (docs/STOATS.md): a drum pattern as the paths of the game ui/spl/games/stoats.spl, and back again. A thing
// on a path is a note; the notes stay ordinary ones on an ordinary drum track. The commands are the room's, and a script's.
(function () {
'use strict';
const { S88: M, S88App: A, S88Ops: O, S88Edits: E, S88C: C, S88Game: G } = /** @type {any} */ (window);
const msg = /** @type {any} */ (window).S88L10n.t;
/** @typedef {{ tile: string, count: number, chance: number }} Cell */
const TRACK = 'STOATS', SOFT = 64, LOUD = 112;

/** @type {any} */ let own = null, ownText = '', ours = null, whole = null; // (whole: ours with the book)
/** the game: ours, and the levels the song brings (game.make) */
function game(song = M.song) {
  ours = ours || G.from(A.games.stoats);
  const src = song?.labs?.stoats?.own ?? '', all = whole || ours; if (!src) return all;
  if (src !== ownText) { ownText = src; try { own = G.from(src).levels.map((/** @type {any} */ l) => ({ ...l, id: 'own_' + l.id, own: true })); } catch (e) { own = []; } }
  return { ...all, levels: all.levels.concat(own) };
}
/** the drums of a pattern in the book (ui/stoats/*.json), each with its actor */
const DRUMS = /** @type {Record<string, string>} */ ({ kick: 'maud', snare: 'orrin', clap: 'alder', hat: 'tick', open: 'fenn', rim: 'nettie', bell: 'bram', tom: 'otto' });
const GRID = /** @type {Record<string, { div: number, whole: number }>} */ ({ 16: { div: 1, whole: 16 }, 8: { div: 0, whole: 8 }, '8t': { div: 3, whole: 12 } }); // (whole: the steps of a whole note)
/** the patterns of the book, once the room has read them @type {Map<string, any>} */ const book = new Map();
/** @type {Record<string, any>} */ let mixes = {};
/** a pattern of the book as a level. Every path begins bare, and the time straight: the player builds all of it
 *  @param {any} p @param {any} family */
function fromBook(p, family) {
  const { div, whole } = GRID[p.grid || '16'], [num, den] = (p.metre || '4/4').split('/').map(Number), triple = den === 8 && div === 3;
  const goal = /** @type {Record<string, string>} */ ({}), blank = /** @type {Record<string, string>} */ ({});
  let len = 1; for (const [k, row] of Object.entries(p.drums)) { const r = goal[DRUMS[k]] = String(row).replace(/\s/g, ''), n = G.row(ours, r); if (n.at(-1)?.tile !== 'burrow') len = Math.max(len, n.length); }
  for (const who of Object.keys(goal)) blank[who] = '.'.repeat(len);
  const bar = triple ? num : num * whole / den, beat = triple ? 3 : whole / 4, parts = p.groups || Array(Math.ceil(bar / beat)).fill(beat);
  return { id: p.id, name: p.id.replace(/-/g, ' ').toUpperCase(), title: p.name, book: true, family: family.id, goal, start: blank, names: Object.fromEntries(Object.entries(p.names || {}).map(([k, v]) => [DRUMS[k], v])),
    div, bar, len, groups: parts, metre: p.metre || '4/4', meter: triple ? { num: num / 3, den: 4 } : { num, den },
    set: { tempo: p.tempo, shuffle: p.swing ? Math.round((p.swing - 50) * 4) : 0, found: 0, kit: p.kit || family.kit, ...(p.sounds ? { sounds: p.sounds } : {}), sky: p.sky || family.sky } };
}
/** take in the book: { kits, families }, as text, so that a room in a page of its own can hand it over */
function learn(/** @type {string} */ src) {
  ours = ours || G.from(A.games.stoats); const read = JSON.parse(src); mixes = read.kits || mixes;
  for (const f of read.families || []) for (const p of f.patterns) book.set(p.id, fromBook(p, f));
  whole = { ...ours, levels: ours.levels.concat([...book.values()]) };
  return book.size;
}
const levelOf = (/** @type {any} */ song, /** @type {string} */ id) => game(song).levels.find((/** @type {any} */ l) => l.id === id) || null;
const size = (/** @type {string} */ name) => game().tiles.find((/** @type {any} */ t) => t.name === name)?.set.strength ?? 0;

// ---------------------------------------------------------------- a drum, and the stoat that has its trade
const TRADES = /** @type {[string, RegExp][]} */ ([
  ['OPEN', /OPEN|CYMBAL|CRASH|GONG|CHINA|SPLASH/], ['BELL', /BELL|RIDE|AGOGO|TRIANGLE/], ['HAT', /HAT|SHAKER|MARACA|CABASA|TAMB|RIQ|GUIRO|VINYL/],
  ['CLAP', /CLAP|SNAP/], ['RIM', /RIM|STICK|CLAVE|BLOCK|TEK|BLIP/], ['SNARE', /SNARE|SLAP/], ['KICK', /KICK|CAJON|BASS DRUM|BAYAN|LOG DRUM|FRAME DRUM/], ['TOM', /./]]);
const HEIGHT = ['bram', 'fenn', 'tick', 'nettie', 'alder', 'orrin', 'otto', 'maud']; // (from the branches down: high sounds are up)
const STANDARD = ['KICK', 'SNARE', 'CLAP', 'HAT', 'OPEN', 'TOM', 'RIM', 'BELL'];
/** whose drum a pad is @param {any} tr @param {number} pad @returns {string} */
function who(tr, pad) {
  // (the levels' own track has every kind of drum in its own place, whatever it is called)
  if (tr.name === TRACK && pad < 8) return game().actors.find((/** @type {any} */ a) => a.plays === STANDARD[pad]).id;
  const name = String(tr.kit?.[pad]?.name || STANDARD[pad] || '').toUpperCase(), plays = (TRADES.find(([, r]) => r.test(name)) || ['TOM'])[0];
  return game().actors.find((/** @type {any} */ a) => a.plays === plays).id;
}
/** the pad of a kit an actor plays: the first of its trade, else the place it has in every kit; -1 none */
function padOf(/** @type {any} */ tr, /** @type {string} */ id) {
  const n = M.padsOf(tr); for (let k = 0; k < n; ++k) if (tr.kit?.[k]?.name && who(tr, k) === id) return k;
  return STANDARD.indexOf(game().actors.find((/** @type {any} */ a) => a.id === id)?.plays);
}

// ---------------------------------------------------------------- notes to paths
const sizeOf = (/** @type {any} */ n) => n.a || (n.v ?? 100) >= LOUD ? 'loud' : (n.v ?? 100) <= SOFT ? 'soft' : 'hit';
/** what a note has that the world cannot show: words for its label @param {any} n @returns {string[]} */
const beyond = n => [n.c > 0 && 'c' + n.c, n.f > 0 && 'f', n.w && 'w', n.lines?.length && 'lines'].filter(Boolean).map(String);
/** a pattern as paths: a line a pad, high sounds first. Each has its cells (a burrow at its end when it is shorter than the
 *  longest), the note behind each, and what those notes keep that is not drawn @param {any} song @param {number} t @param {number} p */
function view(song, t, p) {
  const tr = song.tracks[t], pat = tr?.patterns?.[p]; if (!pat || tr.mode !== 3) return null;
  const pads = M.padsOf(tr), length = E.gridLength(pat, true), after = /** @type {number[]} */ ([]);
  const lines = Array.from({ length: pads }, (_, pad) => {
    const len = E.padLength(pat, pad), cells = /** @type {(Cell | null)[]} */ (Array(len).fill(null)), notes = /** @type {number[]} */ (Array(len).fill(-1));
    return { pad, who: who(tr, pad), name: A.padName(tr, pad), len, cells, notes, extra: /** @type {Record<number, string[]>} */ ({}), hits: 0 };
  });
  pat.notes.forEach((/** @type {any} */ n, /** @type {number} */ i) => {
    const q = lines[n.n]; if (!q || n.s >= q.len) { after.push(i); return; }
    const was = q.notes[n.s], w = was < 0 ? null : pat.notes[was];
    if (w) (q.extra[n.s] = q.extra[n.s] || []).push('two');
    if (w && (w.v ?? 100) >= (n.v ?? 100)) return; // (the louder of two in one place is the one that shows)
    q.notes[n.s] = i; q.cells[n.s] = { tile: sizeOf(n), count: n.r || 1, chance: n.p ?? 100 }; ++q.hits;
  });
  for (const q of lines) {
    q.notes.forEach((i, s) => { const more = i < 0 ? [] : beyond(pat.notes[i]); if (more.length) q.extra[s] = more.concat(q.extra[s] || []); });
    if (q.len < length) q.cells.push({ tile: 'burrow', count: 1, chance: 100 });
  }
  lines.sort((a, b) => HEIGHT.indexOf(a.who) - HEIGHT.indexOf(b.who) || a.pad - b.pad);
  const altered = !!pat.subs?.length || !!pat.mangles?.some((/** @type {any} */ m) => m.on !== 0) || !!pat.lanes?.some((/** @type {any} */ l) => l.on && l.dst === 'VELOCITY');
  return { t, p, length, lines, after: after.length, altered, shuffle: tr.shuffle || 0 };
}
/** a path as written: view's line in the game's own marks */
const text = (/** @type {any} */ line) => G.text(game(), line.cells);

// ---------------------------------------------------------------- paths to notes
/** what a cell says of a note, as fields. What the note already says as well as the cell does is left as it is */
function fields(/** @type {Cell} */ cell, /** @type {any} */ was) {
  const f = /** @type {any} */ ({ r: cell.count, p: cell.chance });
  if (!was || sizeOf(was) !== cell.tile) { f.v = size(cell.tile); if (was?.a && cell.tile !== 'loud') f.a = 0; }
  return f;
}
const one = (/** @type {string} */ s) => { const c = G.row(game(), String(s)); if (c.length !== 1) throw Error(msg('stoats-one-pace')); return /** @type {Cell | null} */ (c[0]); };
/** the ops that put cells ([pad, step, 'x2?50']) on a pattern. A full stop takes away; | ends the path there, and a full stop
 *  where it ends opens it again @param {any} song @param {number} t @param {number} p @param {[number, number, string][]} cells */
function put(song, t, p, cells) {
  const pat = song.tracks[t].patterns[p], at = ['tracks', t, 'patterns', p], add = [], gone = /** @type {number[]} */ ([]), ops = /** @type {any[]} */ ([]);
  let lens = null;
  const v = /** @type {any} */ (view(song, t, p)), line = new Map(v.lines.map((/** @type {any} */ q) => [q.pad, q]));
  for (const [pad, s, mark] of cells) {
    const q = /** @type {any} */ (line.get(pad)), cell = one(mark);
    if (cell?.tile === 'burrow' || (!cell && s === q.len)) { lens = lens || Array.from({ length: M.padsOf(song.tracks[t]) }, (_, k) => pat.padSteps?.[k] || 0); lens[pad] = cell ? s : 0; continue; }
    const i = q.notes[s] ?? -1;
    if (!cell) { if (i >= 0) gone.push(i); } else if (i < 0) add.push(M.note({ s, n: pad, l: 1, ...fields(cell, null) }));
    else ops.push(...E.setNote(song, t, p, i, fields(cell, pat.notes[i])));
  }
  if (add.length) ops.push(...E.addNotes(song, t, p, add));
  if (gone.length) ops.push(...E.removeNotes(song, t, p, gone));
  if (lens?.some((/** @type {number} */ n, /** @type {number} */ k) => n !== (pat.padSteps?.[k] || 0))) ops.push(O.set([...at, 'padSteps'], lens));
  return ops;
}
/** the notes of a level's paths on a kit, and each pad's own length: { len, notes, padSteps } @param {any} tr @param {Record<string, string>} rows */
function beat(tr, rows) {
  const g = game(), notes = /** @type {any[]} */ ([]), steps = Array(M.padsOf(tr)).fill(0); let len = 1;
  for (const [id, r] of Object.entries(rows)) {
    const cells = G.row(g, r), pad = padOf(tr, id), end = cells.findIndex((/** @type {any} */ c) => c?.tile === 'burrow'); if (pad < 0) continue;
    if (end > 0) steps[pad] = end; else len = Math.max(len, cells.length);
    cells.forEach((/** @type {Cell | null} */ c, /** @type {number} */ s) => { if (c && c.tile !== 'burrow' && (end < 0 || s < end)) notes.push(M.note({ s, n: pad, l: 1, ...fields(c, null) })); });
  }
  notes.sort((a, b) => a.s - b.s || a.n - b.n);
  return { len, notes, ...(steps.some(Boolean) ? { padSteps: steps } : {}) };
}
const startOf = (/** @type {any} */ l) => ({ ...l.goal, ...l.start });

/** how near a pattern is to a level's: hits that are right, that are there in another size, missing and extra, each with its place */
function near(/** @type {any} */ song, /** @type {any} */ level, /** @type {number} */ t, /** @type {number} */ p) {
  const tr = song.tracks[t], v = view(song, t, p); if (!v || !level) return null;
  const goal = beat(tr, level.goal), want = new Map(), out = { right: 0, of: 0, other: /** @type {any[]} */ ([]), missing: /** @type {any[]} */ ([]), extra: /** @type {any[]} */ ([]), paths: /** @type {any[]} */ ([]), shuffle: (level.set.shuffle || 0) - v.shuffle, done: false };
  for (const n of goal.notes) want.set(n.n + ':' + n.s, n);
  out.of = want.size;
  for (const q of v.lines) {
    const len = goal.padSteps?.[q.pad] || goal.len; if (q.len !== len && (q.hits || goal.notes.some(n => n.n === q.pad))) out.paths.push({ pad: q.pad, is: q.len, wants: len });
    q.cells.forEach((c, s) => {
      if (!c || c.tile === 'burrow') return;
      const k = q.pad + ':' + s, w = want.get(k); want.delete(k);
      if (!w && s >= len) return; // (past where the path should end: that is told once, as the path)
      if (!w) out.extra.push({ pad: q.pad, s }); else if (c.tile === sizeOf(w) && c.count === w.r && c.chance === w.p) ++out.right; else out.other.push({ pad: q.pad, s, tile: sizeOf(w), count: w.r, chance: w.p });
    });
  }
  for (const n of want.values()) out.missing.push({ pad: n.n, s: n.s });
  if (Math.abs(out.shuffle) <= (level.book ? 16 : 6)) out.shuffle = 0; // (by ear: four per cent either way)
  out.done = out.right === out.of && !out.extra.length && !out.paths.length && !out.shuffle;
  return out;
}

// ---------------------------------------------------------------- when it is heard
/** how late a step sounds, in sixteenths: the song's swing, the track's shuffle and its feel (Sequencer.cpp, stepPos) */
function late(/** @type {any} */ song, /** @type {any} */ tr, /** @type {number} */ step) {
  const D = M._internal.DIV_STEPS[tr.div ?? 1] || 1, at = step * D, r = Math.round(at), half = song.swingDiv === 8 ? 2 : 1, u = ((r % (2 * half)) + 2 * half) % (2 * half), lng = 2 * half * (song.swing ?? 50) / 100, odd = ((r % 2) + 2) % 2; let x = (tr.groove || 0) / 200;
  if (Math.abs(at - r) < 1e-6) { x += u < half ? u * lng / half - u : lng + (u - half) * (2 * half - lng) / half - u; if (odd) x += (tr.shuffle || 0) / 200; }
  return x;
}
/** does a note that comes by chance, or one time in two, sound this time? What the engine asks (Mangles.cpp, buildBar), so the mole
 *  and the sound agree. bar and j: the bar of the song and the step in it. lap: which time round its own path */
function sounds(/** @type {any} */ song, /** @type {number} */ t, /** @type {number} */ p, /** @type {number} */ i, /** @type {{ bar: number, j: number, lap: number }} */ at) {
  const n = song.tracks[t].patterns[p].notes[i]; if (!n) return false;
  const hash = /** @type {any} */ (window).S88Automata.hash32;
  if ((n.p ?? 100) < 100 && (hash(song.seed ?? 1, t * 977 + p, at.bar * 64 + at.j, i) >>> 8) / 16777216 * 100 >= n.p) return false;
  return !(n.c >= 1 && n.c <= 3 && at.lap % (n.c + 1) !== 0);
}

// ---------------------------------------------------------------- the level that is open, heard alone
const state = (/** @type {any} */ song = M.song) => song?.labs?.stoats || {};
const level = (/** @type {any} */ song = M.song) => levelOf(song, state(song).level);
/** the track and pattern of the level open, or null */
function place(/** @type {any} */ song = M.song) {
  const l = level(song), t = song.tracks.findIndex((/** @type {any} */ x) => x.mode === 3 && x.name === TRACK); if (!l || t < 0) return null;
  const p = song.tracks[t].patterns.findIndex((/** @type {any} */ x) => x.name === l.name.slice(0, 16)); return p < 0 ? null : { t, p };
}
/** a level's paths, so many times round with every path out to that length, then as much silence: it can be stopped in peace
 *  @param {any} tr @param {any} l @param {number} rounds @param {string} only an actor, or '' for all of them */
function heard(tr, l, rounds, only) {
  const b = beat(tr, l.goal), notes = /** @type {any[]} */ ([]), end = b.len * rounds, pad = only ? padOf(tr, only) : -1;
  for (const n of b.notes) if (!only || n.n === pad) for (let s = n.s; s < end; s += b.padSteps?.[n.n] || b.len) notes.push({ ...n, s });
  return { len: end + b.len, padSteps: [], notes: notes.sort((a, c) => a.s - c.s || a.n - c.n) };
}
/** the level heard by itself at its own tempo, for the room that is open: yours, or the pattern as it should be. Nothing is written.
 *  rounds: the pattern so many times and then silence; only: one actor's drum; slow: at three fifths of the tempo
 *  @param {boolean} [on] @param {boolean} [goal] @param {{ rounds?: number, only?: string, slow?: boolean }} [how] */
function listen(on = false, goal = false, { rounds = 0, only = '', slow = false } = {}) {
  const at = on ? place() : null, l = level();
  A.audition.hold('stoats', at && l && { ...at, pat: M.song.tracks[at.t].patterns[at.p], stays: true, play: (/** @type {any} */ song) => {
    const now = place(song), lv = level(song); if (!now || !lv) return song;
    const { t, p } = now, rest = (/** @type {any[]} */ pats) => song.tracks.map((/** @type {any} */ _, /** @type {number} */ i) => i === t ? p : -1).slice(0, Math.max(pats.length, t + 1));
    const right = (/** @type {any} */ tr, /** @type {any} */ q) => rounds ? heard(tr, lv, rounds, only) : { padSteps: [], ...beat(tr, only ? { [only]: lv.goal[only] } : lv.goal), ...(only ? { len: q.len } : {}) };
    return { ...song, bpm: Math.max(20, Math.round((lv.set.tempo || song.bpm) * (slow ? 0.6 : 1))), swing: 50, meter: { num: 4, den: 4, ...lv.meter }, tempo: [],
      // (a song goes round by its sections: one here that lasts longer than anybody will listen, so no path is cut short)
      sections: song.sections?.length ? [{ on: 1, scene: song.sections[0].scene, bars: 256, repeat: 64 }] : [],
      scenes: song.scenes.map((/** @type {any} */ sc) => ({ ...sc, pats: rest(sc.pats), padMute: [] })),
      tracks: song.tracks.map((/** @type {any} */ tr, /** @type {number} */ i) => i !== t ? tr.mute && !tr.solo ? tr : { ...tr, mute: 1, solo: 0 }
        : { ...tr, cur: p, mute: 0, solo: 0, ...(goal ? { shuffle: lv.set.shuffle || 0, patterns: tr.patterns.map((/** @type {any} */ q, /** @type {number} */ k) => k === p ? { ...q, ...right(tr, q) } : q) } : {}) }) };
  } });
}

// what is heard of the level now: the pattern as it should be (one actor's drum of it), or what is in the song, and whether slowly
const how = { goal: false, only: '', slow: false };
const actorNo = (/** @type {any} */ a) => a.only && !level()?.goal[a.only] ? msg('stoats-hear-who', { actors: Object.keys(level()?.goal || {}).join(', ') }) : '';

// ---------------------------------------------------------------- the commands
const target = (/** @type {any} */ c, /** @type {any} */ a) => { const t = a.t ?? c.t, tr = c.s.tracks[t], p = a.p ?? tr?.cur ?? 0; return { t, p, tr, pat: tr?.mode === 3 ? tr.patterns[p] : null }; };
const cellsOk = (/** @type {any} */ c, /** @type {any} */ a) => {
  const { tr, pat } = target(c, a); if (!pat) return msg('stoats-no-drums'); if (!Array.isArray(a.cells) || !a.cells.length) return msg('stoats-bad-cells');
  for (const q of a.cells) {
    if (!Array.isArray(q) || q.length !== 3 || !Number.isInteger(q[0]) || q[0] < 0 || q[0] >= M.padsOf(tr) || !Number.isInteger(q[1]) || q[1] < 0) return msg('stoats-bad-cells');
    let cell; try { cell = one(q[2]); } catch (e) { return String(/** @type {any} */ (e).message); }
    if (cell?.tile === 'burrow' ? q[1] < 1 || q[1] >= 256 : q[1] > E.padLength(pat, q[0]) || (q[1] === E.padLength(pat, q[0]) && cell)) return msg('stoats-off-path', { steps: E.padLength(pat, q[0]) });
  }
  if (pat.notes.length + a.cells.length > 4096) return msg('stoats-too-many');
  return '';
};
const rowOk = (/** @type {any} */ c, /** @type {any} */ a) => {
  const { tr, pat } = target(c, a); if (!pat) return msg('stoats-no-drums'); if (!Number.isInteger(a.pad) || a.pad < 0 || a.pad >= M.padsOf(tr)) return msg('stoats-bad-cells');
  try { const r = G.row(game(c.s), a.row ?? ''); return r.length ? '' : msg('stoats-bad-row'); } catch (e) { return String(/** @type {any} */ (e).message); }
};
// (the first eight, the same trades in the same places in every kit: a level keeps its beat when another level changes the kit)
const kits = () => A.L?.presets?.kits || /** @type {any} */ (window).S88L?.presets?.kits || [];
/** a drum of the library, as 'its kit: its name or number', and '@60' behind it for another pitch */
function drumNamed(/** @type {string} */ words) {
  const [from, rest] = words.split(': '), [name, note] = rest.split('@'), kit = /** @type {any} */ (window).S88Library?.named(kits(), from)?.kit, q = kit && (kit[Number(name)] || kit.find((/** @type {any} */ x) => x.name === name));
  return q ? { ...A.clone(q), ...(note ? { note: Number(note) } : {}) } : null;
}
/** a kit of the library, or one of the book's own (a drum of the library in each place), with other sounds in some places */
function kitNamed(/** @type {string} */ name, /** @type {Record<string, string>} */ sounds = {}) {
  const mix = mixes[name], p = mix ? null : /** @type {any} */ (window).S88Library?.named(kits(), name)?.kit; if (!mix && !p) return null;
  const place = Object.fromEntries(Object.entries(DRUMS).map(([k, id]) => [game().actors.find((/** @type {any} */ a) => a.id === id).plays, k]));
  const kit = STANDARD.map((n, k) => { const own = sounds[place[n]] || mix?.[place[n]], q = own ? drumNamed(own) : p?.[k] && A.clone(p[k]); return q && M.patch(Object.assign({ note: 36 + k }, q)); });
  return kit.every(Boolean) ? kit : null;
}
/** whether two kits sound the same, as far as their names, pitches and makers tell */
const kitSign = (/** @type {any[]} */ kit) => (kit || []).map(q => [q.name, q.note, q.ops?.[0]?.type, q.ops?.[0]?.wave].join()).join(';');
const labs = (/** @type {any} */ s, /** @type {any} */ value) => O.get(s, ['labs']) ? O.set(['labs', 'stoats'], value) : O.set(['labs'], { stoats: value });
const known = (/** @type {any} */ c, /** @type {any} */ a) => a.id === 'own' || levelOf(c.s, a.id) ? (a.id !== 'own' && !c.s.tracks.some((/** @type {any} */ x) => x.mode === 3 && x.name === TRACK) && c.s.tracks.length >= A.maxTracks() ? msg('stoats-no-room') : '')
  : msg('stoats-which-level', { levels: ['own', ...game(c.s).levels.filter((/** @type {any} */ l) => !l.book).map((/** @type {any} */ l) => l.id), ...(book.size ? [...book.keys()].slice(0, 3).concat('…') : [])].join(', ') });
const drums = (/** @type {any} */ c, /** @type {() => number} */ r) => { const l = c.s.tracks.map((/** @type {any} */ t, /** @type {number} */ i) => t.mode === 3 ? i : -1).filter((/** @type {number} */ i) => i >= 0); return l.length ? l[Math.floor(r() * l.length)] : -1; };

C.defs('stoats', [
  { id: 'stoats.put', args: { cells: 'list', t: 'int?', p: 'int?' }, writes: ['tracks.*.patterns'], icon: 'stoat', label: () => msg('stoats-put'), tip: () => msg('stoats-put-tip'),
    when: (/** @type {any} */ c, /** @type {any} */ a) => !cellsOk(c, a), whyNot: cellsOk,
    gen: (/** @type {any} */ c, /** @type {any} */ r) => { const t = drums(c, r); if (t < 0) return null; const tr = c.s.tracks[t], p = tr.cur ?? 0, pad = Math.floor(r() * M.padsOf(tr)), s = Math.floor(r() * E.padLength(tr.patterns[p], pad)); return { t, p, cells: [[pad, s, ['x', 'X', 'o', 'x3', 'o2?25', '.', s ? '|' : 'x'][Math.floor(r() * 7)]]] }; },
    run: (/** @type {any} */ c, /** @type {any} */ a) => { const { t, p } = target(c, a), ops = put(c.s, t, p, a.cells); return c.t === t && c.p === p ? A.selectAfterEdit(c, ops, []) : ops; } },
  { id: 'stoats.row', args: { pad: 'int', row: 'str', t: 'int?', p: 'int?' }, writes: ['tracks.*.patterns'], icon: 'stoat', label: () => msg('stoats-row'), tip: () => msg('stoats-row-tip'),
    when: (/** @type {any} */ c, /** @type {any} */ a) => !rowOk(c, a), whyNot: rowOk,
    gen: (/** @type {any} */ c, /** @type {any} */ r) => { const t = drums(c, r); return t < 0 ? null : { t, pad: Math.floor(r() * M.padsOf(c.s.tracks[t])), row: ['x...x...x...x...', '..x.|', 'o2.X?25'][Math.floor(r() * 3)] }; },
    run(/** @type {any} */ c, /** @type {any} */ a) {
      const { t, p, pat } = target(c, a), v = /** @type {any} */ (view(c.s, t, p)), q = v.lines.find((/** @type {any} */ l) => l.pad === a.pad), cells = G.row(game(c.s), a.row), end = cells.findIndex((/** @type {any} */ x) => x?.tile === 'burrow');
      const len = end > 0 ? end : pat.len, say = (/** @type {Cell | null} */ x) => G.text(game(c.s), [x]);
      // (a path longer than it was is written as notes past its end, which are heard once it is open again)
      const ops = put(c.s, t, p, q.cells.flatMap((/** @type {any} */ x, /** @type {number} */ s) => s < q.len && (x || cells[s % cells.length]) && s < len ? [[a.pad, s, say(end > 0 || s < cells.length ? cells[s] ?? null : null)]] : []));
      for (let s = q.len; s < Math.min(len, cells.length); ++s) if (cells[s] && !pat.notes.some((/** @type {any} */ n) => n.n === a.pad && n.s === s)) ops.push(...E.addNotes(c.s, t, p, [M.note({ s, n: a.pad, l: 1, ...fields(cells[s], null) })]));
      if (E.padLength(pat, a.pad) !== len) ops.push(...E.setPadLength(c.s, t, p, a.pad, len === pat.len ? 0 : len));
      return c.t === t && c.p === p ? A.selectAfterEdit(c, ops, []) : ops;
    } },
  { id: 'stoats.shuffle', args: { value: 'int', t: 'int?' }, writes: ['tracks.*.shuffle'], icon: 'stoat', label: () => msg('stoats-shuffle'), tip: () => msg('stoats-shuffle-tip'),
    when: (/** @type {any} */ c, /** @type {any} */ a) => !!target(c, a).pat && a.value >= 0 && a.value <= 100, whyNot: (/** @type {any} */ c, /** @type {any} */ a) => msg(target(c, a).pat ? 'stoats-shuffle-range' : 'stoats-no-drums'),
    gen: (/** @type {any} */ c, /** @type {any} */ r) => { const t = drums(c, r); return t < 0 ? null : { t, value: Math.floor(r() * 101) }; },
    run: (/** @type {any} */ c, /** @type {any} */ a) => (target(c, a).tr.shuffle || 0) === a.value ? [] : [O.set(['tracks', target(c, a).t, 'shuffle'], a.value)] },
  { id: 'stoats.level', args: { id: 'str', again: 'bool?' }, writes: ['tracks', 'scenes', 'labs'], icon: 'stoat', label: () => msg('stoats-level'), tip: () => msg('stoats-level-tip'),
    when: (/** @type {any} */ c, /** @type {any} */ a) => !known(c, a), whyNot: known,
    gen: (/** @type {any} */ c, /** @type {any} */ r) => { const l = game(c.s).levels, a = { id: r() < 0.2 ? 'own' : l[Math.floor(r() * l.length)].id }; return known(c, a) ? null : a; },
    run(/** @type {any} */ c, /** @type {any} */ a) {
      const s = c.s, was = state(s), at = place(s), kept = { ...was.shuffles, ...(at ? { [was.level]: s.tracks[at.t].shuffle || 0 } : {}) };
      if (a.id === 'own') return was.level ? [labs(s, { ...was, level: '', shuffles: kept })] : [];
      const l = levelOf(s, a.id), t0 = s.tracks.findIndex((/** @type {any} */ x) => x.mode === 3 && x.name === TRACK), t = t0 < 0 ? s.tracks.length : t0, kit = kitNamed(l.set.kit, l.set.sounds), ops = /** @type {any[]} */ ([]);
      const div = l.div ?? 1, fresh16 = (/** @type {any} */ tr) => Object.assign(E.newPattern(name, 16), beat(tr, startOf(l)), l.len ? { len: l.len } : {});
      const name = l.name.slice(0, 16), found = l.set.found ?? l.set.shuffle ?? 0, fresh = a.again || kept[a.id] == null, shuffle = fresh ? found : kept[a.id];
      if (t0 < 0) { // (its own drum track, resting in every part of the song)
        const drums = kit || STANDARD.map((n, k) => M.patch({ name: n, note: 36 + k }));
        const tr = E.addTrack(s, { name: TRACK, mode: 3, level: 90, kit: drums, shuffle, div })[0].items[0];
        tr.patterns = [fresh16(tr)]; tr.cur = 0;
        ops.push(O.insert(['tracks'], t, tr), ...s.scenes.map((/** @type {any} */ sc, /** @type {number} */ k) => O.set(['scenes', k, 'pats'], sc.pats.concat(Array(Math.max(0, t - sc.pats.length)).fill(-1), [-1]))));
      } else {
        const tr = s.tracks[t], k = tr.patterns.findIndex((/** @type {any} */ q) => q.name === name), base = kit ? { ...tr, kit } : tr;
        // (a pattern of the book that was opened and left bare gives up its place. With no place left, the oldest goes)
        const bare = l.book && k < 0 ? tr.patterns.findIndex((/** @type {any} */ q) => !q.notes.length) : -1, full = tr.patterns.length >= E.PATTERNS_MAX, to = k >= 0 ? k : bare >= 0 ? bare : full ? l.book ? 0 : -1 : tr.patterns.length;
        if (to < 0) return [];
        if (kit && kitSign(kit) !== kitSign(tr.kit)) ops.push(O.replaceSound(['tracks', t, 'kit'], kit));
        if (to === tr.patterns.length) ops.push(O.insert(['tracks', t, 'patterns'], to, fresh16(base)));
        else if (k < 0 || a.again) ops.push(O.set(['tracks', t, 'patterns', to], fresh16(base)));
        if (tr.cur !== to) ops.push(O.set(['tracks', t, 'cur'], to));
        if ((tr.div ?? 1) !== div) ops.push(O.set(['tracks', t, 'div'], div));
        if ((tr.shuffle || 0) !== shuffle) ops.push(O.set(['tracks', t, 'shuffle'], shuffle));
      }
      if (!ops.length && was.level === a.id && was.shuffles?.[a.id] === shuffle) return []; // (open already)
      ops.push(labs(s, { ...was, level: a.id, shuffles: { ...kept, [a.id]: shuffle } }));
      return ops;
    } },
  { id: 'stoats.aside', args: { on: 'bool', goal: 'bool?', rounds: 'int?', only: 'str?', slow: 'bool?' }, writes: [], noIcon: 'a page does it', label: () => msg('stoats-aside'), tip: () => msg('stoats-aside-tip'),
    when: (/** @type {any} */ c, /** @type {any} */ a) => !a.on || (!!place(c.s) && !actorNo(a)), whyNot: (/** @type {any} */ c, /** @type {any} */ a) => place(c.s) ? actorNo(a) : msg('stoats-keep-no'), gen: () => ({ on: false }),
    run(/** @type {any} */ _c, /** @type {any} */ a) { listen(a.on, !!a.goal, { rounds: a.rounds || 0, only: a.only || '', slow: !!a.slow }); return a.on ? 'on' : 'off'; } },
  { id: 'stoats.hear', args: { goal: 'bool?', only: 'str?', slow: 'bool?', on: 'bool?' }, writes: [], icon: 'stoat', label: () => msg('stoats-listen'), tip: () => msg('stoats-hear-tip'),
    when: (/** @type {any} */ c, /** @type {any} */ a) => !!place(c.s) && !actorNo(a), whyNot: (/** @type {any} */ c, /** @type {any} */ a) => place(c.s) ? actorNo(a) : msg('stoats-keep-no'),
    examples: [{ say: 'hear how the level should sound', args: { goal: true } }, { say: 'play my beat slowly', args: { slow: true } }], gen: () => ({ goal: true }),
    run(/** @type {any} */ c, /** @type {any} */ a) {
      const goal = a.on !== false && !!a.goal, go = a.on !== false && (goal || how.goal || !A.playing());
      if (A.playing() && (go || a.on === false)) A.transport('STOP');
      Object.assign(how, { goal, only: goal ? a.only || '' : '', slow: a.slow ?? how.slow });
      listen(true, goal, { rounds: goal ? 2 : 0, only: how.only, slow: how.slow });
      if (go) C.exec('transport.play', {});
      return null;
    } },
  { id: 'stoats.keep', args: { scene: 'int?' }, writes: ['tracks', 'scenes'], icon: 'stoat', label: () => msg('stoats-keep'), tip: () => msg('stoats-keep-tip'),
    when: (/** @type {any} */ c) => !keepNo(c), whyNot: (/** @type {any} */ c) => keepNo(c), gen: (/** @type {any} */ c) => keepNo(c) ? null : {},
    // a drum track of its own, named after the level, with its kit: the next level cannot change what the song plays
    run(/** @type {any} */ c, /** @type {any} */ a) {
      const s = c.s, at = /** @type {any} */ (place(s)), k = a.scene ?? A.playingScene(), from = s.tracks[at.t], pat = E.ownPattern(s, A.clone(from.patterns[at.p])); if (!s.scenes[k]) return [];
      const was = keptAt(s), t = was < 0 ? s.tracks.length : was, ops = /** @type {any[]} */ ([]), rest = (/** @type {number[]} */ pats) => pats.concat(Array(Math.max(0, t + 1 - pats.length)).fill(-1));
      if (was < 0) { const tr = E.addTrack(s, { name: pat.name, mode: 3, level: from.level, kit: A.clone(from.kit), shuffle: from.shuffle || 0, div: from.div ?? 1 })[0].items[0]; tr.patterns = [pat]; tr.cur = 0; ops.push(O.insert(['tracks'], t, tr)); }
      else ops.push(O.insert(['tracks', t, 'patterns'], s.tracks[t].patterns.length, pat), O.set(['tracks', t, 'shuffle'], from.shuffle || 0), O.set(['tracks', t, 'div'], from.div ?? 1));
      s.scenes.forEach((/** @type {any} */ sc, /** @type {number} */ i) => { if (was >= 0 && i !== k) return; const pats = rest(sc.pats); if (i === k) pats[t] = was < 0 ? 0 : s.tracks[t].patterns.length; ops.push(O.set(['scenes', i, 'pats'], pats)); });
      return ops;
    } },
  { id: 'game.make', args: { text: 'str' }, writes: ['labs'], icon: 'stoat', label: () => msg('stoats-make'), tip: () => msg('stoats-make-tip'),
    when: (/** @type {any} */ c, /** @type {any} */ a) => !gameNo(a), whyNot: (/** @type {any} */ c, /** @type {any} */ a) => gameNo(a),
    gen: () => ({ text: 'game "MINE"\n  actor maud plays KICK\n  tile hit "x"\n  when anyone meets hit strike\n  level one "ONE"\n    maud "x...x..."\nend' }),
    run: (/** @type {any} */ c, /** @type {any} */ a) => [labs(c.s, { ...state(c.s), own: a.text })] },
]);
/** the song's track with this level's beat kept, or -1 */
function keptAt(/** @type {any} */ s) { const at = place(s), name = at && s.tracks[at.t].patterns[at.p].name; return s.tracks.findIndex((/** @type {any} */ x) => x.mode === 3 && x.name === name); }
function keepNo(/** @type {any} */ c) {
  if (!place(c.s)) return msg('stoats-keep-no'); const t = keptAt(c.s);
  return t < 0 ? c.s.tracks.length >= A.maxTracks() ? msg('stoats-no-room') : '' : c.s.tracks[t].patterns.length >= E.PATTERNS_MAX ? msg('stoats-too-many') : '';
}
/** why a game cannot be played here: its words, or an actor or a tile that is not one of ours */
function gameNo(/** @type {any} */ a) {
  if (typeof a.text !== 'string' || a.text.length > 20000) return msg('stoats-make-long');
  let g; try { g = G.from(a.text); } catch (e) { return String(/** @type {any} */ (e).message); }
  const mine = game(null), odd = g.actors.find((/** @type {any} */ x) => !mine.actors.some((/** @type {any} */ y) => y.id === x.id)) || g.tiles.find((/** @type {any} */ x) => !mine.tiles.some((/** @type {any} */ y) => y.name === x.name && y.mark === x.mark));
  return odd ? msg('stoats-make-odd', { name: odd.id || odd.name, actors: mine.actors.map((/** @type {any} */ x) => x.id).join(', ') }) : '';
}

A.stoats = { kitNamed, game, learn, DRUMS, view, text, put, beat, startOf, near, late, sounds, who, padOf, level, place, state, listen, sizeOf, TRACK, HEIGHT };
})();
