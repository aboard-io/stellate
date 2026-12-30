// THE PICTURES OF SOUNDS, in the lists and on the maps: the wave that a sound's settings say, and a modelled instrument as it stands in
// the room (ui/kit/model-pictures.js). Defines window.S88SurfacePictures.
(function () {
'use strict';
const { h } = window.S88Plain;
// The standalone track face uses this curve without opening a song editor.
window.S88Plain.filterPlot = {
  get types() { return window.S88.FILTERS; },
  uses: (type, field) => window.S88.filterUses(type, field),
  curve: (...args) => window.S88D.filterCurve(...args)
};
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
function modelPic(op, p) {
  const d = window.S88ModelPictures.draw(op, p, 360, 210, { bare: true, still: true });
  return d ? h('span', { class: 'mpic', html: `<svg class="mp" viewBox="0 0 360 210" width="100%" height="100%">${d}</svg>` }) : null;
}
window.S88SurfacePictures = { wavePic, modelPic };
})();
