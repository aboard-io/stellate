// STELLATE 88 core: the words a script calls a command's arguments by (docs/SPL.md). The program keeps the short names it
// has always had (t, k, slot); a script, the manual, a recorded macro and an error say the whole word: track, section, slot.
// One rule: a word, not a letter, but for x, y and z; the same thing is the same word in every command.
// A name is looked up as in ui/os/app/args.js: the command's own first ('chord.kind.q'), then its families', then what the
// graph says an index counts (of), then the name for any command.
(function () {
'use strict';
const C = window.S88C;

/** what an index counts, to what one of them is called @type {Record<string, string>} */
const OF = { tracks: 'track', sections: 'section', scenes: 'scene', progs: 'progression', chords: 'chord', clips: 'clip', buses: 'bus',
  pads: 'pad', 'surface pads': 'pad', operators: 'operator', lfos: 'lfo', lanes: 'lane', notes: 'note', patterns: 'pattern', cues: 'cue',
  subs: 'sub', loops: 'loop', 'tape loops': 'loop', mods: 'route', paths: 'path', sounds: 'sound', channels: 'layer', zones: 'zone',
  knobs: 'knob', numbers: 'number', presets: 'preset', steps: 'step', syncs: 'sync', variations: 'variation', library: 'sequence',
  generators: 'generator' };

/** for any command @type {Record<string, string>} */
const ANY = {
  t: 'track', toT: 'toTrack', s: 'step', v: 'velocity', vel: 'velocity', l: 'length', len: 'length', dur: 'length', d: 'by', n: 'pitch',
  w: 'width', h: 'height', col: 'colour', laneCol: 'laneColour', ch: 'layer', f: 'field', m: 'member', p: 'progression',
  amt: 'amount', src: 'source', dst: 'target', idxs: 'notes', pts: 'points', mac: 'macro', lo: 'low', hi: 'high', val: 'value', vals: 'values',
  dn: 'up', ds: 'later', dl: 'longer', rel: 'release', ms: 'length', syl: 'syllables', cc: 'controller', deg: 'degree', hz: 'frequency',
  sec: 'section', inst: 'instrument', dir: 'way', pc: 'root', res: 'resonance', rev: 'reverse', env: 'envelope', reps: 'repeats',
  ins: 'inputs', outs: 'outputs', prog: 'progression', op: 'operator', warpPts: 'warpPoints', fn: 'function', lib: 'library',
  firstCh: 'firstChannel', bext: 'broadcast', vib: 'vibrato', gen: 'generator', mod: 'module', freeKind: 'kind', autoMode: 'mode',
};

/** one command's, or a family's: 'chord.kind.q', 'insert.g' @type {Record<string, string>} */
const OWN = {
  'song.meter.num': 'beats', 'song.meter.den': 'unit', 'song.ref.n': 'note', 'tuning.set.t': 'tuning',
  // sound
  'sound.voice.k': 'voice', 'sound.voice.op': 'settings', 'sound.edit.p': 'sound', 'mod.add.g': 'group', 'op.put.op': 'settings',
  'op.model.inst': 'model', 'op.rackKnob.n': 'knob', 'op.partial.h': 'partial', 'op.rsPartial.h': 'partial', 'drv.ops.k': 'operator',
  'drv.row.i': 'row', 'drv.row.add.c': 'kind', 'drv.row.flag.bit': 'flag', 'voice.singerEngine.s': 'singer', 'voice.leg.k': 'leg',
  'table.f': 'frame', 'table.harmonics.hs': 'levels', 'cube.harmonics.hs': 'levels', 'spl.compare.i': 'variation', 'spl.effect.k': 'setting', 'spl.voice.k': 'setting', 'spl.picture.j': 'setting', 'spl.open.ch': 'channel', 'take.use.i': 'take', 'tabletop.roll.track': 'from', 'table.put.dims': 'sides', 'morph.k': 'leg', 'filter.type.cut': 'cutoff',
  'lfo.step.i': 'step', 'lfo.point.i': 'step', 'lfo.pointRemove.i': 'step', 'lfo.steps.n': 'steps', 'env.i': 'point',
  'path.n': 'path', 'paths.n': 'path', 'path.i': 'place', 'paths.k': 'place', 'paths.derive.k': 'times', 'paths.derive.ms': 'late', 'paths.derive.n': 'steps',
  'paths.addPlace.f': 'along', 'paths.record.k': 'operator', 'paths.fromMorph.k': 'operator', 'fm.slot.i': 'slot',
  'fm.slotHear.i': 'slot', 'fm.slotSend.i': 'slot', 'fm.slotMove.i': 'slot', 'fm.slotName.i': 'slot', 'fm.slotStore.i': 'slot',
  'lfo.put.lfo': 'settings', 'chip.k': 'operator', 'chip.voice.k': 'operator', 'chip.i': 'step', 'chip.place.i': 'place', 'chip.unplace.i': 'place', 'chip.set.v': 'values', 'chip.wave.w': 'wave',
  // the desk
  'insert.g': 'bus', 'bus.g': 'bus', 'insert.param.k': 'setting', 'insert.gate.k': 'step', 'insert.fir.k': 'tap',
  'insert.program.prog': 'program', 'insert.program.p': 'knobs', 'track.auxOut.k': 'output', 'rack.aux.k': 'output', 'track.send.k': 'send', 'track.sendPre.k': 'send',
  'pad.send.k': 'send', 'pad.sendPre.k': 'send', 'bus.send.k': 'send', 'bus.sendPre.k': 'send', 'insert.toT': 'toTrack', 'cell.toT': 'toTrack',
  'mix.ab.v': 'mix', 'loss.k': 'loop',
  'neuron.route.src': 'source', 'neuron.route.dst': 'target', 'track.mode.v': 'mode', 'remix.hold.v': 'hold',
  // chords
  'chord.kind.q': 'kind', 'chord.add.i': 'after', 'chord.suggest.i': 'after', 'prog.lay.i': 'path', 'prog.library.lib': 'sequence', 'prog.set.i': 'sequence',
  // notes and patterns
  'note.edit.o': 'offset', 'drum.hit.a': 'accent', 'drum.hit.f': 'flam', 'sel.field.k': 'field', 'rhythm.a': 'from', 'rhythm.b': 'to', 'rhythm.n': 'steps',
  'rhythm.feel.f': 'amount', 'lane.play.v': 'mode', 'lane.set.v': 'value', 'lane.line.s0': 'from', 'lane.line.s1': 'to',
  'lane.line.v0': 'low', 'lane.line.v1': 'high', 'sub.g': 'group', 'sub.group.n': 'count', 'sub.life.v': 'velocity', 'cell.set.p': 'pattern',
  'mangle.i': 'slot', 'mangle.param.k': 'setting',
  // the song
  'section.pc.v': 'sound', 'section.k': 'section', 'words.section.k': 'section', 'init.part.i': 'part', 'clip.markMove.i': 'marker', 'clip.unmark.i': 'marker',
  'free.i': 'note', 'free.k': 'clip', 'audio.join.j': 'next', 'audio.edit.op': 'what', 'free.noteEdit.note': 'settings', 'auto.preset.k': 'cycles', 'auto.repeat.k': 'cycles',
  'studio.keys.k': 'keyboard', 'midi.p': 'port', 'midi.move.v': 'value', 'io.midi.set.mpe': 'expression', 'words.voices.hum': 'under',
  // pictures
  'vid.preset.k': 'preset', 'vid.knob.j': 'knob', 'vid.box.n': 'item', 'vid.photoPick.k': 'photo', 'vid.artPick.k': 'picture',
  'paint.colour.k': 'colour', 'paint.k': 'cycle', 'paint.swap.a': 'from', 'paint.swap.b': 'to', 'paint.stroke.fg': 'colour', 'paint.gun.gun': 'channel',
  'motion.key.s': 'size', 'motion.key.r': 'turn', 'motion.key.rx': 'turnX', 'motion.key.ry': 'turnY', 'motion.key.p': 'along', 'motion.key.g': 'grow',
  'motion.add.n': 'count', 'solid.add.n': 'count', 'solid.light.n': 'light', 'film.add.i': 'at', 'film.set.set': 'settings',
  // DESIGN
  'design.instrument.k': 'voice', 'design.net.k': 'voice', 'design.control.k': 'knob', 'design.knob.k': 'knob', 'design.setting.k': 'setting',
  'design.dial.cap': 'cap', 'design.case.hp': 'width', 'design.signal.n': 'signal', 'design.preview.k': 'note', 'design.preview.note': 'pitch', 'design.studioPiece.k': 'piece',
  'design.genre.c': 'part', 'design.genre.cycle.c': 'section', 'design.genre.bars.c': 'section', 'design.genre.chords.c': 'section',
  'design.genre.v': 'variation', 'design.genre.tune.k': 'theme', 'design.genre.beat.k': 'beat', 'design.genre.i': 'section',
  'design.genre.prog.i': 'chord', 'design.genre.prog.chord.q': 'kind', 'design.genre.var.add.n': 'amount', 'design.genre.var.add.w': 'weight',
  'design.genre.colour.insert': 'insert',
  // rooms, instruments of their own and what they play
  'dnb.s': 'step', 'dnb.k': 'slice', 'dnb.i': 'block', 'room.melody.bars.n': 'bars', 'room.melody.half.h': 'half',
  'room.chord.d': 'degree', 'room.chord.clear.i': 'chord', 'room.block.take.i': 'block', 'room.ear.pick.i': 'choice', 'room.step.k': 'step', 'room.part.t': 'part',
  'line.i': 'note', 'line.d': 'by', 'line.play.d': 'degree', 'line.low.d': 'degree', 'line.set.d': 'by',
  'changes.i': 'place', 'changes.version.i': 'version', 'changes.partial.k': 'partial', 'changes.hit.s': 'step',
  'hear.set.k': 'setting', 'hear.part.n': 'part', 'hear.pick.i': 'choice', 'tune.k': 'note', 'tune.hear.k': 'choice', 'tune.tell.k': 'choice',
  'verse.k': 'syllable', 'verse.pitch.j': 'part', 'signs.k': 'sign', 'signs.shift.k': 'shape', 'signs.write.k': 'place', 'signs.split.k': 'place', 'tape.i': 'piece',
  'play.storySelect.k': 'scene', 'play.storyMood.k': 'scene', 'play.storyCaption.k': 'scene', 'play.subwayStop.i': 'stop',
  'course.mend.k': 'mistake', 'model.n': 'note', 'keys.hear.ms': 'length', 'fork.chord.l': 'length',
  'tapeTable.k': 'thing', 'tapeTable.flick.vx': 'speedX', 'tapeTable.flick.vy': 'speedY', 'tapeTable.pull.cm': 'length',
  'tapeAir.speaker.k': 'speaker', 'tapeAir.mic.k': 'mic', 'tabletop.mic.k': 'mic', 'drone.v': 'voice', 'drone.k': 'effect', 'newSchool.k': 'cable', 'newSchool.i': 'slot',
  'ants.p': 'pattern', 'mishear.p': 'pattern', 'stoats.p': 'pattern', 'hand.p': 'pattern', 'post.nextDoor.track': 'from', 'fourth.plays.track': 'plays', 'tabletop.learn.track': 'from', 'post.col': 'column', 'post.move.toCol': 'toColumn',
  'rack.stage.k': 'stage', 'rack.module.def': 'module', 'op.modular.k': 'operator', 'cube.k': 'operator',
};
for (const id of ['headKind', 'headAt', 'headLevel', 'headPan', 'headState', 'headSet', 'clean']) OWN['tapeTable.' + id + '.k'] = 'head';
for (const id of ['speakerMove', 'speakerLevel', 'speakerTake', 'speakerTurn']) OWN['tapeAir.' + id + '.k'] = 'speaker';
for (const id of ['micMove', 'micLevel', 'micTake']) OWN['tapeAir.' + id + '.k'] = 'mic';
for (const id of ['Pick', 'Note', 'Name', 'Title', 'Year', 'Cat', 'Licence']) OWN['vid.lib' + id + '.k'] = 'film';
for (const id of ['Duplicate', 'Remove', 'Move', 'Skip', 'Bg', 'Pre', 'Random', 'Kind', 'Ad', 'Font', 'Look', 'Text', 'Crawl', 'Music', 'Secs', 'Length', 'Bars', 'Every', 'Wipe']) OWN['vid.box' + id + '.n'] = 'item';

const long = (/** @type {string} */ k) => k.length > 1 && !(k in ANY) || k === 'x' || k === 'y';
/** @type {Map<string, Map<string, string>>} */ const words = new Map();
/** the arguments of a command, the program's name to the script's @param {string} id @returns {Map<string, string>} */
const wordsOf = id => {
  let m = words.get(id); if (m) return m;
  const c = /** @type {any} */ (C.get(id)), at = id.split('.'), keys = Object.keys(c?.args || {}); m = new Map();
  if ((c?.value || c?.prompt) && !keys.includes('value')) keys.push('value');
  for (const k of keys) {
    let w; for (let i = at.length; i > 0 && !w; i--) w = OWN[at.slice(0, i).concat(k).join('.')];
    if (!w && !long(k)) { const of = C.aboutArg(id, k)?.of; w = typeof of === 'string' ? OF[of] : undefined; }
    m.set(k, w || (k === 'z' ? k : ANY[k] || k));
  }
  words.set(id, m); return m;
};
/** what a script calls an argument @param {string} id @param {string} key */
C.wordOf = (id, key) => wordsOf(id).get(key) || key;
/** the program's name for a script's word; undefined: the command takes none of that name @type {S88CApi['keyOfWord']} */
C.keyOfWord = (id, word) => { for (const [k, w] of wordsOf(id)) if (w === word) return k; return undefined; };
/** a script's arguments as the program takes them; a word it does not know is left as it is, with a mark, for the check to
 * refuse: the short name of the program's own is not one @type {S88CApi['argsIn']} */
C.argsIn = (id, args) => {
  /** @type {Record<string, any>} */ const out = {}, m = wordsOf(id);
  for (const w in args) out[C.keyOfWord(id, w) ?? (m.has(w) ? w + '=' : w)] = args[w];
  return out;
};
/** the program's arguments as a script says them @type {S88CApi['argsOut']} */
C.argsOut = (id, args) => { /** @type {Record<string, any>} */ const out = {}; for (const k in args) out[C.wordOf(id, k)] = args[k]; return out; };

// ======================================================================= what an argument may be, said to a person
const M = window.S88, W = /** @type {any} */ (window);
/** the names of the things an index counts, in order: a track, a pad, a section may be said by its name
 * @type {Record<string, (c: CommandCtx, a: CommandArgs) => any[]>} */
const NAMES = {
  tracks: c => c.s.tracks.map(t => t.name), scenes: c => c.s.scenes.map(x => x.name), progs: c => c.s.progs.map(x => x.name),
  sections: c => c.s.sections.map((/** @type {any} */ x) => x.name || (c.s.scenes.find(y => y.id === x.scene) || {}).name),
  buses: c => (c.s.buses || []).map(x => x.name), patterns: (c, a) => (c.s.tracks[a.t ?? c.t]?.patterns || []).map(x => x.name),
  pads: (c, a) => (c.s.tracks[a.t ?? c.t]?.kit || []).map(x => x.name), operators: () => ['A', 'B', 'C', 'D'],
};
const same = (/** @type {any} */ a, /** @type {any} */ b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();
/** the first of a long list, and how many more @param {any[]} l @param {number} [n] */
const some = (l, n = 8) => { const all = l.filter(x => x != null && x !== ''); return all.slice(0, n).join(', ') + (all.length > n ? ' and ' + (all.length - n) + ' more' : ''); };
const KIND = /** @type {Record<string, string>} */ ({ int: 'a whole number', num: 'a number', str: 'text', bool: 'true or false', list: 'a list', obj: 'a map', null: 'none', any: 'anything', fn: 'a function' });
const near = (/** @type {string} */ w, /** @type {any[]} */ l) => W.S88Spl?.nearby(w, l.filter(Boolean).map(String)) || '';
const called = (/** @type {any} */ v, /** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { try { return typeof v === 'function' ? v(c, a) : v; } catch { return undefined; } };

/** a script's arguments made ready: its words the program's names, a thing said by name its place, a choice its value.
 * error: what is wrong and what would do, in words @type {S88CApi['given']} */
C.given = (id, args) => {
  const c = /** @type {CommandSpec} */ (C.get(id)), a = C.argsIn(id, args), decl = c.args || {};
  /** @type {CommandCtx | undefined} */ let ctx;
  // (a track first: the names of its patterns and pads are its own)
  for (const k of Object.keys(a).sort((x, y) => +(y === 't') - +(x === 't'))) {
    const v = a[k], type = String(decl[k] || '').replace(/\?$/, '');
    if (typeof v !== 'string' || k === 'value' || !/^(int|num)$/.test(type)) continue;
    const about = C.aboutArg(id, k), word = C.wordOf(id, k); ctx ||= C.ctx();
    const names = about && NAMES[about.of || '']?.(ctx, a), choices = !names && about && called(about.choices, ctx, a);
    if (names) {
      const at = names.flatMap((/** @type {any} */ n, /** @type {number} */ i) => same(n, v) ? [i] : []);
      if (at.length > 1) return { args: a, error: `${id}: ${word}s ${at.join(' and ')} are both called ${v}. Use the number` };
      if (!at.length) { const hint = near(v, names); return { args: a, error: `${id}: there is no ${word} ${JSON.stringify(v)}. ` + (hint ? `Did you mean ${JSON.stringify(hint)}?` : names.some(Boolean) ? 'It is one of ' + some(names) : 'There are none yet') }; }
      a[k] = at[0];
    } else if (Array.isArray(choices)) {
      const label = (/** @type {any} */ o) => o && typeof o === 'object' ? o.label : o, i = choices.findIndex(o => same(label(o), v));
      if (i < 0) { const hint = near(v, choices.map(label)); return { args: a, error: `${id}: ${word} is ${JSON.stringify(v)}. ` + (hint ? `Did you mean ${JSON.stringify(hint)}?` : 'It is one of ' + some(choices.map(label), 12)) }; }
      const o = choices[i]; a[k] = o && typeof o === 'object' && 'value' in o ? o.value : i;
    }
  }
  return { args: a };
};
/** what C.checkArgs found, as a script's writer would say it @type {S88CApi['sayArgs']} */
C.sayArgs = (id, args) => C.checkArgs(id, args).map(text => {
  const takes = [...wordsOf(id).values()], list = takes.length ? '. It takes ' + takes.join(', ') : '';
  let m = /: takes no (.+)$/.exec(text);
  if (m) {
    const own = m[1].endsWith('='), k = own ? m[1].slice(0, -1) : m[1], hint = own ? C.wordOf(id, k) : near(k, takes);
    return `${id} takes no ${k}` + (hint ? `. Did you mean ${hint}=?` : list || '. It takes nothing');
  }
  if ((m = /: needs (\w+)$/.exec(text))) { const about = C.aboutArg(id, m[1]); return `${id} needs ${C.wordOf(id, m[1])}=` + (typeof about?.tip === 'string' ? ': ' + about.tip.charAt(0).toLowerCase() + about.tip.slice(1) : ''); }
  if ((m = /: (\w+) is ([\s\S]*), not (\S+)$/.exec(text))) {
    const v = m[2] === 'undefined' ? 'a function' : m[2].length > 60 ? m[2].slice(0, 57) + '...' : m[2];
    return `${id}: ${C.wordOf(id, m[1])} is ${v}, not ` + m[3].replace(/\?$/, '').split('|').map(t => KIND[t] || t).join(' or ');
  }
  return text;
});
/** an argument that points at nothing: what there is. '' when all point at something @type {S88CApi['outOfReach']} */
C.outOfReach = (id, a) => {
  const ctx = C.ctx();
  for (const k in a) {
    const v = a[k], about = k === 'value' ? null : C.aboutArg(id, k); if (typeof v !== 'number' || !about) continue;
    const min = called(about.min, ctx, a), max = called(about.max, ctx, a), word = C.wordOf(id, k);
    if (typeof max === 'number' && v > max || typeof min === 'number' && v < min) {
      if (!about.of) return `${id}: ${word} is ${v}. It goes from ${min ?? 'anywhere'}` + (max == null ? ' up' : ' to ' + max);
      const names = NAMES[about.of]?.(ctx, a) || [], n = names.length || (typeof max === 'number' ? max + 1 : 0);
      return `${id}: there is no ${word} ${v}. ` + (names.some(Boolean) ? `It is one of ` + some(names.map((/** @type {any} */ x, /** @type {number} */ i) => `${i} ${x || ''}`.trim())) : n > 0 ? `They go from ${min ?? 0} to ${max}` : 'There are none yet');
    }
  }
  return '';
};
/** a value past its control's range: the program would hold it at the end, and a script be told nothing @type {S88CApi['pastRange']} */
C.pastRange = (id, a) => {
  const c = /** @type {CommandSpec} */ (C.get(id));
  if (c.value && !c.value.map && !c.value.choices && typeof a.value === 'number') {
    let r; try { r = C.range(id, a); } catch { return ''; }
    if (r.min != null && a.value < r.min || r.max != null && a.value > r.max) return `${id}: value is ${a.value}. It goes from ${r.min} to ${r.max}`;
  }
  return '';
};
})();
