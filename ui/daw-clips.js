// RECORDINGS ON THE PAGE: the picture of a recording's sound, wherever one is drawn (its clip in the song, its card in the drawer, the
// recording room), and the drawer of a row that plays them: a card for each clip, with its sound, its level and its fades.
// Every change is a clip.* command. Plugged in with S88Daw.plug('sound', ...). Defines window.S88DawClips:
//   picture       { come: how often one has come, wave(ctx, clip, geo, x0, x1, y, h, step, W, ink), ready(clip), state(clip) (0 not here, 1 here, 2 drawn), watch(fn) -> stop }  fn: one has come or been read
//   draw(ctx, t, i, w, h, ink)   clip I of row T, over a picture W wide
(function () {
'use strict';
const msg = window.S88L10n.t;
const Units = window.S88Units;
const { h } = window.S88Plain, M = window.S88, C = window.S88C, K = window.S88Clips, TK = window.S88Takes, PEAK = TK.PEAK, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const T = { rate: id => (TK.info(id) || {}).rate || 48000, len: id => (TK.info(id) || {}).frames || 0 };
// ======================================================================= the picture of a sound: loudest and quietest of every 64 frames
// (all that comes in one frame is drawn together, for it is the whole song that is drawn again)
const pics = new Map(); const watching = new Set(); let due = 0;
const drawn = () => { due ||= requestAnimationFrame(() => { due = 0; ++picture.come; for (const f of watching) f(); }); };
function peaks(id) {
  const p = pics.get(id); if (p) return p.data;
  const t = TK.info(id); if (!t) return null;
  const made = TK.picture(id); if (made && made.length === Math.ceil(t.frames / PEAK) * 2) { pics.set(id, { data: made }); return made; }
  const e = { data: null }, d = new Float32Array(Math.ceil(t.frames / PEAK) * 2); pics.set(id, e);
  TK.read(id, (x, at) => { TK.outlined(x, at, d); return new Promise(ok => setTimeout(ok, 0)); }) // (a part at a time: the music goes on)
    .then(() => { e.data = d; drawn(); }, () => { pics.delete(id); });
  return null;
}
/** a clip's sound between two pixels, as loud as it is heard: its level and its fades are in the picture. step(x): the song there */
function wave(g, c, G, x0, x1, y, ht, step, W, ink) {
  const d = peaks(c.media), mid = y + ht / 2, amp = ht / 2 * Math.pow(10, (c.gain || 0) / 20), a = Math.max(Math.floor(x0), 0), b = Math.min(Math.ceil(x1), W); g.fillStyle = ink;
  if (!d) { g.fillRect(a, mid, Math.max(0, b - a), 1); return; }
  const frame = v => { const p = clamp(Math.floor(v / G.len + 1e-9), 0, G.loops - 1), u = clamp(v - p * G.len, 0, G.len); return c.rev ? G.from + G.len - u : G.from + u; };
  const fi = c.fadeIn || 0, fo = c.fadeOut || 0, all = G.len * G.loops; let v0 = G.at(step(a)), f0 = frame(v0);
  for (let x = a; x < b; ++x) {
    const v1 = G.at(step(x + 1)), f1 = frame(v1); let p = Math.floor(Math.min(f0, f1) / PEAK), q = Math.ceil(Math.max(f0, f1) / PEAK), lo = 0, hi = 0; if (q <= p || q - p > all / PEAK / 2) q = p + 1; // (where a loop begins again, not the whole sound at once)
    for (let i = Math.max(0, p), by = Math.max(1, Math.floor((q - p) / 64)); i < q && i * 2 < d.length; i += by) { if (d[i * 2] < lo) lo = d[i * 2]; if (d[i * 2 + 1] > hi) hi = d[i * 2 + 1]; }
    const e = (fi && v0 < fi ? clamp(v0 / fi, 0, 1) : 1) * (fo && all - v0 < fo ? clamp((all - v0) / fo, 0, 1) : 1) * amp, up = clamp(hi * e, 0, ht / 2 - 2), dn = clamp(-lo * e, 0, ht / 2 - 2);
    g.fillRect(x, mid - up, 1, Math.max(1, up + dn)); v0 = v1; f0 = f1;
  }
}
/** a recording has come: what waits for it is drawn. The list is read again more often than another is in it */
let had = '';
M.onTakesDrawn = () => { const now = M.takes.map(t => t.id + ':' + t.frames).join(); if (now === had) return; had = now; drawn(); };
const picture = { come: 0, wave, state: c => (picture.ready(c) ? 2 : TK.info(c.media) ? 1 : 0), ready: c => !!peaks(c.media), watch: f => { watching.add(f); return () => watching.delete(f); } };
function draw(g, t, i, w, ht, ink) {
  const c = ((M.song.tracks[t] || {}).clips || [])[i]; if (!c || !TK.info(c.media)) return false;
  const G = K.geo(c, T, K.clock(M.song, M.tempoMap(M.song))); wave(g, c, G, 0, w, 0, ht, x => c.at + (G.end - c.at) * x / w, w, ink); return picture.ready(c);
}
/** The edge under the hand, in bars. A take can run out, and a loop can only grow by whole passes.
 * Keep the clock for the drag and use the same frame limits as clip.trim. */
function trimPreview(c) {
  if (!TK.info(c.media)) return null;
  const clock = K.clock(M.song, M.tempoMap(M.song));
  return (end, from, to) => {
    const q = end === 'from' ? K.trimStart(c, from * 16, T, clock) : K.trimEnd(c, to * 16, T, clock);
    return [q.at / 16, K.geo(q, T, clock).end / 16];
  };
}
window.S88DawClips = { picture, draw, trimPreview };

window.S88Daw.plug('sound', g => {
  const t = g.U.t, tr = M.song.tracks[t]; if (!tr || tr.mode !== 4 || !(tr.clips || []).length) return []; const col = g.color(t), secs = f => (f < 0.1 ? Units.ms(f * 1000) : Units.seconds(f));
  return tr.clips.map((c, i) => {
    const rate = T.rate(c.media), len = (c.len || T.len(c.media)) / rate, run = (id, args, merge) => { C.exec(id, { k: i, ...args }, { at: { track: t }, ...(merge && { merge }) }); };
    const knob = (k, label, value, o, put) => window.S88Controls.control({ id: `clip${t}.${i}.${k}`, k, label, value, color: col, done: g.paint, ...o, set: v => run('clip.set', { set: { [k]: put ? put(v) : v } }, `clip${t}.${i}.${k}`) });
    const fade = (k, label) => knob(k, label, Math.min(2, (c[k] || 0) / rate), { min: 0, max: Math.min(2, Math.max(0.1, len / 2)), step: 0.01, def: 0, shape: 'dial', format: secs }, v => Math.round(v * rate));
    const lamp = (label, id, on) => h('button', { type: 'button', class: 'pl-b', 'data-k': id + i, 'aria-pressed': String(!!on), onclick: () => { run(id); g.paint(); } }, label);
    return { id: `clip${t}.${i}`, name: c.name || msg('clips-recording'), most: 5, actsW: i ? 150 : 290, acts: [h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'alike' + i, onclick: () => run('library.alike', { t, clip: i }) }, msg('alike-sounds-like-this')),
      ...(i ? [] : [h('button', { type: 'button', class: 'pl-b', 'data-k': 'recs', onclick: () => g.enter('room:recording') }, msg('clips-record-and-edit'))])],
      sections: [{ w: [3, 4, 6], body: (w, ht) => {
        const cv = h('canvas', { class: 'clipwave', role: 'img', 'aria-label': msg('clips-duration', { name: c.name || msg('clips-recording'), time: secs(len) }) }), d = Math.min(2, devicePixelRatio || 1); cv.width = w * d; cv.height = ht * d; cv.style.width = w + 'px'; cv.style.height = ht + 'px';
        const show = () => { const x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height); return draw(x, t, i, cv.width, cv.height, col); }; if (!show()) { const stop = picture.watch(() => { if (!cv.isConnected || show()) stop(); }); } return cv; },
        list: [h('button',{class:'pl-b',style:{'min-height':'44px'},onclick:()=>window.S88Performance.bounce(g,t,'clip',i)},window.S88Plain.icon('export'),'Bounce'), knob('gain', msg('clip-control-level'), c.gain || 0, { min: -24, max: 12, def: 0, format: v => Units.db(v) }), window.S88Controls.control({ id: `clip${t}.${i}.speed`, k: 'speed', label: msg('clip-control-speed'), value: Math.log2(K.speed(c, T, K.clock(M.song, M.tempoMap(M.song)))), min: -4, max: 4, step: 1 / 12, def: 0, mid: true, color: col, done: g.paint, format: v => msg('clip-speed', { times: +(2 ** v).toFixed(2) }), set: v => run('clip.speed', { value: 2 ** v }, `clip${t}.${i}.speed`) }), knob('pitch', msg('clip-control-pitch'), c.pitch || 0, { min: -12, max: 12, def: 0, mid: true, format: v => Units.number(v, { sign: true }) }, v => Math.round(v)), fade('fadeIn', msg('clip-control-fade-in')), fade('fadeOut', msg('clip-control-fade-out')), h('div', { class: 'cliplamps' }, lamp(msg('clips-backwards'), 'clip.reverse', c.rev), lamp(msg('clips-silent'), 'clip.mute', c.mute),
          (!c.mode || c.mode==='FULL') && h('button',{class:'pl-b','aria-pressed':String(!!c.formantKeep),style:{'min-height':'44px'},
            onclick:()=>{run('clip.set',{set:{formantKeep:c.formantKeep?0:1}});g.paint();}},'Keep formants'))] }] };
  });
});
})();
