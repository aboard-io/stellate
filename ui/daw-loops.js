// Four loops of sound from the chosen track or the microphone. Read the bridge status without loading the recording commands.
// The choices persist across paints, but each card listens to the track for which it was made.
(function () {
'use strict';
const msg = window.S88L10n.t, M = window.S88, A = window.S88App, C = window.S88C;
const P = window.S88Plain, { h, icon } = P, S = () => M.song, choices = new Map();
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
  const track = S().tracks[t], who = M.whos(), id = who[t]?.id;
  if (!track || !who[t]) return null;
  if (track.mode === 4 && !track.clips?.length &&
      !M.looper.loops.some(l => l.state !== 'EMPTY' && l.state !== 'STOP')) return null;
  for (const old of choices.keys()) if (!who.some(tr => tr.id === old)) choices.delete(old);
  if (!choices.has(id)) choices.set(id, { src: 'sound', bars: 1 });
  const K = choices.get(id);
  const said = l => (l.state === 'PLAY' || l.state === 'DUB') && !g.playing() ? msg('playing-goes-with-the-song') : WORD[l.state] || '', loops = () => M.looper.loops, sel = () => M.looper.sel | 0;
  const edit = () => window.S88DawLoopEdit(g, t, K);
  const RING = 2 * Math.PI * 42;
  function ring(k) { const l = loops()[k], c = l.state === 'REC' || l.state === 'DUB' || l.state === 'ARMED' ? '#d3270f' : l.state === 'PLAY' ? '#1f9a58' : '#8d9596', inner = l.state === 'EMPTY' || l.state === 'ARMED' ? '<circle cx="60" cy="60" r="13" fill="#d3270f"/>' : l.state === 'REC' || l.state === 'STOP' ? `<path d="M52 45L75 60L52 75Z" fill="${c}"/>` : l.state === 'PLAY' ? '<path d="M60 47V73M47 60H73" stroke="#1c1e21" stroke-width="6" stroke-linecap="round"/>' : '<path d="M46 61L56 71L75 50" fill="none" stroke="#1c1e21" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>';
    return h('button', { type: 'button', class: 'py-ring', 'data-k': 'loop' + k, 'aria-pressed': String(sel() === k), 'aria-label': msg('playing-loop-state', { index: k + 1, state: said(l), next: NEXT[l.state] || '' }), title: NEXT[l.state], onclick: () => edit().press(k) }, h('span', { style: { display: 'contents' }, html: `<svg viewBox="8 8 104 104" aria-hidden="true"><circle cx="60" cy="60" r="42" fill="none" stroke="#dbe0e0" stroke-width="11"/><circle class="arc" cx="60" cy="60" r="42" fill="none" stroke="${c}" stroke-width="11" stroke-linecap="butt" stroke-dasharray="0 ${RING}" transform="rotate(-90 60 60)"/>${inner}</svg>` }), msg('playing-loop', { index: (k + 1) }), h('small', null, said(l))); }
  const state = () => loops().map(l => [l.state, l.undo, l.redo, !!l.frames, l.level, l.fade, l.steps, l.rev, l.layers].join()).join('|') + sel() + g.playing();
  const key = [id, t, track.name, K.src, K.bars, state(), g.U.open.has('loops'), window.S88L10n.lang?.()].join('|');
  function loopBody() {
    const rings = h('div', { class: 'py-rings' }, loops().map((_, k) => ring(k))), side = h('div', { class: 'py-side' }), box = h('div', { class: 'py-loops', 'data-scroll': 'loops' + id }, rings, side); let was = state();
    const k = sel(), l = loops()[k], b = (label, id, ic) => h('button', { type: 'button', class: 'pl-b', 'data-k': /loop\.(play|stop)$/.test(id) ? 'loop.toggle' : id, disabled: !C.when(id, { k }), onclick: () => { C.exec(id, { k }); g.paint(); } }, ic && icon(ic, 14), label);
    const from = P.choice(msg('playing-what-is-recorded'), [['sound', g.nice(S().tracks[t].name)], ['mic', msg('playing-microphone')]], K.src, v => { K.src = v; if (v === 'sound' && !K.bars) K.bars = 1; g.paint(); }), len = P.choice(msg('playing-length-of-a-new-loop'), [...(K.src === 'mic' ? [[0, msg('playing-free-length')]] : []), [1, msg('count-bars', { count: 1 })], [2, window.S88L10n.number(2)], [4, window.S88L10n.number(4)]], K.bars, v => { K.bars = v; g.paint(); });
    side.append(...(l.state === 'EMPTY' || l.state === 'ARMED' ? [h('b', null, msg('playing-record-from')), from, h('b', null, msg('playing-for')), len] : [h('b', null, msg('playing-loop', { index: (k + 1) })), h('div', { class: 'two' }, b(msg('playing-undo'), 'loop.undo', 'undo'), b(msg('playing-redo'), 'loop.redo', 'redo')), l.state === 'STOP' ? b(msg('playing-play'), 'loop.play', 'play') : b(msg('playing-stop'), 'loop.stop'), b(msg('playing-clear'), 'loop.clear')]));
    side.append(h('button', { type: 'button', class: 'pl-b', 'data-k': 'looplab', onclick: () => window.S88Surface.page.enter('room:looplab') }, icon('studioTape', 15), msg('looplab-title')));
    const arcs = [...rings.querySelectorAll('.arc')];
    const tick = () => {
      if (document.hidden || box.closest('.za-f.rest') || !window.S88Frames.sees(box)) return false;
      const now = state();
      // Once for each change: under an open room these cards are not made again, and it would ask at every frame.
      if (now !== was && !P.dragging) { was = now; return g.paint(); }
      arcs.forEach((a, i) => {
        const q = loops()[i], p = q.state === 'EMPTY' || q.state === 'ARMED' ? 0 : clamp(A.loopProgress(i) || 0, 0, 1);
        if (a.at !== p) { a.at = p; a.setAttribute('stroke-dasharray', `${p * RING} ${RING}`); }
      });
      return loops().some(l => /^(REC|DUB|PLAY)$/.test(l.state));
    };
    window.S88Frames.on(box, tick); return box;
  }
  return { key, id: 'loops', name: msg('playing-loops'), sections: [{ w: [6, 6, 7], fits: true, body: loopBody }], more: () => edit().more() };
};
})();
