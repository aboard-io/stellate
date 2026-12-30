// THE HANDS OF A PANEL'S OWN PICTURE (ui/kit/classic-panel.js draws the knobs; a file of ui/kit/classics/ draws what is between
// them). A thing in the picture that a hand can take is blue; it is a slider to the keyboard and to a screen reader, and it turns
// the same knobs that stand on the panel, by the same command: one pull is one step back.
//   const H = S88ClassicHands.of(box, track, face, hand)       with HAND (the rack page's) a pull is heard when nothing sounds
//   H.val, H.has       every input of the unit by name, in its own unit, and its { min, max }
//   H.look()           reads them again: true when something has changed since
//   H.put(set, label, merge)      { input: value } on the track
//   H.grip(el, { x, y, name, says, home, also, note, free })   EL under the hand. x and y are { k, per, log, step }: input K moves by PER for a px of the
//                      panel to the right or upward (LOG: PER octaves). SAYS() is its value in words; HOME what a double click brings back
//                      An axis that is not even has PLACE(v), its px, and BACK(px). ALSO(): what the first pull sets beside, or it would not be heard;
//                      NOTE: the key that is heard. FREE: { k, grab(), move(from, dx, up), key(across, up) }, a hand of its own: both give back a set. SPAN: [least, most, now()] of what it moves, where that is no input
//   A pull is held by ui/kit/hold.js: Escape or a second finger, and it is as if it had never been
//   S88ClassicHands.pick(face, k, i, label, at)      a button that puts input K at I, in the panel's own way (data-cl-pick)
//   S88ClassicHands.act(what, label, title, at)      a button that does something: the panel listens for data-ch-act
(function (/** @type {any} */ root) {
'use strict';
const esc = (/** @type {unknown} */ s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
let pulls = 0;
function of(/** @type {HTMLElement} */ box, /** @type {number} */ track, /** @type {any} */ face, /** @type {any=} */ hand) {
  const mine = new Set(face.module.knobs.map((/** @type {any} */ k) => k.node)), HS = root.S88Hosts, keys = /** @type {any} */ ({}), scale = /** @type {any} */ ({}), val = /** @type {any} */ ({}), has = /** @type {any} */ ({});
  const sound = root.S88Scene.audition(hand), tell1 = root.S88Scene.sayer(box); let seen = /** @type {any} */ (null), rack = /** @type {any} */ (null);
  function look() {
    const tr = root.S88.song.tracks[track]; if (!tr) return false;
    const a = HS.at(root.S88.song, track), g = a && root.S88.song.micro[a.design]; if (g === seen && tr.patch.rack === rack) return false; seen = g; rack = tr.patch.rack;
    for (const p of HS.params(root.S88.song, track)) { if (!mine.has(p.node)) continue; const m = /\.i_(\w+)$/.exec(p.node); if (!m) continue; const k = m[1], s = p.scale || 1; keys[k] = p.key; scale[k] = s; val[k] = p.value / s; has[k] = { min: p.min / s, max: p.max / s }; }
    return true;
  }
  const put = (/** @type {any} */ set, /** @type {string} */ label, /** @type {string=} */ merge) => {
    const was = root.S88.song, to = /** @type {any} */ ({}); for (const k of Object.keys(set)) { const v = Math.max(has[k].min, Math.min(has[k].max, set[k])); if (Math.abs(v - val[k]) > 1e-9) to[keys[k]] = v * scale[k]; } if (!Object.keys(to).length) return;
    root.S88C.exec('track.knobs', { t: track, set: to }, { label, ...(merge ? { merge } : {}) });
    for (const k of Object.keys(set)) if (keys[k] in to) val[k] = to[keys[k]] / scale[k]; seen = null; // (known at once, for the next move of a quick hand; and read again, since it may have been refused or be taken back)
    if (root.S88.song !== was) { const RS = root.S88RackStudio, at = HS.at(root.S88.song, track); if (RS && at) RS.state.seen = root.S88.song.micro[at.design]; } // (this panel shows it already: the page is not drawn again under the hand)
  };
  const from = (/** @type {any} */ a, /** @type {number} */ v) => (a.place ? a.place(v) : a.log ? Math.log2(v) : v), to = (/** @type {any} */ a, /** @type {number} */ q) => { const w = a.back ? a.back(q) : q, v = a.log ? 2 ** q : Math.round(w / a.step) * a.step; return Math.max(has[a.k].min, Math.min(has[a.k].max, v)); };
  function grip(/** @type {any} */ el, /** @type {any} */ o) {
    const main = o.free || o.y || o.x, per = (/** @type {any} */ a) => (a.place ? 1 : a.per), span = o.free && o.free.span || [has[main.k].min, has[main.k].max, () => val[main.k]], tell = () => { el.setAttribute('aria-valuenow', String(+span[2]().toFixed(3))); el.setAttribute('aria-valuetext', o.says()); };
    el.classList.add('ch-grip'); for (const [k, v] of Object.entries({ role: 'slider', tabindex: 0, 'aria-label': o.name, 'aria-valuemin': span[0], 'aria-valuemax': span[1], 'aria-orientation': o.y && !o.x ? 'vertical' : 'horizontal' })) el.setAttribute(k, v);
    root.S88Hold.over(el, (/** @type {PointerEvent} */ ev) => {
      if (ev.button) return; ev.preventDefault(); ev.stopPropagation(); el.focus({ preventScroll: true }); el.setPointerCapture(ev.pointerId);
      const k = box.getBoundingClientRect().width / box.offsetWidth, x0 = ev.clientX, y0 = ev.clientY, was = [o.x && from(o.x, val[o.x.k]), o.y && from(o.y, val[o.y.k])], merge = 'panel hand ' + ++pulls, more = o.also ? o.also() : {}, start = o.free && o.free.grab(); let moved = false;
      const move = (/** @type {PointerEvent} */ e) => { const dx = (e.clientX - x0) / k, dy = (y0 - e.clientY) / k; if (!moved && Math.hypot(dx, dy) < 3) return; if (!moved) { moved = true; sound.on(o.note); }
        const set = /** @type {any} */ (o.free ? { ...o.free.move(start, dx, dy) } : {}); if (o.x) set[o.x.k] = to(o.x, was[0] + dx * per(o.x)); if (o.y) set[o.y.k] = to(o.y, was[1] + dy * per(o.y)); put({ ...more, ...set }, o.name, merge);
        const r = el.querySelector('.ch-bead').getBoundingClientRect(), b = box.getBoundingClientRect(); tell1(o.says(), (r.left + r.width / 2 - b.left) / k, (r.top - b.top) / k - 12); };
      const over = () => { sound.off(); tell1(''); if (o.free && o.free.done) o.free.done(); el.classList.remove('is-held'); };
      if (!root.S88Hold.start(ev, { move, end: over, cancel: over })) return over(); el.classList.add('is-held');
    });
    // (KEY, where a step of the keyboard is larger; below 0 where up the picture is less of it)
    const stepOf = (/** @type {any} */ a) => (Math.abs(a.key || 0) > a.step ? a.key : a.step);
    if (o.home) el.addEventListener('dblclick', () => put(o.home, o.name));
    el.addEventListener('keydown', (/** @type {KeyboardEvent} */ ev) => {
      const by = /** @type {any} */ ({ ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowRight: [1, 0], ArrowLeft: [-1, 0], PageUp: [0, 10], PageDown: [0, -10] })[ev.key]; if (ev.key === 'Home' && o.home) put(o.home, o.name);
      else if (by && o.free) put({ ...(o.also ? o.also() : {}), ...o.free.key(by[0], by[1]) }, o.name, 'panel key ' + o.free.k);
      else if (by) { const a = by[0] ? o.x || o.y : o.y || o.x, n = by[0] || by[1]; put({ ...(o.also ? o.also() : {}), [a.k]: a.place ? to({ ...a, back: null }, val[a.k] + n * stepOf(a)) : to(a, from(a, val[a.k]) + n * (a.log ? 1 / 12 : stepOf(a))) }, o.name, 'panel key ' + a.k); } else return;
      ev.preventDefault(); ev.stopPropagation(); });
    tell(); return { tell };
  }
  look(); return { val, has, look, put, grip };
}
const place = (/** @type {number[]} */ [x, y, w, h]) => `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
const pick = (/** @type {any} */ face, /** @type {string} */ k, /** @type {number} */ i, /** @type {string} */ label, /** @type {string} */ title, /** @type {number[]} */ at) => { const q = face.module.knobs.find((/** @type {any} */ x) => x.node.endsWith('.i_' + k)), on = Math.round(q.value) === i; return `<button type="button" class="ch-btn${on ? ' is-in' : ''}" data-cl-pick="${q.node}.${q.param}" data-to="${i}" aria-pressed="${on}" aria-label="${esc(title)}" title="${esc(title)}" style="${place(at)}">${root.S88Classics.kit.ink(root.S88Classics.kit.word(label, at[2] / 2, at[3] / 2 + 4.7, { size: 9.4, track: 0.08, pen: 1.5 }))}</button>`; };
const act = (/** @type {string} */ what, /** @type {string} */ label, /** @type {string} */ title, /** @type {number[]} */ at) => `<button type="button" class="ch-btn" data-ch-act="${what}" aria-label="${esc(title)}" title="${esc(title)}" style="${place(at)}">${root.S88Classics.kit.ink(root.S88Classics.kit.word(label, at[2] / 2, at[3] / 2 + 4.7, { size: 9.4, track: 0.08, pen: 1.5 }))}</button>`;
/** a picture on the panel: an svg of its own size at AT @param {string} name @param {number[]} at @param {string} inside */
const stage = (name, at, inside) => `<div class="ch-stage ch-${name}" style="${place(at)}"><svg viewBox="0 0 ${at[2]} ${at[3]}">${inside}</svg></div>`;
/** a blue bead with a finger's room round it, and on it which way it goes ('v', 'h', 'x') or a word @param {string} data @param {number=} r @param {string=} way */
const bead = (data, r = 11, way = '') => `<g ${data}><circle class="ch-reach" r="${root.S88Reach.FAR - 1}"/><circle class="ch-bead" r="${r}"/>${root.S88Scene.mark(way)}</g>`;
root.S88ClassicHands = { of, pick, act, stage, bead };
})(typeof window !== 'undefined' ? window : globalThis);
