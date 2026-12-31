// WHAT STANDS ON THE SONG BESIDE ITS PATTERNS: the recordings and the free clips of a track, each with its sound drawn and each a thing to
// press; and on the ruler the marks of the song and the accents of its metre. Defines window.S88DawMarks: a function of the page's helpers (g).
(function () {
'use strict';
const W = window, msg = W.S88L10n.t, M = W.S88, { h } = W.S88Plain, S = () => M.song;
const secondsOfBar = () => Math.max(0.05, W.S88FreeForm?.beatsToSeconds(4, S()) ?? 2);

W.S88DawMarks = g => {
  /** the clips of a track: { i, name, from, to } in bars, and draw(canvas, w, h)
   * @param {number} t */
  function clipsOf(t) {
    const tr = S().tracks[t], white = 'rgba(255,255,255,.92)';
    if (!tr) return [];
    if (!tr.free) {
      return g.clipSpans(t).map((/** @type {{ name: string; from: number; to: number }} */ q, /** @type {number} */ i) => ({ i, name: q.name, from: q.from, to: q.to, comp: tr.clips?.[i]?.comp || null,
        draw: (/** @type {HTMLCanvasElement} */ c, /** @type {number} */ w, /** @type {number} */ high) => W.S88DawClips.draw(c.getContext('2d'), t, i, w, high, white) }));
    }
    const FF = W.S88FreeForm, one = secondsOfBar();
    return (tr.freeClips || []).map((c, i) => {
      const { startSec, durSec } = FF.clipSongRange(c, tr.timeBase || 'SECONDS', S());
      const kind = tr.mode === 4 || tr.freeKind === 'AUDIO' ? msg('map-audio') : 'MIDI';
      return { i, name: c.name || kind, from: startSec / one, to: (startSec + durSec) / one, comp: null,
        draw: (/** @type {HTMLCanvasElement} */ e, /** @type {number} */ w, /** @type {number} */ high) => W.S88DawFreeForm?.clipPicture(e, c, tr, w, high, white) };
    });
  }
  /** one click chooses a recording, and two open it. A free track's clips are opened by one */
  const hears = (t, q) => { const hand = g.TR?.hand, c = hand && !S().tracks[t].free && hand.clips(t)[q.i]; if (!c) return { onclick: () => press(t, q.i) };
    return hand.hears(c, () => press(t, q.i), g.U.mark?.t === t && g.U.mark.i === q.i); };
  const has = t => { const tr = S().tracks[t]; return tr.mode === 4 || !!tr.free; };
  /** the clip that is open of a free track, or null */
  const free = t => { const { U } = g; return S().tracks[t].free && U.t === t && !U.shut && U.tab === 'sound' ? W.S88App.U.audio?.clip || 0 : null; };
  /** @param {AudioComp} comp @param {number} width */
  function compName(comp, width) {
    const name = comp.name || msg('recording-takes'), both = name + ' · ' + comp.lanes.length;
    return g.wideOf(both,11) <= width - 12 ? both : name;
  }
  /** those of a row of the song, a bar `wide` px and the row `high` */
  function clips(t, wide, high) {
    const { U } = g, tr = S().tracks[t], bars = g.bars(), open = free(t), seenComps = new Set(), out = [];
    for (const q of clipsOf(t).filter(x => x.from < bars)) {
      const w = Math.max(6, (Math.min(bars, q.to) - q.from) * wide - 2), c = document.createElement('canvas');
      const on = tr.free ? open === q.i : !U.bus && U.mark?.t === t && U.mark.i === q.i;
      const from = Math.floor(q.from) + 1;
      const compObj = q.comp ? (tr.comps || []).find(x => x.id === q.comp) : null;
      const name = compObj?.name || q.name;
      c.width = Math.min(2048, Math.ceil(w * 2));
      c.height = Math.ceil((high - 10) * 2);
      q.draw(c, c.width, c.height);
      out.push(h('button', { type: 'button', class: 'clip4' + (q.comp ? ' comp-clip' : '') + (tr.mute ? ' off' : ''), 'data-k': `cl${t}.${q.i}`,
        'data-comp': q.comp || null,
        'aria-pressed': String(on || !tr.free && !!g.TR?.hand.among({ t, i: q.i })), 'data-main': on ? '' : null, 'aria-label': msg('daw-clip-said', { name, track: g.nice(tr.name), bar: from }), title: name,
        style: { left: q.from * wide + 1 + 'px', width: w + 'px', '--c': g.color(t) }, ...hears(t, q) }, c,
        !compObj && h('span', {class:'clip-title'}, name)));
      if (compObj && !seenComps.has(compObj.id)) {
        seenComps.add(compObj.id);
        const expanded = !!g.TR?.openComps?.has(t);
        const toggle = e => {
          e.preventDefault();
          e.stopPropagation();
          g.TR?.toggleComps?.(t);
        };
        const left = compObj.at / 16, end = Math.min(bars,left + compObj.len / 16);
        const width = Math.max(0,(end-left)*wide-2);
        // At smaller widths the track header still opens the lanes.
        const button = width >= 44;
        out.push(h(button ? 'button' : 'span', { class: 'comp-toggle', 'data-comp': compObj.id,
          ...(button ? {type:'button','data-k': `clcomp.${t}.${compObj.id}`, onclick:toggle,
            'aria-expanded':String(expanded),'aria-label':`${name} (${compObj.lanes.length})`} : {}),
          title:name, style:{left:left*wide+1+'px',width:width+'px','--c':g.color(t)} },
          h('span',{class:'clip-title'},compName(compObj,width))));
      }
    }
    return out;
  }
  /** a clip that is pressed is the one in hand, and its cards come */
  function press(t, i) {
    const { U } = g, app = W.S88App;
    app.U.audio ||= { clip: 0, sel: null, fx: 0, gain: -6, in: 2, out: 0, count: 1 };
    app.U.audio.clip = i;
    app.U.track = U.t = t;
    U.bus = null;
    U.mark = { t, i, at: clipsOf(t)[i]?.from || 0 };
    U.sel = [];
    U.tab = S().tracks[t]?.free?'sound':'notes';
    U.shut = false;
    g.paint();
  }

  /** the marks of the song, and where the metre leans, on the ruler */
  /** @param {HTMLElement} el @param {(bars: number, px?: number) => string} inBars */
  function ruler(el, inBars) {
    const s = S(), labels = W.S88MusicLabels, one = secondsOfBar(), metre = labels?.meterInfo?.(s.meter, 16);
    if (metre && !metre.unmetered && metre.groups?.length) {
      for (let bar = 0; bar < g.bars(); ++bar) {
        for (const a of metre.accents) {
          el.append(h('i', { class: 'accent ' + a.kind, 'aria-hidden': 'true', style: { left: inBars(bar + a.step / 16) } }));
        }
      }
    }
    if (metre && (metre.unmetered || metre.groups?.length)) {
      el.append(h('span', { class: 'metre', 'data-k': 'rmeter', title: msg('meter-title') }, metre.label));
    }
    for (const m of s.markers || []) {
      const at = W.S88FreeForm ? W.S88FreeForm.markerToSeconds(m, s) : m.at || 0;
      el.append(h('button', { type: 'button', class: 'rmk', style: { left: inBars(at / one) },
        title: msg('surface-marker-in', { name: m.name || msg('surface-marker'), base: m.timeBase || 'BEATS' }),
        onclick: ev => W.S88DawFreeForm?.markerMenu(ev.currentTarget, at, g.paint) }, m.name || msg('surface-marker-mark')));
    }
  }
  return { has, clips, free, ruler, compName };
};
})();
