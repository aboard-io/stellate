// ARRANGE LOWER-PANEL TRANSFORM TAB (docs/TRANSFORMS.md; ui/daw-transforms.js).
// Mounts the shared S88TransformGrid on the selected clip/track in the DAW lower panel.
// Lazy-loaded on demand via later.mjs. Defines window.S88DawTransforms.
/* global window */
(function () {
'use strict';

/** @param {DawTransformsHost} g @param {HTMLElement} box */
function mount(g, box) {
  const M = window.S88, C = window.S88C, A = window.S88App, Doc = window.S88Doc, Grid = window.S88TransformGrid;
  if (!Grid || !M || !M.song) return;
  const t = g.U.t;
  const tr = M.song.tracks[t];
  if (!tr) return;
  const p = g.patAt(g.U.k, t);
  if (p < 0) return;
  const pat = tr.patterns[p] || tr.patterns[0];
  const link = A.transforms?.activeLinkFor?.(M.song, t, p);
  const initialProg = link?.program || pat?.transform?.program || A.transforms?.current;
  const wrap = window.S88Plain.h('div', { style: { padding: '8px', width: '100%', flex: '1 1 100%', 'max-width': '620px' } });
  box.replaceChildren(wrap);

  const input = A.transforms.previewInput(M.song, t, p);
  Grid.mount(wrap, {
    program: initialProg,
    live: !!(link?.live ?? pat?.transform?.live ?? true),
    canWriteOut: !!(link?.live || pat?.transform?.live),
    sourceNotes: input.notes,
    context: input.context,
    previewOnMount: false,
    onApply(prog, o) {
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
      C.exec('transform.writeOut', { t, p, id: link?.id });
      g.paint();
    },
  });
}

window.S88DawTransforms = { mount };
})();
