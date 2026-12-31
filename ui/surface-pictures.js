// THE PICTURES OF SOUNDS, in the lists and on the maps: the wave that a sound's settings say, and a modelled instrument as it stands in
// the room (ui/kit/model-pictures.js). Defines window.S88SurfacePictures.
(function () {
'use strict';
const { h } = window.S88Plain;
const svg = (d, c) => h('span', { class: 'pic',
  html: `<svg viewBox="0 0 100 50" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="${c}" stroke-width="1.6" vector-effect="non-scaling-stroke"></path></svg>` });

/** some waves of a sound: how fast it comes and goes, and how bright it is */
function wavePic(tr, c) {
  const { ops, cut } = tr.patch, op = (ops || []).find(q => q.type !== 'OFF' && q.level > 0) || {}, e = op.env || { a: 5, d: 300, s: 60 };
  const bright = cut / 127, long = Math.max(500, e.a + e.d * 1.5);
  const loud = t => t < e.a ? t / Math.max(1, e.a) : e.s / 100 + (1 - e.s / 100) * Math.exp(-(t - e.a) / Math.max(30, e.d) * 2);
  let d = '';
  for (let i = 0; i <= 200; ++i) {
    const w = i / 200 * 70;
    let v = Math.sin(w);
    for (let k = 2; k < 6; ++k) v += Math.sin(w * k) / k * bright ** (k * 0.7);
    d += (i ? 'L' : 'M') + i / 2 + ' ' + (25 - v * loud(i / 200 * long) * 12).toFixed(1);
  }
  return svg(d, c);
}
/** @param {Operator} op @param {Patch} p */
function modelPic(op, p) {
  const photo = window.S88ModelPictures.photo(op, p);
  if (photo) return h('span', { class: 'mpic' }, h('img', { src: photo.src, loading: 'lazy', alt: '',
    style: { width: '100%', height: '100%', 'object-fit': 'contain' }, onerror: (/** @type {Event} */ e) => { if (e.currentTarget instanceof HTMLImageElement) e.currentTarget.hidden = true; } }));
  return null;
}
window.S88SurfacePictures = { wavePic, modelPic };
})();
