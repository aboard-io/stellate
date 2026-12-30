// A plug-in's page and the shell under it (plugins/PluginShell.cpp): what the page asks and is told, its head (name, presets, how
// loud it is) and the keys along its foot. A kind of plug-in adds its face: S88Face.mount(el, page), in the file of its kind.
//   page.about         plugin.json: name, params, presets
//   page.p             where each parameter stands, 0 to 1
//   page.turn(i, x)    turns one; the host hears of it
//   page.song, .doc    the song as it was opened; page.edit([[path, value], ...], doc, turned) changes it, and the page's own copy with
//                      it: the shell takes both or neither, and neither when the preset has changed since (page.changes); page.replace(song, doc, turned) puts another there.
//                      TURNED: page.turned(song), the parameters a hand moved by it: the host hears of those, and every other stays where the host has it
//   page.ask(command, ...)  -> a promise of its answer          page.note(key, velocity)   0 lets go
// A face may have: opened() (another song), moved(i) (a parameter moved by the host), tick(now).
(function (win) {
'use strict';
/** @param {Window} w @returns {w is Window & PlugWindow} */
function ready(w) { return 'S88Plain' in w; }
if (!ready(win)) throw Error('Missing S88Plain');
const root = win;
const msg = root.S88L10n.t;
// A page behind another window is given no frames, and a program may open a plug-in there: it is drawn by a clock until its first frame
// comes, so that it is never seen empty. (Fifty times at most.)
const asked = root.requestAnimationFrame.bind(root); let shown = false, early = 50;
root.requestAnimationFrame = f => { if (shown || early <= 0) return asked(f); --early; let done = false; const once = (/** @type {number} */ t) => { if (!done) { done = true; f(t); } }; setTimeout(() => once(root.performance.now()), 60); return asked(t => { shown = true; once(t); }); };
const V = root.S88PluginMoves, about = root.S88Plugin, P = root.S88Plain, { h } = P, doc = root.document, at = (/** @type {string} */ id) => {
  const e = doc.getElementById(id);
  if (!e) throw Error(id);
  return e;
}, bridge = root.webkit?.messageHandlers?.s88, native = bridge || root.S88LegacyBridge;
for (const f of Object.keys(root.S88PluginFiles || {})) { const was = root.fetch; root.fetch = (u, ...o) => (String(u).endsWith(f) ? Promise.resolve(new Response(root.S88PluginFiles[f])) : was.call(root, u, ...o)); }
doc.documentElement.style.setProperty('--own', about.accent); Object.assign(P.ICONS, { play: 'M7 4l13 8-13 8z', stop: 'M6 6h12v12H6z' }); root.S88Errors = []; root.addEventListener('error', ev => root.S88Errors.push(String(ev.message))); root.addEventListener('unhandledrejection', ev => root.S88Errors.push(String(ev.reason && ev.reason.message || ev.reason)));
/** what runs over the edge of the window, for the check (plugins/check.mm) */
root.S88Cut = () => {
  const out = [];
  // The grid and detail drawers scroll inside the family viewport.
  const faces = '.family, .family:not(:has(.route)) .strip > *, .sound-art, .route, .lab-view';
  const edges = '#head *, #foot *, .sets *, .md-mics *, .fx-pic, .rk-case, .dm-frame, .wd-sheet';
  for (const e of doc.querySelectorAll(edges+', '+faces)) {
    const r=e.getBoundingClientRect();
    if (!r.width || getComputedStyle(e).position==='fixed') continue;
    if (r.right>innerWidth+1.5 || r.bottom>innerHeight+1.5 || r.left< -1.5 || r.top< -1.5) {
      out.push((e instanceof SVGElement ? e.className.baseVal : e.className) || e.tagName);
      if (out.length>5) break;
    }
  }
  return out;
};

/** with no shell under it (a browser, for a look at the page) the first preset answers, and nothing sounds */
const alone = (() => {
  /** @type {PlugBank[]} */
  let bank = [];
  /** @type {number[]} */
  let p = [];
  let n = 0, changes = 1;
  const load = async (/** @type {number} */ i) => { if (!bank.length) bank = (await (await fetch('bank.txt')).text()).trim().split('\n').map(l => JSON.parse(l)); n = i; const preset=bank[i]; if (!preset) throw Error(String(i)); p = preset.p.slice(); };
  return async (/** @type {string} */ cmd, a=0, b=0) => { if (!bank.length) await load(0); if (cmd === 'preset') { await load(a); changes++; } if (cmd === 'turn') p[a] = b; if (cmd === 'open') return { song: JSON.stringify(bank[n]?.song), doc: bank[n]?.doc ? JSON.stringify(bank[n]?.doc) : '', map: bank[n]?.map ? JSON.stringify(bank[n]?.map) : '', p, program: n, changes: changes }; if (cmd === 'wdGetState') return JSON.stringify(bank[n]?.song); if (cmd === 'look') return { p, program: n, changes: changes, loud: 0, hold: false }; return ''; }; })();
/** @overload @param {'open'} cmd @returns {Promise<PlugState>} */
/** @overload @param {'look'} cmd @returns {Promise<PlugLook>} */
/** @overload @param {'tapPoll'} cmd @returns {Promise<string>} */
/** @overload @param {'tapWatch'} cmd @param {number} place @param {number} index @param {number} slot @param {number} kind @returns {Promise<{id:number}>} */
/** @overload @param {string} cmd @param {unknown} [a] @param {unknown} [b] @param {unknown} [c] @param {unknown} [d] @param {unknown} [e] @param {unknown} [f] @returns {Promise<unknown>} */
/** @param {string} cmd @param {...unknown} args @returns {Promise<unknown>} */
function ask(cmd, ...args) { return native ? native.postMessage([cmd, ...args]) : alone(cmd, Number(args[0]), Number(args[1])); }

// A hand can move several parameters through a picture, the panel or
// a plain control. Capture each on first change until release or cancel.
const gestures = new Map(), gripping = new Set();
/** @type {number|string|undefined} */
let current;
/** @param {number|string} key @param {EventTarget|null} target */
function begin(key, target) {
  if (!gestures.has(key)) gestures.set(key, new Set());
  current = key;
  for (let node = target; node; node = Reflect.get(node,'parentNode')) {
    const param = Reflect.get(node,'param');
    if (Number.isInteger(param)) { grip(param); break; }
  }
}
/** @param {number} i */
function grip(i) {
  const group = gestures.get(current);
  if (!group || group.has(i)) return;
  group.add(i);
  if (!gripping.has(i)) ask('grip', i, 1);
  gripping.add(i);
}
/** @param {number|string} key */
function end(key) {
  const group = gestures.get(key);
  gestures.delete(key);
  for (const i of group || []) {
    if ([...gestures.values()].some(g => g.has(i))) continue;
    gripping.delete(i);
    ask('grip', i, 0);
  }
  if (current === key) current = [...gestures.keys()].pop();
}
root.addEventListener('pointerdown', e => begin(e.pointerId, e.target), true);
root.addEventListener('pointermove', e => { if (gestures.has(e.pointerId)) current = e.pointerId; }, true);
for (const name of /** @type {const} */ (['pointerup', 'pointercancel', 'lostpointercapture']))
  root.addEventListener(name, e => setTimeout(() => end(e.pointerId), 0), true);
root.addEventListener('keydown', e => {
  if (/^(Arrow|Page|Home|End|Enter)/.test(e.key)) begin(e.code, e.target);
}, true);
root.addEventListener('keyup', e => end(e.code), true);
root.addEventListener('blur', () => { for (const key of gestures.keys()) end(key); });
function focus() {
  const target = doc.activeElement;
  if (bridge) ask('focus', !!target?.matches('input,textarea,select,[contenteditable=true]'),
    !['drums','effect'].includes(about.kind) ? ROW : '', !!target?.matches('button,a[href],[tabindex],[role=slider]'));
}
for (const name of ['focusin', 'focusout']) doc.addEventListener(name, () => queueMicrotask(focus));
root.addEventListener('load', focus);

const held = new Map();
/** @type {PlugPage} */
const page = {
  param(i) { const q=about.params[i]; if (!q) throw Error('Unknown parameter '+i); return q; },
  about, p: about.params.map(() => 0), song: null, doc: null, program: 0, changes: -1, hold: false, ask, native: !!native,
  turn(i, x) { grip(i); page.p[i] = x; hands.set(i, performance.now()); ask('turn', i, x, page.changes); if (face.moved) face.moved(i, true); },
  /** turned by something other than its knob, which goes with it */
  move(i, x) { page.turn(i, x); for (const e of controls) if (e.param === i && e.sees) e.sees(x * 1000); },
  edit(list, d, turned = [], map = null) { if (d) page.doc = d; if (map) page.map = map; const some = !!(list && list.length); if (some || d || turned.length) ask('change', page.changes, some ? JSON.stringify(list) : '', '', d ? JSON.stringify(d) : '', JSON.stringify(turned), map ? JSON.stringify(map) : ''); },
  /** parameter I was turned to X on the page, and the shell hears of it another way */
  mine(i, x) { grip(i); page.p[i] = x; hands.set(i, performance.now()); },
  replace(song, d, turned = [], map = null) { page.doc = d; if (map) page.map = map; ask('change', page.changes, '', JSON.stringify(song), JSON.stringify(d), JSON.stringify(turned), map ? JSON.stringify(map) : ''); },
  note(k, v) { if (v) held.set(k, 1); else held.delete(k); ask('note', k, v); }, off() { for (const k of [...held.keys()]) page.note(k, 0); },
  /** how a parameter reads at X */
  text(i, x) { return V.text(page.param(i), x); },
  real(i, x) { return V.real(page.param(i), x); },
  /** the parameters that SONG has elsewhere than they stand, as [[which, where it has it], ...], and they are there from now on. NEAR: how
   *  far off a place in the song a face may write it (one that keeps whole numbers: a half) */
  turned(song, near = 0) { const read = new Map();
    /** @type {[number,number][]} */
    const out = []; about.params.forEach((q, i) => { const s = page.sets(i)[0]; if (!s) throw Error(q.name); const x = V.stands(q, song, s, read); if (x < 0) return; if (s.by) { const from = read.get(V.at(song, s.path)); if (V.value(q, s, Number(page.p[i]), from) === V.at(from, s.sub || [])) return; } const span = Math.abs(Number(s.t.at(-1)) - Number(s.t[0])); if (Math.abs(x - V.snap(q, Number(page.p[i]))) > Math.max(4e-4, near / span + 1e-9)) { out.push([i, x]); page.mine(i, x); } }); for (const [i, x] of out) for (const e of controls) if (e.param === i && e.sees) e.sees(x * 1000); return out; },
  /** the places parameter I moves in this song */
  sets(i) { const q = page.param(i); return (page.map && q.key && page.map[q.key]) || q.sets; },
  /** a control for parameter I, as the app draws one */
  control(i, o = {}) { const q = page.param(i), n = q.names?.length || 0, e = root.S88Controls.control({ id: 'p' + i, k: o.k || '', label: o.label || q.name, about: o.about || q.name, value: Number(page.p[i]) * 1000, min: 0, max: 1000, step: n > 1 ? 1000 / (n - 1) : 5, def: page.first ? Number(page.first[i]) * 1000 : null, format: v => page.text(i, v / 1000), set: v => page.turn(i, v / 1000), ...o.with }); e.param = i; controls.add(e); return e; },
  /** one of a few, as a row of words */
  choice(i, label, told) { const q = page.param(i), box = h('div', { class: 'pick' }); const names = q.names; if (!names) throw Error(q.name); const draw = () => box.replaceChildren(...(told ? [told] : []), P.choice(label || q.name, names.map((n, k) => [k, n]), Math.round(Number(page.p[i]) * (names.length - 1)), k => { page.turn(i, k / (names.length - 1)); draw(); })); box.sees = draw; box.param = i; controls.add(box); draw(); return box; } };
const hands = new Map(), face = root.S88Face = root.S88Face || {};
/** @type {Set<PlugNode>} */
const controls = new Set();
/** @type {{S88Page:PlugPage}} */
const hostWindow = root;
hostWindow.S88Page = page;

// ---- engine taps (M.watch) for a plug-in window (plugins/PluginShell.cpp)
{
  const TAP_MAX = 8;
  /** @type {Record<string,number>} */
  const TAP_KINDS = { gain: 0, level: 1, spectrum: 2, hits: 3, pitch: 4, drone: 5, voices: 6, wave: 7 };
  const byLocal = new Map(), byEngine = new Map();
  let nextLocal = 1, polling = false;
  /** @type {number|null} */
  let pollTimer = null;
  const bytes = new Uint8Array(8 * (24 + 2048 * 16));
  const dv = new DataView(bytes.buffer);
  const fromB64 = (/** @type {string} */ s) => {
    const raw = atob(s);
    if (raw.length > bytes.length) return 0;
    for (let i = 0; i < raw.length; ++i) bytes[i] = raw.charCodeAt(i);
    return raw.length;
  };
  /** @type {(place:Parameters<PlugWatch>[0])=>[number,number,number]} */
  const parsePlace = pl => {
    if (!pl || typeof pl !== 'object') throw new Error('Tap place must be an object.');
    if (pl.master) return [3, 0, -1];
    if (pl.fx != null) return [2, pl.fx | 0, -1];
    if (pl.group != null) return [1, pl.group | 0, pl.slot == null ? -1 : pl.slot | 0];
    if (pl.t != null) return [0, pl.t | 0, pl.slot == null ? -1 : pl.slot | 0];
    throw new Error('Tap place must name t, group, fx, or master.');
  };
  const views = (/** @type {Float32Array} */ buf) =>
    Array.from({ length: buf.length + 1 }, (_, n) => buf.subarray(0, n));
  const makeState = (/** @type {number} */ kd) => {
    if (kd === 0) { const buf = new Float32Array(3072); return { buf, grViews: views(buf), payload: { at: 0, live: false, gr: buf.subarray(0, 0), bands: 1 } }; }
    if (kd === 1) { const inB = new Float32Array(1024), outB = new Float32Array(1024), keyB = new Float32Array(1024); return { inB, outB, keyB,
        inViews: views(inB), outViews: views(outB), keyViews: views(keyB),
        payload: { at: 0, live: false, in: inB.subarray(0, 0), out: outB.subarray(0, 0), key: null } }; }
    if (kd === 2) { const inB = new Float32Array(96).fill(-120), outB = new Float32Array(96).fill(-120); return { inB, outB, payload: { at: 0, live: false, in: inB, out: outB } }; }
    if (kd === 4) { const heardB = new Float32Array(1024), givenB = new Float32Array(1024); return { heardB, givenB, payload: { at: 0, live: false, heard: heardB.subarray(0, 0), given: givenB.subarray(0, 0) } }; }
    // (what an instrument says of itself: ui/bridge.js says what is in each)
    if (kd >= 5) { const buf = new Float32Array([61, 96, 1024][kd - 5] || 0).fill(kd === 6 ? -1 : 0); return { buf, payload: { at: 0, live: false, ...(kd === 5 ? { lfo: buf.subarray(0, 48), bands: buf.subarray(48) } : kd === 6 ? { slots: buf } : { wave: buf }) } }; }
    const pool = Array.from({ length: 2048 }, () => ({ at: 0, level: 0 })); return { pool, payload: { at: 0, live: false, hits: [] } };
  };
  const decode = (/** @type {number} */ len) => {
    const now = performance.now();
    for (let off = 0; off + 24 <= len;) {
      const id = dv.getUint32(off, true), kind = dv.getUint8(off + 4), bands = bytes[off + 5] || 1, flags = dv.getUint8(off + 6);
      const fresh = (flags & 1) !== 0, hasKey = (flags & 2) !== 0, count = dv.getUint32(off + 8, true), padded = dv.getUint32(off + 12, true), at = dv.getFloat64(off + 16, true);
      const pOff = off + 24; off = pOff + padded; if (off > len) break;
      const w = byEngine.get(id); if (!w || w.stopped || w.kind !== kind || !fresh) continue;
      w.lastFresh = now; const pay = w.state.payload; pay.at = at; pay.live = true;
      if (kind === 0) {
        const total = Math.min(bands * count, w.state.buf.length);
        for (let i = 0; i < total; ++i) w.state.buf[i] = dv.getFloat32(pOff + i * 4, true);
        pay.gr = w.state.grViews[total];
        pay.bands = bands;
      } else if (kind === 1) {
        const n = Math.min(count, w.state.inB.length);
        for (let i = 0; i < n; ++i) {
          w.state.inB[i] = dv.getFloat32(pOff + i * 4, true);
          w.state.outB[i] = dv.getFloat32(pOff + (count + i) * 4, true);
        }
        pay.in = w.state.inViews[n];
        pay.out = w.state.outViews[n];
        if (hasKey) {
          for (let i = 0; i < n; ++i) w.state.keyB[i] = dv.getFloat32(pOff + (count * 2 + i) * 4, true);
          pay.key = w.state.keyViews[n];
        } else pay.key = null;
      } else if (kind === 2) {
        const n = Math.min(96, count);
        for (let i = 0; i < n; ++i) {
          w.state.inB[i] = dv.getFloat32(pOff + i * 4, true);
          w.state.outB[i] = dv.getFloat32(pOff + (n + i) * 4, true);
        }
      } else if (kind === 4) {
        const n = Math.min(count, w.state.heardB.length);
        for (let i = 0; i < n; ++i) { w.state.heardB[i] = dv.getFloat32(pOff + i * 4, true); w.state.givenB[i] = dv.getFloat32(pOff + (count + i) * 4, true); }
        pay.heard = w.state.heardB.subarray(0, n); pay.given = w.state.givenB.subarray(0, n);
      } else if (kind >= 5) { // (a wave's points come in at its end; the others are whole each time)
        const buf = w.state.buf, n = Math.min(count, buf.length), to = kind === 7 ? buf.length - n : 0, from = kind === 7 ? count - n : 0;
        if (kind === 7) buf.copyWithin(0, n);
        for (let i = 0; i < n; ++i) buf[to + i] = dv.getFloat32(pOff + (from + i) * 4, true);
      } else if (kind === 3) {
        const n = Math.min(count, w.state.pool.length);
        pay.hits.length = n;
        for (let i = 0; i < n; ++i) {
          const slot = w.state.pool[i];
          slot.at = dv.getFloat64(pOff + i * 16, true);
          slot.level = dv.getFloat32(pOff + i * 16 + 8, true);
          pay.hits[i] = slot;
        }
      }
      if (kind === 3 || w.intervalMs <= 1000 / 30 || now - w.lastEmit >= w.intervalMs - 1) { w.lastEmit = now; try { w.fn(pay); } catch (e) { root.S88Errors.push(String(e)); } }
    }
  };
  const poll = async () => {
    if (polling || byLocal.size === 0) return; polling = true;
    try {
      if (byEngine.size > 0 && native) {
        const b64 = await ask('tapPoll');
        if (b64) decode(fromB64(b64));
      }
      const now = performance.now();
      for (const w of byLocal.values()) if (!w.stopped && w.state.payload.live && now - w.lastFresh >= 200) {
        const pay = w.state.payload; pay.live = false;
        if (w.kind === 0) pay.gr = w.state.grViews[0];
        else if (w.kind === 1) { pay.in = w.state.inViews[0]; pay.out = w.state.outViews[0]; pay.key = null; }
        else if (w.kind === 3) pay.hits.length = 0;
        else if (w.kind === 4) { pay.heard = w.state.heardB.subarray(0, 0); pay.given = w.state.givenB.subarray(0, 0); }
        else if (w.kind >= 5) w.state.buf.fill(w.kind === 6 ? -1 : 0);
        try { w.fn(pay); } catch (e) { root.S88Errors.push(String(e)); }
      }
    } finally { polling = false; }
  };
  const syncTimer = () => {
    if (byLocal.size > 0 && !pollTimer) pollTimer = setInterval(poll, 34);
    else if (byLocal.size === 0 && pollTimer) { clearInterval(pollTimer); pollTimer = null; }
  };
  /** @type {PlugWatch} */
  const watch = (place, kind, fn, opts) => {
    if (typeof fn !== 'function') throw new Error('Tap watcher requires a callback function.');
    const [pk, idx, slot] = parsePlace(place);
    const kd = TAP_KINDS[String(kind)];
    if (kd == null) throw new Error('Unknown tap kind: use gain, level, spectrum, hits, pitch, drone, voices or wave.');
    if (byLocal.size >= TAP_MAX) throw new Error('At most eight taps can be watched at once.');
    const hz = Math.max(1, Math.min(30, Number(opts && opts.hz != null ? opts.hz : 30) || 30));
    const localId = nextLocal++;
    const w = { localId, engineId: -1, kind: kd, fn, intervalMs: 1000 / hz, lastFresh: 0, lastEmit: -1e9, stopped: false, state: makeState(kd) };
    byLocal.set(localId, w); syncTimer();
    if (native) {
      ask('tapWatch', pk, idx, slot, kd).then(res => {
        const id = res && typeof res.id === 'number' ? res.id : -1;
        if (w.stopped) { if (id >= 0) ask('tapStop', id); return; }
        if (id >= 0) { w.engineId = id; byEngine.set(id, w); }
      });
    }
    return () => {
      if (w.stopped) return; w.stopped = true; byLocal.delete(localId);
      if (w.engineId >= 0) { byEngine.delete(w.engineId); if (native) ask('tapStop', w.engineId); }
      syncTimer();
    };
  };
  if (!root.S88) Object.assign(root,{S88:{}});
  Object.assign(root.S88, {watch}); page.watch = watch;
}

// ---- the head
const which = h('button', { type: 'button', class: 'pl-b which', 'aria-haspopup': 'menu', title: msg('plugin-presets') }), loud = h('i'), step = (/** @type {number} */ d) => pick((page.program + d + about.presets.length) % about.presets.length);
const pick = page.pick = async (/** @type {number} */ i) => { page.off(); await ask('preset', i); await open(); };
which.onclick = () => {
  const dialog=doc.createElement('dialog'), search=doc.createElement('input');
  dialog.className='pl bank';
  dialog.setAttribute('aria-label',msg('plugin-presets'));
  search.type='search';
  search.placeholder=msg('plugin-search');
  search.setAttribute('aria-label',search.placeholder);
  const list=h('div',{class:'sounds'});
  const fold=(/** @type {string} */ s)=>s.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g,'');
  function show() {
    const words=search.value.split(/\s+/).map(fold);
    const groups=new Map();
    about.presets.forEach((name,i)=>{
      const {group,picture,icon,color,words:tags}=about.info[i] || {group:about.name};
      const match=fold(name+group+(tags||''));
      if(!words.every(w=>match.includes(w))) return;
      if(!groups.has(group)) groups.set(group,h('section',null,h('h3',null,group)));
      groups.get(group).append(h('button',{type:'button','aria-pressed':String(i===page.program),
        onclick:()=>{ dialog.close(); pick(i); }},picture?h('img',{alt:'',loading:'lazy',src:picture}):
          icon?h('span',{'aria-hidden':'true',style:{color}},P.icon('synth:'+icon,72)):null,name));
    });
    list.replaceChildren(...groups.values());
    list.scrollTop=0;
  }
  search.oninput=show;
  search.onkeydown=e=>{if(e.key==='Enter') list.querySelector('button')?.click();};
  dialog.append(h('div',{class:'find'},search,h('button',{type:'button',onclick:()=>dialog.close()},msg('plugin-close'))),list);
  dialog.onclose=()=>{dialog.remove();which.focus();};
  doc.body.append(dialog);
  show();
  dialog.showModal();
  search.focus();
};
const arrow = (/** @type {number} */ d, /** @type {string} */ name, /** @type {string} */ icon) => h('button', { type: 'button', class: 'pl-b pl-q', 'aria-label': name, title: name, onclick: () => step(d) }, P.icon(icon, 18));
function head() { at('head').replaceChildren(h('h1', null, about.name), h('span', { class: 'gap' }), h('div', { class: 'set' }, arrow(-1, msg('plugin-preset-before'), 'back1'), which, arrow(1, msg('plugin-preset-next'), 'fwd')), h('div', { class: 'loud', title: msg('plugin-loud') }, loud)); }

// ---- the keys: a mouse, a finger, or the letters of the computer's own keyboard
const ROW = 'awsedftgyhujkolp;'; let low = about.low || 36;
/** @type {HTMLElement} */
let board; const WHITE = 29;
function keys() {
  let high = low; for (let k = 1; k < WHITE; ) if (!root.S88Keybed.black(++high)) ++k;
  board = h('div', { class: 'board', role: 'group', 'aria-label': msg('plugin-keys') }, root.S88Keybed.lay(low, high).keys.map(({ n: k, black: b, x, w }) => h('i', { class: b ? 'b' : 'w', 'data-n': k, style: { left: x * 100 + '%', width: w * 100 + '%' } }, !b && k % 12 === 0 && h('em', null, 'C' + (k / 12 - 1)))));
  let now = 0; const over = (/** @type {PointerEvent} */ ev) => { const q = doc.elementFromPoint(ev.clientX, ev.clientY); return q && q.closest('.board') === board ? Number(q.closest('[data-n]')?.getAttribute('data-n')) || 0 : 0; }, to = (/** @type {number} */ n, /** @type {PointerEvent} */ ev) => { if (n === now) return; if (now) press(now, 0); now = n; if (n) { const r = board.querySelector(`[data-n="${n}"]`)?.getBoundingClientRect(); if (!r) return; press(n, Math.round(48 + 76 * Math.min(1, (ev.clientY - r.top) / r.height))); } };
  board.addEventListener('pointerdown', ev => { ev.preventDefault(); board.setPointerCapture(ev.pointerId); to(over(ev), ev); }); board.addEventListener('pointermove', ev => { if (board.hasPointerCapture(ev.pointerId)) to(over(ev), ev); }); for (const t of /** @type {const} */ (['pointerup', 'pointercancel'])) board.addEventListener(t, ev => to(0, ev));
  const by = (/** @type {number} */ d) => () => { low = Math.max(12, Math.min(72, low + d)); page.off(); keys(); }, b = (/** @type {number} */ d, /** @type {string} */ n, /** @type {string} */ i) => h('button', { type: 'button', 'aria-label': n, title: n, onclick: by(d) }, P.icon(i, 18));
  at('foot').replaceChildren(h('div', { class: 'keys' }, h('div', { class: 'oct' }, b(12, msg('plugin-octave-up'), 'up'), b(-12, msg('plugin-octave-down'), 'down')), board));
}
const press = (/** @type {number} */ n, /** @type {number} */ v) => { page.note(n, v); const e = board && board.querySelector(`[data-n="${n}"]`); if (e) e.classList.toggle('on', !!v); };
if (!['effect', 'drums'].includes(about.kind)) { const down = new Map(); doc.addEventListener('keydown', ev => { if (ev.repeat || ev.metaKey || ev.ctrlKey || ev.altKey || ev.target instanceof Element && ev.target.closest('input, select, textarea')) return; const i = ROW.indexOf(ev.key.toLowerCase()); if (i < 0 || down.has(ev.code)) return; const n = low + 12 + i; down.set(ev.code, n); press(n, 96); });
  doc.addEventListener('keyup', ev => { const n = down.get(ev.code); if (n != null) { down.delete(ev.code); press(n, 0); } }); root.addEventListener('blur', () => { down.clear(); page.off(); board && board.querySelectorAll('.on').forEach(e => e.classList.remove('on')); }); }

// ---- the window's size: a page is drawn at one size (plugin.json's) and is scaled whole. A real panel fits itself, so there it is only the head and the foot
const own = ['rack', 'drums', 'drone', 'west'].includes(about.kind); let z = 1;
const fit = () => { z = page.z = Math.min(innerWidth / about.size[0], innerHeight / about.size[1]); doc.documentElement.style.setProperty('--z', String(z)); const b = doc.body.style; if (own) { at('head').style.zoom = at('foot').style.zoom = String(z); return; } b.width = about.size[0] + 'px'; b.height = about.size[1] + 'px'; b.transformOrigin = '0 0'; b.transform = z === 1 ? '' : `scale(${z})`; };
root.addEventListener('resize', fit); fit();
function watchScale() {
  const query = root.matchMedia('(resolution: ' + root.devicePixelRatio + 'dppx)');
  query.addEventListener('change', () => {
    root.dispatchEvent(new Event('resize'));
    watchScale();
  }, { once: true });
}
watchScale();

// ---- what the shell has: opened whole when another song is there, looked at 30 times a second otherwise
let busy = false;
async function open() {
  const o = await ask('open'); if (!o) return; page.song = o.song ? JSON.parse(o.song) : null; page.doc = o.doc ? JSON.parse(o.doc) : null; page.map = o.map ? JSON.parse(o.map) : null; page.p = o.p.slice(); page.told = o.p; page.first = page.first && page.program === o.program ? page.first : o.p.slice(); page.program = o.program; page.changes = o.changes;
  which.replaceChildren(h('span', null, about.presets[page.program])); for (const e of controls) if (!e.isConnected) controls.delete(e); if (face.opened) face.opened(); sees();
}
const sees = () => { for (const e of controls) if (e.sees) e.sees(Number(page.p[e.param]) * 1000); };
async function look() {
  if (busy) return; busy = true;
  try { const o = await ask('look'); if (!o) return; if (o.changes !== page.changes) { await open(); return; }
    face.measured?.(o);
    page.hold = o.hold; loud.style.transform = `scaleX(${o.loud > 0.001 ? Math.max(0, Math.min(1, 1 + Math.log10(o.loud) * 20 / 48)).toFixed(3) : 0})`; const now = performance.now();
    if (o.p) page.told = o.p; page.told?.forEach((x, i) => { if (gripping.has(i) || Math.abs(x - Number(page.p[i])) < 1e-5 || now - (hands.get(i) || -1e4) < 350) return; page.p[i] = x; for (const e of controls) if (e.param === i && e.sees) e.sees(x * 1000); if (face.moved) face.moved(i, false); }); page.loud = o.loud; } finally { busy = false; }
}
const frame = (/** @type {number} */ now) => { if (face.tick && (!doc.hidden || !shown)) face.tick(now); requestAnimationFrame(frame); };
doc.addEventListener('contextmenu', ev => ev.preventDefault());
root.addEventListener('load', async () => { doc.body.prepend(P.defs()); head(); if (about.keys !== false && !['effect', 'west', 'drums'].includes(about.kind) && !about.ownKeys) keys(); page.keysOf = keys; await open(); if (face.mount) { await face.mount(at('face'), root.S88Page); } setInterval(look, 33); requestAnimationFrame(frame); root.S88Ready = true; });
})(window);
