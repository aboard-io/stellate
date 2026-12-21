// The modulation matrix: routes from LFOs and envelopes, and the box a route is edited in.

import { clamp, clone, Doc, M, O, song } from './base.js';
import { getTrackSoundState } from './state.js';
import { previewNote } from './transport.js';
import { dispatchQuiet } from './document.js';
import { activePatchFor } from './sound.js';

export const N9_LFO_SRCS = [2, 3, 12, 13]; // Synth.cpp src[]

export const N9_MAT_MODES = [
  { v: 0, tag: 'OFF', name: 'Off' },
  { v: 1, tag: 'FM',  name: 'Phase FM' },
  { v: 2, tag: 'RNG', name: 'Ring Mod' },
  { v: 3, tag: 'SUB', name: 'Subtract' },
  { v: 4, tag: 'EXC', name: 'Excite' },
  { v: 5, tag: 'FLD', name: 'Wavefold' },
  { v: 6, tag: 'MSK', name: 'Env Mask' },
];

export function setN9MatrixEntry(trackIdx, src, dst, mode, amt, quiet = false) {
  const s = song();
  const tr = s && s.tracks && s.tracks[trackIdx];
  if (!tr || !tr.patch || src === dst) return;
  const sr = clamp(Math.round(src), 0, 3);
  const ds = clamp(Math.round(dst), 0, 3);
  const mm = clamp(Math.round(mode), 0, 6);
  const ma = clamp(Math.round(amt), -100, 100);
  const cur = Array.isArray(tr.patch.n9Mat) ? tr.patch.n9Mat.filter(e => Array.isArray(e) && e.length >= 4 && !(e[0] === sr && e[1] === ds) && e[0] !== e[1]) : [];
  if (mm > 0 && ma !== 0) cur.push([sr, ds, mm, ma]);
  const ops = [O.set(['tracks', trackIdx, 'patch', 'n9Mat'], cur.slice(0, 12))];
  const opts = { label: 'N9 MATRIX V' + (sr + 1) + '→V' + (ds + 1), merge: 'n9mat:' + trackIdx + ':' + sr + ':' + ds };
  if (quiet) dispatchQuiet(ops, opts);
  else Doc.dispatch(ops, opts);
}

export function setPatchModRoute(trackIdx, padIdx, lfoIdx, dstName, amt, quiet = false, fromTrackIdx = null) {
  const s = song();
  const tr = s && s.tracks && s.tracks[trackIdx];
  const pIdx = padIdx || 0;
  const patch = activePatchFor(tr, pIdx);
  if (!patch) return false;
  const validDst = (typeof M !== 'undefined' && typeof M.destId === 'function') ? M.destId(dstName) : dstName;
  if (!validDst || validDst === 'OFF') {
    console.warn('Ignored unknown modulation destination:', dstName);
    return false;
  }
  const li = clamp(Math.round(lfoIdx), 0, 3);
  const src = N9_LFO_SRCS[li];
  const a = clamp(Math.round(amt), -100, 100);
  const cur = Array.isArray(patch.mod) ? clone(patch.mod) : [];
  const idx = cur.findIndex(r => r && r.dst === validDst);
  const lfoWasUnused = !cur.some(r => r && r.src === src && r.amt);
  if (a === 0) {
    if (idx >= 0) cur.splice(idx, 1);
  } else if (idx >= 0) {
    cur[idx].src = src;
    cur[idx].amt = a;
  } else {
    const slot=cur.findIndex(r=>!r?.src||r.dst==='OFF');
    if(slot<0 && cur.length>=M.MAX_ROUTES)return false;
    cur[slot<0?cur.length:slot]={src,dst:validDst,amt:a,via:0};
  }
  const base = tr.mode === 3 ? ['tracks', trackIdx, 'kit', pIdx] : ['tracks', trackIdx, 'patch'];
  const ops = [O.set(base.concat(['mod']), cur.slice(0, 32))];
  if (a !== 0) {
    const lfos = Array.isArray(patch.lfo) ? clone(patch.lfo) : [];
    while (lfos.length <= li) {
      lfos.push({ shape: 0, rate: 50, div: 0, delay: 0, retrig: 1, uni: 0, depth: 100, glide: 0, steps: [], table: 'LFO SHAPES', pos: 0, posY: 0 });
    }
    let lfoDirty = !Array.isArray(patch.lfo) || patch.lfo.length <= li;
    if (fromTrackIdx != null && fromTrackIdx !== trackIdx && lfoWasUnused) {
      const srcTr = s.tracks && s.tracks[fromTrackIdx];
      const srcPatch = activePatchFor(srcTr, srcTr?.mode === 3 ? getTrackSoundState(fromTrackIdx).pad||0 : 0);
      const srcLfo = srcPatch && Array.isArray(srcPatch.lfo) && srcPatch.lfo[li];
      if (srcLfo) {
        lfos[li] = clone(srcLfo);
        lfoDirty = true;
      }
    }
    if (lfos[li] && !(Number(lfos[li].depth) > 0)) {
      lfos[li].depth = 100;
      lfoDirty = true;
    }
    if (lfoDirty) ops.push(O.set(base.concat(['lfo']), lfos));
  }
  const opts = { label: 'MOD → ' + validDst, merge: 'mod:' + trackIdx + ':' + validDst };
  if (quiet) dispatchQuiet(ops, opts);
  else Doc.dispatch(ops, opts);
  return true;
}

export function closeN9MatrixPopup() {
  const old = document.getElementById('n9-mat-pop');
  if (old) old.remove();

}

export function openN9MatrixPopup(trackIdx, src, dst, anchorEl) {
  closeN9MatrixPopup();
  const s = song();
  const tr = s && s.tracks && s.tracks[trackIdx];
  if (!tr || !tr.patch) return;
  const existing = Array.isArray(tr.patch.n9Mat) ? tr.patch.n9Mat.find(e => Array.isArray(e) && e[0] === src && e[1] === dst) : null;
  let curMode = existing ? clamp(Math.round(existing[2]), 0, 6) : 0;
  let curAmt = existing ? clamp(Math.round(existing[3]), -100, 100) : 60;
  const pop = document.createElement('div');
  pop.id = 'n9-mat-pop';
  pop.className = 'n9-mat-pop';
  const hdr = document.createElement('div');
  hdr.className = 'n9-mat-pop-hdr';
  hdr.innerHTML = '<span>V' + (src + 1) + ' → V' + (dst + 1) + '</span>';
  const clsBtn = document.createElement('button');
  clsBtn.type = 'button';
  clsBtn.className = 'n9-mini-btn';
  clsBtn.textContent = '×';
  clsBtn.onclick = closeN9MatrixPopup;
  hdr.appendChild(clsBtn);
  pop.appendChild(hdr);
  const pills = document.createElement('div');
  pills.className = 'n9-mat-pop-modes';
  const amtRow = document.createElement('div');
  amtRow.className = 'n9-mat-pop-amt';
  const dragBar = document.createElement('div');
  dragBar.className = 'n9-mat-dragbar';
  dragBar.setAttribute('role', 'slider');
  dragBar.setAttribute('aria-label', 'Matrix Depth');
  dragBar.setAttribute('aria-valuemin', '-100');
  dragBar.setAttribute('aria-valuemax', '100');
  dragBar.setAttribute('aria-valuenow', String(curAmt));
  const dragFill = document.createElement('div');
  dragFill.className = 'n9-mat-dragbar-fill';
  const dragLbl = document.createElement('span');
  dragLbl.className = 'n9-mat-dragbar-lbl';
  let barDragging = false;
  const syncAmtBar = () => {
    dragBar.setAttribute('aria-valuenow', String(curAmt));
    const pct = Math.abs(curAmt) * 0.5;
    if (curAmt >= 0) {
      dragFill.style.left = '50%';
      dragFill.style.width = pct.toFixed(1) + '%';
    } else {
      dragFill.style.left = (50 - pct).toFixed(1) + '%';
      dragFill.style.width = pct.toFixed(1) + '%';
    }
    dragFill.classList.toggle('neg', curAmt < 0);
    dragLbl.textContent = barDragging ? ((curAmt > 0 ? '+' : '') + curAmt + '%') : 'DEPTH';
  };
  syncAmtBar();
  const applyBarX = (ev, quiet) => {
    const r = dragBar.getBoundingClientRect();
    const norm = clamp((ev.clientX - r.left) / Math.max(1, r.width), 0, 1);
    curAmt = clamp(Math.round(norm * 200 - 100), -100, 100);
    if (curMode === 0 && curAmt !== 0) { curMode = 1; refreshBtns(); }
    syncAmtBar();
    setN9MatrixEntry(trackIdx, src, dst, curMode, curAmt, quiet);
  };
  dragBar.addEventListener('pointerdown', ev => {
    ev.preventDefault();
    ev.stopPropagation();
    barDragging = true;
    try { dragBar.setPointerCapture(ev.pointerId); } catch (_) {}
    applyBarX(ev, true);
  });
  dragBar.addEventListener('pointermove', ev => {
    if (!barDragging) return;
    applyBarX(ev, true);
  });
  dragBar.addEventListener('pointerup', ev => {
    if (!barDragging) return;
    barDragging = false;
    try { dragBar.releasePointerCapture(ev.pointerId); } catch (_) {}
    applyBarX(ev, false);
    syncAmtBar();
  });
  dragBar.addEventListener('pointercancel', () => {
    barDragging = false;
    syncAmtBar();
  });
  dragBar.appendChild(dragFill);
  dragBar.appendChild(dragLbl);
  const refreshBtns = () => {
    pills.querySelectorAll('button').forEach(b => {
      b.classList.toggle('active', Number(b.dataset.m) === curMode);
    });
  };
  N9_MAT_MODES.forEach(m => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'n9-mat-mpill m-' + m.tag.toLowerCase();
    b.dataset.m = String(m.v);
    b.title = m.name;
    b.textContent = m.tag;
    b.onclick = () => {
      curMode = m.v;
      if (curMode > 0 && curAmt === 0) { curAmt = 60; syncAmtBar(); }
      refreshBtns();
      setN9MatrixEntry(trackIdx, src, dst, curMode, curMode === 0 ? 0 : curAmt, false);
      previewNote(trackIdx, 60, 420);
    };
    pills.appendChild(b);
  });
  refreshBtns();
  amtRow.appendChild(dragBar);
  pop.appendChild(pills);
  pop.appendChild(amtRow);
  const quick = document.createElement('div');
  quick.className = 'n9-mat-pop-quick';
  [-100, -50, 0, 50, 100].forEach(qv => {
    const qb = document.createElement('button');
    qb.type = 'button';
    qb.className = 'n9-mini-btn';
    qb.textContent = qv > 0 ? '+' + qv : String(qv);
    qb.onclick = () => {
      curAmt = qv;
      syncAmtBar();
      if (qv === 0) curMode = 0;
      else if (curMode === 0) curMode = 1;
      refreshBtns();
      setN9MatrixEntry(trackIdx, src, dst, curMode, curAmt, false);
    };
    quick.appendChild(qb);
  });
  pop.appendChild(quick);
  document.body.appendChild(pop);
  // Clamp strictly inside viewport and above #screen-bottom
  const rect = anchorEl ? anchorEl.getBoundingClientRect() : { left: 200, bottom: 200, right: 240, top: 180 };
  const botEl = document.getElementById('screen-bottom');
  const maxBot = (botEl ? botEl.getBoundingClientRect().top : window.innerHeight) - 8;
  const pw = pop.offsetWidth || 236;
  const ph = pop.offsetHeight || 138;
  const x = clamp(Math.round(rect.left - pw / 2 + (rect.width || 30) / 2), 8, Math.max(8, window.innerWidth - pw - 8));
  let y = Math.round(rect.bottom + 6);
  if (y + ph > maxBot) y = Math.max(8, Math.round(rect.top - ph - 6));
  if (y + ph > maxBot) y = Math.max(8, maxBot - ph);
  pop.style.left = x + 'px';
  pop.style.top = y + 'px';
}
