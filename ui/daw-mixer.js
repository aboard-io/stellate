// THE MIXER: a strip for every track, then the buses, each with its colour, and at the right, always in view, the master. Every
// strip has the same things at the same heights: where it goes, its effects, its sends, pan, M, S and record, a tall fader
// beside its meter, the level in dB, and its name at the foot. A + adds an effect, a send or a bus (docs/DAW.md). A phone has a row for each instead, their faders one
// under the other from one edge, and a row that is pressed opens its strip. In the dock's head, on a phone over the rows, are A and B,
// the mix as it was when the mixer was opened and as it is since, and a menu with the console, which
// shows what the strips do not: the console and its room, and where each track goes. Stage puts the picture of who stands where
// beside the strips (ui/daw-stage.js). Defines window.S88DawMixer: a function of the page's helpers (g).
(function () {
'use strict';
const W = window, msg = W.S88L10n.t, M = W.S88, A = W.S88App, P = W.S88Plain, SI = W.S88SynthIcons, { h, icon, menu, fader, range } = P;
const S = () => M.song, busy = (/** @type {{ type?: string } | null | undefined} */ x) => !!x && x.type !== 'OFF';
const T = W.S88DawTracks, { INK, toLevel, toUp, dbText } = T;
/** the rows of a strip that a hand may put away */
const KEPT = 's88_mixer';
/** @type {{ ins?: boolean; snd?: boolean }} */
let rows = {};
try { rows = JSON.parse(localStorage.getItem(KEPT) || '{}') || {}; } catch { /* (none kept) */ }
/** px: a row of an effect or a send, what is always there, and the least a fader has */
const ROW = 24, SEND = 30, TALL = 45, REST = 183, LEAST = 72;
/** where a fader's numbers are */
const MARKS = [0, -6, -12, -24, -48];

W.S88DawMixer = g => {
const { U, nice, color, tint, act, paint, TR } = g, R = W.S88DawMixing(g), stage = W.S88DawStage(g);
/** how many places for effects every strip has: one more than the most that any of them has. And how high a row is */
let places = 1, row = ROW;
/** px: how high the effects of a strip are. A long row of them scrolls in its place, so the faders keep theirs */
let deep = ROW;
/** a send is a bar with its name in it, as Pan is */
const tall = () => row === TALL ? TALL + 6 : SEND;
/** and how high the sends of a strip are, with the + under the last of them */
let wayDeep = ROW;

/** a channel's own name in the page: a track, one drum of its kit, a bus or the master @param {{ g?: number, t?: number, pad?: number }} at */
const idOf = at => at.g === -1 ? 'master' : at.t == null ? 'bus' + at.g : 't' + at.t + (at.pad != null ? '.' + at.pad : '');
/** one effect of a strip: its light, and its name, which opens it and which is a bar for how much of it is heard, as a send is
 * @param {Insert} x @param {number} slot @param {{ g?: number, t?: number, pad?: number }} at @param {string} name */
function insert(x, slot, at, name) {
  const on = x.on !== 0, id = idOf(at), text = g.fxName(x), place = pathOf(at);
  const open = () => {
    openTile(at,x,slot);
  };
  const bar = range({ id: `mx${id}.fx${slot}`, song: place && [...place, 'inserts', slot, 'mix'].join('.'), label: text, about: msg('mixer-effect-of', { effect: text, track: name }), max: 100, def: M.insert({ type: x.type }).mix, value: x.mix ?? 100,
    color: INK, format: v => W.S88Units.percent(v), short: v => (v < 100 ? Math.round(v) : ''), set: (value, drag) => act('insert.mix', { ...at, slot, value: Math.round(value) }, drag), done: paint, open });
  bar.setAttribute('aria-label', msg('mixer-effect-of', { effect: text, track: name }));
  bar.addEventListener('contextmenu', e => {
    e.preventDefault(); e.stopPropagation();
    menu(bar, [W.S88FxFace.heading(x, S(), text), at.pad==null && W.S88Bench.item({...at,slot}), { label: msg('track-open-clip'), go: open }, { label: on ? msg('mixer-turn-off') : msg('mixer-turn-on'), go: () => act('insert.bypass', { ...at, slot }) }, '-',
      { label: msg('app-remove'), bad: true, go: () => act('insert.remove', { ...at, slot }) }], { label: text });
  });
  return h('div', { class: 'mxi' + (on ? '' : ' off') },
    h('button', { type: 'button', class: 'on', 'data-k': `mx${id}.on${slot}`, 'aria-pressed': String(on), 'aria-label': msg('mixer-effect-switch-on-track', { effect: text, track: name }), title: on ? msg('mixer-on') : msg('mixer-off'),
      onclick: () => act('insert.bypass', { ...at, slot }) }, h('u')), bar);
}
/** where a channel's own things are in the song. The master's effects are in the mix */
const pathOf = at => (at.t == null ? (at.g < 0 ? ['mix'] : ['buses', at.g]) : ['tracks', at.t, ...(at.pad != null ? ['kit', at.pad, 'strip'] : [])]);
/** the effects of a strip, and after the last of them the place for another */
/** @param {{ t?: number; g?: number; pad?: number }} at @param {Insert} x @param {number} slot */
function openTile(at,x,slot) {
  if (x.type==='EXT HW' && !x.ext) return g.enter('room:io');
  if (at.pad!=null) U.pad=at.pad;
  if (at.t!=null) TR.openAt('effects',at.t);
  else TR.openBus((at.g??-1)<0?'master':'bus'+at.g);
  g.paint();
  const host=g.fxHost({...at,slot},at.t!=null?color(at.t):(at.g??-1)>=0?g.busColor(at.g):INK);
  const open=(tries=6)=>{
    if (!W.S88FxFace.inside?.() && tries>0) return requestAnimationFrame(()=>open(tries-1));
    if (x.ext) { const el=document.querySelector('[data-k="'+host.id+'.open"]'); if (el && 'click' in el && typeof el.click==='function') el.click(); return; }
    W.S88FxFace.open(host);
  };
  open();
}
/** @param {LabGrid} grid @param {{ t?: number; g?: number; pad?: number }} at */
function miniature(grid,at) {
  /** @param {number} c @returns {[number, number]} */
  const pos=c=>[10+20*(c%5),10+20*Math.floor(c/5)];
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 100 60');
  svg.setAttribute('preserveAspectRatio','none');
  svg.innerHTML=grid.joins.map(({from,to})=>{
    const [x,y]=from>=0?pos(from):to<0?[0,58]:[pos(to)[0]-10,pos(to)[1]-6];
    const [u,v]=to<0?[100,58]:pos(to);
    return '<line x1="'+x+'" y1="'+y+'" x2="'+u+'" y2="'+v+'"/>';
  }).join('');
  return h('div',{class:'mx-grid',...(row===TALL?{inert:'', 'aria-hidden':'true'}:{})},svg,Array.from({length:15},(_,c)=>{
    const slot=grid.inserts.findIndex(x=>busy(x) && x.cell===c), x=grid.inserts[slot];
    if (!x) return h('i');
    return h('button',{type:'button','data-cell':c,title:g.fxName(x),'aria-label':g.fxName(x),
      class:x.on===0?'off':'',onclick:()=>openTile(at,x,slot)},g.fxName(x)[0]);
  }));
}
function inserts(list, at, name) {
  const strip=pathOf(at).reduce((o,k)=>o?.[k],S());
  const grid=M.gridOf(strip,list||[]);
  const used=grid.inserts.map((x,slot)=>({x,slot})).filter(q=>busy(q.x));
  const order=M.gridOrder(grid);
  used.sort((a,b)=>order.indexOf(a.x.cell)-order.indexOf(b.x.cell));
  return h('div', { class: 'mxr ins', 'data-scroll': 'ins.' + idOf(at), style: { height: deep + 'px' } }, used.length?miniature(grid,at):null, used.map(q => insert(q.x, q.slot, at, name)),
    h('button', { type: 'button', class: 'mxadd', 'data-k': `mx${idOf(at)}.add`, 'aria-label': msg('mixer-add-effect-to', { name }), title: msg('districts-add-effect'), 'aria-haspopup': 'menu',
      onclick: e => g.effectMenu(e.currentTarget, at) }, icon('plus', 13)));
}
/** how much goes to each bus that it sends to, and after the last of them the place for another */
function sends(at, name) {
  const path = R.pathOf(at), q = R.stripOf(at);
  return h('div', { class: 'mxr snd', 'data-scroll': 'snd.' + idOf(at), style: { height: wayDeep + 'px' } }, R.sentTo(at).map(k => {
    const to = g.busName('bus' + k), id = [...path, 'sends', k].join('.');
    const e = R.itsOwn(at, k, range({ id, song: id, label: to, about: msg('mixer-send-of', { name, to }), value: q.sends?.[k] || 0, def: 0, max: 100, color: g.busColor(k),
      format: v => dbText(v), short: v => v > 0.02 ? dbText(v).replace(/\s*dB$/, '').replace(/[.,]\d+$/, '') : '', set: (v, drag) => R.send(at, k, v, drag), done: paint }));
    e.setAttribute('aria-label', msg('mixer-send-of', { name, to }));
    return h('div', { class: 'mxs' }, e);
  }), h('button', { type: 'button', class: 'mxadd', 'data-k': `mx${idOf(at)}.send`, 'aria-label': msg('mixer-add-send-to', { name }), title: msg('mixer-add-send-to', { name }), 'aria-haspopup': 'menu',
    onclick: e => R.sendMenu(e.currentTarget, at) }, icon('plus', 13), h('span', null, msg('mixer-send'))));
}
/** the fader, its numbers and its meter, and under them the level it stands at */
function level({ id, name, path, value, def, c, at, put = g.set(path, 'VOLUME') }) {
  const says = h('output', { class: 'db', 'aria-hidden': 'true' }, dbText(value ?? def));
  return [h('div', { class: 'mxf' },
    h('span', { class: 'marks', 'aria-hidden': 'true' }, MARKS.map(d => h('i', { style: { '--n': toUp(100 * 10 ** (d / 20)) / 100 } }, W.S88L10n.number(d).replace('-', '−')))),
    fader({ id, song: path.join('.'), label: msg('track-volume-of', { name }), value: toUp(value ?? def), def: toUp(def), max: 100, step: 0.1, color: c, format: up => dbText(toLevel(up)),
      set: (up, drag) => { says.textContent = dbText(toLevel(up)); put(toLevel(up), drag); }, done: paint }),
    at === 'master' ? h('span', { class: 'two' }, TR.meter('left'), TR.meter('right')) : at != null ? TR.meter(at) : h('i', { class: 'nolvl' })), says];
}
/** a name that is whole: a long one is written smaller */
const whole = (text, wide = 11) => h('span', { style: text.length > wide ? { 'font-size': Math.max(76, 100 * wide / text.length) + '%' } : null }, text);
/** every strip is made here. o: what is in each of its places, or nothing where it has none. (out, ins, snd and pan are made only if they are shown) */
function strip(o, show) {
  const own = e => !e.target.closest('button, .rg'), blank = (n, cls = '') => h('div', { class: 'mxr ' + cls, style: { height: n + 'px' } });
  return h('div', { class: 'mxst' + (o.cls ? ' ' + o.cls : '') + (o.on ? ' on' : '') + (o.off ? ' off' : ''), role: 'group', 'aria-label': o.title || o.name, 'data-strip': o.id, 'data-card': o.id, style: { '--c': o.c, '--tint': tint(o.c) },
    onclick: e => { if (own(e)) o.choose(); }, ondblclick: e => { if (own(e)) o.open(); }, oncontextmenu: e => { if (!o.more || e.defaultPrevented) return; e.preventDefault(); o.more(e.currentTarget.querySelector('.foot')); } },
  o.out?.() || blank(row + 2, 'out'), show.ins && (o.ins?.() || blank(deep)), show.snd && (o.snd?.() || blank(wayDeep)),
  o.pan?.() || h('div', { class: 'mxr panr' }), h('div', { class: 'keys' }, o.keys || '', o.kit), ...(o.midi ? [h('div', { class: 'mxf' }), h('div', { class: 'db' }, 'MIDI')] : level(o)),
  h('button', { type: 'button', class: 'foot', 'data-k': 'st' + o.id, 'aria-pressed': String(!!o.on), title: o.title || o.name, onclick: e => { if (o.on && !e.detail) o.open(); else o.choose(); }, ondblclick: o.open }, icon(o.sign, 15), h('span', null, o.name)));
}
/** one channel of a phone: its fader, which says its name and its level, and M and S. Its sign opens the whole strip */
function line(o) {
  const put = o.put || g.set(o.path, 'VOLUME'), own = e => !e.target.closest('.hb, .rg, .midito');
  const fd = o.midi ? h('span', { class: 'mxmidi' }, h('b', null, o.name), TR.midiTo(o.midi.t, 'mxl' + o.id)) : range({ id: 'mxl' + o.id, song: o.path.join('.'), label: o.name, about: msg('track-volume-of', { name: o.name }), max: 100, step: 0.1, def: toUp(o.def), value: toUp(o.value ?? o.def), color: o.c, format: up => dbText(toLevel(up)),
    set: (up, drag) => put(toLevel(up), drag), done: paint });
  if (!o.midi) fd.setAttribute('aria-label', msg('track-volume-of', { name: o.name }));
  return h('div', { class: 'mxln' + (o.cls ? ' ' + o.cls : '') + (o.on ? ' on' : '') + (o.off ? ' off' : '') + (Array.isArray(o.keys) ? '' : ' wide'), role: 'group', 'aria-label': o.title || o.name, 'data-card': o.id, 'data-strip': o.id, style: { '--c': o.c, '--tint': tint(o.c) }, onclick: e => { if (own(e)) one(o); } },
    h('button', { type: 'button', class: 'name', 'data-k': 'st' + o.id, 'aria-label': msg('mixer-open-channel', { name: o.name }), title: msg('mixer-open-channel', { name: o.name }), onclick: e => { e.stopPropagation(); one(o); } }, h('span', { class: 'tile' }, icon(o.sign, 18)), icon('fwd', 14)), fd,
    o.at != null ? TR.meter(o.at) : h('i', { class: 'nolvl' }), Array.isArray(o.keys) ? o.keys.slice(0, 2) : '');
}
/** under a kit's line: the way to a line for each of its drums, and back */
const eachDrum = o => {
  const open = TR.kits.has(o.at), name = o.name;
  return h('button', { type: 'button', class: 'pl-b pl-q eachdrum', 'data-k': `mxt${o.at}.kit`, 'aria-expanded': String(open), 'aria-label': msg('track-each-drum', { name }), style: { '--c': o.c }, onclick: () => TR.openKit(o.at) }, icon(open ? 'down' : 'fwd', 16), msg('mixer-each-drum'));
};
/** over the strip of a phone: every channel by its sign, so that the next one is a press away */
const others = (all, open) => h('div', { class: 'mxgo', role: 'group', 'aria-label': msg('mixer-all-channels'), 'data-scroll': 'channels' }, all.map(o =>
  h('button', { type: 'button', 'data-k': 'go' + o.id, 'aria-pressed': String(o === open), 'aria-label': msg('mixer-open-channel', { name: o.name }), title: o.name, style: { '--c': o.c }, onclick: () => one(o) }, icon(o.sign, 18))));
/** the strip of one channel fills a phone, until one goes back to all of them */
const one = o => { o.choose(); U.strip = o.id; paint(); };
/** the button that says where a strip goes, and gives the other places */
const outTo = (id, name, says, go) => h('button', { type: 'button', class: 'mxr out', 'data-k': `mx${id}.out`, 'aria-haspopup': 'menu', 'aria-label': msg('mixer-out-of', { name, to: says }), title: msg('mixer-goes-to-short', { to: says }), onclick: e => go(e.currentTarget) }, h('em', null, msg('mixer-output')), whole(says), icon('down', 11));
/** left or right: its name and where it stands are in the bar */
const short = v => { const n = Math.round(v); return !n ? msg('mixer-centre') : msg(n < 0 ? 'mixer-left' : 'mixer-right', { value: Math.abs(n) }); };
const pan = (id, name, path, value, at, put = g.set(path, 'PAN')) => {
  // (on the stage it is a place there: the same number, with the stage's sign before it)
  const there = A.stage.stands(at), e = range({ id: 'mxpan' + id, song: path.join('.'), label: msg('mixer-place'), icon: there && icon('stage', 13), about: there ? msg('stage-pan') : msg('track-pan'), min: -100, max: 100, def: 0, mid: true, value: value || 0, color: INK,
    format: g.panText, short, set: put, done: paint });
  e.setAttribute('aria-label', msg('track-pan-of', { name }));
  return h('div', { class: 'mxr panr' }, e);
};

function track(t) {
  const tr = S().tracks[t], name = nice(tr.name), at = { t }, sound = SI.of(tr);
  // (notes only: the track that it plays has the sound, and all that is done to it)
  if (TR.midiInto(t) >= 0) return { id: 't' + t, name, title: name + ', ' + msg('midi-only'), cls: 'notesonly', midi: { t }, c: color(t), sign: 'midi', on: U.t === t && !U.bus, off: tr.mute, choose: () => TR.choose(t), open: () => TR.openAt('notes', t), more: el => g.trackMenu(el, t),
    out: () => outTo('t' + t, name, nice(S().tracks[TR.midiInto(t)].name), el => TR.midiMenu(el, t)), keys: [TR.mute(t, name, tr), TR.solo(t, name, tr), TR.armed(t, name, tr)], path: ['tracks', t, 'level'] };
  return { id: 't' + t, name, c: color(t), sign: sound.id, on: U.t === t && !U.bus, off: tr.mute, choose: () => TR.choose(t), open: () => TR.openAt('sound', t), more: el => g.trackMenu(el, t),
    out: () => outTo('t' + t, name, R.goesTo(at), el => R.outMenu(el, at, name)), ins: () => inserts(tr.inserts, at, name), snd: () => sends(at, name),
    pan: () => pan('t' + t, name, ['tracks', t, 'pan'], tr.pan, at), keys: [TR.mute(t, name, tr), TR.solo(t, name, tr), TR.armed(t, name, tr)],
    path: ['tracks', t, 'level'], value: tr.level, def: 80, at: t, kit: TR.isKit(t) && TR.kitKey(t, name, TR.kits.has(t) ? 'back1' : 'fwd', 'mxt' + t) };
}
const openDrum = (t, pad) => { U.pad = pad; TR.openAt('sound', t); };
/** one drum of a kit: what goes into the kit's own strip, which stands before it */
function drum(t, pad) {
  const tr = S().tracks[t], at = { t, pad }, id = idOf(at), name = g.padsOf(tr)[pad], q = A.padStrip(tr, pad), kit = nice(tr.name), path = ['tracks', t, 'kit', pad, 'strip'];
  const to = cmd => (value, drag) => act('pad.' + cmd, { ...at, value: Math.round(value) }, drag), v = TR.padLevel(t, pad);
  return { id, name, title: msg('mixer-drum-of', { name, kit }), cls: 'ofkit', c: color(t), sign: W.S88DrumIcons.of(tr.kit[pad]), on: U.t === t && U.pad === pad && !U.bus && TR.kits.has(t), off: tr.mute || A.padBit(tr, 'padMute', pad) || A.padOff(tr, pad),
    choose: () => TR.chooseDrum(t, pad), open: () => openDrum(t, pad), out: () => h('div', { class: 'mxr out' }, h('span', null, kit)),
    ins: () => inserts(q.inserts, at, name), snd: () => sends(at, name), pan: () => pan(id, name, [...path, 'pan'], q.pan, at, to('pan')),
    keys: [TR.padMute(t, pad, name), TR.padSolo(t, pad, name)], path: v.path, value: v.value, def: v.def,
    // (the engine measures the drums that are mixed on their own: the others go straight into the kit)
    at: M.padStripPass(tr.kit[pad].strip) ? null : 'pad' + t + '.' + pad,
    put: (level, drag) => act('pad.level', { ...at, value: Math.round(level) }, drag) };
}
/** where a channel goes and what it sends to, as its strip shows it. (A send that was just added stands there at nothing) */
const waysOf = at => R.goesTo(at) + '|' + R.sentTo(at);
/** every track, and after a kit that is open its drums: { id, on, from: all that its strip is made from, make } */
function channels() {
  const rest = TR.restOf(S());
  return S().tracks.flatMap((tr, t) => {
    const from = [...TR.headFrom(t, false, rest), S().stage, TR.midiInto(t) >= 0 && S().tracks], kit = TR.isKit(t) && TR.kits.has(t);
    return [{ id: 't' + t, from: [...from, waysOf({ t })], make: () => track(t) }, ...(kit ? TR.drumsOf(t).map(pad => {
      const on = U.t === t && !U.bus && U.pad === pad;
      return { id: idOf({ t, pad }), on, from: [...from, on, R.sentTo({ t, pad }).join()], make: () => drum(t, pad) };
    }) : [])];
  });
}
/** a bus or the master, which stay chosen by their own name (U.bus) */
const through = (id, o) => ({ id, on: U.bus === id, choose: () => { U.bus = id; paint(); }, open: () => TR.openBus(id), ...o });
/** the buses: what the tracks play into, and send to */
const buses = () => (S().buses || []).map((q, i) => {
  const id = 'bus' + i, name = g.busName(id), at = { g: i }, key = (cls, cmd, text, said, on) => TR.key(cls, `mx${id}.${cmd}`, text, said, on, () => act('bus.' + cmd, at));
  return through(id, { name, c: g.busColor(i), sign: 'mixer', off: q.mute, more: el => R.busMenu(el, i), out: () => outTo(id, name, R.goesTo(at), el => R.outMenu(el, at, name)), ins: () => inserts(q.inserts, at, name), snd: () => sends(at, name),
    pan: () => pan(id, name, ['buses', i, 'pan'], q.pan, at), keys: [key('m', 'mute', msg('daw-mute-short'), msg('daw-mute-button', { name }), q.mute), key('s', 'solo', msg('daw-solo-short'), msg('daw-solo-button', { name }), q.solo)],
    path: ['buses', i, 'level'], value: q.level, def: 100, at: id });
});
const master = () => {
  const mixIns = S().mix?.inserts || [], hasChain = mixIns.some(x => x?.type === 'VERBLAB') && mixIns.some(x => x?.type === 'DELAYLAB');
  return through('master', {
    name: msg('daw-master'),
    more: el => menu(el, [W.S88Bench.item({g:-1}), { label: 'Final Mix → Reverb → Delay', go: () => W.S88DawEffects?.ensureMasterChain?.(g) }]),
    c: INK,
    sign: 'audio',
    out: () => h('button', { type: 'button', class: 'mxr out', 'data-k': 'mxmaster.chain', title: 'Final Mix → Reverb → Delay',
      onclick: () => { if (!hasChain) W.S88DawEffects?.ensureMasterChain?.(g); else { TR.openBus('master'); paint(); } } },
      h('em', null, msg('mixer-output')), whole(hasChain ? 'Verb → Delay' : 'Mix → Verb → Delay')),
    ins: () => inserts(S().mix?.inserts, { g: -1 }, msg('daw-master')),
    path: ['master'], value: S().master, def: 85, at: 'master'
  });
};
/** the same of the buses and the master, for the strips that are kept */
const keptBuses = () => buses().map((o, i) => ({ id: o.id, from: [TR.restOf(S()), TR.moved(), S().stage, o.on, waysOf({ g: i })], make: () => o }));
const keptMaster = () => ({ id: 'master', from: [TR.restOf(S()), TR.moved(), U.bus === 'master'], make: master });
/** a bus more, after the last. It is chosen, and its strip comes into view */
const addBus = () => R.newBus({}, () => { U.bus = 'bus' + (S().buses.length - 1); });
const plusBus = () => (S().buses || []).length < M.MAX_BUSES && h('button', { type: 'button', class: 'pl-b pl-q mxbus', 'data-k': 'mx.addbus', title: msg('mixer-add-bus'), onclick: addBus }, icon('plus', 16), h('span', null, msg('mixer-bus')));

/** a row of every strip, shown or put away
 * @param {'ins' | 'snd'} k
 * @param {boolean} on
 */
const turn = (k, on) => { rows[k] = !on; try { localStorage.setItem(KEPT, JSON.stringify(rows)); } catch { /* (not kept) */ } g.paint(); };
/** the mixer, by the box it is in: its parts, and its strips as they were made @type {WeakMap<Element, any>} */
const views = new WeakMap();
/** @param {Element} box */
function measure(box) {
  const small = box.clientWidth < 640, high = box.clientHeight - 14, s = S(), had = s.buses || [];
  const strips = [...s.tracks.map((q, t) => [q, { t }]), ...had.map((q, i) => [q, { g: i }]), [s.mix || {}, null], ...s.tracks.flatMap((q, t) => TR.isKit(t) && TR.kits.has(t) ? TR.drumsOf(t).map((/** @type {number} */ pad) => [q.kit?.[pad]?.strip || {}, { t, pad }]) : [])];
  places = 1 + Math.max(...strips.map(([q]) => (q.inserts || []).filter(busy).length));
  row = small ? TALL : ROW;
  const ways = Math.max(...strips.map(([, at]) => at && (at.t == null || TR.midiInto(at.t) < 0) ? R.sentTo(at).length : 0)), all = ways * tall() + row + 2;
  // (the sends are there where the faders are still tall with them. Many of them scroll in their place, as the effects do)
  // Include the miniature, padding, border and gaps in the scroll budget.
  /** @param {number} n */
  const insertHeight = n => 3 + (n > 1 ? 54 : 0) + n * row + (n - 1) * (small ? 2 : 1);
  // The scrollable insert row can show half of the next slot, as in draw().
  const some = Math.min(insertHeight(places), insertHeight(2) - ROW / 2), least = Math.min(all, 2.5 * SEND), show = { ins: rows.ins ?? (small || high - REST - some > LEAST), snd: rows.snd ?? (small || high - REST - some - least > LEAST + 40) };
  return { small, high, strips, all, insertHeight, some, least, show };
}
function draw(box) {
  A.mixBegins?.();
  const { small, high, strips, all, insertHeight, some, least, show } = measure(box);
  const room = high - REST - LEAST - 40 - (show.ins ? some : 0);
  wayDeep = small || all <= room ? all : Math.max(least, Math.floor(room / SEND - .5) * SEND + SEND / 2);
  const free = high - REST - LEAST - (show.snd ? wayDeep : 0) + ROW / 2;
  deep = small || insertHeight(places) <= free ? insertHeight(places) :
    Math.max(insertHeight(2) - ROW / 2, free); // (half a one at its foot says there are more)
  seen = show;
  if (U.console) {
    const body = h('div', { class: 'body', 'data-scroll': 'console' });
    box.replaceChildren(h('div', { class: 'mxwrap' + (small ? ' small' : '') }, small && back(msg('dock-mixer'), () => { U.console = false; paint(); }), body));
    return g.D.lay(body, g.mixCards());
  }
  if (small && U.stage) return box.replaceChildren(h('div', { class: 'mxwrap small', 'data-scroll': 'stage' }, back(msg('dock-mixer'), () => { U.stage = false; paint(); }), stage.draw(true)));
  // (one strip alone has the room that its own things take)
  if (small && U.strip) { const [q, at] = strips.find(([, at]) => idOf(at || { g: -1 }) === U.strip) || [{}, null]; deep = insertHeight(1 + (q.inserts || []).filter(busy).length); wayDeep = (at ? R.sentTo(at).length : 0) * tall() + row + 2; }
  const list = channels(), over = keptBuses(), last = keptMaster();
  // (the channel that is chosen is one that can be seen, when it is chosen: afterwards a hand may scroll away from it)
  const id = U.bus || (list.find(q => q.on) || { id: 't' + U.t }).id;
  const see = () => { if (id !== at) requestAnimationFrame(() => box.querySelector(`[data-strip="${id}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })); at = id; };
  if (!views.has(box)) views.set(box, { wrap: h('div', { class: 'mxwrap' }), all: h('div', { class: 'mxall', 'data-scroll': 'mixer' }), over: h('div', { class: 'mxbuses', 'data-scroll': 'buses' }), last: h('div', { class: 'mxlast' }), strips: new Map() });
  const view = views.get(box), sizes = [small, show.ins, show.snd, deep, wayDeep, row, high], there = new Set([...list, ...over, last].map(q => q.id));
  const pictures = (S().videoLab?.tracks || []).map(t => {
    const id = 'pic' + t.id;
    there.add(id);
    return TR.kept(view.strips, id, [t, small], () => W.S88PictureView.strip(t));
  });
  for (const id of view.strips.keys()) if (!there.has(id)) view.strips.delete(id);
  /** what is made of each: the same as it was, where all it is made from is */
  const each = (list, make) => list.map(q => TR.kept(view.strips, q.id, [...sizes, ...q.from], () => make(q.make())));
  if (small) {
    const every = U.strip ? [...list, ...over, last].map(q => q.make()) : [], open = every.find(o => o.id === U.strip);
    if (!open) see();
    return box.replaceChildren(h('div', { class: 'mxwrap small', 'data-scroll': 'mixer' + (open ? U.strip : '') }, // (this is what scrolls on a phone, and it is made again each time)
      open ? [h('div', { class: 'mxtop' }, back(msg('mixer-all-channels'), () => { U.strip = null; paint(); }), compare()), others(every, open), h('div', { class: 'mxone' }, strip({ ...open, choose: () => {} }, { ins: true, snd: true }))]
        : h('div', { class: 'mxall lines' },
          h('div', { class: 'mxtop' }, compare(), toStage(), toCube(), more()),
          each(list, o => [line(o), o.kit && eachDrum(o)]), pictures, h('hr'), each(over, line), plusBus(), h('hr'), each([last], line))));
  }
  P.fill(view.all, [...each(list, o => strip(o, show)), ...pictures]);
  P.fill(view.over, [...each(over, o => strip(o, show)), plusBus()].filter(Boolean));
  P.fill(view.last, each([last], o => strip(o, show)));
  P.fill(view.wrap, [...(U.stage ? [stage.draw(false)] : []), view.all, view.over, view.last]);
  P.fill(box, [view.wrap]);
  see();
}
const back = (name, go) => h('button', { type: 'button', class: 'pl-b pl-q mxback', 'data-k': 'mx.back', onclick: go }, icon('back1', 16), name);
/** the mix as it was when the mixer was opened, A, and as it has been made since, B: a press changes from one to the other */
function compare() {
  const now = window.S88App.U.mix.ab?.cur ?? 1;
  return h('div', { class: 'pl-seg mxab', role: 'group', 'aria-label': msg('mixer-compare') }, [msg('mixer-compare-a'), msg('mixer-compare-b')].map((label, v) =>
    h('button', { type: 'button', 'data-k': 'mx.' + 'ab'[v], 'aria-pressed': String(now === v), 'aria-label': label, title: label, onclick: () => { act('mix.ab', { v }); paint(); } }, 'AB'[v])));
}
/** @param {string} k @param {string} ic @param {string} lbl @param {string} tip @param {string} m */
const stageKey = (k, ic, lbl, tip, m) => { const on = !!U.stage && (U.stageMode || 'floor') === m; return h('button', { type: 'button', class: 'pl-b pl-q mxsw', 'data-k': 'mx.' + k, 'aria-pressed': String(on), 'aria-label': msg(lbl), title: msg(tip), onclick: () => { U.stage = !on; U.stageMode = m; paint(); } }, icon(ic, 16), h('b', null, msg(lbl))); };
const toStage = () => stageKey('stage', 'stage', 'stage-title', 'stage-show', 'floor'), toCube = () => stageKey('cube', 'cube3d', 'cube-title', 'cube-show', 'cube');
/** what is done to the whole mix */
const more = () => h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'mx.menu', 'aria-haspopup': 'menu', 'aria-label': msg('mixer-more'), title: msg('mixer-more'), onclick: ({ currentTarget: el }) => menu(el, [
  W.S88Bench.item({g:-1}), { label: 'Final Mix → Reverb → Delay', go: () => W.S88DawEffects?.ensureMasterChain?.(g) }, { label: msg('daw-console'), go: () => { U.console = true; paint(); } }, { label: msg('daw-balance-it-for-me'), go: () => g.balance() }, { label: msg('mixer-compare-here'), go: () => { act('mix.abForget'); paint(); } },
  { label: msg('mixer-add-bus'), off: (S().buses || []).length >= M.MAX_BUSES, go: addBus }, { label: msg('mixing-new-effect-bus'), off: (S().buses || []).length >= M.MAX_BUSES, go: () => R.effectBus(el, () => { U.bus = 'bus' + (S().buses.length - 1); }) }], { label: msg('mixer-more') }) }, icon('more', 18));
/** what the head of the dock has for the mixer: which rows the strips show, and the console */
/** @type {{ ins: boolean; snd: boolean } | null} */
let seen = null, at = '';
function shown() {
  const box = document.querySelector('.za-f[data-place="mix"]:not(.rest) .pane.draw') || document.querySelector('.za-f[data-place="mix"]:not(.rest) .za-in');
  return box?.clientWidth ? (seen = measure(box).show) : (seen || { ins: rows.ins ?? true, snd: rows.snd ?? true });
}
function tools() {
  const button = (k, name, on, title, go) => h('button', { type: 'button', class: 'pl-b pl-q mxsw', 'data-k': 'mx.' + k, 'aria-pressed': String(on), title, onclick: go }, P.sign({ ins: 'fx', snd: 'mixRoute', console: 'mixer' }[k]), name);
  if (U.console) return [button('console', msg('daw-console'), true, msg('mixer-console-about'), () => { U.console = false; paint(); })];
  const now = shown();
  return [toStage(), toCube(), button('ins', msg('mixer-effects'), now.ins, msg('mixer-show-effects'), () => turn('ins', shown().ins)), button('snd', msg('mixing-sends'), now.snd, msg('mixer-show-sends'), () => turn('snd', shown().snd)), compare(), more()];
}
return { draw, tools, says: () => { const now = shown(); return [!!U.stage, U.stageMode || 'floor', now.ins, now.snd, A.U.mix.ab?.cur ?? 1, !!U.console].join(); } };
};
})();
