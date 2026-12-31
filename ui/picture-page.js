(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const h = (/** @type {string} */ what, /** @type {any} */ attrs, /** @type {any[]} */ ...kids) => root.S88Kit.h(what, attrs, ...kids);
const STEPS = 64, BPM = 120; // (four bars round)
/** @type {any} */ let now = null;
const close = () => { if (now) { cancelAnimationFrame(now.raf); now.el.remove(); now = null; } };


/** @param {Element} stage @param {{ id: string, title?: string, source?: string }} what (source: its script as edited here) */
function mount(stage, what) {
  if (now && now.id === what.id && stage.contains(now.el)) return;
  close();
  const k = root.S88LabKit, cv = h('canvas.pic-screen', { width: 1280, height: 720, role: 'img', 'aria-label': msg('picture-page-made-by',{name:what.title || what.id}) }), say = h('p.lr-say', { role: 'status' }, msg('picture-page-drawing-it'));
  const at = root.S88Plain.range({ label: msg('picture-page-where-in-the-picture'), thin: true, bare: true, max: STEPS - 1, step: 1, set: (/** @type {number} */ v) => { n.step = v; n.going = false; bar(); } }); at.classList.add('pic-at');
  const play = k.button(msg('picture-page-pause'), () => { n.going = !n.going; bar(); }, { icon: 'stop', main: true });
  const el = h('section.pic', { 'aria-label': what.title || what.id }, cv, h('div.pic-bar', null, play, at), say);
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
    const src = what.source || await fetch(path).then(r => { if (!r.ok) throw new Error('There is no picture called ' + what.id); return r.text(); });
    const r = await root.S88Songs.cell(src); if (now !== n) return;
    if (!r.ok) throw new Error((r.line ? 'Line ' + r.line + ': ' : '') + r.error);
    n.song = r.song;
  })().catch(e => { if (now === n) { say.textContent = String(e && e.message || e); say.classList.add('is-bad'); } });
}
root.S88PicturePage = { mount, close };
})(window);
