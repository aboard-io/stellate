// A plug-in's page and the shell under it (plugins/PluginShell.cpp): what the page asks and is told, its head (name, presets, how
// loud it is) and the keys along its foot. A kind of plug-in adds its face: S88Face.mount(el, page), in the file of its kind.
//   page.about         plugin.json: name, params, presets
//   page.p             where each parameter stands, 0 to 1
//   page.turn(i, x)    turns one; the host hears of it
//   page.song, .doc    the song as it was opened; page.edit([[path, value], ...], doc) changes it, and the page's own copy with
//                      it: the shell takes both or neither, and neither when the preset has changed since (page.changes); page.replace(song, doc) puts another there
//   page.ask(command, ...)  -> a promise of its answer          page.note(key, velocity)   0 lets go
// A face may have: opened() (another song), moved(i) (a parameter moved by the host), tick(now).
(function (root) {
'use strict';
const msg = root.S88L10n.t;
// A page behind another window is given no frames, and a program may open a plug-in there: it is drawn by a clock until its first frame
// comes, so that it is never seen empty. (Fifty times at most.)
const asked = root.requestAnimationFrame.bind(root); let shown = false, early = 50;
root.requestAnimationFrame = f => { if (shown || early <= 0) return asked(f); --early; let done = false; const once = t => { if (!done) { done = true; f(t); } }; setTimeout(() => once(root.performance.now()), 60); return asked(t => { shown = true; once(t); }); };
const about = root.S88Plugin, P = root.S88Plain, { h } = P, doc = root.document, at = id => doc.getElementById(id), native = root.__JUCE__ && root.__JUCE__.backend;
for (const f of Object.keys(root.S88PluginFiles || {})) { const was = root.fetch; root.fetch = (u, ...o) => (String(u).endsWith(f) ? Promise.resolve(new Response(root.S88PluginFiles[f])) : was.call(root, u, ...o)); }
doc.documentElement.style.setProperty('--own', about.accent); Object.assign(P.ICONS, { play: 'M7 4l13 8-13 8z', stop: 'M6 6h12v12H6z' }); root.S88Errors = []; root.addEventListener('error', ev => root.S88Errors.push(String(ev.message))); root.addEventListener('unhandledrejection', ev => root.S88Errors.push(String(ev.reason && ev.reason.message || ev.reason)));
/** what runs over the edge of the window, for the check (plugins/check.mm) */
root.S88Cut = () => { const out = []; for (const e of doc.querySelectorAll('#head *, #foot *, .sets *, .md-mics *, .fx-pic, .rk-case, .dm-frame, .wd-sheet')) { const r = e.getBoundingClientRect(); if (r.width && getComputedStyle(e).position !== 'fixed' && (r.right > innerWidth + 1.5 || r.bottom > innerHeight + 1.5 || r.left < -1.5 || r.top < -1.5)) { out.push((e.className.baseVal ?? e.className) || e.tagName); if (out.length > 5) break; } } return out; };

let next = 0; const waiting = new Map(); if (native) native.addEventListener('__juce__complete', ({ promiseId, result }) => { const f = waiting.get(promiseId); waiting.delete(promiseId); if (f) f(result); });
/** with no shell under it (a browser, for a look at the page) the first preset answers, and nothing sounds */
const alone = (() => { let bank = null, n = 0, p = null; const load = async i => { bank = bank || (await (await fetch('bank.txt')).text()).trim().split('\n').map(l => JSON.parse(l)); n = i; p = bank[i].p.slice(); };
  return async (cmd, a, b) => { if (!p) await load(0); if (cmd === 'preset') { await load(a); alone.changes++; } if (cmd === 'turn') p[a] = b; if (cmd === 'open') return { song: JSON.stringify(bank[n].song), doc: bank[n].doc ? JSON.stringify(bank[n].doc) : '', p, program: n, changes: alone.changes }; if (cmd === 'wdGetState') return JSON.stringify(bank[n].song); if (cmd === 'look') return { p, program: n, changes: alone.changes, loud: 0, hold: false }; return ''; }; })(); alone.changes = 1;
const ask = (cmd, ...args) => (native ? new Promise(ok => { const id = ++next; waiting.set(id, ok); native.emitEvent('__juce__invoke', { name: 's88', params: [cmd, ...args], resultId: id }); }) : alone(cmd, ...args));

const held = new Map(), page = { about, p: about.params.map(() => 0), song: null, doc: null, program: 0, changes: -1, hold: false, ask, native: !!native,
  turn(i, x) { page.p[i] = x; hands.set(i, performance.now()); ask('turn', i, x, page.changes); if (face.moved) face.moved(i, true); },
  edit(list, d) { if (d) page.doc = d; const some = !!(list && list.length); if (some || d) ask('change', page.changes, some ? JSON.stringify(list) : '', '', d ? JSON.stringify(d) : ''); },
  /** parameter I was turned to X on the page, and the shell hears of it another way */
  mine(i, x) { page.p[i] = x; hands.set(i, performance.now()); },
  replace(song, d) { page.doc = d; ask('change', page.changes, '', JSON.stringify(song), JSON.stringify(d)); },
  note(k, v) { if (v) held.set(k, 1); else held.delete(k); ask('note', k, v); }, off() { for (const k of [...held.keys()]) page.note(k, 0); },
  /** how a parameter reads at X */
  text(i, x) { const q = about.params[i], v = page.real(i, x), n = q.names && q.names[Math.round(v - q.min)]; if (n != null) return n; if (q.unit === 'ms') return v >= 1000 ? (v / 1000).toFixed(2) + ' s' : Math.round(v) + ' ms'; if (q.unit === 'Hz') return v >= 1000 ? (v / 1000).toFixed(1) + ' kHz' : v.toFixed(v < 10 ? 1 : 0) + ' Hz'; return (Math.abs(v) >= 100 || q.unit === '%' ? Math.round(v) : v.toFixed(1)) + (q.unit === '%' ? '%' : q.unit ? ' ' + q.unit : ''); },
  real(i, x) { const { min: a, max: b, curve: c } = about.params[i]; return c === 'log' ? a * Math.pow(b / a, x) : c === 'square' ? a + (b - a) * x * x : a + (b - a) * x; },
  /** a control for parameter I, as the app draws one */
  control(i, o = {}) { const q = about.params[i], n = q.names && q.names.length, e = root.S88Controls.control({ id: 'p' + i, k: o.k || '', label: o.label || q.name, about: o.about || q.name, value: page.p[i] * 1000, min: 0, max: 1000, step: n > 1 ? 1000 / (n - 1) : 5, def: page.first ? page.first[i] * 1000 : null, format: v => page.text(i, v / 1000), set: v => page.turn(i, v / 1000), ...o.with }); e.param = i; controls.add(e); return e; },
  /** one of a few, as a row of words */
  choice(i, label, told) { const q = about.params[i], box = h('div', { class: 'pick' }); const draw = () => box.replaceChildren(...(told ? [told] : []), P.choice(label || q.name, q.names.map((n, k) => [k, n]), Math.round(page.p[i] * (q.names.length - 1)), k => { page.turn(i, k / (q.names.length - 1)); draw(); })); box.sees = draw; box.param = i; controls.add(box); draw(); return box; } };
const hands = new Map(), controls = new Set(), face = root.S88Face = root.S88Face || {}; root.S88Page = page;

// ---- the head
const which = h('button', { type: 'button', class: 'pl-b which', 'aria-haspopup': 'menu', title: msg('plugin-presets') }), loud = h('i'), step = d => pick((page.program + d + about.presets.length) % about.presets.length);
const pick = page.pick = async i => { page.off(); await ask('preset', i); await open(); };
which.onclick = () => { const box = P.menu(which, about.presets.map((n, i) => ({ label: n, on: i === page.program, go: () => pick(i) })), { label: msg('plugin-presets') }); const cols = Math.ceil(about.presets.length / 14); if (cols > 1) { box.classList.add('presets'); box.style.setProperty('--cols', cols); } const r = which.getBoundingClientRect(), W = about.size[0]; box.style.left = Math.max(8, Math.min(r.left / z, W - box.offsetWidth - 8)) + 'px'; box.style.top = '60px'; };
const arrow = (d, name, icon) => h('button', { type: 'button', class: 'pl-b pl-q', 'aria-label': name, title: name, onclick: () => step(d) }, P.icon(icon, 18));
function head() { at('head').replaceChildren(h('h1', null, about.name), h('span', { class: 'gap' }), h('div', { class: 'set' }, arrow(-1, msg('plugin-preset-before'), 'back1'), which, arrow(1, msg('plugin-preset-next'), 'fwd')), h('div', { class: 'loud', title: msg('plugin-loud') }, loud)); }

// ---- the keys: a mouse, a finger, or the letters of the computer's own keyboard
const BLACK = [1, 3, 6, 8, 10], ROW = 'awsedftgyhujkolp;'; let low = about.low || 36, board = null; const WHITE = 29;
function keys() {
  let n = low, x = 0; const list = []; while (x < WHITE) { if (!BLACK.includes(n % 12)) list.push([n, x++, 0]); else list.push([n, x, 1]); ++n; }
  board = h('div', { class: 'board', role: 'group', 'aria-label': msg('plugin-keys') }, list.map(([k, a, b]) => h('i', { class: b ? 'b' : 'w', 'data-n': k, style: b ? { left: (a - 0.31) / WHITE * 100 + '%', width: 0.62 / WHITE * 100 + '%' } : { left: a / WHITE * 100 + '%', width: 100 / WHITE + '%' } }, !b && k % 12 === 0 && h('em', null, 'C' + (k / 12 - 1)))));
  let now = 0; const over = ev => { const q = doc.elementFromPoint(ev.clientX, ev.clientY); return q && q.closest('.board') === board ? +q.closest('[data-n]')?.dataset.n || 0 : 0; }, to = (n, ev) => { if (n === now) return; if (now) press(now, 0); now = n; if (n) { const r = board.querySelector(`[data-n="${n}"]`).getBoundingClientRect(); press(n, Math.round(48 + 76 * Math.min(1, (ev.clientY - r.top) / r.height))); } };
  board.addEventListener('pointerdown', ev => { ev.preventDefault(); board.setPointerCapture(ev.pointerId); to(over(ev), ev); }); board.addEventListener('pointermove', ev => { if (board.hasPointerCapture(ev.pointerId)) to(over(ev), ev); }); for (const t of ['pointerup', 'pointercancel']) board.addEventListener(t, ev => to(0, ev));
  const by = d => () => { low = Math.max(12, Math.min(72, low + d)); page.off(); keys(); }, b = (d, n, i) => h('button', { type: 'button', 'aria-label': n, title: n, onclick: by(d) }, P.icon(i, 18));
  at('foot').replaceChildren(h('div', { class: 'keys' }, h('div', { class: 'oct' }, b(12, msg('plugin-octave-up'), 'up'), b(-12, msg('plugin-octave-down'), 'down')), board));
}
const press = (n, v) => { page.note(n, v); const e = board && board.querySelector(`[data-n="${n}"]`); if (e) e.classList.toggle('on', !!v); };
if (!['effect', 'drums'].includes(about.kind)) { const down = new Map(); doc.addEventListener('keydown', ev => { if (ev.repeat || ev.metaKey || ev.ctrlKey || ev.altKey || ev.target.closest('input, select, textarea')) return; const i = ROW.indexOf(ev.key.toLowerCase()); if (i < 0 || down.has(ev.code)) return; const n = low + 12 + i; down.set(ev.code, n); press(n, 96); });
  doc.addEventListener('keyup', ev => { const n = down.get(ev.code); if (n != null) { down.delete(ev.code); press(n, 0); } }); root.addEventListener('blur', () => { down.clear(); page.off(); board && board.querySelectorAll('.on').forEach(e => e.classList.remove('on')); }); }

// ---- the window's size: a page is drawn at one size (plugin.json's) and is scaled whole. A real panel fits itself, so there it is only the head and the foot
const own = ['rack', 'drums', 'drone', 'west'].includes(about.kind); let z = 1;
const fit = () => { z = page.z = innerWidth / about.size[0]; doc.documentElement.style.setProperty('--z', z); const b = doc.body.style; if (own) { at('head').style.zoom = at('foot').style.zoom = z; return; } b.width = about.size[0] + 'px'; b.height = about.size[1] + 'px'; b.transformOrigin = '0 0'; b.transform = z === 1 ? '' : `scale(${z})`; };
root.addEventListener('resize', fit); fit();

// ---- what the shell has: opened whole when another song is there, looked at 30 times a second otherwise
let busy = false;
async function open() {
  const o = await ask('open'); if (!o) return; page.song = o.song ? JSON.parse(o.song) : null; page.doc = o.doc ? JSON.parse(o.doc) : null; page.p = o.p.slice(); page.first = page.first && page.program === o.program ? page.first : o.p.slice(); page.program = o.program; page.changes = o.changes;
  which.replaceChildren(h('span', null, about.presets[page.program])); for (const e of controls) if (!e.isConnected) controls.delete(e); if (face.opened) face.opened(); sees();
}
const sees = () => { for (const e of controls) if (e.sees) e.sees(page.p[e.param] * 1000); };
async function look() {
  if (busy) return; busy = true;
  try { const o = await ask('look'); if (!o) return; if (o.changes !== page.changes) { await open(); return; } page.hold = o.hold; loud.style.transform = `scaleX(${o.loud > 0.001 ? Math.max(0, Math.min(1, 1 + Math.log10(o.loud) * 20 / 48)).toFixed(3) : 0})`; const now = performance.now();
    o.p.forEach((x, i) => { if (Math.abs(x - page.p[i]) < 1e-5 || now - (hands.get(i) || -1e4) < 350) return; page.p[i] = x; for (const e of controls) if (e.param === i && e.sees) e.sees(x * 1000); if (face.moved) face.moved(i, false); }); page.loud = o.loud; } finally { busy = false; }
}
const frame = now => { if (face.tick && (!doc.hidden || !shown)) face.tick(now); requestAnimationFrame(frame); };
doc.addEventListener('contextmenu', ev => ev.preventDefault());
root.addEventListener('load', async () => { doc.body.prepend(P.defs()); head(); if (about.keys !== false && !['effect', 'west', 'drums'].includes(about.kind) && !about.ownKeys) keys(); page.keysOf = keys; await open(); if (face.mount) { await face.mount(at('face'), page); } setInterval(look, 33); requestAnimationFrame(frame); root.S88Ready = true; });
})(window);
