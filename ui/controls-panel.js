// THE CONTROLS PANEL (docs/CONTROLS.md): a control surface in the browser, to try the menu tree without a device. It stands
// where a portable controller or a box of knobs would: it draws a view (ui/os/core/control-surface.js), and each touch, turn, press
// and page is an intent, which is a command. It knows nothing of the song. The small screen's dots are ui/controls-screen.js.
//
// For eyes that see little, or not at all: each knob is a slider that says its place, name and value; the steps and pads are
// buttons, one stop of the Tab key each row, moved in with the arrows; W says where you are. A thing lit is told by its
// shape and how dark it is, never by a colour. Defines window.S88ControlsPanel. Its look is controls-panel.css.
(function (root) {
'use strict';
const S = root.S88ControlSurface, Dots = root.S88ControlScreen, L = root.S88L10n, msg = L.t, P = root.S88Plain, { h } = P;
const LINGER = 600, TOAST = 3500, FRAME = 90; // (a touched knob stays on the screen so long after; words so long; a look at the song so often, in ms)
const LAYOUTS = [['move', () => msg('controls-layout-eight')], ['four', () => msg('controls-layout-four')], ['one', () => msg('controls-layout-one')]];
let live = null;

const setText = (e, s) => { if (e.textContent !== s) e.textContent = s; };
const setAttr = (e, k, v) => { const s = v == null || v === false ? null : v === true ? 'true' : String(v); if (e.getAttribute(k) !== s) { if (s == null) e.removeAttribute(k); else e.setAttribute(k, s); } };
const sameLayout = v => LAYOUTS.find(([id]) => S.LAYOUTS[id].knobs === v.knobs.length && S.LAYOUTS[id].pads === v.pads.length && S.LAYOUTS[id].steps === v.steps.length)?.[0];

function mount(el) {
  stop();
  const now = root.S88State.U.controls, desk = S.open({ knobs: now.knobs, pads: now.pads, steps: now.steps, encoder: 'rel', screen: { w: 128, h: 64, bits: 1 }, speech: true });
  const page = live = { gone: false, frame: 0 };
  let view = desk.view(), shape = '', focusRow = false;
  let shown = -1, shownTill = 0, toast = '', toastTill = 0, spoke = view.spoke, last = 0, spokenPlace = '', speakAt = 0;

  /** what a hand did, and the picture at once */
  const send = intent => { const ok = desk.send(intent); paint(); return ok; };
  const nav = to => send({ type: 'nav', to }), act = what => send({ type: 'act', what });

  // ==================================================================== the top: what the surface is, and where it is
  const layouts = h('div', { class: 'pl-seg', role: 'group', 'aria-label': msg('controls-layout') }, LAYOUTS.map(([id, name]) => h('button', { type: 'button', 'data-k': 'layout-' + id, onclick: () => send({ type: 'layout', ...S.LAYOUTS[id] }) }, name())));
  const track = h('select', { class: 'cp-select', 'data-k': 'track', 'aria-label': msg('controls-track-choice'), onchange: e => send({ type: 'track', t: +e.target.value }) });
  const control = (k, words, go, more = {}) => h('button', { type: 'button', class: 'pl-b', 'data-k': k, onclick: go, ...more }, words);
  const back = control('back', msg('controls-back-button'), () => nav('back')), menu = control('menu', msg('controls-menu-button'), () => { focusRow = true; nav('menu'); });
  const undo = control('undo', msg('controls-undo-button'), () => act('undo'), { class: 'pl-b cp-desk-only' }), redo = control('redo', msg('controls-redo-button'), () => act('redo'), { class: 'pl-b cp-desk-only' });
  const play = control('play', msg('controls-play-button'), () => act('play'), { class: 'pl-b cp-desk-only' }), where = control('where', msg('controls-where-button'), () => act('where'));
  const help = h('div', { class: 'cp-help', hidden: true }, h('p', null, msg('controls-keys-help')), h('p', null, msg('controls-keys-more')));
  const keysBtn = control('keys', msg('controls-keys'), () => { const open = help.hidden; help.hidden = !open; setAttr(keysBtn, 'aria-expanded', open); setAttr(keysBtn, 'aria-pressed', open); }, { class: 'pl-b cp-keys-btn', 'aria-expanded': 'false' });
  const top = h('div', { class: 'cp-top' }, layouts, h('label', { class: 'cp-track' }, h('span', null, msg('controls-track-choice')), track), h('div', { class: 'cp-buttons' }, back, menu, where, undo, redo, play, keysBtn));

  // ==================================================================== the screen, and beside it the same place in the page's own type
  const canvas = h('canvas', { width: Dots.W, height: Dots.H, 'aria-hidden': 'true' }), glass = h('div', { class: 'cp-screen', role: 'img' }, canvas);
  const crumbs = h('nav', { class: 'cp-crumbs', 'aria-label': msg('controls-place') }), rows = h('div', { class: 'cp-rows', role: 'group', 'aria-label': msg('controls-menu-button') });
  const detail = h('p', { class: 'cp-detail' });
  const before = h('button', { type: 'button', class: 'pl-b cp-arrow', 'data-k': 'page-before', 'aria-label': msg('controls-page-before'), onclick: () => nav('previous') }, P.icon('back1', 22)), after = h('button', { type: 'button', class: 'pl-b cp-arrow', 'data-k': 'page-next', 'aria-label': msg('controls-page-next'), onclick: () => nav('next') }, P.icon('fwd', 22));
  const count = h('span', { class: 'cp-count' }), pager = h('div', { class: 'cp-bars' }, before, count, after);
  const middle = h('div', { class: 'cp-middle' }, glass, h('div', { class: 'cp-side' }, crumbs, detail, rows));

  // ==================================================================== the hands' part
  const knobs = h('div', { class: 'cp-knobs', role: 'group', 'aria-label': msg('controls-knobs') });
  const turning = h('section', { class: 'cp-part' }, h('div', { class: 'cp-head' }, h('h2', null, msg('controls-knobs')), pager), knobs);
  const barBefore = h('button', { type: 'button', class: 'pl-b cp-arrow', 'data-k': 'bar-before', 'aria-label': msg('controls-bar-before'), onclick: () => nav('earlier') }, P.icon('back1', 22)), barAfter = h('button', { type: 'button', class: 'pl-b cp-arrow', 'data-k': 'bar-next', 'aria-label': msg('controls-bar-next'), onclick: () => nav('later') }, P.icon('fwd', 22));
  const barCount = h('span', { class: 'cp-count' }), stepName = h('b'), stepRow = h('div', { class: 'cp-steps', role: 'group' }), stepWhy = h('p', { class: 'cp-why' });
  const steps = h('section', { class: 'cp-part' }, h('div', { class: 'cp-head' }, h('h2', null, msg('controls-steps')), stepName, h('div', { class: 'cp-bars' }, barBefore, barCount, barAfter)), stepWhy, stepRow);
  const modes = h('div', { class: 'pl-seg', role: 'group', 'aria-label': msg('controls-pads-group') }, [['play', msg('controls-pads-play')], ['clips', msg('controls-pads-clips')], ['actions', msg('controls-pads-do')]].map(([mode, words]) => h('button', { type: 'button', 'data-k': 'pads-' + mode, onclick: () => send({ type: 'padsMode', mode }) }, words)));
  const lower = h('button', { type: 'button', class: 'pl-b cp-arrow', 'data-k': 'octave-down', 'aria-label': msg('controls-octave-down'), onclick: () => send({ type: 'octave', by: -1 }) }, P.icon('minus', 22)), higher = h('button', { type: 'button', class: 'pl-b cp-arrow', 'data-k': 'octave-up', 'aria-label': msg('controls-octave-up'), onclick: () => send({ type: 'octave', by: 1 }) }, P.icon('plus', 22));
  const octave = h('span', { class: 'cp-count' }), octaves = h('div', { class: 'cp-bars' }, lower, octave, higher), padGrid = h('div', { class: 'cp-pads', role: 'group', 'aria-label': msg('controls-pads-group') }), padWhy = h('p', { class: 'cp-why' }, msg('controls-nothing-press'));
  const pads = h('section', { class: 'cp-part' }, h('div', { class: 'cp-head' }, h('h2', null, msg('controls-pads-group')), modes, octaves), padWhy, padGrid);
  const voice = h('p', { class: 'cp-voice', role: 'status', 'aria-live': 'polite' });
  const box = h('div', { class: 'pl cp', 'data-k': 'controls' }, P.defs(), top, help, middle, turning, steps, pads, voice);
  el.replaceChildren(box);

  // ==================================================================== a knob: touched while it has focus or any finger, multi-touch safe
  const activeTouch = new Set(), knobPointers = new Map();
  let focusedKnob = -1;
  const pointerOnKnob = k => { for (const v of knobPointers.values()) if (v === k) return true; return false; };
  function touchOn(k) {
    shown = k; shownTill = Infinity;
    if (!activeTouch.has(k)) { activeTouch.add(k); desk.send({ type: 'knobTouch', k, on: true }); }
    paint();
  }
  function touchOff(k) {
    if (pointerOnKnob(k)) return;
    if (activeTouch.has(k)) { activeTouch.delete(k); desk.send({ type: 'knobTouch', k, on: false }); }
    if (shown === k && !activeTouch.size) shownTill = performance.now() + LINGER;
    paint();
  }
  const RING = 'M23 77A38 38 0 1 1 77 77';
  function makeKnob(k) {
    const turn = by => { touchOn(k); send({ type: 'knobDelta', k, by }); };
    const e = h('div', { class: 'cp-knob', role: 'slider', tabindex: 0, 'data-k': 'knob-' + k, 'aria-valuemin': 0, 'aria-valuemax': 100,
      onfocus: () => { focusedKnob = k; touchOn(k); },
      onblur: () => { if (focusedKnob === k) { focusedKnob = -1; touchOff(k); } },
      onkeydown: ev => {
        if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
        const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[ev.key];
        if (by) turn(by); else if (ev.key === 'Home' || ev.key === 'End') { touchOn(k); send({ type: 'knobAbs', k, to: ev.key === 'Home' ? 0 : 1 }); } else return;
        ev.preventDefault(); ev.stopPropagation();
      },
      onkeyup: ev => { if (/^(Arrow|Page|Home|End)/.test(ev.key)) touchOff(k); },
      onpointerdown: ev => {
        if (ev.pointerType === 'mouse' && ev.button) return;
        ev.preventDefault(); e.setPointerCapture(ev.pointerId);
        // (start a fresh undo step if this finger is the first pointer down, without breaking a second finger's drag)
        if (!knobPointers.size && activeTouch.has(k)) { activeTouch.delete(k); desk.send({ type: 'knobTouch', k, on: false }); }
        knobPointers.set(ev.pointerId, k);
        if (knobPointers.size === 1) e.focus({ preventScroll: true });
        touchOn(k);
        let x = ev.clientX, y = ev.clientY, left = 0; const each = view.knobs[k]?.choices || view.knobs[k]?.kind === 'switched' ? 22 : 2;
        const move = q => {
          if (q.pointerId !== ev.pointerId) return;
          left += (y - q.clientY) + (q.clientX - x); x = q.clientX; y = q.clientY;
          const by = Math.trunc(left / each); if (by) { left -= by * each; send({ type: 'knobDelta', k, by }); }
        };
        const up = q => {
          if (q.pointerId !== ev.pointerId) return;
          e.removeEventListener('pointermove', move); e.removeEventListener('pointerup', up); e.removeEventListener('pointercancel', up);
          knobPointers.delete(ev.pointerId); touchOff(k);
        };
        e.addEventListener('pointermove', move); e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up);
      } },
    h('span', { class: 'cp-dial', html: '<svg viewBox="0 0 100 100" aria-hidden="true"><path class="r" d="' + RING + '"/><path class="v" pathLength="100" d="' + RING + '"/><circle cx="50" cy="50" r="27"/><path class="p" d="M50 40V27"/></svg>' }), h('b'), h('span', { class: 'cp-value' }));
    return e;
  }
  function drawKnob(e, q, k) {
    setAttr(e, 'data-kind', q ? q.kind : 'none'); setAttr(e, 'aria-disabled', !q || !q.enabled); setAttr(e, 'data-touched', q ? q.touched : false);
    setText(e.children[1], q ? q.name : ''); setText(e.children[2], q && q.enabled ? q.long : ''); setAttr(e, 'title', q ? (q.enabled ? '' : q.why) || null : null);
    setAttr(e, 'aria-label', q ? msg('controls-knob-in', { place: view.title, name: q.name }) : msg('controls-knob-empty', { number: k + 1 }));
    setAttr(e, 'aria-valuenow', q ? Math.round(q.at * 100) : 0); setAttr(e, 'aria-valuetext', q ? q.enabled ? q.long : q.why : '');
    e.style.setProperty('--at', q ? q.at.toFixed(4) : 0);
  }

  // ==================================================================== steps and pads: buttons in rows, one stop of the Tab key for each group
  function rove(group, cols, up) {
    group.addEventListener('keydown', ev => {
      const all = [...group.children].filter(e => !e.hidden), i = all.indexOf(document.activeElement), d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols(), ArrowDown: cols() }[ev.key];
      const to = ev.key === 'Home' ? 0 : ev.key === 'End' ? all.length - 1 : d ? i + d : -1; if (i < 0 || (!d && !/^(Home|End)$/.test(ev.key))) return;
      ev.preventDefault(); ev.stopPropagation(); if (!all[to] || all[to].dataset.kind === 'none') return; up?.(all[i]); all.forEach(e => { e.tabIndex = -1; }); all[to].tabIndex = 0; all[to].focus();
    });
  }
  const columnsOf = group => getComputedStyle(group).gridTemplateColumns.split(' ').length;
  const down = new Set(), padPointers = new Map(), padKeys = new Set();
  const padHeld = k => { if (padKeys.has(k)) return true; for (const v of padPointers.values()) if (v === k) return true; return false; };
  function syncPad(k, vel = 100) {
    const want = padHeld(k);
    if (want === down.has(k)) return;
    if (want) down.add(k); else down.delete(k);
    send({ type: 'padNote', k, on: want, vel });
  }
  const releaseKeyPad = k => { if (padKeys.delete(k)) syncPad(k); };
  rove(stepRow, () => columnsOf(stepRow)); rove(padGrid, () => columnsOf(padGrid), e => releaseKeyPad(+e.dataset.pad));
  const makeStep = s => h('button', { type: 'button', class: 'cp-step', tabindex: s ? -1 : 0, 'data-k': 'step-' + s, onclick: () => send({ type: 'stepToggle', s }) }, h('i'));
  function makePad(k) {
    const dropPointer = ev => { if (padPointers.get(ev.pointerId) === k) { padPointers.delete(ev.pointerId); syncPad(k); } };
    const e = h('button', { type: 'button', class: 'cp-pad', tabindex: -1, 'data-k': 'pad-' + k, 'data-pad': k,
      // (lower on the pad is louder, as on the page's own keys; touch and mouse track separately by pointerId)
      onpointerdown: ev => {
        if (ev.pointerType === 'mouse' && ev.button) return;
        e.setPointerCapture(ev.pointerId); padPointers.set(ev.pointerId, k);
        const r = e.getBoundingClientRect();
        syncPad(k, 50 + Math.round(77 * Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height))));
      },
      onpointerup: dropPointer, onpointercancel: dropPointer, onlostpointercapture: dropPointer,
      onblur: () => releaseKeyPad(k),
      onkeydown: ev => { if ((ev.key === 'Enter' || ev.key === ' ') && !ev.metaKey && !ev.ctrlKey) { ev.preventDefault(); ev.stopPropagation(); if (!ev.repeat) { padKeys.add(k); syncPad(k); } } },
      onkeyup: ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); releaseKeyPad(k); } },
      // (a screen reader presses with a click and no pointer)
      onclick: ev => { if (!ev.detail && !ev.pointerType) { padKeys.add(k); syncPad(k); padKeys.delete(k); syncPad(k); } } }, h('span'));
    return e;
  }

  // ==================================================================== the picture
  /** the parts there are, made again when the layout changes */
  function build() {
    const next = [view.knobs.length, view.pads.length, view.steps.length, view.columns, view.mode].join(); if (next === shape) return; shape = next;
    activeTouch.clear(); knobPointers.clear(); focusedKnob = -1; shown = -1; down.clear(); padPointers.clear(); padKeys.clear();
    knobs.replaceChildren(...view.knobs.map((_, k) => makeKnob(k))); knobs.dataset.count = String(view.knobs.length);
    stepRow.replaceChildren(...view.steps.map((_, s) => makeStep(s))); steps.hidden = !view.steps.length;
    // (the first pad is at the bottom left, as on a device; things to do are words, read from the top, in as many columns as fit)
    const order = view.mode === 'actions' ? view.pads.map((_, k) => k) : Array.from({ length: Math.ceil(view.pads.length / view.columns) }, (_, r) => Array.from({ length: view.columns }, (_, c) => r * view.columns + c)).reverse().flat().filter(k => k < view.pads.length);
    padGrid.replaceChildren(...order.map(k => makePad(k))); padGrid.style.setProperty('--cols', view.columns); pads.hidden = !view.pads.length;
  }
  let crumbKey = '', rowKey = '', trackKey = '';
  function drawPlace() {
    const key = view.path + '|' + view.words.join('>');
    if (key !== crumbKey) {
      crumbKey = key; const path = view.path ? view.path.split(' > ') : [], open = to => send({ type: 'open', path: to });
      const crumb = (words, to, here) => h('button', { type: 'button', class: 'pl-b pl-q', 'aria-current': here ? 'location' : null, onclick: () => open(to) }, words);
      crumbs.replaceChildren(crumb(msg('controls-everything'), '', !path.length), ...path.flatMap((_, i) => [h('span', { 'aria-hidden': 'true' }, P.icon('fwd', 14)), crumb(view.words[i], path.slice(0, i + 1).join(' > '), i === path.length - 1)]));
    }
    const open = view.shows === 'menu', rk = open ? view.rows.map(r => r.path + r.label).join('|') : ''; rows.hidden = !open; setAttr(menu, 'aria-pressed', open);
    if (rk !== rowKey) { const had = rows.contains(document.activeElement); rowKey = rk; rows.replaceChildren(...(open ? view.rows : []).map((r, i) => h('button', { type: 'button', class: 'cp-row', 'data-kind': r.kind, 'data-row': i, onclick: () => { focusRow = true; send({ type: 'nav', to: 'enter', row: i }); } }, h('span', null, r.label), r.kind === 'place' ? P.icon('fwd', 16) : null))); focusRow ||= had; }
    if (open) [...rows.children].forEach((e, i) => { e.tabIndex = i === view.row ? 0 : -1; setAttr(e, 'data-here', i === view.row); });
    if (focusRow) { focusRow = false; const e = rows.children[view.row]; if (open && e) e.focus({ preventScroll: true }); else if (!open && document.activeElement === document.body) menu.focus({ preventScroll: true }); }
    if (open) { const e = rows.children[view.row]; if (e && rows.dataset.at !== String(view.row)) { rows.dataset.at = String(view.row); rows.scrollTop = e.offsetTop - rows.offsetTop - rows.clientHeight / 2 + e.offsetHeight / 2; } }
    const tk = view.track.names.join('|'); if (tk !== trackKey) { trackKey = tk; track.replaceChildren(...view.track.names.map((name, i) => h('option', { value: i }, msg('controls-track-option', { number: i + 1, name })))); } if (track.value !== String(view.track.t)) track.value = String(view.track.t);
  }
  const dotBuf = new Uint8Array(Dots.W * Dots.H);
  let dotsWere = null, imgData = null;
  function drawScreen(ms) {
    const touched = view.touched >= 0 ? view.touched : ms < shownTill && view.shows !== 'menu' ? shown : -1, words = ms < toastTill ? toast : '';
    const dots = Dots.draw(view, { touched, toast: words, none: msg('controls-nothing'), tempo: msg('controls-tempo', { bpm: Math.round(view.bpm) }), bar: msg('controls-bar-small', { bar: view.bar + 1, bars: view.bars }), out: dotBuf });
    if (!dotsWere || dots.some((d, i) => d !== dotsWere[i])) {
      if (!dotsWere) dotsWere = new Uint8Array(dots.length);
      dotsWere.set(dots);
      const g = canvas.getContext('2d');
      if (!imgData) imgData = g.createImageData(Dots.W, Dots.H);
      const px = imgData.data;
      for (let i = 0, j = 0; i < dots.length; ++i, j += 4) {
        if (dots[i]) { px[j] = 240; px[j + 1] = 246; px[j + 2] = 246; px[j + 3] = 255; }
        else { px[j] = 10; px[j + 1] = 12; px[j + 2] = 13; px[j + 3] = 255; }
      }
      g.putImageData(imgData, 0, 0);
    }
    const q = view.knobs[touched], menuNow = view.shows === 'menu' && !q;
    setAttr(glass, 'aria-label', msg('controls-screen', { text: [view.track.name, view.title, words || (q ? q.name + ' ' + (q.enabled ? q.long : q.why) : menuNow ? view.rows[view.row]?.label : view.knobs.filter(Boolean).map(x => x.short + ' ' + x.text).join(', '))].filter(Boolean).join('. ') }));
    setText(detail, words || (q ? q.enabled ? q.name + '  ' + q.long : q.name + '. ' + q.why : !view.knobs.some(Boolean) ? msg('controls-nothing') : msg('controls-hint'))); setAttr(detail, 'data-hint', !words && !q); detail.hidden = menuNow && !words;
  }
  function speak(ms) {
    // what a command says is said at once, and is over when the hand moves on; a new page or place a moment after the hand has stopped
    const place = [view.path, view.page, view.shows, view.shows === 'menu' ? view.row : '', view.track.t].join('|');
    if (place !== spokenPlace) toast = '';
    if (view.spoke !== spoke) { spoke = view.spoke; toast = view.said; toastTill = ms + TOAST; voice.textContent = ''; setTimeout(() => { voice.textContent = view.said; }, 30); }
    if (place !== spokenPlace) { if (spokenPlace) speakAt = ms + 150; spokenPlace = place; }
    if (speakAt && ms >= speakAt) {
      speakAt = 0; if (view.shows === 'menu') { if (!rows.contains(document.activeElement)) setText(voice, msg('controls-menu-spoken', { title: view.title, row: view.rows[view.row]?.label || msg('controls-empty') })); }
      else setText(voice, msg('controls-page-spoken', { title: view.title, page: view.page + 1, pages: view.pages, names: L.list(view.knobs.filter(Boolean).map(k => k.name)) }));
    }
  }
  function paint() {
    if (page.gone) return; const ms = performance.now(); last = ms; view = desk.view(); build();
    const lay = sameLayout(view), hasActs = lay === 'move';
    [...layouts.children].forEach(b => setAttr(b, 'aria-pressed', b.dataset.k === 'layout-' + lay));
    undo.hidden = redo.hidden = play.hidden = !hasActs;
    back.disabled = view.root && view.shows === 'menu'; undo.disabled = !view.undo; redo.disabled = !view.redo; setText(play, view.playing ? msg('controls-stop-button') : msg('controls-play-button')); setAttr(play, 'aria-pressed', view.playing);
    drawPlace(); speak(ms); drawScreen(ms);
    before.disabled = view.page <= 0; after.disabled = view.page >= view.pages - 1; setText(count, msg('controls-page-of', { page: view.page + 1, pages: view.pages })); pager.hidden = view.pages < 2;
    [...knobs.children].forEach((e, k) => drawKnob(e, view.knobs[k], k));
    setText(stepName, view.rowOf); setText(stepWhy, view.stepsWhy); stepWhy.hidden = !view.stepsWhy; stepRow.hidden = !!view.stepsWhy; barBefore.parentElement.hidden = view.bars < 2; setText(barCount, msg('controls-bar-of', { bar: view.bar + 1, bars: view.bars })); barBefore.disabled = view.bar <= 0; barAfter.disabled = view.bar >= view.bars - 1;
    setAttr(stepRow, 'aria-label', msg('controls-steps'));
    [...stepRow.children].forEach((e, s) => { const x = view.steps[s]; setAttr(e, 'aria-disabled', !x); setAttr(e, 'aria-pressed', !!x && x.on); setAttr(e, 'data-beat', !!x && x.beat); setAttr(e, 'data-now', !!x && x.now); setAttr(e, 'data-loud', !!x && x.loud); setAttr(e, 'aria-label', x?.name || msg('controls-step-of', { number: view.bar * view.steps.length + s + 1, name: view.rowOf })); });
    [...modes.children].forEach(b => setAttr(b, 'aria-pressed', b.dataset.k === 'pads-' + view.mode)); octaves.hidden = view.mode !== 'play' || !view.pads.some(p => p && p.kind === 'note'); setText(octave, msg('controls-octave-now', { octave: view.octave }));
    const some = view.pads.some(Boolean); padWhy.hidden = some; padGrid.hidden = !some; padGrid.dataset.mode = view.mode;
    // (a row with nothing on it is not drawn; an empty place in a row is left empty)
    const rowHas = k => view.pads.slice(k - k % view.columns, k - k % view.columns + view.columns).some(Boolean);
    for (const e of padGrid.children) { const k = +e.dataset.pad, x = view.pads[k]; e.hidden = !x && (view.mode === 'actions' || !rowHas(k)); setAttr(e, 'aria-hidden', !x); setAttr(e, 'aria-disabled', !x || !x.enabled); setAttr(e, 'data-root', !!x && x.root); setAttr(e, 'data-down', !!x && x.down); setAttr(e, 'data-kind', x ? x.kind : 'none'); setAttr(e, 'data-state', x?.state || null); setText(e.firstChild, x ? x.name : ''); setAttr(e, 'aria-label', x ? x.name : msg('controls-pad-empty', { number: k + 1 })); setAttr(e, 'title', x && !x.enabled ? x.why : null); }
    const first = [...padGrid.children].filter(e => !e.hidden && e.dataset.kind !== 'none'); if (first.length && !first.some(e => e.tabIndex === 0)) first[0].tabIndex = 0;
  }

  // ==================================================================== keys of the whole panel. What it does not use is the room's (undo, Escape)
  box.addEventListener('keydown', ev => {
    if (ev.defaultPrevented || ev.metaKey || ev.ctrlKey || ev.altKey || ev.target.closest('select, input')) return;
    const inRows = rows.contains(ev.target), k = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
    if (inRows && (k === 'ArrowDown' || k === 'ArrowUp')) { focusRow = true; nav(k === 'ArrowDown' ? 'down' : 'up'); }
    else if (inRows && k === 'ArrowLeft') { focusRow = true; nav('back'); }
    else if (k === 'Escape' && !help.hidden) { help.hidden = true; setAttr(keysBtn, 'aria-expanded', false); setAttr(keysBtn, 'aria-pressed', false); keysBtn.focus({ preventScroll: true }); }
    else if (k === 'Escape' && !back.disabled) { focusRow = true; nav('back'); }
    else if (k === 'm') { focusRow = true; nav('menu'); } else if (k === 'w') act('where'); else if (k === '[') nav('previous'); else if (k === ']') nav('next');
    else if (k === ' ' && !ev.target.matches('button, summary')) act('play'); else return;
    ev.preventDefault(); ev.stopPropagation();
  });
  // (the song may be changed by anything: a script, the page behind, the music moving on)
  const tick = ms => { if (!box.isConnected) { stop(); return; } page.frame = requestAnimationFrame(tick); if (!document.hidden && ms - last > FRAME) paint(); };
  page.stop = () => {
    for (const k of [...down]) desk.send({ type: 'padNote', k, on: false });
    for (const k of [...activeTouch]) desk.send({ type: 'knobTouch', k, on: false });
    down.clear(); padPointers.clear(); padKeys.clear(); activeTouch.clear(); knobPointers.clear();
  };
  page.frame = requestAnimationFrame(tick); paint();
}
/** the panel is put away: nothing it started goes on */
function stop() { if (!live) return; const page = live; live = null; cancelAnimationFrame(page.frame); page.stop?.(); page.gone = true; }
root.S88ControlsPanel = { mount, stop };
})(window);
