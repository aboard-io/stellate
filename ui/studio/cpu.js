// The CPU and memory monitor.

import { clamp, escHtml, isPlaying, M, song, SPL, trackCol } from './base.js';
import { ui } from './state.js';
import { on } from './actions.js';
import { scheduleRender } from './render.js';

export const cpuMon = {
  lastCpu: null,
  lastBudget: null,
  hist: [],
  lateAll: 0,
  lateAt: 0,
  peakHold: 0,
  pollAt: 0,
  budgetAt: 0,
  waitingCpu: false,
  waitingBudget: false,
  domAt: 0,
  stolenPrev: [],
  stolenAt: [],
  uiPerf: { frames: 0, secAt: 0, fps: 0, workMs: 0, avgMs: 0, busyPct: 0 },
};

const cpuSum = arr => Array.isArray(arr) ? arr.reduce((a, b) => a + (Number(b) || 0), 0) : 0;
const cpuWinMs = r => Math.max(1e-6, (Number(r && r.seconds) || 1) * 1000);
const cpuPct = (r, ms) => (100 * (Number(ms) || 0)) / cpuWinMs(r);

const cpuHostLoad = r => (r && r.worklet && r.worklet.blocks)
  ? (100 * Number(r.worklet.ms || 0)) / Math.max(1e-6, r.worklet.blocks * (Number(r.blockMs) || 2.667))
  : cpuPct(r, r && r.total);

const cpuHostPeak = r => (100 * Math.max(Number(r && r.peak) || 0, (r && r.worklet ? Number(r.worklet.peak) || 0 : 0))) / Math.max(1e-6, Number(r && r.blockMs) || 2.667);
const cpuHostLate = r => (r && r.worklet && r.worklet.blocks) ? (Number(r.worklet.late) || 0) : (Number(r && r.late) || 0);
const cpuHeatClass = v => (v < 50 ? 'heat-ok' : (v < 80 ? 'heat-warn' : 'heat-hot'));

const cpuFmtPct = v => {
  const n = Math.max(0, Number(v) || 0);
  return (n < 10 ? n.toFixed(1) : String(Math.round(n))) + '%';
};

const cpuFmtBytes = b => (M.bytesText ? M.bytesText(b || 0) : ((Number(b) || 0) / 1048576).toFixed(1) + ' MB');

export function pollCpuAndBudget(nowMs, force) {
  if (!M.call) return;
  if (!cpuMon.waitingCpu && (force || nowMs - cpuMon.pollAt >= 1000)) {
    cpuMon.pollAt = nowMs;
    cpuMon.waitingCpu = true;
    Promise.resolve(M.call('cpu')).then(r => {
      cpuMon.waitingCpu = false;
      if (!r || typeof r !== 'object') return;
      cpuMon.lastCpu = r;
      if (r.ready) {
        const lVal = cpuHostLoad(r);
        const pVal = cpuHostPeak(r);
        const lateN = cpuHostLate(r);
        cpuMon.lateAll += lateN;
        if (lateN > 0) cpuMon.lateAt = performance.now();
        if (pVal > cpuMon.peakHold) cpuMon.peakHold = pVal;
        const sNow = song();
        const exTier = clamp(Math.round((sNow && sNow.machine && sNow.machine.expanded) || 0), 0, 2);
        const poolMax = Number((M.status && M.status.slotsMax) || r.pool || (exTier >= 2 ? 2048 : (exTier === 1 ? 512 : 256))) || 256;
        const slotsNow = Number((M.status && M.status.slots != null) ? M.status.slots : (r.slots || 0)) || 0;
        const chipPct = clamp((100 * slotsNow) / Math.max(1, poolMax), 0, 100);
        cpuMon.hist.push({ load: lVal, peak: pVal, chip: chipPct });
        if (cpuMon.hist.length > 60) cpuMon.hist.shift();
      }
    }, () => { cpuMon.waitingCpu = false; });
  }
  if (!cpuMon.waitingBudget && (force || (ui.cpu_open && nowMs - cpuMon.budgetAt >= 2500) || (!cpuMon.lastBudget && nowMs - cpuMon.budgetAt >= 2500))) {
    cpuMon.budgetAt = nowMs;
    cpuMon.waitingBudget = true;
    Promise.resolve(M.call('budget')).then(b => {
      cpuMon.waitingBudget = false;
      if (b && typeof b === 'object') cpuMon.lastBudget = b;
    }, () => { cpuMon.waitingBudget = false; });
  }
}

function computeChipStats(s) {
  const st = M.status || {};
  const r = cpuMon.lastCpu && cpuMon.lastCpu.ready ? cpuMon.lastCpu : null;
  const exTier = clamp(Math.round((s && s.machine && s.machine.expanded) || 0), 0, 2);
  const ex = exTier > 0;
  const tierLabel = exTier >= 2 ? 'ULTRA' : (exTier === 1 ? 'EXPANDED' : 'PERIOD');
  const pool = Number(st.slotsMax || (cpuMon.lastBudget && cpuMon.lastBudget.pool) || (r && r.pool) || (exTier >= 2 ? 2048 : (exTier === 1 ? 512 : 256))) || 256;
  const slots = Number(st.slots != null ? st.slots : (r ? r.slots : 0)) || 0;
  const slotsPeak = Number(r ? r.slotsPeak : slots) || slots;
  const isdPct = clamp((100 * slots) / Math.max(1, pool), 0, 100);
  const stolenArr = Array.isArray(st.stolen) ? st.stolen : [];
  const stolenTotal = stolenArr.reduce((a, b) => a + (Number(b) || 0), 0);

  let activeVoices = 0;
  if (Array.isArray(M.activity)) {
    for (let t = 0; t < M.activity.length; t++) {
      const a = M.activity[t];
      if (!a) continue;
      for (let v = 0; v < a.length; v++) {
        if ((Number(a[v]) || 0) > 0.005) activeVoices++;
      }
    }
  }

  // Neural9 coprocessor: scan tracks/ops/kits for active cores & instances
  const tracks = (s && Array.isArray(s.tracks)) ? s.tracks : [];
  const coreCfg = new Array(SPL.meta.n9Cores.length).fill(0);
  const coreFire = new Array(SPL.meta.n9Cores.length).fill(0);
  let n9Instances = 0;
  let n9ActiveTracks = 0;
  let n9SoundingSlots = 0;
  let dspInserts = 0;
  let dspActiveTracks = 0;
  let mxaUnmuted = 0;
  let mxaEqOn = 0;
  let mxaDynActive = 0;
  const mixDyn = (st.mix && Array.isArray(st.mix.dyn)) ? st.mix.dyn : [];

  const markCore = (c, isFiring) => {
    const ci = Number(c);
    if (ci >= 0 && ci < coreCfg.length) {
      coreCfg[ci] = 1;
      if (isFiring) coreFire[ci] = 1;
    }
  };
  const coreFromOp = op => {
    if (!op || !op.type || op.type === 'OFF' || op.type === 'MANGLE') return null;
    // Native programs and custom graphs count as instances too. Only A/B
    // programs have selectable core ids. Never guess one from a patch name.
    const cores = [];
    if (op.type !== 'BUILT' || !Array.isArray(op.inst?.parts)) return cores;
    for (const part of op.inst.parts) {
      if (part.kind !== 'ddsp') continue;
      const p = part.set || part.params || {};
      cores.push(p.pcmA >= 0 ? 9 : Math.round(p.coreA || 0));
      if ((op.pos ?? p.morph ?? 0) > 0) cores.push(p.pcmB >= 0 ? 9 : Math.round(p.coreB || 0));
    }
    return cores;
  };

  for (let ti = 0; ti < tracks.length; ti++) {
    const tr = tracks[ti];
    if (!tr) continue;
    const meter = Number((M.meters && M.meters[ti]) || 0);
    const tSlots = Number((M.pool && M.pool[ti]) || 0);
    const isFiring = meter > 0.008 || tSlots > 0;
    let trHasN9 = false;
    if (tr.mode === 3 && Array.isArray(tr.kit)) {
      for (let pi = 0; pi < Math.min(8, tr.kit.length); pi++) {
        const kp = tr.kit[pi];
        if (!kp) continue;
        const ops = Array.isArray(kp.ops) ? kp.ops : [];
        let padN9 = false;
        for (const op of ops) {
          const cs = coreFromOp(op);
          if (cs) {
            padN9 = true;
            for (const c of cs) markCore(c, isFiring);
          }
        }
        if (padN9) { n9Instances++; trHasN9 = true; }
      }
    } else if (tr.patch && Array.isArray(tr.patch.ops)) {
      for (let oi = 0; oi < Math.min(4, tr.patch.ops.length); oi++) {
        const cs = coreFromOp(tr.patch.ops[oi]);
        if (cs) {
          n9Instances++;
          trHasN9 = true;
          for (const c of cs) markCore(c, isFiring);
        }
      }
    }
    if (trHasN9) {
      n9ActiveTracks++;
      if (isFiring) n9SoundingSlots += Math.max(1, tSlots);
    }
    if (Array.isArray(tr.inserts)) {
      let trIns = 0;
      for (const ins of tr.inserts) {
        if (ins && ins.on !== false && ins.type && ins.type !== 'OFF') trIns++;
      }
      if (trIns > 0) {
        dspInserts += trIns;
        if (isFiring) dspActiveTracks++;
      }
    }
    if (!tr.mute) mxaUnmuted++;
    if (tr.eq && tr.eq.on !== false) mxaEqOn++;
    if (Math.abs(Number(mixDyn[ti]) || 0) > 0.1) mxaDynActive++;
  }

  let dspSends = 0;
  const fxList = (s && Array.isArray(s.fx)) ? s.fx : ((s && Array.isArray(s.sends)) ? s.sends : []);
  for (const sd of fxList) {
    if (sd && sd.type && sd.type !== 'OFF') dspSends++;
  }
  const n9Pct = clamp(Math.round(n9Instances * 1.8 + n9SoundingSlots * 2.2), 0, 100);
  const dspRealPct = r ? cpuPct(r, (r.sends || 0) + cpuSum(r.inserts)) : 0;
  const dspPct = clamp(Math.round(Math.max(dspRealPct * 2.2, (dspInserts * 4 + dspSends * 9) * (isPlaying() ? 1 : 0.45) + dspActiveTracks * 4)), 0, 100);
  const limDb = (st.mix && st.mix.limiter != null) ? Number(st.mix.limiter) : 0;
  const lufsM = (st.mix && st.mix.lufsM != null) ? Number(st.mix.lufsM) : -100;
  const mxaPct = clamp(Math.round(mxaUnmuted * 4 + mxaEqOn * 2 + mxaDynActive * 6 + Math.min(25, Math.abs(limDb) * 4) + (isPlaying() ? 10 : 3)), 0, 100);

  let vse = { active: false, pct: 0, text: 'STANDBY' };
  const X = window.S88Vse;
  if (X && typeof X.ready === 'function' && X.ready() && typeof X.stats === 'function') {
    const vst = X.stats();
    const budget = Math.max(1, Number(vst.budget) || 1);
    const pct = clamp(Math.round((100 * (Number(vst.cost) || 0)) / budget), 0, 100);
    vse = { active: true, pct, text: `frame ${vst.frame || 0} · ${vst.cost || 0}/${budget} cyc · VRAM ${cpuFmtBytes(vst.vram || 0)}` };
  }

  return {
    pool, ex, tierLabel, slots, slotsPeak, isdPct, stolenTotal, activeVoices,
    coreCfg, coreFire, n9Instances, n9ActiveTracks, n9Pct,
    dspInserts, dspSends, dspPct,
    mxaUnmuted, mxaEqOn, mxaPct, limDb, lufsM,
    vse,
  };
}

function drawCpuHistory(cvs) {
  if (!cvs) return;
  const g = cvs.getContext('2d');
  if (!g) return;
  const w = cvs.width, h = cvs.height;
  const isPx = document.body && document.body.classList.contains('pixel');
  g.clearRect(0, 0, w, h);
  g.fillStyle = isPx ? '#161622' : '#090b10';
  g.fillRect(0, 0, w, h);

  // Horizontal guide grid (25 / 50 / 75 / 100%)
  g.strokeStyle = isPx ? 'rgba(130, 145, 190, 0.22)' : 'rgba(148, 163, 184, 0.16)';
  g.lineWidth = 1;
  for (let p = 25; p <= 75; p += 25) {
    const y = Math.round(h - (p / 100) * (h - 6) - 3) + 0.5;
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(w, y);
    g.stroke();
  }

  const hist = cpuMon.hist;
  if (!hist.length) {
    g.fillStyle = isPx ? '#8b93ad' : '#64748b';
    g.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
    g.textAlign = 'center';
    g.fillText('Press Play to record live Audio Thread CPU history', w / 2, h / 2 + 4);
    g.textAlign = 'left';
    return;
  }

  const nMax = 60;
  const xFor = i => (w - 4) * ((nMax - hist.length + i) / Math.max(1, nMax - 1)) + 2;
  const yFor = v => h - 3 - (clamp(v, 0, 100) / 100) * (h - 8);

  // Chip slots % curve (cyan dashed/thin)
  g.strokeStyle = '#38bdf8';
  g.lineWidth = 1.4;
  g.beginPath();
  for (let i = 0; i < hist.length; i++) {
    const x = xFor(i), y = yFor(hist[i].chip || 0);
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.stroke();

  // Host load filled area
  const lastLoad = hist[hist.length - 1].load || 0;
  const loadCol = lastLoad < 50 ? '#34d399' : (lastLoad < 80 ? '#fbbf24' : '#f87171');
  const fillCol = lastLoad < 50 ? 'rgba(52, 211, 153, 0.22)' : (lastLoad < 80 ? 'rgba(251, 191, 36, 0.22)' : 'rgba(248, 113, 113, 0.26)');
  g.beginPath();
  g.moveTo(xFor(0), h - 2);
  for (let i = 0; i < hist.length; i++) g.lineTo(xFor(i), yFor(hist[i].load || 0));
  g.lineTo(xFor(hist.length - 1), h - 2);
  g.closePath();
  g.fillStyle = fillCol;
  g.fill();

  g.strokeStyle = loadCol;
  g.lineWidth = 1.8;
  g.beginPath();
  for (let i = 0; i < hist.length; i++) {
    const x = xFor(i), y = yFor(hist[i].load || 0);
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.stroke();

  // Peak line (amber)
  g.strokeStyle = 'rgba(251, 191, 36, 0.85)';
  g.lineWidth = 1.1;
  g.beginPath();
  for (let i = 0; i < hist.length; i++) {
    const x = xFor(i), y = yFor(hist[i].peak || 0);
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.stroke();

  // Right-edge scale hint
  g.fillStyle = 'rgba(226, 232, 240, 0.55)';
  g.font = '9px ui-monospace, SFMono-Regular, Menlo, monospace';
  g.fillText('100%', 4, 10);
  g.fillText('50%', 4, Math.round(h / 2) + 2);
}

function setHeatBar(el, pctVal, baseCls) {
  if (!el) return;
  el.style.width = clamp(pctVal, 0, 100).toFixed(1) + '%';
  el.className = baseCls + ' ' + cpuHeatClass(pctVal);
}

export function updateCpuMonitorDom(nowMs, force) {
  if (!force && nowMs - cpuMon.domAt < 150) return;
  cpuMon.domAt = nowMs;
  pollCpuAndBudget(nowMs, false);

  const s = song();
  const r = (cpuMon.lastCpu && cpuMon.lastCpu.ready) ? cpuMon.lastCpu : null;
  const load = r ? cpuHostLoad(r) : 0;
  const peak = r ? cpuHostPeak(r) : 0;
  const ch = computeChipStats(s);

  // ---- Compact bottom bar strip
  const hv = document.querySelector('[data-cpu="host-val"]');
  if (hv) hv.textContent = r ? cpuFmtPct(load) : 'IDLE';
  const hb = document.querySelector('[data-cpu="host-bar"]');
  setHeatBar(hb, r ? load : 0, 'cpu-mini-fill');
  const hp = document.querySelector('[data-cpu="host-peak"]');
  if (hp) {
    hp.style.left = clamp(r ? Math.max(peak, cpuMon.peakHold) : 0, 0, 100).toFixed(1) + '%';
    hp.style.opacity = r ? '1' : '0';
  }
  const hl = document.querySelector('[data-cpu="host-late"]');
  if (hl) {
    hl.classList.toggle('on', cpuMon.lateAll > 0);
    hl.title = cpuMon.lateAll > 0 ? `${cpuMon.lateAll} late audio block(s) since page load` : 'Zero late audio blocks';
  }
  const cv = document.querySelector('[data-cpu="chip-val"]');
  if (cv) cv.textContent = `${ch.slots}/${ch.pool}`;
  const cb = document.querySelector('[data-cpu="chip-bar"]');
  if (cb) cb.style.width = clamp(ch.isdPct, 0, 100).toFixed(1) + '%';

  const setLed = (id, on, hot) => {
    const el = document.querySelector(`[data-cpu-led="${id}"]`);
    if (!el) return;
    el.classList.toggle('on', !!on);
    el.classList.toggle('hot', !!hot);
  };
  setLed('n9', ch.n9Instances > 0, ch.coreFire.some(Boolean));
  setLed('isd', ch.slots > 0, ch.isdPct >= 75);
  setLed('dsp', ch.dspInserts > 0 || ch.dspSends > 0, ch.dspPct >= 55 && isPlaying());
  setLed('mxa', ch.mxaUnmuted > 0, Math.abs(ch.limDb) > 0.5);

  if (!ui.cpu_open) return;

  // ---- Modal Header
  const eb = document.querySelector('[data-cpu-m="engine-badge"]');
  if (eb) eb.textContent = M.backend === 'web' ? 'WASM · AudioWorklet' : 'Native C++ · Audio Thread';
  const vd = document.querySelector('[data-cpu-m="verdict"]');
  if (vd) {
    if (!r) { vd.textContent = 'IDLE · START PLAY'; vd.className = 'cpu-verdict-pill'; }
    else if (cpuMon.lateAll > 0 && performance.now() - cpuMon.lateAt < 10000) {
      vd.textContent = `XRUN · ${cpuMon.lateAll} LATE`; vd.className = 'cpu-verdict-pill heat-hot';
    } else if (load < 35 && peak < 65) {
      vd.textContent = 'HEALTHY HEADROOM'; vd.className = 'cpu-verdict-pill heat-ok';
    } else if (load < 65 && peak < 90) {
      vd.textContent = 'MODERATE LOAD'; vd.className = 'cpu-verdict-pill heat-warn';
    } else {
      vd.textContent = 'HIGH CPU LOAD'; vd.className = 'cpu-verdict-pill heat-hot';
    }
  }

  // ---- Left Column: Real Host CPU
  const hlNum = document.querySelector('[data-cpu-m="host-load"]');
  if (hlNum) {
    hlNum.textContent = r ? cpuFmtPct(load) : 'IDLE';
    hlNum.className = 'cpu-hero-num ' + (r ? cpuHeatClass(load) : '');
  }
  const hpkNum = document.querySelector('[data-cpu-m="host-peak"]');
  if (hpkNum) hpkNum.textContent = r ? `${cpuFmtPct(peak)} / ${cpuFmtPct(cpuMon.peakHold)}` : '—';
  const hltNum = document.querySelector('[data-cpu-m="host-late"]');
  if (hltNum) {
    hltNum.textContent = String(cpuMon.lateAll);
    hltNum.className = 'cpu-kpi-val' + (cpuMon.lateAll > 0 ? ' heat-hot' : '');
  }
  const ufps = document.querySelector('[data-cpu-m="ui-fps"]');
  if (ufps) ufps.textContent = cpuMon.uiPerf.fps > 0 ? `${Math.round(cpuMon.uiPerf.fps)} · ${cpuMon.uiPerf.avgMs.toFixed(1)}ms` : '—';

  setHeatBar(document.querySelector('[data-cpu-m="host-bar"]'), r ? load : 0, 'cpu-bar-fill');
  const hpm = document.querySelector('[data-cpu-m="host-peak-mark"]');
  if (hpm) {
    hpm.style.left = clamp(r ? cpuMon.peakHold : 0, 0, 100).toFixed(1) + '%';
    hpm.style.opacity = r ? '1' : '0';
  }

  drawCpuHistory(document.getElementById('cpu-hist-cvs'));

  const voicesMs = r ? cpuSum(r.voices) : 0;
  const deskMs = r ? (cpuSum(r.inserts) + (Number(r.strips) || 0) + (Number(r.groups) || 0)) : 0;
  const sendsMs = r ? (Number(r.sends) || 0) : 0;
  const masterMs = r ? (Number(r.master) || 0) : 0;
  const seqMs = r ? Math.max(0, (Number(r.total) || 0) - (voicesMs + deskMs + sendsMs + masterMs)) : 0;
  const workletMs = (r && r.worklet && r.worklet.blocks)
    ? Math.max(0, Number(r.worklet.ms || 0) - (Number(r.total) || 0) * r.worklet.blocks / Math.max(1, r.blocks))
    : 0;
  const stageMs = [voicesMs, deskMs, sendsMs, masterMs, seqMs, workletMs];
  const stageWin = r ? cpuWinMs(r) : 1000;
  for (let i = 0; i < 6; i++) {
    const sp = r ? (i === 5 && r.worklet && r.worklet.blocks
      ? (100 * stageMs[i]) / Math.max(1e-6, r.worklet.blocks * (Number(r.blockMs) || 2.667))
      : (100 * stageMs[i]) / stageWin) : 0;
    setHeatBar(document.querySelector(`[data-cpu-stage-bar="${i}"]`), sp, 'cpu-bar-fill');
    const sv = document.querySelector(`[data-cpu-stage-val="${i}"]`);
    if (sv) sv.textContent = r ? cpuFmtPct(sp) : '—';
  }

  // Track real CPU list
  const hostTrEl = document.getElementById('cpu-host-tracks');
  if (hostTrEl && s && Array.isArray(s.tracks)) {
    const rows = s.tracks.map((tr, ti) => {
      const ms = r ? ((Number(r.voices && r.voices[ti]) || 0) + (Number(r.inserts && r.inserts[ti]) || 0)) : 0;
      const p = r ? cpuPct(r, ms) : 0;
      return { ti, name: (tr && tr.name) || `Track ${ti + 1}`, p };
    }).sort((a, b) => b.p - a.p);
    hostTrEl.innerHTML = rows.map(row => {
      const col = trackCol(row.ti);
      const cls = cpuHeatClass(row.p);
      return `<div class="cpu-tr-row"><span class="cpu-tr-dot" style="background:${col}"></span><span class="cpu-tr-name">${escHtml(row.name)}</span><span class="cpu-bar-track"><span class="cpu-bar-fill ${cls}" style="width:${clamp(row.p * 2, 0, 100).toFixed(1)}%"></span></span><span class="cpu-tr-val">${r ? cpuFmtPct(row.p) : '—'}</span></div>`;
    }).join('');
  }

  // Host runtime specs
  const specsEl = document.getElementById('cpu-host-specs');
  if (specsEl) {
    const nav = (typeof navigator !== 'undefined') ? navigator : {};
    const ac = (window.S88Web && typeof window.S88Web.context === 'function') ? window.S88Web.context() : null;
    const lat = (ac && ac.baseLatency != null) ? `${Math.round(1000 * (ac.baseLatency + (ac.outputLatency || 0)))} ms` : 'Host';
    const sr = (r && r.sampleRate) || (M.sampleRate ? M.sampleRate() : 48000);
    const blk = (r && r.block) || 128;
    const blkMs = r && r.blockMs ? `${Number(r.blockMs).toFixed(2)} ms` : `${(blk * 1000 / sr).toFixed(2)} ms`;
    const slowCmd = (r && r.worklet && r.worklet.slow) ? `${r.worklet.slow.cmd} (${r.worklet.slow.ms} ms)` : 'None';
    const specs = [
      ['Sample Rate', `${sr} Hz · ${blk} smp (${blkMs})`],
      ['Output Latency', lat],
      ['WASM Heap', r && r.heap ? cpuFmtBytes(r.heap) : 'Native'],
      ['Clock', (r && r.clock) || 'steady_clock'],
      ['Slowest Call', slowCmd],
      ['Host Cores', `${nav.hardwareConcurrency || '?'}${nav.deviceMemory ? ` · ${nav.deviceMemory} GB` : ''} · ${window.devicePixelRatio || 1}×`],
    ];
    specsEl.innerHTML = specs.map(([k, v]) => `<div class="cpu-spec"><span class="cpu-spec-k">${escHtml(k)}</span><span class="cpu-spec-v">${escHtml(v)}</span></div>`).join('');
  }

  // ---- Right Column: Fake Stellate 88 Hardware Chips
  const isdSlotsEl = document.querySelector('[data-cpu-m="isd-slots"]');
  if (isdSlotsEl) isdSlotsEl.textContent = `${ch.slots} / ${ch.pool}`;
  const isdPkEl = document.querySelector('[data-cpu-m="isd-peak"]');
  if (isdPkEl) isdPkEl.textContent = String(ch.slotsPeak);
  const isdStEl = document.querySelector('[data-cpu-m="isd-stolen"]');
  if (isdStEl) {
    isdStEl.textContent = String(ch.stolenTotal);
    isdStEl.className = 'cpu-kpi-val' + (ch.stolenTotal > 0 ? ' heat-warn' : '');
  }
  const isdVxEl = document.querySelector('[data-cpu-m="isd-voices"]');
  if (isdVxEl) isdVxEl.textContent = String(ch.activeVoices);
  const isdBar = document.querySelector('[data-cpu-m="isd-bar"]');
  if (isdBar) {
    isdBar.style.width = clamp(ch.isdPct, 0, 100).toFixed(1) + '%';
    isdBar.className = 'cpu-bar-fill ' + (ch.isdPct >= 85 ? 'heat-hot' : (ch.isdPct >= 60 ? 'heat-warn' : 'chip'));
  }
  const sabEl = document.querySelector('[data-cpu-m="sab-status"]');
  if (sabEl) {
    const cores = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 1;
    const iso = !!(typeof window !== 'undefined' && window.crossOriginIsolated && typeof SharedArrayBuffer !== 'undefined');
    sabEl.textContent = `${cores} cores · SAB ${iso ? 'READY (COOP/COEP)' : 'OFF (plain HTTP)'}`;
    sabEl.className = 'cpu-stage-val ' + (iso ? 'heat-ok' : 'heat-warn');
  }

  const updateChipCard = (id, pctVal, subTxt, barCls) => {
    const ve = document.querySelector(`[data-cpu-chip-val="${id}"]`);
    if (ve) ve.textContent = `${Math.round(pctVal)}%`;
    const be = document.querySelector(`[data-cpu-chip-bar="${id}"]`);
    if (be) { be.style.width = clamp(pctVal, 0, 100).toFixed(1) + '%'; be.className = 'cpu-bar-fill ' + barCls; }
    const se = document.querySelector(`[data-cpu-chip-sub="${id}"]`);
    if (se) se.textContent = subTxt;
  };
  const cfgCount = ch.coreCfg.reduce((a, b) => a + b, 0);
  const fireNames = SPL.meta.n9Cores.map(c => c.tag).filter((_, i) => ch.coreFire[i]);
  updateChipCard('n9', ch.n9Pct,
    `${ch.n9Instances} inst · ${ch.n9ActiveTracks} tracks · ${cfgCount}/${ch.coreCfg.length} cores${fireNames.length ? ' · firing ' + fireNames.join(' ') : ''}`, 'n9');
  for (let ci = 0; ci < ch.coreCfg.length; ci++) {
    const ce = document.querySelector(`[data-cpu-n9-core="${ci}"]`);
    if (!ce) continue;
    ce.classList.toggle('configured', !!ch.coreCfg[ci]);
    ce.classList.toggle('firing', !!ch.coreFire[ci]);
  }
  updateChipCard('isd', ch.isdPct,
    `${ch.slots} of ${ch.pool} slots (${ch.tierLabel}) · ${ch.activeVoices} active voices`,
    ch.isdPct >= 85 ? 'heat-hot' : (ch.isdPct >= 60 ? 'heat-warn' : 'chip'));
  const nSub = (s && Array.isArray(s.groups)) ? s.groups.length : 0;
  const dspCards = 1 + nSub;
  updateChipCard('dsp', ch.dspPct,
    `${dspCards} DSP-88 card(s) (${dspCards * 1536} cyc) · ${ch.dspInserts} ins · ${ch.dspSends}/3 sends`, 'chip');
  updateChipCard('mxa', ch.mxaPct,
    `${ch.mxaUnmuted} strips · ${ch.mxaEqOn} EQ · LIM ${ch.limDb.toFixed(1)} dB${ch.lufsM > -90 ? ` · ${ch.lufsM.toFixed(1)} LUFS` : ''}`, 'chip');
  updateChipCard('vse', ch.vse.pct, ch.vse.text, ch.vse.active ? 'n9' : 'chip');

  // ROM / RAM / DISK banks
  const bud = cpuMon.lastBudget || {};
  const setMem = (id, used, cap) => {
    const ve = document.querySelector(`[data-cpu-mem-val="${id}"]`);
    const be = document.querySelector(`[data-cpu-mem-bar="${id}"]`);
    if (!cap) {
      if (ve) ve.textContent = id === 'disk' ? 'NO CARD' : '—';
      if (be) be.style.width = '0%';
      return;
    }
    const p = clamp((100 * (used || 0)) / Math.max(1, cap), 0, 100);
    if (ve) ve.textContent = `${cpuFmtBytes(used)} / ${cpuFmtBytes(cap)}`;
    const barCls = id === 'rom' ? 'chip' : (p >= 85 ? 'heat-hot' : (p >= 65 ? 'heat-warn' : 'chip'));
    if (be) { be.style.width = p.toFixed(1) + '%'; be.className = 'cpu-bar-fill ' + barCls; }
  };
  setMem('rom', bud.romUsed || 0, bud.rom || (16 << 20));
  setMem('ram', bud.ramUsed || 0, bud.ram || (ch.ex ? (8 << 20) : (2 << 20)));
  setMem('disk', bud.diskUsed || 0, bud.disk || 0);

  // Per-track ISD-88 slots
  const chipTrEl = document.getElementById('cpu-chip-tracks');
  if (chipTrEl && s && Array.isArray(s.tracks)) {
    const tNow = performance.now();
    chipTrEl.innerHTML = s.tracks.map((tr, ti) => {
      const col = trackCol(ti);
      const nm = (tr && tr.name) || `Track ${ti + 1}`;
      const sl = Number((M.pool && M.pool[ti]) || 0);
      const stolenFlash = (tNow - (cpuMon.stolenAt[ti] || -1e9)) < 450;
      const pctW = clamp((100 * sl) / Math.max(1, ch.pool / 4), 0, 100);
      return `<div class="cpu-tr-row${stolenFlash ? ' stolen' : ''}"><span class="cpu-tr-dot" style="background:${col}"></span><span class="cpu-tr-name">${escHtml(nm)}</span><span class="cpu-bar-track"><span class="cpu-bar-fill ${stolenFlash ? 'heat-hot' : 'chip'}" style="width:${pctW.toFixed(1)}%"></span></span><span class="cpu-tr-val">${sl} sl${stolenFlash ? '!' : ''}</span></div>`;
    }).join('');
  }
}

on({
  open_cpu_from_pb() {
    ui.patchbay_open = false;
    ui.cpu_open = true;
    pollCpuAndBudget(performance.now(), true);
    scheduleRender();
  },

  // Home SPL Inspector (live hot-reload any home page .spl library!)
  toggle_cpu() {
    ui.cpu_open = !ui.cpu_open;
    if (ui.cpu_open) {
      pollCpuAndBudget(performance.now(), true);
      scheduleRender();
      requestAnimationFrame(() => updateCpuMonitorDom(performance.now(), true));
    } else {
      scheduleRender();
    }
  },

  close_cpu() { ui.cpu_open = false; scheduleRender(); },

  cpu_reset() {
    cpuMon.lateAll = 0;
    cpuMon.lateAt = 0;
    cpuMon.peakHold = 0;
    cpuMon.hist = [];
    updateCpuMonitorDom(performance.now(), true);
  },
});
