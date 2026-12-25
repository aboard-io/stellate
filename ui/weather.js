// The pier reads the same report during play and after a seek.
// No page timer chooses a drop, a forecast or a lightning strike.
(function (root) {
'use strict';
const msg = root.S88L10n.t;
const quiet = {
  issue: 0, cloud: 0, wind: 0, fog: 0, forecast: -1, drop: 0, fall: 0,
  landed: 0, splash: 0, seconds: 0, elapsed: 0, hat: 0,
};

const warnings = ['weather-last', 'weather-sure', 'weather-guarantee', 'weather-signed'];

function bulletin(s) {
  const boot = s.forecast < 0 ? msg('weather-left') : msg('weather-right');
  if (s.hat) return msg('weather-return', { total: s.seconds });
  if (s.seconds) return msg(warnings[(s.storm || 1) - 1]);
  if (!s.issue || s.issue === 4) {
    if (s.fog > 0.45) return msg('weather-visibility');
    if (Math.abs(s.wind) > 0.2) return msg('weather-windy');
  }
  if (!s.issue) return msg('weather-dry');
  if (s.issue === 2) return msg('weather-change', { boot });
  if (s.issue === 3) return msg('weather-same', { boot });
  if (s.issue === 4) return msg('weather-certain', { boot });
  return msg('weather-checked', { boot });
}

// Hold the ink only. The count, the bolt and the hat always read live.
// Keep the two parts of a booking even when the count lasts just one second.
function reader() {
  let line = '', until = 0, strike = '', reply = '', previous;
  let run = 0;
  return (s, ms) => {
    const start = !previous?.seconds || s.elapsed < previous.elapsed;
    if (s.seconds && !s.hat && start) {
      // Older reports have only the counter.
      run = s.storm ?? (run % warnings.length + 1);
      strike = bulletin({ ...s, storm: run });
      reply = '';
    }
    if (s.hat && !previous?.hat) reply = bulletin(s);
    previous = s;
    if (ms < until) return line;
    const next = strike || reply || bulletin(s.seconds ? { ...s, storm: run } : s);
    if (strike) strike = '';
    else reply = '';
    if (next !== line) {
      line = next;
      until = ms + 1600;
    }
    return line;
  };
}

function describe(s) {
  const lines = [];
  if (s.hat) lines.push(msg('weather-read-hat'));
  else if (s.seconds) lines.push(msg('weather-read-bolt', { count: s.seconds }));
  if (s.splash) lines.push(msg(s.landed < 0 ? 'weather-wet-left' : 'weather-wet-right'));
  if (s.drop && s.target === s.forecast)
    lines.push(msg(s.target < 0 ? 'weather-falling-left' : 'weather-falling-right'));
  else if (s.drop || s.manual)
    lines.push(msg(s.forecast < 0 ? 'weather-read-left' : 'weather-read-right'));
  if (s.fog > 0.25) lines.push(msg('weather-read-fog'));
  if (Math.abs(s.wind) > 0.12)
    lines.push(msg(s.wind < 0 ? 'weather-read-wind-left' : 'weather-read-wind-right'));
  return lines.join(' ') || msg('weather-idle');
}

let page;
function stop() {
  if (!page) return;
  cancelAnimationFrame(page.frame);
  root.S88Plain.closeMenu();
  page = null;
}

function mount(el, host) {
  if (page && el.contains(page.box)) return;
  stop();
  const { S88: M, S88C: C, S88App: A, S88Plain: P } = root;
  const { h } = P;
  // The track that has weather; or the chosen one; or the first with a slot free.
  const chosen = host?.selectedTrack?.() ?? C.ctx().t;
  const rained = k => A.inserts(M.song.tracks[k]).some(x => x.type === 'WEATHER');
  const may = k => rained(k) || C.can('weather.use', { t: k });
  const all = () => M.song.tracks.map((_, k) => k);
  let t = [chosen, ...all().filter(rained), ...all()].find(may) ?? chosen;
  const track = () => M.song.tracks[t];
  const slots = () => track() ? A.inserts(track()) : [];
  const index = () => slots().findIndex(x => x.type === 'WEATHER');
  const calm = root.matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = h('canvas', { 'aria-hidden': 'true' });
  const g = canvas.getContext('2d');
  const sky = h('div', { class: 'wx-words' });
  const count = h('span', { class: 'wx-count', 'aria-hidden': 'true' });
  const speech = h('div', { class: 'wx-read', role: 'status', 'aria-atomic': 'true' });
  const stage = h('div', { class: 'wx-stage' }, canvas, sky, count, speech);
  const note = h('span', { role: 'status' });

  function run(id, args = {}, merge = '') {
    const a = { t, ...args };
    if (page) M.start?.();
    const ok = C.exec(id, a, merge ? { merge } : {});
    note.textContent = ok === false ? C.whyNot(id, a) : '';
  }
  const button = (id, label, onclick) => h('button', {
    class: 'pl-b', type: 'button', 'data-k': id, onclick,
  }, label);
  const write = (el, value) => {
    if (el.textContent !== value) el.textContent = value;
  };

  // Native buttons sit on the two toes. Press the pinned one to let Ida choose.
  const boots = ['left', 'right'].map((side, i) => h('button', {
    type: 'button', class: 'wx-boot',
    'aria-label': msg('weather-cover-' + side),
    'aria-description': msg('weather-umbrella-help'),
    onclick() {
      const pinned = slots()[index()]?.mode === i+1;
      run('weather.umbrella', { side: pinned ? 'auto' : side });
    },
  }));
  const handle = h('span', { class: 'wx-handle', 'aria-hidden': 'true' });
  stage.append(...boots, handle);
  handle.addEventListener('pointerdown', e => {
    if (e.button || !e.isPrimary) return;
    e.preventDefault();
    handle.setPointerCapture(e.pointerId);
  });
  handle.addEventListener('pointerup', e => {
    if (!handle.hasPointerCapture(e.pointerId)) return;
    const box = stage.getBoundingClientRect();
    const side = e.clientX < box.left + box.width/2 ? 'left' : 'right';
    run('weather.umbrella', { side });
  });

  function targets(w, h, side) {
    const { u, base } = root.S88WeatherArt.layout(w, h);
    function place(el, x, y, width, height) {
      el.style.left = (w/2 + x*u) + 'px';
      el.style.top = (base + y*u) + 'px';
      el.style.width = Math.max(44, width*u) + 'px';
      el.style.height = Math.max(44, height*u) + 'px';
    }
    const toe = Math.max(22/u, 33);
    place(boots[0], -toe, -10, 48, 28);
    place(boots[1], toe, -10, 48, 28);
    place(handle, 42*side, -45, 52, 28);
  }

  const controls = {};
  const keys = ['wind', 'rain', 'fog', 'thunder', 'distance', 'mix'];
  const defaults = M.insert({ type: 'WEATHER' });
  keys.forEach((key, i) => {
    const name = msg('weather-' + key);
    const about = msg('weather-' + key + '-help');
    const distance = key === 'distance';
    const format = v => distance ? msg('weather-time', { count: v }) : root.S88Units.percent(v);
    const label = h('span', { 'aria-hidden': 'true' });
    const slider = P.slider({
      id: key, label: name, about, format,
      min: distance ? 1 : 0, max: distance ? 2 : 100, step: 1,
      def: distance ? 2 : defaults.p[i] ?? defaults.mix,
      set: (value, drag) => run('weather.set', { key, value }, 'weather.' + t + key + drag),
    });
    slider.setAttribute('aria-description', about);
    slider.append(label);
    slider.show = slot => {
      const v = key === 'mix' ? slot.mix : (slot.p[i] ?? defaults.p[i]) + Number(distance);
      slider.sees(v);
      write(label, msg('weather-amount', { name, value: format(v) }));
    };
    controls[key] = slider;
  });

  const presets = button('presets', [msg('weather-presets'), P.icon('down', 14)], () => {
    P.menu(presets, ['pier', 'drizzle', 'channel', 'storm'].map(preset => ({
      label: msg('weather-' + preset),
      go() { run('weather.use', { preset }); presets.focus(); },
    })), { label: msg('weather-presets') });
  });
  presets.setAttribute('aria-haspopup', 'menu');
  const words = h('span');
  const place = button('track', [words, P.icon('down', 14)], () => {
    P.menu(place, all().map(k => ({
      label: M.song.tracks[k].name, on: k === t, off: !may(k),
      go() { move(k); place.focus(); },
    })), { label: msg('weather-on-help') });
  });
  place.setAttribute('aria-haspopup', 'menu');
  place.title = msg('weather-on-help');
  const bypass = button('bypass', '', () => run('insert.bypass', { slot: index() }));
  const extra = h('div', { class: 'wx-extra', id: 'wx-extra' },
    controls.fog, controls.thunder, controls.distance, place, presets, bypass);
  const more = button('more', [msg('weather-more'), P.icon('down', 14)], () => {
    const open = extra.classList.toggle('open');
    more.setAttribute('aria-expanded', String(open));
  });
  more.setAttribute('aria-controls', 'wx-extra');
  more.setAttribute('aria-expanded', 'false');
  const bar = h('div', { class: 'wx-bar' },
    controls.wind, controls.rain, controls.mix, more, extra);
  const use = button('use', msg('weather-use'), () => run('weather.use'));
  const box = h('section', { class: 'pl wx' },
    P.defs(), h('div', { class: 'wx-top' }, use, bar, note), stage);
  let read;
  function move(k) {
    read = reader();
    t = k;
    box.dataset.track = t;
    if (index() < 0) run('weather.use');
  }
  el.replaceChildren(box);

  let lastReport;
  let lastLine = '', lastSpoken = -Infinity, lastSlot, lastScene, lastDraw = -Infinity;
  function print(line) {
    if (line === lastLine) return;
    lastLine = line;
    const ink = root.S88Sketch.handWrite(line, 194, 25, {
      classPrefix: 'wx', size: 18, strokeWidth: 1.1, align: 'middle', rotate: -0.7, stroke: '#2a201b',
    });
    sky.replaceChildren(h('span', { class: 'wx-read' }, line),
      h('span', { html: '<svg aria-hidden="true" viewBox="0 0 388 36" fill="none"'
        + ' stroke-linecap="round" stroke-linejoin="round">' + ink + '</svg>' }));
  }

  function tick(ms) {
    if (!box.isConnected) { stop(); return; }
    page.frame = requestAnimationFrame(tick);
    if (document.hidden) return;
    if (!track()) t = 0; // (its track was deleted)
    write(words, msg('weather-on', { track: track().name }));
    const title = msg('weather-track', { track: track().name });
    if (box.getAttribute('aria-label') !== title) box.setAttribute('aria-label', title);
    const k = index(), slot = slots()[k];
    if (bar.hidden === !!slot) bar.hidden = !slot;
    if (use.hidden !== !!slot) use.hidden = !!slot;
    const changed = slot !== lastSlot;
    if (changed || !lastScene) {
      handle.hidden = !slot;
      boots.forEach((b, i) => {
        b.disabled = !slot;
        b.setAttribute('aria-pressed', String(slot?.mode === i+1));
      });
    }
    if (changed && slot) {
      note.textContent = '';
      for (const slider of Object.values(controls)) slider.show(slot);
      write(bypass, msg(slot.on === 0 ? 'weather-enable' : 'weather-bypass'));
    }
    lastSlot = slot;
    const live = M.status?.weather?.[t];
    const report = live && live.slot === k && slot?.on !== 0 && slot?.mix ? live : quiet;
    const manual = slot?.mode === 1 ? -1 : slot?.mode === 2 ? 1 : 0;
    const s = manual ? { ...report, forecast: manual, manual } : report;
    const w = stage.clientWidth, h = stage.clientHeight, scale = root.devicePixelRatio || 1;
    if (!w || !h) return;
    const resized = canvas.width !== Math.round(w*scale) || canvas.height !== Math.round(h*scale);
    if (resized) {
      canvas.width = Math.round(w*scale);
      canvas.height = Math.round(h*scale);
    }
    print(read(s, ms));
    if (!resized && !changed && report === lastReport) return;
    const moved = s.forecast !== lastScene?.forecast;
    if (resized || moved) targets(w, h, s.forecast);
    const news = !!s.hat !== !!lastScene?.hat || s.seconds !== lastScene?.seconds;
    if (!resized && !changed && !moved && !news && calm.matches && ms-lastDraw < 250) return;
    lastReport = report;
    lastDraw = ms;
    const previous = lastScene;
    lastScene = s;
    root.S88WeatherArt.draw(g, w, h, scale, s, calm.matches);
    write(count, s.seconds && !s.hat ? msg('weather-count', {
      now: Math.min(s.seconds-1, Math.floor(s.elapsed)), total: s.seconds,
    }) : '');
    // A single short shower can fit between two general reports.
    // Announce its arrival, the strike and the return without reading every frame.
    const event = (s.drop && !previous?.drop && !previous?.splash)
      || (s.seconds && !previous?.seconds) || (s.hat && !previous?.hat);
    if (event || moved || s.manual !== previous?.manual || ms-lastSpoken > 1600 || s === quiet) {
      const text = describe(s);
      if (speech.textContent !== text) {
        write(speech, text);
        lastSpoken = ms;
      }
    }
  }
  move(t);
  page = { box, frame: requestAnimationFrame(tick) };
}

root.S88Weather = { mount, stop, quiet, bulletin, reader, describe };
})(window);
