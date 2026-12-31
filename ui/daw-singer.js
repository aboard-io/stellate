// VOICE LAB (ui/daw-singer.js, styled by ui/kit/voice-lab.css): the visual panel for a track that sings or speaks (docs/SINGER.md).
// Uses Stellate's shared component library on the 6px grid: interactive vocal tract & vowel square (ui/kit/tract-box.js),
// movable vibrato & ensemble stage curves, shared filter & envelope strips, and a one-click jump into the 3D Space Cube.
//   S88DawSinger.panel(g, t)       the Voice Lab cards: tract & voice, words, expression & ensemble, filter & envelopes, output
//   S88DawSinger.settings(tr, k)   what is on them: a command, its range and its help for each control
//   S88DawSinger.phrase(g, t)      what Hear plays: this section, or a short example
(function () {
'use strict';
const W = window, msg = W.S88L10n.t, Units = W.S88Units;
const M = W.S88, A = W.S88App, P = W.S88Plain, { h, icon } = P;
const S = () => M.song, clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
// Commands and their audible ranges. Both the drawer and the render test walk this list.
/** @type {Record<string, string>} */
const VOCAL_WORDS = {
  age: 'vocal-age', air: 'vocal-air', attack: 'vocal-attack', belt: 'vocal-belt', blend: 'vocal-blend',
  breath: 'vocal-breath', chip: 'vocal-chip', classical: 'vocal-classical', consonants: 'vocal-consonants',
  country: 'vocal-country', cube: 'vocal-cube', cutoff: 'vocal-cutoff', 'cutoff-modulation': 'vocal-cutoff-modulation',
  decay: 'vocal-decay', delay: 'vocal-delay', delivery: 'vocal-delivery', depth: 'vocal-depth', detune: 'vocal-detune',
  drive: 'vocal-drive', ee: 'vocal-ee', effort: 'vocal-effort', eh: 'vocal-eh', envelope: 'vocal-envelope',
  fifths: 'vocal-fifths', filter: 'vocal-filter', 'filter-envelope': 'vocal-filter-envelope', 'fine-tune': 'vocal-fine-tune',
  flat: 'vocal-flat', glide: 'vocal-glide', grains: 'vocal-grains', group: 'vocal-group', harmony: 'vocal-harmony',
  intimate: 'vocal-intimate', 'key-follow': 'vocal-key-follow', level: 'vocal-level', mixed: 'vocal-mixed',
  neural: 'vocal-neural', octaves: 'vocal-octaves', oh: 'vocal-oh', oo: 'vocal-oo', pan: 'vocal-pan',
  phrasing: 'vocal-phrasing', pop: 'vocal-pop', rate: 'vocal-rate', release: 'vocal-release', resonance: 'vocal-resonance',
  ring: 'vocal-ring', rock: 'vocal-rock', same: 'vocal-same', singer: 'vocal-singer', singers: 'vocal-singers',
  soul: 'vocal-soul', sound: 'vocal-sound', spoken: 'vocal-spoken', spread: 'vocal-spread', style: 'vocal-style',
  sung: 'vocal-sung', sustain: 'vocal-sustain', timing: 'vocal-timing', tone: 'vocal-tone', touch: 'vocal-touch',
  transpose: 'vocal-transpose', triad: 'vocal-triad', tube: 'vocal-tube', tuned: 'vocal-tuned', type: 'vocal-type',
  unison: 'vocal-unison', vibrato: 'vocal-vibrato', voice: 'vocal-voice', voices: 'vocal-voices',
  'volume-envelope': 'vocal-volume-envelope', vowel: 'vocal-vowel', width: 'vocal-width', soprano: 'vocal-soprano',
  'mezzo-soprano': 'vocal-mezzo-soprano', contralto: 'vocal-contralto', tenor: 'vocal-tenor', baritone: 'vocal-baritone',
  bass: 'vocal-bass', words: 'vocal-words',
};
/** @type {Record<string, string>} */
const VOCAL_HELP = {
  engine: 'vocal-help-engine', type: 'vocal-help-type', singer: 'vocal-help-singer', singers: 'vocal-help-singers',
  harmony: 'vocal-help-harmony', mixed: 'vocal-help-mixed', scatter: 'vocal-help-scatter', blend: 'vocal-help-blend',
  stage: 'vocal-help-stage', detune: 'vocal-help-detune', phrasing: 'vocal-help-phrasing', style: 'vocal-help-style',
  cons: 'vocal-help-cons', effort: 'vocal-help-effort', breath: 'vocal-help-breath', vib: 'vocal-help-vib',
  vibrate: 'vocal-help-vibrate', vibdelay: 'vocal-help-vibdelay', vowel: 'vocal-help-vowel', ring: 'vocal-help-ring',
  coarse: 'vocal-help-coarse', fine: 'vocal-help-fine', glide: 'vocal-help-glide', age: 'vocal-help-age',
  drive: 'vocal-help-drive', a: 'vocal-help-a', d: 'vocal-help-d', s: 'vocal-help-s', r: 'vocal-help-r',
  filter: 'vocal-help-filter', cut: 'vocal-help-cut', res: 'vocal-help-res', fshape: 'vocal-help-fshape',
  keytrack: 'vocal-help-keytrack', fenv: 'vocal-help-fenv', level: 'vocal-help-level', pan: 'vocal-help-pan',
  vel: 'vocal-help-vel',
};
const VOCAL_CHARS = [
  'vocal-character-0', 'vocal-character-1', 'vocal-character-2', 'vocal-character-3', 'vocal-character-4',
  'vocal-character-5', 'vocal-character-6', 'vocal-character-7', 'vocal-character-8', 'vocal-character-9',
  'vocal-character-10', 'vocal-character-11', 'vocal-character-12', 'vocal-character-13', 'vocal-character-14',
  'vocal-character-15', 'vocal-character-16', 'vocal-character-17', 'vocal-character-18', 'vocal-character-19',
  'vocal-character-20', 'vocal-character-21', 'vocal-character-22', 'vocal-character-23', 'vocal-character-24',
  'vocal-character-25', 'vocal-character-26', 'vocal-character-27', 'vocal-character-28', 'vocal-character-29',
  'vocal-character-30', 'vocal-character-31', 'vocal-character-32', 'vocal-character-33', 'vocal-character-34',
  'vocal-character-35', 'vocal-character-36', 'vocal-character-37', 'vocal-character-38',
];
const ENGINE_KEYS = ['vocal-chip', 'vocal-tube', 'vocal-grains', 'vocal-cube', 'vocal-neural', 'vocal-sung', 'vocal-singer'];
const word = (/** @type {string} */ name) => msg(VOCAL_WORDS[name.toLowerCase().replaceAll(' ', '-')] || 'vocal-voice');
/** @typedef {{ section: string, label: string, id: string, args: { k?: number, where?: string, key?: string, src?: number, which?: number, dst?: string, clear?: boolean, lfo?: Record<string, never> }, song?: string | undefined, value: number, min: number, max: number, def?: number, step?: number, opts?: [number, string][], help?: string, choices?: [number, string][], field?: string, format?: (v: number) => string, curve?: { from: (f: number) => number, to: (f: number) => number } }} VocalRow */
/** @param {Track} tr @param {number} k */
const settings = (tr, k) => {
  const p = tr.patch, o = M.layers(p)[k], singer = M.singerOf(p) === o, group = (o?.choir || 0) > 1;
  const C = W.S88C;
  /** @type {VocalRow[]} */
  const rows = [];
  /** @param {string} section @param {string} label @param {string} id @param {VocalRow['args']} args @param {Partial<VocalRow>} [extra] */
  const add = (section, label, id, args, extra = {}) => {
    const d = C.describe(id, args), range = C.range(id, args);
    const path = C.get(id)?.value?.path?.(C.ctx(), args);
    const song = path?.join('.');
    const hk = VOCAL_HELP[(args.key || id.split('.')[1] || '').toLowerCase()];
    /** @type {VocalRow} */
    const row = { section, label, id, args, song, value: d.value, ...range, help: hk ? msg(hk) : '', ...extra };
    if (!row.choices) row.value = clamp(row.value, Number(row.min), Number(row.max));
    rows.push(row);
  };
  const rest = singer && o ? M.singerRest(o.singer) : null;
  /** @type {Record<string, number>} */
  const defaults = rest ? { cons: rest.cons, breath: rest.breath, ring: rest.singRing,
    vib: 0, vibDelay: rest.vibDelay } : {};
  /** @param {string} section @param {string} label @param {string} key @param {Partial<VocalRow>} [extra] */
  const voice = (section, label, key, extra) => add(section, label, 'voice.' + key, { k }, {
    ...(key in defaults ? { def: defaults[key] } : {}),
    ...(singer && key === 'cons' ? { max: 100 } : {}), ...extra
  });
  /** @param {string[]} ids @returns {[number, string][]} */
  const options = ids => ids.map((id, i) => [i, msg(id)]);
  const who = msg('vocal-singer'), how = msg('vocal-delivery'), tone = msg('vocal-tone'), level = msg('vocal-level');
  voice(who, msg('vocal-sound'), 'engine', { choices: options(ENGINE_KEYS) });
  if (singer) voice(who, msg('vocal-voice'), 'singer', { choices: M.SINGERS.map((s, i) => [i, word(s.name)]) });
  else voice(who, msg('vocal-voice'), 'type', { choices: M.VOICE_TYPES.flatMap((_, i) => i < 5 || i === o?.voiceType
    ? [[i, msg(VOCAL_CHARS[i] || 'vocal-character-0')]] : []) });
  if (tr.manyVoices?.how !== 'DOUBLE') voice(who, msg('vocal-singers'), 'singers', { max: singer ? 8 : 4 });
  if (group) {
    const grp = msg('vocal-group');
    if (tr.manyVoices?.how !== 'DOUBLE') {
      voice(grp, msg('vocal-harmony'), 'harmony', { choices: options(['vocal-unison', 'vocal-octaves', 'vocal-fifths', 'vocal-triad', 'vocal-spread']) });
      if (singer) voice(grp, msg('vocal-voices'), 'mixed', { choices: options(['vocal-same', 'vocal-mixed']) });
    }
    voice(grp, msg('vocal-timing'), 'scatter', { max: singer ? 50 : 100 });
    voice(grp, msg('vocal-blend'), 'blend');
    voice(grp, msg('vocal-width'), 'stage', { max: singer ? 50 : 100 });
    add(grp, msg('vocal-detune'), 'op.value', { k, key: 'detune' });
  }
  const profile = o.voice || M.VOICES[o.voiceType ?? 1];
  const classic = (o.voiceType ?? 1) < 4 && !profile?.buzz && !profile?.unvoiced;
  if (singer) voice(how, msg('vocal-phrasing'), 'phrasing');
  else if (classic) voice(how, msg('vocal-style'), 'style', { choices: options(['vocal-classical', 'vocal-pop', 'vocal-intimate', 'vocal-belt', 'vocal-soul', 'vocal-rock', 'vocal-tuned', 'vocal-country', 'vocal-flat', 'vocal-spoken']) });
  const plain = (classic && o.style >= 8) || profile?.buzz || profile?.unvoiced;
  if (o.engine !== 4) voice(how, msg('vocal-consonants'), 'cons');
  voice(how, msg('vocal-effort'), 'effort');
  if (singer || !plain) voice(how, msg('vocal-breath'), 'breath');
  if (singer || (!plain && !profile?.snap && profile?.vibDepth !== 0)) {
    const vib = msg('vocal-vibrato');
    voice(vib, msg('vocal-depth'), 'vib');
    if (p.speech.vib) {
      voice(vib, msg('vocal-rate'), 'vibRate', { format: (/** @type {number} */ v) => Units.hz(v) });
      voice(vib, msg('vocal-delay'), 'vibDelay', { format: (/** @type {number} */ v) => Units.ms(v) });
    }
  }
  if (singer || o.engine !== 5) voice(tone, singer ? msg('vocal-air') : msg('vocal-ring'), 'ring');
  // The command also serves sound design (four octaves). Keep the singing
  // slider within an octave, extending it to show an existing wider setting.
  voice(tone, msg('vocal-transpose'), 'coarse', { min: Math.min(-12, o.singCoarse || 0), max: Math.max(12, o.singCoarse || 0),
    format: (/** @type {number} */ v) => Units.semitones(v, { sign: true }) });
  voice(tone, msg('vocal-fine-tune'), 'fine', { format: (/** @type {number} */ v) => Units.cents(v) });

  if (!singer) {
    add(how, msg('vocal-glide'), 'patch.value', { key: 'glide' }, { format: (/** @type {number} */ v) => Units.ms(v) });
    add(tone, msg('vocal-age'), 'patch.value', { key: 'age' });
    add(tone, msg('vocal-drive'), 'patch.value', { key: 'drive' });
  }
  const envelope = (/** @type {string} */ section, /** @type {string} */ where) => {
    for (const [key, id] of [['a', 'vocal-attack'], ['d', 'vocal-decay'], ['s', 'vocal-sustain'], ['r', 'vocal-release']]) {
      const max = where === 'menv' ? 10000 : 60000;
      add(section, msg(id), 'env.value', { where, k, key }, key === 's' ? {} : {
        format: (/** @type {number} */ v) => Units.ms(v), curve: { from: (/** @type {number} */ v) => Math.sqrt(v / max), to: (/** @type {number} */ f) => f * f * max }
      });
    }
  };
  const filter = msg('vocal-filter'), patch = (/** @type {string} */ label, /** @type {string} */ key, /** @type {object} */ extra = {}) => add(filter, label, 'patch.value', { key }, extra);
  const type = M.FILTERS.includes(p.filter) ? M.FILTERS.indexOf(p.filter) : p.filter | 0;
  const choices = M.FILTERS.map((name, i) => [i, W.S88L10n.fromKey('filter-type-' + W.S88Settings.filterKey(name))]);
  rows.push({ section: filter, label: msg('vocal-type'), id: 'filter.type', args: { which: 1 }, choices, value: type, help: msg('vocal-help-filter') });
  if (type && M.filterUses(type, 'cutoff')) patch(msg('vocal-cutoff'), 'cut', { format: (/** @type {number} */ v) => Units.hz(20 * 2 ** (9.8 * v / 127)) });
  if (type && M.filterUses(type, 'res')) patch(msg('vocal-resonance'), 'res');
  if (type && M.filterUses(type, 'shape')) patch(W.S88Settings.shapeName(type), 'fshape');
  if (type && M.filterUses(type, 'cutoff')) {
    patch(msg('vocal-key-follow'), 'keytrack');
    patch(msg('vocal-envelope'), 'fenv');
    if (p.fenv && !p.menv?.pts?.length) envelope(msg('vocal-filter-envelope'), 'menv');
    const modSec = msg('vocal-cutoff-modulation');
    for (let i = 1; i <= 4; i++) {
      const label = msg('drone-lab-lfo-number', { index: i });
      const src = M.MOD_SRCS.indexOf('LFO ' + i);
      const route = p.mod.find(r => r.src === src && M.destId(r.dst) === 'CUTOFF');
      if (route?.via || !C.can('mod.wire', { src, dst: 'CUTOFF', amt: 1 })) continue;
      rows.push({ section: modSec, id: 'mod.wire', label,
        args: { src, dst: 'CUTOFF', clear: true, lfo: {} }, field: 'amt', value: route?.amt || 0,
        min: -100, max: 100, def: 0, step: 1, help: msg('vocal-help-lfo', { name: label }),
        ...(route && { song: ['tracks', C.ctx().t, 'patch', 'mod', p.mod.indexOf(route), 'amt'].join('.') }) });
    }
  }
  if (!singer && !o.env?.pts?.length) envelope(msg('vocal-volume-envelope'), 'op');
  add(level, msg('vocal-level'), 'op.value', { k, key: 'level' });
  add(level, msg('vocal-pan'), 'op.value', { k, key: 'pan' }, { format: Units.pan });
  add(level, msg('vocal-touch'), 'op.value', { k, key: 'vel' });
  return rows;
};
const argsFor = (row, /** @type {number} */ v) => ({ ...row.args, [row.field || 'value']: v });

let audition = 0;
function phrase(g, /** @type {number} */ t) {
  const tr = (M.txPlayed?.(S()) || S()).tracks[t], sample = W.S88Audition.sung(), solo = sample.tracks[0];
  if (!tr) throw new RangeError(msg('singer-track-missing'));
  const section = W.S88DawLyrics.section(t) ?? g.U.k;
  const selected = tr.patterns[g.patAt(section, t)], pattern = selected?.notes.length ? selected : tr.patterns.find(p => p.notes.length);
  Object.assign(solo, { patch: tr.patch, lang: tr.lang, vowel: M.vowelAt(S(), t, section), mode: tr.mode });
  sample.pron = S().pron;
  sample.tuning = S().tuning;
  if (pattern) {
    sample.bpm = S().bpm;
    sample.key = S().key;
    sample.scale = S().scale;
    const first = Math.min(...pattern.notes.map(n => n.s)), index = tr.patterns.indexOf(pattern);
    const step = M._internal.DIV_STEPS[tr.div ?? 1] || 1;
    const take = (part, source) => {
      part.div = tr.div;
      part.patterns[0].len = Math.ceil(32 / step);
      part.patterns[0].notes = source.notes.filter(n => n.s < source.len && n.s >= first && (n.s - first) * step < 32)
        .map(n => ({ ...n, s: n.s - first }));
    };
    take(solo, pattern);
    const other = S().tracks[A.W.second(S(), t)];
    if (other?.patterns[index]) {
      const part = M.newTrack(1, { patch: other.patch, mode: other.mode, lang: other.lang, level: other.level });
      take(part, other.patterns[index]);
      sample.tracks.push(part);
      sample.scenes[0].pats[1] = 0;
    }
  } else {
    // the example lies in this singer's own range
    const who = M.SINGERS[M.singerOf(tr.patch)?.singer];
    if (who) for (const n of solo.patterns[0].notes) n.n += who.low - M.SINGERS[0].low;
  }
  return sample;
}
async function listen(g, /** @type {number} */ t) {
  const turn = ++audition, id = 'vocal.' + turn;
  try {
    await W.S88DawLyrics.flush();
    if (turn !== audition) return;
    const s = phrase(g, t);
    if (!W.S88Web) {
      // The host's preview keys sing the current pattern. Lend it the
      // same phrase as the web player, without touching the document.
      if (g.playing()) return;
      const tr = S().tracks[t];
      if (!tr) return;
      const p = tr.cur || 0;
      const phraseTrack = M.vowelPlayed(s).tracks[0];
      A.audition.hold(id, { t, p, pat: tr.patterns[p], play(/** @type {Song} */ song) {
        const tracks = song.tracks.slice(), patterns = tr.patterns.slice();
        if (phraseTrack?.patterns[0]) patterns[p] = phraseTrack.patterns[0];
        tracks[t] = { ...tr, patterns, vowel: 'WORDS', wordsFrom: -1, lyric: '', word: 0 };
        const sections = song.sections.map(sec => {
          if (!sec.vowel?.[t]) return sec;
          const vowel = sec.vowel.slice();
          vowel[t] = 'WORDS';
          return { ...sec, vowel };
        });
        return { ...song, tracks, sections };
      } });
      if (!A.audition.holds(id)) return;
      M.flush?.();
      const solo = s.tracks[0], step = 15000 / s.bpm * (M._internal.DIV_STEPS[solo.div ?? 1] || 1);
      for (const n of solo.patterns[0].notes) setTimeout(() => {
        if (turn === audition && A.audition.holds(id) && !g.playing()) g.heard(t, n.n, n.v, Math.round(Math.min(n.l * step, 4000)));
      }, n.s * step);
      const end = Math.max(0, ...solo.patterns[0].notes.map((/** @type {Note} */ n) => (n.s + (n.l ?? 1)) * step));
      setTimeout(() => A.audition.hold(id), end + 300);
      return;
    }
    const player = W.S88Audition.page;
    if (!await player.play(id, s)) return;
    setTimeout(() => { if (player.on === id) player.stop(); }, 32 * 15000 / s.bpm + 300);
  } catch (e) { g.say(e.message); }
}

/** @param {string} body @param {number} [w] @param {number} [h0] @param {string} [vb] */
const svg = (body, w = 18, h0 = 18, vb = '0 0 24 24') => h('span', { class: 'vp-ico', 'aria-hidden': 'true',
  html: `<svg width="${w}" height="${h0}" viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${body}</svg>` });
/** @param {string} d */
const path = d => svg(`<path d="${d}"/>`);
// Register bar on a 3-line stave: high (Soprano) at top, low (Bass) at bottom.
/** @param {number} y @param {number} [len] */
const rangeIcon = (y, len = 5) => svg(
  `<path d="M4 6h16M4 12h16M4 18h16" opacity=".28" stroke-width="1.2"/>` +
  `<rect x="6" y="${y}" width="12" height="${len}" rx="2" fill="currentColor" stroke="none"/>`, 18, 18);
const HARMONY_ICONS = [
  'M5 12h14', // Unison
  'M5 6h14M5 18h14', // Octaves
  'M5 8h14M5 15h14', // Fifths
  'M5 7h14M5 12h14M5 17h14', // Triad
  'M5 5h14M5 12h14M5 19h14', // Spread
];
const STYLE_ICONS = [
  'M4 17c4-11 12-11 16 0', // Classical
  'M12 4v16M4 12h16M7 7l10 10M17 7L7 17', // Pop
  'M5 12c2-3 5-3 7 0s5 3 7 0', // Intimate
  'M4 16l6-9 4 5 6-8', // Belt
  'M4 15c3 0 4-8 8-8s5 10 8 3', // Soul
  'M13 3L5 14h6l-1 7 9-11h-6z', // Rock
  'M4 16h5V9h6v7h5', // Tuned
  'M4 15l5-5 4 3 7-7', // Country
  'M4 12h16', // Flat
  'M4 6h16v10H9l-5 4z', // Spoken
];
/** @param {{ id: string }} q @param {number} value */
const choiceIcon = (q, value) => {
  if (q.id === 'filter.type') {
    const D = W.S88D;
    return D?.filterIconSvg ? h('span', { class: 'vp-ico fb-ico', 'aria-hidden': 'true', html: D.filterIconSvg(value, 22, 16) }) : null;
  }
  if (q.id === 'voice.singer') return rangeIcon([3.5, 6, 8.5, 11.5, 14, 16.5][value] ?? 10);
  if (q.id === 'voice.type') {
    if (value < 4) return rangeIcon([16, 12, 8, 4][value] ?? 10);
    if (value === 4) return path('M5 6h14v12H5zM9 11h.01M15 11h.01M9 15h6'); // Robot
    if (value === 5) return path('M4 9q4-3 8 0t8 0M4 15q4-3 8 0t8 0'); // Whisper
    return null;
  }
  if (q.id === 'voice.harmony') return HARMONY_ICONS[value] ? path(HARMONY_ICONS[value]) : null;
  if (q.id === 'voice.mixed') return value ? svg('<path d="M5 7h6M13 17h6" stroke-width="2.4"/><path d="M5 17h6M13 7h6" opacity=".25" stroke-width="1.4"/>') : svg('<path d="M5 12h6M13 12h6" stroke-width="2.4"/>');
  if (q.id === 'voice.style') return STYLE_ICONS[value] ? path(STYLE_ICONS[value]) : null;
  return null;
};

const openStrips = new Set();
/** @type {Record<string, string>} */
const ICON_MAP = {
  a: 'attack', d: 'decay', s: 'hold', r: 'release', res: 'edge', cut: 'sweep',
  pan: 'sides', vel: 'touch', level: 'level', ring: 'breath', breath: 'breath', stage: 'wide',
  detune: 'apart', vib: 'depth', vibDelay: 'clock', scatter: 'clock', drive: 'drive', age: 'grit', glide: 'bend',
  fshape: 'edge', keytrack: 'edge', fenv: 'edge', vibRate: 'sweep', coarse: 'fork', fine: 'fork',
  blend: 'people', harmony: 'people', mixed: 'people',
};
const cubeSvg = () => svg('<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5"/>', 16, 16);

const attachHint = (/** @type {HTMLElement} */ el, /** @type {string} */ text) => {
  if (!el || !text) return;
  el.setAttribute?.('aria-description', text);
  el.addEventListener?.('pointerenter', () => { W.S88Hint?.show?.(el); });
};

const panel = (g, /** @type {number} */ t, besidePrimary = false) => {
  const tr = S().tracks[t];
  if (!tr) return [];
  W.S88Rooms?.need('kit/voice-lab.css').catch(error => W.S88Host.say(error.message));
  const patchNow = () => S().tracks[t]?.patch ?? tr.patch;
  const p = tr.patch, ops = M.layers(p), k = ops.indexOf(M.singerOf(p) || ops.find(x => x?.type === 'VOICE'));
  const o = ops[k] || {}, isSinger = M.singerOf(p) === o, isTract = o.engine === 1, isLegacy = !isSinger && !isTract;
  const act = (/** @type {string} */ id, /** @type {CommandArgs} */ a, /** @type {boolean} */ merge = false) => { A.U.track = t; return g.act(id, a || {}, merge); };
  const was = A.U.track;
  let rows;
  try { A.U.track = t; rows = settings(tr, k); } finally { A.U.track = was; }
  const paint = () => g.paint?.();
  const hear = () => { if (!g.playing?.()) g.hearSoon?.(t); };
  const openCube = (split = false) => {
    if (split) act('stage.split', { t });
    if (g.U) { g.U.shut = false; g.U.bus = ''; g.U.tab = 'mix'; g.U.stage = true; g.U.stageMode = 'cube'; }
    paint();
  };
  /** @param {string} id @param {string | Node | (string | Node)[]} text @param {string} help @param {(ev: MouseEvent) => void} go @param {Record<string, string>} [extra] */
  const button = (id, text, help, go, extra) => {
    const b = h('button', { type: 'button', 'data-k': id, class: 'pl-b', title: help, onclick: go, ...extra }, text);
    attachHint(b, help);
    return b;
  };
  /** @param {VocalRow} q */
  const rowId = q => 'vocal.' + q.id + '.' + (q.args.where || '') + (q.args.key ?? q.args.src ?? k);
  /** @param {string} id @param {string} [key] @param {string} [where] */
  const by = (id, key, where) => rows.find(q => q.id === id && (!key || q.args.key === key) && (!where || q.args.where === where));
  /** @param {string} sec */
  const bySection = sec => rows.filter(q => q.section === sec);

  /** @param {VocalRow | undefined} q */
  const barOf = q => {
    if (!q || !W.S88Controls?.control) return null;
    const id = rowId(q), ctlKey = q.args.key || q.id.split('.')[1] || '';
    /** @param {number} v @param {boolean} [drag] */
    const set = (v, drag) => { act(q.id, argsFor(q, v), drag); hear(); };
    const el = W.S88Controls.control({ ...q, label: q.label, id, k: ctlKey,
      icon: ICON_MAP[ctlKey] || (q.id === 'mod.wire' ? 'wave' : 'person'),
      up: false, mid: q.min < 0, about: q.help, set, done: paint });
    attachHint(el, q.help);
    return el;
  };
  /** @param {VocalRow | undefined} q */
  const pickOf = q => {
    if (!q || !q.choices) return null;
    const id = rowId(q), set = (/** @type {number} */ v) => { act(q.id, argsFor(q, v)); hear(); paint(); };
    const group = h('div', { class: 'vp-pick vl-choices', role: 'group', 'aria-label': q.label },
      h('b', null, q.label),
      q.choices.map(([value, text]) => {
        const pic = choiceIcon(q, value);
        return button(id + '.' + value, pic ? [pic, h('span', null, text)] : text, q.help || '', () => {
          if (value !== q.value) set(value);
        }, { 'aria-pressed': String(value === q.value) });
      }));
    attachHint(group, q.help);
    return group;
  };
  /** @param {(HTMLElement | null)[]} items */
  const pairGrid = items => {
    const list = items.filter(Boolean);
    return list.length ? h('div', { class: 'vl-pair' }, list) : null;
  };

  // ---- Card 1: Voice Lab (Tract & Voice)
  const tractBody = () => {
    const engineRow = by('voice.engine');
    const modeSet = (/** @type {number} */ v) => { if (o.engine !== v) { act('voice.engine', { k, value: v }); hear(); paint(); } };
    const modeItems = [
      { value: 6, label: msg('voicelab-mode-singer') },
      { value: 1, label: msg('voicelab-mode-tract') },
    ];
    const engine = button('vocal.engine.' + t, [
      msg('voicelab-engine', { engine: modeItems.find(m => m.value === o.engine)?.label || msg(ENGINE_KEYS[o.engine] || 'vocal-sound') }),
      icon('down', 12)
    ], engineRow?.help || '', () => P.menu(engine, modeItems.map(m => ({
      label: m.label, on: o.engine === m.value, go: () => modeSet(m.value)
    })), { label: msg('vocal-sound') }), { class: 'pl-b vl-engine', 'aria-haspopup': 'menu' });
    const legacy = isLegacy && h('div', { class: 'vl-legacy' },
      h('span', null, msg('voicelab-legacy-note', { engine: msg(ENGINE_KEYS[o.engine] || 'vocal-sound') })),
      button('vocal.legacy.switch', msg('voicelab-legacy-switch'), engineRow?.help || '', () => modeSet(6)));

    const tract = W.S88TractBox?.tract ? W.S88TractBox.tract({
      track: t, engine, operator: k, singer: isSinger,
      read: () => {
        const cur = M.layers(patchNow())[k] || {};
        const defLen = M.VOICE_LEN?.[cur.voiceType ?? 1] || 16.5;
        const singerNow = M.singerOf(patchNow()) === cur;
        return {
          pos: cur.pos ?? 64, posY: cur.posY ?? 64, pull: cur.vsq ?? 0, nasal: cur.nasal ?? 0,
          len: cur.len || defLen, customLen: !!cur.len,
          larynxX: singerNow ? clamp((cur.breath ?? 50) / 100, 0, 1) : clamp(((cur.rd ?? 1) - 0.3) / 2.4, 0, 1),
          larynxLabel: singerNow ? msg('voicelab-breath-level', { amount: Math.round(cur.breath ?? 50) }) : msg('voicelab-rd', { value: (cur.rd ?? 1).toFixed(2) }),
          path: cur.morph?.stages?.length ? cur.morph : null,
        };
      },
      setSquare: (x, y, merge, pull) => {
        act('voice.square', { x, y }, merge);
        if (pull != null) act('voice.pull', { k, value: pull }, merge);
        hear();
      },
      setNasal: (value, merge) => { act('voice.nasal', { k, value }, merge); hear(); },
      setLarynx: (len, xFrac, merge) => {
        act('voice.length', { k, value: len }, merge);
        if (M.singerOf(patchNow()) === M.layers(patchNow())[k]) act('voice.breath', { k, value: Math.round(xFrac * 100) }, merge);
        else act('voice.rd', { k, value: +(0.3 + xFrac * 2.4).toFixed(2) }, merge);
        hear();
      },
      resetLarynx: () => {
        const cur = M.layers(patchNow())[k] || {};
        act('voice.length', { k, value: M.VOICE_LEN?.[cur.voiceType ?? 1] || 16.5 });
        hear(); paint();
      },
      onResetShape: () => { act('voice.pull', { k, value: 0 }); act('voice.nasal', { k, value: 0 }); hear(); paint(); },
      onAimPoint: (x, y) => { act('voice.aimPoint', { x, y }); hear(); paint(); },
      onPathToggle: () => { act('voice.pathOn', {}); paint(); },
      onPathClear: () => { act('voice.pathClear', {}); paint(); },
      speech: () => M.speechNow,
      playing: () => !!W.S88App?.playing?.(),
      done: paint,
    }) : null;

    return h('div', { class: 'vp-stack', 'data-scroll': 'vocal.' + t + '.0' },
      !tract && engine, legacy,
      tract,
      pickOf(by('voice.singer') || by('voice.type')),
      pairGrid([
        barOf(by('voice.singers')),
        barOf(by('voice.effort')),
        barOf(by('voice.cons')),
        barOf(by('voice.breath')),
        barOf(by('voice.ring')),
      ]));
  };

  // ---- Card 2: Expression & Ensemble
  const expressionBody = () => {
    const id = 'vocal.' + t + '.expr';
    const vibDepth = barOf(by('voice.vib')), vibRate = barOf(by('voice.vibRate')), vibDelay = barOf(by('voice.vibDelay'));
    const vibKey = 'vib:' + t, vibOpen = openStrips.has(vibKey);
    const vibWidget = vibDepth && typeof W.S88TractBox?.vibrato === 'function' && typeof W.S88Plain?.strip === 'function'
      ? [W.S88TractBox.vibrato({ label: msg('vocal-vibrato'), depth: vibDepth, rate: vibRate, delay: vibDelay, open: vibOpen,
          flip: () => { if (vibOpen) openStrips.delete(vibKey); else openStrips.add(vibKey); paint(); } }),
        vibOpen && pairGrid([vibDepth, vibRate, vibDelay])]
      : pairGrid([vibDepth, vibRate, vibDelay]);

    const groupRows = bySection(msg('vocal-group'));
    const widthBar = barOf(by('voice.stage')), timeBar = barOf(by('voice.scatter'));
    const stgKey = 'stage:' + t, stgOpen = openStrips.has(stgKey);
    const stageWidget = groupRows.length && widthBar && timeBar && typeof W.S88TractBox?.stage === 'function' && typeof W.S88Plain?.strip === 'function'
      ? [W.S88TractBox.stage({ label: msg('vocal-group'), singers: o.choir || 2, width: widthBar, timing: timeBar, open: stgOpen,
          flip: () => { if (stgOpen) openStrips.delete(stgKey); else openStrips.add(stgKey); paint(); } }),
        stgOpen && pairGrid([widthBar, timeBar])]
      : pairGrid([widthBar, timeBar]);

    const splitBtn = groupRows.length > 0 && button('vocal.split.cube', [cubeSvg(), h('span', null, msg('voicelab-split-cube'))],
      msg('voicelab-split-cube-about'), () => openCube(true), { class: 'pl-b pl-q vl-split-btn' });

    return h('div', { class: 'vp-stack', 'data-scroll': id },
      pickOf(by('voice.style')),
      pairGrid([barOf(by('voice.phrasing')), barOf(by('patch.value', 'glide'))]),
      ...(Array.isArray(vibWidget) ? vibWidget : [vibWidget]),
      groupRows.length > 0 && h('h4', { class: 'vl-subhead' }, msg('vocal-group')),
      ...(groupRows.length > 0 ? (Array.isArray(stageWidget) ? stageWidget : [stageWidget]) : []),
      groupRows.length > 0 && pickOf(by('voice.harmony')),
      groupRows.length > 0 && pickOf(by('voice.mixed')),
      groupRows.length > 0 && pairGrid([barOf(by('voice.blend')), barOf(by('op.value', 'detune'))]),
      splitBtn);
  };

  // ---- Card 3: Filter & Envelopes
  const envStrip = (/** @type {string} */ where, /** @type {string} */ secLabel, /** @type {string} */ color) => {
    const eRows = bySection(secLabel);
    if (!eRows.length) return null;
    const parts = { a: barOf(by('env.value', 'a', where)), d: barOf(by('env.value', 'd', where)),
      s: barOf(by('env.value', 's', where)), r: barOf(by('env.value', 'r', where)) };
    const envKey = where + ':' + t, isOpen = openStrips.has(envKey);
    const place = { t, pad: null, which: where === 'menv' ? 'menv' : 'op' + k };
    if (W.S88EnvelopeBox?.ready && W.S88EnvelopeBox?.strip) {
      const strip = W.S88EnvelopeBox.strip(place, { parts, open: isOpen, color,
        flip: () => { if (isOpen) openStrips.delete(envKey); else openStrips.add(envKey); paint(); } });
      return [strip, isOpen && pairGrid([parts.a, parts.d, parts.s, parts.r])];
    }
    return [h('h4', { class: 'vl-subhead' }, secLabel), pairGrid([parts.a, parts.d, parts.s, parts.r])];
  };

  const filterBody = () => {
    const id = 'vocal.' + t + '.filter';
    const fRow = by('filter.type');
    const fType = M.FILTERS.includes(p.filter) ? M.FILTERS.indexOf(p.filter) : p.filter | 0;
    const cutBar = barOf(by('patch.value', 'cut')), resBar = barOf(by('patch.value', 'res'));
    const shapeBar = barOf(by('patch.value', 'fshape')), followBar = barOf(by('patch.value', 'keytrack')), fenvBar = barOf(by('patch.value', 'fenv'));
    const lfoBars = rows.filter(q => q.id === 'mod.wire').map(barOf);
    const hasFilterBox = !!(W.S88FilterBox?.ready && W.S88ShapeBox?.headed && W.S88Controls?.response && W.S88Plain?.strip);

    let filterHead = null;
    if (hasFilterBox && fType > 0 && cutBar) {
      const fKey = 'flt:' + t, fOpen = openStrips.has(fKey);
      const parts = { cut: cutBar, ...(resBar && { res: resBar }) };
      const resp = W.S88Controls.response(parts, { label: msg('vocal-filter'), color: W.S88Controls.HUES?.tone || '#2c7e62',
        open: fOpen, flip: () => { if (fOpen) openStrips.delete(fKey); else openStrips.add(fKey); paint(); }, keys: ['cut', 'res'], lines: true },
        () => [M.FILTERS.includes(patchNow().filter) ? M.FILTERS.indexOf(patchNow().filter) : patchNow().filter | 0, patchNow().fshape ?? 64]);
      W.S88ShapeBox.headed(resp, W.S88FilterBox.kind(['tracks', t, 'patch'], 'filter'));
      resp.rise?.(2);
      filterHead = [resp, fOpen && pairGrid([cutBar, resBar])];
    } else {
      const picker = fRow && h('div', { class: 'vp-field' },
        h('label', { class: 'vl-subhead', for: rowId(fRow) }, msg('voicelab-filter-type')),
        h('select', { id: rowId(fRow), class: 'vl-select', 'aria-label': msg('voicelab-filter-type'), value: String(fType),
          onchange: e => { act('filter.type', { which: 1, value: +e.target.value }); hear(); paint(); } },
          fRow.choices.map(([v, text]) => h('option', { value: String(v), selected: v === fType }, text))));
      if (fRow) attachHint(picker, fRow.help);
      filterHead = [picker, pairGrid([cutBar, resBar])];
    }

    const menv = envStrip('menv', msg('vocal-filter-envelope'), '#2c7e62');
    const opEnv = envStrip('op', msg('vocal-volume-envelope'), '#bd3783');
    const grit = pairGrid([barOf(by('patch.value', 'age')), barOf(by('patch.value', 'drive'))]);

    return h('div', { class: 'vp-stack', 'data-scroll': id },
      ...(Array.isArray(filterHead) ? filterHead : [filterHead]),
      pairGrid([shapeBar, followBar, fenvBar]),
      ...(menv || []),
      lfoBars.length > 0 && h('h4', { class: 'vl-subhead' }, msg('voicelab-lfo-hint')),
      lfoBars.length > 0 && h('div', { class: 'vl-lfo-row' }, lfoBars),
      ...(opEnv || []),
      grit);
  };

  // ---- Card 4: Output & Tuning
  const outputBody = () => h('div', { class: 'vp-stack', 'data-scroll': 'vocal.' + t + '.out' },
    pairGrid([barOf(by('op.value', 'level')), barOf(by('op.value', 'pan')), barOf(by('op.value', 'vel'))]),
    pairGrid([barOf(by('voice.coarse')), barOf(by('voice.fine'))]));

  const firstName = !besidePrimary ? g.nice(p.name || tr.name) : msg('vocal-singer');
  const firstCard = {
    id: 'vocal.' + t + '.0',
    title: !besidePrimary && W.S88InstrumentName?.button(t, firstName, 'voice'),
    name: firstName,
    cls: 'vp vl-card',
    icon: 'voice',
    actsW: 210,
    acts: [
      button('vocal.hear', [icon('play', 16), msg('vocal-hear')], msg('vocal-hear-about'), () => listen(g, t), { onmousedown: e => e.preventDefault() }),
      button('vocal.cube', [cubeSvg(), msg('voicelab-cube-btn')], msg('voicelab-cube-about'), () => openCube(false)),
      button('instrument.menu', icon('more', 18), msg('daw-menu-for', { name: p.name }),
        e => P.menu(e.currentTarget, W.S88DawVoice.items(g, t, e.currentTarget)), { 'aria-label': msg('daw-menu-for', { name: p.name }) }),
    ],
    sections: [{ w: [3, 3, 4], fits: true, body: tractBody }],
  };
  const exprCard = { id: 'vocal.' + t + '.expr', name: msg('voicelab-card-expression'), cls: 'vp vl-card', icon: 'curve', sections: [{ w: [3, 3, 4], fits: true, body: expressionBody }] };
  const filterCard = { id: 'vocal.' + t + '.filter', name: msg('voicelab-card-filter'), cls: 'vp vl-card', icon: 'curve', sections: [{ w: [3, 3, 4], fits: true, body: filterBody }] };
  const outputCard = { id: 'vocal.' + t + '.out', name: msg('voicelab-card-output'), cls: 'vp vl-card', icon: 'volume', sections: [{ w: [3, 3, 4], fits: true, body: outputBody }] };
  const [many, words] = W.S88DawLyrics(g, t, act);
  return [firstCard, words, many, exprCard, filterCard, outputCard].filter(Boolean);
};

W.S88DawSinger = { panel, settings, argsFor, phrase, listen };
})();
