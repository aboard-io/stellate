// MACHINE BUILDER card and plain view (ui/machine-builder.js): the part in hand by its settings, what it strikes, whose
// instrument it plays, its steps; the machine's own settings; and all of it as controls without a picture.
// Defines window.S88MachineCard: a function of the page (g), returning { part(p), machine(), plain(into), steps(now) }.
(function (/** @type {any} */ root) {
'use strict';
const GROUPS = [
  ['builder-movement', ['drive.weight', 'drive.fly', 'drive.error']],
  ['builder-comb', ['comb.gap', 'comb.stiff', 'comb.held', 'felt']],
  ['builder-group-sound', ['board', 'level']],
];
/** @type {Record<string, string>} */
const KIND_NAME = {
  first: 'builder-kind-first', gear: 'builder-kind-gear', cross: 'builder-kind-cross', adder: 'builder-kind-adder',
  box: 'builder-kind-box', hammer: 'builder-kind-hammer', chain: 'builder-kind-chain', oval: 'builder-kind-oval',
  clutch: 'builder-kind-clutch', rod: 'builder-kind-rod', bellows: 'builder-kind-bellows',
};
/** @type {Record<string, string>} */
const SOUND_NAME = {
  bell: 'builder-sound-bell', block: 'builder-sound-block', skin: 'builder-sound-skin', snare: 'builder-sound-snare',
  tom: 'builder-sound-tom', hat: 'builder-sound-hat', openhat: 'builder-sound-openhat', crash: 'builder-sound-crash',
  ride: 'builder-sound-ride', cowbell: 'builder-sound-cowbell', tambourine: 'builder-sound-tambourine',
};
root.S88MachineCard = (/** @type {any} */ g) => {
  const { S88: M, S88C: K, S88Plain: P, S88MachineBuilder: F, S88MachineArt: Art, S88LabStore: Store } = root, { h } = P, msg = root.S88L10n.t;
  const nameOf = (/** @type {any} */ p) => KIND_NAME[p.kind] ? msg(KIND_NAME[p.kind]) : p.kind, find = (/** @type {number} */ id) => F.find(g.state, id);

  const get = (/** @type {string} */ key) => { const x = F.setting(g.state, key); return x ? x.path.reduce((/** @type {any} */ o, /** @type {any} */ k) => o[k], g.state) : null; };
  function put(/** @type {string} */ key, /** @type {any} */ v) {
    const x = F.setting(g.state, key); if (!x) return;
    if (!x.names) v = Math.round(v / x.step) * x.step;
    if (/^g\d+\./.test(key)) return g.act('set', { control: key, value: v });
    const n = Store.kept(x, v); let o = g.state; for (const k of x.path.slice(0, -1)) o = o[k];
    o[x.path.at(-1)] = typeof n === 'number' ? +n.toFixed(4) : n; g.push();
  }
  const button = (/** @type {string} */ label, /** @type {string | null} */ sign, /** @type {(at: any) => void} */ go, /** @type {any} */ o = {}) => h('button', {
    type: 'button', class: 'pl-b ' + (o.cls || ''), title: o.tip || (o.bare ? label : null), 'aria-label': o.bare ? label : null, 'aria-pressed': o.on == null ? null : String(!!o.on),
    'aria-haspopup': o.menu ? 'menu' : null, disabled: o.off, 'data-k': o.k, onclick: (/** @type {any} */ ev) => go(ev.currentTarget),
  }, sign && P.icon(sign, 18), !o.bare && h('span', null, label));
  function range(/** @type {string} */ key) {
    const x = F.setting(g.state, key);
    if (x.int && x.lo === 0 && x.hi === 1) return button(x.name, null, () => { put(key, get(key) ? 0 : 1); g.done(); }, { on: get(key), tip: x.about, k: key });
    const curve = x.log && { to: (/** @type {number} */ f) => x.lo * (x.hi / x.lo) ** f, from: (/** @type {number} */ v) => Math.log(v / x.lo) / Math.log(x.hi / x.lo) };
    return P.range({ id: key, label: x.name, about: x.about, value: get(key), min: x.lo, max: x.hi, step: x.step, def: x.def, format: x.show, curve: curve || null, set: (/** @type {number} */ v) => put(key, v), done: g.done });
  }
  const rows = (/** @type {string[]} */ keys) => h('div', { class: 'rg-pile slim' }, keys.map(range));
  const lock = () => P.choice(F.SET.lock.name, F.LOCKS.map((/** @type {string} */ k) => [k, F.lockName(k)]), g.state.lock, (/** @type {string} */ v) => { put('lock', v); g.done(); });

  const up = () => { try { const w = root.parent !== root && root.parent; return (w && w.S88Rooms && w.S88Rooms.page) || null; } catch { return null; } };
  const trackName = (/** @type {number} */ t) => { const u = up(), tr = M.song.tracks[t]; return tr ? (u ? u.g.nice(tr.name) : tr.name) : ''; };
  function whose(/** @type {number} */ t) {
    const u = up(), w = root.parent, tr = M.song.tracks[t]; if (!tr) return null;
    const sign = u && w.S88SynthIcons ? document.importNode(w.S88Plain.icon(w.S88SynthIcons.of(tr).id, 18), true) : null;
    return { sign, name: trackName(t), c: u ? u.g.color(t) : '' };
  }
  const there = (/** @type {any} */ u, /** @type {(q: any) => void} */ go) => { u.leave(); go(u.g); };
  const sounds = (/** @type {number} */ t) => { const u = up(); u.g.toSounds(t); if (g.track() != null) u.leave(); };
  function newTrack(/** @type {any} */ p) {
    const n = M.song.tracks.length, D = root.S88Doc, mark = D.mark(), one = D.provisional();
    const ok = K.exec('track.add', { mode: 0 }) !== false && M.song.tracks.length > n && g.does('plays', { part: p.id, track: n }) !== false;
    if (!ok) { one.cancel(); return; }
    D.gather(mark, msg('builder-new-sound')); one.keep();
    if (up()) sounds(n);
  }
  function plays(/** @type {any} */ p) {
    if (g.rack) return null;
    const mine = g.track(), has = p.voice != null && M.song.tracks[p.voice], own = msg('builder-own-sound');
    const list = (/** @type {any} */ at) => P.menu(at, [
      { label: own, on: !has, go: () => g.does('plays', { part: p.id }) }, up() && { label: msg('builder-new-sound'), go: () => newTrack(p) }, '-',
      ...M.song.tracks.map((/** @type {any} */ _, /** @type {number} */ t) => t !== mine && { label: trackName(t), on: p.voice === t, go: () => g.does('plays', { part: p.id, track: t }) }).filter(Boolean),
    ].filter(Boolean), { label: msg('builder-do-plays') });
    return h('div', { class: 'fh-plays' }, h('span', null, msg('builder-do-plays')), button(has ? trackName(p.voice) : own, 'down', list, { menu: true, k: 'plays', tip: msg('builder-do-plays-tip') }),
      has && up() && button(msg('builder-other-sound'), null, () => sounds(p.voice), { k: 'other' }));
  }

  function notes() {
    let t = g.track(); const u = up(); if (!u) return;
    if (t == null) { t = M.song.tracks.length; if (g.does('keep') === false || M.song.tracks.length === t) return; }
    const k = M.song.sections.findIndex((/** @type {any} */ _, /** @type {number} */ j) => u.g.patAt(j, t) === 0);
    if (k >= 0) u.g.openPlace('t' + t + '.p' + k); else there(u, q => q.TR.openAt('notes', t));
  }
  /** @type {any} */ let row = null;
  function stepRow(/** @type {number} */ id) {
    let at = 0; const p = () => find(id), note = (/** @type {number} */ i) => p().notes.find((/** @type {any} */ n) => n.s === i) || null, set = (/** @type {number} */ i, /** @type {any} */ more) => g.act('step', { part: id, step: i, ...more });
    const done = (/** @type {any} */ f) => (/** @type {any[]} */ ...a) => { f(...a); g.settle(); };
    row = root.S88StepRow.make({
      size: () => p().len, many: F.LONGEST, short: true, scrolls: true, note, at: () => at, go: (/** @type {number} */ i) => { at = i; }, key: () => JSON.stringify([p().len, p().notes]),
      label: () => msg('builder-steps-of', { part: nameOf(p()) }), says: (/** @type {number} */ i, /** @type {any} */ x) => msg('builder-step-n', { n: i + 1 }) + ', ' + (x ? Math.round(x.v / 1.27) + '%' : msg('builder-step-off')),
      now: () => g.stepOf(id), begin: () => g.done, press: done((/** @type {number} */ i) => set(i, { v: note(i) ? 0 : 95 })), put: done((/** @type {number} */ i, /** @type {boolean} */ on) => set(i, { v: on ? 95 : 0 })),
      level: done((/** @type {number} */ i, /** @type {number} */ v) => set(i, { v })), ...(p().kind === 'bellows' ? { long: done((/** @type {number} */ i, /** @type {number} */ l) => set(i, { l: Math.min(l, p().len - i) })) } : {}),
    });
    row.id = id; root.requestAnimationFrame(() => row && find(row.id) && row.paint(true));
    return h('div', { class: 'fh-steps' + (p().len > 32 ? ' many' : '') }, row.el);
  }
  const bodies = (/** @type {any} */ p) => h('div', { class: 'fh-bodies', role: 'group', 'aria-label': msg('builder-do-sound') }, Object.keys(F.SOUNDS).map(k => {
    const c = h('canvas', { 'aria-hidden': 'true' }), name = SOUND_NAME[k] ? msg(SOUND_NAME[k]) : k; Art.body(c, k, 42, Math.min(3, root.devicePixelRatio || 1));
    return h('button', { type: 'button', 'data-k': 'body-' + k, 'aria-pressed': String(p.what === k), onclick: () => g.does('sound', { part: p.id, value: k }) }, c, h('span', null, name));
  }));

  function joins(/** @type {any} */ _p) {
    if (g.rack || !up()) return null; const t = g.track();
    if (t == null) return h('div', { class: 'fh-join' }, h('p', null, msg('builder-rod-track')), button(msg('builder-do-keep'), 'plus', () => { if (g.does('keep') !== false) g.say(msg('builder-kept')); }, { k: 'rod-keep' }));
    const go = () => { const q = up().g; q.openPlace('t' + t + '.sound'); q.movers.point(30, msg('builder-rod-hint')); };
    return h('div', { class: 'fh-join' }, h('p', null, msg('builder-rod-hint')), button(msg('builder-rod-to'), 'link', go, { k: 'rod-to' }));
  }

  const ownKeys = (/** @type {any} */ p) => F.own(p).map((/** @type {any[]} */ x) => 'g' + p.id + '.' + x[0]).filter((/** @type {string} */ k) => !(p.kind === 'box' && k.endsWith('.len') && !g.rack));
  const shut = () => button(msg('builder-close'), 'close', () => g.choose(null), { bare: true, k: 'shut', cls: 'fh-shut' });
  const fold = () => button(msg(g.folded ? 'builder-unfold' : 'builder-fold'), g.folded ? 'up' : 'down', g.fold, { bare: true, k: 'fold', cls: 'fh-shut fh-fold' });
  const part = (/** @type {any} */ p) => {
    row = null;
    return [h('div', { class: 'fh-head' }, h('div', null, h('h3', null, nameOf(p)), h('p', { class: 'fh-comes' }, g.comes(p))), fold(), shut()),
      (p.kind === 'hammer' || p.kind === 'bellows') && stepRow(p.id), p.kind === 'hammer' && bodies(p),
      p.kind === 'box' && !g.rack && up() && button(msg('builder-edit-notes'), 'notes', notes, { k: 'notes', cls: 'fh-main' }),
      p.kind === 'box' && !g.rack && up() && g.track() == null && h('p', { class: 'fh-comes' }, msg('builder-edit-notes-track')),
      F.writes(p) && plays(p), p.kind === 'rod' && joins(p), rows(ownKeys(p)),
      h('div', { class: 'fh-foot' }, F.writes(p) && button(msg('builder-do-bare'), null, () => g.does('bare', { part: p.id }), { k: 'bare', tip: msg('builder-do-bare-tip') }), button(msg('builder-do-take'), 'bin', g.takeOut, { k: 'take' })),
    ].filter(Boolean);
  };
  const machine = () => [h('div', { class: 'fh-head' }, h('h3', null, msg('builder-settings')), fold(), shut()), ...GROUPS.map(([name, keys]) => h('section', { 'aria-label': msg(name) }, h('h4', null, msg(name)), rows(/** @type {string[]} */ (keys)))),
    !g.rack && button(msg('builder-plain'), 'rows', g.turnPlain, { k: 'plain', on: false })].filter(Boolean);

  const field = (/** @type {string} */ text, /** @type {any} */ e) => h('label', null, text, e);
  function number(/** @type {string} */ k, /** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi, /** @type {(n: number) => void} */ go) {
    return h('input', { class: 'pl-in', type: 'number', 'data-k': k, value: v, min: lo, max: hi, step: 1, onchange: (/** @type {any} */ ev) => { const n = parseFloat(ev.target.value); ev.target.blur(); if (isFinite(n)) go(Math.max(lo, Math.min(hi, n))); g.again(); } });
  }
  const label = (/** @type {number} */ id) => (id === 1 ? msg('builder-kind-first') : nameOf(find(id)) + ' ' + (g.state.parts.findIndex((/** @type {any} */ q) => q.id === id) + 1));
  function listed(/** @type {any} */ p) {
    const change = (/** @type {number} */ i, /** @type {any} */ more) => g.does('notes', { part: p.id, value: p.notes.map((/** @type {any} */ n, /** @type {number} */ k) => (k === i ? { ...n, ...more } : n)).filter(Boolean), len: p.len });
    const add = () => { const taken = new Set(p.notes.map((/** @type {any} */ n) => n.s)); let s = 0; while (taken.has(s) && s < p.len - 1) ++s; g.does('notes', { part: p.id, value: [...p.notes, { s, l: p.kind === 'bellows' ? 4 : 1, v: 90, ...(p.kind === 'box' ? { n: p.notes.at(-1)?.n ?? 60 } : {}) }], len: p.len }); };
    return [h('ul', { class: 'fh-notes' }, p.notes.map((/** @type {any} */ n, /** @type {number} */ i) => {
      const k = p.id + '.' + i;
      return h('li', null, field(msg('builder-step'), number('at' + k, n.s + 1, 1, p.len, s => change(i, { s: Math.round(s) - 1 }))),
        p.kind === 'box' && field(msg('builder-note'), h('select', { class: 'pl-pick', 'data-k': 'key' + k, onchange: (/** @type {any} */ ev) => { change(i, { n: +ev.target.value }); g.again(); } }, Array.from({ length: F.TONGUES }, (_, q) => p.low + q).concat(n.n < p.low || n.n >= p.low + F.TONGUES ? [n.n] : []).map(q => h('option', { value: q, selected: q === n.n }, F.noteName(q))))),
        field(msg('builder-hard'), number('hard' + k, n.v, 1, 127, v => change(i, { v: Math.round(v) }))),
        p.kind === 'bellows' && field(msg('builder-long'), number('long' + k, n.l, 1, p.len, l => change(i, { l: Math.round(l) }))),
        button(msg('builder-pull-out'), 'bin', () => { g.does('notes', { part: p.id, value: p.notes.filter((/** @type {any} */ _, /** @type {number} */ q) => q !== i), len: p.len }); g.again(); }, { bare: true, k: 'out' + k }));
    })), button(msg('builder-put-in'), 'plus', () => { add(); g.again(); }, { k: 'add' + p.id })];
  }
  const plain = (/** @type {any} */ into) => {
    const V = g.plate();
    into.replaceChildren(...GROUPS.map(([name, keys]) => h('section', { 'aria-label': msg(name) }, h('h3', null, msg(name)), rows(/** @type {string[]} */ (keys)))), ...(g.rack ? [h('section', { 'aria-label': F.SET.lock.name }, h('h3', null, F.SET.lock.name), lock())] : []),
      ...g.state.parts.map((/** @type {any} */ p) => {
        const by = p.on ?? p.by; return h('section', { 'aria-label': label(p.id) }, h('h3', null, label(p.id)), h('p', null, (by != null ? msg(p.on != null ? 'builder-stands-on' : 'builder-turned-by', { part: label(by) }) + ' ' : '') + g.comes(p, V)),
          p.kind === 'hammer' && h('select', { class: 'pl-pick', 'data-k': 'what' + p.id, 'aria-label': msg('builder-do-sound'), onchange: (/** @type {any} */ ev) => { g.does('sound', { part: p.id, value: ev.target.value }); g.again(); } }, Object.keys(F.SOUNDS).map(k => h('option', { value: k, selected: p.what === k }, SOUND_NAME[k] ? msg(SOUND_NAME[k]) : k))),
          rows(F.own(p).map((/** @type {any[]} */ x) => 'g' + p.id + '.' + x[0])), F.writes(p) && plays(p), F.writes(p) && listed(p), h('div', { class: 'fh-foot' }, button(msg('builder-do-take'), 'bin', () => { g.does('take', { part: p.id }); g.again(); }, { k: 'take' + p.id })));
      }),
      h('section', { 'aria-label': msg('builder-tray') }, h('h3', null, msg('builder-tray')), h('div', { class: 'fh-kinds' }, F.KINDS.map((/** @type {string} */ k) => button(KIND_NAME[k] ? msg(KIND_NAME[k]) : k, 'plus', () => g.dropIn(k), { k: 'new-' + k })))));
  };
  return { whose, part, machine, plain, lock, button, put, get, notes, up, nameOf, steps: () => { if (row && row.el.isConnected && find(row.id)) row.paint(); }, shown: (/** @type {string} */ key) => { const x = F.setting(g.state, key); return x.name + ': ' + x.show(get(key)); } };
};
})(window);
