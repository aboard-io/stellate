// ADVANCE NOTICE's room (docs/ADVANCE-NOTICE.md): a yard, a drummer, and a shadow to drag by its far end. Every button is a
// command of ui/os/app/notice.js. What is tried is S88App.notice.wall. Drawn by ui/advance-notice-art.js.
(function (root) {
'use strict';
const msg = root.S88L10n.t;
/** @type {Record<string, string>} */
const PRESET_IDS = { best: 'notice-best', breath: 'notice-breath', draught: 'notice-draught', puddle: 'notice-puddle', rumour: 'notice-rumour' };
/** @type {Record<string, string>} */
const HEARD_IDS = { both: 'notice-both', shadow: 'notice-shadow', dry: 'notice-dry' };
const PRESETS = Object.keys(PRESET_IDS);
const HEARD = Object.keys(HEARD_IDS);

let page;
function stop() {
  if (!page) return;
  const p = page;
  page = null;
  cancelAnimationFrame(p.frame);
  p.observer.disconnect();
  p.from.stop();
  root.S88App.sheets.leave('notice');
  root.S88Plain.closeMenu();
}

async function mount(el, host) {
  if (page && el.contains(page.box)) return;
  stop();
  const restoring = root.S88App.sheets.enter('notice');
  const { S88: M, S88C: C, S88App: A, S88Plain: P, S88AdvanceNoticeArt: Art } = root;
  const { amount, source, button, write } = root.S88SheetsPanel, { h } = P;
  const X = A.notice, { wall, store } = X;
  const calm = root.matchMedia('(prefers-reduced-motion: reduce)');
  const speech = h('div', { class: 'an-read', role: 'status', 'aria-atomic': 'true' });
  const say = text => speech.replaceChildren(document.createTextNode(text));
  let told = '', toldAt = -Infinity;
  const tell = text => { told = text; toldAt = performance.now(); say(text); };
  function run(id, args = {}, merge = '') {
    if (!C.can(id, args)) { tell(C.whyNot(id, args)); return false; }
    return C.exec(id, args, merge ? { merge } : {});
  }
  const beats = v => msg('notice-beats', { value: v >= 1 || v % .125 ? Math.round(v * 100) / 100 : v });
  const early = () => store.read(M.song).early;

  // ------------------------------------------------------------ the yard
  const canvas = h('canvas', { 'aria-hidden': 'true' });
  const account = h('span', { class: 'an-read', id: 'an-account' });
  const yard = h('div', { class: 'an-yard', role: 'slider', tabindex: 0, 'data-k': 'yard', 'aria-label': msg('notice-handle'),
    'aria-valuemin': 1 / 16, 'aria-valuemax': 4, 'aria-description': msg('notice-drag'), 'aria-describedby': 'an-account' }, canvas);
  let hold = null, width = 0, height = 0, paint, dirty = true, scene = null, drags = 0;
  const near = v => Math.max(1 / 16, Math.min(4, Math.round(v * 16) / 16));
  const span = () => Art.layout(width, height, scene.beats);
  yard.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button || !scene) return;
    e.preventDefault();
    yard.focus({ preventScroll: true });
    A.sheets.wake();
    hold = { id: e.pointerId, x: e.clientX, was: early(), key: 'drag' + ++drags };
    yard.setPointerCapture(e.pointerId);
    dirty = true;
  });
  yard.addEventListener('pointermove', e => {
    if (hold?.id !== e.pointerId) return;
    const L = span(), by = (hold.x - e.clientX) * scene.beats / L.span;
    run('notice.set', { key: 'early', value: near(hold.was + by) }, 'notice.early' + hold.key);
  });
  function release(e) {
    if (hold?.id !== e.pointerId) return;
    hold = null;
    dirty = true;
    // (let go of, it is heard: that is what it was dragged for)
    if (e.type === 'pointerup' && !X.sounding() && wall.on) X.cast().then(() => { if (page && !X.sounding()) run('notice.hear'); });
  }
  for (const n of ['pointerup', 'pointercancel']) yard.addEventListener(n, release);
  yard.addEventListener('keydown', e => {
    const by = { ArrowLeft: 1, ArrowUp: 1, ArrowRight: -1, ArrowDown: -1, PageUp: 8, PageDown: -8, Home: -99, End: 99 }[e.key];
    if (!by) return;
    e.preventDefault();
    e.stopPropagation();
    run('notice.set', { key: 'early', value: near(early() + by / 16) }, 'notice.earlykey');
  });

  // ------------------------------------------------------------ the buttons
  const play = button('play', '', () => {
    if (X.sounding()) run('notice.stop');
    else { A.sheets.wake(); run('notice.hear'); }
  });
  const heard = h('div', { class: 'an-heard', role: 'group', 'aria-label': msg('notice-hear') }, HEARD.map(what => {
    const e = button('hear-' + what, msg(HEARD_IDS[what] || 'notice-both'), () => { A.sheets.wake(); run('notice.hear', { what }); });
    e.show = () => e.setAttribute('aria-pressed', String(wall.heard === what));
    return e;
  }));
  const percent = v => root.S88Units.percent(Math.round(v));
  const sliders = Object.fromEntries(Object.keys(X.table).map(key => [key, amount({ ns: 'notice', key, store, run, format: key === 'early' ? beats : percent })]));
  const presets = button('presets', [h('span', null, msg('notice-presets')), P.icon('down', 14)], () => {
    P.menu(presets, PRESETS.map(preset => ({ label: msg(PRESET_IDS[preset] || 'notice-best'), go() {
      if (run('notice.use', { preset }) !== false) say(msg(PRESET_IDS[preset] || 'notice-best'));
      presets.focus();
    } })), { label: msg('notice-presets') });
  }, { 'aria-haspopup': 'menu' });
  const drums = () => wall.on && wall.on.t >= 0 ? wall.on.t : first;
  /** the part of the song that the bar is in, as bars from 1: { from, to } */
  function part(bar) {
    let from = 1;
    for (const q of M.song.sections || []) for (let k = 0; k < (q.repeat || 1); ++k) {
      const to = from + (q.bars || 1) - 1;
      if (bar <= to) return { from, to };
      from = to + 1;
    }
    return { from: 1, to: A.sheets.total(M.song) };
  }
  let printing = '';
  async function printed(bars) {
    printing = msg('notice-printing', { from: bars.from, to: bars.to });
    say(printing);
    const r = await run('notice.print', { t: drums(), ...bars });
    printing = '';
    if (r !== false) tell(msg('notice-printed'));
    else if (wall.error) tell(wall.error);
  }
  // (a whole song takes as long as it takes to play it through at speed, so the part comes first)
  const print = button('print', msg('notice-print'), () => {
    const here = part(wall.on.bar), all = { from: 1, to: A.sheets.total(M.song) };
    const row = (label, bars) => ({ label, go: () => printed(bars) });
    P.menu(print, [here.to - here.from < all.to - 1 && row(msg('notice-this-part'), here), row(msg('notice-whole-song'), all)], { label: msg('notice-print') });
  }, { title: msg('notice-print-help'), 'aria-haspopup': 'menu' });
  print.classList.add('an-print');
  const live = X.known() && button('live', msg('notice-live'), () => { if (run('notice.live', { t: drums() }) !== false) tell(msg('notice-live-help')); }, { title: msg('notice-live-help') });
  let first = 0;
  const place = source({ ns: 'notice', now: () => wall.on ? { t: wall.on.t, bar: wall.on.bar, name: msg('notice-rimshot') } : { t: first, bar: 1 }, pick: a => put(a) });
  const line = h('p', { class: 'an-line', 'aria-hidden': 'true' });
  const box = h('section', { class: 'pl an', 'aria-label': msg('notice-title') }, P.defs(),
    h('div', { class: 'an-top' }, place, presets, play), h('div', { class: 'an-frame' }, yard, line), heard,
    h('div', { class: 'rg-lines an-set' }, Object.values(sliders)), h('div', { class: 'an-end' }, print, live), account, speech);
  el.replaceChildren(box);

  const observer = new ResizeObserver(([entry]) => {
    ({ width, height } = entry.contentRect);
    if (!width || !height) return;
    const k = Math.min(2, root.devicePixelRatio || 1);
    canvas.width = Math.round(width * k);
    canvas.height = Math.round(height * k);
    paint = canvas.getContext('2d');
    paint.setTransform(k, 0, 0, k, 0, 0);
    drawn = null;
  });
  observer.observe(yard);
  async function put(a) {
    first = a.t;
    const on = !!X.sounding();
    if (await run('notice.listen', a) !== null || !page) { if (wall.error) tell(wall.error); return; }
    if (on) run('notice.hear');
    say(account.textContent);
  }

  let drawn = null, song = null, playing = null;
  function refresh() {
    drawn = wall.rev;
    song = M.song;
    const q = wall.on;
    place.show();
    for (const s of Object.values(sliders)) s.show();
    for (const e of heard.children) e.show();
    for (const e of [play, print, ...heard.children]) e.disabled = !q || wall.busy === 'print' || wall.busy === 'listen';
    print.disabled ||= q.t < 0;
    box.dataset.busy = wall.busy;
    yard.setAttribute('aria-valuenow', early());
    yard.setAttribute('aria-valuetext', beats(early()));
    if (!q || !width) { scene = null; dirty = true; return; }
    const n = q.sheet.left.length, all = q.bars * 4, cols = Math.max(120, Math.round(width));
    if (scene?.of !== q || scene.cols !== cols) scene = { of: q, cols, beats: all, dry: Art.outline(q.sheet, cols) };
    if (scene.from !== wall.wet) {
      scene.from = wall.wet;
      scene.wet = wall.wet && Art.outline(wall.wet, cols);
      scene.hits = (wall.wet?.hits ?? []).map(x => ({ at: x.at, loud: x.loud, beat: x.at / n * all, long: x.long / n * all }));
      scene.main = Art.main(scene.hits);
    }
    write(account, msg('notice-account', { hits: scene.hits.length, early: beats(early()) }));
    dirty = true;
  }
  /** the shadow is wanted longer than the hit before it lets it be */
  const room = () => { const h = scene?.hits, k = scene?.main; return k > 0 ? h[k].beat - h[k - 1].beat : Infinity; };
  const stopped = () => room() < early() - .03;
  /** what the drummer says, or somebody who knows him */
  function words(ms, hit, shade) {
    if (ms - toldAt < 5000 && told) return told;
    if (wall.busy) return printing || msg('notice-waiting');
    if (wall.error) return wall.error;
    if (!scene) return '';
    const how = store.read(M.song);
    if (!scene.hits?.length) return msg('notice-says-quiet');
    if (!how.damage || !how.level) return msg('notice-says-none');
    if (stopped() && (hold || !X.sounding())) return msg('notice-says-stopped');
    if (!X.sounding()) return msg('notice-drag');
    if (wall.heard === 'shadow') return msg('notice-says-alone');
    return hit > .4 ? msg('notice-says-hit') : shade > .12 && wall.heard === 'both' ? msg('notice-says-shadow') : null;
  }
  let hit = 0, shade = 0, lineAt = 0;
  function tick(ms) {
    if (!box.isConnected) { stop(); return; }
    page.frame = requestAnimationFrame(tick);
    if (document.hidden) return;
    if (drawn !== wall.rev || song !== M.song) refresh();
    const now = X.sounding(), on = !!now;
    if (on !== playing) {
      playing = on;
      play.replaceChildren(msg(on ? 'notice-stop' : 'sheets-play'));
      dirty = true;
    }
    const at = now && scene ? now.secs / now.long * scene.beats : null;
    if (at != null && scene.hits) {
      const c = Math.min(scene.cols - 1, Math.floor(at / scene.beats * scene.cols)), most = l => l ? Math.max(l[c], l[Math.max(0, c - 1)]) : 0;
      // He hits when it is hit; his shadow, as loudly as the shadow is.
      const struck = scene.hits.some(q => at >= q.beat && at - q.beat < .16);
      hit = struck && wall.heard !== 'shadow' ? 1 : hit * .8;
      const own = scene.hits.find(q => at < q.beat && at >= q.beat - q.long);
      const into = own ? (at - own.beat + own.long) / own.long : 0;
      shade = Math.max(own ? Math.min(1, into * into * .75 + most(scene.wet)) : 0, struck ? 1 : 0, shade * .8);
    } else hit = shade = 0;
    const text = words(ms, hit, shade);
    if (text != null && (ms - lineAt > 420 || !on) && line.textContent !== text) { write(line, text); lineAt = ms; }
    if (!paint || !dirty && at == null) return;
    dirty = false;
    if (!scene?.hits) { Art.draw(paint, width, height, { beats: 4, hits: [], main: -1, early: early(), at: null }); return; }
    Art.draw(paint, width, height, { ...scene, early: early(), at, hit: calm.matches ? 0 : hit, shade: calm.matches ? 0 : shade,
      heard: wall.heard, held: !!hold, label: beats(Math.min(room(), early())),
      hits: scene.hits.map((q, k) => k === scene.main && q.long ? { ...q, long: Math.min(room(), early()) } : q) });
  }
  page = { box, observer, from: place, frame: requestAnimationFrame(tick) };
  const visit = page;
  await restoring;
  if (page !== visit) return;
  if (!wall.on && !wall.busy) {
    const t = Math.max(0, host?.selectedTrack?.() ?? C.ctx().t), found = X.struck(M.song, t);
    if (found) put(found);
    else X.rimshot();
  }
}
root.S88AdvanceNotice = { mount, stop };
})(window);
