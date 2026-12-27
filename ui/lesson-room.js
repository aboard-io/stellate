// A lesson: one thing to do at a time, on the instrument it is about. The lesson itself is data (ui/spl/studios/*.spl) and
// its rules are the commands' (ui/os/app/rooms.js, room-surfaces.js), run in a kernel of its own (ui/kernel.js); this draws
// it with the design system: what to do, how far it has got, the instrument, and one main action.
//   S88LessonRoom.mount(element, { id, title, about }, { keep(song, name), source() })     .close()
// Each kind of instrument is a view (the lesson's `surface`), in ui/lesson-views.js and ui/lesson-views-*.js:
//   S88LessonRoom.views.mix = c => ({ el, paint() })      made when the lesson opens, painted every frame;
//                                                        play: its own PLAY command, playing(): whether it sounds
//                                                        add(): what of it goes in the open song (host.add), in place
//                                                        of the whole lesson's song being kept
//   c: { w, A, C, U, M, spec, h, kit, step(), ex(command, args), live(element, key, draw) }
// paint() changes only what is different: nothing is rebuilt under a hand or the focus. Defines window.S88LessonRoom.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const h = (/** @type {string} */ what, /** @type {any} */ attrs, /** @type {any[]} */ ...kids) => root.S88Kit.h(what, attrs, ...kids);
const drawIcon = (art, size) => { const el = h('span.k-ico', { 'aria-hidden': 'true' }); if (root.S88Icons) root.S88Icons.draw(el, art, size); return el; };
const plainButton = (label, act, o = {}) => {
  const b = h('button.pl-b' + (o.main ? '.pl-go.lab-main' : '') + (o.tone ? '.t-' + o.tone : ''), { type: 'button', title: o.title, 'aria-label': o.name, onclick: act });
  b.set = (text, art, pressed) => {
    const kids = [];
    if (art) kids.push(drawIcon(art, o.main ? 16 : 14));
    if (text) kids.push(h('span', null, String(text)));
    b.replaceChildren(...kids);
    if (pressed != null) { if (!o.main) b.setAttribute('aria-pressed', String(!!pressed)); b.classList.toggle('active', !!pressed); }
  };
  b.set(label, o.icon, o.pressed);
  return b;
};
const kit = () => Object.assign({}, root.S88LabKit, { button: plainButton });
/** attach a normal S88Plain slider/fader using the spec shape the lesson views already build */
function plainSlider(host, spec, handlers = {}) {
  const P = root.S88Plain, vertical = !!(spec.opts && spec.opts.vertical);
  const label = (spec.opts && spec.opts.name) || spec.lbl || 'Value';
  const fmt = handlers.format || (v => String(Math.round(v)));
  const out = h('output.lr-sl-val', null, spec.txt || '');
  const head = spec.lbl ? h('div.lr-sl-head', null, h('span', null, spec.lbl), out) : (spec.txt ? h('div.lr-sl-head', null, out) : null);
  let curSpec = spec;
  const ctrl = (vertical ? P.fader : P.slider)({
    label, min: spec.lo ?? 0, max: spec.hi ?? 100, step: spec.step || 1,
    value: spec.val ?? spec.lo ?? 0, def: spec.def,
    format: v => (spec.txt != null && v === curSpec.val ? spec.txt : fmt(v)),
    set: (v) => { if (handlers.update) handlers.update(v, true); },
    done: () => { if (handlers.update) handlers.update(Number(ctrl.getAttribute('aria-valuenow')), false); },
  });
  if (spec.opts && spec.opts.length) ctrl.style[vertical ? 'height' : 'width'] = vertical ? spec.opts.length + 'px' : 'min(100%, ' + spec.opts.length + 'px)';
  host.classList.add('pl', 'lr-sl-wrap', vertical ? 'is-vert' : 'is-horiz');
  host.replaceChildren(...[head, ctrl].filter(Boolean));
  host.updateInfoSpec = (next) => {
    curSpec = next || curSpec;
    if (next.txt != null) out.textContent = next.txt;
    if (!P.dragging && ctrl.sees && next.val != null) ctrl.sees(next.val);
  };
  return host;
}
/** @type {Record<string, (c: any) => { el: HTMLElement, paint: () => void, play?: string | (() => void), playing?: () => boolean, ownPlay?: boolean, close?: () => void, add?: () => any }>} */ const views = {};
/** @type {any} */ let now = null;
let wanted = '';
/** the genre a room before this one asked for, taken once: in a room of its own this file is loaded again */
const left = () => { try { const x = root.sessionStorage.getItem('stellate.genres.at') || ''; root.sessionStorage.removeItem('stellate.genres.at'); return x; } catch (e) { return ''; } };
/** the band lesson for a genre, on its own page */
const learn = (/** @type {string} */ genre) => { wanted = genre; try { root.sessionStorage.setItem('stellate.genres.at', genre); } catch (e) { /* (its first) */ } root.location.hash = '#/open/room/genres'; };
const sentence = (/** @type {any} */ s) => root.S88MusicLabels.sentence(String(s || ''));

/** draw again only when the key changes @param {any} el @param {string} key @param {() => void} draw */
const live = (el, key, draw) => { if (el._live !== key) { el._live = key; draw(); } };

const close = () => {
  if (!now) return; const n = now; now = null;
  cancelAnimationFrame(n.raf);
  try {
    const C = n.w?.S88C;
    if (C?.when('room.leave')) C.exec('room.leave');
  } finally {
    try { n.view?.close?.(); }
    finally { n.kernel.close(); n.el.remove(); }
  }
};

/** @param {Element} stage @param {{ id: string, title?: string, about?: string, genre?: string }} what @param {{ keep?: (song: any, name: string) => void, source?: () => void, add?: (what: any) => void, map?: (id: string) => Promise<{ next: { id: string, title: string } | null, open: () => void } | null>, enter?: (id: string) => void }} [host] */
function mount(stage, what, host = {}) {
  if (now && now.id === what.id && stage.contains(now.el)) return now.opened;
  close();
  const say = h('p.lr-say', { role: 'status' }, msg('lesson-room-getting-the-instruments-ready'));
  const el = h('section.lr.pl', { 'aria-label': what.title || what.id }, say);
  stage.replaceChildren(el);
  const n = now = { id: what.id, el, kernel: root.S88Kernel.open({ sound: true }), raf: 0, w: null, view: null, opened: null };
  n.opened = n.kernel.ready.then(async (/** @type {any} */ w) => {
    if (now !== n) return;
    n.w = w;
    w.S88Host.use({ say: (/** @type {string} */ s) => { say.textContent = sentence(s); } });
    await w.S88C.exec('room.open', { name: what.id, genre: what.genre || wanted || left() }); wanted = '';
    if (now !== n) return;
    if (w.S88State.U.room.id !== what.id) throw new Error('The lesson did not open');
    build(n, what, host, say);
  }).catch((/** @type {Error} */ e) => { if (now === n) { say.textContent = String(e && e.message || e); say.classList.add('is-bad'); } });
  return n.opened;
}

/** @param {any} n @param {any} what @param {any} host @param {HTMLElement} say */
function build(n, what, host, say) {
  const w = n.w, A = w.S88App, C = w.S88C, U = w.S88State.U, M = w.S88, spec = A.room(), k = kit();
  // This kernel belongs to this lesson. Its own recap and Show me use the
  // same words as the page, in the language of the page that opened it.
  const theory = A.splPaths?.['studios/' + what.id]?.startsWith('studios/theory-');
  if (theory && root.S88L10n.lang() !== 'en') {
    Object.assign(spec, w.S88World.lessonWords(what.id, spec, root.S88L10n.fromSource));
  }
  const steps = spec.lesson || [], title = theory ? spec.title : sentence(spec.title);
  n.el.setAttribute('aria-label', title);
  const step = () => A.roomStep(), ex = (/** @type {string} */ id, /** @type {any} */ a) => C.exec(id, a || {});
  const c = {
    w, A, C, U, M, spec, h, kit: k, step, ex, live,
    add: () => { if (host.add && view.add && !A.roomRefuses()) host.add(view.add()); },
    say: (/** @type {string} */ s) => { say.textContent = s; }
  };
  const make = views[spec.surface]; if (!make) throw new Error('There is no page yet for a ' + spec.surface + ' lesson');

  const back = k.button(msg('lesson-room-back'), () => ex('room.back')), show = k.button(msg('lesson-room-show-me'), () => ex('room.show'), { title: msg('lesson-room-watch-and-listen-while-this-step') });
  const view = n.view = make(c), sounding = () => !!(view.playing ? view.playing() : A.playing());
  // the top: where you are, and what to do with the whole of it
  const dots = h('ol.lr-dots', { 'aria-label': msg('lesson-room-steps') }, ...steps.map((/** @type {any} */ s, /** @type {number} */ i) => h('li', null, h('button', { type: 'button', title: sentence(s.goal), 'aria-label': msg('lesson-room-step', { index: i + 1, goal: sentence(s.goal) }), onclick: () => ex('room.step', { k: i }) }))));
  const framed = !!n.el.closest('.sys-ws-wrap'); // (its title and its script's button are there already)
  const head = h('header.lr-head', null, ...(framed ? [] : [h('h2.lr-title', null, title)]), dots, h('div.lr-tools', null,
    ...(host.source && !framed ? [k.button(msg('lesson-room-edit-spl'), host.source, { title: msg('lesson-room-the-lesson-s-script') })] : []),
    ...(host.keep && !view.add ? [k.button(msg('lesson-room-keep-as-my-song'), () => {
      if (!A.roomRefuses()) host.keep(JSON.parse(JSON.stringify(M.song)), sentence(spec.title));
    }, { title: msg('lesson-room-replace-the-open-song-with-the') })] : [])));
  // the step
  const count = h('span.lr-count', null), goal = h('h3.lr-goal', null), ask = h('p.lr-ask', null), learned = h('p.lr-learned', null);
  const meter = h('div.lr-meter', { role: 'meter', 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('span.lr-span', null), h('span.lr-at', null)), score = h('p.lr-score', null);
  const card = h('div.lr-card', { 'aria-live': 'polite' }, count, goal, ask, h('div.lr-far', null, meter, score), learned);
  // the actions, over what they act on
  const play = k.button(msg('app-play'), () => (typeof view.play === 'function' ? view.play() : ex(view.play || 'room.play')), { icon: 'play' }), next = k.button(msg('lesson-room-skip'), () => ex(U.room.finished ? 'room.step' : 'room.next', U.room.finished ? { k: 0 } : {}), { main: true });
  const on = k.button('', () => { if (after && after.next && host.enter) host.enter(after.next.id); }, { main: true }), map = k.button(msg('lesson-room-all-lessons'), () => { if (after) after.open(); }); on.hidden = map.hidden = true;
  /** @type {any} */ let after = null; // (the subject this lesson is one of: the lesson after it, and the map it is on)
  if (host.map) host.map(what.id).then(x => { if (now !== n || !x) return; after = x; bar._live = ''; }).catch(() => { /* (it is on no map) */ });
  const bar = h('div.lr-bar', null, play, show, back, next, on, map);
  const body = h('div.lr-body.lr-' + spec.surface, null, view.el);
  say.textContent = M.libraryLoaded ? '' : msg('lesson-room-the-samples-are-still-loading');
  if (!M.libraryLoaded) { const was = M.onLibrary; M.onLibrary = () => { if (was) was(); if (now === n && /still loading/.test(say.textContent || '')) say.textContent = ''; }; }
  n.el.replaceChildren(head, card, bar, body, say);

  const top = () => {
    const R = U.room, s = step(), fin = !!R.finished, watching = R.phase === 'show', sc = fin || watching || !steps.length ? null : A.roomScore();
    live(count, fin + ':' + R.step, () => {
      count.textContent = fin || !steps.length ? '' :
        msg('lesson-room-step-of', { step: R.step + 1, steps: steps.length });
      goal.textContent = fin ? msg('lesson-room-finished', { name: title }) : s ? sentence(s.goal) : '';
      card.hidden = !steps.length;
    });
    live(ask, [fin, watching, R.step, watching ? R.said : ''].join(':'), () => { ask.textContent = fin ? msg('lesson-room-keep-playing-or-start-again-from') : watching ? sentence(R.said) || msg('lesson-room-watch-and-listen') : s ? String(s.ask || '') : ''; card.classList.toggle('is-watching', watching); });
    live(learned, R.praise || '', () => { learned.textContent = R.praise || ''; learned.classList.toggle('is-empty', !R.praise); });
    live(meter, sc ? [Math.round(sc.at * 200), sc.lo, sc.hi, sc.ok, sc.text].join(':') : '', () => {
      meter.parentElement.hidden = !sc; if (!sc) return;
      const span = sc.lo < 1 || sc.hi < 1; meter.classList.toggle('is-ok', !!sc.ok); meter.classList.toggle('is-span', span);
      meter.children[0].style.cssText = span ? `left:${sc.lo * 100}%;width:${Math.max(1, (sc.hi - sc.lo) * 100)}%` : 'display:none';
      meter.children[1].style.cssText = span ? `left:${sc.at * 100}%` : `width:${sc.at * 100}%`;
      meter.setAttribute('aria-valuenow', String(Math.round(sc.at * 100))); meter.setAttribute('aria-valuetext', sentence(sc.text)); score.textContent = sentence(sc.text);
    });
    live(dots, R.step + ':' + R.done.join(), () => [...dots.children].forEach((li, i) => { li.className = R.done[i] ? 'is-done' : ''; const b = /** @type {HTMLElement} */ (li.firstElementChild); if (i === R.step && !fin) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); }));
    live(bar, [fin, watching, R.won, R.step, s && (s.show || []).length, !!R.busy].join(':'), () => {
      bar.hidden = false;
      back.disabled = !R.step || fin;
      play.hidden = !!view.ownPlay;
      show.hidden = fin || !s || !(s.show || []).length;
      show.disabled = watching || !!R.busy;
      next.hidden = !steps.length;
      next.set(fin ? msg('lesson-room-start-again') : R.step >= steps.length - 1 && (R.won || !after) ? msg('lesson-room-finish') : R.won ? msg('lesson-room-next') : msg('lesson-room-skip'));
      map.hidden = !after || !fin; on.hidden = !after || !fin || !after.next; if (after && after.next) on.set(msg('lesson-room-the-next-lesson', { name: after.next.title })); next.classList.toggle('lab-main', on.hidden); next.classList.toggle('is-won', !!R.won);
    });
    live(play, String(sounding()), () => play.set(sounding() ? msg('app-stop') : msg('app-play'), sounding() ? 'stop' : 'play'));
  };
  const frame = () => {
    if (now !== n) return;
    n.raf = requestAnimationFrame(frame);
    if (!n.el.isConnected) return close();
    w.S88Host.nextFrame(); A.beat(w.S88Host.now()); // (what the commands keep for a frame is asked again)
    if (A.room() && A.room() !== spec) { if (view.close) view.close(); cancelAnimationFrame(n.raf); return build(n, what, host, say); } // (another genre: another lesson)
    top(); view.paint();
  };
  frame();
  // (which step it is, and of which genre, is in the address: HOUSE.3)
  const genre = () => spec.surface === 'band' ? U.room.genre || '' : '';
  if (steps.length) root.S88Rooms?.stand({
    view: () => [genre(), U.room.step + 1].filter(Boolean).join('.'),
    async go(v) {
      const m = /^(?:(.+)\.)?(\d+)$/.exec(v);
      if (!m) return;
      if (m[1] && m[1] !== genre()) await ex('room.genre', { name: m[1] });
      if (m[2] - 1 !== U.room.step) await ex('room.step', { k: m[2] - 1 });
    },
  });
}

root.S88LessonRoom = { mount, close, learn, views, plainSlider, plainButton, get open() { return now ? now.id : ''; }, get kernel() { return now && now.w; } };
})(window);
