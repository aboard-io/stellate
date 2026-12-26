// Finish the mix. One master tap, owned by the visible picture.
(function () {
'use strict';
const { S88: M, S88App: A, S88Plain: P } = window;
const state = A.reference, math = A.referenceMath, { h } = P;
const run = (id, args) => window.S88C.exec('reference.' + id, args);
const msg = window.S88L10n.t;
const number = x => Number.isFinite(x) ? window.S88Units.number(x, { places: 1 }).replace('-', '−') : '—';
const live = x => Number.isFinite(x) && x > -99 ? x : null;
function put(el, text) {
  if (el.textContent !== text) el.textContent = text;
}
const row = (...kids) => h('div', { class: 'ref-row' }, kids);
const note = (text = '') => h('p', { class: 'ref-detail' }, text);
const button = (words, id, fn) => h('button', { class: 'pl-b', type: 'button',
  'data-ref': id, onclick: fn || (() => run(id)) }, words);
const field = (min, max) => h('input', { type: 'number', class: 'pl-in',
  min, max, step: '0.1', required: true });
const label = (name, input) => h('label', null, name, input);
const picture = () => h('canvas', { role: 'img', 'aria-live': 'off' });

function pen(el) {
  const w = el.clientWidth, ht = el.clientHeight, scale = devicePixelRatio;
  el.width = Math.round(w * scale);
  el.height = Math.round(ht * scale);
  const p = el.getContext('2d'), style = getComputedStyle(el);
  const ink = style.getPropertyValue('--pl-ink'), soft = style.getPropertyValue('--pl-soft');
  p.scale(scale, scale);
  p.font = '600 13px ' + style.fontFamily;
  p.fillStyle = ink;
  function line(x, y, end, color, dash = []) {
    p.strokeStyle = color;
    p.setLineDash(dash);
    p.beginPath();
    p.moveTo(x, y);
    p.lineTo(end, y);
    p.stroke();
  }
  function text(name, x, y, color = ink, size = 13, weight = 600) {
    p.font = weight + ' ' + size + 'px ' + style.fontFamily;
    p.textAlign = 'center';
    const half = p.measureText(name).width / 2 + 1;
    x = Math.max(half, Math.min(w - half, x));
    p.fillStyle = style.getPropertyValue('--pl-up');
    p.fillRect(x - half, y - size, 2 * half, size + 4);
    p.fillStyle = color;
    p.fillText(name, x, y);
  }
  return { w, ht, p, ink, soft, line, text, grid: style.getPropertyValue('--pl-line') };
}

// A single ruler. Stagger the marks vertically so equal levels stay readable.
function loudness(el, { now, recent, level, goal, period, ref }) {
  const { w, ht, p, ink, soft, line, text, grid } = pen(el);
  const bottom = ht - 25, step = (bottom - 26) / (ref == null ? 3 : 4);
  const levels = [level, ref, ...recent].filter(Number.isFinite);
  const low = Math.min(-40, ...levels);
  const floor = 10 * Math.floor(low / 10);
  const high = Math.max(0, ...levels);
  const ceiling = 10 * Math.ceil(high / 10);
  const x = v => 18 + (w - 36) * (v - floor) / (ceiling - floor);
  const target = x(goal);
  p.fillStyle = grid;
  p.fillRect(x(goal - 0.5), 21, x(goal + 0.5) - x(goal - 0.5), bottom - 21);
  const tick = w < 420 || floor < -50 ? 10 : 5;
  for (let v = ceiling; v >= floor; v -= tick) {
    p.fillRect(x(v), 23, 1, bottom - 18);
    text(String(v).replace('-', '−'), x(v), ht - 4, soft);
    p.fillStyle = grid;
  }
  line(18, bottom, w - 18, soft);
  p.strokeStyle = ink;
  p.setLineDash([4, 3]);
  p.beginPath();
  p.moveTo(target, 20);
  p.lineTo(target, bottom);
  p.stroke();
  p.setLineDash([]);
  const title = msg('ref-goal', { goal: number(goal) });
  text(title, target, 14);
  const captions = [title];
  function mark(v, name, row, shape) {
    if (v == null) return;
    const at = x(v), y = 26 + step * (row + 0.5);
    const strong = shape === 'mix', color = shape === 'ref' ? soft : ink;
    p.fillStyle = color;
    if (strong) p.fillRect(at - 4, y - 13, 8, 26);
    else {
      p.beginPath();
      p.arc(at, y, 5, 0, Math.PI * 2);
      p.lineWidth = 2.5;
      p.strokeStyle = color;
      if (shape === 'ref') p.stroke();
      else p.fill();
    }
    const words = name + ' ' + number(v);
    const size = strong ? 16 : 13, weight = strong ? 800 : 600;
    p.font = weight + ' ' + size + 'px ' + getComputedStyle(el).fontFamily;
    const offset = 12 + p.measureText(words).width / 2;
    text(words, at + (at > w / 2 ? -offset : offset), y + 5, color, size, weight);
    captions.push(words);
  }
  if (recent.length) {
    const a = Math.min(...recent), b = Math.max(...recent), y = 26 + step * 0.5;
    p.fillStyle = soft;
    p.fillRect(x(a), y + 4, Math.max(2, x(b) - x(a)), 5);
    text(msg('ref-short'), (x(a) + x(b)) / 2, y - 2, soft);
    captions.push(msg('ref-recent', { low: number(a), high: number(b) }));
  }
  mark(now, msg('ref-now'), 1, 'now');
  mark(level, period, 2, 'mix');
  mark(ref, msg('ref-reference'), 3, 'ref');
  el.setAttribute('aria-label', captions.join(' · '));
}


function spectrum(el, mine, ref) {
  const { w, ht, p, ink, soft, line, text, grid } = pen(el);
  const left = 36, right = w - 10, top = 37, bottom = ht - 28;
  const freq = hz => left + (right - left) * Math.log10(hz / 20) / 3;
  const x = i => freq(math.hz(i));
  // One shared zero after loudness matching. Never align the two maxima.
  const zero = Math.max(...(mine || []), ...(ref || []));
  const y = v => top + (bottom - top) * Math.min(1, (zero - v) / 60);
  for (const hz of [100, 1000, 10000]) {
    p.fillStyle = grid;
    p.fillRect(freq(hz), top, 1, bottom - top);
    text(hz < 1000 ? msg('unit-hz', { value: hz }) : msg('unit-khz', { value: hz / 1000 }), freq(hz), ht - 5, soft);
  }
  text('dB', 12, 15, soft);
  for (const db of [0, 20, 40, 60]) {
    const at = top + (bottom - top) * db / 60;
    line(left, at, right, grid);
    text(db ? '−' + db : '0', 14, at + 4, soft);
  }
  if (mine && ref) {
    p.beginPath();
    mine.forEach((v, i) => p.lineTo(x(i), y(v)));
    for (let i = ref.length - 1; i >= 0; i--) p.lineTo(x(i), y(ref[i]));
    p.fillStyle = grid;
    p.fill();
  }
  function trace(bands, color, width) {
    if (!bands) return;
    p.strokeStyle = color;
    p.lineWidth = width;
    p.lineJoin = 'round';
    p.beginPath();
    bands.forEach((v, i) => p.lineTo(x(i), y(v)));
    p.stroke();
  }
  trace(ref, soft, 1.75);
  trace(mine, ink, 3.5);
  function name(bands, i, other, label, color) {
    if (!bands) return;
    const at = y(bands[i]), dir = at < top + 24 ? 1 :
      at > bottom - 24 || !other || bands[i] > other[i] ? -1 : 1;
    p.fillStyle = color;
    p.fillRect(x(i), at, 1.5, dir * 13);
    text(label, x(i), at + dir * 20 + 4, color);
  }
  name(mine, 21, ref, msg('ref-mine'), ink);
  name(ref, 70, mine, msg('ref-reference'), soft);
  const words = [];
  let edge = left;
  const diff = math.differences(mine, ref).slice(0, w < 420 ? 1 : 2);
  for (const { k, delta } of diff.sort((a, b) => a.k - b.k)) {
    const region = [msg('ref-sub'), msg('ref-bass'), msg('ref-mid'), msg('ref-high'), msg('ref-air')][k];
    const label = delta > 0 ? msg('ref-more', { region }) : msg('ref-less', { region });
    const a = freq(math.regions[k]), b = freq(math.regions[k + 1]);
    const half = p.measureText(label).width / 2;
    const at = Math.min(right - half, Math.max(left + half, (a + b) / 2));
    if (at - half < edge - 1) continue;
    text(label, at, 15);
    p.lineWidth = 2;
    line(a, 23, b, ink);
    edge = at + half + 8;
    words.push(label);
  }
  el.setAttribute('aria-label', !mine ? msg('ref-no-tone') : !ref ? msg('ref-alone') :
    words.join(' · ') || msg('ref-close'));
}

window.S88Rooms.made.reference = (el, g) => {
  const page = h('div', { class: 'ref-page' });
  const target = h('select', { class: 'pl-pick' });
  const custom = field(-40, -5), own = label(msg('ref-unit'), custom);
  const measure = button(msg('ref-measure'), 'measure'), reach = button(msg('ref-reach'), 'reach');
  measure.title = msg('ref-measure-tip');
  const progress = h('progress', { max: 100, 'aria-label': measure.title });
  const percent = h('b');
  const job = row(progress, percent, button(msg('ref-stop'), 'stop', () => state.job?.abort()));
  job.classList.add('ref-job');
  function advance() {
    progress.value = state.progress;
    put(percent, state.trial ? msg('ref-trial', { n: state.progress, trial: state.trial }) :
      msg('ref-working', { n: state.progress }));
  }
  const presets = {
    streaming: [msg('ref-streaming'), msg('ref-tip-streaming')],
    club: [msg('ref-club'), msg('ref-tip-club')],
    speech: [msg('ref-speech'), msg('ref-tip-speech')],
    album: [msg('ref-album'), msg('ref-tip-album')],
    custom: [msg('ref-custom'), msg('ref-tip-custom')]
  };
  const messages = {
    failed: msg('ref-failed'), changed: msg('ref-changed'), silent: msg('ref-silent'),
    timeout: msg('ref-timeout'), limited: msg('ref-limited'), over: msg('ref-over'),
    loading: msg('ref-loading'), quiet: msg('ref-quiet'), range: msg('ref-range'),
    unreadable: msg('ref-unreadable'), unavailable: msg('ref-unavailable'),
    unsaved: msg('ref-unsaved'), 'not-removed': msg('ref-not-removed')
  };
  const options = Object.keys(presets);
  for (const purpose of options) {
    const level = state.presets[purpose];
    target.append(h('option', { value: purpose, title: presets[purpose][1] },
      presets[purpose][0] + (level ? ' · ' + String(level).replace('-', '−') + ' LUFS' : '')));
  }
  target.onchange = () => run('target', { purpose: target.value, value: state.goal() });
  custom.onchange = () => {
    if (custom.reportValidity()) run('target', { value: custom.valueAsNumber });
  };
  const actions = row(label(msg('ref-target'), target), own);
  actions.classList.add('ref-actions');
  if (window.S88Web?.exportRoms) actions.append(measure, reach, job);
  const icon = h('span', { html: window.S88Icons.svg('reference', 24) });
  const loud = picture(), tone = picture(), peak = h('b'), period = h('span');
  const advice = h('p', { class: 'ref-result', role: 'status' });
  const card = (name, detail, ...kids) => h('section', { class: 'rcard', 'aria-label': name },
    h('h3', null, name, detail), ...kids);
  let stop, timer, visible = false, bands, liveLevel, wasPlaying, closed = false, began = 0, wasEarly = false;
  const recent = [];
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const title = h('div', { class: 'rbar' }, icon, window.S88Rooms.title(msg('ref-title')));
  if (still.matches) title.append(button(msg('ref-refresh'), 'refresh', () => draw(true)));
  const limit = h('span', null, msg('ref-limit'));
  const rail = h('span', { class: 'ref-rail', 'aria-hidden': 'true' }, h('i'));
  const peaks = row(peak, rail, limit);
  peaks.classList.add('ref-peaks');
  page.append(title, actions, advice, h('div', { class: 'ref-pair' },
    card(msg('ref-loud'), h('span', null, msg('ref-unit')), loud, peaks),
    card(msg('ref-tone'), period, tone)));
  const picker = h('input', { type: 'file', accept: 'audio/*', hidden: true,
    'aria-label': msg('ref-choose'), onchange: () => {
      audio.file(picker.files[0]);
      picker.value = '';
    } });
  const audio = state.monitor = window.S88Rooms.referenceAudio(g, picker, paint);
  const take = button(msg('ref-take'), 'take', () => {
    const ids = window.S88Takes.idsOf(M.song), items = [];
    for (const inside of [true, false]) {
      const group = [];
      for (const [id, item] of audio.catalog) if (ids.has(id) === inside) {
        group.push({ label: item.name || String(id), go: () => run('choose', { take: id }) });
      }
      if (group.length) items.push({ head: inside ? msg('ref-song-takes') : msg('ref-other') }, ...group);
    }
    P.menu(take, items, { label: msg('ref-take') });
  });
  take.setAttribute('aria-haspopup', 'menu');
  const status = h('p', { role: 'status' }), info = h('strong'), trim = h('span');
  const toggle = P.choice(msg('ref-hear'), [[false, msg('ref-mine')], [true, msg('ref-reference')]],
    false, on => run('compare', { on }));
  toggle.setAttribute('aria-keyshortcuts', 'B');
  toggle.title = msg('ref-compare');
  if (audio) actions.append(toggle);
  const from = field(0, 0), to = field(0, 0);
  const range = row(label(msg('ref-from'), from), label(msg('ref-to'), to),
    button(msg('ref-apply'), 'apply', () => run('loop', { from: +from.value, to: +to.value })));
  range.hidden = true;
  const choose = row(button(msg('ref-choose'), 'choose'), take);
  const prompt = h('strong', null, msg('ref-prompt'));
  const more = button(msg('ref-menu'), 'menu', () => {
    const action = (label, go) => ({ label, go });
    P.menu(more, [
      { ...action(msg('ref-match'), () => run('match')), on: audio.matched, note: (audio.matched ? msg('ref-on') : msg('ref-off')) },
      action(msg('ref-loop'), () => { range.hidden = false; from.focus(); }),
      audio.record.loop && action(msg('ref-follow'), () => run('loop')),
      action(msg('ref-another'), () => { choose.hidden = false; choose.querySelector('button').focus(); }),
      { ...action(msg('ref-clear'), () => run('clear')), bad: true }
    ], { label: msg('ref-reference') });
  });
  more.setAttribute('aria-haspopup', 'menu');
  const description = h('div', { class: 'ref-info' }, info, trim);
  const recordRow = row(prompt, description, more, choose);
  recordRow.classList.add('ref-record');
  const privacy = note();
  if (audio) {
    page.append(h('section', { class: 'rcard ref-source', 'aria-label': msg('ref-reference') },
      picker, recordRow, range, status, privacy));
    el.ondragover = e => e.preventDefault();
    el.ondrop = e => {
      e.preventDefault();
      audio.file(e.dataTransfer.files[0]);
    };
  }
  el.append(page);

  let previous;
  function controls() {
    if (!audio) return;
    audio.refresh();
    take.disabled = !audio.catalog.size;
    const r = audio.record;
    put(status, audio.message ? messages[audio.message] : '');
    put(privacy, audio.message ? '' : msg('ref-private'));
    toggle.hidden = more.hidden = description.hidden = !r;
    prompt.hidden = !!r;
    if (r) {
      const name = r.name, time = number(r.buffer.duration);
      put(info, r.loop ? msg('ref-looped', { name, time }) : msg('ref-record', { name, time }));
    } else put(info, '');
    if (r !== previous) {
      previous = r;
      range.hidden = true;
      choose.hidden = !!r;
      if (r) {
        from.max = to.max = String(r.buffer.duration);
        from.value = r.from;
        to.value = Math.floor(r.to * 10) / 10;
      }
    }
  }

  function draw(force = false) {
    const playing = g.playing(), mx = M.status?.mix || {};
    const whole = state.current(), record = audio?.record;
    if (!playing && audio?.on) audio.reset();
    if (audio && record) {
      audio.update();
      [...toggle.children].forEach((b, i) => {
        b.disabled = !playing;
        b.setAttribute('aria-pressed', String(!!i === audio.on));
      });
      const [a, b] = audio.offsets;
      put(trim, !audio.matched ? msg('ref-unmatched') : a || b ? msg('ref-down', {
        side: (a ? msg('ref-mine') : msg('ref-reference')), db: number(-a || -b)
      }) : whole?.lufsI != null || live(mx.lufsI) != null ? msg('ref-even') : msg('ref-wait'));
    } else put(trim, '');
    const time = performance.now(), now = playing ? live(mx.lufsM) : null;
    if (!playing) recent.length = 0;
    while (recent.length && recent[0].time < time - 3000) recent.shift();
    if (now != null) recent.push({ time, now });
    if (!playing) began = 0; else began ||= time;
    const early = !whole && playing && time - began < 10000; // (an intro says little about the mix)
    if (!force && playing === wasPlaying && early === wasEarly && (!playing || still.matches)) return;
    wasPlaying = playing;
    wasEarly = early;
    const level = whole ? whole.lufsI : live(mx.lufsI);
    const tp = whole ? whole.truePeak : live(mx.truePeak);
    const goal = state.goal(), delta = level - goal;
    loudness(loud, { now, recent: recent.map(v => v.now), level, goal,
      period: (whole ? msg('ref-whole') : msg('ref-since')), ref: record?.reading.lufsI });
    put(peak, msg('ref-peak', { peak: number(tp) }));
    peak.classList.toggle('ref-over', tp > 0);
    rail.firstChild.hidden = tp == null;
    rail.style.setProperty('--peak', Math.min(100, Math.max(0, (tp + 18) / 20 * 100)) + '%');
    const failure = state.error && (state.error === 'failed' && state.reason ?
      msg('ref-reason', { reason: state.reason }) : messages[state.error]);
    put(advice, failure || (tp > 0 ? msg('ref-over') : level == null ? (state.job ? msg('ref-busy') : msg('ref-start')) :
      early ? msg('ref-early') : Math.abs(delta) <= 0.5 ? msg(whole ? 'ref-good' : 'ref-good-far') :
        delta > 0 ? msg(whole ? 'ref-above' : 'ref-above-far', { db: number(delta) }) :
          msg(whole ? 'ref-under' : 'ref-under-far', { db: number(-delta) })));
    const measured = whole && (!playing || !bands);
    const mine = measured ? math.balance(whole.bands, whole.lufsI) : math.balance(bands, liveLevel);
    put(period, mine ? (measured ? msg('ref-whole') : msg('ref-live')) : '');
    spectrum(tone, mine, record && math.balance(record.reading.bands, record.reading.lufsI));
  }
  let song;
  function paint() {
    if (song !== M.song) {
      song = M.song;
      bands = null;
      recent.length = 0;
      if (visible) observe();
    }
    target.value = state.purpose;
    own.hidden = state.purpose !== 'custom';
    if (document.activeElement !== custom) custom.value = state.goal();
    target.title = presets[state.purpose][1];
    job.hidden = !state.job;
    measure.hidden = reach.hidden = !!state.job;
    advance();
    controls();
    draw(true);
  }
  function observe() {
    stop?.();
    stop = null;
    clearInterval(timer);
    if (closed) return;
    if (document.hidden) { audio?.disconnect(); return; }
    audio?.connect();
    timer = setInterval(draw, 125);
    if (!visible) return;
    const avg = math.average(36);
    try {
      stop = M.watch({ master: true }, 'spectrum', data => {
        if (!data.live || !g.playing()) return;
        avg.add(data.out);
        bands = avg.read();
        liveLevel = live(M.status?.mix?.lufsS);
      }, { hz: 12 });
    } catch { bands = null; }
  }
  const size = new ResizeObserver(() => { if (!closed) draw(true); });
  size.observe(loud);
  const observer = new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    observe();
  });
  observer.observe(tone);
  document.addEventListener('visibilitychange', observe);
  state.advanced = advance;
  state.changed = paint;
  return { paint, keys(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input,select,textarea')) return;
    if (e.key.toLowerCase() === 'b' && audio?.record) {
      if (!e.repeat) run('compare');
      return true;
    }
    if (e.key === ' ' && !e.target.closest('button')) {
      if (!e.repeat) g.play();
      return true;
    }
  }, close() {
    closed = true;
    observer.disconnect();
    size.disconnect();
    stop?.();
    clearInterval(timer);
    document.removeEventListener('visibilitychange', observe);
    state.advanced = null;
    state.changed = () => {};
    P.closeMenu();
    state.job?.abort();
    state.monitor = null;
    audio?.close();
  } };
};
})();
