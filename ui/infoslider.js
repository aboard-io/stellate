// Shared by the SPL renderer and standalone instrument previews.
(() => {
'use strict';
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
function quantizeInfoSlider(raw, lo, hi, step) {
  const st = step > 0 ? step : 1;
  const snapped = Math.round((raw - lo) / st) * st + lo;
  const fixed = st < 1 ? Math.round(snapped * 100) / 100 : Math.round(snapped);
  return clamp(fixed, lo, hi);
}

// Interactive editors use the same SPL component tree and gesture handler as rows.
function infoSliderFactory(template,mountNode) {
  return (parent, lbl, val, lo, hi, update, format = String, def = val) => {
    const drag = {...template.drag, lbl, val, lo, hi, def, update, format};
    const a = {...template.a, 'data-name': lbl, 'aria-label': lbl,
      'aria-valuemin': lo, 'aria-valuemax': hi};
    const el = mountNode({...template, a, drag});
    parent.append(el);
    return el;
  };
}

function attachInfoSlider(el,spec,{formatInfoSliderVal,dispatchAction,scheduleRender,preview}={}) {
  let curSpec = spec;
  let curVal = Number(curSpec.val);
  if (!Number.isFinite(curVal)) curVal = Number(curSpec.lo) || 0;
  let lo = Number(curSpec.lo);
  let hi = Number(curSpec.hi);
  let step = Number(curSpec.step) > 0 ? Number(curSpec.step) : 1;
  let span = Math.max(0.0001, hi - lo);
  let nameText = String(curSpec.lbl || el.getAttribute('data-name') || el.getAttribute('aria-label') || '');
  let restoreTimer = null;

  let isTime = curSpec.fmt === 'time';
  const valToU = v => {
    const lin = clamp((v - lo) / span, 0, 1);
    return isTime ? Math.pow(lin, 0.36) : lin;
  };
  const uToVal = u => {
    const uc = clamp(u, 0, 1);
    const lin = isTime ? Math.pow(uc, 1 / 0.36) : uc;
    return lo + lin * span;
  };
  const paintIsl = (v, showNumber) => {
    curVal = v;
    const fmtStr = curSpec.format ? curSpec.format(v) : formatInfoSliderVal(v, curSpec.fmt, curSpec.unit);
    el.setAttribute("aria-valuetext", fmtStr);
    const pctNum = valToU(v) * 100;
    const pctStr = pctNum.toFixed(1) + '%';
    el.style.setProperty('--isl-position',pctStr);
    el.setAttribute('aria-valuenow', String(v));
    if (el.hasAttribute('data-isl-pct')) el.setAttribute('data-isl-pct', pctNum.toFixed(1));
    const visual=el.closest('.mix-desk,.ds-clock,.pocket-dock,.n9-editor');
    el.setAttribute('title', (visual?nameText:nameText+': '+fmtStr)+' — drag to adjust (Shift: fine, dbl-click: reset)');
    const txtNode = el.querySelector('.isl-txt');
    if (txtNode) txtNode.textContent = showNumber && !visual ? fmtStr : nameText;
    const valNode = el.querySelector('.isl-val');
    if (valNode) valNode.textContent = fmtStr;
    const isVert = el.getAttribute('aria-orientation') === 'vertical';
    const isSpread = !isVert && (curSpec.mode === 'spread' || el.getAttribute('data-isl-mode') === 'spread' || el.classList.contains('spread'));
    const fillNode = el.querySelector('.isl-fill');
    if (fillNode) {
      if (isVert) { fillNode.style.height = pctStr; fillNode.style.width = '100%'; }
      else if (isSpread) { fillNode.style.left = (50 - pctNum * 0.5).toFixed(1) + '%'; fillNode.style.width = pctStr; }
      else fillNode.style.width = pctStr;
    }
    const barFill = el.querySelector('.isl-bar-fill');
    if (barFill) {
      if (isVert) barFill.style.height = pctStr;
      else if (isSpread) { barFill.style.left = (50 - pctNum * 0.5).toFixed(1) + '%'; barFill.style.width = pctStr; }
      else barFill.style.width = pctStr;
    }
  };

  el.setInfoValue = v => paintIsl(v, false);
  el.setInfoDefault = v => { curSpec.def = v; };
  el.updateInfoSpec = nextSpec => {
    const prevLo = lo, prevHi = hi, prevStep = step, prevName = nameText, prevFmt = curSpec.fmt, prevUnit = curSpec.unit, prevMode = curSpec.mode, prevFormat = curSpec.format;
    curSpec = nextSpec;
    lo = Number(curSpec.lo);
    hi = Number(curSpec.hi);
    step = Number(curSpec.step) > 0 ? Number(curSpec.step) : 1;
    span = Math.max(0.0001, hi - lo);
    nameText = String(curSpec.lbl || el.getAttribute('data-name') || el.getAttribute('aria-label') || '');
    isTime = curSpec.fmt === 'time';
    if (!el.classList.contains('dragging')) {
      let nextVal = Number(curSpec.val);
      if (!Number.isFinite(nextVal)) nextVal = Number(curSpec.lo) || 0;
      const unchanged = nextVal === curVal && lo === prevLo && hi === prevHi && step === prevStep &&
        nameText === prevName && curSpec.fmt === prevFmt && curSpec.unit === prevUnit &&
        curSpec.mode === prevMode && curSpec.format === prevFormat;
      if (!unchanged) paintIsl(nextVal, false);
    }
  };
  if (curSpec.update) {
    el.setInfoValue(curVal);
  }
  const flashThenRestore = (v, ev) => {
    if (restoreTimer) clearTimeout(restoreTimer);
    el.classList.add('dragging');
    paintIsl(v, true);
    emitVal(v, !!curSpec.update, ev);
    restoreTimer = setTimeout(() => {
      restoreTimer = null;
      el.classList.remove('dragging');
      paintIsl(curVal, false);
      if (!curSpec.update) scheduleRender();
      else if (el.isConnected) curSpec.update(curVal, false);
    }, 420);
  };

  const emitVal = (v, quiet, ev) => {
    if (curSpec.update) return curSpec.update(v, quiet);
    if (!curSpec.act || !curSpec.act.do) return;
    const fakeEl = {
      value: String(v),
      nextElementSibling: null,
      closest: sel => (el && el.closest ? el.closest(sel) : null),
    };
    dispatchAction(Object.assign({}, curSpec.act, { quiet: !!quiet }), ev, fakeEl);
    if (quiet) preview?.(el);
  };

  el.addEventListener('pointerdown', e => {
    if (e.button !== 0 || el.classList.contains('dragging') && !restoreTimer) return;
    if (e.target && e.target.closest && e.target.closest('.isl-mod-badge')) return;
    e.preventDefault();
    e.stopPropagation();
    if (restoreTimer) { clearTimeout(restoreTimer); restoreTimer = null; }
    el.focus();
    const startX = e.clientX;
    const startY = e.clientY;
    const startVal = curVal;
    let changed = !!curSpec.update && el.classList.contains('dragging');
    const mark = window.S88Doc?.mark?.(); // (one drag, one undo step)
    el.classList.add('dragging');
    document.body.classList.add('isl-dragging');
    const unlockDrag = window.S88DragLock ? window.S88DragLock.acquire({ el, pointerId: e.pointerId, pointerType: e.pointerType, tag: 'infoslider' }) : null;
    try { el.setPointerCapture(e.pointerId); } catch (_) {}
    paintIsl(curVal, true);

    const startU = valToU(startVal);
    const onMove = mv => {
      if (mv.pointerId !== e.pointerId) return;
      const vertical=el.getAttribute('aria-orientation')==='vertical';
      const deltaPx = startY-mv.clientY+(vertical?0:mv.clientX-startX);
      const sweepPx = (vertical?el.clientHeight:140)*(mv.shiftKey?3:1);
      const nextV = quantizeInfoSlider(uToVal(startU + deltaPx / sweepPx), lo, hi, step);
      if (nextV !== curVal) {
        changed = true;
        paintIsl(nextV, true);
        emitVal(nextV, true, mv);
      }
    };
    const onUp = upEv => {
      if (upEv.pointerId !== e.pointerId) return;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      try { el.releasePointerCapture(e.pointerId); } catch (_) {}
      if (unlockDrag) unlockDrag();
      el.classList.remove('dragging');
      document.body.classList.remove('isl-dragging');
      paintIsl(curVal, false);
      if (changed) {
        emitVal(curVal, false, upEv);
        window.S88Doc?.gather?.(mark);
        if (!curSpec.update) scheduleRender();
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  });

  el.addEventListener('dblclick', e => {
    e.preventDefault();
    e.stopPropagation();
    if (curSpec.def == null) return;
    const nextV = quantizeInfoSlider(Number(curSpec.def), lo, hi, step);
    flashThenRestore(nextV, e);
  });

  el.addEventListener('keydown', e => {
    let dir = 0;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') dir = 1;
    else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') dir = -1;
    else if (e.key === 'Home') { e.preventDefault(); flashThenRestore(lo, e); return; }
    else if (e.key === 'End') { e.preventDefault(); flashThenRestore(hi, e); return; }
    if (!dir) return;
    e.preventDefault();
    e.stopPropagation();
    const mult = e.shiftKey ? 10 : 1;
    const nextV = quantizeInfoSlider(curVal + dir * step * mult, lo, hi, step);
    if (nextV !== curVal) flashThenRestore(nextV, e);
  });
}
Object.assign(window.S88Studio,{attachInfoSlider,infoSliderFactory});
})();
