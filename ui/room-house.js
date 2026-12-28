// WRITE A HOUSE TRACK, as a lesson: ten steps, one layer at a time, and the loop goes round for as long as it is worked on. A step
// says why its layer is there, gives a few patterns to begin from, and answers what is written (ui/house-ear.js holds the song and
// the answers; this file draws them). Opened by ui/room-first.js: S88HousePage(el, g, { draft, keep, leave }).
(function (root) {
'use strict';
const msg = root.S88L10n.t, H = root.S88House, { h } = root.S88Plain, copy = x => JSON.parse(JSON.stringify(x));
const SIXTEEN = Array.from({ length: 16 }, (_, i) => i), fill = H.fill;
const STEPS = ['kick', 'clap', 'hats', 'time', 'bass', 'chords', 'second', 'hook', 'plan', 'review'];
/** patterns to begin from: what each writes. Its name and its reason are house-idea-STEP-N and house-idea-STEP-N-why */
const IDEAS = {
  kick: [{ kick: fill(H.BEATS) }, { kick: fill([0, 4, 8, 12, 15]) }],
  clap: [{ clap: fill([4, 12]), open: fill(H.OFF) }, { clap: fill([4, 12, 15]), open: fill(H.OFF) }],
  hats: [{ closed: fill([0, 1, 3, 4, 5, 7, 8, 9, 11, 12, 13, 15]), swing: 56 }, { closed: fill([3, 7, 11, 15]), swing: 60 }],
  time: [{ bass: fill(H.OFF, 0) }, { bass: fill([2, 3, 6, 10, 11, 14], 0) }, { bass: fill([0, 3, 6, 10, 13], 0) }],
  bass: [{ bass: { 2: 0, 3: 7, 6: 0, 10: 0, 11: 7, 14: 0 } }, { bass: { 0: 0, 3: 0, 6: 7, 10: 6, 13: 4 } }, { bass: { 2: 0, 6: 0, 10: 0, 13: 2, 14: 3, 15: 4 } }],
  chords: [{ colour: 'seventh', stab: fill([2, 5, 10, 13]) }, { colour: 'ninth', stab: fill([3, 6, 11, 14]) }, { colour: 'triad', stab: fill(H.OFF) }],
  hook: [{ hook: { 0: 76, 3: 79, 6: 76 }, answer: 'home' }, { hook: { 2: 81, 5: 79, 8: 76, 11: 79 }, answer: 'rest' }, { hook: { 0: 76, 3: 76, 6: 76, 10: 79 }, answer: 'same' }],
};
const PLAY = 'M6 4l14 8-14 8z', STOP = 'M6 6h12v12H6z';
const sign = d => { const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  e.setAttribute('viewBox', '0 0 24 24'); e.setAttribute('width', 18); e.setAttribute('height', 18); e.setAttribute('aria-hidden', 'true'); p.setAttribute('fill', 'currentColor'); p.setAttribute('d', d); e.append(p); return e; };

root.S88HousePage = function (el, g, { draft, keep, leave }) {
  const lib = root.S88L, player = root.S88Audition.player(), off = {}, history = [];
  const make = { blank: () => g.blankSong(), patch: n => lib.patchFrom(lib.presetNamed('patches', n)), kit: n => lib.presetNamed('kits', n).kit };
  let d = draft && draft.v === 2 ? draft : H.blank(), on = '', half = 0, turn = 0, closed = false, trouble = '', clock = 0, lit = -1, lent = null;
  const step = () => STEPS[d.at], whole = () => d.at >= 8, names = () => H.LAYERS.map(l => msg('house-layer-' + l));
  const build = () => H.song(d, make, { step: whole() ? undefined : d.at, names: names(), off });

  // ------------------------------------------------------------------- the loop: it goes round until it is stopped
  async function play(bar = 0) {
    const mine = ++turn, id = whole() ? 'song' : 'loop'; if (g.playing()) g.play();
    on = id; trouble = ''; draw();
    try { if (!await player.play(id + (bar ? ':' + bar : ''), build(), [], bar) && mine === turn) throw Error(); } catch { if (mine === turn) { on = ''; trouble = msg('first-no-preview'); draw(); } }
  }
  const stop = () => { ++turn; on = ''; player.stop(); draw(); };
  /** what is playing goes on with the draft as it is now */
  const refresh = () => { if (on) { if ((on === 'song') !== whole()) play(); else player.change(build()); } };
  const set = (next, start = true) => { lent?.wrote(); history.push(copy(d)); if (history.length > 60) history.shift(); d = next; keep(d); draw(); if (on) refresh(); else if (start) play(); };
  const takeBack = () => { d = history.pop(); keep(d); draw(); refresh(); };
  const go = n => { d = { ...d, at: n }; history.length = 0; half = 0; keep(d); draw(); el.scrollTop = 0; page.scrollTop = 0; refresh(); };

  // ------------------------------------------------------------------- the boards
  const B = (label, key, act, o = {}) => h('button', { type: 'button', class: 'pl-b' + (o.cls ? ' ' + o.cls : ''), 'data-k': key, 'aria-pressed': o.on == null ? null : String(!!o.on), 'aria-label': o.say || null, disabled: o.dead || null, onclick: act }, label);
  const narrow = () => matchMedia('(max-width: 820px)').matches;
  const seen = () => (narrow() ? SIXTEEN.slice(half * 8, half * 8 + 8) : SIXTEEN);
  const when = s => msg('house-when', { beat: Math.floor(s / 4) + 1, part: String(s % 4) });
  const line = (label, cells, cls = '') => h('div', { class: 'hs-row ' + cls }, h('div', { class: 'hs-name' }, label), cells);
  const count = () => line('', seen().map(s => h('i', { class: s % 4 ? '' : 'beat', 'data-s': s }, s % 4 === 0 ? s / 4 + 1 : s % 4 === 2 ? '&' : '·')), 'count');
  const ghost = (label, row) => line(label, seen().map(s => h('i', { class: 'ghost' + (row[s] != null ? ' full' : ''), 'data-s': s })), 'under');
  /** a row of sixteen: PRESS is given the step, FULL says whether it is on */
  const cells = (key, label, full, press, tone = '') => seen().map(s => B('', key + '-' + s, () => press(s), { on: full(s), say: label + ', ' + when(s), cls: 'hs-cell ' + tone + (s % 4 ? '' : ' beat') }));
  const toggle = (key, s, v = 1) => { const row = { ...d[key] }; if (row[s] != null) delete row[s]; else row[s] = v; set({ ...d, [key]: row }); };
  const hits = (key, label) => line(label, cells(key, label, s => d[key][s] != null, s => toggle(key, s)));
  const halves = () => narrow() && h('div', { class: 'hs-pick', role: 'group', 'aria-label': msg('house-beats') }, [0, 1].map(i => B(msg('house-half-' + i), 'half-' + i, () => { half = i; draw(); }, { on: half === i })));
  const pick = (title, key, values, word) => h('div', { class: 'hs-pick', role: 'group', 'aria-label': msg(title) }, h('b', null, msg(title)), values.map(v => B(msg(word + v), key + '-' + v, () => set({ ...d, [key]: v }), { on: d[key] === v })));
  const octave = key => h('div', { class: 'hs-pick', role: 'group', 'aria-label': msg('house-height') }, h('b', null, msg('house-height')), [-1, 0, 1].map(v => B(msg('house-height-' + (v + 1)), key + v, () => set({ ...d, [key]: v }), { on: d[key] === v })));
  const tone = n => [h('b', null, H.letter(n)), h('span', null, msg('house-iv-' + (n === 81 ? 'octave' : H.interval(n - 9))))];
  const pitched = (rows, key, chord) => rows.map(r => {
    const n = key === 'bass' ? H.bassNote(r, 'A', 0) : r, top = key === 'bass' && r === 7, inside = chord.includes((n % 12));
    return line(top ? [h('b', null, S88L10n.t('ui-room-house-a-label')), h('span', null, msg('house-iv-octave'))] : tone(n), cells(key + '-' + r, H.letter(n), s => d[key][s] === r, s => { const row = { ...d[key] }; if (row[s] === r) delete row[s]; else row[s] = r; set({ ...d, [key]: row }); }, inside ? 'hs-tone' : 'hs-passing'), inside ? 'hs-tone' : 'hs-passing');
  });
  const card = (key, id, notes, extra) => B([h('strong', null, msg('house-' + key + '-' + id)), h('small', null, notes), h('span', null, extra)], key + '-' + id, () => set({ ...d, [key]: id }), { on: d[key] === id, cls: 'hs-card' });
  const spell = l => l.map(H.letter).join(' · '), pcs = l => l.map(n => n % 12);
  const chordOf = id => H.secondChord({ ...d, colour: d.colour || 'seventh', second: id });

  const BOARD = {
    kick: () => [halves(), count(), hits('kick', msg('house-layer-kick'))],
    clap: () => [halves(), count(), ghost(msg('house-layer-kick'), d.kick), hits('clap', msg('house-layer-clap')), hits('open', msg('house-open-hat'))],
    hats: () => [halves(), count(), ghost(msg('house-layer-kick'), d.kick), ghost(msg('house-open-hat'), d.open), hits('closed', msg('house-closed-hat')),
      h('div', { class: 'hs-pick', role: 'group', 'aria-label': msg('house-swing') }, h('b', null, msg('house-swing')), [50, 56, 62].map(v => B(msg('house-swing-' + v), 'swing-' + v, () => set({ ...d, swing: v }), { on: d.swing === v })))],
    time: () => [halves(), count(), ghost(msg('house-layer-kick'), d.kick), line([h('b', null, S88L10n.t('ui-room-house-a-label')), h('span', null, msg('house-layer-bass'))], cells('time', msg('house-layer-bass'), s => d.bass[s] != null, s => toggle('bass', s, 0))),
      pick('house-sound', 'bassSound', Object.keys(H.SOUND.bass), 'house-bass-')],
    bass: () => [halves(), count(), ghost(msg('house-layer-kick'), d.kick), pitched(H.BASS_ROWS, 'bass', [9, 0, 4, 7]), octave('bassUp')],
    chords: () => [h('div', { class: 'hs-cards' }, Object.entries(H.COLOUR).map(([id, l]) => card('colour', id, spell(l), msg('house-colour-' + id + '-is')))),
      halves(), count(), ghost(msg('house-layer-kick'), d.kick), hits('stab', msg('house-layer-chords')), pick('house-sound', 'chordSound', Object.keys(H.SOUND.chords), 'house-chords-')],
    second: () => [h('div', { class: 'hs-cards five' }, Object.keys(H.SECOND).map(id => card('second', id, msg('house-over', { notes: spell(chordOf(id)), bass: id }), msg('house-second-' + id + '-is'))))],
    hook: () => [halves(), count(), ghost(msg('house-layer-chords'), d.stab), pitched(H.HOOK_ROWS, 'hook', pcs(H.homeChord(d)).concat(9)), pick('house-answer', 'answer', ['same', 'home', 'rest'], 'house-answer-'),
      octave('hookUp'), pick('house-sound', 'hookSound', Object.keys(H.SOUND.hook), 'house-hook-')],
    plan: () => { const p = d.plan || H.PLAN; return [h('div', { class: 'hs-plan' }, h('span'), Array.from({ length: H.BLOCKS }, (_, b) => B(String(b * 8 + 1), 'from-' + b, () => play(b * 8), { say: msg('house-from', { bar: b * 8 + 1 }), cls: 'from' })),
      H.LAYERS.slice().reverse().map(l => [h('b', null, msg('house-layer-' + l)), p[l].map((v, b) => B('', 'plan-' + l + '-' + b, () => { const next = copy(p); next[l][b] = v ? 0 : 1; set({ ...d, plan: next }); }, { on: v, say: msg('house-block', { layer: msg('house-layer-' + l), bar: b * 8 + 1 }), cls: 'hs-cell' }))])), h('p', { class: 'soft' }, msg('house-plan-how'))]; },
    review: () => [h('label', { class: 'hs-song' }, msg('first-song-name'), h('input', { class: 'hs-title', value: d.name, placeholder: msg('first-my-song'), maxlength: 40, oninput: e => { d.name = e.target.value; keep(d); } }))],
  };
  const ready = () => ({ time: H.steps(d.bass).length > 0, bass: H.steps(d.bass).length > 0, chords: !!d.colour && H.steps(d.stab).length > 0, second: !!d.second, plan: true, review: true, clap: H.steps(d.clap).length + H.steps(d.open).length > 0, hats: H.steps(d.closed).length > 0, kick: H.steps(d.kick).length > 0, hook: H.steps(d.hook).length > 0 })[step()];

  // ------------------------------------------------------------------- the page
  const page = h('div', { class: 'first-stage hs' }); el.append(page);
  function draw() {
    if (closed) return;
    const id = step(), i = d.at, last = i === STEPS.length - 1, kept = page.contains(document.activeElement) ? document.activeElement.dataset.k : null, reach = whole() ? 6 : H.REACHED[i];
    const says = (id === 'review' ? H.review(d) : H.listen(d, id).slice(0, 3)).map(r => h('li', { class: r.good ? 'good' : 'try' }, h('p', null, msg('house-' + r.id, r.v.step == null ? r.v : { ...r.v, when: when(r.v.step) })), r.fix && B(msg('house-do'), 'fix-' + r.id, () => set(r.fix(d)))));
    const top = h('div', { class: 'first-top' }, B(msg('first-styles'), 'styles', () => { close(); leave(); }), h('b', null, msg('first-style-line', { name: msg('first-house'), bpm: 124, beats: 4 })), h('span', null, msg('first-step-of', { index: i + 1, count: STEPS.length })));
    const bar = h('div', { class: 'hs-bar' }, B([sign(on ? STOP : PLAY), h('span', null, msg(on ? 'first-stop' : 'first-play'))], 'play', () => (on ? stop() : play()), { say: msg(on ? 'first-stop' : 'first-play'), cls: 'go' }),
      h('div', { class: 'hs-layers', role: 'group', 'aria-label': msg('house-heard') }, H.LAYERS.slice(0, reach).map(l => B(msg('house-layer-' + l), 'layer-' + l, () => { off[l] = !off[l]; draw(); refresh(); }, { on: !off[l] }))));
    const why = h('section', { class: 'rcard ask' }, h('h2', null, msg('house-' + id + '-title')), msg('house-' + id + '-why').split('\n').filter(Boolean).map(t => h('p', null, t)), h('p', { class: 'hs-ear' }, h('b', null, msg('house-listen')), ' ', msg('house-' + id + '-ear')));
    const ideas = IDEAS[id] && h('div', { class: 'hs-ideas' }, h('b', null, msg('house-ideas')), IDEAS[id].map((x, n) => B([h('strong', null, msg('house-idea-' + id + '-' + n)), h('span', null, msg('house-idea-' + id + '-' + n + '-why'))], 'idea-' + n, () => set({ ...d, ...copy(x) }), { cls: 'hs-card' })));
    const next = B(msg(last ? 'first-open-in-notes' : 'first-next'), 'next', () => { if (!last) return go(i + 1); const s = H.song(d, make, { names: names() }); s.name = d.name.trim() || msg('first-my-song-in', { style: msg('first-house').toLocaleLowerCase(root.S88L10n.lang()) }); close(); g.leave(); if (g.openSong(s, s.name)) { Object.assign(g.U, { t: 3, tab: 'notes', shut: false }); g.paint(); } }, { dead: !ready(), cls: 'go' });
    const work = h('section', { class: 'rcard first-work' }, h('div', { class: 'hs-board' }, BOARD[id]()), h('ul', { class: 'hs-says', role: 'status' }, trouble ? h('li', { class: 'try' }, h('p', null, trouble)) : says), ideas,
      h('div', { class: 'first-controls' }, B(msg('first-back'), 'back', () => go(i - 1), { dead: !i }), B(msg('first-take-back'), 'undo', takeBack, { dead: !history.length }), next));
    page.replaceChildren(top, bar, h('div', { class: 'first-layout' }, why, work)); lit = -1; lent?.changed();
    if (kept) page.querySelector('[data-k="' + kept + '"]')?.focus({ preventScroll: true });
  }
  /** the column that sounds, and in the whole song the eight bars that do */
  function follow() {
    if (closed) return; clock = requestAnimationFrame(follow);
    const at = on && player.on && player.status?.transport?.playing ? player.status.transport.posSteps : null, now = at == null ? -1 : whole() ? Math.floor(at / 128) % H.BLOCKS : Math.floor(at) % 16;
    if (now === lit) return; lit = now;
    page.querySelectorAll('.sounding').forEach(x => x.classList.remove('sounding')); if (now < 0) return;
    if (step() === 'plan') page.querySelectorAll('[data-k^="plan-"][data-k$="-' + now + '"],[data-k="from-' + now + '"]').forEach(x => x.classList.add('sounding'));
    else page.querySelectorAll('[data-s="' + now + '"],.hs-cell[data-k$="-' + now + '"]').forEach(x => x.classList.add('sounding'));
  }
  function close() { if (closed) return; closed = true; cancelAnimationFrame(clock); lent?.end(); wide.removeEventListener('change', draw); player.stop(); player.end(); page.remove(); }
  const wide = matchMedia('(max-width: 820px)'); wide.addEventListener('change', draw);
  lent = g.lendBar?.({
    bpm: 124, metre: { num: 4, den: 4 },
    playing: () => !!on, play: () => (on ? stop() : play()),
    steps: () => (on && player.on && player.status?.transport?.playing ? player.status.transport.posSteps : 0),
    canUndo: () => history.length > 0, undo: takeBack
  });
  draw(); follow();
  return { paint() {}, close, go: n => { if (n >= 0 && n < d.at) go(n); } };
};
})(window);
