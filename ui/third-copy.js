// THIRD COPY's room (docs/THIRD-COPY.md): a copier, with a bar of a track on its glass. Every button is a command of
// ui/os/app/copier.js. What is on the desk is S88App.copier.desk. Drawn by ui/third-copy-art.js.
(function (root) {
'use strict';
const msg = root.S88L10n.t;
const PRESETS = ['best', 'toner', 'drum', 'hurry', 'jam', 'perfect'];
/** @type {Record<string, string>} */
const PRESET_KEY = { best: 'copier-best', toner: 'copier-toner', drum: 'copier-drum', hurry: 'copier-hurry', jam: 'copier-jammed', perfect: 'copier-perfect' };
const GEN_KEY = ['copier-says-0', 'copier-says-1', 'copier-says-2', 'copier-says-3', 'copier-says-4', 'copier-says-5'];
const presetName = k => msg((Object.hasOwn(PRESET_KEY, k) && PRESET_KEY[k]) || 'copier-best');
const SIZES = [71, 100, 141];

/** what the machine says of a sheet */
function says(q, list, how) {
  if (!q) return msg('copier-warming');
  if (q.kind === 'original') return msg('copier-says-0');
  if (q.kind === 'lamp') return msg('copier-says-canon');
  const from = list.find(x => x.id === q.of), by = from ? q.size / from.size : 1;
  if (by > 1.3) return msg('copier-says-big');
  if (by < .8) return msg('copier-says-small');
  if (how && !how.contrast && !how.wear && !how.crooked && !how.dirt && !how.jam) return msg('copier-says-same');
  if (how?.jam) return msg('copier-says-jam');
  if (q.sheet.lines?.length && !from?.sheet.lines?.length) return msg('copier-says-line');
  if (how?.crooked >= 3) return msg('copier-says-crooked');
  return msg(q.gen > 5 ? 'copier-says-many' : GEN_KEY[q.gen] || 'copier-says-many');
}

let page;
function stop() {
  if (!page) return;
  const p = page;
  page = null;
  cancelAnimationFrame(p.frame);
  p.observer.disconnect();
  p.from.stop();
  root.S88App.sheets.leave('copier');
  root.S88Plain.closeMenu();
}

async function mount(el, host) {
  if (page && el.contains(page.box)) return;
  stop();
  const restoring = root.S88App.sheets.enter('copier');
  const { S88: M, S88C: C, S88App: A, S88Plain: P, S88ThirdCopyArt: Art } = root;
  const { amount, source, button, write } = root.S88SheetsPanel, { h } = P;
  const X = A.copier, { desk, store } = X;
  const calm = root.matchMedia('(prefers-reduced-motion: reduce)');
  const now = () => X.find();
  const speech = h('div', { class: 'tc-read', role: 'status', 'aria-atomic': 'true' });
  const say = text => speech.replaceChildren(document.createTextNode(text));

  /** true, a promise, or false with the reason on the machine's display */
  let refused = '', refusedAt = -Infinity;
  function run(id, args = {}, merge = '') {
    if (!C.can(id, args)) {
      refused = C.whyNot(id, args);
      refusedAt = performance.now();
      say(refused);
      return false;
    }
    refused = '';
    return C.exec(id, args, merge ? { merge } : {});
  }

  // ------------------------------------------------------------ the glass
  const canvas = h('canvas', { 'aria-hidden': 'true' });
  const account = h('span', { class: 'tc-read', id: 'tc-account' });
  const glass = h('button', { class: 'tc-glass', type: 'button', 'data-k': 'glass', 'aria-describedby': 'tc-account' }, canvas);
  const pages = new Map();
  const pageOf = q => {
    if (!pages.has(q.id)) pages.set(q.id, Art.sheet(q.dark, 566, 400));
    return pages.get(q.id);
  };
  function toggle() {
    if (X.heard()?.id === desk.on) run('copier.stop');
    else { A.sheets.wake(); run('copier.hear'); }
  }
  // Take the sheet by an edge and turn it. A tap plays it.
  let hold = null;
  const box = () => canvas.getBoundingClientRect();
  glass.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button || !now()) return;
    const b = box(), L = Art.layout(b.width, b.height, now().size);
    const middle = { x: b.left + L.left + L.w / 2, y: b.top + L.bottom - L.h / 2 };
    hold = { id: e.pointerId, x: e.clientX, y: e.clientY, middle, from: Math.atan2(e.clientY - middle.y, e.clientX - middle.x),
      was: store.read(M.song).crooked, moved: false, drag: 'turn' + performance.now() };
    glass.setPointerCapture(e.pointerId);
  });
  glass.addEventListener('pointermove', e => {
    if (hold?.id !== e.pointerId) return;
    if (!hold.moved && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) < 8) return;
    hold.moved = true;
    let by = Math.atan2(e.clientY - hold.middle.y, e.clientX - hold.middle.x) - hold.from;
    by = Math.atan2(Math.sin(by), Math.cos(by)) * 180 / Math.PI;
    run('copier.set', { key: 'crooked', value: Math.round(Math.max(0, Math.min(12, hold.was + by)) * 10) / 10 }, hold.drag);
  });
  const let_go = e => { if (hold?.id === e.pointerId) { const { moved } = hold; hold = null; if (moved) glass.dataset.turned = performance.now(); } };
  for (const n of ['pointerup', 'pointercancel']) glass.addEventListener(n, let_go);
  glass.addEventListener('click', () => {
    if (performance.now() - (glass.dataset.turned || -1e9) < 80) return;
    toggle();
  });

  // ------------------------------------------------------------ the panel
  const count = h('b', { class: 'tc-count' }), line = h('span', { class: 'tc-line' }), from = h('small');
  const display = h('div', { class: 'tc-lcd', 'aria-hidden': 'true' }, count, h('span', null, line, from));
  const copy = h('button', { class: 'tc-go', type: 'button', 'data-k': 'copy', title: msg('copier-copy-help'), async onclick() {
    A.sheets.wake();
    if (await run('copier.copy') !== null) return;
    if (page) { run('copier.hear'); say(describe(now())); }
  } }, h('i', { html: '<svg viewBox="0 0 24 24" width="30" height="30"><path d="M12 3l9 9-9 9-9-9z" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/></svg>' }), h('span', null, msg('copier-copy')));
  const percent = v => msg('copier-percent', { value: Math.round(v) });
  const sizes = h('div', { class: 'tc-sizes', role: 'group', 'aria-label': msg('copier-size') }, SIZES.map(v => {
    const e = h('button', { type: 'button', 'data-k': 'size' + v, title: msg('copier-size-help'), onclick: () => run('copier.set', { key: 'size', value: v }) },
      h('i', { style: { '--z': v / 141 } }), h('span', null, percent(v)));
    e.show = size => e.setAttribute('aria-pressed', String(size === v));
    return e;
  }));
  const lamp = button('lamp', msg('copier-lamp'), async () => {
    A.sheets.wake();
    if (await run('copier.lamp') === null && page) { run('copier.hear'); say(describe(now())); }
  }, { title: msg('copier-lamp-help') });
  const play = button('play', '', toggle);
  const keep = button('keep', msg('copier-keep'), async () => {
    if (await run('copier.keep') !== false) { refused = msg('copier-kept'); refusedAt = performance.now(); say(refused); }
  }, { title: msg('copier-keep-help') });
  const bin = button('bin', P.icon('bin', 18), () => { if (run('copier.bin') !== false) say(msg('copier-thrown')); },
    { 'aria-label': msg('copier-bin'), title: msg('copier-bin-help') });

  const formats = { crooked: v => msg('copier-degrees', { value: Math.round(v * 10) / 10 }), line: v => msg('copier-hz', { value: Math.round(v) }),
    seed: v => String(Math.round(v)) };
  const sliders = Object.fromEntries(['contrast', 'crooked', 'wear', 'dirt', 'jam', 'size', 'jamAt', 'line', 'seed'].map(key =>
    [key, amount({ ns: 'copier', key, store, run, format: formats[key] || percent })]));
  const machines = button('presets', [h('span', null, msg('copier-machines')), P.icon('down', 14)], () => {
    P.menu(machines, PRESETS.map(preset => ({ label: presetName(preset), go() {
      if (run('copier.use', { preset }) !== false) say(presetName(preset));
      machines.focus();
    } })), { label: msg('copier-machines') });
  }, { 'aria-haspopup': 'menu' });
  const place = source({ ns: 'copier',
    now: () => { const q = now(); return q ? { t: q.t, bar: q.bar, name: q.track } : { t: first, bar: 1 }; },
    pick: a => put(a) });
  const flaps = h('div', { class: 'rg-lines one fill tc-flap', id: 'tc-flap' }, ...Object.values(sliders));
  const more = button('more', [h('span', null, msg('copier-more')), P.icon('down', 14)], () => {
    more.setAttribute('aria-expanded', String(flaps.classList.toggle('open')));
    whole.classList.toggle('opened', flaps.classList.contains('open'));
  }, { 'aria-controls': 'tc-flap', 'aria-expanded': 'false' });

  // ------------------------------------------------------------ the tray
  const tray = h('div', { class: 'tc-tray', role: 'group', 'aria-label': msg('copier-tray') });
  const nameOf = q => q.kind === 'original' ? msg('copier-original') : q.kind === 'lamp' ? msg('copier-canon') : msg('copier-gen', { gen: q.gen });
  const describe = q => q ? msg('copier-picture', { name: nameOf(q), size: Math.round(q.size * 100), track: q.track, bar: q.bar,
    says: says(q, desk.list, q.how) }) : msg('copier-empty');
  const slips = new Map();
  function slip(q) {
    const c = h('canvas', { width: 212, height: 150, 'aria-hidden': 'true' });
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(pageOf(q), 0, 0, 212, 150);
    const e = h('button', { type: 'button', class: 'tc-slip', 'data-sheet': q.id, 'aria-label': describe(q), onclick() {
      const on = X.heard();
      run('copier.lay', { sheet: q.id });
      if (on) run('copier.hear');
    } }, c, h('span', null, nameOf(q)));
    e.style.setProperty('--z', Math.min(1.5, Math.max(.6, q.size)));
    e.style.setProperty('--r', ((q.id * 137) % 7 - 3) * .5 + 'deg');
    return e;
  }

  // ------------------------------------------------------------ all of it
  const machine = h('div', { class: 'tc-machine' },
    h('div', { class: 'tc-lid', 'aria-hidden': 'true' }, h('span', null, msg('copier-title'))),
    h('div', { class: 'tc-bed' }, glass));
  const whole = h('section', { class: 'pl tc', 'aria-label': msg('copier-title') }, P.defs(),
    h('div', { class: 'tc-top' }, place, play, keep), machine,
    h('div', { class: 'tc-panel' }, display, h('div', { class: 'tc-keys' }, sizes, copy), h('div', { class: 'tc-row' }, lamp, more, machines), flaps),
    h('div', { class: 'tc-out' }, tray, bin), account, speech);
  el.replaceChildren(whole);

  let paint, width = 0, height = 0, dirty = true;
  const observer = new ResizeObserver(([entry]) => {
    ({ width, height } = entry.contentRect);
    if (!width || !height) return;
    const k = Math.min(2, root.devicePixelRatio || 1);
    canvas.width = Math.round(width * k);
    canvas.height = Math.round(height * k);
    paint = canvas.getContext('2d');
    paint.setTransform(k, 0, 0, k, 0, 0);
    dirty = true;
  });
  observer.observe(glass);

  let first = 0;
  async function put(a) {
    first = a.t;
    if (!M.song.tracks[a.t]) return;
    const on = !!X.heard();
    if (await run('copier.glass', { t: a.t, bar: a.bar }) !== null || !page) return;
    if (on) run('copier.hear');
    say(describe(now()));
  }
  let rev = -1, song, began = 0, wasLit = null;
  function refresh() {
    rev = desk.rev;
    song = M.song;
    const q = now(), size = store.read(M.song).size;
    for (const e of sizes.children) e.show(Math.round(size));
    for (const s of Object.values(sliders)) s.show();
    place.show();
    for (const e of [play, keep, bin, lamp, copy]) e.disabled = !q || !!desk.busy;
    play.disabled = !q;
    const have = new Set(desk.list.map(x => x.id));
    for (const [id, e] of slips) if (!have.has(id)) { e.remove(); slips.delete(id); pages.delete(id); }
    for (const x of desk.list) {
      if (!slips.has(x.id)) { slips.set(x.id, slip(x)); tray.append(slips.get(x.id)); }
      slips.get(x.id).setAttribute('aria-pressed', String(x.id === desk.on));
      slips.get(x.id).classList.toggle('kept', !!x.kept);
    }
    const on = slips.get(desk.on);
    if (on && tray.dataset.on !== String(desk.on)) {
      tray.dataset.on = desk.on;
      tray.scrollTo({ left: on.offsetLeft - tray.clientWidth / 2 + on.clientWidth / 2, behavior: calm.matches ? 'auto' : 'smooth' });
    }
    whole.dataset.busy = desk.busy;
    whole.dataset.sheet = q ? q.gen : '';
    write(account, describe(q));
    write(count, q ? String(q.gen) : '–');
    write(from, q ? msg('copier-from', { track: q.track, bar: q.bar }) + ' · ' + percent(q.size * 100) : '');
    dirty = true;
  }
  function tick(ms) {
    if (!whole.isConnected) { stop(); return; }
    page.frame = requestAnimationFrame(tick);
    if (document.hidden) return;
    if (rev !== desk.rev || song !== M.song) refresh();
    const q = now(), heard = X.heard(), lit = heard?.id === desk.on ? heard.secs / heard.long : null;
    if (desk.busy === 'copy' && !began) began = ms;
    if (desk.busy !== 'copy' && began && (calm.matches || (ms - began) % 1100 > 1020)) { began = 0; dirty = true; }
    const word = desk.busy === 'glass' ? msg('copier-warming') : desk.busy === 'copy' ? msg('copier-copying')
      : ms - refusedAt < 4500 && refused ? refused : desk.error || (q ? q.gen || lit != null ? says(q, desk.list, q.how) : msg('copier-start') : msg('copier-empty'));
    write(line, word);
    if ((lit != null) !== wasLit) {
      wasLit = lit != null;
      play.replaceChildren(msg(wasLit ? 'copier-stop' : 'copier-play'));
      glass.setAttribute('aria-label', msg(wasLit ? 'copier-stop' : 'copier-hear'));
      dirty = true;
    }
    if (!paint || !dirty && lit == null && !began) return;
    dirty = false;
    Art.glass(paint, width, height, { page: q && pageOf(q), size: q?.size, beats: (q?.bars || 1) * 4, turn: store.read(M.song).crooked,
      playing: lit, lamp: !began ? null : calm.matches ? .5 : ((ms - began) % 1100) / 1000 });
  }
  page = { box: whole, observer, from: place, frame: requestAnimationFrame(tick) };
  const visit = page;
  await restoring;
  if (page !== visit) return;
  if (!now() && !desk.busy) {
    const t = Math.max(0, host?.selectedTrack?.() ?? C.ctx().t), found = X.somewhere(M.song, t);
    if (found) put(found);
    else X.test();
  }
}
root.S88ThirdCopy = { mount, stop, says };
})(window);
