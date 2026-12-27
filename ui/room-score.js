// THE SCORE, as a room: a part of the song, or all of it, as notation on paper, a staff for each sound chosen. Clefs, key, time signature,
// beams, ties and drums are the engraver's (ui/os/music/abc.js, vendor/abc2svg-1.js, which load when this is first opened). The lines are as
// wide as the paper, with as many bars as there is room for, and the notes that sound are lit. A note is pressed to hear and choose
// it; the arrows move it by the key's steps and in time. A sound's own notes are also text, ABC, which can be written or pasted.
// Every change is a command: sel.*, pattern.put, song.meter, section.fitMeter. Fills S88Rooms.made.score.
/* global window, document, Blob, URL, requestAnimationFrame, cancelAnimationFrame, setTimeout, ResizeObserver */
(function () {
'use strict';
const msg = window.S88L10n.t;
const M = window.S88, A = window.S88App, C = window.S88C, P = window.S88Plain, { h, choice } = P, S = () => M.song, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let K = 1.3; // how large the staves are
const LEAST = 0.8, MOST = 3, STEP = 1.2;
const minor = () => /MIN/i.test(String(S().scale || '')), meter = () => { const m = S().meter || {}, num = m.num || 4, den = m.den || 4; return { num, den, label: num + '/' + den, steps: Math.max(1, Math.round(num * 16 / den)) }; };
const LETTER = [0, 0.5, 1, 1.5, 2, 3, 3.5, 4, 4.5, 5, 5.5, 6], degree = n => Math.floor(n / 12) * 7 + LETTER[n % 12]; // (a black key lies between two letters: either may be written)
/** how many half spaces under a staff's top line a pitch is written */
const under = (n, clef) => clef === 'perc' ? (window.S88Abc.DRUM_MAP[n] || { hs: 4 }).hs : 8 - (degree(n) - degree(clef === 'bass' ? 43 : 64));
/** the staff a sound's notes leave least: treble is E4 to F5, bass G2 to A3 */
const clefOf = tr => { if (tr.mode === 3) return 'perc'; let up = 0, down = 0; for (const p of tr.patterns) for (const n of p.notes) { up += Math.max(0, 64 - n.n, n.n - 77); down += Math.max(0, 43 - n.n, n.n - 57); } return down < up ? 'bass' : 'treble'; };

window.S88Rooms.made.score = async (el, g) => {
  await window.S88Rooms.need('room-score.css', 'vendor/abc2svg-1.js'); const Abc = window.S88Abc;
  if (!Abc.onStyle) { const st = h('style'); document.head.append(st); Abc.onStyle = css => { st.textContent += css; }; }
  const { U, nice, color } = g, st = { on: new Set([U.t]), all: false, text: false, draft: null, wrong: '', at: null }, writes = t => S().tracks[t] && S().tracks[t].mode !== 4;
  let lit = [], raf = 0, lines = [], shown = '';

  // ---- the notes of what is shown, each with the place it is written in
  const span = () => { const n = S().sections.length, k = clamp(U.k, 0, n - 1); return st.all ? [0, n] : [k, Math.min(n, k + 1)]; }; // (a song may have no parts yet)
  const from = () => g.secStart(span()[0]) * 16, long = () => { let n = 0; for (let k = span()[0]; k < span()[1]; ++k) n += g.secBars(S().sections[k]) * 16; return n; };
  function notes(t) { const tr = S().tracks[t], q = 16 / g.perBar(tr), out = [], base = from(); for (let k = span()[0]; k < span()[1]; ++k) { const pi = g.patAt(k, t), p = pi >= 0 && tr.patterns[pi], at = g.secStart(k) * 16 - base, len = g.secBars(S().sections[k]) * 16; if (!p) continue;
    for (let off = 0; off < len; off += Math.max(1, p.len * q)) p.notes.forEach((n, i) => { const s = Math.round(n.s * q + off); if (n.s < p.len && s < len) out.push({ s: at + s, n: n.n, l: Math.max(1, Math.min(Math.round(n.l * q), len - s)), v: n.v, w: n.w || '', k, t, p: pi, i }); }); }
    return out.sort((a, b) => a.s - b.s || a.n - b.n); }
  const parts = () => [...st.on].filter(writes).sort((a, b) => a - b).map(t => ({ t, notes: notes(t), isDrums: S().tracks[t].mode === 3, clef: clefOf(S().tracks[t]) }));

  // ---- a note is chosen in its pattern, as the note editor chooses it, so both show the same one
  const aim = o => { U.t = o.t; U.k = o.k; A.U.track = o.t; A.U.roll.editCell = { k: o.k, t: o.t, p: o.p, existing: true }; }, run = (id, args, merge) => C.exec(id, args || {}, merge ? { merge } : {});
  const chosen = () => { const a = st.at, sel = A.U.roll.sel || [], p = a && S().tracks[a.t] && S().tracks[a.t].patterns[a.p]; return p && A.U.roll.selKey === a.t + ':' + a.p && sel.length === 1 && p.notes[sel[0]] ? { ...a, i: sel[0], note: p.notes[sel[0]] } : null; };
  const hear = o => g.heard(o.t, (o.note || o).n, (o.note || o).v);
  function take(o) { st.at = { t: o.t, k: o.k, p: o.p, off: o.s }; aim(o); run('sel.set', { idxs: [o.i] }); hear(o); ring(); tell(); }
  function move(ds, dn) { const o = chosen(); if (!o) return; aim(o); const q = 16 / g.perBar(S().tracks[o.t]); if (!C.can('sel.move', { ds, dn, exact: true })) return; run('sel.move', { ds, dn, exact: true }, 'score.move'); st.at.off += ds * q; const now = chosen(); if (now && dn) hear(now); g.paint(); }
  /** the next pitch of the key up or down */
  const step = d => { const o = chosen(); if (!o) return 0; if (S().tracks[o.t].mode === 3) return d; const tr = S().tracks[o.t], per = M.perOctave(S(), tr); for (let n = d; Math.abs(n) < per; n += d) if (M.inScale(o.note.n + n, { ...S(), key: S().key || 0 }, tr)) return n; return d; };

  // ---- how large it is: the lines are written again for the size, so nothing goes out at the side
  let widest = MOST; // (the size at which one bar fills the line)
  const larger = () => K < Math.max(1.3, Math.min(MOST, widest)) - 0.01, smaller = () => K > LEAST + 0.01;
  /** what goes up and down: the paper, or on a phone the whole room */
  const scroller = () => (paper.scrollHeight > paper.clientHeight + 1 ? paper : el);
  /** the notes written there now, each with the sound and the time it is of: a line holds others once it is written again */
  const written = () => lines.flatMap(l => [...l.row.querySelectorAll('.score-note')].map(e => {
    const r = e.getBoundingClientRect();
    return { t: l.p.t, s: +e.dataset.s0, x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }));
  /** so many times as large, with the note that was nearest X0, Y0 of the window at Y's height now */
  function resize(times, x, y, x0 = x, y0 = y) {
    if (times === 1) return void (scroller().scrollTop += y0 - y);
    if (times > 1 ? !larger() : !smaller()) return;
    const nearest = (l, far) => l.reduce((a, b) => (a && far(a) <= far(b) ? a : b), null);
    const note = y == null ? null : nearest(written(), q => Math.hypot(q.x - x0, q.y - y0));
    K = clamp(K * times, LEAST, times > 1 ? Math.max(1.3, Math.min(MOST, widest)) : MOST);
    draw();
    // (one held over a barline may begin elsewhere now: the nearest in time then)
    const now = note && nearest(written().filter(q => q.t === note.t), q => Math.abs(q.s - note.s));
    if (now) scroller().scrollTop += now.y - note.y + y0 - y;
  }

  // ---- the paper
  const paper = h('div', { class: 'paper', tabindex: 0, role: 'application', 'aria-label': msg('score-score-press-a-note-to-choose'), 'data-scroll': 'score' });
  const bar = h('div', { class: 'rbar pairs' }), mid = h('div', { class: 'mid fill' }, paper), status = h('span', { class: 'pl-sr', 'aria-live': 'polite', style: { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)' } }); el.append(bar, mid, status);
  const put = (box, svg) => { box.innerHTML = svg; return box.firstElementChild; }; // (the engraver's own drawing, made here from numbers)
  function engrave() {
    const W = paper.clientWidth - parseFloat(getComputedStyle(paper).paddingLeft) * 2 - 4, all = parts(), m = meter(), total = long(), start = from(), key = S().key || 0, mode = minor(); lines = []; lit = [];
    if (W < 60) return; if (!all.length || !total) { /* (a part with nothing in it is its staves, and rests) */ paper.replaceChildren(h('p', { class: 'rnone' }, msg('score-no-notes-in-this-part-write'))); return; }
    const sig = p => [0, 1].map(first => Abc.engraveLine([{ notes: [], isDrums: p.isDrums, clef: p.clef }], { key, minor: mode, scale: K, ...(first ? { meter: m.label } : {}) })), sigs = all.map(sig), sw = Math.ceil(Math.max(...sigs.flat().map(r => r ? r.sigWidth : 0)));
    const o = { start, steps: total, barSteps: m.steps, key, minor: mode }, shift = p => p.notes.map(n => ({ ...n, s: n.s + start })), need = Math.max(6, ...all.map(p => Abc.lineStep([{ ...p, notes: shift(p) }], o) || 0)) * m.steps + 16, room = (W - sw) / K, most = Math.max(1, Math.ceil(total / m.steps)); let n = clamp(Math.floor(room / need), 1, most); widest = (W - sw) / need; if (most > n && n > 2 && n % 2) n--; const wide = Math.min(room / n, 660) / m.steps * 16;
    const box = document.createDocumentFragment();
    // (bars are counted from the song's first: a part that starts inside one has a short bar first, and lines break at barlines)
    const lead = start % m.steps; for (let b = 0; b * m.steps - lead < total; b += n) { const at = Math.max(0, b * m.steps - lead), steps = Math.min((b + n) * m.steps - lead, total) - at, sys = h('div', { class: 'sys' + (all.length > 1 ? '' : ' one') }, h('span', { class: 'bn', style: { left: sw + 4 + 'px' } }, String(Math.floor((start + at) / m.steps) + 1)));
      all.forEach((p, j) => { const near = shift(p).filter(q => q.s < start + at + steps && q.s + q.l > start + at).map(q => q.s >= start + at ? q : { ...q, s: start + at, l: q.s + q.l - start - at }), r = Abc.engraveLine([{ notes: near, isDrums: p.isDrums, clef: p.clef }], { ...o, start: start + at, steps, barWidth: wide, scale: K }), z = sigs[j][b ? 0 : 1]; if (!r || !z) return;
        const up = Math.max((b || all.length < 2 ? 42 : 54) * K, r.staves[0] + 8 * K, z.staves[0]), down = Math.max(20 * K, r.height - r.staves[0] + 4, z.height - z.staves[0]), a = r.cut(r.staves[0] / K - up / K, (up + down) / K), c = z.cut(z.staves[0] / K - up / K, (up + down) / K, sw / K), row = h('div', { class: 'staff', style: { '--c': color(p.t), height: up + down + 'px' } }), left = h('div', { style: { width: sw + 'px', flex: 'none' } }), right = h('div'); put(left, c.sig); put(right, a.svg);
        if (all.length > 1 && !b) row.append(h('span', { class: 'nm' }, nice(S().tracks[p.t].name))); row.append(left, right); sys.append(row); const line = { row, p, r, sw, up, from: start + at, to: start + at + steps }; lines.push(line);
        for (const e of right.querySelectorAll('.score-note')) lit.push({ e, a: +e.dataset.s0, b: +e.dataset.s1 }); row.addEventListener('click', ev => press(ev, line)); });
      box.append(sys); }
    const keep = paper.scrollTop; paper.replaceChildren(box); paper.scrollTop = keep; }
  const across = (l, s) => { const m = l.r.marks, i = m.findIndex(q => q[0] > s), a = m[i < 0 ? m.length - 1 : i - 1]; return a ? l.sw + a[1] + 2 : null; }, high = (l, n) => l.up + (under(n, l.p.clef) * 3 - 24) * K;
  function press(ev, l) { const e = ev.target.closest('.score-note'); if (!e) return; const s = +e.dataset.s0 - from(), y = ev.clientY - l.row.getBoundingClientRect().top, near = l.p.notes.filter(n => n.s <= s && n.s + n.l > s && (n.s === s || !l.p.notes.some(q => q.s === s && q.n === n.n))); if (near.length) { paper.focus({ preventScroll: true }); take(near.reduce((a, b) => Math.abs(high(l, b.n) - y) < Math.abs(high(l, a.n) - y) ? b : a)); } }
  function ring() { paper.querySelectorAll('.ring').forEach(e => e.remove()); const o = chosen(); if (!o) return; const all = lines.filter(l => l.p.t === o.t).flatMap(l => l.p.notes.filter(n => n.i === o.i && n.p === o.p && n.s + from() >= l.from && n.s + from() < l.to).map(n => ({ l, n }))); if (!all.length) return; const near = all.reduce((a, b) => Math.abs(b.n.s - o.off) < Math.abs(a.n.s - o.off) ? b : a), x = across(near.l, near.n.s + from()); if (x == null) return; st.at.off = near.n.s; st.at.k = near.n.k;
    const e = h('i', { class: 'ring', style: { left: x + 'px', top: high(near.l, near.n.n) + 'px' } }); near.l.row.append(e); }
  const tell = () => { const o = chosen(); if (o) status.textContent = msg('score-step', { note: (S().tracks[o.t].mode === 3 ? g.padsOf(S().tracks[o.t])[o.note.n] : M.noteName(o.note.n)), step: (o.note.s + 1) }); };

  // ---- the text of the chosen sound's notes
  const mine = () => { const t = writes(U.t) ? U.t : [...st.on].find(writes), pi = t == null ? -1 : g.patAt(clamp(U.k, 0, S().sections.length - 1), t); return pi < 0 ? null : { t, k: U.k, p: pi, pat: S().tracks[t].patterns[pi] }; };
  const opts = (tr, m) => ({ title: nice(tr.name), key: S().key || 0, minor: minor(), bpm: S().bpm, meter: m.label, barSteps: m.steps, isDrums: tr.mode === 3, clef: clefOf(tr) });
  const words = () => { const o = mine(); return o ? Abc.patternToAbc(o.pat, opts(S().tracks[o.t], meter())) : ''; };
  function write() { const o = mine(); if (!o) return; let got = null; try { got = Abc.abcToPattern(st.draft); } catch (e) { got = null; } if (!got || !got.notes || !got.notes.length) { st.wrong = msg('score-no-notes-read'); draw(); return; }
    const p = JSON.parse(JSON.stringify(o.pat)), len = clamp(got.len || p.len, 1, 256); delete p.shaped; const pads = g.padsOf(S().tracks[o.t]).length, good = got.notes.filter(n => n.s < len && (S().tracks[o.t].mode !== 3 || n.n < pads)); if (!good.length) { st.wrong = msg('score-none-on-this-kit'); draw(); return; } aim(o); run('pattern.put', { pattern: { ...p, len, notes: good } }); st.draft = null; st.wrong = ''; g.say(msg('score-notes-written-in', { count: good.length })); g.paint(); }
  function textBox() { const o = mine(); if (!o) return h('div', { class: 'text rcard' }, h('p', null, msg('score-this-sound-has-no-notes-in'))); const area = h('textarea', { 'aria-label': msg('score-notes-as-abc'), 'data-k': 'abc', spellcheck: 'false', oninput: e => { st.draft = e.target.value; } }); area.value = st.draft ?? words(); area.addEventListener('keydown', e => e.stopPropagation());
    return h('div', { class: 'text rcard' }, [...st.on].filter(writes).length > 1 ? h('select', { class: 'pl-pick', 'aria-label': msg('score-whose-notes'), 'data-k': 'whose', onchange: e => { U.t = [...st.on].filter(writes).sort((a, b) => a - b)[e.target.selectedIndex]; st.draft = null; g.paint(); draw(); } }, [...st.on].filter(writes).sort((a, b) => a - b).map(t => h('option', { selected: t === o.t }, nice(S().tracks[t].name)))) : h('h3', null, nice(S().tracks[o.t].name)), h('p', { role: st.wrong ? 'alert' : null }, st.wrong || msg('score-abc-notation-change-it-or-paste')), area, h('div', { class: 'go' }, h('button', { type: 'button', class: 'pl-b', 'data-k': 'write', onclick: () => { st.draft = area.value; write(); } }, msg('score-write-it-in')), h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'asitis', onclick: () => { st.draft = null; st.wrong = ''; draw(); } }, msg('score-as-it-was')))); }
  /** what is shown, as one drawing on pages */
  function save() { const m = meter(), all = parts().filter(p => p.notes.length), key = Abc.keyNameOf(S().key || 0, minor()); if (!all.length) return; const text = ['X:1', 'T:' + nice(S().name || 'Score'), 'M:' + m.label, 'L:1/16', 'Q:1/4=' + Math.round(S().bpm), 'K:' + (all.some(p => p.isDrums) ? 'C' : key)]; all.forEach((p, i) => text.push(`V:${i + 1} name="${nice(S().tracks[p.t].name).replace(/"/g, '')}" clef=${p.clef}`));
    all.forEach((p, i) => text.push('V:' + (i + 1), ...(p.isDrums ? [] : ['K:' + key]), ...Abc.patternToAbc({ len: long(), notes: p.notes }, opts(S().tracks[p.t], m)).split('\n').filter(l => l.startsWith('%%') || l.trim() && !/^[XTMQLK]:/.test(l))));
    const a = h('a', { href: URL.createObjectURL(new Blob([Abc.svgFile(text.join('\n'))], { type: 'image/svg+xml' })), download: nice(S().name || 'Score') + ' score.svg' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); }

  // ---- the page
  function draw() {
    const m = meter(), secs = S().sections, act = document.activeElement, was = act && bar.contains(act) ? act.dataset.k : null, set = a => { g.act('song.meter', a); g.paint(); }, k = clamp(U.k, 0, secs.length - 1), odd = !st.all && S().tracks.some((tr, t) => { const p = g.patAt(k, t); return p >= 0 && writes(t) && (tr.patterns[p].len * 16 / g.perBar(tr)) % m.steps; });
    bar.replaceChildren(...[window.S88Rooms.title(msg('score-score')), h('div', { class: 'who whole', role: 'group', 'aria-label': msg('score-sounds') }, S().tracks.map((tr, t) => writes(t) && h('button', { type: 'button', class: 'pl-b', 'data-k': 'staff' + t, 'aria-pressed': String(st.on.has(t)), style: { '--c': color(t) }, onclick: () => { if (st.on.has(t)) { if (st.on.size < 2) return; /* (one is always shown) */ st.on.delete(t); if (U.t === t) U.t = [...st.on][0]; } else { st.on.add(t); U.t = t; } st.draft = null; g.paint(); draw(); } }, nice(tr.name))).filter(Boolean)), h('span', { class: 'sp' }),
      choice(msg('score-shows'), [[false, msg('score-one-part')], [true, msg('score-whole-song')]], st.all, v => { st.all = v; draw(); }), !st.all && h('select', { class: 'pl-pick', 'aria-label': msg('score-part'), 'data-k': 'part', onchange: e => { U.k = e.target.selectedIndex; st.draft = null; g.paint(); draw(); } }, secs.map((_, i) => h('option', { selected: i === k }, (i + 1) + ' ' + g.secName(i)))),
      h('label', null, msg('score-metre'), h('select', { class: 'pl-pick sm', 'aria-label': msg('score-beats-in-a-bar'), 'data-k': 'beats', onchange: e => set({ num: e.target.selectedIndex + 1 }) }, Array.from({ length: 32 }, (_, i) => h('option', { selected: i + 1 === m.num }, String(i + 1)))), h('select', { class: 'pl-pick sm', 'aria-label': msg('score-what-note-a-beat-is'), 'data-k': 'unit', onchange: e => set({ den: [1, 2, 4, 8, 16][e.target.selectedIndex] }) }, [1, 2, 4, 8, 16].map(d => h('option', { selected: d === m.den }, String(d))))),
      h('span', { class: 'size', role: 'group', 'aria-label': msg('score-size') },
        h('button', { type: 'button', class: 'pl-b', 'data-k': 'smaller', title: msg('score-smaller'), 'aria-label': msg('score-smaller'), 'aria-disabled': String(!smaller()), onclick: () => resize(1 / STEP) }, '\u2212'),
        h('button', { type: 'button', class: 'pl-b', 'data-k': 'larger', title: msg('score-larger'), 'aria-label': msg('score-larger'), 'aria-disabled': String(!larger()), onclick: () => resize(STEP) }, '+')),
      odd && h('button', { type: 'button', class: 'pl-b', 'data-k': 'fit', title: msg('score-every-sound-in-this-part-gets'), onclick: () => { g.act('section.fitMeter', { k }); g.paint(); } }, msg('score-fit-notes')),
      h('button', { type: 'button', class: 'pl-b', 'data-k': 'text', 'aria-pressed': String(st.text), onclick: () => { st.text = !st.text; st.draft = null; draw(); } }, msg('score-text')), h('button', { type: 'button', class: 'pl-b', 'data-k': 'save', title: msg('score-save-the-score-as-a-file'), 'aria-haspopup': 'menu', onclick: e => window.S88Plain.menu(e.currentTarget, [{ label: msg('score-a-picture'), note: msg('score-what-is-shown-svg'), go: save }, { label: msg('score-musicxml'), note: msg('score-the-whole-song-for-notation-programs'), go: () => window.S88ExportPage.ask({ mix: false, musicxml: 'written' }).then(r => g.say(r && r.error ? msg('score-not-saved', { error: r.error }) : msg('score-saved', { name: r.name })), x => g.say(msg('score-not-saved', { error: String((x.message || x)) }))) }], { label: msg('app-save') }) }, msg('app-save'))].filter(Boolean));
    window.S88Rooms.pairs(bar);
    if (was) { const e = bar.querySelector(`[data-k="${CSS.escape(was)}"]`); if (e) e.focus({ preventScroll: true }); }
    const typing = act && act.matches && act.matches('.r-score textarea'); if (!typing || !st.text) { const old = mid.querySelector('.text'); if (old) old.remove(); if (st.text) mid.append(textBox()); }
    engrave(); ring();
    bar.querySelector('[data-k=larger]').setAttribute('aria-disabled', String(!larger()));
  }
  /** drawn again only when what it shows is another thing */
  const sig = () => JSON.stringify([U.k, U.t, S().meter, S().key, S().scale, paper.clientWidth, S().sections.map(q => [q.scene, q.bars, q.repeat]), [...st.on].map(t => S().tracks[t] && S().tracks[t].patterns.map(p => [p.len, p.notes.map(n => [n.s, n.n, n.l])]))]);
  const paint = () => { if (writes(U.t) && !st.on.has(U.t)) st.on = new Set([U.t]); const k = sig(); if (k === shown) return; shown = k; draw(); };
  const hands = [
    window.S88Pinch.on(paper, { can: times => (times > 1 ? larger() : smaller()), by: resize }),
    window.S88Pinch.keys(el, { step: way => resize(STEP ** way), all: () => resize(1.3 / K) }),
  ];
  /** it opens where there is something to read: the chosen sound's next part with notes or, where it has none, what plays from here on */
  function open() {
    const n = S().sections.length, k0 = clamp(U.k, 0, Math.max(0, n - 1)), order = Array.from({ length: n }, (_, i) => (k0 + i) % n), all = S().tracks.map((_, t) => t).filter(writes);
    const has = (k, t) => { const p = g.patAt(k, t); return p >= 0 && !!S().tracks[t].patterns[p]?.notes.length; }, mine = writes(U.t) ? order.find(k => has(k, U.t)) : undefined;
    const k = mine ?? order.find(q => all.some(t => has(q, t))), t = mine != null ? U.t : k != null ? all.find(q => has(k, q)) : writes(U.t) ? U.t : all[0];
    const was = { k: U.k, t: U.t };
    if (k != null) U.k = k; if (t != null) { U.t = t; st.on = new Set([t]); } else st.on = new Set();
    const went = { k: U.k, t: U.t };
    // (closed with nothing else chosen meanwhile, the song is where it was)
    return () => { if (U.k === went.k && U.t === went.t) Object.assign(U, was); };
  }
  let sys = null; const tick = () => { raf = requestAnimationFrame(tick); const s = g.playing() ? g.barNow() * 16 : -1; let first = null; for (const q of lit) { const is = s >= q.a && s < q.b; if (is !== !!q.is) { q.is = is; q.e.classList.toggle('lit', is); } if (is && !first) first = q.e; } const now = first && first.closest('.sys'); if (now && now !== sys) { sys = now; const r = now.getBoundingClientRect(), b = paper.getBoundingClientRect(); if (r.bottom > b.bottom || r.top < b.top) paper.scrollTop += r.top - b.top - 12; } };
  const watch = new ResizeObserver(() => paint()), back = open(); paint(); watch.observe(paper); raf = requestAnimationFrame(tick);
  return { paint, close: () => { cancelAnimationFrame(raf); watch.disconnect(); for (const stop of hands) stop(); back(); }, keys: ev => {
    if (ev.target.closest && ev.target.closest('textarea, select, input') || ev.metaKey || ev.ctrlKey) return false; const o = chosen(); if (!o || !paper.contains(document.activeElement)) return false; const oct = S().tracks[o.t].mode === 3 ? 0 : 12;
    if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') { const d = ev.key === 'ArrowUp' ? 1 : -1; ev.preventDefault(); move(0, ev.shiftKey && oct ? d * oct : step(d)); tell(); return true; }
    if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { ev.preventDefault(); move(ev.key === 'ArrowLeft' ? -1 : 1, 0); tell(); return true; }
    if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); aim(o); run('sel.delete'); g.paint(); return true; }
    if (ev.key === 'Tab') { const l = parts().find(p => p.t === o.t), i = l ? l.notes.findIndex(n => n.i === o.i && n.s === st.at.off) : -1, n = l && l.notes[i + (ev.shiftKey ? -1 : 1)]; if (i < 0 || !n) return false; ev.preventDefault(); take(n); return true; }
    return false; } };
};
})();
