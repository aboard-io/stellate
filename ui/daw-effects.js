// THE MENU OF EFFECTS, wherever one is chosen: for a track, a group, a drum, a place that all share. Every effect has its own sign
// and its whole name, and stands under its kind, as in the library. The kinds lie in as many columns as the window has room for,
// so that all of them are seen at once; on a phone it is a sheet from the foot of the window. What was used lately comes first.
//   window.S88DawEffects.open(el, o)     o: { g: the page's helpers, label, names: [...], now: the one that is there, add(name, kind),
//                                        heard(name, kind): { song, bar }, a song to hear it in, circuits: search in those too,
//                                        more: [{ id, kind, icon, name, about, words, go }], library(): opens the shelf }
// What is typed is searched for. The arrows go in all four directions, Return takes one, and Space plays it: on an engine of its
// own, so the song stays as it was. A press on the ear, the right button, or a finger that rests on one, does the same.
(function () {
'use strict';
const W = window, msg = W.S88L10n.t, P = W.S88Plain, { h, icon } = P, SMALL = 640;
/** a kind: its name in the library, the colour of its cards (kit/fx-face.css), and those most used, first */
const KINDS = [
  ['space', () => msg('folder-space'), 'space', 'HALL 16|PLATE|ROOM|SPRING|SHIMMER|CLOUD'],
  ['echo', () => msg('folder-echo'), 'echo', 'ECHO|PING-PONG|TAPE ECHO|BBD|POST OFFICE'],
  ['modulation', () => msg('folder-modulation'), 'movement', 'ENSEMBLE|PHASER|FLANGER|ROTARY|TREMOLO|AUTOPAN'],
  ['rhythm', () => msg('folder-rhythm'), 'movement', 'TRANCE GATE'],
  ['filter', () => msg('folder-filter'), 'eq', 'SURGICAL EQ|FILTER|EXCITER'],
  ['pitch', () => msg('folder-pitch'), 'pitch', 'PITCH FIX|HARMONIZER'],
  ['drive', () => msg('folder-drive'), 'drive', 'DRIVE|AMP|FUZZ'],
  ['wear', () => msg('folder-wear'), 'drive', 'TAPE|CRUSHER|LO-FI|VINYL'],
  ['dynamics', () => msg('folder-dynamics'), 'dynamics', 'PUMP|COMPRESSOR|MULTIBAND|TRANSIENT|LIMITER|NOISE GATE'],
];
const CIRCUITS = 'circuits', KEPT = 's88.recent.effects', FEW = 6;
const program = name => (W.S88Micro?.OWN || {})[name], type = name => W.S88.INSERT_TYPES.find(t => t.name === name);
const kindOf = name => { const k = type(name)?.kind || (name === 'PUMP' ? 'dynamics' : 'echo'); return KINDS.some(q => q[0] === k) ? k : 'echo'; };
/** other words that a kind is looked for by: reverb, delay, distortion */
const ALSO = { space: 'effects-words-space', echo: 'effects-words-echo', modulation: 'effects-words-modulation', filter: 'effects-words-filter',
  drive: 'effects-words-drive', dynamics: 'effects-words-dynamics', pitch: 'effects-words-pitch' };
const flat = s => String(s || '').normalize('NFD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
/** help written in capitals, as a sentence */
const sentence = s => {
  if (!s || s !== s.toUpperCase()) return s || '';
  return s.toLowerCase().replace(/(^|[.?!:]\s+)(\p{L})/gu, (_, a, b) => a + (a.startsWith(':') ? b : b.toUpperCase())).replace(/\b(lfo|eq|dsp|vhs|bbd|mono on)\b/g, w => w.toUpperCase());
};

const lately = () => { try { return JSON.parse(localStorage.getItem(KEPT) || '[]').map(String); } catch { return []; } };
const used = name => { try { localStorage.setItem(KEPT, JSON.stringify([name, ...lately().filter(n => n !== name)].slice(0, FEW))); } catch { /* (none are kept) */ } };

/** the kinds, in their order, in COLS columns, so that the longest is as short as it can be */
function columns(high, cols) {
  let best = null;
  const go = (from, left, cuts, most) => {
    if (best && most >= best.most) return;
    if (left === 1 || from === high.length) {
      const rest = Math.max(most, high.slice(from).reduce((a, b) => a + b, 0));
      if (!best || rest < best.most) best = { most: rest, cuts: [...cuts, high.length] };
      return;
    }
    for (let to = from + 1, sum = 0; to <= high.length; to++) { sum += high[to - 1]; go(to, left - 1, [...cuts, to], Math.max(most, sum)); }
  };
  go(0, Math.max(1, cols), [], 0);
  return best;
}

function open(el, o) {
  const { g } = o, B = g.browse, Icons = W.S88Icons, finger = matchMedia('(pointer: coarse)').matches, small = innerWidth < SMALL;
  /** a circuit written in SPL has the name and the sign that the library gives it */
  const shelved = name => (program(name) && !Icons.has('fx:' + name) ? B?.get('spl:effects/' + name.toLowerCase().replace(/\s+/g, '-')) : null);
  const at = (name, kind = kindOf(name)) => ({ name, kind, text: shelved(name)?.name || g.nice(name), about: sentence(type(name)?.help || program(name)?.about),
    icon: shelved(name)?.icon || Icons.effect(name).icon,
    go: () => { used(name); o.add(name, kind); } });
  const rank = Object.fromEntries(KINDS.flatMap(k => k[3].split('|').map((n, i) => [n, i])));
  const all = o.names.map(n => at(n)).sort((a, b) => (rank[a.name] ?? 99) - (rank[b.name] ?? 99));
  for (const m of o.more || []) all.push({ ...m, text: m.name, name: '', go: () => { used(m.id); m.go(); } });
  const extra = o.circuits ? Object.keys(W.S88Micro?.OWN || {}).filter(n => !o.names.includes(n)).map(n => at(n, CIRCUITS)) : [];
  const kinds = [...KINDS.map(([id, name, fam]) => ({ id, name: name(), fam })), { id: CIRCUITS, name: msg('folder-effect-circuits'), fam: 'measure' }];
  const recent = lately().map(n => all.find(x => (x.id || x.name) === n)).filter(Boolean);

  // ---- hearing one: what is heard is a song of its own
  let turn = 0, on = '', quiet = 0;
  const lit = () => { for (const r of list.querySelectorAll('.fxm-r')) r.classList.toggle('playing', !!on && r.dataset.fx === on); };
  const hush = () => { clearTimeout(quiet); ++turn; if (!on) return; on = ''; lit(); W.S88Audition.page.stop(); };
  async function hear(x) {
    if (!x?.name || !o.heard) return;
    if (on === x.name) return hush();
    const mine = ++turn;
    clearTimeout(quiet);
    B?.stop();
    if (g.playing()) g.play(); // (two songs at once are neither of them heard)
    on = x.name;
    lit();
    try {
      const { song, bar } = await o.heard(x.name, x.kind);
      if (mine !== turn) return;
      if (!await W.S88Audition.page.play('effect:' + x.name + '#' + mine, song, [], bar) && mine === turn) throw new Error(msg('browse-will-not-play', { name: x.text }));
      if (mine === turn) quiet = setTimeout(hush, 8000);
    } catch (e) { if (mine === turn) { hush(); g.say(String(e?.message || e)); } }
  }

  // ---- the page of it
  const field = h('input', { class: 'pl-in', type: 'search', spellcheck: 'false', autocomplete: 'off', 'aria-label': msg('effects-search'), placeholder: msg('effects-search'), oninput: () => draw() });
  const list = h('div', { class: 'fxm-list', role: 'menu', 'aria-label': o.label });
  const hint = finger ? msg('effects-hold') : msg('effects-keys'), about = h('p', { class: 'fxm-about' }, hint);
  const shut = small && h('button', { type: 'button', class: 'pl-b pl-q', 'aria-label': msg('app-close'), onclick: () => P.closeMenu() }, icon('close', 18));
  const me = h('div', { class: 'fxm' + (small ? ' sheet' : '') }, h('header', null, small && h('b', null, o.label), shut, field), list,
    h('footer', null, about, o.library && h('button', { type: 'button', class: 'pl-b pl-q', onclick: () => { P.closeMenu(); o.library(); } }, msg('effects-library'))));
  /** @type {Map<Element, any>} */ let rows = new Map();
  const row = x => {
    const b = h('button', { type: 'button', role: o.now ? 'menuitemradio' : 'menuitem', 'aria-checked': o.now ? String(x.name === o.now) : null, tabindex: -1, onclick: () => { P.closeMenu(); x.go(); } },
      h('i', { 'aria-hidden': 'true', html: Icons.svg(x.icon, 22) }), h('span', null, x.text));
    const r = h('div', { class: 'fxm-r', role: 'none', 'data-fx': x.name || null }, b,
      x.name && o.heard && !finger && h('button', { type: 'button', class: 'fxm-ear', tabindex: -1, 'aria-label': msg('effects-hear', { name: x.text }), title: msg('effects-hear', { name: x.text }), onclick: ev => { ev.stopPropagation(); hear(x); } }, icon('audio', 16)));
    rows.set(b, x);
    return r;
  };
  const group = (k, some) => h('div', { class: 'fxm-g fam-' + k.fam, role: 'group', 'aria-label': k.name }, h('h4', { role: 'none' }, k.name), h('div', { role: 'none' }, some.map(row)));

  const words = x => { const k = kinds.find(q => q.id === x.kind); return [flat(x.text), flat(k?.name) + ' ' + flat(ALSO[x.kind] && msg(ALSO[x.kind])), flat(x.about)]; };
  /** how well it is meant by what is typed: 0 is not at all */
  const fit = (x, q) => { const [name, kind, more] = words(x); return x.words && flat(x.words).includes(q) && q.length > 2 ? 5 : name.startsWith(q) ? 4 : name.includes(q) ? 3 : kind.includes(q) ? 2 : q.length > 2 && more.includes(q) ? 1 : 0; };
  const LINE = finger ? 45 : 36, HEAD = 36, LEAST = small ? 150 : 176;
  const room = Math.min(innerWidth - (small ? 0 : 16), 1200) - 24, most = Math.max(1, Math.floor((room + 12) / (LEAST + 12)));
  const tall = Math.min(innerHeight - (small ? 210 : 150), 630);
  let cols = 0, first = null;
  function draw() {
    const q = flat(field.value), from = q ? all.concat(extra) : all;
    const found = from.map(x => ({ x, n: q ? fit(x, q) : 1 })).filter(y => y.n), top = Math.max(0, ...found.map(y => y.n));
    // (what has the word in its name is meant, and not all that has it in what is said of it)
    const some = found.filter(y => y.n > 1 || top < 3).map(y => y.x), sets = kinds.map(k => ({ k, l: some.filter(x => x.kind === k.id) })).filter(s => s.l.length);
    const high = sets.map(s => HEAD + s.l.length * LINE);
    // (what is found lies across, near what was typed)
    me.classList.toggle('found', !!q);
    if (!cols) while (++cols < most && columns(high, cols).most > tall);
    rows = new Map();
    const cuts = !sets.length ? [] : q ? [sets.length] : columns(high, cols).cuts;
    const late = !q && recent.length > 0 && h('div', { class: 'fxm-g fxm-late', role: 'group', 'aria-label': msg('effects-lately') }, h('h4', { role: 'none' }, msg('effects-lately')),
      h('div', { role: 'none' }, recent.slice(0, small ? 4 : cols).map(row)));
    const lanes = cuts.map((to, i) => sets.slice(i ? cuts[i - 1] : 0, to)).filter(l => l.length);
    me.style.setProperty('--cols', String(cols));
    list.replaceChildren(...[late, h('div', { class: 'fxm-cols', role: 'none' }, lanes.map(l => h('div', { role: 'none' }, l.map(s => group(s.k, s.l))))), !some.length && h('p', null, msg('app-nothing-found'))].filter(Boolean));
    // (Return takes the best of what was found, and it says which that is)
    const best = q && found.reduce((a, b) => (b.n > a.n ? b : a), found[0] || null)?.x;
    first = best && [...rows].find(([, x]) => x === best)?.[0] || null;
    first?.parentElement.classList.add('best');
    tell(first && rows.get(first));
    lit();
  }
  const tell = x => { about.textContent = x?.about || hint; };

  // ---- the arrows go to what lies in their direction
  function step(from, key) {
    const mid = e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; }, a = mid(from);
    const across = key === 'ArrowLeft' || key === 'ArrowRight', way = key === 'ArrowRight' || key === 'ArrowDown' ? 1 : -1;
    let best = null, least = Infinity;
    for (const b of rows.keys()) {
      const c = mid(b), dx = (c.x - a.x) * (across ? way : 1), dy = (c.y - a.y) * (across ? 1 : way);
      if (across ? dx < a.w / 2 : dy < 2 || Math.abs(dx) > a.w / 2) continue;
      const n = across ? dx * 4 + Math.abs(dy) : dy;
      if (n < least) { least = n; best = b; }
    }
    return best;
  }
  const focus = b => { if (!b) return; b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest' }); };
  me.addEventListener('keydown', ev => {
    const b = ev.target.closest('[role^=menuitem]'), all = [...rows.keys()], take = f => { ev.preventDefault(); ev.stopPropagation(); f(); };
    if (ev.target === field) {
      if (ev.key === 'ArrowDown') take(() => focus(first || all[0]));
      else if (ev.key === 'ArrowUp') take(() => {});
      else if (ev.key === 'Enter') take(() => first?.click());
      else if (ev.key === 'Escape' && field.value) take(() => { field.value = ''; draw(); });
    } else if (b) {
      if (/^Arrow/.test(ev.key)) take(() => { const to = step(b, ev.key); if (to) focus(to); else if (ev.key === 'ArrowUp') field.focus(); });
      else if (ev.key === 'Home' || ev.key === 'End') take(() => focus(all.at(ev.key === 'Home' ? 0 : -1)));
      else if (ev.key === ' ') take(() => hear(rows.get(b)));
      // (a letter is searched for: the field has it, since it is gone to before the letter is written)
      else if ((ev.key.length === 1 || ev.key === 'Backspace') && !ev.metaKey && !ev.ctrlKey && !ev.altKey) { ev.stopPropagation(); field.focus(); }
    }
  });
  me.addEventListener('keyup', ev => { if (ev.key === ' ' && ev.target !== field) ev.preventDefault(); });
  const of = ev => rows.get(ev.target.closest?.('.fxm-r')?.firstChild);
  me.addEventListener('focusin', ev => tell(of(ev)));
  me.addEventListener('pointerover', ev => { if (ev.pointerType !== 'touch') tell(of(ev) || first && rows.get(first)); });

  // ---- a finger that rests on one, and the right button
  let rest = 0, rested = false, x0 = 0, y0 = 0;
  const up = () => clearTimeout(rest);
  list.addEventListener('pointerdown', ev => { rested = false; up(); if (ev.pointerType === 'mouse') return; x0 = ev.clientX; y0 = ev.clientY; const x = of(ev); rest = setTimeout(() => { rested = true; tell(x); hear(x); }, 450); });
  list.addEventListener('pointermove', ev => { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 8) up(); });
  for (const kind of ['pointerup', 'pointercancel', 'scroll']) list.addEventListener(kind, up);
  list.addEventListener('contextmenu', ev => { ev.preventDefault(); ev.stopPropagation(); if (ev.pointerType !== 'touch' && !rested) hear(of(ev)); });
  list.addEventListener('click', ev => { if (rested) { rested = false; ev.preventDefault(); ev.stopPropagation(); } }, true);

  draw();
  // (a finger did not ask for the keyboard: the field waits to be touched)
  field.disabled = finger;
  const box = P.menu(el, [me], { label: o.label });
  field.disabled = false;
  box.setAttribute('role', 'dialog');
  // (the field stays where it is while less is found)
  if (small) me.style.height = me.offsetHeight + 'px'; else me.style.width = me.offsetWidth + 'px';
  if (o.now) focus([...rows].find(([, x]) => x.name === o.now)?.[0]);
  // the sheet stands on the keyboard of a phone, not behind it
  const view = W.visualViewport, stand = () => {
    box.style.setProperty('--foot', Math.max(0, innerHeight - view.height - view.offsetTop) + 'px');
    box.style.setProperty('--seen', view.height + 'px');
  };
  if (small && view) view.addEventListener('resize', stand);
  const gone = new MutationObserver(() => { if (box.isConnected) return; gone.disconnect(); view?.removeEventListener('resize', stand); hush(); });
  gone.observe(box.parentNode, { childList: true });
  return box;
}
/** the song to hear an effect in: this one, with the effect in it, where only what it is for plays, from a bar that has notes. What
 *  has none of its own yet plays a phrase. at: { t }, { t, pad }, { g } or { fx, t }, a place that all share */
async function heardOn(g, at, name, kind) {
  const { S88: M, S88Ops: O, S88C: C } = W, now = M.song;
  const t = at.t ?? (at.g != null ? now.tracks.findIndex(x => x.out === at.g + 1) : g.U.t), bar = barWith(g, now, t, at.pad);
  const s = bar == null ? await phraseOn(now.tracks[t]) : O.clone(now), i = bar == null ? 0 : t, one = s.tracks[i];
  if (bar != null) {
    for (const x of [...s.tracks, ...(s.groups || [])]) x.solo = 0;
    if (at.g !== -1) (at.g != null ? s.groups[at.g] : one).solo = 1; // (the master's: the whole song)
    one.mute = 0;
    if (at.pad != null) for (const p of one.patterns) p.notes = p.notes.filter(n => n.n === at.pad);
  }
  const done = song => ({ song, bar: bar || 0 });
  if (at.fx !== undefined) {
    const add = at.fx == null || bar == null, k = add ? s.fx.length : at.fx;
    const next = O.applyAll(s, C.get(add ? 'fx.add' : 'fx.type').run({ s, t: i }, { k, value: name })), to = next.tracks[i];
    to.sends = next.fx.map((_, j) => (j === k ? 80 : to.sends[j] || 0));
    return done(next);
  }
  let x = make(name, kind);
  if (program(name)) {
    s.micro = [...(s.micro || []), O.clone(program(name))];
    x = W.S88App.userInsert(s, s.micro.length - 1);
  }
  if (at.pad != null && one.kit?.[at.pad]) one.kit[at.pad].strip = { ...one.kit[at.pad].strip, inserts: [...one.kit[at.pad].strip?.inserts || [], x] };
  else {
    const into = at.g === -1 ? (s.mix ||= {}) : at.g != null && bar != null ? s.groups[at.g] : one, has = (into.inserts || []).filter(q => q && q.type !== 'OFF');
    into.inserts = [...has, x];
  }
  return done(s);
}
/** the bar from which track T (or one drum of it) is heard: in the section one is in, else the first that has it, or null */
function barWith(g, song, t, pad) {
  const tr = song.tracks[t], at = Math.floor(g.where());
  if (!tr) return null;
  const has = k => { const p = g.patAt(k, t); return p >= 0 && tr.patterns[p].notes.some(n => pad == null || n.n === pad); };
  const spans = song.sections.flatMap((x, k) => (has(k) ? [[g.secStart(k), g.secStart(k) + g.secBars(x)]] : []));
  if (!spans.length && tr.clips?.length) return Math.floor(Math.min(...tr.clips.map(c => c.at)) / 16);
  return (spans.find(([a, b]) => a <= at && at < b) || spans[0])?.[0] ?? null;
}
/** a phrase, on the sound of a track that has nothing to play yet, or on a plain one where it has no sound either */
async function phraseOn(tr) {
  const { S88Ops: O, S88Audition: Au, S88Library: Lib } = W, sounds = tr && tr.mode !== 4 && (tr.mode === 3 || tr.patch?.name !== 'INIT');
  if (!sounds) await Lib.ready();
  const ops = sounds ? ['mode', 'patch', 'kit'].filter(k => tr[k] !== undefined).map(k => O.set(['tracks', 0, k], O.clone(tr[k])))
    : await W.S88SoundKinds.itemOps(0, Lib.get('patches:poly-synth'));
  return Au.sample(typeof ops === 'function' ? ops : () => ops, { notes: [[0, 60, 6, 100], [8, 64, 6, 100], [16, 67, 12, 100]] }, { drums: tr?.mode === 3 });
}
/** a new effect, as the kind it was chosen from means it: a bucket brigade among the echoes is an echo */
const make = (name, kind) => W.S88.insert(name === 'BBD' && kind === 'echo' ? { type: name, mode: 3 } : { type: name });

W.S88DawEffects = { open, heardOn, make };
})();
