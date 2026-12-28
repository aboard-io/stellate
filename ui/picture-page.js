// A picture script (ui/spl/pictures/*.spl) opened: it runs in the hidden page (ui/song-runner.js) in an empty song, and
// what the video chip draws is shown here, going round. An effect or a wipe changes a picture that is there already, so
// those are given one, and you choose which. Defines window.S88PicturePage: mount(element, {id, title}), close().
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const h = (/** @type {string} */ what, /** @type {any} */ attrs, /** @type {any[]} */ ...kids) => root.S88Kit.h(what, attrs, ...kids);
const UNDER = [['CUBE', 'Cube'], ['WORDS', 'Words'], ['BARS', 'Bars'], ['GLOBE', 'Globe'], ['TUNNEL', 'Tunnel'], ['PLASMA', 'Plasma']];
const STEPS = 64, BPM = 120; // (four bars round)
/** @type {any} */ let now = null;
const close = () => { if (now) { cancelAnimationFrame(now.raf); now.el.remove(); now = null; } };

/** the song the script made, ready to look at: { song, on } (on: it changes a picture that must be given to it)
 * @param {any} made @param {string} under */
const dress = (made, under) => {
  const song = JSON.parse(JSON.stringify(made)), v = song.video; if (!v) return { song, on: false };
  const card = (v.generators || [])[0], chans = v.channels;
  if (card && !chans.some((/** @type {any} */ c) => c.gen === 'USER' || c.gen === 'CLIP')) { // (a source kept for later: put on the air)
    chans.forEach((/** @type {any} */ c) => { c.fader = 0; }); const { name, ...rest } = card; Object.assign(chans[0], rest, { fader: 255, blend: 'KEY' });
    return { song, on: false };
  }
  const i = chans.findIndex((/** @type {any} */ c) => c.fx >= 0 || c.wprog >= 0); if (i < 0) return { song, on: false };
  chans.forEach((/** @type {any} */ c, /** @type {number} */ k) => { if (k !== i) c.fader = 0; });
  Object.assign(chans[i], { gen: under, fader: 255, text: under === 'WORDS' ? 'STELLATE' : '', font: 'WIDE' });
  if ((under === 'WORDS' || under === 'CUBE') && chans[i].fx >= 0 && i < 3) { // (a picture behind it: a shadow falls on something)
    const top = chans[3]; chans[3] = chans[i]; chans[i] = Object.assign(top, { gen: 'PLASMA', fader: 110, blend: 'KEY', fx: -1, wprog: -1 }); chans[3].blend = 'KEY';
  }
  if (chans[i].wprog >= 0) v.cues = [0, 2].flatMap(bar => [{ bar, ch: i, do: 'WIPE IN', wipe: -2, beats: 3 }, { bar: bar + 1, ch: i, do: 'WIPE OUT', wipe: -2, beats: 3 }]);
  return { song, on: true };
};

/** @param {Element} stage @param {{ id: string, title?: string, source?: string }} what (source: its script as edited here) */
function mount(stage, what) {
  if (now && now.id === what.id && stage.contains(now.el)) return;
  close();
  const k = root.S88LabKit, cv = h('canvas.pic-screen', { width: 320, height: 200, role: 'img', 'aria-label': msg('picture-page-made-by',{name:what.title || what.id}) }), say = h('p.lr-say', { role: 'status' }, msg('picture-page-drawing-it'));
  const at = root.S88Plain.range({ label: msg('picture-page-where-in-the-picture'), thin: true, bare: true, max: STEPS - 1, step: 1, set: (/** @type {number} */ v) => { n.step = v; n.going = false; bar(); } }); at.classList.add('pic-at');
  const play = k.button(msg('picture-page-pause'), () => { n.going = !n.going; bar(); }, { icon: 'stop', main: true });
  const pick = k.seg('Shown on', UNDER, 'CUBE', (/** @type {string} */ v) => { if (n.made) Object.assign(n, dress(n.made, v)); }), under = k.group(msg('picture-page-shown-on'), pick); under.hidden = true;
  const el = h('section.pic', { 'aria-label': what.title || what.id }, cv, h('div.pic-bar', null, play, at, under), say);
  const n = now = { id: what.id, el, raf: 0, step: 0, going: !root.S88Kit.reduced(), song: /** @type {any} */ (null), made: /** @type {any} */ (null), on: false };
  const bar = () => play.set(n.going ? 'Pause' : 'Play', n.going ? 'stop' : 'play');
  bar(); stage.replaceChildren(el);
  let last = performance.now(), busy = false;
  const frame = (/** @type {number} */ t) => {
    if (now !== n) return; n.raf = requestAnimationFrame(frame); if (!el.isConnected) return close();
    if (n.going && n.song) { n.step = (n.step + (t - last) / 1000 * BPM / 15) % STEPS; at.sees(Math.floor(n.step)); } last = t;
    if (!n.song || busy) return; busy = true;
    root.S88Songs.picture(n.song, n.step).then((/** @type {any} */ f) => {
      if (!f || now !== n) return; if (cv.width !== f.w) cv.width = f.w; if (cv.height !== f.h) cv.height = f.h;
      cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(f.px), f.w, f.h), 0, 0); if (!cv.dataset.drawn) { cv.dataset.drawn = '1'; say.textContent = ''; }
    }).finally(() => { busy = false; });
  };
  n.raf = requestAnimationFrame(frame);
  (async () => {
    const path = 'spl/pictures/' + what.id + '.spl';
    const src = what.source || await fetch(path).then(r => { if (!r.ok) throw new Error(S88L10n.t('ui-picture-page-there-is-no-picture-called-id-error', { id: String(what.id) })); return r.text(); });
    const r = await root.S88Songs.cell(src); if (now !== n) return;
    if (!r.ok) throw new Error((r.line ? 'Line ' + r.line + ': ' : '') + r.error);
    n.made = r.song; Object.assign(n, dress(r.song, 'CUBE')); under.hidden = !n.on;
  })().catch(e => { if (now === n) { say.textContent = String(e && e.message || e); say.classList.add('is-bad'); } });
}
root.S88PicturePage = { mount, close, dress };
})(window);
