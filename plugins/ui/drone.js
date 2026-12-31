// @needs S88Plain.meters
// The Drone Lab's face is the lab itself (ui/drone-lab.js), given its state by the shell and giving back what it changes. Its sound is
// the plug-in's, so its player here only holds the note and brings what is heard for the pictures.
(function (win) {
'use strict';
/** @param {Window} w @returns {w is Window & PlugWindow} */
function ready(w) { return 'S88DroneVoices' in w; }
if (!ready(win)) throw Error('Missing S88DroneVoices');
const root = win;
const msg = root.S88L10n.t;
const page = root.S88Page, face = root.S88Face, D = root.S88DroneVoices, P = root.S88DronePlayer;
/** @type {HTMLElement} */
let box;
let sent = '';
const bytes = (/** @type {string} */ text, /** @type {Float32Array} */ to) => { const b = atob(text); for (let i = 0; i < to.length; ++i) { const j = i * 2, v = b.charCodeAt(j) | b.charCodeAt(j + 1) << 8; to[i] = (v > 32767 ? v - 65536 : v) / 32768; } };
P.able = () => true;
P.now = () => (P.run && P.run.status && P.run.status.drone && P.run.status.drone[0]) || null;
/** a stand-in for the browser's analyser, fed with what the shell heard: its samples, and how much is in each band, in dB */
const FFT = 16384, ear = (/** @type {number} */ n) => { const data = new Float32Array(n), re = new Float32Array(n), im = new Float32Array(n), old = new Float32Array(n / 2).fill(-120); return { data, fftSize: n, frequencyBinCount: n / 2,
  getFloatTimeDomainData(/** @type {Float32Array} */ to) { to.set(data.subarray(0, to.length)); },
  getFloatFrequencyData(/** @type {Float32Array} */ to) {
    for (let i = 0; i < n; ++i) { re[i] = Number(data[i]) * (0.42 - 0.5 * Math.cos(i / n * Math.PI * 2) + 0.08 * Math.cos(i / n * Math.PI * 4)); im[i] = 0; }
    for (let i = 1, j = 0; i < n; ++i) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { const t = Number(re[i]); re[i] = Number(re[j]); re[j] = t; } }
    for (let len = 2; len <= n; len <<= 1) { const half = len >> 1, st = -Math.PI / half; for (let k = 0; k < half; ++k) { const c = Math.cos(st * k), q = Math.sin(st * k); for (let i = k; i < n; i += len) { const j = i + half, x = Number(re[j]) * c - Number(im[j]) * q, y = Number(re[j]) * q + Number(im[j]) * c; re[j] = Number(re[i]) - x; im[j] = Number(im[i]) - y; re[i] = Number(re[i]) + x; im[i] = Number(im[i]) + y; } } }
    for (let i = 0; i < n / 2; ++i) old[i] = Math.max(-120, 0.5 * Number(old[i]) + 0.5 * 20 * Math.log10(Math.hypot(Number(re[i]), Number(im[i])) / n + 1e-7)); to.set(old.subarray(0, to.length));
  } }; };
P.start = async () => { if (P.run) return true; const left = ear(4096), right = ear(4096), whole = ear(FFT); P.run = { status: null, pending: 0, preset: page.doc && Reflect.get(page.doc,'preset'), note: D.root(page.doc), bpm: 120, left, right, whole, ac: { sampleRate: 48000, currentTime: 0 }, gain: { gain: { value: 1 } }, db: new Float32Array(whole.frequencyBinCount), bins: new Uint8Array(whole.frequencyBinCount), l: new Float32Array(4096), r: new Float32Array(4096), mono: new Float32Array(4096) }; page.ask('hold', 1); if (P.changed) P.changed(); return true; };
P.stop = () => { P.run = null; page.ask('hold', 0); if (P.changed) P.changed(); }; P.push = () => {};
const V = root.S88PluginMoves;
/** A hand on a host control takes the same path as automation. Rebuild the
 * instrument only for a structural change such as a new cord or insert.
 * @param {object} s */
function send(s) {
  const edits=D.told(s), [path,own]=edits[0], text=String(own);
  if(text===sent) {page.edit(null,s); return;}
  const turns=page.turned(V.put(page.song,path,own),.5).filter(x=>typeof x!=='number');
  const next=JSON.parse(text);
  let changed=JSON.parse(sent || String(V.at(page.song,path)));
  for(const [i] of turns) for(const m of page.sets(i))
    if(m.sub) changed=V.put(changed,m.sub,V.at(next,m.sub));
  sent=text;
  if(JSON.stringify(changed)===text) {
    for(const [i,value] of turns) page.turn(i,value);
    page.edit(null,s);
  } else page.edit(edits,s,turns);
}
/** the document with parameter I where it stands. What the document says closer than whole numbers can stays */
const stand = (/** @type {number} */ i) => { const q = page.param(i), m = q.sets[0]; if (!m?.sub) throw Error(q.name); const o = V.at(page.doc, m.sub.slice(0, -1)), k = String(m.sub.at(-1));
  if (!o || typeof o !== 'object') return;
  const prev = Reflect.get(o,k);
  if (prev === undefined) return;
  const v = V.value(q,m,Number(page.p[i]),page.doc);
  if (m.words) Reflect.set(o,k,v);
  else if (typeof prev === 'boolean') Reflect.set(o,k,!!v);
  else if (typeof v === 'number' && Math.abs(prev-v) > .5) Reflect.set(o,k,Math.round(v));
  if (k === 'tuning') page.about.params.forEach((p, j) => { if (p.sets[0]?.by) stand(j); }); }; // (which pitch a place on their knobs is depends on the tuning)
let last = 0, wide = 0, stale = false;
// ---- in the head: the drone held or let go, and its two faces
const K = root.S88Plain, bar = K.h('div', { class: 'set' }); let view = 'machine';
const head = () => { const on = !!P.run; bar.replaceChildren(K.h('button', { type: 'button', class: 'pl-b play', 'aria-pressed': String(on), onclick: () => (on ? P.stop() : P.start()) }, K.icon(on ? 'stop' : 'play', 18), on ? msg('plugin-stop') : msg('plugin-play')), K.choice(msg('plugin-view'), [['machine', msg('plugin-view-machine')], ['panel', msg('plugin-view-panel')]], view, v => { view = v; look(); head(); })); };
const look = () => { box.dataset.face = view; const b = [...box.querySelectorAll('.lab-bar .k-seg-btn')].find(q => q.textContent.trim().toLowerCase() === (view === 'machine' ? 'clockwork' : view)); if (b instanceof HTMLElement) b.click(); };
/** @type {PlugFace} */
const handlers = {
  mount(el) { box = root.S88Plain.h('div', { class: 'lab' }); el.append(box); root.S88DroneLab.mount(box, { scheduleRender() {}, hosted: { state: () => page.doc, changed: send, status: () => P.run && P.run.status } }); const was = P.changed; P.changed = () => { if (was) was(); head(); }; document.querySelector('#head .gap')?.after(bar); look(); head(); },
  opened() { sent = ''; if (page.doc) page.about.params.forEach((_, i) => stand(i)); // (the host may have moved them with this window closed)
    if (box && root.S88DroneLab.refresh) root.S88DroneLab.refresh(); },
  moved(i, mine) {
    if (mine) return;
    stand(i);
    // A host may move hundreds at once, or one all the time. Drawing the face again takes
    // a fifth of a second, so it is done once for all of them, and a few times a second at most.
    if (stale) return;
    stale = true;
    setTimeout(() => { stale = false; root.S88DroneLab.refresh(); }, 250);
  },
  async tick(now) { if (page.hold !== !!P.run && now - last > 500) { last = now; if (page.hold) P.start(); } if (!P.run || now - last < 60) return; last = now; const all = view === 'panel' && now - wide > 180; if (all) wide = now; const [l, r, w, st] = await Promise.all([page.ask('heard', 4096, 0), page.ask('heard', 4096, 1), all ? page.ask('heard', FFT, 2) : '', page.ask('status')]); if (!P.run) return; if (typeof l==='string') bytes(l, P.run.left.data); if (typeof r==='string') bytes(r, P.run.right.data); if (typeof w==='string') bytes(w, P.run.whole.data); if (typeof st==='string' && st) P.run.status = JSON.parse(st); },
};
Object.assign(face, handlers);
})(window);
