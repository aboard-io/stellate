// Edits to the song that several pages share.

import { clamp, Doc, E, song } from './base.js';
import { ui } from './state.js';

export function dispatchQuiet(ops, opts) {
  ui.suppressRender = true;
  try { return Doc.dispatch(ops, opts); } finally { ui.suppressRender = false; }
}

export function ensureWritableSlotPattern(secIdx, trackIdx, needLen) {
  const s = song();
  const sc = E.sceneOf(s, secIdx);
  const tr = s.tracks[trackIdx];
  if (!sc || !tr) return -1;
  let pIdx = sc.pats[trackIdx];
  if (pIdx == null || pIdx < 0 || !tr.patterns[pIdx]) return -1;
  const shared = (s.scenes || []).filter(x => x.pats && x.pats[trackIdx] === pIdx).length > 1
    || E.sceneSections(s, secIdx).length > 1;
  if (shared && tr.patterns.length < E.PATTERNS_MAX) {
    const copyOps = E.copyCell(s, secIdx, trackIdx);
    if (copyOps.length && Doc.dispatch(copyOps, { label: 'FORK PATTERN FOR TRANSFORMS' })) {
      const sc2 = E.sceneOf(song(), secIdx);
      pIdx = sc2 ? sc2.pats[trackIdx] : pIdx;
    }
  }
  const sNow = song();
  const patNow = sNow.tracks[trackIdx].patterns[pIdx];
  if (patNow && (patNow.len || 16) < needLen) {
    const lenOps = E.setPatternLength(sNow, trackIdx, pIdx, clamp(needLen, 16, 256));
    if (lenOps.length) Doc.dispatch(lenOps, { label: 'EXPAND PATTERN', merge: 'tf:expand:' + secIdx + ':' + trackIdx });
  }
  return pIdx;
}
