// Stellate Mac VST3 / AU Downloader Client
(function () {
'use strict';

const state = {
  manifest: null,
  plugins: [],
  installed: {},
  vst3Dir: '~/Library/Audio/Plug-Ins/VST3',
  auDir: '~/Library/Audio/Plug-Ins/Components',
  category: 'ALL',
  search: '',
  format: 'BOTH',
  selected: new Set(),
  openHashes: new Set(),
  busy: new Set(),
  logs: [],
  drawerOpen: false,
  apiOnline: false,
  playingId: null,
};

let audioCtx = null;

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtMb(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  return (bytes / 1048576).toFixed(1) + ' MB';
}

function shortHash(hex) {
  if (!hex) return '—';
  return hex.slice(0, 10) + '…' + hex.slice(-6);
}

function selectedFormats() {
  if (state.format === 'VST3') return ['vst3'];
  if (state.format === 'AU') return ['au'];
  return ['vst3', 'au'];
}

function addLog(kind, text) {
  const now = new Date();
  const time = [now.getHours(), now.getMinutes(), now.getSeconds()]
    .map((n) => String(n).padStart(2, '0')).join(':');
  state.logs.unshift({ kind, time, text });
  if (state.logs.length > 60) state.logs.pop();
  renderLogs();
}

function renderLogs() {
  const logEl = document.getElementById('dl-log');
  const countEl = document.getElementById('dl-activity-count');
  if (countEl) countEl.textContent = String(state.logs.length);
  if (!logEl) return;
  if (!state.logs.length) {
    logEl.innerHTML = '<div class="dl-log-empty">Ready. Select plugins and click Install, or download standalone .pkg installers.</div>';
    return;
  }
  logEl.innerHTML = state.logs.map((entry) => {
    const cls = entry.kind === 'ok' ? 'dl-log-ok' : entry.kind === 'err' ? 'dl-log-err' : '';
    return `<div class="dl-log-entry"><span class="dl-log-time">${esc(entry.time)}</span><span class="${cls}">${esc(entry.text)}</span></div>`;
  }).join('');
}

function artworkSvg(p) {
  const accent = p.accentColor || '#D9381E';
  if (p.id === 'west-distributor') {
    return `<svg viewBox="0 0 280 112" aria-hidden="true">
      <line x1="0" y1="56" x2="280" y2="56" stroke="#b8af9e" stroke-width="1"/>
      <line x1="140" y1="0" x2="140" y2="112" stroke="#b8af9e" stroke-width="1"/>
      <circle cx="222" cy="28" r="18" fill="none" stroke="#8f7858" stroke-width="1.2" opacity="0.38"/>
      <path d="M22,19 L118,17 L119,61 L24,63 Z" fill="none" stroke="#221e1a" stroke-width="1.2"/>
      <path d="M124,18 L206,16 L204,60 L125,61 Z" fill="none" stroke="#221e1a" stroke-width="1.2"/>
      <path d="M24,70 L205,68 L204,99 L25,101 Z" fill="none" stroke="#221e1a" stroke-width="1.2"/>
      <path d="M222,16 L262,15 L260,57 L223,58 Z" fill="none" stroke="#221e1a" stroke-width="1.2"/>
      <circle cx="44" cy="36" r="6" fill="none" stroke="${accent}" stroke-width="1.4"/>
      <circle cx="72" cy="36" r="6" fill="none" stroke="#d9381e" stroke-width="1.4"/>
      <circle cx="98" cy="36" r="6" fill="none" stroke="#0b9e68" stroke-width="1.4"/>
      <circle cx="52" cy="84" r="9" fill="none" stroke="${accent}" stroke-width="1.3"/>
      <circle cx="88" cy="84" r="9" fill="none" stroke="#d98a00" stroke-width="1.3"/>
      <circle cx="124" cy="84" r="9" fill="none" stroke="#d9381e" stroke-width="1.3"/>
      <circle cx="160" cy="84" r="9" fill="none" stroke="#0b9e68" stroke-width="1.3"/>
      <path d="M44,30 C44,6 150,4 150,24" fill="none" stroke="${accent}" stroke-width="1.4" opacity="0.85"/>
      <path d="M72,30 C72,10 170,8 170,24" fill="none" stroke="#d9381e" stroke-width="1.3" opacity="0.78"/>
      <path d="M188,24 C216,18 228,88 188,84" fill="none" stroke="#0b9e68" stroke-width="1.2" opacity="0.8"/>
      <line x1="238" y1="57" x2="238" y2="88" stroke="#d9381e" stroke-width="1.2"/>
      <path d="M238,88 C238,100 206,96 206,82" fill="none" stroke="#221e1a" stroke-width="1.1"/>
      <line x1="242" y1="36" x2="249" y2="23" stroke="${accent}" stroke-width="1.4"/>
      <rect x="231" y="21" width="22" height="17" fill="none" stroke="#221e1a" stroke-width="1"/>
    </svg>`;
  }
  if (p.id === 'drone-lab') {
    return `<svg viewBox="0 0 280 112" aria-hidden="true">
      <circle cx="140" cy="56" r="44" fill="none" stroke="currentColor" stroke-width="1" opacity="0.28"/>
      <circle cx="140" cy="56" r="32" fill="none" stroke="${accent}" stroke-width="1.4"/>
      <circle cx="140" cy="56" r="19" fill="none" stroke="currentColor" stroke-width="1.1" stroke-dasharray="3 3"/>
      <ellipse cx="140" cy="56" rx="68" ry="20" fill="none" stroke="${accent}" stroke-width="1.1" opacity="0.65"/>
      <circle cx="108" cy="56" r="4" fill="${accent}"/>
      <circle cx="172" cy="56" r="4" fill="currentColor"/>
      <circle cx="140" cy="24" r="3.5" fill="${accent}"/>
      <circle cx="140" cy="88" r="3.5" fill="currentColor"/>
      <circle cx="140" cy="56" r="5" fill="${accent}"/>
      <line x1="24" y1="56" x2="256" y2="56" stroke="currentColor" stroke-width="1" opacity="0.16"/>
    </svg>`;
  }
  if (p.opType === 'PIANO') {
    const lines = Array.from({ length: 16 }, (_, i) =>
      `<line x1="${24 + i * 14}" y1="18" x2="${24 + i * 14}" y2="${96 - i * 3.1}" stroke="${i % 4 === 0 ? accent : 'currentColor'}" stroke-width="${i % 4 === 0 ? '1.6' : '1'}" opacity="${i % 4 === 0 ? '1' : '0.45'}"/>`
    ).join('');
    return `<svg viewBox="0 0 280 112" aria-hidden="true">
      <path d="M22,18 L252,18 Q256,64 228,80 Q138,88 22,96 Z" fill="none" stroke="currentColor" stroke-width="1.3"/>
      ${lines}
      <line x1="22" y1="70" x2="228" y2="44" stroke="${accent}" stroke-width="1.6" stroke-dasharray="4 3"/>
    </svg>`;
  }
  if (p.opType === 'GUITAR') {
    const strs = [28, 39, 50, 61, 72, 83].map((y, i) =>
      `<line x1="20" y1="${y}" x2="260" y2="${y}" stroke="${i === 2 ? accent : 'currentColor'}" stroke-width="${0.8 + i * 0.16}" opacity="${i === 2 ? '1' : '0.65'}"/>`
    ).join('');
    return `<svg viewBox="0 0 280 112" aria-hidden="true">
      <circle cx="112" cy="56" r="34" fill="none" stroke="currentColor" stroke-width="1.3"/>
      <circle cx="112" cy="56" r="22" fill="none" stroke="${accent}" stroke-width="1.4"/>
      ${strs}
      <rect x="210" y="22" width="7" height="68" fill="currentColor"/>
    </svg>`;
  }
  if (p.opType === 'PHYS') {
    return `<svg viewBox="0 0 280 112" aria-hidden="true">
      <path d="M20,56 Q80,10 140,56 T260,56" fill="none" stroke="${accent}" stroke-width="2"/>
      <path d="M20,56 Q80,102 140,56 T260,56" fill="none" stroke="currentColor" stroke-width="1.1" opacity="0.5"/>
      <path d="M20,56 Q80,30 140,56 T260,56" fill="none" stroke="currentColor" stroke-width="1" opacity="0.3" stroke-dasharray="3 3"/>
      <line x1="94" y1="12" x2="112" y2="100" stroke="currentColor" stroke-width="2.2"/>
    </svg>`;
  }
  if (p.opType === 'BRASS') {
    return `<svg viewBox="0 0 280 112" aria-hidden="true">
      <path d="M20,50 L192,50 Q236,48 258,18 L258,94 Q236,64 192,62 L20,62 Z" fill="none" stroke="currentColor" stroke-width="1.3"/>
      <line x1="94" y1="30" x2="94" y2="82" stroke="${accent}" stroke-width="2.2"/>
      <line x1="118" y1="30" x2="118" y2="82" stroke="${accent}" stroke-width="2.2"/>
      <line x1="142" y1="30" x2="142" y2="82" stroke="${accent}" stroke-width="2.2"/>
      <circle cx="94" cy="26" r="3" fill="currentColor"/>
      <circle cx="118" cy="26" r="3" fill="currentColor"/>
      <circle cx="142" cy="26" r="3" fill="currentColor"/>
    </svg>`;
  }
  if (p.opType === 'WIND') {
    const holes = [84, 114, 144, 174, 204, 234].map((x, i) =>
      `<circle cx="${x}" cy="56" r="6" fill="${i < 3 ? accent : 'none'}" stroke="currentColor" stroke-width="1.2"/>`
    ).join('');
    return `<svg viewBox="0 0 280 112" aria-hidden="true">
      <rect x="20" y="42" width="240" height="28" fill="none" stroke="currentColor" stroke-width="1.3"/>
      ${holes}
      <line x1="48" y1="30" x2="48" y2="82" stroke="${accent}" stroke-width="2"/>
    </svg>`;
  }
  // STRUCK
  const bars = Array.from({ length: 11 }, (_, i) =>
    `<rect x="${20 + i * 22}" y="${16 + i * 3}" width="16" height="${80 - i * 4.2}" fill="${i % 3 === 0 ? accent : 'none'}" stroke="currentColor" stroke-width="1.2"/>`
  ).join('');
  return `<svg viewBox="0 0 280 112" aria-hidden="true">${bars}</svg>`;
}

// Gentle Web Audio preview audition tailored per instrument
function auditionPlugin(p) {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!audioCtx) audioCtx = new AC();
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  const t = audioCtx.currentTime;
  const master = audioCtx.createGain();
  master.gain.setValueAtTime(0.0001, t);
  master.connect(audioCtx.destination);
  state.playingId = p.id;
  renderGrid();

  const stopLater = (ms) => {
    setTimeout(() => {
      if (state.playingId === p.id) { state.playingId = null; renderGrid(); }
    }, ms);
  };

  if (p.id === 'west-distributor') {
    const o = audioCtx.createOscillator();
    const m = audioCtx.createOscillator();
    const mg = audioCtx.createGain();
    o.type = 'triangle'; m.type = 'sine';
    o.frequency.setValueAtTime(146.83, t);
    m.frequency.setValueAtTime(293.66, t);
    mg.gain.setValueAtTime(180, t);
    mg.gain.exponentialRampToValueAtTime(10, t + 1.1);
    m.connect(mg); mg.connect(o.frequency); o.connect(master);
    master.gain.linearRampToValueAtTime(0.18, t + 0.01);
    master.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
    o.start(t); m.start(t); o.stop(t + 1.25); m.stop(t + 1.25);
    stopLater(1250);
    return;
  }
  if (p.id === 'drone-lab') {
    [110, 165, 220.4].forEach((freq, i) => {
      const o = audioCtx.createOscillator();
      o.type = i === 0 ? 'sawtooth' : 'triangle';
      const f = audioCtx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.setValueAtTime(620, t);
      o.frequency.setValueAtTime(freq, t);
      o.connect(f); f.connect(master);
      o.start(t); o.stop(t + 1.8);
    });
    master.gain.linearRampToValueAtTime(0.11, t + 0.28);
    master.gain.exponentialRampToValueAtTime(0.0001, t + 1.75);
    stopLater(1800);
    return;
  }

  const freqs = {
    PIANO:  [261.63, 329.63, 392.00],
    GUITAR: [196.00, 246.94, 293.66, 392.00],
    PHYS:   [220.00, 329.63],
    BRASS:  [233.08, 349.23],
    WIND:   [392.00, 523.25],
    STRUCK: [293.66, 440.00, 587.33],
  }[p.opType] || [261.63, 329.63];

  const dur = p.opType === 'PHYS' ? 1.5 : 1.1;
  freqs.forEach((hz, i) => {
    const o = audioCtx.createOscillator();
    const f = audioCtx.createBiquadFilter();
    f.type = 'lowpass';
    o.type = (p.opType === 'BRASS' || p.opType === 'PHYS') ? 'sawtooth' : (p.opType === 'STRUCK' ? 'sine' : 'triangle');
    o.frequency.setValueAtTime(hz, t + i * 0.05);
    f.frequency.setValueAtTime(p.opType === 'BRASS' ? 1400 : 2100, t);
    f.frequency.exponentialRampToValueAtTime(520, t + dur);
    o.connect(f); f.connect(master);
    o.start(t + i * 0.05); o.stop(t + dur + 0.1);
  });
  master.gain.linearRampToValueAtTime(p.opType === 'PHYS' ? 0.14 : 0.16, t + (p.opType === 'PHYS' ? 0.22 : 0.015));
  master.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  stopLater(Math.round((dur + 0.12) * 1000));
}

function previewUrl(p) {
  if (p.id === 'west-distributor') return '/plugins/ui/west-plugin.html';
  if (p.id === 'drone-lab') return '/plugins/ui/drone-plugin.html';
  return `/plugins/ui/modeled-plugin.html?model=${encodeURIComponent(p.opType)}&name=${encodeURIComponent(p.name)}`;
}

function filteredPlugins() {
  const q = state.search.trim().toLowerCase();
  return state.plugins.filter((p) => {
    if (state.category !== 'ALL' && p.category !== state.category) return false;
    if (!q) return true;
    return [p.name, p.code, p.category, p.tagline, p.description, p.opType, p.id]
      .some((v) => String(v || '').toLowerCase().includes(q));
  });
}

function updateHeaderStats() {
  const summaryEl = document.getElementById('dl-stat-summary');
  const instEl = document.getElementById('dl-stat-installed');
  const selBtn = document.getElementById('dl-install-selected');
  let totalZip = 0;
  let installedCount = 0;
  for (const p of state.plugins) {
    if (p.artifacts) {
      if (p.artifacts.vst3) totalZip += p.artifacts.vst3.zipBytes || 0;
      if (p.artifacts.au) totalZip += p.artifacts.au.zipBytes || 0;
    }
    if (state.installed[p.id]) installedCount++;
  }
  if (summaryEl) {
    summaryEl.textContent = `${state.plugins.length} PLUGINS · ${totalZip > 0 ? fmtMb(totalZip) + ' TOTAL ZIP' : 'UNPACKAGED'}`;
  }
  if (instEl) instEl.textContent = `${installedCount} / ${state.plugins.length} INSTALLED`;
  if (selBtn) {
    const n = state.selected.size;
    selBtn.textContent = `INSTALL SELECTED (${n})`;
    selBtn.disabled = n === 0 || !state.apiOnline;
  }

  const archSet = new Set(state.plugins.map((p) => p.arch).filter((a) => a && a !== 'unknown'));
  const archEl = document.getElementById('dl-meta-arch');
  if (archEl && archSet.size) archEl.textContent = Array.from(archSet).join(' / ');
  const signEl = document.getElementById('dl-meta-sign');
  if (signEl && state.manifest && state.manifest.signedWith) signEl.textContent = state.manifest.signedWith;
  const verEl = document.getElementById('dl-meta-ver');
  if (verEl && state.manifest && state.manifest.version) verEl.textContent = state.manifest.version;
  const pathsEl = document.getElementById('dl-drawer-paths');
  if (pathsEl) pathsEl.textContent = `${state.vst3Dir} · ${state.auDir}`;
}

function renderGrid() {
  const grid = document.getElementById('dl-grid');
  if (!grid) return;
  const list = filteredPlugins();
  if (!list.length) {
    grid.innerHTML = '<div style="font-family:var(--dl-mono);font-size:11px;color:var(--dl-muted);padding:24px 0;">No instruments match the current filter.</div>';
    return;
  }

  grid.innerHTML = list.map((p) => {
    const inst = state.installed[p.id];
    const hasV = !!(inst && inst.vst3);
    const hasA = !!(inst && inst.au);
    const isInstalled = hasV || hasA;
    const isSelected = state.selected.has(p.id);
    const isBusy = state.busy.has(p.id);
    const showHash = state.openHashes.has(p.id);
    const vArt = p.artifacts && p.artifacts.vst3;
    const aArt = p.artifacts && p.artifacts.au;
    const pkgArt = p.artifacts && p.artifacts.pkg;
    const zipTotal = state.format === 'VST3'
      ? (vArt ? vArt.zipBytes : 0)
      : state.format === 'AU'
        ? (aArt ? aArt.zipBytes : 0)
        : ((vArt ? vArt.zipBytes : 0) + (aArt ? aArt.zipBytes : 0));

    const instLabel = hasV && hasA ? 'VST3 + AU' : hasV ? 'VST3 ONLY' : hasA ? 'AU ONLY' : 'NOT INSTALLED';

    return `<article class="dl-card ${isSelected ? 'is-selected' : ''}" data-id="${esc(p.id)}">
      <div class="dl-card-head">
        <div class="dl-card-head-left">
          <input type="checkbox" class="dl-check" data-action="select" data-id="${esc(p.id)}" ${isSelected ? 'checked' : ''} aria-label="Select ${esc(p.name)}">
          <span class="dl-code" style="border-color:${esc(p.accentColor)};color:${esc(p.accentColor)}">${esc(p.code)}</span>
          <span class="dl-cat">${esc(p.category)}</span>
        </div>
        <span class="dl-status ${isInstalled ? 'is-installed' : ''}">
          <span class="dl-status-dot"></span>${esc(instLabel)}
        </span>
      </div>
      <div class="dl-art ${p.id === 'west-distributor' ? 'is-west' : ''}">
        ${artworkSvg(p)}
      </div>
      <div class="dl-card-body">
        <div class="dl-card-title">${esc(p.name)}</div>
        <div class="dl-card-tagline">${esc(p.tagline)}</div>
        <div class="dl-card-desc">${esc(p.description)}</div>
      </div>
      <div class="dl-telemetry">
        <div class="dl-tel-cell">
          <span class="dl-tel-k">VST3</span>
          <span class="dl-tel-v">${fmtMb(vArt && vArt.installedBytes)}</span>
        </div>
        <div class="dl-tel-cell">
          <span class="dl-tel-k">AU</span>
          <span class="dl-tel-v">${fmtMb(aArt && aArt.installedBytes)}</span>
        </div>
        <div class="dl-tel-cell">
          <span class="dl-tel-k">ZIP</span>
          <span class="dl-tel-v">${fmtMb(zipTotal)}</span>
        </div>
        <button type="button" class="dl-hash-btn" data-action="hash" data-id="${esc(p.id)}" aria-expanded="${showHash ? 'true' : 'false'}">SHA</button>
      </div>
      ${showHash ? `<div class="dl-hash-box">
        <div><strong>ARCH:</strong> ${esc(p.arch || 'arm64')} &middot; <strong>BUNDLE:</strong> com.stellate.vst.${esc(p.id)}</div>
        <div><strong>VST3 SHA-256:</strong> ${esc(shortHash(vArt && vArt.sha256))}</div>
        <div><strong>AU SHA-256:</strong> ${esc(shortHash(aArt && aArt.sha256))}</div>
        <div><strong>.PKG:</strong> ${fmtMb(pkgArt && pkgArt.bytes)} (${esc(shortHash(pkgArt && pkgArt.sha256))})</div>
      </div>` : ''}
      <div class="dl-card-foot">
        <div class="dl-foot-row">
          <button type="button" class="dl-btn ${state.playingId === p.id ? 'is-playing' : ''}" data-action="audition" data-id="${esc(p.id)}">${state.playingId === p.id ? 'PLAYING…' : 'AUDITION'}</button>
          <a class="dl-btn" href="${esc(previewUrl(p))}" target="_blank" rel="noopener">PREVIEW UI</a>
        </div>
        <div class="dl-foot-row">
          <button type="button" class="dl-btn ${isInstalled ? 'dl-btn-ok' : 'dl-btn-primary'}" data-action="install" data-id="${esc(p.id)}" ${isBusy || !state.apiOnline ? 'disabled' : ''}>
            ${isBusy ? 'INSTALLING…' : (isInstalled ? 'REINSTALL' : 'INSTALL')}
          </button>
          ${pkgArt ? `<a class="dl-btn" href="${esc(pkgArt.file)}" download>DOWNLOAD .PKG</a>` : `<button type="button" class="dl-btn" disabled>.PKG N/A</button>`}
          ${isInstalled ? `<button type="button" class="dl-btn" data-action="uninstall" data-id="${esc(p.id)}" ${isBusy || !state.apiOnline ? 'disabled' : ''}>REMOVE</button>` : ''}
        </div>
      </div>
    </article>`;
  }).join('');
}

function setDrawerOpen(open) {
  state.drawerOpen = open;
  const drawer = document.getElementById('dl-drawer');
  if (drawer) drawer.classList.toggle('is-open', open);
}

async function refreshInstalled() {
  try {
    const res = await fetch('/api/installed', { cache: 'no-store' });
    if (!res.ok) throw new Error('offline');
    const data = await res.json();
    state.apiOnline = true;
    state.installed = data.installed || {};
    if (data.vst3Dir) state.vst3Dir = data.vst3Dir;
    if (data.auDir) state.auDir = data.auDir;
  } catch {
    state.apiOnline = false;
    const notice = document.getElementById('dl-notice');
    if (notice) {
      notice.hidden = false;
      notice.textContent = 'Static preview mode: start `node downloader/server.mjs` to enable one-click install/uninstall to ~/Library/Audio/Plug-Ins/.';
    }
  }
  updateHeaderStats();
  renderGrid();
}

async function installOne(id) {
  const formats = selectedFormats();
  state.busy.add(id);
  setDrawerOpen(true);
  renderGrid();
  addLog('info', `Installing ${id} (${formats.join(', ').toUpperCase()})…`);
  try {
    const res = await fetch('/api/install', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, formats }),
    });
    const data = await res.json();
    if (data.installed) state.installed = data.installed;
    if (data.ok) {
      for (const a of data.actions || []) {
        if (a.ok) addLog('ok', `INSTALLED ${a.bundleName} (${fmtMb(a.bytes)}) → ${a.path}`);
      }
    } else {
      addLog('err', `Install failed for ${id}: ${(data.actions || []).map((a) => a.error).filter(Boolean).join('; ') || data.error}`);
    }
  } catch (err) {
    addLog('err', `Install error for ${id}: ${err.message}`);
  } finally {
    state.busy.delete(id);
    updateHeaderStats();
    renderGrid();
  }
}

async function uninstallOne(id) {
  const formats = selectedFormats();
  state.busy.add(id);
  setDrawerOpen(true);
  renderGrid();
  try {
    const res = await fetch('/api/uninstall', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, formats }),
    });
    const data = await res.json();
    if (data.installed) state.installed = data.installed;
    for (const a of data.actions || []) {
      if (a.removed) addLog('ok', `REMOVED ${a.path}`);
    }
  } catch (err) {
    addLog('err', `Remove error for ${id}: ${err.message}`);
  } finally {
    state.busy.delete(id);
    updateHeaderStats();
    renderGrid();
  }
}

async function loadData() {
  let manifest = null;
  try {
    const res = await fetch('dist/manifest.json', { cache: 'no-store' });
    if (res.ok) manifest = await res.json();
  } catch {}
  if (!manifest) {
    try {
      const res = await fetch('../plugins/catalog.json', { cache: 'no-store' });
      if (res.ok) manifest = await res.json();
    } catch {}
  }
  state.manifest = manifest || { version: '1.0.0', plugins: [] };
  state.plugins = state.manifest.plugins || [];
  updateHeaderStats();
  renderGrid();
  await refreshInstalled();
}

function bindEvents() {
  document.querySelectorAll('.dl-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.category = btn.dataset.cat || 'ALL';
      document.querySelectorAll('.dl-tab').forEach((b) => {
        const on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      renderGrid();
    });
  });

  document.querySelectorAll('.dl-seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.format = btn.dataset.fmt || 'BOTH';
      document.querySelectorAll('.dl-seg-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
      renderGrid();
    });
  });

  const searchEl = document.getElementById('dl-search');
  if (searchEl) {
    searchEl.addEventListener('input', () => {
      state.search = searchEl.value;
      renderGrid();
    });
  }

  document.getElementById('dl-select-all')?.addEventListener('click', () => {
    const visible = filteredPlugins();
    const allSelected = visible.every((p) => state.selected.has(p.id));
    if (allSelected) visible.forEach((p) => state.selected.delete(p.id));
    else visible.forEach((p) => state.selected.add(p.id));
    updateHeaderStats();
    renderGrid();
  });

  document.getElementById('dl-install-selected')?.addEventListener('click', async () => {
    const ids = Array.from(state.selected);
    for (const id of ids) await installOne(id);
  });

  document.getElementById('dl-theme-toggle')?.addEventListener('click', (e) => {
    const root = document.documentElement;
    const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    e.currentTarget.textContent = next === 'dark' ? 'LIGHT' : 'DARK';
  });

  document.getElementById('dl-drawer-toggle')?.addEventListener('click', () => setDrawerOpen(!state.drawerOpen));
  document.getElementById('dl-drawer-close')?.addEventListener('click', () => setDrawerOpen(false));
  document.getElementById('dl-refresh-installed')?.addEventListener('click', () => {
    refreshInstalled();
    addLog('info', 'Scanned ~/Library/Audio/Plug-Ins/{VST3,Components}');
  });

  document.getElementById('dl-grid')?.addEventListener('click', (e) => {
    const target = e.target.closest('[data-action]');
    if (!target) return;
    const action = target.dataset.action;
    const id = target.dataset.id;
    const p = state.plugins.find((x) => x.id === id);
    if (!p) return;
    if (action === 'select') {
      if (target.checked) state.selected.add(id);
      else state.selected.delete(id);
      updateHeaderStats();
      renderGrid();
    } else if (action === 'hash') {
      if (state.openHashes.has(id)) state.openHashes.delete(id);
      else state.openHashes.add(id);
      renderGrid();
    } else if (action === 'audition') {
      auditionPlugin(p);
    } else if (action === 'install') {
      installOne(id);
    } else if (action === 'uninstall') {
      uninstallOne(id);
    }
  });
}

window.addEventListener('DOMContentLoaded', () => {
  bindEvents();
  loadData();
});
})();
