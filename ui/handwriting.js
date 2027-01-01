// A Piece of Paper on the Handwriting Canvas (docs/HANDWRITING.md).
// Freehand tactile writing whose physical sound is pencil on paper, chalk on slate, or marker on glass.
// Lives directly on the unified Canvas as a physical sheet you can draw on, erase, duplicate, and arrange.
(function (root) {
'use strict';
const msg = root.S88L10n.t;
const QUIET = 650; // ms after the last lift, before it is taken as finished and plays

let page;
function stop() {
  if (!page) return;
  const old = page;
  page = null;
  old.dispose();
  root.S88Plain.closeMenu();
}

/**
 * opts:
 *   track?: number       specific board track to open (-1 for new)
 *   fresh?: boolean      open as a fresh piece of paper (Pencil on Paper)
 *   onPreview?: fn       callback(transformOrNull) so Canvas composes preview inside its single audition hold
 *   onClose?: fn         callback when user pins paper back onto the canvas
 *   onTrack?: fn         callback(t, source?) where source is the original on duplication
 *   onToast?: fn         callback(msg) to announce status
 */
function mount(el, host, opts = {}) {
  if (page && el.contains(page.box)) return page;
  stop();
  const { S88: M, S88App: A, S88C: C, S88Ops: O, S88Plain: P, S88HandArt: art } = root;
  const { h } = P, hand = A.hand;
  const calm = root.matchMedia('(prefers-reduced-motion: reduce)');
  const write = (node, text) => { if (node.textContent !== text) node.textContent = text; };
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const embed = !!opts.onClose; // mounted as a floating paper sheet over the Canvas

  // -------------------------------------------------------------- which paper
  const chosen = opts.track ?? host?.selectedTrack?.() ?? C.ctx().t;
  let fresh = !!opts.fresh;
  let t = !fresh && hand.boards(M.song).includes(chosen) ? chosen : (!fresh ? hand.boards(M.song)[0] ?? -1 : -1);
  if (t < 0) fresh = true;
  const has = () => t >= 0 && hand.board(M.song, t).slot >= 0;
  const paperName = () => msg(embed ? 'hand-paper' : 'sheet-board-name').toUpperCase();
  /** where a board that is not there yet would go: a track of its own, or the one in hand when the song is full */
  const future = () => ({ ...(M.song.tracks.length >= A.maxTracks() ? { t: Math.max(0, chosen) } : fresh ? { fresh: true } : {}), name: paperName() });
  const args = more => ({ ...(has() ? { t } : future()), ...more });
  /** the board as it is heard: the song's, or the one that is held up for trying */
  function heard() {
    const song = has() ? M.song : M.previewPattern(M.song), all = hand.boards(song);
    const at = has() ? t : all.includes(chosen) && !fresh ? chosen : all[all.length - 1] ?? -1;
    return hand.board(song, at);
  }
  const makePreview = song => {
    const f = future(), c = { ...C.ctx(), s: song };
    const ops = C.get('hand.use').run(c, f) || [];
    let w = ops.reduce((s, op) => O.apply(s, op), song);
    const b = hand.board(w, hand.boards(w).at(-1) ?? -1);
    if (b.slot >= 0 && Object.keys(wanted).length) {
      const p = b.x.p.slice();
      for (const [key, value] of Object.entries(wanted)) p[KNOBS[key]] = Math.round(hand.knobOf(key, value) * 1000) / 1000;
      w = O.apply(w, O.set(['tracks', b.t, 'inserts', b.slot, 'p'], p));
    }
    return w;
  };
  function hold() {
    if (has() || !C.can('hand.use', future())) {
      if (opts.onPreview) opts.onPreview(null);
      else A.audition.hold('hand');
      return;
    }
    if (opts.onPreview) { opts.onPreview(makePreview); return; }
    const pat = M.song.tracks[0].patterns[M.song.tracks[0].cur ?? 0];
    A.audition.hold('hand', { t: 0, p: M.song.tracks[0].cur ?? 0, pat, stays: true, play: makePreview });
  }

  // -------------------------------------------------------------- the hand, straight to the engine
  const KNOBS = Object.fromEntries(hand.KEYS.map((k, i) => [k, i]));
  function feel(values) {
    const b = heard();
    if (b.slot < 0) return;
    const path = ['tracks', b.t, 'inserts', b.slot];
    const sent = Object.entries(values).map(([k, v]) => k === 'on' ? [[...path, 'on'], v] : [[...path, 'p', KNOBS[k]], v]);
    if (values.live || values.onward) M.call?.('handOn', b.t)?.catch?.(() => {}); // (a song opened and not played yet keeps its effects hushed)
    M.call?.('setValues', sent)?.catch?.(() => {});
  }
  let going = false, since = 0, touching = false, erasing = false;
  /** play it round and round while the song is stopped. The song itself never says so */
  function go(on) {
    going = on && has() && hand.board(M.song, t).strokes.length > 0;
    M.flush?.();
    feel({ live: 0, pen: 0, pace: 0, onward: 0 });
    if (going) feel({ onward: 100 });
    since = performance.now() + 40;
    last = null;
    show();
  }

  // -------------------------------------------------------------- default look for a fresh Piece of Paper
  let wanted = embed && !has() ? { tool: 1, board: 1 } : {};

  // -------------------------------------------------------------- the page
  const groundEl = h('canvas', { 'aria-hidden': 'true' });
  const inkEl = h('canvas', { class: 'hw-ink', 'aria-hidden': 'true' });
  const nowEl = h('canvas', { 'aria-hidden': 'true' });
  const stick = h('div', { class: 'hw-stick', hidden: true });
  const line = h('div', { class: 'hw-line' });
  const paperBadge = h('div', {
    class: 'hw-badge', 'data-k': 'paper-badge', 'aria-hidden': 'true',
    style: {
      position: 'absolute', top: '8px', right: '10px', padding: '3px 9px', borderRadius: '6px',
      font: '600 11px/1.3 "Avenir Next", system-ui, sans-serif', pointerEvents: 'none',
      background: 'rgba(18,22,20,.68)', color: '#f3efe2', backdropFilter: 'blur(4px)',
    },
  });
  const hint = h('div', { class: 'hw-hint' }, h('span', null, msg('hand-hint')), h('small', null, msg('hand-hint-more')));
  const speech = h('div', { class: 'hw-read', role: 'status', 'aria-atomic': 'true' });
  const board = h('div', { class: 'hw-board', role: 'application', tabindex: 0,
    'aria-label': msg('hand-paper'), 'aria-description': msg('hand-board-help') },
  groundEl, inkEl, nowEl, hint, paperBadge, line, stick, speech);
  let until = 0;
  const say = text => {
    write(speech, text);
    write(line, text);
    until = performance.now() + 3200;
    opts.onToast?.(text);
  };

  function run(id, more = {}, merge = '') {
    const a = args(more);
    if (!C.can(id, a)) { say(C.whyNot(id, a)); return false; }
    if (C.exec(id, a, merge ? { merge } : {}) === false) { say(C.whyNot(id, a)); return false; }
    return true;
  }
  /** a command that puts up a board, or writes on the one there is: then the page looks at the board that was made */
  function make(id, more, merge) {
    const was = hand.boards(M.song);
    if (!run(id, more, merge)) return false;
    if (!has() || fresh) t = hand.boards(M.song).find(k => !was.includes(k)) ?? hand.boards(M.song)[0];
    fresh = false;
    if (opts.onPreview) opts.onPreview(null);
    else A.audition.hold('hand');
    opts.onTrack?.(t);
    return true;
  }
  const button = (key, label, onclick, more = {}) =>
    h('button', { class: 'pl-b', 'data-k': key, type: 'button', onclick, ...more }, label);
  const opens = (b, label, items) => {
    b.setAttribute('aria-haspopup', 'menu');
    b.addEventListener('click', () => {
      finish();
      P.menu(b, items().map(q => q === '-' ? q : { ...q, go() { q.go(); b.focus(); } }), { label });
    });
    return b;
  };
  const down = () => P.icon('down', 14);
  const nice = n => (n === n.toUpperCase() ? n.charAt(0) + n.slice(1).toLowerCase() : n);

  const which = opens(button('board', [h('span'), down()]), msg('hand-which'), () => hand.boards(M.song).map(k => ({
    label: nice(M.song.tracks[k].name), on: k === t && !fresh, go() { t = k; fresh = false; wanted = {}; hold(); opts.onTrack?.(t); changed(); },
  })).concat({ label: msg('hand-another'), off: !hand.boards(M.song).length || fresh, go: another }));

  const names = {
    paper: () => msg('hand-preset-paper'),
    chalk: () => msg('hand-preset-chalk'), shaker: () => msg('hand-preset-shaker'), tops: () => msg('hand-preset-tops'),
    dotted: () => msg('hand-preset-dotted'), bird: () => msg('hand-preset-bird'),
  };
  const name = id => (names[id] ? names[id]() : id);
  const presets = opens(button('presets', [msg('hand-presets'), down()]), msg('hand-presets'), () => hand.PRESETS.map(id => ({
    label: name(id), go() {
      M.start?.();
      if (make('hand.use', { preset: id })) { go(!A.playing()); say(msg('hand-read-preset', { name: name(id) })); }
    },
  })));
  const send = opens(button('send', [msg('hand-send'), down()]), msg('hand-send'), () => {
    const list = [], able = (id, a) => C.can(id, args(a));
    M.song.tracks.forEach((tr, to) => {
      if (tr.mode === 3) list.push({ label: msg('hand-send-notes', { track: tr.name }), off: !able('hand.notes', { to }),
        go() { if (run('hand.notes', { to })) say(msg('hand-sent-notes', { track: tr.name })); } });
    });
    M.song.tracks.forEach((tr, to) => {
      if (tr.mode > 1 || hand.boards(M.song).includes(to)) return;
      const lane = (label, a) => list.push({ label, off: !able('hand.lane', { to, ...a }),
        go() { if (run('hand.lane', { to, ...a })) say(msg('hand-sent-lane', { track: tr.name })); } });
      lane(msg('hand-send-lane', { track: tr.name }), { what: 'height', dst: 'CUTOFF' });
      lane(msg('hand-send-press', { track: tr.name }), { what: 'press', dst: 'LEVEL' });
    });
    return list;
  });
  function duplicate() {
    finish();
    if (!has()) { say(msg('hand-blank')); return; }
    const was = hand.boards(M.song);
    if (!C.can('hand.duplicate', { t })) { say(C.whyNot('hand.duplicate', { t })); return; }
    if (C.exec('hand.duplicate', { t }) === false) return;
    const next = hand.boards(M.song).find(k => !was.includes(k));
    if (next != null) {
      const source = t;
      t = next;
      fresh = false;
      wanted = {};
      hold();
      opts.onTrack?.(next, source);
      changed();
      say(msg('hand-duplicated', { name: nice(M.song.tracks[next].name) }));
    }
  }
  function another() {
    finish();
    go(false);
    t = -1;
    fresh = true;
    wanted = embed ? { tool: 1, board: 1 } : {};
    hold();
    changed();
    board.focus({ preventScroll: true });
  }

  const TOOLS = [msg('hand-tool-0'), msg('hand-tool-1'), msg('hand-tool-2')];
  const SURFACES = [msg('hand-surface-0'), msg('hand-surface-1'), msg('hand-surface-2')];
  let sets = 0;
  // (each stick comes with the board it was made for. The other boards are under More)
  const tools = h('div', { class: 'hw-tools', role: 'group', 'aria-label': msg('hand-writes') }, TOOLS.map((label, tool) =>
    h('button', { type: 'button', 'data-k': 'tool' + tool, 'aria-pressed': 'false', onclick() {
      erasing = false;
      const merge = 'hand.tool' + ++sets;
      if (set('tool', tool, merge)) set('board', tool, merge);
    } }, h('span', { html: art.stick(tool) }), label)));
  const eraserBtn = button('eraser', [P.icon('erase', 18), h('span', null, msg('hand-erase'))], () => {
    finish();
    erasing = !erasing;
    show();
  }, { 'aria-pressed': 'false', title: msg('hand-rub-tip') });

  /** a setting: on the board there is, or kept for the one that is about to be written on */
  function set(key, value, merge) {
    if (!has()) {
      wanted[key] = value;
      feel({ [key]: hand.knobOf(key, value) });
      changed();
      return true;
    }
    return run('hand.set', { key, value }, merge && 'hand.' + t + merge);
  }
  const now = () => {
    const b = has() ? hand.board(M.song, t) : null;
    return b ? b.set : { ...hand.settings(null), ...wanted };
  };

  const U = root.S88Units, N = v => root.S88L10n.number(v, { maximumFractionDigits: 2 });
  const sliders = {};
  function slider(key, label, about, format, step = 1) {
    const { low, high } = hand.controls[hand.at(key)];
    const s = P.range({ id: key, label, about, format, min: low, max: high, step,
      def: hand.settings(null)[key], set: (v, drag) => { M.start?.(); set(key, v, key + drag); } });
    s.setAttribute('aria-description', about);
    s.title = about;
    s.shows = v => s.sees(v);
    return sliders[key] = s;
  }
  const picks = {};
  function pick(key, label, options, about) {
    const box = h('select', { class: 'pl-pick', 'data-k': key, 'aria-label': label, title: about,
      onchange: () => { set(key, Number(box.value)); go(going); } }, options.map(([v, text]) => h('option', { value: v }, text)));
    box.shows = v => { box.value = v; };
    picks[key] = box;
    return h('label', null, h('b', null, label), box);
  }
  const DOT_NOTES = ['free chatter', '· · 2/beat', '· · · 3/beat', '···· 4/beat', '······ 6/beat', '········ 8/beat'];
  const dotNames = [msg('hand-dots-0'), msg('hand-dots-1'), msg('hand-dots-2'), msg('hand-dots-3'), msg('hand-dots-4'), msg('hand-dots-5')];
  const DOTS = dotNames.map((name,i) => `${name} (${DOT_NOTES[i]})`);
  const angle = slider('angle', msg('hand-angle'), msg('hand-angle-help'), v => U.degrees(v));
  const dotsInfo = h('div', {
    class: 'hw-dots-info', 'data-k': 'dots-info',
    style: { width: '100%', font: '600 12px/1.35 "Avenir Next", system-ui, sans-serif', color: '#ffe0ac', padding: '2px 6px' },
  });
  const extra = h('div', { class: 'rg-lines hw-extra', id: 'hw-extra' },
    pick('board', msg('hand-on'), SURFACES.map((s, i) => [i, s])),
    pick('dots', `${msg('hand-dots')} (>50°)`, DOTS.map((s, i) => [i, s]),
      `${msg('hand-dots-help')} Tilt Angle past 50° to turn continuous strokes into rhythmic staccato dots.`),
    pick('beats', msg('hand-beats'), Array.from({ length: 32 }, (_, i) => [i + 1, msg('hand-beats-value', { beats: i + 1 })])),
    slider('squeal', msg('hand-squeal'), msg('hand-squeal-help'), v => U.percent(v)),
    slider('taps', msg('hand-taps'), msg('hand-taps-help'), v => U.percent(v)),
    slider('weight', msg('hand-weight'), msg('hand-weight-help'), v => U.percent(v)),
    slider('ruler', msg('hand-ruler'), msg('hand-ruler-help'), v => U.percent(v)),
    slider('size', msg('hand-size'), msg('hand-size-help'), v => msg('hand-times', { value: N(v) }), .05),
    slider('level', msg('hand-level'), msg('hand-level-help'), v => U.db(v)),
    dotsInfo);

  const more = button('more', msg('hand-more'), () => {
    more.setAttribute('aria-expanded', String(extra.classList.toggle('open')));
  }, { 'aria-controls': 'hw-extra', 'aria-expanded': 'false' });
  const again = button('play', '', () => {
    M.start?.();
    finish();
    if (going) go(false);
    else if (has() && hand.board(M.song, t).strokes.length) go(true);
    else say(msg('hand-blank'));
  });
  const dupBtn = button('duplicate', [P.icon('copy', 18), h('span', { class: 'full' }, msg('hand-duplicate'))], duplicate, { 'aria-label': msg('hand-duplicate'), title: msg('hand-duplicate-tip') });
  const wipe = button('wipe', msg('hand-clean'), () => {
    drop();
    if (!has() || !hand.board(M.song, t).strokes.length) { say(msg('hand-blank')); return; }
    if (run('hand.wipe')) { go(false); say(msg('hand-read-wiped')); }
  }, { title: msg('hand-wipe-tip') });
  const closeBtn = embed ? button('close-paper', [P.icon('close', 16)], () => { finish(); opts.onClose(); }, { 'aria-label': msg('hand-back-canvas'), title: msg('hand-back-canvas') }) : null;
  const bar = h('div', { class: 'hw-bar' }, which, dupBtn, presets, send, closeBtn);
  const tray = h('div', { class: 'hw-tray' }, tools, eraserBtn, angle, again, wipe, more, extra);
  const box = h('section', { class: 'pl hw' + (embed ? ' hs-paper-card' : '') }, P.defs(), bar, board, tray);
  el.replaceChildren(box);

  // -------------------------------------------------------------- what is written, drawn
  let width = 0, height = 0, dpr = 1, view = { k: 1, x: 0 }, on = null, long = 1;
  const pending = [];
  const shown = () => (has() ? hand.board(M.song, t).strokes : []);
  function fit() {
    let low = 0;
    for (const q of shown()) for (let i = 1; i < q.length; i += 4) low = Math.max(low, q[i]);
    const k = Math.min(width / hand.WIDE, low ? (height - 34) / low : Infinity);
    view = { k, x: (width - k * hand.WIDE) / 2 };
  }
  const X = x => view.x + x * view.k, Y = y => y * view.k;
  let penInk, penNow;
  function trace(pen, strokes, a, b) {
    const { rows, long } = hand.timeline(strokes), step = 5;
    for (const { q, from, to } of rows) {
      if (to / long < a || from / long > b) continue;
      const lo = Math.max(from, a * long), hi = Math.min(to, b * long);
      let was = null;
      for (let ms = lo; ; ms = Math.min(hi, ms + step)) {
        const s = hand.sample(q, ms - from), touches = on[Math.floor(clamp(ms / long, 0, .99999) * on.length)];
        if (touches) {
          if (was) pen.line(X(was.x), Y(was.y), X(s.x), Y(s.y), s.press);
          else if (touches === 2 || ms === from) pen.dab(X(s.x), Y(s.y), s.press);
          was = s;
        } else was = null;
        if (ms >= hi) break;
      }
    }
  }
  function touches(b) {
    const out = new Uint8Array(4096), { on: list } = hand.marks(b.prog.tables[0], b.set, b.set.beats);
    for (const { a, b: end } of list) {
      const i = Math.floor((a - Math.floor(a)) * out.length), n = Math.max(1, Math.ceil((end - a) * out.length));
      for (let k = 0; k < n; k++) out[(i + k) % out.length] = Math.max(out[(i + k) % out.length], k < 3 ? 2 : 1);
    }
    return out;
  }
  let look = '';
  function draw() {
    if (!width || !height) return;
    const set = now(), strokes = shown();
    fit();
    const key = [set.board, set.beats, width, height, dpr].join();
    if (key !== look) {
      art.ground(groundEl, width, height, dpr, set.board);
      look = key;
      const gg = groundEl.getContext('2d');
      const nBeats = clamp(set.beats || 4, 1, 32);
      gg.save();
      gg.setTransform(dpr, 0, 0, dpr, 0, 0);
      gg.strokeStyle = set.board === 1 ? 'rgba(44,47,54,.14)' : 'rgba(241,238,226,.14)';
      gg.fillStyle = set.board === 1 ? 'rgba(44,47,54,.45)' : 'rgba(241,238,226,.45)';
      gg.font = '600 10px "Avenir Next", system-ui, sans-serif';
      gg.lineWidth = 1;
      for (let bi = 0; bi < nBeats; ++bi) {
        const bx = Math.round(X(bi / nBeats * hand.WIDE)) + 0.5;
        gg.beginPath(); gg.moveTo(bx, 0); gg.lineTo(bx, height); gg.stroke();
        if (nBeats <= 16 || bi % 2 === 0) gg.fillText(String(bi + 1), bx + 4, 13);
      }
      gg.restore();
    }
    for (const c of [inkEl, nowEl]) { c.width = Math.round(width * dpr); c.height = Math.round(height * dpr); }
    const how = { tool: set.tool, board: set.board, dpr, width };
    penInk = art.pen(inkEl.getContext('2d'), how);
    penNow = art.pen(nowEl.getContext('2d'), how);
    last = null;
    if (strokes.length) {
      const b = hand.board(M.song, t);
      on = touches(b);
      long = hand.timeline(strokes).long;
      trace(penInk, strokes, 0, 1);
    }
  }
  let held = '';
  function lean(x, y, up = 0) {
    const set = now(), key = set.tool + '/' + Math.round(set.angle);
    if (key !== held) {
      held = key;
      stick.innerHTML = art.stick(set.tool);
      stick.firstChild.style.transform = `rotate(${-8 - set.angle * .82}deg)`;
    }
    stick.hidden = false;
    stick.style.transform = `translate(${x}px,${y - up}px)`;
  }

  /** everything that says how things are, and nothing that moves */
  function show() {
    const set = now(), strokes = shown(), track = has() ? nice(M.song.tracks[t].name) : msg('hand-paper');
    box.dataset.surface = set.board;
    box.dataset.track = has() ? t : '';
    box.dataset.strokes = strokes.length;
    box.dataset.going = !touching && !pending.length && strokes.length > 0 && (going || A.playing());
    box.dataset.erasing = String(erasing);
    write(which.firstChild, track);
    [...tools.children].forEach((b, i) => b.setAttribute('aria-pressed', String(!erasing && i === set.tool)));
    eraserBtn.setAttribute('aria-pressed', String(erasing));
    for (const [k, s] of Object.entries({ ...sliders, ...picks })) s.shows(set[k]);
    write(again, going ? msg('hand-rest') : msg('hand-play'));
    dupBtn.disabled = !has() || !C.can('hand.duplicate', { t });
    hint.hidden = strokes.length > 0 || pending.length > 0 || touching;
    const skipOn = set.angle > 50;
    const dotLabel = DOTS[set.dots] || DOTS[0];
    write(dotsInfo, skipOn
      ? `Dots active (${Math.round(set.angle)}° > 50°): skipping at ${dotLabel}`
      : `Smooth stroke (${Math.round(set.angle)}°) — raise Angle > 50° for ${dotLabel}`);
    paperBadge.style.background = set.board === 1 ? 'rgba(255,252,243,.88)' : 'rgba(18,22,20,.72)';
    paperBadge.style.color = set.board === 1 ? '#2c2f36' : '#f3efe2';
    write(paperBadge, `${TOOLS[set.tool] || TOOLS[0]} on ${SURFACES[set.board] || SURFACES[0]} · ${msg('hand-beats-value', { beats: set.beats })}${skipOn ? ' · Dots: ' + dotNames[set.dots] : ''}`);
    board.setAttribute('aria-label', msg('hand-board', { strokes: strokes.length, beats: set.beats }));
    send.disabled = !strokes.length;
  }
  function changed() { draw(); show(); }

  // -------------------------------------------------------------- the hand at the paper
  let stroke = null, pointer = null, timer = 0, hop = 0, landed = false, live = null, began = 0, rubPath = null;
  const clock = () => Math.round(performance.now() - began);
  function pressOf(e, speed) {
    if (e?.pointerType === 'pen' && e.pressure > 0) return clamp(Math.round(e.pressure * 100), 4, 100);
    const flat = e?.pointerType === 'touch' && e.width > 1 ? clamp((e.width - 18) / 40, 0, 1) : .3;
    return Math.round(58 + 30 * flat - 26 * speed / (speed + 45));
  }
  const spot = e => {
    const r = board.getBoundingClientRect();
    return [clamp(Math.round((e.clientX - r.left - view.x) / view.k), 0, hand.WIDE),
      clamp(Math.round((e.clientY - r.top) / view.k), 0, hand.HIGH)];
  };
  function drawRubCursor(x, y) {
    const g = nowEl.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, width, height);
    g.strokeStyle = now().board === 1 ? '#2c2f36' : '#f4f1e6';
    g.lineWidth = 1.6;
    g.beginPath(); g.arc(X(x), Y(y), Math.max(12, 44 * view.k), 0, Math.PI * 2); g.stroke();
  }
  function press(x, y, e) {
    M.start?.();
    clearTimeout(timer);
    if (erasing || (e?.pointerType === 'pen' && (e.button === 5 || (e.buttons & 32)))) {
      rubPath = [[x, y]];
      drawRubCursor(x, y);
      return;
    }
    const first = !pending.length;
    if (first) {
      const old = shown(), end = old.length ? old[old.length - 1].at(-1) : 0;
      began = performance.now() - (old.length ? end + hand.PAUSE : 0);
      nowEl.getContext('2d').clearRect(0, 0, width, height);
      penNow = art.pen(nowEl.getContext('2d'), { tool: now().tool, board: now().board, dpr, width });
      if (heard().slot < 0) hold();
      if (!has()) M.flush?.();
    }
    const p = pressOf(e, 0), at = clock();
    touching = true;
    stroke = [x, y, p, at];
    live = { x, y, at, speed: 0 };
    hop = 0;
    landed = true;
    penNow.dab(X(x), Y(y), p + 15);
    feel({ on: 1, live: 100, onward: 0, pen: p, pace: 0, place: x / hand.WIDE * 100 });
    if (!calm.matches || pointer == null) lean(X(x), Y(y));
    show();
  }
  function drag(x, y, e) {
    if (rubPath) {
      rubPath.push([x, y]);
      drawRubCursor(x, y);
      return;
    }
    if (!stroke) return;
    const at = clock(), ms = at - live.at, d = Math.hypot(x - live.x, y - live.y);
    if (ms < 1 || (d < 1 && ms < 30)) return;
    const speed = d * hand.CM / ms * 1000, set = now(), f = 1 - Math.exp(-ms / 22);
    live.speed += (speed - live.speed) * f;
    const p = Math.round(stroke[stroke.length - 2] + (pressOf(e, live.speed) - stroke[stroke.length - 2]) * f);
    const steep = clamp((set.angle - 50) / 30, 0, 1), many = [0, 2, 3, 4, 6, 8][set.dots];
    const heavy = clamp(p / 100 * set.weight / 100, 0, 1.5);
    const bits = Math.max(1, Math.ceil(d / 6)), stride = .8 + 1.2 * heavy + .8 * steep;
    for (let i = 1; i <= bits; i++) {
      hop = (hop + (many ? M.song.bpm / 60 * many * ms / 1000 : d * hand.CM / stride) / bits) % 1;
      const lands = steep <= 0 || (hop < 1 - .62 * steep && live.speed > 1.5);
      const to = k => live[k] + ({ x, y }[k] - live[k]) * i / bits, from = k => live[k] + ({ x, y }[k] - live[k]) * (i - 1) / bits;
      if (lands && landed) penNow.line(X(from('x')), Y(from('y')), X(to('x')), Y(to('y')), p);
      else if (lands) penNow.dab(X(to('x')), Y(to('y')), p);
      landed = lands;
    }
    if (stroke.length < 4 * 1500) stroke.push(x, y, p, at);
    Object.assign(live, { x, y, at });
    lean(X(x), Y(y), landed ? 0 : 5);
    feel({ pen: p, pace: hand.knobOf('pace', Math.min(200, live.speed)), place: x / hand.WIDE * 100 });
  }
  function lift() {
    if (rubPath) {
      const path = rubPath; rubPath = null; pointer = null;
      nowEl.getContext('2d').clearRect(0, 0, width, height);
      if (has() && hand.board(M.song, t).strokes.length) {
        const before = hand.board(M.song, t).strokes.length;
        if (run('hand.rub', { path, radius: 48 })) {
          const after = hand.board(M.song, t).strokes.length;
          if (after < before) say(msg('hand-rubbed', { count: before - after }));
          if (!after) go(false);
        }
      }
      changed();
      return;
    }
    if (!stroke) return;
    const at = Math.max(clock(), stroke[3] + 12);
    if (stroke.length === 4) stroke.push(stroke[0], stroke[1], stroke[2], Math.min(at, stroke[3] + 40));
    pending.push(stroke);
    stroke = null;
    pointer = null;
    feel({ pen: 0, pace: 0 });
    timer = setTimeout(finish, QUIET);
  }
  function finish() {
    clearTimeout(timer);
    if (stroke) lift();
    clearTimeout(timer);
    if (!pending.length) return;
    const strokes = pending.splice(0), kept = wanted, merge = 'hand.write' + ++sets;
    touching = false;
    if (make('hand.write', { strokes }, merge)) {
      wanted = {};
      for (const [key, value] of Object.entries(kept)) run('hand.set', { key, value }, merge);
      say(now().angle > 60 && !has.told ? (has.told = true, msg('hand-read-dots')) : msg('hand-read-wrote', { beats: now().beats }));
    }
    draw();
    go(!A.playing());
  }
  function cancelStroke() {
    // Earlier strokes may still be waiting for the quiet timer.
    stroke = pointer = rubPath = null;
    touching = false;
    feel({ live: 0, pen: 0 });
    if (pending.length) finish();
    changed();
  }
  function drop() {
    clearTimeout(timer);
    pending.length = 0;
    stroke = pointer = rubPath = null;
    touching = false;
    feel({ live: 0, pen: 0 });
  }
  board.addEventListener('pointerdown', e => {
    const isPenErase = e.pointerType === 'pen' && (e.button === 5 || (e.buttons & 32));
    if (!e.isPrimary || (e.button && !isPenErase) || stroke || rubPath) return;
    e.preventDefault();
    root.S88Plain.closeMenu();
    if (extra.classList.contains('open')) more.click();
    board.focus({ preventScroll: true });
    pointer = e.pointerId;
    art.followPointer(board, e, movePointer, ev => {
      if (pointer !== ev.pointerId) return;
      if (ev.type === 'pointerup') return lift();
      cancelStroke();
    });
    press(...spot(e), e);
  });
  board.addEventListener('pointermove', e => {
    if (pointer !== e.pointerId && erasing && e.pointerType !== 'touch') drawRubCursor(...spot(e));
  });
  function movePointer(e) {
    if (pointer !== e.pointerId) return;
    const all = e.getCoalescedEvents?.() ?? [];
    for (const q of all.length ? [all[all.length - 1]] : [e]) drag(...spot(q), q);
  }
  board.addEventListener('pointerleave', () => {
    if (erasing && !rubPath) nowEl.getContext('2d').clearRect(0, 0, width, height);
  });

  // by keyboard: the arrows drag the stick at an even speed, Space taps, Cmd+D duplicates, Escape pins back
  const keys = new Set(), WAY = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const cursor = [160, 240];
  let beat = 0;
  function crawl() {
    const [dx, dy] = [...keys].reduce((s, k) => [s[0] + WAY[k][0], s[1] + WAY[k][1]], [0, 0]);
    cursor[0] = clamp(Math.round(cursor[0] + dx * 8), 0, hand.WIDE);
    cursor[1] = clamp(Math.round(cursor[1] + dy * 8), 0, Math.min(hand.HIGH, Math.floor(height / view.k)));
    drag(cursor[0], cursor[1]);
  }
  box.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') { e.preventDefault(); e.stopPropagation(); duplicate(); return; }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault(); e.stopPropagation();
      C.exec(e.shiftKey ? 'edit.redo' : 'edit.undo');
      return;
    }
    if (e.key === 'Escape' && embed) { e.preventDefault(); e.stopPropagation(); finish(); opts.onClose(); return; }
  });
  board.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key.toLowerCase() === 'e') { erasing = !erasing; show(); e.preventDefault(); e.stopPropagation(); return; }
    if (e.key === ' ' && !e.repeat && !stroke) {
      press(cursor[0], cursor[1]);
      lift();
      cursor[0] = (cursor[0] + 40) % hand.WIDE;
    } else if (Object.hasOwn(WAY, e.key) && !keys.has(e.key)) {
      keys.add(e.key);
      if (!stroke) press(cursor[0], cursor[1]);
      if (!beat) beat = setInterval(crawl, 16);
    } else if (e.key !== ' ' && !Object.hasOwn(WAY, e.key)) return;
    e.preventDefault();
    e.stopPropagation();
  });
  function letGo(e) {
    if (e && !keys.delete(e.key)) return;
    if (!e) keys.clear();
    if (keys.size || !beat) return;
    clearInterval(beat);
    beat = 0;
    lift();
  }
  board.addEventListener('keyup', letGo);
  board.addEventListener('blur', () => letGo());

  // -------------------------------------------------------------- it writes it again
  let last = null, playing = false;
  function turn(ms) {
    const beats = now().beats;
    if (A.playing()) return M.heardSteps() / 4 / beats % 1;
    return going ? Math.max(0, ms - since) * M.song.bpm / 60000 / beats % 1 : null;
  }
  function tick(ms) {
    if (!box.isConnected) { stop(); return; }
    page.frame = requestAnimationFrame(tick);
    if (document.hidden) return;
    if (playing !== !!A.playing()) {
      playing = !!A.playing();
      if (!playing && going) go(true);
      show();
    }
    if (ms > until && line.textContent) write(line, '');
    if (touching || pending.length || erasing) return;
    const strokes = shown(), u = strokes.length && !hand.board(M.song, t).x.on ? null : turn(ms);
    if (!strokes.length || u == null || !penNow) {
      if (last != null) { nowEl.getContext('2d').clearRect(0, 0, width, height); last = null; }
      stick.hidden = true;
      return;
    }
    const b = hand.board(M.song, t), tab = b.prog.tables[0], n = tab.data.length / 4;
    const x = clamp(u + tab.data[3 * n + Math.floor(u * n)] * .0001 * b.set.ruler / 100, 0, 1);
    if (last == null || x < last - .02) { nowEl.getContext('2d').clearRect(0, 0, width, height); last = 0; }
    if (x > last) { trace(penNow, strokes, last, x); last = x; }
    if (calm.matches) { stick.hidden = true; return; }
    const at = hand.handAt(strokes, u, tab, b.set.ruler);
    if (at) lean(X(at.x), Y(at.y), on[Math.floor(x * on.length) % on.length] ? 0 : 6);
    else {
      const { rows, long } = hand.timeline(strokes), here = x * long;
      const j = rows.findIndex(r => r.from > here), next = rows[j < 0 ? 0 : j], prev = rows[j < 0 ? rows.length - 1 : Math.max(0, j - 1)];
      const from = j === 0 ? 0 : prev.to, f = clamp((here - from) / Math.max(1, (j < 0 ? long : next.from) - from), 0, 1);
      const p = prev.q.slice(-4), e = f * f * (3 - 2 * f);
      lean(X(p[0] + (next.q[0] - p[0]) * e), Y(p[1] + (next.q[1] - p[1]) * e), 26 * Math.sin(f * Math.PI));
    }
  }
  const observer = new ResizeObserver(([entry]) => {
    ({ width, height } = entry.contentRect);
    dpr = Math.min(2, root.devicePixelRatio || 1);
    draw();
  });
  observer.observe(board);
  function listen(why, ops) {
    if (why === 'load' || ops?.some(op => !op.path.length)) { t = hand.boards(M.song)[0] ?? -1; fresh = t < 0; drop(); }
    if (t >= 0 && !has()) { t = hand.boards(M.song)[0] ?? -1; if (t < 0) fresh = true; hold(); }
    changed();
    if (going) setTimeout(() => { if (page && going && !touching && !A.playing()) { M.flush?.(); feel({ onward: 100 }); } }, 0);
  }
  root.S88Doc.listeners.push(listen);
  const hidden = () => { if (document.hidden) { cancelStroke(); go(false); } };
  document.addEventListener('visibilitychange', hidden);
  function dispose() {
    cancelAnimationFrame(old.frame);
    if (stroke || pending.length) finish();
    feel({ onward: 0, live: 0, pen: 0, pace: 0 });
    if (opts.onPreview) opts.onPreview(null);
    else A.audition.hold('hand');
    M.flush?.();
    clearTimeout(timer);
    clearInterval(beat);
    observer.disconnect();
    document.removeEventListener('visibilitychange', hidden);
    const list = root.S88Doc.listeners, i = list.indexOf(listen);
    if (i >= 0) list.splice(i, 1);
  }
  const old = page = { box, dispose, retarget(next) { if (next < 0) drop(); t = next; }, frame: 0 };
  hold();
  show();
  if (embed) board.focus({ preventScroll: true });
  page.frame = requestAnimationFrame(tick);
  return old;
}

root.S88HandPaper = { mount, stop };
root.S88HandBoard = { mount, stop };
})(window);
