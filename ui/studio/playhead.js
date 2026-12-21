// What moves while the page stands still: the playhead, meters and modulated sliders.

import { BAR_W, clamp, isPlaying, M, mod, song } from './base.js';
import { statusClock, ui } from './state.js';
import { activePatchFor } from './sound.js';
import { drawAllLfoCanvases, LFO_COLORS } from './lfo.js';
import { bindWavecubePointer, drawAllWavecubeCanvases } from './cube-view.js';
import { bindVecPadPointer, evalTrackModDelta, stepVectorOrbits } from './vector-pad.js';
import { bindVideoStagePointer, renderVideoFrameNow } from './video.js';
import { drawMiniScope } from './visuals.js';
import { cpuMon, updateCpuMonitorDom } from './cpu.js';

function drawAllModulatedInfosliders(nowMs) {
  const s = song();
  if (!s || !Array.isArray(s.tracks)) return;
  const bpm = (M.transport && M.transport.bpm) || s.bpm || 120;
  const tSec = (nowMs || performance.now()) * 0.001;

  // 1. Live-animated infoslider modulation ranges, needles & bottom fill bars
  const isls = document.querySelectorAll('.isl[data-mod-drop][data-mod-track]');
  isls.forEach(el => {
    if (el.classList.contains('dragging')) return;
    const ti = Number(el.getAttribute('data-mod-track'));
    const pad = Number(el.getAttribute('data-mod-pad') || 0);
    const dst = el.getAttribute('data-mod-drop') || '';
    const tr = s.tracks[ti];
    const patch = activePatchFor(tr, pad);
    const rng = el.querySelector('.isl-mod-range');
    const ndl = el.querySelector('.isl-mod-needle');
    // Keep the fill anchored at the user's setting.
    const res = evalTrackModDelta(patch, ti, dst, bpm, tSec);
    if (!res.hasRoute) {
      if (rng) rng.style.opacity = '0';
      if (ndl) ndl.style.opacity = '0';
      return;
    }
    const basePct = clamp(Number(el.getAttribute('data-isl-pct')) || 0, 0, 100);
    const livePct = clamp(basePct + res.deltaNorm * 100, 0, 100);
    const col = LFO_COLORS[res.lfoIdx] || '#38d9ff';
    if (rng) {
      rng.style.left = Math.min(basePct, livePct).toFixed(1) + '%';
      rng.style.width = Math.max(1.5, Math.abs(livePct - basePct)).toFixed(1) + '%';
      rng.style.background = col;
      rng.style.opacity = '0.18';
    }
    if (ndl) {
      ndl.style.left = livePct.toFixed(1) + '%';
      ndl.style.background = col;
      ndl.style.color = col;
      ndl.style.opacity = '1';
    }

  });

  // 2. Live-animated Vector XY pad puck from LFO → VEC X / VEC Y routes
  document.querySelectorAll('.n9-vec-pad[data-vec-track]').forEach(padEl => {
    const ti = Number(padEl.getAttribute('data-vec-track'));
    const tr = s.tracks[ti];
    if (!tr || tr.vecOrbit) return;
    const patch = activePatchFor(tr, 0);
    const rx = evalTrackModDelta(patch, ti, 'VEC X', bpm, tSec);
    const ry = evalTrackModDelta(patch, ti, 'VEC Y', bpm, tSec);
    if (!rx.hasRoute && !ry.hasRoute) return;
    const vx = clamp((tr.vecX != null ? Number(tr.vecX) : 50) + rx.deltaNorm * 100, 0, 100);
    const vy = clamp((tr.vecY != null ? Number(tr.vecY) : 50) + ry.deltaNorm * 100, 0, 100);
    const puck = padEl.querySelector('.n9-vec-puck');
    if (puck) {
      puck.style.left = vx.toFixed(1) + '%';
      puck.style.top = vy.toFixed(1) + '%';
    }
  });

  // 3. Live-animated Filter SVG cutoff indicator dot from LFO → CUTOFF / RESONANCE routes
  document.querySelectorAll('svg[data-flt-svg]').forEach(svg => {
    const ti = Number(svg.getAttribute('data-flt-svg'));
    const tr = s.tracks[ti];
    if (!tr) return;
    const patch = activePatchFor(tr, 0);
    if (!patch) return;
    const rc = evalTrackModDelta(patch, ti, 'CUTOFF', bpm, tSec);
    const rr = evalTrackModDelta(patch, ti, 'RESONANCE', bpm, tSec);
    let ghost = svg.querySelector('.flt-mod-ghost');
    if (!rc.hasRoute && !rr.hasRoute) {
      if (ghost) ghost.setAttribute('opacity', '0');
      return;
    }
    const vb = (svg.getAttribute('viewBox') || '0 0 196 74').trim().split(/\s+/).map(Number);
    const w = vb[2] || 196, h = vb[3] || 74;
    const cutNorm = clamp((Number(patch.cut != null ? patch.cut : 110) / 127) + rc.deltaNorm, 0, 1);
    const resNorm = clamp((Number(patch.res != null ? patch.res : 0) / 127) + rr.deltaNorm, 0, 1);
    const cx = 8 + cutNorm * (w - 16);
    const cy = clamp(h * 0.56 - resNorm * (h * 0.42), 8, h - 8);
    const col = LFO_COLORS[rc.hasRoute ? rc.lfoIdx : rr.lfoIdx] || '#38d9ff';
    if (!ghost) {
      ghost = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      ghost.setAttribute('class', 'flt-mod-ghost');
      ghost.setAttribute('r', '5');
      ghost.setAttribute('pointer-events', 'none');
      svg.appendChild(ghost);
    }
    ghost.setAttribute('cx', cx.toFixed(1));
    ghost.setAttribute('cy', cy.toFixed(1));
    ghost.setAttribute('fill', col);
    ghost.setAttribute('fill-opacity', '0.85');
    ghost.setAttribute('stroke', '#ffffff');
    ghost.setAttribute('stroke-width', '1.4');
    ghost.setAttribute('opacity', '1');
  });
}

function updateLiveMetersAndVisuals(nowMs) {
  const bank=document.querySelector('.desk-bank');

  if (M.meters) {
    document.querySelectorAll('.track-vu-fill[data-vu-track]').forEach(el => {
      const ti = Number(el.getAttribute('data-vu-track'));
      const v = clamp(Number(M.meters[ti] || 0) * 140, 0, 100);
      el.style.width = v.toFixed(1) + '%';
    });
  }
  if (M.status && M.status.mix && Array.isArray(M.status.mix.groups)) {
    document.querySelectorAll('.group-vu-fill[data-vu-group]').forEach(el => {
      const gi = Number(el.getAttribute('data-vu-group'));
      const gp = M.status.mix.groups[gi];
      const v = clamp(Number((gp && gp.peak) || 0) * 140, 0, 100);
      el.style.width = v.toFixed(1) + '%';
    });
  }
  if (M.masterLR) {
    const lPct = clamp(Number(M.masterLR[0] || 0) * 140, 0, 100).toFixed(1) + '%';
    const rPct = clamp(Number(M.masterLR[1] || 0) * 140, 0, 100).toFixed(1) + '%';
    document.querySelectorAll('.master-vu-fill[data-vu-master="L"]').forEach(el => { el.style.width = lPct; });
    document.querySelectorAll('.master-vu-fill[data-vu-master="R"]').forEach(el => { el.style.width = rPct; });
  }
  const web = window.S88Web;
  const samples = web && typeof web.masterScope === 'function' ? web.masterScope() : null;
  const bins = web && typeof web.masterSpectrum === 'function' ? web.masterSpectrum() : null;
  drawMiniScope(samples);
  if(bank)bank.meter?.(M.meters,M.masterLR,samples);
  bindVideoStagePointer();
  bindVecPadPointer();
  drawAllLfoCanvases(nowMs);
  drawAllWavecubeCanvases(nowMs);
  drawAllModulatedInfosliders(nowMs);
  bindWavecubePointer();
  stepVectorOrbits(nowMs);
  renderVideoFrameNow(nowMs, samples, bins);
  updateCpuMonitorDom(nowMs, false);
}

export function tick(nowMs) {
  const tTick0 = performance.now();
  const s = song();
  const ph = document.getElementById('playhead');
  const location=document.querySelector('.ds-location');
  if ((ph||location) && s && M.transport) {
    const playing = isPlaying();
    const totalBars = (s.sections || []).reduce((a, sec) => a + (sec.bars || 4) * (sec.repeat || 1), 0);
    if (totalBars > 0) {
      let steps = playing && typeof M.heardSteps === 'function' ? M.heardSteps() : (M.transport.posSteps || 0);
      if (playing && statusClock.valid) {
        const dtSec = clamp((performance.now() - statusClock.atMs) / 1000, 0, 0.08);
        const stepRate = (statusClock.bpm / 60) * 4;
        steps = statusClock.steps + dtSec * stepRate;
      }
      let bar = mod(steps / 16, totalBars);
      if (ui.loop) {
        const ls = Math.floor(ui.loop.start_bar);
        const le = Math.max(ls + 1, Math.ceil(ui.loop.end_bar));
        if (bar >= le && bar < le + 0.15) bar = ls + (bar - le);
      }
      if(location){
        const beat=Math.floor(bar*4);
        if(location.beat!==beat){
          location.beat=beat;
          const counter=location.closest('.ds-counter');
          counter.dataset.beat=String(beat%4);
          counter.setAttribute('role','img');
          counter.setAttribute('aria-label','Bar '+(Math.floor(bar)+1)+', beat '+(beat%4+1));
          location.style.width=(beat*25/totalBars)+'%';
        }
      }
      if(playing && ph){
        const headEl=document.querySelector('.timeline .lane-head');
        ph.style.left=((headEl?.offsetWidth||222)+bar*BAR_W)+'px';
      }
    }
    ph?.classList.toggle('on',playing && totalBars>0);
  }
  updateLiveMetersAndVisuals(nowMs || performance.now());
  // Live Note Editor playhead
  const nePh = document.getElementById('ne-playhead');
  if (nePh && ui.editor && ui.editor.pat >= 0 && s && isPlaying()) {
    const tr = s.tracks && s.tracks[ui.editor.track];
    const pat = tr && tr.patterns && tr.patterns[ui.editor.pat];
    const patLen = Math.max(16, (pat && pat.len) || 16);
    let steps = typeof M.heardSteps === 'function' ? M.heardSteps() : ((M.transport && M.transport.posSteps) || 0);
    if (statusClock.valid) {
      const dtSec = clamp((performance.now() - statusClock.atMs) / 1000, 0, 0.08);
      steps = statusClock.steps + dtSec * ((statusClock.bpm / 60) * 4);
    }
    const localStep = mod(steps, patLen);
    nePh.style.left = (78 + localStep * 34) + 'px';
    nePh.classList.add('on');
  } else if (nePh) {
    nePh.classList.remove('on');
  }
  const tTickEnd = performance.now();
  const up = cpuMon.uiPerf;
  up.frames++;
  up.workMs += Math.max(0, tTickEnd - tTick0);
  if (!up.secAt) up.secAt = tTickEnd;
  if (tTickEnd - up.secAt >= 1000) {
    const dt = Math.max(1, tTickEnd - up.secAt);
    up.fps = (up.frames * 1000) / dt;
    up.avgMs = up.workMs / Math.max(1, up.frames);
    up.busyPct = clamp((100 * up.workMs) / dt, 0, 100);
    up.frames = 0;
    up.workMs = 0;
    up.secAt = tTickEnd;
  }
  requestAnimationFrame(tick);
}
