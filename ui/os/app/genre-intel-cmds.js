// STELLATE 88 core: unified SPL & command-graph commands for genre intelligence and Effect Labs (ui/os/app/genre-intel-cmds.js).
// Lets SPL scripts, the REPL, and screen-reader users inspect and change VERBLAB convolution IRs, Studio Templates,
// era masters, PerformerKit profiles, Notation/Canvas/Performance/Voice defaults, and all 10 Effect Labs consistently.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const C = window.S88C;
const O = window.S88Ops;
const U = window.S88State.U;
const Intel = () => /** @type {any} */ (window).S88GenreIntel;

/** Canonical Effect Labs + Voice Lab + Handwriting Canvas directory. */
const LABS = [
  { id: 'VERBLAB',   kind: 'effect', about: 'Reverb and 25 convolution spaces (hollow room, concert hall, stone cathedral, jazz club, spring tank, glass atrium, reverse bloom, and more).', controls: 'Decay, Size, Pre-delay, Tone, Mix, IR', help: '#/docs/labs' },
  { id: 'DELAYLAB',  kind: 'effect', about: 'Clean, reversed, and granular echoes on one delay line.', controls: 'Time, Feedback, Tone, Duck, Mix', help: '#/docs/labs' },
  { id: 'FILTERLAB', kind: 'effect', about: 'Musical filter with drive and envelope follower.', controls: 'Cutoff, Resonance, Drive, Follow, Mix', help: '#/docs/labs' },
  { id: 'FUZZLAB',   kind: 'effect', about: 'Saturation, tube drive, and fuzz.', controls: 'Drive, Tone, Bite, Touch, Mix', help: '#/docs/labs' },
  { id: 'LIMITLAB',  kind: 'effect', about: 'Dynamics compressor and peak limiter.', controls: 'Threshold, Ratio, Attack, Release, Mix', help: '#/docs/labs' },
  { id: 'MODLAB',    kind: 'effect', about: 'Chorus, flanger, phaser, and stereo motion.', controls: 'Rate, Depth, Width, Phase, Mix', help: '#/docs/labs' },
  { id: 'FREQLAB',   kind: 'effect', about: 'Frequency shifter and stereo spectral spread.', controls: 'Shift, Amount, Width, Range, Mix', help: '#/docs/labs' },
  { id: 'PITCHLAB',  kind: 'effect', about: 'Pitch shifting and formant shaping.', controls: 'Pitch, Strength, Speed, Formant, Mix', help: '#/docs/labs' },
  { id: 'BEATLAB',   kind: 'effect', about: 'Step-sequenced rhythmic gate and stutter.', controls: 'Grid, Length, Chance, Fade, Mix', help: '#/docs/labs' },
  { id: 'LOOPLAB',   kind: 'effect', about: 'Tape/feedback looper with decay and freeze.', controls: 'Length, Feedback, Decay, Level, Mix', help: '#/docs/labs' },
  { id: 'VOICE',     kind: 'room',   about: 'Voice Lab: vocal tract, lyrics, phonemes, envelopes, and singing expression.', controls: 'Style, Breath, Vibrato, Register', room: 'room:voice', help: '#/docs/voice' },
  { id: 'CANVAS',    kind: 'room',   about: 'Handwriting Canvas: sketch melodies, drums, and sticky-note chords on paper.', controls: 'Paper, Density', room: 'lab:handwriting/in', help: '#/docs/canvas' },
];
const EFFECT_LAB_IDS = new Set(LABS.filter(l => l.kind === 'effect').map(l => l.id));

/** Human-readable full intelligence summary lines for the active song.
 * @param {any} s */
function summarize(s) {
  const b = (s && s.band) || {};
  const lines = [];
  const scaleName = (window.S88World?.now?.(s)?.scale?.name) || s.scale || '';
  const tune = s.tuning?.name ? (s.tuning.name + (s.tuning.profile ? ' (' + s.tuning.profile + ' ' + (s.tuning.profileAmount ?? 100) + '%)' : '')) : '12-TET';
  lines.push(`${s.name || 'SONG'} · ${s.bpm || 120} BPM · ${s.key != null ? (M.NOTE_NAMES?.[s.key] || s.key) : 'C'} ${scaleName} · tuning: ${tune}`);
  if (b.genre) lines.push(`Genre: ${b.genre}${b.seed != null ? ' (seed ' + b.seed + ')' : ''}`);
  if (Array.isArray(s.tracks) && s.tracks.length) {
    const roles = ['drums', 'bass', 'chords', 'lead'];
    const mem = Array.isArray(b.members) ? b.members : [];
    lines.push('Tracks: ' + s.tracks.map((/** @type {any} */ t, /** @type {number} */ i) => {
      const ri = mem.indexOf(i);
      const role = ri >= 0 ? ' [' + roles[ri] + ']' : '';
      return `${i + 1} ${t.name}${role}`;
    }).join(', '));
  }
  const mixParts = [];
  if (s.console?.name) mixParts.push('console ' + s.console.name);
  if (s.console?.era || b.era) mixParts.push('era ' + (s.console?.era || b.era));
  if (b.room) mixParts.push('room template ' + b.room);
  if (mixParts.length) lines.push('Mix & room: ' + mixParts.join(' · '));
  const spParts = [];
  if (b.space?.ir) spParts.push('IR ' + b.space.ir);
  if (s.stage?.preset || b.space?.stage) spParts.push('stage ' + (s.stage?.preset || b.space?.stage));
  if (s.stage) spParts.push(`size ${s.stage.size ?? 40}, walls ${s.stage.walls ?? 45}, ear ${s.stage.ear ?? 25}, width ${s.stage.aspect ?? 50}`);
  if (spParts.length) lines.push('3D Space: ' + spParts.join(' · '));
  const track3d = (s.tracks || []).flatMap((/** @type {any} */ t) => {
    const bits = [];
    if (t.mic?.name) bits.push(`mic ${t.mic.name} (${t.mic.near ?? 0.5}m)`);
    if (t.depth != null) bits.push(`depth ${t.depth}`);
    if (t.height) bits.push(`height ${t.height}`);
    if (t.spaceLfo?.shape) {
      const sh = Object.keys(Intel()?.SPACE_LFO_SHAPES || {}).find(k => Intel().SPACE_LFO_SHAPES[k] === t.spaceLfo.shape) || t.spaceLfo.shape;
      bits.push(`3D LFO ${sh}`);
    }
    return bits.length ? [`${t.name}: ${bits.join(', ')}`] : [];
  });
  if (track3d.length) lines.push('Tracks in space: ' + track3d.join(' | '));
  if (b.performer) {
    const p = b.performer;
    lines.push('Performer: ' + ['profile ' + (p.profile || 'shelf'), p.amount != null ? p.amount + '%' : '', p.ornament && 'ornament ' + p.ornament, p.timing && 'timing ' + p.timing, p.articulation && p.articulation].filter(Boolean).join(' · '));
  }
  if (b.vocal) {
    const v = b.vocal;
    lines.push('Voice Lab: ' + [v.style, v.register && 'register ' + v.register, v.breath != null && 'breath ' + v.breath, v.vibrato != null && 'vibrato ' + v.vibrato].filter(Boolean).join(' · '));
  }
  if (b.notation) lines.push('Notation: ' + [b.notation.font, b.notation.accidentals && 'accidentals ' + b.notation.accidentals, b.notation.repeats && 'repeats ' + b.notation.repeats].filter(Boolean).join(' · '));
  if (b.canvas) lines.push('Canvas: ' + [b.canvas.paper && 'paper ' + b.canvas.paper, b.canvas.density].filter(Boolean).join(' · '));
  if (b.performance) lines.push('Performance: ' + [b.performance.mode && 'window ' + b.performance.mode, b.performance.fours ? 'Trading Fours on (' + (b.performance.tap_bars || 4) + ' bars)' : 'Trading Fours off'].filter(Boolean).join(' · '));
  if (b.transform?.steps?.length) lines.push('Transform: ' + b.transform.steps.map((/** @type {any} */ st) => st.tile).join(' -> '));
  if (b.qualities) lines.push('Qualities: ' + Object.entries(b.qualities).map(([k, v]) => k + ' ' + (Array.isArray(v) ? v.join('-') : v)).join(', '));
  const labsOn = [];
  for (const bus of (s.buses || [])) {
    if (bus && EFFECT_LAB_IDS.has(bus.type)) labsOn.push('Bus ' + (bus.name || bus.type) + ': ' + bus.type + (bus.irId ? ' (' + bus.irId + ')' : ''));
    for (const ins of (bus?.inserts || [])) if (ins && EFFECT_LAB_IDS.has(ins.type)) labsOn.push('Bus ' + (bus.name || '') + ': ' + ins.type + (ins.irId ? ' (' + ins.irId + ')' : ''));
  }
  (s.tracks || []).forEach((/** @type {any} */ tr) => {
    for (const ins of (tr.inserts || [])) if (ins && EFFECT_LAB_IDS.has(ins.type)) labsOn.push(tr.name + ': ' + ins.type + (ins.irId ? ' (' + ins.irId + ')' : ''));
  });
  for (const ins of (s.mix?.inserts || [])) if (ins && EFFECT_LAB_IDS.has(ins.type)) labsOn.push('Main: ' + ins.type + (ins.irId ? ' (' + ins.irId + ')' : ''));
  if (labsOn.length) lines.push('Active labs: ' + labsOn.join(' | '));
  else lines.push('Active labs: none (type "labs" to list all 10 Effect Labs, Voice Lab, and Canvas)');
  return lines;
}

const okIr = (/** @type {any} */ v) => {
  const I = Intel();
  return !!(I && v && Object.hasOwn(I.VERBLAB_IRS, String(v).toLowerCase()));
};
const findIrKey = (/** @type {string} */ v) => String(v || '').toLowerCase().trim().replace(/\s+/g, '-');
/** Helper to merge a partial object onto song.band.<key>. @param {string} key @param {Record<string, any>} patch */
const bandPatchOp = (key, patch) => {
  const s = /** @type {any} */ (M.song), cur = (s.band && s.band[key]) || {};
  return O.set(['band', key], { ...cur, ...patch });
};
/** Ensure a VERBLAB insert exists on main bus, track, or bus and apply IR mode + optional mix.
 * @param {any} s @param {string} irId @param {number | undefined} mix @param {number | undefined} tIdx */
function verblabIrOps(s, irId, mix, tIdx) {
  const I = Intel();
  const ir = I.VERBLAB_IRS[irId];
  const ops = [];
  // Prefer an existing VERBLAB bus if no explicit track requested
  if (tIdx == null) {
    for (let bi = 0; bi < (s.buses || []).length; bi++) {
      const bus = s.buses[bi];
      if (!bus) continue;
      if (bus.type === 'VERBLAB') {
        const p = Array.isArray(bus.p) ? bus.p.slice() : Array(54).fill(0);
        while (p.length < 54) p.push(0);
        p[4] = I.VERBLAB_CONVOLVE_P4;
        p[53] = ir.p53;
        ops.push(O.set(['buses', bi, 'p'], p), O.set(['buses', bi, 'irId'], irId), O.set(['buses', bi, 'irName'], ir.name));
        if (mix != null) ops.push(O.set(['buses', bi, 'mix'], Host.clamp(mix, 0, 100)));
        ops.push(bandPatchOp('space', { ir: irId, irApplied: true }));
        return ops;
      }
      const slots = bus.inserts || [];
      for (let si = 0; si < slots.length; si++) {
        if (slots[si]?.type === 'VERBLAB') {
          const p = Array.isArray(slots[si].p) ? slots[si].p.slice() : Array(54).fill(0);
          while (p.length < 54) p.push(0);
          p[4] = I.VERBLAB_CONVOLVE_P4;
          p[53] = ir.p53;
          ops.push(O.set(['buses', bi, 'inserts', si, 'p'], p), O.set(['buses', bi, 'inserts', si, 'irId'], irId), O.set(['buses', bi, 'inserts', si, 'irName'], ir.name));
          if (mix != null) ops.push(O.set(['buses', bi, 'inserts', si, 'mix'], Host.clamp(mix, 0, 100)));
          ops.push(bandPatchOp('space', { ir: irId, irApplied: true }));
          return ops;
        }
      }
    }
  }
  // Check target track or main mix inserts
  const pathBase = tIdx != null ? ['tracks', tIdx, 'inserts'] : ['mix', 'inserts'];
  const list = (tIdx != null ? s.tracks?.[tIdx]?.inserts : s.mix?.inserts) || [];
  let idx = list.findIndex((/** @type {any} */ x) => x && x.type === 'VERBLAB');
  if (idx >= 0) {
    const p = Array.isArray(list[idx].p) ? list[idx].p.slice() : Array(54).fill(0);
    while (p.length < 54) p.push(0);
    p[4] = I.VERBLAB_CONVOLVE_P4;
    p[53] = ir.p53;
    ops.push(O.set([...pathBase, idx, 'p'], p), O.set([...pathBase, idx, 'irId'], irId), O.set([...pathBase, idx, 'irName'], ir.name));
    if (mix != null) ops.push(O.set([...pathBase, idx, 'mix'], Host.clamp(mix, 0, 100)));
  } else {
    const slot = M.insert ? M.insert({ type: 'VERBLAB' }) : { type: 'VERBLAB', on: 1, mix: 35, p: Array(54).fill(0) };
    if (!Array.isArray(slot.p)) slot.p = Array(54).fill(0);
    while (slot.p.length < 54) slot.p.push(0);
    slot.on = 1;
    slot.mix = mix != null ? Host.clamp(mix, 0, 100) : 35;
    slot.p[4] = I.VERBLAB_CONVOLVE_P4;
    slot.p[53] = ir.p53;
    slot.irId = irId;
    slot.irName = ir.name;
    ops.push(O.set(pathBase, [...list, slot]));
  }
  ops.push(bandPatchOp('space', { ir: irId, irApplied: true }));
  return ops;
}

/** Public helper used by the REPL too. */
const A = window.S88App;
A.genreIntel = { LABS, EFFECT_LAB_IDS, summarize, verblabIrOps, findIrKey };

C.defs('intel', [
  { id: 'intel.show', args: {}, label: 'SONG INTELLIGENCE', noIcon: 'words', tip: 'Read the active song’s studio, space, IR, mics, performer, notation, canvas, and lab summary', gen: () => ({}),
    run: () => { summarize(M.song).forEach(l => Host.say(l)); } },
  { id: 'intel.room', args: { value: 'str' }, label: 'STUDIO TEMPLATE', noIcon: 'a choice', tip: 'Link a 3D Studio Template id from library/studio-templates/',
    when: (c, a) => !!(Intel() && Object.hasOwn(Intel().STUDIO_TEMPLATES, String(a.value || '').toLowerCase())),
    whyNot: () => 'Choose one of: ' + Object.keys(Intel()?.STUDIO_TEMPLATES || {}).join(', '),
    gen: () => ({ value: 'house' }),
    run: (c, a) => [O.set(['band', 'room'], String(a.value).toLowerCase())] },
  { id: 'intel.era', args: { value: 'str' }, label: 'ERA MASTER', noIcon: 'a choice', tip: 'Set the era master profile from ui/presets/masters.json',
    when: (c, a) => !!(Intel() && Object.keys(Intel().ERAS).some(k => k.toLowerCase() === String(a.value || '').toLowerCase())),
    whyNot: () => 'Choose one of: ' + Object.keys(Intel()?.ERAS || {}).join(', '),
    gen: () => ({ value: 'LP, 1975' }),
    run: (c, a) => {
      const name = Object.keys(Intel().ERAS).find(k => k.toLowerCase() === String(a.value).toLowerCase()) || a.value;
      const s = /** @type {any} */ (M.song);
      return [O.set(['console'], { ...(s.console || {}), era: name }), O.set(['band', 'era'], name)];
    } },
  { id: 'intel.ir', args: { value: 'str', mix: 'num?', t: 'int?' }, label: 'CONVOLUTION IR', noIcon: 'a choice', tip: 'Set VERBLAB convolution impulse response by slug (e.g. concert-hall, jazz-club, spring-tank)',
    when: (c, a) => okIr(findIrKey(String(a.value || ''))),
    whyNot: () => 'Choose one of the 25 IRs (type "labs ir" to list them)',
    gen: () => ({ value: 'jazz-club' }),
    run: (c, a) => {
      const id = findIrKey(String(a.value));
      const ops = verblabIrOps(M.song, id, a.mix, a.t);
      Host.say('VERBLAB IR set to ' + Intel().VERBLAB_IRS[id].name + (a.mix != null ? ' (mix ' + a.mix + '%)' : ''));
      return ops;
    } },
  { id: 'intel.performer', args: { profile: 'str?', amount: 'num?', ornament: 'str?', timing: 'str?', articulation: 'str?' }, label: 'PERFORMER PROFILE', noIcon: 'words', tip: 'Set PerformerKit & regional maqam intonation defaults on the song',
    gen: () => ({ profile: 'egypt', amount: 100 }),
    run: (c, a) => {
      const I = Intel(), patch = /** @type {Record<string, any>} */ ({});
      if (a.profile != null) { const k = String(a.profile).toLowerCase(); if (!Object.hasOwn(I.PERFORMER_PROFILES, k)) { Host.say('Unknown profile. Try: ' + Object.keys(I.PERFORMER_PROFILES).join(', ')); return null; } patch.profile = k; }
      if (a.amount != null) patch.amount = Host.clamp(+a.amount, 0, 100);
      if (a.ornament != null) { const k = String(a.ornament).toLowerCase(); if (!Object.hasOwn(I.PERFORMER_ORNAMENTS, k)) { Host.say('Unknown ornament. Try: ' + Object.keys(I.PERFORMER_ORNAMENTS).join(', ')); return null; } patch.ornament = k; }
      if (a.timing != null) { const k = String(a.timing).toLowerCase(); if (!Object.hasOwn(I.PERFORMER_TIMINGS, k)) { Host.say('Unknown timing. Try: ' + Object.keys(I.PERFORMER_TIMINGS).join(', ')); return null; } patch.timing = k; }
      if (a.articulation != null) { const k = String(a.articulation).toLowerCase(); if (!Object.hasOwn(I.PERFORMER_ARTICULATIONS, k)) { Host.say('Unknown articulation. Try: ' + Object.keys(I.PERFORMER_ARTICULATIONS).join(', ')); return null; } patch.articulation = k; }
      const s = /** @type {any} */ (M.song), merged = { ...(s.band?.performer || {}), ...patch };
      const copy = JSON.parse(JSON.stringify(s));
      const shifted = I.applyRegionalProfile(copy, merged, { theory: s.theory, scale: s.scale });
      const ops = [O.set(['band', 'performer'], merged)];
      if (shifted) ops.push(O.set(['tuning'], copy.tuning));
      Host.say('Performer updated' + (shifted ? ' (tuning shifted for ' + merged.profile + ')' : ''));
      return ops;
    } },
  { id: 'intel.notation', args: { font: 'str?', accidentals: 'str?', repeats: 'str?' }, label: 'NOTATION STYLE', noIcon: 'words', tip: 'Set NotationKit SMuFL font, microtonal accidentals, and repeat style',
    gen: () => ({ font: 'petaluma' }),
    run: (c, a) => {
      const I = Intel(), patch = /** @type {Record<string, any>} */ ({});
      if (a.font != null) { const k = String(a.font).toLowerCase(); if (!Object.hasOwn(I.NOTATION_FONTS, k)) { Host.say('Fonts: ' + Object.keys(I.NOTATION_FONTS).join(', ')); return null; } patch.font = k; }
      if (a.accidentals != null) { const k = String(a.accidentals).toLowerCase(); if (!Object.hasOwn(I.ACCIDENTALS, k)) { Host.say('Accidentals: ' + Object.keys(I.ACCIDENTALS).join(', ')); return null; } patch.accidentals = k; }
      if (a.repeats != null) { const k = String(a.repeats).toLowerCase(); if (!Object.hasOwn(I.REPEATS_MODES, k)) { Host.say('Repeats: ' + Object.keys(I.REPEATS_MODES).join(', ')); return null; } patch.repeats = k; }
      return [bandPatchOp('notation', patch)];
    } },
  { id: 'intel.canvas', args: { paper: 'str?', density: 'str?' }, label: 'CANVAS STYLE', noIcon: 'words', tip: 'Set Handwriting Canvas paper and visual density defaults',
    gen: () => ({ paper: 'parchment' }),
    run: (c, a) => {
      const I = Intel(), patch = /** @type {Record<string, any>} */ ({});
      if (a.paper != null) { const k = String(a.paper).toLowerCase(); if (!Object.hasOwn(I.CANVAS_PAPERS, k)) { Host.say('Papers: ' + Object.keys(I.CANVAS_PAPERS).join(', ')); return null; } patch.paper = k; }
      if (a.density != null) { const k = String(a.density).toLowerCase(); if (!Object.hasOwn(I.DENSITIES, k)) { Host.say('Densities: ' + Object.keys(I.DENSITIES).join(', ')); return null; } patch.density = k; }
      return [bandPatchOp('canvas', patch)];
    } },
  { id: 'intel.performance', args: { mode: 'str?', fours: 'bool?', tap_bars: 'int?' }, label: 'PERFORMANCE MODE', noIcon: 'words', tip: 'Set PerformanceKit grading window and Trading Fours call-and-response defaults',
    gen: () => ({ mode: 'normal', fours: true }),
    run: (c, a) => {
      const I = Intel(), patch = /** @type {Record<string, any>} */ ({});
      if (a.mode != null) { const k = String(a.mode).toLowerCase(); if (!Object.hasOwn(I.PRACTICE_MODES, k)) { Host.say('Modes: ' + Object.keys(I.PRACTICE_MODES).join(', ')); return null; } patch.mode = k; }
      if (a.fours != null) patch.fours = !!a.fours;
      if (a.tap_bars != null) patch.tap_bars = Host.clamp(Math.round(+a.tap_bars), 1, 8);
      return [bandPatchOp('performance', patch)];
    } },
  { id: 'intel.vocal', args: { style: 'str?', breath: 'num?', vibrato: 'num?', register: 'str?' }, label: 'VOICE LAB PROFILE', noIcon: 'words', tip: 'Set Voice Lab singing style, breathiness, vibrato, and register defaults',
    gen: () => ({ style: 'folk', breath: 25 }),
    run: (c, a) => {
      const I = Intel(), patch = /** @type {Record<string, any>} */ ({});
      if (a.style != null) { const k = String(a.style).toLowerCase(); if (!Object.hasOwn(I.VOCAL_STYLES, k)) { Host.say('Styles: ' + Object.keys(I.VOCAL_STYLES).join(', ')); return null; } patch.style = k; }
      if (a.register != null) { const k = String(a.register).toLowerCase(); if (!Object.hasOwn(I.VOCAL_REGISTERS, k)) { Host.say('Registers: ' + Object.keys(I.VOCAL_REGISTERS).join(', ')); return null; } patch.register = k; }
      if (a.breath != null) patch.breath = Host.clamp(+a.breath, 0, 100);
      if (a.vibrato != null) patch.vibrato = Host.clamp(+a.vibrato, 0, 100);
      return [bandPatchOp('vocal', patch)];
    } },
]);

C.defs('lab', [
  { id: 'lab.list', args: {}, label: 'LIST ALL LABS', noIcon: 'words', tip: 'List all 10 Effect Labs, Voice Lab, and Handwriting Canvas with controls and help links', gen: () => ({}),
    run: () => { LABS.forEach(l => Host.say(`${l.id}: ${l.about} Controls: ${l.controls}. Help: ${l.help}`)); } },
  { id: 'lab.put', args: { type: 'str', t: 'int?', ir: 'str?', mix: 'num?', main: 'bool?' }, label: 'ADD LAB EFFECT', noIcon: 'a choice', tip: 'Insert an Effect Lab on a track (or main bus with main=true), with optional VERBLAB IR and mix',
    when: (c, a) => EFFECT_LAB_IDS.has(String(a.type || '').toUpperCase()),
    whyNot: () => 'Choose one of: ' + [...EFFECT_LAB_IDS].join(', '),
    gen: () => ({ type: 'VERBLAB', ir: 'jazz-club', mix: 30 }),
    run: (c, a) => {
      const type = String(a.type).toUpperCase();
      const tIdx = a.main ? undefined : (a.t ?? U.track);
      if (type === 'VERBLAB' && a.ir) {
        const irId = findIrKey(String(a.ir));
        if (!okIr(irId)) { Host.say('Unknown IR. Type "labs ir" to list all 25.'); return null; }
        Host.say(`VERBLAB set with ${Intel().VERBLAB_IRS[irId].name} IR`);
        return verblabIrOps(M.song, irId, a.mix, a.main ? undefined : (a.t != null ? a.t : undefined));
      }
      const s = /** @type {any} */ (M.song);
      const pathBase = a.main ? ['mix', 'inserts'] : ['tracks', tIdx, 'inserts'];
      const list = (a.main ? s.mix?.inserts : s.tracks?.[tIdx ?? 0]?.inserts) || [];
      const slot = M.insert ? M.insert({ type }) : { type, on: 1, mix: 35, p: [] };
      slot.on = 1;
      if (a.mix != null) slot.mix = Host.clamp(+a.mix, 0, 100);
      Host.say(`Added ${type} to ${a.main ? 'Main mix' : (s.tracks?.[tIdx ?? 0]?.name || 'track')}${slot.mix != null ? ' (mix ' + slot.mix + '%)' : ''}`);
      return [O.set(pathBase, [...list, slot])];
    } },
]);
})();
