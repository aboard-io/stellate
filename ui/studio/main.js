// The Studio starts here: the draft is read, the engine followed, the page drawn.

// The pages. Each hands its actions to actions.js.
import './scenes.js';
import './chords.js';
import './lyrics.js';
import './notes.js';
import './row-ops.js';
import './neural9.js';
import './mix.js';
import './guide.js';
import './pro.js';
import './transforms.js';
import './library.js';
import './perform.js';
import './workbench.js';
import './panels.js';
import './video.js';
import './visuals.js';
import './keyboard.js';

import { appEl, Doc, isPlaying, M, mod, song, SPL } from './base.js';
import { applyLookClass, live, statusClock, ui } from './state.js';
import { loadSavedDraft, restoreUiState, scheduleSaveDraft } from './save.js';
import { importFloppyImageFile, tryImportFromHash } from './share.js';
import { applyAutomationAtBar } from './automation.js';
import { loadPresetsFor } from './sound.js';
import { renderNow, scheduleRender } from './render.js';
import { cpuMon } from './cpu.js';
import { tick } from './playhead.js';
import { installOffline } from './offline.js';

async function boot() {
  applyLookClass(ui.look);
  try {
    await Promise.all([M.ready, SPL.ensureReady()]);
    if (!M.song && M.newSong) M.song = M.newSong();
    Doc.ensure();

    // Restore saved user song & workspace state instead of resetting to the demo song!
    const savedSong = await loadSavedDraft();
    if (savedSong) {
      // Repair any earlier section transitions that mistakenly pinned beat=0 (start of section)
      if (Array.isArray(savedSong.sections)) {
        for (const sec of savedSong.sections) {
          if (sec && sec.transition && sec.transition.mode && sec.transition.mode !== 'SPL' && sec.transition.beat === 0) {
            delete sec.transition.beat;
            delete sec.transition.beats;
          }
        }
      }
      Doc.load(savedSong, { keepHistory: false });
      if (M.flush) M.flush();
    } else if (M.flush) {
      M.flush();
    }
    restoreUiState(M.song);
    if (ui.tab === 'sound' && M.song && M.song.tracks.length) {
      loadPresetsFor(M.song.tracks[ui.sound_tab.track || 0].mode === 3);
    }

    // Keep Play/Stop button, smooth playhead clock, sample-accurate quantized loop, and point automation lanes in sync
    let lastStatusPlaying = isPlaying();
    const prevOnStatus = M.onStatus;
    M.onStatus = st => {
      if (typeof prevOnStatus === 'function') prevOnStatus(st);
      if (st && Array.isArray(st.stolen)) {
        const tNowSt = performance.now();
        for (let si = 0; si < st.stolen.length; si++) {
          const val = Number(st.stolen[si]) || 0;
          if (cpuMon.stolenPrev[si] != null && val > cpuMon.stolenPrev[si]) cpuMon.stolenAt[si] = tNowSt;
          cpuMon.stolenPrev[si] = val;
        }
      }
      const nowPlaying = !!(st && st.transport && st.transport.playing);
      if (nowPlaying !== lastStatusPlaying) {
        lastStatusPlaying = nowPlaying;
        if (!nowPlaying) {
          live.loopArmedForWrap = false;
          live.prevLoopBar = -1;
          statusClock.valid = false;
        }
        if (!ui.suppressRender) scheduleRender();
      }
      if (nowPlaying && song()) {
        const sNow = song();
        const totalBars = (sNow.sections || []).reduce((a, sec) => a + (sec.bars || 4) * (sec.repeat || 1), 0);
        const steps = typeof M.heardSteps === 'function' ? M.heardSteps() : ((st.transport && st.transport.posSteps) || 0);
        statusClock.steps = steps;
        statusClock.atMs = performance.now();
        statusClock.bpm = (st.transport && st.transport.bpm) || sNow.bpm || 120;
        statusClock.valid = true;
        const curBar = totalBars > 0 ? mod(steps / 16, totalBars) : (steps / 16);
        if (ui.loop) {
          const loopStart = Math.floor(ui.loop.start_bar);
          const loopEnd = Math.max(loopStart + 1, Math.ceil(ui.loop.end_bar));
          const lastBarIdx = loopEnd - 1;
          // Detect sample-accurate wrap back to loopStart
          if (live.prevLoopBar >= 0 && curBar < live.prevLoopBar - 0.3) {
            live.loopArmedForWrap = false;
          }
          // C++ locate() executes at the END of the current bar ((floor(pos16/16)+1)*16),
          // so arming locate(loopStart) once we enter the final bar wraps at sample-exact loopEnd!
          const inLastBar = curBar >= lastBarIdx + 0.05 && curBar < loopEnd - 0.02;
          const outOfRange = curBar >= loopEnd + 0.02 || curBar < loopStart - 0.05;
          if ((inLastBar || outOfRange) && !live.loopArmedForWrap) {
            live.loopArmedForWrap = true;
            if (M.locate) M.locate({ bar: loopStart });
          }
          live.prevLoopBar = curBar;
        } else {
          live.loopArmedForWrap = false;
          live.prevLoopBar = -1;
        }
        applyAutomationAtBar(sNow, curBar);
      }
    };

    Doc.listeners.push(() => {
      scheduleSaveDraft();
      if (!ui.suppressRender) scheduleRender();
    });
    ui.ready = true;
    await tryImportFromHash(location.hash);
    window.addEventListener('hashchange', () => { tryImportFromHash(location.hash); });
    window.addEventListener('dragover', e => {
      if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      }
    });
    window.addEventListener('drop', e => {
      const files = e.dataTransfer && e.dataTransfer.files;
      if (!files || !files.length) return;
      const f = files[0];
      if (f && (String(f.type || '').startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(f.name || ''))) {
        e.preventDefault();
        importFloppyImageFile(f);
      }
    });
    await renderNow();
    requestAnimationFrame(tick);
    installOffline();
  } catch (e) {
    console.error('Stellate SPL Home boot error:', e);
    if (appEl) appEl.innerHTML = '<div class="loading">Could not start Stellate 88: ' + String(e && e.message || e).replace(/[<>&]/g, '') + '</div>';
  }
}

window.S88SplHome = { ui, render: scheduleRender }; // (for the console and the tests)
boot();
