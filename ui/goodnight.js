// A very long goodnight (docs/GOODNIGHT.md). The frame shares the page's
// commands and song. Only the picture under a finger runs ahead of the tape.
(function (root) {
'use strict';
const tricks = {
  NEARER: ['Come closer', 'Bert brings the microphone closer.'],
  AWAY: ['Turn away', 'Nell turns the pram away.'],
  STEPS: ['Step sideways', 'Bert steps sideways to tune the howl.'],
  AFTERYOU: ['After you', 'Bert moves his peg one sixteenth later.'],
  WINDING: ['Wind the tape', 'Nell winds the tape round her elbow.'],
  POLISH: ['Polish the head', 'Bert polishes the head with his shirt.'],
  MOTH: ['Catch a moth', 'Nell catches a tap between two fingers.'],
  BASKET: ['Listen for loss', 'Bert listens to the wastebasket.'],
};
const names = {
  nell: 'Nell’s wheel', bert: 'Bert’s wheel', pram: 'Loudspeaker',
  bell: 'Aim the bell', stick: 'Microphone', tape: 'Pull the tape',
  clock: 'Kitchen clock', knocker: 'Knock on Bert’s door',
};
const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
const unit = v => clamp(v || 0, 0, 1);
const tenth = v => Math.round(v * 10) / 10;
const wrap = (v, n) => ((v % n) + n) % n;
const peg = id => id.startsWith('peg');
const bars = n => n + (n === 1 ? ' bar' : ' bars');
const clock = minutes => (Math.floor(8 + minutes / 60) % 12 || 12)
  + ':' + String(Math.floor(minutes % 60)).padStart(2, '0');

function opening(t) {
  const idle = () => ({ do: '', since: 0, for: 0, amount: 0 });
  return { on: 1, stay: t.night.stay, clock: 0, dress: 0, asleep: false,
    nell: idle(), bert: idle(), stone: null, heard: 0, sent: 0, howl: 0, laps: 0 };
}

// TapeWalk.h sends only the places that differ from the song. Slots 0..3
// are speakers, 4..5 microphones and 6 onwards the things holding the tape.
function place(t, walk, slot, home) {
  let { x, y, turn = 0 } = home, moving = false;
  for (let i = 0; i + 4 < walk.length; i += 5) {
    if (walk[i] !== slot) continue;
    x = walk[i + 1];
    y = walk[i + 2];
    turn = walk[i + 3];
    moving = walk[i + 4] > 1;
    break;
  }
  const z = root.S88TapeGround.ground(t.hill, x, y);
  return { x, y, z, turn, moving };
}

// Solve the path again only when its supports change. The colour of the
// tape is sampled at the same fractions of a lap as these points.
function pathReader() {
  let last, points;
  return t => {
    // Song edits replace the branches that changed and share the others.
    if (!last || last.things !== t.things || last.way !== t.way
        || last.start !== t.start || last.hill !== t.hill || last.cm !== t.cm) {
      const route = root.S88TapeGround.on(t.hill), path = route.solve(t);
      points = Array.from({ length: 256 }, (_, i) => {
        const { x, z } = route.point(path, i / 256);
        return { x, z, cm: i * t.cm / 256 };
      });
      last = t;
    }
    return points;
  };
}

function colour(data) {
  const level = [], wear = [];
  for (let i = 0; i + 4 < data.length && level.length < 256; i += 5) {
    level.push(data.charCodeAt(i + 4) / 255);
    wear.push(1 - (data.charCodeAt(i) + data.charCodeAt(i + 1)) / 510);
  }
  return { level, wear };
}

function scene(t, now, steps, points, map, hand, chosen, step, at) {
  const walk = now.walk || [];
  const wheel = k => place(t, walk, 6 + k, t.things[k]);
  const s = {
    night: now.night || opening(t), now: step,
    bar: Math.floor(steps / 16), beat: steps % 16 / 4,
    tape: { points, ...map, speed: now.speed ?? t.speed, length: t.cm, at },
    nell: wheel(0), bert: wheel(1),
    pram: place(t, walk, 0, t.air.speakers[0]),
    stick: place(t, walk, 4, t.air.mics[0]),
    pegs: t.heads.map((h, k) => ({
      cm: h.at * t.cm, kind: h.kind, on: h.kind !== 'OFF', level: unit(now.heads?.[k]),
    })),
    out: unit(now.speakers?.[0]), held: hand?.id || '', chosen,
  };
  if (hand?.edit) {
    const { id, edit: { args } } = hand;
    if (id === 'bell') s.pram.turn = args.value;
    else if (peg(id)) s.pegs[args.k].cm = args.value * t.cm;
    else if (id === 'tape') s.tape.pull = args.cm;
    else {
      s[id].x = args.x;
      s[id].z = root.S88TapeGround.ground(t.hill, args.x, args.y);
    }
  }
  return s;
}

// Keyboard and finger work in the same units. The starting value is taken
// once, so a rabbit taking a step mid-drag cannot move the target.
function measure(id, s, t) {
  if (id === 'bell') return { value: s.pram.turn, min: 0, max: 359, suffix: '°' };
  if (id === 'tape') return { value: s.tape.pull || 0, min: -300, max: 300, suffix: ' cm' };
  if (peg(id)) {
    const beats = t.bars * 4, p = s.pegs[+id.slice(3)];
    return { value: p.cm / t.cm * beats, min: 0, max: beats, suffix: ' beats' };
  }
  return { value: s[id].x, min: -150, max: 150, suffix: ' cm' };
}

function edit(id, s, t, change) {
  const { value, min, max } = measure(id, s, t);
  const to = value + change;
  if (id === 'bell') return { cmd: 'tapeAir.speakerTurn',
    args: { k: 0, value: wrap(Math.round(to), 360) } };
  if (peg(id)) return { cmd: 'tapeTable.headAt',
    args: { k: +id.slice(3), value: wrap(Math.round(to), max) / max } };
  if (id === 'tape') return { cmd: 'tapeTable.pull',
    args: { cm: tenth(clamp(change, min, max)) } };
  const cmd = { stick: 'tapeAir.micMove', pram: 'tapeAir.speakerMove' }[id] || 'tapeTable.move';
  return { cmd, args: { k: id === 'bert' ? 1 : 0,
    x: tenth(clamp(to, min, max)), y: s[id].y } };
}

function describe(n, before) {
  if (n.asleep && !before?.asleep) return 'It’s five. Nell sleeps. Bert turns the bell away.';
  const said = new Set();
  for (const who of ['nell', 'bert']) {
    const a = n[who], b = before?.[who];
    if (tricks[a.do] && (a.do !== b?.do || a.since !== b.since)) said.add(tricks[a.do][1]);
  }
  if (said.size) return [...said].join(' ');
  if (n.stone != null && before?.stone == null) return 'Nell puts a stone in the path.';
  if (n.dress && before?.dress !== n.dress) {
    const clothes = ['', 'dressing gown', 'scarf', 'trousers', 'waistcoat', 'jacket', 'hat'];
    return 'Bert comes out in his ' + clothes[n.dress] + '.';
  }
  if (before && n.stay !== before.stay) return n.stay ? 'Both rabbits stay put.' : 'Both rabbits are free to move.';
  return '';
}

let page;
function stop() {
  page?.off();
  page = null;
}

function mount(el) {
  if (page && el.contains(page.box)) return;
  stop();
  const M = root.S88, A = root.S88App, C = root.S88C;
  const P = root.S88Plain, { h, icon } = P;
  const table = () => M.song.tapeTable;
  const started = table()?.always;
  const evening = root.S88GoodnightLines.evening(), path = pathReader();
  const calm = root.matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = h('canvas', { 'aria-hidden': 'true' });
  let art = root.S88GoodnightArt.make(canvas, { still: calm.matches });
  const changeMotion = () => {
    art = root.S88GoodnightArt.make(canvas, { still: calm.matches });
    width = 0;
  };
  calm.addEventListener('change', changeMotion);
  const speech = h('div', { class: 'gn-read', role: 'status', 'aria-atomic': 'true' });
  const sky = h('div', { class: 'gn-sky', 'aria-live': 'polite', 'aria-relevant': 'additions' });
  const value = h('div', { class: 'gn-value', hidden: true, 'aria-hidden': 'true' });
  const stage = h('div', { class: 'gn-stage', role: 'group',
    'aria-label': 'Nell and Bert. Drag or use the arrows. Hold for a value.' }, canvas, sky, value);
  const button = (id, label, go, props = {}) => h('button',
    { type: 'button', class: 'pl-b', 'data-k': id, onclick: go, ...props }, label);
  // A meter can arrive every frame. Don't make a reader announce a value
  // again when its text has stayed the same.
  const aria = (el, key, v) => {
    if (el.getAttribute('aria-' + key) !== String(v)) el.setAttribute('aria-' + key, v);
  };
  const pressed = (b, on) => aria(b, 'pressed', !!on);
  const write = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  let hand, chosen = '', view, frame, lastNight, live = true, hintTimer;
  function note(text) {
    write(speech, text);
    write(value, text);
    value.hidden = false;
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => {
      hintTimer = null;
      value.hidden = true;
    }, 3000);
  }
  function run(cmd, args = {}) {
    M.start?.();
    const result = C.exec(cmd, args);
    if (result === false) note(C.whyNot(cmd, args) || 'Try again.');
    result?.catch?.(err => note(err.message));
    return result;
  }
  function knock() {
    if (run('night.knock') === false) return;
    evening.knock();
    write(speech, 'A knock on Bert’s door goes round on the tape.');
  }

  const stay = button('stay', 'Stay', () => run('night.stay'),
    { title: 'Both rabbits stay put. You can still move them.' });
  const record = button('record', 'Record', () => run('tapeTable.record'),
    { title: 'Record a lap of the song' });
  const length = h('span');
  const lap = button('lap', [length, icon('down', 14)], () => {
    const current = table().bars;
    P.menu(lap, [1, 2, 3, 4, 6, 8, 12, 16].map(n => ({
      label: bars(n), on: current === n,
      go() { run('tapeTable.bars', { value: n }); lap.focus(); },
    })), { label: 'One lap' });
  }, { 'aria-haspopup': 'menu' });

  const switches = new Map();
  const done = button('done', 'Done', () => panel.close());
  const panel = h('dialog', { class: 'gn-panel', 'aria-label': 'Tricks' },
    h('header', null, h('strong', null, 'Tricks'), done),
    h('p', null, 'Try one now, or let the rabbits choose.'),
    Object.entries(tricks).map(([id, [name, action]]) => {
      const toggle = button(id, '', () => run('night.trick', { id }),
        { 'aria-label': name + ' on their own' });
      switches.set(id, toggle);
      return h('div', { class: 'gn-trick' }, h('span', null, name),
        button('do-' + id, 'Try', () => { panel.close(); run('night.do', { id }); },
          { title: action, 'aria-label': 'Try ' + name }), toggle);
    }));
  const choose = button('tricks', ['Tricks', icon('down', 14)],
    () => panel.showModal(), { 'aria-haspopup': 'dialog' });
  const bar = h('div', { class: 'rbar', role: 'group', 'aria-label': 'Tape' },
    stay, record, lap, choose);
  const use = button('use', 'Set out the tape', () => run('night.use'), { hidden: true });
  const box = h('section', { class: 'pl gn', 'aria-label': 'A very long goodnight' },
    P.defs(), bar, use, stage, speech, panel);
  el.replaceChildren(box);

  // The picture has real, focusable counterparts. Their centres follow the
  // art, but only art.at decides which of two neighbours a finger picked.
  const handles = new Map();
  function name(id) {
    if (!peg(id)) return names[id];
    const k = +id.slice(3), kind = view.pegs[k].kind.toLowerCase();
    return 'Peg ' + (k + 1) + ', ' + kind;
  }
  function exact(id) {
    if (id === 'clock') return 'Kitchen clock · ' + clock(view.night.clock)
      + ' · Lap ' + (1 + Math.floor(view.night.laps));
    if (id === 'knocker') return names.knocker;
    const m = measure(id, view, table());
    const text = +m.value.toFixed(4) + (m.value === 1 && peg(id) ? ' beat' : m.suffix);
    if (id === 'tape' && !hand?.edit) return 'Tape · ' + table().cm + ' cm · ' + bars(table().bars);
    return name(id) + ' · ' + text;
  }
  function key(e, id) {
    if (e.ctrlKey || e.metaKey || e.altKey || hand) return;
    const { value, min, max } = measure(id, view, table());
    const step = e.shiftKey ? 10 : 1;
    const by = { ArrowRight: step, ArrowUp: step, ArrowLeft: -step, ArrowDown: -step,
      PageUp: 10, PageDown: -10, Home: min - value, End: max - value - (peg(id) ? 1 : 0) }[e.key];
    if (by == null) return;
    e.preventDefault();
    e.stopPropagation();
    const { cmd, args } = edit(id, view, table(), by);
    const ok = run(cmd, args);
    if (id === 'tape' && ok !== false) note('Pulled ' + args.cm + ' cm');
  }
  function handle(id) {
    const props = { 'data-k': id, class: 'gn-handle', tabindex: 0,
      onfocus() { chosen = id; }, onblur() { chosen = ''; } };
    const b = id === 'knocker' ? button(id, '', knock, props)
      : id === 'clock' ? h('span', { ...props, role: 'img' })
      : h('div', { ...props, role: 'slider', onkeydown: e => key(e, id) });
    handles.set(id, b);
    stage.append(b);
  }
  for (const id of ['knocker', 'nell', 'bert', 'pram', 'bell', 'stick', 'tape', 'clock']) handle(id);
  function spot(id) {
    return art.where(id) || (id === 'knocker' ? art.where('door1') : null);
  }
  function position() {
    view.pegs.forEach((p, k) => { if (p.on && !handles.has('peg' + k)) handle('peg' + k); });
    for (const [id, el] of handles) {
      const p = spot(id);
      const hide = !p || (peg(id) && !view.pegs[+id.slice(3)]?.on);
      if (el.hidden !== hide) el.hidden = hide;
      if (hide) continue;
      el.style.left = clamp(p.x, 22, width - 22) + 'px';
      el.style.top = clamp(p.y, 22, height - 22) + 'px';
      aria(el, 'label', id === 'clock' ? exact(id) : name(id));
      if (id === 'clock' || id === 'knocker') continue;
      const m = measure(id, view, table());
      aria(el, 'valuemin', m.min);
      aria(el, 'valuemax', m.max);
      aria(el, 'valuenow', +m.value.toFixed(4));
      aria(el, 'valuetext', exact(id));
    }
  }

  const point = e => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  function hit({ x, y }) {
    if (!view) return;
    const id = art.at(x, y);
    if (id === 'door1') return 'knocker';
    if (id === 'door0') return 'nell';
    if (handles.has(id) && !handles.get(id).hidden) return id;
    let nearest, distance = 22;
    for (const [k, el] of handles) {
      if (el.hidden) continue;
      const p = spot(k);
      if (!p) continue;
      const d = Math.hypot(x - p.x, y - p.y);
      if (d <= distance) { nearest = k; distance = d; }
    }
    return nearest;
  }
  canvas.oncontextmenu = e => e.preventDefault();
  canvas.onpointerdown = e => {
    if (e.button || hand || !view) return;
    const from = point(e), id = hit(from);
    if (!id) return;
    e.preventDefault();
    M.start?.();
    canvas.setPointerCapture(e.pointerId);
    handles.get(id).focus({ preventScroll: true });
    clearTimeout(hintTimer);
    hintTimer = null;
    hand = { id, from, pointer: e.pointerId, scene: view, table: table() };
    hand.timer = setTimeout(() => { hand.held = true; }, 420);
  };
  canvas.onpointermove = e => {
    const p = point(e);
    if (!hand) {
      canvas.style.cursor = hit(p) ? 'grab' : '';
      return;
    }
    if (hand.pointer !== e.pointerId) return;
    const { from, id, scene, table } = hand;
    const dx = p.x - from.x, dy = p.y - from.y;
    if (!hand.moved && Math.hypot(dx, dy) < 5) return;
    hand.moved = true;
    clearTimeout(hand.timer);
    if (id === 'knocker' || id === 'clock') return;
    const by = id === 'bell' ? (dx - dy) * 2
      : peg(id) ? dx * table.bars * 4 / (canvas.clientWidth * 0.8)
      : art.ground(p.x, p.y).cm - art.ground(from.x, from.y).cm;
    hand.edit = edit(id, scene, table, by);
  };
  function release(e) {
    if (!hand || (e && hand.pointer !== e.pointerId)) return;
    const last = hand;
    hand = null;
    clearTimeout(last.timer);
    canvas.style.cursor = '';
    value.hidden = true;
    if (e?.type !== 'pointerup' || !table()?.night?.on) return;
    if (last.table !== table()) return;
    if (last.edit) run(last.edit.cmd, last.edit.args);
    else if (!last.moved && !last.held && last.id === 'knocker') knock();
  }
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = release;

  // Add Bert's line without disturbing Nell's. The words are text for a
  // reader, with the same pen as the sketch books for the visible copy.
  let words = [];
  function writeSky(lines) {
    if (words[0] === lines[0] && words[1] === lines[1]) return;
    if (words[0] !== lines[0]) sky.replaceChildren();
    words = lines;
    for (let i = sky.childElementCount; i < lines.length; ++i) {
      const ink = root.S88Sketch.handWrite(lines[i], 180, 22, {
        size: 18, strokeWidth: 1.1, align: 'middle', rotate: i ? 0.7 : -0.9,
        classPrefix: 'gn', stroke: '#2d201b',
      });
      const svg = '<svg aria-hidden="true" viewBox="0 0 360 34" fill="none"'
        + ' stroke-linecap="round" stroke-linejoin="round">' + ink + '</svg>';
      sky.append(h('div', null, h('span', { class: 'gn-read' },
        (i ? 'Bert. ' : 'Nell. ') + lines[i]), h('span', { html: svg })));
    }
  }

  let map = colour(''), pending = false, asked = -Infinity;
  function readMap(ms, now) {
    if (!now.state || now.state === 'EMPTY') { map = colour(''); return; }
    if (pending || ms - asked < 160) return;
    pending = true;
    asked = ms;
    Promise.resolve(M.call('tableMap', 256, 0, 1)).then(data => {
      if (live && typeof data === 'string') map = colour(atob(data));
    }).catch(() => { /* The last strip is still good while the engine loads. */ })
      .finally(() => { pending = false; });
  }

  let previous, width, height, scale, drawn = -Infinity, seconds = 0;
  let lastTable, lastState;
  // The engine says a few times a second which sixteenth it is. Between two readings the clock runs on by itself,
  // and is drawn gently to each new one, so that nobody's arm moves in jerks
  let step;
  function nightStep(n, dt) {
    if (n?.now == null) return (step = undefined);
    if (step == null || Math.abs(n.now - step) > 2) return (step = n.now);
    step += dt * (M.song.bpm || 120) / 15;
    return (step += (n.now - step) * Math.min(1, dt * 5));
  }
  // Where the splice is, 0..1 of the lap, run on between readings in the same way
  let at;
  function splice(now, t, dt) {
    if (!(now.frames > 0) || now.pos == null) return (at = undefined);
    if (at == null) return (at = now.pos);
    at += dt * (now.speed ?? t.speed) / t.cm;
    const off = now.pos - at, near = off - Math.round(off);
    at += Math.abs(near) > 0.05 ? near : near * Math.min(1, dt * 5);
    return (at -= Math.floor(at));
  }
  function tick(ms) {
    if (!box.isConnected) { stop(); return; }
    frame = requestAnimationFrame(tick);
    if (document.hidden) { previous = null; return; }
    const dt = previous == null ? 0 : (ms - previous) / 1000;
    seconds += dt;
    previous = ms;
    const t = table(), now = A.tapeNow() || {};
    const active = !!t?.night?.on;
    if (use.hidden !== active || stage.hidden === active) {
      use.hidden = active;
      stage.hidden = bar.hidden = !active;
    }
    if (!use.hidden) {
      if (hand) release();
      if (panel.open) panel.close();
      view = null;
      return;
    }
    readMap(ms, now);
    view = scene(t, now, M.heardSteps(), path(t), map, hand, chosen, nightStep(now.night, dt), splice(now, t, dt));
    const n = view.night;
    const action = describe(n, lastNight);
    if (action) speech.textContent = action;
    lastNight = n;
    writeSky(evening.read(n, seconds));
    const resized = width !== stage.clientWidth || height !== stage.clientHeight
      || scale !== root.devicePixelRatio;
    if (resized) {
      width = stage.clientWidth;
      height = stage.clientHeight;
      scale = root.devicePixelRatio;
      if (width && height) art.size(width, height, scale);
    }
    if (!width || !height) return;
    if (calm.matches && !hand && !resized && ms - drawn < 200) return;
    drawn = ms;
    art.draw(view, seconds);
    position();
    const above = art.where('sky');
    if (above) {
      sky.style.top = clamp(above.y, 42, Math.max(42, height - 42)) + 'px';
    }
    const show = hand ? (hand.edit || hand.held) && hand.id
      : chosen && chosen !== 'knocker' && !hintTimer
        && handles.get(chosen).matches(':focus-visible') && chosen;
    if (show) {
      value.hidden = false;
      write(value, exact(show));
    } else if (!hintTimer) value.hidden = true;
    if (sky.hidden === value.hidden) sky.hidden = !value.hidden;

    if (t === lastTable && now.state === lastState) return;
    lastTable = t;
    lastState = now.state;
    pressed(stay, t.night.stay);
    const rec = now.state === 'ARMED' || now.state === 'REC';
    pressed(record, rec);
    write(record, now.state === 'ARMED' ? 'Armed' : rec ? 'Recording' : 'Record');
    write(length, 'Lap ' + bars(t.bars));
    for (const [id, toggle] of switches) {
      const on = t.night.tricks?.[id] !== 0;
      pressed(toggle, on);
      write(toggle, on ? 'On' : 'Off');
    }
  }

  page = { box, get art() { return art; }, get scene() { return view; }, off() {
    live = false;
    calm.removeEventListener('change', changeMotion);
    cancelAnimationFrame(frame);
    clearTimeout(hintTimer);
    release();
    P.closeMenu();
    // As on the Tape Table, leaving the room leaves the tape in the song.
    if (!started && table()?.night?.on && table().always)
      C.exec('tapeTable.always', { value: 0 }, { history: false });
  } };
  if (!table()?.night?.on) {
    if (C.get('night.use')) C.exec('night.use');
    else {
      bar.hidden = stage.hidden = true;
      use.replaceWith(h('p', { role: 'status' }, 'This engine needs the night commands.'));
      return;
    }
  } else if (!started) C.exec('tapeTable.always', { value: 1 }, { history: false });
  write(speech, 'Nell waves. Bert’s door is shut.');
  frame = requestAnimationFrame(tick);
}

root.S88Goodnight = { mount, stop, page: () => page, scene, colour, pathReader, describe, edit };
})(window);
