// THE SONG AS TRACKS: a head for each at the left, its clips along the bars, and over them the ruler: the loop, the bars and the parts
// (docs/DAW.md). The shared effects and the master are rows of the same kind under the tracks. A head has the same controls, in the same
// order, as its channel in the mixer (ui/daw-mixer.js). Defines window.S88DawTracks: a function of the page's helpers (g).
(function () {
'use strict';
const W = window, msg = W.S88L10n.t, M = W.S88, K = W.S88Cells, A = W.S88App, O = W.S88Ops, E = W.S88Edits, C = W.S88C, P = W.S88Plain, Units = W.S88Units, SI = W.S88SynthIcons;
const { h, icon, slider, menu } = P;
const S = () => M.song;
/** @param {number} v @param {number} lo @param {number} hi */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// ======================================================================= how loud a fader is, and what it says
/** a fader goes finely near the top and quickly at the bottom, as one of a desk does. up: 0 to 100, level: as the song keeps it */
const LAW = 2.2;
/** @param {number} up */
const toLevel = up => Math.round(100 * (up / 100) ** LAW * 100) / 100;
/** @param {number} level */
const toUp = level => 100 * (clamp(level, 0, 100) / 100) ** (1 / LAW);
/** is it a loudness, whose fader goes by toUp? A drum's in its kit is one too @param {string} at */
const isLevel = at => /^((tracks|buses)\.\d+(\.kit\.\d+\.strip)?\.level|master)$/.test(at);
/** @param {number} level */
const dbText = level => level > 0.02 ? Units.db(20 * Math.log10(level / 100), { places: 1 }).replace('-', '−') : msg('track-silent');
/** what a meter shows of a peak, 0 to 1 @param {number} v */
const meterOf = v => clamp(1 + Math.log10(Math.max(v, 1e-4)) / 2.4, 0, 1);

/** how wide the heads are, how high the ruler is, and the room after the last bar */
const MORE = 24, SMALL = 640, HEAD = { big: 300, small: 138 }, RULER = { big: 66, small: 90 }, AFTER = 54;
/** @param {Element} box */
const headWide = box => box.clientWidth < SMALL ? HEAD.small : HEAD.big;
/** @param {Element} box */
const rulerHigh = box => box.clientWidth < SMALL ? RULER.small : RULER.big;
/** the master has no colour of its own */
const INK = '#555a60';

/** @param {string} at */
function peak(at) {
  if (at === 'master') return M.masterMeter || 0;
  if (at === 'left' || at === 'right') return M.masterLR?.[at === 'left' ? 0 : 1] || 0;
  if (at.startsWith('pad')) { const [t, pad] = at.slice(3).split('.'); return M.status?.mix?.pads?.[Number(t)]?.[Number(pad)] || 0; }
  return (at.startsWith('bus') ? M.status?.mix?.buses?.[Number(at.slice(3))]?.peak : M.meters[Number(at)]) || 0;
}

/** what can be recorded on: the notes that are played, or a microphone @param {Track} tr */
const records = tr => !tr.free && !tr.freeze;
/** one track is recorded on at a time @param {number} t @param {boolean} [on] @param {(id: string, args: { t: number; value: boolean }, o?: { merge?: string }) => unknown} [run] */
function arm(t, on = !S().tracks[t]?.arm, run = C.exec) {
  const one = { merge:'arm+'+performance.now() };
  S().tracks.forEach((tr, i) => { if (!!tr.arm !== (i === t && on)) run('io.track.arm', { t: i, value: i === t && on }, one); });
}
W.S88DawTracks = g => {
W.S88DawTracks.played = g.X.played;
const { U, nice, color, tint, act, edit, paint } = g, hand = W.S88DawHands(g);

// ======================================================================= the loop
/** some bars of the song that go round while it plays. They stay where they are while the loop is off */
const loop = { from: 0, to: 0, on: false };
let turned = false, was = -1;
const partRange = () => { const s = S().sections[U.k]; return s ? { from: g.secStart(U.k), to: g.secStart(U.k) + g.secBars(s) } : { from: 0, to: 4 }; };
function range() {
  const bars = g.bars();
  if (loop.to <= loop.from || loop.from >= bars) Object.assign(loop, partRange());
  return { from: loop.from, to: Math.min(bars, loop.to) };
}
A.barLoop = {
  on: () => loop.on, range,
  set(r) {
    if (r) Object.assign(loop, { from: Math.max(0, Math.round(r.from * 16) / 16), to: Math.max(1, Math.round(r.to * 16)) / 16, on: true }); else loop.on = false;
    turned = false;
    paint();
  },
};
/** once its last bar plays, the engine is told where to go on at the end of it. It does so to the sample */
function turn() {
  const T = M.transport;
  if (!loop.on || !T?.playing || T.mode !== 'SONG' || U.loop) { turned = false; was = -1; return; }
  const r = range(), bar = (T.posSteps || 0) / 16;
  if (bar < was - 0.25 || bar < r.to - 1 || bar >= r.to) turned = false;
  if (!turned && bar >= r.to - 1 && bar < r.to - 0.02) { turned = true; M.locate({ bar: r.from, at: r.to }); }
  was = bar;
}
M.statusTo.add(turn); addEventListener('pagehide', () => M.statusTo.delete(turn)); // (a page that is hidden draws nothing, and its song goes on)
function toggleLoop() { if (loop.on) C.exec('transport.loopOff'); else C.exec('transport.loopBars', range()); }

// ======================================================================= a head
/** a small button of a head: M, S, a dot for recording, or a sign. on: whether it is lit, null when it does not light */
const key = (cls, k, inside, label, on, go, more) => h('button', { type: 'button', class: 'hb ' + cls, 'data-k': k, 'aria-label': label, title: label,
  'aria-pressed': on == null ? null : String(!!on), onclick: go, ...more }, inside);
/** left, right or the middle. It goes out from its middle, so it is not taken for the volume @param {number} v */
const short = v => { const n = Math.round(v); return !n ? msg('mixer-centre') : msg(n < 0 ? 'mixer-left' : 'mixer-right', { value: Math.abs(n) }); };
/** @param {string} id @param {string} name @param {(string | number)[]} path @param {number} value */
function place(id, name, path, value) {
  const e = slider({ id, song: path.join('.'), label: msg('track-pan-of', { name }), min: -100, max: 100, def: 0, mid: true, value: value || 0, color: INK, about: msg('track-pan'),
    format: g.panText, short, set: g.set(path, 'PAN'), done: paint });
  e.classList.add('pan');
  e.title = msg('track-pan');
  return e;
}
/** @param {string} id @param {string} name @param {(string | number)[]} path @param {number | undefined} value @param {string} c @param {number} [def] */
const volume = (id, name, path, value, c, def = 80) => slider({ id, song: path.join('.'), label: msg('track-volume-of', { name }), max: 100, def: toUp(def), value: toUp(value ?? def), color: c, about: msg('track-volume'),
  step: 0.1, format: (/** @type {number} */ up) => dbText(toLevel(up)), set: (/** @type {number} */ up, /** @type {string | undefined} */ drag) => g.set(path, 'VOLUME')(toLevel(up), drag), done: paint });
/** @param {string} at */
const meter = at => h('i', { class: 'lvl', 'data-m': at, 'aria-hidden': 'true' });
// ---- a track of notes only, which plays another track's instrument: that track has the sound, its effects, its level and its pan
/** the track whose instrument track t plays, -1 when it has one of its own @param {number} t */
const midiInto = t => E.playsInto(S(), t);
/** where its notes go: an instrument of its own, or the one of another track */
function midiMenu(el, t) {
  // (a frozen one is only a recording until it is unfrozen: it says so)
  const into = midiInto(t), ice = k => k !== into && !!S().tracks[k].freeze, why = k => E.whyNotInto(ice(k) ? O.applyAll(S(), [O.set(['tracks', k, 'freeze'], undefined)]) : S(), t, k);
  const can = S().tracks.map((_, k) => k).filter(k => k !== t && !why(k));
  menu(el, [{ head: msg('midi-to') }, { label: msg('midi-own'), on: into < 0, go: () => act('track.playsInto', { t, value: 0 }) },
    ...can.map(k => ({ label: nice(S().tracks[k].name), off: ice(k) && msg('print-frozen'), on: into === k, go: () => act('track.playsInto', { t, value: k + 1 }) })),
    ...into >= 0 ? ['-', openInto(t)] : []], { label: msg('midi-to') });
}
/** the way to the instrument that it plays: its sound, its drums, its effects */
const openInto = t => ({ label: msg('midi-open', { name: nice(S().tracks[midiInto(t)].name) }), go: () => openAt('sound', midiInto(t)) });
/** the button that says where, in the place of the volume and the pan. In a head of a phone it is a sign */
function midiTo(t, at, small) {
  const to = nice(S().tracks[midiInto(t)].name), said = msg('midi-to-of', { name: nice(S().tracks[t].name), to });
  const o = { 'aria-haspopup': 'menu' }, go = e => midiMenu(e.currentTarget, t);
  if (small) return key('midi', at + '.midi', icon('midi', 16), said, null, go, o);
  return h('button', { type: 'button', class: 'midito', 'data-k': at + '.midi', title: said, 'aria-label': said, onclick: go, ...o }, h('i', { 'aria-hidden': 'true' }, '→'), h('span', null, to), icon('down', 12));
}
/** on the track that is played: who plays it */
function midiFrom(t, name) {
  const who = E.handsOf(S(), t);
  return who.length > 0 && key('from', `tr${t}.from`, icon('midi', 16), msg('midi-from-of', { name, who: W.S88L10n.list(who.map(k => nice(S().tracks[k].name))) }), null,
    e => menu(e.currentTarget, [{ head: msg('midi-from') }, ...who.map(k => ({ label: nice(S().tracks[k].name), go: () => choose(k) }))], { label: msg('midi-from') }), { 'aria-haspopup': 'menu' });
}
/** every head is made here, with the same things in the same places */
let put = -1e9; // (when a track was let go of: the click that comes of it is no press)
function headOf({ at, id, cls = '', c, sign, title, number, name, badge, said, on, off, choose, open, more, keys, vol, pan, moves, small, kit, moved, midi, from, takes }) {
  const own = e => !e.target.closest('.hb, .rg, .midito');
  const el = h('div', { ...at, class: 'head' + cls + (midi ? ' midi' : '') + (on ? ' on' : '') + (off ? ' off' : ''), style: { '--c': c, '--tint': tint(c) },
    // (at the keyboard, what is chosen already is opened, as a clip is)
    onpointerdown: takes && (e => { if (own(e)) takes(e, el); }),
    onkeydown: takes && (e => { const by = e.altKey && { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (by && own(e) && takes(e, el, by) !== false) { e.preventDefault(); e.stopPropagation(); } }),
    onclick: e => { if (own(e) && performance.now() - put > 300) if (on && !e.detail && e.target.closest('.name')) open(); else choose(); }, ondblclick: e => { if (own(e)) open(); },
  },
  h('span', { class: 'tile', title }, icon(sign, 18)),
  h('button', { type: 'button', class: 'name', 'data-k': id, 'aria-label': said || name, 'aria-pressed': String(!!on) }, number && h('small', null, number), h('span', { class: moved ? 'moved' : null }, name), badge),
  !small && h('span', { class: 'tools' }, from, kit, moves,
    more && key('more', id + '.menu', icon('more', 16), msg('daw-menu-for', { name }), null, e => more(e.currentTarget), { 'aria-haspopup': 'menu' })),
  h('span', { class: 'keys' + (small && (kit || midi) ? ' three' : '') }, keys, small && (kit || midi)), !small && (midi || vol), !small && !midi && pan, midi ? '' : meter(at['data-t']));
  if (more) W.S88Hold.rests(el, () => more(el.querySelector('.name')));
  return el;
}
/** the tracks whose automation is shown under them, and the drums of a kit (X.laneKey). One that has none is asked what is to move */
const shown = U.lanes ||= new Set();
/** the kits that are open: a row for each of their drums under them here, and a strip for each beside theirs in the mixer */
const kits = U.kits ||= new Set(), everyDrum = U.everyDrum ||= new Set(), openComps = U.comps ||= new Set();
const compSolo = new Map();
const COMP_COLORS = ['#3566bf', '#27855a', '#b8740a', '#b83e80', '#7350bd', '#1b7d90', '#a93a38', '#555a60'];
/** (a track that plays another's drums has none of its own to show) @param {number} t */
const isKit = t => S().tracks[t]?.mode === 3 && midiInto(t) < 0;
/** @param {number} t */
const hasComps = t => { const tr = S().tracks[t]; return tr?.mode === 4 && (tr.comps || []).length > 0; };
/** @param {number} t */
const toggleComps = t => { if (openComps.has(t)) openComps.delete(t); else openComps.add(t); paint(); };
/** @param {number} t @param {string} name */
const compKey = (t, name) => key('kit comps-toggle', `tr${t}.comps`, icon(openComps.has(t) ? 'down' : 'fwd', 16), `${msg('recording-takes')} · ${name}`, openComps.has(t), () => toggleComps(t), { 'aria-expanded': String(openComps.has(t)) });
/** the drums of a kit that the song plays, or that were mixed or are moved by a line, and with every, all that it has @param {number} t @param {boolean} [every] */
function drumsOf(t, every = everyDrum.has(t)) {
  const tr = S().tracks[t];
  if (!tr) return [];
  const n = tr.kit.length, played = new Set(tr.patterns.flatMap(p => p.notes.map(q => ((q.n % n) + n) % n)));
  const all = tr.kit.map((_, k) => k), used = all.filter(k => played.has(k) || g.X.own(t, k).length || !M.padStripPass(tr.kit[k]?.strip) || A.padBit(tr, 'padMute', k) || A.padBit(tr, 'padSolo', k));
  return every || !used.length ? all : used;
}
/** @param {number} t */
const openKit = t => C.exec('track.drums', { t });
/** the kits that are open here and in the mixer, for the command that opens one (ui/os/app/shell.js) */
A.kitsSeen = {
  open: t => kits.has(t),
  set(t, on) { if (on) kits.add(t); else kits.delete(t); paint(); },
};
const kitKey = (t, name, sign = kits.has(t) ? 'down' : 'fwd', at = 'tr' + t) => key('kit', at + '.kit', icon(sign, 16), msg('track-each-drum', { name }), null, () => openKit(t), { 'aria-expanded': String(kits.has(t)) });
/** every track and drum that something moves */
function movedOnes() {
  return S().tracks.flatMap((_, t) => [...(g.X.under(t, 100).length ? [t] : []), ...(isKit(t) ? S().tracks[t].kit.map((_, k) => k).filter(k => g.X.own(t, k).length).map(k => g.X.laneKey(t, k)) : [])]);
}
/** is there a line that moves a bus or the master? */
const songLanes = () => (S().automation || []).some(l => l?.target?.module);
/** all the automation at once: put away, or shown wherever there is some */
A.lanesSeen = {
  any: () => [...shown].some(k => typeof k !== 'string' || kits.has(parseInt(k, 10))) || !U.songLanesOff && songLanes(),
  all(on) {
    shown.clear();
    U.songLanesOff = !on;
    if (on) for (const k of movedOnes()) { shown.add(k); if (typeof k === 'string') kits.add(parseInt(k, 10)); }
    paint();
  },
};
/** what moves in a track, by its lines and its waves: its head says so while they are folded away */
const moving = t => g.moves.lanes(t).map(q => q.name).join(', ');
function lanesOf(el, t, pad = -1) {
  const has = g.X.under(t, 100, pad).length > 0, id = g.X.laneKey(t, pad);
  // (all that moves is in the drums of a kit that is closed: it opens there)
  const inDrums = pad < 0 && !has && isKit(t) ? S().tracks[t].kit.map((_, k) => k).filter(k => g.X.own(t, k).length) : [];
  if (inDrums.length && !shown.has(id)) {
    kits.add(t);
    for (const k of inDrums) shown.add(g.X.laneKey(t, k));
    return paint();
  }
  if (shown.has(id)) shown.delete(id); else shown.add(id);
  paint();
  if (!has && shown.has(id)) setTimeout(() => g.X.laneMenu(document.querySelector(`.surface [data-k="tr${id}.lanes"], .surface [data-k="tr${id}.addlane"]`) || el, t, pad), 60);
}
/** under the lanes of a track or of one of its drums: another, or away with them */
function lanesFoot(t, small, pad = -1) {
  const id = g.X.laneKey(t, pad), high = small ? 48 : 36, name = pad >= 0 ? g.padsOf(S().tracks[t])[pad] : nice(S().tracks[t].name);
  // (the row goes away with what has the keyboard in it: that goes to the row it was under)
  const away = () => { shown.delete(id); paint(); setTimeout(() => (document.querySelector(`.surface [data-k="tr${id}.lanes"]`) || document.querySelector(`.surface [data-k="tr${id}.hear"]`))?.focus(), 60); };
  return { h: high, row: h('div', { class: 'xrow', style: { height: high + 'px' } }), head: h('div', { class: 'rh sub lanesfoot' + (pad >= 0 ? ' deep' : '') },
    midiInto(t) < 0 && h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': `tr${id}.addlane`, 'aria-label': msg('track-add-automation') + ', ' + name, 'aria-haspopup': 'menu', onclick: e => g.X.laneMenu(e.currentTarget, t, pad) }, icon('plus', 14), h('span', null, small ? msg('app-add') : msg('track-add-automation'))),
    h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': `tr${id}.hide`, 'aria-label': msg('track-hide-automation') + ', ' + name, title: msg('track-hide-automation'), onclick: away }, icon('up', 14))) };
}

// ======================================================================= the drums of a kit
const DRUM = { big: 42, small: 48 };
/** @param {number} t @param {number} pad @param {string} cmd @param {string} cls @param {string} words @param {string} said @param {boolean} on */
const padKey = (t, pad, cmd, cls, words, said, on) => key(cls, `tr${t}.${pad}.${cmd}`, words, said, on, () => act('pad.' + cmd, { t, pad }));
/** @param {number} t @param {number} pad @param {string} name */
const padMute = (t, pad, name) => { const tr = S().tracks[t]; return padKey(t, pad, 'mute', 'm', msg('daw-mute-short'), msg('daw-mute-button', { name }), tr ? A.padBit(tr, 'padMute', pad) : false); };
/** @param {number} t @param {number} pad @param {string} name */
const padSolo = (t, pad, name) => { const tr = S().tracks[t]; return padKey(t, pad, 'solo', 's', msg('daw-solo-short'), msg('daw-solo-button', { name }), tr ? A.padBit(tr, 'padSolo', pad) : false); };
/** @param {number} t @param {number} pad */
const chooseDrum = (t, pad) => { U.pad = pad; g.heard(t, pad, 110); choose(t); };
/** the place in the song where a drum's level is, and what puts it there: the drum gets its strip with its first change */
const padLevel = (t, pad) => ({ path: ['tracks', t, 'kit', pad, 'strip', 'level'], value: A.padStrip(S().tracks[t], pad).level, def: 100,
  put: (up, drag) => act('pad.level', { t, pad, value: toLevel(up) }, drag) });
/** a drum's level, for a menu: here, and over its row of notes (ui/daw-notes.js) */
const drumLevel = (t, pad) => { const v = padLevel(t, pad), name = g.padsOf(S().tracks[t])[pad]; return W.S88Plain.range({ id: 'mlv' + g.X.laneKey(t, pad), song: v.path.join('.'), label: msg('daw-level'), about: msg('track-volume-of', { name }), max: 100, step: 0.1, def: toUp(v.def), value: toUp(v.value), color: color(t), format: up => dbText(toLevel(up)), set: v.put, done: paint }); };
/** all that can be done with one drum: how loud it is and where, then mute, solo, its lines and its sound */
function drumMenu(el, t, pad) {
  const tr = S().tracks[t], name = g.padsOf(tr)[pad], id = g.X.laneKey(t, pad);
  const place = W.S88Plain.range({ id: 'mpan' + id, song: ['tracks', t, 'kit', pad, 'strip', 'pan'].join('.'), label: msg('track-pan'), about: msg('track-pan-of', { name }), min: -100, max: 100, def: 0, mid: true, value: A.padStrip(tr, pad).pan || 0, color: INK, format: g.panText, set: (value, drag) => act('pad.pan', { t, pad, value: Math.round(value) }, drag), done: paint });
  menu(el, [{ head: name }, h('div', { class: 'drumset' }, drumLevel(t, pad), place),
    { label: msg('daw-mute'), on: A.padBit(tr, 'padMute', pad), go: () => act('pad.mute', { t, pad }) }, { label: msg('tree-solo'), on: A.padBit(tr, 'padSolo', pad), go: () => act('pad.solo', { t, pad }) }, '-',
    { label: shown.has(id) ? msg('track-hide-automation') : msg('track-automation-of', { name }), sign: 'curve', go: () => lanesOf(el, t, pad) },
    { label: msg('dev-edit-sound'), go: () => { U.pad = pad; openAt('sound', t); } }], { label: name });
}
/** a drum's row: its sign, its level with its name in it, mute, solo, and what moves it */
function drumHead(t, pad, small) {
  const tr = S().tracks[t], name = g.padsOf(tr)[pad], sign = W.S88DrumIcons.of(tr.kit[pad]), id = g.X.laneKey(t, pad), c = color(t), v = padLevel(t, pad);
  const has = g.X.own(t, pad), said = has.map(l => g.X.sayLane(l, true)).join(', '), quiet = A.padBit(tr, 'padMute', pad) || A.padOff(tr, pad);
  const hear = h('button', { type: 'button', class: 'sign', 'data-k': `tr${id}.hear`, title: msg('track-hear-drum', { name }), 'aria-label': msg('track-hear-drum', { name }), 'aria-pressed': String(U.t === t && U.pad === pad), 'aria-haspopup': small ? 'menu' : null,
    onclick: e => { const at = e.currentTarget; chooseDrum(t, pad); if (small) drumMenu(document.querySelector(`.surface [data-k="tr${id}.hear"]`) || at, t, pad); } },
    icon(sign, 18), small && h('span', { class: has.length ? 'moved' : null, title: has.length ? msg('track-automation-moving', { name, what: said }) : null }, name));
  const bar = !small && W.S88Plain.range({ id: 'lv' + id, song: v.path.join('.'), label: name, about: msg('track-volume-of', { name }), max: 100, step: 0.1, def: toUp(v.def), value: toUp(v.value), color: c, format: up => dbText(toLevel(up)), set: v.put, done: paint });
  if (bar) bar.setAttribute('aria-label', msg('track-volume-of', { name }));
  return h('div', { class: 'drumhead' + (U.t === t && U.pad === pad ? ' on' : '') + (quiet ? ' off' : ''), 'data-pad': pad, style: { '--c': c, '--tint': tint(c) },
    oncontextmenu: e => { if (e.defaultPrevented || e.target.closest('.rg')) return; e.preventDefault(); drumMenu(e.currentTarget.querySelector('.sign'), t, pad); } }, hear, bar,
    // (a phone has room for one of the two: the one that is on)
    (!small || !A.padBit(tr, 'padSolo', pad)) && padMute(t, pad, name), (!small || A.padBit(tr, 'padSolo', pad)) && padSolo(t, pad, name),
    !small && key('lanes' + (has.length ? ' has' : ''), `tr${id}.lanes`, icon('curve', 16), has.length ? msg('track-automation-moving', { name, what: said }) : msg('track-automation-of', { name }), shown.has(id), e => lanesOf(e.currentTarget, t, pad)));
}
/** the rows of a kit that is open */
function drumRows(t, wide, small, put, music) {
  const high = small ? DRUM.small : DRUM.big, some = drumsOf(t), more = S().tracks[t].kit.length - drumsOf(t, false).length;
  for (const pad of some) {
    const tr = S().tracks[t];
    const skip = S().sections.map((_, k) => !!((E.scenePads(E.sceneOf(S(), k), t) >> pad) & 1));
    const muted = tr.mute || A.padBit(tr, 'padMute', pad) || A.padOff(tr, pad);
    const open = e => {
      const el = e.currentTarget, r = el.getBoundingClientRect();
      const bar = (e.clientX - r.left) / (r.width / el.offsetWidth) / U.ppb;
      const k = S().sections.findIndex((q, i) => bar >= g.secStart(i) && bar < g.secStart(i) + g.secBars(q));
      U.pad = pad;
      if (k >= 0) openCell(k, t);
    };
    put({ h: high, head: drumHead(t, pad, small),
      drum: { pad: { index: pad, skip }, music, color: color(t), muted },
      row: h('div', { class: 'xrow drumrow', 'data-pad': pad,
        title: msg('track-open-drum', { name: g.padsOf(tr)[pad] }),
        style: { height: high + 'px' }, onclick: open }) });
    if (!shown.has(g.X.laneKey(t, pad))) continue;
    for (const x of g.X.under(t, wide, pad)) { x.head.classList.add('deep'); put(x); }
    put(lanesFoot(t, small, pad));
  }
  if (more > 0) put({ h: small ? 48 : 36, row: h('div', { class: 'xrow', style: { height: (small ? 48 : 36) + 'px' } }), head: h('div', { class: 'rh sub' },
    h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': `tr${t}.moredrums`, 'aria-expanded': String(everyDrum.has(t)), onclick: () => { if (!everyDrum.delete(t)) everyDrum.add(t); paint(); } },
      icon(everyDrum.has(t) ? 'up' : 'down', 14), everyDrum.has(t) ? msg('track-played-drums') : msg('track-more-drums', { count: more }))) });
}
/** inline expandable comp take lanes directly beneath an audio track in Arrange */
function compRows(t, wide, ppb, small, put, papers) {
  const tr = S().tracks[t], comps = tr?.comps || [];
  if (!comps.length) return;
  const TK = W.S88Takes, K = W.S88Clips, Pic = W.S88DawClips?.picture;
  const T = { rate: id => TK?.info(id)?.rate || 48000, len: id => TK?.info(id)?.frames || 0 };
  const ck = K?.clock ? K.clock(S(), M.tempoMap ? M.tempoMap(S()) : null) : null;
  const aud = W.S88DawClips?.compAudition;
  const quietComp = comp => {
    if (aud) { aud.clear(t, comp.id); return; }
    if (!compSolo.has(comp.id)) return;
    compSolo.delete(comp.id);
    C.exec('comp.audition', { id: comp.id }, { at: { track: t }, history: false });
  };
  for (const comp of comps) {
    const headH = small ? 48 : 34, laneH = small ? 48 : 42;
    const compLeft = (comp.at || 0) / 16 * ppb, compW = Math.max(24, (comp.len || 16) / 16 * ppb);
    const flatten = async () => {
      quietComp(comp);
      g.say(msg('recording-making-it-one-clip'));
      try {
        const ok = await C.exec('comp.flatten', { id: comp.id }, { at: { track: t } });
        if (ok !== false) g.say(msg('recording-one-clip-now-undo-brings-the'));
      } catch (e) { g.say(msg('recording-that-did-not-work', { error: String(e?.message || e) })); }
      paint();
    };
    const remove = () => {
      quietComp(comp);
      C.exec('comp.remove', { id: comp.id }, { at: { track: t } });
      paint();
    };
    put({
      h: headH,
      head: h('div', { class: 'rh sub comphead', 'data-comp': comp.id, style: { '--c': color(t), '--tint': tint(color(t)) } },
        h('span', { class: 'comp-name', title: comp.name || msg('recording-takes') }, comp.name || msg('recording-takes')),
        h('span', { class: 'comp-actions' },
          h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': `comp.${comp.id}.flatten`, onclick: flatten }, msg('recording-make-one-clip')),
          h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': `comp.${comp.id}.remove`, onclick: remove }, msg('recording-delete-the-takes')))),
      row: h('div', { class: 'xrow compbar', 'data-comp': comp.id, style: { height: headH + 'px', width: wide + 'px' } },
        h('span', { class: 'comp-span', style: { left: compLeft + 'px', width: compW + 'px', '--c': color(t) } },
          `${comp.name || msg('recording-takes')} · ${comp.lanes.length}`)),
    });
    const solo = aud ? aud.lane(comp.id) : (compSolo.has(comp.id) ? compSolo.get(comp.id) : -1);
    comp.lanes.forEach((lane, i) => {
      const lc = COMP_COLORS[(lane.col || 0) % COMP_COLORS.length], isSolo = solo === i;
      const cv = h('canvas', { 'aria-hidden': 'true' }), swipeEl = h('i', { class: 'comp-swipe', hidden: true });
      const drawLane = () => {
        if (!cv.isConnected || !Pic || !TK || !K || !ck) return;
        const w = Math.max(1, Math.min(2048, Math.round(compW))), ht = Math.max(12, laneH - 6);
        cv.width = w; cv.height = ht;
        const ctx = cv.getContext('2d');
        if (!ctx) return;
        ctx.clearRect(0, 0, w, ht);
        ctx.fillStyle = 'rgba(255,255,255,.72)';
        ctx.fillRect(0, 0, w, ht);
        const xOf = q => q * w / Math.max(1e-6, comp.len);
        ctx.fillStyle = lc;
        ctx.globalAlpha = 0.24;
        (comp.parts || []).forEach((part, j) => {
          if (part.lane === i) {
            const q0 = part.q, q1 = comp.parts[j + 1]?.q ?? comp.len;
            ctx.fillRect(xOf(q0), 0, Math.max(1, xOf(q1) - xOf(q0)), ht);
          }
        });
        ctx.globalAlpha = 1;
        if (TK.info(lane.media)) {
          const fake = { media: lane.media, at: comp.at, from: lane.from, lock: comp.lock, bpm: comp.bpm };
          const G = K.geo(fake, T, ck);
          Pic.wave(ctx, fake, G, 0, w, 0, ht, v => comp.at + v * comp.len / w, w, lc);
        }
      };
      papers.push(drawLane);
      const audition = (/** @type {Event} */ e) => {
        let next;
        if (aud) { next = aud.toggle(t, comp, i, g); }
        else {
          next = compSolo.get(comp.id) === i ? -1 : i;
          if (next < 0) compSolo.delete(comp.id); else compSolo.set(comp.id, next);
          C.exec('comp.audition', { id: comp.id, ...(next < 0 ? {} : { lane: next }) }, { at: { track: t }, history: false });
          g.say(next < 0 ? msg('recording-the-parts-you-chose-play') : msg('recording-plays-alone', { name: lane.name }));
        }
        if (e?.currentTarget instanceof Element) {
          e.currentTarget.setAttribute('aria-pressed', String(next === i));
          e.currentTarget.classList.toggle('on', next === i);
        }
        paint();
      };
      const chooseLane = (from, to) => {
        quietComp(comp);
        const args = from == null ? { id: comp.id, lane: i } : { id: comp.id, lane: i, from, to };
        C.exec('comp.choose', args, { at: { track: t } });
        paint();
      };
      let swipe = null;
      const frac = e => {
        const r = seg.getBoundingClientRect();
        return clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1);
      };
      const seg = h('div', {
        class: 'comp-seg',
        tabindex: 0,
        role: 'button',
        'aria-label': `${comp.name || msg('recording-takes')} ${lane.name}`,
        'data-k': `comp.${comp.id}.lane.${i}`,
        'data-comp': comp.id,
        'data-lane': i,
        style: { left: compLeft + 'px', width: compW + 'px', '--lc': lc },
        onpointerdown: e => {
          if (!e.isPrimary || e.button || W.S88Hold?.several) return;
          swipe = { id: e.pointerId, start: frac(e) };
          seg.setPointerCapture?.(e.pointerId);
          swipeEl.hidden = false;
          swipeEl.style.left = (swipe.start * 100) + '%';
          swipeEl.style.width = '0%';
        },
        onpointermove: e => {
          if (!swipe || e.pointerId !== swipe.id) return;
          const now = frac(e), lo = Math.min(swipe.start, now), hi = Math.max(swipe.start, now);
          swipeEl.style.left = (lo * 100) + '%';
          swipeEl.style.width = ((hi - lo) * 100) + '%';
        },
        onpointerup: e => {
          if (!swipe || e.pointerId !== swipe.id) return;
          const startQ = swipe.start * comp.len, endQ = frac(e) * comp.len;
          swipe = null; swipeEl.hidden = true;
          if (Math.abs(endQ - startQ) > 0.02) chooseLane(Math.min(startQ, endQ), Math.max(startQ, endQ));
          else chooseLane();
        },
        onpointercancel: e => {
          if (swipe?.id === e.pointerId) { swipe = null; swipeEl.hidden = true; }
        },
        onkeydown: e => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); chooseLane(); }
        },
      }, cv, swipeEl);
      put({
        h: laneH,
        head: h('div', { class: 'rh sub comp-lane-head', 'data-comp': comp.id, 'data-lane': i, style: { '--c': color(t), '--lc': lc } },
          h('button', {
            type: 'button',
            class: 'lamp comp-audition' + (isSolo ? ' on' : ''),
            'data-k': `comp.${comp.id}.lane.${i}.audition`,
            'aria-pressed': String(isSolo),
            title: lane.name,
            style: { '--l': lc },
            onclick: audition,
          }, lane.name)),
        row: h('div', { class: 'xrow comprow', 'data-comp': comp.id, 'data-lane': i, style: { height: laneH + 'px', width: wide + 'px' } }, seg),
      });
    });
  }
}
/** whether what is played, or what a microphone hears, is written down now */
const recording = () => !!M.transport?.rec || M.audioRec?.state > 0;
/** Record, in the bar: on the track that is ready for it, or the chosen one. A sound's notes go into the part that goes round, a recording along the song */
async function record() {
  if (recording()) {
    if (M.audioRec?.state > 0) { C.exec('audio.recStop'); if (g.playing()) C.exec('transport.stop'); } else await W.S88DawRecord.notes(g);
    return paint();
  }
  const ready = S().tracks.findIndex(tr => tr.arm), t = ready >= 0 ? ready : U.t, tr = S().tracks[t];
  if (!records(tr)) return g.say(msg('track-cannot-record', { name: nice(tr.name) }));
  if (t !== U.t) choose(t);
  if (tr.mode !== 4) return W.S88DawRecord.notes(g);
  const from = Math.floor(g.where());
  if (g.playing()) C.exec('transport.stop');
  M.start();
  M.transport.mode = 'SONG';
  if (!await C.exec('audio.record', { from, count: 1 }, { at: { track: t } })) return g.say(msg('recording-it-can-t-record-here'));
  g.say(msg('recording-counting-in'));
  paint();
}
const mute = (t, name, tr) => key('m', `tr${t}.mute`, msg('daw-mute-short'), msg('daw-mute-button', { name }), tr.mute, () => act('track.mute', { t }));
const solo = (t, name, tr) => key('s', `tr${t}.solo`, msg('daw-solo-short'), msg('daw-solo-button', { name }), tr.solo, () => act('track.solo', { t }));
const armed = (t, name, tr) => records(tr) ? key('r', `tr${t}.arm`, h('u'), msg('track-arm', { name }), tr.arm, () => arm(t)) : h('i', { class: 'hb gap' });
function head(t, small) {
  const tr = S().tracks[t], name = nice(tr.name), T = ['tracks', t], midi = midiInto(t) >= 0, sound = midi ? { id: 'midi', name: msg('midi-only') } : SI.of(tr);
  const unplugged = W.S88Tabletop?.seq?.unplugged(S(),t);
  const badge = unplugged ? h('em', { class:'ff-badge' }, msg('seq-unplugged')) : midi ? h('em', { class: 'ff-badge notes' }, 'MIDI') : tr.freeze ? h('em', { class: 'ff-badge' }, W.S88Performance.frozen(tr)) : tr.free && W.S88DawFreeForm ? h('em', { class: 'ff-badge' }, W.S88DawFreeForm.timeBaseBadge(tr.timeBase)) : tr.host?.id === 'stand' ? h('em', { class: 'ff-badge', title: msg('stand-plays', { name: tr.host.name }) }, msg('stand-room')) : null;
  return headOf({ at: { 'data-t': t }, id: 'tr' + t, c: color(t), sign: sound.id, title: sound.name, number: t + 1, name, badge, small, moved: small && !midi && !!moving(t),
    midi: midi && midiTo(t, 'tr' + t, small), from: !small && midiFrom(t, name), said: g.trackSaid(t), on: U.t === t && !U.bus, off: tr.mute, choose: () => soundOf(t), open: () => openAt('sound', t), more: el => g.trackMenu(el, t),
    // (what moves a sound does nothing here, unless a line was there before)
    moves: (!midi || !!moving(t)) && key('lanes' + (moving(t) ? ' has' : ''), `tr${t}.lanes`, icon('curve', 16), midi ? msg('midi-lane-idle', { to: nice(S().tracks[midiInto(t)].name) }) : moving(t) ? msg('track-automation-moving', { name, what: moving(t) }) : msg('track-automation-of', { name }), shown.has(t), e => lanesOf(e.currentTarget, t)),
    kit: isKit(t) ? kitKey(t, name) : hasComps(t) ? compKey(t, name) : false,
    takes: (e, el, by) => by ? moveTrack(t, t + by, true) : pull(e, t, el),
    keys: [mute(t, name, tr), solo(t, name, tr), !small && armed(t, name, tr)],
    vol: volume('lv' + t, name, [...T, 'level'], tr.level, color(t)), pan: place('pn' + t, name, [...T, 'pan'], tr.pan) });
}
// ======================================================================= the order of the tracks
/** What is open or chosen goes with its track, whoever moved it: the hand, a key, Undo or a script */
W.S88Doc.listeners.push((why, ops) => {
  if (why === 'load' || (ops || []).some(o => o.op === 'set' && (!o.path || o.path.length === 0))) {
    for (const set of [kits, everyDrum, shown, openComps]) set.clear();
    W.S88DawClips?.compAudition?.clearAll?.();
    compSolo.clear();
    return;
  }
  for (const o of ops || []) {
    if (!o.path || o.path.length !== 1 || o.path[0] !== 'tracks') continue;
    if (o.op === 'move') {
      const from = o.at, to = o.to;
      const goes = t => t === from ? to : from < t && t <= to ? t - 1 : to <= t && t < from ? t + 1 : t;
      const renamed = k => String(k).replace(/^\d+/, n => String(goes(+n)));
      A.U.track = U.t = goes(U.t);
      if (U.mark) U.mark.t = goes(U.mark.t);
      hand.follows(goes);
      W.S88Moving?.follows(goes);
      if (A.U.roll?.selKey) A.U.roll.selKey = renamed(A.U.roll.selKey);
      for (const set of [kits, everyDrum, shown, openComps]) {
        const all = [...set];
        set.clear();
        for (const k of all) set.add(typeof k === 'number' ? goes(k) : renamed(k));
      }
    } else if (o.op === 'splice') {
      const at = o.at, del = o.n || 0, add = (o.items || []).length, delta = add - del;
      /** @param {number} t */
      const mapIdx = t => t < at ? t : t < at + del ? -1 : t + delta;
      for (const set of [kits, everyDrum, shown, openComps]) {
        const all = [...set];
        set.clear();
        for (const k of all) {
          if (typeof k === 'number') {
            const next = mapIdx(k);
            if (next >= 0) set.add(next);
          } else {
            const m = /^(\d+)(.*)$/.exec(String(k));
            if (!m || m[1] == null) set.add(k);
            else {
              const next = mapIdx(+m[1]);
              if (next >= 0) set.add(next + (m[2] ?? ''));
            }
          }
        }
      }
    }
  }
});
/** a track goes to another place in the list */
function moveTrack(from, to, keys) {
  if (to < 0 || to >= S().tracks.length || to === from) return false;
  if (act('track.move', { from, to }) === false) return false;
  paint();
  if (keys) document.querySelector(`.surface .head[data-t="${to}"] .name`)?.focus();
}
/** a track taken by its head: a line shows where it will stand. A finger scrolls the song, and takes only the track that is chosen already */
function pull(e, t, el) {
  const box = el.closest('.surface'), left = el.parentNode, all = [...left.querySelectorAll(':scope > .head[data-t]')];
  if (e.button || all.length < 2 || e.pointerType === 'touch' && (U.bus || U.t !== t)) return;
  const x0 = e.clientX, y0 = e.clientY, scroll0 = box.scrollTop, arr = box.querySelector('.arr');
  const line = h('div', { class: 'guide lies', 'aria-hidden': 'true' }), off = () => { line.remove(); el.classList.remove('going'); el.style.transform = ''; };
  // (where every track begins as it is taken, with the rows of its drums and its lines, and where the last of them ends)
  const top = arr.getBoundingClientRect().top, scale = el.getBoundingClientRect().height / el.offsetHeight || 1;
  const tops = all.map(q => q.getBoundingClientRect().top - top);
  let last = all.at(-1);
  while (last.nextElementSibling?.matches('.drumhead, .rh')) last = last.nextElementSibling;
  tops.push(last.getBoundingClientRect().bottom - top);
  let to = -1;
  W.S88Hold.start(e, { waits: true,
    move(ev) {
      const dy = ev.clientY - y0;
      if (to < 0 && (Math.abs(dy) < 5 || Math.abs(dy) < Math.abs(ev.clientX - x0))) return;
      P.dragging = true;
      const y = ev.clientY - arr.getBoundingClientRect().top, gap = all.filter((_, i) => y > (tops[i] + tops[i + 1]) / 2).length;
      to = gap > t ? gap - 1 : gap;
      line.style.top = tops[gap] / scale - 1.5 + 'px';
      if (!line.parentNode) arr.append(line);
      el.classList.add('going');
      el.style.transform = `translateY(${(dy + box.scrollTop - scroll0) / scale}px)`;
      const v = box.getBoundingClientRect();
      if (ev.clientY > v.bottom - 24) box.scrollTop += 10; else if (ev.clientY < v.top + 90) box.scrollTop -= 10;
    },
    end() { off(); if (to < 0) return; put = performance.now(); if (to !== t) moveTrack(t, to); else paint(); },
    cancel() { off(); if (to >= 0) put = performance.now(); paint(); },
  });
}
// ======================================================================= what is chosen, and what opens
/** a track chosen. What is open under the song follows it, and nothing opens by itself */
function choose(t) {
  U.bus = null;
  if (U.t !== t) { U.t = t; U.pad = 0; U.sel = []; U.modOpen = null; }
  if (U.mark?.t !== t) U.mark = null;
  A.U.track = t;
  if (['chords', 'video'].includes(U.tab)) U.tab = 'sound';
  paint();
}
/** a track chosen by its head: its instrument is shown under the song, or that of the track that it plays */
function soundOf(t) {
  const into = midiInto(t), of = into < 0 ? t : into;
  if (U.t !== t) U.pad = 0;
  U.mark = U.mark?.t === t ? U.mark : null;
  U.seek = 'device' + of;
  openAt('sound', t);
}
/** the part whose clip of this track is open under the song: the one there is, or else the one at the playhead, or the next */
function partOf(t, k = U.k) {
  const l = S().sections.map((_, j) => j).filter(j => g.patAt(j, t) >= 0);
  if (!l.length || l.includes(k)) return k;
  const now = E.sectionAt(S(), g.where())?.k ?? k;
  return l.find(j => j >= now) ?? l.at(-1);
}
/** the clip that is open is one there is, and is the one that is marked */
function mend() {
  const tr = S().tracks[U.t];
  if (U.tab !== 'notes' || U.shut || U.bus || !tr || tr.mode === 4) return;
  const k = partOf(U.t);
  if (k !== U.k) { U.k = k; U.sel = []; }
  if (U.mark?.t === U.t && E.sectionAt(S(), Math.floor(U.mark.at + 1e-6))?.k === k) return;
  const from = g.secStart(k), first = hand.clips(U.t).find(c => c.to > from && c.from < from + g.secBars(S().sections[k]));
  U.mark = { t: U.t, at: Math.max(from, first?.from ?? from) };
}
function chooseCell(k, t) {
  if (U.k !== k || U.t !== t) U.sel = [];
  // (an empty place is chosen on the song. What is open under it stays with a clip)
  Object.assign(U, { bus: null, t, mark: { t, at: g.secStart(k) } }, g.patAt(k, t) >= 0 || U.tab !== 'notes' ? { k } : {});
  A.U.track = t;
  if (!g.playing()) g.goBar(g.secStart(k));
  paint();
}
/** the place under the song, at one of its tabs */
function openAt(tab, t) {
  // (its effects, its tone and its channel are in FX)
  if (tab === 'sound' && /^(fx|padfx|labs|eq|channel)/.test(U.seek || '')) tab = 'effects';
  if (tab === 'mods') {
    tab = 'sound';
    if (t != null) U.modOpen = { t, pad: U.pad, src: 2 };
  }
  U.bus = null;
  if (t != null) {
    if (U.t !== t) { U.sel = []; if (U.modOpen && U.modOpen.t !== t) U.modOpen = null; }
    A.U.track = U.t = t;
  }
  U.tab = tab;
  U.shut = false;
  paint();
}
/** the devices of a bus or the master */
function openBus(id) { Object.assign(U, { bus: id, tab: 'sound', shut: false }); paint(); }
/** a clip opened: its notes, or its wave. An empty place gets a clip first */
function openCell(k, t) {
  if (S().tracks[t].mode === 4) return openAt(S().tracks[t].clips?.length?'notes':'sound', t);
  if (g.patAt(k, t) < 0 && !act('cell.newNotes', { k, t })) return;
  chooseCell(k, t);
  openAt('notes', t);
}
/** a clip opened, whichever it is */
function openClip(c) {
  hand.choose(c, c.i == null ? Math.max(c.from, U.mark?.at ?? c.from) : c.from);
  openAt('notes', c.t);
}
const again = k => S().sections.filter(y => y.scene === S().sections[k].scene).length > 1;
/** An empty place pressed: a new clip stands there at once, for that place alone. The list beside it has the track's other clips,
 * and one of them comes in its stead: the new one was never made, so either way it is one step to undo */
function fillCell(k, t) {
  const made = { k, t, alone: again(k) }, old = usedOf(t);
  if (!act('cell.newNotes', { ...made, open: false })) return chooseCell(k, t);
  chooseCell(k, t);
  if (!old.length && !hand.kept) return;
  // (a second press opens its notes, and finds no list in its way)
  const wait = setTimeout(() => { removeEventListener('pointerdown', no, true); others(made, old); }, 280), no = () => clearTimeout(wait);
  addEventListener('pointerdown', no, { capture: true, once: true });
}
/** the list beside a clip that was just MADE */
function others(made, old) {
  const { k, t } = made, el = document.querySelector(`#daw [data-k="c${k}.${t}"]`); if (!el || g.patAt(k, t) < 0) return;
  const instead = go => () => { C.exec('edit.undo'); go(); chooseCell(k, t); };
  menu(el, [
    { head: msg('track-new-clip-added') },
    { label: msg('track-edit-its-notes'), go: () => openAt('notes', t) },
    { label: msg('track-leave-it-empty'), go: instead(() => {}) },
    ...hand.kept ? [{ label: msg('track-paste-instead'), go: instead(() => hand.paste(g.secStart(k), t)) }] : [],
    ...old.length ? [{ head: msg('track-or-use-one') }] : [],
    ...old.map(x => ({ label: nice(x.q.name), go: instead(() => { if (act('cell.set', { ...made, p: x.i })) g.say(msg('track-clip-put', { clip: nice(x.q.name), part: g.secName(k) })); }) })),
  ], { label: msg('track-clip') });
}
/** the clips of a track that have notes */
const usedOf = t => S().tracks[t].patterns.map((q, i) => ({ q, i })).filter(x => x.q.notes.length);
/** the menu of an empty place on a track: a new clip, the one that is kept, or one of the track's own */
function cellMenu(el, k, t) {
  const tr = S().tracks[t], used = usedOf(t);
  menu(el, [
    { label: msg('track-new-clip'), go: () => openCell(k, t) },
    ...hand.kept ? [{ label: msg('hands-paste'), go: () => hand.paste(g.secStart(k), t) }] : [],
    ...used.length ? [{ head: msg('track-clips-of', { name: nice(tr.name) }) }] : [],
    ...used.map(x => ({ label: nice(x.q.name),
      go: () => { if (act('cell.set', { k, t, p: x.i, alone: again(k) })) chooseCell(k, t); } })),
  ], { label: msg('track-clip') });
}

// ======================================================================= the ruler
const barAt = (e, el) => { const r = el.getBoundingClientRect(); return (e.clientX - r.left) / (r.width / el.offsetWidth || 1) / U.ppb; };
/** so many bars as a place on the page, and so many px beside it. The ruler follows the picture at every step */
const inBars = (/** @type {number} */ bars, px = 0) => px ? `calc(var(--bar) * ${bars} + ${px}px)` : `calc(var(--bar) * ${bars})`;
/** what the ruler has room for: the bars from one number to the next, and from one line to the next */
/** @param {number} ppb */
function marksAt(ppb) {
  // (counted in the song's own bars, as the display counts them: three quarters of a 4/4 bar in 3/4)
  const one = own(), step = ([1, 2, 4, 8, 16, 32, 64].find(n => n * one * ppb >= 38) || 128) * one;
  // (a line for each beat where there is room, or for each bar, or for each four of them)
  return { step, fine: ppb >= 36 ? window.S88Piece.metre(S()).beat / 16 : ppb * one >= 9 ? one : one * 4 };
}
/** The loop over the bars, the bars and their beats, and the parts of the song. It is made again only when it has room for more or
 * less, not for each step of a zoom. flags: what the parts have room for */
/** @param {{ step: number, fine: number }} marks @param {Flag[]} flags @param {HTMLElement} box */
function ruler({ step }, flags, box, preview) {
  const s = S(), bars = g.bars(), one = own();
  const numbers = h('div', { class: 'nums', 'data-k': 'bars', title: msg('track-press-to-go-there'), onpointerdown: scrub,
    role: 'slider', tabindex: 0, 'aria-label': msg('track-where-it-plays'), 'aria-valuemin': 1, 'aria-valuemax': Math.ceil(bars / one), ...atBar(), onkeydown: stepBars,
    onfocus: e => { for (const [k, v] of Object.entries(atBar())) e.currentTarget.setAttribute(k, v); },
    style: { width: inBars(bars) } });
  let spacing = 0;
  const count = (/** @type {number} */ by) => {
    if (spacing === by) return;
    spacing = by;
    numbers.replaceChildren();
    for (let b = 0; b < bars; b += by)
      numbers.append(h('span', { style: { left: inBars(b, 5) } }, String(Math.round(b / one) + 1)));
  };
  count(step);
  const small = box.clientWidth < SMALL;
  const el = h('div', { class: 'ruler', style: { height: rulerHigh(box) + 'px' } },
    loopBar(preview), numbers, parts(flags, small),
    h('span', { class: 'secheld', 'aria-hidden': 'true', hidden: true, style: { left: headWide(box) + 'px' } }),
    h('button', { type: 'button', class: 'pl-b pl-q addsec', 'data-k': 'addsec', 'aria-label': msg('districts-add-part'), title: msg('districts-add-part'), style: { left: inBars(bars, 6) },
      onclick: () => { const k = s.sections.length - 1; if (act('section.copy', { k })) { U.k = k + 1; paint(); } } }, icon('plus', 16)));
  g.marks.ruler(el, inBars);
  const labels = [...el.querySelectorAll('.sec')].map(button => button.querySelector('span'));
  const menu = el.querySelector('.secmore');
  const fit = (/** @type {Flag[]} */ list, /** @type {number} */ by) => {
    count(by);
    labels.forEach((label, i) => {
      const word = list[i]?.word || '';
      if (label && label.textContent !== word) label.textContent = word;
    });
  };
  const move = (/** @type {number} */ scale, /** @type {Flag} */ part) => {
    el.style.setProperty('--bar', scale + 'px');
    if (!menu || !part) return;
    menu.toggleAttribute('hidden', !part.menu);
    if (small && part.menu) {
      const { left, width } = menuPlace(part, true);
      menu.setAttribute('style', `left: ${left}; width: ${width}`);
    }
  };
  return Object.assign(el, { fit, move });
}
/** how long the song's own bar is, where 1 is sixteen steps */
const own = () => window.S88Piece.metre(S()).bar / 16;
const atBar = (b = Math.floor(g.where() / own() + 1e-6)) => ({ 'aria-valuenow': b + 1, 'aria-valuetext': msg('hands-bar', { at: b + 1 }) });
/** the same with the keys: a bar at a time, four with Page Up and Page Down, and to either end */
function stepBars(e) {
  const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -4, PageUp: 4, Home: -Infinity, End: Infinity }[e.key];
  if (!by || e.metaKey || e.ctrlKey || e.altKey) return;
  e.preventDefault();
  e.stopPropagation();
  g.goBar(clamp(Math.floor(g.where() / own() + 1e-6) + by, 0, Math.ceil(g.bars() / own()) - 1) * own());
  paint();
}
/** pressed or dragged along, the song is at that bar */
function scrub(ev) {
  if (ev.button) return;
  const el = ev.currentTarget;
  let last = -1;
  // (while it plays it goes on from the start of a bar)
  const to = e => { const u = g.playing() ? own() : hand.unit(), b = clamp(Math.floor(barAt(e, el) / u + 0.02) * u, 0, g.bars() - u); if (b !== last) { last = b; g.goBar(b); } };
  if (W.S88Hold.start(ev, { move: to, end: paint, cancel: paint })) to(ev);
}
/** the loop: drawn by dragging, moved by its middle, made longer or shorter at its ends, and pressed to turn it on or off */
function loopBar(preview) {
  const r = range(), bar = h('div', { class: 'lp' + (loop.on ? ' on' : ''), 'data-k': 'loop.bar', role: 'button', tabindex: 0, 'aria-pressed': String(loop.on),
    'aria-label': msg('track-loop-said', { from: Math.round(r.from / own()) + 1, to: Math.round(r.to / own()) }), title: msg('track-loop-about') }, h('i', { 'data-end': 'from' }), h('i', { 'data-end': 'to' }));
  const lay = (/** @type {{ from: number, to: number }} */ q) => { bar.style.left = inBars(q.from); bar.style.width = `max(6px, ${inBars(q.to - q.from)})`; };
  lay(r);
  bar.onkeydown = e => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key], press = e.key === 'Enter' || e.key === ' ';
    if (!d && !press) return;
    e.preventDefault();
    e.stopPropagation();
    if (press) return toggleLoop();
    const u = own(), q = range(), long = q.to - q.from, from = clamp(q.from + d * u, 0, g.bars() - long);
    Object.assign(loop, e.shiftKey ? { from: q.from, to: clamp(q.to + d * u, q.from + u, g.bars()) } : { from, to: from + long });
    paint();
  };
  const strip = h('div', { class: 'loops', 'data-k': 'loops', style: { width: inBars(g.bars()) }, onpointerdown: ev => {
    if (ev.button) return;
    const { end } = ev.target.dataset, mine = ev.target === bar || !!end, x0 = barAt(ev, strip), r0 = range(), long = r0.to - r0.from, bars = g.bars(), u = own(), near = v => Math.round(v / u) * u;
    let now = r0, moved = false;
    const move = e => {
      const x = clamp(barAt(e, strip), 0, bars), least = Math.floor(Math.min(x0, x) / u) * u;
      if (!moved && Math.abs(x - x0) * U.ppb < 4) return;
      moved = true;
      // (an end goes as far as the hand does, wherever on it the hand is)
      if (end === 'from') now = { from: clamp(near(r0.from + x - x0), 0, r0.to - u), to: r0.to };
      else if (end === 'to') now = { from: r0.from, to: clamp(near(r0.to + x - x0), r0.from + u, bars) };
      else if (mine) { const from = clamp(near(r0.from + x - x0), 0, bars - long); now = { from, to: from + long }; }
      else now = { from: least, to: Math.max(least + u, Math.ceil(Math.max(x0, x) / u - 0.1) * u) };
      bar.classList.add('on');
      lay(now);
      preview(now);
    };
    W.S88Hold.start(ev, { move, cancel: paint, end() { if (moved) C.exec('transport.loopBars', now); else if (mine) toggleLoop(); } });
  } }, bar);
  return strip;
}
/** whether the song is stopped at just this bar. Then a short part on a phone is all menu; else a press on it goes there, and a long one has the menu */
const stands = from => !g.playing() && Math.abs(g.where() - from) < 1e-3;
/** A part pressed: the song goes there, also while it plays (from the next bar, and until then the part shows that it is coming).
 * True when the song stands there already and the press was for the menu */
function goPart(k, from, again, key) {
  const on = g.playing();
  if (again && stands(from) || key && !on) return true; // (from the keyboard the chosen one has its menu wherever the song stands)
  U.k = k; U.mark = null; U.next = on ? k : null;
  g.goBar(from); paint();
  return false;
}
/** what each part has room for at so many px a bar: its name or some of it, and its menu, beside the name or, on a phone, under it */
/** @typedef {{ more: boolean, less: number, from: number, to: number, run: boolean, menu: boolean, whole: boolean, word: string }} Flag */
/** Adjacent parts with the same name share one label. Save its end in bars.
 * @param {number[]} began */
function partsOf(began) {
  const list = S().sections.map((x, k) => {
    const from = began[k] ?? 0, to = from + g.secBars(x);
    return { from, to, name: g.secName(k), end: to, more: false, run: false };
  });
  for (let i = list.length - 1; i > 0; --i) {
    const q = list[i], before = list[i - 1];
    if (!q || !before || q.name !== before.name) continue;
    before.end = q.end;
    before.run = q.more = true;
  }
  return list;
}
/** @param {number} ppb @param {ReturnType<typeof partsOf>} list
 * @param {boolean} small @returns {Flag[]} */
function flagsAt(ppb, list, small) {
  return list.map(({ from, to, end, name, more, run }, k) => {
    const on = U.k === k, less = run ? 0 : 1, wide = (to - from) * ppb - less;
    const whole = more ? '' : g.fitted(name, (end - from) * ppb);
    // The menu sits under the name on a phone. Elsewhere it gives way
    // when the name beside it would be only one letter.
    const fits = on && !small && g.fitted(name, wide - MORE);
    const beside = fits && (fits.length > 1 || fits === whole) ? fits : '';
    const menu = on && (small ? wide >= (stands(from) ? 24 : 88) : more ? wide >= MORE : !!beside);
    return { more, less, from, to, run, menu, whole: wide < 88,
      word: more ? '' : menu && !small ? beside : whole };
  });
}
/** @param {Flag} flag @param {boolean} small */
function menuPlace({ from, to, less, whole }, small) {
  if (!small) return { left: inBars(to, -less - MORE), width: MORE + 'px' };
  return whole ? { left: inBars(from, less), width: inBars(to - from, -less) }
    : { left: inBars(to, -44), width: '44px' };
}
/** the parts as flags along the bars. Those of one name in a row have it once. Pressed twice, a part is the loop. The chosen one has
 * its menu at its end; with a finger, or at the keyboard, pressing what is chosen opens it, as it does a clip */
/** @param {Flag[]} flags @param {boolean} small */
function parts(flags, small) {
  const s = S(), name = (/** @type {number} */ k) => g.secName(k), began = flags.map(f => f.from);
  return h('div', { class: 'parts', style: { width: inBars(g.bars()) } }, flags.map((flagged, k) => {
    const x = s.sections[k], { more, less, from, to, run, word } = flagged, long = to - from, on = U.k === k;
    const menuOf = () => {
      if (U.k !== k) { U.k = k; paint(); }
      const el = document.querySelector(`.parts [data-k="sec${k}.menu"]:not([hidden])`) || document.querySelector(`.parts [data-k="sec${k}"]`);
      if (el instanceof HTMLElement) { el.focus({ preventScroll: true }); g.secMenu(el, k); }
    };
    const flag = h('button', { type: 'button', class: 'sec' + (more ? ' again' : '') + (run ? ' run' : '') + (U.next === k ? ' next' : ''),
      'data-k': 'sec' + k, 'aria-pressed': String(on), title: msg('daw-bars', { part: name(k), value: long }), 'aria-haspopup': on ? 'menu' : null,
      'aria-label': msg('surface-part-said', { name: name(k), index: k + 1, bar: from + 1, count: long }),
      style: { left: inBars(from), width: inBars(long, -less) },
      onpointerdown: (/** @type {PointerEvent} */ e) => hand.pressPart(e, k, began),
      onclick: (/** @type {MouseEvent} */ e) => { if (hand.wasDragged()) return; if (goPart(k, from, U.k === k && touch(), U.k === k && !e.detail)) menuOf(); },
      ondblclick: () => { if (!touch()) C.exec('transport.loopBars', { from, to }); } }, more ? '' : h('span', null, word));
    W.S88Hold.rests(flag, menuOf);
    return [flag, on && h('button', { type: 'button', class: 'hb secmore', 'data-k': 'sec' + k + '.menu', 'aria-haspopup': 'menu',
      'aria-label': msg('daw-menu-for', { name: name(k) }), title: msg('daw-menu-for', { name: name(k) }), style: menuPlace(flagged, small), hidden: !flagged.menu,
      onpointerdown: (/** @type {PointerEvent} */ e) => hand.pressPart(e, k, began, flag), onclick: () => { if (!hand.wasDragged()) menuOf(); } }, icon('more', 16)),
    h('i', { class: 'grip', 'data-k': 'grip' + k, title: msg('daw-drag-to-make-longer-or-shorter', { part: name(k) }), style: { left: inBars(to, -7) },
      onpointerdown: (/** @type {PointerEvent} */ ev) => g.X.stretch(ev, x.bars, U.ppb * (x.repeat || 1), (/** @type {number} */ b) => act('section.bars', { k, bars: b })) })];
  }));
}

// ======================================================================= the clips
/** @param {Song} s @param {number} t */
function musicOf(s, t) {
  const tr = s.tracks[t];
  if (!tr) return;
  const pads = tr.mode === 3 ? (tr.kit?.length || 8) : 0;
  const figures = (A.roomFigures?.(s, t) || []).map(sq => ({
    name: sq.title + ' (' + sq.summary + ')', kind: sq.kind,
    cycles: (left, right) => A.figureCycles(sq, left, right)
  }));
  return W.S88DawPicture.track(K.clips(s, t), K.steps(tr), pads, first => {
    const live = tr.patterns[first.p]?.transform?.live ||
      (s.transformLinks?.length && A.transforms.activeLinkFor(s, t, first.p));
    return nice(first.name) + (live ? ' · ' + msg('tx-title') : '');
  }, figures);
}
/** what is pressed on a track: its clips, and in a part where it has none, the place where one can be */
/** (their places are in bars, --bar px each, even while the picture is moving) */
function cells(t, began) {
  const tr = S().tracks[t], held = U.mark?.t === t && !U.bus ? U.mark : null, seen = new Map(), list = hand.clips(t);
  const own = list.map(c => {
    const i = seen.get(c.k) || 0, on = !!held && held.at >= c.from - 1e-6 && held.at < c.to - 1e-6;
    seen.set(c.k, i + 1);
    return h('button', { type: 'button', class: 'cell full', 'data-k': `c${c.k}.${t}` + (i ? '.' + i : ''), 'aria-pressed': String(on || hand.among(c)), 'data-main': on ? '' : null,
      'aria-label': msg('daw-track-pattern', { name: nice(tr.name), part: g.secName(c.k), state: 'full', pattern: c.name }),
      style: { left: `calc(var(--bar) * ${c.from})`, width: `max(4px, calc(var(--bar) * ${c.to - c.from} - 1px))` }, ...hand.hears(c, () => openClip(c), on) });
  });
  const none = S().sections.map((q, k) => k).filter(k => !list.some(c => c.to > began[k] + 1e-6 && c.from < began[k] + g.secBars(S().sections[k]) - 1e-6)).map(k => {
    const on = !!held && held.at === began[k];
    return h('button', { type: 'button', class: 'cell empty', 'data-k': `c${k}.${t}`, 'aria-pressed': String(on), 'aria-label': msg('daw-track-pattern', { name: nice(tr.name), part: g.secName(k), state: 'empty', pattern: '' }),
      style: { left: `calc(var(--bar) * ${began[k]})`, width: `calc(var(--bar) * ${g.secBars(S().sections[k])} - 1px)` },
      // (with a key held the place is only chosen, for a paste. A track of recordings has no notes to begin)
      onclick: e => { if (tr.mode === 4 || e.metaKey || e.ctrlKey || e.shiftKey) chooseCell(k, t); else if (g.patAt(k, t) < 0) fillCell(k, t); },
      ondblclick: () => openCell(k, t), oncontextmenu: e => { e.preventDefault(); cellMenu(e.currentTarget, k, t); } }, on ? '+' : '');
  });
  return [...own, ...none];
}
const touch = () => matchMedia('(pointer: coarse)').matches;

// ======================================================================= all of it
const addMenu = el => {
  const full = S().tracks.length >= A.maxTracks();
  const sounds = [['daw-drums', 3], ['daw-bass', 1], ['track-instrument', 0], ['track-rack', 5], ['track-audio', 4]];
  menu(el, [
    ...sounds.map(([name, mode]) => ({ label: msg(name), off: full, go: () => g.addTrack(mode) })),
    { label: msg('picture-track'), go: () => W.S88PictureView.add() },
  ], { label: msg('track-add') });
};
const BESIDE = 600, beside = room => Math.min(BESIDE, Math.max(120, room / 2));
// ---- what is kept from one time to the next. An edit changes a track or two, so the rows of the others stay as they are, with their
// pictures. The song's parts are never written in: one that is the same thing says the same (ui/os/doc/ops.js)
let since = 0, besides = [], carried = 0; // (carried: how often a line has moved what a head shows)
/** a number that is another once something of the song is, but its tracks, and which patterns each of them plays (patsOf) */
function restOf(s) {
  const all = (x, but) => Object.keys(x).filter(k => k !== but).map(k => x[k]), now = [...all({ ...s, scenes: 0 }, 'tracks'), ...s.scenes.flatMap(q => all(q, 'pats'))];
  if (now.length !== besides.length || now.some((x, i) => x !== besides[i])) { besides = now; ++since; }
  return since;
}
/** the patterns that a track plays, a part at a time */
const patsOf = t => S().scenes.map(q => q.pats[t]).join();
/** all is made again: other words, or a song that was written in where it is */
const afresh = () => { besides = []; };
W.S88L10n.onChange?.(afresh);
W.S88Doc.listeners.push(why => { if (why === 'inplace' || why === 'load') afresh(); });
/** The song views, each with its own scroll position, rows and drawer. */
const views = new WeakMap();
/** the thing called ID in ROWS: the one there was, when all that it is made FROM is as it was, or else MAKE(the one there was) */
function kept(rows, id, from, make) {
  const had = rows.get(id);
  if (had && had.from.length === from.length && had.from.every((x, i) => x === from[i])) return had.it;
  // (a button that is held down stays the one that it is until it is let go of: made again under the finger, it would press nothing)
  if (had && W.S88Pressed && [had.it].flat().some(e => (e?.row || e)?.contains?.(W.S88Pressed))) return had.it;
  const it = make(had?.it);
  rows.set(id, { from, it });
  return it;
}
const picture = W.S88DawPicture;
/** @param {HTMLElement} box */
function newView(box) {
  const left = h('div', { class: 'left' }), right = h('div', { class: 'lane' });
  const arr = h('div', { class: 'arr' + (box.clientWidth < SMALL ? ' small' : '') }, left, right);
  const body = h('div', { class: 'song-picture', 'aria-hidden': 'true' });
  const scale = h('div', { class: 'song-picture' });
  const sticky = h('div', { class: 'song-scale', 'aria-hidden': 'true' }, scale);
  let pen = picture.open(body, scale);
  const seats = picture.seating(right, () => views.get(box)?.finish());
  const options = { signal: seats.signal };
  const refresh = () => {
    if (!pen) return;
    g.keep(() => arrange(box));
    g.holdName(surface, true);
  };
  let fonts = 0;
  document.fonts?.addEventListener?.('loadingdone', () => {
    ++fonts;
    pen?.forget?.();
    refresh();
  }, options);
  matchMedia('(forced-colors: active)').addEventListener?.('change', refresh, options);
  const surface = h('div', { class: 'surface', 'data-bars': '', onscroll() {
    g.holdName(surface);
    pen?.show(surface.scrollLeft, surface.scrollTop);
  } }, arr);
  return { left, right, arr, surface, seats, sticky, body, rows: new Map(),
    get fonts() { return fonts; },
    get pen() { return pen ||= picture.open(body, scale); },
    rest() { seats.stop(); pen?.close(); pen = null; },
    line: W.S88Frames.alone(h('div', { class: 'head2' })) };
}
/** @param {HTMLElement} box */
function close(box) {
  const view = views.get(box);
  if (!view) return;
  views.delete(box);
  view.seats.close();
  view.rest();
}
/** @param {HTMLElement} box */
function zoom(box) {
  const v = views.get(box);
  if (!v) return;
  v.seats.wait();
  if (v.stretch) v.stretch(g.barWide(box));
  else arrange(box, true);
}
/** what a track's head shows that its track does not say. (While it plays, a line moves the values in the track itself) */
const headFrom = (t, small, all) => {
  const s = S(), tr = s.tracks[t], tied = midiInto(t) >= 0 || E.handsOf(s, t).length > 0;
  return [all, carried, tr, tr.level, tr.pan, tr.mute, tr.solo, tr.arm, tied && s.tracks, small, U.t === t && !U.bus, shown.has(t), kits.has(t), openComps.has(t), (tr.comps || []).length, moving(t), g.trackSaid(t)];
};
/** the song in BOX, which it goes by. What it is made of, for the page to put in the box */
function arrange(box, moving = false) {
  const s = S(), small = box.clientWidth < SMALL, ppb = U.ppb = g.barWide(box), wide = Math.round(ppb * g.bars()), heading = small ? HEAD.small : HEAD.big, rh = small ? 72 : 60, began = g.starts();
  const whole = Math.min(1, g.zoomFor(box, g.bars()));
  const rest = restOf(s);
  if (!views.has(box)) views.set(box, newView(box));
  const view = views.get(box), { rows, surface } = view, heads = [], lanes = [view.body, view.sticky];
  if (!moving) view.seats.stop();
  const headHeight = rulerHigh(box), room = Math.max(1, box.clientWidth - heading);
  const high = Math.max(1, box.clientHeight - headHeight);
  /** @type {import('./daw-picture.js').Row[]} */
  const music = [];
  /** @type {((x:number,width:number)=>void)[]} */
  const hits = [];
  const played = M.txPlayed?.(s) || s;
  let height = 0, mixed = false;
  const quick = (k, label, sign, go, more = {}) => h('button', {
    type: 'button', class: 'pl-b pl-q', 'data-k': k,
    'aria-label': label, title: label, onclick: go, ...more,
  }, icon(sign, 18));
  const drop = (k, label, words, go) => h('button', {
    type: 'button', class: 'pl-b pl-q drop', 'data-k': k,
    'aria-label': label, title: label, 'aria-haspopup': 'menu', onclick: go,
  }, words, icon('down', 13));
  const toolbar = [rest, small, hand.snapName(), shown.size > 0, headHeight];
  heads.push(kept(rows, 'top', toolbar, () => h('div',
    { class: 'rowtop', style: { height: headHeight + 'px' } },
    small && h('button', {
      type: 'button', class: 'song', 'data-k': 'song-name', 'aria-haspopup': 'menu',
      'aria-label': msg('bar-song-menu', { name: nice(s.name) }),
      onclick: e => g.songMenu(e.currentTarget),
    }, h('span', null, nice(s.name)), icon('down', 13)),
    small ? quick('rows', msg('track-lanes-over'), 'rows',
      e => g.X.menu(e.currentTarget, ['-', { head: msg('notes-snap') }, ...hand.snaps()]),
      { 'aria-haspopup': 'menu' }) : [
      drop('grid:snap', msg('snap-of', { to: hand.snapName() }),
        [h('small', null, msg('notes-snap')), hand.snapName()],
        e => menu(e.currentTarget, hand.snaps(), { label: msg('notes-snap') })),
      drop('rows', msg('track-lanes-over'), msg('track-lanes'), e => g.X.menu(e.currentTarget)),
      quick('autos', msg('track-all-automation'), 'curve', () => C.exec('auto.show'),
        { 'aria-pressed': String(shown.size > 0) }),
    ],
    h('span', { class: 'sp' }),
    quick('narrow', msg('daw-narrower'), 'zoomout', () => C.exec('song.zoom', { by: 1 / 1.6 })),
    quick('wide', msg('daw-wider'), 'zoomin', () => C.exec('song.zoom', { by: 1.6 })),
    !small && h('button', {
      type: 'button', class: 'pl-b pl-q fit', 'data-k': 'fit',
      title: msg('snap-fit-about'), 'aria-label': msg('snap-fit-about'),
      onclick: () => C.exec('song.zoom', { by: 0 }),
    }, msg('notes-fit')))));
  const sections = kept(rows, 'sections', [rest], () => partsOf(began));
  const { from, to } = range(), ticks = marksAt(ppb), flags = flagsAt(ppb, sections, small);
  const bars = moving ? view.bars : kept(rows, 'ruler',
    [rest, small, U.k, U.next, loop.on, from, to, view.fonts], () =>
      ruler(ticks, flags, box, (/** @type {{from:number,to:number}} */ q) => {
        // Only a loop preview changes the ruler behind the song's back.
        rows.delete('ruler');
        view.pen.preview(q);
      }));
  for (const [k, v] of Object.entries(atBar())) bars.querySelector('.nums').setAttribute(k, v);
  lanes.push(bars);
  view.bars = bars;
  const put = x => {
    x.head.style.height = x.h + 'px';
    heads.push(x.head);
    lanes.push(x.row);
    if (x.id === 'chords') music.push({ y: height, h: x.h, get chords() { return x.chords; } });
    else if (x.drum) music.push({ y: height, h: x.h, ...x.drum });
    else mixed = true;
    height += x.h;
    // (the right button on a lane's name opens what its three dots open, or else the list of the lanes)
    const own = x.head.querySelector('.pl-b:not(.lane-x)');
    if (x.head.matches('.rh')) W.S88Hold.rests(x.head, () => (own ? own.click() : g.X.menu(x.head)));
  };
  const over = g.X.top(wide, ppb, false, (/** @type {string} */ id, /** @type {() => object} */ make) =>
    kept(rows, 'over:' + id, [rest, touch(), W.S88L10n.lang(), view.fonts], make));
  over.forEach(put);
  if (s.videoLab?.tracks.length) W.S88PictureView.rows(g.bars()).forEach(item => {
    item.row.style.width = 'calc(100% - ' + AFTER + 'px)';
    put(item);
  });
  const chords = over.find(x => x.id === 'chords');
  const relativeBar = `calc((100% - ${AFTER}px) / ${g.bars()})`;
  s.tracks.forEach((tr, t) => {
    const marked = g.marks.has(t), pats = patsOf(t);
    const row = kept(rows, 'row' + t, [], () => h('div', { class: 'track', 'data-t': t }));
    const held = U.mark?.t === t && !U.bus ? U.mark : null;
    // The lane width is the song plus AFTER. Resolve bars as percentages
    // of that width so a zoom needs no style writes to the clip buttons.
    row.style.setProperty('--bar', marked ? '' : relativeBar);
    if (marked) {
      mixed = true;
      P.fill(row, kept(rows, 'marks' + t, [rest, tr, pats, tr.mute, ppb, rh, held?.i,
        hand.withIt(t), g.marks.free(t), W.S88DawClips.picture.come], () => g.marks.clips(t, ppb, rh)));
    } else {
      P.fill(row, kept(rows, 'cells' + t, [rest, tr, pats, held?.at, hand.withIt(t)], () => cells(t, began)));
    }
    const notes = marked && !kits.has(t) ? undefined : kept(rows, 'picture' + t, [rest, played.tracks[t], pats],
      () => musicOf(played, t));
    music.push({ y: height, h: rh, music: marked ? undefined : notes, color: color(t), muted: tr.mute });
    height += rh;
    heads.push(kept(rows, 'head' + t, headFrom(t, small, rest), () => head(t, small)));
    lanes.push(row);
    if (isKit(t) && kits.has(t)) drumRows(t, wide, small, put, notes);
    if (hasComps(t) && openComps.has(t)) compRows(t, wide, ppb, small, put, hits);
    if (!shown.has(t)) return;
    g.X.under(t, wide).forEach(put);
    put(lanesFoot(t, small));
  });
  const legacy = mixed, length = height;
  put({ h: 54, row: h('div', { class: 'xrow', style: { height: '54px' } }), head: h('div', { class: 'rowend' }, h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'add',
    'aria-haspopup': 'menu', onclick: e => addMenu(e.currentTarget) }, icon('plus', 16), msg('track-add'))) });
  view.arr.className = 'arr' + (small ? ' small' : '');
  view.arr.style.setProperty('--rh', rh + 'px');
  if (!moving) view.right.style.setProperty('--bar', ppb + 'px');
  view.sticky.style.height = headHeight + 'px';
  view.sticky.style.marginBottom = -headHeight + 'px';
  view.arr.style.setProperty('--heads', heading + 'px');
  view.right.style.width = wide + AFTER + 'px';
  P.fill(view.left, heads);
  P.fill(view.right, [...lanes, view.line]);
  for (const [id, { it }] of rows) if (/^row/.test(id) && !view.right.contains(it)) {
    for (const k of ['row', 'cells', 'marks', 'head', 'picture']) rows.delete(k + id.slice(3));
  }
  const colors = picture.palette(box), meter = W.S88Piece.metre(s);
  let scale = ppb, parts = flags, spacing = ticks.step;
  // Keep the same set of nearby keyboard stops as before. The drawing may
  // use a smaller margin than the buttons, especially on a dense screen.
  const besideView = (/** @type {number} */ x, /** @type {number} */ width) => {
    for (const draw of hits) draw(x, width);
    if (!chords || view.right.classList.contains('zooming')) return;
    const more = Math.min(200, beside(room)), at = U.from * scale;
    const wide = Math.round(scale * g.bars());
    const a = wide <= room + 2 * more ? 0 : Math.round(clamp(at - more, 0, wide - room));
    const b = wide <= room + 2 * more ? wide : Math.round(Math.min(wide, at + room + more));
    chords.seat(a, b - a, view.pen.paint);
    view.seats.watch(chords.row);
  };
  // The cached row survives both settled and interrupted zooms.
  const zoomButtons = () => {
    const fit = U.zoom <= whole + 1e-6;
    for (const key of ['narrow', 'wide', 'fit']) {
      const button = view.left.querySelector(`[data-k="${key}"]`);
      button?.setAttribute('aria-disabled', String(key === 'wide' ? U.zoom >= 12 : fit));
    }
  };
  zoomButtons();
  view.finish = () => {
    view.right.style.setProperty('--bar', scale + 'px');
    bars.fit(parts, spacing);
    zoomButtons();
    if (chords) besideView(U.from * scale, room);
  };
  /** @param {number} next @param {ReturnType<typeof marksAt>} marks @param {Flag[]} flags */
  const show = (next, marks, flags) => {
    scale = U.ppb = next;
    parts = flags;
    spacing = marks.step;
    const width = Math.round(scale * g.bars()), x = U.from * scale;
    view.right.style.width = width + AFTER + 'px';
    bars.move(scale, parts[U.k]);
    view.pen.show(x, surface.scrollTop, {
      ppb: scale, width, height: Math.max(1, length), room, high, head: headHeight,
      colors, meter, starts: began, rows: music, fit: g.fitted, beside: besideView,
      ruler: { ...marks, flags: parts, chosen: U.k, one: own(), small, tap: touch() ? 45 : 42,
        from, to, on: loop.on }
    });
  };
  // Other kinds of row still have width-dependent controls or drawings.
  view.stretch = legacy ? null : (/** @type {number} */ next) => {
    chords?.resize(Math.round(next * g.bars()), next, true);
    show(next, marksAt(next), flagsAt(next, sections, small));
  };
  if (!moving) bars.fit(flags, ticks.step);
  show(ppb, ticks, flags);
  if (!moving) view.seats.watch(view.right);
  return [surface];
}

// ======================================================================= the meters, wherever one is on the page
/** what each meter shows now, and its two parts that move: a cover over the colours, which goes up as it is louder, and the line at its
 * peak @type {WeakMap<Element, { v: number, top: number, at: number, seen: number, off: HTMLElement, line: HTMLElement, flat: boolean }>} */
const heights = new WeakMap();
// Each part is given its own place. They must not read it from a property of the meter's (--level): Safari keeps the
// whole of an element's properties again for each new value of one, 1.3 MB a second while a song of eight tracks plays
/** @param {HTMLElement} e */
function parted(e) {
  const [up, off, line] = ['lvl-up', 'lvl-off', 'lvl-top'].map(c => { const x = document.createElement('i'); x.className = c; return x; });
  e.replaceChildren(up, off, line);
  W.S88Frames.alone(off); W.S88Frames.alone(line);
  return { v: -1, top: -1, at: 0, seen: 0, off, line, flat: !!e.closest('.lr, .loud, .mxln, .near-card.strip') };
}
/** ms: how long the highest peak stays before it falls */
const STAYS = 1500;
/** and how much of it falls in a ms after that */
const FALLS = 0.0009;
let ran = false;
/** the page's own list, always as the page is: to look for them each frame was a fifth of the script of a mixer that plays */
const meters = document.getElementsByClassName('lvl');
/** the meters, and what the song moves by itself. Whether a meter has some way to fall */
function frame() {
  turn();
  const on = g.playing(), fresh = on && !ran, now = performance.now();
  let falling = false;
  if (fresh || lanesSeen !== M.lanesPlayed) {
    lanesSeen = M.lanesPlayed;
    gone = new WeakMap();
  }
  ran = on;
  for (const e of meters) {
    const loud = peak(e.dataset.m);
    // (too loud is said until the song is started again)
    if (fresh) e.classList.remove('over');
    if (loud >= 1) e.classList.add('over');
    if (heights.has(e) && !W.S88Frames.sees(e)) continue;
    const v = Math.round(meterOf(loud) * 200) / 200, had = heights.get(e), was = had && had.off.parentNode === e ? had : parted(e);
    // (it falls by the time that has gone by, also while nobody saw it)
    const top = v >= was.top ? v : Math.max(v, Math.round((was.top - FALLS * Math.max(0, now - Math.max(was.at + STAYS, was.seen))) * 1000) / 1000);
    if (v !== was.v) { const to = (v * 100).toFixed(1); was.off.style.transform = was.flat ? `translateX(${to}%)` : `translateY(-${to}%)`; e.loud = v; }
    if (top !== was.top) { const to = (100 - top * 100).toFixed(1); was.line.style.transform = was.flat ? `translateX(-${to}%)` : `translateY(${to}%)`; was.line.style.opacity = String(Math.min(1, top * 50)); }
    was.at = v >= was.top ? now : was.at; was.v = v; was.top = top; was.seen = now; heights.set(e, was);
    if (top > 0) falling = true;
  }
  if (on && !W.S88Plain.dragging) follow();
  return falling;
}
/** The faders and the pans go where their lines go. It is only seen: what a hand set is in the song, and is shown again when it stops */
let gone = new WeakMap(), lanesSeen;
/** what shows each setting that a line moves. The whole page is gone over for it four times a second, and
 *  when one of them is made anew, and not each frame @type {Map<string, any[]>} */
const showing = new Map(), AGAIN = 250;
let sought = -AGAIN;
function follow() {
  const now = performance.now();
  if (now - sought >= AGAIN) { showing.clear(); sought = now; }
  for (const [at, value] of g.X.played()) {
    let all = showing.get(at);
    if (!all || !all.every(e => e.isConnected)) showing.set(at, all = [...document.querySelectorAll(`[data-k="${at}"], [data-song="${at}"]`)]);
    for (const e of all) {
      if (!e.sees || e.onShape || gone.get(e) === value) continue;
      gone.set(e, value);
      ++carried;
      e.sees(isLevel(at) ? toUp(value) : value);
    }
  }
}
Object.assign(g, { record, recording });
/** a line of movement under the chosen track, or away again */
const lanes = (t = U.t) => { const el = document.querySelector(`.surface [data-k="tr${t}.lanes"]`) || document.querySelector(`.head[data-t="${t}"]`); if (el) lanesOf(el, t); };
return { moveTrack, afresh, restOf, kept, headFrom, moved: () => carried, midiInto, midiMenu, midiTo, openInto, kits, openComps, toggleComps, isKit, hasComps, drumsOf, openKit, kitKey, padMute, padSolo, padLevel, drumLevel, chooseDrum, hand, lanes, openClip, arrange, close, rest: box => views.get(box)?.rest(), zoom, mend, headOf, frame, loop, range, toggleLoop, choose, chooseCell, openAt, openBus, openCell, records, arm, key, mute, solo, armed, meter, volume, place, addMenu };
};
Object.assign(W.S88DawTracks, { arm, records, isLevel, toLevel, toUp, dbText, meterOf, peak, headWide, INK });
})();
