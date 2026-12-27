// THE FOURTH HAND's page (docs/FOURTH-HAND.md), at #lab:fourth-hand/in, or as a track's instrument: a bench that fills the room, with
// what goes on it in a strip over it and the part in hand in a small card. Its pictures are ui/fourth-hand-art.js, the card
// ui/fourth-hand-card.js; what goes where is ui/os/core/fourth-plate.js. What is blue is moved by dragging it: a part by the cap
// on its arbor, the weight, the flywheel's stud, the balance's. A part comes from the palette, and meshes with what it comes near.
// Brass is touched: a finger on a wheel brakes it, or pushes it on, and the engine feels it (fourthTouch).
// Every change is a command (ui/os/app/lab-fourth.js), one drag one step of undo (S88Hold). The plate is zoomed as every editor is
// (S88Pinch), and a hand on bare plate moves it. The wheels are where the engine last said, moved on evenly between two reports:
// a plate that has no engine yet is drawn as its teeth stand (S88FourthPlate.turns).
// In a rack (ui/kit/classics/fourthhand.js) each stands on a page of its own: HOST.rack is what it is set to and what is done to it,
// and the rack says when to draw. HOST.plain is its plain view alone, for the settings its drawing has no place for.
// Defines window.S88FourthHand { mount(element, host), stop(), make(): one more, page: what it shows now, for a test }.
(function (root) {
'use strict';
const msg = root.S88L10n.t, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), TAU = Math.PI * 2;
/** frames of the engine to a sixteenth, what each has beside its turns (Works.h, PARTS), s that the picture is behind, sixteenths a s with no song */
const SEEN = 16, PARTS = 12, BEHIND = 0.055, LOOSE = 5;
/** px to a mm: as near as it goes, and how near a phone begins */
const NEAREST = 16, PHONE = 4.1, NARROW = 760;
function make() {
let page = null; const self = { mount, stop, get page() { return page; } };
function stop() { if (!page) return; const p = page; page = null; p.off(); root.S88Plain.closeMenu(); }

function mount(el, host = {}) {
  if (page && host.rack && page.move) { page.move(el, host); return; }
  if (page && el.contains(page.box)) return;
  stop();
  const { S88: M, S88C: K, S88Plain: P, S88Fourth: F, S88FourthPlate: Pl, S88FourthPlayer: Player, S88FourthArt: Art, S88LabStore: Store, S88Hold: Hold } = root, { h } = P, { W, H } = Pl;
  let rack = host.rack || null; const hosted = host.hosted || null, args = a => (hosted ? { ...a, t: hosted.t } : a);
  const hold = rack ? { now: () => rack.st(), push: s => rack.push(s, dragging != null || P.dragging), stop() {} }
    : Store.page('fourth', { t: () => (hosted ? hosted.t : null), moved: s => { if (s.preset !== state.preset) chosen = null; state = s; if (!chosen) paintCard(); fresh(); } });
  const calm = root.matchMedia('(prefers-reduced-motion: reduce)');
  /** chosen: the part in hand; open: the machine's own settings are; dragging: what a hand is doing @type {any} */
  let chosen = null, open = false, folded = false, plain = !!host.plain, dragging = null, over = null, state = hold.now();

  // ---------------------------------------------------------------- winding it
  // The weight on its chain is the machine's strength: pulled up it is wound and goes, let down to the floor it stands. Wound to the
  // top it goes for twenty minutes. In a rack, and on a track, the song's own transport turns it, and it stays up while that goes.
  const LASTS = 20 * 60000, own = !rack && !hosted;
  let wound = 0, windAt = 0, hoist = true, went = false;
  const going = () => !!(own ? Player.run && !Player.run.still || Player.busy : M.status && M.status.transport && M.status.transport.playing);
  const start_ = () => { if (!going()) own ? does('play') : K.exec('transport.play'); }, stop_ = () => { if (going()) own ? does('stop') : K.exec('transport.stop'); };
  /** the weight where it is at NOW: drawn up when the machine starts, it sinks while that goes and falls when it stands. Whether it moves */
  const winds = now => {
    const dt = Math.min(100, now - (windAt || now)); windAt = now;
    if (dragging && dragging.wind) return true;
    const on = going(); if (on !== went) { went = on; fresh(); }
    if (!on) { hoist = true; wound = Math.max(0, wound - dt / 420); }
    else if (hoist) { wound = Math.min(1, wound + dt / 700); if (wound === 1) hoist = false; }
    else if (own) { wound -= dt / LASTS; if (wound <= 0) { wound = 0; stop_(); } }
    return on || wound > 0;
  };

  // ---------------------------------------------------------------- doing things
  let said = 0;
  const say = text => { line.textContent = text; clearTimeout(said); said = setTimeout(() => { said = 0; tally(); }, 5000); };
  function does(id, a = {}) {
    if (rack) { const ok = rack.run(id, a); state = hold.now(); fresh(); if (!ok) say(root.S88App.rackError || ''); return ok; }
    const v = args(a); if (!K.when('fourth.' + id, v)) { say(K.whyNot('fourth.' + id, v) || ''); return false; }
    const r = K.exec('fourth.' + id, v); if (r && r.catch) r.catch(e => say(String(e && e.message || e)));
    return r;
  }
  /** the page's copy was changed: the commands do the same */
  const push = () => { hold.push(state); fresh(); }, done = () => { if (rack) rack.done(); };
  /** what a command does, while a hand is still at it */
  const act = (id, a) => {
    if (!P.dragging && !dragging && id !== 'set') return does(id, a);
    const r = Store.change('fourth', state, id, a); if (r.no) { say(r.no); return false; }
    state = r.state; push(); return true;
  };
  const find = id => F.find(state, id), part = () => (chosen ? find(chosen) : null), P_ = () => F.plate(state);
  function choose(id) {
    const other = id !== chosen || open; chosen = id; open = false;
    if (other) { paintCard(); if (id) show(id); }
    fresh();
  }
  function takeOut() { const p = part(); if (!p) return; choose(null); does('take', { part: p.id }); top.focus({ preventScroll: true }); say(msg('fourth-taken')); }
  /** how often it comes round, in words a musician has */
  const comes = (p, V = P_()) => {
    const v = V.parts.get(p.id), n = v ? Pl.round(V, v) : 0;
    return !n ? msg('fourth-still') : Math.abs(n - 16) < 1e-9 ? msg('fourth-round-bar') : n % 16 === 0 ? msg('fourth-round-bars', { bars: n / 16 }) : msg('fourth-round', { value: n % 1 ? n.toFixed(2) : String(n) });
  };
  const g = {
    get state() { return state; }, get rack() { return rack; }, push, act, does, done, settle: () => { if (!P.dragging) done(); }, track: () => (hosted ? hosted.t : null), choose, say, comes, takeOut, plate: P_,
    dropIn: kind => dropIn(kind), turnPlain: () => { plain = !plain; open = false; paintCard(); fresh(); }, again: () => { drawn = ''; fresh(); },
    get folded() { return folded; }, fold: () => { folded = !folded; paintCard(); if (chosen) show(chosen); again(); },
    /** the step of part ID that is heard, or -1 */
    stepOf: id => { const v = now_ && going() && P_().parts.get(id), at = v && now_.at[v.arbor]; return at == null || at === false ? -1 : Math.floor(Pl.mod(at + 1e-4, 1) * v.p.len); },
  };
  const card = root.S88FourthCard(g), { button, put, shown, nameOf } = card;

  // ---------------------------------------------------------------- the page
  const bar = h('div', { class: 'fh-bar' }), line = h('p', { class: 'fh-line', role: 'status' }), value = h('div', { class: 'fh-value', hidden: true, 'aria-hidden': 'true' });
  const top = h('canvas', { role: 'application', tabindex: 0, 'data-k': 'plate', 'aria-label': msg('fourth-picture'), 'aria-description': msg('fourth-picture-help') });
  const tray = h('div', { class: 'fh-tray', role: 'group', 'aria-label': msg('fourth-tray') }), sheet = h('div', { class: 'fh-sheet' }), all = h('div', { class: 'fh-plain', hidden: true }, sheet);
  const badge = h('button', { type: 'button', class: 'fh-badge', hidden: true, 'data-k': 'badge', 'aria-haspopup': 'menu', title: msg('fourth-do-back-tip'), onclick: () => P.menu(badge, [
    { label: msg('fourth-do-back'), go: () => does('back') }, !rack && card.up() && { label: msg('fourth-edit-notes'), go: card.notes }].filter(Boolean), { label: msg('fourth-badge') }) }, msg('fourth-badge'));
  const hand = h('aside', { class: 'fh-card', hidden: true }), zoom = button(msg('fourth-near'), null, () => see(isWhole() ? 'near' : 'whole'), { k: 'zoom' });
  /** beside each part that plays a track: that track's instrument */
  const tags = h('div', { class: 'fh-tags' });
  const stage = h('div', { class: 'fh-stage' }, top, tags, badge, h('div', { class: 'fh-over' }, hand)), foot = h('div', { class: 'fh-say' }, line, !rack && zoom);
  const box = h('div', { class: 'pl fh' }, P.defs(), bar, tray, stage, foot, all, value);
  el.replaceChildren(box);
  const letGo = () => { dragging = null; value.hidden = true; done(); fresh(); };
  /** px of the screen to one of the page's: it is drawn smaller in a rack */
  const scale = () => (box.offsetWidth && box.getBoundingClientRect().width / box.offsetWidth) || 1;
  const refocus = (at, was) => { if (was) at.querySelector(`[data-k="${CSS.escape(was)}"]`)?.focus({ preventScroll: true }); }, focused = at => (at.contains(document.activeElement) ? document.activeElement.dataset.k : null);

  function paintBar() {
    const on = going(), was = focused(bar), start = F.START.find(p => p.id === state.preset) || F.START[0];
    const use = id => { choose(null); if (rack) rack.set({ use: id }, msg('fourth-do-use')); else does('use', { value: id }); see(innerWidth < NARROW && !rack ? 'near' : 'whole'); };
    bar.replaceChildren(...[
      button(msg(on ? 'fourth-do-stop' : 'fourth-do-play'), null, () => (going() ? stop_ : start_)(), { cls: 'fh-go', on, k: 'play' }),
      button(start.name, 'down', at => P.menu(at, F.START.map(p => ({ label: p.name, on: state.preset === p.id, go: () => use(p.id) })), { label: msg('fourth-do-use') }), { menu: true, k: 'use', cls: 'fh-start', tip: msg('fourth-do-use-tip') }),
      h('div', { class: 'fh-lock', title: F.SET.lock.about }, h('span', null, F.SET.lock.name), card.lock()),
      !plain && button(msg('fourth-settings'), null, () => { const to = !open; choose(null); open = to; paintCard(); fresh(); }, { on: open, k: 'settings' }),
      own && button(msg('fourth-to-song'), 'down', at => P.menu(at, [{ label: msg('fourth-do-keep'), go: () => { if (does('keep') !== false) say(msg('fourth-kept')); } }, { label: msg('fourth-do-print'), go: () => does('print') }], { label: msg('fourth-to-song') }), { menu: true, k: 'song' }),
      hosted && button(msg('fourth-do-print'), null, () => does('print'), { k: 'song' }),
      plain && !host.plain && button(msg('fourth-plain'), null, g.turnPlain, { on: true, k: 'plain' }),
    ].filter(Boolean));
    refocus(bar, was);
  }
  function paintTags() {
    tags.replaceChildren(...state.parts.map(p => {
      const w = !rack && p.voice != null && card.whose(p.voice); if (!w) return null;
      const says = msg('fourth-plays-on', { part: nameOf(p), track: w.name });
      return h('button', { type: 'button', class: 'fh-tag', 'data-id': p.id, 'data-k': 'tag' + p.id, title: says, 'aria-label': says, style: { '--c': w.c }, onclick: () => choose(p.id) }, w.sign, h('span', null, w.name));
    }).filter(Boolean));
  }
  function paintCard() {
    const p = part(), was = focused(hand); hand.hidden = !p && !open;
    if (hand.hidden) return;
    hand.classList.toggle('folded', folded); hand.setAttribute('aria-label', p ? nameOf(p) : msg('fourth-settings')); hand.replaceChildren(...(p ? card.part(p) : card.machine())); refocus(hand, was);
    // (it lies in the corner where it covers the least: the part itself last of all)
    if (!wide || !rack && innerWidth < NARROW) return;
    const w = hand.offsetWidth + 24, t = hand.offsetHeight + 24, V = P_(); let best = null;
    for (const [left, high] of [[false, false], [false, true], [true, false], [true, true]]) {
      const x0 = left ? 0 : wide - w, y0 = high ? 0 : tall - t, clear = q => { const x = (q.x - cam.x) * cam.k, y = (q.y - cam.y) * cam.k; return Math.min(q.r * cam.k, q.r * cam.k - Math.hypot(x - clamp(x, x0, x0 + w), y - clamp(y, y0, y0 + t))); };
      const cost = V.all.reduce((n, q) => n + Math.max(0, clear(q)) * (q.id === chosen ? 20 : q.id === 1 ? 2 : 1), 0) + (left ? 1 : 0);
      if (!best || cost < best.cost - 0.5) best = { left, high, cost };
    }
    hand.classList.toggle('left', best.left); hand.classList.toggle('high', best.high);
  }

  // ---------------------------------------------------------------- how near it is seen: K px to a mm, X and Y what is at its corner
  let cam = { k: 1, x: 0, y: 0 }, wide = 0, tall = 0, set_ = false, slide = 0;
  const least = () => Math.min(wide / W, tall / H), most = () => Math.max(NEAREST, least());
  /** (what the card covers of the plate can be drawn up from under it) */
  const under = () => (!rack && innerWidth < NARROW && !hand.hidden ? hand.offsetHeight : 0);
  function look(k, x, y) {
    k = clamp(k, least(), most()); const w = wide / k, t = tall / k, more = under() / k;
    cam = { k, x: w >= W ? (W - w) / 2 : clamp(x, 0, W - w), y: t >= H + more ? (H - t) / 2 : clamp(y, 0, H + more - t) }; again();
    zoom.lastChild.textContent = msg(isWhole() ? 'fourth-near' : 'fourth-whole');
  }
  const isWhole = () => cam.k <= least() + 0.01;
  function see(how) {
    if (how === 'whole') return look(0, 0, 0);
    const v = chosen && P_().parts.get(chosen), k = Math.max(PHONE, least() * 2);
    look(k, v ? v.x - wide / k / 2 : 0, v ? v.y - (tall - under()) / k / 2 : 0);
  }
  /** part ID is drawn out from under the card, or in from beyond the edge */
  function show(id) {
    const v = P_().parts.get(id); if (rack || !v) return;
    const m = 18, x0 = cam.x, y0 = cam.y, w = wide / cam.k, t = (tall - under()) / cam.k;
    const x = v.x - m < x0 ? v.x - w / 2 : v.x + m > x0 + w ? v.x - w / 2 : x0, y = v.y - m < y0 ? v.y - t / 2 : v.y + m > y0 + t ? v.y - t / 2 : y0;
    if (w >= W && t >= H || x === x0 && y === y0) return;
    if (calm.matches) return look(cam.k, x, y);
    const t0 = performance.now(), my = ++slide; const go = () => { if (my !== slide || !page) return; const f = clamp((performance.now() - t0) / 220, 0, 1), e = 1 - (1 - f) ** 3; look(cam.k, x0 + (x - x0) * e, y0 + (y - y0) * e); if (f < 1) requestAnimationFrame(go); }; go();
  }
  const pinch = rack ? null : root.S88Pinch.on(stage, {
    can: times => !dragging && !plain && (times > 1 ? cam.k < most() - 0.01 : cam.k > least() + 0.01),
    by(times, x, y, x0, y0) { ++slide; const r = top.getBoundingClientRect(), a = cam.x + (x0 - r.left) / cam.k, b = cam.y + (y0 - r.top) / cam.k, k = clamp(cam.k * times, least(), most()); look(k, a - (x - r.left) / k, b - (y - r.top) / k); },
  });
  if (!rack) top.addEventListener('wheel', e => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || dragging) return; const { x, y } = cam, by = e.deltaMode ? 33 : 1; ++slide;
    look(cam.k, x + e.deltaX * by / cam.k, y + e.deltaY * by / cam.k); if (cam.x !== x || cam.y !== y) { e.preventDefault(); e.stopPropagation(); }
  }, { passive: false });

  // ---------------------------------------------------------------- what the engine measured, and what is heard of it now
  const frames = new Map(), how = new Map(), lit = new Map(), blows = new Map(), pending = new Map(), seen = new Set(), bpm = () => (M.song && M.song.bpm) || 120;
  let shownAt = null, last = null, lastTold = 0, reports = 0, many = 0, kept = null; const names = Pl.names;
  const report = () => (rack ? rack.now() : hosted ? hosted.now() : Player.now()), key = (a, b) => a + ':' + b, turns_ = n => n.turning ?? n.on;
  function told(n, now) {
    if (last && (Math.abs(n.pos - last.pos) > 4 || n.load.length !== many)) { frames.clear(); shownAt = null; }
    const w = many = n.load.length, first = Math.round(n.from * SEEN), V = P_(), of = kind => V.order.filter(v => v.kind === kind), carries = [of('box'), of('hammer')]; last = n; lastTold = now; ++reports;
    for (let i = 0; i < n.frames.length / w; ++i) frames.set(first + i, [n.frames.slice(i * w, i * w + w), n.parts.slice(i * PARTS, i * PARTS + PARTS)]);
    for (const k of frames.keys()) if (k < first - 30) frames.delete(k);
    for (let i = 0; i + 6 < n.events.length; i += 7) {
      const [at, , much, q, pin, , kind] = n.events.slice(i, i + 7), v = kind === 2 || kind === 3 ? carries[0][q] : kind === 4 ? carries[1][q] : null;
      if (v) pending.set(at.toFixed(3) + key(v.id, pin), { at, part: v.id, pin, kind, much });
    }
  }
  /** the place that is heard now, in sixteenths, or null */
  function follow(now) {
    const n = report();
    if (!n || !n.on || !n.load) { if (last) { last = null; frames.clear(); shownAt = null; } return null; }
    if (n !== last) told(n, now);
    const rate = turns_(n) ? bpm() / 15 : LOOSE, to = n.pos + Math.min(0.12, (now - lastTold) / 1000) * rate - BEHIND * rate;
    shownAt = shownAt == null || Math.abs(to - shownAt) > 1 ? to : Math.max(shownAt, shownAt + (to - shownAt) * 0.5);
    for (const [k, e] of pending) if (e.at <= shownAt) {
      pending.delete(k); if (seen.has(k)) continue;
      seen.add(k); if (seen.size > 200) seen.delete(seen.values().next().value);
      how.set(key(e.part, e.pin), e.kind);
      if (e.kind === 4) blows.set(e.part, { at: now, blow: clamp(e.much / 330, 0.12, 1) }); else if (e.kind === 2) lit.set(key(e.part, e.pin), now);
    }
    return shownAt;
  }
  // (a frame may be missing, where the engine's word came late: the last one before it stands in)
  const between = at => {
    const x = at * SEEN; let k = Math.floor(x);
    if (!frames.has(k)) { let near = null; for (const l of frames.keys()) if (near == null || (l <= k ? near > k || l > near : near > k && l < near)) near = l; if (near == null) return null; k = near; }
    const a = frames.get(k), b = frames.get(k + 1) || a, f = clamp(x - k, 0, 1);
    return [a[0].map((v, i) => { let d = b[0][i] - v; d -= Math.round(d / 65536) * 65536; return (v + d * f) / 65536; }), a[1].map((v, i) => (v + (b[1][i] - v) * f) / 1000)];
  };
  /** which arbors carry too much: from the weight to the one that takes the most of it for itself, which is where it is held */
  let stuck = false, heldBy = null;
  function heat(n, V) {
    if (!n || !n.stalled || n.load.length !== V.arbors.length) { heldBy = null; return []; }
    const up = i => { const l = V.links.find(x => x.to === i); return l ? l.a : -1; }, mine = n.load.map((v, i) => v - Math.max(0, ...V.links.filter(l => l.a === i || l.b === i).map(l => n.load[l.to]))), out = [];
    let at = 0; mine.forEach((v, i) => { if (V.order.some(q => q.arbor === i && q.kind !== 'gear') && (!at || v > mine[at])) at = i; });
    heldBy = V.order.find(v => v.arbor === at && v.kind !== 'gear') || null;
    for (let i = at; i >= 0; i = up(i)) out[i] = 0.85;
    return out;
  }

  // ---------------------------------------------------------------- drawing
  let bed = null, bedFor = null, raf = 0, frame = 0, now_ = null, due = true; const dpr = () => Math.min(3, root.devicePixelRatio || 1);
  const again = () => { if (rack) { due = true; return; } if (!raf) raf = requestAnimationFrame(draw); };
  function size() {
    const w = stage.clientWidth, t = stage.clientHeight, d = dpr(), was = [wide, tall]; if (!w || !t) return false;
    if (top.width !== Math.round(w * d) || top.height !== Math.round(t * d)) { top.width = Math.round(w * d); top.height = Math.round(t * d); }
    if (w === was[0] && t === was[1]) return true;
    const whole = !set_ ? rack || w >= NARROW : cam.k <= Math.min(was[0] / W, was[1] / H) + 0.01; wide = w; tall = t;
    if (whole) look(0, 0, 0); else if (!set_) look(PHONE, 0, 0); else look(cam.k, cam.x, cam.y);
    set_ = true; return true;
  }
  /** the still plate, as fine as it is seen, within reason */
  function ground(V) {
    const need = cam.k * dpr(), px = [3, 5, 7.5, 10].find(v => v >= need * 0.95) || 10, k = V.all.filter(o => o.z === 0 && o.what === 'gear').map(o => [o.x, o.y, o.r]).join() + '/' + px;
    if (k !== bedFor) { bedFor = k; bed = Art.ground(V, px); } return bed;
  }
  function draw(now) {
    raf = 0; if (!page || page.box !== box) return;
    if (!box.isConnected) { stop(); return; }
    if (plain) { if (report() && !rack) again(); return; }
    if (!size()) { again(); return; }
    // (for less motion the machine stands still; the steps in the card still tell where it is)
    const winding = winds(now), at = follow(now), s = (dragging && dragging.next) || state, V = F.plate(s), base = P_(), f = at != null ? between(at) : null, n = last, l = names(V), still = calm.matches;
    if (f && f[0].length === base.arbors.length) kept = { pos: at, at: new Map(names(base).map((k, i) => [k, f[0][i]])), more: f[1] };
    const even = Pl.turns(V, kept ? kept.pos : 0), turned = V.arbors.map((_, i) => (kept && kept.at.has(l[i]) ? kept.at.get(l[i]) : even[i])), more = kept ? kept.more : Array(PARTS).fill(0);
    if (dragging && dragging.still) V.arbors.forEach((a, i) => { if (!a.rate && dragging.still.has(l[i])) turned[i] = dragging.still.get(l[i]); });
    const live = n && !still, same = s === state;
    now_ = { px: cam.k, at: turned, pos: kept ? kept.pos : 0, comb: more[0], shaft: more[1], hammer: more.slice(2, 10), air: more.slice(10, 12), ring: live ? n.ring : [], load: n && same ? n.load : null, hot: same ? heat(n, base) : [],
      lit: (a, b) => { const t = lit.get(key(a, b)); return t == null ? 0 : clamp(1 - (now - t) / 240, 0, 1); }, blow: id => { const b = blows.get(id); return b && !still ? { blow: b.blow, since: (now - b.at) / 1000 } : { blow: 0, since: 999 }; },
      chosen, over, time: now, going: live && turns_(n) ? 1 : 0, ghost: dragging && dragging.ghost, finger: dragging && dragging.finger, wound, see: [cam.x, cam.y, wide / cam.k, tall / cam.k] };
    const c = top.getContext('2d'), d = dpr(), z = cam.k * d; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#1b1e22'; c.fillRect(0, 0, top.width, top.height);
    c.setTransform(z, 0, 0, z, -cam.x * z, -cam.y * z); c.imageSmoothingQuality = 'high'; c.drawImage(ground(V), 0, 0, W, H);
    Art.draw(c, s, V, still && kept ? { ...now_, at: Pl.turns(V, 0), pos: 0 } : now_);
    const bx = F.boxOf(state), v = bx && F.changed(bx) && !dragging && base.parts.get(bx.id); badge.hidden = !v;
    if (v) badge.style.transform = `translate(${((v.x - cam.x) * cam.k).toFixed(1)}px, ${((v.y - Pl.DISC * 0.62 - cam.y) * cam.k).toFixed(1)}px) translate(-50%, -50%)`;
    tags.hidden = !!dragging;
    for (const e of tags.children) {
      const q = base.parts.get(+e.dataset.id); if (!q) continue;
      const o = q.sounder || { x: q.x, y: q.y, r: Pl.DISC * 0.62 };
      e.style.transform = `translate(${((o.x - cam.x) * cam.k).toFixed(1)}px, ${((o.y + o.r - cam.y) * cam.k + 6).toFixed(1)}px) translateX(-50%)`;
    }
    card.steps(); if (n && !!n.stalled !== stuck) { stuck = !!n.stalled; tally(); } else if (stuck) tally();
    ++frame; if (n || dragging || winding || [...blows.values()].some(b => now - b.at < 3000)) again();
  }

  // ---------------------------------------------------------------- the plate under a hand
  const spot = (c, ev) => { const r = c.getBoundingClientRect(), z = scale(); return [(ev.clientX - r.left) / z, (ev.clientY - r.top) / z]; }, mm = ev => { const [x, y] = spot(top, ev); return [cam.x + x / cam.k, cam.y + y / cam.k]; };
  /** a finger is wider than a mouse: 44 px across */
  const reach = ev => (ev && ev.pointerType && ev.pointerType !== 'mouse' ? 22 : 13) / Math.min(1, scale()) / cam.k;
  /** the parts whose caps lie over one another at part ID's, the top one first */
  const stack = id => { const V = P_(), v = V.parts.get(id); return V.order.filter(q => Math.hypot(q.x - v.x, q.y - v.y) < 0.1).sort((a, b) => b.z - a.z).map(q => q.id); };
  /** of several caps in one place the hand has the top one, or the one of them that is in hand already */
  const above = q => { if (q.what !== 'part') return q; const l = stack(q.id), id = l.includes(chosen) ? chosen : l[0]; return { ...q, id, key: id }; };
  /** a cap tapped: that part in hand. Tapped again, the one under it */
  const tapped = id => { const l = stack(id); choose(id === chosen && l.length > 1 ? l[(l.indexOf(id) + 1) % l.length] : id); };
  /** what is there: { what, id, ... }: the blue things first, then the wheels */
  function hit([x, y], far) {
    const V = P_(), out = [], w = Art.weightAt(state, wound), f = Art.flyAt(state), t = Art.studAt(state);
    const add = (what, a, b, r, more) => { const R = Math.max(r, Math.min(far, 9)), d = Math.hypot(x - a, y - b) / R; if (d < 1) out.push({ what, d, ...more }); };
    // (the weight is taken anywhere on its brass)
    add('weight', w.x, clamp(y, w.y - w.h / 2, w.y + w.h / 2), Math.max(4, w.w / 2), { key: 'weight' }); add('fly', f.x, f.y, 1.6, { key: 'fly' }); add('error', t.x, t.y, 1.6, { key: 'error' });
    for (const v of V.order) { add('part', v.x, v.y, 2.6, { id: v.id, key: v.id }); const q = (chosen === v.id || v.kind === 'chain') && Art.sideAt(v); if (q) add('to', q.x, q.y, 2.6, { id: v.id, key: 'to' + v.id }); }
    for (const l of V.links) if (l.kind === 'chain' && l.from != null) { const q = Art.hookAt(l); add('hook', q.x, q.y, 1.6, { id: l.part, key: 'hook' + l.part }); }
    if (out.length) return above(out.sort((a, b) => a.d - b.d)[0]);
    let best = null;
    for (const o of V.all) if (Math.hypot(x - o.x, y - o.y) < o.r + 1 && (!best || o.z >= best.z)) {
      const v = V.parts.get(o.id), kind = v.kind, outer = v.ox != null && (kind === 'clutch' || kind === 'adder' ? o.z === v.z + 2 : o.x === v.ox && o.y === v.oy);
      best = { what: o.what === 'sounder' ? 'body' : 'wheel', id: o.id, arbor: outer ? v.out : kind === 'adder' && o.z === v.z + 1 && v.second != null ? v.second : v.arbor, z: o.z, x: o.x, y: o.y };
    }
    return best;
  }
  /** a hand that has hold of something: MOVE as it goes, END when it is let go: whether it moved, and whether it was taken back */
  function gesture(ev, move, end) {
    ev.preventDefault(); const x = ev.clientX, y = ev.clientY; let moved = false, at = ev;
    // (the window has the pointer until it is let go, wherever it goes; where it is lost, so is what it had hold of)
    try { top.setPointerCapture(ev.pointerId); } catch { /* a press that is over already */ }
    const ok = Hold.start(ev, { move(m) { if (m.pointerType === 'mouse' && !m.buttons) { Hold.cancel(); return; } at = m; moved ||= Math.hypot(m.clientX - x, m.clientY - y) > 4; if (moved) move(m); }, end: m => end(moved, m, false), cancel: () => { if (!rack) state = hold.now(); end(moved, at, true); } });
    if (!ok) { dragging = null; return false; }
    return true;
  }
  const where = q => Object.fromEntries(['by', 'on', 'at', 'x', 'y', 'to', 'far'].filter(k => q[k] != null).map(k => [k, q[k]]));
  const freeze = () => new Map(names(P_()).map((k, i) => [k, now_ ? now_.at[i] : 0]));
  const tell = (text, x, y) => {
    value.hidden = false; value.textContent = text; const w = value.offsetWidth;
    if (rack) { const b = spot(box, { clientX: x, clientY: y }); value.style.transform = `translate(${clamp(b[0] - w / 2, 6, box.offsetWidth - w - 6)}px, ${Math.max(6, b[1] - 74)}px)`; return; } // (what is drawn at a scale is its own window)
    value.style.position = 'fixed'; value.style.transform = `translate(${clamp(x - w / 2, 6, innerWidth - w - 6)}px, ${Math.max(6, y - 74)}px)`;
  };
  /** a part carried over the plate, from the palette or from where it was. It stays under the hand; a ring shows where it would go, and
   * near there it falls into place. What it drove stays where it is. Let go off the plate, it is taken away */
  function carry(ev, p, isNew, off = [0, 0]) {
    // (one more than a plate may have is not carried, only said)
    if (isNew && full(p.kind)) { ev.preventDefault(); return; }
    const from = isNew ? { ...state, parts: state.parts.concat(p) } : Pl.lifted(state, p.id), r = p.teeth / 2, lay = ['by', 'on', 'at', 'x', 'y'];
    const bare = Object.fromEntries(Object.entries(from.parts.find(q => q.id === p.id)).filter(([k]) => !lay.includes(k))), alone = (x, y) => ({ ...from, parts: from.parts.map(q => (q.id === p.id ? { ...bare, x, y } : q)) });
    const away = (m, [x, y]) => { const b = stage.getBoundingClientRect(); return m.clientX < b.left || m.clientX > b.right || m.clientY < b.top || m.clientY > b.bottom || x < -4 || y < -4 || x > W + 4 || y > H + 4; };
    dragging = { part: p.id, still: freeze() }; let want = null, busy = 0, near = false, at = ev;
    const place = m => { at = m; const [x, y] = mm(m); want = [x + off[0], y + off[1]]; };
    const look_ = () => {
      busy = 0; if (!dragging || !want) return;
      const [x, y] = want, out = away(at, want), was = dragging.fit, f = out ? null : Pl.fit(isNew ? from : state, p, x, y, 6, { was: was && was.part, far: 9 }); dragging.fit = f;
      const far = f ? Math.hypot(f.x - x, f.y - y) : 99, set = f && Pl.set(from, f.part), V = set && F.plate(set), v = V && V.parts.get(p.id), l = v && V.links.find(z => z.part === p.id && z.kind === 'teeth'); near = far < (near ? 4 : 2.4);
      dragging.next = near ? set : out && isNew ? state : alone(x, y);
      dragging.ghost = v ? { ok: true, shapes: near ? [] : [{ x: f.x, y: f.y, r, what: 'gear' }], meet: l ? [l.x, l.y] : null, by: l ? V.parts.get(l.from).rim : null } : { ok: false, shapes: out ? [] : [{ x, y, r, what: 'gear' }] };
      tell(v ? (f.how !== 'free' || v.parent != null ? msg('fourth-teeth-n', { n: p.teeth, comes: comes(v.p, V) }) : msg('fourth-free')) : msg(out ? 'fourth-let-go' : 'fourth-why-room'), at.clientX, at.clientY); again();
    };
    gesture(ev, m => { place(m); if (!busy) busy = requestAnimationFrame(look_); }, (moved, m, cancelled) => {
      cancelAnimationFrame(busy); if (moved && !cancelled) { place(m); look_(); }
      const f = dragging && dragging.fit; dragging = null; value.hidden = true;
      if (!moved) { if (cancelled) { /* two fingers: it was no press */ } else if (isNew) dropIn(p.kind); else tapped(p.id); }
      else if (cancelled) { /* it is where it was */ }
      else if (f) {
        const id = isNew ? state.next : p.id;
        if (isNew ? does('add', { kind: p.kind, teeth: p.teeth, ...where(f.part), mesh: true }) !== false && find(id) : does('place', { part: p.id, ...where(f.part), mesh: true }) !== false) choose(id);
      } else if (!isNew && away(m, want)) { chosen = p.id; takeOut(); } else say(msg(isNew && away(m, want) ? 'fourth-hint' : 'fourth-why-room'));
      done(); fresh();
    });
  }
  /** as many of a kind as a plate has room for: it says so */
  const full = kind => {
    const most = Pl.LIMIT[kind], no = most && state.parts.filter(q => q.kind === kind).length >= most;
    if (no) say(msg('fourth-why-most', { most }));
    return no;
  };
  /** a tap in the palette: it goes where it turns, near what is in hand, or near the middle of what is seen */
  function dropIn(kind) {
    if (full(kind)) return;
    const p = F.part(kind, state.next), id = state.next;
    const mid = [clamp(cam.x + wide / cam.k / 2, 0, W), clamp(cam.y + tall / cam.k / 2, 0, H)], v = chosen && P_().parts.get(chosen), [x, y] = v ? [v.x, v.y] : mid;
    const best = Pl.drop(state, p, x, y, chosen); if (!best) { say(msg('fourth-why-room')); return; }
    if (does('add', { kind, teeth: p.teeth, ...where(best.part), mesh: true }) !== false && find(id)) { choose(id); say(nameOf(p) + '. ' + comes(find(id))); }
  }
  function paintTray() {
    tray.replaceChildren(...F.KINDS.map(kind => {
      const c = h('canvas', { 'aria-hidden': 'true' }), b = h('button', { type: 'button', class: 'fh-bit', 'data-k': 'tray-' + kind, title: msg('fourth-kind-' + kind + '-about') }, c, h('span', null, msg('fourth-kind-' + kind)));
      Art.part(c, kind, 60, dpr()); b.addEventListener('pointerdown', ev => { if (!ev.button) carry(ev, F.part(kind, state.next), true); });
      b.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); dropIn(kind); } }); return b;
    }));
  }
  /** a finger on a wheel: the engine has it, and says what it does. RADIANS from where it was taken, the way the arbor goes */
  const touch = (arbor, turn, far) => (hosted ? hosted.touch && hosted.touch(arbor, turn, far) : rack ? rack.hand && rack.hand('fourthTouch', arbor, turn, far) : Player.touch(arbor, turn, far));
  /** what a hand does with each thing: WITH(ev, q, xy) */
  const HANDS = {
    part(ev, q, xy) { const v = P_().parts.get(q.id); carry(ev, find(q.id), false, [v.x - xy[0], v.y - xy[1]]); },
    // (what stands beside a part is swung round it; the far end of a chain goes where the hand does, and meshes there)
    to(ev, q) {
      const v = P_().parts.get(q.id), was = state, chain = v.kind === 'chain'; dragging = {};
      gesture(ev, m => {
        const [x, y] = mm(m), a = Math.atan2(y - v.y, x - v.x) * 180 / Math.PI, to = Pl.mod(chain ? Math.round(a) : Math.round(a / 15) * 15, 360), far = clamp(Math.round(Math.hypot(x - v.x, y - v.y)), 14, 240);
        const s = { ...was, parts: was.parts.map(z => (z.id === q.id ? { ...z, to, ...(chain ? { far } : {}) } : z)) }; if (Pl.room(s, q.id)) return;
        state = chain ? Pl.joined(s) : s; push(); if (chain) { const p = find(q.id); tell(comes(p), m.clientX, m.clientY); }
      }, (moved, _m, cancelled) => { if (!moved && !cancelled) choose(q.id); letGo(); });
    },
    hook(ev, q) {
      dragging = { ghost: null }; let to = null; const mine = Pl.under(state, q.id);
      gesture(ev, m => {
        const [x, y] = mm(m), V = P_(); to = null; let d = 7;
        for (const v of V.parts.values()) { const k = Math.hypot(x - (v.ox ?? v.x), y - (v.oy ?? v.y)); if (k < d && !mine.includes(v.id)) { d = k; to = v; } }
        dragging.ghost = { ok: !!to, shapes: [to ? { x: to.ox ?? to.x, y: to.oy ?? to.y, r: 3.6 } : { x, y, r: 1.6 }] }; tell(msg(to ? 'fourth-chain-on' : 'fourth-chain-off'), m.clientX, m.clientY); again();
      }, (moved, _m, cancelled) => { if (moved && !cancelled) does('chain', { part: q.id, ...(to ? { from: to.id } : {}) }); letGo(); });
    },
    weight(ev, _q, xy) {
      const o = Art.weightAt(state, wound).y - xy[1], was = [wound, hoist]; dragging = { wind: true };
      gesture(ev, m => { wound = Math.round(Art.windFrom(mm(m)[1] + o) * 24) / 24; again(); }, (moved, _m, cancelled) => { if (cancelled) [wound, hoist] = was; else hoist = !moved; if (!cancelled) (moved ? wound > 0.12 : !going()) ? start_() : stop_(); letGo(); });
    },
    wheel(ev, q, xy) {
      const dir = P_().arbors[q.arbor].dir, far = Math.hypot(xy[0] - q.x, xy[1] - q.y); let was = Math.atan2(xy[1] - q.y, xy[0] - q.x), sum = 0; dragging = { finger: xy };
      if (!gesture(ev, m => { const [x, y] = mm(m), a = Math.atan2(y - q.y, x - q.x), d = a - was; was = a; sum += Math.atan2(Math.sin(d), Math.cos(d)); dragging.finger = [x, y]; if (own) start_(); touch(q.arbor, sum * dir, far); },
        (moved, _m, cancelled) => { touch(-1, 0, 0); if (!moved && !cancelled && q.id !== 1) choose(q.id); letGo(); })) return;
      touch(q.arbor, 0, far); again();
    },
    body(ev, q) { bare(ev, () => choose(q.id)); },
    fly: (ev, _q, xy) => stud(ev, xy, 'drive.fly', Art.flyAt, Art.flyFrom), error: (ev, _q, xy) => stud(ev, xy, 'drive.error', Art.studAt, Art.studFrom),
  };
  function stud(ev, xy, k, at, from) {
    const c = at(state), o = [c.x - xy[0], c.y - xy[1]]; dragging = {}; tell(shown(k), ev.clientX, ev.clientY);
    gesture(ev, m => { const [x, y] = mm(m); put(k, from(x + o[0], y + o[1])); tell(shown(k), m.clientX, m.clientY); }, letGo);
  }
  /** nothing a hand can take: it moves the plate */
  function bare(ev, tap) {
    const { x, y } = cam, x0 = ev.clientX, y0 = ev.clientY; ++slide;
    gesture(ev, m => { if (!rack) look(cam.k, x - (m.clientX - x0) / cam.k, y - (m.clientY - y0) / cam.k); }, (moved, _m, cancelled) => { if (!moved && !cancelled) tap(); });
  }
  top.addEventListener('pointerdown', ev => { if (ev.button || !wide) return; const xy = mm(ev), q = hit(xy, reach(ev)); top.classList.remove('keyed'); top.focus({ preventScroll: true }); if (q) HANDS[q.what](ev, q, xy); else bare(ev, () => choose(null)); });
  top.addEventListener('pointermove', ev => {
    if (dragging || ev.pointerType !== 'mouse' || !wide) return; const q = hit(mm(ev), reach(ev)), k = q && q.key || null;
    top.style.cursor = !q ? '' : q.key ? 'grab' : 'pointer'; if (k !== over) { over = k; again(); }
  });
  top.addEventListener('pointerleave', () => { if (over != null) { over = null; again(); } });
  top.addEventListener('lostpointercapture', () => { if (dragging && Hold.held) Hold.cancel(); });
  top.addEventListener('dblclick', ev => { const q = hit(mm(ev), reach(ev)), k = q && { fly: 'drive.fly', error: 'drive.error' }[q.what]; if (k) { put(k, F.SET[k].def); done(); } });
  /** the next place that a part fits in that way */
  function step(p, [dx, dy]) {
    const v = P_().parts.get(p.id);
    for (let k = 1; k < 40; ++k) {
      const f = Pl.fit(state, p, v.x + dx * k * 1.5, v.y + dy * k * 1.5); if (!f) continue;
      const w = F.plate(Pl.set(Pl.lifted(state, p.id), f.part)).parts.get(p.id); if ((w.x - v.x) * dx + (w.y - v.y) * dy <= 0.8) continue;
      does('place', { part: p.id, ...where(f.part), mesh: true }); show(p.id); say(comes(find(p.id))); return;
    }
  }
  top.addEventListener('keyup', () => top.classList.add('keyed'));
  top.addEventListener('keydown', ev => {
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
    const l = state.parts, i = l.findIndex(p => p.id === chosen), p = part(), way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key], next = { '[': -1, ']': 1 }[ev.key], teeth = { '+': 1, '=': 1, '-': -1 }[ev.key];
    if (next) { if (!l.length) return; const q = l[(i + next + l.length) % l.length]; choose(q.id); say(nameOf(q) + '. ' + comes(q)); }
    else if (!p) return;
    else if (ev.key === 'Delete' || ev.key === 'Backspace') takeOut();
    else if (ev.key === 'Escape') choose(null);
    else if (way) step(p, way);
    else if (teeth) { put('g' + p.id + '.teeth', p.teeth + teeth); done(); say(shown('g' + p.id + '.teeth') + '. ' + comes(find(p.id))); }
    else return;
    ev.preventDefault(); ev.stopPropagation();
  });

  // ---------------------------------------------------------------- what will miss, asked when something changed
  // (what the page's worker works out: compute.js. A change that moves no pin of the box, a name or a level, asks nothing)
  let asked = 0, missing = null, line_ = '', about = '';
  const ask = () => {
    const s = state, bx = F.boxOf(s);
    if (!M.call || !root.S88App.fourthHappens || !bx || !bx.notes.length) { clearTimeout(asked); about = ''; missing = null; return; }
    const { cams: _c, bellows: _b, board: _o, level: _l, felt: _f, ...rest } = JSON.parse(F.spec(s)), key = JSON.stringify(rest);
    if (key === about || dragging || P.dragging) return;
    clearTimeout(asked); asked = setTimeout(() => {
      about = key; const b = F.bars(s), n = Math.max(1, Math.min(8, Number.isFinite(b) ? Math.ceil(b) : 8)) * 16;
      root.S88App.fourthHappens(s, 0, n).then(l => {
        if (about !== key || !page || page.box !== box) return;
        missing = [l.filter(e => e.kind === 3).length, l.filter(e => e.kind < 4).length]; tally();
      }).catch(() => { if (about === key) { about = ''; missing = null; tally(); } }); // (what was found of another plate is not said of this one)
    }, 260);
  };
  function tally() {
    if (said) return;
    const lost = missing && missing[0] > missing[1] * 0.04, t = !rack && Player.say || (stuck ? msg('fourth-stalled', { part: heldBy ? nameOf(heldBy.p) : '' }) : !state.parts.length ? msg('fourth-empty') : lost ? msg('fourth-misses', { count: missing[0], all: missing[1] }) : msg('fourth-hint'));
    if (line_ !== t || line.textContent !== t) line.textContent = line_ = t;
    line.classList.toggle('hot', stuck);
  }

  // ---------------------------------------------------------------- together
  let drawn = '', seenBar = '', seenHand = '', seenTags = '';
  function paintPlain() { const shape = JSON.stringify(state); if (shape === drawn || P.dragging || all.contains(document.activeElement) && document.activeElement.matches('input')) return; drawn = shape; const was = focused(all); card.plain(sheet); refocus(all, was); }
  /** something changed: draw it again */
  function fresh() {
    if (!page) return;
    if (chosen && !find(chosen)) { chosen = null; paintCard(); }
    const b = JSON.stringify([state.preset, state.lock, plain, open, going()]); if (b !== seenBar && !P.dragging) { seenBar = b; paintBar(); }
    tray.hidden = stage.hidden = foot.hidden = plain; all.hidden = !plain; bar.hidden = !!host.plain;
    // (a control that is being turned is left as it is; one that something else moved shows it)
    for (const e of hand.querySelectorAll('.rg')) { const k = e.dataset.k, x = k && F.setting(state, k); if (x && !x.names && e.sees && !e.classList.contains('turning')) e.sees(card.get(k)); }
    const p = part(), k = JSON.stringify([chosen, open, p && [p.what, p.voice, p.len > 16], state.comb.held, M.song.tracks.length]);
    if (k !== seenHand && !P.dragging) { seenHand = k; paintCard(); } else if (p) { const e = hand.querySelector('.fh-comes'); if (e) e.textContent = comes(p); }
    const who = JSON.stringify(state.parts.map(q => { const t = q.voice != null && M.song.tracks[q.voice]; return t ? [q.id, q.voice, t.name, t.mode, !!t.host, t.patch && (t.patch.ops || []).map(o => [o.type, o.level])] : 0; }));
    if (who !== seenTags) { seenTags = who; paintTags(); }
    if (plain) paintPlain();
    ask(); tally(); again();
  }
  if (!rack) Player.changed = () => { if (!Player.run) { shownAt = null; last = null; stuck = false; frames.clear(); pending.clear(); } tally(); fresh(); };
  const watch = new ResizeObserver(() => again()); watch.observe(stage); const pulse = rack ? 0 : setInterval(() => { if (report()) again(); }, 200);
  page = {
    box,
    off() { watch.disconnect(); if (pinch) pinch(); clearInterval(pulse); clearTimeout(asked); clearTimeout(said); cancelAnimationFrame(raf); if (dragging && dragging.finger) touch(-1, 0, 0); hold.stop(); if (rack) return; Player.changed = null; if (!hosted) Player.stop(); },
    look: () => ({ state, chosen, reports, frame, missing, at: shownAt, now: now_, cam, stuck, plate: P_(), dragging: !!dragging, how }), see,
    /** the rack is drawn again: the same page in its new place, with the finger's focus where it was */
    move: rack && ((to, next) => { rack = next.rack; const was = last_; to.append(box); state = hold.now(); if (was && document.activeElement === document.body) was.focus({ preventScroll: true }); fresh(); }),
    /** the rack's own time to draw: NOW in ms, once there is something to */
    seeAt: now => { const s = dragging ? state : hold.now(); if (s !== state) { state = s; fresh(); } if (!due && !report() && going() === went) return; due = false; draw(now); },
  };
  /** @type {any} */ let last_ = null; if (rack) { box.addEventListener('focusin', ev => { last_ = ev.target; }); box.addEventListener('focusout', ev => { if (ev.relatedTarget) last_ = null; }); }
  paintTray(); fresh();
}
return self;
}
const first = make(); /** @type {any} */ (first).make = make; root.S88FourthHand = first;
})(window);
