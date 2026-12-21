// The vector pad: four sounds on a square, by hand or in orbit.

import { clamp, clone, Doc, isPlaying, O, showToast, song } from './base.js';
import { fmtMs } from './format.js';
import { dispatchQuiet } from './document.js';
import { activePatchFor, setPatchField } from './sound.js';
import { closeN9MatrixPopup, N9_LFO_SRCS, N9_MAT_MODES, setN9MatrixEntry, setPatchModRoute } from './mod-matrix.js';
import { closeN9LfoPopup, lfoFreqHz, openN9LfoPopup, previewLfo, stampLfo } from './lfo.js';
import { scheduleRender } from './render.js';
import { videoRuntime } from './video.js';

export function bindVecPadPointer() {
  if (videoRuntime.vecBound) return;
  videoRuntime.vecBound = true;
  let dragVec = null;
  let dragEnv = null;
  let dragMseg = null;
  let dragMsegCrv = null;
  let dragFlt = null;
  let dragMat = null;
  let lfoDrag = null;
  const dropTarget=ev=>lfoDrag && ev.target.closest?.('[data-mod-drop][data-mod-track],.row-auto-lane[data-auto-track],.op-lane-seg[data-lane-key]');
  const f1 = v => Number(v).toFixed(1);
  const svgViewSize = svg => {
    const vb = (svg.getAttribute('viewBox') || '0 0 216 88').trim().split(/\s+/).map(Number);
    return { w: vb[2] || 216, h: vb[3] || 88 };
  };
  const svgCoords = (svg, ev) => {
    const rect = svg.getBoundingClientRect();
    const { w, h } = svgViewSize(svg);
    return {
      w, h,
      x: ((ev.clientX - rect.left) / Math.max(1, rect.width)) * w,
      y: ((ev.clientY - rect.top) / Math.max(1, rect.height)) * h,
    };
  };
  const applyVec = (padEl, ev, quiet) => {
    const ti = Number(padEl.getAttribute('data-vec-track'));
    const rect = padEl.getBoundingClientRect();
    const vx = clamp(Math.round(((ev.clientX - rect.left) / Math.max(1, rect.width)) * 100), 0, 100);
    const vy = clamp(Math.round(((ev.clientY - rect.top) / Math.max(1, rect.height)) * 100), 0, 100);
    const puck = padEl.querySelector('.n9-vec-puck');
    if (puck) { puck.style.left = vx + '%'; puck.style.top = vy + '%'; }
    const rd = padEl.parentElement && padEl.parentElement.querySelector('.n9-vec-read');
    if (rd) rd.textContent = 'X' + vx + ' Y' + vy;
    const ops = [O.set(['tracks', ti, 'vecX'], vx), O.set(['tracks', ti, 'vecY'], vy)];
    if (quiet) dispatchQuiet(ops, { label: 'VECTOR XY', merge: 'vec:' + ti });
    else Doc.dispatch(ops, { label: 'VECTOR XY', merge: 'vec:' + ti });
  };
  const msegCurveFn = (x, c) => {
    if (c > -0.001 && c < 0.001) return x;
    const k = c * 6;
    return (1 - Math.exp(-k * x)) / (1 - Math.exp(-k));
  };
  const updateEnvSvgDom = (svg, w, h, ea, ed, es, er) => {
    const yBot = h - 10;
    const yTop = 12;
    const ySpan = yBot - yTop;
    const segA = (w - 28) * 0.28;
    const segD = (w - 28) * 0.30;
    const segS = (w - 28) * 0.14;
    const segR = (w - 28) * 0.28;
    const ax = 10 + Math.pow(clamp(ea, 0, 15000) / 15000, 0.36) * segA;
    const dx = ax + 4 + Math.pow(clamp(ed, 0, 30000) / 30000, 0.36) * segD;
    const sy = yBot - (clamp(es, 0, 100) / 100) * ySpan;
    const sx = dx + segS;
    const rx = Math.min(w - 8, sx + 4 + Math.pow(clamp(er, 0, 30000) / 30000, 0.36) * segR);
    const pathD = `M 8,${f1(yBot)} L ${f1(ax)},${f1(yTop)} L ${f1(dx)},${f1(sy)} L ${f1(sx)},${f1(sy)} L ${f1(rx)},${f1(yBot)}`;
    const fillD = `${pathD} L 8,${f1(yBot)} Z`;
    const ln = svg.querySelector('.n9-env-line');
    const fl = svg.querySelector('.n9-env-fill');
    if (ln) ln.setAttribute('d', pathD);
    if (fl) fl.setAttribute('d', fillD);
    const hA = svg.querySelector('[data-env-handle="a"]');
    const hR = svg.querySelector('[data-env-handle="r"]');
    const hDS = svg.querySelector('[data-env-handle="ds"]');
    const rectA = svg.querySelector('.env-ha');
    const rectR = svg.querySelector('.env-hr');
    const circDS = svg.querySelector('.env-hds');
    if (hA) { hA.setAttribute('cx', f1(ax)); hA.setAttribute('cy', f1(yTop)); }
    if (rectA) {
      rectA.setAttribute('x', f1(ax - 6)); rectA.setAttribute('y', f1(yTop - 6));
      if (rectA.nextElementSibling) { rectA.nextElementSibling.setAttribute('cx', f1(ax)); rectA.nextElementSibling.setAttribute('cy', f1(yTop)); }
    }
    if (hDS) { hDS.setAttribute('cx', f1(dx)); hDS.setAttribute('cy', f1(sy)); }
    if (circDS) {
      circDS.setAttribute('cx', f1(dx)); circDS.setAttribute('cy', f1(sy));
      if (circDS.nextElementSibling) { circDS.nextElementSibling.setAttribute('cx', f1(dx)); circDS.nextElementSibling.setAttribute('cy', f1(sy)); }
    }
    if (hR) { hR.setAttribute('cx', f1(rx)); hR.setAttribute('cy', f1(yBot)); }
    if (rectR) {
      rectR.setAttribute('x', f1(rx - 6)); rectR.setAttribute('y', f1(yBot - 6));
      if (rectR.nextElementSibling) { rectR.nextElementSibling.setAttribute('cx', f1(rx)); rectR.nextElementSibling.setAttribute('cy', f1(yBot)); }
    }
  };
  const applyEnvDrag = (ev, quiet) => {
    const { svg, ti, pad, envIdx, handle, env } = dragEnv;
    const { w, h, x, y } = svgCoords(svg, ev);
    const yBot = h - 10;
    const yTop = 12;
    const ySpan = Math.max(1, yBot - yTop);
    const segA = (w - 28) * 0.28;
    const segD = (w - 28) * 0.30;
    const segS = (w - 28) * 0.14;
    const segR = (w - 28) * 0.28;
    if (handle === 'a') {
      const u = clamp((x - 10) / Math.max(1, segA), 0, 1);
      env.a = clamp(Math.round(Math.pow(u, 1 / 0.36) * 15000), 0, 15000);
    } else if (handle === 'ds') {
      const ax = 10 + Math.pow(clamp(env.a, 0, 15000) / 15000, 0.36) * segA;
      const u = clamp((x - (ax + 4)) / Math.max(1, segD), 0, 1);
      env.d = clamp(Math.round(Math.pow(u, 1 / 0.36) * 30000), 0, 30000);
      env.s = clamp(Math.round(((yBot - y) / ySpan) * 100), 0, 100);
    } else if (handle === 'r') {
      const ax = 10 + Math.pow(clamp(env.a, 0, 15000) / 15000, 0.36) * segA;
      const dx = ax + 4 + Math.pow(clamp(env.d, 0, 30000) / 30000, 0.36) * segD;
      const sx = dx + segS;
      const u = clamp((x - (sx + 4)) / Math.max(1, segR), 0, 1);
      env.r = clamp(Math.round(Math.pow(u, 1 / 0.36) * 30000), 0, 30000);
    }
    updateEnvSvgDom(svg, w, h, env.a, env.d, env.s, env.r);
    const path = envIdx === 4 ? ['menv'] : ['ops', envIdx, 'env'];
    setPatchField(ti, pad, path, Object.assign({}, env), 'ENV ' + handle.toUpperCase(), 'envdrag:' + ti + ':' + envIdx, quiet);
  };
  const updateMsegSvgDom = (svg, w, h, envObj) => {
    const pts = envObj.pts || [];
    const n = pts.length;
    const x0 = 8, xSpan = Math.max(1, w - 16), yBot = h - 10, yTop = 12, ySpan = Math.max(1, yBot - yTop);
    const cum = [];
    let tot = 0;
    for (let i = 0; i < n; i++) { tot += Math.max(0, Number(pts[i][0]) || 0); cum.push(tot); }
    const denom = Math.max(100, tot);
    const xs = cum.map(c => x0 + (c / denom) * xSpan);
    const ys = pts.map(p => yBot - (clamp(Number(p[1]) || 0, 0, 100) / 100) * ySpan);
    const dParts = [`M ${f1(x0)},${f1(yBot)}`];
    let px = x0, plv = 0;
    for (let i = 0; i < n; i++) {
      const lv = clamp(Number(pts[i][1]) || 0, 0, 100);
      const crv = clamp(Number(pts[i][2]) || 0, -100, 100) / 100;
      for (let stp = 1; stp <= 8; stp++) {
        const u = stp / 8;
        const sx = px + (xs[i] - px) * u;
        const slv = plv + (lv - plv) * msegCurveFn(u, crv);
        dParts.push(`L ${f1(sx)},${f1(yBot - (clamp(slv, 0, 100) / 100) * ySpan)}`);
      }
      px = xs[i]; plv = lv;
    }
    const lineD = dParts.join(' ');
    const fillD = `${lineD} L ${f1(n ? xs[n - 1] : x0)},${f1(yBot)} L ${f1(x0)},${f1(yBot)} Z`;
    const ln = svg.querySelector('.n9-env-line');
    const fl = svg.querySelector('.n9-env-fill');
    if (ln) ln.setAttribute('d', lineD);
    if (fl) fl.setAttribute('d', fillD);
    const dur = svg.querySelector('.n9-mseg-dur');
    if (dur) dur.textContent = fmtMs(tot);
    svg.querySelectorAll('[data-mseg-pt]').forEach(hit => {
      const i = Number(hit.getAttribute('data-mseg-pt'));
      if (i < n) {
        hit.setAttribute('cx', f1(xs[i])); hit.setAttribute('cy', f1(ys[i]));
        if (hit.nextElementSibling) { hit.nextElementSibling.setAttribute('cx', f1(xs[i])); hit.nextElementSibling.setAttribute('cy', f1(ys[i])); }
      }
    });
  };
  const updateFltSvgDom = (svg, w, h, ftype, cut, res) => {
    const cx = 12 + (clamp(cut, 0, 127) / 127) * (w - 24);
    const qPeak = (clamp(res, 0, 127) / 127) * (h * 0.36);
    const isHp = ftype === 4 || ftype === 8;
    const isBp = ftype === 3 || ftype === 9;
    const isNotch = ftype === 5;
    const isOff = ftype === 0;
    const steep = (ftype === 2 || ftype === 6 || ftype === 12 || ftype === 13 || ftype === 14) ? 0.095 : 0.055;
    const midY = h * 0.54;
    const pts = [];
    for (let i = 0; i <= 48; i++) {
      const px = (i / 48) * w;
      let gain = 0;
      if (!isOff) {
        const dx = px - cx;
        if (isHp) { if (dx < 0) gain = Math.max(-(h * 0.5), dx * steep * 5.2); }
        else if (isBp) { gain = Math.max(-(h * 0.5), -Math.abs(dx) * steep * 4.2); }
        else if (isNotch) { gain = -(h * 0.4) / (1 + (dx * dx) / 140); }
        else { if (dx > 0) gain = Math.max(-(h * 0.5), -dx * steep * 5.2); }
        if (!isNotch) gain += qPeak / (1 + (dx * dx) / 160);
      }
      pts.push(f1(px) + ',' + f1(clamp(midY - gain, 6, h - 4)));
    }
    const lineD = 'M ' + pts.join(' L ');
    const areaD = `${lineD} L ${w},${h} L 0,${h} Z`;
    const paths = svg.querySelectorAll('path');
    if (paths[0]) paths[0].setAttribute('d', areaD);
    if (paths[1]) paths[1].setAttribute('d', lineD);
    const hy = clamp(midY - qPeak, 10, h - 10);
    const dash = svg.querySelector('line[stroke-dasharray="2 2"]');
    if (dash) { dash.setAttribute('x1', f1(cx)); dash.setAttribute('x2', f1(cx)); }
    const hit = svg.querySelector('[data-flt-handle="cutres"]');
    const fh = svg.querySelector('.flt-h');
    if (hit) { hit.setAttribute('cx', f1(cx)); hit.setAttribute('cy', f1(hy)); }
    if (fh) {
      fh.setAttribute('cx', f1(cx)); fh.setAttribute('cy', f1(hy));
      if (fh.nextElementSibling) { fh.nextElementSibling.setAttribute('cx', f1(cx)); fh.nextElementSibling.setAttribute('cy', f1(hy)); }
    }
  };
  const applyFltDrag = (ev, quiet) => {
    const { svg, ti, pad, ftype } = dragFlt;
    const { w, h, x, y } = svgCoords(svg, ev);
    const cut = clamp(Math.round(((x - 12) / Math.max(1, w - 24)) * 127), 0, 127);
    const res = clamp(Math.round(((h * 0.54 - y) / Math.max(1, h * 0.36)) * 127), 0, 127);
    updateFltSvgDom(svg, w, h, ftype, cut, res);
    const tr = song() && song().tracks && song().tracks[ti];
    const base = tr && tr.mode === 3 ? ['tracks', ti, 'kit', pad] : ['tracks', ti, 'patch'];
    const ops = [O.set(base.concat(['cut']), cut), O.set(base.concat(['res']), res)];
    const opts = { label: 'FILTER', merge: 'fltdrag:' + ti };
    if (quiet) dispatchQuiet(ops, opts);
    else Doc.dispatch(ops, opts);
  };

  document.addEventListener('pointerdown', ev => {
    const pop = document.getElementById('n9-mat-pop');
    if (pop && !pop.contains(ev.target) && !(ev.target.closest && ev.target.closest('.n9-mat-cell'))) {
      closeN9MatrixPopup();
    }
    const lpop = document.getElementById('n9-lfo-pop');
    if (lpop && !lpop.contains(ev.target) && !(ev.target.closest && ev.target.closest('.th-lfo-tile, .n9-lfo-big-cvs'))) {
      closeN9LfoPopup();
    }
    const msegCrv = ev.target && ev.target.closest ? ev.target.closest('[data-mseg-crv]') : null;
    if (msegCrv) {
      const svg = msegCrv.closest('svg');
      const ti = Number(msegCrv.getAttribute('data-mseg-track'));
      const pad = Number(msegCrv.getAttribute('data-mseg-pad')) || 0;
      const envIdx = Number(msegCrv.getAttribute('data-mseg-env')) || 0;
      const ptIdx = Number(msegCrv.getAttribute('data-mseg-crv')) || 0;
      const tr = song() && song().tracks && song().tracks[ti];
      const patch = activePatchFor(tr, pad);
      const srcEnv = envIdx === 4 ? (patch && patch.menv) : (patch && patch.ops && patch.ops[envIdx] && patch.ops[envIdx].env);
      if (svg && srcEnv && Array.isArray(srcEnv.pts) && srcEnv.pts[ptIdx]) {
        ev.preventDefault();
        ev.stopPropagation();
        dragMsegCrv = { svg, ti, pad, envIdx, ptIdx, startY: ev.clientY, startC: Number(srcEnv.pts[ptIdx][2]) || 0, env: clone(srcEnv) };
        return;
      }
    }
    const msegPt = ev.target && ev.target.closest ? ev.target.closest('[data-mseg-pt]') : null;
    if (msegPt) {
      const svg = msegPt.closest('svg');
      const ti = Number(msegPt.getAttribute('data-mseg-track'));
      const pad = Number(msegPt.getAttribute('data-mseg-pad')) || 0;
      const envIdx = Number(msegPt.getAttribute('data-mseg-env')) || 0;
      const ptIdx = Number(msegPt.getAttribute('data-mseg-pt')) || 0;
      const tr = song() && song().tracks && song().tracks[ti];
      const patch = activePatchFor(tr, pad);
      const srcEnv = envIdx === 4 ? (patch && patch.menv) : (patch && patch.ops && patch.ops[envIdx] && patch.ops[envIdx].env);
      if (svg && srcEnv && Array.isArray(srcEnv.pts) && srcEnv.pts[ptIdx]) {
        ev.preventDefault();
        ev.stopPropagation();
        if (ev.altKey || ev.button === 2) {
          if (srcEnv.pts.length > 2) {
            const nxt = clone(srcEnv);
            nxt.pts.splice(ptIdx, 1);
            if (nxt.sus != null && nxt.sus >= nxt.pts.length) nxt.sus = nxt.pts.length - 1;
            if (nxt.le != null && nxt.le >= nxt.pts.length) nxt.le = nxt.pts.length - 1;
            if (nxt.ls != null && nxt.ls >= nxt.le) nxt.ls = -1;
            setPatchField(ti, pad, envIdx === 4 ? ['menv'] : ['ops', envIdx, 'env'], nxt, 'MSEG DEL PT');
            scheduleRender();
          }
          return;
        }
        const envCopy = clone(srcEnv);
        const tot = Math.max(100, envCopy.pts.reduce((a, p) => a + Math.max(0, Number(p[0]) || 0), 0));
        dragMseg = { svg, ti, pad, envIdx, ptIdx, startX: ev.clientX, startDt: Number(envCopy.pts[ptIdx][0]) || 0, totMs: tot, env: envCopy };
        return;
      }
    }
    const envHit = ev.target && ev.target.closest ? ev.target.closest('[data-env-handle]') : null;
    if (envHit) {
      const svg = envHit.closest('svg');
      const ti = Number(envHit.getAttribute('data-env-track'));
      const pad = Number(envHit.getAttribute('data-env-pad')) || 0;
      const envIdx = Number(envHit.getAttribute('data-env-idx')) || 0;
      const tr = song() && song().tracks && song().tracks[ti];
      const patch = activePatchFor(tr, pad);
      const srcEnv = envIdx === 4 ? (patch && patch.menv) : (patch && patch.ops && patch.ops[envIdx] && patch.ops[envIdx].env);
      if (svg && patch) {
        ev.preventDefault();
        ev.stopPropagation();
        const env = Object.assign({ a: 4, d: 300, s: envIdx === 4 ? 0 : 80, r: 250 }, srcEnv || {});
        dragEnv = { svg, ti, pad, envIdx, handle: envHit.getAttribute('data-env-handle'), env };
        applyEnvDrag(ev, true);
        return;
      }
    }
    const fltHit = ev.target && ev.target.closest ? ev.target.closest('[data-flt-handle="cutres"]') : null;
    if (fltHit) {
      const svg = fltHit.closest('svg');
      const ti = Number(fltHit.getAttribute('data-flt-track'));
      const pad = Number(fltHit.getAttribute('data-flt-pad')) || 0;
      const tr = song() && song().tracks && song().tracks[ti];
      const patch = activePatchFor(tr, pad);
      if (svg && patch) {
        ev.preventDefault();
        ev.stopPropagation();
        dragFlt = { svg, ti, pad, ftype: Math.round(patch.filter || 0) };
        applyFltDrag(ev, true);
        return;
      }
    }
    const matCell = ev.target && ev.target.closest ? ev.target.closest('.n9-mat-cell.on[data-mat-track]') : null;
    if (matCell) {
      dragMat = {
        el: matCell,
        ti: Number(matCell.getAttribute('data-mat-track')),
        src: Number(matCell.getAttribute('data-mat-src')),
        dst: Number(matCell.getAttribute('data-mat-dst')),
        mode: Number(matCell.getAttribute('data-mat-mode')) || 0,
        startAmt: Number(matCell.getAttribute('data-mat-amt')) || 0,
        startY: ev.clientY,
        curAmt: Number(matCell.getAttribute('data-mat-amt')) || 0,
        moved: false,
      };
      return;
    }
    const pad = ev.target && ev.target.closest ? ev.target.closest('.n9-vec-pad[data-vec-track]') : null;
    if (!pad) return;
    ev.preventDefault();
    dragVec = pad;
    applyVec(pad, ev, true);
  });
  document.addEventListener('pointermove', ev => {
    if (dragMsegCrv) {
      const { svg, ti, pad, envIdx, ptIdx, startY, startC, env } = dragMsegCrv;
      const { w, h } = svgCoords(svg, ev);
      const nextC = clamp(Math.round(startC + (startY - ev.clientY) * 1.6), -100, 100);
      env.pts[ptIdx][2] = nextC;
      updateMsegSvgDom(svg, w, h, env);
      setPatchField(ti, pad, envIdx === 4 ? ['menv'] : ['ops', envIdx, 'env'], clone(env), 'MSEG CURVE', 'msegcrv:' + ti + ':' + envIdx, true);
      return;
    }
    if (dragMseg) {
      const { svg, ti, pad, envIdx, ptIdx, startX, startDt, totMs, env } = dragMseg;
      const rect = svg.getBoundingClientRect();
      const { w, h, y } = svgCoords(svg, ev);
      const yBot = h - 10, ySpan = Math.max(1, yBot - 12);
      const dxMs = ((ev.clientX - startX) / Math.max(1, rect.width)) * totMs;
      env.pts[ptIdx][0] = clamp(Math.round(startDt + dxMs), 0, 30000);
      env.pts[ptIdx][1] = clamp(Math.round(((yBot - y) / ySpan) * 100), 0, 100);
      updateMsegSvgDom(svg, w, h, env);
      setPatchField(ti, pad, envIdx === 4 ? ['menv'] : ['ops', envIdx, 'env'], clone(env), 'MSEG PT', 'msegpt:' + ti + ':' + envIdx, true);
      return;
    }
    if (dragEnv) { applyEnvDrag(ev, true); return; }
    if (dragFlt) { applyFltDrag(ev, true); return; }
    if (dragMat) {
      const dy = dragMat.startY - ev.clientY;
      if (!dragMat.moved && Math.abs(dy) > 4) {
        dragMat.moved = true;
        dragMat.el.dataset.dragged = '1';
      }
      if (dragMat.moved) {
        dragMat.curAmt = clamp(dragMat.startAmt + Math.round(dy * 1.4), -100, 100);
        const mInfo = N9_MAT_MODES[dragMat.mode] || N9_MAT_MODES[1];
        dragMat.el.textContent = mInfo.tag + ' ' + dragMat.curAmt;
        dragMat.el.setAttribute('data-mat-amt', String(dragMat.curAmt));
        setN9MatrixEntry(dragMat.ti, dragMat.src, dragMat.dst, dragMat.mode, dragMat.curAmt, true);
      }
      return;
    }
    if (!dragVec) return;
    applyVec(dragVec, ev, true);
  });
  document.addEventListener('pointerup', ev => {
    if (dragMsegCrv) {
      const { ti, pad, envIdx, env } = dragMsegCrv;
      setPatchField(ti, pad, envIdx === 4 ? ['menv'] : ['ops', envIdx, 'env'], clone(env), 'MSEG CURVE', 'msegcrv:' + ti + ':' + envIdx, false);
      dragMsegCrv = null;
      scheduleRender();
      return;
    }
    if (dragMseg) {
      const { ti, pad, envIdx, env } = dragMseg;
      setPatchField(ti, pad, envIdx === 4 ? ['menv'] : ['ops', envIdx, 'env'], clone(env), 'MSEG PT', 'msegpt:' + ti + ':' + envIdx, false);
      dragMseg = null;
      scheduleRender();
      return;
    }
    if (dragEnv) {
      applyEnvDrag(ev, false);
      dragEnv = null;
      scheduleRender();
      return;
    }
    if (dragFlt) {
      applyFltDrag(ev, false);
      dragFlt = null;
      scheduleRender();
      return;
    }
    if (dragMat) {
      if (dragMat.moved) {
        setN9MatrixEntry(dragMat.ti, dragMat.src, dragMat.dst, dragMat.mode, dragMat.curAmt, false);
        setTimeout(() => { if (dragMat === null) {} }, 0);
      }
      dragMat = null;
      return;
    }
    if (!dragVec) return;
    applyVec(dragVec, ev, false);
    dragVec = null;
  });
  document.addEventListener('dragstart', ev => {
    const pill = ev.target && ev.target.closest ? ev.target.closest('[data-lfo-drag]') : null;
    if (!pill) return;
    const ti = Number(pill.getAttribute('data-lfo-track'));
    const lfo = clamp(Number(pill.getAttribute('data-lfo-drag')) || 0, 0, 3);
    lfoDrag = { ti, lfo };
    try { ev.dataTransfer.setData('text/plain', JSON.stringify(lfoDrag)); ev.dataTransfer.effectAllowed = 'link'; } catch (_) {}
    document.body.classList.add('is-lfo-dragging');
  });
  document.addEventListener('dragend', () => {
    lfoDrag = null;
    document.body.classList.remove('is-lfo-dragging');
    document.querySelectorAll('.drop-hover').forEach(el => el.classList.remove('drop-hover'));
  });
  document.addEventListener('dragover', ev => {
    const tgt = dropTarget(ev);
    if (!tgt) return;
    ev.preventDefault();
    try { ev.dataTransfer.dropEffect = 'link'; } catch (_) {}
    document.querySelectorAll('.drop-hover').forEach(el => { if (el !== tgt) el.classList.remove('drop-hover'); });
    tgt.classList.add('drop-hover');
  });
  document.addEventListener('dragleave', ev => {
    const tgt = dropTarget(ev);
    if (tgt && (!ev.relatedTarget || !tgt.contains(ev.relatedTarget))) tgt.classList.remove('drop-hover');
  });
  document.addEventListener('drop', ev => {
    const tgt = dropTarget(ev);
    if (!tgt) return;
    ev.preventDefault();
    document.querySelectorAll('.drop-hover').forEach(el => el.classList.remove('drop-hover'));
    let payload = lfoDrag;
    if (!payload) {
      try { payload = JSON.parse(ev.dataTransfer.getData('text/plain')); } catch (_) {}
    }
    lfoDrag = null;
    document.body.classList.remove('is-lfo-dragging');
    if (!payload) return;
    if (!tgt.hasAttribute('data-mod-drop')){
      stampLfo(payload,tgt).catch(err=>{console.error(err);showToast('Unable to draw LFO');});
      return;
    }
    const ti = Number(tgt.getAttribute('data-mod-track'));
    const pad = Number(tgt.getAttribute('data-mod-pad') || 0);
    const dst = tgt.getAttribute('data-mod-drop') || 'VEC X';
    const lfoIdx = clamp(Number(payload.lfo) || 0, 0, 3);
    const fromTi = Number.isFinite(Number(payload.ti)) ? Number(payload.ti) : null;
    const ok = setPatchModRoute(ti, pad, lfoIdx, dst, 65, false, fromTi);
    if (!ok) {
      showToast('Cannot modulate ' + dst);
      return;
    }
    if ((dst === 'VEC X' || dst === 'VEC Y') && song() && song().tracks && song().tracks[ti] && !song().tracks[ti].vecOn) {
      Doc.dispatch([O.set(['tracks', ti, 'vecOn'], 1)], { label: 'VECTOR XY ON' });
    }
    tgt.classList.remove('just-modded');
    void tgt.offsetWidth;
    tgt.classList.add('just-modded');
    setTimeout(() => { try { tgt.classList.remove('just-modded'); } catch (_) {} }, 520);
    showToast('LFO ' + (lfoIdx + 1) + ' → ' + dst + ' (+65%)');
    scheduleRender();
  });
  document.addEventListener('click', ev => {
    const badge = ev.target && ev.target.closest ? ev.target.closest('.isl-mod-badge[data-mod-badge-dst]') : null;
    if (!badge) return;
    ev.preventDefault();
    ev.stopPropagation();
    const ti = Number(badge.getAttribute('data-mod-badge-track'));
    const lfoIdx = clamp(Number(badge.getAttribute('data-mod-badge-lfo')) || 0, 0, 3);
    if (typeof openN9LfoPopup === 'function') openN9LfoPopup(ti, lfoIdx, badge);
  }, true);
  document.addEventListener('contextmenu', ev => {
    const badge = ev.target && ev.target.closest ? ev.target.closest('.isl-mod-badge[data-mod-badge-dst]') : null;
    if (!badge) return;
    ev.preventDefault();
    ev.stopPropagation();
    const ti = Number(badge.getAttribute('data-mod-badge-track'));
    const pad = Number(badge.getAttribute('data-mod-badge-pad') || 0);
    const dst = badge.getAttribute('data-mod-badge-dst') || '';
    const lfoIdx = clamp(Number(badge.getAttribute('data-mod-badge-lfo')) || 0, 0, 3);
    setPatchModRoute(ti, pad, lfoIdx, dst, 0, false);
    showToast('Cleared modulation on ' + dst);
    scheduleRender();
  }, true);
  document.addEventListener('dblclick', ev => {
    const svg = ev.target && ev.target.closest ? ev.target.closest('svg[data-mseg-svg]') : null;
    if (!svg) return;
    const key = (svg.getAttribute('data-mseg-svg') || '').split(':');
    const ti = Number(key[0]);
    const envIdx = Number(key[1]) || 0;
    const pad = Number(svg.getAttribute('data-mseg-pad')) || 0;
    const tr = song() && song().tracks && song().tracks[ti];
    const patch = activePatchFor(tr, pad);
    const srcEnv = envIdx === 4 ? (patch && patch.menv) : (patch && patch.ops && patch.ops[envIdx] && patch.ops[envIdx].env);
    if (!srcEnv || !Array.isArray(srcEnv.pts) || srcEnv.pts.length >= 16) return;
    ev.preventDefault();
    const { w, h, x, y } = svgCoords(svg, ev);
    const yBot = h - 10, ySpan = Math.max(1, yBot - 12);
    const lv = clamp(Math.round(((yBot - y) / ySpan) * 100), 0, 100);
    const tot = Math.max(100, srcEnv.pts.reduce((a, p) => a + Math.max(0, Number(p[0]) || 0), 0));
    const targetMs = clamp((x - 8) / Math.max(1, w - 16), 0, 1) * tot;
    const nxt = clone(srcEnv);
    let acc = 0;
    let insIdx = nxt.pts.length;
    for (let i = 0; i < nxt.pts.length; i++) {
      const dt = Math.max(0, Number(nxt.pts[i][0]) || 0);
      if (acc + dt >= targetMs) {
        const leftDt = Math.max(1, Math.round(targetMs - acc));
        const rightDt = Math.max(1, Math.round(dt - leftDt));
        nxt.pts[i][0] = rightDt;
        nxt.pts.splice(i, 0, [leftDt, lv, 0]);
        insIdx = i;
        break;
      }
      acc += dt;
    }
    if (insIdx === nxt.pts.length) nxt.pts.push([250, lv, 0]);
    setPatchField(ti, pad, envIdx === 4 ? ['menv'] : ['ops', envIdx, 'env'], nxt, 'MSEG +POINT');
    scheduleRender();
  });
  document.addEventListener('contextmenu', ev => {
    const msegPt = ev.target && ev.target.closest ? ev.target.closest('[data-mseg-pt]') : null;
    if (!msegPt) return;
    ev.preventDefault();
    const ti = Number(msegPt.getAttribute('data-mseg-track'));
    const pad = Number(msegPt.getAttribute('data-mseg-pad')) || 0;
    const envIdx = Number(msegPt.getAttribute('data-mseg-env')) || 0;
    const ptIdx = Number(msegPt.getAttribute('data-mseg-pt')) || 0;
    const tr = song() && song().tracks && song().tracks[ti];
    const patch = activePatchFor(tr, pad);
    const srcEnv = envIdx === 4 ? (patch && patch.menv) : (patch && patch.ops && patch.ops[envIdx] && patch.ops[envIdx].env);
    if (!srcEnv || !Array.isArray(srcEnv.pts) || srcEnv.pts.length <= 2) return;
    const nxt = clone(srcEnv);
    nxt.pts.splice(ptIdx, 1);
    if (nxt.sus != null && nxt.sus >= nxt.pts.length) nxt.sus = nxt.pts.length - 1;
    if (nxt.le != null && nxt.le >= nxt.pts.length) nxt.le = nxt.pts.length - 1;
    if (nxt.ls != null && nxt.ls >= nxt.le) nxt.ls = -1;
    setPatchField(ti, pad, envIdx === 4 ? ['menv'] : ['ops', envIdx, 'env'], nxt, 'MSEG DEL PT');
    scheduleRender();
  });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') {
      if (document.getElementById('n9-mat-pop')) closeN9MatrixPopup();
      if (document.getElementById('n9-lfo-pop')) closeN9LfoPopup();
    }
  });
}

let vecOrbitLastMs = 0;

export function stepVectorOrbits(nowMs) {
  const s = song();
  if (!s || !isPlaying() || !Array.isArray(s.tracks)) return;
  if (nowMs - vecOrbitLastMs < 55) return;
  vecOrbitLastMs = nowMs;
  const t = nowMs * 0.0012;
  for (let ti = 0; ti < s.tracks.length; ti++) {
    const tr = s.tracks[ti];
    if (!tr || !tr.vecOn || !tr.vecOrbit) continue;
    let vx = 50, vy = 50;
    if (tr.vecOrbit === 1) { vx = 50 + Math.cos(t + ti) * 44; vy = 50 + Math.sin(t + ti) * 44; }
    else if (tr.vecOrbit === 2) { vx = 50 + Math.sin(t + ti) * 46; vy = 50 + Math.sin((t + ti) * 2) * 38; }
    else { vx = 50 + Math.sin(t * 0.8 + ti) * 48; vy = 50; }
    vx = clamp(Math.round(vx), 0, 100);
    vy = clamp(Math.round(vy), 0, 100);
    dispatchQuiet([O.set(['tracks', ti, 'vecX'], vx), O.set(['tracks', ti, 'vecY'], vy)], { label: 'VEC ORBIT', merge: 'vecorb:' + ti });
    document.querySelectorAll('.n9-vec-pad[data-vec-track="' + ti + '"]').forEach(pad => {
      const puck = pad.querySelector('.n9-vec-puck');
      if (puck) { puck.style.left = vx + '%'; puck.style.top = vy + '%'; }
      const rd = pad.parentElement && pad.parentElement.querySelector('.n9-vec-read');
      if (rd) rd.textContent = 'X' + vx + ' Y' + vy;
    });
  }
}

export function evalTrackModDelta(patch, ti, dst, bpm, tSec) {
  if (!patch || !Array.isArray(patch.mod) || !dst) return { deltaNorm: 0, lfoIdx: -1, hasRoute: false };
  let sum = 0;
  let mainLfo = -1;
  let hasRoute = false;
  for (const r of patch.mod) {
    if (!r || r.dst !== dst || !r.amt) continue;
    const li = N9_LFO_SRCS.indexOf(r.src);
    if (li < 0) continue;
    hasRoute = true;
    if (mainLfo < 0) mainLfo = li;
    const lfo = Array.isArray(patch.lfo) && patch.lfo[li] ? patch.lfo[li] : { shape: 0, rate: 50, depth: 100, uni: 0, div: 0 };
    const hz = lfoFreqHz(lfo, bpm);
    const ph = ((tSec * hz + li * 0.23 + ti * 0.11) % 1 + 1) % 1;
    const val = previewLfo(lfo, ph);
    const dep = clamp(Number(lfo.depth != null ? lfo.depth : 100), 0, 100) / 100;
    sum += val * (Number(r.amt) / 100) * dep * 0.5;
  }
  return { deltaNorm: sum, lfoIdx: mainLfo, hasRoute };
}
