// STELLATE 88 page: COMPOSE (it was BAND: its key, its commands and this file keep the old name). The Stellate band,
// the composer (ui/stellate.js), as two tools over one list of genres (docs/STELLATE88.md 34):
//   NEW SONG   a genre picked, a song made in it at the SEED, playing from the top; ANOTHER makes the next seed's, to
//              audition them one after another. COMPOSE stays (OPEN IN ARRANGE goes there); a double-click on a genre
//              makes its song and goes to ARRANGE, playing.
//   MIX IN     this song pushed toward the genre (MORE LIKE, docs/STELLATE88.md 18) by 25, 50, 75 or 100%, heard at
//              once: playing, the engine takes the new song at the next bar, where it was (replaceSong); stopped, it
//              plays. MIX INs stack, a step each.
// NEW SONG's song: who plays (DRUMS BASS KEYS LEAD), how long (LOOP, SHORT, FULL) and the lyric (docs/STELLATE88.md 28.8).
// UNDO, right there, takes back the last of these (the same way: at the next bar, playing). A line says what changed.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, L = window.S88L, V = window.S88V, U = V.U, C = window.S88C, Doc = window.S88Doc;
const { ROLES, AMOUNTS, aboutOf, select, amount, LENGTHS, bandMembers, bandLength, lastStep, COLS, yearOf, yearText, era, shownOf, names } = window.S88App.bandParts; // (os/app/band.js)
const { GS, genres, genreRec, famCol } = window.S88App.genreParts; // (os/app/genres.js)
V.add({ key: 'band', name: 'COMPOSE', icon: 'pBand', tip: 'Make a song from a genre, or mix a genre into this one', draw });

// a song made: COMPOSE steps aside for ARRANGE: the core's goes there (os/app/band.js); the screen adds LO-RES's tab
{ const go = V.toArrange; window.S88App.toArrange = () => { go(); if (V.lo && U.lo && U.lo.on && V.lo.goTab) V.lo.goTab('arrange'); }; }

// ======================================================================= the page
/** @param {Rect} r */
function draw(r) {
  const list = genres(), band = L.band();
  if (!U.band.genre && list.length) select((M.song.band && M.song.band.genre) || list[0].name);
  const c = V.header(r, 'COMPOSE', 'pBand');
  // (after the title, however wide the title font draws it)
  const tx = r.x + 38 + Math.ceil(G.tw('COMPOSE', 'title')) + 14, sx = r.x + r.w - 6 - 64 - 6 - 200;
  K.label('bd.n', tx, r.y + 13, Math.max(10, sx - tx - 8), band.stub ? 'NEW SONG SETS TEMPO AND KEY ONLY' : (U.band.q && U.band.q.trim() ? shownOf(list).length + ' OF ' : '') + list.length + ' GENRES · ' + GS.famList.length + ' FAMILIES', band.stub ? 'warn' : 'g11', 'small');
  K.textField('bd.search', sx, r.y + 4, 200, 18, { cmd: 'band.search', get: () => U.band.q || '', set: v => C.exec('band.search', { value: v }), allowEmpty: true, placeholder: 'search a genre…', max: 24, tip: C.tipOf('band.search') });
  K.button('bd.dice', r.x + r.w - 6 - 64, r.y + 4, 64, 18, { cmd: 'band.any', label: 'ANY' });
  const pw = 330, mx = c.x + 6, mw = c.w - 12 - pw - 8, my = c.y, mh = c.h - 6;
  genreList(shownOf(list), mx, my, mw, mh);
  panel(c.x + c.w - 6 - pw, c.y, pw, mh);
}
/** @param {GenreRow[]} list @param {number} x @param {number} y @param {number} w @param {number} h */
function genreList(list, x, y, w, h) {
  const B = U.band, col = COLS.find(k => k[0] === B.sort) || COLS[3], key = col[1], dir = B.desc ? -1 : 1;
  /** @type {{ fam?: string, g?: GenreRow, depth?: number }[]} */ const rows = [];
  if (col[0] === 'FAMILY') {
    for (const f of GS.famList) {
      const fam = list.filter(g => g.family === f);
      if (!fam.length) continue; // (a family the search left empty: not shown)
      rows.push({ fam: f });
      const names = new Set(fam.map(g => g.name));
      const roots = fam.filter(g => !g.parent || !names.has(String(g.parent).toUpperCase()));
      const add = (/** @type {GenreRow} */ g, /** @type {number} */ depth) => { rows.push({ g, depth }); fam.filter(k => String(k.parent || '').toUpperCase() === g.name).forEach(k => add(k, depth + 1)); };
      roots.forEach(g => add(g, 0));
    }
    if (dir < 0) rows.reverse();
  } else {
    const val = (/** @type {GenreRow} */ g) => key === 'year' ? yearOf(g) : g[key];
    const sorted = list.slice().sort((a, b) => { const va = val(a), vb = val(b); if (va == null && vb == null) return a.name < b.name ? -1 : 1; if (va == null) return 1; if (vb == null) return -1; return (va < vb ? -1 : va > vb ? 1 : a.name < b.name ? -1 : 1) * dir; });
    /** @type {string | null} */ let last = null;
    for (const g of sorted) { if (key === 'year') { const e = era(yearOf(g)); if (e !== last) { rows.push({ fam: e }); last = e; } } rows.push({ g, depth: 0 }); }
  }
  // the header: a button a column, the sorted one with a pixel arrow
  /** @type {[number, number][]} */ const cx = []; let xx = x; for (const k of COLS) { const cw = Math.floor((w - 14) * k[2]); cx.push([xx, cw]); xx += cw; }
  COLS.forEach((k, i) => {
    const [hx, hw] = cx[i], on = col === k;
    K.button('bd.sort' + i, hx, y, hw - 2, 16, { cmd: 'band.sort', args: { col: k[0] }, label: k[0], font: 'small', col: 'select', on });
    if (on) { const ax = hx + hw - 12, ay = y + 6; for (let r = 0; r < 4; ++r) G.fill(ax + (B.desc ? r : 3 - r), ay + r, 7 - 2 * (B.desc ? r : 3 - r), 1, 'white'); }
  });
  const selRow = rows.findIndex(rw => rw.g && rw.g.name === U.band.genre);
  // a genre picked by name (search, ANY): its row brought into view
  if (B.reveal && selRow >= 0) { const sc = K.scrolls['bd.list'] = K.scrolls['bd.list'] || { v: 0 }, vis = Math.floor((h - 20) / 18); if (selRow < sc.v || selRow >= sc.v + vis) sc.v = Math.max(0, selRow - (vis >> 1)); B.reveal = null; }
  if (!rows.length) K.label('bd.none', x + 8, y + 32, w - 16, 'NO GENRE HAS "' + String(U.band.q || '').toUpperCase().trim() + '" IN IT', 'g5', 'small');
  K.list('bd.list', x, y + 19, w, h - 19, { n: rows.length, rowH: 18, sel: selRow, cmd: 'band.pick', cmds: ['band.pick', 'band.play'],
    draw: (i, lx, yy, ww, hh, hv, sel) => { const rw = rows[i]; if (rw.fam) { G.fill(lx, yy, ww, hh, 'g3'); K.label('bd.lf' + i, lx + 8, yy + hh / 2, ww - 16, rw.fam, 'white', 'small'); return; }
      const gr = /** @type {{ g: GenreRow, depth: number }} */ (rw), g = gr.g, ink = sel ? 'white' : 'ink', dim = sel ? 'white' : 'g5';
      G.fill(lx + 4 + gr.depth * 14, yy + 6, 6, 6, famCol(g.family)); if (gr.depth) G.fill(lx + gr.depth * 14, yy + 9, 6, 1, 'g6');
      K.elide('bd.lg' + i, lx + 14 + gr.depth * 14, yy + hh / 2, cx[0][1] - 20 - gr.depth * 14, g.name, ink);
      K.elide('bd.ly' + i, cx[1][0] + 2, yy + hh / 2, cx[1][1] - 4, yearText(g), dim, 'small');
      K.elide('bd.lp' + i, cx[2][0] + 2, yy + hh / 2, cx[2][1] - 4, String(g.place || '·').toUpperCase(), dim, 'small');
      K.elide('bd.lfm' + i, cx[3][0] + 2, yy + hh / 2, cx[3][1] - 4, g.family || '', dim, 'small');
      K.elide('bd.lb' + i, cx[4][0] + 2, yy + hh / 2, cx[4][1] - 4, String(g.bpm || ''), dim, 'small');
      K.elide('bd.lm' + i, cx[5][0] + 2, yy + hh / 2, cx[5][1] - 4, g.mode || '', dim, 'small'); },
    click: i => { if (rows[i].g) C.exec('band.pick', { name: rows[i].g.name }); }, dbl: i => { if (rows[i].g) C.exec('band.play', { name: rows[i].g.name }); },
    tip: i => rows[i].g ? rows[i].g.name + (yearOf(rows[i].g) != null ? ', ' + yearText(rows[i].g) : '') + (rows[i].g.place ? ', ' + rows[i].g.place : '') + ': click picks, double-click plays a song' : /** @type {string} */ (rows[i].fam) });
}

// ======================================================================= the genre, NEW SONG, MIX IN, UNDO
/** @param {number} x @param {number} y @param {number} w @param {number} h */
function panel(x, y, w, h) {
  const name = U.band.genre, rec = name ? genreRec(name) : null, g = name ? GS.byName.get(name) : null;
  const r = K.panel(x, y, w, h, name || 'PICK A GENRE', { col: g ? famCol(g.family) + (G.C[famCol(g.family) + 'd'] ? 'd' : '') : 'g3', icon: 'star' });
  let yy = r.y;
  const game = rec?.score && U.band.dice;
  if (!rec) K.label('bd.none', r.x, yy + 10, r.w, 'Pick a genre in the list.', 'g4');
  else if (rec.study) {
    K.elide('bd.title', r.x, yy + 6, r.w, rec.title || name || '', 'ink');
    K.elide('bd.author', r.x, yy + 21, r.w, rec.author + ' · ' + rec.year + ' edition', 'g4', 'small');
    K.elide('bd.meta', r.x, yy + 36, r.w, L.band().pulse(rec.meter).name + ' · ' + aboutOf(rec) + ' · ' + rec.instrument, 'ink', 'small');
    yy += 54;
    for (const text of [rec.listen, rec.returnCue]) {
      for (const line of G.wrap(text || '', r.w, 'small')) {
        K.label('bd.cue' + yy, r.x, yy + 5, r.w, line, 'g4', 'small'); yy += 11;
      }
      yy += 6;
    }
  } else if (game) {
    K.label('bd.source', r.x, yy + 6, r.w, '1793 · WALTZ · 3/8 · CONCERT GRAND', 'ink', 'small');
    K.label('bd.attr', r.x, yy + 22, r.w, 'Attributed to Mozart · Simrock edition', 'g4', 'small');
    K.label('bd.order', r.x, yy + 40, r.w, 'A returns with a new ending, then B.', 'g4', 'small');
    yy += 53;
  } else {
    // what helps decide: where it is from, its tempo, key and scale, who plays
    K.elide('bd.fam', r.x, yy + 5, r.w, (g && g.family || '') + (!rec.tradition && rec.parent ? ' · FROM ' + String(rec.parent).toUpperCase() : '') + (g && yearOf(g) != null ? ' · ' + yearText(g) : '') + (g && g.place ? ' · ' + String(g.place).toUpperCase() : ''), 'g4', 'small');
    K.label('bd.meta', r.x, yy + 19, r.w, aboutOf(rec), 'ink');
    const cast = window.S88App.band.lineup(rec), members = bandMembers();
    yy += 31;
    K.section(r.x, yy, r.w, 'PLAYERS'); yy += 12;
    const cw = Math.floor((r.w - 6) / 2);
    cast.players.forEach(({ name, sound, role }, i) => {
      const x = r.x + (i % 2) * (cw + 6), y = yy + 7 + Math.floor(i / 2) * 15;
      const on = members[role], badge = i < 4 ? name : name + ' / ' + ROLES[role];
      G.fill(x, y - 4, 3, 8, on ? 't' + role : 'g9');
      K.elide('bd.player' + i, x + 7, y, cw - 7, badge + '   ' + sound, on ? 'ink' : 'g7', 'small');
    });
    yy += Math.ceil(cast.players.length / 2) * 15 + 5;
    if (cast.notice) { K.elide('bd.notice', r.x, yy + 5, r.w, cast.notice, 'g4', 'small'); yy += 13; }
  }
  if (rec?.references) {
    const refs = rec.references, width = (r.w + 4) / refs.length;
    refs.forEach((target, i) => K.button('bd.reference' + i, r.x + i * width, yy, width - 4, 20,
      { cmd: 'band.pick', args: { name: target }, icon: 'link', label: (refs.length === 1 ? 'STUDY · ' : '') + target, font: 'small' }));
    yy += 26;
  }
  if (rec?.score) {
    K.button('bd.diceGame', r.x, yy, r.w, 20, { cmd: 'band.dice', icon: 'dice', label: '1793 DICE GAME', on: !!game });
    yy += 26;
  }
  // NEW SONG: the seed, ANOTHER (the next seed's), the song
  K.section(r.x, yy, r.w, rec?.study ? 'PLAY THIS SCORE' : 'A NEW SONG IN THIS GENRE'); yy += 12;
  K.field('bd.seed', r.x, yy, 116, 22, { cmd: 'band.seed', label: 'SEED', get: () => U.band.seed, set: v => C.exec('band.seed', { value: v }), min: 1, max: 9999, def: 1, tip: C.tipOf('band.seed') });
  K.button('bd.another', r.x + 122, yy, r.w - 122, 22, { cmd: 'band.another', icon: 'dice', label: rec?.study ? 'ANOTHER TAKE' : 'ANOTHER' });
  yy += 28;
  // who plays, how long, what the singer sings
  if (game) {
    for (const part of [0, 1]) {
      const held = U.band.hold?.part === part;
      K.button('bd.keep' + part, r.x + part * (r.w + 4) / 2, yy, (r.w - 4) / 2, 22, { cmd: 'band.hold', args: { part }, on: held,
        label: 'KEEP ' + (part ? 'B' : 'A') + (held ? ' ' + U.band.hold?.seed : ''), icon: 'link' });
    }
    yy += 28;
  } else if (!rec?.study) {
    const mw = Math.floor((r.w - 4) * 0.56 / 4), lx = r.x + mw * 4 + 4, lw = (r.x + r.w - lx) / 3;
    ROLES.forEach((role, m) => K.button('bd.mem' + m, r.x + m * mw, yy, mw - 2, 18, { cmd: 'band.member', args: { m }, label: role, font: 'small', col: 'select', on: !!bandMembers()[m] }));
    LENGTHS.forEach((L, i) => K.button('bd.len' + i, lx + i * lw, yy, lw - (i < 2 ? 2 : 0), 18, { cmd: 'band.length', args: { value: L }, label: L, font: 'small', col: 'select', on: bandLength() === L }));
    yy += 22;
    K.textField('bd.lyric', r.x, yy, r.w, 18, { cmd: 'band.lyric', get: () => U.band.lyric || '', set: v => C.exec('band.lyric', { value: v }), upper: false, allowEmpty: true, max: 240, elide: true, placeholder: 'lyric (empty: the style\'s words)', tip: C.tipOf('band.lyric'), font: 'ui' });
    yy += 24;
  }
  K.button('bd.new', r.x, yy, r.w, 30, { cmd: 'band.newSong', args: { genre: name }, icon: 'play', label: rec?.study ? 'PLAY ' + name : game ? 'ROLL THE DICE' : name ? 'NEW ' + name + ' SONG' : 'NEW SONG', primary: true, font: 'head', iconSize: 12 });
  yy += 40;
  if (rec?.hands) {
    const half = (r.w - 4) / 2;
    for (const staff of [1, 0]) K.button('bd.hand' + staff, r.x + (1 - staff) * (half + 4), yy, half, 22,
      { cmd: 'band.hand', args: { staff }, icon: 'play', label: staff ? 'LEFT ALONE' : 'RIGHT ALONE' });
    yy += 29;
  }
  // MIX IN: how far, then this song pushed toward the genre
  if (!rec?.study) {
    K.section(r.x, yy, r.w, 'MIX IT INTO THIS SONG'); yy += 12;
    const cs = K.cols(r.x, r.w, AMOUNTS.map(() => '1fr'), 4);
    AMOUNTS.forEach((v, i) => K.button('bd.amt' + i, cs[i][0], yy, cs[i][1], 22, { cmd: 'band.mixAmount', args: { value: v }, label: v + '%', col: 'select', on: amount() === v }));
    yy += 28;
    K.button('bd.mix', r.x, yy, r.w, 30, { cmd: 'band.mixIn', args: { genre: name }, icon: 'star', label: name ? 'MIX IN ' + name + ' ' + amount() + '%' : 'MIX IN', primary: true, font: 'head', iconSize: 12 });
    yy += 40;
  }
  // UNDO, big; ARRANGE
  const st = lastStep();
  K.button('bd.undo', r.x, yy, r.w, 30, { cmd: 'band.undo', icon: 'undo', label: st ? 'UNDO ' + st : 'UNDO', font: 'head', iconSize: 12 });
  yy += 36;
  K.button('bd.arrange', r.x, yy, r.w, 22, { cmd: 'band.toArrange', icon: 'pSong', label: 'OPEN IN ARRANGE' });
  yy += 30;
  // what changed, in a line or three
  const bh = Math.max(24, Math.min(46, r.y + r.h - yy));
  G.well(r.x, yy, r.w, bh, 'well');
  const said = U.band.said || (rec?.study ? 'Choose another take to change the performance.' : 'Pick a genre, then NEW SONG or MIX IN.'), lines = G.wrap(said, r.w - 12, 'small').slice(0, Math.max(1, Math.floor((bh - 6) / 10)));
  lines.forEach((s, i) => K.elide('bd.said' + i, r.x + 6, yy + 8 + i * 10, r.w - 12, s, U.band.said ? 'lcdText' : 'g6', 'small'));
}


 // (CHANNEL: a song made, nothing else touched) // (tools and tests: the song made, nothing played)
 // (LO-RES's COMPOSE shows them too)
})();
