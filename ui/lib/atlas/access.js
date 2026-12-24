// The same ids as the map, in reading order. Only mount needs a page. MIT
(function (root) {
'use strict';
const A = root.S88AtlasMath || (typeof require !== 'undefined' && require('./math.js'));

// Scale room for words along with the words. A touch target has a physical floor,
// and a hairline, a gesture threshold and the world's packing stay in screen or world units.
function size(u = 1) {
  u = Math.max(1, Math.min(4, Number(u) || 1));
  const px = n => Math.ceil(n * u), pair = (n, h) => [px(n), px(h)];
  const target = Math.max(44, px(30)), zoom = Math.max(48, target);
  return { u, target, zoom, step: px(4), gap: px(8), group: px(16), column: px(288), measure: '68ch',
    desktop: { bar: target + 2 * px(6), pad: px(12), gap: px(8), outer: px(16) },
    phone: { bar: Math.max(target, px(36)) + 2 * px(4), pad: px(4), gap: px(4), outer: px(12),
      inset: px(12), reserve: zoom + 2 * px(12), footer: zoom + 2 * px(4) },
    breakpoint: px(820), icon: px(20), action: Math.max(44, px(24)), row: target, input: target,
    far: pair(11, 14), farMax: pair(14, 18), heading: pair(16, 20), fact: pair(12, 16),
    control: pair(14, 20), reading: pair(16, 24), code: pair(14, 21), title: pair(20, 26),
    omit: 1, markRoom: px(16), mark: px(12), clearance: px(4), inset: px(8), band: px(24),
    near: 160 * u, back: 137.6 * u, short: px(20), bars: px(7), words: px(9),
    meter: pair(32, 6), focus: 3, ringGap: 2, travel: 8 };
}

const join = a => a.filter(Boolean).join(', ');
const count = (n, word, plural = word + 's') => n + ' ' + (n === 1 ? word : plural);
const ref = n => ({ id: n.id, name: n.name });
function facts(c, i) {
  const kind = c.kinds[c.kind[i]], n = c.size[i], note = c.notes[i];
  // Size mixes units in the system index. Never call an aggregate a file count.
  if (c.ids[i] === 'song' || c.ids[i].startsWith('song/')) {
    if (kind === 'note') return 'velocity ' + n;
    return join([n && count(n, kind === 'region' ? 'note' : 'bar'), note]);
  }
  if (note === 'KB') return n + ' KB';
  if (kind === 'part' || kind === 'role') return join([n && count(n.toLocaleString('en-US'), 'line'), note]);
  return join([n && (c.more[i] & 2) && /^(f:|s:)/.test(c.ids[i]) && count(n, 'line'), note || kind]);
}

// A cut appears twice in storage. Its entry in the outer chunk owns the name,
// position and parent. Only the child list comes from the inner chunk.
function tree(space, scene, chosen) {
  const held = space.peek(space.source.root), rows = [];
  if (!held) return rows;
  const open = scene && scene.expanded, path = new Set();
  for (let s = scene && scene.of && scene.of(chosen); s && s.up; s = scene.of(s.up)) path.add(s.up);
  function walk(h, indexes, parent, frame) {
    const c = h.c, siblings = indexes.map(i => ({ id: c.ids[i], name: c.names[i] || c.ids[i] }));
    const trail = parent ? parent.path.concat(ref(parent)) : [];
    indexes.forEach((i, j) => {
      const { id, name } = siblings[j], cut = i > 0 && (c.more[i] & 1);
      const own = cut ? space.peek(id) : h, kids = own ? own.kids[cut ? 0 : i] : [];
      const expanded = !own ? false : kids.length ? !open || open.has(id) || path.has(id) : undefined;
      // A neighbour can be just outside the window at the end of a trip.
      // Keep its place for the same directional test the camera uses.
      const k = 4 * i, r = c.rects;
      const box = { x: frame.x + r[k] * frame.w, y: frame.y + r[k+1] * frame.h,
        w: r[k+2] * frame.w, h: r[k+3] * frame.h };
      const row = { id, name, box, level: trail.length + 1, setsize: siblings.length, posinset: j + 1,
        expanded, facts: facts(c, i), up: parent && parent.id, path: trail, siblings,
        children: kids.map(k => ({ id: own.c.ids[k], name: own.c.names[k] || own.c.ids[k] })),
        pending: !own, chosen: id === chosen, more: c.more[i], kind: c.kinds[c.kind[i]] };
      rows.push(row);
      if (expanded) walk(own, kids, row, cut ? box : frame);
    });
  }
  walk(held, [0], null, { x: 0, y: 0, w: 1, h: 1 / held.c.aspect });
  return rows;
}

const verbs = { read: 'is reading', edit: 'is editing', test: 'is testing', run: 'is running',
  wait: 'is waiting on', done: 'finished', failed: 'failed on' };
function say(model, event = {}) {
  const m = model || {}, e = event, node = e.node || m.node || {};
  const name = e.name || node.name || m.name || e.id || m.chosen || 'Map';
  const person = e.person?.name || e.person || e.who;
  let s;
  if (e.error || e.reason) s = e.error || e.reason;
  else if (e.verb) s = join([person + ' ' + verbs[e.verb] + ' ' + name, e.what && e.what !== name && e.what]);
  else if (e.type === 'person' || e.who && (e.point || e.view || e.locked))
    s = person + (e.locked ? ' has ' + (e.name || e.locked) + ' open' : ' is at ' + (e.name || e.point?.id || e.view?.id || name));
  else switch (e.type) {
    case 'lock': s = 'Opened ' + name; break;
    case 'unlock': s = 'Back to ' + name; break;
    case 'expand': s = 'Expanded ' + name; break;
    case 'collapse': s = 'Collapsed ' + name; break;
    case 'find': s = (e.total ? count(e.total, 'match', 'matches') : 'No matches') + ' in ' + (e.space || m.spaceName || name); break;
    case 'news': s = count(e.total, 'update'); break;
    case 'quiet': s = e.on ? 'Quiet on' : join(['Quiet off', e.missed && count(e.missed, 'update') + ' missed']); break;
    case 'only': s = join(['Only ' + name, count(e.total, 'match', 'matches')]); break;
    case 'follow': s = (e.on ? 'Following ' : 'Stopped following ') + person; break;
    case 'loading': s = 'Loading ' + name; break;
    case 'failed': s = 'Could not load ' + name; break;
    default: s = e.message || join([name, e.facts || node.facts, e.working && e.working + ' being worked on']);
  }
  return String(s).replace(/\s+/g, ' ').trim().replace(/([^.!?])$/, '$1.');
}

function card(node, news = [], notes = [], joined = []) {
  const seen = new Set();
  const updates = news.filter(e => e.id === node.id).sort((a, b) => b.at - a.at).filter(e => {
    const key = JSON.stringify([e.who, e.verb]);
    if (seen.has(key)) return false;
    seen.add(key); return true;
  });
  return { ...ref(node), facts: node.facts, where: node.path || [], inside: node.children || [],
    beside: (node.siblings || []).filter(n => n.id !== node.id), pending: node.pending,
    news: updates, notes: notes.filter(n => n.on === node.id && !n.deleted_at),
    uses: joined.filter(j => j.dir === 'out'), usedBy: joined.filter(j => j.dir === 'in') };
}

function mount(el, map) {
  const doc = el.ownerDocument;
  // The map changes its space when it is turned about, stood on end, or shows only a scope.
  let space = map.space, first = space.source.root;
  function add(parent, tag, text, role) {
    const e = doc.createElement(tag);
    if (text) e.textContent = text;
    if (role) e.setAttribute('role', role);
    parent.append(e); return e;
  }
  const nav = add(el, 'nav'), bar = add(nav, 'div'), items = add(nav, 'div', '', 'tree');
  const article = add(nav, 'article'), title = add(article, 'h2'), body = add(article, 'div');
  const live = add(el, 'div', '', 'status'), old = el.querySelector('.atlas-say');
  const dialog = el.querySelector('.atlas-lock'), hostRole = el.getAttribute('role');
  // The original status is written on press, sometimes again on arrival.
  if (old) { old.removeAttribute('role'); old.setAttribute('aria-hidden', 'true'); }
  if (hostRole === 'application') el.setAttribute('role', 'region');
  nav.className = 'atlas-access'; bar.className = 'access-bar'; live.className = 'access-live';
  live.setAttribute('aria-live', 'polite'); live.setAttribute('aria-atomic', 'true');
  nav.setAttribute('aria-label', 'Places'); items.setAttribute('aria-label', 'Places');
  title.tabIndex = 0;
  const expanded = new Set([first]), cells = new Map();
  let mode = 'map', rows = [], current = map.chosen || first, selected = current, data = {};
  let waiting = null, message = '', frame, shut = false, lastFrame = -1, locked = false;
  let travelling = false, destination = null, lastCard = '';
  const row = () => rows.find(r => r.id === current);
  function button(parent, text, fn) {
    const b = add(parent, 'button', text); b.type = 'button'; b.onclick = fn; return b;
  }
  const modes = { map: 'Map', tree: 'Tree', card: 'One at a time' }, switches = {};
  for (const [k, name] of Object.entries(modes)) switches[k] = button(bar, name, () => show(k));
  const actions = add(nav, 'div');
  nav.insertBefore(actions, items);
  actions.className = 'access-bar';
  button(actions, 'Expand', () => expand(false));
  button(actions, 'Collapse', collapse);
  button(actions, 'Open', enter);
  function resize(delta) {
    if (map.run) return map.run(delta > 0 ? 'type.larger' : 'type.smaller');
    const u = size(size(data.u).u + delta).u;
    update({ u }); announce({ message: 'Type ' + u + ' of 4' });
  }
  button(actions, 'Type −', () => resize(-1));
  button(actions, 'Type +', () => resize(1));
  for (const ground of ['paper', 'white', 'black'])
    button(actions, ground[0].toUpperCase() + ground.slice(1), e => {
      if (map.run) return map.run('type.ground', { name: ground });
      update({ ground }); announce({ message: e.currentTarget.textContent + ' ground' });
    });
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchmove', 'wheel'])
    nav.addEventListener(t, e => e.stopPropagation());

  function focus() {
    const target = mode === 'tree' ? cells.get(current) : mode === 'card' ? title : el;
    if (!target) return;
    target.focus({ preventScroll: true });
    if (target !== el) target.scrollIntoView({ block: 'nearest' });
  }
  function show(k, take = true) {
    mode = nav.dataset.view = el.dataset.view = k;
    for (const key in modes) switches[key].setAttribute('aria-pressed', String(key === mode));
    actions.hidden = mode === 'map'; article.hidden = mode !== 'card';
    if (mode === 'card') { expanded.add(current); refresh(); load(); }
    else if (lastCard) { lastCard = ''; body.replaceChildren(); title.textContent = ''; }
    if (take) focus();
  }
  function announce(e) { message = say({ node: row() }, e); }
  function renderCard(r) {
    const c = card(r, data.quiet ? [] : data.news, data.notes, data.joined);
    // Frames and late content often leave the card unchanged. Do not replace
    // the button under someone's finger when the picture catches up.
    const key = JSON.stringify([c, space.gone(r.id)]);
    if (key === lastCard) return;
    lastCard = key;
    title.textContent = c.name; body.replaceChildren();
    add(body, 'p', c.facts);
    function section(name, list, format) {
      add(body, 'h3', name);
      if (!list.length) add(body, 'p', 'None');
      for (const n of list) {
        if (format) add(body, 'p', format(n));
        else button(body, n.name, () => choose(n.id));
      }
    }
    section('Where', c.where);
    if (c.pending) add(body, 'p', say({}, { type: space.gone(r.id) ? 'failed' : 'loading', name: r.name }));
    else section('Inside', c.inside);
    section('Beside', c.beside);
    section('News', c.news, e => say({}, { ...e, name: r.name }));
    section('Notes', c.notes, n => join([n.by, n.moved_from && 'moved from ' + n.moved_from, n.quote, n.text]));
    const end = j => join([j.name || j.id, count(j.n, 'link'), j.under && j.under + ' inside']);
    section('Uses', c.uses, end); section('Used by', c.usedBy, end);
  }
  // Keep the actual focused element mounted across insertions and revision changes.
  function refresh() {
    const prior = row(), active = doc.activeElement, had = items.contains(active), inCard = body.contains(active);
    rows = tree(space, { expanded, of: map.scene.of }, current);
    const ids = new Set(rows.map(r => r.id));
    if (!ids.has(current)) current = prior?.path.slice().reverse().find(p => ids.has(p.id))?.id || first;
    for (const p of row()?.path || []) expanded.add(p.id);
    for (const [id, e] of cells) if (!ids.has(id)) { e.remove(); cells.delete(id); expanded.delete(id); }
    let before = items.firstChild;
    for (const r of rows) {
      let e = cells.get(r.id);
      if (!e) {
        e = doc.createElement('div'); cells.set(r.id, e); e.dataset.id = r.id;
        e.setAttribute('role', 'treeitem'); e.onclick = () => choose(r.id);
      }
      if (before !== e) items.insertBefore(e, before);
      before = e.nextSibling;
      // Rewriting an unchanged ARIA state can itself cause speech.
      for (const key of ['level', 'posinset', 'setsize', 'expanded']) {
        const attr = 'aria-' + key;
        if (r[key] == null) e.removeAttribute(attr);
        else if (e.getAttribute(attr) !== String(r[key])) e.setAttribute(attr, r[key]);
      }
      if (e.style.getPropertyValue('--depth') !== String(r.level - 1)) e.style.setProperty('--depth', r.level - 1);
      const name = join([r.name, r.facts]);
      if (e.textContent !== name) e.textContent = name;
      const selected = r.id === current;
      if (e.getAttribute('aria-selected') !== String(selected)) {
        e.tabIndex = selected ? 0 : -1;
        e.setAttribute('aria-selected', String(selected));
      }
    }
    if (mode === 'card' && row()) renderCard(row());
    if (had && doc.activeElement !== cells.get(current) || inCard && !active.isConnected) focus();
  }
  function load() {
    if (waiting) cells.get(waiting.id)?.removeAttribute('aria-busy');
    waiting = null;
    const r = row();
    if (r?.pending && expanded.has(current)) {
      waiting = { id: current, start: performance.now(), told: false };
      cells.get(current).setAttribute('aria-busy', 'true');
    }
  }
  // go awaits Source.path before setting the map's selection. Serialise trips
  // so late replies cannot overtake a later Home or a run of repeated keys.
  async function travel() {
    if (travelling) return;
    travelling = true;
    try {
      while (destination && !shut) {
        const { id, open } = destination; destination = null;
        const ok = await map.go(id, { ms: 0, lock: open });
        selected = map.chosen || first;
        if (!ok && !destination) announce({ type: 'failed' });
      }
    } finally { travelling = false; }
  }
  function choose(id, open = false, event) {
    if (!id) return;
    if (current !== id) data.joined = [];
    current = id;
    if (mode === 'card') expanded.add(id);
    refresh(); focus(); load();
    announce(event || {});
    destination = { id, open }; travel();
  }
  function expand(inward) {
    const r = row(); if (!r || r.expanded == null) return;
    if (r.expanded && inward) return choose(r.children[0].id);
    if (r.expanded) return;
    if (space.gone(current)) space.retry();
    expanded.add(current); choose(current, false, { type: 'expand' });
  }
  function collapse() {
    if (!row()) return;
    if (!row().expanded && !waiting) return choose(row().up);
    expanded.delete(current); choose(current, false, { type: 'collapse' });
  }
  function enter() {
    const r = row(); if (!r) return;
    if (r.expanded != null && !(r.more & 2)) expand(true);
    else choose(current, true);
  }
  const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  items.onfocusin = () => { if (mode !== 'tree') show('tree', false); };
  nav.onkeydown = e => {
    e.stopPropagation();
    if (e.ctrlKey || e.metaKey || e.altKey || !row()) return;
    const k = e.key, r = row(), i = rows.indexOf(r);
    if (k === 'Escape') show('map');
    else if (!items.contains(e.target) && e.target !== title) return;
    else if (k === 'Enter') enter();
    else if (k === 'Home') choose(first);
    else if (k === 'End') choose(rows[rows.length - 1].id);
    else if (k === '[') choose(r.up);
    else if (k === ']') {
      if (r.children.length) { expanded.add(current); choose(r.children[0].id); }
      else expand(true);
    }
    else if (mode === 'card' && directions[k]) {
      const all = rows.filter(n => n.level === r.level);
      choose(all[A.nextTo(r.box, all.map(n => n.box), ...directions[k])]?.id);
    } else if (k === 'ArrowRight') expand(true);
    else if (k === 'ArrowLeft') collapse();
    else if (k === 'ArrowDown' || k === 'ArrowUp') choose(rows[i + (k === 'ArrowDown' ? 1 : -1)]?.id);
    else return;
    e.preventDefault();
  };

  // The demo's Close may be the only tab stop. Tab must still stay inside
  // the dialog until the lock is released, including on a backwards visit.
  function tab(e) {
    if (e.key !== 'Tab' || e.defaultPrevented) return;
    const stops = [...dialog.querySelectorAll('button, input, select, textarea, a[href], [tabindex]')]
      .filter(b => b.tabIndex >= 0 && !b.disabled && !b.closest('[inert]') && b.getClientRects().length);
    const i = stops.indexOf(doc.activeElement);
    if (stops.length && (i < 0 || i === (e.shiftKey ? 0 : stops.length - 1))) {
      e.preventDefault(); stops[e.shiftKey ? stops.length - 1 : 0].focus();
    }
  }
  dialog?.addEventListener('keydown', tab);
  function tick() {
    if (shut || !nav.isConnected) return;
    frame = requestAnimationFrame(tick);
    const state = map.lock.state, set = map.model && map.model.set;
    if (map.space !== space) {
      space = map.space; first = space.source.root; expanded.add(first); waiting = null;
      if (!space.peek(current)) current = selected = map.chosen || first;
      lastFrame = -1;
    }
    if (set && (set.type !== data.u || set.ground !== data.ground || set.quiet !== data.quiet))
      update({ u: set.type, ground: set.ground, quiet: set.quiet });
    if (state === 'locked' && !locked) {
      locked = true; nav.inert = true; nav.hidden = true;
      dialog?.setAttribute('aria-modal', 'true');
      const close = dialog?.querySelector('.atlas-x');
      if (close) close.setAttribute('aria-label', 'Close and return to ' + (map.scene.of(map.lock.id)?.name || current));
      announce({ type: 'lock', name: map.scene.of(map.lock.id)?.name || current });
    }
    if (map.moving || travelling || state === 'pulling') return;
    const id = map.chosen || first, changed = selected !== id;
    if (changed) { current = selected = id; data.joined = []; if (mode === 'card') expanded.add(id); }
    if (map.stats.frames !== lastFrame || changed) {
      lastFrame = map.stats.frames; refresh();
      if (changed && !locked) { if (!message) announce({}); load(); }
    }
    if (locked && state !== 'locked') {
      locked = false; nav.inert = false; nav.hidden = false;
      focus(); announce({ type: 'unlock' });
    }
    if (waiting) {
      const id = waiting.id;
      if (id !== current || space.peek(id) || space.gone(id)) {
        cells.get(id)?.removeAttribute('aria-busy'); waiting = null; refresh();
        if (id === current) announce({ type: space.gone(id) ? 'failed' : 'expand' });
      } else {
        // A short window can never cross the map's near threshold. Ask through
        // the same bounded queue after the frame, without walking into siblings.
        if (!space.size.going) { space.soon(id, 0); space.end(); }
        if (performance.now() - waiting.start < 200) return;
        if (!waiting.told) { waiting.told = true; announce({ type: 'loading' }); }
      }
    }
    if (message) { live.textContent = message; message = ''; }
  }
  function update(q = {}) {
    data = { ...data, ...q };
    el.dataset.ground = data.ground || 'paper';
    const u = size(data.u).u;
    el.style.setProperty('--atlas-u', u);
    for (const b of actions.children) {
      const name = b.textContent.toLowerCase();
      if (['white', 'paper', 'black'].includes(name)) b.setAttribute('aria-pressed', String(name === el.dataset.ground));
      if (name.startsWith('type')) b.setAttribute('aria-label', b.textContent + ', now ' + u + ' of 4');
    }
    refresh();
  }
  update(); show('map', false); tick();
  return { show, get mode() { return mode; }, update, announce, close() {
    shut = true; cancelAnimationFrame(frame); nav.remove(); live.remove();
    old?.removeAttribute('aria-hidden'); old?.setAttribute('role', 'status');
    dialog?.removeAttribute('aria-modal'); dialog?.removeEventListener('keydown', tab);
    if (hostRole) el.setAttribute('role', hostRole);
    delete el.dataset.ground; delete el.dataset.view; el.style.removeProperty('--atlas-u');
  } };
}
const api = { tree, say, card, size, mount };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.S88AtlasAccess = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
