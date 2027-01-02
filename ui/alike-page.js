// "SOUNDS LIKE THIS" IN THE LIBRARY: a list of the sounds nearest to one, instead of the finder's own list. The fingerprints and
// what is near are S88Alike's (ui/alike.js); a sound that has none, a track's, a recording or a file, is measured in a worker
// (ui/alike-worker.js). Loaded by ui/finder.js when first asked for. Defines S88AlikePage(g, page), page: { leave(), named(), used(place) }:
//   el                  what is shown: the ways to steer, the list, and what can be done with the chosen sound
//   can(entry)          whether a thing of the library is a sound that has neighbours
//   await open(what)    the list for { id }, { t }, { t, pad }, { t, clip } or { file }, with { toward, kind, max } as
//                       library.alike has them -> { of, n, items }
//   key(ev)             a key pressed in the list. True when it was one of its own
//   close(), name, on   it is put away; what the list is of; whether it is shown
// The song is only read here. What is heard is played by the library's own engine, each at the same loudness.
(function (W) {
'use strict';
const { h, icon, choice, menu } = W.S88Plain, msg = W.S88L10n.t;
const Alike = W.S88Alike, Audition = W.S88Audition, M = W.S88, C = W.S88C, O = W.S88Ops, Lib = W.S88Library, SK = W.S88SoundKinds;
const SAID = {
  brighter: 'alike-brighter', darker: 'alike-darker', longer: 'alike-longer', shorter: 'alike-shorter',
  rougher: 'alike-rougher', smoother: 'alike-smoother', higher: 'alike-higher', lower: 'alike-lower',
  'slower to start': 'alike-slower-start', 'quicker to start': 'alike-quicker-start',
  fuller: 'alike-fuller', thinner: 'alike-thinner', 'more movement': 'alike-more-movement', steadier: 'alike-steadier',
  wider: 'alike-wider', narrower: 'alike-narrower'
};
const PAIRS = [['darker', 'brighter'], ['shorter', 'longer'], ['smoother', 'rougher'], ['lower', 'higher']];
const KINDS = { '': 'alike-all-kinds', instruments: 'alike-instruments', drums: 'alike-drums', kits: 'alike-kits', recordings: 'alike-recordings', racks: 'alike-racks' };
const MOST = 40, WORDS = 3; // (sounds in the list, and words of each)
const LEVEL = -32;          // (decibels, as S88AlikeEar has them: what every sound is brought to)
const HITS = [0, 8, 16, 20]; // (steps: when a drum is heard)
const LONGEST = 30;         // (seconds of a file that are looked at)
const clone = x => JSON.parse(JSON.stringify(x));
const song = () => M.song;

// ---- measuring, in one worker for this visit
/** @type {(Worker & {given?:string}) | null} */
let worker = null, jobs = 0;
const waiting = new Map();
function release(text) {
  if (worker) {
    worker.onerror = worker.onmessage = null;
    worker.terminate();
    worker = null;
  }
  for (const [, no] of waiting.values()) no(new Error(text));
  waiting.clear();
}
function start() {
  if (!W.S88Web?.engineTag) throw Error(msg('alike-not-measured'));
  worker = new Worker('alike-worker.js' + W.S88Web.engineTag);
  worker.onmessage = ({ data }) => {
    const [ok, no] = waiting.get(data.id) || [];
    waiting.delete(data.id);
    if (data.error) no?.(new Error(data.error)); else ok?.(data.heard);
  };
  worker.onerror = e => release(e.message || msg('alike-not-measured'));
}
// Decoding and fetching the ROMs can finish after the list has closed.
let active = false;
async function heard(job, move = []) {
  if (!active) return null;
  // (the cards of samples that are in change with the song)
  const cards = job.song ? Object.keys(M.cardBytes).sort().join() + '/' +
    [...(W.S88Web?.cardFilesFor(job.song) || [])].join() : '';
  const send = job.song && (!worker || worker.given !== cards), roms = send ? await W.S88Web.exportRoms(job.song) : null;
  if (!active) return null;
  if (!worker) await W.S88Later?.sure();
  if (!active) return null;
  if (!worker) start();
  const current = worker;
  if (!current) return null;
  if (send) current.given = cards;
  const id = ++jobs;
  return new Promise((ok, no) => {
    waiting.set(id, [ok, no]);
    current.postMessage({ ...job, id, ...(roms ? { roms } : {}) }, move);
  });
}
/** a one-track song's sound as a point: a kit is its four drums */
async function measured(one, sort, key) {
  const ask = how => heard({ song: JSON.parse(M.songForEngine(Audition.held(clone(one), how))), sort, note: key });
  const tr = one.tracks[0];
  if (sort !== 'kit') return pointOf(await ask(tr.mode === 3 ? { pad: 0 } : { note: key }), sort, key);
  const pads = {}, at = Audition.roles(tr.kit);
  for (const [i, role] of Alike.ROLES.entries()) {
    const p = pointOf(await ask({ pad: at[i] }), 'hit', 0);
    if (p) pads[role] = p;
  }
  return Object.keys(pads).length ? { ...Alike.kitOf(pads), loud: Math.max(...Object.values(pads).map(p => p.loud)) } : null;
}
const pointOf = (r, sort, key) => r && { ...Alike.point(r.print, sort, key), loud: r.loud };

// ---- a recording or a file is heard as it is
let speaker, sounding;
const context = () => (speaker ??= new AudioContext());
async function playPcm({ left, right, rate }, gain) {
  const c = context(), b = c.createBuffer(2, left.length, rate), n = c.createBufferSource(), v = c.createGain();
  await c.resume();
  if (c !== speaker) return n;
  b.copyToChannel(left, 0); b.copyToChannel(right, 1);
  n.buffer = b; v.gain.value = gain;
  n.connect(v).connect(c.destination);
  n.start(0, 0, 5);
  sounding = n;
  return n;
}
function hushPcm() { try { sounding?.stop(); } catch { /* it had ended */ } sounding = null; }
async function decode(file) {
  const b = await new OfflineAudioContext(2, 1, 48000).decodeAudioData(await file.arrayBuffer());
  const n = Math.min(b.length, LONGEST * b.sampleRate), of = k => b.getChannelData(Math.min(k, b.numberOfChannels - 1)).slice(0, n);
  return { left: of(0), right: of(1), rate: b.sampleRate };
}

W.S88AlikePage = (g, page) => {
const B = g.browse;
let from = null, rows = [], at = -1;      // what the list is of; the list, its first row FROM; the chosen row
let toward = [], kind = '', turn = 0, on = false, own = false, most = MOST;

// ---- what is in the library, by the id its fingerprint has
let byPrint;
function entry(id) {
  if (!byPrint) {
    byPrint = new Map();
    for (const s of B.shelves) for (const f of s.families) for (const e of f.items) if (e.item) byPrint.set(e.item.id, e);
  }
  return byPrint.get(id) || B.get(id);
}
const printOf = e => Alike.of(e.item?.id || e.id);
const SOUND = new Set(['patches', 'kits', 'gm', 'drones', 'waves', 'recordings', 'racks']);
const can = e => !!e && !!e.hear && (e.hit || e.item && SOUND.has(e.item.kind) || (e.kept || e.saved) && e.shelf === 'sounds');
const isHit = e => !!e.hit || printOf(e)?.sort === 'hit' && e.item.kind === 'recordings';

// ---- where a sound of the list can go: { t }, { t, pad } or { t, clip }, or null
function fits(e, t) {
  const tr = song().tracks[t], p = printOf(e), drum = p?.sort === 'hit';
  if (!tr) return null;
  if (tr.mode === 4) return e.item?.kind === 'recordings' ? { t } : null;
  if (tr.mode === 3) return p?.sort === 'kit' ? { t } : drum ? { t, pad: Math.min(g.U.pad || 0, tr.kit.length - 1) } : null;
  return p?.sort === 'kit' || isHit(e) && !e.hit ? null : { t };
}
/** the sound the list is of is what is replaced. For a sound of the library: the chosen track, or the first that can have it */
function goal(e) {
  if (from.place) return from.place;
  for (const t of [g.U.t, ...song().tracks.keys()]) { const p = fits(e, t); if (p) return p; }
  return null;
}
function useful(id) {
  const { place } = from, sort = Alike.of(id).sort;
  if (!place) return true;
  if (place.clip != null) return id.startsWith('recordings:');
  if (place.pad != null) return sort === 'hit';
  return song().tracks[place.t].mode === 3 ? sort === 'kit' : sort !== 'kit' && !(sort === 'hit' && id.startsWith('recordings:'));
}
const goalName = p => {
  const tr = song().tracks[p.t];
  return p.clip != null ? tr.clips[p.clip]?.name || msg('clips-recording') : p.pad != null ? g.padsOf(tr)[p.pad] : g.nice(tr.name);
};

// ---- what it is the list of
/** the first bars that track T plays, as they are heard here: from their first note */
function notesOf(tr, t) {
  const p = tr.patterns[g.patAt(g.U.k, t)], l = (p?.notes.length ? p : tr.patterns.find(q => q.notes.length))?.notes || [];
  if (!l.length) return null;
  const first = Math.min(...l.map(n => n.s));
  return l.filter(n => n.s < first + 32).map(n => ({ ...n, s: n.s - first, p: 100 }));
}
/** the sound of track T alone, with what of the song it is made of. Its effects are left out: they stay when it is replaced */
function alone(t, pad) {
  const s = song(), tr = s.tracks[t], one = Audition.sample(() => [], { notes: [] }, { bpm: s.bpm });
  for (const k of ['micro', 'tables', 'cubes', 'paths', 'tuning', 'ref', 'machine']) if (s[k] !== undefined) one[k] = clone(s[k]);
  const patterns = one.tracks[0].patterns;
  one.tracks[0] = { ...clone(tr), patterns, sends: [0, 0, 0], mute: 0, solo: 0, free: 0, freeze: null,
    inserts: clone((tr.inserts || []).filter(x => W.S88Hosts.brought(x))) };
  if (pad != null) one.tracks[0].kit = [clone(tr.kit[pad])];
  return one;
}
function middleOf(notes) {
  const l = notes.map(n => n.n).sort((a, b) => a - b);
  return l.length ? l[l.length >> 1] : 60;
}
async function source({ id, t = g.U.t, pad, clip, file }) {
  if (file) {
    const pcm = await decode(file).catch(() => { throw new Error(msg('alike-cannot-read', { name: file.name })); });
    return { name: file.name.replace(/\.[^.]*$/, ''), icon: 'synth:AUDIO', says: msg('alike-a-file'), pcm, point: await ofPcm(pcm) };
  }
  if (id) {
    const e = entry(id);
    if (!can(e)) throw new Error(msg('alike-no-sound', { name: e?.name || id }));
    const p = printOf(e) || await ofEntry(e);
    return { id: e.id, name: e.name, icon: e.icon, says: e.says, entry: e, point: p, notes: (Lib.phrase(e.item || e) || {}).notes };
  }
  const tr = song().tracks[t];
  if (!tr) throw new Error(msg('alike-no-track'));
  if (tr.mode === 4) {
    const c = (tr.clips || [])[clip ?? 0], T = W.S88Takes, take = c && T?.info(c.media);
    if (!take) throw new Error(msg('alike-no-recording', { name: g.nice(tr.name) }));
    const all = await T.whole(c.media), a = Math.min(take.frames, c.off || 0);
    const n = Math.min(take.frames - a, c.len || take.frames, LONGEST * take.rate);
    const side = k => Float32Array.from({ length: n }, (_, i) => all[(a + i) * 2 + k]);
    const pcm = { left: side(0), right: side(1), rate: take.rate };
    return { name: c.name || take.name || msg('clips-recording'), icon: 'synth:AUDIO', says: g.nice(tr.name), pcm, point: await ofPcm(pcm), place: { t, clip: clip ?? 0 } };
  }
  if (tr.mode === 3 && pad != null) {
    if (!tr.kit[pad]) throw new Error(msg('alike-no-track'));
    const one = alone(t, pad);
    return { name: g.padsOf(tr)[pad], icon: 'synth:DRUM', says: g.nice(tr.name), song: one, point: await measured(one, 'hit', 0), place: { t, pad } };
  }
  const one = alone(t), notes = notesOf(tr, t), kit = tr.mode === 3;
  return { name: g.nice(SK.nameOf(song(), t) || tr.name), icon: kit ? 'synth:KIT' : 'synth:OSC', says: g.nice(tr.name), song: one, notes, bpm: song().bpm,
    point: await measured(one, kit ? 'kit' : 'note', kit ? 0 : middleOf(notes || [])), place: { t } };
}
async function ofPcm(pcm) {
  const r = await heard({ left: pcm.left, right: pcm.right, rate: pcm.rate });
  return pointOf(r, 'any', 0);
}
async function ofEntry(e) {
  const one = await B.sample(e), kit = one.tracks[0].mode === 3;
  return measured(one, kit ? 'kit' : 'note', 60);
}

// ---- hearing: the same notes for all of them, each as loud as the others
const gainFor = p => Math.min(4, 10 ** ((LEVEL - (p?.loud ?? LEVEL)) / 20));
/** what each is asked to play: as library.hear takes it */
function phraseOf(r) {
  const { sort } = r.point, n = sort === 'hit' ? HITS.map(s => [s, r.point.key || 60, 4, 100])
    : sort === 'kit' ? from.place && from.notes : from.point.sort === 'note' && from.notes || [[0, 60, 12, 100]];
  return { ...(n ? { notes: clone(n) } : {}), ...(from.bpm ? { bpm: from.bpm } : {}) };
}
/** the sound that the list was made from, in the song, as it was then */
function first(r) {
  const one = clone(r.song), tr = one.tracks[0], p = tr.patterns[0], { notes } = phraseOf(r);
  if (notes) p.notes = notes.map(x => M.note(Array.isArray(x) ? { s: x[0], n: tr.mode === 3 ? 0 : x[1], l: x[2], v: x[3] } : x));
  if (!p.notes.length) p.notes = [M.note({ s: 0, n: 60, l: 12, v: 100 })];
  p.len = 32;
  return Audition.plain(one);
}
let playing = '', hearing = 0, soft = false; // (soft: by the pointer that came over it, and not asked for)
const FIRST = 'alike:from', keyOf = r => r.id || FIRST;
function hush() {
  hearing++;
  hushPcm();
  if (playing) C.exec('library.hush', {});
  playing = '';
  paintPlaying();
}
async function hear(r, byPointer = false) {
  const mine = ++hearing, gain = gainFor(r.point);
  soft = byPointer;
  hushPcm();
  if (r.pcm) B.stop();
  playing = keyOf(r);
  paintPlaying();
  try {
    if (r.pcm) {
      const n = await playPcm(r.pcm, gain);
      n.onended = () => { if (mine === hearing) hush(); };
      if (mine !== hearing) hushPcm();
      return;
    }
    await (r.entry ? C.exec('library.hear', { id: r.entry.id, gain, ...phraseOf(r) })
      : C.exec('song.hear', { song: first(r), id: FIRST, ms: 5200, gain, over: true }));
  } catch (e) { if (mine === hearing) { hush(); g.say(String(e.message || e)); } }
}
const over = () => { if (playing && !sounding) { playing = ''; paintPlaying(); } };
// (the first row is heard by song.hear, and the rest by library.hear)
B.watchHearing(id => { if (!id && playing !== FIRST) over(); });
W.S88App.beside.watch(id => { if (!id && playing === FIRST) over(); });

// ---- the parts of it
const steer = h('div', { class: 'steer', role: 'group' });
const list = h('div', { class: 'found', role: 'listbox' });
const status = h('p', { class: 'said', role: 'status' });
const el = h('section', { class: 'alike', hidden: true }, steer, list, status);
const wordsOf = r => r.words.length ? W.S88L10n.list(r.words.slice(0, WORDS).map(([w], i) => i ? msg(SAID[w]).toLocaleLowerCase() : msg(SAID[w])), { type: 'unit' }) : msg('alike-almost-the-same');

function paintSteer() {
  const had = steer.contains(document.activeElement) && document.activeElement.dataset.k;
  steer.setAttribute('aria-label', msg('alike-like-this-but'));
  steer.replaceChildren(...PAIRS.map(pair => {
    const c = choice(msg('alike-like-this-but'), pair.map(w => [w, msg(SAID[w])]), pair.find(w => toward.includes(w)), w => {
      toward = toward.includes(w) ? toward.filter(x => x !== w) : toward.filter(x => !pair.includes(x)).concat(w);
      find(true);
    });
    pair.forEach((w, i) => { c.children[i].dataset.k = 'way-' + w; });
    return c;
  }), kinds());
  if (had) steer.querySelector(`[data-k="${had}"]`)?.focus();
}
function kinds() {
  const l = Object.keys(KINDS).filter(k => !k || nearest({ kind: k, most: 1, toward: [] }).length);
  if (l.length < 3 && !kind) return '';
  const b = h('button', { type: 'button', class: 'pl-b', 'data-k': 'kind', 'aria-haspopup': 'menu', onclick: ev => menu(ev.currentTarget,
    l.map(k => ({ label: msg(KINDS[k]), on: k === kind, go: () => { kind = k; find(true); steer.querySelector('[data-k=kind]')?.focus(); } })), { label: msg('alike-kind') }) },
  msg(KINDS[kind]), icon('down', 13));
  b.setAttribute('aria-label', msg('alike-kind') + ', ' + msg(KINDS[kind]));
  return b;
}
const nearest = how => Alike.nearest(from.point, { not: from.entry ? from.entry.item?.id || from.entry.id : '', only: useful, ...how });

function find(kept) {
  const l = nearest({ kind, toward, most }).map(r => ({ ...r, entry: entry(r.id), point: Alike.of(r.id) })).filter(r => r.entry);
  if (kept) hush();
  rows = [from, ...l.map(r => ({ ...r, print: r.id, id: r.entry.id, name: r.entry.name, icon: r.entry.icon,
    says: r.entry.hit ? r.entry.says : r.entry.says || (r.entry.family !== r.entry.name ? r.entry.family : '') }))];
  at = 0;
  paintSteer();
  paintList();
  paintPlaying();
  status.textContent = l.length ? msg('alike-found', { count: l.length, name: from.name }) : msg('alike-none');
}
function paintList() {
  list.setAttribute('aria-label', msg('alike-sounds-like', { name: from.name }));
  list.replaceChildren(...rows.map((r, i) => {
    const words = i ? wordsOf(r) : msg('alike-started-from'), row = h('div', { role: 'option', class: 'row' + (i ? '' : ' start'), 'data-item': r.id || '', 'data-i': i },
      W.S88LibraryView.sign(r.icon, 18), h('span', {}, h('b', {}, r.name)), h('span', { class: 'dots', 'aria-hidden': 'true' }, '⋯'));
    // (how it differs is said by the tip, and to a screen reader)
    row.title = words;
    row.setAttribute('aria-label', [r.name, words].filter(Boolean).join(', '));
    // (a press uses it. What it starts from is in its place already, and is heard)
    row.onclick = () => { if (!i) return choose(0); mark(i); use(); };
    return row;
  }), ...(rows.length > 1 ? [] : [h('div', { class: 'nothing' }, W.S88LibraryView.sign('alike', 30), h('p', {}, msg('alike-none')),
    (toward.length || kind) && h('button', { type: 'button', class: 'pl-b', onclick: () => { toward = []; kind = ''; find(true); } }, msg('alike-show-all')))]));
  mark(at);
}
const options = () => [...list.querySelectorAll('[role=option]')];
function mark(i) {
  at = i;
  options().forEach((r, k) => {
    r.setAttribute('aria-selected', String(k === i));
    r.tabIndex = k === i ? 0 : -1;
  });
  paintPlaying();
}
/** come to by the arrows, it is heard */
function choose(i) {
  mark(i);
  options()[i]?.scrollIntoView({ block: 'nearest' });
  hear(rows[i]);
}
function paintPlaying() {
  options().forEach((x, i) => x.classList.toggle('playing', !!playing && !!rows[i] && keyOf(rows[i]) === playing));
}
const again = r => { const place = from.place; open({ id: r.entry.id }, place).then(() => options()[0]?.focus()); };
function rowMenu(row, i) {
  const r = rows[i], place = r.entry && i ? goal(r.entry) : null;
  menu(row, [{ label: keyOf(r) === playing ? msg('app-stop') : msg('app-hear'), go: () => keyOf(r) === playing ? hush() : hear(r) },
    place && { label: place.pad != null || place.clip != null ? msg('alike-replace', { name: goalName(place) }) : msg('finder-put-on', { name: goalName(place) }), go: () => { mark(i); use(); } },
    i > 0 && { label: msg('alike-sounds-like-this'), go: () => again(r) }], { label: r.name });
}
async function use() {
  const r = rows[at], place = r?.entry && at ? goal(r.entry) : null;
  if (!place) return;
  hush();
  if (await B.use(r.entry, place.t, place) !== false) page.used(place);
}

// ---- opening it
/** PLACE: where what is used goes, when a list is made from a row of the last one */
async function open(what, place) {
  const mine = ++turn;
  hush();
  active = on = true;
  el.hidden = false;
  el.setAttribute('aria-busy', 'true');
  status.textContent = msg('alike-listening');
  if (!from) list.replaceChildren(h('p', { class: 'nothing' }, msg('alike-listening')));
  try {
    await Promise.all([Alike.ready(), B.ready(), W.S88L.presetsReady('kits')]);
    if (mine !== turn) return false;
    const next = await source(what);
    if (mine !== turn) return false;
    if (!next.point) throw new Error(msg('alike-silent', { name: next.name }));
    if (place) next.place = place;
    from = { ...next, words: [] };
    toward = what.toward || []; kind = what.kind || ''; most = what.max || MOST;
    find();
    page.named();
    return { of: from.name, n: rows.length - 1, items: rows.slice(1).map(r => ({ id: r.id, name: r.name, far: r.far, words: r.words.map(w => w[0]).join(', ') })) };
  } catch (e) {
    if (mine !== turn) return false;
    if (!from) page.leave();
    status.textContent = '';
    g.say(String(e.message || e));
    return false;
  } finally { if (mine === turn) el.removeAttribute('aria-busy'); }
}
function close() {
  if (!on) return;
  turn++;
  hush();
  on = false;
  // Rows and their buttons hold the decoded comparison.
  list.replaceChildren(); steer.replaceChildren();
  from = null; rows = []; at = -1;
  toward = [];
  active = false;
  release(msg('alike-not-measured'));
  speaker?.close(); speaker = null;
  el.hidden = true;
}
function key(ev) {
  if (ev.altKey || ev.metaKey || ev.ctrlKey) return false;
  const l = options(), here = document.activeElement, inList = list.contains(here);
  const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: l.length - 1 }[ev.key];
  if (inList && to != null) {
    if (l[to]) { l[to].focus(); choose(to); }
    return true;
  }
  if (inList && ev.key === 'Enter') { if (at) use(); else choose(0); return true; }
  return false;
}
/** what ui/finder.js needs to hear a row as the rows of the library are heard: under the pointer, held, or by its menu */
const ear = {
  get on() { return playing; },
  get pointing() { return !!playing && soft; },
  thing: i => rows[i] && { id: keyOf(rows[i]), hear: true, near: +i },
  point(e) { if (playing !== e.id) hear(rows[e.near], true); },
  hear(e) { if (playing === e.id) hush(); else hear(rows[e.near]); },
  leave() { if (soft && playing) hush(); },
  stop() { if (playing) hush(); },
  come() { /* (what it needs is made when it is heard) */ }
};
return { el, can, open, close, key, ear, menu: rowMenu, again: () => at > 0 && again(rows[at]), focus: () => options()[at]?.focus({ preventScroll: true }), get on() { return on; }, get name() { return from?.name || ''; },
  refresh: () => { if (on && from) paintPlaying(); }, renew() { byPrint = null; if (on && from) { paintSteer(); paintList(); paintPlaying(); } } };
};
})(window);
