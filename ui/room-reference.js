// Finish the mix. One master tap, owned by the visible picture.
(function () {
'use strict';
const { S88: M, S88App: A, S88Plain: P, S88L10n: L } = window;
const state = A.reference, math = A.referenceMath, { h } = P;
const run = (id, args) => window.S88C.exec('reference.' + id, args);
const t = (id, args) => L.t('ref-' + id, args);
const number = x => Number.isFinite(x) ? window.S88Units.number(x, { places: 1 }) : '—';
const live = x => x > -99 ? x : null;
function put(el, text) {
  if (el.textContent !== text) el.textContent = text;
}
const row = (...kids) => h('div', { class: 'ref-row' }, kids);
const note = (text = '') => h('p', { class: 'ref-detail' }, text);
const button = (id, fn) => h('button', { class: 'pl-b', type: 'button',
  'data-ref': id, onclick: fn || (() => run(id)) }, t(id));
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
  return { w, ht, p, ink, soft, line, grid: style.getPropertyValue('--pl-line') };
}
function loudness(el, values, goal, period) {
  const { w, ht, p, ink, soft, line, grid } = pen(el);
  const names = [t('now'), t('short'), period];
  const y = v => 22 + Math.min(1, Math.max(0, -v / 40)) * (ht - 74);
  p.fillStyle = soft;
  p.fillText('LUFS', 0, 13);
  for (const v of [0, -10, -20, -30, -40]) {
    line(36, y(v), w, grid);
    if (Math.abs(goal - v) > 3) p.fillText(String(v), 0, y(v) + 4);
  }
  const step = (w - 36) / 3;
  p.textAlign = 'center';
  p.fillStyle = ink;
  values.forEach((v, i) => {
    const x = 36 + step * (i + 0.5);
    if (v != null) {
      p.fillRect(x - 9, y(v), 18, y(-40) - y(v));
      p.fillRect(x - 15, y(v) - 1, 30, 3);
    }
    p.fillText(names[i], x, ht - 27);
    p.fillText(number(v), x, ht - 7);
  });
  p.textAlign = 'left';
  p.fillText(number(goal), 0, y(goal) + 4);
  line(36, y(goal), w, ink, [5, 4]);
  el.setAttribute('aria-label', t('caption', { now: number(values[0]),
    short: number(values[1]), period, whole: number(values[2]), goal: number(goal) }));
}
const regions = ['sub', 'bass', 'mid', 'high', 'air'];
function spectrum(el, mine, ref) {
  const { w, ht, p, ink, soft, line, grid } = pen(el);
  const x = i => 34 + (w - 60) * i / 95;
  const y = v => 24 + (ht - 56) * Math.min(1, -v / 60);
  p.fillText('dB', 0, 12);
  for (const v of [0, -20, -40, -60]) {
    line(32, y(v), w - 12, grid);
    p.fillText(String(v), 0, y(v) + 4);
  }
  p.textAlign = 'center';
  for (const [i, name] of ['20 Hz', '200', '2 k', '20 kHz'].entries()) {
    p.fillText(name, x(i * 95 / 3), ht - 8);
  }
  mine = math.normalize(mine);
  ref = math.normalize(ref);
  const top = Math.max(...(mine || []), ...(ref || []));
  function trace(bands, color, dash) {
    if (!bands) return;
    p.setLineDash(dash);
    p.strokeStyle = color;
    p.lineWidth = 2.5;
    p.beginPath();
    bands.forEach((v, i) => p.lineTo(x(i), y(v - top)));
    p.stroke();
  }
  trace(ref, soft, [6, 4]);
  trace(mine, ink, []);
  const diff = math.differences(mine, ref).slice(0, 2);
  const words = diff.map(d => t(d.delta > 0 ? 'more' : 'less', { region: t(regions[d.k]) }));
  const sentence = !mine ? t('no-tone') : !ref ? t('alone') : words.join(' · ') || t('close');
  el.setAttribute('aria-label', sentence);
  return sentence;
}

window.S88Rooms.made.reference = (el, g) => {
  const page = h('div', { class: 'ref-page' });
  const target = h('select', { class: 'pl-pick' });
  const custom = field(-40, -5), own = label('LUFS', custom), tip = note();
  const measure = button('measure'), reach = button('reach');
  const job = h('p', { role: 'status' });
  const options = [...Object.keys(state.presets), 'custom'];
  for (const purpose of options) {
    const level = state.presets[purpose];
    target.append(h('option', { value: purpose, title: t('tip-' + purpose) },
      t(purpose) + (level ? ' · ' + number(level) + ' LUFS' : '')));
  }
  target.onchange = () => run('target', { purpose: target.value, value: state.goal() });
  custom.onchange = () => {
    if (custom.reportValidity()) run('target', { value: custom.valueAsNumber });
  };
  const actions = row(label(t('target'), target), own);
  actions.classList.add('ref-actions');
  if (window.S88Web?.exportRoms) actions.append(measure, reach);
  const icon = h('span', { html: window.S88Icons.svg('reference', 24) });
  page.append(h('div', { class: 'rbar' }, icon, h('h2', null, t('title'))),
    h('section', { 'aria-label': t('target') }, actions, tip, job));

  const loud = picture(), tone = picture(), peak = h('b'), gap = h('b', { title: t('gap-tip') });
  const advice = h('p', { class: 'ref-result' }), balance = h('p', { class: 'ref-result' });
  const stereo = note(), legend = note(), period = note();
  const card = (id, ...kids) => h('section', { class: 'rcard', 'aria-label': t(id) },
    h('h3', null, t(id)), ...kids);
  let stop, timer, visible = false, bands, wasPlaying, closed = false;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  if (still.matches) actions.append(button('refresh', () => draw(true)));
  const picker = h('input', { type: 'file', accept: 'audio/*', hidden: true,
    'aria-label': t('choose'), onchange: () => {
      audio.file(picker.files[0]);
      picker.value = '';
    } });
  const audio = state.monitor = window.S88Rooms.referenceAudio(g, picker, paint);
  const take = h('select', { class: 'pl-pick', 'aria-label': t('take'), onchange: () => {
    if (take.value) run('choose', { take: +take.value });
    take.value = '';
  } });
  const status = h('p', { role: 'status' }), info = note(), trim = note();
  const listening = h('strong', { role: 'status' });
  const toggle = P.choice(t('hear'), [[false, t('mine')], [true, t('reference')]],
    false, on => run('compare', { on }));
  toggle.setAttribute('aria-keyshortcuts', 'B');
  const hear = row(toggle, listening);
  hear.classList.add('ref-hear');
  const match = button('match'), loop = button('loop', () => {
    range.hidden = !range.hidden;
    loop.setAttribute('aria-expanded', String(!range.hidden));
    if (!range.hidden) from.focus();
  });
  const follow = button('follow', () => run('loop'));
  const from = field(0, 0), to = field(0, 0);
  const range = row(label(t('from'), from), label(t('to'), to),
    button('apply', () => run('loop', { from: +from.value, to: +to.value })));
  range.hidden = true;
  range.classList.add('ref-options');
  const opts = row(match, loop, follow, button('clear'));
  opts.classList.add('ref-options');
  if (audio) {
    page.append(hear, card('reference', row(button('choose'), picker, take),
      note(t('private')), status, info, opts, range, trim));
    el.ondragover = e => e.preventDefault();
    el.ondrop = e => {
      e.preventDefault();
      audio.file(e.dataTransfer.files[0]);
    };
  }
  page.append(h('div', { class: 'ref-pair' },
    card('loud', loud, row(peak, gap), advice, stereo),
    card('tone', tone, period, balance, legend)));
  el.append(page);

  let previous;
  function controls() {
    if (!audio) return;
    audio.refresh();
    const ids = window.S88Takes.idsOf(M.song);
    take.replaceChildren(h('option', { value: '' }, t('take')));
    for (const inside of [true, false]) {
      const group = h('optgroup', { label: t(inside ? 'song-takes' : 'other') });
      for (const [id, item] of audio.catalog) if (ids.has(id) === inside) {
        group.append(h('option', { value: id }, item.name || String(id)));
      }
      if (group.children.length) take.append(group);
    }
    take.hidden = !audio.catalog.size;
    const r = audio.record;
    put(status, audio.message ? t(audio.message) : '');
    hear.hidden = opts.hidden = !r;
    put(info, r ? t('record', { name: r.name, time: number(r.buffer.duration),
      level: number(r.reading.lufsI) }) : '');
    if (r !== previous) {
      previous = r;
      range.hidden = !r?.loop;
      loop.setAttribute('aria-expanded', String(!range.hidden));
      if (r) {
        from.max = to.max = String(r.buffer.duration);
        from.value = r.from;
        to.value = Math.floor(r.to * 10) / 10;
      }
    }
    follow.hidden = !r?.loop;
    match.setAttribute('aria-pressed', String(audio.matched));
  }

  function draw(force = false) {
    const playing = g.playing(), mx = M.status?.mix || {};
    const whole = state.current(), record = audio?.record;
    if (!playing && audio?.on) audio.reset();
    if (audio && record) {
      audio.update();
      const side = t(audio.on ? 'reference' : 'mine');
      put(listening, playing ? t('playing', { side }) : t('compare'));
      [...toggle.children].forEach((b, i) => {
        b.disabled = !playing;
        b.setAttribute('aria-pressed', String(!!i === audio.on));
      });
      const [a, b] = audio.offsets;
      put(trim, !audio.matched ? '' : a || b ? t('down', {
        side: t(a ? 'mine' : 'reference'), db: number(-a || -b)
      }) : whole?.lufsI != null || live(mx.lufsI) != null ? t('even') : t('wait'));
    } else put(trim, '');
    if (!force && playing === wasPlaying && (!playing || still.matches)) return;
    wasPlaying = playing;
    const i = whole ? whole.lufsI : live(mx.lufsI);
    const tp = whole ? whole.truePeak : live(mx.truePeak);
    const delta = i - state.goal();
    const now = playing ? live(mx.lufsM) : null;
    const short = playing ? live(mx.lufsS) : null;
    loudness(loud, [now, short, i], state.goal(), t(whole ? 'whole' : 'since'));
    put(peak, t('peak', { peak: number(tp) }));
    peak.classList.toggle('ref-over', tp > 0);
    put(gap, t('gap', { gap: number(i != null && tp != null ? tp - i : null) }));
    put(advice, tp > 0 ? t('over') : i == null ? t('start') :
      Math.abs(delta) <= 0.5 ? t('good') :
        t(delta > 0 ? 'above' : 'under', { db: number(Math.abs(delta)) }));
    put(stereo, mx.corr == null ? '' : t('stereo', { phase: number(mx.corr),
      mid: number(live(mx.mid)), side: number(live(mx.side)) }));
    const curve = playing && bands || whole?.bands || bands;
    put(period, curve ? t(curve === whole?.bands ? 'whole' : 'live') : '');
    put(balance, spectrum(tone, curve, record?.reading.bands));
    put(legend, record ? t('legend') : '');
  }
  let song;
  function paint() {
    if (song !== M.song) {
      song = M.song;
      bands = null;
      if (visible) observe();
    }
    target.value = state.purpose;
    own.hidden = state.purpose !== 'custom';
    if (document.activeElement !== custom) custom.value = state.goal();
    target.title = t('tip-' + state.purpose);
    put(tip, target.title);
    target.disabled = custom.disabled = measure.disabled = reach.disabled = !!state.job;
    put(job, state.job ? t('working') : state.error ? t(state.error) : '');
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
    state.changed = () => {};
    state.job?.abort();
    state.monitor = null;
    audio?.close();
  } };
};
})();
