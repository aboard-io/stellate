// The lessons you write notes in, listen in and steer a cube in (ui/lesson-room.js draws the lesson round them):
// counterpoint, the ear, a melody, a part of a genre's band, and the cubes. Each reads the lesson's state from the
// commands (c.A) every frame and draws what changed. Their looks: ui/kit/lesson-notes.css, and the course's board's.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const views = root.S88LessonRoom.views;
const title = (/** @type {any} */ s) => { const t = String(s || '').toLowerCase(); return t[0] ? (t[0].toUpperCase() + t.slice(1)).replace(/\b[bcdfghjklmnpqrstvwxz]{2}\b/gi, x => x.toUpperCase()) : ''; }; // (FM, EP)
const esc = (/** @type {any} */ s) => String(s == null ? '' : s).replace(/[&<>"]/g, c => (/** @type {any} */ ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }))[c]);
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const mod = (/** @type {number} */ v, /** @type {number} */ n) => ((v % n) + n) % n;
const still = () => root.S88Kit.reduced();
/** shown or not, and only touched when that changes */
const hide = (/** @type {any} */ el, /** @type {boolean} */ on) => { if (el.hidden !== on) el.hidden = on; };
const off = (/** @type {any} */ b, /** @type {boolean} */ on) => { if (b.disabled !== on) b.disabled = on; };

// ======================================================================= the note board: named rows by steps
/** Notes on named rows. A click writes one or takes it out, a drag along a row writes a long one; the arrows move a
 * cursor, Enter is a click there, Shift with left and right makes the note there shorter or longer.
 * o: { name, tap(s, n, l), len(note, d) (none: every note has one length), locked() }
 * draw(v): { rows: [{ n, name, home }], from, end, cell, beat, bars: [{ s, l, text }], notes: [{ s, n, l, tone, text }],
 *   shade: [{ s, l, n }], hint: [{ s, l, n }], frames: [{ s, l }], line: [{ s, n }], marks: [{ s, text, ok }], word(s) } */
function board(/** @type {any} */ c, /** @type {any} */ o) {
  const { h } = c, NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('aria-hidden', 'true');
  const head = h('div.crs-play', { 'aria-hidden': 'true', hidden: true }), names = h('div.crs-names', { 'aria-hidden': 'true' });
  const box = h('div.crs-grid', { tabindex: 0, role: 'application', 'aria-label': o.name }, svg, head), roll = h('div.crs-roll', null, box);
  const el = h('div.crs-board.ln-board', null, names, roll), TOP = 26;
  /** @type {any} */ let v = null, k = 1, H = 24, cur = { s: 0, r: -1 }, over = /** @type {any} */ (null), hold = /** @type {any} */ (null), was = '', wide = 0;
  const X = (/** @type {number} */ s) => (s - v.from) * k, Y = (/** @type {number} */ r) => TOP + r * H, rowOf = (/** @type {number} */ n) => v.rows.findIndex((/** @type {any} */ q) => q.n === n);
  const noteAt = (/** @type {number} */ s, /** @type {number} */ n) => v.notes.find((/** @type {any} */ q) => q.n === n && q.s <= s && s < q.s + q.l);
  const cellAt = (/** @type {PointerEvent} */ e, held = false) => {
    const b = svg.getBoundingClientRect(), r = Math.floor((e.clientY - b.top - TOP) / H), s = v.from + Math.floor((e.clientX - b.left) / k / v.cell) * v.cell;
    if (held) return { s: clamp(s, v.from, v.end - v.cell), r: hold.r };
    return r < 0 || r >= v.rows.length || s < v.from || s >= v.end ? null : { s, r };
  };
  const where = () => { const q = v.rows[cur.r], x = noteAt(cur.s, q.n); return q.name + ', ' + (v.word ? v.word(cur.s) : 'step ' + (cur.s - v.from + 1)) + (x ? ', a note' + (o.len ? ' of ' + x.l + ' steps' : '') : ''); };
  // the cell under the pointer, the note being drawn, the keyboard's cell
  const mark = () => {
    for (const g of svg.querySelectorAll('.crs-over,.crs-cur')) g.remove(); if (!v) return; let html = '';
    if (hold) html = `<rect class="crs-over ln-new" x="${X(hold.s) + 2}" y="${Y(hold.r) + 2}" width="${Math.max(6, hold.l * k - 4)}" height="${H - 4}"/>`;
    else if (over && !o.locked()) html = `<rect class="crs-over ln-over" x="${X(over.s) + 1}" y="${Y(over.r) + 1}" width="${v.cell * k - 2}" height="${H - 2}"/>`;
    if (box.matches(':focus-visible')) html += `<rect class="crs-cur" x="${X(cur.s) + 1}" y="${Y(cur.r) + 1}" width="${v.cell * k - 2}" height="${H - 2}"/>`;
    if (html) svg.insertAdjacentHTML('beforeend', html);
  };
  const drop = () => { hold = null; mark(); };
  box.addEventListener('pointerdown', (/** @type {PointerEvent} */ e) => {
    if (e.button || !v || o.locked()) return; const at = cellAt(e); if (!at) return; const x = noteAt(at.s, v.rows[at.r].n);
    cur = { ...at }; hold = { r: at.r, s: x ? x.s : at.s, at: at.s, l: x ? x.l : v.cell, from: x ? x.l : 0, x: e.clientX, y: e.clientY, moved: false }; over = null;
    if (e.pointerType !== 'touch') box.setPointerCapture(e.pointerId); // (a finger may be scrolling: the page takes it back)
    mark();
  });
  box.addEventListener('pointermove', (/** @type {PointerEvent} */ e) => {
    if (!v) return;
    if (!hold) { const at = cellAt(e); if (!at !== !over || (at && (at.s !== over.s || at.r !== over.r))) { over = at; mark(); } return; }
    if (!o.len) return;
    const at = cellAt(e, true); if (at.s === hold.at && !hold.moved) return; hold.moved = true;
    const l = Math.max(v.cell, at.s + v.cell - hold.s); if (l !== hold.l) { hold.l = l; mark(); }
  });
  box.addEventListener('pointerup', (/** @type {PointerEvent} */ e) => {
    if (!hold) return; const q = hold; hold = null;
    if (e.pointerType === 'touch' && Math.abs(e.clientY - q.y) > H) return mark();
    if (q.moved && q.l !== q.from) o.tap(q.s, v.rows[q.r].n, q.l); else if (!q.moved) o.tap(q.at, v.rows[q.r].n);
    mark();
  });
  box.addEventListener('pointercancel', drop);
  box.addEventListener('pointerleave', () => { over = null; if (!hold) mark(); });
  box.addEventListener('focus', () => mark()); box.addEventListener('blur', () => mark());
  box.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
    if (!v || e.metaKey || e.ctrlKey || e.altKey) return;
    const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft'), dy = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp');
    if (dx && e.shiftKey && o.len) { const x = noteAt(cur.s, v.rows[cur.r].n); if (x && !o.locked()) o.len(x, dx); }
    else if (dx || dy) cur = { s: clamp(cur.s + dx * v.cell, v.from, v.end - v.cell), r: clamp(cur.r + dy, 0, v.rows.length - 1) };
    else if (e.key === 'Home') cur.s = v.from; else if (e.key === 'End') cur.s = v.end - v.cell;
    else if (e.key === 'Enter' || e.key === ' ') { if (!e.repeat && !o.locked()) o.tap(cur.s, v.rows[cur.r].n); }
    else return;
    e.preventDefault(); e.stopPropagation(); over = null; mark();
    const x = X(cur.s); if (x < roll.scrollLeft || x + v.cell * k > roll.scrollLeft + roll.clientWidth) roll.scrollLeft = x - 40;
    setTimeout(() => root.S88Kit.announce(where()), 40); // (after the song has taken the note)
  });
  const eye = root.ResizeObserver ? new root.ResizeObserver(() => { if (v && Math.abs(roll.clientWidth - wide) > 1) paint(); }) : null; if (eye) eye.observe(roll);
  const paint = () => {
    wide = roll.clientWidth; const coarse = root.matchMedia('(pointer: coarse)').matches || wide < 420; H = v.tall && !coarse ? v.tall : coarse ? 30 : 24;
    const span = v.end - v.from, n = span / v.cell; k = Math.max(wide / span, (coarse ? 30 : 20) / v.cell);
    const w = Math.floor(n * v.cell * k), bot = TOP + v.rows.length * H, p = [];
    const cell = (/** @type {any} */ q, /** @type {string} */ cls) => { const r = rowOf(q.n); return r < 0 ? '' : `<rect class="${cls}" x="${X(q.s) + 2}" y="${Y(r) + 2}" width="${Math.max(6, Math.min(q.l, v.end - q.s) * k - 4)}" height="${H - 4}"/>`; };
    v.bars.forEach((/** @type {any} */ b, /** @type {number} */ i) => p.push(`<rect class="crs-bar${i % 2 ? ' is-odd' : ''}" x="${X(b.s)}" y="${TOP}" width="${b.l * k}" height="${bot - TOP}"/><text class="crs-bar-t" x="${X(b.s) + b.l * k / 2}" y="17">${esc(b.text)}</text>`));
    for (const q of v.shade || []) { const r = rowOf(q.n); if (r >= 0) p.push(`<rect class="crs-shade" x="${X(q.s)}" y="${Y(r)}" width="${q.l * k}" height="${H}"/>`); }
    v.rows.forEach((/** @type {any} */ q, /** @type {number} */ r) => p.push(`<line class="crs-line${q.home ? ' is-c' : ''}" x1="0" x2="${w}" y1="${Y(r + 1)}" y2="${Y(r + 1)}"/>`));
    for (let s = v.from; s < v.end; s += v.cell) p.push(`<line class="crs-line${mod(s, v.beat) ? '' : ' is-beat'}" x1="${X(s)}" x2="${X(s)}" y1="${TOP}" y2="${bot}"/>`);
    for (const b of v.bars) p.push(`<line class="crs-line is-bar" x1="${X(b.s)}" x2="${X(b.s)}" y1="${TOP}" y2="${bot}"/>`);
    for (const q of v.hint || []) p.push(cell(q, 'ln-hint'));
    for (const q of v.frames || []) p.push(`<rect class="ln-frame" x="${X(q.s) + 2}" y="${TOP + 2}" width="${q.l * k - 4}" height="${bot - TOP - 4}"/>`);
    for (const q of v.notes) p.push(cell(q, 'crs-note is-' + (q.tone || 'mine')));
    if (v.line && v.line.length > 1) p.push(`<polyline class="ln-line" points="${v.line.map((/** @type {any} */ q) => [X(q.s) + q.l * k / 2, Y(rowOf(q.n)) + H / 2].join()).join(' ')}"/>`);
    for (const q of v.marks || []) p.push(`<line class="ln-mark${q.ok ? ' is-ok' : ''}" x1="${X(q.s) + 1.5}" x2="${X(q.s) + 1.5}" y1="${TOP}" y2="${bot}"/><text class="crs-bar-t ln-mark-t${q.ok ? ' is-ok' : ''}" x="${X(q.s) + 8}" y="17">${esc(q.text)}</text>`);
    svg.setAttribute('width', String(w)); svg.setAttribute('height', String(bot)); svg.innerHTML = p.join(''); box.style.width = w + 'px'; box.style.height = bot + 'px'; head.style.top = TOP + 'px'; head.style.height = bot - TOP + 'px';
    names.innerHTML = v.rows.map((/** @type {any} */ q, /** @type {number} */ r) => `<span class="${q.home ? 'is-c' : ''}" style="top:${Y(r)}px;height:${H}px">${esc(q.name)}</span>`).join(''); names.style.height = bot + 'px';
    if (cur.r < 0) cur = { s: v.from, r: v.rows.length >> 1 };
    cur = { s: clamp(cur.s, v.from, v.end - v.cell), r: clamp(cur.r, 0, v.rows.length - 1) }; mark();
  };
  return { el, box, close: () => { if (eye) eye.disconnect(); },
    draw(/** @type {any} */ next, /** @type {string} */ key) { if (key === was && wide) return; was = key; v = next; paint(); },
    tick(/** @type {number} */ s) { const on = v && s >= v.from && s < v.end; hide(head, !on); if (!on) return; const x = X(still() ? Math.floor(s / v.beat) * v.beat : s), t = `translateX(${x.toFixed(1)}px)`; if (head.style.transform !== t) head.style.transform = t; } };
}
const legend = (/** @type {any} */ h, /** @type {[string, string][]} */ list) => h('div.crs-legend', null, ...list.map(([k, w]) => h('span', null, h('i.is-' + k), w)));

// ======================================================================= counterpoint: the line given and yours
views.counterpoint = c => {
  const { h, A, U, kit, live, ex } = c, page = { c: { name: 'Counterpoint' }, playing: '', touch: (/** @type {number} */ s, /** @type {number} */ n) => { if (!A.fuxShowing()) ex('course.place', { s, n }); } };
  const board1 = root.S88Course.noteBoard(page), say = h('p.ln-say', { role: 'status' });
  const guide = kit.seg('Allowed notes', [['guide', 'Always'], ['hint', 'When stuck'], ['off', 'Never']], U.room.coach || 'guide', (/** @type {string} */ m) => ex('room.coach', { mode: m }));
  const fresh = kit.button(msg('lesson-notes-new-given-line'), () => ex('course.cantus'), { icon: 'dice', title: msg('lesson-notes-another-line-to-write-against-yours') });
  const back = kit.button(msg('lesson-notes-go-back'), () => ex('room.backtrack'), { icon: 'undo', title: msg('lesson-notes-to-the-first-bar-that-still') });
  const fix = kit.button(msg('lesson-notes-hear-a-better-note'), () => ex('room.hearFix'), { icon: 'speaker', title: msg('lesson-notes-your-note-then-one-that-keeps') });
  const el = h('div.lab.ln', null, h('div.ln-says', null, say, back, fix), board1.el,
    h('div.ln-under', null, legend(h, [['given', 'Given'], ['mine', 'Yours'], ['good', 'Allowed'], ['bad', 'Breaks a rule']]), h('div.lab-bar.low', null, kit.group(msg('lesson-notes-show-allowed-notes'), guide), fresh)));
  return { el, paint() {
    const demo = A.fuxShowing(), g = A.fuxGrid(); if (!g || !g.cols.length) return; page.playing = demo ? 'example' : '';
    const wide = el.clientWidth, key = JSON.stringify([demo, wide, U.room.step, U.room.coach, g.cf, g.cp, g.marks, g.bars, g.coach && g.coach.at, g.rows]);
    if (wide) live(el, key, () => {
      const wrong = new Set(g.marks.map((/** @type {any} */ m) => m.at)), q = g.coach, last = g.cols[g.cols.length - 1].s, len = (/** @type {number} */ s) => (s >= last ? g.end - s : g.grain), name = kit.noteName;
      /** @type {any} */ const v = { rows: g.rows, end: g.end, from: g.cols[0].s, beat: g.grain, slots: g.slots.map((/** @type {number} */ s) => ({ s, l: len(s) })),
        bars: g.cols.map((/** @type {any} */ b, /** @type {number} */ u) => ({ s: b.s, l: b.l, text: String(u + 1), state: demo || !g.bars[u] ? '' : g.bars[u].ok ? 'ok' : g.bars[u].tag ? 'bad' : '' })),
        notes: g.cf.map((/** @type {any} */ n) => ({ s: n.s, l: n.l, n: n.n, tone: 'given', text: name(n.n) })), ghosts: [], ways: [], foot: [] };
      for (const n of g.cp) v.notes.push({ s: n.s, l: n.l, n: n.n, tone: demo ? 'example' : wrong.has(n.s) ? 'bad' : 'mine', text: name(n.n) });
      for (const x of g.verts || []) v.foot.push({ s: x.at, text: String(x.num), tone: !demo && wrong.has(x.at) ? 'bad' : x.kind === 'dissonant' ? 'warn' : 'ok' });
      if (!demo && q && q.showGhosts && q.at >= 0) for (const x of q.ghosts) {
        const way = x.status === 'viable' ? [{ s: q.at, n: x.n }].concat(x.thread || []) : null; v.ghosts.push({ s: q.at, l: len(q.at), n: x.n, text: way ? String(x.iv) : '', good: !!way, way });
        if (way && x === q.best) v.way = way;
      }
      if (!demo && q && q.showGhosts && q.deadEnd && q.backtrack) v.back = q.backtrack.thread;
      board1.draw(v);
    });
    live(say, demo + '|' + g.say, () => { say.textContent = demo ? msg('lesson-notes-the-example-once-round') : String(g.say || ''); say.classList.toggle('is-bad', !demo && !!g.issue); say.classList.toggle('is-ok', !demo && !!g.ok); });
    live(guide, U.room.coach || 'guide', () => guide.set(U.room.coach || 'guide'));
    const b = !demo && g.coach && g.coach.backtrack; hide(back, !b || !c.C.when('room.backtrack')); if (b) live(back, String(b.unit), () => back.set('Go back to bar ' + b.unit, 'undo'));
    hide(fix, demo || !c.C.when('room.hearFix')); off(fresh, demo || !c.C.when('course.cantus'));
    const at = A.playStep(g.ct == null ? 1 : g.ct); board1.tick(at == null ? -1 : at);
  } };
};

// ======================================================================= the ear: one question, big answers
views.ear = c => {
  const { h, A, U, live, ex } = c, list = h('div.ln-ears', { role: 'group', 'aria-label': msg('lesson-notes-what-did-you-hear') }), said = h('p.ln-said', { role: 'status' });
  const hear = c.kit.button(msg('lesson-notes-play-it'), () => ex('room.ear.play'), { icon: 'play', main: true });
  /** @type {any[]} */ let bs = [];
  return { el: h('div.lab.ln.ln-ear', null, h('div.ln-hear', null, hear), list, said), play: 'room.ear.play', playing: () => false, ownPlay: true, paint() {
    const q = A.roomEar(); hide(list, !q); if (!q) return;
    const busy = q.busy || U.room.phase === 'show', mine = q.mine && q.picked >= 0, word = (/** @type {number} */ i) => title(q.choices[i] && q.choices[i].label);
    live(list, U.room.step + q.choices.map((/** @type {any} */ x) => x.label).join(), () => { bs = q.choices.map((/** @type {any} */ x, /** @type {number} */ i) => h('button.lv-chord.ln-pick', { type: 'button', onclick: () => ex('room.ear.pick', { i }) }, h('b', null, title(x.label)), h('span', null))); list.replaceChildren(...bs); list.style.setProperty('--n', String(bs.length > 4 ? 3 : bs.length)); });
    live(bs, [busy, mine && q.picked, q.was, q.ok, U.room.focus].join(), () => bs.forEach((b, i) => {
      const right = mine && i === q.was, wrong = mine && !q.ok && i === q.picked, shown = U.room.phase === 'show' && (U.room.focus || []).includes(q.choices[i].label);
      b.classList.toggle('is-right', right); b.classList.toggle('is-wrong', wrong); b.classList.toggle('is-shown', shown);
      b.setAttribute('aria-disabled', String(busy)); b.lastChild.textContent = right ? (q.ok ? 'Right' : 'It was this') : wrong ? msg('lesson-notes-not-this-one') : ''; // (not `disabled`: the keyboard stays on it while the next question plays)
    }));
    live(hear, String(q.c >= 0) + q.busy, () => { hear.set(q.busy ? 'Listen' : q.c >= 0 ? 'Play it again' : 'Play it', q.busy ? 'speaker' : 'play'); hear.setAttribute('aria-disabled', String(!!q.busy)); });
    live(said, [mine, q.ok, q.was, q.right + q.wrong].join(), () => { said.textContent = !mine ? '' : q.ok ? msg('lesson-notes-right', { answer: word(q.was).toLowerCase() }) : msg('lesson-notes-wrong', { answer: word(q.was).toLowerCase() }); });
  } };
};

// ======================================================================= a melody over four chords
views.melody = c => {
  const { h, A, U, kit, live, ex } = c, cell = A.melodyCells.CELL, bar = A.melodyCells.BAR, spec = A.room();
  const locked = () => { const q = A.roomMelody(); return !q || q.demo || U.room.phase === 'show'; };
  const b = board(c, { name: 'Your tune: notes by eighths. The arrows move, Enter writes or takes out a note, Shift with left and right makes it shorter or longer', locked,
    tap: (/** @type {number} */ s, /** @type {number} */ n, /** @type {number} */ l) => ex('room.melody.tap', l ? { s, n, l } : { s, n }),
    len: (/** @type {any} */ q, /** @type {number} */ d) => { ex('room.melody.pick', { s: q.s }); ex('room.melody.length', { d }); } });
  const B = (/** @type {string} */ label, /** @type {string} */ id, /** @type {any} */ a, /** @type {string} */ icon) => { const x = kit.button(label, () => ex(id, a), { icon }); x._can = () => c.C.when(id, a || {}); return x; };
  const last = [B('Down', 'room.melody.step', { d: -1 }, 'down'), B('Up', 'room.melody.step', { d: 1 }, 'up'), B('Shorter', 'room.melody.length', { d: -1 }, ''), B('Longer', 'room.melody.length', { d: 1 }, '')];
  const roll = B('Roll a motif', 'room.melody.roll', null, 'dice'), clear = B('Clear', 'room.melody.clear', null, 'eraser');
  const copy = B('Copy 1-4 to 5-8', 'room.melody.copy', null, 'dup'), bed = B('New bed', 'room.melody.bed', null, 'chord'), minor = B('Minor', 'room.melody.minor', null, 'chord');
  const half = kit.seg('Bars shown', [[0, 'Bars 1-4'], [1, 'Bars 5-8']], 0, (/** @type {number} */ k) => ex('room.melody.half', { h: k })), long = kit.seg('Length', [[4, '4 bars'], [8, '8 bars']], 4, (/** @type {number} */ n) => ex('room.melody.bars', { n }));
  const gLast = kit.group(msg('lesson-notes-the-last-note'), ...last), gTune = kit.group(msg('lesson-notes-the-tune'), roll, clear), gLong = kit.group(msg('lesson-notes-eight-bars'), copy, long), gBed = kit.group(msg('lesson-notes-the-chords'), bed, minor), gHalf = kit.group(msg('lesson-notes-show'), half);
  const chords = h('p.lv-note', null), key = legend(h, [['shade', 'In the chord'], ['home', 'Home note'], ['mine', 'Your notes']]);
  const el = h('div.lab.ln', null, b.el, h('div.ln-under', null, key, chords), h('div.lab-bar.low', null, gLast, gTune, gHalf, gLong, gBed));
  const steps = (spec.lesson || []).map((/** @type {any} */ s) => String(s.melody || (s.check && s.check.melody) || '')), from = (/** @type {string} */ w) => { const i = steps.indexOf(w); return i >= 0 && (U.room.step >= i || U.room.finished); };
  return { el, close: b.close, paint() {
    const q = A.roomMelody(); if (!q) return; const s0 = q.half * 4 * bar, bars = Math.min(4, q.bars), end = s0 + bars * bar;
    const show = q.what === 'motif' || q.what === 'repeat' || q.what === 'vary', tones = [q.half, q.bars, q.bed, q.minor, q.what, q.sel, q.demo, q.notes.map((/** @type {any} */ x) => [x.s, x.n, x.l]), q.motifs, q.peak, q.breaths];
    const draw = JSON.stringify(tones);
    if (el._key !== draw || !b.el.clientHeight) {
      el._key = draw;
      const inn = (/** @type {any} */ x) => x.s >= s0 && x.s < end, notes = q.notes.filter(inn), rows = q.rows.map((/** @type {any} */ r) => ({ n: r.n, name: r.name, home: r.home })), shade = [];
      for (let k = 0; k < bars; ++k) for (const r of rows) if (q.chordTone(r.n, s0 + k * bar)) shade.push({ s: s0 + k * bar, l: bar, n: r.n });
      const top = notes.length ? Math.max(...notes.map((/** @type {any} */ x) => x.n)) : 0;
      b.draw({ rows, from: s0, end, cell, beat: 4, shade, tall: 24, bars: Array.from({ length: bars }, (_, k) => ({ s: s0 + k * bar, l: bar, text: (s0 / bar + k + 1) + '  ' + q.chords[s0 / bar + k].name })),
        notes: notes.map((/** @type {any} */ x) => ({ ...x, tone: q.demo ? 'example' : x.s === q.sel ? 'last' : 'mine' })),
        line: q.what === 'shape' ? notes : null, frames: show ? [...(q.motif && q.motif.length ? [0] : []), ...(q.motifs || [])].map(k => ({ s: k * bar, l: bar })).filter(inn) : [],
        marks: q.what === 'breathe' ? (q.breaths || []).filter(inn).map((/** @type {any} */ x) => ({ s: x.s, ok: x.ok, text: x.ok ? msg('lesson-notes-breath') : msg('lesson-notes-rest-here') })) : q.what === 'shape' && top && notes.filter((/** @type {any} */ x) => x.n === top).length === 1 ? [{ s: notes.find((/** @type {any} */ x) => x.n === top).s, ok: true, text: msg('lesson-notes-peak') }] : [],
        word: (/** @type {number} */ s) => 'bar ' + (Math.floor(s / bar) + 1) + ' beat ' + (mod(s, bar) / 4 + 1) }, draw);
    }
    b.tick(q.play);
    const lk = locked(); for (const x of [...last, roll, clear, copy, bed, minor]) off(x, lk || !x._can());
    live(minor, String(q.minor), () => minor.set(q.minor ? 'Major' : 'Minor', 'chord'));
    live(chords, [q.bed, q.minor, q.bars].join(), () => { chords.textContent = q.key + (q.minor ? ' minor' : ' major') + ': ' + q.chords.slice(0, 4).map((/** @type {any} */ x) => x.name).join(', '); });
    live(half, String(q.half), () => half.set(q.half)); live(long, String(q.bars), () => long.set(q.bars));
    hide(gHalf, q.bars <= 4); hide(gLong, !from('eight') && q.bars <= 4); hide(gBed, !from('bed')); hide(gTune, !from('motif')); hide(gLast, !from('motif'));
  } };
};

// ======================================================================= a genre's band: hear it, or write one part of it
views.band = c => {
  const { h, A, U, M, C, kit, live, ex } = c, locked = () => !!U.room.busy || U.room.phase === 'show';
  const b = board(c, { name: 'Your part: its rows by steps. The arrows move, Enter writes or takes out a note', locked, tap: (/** @type {number} */ s, /** @type {number} */ n) => A.roomTap(n, s) });
  const name = h('b', null), about = h('span.ln-about', null), change = kit.button(msg('lesson-notes-change-genre'), () => open(pick.hidden), { title: msg('lesson-notes-learn-another-genre-here') });
  const hear = kit.button(msg('lesson-notes-hear-the-band'), () => ex('room.example'), { icon: 'speaker', title: msg('lesson-notes-the-band-s-own-song-for') }), other = kit.button(msg('lesson-notes-another'), () => ex('room.another'), { icon: 'dice', title: msg('lesson-notes-another-song-from-the-same-rules') });
  const pick = h('div.ln-pick-genre', { hidden: true }), kin = h('p.ln-kin', null), rules = h('ul.ln-rules', { 'aria-label': msg('lesson-notes-what-the-part-needs') }), key = legend(h, [['mine', 'Yours'], ['hint', 'Where the genre plays'], ['home', 'Home note']]);
  const says = h('p.lv-note', null), band = h('div.ln-band', { role: 'group', 'aria-label': msg('lesson-notes-the-band') }), write = h('div.ln-write', null, h('div.ln-under', null, says, key), b.el, rules);
  /** @type {any} */ let picker = null; let made = '';
  // (the same list of genres and pictures the Library has, choosing for this lesson)
  const open = (/** @type {boolean} */ on) => {
    hide(pick, !on); change.set(on ? 'Close the list' : 'Change genre', null); change.setAttribute('aria-expanded', String(on)); if (!on || picker) return;
    const G = root.S88GenrePicks; root.S88Kit.picker.source('lesson-genres', { items: G.items, picture: G.picture, big: G.big, pick: (/** @type {any} */ it, /** @type {boolean} */ same) => { if (!same) go(it.id); else open(false); } });
    picker = h('div.ln-picker'); pick.append(picker); root.S88Kit.mount(picker, { name: 'picker', label: msg('lesson-notes-genre'), source: 'lesson-genres', value: U.room.genre });
  };
  const go = (/** @type {string} */ g) => { open(false); change.focus({ preventScroll: true }); ex('room.genre', { name: g }); };
  // tempo and swing: the lessons ask for them
  const dial = (/** @type {string} */ id, /** @type {string} */ lbl, /** @type {number} */ lo, /** @type {number} */ hi, /** @type {(v: number) => string} */ txt, /** @type {() => number} */ get) => {
    const f = h('div.ln-dial', null), spec = () => { const v = Math.round(get()); return { control: 'slider', lbl, lo, hi, step: 1, val: v, def: v, txt: txt(v), opts: { vertical: false, length: 200 } }; };
    root.S88HwControls.attachControl(f, spec(), { format: txt, update: (/** @type {number} */ v, /** @type {boolean} */ quiet) => C.exec(id, { value: v }, quiet ? { merge: 'lesson.' + id } : {}) });
    return { f, paint: () => { const s = spec(); live(f, s.txt, () => f.updateInfoSpec(s)); } };
  };
  const bpm = dial('song.bpm', 'bpm', 40, 240, v => String(v), () => M.song.bpm || 120), swing = dial('song.swing', 'Swing', 50, 75, v => v + '%', () => M.song.swing || 50);
  const dials = h('div.ln-dials.rg-lines', null, bpm.f, swing.f);
  const el = h('div.lab.ln.ln-band-room', null, h('div.ln-top', null, h('p.ln-genre', null, name, about), h('div.lab-bar', null, change, hear, other)), pick, kin, dials, write, band);
  /** @type {any[]} */ let parts = [];
  /** the band's parts, each with its mute and the bar it plays now, read from the song: the band makes its lines new for every song */
  const drawBand = (/** @type {any} */ g) => {
    const who = g.who || [], mem = M.song.band && M.song.band.members; parts = [];
    for (let m = 0; m < 4; ++m) {
      const t = mem ? mem[m] : m, tr = t == null ? null : M.song.tracks[t]; if (!tr || !tr.patterns.some((/** @type {any} */ q) => q.notes.length)) continue;
      const role = g.study ? title(tr.name) : title(A.band.ROLES[m]), mute = h('button.p-btn.ln-mute', { type: 'button', onclick: () => ex('track.mute', { t }) }), grid = h('div.ln-lanes', { style: { '--n': String(g.pulse.steps) }, 'aria-hidden': 'true' });
      parts.push({ t, role, mute, grid, row: h('div.ln-part', null, h('div.ln-who', null, h('b', null, role), h('span', null, !g.study && m && who[m - 1] ? title(who[m - 1]) : ''), mute), grid), cols: [], at: -1, lanes: '' });
    }
    band.replaceChildren(...parts.map(p => p.row));
  };
  const drawBar = (/** @type {any} */ g, /** @type {any} */ p, /** @type {any} */ pat, /** @type {number} */ from) => {
    const n = g.pulse.steps, tr = M.song.tracks[p.t], drum = tr.mode === 3, rows = drum ? [...new Set(pat.notes.map((/** @type {any} */ q) => q.n))].sort((x, y) => Number(x) - Number(y)) : g.study ? ['High', 'Low'] : ['']; // (a score: its two hands apart)
    if (!rows.length) { p.cols = []; p.at = -1; p.grid.replaceChildren(h('span.ln-lane', null, msg('lesson-notes-silent-here'))); return; }
    p.grid.replaceChildren(...rows.flatMap(r => {
      const cells = Array.from({ length: n }, (_, i) => h('i' + (g.pulse.starts.includes(i) ? '.is-beat' : ''), null)), at = (/** @type {number} */ x) => Math.floor(x) - from;
      for (const q of pat.notes) if (drum ? q.n === r : !r || (r === 'High') === (q.n >= 60)) { const i = at(q.s); if (i >= n || at(q.s + (q.l || 1) - 0.01) < 0) continue; if (cells[i]) { cells[i].className += ' is-hit'; if (!drum && (!cells[i].n || q.n < cells[i].n)) { cells[i].n = q.n; cells[i].textContent = kit.NOTES[mod(q.n, 12)]; } }
        if (!drum) for (let k = Math.max(0, i + 1); k < Math.min(n, i + Math.round(q.l || 1)); ++k) if (!cells[k].classList.contains('is-hit')) cells[k].className += ' is-held'; }
      return [h('span.ln-lane', null, drum ? title(((tr.kit || [])[/** @type {any} */ (r)] || {}).name || 'Drum') : r), h('span.ln-cells', null, ...cells)];
    }));
    p.cols = [...p.grid.querySelectorAll('.ln-cells')]; p.at = -1;
  };
  return { el, close: b.close, paint() {
    const g = A.roomGenre(), spec = A.room(); if (!g || !spec) return; const pad = A.roomPad(), s = c.step(), study = !!g.study;
    live(name, g.name, () => {
      name.textContent = title(g.title || g.name); about.textContent = [g.author || '', [g.place, g.year && (g.year < 0 ? -g.year + ' BC' : g.year)].filter(Boolean).map(x => (typeof x === 'string' && x === x.toUpperCase() ? x.toLowerCase().replace(/(^|[\s,-])\p{L}/gu, l => l.toUpperCase()) : x)).join(', '), Math.round(g.bpm || 120) + ' bpm', g.pulse.name].filter(Boolean).join(' · ');
      const near = (g.kin || []).slice(0, 5); kin.replaceChildren(...(near.length ? ['Related: ', ...near.map((/** @type {string} */ x) => h('button.ln-link', { type: 'button', onclick: () => go(x) }, title(x)))] : []));
      if (picker) { root.S88Kit.update(picker, { name: 'picker', label: msg('lesson-notes-genre'), source: 'lesson-genres', value: g.name }); }
    });
    hide(write, !pad); hide(band, !!pad); hide(dials, !!pad); hide(kin, !!pad); hide(hear, !!spec.listen || study);
    off(hear, !C.when('room.example')); off(other, !C.when('room.another')); off(change, !!U.room.busy && U.room.phase !== 'show');
    if (pad) {
      const at = pad.rows.map((/** @type {any} */ r) => r.n), draw = JSON.stringify([U.room.step, g.name, pad.steps, pad.rows, pad.notes.map((/** @type {any} */ n) => [n.s, n.n, n.l])]);
      if (el._key !== draw || !b.el.clientHeight) {
        el._key = draw; const hint = [];
        for (const r of pad.rows) [...r.ref].slice(0, pad.steps).forEach((x, i) => { if (x !== '.' && x !== '-') hint.push({ s: i, l: 1, n: r.n }); });
        b.draw({ rows: pad.rows.map((/** @type {any} */ r) => ({ n: r.n, name: pad.drum ? title(r.label) : r.label, home: !pad.drum && r.root })), from: 0, end: pad.steps, cell: 1, beat: pad.beat, tall: pad.drum ? 34 : 26, hint, bars: g.pulse.starts.filter((/** @type {number} */ x) => x < pad.steps).map((/** @type {number} */ x, /** @type {number} */ i, /** @type {number[]} */ all) => ({ s: x, l: (all[i + 1] || pad.steps) - x, text: String(i + 1) })),
          notes: pad.notes.filter((/** @type {any} */ n) => n.s < pad.steps && at.includes(n.n)).map((/** @type {any} */ n) => ({ s: n.s, n: n.n, l: pad.drum ? 1 : n.l || 1 })), word: (/** @type {number} */ x) => 'step ' + (x + 1) }, draw);
      }
      const t = s && s.part != null ? s.part | 0 : 0, p = A.playStep(t); b.tick(p == null ? -1 : p % pad.steps);
      live(says, [s && s.section, t].join(), () => { says.textContent = (t && g.who && g.who[t - 1] ? msg('lesson-notes-part-by', { part: title(A.band.ROLES[t]), who: title(g.who[t - 1]), section: String(s.section || '').toLowerCase() }) : msg('lesson-notes-part', { part: title(A.band.ROLES[t]), section: String(s.section || '').toLowerCase() })); });
      live(key.lastChild, String(pad.drum), () => hide(key.lastChild, pad.drum));
      const fit = A.roomFit(); live(rules, JSON.stringify(fit && fit.says), () => rules.replaceChildren(...(fit ? fit.says : []).map((/** @type {string} */ x) => { const ok = x.startsWith('✓'), note = x.startsWith('  '); return h('li' + (ok ? '.is-ok' : note ? '.is-note' : ''), null, h('i', { 'aria-hidden': 'true' }, ok ? '✓' : note ? '' : '○'), h('span', null, title(x.replace(/^[✓·\s]+/, '')))); })));
    } else {
      const key2 = [g.name, M.song.band && M.song.band.seed, U.band.seed, M.song.tracks.map((/** @type {any} */ t) => t.name), JSON.stringify(M.song.band && M.song.band.members)].join(); if (made !== key2) { made = key2; drawBand(g); }
      for (const p of parts) {
        const mu = !!(M.song.tracks[p.t] || {}).mute; live(p.mute, String(mu), () => { p.mute.textContent = mu ? msg('lesson-notes-muted') : msg('lesson-notes-mute'); p.mute.setAttribute('aria-pressed', String(mu)); p.mute.setAttribute('aria-label', msg('lesson-notes-mute-part', { part: p.role.toLowerCase() })); p.mute.classList.toggle('active', mu); p.row.classList.toggle('is-off', mu); });
        const tr = M.song.tracks[p.t], n = g.pulse.steps, pat = tr.patterns[(M.status && M.status.cur && M.status.cur[p.t]) ?? tr.cur ?? 0] || tr.patterns[0], x = A.playStep(p.t), step = x == null ? -1 : Math.floor(x), bar = step < 0 ? p.bar || 0 : Math.floor(step / n); p.bar = bar;
        live(p.grid, pat.name + tr.patterns.indexOf(pat) + ':' + bar + ':' + pat.notes.length + ':' + made, () => drawBar(g, p, pat, bar * n));
        const at = step < 0 ? -1 : step % n; if (at !== p.at) { for (const l of p.cols) { if (l.children[p.at]) l.children[p.at].classList.remove('is-now'); if (l.children[at]) l.children[at].classList.add('is-now'); } p.at = at; }
      }
      bpm.paint(); swing.paint();
    }
  } };
};

// ======================================================================= the cubes: a point in a cube of waves, shapes, chords and bars
/** a set's frame between its frames, at a point (0..127 an axis): 256 samples, blended or the nearest alone */
const waveAt = (/** @type {any} */ set, /** @type {number[]} */ at, /** @type {boolean[]} */ wrap, near = false) => {
  const d = set.dims, q = at.map((v, i) => (wrap[i] ? mod(v, 128) * d[i] / 128 : clamp(v, 0, 127) / 127 * (d[i] - 1)));
  const out = new Float32Array(64), two = q.map((v, i) => { if (near) return [[mod(Math.round(v), d[i]), 1]]; const a = Math.floor(v), f = v - a; return f ? [[mod(a, d[i]), 1 - f], [wrap[i] ? mod(a + 1, d[i]) : Math.min(d[i] - 1, a + 1), f]] : [[mod(a, d[i]), 1]]; });
  for (const [x, a] of two[0]) for (const [y, b] of two[1]) for (const [z, e] of two[2]) { const f = set.frames[x + d[0] * (y + d[1] * z)]; if (f) for (let i = 0; i < 64; ++i) out[i] += a * b * e * f[Math.floor(i * f.length / 64)]; }
  return out;
};
const drawWave = (/** @type {any} */ g, /** @type {ArrayLike<number>} */ ws, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ H, /** @type {string} */ col, wide = 1.5) => {
  let top = 1e-6; for (let i = 0; i < ws.length; ++i) top = Math.max(top, Math.abs(ws[i])); g.strokeStyle = col; g.lineWidth = wide; g.beginPath();
  for (let i = 0; i < ws.length; ++i) g[i ? 'lineTo' : 'moveTo'](x + w * i / (ws.length - 1), y + H / 2 - ws[i] / top * H * 0.44); g.stroke();
};
const dot = (/** @type {any} */ g, /** @type {number} */ x, /** @type {number} */ y, r = 8, col = '#1D5BFF') => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = col; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); g.beginPath(); g.arc(x, y, r + 1.5, 0, Math.PI * 2); g.strokeStyle = '#111'; g.lineWidth = 1; g.stroke(); };

views.cube = c => {
  const { h, A, U, M, C, kit, live, ex } = c, w = c.w, el = h('div.lab.ln.ln-cube', null), D = w.S88D, X = w.S88Chords, KEYS = 2;
  const AX = ['X', 'Y', 'Z'], KEY = ['pos', 'posY', 'posZ'], WRAP = ['wrapX', 'wrapY', 'wrapZ'];
  const locked = () => U.room.phase === 'show'; let made = '', uses = 0; /** @type {any} */ let part = null;
  // (a set's frames are text in the song: read once, until the set is another)
  /** @type {any} */ let had = null;
  const set = () => {
    const o = A.roomCube().op, user = o && (M.song.tables || []).find((/** @type {any} */ t) => t.name === o.table); if (!o) return null;
    if (!had || had.name !== o.table || had.src !== (user && user.frames)) { const t = D.tableSets(M.song).find((/** @type {any} */ x) => x.name === o.table); had = { name: o.table, src: user && user.frames, frames: t ? t.frames : [], dims: user && user.dims || (t ? [t.frames.length, 1, 1] : [1, 1, 1]) }; }
    return had;
  };
  const at = () => { const o = A.roomCube().op; return KEY.map(k => +o[k] || 0); }, wraps = () => { const o = A.roomCube().op; return WRAP.map(k => !!o[k]); };
  /** the point where the sound has it now: a path, a chip and an LFO move it */
  const heard = () => { const q = M.cubePos && M.cubePos[KEYS] && M.cubePos[KEYS][0]; return A.playing() && q ? [0, 1, 2].map(i => +q[i] || 0) : null; };
  const put = (/** @type {Record<string, number>} */ o, m = 'lesson.cube') => { if (locked()) return; for (const [key, value] of Object.entries(o)) C.exec('op.value', { k: 0, key, value: Math.round(value) }, { merge: m + uses }); };
  /** one face of the cube: its waves in their places, and the point. o: { ax: [across, up], z(), press(x, y), marks(), free } */
  const face = (/** @type {any} */ o) => {
    const [a, b] = o.ax; o.mx = o.my = 0; // (the point keeps half a wave from the edges, so every wave stands where it is)
    const spot = (/** @type {number} */ x, /** @type {number} */ y) => [clamp((x - o.mx) / (1 - 2 * o.mx), 0, 1) * o.over, clamp(1 - (y - o.my) / (1 - 2 * o.my), 0, 1) * 127];
    const go = (/** @type {number} */ x, /** @type {number} */ y) => { if (locked()) return; const p = spot(x, y); o.move(o.over > 127 ? mod(p[0], 128) : clamp(p[0], 0, 127), clamp(p[1], 0, 127)); }; o.over = 127;
    const s = kit.stage({ name: o.name, cls: 'ln-face', press: (/** @type {number} */ x, /** @type {number} */ y) => { uses++; if (o.press) { if (!locked()) o.press(...spot(x, y)); } else go(x, y); }, drag: o.press ? null : go, move: o.press ? null : go, key: o.press ? (/** @type {number} */ x, /** @type {number} */ y) => { if (!locked()) o.press(...spot(x, y)); } : null, grid: [16, 16] });
    s.paint = () => {
      const st = set(), p = at(), wr = wraps(), q = heard() || p, d = st ? st.dims : [1, 1, 1], near = !!(A.roomCube().op.rule | 0); o.over = wr[a] ? 160 : 127; // (a wrapped side goes on past its end, to the first waves again)
      const cz = 3 - a - b, zi = o.z ? o.z() : p[cz], key = [s.clientWidth, st && st.name, p, wr, near, zi, q.map(v => Math.round(v)), s.at && [s.cursor.x, s.cursor.y], JSON.stringify(o.marks ? o.marks() : 0), kit.ink().bg].join('|');
      if (s._k === key && !s.dirty) return; const f = kit.fit(s); if (!f || !st) return; s._k = key; s.dirty = false; const { g, w: W, h: H } = f, k = kit.ink();
      g.fillStyle = k.bg; g.fillRect(0, 0, W, H);
      const px = (/** @type {number} */ v) => W * (o.mx + v / o.over * (1 - 2 * o.mx)), py = (/** @type {number} */ v) => H * (1 - o.my - v / 127 * (1 - 2 * o.my)), along = (/** @type {number} */ i, /** @type {number} */ n, /** @type {boolean} */ r) => (r ? i * 128 / n : n > 1 ? i * 127 / (n - 1) : 63);
      const cols = wr[a] ? Math.floor(d[a] * o.over / 128) + 1 : d[a], cw = W / cols * 0.78, ch = Math.min(H / d[b] * 0.7, cw * 0.9); o.mx = (cw / 2 + 6) / W; o.my = (ch / 2 + 6) / H;
      if (wr[a]) { g.fillStyle = k.rec; g.fillRect(px(128) - cw / 2 - 4, 0, W, H); }
      for (let i = 0; i < cols; ++i) for (let j = 0; j < d[b]; ++j) {
        const v = [0, 0, 0]; v[a] = i % d[a]; v[b] = j; v[cz] = wr[cz] ? mod(Math.round(zi * d[cz] / 128), d[cz]) : Math.round(zi / 127 * (d[cz] - 1)); const fr = st.frames[v[0] + d[0] * (v[1] + d[1] * v[2])]; if (!fr) continue;
        const cx = px(along(i, d[a], wr[a])), cy = py(along(j, d[b], wr[b])), on = near && nearest(p[a], i, d[a], wr[a]) && nearest(p[b], j, d[b], wr[b]);
        if (on) { g.fillStyle = '#ffd88a'; g.fillRect(cx - cw / 2 - 2, cy - ch / 2 - 2, cw + 4, ch + 4); }
        drawWave(g, fr, cx - cw / 2, cy - ch / 2, cw, ch, on ? '#111' : k.mut, 1.25);
      }
      const m = o.marks ? o.marks() : null;
      if (m && m.length) { g.strokeStyle = k.ink; g.lineWidth = 2; g.beginPath(); m.forEach((/** @type {number[]} */ q1, /** @type {number} */ i) => g[i ? 'lineTo' : 'moveTo'](clamp(px(q1[a]), 11, W - 11), clamp(py(q1[b]), 11, H - 11))); g.stroke();
        m.forEach((/** @type {number[]} */ q1, /** @type {number} */ i) => { const x = clamp(px(q1[a]), 11, W - 11), y = clamp(py(q1[b]), 11, H - 11); g.fillStyle = '#ffd88a'; g.fillRect(x - 10, y - 10, 20, 20); g.strokeStyle = '#111'; g.lineWidth = 1.5; g.strokeRect(x - 10, y - 10, 20, 20); g.fillStyle = '#111'; g.font = '700 12px "Avenir Next", system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(String(i + 1), x, y + 4); g.textAlign = 'left'; }); }
      if (!m || !m.length || heard()) dot(g, clamp(px(m && m.length ? q[a] : p[a]), 9, W - 9), clamp(py(m && m.length ? q[b] : p[b]), 9, H - 9), m && m.length ? 6 : 9);
      if (s.at) kit.cross(g, clamp(s.cursor.x * W, 9, W - 9), clamp(s.cursor.y * H, 9, H - 9), 12); else if (!o.press) { s.cursor.x = px(p[a]) / W; s.cursor.y = py(p[b]) / H; }
    };
    return s;
  };
  const nearest = (/** @type {number} */ v, /** @type {number} */ i, /** @type {number} */ n, /** @type {boolean} */ r) => (r ? mod(Math.round(v * n / 128), n) === i : Math.round(v / 127 * (n - 1)) === i);
  /** the wave that sounds, big */
  const wave = () => { const s = h('canvas.ln-wave', { role: 'img', 'aria-label': msg('lesson-notes-the-wave-you-hear') }); let was = ''; s.paint = () => { const st = set(), p = heard() || at(), wr = wraps(), near = !!(A.roomCube().op.rule | 0), key = [s.clientWidth, st && st.name, p.map(v => Math.round(v * 2)), wr, near, kit.ink().bg].join(); if (key === was || !st) return; const f = kit.fit(s); if (!f) return; was = key; const k = kit.ink(); f.g.fillStyle = k.bg; f.g.fillRect(0, 0, f.w, f.h); drawWave(f.g, waveAt(st, p, wr, near), 8, 4, f.w - 16, f.h - 8, '#1D5BFF', 3); }; return s; };
  /** the cube standing in space: places joined by a line, and the point on it */
  const solid = (/** @type {() => number[][]} */ marks) => {
    const s = h('canvas.ln-solid', { role: 'img', 'aria-label': msg('lesson-notes-the-places-in-the-cube') }); let was = '';
    s.paint = () => {
      const m = marks(), q = heard(), key = JSON.stringify([s.clientWidth, m, q && q.map(v => Math.round(v)), kit.ink().bg]); if (key === was) return; const f = kit.fit(s); if (!f) return; was = key; const { g, w: W, h: H } = f, k = kit.ink();
      const e = Math.min(H / 2.15, W / 1.9), at3 = (/** @type {number[]} */ v) => { const [x, y, z] = v.map(n => n / 127); return [W / 2 + (x - y) * e * 0.866, H / 2 + ((x + y - 1) / 2 - (z - 0.5)) * e]; };
      g.fillStyle = k.bg; g.fillRect(0, 0, W, H); g.strokeStyle = k.line; g.lineWidth = 1.25;
      for (let i = 0; i < 8; ++i) for (let b = 0; b < 3; ++b) if (!(i >> b & 1)) { const u = [i & 1, i >> 1 & 1, i >> 2 & 1].map(v => v * 127), v = u.slice(); v[b] = 127; const [x0, y0] = at3(u), [x1, y1] = at3(v); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
      g.fillStyle = k.mut; g.font = '600 12px "Avenir Next", system-ui, sans-serif'; for (const [t, v] of /** @type {[string, number[]][]} */ ([['X', [142, 0, 0]], ['Y', [0, 142, 0]], ['Z', [0, 0, 140]]])) { const [x, y] = at3(v); g.fillText(t, x - 4, y + 4); }
      const ps = m.map(at3); g.strokeStyle = k.ink; g.lineWidth = 2; g.beginPath(); ps.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.stroke();
      ps.forEach(([x, y], i) => { g.fillStyle = '#ffd88a'; g.fillRect(x - 8, y - 8, 16, 16); g.strokeStyle = '#111'; g.lineWidth = 1.25; g.strokeRect(x - 8, y - 8, 16, 16); g.fillStyle = '#111'; g.font = '700 11px "Avenir Next", system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(String(i + 1), x, y + 4); g.textAlign = 'left'; });
      if (q) { const [x, y] = at3(q); dot(g, x, y, 6); }
    };
    return s;
  };
  const slider = (/** @type {string} */ lbl, /** @type {number} */ hi, /** @type {() => number} */ get, /** @type {(v: number, quiet: boolean) => void} */ setTo, /** @type {(v: number) => string} */ txt = String) => {
    const f = h('div.ln-dial', null), spec = () => { const v = Math.round(get()); return { control: 'slider', lbl, lo: 0, hi, step: 1, val: v, def: 0, txt: txt(v), opts: { vertical: false, length: 240 } }; };
    root.S88HwControls.attachControl(f, spec(), { update: setTo, format: txt }); f.paint = () => { const s = spec(); live(f, String(s.val) + s.txt, () => f.updateInfoSpec(s)); }; return f;
  };
  const named = (/** @type {string} */ t, /** @type {any} */ x, note = '') => h('figure.ln-fig', null, h('figcaption', null, h('b', null, t), note ? h('span', null, note) : null), x);
  const pathOf = () => { const o = A.roomCube().op, n = (o.drive | 0) - 1, ps = (M.song.tracks[KEYS].patch || {}).paths || []; return n >= 0 && ps[n] ? { n, places: ps[n].places || [] } : null; };
  /** places put in by clicking a face at a depth of your choosing (a path's, a chip's ticks) */
  const places = (/** @type {any} */ o) => {
    let z = 0; const pad = face({ ax: [0, 1], name: o.name + '. The arrows move, Enter puts a place there', z: () => z, marks: o.marks, press: (/** @type {number} */ x, /** @type {number} */ y) => { if (o.on()) o.add([x, y, z]); else c.say(o.first); } });
    const depth = slider('Depth, Z', 127, () => z, v => { z = v; }), box = solid(o.marks), out = kit.button(msg('lesson-notes-take-back-the-last'), () => { if (!locked()) o.del(); }, { icon: 'undo' });
    return { kids: [h('div.lab-bar', null, o.start, out), h('div.ln-two', null, h('div.lv-stack', null, named('Front of the cube', pad, 'X across, Y up'), depth), named('The cube', box, o.word))], paint() { pad.paint(); box.paint(); depth.paint(); off(o.start, locked() || !o.can()); off(out, locked() || !o.drop()); } };
  };

  const KINDS = /** @type {Record<string, () => { kids: any[], paint: () => void }>} */ ({
    slices() { // the point in three squares
      const fs = [[0, 1], [0, 2], [1, 2]].map(([a, b]) => { const f = face({ ax: [a, b], name: 'The point, ' + AX[a] + ' across and ' + AX[b] + ' up. The arrows move it', move: (/** @type {number} */ x, /** @type {number} */ y) => put({ [KEY[a]]: x, [KEY[b]]: y }) }); return [f, named(AX[a] + ' and ' + AX[b], f, AX[a] + ' across, ' + AX[b] + ' up')]; }), big = wave();
      return { kids: [h('div.ln-three', null, ...fs.map(f => f[1])), named('What you hear', big)], paint() { for (const [f] of fs) f.paint(); big.paint(); } };
    },
    wire() { // a path through the cube
      const p = () => { const q = pathOf(); return q ? q.places.map((/** @type {any} */ x) => [x.x || 0, x.y || 0, x.z || 0]) : []; };
      return places({ name: 'The path', word: 'The point walks from 1 on', first: 'Press New path first', start: kit.button(msg('lesson-notes-new-path'), () => ex('cube.path', { k: 0 }), { icon: 'plus' }), on: () => !!pathOf(), can: () => C.when('cube.path', { k: 0 }), marks: p,
        add: (/** @type {number[]} */ q) => { const r = pathOf(); if (r) ex('path.addPlace', { n: r.n, x: q[0], y: q[1], z: q[2] }); }, drop: () => p().length > 1, del: () => { const r = pathOf(); if (r) ex('path.removePlace', { n: r.n, i: r.places.length - 1 }); } });
    },
    frames() { // the waves in their rows: an axis wrapped, the read stepped
      const what = String((c.step().check || {}).cube || ''), f = face({ ax: [0, 1], name: 'The point, X across and Y up. The arrows move it', move: (/** @type {number} */ x, /** @type {number} */ y) => put({ pos: x, posY: y }) }), big = wave();
      const wrap = kit.button(msg('lesson-notes-wrap-x'), () => { uses++; put({ wrapX: A.roomCube().op.wrapX ? 0 : 1 }); }, { icon: 'loop' }), read = kit.seg('Between two waves', [[0, 'Mix'], [1, 'Step']], 0, (/** @type {number} */ v) => { uses++; put({ rule: v }); });
      return { kids: [h('div.lab-bar.low', null, what === 'wrap' ? wrap : kit.group(msg('lesson-notes-between-two-waves'), read)), h('div.ln-two.is-wide', null, named('The waves', f, what === 'wrap' ? 'X across, Y up. Wrapped, the grey goes round to the first again' : 'X across, Y up'), named('What you hear', big))],
        paint() { f.paint(); big.paint(); const o = A.roomCube().op; live(wrap, String(!!o.wrapX), () => wrap.set('Wrap X', 'loop', !!o.wrapX)); live(read, String(o.rule | 0), () => read.set(o.rule | 0)); off(wrap, locked()); } };
    },
    lfo() { // the LFO's shape is a place on a line of shapes
      const line = (/** @type {any} */ L) => Float32Array.from({ length: 64 }, (_, i) => M.lfoShapeAt(L.shape | 0, Math.max(0.001, i / 64), L)), L = () => A.roomCube().lfo;
      const pos = () => { const l = L(), p = M.lfoPlace(l.shape | 0); return (l.shape | 0) === 13 ? +l.pos || 0 : p >= 0 ? M.lfoPlacePos(p) : 0; };
      const names = M.LFO_PLACE_SHAPES.map((/** @type {number} */ i) => title(M.LFO_SHAPES[i])), pick = kit.picker('Shape', M.LFO_PLACE_SHAPES.map((/** @type {number} */ v, /** @type {number} */ i) => ({ id: v, name: names[i], paint: (/** @type {any} */ g, /** @type {number} */ W, /** @type {number} */ H) => drawWave(g, line({ shape: v }), 6, 4, W - 12, H - 8, kit.ink().ink) })), L().shape | 0, (/** @type {number} */ v) => { if (!locked()) ex('lfo.shape', { k: 0, value: v }); }, { cls: 'small.ln-shapes' });
      const between = (/** @type {number} */ v) => { const x = v / 127 * 8, i = Math.min(8, Math.round(x)), a = Math.floor(x), b = Math.min(8, a + 1); return Math.abs(x - i) < 0.04 ? names[i] : names[a] + ' to ' + names[b].toLowerCase() + ', ' + Math.round((x - a) * 100) + '%'; };
      const s = kit.stage({ name: 'Between the shapes: drag, or use left and right', cls: 'ln-strip', grid: [32, 1], ...(() => { const go = (/** @type {number} */ x) => { if (!locked()) C.exec('lfo.pos', { k: 0, value: Math.round(x * 127) }, { merge: 'lesson.lfo' + uses }); }; return { press: (/** @type {number} */ x) => { uses++; go(x); }, drag: go, move: go }; })() });
      const big = h('canvas.ln-wave.is-tall', { role: 'img', 'aria-label': msg('lesson-notes-the-shape-now') }), now = h('p.ln-now', { role: 'status' }); let was = '';
      return { kids: [pick, h('div.lv-stack', null, named('Drag the point between two shapes', s), now, named('The wobble now', big))], paint() {
        const l = L(); if (!l) return; const v = pos(), key = [v, l.shape, s.clientWidth, !!s.at, s.dirty, kit.ink().bg].join(); if (key === was) return;
        const f = kit.fit(s), b = kit.fit(big); if (!f || !b) return; was = key; s.dirty = false; const k = kit.ink();
        f.g.fillStyle = k.bg; f.g.fillRect(0, 0, f.w, f.h); const x = (/** @type {number} */ q) => 14 + q / 127 * (f.w - 28); f.g.strokeStyle = k.line; f.g.lineWidth = 2; f.g.beginPath(); f.g.moveTo(14, f.h / 2); f.g.lineTo(f.w - 14, f.h / 2); f.g.stroke();
        for (let i = 0; i < 9; ++i) { f.g.fillStyle = k.ink; f.g.fillRect(x(M.lfoPlacePos(i)) - 1, f.h / 2 - 9, 2, 18); } dot(f.g, x(v), f.h / 2, 10); if (s.at) kit.cross(f.g, x(v), f.h / 2, 15); else s.cursor.x = v / 127;
        b.g.fillStyle = k.bg; b.g.fillRect(0, 0, b.w, b.h); const w1 = line(l), two = new Float32Array(128); two.set(w1); two.set(w1, 64); drawWave(b.g, two, 8, 6, b.w - 16, b.h - 12, '#1D5BFF', 3);
        live(now, between(v), () => { now.textContent = between(v); }); pick.set(l.shape | 0);
      } };
    },
    harmony() { // the chords as places, each one move from the last
      const MOVES = [['P', 'P', 'Major to minor, or back'], ['L', 'L', 'The leading note moves'], ['R', 'R', 'To the relative'], ['UP', 'Fifth up', 'Five notes higher'], ['DOWN', 'Fifth down', 'Five notes lower']];
      const chs = () => ((M.song.progs || [])[0] || { chords: [] }).chords, nm = (/** @type {any} */ ch) => X.name(ch, M.song), letter = (/** @type {any} */ ch) => X.ROOTS[mod(X.rootPc(ch, M.song), 12)] + (/m$/.test(nm(ch)) ? 'm' : ''), chain = h('ol.ln-chain', { 'aria-label': msg('lesson-notes-the-chords') }), net = h('div.ln-net', null), last = () => chs().length - 1;
      const step = (/** @type {string} */ mv) => { if (!locked() && last() >= 0) { ex('chord.walk', { p: 0, i: last(), move: mv }); U.chords.sel = last(); } }, bs = MOVES.map(([id, t, tip]) => h('button.lv-chord.ln-move', { type: 'button', title: tip, onclick: () => step(id) }, h('b', null, t), h('span', null)));
      const undo = kit.button(msg('lesson-notes-take-back-the-last'), () => { if (!locked()) ex('chord.remove', { p: 0, i: last() }); }, { icon: 'undo' });
      return { kids: [chain, h('div.ln-moves', { role: 'group', 'aria-label': msg('lesson-notes-add-a-chord-one-move-away') }, ...bs), h('div.lab-bar', null, undo), net], paint() {
        const all = chs(), ps = A.progStep ? A.progStep() : -1; off(undo, locked() || all.length < 2);
        live(chain, all.map(nm).join() + ps, () => chain.replaceChildren(...all.map((/** @type {any} */ ch, /** @type {number} */ i) => h('li' + (i === all.length - 1 ? '.is-last' : ''), null, h('b', null, letter(ch)), h('span', null, nm(ch))))));
        live(bs, (all.length ? nm(all[last()]) : '') + locked(), () => bs.forEach((b, i) => { b.disabled = locked(); b.lastChild.textContent = all.length ? msg('lesson-notes-to-chord', { chord: letter(X.walk(all[last()], M.song, MOVES[i][0])) }) : ''; }));
        live(net, all.map(nm).join() + net.clientWidth, () => { const CE = root.S88ChordEditor; if (!CE) return; const path = X.pathOf(all, M.song).map((/** @type {any} */ q, /** @type {number} */ i) => ({ pc: X.rootPc(all[i], M.song), z: q.at[2] ? 1 : 0, idx: i }));
          CE.mountTonnetz(net, { keyPc: mod(M.song.key | 0, 12), scaleSteps: [0, 2, 4, 5, 7, 9, 11], names: X.ROOTS, path, selIdx: all.length - 1, playingIdx: -1 }); net.inert = true; net.setAttribute('aria-hidden', 'true'); }); // (a picture: the buttons walk)
      } };
    },
    rhythm() { // the hat's bar as a place
      const q = () => A.rhythmPlace(C.ctx(), {}), row = () => A.rhythmRow(C.ctx()); let last = '', now = /** @type {any} */ (null);
      const more = kit.button(msg('lesson-notes-more-hits'), () => { if (!locked()) ex('rhythm.density', { d: 1 }); }, {}), less = kit.button(msg('lesson-notes-fewer-hits'), () => { if (!locked()) ex('rhythm.density', { d: -1 }); }, {}), bar = h('div.ln-hits', { role: 'img' }), count = h('p.ln-now', { role: 'status' });
      const go = (/** @type {number} */ x, /** @type {number} */ y) => { if (locked()) return; const p = q(); ex('rhythm.make', { x: x * 127, y: (1 - y) * 127, z: p.at[2], pad: p.row }); };
      const s = kit.stage({ name: 'The drum\'s place: hits across, off the beat up. The arrows move it', cls: 'ln-face', press: go, drag: go, move: go, grid: [16, 8] });
      return { kids: [h('div.lab-bar', null, less, more), h('div.ln-two', null, named(title(((M.song.tracks[0].kit || [])[row().row] || {}).name || 'Drum'), s, 'More hits to the right, more off the beat going up'), h('div.lv-stack', null, count, bar))], paint() {
        const r = row(), ps = A.playStep(0), at0 = ps == null ? -1 : Math.floor(ps) % r.n, key = r.hits.join() + '/' + r.n; off(more, locked() || !C.when('rhythm.density', { d: 1 })); off(less, locked() || !C.when('rhythm.density', { d: -1 }));
        if (key !== last) { last = key; now = q(); s.dirty = true; count.textContent = msg('lesson-notes-hits-in', { count: r.hits.length, steps: r.n }); const on = new Set(r.hits); bar.style.setProperty('--n', String(Math.min(16, r.n))); bar.setAttribute('aria-label', msg('lesson-notes-hits-on', { steps: root.S88L10n.list(r.hits.map((/** @type {number} */ x) => String(x + 1)), { type: 'unit' }) })); bar.replaceChildren(...Array.from({ length: r.n }, (_, i) => h('i' + (on.has(i) ? '.is-hit' : '') + (i % 4 ? '' : '.is-beat')))); bar._at = -1; }
        if (at0 !== bar._at) { if (bar.children[bar._at]) bar.children[bar._at].classList.remove('is-now'); if (bar.children[at0]) bar.children[at0].classList.add('is-now'); bar._at = at0; }
        const k2 = s.clientWidth + kit.ink().bg; if (!s.dirty && s._k === k2) return; const f = kit.fit(s); if (!f) return; s._k = k2; s.dirty = false; const { g, w: W, h: H } = f, k = kit.ink(), RH = w.S88Rhythm, n = Math.min(16, now.n);
        g.fillStyle = k.bg; g.fillRect(0, 0, W, H); // (each place's bar, drawn where it is)
        const cx = W >= 460 ? 5 : 3, cy = 5, bw = W / cx - 14, bh = 14; for (let i = 0; i < cx; ++i) for (let j = 0; j < cy; ++j) { const hit = new Set(RH.read({ a: null, b: null, n }, [127 * (i + 0.5) / cx, 127 * (1 - (j + 0.5) / cy), now.at[2]])); for (let x = 0; x < n; ++x) { g.fillStyle = hit.has(x) ? k.mut : k.grid; g.fillRect(i * W / cx + 7 + x * bw / n, (j + 0.5) * H / cy - bh / 2, Math.max(1, bw / n - 1.5), bh); } }
        const X0 = clamp(now.at[0] / 127 * W, 10, W - 10), Y0 = clamp(H - now.at[1] / 127 * H, 10, H - 10); dot(g, X0, Y0, 9); if (s.at) kit.cross(g, X0, Y0, 14); else { s.cursor.x = now.at[0] / 127; s.cursor.y = 1 - now.at[1] / 127; }
      } };
    },
    chip() { // the chip's ticks as places
      const p = () => { const q = A.roomCube().chip; return !q ? [] : Array.from({ length: q.n }, (_, i) => q.ms.map((/** @type {number[]} */ m) => (m.length ? m[Math.min(i, m.length - 1)] : 0))); };
      return places({ name: 'The chip\'s ticks', word: 'The point jumps from tick to tick', first: 'Press Add a chip first', start: kit.button(msg('lesson-notes-add-a-chip'), () => ex('chip.add'), { icon: 'plus' }), on: () => !!A.roomCube().chip, can: () => C.when('chip.add'), marks: p, add: (/** @type {number[]} */ q) => A.roomChipEdit().add(p().length, q), drop: () => p().length > 1, del: () => A.roomChipEdit().del(p().length - 1) });
    },
  });
  return { el, paint() {
    const q = A.roomCube(); hide(el, !q); if (!q) return; const kind = q.kind === 'wave' ? q.view : q.kind, key = kind + U.room.step;
    if (made !== key) { made = key; part = (KINDS[kind] || KINDS.slices)(); el.replaceChildren(...part.kids); }
    part.paint();
  } };
};
})(window);
