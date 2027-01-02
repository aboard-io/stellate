// THE SYNTH THAT IS NEAR IS ALIVE (docs/ROOM-SYNTHS.md): its own page goes on, whole and with its hands bound to it, where nobody sees it.
// Its displays draw there as they do on the rack's page, and each new picture is put on the glass in the room; its lamps are lit there, and
// the bodies in the room are as bright; a press in the room is a press there. So nothing here knows of a display, a step or a program.
//   tend(slot, song, t, q, room)   once for each picture that is drawn of the nearest one: Q is its body. Gives what is alive of it, or null
//     .lamp(i) 0..1, .glass(i) a texture, by lamp part and canvas order respectively
//   press(slot, x, y)              a hand at a place of its page, in px: { move(x, y), end(), cancel() }, or null: there is nothing there
//   kept(slot)                     what its glass last showed, when another is the nearest
//   poll(), forget(slot)           what is no longer looked at stops
// Defines window.S88RoomLive.
(function (/** @type {any} */ root) {
'use strict';
const doc = root.document, RS = () => root.S88RackStudio, WF = () => root.S88WholeFace, LP = () => root.S88RackLamps, STILL = 20000, AWAY = 1500, SLOW = 80, POINTER = 9071; // ms after the last picture that asked for it; and after it is no longer in front, or the room is not to be seen; ms between two copies of a plain canvas
let on = null; const shown = new Map(); // slot -> pictures in canvas order, independent of visible knobs
const gone = () => { if (!on) return; const q = on; on = null; root.clearInterval(q.watch); q.eye.disconnect(); if (WF()) WF().stop(); q.stage.remove(); LP().stop(); };
const canvases = q => { if (q.glasses.every(e => e.el.isConnected)) return; const all = q.box.querySelectorAll('canvas'); q.glasses.forEach((e, k) => { if (all[k]) e.el = all[k]; }); };
/** what canvas E shows now, onto its glass in the room */
function copy(q, e) {
  if (!e.el.width || !e.el.height) return; let list = shown.get(q.slot); if (!list || list.room !== q.room) shown.set(q.slot, list = Object.assign([], { room: q.room })); let from = e.el;
  // (one that is not a window has the panel behind it, which is of one colour there)
  if (!e.window) { const c = e.both ||= doc.createElement('canvas'), { width: w, height: h } = e.el; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const g = c.getContext('2d'); g.fillStyle = q.set.look.lies.plates.findLast(p => Math.abs(e.x - p[0] - p[2] / 2) < p[2] / 2 && Math.abs(e.y - p[1] - p[3] / 2) < p[3] / 2)?.[4] || '#101113'; g.fillRect(0, 0, w, h); g.drawImage(e.el, 0, 0); from = c; }
  const p = list[e.i]; if (p && p.tex) p.again(from); else list[e.i] = q.room.picture(from); q.wake();
}
const glassesOf = parts => parts.filter(e => e.is === 'glass').map((e, i) => ({ ...e, i }));
function begin(slot, song, t, set, room, wake) {
  gone(); const r = root.S88Tabletop.stands.rackAt(song, t); if (!r) return; const graph = r.machine ? root.S88RackTracks.bare(r.machine.id) : r.graph, stage = doc.createElement('div');
  stage.className = 'rs-stage is-near is-alive'; stage.setAttribute('aria-hidden', 'true'); stage.inert = true; stage.style.cssText = 'position:fixed;left:-30000px;top:0;width:6000px;height:4000px;overflow:hidden;contain:strict;pointer-events:none'; doc.body.append(stage);
  const { rack, wholes, types } = RS().still(stage, graph, t), box = stage.querySelector('.rk-case'); if (!box) { stage.remove(); return; }
  const parts = root.S88RoomPanel.things(box), glasses = glassesOf(parts), q = on = { slot, t, set, key: set.key, room, wake, stage, box, parts, glasses, types, asked: root.performance.now(), away: 0, last: 0, eye: null, watch: 0 };
  // (told in the same moment as a display has drawn: its light is gone from the canvas by the next picture)
  q.eye = new root.MutationObserver(list => { if (on !== q) return; canvases(q); const now = new Set(); for (const m of list) if (m.attributeName === 'data-dp-frames') now.add(m.target); let lit = false; if (list.some(m => m.type === 'childList')) again(q); for (const m of list) if (m.attributeName !== 'data-dp-frames') { lit = true; break; } for (const e of q.glasses) if (now.has(e.el)) copy(q, e); if (lit) wake(); });
  q.eye.observe(box, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style', 'data-dp-frames'] });
  if (!RS().state.el) { RS().state.types = types; RS().state.track = t; } // (what the page's own hands read there: it is on no page of its own here)
  LP().watch(stage, { graph, track: t, lamps: LP().list(rack.modules, graph).concat(WF() ? WF().eyes(wholes) : []), tell() {} });
  // (a drawing's own hands: what they change is the face of its module)
  const put = (name, face, grip) => root.S88C.exec('rack.face', { name, set: face }, { at: { track: t }, merge: 'room ' + slot + ' ' + name + ' ' + grip });
  if (WF()) WF().bind(stage, wholes, { track: t, turn: put, done() {}, note(n, v) { this.off(); q.key = n; root.S88C.exec('keys.hear', { t, notes: [n], vel: v || 100, on: true }); }, off() { if (q.key != null) root.S88C.exec('keys.hear', { t, notes: [q.key], on: false }); q.key = null; }, say() {} });
  q.watch = root.setInterval(() => { const now = root.performance.now(), hid = !doc.querySelector('canvas.tt-room')?.getClientRects().length; q.away = hid || q.behind ? q.away || now : 0; if (now - q.asked > STILL || q.away && now - q.away > AWAY || !box.isConnected) gone(); }, 500);
}
/** its page has drawn some of itself again (another voice of a drum machine, another page of steps): what stands on it is found again */
function again(q) {
  if (q.parts.every(e => e.el.isConnected)) return; q.parts = root.S88RoomPanel.things(q.box); q.glasses = glassesOf(q.parts); q.once = false; q.wake();
}
/** SLOT is drawn, and is not the one in front any more */
const behind = slot => { if (on && on.slot === slot) on.behind = true; };
const plain = (q, now) => { if (now - q.last < SLOW) return; q.last = now; canvases(q); const moves = root.S88True.sounds(q.t) || root.S88.song !== q.song || !q.once; q.song = root.S88.song; if (!moves) return; q.once = true; for (const e of q.glasses) if (e.el.dataset.dpFrames == null && e.el.dataset.dpKind == null) copy(q, e); };
function tend(slot, song, t, set, room, wake) {
  const now = root.performance.now(); if (!on || on.slot !== slot || on.t !== t || on.key !== set.key || on.room !== room) { if (on && now - on.asked < 60 && on.slot !== slot) return null; begin(slot, song, t, set, room, wake); if (!on) return null; }
  on.set = set; on.asked = now; on.behind = false; plain(on, now); return on;
}
/** how bright the lamp is that part I is */
const lamp = i => { const e = on && on.parts[i], el = e && e.el; if (!el) return 0; const v = parseFloat(el.style.getPropertyValue('--v')); return el.classList.contains('rkf-lamp') ? Math.min(1, Math.abs(v) || 0) : el.classList.contains('is-lit') ? 1 : 0; };

// ---- a hand: the same events as it would have there. The smallest thing that the place is on has it
const HANDS = 'button,[role=slider],.sc-grip,[data-cl-map],.db-pic canvas,[data-grip],[tabindex="0"]';
/** SCALE: px of the screen to one of its page, so that a finger has as much room round a small button as anywhere */
function press(slot, x, y, touch, scale = 1) {
  const q = on;
  if (!q || q.slot !== slot) return null;
  const o = q.box.getBoundingClientRect(), X = o.left+x, Y = o.top+y;
  let el, least = Infinity, bounds;
  for (const e of q.box.querySelectorAll(HANDS)) {
    if (e.closest('.rk-title,.cl-keys')) continue;
    const r = e.getBoundingClientRect(), w = r.width/2, h = r.height/2;
    if (!w || !h) continue;
    const gutter = e.matches('canvas') ? 22 : w;
    const score = root.S88RoomHand.score(X-r.left-w, Y-r.top-h, w, h, scale, touch, gutter);
    if (score < least) { least = score; el = e; bounds = r; }
  }
  if (!el || el.matches(':disabled')) return null; for (let e = el; e && e !== q.stage; e = e.parentElement) if (!Object.hasOwn(e, 'setPointerCapture')) e.setPointerCapture = () => {}; // (a hand that is not the browser's cannot be caught)
  const start = [Math.max(bounds.left+1, Math.min(bounds.right-1, X)),
    Math.max(bounds.top+1, Math.min(bounds.bottom-1, Y))];
  let last = start, moved = false; const tell = (kind, at, more = {}) => (el.isConnected ? el : q.box).dispatchEvent(new root.PointerEvent(kind, { bubbles: true, cancelable: true, pointerId: POINTER, pointerType: 'mouse', isPrimary: true, button: kind === 'pointermove' ? -1 : 0, buttons: kind === 'pointerup' ? 0 : 1, clientX: at[0], clientY: at[1], ...more }));
  tell('pointerdown', last); wokeBy(q); return { name: el.getAttribute('aria-label') || '', el,
    move(a, b) { last = [start[0]+a-x, start[1]+b-y]; if (Math.hypot(a - x, b - y) > 3) moved = true; tell('pointermove', last); }, says: () => (el.isConnected && (el.getAttribute('aria-valuetext') || el.getAttribute('aria-valuenow') || el.closest('.cl-drums')?.querySelector('.cl-said')?.textContent)) || '',
    end() {
      tell('pointerup', last);
      // The step's pointer gesture has already edited the pattern.
      if (!moved && el.isConnected) {
        if (el.matches('.db-pic canvas')) tell('click', last, { buttons: 0 });
        else if (el.matches('button:not([data-cl-step]),[data-sc]')) el.click();
      }
      wokeBy(q);
    },
    cancel() { tell('pointercancel', last); wokeBy(q); }
  };
}
/** a switch that also makes the track play one note at a time (UNISON), on its page: the button for it, or null */
const mono = (slot, p) => (on && on.slot === slot && p.node ? [...on.box.querySelectorAll('[data-cl-mono]')].find(e => e.dataset.rkNode === p.node && e.dataset.rkParam === p.param) || null : null);
const wokeBy = q => { q.once = false; q.wake(); };
root.S88RoomLive = { tend, behind, mono, lamp, press, stop: gone, glass: (slot, i, room) => { const l = shown.get(slot), p = l && l.room === room && l[i]; return p ? p.tex : null; }, forget(slot) { for (const p of shown.get(slot) || []) if (p) p.drop(); shown.delete(slot); if (on && on.slot === slot) gone(); }, get on() { return on; } };
})(window);
