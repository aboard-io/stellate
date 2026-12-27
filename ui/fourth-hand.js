// THE FOURTH HAND's page (docs/FOURTH-HAND.md), at #lab:fourth-hand/in, or as a track's instrument. Its pictures are
// ui/fourth-hand-art.js; what goes where is ui/os/core/fourth-plate.js. What is blue is moved by dragging it: a part by the cap
// on its arbor, a pin, a step, the weight, the flywheel's stud, the balance's. A part comes from the tray, and meshes with what it
// comes near. Brass is touched: a finger on a wheel brakes it, or pushes it on, and the engine feels it (fourthTouch).
// Every change is a command (ui/os/app/lab-fourth.js), one drag one step of undo. The plain view has all of it as controls.
// The wheels are where the engine last said, moved on evenly between two reports. Nothing here works out a movement of its own:
// a plate that has no engine yet is drawn as its teeth stand (S88FourthPlate.turns).
// In a rack (ui/kit/classics/fourthhand.js) each stands on a page of its own: HOST.rack is what it is set to and what is done to it,
// and the rack says when to draw. HOST.plain is its plain view alone, for the settings its drawing has no place for.
// Defines window.S88FourthHand { mount(element, host), stop(), make(): one more, page: what it shows now, for a test }.
(function (root) {
'use strict';
const msg = root.S88L10n.t, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), SEEN = 16, PARTS = 7, BEHIND = 0.055, LOOSE = 5, TAU = Math.PI * 2;
function make() {
let page = null; const self = { mount, stop, get page() { return page; } };
function stop() { if (!page) return; const p = page; page = null; p.off(); root.S88Plain.closeMenu(); }

function mount(el, host = {}) {
  if (page && host.rack && page.move) { page.move(el, host); return; } if (page && el.contains(page.box)) return; stop();
  const { S88: M, S88C: K, S88Plain: P, S88Fourth: F, S88FourthPlate: Pl, S88FourthPlayer: Player, S88FourthArt: Art, S88LabStore: Store } = root, { h } = P, SIZE = Pl.SIZE;
  let rack = host.rack || null; const hosted = host.hosted || null, args = a => (hosted ? { ...a, t: hosted.t } : a), hold = rack ? { now: () => rack.st(), push: s => rack.push(s, dragging != null), stop() {} } : Store.page('fourth', { t: () => (hosted ? hosted.t : null), moved: s => { state = s; fresh(); } });
  const calm = root.matchMedia('(prefers-reduced-motion: reduce)');
  let wound = 0, windAt = 0, chosen = null, pin = null, plain = !!host.plain, dragging = null, over = null, frame = 0, raf = 0, said = 0, state = hold.now();

  // ---------------------------------------------------------------- winding it
  // The weight on its chain is the machine's strength: pulled up it is wound and goes, let down to the floor it stands. Wound to the
  // top it goes for twenty minutes. In a rack, and on a track, the song's own transport turns it, and it stays up while that goes.
  const LASTS = 20 * 60000, own = !rack && !hosted, going = () => !!(own ? Player.run && !Player.run.still || Player.busy : M.status && M.status.transport && M.status.transport.playing);
  const start_ = () => { if (!going()) own ? does('play') : K.exec('transport.play'); }, stop_ = () => { if (going()) own ? does('stop') : K.exec('transport.stop'); };
  /** the weight where it is at NOW: it is drawn up when the machine starts, sinks while it goes, falls when it stands. Whether it still moves */
  const winds = now => {
    const dt = Math.min(100, now - (windAt || now)); windAt = now; if (dragging && dragging.wind) return true; const on = going(); if (on !== went) { went = on; seenBar = ''; fresh(); }
    if (on && hoist) { wound = Math.min(1, wound + dt / 700); if (wound === 1) hoist = false; } else if (on) { if (own) { wound -= dt / LASTS; if (wound <= 0) { wound = 0; stop_(); } } } else { hoist = true; wound = Math.max(0, wound - dt / 420); }
    return on || wound > 0;
  };
  let hoist = true, went = false;

  // ---------------------------------------------------------------- doing things
  const say = text => { line.textContent = text; clearTimeout(said); said = setTimeout(() => { said = 0; tally(); }, 5000); };
  /** on a phone what has been opened is under the plate: it is brought up */
  const bring = () => { if (!rack && innerWidth < 760 && !deck.hidden) deck.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' }); };
  const does = (id, a = {}) => {
    if (rack) { const ok = rack.run(id, a); state = hold.now(); fresh(); if (!ok) say(root.S88App.rackError || ''); return ok; }
    const v = args(a); if (!K.when('fourth.' + id, v)) { say(K.whyNot('fourth.' + id, v) || ''); return false; }
    const r = K.exec('fourth.' + id, v); if (r && r.catch) r.catch(e => say(String(e && e.message || e))); return r;
  };
  /** the page's copy was changed: the commands do the same */
  const push = () => { hold.push(state); fresh(); };
  const find = id => F.find(state, id), part = () => (chosen ? find(chosen) : null), list = p => (p ? p.pins || p.falls : null), inPart = () => { const l = list(part()); return (l && l.find(q => q.id === pin)) || null; };
  const choose = (id, q = null) => { if (rack && id == null) id = (state.parts.find(p => p.kind === 'pins') || state.parts[0] || {}).id ?? null; if (id === chosen && q === pin) return; const other = id !== chosen; chosen = id; pin = q; if (other) paintHand(); fresh(); };
  const put = (key, v) => { const x = F.setting(state, key); if (!x) return; if (!x.names && !(dragging && dragging.live)) v = Math.round(v / x.step) * x.step; if (/^g\d+\.(teeth2?|out|slots)$/.test(key)) { const r = Store.change('fourth', state, 'set', { control: key, value: v }); if (r.no) { say(r.no); fresh(); return; } state = r.state; push(); return; }
    const n = Store.kept(x, v); let o = state; for (const k of x.path.slice(0, -1)) o = o[k]; o[x.path.at(-1)] = typeof n === 'number' ? +n.toFixed(4) : n; push(); };
  const get = key => { const x = F.setting(state, key); return x ? x.path.reduce((o, k) => o[k], state) : null; }, shown = key => { const x = F.setting(state, key); return x.name + ': ' + x.show(get(key)); };

  // ---------------------------------------------------------------- the page
  const btn = (label, ic, go, o = {}) => h('button', { type: 'button', class: 'pl-b ' + (o.cls || ''), title: o.tip, 'aria-pressed': o.on == null ? null : String(!!o.on), 'aria-haspopup': o.menu ? 'menu' : null, disabled: o.off, 'data-k': o.k, onclick: ev => go(ev.currentTarget) }, ic && P.icon(ic, 18), h('span', null, label));
  const bar = h('div', { class: 'fh-bar' }), line = h('p', { class: 'fh-line', role: 'status' }), value = h('div', { class: 'fh-value', hidden: true, 'aria-hidden': 'true' });
  const top = h('canvas', { role: 'application', tabindex: 0, 'data-k': 'plate', 'aria-label': msg('fourth-picture'), 'aria-description': msg('fourth-picture-help') }), flat = h('canvas', { role: 'application', tabindex: 0, 'data-k': 'strip', 'aria-label': msg('fourth-strip'), 'aria-description': msg('fourth-strip-help') });
  const plate = h('div', { class: 'fh-plate' }, top), tray = h('div', { class: 'fh-tray', role: 'group', 'aria-label': msg('fourth-tray') }), hand = h('div', { class: 'fh-card fh-hand' }), deck = h('div', { class: 'fh-card fh-deck', hidden: true }), sets = h('div', { class: 'fh-sets' }), all = h('div', { class: 'fh-plain', hidden: true });
  const strip = h('div', { class: 'fh-strip' }, flat), tall = h('div', { class: 'fh-tall' }), side = h('div', { class: 'fh-side' }, rack ? h('div', { class: 'fh-rail' }, tray, hand) : [tray, hand], deck, sets), both = h('div', { class: 'fh-both' }, h('div', { class: 'fh-left' }, plate, line), side), box = h('div', { class: 'pl fh' }, P.defs(), bar, both, all, value);
  el.replaceChildren(box);
  const letGo = () => { dragging = null; value.hidden = true; if (rack) rack.done(); fresh(); };
  /** px of the screen to one of the page's: it is drawn smaller in a rack */
  const scale = () => (box.offsetWidth && box.getBoundingClientRect().width / box.offsetWidth) || 1;
  const range = (key, o = {}) => { const x = F.setting(state, key); if (x.int && x.lo === 0 && x.hi === 1) return btn(x.name, null, () => { put(key, get(key) ? 0 : 1); }, { on: get(key), tip: x.about, k: o.id || key }); return P.range({ id: o.id || key, label: x.name, about: x.about, value: get(key), min: x.lo, max: x.hi, step: x.step, def: x.def, format: x.show, curve: x.log ? { to: f => x.lo * (x.hi / x.lo) ** f, from: v => Math.log(v / x.lo) / Math.log(x.hi / x.lo) } : null, set: v => put(key, v), done: () => { if (rack) rack.done(); } }); };
  const scales = () => h('select', { class: 'pl-pick', 'data-k': 'scale', 'aria-label': msg('fourth-scale'), title: msg('fourth-scale-about'), onchange: ev => { ev.stopPropagation(); put('scale', ev.target.value); } }, F.scales().map(q => h('option', { value: q, selected: state.scale === q }, q)));
  function paintBar() {
    const on = going(), was = document.activeElement?.dataset?.k;
    const go_ = btn(msg(on ? 'fourth-do-stop' : 'fourth-do-play'), null, () => (going() ? stop_ : start_)(), { cls: 'fh-go', on, k: 'play' });
    if (rack) { const has = F.START.some(q => q.id === state.preset); bar.replaceChildren(go_, h('select', { class: 'pl-pick', 'data-k': 'use', 'aria-label': msg('fourth-do-use'), title: msg('fourth-do-use'), onchange: ev => { ev.stopPropagation(); if (ev.target.value) { choose(null); rack.set({ use: ev.target.value }, msg('fourth-do-use')); } } }, !has && h('option', { value: '', selected: true }, ''), F.START.map(q => h('option', { value: q.id, selected: state.preset === q.id }, q.name))), scales(), btn(msg('fourth-held'), null, () => { put('comb.held', state.comb.held ? 0 : 1); rack.done(); }, { on: state.comb.held, tip: msg('fourth-held-about'), k: 'held' })); }
    else bar.replaceChildren(...[
      go_,
      btn((F.START.find(p => p.id === state.preset) || F.START[0]).name, 'down', at => P.menu(at, F.START.map(p => ({ label: p.name, on: state.preset === p.id, go: () => { chosen = pin = null; does('use', { value: p.id }); paintHand(); } })), { label: msg('fourth-do-use') }), { menu: true, k: 'use', tip: msg('fourth-do-use-tip') }),
      h('label', { class: 'fld fh-scale' }, h('span', null, msg('fourth-scale')), scales()),
      btn(msg('fourth-to-song'), 'down', at => P.menu(at, [!hosted && { label: msg('fourth-do-keep'), go: () => { if (does('keep')) say(msg('fourth-kept')); } }, { label: msg('fourth-do-print'), go: () => does('print') }].filter(Boolean), { label: msg('fourth-to-song') }), { menu: true, k: 'song' }),
      btn(msg('fourth-plain'), null, () => { plain = !plain; paintBar(); fresh(); }, { on: plain, k: 'plain' })].filter(Boolean));
    if (was) box.querySelector(`[data-k="${CSS.escape(was)}"]`)?.focus();
  }
  const GROUPS = [['fourth-group-drive', ['drive.weight', 'drive.fly', 'drive.error']], ['fourth-comb', ['comb.gap', 'comb.stiff', 'comb.held', 'felt']], ['fourth-group-sound', ['board', 'level']]];
  const rows = (keys, more = []) => h('div', { class: 'rg-lines fill' }, keys.map(k => range(k)), more);
  function paintSets() { if (rack) return; sets.replaceChildren(...GROUPS.map(([name, keys]) => h('section', { class: 'fh-card', 'aria-label': msg(name) }, h('h3', null, msg(name)), rows(keys)))); }

  // ---------------------------------------------------------------- the part in hand
  const nameOf = p => msg('fourth-kind-' + p.kind), P_ = () => F.plate(state);
  /** how often it comes round, in words a musician has */
  const comes = (p, V = P_()) => { const v = V.parts.get(p.id), n = v ? Pl.round(V, v) : 0; if (!n) return msg('fourth-still'); if (Math.abs(n - 16) < 1e-9) return msg('fourth-round-bar'); if (n % 16 === 0) return msg('fourth-round-bars', { bars: n / 16 }); return msg('fourth-round', { value: n % 1 ? n.toFixed(2) : String(n) }); };
  function paintHand() {
    const p = part(), was = document.activeElement?.dataset?.k, inside = hand.contains(document.activeElement) || deck.contains(document.activeElement);
    if (!p) { deck.hidden = true; hand.replaceChildren(h('p', { class: 'fh-none' }, msg(state.parts.length ? 'fourth-none-in-hand' : 'fourth-empty'))); return; }
    const own = ['teeth', ...(p.kind === 'gear' ? [] : F.OWN[p.kind].map(x => x[0]))].map(k => 'g' + p.id + '.' + k), l = list(p), many = p.kind === 'snail' ? p.stairs.length : l ? l.length : 0;
    hand.replaceChildren(...[h('div', { class: 'fh-head' }, h('h3', null, nameOf(p)), h('span', { class: 'fh-comes' }, comes(p)), btn(msg('fourth-do-take'), 'bin', takeOut, { k: 'take' })),
      p.kind === 'cam' && P.choice(msg('fourth-do-sound'), F.SOUNDS.map(k => [k, msg('fourth-sound-' + k)]), p.what, v => { does('sound', { part: p.id, value: v }); paintHand(); }),
      rows(own)].filter(Boolean));
    const open = many || p.kind !== 'gear' && p.kind !== 'cross' && p.kind !== 'adder'; deck.hidden = !open;
    if (open) deck.replaceChildren(h('div', { class: 'fh-head' }, h('span', null, msg('fourth-strip-' + p.kind)), btn(msg('fourth-put-in'), 'plus', putIn, { k: 'pin' }), btn(msg('fourth-pull-out'), 'minus', pullOut, { k: 'unpin', off: p.kind === 'snail' ? many < 3 : !inPart() })), strip, tall);
    if (inside && was) box.querySelector(`[data-k="${CSS.escape(was)}"]`)?.focus({ preventScroll: true });
  }
  function takeOut() { const p = part(); if (!p) return; chosen = pin = null; does('take', { part: p.id }); paintHand(); top.focus({ preventScroll: true }); say(msg('fourth-taken')); }

  // ---------------------------------------------------------------- what the engine measured, and what is heard of it now
  const frames = new Map(), how = new Map(), lit = new Map(), sounded = new Map(), pending = new Map(), seen = new Set(), bpm = () => (M.song && M.song.bpm) || 120; let shownAt = null, last = null, lastTold = 0, reports = 0, wide = 0, kept = null;
  const report = () => (rack ? rack.now() : hosted ? hosted.now() : Player.now()), key = (a, b) => a + ':' + b;
  /** every arbor by whose it is, so that a plate and one with a part more agree on which is which */
  const names = V => { if (!V.names) { V.names = V.arbors.map(() => ''); V.names[0] = '1'; for (const v of V.order) { V.names[v.out] ||= v.id + 'out'; if (v.second != null) V.names[v.second] = v.id + 'b'; V.names[v.arbor] = V.names[v.arbor] && !V.names[v.arbor].endsWith(v.id + 'out') ? V.names[v.arbor] : v.id + 'in'; } } return V.names; };
  /** the place that is heard now, in sixteenths, or null */
  function follow(now) {
    const n = report(); if (!n || !n.on || !n.load) { if (last) { last = null; frames.clear(); shownAt = null; } return null; }
    if (n !== last) {
      if (last && (Math.abs(n.pos - last.pos) > 4 || n.load.length !== wide)) { frames.clear(); shownAt = null; } const w = wide = n.load.length; last = n; lastTold = now; ++reports; const first = Math.round(n.from * SEEN), many = n.frames.length / w, V = P_(), discs = V.order.filter(v => v.kind === 'pins'), cams = V.order.filter(v => v.kind === 'cam');
      for (let i = 0; i < many; ++i) frames.set(first + i, [n.frames.slice(i * w, i * w + w), n.parts.slice(i * PARTS, i * PARTS + PARTS)]); for (const k of frames.keys()) if (k < first - 30) frames.delete(k);
      for (let i = 0; i + 6 < n.events.length; i += 7) { const [at, , big, q, i2, , kind] = n.events.slice(i, i + 7), v = (kind > 3 ? cams : discs)[q], x = v && list(v.p)[i2]; if (x && kind !== 5 && kind > 1) pending.set(at.toFixed(3) + key(v.id, x.id), { at, part: v.id, id: x.id, kind, big }); }
    }
    const rate = n.turning ? bpm() / 15 : LOOSE, to = n.pos + Math.min(0.12, (now - lastTold) / 1000) * rate - BEHIND * rate; shownAt = shownAt == null || Math.abs(to - shownAt) > 1 ? to : Math.max(shownAt, shownAt + (to - shownAt) * 0.5);
    for (const [k, e] of pending) if (e.at <= shownAt) { pending.delete(k); if (seen.has(k)) continue; seen.add(k); if (seen.size > 200) seen.delete(seen.values().next().value); how.set(key(e.part, e.id), [e.kind, e.big]); if (e.kind !== 3) { lit.set(key(e.part, e.id), now); if (e.kind === 4) sounded.set(e.part, now); } }
    return shownAt;
  }
  // (a frame may be missing, where the engine's word came late: the last one before it stands in)
  const between = at => { const x = at * SEEN; let k = Math.floor(x);
    if (!frames.has(k)) { let near = null; for (const l of frames.keys()) if (near == null || (l <= k ? near > k || l > near : near > k && l < near)) near = l; if (near == null) return null; k = near; }
    const a = frames.get(k), b = frames.get(k + 1) || a, f = clamp(x - k, 0, 1); return [a[0].map((v, i) => { let d = b[0][i] - v; d -= Math.round(d / 65536) * 65536; return (v + d * f) / 65536; }), a[1].map((v, i) => v + (b[1][i] - v) * f)]; };
  const fades = (m, k, now, ms) => { const t = m.get(k); return t == null ? 0 : clamp(1 - (now - t) / ms, 0, 1); };

  // ---------------------------------------------------------------- drawing
  let px = 0, wideS = 0, S = null, bed = null, bedFor = null, view = null; const dpr = () => Math.min(3, root.devicePixelRatio || 1);
  function size() {
    const W = plate.clientWidth, d = dpr(); if (!W) return false; const w = Math.round(W * d); if (top.width !== w) { top.width = top.height = w; bedFor = null; } px = w / SIZE; view = W / SIZE; const p = part();
    if (strip.isConnected && p && !deck.hidden) { wideS = strip.clientWidth; const tall = rack ? 219 : p.kind === 'pins' ? clamp(wideS * 0.62, 236, 330) : 150; if (wideS) { S = Art.strip(wideS, tall, p); const a = Math.round(wideS * d), b = Math.round(tall * d); if (flat.width !== a || flat.height !== b) { flat.width = a; flat.height = b; flat.style.height = tall + 'px'; } } } else S = null;
    return true;
  }
  /** the plate that is drawn: the song's, or with what is in the hand where it would go */
  const scene = () => (dragging && dragging.next) || state;
  let now_ = null;
  function draw(now) {
    raf = 0; if (!page || page.box !== box) return; if (!box.isConnected) { stop(); return; } if (plain) { if (report() && !rack) again(); return; } if (!size()) { again(); return; }
    // (for less motion the machine stands still: the line on the strip, and what each pin did, still tell)
    const winding = winds(now), at = follow(now), s = scene(), V = F.plate(s), base = P_(), moving = at != null && !calm.matches, f = moving ? between(at) : null, n = last, names_ = names(V);
    if (f && f[0].length === base.arbors.length) { kept = { pos: at, at: new Map(names(base).map((k, i) => [k, f[0][i]])), more: f[1] }; }
    const even = Pl.turns(V, kept ? kept.pos : 0), turned = V.arbors.map((_, i) => (kept && kept.at.has(names_[i]) ? kept.at.get(names_[i]) : even[i])), more = kept ? kept.more : [0, 0, 0, 0, 0, 0, 0];
    if (dragging && dragging.at) for (let i = 0; i < turned.length; ++i) if (dragging.at.has(names_[i])) turned[i] = dragging.at.get(names_[i]);
    if (dragging && dragging.still) V.arbors.forEach((a, i) => { if (!a.rate && dragging.still.has(names_[i])) turned[i] = dragging.still.get(names_[i]); });
    const hot = heat(n, base), sound = id => fades(sounded, id, now, 420);
    now_ = { px, at: turned, pos: kept ? kept.pos : 0, comb: more[0] / 1000, shaft: more[1] / 1000, slid: more[2], hammer: more.slice(3).map(v => v / 1000), ring: moving && n ? n.ring : [], struck: moving && n ? n.struck : [], load: n && s === state ? n.load : null, hot: s === state ? hot : [], lit: (a, b) => fades(lit, key(a, b), now, 240), sound, chosen, pin: chosen && pin != null ? { part: chosen, id: pin } : null, over, time: now, going: moving && n && n.turning ? 1 : 0, ghost: dragging && dragging.ghost, finger: dragging && dragging.finger, wound };
    const g = top.getContext('2d'), k = JSON.stringify(s.parts.map(p => [p.by, p.on, p.at, p.x, p.y, p.teeth, p.out])) + px; if (k !== bedFor) { bedFor = k; bed = Art.ground(V, s, px); } g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(bed, 0, 0); g.setTransform(px, 0, 0, px, 0, 0); Art.draw(g, s, V, now_);
    if (S && part()) { const p = part(), v = base.parts.get(p.id), d = dpr(), q = flat.getContext('2d'), u = turned[names_.indexOf(names(base)[v.arbor])] ?? 0, on = kept != null; q.setTransform(d, 0, 0, d, 0, 0); q.clearRect(0, 0, S.W, S.H); const keys = p.kind === 'pins' ? F.notes(state, p) : [];
      Art.drawStrip(q, S, p, { here: on ? u : null, beats: Pl.round(base, v) || 16, name: i => F.noteName(keys[i]), how: id => (how.get(key(p.id, id)) || [])[0] === 3, lit: id => fades(lit, key(p.id, id), now, 240), pin, stair: p.kind === 'snail' && on ? Math.min(p.stairs.length - 1, Math.floor(Pl.mod(u + Pl.stood(base, v) + 1e-4, 1) * p.stairs.length)) : -1 }); }
    if (n && !!n.stalled !== stuck) { stuck = !!n.stalled; tally(); }
    ++frame; if (n || dragging || easing || winding) again();
  }
  let stuck = false, easing = 0, held_ = null;
  /** which arbors carry too much: from the weight to where it is held */
  function heat(n, V) {
    if (!n || !n.stalled || n.load.length !== V.arbors.length) { held_ = null; return []; } const most = Math.max(...n.load), up = i => { const l = V.links.find(x => x.to === i); return l ? l.a : -1; }, depth = i => { let k = 0; for (let j = i; j > 0; j = up(j)) ++k; return k; };
    let at = 0; n.load.forEach((v, i) => { if (v > most * 0.45 && depth(i) >= depth(at)) at = i; }); held_ = V.order.find(v => v.arbor === at || v.out === at) || null; const out = []; for (let i = at; i >= 0; i = up(i)) { out[i] = 0.85; if (!i) break; } return out;
  }
  let due = true; const again = () => { if (rack) { due = true; return; } if (!raf) raf = requestAnimationFrame(draw); };

  // ---------------------------------------------------------------- the plate under a hand
  const spot = (c, ev) => { const r = c.getBoundingClientRect(), z = scale(); return [(ev.clientX - r.left) / z, (ev.clientY - r.top) / z]; }, mm = ev => spot(top, ev).map(v => v / (view || 1));
  /** a finger is wider than a mouse: 44 px across */
  const reach = ev => (ev && ev.pointerType && ev.pointerType !== 'mouse' ? 22 : 13) / Math.min(1, scale()) / (view || 1);
  /** what is there: { what, id, ... }: the blue things first, then the wheels */
  function hit([x, y], far) {
    const V = P_(), out = [], add = (what, a, b, r, more) => { const d = Math.hypot(x - a, y - b); if (d < Math.max(r, far)) out.push({ what, d: d / Math.max(r, far), ...more }); }, w = Art.weightAt(state, wound), f = Art.flyAt(state), t = Art.studAt(state);
    add('weight', w.x, w.y, 3, { key: 'weight' }); add('fly', f.x, f.y, 1.6, { key: 'fly' }); add('error', t.x, t.y, 1.6, { key: 'error' });
    for (const v of V.order) { add('part', v.x, v.y, 2.6, { id: v.id, key: v.id }); if (chosen === v.id && v.kind === 'cam') add('to', v.sounder.x, v.sounder.y, 3, { id: v.id, key: 'to' + v.id }); if (chosen === v.id && v.ox != null) add('to', v.ox, v.oy, 2.4, { id: v.id, key: 'to' + v.id }); }
    for (const l of V.links) if (l.kind === 'chain') { const q = Art.hookAt(l); add('hook', q.x, q.y, 1.6, { id: l.part, key: 'hook' + l.part }); }
    if (now_ && now_.at.length === V.arbors.length) { const L = Art.look(state, V); for (const v of V.order) if (v.kind === 'pins') for (const p of v.p.pins) { const [a, b] = Art.pinAt(V, now_.at, v, L.comb.get(v.id), p), d = Math.hypot(x - a, y - b), r = Math.min(far, chosen === v.id ? far : 1.4); if (d < r) out.push({ what: 'pin', d: d / r + (chosen === v.id && pin === p.id ? -0.2 : 0.02), id: v.id, pin: p.id, key: 'pin' }); } }
    if (out.length) return out.sort((a, b) => a.d - b.d)[0];
    let best = null; const r8 = Math.hypot(x - Pl.FIRST.x, y - Pl.FIRST.y); if (r8 < 9.5) best = { what: 'wheel', id: 1, arbor: 0, z: 0, x: Pl.FIRST.x, y: Pl.FIRST.y };
    for (const o of V.all) if (o.id !== 1 && o.what !== 'sounder' && Math.hypot(x - o.x, y - o.y) < o.r + 1 && (!best || o.z >= best.z)) { const v = V.parts.get(o.id); best = { what: 'wheel', id: o.id, arbor: v.ox != null && o.x === v.ox ? v.out : v.kind === 'adder' && o.z === v.z + 2 ? v.out : v.kind === 'adder' && o.z === v.z + 1 && v.second != null ? v.second : v.arbor, z: o.z, x: o.x, y: o.y }; }
    return best;
  }
  /** a gesture on canvas C: MOVE as it goes, END when it is let go (with whether it moved) */
  function gesture(c, ev, move, end) {
    ev.preventDefault(); try { c.setPointerCapture(ev.pointerId); } catch { /* (it is up already) */ } const from = [ev.clientX, ev.clientY]; let moved = false, over_ = false;
    const go = m => { if (m.pointerId !== ev.pointerId) return; moved ||= Math.hypot(m.clientX - from[0], m.clientY - from[1]) > 4; if (moved) move(m); }, up = m => { if (over_ || m.pointerId !== ev.pointerId) return; over_ = true; for (const [n, f] of [['pointermove', go], ['pointerup', up], ['pointercancel', up]]) c.removeEventListener(n, f); end(moved, m, m.type === 'pointercancel'); };
    for (const [n, f] of [['pointermove', go], ['pointerup', up], ['pointercancel', up]]) c.addEventListener(n, f);
  }
  const where = q => Object.fromEntries(['by', 'on', 'at', 'x', 'y', 'to'].filter(k => q[k] != null).map(k => [k, q[k]]));
  /** a part carried over the plate, from the tray or from where it was. It stays under the hand; a ring shows where it would go, and
   * near there it falls into place. What it drove stays where it is. Let go off the plate, it is taken away */
  function carry(c, ev, p, isNew, off = [0, 0]) {
    const from = isNew ? { ...state, parts: state.parts.concat(p) } : Pl.lifted(state, p.id), r = p.teeth / 2, off_ = (x, y) => x < -4 || y < -4 || x > SIZE + 4 || y > SIZE + 4;
    const bare = Object.fromEntries(Object.entries(from.parts.find(q => q.id === p.id)).filter(([k]) => !['by', 'on', 'at', 'x', 'y'].includes(k))), alone = (x, y) => ({ ...from, parts: from.parts.map(q => (q.id === p.id ? { ...bare, x, y } : q)) });
    dragging = { part: p.id, ghost: null, next: null, fit: null, still: new Map(names(P_()).map((k, i) => [k, now_ ? now_.at[i] : 0])) }; let want = null, busy = 0, near = false, hereX = 0, hereY = 0;
    const look = () => {
      busy = 0; if (!dragging || !want) return; const [x, y] = want, out = off_(x, y), was = dragging.fit, f = out ? null : Pl.fit(isNew ? from : state, p, x, y, 6, { was: was && was.part, far: 9 }); dragging.fit = f;
      const away = f ? Math.hypot(f.x - x, f.y - y) : 99, set = f && Pl.set(from, f.part), V = set && F.plate(set), v = V && V.parts.get(p.id), l = v && V.links.find(z => z.part === p.id && z.kind === 'teeth'); near = away < (near ? 4 : 2.4);
      dragging.next = near ? set : out && isNew ? state : alone(x, y); dragging.ghost = v ? { ok: true, shapes: near ? [] : [{ x: f.x, y: f.y, r, what: 'gear' }], meet: l ? [l.x, l.y] : null, by: l ? V.parts.get(l.from).rim : null } : { ok: false, shapes: out ? [] : [{ x, y, r, what: 'gear' }] };
      tell(v ? (f.how !== 'free' || v.parent != null ? msg('fourth-teeth-n', { n: p.teeth, comes: comes(v.p, V) }) : msg('fourth-free')) : msg(out ? 'fourth-let-go' : 'fourth-why-room'), hereX, hereY); again();
    };
    gesture(c, ev, m => { const [x, y] = mm(m); want = [x + off[0], y + off[1]]; hereX = m.clientX; hereY = m.clientY; if (!busy) busy = requestAnimationFrame(look); }, (moved, m, cancelled) => {
      cancelAnimationFrame(busy); if (moved && !cancelled) { const [x, y] = mm(m); want = [x + off[0], y + off[1]]; look(); } const f = dragging && dragging.fit; dragging = null; value.hidden = true;
      if (!moved) { if (isNew) dropIn(p.kind); else { choose(p.id); bring(); } } else if (cancelled) fresh();
      else if (f) { if (isNew) { const id = state.next; if (does('add', { kind: p.kind, teeth: p.teeth, ...where(f.part), mesh: true }) !== false && find(id)) choose(id); } else { does('place', { part: p.id, ...where(f.part), mesh: true }); choose(p.id); } }
      else if (!isNew && want && off_(...want)) { chosen = p.id; takeOut(); } else say(msg('fourth-why-room'));
      if (rack) rack.done(); fresh();
    });
  }
  /** a tap on the tray: it goes where it turns, near the middle, or on what is in hand */
  function dropIn(kind) {
    const p = F.part(kind, state.next), s = { ...state, parts: state.parts.concat(p) }, V = P_(), near = chosen && V.parts.get(chosen); let best = null;
    for (const v of [near, ...V.parts.values()].filter(Boolean)) { const g = v.rim, r = p.teeth / 2; for (let a = 0; a < 360; a += 30) { const x = g.x + Math.cos(a / 180 * Math.PI) * (g.r + r), y = g.y + Math.sin(a / 180 * Math.PI) * (g.r + r); if (x < 8 || y < 8 || x > SIZE - 8 || y > SIZE - 8) continue; const f = Pl.fit(s, p, x, y, 1); if (!f || f.how === 'free') continue; const cost = f.near + (v === near ? 0 : 6) + Math.hypot(x - 60, y - 62) * 0.1; if (!best || cost < best.cost) best = { ...f, cost }; } if (best && v === near && best.near < 3) break; }
    // (no rim has room: on an arbor, over what is there)
    if (!best) for (const v of [near, ...V.parts.values()].filter(Boolean)) { const f = v.id !== 1 && Pl.fit(s, p, v.ox ?? v.x, v.oy ?? v.y, 0); if (f && f.how === 'on') { best = f; break; } }
    if (!best) best = Pl.fit(s, p, 60, 62); if (!best) { say(msg('fourth-why-room')); return; } const id = state.next; if (does('add', { kind, teeth: p.teeth, ...where(best.part), mesh: true }) !== false && find(id)) { choose(id); say(nameOf(p) + '. ' + comes(find(id))); }
  }
  function paintTray() { tray.replaceChildren(...F.KINDS.map(kind => { const c = h('canvas', { 'aria-hidden': 'true' }), b = h('button', { type: 'button', class: 'fh-bit', 'data-k': 'tray-' + kind, title: msg('fourth-kind-' + kind + '-about') }, c, h('span', null, msg('fourth-kind-' + kind))); Art.part(c, kind, 60, dpr()); b.addEventListener('pointerdown', ev => { if (ev.button) return; carry(b, ev, F.part(kind, state.next), true); }); b.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); dropIn(kind); } }); return b; })); }
  /** a finger on a wheel: the engine has it, and says what it does. RADIANS from where it was taken, the way the arbor goes */
  const touch = (arbor, turn, far) => (hosted ? hosted.touch && hosted.touch(arbor, turn, far) : rack ? rack.hand && rack.hand('fourthTouch', arbor, turn, far) : Player.touch(arbor, turn, far));
  const start = ev => {
    if (ev.button || !view) return; const xy = mm(ev), q = hit(xy, reach(ev)); top.focus({ preventScroll: true }); if (!q) { choose(null); return; }
    const freeze = () => new Map(names(P_()).map((k, i) => [k, now_ ? now_.at[i] : 0]));
    if (q.what === 'part') { const v = P_().parts.get(q.id); carry(top, ev, find(q.id), false, [v.x - xy[0], v.y - xy[1]]); return; }
    if (q.what === 'pin') {
      const V = P_(), v = V.parts.get(q.id), way = Art.look(state, V).comb.get(q.id), at = now_.at.slice(); choose(q.id, q.pin); dragging = { at: freeze() };
      gesture(top, ev, m => { const p = inPart(); if (!p) return; const [x, y] = mm(m), r = Math.hypot(x - v.x, y - v.y); p.turn = +snap(Art.pinTurn(V, at, v, way, Math.atan2(y - v.y, x - v.x)), part()).toFixed(7); p.tongue = clamp(Math.round((Art.OUTER - r) / Art.LANE), 0, F.TONGUES - 1); how.delete(key(q.id, p.id)); push(); tell(about(p), m.clientX, m.clientY); }, letGo); return;
    }
    if (q.what === 'to') { const v = P_().parts.get(q.id); dragging = {}; gesture(top, ev, m => { const [x, y] = mm(m), to = Pl.mod(Math.round(Math.atan2(y - v.y, x - v.x) * 12 / Math.PI) * 15, 360), p = find(q.id); if (to === p.to) return; const s = { ...state, parts: state.parts.map(z => (z.id === p.id ? { ...z, to } : z)) }; if (Pl.room(s, p.id)) return; p.to = to; push(); }, letGo); return; }
    if (q.what === 'hook') {
      dragging = { ghost: null }; let to = null; gesture(top, ev, m => { const [x, y] = mm(m), V = P_(), under = Pl.under(state, q.id); to = null; let d = 7; for (const v of V.parts.values()) { const k = Math.hypot(x - (v.ox ?? v.x), y - (v.oy ?? v.y)); if (k < d && !under.includes(v.id)) { d = k; to = v; } } dragging.ghost = { ok: !!to, shapes: [to ? { x: to.ox ?? to.x, y: to.oy ?? to.y, r: 3.6 } : { x, y, r: 1.6 }] }; tell(msg(to ? 'fourth-chain-on' : 'fourth-chain-off'), m.clientX, m.clientY); again(); },
        moved => { if (moved) does('chain', { part: q.id, ...(to ? { from: to.id } : {}) }); letGo(); }); return;
    }
    if (q.what === 'weight') {
      const o = Art.weightAt(state, wound).y - xy[1]; dragging = { wind: true };
      gesture(top, ev, m => { wound = Math.round(Art.windFrom(mm(m)[1] + o) * 24) / 24; again(); }, (moved, m, cancelled) => { hoist = !moved; if (!cancelled) (moved ? wound > 0.12 : !going()) ? start_() : stop_(); letGo(); }); return;
    }
    if (q.what === 'wheel') {
      const V = P_(), dir = V.arbors[q.arbor].dir, a0 = Math.atan2(xy[1] - q.y, xy[0] - q.x), far = Math.hypot(xy[0] - q.x, xy[1] - q.y); let was = a0, sum = 0; dragging = { finger: xy }; touch(q.arbor, 0, far); again();
      gesture(top, ev, m => { const [x, y] = mm(m), a = Math.atan2(y - q.y, x - q.x), d = a - was; was = a; sum += Math.atan2(Math.sin(d), Math.cos(d)); dragging.finger = [x, y]; if (own) start_(); touch(q.arbor, sum * dir, far); }, moved => { touch(-1, 0, 0); if (!moved && q.id !== 1) { choose(q.id); bring(); } letGo(); }); return;
    }
    const k = { fly: ['drive.fly', Art.flyFrom], error: ['drive.error', Art.studFrom] }[q.what], c = { fly: Art.flyAt, error: Art.studAt }[q.what](state), o = [c.x - xy[0], c.y - xy[1]]; dragging = {}; tell(shown(k[0]), ev.clientX, ev.clientY);
    gesture(top, ev, m => { const [x, y] = mm(m); put(k[0], k[1](x + o[0], y + o[1])); tell(shown(k[0]), m.clientX, m.clientY); }, letGo);
  };
  top.addEventListener('pointerdown', start);
  top.addEventListener('pointermove', ev => { if (dragging || ev.pointerType !== 'mouse' || !view) return; const q = hit(mm(ev), reach(ev)), k = q && q.what !== 'wheel' ? q.key : null; top.style.cursor = !q ? '' : q.what === 'wheel' ? 'pointer' : 'grab'; if (k !== over) { over = k; again(); } });
  top.addEventListener('pointerleave', () => { if (over != null) { over = null; again(); } });
  top.addEventListener('dblclick', ev => { const q = hit(mm(ev), reach(ev)), k = q && { fly: 'drive.fly', error: 'drive.error' }[q.what]; if (k) put(k, F.SET[k].def); });
  // (a finger on something of the machine moves it; anywhere else it moves the page)
  top.style.touchAction = 'pan-y'; top.addEventListener('touchstart', ev => { const t = ev.touches[0]; if (t && view && hit(mm(t), 22 / Math.min(1, scale()) / view)) ev.preventDefault(); }, { passive: false }); tray.style.touchAction = 'none';
  top.addEventListener('keydown', ev => {
    const l = state.parts, i = l.findIndex(p => p.id === chosen), p = part(); if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
    if (ev.key === '[' || ev.key === ']') { if (!l.length) return; ev.preventDefault(); const q = l[(i + (ev.key === ']' ? 1 : -1) + l.length) % l.length]; choose(q.id); say(nameOf(q) + '. ' + comes(q)); return; } if (!p) return;
    if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); takeOut(); return; } if (ev.key === 'Escape') { choose(null); return; }
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key]; if (by) { ev.preventDefault(); const V = P_(), v = V.parts.get(p.id); for (let k = 1; k < 30; ++k) { const f = Pl.fit(state, p, v.x + by[0] * k * 1.5, v.y + by[1] * k * 1.5); if (!f) continue; const q = f.part, s = Pl.set(Pl.lifted(state, p.id), q), w = F.plate(s).parts.get(p.id); if ((w.x - v.x) * by[0] + (w.y - v.y) * by[1] > 0.8) { does('place', { part: p.id, ...where(q), mesh: true }); say(comes(find(p.id))); return; } } return; }
    if (ev.key === '+' || ev.key === '=' || ev.key === '-') { ev.preventDefault(); put('g' + p.id + '.teeth', p.teeth + (ev.key === '-' ? -1 : 1)); say(shown('g' + p.id + '.teeth') + '. ' + comes(find(p.id))); }
  });
  const tell = (text, x, y) => {
    value.hidden = false; value.textContent = text; const w = value.offsetWidth; if (rack) { const b = spot(box, { clientX: x, clientY: y }); value.style.transform = `translate(${clamp(b[0] - w / 2, 6, box.offsetWidth - w - 6)}px, ${Math.max(6, b[1] - 74)}px)`; return; } // (what is drawn at a scale is its own window)
    value.style.position = 'fixed'; value.style.transform = `translate(${clamp(x - w / 2, 6, innerWidth - w - 6)}px, ${Math.max(6, y - 74)}px)`;
  };

  // ---------------------------------------------------------------- the strip: the pins, steps or stairs of what is in hand
  /** how many sixteenths a turn of it is, and a turn that falls on one when it is near one */
  const beats = p => { const V = P_(), v = V.parts.get(p.id); return Pl.round(V, v) || 16; };
  const snap = (turn, p) => { const b = beats(p), at = Pl.mod(turn - p.start, 1) * b; for (const [n, by] of [[1, 0.24], [4 / 3, 0.08]]) { const k = Math.round(at / n) * n; if (Math.abs(at - k) < by) return Pl.mod(k / b + p.start, 1); } return turn; };
  const about = q => { const p = part(); if (!p) return ''; const at = msg('fourth-at') + ' ' + (+(Pl.mod(q.turn - p.start, 1) * beats(p) + 1).toFixed(2)); return (q.tongue != null ? F.noteName(F.notes(state, p)[q.tongue]) + ', ' : '') + at + ', ' + msg('fourth-mm', { value: q.high.toFixed(2) }); };
  const near = (x, y, far) => { const p = part(); let best = null, d = far; for (const q of list(p) || []) { const k = Math.hypot(S.x(Pl.mod(q.turn - p.start, 1)) - x, S.y(q) - y); if (k < d) { d = k; best = q; } } return best; };
  function putIn() {
    const p = part(), l = list(p); if (!p) return; if (p.kind === 'snail') { if (p.stairs.length >= F.STAIRS) return; does('stairs', { part: p.id, value: p.stairs.concat(0).join(' ') }); paintHand(); return; }
    const c = inPart(), b = Math.max(1, Math.round(beats(p))), id = p.next, taken = k => l.some(q => (q.tongue == null || q.tongue === (c ? c.tongue : 12)) && Math.abs(Pl.mod(q.turn - p.start, 1) * b - k) < 0.5); let at = 0; const first = c ? Math.floor(Pl.mod(c.turn - p.start, 1) * b) + 1 : 0; for (let i = 0; i < b; ++i) { at = (first + i) % b; if (!taken(at)) break; }
    if (does(p.kind === 'pins' ? 'pin' : 'step', { part: p.id, turn: at / b, high: c ? c.high : p.kind === 'pins' ? 0.22 : 0.3, ...(p.kind === 'pins' ? { tongue: c ? c.tongue : 12 } : {}) }) !== false && list(part()).some(q => q.id === id)) { choose(p.id, id); say(about(inPart())); }
  }
  function pullOut() { const p = part(), q = inPart(); if (p && p.kind === 'snail') { does('stairs', { part: p.id, value: p.stairs.slice(0, -1).join(' ') }); paintHand(); return; } if (!q) return; pin = null; does(p.kind === 'pins' ? 'unpin' : 'unstep', { part: p.id, [p.kind === 'pins' ? 'pin' : 'step']: q.id }); flat.focus({ preventScroll: true }); }
  let tapped = null;
  flat.addEventListener('pointerdown', ev => {
    const p = part(); if (ev.button || !S || !p) return; const [x, y] = spot(flat, ev), far = ev.pointerType === 'mouse' ? 13 : 22; flat.focus({ preventScroll: true });
    if (p.kind === 'snail') { const i = clamp(Math.floor((x - S.left) / S.w * S.n), 0, S.n - 1); pin = i; dragging = {}; const go = m => { const v = S.stair(spot(flat, m)[1]), q = part(); if (q.stairs[i] === v) return; q.stairs = q.stairs.map((z, k) => (k === i ? v : z)); push(); }; gesture(flat, ev, go, (moved, m) => { if (!moved) go(m); letGo(); }); return; }
    const q = near(x, y, far); if (!q) { tapped = [x, y]; return; } choose(p.id, q.id); const q0 = { ...q }, u0 = Pl.mod(q.turn - p.start, 1), up = ev.shiftKey; dragging = {}; tell(about(q), ev.clientX, ev.clientY);
    gesture(flat, ev, m => { const z = inPart(), w = part(), [a, b] = spot(flat, m); if (!z) return; if (up && p.kind === 'pins') z.high = clamp(+(q0.high + (y - b) / 160).toFixed(3), ...F.HIGH); else { z.turn = +snap(Pl.mod(u0 + S.at(a) - S.at(x), 1) + w.start, w).toFixed(7); if (p.kind === 'pins') z.tongue = S.lane(b); else z.high = +S.high(b + S.y(q0) - y).toFixed(3); } how.delete(key(p.id, z.id)); push(); tell(about(z), m.clientX, m.clientY); }, letGo);
  });
  flat.addEventListener('click', ev => {
    const p = part(), t = tapped; tapped = null; const [x, y] = spot(flat, ev); if (!p || !S || !t || Math.hypot(x - t[0], y - t[1]) > 8 || x < S.left) return; const turn = Pl.mod(snap(clamp(S.at(x), 0, 0.9999) + p.start, p) - p.start, 1), id = p.next;
    if (does(p.kind === 'pins' ? 'pin' : 'step', { part: p.id, turn, ...(p.kind === 'pins' ? { tongue: S.lane(y), high: 0.22 } : { high: S.high(y) }) }) !== false && list(part()).some(q => q.id === id)) choose(p.id, id);
  });
  flat.style.touchAction = 'pan-y'; flat.addEventListener('touchstart', ev => { const t = ev.touches[0], p = part(); if (t && S && p && (p.kind === 'snail' || near(...spot(flat, t), 22))) ev.preventDefault(); }, { passive: false });
  flat.addEventListener('keydown', ev => {
    const p = part(); if (!p || ev.metaKey || ev.ctrlKey || ev.altKey) return; const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[ev.key];
    if (p.kind === 'snail') { if (!by) return; ev.preventDefault(); const i = clamp((pin ?? 0) + by[0], 0, p.stairs.length - 1); pin = i; if (by[1]) { p.stairs = p.stairs.map((v, k) => (k === i ? clamp(v + by[1], -12, 12) : v)); push(); } say(msg('fourth-stair', { n: i + 1, value: part().stairs[i] })); again(); return; }
    const l = list(p), u = q => Pl.mod(q.turn - p.start, 1); if (!l) return; if (ev.key === 'Enter' || ev.key === 'Insert') { ev.preventDefault(); putIn(); return; } if (!l.length) return; const order = l.slice().sort((a, b) => u(a) - u(b) || (a.tongue || 0) - (b.tongue || 0)), q = inPart(), i = q ? order.indexOf(q) : -1;
    if (ev.key === '[' || ev.key === ']') { ev.preventDefault(); const z = order[(i + (ev.key === ']' ? 1 : -1) + order.length) % order.length]; choose(p.id, z.id); say(about(z)); return; } if (!q) return;
    if (by) { ev.preventDefault(); if (by[0]) q.turn = +Pl.mod(q.turn + by[0] * (ev.shiftKey ? 0.1 : 1) / beats(p), 1).toFixed(7); else if (p.kind === 'pins') q.tongue = clamp(q.tongue + by[1], 0, F.TONGUES - 1); else q.high = clamp(+(q.high + by[1] * 0.02).toFixed(3), ...F.HIGH); }
    else if (ev.key === '+' || ev.key === '=' || ev.key === '-') { ev.preventDefault(); q.high = clamp(+(q.high + (ev.key === '-' ? -0.02 : 0.02)).toFixed(3), ...F.HIGH); }
    else if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); pullOut(); return; } else if (ev.key === 'Escape') { choose(p.id); return; } else return; how.delete(key(p.id, q.id)); push(); say(about(q));
  });
  // how high the pin in hand stands: how loud it is
  let tallFor = '';
  function paintTall() { const p = part(), q = inPart(), k = p && p.kind === 'pins' && q ? p.id + ':' + q.id : ''; if (k !== tallFor) { tallFor = k; tall.replaceChildren(...(k ? [P.range({ id: 'high', label: msg('fourth-high'), value: q.high, min: F.HIGH[0], max: F.HIGH[1], step: 0.01, def: 0.22, format: v => msg('fourth-mm', { value: v.toFixed(2) }), set: v => { const z = inPart(); if (!z) return; z.high = +v.toFixed(3); how.delete(key(chosen, z.id)); push(); }, done: () => { if (rack) rack.done(); } })] : [])); } else if (k) tall.firstChild.sees(q.high); }

  // ---------------------------------------------------------------- what will miss, asked of the engine when something changed and nothing plays
  let asked = 0, missing = null;
  const ask = () => { clearTimeout(asked); asked = setTimeout(() => { const s = state; if (!M.call || !root.S88App.fourthHappens || !s.parts.some(p => (p.pins || []).length)) { missing = null; tally(); return; } const b = F.bars(s), n = Math.max(1, Math.min(8, Number.isFinite(b) ? Math.ceil(b) : 8)) * 16; root.S88App.fourthHappens(s, 0, n).then(l => { if (s !== state || !page || page.box !== box) return; if (!report()) { how.clear(); for (const e of l) if (e.kind !== 5) how.set(key(e.part, e.pin), [e.kind, e.how]); } missing = [l.filter(e => e.kind === 3).length, l.filter(e => e.kind < 4).length]; tally(); again(); }).catch(() => {}); }, 260); };
  function tally() { if (said) return; const t = !rack && Player.say || (stuck ? msg('fourth-stalled', { part: held_ ? nameOf(held_) : '' }) : !state.parts.length ? msg('fourth-empty') : missing && missing[0] > missing[1] * 0.04 ? msg('fourth-misses', { count: missing[0], all: missing[1] }) : missing && state.comb.held ? msg('fourth-none-miss-held') : msg('fourth-hint')); if (line.textContent !== t) line.textContent = t; line.classList.toggle('hot', stuck); }

  // ---------------------------------------------------------------- the plain view: all of it as controls
  let drawn = '';
  function paintPlain() {
    const shape = JSON.stringify(state); if (shape === drawn || P.dragging || all.contains(document.activeElement) && document.activeElement.matches('input')) return; drawn = shape; const was = document.activeElement?.dataset?.k, V = P_();
    const field = (text, e) => h('label', null, text, e), num = (k, v, lo, hi, step, go) => h('input', { class: 'pl-in', type: 'number', 'data-k': k, value: v, min: lo, max: hi, step, onchange: ev => { const n = parseFloat(ev.target.value); ev.target.blur(); if (isFinite(n)) go(clamp(n, lo, hi)); drawn = ''; fresh(); } });
    const label = p => (p === 1 ? msg('fourth-kind-first') : nameOf(find(p)) + ' ' + (state.parts.findIndex(q => q.id === p) + 1));
    all.replaceChildren(...GROUPS.map(([name, keys]) => h('section', { class: 'fh-card', 'aria-label': msg(name) }, h('h3', null, msg(name)), rows(keys))),
      ...state.parts.map(p => { const v = V.parts.get(p.id), up = p.on ?? p.by, l = list(p), b = beats(p); return h('section', { class: 'fh-card', 'aria-label': label(p.id) }, h('h3', null, label(p.id)), h('p', null, (up != null ? msg(p.on != null ? 'fourth-stands-on' : 'fourth-turned-by', { part: label(up) }) + ' ' : '') + comes(p, V)),
        rows(['teeth', ...(p.kind === 'gear' ? [] : F.OWN[p.kind].map(x => x[0]))].map(k => 'g' + p.id + '.' + k), [btn(msg('fourth-do-take'), 'bin', () => does('take', { part: p.id }), { k: 'take' + p.id })]),
        p.kind === 'cam' && P.choice(msg('fourth-do-sound'), F.SOUNDS.map(k => [k, msg('fourth-sound-' + k)]), p.what, x => does('sound', { part: p.id, value: x })),
        p.kind === 'snail' && h('div', { class: 'fh-pins' }, field(msg('fourth-do-stairs'), h('input', { class: 'pl-in', 'data-k': 'stairs' + p.id, value: p.stairs.join(' '), onchange: ev => { const x = ev.target.value; ev.target.blur(); does('stairs', { part: p.id, value: x }); drawn = ''; fresh(); } }))),
        l && h('ul', { class: 'fh-pins' }, l.slice().sort((a, c) => Pl.mod(a.turn - p.start, 1) - Pl.mod(c.turn - p.start, 1)).map(q => { const k = p.id + '.' + q.id, pins = p.kind === 'pins', a = { part: p.id, [pins ? 'pin' : 'step']: q.id }, move = more => does(pins ? 'move' : 'restep', { ...a, ...more }), miss = (how.get(key(p.id, q.id)) || [])[0] === 3, keys = pins ? F.notes(state, p) : [];
          return h('li', null, field(msg('fourth-at'), num('at' + k, +(Pl.mod(q.turn - p.start, 1) * b + 1).toFixed(2), 1, +(b + 0.99).toFixed(2), 0.01, x => move({ turn: (x - 1) / b }))), pins && field(msg('fourth-lifts'), h('select', { class: 'pl-pick', 'data-k': 'lane' + k, onchange: ev => move({ tongue: +ev.target.value }) }, Array.from({ length: F.TONGUES }, (_, i) => h('option', { value: i, selected: q.tongue === i }, F.noteName(keys[i]))))),
            field(msg('fourth-high-mm'), num('high' + k, q.high, ...F.HIGH, 0.01, x => move({ high: x }))), btn(msg('fourth-pull-out'), 'bin', () => { does(pins ? 'unpin' : 'unstep', a); drawn = ''; paintPlain(); all.querySelector(`[data-k="add${p.id}"]`)?.focus(); }, { k: 'out' + k }), miss && h('p', { class: 'miss' }, msg('fourth-this-misses'))); })),
        l && btn(msg('fourth-put-in'), 'plus', () => does(p.kind === 'pins' ? 'pin' : 'step', { part: p.id, turn: 0, high: 0.24, ...(p.kind === 'pins' ? { tongue: 12 } : {}) }), { k: 'add' + p.id })); }),
      h('section', { class: 'fh-card' }, h('h3', null, msg('fourth-tray')), h('div', { class: 'rg-lines fill' }, F.KINDS.map(k => btn(msg('fourth-kind-' + k), 'plus', () => dropIn(k), { k: 'new-' + k })))));
    if (was) all.querySelector(`[data-k="${CSS.escape(was)}"]`)?.focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- together
  let seenBar = '', seenHand = '', seenSets = '';
  /** something changed: draw it again */
  function fresh() {
    if (chosen && !find(chosen)) { chosen = pin = null; if (rack && !plain) { choose(null); return; } paintHand(); } if (pin != null && part() && part().kind !== 'snail' && !inPart()) pin = null; const b = JSON.stringify([state.preset, state.scale, state.comb.held, plain, going()]); if (b !== seenBar) { seenBar = b; paintBar(); }
    both.hidden = plain; all.hidden = !plain; bar.hidden = !!host.plain; const busy = P.dragging || (dragging && dragging.live);
    // (a control that is being turned is left as it is; one that something else moved shows it)
    for (const e of box.querySelectorAll('.fh-side .rg')) { const k = e.dataset.k, x = k && F.setting(state, k); if (x && !x.names && e.sees && e !== document.activeElement?.closest?.('.rg.turning')) e.sees(get(k)); }
    const p = part(), hs = JSON.stringify([chosen, p && p.kind, p && p.what, p && p.stairs && p.stairs.length, !!inPart(), !!state.parts.length]), ss = JSON.stringify(state.comb.held); if (hs !== seenHand && !busy) { seenHand = hs; paintHand(); } else if (p) { const e = hand.querySelector('.fh-comes'); if (e) e.textContent = comes(p); } if (ss !== seenSets && !busy) { seenSets = ss; paintSets(); }
    paintTall();
    if (plain) paintPlain(); ask(); tally(); again();
  }
  if (!rack) Player.changed = () => { if (!Player.run) { shownAt = null; last = null; stuck = false; frames.clear(); pending.clear(); } tally(); fresh(); };
  const watch = new ResizeObserver(() => { if (size()) again(); }); watch.observe(plate); watch.observe(strip); const pulse = rack ? 0 : setInterval(() => { if (report()) again(); }, 200);
  page = { box, off() { watch.disconnect(); clearInterval(pulse); clearTimeout(asked); clearTimeout(said); cancelAnimationFrame(raf); if (dragging && dragging.finger) touch(-1, 0, 0); hold.stop(); if (rack) return; Player.changed = null; if (!hosted) Player.stop(); },
    look: () => ({ S, state, chosen, pin, reports, frame, missing, at: shownAt, now: now_, view, stuck, plate: P_(), dragging: !!dragging }),
    /** the rack is drawn again: the same page in its new place, with the finger's focus where it was */
    move: rack && ((to, next) => { rack = next.rack; const was = last_; to.append(box); state = hold.now(); if (was && document.activeElement === document.body) was.focus({ preventScroll: true }); fresh(); }),
    /** the rack's own time to draw: NOW in ms, and whether there is anything to */
    see: now => { const s = dragging ? state : hold.now(); if (s !== state) { state = s; fresh(); } if (!due && !report() && going() === went) return; due = false; draw(now); } };
  /** @type {any} */ let last_ = null; if (rack) { box.addEventListener('focusin', ev => { last_ = ev.target; }); box.addEventListener('focusout', ev => { if (ev.relatedTarget) last_ = null; }); }
  if (rack && !plain) choose(null); paintBar(); paintTray(); paintHand(); size(); fresh();
}
return self;
}
const first = make(); /** @type {any} */ (first).make = make; root.S88FourthHand = first;
})(window);
