// THE HEAD OF THE DOCK UNDER THE SONG: Clip, the instrument by its name, Mods, FX and Mix, then what moves the sound (ui/mod-bar.js),
// and at the right the whole window and Close. On a phone it is under the bar, with the song and the browser as tabs too
// (ui/surface-places.js has the shells). Defines window.S88DawDock: a function of the page's helpers (g) and of what the page does.
(function () {
'use strict';
const W = window, msg = W.S88L10n.t, { h, icon } = W.S88Plain, SI = W.S88SynthIcons;

/** @type {Record<string, string>} */
const SIGNS = { tracks: 'rows', clip: 'newnotes', devices: 'keys', mods: 'curve', fx: 'fx', mixer: 'mixer', browser: 'side' };
const OF = { notes: 'clip', lines: 'clip', chords: 'clip', sound: 'devices', mods: 'mods', effects: 'fx', mix: 'mixer' }, EDITOR = { clip: 'notes', devices: 'sound', mods: 'mods', fx: 'effects', mixer: 'mix' };

/** page: { open(tab), close(), whole(), isWhole(), isPhone(), browser(), song() } */
W.S88DawDock = (g, page) => {
const { U } = g, song = () => W.S88.song;
const bars = new Set();
/** the tab that is open: clip, devices or mixer, on a phone tracks or browser too, or '' while the dock is closed */
function now() {
  if (page.isPhone() && page.browser()) return 'browser';
  // (a bus and the master have effects and no instrument)
  return U.shut ? page.isPhone() ? 'tracks' : '' : U.bus && U.tab === 'sound' ? 'fx' : U.tab === 'mods' && !g.DV.moves(U.t) ? 'devices' : OF[U.tab] || '';
}
/** whose the open things are: the clip, the track, or nothing where they are the whole song's */
function whose(tab) {
  const s = song(), t = U.t, tr = s.tracks[t];
  if (!tr || !tab) return null;
  const sound = { sign: g.TR.midiInto(t) >= 0 ? 'midi' : SI.of(tr).id, c: g.color(t) }, name = g.nice(tr.name);
  if (tab !== 'clip') return U.bus ? { sign: 'mixer', c: U.bus === 'master' ? '#555a60' : g.busColor(+U.bus.slice(3)), name: g.busName(U.bus) } : { ...sound, name };
  if (U.tab === 'chords') return { sign: 'keys', c: '#555a60', name: msg('dock-two', { of: msg('tabs-chords'), name: g.secName(U.k) }) };
  const p = tr.patterns?.[g.patAt(U.k, t)];
  const pos = U.tab === 'notes' && p && W.S88Heard.follows(tr) && g.N.position(U.k, t, p.len);
  const bars = pos?.different && { label: label(pos), previous: destination(pos.previous), next: destination(pos.next) };
  return { ...sound, bars, name: tr.mode === 4 || !p ? name : msg('dock-two', { of: name, name: g.nice(p.name) }) };
}
/** Use the same spelling as the song's chord row, including the bass of a slash chord. */
function label({ first, last, symbol }) {
  const where = first === last ? msg('notes-at-bar', { first }) : msg('notes-at-bars', { first, last });
  const chord = symbol && g.chordName(symbol).replace(/#/g, '♯').replace(/([A-G])b/g, '$1♭');
  return chord ? msg('notes-bar-chord', { where, chord }) : where;
}
const destination = q => ({ from: q.from, label: label(q) });
function title(it, phone, two) {
  const { bars } = it, name = h('b', { title: it.name }, it.name);
  const turn = (way, target, sign) => {
    const label = msg(way === 'prev' ? 'notes-previous-chords' : 'notes-next-chords', { where: target.label });
    return h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'chords:' + way,
      'aria-label': label, title: label, onclick: () => g.N.showBar(target.from) }, sign);
  };
  const clip = bars && h('span', { class: 'dkclip' }, name,
    h('span', { class: 'dkbars' }, turn('prev', bars.previous, '‹'),
      h('span', { role: 'status', title: bars.label }, bars.label), turn('next', bars.next, '›')));
  return h(phone ? 'div' : 'span', { class: phone ? 'dkof dkline' : 'dkof', style: { '--c': it.c } },
    h('i', { 'aria-hidden': 'true' }, icon(it.sign, phone ? 14 : 16)), clip || name, two && two.pick());
}
/** a piece for two hands: which of them is in front stands with whose the clip is. Null for anything else */
function hands() {
  const s = song(), q = s.tracks[U.t]?.mode !== 3 && U.tab === 'notes' && W.S88Piece.hands(s, U.t);
  if (!q || q.left < 0 || q.right < 0) return null;
  const now = q.left === U.t ? 'left' : 'right';
  return { now, pick: () => W.S88Plain.choice(msg('notes-hand'), [['right', msg('notes-hand-right')], ['left', msg('notes-hand-left')]], now, v => { if (v !== now) g.toOther?.(); }) };
}
function go(tab) {
  if (tab === 'tracks') return page.song();
  if (tab === 'browser') return page.browser(true);
  // (an effect's own face lies over the grid it was opened from: FX is the way back to it)
  if (tab === 'fx') page.toGrid();
  if (tab === 'fx' && U.bus) return g.TR.openBus(U.bus);
  page.open(EDITOR[tab]);
}
function draw(el) {
  // A removal may repaint the dock before the selection listener runs.
  if (!song().tracks[U.t]) U.t = Math.max(0,song().tracks.length-1);
  const tab = now(), phone = page.isPhone(), it = whose(tab || !phone && 'devices'), whole = page.isWhole(), device = phone ? msg('dock-devices') : g.DV.nameOf(U.t);
  const two = !phone && tab === 'clip' && hands();
  const key = [W.S88L10n.lang(), two && two.now, tab, device, tab === 'mixer' && g.MX?.says(), phone, whole, JSON.stringify(it)].join('|');
  if (el.dataset.is === key) return;
  const had = el.contains(document.activeElement) && document.activeElement.dataset.k;
  el.dataset.is = key;
  // (what moves a sound is always there, and stays as it is while what is round it is made again: ui/mod-bar.js)
  let movers = el.querySelector('.mvbar');
  if (!movers) el.append(movers = g.movers.bar());
  // (a bus and the master have none)
  movers.hidden = !!U.bus;
  for (const e of [...el.children]) if (e !== movers) e.remove();
  const list = [phone && ['tracks', msg('dock-tracks')], ['clip', msg('track-clip')], ['devices', device], ['mods', msg('dock-mods')], ['fx', msg('dock-fx')], ['mixer', msg('dock-mixer')], phone && ['browser', msg('bar-browser')]].filter(Boolean);
  const tabs = h('div', { class: 'dktabs', role: 'tablist', 'aria-label': phone ? msg('app-view') : msg('dock-name'), onkeydown: e => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key], all = [...e.currentTarget.children];
    if (!d) return;
    e.preventDefault();
    for (let i = all.indexOf(document.activeElement) + d, n = 0; n < all.length; i += d, ++n) { const to = all[(i + all.length) % all.length]; if (!to.disabled) return to.focus(); }
  } }, list.map(([id, name], i) => h('button', { type: 'button', role: 'tab', 'data-k': 'dock.' + id, 'aria-selected': String(id === tab), tabindex: id === tab || !tab && !i ? 0 : -1, title: id === 'devices' ? name : null, disabled: id === 'mods' && !g.DV.moves(U.t), onclick: () => go(id) }, W.S88Plain.sign(SIGNS[id]), h('span', { class: 'dklabel' }, name))));
  const tool = (k, label, sign, go, on) => h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': k, 'aria-label': label, title: label, 'aria-pressed': on == null ? null : String(on), onclick: go }, icon(sign, 18));
  movers.before(tabs, phone ? '' : it ? title(it, false, two) : h('span', { class: 'dkof' }));
  movers.after(...(phone ? [] : [
    h('span', { class: 'sp' }),
    tab === 'mixer' && g.MX ? h('span', { class: 'dktools' }, g.MX.tools()) : '',
    tab ? tool('dock.whole', whole ? msg('dock-smaller') : msg('dock-whole'), 'whole', page.whole, whole) : '',
    tool('dock.shut', tab ? msg('dock-close') : msg('dock-open'), tab ? 'down' : 'up', () => tab ? page.close() : go('clip')),
  ]));
  if (had) el.querySelector(`[data-k="${CSS.escape(had)}"]`)?.focus({ preventScroll: true });
}
/** for a screen reader: the part of the page the chosen tab opened */
function tell(el) {
  const at = page.isPhone() ? 'main' : 'work', shown = document.querySelector(`.za-f[data-in=${at}]:not(.rest, [hidden])`);
  if (shown) el.querySelector('.dktabs [aria-selected=true]')?.setAttribute('aria-controls', shown.id);
}
/** on a phone, whose they are is a line over the clip and over the devices */
function said() {
  const tab = now(), it = page.isPhone() && ['clip', 'devices', 'mods', 'fx'].includes(tab) && whose(tab);
  return it ? title(it, true, tab === 'clip' && hands()) : null;
}
return {
  now, OF, said,
  view(box) {
    const el = h('div', { class: 'dockhead' });
    box.append(el);
    bars.add(el);
    draw(el);
    return { show: () => draw(el), resize: () => draw(el), close: () => bars.delete(el) };
  },
  paint() {
    for (const el of bars) draw(el);
    g.movers.paint();
    requestAnimationFrame(() => bars.forEach(tell));
  },
};
};
W.S88DawDock.OF = OF;
})();
