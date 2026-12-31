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
/** a kind: its name in the library, the colour of its cards (kit/fx-face.css), and those most used, first
 * @type {[string, () => string, string, string][]}
 */
const KINDS = [
  ['labs', () => msg('folder-labs'), 'drive', [...Object.keys(W.S88.LABS),'LOOPLAB'].join('|')],
  ['experiments', () => msg('folder-experiments'), 'measure', 'WEATHER|ADVANCE NOTICE|LAUGH TRACK'],
];
const CIRCUITS = 'circuits', KEPT = 's88.recent.effects', FEW = 6;
/** @param {string} name */
const program = name => (W.S88Micro?.OWN || {})[name];
/** @param {string} name */
const type = name => W.S88.INSERT_TYPES.find(t => t.name === name);
/** @param {string} name */
const kindOf = name => KINDS.find(k => k[3].split('|').includes(name))?.[0]
  || 'experiments';
/** other words that a kind is looked for by: reverb, delay, distortion */
const ALSO = { space: 'effects-words-space', echo: 'effects-words-echo', modulation: 'effects-words-modulation', filter: 'effects-words-filter',
  drive: 'effects-words-drive', dynamics: 'effects-words-dynamics', pitch: 'effects-words-pitch' };
/** @param {unknown} s */
const flat = s => String(s || '').normalize('NFD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
/** help written in capitals, as a sentence
 * @param {string | undefined} s
 */
const sentence = s => {
  if (!s || s !== s.toUpperCase()) return s || '';
  return s.toLowerCase().replace(/(^|[.?!:]\s+)(\p{L})/gu, (_, a, b) => a + (a.startsWith(':') ? b : b.toUpperCase())).replace(/\b(lfo|eq|dsp|vhs|bbd|mono on)\b/g, w => w.toUpperCase());
};

/** @returns {string[]} */
const lately = () => { try { return JSON.parse(localStorage.getItem(KEPT) || '[]').map(String); } catch { return []; } };
/** @param {string} name */
const used = name => { try { localStorage.setItem(KEPT, JSON.stringify([name, ...lately().filter(n => n !== name)].slice(0, FEW))); } catch { /* (none are kept) */ } };

/** the kinds, in their order, in COLS columns, so that the longest is as short as it can be
 * @param {number[]} high
 * @param {number} cols
 */
function columns(high, cols) {
  /** @type {{ most: number; cuts: number[] } | null} */
  let best = null;
  /** @param {number} from @param {number} left @param {number[]} cuts @param {number} most */
  const go = (from, left, cuts, most) => {
    if (best && most >= best.most) return;
    if (left === 1 || from === high.length) {
      const rest = Math.max(most, high.slice(from).reduce((a, b) => a + b, 0));
      if (!best || rest < best.most) best = { most: rest, cuts: [...cuts, high.length] };
      return;
    }
    for (let to = from + 1, sum = 0; to <= high.length; to++) { sum += high[to - 1] ?? 0; go(to, left - 1, [...cuts, to], Math.max(most, sum)); }
  };
  go(0, Math.max(1, cols), [], 0);
  return best;
}

function open(el, o) {
  const { g } = o, B = g.browse, Icons = W.S88Icons, finger = matchMedia('(pointer: coarse)').matches, small = innerWidth < SMALL;
  /** a circuit written in SPL has the name and the sign that the library gives it @param {string} name */
  const shelved = name => (program(name) && !Icons.has('fx:' + name) ? B?.get('spl:effects/' + name.toLowerCase().replace(/\s+/g, '-')) : null);
  /** @param {string} name @param {unknown} [kind] */
  const at = (name, kind = kindOf(name)) => ({ name, kind, text: shelved(name)?.name || g.nice(name), about: sentence(type(name)?.help || program(name)?.about),
    words: W.S88.labTerms(name), icon: shelved(name)?.icon || Icons.effect(name).icon,
    go: () => { used(name); o.add(name, choice(name,kind)); } });
  /** @param {string} name @param {unknown} kind */
  const choice = (name,kind) => {
    const part = W.S88.labIndex(name,field instanceof HTMLInputElement || field instanceof HTMLSelectElement ? field.value : '');
    return part < 0 ? kind : {kind,part};
  };
  const rank = Object.fromEntries(KINDS.flatMap(k => k[3].split('|').map((/** @type {string} */ n, /** @type {number} */ i) => [n, i])));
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
      const { song, bar } = await o.heard(x.name, choice(x.name,x.kind));
      if (mine !== turn) return;
      if (!await W.S88Audition.page.play('effect:' + x.name + '#' + mine, song, [], bar) && mine === turn) throw new Error(msg('browse-will-not-play', { name: x.text }));
      if (mine === turn) quiet = setTimeout(hush, 8000);
    } catch (e) { if (mine === turn) { hush(); g.say(String(e?.message || e)); } }
  }

  // ---- the page of it
  const field = h('input', { class: 'pl-in', type: 'search', spellcheck: 'false', autocomplete: 'off', 'aria-label': msg('effects-search'), placeholder: msg('effects-search'), oninput: () => draw() });
  const list = h('div', { class: 'fxm-list', role: 'menu', 'aria-label': o.label });
  const shut = small && h('button', { type: 'button', class: 'pl-b pl-q', 'aria-label': msg('app-close'), onclick: () => P.closeMenu() }, icon('close', 18));
  const me = h('div', { class: 'fxm' + (small ? ' sheet' : '') }, h('header', null, small && h('b', null, o.label), shut, field), list,
    o.library && h('footer', null, h('button', { type: 'button', class: 'pl-b pl-q', onclick: () => { P.closeMenu(); o.library(); } }, msg('effects-library'))));
  /** @type {Map<Element, any>} */ let rows = new Map();
  const row = x => {
    const b = h('button', { type: 'button', role: o.now ? 'menuitemradio' : 'menuitem', 'aria-checked': o.now ? String(x.name === o.now) : null, title: x.about || null, tabindex: -1, onclick: () => { P.closeMenu(); x.go(); } },
      h('i', { 'aria-hidden': 'true', html: Icons.svg(x.icon, 22) }), h('span', null, x.text));
    const r = h('div', { class: 'fxm-r', role: 'none', 'data-fx': x.name || null }, b,
      x.name && o.heard && !finger && h('button', { type: 'button', class: 'fxm-ear', tabindex: -1, 'aria-label': msg('effects-hear', { name: x.text }), title: msg('effects-hear', { name: x.text }), onclick: ev => { ev.stopPropagation(); hear(x); } }, icon('audio', 16)));
    rows.set(b, x);
    return r;
  };
  const group = (k, some) => h('div', { class: 'fxm-g fam-' + k.fam, role: 'group', 'aria-label': k.name }, h('h4', { role: 'none' }, k.name), h('div', { role: 'none' }, some.map(row)));

  const words = x => {
    const k = kinds.find(q => q.id === x.kind), alias = ALSO[type(x.name)?.kind];
    return [flat(x.text), flat(k?.name) + ' ' + flat(alias && msg(alias)), flat(x.about)];
  };
  /** how well it is meant by what is typed: 0 is not at all */
  const fit = (x, q) => {
    const [name, kind, more] = words(x);
    // A direct action like ducking to the kick wins over a lab that lists the same term.
    if (q.length > 2 && x.words && flat(x.words).includes(q)) return x.name ? 5 : 6;
    return name.startsWith(q) ? 4 : name.includes(q) ? 3 : kind.includes(q) ? 2 : q.length > 2 && more.includes(q) ? 1 : 0;
  };
  const LINE = finger ? 45 : 36, HEAD = 36, LEAST = small ? 150 : 176;
  const room = Math.min(innerWidth - (small ? 0 : 16), 1200) - 24, most = Math.max(1, Math.floor((room + 12) / (LEAST + 12)));
  const tall = Math.min(innerHeight - (small ? 210 : 150), 630);
  let cols = 0, first = null;
  function draw() {
    const q = flat(field.value), from = q ? all.concat(extra) : all;
    const found = from.map(x => ({ x, n: q ? fit(x, q) : 1 })).filter(y => y.n), top = Math.max(0, ...found.map(y => y.n));
    // (what has the word in its name is meant, and not all that has it in what is said of it)
    if (q) found.sort((a,b) => b.n - a.n);
    const some = found.filter(y => y.n > 1 || top < 3).map(y => y.x), sets = kinds.map(k => ({ k, l: some.filter(x => x.kind === k.id) })).filter(s => s.l.length);
    const high = sets.map(s => HEAD + s.l.length * LINE);
    // (what is found lies across, near what was typed)
    me.classList.toggle('found', !!q);
    if (!cols) {
      cols = Math.min(most, sets.length > 1 ? 2 : 1);
      while (cols < Math.min(most, sets.length) && columns(high, cols).most > tall) ++cols;
    }
    rows = new Map();
    const cuts = !sets.length ? [] : q ? [sets.length] : columns(high, cols).cuts;
    const late = !q && recent.length > 0 && h('div', { class: 'fxm-g fxm-late', role: 'group', 'aria-label': msg('effects-lately') }, h('h4', { role: 'none' }, msg('effects-lately')),
      h('div', { role: 'none' }, recent.slice(0, small ? 4 : cols).map(row)));
    const lanes = cuts.map((to, i) => sets.slice(i ? cuts[i - 1] : 0, to)).filter(l => l.length);
    me.style.setProperty('--cols', String(cols));
    list.replaceChildren(...[late, h('div', { class: 'fxm-cols', role: 'none' }, lanes.map(l => h('div', { role: 'none' }, l.map(s => group(s.k, s.l))))), !some.length && h('p', null, msg('app-nothing-found'))].filter(Boolean));
    // (Return takes the best of what was found, and it says which that is)
    const best = q && found[0]?.x;
    first = best && [...rows].find(([, x]) => x === best)?.[0] || null;
    first?.parentElement.classList.add('best');
    lit();
  }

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

  // ---- a finger that rests on one, and the right button
  let rest = 0, rested = false, x0 = 0, y0 = 0;
  const up = () => clearTimeout(rest);
  list.addEventListener('pointerdown', ev => { rested = false; up(); if (ev.pointerType === 'mouse') return; x0 = ev.clientX; y0 = ev.clientY; const x = of(ev); rest = setTimeout(() => { rested = true; hear(x); }, 450); });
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
 *  has none of its own yet plays a phrase. at: { t }, { t, pad }, { g }, or { bus: null } for one on a new bus that the track sends to */
async function heardOn(g, at, name, kind) {
  const { S88: M, S88Ops: O, S88C: C } = W, now = M.song;
  const t = at.t ?? (at.g != null ? now.tracks.findIndex(x => x.out === at.g + 1) : g.U.t), bar = barWith(g, now, t, at.pad);
  const s = bar == null ? await phraseOn(now.tracks[t], name) : O.clone(now), i = bar == null ? 0 : t, one = s.tracks[i];
  if (bar != null) {
    for (const x of [...s.tracks, ...(s.buses || [])]) x.solo = 0;
    if (at.g !== -1) (at.g != null ? s.buses[at.g] : one).solo = 1; // (the master's: the whole song)
    one.mute = 0;
    if (at.pad != null) for (const p of one.patterns) p.notes = p.notes.filter(n => n.n === at.pad);
  }
  const done = song => ({ song, bar: bar || 0 });
  let x = make(name, kind);
  // The audition song is private. Let the preview capture and age a short phrase.
  if (name === 'LOOPLAB') x.p.splice(0,4,1,4,2,60);
  if (program(name)) {
    s.micro = [...(s.micro || []), O.clone(program(name))];
    x = W.S88App.userInsert(s, s.micro.length - 1);
  }
  if (at.bus !== undefined) {
    const k = s.buses.push(M.newBus(s.buses.length, M.gridOf(null, [{ ...x, mix: 100 }]))) - 1;
    one.sends = s.buses.map((_, j) => (j === k ? 80 : one.sends?.[j] || 0));
  } else if (at.pad != null && one.kit?.[at.pad]) {
    const st = one.kit[at.pad].strip || M.PAD_STRIP_DEFAULTS();
    one.kit[at.pad].strip = { ...st, ...M.gridOf(st, [...(st.inserts || []), x]) };
  } else {
    const into = at.g === -1 ? (s.mix ||= {}) : at.g != null && bar != null ? s.buses[at.g] : one, has = (into.inserts || []).filter(q => q && q.type !== 'OFF');
    Object.assign(into, M.gridOf(into, [...has, x]));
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
async function phraseOn(tr, name) {
  const { S88Ops: O, S88Audition: Au, S88Library: Lib } = W, sounds = tr && tr.mode !== 4 && (tr.mode === 3 || tr.patch?.name !== 'INIT');
  if (!sounds && name === 'PITCHLAB') return Au.sung();
  if (!sounds) await Lib.ready();
  const ops = sounds ? ['mode', 'patch', 'kit'].filter(k => tr[k] !== undefined).map(k => (k === 'mode' ? O.set : O.replaceSound)(['tracks', 0, k], O.clone(tr[k])))
    : await W.S88SoundKinds.itemOps(0, Lib.get('patches:poly-synth'));
  return Au.sample(typeof ops === 'function' ? ops : () => ops, { notes: [[0, 60, 6, 100], [8, 64, 6, 100], [16, 67, 12, 100]] }, { drums: tr?.mode === 3 });
}
const make = (type, choice) => {
  const x = W.S88.insert({type});
  if (choice?.part >= 0) x.p = W.S88.labPart(type,choice.part);
  return x;
};

/**
 * @typedef {{ t?: number; g?: number; pad?: number }} GridAt
 * @typedef {{ name: string; grid: LabGrid }} GridBank
 * @typedef {{ id: string; level?: (levels: [number, number]) => void }} FxHostHandle
 * @typedef {{
 *   color(t: number): string;
 *   busColor(g: number): string;
 *   say(text: string): void;
 *   act(id: string, args?: object, merge?: string): boolean;
 *   paint(): void;
 *   fxName(x: Insert | undefined): string;
 *   nice(text: string): string;
 *   fxHost(at: GridAt & { slot: number }, color: string): FxHostHandle;
 *   enter(room: string): void;
 * }} DawHelpers
 * @typedef {{ boardId: string; position(): void }} ActiveSeam
 * @typedef {{ from?: number; to?: number; kind?: string; level?: number; split?: number; levels?: number[]; splits?: number[]; rate?: number; levelDepth?: number; splitDepth?: number }} JoinPatch
 */

// A cell always has its desktop address. Transpose only the drawing.
const M=W.S88, Face=W.S88FxFace;
/** @param {string} kind */
const sideOf=kind=>kind==='lows'||kind==='loud'?0:kind==='highs'||kind==='quiet'?1:-1;
const modes=['none','all','lows','highs','loud','quiet','removed','listens'];
const signs=['○','→','◣','◥','▰','▱','⊖','◉'];
/** @type {Record<string, string>} */
const LABGRID = {
  name: 'labgrid-name', place: 'labgrid-place', join: 'labgrid-join', none: 'labgrid-none', all: 'labgrid-all',
  lows: 'labgrid-lows', highs: 'labgrid-highs', loud: 'labgrid-loud', quiet: 'labgrid-quiet', removed: 'labgrid-removed',
  listens: 'labgrid-listens', released: 'labgrid-released', move: 'labgrid-move', keys: 'labgrid-keys',
  steps: 'labgrid-steps', lfo: 'labgrid-lfo', motion: 'labgrid-motion', hz: 'labgrid-hz', threshold: 'labgrid-threshold',
  design: 'labgrid-design', hardware: 'labgrid-hardware', plugin: 'labgrid-plugin', outside: 'labgrid-outside',
  presets: 'labgrid-presets', save: 'labgrid-save', read: 'labgrid-read', share: 'labgrid-share', invalid: 'labgrid-invalid',
  shared: 'labgrid-shared', difference: 'labgrid-difference', crush: 'labgrid-crush', wide: 'labgrid-wide', hall: 'labgrid-hall',
  send: 'labgrid-send', always: 'labgrid-always', notes: 'labgrid-notes', trigger: 'labgrid-trigger', hold: 'labgrid-hold',
  input: 'labgrid-input', hears: 'labgrid-hears', pattern: 'labgrid-pattern', length: 'labgrid-length',
  nothing: 'labgrid-nothing', dry: 'labgrid-dry', split: 'labgrid-split', in: 'labgrid-in', out: 'labgrid-out',
};
/** @param {string} k */
const title=k=>msg(LABGRID[k] || 'labgrid-name');
/** @param {string} name @param {number} [size] */
const pic=(name,size=20)=>h('i',{'aria-hidden':'true',html:W.S88Icons.svg(W.S88Icons.effect(name).icon,size)});
/** @param {string} label @param {(e: MouseEvent) => void} go @param {...unknown} kids */
const button=(label,go,...kids)=>h('button',{type:'button',title:label,'aria-label':label,onclick:go},...kids);
/** @param {Song} s @param {GridAt} a */
const owner=(s,a)=>a.g===-1?s.mix:a.g!=null?s.buses?.[a.g]:
  a.pad!=null?s.tracks[a.t??0]?.kit?.[a.pad]?.strip:s.tracks[a.t??0];
// A portable, executable SPL statement. Read only its data literal
// when importing a grid, never execute other commands from a file.
/** @param {LabGrid} grid */
function encode(grid) {
  /** @param {readonly unknown[]} xs */
  const rows=xs=>xs.map(x=>JSON.stringify(x)).join(',\n  ');
  return '# Lab grid\ngrid.load track=0 data={"inserts":[\n  '+rows(grid.inserts)+
    '\n], "joins":[\n  '+rows(grid.joins)+'\n]}\n';
}
/** @param {string} text @returns {LabGrid} */
function decode(text) {
  const match=text.replace(/^\s*#.*$/gm,'').trim()
    .match(/^grid\.load\s+(?:track|bus)=-?\d+\s+data=([\s\S]+)$/);
  if (!match || !match[1] || text.length>262144) throw Error(title('invalid'));
  const grid=JSON.parse(match[1]);
  const error=M.gridError(grid);
  if (error) throw Error(error);
  return grid;
}
/** @returns {GridBank[]} */
function banks() {
  /** @param {string} type @param {number} cell @param {number | null} [mix] @param {string} [preset] */
  const tile=(type,cell,mix,preset)=>{
    const x=M.insert({type,cell});
    if (preset) {
      const sheet=Face.sheetOf(x,M.song), entry=sheet.presets.find((/** @type {{ name: string; values: Record<string, number> }} */ p)=>p.name===preset);
      if (entry) x.p=sheet.params.map((/** @type {{ k: string; def: number }} */ q)=>entry.values[q.k]??q.def);
    }
    if (mix!=null) x.mix=mix;
    return x;
  };
  /** @param {number} from @param {number} to @param {string} [kind] @param {number} [level] @param {number} [split] @returns {LabJoin} */
  const edge=(from,to,kind='all',level=100,split=50)=>({from,to,kind,level,split});
  const space=[tile('FILTERLAB',0,100,'Thin radio'),tile('VERBLAB',1,42,'Ducked hall'),
    tile('DELAYLAB',6,100,'Wide triplet')];
  /** @param {number} level */
  const direct=level=>edge(-1,-1,'all',level);
  /** @type {[string, Insert[], LabJoin[]][]} */
  const defs=[
    ['finishing',[tile('VERBLAB',0,28,'Ducked hall'),tile('DELAYLAB',1,22,'Wide triplet')],
      [direct(88),edge(-1,0,'all',55),edge(0,1,'all',65)]],
    ['shared',space,[direct(88),edge(0,1,'all',88),edge(6,1,'all',55)]],
    ['difference',space,[direct(88),edge(0,1),edge(0,6,'removed'),edge(6,1,'all',65)]],
    ['crush',[tile('FUZZLAB',0,100,'Old converter')],
      [direct(85),edge(-1,0,'all',32)]],
    ['wide',[tile('DELAYLAB',0,100,'Wide triplet'),tile('MODLAB',1,78,'High sides')],
      [edge(-1,0,'highs',66,57),edge(0,1),direct(85)]],
    ['hall',[tile('VERBLAB',0,100,'Ducked hall')],
      [edge(-1,0,'loud',65,58),direct(92)]]
  ];
  return defs.map(([name,inserts,joins])=>({name:name==='finishing'?'Final Mix → Reverb → Delay':title(name),grid:{inserts,joins}}));
}
/** @type {ActiveSeam | null} */
let activeSeam = null;
/** @param {DawHelpers} g @param {GridAt} at @param {string} [label] */
function card(g,at,label) {
  const grid=M.gridOf(owner(M.song,at)), {inserts,joins}=grid;
  const color=at.t!=null?g.color(at.t):(at.g??-1)>=0?g.busColor(at.g??0):'#406779';
  /** @param {string} id @param {object} [args] @param {string} [merge] */
  const run=(id,args,merge)=>{
    const all={...at,...args};
    if (!W.S88C.can(id,all)) {g.say(W.S88C.whyNot(id,all));return false;}
    if (!g.act(id,all,merge)) return false;
    if (!merge) g.paint();
    return true;
  };
  const down=innerWidth<=820;
  /** @param {number} c @returns {[number, number]} */
  const point=c=>down?[Math.floor(c/5),c%5]:[c%5,Math.floor(c/5)];
  const width=down?3:5,height=down?5:3;
  /** @param {unknown} x @returns {x is Element} */
  const asEl = x => !!x && typeof x === 'object' && 'setAttribute' in x;
  /** @param {unknown} x @returns {x is HTMLElement} */
  const asHtmlEl = x => !!x && typeof x === 'object' && 'style' in x;
  /** @param {unknown} x @returns {x is HTMLButtonElement} */
  const asBtn = x => !!x && typeof x === 'object' && 'setAttribute' in x;
  /** @param {unknown} x @returns {x is HTMLInputElement} */
  const asInput = x => !!x && typeof x === 'object' && 'files' in x;
  /** @param {unknown} x @returns {x is SVGElement} */
  const asSvgEl = x => !!x && typeof x === 'object' && 'dataset' in x && 'style' in x;
  const field=h('div',{class:'lg-field'});
  /** @param {Element | null} anchor */
  function presets(anchor) {
    const id='s88.labgrids';
    /** @type {GridBank[]} */
    const saved=JSON.parse(localStorage.getItem(id)||'[]');
    /** @param {LabGrid} grid */
    const load=grid=>run('grid.load',{data:JSON.stringify(grid)});
    const file=h('input',{type:'file',accept:'.spl',onchange:async()=>{
      try { const f=asInput(file)?file.files?.[0]:null; if (f) load(decode(await f.text())); } catch {g.say(title('invalid'));}
    }});
    P.menu(anchor,[...banks().concat(saved).map(p=>({label:p.name,go:()=>load(p.grid)})),'-',
      {label:title('save'),go:()=>{
        const name=prompt(title('save'))?.trim();
        if (name) localStorage.setItem(id,JSON.stringify([...saved.filter(p=>p.name!==name),{name,grid}]));
      }},
      {label:title('share'),go:()=>{
        const url=URL.createObjectURL(new Blob([encode(grid)],{type:'text/plain'}));
        h('a',{download:'grid.spl',href:url}).click();
        setTimeout(()=>URL.revokeObjectURL(url),3000);
      }},
      {label:title('read'),go:()=>file.click()}],{label:title('presets')});
  }
  const shelf=button(title('presets'),e=>presets(asEl(e.currentTarget)?e.currentTarget:null),
    h('i',{'aria-hidden':'true'},'▦'),title('presets'));
  const dry=joins.find(j=>j.to===-1);
  const straight=button(title('dry'),e=>seam(asEl(e.currentTarget)?e.currentTarget:null,[[-1,-1]]),h('i',{'aria-hidden':'true'},'⟶'),
    title('dry')+(dry?' '+W.S88Units.percent(dry.level):''));
  straight.setAttribute('aria-pressed',String(!!dry));
  if (asBtn(straight)) straight.disabled=!inserts.some(x=>x.type!=='OFF');
  const boardId=[at.t,at.pad,at.g].join('.');
  const chainStrip=at.g===-1?finishingChain(g,{compact:true}):null;
  const root=h('div',{class:'lg-board','data-grid':boardId,style:{'--lg':color}},
    h('div',{class:'lg-head'},h('b',null,label||title('name')),straight,shelf),chainStrip,field);
  /** @param {number} c */
  const slot=c=>inserts.findIndex(x=>x && x.type!=='OFF' && x.cell===c);
  /** @param {number} c */
  const name=c=>g.fxName(inserts[slot(c)]);
  /** @param {Element | null} anchor @param {number} cell */
  function choose(anchor,cell) {
    /** @param {string} type */
    const put=type=>{P.closeMenu();run('grid.put',{type,cell});};
    const more=button(title('outside'),()=>{
      P.closeMenu();
      P.menu(anchor,[
        {label:title('design'),go:()=>{
          /** @param {{ error?: unknown; tool?: string; name: string }} p @param {number} prog */
          const item=(p,prog)=>!p.error && (!p.tool || p.tool==='MUSIC EFFECT') &&
            {label:g.nice(p.name),go:()=>run('grid.put',{type:'USER',prog,cell})};
          const own=(M.song.micro||[]).map(item);
          const factory=Object.values(W.S88App.studioPatches||{}).map(f=>({
            label:g.nice(f.name),go:()=>{
              const prog=W.S88App.effectEntry(W.S88Micro.patch(f),f.name,f.about);
              run('grid.put',{type:'USER',prog,cell});
            }
          }));
          P.menu(anchor,[...own,...factory].filter(Boolean),{label:title('design')});
        }},
        {label:title('hardware'),go:()=>put('EXT HW')},
        at.t!=null && at.pad==null && {label:title('plugin'),go:()=>{ if (at.t!=null) W.S88Plugins.openPicker(anchor,g,at.t,cell); }}
      ].filter(Boolean),{label:title('outside')});
    },icon('more',20),title('outside'));
    const labs=[...Object.keys(M.LABS),'LOOPLAB'].map(type=>{
      const b=button(g.nice(type),()=>put(type),pic(type),g.nice(type));
      if (type==='LOOPLAB') {
        const help=msg('catalog-card-room-looplab')+' '+msg('looplab-intro');
        b.setAttribute('title',help);
        b.setAttribute('aria-description',help);
      }
      b.dataset.lab=type;
      return b;
    });
    P.menu(anchor,[h('div',{class:'lg-choose'},...labs,more)],{label:title('place')})?.setAttribute('role','dialog');
  }
  /** @param {LabJoin} j @param {number} a @param {number} b */
  const ends=(j,a,b)=>j.from===a && j.to===b || j.to===a && j.from===b;
  /** @param {number} a @param {number} b */
  const link=(a,b)=>joins.find(j=>ends(j,a,b));
  /** @param {Element | null} anchor @param {[number, number][]} pairs */
  function seam(anchor,pairs) {
    const box=h('div',{class:'lg-menu'});
    let index=0;
    /** @type {HTMLElement | void} */
    let pop;
    /** @type {HTMLElement | null} */
    let shifted=null;
    const board=()=>{
      const b=root.isConnected?root:document.querySelector('[data-grid="'+boardId+'"]');
      return asHtmlEl(b)?b:null;
    };
    const restore=()=>{ if (shifted) shifted.style.translate=''; };
    function position() {
      if (!pop?.isConnected) return;
      restore();
      pop.classList.toggle('lg-sheet',down);
      pop.style.maxHeight='';
      const curPair=pairs[index];
      if (!curPair) return;
      const tiles=curPair.filter(c=>c>=0).flatMap(c=>{
        const r=board()?.querySelector('[data-cell="'+c+'"]')?.getBoundingClientRect();
        return r?[r]:[];
      });
      if (!tiles.length) return;
      const left=Math.min(...tiles.map(r=>r.left)), right=Math.max(...tiles.map(r=>r.right));
      const top=Math.min(...tiles.map(r=>r.top)), bottom=Math.max(...tiles.map(r=>r.bottom));
      const w=pop.offsetWidth;
      if (!down && (left>=w+16 || innerWidth-right>=w+16)) {
        pop.style.left=(innerWidth-right>=w+16?right+8:left-w-8)+'px';
        pop.style.top=Math.max(8,Math.min(top,innerHeight-pop.offsetHeight-8))+'px';
      } else {
        pop.classList.add('lg-sheet');
        pop.style.maxHeight=Math.max(100,innerHeight-(bottom-top)-28)+'px';
        const delta=Math.min(0,pop.getBoundingClientRect().top-bottom-10);
        if (delta) {
          shifted=board();
          if (shifted) shifted.style.translate='0 '+delta+'px';
        }
      }
    }
    const show=()=>{
      const curPair=pairs[index];
      if (!curPair) return;
      const [a,b]=curPair, input=a===-1,direct=b===-1;
      const now=M.gridOf(owner(M.song,at)).joins;
      const j=now.find(j=>ends(j,a,b));
      // Across the flow, aim a fresh branch into the existing chain.
      const reverse=!input && a%5===b%5 && now.some(j=>j.to===a);
      let from=j?.from??(reverse?b:a),to=j?.to??(reverse?a:b);
      /** @param {JoinPatch} data @param {string} [merge] */
      const change=(data,merge)=>{
        if (!run('grid.join',{from,to,kind:j?.kind||'all',...data},merge)) return;
        if (merge) return;
        if (data.kind==='none') return P.closeMenu();
        show();
        const pressed=box.querySelector('[aria-pressed=true]');
        if (asHtmlEl(pressed)) pressed.focus({preventScroll:true});
      };
      const selected=j?.kind||(input&&!direct?'all':'none');
      const choices=modes.slice(0,direct?2:input?6:8).map((kind,i)=>{
        const nothing=input && !direct && !i;
        const label=title(nothing?'nothing':kind);
        const pick=()=>change(nothing?{kind:'nothing'}:
          {kind,...(input && !j?.level?{level:100}:{})});
        const btn=button(label,pick,h('i',null,signs[i]),label);
        if(sideOf(kind)>=0) P.tint(btn,sideOf(kind));
        btn.dataset.kind=nothing?'nothing':kind;
        btn.setAttribute('aria-pressed',String(input && !direct && j?.level===0?!i:selected===kind));
        return btn;
      });
      const direction=()=>name(from)+' → '+name(to);
      const flip=()=>msg('labgrid-flip',{path:direction()});
      const way=input?null:button(flip(),()=>{
        [from,to]=[to,from];
        if (j) change({});
        else if (way) {
          way.textContent=direction();
          way.title=flip();
          way.setAttribute('aria-label',flip());
        }
      },direction());
      if (way) way.className='lg-way';
      /** @param {'level' | 'split'} k @param {string} label @param {(v: number) => string} format */
      const slider=(k,label,format)=>{
        const bar=P.range({id:'edge.'+a+'.'+b+'.'+k,label,
          min:0,max:100,value:j?.[k]??100,def:k==='level'?100:50,color,format,
          set:(/** @type {number} */ v,/** @type {string} */ m)=>change({[k]:v},m),done:g.paint});
        if(sideOf(selected)>=0) P.tint(bar,sideOf(selected));
        return bar;
      };
      const band=!!j && ['lows','highs'].includes(j.kind);
      const split=band || (!!j && ['loud','quiet'].includes(j.kind));
      /** @param {'level' | 'split'} field */
      const motion=field=>{
        if (!j) return;
        const key=field==='level'?'levels':'splits', depth=field==='level'?'levelDepth':'splitDepth';
        const label=field==='level'?msg('daw-level'):title('split');
        const id='edge.'+a+'.'+b+'.'+field;
        // Undo can remove or reverse the join while a handle has capture.
        // A pending redraw can still use the last view, but never recreate it.
        const current=()=>M.gridOf(owner(M.song,at)).joins.find(q=>q.from===from && q.to===to);
        const value=()=>current()||j;
        /** @param {JoinPatch} data @param {string} [merge] */
        const update=(data,merge)=>current()?change(data,merge):P.closeMenu();
        const steps=()=>value()[key]||[];
        const bars=h('div',{class:'lg-bars'});
        function drawSteps() {
          bars.replaceChildren(...steps().map((v,i)=>P.range({
            id:id+'.'+i,label:msg('labgrid-step',{n:i+1}),value:v,up:true,bare:true,
            min:0,max:100,step:1,color:P.part(i).color,def:value()[field],
            set:(/** @type {number} */ v,/** @type {string} */ m)=>{
              const next=steps().slice();
              next[i]=v;
              update({[key]:next},m);
            },done:g.paint
          })));
          [...bars.children].forEach((el,i)=>{if(asHtmlEl(el)) P.tint(el,i);});
          position();
        }
        const length=P.range({id:id+'.length',label:title('steps'),color,
          min:0,max:16,step:1,value:steps().length,def:0,
          set:(/** @type {number} */ n,/** @type {string} */ m)=>{
            const old=steps();
            update({[key]:Array.from({length:Math.round(n)},(_,i)=>old[i]??value()[field])},m);
            drawSteps();
          },done:g.paint});
        const rate=P.range({id:id+'.rate',label:msg('lfo-rate'),color,
          min:0,max:20,step:.01,def:1,value:j.rate??1,format:(/** @type {number} */ v)=>msg('unit-hz',{value:W.S88Units.number(v,{places:2})}),
          set:(/** @type {number} */ rate,/** @type {string} */ m)=>{update({rate},m);plot.redraw();},done:g.paint});
        const amount=P.range({id:id+'.depth',label:msg('labs-depth'),color,
          min:-100,max:100,step:1,mid:true,value:j[depth]??0,def:0,
          set:(/** @type {number} */ v,/** @type {string} */ m)=>{update({[depth]:v},m);plot.redraw();},done:g.paint});
        const plot=W.S88LfoShape.plot({
          name:title('lfo'),song:id,compact:true,bpm:()=>M.song.bpm,done:g.paint,
          lfo:()=>{
            const q=value(), hz=q.rate??1;
            return {shape:0,div:0,rate:127/12*Math.log2(Math.max(.01,hz)/.02),
              depth:hz?q[depth]??0:0};
          },
          handles:(/** @type {{ id: string }[]} */ list)=>list.filter(q=>q.id==='rate'),
          run:(/** @type {unknown} */ _,/** @type {{ value: number }} */ {value},/** @type {string} */ m)=>{
            const hz=Math.min(20,Math.round(2*2**(12*value/127))/100);
            update({rate:hz},m);
            rate.sees(hz);
          }
        });
        const back=button(title('join'),()=>{show();const el=box.querySelector('[data-motion="'+field+'"]'); if (asHtmlEl(el)) el.focus();},
          h('i',{'aria-hidden':'true'},'‹'),directionName()+' · '+label);
        back.className='lg-way';
        box.replaceChildren(back,length,bars,h('div',{class:'lab-motion'},plot.el),rate,amount);
        drawSteps();
        back.focus({preventScroll:true});
      };
      const directionName=()=>direct?title('dry'):input?title('in')+' → '+name(to):direction();
      /** @param {'level' | 'split'} field */
      const motionButton=field=>{
        const label=(field==='level'?msg('daw-level'):title('split'))+' · '+title('motion');
        const btn=button(label,()=>motion(field),label);
        btn.dataset.motion=field;
        return btn;
      };
      /** @type {(Node | false | null | undefined)[]} */
      const rows=[
        pairs.length>1 && h('div',{class:'lg-pairs'},pairs.map(([a,b],i)=>{
          const ia=inserts[slot(a)], ib=inserts[slot(b)];
          const pair=button(name(a)+' / '+name(b),()=>{index=i;show();},pic(ia?.type||''),
            i?'╱':'╲',pic(ib?.type||''));
          pair.setAttribute('aria-pressed',String(i===index));
          return pair;
        })),
        h('div',{class:'lg-choices'},choices),way,
        (j || input&&!direct) && slider('level',msg('daw-level'),v=>W.S88Units.percent(Math.round(v))),
        split && slider('split',title(band?'hz':'threshold'),v=>band?msg('unit-hz',{value:W.S88Units.number(Math.round(20*1000**(v/100)))}):W.S88Units.db(Number((v*.6-60).toFixed(1)),{places:1})),
        j && h('div',{class:'lg-motion'},motionButton('level'),split && motionButton('split'))
      ];
      box.replaceChildren(...rows.filter(/** @param {Node | false | null | undefined} x @returns {x is Node} */ x=>!!x));
      position();
    };
    show();
    pop=P.menu(anchor,[box],{label:title('join'),closed:()=>{
      if (activeSeam?.position===position) activeSeam=null;
      restore();
      window.removeEventListener('resize',position);
      window.removeEventListener('scroll',position,true);
    }});
    activeSeam={boardId,position};
    if (pop) {
      pop.setAttribute('role','dialog');
      if (down) pop.classList.add('lg-sheet');
    }
    position();
    window.addEventListener('resize',position);
    window.addEventListener('scroll',position,true);
  }
  const paths=h('div',{class:'lg-lines'});
  /** @type {Map<string, [number, number][]>} */
  const seams=new Map();
  field.append(paths);
  /** @param {[number, number]} a @param {[number, number]} b @param {number} source @param {number} [level] @param {boolean} [input] */
  const line=(a,b,source,level=100,input=false)=>{
    const [x,y]=a,[u,v]=b;
    const route=document.createElementNS('http://www.w3.org/2000/svg','svg');
    route.setAttribute('viewBox','0 0 '+width+' '+height);
    route.setAttribute('preserveAspectRatio','none');
    route.innerHTML='<line vector-effect="non-scaling-stroke" x1="'+x+'" y1="'+y+'" x2="'+u+'" y2="'+v+'"/>';
    route.dataset.source=String(source);
    route.dataset.gain=String(level/100);
    if (input) route.dataset.input='1';
    paths.append(route);
    if (input) {
      const end=h('span',{class:'lg-end',title:title('out')},down?'↓':'→');
      end.style.left=u/width*100+'%';
      end.style.top=v/height*100+'%';
      field.append(end);
    }
    return route;
  };
  /** @param {number} c @returns {[number, number]} */
  const mid=c=>{ const [px,py]=point(c); return [px+.5,py+.5]; };
  // Keep the seam visible when its button covers the entire short line.
  /** @type {Map<number, { ring: HTMLElement; gain: number }[]>} */
  const meters=new Map();
  /** @param {number} db */
  const strength=db=>Math.max(0,Math.min(1,1+db/60));
  /** @type {number[]} */
  const active=[];
  for (let cell=0;cell<15;cell++) {
    const [x,y]=point(cell), k=slot(cell);
    const tile=h('div',{class:'lg-cell',style:{'grid-area':(y+1)+' / '+(x+1)},'data-cell':cell});
    field.append(tile);
    if (k<0) {
      const empty=button(title('place')+' '+(cell+1),e=>choose(asEl(e.currentTarget)?e.currentTarget:null,cell));
      empty.className='lg-empty';
      tile.append(empty);
      continue;
    }
    const a={...at,slot:k}, item=inserts[k], host=g.fxHost(a,color);
    if (!item) continue;
    const [u,v]=mid(cell);
    tile.classList.add('occupied');
    P.tint(tile,cell);
    if (link(-1,cell) || !joins.some(j=>j.to===cell && j.from>=0 && j.kind!=='listens')) {
      const entry=link(-1,cell);
      const label=title('in')+' → '+name(cell);
      const start=button(label,e=>seam(asEl(e.currentTarget)?e.currentTarget:null,[[-1,cell]]),
        h('span',null,entry?.level===0?'○':entry && entry.kind!=='all'?
          signs[modes.indexOf(entry.kind)]:down?'↓':'⇥'));
      start.className='lg-start';
      if(entry && sideOf(entry.kind)>=0) P.tint(start,sideOf(entry.kind));
      start.dataset.k=host.id+'.input';
      tile.append(start);
    }
    if (!joins.some(j=>j.from===cell && j.kind!=='listens'))
      line([u,v],down?[u+.25,y+.94]:[x+.96,v+.24],cell,100,true);
    for (const other of active) {
      const [p,q]=point(other);
      if (Math.abs(x-p)>1 || Math.abs(y-q)>1) continue;
      const id=[(x+p+1)/2,(y+q+1)/2].join(',');
      const list=seams.get(id)||[];
      if (!seams.has(id)) seams.set(id,list);
      list.push([other,cell]);
    }
    active.push(cell);
    host.level=([inside,out])=>{
      for (const path of paths.querySelectorAll('[data-source="'+cell+'"]')) {
        if (!asSvgEl(path)) continue;
        const db=path.dataset.input?inside:out;
        path.style.opacity=String(.32+.68*strength(db)*Number(path.dataset.gain));
      }
      for (const {ring,gain} of meters.get(cell)||[])
        ring.style.setProperty('--level',String(strength(out)*gain));
    };
    let moved=false;
    const open=button(name(cell),()=>{
      if (!moved && item.ext) {
        const panel=W.S88Plugins.renderCard(g,at.t,{...item.ext,slot:k,bypass:!item.on});
        P.menu(open,[panel],{label:name(cell)})?.setAttribute('role','dialog');
      } else if (!moved && item.type==='EXT HW') g.enter('room:io');
      else if (!moved) Face.open(host);
      moved=false;
    },pic(item.type,19),h('span',null,name(cell)),Face.small(host));
    open.className='lg-open';
    const family=open.querySelector('.fs');
    if(family) for(const cls of family.className.split(' ')) if(cls.startsWith('fam-')) open.classList.add(cls);
    open.append(h('small',{'aria-hidden':'true'},String(cell+1)));
    open.dataset.k=host.id+'.open';
    open.setAttribute('aria-keyshortcuts','Alt+ArrowLeft Alt+ArrowRight Alt+ArrowUp Alt+ArrowDown Delete Backspace');
    open.title=name(cell)+' · '+title('keys');
    open.setAttribute('aria-description',title('keys'));
    open.addEventListener('contextmenu',e=>{
      e.preventDefault();
      moved=false;
      /** @type {[string, number, number][]} */
      const dirs=[['←',-1,0],['→',1,0],['↑',0,-1],['↓',0,1]];
      /** @type {('-' | { label: string; bad?: boolean; go: () => void })[]} */
      const menuItems=[
        {label:msg('fxface-open',{name:name(cell)}),go:()=>open.click()},
        {label:msg(item.on===0?'mixer-turn-on':'mixer-turn-off'),go:()=>run('insert.bypass',{slot:k})}
      ];
      if (W.S88C.can('insert.copy',{...at,slot:k}))
        menuItems.push({label:msg('kit-copy',{name:name(cell)}),go:()=>run('insert.copy',{slot:k})});
      if (W.S88C.can('insert.reset',{...at,slot:k}))
        menuItems.push({label:msg('fxface-back-to-start'),go:()=>run('insert.reset',{slot:k})});
      menuItems.push('-',
        ...dirs
          .filter(([,dx,dy])=>x+dx>=0 && x+dx<width && y+dy>=0 && y+dy<height)
          .map(([arrow,dx,dy])=>{
            const to=down?(x+dx)*5+y+dy:(y+dy)*5+x+dx;
            return {label:msg('fxface-move-key',{label:title('move'),arrow}),
              go:()=>move(to)};
          }),
        '-',
        {label:msg('fxface-remove-key',{label:msg('fxface-remove',{name:name(cell)})}),bad:true,go:()=>run('insert.remove',{slot:k})}
      );
      P.menu(open,menuItems,{label:name(cell)});
    });
    /** @param {number} to */
    const move=to=>{
      if (to===cell || !run('grid.move',{slot:k,cell:to})) return;
      if (M.gridOf(owner(M.song,at)).joins.length<joins.length) g.say(title('released'));
      requestAnimationFrame(()=>{ const el=document.querySelector('[data-grid="'+boardId+'"] [data-cell="'+to+'"] .lg-open'); if (asHtmlEl(el)) el.focus(); });
    };
    open.addEventListener('keydown',e=>{
      /** @type {Record<string, [number, number]>} */
      const deltas={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
      const delta=deltas[e.key];
      if (e.altKey && delta) {
        e.stopPropagation();e.preventDefault();
        const [u,v]=[x+delta[0],y+delta[1]];
        if (u>=0 && u<width && v>=0 && v<height) move(down?u*5+v:v*5+u);
      }
      if (e.key==='Delete' || e.key==='Backspace') {
        e.stopPropagation();e.preventDefault();run('insert.remove',{slot:k});
      }
    });
    W.S88Hold.over(open,e=>{
      if (e.button) return;
      moved=false;
      /** @param {PointerEvent} ev */
      const target=ev=>document.elementFromPoint(ev.clientX,ev.clientY)?.closest('.lg-cell');
      const clear=()=>{
        for (const el of field.querySelectorAll('.drop')) el.classList.remove('drop');
      };
      W.S88Hold.start(e,{
        move(ev){
          if (Math.hypot(ev.clientX-e.clientX,ev.clientY-e.clientY)<7 && !moved) return;
          moved=true;
          const dest=target(ev);
          for (const el of field.querySelectorAll('.lg-cell')) el.classList.toggle('drop',dest===el && el!==tile);
        },
        cancel:clear,
        end(ev){
          clear();
          const dest=target(ev);
          if (moved && asHtmlEl(dest) && field.contains(dest)) move(Number(dest.dataset.cell));
        }
      });
    });
    const power=button(msg(item.on===0?'fxface-on':'fxface-off'),()=>run('insert.bypass',{slot:k}),icon('power',15));
    power.className='lg-power';
    power.setAttribute('aria-pressed',String(item.on!==0));
    const mixVal=Math.round(item.mix??100);
    const mixTag=h('span',{class:'lg-mix','aria-hidden':'true',...(mixVal===0?{'data-dry':''}:{})},W.S88Units.percent(mixVal));
    tile.classList.toggle('off',item.on===0);
    tile.append(open,mixTag,power);
  }
  for (const j of joins) if (j.from>=0) {
    const route=line(mid(j.from),mid(j.to),j.from,j.level);
    const side=sideOf(j.kind);
    const index=side>=0?side:j.from;
    P.tint(route,index);
    route.style.strokeDasharray=P.part(index).dash;
  }
  for (const [id,pairs] of seams) {
    const [sx=0,sy=0]=id.split(',').map(Number);
    const text=pairs.map(([a,b])=>{
      const j=link(a,b);
      if (j?.kind!=='all') return signs[modes.indexOf(j?.kind||'none')];
      const [u,v]=point(j.from),[tx,ty]=point(j.to);
      return ['↖','↑','↗','←','','→','↙','↓','↘'][(ty-v+1)*3+tx-u+1];
    }).join('');
    const description=pairs.map(([a,b])=>{
      const j=link(a,b);
      return name(j?.from??a)+' → '+name(j?.to??b)+' · '+title(j?.kind||'none');
    }).join(', ');
    const b=button(description,e=>seam(asEl(e.currentTarget)?e.currentTarget:null,pairs),h('span',null,text));
    b.className='lg-seam';
    if (Number.isInteger(sx) && Number.isInteger(sy)) {
      const firstPair=pairs[0];
      b.dataset.corner=pairs.length===2?'both':(firstPair && firstPair[1]-firstPair[0]===6?'down':'up');
    }
    for (const [a,c] of pairs) {
      const j=link(a,c);
      if (!j) continue;
      b.dataset.joined='';
      if(pairs.length===1 && sideOf(j.kind)>=0) P.tint(b,sideOf(j.kind));
      const list=meters.get(j.from)||[];
      if (!meters.has(j.from)) meters.set(j.from,list);
      list.push({ring:b,gain:j.level/100});
    }
    b.style.left=sx/width*100+'%'; b.style.top=sy/height*100+'%';
    field.append(b);
  }
  if (activeSeam?.boardId===boardId) queueMicrotask(()=>activeSeam?.position());
  return {id:'lab-grid'+(at.pad??''),w:[5,6,9],tall:true,el:root};
}

/** Channel controls for the track or bus beside its effects grid.
 * @param {{
 *   g: {K(label:string,path:(string|number)[],opts:object):HTMLElement, panText:(n:number)=>string,
 *       set(path:(string|number)[],name:string):(value:number,drag:string)=>void},
 *   R: {goesTo(at:GridAt):string, sentTo(at:GridAt):number[], sendKnob(at:GridAt,k:number):HTMLElement,
 *       sendMenu(el:EventTarget|null,at:GridAt):void, outMenu(el:EventTarget|null,at:GridAt,name:string):void},
 *   button:(id:string,label:unknown,go:(e:MouseEvent)=>void,attrs:object)=>HTMLElement,
 *   tracks:{toUp(level:number):number,toLevel(up:number):number,dbText(level:number):string}
 * }} helpers
 * @param {string} id @param {string} name @param {GridAt} at @param {(number|string)[]} path
 * @param {{level?:number,vca?:number}} q @param {string} c
 */
function channel({ g, R, button: menuButton, tracks }, id, name, at, path, q, c) {
  const { K } = g, { toUp, toLevel, dbText } = tracks;
  const level = K(msg('track-volume'), [...path, 'level'], { step: 0.1, value: toUp(q.level ?? 80), def: toUp(at.g != null ? 100 : 80), color: c, format: (/** @type {number} */ up) => dbText(toLevel(up)), set: (/** @type {number} */ up, /** @type {string} */ drag) => g.set([...path, 'level'], 'VOLUME')(toLevel(up), drag) });
  const says = R.goesTo(at), vca = at.g != null && (q.vca ?? 100) !== 100;
  const sends = R.sentTo(at).map(k => R.sendKnob(at, k));
  const more = menuButton('send+' + id, [icon('plus', 14), msg('mixer-add-send')], e => R.sendMenu(e.currentTarget, at), { 'aria-haspopup': 'menu', class: 'pl-b pl-q dvsend' });
  return { id: 'channel' + id, name: msg('surface-channel'), actsW: 90, most: 4, acts: [menuButton('out', says, e => R.outMenu(e.currentTarget, at, name), { 'aria-haspopup': 'menu', 'aria-label': msg('mixer-out-of', { name, to: says }), title: msg('mixer-goes-to-short', { to: says }) })],
    sections: [{ list: [level, K(msg('track-pan'), [...path, 'pan'], { min: -100, max: 100, def: 0, mid: true, shape: 'dial', color: c, format: g.panText }), ...sends,
      vca && K(msg('mixing-vca'), [...path, 'vca'], { max: 200, def: 100, color: c }), more].filter(Boolean) }] };
}

/** @typedef {{ owner: Track | Bus | SongMix | undefined, fixed: unknown[] }} EffectsSnapshot */
/** @param {EffectsSnapshot | null | undefined} a @param {EffectsSnapshot} b */
function effectsSame(a, b) {
  if (!a || !b || a.fixed.some((v, i) => v !== b.fixed[i])) return false;
  if (a.owner === b.owner) return true;
  if (!a.owner || !b.owner) return false;
  const keys = new Set([...Object.keys(a.owner), ...Object.keys(b.owner)]);
  for (const k of keys) if (k !== 'joins' && k !== 'inserts' && Reflect.get(a.owner, k) !== Reflect.get(b.owner, k)) return false;
  const shape = (/** @type {LabJoin[] | undefined} */ list) => (list || []).map(j => [j.from, j.to, j.kind, j.level].join(':')).join('|');
  if (shape(a.owner.joins) !== shape(b.owner.joins)) return false;
  return a.owner.inserts === b.owner.inserts || JSON.stringify(a.owner.inserts) === JSON.stringify(b.owner.inserts);
}

/** Keep an open effects grid mounted through unrelated edits.
 * @param {HTMLElement & {_fxSnap?:EffectsSnapshot|null}} box
 * @param {{bus?:string|null,t:number,pad:number,open:Set<string>}} U */
function reuse(box, U) {
  const s = M.song, owner = !U.bus ? s.tracks[U.t] : U.bus === 'master' ? s.mix : s.buses?.[Number(U.bus.slice(3))];
  const snap = { owner, fixed: [U.bus || '', U.t, owner?.mode === 3 ? U.pad : -1, s.master, s.buses, s.micro,
    box.clientWidth, box.clientHeight, innerWidth <= 820, [...U.open].sort().join(), W.S88L10n.lang?.()] };
  if (box.querySelector('.lg-board') && effectsSame(box._fxSnap, snap)) return true;
  box._fxSnap = snap;
  return false;
}

/** Inject 6px-grid styles for the Final Mix -> Reverb -> Delay chain strip once. */
function ensureChainStyles() {
  if (typeof document==='undefined' || !document.head || document.getElementById('s88-finishing-chain-css')) return;
  document.head.append(h('style',{id:'s88-finishing-chain-css'},`
.lg-chain { container-type:inline-size; display:flex; flex-direction:column; gap:6px; padding:6px 12px; margin:0 0 6px; border-radius:6px; background:#fff; box-shadow:inset 0 0 0 1px #ccd5da }
.lg-chain-head { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:6px; min-height:45px }
.lg-chain-head b { font-size:14px; font-weight:700; color:#224355 }
.lg-chain-flow { display:grid; grid-template-columns:minmax(0,1fr) auto minmax(0,1.2fr) auto minmax(0,1.2fr); align-items:stretch; gap:6px }
.lg-stage { display:flex; flex-direction:column; justify-content:center; gap:3px; min-width:0; padding:6px; border-radius:6px; background:#f2f5f7; border:1px solid #d5dde2 }
.lg-stage.on { background:color-mix(in srgb,var(--stage-c,#22875a) 8%,#fff); border-color:color-mix(in srgb,var(--stage-c,#22875a) 40%,#d5dde2) }
.lg-stage.off { opacity:.68 }
.lg-stage-top { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:6px; min-height:45px }
.lg-stage-name { font-size:14px; font-weight:700; color:#1c1e21; overflow:hidden; text-overflow:ellipsis; white-space:nowrap }
.lg-stage-sub { font-size:14px; color:var(--pl-soft); font-variant-numeric:tabular-nums }
.lg-stage .rg { height:45px; min-height:45px; font-size:14px }
.lg-arrow { display:grid; place-items:center; font-size:14px; font-weight:700; color:#607381; padding:0 3px }
.lg-arrow.on { color:#00674e }
.lg-stage button,.pl .lg-chain-btn { min-width:45px; min-height:45px }
.pl .lg-chain-btn { min-height:45px; padding:0 6px !important; border-radius:6px; font-size:14px; font-weight:600; background:#254f62; color:#fff }
.pl .lg-chain-btn.soft { background:#e4eaee; color:#224355 }
.pl .lg-stage-pw { min-width:45px; min-height:45px; padding:0 !important; border-radius:6px; display:grid; place-items:center; color:#607381 }
.pl .lg-stage-pw[aria-pressed=true] { color:#00674e; background:#dcf3e5 }
@container (max-width:600px) {
  .lg-chain-flow { grid-template-columns:minmax(0,1fr) }
  .lg-arrow { transform:rotate(90deg); min-height:18px }
}
`));
}

/** Build or repair the serial Final Mix -> Reverb (VERBLAB) -> Delay (DELAYLAB) finishing chain on S.mix.inserts.
 * @param {DawHelpers} g */
function ensureMasterChain(g) {
  const s=M.song, grid=M.gridOf(s.mix);
  const nextInserts=grid.inserts.map(x=>({...x}));
  const inserts=nextInserts.filter(x=>x.type!=='OFF');
  let verb=inserts.find(x=>x.type==='VERBLAB');
  let delay=inserts.find(x=>x.type==='DELAYLAB');
  const origVerbCell=verb?verb.cell:-2;
  const origDelayCell=delay?delay.cell:-2;
  const others=inserts.filter(x=>x!==verb && x!==delay);
  if (others.length > 13) {
    g.say('Make room for Reverb and Delay first.');
    return false;
  }
  // Loading a grid strips rack links and cannot retarget automation on moved cells.
  if (inserts.some(x=>x.rack != null) || (s.automation || []).some(l=>l.target.module==='master' && l.target.param.startsWith('grid:'))) {
    g.say('Route these effects by hand to keep rack links and automation.');
    return false;
  }
  if (!verb) {
    verb=M.insert({type:'VERBLAB',cell:0});
    verb.mix=28;
  } else {
    verb.cell=0;
    verb.on=1;
  }
  if (!delay) {
    delay=M.insert({type:'DELAYLAB',cell:1});
    delay.mix=22;
  } else {
    delay.cell=1;
    delay.on=1;
  }
  // Pre-register existing cells outside {0, 1} before relocating displaced items so they cannot collide.
  const used=new Set([0,1]);
  const kept=new Set();
  /** @type {Map<number, number>} */
  const relocated=new Map();
  for (const x of others) {
    if (x.cell>=2 && x.cell<15 && !used.has(x.cell)) {
      used.add(x.cell);
      kept.add(x);
    }
  }
  for (const x of others) {
    if (kept.has(x)) continue;
    const oldCell=x.cell;
    let free=2;
    while (used.has(free) && free<15) free++;
    if (free<15) {
      if (!relocated.has(oldCell)) relocated.set(oldCell,free);
      x.cell=free;
      used.add(free);
    }
  }
  // Slot numbers are also used by automation. Only reuse empty slots.
  for (const x of [verb,delay]) if (!nextInserts.includes(x)) {
    const free=nextInserts.findIndex(i=>!i || i.type==='OFF');
    nextInserts[free<0?nextInserts.length:free]=x;
  }
  const validCells=new Set(nextInserts.map(x=>x.cell));
  const isAdjacent=(/** @type {number} */ a, /** @type {number} */ b)=>
    Math.abs((a%5)-(b%5))<=1 && Math.abs(Math.floor(a/5)-Math.floor(b/5))<=1;
  const pairKey=(/** @type {number} */ a, /** @type {number} */ b)=>
    a<0 ? 'in:'+b : (Math.min(a,b)*16+Math.max(a,b));
  /** @type {LabJoin[]} */
  const nextJoins=[
    {from:-1,to:0,kind:'all',level:100,split:50},
    {from:0,to:1,kind:'all',level:100,split:50},
  ];
  const seenPairs=new Set([pairKey(-1,0),pairKey(0,1)]);
  /** @param {LabJoin} cand */
  const tryAddJoin=cand=>{
    const key=pairKey(cand.from,cand.to);
    if (seenPairs.has(key)) return false;
    if (M.gridError({inserts:nextInserts,joins:[...nextJoins,cand]})) return false;
    nextJoins.push(cand);
    seenPairs.add(key);
    return true;
  };
  const mapCell=(/** @type {number} */ c)=>{
    if (c<0 || c===origVerbCell || c===origDelayCell) return null;
    const moved=relocated.get(c);
    return moved===undefined ? c : moved;
  };
  for (const j of grid.joins) {
    if (!j || j.kind==='none' || j.from<0 || j.to<0) continue;
    const nf=mapCell(j.from), nt=mapCell(j.to);
    if (nf===null || nt===null || nf===nt || nf<2 || nt<2) continue;
    if (!validCells.has(nf) || !validCells.has(nt) || !isAdjacent(nf,nt)) continue;
    tryAddJoin({...j,from:nf,to:nt});
  }
  const hasIncoming=new Set(nextJoins.filter(j=>j.to>=2).map(j=>j.to));
  const otherRoots=others.filter(x=>x.cell>=2 && !hasIncoming.has(x.cell)).map(x=>x.cell);
  for (const root of otherRoots) {
    if (isAdjacent(1,root) && tryAddJoin({from:1,to:root,kind:'all',level:100,split:50})) continue;
    tryAddJoin({from:-1,to:root,kind:'all',level:100,split:50});
  }
  const nextGrid={inserts:nextInserts,joins:nextJoins};
  if (M.gridError(nextGrid)) return false;
  if (!W.S88C.can('grid.load',{g:-1,data:nextGrid})) {
    g.say(W.S88C.whyNot('grid.load',{g:-1,data:nextGrid}));
    return false;
  }
  if (!g.act('grid.load',{g:-1,data:JSON.stringify(nextGrid)},'masterchain+'+performance.now())) return false;
  g.paint();
  return true;
}

/** Visual, interactive Final Mix -> Reverb -> Delay serial finishing strip on S.mix.inserts.
 * @param {DawHelpers} g @param {{ compact?: boolean }} [opts] */
function finishingChain(g, opts={}) {
  ensureChainStyles();
  const s=M.song, grid=M.gridOf(s.mix);
  const {inserts,joins}=grid;
  const verbSlot=inserts.findIndex(x=>x && x.type==='VERBLAB');
  const delaySlot=inserts.findIndex(x=>x && x.type==='DELAYLAB');
  const verb=verbSlot>=0?inserts[verbSlot]:null;
  const delay=delaySlot>=0?inserts[delaySlot]:null;
  const vCell=verb?.cell, dCell=delay?.cell;
  const hasSerial=verb && delay && joins.some(j=>j.from===vCell && j.to===dCell && j.kind!=='none')
    && !joins.some(j=>j.from===dCell && j.to===vCell);
  const verbReady=!!verb && verb.on!==0;
  const delayReady=!!delay && delay.on!==0;

  const masterRange=P.range({
    id:'mxchain.master',
    song:'master',
    label:msg('daw-master'),
    value:s.master??85,
    def:85,
    min:0,
    max:100,
    step:1,
    color:'#22875a',
    format:(/** @type {number} */ v)=>Math.round(v)+'%',
    set:(/** @type {number} */ v,/** @type {string | undefined} */ m)=>g.act('song.master',{value:Math.round(v)},m),
    done:g.paint,
  });

  /** @param {'VERBLAB' | 'DELAYLAB'} type @param {Insert | null} item @param {number} slot @param {string} stageName @param {string} stageColor */
  const fxStage=(type,item,slot,stageName,stageColor)=>{
    if (!item) {
      return h('div',{class:'lg-stage',style:{'--stage-c':stageColor}},
        h('div',{class:'lg-stage-top'},h('span',{class:'lg-stage-name'},stageName)),
        button('Add '+stageName,()=>{
          if (type==='VERBLAB') {
            const cell=Array.from({length:15},(_,i)=>i).find(i=>!inserts.some(x=>x && x.type!=='OFF' && x.cell===i));
            if (cell==null) return g.say('The grid holds 15 effects.');
            if (g.act('grid.put',{g:-1,cell,type:'VERBLAB'})) g.paint();
          } else {
            ensureMasterChain(g);
          }
        },'+ '+stageName));
    }
    const active=item.on!==0, host=g.fxHost({g:-1,slot},stageColor);
    const pw=button(msg(active?'mixer-turn-off':'mixer-turn-on'),()=>{
      if (g.act('insert.bypass',{g:-1,slot})) g.paint();
    },icon('power',13));
    pw.className='lg-stage-pw';
    pw.dataset.k='mxmaster.chain.'+type.toLowerCase()+'.on';
    pw.setAttribute('aria-pressed',String(active));
    const openBtn=button('Open '+stageName,()=>Face.open(host),'Edit');
    openBtn.className='lg-chain-btn soft';
    openBtn.dataset.k='mxmaster.chain.'+type.toLowerCase()+'.open';
    const mixBar=P.range({
      id:'mxchain.'+type.toLowerCase(),
      song:`mix.inserts.${slot}.mix`,
      label:'Mix',
      value:item.mix??100,
      def:type==='VERBLAB'?28:22,
      min:0,
      max:100,
      step:1,
      color:stageColor,
      format:(/** @type {number} */ v)=>Math.round(v)+'%',
      set:(/** @type {number} */ v,/** @type {string | undefined} */ m)=>g.act('insert.mix',{g:-1,slot,value:Math.round(v)},m),
      done:g.paint,
    });
    return h('div',{class:'lg-stage '+(active?'on':'off'),style:{'--stage-c':stageColor}},
      h('div',{class:'lg-stage-top'},h('span',{class:'lg-stage-name'},stageName),pw,openBtn),
      mixBar);
  };

  const setupBtn=!hasSerial?button('Route Main Mix -> Reverb -> Delay',()=>ensureMasterChain(g),'Enable Reverb → Delay'):null;
  if (setupBtn) {
    setupBtn.className='lg-chain-btn';
    setupBtn.dataset.k='mx.chain.enable';
  }
  const head=h('div',{class:'lg-chain-head'},
    h('b',null,'Final Mix Chain · Main Mix → Reverb → Delay'),
    setupBtn || h('span',{class:'lg-stage-sub'},verbReady && delayReady?'Active in series':'Serial chain ready'));

  const mainStage=h('div',{class:'lg-stage on',style:{'--stage-c':'#22875a'}},
    h('div',{class:'lg-stage-top'},h('span',{class:'lg-stage-name'},msg('daw-master')),h('span',{class:'lg-stage-sub'},'Out')),
    masterRange);

  return h('div',{class:'lg-chain'+(opts.compact?' compact':''),'data-k':'mx.finishing'},
    head,
    h('div',{class:'lg-chain-flow'},
      mainStage,
      h('span',{class:'lg-arrow'+(verbReady?' on':''),'aria-hidden':'true'},'→'),
      fxStage('VERBLAB',verb,verbSlot,'Reverb','#7d4cc2'),
      h('span',{class:'lg-arrow'+(hasSerial && verbReady && delayReady?' on':''),'aria-hidden':'true'},'→'),
      fxStage('DELAYLAB',delay,delaySlot,'Delay','#0f8193')));
}

W.S88DawEffects = { channel, reuse, open, heardOn, make, card, finishingChain, ensureMasterChain, encode, decode, banks };

})();
