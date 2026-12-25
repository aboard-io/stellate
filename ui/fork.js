// The Fork's room (docs/FORK.md), at #lab:fork/in. A sound, and the same sound again that is slid over it. How much the two
// rub is the steam on the window. The song is changed only by the commands of ui/os/app/fork.js, when it is asked for.
(function (root) {
'use strict';
const msg = root.S88L10n.t;
const RATE = 48000, TOP = 1300, TURN = 1600; // (cents of the whole slide, ms of a chord held in turn)

// ---------------------------------------------------------------- one worker plays and listens to any sound
let worker = null, jobs = 0;
const waiting = new Map();
function start() {
  const { S88L10n } = root;
  worker = new Worker('alike-worker.js');
  worker.onmessage = ({ data }) => {
    const [ok, no] = waiting.get(data.id) || [];
    waiting.delete(data.id);
    if (data.error) no?.(new Error(data.error)); else ok?.(data.heard);
  };
  worker.onerror = e => {
    for (const [, no] of waiting.values()) no(new Error(e.message || S88L10n.t('alike-not-measured')));
    shut();
  };
}
function shut() { worker?.terminate(); worker = null; waiting.clear(); }
async function ask(job, move = []) {
  const { S88: M, S88Web } = root, cards = Object.keys(M.cardBytes || {}).sort().join();
  const send = job.song && (!worker || worker.given !== cards), roms = send ? await S88Web.exportRoms() : null;
  if (!worker) start();
  if (send) worker.given = cards;
  const id = ++jobs;
  return new Promise((ok, no) => {
    waiting.set(id, [ok, no]);
    worker.postMessage({ ...job, id, fork: 1, ...(roms ? { roms } : {}) }, move);
  });
}

let page;
function stop() {
  if (!page) return;
  const old = page;
  page = null;
  old.dispose();
  root.S88Plain.closeMenu();
}

function mount(el, host) {
  if (page && el.contains(page.box)) return;
  stop();
  const { S88: M, S88App: A, S88C: C, S88Plain: P, S88ForkEar: Ear, S88ForkArt: art, S88Audition: Au, S88Takes: Takes } = root;
  const { h } = P, F = A.fork, sound = root.S88ForkSound.mixer(), clone = x => JSON.parse(JSON.stringify(x));
  const calm = root.matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const write = (node, text) => { if (node.textContent !== text) node.textContent = text; };

  // -------------------------------------------------------------- the sounds
  const chosen = host?.selectedTrack?.() ?? C.ctx().t, first = F.forks(M.song);
  /** the fork in hand: a track's, or one that is in no song yet */
  let t = first.includes(chosen) ? chosen : first[0] ?? -1;
  let set = t >= 0 ? F.settings(M.song.tracks[t].patch) : F.start();
  let one = null, two = null, part = 'ring', weak = false, cents = 0;
  function forked() {
    const at = Math.min(.45, set.ring * .3), pcm = root.S88ForkSound.fork(set, RATE);
    const has = p => ({ partials: F.partials(set, F.PARTS[p](set)), clear: 1, notes: F.found(set, p) });
    return { id: 'fork', name: t >= 0 ? M.song.tracks[t].name : msg('fork-this'), t, pcm, rate: RATE,
      tap: { at: 0, secs: .18, ...has('tap') }, ring: { at, secs: clamp(set.ring * .6, .3, 1.2), ...has('ring') } };
  }
  /** a track alone, as ui/alike-page.js has it, with its own effects and none of the song's */
  function alone(k) {
    const s = M.song, tr = s.tracks[k], song = Au.sample(() => [], { notes: [] }, { bpm: 120 });
    for (const key of ['micro', 'tables', 'cubes', 'paths', 'machine']) if (s[key] !== undefined) song[key] = clone(s[key]);
    const { patterns } = song.tracks[0];
    song.tracks[0] = { ...clone(tr), patterns, sends: [0, 0, 0], mute: 0, solo: 0, free: 0, freeze: null, tuning: null };
    return song;
  }
  async function heard(song, drums) {
    const plain = Au.held(song, drums ? { pad: 0 } : { note: 60 });
    plain.tracks[0].patterns[0].notes[0].l = 24;
    const ids = [...(Takes?.idsOf(plain) || [])], media = ids.length ? await M.audioOut(ids) : undefined;
    return ask({ song: JSON.parse(M.songForEngine(plain)), media, lasts: 4 });
  }
  async function load(id) {
    if (id === 'fork') return forked();
    const [kind, key] = [id.slice(0, id.indexOf(':')), id.slice(id.indexOf(':') + 1)];
    if (kind === 'track') {
      const k = +key, tr = M.song.tracks[k];
      return { ...await heard(alone(k), tr.mode === 3), id, name: tr.name, t: k };
    }
    if (kind === 'take') {
      const [k, i] = key.split('.').map(Number), tr = M.song.tracks[k], clip = tr.clips[i], take = Takes.info(clip.media);
      if (!take) throw new Error(msg('fork-read-silent'));
      const all = await Takes.whole(clip.media), from = Math.min(take.frames, clip.off || 0);
      const n = Math.min(take.frames - from, clip.len || take.frames, 6 * take.rate);
      const pcm = Float32Array.from({ length: n }, (_, j) => (all[(from + j) * 2] + all[(from + j) * 2 + 1]) / 2);
      return { ...await ask({ pcm, rate: take.rate }, [pcm.buffer]), id, name: clip.name || take.name || tr.name, t: -1 };
    }
    const entry = library().find(x => x.id === key);
    return { ...await heard(await host.sampleOf(entry), false), id, name: entry.name, t: -1 };
  }
  const library = () => (host?.sounds?.() || []).flatMap(f => f.items);

  // -------------------------------------------------------------- the page
  const garden = h('canvas', { 'aria-hidden': 'true' }), mist = h('canvas', { class: 'fk-steam', 'aria-hidden': 'true' });
  const still = h('div', { class: 'fk-fork', 'aria-hidden': 'true' }), moved = h('div', { class: 'fk-fork fk-two', 'aria-hidden': 'true' });
  const hill = h('canvas', { class: 'fk-hill', 'aria-hidden': 'true' }), mark = h('div', { class: 'fk-mark', hidden: true, 'aria-hidden': 'true' });
  const hint = h('div', { class: 'fk-hint' }), line = h('div', { class: 'fk-line' }), read = h('div', { class: 'fk-read', role: 'status', 'aria-atomic': 'true' });
  const stage = h('div', { class: 'fk-stage', role: 'application', tabindex: 0, 'aria-description': msg('fork-stage-help') },
    garden, still, moved, mist, hill, mark, hint, line, read);
  const pads = h('div', { class: 'fk-pads', role: 'group', 'aria-label': msg('fork-notes') });
  let until = 0, told = 0;
  function say(text) {
    write(read, text);
    write(line, text);
    clearTimeout(until);
    until = setTimeout(() => write(line, ''), 3600);
  }
  function run(id, args, merge) {
    if (!C.can(id, args)) { say(C.whyNot(id, args)); return false; }
    return C.exec(id, args, merge ? { merge } : {}) !== false;
  }
  const button = (key, label, onclick, more = {}) =>
    h('button', { class: 'pl-b', type: 'button', 'data-k': key, onclick, ...more }, label);
  function select(key, label, onchange) {
    const box = h('select', { class: 'pl-pick', 'data-k': key, 'aria-label': label, title: label, onchange: () => onchange(box.value) });
    box.addEventListener('pointerdown', () => fill(box));
    box.addEventListener('focus', () => fill(box));
    return box;
  }
  /** every sound there is to choose: the fork, the song's, the library's. Made when the list is about to be opened */
  function fill(box, now = box.value) {
    const option = (value, text) => h('option', { value }, text), tracks = M.song.tracks;
    const group = (label, list) => list.length ? [h('optgroup', { label }, list)] : [];
    const second = box === other;
    box.replaceChildren(...(second ? [option('', msg('fork-second-none'))] : []), option('fork', msg('fork-this')),
      ...group(msg('fork-in-song'), tracks.flatMap((tr, k) => tr.mode === 4
        ? (tr.clips || []).slice(0, 12).map((c, i) => c.media > 0 ? option(`take:${k}.${i}`, msg('fork-recording', { name: c.name || tr.name })) : null).filter(Boolean)
        : k === t ? [] : [option('track:' + k, tr.name)])),
      ...(host?.sounds?.() || []).flatMap(f => group(f.name, f.items.map(x => option('lib:' + x.id, x.name)))));
    box.value = now;
  }
  const source = select('sound', msg('fork-sound'), id => choose(id)), other = select('second', msg('fork-second'), id => pair(id));
  let turn = 0;
  async function choose(id) {
    const mine = ++turn;
    quiet();
    try {
      if (id !== 'fork') say(msg('fork-read-listening', { name: source.selectedOptions[0]?.textContent || '' }));
      box.dataset.busy = 'true';
      const got = await load(id);
      if (mine !== turn || !page) return;
      if (!got.pcm.some(v => Math.abs(v) > 1e-4)) throw new Error(msg('fork-read-silent'));
      one = got;
      // (it opens on the part that has something to say)
      const clear = q => one[q].notes.filter(n => n.strong).length;
      if (!clear(part) && clear(part === 'tap' ? 'ring' : 'tap')) part = part === 'tap' ? 'ring' : 'tap';
      changed();
      sound.strike(one);
      if (id !== 'fork') say(verdict());
    } catch (e) {
      if (mine === turn && page) { say(String(e.message || e)); fill(source, one.id); }
    } finally { if (mine === turn) box.dataset.busy = 'false'; }
  }
  async function pair(id) {
    const mine = ++turn;
    quiet();
    if (!id) { two = null; changed(); return; }
    try {
      box.dataset.busy = 'true';
      const got = await load(id);
      if (mine !== turn || !page) return;
      if (!got.pcm.some(v => Math.abs(v) > 1e-4)) throw new Error(msg('fork-read-silent'));
      two = got;
      if (!meets(part)) part = part === 'tap' && meets('ring') ? 'ring' : meets('tap') ? 'tap' : part;
      changed();
      sound.strike(two);
      say(common ? msg('fork-read-shared', { count: common.cents.length }) : msg('fork-read-no-shared'));
    } catch (e) {
      if (mine === turn && page) { say(String(e.message || e)); fill(other, two?.id || ''); }
    } finally { if (mine === turn) box.dataset.busy = 'false'; }
  }

  const names = { dinner: () => msg('fork-preset-dinner'), salad: () => msg('fork-preset-salad'), carving: () => msg('fork-preset-carving'),
    bent: () => msg('fork-preset-bent'), toy: () => msg('fork-preset-toy') };
  const opens = (b, label, items) => {
    b.setAttribute('aria-haspopup', 'menu');
    b.addEventListener('click', () => P.menu(b, items().map(q => ({ ...q, go() { q.go(); b.focus(); } })), { label }));
    return b;
  };
  const down = () => P.icon('down', 14);
  const presets = opens(button('presets', [msg('fork-presets'), down()]), msg('fork-presets'), () => Object.keys(F.PRESETS).map(id => ({
    label: names[id](), go() {
      if (t >= 0) { if (!run('fork.use', { preset: id, t })) return; }
      set = { ...F.start(), ...F.PRESETS[id] };
      fill(source, 'fork');
      choose('fork');
      say(msg('fork-read-preset', { name: names[id]() }));
    },
  })));
  /** the notes that are on show, as the program's tuning has them */
  const scale = () => Ear.scale(list, { weak });
  function tune(where, k) {
    const { cents: notes, period } = scale();
    if (!run('fork.scale', { cents: notes, period, where, ...(where === 'track' ? { t: k } : {}), name: one.id === 'fork' ? '' : one.name })) return;
    say(where === 'song' ? msg('fork-read-tuned-song') : msg('fork-read-tuned', { track: M.song.tracks[k].name }));
  }
  function keep() {
    const n = M.song.tracks.length, merge = 'fork.keep' + performance.now();
    if (!run('fork.use', { fresh: true }, merge)) return;
    for (const [key, value] of Object.entries(set)) if (F.start()[key] !== value) run('fork.set', { t: n, key, value }, merge);
    t = n;
    one = forked();
    changed();
    say(msg('fork-read-kept', { track: M.song.tracks[t].name }));
  }
  const send = opens(button('send', [msg('fork-send'), down()]), msg('fork-send'), () => {
    const able = scale().cents.length > 0, items = [], keys = M.song.tracks.flatMap((tr, k) => tr.mode < 3 ? [k] : []);
    if (one.id === 'fork' && t < 0) items.push({ label: msg('fork-send-keep'), go: keep });
    if (one.t >= 0 && keys.includes(one.t)) items.push({ label: msg('fork-send-track', { track: one.name }), off: !able, go: () => tune('track', one.t) });
    items.push({ label: msg('fork-send-song'), off: !able, go: () => tune('song') });
    if (M.song.tuning) items.push({ label: msg('fork-send-back'), go() { if (run('tuning.set', { where: 'song' })) say(msg('fork-read-back')); } });
    const both = common && [one, two].every(q => keys.includes(q.t));
    if (both) items.push({ label: msg('fork-send-both'), go() { if (run('fork.chord', { cents: common.cents, to: [...new Set([one.t, two.t])] })) say(msg('fork-read-chord')); } });
    const chord = common || own();
    const to = one.t >= 0 && keys.includes(one.t) ? one.t : keys.includes(chosen) ? chosen : keys[0];
    if (to != null) items.push({ label: msg('fork-send-chord', { track: M.song.tracks[to].name }), off: !chord,
      go() { if (run('fork.chord', { cents: chord.cents, to: [to] })) say(msg('fork-read-chord')); } });
    if (host?.enter) items.push({ label: msg('fork-send-room'), go: () => host.enter('room:tuning') });
    return items;
  });
  /** the chord that a sound rests on with itself */
  const own = (p = part) => one[p].partials.length > 1 ? Ear.share(one[p].partials, one[p].partials, 3) : null;

  const PARTS = { tap: msg('fork-part-tap'), ring: msg('fork-part-ring') };
  const parts = h('div', { class: 'fk-parts', role: 'group', 'aria-label': msg('fork-listen') }, Object.entries(PARTS).map(([id, label]) =>
    button(id, label, () => { quiet(); part = id; changed(); ring(); }, { 'aria-pressed': 'false' })));
  const turns = button('turns', msg('fork-turns'), () => (turning ? quiet() : inTurn()), { title: msg('fork-turns-help'), 'aria-pressed': 'false' });
  const faint = button('weak', msg('fork-weak'), () => { weak = !weak; changed(); }, { title: msg('fork-weak-help'), 'aria-pressed': 'false' });
  const shared = button('shared', msg('fork-shared'), () => { quiet(); if (common) for (const c of common.cents) { sound.strike(one, c, .5); sound.strike(two, c, .5); } });
  const N = v => root.S88L10n.number(v, { maximumFractionDigits: 1 }), U = root.S88Units;
  const sliders = {};
  function slider(key, label, about, format, step) {
    const [min, max, def] = F.SETTINGS[key], text = h('span', { 'aria-hidden': 'true' });
    const s = P.slider({ id: key, label, about, format, min, max, step, def, set: (v, drag) => { change(key, v, key + drag); again(); } });
    s.append(text);
    s.title = about;
    s.shows = v => { s.sees(v); write(text, msg('fork-setting', { name: label, value: format(v) })); };
    return sliders[key] = s;
  }
  const mm = v => msg('fork-millimetres', { value: N(v) });
  const extra = h('div', { class: 'fk-extra', id: 'fk-extra' },
    slider('ring', msg('fork-ring'), msg('fork-ring-help'), v => msg('fork-seconds', { value: N(v) }), .1),
    slider('hard', msg('fork-hard'), msg('fork-hard-help'), v => U.percent(v), 1),
    F.TINES.map((key, i) => slider(key, msg('fork-tine', { number: i + 1 }), msg('fork-tine-help'), mm, .5)));
  const more = button('more', msg('fork-more'), () => more.setAttribute('aria-expanded', String(extra.classList.toggle('open'))),
    { 'aria-controls': 'fk-extra', 'aria-expanded': 'false' });
  const tray = h('div', { class: 'fk-tray' }, pads, h('div', { class: 'fk-row' }, parts, turns, faint, shared, more), extra);
  const box = h('section', { class: 'pl fk', 'data-step': 0 }, P.defs(), h('div', { class: 'fk-bar' }, source, other, presets, send), stage, tray);
  el.replaceChildren(box);

  // -------------------------------------------------------------- what the two do to each other
  let curve = null, high = 1, low = 0, list = [], common = null;
  function measure() {
    const a = one[part].partials, b = (two || one)[part].partials;
    curve = Ear.curve(a, b, 0, TOP);
    high = Math.max(...curve);
    low = Math.min(...curve);
    list = two ? Ear.notes(curve, Math.min(one[part].clear, two[part].clear)) : one[part].notes;
    common = two && a.length && b.length ? Ear.share(a, b, 3) : null;
  }
  const meets = q => one[q].partials.length && two[q].partials.length && !!Ear.share(one[q].partials, two[q].partials, 3);
  const rubs = c => high - low > 1e-6 ? (curve[clamp(Math.round(c), 0, TOP)] - low) / (high - low) : 0;
  /** the steam on the glass: how far the rubbing stands above the line from one clear place to the next, 0 to 1. The sum itself
   *  also falls as the two part, and that is the sill's to show */
  function steam(c) {
    const dips = [{ cents: 0, v: curve[0] }, ...list.filter(q => q.strong).map(q => ({ cents: q.cents, v: curve[q.cents] }))];
    const k = dips.findIndex(q => q.cents > c), l = dips.at(k < 0 ? -1 : k - 1), r = k < 0 ? { cents: TOP, v: Math.min(l.v, curve[TOP]) } : dips[k];
    const floor = l.v + (r.v - l.v) * clamp((c - l.cents) / Math.max(1, r.cents - l.cents), 0, 1);
    let top = floor;
    for (let i = l.cents; i <= r.cents; i++) top = Math.max(top, curve[i]);
    const here = clamp((curve[Math.round(c)] - floor) / Math.max(1e-9, top - floor), 0, 1);
    // (between two places that hardly differ from what is about them there is little steam)
    return here * clamp((top - floor) / (high - low) * 2.4, 0, 1);
  }
  const shown = () => list.filter(q => q.strong || weak);
  function verdict() {
    const { clear, partials } = one[part], n = list.filter(q => q.strong).length;
    return clear < .25 ? msg('fork-read-noise') : partials.length < 2 && !two ? msg('fork-read-pure')
      : !n && list.length ? msg('fork-read-only-weak') : msg('fork-read-tap', { count: n });
  }

  // -------------------------------------------------------------- the picture
  let width = 0, height = 0, dpr = 1, size = 1, left = 0, travel = 1, foot = 0;
  const STRIP = 66;
  const X = c => left + c / TOP * travel;
  function fit() {
    if (!width) return;
    size = Math.min(1.25, (height - STRIP - 20) / (art.TALL - 24));
    const wide = art.WIDTH * size;
    left = Math.max(22, width * .5 - Math.max(width * .44, 0));
    travel = Math.min(width - left - wide - 22, 900);
    left = (width - travel - wide) / 2;
    foot = 4;
    art.garden(garden, width, height, dpr);
    art.steam(mist, width, height, dpr);
    hill.width = Math.round(width * dpr);
    hill.height = Math.round(STRIP * dpr);
  }
  const tips = () => F.TINES.map(k => set[k]);
  let drawn = '';
  function metal() {
    const mm = one.id === 'fork' ? tips() : [58, 58, 58, 58], more = two && two.id !== 'fork' ? [58, 58, 58, 58] : two ? tips() : mm, key = mm + '/' + more;
    if (key === drawn) return;
    drawn = key;
    still.innerHTML = art.fork(mm, 'fk-one');
    moved.innerHTML = art.fork(more, 'fk-two');
  }
  function place() {
    const at = x => `translate(${(x - 6 * size).toFixed(1)}px,${foot}px) scale(${size.toFixed(4)})`, r = rubs(cents);
    still.style.transform = at(left);
    moved.style.transform = at(X(cents));
    mist.style.opacity = (.96 * (high - low > 1e-6 ? steam(cents) : 0) ** .7).toFixed(3);
    box.dataset.cents = Math.round(cents);
    box.dataset.rubs = r.toFixed(3);
    mark.hidden = cents < 1;
    mark.style.transform = `translateX(${(X(cents) + art.WIDTH * size / 2).toFixed(1)}px)`;
    write(mark, msg('fork-cents', { value: String(Math.round(cents)) }));
    stage.setAttribute('aria-label', msg('fork-stage', { name: one.name, cents: String(Math.round(cents)) }));
  }
  /** how much they rub at every distance, as steam lying on the sill, and a drop at each place where it clears */
  function sill() {
    const g = hill.getContext('2d'), off = art.WIDTH * size / 2, Y = r => STRIP - 5 - r * (STRIP - 16);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, width, STRIP);
    g.beginPath();
    g.moveTo(X(0) + off, STRIP);
    for (let c = 0; c <= TOP; c += 4) g.lineTo(X(c) + off, Y(rubs(c)));
    g.lineTo(X(TOP) + off, STRIP);
    g.fillStyle = 'rgba(232,241,245,.62)';
    g.fill();
    for (const q of list) {
      const x = X(q.cents) + off, y = Y(rubs(q.cents));
      if (!q.strong && !weak) continue;
      g.beginPath();
      if (q.strong) {
        g.arc(x, y, 6, 0, 7);
        g.fillStyle = '#ffb14a';
        g.strokeStyle = '#3b2204';
        g.lineWidth = 1.5;
        g.fill();
      } else {
        // (a weak one is as wide as it is unsure)
        const w = clamp(q.width / TOP * travel / 2, 4, 26);
        g.ellipse(x, y, w, 4, 0, 0, 7);
        g.strokeStyle = 'rgba(255,190,100,.95)';
        g.lineWidth = 1.5;
        g.setLineDash([3, 3]);
      }
      g.stroke();
      g.setLineDash([]);
    }
  }
  function steps() {
    const step = +box.dataset.step;
    hint.hidden = step > 2;
    write(hint, step === 0 ? msg('fork-hint') : step === 1 ? msg('fork-hint-slide') : msg('fork-hint-clear'));
  }
  const reach = n => { if (+box.dataset.step < n) { box.dataset.step = n; steps(); } };
  /** the notes as keys under the thumb: the sound itself, then each clear place */
  function keysOf() {
    const all = [{ cents: 0, strong: true, near: 1 }, ...shown()], had = pads.contains(document.activeElement) && document.activeElement.dataset.cents;
    pads.style.setProperty('--all', Math.min(14, all.length));
    pads.style.setProperty('--few', all.length > 7 ? Math.min(7, Math.ceil(all.length / 2)) : all.length);
    pads.replaceChildren(...all.map((q, i) => h('button', { type: 'button', class: 'fk-pad' + (q.strong ? '' : ' faint'), 'data-cents': q.cents,
      'aria-label': msg('fork-note', { place: i, cents: String(Ear.say(q)), strong: q.strong ? 'yes' : 'no' }) }, h('span', null, q.near > 1 ? msg('fork-about-cents', { value: String(Ear.say(q)) }) : msg('fork-cents', { value: String(q.cents) })))));
    if (had) pads.querySelector(`[data-cents="${had}"]`)?.focus();
  }
  function show() {
    metal();
    place();
    sill();
    keysOf();
    for (const b of parts.children) b.setAttribute('aria-pressed', String(b.dataset.k === part));
    faint.setAttribute('aria-pressed', String(weak));
    faint.disabled = !list.some(q => !q.strong);
    shared.hidden = !common;
    extra.hidden = more.hidden = one.id !== 'fork';
    for (const [k, s] of Object.entries(sliders)) s.shows(set[k]);
    for (const [b, id] of [[source, one.id], [other, two?.id || '']]) if (b.value !== id || !b.options.length) fill(b, id);
    box.dataset.sound = one.id;
    box.dataset.notes = list.filter(q => q.strong).map(q => q.cents).join();
    box.dataset.shared = common ? common.cents.join() : '';
    steps();
  }
  function changed() { measure(); show(); }

  // -------------------------------------------------------------- the hand
  let a = null, b = null, turning = 0, struck = 0;
  function quiet(slow) {
    clearInterval(turning);
    turning = 0;
    sound.rest(slow);
    a = b = null;
    turns.setAttribute('aria-pressed', 'false');
    write(turns, msg('fork-turns'));
    box.dataset.held = 'false';
  }
  function tap() {
    quiet();
    sound.strike(one, 0, two || cents >= 1 ? .7 : 1);
    if (two || cents >= 1) sound.strike(two || one, cents, .7);
    if (!calm.matches) for (const q of [still, moved]) { q.classList.remove('struck'); void q.offsetWidth; q.classList.add('struck'); }
    reach(1);
  }
  /** both, held for as long as the hand is there */
  function ring() {
    quiet();
    a = sound.hold(one, part, 0, .8);
    b = sound.hold(two || one, part, cents, .8);
    box.dataset.held = 'true';
    if (!slid) setTimeout(() => { if (!slid && !turning && !nudged) quiet(.2); }, 1200);
  }
  let slid = null, nudged = 0, tining = null;
  /** a clear place holds the hand a little: about it, the slide goes slower */
  function eased(raw) {
    for (const q of list) if (q.strong && Math.abs(raw - q.cents) < 24) {
      const d = raw - q.cents, k = Math.abs(d);
      return q.cents + Math.sign(d) * (k < 12 ? k * .25 : 3 + (k - 12) * 1.75);
    }
    return raw;
  }
  function move(c) {
    cents = clamp(c, 0, TOP);
    b?.move(cents);
    place();
    const q = list.find(n => Math.abs(n.cents - cents) <= Math.max(4, n.width / 5)), now = cents < 3 ? -1 : q ? (q.strong ? 2 : 1) : rubs(cents) > .55 ? 3 : 0;
    if (now !== told) {
      told = now;
      if (now) say(now === -1 ? msg('fork-read-same') : now === 2 ? msg('fork-read-clear') : now === 1 ? msg('fork-read-weak') : msg('fork-read-rough'));
      if (now === 2) reach(3);
    }
  }
  const spot = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  /** the tine of the first fork that is under the hand, near its tip */
  function tineAt(x, y) {
    if (one.id !== 'fork') return -1;
    const k = Math.floor((x - left + 5.5 * size) / ((art.TINE + 11) * size));
    if (k < 0 || k > 3) return -1;
    const tip = foot + (art.NECK - tips()[k] * art.PX) * size;
    return y > tip - 34 && y < tip + 40 ? k : -1;
  }
  stage.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button || slid) return;
    e.preventDefault();
    stage.focus({ preventScroll: true });
    stage.setPointerCapture(e.pointerId);
    if (extra.classList.contains('open')) more.click();
    const [x, y] = spot(e), low = y > height - STRIP && +box.dataset.step > 1;
    slid = { id: e.pointerId, x, y, from: cents, going: false, tine: tineAt(x, y), low };
    if (low) {
      const c = (x - art.WIDTH * size / 2 - left) / travel * TOP, q = shown().find(n => Math.abs(n.cents - c) / TOP * travel < 16);
      slid.from = clamp(q ? q.cents : c, 0, TOP);
      slid.going = true;
      cents = slid.from;
      ring();
      move(slid.from);
    }
  });
  stage.addEventListener('pointermove', e => {
    if (!slid || slid.id !== e.pointerId) return;
    const [x, y] = spot(e), dx = x - slid.x, dy = y - slid.y;
    if (!slid.going) {
      if (Math.hypot(dx, dy) < 6) return;
      slid.going = true;
      if (slid.tine >= 0 && Math.abs(dy) > Math.abs(dx)) {
        tining = { k: slid.tine, was: tips()[slid.tine], merge: 'tine' + performance.now() };
        stage.classList.add('tining');
        quiet();
      } else ring();
    }
    if (tining) {
      const v = clamp(Math.round((tining.was - dy / size / art.PX) * 2) / 2, ...F.SETTINGS[F.TINES[tining.k]].slice(0, 2));
      if (v !== tips()[tining.k]) { change(F.TINES[tining.k], v, tining.merge); again(); }
      return;
    }
    move(eased(slid.from + dx / travel * TOP));
    if (Math.abs(dx) > 30) reach(2);
  });
  function lift(e) {
    if (!slid || slid.id !== e.pointerId) return;
    const { going } = slid;
    slid = null;
    stage.classList.remove('tining');
    if (tining) { tining = null; tap(); return; }
    if (going) quiet(.18); else tap();
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(type, lift);
  stage.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const way = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (e.key === ' ' || e.key === 'Enter') { if (!e.repeat) tap(); }
    else if (way || e.key.toLowerCase() === 'n') {
      clearTimeout(nudged);
      const next = shown().find(q => q.cents > cents + .5);
      if (!b) { nudged = 1; ring(); }
      nudged = setTimeout(() => { nudged = 0; if (!slid) quiet(.25); }, 900);
      move(way ? Math.round(cents) + way * (e.shiftKey ? 25 : 1) : next ? next.cents : 0);
      reach(3);
    } else return;
    e.preventDefault();
    e.stopPropagation();
  });
  /** a setting of the fork: the song's fork, or the one in hand */
  function change(key, value, merge) {
    if (t >= 0) { run('fork.set', { t, key, value }, 'fork.' + t + merge); return; }
    set = { ...set, [key]: value };
    one = forked();
    if (two?.id === 'fork') two = one;
    changed();
  }
  /** heard again after a change, at most six times a second */
  function again() {
    if (performance.now() - struck < 160) return;
    struck = performance.now();
    sound.rest(.05);
    sound.strike(one, 0, .8);
  }

  // the keys: a press plays one, and a thumb that goes along them plays each
  const under = new Map();
  function pad(e) {
    const p = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.fk-pad');
    if (!p || !pads.contains(p) || under.get(e.pointerId) === p) return;
    under.set(e.pointerId, p);
    play(+p.dataset.cents, p);
  }
  function play(c, p) {
    if (turning || a) quiet();
    sound.strike(one, c, .7);
    if (two) sound.strike(two, c, .6);
    if (p) { p.classList.add('down'); setTimeout(() => p.classList.remove('down'), 140); }
    if (cents !== c) { cents = c; told = 0; place(); }
    reach(3);
  }
  pads.addEventListener('pointerdown', e => { if (e.button) return; e.target.releasePointerCapture?.(e.pointerId); pad(e); });
  pads.addEventListener('pointermove', e => { if (under.has(e.pointerId)) pad(e); });
  const off = e => under.delete(e.pointerId);
  root.addEventListener('pointerup', off);
  root.addEventListener('pointercancel', off);
  pads.addEventListener('click', e => { if (!e.detail) { const p = e.target.closest('.fk-pad'); if (p) play(+p.dataset.cents, p); } });

  /** a chord of the tap's notes and one of the ring's, each held, in turn */
  function inTurn() {
    quiet();
    const chords = { tap: own('tap'), ring: own('ring') };
    if (!chords.tap || !chords.ring) { say(msg('fork-read-pure')); return; }
    let now = 'ring';
    const next = () => {
      now = now === 'tap' ? 'ring' : 'tap';
      sound.rest(.06);
      for (const c of chords[now].cents) sound.hold(one, now, c, .55);
      part = now;
      changed();
      box.dataset.held = 'true';
      say(now === 'tap' ? msg('fork-read-turn-tap') : msg('fork-read-turn-ring'));
    };
    turning = setInterval(next, TURN);
    turns.setAttribute('aria-pressed', 'true');
    write(turns, msg('fork-rest'));
    next();
  }

  // -------------------------------------------------------------- the song can change under it
  function listen(why) {
    const all = F.forks(M.song);
    if (why === 'load' || t >= 0 && !all.includes(t)) t = all[0] ?? -1;
    const had = JSON.stringify(set);
    if (t >= 0) set = F.settings(M.song.tracks[t].patch);
    if (one.id === 'fork' && (had !== JSON.stringify(set) || one.t !== t)) { one = forked(); if (two?.id === 'fork') two = one; changed(); }
  }
  root.S88Doc.listeners.push(listen);
  const observer = new ResizeObserver(([entry]) => {
    ({ width, height } = entry.contentRect);
    dpr = Math.min(2, root.devicePixelRatio || 1);
    fit();
    show();
  });
  const hidden = () => { if (document.hidden) quiet(); };
  document.addEventListener('visibilitychange', hidden);
  function dispose() {
    clearTimeout(until);
    clearTimeout(nudged);
    clearInterval(turning);
    observer.disconnect();
    sound.end();
    shut();
    root.removeEventListener('pointerup', off);
    root.removeEventListener('pointercancel', off);
    document.removeEventListener('visibilitychange', hidden);
    const l = root.S88Doc.listeners, i = l.indexOf(listen);
    if (i >= 0) l.splice(i, 1);
  }
  page = { box, dispose, sound, one: () => one };
  one = forked();
  measure();
  observer.observe(stage);
}

root.S88Fork = { mount, stop, state: () => page?.one(), get sounds() { return page?.sound.sounds ?? 0; } };
})(window);
