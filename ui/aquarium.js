(function (root) {
'use strict';
const msg = root.S88L10n.t;
// Each word by its whole id, so that a tool that reads this file finds it (docs/LANGUAGES.md).
const NAMES = {
  sink: 'aquarium-sink', bubbles: 'aquarium-bubbles', hunger: 'aquarium-hunger',
  water: 'aquarium-water', mix: 'aquarium-mix', shallows: 'aquarium-shallows',
  cathedral: 'aquarium-cathedral', soda: 'aquarium-soda', feeding: 'aquarium-feeding',
};
const HELP = {
  sink: 'aquarium-sink-help', bubbles: 'aquarium-bubbles-help', hunger: 'aquarium-hunger-help',
  water: 'aquarium-water-help', mix: 'aquarium-mix-help',
};
const LINES = {
  alone: 'aquarium-alone', two: 'aquarium-two', school: 'aquarium-school', up: 'aquarium-up',
  pop: 'aquarium-pop', eaten: 'aquarium-eaten', party: 'aquarium-party', gone: 'aquarium-gone',
  shut: 'aquarium-shut', again: 'aquarium-again',
};
const quiet = { fish: [], taps: 0, meals: 0, shut: 0 };

function describe(s) {
  if (s.shut) return msg('aquarium-read-tap');
  if (!s.fish.length) return msg('aquarium-idle');
  const text = [msg('aquarium-read-fish', { count: s.fish.length })];
  if (s.fish.some(f => f.belly)) text.push(msg('aquarium-read-meal'));
  if (s.fish.some(f => f.rise >= 1)) text.push(msg('aquarium-read-pop'));
  else if (s.fish.some(f => f.rise)) text.push(msg('aquarium-read-air'));
  return text.join(' ');
}

// Give Pearl time to finish a sentence. A tap interrupts her.
function admissions() {
  let last = quiet, line = '', text = '', until = -1, spoken = -Infinity;
  let waiting = '', priority = 0;
  return (s, ms, hand = false) => {
    const tap = hand || (s.shut && s.taps !== last.taps);
    const meal = s.meals > last.meals;
    const up = a => a.fish.some(f => f.rise > 0 && f.rise < 1);
    let say = '';
    function offer(word, rank) {
      if (rank > priority) { waiting = word; priority = rank; }
    }
    if (tap) {
      offer(s.taps % 2 ? 'shut' : 'again', 5);
      until = ms;
      say = msg('aquarium-read-tap');
    } else if (meal) {
      offer(s.meals % 2 ? 'eaten' : 'party', 4);
      if (ms - spoken >= 4000) say = msg('aquarium-read-meal');
    } else if (up(last) && !up(s)) offer('pop', 2);
    else if (!up(last) && up(s)) offer('up', 2);
    else if (!s.fish.length && last.fish.length) offer('gone', 2);
    if (say) spoken = ms;
    if (ms >= until) {
      const count = s.fish.length;
      const next = waiting || (count > 1 ? 'school' : count ? 'two' : 'alone');
      if (next !== line) {
        until = ms + 1900;
        line = next;
        text = msg(LINES[line]);
      }
      priority = 0;
      waiting = '';
    }
    last = s;
    return { line: text, say };
  };
}

let page;
function stop() {
  if (!page) return;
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
  const tank = x => x?.type === 'AQUARIUM';
  const on = x => tank(x) && x.on !== 0;
  const may = k => C.can('aquarium.use', { t: k });
  let t = [chosen, ...all().filter(k => slots(k).some(on)), ...all()].find(may) ?? chosen;
  const index = () => {
    const list = slots(t), active = list.findIndex(on);
    return active < 0 ? list.findIndex(tank) : active;
  };
  const calm = root.matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = h('canvas', { 'aria-hidden': 'true' });
  const line = h('span', { class: 'aq-line', id: 'aq-line' });
  const sign = h('span', { class: 'aq-sign', id: 'aq-sign' }, msg('aquarium-sign'));
  const account = h('div', { class: 'aq-read', id: 'aq-account' });
  const speech = h('div', { class: 'aq-read', role: 'status', 'aria-atomic': 'true' });
  const note = h('span', { role: 'status' });
  const write = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  const say = text => { if (text) speech.replaceChildren(document.createTextNode(text)); };
  function run(id, args = {}, merge = '') {
    const a = { t, ...args };
    if (!C.can(id, a)) {
      write(note, C.whyNot(id, a));
      return false;
    }
    if (page && id !== 'aquarium.tap') M.start?.();
    const ok = C.exec(id, a, merge ? { merge } : {});
    write(note, ok === false ? C.whyNot(id, a) : '');
    return ok !== false;
  }

  let read = admissions(), stamp = -Infinity, taps = 0, redraw = true;
  const glass = h('button', {
    class: 'aq-glass', type: 'button', 'aria-label': msg('aquarium-tap'),
    'aria-description': msg('aquarium-tap-help'), 'aria-describedby': 'aq-sign aq-account aq-line',
    onclick() {
      if (!run('aquarium.tap')) return;
      stamp = performance.now();
      ++taps;
      redraw = true;
    },
  }, canvas, sign, line);
  const button = (key, label, onclick) => h('button', {
    class: 'pl-b', 'data-k': key, type: 'button', onclick,
  }, label);
  const defaults = M.insert({ type: 'AQUARIUM' });
  const controls = {};
  for (const [i, key] of ['sink', 'bubbles', 'hunger', 'water', 'mix'].entries()) {
    const name = msg(NAMES[key]);
    const about = msg(HELP[key]);
    const label = h('span', { 'aria-hidden': 'true' });
    const format = value => root.S88Units.percent(value);
    const slider = P.slider({
      id: key, label: name, about, format, min: 0, max: 100, step: 1,
      def: defaults.p[i] ?? defaults.mix,
      set: (value, drag) => run('aquarium.set', { key, value }, 'aquarium.' + t + key + drag),
    });
    slider.setAttribute('aria-description', about);
    slider.append(label);
    slider.show = slot => {
      const v = key === 'mix' ? slot.mix : slot.p[i] ?? defaults.p[i];
      slider.sees(v);
      write(label, msg('aquarium-amount', { name, value: format(v) }));
    };
    controls[key] = slider;
  }
  const presets = button('presets', [msg('aquarium-presets'), P.icon('down', 14)], () => {
    P.menu(presets, ['shallows', 'cathedral', 'soda', 'feeding'].map(preset => ({
      label: msg(NAMES[preset]),
      go() {
        if (run('aquarium.use', { preset }))
          say(msg('aquarium-read-preset', { preset: msg(NAMES[preset]) }));
        presets.focus();
      },
    })), { label: msg('aquarium-presets') });
  });
  presets.setAttribute('aria-haspopup', 'menu');
  const words = h('span');
  const place = button('track', [words, P.icon('down', 14)], () => {
    P.menu(place, all().map(k => ({
      label: M.song.tracks[k].name, on: k === t, off: !may(k),
      go() {
        move(k);
        say(msg('aquarium-track', { track: M.song.tracks[k].name }));
        place.focus();
      },
    })), { label: msg('aquarium-on-help') });
  });
  place.setAttribute('aria-haspopup', 'menu');
  place.title = msg('aquarium-on-help');
  const bypass = button('bypass', '', () => {
    const slot = index(), off = slots(t)[slot]?.on === 0;
    if (run('insert.bypass', { slot }))
      say(msg(off ? 'aquarium-read-enable' : 'aquarium-read-bypass'));
  });
  const extra = h('div', { class: 'aq-extra', id: 'aq-extra' },
    controls.hunger, controls.water, place, presets, bypass);
  const more = button('more', [msg('aquarium-more'), P.icon('down', 14)], () => {
    more.setAttribute('aria-expanded', String(extra.classList.toggle('open')));
  });
  more.setAttribute('aria-controls', 'aq-extra');
  more.setAttribute('aria-expanded', 'false');
  const use = button('use', msg('aquarium-use'), () => {
    if (run('aquarium.use')) say(msg('aquarium-read-enable'));
  });
  const bar = h('div', { class: 'aq-bar' },
    use, controls.sink, controls.bubbles, controls.mix, more, extra, note);
  const box = h('section', { class: 'pl aq' }, P.defs(), bar, glass, account, speech);
  el.replaceChildren(box);

  let paint, lastSlot, lastReport, lastTrack = '', lastDraw = -Infinity, lastTap = -Infinity;
  const observer = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    if (!(width && height)) return;
    paint = root.S88AquariumArt.resize(canvas, width, height, root.devicePixelRatio);
    redraw = true;
  });
  observer.observe(glass);

  function move(k) {
    t = k;
    box.dataset.track = t;
    read = admissions();
    taps = 0;
    lastSlot = null;
    lastReport = null;
    lastTrack = '';
    stamp = lastTap = -Infinity;
    redraw = true;
    // (it is on the track to be seen, and stays there once something in it is changed, or Use is pressed)
    root.S88Doc.look(msg('aquarium-use'), () => run('aquarium.use'), () => index() >= 0);
  }

  function tick(ms) {
    if (!box.isConnected) { stop(); return; }
    page.frame = requestAnimationFrame(tick);
    if (document.hidden) return;
    if (!M.song.tracks[t]) move(all().find(may) ?? 0);
    const track = M.song.tracks[t].name;
    if (track !== lastTrack) {
      write(words, msg('aquarium-on', { track }));
      box.setAttribute('aria-label', msg('aquarium-track', { track }));
      lastTrack = track;
    }
    const k = index(), slot = slots(t)[k];
    const changed = lastSlot !== slot;
    if (changed || redraw) {
      use.hidden = !!slot;
      glass.disabled = !on(slot);
      for (const slider of Object.values(controls)) {
        slider.hidden = !slot;
        if (slot) slider.show(slot);
      }
      bypass.hidden = !slot;
      write(bypass, msg(on(slot) ? 'aquarium-bypass' : 'aquarium-enable'));
      if (slot) write(note, '');
      lastSlot = slot;
    }
    const live = M.status?.aquarium?.[t];
    const active = on(slot) && slot.mix;
    const liveTank = active && live?.slot === k ? live : quiet;
    // Empty reports keep arriving while stopped. Reuse the last print.
    const report = !liveTank.fish.length && !liveTank.shut &&
      !lastReport?.fish.length && !lastReport?.shut &&
      lastReport?.meals === liveTank.meals && lastReport?.taps === liveTank.taps
      ? lastReport : liveTank;
    const hand = stamp !== lastTap;
    const local = on(slot) && ms - stamp < 670;
    // A tap has a pose immediately, including before audio starts.
    const s = local ? { ...report, taps, shut: Math.min(1, 1 - (ms - stamp) / 670) } : report;
    const news = read(s, ms, hand);
    lastTap = stamp;
    write(line, news.line);
    say(hand && !slot?.mix ? msg('aquarium-read-muted') : news.say);
    if (!paint || (!changed && !redraw && !local && report === lastReport)) return;
    const event = s.meals !== lastReport?.meals || !!s.shut !== !!lastReport?.shut;
    if (!changed && !redraw && !event && calm.matches && ms - lastDraw < 330) return;
    write(account, !on(slot) ? msg('aquarium-read-bypass')
      : !slot.mix ? msg('aquarium-read-muted') : describe(s));
    paint(s, calm.matches);
    lastReport = local ? null : report;
    lastDraw = ms;
    redraw = false;
  }
  move(t);
  page = { box, observer, frame: requestAnimationFrame(tick) };
}
root.S88Aquarium = { mount, stop, quiet, describe, admissions };
})(window);
