// Drawing the page: SPL is run once a frame at most, and what it returns is mounted.

import { appEl, clamp, Doc, O, song, SPL, trackCol } from './base.js';
import { getTrackSoundState, presetCache, ui } from './state.js';
import { dispatchAction } from './actions.js';
import { saveUiStateSync } from './save.js';
import { paintFloppyPreview } from './share.js';
import { previewNote } from './transport.js';
import { dispatchQuiet } from './document.js';
import { hydrateNoteEditorStaff } from './notes.js';
import { applyPresetToTrack } from './sound.js';
import { buildHostContext, buildSongSnapshot } from './context.js';
import { mountNode } from './mount.js';
import { hydrateWorkbenchWidgets } from './workbench.js';
import { ensureVizLoaded, ensureVseStarted, stampClipartIcons } from './visuals.js';

let renderGen = 0;
let renderScheduled = false;

const phoneWidth=matchMedia('(max-width:720px)');
phoneWidth.addEventListener('change',()=>scheduleRender());

export function scheduleRender() {
  if (renderScheduled || ui.suppressRender) return;
  renderScheduled = true;
  Promise.resolve().then(() => {
    renderScheduled = false;
    renderNow();
  });
}

export async function renderNow() {
  if (!appEl || ui.suppressRender) return;
  if (!ui.ready || !song()) {
    appEl.innerHTML = '<div class="loading">Starting Stellate 88 (SPL)…</div>';
    return;
  }
  const myGen = ++renderGen;
  const s = song();
  if (s.sections.length > 0) ui.selected_sec = clamp(ui.selected_sec, 0, s.sections.length - 1);
  else ui.selected_sec = 0;

  const songSnap = buildSongSnapshot(s);
  const hostCtx = buildHostContext(s);
  hostCtx.phone=phoneWidth.matches && ui.look!=='pixel';

  let tree;
  try {
    tree = await SPL.renderHome(songSnap, ui, hostCtx);
  } catch (e) {
    console.error('SPL render_home error:', e);
    return;
  }
  if (myGen !== renderGen) return;

  // Capture scroll positions before mounting the fresh SPL tree
  const scrolls = {};
  for (const sel of ['.pocket-scenes','.pocket-list','.desk-bank','.desk-detail','.ds-console','.ds-edit-strip','.n9-editor', '.n9-tracks', '.n9-pads', '.arrange-wrap', '.ne-body', '.ne-adj-scroll', '.cof-table', '.cof-scales', '.se-body', '.tf-body', '.cmp-body', '.pro-grid-wrap']) {
    const node = appEl.querySelector(sel);
    if (node) scrolls[sel] = { l: node.scrollLeft, t: node.scrollTop };
  }
  const sigScrolls = {};
  appEl.querySelectorAll('.lane-body-sig[data-sig-track]').forEach(node => {
    sigScrolls[node.getAttribute('data-sig-track')] = node.scrollLeft;
  });

  const dom = mountNode(tree, false);
  appEl.innerHTML = '';
  if (dom) appEl.appendChild(dom);
  const hubTabs=appEl.querySelector('.hub-main-tabs');
  const activeTab=hubTabs?.querySelector('.active');
  if(activeTab && hubTabs.scrollWidth>hubTabs.clientWidth){
    hubTabs.scrollLeft=activeTab.getBoundingClientRect().left-hubTabs.getBoundingClientRect().left
      -(hubTabs.clientWidth-activeTab.offsetWidth)/2;
  }
  appEl.querySelectorAll('[data-art-track]').forEach(root => {
    const ti = Number(root.dataset.artTrack);
    window.S88Studio.articulations(root, s.tracks[ti], (pi, lanes, label) => {
      Doc.dispatch([O.set(['tracks', ti, 'patterns', pi, 'lanes'], lanes)], {label});
      scheduleRender();
    });
  });
  const desk=appEl.querySelector('.mix-desk');
  if(desk)window.S88Studio.console(desk,s,{
    active:ui.active_track,detail:ui.mix_detail,color:trackCol,
    select:(index,detail)=>{
      ui.active_track=index;
      ui.mix_detail=detail;
      saveUiStateSync();scheduleRender();
    },
    control:(act,value,quiet=false)=>dispatchAction({...act,quiet},null,{value})
  });
  const editor = appEl.querySelector('.n9-editor');
  if (editor) {
    const ti = clamp(ui.active_track || 0, 0, s.tracks.length - 1);
    const state = getTrackSoundState(ti);
    const tr = s.tracks[ti];
    const pad = tr.mode === 3 ? state.pad : 0;
    const base = tr.mode === 3 ? ['tracks', ti, 'kit', pad] : ['tracks', ti, 'patch'];
    window.S88Neural9.mount(editor, {
      song: s, ti, state, pad, trackCol, presets: presetCache,
      select: i => { ui.active_track = i; saveUiStateSync(); scheduleRender(); },
      audition: () => previewNote(ti, tr.mode === 3 ? pad : 60, 680),
      preset: p => applyPresetToTrack(ti, p),
      action: (name, value, opts) => dispatchAction({ do: name, track: ti, pad, op: state.op, ...opts }, null, { value: String(value) }),
      refresh: scheduleRender,
      edit: (fields, label, quiet) => {
        const ops = fields.map(([key, value]) => O.set(base.concat(key), value));
        const opts = {label, merge: ['n9', ti, pad, state.op, label].join(':')};
        if (quiet) dispatchQuiet(ops, opts);
        else { Doc.dispatch(ops, opts); scheduleRender(); }
      },
    });
  }

  if(hostCtx.phone)window.S88Studio.phone(appEl,ui,s.tracks,trackCol,scheduleRender);
  for (const [sel, pos] of Object.entries(scrolls)) {
    const node = appEl.querySelector(sel);
    if (node) { node.scrollLeft = pos.l; node.scrollTop = pos.t; }
  }
  for (const [tk, sl] of Object.entries(sigScrolls)) {
    const node = appEl.querySelector('.lane-body-sig[data-sig-track="' + tk + '"]');
    if (node) node.scrollLeft = sl;
  }

  // Keep Note Editor piano roll and per-note adjustment lane horizontally scroll-synced
  const neBody = appEl.querySelector('.ne-body');
  const drumGrid = neBody?.querySelector('.ne-grid:has(.ne-row.drum)');
  if(drumGrid && ui.look==='studio'){
    for(const box of drumGrid.querySelectorAll('.ne-sub-box')){
      box.style.top='calc(24px + '+Number(box.dataset.startRow)+' * var(--drum-height))';
      box.style.height='calc('+Number(box.dataset.rowCount)+' * var(--drum-height))';
    }
  }
  const neAdjScroll = appEl.querySelector('.ne-adj-scroll');
  if (neBody && neAdjScroll) {
    let syncing = false;
    neBody.addEventListener('scroll', () => {
      if (syncing) return;
      syncing = true;
      neAdjScroll.scrollLeft = neBody.scrollLeft;
      syncing = false;
    }, { passive: true });
    neAdjScroll.addEventListener('scroll', () => {
      if (syncing) return;
      syncing = true;
      neBody.scrollLeft = neAdjScroll.scrollLeft;
      syncing = false;
    }, { passive: true });
  }
  // Auto-scroll Note Editor vertically to center the pattern's notes (or C4) when freshly opened
  if (neBody && ui.editor && ui.editor.just_opened) {
    ui.editor.just_opened = false;
    const sCur = song();
    const trCur = sCur && sCur.tracks && sCur.tracks[ui.editor.track];
    if (trCur && trCur.mode !== 3) {
      const patCur = ui.editor.pat >= 0 && trCur.patterns && trCur.patterns[ui.editor.pat];
      let targetMidi = 60;
      if (patCur && Array.isArray(patCur.notes) && patCur.notes.length) {
        const pitches = patCur.notes.map(n => n.n | 0).sort((a, b) => a - b);
        targetMidi = pitches[Math.floor(pitches.length / 2)];
      }
      const rowY = 24 + (84 - clamp(targetMidi, 36, 84)) * 22;
      neBody.scrollTop = Math.max(0, Math.round(rowY - neBody.clientHeight * 0.45));
    }
  }
  // Stamp 16x16 authentic Stellate 88 pixel-art clipart icons onto track headers
  stampClipartIcons();
  hydrateNoteEditorStaff();
  hydrateWorkbenchWidgets();
  if (ui.viz_open) {
    ensureVizLoaded();
    ensureVseStarted();
  }
  if (ui.floppy_open) {
    paintFloppyPreview();
  }
}
