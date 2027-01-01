// WHAT IS STILL COMING: how much of what is needed is here, as the page starts (the string in ui/index.html) and after that (the line under
// the song's name, ui/surface.css). It is drawn by the page's own HTML and moved from here, and it only says what is so: a part counts
// when it has come, or as its bytes come. A part is weighed in KB on the way, and what the machine does itself in milliseconds: about as
// long as a KB takes on a line of 10 Mbit/s. A part that is asked for late shares what is left of the way, so it never goes back; and
// it is not full before the page is there.
//   S88Loading.start, S88Loading.after    the two, with the same words:
//     need(name, weight)   it waits for this too. The weight is the build's (window.S88Plan, tools/targets/web-bundle.mjs) when it has one
//     at(name, bytes)      so much of it has come        done(name)   it is here, or nobody waits for it now
//     count(name, r)       a Response, whose bytes are counted as they are read
//     wait(name, promise)  the promise, which is waited for until it has settled
//   S88Loading.scripts     the page's own scripts are here (scriptsHere() says it)     quiet()  nothing is waited for, and the page is at rest
//   S88Loading.open()      the page is there: the string is at rest, and goes      opened   a promise of it
//   S88Loading.fail()      it will not come, and what to do. True if there was a start to say it on
//   S88Loading.place(o)    the same string over one place in the page that takes a while to open (the 3D Room): ui/index.html .coming-in
// `after` shows itself when something has been waited for longer than half a second.
(function (root) {
'use strict';
const doc = root.document, html = doc.documentElement, box = /** @type {HTMLElement | null} */ (doc.querySelector('.loading'));
/** @type {{ sizes: Record<string, [number, number]>, start: string[] }} */
const plan = root.S88Plan || { sizes: {}, start: [] };
const FILE = 25, LONG = 15000, SOON = 500; // (KB of a script when nobody knows; ms with nothing new before it says so; ms before the small line)
const kept = !!root.navigator.serviceWorker?.controller || !/^http/.test(root.location.protocol) || !!root.__S88_APP__; // (on this computer already)

/** one of the two. moved(share): it is further than it was @param {(share: number) => void} moved */
function meter(moved) {
  /** @type {Map<string, { w: number, f: number, size: number }>} */ const parts = new Map();
  let shown = 0, from = 0, was = 0; // (where it stood when a part was last added, and what had come by then)
  const sum = (/** @type {(p: { w: number, f: number }) => number} */ f) => { let n = 0; for (const p of parts.values()) n += f(p); return n; };
  const here = () => sum(p => p.w * p.f), all = () => sum(p => p.w);
  const look = () => {
    const left = all() - was, to = left > 0 ? from + (1 - from) * (here() - was) / left : shown;
    if (to > shown) moved(shown = Math.min(1, to));
  };
  const m = {
    get shown() { return shown; }, set shown(v) { shown = from = v; },
    get waits() { return [...parts].filter(([, p]) => p.f < 1).map(([n]) => n); },
    clear() { parts.clear(); shown = from = was = 0; },
    need(/** @type {string} */ name, w = FILE, size = 0) {
      if (parts.has(name)) return;
      const known = plan.sizes[name];
      from = shown; was = here();
      parts.set(name, { w: known ? known[0] / (kept ? 20 : 1) : w, f: 0, size: known?.[1] || size });
    },
    at(/** @type {string} */ name, /** @type {number} */ bytes, size = 0) {
      const p = parts.get(name); if (!p || !(p.size ||= size)) return;
      p.f = Math.max(p.f, Math.min(0.99, bytes / p.size)); look();
    },
    done(/** @type {string} */ name) { const p = parts.get(name); if (p && p.f < 1) { p.f = 1; look(); } },
    /** @template T @param {string} name @param {Promise<T>} promise @param {number} [w] @returns {Promise<T>} */
    wait(name, promise, w = 200) { m.need(name, w); return promise.finally(() => m.done(name)); },
    /** @param {string} name @param {Response} r @returns {Response} */
    count(name, r) {
      const p = parts.get(name); if (!p || !r.body || typeof TransformStream !== 'function') return r;
      // (a packed file says how long it is packed, and is read unpacked)
      const size = r.headers.get('Content-Encoding') ? 0 : +(r.headers.get('Content-Length') || 0); let n = 0;
      return new Response(r.body.pipeThrough(new TransformStream({ transform(b, c) { m.at(name, n += b.length, size); c.enqueue(b); } })), { headers: r.headers });
    },
  };
  return m;
}
const say = (/** @type {string} */ id, /** @type {string} */ plain) => root.S88L10n?.has?.(id) ? root.S88L10n.t(id) : plain; // (it may be the words that did not come)
const percent = (/** @type {number} */ n) => root.S88L10n?.percent ? root.S88L10n.percent(n) : n + '%';

// ======================================================================= as the page starts
let on = !!box, failed = false, /** @type {any} */ quiet = 0;
const way = /** @type {HTMLElement} */ (box?.querySelector('[role=progressbar]')), number = /** @type {HTMLElement} */ (box?.querySelector('output'));
/** the string and its number */
function put(/** @type {number} */ share, /** @type {number} */ n) {
  box?.style.setProperty('--p', share.toFixed(4));
  way.setAttribute('aria-valuenow', String(n)); way.setAttribute('aria-valuetext', number.textContent = percent(n));
}
const start = meter(share => {
  if (!on || failed) return;
  put(share, Math.min(99, Math.floor(share * 100)));
  waits();
});
/** words under the string, and the one thing to do @param {string} words */
function tell(words) {
  const p = /** @type {HTMLElement} */ (box?.querySelector('[role=alert]')), b = doc.createElement('button');
  if (p.firstChild?.nodeValue === words) return;
  b.type = 'button'; b.textContent = say('app-load-again', 'Try again'); b.onclick = () => root.location.reload();
  p.replaceChildren(words, b);
}
/** nothing new for long: it says so, and takes it back when something comes */
function waits() {
  clearTimeout(quiet);
  box?.querySelector('[role=alert]')?.replaceChildren();
  quiet = setTimeout(() => tell(say('app-load-slow', 'Still waiting. Check your connection.')), LONG);
}
if (box) {
  if (kept) box.classList.add('near'); // (it is there in half a second: the string waits a little longer before it shows itself)
  // (as far as it was when a part did not come and the page was asked for again: ui/index.html)
  try { start.shown = Math.min(0.9, +(root.sessionStorage.getItem('s88again') || 0)); } catch { /* (no storage) */ }
  if (start.shown) put(start.shown, Math.floor(start.shown * 100));
  try { // the side of the page that it begins at, and the browser at its side, as they will be (ui/lib/l10n/index.js, ui/surface.js)
    const lang = new URLSearchParams(root.location.search).get('lang') || root.localStorage.getItem('s88.lang') || root.navigator.language;
    if (/^(ar|ur)\b/i.test(lang)) html.dir = 'rtl';
    const view = JSON.parse(root.localStorage.getItem('s88_song_view') || '{}');
    if (view.side === false) box.classList.add('noside');
    if (view.sizes?.side) box.style.setProperty('--side', view.sizes.side + 'px');
  } catch { /* (then as it is the first time) */ }
  for (const f of plan.start) start.need(f);
  if (kept && plan.sizes[plan.parts]) start.need(plan.parts); // (ui/later.js kept())
  start.need('song', 100); start.need('page', 100);
  waits();
}
let opens = () => {}; const opened = /** @type {Promise<void>} */ (new Promise(r => { opens = r; }));
function open() {
  opens();
  if (!box || !on) return;
  on = false; clearTimeout(quiet); start.clear(); soon();
  const seen = +root.getComputedStyle(/** @type {HTMLElement} */ (way.parentElement)).opacity > 0.1 && !root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!seen) return box.remove();
  put(1, 100); box.classList.add('gone');
  setTimeout(() => box.remove(), 450);
}
function fail() {
  if (!box || !on) return false;
  if (failed) return true;
  failed = true; clearTimeout(quiet); box.classList.add('failed');
  tell(/^http/.test(root.location.protocol) ? say('app-load-failed', 'Stellate couldn’t load. Check your connection.')
      : say('app-load-broken', 'Stellate couldn’t load. If trying again doesn’t help, install it again.'));
  return true;
}

// ======================================================================= after that: a small line where the song's name is, or the room's
/** which of the names is in sight: the room's, the one at the head of a phone's tracks, or the one in the bar */
function where() {
  if (root.S88Rooms?.inRoom?.()) return 'room';
  const r = doc.querySelector('.rowtop .song')?.getBoundingClientRect();
  return r?.width && doc.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('.rowtop .song') ? 'name' : 'bar';
}
// One wait often brings the next (a song, then its sounds): it goes on until nothing has been waited for during a moment
const END = 'end', MOMENT = 250;
let /** @type {any} */ timer = 0, /** @type {any} */ resting = 0, /** @type {HTMLElement | null} */ line = null;
// (what stands on <html> is every element's to work out again, and bytes come in hundreds of pieces: it is told four times a second)
let telling = 0;
const told = () => {
  telling = 0;
  if (!line) return;
  html.style.setProperty('--coming', after.shown.toFixed(4));
  html.dataset.coming = where();
  line.setAttribute('aria-valuenow', String(Math.min(99, Math.floor(after.shown * 100))));
};
const after = meter(() => { if (line && !telling) telling = root.setTimeout(told, 250); });
const { need, done } = after, waited = () => after.waits.some(n => n !== END);
after.need = (name, w, size) => { need(END, 60); need(name, w, size); clearTimeout(resting); soon(); };
after.done = name => { done(name); clearTimeout(resting); if (!waited()) resting = setTimeout(rest, MOMENT); };
function soon() { if (!on && !timer && !line && waited()) timer = setTimeout(show, SOON); }
function show() {
  timer = 0;
  if (!waited()) return;
  line = doc.createElement('div');
  for (const [k, v] of Object.entries({ class: 'coming', role: 'progressbar', 'aria-label': say('app-loading', 'Loading'), 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.floor(after.shown * 100)) })) line.setAttribute(k, v);
  doc.body.append(line);
  delete html.dataset.came;
  told();
}
function rest() {
  clearTimeout(timer); timer = 0; line?.remove(); line = null; after.clear();
  html.dataset.came = ''; html.style.setProperty('--coming', '1');
  setTimeout(() => { if (!line) { delete html.dataset.coming; delete html.dataset.came; html.style.removeProperty('--coming'); } }, 300);
}
/** nothing is waited for, and the page has nothing to do: what nobody has asked for yet may come */
const atRest = async () => {
  for (let calm = 0; calm < 3;) { await new Promise(r => setTimeout(r, 150)); calm = on || waited() ? 0 : calm + 1; }
  await new Promise(r => (root.requestIdleCallback || root.setTimeout)(r, root.requestIdleCallback ? { timeout: 6000 } : 250));
};
let scriptsHere = () => {}; const scripts = /** @type {Promise<void>} */ (new Promise(r => { scriptsHere = r; }));

// ======================================================================= one place in the page, until its first picture is drawn
/** o: name, what is said of it; again, asks for it once more. at(share) is what of its files is here: the last tenth of the string
 * sounds on until gone(). fail(words, again) says why it will not come @param {{ name: string, again(): void }} o */
function place({ name, again }) {
  const el = doc.createElement('div'), p = doc.createElement('p'); let over = false;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let late;
  el.className = 'coming-in'; el.setAttribute('role', 'status');
  el.innerHTML = '<div><b></b><div class="string" role="progressbar" aria-valuemin="0" aria-valuemax="100"><u></u><svg viewBox="0 0 100 42" preserveAspectRatio="none"><path d="M0 21Q50 -27 100 21M0 21Q50 69 100 21"/><path d="M0 21Q50 -3 100 21M0 21Q50 45 100 21"/></svg><s></s></div></div>';
  /** @type {HTMLElement | null} */
  const string = el.querySelector('.string'), title = el.querySelector('b');
  if (!string || !title) throw new Error('the loading view has no string');
  title.textContent = name; string.setAttribute('aria-label', name); el.firstElementChild?.append(p);
  const words = (/** @type {string} */ text, go = again) => { const b = doc.createElement('button'); b.type = 'button'; b.textContent = say('app-load-again', 'Try again'); b.onclick = go; p.replaceChildren(text, b); };
  const view = {
    el,
    at(/** @type {number} */ share) {
      if (over) return;
      clearTimeout(late); p.replaceChildren();
      el.style.setProperty('--p', (share * 0.9).toFixed(4)); string.setAttribute('aria-valuenow', String(Math.floor(share * 90)));
      if (share < 1) late = setTimeout(() => words(say('app-load-slow', 'Still waiting. Check your connection.')), LONG);
    },
    gone() {
      over = true; clearTimeout(late);
      if (root.matchMedia('(prefers-reduced-motion: reduce)').matches) return el.remove();
      el.classList.add('gone'); setTimeout(() => el.remove(), 250);
    },
    fail(/** @type {string} */ text, go = again) { if (over) return; over = true; clearTimeout(late); el.classList.add('failed'); title.textContent = text; words('', go); },
  };
  view.at(0);
  return view;
}
root.S88Loading = { start, after, open, opened, fail, quiet: atRest, scripts, scriptsHere, place };
})(window);
