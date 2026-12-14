// STELLATE 88: LO-RES COMPOSE (spec 13.6, 13.7, 34; HI-RES's COMPOSE, the Stellate band; its key is still band), its two
// tools as views, touch first:
//   GENRES     every genre, as a list (a search typed with the keyboard, ANY, sorted by a column). A tap picks a genre;
//              a double tap makes its song and plays it on ARRANGE (two flicks to scroll are not a double tap: the
//              first touch must be a tap).
//   NEW SONG   the genre picked, its tempo, key and players; the SEED and ANOTHER (the next seed's); NEW SONG (it plays
//              from the top); UNDO; ARRANGE; who plays, how long, the lyric (spec 28.8); what was made.
//   MIX IN     how far (25, 50, 75, 100%); MIX IN (heard from the next bar); UNDO; what changed.
(function () {
'use strict';
const M = window.S88, V = window.S88V, U = V.U, C = window.S88C, LO = /** @type {S88LoRes} */ (V.lo);
const Bd = () => V.band;
/** @type {LoBtnCell} */
const B = (cmd, args, label, icon, o) => ({ btn: Object.assign({ cmd, args, label, icon: icon || null }, o || {}) });
const wfix = (/** @type {LoRows} */ rows) => rows.map(rw => rw && rw.row ? Object.assign(rw, { row: rw.row.map(c => c && c.btn && c.btn.w ? Object.assign({ w: c.btn.w }, c) : c) }) : rw);
const genre = () => { const list = Bd().genres(); if (!U.band.genre && list.length) Bd().select((M.song.band && M.song.band.genre) || list[0].name); return U.band.genre; };
const K = window.S88K, G = window.S88G;

// the genres in the order the list is sorted (by family: a heading a family)
function sorted() {
  const list = Bd().genres(), Bs = U.band, col = Bd().COLS.find(k => k[0] === Bs.sort) || Bd().COLS[0], key = col[1], dir = Bs.desc ? -1 : 1, q = (Bs.q || '').toUpperCase().trim();
  const shown = Bd().shownOf(list); // (the search: name, place, family or mode)
  if (Bs.sort === 'FAMILY' && !q) { const out = /** @type {(GenreRow | { head: string })[]} */ ([]); [...new Set(shown.map(g => g.family))].sort().forEach(f => { out.push({ head: f }); shown.filter(g => g.family === f).sort((a, b) => a.name < b.name ? -1 : 1).forEach(g => out.push(g)); }); return dir < 0 ? out.reverse() : out; }
  const val = (/** @type {GenreRow} */ g) => key === 'year' ? (Array.isArray(g.year) ? g.year[0] : g.year) : g[key];
  return shown.slice().sort((a, b) => { const va = val(a), vb = val(b); if (va == null && vb == null) return a.name < b.name ? -1 : 1; if (va == null) return 1; if (vb == null) return -1; return (va < vb ? -1 : va > vb ? 1 : a.name < b.name ? -1 : 1) * dir; });
}
const rowsOf = () => sorted().map(g => 'head' in g ? { head: g.head } : { label: g.name, hint: String(g.bpm || ''), col: Bd().famCol(g.family), on: g.name === U.band.genre, cmd: 'band.pick', args: { name: g.name },
  cmds: ['band.pick', 'band.play'], dbl: () => C.exec('band.play', { name: g.name }) });

// ======================================================================= GENRES: the list
/** @param {Rect} r @param {LoPage} p */
function genres(r, p) {
  const b = LO.header(r, p), x = b.x + 2, w = b.w - 4;
  const cs = K.cols(x, w, ['2fr', '1fr', '1fr'], 2);
  K.textField('lo.bd.q', cs[0][0], b.y, cs[0][1], 26, { cmd: 'band.search', get: () => U.band.q || '', set: v => C.exec('band.search', { value: v }), allowEmpty: true, upper: false, max: 24, font: 'small', elide: true, placeholder: 'SEARCH', title: 'SEARCH A GENRE', tip: C.tipOf('band.search') });
  LO.btn('lo.bd.any', cs[1][0], b.y, cs[1][1], 26, { cmd: 'band.any', label: 'ANY', icon: 'dice' });
  LO.btn('lo.bd.sort', cs[2][0], b.y, cs[2][1], 26, { cmd: 'lo.sheet', args: { kind: 'bandSort' }, label: U.band.sort || 'SORT', icon: 'caret', tip: 'Sort the genres' });
  K.elide('lo.bd.how', x + 2, b.y + 34, w - 4, 'TAP: PICK IT · DOUBLE TAP: A NEW SONG', 'g5', 'small');
  LO.list('lo.bd.l', { x: b.x, y: b.y + 40, w: b.w, h: b.h - 40 }, rowsOf());
}
LO.SHEETS.bandSort = () => ({ title: 'SORT THE GENRES', items: V.band.COLS.map(([col]) => ({ label: col + (U.band.sort === col ? (U.band.desc ? ' DOWN' : ' UP') : ''), cmd: 'band.sort', args: { col }, on: U.band.sort === col })) });

// what the last change did, a line or two
const said = () => U.band.said ? G.wrap(U.band.said, 280, 'small').slice(0, 2).map(s => ({ text: s, col: 'recDk' })) : [];
const undoRow = () => { const st = Bd().lastStep(); return { row: [B('band.undo', {}, st ? 'UNDO ' + st : 'UNDO', 'undo', { w: '2fr' }), B('band.toArrange', {}, 'ARRANGE', 'pSong')] }; };

// ======================================================================= NEW SONG: the genre, the seed, ANOTHER, the song
/** @param {Rect} r @param {LoPage} p */
function newSong(r, p) {
  const b = LO.header(r, p), name = genre(), rec = name ? Bd().genreRec(name) : null;
  if (!rec) { K.label('lo.bd.none', b.x + 6, b.y + 14, b.w - 12, 'PICK A GENRE FIRST', 'g5', 'small'); return; }
  const cast = Bd().lineup(rec), members = Bd().bandMembers(), game = rec.score && U.band.dice, refs = rec.references || [];
  LO.form('lo.bd.n', b, wfix([
    ...(refs.length ? [{ row: refs.map(target => B('band.pick', { name: target }, (refs.length === 1 ? 'STUDY · ' : '') + target, 'link')) }] : []),
    ...(rec.score ? [{ row: [B('band.dice', {}, '1793 DICE GAME', 'dice', { on: !!game })] }] : []),
    ...(game ? [{ row: [0, 1].map(part => B('band.hold', { part }, part ? 'KEEP B' : 'KEEP A', 'link', { on: U.band.hold?.part === part })) }] : []), // (the dice game: which half to keep, beside its switch)
    ...(rec.study ? [{ text: rec.title + ' · ' + rec.author, col: 'ink' },
      { text: window.S88L.band().pulse(rec.meter).name + ' · ' + Bd().aboutOf(rec) + ' · ' + rec.instrument }] : game ? [] : [
    { text: name + ' · ' + Bd().aboutOf(rec), col: 'ink' },
    { h: 11 * Math.ceil(cast.players.length / 2), draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w) => {
      const cw = Math.floor(w / 2);
      cast.players.forEach(({ name, role, sound }, i) => {
        const left = x + (i % 2) * cw, top = y + Math.floor(i / 2) * 11;
        G.fill(left + 2, top + 2, 2, 7, members[role] ? 't' + role : 'g8');
        const text = name + '  ' + (members[role] ? sound : 'OFF');
        K.elide('lo.bd.player' + i, left + 7, top + 5, cw - 9, text, members[role] ? 'ink' : 'g7', 'small');
      });
    } },
    ...(cast.notice ? [{ text: cast.notice, col: 'g5' }] : [])]),
    ...(game ? [{ h: game ? 26 : 30, row: [B('band.newSong', { genre: name }, rec.study ? 'PLAY ' + name : game ? 'ROLL THE DICE' : 'NEW ' + name + ' SONG', 'play', { primary: true })] }, { h: 30, row: [{ draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => LO.num('lo.bd.seed', x, y, w, h, { cmd: 'band.seed', get: () => U.band.seed, set: v => C.exec('band.seed', { value: v }), min: 1, max: 9999, step: 1, def: 1, tip: C.tipOf('band.seed'), label: 'SEED' }) }, B('band.another', {}, rec.study ? 'ANOTHER TAKE' : 'ANOTHER', 'dice')] }] : [{ h: 30, row: [{ draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => LO.num('lo.bd.seed', x, y, w, h, { cmd: 'band.seed', get: () => U.band.seed, set: v => C.exec('band.seed', { value: v }), min: 1, max: 9999, step: 1, def: 1, tip: C.tipOf('band.seed'), label: 'SEED' }) }, B('band.another', {}, rec.study ? 'ANOTHER TAKE' : 'ANOTHER', 'dice')] }, { h: game ? 26 : 30, row: [B('band.newSong', { genre: name }, rec.study ? 'PLAY ' + name : game ? 'ROLL THE DICE' : 'NEW ' + name + ' SONG', 'play', { primary: true })] }]), // (the dice game: ROLL first, where it stays on screen)
    ...(rec.hands ? [{ row: [1, 0].map(staff => B('band.hand', { staff }, staff ? 'LEFT ALONE' : 'RIGHT ALONE', 'play')) }] : []),
    undoRow(),
    ...(rec.study ? G.wrap(rec.listen || '', b.w - 12, 'small').map(text => ({ text })) : game ? [{ text: 'WALTZ · 3/8 · CONCERT GRAND' }, { text: 'Attributed to Mozart · Simrock 1793' }] : [{ head: 'WHO PLAYS, HOW LONG, THE LYRIC' },
    { row: Bd().ROLES.map((role, m) => B('band.member', { m }, role, null, { col: 'select', on: !!Bd().bandMembers()[m] })) },
    { row: Bd().LENGTHS.map(L => B('band.length', { value: L }, L, null, { col: 'select', on: Bd().bandLength() === L })) },
    { row: [{ label: 'LYRIC', w: 44 }, { draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => K.textField('lo.bd.lyric', x, y, w, h, { cmd: 'band.lyric', get: () => U.band.lyric || '', set: v => C.exec('band.lyric', { value: v }), upper: false, allowEmpty: true, max: 240, font: 'small', elide: true, placeholder: 'THE STYLE\'S WORDS', title: 'THE LYRIC', tip: C.tipOf('band.lyric') }) }] }]),
    ...said(),
  ]));
}

// ======================================================================= MIX IN: this song toward the genre
/** @param {Rect} r @param {LoPage} p */
function mixIn(r, p) {
  const b = LO.header(r, p), name = genre();
  if (!name) { K.label('lo.bd.none', b.x + 6, b.y + 14, b.w - 12, 'PICK A GENRE FIRST', 'g5', 'small'); return; }
  if (Bd().genreRec(name)?.study) {
    K.label('lo.bd.score', b.x + 6, b.y + 14, b.w - 12, 'PLAY THIS SCORE FROM NEW SONG', 'g5', 'small'); return;
  }
  LO.form('lo.bd.m', b, wfix([
    { text: 'MIX ' + name + ' INTO THIS SONG, HOW MUCH:', col: 'ink' },
    { row: Bd().AMOUNTS.map(v => B('band.mixAmount', { value: v }, v + '%', null, { col: 'select', on: Bd().amount() === v })) },
    { h: 30, row: [B('band.mixIn', { genre: name }, 'MIX IN ' + name + ' ' + Bd().amount() + '%', 'star', { primary: true })] },
    undoRow(),
    ...said(),
  ]));
}

LO.add({ key: 'band', name: 'COMPOSE', icon: 'pBand', tab: 'more', hi: 'band', tip: 'Make a song from a genre, or mix a genre into this one',
  views: [{ key: 'genres', name: 'GENRES', covers: ['band.search', 'band.any', 'band.sort', 'band.pick', 'band.play'] },
    { key: 'new', name: 'NEW SONG', covers: ['band.hand', 'band.dice', 'band.hold', 'band.newSong', 'band.another', 'band.seed', 'band.member', 'band.length', 'band.lyric', 'band.undo', 'band.toArrange'] },
    { key: 'mix', name: 'MIX IN', covers: ['band.mixAmount', 'band.mixIn', 'band.undo', 'band.toArrange'] }],
  draw(r, p) { const v = LO.viewOf('band'); if (v === 'new') newSong(r, p); else if (v === 'mix') mixIn(r, p); else genres(r, p); } });
})();
