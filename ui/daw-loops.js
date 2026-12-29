// Four loops of sound from the chosen track or the microphone. Loaded with the first sound editor.
// The choices persist across paints, but each card listens to the track for which it was made.
(function () {
'use strict';
const msg = window.S88L10n.t, Units = window.S88Units, M = window.S88, A = window.S88App, C = window.S88C;
const P = window.S88Plain, { h, icon } = P, S = () => M.song, K = { src: 'sound', bars: 1 };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
// ======================================================================= the loops
const WORD = window.S88L10n.table(() => ({
  EMPTY: msg('playing-word-empty'),
  ARMED: msg('playing-word-waits-for-the-bar'),
  REC: msg('playing-word-recording'),
  PLAY: msg('playing-word-playing'),
  DUB: msg('playing-word-adding-to-it'),
  STOP: msg('playing-word-stopped')
})), NEXT = window.S88L10n.table(() => ({
  EMPTY: msg('playing-next-record'),
  ARMED: msg('playing-next-don-t-record'),
  REC: msg('playing-next-play'),
  PLAY: msg('playing-next-play-over-it'),
  DUB: msg('playing-next-keep-it-and-play'),
  STOP: msg('playing-next-play')
}));

window.S88DawLoops = (g, t = g.U.t) => {
  const c = g.color(t), lamp = g.Z.lamp, knob = window.S88Controls.control;
  const said = l => (l.state === 'PLAY' || l.state === 'DUB') && !g.playing() ? msg('playing-goes-with-the-song') : WORD[l.state] || '', loops = () => M.looper.loops, sel = () => M.looper.sel | 0;
  /** where loop k listens, put right just before it records. A change to the song (the sound's send), so one step of undo */
  function listen(k) { const m = 'loop+' + performance.now(), s = S(), on = s.loss?.[k]?.on, x = (id, a) => C.exec(id, a, { merge: m });
    if (K.src === 'mic') { if (on) x('loss.source', { k }); x('loop.length', { k, value: K.bars * 16 }); return; }
    s.tracks.forEach((tr, index) => { const now = (tr.lossSends || [])[k] || 0, to = index === t ? 100 : 0; if (now !== to) x('loss.send', { k, t: index, value: to }); }); if (!S().loss?.[k]?.on) x('loss.source', { k }); x('loss.length', { k, value: Math.max(1, K.bars) * 16, tracks: 1 }); }
  function press(k) { const l = A.loopOf(k); if (sel() !== k) C.exec('loop.pick', { k });
    if (l.state === 'EMPTY') { listen(k); if (K.src === 'sound' && !g.playing()) g.play(); C.exec('loop.rec', { k }); } else if (l.state === 'ARMED') C.exec('loop.clear', { k }); else if (l.state === 'PLAY') C.exec('loop.dub', { k }); else C.exec('loop.play', { k }); g.paint(); }
  const RING = 2 * Math.PI * 42;
  function ring(k) { const l = A.loopOf(k), c = l.state === 'REC' || l.state === 'DUB' || l.state === 'ARMED' ? '#d3270f' : l.state === 'PLAY' ? '#1f9a58' : '#8d9596', inner = l.state === 'EMPTY' || l.state === 'ARMED' ? '<circle cx="60" cy="60" r="13" fill="#d3270f"/>' : l.state === 'REC' || l.state === 'STOP' ? `<path d="M52 45L75 60L52 75Z" fill="${c}"/>` : l.state === 'PLAY' ? '<path d="M60 47V73M47 60H73" stroke="#1c1e21" stroke-width="6" stroke-linecap="round"/>' : '<path d="M46 61L56 71L75 50" fill="none" stroke="#1c1e21" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>';
    return h('button', { type: 'button', class: 'py-ring', 'data-k': 'loop' + k, 'aria-pressed': String(sel() === k), 'aria-label': msg('playing-loop-state', { index: k + 1, state: said(l), next: NEXT[l.state] || '' }), title: NEXT[l.state], onclick: () => press(k) }, h('span', { style: { display: 'contents' }, html: `<svg viewBox="8 8 104 104" aria-hidden="true"><circle cx="60" cy="60" r="42" fill="none" stroke="#dbe0e0" stroke-width="11"/><circle class="arc" cx="60" cy="60" r="42" fill="none" stroke="${c}" stroke-width="11" stroke-linecap="butt" stroke-dasharray="0 ${RING}" transform="rotate(-90 60 60)"/>${inner}</svg>` }), msg('playing-loop', { index: (k + 1) }), h('small', null, said(l))); }
  const state = () => loops().map(l => [l.state, l.undo, l.steps, l.rev, l.layers].join()).join('|') + sel() + g.playing();
  function loopBody() {
    const rings = h('div', { class: 'py-rings' }, loops().map((_, k) => ring(k))), side = h('div', { class: 'py-side' }), box = h('div', { class: 'py-loops' }, rings, side); let was = state();
    const k = sel(), l = A.loopOf(k), b = (label, id, ic) => h('button', { type: 'button', class: 'pl-b', disabled: !C.when(id, { k }), onclick: () => { C.exec(id, { k }); g.paint(); } }, ic && icon(ic, 14), label);
    const from = P.choice(msg('playing-what-is-recorded'), [['sound', g.nice(S().tracks[t].name)], ['mic', msg('playing-microphone')]], K.src, v => { K.src = v; if (v === 'sound' && !K.bars) K.bars = 1; g.paint(); }), len = P.choice(msg('playing-length-of-a-new-loop'), [...(K.src === 'mic' ? [[0, msg('playing-free-length')]] : []), [1, msg('count-bars', { count: 1 })], [2, window.S88L10n.number(2)], [4, window.S88L10n.number(4)]], K.bars, v => { K.bars = v; g.paint(); });
    side.append(...(l.state === 'EMPTY' || l.state === 'ARMED' ? [h('b', null, msg('playing-record-from')), from, h('b', null, msg('playing-for')), len] : [h('b', null, msg('playing-loop', { index: (k + 1) })), h('div', { class: 'two' }, b(msg('playing-undo'), 'loop.undo', 'undo'), b(msg('playing-redo'), 'loop.redo', 'redo')), l.state === 'STOP' ? b(msg('playing-play'), 'loop.play', 'play') : b(msg('playing-stop'), 'loop.stop'), b(msg('playing-clear'), 'loop.clear')]));
    side.append(h('button', { type: 'button', class: 'pl-b', 'data-k': 'looplab', onclick: () => window.S88Surface.page.enter('room:looplab') }, icon('studioTape', 15), msg('looplab-title')));
    const arcs = [...rings.querySelectorAll('.arc')];
    const tick = () => {
      const now = state();
      // Once for each change: under an open room these cards are not made again, and it would ask at every frame.
      if (now !== was && !P.dragging) { was = now; return g.paint(); }
      arcs.forEach((a, i) => {
        const q = A.loopOf(i), p = q.state === 'EMPTY' || q.state === 'ARMED' ? 0 : clamp(A.loopProgress(i) || 0, 0, 1);
        if (a.at !== p) { a.at = p; a.setAttribute('stroke-dasharray', `${p * RING} ${RING}`); }
      });
      return loops().some(l => /^(REC|DUB|PLAY)$/.test(l.state));
    };
    window.S88Frames.on(box, tick); return box;
  }
  const k = sel(), l = A.loopOf(k);
  return { id: 'loops', name: msg('playing-loops'), sections: [{ w: [6, 6, 7], body: loopBody }], more: () => [{ name: msg('playing-loop', { index: (k + 1) }), off: !l.frames, list: [knob({ id: 'lpl', label: msg('playing-level'), min: 0, max: 200, def: 100, value: l.level ?? 100, hue: 'level', shape: 'cap', color: c, format: v => Units.percent(v), set: v => C.exec('loop.level', { k, value: v }), done: g.paint }), knob({ id: 'lpf', label: msg('playing-keeps'), min: 0, max: 100, def: 100, value: l.fade ?? 100, hue: 'time', shape: 'cap', color: c, format: v => Units.percent(v), about: msg('playing-how-much-of-what-is-there'), set: v => C.exec('loop.fade', { k, value: v }), done: g.paint }),
    h('div', { class: 'g-list' }, [[msg('playing-control-half-as-long'), 'loop.half'], [msg('playing-control-twice-as-long'), 'loop.double']].map(([x, id]) => h('button', { type: 'button', class: 'pl-b', disabled: !C.when(id, { k }), onclick: () => { C.exec(id, { k }); g.paint(); } }, x)), lamp(msg('playing-backwards'), !!l.rev, g.Z.LIGHT.solo, { disabled: !C.when('loop.reverse', { k }), onclick: () => { C.exec('loop.reverse', { k }); g.paint(); } }))] }] };
};
})();
