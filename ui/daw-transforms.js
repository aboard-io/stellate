// ARRANGE LOWER-PANEL TRANSFORM TAB (docs/TRANSFORMS.md; ui/daw-transforms.js).
// Mounts the shared S88TransformGrid on the selected clip/track in the DAW lower panel.
// Lazy-loaded on demand via later.mjs. Defines window.S88DawTransforms.
/* global window */
(function () {
'use strict';
const W = /** @type {any} */ (window);

function mount(/** @type {any} */ g, /** @type {HTMLElement} */ box) {
  const M = W.S88, C = W.S88C, A = W.S88App, Doc = W.S88Doc, Grid = W.S88TransformGrid;
  if (!Grid || !M || !M.song) return;
  const t = g.U.t;
  const tr = M.song.tracks[t];
  if (!tr) return;
  const p = Math.max(0, g.patAt(g.U.k, t));
  const pat = tr.patterns[p] || tr.patterns[0];
  const link = A.transforms?.activeLinkFor?.(M.song, t);
  const initialProg = link?.program || pat?.transform?.program || A.transforms?.current;
  const wrap = W.S88Plain.h('div', { style: { padding: '8px', width: '100%', flex: '1 1 100%', 'max-width': '620px' } });
  box.replaceChildren(wrap);

  Grid.mount(wrap, {
    program: initialProg,
    live: !!(link?.live ?? pat?.transform?.live ?? true),
    canWriteOut: !!(link?.live || pat?.transform?.live),
    sourceNotes: () => {
      const curPat = M.song.tracks[t]?.patterns?.[p] || M.song.tracks[t]?.patterns?.[0];
      if (!curPat) return [];
      if (link && link.baseNotes) return link.baseNotes;
      if (curPat.transform?.sourceNotes) return curPat.transform.sourceNotes;
      return curPat.notes || [];
    },
    context: () => A.transforms.ctxOf(M.song, t),
    previewOnMount: false,
    onApply(/** @type {any} */ prog, /** @type {any} */ o) {
      if (Doc.tried) Doc.tried();
      C.exec('transform.apply', {
        program: prog,
        t,
        p,
        live: o.live,
        separateVoices: false,
      });
      g.paint();
    },
    onWriteOut() {
      if (Doc.tried) Doc.tried();
      C.exec('transform.writeOut', { t, p });
      g.paint();
    },
  });
}

W.S88DawTransforms = { mount };
})();
