// THE WORDS UNDER THE NOTES (docs/DAW.md): a line of its own in the note editor, under the notes and on the same steps, as words
// stand under a stave. A press on it types there: a space or a hyphen goes on to the next note. What is typed is on the note, so the
// lyrics editor (ui/daw-lyrics.js) shows the same. Defines window.S88DawWords: a function of the page's helpers (g) that gives the
// line for one open pattern.
(function () {
'use strict';
const msg = window.S88L10n.t;
const M = window.S88, A = window.S88App, P = window.S88Plain, { h, icon } = P, W = A.W;
let session = null, sessions = 0;
/** the line of the pattern in front; and the note that typing starts on when that line has been made */
let front = null, wanted = -1;
window.S88DawWords = g => {
// (said here and not as the file runs: a name that a file puts on the app as it runs has the file loaded when the app is made)
W.editing = () => !!session;
W.startEdit = i => {
  if (front?.el.isConnected) return front.type(i);
  wanted = i; g.U.tab = 'notes'; g.U.shut = false; g.paint();
  return true;
};

/** ctx: what the note editor lends: t, pi, tr, pat(), x(step), sw(), roll, KW, run, sel(), redraw(), row(note) brings a pitch into view */
return ctx => {
  const { t, pi, tr, pat, x, run } = ctx;
  if (!W.shows(tr)) return null;
  const touch = matchMedia('(pointer: coarse)').matches, H = touch ? 45 : 36, size = touch ? 14 : 12;
  const follows = (tr.voiceOf ?? -1) >= 0, at = n => n.s + (n.o || 0) / 100;
  const el = h('div', { class: 'new', 'data-k': 'words', role: 'group', 'aria-label': msg('voice-words-under') }, h('canvas'));
  /** one for each onset, a chord's on its top note */
  const labels = () => W.labels({ s: M.song, t, p: pi, tr: M.song.tracks[t], pat: pat() }).filter(l => l.top);

  // ---- drawing
  const vowelOf = () => (M.vowelAt ? M.vowelAt(M.song, t, ctx.k) : 'WORDS');
  /** @param {CanvasRenderingContext2D} c @param {boolean} [on] @param {number} [sz] */
  const font = (c, on, sz = size) => { c.font = (on ? '700 ' : '600 ') + sz + 'px "Avenir Next", system-ui, sans-serif'; c.textBaseline = 'middle'; };
  /** @param {CanvasRenderingContext2D} c @param {number} wide */
  const draw = (c, wide) => {
    const list = labels(), ns = pat().notes, on = new Set(ctx.sel()), vowel = vowelOf(), sungText = vowel !== 'WORDS' ? (M.VOWEL_TEXT?.[vowel] || vowel) : '';
    c.fillStyle = '#fff'; c.fillRect(0, 0, wide, H); c.fillStyle = '#c3c9c9'; c.fillRect(0, 0, wide, 1);
    if (!sungText && !list.some(l => l.txt)) {
      if (list.length) { font(c); c.fillStyle = '#555a60'; c.fillText(msg('voice-press-for-words'), x(at(ns[list[0].i])) + 3, H / 2); }
      return;
    }
    if (sungText) {
      const hasWords = list.some(l => l.txt && l.txt !== '-');
      let started = false, afterBreath = false;
      /** @type {[number, number]} */
      const ends = [-1, -1];
      list.forEach((l, j) => {
        const nextItem = list[j + 1];
        const n = ns[l.i], X = x(at(n)) + 3, next = nextItem ? x(at(ns[nextItem.i])) : wide, chosen = l.g.some(i => on.has(i));
        c.fillStyle = ctx.col; c.fillRect(X - 1.5, 1, 1, 5);
        if (l.txt === '_') {
          afterBreath = true;
          font(c, chosen);
          c.fillStyle = '#1c1e21';
          c.fillText('\u2019', X, H * 0.34);
          return;
        }
        const explicitSlur = l.txt === '-'
          || (hasWords && !l.txt && started && !afterBreath)
          || (!l.txt && started && (((n.j || 0) & 4) || !!(n.slur && n.slur.some && n.slur.some((/** @type {{ type?: string }} */ q) => q.type === 'stop'))));
        if (explicitSlur) {
          c.fillStyle = '#8b9294';
          c.fillRect(Math.max(X, ends[0] + 3), H * 0.34, Math.max(4, x(at(n) + n.l) - X - 3), 1.5);
          return;
        }
        started = true; afterBreath = false;
        const written = l.txt && l.txt !== '-' && l.txt !== '_' ? l.txt : '';
        font(c, chosen);
        const w = c.measureText(sungText).width;
        if (written) {
          const yTop = H * 0.32, yBot = H * 0.76;
          if (chosen) { c.fillStyle = `color-mix(in srgb, ${ctx.col} 22%, #fff)`; c.beginPath(); c.roundRect(X - 2, yTop - size * 0.62, w + 4, size * 1.24, 3); c.fill(); }
          c.fillStyle = '#1c1e21';
          c.fillText(sungText, X, yTop);
          ends[0] = X + w + 4;
          font(c, false, Math.max(10, size - 2));
          const ww = c.measureText(written).width;
          if (X >= ends[1]) {
            c.fillStyle = '#737a80';
            c.fillText(written, X, yBot);
            ends[1] = X + ww + 4;
          }
        } else {
          const row = X >= ends[0] ? 0 : X >= ends[1] ? 1 : ends[0] <= ends[1] ? 0 : 1;
          const alone = X + w + 4 <= next && X >= ends[0] && X >= ends[1], y = alone ? H / 2 : H * (row ? 0.75 : 0.32);
          if (chosen) { c.fillStyle = `color-mix(in srgb, ${ctx.col} 22%, #fff)`; c.beginPath(); c.roundRect(X - 2, y - size * 0.72, w + 4, size * 1.44, 3); c.fill(); }
          c.fillStyle = '#1c1e21';
          c.fillText(sungText, X, y);
          ends[row] = X + w + 4;
          if (alone) ends[1 - row] = X + w + 4;
        }
      });
      return;
    }
    // (a word that the one before it reaches into goes on a second line)
    const ends = [-1, -1];
    list.forEach((l, j) => {
      const n = ns[l.i], X = x(at(n)) + 3, next = list[j + 1] ? x(at(ns[list[j + 1].i])) : wide, chosen = l.g.some(i => on.has(i));
      c.fillStyle = ctx.col; c.fillRect(X - 1.5, 1, 1, 5);
      if (!l.txt || l.txt === '-') { c.fillStyle = '#8b9294'; c.fillRect(Math.max(X, ends[0] + 3, ends[1] + 3), H / 2, Math.max(4, x(at(n) + n.l) - X - 3), 1.5); return; }
      font(c, chosen);
      const words = l.txt === '_' ? '\u2019' : l.txt, w = c.measureText(words).width, row = X >= ends[0] ? 0 : X >= ends[1] ? 1 : ends[0] <= ends[1] ? 0 : 1;
      const alone = X + w + 4 <= next && X >= ends[0] && X >= ends[1], y = alone ? H / 2 : H * (row ? 0.75 : 0.32);
      if (chosen) { c.fillStyle = `color-mix(in srgb, ${ctx.col} 22%, #fff)`; c.beginPath(); c.roundRect(X - 2, y - size * 0.72, w + 4, size * 1.44, 3); c.fill(); }
      c.fillStyle = '#1c1e21';
      c.fillText(words, X, y);
      ends[row] = X + w + 4;
      if (alone) ends[1 - row] = X + w + 4;
    });
  };

  // ---- typing. A session is from the press to the field's end, and one step to take back
  let box = null, j = 0, was = '', goes = false;
  const show = to => {
    const list = labels(), l = list[to], text = l.txt;
    j = to;
    goes = text.length > 1 && text.endsWith('-') && text[0] !== '/';
    was = goes ? text.slice(0, -1) : text === '-' ? '' : text;
    const n = pat().notes[l.i], next = list[j + 1] && pat().notes[list[j + 1].i], left = x(at(n)), wide = Math.max(touch ? 84 : 66, (next ? x(at(next)) : x(at(n) + n.l)) - left);
    box.value = was;
    box.style.left = left + 'px'; box.style.width = Math.min(wide, 160) + 'px';
    holds.style.left = left + Math.min(wide, 160) + 2 + 'px';
    const { roll, KW } = ctx, room = roll.clientWidth - KW;
    if (left < roll.scrollLeft || left + wide > roll.scrollLeft + room) roll.scrollLeft = Math.max(0, left - room / 4);
    ctx.row(n.n);
    if (!ctx.sel().includes(l.i)) run('sel.set', { idxs: [l.i] });
    ctx.redraw();
  };
  const write = text => { if (text !== labels()[j].txt && !(text === '' && labels()[j].txt === '-')) run('note.word', { i: labels()[j].e, value: text }, session); };
  /** the field as it stands, when it is left without a space or a hyphen: a syllable that went on still does */
  const settle = () => { const v = box.value.trim(); write(v && goes && v[0] !== '/' ? v + '-' : v); };
  const end = () => {
    if (!box) return;
    const e = box;
    holds.remove();
    box = null; session = null;
    if (P.typing === e) P.typing = null;
    e.dispatchEvent(new Event('typed'));
    e.remove();
    g.paint();
  };
  /** beside the field: the syllable held over one note more, or one less, and the words after it along with it */
  const slide = by => { settle(); const a = { i: labels()[j].e, by }; if (!run('words.shift', a, session)) return; show(j); box.focus({ preventScroll: true }); box.select(); };
  const holds = h('span', { class: 'nwords-hold' }, [['word.pull', -1, 'left', 'voice-hold-less'], ['word.hold', 1, 'right', 'voice-hold-longer']].map(([k, by, sign, says]) =>
    h('button', { type: 'button', class: 'pl-b', 'data-k': k, title: msg(says), 'aria-label': msg(says), onclick: () => slide(by) }, icon(sign, 14))));
  const step = by => { settle(); const to = j + by; if (to >= 0 && to < labels().length) { show(to); box.select(); } };
  /** what was typed as far as the last space or hyphen is written, each on its note, and the rest is on the next */
  const typed = () => {
    for (;;) {
      const v = box.value, m = v[0] === '/' ? /^(\/[^/]*\/)(\s)(.*)$/s.exec(v) : /^([^\s-]*)(-|\s)(.*)$/s.exec(v);
      if (!m) return;
      write(m[2] === '-' ? m[1] + '-' : m[1]);
      if (j + 1 >= labels().length) { const l = labels()[j]; box.value = was = l.txt.replace(/^(.+)-$/, '$1'); goes = m[2] === '-'; if (m[3]) g.say(msg('voice-no-more-notes')); return; }
      show(j + 1);
      if (!m[3]) return box.select();
      box.value = m[3];
    }
  };
  const paste = async ev => {
    const text = ev.clipboardData?.getData('text') || '';
    if (!/\S\s+\S/.test(text)) return;
    ev.preventDefault();
    const syl = await W.splitNow(text.replace(/\s+/g, ' ').trim(), W.lang(tr)), list = labels().slice(j, j + syl.length);
    if (!box) return;
    run('words.set', { idxs: list.flatMap(l => l.g), syl }, session);
    show(Math.min(j + list.length, labels().length - 1));
    if (syl.length > list.length) g.say(msg('voice-no-more-notes'));
  };
  const keys = ev => {
    ev.stopPropagation();
    const start = box.selectionStart === 0 && (box.selectionEnd === 0 || box.selectionEnd === box.value.length), last = box.selectionEnd === box.value.length;
    const by = ev.key === 'Tab' ? (ev.shiftKey ? -1 : 1) : ev.key === 'ArrowLeft' && start ? -1 : ev.key === 'ArrowRight' && last ? 1 : ev.key === 'Backspace' && !box.value ? -1 : 0;
    if (by) { if (ev.key === 'Tab' && !labels()[j + by]) return; ev.preventDefault(); return step(by); }
    if (ev.key === 'Enter') { ev.preventDefault(); settle(); end(); }
    if (ev.key === 'Escape') { ev.preventDefault(); end(); }
  };
  /** type under the onset that has note i, or under the first */
  const type = i => {
    if (follows) { g.say(msg('voice-follows', { name: g.nice(M.song.tracks[tr.voiceOf].name) })); return false; }
    const list = labels(), to = Math.max(0, list.findIndex(l => l.g.includes(i)));
    if (!list.length) { g.say(msg('voice-draw-first')); return false; }
    if (box) settle();
    else {
      session = 'words+' + (++sessions);
      box = h('input', { type: 'text', class: 'nword', 'data-k': 'word', 'aria-label': msg('voice-word-here'), title: msg('voice-word-tip'), autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'done', maxlength: 64 });
      box.addEventListener('input', typed); box.addEventListener('paste', paste); box.addEventListener('keydown', keys);
      box.addEventListener('blur', () => { if (box) { settle(); end(); } });
      el.append(box, holds);
      P.typing = box;
    }
    show(to);
    box.focus({ preventScroll: true });
    box.select();
    return true;
  };
  // (a press on another word must not end the typing: the page would be made again under it)
  el.addEventListener('mousedown', ev => { if (ev.target !== box) ev.preventDefault(); });
  holds.addEventListener('click', ev => ev.stopPropagation());
  el.addEventListener('click', ev => {
    if (ev.target === box) return;
    const r = el.getBoundingClientRect(), s = (ev.clientX - r.left) * (el.offsetWidth / r.width || 1) / ctx.sw(), list = labels(), ns = pat().notes;
    const l = list.findLast(q => at(ns[q.i]) <= s + 0.2) || list[0];
    type(l ? l.i : -1);
  });
  const vNow = vowelOf(), vLbl = vNow !== 'WORDS' ? (M.VOWEL_TEXT?.[vNow] || vNow) : '';
  const head = h('span', { class: 'nec newh' }, h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'typewords', title: msg('voice-word-tip'), 'aria-label': vLbl ? msg('voice-words') + ' (' + vLbl + ')' : msg('voice-words'), onclick: () => type(ctx.sel()[0] ?? -1) }, vLbl ? [h('b', null, msg('voice-words')), h('small', null, vLbl)] : msg('voice-words')));
  const lane = { H, el, head, draw, type };
  if (g.U.t === t || !front?.el.isConnected) front = lane;
  if (wanted >= 0) { const i = wanted; wanted = -1; requestAnimationFrame(() => { if (el.isConnected) type(i); }); }
  return lane;
};
};
})();
