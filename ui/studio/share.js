// A song in and out: the floppy disk picture, a link, a JSON file.

import { clamp, Doc, M, O, showToast, song } from './base.js';
import { ui, voxLyricDrafts } from './state.js';
import { on } from './actions.js';
import { flushDraftSync } from './save.js';
import { stopPlayback } from './transport.js';
import { scheduleRender } from './render.js';

const floppyCache = { key: '', canvas: null, meta: null, busy: false };

async function ensureFloppyCanvas() {
  const FL = window.S88Floppy;
  const cur = song();
  if (!FL || !cur) throw new Error('S88Floppy not loaded');
  const key = JSON.stringify([ui.floppy_density || 'AUTO', cur.name, cur.bpm, cur.key, cur.scale, cur.tracks.length, cur.sections.length, cur.tracks.map(t => (t.patterns || []).length + ':' + (t.patterns || []).reduce((a, p) => a + ((p && p.notes && p.notes.length) || 0), 0)).join(',')]);
  if (floppyCache.canvas && floppyCache.key === key) {
    return { canvas: floppyCache.canvas, meta: floppyCache.meta };
  }
  const res = await FL.encodeFloppyCanvas(cur, { density: ui.floppy_density || 'AUTO' });
  floppyCache.key = key;
  floppyCache.canvas = res.canvas;
  floppyCache.meta = res.meta;
  ui.floppy_meta = res.meta;
  ui.floppy_err = '';
  return res;
}

export async function paintFloppyPreview() {
  const cvs = document.getElementById('floppy-preview-cvs');
  if (!cvs || floppyCache.busy) return;
  floppyCache.busy = true;
  try {
    const res = await ensureFloppyCanvas();
    const target = document.getElementById('floppy-preview-cvs');
    if (target && res && res.canvas) {
      const ctx = target.getContext('2d');
      ctx.clearRect(0, 0, target.width, target.height);
      ctx.drawImage(res.canvas, 0, 0, target.width, target.height);
    }
    const statEl = document.querySelector('.floppy-stat');
    if (statEl && res && res.meta) {
      statEl.className = 'floppy-stat';
      statEl.textContent = `${res.meta.rawBytes} B song (from ${res.meta.jsonBytes} B JSON) · ${res.meta.cellPx}×${res.meta.cellPx} ${res.meta.mode} · RS ${res.meta.fecPct}% (${res.meta.blocks} blk) · ${res.meta.fillPct}% full`;
    }
  } catch (e) {
    ui.floppy_err = String(e && e.message || e);
    ui.floppy_meta = null;
    const statEl = document.querySelector('.floppy-stat');
    if (statEl) { statEl.className = 'floppy-stat err'; statEl.textContent = 'Error: ' + ui.floppy_err; }
  } finally {
    floppyCache.busy = false;
  }
}

export async function importFloppyImageFile(file) {
  const FL = window.S88Floppy;
  if (!FL || !file) return;
  try {
    showToast('Scanning optical floppy image…');
    const res = await FL.decodeFloppyBlob(file);
    if (!res || !res.ok || !res.song) {
      showToast('Floppy decode failed: ' + (res && res.error || 'Unknown error'));
      return;
    }
    const clean = (window.S88Schema && window.S88Schema.migrate) ? window.S88Schema.migrate(res.song) : res.song;
    stopPlayback();
    for (const k of Object.keys(voxLyricDrafts)) delete voxLyricDrafts[k];
    Doc.load(clean, { undoable: true, label: 'LOAD FLOPPY SONG' });
    flushDraftSync();
    ui.floppy_open = false;
    const ec = res.correctedErrors > 0 ? ` · ${res.correctedErrors} RS errors corrected` : ' · 0 errors';
    showToast(`Loaded "${clean.name || clean.title || 'UNTITLED'}" from floppy (${res.meta.mode} ${res.meta.cellPx}px${ec})`);
    scheduleRender();
  } catch (e) {
    showToast('Floppy import error: ' + (e && e.message || e));
  }
}

export async function tryImportFromHash(hash) {
  const NP = window.S88N9Pack;
  const h = String(hash || '');
  if (!NP || (!h.startsWith('#s=') && !h.startsWith('#p='))) return false;
  try {
    if (h.startsWith('#s=')) {
      const loaded = await NP.decodeSongHash(h);
      if (!loaded || !Array.isArray(loaded.tracks)) {
        showToast('Invalid shared song URL');
        return false;
      }
      if (typeof Doc.load === 'function') Doc.load(loaded);
      else if (M.setSong) M.setSong(loaded);
      if (M.flush) M.flush();
      showToast(`Loaded shared song "${loaded.name || 'UNTITLED'}"`);
      scheduleRender();
      return true;
    }
    if (h.startsWith('#p=')) {
      const pr = NP.decodePresetHash(h);
      if (!pr || !pr.patch) {
        showToast('Invalid N9P1 preset URL');
        return false;
      }
      const ti = clamp(ui.active_track || 0, 0, Math.max(0, ((song() && song().tracks) || []).length - 1));
      const ops = [
        O.set(['tracks', ti, 'patch'], pr.patch),
        O.set(['tracks', ti, 'vecOn'], pr.vecOn ? 1 : 0),
        O.set(['tracks', ti, 'vecX'], pr.vecX),
        O.set(['tracks', ti, 'vecY'], pr.vecY),
        O.set(['tracks', ti, 'vecOrbit'], pr.vecOrbit),
      ];
      Doc.dispatch(ops, { label: 'LOAD N9P1 PRESET ' + pr.name });
      showToast(`Imported N9P1 "${pr.name}" (${pr.byteLen} B) → Track ${ti + 1}`);
      scheduleRender();
      return true;
    }
  } catch (e) {
    showToast('Could not decode shared URL');
  }
  return false;
}

on({
  open_floppy() {
    ui.floppy_open = true;
    ui.floppy_err = '';
    ui.patchbay_open = false;
    ui.cpu_open = false;
    scheduleRender();
  },

  close_floppy() {
    ui.floppy_open = false;
    scheduleRender();
  },

  floppy_set_density({ el }) {
    ui.floppy_density = String(el.value || 'AUTO');
    ui.floppy_err = '';
    floppyCache.key = '';
    scheduleRender();
  },

  floppy_download() {
    ensureFloppyCanvas().then(res => {
      if (!res || !res.canvas) return;
      const cur = song();
      const slug = String((cur && (cur.name || cur.title)) || 'stellate-song').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'stellate-song';
      res.canvas.toBlob(blob => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = slug + '.floppy.png';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast(`Saved ${slug}.floppy.png (${res.meta.rawBytes} B · ${res.meta.cellPx}×${res.meta.cellPx} ${res.meta.mode})`);
      }, 'image/png');
    }).catch(err => showToast('Floppy export failed: ' + (err && err.message || err)));
  },

  floppy_copy_img() {
    ensureFloppyCanvas().then(res => {
      if (!res || !res.canvas) return;
      res.canvas.toBlob(async blob => {
        if (!blob) return;
        if (navigator.clipboard && window.ClipboardItem) {
          try {
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
            showToast(`Copied floppy PNG (${res.meta.rawBytes} B) to clipboard`);
            return;
          } catch (e) {}
        }
        showToast('Clipboard image copy unavailable — use Download PNG');
      }, 'image/png');
    }).catch(err => showToast('Copy failed: ' + (err && err.message || err)));
  },

  floppy_pick_file() {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/png,image/jpeg,image/webp,image/*';
    inp.onchange = async () => {
      const file = inp.files && inp.files[0];
      if (file) await importFloppyImageFile(file);
    };
    inp.click();
  },

  share_song_url() {
    const cur = song();
    const NP = window.S88N9Pack;
    if (!cur || !NP) return;
    NP.encodeSongUrl(cur).then(res => {
      try { history.replaceState(null, '', res.hash); } catch (e) {}
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(res.url).catch(() => {});
      }
      const pct = Math.round((1 - res.packedBytes / Math.max(1, res.rawBytes)) * 100);
      showToast(`Copied Song URL · ${res.chars} chars (${res.packedBytes} B, ${pct}% smaller)`);
    }).catch(err => showToast('Share URL failed: ' + (err && err.message || err)));
  },

  snd_n9_copy_preset_url({ act, s }) {
    const trS = s.tracks && s.tracks[act.track];
    const NP = window.S88N9Pack;
    if (!trS || !NP) return;
    const res = NP.encodePresetUrl(trS);
    try { history.replaceState(null, '', res.hash); } catch (e) {}
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(res.url).catch(() => {});
    }
    showToast(`Copied N9P1 Preset URL · ${res.bytes} B (${res.chars} chars)`);
  },

  export_song_json() {
    const cur = song();
    if (!cur) return;
    const slug = String(cur.name || 'stellate-song').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'stellate-song';
    const blob = new Blob([JSON.stringify(cur, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = slug + '.s88.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  import_song_json() {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.json,.s88,.s88.json,application/json';
    inp.onchange = async () => {
      const file = inp.files && inp.files[0];
      if (!file) return;
      try {
        const txt = await file.text();
        const parsed = JSON.parse(txt);
        if (!parsed || !Array.isArray(parsed.tracks) || !parsed.tracks.length) return;
        const clean = (window.S88Schema && window.S88Schema.migrate) ? window.S88Schema.migrate(parsed) : parsed;
        stopPlayback();
        for (const k of Object.keys(voxLyricDrafts)) delete voxLyricDrafts[k];
        Doc.load(clean, { undoable: true, label: 'LOAD SONG' });
        flushDraftSync();
        scheduleRender();
      } catch (e) { console.error('Load song failed:', e); }
    };
    inp.click();
  },
});
