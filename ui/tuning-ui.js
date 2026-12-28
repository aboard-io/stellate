// What a page shows of the song's pitches, wherever it shows them: the line that a tuning is typed on, and the note the song is
// tuned from. The key's menu (ui/daw.js), the tuning room (ui/room-tuning.js) and the lines' menu (ui/lock-pick.js) use them.
//   S88TuningUi.line({ where, now, put, done })   the line. where: 'song' | 'track' | 'lock'; now: the tuning there; put(text) writes it
//   S88TuningUi.from({ act, done })               the reference: the note and its pitch as an info slider, and the pitches people tune to
//   S88TuningUi.short(song)                       it, in as few letters as a bar has room for: A 440
(function (root) {
'use strict';
const msg = root.S88L10n.t, T = root.S88TuningLine, song = () => root.S88.song;
const hz = v => String(Math.round(v * 10) / 10), cents = v => String(Math.round(v * 10) / 10), letter = n => root.S88MusicLabels.noteName(((n % 12) + 12) % 12);
const short = s => { const r = T.reference(s); return letter(r.n) + ' ' + hz(r.hz); };

/** what a tuning is, in a sentence, and why it is wanted */
function says(t) {
  const f = T.facts(t), what = f.n === 1 ? msg('tuning-line-steps-of', { step: cents(f.turn) }) : f.even ? msg('tuning-line-even', { count: f.n, step: cents(f.step), turn: cents(f.turn), whole: f.whole ? 'yes' : 'no' })
    : msg('tuning-line-uneven', { count: f.n, least: cents(f.least), most: cents(f.most), turn: cents(f.turn), whole: f.whole ? 'yes' : 'no' });
  return what + (f.octave && f.octave !== 12 ? ' ' + msg('tuning-line-octave', { keys: f.octave }) : '');
}
function line(o) {
  const { h } = root.S88Plain, id = 'tuning-says-' + o.where, now = T.write(o.now), how = msg('tuning-line-how');
  const told = v => { const no = root.S88C.whyNot('tuning.write', { text: v, where: o.where }); if (no) return [no, true]; const r = T.read(v, { key: song().key || 0, now: o.now });
    return [(r.only && r.ref ? '' : says(r.t)) + (r.ref ? ' ' + msg('tuning-line-from', { note: letter(r.ref.n), hz: hz(r.ref.hz) }) : ''), false]; };
  const out = h('p', { class: 'ch-says', id, 'aria-live': 'polite' }, how);
  const show = v => { const [x, bad] = v === now ? [how, false] : told(v); out.textContent = x; out.classList.toggle('bad', bad); input.setAttribute('aria-invalid', String(bad)); };
  const input = h('input', { class: 'ch-type tu-type', 'data-k': 'tuning:line', type: 'text', value: o.text ?? now, placeholder: S88L10n.t('ui-tuning-ui-19-equal-placeholder'), autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', 'aria-label': msg('tuning-line'), 'aria-describedby': id,
    oninput: e => show(e.target.value),
    // (a file's text has lines, which a line of text would run together)
    onpaste: e => { const text = e.clipboardData?.getData('text') || ''; if (!/\n./.test(text.trim())) return; e.preventDefault(); put(text); },
    onkeydown: e => { e.stopPropagation(); if (e.key === 'Escape' && input.value !== now) { e.preventDefault(); input.value = now; show(now); } if (e.key === 'Enter') { e.preventDefault(); put(input.value); } } });
  const put = text => {
    const [x, bad] = told(text);
    if (bad) { if (!/\n/.test(text)) { const r = T.read(text, { key: song().key || 0, now: o.now }), at = r.word ? input.value.indexOf(r.word, Math.max(0, r.at)) : -1; input.focus(); if (at >= 0) input.setSelectionRange(at, at + r.word.length); } out.textContent = x; out.classList.add('bad'); input.setAttribute('aria-invalid', 'true'); return; }
    if (o.put(text) !== false && o.done) o.done();
  };
  const el = h('div', { class: 'ch-line' }, h('label', null, msg('tuning-line'), input), h('button', { type: 'button', class: 'pl-b', 'data-k': 'tuning:write', onclick: () => put(input.value) }, msg('tuning-line-write')), out);
  if (o.text != null) show(o.text);
  return el;
}

const WAY = 2 / 12; // (two half steps either way along the slider; typed, it goes further)
function from(o) {
  const { h, range } = root.S88Plain, A = root.S88App, box = h('div', { class: 'tu-from' });
  const go = (args, merge) => { const ok = o.act('song.ref', args, merge); if (!merge) { draw(); if (o.done) o.done(); } return ok; };
  const draw = () => {
    const r = T.reference(song()), base = T.hzOf(r.n), lo = Math.min(base * 2 ** -WAY, r.hz), hi = Math.max(base * 2 ** WAY, r.hz), near = A.PITCHES.filter(p => p[0] === r.n);
    const bar = range({ id: 'ref', label: letter(r.n), about: msg('tuning-from-about'), min: lo, max: hi, step: 1, arrow: 1, fine: 0.1, def: base, value: r.hz, marks: near.map(p => [p[1], hz(p[1]) + ' Hz']),
      curve: { to: f => lo * (hi / lo) ** f, from: v => Math.log(v / lo) / Math.log(hi / lo) }, format: v => hz(v) + ' Hz',
      parse: s => { const x = s.trim(), r2 = /^[\d.,]+\s*(hz)?$/i.test(x) ? { ref: { n: r.n, hz: parseFloat(x.replace(',', '.')) } } : T.read(x, { now: null }), ref = r2.ref;
        const no = r2.error || (!ref ? msg('tuning-from-how') : root.S88C.whyNot('song.ref', ref)); if (no) { box.querySelector('.ch-says').textContent = no; return NaN; } setTimeout(() => go(ref)); return NaN; },
      set: (v, id) => go({ n: r.n, hz: Math.abs(v - base) < 0.05 ? base : Math.round(v * 10) / 10 }, 'ref' + id) && mark(), done: () => { mark(); if (o.done) o.done(); } });
    // (a note is typed with letters' keys)
    const typed = bar.typed; bar.typed = first => { typed(first); const i = bar.querySelector('input'); if (i) i.inputMode = 'text'; };
    const chips = A.PITCHES.map(([n, v, why]) => h('button', { type: 'button', class: 'pl-b', 'data-k': 'ref' + n + '-' + v, 'data-n': n, 'data-hz': v, title: why, onclick: () => go({ n, hz: v }) }, letter(n) + ' ' + v));
    const mark = () => { const q = T.reference(song()); chips.forEach(b => { const on = +b.dataset.n === q.n && Math.abs(b.dataset.hz - q.hz) < 0.05; b.classList.toggle('pl-q', !on); b.setAttribute('aria-pressed', String(on)); }); }; mark();
    box.replaceChildren(bar, h('div', { class: 'tu-chips' }, chips), h('p', { class: 'ch-says' }, (!r.own && r.n !== 69 ? msg('tuning-from-key', { note: letter(r.n) }) + ' ' : '') + msg('tuning-from-about')));
  };
  draw(); return box;
}
const run = (id, args, merge) => root.S88C.exec(id, args, merge ? { merge } : {});
/** the song's tuning typed as a line, in a menu of its own. The page has a way into the tuning room (S88Daw.enter), or no room */
function typing(el) {
  const { menu, closeMenu } = root.S88Plain, at = el.isConnected ? el : document.querySelector('[data-k=key-menu]') || document.querySelector('[data-k=song]') || document.body;
  menu(at, [line({ where: 'song', now: song().tuning, put: text => run('tuning.write', { text, where: 'song' }), done: closeMenu }), ...root.S88Daw?.enter ? [{ label: msg('tuning-open-room'), go: () => root.S88Daw.enter('room:tuning') }] : []], { label: msg('tuning-title') });
  requestAnimationFrame(() => document.querySelector('.tu-type')?.focus());
}
/** the part of the key's menu that is about pitch: the reference, and the tuning by its name */
const section = el => [{ head: msg('tuning-from') }, from({ act: run, done: () => { const e = document.querySelector('[data-k=key-menu] small'); if (e) e.textContent = short(song()); } }),
  { label: msg('tuning-title') + '\u2026', note: song().tuning ? nice(song().tuning.name) : msg('tuning-twelve-equal'), go: () => typing(el) }];
const nice = t => root.S88Settings.nice(t);
const api = { line, from, short, says, typing, section };
root.S88TuningUi = api;
})(window);
