// A very long goodnight (docs/GOODNIGHT.md). The frame shares the page's
// commands and song. Only the picture under a finger runs ahead of the tape.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const tricks = {
  NEARER: { get name() { return msg('goodnight-trick-nearer'); },
    get does() { return msg('goodnight-does-nearer'); } },
  AWAY: { get name() { return msg('goodnight-trick-away'); },
    get does() { return msg('goodnight-does-away'); } },
  STEPS: { get name() { return msg('goodnight-trick-steps'); },
    get does() { return msg('goodnight-does-steps'); } },
  AFTERYOU: { get name() { return msg('goodnight-trick-afteryou'); },
    get does() { return msg('goodnight-does-afteryou'); } },
  WINDING: { get name() { return msg('goodnight-trick-winding'); },
    get does() { return msg('goodnight-does-winding'); } },
  POLISH: { get name() { return msg('goodnight-trick-polish'); },
    get does() { return msg('goodnight-does-polish'); } },
  MOTH: { get name() { return msg('goodnight-trick-moth'); },
    get does() { return msg('goodnight-does-moth'); } },
  BASKET: { get name() { return msg('goodnight-trick-basket'); },
    get does() { return msg('goodnight-does-basket'); } },
};
const names = {
  get nell() { return msg('goodnight-nell'); },
  get bert() { return msg('goodnight-bert'); },
  get pram() { return msg('goodnight-pram'); },
  get bell() { return msg('goodnight-bell'); },
  get stick() { return msg('goodnight-stick'); },
  get tape() { return msg('goodnight-tape'); },
  get clock() { return msg('goodnight-clock'); },
  get knocker() { return msg('goodnight-knocker'); },
};
const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
const unit = v => clamp(v || 0, 0, 1);
const tenth = v => Math.round(v * 10) / 10;
const wrap = (v, n) => ((v % n) + n) % n;
const peg = id => id.startsWith('peg');
const bars = n => msg('count-bars', { count: n });
const figure = v => root.S88L10n.number(+v.toFixed(4) || 0, { maximumFractionDigits: 4, useGrouping: false });
const degrees = v => msg('unit-degrees', { value: figure(v) });
const centimetres = v => msg('unit-cm', { value: figure(v) });
const beats = v => msg('goodnight-beats', { count: v, value: figure(v) });
const clock = minutes => (Math.floor(8 + minutes / 60) % 12 || 12)
  + ':' + String(Math.floor(minutes % 60)).padStart(2, '0');

function opening(t) {
  const idle = () => ({ do: '', since: 0, for: 0, amount: 0 });
  return { on: 1, stay: t.night.stay, clock: 0, dress: 0, asleep: false,
    nell: idle(), bert: { ...idle(), in: true }, stone: null, heard: 0, sent: 0, howl: 0, laps: 0 };
}

// TapeWalk.h sends only the places that differ from the song. Slots 0..3
// are speakers, 4..5 microphones and 6..53 the supports. The rabbits start at 54.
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
  // The wheel and its rabbit don't travel together during a trick.
  function rabbit(k) {
    const post = wheel(k), home = t.walk?.rabbits?.[k];
    if (!home) return post;
    const actor = place(t, walk, 54 + k, home);
    return { ...post, moving: actor.moving || post.moving,
      dx: actor.x - home.x, dy: actor.y - home.y };
  }
  const s = {
    night: now.night || opening(t), now: step ?? now.night?.now,
    bar: Math.floor(steps / 16), beat: steps % 16 / 4,
    tape: { points, ...map, speed: now.speed ?? t.speed, length: t.cm, at: at ?? now.pos },
    nell: rabbit(0), bert: rabbit(1),
    pram: place(t, walk, 0, t.air.speakers[0]),
    stick: place(t, walk, 4, t.air.mics[0]),
    pegs: t.heads.map((h, k) => ({
      cm: (now.headAt?.[k] ?? h.at) * t.cm,
      kind: h.kind, on: h.kind !== 'OFF', level: unit(now.heads?.[k]),
    })),
    out: unit(now.speakers?.[0]), held: hand?.id || '', chosen,
  };
  if (hand?.edit) {
    const { id, edit: { args } } = hand;
    if (id === 'bell') s.pram.turn = args.value;
    else if (peg(id)) s.pegs[args.k].cm = args.value * t.cm;
    else if (id === 'tape') {
      s.tape.pull = args.cm;
      s.tape.grip = hand.from;
      // The motor is in the hand now. Never add a pull to a meter
      // that may already include some of it.
      s.tape.at = wrap((hand.scene?.tape.at ?? 0) + args.cm / t.cm, 1);
    } else {
      s[id].x = args.x;
      s[id].z = root.S88TapeGround.ground(t.hill, args.x, args.y);
    }
  }
  return s;
}

// Keyboard and finger work in the same units. The starting value is taken
// once, so a rabbit taking a step mid-drag cannot move the target.
function measure(id, s, t) {
  if (id === 'bell') return { value: s.pram.turn, min: 0, max: 359, say: degrees };
  if (id === 'tape') return { value: s.tape.pull || 0, min: -300, max: 300, say: centimetres };
  if (peg(id)) {
    const all = t.bars * 4, p = s.pegs[+id.slice(3)];
    return { value: p.cm / t.cm * all, min: 0, max: all, say: beats };
  }
  const edge = id === 'nell' || id === 'bert' ? 155 : 150;
  return { value: s[id].x, min: -edge, max: edge, say: centimetres };
}

function delay(s, k, lapBeats, seconds, back = false) {
  const record = s.pegs.find(p => p.kind === 'RECORD');
  if (!record) return '';
  const gap = (s.pegs[k].cm - record.cm) / s.tape.length;
  const lap = wrap(back ? -gap : gap, 1);
  const count = +(lap * lapBeats).toFixed(4);
  const time = +(lap * seconds).toFixed(3);
  return msg('goodnight-after-record', { beats: beats(count), count: time, seconds: figure(time) });
}

function edit(id, s, t, change, fine = false) {
  const { value, min, max } = measure(id, s, t);
  const to = value + change;
  if (id === 'bell') return { cmd: 'tapeAir.speakerTurn',
    args: { k: 0, value: wrap(Math.round(to), 360) } };
  if (peg(id)) {
    const k = +id.slice(3), grid = fine ? 4 : 2;
    // Snap the distance so even an off-grid peg can go back home.
    // A passing trick's offset belongs to the engine, never to the song.
    const beats = Math.round(change * grid) / grid;
    const home = t.heads[k].at;
    const at = beats === 0 ? home : wrap(home + beats / max, 1);
    return { cmd: 'tapeTable.headAt', args: { k, value: at } };
  }
  if (id === 'tape') return { cmd: 'tapeTable.pull',
    args: { cm: tenth(clamp(change, min, max)) } };
  const cmd = { stick: 'tapeAir.micMove', pram: 'tapeAir.speakerMove' }[id] || 'tapeTable.move';
  return { cmd, args: { k: id === 'bert' ? 1 : 0,
    x: tenth(clamp(to, min, max)), y: s[id].y } };
}

function describe(n, before) {
  if (n.asleep && !before?.asleep) return msg('goodnight-asleep');
  const said = new Set();
  for (const who of ['nell', 'bert']) {
    const a = n[who], b = before?.[who];
    if (tricks[a.do] && (a.do !== b?.do || a.since !== b.since)) said.add(tricks[a.do].does);
  }
  if (n.stone != null && before?.stone == null) said.add(msg('goodnight-stone'));
  if (n.dress && before?.dress !== n.dress) {
    said.add(msg('goodnight-comes-out', { garment: ['', 'gown', 'scarf', 'trousers', 'waistcoat', 'jacket', 'hat'][n.dress] }));
  }
  if (before && n.stay !== before.stay)
    said.add(n.stay ? msg('goodnight-stay-put') : msg('goodnight-free'));
  if (before && n.bert.in && !before.bert.in) said.add(msg('goodnight-door-shuts'));
  if (before?.bert.in && n.bert.in === false) said.add(msg('goodnight-door-opens'));
  return [...said].join(' ');
}

let page, gesture = 0;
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
  let evening = root.S88GoodnightLines.evening();
  const path = pathReader();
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
    'aria-label': msg('goodnight-stage') }, canvas, sky, value);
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
  function run(cmd, args = {}, merge) {
    M.start?.();
    const result = C.exec(cmd, args, merge ? { merge } : {});
    if (result === false) note(C.whyNot(cmd, args) || msg('goodnight-try-again'));
    result?.catch?.(err => note(err.message));
    return result;
  }
  function knock() {
    if (run('night.knock') === false) return;
    evening.knock();
    write(speech, msg('goodnight-knocked'));
  }

  const tap = button('knock', msg('goodnight-knock'), knock,
    { 'aria-label': names.knocker, title: msg('goodnight-knock-help') });
  const dub = button('dub', msg('goodnight-overdub'), () => run('tapeTable.dub'),
    { title: msg('goodnight-overdub-help') });
  const clear = button('clear', msg('goodnight-clear'), () => {
    P.menu(clear, [
      { label: msg('goodnight-clear-the-tape'), bad: true, go() {
        if (run('tapeTable.clear') !== false) {
          evening = root.S88GoodnightLines.evening();
          write(speech, msg('goodnight-cleared'));
        }
        clear.focus();
      } },
      { label: msg('goodnight-cancel'), go() { clear.focus(); } },
    ], { label: msg('goodnight-clear-ask') });
  }, { 'aria-haspopup': 'menu', 'aria-label': msg('goodnight-clear-the-tape') });

  function amount(id, name, cmd, about) {
    const label = h('span', { 'aria-hidden': 'true' });
    const slider = P.slider({ id, label: name, about, min: 0, max: 100,
      format: v => root.S88Units.percent(Math.round(v)),
      set: (value, drag) => run(cmd, { value }, 'night.' + id + '.' + drag),
    });
    aria(slider, 'description', about);
    slider.append(label);
    slider.show = v => {
      slider.sees(v);
      write(label, msg('goodnight-amount', { name, value: root.S88Units.percent(Math.round(v)) }));
    };
    return slider;
  }
  const echo = amount('echo', msg('goodnight-echo'), 'tapeAir.echo', msg('goodnight-echo-help'));
  const feed = amount('feed', msg('goodnight-feedback'), 'tapeTable.feed',
    msg('goodnight-feedback-help'));
  const stay = button('stay', msg('goodnight-stay'), () => run('night.stay'),
    { title: msg('goodnight-stay-help') });
  const record = button('record', msg('goodnight-record'), () => run('tapeTable.record'),
    { title: msg('goodnight-record-help') });
  const length = h('span');
  const lap = button('lap', [length, icon('down', 14)], () => {
    const current = table().bars;
    P.menu(lap, [1, 2, 3, 4, 6, 8, 12, 16].map(n => ({
      label: bars(n), on: current === n,
      go() { run('tapeTable.bars', { value: n }); lap.focus(); },
    })), { label: msg('goodnight-one-lap') });
  }, { 'aria-haspopup': 'menu' });

  const switches = new Map();
  const done = button('done', msg('goodnight-done'), () => panel.close());
  const panel = h('dialog', { class: 'gn-panel', 'aria-label': msg('goodnight-tricks') },
    h('header', null, h('strong', null, msg('goodnight-tricks')), done),
    h('p', null, msg('goodnight-tricks-help')),
    Object.entries(tricks).map(([id, trick]) => {
      const { name, does: action } = trick;
      const toggle = button(id, '', () => run('night.trick', { id }),
        { 'aria-label': msg('goodnight-on-their-own', { name }) });
      switches.set(id, toggle);
      return h('div', { class: 'gn-trick' }, h('span', null, name),
        button('do-' + id, msg('goodnight-try'), () => { panel.close(); run('night.do', { id }); },
          { title: action, 'aria-label': msg('goodnight-try-named', { name }) }), toggle);
    }));
  const choose = button('tricks', [msg('goodnight-tricks'), icon('down', 14)],
    () => panel.showModal(), { 'aria-haspopup': 'dialog' });
  const bar = h('div', { class: 'rbar', role: 'group', 'aria-label': msg('goodnight-tape-controls') },
    h('div', null, tap, record, dub, clear, stay),
    h('div', null, echo, feed, lap, choose));
  const use = button('use', msg('goodnight-set-out'), () => run('night.use'), { hidden: true });
  const box = h('section', { class: 'pl gn', 'aria-label': msg('goodnight-title') },
    P.defs(), bar, use, stage, speech, panel);
  el.replaceChildren(box);

  // The picture has real, focusable counterparts. Their centres follow the
  // art, but only art.at decides which of two neighbours a finger picked.
  const handles = new Map();
  function name(id) {
    if (!peg(id)) return names[id];
    const k = +id.slice(3), kind = view.pegs[k].kind.toLowerCase();
    return msg('goodnight-peg', { index: k + 1, kind });
  }
  function exact(id) {
    if (id === 'clock') return msg('goodnight-clock-at',
      { time: clock(view.night.clock), lap: 1 + Math.floor(view.night.laps) });
    if (id === 'knocker') return names.knocker;
    const m = measure(id, view, table());
    if (peg(id)) {
      const t = table(), all = t.bars * 4;
      const seconds = A.tapeSecs?.() || all * 60 / (M.song.bpm || 120);
      const after = delay(view, +id.slice(3), all, seconds, t.back);
      if (after) return msg('goodnight-value-of', { name: name(id), value: after });
    }
    if (id === 'tape' && !hand?.edit) return msg('goodnight-tape-length',
      { length: centimetres(table().cm), count: table().bars });
    return msg('goodnight-value-of', { name: name(id), value: m.say(m.value) });
  }
  function key(e, id) {
    if (e.ctrlKey || e.metaKey || e.altKey || hand) return;
    const { value, min, max } = measure(id, view, table());
    const step = peg(id) ? (e.shiftKey ? 0.25 : 0.5) : e.shiftKey ? 10 : 1;
    const by = { ArrowRight: step, ArrowUp: step, ArrowLeft: -step, ArrowDown: -step,
      PageUp: 10, PageDown: -10, Home: min - value, End: max - value - (peg(id) ? step : 0) }[e.key];
    if (by == null) return;
    e.preventDefault();
    e.stopPropagation();
    const { cmd, args } = edit(id, view, table(), by, e.shiftKey);
    const ok = run(cmd, args);
    if (id === 'tape' && ok !== false) note(msg('goodnight-pulled', { distance: centimetres(args.cm) }));
  }
  function handle(id) {
    const props = { 'data-k': id, class: 'gn-handle', tabindex: 0,
      onfocus() { chosen = id; }, onblur() { chosen = ''; } };
    if (peg(id)) props['aria-description'] =
      msg('goodnight-peg-help');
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
    hand = { id, from, pointer: e.pointerId, scene: view, table: table(),
      merge: 'goodnight.' + ++gesture, span: art.pegSpan || canvas.clientWidth * 0.8 };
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
      : peg(id) ? dx * table.bars * 4 / hand.span
      : art.ground(p.x, p.y).cm - art.ground(from.x, from.y).cm;
    const move = edit(id, scene, table, by, e.shiftKey);
    const { cmd, args } = move;
    const was = hand.edit?.args;
    if (id === 'tape') {
      // ROCK takes a distance, not a position.
      const cm = tenth(args.cm - (was?.cm || 0));
      if (!cm || run(cmd, { cm, hold: true }) === false) return;
    } else {
      const before = was?.value ?? was?.x ?? (peg(id) ? table.heads[args.k].at : null);
      if (before === (args.value ?? args.x)) return;
      if (run(cmd, args, hand.merge) === false) return;
    }
    hand.edit = move;
  };
  function release(e) {
    if (!hand || (e && hand.pointer !== e.pointerId)) return;
    const last = hand;
    hand = null;
    clearTimeout(last.timer);
    canvas.style.cursor = '';
    value.hidden = true;
    if (last.id === 'tape' && last.edit) {
      run('tapeTable.pull', { cm: 0 });
      write(speech, msg('goodnight-let-go', { distance: centimetres(last.edit.args.cm) }));
    }
    if (e?.type === 'pointerup' && !last.moved && !last.held
        && last.id === 'knocker' && table()?.night?.on) knock();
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
        i ? msg('goodnight-bert-says', { line: lines[i] }) : msg('goodnight-nell-says', { line: lines[i] })), h('span', { html: svg })));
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
  let lastTable, lastState, tipping = false;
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
    if (now.pos == null) return (at = undefined);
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
    view = scene(t, now, M.heardSteps(), path(t), map, hand, chosen,
      nightStep(now.night, dt), splice(now, t, dt));
    const n = view.night;
    if (lastNight?.laps > 0 && n.laps === 0 && n.clock === 0)
      evening = root.S88GoodnightLines.evening();
    const action = describe(n, lastNight);
    lastNight = n;
    writeSky(evening.read(n, seconds));
    view.hat = evening.hat(seconds);
    if (action) speech.textContent = action;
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
    const actors = art.draw(view, seconds);
    if (actors?.bert.tip > 0 && !tipping) write(speech, msg('goodnight-hat'));
    tipping = actors?.bert.tip > 0;
    position();
    const show = hand ? (hand.edit || hand.held) && hand.id
      : chosen && chosen !== 'knocker' && !hintTimer
        && handles.get(chosen).matches(':focus-visible') && chosen;
    if (show) {
      value.hidden = false;
      write(value, exact(show));
    } else if (!hintTimer) value.hidden = true;
    // Leave room for both voices while a peg has keyboard focus.
    const above = art.where('sky');
    if (above) {
      const top = value.hidden ? 42 : 52 + value.offsetHeight;
      sky.style.top = clamp(above.y, top, Math.max(top, height - 42)) + 'px';
    }

    pressed(dub, now.dub);
    if (t === lastTable && now.state === lastState) return;
    echo.show(t.air.echo ?? 50);
    feed.show(t.feed ?? 0);
    lastTable = t;
    lastState = now.state;
    pressed(stay, t.night.stay);
    const rec = now.state === 'ARMED' || now.state === 'REC';
    pressed(record, rec);
    write(record, now.state === 'ARMED' ? msg('goodnight-armed') : rec ? msg('goodnight-recording') : msg('goodnight-record'));
    write(length, msg('goodnight-lap-of', { count: t.bars }));
    for (const [id, toggle] of switches) {
      const on = t.night.tricks?.[id] !== 0;
      pressed(toggle, on);
      write(toggle, on ? msg('goodnight-on') : msg('goodnight-off'));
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
      use.replaceWith(h('p', { role: 'status' }, msg('goodnight-no-engine')));
      return;
    }
  } else if (!started) C.exec('tapeTable.always', { value: 1 }, { history: false });
  write(speech, msg('goodnight-opening'));
  frame = requestAnimationFrame(tick);
}

root.S88Goodnight = { mount, stop, page: () => page, scene, colour, pathReader, describe, edit, delay };
})(window);
