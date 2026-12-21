// Play, stop, loops, and hearing one note or chord.

import { clamp, Doc, H, isPlaying, M, O, showToast, song } from './base.js';
import { chordLoop, live, statusClock, ui } from './state.js';
import { on } from './actions.js';
import { dispatchQuiet } from './document.js';
import { scheduleRender } from './render.js';

let previewChordRelease = null;

export function stopPlayback() {
  if (isPlaying() && M.stop) M.stop();
}

export function togglePlay() {
  const s = song();
  if (!s) return;
  if (isPlaying()) {
    if (M.stop) M.stop();
  } else {
    if (M.start) M.start();
    if (M.flush) M.flush();
    if (M.transport) M.transport.mode = (s.sections && s.sections.length) ? 'SONG' : 'PATTERN';
    if (M.play) M.play();
  }
  scheduleRender();
}

export function playFromBar(bar) {
  try {
    if (M.start) M.start();
    if (M.flush) M.flush();
    if (M.transport) M.transport.mode = 'SONG';
    if (M.locate) M.locate({ bar: Math.max(0, bar || 0) });
    if (!isPlaying() && M.play) M.play();
  } catch (e) {}
}

function locateBar(bar) {
  try {
    if (M.start) M.start();
    if (M.flush) M.flush();
    if (M.transport) M.transport.mode = 'SONG';
    if (M.locate) M.locate({ bar: Math.max(0, Math.floor(bar || 0)) });
  } catch (e) {}
}

export function startLoopRange(spec) {
  const s = song();
  if (!s) return;
  const startBar = Math.max(0, Math.floor(Number(spec.start_bar) || 0));
  const endBar = Math.max(startBar + 1, Math.ceil(Number(spec.end_bar) || (startBar + 1)));
  if (ui.loop && ui.loop.start_bar === startBar && ui.loop.end_bar === endBar) {
    clearLoop();
    try {
      if (!isPlaying()) {
        if (M.start) M.start();
        if (M.transport) M.transport.mode = 'SONG';
        if (M.play) M.play();
      }
    } catch (e) {}
    showToast('Loop off — continuing song');
    return;
  }
  ui.loop = {
    kind: spec.kind || 'bar',
    start_bar: startBar,
    end_bar: endBar,
    label: String(spec.label || ('Bar ' + (startBar + 1))),
    sec: spec.sec != null ? spec.sec : -1,
    bar: spec.bar != null ? spec.bar : startBar,
    chord: spec.chord != null ? spec.chord : -1,
  };
  live.loopArmedForWrap = false;
  live.prevLoopBar = -1;
  statusClock.valid = false;
  try {
    if (M.start) M.start();
    if (M.flush) M.flush();
    // Restart cleanly from Beat 1 of the requested bar/scene/chord immediately
    if (isPlaying() && M.stop) M.stop();
    if (M.transport) M.transport.mode = 'SONG';
    if (M.locate) M.locate({ bar: startBar });
    if (M.play) M.play();
  } catch (e) {}
  scheduleRender();
}

export function clearLoop() {
  if (!ui.loop) return;
  const wasArmed = live.loopArmedForWrap;
  const endBar = ui.loop.end_bar;
  ui.loop = null;
  live.loopArmedForWrap = false;
  live.prevLoopBar = -1;
  if (wasArmed && isPlaying() && M.locate) {
    try {
      const tb = totalSongBars(song());
      const nextBar = tb > 0 ? (Math.floor(endBar) % tb) : Math.floor(endBar);
      M.locate({ bar: nextBar });
    } catch (e) {}
  }
  scheduleRender();
}

export function totalSongBars(s) {
  return Math.max(8, (s && s.sections || []).reduce((a, sec) => a + (sec.bars || 4) * (sec.repeat || 1), 0));
}

function previewTrackIndex(s) {
  const poly = s.tracks.findIndex(t => t && t.mode === 0 && !t.mute);
  if (poly >= 0) return poly;
  const pitched = s.tracks.findIndex(t => t && t.mode !== 3 && t.mode !== 4 && !t.mute);
  if (pitched >= 0) return pitched;
  return Math.max(0, s.tracks.findIndex(t => t && t.mode !== 3 && t.mode !== 4));
}

export function previewNote(track, midi, ms = 260) {
  try {
    if (M.start) M.start();
    const sNow = song();
    const zones = sNow && Array.isArray(sNow.zones) && sNow.zones.length ? sNow.zones : null;
    const targets = zones
      ? zones.filter(z => midi >= (z.lo || 0) && midi <= (z.hi == null ? 127 : z.hi)).map(z => z.track)
      : [track];
    const finalTargets = targets.length ? Array.from(new Set(targets)) : [track];
    if (M.noteOn) finalTargets.forEach(t => M.noteOn(t, midi, 104));
    setTimeout(() => { try { if (M.noteOff) finalTargets.forEach(t => M.noteOff(t, midi)); } catch (e) {} }, ms);
  } catch (e) {}
}

export function previewChord(ch) {
  const s = song();
  if (!s) return;
  const track = previewTrackIndex(s);
  const notes = H && H.spell ? H.spell(ch, s, 60) : [60, 64, 67];
  try {
    if (previewChordRelease) previewChordRelease();
    if (M.start) M.start();
    if (M.noteOn) notes.forEach(n => M.noteOn(track, n, 92));
    const timer = setTimeout(() => {
      try { if (M.noteOff) notes.forEach(n => M.noteOff(track, n)); } catch (e) {}
      if (previewChordRelease === release) previewChordRelease = null;
    }, 520);
    const release = () => {
      clearTimeout(timer);
      try { if (M.noteOff) notes.forEach(n => M.noteOff(track, n)); } catch (e) {}
    };
    previewChordRelease = release;
  } catch (e) {}
}

export function stopChordLoop(rerender = true) {
  chordLoop.on = false;
  chordLoop.progIdx = -1;
  chordLoop.chordIdx = -1;
  if (chordLoop.timer) { clearTimeout(chordLoop.timer); chordLoop.timer = null; }
  if (chordLoop.activeNotes) {
    try {
      const { track, notes } = chordLoop.activeNotes;
      if (M.noteOff) notes.forEach(n => M.noteOff(track, n));
    } catch (e) {}
    chordLoop.activeNotes = null;
  }
  if (rerender) scheduleRender();
}

function stepChordLoop() {
  if (!chordLoop.on) return;
  const s = song();
  const pr = s && s.progs && s.progs[chordLoop.progIdx];
  if (!pr || !pr.chords || !pr.chords.length) { stopChordLoop(true); return; }
  if (chordLoop.activeNotes) {
    try {
      const { track, notes } = chordLoop.activeNotes;
      if (M.noteOff) notes.forEach(n => M.noteOff(track, n));
    } catch (e) {}
    chordLoop.activeNotes = null;
  }
  chordLoop.chordIdx = (chordLoop.chordIdx + 1) % pr.chords.length;
  const ch = pr.chords[chordLoop.chordIdx];
  const track = previewTrackIndex(s);
  const notes = H && H.spell ? H.spell(ch, s, 60) : [60, 64, 67];
  try {
    if (M.start) M.start();
    if (M.noteOn) notes.forEach(n => M.noteOn(track, n, 92));
    chordLoop.activeNotes = { track, notes };
  } catch (e) {}
  scheduleRender();
  const bpm = Math.max(40, Math.min(240, s.bpm || 120));
  const ms = Math.max(180, (ch.beats || 4) * (60000 / bpm));
  chordLoop.timer = setTimeout(stepChordLoop, ms);
}

export function toggleChordLoop(progIdx) {
  if (chordLoop.on && chordLoop.progIdx === progIdx) { stopChordLoop(true); return; }
  stopChordLoop(false);
  if (isPlaying() && M.stop) M.stop();
  const pr = song().progs[progIdx];
  if (!pr || !pr.chords.length) return;
  chordLoop.on = true;
  chordLoop.progIdx = progIdx;
  chordLoop.chordIdx = -1;
  stepChordLoop();
}

on({
  // Double-click Looping (Bar, Scene, Chord)
  loop_bar({ act }) {
    const b = Math.max(0, Math.floor(act.bar || 0));
    startLoopRange({ kind: 'bar', bar: b, start_bar: b, end_bar: b + 1, label: 'Bar ' + (b + 1) });
  },

  loop_scene({ act }) {
    const sb = Math.max(0, Number(act.start_bar) || 0);
    const bars = Math.max(1, Number(act.bars) || 4);
    startLoopRange({ kind: 'scene', sec: act.sec, start_bar: sb, end_bar: sb + bars, label: act.label || ('Scene ' + ((act.sec || 0) + 1)) });
  },

  loop_chord({ act }) {
    if (live.cofClickTimer) { clearTimeout(live.cofClickTimer); live.cofClickTimer = null; }
    ui.chord_pop = null;
    const b0 = Math.max(0, Number(act.start_bar) || 0);
    const b1 = Math.max(b0 + 0.25, Number(act.end_bar) || (b0 + 1));
    startLoopRange({ kind: 'chord', sec: act.sec, chord: act.chord, start_bar: b0, end_bar: b1, label: 'Chord ' + (act.label || 'I') });
  },

  clear_loop() { clearLoop(); },
  toggle_play() { togglePlay(); },

  set_tempo({ act, el }) {
    const ops=[O.set(['bpm'],clamp(Math.round(Number(el.value)),20,300))];
    const edit={label:'TEMPO',merge:'transport:bpm'};
    if(act.quiet)dispatchQuiet(ops,edit);
    else Doc.dispatch(ops,edit);
  },

  set_master_vol({ act, el }) {
    const v = clamp(Math.round(Number(el.value)), 0, 100);
    document.querySelectorAll('.master-vol-isl').forEach(node => {
      node.setAttribute('aria-valuenow', String(v));
      const fillEl = node.querySelector('.isl-fill');
      if (fillEl) fillEl.style.width = v + '%';
      const barFill = node.querySelector('.isl-bar-fill');
      if (barFill) barFill.style.width = v + '%';
      if (node.classList.contains('dragging')) {
        const txtEl = node.querySelector('.isl-txt');
        if (txtEl) txtEl.textContent = v + '%';
      }
    });
    const ops = [O.set(['master'], v)];
    if (act.quiet) dispatchQuiet(ops, { label: 'MASTER VOLUME', merge: 'master:vol' });
    else Doc.dispatch(ops, { label: 'MASTER VOLUME', merge: 'master:vol' });
  },

  locate_bar({ act }) { locateBar(act.bar); },
  preview_note({ act }) { previewNote(act.track, act.pitch, act.ms || 260); },

  kbd_note_down({ act, el }) {
    if (act.track == null || act.pitch == null) return;
    const track = act.track;
    const pitch = act.pitch;
    try {
      if (M.noteOn) M.noteOn(track, pitch, 104);
    } catch (e) {}
    if (el && el.classList) el.classList.add('held');
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      window.removeEventListener('mouseup', release);
      window.removeEventListener('touchend', release);
      window.removeEventListener('touchcancel', release);
      if (el && el.removeEventListener) el.removeEventListener('mouseleave', release);
      if (el && el.classList) el.classList.remove('held');
      try { if (M.noteOff) M.noteOff(track, pitch); } catch (e) {}
    };
    window.addEventListener('mouseup', release);
    window.addEventListener('touchend', release);
    window.addEventListener('touchcancel', release);
    if (el && el.addEventListener) el.addEventListener('mouseleave', release);
  },
});
