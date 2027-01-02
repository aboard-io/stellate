// THE PAGE'S START, ITS ROOMS AND ITS LESSONS, WITH NO BROWSER. The page opens on an empty song; a room or a lesson is opened from the
// library, in the menu at the left (open). The elements are those of tests/gestures/glass.mjs, with what the
// rooms ask of a document besides; the rooms are the page's own files, mounted by its own ui/rooms.js. A person sees the controls
// that can be pressed, in their order, and presses one by its key (data-k) or by its words.
//   const s = await screen(); s.start(); await s.open('learn:first'); s.see(); await s.tap('genre-house')
'use strict';
const fs = require('node:fs'), path = require('node:path');
const { house, page, need } = require('./house.cjs');
/** @param {string} s @returns {ScreenPart[]} */
const parts = s => { // one selector, as [tag, classes, attributes, not] and what stands between it and the one before
  /** @type {ScreenPart[]} */ const out = [];
  const re = /\s*([>\s])\s*|([\w*-]+)|\.([\w-]+)|#([\w-]+)|\[([\w-]+)(?:([\^$*]?)=(?:"([^"]*)"|'([^']*)'|([^\]]*)))?\]|:not\(([^)]*)\)|:([\w-]+)(?:\([^)]*\))?/gy;
  /** @type {ScreenPart} */ let one = { by: ' ', tests: [] };
  /** @type {RegExpExecArray | null} */ let m; re.lastIndex = 0; s = s.trim();
  while ((m = re.exec(s)) && m[0]) {
    const [, gap, tag, cls, id, key, how, a, b, c, not, state] = m;
    if (gap) { out.push(one); one = { by: gap === '>' ? '>' : ' ', tests: [] }; }
    else if (tag) { if (tag !== '*') one.tests.push(e => e.tagName === tag.toUpperCase()); }
    else if (cls) one.tests.push(e => e.classList.contains(cls));
    else if (id) one.tests.push(e => e.getAttribute('id') === id);
    else if (key) { const v = a ?? b ?? c; one.tests.push(e => { const x = e.getAttribute(key); return x != null && (v == null || (how === '^' ? x.startsWith(v) : how === '$' ? x.endsWith(v) : how === '*' ? x.includes(v) : x === v)); }); }
    else if (not) one.tests.push(e => !e.matches(not));
    else if (state === 'disabled') one.tests.push(e => !!e.disabled); else if (state === 'enabled') one.tests.push(e => !e.disabled);
    if (re.lastIndex >= s.length) break;
  }
  return [...out, one];
};
/** @type {Map<string, ScreenPart[][]>} */ const read = new Map();
const split = (/** @type {string} */ s) => { const was = read.get(s); if (was) return was; const now = s.split(/,(?![^([]*[)\]])/).map(parts); read.set(s, now); return now; };
/** @param {ScreenKid | null | undefined} k @returns {k is ScreenEl} */
const isEl = k => typeof k === 'object' && k !== null;
/** @param {ScreenEl | null} e @param {ScreenPart[]} l @param {number} [i] @returns {boolean} */
const fits = (e, l, i = l.length - 1) => { const p = l[i]; if (!e?.tagName || !p || !p.tests.every(t => t(e))) return false; if (!i) return true; if (p.by === '>') return fits(e.parentElement, l, i - 1); for (let up = e.parentElement; up; up = up.parentElement) if (fits(up, l, i - 1)) return true; return false; };

/** @param {object} d @returns {d is ScreenDoc} */
const isDoc = d => 'body' in d && 'createElement' in d && 'querySelector' in d;
/** @param {DeskSong} s @returns {s is ScreenSong} */
const isSong = s => 'progs' in s && 'sections' in s;
/** @param {DeskSession['C']} c @returns {c is ScreenCommands & DeskSession['C']} */
const isGraph = c => 'act' in c && 'labelOf' in c && !!c.help;
/** @param {HouseLibrary} l @returns {l is ScreenLibrary} */
const isLibrary = l => 'found' in l && 'shelves' in l && 'use' in l;

async function screen() {
  const { glass } = await import('../../tests/gestures/glass.mjs'), a = await house(), host = page();
  /** @type {{ doc: object }} */ const made = glass([]);
  const { doc } = made; if (!isDoc(doc)) throw Error('There is no page to draw in');
  /** @type {ScreenEl} */ const P = Object.getPrototypeOf(doc.body);
  const Thing = doc.body.constructor;
  /** @param {string} k @param {(this: ScreenEl) => unknown} get @param {(this: ScreenEl, v: unknown) => void} [set] */
  const own = (k, get, set) => Object.defineProperty(P, k, { configurable: true, get, ...(set && { set }) });
  const camel = (/** @type {string} */ k) => k.slice(5).replace(/-(\w)/g, (_, /** @type {string} */ c) => c.toUpperCase());
  const { setAttribute, append, removeAttribute } = P;
  /** @type {Partial<ScreenEl> & ThisType<ScreenEl>} */ const more = {
    setAttribute(k, v) { setAttribute.call(this, k, v); if (k.startsWith('data-')) this.dataset[camel(k)] = String(v); if (k === 'style') this.style.said = v; },
    getAttribute(k) { return k.startsWith('data-') ? this.dataset[camel(k)] ?? null : k === 'class' ? this.className : this.attrs[k] ?? null; }, hasAttribute(k) { return this.getAttribute(k) != null; },
    removeAttribute(k) { removeAttribute.call(this, k); if (k.startsWith('data-')) delete this.dataset[camel(k)]; }, toggleAttribute(k, on) { if (on ?? !this.hasAttribute(k)) this.setAttribute(k, ''); else this.removeAttribute(k); },
    matches(s) { return split(s).some(l => fits(this, l)); },
    querySelectorAll(s) {
      /** @type {ScreenEl[]} */ const out = [];
      const walk = (/** @type {ScreenEl} */ e) => { for (const k of e.children) { if (k.matches(s)) out.push(k); walk(k); } }; walk(this); return out; }, querySelector(s) { return this.querySelectorAll(s)[0] || null; },
    append(...kids) { append.call(this, ...kids); for (const k of kids) if (isEl(k) && (k.tagName === 'SCRIPT' || k.tagName === 'LINK')) { if (k.src) need(k.src); Promise.resolve().then(() => k.onload?.()); } }, appendChild(k) { this.append(k); return k; },
    insertBefore(k, at) { if (isEl(k)) k.remove(); const i = at === undefined ? -1 : this.childNodes.indexOf(at); this.childNodes.splice(i < 0 ? this.childNodes.length : i, 0, k); if (isEl(k)) k.parentElement = this; return k; },
    before(...l) { for (const k of l) this.parentElement?.insertBefore(k, this); }, after(...l) { const up = this.parentElement; if (!up) return; const next = up.childNodes[up.childNodes.indexOf(this) + 1]; for (const k of l) up.insertBefore(k, next); }, replaceWith(...l) { this.before(...l); this.remove(); },
    click() { this.dispatchEvent(new Said('click')); }, showModal() { this.open = true; }, close() { this.open = false; this.hear(new Said('close')); }, scrollIntoView() {}, scrollTo() {}, animate: () => ({ finished: Promise.resolve(), cancel() {}, addEventListener() {} }), checkVisibility: () => true,
    insertAdjacentHTML() {}, getContext: () => new Proxy({}, { get: (t, k) => Reflect.has(t, k) ? Reflect.get(t, k) : k === 'measureText' ? (() => ({ width: 8 })) : (() => ({ addColorStop() {} })) }), hasPointerCapture: () => false, cloneNode() { const e = doc.createElement(this.tagName); Object.assign(e.attrs, this.attrs); return e; },
  };
  Object.assign(P, more);
  own('className', function () { return this.attrs['class'] || ''; }, function (v) { for (const n of (this.attrs['class'] || '').split(/\s+/)) if (n) this.classList.remove(n); setAttribute.call(this, 'class', v); });
  for (const k of ['hidden', 'disabled', 'inert', 'required', 'checked']) own(k, function () { return this.attrs[k] != null; }, function (v) { if (v) this.attrs[k] = ''; else delete this.attrs[k]; });
  for (const k of ['type', 'title', 'id', 'href', 'name', 'placeholder', 'htmlFor']) own(k, function () { return this.attrs[k] || ''; }, function (v) { this.attrs[k] = String(v); });
  // (a picture is words of its own language: only the names in it are kept)
  own('innerHTML', function () { return this.html || ''; }, function (v) { this.html = String(v); this.childNodes = /<svg/.test(this.html) ? [doc.createElement('svg')] : /<(path|canvas)/.test(this.html) ? [] : [String(v).replace(/<[^>]+>/g, ' ')]; });
  own('firstElementChild', function () { return this.children[0] || null; }); own('lastElementChild', function () { return this.children.at(-1) || null; });
  own('nextElementSibling', function () { const l = this.parentElement?.children || []; return l[l.indexOf(this) + 1] || null; }); own('previousElementSibling', function () { const l = this.parentElement?.children || []; return l[l.indexOf(this) - 1] || null; });
  own('ownerDocument', () => doc); own('options', function () { return this.children; }); for (const k of ['clientWidth', 'offsetWidth', 'scrollWidth']) own(k, () => 390); for (const k of ['clientHeight', 'offsetHeight', 'scrollHeight']) own(k, () => 700);
  /** @implements {ScreenEvent} */
  const Said = class {
    button = 0; detail = 1; timeStamp = Date.now(); cancelable = true; defaultPrevented = false; stopped = false; stoppedNow = false;
    /** @param {string} type @param {{ pointerId?: number, clientX?: number, clientY?: number }} [more] */
    constructor(type, more) { this.type = type; Object.assign(this, more); } preventDefault() { this.defaultPrevented = true; } stopPropagation() { this.stopped = true; } stopImmediatePropagation() { this.stopped = this.stoppedNow = true; } };

  // ---- the window: the headless app's, and a document to draw in
  const W = globalThis;
  /** @type {Map<string, Set<(e: { type: string }) => void>>} */ const heard = new Map();
  const set = (/** @type {string} */ k, /** @type {unknown} */ v) => { Object.defineProperty(W, k, { value: v, configurable: true, writable: true }); };
  doc.getElementById = (/** @type {string} */ id) => doc.querySelector('#' + id); doc.documentElement = doc.body; doc.fonts = { ready: Promise.resolve() }; doc.createDocumentFragment = () => doc.createElement('fragment'); doc.createTextNode = String; doc.elementFromPoint = () => null; doc.hidden = false;
  const main = doc.createElement('main'); main.setAttribute('class', 'pl'); doc.body.append(main);
  set('document', doc); set('Element', Thing); set('HTMLElement', Thing); set('Node', Thing); set('innerWidth', 390); set('innerHeight', 844); set('devicePixelRatio', 2);
  set('matchMedia', (/** @type {string} */ q) => ({ matches: /max-width|coarse/.test(q), addEventListener() {}, removeEventListener() {} })); set('getComputedStyle', () => ({ fontSize: '16px', getPropertyValue: () => '' }));
  for (const k of ['ResizeObserver', 'IntersectionObserver', 'MutationObserver']) set(k, class { observe() {} unobserve() {} disconnect() {} });
  /** @typedef {(e: { type: string }) => void} Hears */
  set('addEventListener', (/** @type {string} */ k, /** @type {Hears} */ f) => { const l = heard.get(k) || new Set(); heard.set(k, l.add(f)); });
  set('removeEventListener', (/** @type {string} */ k, /** @type {Hears} */ f) => { heard.get(k)?.delete(f); });
  set('dispatchEvent', (/** @type {{ type: string }} */ e) => { for (const f of heard.get(e.type) || []) f(e); return true; });
  set('location', { hash: '', search: '', href: 'http://localhost/', hostname: 'localhost', protocol: 'http:', pathname: '/' }); set('history', { replaceState() {}, pushState() {} });
  /** @type {Map<string, string>} */ const kept = new Map(); set('localStorage', { getItem: (/** @type {string} */ k) => kept.get(k) ?? null, setItem: (/** @type {string} */ k, /** @type {unknown} */ v) => { kept.set(k, String(v)); }, removeItem: (/** @type {string} */ k) => { kept.delete(k); }, clear: () => kept.clear() });
  const files = W.fetch; set('fetch', async (/** @type {string} */ f, /** @type {RequestInit | undefined} */ o) => { try { const t = fs.readFileSync(path.join(__dirname, '../../ui', String(f)), 'utf8'); return { ok: true, text: async () => t, json: async () => JSON.parse(t) }; } catch { return files(f, o); } });
  let ids = 1e6; /** @type {Map<number, { f: () => void, ms: number, left: number }>} */ const every = new Map(); set('setInterval', (/** @type {() => void} */ f, /** @type {number} */ ms) => { every.set(++ids, { f, ms, left: ms }); return ids; }); set('clearInterval', (/** @type {number} */ id) => { every.delete(id); });
  set('requestAnimationFrame', () => 0); set('cancelAnimationFrame', () => {});

  // ---- what the page lends its rooms
  const { A, C, M } = a; let bars = 0, playing = false;
  /** @type {{ rooms: string[], refused: string[] }} */ const ran = { rooms: [], refused: [] };
  /** @type {Promise<void> | null} */ let coming = null;
  /** @type {ScreenRoom | null | undefined} */ let room = null;
  /** @type {ScreenEl | null} */ let box = null;
  /** a person's ears are not here: what would be heard is said to be */
  const player = { on: true, play: async () => true, change() {}, stop() {}, end() {}, status: null };
  host.S88Audition.player = () => ({ ...player }); Object.assign(host.S88Audition.page, player);
  /** the room in front is left */
  const leave = () => { room?.close?.(); box?.remove(); room = null; box = null; g.entered = ''; };
  const /** @type {ScreenPage} */ g = Object.assign(a.g, {
    tick: 0, TR: { loop: {} }, tr: a.g.track, sections: () => M.song.sections, playing: () => playing, play() { playing = !playing; }, secStart: (/** @type {number} */ k) => M.song.sections.slice(0, k).reduce((n, q) => n + q.bars, 0), secBars: (/** @type {DeskSong['sections'][number]} */ q) => q.bars, secName: (/** @type {number} */ k) => host.S88Edits.sceneOf(M.song, k)?.name || '',
    nice: (/** @type {unknown} */ v) => { const s = String(v ?? ''); return s === s.toUpperCase() ? s[0] + s.slice(1).toLowerCase() : s; }, browse: a.library, lendBar: () => ({ end() {}, wrote() {}, changed() {} }), paint() { room?.paint?.(); g.painted?.(); },
    act: (/** @type {string} */ id, /** @type {object | undefined} */ args) => C.exec(id, args), set: (/** @type {string} */ id, /** @type {unknown} */ value, /** @type {object | undefined} */ args) => C.exec(id, { ...args, value }), color: () => '#888', tint: () => '#eee', barNow: () => bars, song: () => M.song, keep: (/** @type {() => unknown} */ f) => f(), seen() {}, N: { run: (/** @type {string} */ id, /** @type {object | undefined} */ args) => C.exec(id, args, { at: { track: g.U.t, section: g.U.k, pattern: g.patAt(g.U.k, g.U.t) } }) },
    leave,
    async enter(/** @type {string} */ id) { leave(); ran.rooms.push(id); g.entered = id; box = doc.createElement('section'); box.setAttribute('class', 'room'); main.append(box); host.S88Rooms.opened(''); const at = box; coming = host.S88Rooms.mount(id, at, g).then(r => { if (box === at) { room = r; r?.paint?.(); } }); return coming; },
    find(/** @type {string} */ id) { g.entered = 'library/' + id; },
  });
  const finder = { shut: true, open() {}, close() {}, put() {} };
  host.S88Surface = { page: { g, leave: () => g.leave(), enter: (/** @type {string} */ id) => g.enter(id), visit() {} }, get room() { return room; }, finder, app: { shell: { name: 'classic' } }, whole: true };
  A.nav ||= { song() {}, view() {}, library() {} };
  set('S88Faults', { warn() {}, error(/** @type {string} */ t, /** @type {unknown} */ e) { throw e || Error(t); }, command(/** @type {unknown} */ e) { throw e; }, did() {} }); host.S88Keymaps ||= { match: () => '', announce() {} };
  host.S88Daw = { hasDraft: false, plug() {}, get ui() { return g.U; }, g };
  delete host.S88Plain; for (const f of ['music-labels', 'kit/icons', 'kit/plain', 'kit/controls', 'rooms', 'home']) need(f);
  const { SCREEN } = a; void SCREEN;

  /** what can be pressed now: { k, words, el } */
  const roots = () => [doc.querySelector('dialog') || doc.body];
  const shown = (/** @type {ScreenEl | null} */ x) => { for (; x; x = x.parentElement) if (x.hidden || x.tagName === 'DIALOG' && x.open === false) return false; return true; };
  /** what is read, a space between one element and the next */
  /** @type {(e: ScreenKid) => string} */ const text = e => (!isEl(e) ? String(e) : e.hidden || e.getAttribute('aria-hidden') === 'true' ? '' : e.childNodes.map(text).join(' '));
  const see = () => roots().flatMap(r => r.querySelectorAll('button, [role=button], [role=option], [role=menuitem], [role=gridcell], select, input, summary, a')).filter(e => !e.disabled && shown(e))
    .map(el => ({ el, k: el.dataset.k || el.dataset.id || '', words: (el.getAttribute('aria-label') || text(el) || el.placeholder || '').replace(/\s+/g, ' ').trim() }));
  const settle = async (n = 6) => { a.H.wait(20); await coming; for (let i = 0; i < n; ++i) { a.H.wait(60); await new Promise(r => setImmediate(r)); } };
  const what = (/** @type {string | ((x: ScreenPress) => boolean)} */ q) => { const l = see(); return typeof q === 'function' ? l.find(q) : l.find(x => x.k === q) || l.find(x => x.words.toLowerCase() === q.toLowerCase()) || l.find(x => x.words.toLowerCase().includes(q.toLowerCase())); };
  /** @type {Set<string>} */ const known = new Set();
  /** a finger on it. What can be seen is read down to it first */
  async function tap(/** @type {string | ((x: ScreenPress) => boolean)} */ q) {
    const l = see(), it = what(q); if (!it) { ran.refused.push(String(q)); throw Error(`${q} is not on the screen. There is ${l.map(x => x.k || x.words).join(', ').slice(0, 600)}`); }
    // (what was read once is not read again, and a grid is two things: a row and a column)
    const name = (/** @type {ScreenPress} */ x) => x.k + x.words, grid = (/** @type {ScreenPress} */ x) => /(\d\.|[a-z]-)\d+(-\d+)?$/.test(x.k) && !/^(idea|genre)/.test(x.k);
    for (const x of l) { if (x.el === it.el) break; if (!grid(x) && !known.has(name(x))) { known.add(name(x)); a.rows++; } }
    known.add(name(it)); a.rows += grid(it) ? 2 : 1;
    a.button(it.k || it.words.slice(0, 30), () => { it.el.dispatchEvent(new Said('pointerdown', { pointerId: 1, clientX: 1, clientY: 1 })); it.el.dispatchEvent(new Said('pointerup', { pointerId: 1 })); it.el.dispatchEvent(new Said('click')); });
    await settle(); return it;
  }
  /** somebody opens the menu at the left, a shelf of the library and the row of the thing @param {string} id */
  async function open(id) {
    for (const k of ['menu', 'shelf', 'row']) a.button(k, () => {}, 30, 24);
    await g.enter(id); await settle();
  }
  const words = () => roots().map(text).join(' ').replace(/\s+/g, ' ').trim();
  /** somebody else sits down: nothing kept of the one before */
  const anew = () => { g.leave(); localStorage.clear(); doc.querySelector('dialog')?.remove(); host.S88TutorialCard?.close?.(); a.fresh(); known.clear(); playing = false; bars = 0; ran.rooms.length = ran.refused.length = 0; };
  /** time goes by, and the song with it when it plays @param {number} ms */
  const pass = async ms => { for (let n = 0; n < ms; n += 100) { if (playing) bars += 100 * M.song.bpm / 240000; a.H.wait(100); for (const q of [...every.values()]) if ((q.left -= 100) <= 0) { q.left += Math.max(100, q.ms); q.f(); } if (n % 1000 === 0) await new Promise(r => setImmediate(r)); } };
  const { library } = a;
  if (!isGraph(C) || !isLibrary(library)) throw Error('The app is not whole');
  const song = () => { const s = M.song; if (!isSong(s)) throw Error('There is no song'); return s; };
  return { ...a, g, C, library, song, open, pass, rewind() { bars = 0; }, get rows() { return a.rows; }, set rows(n) { a.rows = n; }, get looks() { return a.looks; }, set looks(n) { a.looks = n; }, anew, doc, main, see, tap, what, words, settle, ran, Said, /** a visit with nothing kept of one before: the page opens on an empty song */ start() { const inPlugin = host.__S88_APP__; host.__S88_APP__ = null; host.S88Start.prepare(g).ready(); host.__S88_APP__ = inPlugin; }, get room() { return room; }, get playing() { return playing; }, set playing(v) { playing = v; } };
}
module.exports = { screen };
