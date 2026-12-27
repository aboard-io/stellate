// LESSONS, as rooms: a course (counterpoint, harmony, bass, drums, chords, song form), ear training, and the circle of fifths. What the
// lessons are, and the rules that check what is written, are ui/learn-engine.js and ui/kit/course.js (S88Course.COURSES); the page,
// its boards and its controls are drawn here. What is written in a lesson is kept in this browser; it is put in the song when asked.
//   course:ID, learn:chords, learn:form   a course. learn:ear: ear training. learn:cof: the circle of fifths
//   tut:ID, tutorial:ID                   the card of ui/tutorials/card.js is put up, and the room is left
// Fills S88Rooms.made.learn.
(function (root) {
'use strict';
const msg = window.S88L10n.t;
const Units = window.S88Units;
const { h, icon, slider, menu, choice } = root.S88Plain, need = root.S88Rooms.need, M = root.S88, A = root.S88App, L = () => root.S88Learn, copy = v => JSON.parse(JSON.stringify(v)), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pc = n => ((n % 12) + 12) % 12;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), noteName = n => M.noteName(n), low = s => String(s).toLowerCase(), cap = s => { s = low(s); return s[0] ? s[0].toUpperCase() + s.slice(1) : s; };
/** the lessons' texts name buttons in capitals, and some places of the Studio they were written for; here they are words, and this room's */
const WAS = [[/Choose Hear\./g, 'Hear the example.'], [/Choose Hear\b/g, 'Hear the example'], [/Choose Write\. /g, ''], [/ Choose Show to locate them\./g, ''], [/^On Bass, ([a-z])/, (_, c) => c.toUpperCase()], [/^In Notes, each/, 'Each'], [/In the lane below the hats, try/, 'With Accent and Ghost, try'], [/ on Lower\b/g, ' below'], [/ on Upper\b/g, ' above'], [/The outlined bars are the cello\. The solid bars are the oboe\./, 'The grey bars are the cello. The blue bars are the oboe.'], [/The outlined notes are chords\. The solid line is the bass\./, 'The names on top are the chords. The line you write is the bass.']];
const tidy = s => WAS.reduce((t, [a, b]) => t.replace(a, b), String(s || '')).replace(/\b(?!II\b|III\b|IV\b|VI\b|VII\b|ABC\b)[A-Z]{3,}\b/g, cap);

/** what a lesson may ask of the page: notes on the song's own sounds, and its notes put in the open part */
function hostOf(g) {
  const song = () => M.song, mel = (n = 0) => { const l = song().tracks.map((t, i) => (t.mode !== 3 && t.mode !== 4 ? i : -1)).filter(i => i >= 0); return l.length ? l[(Math.max(0, l.indexOf(g.U.t)) + n) % l.length] : 0; }, drums = () => song().tracks.findIndex(t => t.mode === 3);
  const note = (t, n, ms = 360, v = 100) => { if (t < 0) return; M.start(); M.noteOn(t, n, clamp(Math.round(v), 16, 127)); setTimeout(() => M.noteOff(t, n), ms); };
  /** the sound that chords are for: the one in front if it is not a bass, or the first by its name */
  const keys = () => {
    const l = song().tracks, fits = tr => tr && tr.mode < 3 && !/bass/i.test(tr.name), named = l.findIndex(tr => fits(tr) && /key|chord|piano|organ|pad/i.test(tr.name));
    return fits(l[g.U.t]) ? g.U.t : named >= 0 ? named : Math.max(l.findIndex(fits), mel());
  };
  return { getSong: song, melodicTrack: mel, drums, playNote: note, playDrum: (pad, v) => note(drums(), pad, 180, v),
    /** each list a new pattern of its sound, played by the part that is open: one step of undo. `harmony`: the chords of the lesson,
     *  which the part has from here on, so that its bass goes with them */
    put(lists, name, harmony) {
      const s = song(), O = root.S88Ops, scenes = copy(s.scenes), ops = [];
      const at = Math.max(0, s.scenes.findIndex(x => x.id === s.sections[g.U.k].scene));
      let n = 0;
      for (const q of lists) {
        const t = q.isDrum ? drums() : q.chords ? keys() : mel(n++), tr = s.tracks[t];
        if (!tr) return g.say(msg('learn-no-drums-to-play'));
        // (what is put is what was heard: a sound that follows the chords would move the notes)
        if (!q.isDrum && !tr.patterns.some(p => p.notes.length)) ops.push(O.set(['tracks', t, 'follow'], 'OFF'));
        ops.push(O.set(['tracks', t, 'patterns'], tr.patterns.concat({ name: String(q.name || name).slice(0, 12), len: Math.max(16, Math.ceil((q.len || 64) / 16) * 16), notes: copy(q.notes), mangles: [], lanes: [] })));
        scenes[at].pats[t] = tr.patterns.length;
      }
      const p = s.progs.findIndex(x => x.id === scenes[at].prog);
      if (harmony && p >= 0) ops.push(O.set(['progs', p, 'chords'], harmony), O.set(['progs', p, 'home'], { ...harmony[0] }));
      ops.push(O.set(['scenes'], scenes));
      if (g.edit(ops, 'LESSON ' + name)) g.say(msg('learn-it-is-in-undo-takes-it', { part: g.secName(g.U.k) }));
    } };
}

// ======================================================================= the boards
/** notes on a grid of steps and pitches: a press writes where it lands; the arrows move a cursor and Enter writes there */
function noteBoard(o) {
  const svg = h('div', { class: 'gsv' }), head = h('i', { class: 'now', hidden: true }), names = h('div', { class: 'gnm', 'aria-hidden': 'true' }), box = h('div', { class: 'gpad', tabindex: 0, role: 'application', 'data-k': 'board' }, svg, head), roll = h('div', { class: 'groll' }, names, box), live = h('p', { class: 'sr', 'aria-live': 'polite' }), el = h('div', { class: 'gwrap' }, roll, live), TOP = 26; let v = null, k = 1, H = 22, cur = { i: 0, r: 0 }, over = null, seen = false;
  const X = s => (s - v.from) * k, Y = n => TOP + v.rows.indexOf(n) * H, cell = e => { const b = svg.getBoundingClientRect(), s = v.from + (e.clientX - b.left) / k, r = Math.floor((e.clientY - b.top - TOP) / H), i = v.slots.findIndex(q => s >= q.s && s < q.s + q.l); return i < 0 || r < 0 || r >= v.rows.length ? null : { i, r }; };
  const words = c => { const t = v.slots[c.i], n = v.rows[c.r], b = v.bars.findIndex(q => t.s >= q.s && t.s < q.s + q.l), on = v.notes.some(q => q.n === n && t.s >= q.s && t.s < q.s + q.l); const says = v.say?.(t.s, n);
    return msg('learn-square', { note: noteName(n), bar: b + 1, step: t.s - v.bars[Math.max(0, b)].s + 1, more: says ? 'yes' : 'no', says: says || '', full: on ? 'yes' : 'no' }); };
  const mark = () => { const old = svg.querySelector('.cur'); if (old) old.remove(); const at = over || (box.matches(':focus-visible') ? cur : null); if (!at) return; const t = v.slots[at.i]; svg.firstChild.insertAdjacentHTML('beforeend', `<rect class="cur" x="${X(t.s) + 1.5}" y="${Y(v.rows[at.r]) + 1.5}" width="${t.l * k - 3}" height="${H - 3}" rx="4"></rect>`); };
  box.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const c = cell(e); if (JSON.stringify(c) !== JSON.stringify(over)) { over = c; mark(); } }); box.addEventListener('pointerleave', () => { over = null; mark(); }); box.addEventListener('focus', mark); box.addEventListener('blur', mark);
  box.addEventListener('click', e => { const c = cell(e); if (c) { cur = c; o.press(v.slots[c.i].s, v.rows[c.r]); } });
  box.addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; const go = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (go) { cur = { i: clamp(cur.i + go[0], 0, v.slots.length - 1), r: clamp(cur.r + go[1], 0, v.rows.length - 1) }; over = null; mark(); const x = X(v.slots[cur.i].s); if (x < roll.scrollLeft || x > roll.scrollLeft + roll.clientWidth - 90) roll.scrollLeft = x - 60; } else if (e.key === 'Enter' || e.key === ' ') { over = null; o.press(v.slots[cur.i].s, v.rows[cur.r]); } else return; live.textContent = words(cur); e.preventDefault(); e.stopPropagation(); });
  return { el, draw(next) { v = next; if (!v) return; const room = el.clientHeight - TOP - (v.foot ? 26 : 2), least = Math.min(...v.slots.map(q => q.l)), touch = matchMedia('(pointer: coarse)').matches; H = clamp(Math.floor(room / v.rows.length), touch ? 28 : 17, 30); const wide = v.end - v.from; k = Math.max((roll.clientWidth - 46) / wide, (touch ? 28 : 15) / least); const w = Math.floor(wide * k), bot = TOP + v.rows.length * H, high = bot + (v.foot ? 26 : 0), p = [], line = (way, c) => { const q = way.filter(x => v.rows.includes(x.n)).map(x => { const t = v.slots.find(y => y.s === x.s) || { l: 4 }; return [X(x.s) + t.l * k / 2, Y(x.n) + H / 2]; }); return `<polyline class="${c}" points="${q.map(x => x.join()).join(' ')}"></polyline>`; };
    v.rows.forEach((n, r) => p.push(`<rect class="lane${[1, 3, 6, 8, 10].includes(pc(n)) ? ' b' : ''}${pc(n) === 0 ? ' c' : ''}" x="0" y="${TOP + r * H}" width="${w}" height="${H}"></rect>`)); for (const q of v.shade || []) p.push(`<rect class="root" x="${X(q.s)}" y="${Y(q.n)}" width="${q.l * k}" height="${H}"></rect>`);
    for (const q of v.slots) p.push(`<path class="ln${v.beat && q.s % v.beat ? '' : ' beat'}" d="M${X(q.s)} ${TOP}V${bot}"></path>`); v.bars.forEach(b => p.push(`<path class="ln bar" d="M${X(b.s)} ${TOP}V${bot}"></path><text class="bt ${b.state || ''}" x="${X(b.s) + b.l * k / 2}" y="17">${b.state === 'ok' ? '\u2713 ' : b.state === 'bad' ? '! ' : ''}${esc(b.l * k < 56 ? b.text.replace(/^BAR /, '') : b.text.replace(/^BAR/, 'Bar'))}</text>`));
    const bx = (q, c) => `<rect class="${c}" x="${(X(q.s) + 1.5).toFixed(1)}" y="${Y(q.n) + 1.5}" width="${Math.max(6, q.l * k - 3).toFixed(1)}" height="${H - 3}" rx="${Math.min(6, H / 3)}"></rect>`, tx = (q, c, t) => (t ? `<text class="${c}" x="${X(q.s) + q.l * k / 2}" y="${Y(q.n) + H / 2 + 4.5}">${esc(t)}</text>` : '');
    for (const q of v.ghosts || []) if (q.good && v.rows.includes(q.n)) p.push(bx(q, 'gh'), tx(q, 'ght', q.text)); if (v.way && v.way.length > 1) p.push(line(v.way, 'way')); if (v.back && v.back.length) p.push(line(v.back, 'way back'));
    for (const q of v.notes) if (v.rows.includes(q.n)) p.push(bx(q, 'n ' + q.tone), tx(q, 'nt ' + q.tone, (q.tone === 'bad' ? '! ' : '') + (q.l * k > 34 || q.text.length < 2 ? q.text : ''))); for (const q of v.foot || []) p.push(`<text class="ft ${q.tone}" x="${X(q.s) + 14}" y="${bot + 18}">${esc(q.text)}</text>`);
    svg.innerHTML = `<svg width="${w}" height="${high}">${p.join('')}</svg>`; box.style.width = w + 'px'; box.style.height = high + 'px'; names.style.height = high + 'px'; head.style.top = TOP + 'px'; head.style.height = bot - TOP + 'px'; names.replaceChildren(...v.rows.map((n, r) => h('span', { style: { top: TOP + r * H + 'px', height: H + 'px', 'line-height': H + 'px' } }, noteName(n)))); box.setAttribute('aria-label', msg('learn-places-by-notes-the-arrows-move', { value: o.label(), count: v.slots.length, count2: v.rows.length })); if (!seen && w) { seen = true; cur = { i: 0, r: v.notes.length ? Math.max(0, v.rows.indexOf(v.notes[0].n)) : v.rows.length >> 1 }; } cur.i = clamp(cur.i, 0, v.slots.length - 1); cur.r = clamp(cur.r, 0, v.rows.length - 1); mark(); },
    tick(s) { head.hidden = s < 0; if (s < 0 || !v) return; const x = X(s); head.style.transform = `translateX(${x}px)`; if (x > roll.scrollLeft + roll.clientWidth - 60 || x < roll.scrollLeft) roll.scrollLeft = x - 20; } };
}
/** eight drums by sixteen steps, one bar at a time */
function drumBoard(o) {
  const pads = L().DRUM_PAD_NAMES, cells = pads.map((p, r) => Array.from({ length: 16 }, (_, i) => h('button', { type: 'button', class: i % 4 ? '' : 'beat', 'data-k': 'st' + r + '.' + i, tabindex: r || i ? -1 : 0, onclick: () => o.press(o.bar() * 16 + i, r) }))), el = h('div', { class: 'drums', role: 'group', 'aria-label': msg('learn-drum-steps-the-arrows-move') }, pads.map((p, r) => h('div', { class: 'dr' }, h('span', null, cap(p)), cells[r]))); let now = -1;
  el.addEventListener('keydown', e => { const r = cells.findIndex(x => x.includes(e.target)); if (r < 0) return; const i = cells[r].indexOf(e.target), go = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key]; if (!go) return; e.preventDefault(); e.stopPropagation(); const to = (cells[r + go[0]] || cells[r])[clamp(i + go[1], 0, 15)]; e.target.tabIndex = -1; to.tabIndex = 0; to.focus(); });
  return { el, draw() { const z = o.bar() * 16, hits = o.hits(), m = o.mark(); cells.forEach((row, p) => row.forEach((b, i) => { const x = hits.find(q => q.s === z + i && q.n === p), kind = !x ? '' : x.r >= 2 ? 'roll' : x.a ? 'accent' : x.v <= 50 ? 'ghost' : 'hit', want = m && m.at === z + i && m.n === p; b.className = (i % 4 ? '' : 'beat ') + kind + (want ? ' want' : ''); b.textContent = { accent: '\u25b2', roll: '\u2261' }[kind] || (want ? '!' : ''); b.setAttribute('aria-pressed', String(!!x)); b.setAttribute('aria-label', msg('learn-pad-hint', { name: cap(pads[p]), step: (i + 1), kind: kind || msg('learn-empty-pad'), focus: want ? 'yes' : 'no' })); })); },
    tick(s) { const at = s < 0 ? -1 : Math.floor(s); if (at === now) return; now = at; if (at >= 0 && at >> 4 !== o.bar()) o.turn(at >> 4); cells.forEach(row => row.forEach((b, i) => b.classList.toggle('on', at >= 0 && i === at % 16))); } };
}
/** four places, and the seven chords of the key to put in them */
function chordBoard(o) {
  const R = L().ROMAN_NUMS, key = () => M.song.key || 0, name = x => L().diatonicChordName(x, key()), slots = h('div', { class: 'slots', role: 'group', 'aria-label': msg('learn-your-chords') }), el = h('div', { class: 'picks' }, slots, h('div', { class: 'seven', role: 'group', 'aria-label': msg('learn-the-chords-of', { value: M.NOTE_NAMES[key()] }) }, R.map((r, x) => h('button', { type: 'button', class: 'pl-b', 'data-k': 'ro' + x, onclick: () => o.add(x) }, h('b', null, r), h('span', null, name(x)), h('small',null,L().diatonicChordMidis(x,key()).map(n=>M.NOTE_NAMES[n%12]).join(' ')))))); let now = -1;
  return { el, draw() { const d = o.data(), bad = o.bad(); slots.replaceChildren(...[0, 1, 2, 3].map(i => h('button', { type: 'button', class: (d[i] >= 0 ? 'full' : '') + (bad.includes(i + 1) ? ' bad' : '') + (now === i ? ' on' : ''), 'data-k': 'sl' + i, 'aria-label': msg('learn-place', { index: (i + 1), state: d[i] >= 0 ? 'filled' : 'empty', numeral: R[d[i]] || '', name: d[i] >= 0 ? name(d[i]) : '' }), onclick: () => o.drop(i) }, h('b', null, d[i] >= 0 ? R[d[i]] : String(i + 1)), h('span', null, d[i] >= 0 ? name(d[i]) : '')))); }, tick(s) { now = s < 0 ? -1 : Math.floor(s / 4); [...slots.children].forEach((b, i) => b.classList.toggle('on', i === now)); } };
}
/** the parts of a song in their order, and the ones to add */
function formBoard(o) {
  const row = h('div', { class: 'form', role: 'group', 'aria-label': msg('learn-your-song') }), W = { INTRO: 1, VERSE: 2, CHORUS: 2, BRIDGE: 1.5, OUTRO: 1 }, el = h('div', { class: 'picks' }, row, h('div', { class: 'seven', role: 'group', 'aria-label': msg('learn-parts-to-add') }, o.parts.map(p => h('button', { type: 'button', class: 'pl-b', 'data-k': 'ad' + p, onclick: () => o.add(p) }, icon('plus', 14), cap(p)))));
  return { el, draw() { row.replaceChildren(...o.data().map((p, i) => h('button', { type: 'button', class: 'p-' + low(p), 'data-k': 'fp' + i, style: { flex: W[p] }, 'aria-label': msg('learn-part-take-out', { value: cap(p), index: (i + 1) }), onclick: () => o.drop(i) }, cap(p)))); if (!o.data().length) row.append(h('p', { class: 'soft' }, msg('learn-nothing-yet'))); }, tick() {} };
}

// ======================================================================= the lessons in a row, along the top of every one of these rooms
const PLAY = '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 4l14 8-14 8z"></path></svg>', STOP = '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5 5h14v14H5z"></path></svg>', sign = x => h('i', { class: 'sgn', html: x === 'stop' ? STOP : PLAY });
const steps = (n, now, title, done, go) => h('ol', { class: 'steps', 'aria-label': msg('learn-lessons') }, Array.from({ length: n }, (_, i) => h('li', null, h('button', { type: 'button', class: done(i) ? 'done' : '', 'data-k': 'ls' + i, 'aria-current': i === now ? 'step' : null, 'aria-label': msg('learn-lesson', { index: (i + 1), title: title(i), passed: done(i) ? 'yes' : 'no' }), title: title(i), onclick: () => go(i) }, done(i) ? '\u2713' : String(i + 1)))));
const progress = () => { const p = L().state.progress; for (const k of ['drafts', 'done', 'at', 'pick', 'shown', 'beforeAnswer']) p[k] = p[k] || {}; return p; }, keep = () => L().saveProgress();
const playedBy = g => h('label', { class: 'by' }, h('span', null, msg('learn-played-by')), h('select', { class: 'pl-pick', 'data-k': 'by', onchange: e => { g.U.t = +e.target.value; A.U.track = g.U.t; g.paint(); } }, M.song.tracks.map((t, i) => t.mode !== 3 && t.mode !== 4 ? h('option', { value: i, selected: i === g.U.t }, g.nice(t.name)) : null)));

// Preview lesson instruments on a separate engine. Never repatch the open song.
const voices = {
  counterpoint: ['Oboe', 'Cello'], harmony: ['Pipe organ'], bass: ['Finger bass', 'Tine piano'],
  chords: ['Grand piano'], drums: ['Finger bass'], ear: ['Grand piano'], cof: ['Grand piano']
};
function practice(g, id) {
  const fallback = hostOf(g), names = voices[id];
  if (!root.S88Web || !names) return { ...fallback, stop() {}, close() {}, picker: () => id === 'form' || id === 'drums' ? '' : playedBy(g) };
  let useSong = false, engine, pending, closed = false, turn = 0;
  const held = new Map();
  async function setup() {
    const s = g.blankSong();
    names.forEach((name, i) => {
      const t = s.tracks[i + 1];
      t.patch = root.S88L.patchFrom(root.S88L.presetNamed('patches', name + ', model'));
      t.mode = 0; t.follow = 'OFF';
    });
    s.tracks[0].kit = copy(root.S88L.presetNamed('kits', 'Room kit, model').kit);
    const e = await root.S88Web.engine();
    if (closed) { e.dispose(); return; }
    engine = e;
    if (!await e.call('setSong', M.songForEngine(s))) throw Error(msg('learn-instrument-unavailable'));
    e.node.connect(e.context.destination);
    return e;
  }
  function stop() {
    turn++;
    for (const release of [...held.values()]) release();
  }
  async function note(t, n, ms = 360, v = 100) {
    if (useSong) return fallback.playNote(t,n,ms,v);
    const ticket = turn;
    try {
      const e = await (pending ||= setup());
      if (!e || closed || turn !== ticket) return;
      if (e.context.state === 'suspended') await e.context.resume();
      if (closed || turn !== ticket) return;
      const key = t + '/' + n;
      held.get(key)?.();
      e.call('noteOn', t, n, clamp(Math.round(v), 1, 127));
      const release = () => { clearTimeout(timer); held.delete(key); e.call('noteOff', t, n); };
      const timer = setTimeout(release, ms);
      held.set(key, release);
    } catch {
      if (!closed && !useSong) { stop(); useSong = true; g.say(msg('learn-using-your-song-sounds-for-this')); }
    }
  }
  return { ...fallback, stop, close() { closed = true; stop(); engine?.dispose(); },
    releaseNote: (t,n) => held.get(t+'/'+n)?.(),
    playNote: note, melodicTrack: (n = 0) => useSong ? fallback.melodicTrack(n) : 1 + n % names.length,
    drums: () => useSong ? fallback.drums() : 0,
    playDrum: (pad, v) => useSong ? fallback.playDrum(pad,v) : note(0,pad,220,v),
    picker: () => h('label', { class: 'by' }, msg('learn-sound'), h('select', { class: 'pl-pick', 'data-k': 'by', onchange: e => {
      stop(); useSong = e.target.value !== 'models';
      if (useSong && id !== 'drums') { g.U.t = Number(e.target.selectedOptions[0].dataset.track); A.U.track = g.U.t; }
      g.paint();
    } }, h('option', { value: 'models', selected: !useSong }, id === 'drums' ? msg('learn-room-kit-model') : msg('learn-model', { value: names.join(' + ') })),
    M.song.tracks.map((t,j) => (id === 'drums' ? j === fallback.drums() : t.mode !== 3 && t.mode !== 4) &&
      h('option', { value: 'song-'+j, 'data-track': j, selected: useSong && (id === 'drums' || j === g.U.t) }, msg('learn-song', { name: g.nice(t.name) }))))) };
}
const reading = (name, url) => h('a', { class: 'study-link', href: url, target: '_blank', rel: 'noopener noreferrer' }, name + ' ↗');
const cpStudy = window.S88L10n.table(() => ([
  [msg('learn-find-the-gap'), msg('learn-the-cantus-is-the-fixed-tune'), 'speciesIntro'],
  [msg('learn-make-a-line-you-can-sing'), msg('learn-imagine-singing-your-top-line-without'), 'firstSpecies'],
  [msg('learn-trace-two-paths'), msg('learn-trace-each-voice-with-a-finger'), 'speciesIntro'],
  [msg('learn-listen-for-a-disappearing-voice'), msg('learn-two-moving-fifths-or-octaves-can'), 'firstSpecies'],
  [msg('learn-pass-through-tension'), msg('learn-two-notes-now-fit-above-one'), 'secondSpecies'],
  [msg('learn-find-the-strong-beat'), msg('learn-count-four-little-pulses-per-grey'), 'thirdSpecies'],
  [msg('learn-wait-for-the-release'), msg('learn-prepare-a-stable-note-let-it'), 'fourthSpecies'],
  [msg('learn-choose-where-to-breathe'), msg('learn-a-long-note-makes-space-for'), 'speciesIntro'],
  [msg('learn-shape-a-complete-thought'), msg('learn-choose-a-high-point-and-decide'), 'cantusFirmus']
]));

// Each exercise asks the learner to build a single interval or chord from the bottom.
const lab = window.S88L10n.table(() => ([
  [msg('learn-a-pitch-and-its-octave'),'C4',12,msg('learn-an-octave-has-the-same-letter'),[12],msg('learn-an-octave-keeps-the-name-while')],
  [msg('learn-half-steps-and-whole-steps'),'E4',5,msg('learn-a-half-step-is-one-piano'),[2],msg('learn-e-to-f-is-only-a')],
  [msg('learn-a-major-third'),'C4',7,msg('learn-count-four-half-steps-up-include'),[4],msg('learn-a-major-third-can-give-a')],
  [msg('learn-a-minor-third'),'A3',7,msg('learn-a-minor-third-is-three-half'),[3],msg('learn-a-to-c-is-a-minor')],
  [msg('learn-a-perfect-fifth'),'D4',9,msg('learn-count-five-letters-from-d-including'),[7],msg('learn-the-fifth-is-a-useful-anchor')],
  [msg('learn-build-a-major-chord'),'C4',9,msg('learn-a-triad-stacks-a-third-and'),[4,7],msg('learn-the-root-names-the-chord-the')],
  [msg('learn-turn-major-into-minor'),'C4',9,msg('learn-keep-the-fifth-bring-the-third'),[3,7],msg('learn-changing-just-the-third-changes-the')],
  [msg('learn-first-inversion'),'E4',10,msg('learn-keep-the-letters-of-c-major'),[3,8],msg('learn-c-is-still-the-root-e')],
  [msg('learn-second-inversion'),'G3',11,msg('learn-put-g-at-the-bottom-of'),[5,9],msg('learn-the-fifth-is-in-the-bass')],
  [msg('learn-a-dominant-seventh'),'G3',12,msg('learn-start-with-g-major-add-its'),[4,7,10],msg('learn-b-and-f-form-a-tritone')],
  [msg('learn-a-major-seventh'),'C4',12,msg('learn-add-a-major-third-a-perfect'),[4,7,11],msg('learn-the-major-seventh-sits-close-to')],
  [msg('learn-a-suspended-fourth'),'D4',10,msg('learn-leave-out-the-third-add-the'),[5,7],msg('learn-the-fourth-replaces-the-third-try')]
]));
const able = 'https://learningmusic.ableton.com/';
function theory(el,g) {
  const P = progress(), H = practice(g,'chords');
  let i = clamp(P.at.theory || 0, 0, lab.length-1);
  const open = n => { H.stop(); i = P.at.theory = n; keep(); draw(); };
  function draw() {
    const [title,base,limit,ask,answer,why] = lab[i], key = 'theory:'+i, selected = P.drafts[key] || [];
    const start = 12*(Number(base[1])+1)+'C D EF G A B'.indexOf(base[0]);
    const name = n => i===6 && n===3 ? 'Eb4' : noteName(start+n).replace(/^Gb/,'F♯');
    const play = list => { H.stop(); for (const n of list) H.playNote(H.melodicTrack(0), start+n, 950, 85); };
    const ok = selected.length === answer.length && answer.every(n => selected.includes(n));
    if (ok && !P.done[key]) { P.done[key]=true; keep(); }
    const choose = n => {
      const next = selected.includes(n) ? selected.filter(x=>x!==n) : selected.concat(n);
      P.drafts[key]=next; keep(); play([0,...next]); draw();
    };
    const wrong = selected.find(n=>!answer.includes(n));
    const message = ok ? why : wrong ? msg('learn-wrong-note', { note: name(wrong), count: wrong }) :
      msg('learn-choose-more', { count: answer.length - selected.length });
    const focus = el.contains(document.activeElement) && document.activeElement.dataset.k;
    const nav = h('div',{class:'rbar'},window.S88Rooms.title(msg('learn-build-a-chord')),steps(lab.length,i,j=>lab[j][0],j=>P.done['theory:'+j],open),H.picker());
    const link = i<5 ? 'https://www.musictheory.net/lessons/31' : able+'advanced-topics/'+(i<7?'diatonic-triads':i<9?'inversions':i<11?'seventh-chords':'voicings')+'.html';
    const prompt = h('section',{class:'rcard ask'},h('h3',null,title),h('p',{class:'task'},ask),
      h('p',null,msg('learn-the-number-on-each-key-counts', { base })),
      reading(i<5?msg('learn-musictheory-net-intervals'):msg('learn-ableton-explore-chords'),link));
    const action = (label,k,onclick,go) => h('button',{type:'button',class:'pl-b'+(go?' go':''),'data-k':k,onclick},label);
    const work = h('section',{class:'rcard chord-lab'},
      h('div',{class:'lacts'}, action(msg('learn-hear-target'),'target',()=>play([0,...answer])),action(msg('learn-hear-mine'),'mine',()=>play([0,...selected])),
        action(msg('learn-clear'),'clear',()=>{ H.stop(); P.drafts[key]=[];keep();draw(); })),
      h('h3',null,[0,...selected.slice().sort((a,b)=>a-b)].map(name).join('   ·   ')),
      h('div',{class:'lab-keys'},Array.from({length:limit+1},(_,n)=>h('button',{type:'button',class:'pl-b','data-k':'pitch'+n,
        'aria-pressed':String(!n || selected.includes(n)), onclick:()=>n?choose(n):play([0])},h('b',null,name(n)),h('small',null,n?'+'+n:msg('learn-bass'))))),
      h('p',{role:'status',class:'said'+(ok?' ok':wrong?' bad':'')},message),
      h('div',{class:'lacts'},i>0 && action(msg('learn-back'),'back',()=>open(i-1)),ok && action(msg('learn-put-it-in-the-song'),'put',()=>H.put([{ name:title, chords:true, len:16, notes:[0,...answer].map(n=>({ s:0, n:start+n, l:16, v:92 })) }], title.toUpperCase())),
        ok && (i+1<lab.length ? action(msg('learn-next-lesson'),'next',()=>open(i+1),true) : action(msg('learn-write-my-first-song'),'first',()=>g.enter('learn:first'),true))));
    el.replaceChildren(nav,h('div',{class:'fill lesson'},prompt,work));
    if(focus) el.querySelector('[data-k="'+focus+'"]')?.focus({preventScroll:true});
  }
  draw(); steppable(lab.length, () => i, open); return {paint(){},close:()=>H.close()};
}
const deeper = window.S88L10n.table(() => ({
  bass: [msg('learn-sing-the-lowest-note-then-listen'), msg('learn-mute-the-melody-in-your-mind'), msg('learn-a-fifth-adds-a-second-pitch'), msg('learn-a-chord-tone-can-connect-the'), msg('learn-the-octave-keeps-the-same-letter'), msg('learn-aim-at-the-next-root-the'), msg('learn-trace-a-path-between-roots-short'), msg('learn-count-the-spaces-between-the-kicks'), msg('learn-an-accent-changes-emphasis-a-slide')],
  harmony: [msg('learn-name-the-lowest-note-first-compare'), msg('learn-follow-one-voice-across-the-grid'), msg('learn-root-position-means-the-root-is'), msg('learn-trace-each-pair-of-voices-fifths'), msg('learn-a-common-tone-belongs-to-both'), msg('learn-an-inversion-moves-a-different-chord'), msg('learn-a-cadence-is-punctuation-stop-just'), msg('learn-a-seventh-adds-a-fourth-sound'), msg('learn-sing-the-highest-line-first-keep')],
  drums: [msg('learn-count-the-kick-with-your-foot'), msg('learn-clap-on-two-and-four-can'), msg('learn-the-hat-divides-the-beat-change'), msg('learn-ghost-notes-are-quiet-hits-that'), msg('learn-swing-delays-the-second-note-of'), msg('learn-half-time-moves-the-main-snare'), msg('learn-clap-the-repeating-pattern-while-your'), msg('learn-find-where-the-kick-avoids-the'), msg('learn-the-fill-points-to-the-next')],
  chords: [msg('learn-a-chord-sounds-several-pitches-together'), msg('learn-compare-the-pull-of-the-last'), msg('learn-listen-for-notes-shared-by-neighbouring'), msg('learn-starting-on-a-different-chord-can'), msg('learn-try-singing-a-single-note-over'), msg('learn-choose-your-ending-first-leave-a')],
  form: [msg('learn-an-intro-can-teach-the-pulse'), msg('learn-give-the-chorus-a-sound-that'), msg('learn-bring-back-a-familiar-section-keep'), msg('learn-a-bridge-creates-distance-from-the'), msg('learn-choose-a-clean-stop-or-let')]
}));
const routes = {harmony:'advanced-topics/voicings',drums:'make-beats/make-beats',bass:'make-basslines/make-basslines',chords:'advanced-topics/diatonic-triads',form:'song-structure/song-structure'};

async function course(el, g, id) {
  await need('learn-engine.js', 'kit/course.js'); const E = root.S88Course, c = E.COURSES[id]; if (!c) throw new Error(msg('learn-there-is-no-course-called', { id }));
  if (!['chords', 'form'].includes(id) && !L().state.courses[id]) { const r = await fetch('spl/courses/' + id + '.spl'); if (!r.ok) throw new Error(msg('learn-its-lessons-are-not-here')); L().state.courses[id] = L().parseCourseSpl(id, await r.text()); }
  if (!el.isConnected) return {};   // (closed while its files came)
  const n = c.phases().length, H = practice(g, id), past = new Map(), P = progress(); let lastMessage = '', helpKey = '', i = clamp(P.at[id] || 0, 0, n - 1), d = null, r = null, fresh = true, playing = '', board = null, score = false, gone = false, at = 0; if (c.bar) c.bar = 0;
  const bar = h('div', { class: 'rbar' }), ask = h('section', { class: 'rcard ask', 'data-scroll': 'ask' }), tools = h('div', { class: 'ltools' }), acts = h('div', { class: 'lacts' }), foot = h('div', { class: 'legend' }), sheet = h('div', { class: 'score' }), place = h('div', { class: 'board' }), said = h('p', { class: 'said', role: 'status' });
  el.append(bar, h('div', { class: 'fill lesson' }, ask, h('section', { class: 'rcard work', 'aria-label': msg('learn-your-work') }, acts, said, tools, place, foot, sheet)));
  const key = () => (c.key ? c.key(i) : id + ':' + i), stop = () => { L().stopLearnPlayback(); H.stop(); }, B = (label, k, go, o = {}) => h('button', { type: 'button', class: 'pl-b' + (o.go ? ' go' : ''), 'data-k': k, disabled: o.off || null, 'aria-pressed': o.on == null ? null : String(o.on), onclick: go }, o.icon && sign(o.icon), label);
  const write = (x, revealed = false) => { const k = key(); if (revealed && P.shown[k]) return;
    if (revealed) P.beforeAnswer[k] = copy(d);
    if (!past.has(k)) past.set(k, []); past.get(k).push({ draft: copy(d), revealed: P.shown[k] }); P.shown[k] = revealed; lent?.wrote(); if (past.get(k).length > 60) past.get(k).shift(); P.drafts[k] = x; keep(); if (playing) stop(); draw(); };
  const play = which => { if (playing === which) return stop(); const s = c.sound(i, d, which); if (!s) return; if (g.playing()) g.play(); stop(); playing = which; L().scheduleSequence('lesson', s.play(H), { bpm: s.bpm, totalSteps: s.end, onTick: t => { at = t; if (!gone) board.tick(t >= s.end ? -1 : t); }, onStop: () => { playing = ''; at = 0; lent?.changed(); if (!gone) { board.tick(-1); draw(); } } }); draw(); };
  const hit = (s, p) => { const x = copy(d), t = c.tool, at = x.hits.findIndex(q => q.s === s && q.n === p), kind = q => (q.r >= 2 ? 'roll' : q.a ? 'accent' : q.v <= 50 ? 'ghost' : 'hit'), again = at >= 0 && kind(x.hits[at]) === t; if (at >= 0) x.hits.splice(at, 1); if (!again) { const q = { s, n: p, l: 1, v: t === 'accent' ? 120 : t === 'ghost' ? 36 : 96 }; if (t === 'accent') q.a = 1; if (t === 'roll') q.r = 3; x.hits.push(q); H.playDrum(p, q.v); } return x; };
  const press = (s, x) => { if (playing) { const was = playing; stop(); if (was === 'example') return; } write(id === 'drums' ? hit(s, x) : c.touch(i, copy(d), s, x, H)); };
  function make() { board = c.board === 'drums' ? drumBoard({ press, bar: () => c.bar, turn: b => { c.bar = b; draw(); }, hits: () => (playing === 'example' ? c.phases()[i].exHits : d.hits), mark: () => (!fresh && !playing && r.mark) || null })
    : c.board === 'chords' ? chordBoard({ data: () => (playing === 'example' ? c.answer(i) : d), bad: () => (playing ? [] : r.bad), add: x => { const q = d.slice(), at = q.indexOf(-1); if (at < 0) { q.shift(); q.push(x); } else q[at] = x; c.strike(x, H); write(q); }, drop: k => { if (d[k] >= 0) write(d.map((x, j) => (j === k ? -1 : x))); } })
    : c.board === 'form' ? formBoard({ parts: c.parts, data: () => d, add: p => { if (d.length < 12) write(d.concat(p)); }, drop: k => write(d.filter((_, j) => j !== k)) }) : noteBoard({ press, label: () => c.name }); place.replaceChildren(board.el); }
  function open(k) { stop(); i = k; P.at[id] = i; keep(); if (c.bar) c.bar = 0; score = false; if (id === 'form' && i && !P.drafts[key()] && P.done['form:'+(i-1)]) P.drafts[key()] = copy(P.drafts['form:'+(i-1)] || []);
    const t = c.lesson(i); ask.replaceChildren(h('h3', { tabindex: -1 }, tidy(E.sentence(t.title)).replace(/\.$/, '')), h('p', { class: 'task' }, tidy(t.ask)), ...(id === 'counterpoint' ? [
      h('h4', null, cpStudy[i][0]), h('p', null, cpStudy[i][1]),
      h('p', null, msg('learn-tap-a-different-row-to-replace')),
      reading(msg('learn-open-music-theory'), 'https://openmusictheory.github.io/' + cpStudy[i][2] + '.html')
    ] : [...t.text.filter(x => x !== t.ask).map(x => h('p', null, tidy(x))),
      h('h4',null,msg('learn-listen-for-this')), h('p',null,deeper[id]?.[i] || t.recap),
      ...(id==='chords' ? [h('button',{class:'pl-b',type:'button',onclick:()=>g.enter('learn:theory')},msg('learn-build-a-chord'))] : []),
      reading(msg('learn-ableton-explore', { name: c.name.toLowerCase() }),able+routes[id]+'.html')])); ask.scrollTop = 0; make(); draw(); }
  const put = () => H.put(...c.load(i, d));
  /** the bar of a beat that is open, in all four */
  const everyBar = () => { const z = c.bar * 16, one = d.hits.filter(x => x.s >= z && x.s < z + 16); write({ ...d, hits: [0, 1, 2, 3].flatMap(b => one.map(x => ({ ...x, s: x.s - z + b * 16 }))) }); };
  const more = at => menu(at, [{ label: msg('learn-show-the-answer'), go: () => write(c.answer(i), true) }, { label: msg('learn-clear-it'), off: fresh, go: () => write(id === 'harmony' ? { low: [], high: [] } : id === 'drums' ? { hits: [], swing: d.swing } : id === 'chords' ? [-1, -1, -1, -1] : []) }, id === 'drums' && { label: msg('learn-copy-bar-to-the-others', { value: (c.bar + 1) }), off: fresh, go: everyBar }, c.score && { label: score ? msg('learn-hide-the-score') : msg('learn-show-the-score'), off: fresh, go: () => { score = !score; draw(); } }, id === 'chords' && { label: msg('learn-the-circle-of-fifths'), go: () => g.enter('learn:cof') }, ...(c.load ? ['-', { label: msg('learn-put-it-in-the-song'), note: g.secName(g.U.k), off: fresh, go: put }] : [])], { label: msg('app-more') });
  const group = (label, items, now, pick) => h('div', { class: 'tg' }, h('span', null, label), choice(label, items, now, v => { stop(); pick(v); draw(); }));
  function toolsOf() { const out = []; if (id === 'counterpoint') { out.push(group(msg('learn-allowed-notes'), [['guide', msg('learn-always')], ['hint', msg('learn-when-stuck')], ['off', msg('learn-never')]], L().state.fux.coachMode, v => { L().state.fux.coachMode = v; })); const m = 1 + (c.phases()[i].choices || []).length; if (m > 1) out.push(group(msg('learn-given-tune'), Array.from({ length: m }, (_, k) => [k, String(k + 1)]), P.pick[i] || 0, v => { P.pick[i] = v; keep(); })); }
    if (id === 'bass') { const lens = c.lens(i); if (lens) { if (!lens.some(x => x[0] === c.len)) c.len = lens[0][0]; out.push(group(msg('learn-length'), lens, c.len, v => { c.len = v; })); } if (c.needs(i, 'slides')) out.push(group(msg('learn-write'), [['note', msg('learn-note')], ['accent', msg('learn-accent-mark')], ['slide', msg('learn-slide')]], c.tool, v => { c.tool = v; })); else c.tool = 'note'; }
    if (id === 'drums') { out.push(group(msg('learn-bar'), [0, 1, 2, 3].map(b => [b, (!fresh && r.bad.includes(b + 1) ? '! ' : !fresh && d.hits.some(x => x.s >> 4 === b) ? '\u2713 ' : '') + (b + 1)]), c.bar, v => { c.bar = v; }), group(msg('learn-write'), [['hit', msg('learn-hit')], ['accent', msg('learn-accent')], ['ghost', msg('learn-ghost')], ['roll', msg('learn-roll')]], c.tool, v => { c.tool = v; })); const num = h('output', null, Units.percent(d.swing)); let to = d.swing; out.push(h('div', { class: 'tg' }, h('span', null, msg('learn-swing')), h('div', { class: 'swin' }, slider({ id: 'ls.swing', label: msg('learn-swing'), min: 50, max: 75, value: d.swing, format: x => Units.percent(x), set: x => { to = Math.round(x); num.textContent = Units.percent(to); }, done: () => { if (to !== d.swing) write({ ...d, swing: to }); } })), num)); } return out; }
  function draw() { if (gone) return; const k = key();
    if (P.shown[k] && P.beforeAnswer[k] && !past.get(k)?.length)
      past.set(k,[{draft:copy(P.beforeAnswer[k]),revealed:false}]);
    d = P.drafts[k] || c.blank(i); fresh = c.empty(d); r = c.check(i, d); const ok = r.ok && !fresh, last = i === n - 1; if (ok && !P.shown[k] && !P.done[id + ':' + i]) { P.done[id + ':' + i] = true; keep(); }
    g.keep(() => { bar.replaceChildren(window.S88Rooms.title(c.name), steps(n, i, j => tidy(E.sentence(c.lesson(j).title)), j => !!P.done[id + ':' + j], open), h('span', { class: 'sp' }), H.picker());
      const ex = c.phases()[i].hasExample !== false && c.sound(i, c.blank(i), 'example'), mine = c.sound(i, d, 'mine'), first = ok ? 'next' : fresh ? 'ex' : 'mine';
      acts.replaceChildren(...[ex && B(playing === 'example' ? msg('learn-stop') : msg('learn-hear-the-example'), 'ex', () => play('example'), { on: playing === 'example', icon: playing === 'example' ? 'stop' : 'play', go: first === 'ex' }), c.board !== 'form' && B(playing === 'mine' ? msg('learn-stop') : msg('learn-hear-mine'), 'mine', () => play('mine'), { on: playing === 'mine', off: !mine || (id === 'counterpoint' && fresh), icon: playing === 'mine' ? 'stop' : 'play', go: first === 'mine' }), id === 'counterpoint' && B(playing === 'given' ? msg('learn-stop') : msg('learn-given-alone'), 'given', () => play('given')),
        id === 'counterpoint' && B(playing === 'line' ? msg('learn-stop') : msg('learn-my-line-alone'), 'line', () => play('line'), { off: fresh }),
        B(msg('learn-take-back'), 'lundo', () => { const l = past.get(key()); if (l && l.length) { stop(); const prev = l.pop(); P.drafts[key()] = prev.draft; P.shown[key()] = prev.revealed; keep(); draw(); } }, { off: !(past.get(k) || []).length }), h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'lmore', 'aria-haspopup': 'menu', onclick: e => more(e.currentTarget) }, msg('app-more')), h('span', { class: 'sp' }), ok && c.load && B(msg('learn-put-it-in-the-song'), 'put', put), ok && !last && B(msg('learn-next-lesson'), 'next', () => { open(i + 1); ask.firstChild.focus(); }, { go: true })].filter(Boolean)); tools.replaceChildren(...toolsOf()); });
    const issue = r.grid ? r.grid.issue || r.grid.coach.deadEnd : r.bad?.length;
    const shown = P.shown[k] && ok;
    said.className = 'said' + (playing || shown ? '' : ok ? ' ok' : issue ? ' bad' : '');
    const text = playing ? ({ example: msg('learn-listen-to-the-example'), given: msg('learn-the-fixed-tune-on-its-own'), line: msg('learn-your-line-on-its-own'), mine: msg('learn-your-work-hint') })[playing]
      : shown ? msg('learn-model-answer-take-back-to-return')
      : ok ? c.lesson(i).recap || tidy(r.say) : fresh && id !== 'counterpoint' ? msg('learn-nothing-written-yet') : tidy(r.say) || msg('learn-go-on');
    if (lastMessage !== text || helpKey !== k + JSON.stringify(d) + playing) {
      lastMessage = text; helpKey = k + JSON.stringify(d) + playing;
      said.replaceChildren(text);
      for (const [label, go, back] of (c.helps && !playing ? c.helps(i,d,r) : []))
        said.append(h('button', { type: 'button', class: 'pl-b', onclick: () => back ? write(back) : go(H) }, label === 'Hear a better note' && !issue ? msg('learn-hear-a-suggestion') : label));
    }
    // (a bar is right and others are still empty: nobody writes the same bar four times)
    if (id === 'drums' && !playing && !fresh && !r.bad.includes(c.bar + 1) && [0, 1, 2, 3].some(b => !d.hits.some(x => x.s >> 4 === b)))
      said.querySelector('[data-k=every]') || said.append(B(msg('learn-copy-bar-to-the-others', { value: c.bar + 1 }), 'every', everyBar));
    foot.replaceChildren(...(c.legend || []).map(([t, w]) => h('span', null, h('i', { class: 'k-' + t }), w.replace(/^Cantus$/, 'Given')))); board.draw(c.view ? c.view(i, d, playing === 'example') : null); sheet.hidden = !score || fresh; if (score && !fresh) L().renderAbcInto(sheet, c.score(i, d), sheet.clientWidth || 560); lent?.changed(); }
  // (the bar over everything plays what this lesson is about: what was written, or the example until something is)
  const own = () => c.sound(i, d, fresh ? 'example' : 'mine') || c.sound(i, d, 'example');
  const lent = own() && g.lendBar?.({
    get bpm() { return Math.round(own()?.bpm || 100); }, metre: { num: 4, den: 4 },
    playing: () => !!playing, play: () => play(playing || (fresh ? 'example' : 'mine')), steps: () => at,
    canUndo: () => !!past.get(key())?.length, undo: () => acts.querySelector('[data-k=lundo]')?.click(),
  });
  open(i); steppable(n, () => i, open); const ro = new ResizeObserver(() => { if (!gone && c.view) board.draw(c.view(i, d, playing === 'example')); }); ro.observe(place);
  return { paint: () => { if (!root.S88Plain.dragging) draw(); }, close: () => { gone = true; lent?.end(); ro.disconnect(); stop(); H.close(); } };
}

/** a lesson with steps says which one is open, for its address (ui/rooms.js) @param {number} n @param {() => number} now @param {(k: number) => void} open */
const steppable = (n, now, open) => root.S88Rooms.stand({ view: () => String(now() + 1), go: v => { const k = Math.round(+v) - 1; if (k >= 0 && k < n && k !== now()) open(k); } });

// ======================================================================= ear training
const MORE_EAR = () => [
  { get title() { return msg('learn-every-interval'); }, get ask() { return msg('learn-two-notes-one-after-the-other'); }, need: 6, get recap() { return msg('learn-each-distance-has-a-sound-of'); }, choices: [[msg('learn-ear-semitone'), 1], [msg('learn-ear-tone'), 2], [msg('learn-ear-minor-third'), 3], [msg('learn-ear-major-third'), 4], [msg('learn-ear-fourth'), 5], [msg('learn-ear-tritone'), 6], [msg('learn-ear-fifth'), 7], [msg('learn-ear-minor-sixth'), 8], [msg('learn-ear-major-sixth'), 9], [msg('learn-ear-minor-seventh'), 10], [msg('learn-ear-major-seventh'), 11], [msg('learn-ear-octave'), 12]].map(([label, n]) => ({ label, alts: [[0, n]] })) },
  { get title() { return msg('learn-every-triad'); }, get ask() { return msg('learn-one-chord-each-time-which-of'); }, need: 6, get recap() { return msg('learn-diminished-is-a-minor-chord-pulled'); }, choices: [[msg('learn-ear-major'), [0, 4, 7]], [msg('learn-ear-minor'), [0, 3, 7]], [msg('learn-ear-diminished'), [0, 3, 6]], [msg('learn-ear-augmented'), [0, 4, 8]]].map(([label, a]) => ({ label, together: true, alts: [a] })) }];
async function ear(el, g) {
  await need('learn-engine.js'); const all = L().EAR_STAGES.concat(MORE_EAR()), H = practice(g, 'ear'), P = progress(); let i = clamp(P.at.ear || 0, 0, all.length - 1), q = null, streak = 0, says = '', tone = '', tried = [], timers = [], sounding = false; const bar = h('div', { class: 'rbar' }), card = h('section', { class: 'rcard ears' }); el.append(bar, h('div', { class: 'fill mid' }, card));
  const quiet = () => { H.stop(); timers.forEach(clearTimeout); timers = []; sounding = false; }, at = (ms, f) => timers.push(setTimeout(f, ms));
  const sound = (c, alt, base) => { quiet(); sounding = true; const t = H.melodicTrack(0); let end = 500; if (c.pad != null) H.playDrum(c.pad, 105); else { const ns = c.alts[alt % c.alts.length]; if (c.together) { ns.forEach(n => H.playNote(t, base + n, 900, 92)); end = 900; } else { const gap = ns.length > 3 ? 230 : 430; ns.forEach((n, k) => at(k * gap, () => H.playNote(t, base + n, gap * 0.95, 98))); end = ns.length * gap; } } at(end, () => { sounding = false; draw(); }); };
  const ask = () => { const s = all[i]; q = { c: Math.floor(Math.random() * s.choices.length), alt: Math.floor(Math.random() * 4), base: 53 + Math.floor(Math.random() * 12) }; tried = []; sound(s.choices[q.c], q.alt, q.base); draw(); }, passed = () => !!P.done['ear:' + i];
  const answer = k => { const s = all[i]; if (!q) return; if (k === q.c) { streak = tried.length ? 0 : streak + 1; tone = 'ok'; says = msg('learn-ear-yes', { answer: low(s.choices[k].label) }); if (streak >= s.need && !passed()) { P.done['ear:' + i] = true; keep(); says += ' ' + s.recap; } q = null; if (!passed() || streak > s.need) at(900, ask); } else { tried.push(k); streak = 0; tone = 'bad'; says = msg('learn-ear-no', { answer: low(s.choices[k].label) }); at(500, () => q && sound(s.choices[q.c], q.alt, q.base)); } draw(); };
  const open = k => { quiet(); i = k; P.at.ear = i; keep(); q = null; streak = 0; says = tone = ''; draw(); };
  function draw() { const s = all[i], needs = s.choices.some(c => c.pad != null) && H.drums() < 0; g.keep(() => { bar.replaceChildren(window.S88Rooms.title(msg('learn-ear-training')), steps(all.length, i, j => tidy(all[j].title), j => !!P.done['ear:' + j], open), h('span', { class: 'sp' }), H.picker());
    card.replaceChildren(h('h3', null, tidy(s.title)), h('p',{class:'soft'},[msg('learn-trace-the-direction-with-a-finger'),msg('learn-listen-for-a-low-thud-a'),msg('learn-listen-for-the-middle-pitch-of'),msg('learn-hear-the-size-of-the-jump'),msg('learn-listen-for-which-chord-feels-most'),msg('learn-listen-for-the-third-scale-degree'),msg('learn-count-half-steps-from-the-lower'),msg('learn-listen-for-the-fifth-a-diminished')][i]),
      reading(msg('learn-review-the-idea'),i===1?able+routes.drums:[2,4,7].includes(i)?able+routes.chords:'https://www.musictheory.net/lessons/31'), h('p', { class: 'task' }, tidy(s.ask)), h('button', { type: 'button', class: 'pl-b big' + (q ? '' : ' go'), 'data-k': 'hear', disabled: needs || null, onclick: () => (q ? sound(s.choices[q.c], q.alt, q.base) : ask()) }, sign('play'), q ? msg('learn-hear-it-again') : msg('learn-hear-it')), h('div', { class: 'ans' + (s.choices.length > 4 ? ' many' : ''), role: 'group', 'aria-label': msg('learn-your-answer') }, s.choices.map((c, k) => h('button', { type: 'button', class: 'pl-b' + (tried.includes(k) ? ' no' : ''), 'data-k': 'an' + k, disabled: !q || tried.includes(k) || null, onclick: () => answer(k) }, cap(c.label)))),
      h('p', { class: 'said ' + tone, role: 'status' }, needs ? msg('learn-no-drums-to-hear') : says || (q ? msg('learn-listen-then-answer') : '')), h('div', { class: 'row1' }, h('div', { class: 'dots', role: 'img', 'aria-label': msg('learn-right-in-a-row-of', { streak, value: s.need }) }, Array.from({ length: s.need }, (_, k) => h('i', { class: k < streak ? 'on' : '' }))), h('span', { class: 'soft' }, msg('learn-in-a-row-passes', { value: s.need })), h('span', { class: 'sp' }), passed() && i + 1 < all.length && h('button', { type: 'button', class: 'pl-b go', 'data-k': 'next', onclick: () => open(i + 1) }, msg('learn-next-lesson')))); }); }
  draw(); steppable(all.length, () => i, open); return { paint: () => draw(), close: () => { quiet(); H.close(); }, keys: e => { const k = +e.key - 1; if (q && k >= 0 && k < all[i].choices.length && !e.metaKey && !e.ctrlKey) { answer(k); return true; } return false; } };
}

// ======================================================================= the circle of fifths
const NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], MINORS = ['Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm'], MAJOR = [0, 2, 4, 5, 7, 9, 11];
const ROUND = [ // a lesson: what to press, in order. C is the major chord, a the minor one, by its place in NAMES
  { get title() { return msg('learn-one-step-is-a-fifth'); }, get ask() { return msg('learn-press-c-then-g-beside-it'); }, want: [[0], [7], [2]], get recap() { return msg('learn-each-step-clockwise-is-five-letters'); } },
  { get title() { return msg('learn-the-minor-inside'); }, get ask() { return msg('learn-press-c-then-the-a-minor'); }, want: [[0], [9, 1]], get recap() { return msg('learn-they-are-made-of-the-same'); } },
  { get title() { return msg('learn-three-chords-of-a-key'); }, get ask() { return msg('learn-press-c-then-f-on-its'); }, want: [[0], [5], [7], [0]], get recap() { return msg('learn-home-and-its-two-neighbours-are'); } },
  { get title() { return msg('learn-falling-round'); }, get ask() { return msg('learn-go-anticlockwise-on-the-inside-then'); }, want: [[9, 1], [2, 1], [7], [0]], get recap() { return msg('learn-each-chord-falls-a-fifth-to'); } },
  { get title() { return msg('learn-the-far-side'); }, get ask() { return msg('learn-press-c-then-the-key-across'); }, want: [[0], [6]], get recap() { return msg('learn-only-two-notes-are-shared-the'); } }];
async function circle(el, g) {
  await need('learn-engine.js'); const P = progress(), H = practice(g, 'cof'); let i = clamp(P.at.cof || 0, 0, ROUND.length - 1), now = [M.song.key || 0, 0], was = null, got = 0, timers = []; const bar = h('div', { class: 'rbar' }), ask = h('section', { class: 'rcard ask' }), pic = h('section', { class: 'rcard wheel' }); el.append(bar, h('div', { class: 'fill lesson round' }, ask, pic));
  const notes = ([k, m]) => (m ? [0, 2, 3, 5, 7, 8, 10] : MAJOR).map(x => pc(k + x)), name = ([k, m]) => (m ? MINORS[k] : NAMES[k]), words = c => { const n = name(c).replace('m', ''), sign = n.includes('b') ? 'flat' : n.includes('#') ? 'sharp' : 'none'; return c[1] ? msg('learn-key-minor', { letter: n[0], sign }) : msg('learn-key-major', { letter: n[0], sign }); },
    // its notes by name: each of the seven letters once, from its own
    spelt = c => { const L = 'CDEFGAB', from = L.indexOf(name(c)[0]); return notes(c).map((x, j) => { const l = (from + j) % 7, d = pc(x - MAJOR[l] + 6) - 6; return L[l] + (d < 0 ? 'b' : '#').repeat(Math.abs(d)); }); }, done = () => !!P.done['cof:' + i];
  const hear = c => { const t = H.melodicTrack(0); for (const n of [0, c[1] ? 3 : 4, 7]) H.playNote(t, 55 + pc(c[0] - 7) + n, 900, 90); };
  const press = c => { hear(c); if (String(c) !== String(now)) was = now; now = c; const w = ROUND[i].want, same = x => x && x[0] === c[0] && (x[1] || 0) === c[1]; if (!done()) { got = same(w[got]) ? got + 1 : same(w[0]) ? 1 : 0; if (got >= w.length) { P.done['cof:' + i] = true; keep(); } } draw(); };
  const open = k => { i = k; P.at.cof = k; keep(); got = 0; draw(); };
  function draw() { const t = ROUND[i], mine = notes(now), old = was && notes(was), seg = (k, r0, r1, m) => { const n = pc(m ? k * 7 + 9 : k * 7), a = (k - 0.5) * Math.PI / 6 - Math.PI / 2, b = a + Math.PI / 6, q = (an, r) => (200 + Math.cos(an) * r).toFixed(1) + ' ' + (200 + Math.sin(an) * r).toFixed(1), on = now[0] === n && now[1] === m, far = mine.filter(x => notes([n, m]).includes(x)).length, mid = (a + b) / 2, rm = (r0 + r1) / 2; return `<g class="${on ? 'on' : ''}" role="button" tabindex="0" data-n="${n}" data-m="${m}" data-k="cf${m}.${n}" aria-pressed="${on}" aria-label="${words([n, m])}"><path style="--f:${((far - 2) / 5).toFixed(2)}" d="M${q(a, r0)}L${q(a, r1)}A${r1} ${r1} 0 0 1 ${q(b, r1)}L${q(b, r0)}A${r0} ${r0} 0 0 0 ${q(a, r0)}Z"></path><text x="${200 + Math.cos(mid) * rm}" y="${200 + Math.sin(mid) * rm + 6}" class="${m ? 'm' : ''}">${name([n, m]).replace('b', '\u266d').replace('#', '\u266f')}</text></g>`; };
    g.keep(() => { bar.replaceChildren(window.S88Rooms.title(msg('learn-circle-of-fifths')), steps(ROUND.length, i, j => ROUND[j].title, j => !!P.done['cof:' + j], open), h('span', { class: 'sp' }), H.picker());
      ask.replaceChildren(h('h3', null, t.title), h('p', { class: 'task' }, t.ask), h('p', { class: 'said' + (done() ? ' ok' : ''), role: 'status' }, done() ? t.recap : got ? msg('learn-of', { got, count: t.want.length }) : ''), done() && i + 1 < ROUND.length ? h('button', { type: 'button', class: 'pl-b go', 'data-k': 'next', onclick: () => open(i + 1) }, msg('learn-next-lesson')) : '',
        reading(msg('learn-explore-major-scales'),able+'advanced-topics/building-major-scales.html'), h('h4', null, words(now).replace(/^./, x => x.toUpperCase())), h('div', { class: 'seven7', role: 'img', 'aria-label': msg('learn-its-notes', { value: spelt(now).join(', ') }) }, mine.map((x, j) => h('i', { class: old && !old.includes(x) ? 'new' : '' }, spelt(now)[j].replace('b', '\u266d').replace('#', '\u266f')))), old ? h('p', { class: 'soft' }, msg('learn-of-7-shared-with', { count: mine.filter(x => old.includes(x)).length, value: words(was) })) : '',
        h('button', { type: 'button', class: 'pl-b', 'data-k': 'setkey', disabled: (M.song.key || 0) === now[0] && M.song.scale === (now[1] ? 'MINOR' : 'MAJOR') || null, get title() { return msg('learn-the-notes-and-chords-move-with'); }, onclick: () => { g.act('song.modulate', { key: now[0], scale: now[1] ? 'MINOR' : 'MAJOR' }); g.say(msg('learn-the-song-is-in', { value: words(now) })); } }, msg('learn-make-it-the-song-s-key')));
      pic.innerHTML = `<svg viewBox="0 0 400 400" role="group" aria-label="${msg('learn-circle-picture').replace(/[<&"]/g, '')}">${Array.from({ length: 12 }, (_, k) => seg(k, 122, 194, 0) + seg(k, 62, 119, 1)).join('')}</svg>`; for (const s of pic.querySelectorAll('g')) { const c = [+s.dataset.n, +s.dataset.m]; s.addEventListener('click', () => press(c)); s.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); press(c); } }); } }); }
  draw(); steppable(ROUND.length, () => i, open); return { paint: draw, close: () => { timers.forEach(clearTimeout); H.close(); } };
}

root.S88Rooms.made.learn = async (el, g, id) => {
  await need('room-learn.css'); const m = /^(\w+):(.+)$/.exec(id) || [], what = m[2];
  if (/^tut/.test(m[1])) { await need('tutorials/card.js'); setTimeout(() => { g.leave(); const f = root.S88Surface && root.S88Surface.finder; if (f) f.put(null); /* (its card says the same) */ root.S88TutorialCard.open(what, g); }); return {}; }
  if (['sight','hanon','notebook'].includes(what)) {
    await need('vendor/abc2svg-1.js','sight-timing.js','piano-books.js','room-sight.js','room-sight.css');
    return root.S88Sight(el,g,practice(g,'chords'),what);
  }
  if (what === 'notation') {
    await need('learn-engine.js','vendor/abc2svg-1.js','room-notation.js');
    return root.S88Notation(el,g,{steps,progress,keep,reading,voice:practice(g,'chords')});
  }
  if (what === 'theory') { await need('learn-engine.js'); return theory(el,g); }
  if (what === 'first') { await need('learn-engine.js', 'house-ear.js', 'room-house.js', 'room-first.js'); return root.S88First(el,g,reading); }
  return what === 'ear' ? ear(el, g) : what === 'cof' ? circle(el, g) : course(el, g, what);
};
})(window);
