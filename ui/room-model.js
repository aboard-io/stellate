// MODEL A RECORDING, as a room (docs/FIT.md, "In the browser"): single notes come in, by file or microphone; the page finds them,
// asks which instrument they are nearest to, and moves that instrument's settings until it sounds like them, playable at every
// step. What it knows and does is ui/os/app/model-from.js; what is heard, ui/room-model-audio.js. Fills S88Rooms.made.model.
(function () {
'use strict';
const { S88: M, S88App: A, S88Plain: P } = window, state = A.modelFrom, { h } = P, msg = window.S88L10n.t;
const run = (id, args) => window.S88C.exec('model.' + id, args), svg = (name, size) => window.S88Icons.svg(name, size);
const places = (x, n = 1) => window.S88Units.number(x, { places: n });
const button = (words, id, go, more = {}) => h('button', { type: 'button', class: 'pl-b', 'data-mf': id, onclick: go || (() => run(id)), ...more }, words);
const put = (el, text) => { if (el.textContent !== text) el.textContent = text; };
// one of each family that can be modelled, for the page before there is a recording
const KINDS = [['Oboe', () => msg('mfr-winds')], ['Trumpet', () => msg('mfr-brass')], ['Violin', () => msg('mfr-bowed')], ['Nylon guitar', () => msg('mfr-plucked')], ['Marimba', () => msg('mfr-struck')], ['Grand piano', () => msg('mfr-pianos')]];

/** the instrument as it stands, and where it is played. its patch, or the library's */
function instrument(model, patch, w, ht, key) {
  const op = patch.ops.find(o => o.type === model.op.type);
  // (the drawing leaves a line under itself for words: here they are outside it)
  const inner = window.S88ModelPictures.draw(op, patch, w, ht + 20, { dry: true, bare: true, key });
  return inner ? `<svg class="mp" viewBox="0 0 ${w} ${ht}" aria-hidden="true">${inner.replace(/ tabindex="0" role="slider"[^>]*/g, '')}</svg>` : '';
}

// ================================================================== the pictures: the recording behind, the model in front
const NS = 'http://www.w3.org/2000/svg';
/** a drawing the size of its box, W by H, from marks made by the caller */
function drawing(el, make) {
  const W = el.clientWidth, H = el.clientHeight;
  if (!W || !H) return;
  const text = (x, y, words, at = 'middle', cls = '') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${at}" class="${cls}">${words}</text>`;
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', `0 0 ${W} ${H}`);
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = make(W, H, text);
  el.replaceChildren(s);
}
const LEFT = 34, FOOT = 20;
const rows = (W, y, list, text) => list.map(db => `<path class="mf-grid" d="M${LEFT} ${y(db).toFixed(1)}H${W}"/>` + text(LEFT - 6, y(db) + 4, db ? '−' + -db : '0 dB', 'end')).join('');
const dots = (pts, r) => `<path class="mf-line" d="M${pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L')}"/>` + (r ? pts.map(p => `<circle class="mf-dot" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${r}"/>`).join('') : '');
/** how strong each harmonic is, or each third of an octave for a bar, whose partials are not harmonics */
function tone(el, heard, mine, bars) {
  const pick = f => (bars ? f.band : f.harm), a = pick(heard), b = mine && pick(mine);
  let n = bars ? a.length : Math.min(24, a.length);
  while (n > 8 && a[n - 1] < -54 && (!b || b[n - 1] < -54)) --n;
  const top = Math.max(...a.slice(0, n), ...(b ? b.slice(0, n) : [])), low = 50;
  drawing(el, (W, H, text) => {
    const base = H - FOOT, y = v => 10 + (base - 10) * Math.min(1, Math.max(0, -v / low)), step = (W - LEFT) / n, x = i => LEFT + step * (i + 0.5), wide = Math.min(30, step * 0.68);
    const names = Array.from({ length: n }, (_, i) => i).filter(i => (bars ? i % 3 === 1 : n <= 12 || i === 0 || (i + 1) % (step < 13 ? 4 : 2) === 0));
    return rows(W, y, [0, -20, -40], text)
      + a.slice(0, n).map((v, i) => `<rect class="mf-bar" x="${(x(i) - wide / 2).toFixed(1)}" y="${y(v - top).toFixed(1)}" width="${wide.toFixed(1)}" height="${Math.max(0, base - y(v - top)).toFixed(1)}" rx="2"/>`).join('')
      + (b ? dots(b.slice(0, n).map((v, i) => [x(i), y(v - top)]), Math.min(4, step * 0.28)) : '')
      + names.map(i => text(x(i), H - 4, bars ? hertz(50 * 2 ** (i / 3)) : String(i + 1))).join('');
  });
}
const hertz = f => (f < 950 ? String(Math.round(f / 10) * 10) : places(f / 1000, 0) + 'k');
/** how loud the note is as it goes on */
function falling(el, heard, mine) {
  const a = heard.fall || [], b = mine?.fall, n = Math.max(a.length, 2);
  drawing(el, (W, H, text) => {
    const base = H - FOOT, y = v => 10 + (base - 10) * Math.min(1, Math.max(0, -v / 45)), x = i => LEFT + (W - LEFT - 8) * i / (n - 1), line = l => l.slice(0, n).map((v, i) => [x(i), y(v)]);
    const every = n > 26 ? 10 : 4, area = line(a);
    return rows(W, y, [0, -20, -40], text) + (area.length > 1 ? `<path class="mf-area" d="M${LEFT} ${base}L${area.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L')}V${base}Z"/>` : '')
      + (b && b.length > 1 ? dots(line(b)) : '') + Array.from({ length: Math.ceil(n / every) }, (_, i) => i * every).filter(i => i < n - 1).map(i => text(x(i), H - 4, i ? msg('mfr-seconds', { s: places(i * 0.05) }) : '0', i ? 'middle' : 'start')).join('');
  });
}
/** a note's own sound, small: its height over time */
function shape(x, note, W, H) {
  const rate = window.S88FitJob.RATE, a = Math.round(note.start * rate), n = Math.max(1, Math.round((note.end - note.start) * rate)), cols = W / 3, tops = Array.from({ length: cols }, (_, c) => { let t = 0; for (let i = a + Math.floor(c * n / cols), e = a + Math.floor((c + 1) * n / cols); i < e; i += 7) t = Math.max(t, Math.abs(x[i] || 0)); return t; }), most = Math.max(1e-6, ...tops);
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${tops.map((t, c) => { const q = Math.max(0.6, t / most * H / 2); return `M${c * 3 + 1.5} ${(H / 2 - q).toFixed(1)}v${(2 * q).toFixed(1)}`; }).join('')}"/></svg>`;
}

window.S88Rooms.made.model = async (el, g) => {
  await window.S88Rooms.need('fit-notes.js?2', 'fit-job.js?2', 'fit-search.js?3');
  const J = window.S88FitJob, still = matchMedia('(prefers-reduced-motion: reduce)');
  state.tools ||= { job: J, notes: window.S88FitNotes, search: () => window.S88FitSearch(), shapes: window.S88ModelShapes };
  let gone = false, models = [], sample = 0, frame = 0, wake = [], takeId = 0;
  const waves = new WeakMap();
  const audio = window.S88Rooms.modelAudio(() => paint());
  state.catalog().then(l => { models = l; paint(); });

  // ================================================================ what there is
  const page = h('div', { class: 'mf-page' });
  const picker = h('input', { type: 'file', accept: 'audio/*', hidden: true, 'aria-label': msg('mfr-choose'), onchange: () => { take(picker.files[0]); picker.value = ''; } });
  const choose = button(msg('mfr-choose'), 'choose'), record = button(null, 'record');
  const make = button(msg('mfr-make'), 'make', () => { run('compare', { model: true }); run('make'); }, { class: 'pl-b mf-main' }), keep = button(msg('mfr-keep'), 'keep', () => g.ask(keep, msg('mfr-name'), state.name(), async name => { if (await run('keep', { name }) !== false) g.say(msg('mfr-kept-say', { name })); }));
  const hear = button(null, 'play');
  const side = P.choice(msg('mfr-listen'), [[false, msg('mfr-recording')], [true, msg('mfr-model')]], false, model => run('compare', { model }));
  side.setAttribute('aria-keyshortcuts', 'B');
  side.title = msg('mfr-switch-tip');
  const bar = h('progress', { max: 100, 'aria-label': msg('mfr-progress') }), stop = button(msg('mfr-stop'), 'stop');
  const job = h('div', { class: 'mf-job' }, bar, stop);
  const top = h('div', { class: 'rbar' }, h('span', { html: svg('modelFrom', 24) }), h('h2', null, msg('mfr-title')), h('span', { class: 'sp' }), choose, record);
  const controls = h('div', { class: 'mf-controls' }, make, job, keep, h('span', { class: 'sp' }), hear, side);
  const headline = h('p', { class: 'mf-says', role: 'status' }), detail = h('p', { class: 'mf-detail' });
  const key = (cls, words) => h('span', { class: 'mf-key ' + cls }, h('i'), words), legend = () => h('span', { class: 'mf-keys' }, key('rec', msg('mfr-recording')), key('mod', msg('mfr-model')));
  const card = (cls, title, ...kids) => h('section', { class: 'rcard ' + cls, 'aria-label': title.textContent || title }, ...kids);
  const name = h('h3'), stands = h('div', { class: 'mf-stands', role: 'img' }), played = h('span', { class: 'mf-played' });
  const guesses = h('div', { class: 'mf-guesses', role: 'group', 'aria-label': msg('mfr-which') });
  const others = button(msg('mfr-others'), 'others', () => {
    const by = new Map();
    for (const m of models) by.set(m.group || '', [...(by.get(m.group || '') || []), m]);
    P.menu(others, [...by].flatMap(([head, l]) => [...(head ? [{ head: g.nice(head) }] : []), ...l.map(m => ({ label: m.name, on: m.name === state.model?.name, go: () => run('begin', { name: m.name }) }))]), { label: msg('mfr-which') });
  }, { 'aria-haspopup': 'menu' });
  const thing = card('mf-thing', msg('mfr-instrument'), h('div', { class: 'mf-head' }, name, others), stands, played, h('p', { class: 'mf-ask' }, msg('mfr-which')), guesses);
  const toneName = h('h3'), toneBox = h('div', { class: 'mf-plot', role: 'img' }), fallBox = h('div', { class: 'mf-plot low', role: 'img' });
  const curves = card('mf-curves', msg('mfr-pictures'), h('div', { class: 'mf-head' }, toneName, legend()), toneBox, h('div', { class: 'mf-head' }, h('h3', null, msg('mfr-loudness'))), fallBox);
  const list = h('div', { class: 'mf-notes', role: 'group', 'aria-label': msg('mfr-notes') }), edit = h('div', { class: 'mf-edit' }), count = h('span', { class: 'mf-detail' });
  const notes = card('mf-list', msg('mfr-notes'), h('div', { class: 'mf-head' }, h('h3', null, msg('mfr-notes')), count), list, edit);
  const privacy = h('p', { class: 'mf-detail' }, msg('mfr-private'));
  const samples = h('div', { class: 'mf-kinds' });
  const empty = h('section', { class: 'rcard mf-empty', 'aria-label': msg('mfr-choose') }, h('p', { class: 'mf-says' }, msg('mfr-how')), h('p', { class: 'mf-detail' }, msg('mfr-how-more')), samples, h('p', { class: 'mf-detail' }, msg('mfr-cannot')));
  const work = h('div', { class: 'mf-work' }, thing, curves, notes);
  page.append(picker, top, controls, headline, detail, empty, work, privacy);
  el.append(page);

  // ================================================================ what the person gives it
  async function take(file) {
    if (!file) return;
    const id = ++takeId;
    audio.play({ on: false });
    if (audio.recording) await audio.finish(true);
    let x = null;
    try { x = await audio.read(file); } catch { /* not a sound file */ }
    if (gone || id !== takeId) return;
    if (!x) { state.error = 'unreadable'; paint(); return; }
    await state.load(x);
  }
  el.ondragover = e => e.preventDefault();
  el.ondrop = e => { e.preventDefault(); take(e.dataTransfer.files[0]); };
  state.room = {
    choose() { picker.click(); return true; },
    async record() {
      if (audio.starting) return true;
      if (audio.recording) { const x = await audio.finish(); if (gone) return true; paint(); if (x) state.load(x); return true; }
      ++takeId;
      audio.play({ on: false });
      state.discard?.();
      state.error = '';
      try { await audio.record((peak, s) => { record.style.setProperty('--level', Math.min(1, Math.max(0, 1 + 20 * Math.log10(Math.max(1e-4, peak)) / 60)).toFixed(3)); sample = Math.floor(s); label(); }); }
      catch { if (!gone) state.error = 'microphone'; }
      if (gone) return true;
      sample = 0;
      paint();
      return !state.error;
    },
    play: a => audio.play(a), compare: a => audio.compare(a),
    advanced() { bar.value = Math.round(100 * state.progress); },
    closer() { model(); says(); }
  };

  // ================================================================ painting
  const front = () => state.notes[state.at];
  const index = () => state.usable().indexOf(front());
  const noteName = k => (k == null ? '?' : M.noteName(k));
  const why = { short: () => msg('mfr-why-short'), quiet: () => msg('mfr-why-quiet'), clipped: () => msg('mfr-why-clipped'), unpitched: () => msg('mfr-why-unpitched'), moves: () => msg('mfr-why-moves') };
  const errors = { failed: () => msg('mfr-failed'), note: () => msg('mfr-note-failed'), silent: () => msg('mfr-silent'), unusable: () => msg('mfr-unusable'), unreadable: () => msg('mfr-unreadable'), microphone: () => msg('mfr-microphone'), full: () => msg('mfr-full'), unsaved: () => msg('mfr-unsaved') };
  function label() { put(record, audio.recording ? msg('mfr-record-stop', { s: sample }) : msg('mfr-record')); record.setAttribute('aria-pressed', String(audio.recording)); }
  const near = d => (d < 3 ? 'very' : d < 5.5 ? 'close' : d < 9 ? 'like' : 'far');
  /** where it stands, in words */
  function says() {
    const n = state.nearness(), m = state.model?.name, held = state.held().length;
    let line = '', more = '';
    if (audio.recording) { line = msg('mfr-recording-now'); more = msg('mfr-how-more'); }
    else if (state.error) line = errors[state.error]();
    else if (state.busy === 'finding') line = msg('mfr-finding');
    else if (state.busy === 'guessing') line = msg('mfr-guessing');
    else if (n) {
      const now = places(n.now), was = places(n.was), gain = n.was - n.now;
      if (state.busy === 'fitting') line = msg('mfr-fitting', { near: near(n.now), now, was });
      else if (!state.made && state.unsure()) line = msg('mfr-unsure');
      else if (!state.made) line = msg('mfr-begins', { near: near(n.now), name: m, now });
      else line = msg('mfr-result', { near: near(n.now), better: gain > 0.3 ? 'yes' : gain < -0.3 ? 'no' : 'same', name: m, now, was });
      more = !state.made && state.unsure() ? '' : n.judged ? msg('mfr-judged', { count: held }) : msg('mfr-unjudged');
      const cents = state.usable().map(q => q.cents).sort((a, b) => a - b), off = cents[cents.length >> 1];
      if (state.kept && !state.busy) more = msg('mfr-kept', { name: state.kept });
      else if (Math.abs(off) > 12) more += ' ' + msg('mfr-tuning', { way: off > 0 ? 'sharp' : 'flat', cents: Math.abs(off) });
      if (state.cut) more += ' ' + msg('mfr-cut');
    } else if (state.samples && !state.model) line = msg('mfr-ask');
    put(headline, line);
    put(detail, more);
  }
  /** the instrument and the curves: again with each improvement */
  function model() {
    const m = state.model, note = front(), i = index(), heard = state.heard?.[i], best = state.best;
    if (m) {
      const patch = best ? J.preset(m, best.values) : m.patch, op = patch.ops.find(o => o.type === m.op.type);
      const W = Math.round(stands.clientWidth) || 480, H = Math.round(stands.clientHeight) || 210;
      stands.innerHTML = instrument(m, patch, W, H, note?.key ?? undefined);
      const s = window.S88ModelShapes.of(op), c = window.S88ModelShapes.look(op, note?.key ?? 60), t = s?.touch(c), how = t ? t.say(c.v(t.field || 'posY')) : '';
      put(name, m.name);
      put(played, how);
      stands.setAttribute('aria-label', m.name + '. ' + how);
    } else { put(name, msg('mfr-instrument')); put(played, ''); stands.replaceChildren(); stands.setAttribute('aria-label', msg('mfr-ask')); }
    const bars = !!m && J.inharmonic(m.op), mine = best?.played[i]?.features;
    put(toneName, (bars ? msg('mfr-bands') : msg('mfr-harmonics')) + (note ? ' · ' + noteName(note.key) : ''));
    if (heard) {
      tone(toneBox, heard, mine, bars);
      falling(fallBox, heard, mine);
      const away = best ? places(best.away.notes[i]) : '';
      toneBox.setAttribute('aria-label', msg('mfr-tone-says', { note: noteName(note.key), db: away }));
      fallBox.setAttribute('aria-label', msg('mfr-fall-says', { note: noteName(note.key) }));
    } else for (const b of [toneBox, fallBox]) { b.replaceChildren(h('p', null, b === fallBox ? '' : state.busy ? msg('mfr-listening') : msg('mfr-no-curves'))); b.removeAttribute('aria-label'); }
    curves.classList.toggle('wait', !heard);
  }
  let listed = null, tiles = null;
  function noteList() {
    const held = new Set(state.held()), now = audio.playing;
    if (listed !== state.notes) {
      listed = state.notes;
      list.replaceChildren(...state.notes.map((n, i) => {
        if (!waves.has(n)) waves.set(n, shape(state.samples, n, 90, 26));
        return h('button', { type: 'button', class: 'mf-note', 'data-n': i, onclick: () => { state.at = i; run('play', { n: i }); paint(); } }, h('b', null, noteName(n.key)), h('span', { html: waves.get(n) }), h('small'));
      }));
    }
    [...list.children].forEach((b, i) => {
      const n = state.notes[i], words = n.why ? msg('mfr-note-bad') : n.dropped ? msg('mfr-note-out') : held.has(n) ? msg('mfr-note-held') : msg('mfr-note-used');
      put(b.lastChild, words);
      b.setAttribute('aria-pressed', String(i === state.at));
      b.classList.toggle('off', !!n.why || !!n.dropped);
      b.classList.toggle('held', held.has(n));
      b.classList.toggle('on', i === now);
    });
    put(count, msg('mfr-count', { used: state.usable().length - held.size, held: held.size, out: state.notes.length - state.usable().length }));
  }
  let edited = null;
  function noteEdit() {
    const n = front(), i = state.at;
    if (!n) { edit.replaceChildren(); edited = null; return; }
    if (edited === n) return;
    // (the same control keeps the focus when it was pressed)
    const had = edit.contains(document.activeElement) ? document.activeElement.dataset.mf : null;
    edited = n;
    const set = a => run('note', { n: i, ...a }), time = (id, words, v) => h('label', null, words, h('input', { type: 'number', class: 'pl-in', step: 0.05, min: 0, value: v.toFixed(2), 'data-mf': id, onchange: e => { const x = e.target.valueAsNumber; if (!Number.isFinite(x) || run('note', { n: i, [id]: x }) === false) e.target.value = v.toFixed(2); } }));
    const pitch = (d, words) => button(d > 0 ? '+' : '−', d > 0 ? 'up' : 'down', () => set({ key: (n.key ?? 60) + d }), { 'aria-label': words, title: words });
    const octave = (d, words) => button(words, d > 0 ? 'octave-up' : 'octave-down', () => set({ key: (n.key ?? 60) + d }));
    edit.replaceChildren(...[
      n.why && h('p', { class: 'mf-why' }, why[n.why]()),
      h('div', { class: 'mf-pitch', role: 'group', 'aria-label': msg('mfr-pitch') }, h('span', null, msg('mfr-pitch')), pitch(-1, msg('mfr-lower')), h('b', null, noteName(n.key)), pitch(1, msg('mfr-higher')), octave(-12, msg('mfr-octave-down')), octave(12, msg('mfr-octave-up'))),
      h('div', { class: 'mf-trim' }, time('start', msg('mfr-from'), n.start), time('end', msg('mfr-to'), n.end)),
      !n.why && button(n.dropped ? msg('mfr-use') : msg('mfr-leave'), 'use', () => run('use', { n: i }))
    ].filter(Boolean));
    if (had) edit.querySelector(`[data-mf="${had}"]`)?.focus();
  }
  function guessList() {
    const l = state.guesses.map(q => q.model);
    if (state.model && !l.some(m => m.name === state.model.name)) l.splice(3, 1, state.model);
    const key = l.map(m => m.name).join();
    if (tiles !== key) { tiles = key; guesses.replaceChildren(...l.map(m => h('button', { type: 'button', class: 'mf-tile', onclick: () => run('begin', { name: m.name }) }, h('span', { html: instrument(m, m.patch, 132, 66) }), h('b', null, m.name), h('small')))); }
    [...guesses.children].forEach((b, i) => { b.setAttribute('aria-pressed', String(l[i].name === state.model?.name)); b.disabled = state.busy === 'fitting';
      const q = state.guesses.find(x => x.model === l[i]);
      put(b.lastChild, q ? msg('mfr-likely', { percent: Math.max(1, Math.round(100 * q.p)) }) : ''); });
    guesses.hidden = thing.querySelector('.mf-ask').hidden = !l.length;
  }
  function paint() {
    if (gone) return;
    const has = !!state.samples, busy = state.busy, color = g.color(g.U.t);
    page.style.setProperty('--mine', color);
    page.classList.toggle('has', has);
    page.classList.toggle('asks', has && !busy && !state.made && state.unsure());
    empty.hidden = has; work.hidden = controls.hidden = !has;
    if (!has && models.length && !samples.children.length) samples.replaceChildren(...KINDS.map(([n, words]) => [models.find(m => m.name === n), words]).filter(k => k[0]).map(([m, words]) => h('figure', null, h('span', { html: instrument(m, m.patch, 180, 92) }), h('figcaption', null, words()))));
    label();
    const seeking = busy === 'guessing' || busy === 'fitting' || busy === 'finding';
    make.hidden = seeking; job.hidden = !seeking;
    make.disabled = !state.model || !state.usable().length || !!busy;
    put(make, state.made ? msg('mfr-again') : msg('mfr-make'));
    // (once there is a result, keeping it is the main thing to do)
    make.classList.toggle('mf-main', !state.made); keep.classList.toggle('mf-main', state.made);
    keep.hidden = !state.made || seeking;
    if (busy !== 'fitting') bar.removeAttribute('value'); else bar.value = Math.round(100 * state.progress);
    others.disabled = busy === 'fitting' || !models.length;
    put(hear, audio.round ? msg('mfr-play-stop') : msg('mfr-play'));
    hear.setAttribute('aria-pressed', String(audio.round));
    hear.disabled = !state.usable().length;
    [...side.children].forEach((b, i) => { b.setAttribute('aria-pressed', String(!!i === audio.model)); b.disabled = !!i && !state.best; });
    if (audio.round && audio.playing >= 0 && state.at !== audio.playing) state.at = audio.playing;
    says();
    if (has) { guessList(); noteList(); noteEdit(); model(); }
    privacy.hidden = !has;
    follow();
  }
  /** a line over the loudness where the note has got to, while one plays */
  function follow() {
    cancelAnimationFrame(frame);
    const line = fallBox.querySelector('.mf-now');
    if (gone || document.hidden || still.matches || audio.playing !== state.at || !state.heard) { line?.remove(); return; }
    const heard = state.heard[index()], s = fallBox.querySelector('svg');
    if (s && heard?.fall) {
      const W = fallBox.clientWidth, x = LEFT + (W - LEFT - 8) * Math.min(1, audio.seconds() / (0.05 * Math.max(1, heard.fall.length - 1))), p = line || s.appendChild(Object.assign(document.createElementNS(NS, 'path'), {}));
      p.setAttribute('class', 'mf-now');
      p.setAttribute('d', `M${x.toFixed(1)} 6V${fallBox.clientHeight - FOOT}`);
    }
    frame = requestAnimationFrame(follow);
  }
  // Nothing goes on while nobody is looking: the notes stop, and the search waits.
  state.hold = stop => {
    if (!document.hidden || stop?.aborted) return;
    return new Promise(ok => {
      const done = () => { const k = wake.indexOf(done); if (k >= 0) wake.splice(k, 1); stop?.removeEventListener('abort', done); ok(); };
      wake.push(done);
      stop?.addEventListener('abort', done, { once: true });
    });
  };
  const look = () => { if (document.hidden) { if (audio.playing >= 0) audio.play({ on: false }); } else { const l = wake; wake = []; l.forEach(f => f()); paint(); } };
  document.addEventListener('visibilitychange', look);
  const size = new ResizeObserver(() => { if (state.samples) model(); });
  size.observe(toneBox);
  size.observe(stands);
  state.changed = paint;
  paint();
  return { paint, keys(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || !state.samples || e.target.closest?.('input,select,textarea')) return;
    const k = e.key.toLowerCase();
    if (k === 'b' && state.best) { if (!e.repeat) run('compare'); return true; }
    if (k === 'n') { if (!e.repeat) run('play'); return true; }
  }, close() {
    gone = true;
    cancelAnimationFrame(frame);
    document.removeEventListener('visibilitychange', look);
    size.disconnect();
    P.closeMenu();
    state.hold = null;
    wake.forEach(f => f());
    state.discard?.();
    state.room = null;
    state.changed = () => {};
    audio.close();
  } };
};
})();
