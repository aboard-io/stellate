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

/** @type {Record<string, string>} */
const LAYER_KEY = { kick: 'house-layer-kick', clap: 'house-layer-clap', hats: 'house-layer-hats', bass: 'house-layer-bass', chords: 'house-layer-chords', hook: 'house-layer-hook' };
/** @type {Record<string, string>} */
const IV_KEY = {
  root: 'house-iv-root', half: 'house-iv-half', second: 'house-iv-second', 'minor-third': 'house-iv-minor-third',
  third: 'house-iv-third', fourth: 'house-iv-fourth', tritone: 'house-iv-tritone', fifth: 'house-iv-fifth',
  'flat-sixth': 'house-iv-flat-sixth', sixth: 'house-iv-sixth', seventh: 'house-iv-seventh',
  'major-seventh': 'house-iv-major-seventh', octave: 'house-iv-octave',
};
/** @type {Record<string, string>} */
const PICK_VAL = {
  'house-bass-round': 'house-bass-round', 'house-bass-rubber': 'house-bass-rubber', 'house-bass-reed': 'house-bass-reed',
  'house-chords-organ': 'house-chords-organ', 'house-chords-piano': 'house-chords-piano', 'house-chords-glass': 'house-chords-glass',
  'house-hook-pluck': 'house-hook-pluck', 'house-hook-organ': 'house-hook-organ', 'house-hook-bars': 'house-hook-bars',
  'house-answer-same': 'house-answer-same', 'house-answer-home': 'house-answer-home', 'house-answer-rest': 'house-answer-rest',
};
/** @type {Record<string, string>} */
const CARD_KEY = {
  'colour-triad': 'house-colour-triad', 'colour-seventh': 'house-colour-seventh', 'colour-ninth': 'house-colour-ninth',
  'second-A': 'house-second-A', 'second-F': 'house-second-F', 'second-G': 'house-second-G', 'second-D': 'house-second-D', 'second-E': 'house-second-E',
};
/** @type {Record<string, string>} */
const COLOUR_IS = { triad: 'house-colour-triad-is', seventh: 'house-colour-seventh-is', ninth: 'house-colour-ninth-is' };
/** @type {Record<string, string>} */
const SECOND_IS = { A: 'house-second-A-is', F: 'house-second-F-is', G: 'house-second-G-is', D: 'house-second-D-is', E: 'house-second-E-is' };
/** @type {Record<number, string>} */
const SWING_KEY = { 50: 'house-swing-50', 56: 'house-swing-56', 62: 'house-swing-62' };
const HEIGHT_KEY = ['house-height-0', 'house-height-1', 'house-height-2'];
/** @type {Record<string, string>} */
const STEP_TITLE = {
  kick: 'house-kick-title', clap: 'house-clap-title', hats: 'house-hats-title', time: 'house-time-title',
  bass: 'house-bass-title', chords: 'house-chords-title', second: 'house-second-title', hook: 'house-hook-title',
  plan: 'house-plan-title', review: 'house-review-title',
};
/** @type {Record<string, string>} */
const STEP_WHY = {
  kick: 'house-kick-why', clap: 'house-clap-why', hats: 'house-hats-why', time: 'house-time-why',
  bass: 'house-bass-why', chords: 'house-chords-why', second: 'house-second-why', hook: 'house-hook-why',
  plan: 'house-plan-why', review: 'house-review-why',
};
/** @type {Record<string, string>} */
const STEP_EAR = {
  kick: 'house-kick-ear', clap: 'house-clap-ear', hats: 'house-hats-ear', time: 'house-time-ear',
  bass: 'house-bass-ear', chords: 'house-chords-ear', second: 'house-second-ear', hook: 'house-hook-ear',
  plan: 'house-plan-ear', review: 'house-review-ear',
};
/** @type {Record<string, string>} */
const IDEA_KEY = {
  'kick-0': 'house-idea-kick-0', 'kick-1': 'house-idea-kick-1',
  'clap-0': 'house-idea-clap-0', 'clap-1': 'house-idea-clap-1',
  'hats-0': 'house-idea-hats-0', 'hats-1': 'house-idea-hats-1',
  'time-0': 'house-idea-time-0', 'time-1': 'house-idea-time-1', 'time-2': 'house-idea-time-2',
  'bass-0': 'house-idea-bass-0', 'bass-1': 'house-idea-bass-1', 'bass-2': 'house-idea-bass-2',
  'chords-0': 'house-idea-chords-0', 'chords-1': 'house-idea-chords-1', 'chords-2': 'house-idea-chords-2',
  'hook-0': 'house-idea-hook-0', 'hook-1': 'house-idea-hook-1', 'hook-2': 'house-idea-hook-2',
};
/** @type {Record<string, string>} */
const IDEA_WHY = {
  'kick-0': 'house-idea-kick-0-why', 'kick-1': 'house-idea-kick-1-why',
  'clap-0': 'house-idea-clap-0-why', 'clap-1': 'house-idea-clap-1-why',
  'hats-0': 'house-idea-hats-0-why', 'hats-1': 'house-idea-hats-1-why',
  'time-0': 'house-idea-time-0-why', 'time-1': 'house-idea-time-1-why', 'time-2': 'house-idea-time-2-why',
  'bass-0': 'house-idea-bass-0-why', 'bass-1': 'house-idea-bass-1-why', 'bass-2': 'house-idea-bass-2-why',
  'chords-0': 'house-idea-chords-0-why', 'chords-1': 'house-idea-chords-1-why', 'chords-2': 'house-idea-chords-2-why',
  'hook-0': 'house-idea-hook-0-why', 'hook-1': 'house-idea-hook-1-why', 'hook-2': 'house-idea-hook-2-why',
};
/** @type {Record<string, string>} */
const REMARK_PLAIN = {
  'kick-none': 'house-kick-none', 'kick-push': 'house-kick-push', 'kick-four': 'house-kick-four',
  'clap-back': 'house-clap-back', 'open-on': 'house-open-on', 'clap-good': 'house-clap-good',
  'hats-none': 'house-hats-none', 'hats-straight': 'house-hats-straight', 'hats-far': 'house-hats-far', 'hats-swing': 'house-hats-swing',
  'bass-none': 'house-bass-none', 'bass-off': 'house-bass-off', 'bass-sixteenth': 'house-bass-sixteenth',
  'bass-low': 'house-bass-low', 'bass-high': 'house-bass-high', 'bass-one': 'house-bass-one',
  'bass-octave': 'house-bass-octave', 'bass-fifth': 'house-bass-fifth', 'bass-seventh': 'house-bass-seventh',
  'bass-third': 'house-bass-third', 'bass-fourth': 'house-bass-fourth',
  'chord-none': 'house-chord-none', 'stab-none': 'house-stab-none', 'stab-on': 'house-stab-on', 'stab-good': 'house-stab-good',
  'second-none': 'house-second-none', 'second-stay': 'house-second-stay',
  'second-f': 'house-second-f', 'second-g': 'house-second-g', 'second-d': 'house-second-d', 'second-e': 'house-second-e',
  'hook-none': 'house-hook-none', 'hook-one': 'house-hook-one', 'hook-same': 'house-hook-same',
  'hook-home': 'house-hook-home', 'hook-rest': 'house-hook-rest', 'hook-low': 'house-hook-low', 'hook-high': 'house-hook-high',
  'plan-all': 'house-plan-all', 'plan-floor': 'house-plan-floor', 'plan-full': 'house-plan-full', 'plan-good': 'house-plan-good',
};
/** @type {Record<string, string>} */
const REMARK_COUNT = {
  'kick-busy': 'house-kick-busy', 'open-off': 'house-open-off', 'bass-kick': 'house-bass-kick',
  'bass-busy': 'house-bass-busy', 'bass-pushed': 'house-bass-pushed', 'stab-busy': 'house-stab-busy', 'hook-busy': 'house-hook-busy',
};
/** @param {{ id: string, v?: { count?: number, beat?: number, note?: string, was?: string, added?: string, now?: string, chord?: string, move?: string, stay?: string, under?: string, step?: number, from?: string, to?: string, block?: string, a?: string, b?: string } }} r @param {(s: number) => string} when */
const remarkText = (r, when) => {
  const v = r.v || {};
  const pk = Object.hasOwn(REMARK_PLAIN, r.id) ? REMARK_PLAIN[r.id] : '';
  if (pk) return msg(pk);
  const ck = Object.hasOwn(REMARK_COUNT, r.id) ? REMARK_COUNT[r.id] : '';
  if (ck) return msg(ck, { count: v.count ?? 0 });
  if (r.id === 'kick-gone') return msg('house-kick-gone', { count: v.count ?? 0, beat: v.beat ?? 0 });
  if (r.id === 'bass-first') return msg('house-bass-first', { note: v.note ?? '' });
  if (r.id === 'second-joins') return msg('house-second-joins', { was: v.was ?? '', added: v.added ?? '' });
  if (r.id === 'second-bass') return msg('house-second-bass', { was: v.was ?? '', now: v.now ?? '' });
  if (r.id === 'second-moves') return msg('house-second-moves', { count: v.count ?? 0, chord: v.chord ?? '', move: v.move ?? '', stay: v.stay ?? '' });
  if (r.id === 'hook-rub') return msg('house-hook-rub', { note: v.note ?? '', under: v.under ?? '', when: when(v.step ?? 0) });
  if (r.id === 'hook-leap') return msg('house-hook-leap', { from: v.from ?? '', to: v.to ?? '' });
  if (r.id === 'plan-empty') return msg('house-plan-empty', { block: v.block ?? '' });
  if (r.id === 'plan-still') return msg('house-plan-still', { a: v.a ?? '', b: v.b ?? '' });
  return r.id;
};
/** @param {string} l */
const layerName = l => { const lk = Object.hasOwn(LAYER_KEY, l) ? LAYER_KEY[l] : ''; return lk ? msg(lk) : l; };
root.S88HousePage = function (el, g, { draft, keep, leave }) {
  const lib = root.S88L, player = root.S88Audition.page, C = root.S88C, beside = root.S88App.beside, off = {}, history = [];
  const make = { blank: () => g.blankSong(), patch: n => lib.patchFrom(lib.presetNamed('patches', n)), kit: n => lib.presetNamed('kits', n).kit };
  let d = draft && draft.v === 2 ? draft : H.blank(), on = '', half = 0, turn = 0, heard = '', closed = false, trouble = '', clock = 0, lit = -1, lent = null;
  const step = () => STEPS[d.at], whole = () => d.at >= 8, names = () => H.LAYERS.map(layerName);
  const build = () => H.song(d, make, { step: whole() ? undefined : d.at, names: names(), off });

  // ------------------------------------------------------------------- the loop: it goes round until it is stopped
  async function play(bar = 0) {
    const mine = ++turn, id = whole() ? 'song' : 'loop'; heard = 'house:' + id + (bar ? ':' + bar : ''); if (g.playing()) g.play();
    on = id; trouble = ''; draw();
    try { if (!await C.exec('song.hear', { song: build(), id: heard, at: bar }) && mine === turn && beside.on !== heard) throw Error(); } catch { if (mine === turn) { on = ''; trouble = msg('first-no-preview'); draw(); } }
  }
  const hush = () => { ++turn; on = ''; if (heard && beside.on === heard) C.exec('library.hush', {}); };
  const stop = () => { hush(); draw(); };
  // (something else is heard in its place, or it has been stopped)
  const unwatch = beside.watch(id => { if (on && id !== heard) stop(); });
  /** what is playing goes on with the draft as it is now */
  const refresh = () => { if (on) { if ((on === 'song') !== whole()) play(); else C.exec('song.hear', { song: build(), id: heard }); } };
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
  const halves = () => narrow() && h('div', { class: 'hs-pick', role: 'group', 'aria-label': msg('house-beats') }, [0, 1].map(i => B(msg(i ? 'house-half-1' : 'house-half-0'), 'half-' + i, () => { half = i; draw(); }, { on: half === i })));
  const pick = (titleText, key, values, word) => h('div', { class: 'hs-pick', role: 'group', 'aria-label': titleText }, h('b', null, titleText), values.map(v => { const pk = Object.hasOwn(PICK_VAL, word + v) ? PICK_VAL[word + v] : ''; return B(pk ? msg(pk) : v, key + '-' + v, () => set({ ...d, [key]: v }), { on: d[key] === v }); }));
  const octave = key => h('div', { class: 'hs-pick', role: 'group', 'aria-label': msg('house-height') }, h('b', null, msg('house-height')), [-1, 0, 1].map(v => B(msg(HEIGHT_KEY[v + 1] || 'house-height-1'), key + v, () => set({ ...d, [key]: v }), { on: d[key] === v })));
  const tone = n => { const k = n === 81 ? 'octave' : H.interval(n - 9); const ik = Object.hasOwn(IV_KEY, k) ? IV_KEY[k] : ''; return [h('b', null, H.letter(n)), h('span', null, ik ? msg(ik) : k)]; };
  const pitched = (rows, key, chord) => rows.map(r => {
    const n = key === 'bass' ? H.bassNote(r, 'A', 0) : r, top = key === 'bass' && r === 7, inside = chord.includes((n % 12));
    return line(top ? [h('b', null, 'A'), h('span', null, msg('house-iv-octave'))] : tone(n), cells(key + '-' + r, H.letter(n), s => d[key][s] === r, s => { const row = { ...d[key] }; if (row[s] === r) delete row[s]; else row[s] = r; set({ ...d, [key]: row }); }, inside ? 'hs-tone' : 'hs-passing'), inside ? 'hs-tone' : 'hs-passing');
  });
  const card = (key, id, notes, extra) => { const ck = Object.hasOwn(CARD_KEY, key + '-' + id) ? CARD_KEY[key + '-' + id] : ''; return B([h('strong', null, ck ? msg(ck) : id), h('small', null, notes), h('span', null, extra)], key + '-' + id, () => set({ ...d, [key]: id }), { on: d[key] === id, cls: 'hs-card' }); };
  const spell = l => l.map(H.letter).join(' \u00b7 '), pcs = l => l.map(n => n % 12);
  const chordOf = id => H.secondChord({ ...d, colour: d.colour || 'seventh', second: id });

  const BOARD = {
    kick: () => [halves(), count(), hits('kick', msg('house-layer-kick'))],
    clap: () => [halves(), count(), ghost(msg('house-layer-kick'), d.kick), hits('clap', msg('house-layer-clap')), hits('open', msg('house-open-hat'))],
    hats: () => [halves(), count(), ghost(msg('house-layer-kick'), d.kick), ghost(msg('house-open-hat'), d.open), hits('closed', msg('house-closed-hat')),
      h('div', { class: 'hs-pick', role: 'group', 'aria-label': msg('house-swing') }, h('b', null, msg('house-swing')), [50, 56, 62].map(v => B(msg(SWING_KEY[v] || 'house-swing-50'), 'swing-' + v, () => set({ ...d, swing: v }), { on: d.swing === v })))],
    time: () => [halves(), count(), ghost(msg('house-layer-kick'), d.kick), line([h('b', null, 'A'), h('span', null, msg('house-layer-bass'))], cells('time', msg('house-layer-bass'), s => d.bass[s] != null, s => toggle('bass', s, 0))),
      pick(msg('house-sound'), 'bassSound', Object.keys(H.SOUND.bass), 'house-bass-')],
    bass: () => [halves(), count(), ghost(msg('house-layer-kick'), d.kick), pitched(H.BASS_ROWS, 'bass', [9, 0, 4, 7]), octave('bassUp')],
    chords: () => [h('div', { class: 'hs-cards' }, Object.entries(H.COLOUR).map(([id, l]) => { const ck = Object.hasOwn(COLOUR_IS, id) ? COLOUR_IS[id] : ''; return card('colour', id, spell(l), ck ? msg(ck) : ''); })),
      halves(), count(), ghost(msg('house-layer-kick'), d.kick), hits('stab', msg('house-layer-chords')), pick(msg('house-sound'), 'chordSound', Object.keys(H.SOUND.chords), 'house-chords-')],
    second: () => [h('div', { class: 'hs-cards five' }, Object.keys(H.SECOND).map(id => { const sk = Object.hasOwn(SECOND_IS, id) ? SECOND_IS[id] : ''; return card('second', id, msg('house-over', { notes: spell(chordOf(id)), bass: id }), sk ? msg(sk) : ''); }))],
    hook: () => [halves(), count(), ghost(msg('house-layer-chords'), d.stab), pitched(H.HOOK_ROWS, 'hook', pcs(H.homeChord(d)).concat(9)), pick(msg('house-answer'), 'answer', ['same', 'home', 'rest'], 'house-answer-'),
      octave('hookUp'), pick(msg('house-sound'), 'hookSound', Object.keys(H.SOUND.hook), 'house-hook-')],
    plan: () => { const p = d.plan || H.PLAN; return [h('div', { class: 'hs-plan' }, h('span'), Array.from({ length: H.BLOCKS }, (_, b) => B(String(b * 8 + 1), 'from-' + b, () => play(b * 8), { say: msg('house-from', { bar: b * 8 + 1 }), cls: 'from' })),
      H.LAYERS.slice().reverse().map(l => [h('b', null, layerName(l)), p[l].map((v, b) => B('', 'plan-' + l + '-' + b, () => { const next = copy(p); next[l][b] = v ? 0 : 1; set({ ...d, plan: next }); }, { on: v, say: msg('house-block', { layer: layerName(l), bar: b * 8 + 1 }), cls: 'hs-cell' }))])), h('p', { class: 'soft' }, msg('house-plan-how'))]; },
    review: () => [h('label', { class: 'hs-song' }, msg('first-song-name'), h('input', { class: 'hs-title', value: d.name, placeholder: msg('first-my-song'), maxlength: 40, oninput: e => { d.name = e.target.value; keep(d); } }))],
  };
  const ready = () => ({ time: H.steps(d.bass).length > 0, bass: H.steps(d.bass).length > 0, chords: !!d.colour && H.steps(d.stab).length > 0, second: !!d.second, plan: true, review: true, clap: H.steps(d.clap).length + H.steps(d.open).length > 0, hats: H.steps(d.closed).length > 0, kick: H.steps(d.kick).length > 0, hook: H.steps(d.hook).length > 0 })[step()];

  // ------------------------------------------------------------------- the page
  const page = h('div', { class: 'first-stage hs' }); el.append(page);
  function draw() {
    if (closed) return;
    const id = step(), i = d.at, last = i === STEPS.length - 1, kept = page.contains(document.activeElement) ? document.activeElement.dataset.k : null, reach = whole() ? 6 : H.REACHED[i];
    const says = (id === 'review' ? H.review(d) : H.listen(d, id).slice(0, 3)).map(r => h('li', { class: r.good ? 'good' : 'try' }, h('p', null, remarkText(r, when)), r.fix && B(msg('house-do'), 'fix-' + r.id, () => set(r.fix(d)))));
    const top = h('div', { class: 'first-top' }, B(msg('first-styles'), 'styles', () => { close(); leave(); }), h('b', null, msg('first-style-line', { name: msg('first-house'), bpm: 124, beats: 4 })), h('span', null, msg('first-step-of', { index: i + 1, count: STEPS.length })));
    const bar = h('div', { class: 'hs-bar' }, B([sign(on ? STOP : PLAY), h('span', null, msg(on ? 'first-stop' : 'first-play'))], 'play', () => (on ? stop() : play()), { say: msg(on ? 'first-stop' : 'first-play'), cls: 'go' }),
      h('div', { class: 'hs-layers', role: 'group', 'aria-label': msg('house-heard') }, H.LAYERS.slice(0, reach).map(l => B(layerName(l), 'layer-' + l, () => { off[l] = !off[l]; draw(); refresh(); }, { on: !off[l] }))));
    const titleKey = id && Object.hasOwn(STEP_TITLE, id) ? STEP_TITLE[id] : '';
    const whyKey = id && Object.hasOwn(STEP_WHY, id) ? STEP_WHY[id] : '';
    const earKey = id && Object.hasOwn(STEP_EAR, id) ? STEP_EAR[id] : '';
    const why = h('section', { class: 'rcard ask' }, h('h2', null, titleKey ? msg(titleKey) : id), (whyKey ? msg(whyKey) : '').split('\n').filter(Boolean).map(t => h('p', null, t)), h('p', { class: 'hs-ear' }, h('b', null, msg('house-listen')), ' ', earKey ? msg(earKey) : ''));
    const ideas = IDEAS[id] && h('div', { class: 'hs-ideas' }, h('b', null, msg('house-ideas')), IDEAS[id].map((x, n) => { const ik = Object.hasOwn(IDEA_KEY, id + '-' + n) ? IDEA_KEY[id + '-' + n] : ''; const iw = Object.hasOwn(IDEA_WHY, id + '-' + n) ? IDEA_WHY[id + '-' + n] : ''; return B([h('strong', null, ik ? msg(ik) : ''), h('span', null, iw ? msg(iw) : '')], 'idea-' + n, () => set({ ...d, ...copy(x) }), { cls: 'hs-card' }); }));
    const next = B(msg(last ? 'first-open-in-notes' : 'first-next'), 'next', () => { if (!last) return go(i + 1); const s = H.song(d, make, { names: names() }); s.name = d.name.trim() || msg('first-my-song-in', { style: msg('first-house').toLocaleLowerCase(root.S88L10n.lang()) }); close(); g.leave(); if (g.openSong(s, s.name)) { Object.assign(g.U, { t: 3, tab: 'notes', shut: false }); g.paint(); } }, { dead: !ready(), cls: 'go' });
    const work = h('section', { class: 'rcard first-work' }, h('div', { class: 'hs-board' }, BOARD[id]()), h('ul', { class: 'hs-says', role: 'status' }, trouble ? h('li', { class: 'try' }, h('p', null, trouble)) : says), ideas,
      h('div', { class: 'first-controls' }, B(msg('first-back'), 'back', () => go(i - 1), { dead: !i }), B(msg('first-take-back'), 'undo', takeBack, { dead: !history.length }), next));
    page.replaceChildren(top, bar, h('div', { class: 'first-layout' }, why, work)); lit = -1; lent?.changed();
    if (kept) page.querySelector('[data-k="' + kept + '"]')?.focus({ preventScroll: true });
  }
  /** the column that sounds, and in the whole song the eight bars that do */
  function follow() {
    if (closed) return; clock = requestAnimationFrame(follow);
    const at = on && player.on === heard && player.status?.transport?.playing ? player.status.transport.posSteps : null, now = at == null ? -1 : whole() ? Math.floor(at / 128) % H.BLOCKS : Math.floor(at) % 16;
    if (now === lit) return; lit = now;
    page.querySelectorAll('.sounding').forEach(x => x.classList.remove('sounding')); if (now < 0) return;
    if (step() === 'plan') page.querySelectorAll('[data-k^="plan-"][data-k$="-' + now + '"],[data-k="from-' + now + '"]').forEach(x => x.classList.add('sounding'));
    else page.querySelectorAll('[data-s="' + now + '"],.hs-cell[data-k$="-' + now + '"]').forEach(x => x.classList.add('sounding'));
  }
  function close() { if (closed) return; closed = true; cancelAnimationFrame(clock); lent?.end(); wide.removeEventListener('change', draw); unwatch(); hush(); page.remove(); }
  const wide = matchMedia('(max-width: 820px)'); wide.addEventListener('change', draw);
  lent = g.lendBar?.({
    bpm: 124, metre: { num: 4, den: 4 },
    playing: () => !!on, play: () => (on ? stop() : play()),
    steps: () => (on && player.on === heard && player.status?.transport?.playing ? player.status.transport.posSteps : 0),
    canUndo: () => history.length > 0, undo: takeBack
  });
  draw(); follow();
  return { paint() {}, close, go: n => { if (n >= 0 && n < d.at) go(n); } };
};
})(window);
