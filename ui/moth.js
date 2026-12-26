(function (root) {
'use strict';
const msg = root.S88L10n.t;
// Each word by its whole id, so that a tool that reads this file finds it (docs/LANGUAGES.md).
const NAMES = {
  flutter: 'moth-flutter', appetite: 'moth-appetite', fray: 'moth-fray', mending: 'moth-mending',
  mix: 'moth-mix', brushed: 'moth-brushed', best: 'moth-best', night: 'moth-night',
  lace: 'moth-lace',
};
const HELP = {
  flutter: 'moth-flutter-help', appetite: 'moth-appetite-help', fray: 'moth-fray-help', mending: 'moth-mending-help',
  mix: 'moth-mix-help',
};
const LINES = {
  idle: 'moth-idle', mark: 'moth-mark', measure: 'moth-measure', first: 'moth-first',
  move: 'moth-move', two: 'moth-two', darn: 'moth-darn', thumb: 'moth-thumb', stairs: 'moth-stairs',
  diet: 'moth-diet',
};
const quiet = {
  lamp: 2000, light: 2000, flight: 2000, wing: 0, awake: 0, wild: 0,
  bites: 0, starts: 0, chew: 0, fray: 0, wool: [], holes: [],
};

function describe(s) {
  const text = [];
  if (s.held) text.push(msg('moth-read-held', { hz: s.lamp }));
  else if (s.awake < .08) text.push(msg('moth-read-rest'));
  else text.push(msg('moth-read-flight', {
    hz: Math.round(s.lamp), flight: Math.round(s.flight),
  }));
  for (const [hz, depth] of s.holes)
    text.push(msg('moth-read-hole', { hz: Math.round(hz), depth: Math.ceil(depth*100) }));
  return text.join(' ');
}

function fitting() {
  let last = quiet, until = 0, spoken = -Infinity, line = '', waiting = '';
  return (s, ms) => {
    let say = '';
    const bite = s.bites > last.bites;
    const start = s.starts > last.starts && s.wild > .35;
    if (s.held !== last.held && (s.held || last.held)) {
      say = s.held ? msg('moth-read-held', { hz: s.lamp }) : msg('moth-read-auto');
      spoken = ms;
      until = ms;
      waiting = '';
    } else if (!s.held && ms-spoken >= 4000 && (bite || start)) {
      say = bite ? msg('moth-read-bite', { hz: Math.round(s.lamp) }) : msg('moth-read-start');
      spoken = ms;
    }
    if (s.held) waiting = 'thumb';
    else if (s.holes.length >= 4) waiting = 'diet';
    else if (start) waiting = 'stairs';
    else if (s.holes.length < last.holes.length) waiting = 'darn';
    else if (s.holes.length > last.holes.length)
      waiting = s.holes.length === 1 ? 'first' : 'two';
    else if (s.bites && Math.abs(Math.log2(s.light/last.light)) > .35) waiting = 'move';
    else if (!waiting && s.awake > .2 && last.awake <= .2) waiting = 'mark';
    if (ms >= until) {
      const next = waiting || (s.awake < .08 ? 'idle' : 'measure');
      if (next !== line) until = ms + 2200;
      line = next;
      waiting = '';
    }
    last = s;
    return { line: msg(LINES[line]), say };
  };
}

let page;
function stop() {
  if (!page) return;
  page.release();
  root.removeEventListener('blur', page.release);
  cancelAnimationFrame(page.frame);
  page.observer.disconnect();
  root.S88Plain.closeMenu();
  page = null;
}

function mount(el, host) {
  if (page && el.contains(page.box)) return;
  stop();
  const { S88: M, S88C: C, S88App: A, S88Plain: P } = root;
  const { h } = P;
  const chosen = host?.selectedTrack?.() ?? C.ctx().t;
  const all = () => M.song.tracks.map((_, k) => k);
  const slots = k => M.song.tracks[k] ? A.inserts(M.song.tracks[k]) : [];
  const jumper = x => x?.type === 'MOTH';
  const on = x => jumper(x) && x.on !== 0;
  const may = k => C.can('moth.use', { t: k });
  let t = [chosen, ...all().filter(k => slots(k).some(on)), ...all()].find(may) ?? chosen;
  const index = () => {
    const list = slots(t), active = list.findIndex(on);
    return active < 0 ? list.findIndex(jumper) : active;
  };
  const calm = root.matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = h('canvas', { 'aria-hidden': 'true' });
  const line = h('span', { class: 'mt-line', id: 'mt-line' });
  const account = h('div', { class: 'mt-read', id: 'mt-account' });
  const speech = h('div', { class: 'mt-read', role: 'status', 'aria-atomic': 'true' });
  const note = h('span', { role: 'status' });
  const write = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  const say = text => { if (text) speech.replaceChildren(document.createTextNode(text)); };
  function run(id, args = {}, merge = '') {
    const a = { t, ...args };
    if (!C.can(id, a)) {
      write(note, C.whyNot(id, a));
      return false;
    }
    if (page && id !== 'moth.lamp') M.start?.();
    const ok = C.exec(id, a, merge ? { merge } : {});
    write(note, ok === false ? C.whyNot(id, a) : '');
    return ok !== false;
  }

  let hand = 0, heldSlot = -1, pointer, bounds, redraw = true, released = false;
  const heldKeys = new Set();
  let lastHz, lastHand, wasStill;
  let read = fitting(), paint, lastSlot, lastTrack, lastReport, lastDraw = -Infinity;
  const hint = h('span', { class: 'mt-hint', id: 'mt-hint' }, msg('moth-hint'));
  const value = h('span', { class: 'mt-hz', 'aria-hidden': 'true' });
  const lamp = h('div', {
    class: 'mt-lamp', role: 'slider', tabindex: 0,
    'aria-valuemin': 0, 'aria-valuemax': 16000, 'aria-label': msg('moth-lamp'),
    'aria-description': msg('moth-lamp-help'), 'aria-describedby': 'mt-account mt-line',
  }, canvas, value, line, hint);

  function lead(hz) {
    if (hz === hand || !run('moth.lamp', { hz })) return;
    hand = hz;
    heldSlot = index();
    released = false;
    redraw = true;
  }
  function release() {
    pointer = null;
    heldKeys.clear();
    if (!hand) return;
    if (index() === heldSlot && on(slots(t)[heldSlot])) run('moth.lamp', { hz: 0 });
    else M.call?.('mothLamp', t, heldSlot, 0);
    hand = 0;
    released = true;
    redraw = true;
  }
  function drag(e) {
    if (pointer !== e.pointerId || !bounds?.width || !bounds.height) return;
    const map = root.S88MothArt.layout(bounds.width, bounds.height);
    lead(map.hz(e.clientX - bounds.left));
  }
  lamp.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button || !on(slots(t)[index()])) return;
    e.preventDefault();
    lamp.focus({ preventScroll: true });
    bounds = lamp.getBoundingClientRect();
    pointer = e.pointerId;
    lamp.setPointerCapture(pointer);
    drag(e);
  });
  lamp.addEventListener('pointermove', drag);
  for (const name of ['lostpointercapture', 'pointerup', 'pointercancel'])
    lamp.addEventListener(name, e => { if (pointer === e.pointerId) release(); });
  lamp.addEventListener('blur', release);
  root.addEventListener('blur', release);
  const steps = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: -1, ArrowUp: 1,
    PageUp: 12, PageDown: -12, Home: -100, End: 100 };
  lamp.addEventListener('keydown', e => {
    if (e.key === 'Escape') release();
    if (!Object.hasOwn(steps, e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    heldKeys.add(e.key);
    const hz = hand || lastReport?.lamp || quiet.lamp;
    lead(Math.max(63, Math.min(16000, Math.round(hz * 2 ** (steps[e.key]/12)))));
  });
  lamp.addEventListener('keyup', e => {
    if (!Object.hasOwn(steps, e.key)) return;
    heldKeys.delete(e.key);
    if (!heldKeys.size && pointer == null) release();
  });

  const button = (key, label, onclick) => h('button', {
    class: 'pl-b', 'data-k': key, type: 'button', onclick,
  }, label);
  const defaults = M.insert({ type: 'MOTH' });
  const controls = {};
  for (const [i, key] of ['flutter', 'appetite', 'fray', 'mending', 'mix'].entries()) {
    const name = msg(NAMES[key]);
    const about = msg(HELP[key]);
    const label = h('span', { 'aria-hidden': 'true' });
    const format = value => root.S88Units.percent(value);
    const slider = P.slider({
      id: key, label: name, about, format, min: 0, max: 100, step: 1,
      def: defaults.p[i] ?? defaults.mix,
      set: (value, drag) => run('moth.set', { key, value }, 'moth.' + t + key + drag),
    });
    slider.setAttribute('aria-description', about);
    slider.append(label);
    slider.show = slot => {
      const v = key === 'mix' ? slot.mix : slot.p[i] ?? defaults.p[i];
      slider.sees(v);
      write(label, msg('moth-amount', { name, value: format(v) }));
    };
    controls[key] = slider;
  }
  const presets = button('presets', [msg('moth-presets'), P.icon('down', 14)], () => {
    P.menu(presets, ['brushed', 'best', 'night', 'lace'].map(preset => ({
      label: msg(NAMES[preset]),
      go() {
        if (run('moth.use', { preset }))
          say(msg('moth-read-preset', { preset: msg(NAMES[preset]) }));
        presets.focus();
      },
    })), { label: msg('moth-presets') });
  });
  presets.setAttribute('aria-haspopup', 'menu');
  const words = h('span');
  const place = button('track', [words, P.icon('down', 14)], () => {
    P.menu(place, all().map(k => ({
      label: M.song.tracks[k].name, on: k === t, off: !may(k),
      go() {
        move(k);
        say(msg('moth-track', { track: M.song.tracks[k].name }));
        place.focus();
      },
    })), { label: msg('moth-on-help') });
  });
  place.setAttribute('aria-haspopup', 'menu');
  place.title = msg('moth-on-help');
  const bypass = button('bypass', '', () => {
    release();
    const slot = index(), off = slots(t)[slot]?.on === 0;
    if (run('insert.bypass', { slot }))
      say(msg(off ? 'moth-read-enable' : 'moth-read-bypass'));
  });
  const extra = h('div', { class: 'mt-extra', id: 'mt-extra' },
    controls.fray, controls.mending, place, presets, bypass);
  const more = button('more', [msg('moth-more'), P.icon('down', 14)], () => {
    more.setAttribute('aria-expanded', String(extra.classList.toggle('open')));
  });
  more.setAttribute('aria-controls', 'mt-extra');
  more.setAttribute('aria-expanded', 'false');
  const use = button('use', msg('moth-use'), () => {
    if (run('moth.use')) say(msg('moth-read-enable'));
  });
  const bar = h('div', { class: 'mt-bar' },
    use, controls.flutter, controls.appetite, controls.mix, more, extra, note);
  const box = h('section', { class: 'pl mt' }, P.defs(), bar, lamp, account, speech);
  el.replaceChildren(box);
  const observer = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    if (!(width && height)) return;
    paint = root.S88MothArt.resize(canvas, width, height, root.devicePixelRatio);
    redraw = true;
  });
  observer.observe(lamp);

  function move(k) {
    release();
    t = k;
    box.dataset.track = t;
    read = fitting();
    lastReport = lastTrack = lastSlot = null;
    redraw = true;
    released = false;
    // (it is on the track to be seen, and stays there once something in it is changed, or Use is pressed)
    root.S88Doc.look(msg('moth-use'), () => run('moth.use'), () => index() >= 0);
  }

  function tick(ms) {
    if (!box.isConnected) { stop(); return; }
    page.frame = requestAnimationFrame(tick);
    if (document.hidden) { release(); return; }
    if (!M.song.tracks[t]) move(all().find(may) ?? 0);
    const track = M.song.tracks[t].name;
    if (track !== lastTrack) {
      write(words, msg('moth-on', { track }));
      box.setAttribute('aria-label', msg('moth-track', { track }));
      lastTrack = track;
    }
    const k = index(), slot = slots(t)[k];
    const changed = lastSlot !== slot;
    if (changed || redraw) {
      if (hand && (!on(slot) || heldSlot !== k)) release();
      use.hidden = !!slot;
      lamp.setAttribute('aria-disabled', String(!on(slot)));
      for (const slider of Object.values(controls)) {
        slider.hidden = !slot;
        if (slot) slider.show(slot);
      }
      bypass.hidden = !slot;
      write(bypass, msg(on(slot) ? 'moth-bypass' : 'moth-enable'));
      lastSlot = slot;
    }
    const live = M.status?.moth?.[t];
    const report = on(slot) && slot.mix && live?.slot === k ? live : quiet;
    // Use the finger immediately. The sound can be asleep, or a report behind.
    if (report.lamp === report.light) released = false;
    const s = hand ? { ...report, lamp: hand, held: true,
      flight: report.awake < .08 ? hand : report.flight }
      : released ? { ...report, lamp: report.light } : report;
    const news = read(s, ms);
    write(line, news.line);
    say(news.say);
    const still = calm.matches;
    if (wasStill !== still) redraw = true;
    const idle = r => r && r.awake < .001 && !r.holes.length && !r.wool.some(x => x > 1e-11);
    if (!paint || (!changed && !redraw && (report === lastReport
        || (idle(report) && idle(lastReport) && report.lamp === lastReport.lamp)))) return;
    if (!changed && !redraw && ms-lastDraw < (still ? 320 : 30)) return;
    const hz = Math.round(s.lamp);
    wasStill = still;
    if (hz !== lastHz) {
      write(value, msg('moth-hz', { hz }));
      lastHz = hz;
    }
    // The slider is the hand. Automatic flight must not announce a new
    // value on every frame while the slider has keyboard focus.
    if (hand !== lastHand) {
      lamp.setAttribute('aria-valuenow', hand);
      lamp.setAttribute('aria-valuetext', hand ? msg('moth-hz', { hz: hand }) : msg('moth-read-auto'));
      lastHand = hand;
    }
    write(account, !on(slot) ? msg('moth-read-bypass')
      : !slot.mix ? msg('moth-read-muted') : describe(s));
    paint(s, still);
    lastReport = report;
    lastDraw = ms;
    redraw = false;
  }
  move(t);
  page = { box, observer, release, frame: requestAnimationFrame(tick) };
}
root.S88Moth = { mount, stop, quiet, describe, fitting };
})(window);
