// THE BAR OVER EVERYTHING: the song at the left, what plays it in the middle, and at the right undo, the level, and the choice of
// the song or the map. It is one row, and the same whatever is open. Defines window.S88DawBar: a function of the page's helpers (g) and
// of what the page does.
(function () {
'use strict';
const W = window, msg = W.S88L10n.t, M = W.S88, A = W.S88App, Doc = W.S88Doc, C = W.S88C, P = W.S88Plain, Labels = W.S88MusicLabels, { h, icon } = P;
const PLAY = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 4l14 8-14 8z"></path></svg>';
const STOP = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5 5h14v14H5z"></path></svg>';
const button = (k, label, onclick, inside, o = {}) => h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': k, 'aria-label': label, title: label, onclick, ...o }, inside);

// ======================================================================= what the hover adds to the name of a thing (ui/kit/hint.js)
/** the command of a sign, for its key. A key does the same as the sign now, also where a hand has chosen its own keys */
const KEYS = { play: 'transport.toggle', start: 'transport.rewind', record: 'transport.record', loop: 'transport.loop', undo: 'edit.undo', redo: 'edit.redo',
  side: 'view.browser', 'dock.mixer': 'view.mixer' };
const LINES = { loop: 'bar-loop-about', metro: 'bar-metronome-about', midi: 'playing-play-from-a-midi-keyboard-on', record: 'bar-record-about', autos: 'bar-automation-about' };
/** a head's M and S have a key where the track is the chosen one; and what a hand turns has a menu under the right button */
function hinted(g, el) {
  const k = el.dataset?.k || '', chosen = !g.U.bus && { [`tr${g.U.t}.mute`]: 'track.mute', [`tr${g.U.t}.solo`]: 'track.solo', [`tr${g.U.t}.lanes`]: 'track.lanes' }[k];
  const id = chosen || KEYS[k], KM = W.S88Keymaps;
  // (what Mute and Solo do on an instrument that other tracks play too)
  const shared = /^tr(\d+)\.(mute|solo)$/.exec(k), who = shared ? W.S88Edits.handsOf(M.song, +shared[1]) : [];
  const about = who.length > 0 && msg(shared[2] === 'mute' ? 'midi-mute-about' : 'midi-solo-about', { who: W.S88L10n.list(who.map(t => g.nice(M.song.tracks[t].name))) });
  return {
    key: id && KM.formatCombo(KM.comboOf(id) || C.get(id)?.keys?.[0]),
    line: about || LINES[k] && msg(LINES[k]),
    menu: el.matches('[role=slider]') && !!A.knobAt(el.dataset.song || k),
  };
}

/** page: { side: { on(), turn() }, view(), go(name), more: elements of the moment } */
W.S88DawBar = (g, page) => {
let el = null, drawn = '';
W.S88Hint.more(e => hinted(g, e));
const tracked = () => { const s = M.song; return [s.name, s.master, s.bpm, s.tempo?.length ? JSON.stringify(s.tempo) : '', s.key, s.scale, s.tuning, s.ref, s.theory, JSON.stringify(s.meter || null)]; };
/** what was played just now, and not recorded, can still be kept */
const keep = e => W.S88Performance.keep(g, e.currentTarget);

/** how loud the whole song is, always at hand: beside its meters, or on a phone behind the loudspeaker. A lesson that has the bar plays its
 * own music, which this does not go through */
const loud = () => { const { toUp, toLevel, dbText } = W.S88DawTracks;
  return P.range({ id: 'bar-master', song: 'master', label: msg('daw-master'), about: msg('track-volume-of', { name: msg('daw-master') }), max: 100, step: 0.1, def: toUp(85), value: toUp(M.song.master ?? 85), color: '#555a60', disabled: !!g.inHand?.(),
    format: up => dbText(toLevel(up)), set: (up, drag) => g.set(['master'], 'SONG LEVEL')(toLevel(up), drag), done: g.paint }); };
const VIEW_SIGNS = { classic: 'grid16', notation: 'studyNotes', room: 'cube16', canvas: 'pencil16', map: 'studyMap' };
const VIEWS = () => [['classic', msg('app-arrange')], ['notation', msg('app-notation')], ['room', msg('app-room')], ['canvas', msg('app-canvas')], ['map', msg('app-map')]];
const meters = () => ['left', 'right'].map(m => h('i', { class: 'lvl', 'data-m': m, 'aria-hidden': 'true' }));
const loudMenu = e => P.menu(e.currentTarget, [h('div', { class: 'loud' }, loud(), meters())], { label: msg('daw-master') });

function draw() {
  // (what a hand is dragging stays the one it took)
  if (!el || P.dragging || el.querySelector('[data-k=tempo-menu]:active')) return;
  // (a room with music of its own has the bar: what is only the song's stands still meanwhile)
  const its = g.inHand?.(), idle = its ? { disabled: '' } : {};
  const s = M.song, on = its ? its.playing() : g.playing(), rec = g.recording(), looped = A.barLoop.on(), metro = !!M.transport?.metro, keys = !!A.U.zones.midi, view = page.view(), side = page.side.on();
  const hearing = !!A.reference?.monitor?.on, fresh = !!A.capture.fresh(), script = !!W.S88Scripts.recording, wide = el.clientWidth;
  const now = [W.S88L10n.lang(), Labels.noteSystem(), ...tracked(), on, rec, looped, metro, keys, view, side, hearing, fresh, script, Doc.canUndo(), Doc.canRedo(), wide, its && [its.bpm, its.metre.num, its.metre.den, its.canUndo()]].join('|');
  if (now === drawn) return;
  drawn = now;
  const keyLabel = Labels.noteName(s.key || 0) + ' ' + (W.S88World.now(s).scale?.name || g.nice(s.scale).toLowerCase());
  const small = wide < 821, map = view === 'map', bare = view !== 'classic', step = id => () => { if (C.when(id)) C.exec(id); };
  // Keep the song title and transport reachable when five view names won't fit.
  const viewMenu = (/** @type {{ currentTarget: HTMLElement }} */ e) => W.S88MenuRows.open(e.currentTarget, 'view', { view }, { label: msg('app-view'), do: { 'go.shell': r => page.go(r.args.name) } });
  const compactViews = wide < (matchMedia('(pointer: coarse)').matches ? 1270 : 1050);
  const mine = hearing && button('hear-mine', msg('ref-hearing') + '. ' + msg('ref-return'), () => C.exec('reference.compare', { on: false }), msg('ref-hearing'), { class: 'pl-b hearing' });
  // (an edit is being recorded as a script: the sign stands until it is kept or let go)
  const scripting = script && button('script-stop', msg('macro-stop'), e => g.scriptStop(e.currentTarget), [h('i', { class: 'dot' }), msg('macro-sign')], { class: 'pl-b scripting', 'aria-haspopup': 'menu' });
  const MARK = '<svg class="s88-mark" width="32" height="14" viewBox="0 0 40 17" aria-hidden="true"><defs><path id="s88mk" d="M.65 0H2.8Q3.45 0 3.45 .65V12.5H0V.65Q0 0 .65 0ZM0 14H3.45V16.35Q3.45 17 2.8 17H.65Q0 17 0 16.35Z"/></defs><g transform="matrix(1 0 -.45 1 7.65 0)"><use href="#s88mk" fill="#f63"/><use href="#s88mk" x="4.125" fill="#fb2"/><use href="#s88mk" x="8.25" fill="#9d4"/><use href="#s88mk" x="12.375" fill="#3cb"/><use href="#s88mk" x="16.5" fill="#5af"/><use href="#s88mk" x="20.625" fill="#87f"/><use href="#s88mk" x="24.75" fill="#c6e"/><use href="#s88mk" x="28.875" fill="#f7b"/></g></svg>';
  const left = h('div', null,
    !small && button('side', side ? msg('bar-hide-browser') : msg('bar-show-browser'), page.side.turn, icon('side', 20), { 'aria-pressed': String(side) }),
    !small && h('span', { class: 'song-name', title: g.nice(s.name) }, g.nice(s.name)),
    // (narrower, it is in the song's menu)
    wide > 1560 && !its && fresh && button('capture', msg('keep-playing'), keep, msg('keep-short'), { class: 'pl-b' }));
  const metre = its?.metre || s.meter || { num: 4, den: 4 };
  const pos = h('span', { class: 'pos', title: msg('app-bar-and-beat'), 'aria-label': msg('app-bar-and-beat') });
  const lcd = small && !its ? g.timeButton(pos) : h('div', { class: 'lcd' }, pos,
    wide > 1240 && h('span', { class: 'clock', title: msg('bar-time'), 'aria-label': msg('bar-time') }),
    !small && its && [h('span', { class: 'its' }, h('b', null, String(its.bpm)), h('small', null, msg('bar-bpm'))),
      h('span', { class: 'its' }, metre.num + '/' + metre.den)],
    !small && !its && g.tempoNumber(h('b', null, g.tempoText()), h('small', null, msg('bar-bpm'))),
    !small && !its && h('button', { type: 'button', 'data-k': 'metre-menu', 'aria-haspopup': 'menu', title: msg('meter-title'), 'aria-label': msg('meter-title') + ', ' + (metre.num || 4) + '/' + (metre.den || 4), onclick: e => g.meterMenu(e.currentTarget) }, (metre.num || 4) + '/' + (metre.den || 4)),
    wide > 1090 && !its && h('button', { type: 'button', 'data-k': 'key-menu', 'aria-haspopup': 'menu', title: msg('app-key-and-scale'), 'aria-label': msg('app-key-and-scale') + ', ' + keyLabel, onclick: e => g.keyMenu(e.currentTarget) },
      keyLabel, h('small', null, s.tuning || s.ref ? W.S88TuningUi.short(s) : Labels.noteName(9) + ' 440')),
    // (over what the display says of the song, which is not what is heard now: nothing else in the bar moves or gets narrower)
    !small && mine);
  const middle = h('div', { role: 'group', 'aria-label': msg('bar-playing') },
    wide > 960 && button('start', msg('app-back-to-start'), () => g.goBar(0), icon('back'), idle),
    // (Stop has a place of its own, where it is before the song plays too. Pressed when it stands still, the song is back at its start)
    !small && button('stop', msg('app-stop'), () => on ? g.play() : its || g.goBar(0), null, { html: STOP }),
    button('play', small && on ? msg('app-stop') : msg('app-play'), g.play, null, { 'aria-pressed': String(on), html: small && on ? STOP : PLAY }),
    button('record', rec ? msg('bar-stop-recording') : msg('playing-record'), g.record, h('i', { class: 'dot' }), { 'aria-pressed': String(rec), ...idle }),
    button('loop', msg('bar-loop'), g.TR.toggleLoop, icon('loop'), { 'aria-pressed': String(looped), ...idle }),
    wide > 960 && button('metro', msg('bar-metronome'), () => { C.exec('transport.metro'); draw(); }, icon('metro'), { 'aria-pressed': String(metro), ...idle }),
    wide > 1240 && C.when('midi.web') && button('midi', msg('playing-midi-keyboard'), async () => { await C.exec('midi.web'); draw(); }, icon('piano'), { 'aria-pressed': String(keys) }),
    // (on a phone it has the place of the bar and beat)
    small && (scripting || mine) || lcd);
  const right = h('div', null,
    !small && scripting,
    !small && [button('undo', msg('app-undo'), its ? () => g.undo() : step('edit.undo'), icon('undo'), { 'aria-disabled': String(its ? !its.canUndo() : !Doc.canUndo()) }), button('redo', msg('app-redo'), step('edit.redo'), icon('redo'), { 'aria-disabled': String(!!its || !Doc.canRedo()), ...idle }),
      wide > 940 && h('span', { class: 'lr' }, loud(), meters())],
    wide <= 940 && button('master', msg('daw-master'), loudMenu, icon('volume', 20), { 'aria-haspopup': 'menu', ...idle }),
    // (what is under the bar)
    // (the song three ways. A phone has room for the name of the one it is in, and the others under it)
    compactViews ? button('view', msg('app-view'), viewMenu, wide <= 425 ? P.sign(VIEW_SIGNS[view] || VIEW_SIGNS.classic) : VIEWS().find(v => v[0] === view)?.[1] || msg('app-arrange'), { class: 'pl-b', 'aria-haspopup': 'menu' })
      : [P.choice(msg('app-view'), VIEWS(), view, page.go, VIEW_SIGNS), button('view', msg('app-view'), viewMenu, icon('more'), { 'aria-haspopup': 'menu' })],
    W.S88Feedback.buttons(),
    h('button', { type: 'button', class: 'song brand-menu', 'data-k': 'song', 'aria-haspopup': 'menu', title: msg('bar-song-menu', { name: g.nice(s.name) }), 'aria-label': msg('bar-song-menu', { name: g.nice(s.name) }), onclick: e => g.songMenu(e.currentTarget), html: MARK }));
  el.classList.toggle('small', small);
  el.classList.toggle('mid', !small && wide < 1560);
  g.keep(() => el.replaceChildren(left, middle, right));
  W.S88Feedback.told(el);
}
return {
  draw,
  again() { drawn = ''; draw(); },
  view(box) {
    el = h('header', { class: 'bar' });
    drawn = '';
    const pane = h('div', { class: 'pane' }, el);
    box.append(pane);
    requestAnimationFrame(draw);
    return { show: draw, resize: () => { drawn = ''; draw(); }, close() {} };
  },
};
};
})();
