// BUCHLA 100 (#/open/lab/buchla-100): the first West Coast modular as a page. The instrument is a rack like any other: the cabinet
// ui/spl/racks/hundred.spl and its ten patches, played by the engine on a track of the song, drawn by ui/kit/hundred-panel.js and
// patched by the hands of ui/rack-studio.js, so every change is in the song and can be undone. Here is what stands over it: a
// scope, one turn of the sequencer printed as a file, kept as notes, or kept as a loop for the RADIOPHONIC WORKSHOP's decks.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const W = root.S88Workshop, { h, button, builders, keepTake } = W, RS = () => root.S88RackStudio, R = () => root.S88Racks, M = () => root.S88;
const RATE = 48000, ID = 'hundred';
/** the patch on the page's track: what its panels say */
function patch() {
  const track = RS().state.track, at = R() && R().rackAt(M().song, track); if (!at) return null;
  const e = M().song.micro[at.design], mods = R().rackOf(e.graph).modules, knob = (n, name, or) => { const m = mods.find(q => q.name.startsWith(n)), k = m && m.knobs.find(q => q.name === name); return k ? k.value : or; };
  const row = l => Array.from({ length: 8 }, (_, i) => knob('123', l + (i + 1), 0));
  return { track, title: (RS().state.data.racks.find(r => r.id === RS().state.rack) || { title: S88L10n.t('ui-buchla-100-hundred-title') }).title, tempo: knob('140', 'TEMPO', 112), stages: Math.round(knob('123', 'STAGES', 8)), base: RS().baseNote(), a: row('A'), b: row('B') };
}
/** TURNS of the sequencer from the engine, faster than they are heard, and TAIL seconds after the key is let go: {l, r, turn: a turn's frames} */
async function render(p, turns, tail) {
  const song = JSON.parse(JSON.stringify(M().song)), turn = Math.round(p.stages * 30 / p.tempo * RATE), end = turn * turns, frames = end + Math.round(tail * RATE), l = new Float32Array(frames), r = new Float32Array(frames);
  for (const t of song.tracks) Object.assign(t, { mute: 0, solo: 0 });
  const e = await root.S88Web.offline(RATE);
  try {
    e.call('setSong', JSON.stringify(root.S88Hosts ? root.S88Hosts.expand(song) : song)); for (let i = 0; i < 8; ++i) e.process(128); e.call('noteOn', p.track, p.base, 100);
    for (let at = 0; at < frames;) { const n = Math.min(128, frames - at, at < end ? end - at : 128), [x, y] = e.process(n); l.set(x.subarray(0, n), at); r.set(y.subarray(0, n), at); at += n; if (at === end) e.call('noteOff', p.track, p.base); }
  } finally { e.free(); }
  return { l, r, turn };
}
function wav(name, { l, r }) {
  const format = { rate: RATE, frames: l.length, bits: 16, float: false }, X = root.S88Export, url = URL.createObjectURL(new Blob([X.wavHeader(format), X.encoder(format).write(l, r)], { type: 'audio/wav' }));
  h('a', { download: name + '.wav', href: url }).click(); setTimeout(() => URL.revokeObjectURL(url), 30000);
}
/** the sound as it leaves the engine, drawn while there is any */
function scope(c) {
  let tap = null, ac = null, frame = 0, still = false; const g = c.getContext('2d'), data = new Float32Array(1024);
  const line = v => { const { width: w, height: y } = c; g.fillStyle = '#0d1614'; g.fillRect(0, 0, w, y); g.strokeStyle = '#24403a'; g.beginPath(); g.moveTo(0, y / 2); g.lineTo(w, y / 2); g.stroke(); g.strokeStyle = '#9be9b9'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < w; ++i) g.lineTo(i, y / 2 - (v ? v(i / w) : 0) * y * 0.48); g.stroke(); };
  const step = () => {
    frame = root.requestAnimationFrame(step); if (!c.offsetParent) return;
    const node = root.S88Web && root.S88Web.output && root.S88Web.output(); if (!node) return; if (!tap || ac !== node) { ac = node; tap = node.context.createAnalyser(); tap.fftSize = 2048; node.connect(tap); }
    tap.getFloatTimeDomainData(data); let at = 0, top = 0; for (const v of data) top = Math.max(top, Math.abs(v)); if (top < 0.0005) { if (!still) line(null); still = true; return; } still = false;
    for (let i = 1; i < 500; ++i) if (data[i - 1] <= 0 && data[i] > 0) { at = i; break; } // (it stands still: each trace starts as the wave crosses up)
    const k = Math.min(4, 0.9 / top); line(u => data[at + Math.floor(u * 500)] * k);
  };
  line(null); step(); return () => { root.cancelAnimationFrame(frame); if (tap && ac) try { ac.disconnect(tap); } catch (_) { /* a new engine has taken its place */ } };
}
builders['buchla-100'] = (el, host) => {
  el.className = 'b1'; // (the workshop's own buttons and paper stay out of the rack)
  const says = h('output', { 'aria-live': 'polite' }), name = h('input', { class: 'p-field', 'aria-label': msg('hundred-loop-name'), placeholder: msg('hundred-loop-name'), maxLength: 36 }), view = Object.assign(document.createElement('canvas'), { width: 320, height: 60 }), rack = h('div', { class: 'b1-rack' });
  let busy = false;
  const job = (label, work) => { const b = button(label, async () => { const p = patch(); if (busy || !p) return; busy = b.disabled = true; try { await work(p); } catch (e) { says.textContent = msg('hundred-could-not-make',{reason:e && e.message || String(e)}); root.S88Faults.error('', e); } finally { busy = b.disabled = false; } }, 'p-btn'); return b; };
  view.setAttribute('role', 'img'); view.setAttribute('aria-label', msg('hundred-scope'));
  el.append(h('div', { class: 'b1-bar' }, view,
    job(S88L10n.t('ui-buchla-100-print-wav-label'), async p => { wav(p.title, await render(p, 1, 2)); says.textContent = msg('hundred-printed',{count:p.stages}); }),
    job(S88L10n.t('ui-buchla-100-keep-notes-label'), p => { const notes = p.a.slice(0, p.stages).map((o, i) => ({ s: i * 2, n: p.base + Math.round(o * 12), l: 2, v: Math.round((0.15 + 0.85 * p.b[i]) * 110), p: 100, c: 0, r: 1, o: 0, g: 0, a: 0 })).filter((_, i) => p.b[i] > 0); if (!notes.length) { host.toast(msg('hundred-all-at-rest')); return; } host.commitNotes('HUNDRED', notes, 16, { track: p.track }); }),
    h('span', { class: 'b1-loop' }, name, job(S88L10n.t('ui-buchla-100-keep-loop-label'), async p => { const x = await render(p, 2, 0), one = x.l.slice(x.turn, 2 * x.turn).map((v, i) => (v + x.r[x.turn + i]) / 2), t = keepTake((name.value.trim() || p.title) + ' · ' + Math.round(p.tempo) + ' bpm · ' + p.stages + ' stages', one); says.textContent = msg('hundred-loop-ready',{name:t.name}); })),
    button(msg('hundred-open-workshop'), () => { root.location.hash = '#/open/lab/radiophonic'; }, 'p-btn'), says), rack);
  RS().mountCabinet(rack, ID, host); const dark = scope(view);
  return () => { dark(); RS().stopAll(); if (RS().state.el === rack) RS().state.el = null; };
};
})(window);
