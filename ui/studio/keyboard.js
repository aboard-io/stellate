// Keys: play, undo, notes.

import { clone, Doc, E, mod, song } from './base.js';
import { ui } from './state.js';
import { dispatchAction } from './actions.js';
import { saveUiStateSync } from './save.js';
import { clearLoop, stopChordLoop, togglePlay } from './transport.js';
import { removeScene } from './scenes.js';
import { loadPresetsFor } from './sound.js';
import { closeGuide, resumeGuideFromSubEditor } from './guide.js';
import { closePro, resumeProFromCof } from './pro.js';
import { activePicker, closeStellatePicker } from './picker.js';
import { scheduleRender } from './render.js';

// the panels Escape closes, whatever has the focus
const PANELS = [['patchbay_open', 'close_patchbay'], ['hub_open', 'close_hub'], ['perf_open', 'close_perform'], ['wb_open', 'close_workbench']];

window.addEventListener('keydown', e => {
  if (e.target.closest?.('.studio-dialog')) return;
  const panel = PANELS.find(([flag]) => ui[flag]);
  if (panel && e.key === 'Escape' && !activePicker) {
    e.preventDefault();
    dispatchAction({ do: panel[1] });
    return;
  }
  if (ui.hub_open) return;
  const tag = e.target && e.target.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
  if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
  else if (ui.editor && !activePicker) {
    const kl = e.key.toLowerCase();
    const modK = e.metaKey || e.ctrlKey;
    if (modK && kl === 'z') {
      e.preventDefault();
      if (e.shiftKey) { if (Doc.canRedo && Doc.canRedo()) { Doc.redo(); scheduleRender(); } }
      else { if (Doc.canUndo && Doc.canUndo()) { Doc.undo(); scheduleRender(); } }
    } else if (modK && kl === 'a' && ui.editor.pat >= 0) {
      e.preventDefault();
      const pat = song().tracks[ui.editor.track].patterns[ui.editor.pat];
      ui.editor.sel = pat && pat.notes ? pat.notes.map((_, i) => i) : [];
      scheduleRender();
    } else if (modK && kl === 'c' && ui.editor.pat >= 0) {
      const pat = song().tracks[ui.editor.track].patterns[ui.editor.pat];
      const sel = (ui.editor.sel || []).filter(i => pat && pat.notes[i]);
      if (sel.length) {
        e.preventDefault();
        ui.editor.clip = sel.map(i => clone(pat.notes[i]));
      }
    } else if (modK && kl === 'v' && ui.editor.pat >= 0 && Array.isArray(ui.editor.clip) && ui.editor.clip.length) {
      e.preventDefault();
      const pat = song().tracks[ui.editor.track].patterns[ui.editor.pat];
      const steps = Math.max(16, pat.len || 16);
      const baseLen = pat.notes.length;
      const copies = ui.editor.clip.map(nt => Object.assign(clone(nt), { s: mod((nt.s | 0) + 1, steps) }));
      if (Doc.dispatch(E.addNotes(song(), ui.editor.track, ui.editor.pat, copies), { label: 'PASTE NOTES' })) {
        ui.editor.sel = copies.map((_, k) => baseLen + k);
        scheduleRender();
      }
    } else if (modK && kl === 'd') {
      e.preventDefault();
      dispatchAction({ do: 'ne_dup_notes' }, e, document.body);
    } else if (!modK && kl === 'd') {
      ui.editor.tool = 'draw'; scheduleRender();
    } else if (!modK && kl === 's') {
      ui.editor.tool = 'select'; scheduleRender();
    } else if (!modK && kl === 'b') {
      ui.editor.tool = 'sub'; scheduleRender();
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      dispatchAction({ do: 'ne_del_selected' }, e, document.body);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      dispatchAction({ do: 'ne_transpose', semi: e.shiftKey ? 12 : 1 }, e, document.body);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      dispatchAction({ do: 'ne_transpose', semi: e.shiftKey ? -12 : -1 }, e, document.body);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      dispatchAction({ do: 'ne_nudge', delta: -1 }, e, document.body);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      dispatchAction({ do: 'ne_nudge', delta: 1 }, e, document.body);
    } else if (e.key === 'Escape') {
      if (ui.editor.sel && ui.editor.sel.length) { ui.editor.sel = []; scheduleRender(); }
      else { ui.editor = null; if (ui.guide && ui.guide.suspended) resumeGuideFromSubEditor(); else scheduleRender(); }
    }
  }
  else if (!ui.editor && !ui.cell_pop && !ui.chord_pop && !ui.tf && !ui.guide && !ui.pro && !ui.cpu_open && (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4' || e.key === '5')) {
    const nextTab = e.key === '1' ? 'arrange' : (e.key === '2' ? 'lanes' : (e.key === '3' ? 'ops' : (e.key === '4' ? 'sound' : 'mix')));
    ui.tab = nextTab;
    ui.row_views = {};
    if (nextTab === 'sound') { loadPresetsFor(false); loadPresetsFor(true); }
    saveUiStateSync();
    scheduleRender();
  }
  else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    if (e.shiftKey) { if (Doc.canRedo && Doc.canRedo()) { Doc.redo(); scheduleRender(); } }
    else { if (Doc.canUndo && Doc.canUndo()) { Doc.undo(); scheduleRender(); } }
  } else if ((e.key === 'Delete' || e.key === 'Backspace') && !ui.editor && !ui.cell_pop && !ui.chord_pop && !ui.tf && !ui.guide && !ui.pro && !ui.cpu_open) {
    if (song() && song().sections && song().sections.length) { e.preventDefault(); removeScene(ui.selected_sec); }
  } else if (e.key === 'Escape') {
    if (activePicker) { closeStellatePicker(); return; }
    if (ui.cpu_open) { ui.cpu_open = false; scheduleRender(); }
    else if (ui.floppy_open) { ui.floppy_open = false; scheduleRender(); }
    else if (ui.trans_pop) { ui.trans_pop = null; scheduleRender(); }
    else if (ui.tf) { ui.tf = null; scheduleRender(); }
    else if (ui.cell_pop) { ui.cell_pop = null; scheduleRender(); }
    else if (ui.chord_pop) { stopChordLoop(false); ui.chord_pop = null; ui.home_drag = null; if (ui.guide && ui.guide.suspended) resumeGuideFromSubEditor(); else if (ui.pro && ui.pro.suspended) resumeProFromCof(); else scheduleRender(); }
    else if (ui.editor) { ui.editor = null; if (ui.guide && ui.guide.suspended) resumeGuideFromSubEditor(); else scheduleRender(); }
    else if (ui.guide) { closeGuide(false); }
    else if (ui.pro) { closePro(false); }
    else if (ui.loop) { clearLoop(); }
  }
});
