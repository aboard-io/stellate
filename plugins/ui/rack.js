// A classic's face, or a drum machine's: its own panel, by the app's own files (ui/rack-studio.js, ui/kit/classic-panel.js), over the
// plug-in's song (song.js). The steps along a panel's foot are the app's: here the host plays the notes, so a panel ends above them.
(function (win) {
'use strict';
/** @param {Window} w @returns {w is Window & PlugWindow} */
function ready(w) { return 'S88Classics' in w; }
if (!ready(win)) throw Error('Missing S88Classics');
const root = win;
const msg = root.S88L10n.t;
const page = root.S88Page, face = root.S88Face, S = root.S88PluginSong, { h } = root.S88Plain, about = page.about, drums = about.kind === 'drums', none = () => {}, defs = root.S88Classics.defs;
/** @type {HTMLElement} */
let box, stale = false;
root.S88ClassicLine.lane = () => ''; root.S88ClassicLine.bind = root.S88ClassicLine.tick = none;

// ---- where each panel ends without its steps
const ends = { silverfish: 134, boom: 292, club: 300 }; for (const [id, H] of Object.entries(ends)) if (defs[id]) defs[id].h = H;
if (defs.silverfish) { const q = defs.silverfish; q.body = P => P.plate(0, 0, 900, q.h, '#c3c7cc', 'brushed', 3, 'cl-body') + P.plate(690, 28, 184, 92, '#a9adb3', 'brushed', 9, 'cl-inset'); }
if (defs.boom) { const q = defs.boom, was = q.body; q.body = P => was(P).replace('height:566px', 'height:292px'); }
if (defs.club) { const q = defs.club, was = q.body, print = q.print; q.controls = q.controls.filter(c => c.voice !== 'TIME'); q.run = null; q.led = null; q.body = P => was(P).replace('height:640px', 'height:300px'); q.print = P => print({ ...P, word: (t, x, y, o) => (t === 'CLUB MACHINE' ? P.word(t, 32, 32, { size: 13, track: 0.32, anchor: 'start', wide: 1.3, slant: 0.22, pen: 2.2 }) : P.word(t, x, y, o)) }); }
if (defs.walnut) { // (its peg board is its steps: a keyboard stands there, and what the wheel moves beside the wheel)
  const q = defs.walnut, print = q.print, W = q.w;
  /** @type {Record<string,[number,number]>} */
  const to = { glide: [198, 438], mod_mix: [198, 506], osc_mod: [276, 464], filter_mod: [336, 464] }, PALE = q.bands[0][4]; q.h = 566;
  q.controls = q.controls.map(c => { const xy = to[c.k]; return xy ? { ...c, x: xy[0], y: xy[1] } : c; }); q.bands = [[18, 380, 380, 170, PALE]]; q.keys = { x: 398, y: 402, low: 24, high: 89 };
  q.body = P => P.plate(0, 0, W, q.h, '#6b3a1a', 'wood', 2, 'cl-body') + P.plate(16, 16, W - 32, 352, '#ece2cb', 'satin', 4, 'cl-raised') + P.plate(16, 380, W - 32, 170, '#24150d', 'satin', 9, 'cl-inset');
  q.print = P => print({ ...P, word: (t, x, y, o) => (t === 'THE WHEEL MOVES' ? P.word(t, 306, 404, o) : P.word(t, x, y, o)) });
}

// ---- a drum's button strikes it, and so does a pad along the foot, which says the key that plays it. A hard note is an accent (the shell):
// a pad pressed near its top, a press with Shift held, or any press while the panel's accent button is on
if (drums) {
  const D = root.S88ClassicDrums, SOFT = 100, HARD = 120;
  /** @type {HTMLElement|null} */
  let last = null;
  /** @type {{voice?:number}|null} */
  let at = null;
  let accent = false, shift = false;
  const lit = () => { if (!last) return; D.voices(last, at); const b = last.querySelector(`[data-cl-voice="${D.ACCENT}"]`); if (b) { b.classList.toggle('is-on', accent); b.setAttribute('aria-pressed', String(accent)); b.setAttribute('title',msg('plugin-accent-about')); b.setAttribute('aria-label', msg('plugin-accent')); } };
  const hit = (/** @type {number} */ k, /** @type {boolean} */ hard) => { if (at) D.stateOf(at).voice = k; page.note(36 + k, hard || accent ? HARD : SOFT); setTimeout(() => page.note(36 + k, 0), 80); lit(); };
  for (const t of /** @type {const} */ (['pointerdown', 'click', 'keydown', 'keyup'])) root.addEventListener(t, ev => { shift = ev.shiftKey; }, true);
  D.lane = () => ''; D.tick = none; D.bind = (el, o) => { last = el; at = o; o.pick = k => { if (k === D.ACCENT) { accent = !accent; lit(); } else hit(k, shift); }; setTimeout(lit, 0); };
  const N = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'], key = (/** @type {number} */ k) => String(N[(36 + k) % 12]) + (Math.floor((36 + k) / 12) - 1);
  const press = (/** @type {PointerEvent} */ ev, /** @type {number} */ k) => { ev.preventDefault(); if (!(ev.currentTarget instanceof Element)) return; const r = ev.currentTarget.getBoundingClientRect(); hit(k, ev.shiftKey || (ev.clientY - r.top) / r.height < 0.3); };
  root.addEventListener('load', () => { const m = root.S88DrumMachines.defs[about.id.replace('-machine', '')]; const foot=document.getElementById('foot'); if (!foot || !m) throw Error(about.id); foot.append(h('div', { class: 'pads', role: 'group', 'aria-label': msg('plugin-drums') }, m.voices.map((v, k) => h('button', { type: 'button', class: 'pad', title: msg('plugin-pad-accent'), onpointerdown: (/** @type {PointerEvent} */ ev) => press(ev, k), onclick: (/** @type {MouseEvent} */ ev) => { if (ev.detail === 0) hit(k, ev.shiftKey); } }, h('b', null, v[0].charAt(0) + v[0].slice(1).toLowerCase()), h('small', null, key(k)))))); });
} else root.S88RackStudio.mountRack = async id => { const i = about.ids.indexOf(id); if (i >= 0) await page.pick(i); return i >= 0; };

const draw = () => { root.S88RackStudio.state.fit = 'all'; return root.S88RackStudio.mountTrack(box, 0, {}); }; // (a drum machine is a rack of one, as in the app)
/** @type {PlugFace} */
const handlers = {
  async mount(el) { box = h('div', { class: 'in' }); el.append(h('div', { class: 'panel' }, box)); S.open(page); await draw(); await root.S88Parts.ready(); },
  opened() { if (!box) return; root.S88RackStudio.stopAll(); root.S88RackStudio.state.el = null; box.replaceChildren(); S.open(page); draw(); },
  moved(i, mine) {
    S.stand(page, i, mine);
    if (mine || stale) return;
    stale = true; // (a host may move hundreds at once: the face is drawn again once)
    requestAnimationFrame(() => { stale = false; root.S88RackStudio.refresh(); });
  },
};
Object.assign(face, handlers);
})(window);
