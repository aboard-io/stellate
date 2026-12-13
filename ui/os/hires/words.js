// STELLATE 88 system software: the words (docs/STELLATE88.md 21.x "Words"). Words live on the notes: a note's w is the
// syllable it sings ("hal-" goes on into the next note's syllable, "-" carries the vowel on, "_" is a breath, nothing:
// the vowel carried on), its ph its own sounds (ARPAbet, typed in /slashes/), its cl how many ms before the beat its
// consonants start. Notes that start together sing one syllable. A track can sing another's words by time (wordsFrom).
// The song's own pronunciations are song.pron. Here: what the engine says each note sings (asked, kept), the LYRIC
// pop-up, the commands that write words, and what NOTES, VOICE and LO-RES draw them with. Defines S88V.W.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, V = window.S88V, U = V.U, C = window.S88C, O = window.S88Ops, E = window.S88Edits, S = window.S88Schema, Doc = window.S88Doc;
const { W, clamp, localNote, own, sharedOf, LH, allChosen, SRC_SHORT } = /** @type {any} */ (window.S88App).wordsParts; // (os/app/words.js)




 

// ======================================================================= the LYRIC pop-up
// On the notes picked (or the whole pattern), in time order: as you type, how the syllables fall, one a note. WRITE
// (or cmd-Return: the words are a text area, Return a new line) writes them (one undo step). Opened on notes with words, it shows them to retype.
W.openLyric = (/** @type {CommandCtx | null | undefined} */ c0) => {
  const c = c0 || C.ctx(), selIdx = V.notesSel ? V.notesSel(c) : [], idxs = selIdx.length ? selIdx : c.pat.notes.map((_, /** @type {number} */ i) => i);
  if (!idxs.length) { Host.say('No notes to put words on'); return; }
  const groups = W.onsets(c.pat, idxs), lang = W.lang(c.tr), t = c.t, p = c.p, key = c.t + ':' + c.p;
  const lo = G.mode === 'lores';
  /** @type {KitDialog} */ const d = { w: lo ? 320 : 620, icon: 'pVoice', input: { value: W.lineText(c.pat, groups), max: 2000, upper: false, lines: lo ? 1 : 4, tip: 'Type the words' }, // (LO-RES: a line, its keyboard's box one key high)
    text: (selIdx.length ? groups.length + ' NOTES PICKED' : 'THE WHOLE PATTERN, ' + groups.length + ' NOTES') + '. A hyphen holds the vowel on, an underline breathes. Hyphens inside a word split it',
    extraH: lo ? 0 : 86, buttons: [{ label: 'CANCEL', act: () => {} }, { label: 'WRITE', col: 'select', act: () => go() }] };
  Object.defineProperty(d, 'title', { get: () => { const typed = K.edit && K.edit.id === 'dlg.input' ? K.edit.value : d.value, syl = W.split(typed || '', lang); return 'LYRIC · ' + Math.min(syl.length, groups.length) + ' OF ' + groups.length + ' NOTES' + (syl.length > groups.length ? ' · ' + (syl.length - groups.length) + ' LEFT OVER' : ''); } });
  const go = () => {
    const text = d.value || '', c2 = C.ctx();
    if (c2.t + ':' + c2.p !== key) return;
    W.splitNow(text, lang).then((/** @type {{ w: string, unknown?: boolean, word?: string }[]} */ syl) => { C.exec('words.set', { idxs, syl }); Host.say(Math.min(syl.length, groups.length) + ' syllables on the notes'); });
  };
  d.enter = () => { K.commitEdit(); K.dialog = null; go(); K.onEdit(); };
  d.extraDraw = (x, y, w, h, typed) => {
    const syl = W.split(typed || '', lang), q = M.song.tracks[t] && M.song.tracks[t].patterns[p]; if (!q) return;
    G.well(x, y, w, h, 'well');
    let cx = x + 4, row = 0;
    groups.forEach((/** @type {number[]} */ g, /** @type {number} */ k) => {
      const n = q.notes[g[0]]; if (!n) return;
      const y0 = syl[k], txt = y0 ? y0.w : '', lab = (txt || '·') + (y0 && y0.unknown ? '?' : ''), bw = Math.max(34, Math.ceil(Math.max(G.tw(lab, 'small'), G.tw(M.noteName(n.n), 'small'))) + 8);
      if (cx + bw > x + w - 4) { cx = x + 4; row++; }
      if (row > 2) return;
      const yy = y + 4 + row * 27, unk = y0 && y0.unknown, mel = txt === '-', br = txt === '_';
      G.fill(cx, yy, bw, 24, !y0 ? 'well2' : unk ? 'amber' : mel || br ? 'g9' : 'paper');
      K.label('lyr.s' + k, cx + 3, yy + 7, bw - 6, G.fit(lab, bw - 6, 'small'), 'ink', 'small');
      K.label('lyr.n' + k, cx + 3, yy + 18, bw - 6, M.noteName(n.n), 'g4', 'small');
      cx += bw + 3;
    });
    // syllables past the last note: left over, dimmed
    for (let k = groups.length; k < syl.length; ++k) {
      const lab = syl[k].w, bw = Math.max(48, Math.ceil(G.tw(lab, 'small')) + 8);
      if (cx + bw > x + w - 4) { cx = x + 4; row++; }
      if (row > 2) break;
      const yy = y + 4 + row * 27;
      G.frame(cx, yy, bw, 24, 'g6');
      K.label('lyr.s' + k, cx + 3, yy + 7, bw - 6, G.fit(lab, bw - 6, 'small'), 'g9', 'small');
      K.label('lyr.n' + k, cx + 3, yy + 18, bw - 6, 'NO NOTE', 'g6', 'small');
      cx += bw + 3;
    }
    const unk = syl.filter((/** @type {{ w: string, unknown?: boolean, word?: string }} */ y0) => y0.unknown).map((/** @type {{ w: string, unknown?: boolean, word?: string }} */ y0) => y0.word).filter((/** @type {string | undefined} */ v, /** @type {number} */ i, /** @type {(string | undefined)[]} */ a) => v && a.indexOf(v) === i);
    if (unk.length) K.label('lyr.unk', x + 4, y + h - 6, w - 8, G.fit('GUESSED FROM THE LETTERS ' + unk.join(' ').toUpperCase(), w - 8, 'small'), 'amberDk', 'small');
  };
  K.ask(d);
};

// the roll's words. g: {gx, sw, y0, rh, rows, rowOf(n), len, x0, x1 (the grid's edges)}; ms2px for the consonants' edge
/** @param {CommandCtx} c @param {WordsRollGrid} g */
W.rollWords = (c, g) => {
  const we = U.words.edit, q = c.pat, ed = W.editing() && we && we.t === c.t && we.p === c.p ? we : null, bpm = M.song.bpm || 120;
  const per = [2, 1, 0.5, 4 / 3, 2 / 3][c.tr.div == null ? 1 : c.tr.div] || 1, ms2px = (/** @type {number} */ ms) => ms / 1000 * bpm / 15 / per * g.sw;
  const xOf = (/** @type {Note} */ n) => g.gx + (n.s + (n.o || 0) / 100) * g.sw, endOf = (/** @type {Note} */ n) => g.gx + Math.min(n.s + /** @type {number} */ (n.l), q.len) * g.sw;
  const info = /** @type {number} */ (c.tr.wordsFrom) >= 0 ? W.notes(c.t, c.p) : null;
  const labels = W.labels(c), /** @type {{ x: number, y: number, w: number, h?: number }[]} */ drawn = [];
  // a SUB's tag (its handle, at the SUB's corner) is a box on the grid already: a word that would sit across it moves
  // along past it, as past the word before (it was drawn over the tag, each hiding part of the other)
  for (const t of K.hits) if (/^sub\.tag\d+$/.test(t.id || '')) drawn.push({ x: t.x, y: t.y, w: t.w, h: t.h });
  // (with the SUB tool a SUB's whole box is its grip: a word sits across its edge as a label on a picture, and takes
  // the pointer where it is)
  const float = U.roll.tool === 2;
  /** @type {{ x: number, y: number } | null} */ let prev = null; // the last top-line word drawn: where a melisma's line starts
  labels.forEach((/** @type {WordLabel} */ L, /** @type {number} */ k) => {
    const n = q.notes[L.i], r = g.rowOf(n.n); if (r < 0 || r >= g.rows) { if (L.top) prev = null; return; }
    const x = xOf(n) + 1, xe = endOf(n), y = g.y0 + r * g.rh, nxt = labels.slice(k + 1).find((/** @type {WordLabel} */ o) => o.top), room = Math.max(12, (nxt ? xOf(q.notes[nxt.i]) : xe + 40) - x - 3);
    let lx = Math.max(x, g.x0 + 1), ly = y - LH + 2;
    if (ly < g.y0) ly = y + 1; // (the top row: inside the note)
    if (lx > g.x1 - 8 || xe < g.x0) { if (L.top) prev = null; return; } // (out of view)
    for (const d of drawn) if (lx - 5 < d.x + d.w && lx + 20 > d.x && ly < d.y + (d.h || LH) && ly + LH > d.y) lx = d.x + d.w + 6; // (stacked: moved along, past the box before and with room for its consonants' grip)
    if (lx > g.x1 - 16) { if (L.top) prev = null; return; } // (moved along past the grid's edge: out of view)
    const editing = ed && ed.i === L.e;
    if (editing) { const fw = Math.min(Math.max(70, room), g.x1 - lx); K.textField(W.EDIT, lx, ly - 1, fw, LH + 3, Object.assign({}, /** @type {KitEdit} */ (K.edit).o, { font: 'small' })); drawn.push({ x: lx, y: ly, w: fw }); if (L.top) prev = { x: lx + fw, y: ly }; return; }
    const mel = L.top && (!L.txt || L.txt === '-');
    if (mel) { // the vowel carried on: a line from the syllable before, to the note's end
      const from = prev ? prev.x : x, ly2 = prev ? prev.y : ly;
      const xr = Math.min(xe, g.x1); // (the note may run on past the grid's edge: the line stops there)
      if (xr > from) G.fill(from, ly2 + LH - 3, xr - from, 1, 'white');
      // its target: inside the grid, short of the next word's consonant edge, and kept clear of the words drawn (no two
      // targets overlap)
      const rx = Math.max(x, g.x0), re = Math.min(xe, g.x1, nxt ? xOf(q.notes[nxt.i]) - 6 : xe); let rw = re - rx;
      for (const d of drawn) if (rx < d.x + d.w && rx + rw > d.x && ly < d.y + (d.h || LH) && ly + LH > d.y) rw = Math.min(rw, d.x - rx);
      if (rw >= 4) { K.region(rx, ly, rw, LH, { id: 'wd.w' + L.i, cursor: 'beam', float, cmd: 'words.edit', tip: 'Carries the vowel on. Click to type a word here', down: () => C.exec('words.edit', { i: L.e }) }); drawn.push({ x: rx, y: ly, w: rw }); }
      return;
    }
    const s = G.fit(L.txt, Math.min(L.top ? room : Math.max(12, Math.min(room, 60)), g.x1 - lx - 5), 'small'), tw = Math.ceil(G.tw(s, 'small')) + 4, picked = U.words.pick === L.e;
    const x0 = info && info[L.e] && info[L.e].unknown || (!info && false);
    void x0;
    G.fill(lx - 1, ly, tw, LH, picked ? 'amber' : L.top ? 'paper' : 'g12'); G.frame(lx - 1, ly, tw, LH, 'black');
    G.text(lx + 1, ly + LH / 2, s, 'ink', 'small');
    drawn.push({ x: lx - 1, y: ly, w: tw });
    if (L.top) prev = { x: lx - 1 + tw, y: ly };
    K.region(lx - 1, ly, tw, LH, { id: 'wd.w' + L.i, cursor: 'beam', float, cmd: 'words.edit', tip: 'Click to type the word. Space or a hyphen goes on to the next note', down: () => C.exec('words.edit', { i: L.e }) });
    // its consonants' edge: drag it to start them earlier or later (a double click: as they come)
    if (W.sings(c.tr) && lx - 5 >= g.x0) { // (not at the grid's left edge: the keys are there)
      const n2 = q.notes[L.e], hv = K.isHover('wd.lead' + L.e) || K.isDrag('wd.lead' + L.e);
      if (hv || (n2 && n2.cl != null)) G.fill(lx - 4, ly + 1, 2, LH - 2, n2 && n2.cl != null ? 'white' : 'g9');
      K.region(lx - 5, ly, 4, LH, { id: 'wd.lead' + L.e, cursor: 'ew', float, cmd: 'note.lead', tip: 'Drag to start its consonants earlier or later. Double click for as they come',
        down: () => { const x2 = (W.notes(c.t, c.p)[L.e] || {}); /** @type {KitDrag} */ (K.drag).lead0 = n2 && n2.cl != null ? n2.cl : Math.min(x2.stress === 1 ? 200 : 150, x2.onset || 0); },
        move: mx => { const d = /** @type {KitDrag} */ (K.drag); C.exec('note.lead', { i: L.e, value: clamp(Math.round(d.lead0 + (d.x0 - mx) / Math.max(1e-6, ms2px(1))), 0, 400) }, { merge: 'drag:' + d.t0 }); },
        dbl: () => C.exec('note.lead', { i: L.e, value: -1 }) });
    }
  });
  // a lower note being typed into that has no word yet: its field
  if (ed && !labels.some((/** @type {WordLabel} */ L) => L.e === ed.i) && q.notes[ed.i]) { const n = q.notes[ed.i], r = g.rowOf(n.n); if (r >= 0 && r < g.rows) K.textField(W.EDIT, xOf(n) + 1, g.y0 + r * g.rh - LH + 1, 70, LH + 3, Object.assign({}, /** @type {KitEdit} */ (K.edit).o, { font: 'small' })); }
};

let session = 0;
W.editing = () => !!(K.edit && K.edit.id === W.EDIT && U.words.edit);
const chooseAll = (/** @type {KitEdit} */ ed) => window.S88Text.selectAll(ed);
// the field on note i's word (i: the note to write to)
/** @param {number} i @param {number} [sess] */
W.startEdit = (i, sess) => {
  const c = C.ctx(), n = c.pat.notes[i]; if (!n || c.drum) return false;
  U.words.edit = { t: c.t, p: c.p, i, s: sess || ++session }; U.words.pick = i;
  K.startEdit(W.EDIT, { get: () => own(C.ctx(), i), set: (/** @type {string} */ v) => W.put(i, v), upper: false, max: 64, font: 'small', allowEmpty: true, elide: true,
    tip: 'Type the syllable. Space or a hyphen goes on', title: 'WORDS · ' + M.noteName(n.n) + ' STEP ' + (n.s + 1), onKey: wordKey });
  const ke = /** @type {KitEdit} */ (K.edit); // (startEdit made it)
  if (ke.value) chooseAll(ke);
  return true;
};
// the next note (d = 1) or the one before: in time, the same place in its chord, else the top; none: the session ends
const go = (/** @type {number} */ d) => {
  const e = U.words.edit; if (!e) return;
  const c = C.ctx(), gs = W.onsets(c.pat), k = gs.findIndex((/** @type {number[]} */ g) => g.includes(e.i)), rank = k >= 0 ? gs[k].indexOf(e.i) : 0, ng = gs[k + d];
  if (!ng) { K.edit = null; U.words.edit = null; return; }
  const i = rank > 0 && ng[rank] != null ? ng[rank] : rank > 0 ? ng[0] : sharedOf(c, ng);
  W.startEdit(i, e.s);
  const n = c.pat.notes[i], vis = V.rollVis || 16;
  if (n.s < U.roll.xs || n.s >= U.roll.xs + vis) U.roll.xs = Math.max(0, n.s - 1); // (it stays in view)
};
// the keys the field takes before the toolkit's own (kit.js: the field's onKey). A space typed just after a hyphen moved
// on is the same boundary ("hal- le", "love - - me" and "love --me" all type the same)
/** @param {KeyInfo} e @param {KitEdit} ed */
function wordKey(e, ed) {
  if (e.metaKey || e.ctrlKey || e.altKey) return false;
  const k = e.key, all = allChosen(ed), v = ed.value.trim(), i = U.words.edit ? U.words.edit.i : -1, fresh = all || v === '', dashed = !!(U.words.edit && U.words.edit.dashed);
  const keep = (/** @type {string} */ t) => { K.edit = null; if (i >= 0) W.put(i, t); };
  const plain = ed.anchor == null || ed.anchor === ed.caret;
  if (U.words.edit) U.words.edit.dashed = false;
  switch (k) {
    case ' ': if (dashed && fresh) { /** @type {WordEdit} */ (U.words.edit).dashed = false; return true; } keep(v); go(1); return true;
    case '-': keep(fresh || v === '-' || v === '_' ? '-' : v.replace(/-+$/, '') + '-'); go(1); if (U.words.edit) U.words.edit.dashed = true; return true; // (nothing typed yet: the vowel carried on)
    case 'Tab': K.edit = null; go(e.shiftKey ? -1 : 1); return true;
    case 'Enter': keep(v); U.words.edit = null; K.onEdit(); return true;
    case 'Escape': K.edit = null; U.words.edit = null; K.onEdit(); return true;
    case 'ArrowLeft': if (ed.caret === 0 && plain && !all) { keep(v); go(-1); return true; } return false;
    case 'ArrowRight': if (ed.caret === ed.value.length && plain && !all) { keep(v); go(1); return true; } return false;
    default: return false;
  }
}

/** @param {number} x @param {number} y @param {number} w */
W.bar = (x, y, w) => {
  const c = C.ctx(), f = K.flow(x, y, 4);
  K.menuButton('wd.menu', f.take(78), y, 78, 18, { cmd: 'menu.words', label: 'WORDS', icon: 'pVoice', font: 'small', menuW: 220, items: () => W.menuItems(C.ctx()) });
  const i = U.words.pick, n = c.pat.notes[i];
  if (!n || !W.shows(c.tr)) return 82;
  const x0 = W.notes(c.t, c.p)[i] || localNote(n), word = x0.word || '';
  K.button('wd.word', f.take(96), y, 96, 18, { cmd: 'words.edit', args: { i }, label: G.fit((x0.kind === 1 ? '-' : x0.kind === 2 ? '_' : x0.w).toUpperCase(), 84, 'small'), font: 'small', icon: null, tip: 'Click to type this word' });
  const pw = Math.max(60, Math.min(150, w - 470));
  K.elide('wd.ph', f.take(pw), y + 9, pw, x0.ph || '', 'ink', 'small');
  K.elide('wd.src', f.take(70), y + 9, 70, SRC_SHORT[x0.src] || '', x0.unknown ? 'recDk' : 'g4', 'small');
  K.field('wd.cl', f.take(104), y, 104, 18, { cmd: 'note.lead', args: { i }, label: 'EARLY', lw: 42, min: 0, max: 400, step: 5, fmt: K.ms, tip: C.tipOf('note.lead', { i }),
    get: () => { const m = C.ctx().pat.notes[i]; return m && m.cl != null ? m.cl : Math.round(Math.min(x0.stress === 1 ? 200 : 150, x0.onset || 0)); }, set: v => C.exec('note.lead', { i, value: v }) });
  if (word) K.menuButton('wd.say', f.take(84), y, 84, 18, { cmd: 'menu.pron', label: 'SAY IT AS', font: 'small', icon: null, menuW: 240, items: () => W.pronItems(C.ctx(), word, x0) });
  K.button('wd.x', f.take(20), y, 20, 18, { cmd: 'words.pick', args: { i: -1 }, label: '', icon: 'windowClose', tip: 'Close the word editor' });
  return w;
};

})();
