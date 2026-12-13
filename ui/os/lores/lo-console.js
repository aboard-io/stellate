// STELLATE 88: LO-RES THE CONSOLE (docs/STELLATE88.md 54; HI-RES's strip on `): a card of MORE. What was typed and
// what it said, the line being typed (a tap opens the keyboard), RUN, and the words a finger wants most: HELP, WHERE,
// UNDO, and TAB to complete. The console itself: os/app/console.js.
(function () {
'use strict';
const G = window.S88G, K = window.S88K, V = window.S88V, LO = /** @type {S88LoRes} */ (V.lo), A = window.S88App, C = window.S88C, U = V.U;
const INK = { in: 'g5', out: 'ink', err: 'rec', say: 'select' };
const opts = { get: () => U.console.draft || '', set: (/** @type {string} */ v) => { U.console.draft = v; }, upper: false, allowEmpty: true, max: 500, font: 'small', cmd: 'console.line',
  tip: 'The line: a command, SPL or a word such as help', placeholder: 'help · ls 0 · in section 1' };
const run = (/** @type {string} */ v) => { U.console.draft = ''; C.exec('console.line', { value: v }); };
const draft = () => K.edit && K.edit.id === 'lo.con.field' ? K.edit.value : U.console.draft || '';
LO.add({ key: 'console', name: 'CONSOLE', icon: 'pConsole', tab: 'more', hi: null, tip: 'Type to the machine: commands, SPL and words like help, where, ls 0',
  views: [{ key: 'type', name: 'CONSOLE', covers: ['console.line', 'console.clear', 'phrase.put', 'phrase.move', 'phrase.fugue'] }],
  draw(r, p) {
    const study = A.lesson(), words = study?.words;
    const b = LO.header(r, p, { title: A.macroRecording() || 'CONSOLE', right: study?.hasContext ? 126 : study ? 54 : 0 }), co = U.console, rowY = b.y + b.h - LO.ROW, f = K.flow(b.x, rowY, 2);
    if (study && study.at>=0) LO.btn('lo.con.guide', r.x+r.w-(study.hasContext?126:54), r.y+1, 52, 26,
      { cmd:'console.line', args:{value:'lesson focus'}, label:'GUIDE', icon:null });
    if (study?.hasContext) LO.btn('lo.con.context', r.x + r.w - 72, r.y + 1, 70, 26, { cmd: 'console.line',
      args: { value: study.inContext ? 'lesson prompt' : 'lesson context' }, label: study.inContext ? 'STEP' : 'CONTEXT', icon: null });
    if (co.prefill) { const v = co.prefill; co.prefill = ''; co.draft = v; if (K.edit && K.edit.id === 'lo.con.field') { K.edit.value = v; K.edit.caret = K.edit.anchor = v.length; } } // (show: the notes to edit)
    // the little roll at the top (os/shell/main.js V.consoleRoll), and what to do next as buttons (a link a tap)
    const room = b.h - 2 * (LO.ROW + LO.GAP) - 2 * LO.ROW; // (the words keep two rows: the links take the foot's, then the roll gives way)
    // (or, from TAB until the line is run or the card left, what the word could be: filtered as it is typed, four at a time about the one TAB is on)
    const flt = co.links ? null : A.consoleFilter(draft()), fl = flt ? flt.list : [];
    const links = (co.links || []).slice(0, 5), own = (links.length > 0 || fl.length > 0) && room >= LO.ROW + LO.GAP, LH = own ? LO.ROW + LO.GAP : 0; // (a lesson's five; a list comes four to a page and MORE)
    const pv = A.consolePreview(draft()), RH = pv && (pv.notes.length || pv.ghost.length || pv.sel || pv.error) && V.consoleRoll && room - LH >= 56 ? 56 : 0;
    if (RH) /** @type {NonNullable<typeof V.consoleRoll>} */ (V.consoleRoll)(b.x + 1, b.y + 1, b.w - 2, RH - 4, pv);
    if (links.length) { const ly = own ? rowY - 2 * (LO.ROW + LO.GAP) : rowY, lf = K.flow(b.x, ly, 2), lw = (b.w - 2 * (links.length - 1)) / links.length;
      links.forEach((l, i) => LO.btn('lo.con.link' + i, lf.take(lw), ly, lw, LO.ROW, { cmd: 'console.line', args: { value: l.line }, label: LO.short(l.label, lw - 6), icon: null, tip: ('Run: ' + l.line).slice(0, 80) })); }
    // (what the word could be: a row of its own, four; else TAB and three in the foot's row. A tap fills it in; a long press says what it does, from its docs)
    const matches = (/** @type {number} */ x0, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ n) => { if (!flt) return; const f0 = flt.cur >= n ? flt.cur - n + 1 : 0, lf = K.flow(x0, y, 2), lw = (w - 2 * (n - 1)) / n;
      fl.slice(f0, f0 + n).forEach((it, j) => { const k = f0 + j, v = flt.head + it + (/[=.]$/.test(it) ? '' : ' ');
        LO.btn('lo.con.match' + j, lf.take(lw), y, lw, LO.ROW, { cmd: 'console.line', args: { value: '' }, label: it, icon: null, on: k === flt.cur, keepEdit: true,
          tip: C.get(it) ? A.cmdDoc(it) : 'Fill in ' + it, click: () => { co.draft = v; if (K.edit && K.edit.id === 'lo.con.field') { K.edit.value = v; K.edit.caret = K.edit.anchor = v.length; } } }); }); };
    if (!links.length && fl.length && own) matches(b.x, rowY - 2 * (LO.ROW + LO.GAP), b.w, 4);
    // the words, the latest at the foot
    const hint = A.consoleHint(draft()), lines = words?.length ? words.map(text => ({ text, col: 'ink' })) : co.log.slice(-60).map(e => ({ text: e.s, col: INK[e.k] || 'ink' }));
    if (hint.error) lines.push({ text: '× ' + hint.error, col: 'rec' }); else if (hint.sig) lines.push({ text: hint.sig, col: 'amberDk' });
    const box = { x: b.x, y: b.y + RH, w: b.w, h: b.h - 2 * (LO.ROW + LO.GAP) - RH - LH }, id = words?.length ? 'lo.study' : 'lo.con';
    const s = U.lo.scr[id]; if (s && s.n !== co.n) { s.n = co.n; s.v = 0; s.y = words?.length ? 0 : 1e9; }
    LO.form(id, box, lines.length ? lines : [{ text: 'TYPE A LINE BELOW. TRY help, where OR ls 0', col: 'g5' }]);
    // the line and RUN
    const fy = rowY - LO.ROW - LO.GAP;
    K.textField('lo.con.field', b.x, fy, b.w - 62, LO.ROW, opts);
    LO.btn('lo.con.run', b.x + b.w - 60, fy, 60, LO.ROW, { cmd: 'console.line', args: { value: '' }, label: 'RUN', icon: null, col: 'select', primary: true, tip: 'Run the line: one undo step',
      click: () => { const v = draft(); if (K.edit) K.commitEdit(); run(v); } });
    if (!links.length || own) {
      const w4 = (b.w - 6) / 4, few = fl.length > 0 && !own && !links.length; // (no row of their own: TAB, then three of them)
      LO.btn('lo.con.tab', f.take(w4), rowY, w4, LO.ROW, { cmd: 'console.line', args: { value: '' }, label: 'TAB', icon: null, tip: 'Complete the word being typed',
        click: () => { const v = A.consoleTab(draft()); if (K.edit && K.edit.id === 'lo.con.field') { K.edit.value = v; K.edit.caret = K.edit.anchor = v.length; } co.draft = v; } });
      if (few) { matches(b.x + w4 + 2, rowY, b.w - w4 - 2, 3); return; }
      LO.btn('lo.con.help', f.take(w4), rowY, w4, LO.ROW, { cmd: 'console.line', args: { value: 'help' }, label: 'HELP', icon: null });
      LO.btn('lo.con.where', f.take(w4), rowY, w4, LO.ROW, { cmd: 'console.line', args: { value: 'where' }, label: 'WHERE', icon: null });
      LO.btn('lo.con.clear', f.take(w4), rowY, w4, LO.ROW, { cmd: 'console.clear', label: 'CLEAR', icon: null });
    }
  } });
})();
