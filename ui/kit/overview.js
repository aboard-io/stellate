// The whole song on one screen (#/overview, key O): every track one thin line, with its clips, notes and levels, under
// the sections and the energy. It is a map, so it is also a way to go: press a place to go there on the timeline, press
// it twice (or Enter) to open its notes. The lines share the height there is, so 8 tracks are roomy and 32 still fit;
// under a finger's height the page scrolls. Drawn on one canvas a track, only when that track or the width changes.
(function (root) {
'use strict';
const K = root.S88Kit, h = K.h;
const COLS = ['#E52521', '#F07C00', '#D4A000', '#00A859', '#0099CC', '#1D5BFF', '#7B2CBF', '#D91E85'];
const colour = t => COLS[t % COLS.length];
const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const barsOf = sec => (sec.bars || 4) * (sec.repeat || 1);
/** a drum track's number of pads (0: not drums) */
const padsOf = tr => tr.mode === 3 ? Math.max(8, Math.min(16, (tr.kit || []).length)) : 0;
const MODES = { 0: 'Notes', 1: 'Notes', 2: 'Notes', 3: 'Drums' };

/** the song as a map: its sections with the bar each starts at, and the pattern each track plays there. Pure. */
function plan(song) {
  const sections = []; let bar = 0;
  const scenes = new Map((song.scenes || []).map(s => [s.id, s]));
  (song.sections || []).forEach((sec, i) => {
    const sc = scenes.get(sec.scene), bars = barsOf(sec);
    sections.push({ i, at: bar, bars, name: (sc && sc.name) || 'Section ' + (i + 1), pats: (sc && sc.pats) || [] });
    bar += bars;
  });
  return { sections, bars: Math.max(1, bar) };
}

/** the notes of a pattern as marks over `bars` bars: [start, length (bars), height 0..1 from the bottom, loudness 0..1].
 * A pattern repeats over its section; each drum repeats at its own length. Pure. */
function marks(pat, pads, bars) { // (pads: a drum track's number of pads, 0 for one that is not)
  const drums = pads > 0;
  const notes = pat.notes || [], total = bars * 16, len = Math.max(1, pat.len || 16), out = [];
  if (!notes.length) return out;
  let lo = 127, hi = 0; for (const n of notes) { lo = Math.min(lo, n.n); hi = Math.max(hi, n.n); }
  if (drums) { lo = 0; hi = pads - 1; } else { const mid = (lo + hi) / 2, half = Math.max(4, (hi - lo) / 2); lo = mid - half; hi = mid + half; }
  for (const n of notes) {
    const own = drums && Array.isArray(pat.padSteps) && pat.padSteps[n.n] > 0 ? pat.padSteps[n.n] : len;
    if (n.s >= own) continue;
    const y = drums ? 1 - (Math.min(pads - 1, n.n) + .5) / pads : (n.n - lo) / (hi - lo);
    for (let at = n.s; at < total && out.length < 6000; at += own) out.push([at / 16, Math.min(n.l || 1, total - at) / 16, y, (n.v == null ? 100 : n.v) / 127]);
  }
  return out;
}

/** the automation points that move a track's level, as [bar, 0..1], else null */
function levelLane(song, t) {
  const ln = (song.automation || []).find(l => l && l.on !== false && l.target && !l.target.module && l.target.track === t && (l.target.param === 'level' || l.target.paramKey === 'level'));
  return ln && Array.isArray(ln.points) && ln.points.length ? ln.points.map(p => [p.bar || 0, p.val == null ? .5 : p.val]) : null;
}

/** how much plays in each bar, 0..1: the tracks with notes there, each by how loud its notes are. Pure. */
function busy(song) {
  const map = plan(song), out = new Array(map.bars).fill(0);
  (song.tracks || []).forEach((tr, t) => { if (tr.mute) return;
    for (const s of map.sections) { const p = s.pats[t] >= 0 && (tr.patterns || [])[s.pats[t]]; if (!p) continue;
      const bar = new Array(s.bars).fill(0); for (const [a, l, , v] of marks(p, padsOf(tr), s.bars)) for (let b = Math.floor(a); b < Math.min(s.bars, a + l); b++) bar[b] = Math.max(bar[b], v);
      bar.forEach((v, b) => { if (s.at + b < out.length) out[s.at + b] += v; }); } });
  const top = Math.max(1, ...out); return out.map(v => v / top);
}

const rowHeight = (tracks, room) => Math.max(28, Math.min(72, Math.floor(room / Math.max(1, tracks))));

function drawTrack(cvs, song, map, t, w, hpx) {
  const dpr = Math.min(2, root.devicePixelRatio || 1), tr = song.tracks[t], g = cvs.getContext('2d');
  cvs.width = Math.round(w * dpr); cvs.height = Math.round(hpx * dpr); cvs.style.width = w + 'px'; cvs.style.height = hpx + 'px';
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, hpx);
  const px = w / map.bars, col = colour(t), line = css('--line'), surf = css('--surf');
  for (const s of map.sections) {
    const x = s.at * px, sw = s.bars * px, pat = (tr.patterns || [])[s.pats[t]];
    if (pat && s.pats[t] >= 0) {
      g.fillStyle = surf; g.fillRect(x, 1, sw - 1, hpx - 2);
      g.fillStyle = col; g.fillRect(x, 1, sw - 1, 2);
      const top = 5, room = hpx - 10, nh = tr.mode === 3 ? Math.max(1.5, Math.min(4, room / padsOf(tr) - .5)) : Math.max(2, Math.min(4, room / 10));
      for (const [a, l, y, v] of marks(pat, padsOf(tr), s.bars)) {
        g.globalAlpha = .35 + .65 * v;
        g.fillRect(x + a * px, top + (1 - y) * (room - nh), Math.max(1.2, l * px - .6), nh);
      }
      g.globalAlpha = 1;
    }
    g.fillStyle = line; g.fillRect(x + sw - 1, 0, 1, hpx);
  }
  const lane = levelLane(song, t);
  if (lane) {
    g.strokeStyle = css('--ink'); g.lineWidth = 1.5; g.setLineDash([3, 2]); g.beginPath();
    lane.forEach(([b, v], i) => { const x = b * px, y = 3 + (1 - v) * (hpx - 6); if (!i) g.moveTo(0, y); g.lineTo(x, y); if (i === lane.length - 1) g.lineTo(w, y); });
    g.stroke(); g.setLineDash([]);
  }
}

const TOP = 74; // (the sections and the energy under them)
const song = () => root.S88 && root.S88.song;
K.define('overview', {
  mount(el, spec, api) {
    const st = el._ov = { song: null, w: 0, sec: spec.section || 0, trk: spec.track || 0, raf: 0, rows: [] };
    el.classList.add('k-ov');
    const heads = h('div.k-ov-heads'), lanes = h('div.k-ov-lanes', { role: 'grid', 'aria-label': 'The whole song: tracks down, sections across' });
    const strip = h('div.k-ov-strip.k-rove', { role: 'toolbar', 'aria-label': 'Sections: press one to go to its first bar' }), power = h('canvas.k-ov-power', { role: 'img', 'aria-label': 'How much is playing, bar by bar' }), mark = h('div.k-ov-now', { 'aria-hidden': 'true' });
    el.append(heads, h('div.k-ov-side', null, strip, power, lanes, mark));
    const go = (sec, trk, open) => api.act(open ? { do: 'open_cell_editor', sec, track: trk } : { do: 'overview_go', sec, track: trk });

    function build(s) {
      const map = st.map = plan(s), side = el.querySelector('.k-ov-side'), w = st.w = Math.max(200, side.clientWidth);
      const H = rowHeight(s.tracks.length + ((el._kitSpec.video || []).length ? 1 : 0), el.clientHeight - TOP - 4), px = w / map.bars;
      st.H = H; st.px = px;
      el.style.setProperty('--ov-h', H + 'px');
      const anySolo = s.tracks.some(t => t.solo), was = document.activeElement && el.contains(document.activeElement) ? document.activeElement.dataset.key : '';
      strip.replaceChildren(...map.sections.map(x => h('button.k-ov-sec', { 'data-key': 's' + x.i, style: { width: x.bars * px + 'px', '--c': colour(x.i) }, title: x.name + ', bar ' + (x.at + 1) + ', ' + x.bars + ' bars', 'aria-label': x.name + ', from bar ' + (x.at + 1), onclick: () => api.act({ do: 'locate_bar', bar: x.at }) }, h('span', null, x.bars * px > x.name.length * 6.5 + 8 ? x.name : x.bars * px > 18 ? String(x.i + 1) : ''))));
      heads.replaceChildren(h('div.k-ov-top', null, map.bars + ' bars', h('small', null, 'How much plays')), ...s.tracks.map((t, i) => {
        const name = t.name || 'Track ' + (i + 1);
        return h('div.k-ov-head' + (t.mute || (anySolo && !t.solo) ? '.off' : ''), { style: { '--c': colour(i) } },
          h('button.k-ov-name', { title: 'Open ' + name, 'data-key': 'n' + i, onclick: () => api.act({ do: 'overview_go', track: i, only: true }) }, h('b', null, String(i + 1)), h('span', null, name)),
          h('span.k-ov-lvl', { role: 'img', 'aria-label': 'Level ' + Math.round(t.level == null ? 80 : t.level) }, h('i', { style: { width: (t.level == null ? 80 : t.level) + '%' } }), h('u.track-vu-fill', { 'data-vu-track': i })),
          h('button.k-ov-ms' + (t.mute ? '.on' : ''), { 'aria-label': 'Mute ' + name, 'aria-pressed': t.mute ? 'true' : 'false', 'data-key': 'm' + i, onclick: () => api.act({ do: 'toggle_mute', track: i }) }, 'M'),
          h('button.k-ov-ms.solo' + (t.solo ? '.on' : ''), { 'aria-label': 'Solo ' + name, 'aria-pressed': t.solo ? 'true' : 'false', 'data-key': 'o' + i, onclick: () => api.act({ do: 'toggle_solo', track: i }) }, 'S'));
      }));
      st.rows = s.tracks.map((t, i) => {
        const cvs = h('canvas', { 'aria-hidden': 'true' });
        const cells = map.sections.map(x => { const p = (t.patterns || [])[x.pats[i]];
          return h('button.k-ov-cell', { role: 'gridcell', tabindex: '-1', 'data-key': x.i + ':' + i, 'data-sec': x.i, 'data-trk': i, style: { left: x.at * px + 'px', width: x.bars * px + 'px' },
            'aria-label': (t.name || 'Track ' + (i + 1)) + ', ' + x.name + ': ' + (p ? (p.name || 'pattern ' + (x.pats[i] + 1)) + ', ' + (p.notes || []).length + (t.mode === 3 ? ' hits' : ' notes') : 'empty') }); });
        const row = h('div.k-ov-row' + (t.mute || (anySolo && !t.solo) ? '.off' : ''), { role: 'row' }, cvs, ...cells);
        drawTrack(cvs, s, map, i, w, H); return row;
      });
      lanes.replaceChildren(...st.rows);
      const scenes = el._kitSpec.video || []; let at = 0; // (the pictures have scenes of their own, laid end to end)
      if (scenes.length) {
        heads.append(h('div.k-ov-head', { style: { '--c': 'var(--violet)' } }, h('button.k-ov-name', { 'data-key': 'video', title: 'Open the video', onclick: () => api.act({ do: 'toggle_row_zoom', row: 'video' }) }, h('b', { html: '' }), h('span', null, 'VIDEO'))));
        lanes.append(h('div.k-ov-row.k-ov-video', { role: 'row' }, ...scenes.map((v, i) => { const x = at * px, bw = Math.min(v.bars, map.bars - at) * px; at += v.bars;
          return bw < 1 ? null : h('div.k-ov-scene', { role: 'gridcell', style: { left: x + 'px', width: bw + 'px' }, title: v.name }, bw > v.name.length * 6.2 + 10 ? v.name : bw > 18 ? String(i + 1) : ''); })));
      }
      const dpr = Math.min(2, root.devicePixelRatio || 1), pg = power.getContext('2d'), full = busy(s);
      power.width = w * dpr; power.height = 40 * dpr; power.style.width = w + 'px'; pg.scale(dpr, dpr); pg.fillStyle = css('--ink'); pg.globalAlpha = .78;
      full.forEach((v, b) => pg.fillRect(b * px, 38 - v * 34, Math.max(1, px - .6), v * 34));
      st.song = s;
      const now = cell(st.sec, st.trk); if (now) now.tabIndex = 0;
      if (was) { const back = el.querySelector('[data-key="' + CSS.escape(was) + '"]'); if (back) { back.tabIndex = 0; back.focus({ preventScroll: true }); } }
    }
    const cell = (sec, trk) => el.querySelector('.k-ov-cell[data-key="' + sec + ':' + trk + '"]');
    lanes.addEventListener('click', ev => { const c = ev.target.closest('.k-ov-cell'); if (!c) return; const sec = +c.dataset.sec, trk = +c.dataset.trk;
      if (ev.detail === 0) return go(sec, trk, true); // (Enter, Space, or a screen reader's press)
      clearTimeout(st.wait); st.wait = setTimeout(() => go(sec, trk, false), 220); });
    lanes.addEventListener('dblclick', ev => { const c = ev.target.closest('.k-ov-cell'); if (c) { clearTimeout(st.wait); go(+c.dataset.sec, +c.dataset.trk, true); } });
    lanes.addEventListener('keydown', ev => {
      const c = ev.target.closest('.k-ov-cell'); if (!c || ev.metaKey || ev.ctrlKey || ev.altKey) return;
      const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], Home: [-999, 0], End: [999, 0] }[ev.key]; if (!step) return;
      ev.preventDefault(); ev.stopPropagation();
      const max = (v, n) => Math.max(0, Math.min(n - 1, v)); st.sec = max(+c.dataset.sec + step[0], st.map.sections.length); st.trk = max(+c.dataset.trk + step[1], st.rows.length);
      const to = cell(st.sec, st.trk); if (to && to !== c) { c.tabIndex = -1; to.tabIndex = 0; to.focus(); }
    });
    st.build = build;
    let last = -1;
    const loop = () => {
      if (!el.isConnected) { cancelAnimationFrame(st.raf); st.watch.disconnect(); return; }
      st.raf = requestAnimationFrame(loop);
      const s = song(); if (!s) return;
      if (s !== st.song) build(s);
      const bar = root.S88SplHome && root.S88SplHome.barNow || 0, x = Math.round(bar * st.px * 2) / 2;
      if (x !== last) { last = x; mark.style.transform = 'translateX(' + x + 'px)'; }
    };
    st.watch = new ResizeObserver(() => { const side = el.querySelector('.k-ov-side'); if (st.song && side && (Math.abs(side.clientWidth - st.w) > 1 || rowHeight(st.song.tracks.length + ((el._kitSpec.video || []).length ? 1 : 0), el.clientHeight - TOP - 4) !== st.H)) st.song = null; });
    requestAnimationFrame(() => { st.watch.observe(el); loop(); });
  },
  update(el, spec) { const k = spec.look + JSON.stringify(spec.video); if (el._ov && k !== el._ov.look) { el._ov.look = k; el._ov.song = null; } },
});
root.S88Overview = { plan, marks, busy, levelLane, rowHeight };
if (typeof module !== 'undefined') module.exports = root.S88Overview;
})(typeof window !== 'undefined' ? window : globalThis);
