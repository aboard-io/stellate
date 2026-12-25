// A lesson: one thing to do at a time, on the instrument it is about. The lesson itself is data (ui/spl/studios/*.spl) and
// its rules are the commands' (ui/os/app/rooms.js, room-surfaces.js), run in a kernel of its own (ui/kernel.js); this draws
// it with the design system: what to do, how far it has got, the instrument, and one main action.
//   S88LessonRoom.mount(element, { id, title, about }, { keep(song, name), source() })     .close()
// Each kind of instrument is a view (the lesson's `surface`), in ui/lesson-views.js and ui/lesson-views-*.js:
//   S88LessonRoom.views.mix = c => ({ el, paint() })      made when the lesson opens, painted every frame;
//                                                        play: its own PLAY command, playing(): whether it sounds
//   c: { w, A, C, U, M, spec, h, kit, step(), ex(command, args), live(element, key, draw) }
// paint() changes only what is different: nothing is rebuilt under a hand or the focus. Defines window.S88LessonRoom.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const h = (/** @type {string} */ what, /** @type {any} */ attrs, /** @type {any[]} */ ...kids) => root.S88Kit.h(what, attrs, ...kids);
const kit = () => root.S88LabKit;
/** @type {Record<string, (c: any) => { el: HTMLElement, paint: () => void, play?: string | (() => void), playing?: () => boolean, ownPlay?: boolean, close?: () => void }>} */ const views = {};
/** @type {any} */ let now = null;
let wanted = '';
/** the genre a room before this one asked for, taken once: in a room of its own this file is loaded again */
const left = () => { try { const x = root.sessionStorage.getItem('stellate.genres.at') || ''; root.sessionStorage.removeItem('stellate.genres.at'); return x; } catch (e) { return ''; } };
/** the band lesson for a genre, on its own page */
const learn = (/** @type {string} */ genre) => { wanted = genre; try { root.sessionStorage.setItem('stellate.genres.at', genre); } catch (e) { /* (its first) */ } root.location.hash = '#/open/room/genres'; };
const sentence = (/** @type {any} */ s) => { const t = String(s || ''); return t && t === t.toUpperCase() ? t[0] + t.slice(1).toLowerCase().replace(/\b[a-g](?:#|b)?(?=\d|\s(?:major|minor)\b)/g, x => x[0].toUpperCase() + x.slice(1)) : t; }; // (a note keeps its capital)

/** draw again only when the key changes @param {any} el @param {string} key @param {() => void} draw */
const live = (el, key, draw) => { if (el._live !== key) { el._live = key; draw(); } };

const close = () => {
  if (!now) return; const n = now; now = null;
  cancelAnimationFrame(n.raf); if (n.view && n.view.close) n.view.close();
  try { if (n.w && n.w.S88State.U.room.id) n.w.S88C.exec('room.leave'); } catch (e) { /* (it is going away) */ }
  n.kernel.close(); n.el.remove();
};

/** @param {Element} stage @param {{ id: string, title?: string, about?: string, genre?: string }} what @param {{ keep?: (song: any, name: string) => void, source?: () => void }} [host] */
function mount(stage, what, host = {}) {
  if (now && now.id === what.id && stage.contains(now.el)) return now.opened;
  close();
  const say = h('p.lr-say', { role: 'status' }, msg('lesson-room-getting-the-instruments-ready'));
  const el = h('section.lr', { 'aria-label': what.title || what.id }, say);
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
  const w = n.w, A = w.S88App, C = w.S88C, U = w.S88State.U, M = w.S88, spec = A.room(), k = kit(), steps = spec.lesson || [];
  const step = () => A.roomStep(), ex = (/** @type {string} */ id, /** @type {any} */ a) => C.exec(id, a || {});
  const c = { w, A, C, U, M, spec, h, kit: k, step, ex, live, say: (/** @type {string} */ s) => { say.textContent = s; } };
  const make = views[spec.surface]; if (!make) throw new Error('There is no page yet for a ' + spec.surface + ' lesson');

  // the top: where you are, and what to do with the whole of it
  const dots = h('ol.lr-dots', { 'aria-label': msg('lesson-room-steps') }, ...steps.map((/** @type {any} */ s, /** @type {number} */ i) => h('li', null, h('button', { type: 'button', title: sentence(s.goal), 'aria-label': msg('lesson-room-step', { index: i + 1, goal: sentence(s.goal) }), onclick: () => ex('room.step', { k: i }) }))));
  const framed = !!n.el.closest('.sys-ws-wrap'); // (its title and its script's button are there already)
  const head = h('header.lr-head', null, ...(framed ? [] : [h('h2.lr-title', null, sentence(spec.title))]), dots, h('div.lr-tools', null,
    ...(host.source && !framed ? [k.button(msg('lesson-room-edit-spl'), host.source, { title: msg('lesson-room-the-lesson-s-script') })] : []),
    ...(host.keep ? [k.button(msg('lesson-room-keep-as-my-song'), () => host.keep(JSON.parse(JSON.stringify(M.song)), sentence(spec.title)), { title: msg('lesson-room-replace-the-open-song-with-the') })] : [])));
  // the step
  const count = h('span.lr-count', null), goal = h('h3.lr-goal', null), ask = h('p.lr-ask', null), learned = h('p.lr-learned', null);
  const meter = h('div.lr-meter', { role: 'meter', 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('span.lr-span', null), h('span.lr-at', null)), score = h('p.lr-score', null);
  const card = h('div.lr-card', { 'aria-live': 'polite' }, count, goal, ask, h('div.lr-far', null, meter, score), learned);
  // the actions, the main one last
  const back = k.button(msg('lesson-room-back'), () => ex('room.back')), show = k.button(msg('lesson-room-show-me'), () => ex('room.show'), { title: msg('lesson-room-watch-and-listen-while-this-step') });
  const view = n.view = make(c), sounding = () => !!(view.playing ? view.playing() : A.playing());
  const play = k.button(msg('app-play'), () => (typeof view.play === 'function' ? view.play() : ex(view.play || 'room.play')), { icon: 'play' }), next = k.button(msg('lesson-room-skip'), () => ex(U.room.finished ? 'room.step' : 'room.next', U.room.finished ? { k: 0 } : {}), { main: true });
  const foot = h('footer.lr-foot', null, back, h('span.lr-gap', null), show, play, next);
  const body = h('div.lr-body.lr-' + spec.surface, null, view.el);
  say.textContent = M.libraryLoaded ? '' : msg('lesson-room-the-samples-are-still-loading');
  if (!M.libraryLoaded) { const was = M.onLibrary; M.onLibrary = () => { if (was) was(); if (now === n && /still loading/.test(say.textContent || '')) say.textContent = ''; }; }
  n.el.replaceChildren(head, card, body, foot, say);

  const top = () => {
    const R = U.room, s = step(), fin = !!R.finished, watching = R.phase === 'show', sc = fin || watching || !steps.length ? null : A.roomScore();
    live(count, fin + ':' + R.step, () => { count.textContent = fin || !steps.length ? '' : msg('lesson-room-step-of', { step: R.step + 1, steps: steps.length }); goal.textContent = fin ? msg('lesson-room-finished', { name: sentence(spec.title) }) : s ? sentence(s.goal) : ''; card.hidden = !steps.length; });
    live(ask, [fin, watching, R.step, watching ? R.said : ''].join(':'), () => { ask.textContent = fin ? msg('lesson-room-keep-playing-or-start-again-from') : watching ? sentence(R.said) || msg('lesson-room-watch-and-listen') : s ? String(s.ask || '') : ''; card.classList.toggle('is-watching', watching); });
    live(learned, R.praise || '', () => { learned.textContent = R.praise || ''; learned.hidden = !R.praise; });
    live(meter, sc ? [Math.round(sc.at * 200), sc.lo, sc.hi, sc.ok, sc.text].join(':') : '', () => {
      meter.parentElement.hidden = !sc; if (!sc) return;
      const span = sc.lo < 1 || sc.hi < 1; meter.classList.toggle('is-ok', !!sc.ok); meter.classList.toggle('is-span', span);
      meter.children[0].style.cssText = span ? `left:${sc.lo * 100}%;width:${Math.max(1, (sc.hi - sc.lo) * 100)}%` : 'display:none';
      meter.children[1].style.cssText = span ? `left:${sc.at * 100}%` : `width:${sc.at * 100}%`;
      meter.setAttribute('aria-valuenow', String(Math.round(sc.at * 100))); meter.setAttribute('aria-valuetext', sentence(sc.text)); score.textContent = sentence(sc.text);
    });
    live(dots, R.step + ':' + R.done.join(), () => [...dots.children].forEach((li, i) => { li.className = R.done[i] ? 'is-done' : ''; const b = /** @type {HTMLElement} */ (li.firstElementChild); if (i === R.step && !fin) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); }));
    live(foot, [fin, watching, R.won, R.step, s && (s.show || []).length, !!R.busy].join(':'), () => {
      foot.hidden = false; back.disabled = !R.step || fin || watching; play.hidden = !!view.ownPlay; show.hidden = fin || !s || !(s.show || []).length; show.disabled = watching || !!R.busy; next.hidden = !steps.length;
      next.set(fin ? 'Start again' : R.step >= steps.length - 1 ? 'Finish' : R.won ? 'Next' : 'Skip'); next.classList.toggle('is-won', !!R.won);
    });
    live(play, String(sounding()), () => play.set(sounding() ? 'Stop' : 'Play', sounding() ? 'stop' : 'play'));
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
}

root.S88LessonRoom = { mount, close, learn, views, get open() { return now ? now.id : ''; }, get kernel() { return now && now.w; } };
})(window);
