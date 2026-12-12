// STELLATE 88 core: ARRANGE, the sections and scenes (docs/STELLATE88.md 11) (spec 48): the page's logic and commands, no drawing. Moved from os/hires/pages/v-arrange.js, which draws them.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const D = window.S88D;
const U = window.S88State.U;
const C = window.S88C;
const O = window.S88Ops;
const E = window.S88Edits;
const X = window.S88Transport;
const clamp = Host.clamp;
const A = window.S88App;
/** @type {[string, string, string][]} */
const VIEWS = [['ARRANGE', 'pSong', 'The song: scenes, sections and the patterns each track plays'], ['PERFORM', 'pPerform', 'Play the song live: launch scenes, move each track\'s bars']];
const SIDE = 152;
 // the panel on the right (RECORD, SMOOTH, the master, the TRANSITION)
const BW = [8, 16, 32];
const view = { gw: 600, total: 64 };
 // the timeline's width and length, from the last frame (the scroll commands keep to them)
const maxScroll = () => Math.max(0, view.total - view.gw / BW[U.arrange.zoom]);
const scrollTo = (/** @type {number} */ b) => { U.arrange.scroll = clamp(b, 0, maxScroll()); };
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const secArgs = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => c.s.sections.length ? { k: rnd(r, c.s.sections.length) } : null;
const hasSec = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !!c.s.sections[a.k];
const sceneName = (/** @type {Song} */ s, /** @type {number} */ k) => (E.sceneOf(s, k) || {}).name || '?';
const soundName = (/** @type {Song} */ s, /** @type {number} */ t, /** @type {number} */ v) => { const tr = s.tracks[t] || {}; return v > 0 ? ((tr.sounds || [])[v - 1] || {}).name || 'SOUND ' + (v + 1) : (tr.patch && tr.patch.name) || tr.name || 'ITS OWN SOUND'; };
C.need('arrange.section', hasSec, 'a section of the song (k)');
// each TRANSITION mode's picture (PERFORM's pads draw the same)
/** @type {Record<string, string>} */
const TX_ICON = { STUTTER: 'stutter', SLOWDOWN: 'smooth', 'SPEED UP': 'jump', 'HALF TIME': 'down', 'DOUBLE TIME': 'up', REVERSE: 'left', SHUFFLE: 'random', SCRATCH: 'slide', GATE: 'steps', BUILD: 'stairs', 'ECHO OUT': 'loop', 'FILTER DROP': 'fold', PICKUP: 'loop', AUTO: 'dice', CHOPPER: 'steps', SPLICER: 'random' };
A.txIcon = (/** @type {string} */ m) => TX_ICON[m] || 'right';
C.defs('arrange', [
  // the transition track (Paul, 2026-12-12: "I think you should have a transition track where transitions can be added
  // to arrangements"): a section's TRANSITION, the DSP-88's, run over its last bars into the next as the song plays
  { id: 'section.transition', args: { k: 'int', mode: 'str' }, requires: ['arrange.section'], label: (c, a) => a.mode ? String(a.mode) : 'NO TRANSITION', icon: (c, a) => a.mode ? TX_ICON[String(a.mode)] || 'right' : 'del',
    when: (c, a) => hasSec(c, a) && (!a.mode || (M.REMIX_MODES || []).includes(String(a.mode))),
    tip: (c, a) => a.mode ? 'Into the next section by ' + String(a.mode) + ', over the last bars of ' + sceneName(c.s, a.k) : 'No transition at the end of ' + sceneName(c.s, a.k),
    gen: (c, r) => c.s.sections.length ? { k: rnd(r, c.s.sections.length), mode: r() < 0.2 ? '' : M.REMIX_MODES[rnd(r, M.REMIX_MODES.length)] } : null,
    run: (c, a) => { const was = c.s.sections[a.k].transition; return [O.set(['sections', a.k, 'transition'], a.mode ? Object.assign({ length: '1 BAR', mix: 100, seed: 1 + (a.k | 0) }, was || {}, { mode: String(a.mode) }) : null)]; } },
  // a transition for every section that leads somewhere, by the names of the scenes (a song the band wrote has none):
  // a BUILD into a chorus, a peak or a drop; a FILTER DROP into a bridge or a breakdown; a STUTTER into a solo; the
  // last section slowing to a stop. One undo step; a section that has one keeps it
  { id: 'section.autoTx', args: {}, label: 'SUGGEST TRANSITIONS', icon: 'plus', when: c => c.s.sections.length > 1, whyNot: 'A song of two sections or more',
    tip: 'A transition into each chorus, bridge, solo and the end, by the sections\' names', gen: () => ({}),
    run: c => { const S = c.s.sections, nm = (/** @type {number} */ k) => String(sceneName(c.s, k)).toUpperCase(), ops = [];
      for (let k = 0; k < S.length; ++k) { if (S[k].transition) continue;
        const next = k + 1 < S.length ? nm(k + 1) : '', here = nm(k), same = next.split(/[ /]/)[0] === here.split(/[ /]/)[0];
        let mode = '', length = '1 BAR';
        if (k === S.length - 1) { mode = 'SLOWDOWN'; length = S[k].bars * (S[k].repeat || 1) >= 4 ? '2 BARS' : '1 BAR'; }
        else if (same) continue;
        else if (/^(CHORUS|PEAK|DROP|HOOK)/.test(next)) mode = 'BUILD';
        else if (/^(BRIDGE|BREAK|BREAKDOWN|MIDDLE)/.test(next)) mode = 'FILTER DROP';
        else if (/^SOLO/.test(next)) { mode = 'STUTTER'; length = '1/2 BAR'; }
        else if (/^(VERSE|OUTRO|OUT)/.test(next) && /^(CHORUS|PEAK|DROP)/.test(here)) { mode = 'ECHO OUT'; length = '1/2 BAR'; }
        if (mode) ops.push(O.set(['sections', k, 'transition'], { mode, length, mix: 100, seed: 1 + k }));
      }
      Host.say(ops.length ? 'Transitions into ' + ops.length + (ops.length === 1 ? ' section' : ' sections') : 'No section wanted one');
      return ops; } },
  { id: 'section.txLen', args: { k: 'int', value: 'int' }, requires: ['arrange.section'], label: (c, a) => a.value != null ? M.REMIX_LENGTHS[clamp(a.value | 0, 0, 5)] : 'TRANSITION LENGTH', noIcon: 'a length',
    when: (c, a) => hasSec(c, a) && !!c.s.sections[a.k].transition, whyNot: 'Give the section a transition first',
    tip: (c, a) => 'The transition over the last ' + (a.value != null ? M.REMIX_LENGTHS[clamp(a.value | 0, 0, 5)].toLowerCase() : 'bars') + ' of the section',
    gen: (c, r) => { const k = c.s.sections.findIndex(x => !!x.transition); return k >= 0 ? { k, value: rnd(r, 6) } : null; },
    run: (c, a) => [O.set(['sections', a.k, 'transition', 'length'], M.REMIX_LENGTHS[clamp(a.value | 0, 0, M.REMIX_LENGTHS.length - 1)])] },
  { id: 'arrange.view', args: { v: 'int' }, label: 'VIEW', noIcon: 'its label', short: (c, a) => (VIEWS[a.v] || VIEWS[0])[0], icon: (c, a) => (VIEWS[a.v] || VIEWS[0])[1], on: (c, a) => (U.arrange.view | 0) === a.v, tip: (c, a) => (VIEWS[a.v] || VIEWS[0])[2], gen: (c, r) => ({ v: rnd(r, 2) }), run: (c, a) => { U.arrange.view = a.v ? 1 : 0; } },
  { id: 'arrange.zoom', args: { d: 'int' }, whyNot: (c, a) => a.d > 0 ? 'Zoomed in all the way' : 'Zoomed out all the way', label: 'ZOOM', noIcon: 'its label is the zoom', short: (c, a) => a.d < 0 ? '−' : '+', tip: (c, a) => a.d < 0 ? 'Zoom out: more of the song' : 'Zoom in: wider bars', when: (c, a) => U.arrange.zoom + a.d >= 0 && U.arrange.zoom + a.d < BW.length,
    gen: (c, r) => ({ d: r() < 0.5 ? -1 : 1 }), run: (c, a) => { U.arrange.zoom = clamp(U.arrange.zoom + a.d, 0, BW.length - 1); scrollTo(U.arrange.scroll); } },
  { id: 'arrange.follow', args: {}, label: 'FOLLOW', icon: 'right', on: () => !!U.arrange.follow, tip: 'Follow the playhead', gen: () => ({}), run: () => { U.arrange.follow = U.arrange.follow ? 0 : 1; } },
  { id: 'section.select', args: { k: 'int' }, label: 'A SECTION', icon: 'scene', requires: ['arrange.section'], tip: (c, a) => { const g = E.isGhost(c.s, a.k); return sceneName(c.s, a.k) + (g ? ' (a ghost of an earlier section)' : ''); }, gen: secArgs, run: (c, a) => { U.arrange.at = a.k; } },
  { id: 'section.add', args: {}, label: 'ADD A SECTION', short: 'SECTION', icon: 'plus', tip: 'Add a scene of what the tracks play now, after the chosen section', when: c => E.sceneRoom(c.s) && c.s.sections.length < 512, whyNot: c => E.sceneRoom(c.s) ? '' : E.SCENES_FULL, gen: () => ({}),
    run: c => { const at = Math.min(c.s.sections.length, (U.arrange.at | 0) + 1), cap = E.captureScene(c.s, { color: 't' + (c.s.scenes.length % 8), at, bars: 4 }), id = /** @type {SpliceOp} */ (cap[0]).items[0].id; U.arrange.at = at; Host.say('Added ' + /** @type {SpliceOp} */ (cap[0]).items[0].name); return cap.concat(E.addSection(c.s, at, id, 4)); } },
  { id: 'section.ghost', args: { k: 'int' }, whyNot: 'The song holds 512 sections at most', label: 'DUPLICATE AS A GHOST', short: '', icon: 'dup', when: (c, a) => hasSec(c, a) && c.s.sections.length < 512, tip: 'Repeat this section as a ghost that changes with it', gen: secArgs, run: (c, a) => { U.arrange.at = a.k + 1; return E.ghostSection(c.s, a.k); } },
  { id: 'section.unlink', args: { k: 'int' }, label: 'UNLINK', short: 'UNLINK', icon: 'link', when: (c, a) => hasSec(c, a) && E.isGhost(c.s, a.k) && E.sceneRoom(c.s), whyNot: c => E.sceneRoom(c.s) ? '' : E.SCENES_FULL, tip: 'Make this ghost its own scene', gen: secArgs, run: (c, a) => E.unlinkSection(c.s, a.k) },
  { id: 'section.remove', args: { k: 'int' }, writes: ['sections'], label: 'REMOVE THE SECTION', icon: 'trash', requires: ['arrange.section'], tip: 'Remove the section from the song. Its scene stays', gen: secArgs, run: (c, a) => E.removeSection(c.s, a.k) },
  { id: 'section.move', args: { k: 'int', to: 'int' }, label: 'MOVE A SECTION', icon: 'hand', when: (c, a) => hasSec(c, a) && a.to >= 0 && a.to < c.s.sections.length && a.to !== a.k, tip: 'Move a section along the song', gen: (c, r) => c.s.sections.length > 1 ? { k: rnd(r, c.s.sections.length), to: rnd(r, c.s.sections.length) } : null, run: (c, a) => { U.arrange.at = a.to; return E.moveSection(c.s, a.k, a.to); } },
  { id: 'section.bars', args: { bars: 'int', k: 'int' }, label: 'STRETCH A SECTION', icon: 'right', when: (c, a) => hasSec(c, a) && a.bars >= 1, tip: 'Set how many bars a section plays', gen: (c, r) => { const x = secArgs(c, r); return x ? Object.assign(x, { bars: 1 + rnd(r, 16) }) : null; }, run: (c, a) => E.sectionBars(c.s, a.k, clamp(Math.round(a.bars), 1, 256)) },
  { id: 'section.launch', args: { k: 'int' }, label: 'PLAY FROM HERE', icon: 'play', requires: ['arrange.section'],
    tip: () => X.looping(A.chart()) ? 'Loop this scene from the next bar' : A.playing() ? 'Play the song from here at the next bar' : 'Play the song from here',
    gen: secArgs, run: (c, a) => { A.transport({ type: 'SECTION', k: a.k, i: E.sceneIndex(c.s, c.s.sections[a.k].scene) }); } },
  { id: 'arrange.locate', args: { bar: 'int' }, label: 'PLAY FROM A BAR', icon: 'play', when: (c, a) => Number.isInteger(a.bar) && a.bar >= 0 && a.bar < Math.max(1, E.songBars(c.s)),
    tip: (c, a) => 'Play the song from bar ' + ((a.bar | 0) + 1), gen: (c, r) => ({ bar: rnd(r, Math.max(1, E.songBars(c.s))) }), run: (c, a) => { A.transport({ type: 'LOCATE', bar: a.bar }); } },
  { id: 'cell.set', args: { alone: 'bool?', k: 'int', p: 'int', t: 'int' }, label: 'A TRACK IN A SECTION', icon: 'pPattern', when: (c, a) => hasSec(c, a) && !!c.s.tracks[a.t] && (a.p === -1 || !!c.s.tracks[a.t].patterns[a.p]) && (!a.alone || E.sceneRoom(c.s)), whyNot: (c, a) => a.alone && !E.sceneRoom(c.s) ? E.SCENES_FULL : '',
    tip: (c, a) => (a.p === -1 ? 'Rest' : 'Play ' + ((c.s.tracks[a.t] || {}).patterns || [])[a.p].name) + (a.alone ? ' in this section only' : ' in ' + sceneName(c.s, a.k) + ' (its ghosts too)'),
    gen: (c, r) => { const x = secArgs(c, r); if (!x) return null; const t = rnd(r, c.s.tracks.length); return Object.assign(x, { t, p: rnd(r, c.s.tracks[t].patterns.length + 1) - 1, alone: r() < 0.3 }); },
    run: (c, a) => E.setCell(c.s, a.k, a.t, a.p, !!a.alone) },
  { id: 'menu.scenes', args: { open: 'fn?' }, label: 'SCENES', icon: 'scene', tip: 'Every scene in the song: launch one', gen: () => ({}), run: (c, a) => { if (a.open) a.open(); } },
  { id: 'menu.toSong', args: { open: 'fn?' }, label: 'TO THE SONG', short: 'ADD', icon: 'plus', tip: 'Add a scene to the end of the song', gen: () => ({}), run: (c, a) => { if (a.open) a.open(); } },
  { id: 'section.append', args: { i: 'int' }, whyNot: 'The song holds 512 sections at most', label: 'ADD TO THE SONG', icon: 'plus', when: (c, a) => !!c.s.scenes[a.i] && c.s.sections.length < 512, tip: (c, a) => 'Scene ' + ((c.s.scenes[a.i] || {}).name || '') + ' at the end of the song, for four bars',
    gen: (c, r) => c.s.scenes.length ? { i: rnd(r, c.s.scenes.length) } : null, run: (c, a) => { U.arrange.at = c.s.sections.length; return E.addSection(c.s, c.s.sections.length, c.s.scenes[a.i].id, 4); } },
  { id: 'menu.section', args: { open: 'fn?' }, label: 'THIS SECTION', icon: 'caret', tip: 'Section menu: launch, rename, colour, ghost, unlink, remove', gen: () => ({}), run: (c, a) => { if (a.open) a.open(); } },
  { id: 'cell.newNotes', args: { alone: 'bool?', k: 'int', t: 'int' }, label: 'NEW NOTES', icon: 'newnotes', when: (c, a) => hasSec(c, a) && !!c.s.tracks[a.t] && c.s.tracks[a.t].patterns.length < 64 && (!a.alone || E.sceneRoom(c.s)), whyNot: (c, a) => a.alone && !E.sceneRoom(c.s) ? E.SCENES_FULL : '',
    tip: (c, a) => 'New empty notes for ' + (c.s.tracks[a.t] || c.tr).name + (a.alone ? ', this section only' : ''),
    gen: (c, r) => { const x = secArgs(c, r); return x ? Object.assign(x, { t: rnd(r, c.s.tracks.length), alone: r() < 0.3 }) : null; },
    run: (c, a) => {
      const tr = c.s.tracks[a.t], sec = c.s.sections[a.k], sc = E.sceneOf(c.s, a.k), names = new Set(tr.patterns.map(p => p.name));
      // its name: the scene's (a CHORUS gets a CHORUS) if free, else the next letter
      let name = String((sc && sc.name) || '').replace(/[^A-Z0-9 ]/gi, '').trim().toUpperCase().slice(0, 12);
      if (!name || names.has(name) || window.S88Names.generic(name)) { name = ''; for (let i = 0; i < 26 * 3 && !name; ++i) { const n = i < 26 ? String.fromCharCode(65 + i) : String.fromCharCode(65 + Math.floor(i / 26) - 1) + String.fromCharCode(65 + i % 26); if (!names.has(n)) name = n; } }
      const spb = [8, 16, 32, 12, 24][(tr.div || 0) | 0] || 16, len = Math.max(1, Math.min(64, sec.bars * spb)), pi = tr.patterns.length;
      const ops = [O.insert(['tracks', a.t, 'patterns'], pi, M.newPattern(name, len))].concat(E.setCell(c.s, a.k, a.t, pi, !!a.alone), [O.set(['tracks', a.t, 'cur'], pi)]);
      A.selectTrack(a.t); U.roll.tool = 0; U.roll.sel = []; U.roll.lane = -1; U.arrange.at = a.k; Host.go('notes');
      Host.say('New notes for ' + tr.name + ': ' + name + ', ' + len + ' steps' + (len < sec.bars * spb ? ' (it loops)' : ''));
      return ops;
    } },
  { id: 'cell.pad', args: { alone: 'bool', k: 'int', pad: 'int', t: 'int' }, label: 'A PAD IN A SECTION', icon: 'mute', when: (c, a) => hasSec(c, a) && !!c.s.tracks[a.t] && c.s.tracks[a.t].mode === 3 && Number.isInteger(a.pad) && a.pad >= 0 && a.pad < 8 && (!a.alone || E.sceneRoom(c.s)),
    whyNot: (c, a) => a.alone && !E.sceneRoom(c.s) ? E.SCENES_FULL : '',
    on: (c, a) => !!((E.scenePads(E.sceneOf(c.s, a.k), a.t) >> a.pad) & 1),
    tip: (c, a) => ((E.scenePads(E.sceneOf(c.s, a.k), a.t) >> a.pad) & 1 ? 'Play ' : 'Drop ') + A.padName(c.s.tracks[a.t], a.pad) + (a.alone ? ' in this section only' : ' in ' + sceneName(c.s, a.k) + ' (its ghosts too)'),
    gen: (c, r) => { const x = secArgs(c, r), ds = c.s.tracks.map((t, i) => t.mode === 3 ? i : -1).filter(i => i >= 0); return x && ds.length ? Object.assign(x, { t: ds[rnd(r, ds.length)], pad: rnd(r, 8), alone: r() < 0.2 }) : null; },
    needs: c => c.s.tracks.some(t => t.mode === 3) ? null : ['track.add', { mode: 3 }],
    run: (c, a) => E.setCellPad(c.s, a.k, a.t, a.pad, !!a.alone) },
  { id: 'section.pc', args: { k: 'int', t: 'int', v: 'int' }, label: (c, a) => a.v < 0 ? 'NO CHANGE' : 'SOUND ' + (a.v + 1), icon: 'pSound', when: (c, a) => hasSec(c, a) && !!c.s.tracks[a.t] && a.v >= -1 && a.v <= (c.s.tracks[a.t].sounds || []).length,
    on: (c, a) => hasSec(c, a) && ((c.s.sections[a.k].pc || [])[a.t] != null ? (c.s.sections[a.k].pc || [])[a.t] : -1) === a.v,
    tip: (c, a) => a.v < 0 ? 'No change here: the sound before plays on' : 'Switch to ' + soundName(c.s, a.t, a.v) + ' where this section starts',
    gen: (c, r) => { const x = secArgs(c, r); if (!x) return null; const t = rnd(r, c.s.tracks.length); return Object.assign(x, { t, v: rnd(r, (c.s.tracks[t].sounds || []).length + 2) - 1 }); },
    run: (c, a) => E.setPc(c.s, a.k, a.t, a.v) },
  { id: 'menu.cell', args: { open: 'fn?' }, label: 'CHOOSE THE PATTERN', icon: 'pPattern', tip: 'Choose the pattern this track plays in this section', gen: () => ({}), run: (c, a) => { if (a.open) a.open(); } },
]);
// what the page's drawing reads
A.arrangeParts = { VIEWS, SIDE, BW, view, scrollTo, rnd, soundName };
})();
