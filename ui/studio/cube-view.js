// The wavecube: its picture, and the pointer that moves through it.

import { clamp, Doc, M, O, song } from './base.js';
import { dispatchQuiet } from './document.js';
import { activePatchFor } from './sound.js';
import { N9_LFO_SRCS } from './mod-matrix.js';
import { lfoFreqHz, previewLfo } from './lfo.js';
import { scheduleRender } from './render.js';

// Real 8-corner trilinear Wavecube sampler from decoded M.TABLE_ROM[cubeIdx].frames
const _wcBufA = new Float32Array(128);
const _wcBufSlice = new Float32Array(128);

function sampleWavecubeFrame(set, x, y, z, outBuf) {
  const nOut = outBuf.length;
  const frames = set && Array.isArray(set.frames) ? set.frames : null;
  if (!frames || !frames.length) {
    for (let i = 0; i < nOut; i++) outBuf[i] = Math.sin((i / nOut) * Math.PI * 2) * 0.7;
    return;
  }
  const d = Array.isArray(set.dims) && set.dims.length >= 3 ? set.dims : [frames.length, 1, 1];
  const nx = Math.max(1, d[0] | 0);
  const ny = Math.max(1, d[1] | 0);
  const nz = Math.max(1, d[2] | 0);
  const fx = clamp(x, 0, 1) * Math.max(0, nx - 1);
  const fy = clamp(y, 0, 1) * Math.max(0, ny - 1);
  const fz = clamp(z, 0, 1) * Math.max(0, nz - 1);
  const x0 = Math.floor(fx), x1 = Math.min(nx - 1, x0 + 1), tx = fx - x0;
  const y0 = Math.floor(fy), y1 = Math.min(ny - 1, y0 + 1), ty = fy - y0;
  const z0 = Math.floor(fz), z1 = Math.min(nz - 1, z0 + 1), tz = fz - z0;
  const getF = (ix, iy, iz) => {
    const idx = Math.min(frames.length - 1, Math.max(0, (iz * ny + iy) * nx + ix));
    return frames[idx];
  };
  const f000 = getF(x0, y0, z0), f100 = getF(x1, y0, z0);
  const f010 = getF(x0, y1, z0), f110 = getF(x1, y1, z0);
  const f001 = getF(x0, y0, z1), f101 = getF(x1, y0, z1);
  const f011 = getF(x0, y1, z1), f111 = getF(x1, y1, z1);
  const srcLen = (f000 && f000.length) || 256;
  for (let i = 0; i < nOut; i++) {
    const si = Math.min(srcLen - 1, Math.floor((i / nOut) * srcLen));
    const c000 = f000 ? (f000[si] || 0) : 0, c100 = f100 ? (f100[si] || 0) : 0;
    const c010 = f010 ? (f010[si] || 0) : 0, c110 = f110 ? (f110[si] || 0) : 0;
    const c001 = f001 ? (f001[si] || 0) : 0, c101 = f101 ? (f101[si] || 0) : 0;
    const c011 = f011 ? (f011[si] || 0) : 0, c111 = f111 ? (f111[si] || 0) : 0;
    const c00 = c000 + (c100 - c000) * tx;
    const c10 = c010 + (c110 - c010) * tx;
    const c01 = c001 + (c101 - c001) * tx;
    const c11 = c011 + (c111 - c011) * tx;
    const c0 = c00 + (c10 - c00) * ty;
    const c1 = c01 + (c11 - c01) * ty;
    outBuf[i] = c0 + (c1 - c0) * tz;
  }
}

export function drawAllWavecubeCanvases(nowMs) {
  const nodes = document.querySelectorAll('canvas[data-cube-cvs]');
  if (!nodes.length) return;
  const s = song();
  if (!s || !Array.isArray(s.tracks)) return;
  const bpm = (M.transport && M.transport.bpm) || s.bpm || 120;
  const tSec = (nowMs || performance.now()) * 0.001;
  const rom = Array.isArray(M.TABLE_ROM) ? M.TABLE_ROM : [];
  nodes.forEach(cvs => {
    const parts = (cvs.getAttribute('data-cube-cvs') || '').split(':');
    const ti = Number(parts[0]) || 0;
    const pad = Number(parts[1]) || 0;
    const opIdx = clamp(Number(parts[2]) || 0, 0, 3);
    const cubeIdx = Math.max(0, Number(cvs.getAttribute('data-cube-idx')) || 0);
    const tr = s.tracks[ti];
    const patch = activePatchFor(tr, pad);
    const op = patch && Array.isArray(patch.ops) && patch.ops[opIdx];
    if (!op) return;
    const ctx = cvs.getContext && cvs.getContext('2d');
    if (!ctx) return;
    const w = cvs.width || 296;
    const h = cvs.height || 148;
    const opLet = ['A', 'B', 'C', 'D'][opIdx];
    const x0 = clamp((op.posY != null ? Number(op.posY) : 64) / 127, 0, 1);
    const y0 = clamp((op.posZ != null ? Number(op.posZ) : 64) / 127, 0, 1);
    const z0 = clamp((op.damp != null ? Number(op.damp) : 50) / 100, 0, 1);

    // Live phase-synced LFO modulation offset for X, Y, Z
    const lfoOff = (dst, dtSec) => {
      if (!patch || !Array.isArray(patch.mod)) return 0;
      let sum = 0;
      for (const r of patch.mod) {
        if (!r || r.dst !== dst || !r.amt) continue;
        const li = N9_LFO_SRCS.indexOf(r.src);
        if (li < 0) continue;
        const lfo = Array.isArray(patch.lfo) && patch.lfo[li] ? patch.lfo[li] : { shape: 0, rate: 20, depth: 100, uni: 0, div: 0 };
        const hz = lfoFreqHz(lfo, bpm);
        const ph = (((tSec + dtSec) * hz + li * 0.23 + ti * 0.11) % 1 + 1) % 1;
        const val = previewLfo(lfo, ph);
        const dep = clamp(Number(lfo.depth != null ? lfo.depth : 100), 0, 100) / 100;
        sum += val * (Number(r.amt) / 100) * dep * 0.45;
      }
      return sum;
    };
    const dX = 'OP ' + opLet + ' TABLE Y', dY = 'OP ' + opLet + ' TABLE Z', dZ = 'OP ' + opLet + ' DAMP';
    const xL = clamp(x0 + lfoOff(dX, 0), 0, 1);
    const yL = clamp(y0 + lfoOff(dY, 0), 0, 1);
    const zL = clamp(z0 + lfoOff(dZ, 0), 0, 1);

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#030810';
    ctx.fillRect(0, 0, w, h);
    // Subtle vertical divider between 3D cube and real waterfall scope
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(146, 6); ctx.lineTo(146, h - 6); ctx.stroke();

    // ---- LEFT PANE (0..146px): 3D Isometric Wireframe Cube
    const cx = 73, cy = 76, sx = 40, sy = 19, sz = 52;
    const proj = (px, py, pz) => {
      const rx = px - 0.5, ry = py - 0.5, rz = pz - 0.5;
      return [cx + (rx - ry) * sx, cy + (rx + ry) * sy - rz * sz];
    };
    const corners = [
      proj(0,0,0), proj(1,0,0), proj(1,1,0), proj(0,1,0),
      proj(0,0,1), proj(1,0,1), proj(1,1,1), proj(0,1,1),
    ];
    const backEdges = [[0,1],[0,3],[0,4]];
    const frontEdges = [[1,2],[2,3],[4,5],[5,6],[6,7],[7,4],[1,5],[2,6],[3,7]];
    ctx.strokeStyle = 'rgba(56, 130, 175, 0.30)';
    ctx.lineWidth = 1;
    for (const [a, b] of backEdges) {
      ctx.beginPath(); ctx.moveTo(corners[a][0], corners[a][1]); ctx.lineTo(corners[b][0], corners[b][1]); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.52)';
    for (const [a, b] of frontEdges) {
      ctx.beginPath(); ctx.moveTo(corners[a][0], corners[a][1]); ctx.lineTo(corners[b][0], corners[b][1]); ctx.stroke();
    }
    // Active Z-slice translucent plane
    const zp = [proj(0,0,zL), proj(1,0,zL), proj(1,1,zL), proj(0,1,zL)];
    ctx.fillStyle = 'rgba(56, 217, 255, 0.10)';
    ctx.beginPath();
    ctx.moveTo(zp[0][0], zp[0][1]); ctx.lineTo(zp[1][0], zp[1][1]);
    ctx.lineTo(zp[2][0], zp[2][1]); ctx.lineTo(zp[3][0], zp[3][1]);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)';
    ctx.lineWidth = 1; ctx.stroke();

    // Axis ticks (X cyan, Y amber, Z violet)
    ctx.font = 'bold 8px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#38d9ff'; ctx.fillText('X', corners[1][0] + 4, corners[1][1] + 3);
    ctx.fillStyle = '#fbbf24'; ctx.fillText('Y', corners[3][0] - 10, corners[3][1] + 3);
    ctx.fillStyle = '#c084fc'; ctx.fillText('Z', corners[4][0] - 4, corners[4][1] - 5);

    // Neon phosphor LFO orbit trail
    const trail = [];
    for (let k = 11; k >= 0; k--) {
      const dt = -k * 0.055;
      trail.push(proj(clamp(x0 + lfoOff(dX, dt), 0, 1), clamp(y0 + lfoOff(dY, dt), 0, 1), clamp(z0 + lfoOff(dZ, dt), 0, 1)));
    }
    if (trail.length > 1) {
      ctx.beginPath();
      ctx.moveTo(trail[0][0], trail[0][1]);
      for (let k = 1; k < trail.length; k++) ctx.lineTo(trail[k][0], trail[k][1]);
      ctx.strokeStyle = 'rgba(56, 217, 255, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Vertical drop-line to floor + glowing crosshair + 3D orb
    const orb = proj(xL, yL, zL);
    const flr = proj(xL, yL, 0);
    ctx.strokeStyle = 'rgba(56, 217, 255, 0.35)';
    ctx.setLineDash([2, 2]);
    ctx.beginPath(); ctx.moveTo(orb[0], orb[1]); ctx.lineTo(flr[0], flr[1]); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(56, 217, 255, 0.35)';
    ctx.beginPath(); ctx.arc(flr[0], flr[1], 2.2, 0, Math.PI * 2); ctx.fill();

    const grad = ctx.createRadialGradient(orb[0], orb[1], 1, orb[0], orb[1], 10);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, '#38d9ff');
    grad.addColorStop(1, 'rgba(56, 217, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(orb[0], orb[1], 10, 0, Math.PI * 2); ctx.fill();

    // ---- RIGHT PANE (148..296px): Real 3D Trilinear Waterfall & Active Waveform Scope
    const set = rom[cubeIdx] || rom[0];
    const rx = 154, rw = 136, baseMid = 104, wfAmp = 26;
    for (let sIdx = 5; sIdx >= 1; sIdx--) {
      const f = sIdx / 5;
      const szDepth = clamp(zL + (f - 0.5) * 0.55, 0, 1);
      const syDepth = clamp(yL + (f - 0.5) * 0.25, 0, 1);
      sampleWavecubeFrame(set, xL, syDepth, szDepth, _wcBufSlice);
      const offY = -f * 50;
      const offX = f * 6;
      const scaleW = 1 - f * 0.08;
      ctx.beginPath();
      for (let i = 0; i < 128; i += 2) {
        const px = rx + offX + (i / 127) * rw * scaleW;
        const py = baseMid + offY - _wcBufSlice[i] * wfAmp * (1 - f * 0.35);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = sIdx % 2 === 0
        ? `rgba(192, 132, 252, ${(0.42 - f * 0.24).toFixed(2)})`
        : `rgba(56, 217, 255, ${(0.44 - f * 0.24).toFixed(2)})`;
      ctx.lineWidth = 1.0;
      ctx.stroke();
    }

    // Active glowing front waveform
    sampleWavecubeFrame(set, xL, yL, zL, _wcBufA);
    ctx.beginPath();
    ctx.moveTo(rx, baseMid);
    for (let i = 0; i < 128; i++) {
      const px = rx + (i / 127) * rw;
      const py = baseMid - _wcBufA[i] * wfAmp;
      ctx.lineTo(px, py);
    }
    ctx.lineTo(rx + rw, baseMid);
    ctx.closePath();
    ctx.fillStyle = 'rgba(56, 217, 255, 0.20)';
    ctx.fill();

    ctx.beginPath();
    for (let i = 0; i < 128; i++) {
      const px = rx + (i / 127) * rw;
      const py = baseMid - _wcBufA[i] * wfAmp;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = '#e0faff';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Compact live X/Y/Z telemetry readout
    ctx.font = 'bold 8.5px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#38d9ff'; ctx.fillText('X ' + Math.round(xL * 100), rx, 14);
    ctx.fillStyle = '#fbbf24'; ctx.fillText('Y ' + Math.round(yL * 100), rx + 42, 14);
    ctx.fillStyle = '#c084fc'; ctx.fillText('Z ' + Math.round(zL * 100), rx + 84, 14);
  });
}

let _wcPointerBound = false;

export function bindWavecubePointer() {
  if (_wcPointerBound) return;
  _wcPointerBound = true;
  let drag = null;
  const apply = (ev, quiet) => {
    if (!drag) return;
    const rect = drag.el.getBoundingClientRect();
    const nx = clamp((ev.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
    const ny = clamp(1 - (ev.clientY - rect.top) / Math.max(1, rect.height), 0, 1);
    const s = song();
    const tr = s && s.tracks && s.tracks[drag.ti];
    if (!tr) return;
    const base = tr.mode === 3 ? ['tracks', drag.ti, 'kit', drag.pad, 'ops', drag.op] : ['tracks', drag.ti, 'patch', 'ops', drag.op];
    let ops;
    if (ev.shiftKey) {
      ops = [O.set([...base, 'damp'], Math.round(ny * 100))];
    } else {
      ops = [O.set([...base, 'posY'], Math.round(nx * 127)), O.set([...base, 'posZ'], Math.round(ny * 127))];
    }
    const opts = { label: 'WAVECUBE SCRUB', merge: 'wc:' + drag.ti + ':' + drag.op };
    if (quiet) dispatchQuiet(ops, opts);
    else Doc.dispatch(ops, opts);
  };
  document.addEventListener('pointerdown', ev => {
    const cvs = ev.target && ev.target.closest ? ev.target.closest('canvas[data-cube-cvs]') : null;
    if (!cvs) return;
    ev.preventDefault();
    const p = (cvs.getAttribute('data-cube-cvs') || '').split(':');
    drag = { el: cvs, ti: Number(p[0]) || 0, pad: Number(p[1]) || 0, op: clamp(Number(p[2]) || 0, 0, 3) };
    apply(ev, true);
  });
  window.addEventListener('pointermove', ev => { if (drag) apply(ev, true); });
  window.addEventListener('pointerup', ev => {
    if (!drag) return;
    apply(ev, false);
    drag = null;
    scheduleRender();
  });
  document.addEventListener('wheel', ev => {
    const cvs = ev.target && ev.target.closest ? ev.target.closest('canvas[data-cube-cvs]') : null;
    if (!cvs) return;
    ev.preventDefault();
    const p = (cvs.getAttribute('data-cube-cvs') || '').split(':');
    const ti = Number(p[0]) || 0, pad = Number(p[1]) || 0, op = clamp(Number(p[2]) || 0, 0, 3);
    const s = song(), tr = s && s.tracks && s.tracks[ti];
    const patch = activePatchFor(tr, pad);
    const curOp = patch && patch.ops && patch.ops[op];
    if (!curOp) return;
    const zNext = clamp(Math.round((curOp.damp != null ? curOp.damp : 50) + (ev.deltaY < 0 ? 4 : -4)), 0, 100);
    const base = tr.mode === 3 ? ['tracks', ti, 'kit', pad, 'ops', op] : ['tracks', ti, 'patch', 'ops', op];
    Doc.dispatch([O.set([...base, 'damp'], zNext)], { label: 'WAVECUBE Z', merge: 'wcz:' + ti + ':' + op });
  }, { passive: false });
  document.addEventListener('dblclick', ev => {
    const cvs = ev.target && ev.target.closest ? ev.target.closest('canvas[data-cube-cvs]') : null;
    if (!cvs) return;
    ev.preventDefault();
    const p = (cvs.getAttribute('data-cube-cvs') || '').split(':');
    const ti = Number(p[0]) || 0, pad = Number(p[1]) || 0, op = clamp(Number(p[2]) || 0, 0, 3);
    const s = song(), tr = s && s.tracks && s.tracks[ti];
    if (!tr) return;
    const base = tr.mode === 3 ? ['tracks', ti, 'kit', pad, 'ops', op] : ['tracks', ti, 'patch', 'ops', op];
    Doc.dispatch([
      O.set([...base, 'posY'], 64),
      O.set([...base, 'posZ'], 64),
      O.set([...base, 'damp'], 50),
    ], { label: 'WAVECUBE CENTER' });
    scheduleRender();
  });
}
