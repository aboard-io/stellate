// MUSIC OF THE WORLD, as a room (docs/THEORY-PLAN.md): the map of the subjects with their lessons, the shelf of rhythms, scales and
// tunings, and what the open song is made of. A thing on the shelf is drawn, heard on an engine of its own with the song left alone,
// and put in the song when asked (theory.use). What the things are is S88World's (ui/os/music/world.js, ui/spl/theory/index.json);
// which lessons there are, ui/spl/theory/lessons.json. Fills S88Rooms.made.theory. S88Rooms.theoryAt: the part to open at.
(function () {
'use strict';
const { t: msg, fromSource } = window.S88L10n;
const M = window.S88, A = window.S88App, L = window.S88L, W = window.S88World, R = window.S88TheoryRing, P = window.S88Plain, { h, choice } = P, S = () => M.song;
const NS = 'http://www.w3.org/2000/svg', s = (tag, o, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(o || {})) if (v != null && v !== false) e.setAttribute(k, v); e.append(...kids.flat().filter(x => x != null)); return e; };
const REGIONS = window.S88L10n.table(() => ({ Everywhere: msg('theory-region-everywhere'), Africa: msg('theory-region-africa'), 'West Asia': msg('theory-region-west-asia'), 'South Asia': msg('theory-region-south-asia'), 'Southeast Asia': msg('theory-region-southeast-asia'), 'East Asia': msg('theory-region-east-asia'), Europe: msg('theory-region-europe'), 'The Caribbean': msg('theory-region-caribbean'), 'North America': msg('theory-region-north-america'), 'South America': msg('theory-region-south-america'), Oceania: msg('theory-region-oceania'), New: msg('theory-region-new') }));
const FIRST = { rhythm: 'rhythm/north-india/tintal', scale: 'scale/north-india/bhimpalasi', tuning: 'tuning/java/slendro', example: 'harmony/united-states/twelve-bar-blues' };
const KNOWN = window.S88L10n.table(() => ({ 'learn:ear': msg('theory-l-ear'), 'learn:cof': msg('theory-l-fifths'), 'learn:chords': msg('theory-l-chords'), 'learn:form': msg('theory-l-form'), 'course:drums': msg('theory-l-drums'), 'course:bass': msg('theory-l-bass'), 'course:harmony': msg('theory-l-harmony'), 'course:counterpoint': msg('theory-l-counterpoint'), 'room:score': msg('theory-l-score') }));
const SUBJECT = window.S88L10n.table(() => ({ sound: [msg('theory-s-sound'), msg('theory-s-sound-about')], rhythm: [msg('theory-s-rhythm'), msg('theory-s-rhythm-about')], pitch: [msg('theory-s-pitch'), msg('theory-s-pitch-about')], melody: [msg('theory-s-melody'), msg('theory-s-melody-about')], harmony: [msg('theory-s-harmony'), msg('theory-s-harmony-about')], form: [msg('theory-s-form'), msg('theory-s-form-about')], colour: [msg('theory-s-colour'), msg('theory-s-colour-about')], words: [msg('theory-s-words'), msg('theory-s-words-about')], writing: [msg('theory-s-writing'), msg('theory-s-writing-about')], chance: [msg('theory-s-chance'), msg('theory-s-chance-about')] }));
/** a small picture for each subject */
const drawn = id => { const p = (d, o = {}) => s('path', { d, fill: 'none', stroke: 'currentColor', 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...o }), c = (x, y, r, o = {}) => s('circle', { cx: x, cy: y, r, fill: 'currentColor', ...o }), l = Array.from;
  const D = { sound: () => p('M4 30C12 2 20 2 28 30S44 58 52 30S66 12 72 30S82 40 88 30'), rhythm: () => [c(46, 30, 22, { fill: 'none', stroke: 'currentColor', 'stroke-width': 3 }), ...[0, 3, 6, 10, 12].map(i => c(46 + 22 * Math.sin(i / 8 * Math.PI), 30 - 22 * Math.cos(i / 8 * Math.PI), 5))],
    pitch: () => [p('M6 40H86'), ...[0, 150, 300, 500, 700, 850, 1050, 1200].map((x, i) => p(`M${6 + x / 15} 40V${i % 7 ? 26 : 14}`))], melody: () => p('M6 44L20 34L32 38L46 14L58 24L70 20L86 42'), harmony: () => [14, 28, 42].map((y, i) => p(`M6 ${y}H38Q46 ${y} 50 ${y + [6, 0, -4][i]}H86`)),
    form: () => l({ length: 6 }, (_, i) => s('rect', { x: 5 + i * 14, y: [30, 18, 30, 18, 38, 18][i], width: 11, height: 52 - [30, 18, 30, 18, 38, 18][i], rx: 2.5, fill: 'currentColor' })), colour: () => l({ length: 9 }, (_, i) => p(`M${8 + i * 9.5} 50V${50 - [38, 20, 30, 10, 22, 7, 13, 5, 7][i]}`, { 'stroke-width': 4.5 })),
    words: () => [p('M10 38Q46 -2 82 38Q46 62 10 38'), p('M20 37Q46 26 72 37')], writing: () => [...[16, 24, 32, 40, 48].map(y => p(`M5 ${y}H87`, { 'stroke-width': 1.6 })), c(28, 40, 5), c(48, 28, 5), c(68, 36, 5), p('M33 40V18M53 28V8M73 36V14', { 'stroke-width': 2 })], chance: () => l({ length: 14 }, (_, i) => c(8 + (i * i * 17 % 79), 8 + (i * i * i * 11 % 47), 2 + i * 7 % 4)) };
  return s('svg', { viewBox: '0 0 92 60', width: 92, height: 60, 'aria-hidden': 'true' }, D[id]()); };

/** play, or stop */
const mark = on => s('svg', { width: 14, height: 14, viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('path', { fill: 'currentColor', d: on ? 'M5 5h14v14H5z' : 'M6 4l14 8-14 8z' }));

/** a note's name as it is drawn: E half-flat as E and its sign */
const short = n => String(n).replace(/ half-flat$/, '\u00bd\u266d').replace(/ koron$/, '\u00bd\u266d').replace(/ flat$/, '\u266d').replace(/ sharp$/, '\u266f').replace(/^flat /, '\u266d');

window.S88Rooms.made.theory = async (el, g) => {
  await window.S88Rooms.need('room-theory.css'); await A.worldReady(); const map = (await L.fetchJSON('spl/theory/lessons.json')) || [];
  const subjects = map.map(q => ({ ...q, lessons: q.lessons.map(x => W.lessonWords(x.id, x, fromSource)) }));
  const get = id => W.inSong(S(), id);
  const display = x => x === W.get(x.id) ? W.recordWords(x, fromSource) : x;
  const now = A.worldNow(), st = { tab: window.S88Rooms.theoryAt || 'map', at: { rhythm: now.rhythm?.id || FIRST.rhythm, scale: now.scale?.id || FIRST.scale, tuning: now.tuning?.id || FIRST.tuning, example: FIRST.example }, find: '' }; window.S88Rooms.theoryAt = null;
  const pl = window.S88Audition.page; let hearing = null, raf = 0, pics = [], why = null, note = 0, busy = '';
  let progress = {};
  try { progress = JSON.parse(localStorage.getItem('s88.rooms') || '{}') || {}; } catch (e) { /* private */ }
  const finished = id => !!progress[id.replace(/^studio:/, '')]?.finished;
  const hush = () => { ++note; busy = ''; cancelAnimationFrame(raf); if (hearing) pl.stop(); hearing = null; pics.forEach(p => p.tick(-1)); };
  /** the playhead: where the other engine is, in the rhythm's own steps */
  const run = () => {
    raf = requestAnimationFrame(run);
    const t = pl.status?.transport, x = hearing && get(hearing);
    if (!x || !t?.playing) return;
    pics.forEach(p => p.tick(t.posSteps / (x.triple ? 4 / 3 : 1)));
  };
  const hear = async x => {
    if (hearing === x.id) { hush(); g.paint(); return; }
    hush();
    if (g.playing()) g.play();
    hearing = busy = x.id;
    g.paint();
    try {
      const song = await A.worldSong(get(x.id));
      if (hearing !== x.id) return;
      await pl.play('theory:' + x.id, song);
      run();
    } catch (e) { hearing = null; g.say(String(e.message || e)); }
    busy = '';
    g.paint();
  };
  /** one note of a scale, on its own instrument */
  const one = async (x, d) => {
    hush();
    const mine = ++note, raw = get(x.id), song = await A.worldSong(raw);
    const p = song.tracks.find(q => q.name === W.trackName(raw))?.patterns[0];
    if (mine !== note || !p) return;
    const n = 60 + W.degree(raw, d) + (W.fits(raw) ? song.key || 0 : 0);
    p.notes = [{ ...p.notes[0], s: 0, n, l: 6, v: 100 }];
    p.len = 256;
    song.sections.forEach(q => { q.bars = 16; });
    await pl.play('theory:note:' + mine, song);
  };
  const pick = (kind, id) => {
    hush();
    if (kind !== st.tab) st.find = '';
    st.tab = kind;
    st.at[kind] = id;
    g.paint();
    requestAnimationFrame(() => {
      const title = el.querySelector('.th-head h3');
      if (!title) return;
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
      el.scrollTop = 0;
    });
  };
  const use = async x => { hush(); const was = JSON.stringify(S().theory || null); await window.S88C.exec('theory.use', { id: x.id }); if (JSON.stringify(S().theory || null) !== was || W.sort(x) !== 'rhythm') g.say(msg('theory-in-the-song', { name: x.name })); g.paint(); };

  // ================================================================= the map
  const startEl = () => {
    const tip = W.follow(subjects, progress);
    if (!tip) return null;
    const lesson = subjects.flatMap(q => q.lessons).find(x => x.id === tip.id);
    const label = tip.action === 'start' ? msg('theory-start') :
      tip.action === 'resume' ? msg('theory-resume') : msg('theory-next');
    return h('button', { type: 'button', class: 'rcard th-start', 'data-k': 'start',
      onclick: () => g.enter(lesson.id) }, h('b', null, label),
      h('span', null, h('strong', null, lesson.title), h('small', null, lesson.about)));
  };
  const mapEl = () => h('div', { class: 'th-map' }, subjects.map(q => { const [name, about] = SUBJECT[q.id], n = q.lessons.length, k = q.lessons.filter(x => finished(x.id)).length;
    return h('section', { class: 'rcard th-sub', 'aria-label': name }, h('div', { class: 'th-top' }, drawn(q.id), h('div', null, h('h3', null, name), h('p', null, about))),
      n ? h('ol', { class: 'th-less', 'aria-label': msg('theory-lessons-of', { name }) }, q.lessons.map((x, i) => h('li', null, h('button', { type: 'button', class: finished(x.id) ? 'done' : '', 'data-k': x.id, onclick: () => g.enter(x.id) }, h('i', null, finished(x.id) ? '\u2713' : String(i + 1)), h('span', null, h('b', null, x.title), h('small', null, x.about)))))) : null,
      n ? h('p', { class: 'th-far' }, msg('theory-done-of', { done: k, count: n })) : null,
      h('div', { class: 'th-also' }, (q.id === 'rhythm' ? ['rhythm'] : q.id === 'pitch' ? ['scale', 'tuning'] : []).map(kind => h('button', { type: 'button', class: 'pl-b', 'data-k': 'shelf:' + kind, onclick: () => pick(kind, st.at[kind]) }, kind === 'rhythm' ? msg('theory-all-rhythms') : kind === 'scale' ? msg('theory-all-scales') : msg('theory-all-tunings'))),
        W.all('example').some(x => W.subject(x) === q.id) && h('button', { type: 'button', class: 'pl-b', 'data-k': 'shelf:' + q.id, onclick: () => pick('example', W.all('example').find(x => W.subject(x) === q.id).id) }, msg('theory-examples')),
        q.also.map(x => h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': x.id, onclick: () => g.enter(x.id) }, KNOWN[x.id] || x.title)))); }));

  // ================================================================= the shelf
  const listEl = kind => {
    const results = h('div', { class: 'th-results' });
    const input = h('input', { type: 'search', class: 'th-find', 'data-k': 'find',
      'aria-label': msg('theory-find'), placeholder: msg('theory-find'), value: st.find,
      oninput: () => { st.find = input.value; filter(); } });
    const all = W.records(S(), kind).map(raw => ({ raw, x: display(raw) }));
    const groups = kind === 'example' ? subjects.map(q => [q.id, SUBJECT[q.id][0]]) :
      REGIONS.map(r => [r, W.regionWords(r, fromSource)]);
    const item = x => {
      const selected = x.id === st.at[kind];
      return h('button', { type: 'button', class: selected ? 'pl-b' : 'pl-b pl-q',
        'data-k': x.id, 'aria-pressed': String(selected), onclick: () => pick(kind, x.id) }, x.name);
    };
    function filter() {
      const byGroup = new Map();
      for (const { raw, x } of all) {
        if (st.find && !W.matches(raw, st.find) && !W.matches(x, st.find)) continue;
        const key = raw !== W.get(raw.id) ? 'own' : kind === 'example' ? W.subject(raw) : raw.region;
        if (!byGroup.has(key)) byGroup.set(key, []);
        byGroup.get(key).push(item(x));
      }
      const sections = [['own', msg('theory-own')], ...groups].filter(([key]) => byGroup.has(key));
      results.replaceChildren(...sections.map(([key, title]) =>
        h('section', null, h('h4', null, title), h('div', { class: 'th-items' }, byGroup.get(key)))));
      if (!sections.length) results.append(h('p', { class: 'rnone', role: 'status' }, msg('theory-none')));
    }
    filter();
    return h('div', { class: 'th-list' }, input, results);
  };
  const find = () => {
    const input = el.querySelector('.th-find');
    input.focus({ preventScroll: true });
    input.scrollIntoView({ block: 'start' });
  };
  const facts = x => [
    x.use && h('p', { class: 'th-use' }, x.use),
    x.varies && h('div', { class: 'th-varies' },
      h('b', null, msg('theory-it-varies')), h('p', null, x.varies)),
    !!x.source?.length && h('details', { 'data-k': 'src' },
      h('summary', null, msg('theory-where-from')), h('p', null, x.source.join('. ') + '.'))
  ];
  const head = x => h('header', { class: 'th-head' },
    h('div', null, h('h3', null, x.name, x.native && h('span', { class: 'th-native', lang: '' }, x.native)),
      h('p', null, [x.said, x.place].filter(Boolean).join(' · ')), h('p', { class: 'th-who' }, x.who)),
    h('div', { class: 'th-acts' },
      h('button', { type: 'button', class: 'pl-b', 'data-k': 'hear',
        'aria-pressed': String(hearing === x.id), 'aria-busy': String(busy === x.id), onclick: () => hear(x) },
      mark(hearing === x.id), hearing === x.id ? msg('theory-stop') : msg('theory-hear')),
      h('button', { type: 'button', class: 'pl-b', 'data-k': 'use', onclick: () => use(x) },
        Object.values(A.worldNow()).some(q => q?.id === x.id) ? msg('theory-again') : msg('theory-use')),
      h('button', { type: 'button', class: 'pl-b pl-q th-jump', 'data-k': 'jump', onclick: find },
        msg('theory-others'))));
    const groups = () => kind === 'example' ? subjects.map(q => [SUBJECT[q.id][0], (st.find ? W.find(kind, st.find) : W.all(kind)).filter(x => W.subject(x) === q.id)]).filter(x => x[1].length) : Object.entries(REGIONS).map(([r, name]) => [name, (st.find ? W.find(kind, st.find) : W.all(kind)).filter(x => x.region === r)]).filter(x => x[1].length);
  const rhythmEl = x => { const ring = R.ring(x, { label: msg('theory-ring-said', { name: x.name, count: x.pulses, groups: x.groups.join(' + ') }) }), words = R.strokes(x), signs = new Set(W.marks(x).map(m => m.sign === 'sam' || m.sign === 'start' ? 'start' : m.sign === 'wave' ? 'wave' : m.sign === 'part' ? 'part' : 'clap')); pics = [ring, words].filter(Boolean);
    return h('article', { class: 'rcard th-one', 'data-id': x.id }, head(x), h('div', { class: 'th-pic' }, h('div', { class: 'th-ringbox' }, ring), h('div', { class: 'th-side' }, h('p', { class: 'th-sum' }, h('b', null, msg('theory-beats-round', { count: x.pulses })), ' ', x.groups.length > 1 ? x.groups.join(' + ') : ''), words,
      h('div', { class: 'th-key' }, W.rows(x).map((n, i) => !W.hits(x).some(q => q.n === i) ? null : h('span', null, h('i', { style: { background: R.colours[i % 8] } }), A.titleCase ? A.titleCase(n) : n[0] + n.slice(1).toLowerCase()))), h('div', { class: 'th-key' }, signs.has('start') && R.legend('start', x.ends ? msg('theory-sign-end') : msg('theory-sign-start')), signs.has('clap') && R.legend('clap', msg('theory-sign-clap')), signs.has('wave') && R.legend('wave', msg('theory-sign-wave')), signs.has('part') && R.legend('part', x.ends ? msg('theory-sign-part-end') : msg('theory-sign-part'))), ...facts(x)))); };
  /** the notes of a scale where they stand along the octave, over the twelve keys: the way up above the line, the way down below */
  const scaleEl = x => { const n = x.steps.length, per = x.period || 1200, at = c => 4 + c / per * 92, full = x.steps.map((_, i) => i + 1), up = x.up || full, down = x.down || full, same = up.join() === down.join(), fits = W.fits(x), many = n > 14;
    const dot = (d, y, small) => { const c = d > n ? per : x.steps[d - 1], info = d > n ? { rest: true, king: false } : { rest: (x.rests || [1]).includes(d), king: x.king === d }, name = d > n ? (x.names || [])[0] || '1' : (x.names || [])[d - 1] || String(d); return h('button', { type: 'button', class: 'th-note' + (info.king ? ' king' : info.rest ? ' rest' : '') + (small ? ' small' : ''), 'data-k': 'n' + y + '.' + d, style: { left: at(c) + '%', top: y + 'px' }, 'aria-label': msg('theory-note-said', { name, cents: Math.round(c), rest: info.king || info.rest ? 'yes' : 'no' }), onclick: () => one(x, d) }, many ? '' : short(name)); };
    const line = h('div', { class: 'th-octave' + (same ? ' same' : '') + (x.steps.concat(per).some((c, i, l) => i && c - l[i - 1] < 130) ? ' tight' : ''), dir: 'ltr', role: 'group', 'aria-label': msg('theory-notes-of', { name: x.name }) }, h('div', { class: 'th-keys', 'aria-hidden': 'true' }, per === 1200 ? Array.from({ length: 13 }, (_, i) => h('i', { class: [1, 3, 6, 8, 10].includes(i) ? 'b' : '', style: { left: at(i * 100) + '%' } })) : null),
      (many ? full : up).concat(n + 1).map(d => dot(d, 34, many)), !same && [n + 1].concat(down.slice().reverse()).map(d => dot(d, 132)), !same && h('small', { class: 'th-way', style: { top: '4px' } }, msg('theory-going-up')), !same && h('small', { class: 'th-way', style: { top: '172px' } }, msg('theory-coming-down')));
    pics = []; return h('article', { class: 'rcard th-one', 'data-id': x.id }, head(x), line, h('div', { class: 'th-side' },
      h('table', { class: 'th-cents' }, h('caption', { class: 'sr' }, msg('theory-notes-of', { name: x.name })), h('tbody', null, h('tr', null, h('th', { scope: 'row' }, msg('theory-cents')), (many ? [] : x.steps).map(c => h('td', null, String(Math.round(c * 10) / 10)))), x.ratios && h('tr', null, h('th', { scope: 'row' }, msg('theory-ratio')), x.ratios.map(q => h('td', null, q))))),
      many && h('p', null, msg('theory-each-step', { cents: Math.round(per / n * 10) / 10, count: n })), x.time && h('p', null, h('b', null, msg('theory-time')), ' ', x.time), x.parts && h('p', null, h('b', null, msg('theory-parts')), ' ', x.parts.join(', ')),
      h('p', { class: 'th-soft' }, x.king || x.rests ? msg('theory-rests-said') : '', ' ', fits ? '' : msg('theory-step-a-key')), ...facts(x))); };
  /** an example: its parts as notes over one another, with what happens named above them */
  const exampleEl = x => { const q = W.score(x), all = q.parts.flatMap(p => p.notes.map(n => n.n)), lo = Math.min(...all) - 1, hi = Math.max(...all) + 1, H = Math.max(150, Math.min(300, (hi - lo) * 8)), pc = v => v / q.len * 100 + '%', line = h('i', { class: 'th-now' }), bars = Math.ceil(q.len / 16);
    const roll = h('div', { class: 'th-roll', style: { height: H + 'px' }, role: 'img', 'aria-label': msg('theory-example-said', { name: x.name, parts: q.parts.map(p => g.nice(p.name)).join(', ') }) }, Array.from({ length: bars }, (_, i) => h('i', { class: 'th-bar', style: { left: pc(i * 16) } })),
      q.parts.map((p, i) => p.notes.map(n => h('b', { style: { left: pc(n.s), width: `max(4px, calc(${n.l / q.len * 100}% - 2px))`, top: (hi - n.n - 0.5) / (hi - lo) * 100 + '%', background: R.colours[i % 8] } }))), line);
    roll.tick = at => { const on = at != null && at >= 0; line.style.display = on ? 'block' : 'none'; if (on) line.style.left = pc(at % q.len); }; roll.tick(-1); pics = [roll];
    const marks = q.marks.length ? h('ol', { class: 'th-marks' + (q.marks.length > 8 ? ' many' : '') }, q.marks.map(m => h('li', { style: { left: pc(m.at), width: pc(m.len) } }, m.says))) : null;
    return h('article', { class: 'rcard th-one', 'data-id': x.id }, head(x), h('div', { class: 'th-example' }, marks, roll), h('div', { class: 'th-key' }, q.parts.map((p, i) => h('span', null, h('i', { style: { background: R.colours[i % 8] } }), g.nice(p.name)))), h('div', { class: 'th-side' }, facts(x))); };
  const shelfEl = kind => {
    const x = display(get(st.at[kind]) || W.all(kind)[0]);
    const card = kind === 'rhythm' ? rhythmEl(x) : kind === 'example' ? exampleEl(x) : scaleEl(x);
    return h('div', { class: 'th-shelf' }, card, h('div', { class: 'rcard' }, listEl(kind)));
  };

  // ================================================================= why does this work
  const SAY = { cycle: 'theory-why-cycle', line: 'theory-why-line', backbeat: 'theory-why-backbeat', cross: 'theory-why-cross', late: 'theory-why-late', inside: 'theory-why-inside', outside: 'theory-why-outside', rests: 'theory-why-rests', five: 'theory-why-five', tuning: 'theory-why-tuning', swing: 'theory-why-swing' };
  const whyEl = () => {
    why = W.why(S());
    const line = (f, i) => {
      const raw = f.thing && get(f.thing), x = raw && display(raw), a = { ...f.a };
      if (x && a.name) a.name = x.name;
      if (a.part) a.part = String(a.part).split(', ').map(q => g.nice(q)).join(', ');
      return h('li', null, h('p', null, msg(SAY[f.id], a)),
        x && h('button', { type: 'button', class: 'pl-b', 'data-k': 'why' + i,
          onclick: () => pick(W.sort(x), x.id) }, msg('theory-show', { name: x.name })));
    };
    return h('div', { class: 'rcard th-why' }, h('h3', null, msg('theory-why-title')),
      why.length ? h('ul', null, why.map(line)) : h('p', { class: 'rnone' }, msg('theory-why-none')),
      h('p', { class: 'th-soft' }, msg('theory-why-counted')));
  };
  const SAY = {
    cycle: ({ name, n, groups }) => msg('theory-why-cycle', { name, n, groups }),
    line: ({ part, name }) => msg('theory-why-line', { part, name }),
    backbeat: ({ part }) => msg('theory-why-backbeat', { part }),
    cross: ({ part, a, b }) => msg('theory-why-cross', { part, a, b }),
    late: ({ part, n }) => msg('theory-why-late', { part, n }),
    inside: ({ name, part }) => msg('theory-why-inside', { name, part }),
    outside: ({ part, share, name }) => msg('theory-why-outside', { part, share, name }),
    rests: ({ part }) => msg('theory-why-rests', { part }),
    five: ({ part }) => msg('theory-why-five', { part }),
    tuning: ({ name }) => msg('theory-why-tuning', { name }),
    swing: ({ ratio }) => msg('theory-why-swing', { ratio }),
  const whyEl = () => { why = W.why(S()); return h('div', { class: 'rcard th-why' }, h('h3', null, msg('theory-why-title')), why.length ? h('ul', null, why.map((f, i) => { const x = f.thing && W.get(f.thing), a = Object.assign({}, f.a, f.a.part ? { part: String(f.a.part).split(', ').map(q => g.nice(q)).join(', ') } : {}); return h('li', null, h('p', null, SAY[f.id](a)), x && h('button', { type: 'button', class: 'pl-b', 'data-k': 'why' + i, onclick: () => pick(W.sort(x), x.id) }, msg('theory-show', { name: x.name }))); })) : h('p', { class: 'rnone' }, msg('theory-why-none')),

  const paint = () => {
    if (hearing && !get(hearing)) hush();
    pics = [];
    const top = h('div', { class: 'rbar' }, h('h2', null, msg('theory-title')), choice(msg('theory-title'), [['map', msg('theory-map')], ['rhythm', msg('theory-rhythms')], ['scale', msg('theory-scales')], ['tuning', msg('theory-tunings')], ['example', msg('theory-examples')], ['why', msg('theory-this-song')]], st.tab, v => { hush(); st.tab = v; st.find = ''; g.paint(); el.scrollTop = 0; }));
    if (st.tab === 'map') el.replaceChildren(top, ...[startEl(), mapEl()].filter(Boolean));
    else el.replaceChildren(top, st.tab === 'why' ? whyEl() : shelfEl(st.tab)); };
  paint(); return { paint, close: () => { hush(); } };
};
})();
