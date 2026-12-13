// The text editor every field shares (ui/os/toolkit/text.js, K.textField, K.textArea, LO-RES's keyboard): Paul's "when you
// give me a text area for the lyrics make sure I can actually edit": a click at a character, a drag, shift and option
// and cmd with the arrows, cmd-A then typing, cut, copy and paste with the system's clipboard (stubbed here), undo in
// the field a word at a time, lines, no command while a field is open, and one undo step of the song at the end.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U, G } = H, C = window.S88C, TX = window.S88Text;
  const T = {};
  const closeAll = () => { K.menu = null; K.dialog = null; K.edit = null; K.drag = null; };
  const cmd = { metaKey: true }, opt = { altKey: true }, sh = { shiftKey: true };
  const gap = () => H.wait(600); // (gestures apart: not a double click)
  // where a character of the lyric area sits (its first line): the text starts 5 px in, 3 px down, 13 px a line
  const at = (h, i, line = 0, v = K.edit ? K.edit.value : '') => [h.x + 5 + G.tw(v.slice(0, i), 'ui') + 1, h.y + 3 + line * 13 + 6];

  T['text: the model: words, lines, what a field takes'] = () => {
    const v = 'don\'t stop, the river';
    assert.strictEqual(TX.wordRight(v, 0), 5, 'option-right: past "don\'t"');
    assert.strictEqual(TX.wordLeft(v, v.length), 16, 'option-left: back to "river"');
    assert.deepStrictEqual(TX.wordAt(v, 8), [6, 10], 'a double click takes "stop"');
    assert.strictEqual(TX.clean('a\tb😀日本c\r\nd', { upper: false }), 'a bc d', 'one line: a tab a space, what the fonts lack dropped, a line break a space');
    assert.strictEqual(TX.clean('é\nx', { upper: false, multi: true }), 'é\nx', 'an accent composed, a line break kept in an area');
    assert.strictEqual(TX.clean('abc', {}), 'ABC', 'a field of capitals');
    const L = TX.layout('aaa bbb ccc\ndd', 7 * 5, () => 7, true);
    assert.deepStrictEqual(L.map(l => [l.s, l.e]), [[0, 4], [4, 8], [8, 11], [12, 14]], 'wrapped at the spaces, broken at the line break: ' + JSON.stringify(L));
    const code = '  left = right + left + right\nend', cw = () => 7;
    const rows = TX.layout(code, 14 * 7, cw, true, true);
    assert(rows.length >= 4 && rows[0].indent === 0 && rows.at(-1).indent === 0);
    for (const row of rows.slice(1, -1)) {
      assert.strictEqual(row.indent, 28);
      assert.strictEqual(TX.hitLine(code, row, 8, cw), row.s);
      assert(TX.xOf(code, row, row.end, cw) <= 98);
      for (let i = row.s; i <= row.end; ++i)
        assert.strictEqual(TX.hitLine(code, row, TX.xOf(code, row, i, cw), cw), i);
    }
  };

  T['text: a text area by the mouse and the keys (the LYRIC pop-up): click, drag, shift, option, cmd, clipboard, undo, lines'] = async () => {
    closeAll(); if (V.playing()) { M.stop(); await H.tick(2); } U.transport = window.S88Transport.initial();
    const t = M.song.tracks.findIndex(x => x.mode !== 3 && x.patterns[x.cur] && x.patterns[x.cur].notes.length > 2); assert(t >= 0, 'a track with notes'); V.selectTrack(t); H.page('notes');
    const notes = () => JSON.stringify(V.pattern().notes), before = notes();
    C.exec('words.open'); H.frames(1); assert(K.dialog && K.edit && K.edit.id === 'dlg.input', 'the LYRIC pop-up, typing');
    let h = H.hit('dlg.input'); assert(h && h.multi && K.edit.multi, 'its words: a text area');
    H.key('a', cmd); H.type('hello world river'); const orig = 'hello world river'; H.frames(1); h = H.hit('dlg.input');
    // a click at a character: the caret there (the font's own advances)
    gap(); H.click(...at(h, 3, 0, orig)); assert(K.edit && K.edit.id === 'dlg.input', 'still typing');
    assert.strictEqual(K.edit.caret, 3, 'the caret at the third character');
    assert(H.calls.some(c => c[0] === 'keyFocus' && c[1] === true), 'the plugin is told to take the keyboard');
    H.type('X'); assert.strictEqual(K.edit.value, 'helXlo world river', 'typed at the caret');
    H.key('z', cmd); assert.strictEqual(K.edit.value, orig, 'cmd-Z in the field');
    H.key('z', Object.assign({ shiftKey: true }, cmd)); assert.strictEqual(K.edit.value, 'helXlo world river', 'shift-cmd-Z');
    H.key('z', cmd);
    // a drag selects
    gap(); H.drag(...at(h, 0), ...at(h, 5)); assert.strictEqual(K.edit && TX.selected(K.edit), 'hello', 'a drag selected "hello": ' + (K.edit && TX.selected(K.edit)));
    // shift and the arrows extend; an arrow alone ends the selection at its side
    H.key('ArrowRight'); assert.strictEqual(K.edit.caret, 5); assert(!TX.hasSel(K.edit), 'right: the selection ends at its end');
    H.key('ArrowRight', sh); H.key('ArrowRight', sh); H.key('ArrowRight', sh); assert.strictEqual(TX.selected(K.edit), ' wo', 'shift-right three times');
    H.key('ArrowLeft', sh); assert.strictEqual(TX.selected(K.edit), ' w', 'shift-left: one less');
    // option: a word at a time; cmd: the line's ends
    H.key('ArrowLeft', cmd); assert.strictEqual(K.edit.caret, 0, 'cmd-left: the line\'s start');
    H.key('ArrowRight', opt); assert.strictEqual(K.edit.caret, 5, 'option-right: past "hello"');
    H.key('ArrowRight', opt); assert.strictEqual(K.edit.caret, 11, 'option-right: past "world"');
    H.key('ArrowLeft', opt); assert.strictEqual(K.edit.caret, 6, 'option-left: the start of "world"');
    H.key('ArrowRight', Object.assign({ shiftKey: true }, opt)); assert.strictEqual(TX.selected(K.edit), 'world', 'shift-option-right selects the word');
    H.key('Backspace', opt); assert.strictEqual(K.edit.value, 'hello  river', 'option-delete deletes the selection');
    H.key('ArrowRight', cmd); H.key('Backspace', opt); assert.strictEqual(K.edit.value, 'hello  ', 'option-delete: the word before the caret');
    H.key('Home'); H.key('Delete'); assert.strictEqual(K.edit.value, 'ello  ', 'forward delete');
    // a double click takes a word, a triple click the line
    gap(); const v1 = K.edit.value; H.frames(1); const [wx, wy] = at(h, 2, 0, v1); H.down(wx, wy); H.up(wx, wy); H.down(wx, wy); H.up(wx, wy); H.frames(1);
    assert.strictEqual(TX.selected(K.edit), 'ello', 'a double click: the word'); H.down(wx, wy); H.up(wx, wy); H.frames(1);
    assert.strictEqual(TX.selected(K.edit), v1, 'a triple click: the line');
    // cmd-A, then typing replaces it all
    gap(); H.key('a', cmd); assert.strictEqual(TX.selected(K.edit), K.edit.value, 'cmd-A selects all'); H.type('abc def'); assert.strictEqual(K.edit.value, 'abc def', 'typing replaced the selection');
    // the clipboard (the system's, stubbed): copy, cut, paste; a paste drops what the fonts cannot draw
    let sys = '';
    const was = K.clip.sys; K.clip.sys = { write: s => { sys = s; return Promise.resolve(); }, read: () => Promise.resolve(sys) };
    try {
      H.key('ArrowLeft', opt); H.key('ArrowRight', Object.assign({ shiftKey: true }, opt)); H.key('c', cmd); assert.strictEqual(sys, 'def', 'cmd-C copied the word');
      H.key('a', cmd); H.key('x', cmd); assert.strictEqual(sys, 'abc def', 'cmd-X cut all'); assert.strictEqual(K.edit.value, '', 'and left nothing');
      H.key('v', cmd); await H.tick(3); assert.strictEqual(K.edit.value, 'abc def', 'cmd-V pasted it back');
      sys = ' 日本 \t' + 'café 😀'; H.key('v', cmd); await H.tick(3); assert.strictEqual(K.edit.value, 'abc def   café ', 'the paste dropped what the fonts lack: ' + JSON.stringify(K.edit.value));
      K.clip.sys = { write: () => Promise.reject(new Error('no')), read: () => Promise.reject(new Error('denied')) }; // (a browser that says no)
      H.key('a', cmd); H.key('c', cmd); H.key('ArrowRight'); H.key('v', cmd); await H.tick(3); assert.strictEqual(K.edit.value, 'abc def   café abc def   café ', 'a read refused: the machine\'s own copy');
    } finally { K.clip.sys = was; }
    // undo in the field, a word at a time
    H.key('a', cmd); H.key('Backspace'); H.type('one two'); assert.strictEqual(K.edit.value, 'one two');
    H.key('z', cmd); assert.strictEqual(K.edit.value, 'one', 'cmd-Z undid the last word');
    H.key('z', cmd); assert.strictEqual(K.edit.value, '', 'and the one before');
    H.key('z', Object.assign({ shiftKey: true }, cmd)); H.key('z', Object.assign({ shiftKey: true }, cmd)); assert.strictEqual(K.edit.value, 'one two', 'shift-cmd-Z redid both');
    // lines: Return is a new line; cmd-up and cmd-down the text's ends; up and down keep the column
    const L7 = ['line one', 'line two', 'line three', 'line four', 'line five', 'line six', 'line seven'], upTo = k => L7.slice(0, k).join('\n').length + (k ? 1 : 0);
    H.key('a', cmd); L7.forEach((s, i) => { if (i) H.key('Enter'); H.type(s); });
    assert(K.edit, 'Return in an area: still typing'); assert.strictEqual(K.edit.value, L7.join('\n'));
    H.key('ArrowUp', cmd); assert.strictEqual(K.edit.caret, 0, 'cmd-up: the start');
    H.key('ArrowDown', cmd); assert.strictEqual(K.edit.caret, K.edit.value.length, 'cmd-down: the end');
    H.key('ArrowLeft', cmd); H.key('ArrowRight'); H.key('ArrowRight'); H.key('ArrowUp'); assert.strictEqual(K.edit.caret, upTo(5) + 2, 'up: the line above, the same column');
    H.key('ArrowRight', cmd); assert.strictEqual(K.edit.caret, upTo(6) - 1, 'cmd-right: that line\'s end');
    // the area shows five lines: the caret's line is in view, and the scroll bar is there
    H.key('ArrowDown', cmd); H.frames(1); h = H.hit('dlg.input'); assert(K.bars.some(b => b.id === 'dlg.input.bar'), 'seven lines in five: a scroll bar');
    assert(H.texts.some(x => x.s === 'line seven'), 'the caret\'s line is drawn'); assert(!H.texts.some(x => x.s === 'line one'), 'the first line scrolled away');
    H.frames(1); const [lx, ly] = [h.x + 5 + G.tw('line', 'ui') + 1, h.y + 3 + 13 + 6]; gap(); H.click(lx, ly); assert.strictEqual(K.edit.caret, upTo(3) + 'line'.length, 'a click on the second line shown (line four)');
    // no command runs while the area is open: the space bar is a space, the letters letters
    const ran = C.ran.length, sent = H.calls.length;
    H.key(' '); H.type('q'); H.key('Delete'); H.key('s', cmd); H.key('d', cmd); H.key('Escape', {}); // (Escape cancels: reopen below)
    assert.strictEqual(C.ran.length, ran, 'no command ran: ' + C.ran.slice(ran).map(x => x.id).join(' '));
    assert(!H.calls.slice(sent).some(c => c[0] === 'play' || /note/i.test(c[0])), 'the keys played nothing: ' + H.calls.slice(sent).map(c => c[0]).join(' '));
    assert(!V.playing(), 'space did not start the song'); assert(!K.edit && K.dialog, 'Escape cancelled the typing'); assert.strictEqual(notes(), before, 'and kept nothing');
    // a click away keeps the typing (the pop-up stays)
    H.frames(1); h = H.hit('dlg.input'); gap(); H.click(h.x + 6, h.y + 8); assert(K.edit, 'a click opened it again'); H.key('ArrowDown', cmd); H.type(' sea'); H.frames(1); gap(); H.click(h.x + h.w / 2, h.y - 12);
    assert(!K.edit && K.dialog, 'a click away'); assert(/sea$/.test(K.dialog.value), 'kept: ' + K.dialog.value);
    // what is written: one undo step of the song (cmd-Return in an area is OK)
    H.frames(1); h = H.hit('dlg.input'); gap(); H.click(h.x + 6, h.y + 8); H.key('a', cmd); H.type('kyrie'); H.key('Enter'); H.type('eleison'); const ran0 = C.ran.length; H.key('Enter', cmd);
    await H.until(() => C.ran.slice(ran0).some(x => x.id === 'words.set')); H.frames(1); // (this test's write: an earlier test's words.set is in C.ran too)
    assert(!K.edit && !K.dialog, 'cmd-Return wrote it'); assert.notStrictEqual(notes(), before, 'the words are on the notes');
    assert(H.calls.some(c => c[0] === 'keyFocus' && c[1] === false), 'the plugin is told the keys are its again');
    V.undo(); assert.strictEqual(notes(), before, 'one undo: the whole edit');
    closeAll();
  };

  T['text: a field: overflow scrolls to the caret, a drag past its edge scrolls back, Tab to the next field, Return keeps it'] = () => {
    closeAll(); H.page('notes');
    const p = V.pattern(); C.exec('pattern.name', { value: 'ABCDEFGHIJ' }); H.frames(1);
    const h = H.hit('pat.name'); H.click(h.x + 6, h.y + h.h / 2); assert(K.edit && K.edit.id === 'pat.name', 'open');
    H.key('ArrowDown'); H.frames(1); const sc = K.scrolls['pat.name:text']; assert.strictEqual(K.edit.caret, 10, 'down in a field: the end');
    assert(sc.x > 0, 'the field scrolled to show the caret at its end: ' + sc.x);
    assert(H.texts.some(x => /J$/.test(x.s)), 'the last letter is drawn');
    // a drag from the end out past the left edge: it scrolls back, the selection follows to the start
    H.frames(1); H.down(h.x + h.w - 6, h.y + h.h / 2); H.move(h.x - 30, h.y + h.h / 2); for (let i = 0; i < 12; ++i) H.frames(1); H.up(h.x - 30, h.y + h.h / 2); H.frames(1);
    assert.strictEqual(sc.x, 0, 'scrolled back'); assert.strictEqual(K.edit.caret, 0, 'the selection reached the start'); assert(TX.selected(K.edit).length >= 8, 'selected: ' + TX.selected(K.edit));
    // Tab: the next field (the song's name), all of it selected; the pattern's name kept as it was
    H.key('Tab'); assert(K.edit && K.edit.id !== 'pat.name', 'Tab went on to ' + (K.edit && K.edit.id)); assert.strictEqual(TX.selected(K.edit), K.edit.value, 'all of it selected');
    H.key('Tab', sh); assert(K.edit && K.edit.id === 'pat.name', 'shift-Tab came back');
    H.key('a', cmd); H.type('RIFF'); H.key('Enter'); assert(!K.edit, 'Return keeps a field'); assert.strictEqual(V.pattern().name, 'RIFF'); V.undo(); assert.strictEqual(V.pattern().name, 'ABCDEFGHIJ'); void p;
    closeAll();
  };

  T['text: a dead key or an input method types through K.typeText (the browser\'s textarea, SDL\'s text input)'] = () => {
    closeAll(); H.page('notes'); H.clickId('pat.name'); H.key('a', cmd); H.key('Backspace');
    K.typeText('é'); K.typeText('日'); K.typeText('x'); assert.strictEqual(K.edit.value, 'ÉX', 'an accent typed (a capital in a field of capitals), what the font lacks dropped');
    K.cancelEdit();
  };

  // LO-RES: a finger. A tap opens the keyboard (the caret at the end), a long press puts the caret under the finger, a
  // tap in the keyboard's own field too; the caret bar, SELECT ALL, CUT, COPY, PASTE; every key finger-sized
  T['text: lo-res: a finger places the caret, the editing row, the clipboard'] = async () => {
    const touch = { pointerType: 'touch', pointerId: 2, isPrimary: true };
    const tap = (x, y) => { H.frames(1); H.down(x, y, touch); H.up(x, y, touch); H.frames(1); };
    const tapId = id => { H.frames(1); const h = H.hit(id); assert(h, 'no ' + id + ' in ' + K.hits.map(q => q.id).slice(-40).join(' ')); tap(...H.center(h)); return h; };
    closeAll(); C.exec('view.lores', { on: 1 }); H.frames(2);
    const was = K.clip.sys; let sys = ''; K.clip.sys = { write: s => { sys = s; }, read: () => Promise.resolve(sys) };
    try {
      C.exec('song.name', { value: 'RIVERSIDE' }); H.frames(1);
      U.lo.card = ''; tapId('lo.tab.more'); tapId('lo.more.setup'); H.frames(1); // (from MORE's cards: a walk before may have left a card open)
      U.lo.scr = {}; H.frames(1); const nameField = () => K.hits.find(h => h.kind === 'text' && h.cmd === 'song.name'), f = nameField(); assert(f, 'the song\'s name, a field: ' + K.hits.filter(h => h.kind === 'text').map(h => h.id));
      tap(...H.center(f)); assert(K.edit, 'a tap opened the keyboard'); assert.strictEqual(K.edit.caret, 9, 'the caret at the end');
      for (const id of ['lo.kb.left', 'lo.kb.right', 'lo.kb.all', 'lo.kb.cut', 'lo.kb.copy', 'lo.kb.paste', 'lo.kb.field']) { const h = H.hit(id); assert(h, id); assert(Math.min(h.w, h.h) >= V.lo.MIN, id + ' is finger-sized: ' + h.w + 'x' + h.h); }
      assert(![...K.lint.keys()].some(k => /lo\.kb/.test(k)), 'no lint on the keyboard: ' + [...K.lint.keys()].filter(k => /lo\.kb/.test(k)));
      // a tap in the big field: the caret at the letter tapped (Silkscreen 16's advances)
      const kf = H.hit('lo.kb.field'); tap(kf.x + 5 + G.tw('RIV', 'title') + 1, kf.y + kf.h / 2); assert.strictEqual(K.edit.caret, 3, 'the caret after RIV');
      tapId('lo.kb.left'); assert.strictEqual(K.edit.caret, 2, '◀'); tapId('lo.kb.right'); tapId('lo.kb.right'); assert.strictEqual(K.edit.caret, 4, '▶ ▶');
      tapId('lo.kb.del'); assert.strictEqual(K.edit.value, 'RIVRSIDE', 'DEL at the caret');
      tapId('lo.kb.all'); assert.strictEqual(TX.selected(K.edit), 'RIVRSIDE', 'SELECT ALL');
      tapId('lo.kb.copy'); assert.strictEqual(sys, 'RIVRSIDE', 'COPY');
      tapId('lo.kb.cut'); assert.strictEqual(K.edit.value, '', 'CUT');
      tapId('lo.kb.paste'); await H.tick(3); H.frames(1); assert.strictEqual(K.edit.value, 'RIVRSIDE', 'PASTE');
      tapId('lo.kb.ok'); assert(!K.edit); assert.strictEqual(M.song.name, 'RIVRSIDE');
      // a long press in the page's field: the caret under the finger, no card
      H.frames(1); const f2 = nameField(), px = f2.x + 5 + G.tw('RI', 'small') + 1, py = f2.y + f2.h / 2;
      H.down(px, py, touch); for (let i = 0; i < 18; ++i) H.frames(1); H.up(px, py, touch); H.frames(1);
      assert(K.edit, 'the press opened it'); assert.strictEqual(K.edit.caret, 2, 'the long press put the caret after RI'); assert(!U.lo.tip, 'no card');
      tapId('lo.kb.cancel'); assert(!K.edit, 'CANCEL');
      // the words: the LYRIC pop-up on LO-RES, a text area: its keyboard's field the same editor, OK writes them
      const t = M.song.tracks.findIndex(x => x.mode !== 3 && x.patterns[x.cur] && x.patterns[x.cur].notes.length > 2); V.selectTrack(t);
      const notes = () => JSON.stringify(V.pattern().notes), before = notes();
      C.exec('words.open'); H.frames(2); assert(K.dialog && K.edit, 'the LYRIC pop-up: its keyboard (one line on LO-RES, s88-words2)');
      tapId('lo.kb.all'); tapId('lo.kb.1.0'); tapId('lo.kb.space'); H.type('sea'); assert.strictEqual(K.edit.value, 'q sea', 'typed: ' + K.edit.value);
      tapId('lo.kb.ok'); await H.until(() => notes() !== before); H.frames(1); assert(!K.dialog && !K.edit, 'OK wrote them'); V.undo(); assert.strictEqual(notes(), before);
    } finally { K.clip.sys = was; closeAll(); C.exec('view.lores', { on: 0 }); H.frames(2); }
  };
  return T;
};
