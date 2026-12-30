// THE VOICE'S PANEL: the cards of a track that sings (docs/SINGER.md). The drawer asks for them (ui/daw.js, ui/daw-devices.js),
// and this script is not loaded before then.
//   S88DawSinger.panel(g, t)       the cards: who sings and how, the words, the filter, the level
//   S88DawSinger.settings(tr, k)   what is on them: a command, its range and its help for each control
//   S88DawSinger.phrase(g, t)      what Hear plays: this section, or a short example
(function () {
'use strict';
const msg = window.S88L10n.t, Units = window.S88Units;
const M = window.S88, A = window.S88App, P = window.S88Plain, { h, icon } = P;
const S = () => M.song, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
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
const word = name => msg(VOCAL_WORDS[name.toLowerCase().replaceAll(' ', '-')] || 'vocal-voice');
const settings = (tr, k) => {
  const p = tr.patch, o = M.layers(p)[k], singer = M.singerOf(p) === o, group = o.choir > 1;
  const C = window.S88C, rows = [];
  const add = (section, label, id, args, extra = {}) => {
    const d = C.describe(id, args), range = C.range(id, args);
    const path = C.get(id)?.value?.path?.(C.ctx(), args);
    const song = path?.join('.');
    const row = { section, label, id, args, song, value: d.value, ...range, ...extra };
    const hk = VOCAL_HELP[(args.key || id.split('.')[1]).toLowerCase()];
    row.help = hk ? msg(hk) : '';
    if (!row.choices) row.value = clamp(row.value, row.min, row.max);
    rows.push(row);
  };
  const rest = singer && M.singerRest(o.singer);
  const defaults = singer ? { cons: rest.cons, breath: rest.breath, ring: rest.singRing,
    vib: 0, vibDelay: rest.vibDelay } : {};
  const voice = (section, label, key, extra) => add(section, label, 'voice.' + key, { k }, {
    ...(key in defaults ? { def: defaults[key] } : {}),
    ...(singer && key === 'cons' ? { max: 100 } : {}), ...extra
  });
  const options = ids => ids.map((id, i) => [i, msg(id)]);
  const who = msg('vocal-singer'), how = msg('vocal-delivery'), tone = msg('vocal-tone'), level = msg('vocal-level');
  voice(who, msg('vocal-sound'), 'engine', { choices: options(['vocal-chip', 'vocal-tube', 'vocal-grains', 'vocal-cube', 'vocal-neural', 'vocal-sung', 'vocal-singer']) });
  if (singer) voice(who, msg('vocal-voice'), 'singer', { choices: M.SINGERS.map((s, i) => [i, word(s.name)]) });
  else voice(who, msg('vocal-voice'), 'type', { choices: M.VOICE_TYPES.flatMap((_, i) => i < 5 || i === o.voiceType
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
      voice(vib, msg('vocal-rate'), 'vibRate', { format: v => Units.hz(v) });
      voice(vib, msg('vocal-delay'), 'vibDelay', { format: v => Units.ms(v) });
    }
  }
  if (singer || o.engine !== 5) voice(tone, singer ? msg('vocal-air') : msg('vocal-ring'), 'ring');
  // The command also serves sound design (four octaves). Keep the singing
  // slider within an octave, extending it to show an existing wider setting.
  voice(tone, msg('vocal-transpose'), 'coarse', { min: Math.min(-12, o.singCoarse || 0), max: Math.max(12, o.singCoarse || 0),
    format: v => Units.semitones(v, { sign: true }) });
  voice(tone, msg('vocal-fine-tune'), 'fine', { format: v => Units.cents(v) });

  if (!singer) {
    add(how, msg('vocal-glide'), 'patch.value', { key: 'glide' }, { format: v => Units.ms(v) });
    add(tone, msg('vocal-age'), 'patch.value', { key: 'age' });
    add(tone, msg('vocal-drive'), 'patch.value', { key: 'drive' });
  }
  const envelope = (section, where) => {
    for (const [key, id] of [['a', 'vocal-attack'], ['d', 'vocal-decay'], ['s', 'vocal-sustain'], ['r', 'vocal-release']]) {
      const max = where === 'menv' ? 10000 : 60000;
      add(section, msg(id), 'env.value', { where, k, key }, key === 's' ? {} : {
        format: v => Units.ms(v), curve: { from: v => Math.sqrt(v / max), to: f => f * f * max }
      });
    }
  };
  const filter = msg('vocal-filter'), patch = (label, key, extra) => add(filter, label, 'patch.value', { key }, extra);
  const type = M.FILTERS.includes(p.filter) ? M.FILTERS.indexOf(p.filter) : p.filter | 0;
  const choices = M.FILTERS.map((name, i) => [i, window.S88L10n.fromKey('filter-type-' + window.S88Settings.filterKey(name))]);
  rows.push({ section: filter, label: msg('vocal-type'), id: 'filter.type', args: { which: 1 }, choices, value: type, help: msg('vocal-help-filter') });
  if (type && M.filterUses(type, 'cutoff')) patch(msg('vocal-cutoff'), 'cut', { format: v => Units.hz(20 * 2 ** (9.8 * v / 127)) });
  if (type && M.filterUses(type, 'res')) patch(msg('vocal-resonance'), 'res');
  if (type && M.filterUses(type, 'shape')) patch(window.S88Settings.shapeName(type), 'fshape');
  if (type && M.filterUses(type, 'cutoff')) {
    patch(msg('vocal-key-follow'), 'keytrack');
    patch(msg('vocal-envelope'), 'fenv');
    if (p.fenv && !p.menv?.pts?.length) envelope(msg('vocal-filter-envelope'), 'menv');
    const modSec = msg('vocal-cutoff-modulation');
    for (let i = 1; i <= 4; i++) {
      const label = msg('drone-lab-lfo-number',{index:i});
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
const argsFor = (row, v) => ({ ...row.args, [row.field || 'value']: v });

let audition = 0;
function phrase(g, t) {
  const tr = (M.txPlayed?.(S()) || S()).tracks[t], sample = window.S88Audition.sung(), solo = sample.tracks[0];
  const section = window.S88DawLyrics.section(t) ?? g.U.k;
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
async function listen(g, t) {
  const turn = ++audition, id = 'vocal.' + turn;
  try {
    await window.S88DawLyrics.flush();
    if (turn !== audition) return;
    const s = phrase(g, t);
    if (!window.S88Web) {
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
    const player = window.S88Audition.page;
    if (!await player.play(id, s)) return;
    setTimeout(() => { if (player.on === id) player.stop(); }, 32 * 15000 / s.bpm + 300);
  } catch (e) { g.say(e.message); }
}

const openTips = new Set();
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
const ENGINE_ICONS = [
  'M7 7h10v10H7zM9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4', // Chip
  'M3 9c5-3 13-3 18 0M3 15c5 3 13 3 18 0M3 9v6M21 9v6', // Tube
  'M5 10v4M9 6v12M13 9v6M17 5v14M20 10v4', // Grains
  'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12l-8-4.5M12 12v9', // Cube
  'M6 7a2 2 0 1 0 0 .01M6 17a2 2 0 1 0 0 .01M18 12a2 2 0 1 0 0 .01M8 8l8 3M8 16l8-3', // Neural
  'M9 17a2.5 2.5 0 1 1 0-.01V6l9-2v10a2.5 2.5 0 1 1 0-.01', // Sung
  'M12 3a3.5 3.5 0 0 0-3.5 3.5v5a3.5 3.5 0 0 0 7 0v-5A3.5 3.5 0 0 0 12 3zM5 11a7 7 0 0 0 14 0M12 18v3', // Singer
];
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
    const D = window.S88D;
    return D?.filterIconSvg ? h('span', { class: 'vp-ico fb-ico', 'aria-hidden': 'true', html: D.filterIconSvg(value, 22, 16) }) : null;
  }
  if (q.id === 'voice.engine') return ENGINE_ICONS[value] ? path(ENGINE_ICONS[value]) : null;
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

const panel = (g, t, besidePrimary = false) => {
  const tr = S().tracks[t], p = tr.patch, ops = M.layers(p), k = ops.indexOf(M.singerOf(p) || ops.find(x => x?.type === 'VOICE'));
  const act = (id, a, merge) => { A.U.track = t; return g.act(id, a || {}, merge); };
  const was = A.U.track;
  let rows;
  try { A.U.track = t; rows = settings(tr, k); } finally { A.U.track = was; }
  const button = (id, text, help, go, extra) => h('button', { type: 'button', 'data-k': id, class: 'pl-b', title: help, onclick: go, ...extra }, text);
  const hear = () => { if (!g.playing()) g.hearSoon(t); };
  const make = q => {
    const label = q.label;
    const id = 'vocal.' + q.id + '.' + (q.args.where || '') + (q.args.key ?? q.args.src ?? k);
    const set = (v, drag) => { act(q.id, argsFor(q, v), drag); hear(); };
    const tip = h('p', { hidden: !openTips.has(id), class: 'vp-tip' }, q.help);
    const help = button(id + '.help', 'ⓘ', q.help, e => {
      tip.hidden = !tip.hidden;
      if (tip.hidden) openTips.delete(id); else openTips.add(id);
      e.currentTarget.setAttribute('aria-expanded', String(!tip.hidden));
    }, { class: 'vp-info', 'aria-label': label + '. ' + q.help, 'aria-expanded': String(!tip.hidden) });
    const pick = ([value, text]) => {
      const pic = choiceIcon(q, value);
      return button(id + '.' + value, pic ? [pic, h('span', null, text)] : text, q.help, () => {
        if (value !== q.value) { set(value); g.paint(); }
      }, { 'aria-pressed': String(value === q.value) });
    };
    const more = q.id === 'filter.type';
    const ctlKey = q.args.key || q.id.split('.')[1];
    const field = q.choices ? h('div', { class: 'vp-pick' + (more ? ' vp-filters' : ''), role: 'group', 'aria-label': label }, h('b', null, label),
      q.choices.filter(([v]) => !more || v < 7 || v === q.value).map(pick),
      more && h('details', null, h('summary', null, msg('vocal-more-filters')),
        h('div', { class: 'vp-pick vp-filters' }, q.choices.slice(7).filter(([v]) => v !== q.value).map(pick)))) :
      window.S88Controls.control({ ...q, label, id, k: ctlKey, icon: ({
        a: 'attack', d: 'decay', s: 'hold', r: 'release', res: 'edge', cut: 'sweep',
        pan: 'sides', vel: 'touch', level: 'level', ring: 'breath', breath: 'breath', stage: 'wide',
        detune: 'apart', vib: 'depth', vibDelay: 'clock', scatter: 'clock', drive: 'drive', age: 'grit', glide: 'bend',
        fshape: 'edge', keytrack: 'edge', fenv: 'edge', vibRate: 'sweep', coarse: 'fork', fine: 'fork',
        blend: 'people', harmony: 'people', mixed: 'people',
      })[ctlKey] || (q.id === 'mod.wire' ? 'wave' : 'person'),
        up: false, mid: q.min < 0, about: q.help, set, done: g.paint });
    return h('div', { class: 'vp-field' }, field, help, tip);
  };
  const levelSec = msg('vocal-level');
  const cards = [...new Set(rows.map(q => q.section))].map((section, i) => {
    const id = 'vocal.' + t + '.' + i, first = !i;
    const name = first && !besidePrimary ? g.nice(p.name || tr.name) : section;
    return { id, title: first && !besidePrimary && window.S88InstrumentName?.button(t, name, 'voice'), name, cls: 'vp', icon: first ? 'voice' : section === levelSec ? 'volume' : 'curve',
      actsW: first ? 132 : 0, acts: first ? [
        button('vocal.hear', [icon('play', 16), msg('vocal-hear')], msg('vocal-hear-about'), () => listen(g, t), { onmousedown: e => e.preventDefault() }),
        button('instrument.menu', icon('more', 18), msg('daw-menu-for', { name: p.name }), e => P.menu(e.currentTarget, window.S88DawVoice.items(g, t, e.currentTarget)), { 'aria-label': msg('daw-menu-for', { name: p.name }) })
      ] : [],
      sections: [{ w: [3, 3, 4], fits: true, body: () => h('div', { class: 'vp-stack', 'data-scroll': id },
        rows.filter(q => q.section === section).map(make)) }] };
  });
  const [many, words] = window.S88DawLyrics(g, t, act);
  return [cards[0], words, many, ...cards.slice(1)].filter(Boolean);
};

window.S88DawSinger = { panel, settings, argsFor, phrase, listen };
})();
