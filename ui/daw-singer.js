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
const word = name => msg('vocal-' + name.toLowerCase().replaceAll(' ', '-'));
const settings = (tr, k) => {
  const p = tr.patch, o = M.layers(p)[k], singer = M.singerOf(p) === o, group = o.choir > 1;
  const C = window.S88C, rows = [];
  const add = (section, label, id, args, extra = {}) => {
    const d = C.describe(id, args), range = C.range(id, args);
    const path = C.get(id)?.value?.path?.(C.ctx(), args);
    const song = path?.join('.');
    const row = { section, label, id, args, song, value: d.value, ...range, ...extra };
    row.help = msg('vocal-help-' + (args.key || id.split('.')[1]).toLowerCase());
    if (!row.choices) row.value = clamp(row.value, row.min, row.max);
    rows.push(row);
  };
  // Match the vowel bands in the singing line for older continuous values.
  const vowel = o.vowel || 0;
  const selected = vowel < -50 ? -100 : vowel < 0 ? -50 : vowel > 50 ? 100 : vowel > 0 ? 50 : 0;
  const rest = singer && M.singerRest(o.singer);
  const defaults = singer ? { cons: rest.cons, breath: rest.breath, ring: rest.singRing,
    vib: 0, vibDelay: rest.vibDelay } : {};
  const voice = (section, label, key, extra) => add(section, label, 'voice.' + key, { k }, {
    ...(key in defaults ? { def: defaults[key] } : {}),
    ...(singer && key === 'cons' ? { max: 100 } : {}), ...extra
  });
  const options = names => names.map((name, i) => [i, word(name)]);
  const who = 'Singer', how = 'Delivery', tone = 'Tone', level = 'Level';
  voice(who, 'Sound', 'engine', { choices: options(['Chip', 'Tube', 'Grains', 'Cube', 'Neural', 'Sung', 'Singer']) });
  if (singer) voice(who, 'Voice', 'singer', { choices: options(M.SINGERS.map(s => s.name)) });
  else voice(who, 'Voice', 'type', { choices: M.VOICE_TYPES.flatMap((_, i) => i < 5 || i === o.voiceType
    ? [[i, msg('vocal-character-' + i)]] : []) });
  if (tr.manyVoices?.how !== 'DOUBLE') voice(who, 'Singers', 'singers', { max: singer ? 8 : 4 });
  if (group) {
    if (tr.manyVoices?.how !== 'DOUBLE') {
      voice('Group', 'Harmony', 'harmony', { choices: options(['Unison', 'Octaves', 'Fifths', 'Triad', 'Spread']) });
      if (singer) voice('Group', 'Voices', 'mixed', { choices: options(['Same', 'Mixed']) });
    }
    voice('Group', 'Timing', 'scatter', { max: singer ? 50 : 100 });
    voice('Group', 'Blend', 'blend');
    voice('Group', 'Width', 'stage', { max: singer ? 50 : 100 });
    add('Group', 'Detune', 'op.value', { k, key: 'detune' });
  }
  const profile = o.voice || M.VOICES[o.voiceType ?? 1];
  const classic = (o.voiceType ?? 1) < 4 && !profile?.buzz && !profile?.unvoiced;
  if (singer) voice(how, 'Phrasing', 'phrasing');
  else if (classic) voice(how, 'Style', 'style', { choices: options(['Classical', 'Pop', 'Intimate', 'Belt', 'Soul', 'Rock', 'Tuned', 'Country', 'Flat', 'Spoken']) });
  const plain = (classic && o.style >= 8) || profile?.buzz || profile?.unvoiced;
  if (o.engine !== 4) voice(how, 'Consonants', 'cons');
  voice(how, 'Effort', 'effort');
  if (singer || !plain) voice(how, 'Breath', 'breath');
  if (singer || (!plain && !profile?.snap && profile?.vibDepth !== 0)) {
    voice('Vibrato', 'Depth', 'vib');
    if (p.speech.vib) {
      voice('Vibrato', 'Rate', 'vibRate', { format: v => Units.hz(v) });
      voice('Vibrato', 'Delay', 'vibDelay', { format: v => Units.ms(v) });
    }
  }
  if (o.engine !== 4) voice(tone, 'Vowel', 'vowel', singer
    ? { value: selected, choices: [[-100, word('Ee')], [-50, word('Eh')], [0, word('Words')], [50, word('Oh')], [100, word('Oo')]] }
    : { min: -64, max: 64 });
  if (singer || o.engine !== 5) voice(tone, singer ? 'Air' : 'Ring', 'ring');
  // The command also serves sound design (four octaves). Keep the singing
  // slider within an octave, extending it to show an existing wider setting.
  voice(tone, 'Transpose', 'coarse', { min: Math.min(-12, o.singCoarse || 0), max: Math.max(12, o.singCoarse || 0),
    format: v => Units.semitones(v, { sign: true }) });
  voice(tone, 'Fine tune', 'fine', { format: v => Units.cents(v) });

  if (!singer) {
    add(how, 'Glide', 'patch.value', { key: 'glide' }, { format: v => Units.ms(v) });
    add(tone, 'Age', 'patch.value', { key: 'age' });
    add(tone, 'Drive', 'patch.value', { key: 'drive' });
  }
  const envelope = (section, where) => {
    for (const [key, label] of Object.entries({ a: 'Attack', d: 'Decay', s: 'Sustain', r: 'Release' })) {
      const max = where === 'menv' ? 10000 : 60000;
      add(section, label, 'env.value', { where, k, key }, key === 's' ? {} : {
        format: v => Units.ms(v), curve: { from: v => Math.sqrt(v / max), to: f => f * f * max }
      });
    }
  };
  const filter = 'Filter', patch = (label, key, extra) => add(filter, label, 'patch.value', { key }, extra);
  const type = M.FILTERS.includes(p.filter) ? M.FILTERS.indexOf(p.filter) : p.filter | 0;
  const choices = M.FILTERS.map((name, i) => [i, msg('filter-type-' + window.S88Settings.filterKey(name))]);
  rows.push({ section: filter, label: 'Type', id: 'filter.type', args: { which: 1 }, choices, value: type, help: msg('vocal-help-filter') });
  if (type && M.filterUses(type, 'cutoff')) patch('Cutoff', 'cut', { format: v => Units.hz(20 * 2 ** (9.8 * v / 127)) });
  if (type && M.filterUses(type, 'res')) patch('Resonance', 'res');
  if (type && M.filterUses(type, 'shape')) patch(window.S88Settings.shapeName(type), 'fshape');
  if (type && M.filterUses(type, 'cutoff')) {
    patch('Key follow', 'keytrack');
    patch('Envelope', 'fenv');
    if (p.fenv && !p.menv?.pts?.length) envelope('Filter envelope', 'menv');
    for (let i = 1; i <= 4; i++) {
      const label = msg('drone-lab-lfo-number',{index:i});
      const src = M.MOD_SRCS.indexOf('LFO ' + i);
      const route = p.mod.find(r => r.src === src && M.destId(r.dst) === 'CUTOFF');
      if (route?.via || !C.can('mod.wire', { src, dst: 'CUTOFF', amt: 1 })) continue;
      const slot = route ? p.mod.indexOf(route) : A.freeModSlot(C.ctx());
      rows.push({ section: 'Cutoff modulation', id: 'mod.wire', label,
        args: { src, dst: 'CUTOFF', clear: true, lfo: {} }, field: 'amt', value: route?.amt || 0,
        min: -100, max: 100, def: 0, step: 1, help: msg('vocal-help-lfo', { name: label }),
        song: ['tracks', C.ctx().t, 'patch', 'mod', slot, 'amt'].join('.') });
    }
  }
  if (!singer && !o.env?.pts?.length) envelope('Volume envelope', 'op');
  add(level, 'Level', 'op.value', { k, key: 'level' });
  add(level, 'Pan', 'op.value', { k, key: 'pan' }, { format: Units.pan });
  add(level, 'Touch', 'op.value', { k, key: 'vel' });
  return rows;
};
const argsFor = (row, v) => ({ ...row.args, [row.field || 'value']: v });

let audition = 0;
function phrase(g, t) {
  const tr = S().tracks[t], sample = window.S88Audition.sung(), solo = sample.tracks[0];
  const section = window.S88DawLyrics.section(t) ?? g.U.k;
  const selected = tr.patterns[g.patAt(section, t)], pattern = selected?.notes.length ? selected : tr.patterns.find(p => p.notes.length);
  Object.assign(solo, { patch: tr.patch, lang: tr.lang, mode: tr.mode });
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
      // A host has one engine. Play preview keys without changing the transport.
      const solo = s.tracks[0], step = 15000 / s.bpm * (M._internal.DIV_STEPS[solo.div ?? 1] || 1);
      for (const n of solo.patterns[0].notes) setTimeout(() => {
        if (turn === audition && !g.playing()) g.heard(t, n.n, n.v, Math.round(Math.min(n.l * step, 4000)));
      }, n.s * step);
      return;
    }
    const player = window.S88Audition.page;
    if (!await player.play(id, s)) return;
    setTimeout(() => { if (player.on === id) player.stop(); }, 32 * 15000 / s.bpm + 300);
  } catch (e) { g.say(e.message); }
}

const openTips = new Set();
const panel = (g, t) => {
  const tr = S().tracks[t], p = tr.patch, ops = M.layers(p), k = ops.indexOf(M.singerOf(p) || ops.find(x => x?.type === 'VOICE'));
  const act = (id, a, merge) => { A.U.track = t; return g.act(id, a || {}, merge); };
  const was = A.U.track;
  let rows;
  try { A.U.track = t; rows = settings(tr, k); } finally { A.U.track = was; }
  const button = (id, text, help, go, extra) => h('button', { type: 'button', 'data-k': id, class: 'pl-b', title: help, onclick: go, ...extra }, text);
  const hear = () => { if (!g.playing()) g.hearSoon(t); };
  const make = q => {
    const label = q.args.key === 'fshape' || q.id === 'mod.wire' ? q.label : word(q.label);
    const id = 'vocal.' + q.id + '.' + (q.args.where || '') + (q.args.key ?? q.args.src ?? k);
    const set = (v, drag) => { act(q.id, argsFor(q, v), drag); hear(); };
    const tip = h('p', { hidden: !openTips.has(id), class: 'vp-tip' }, q.help);
    const help = button(id + '.help', 'ⓘ', q.help, e => {
      tip.hidden = !tip.hidden;
      if (tip.hidden) openTips.delete(id); else openTips.add(id);
      e.currentTarget.setAttribute('aria-expanded', String(!tip.hidden));
    }, { class: 'vp-info', 'aria-label': label + '. ' + q.help, 'aria-expanded': String(!tip.hidden) });
    const pick = ([value, text]) => button(id + '.' + value, text, q.help, () => {
      if (value !== q.value) { set(value); g.paint(); }
    }, { 'aria-pressed': String(value === q.value) });
    const more = q.id === 'filter.type';
    const field = q.choices ? h('div', { class: 'vp-pick', role: 'group', 'aria-label': label }, h('b', null, label),
      q.choices.filter(([v]) => !more || v < 7 || v === q.value).map(pick),
      more && h('details', null, h('summary', null, msg('vocal-more-filters')),
        h('div', { class: 'vp-pick' }, q.choices.slice(7).filter(([v]) => v !== q.value).map(pick)))) :
      window.S88Controls.control({ ...q, label, id, k: q.args.key || q.id.split('.')[1], icon: ({
        Attack: 'attack', Decay: 'decay', Sustain: 'hold', Release: 'release', Resonance: 'edge', Cutoff: 'sweep',
        Pan: 'sides', Touch: 'touch', Level: 'level', Vowel: 'mouth', Air: 'breath', Breath: 'breath', Width: 'wide',
        Detune: 'apart', Depth: 'depth', Delay: 'clock', Timing: 'clock', Drive: 'drive', Age: 'grit', Glide: 'bend'
      })[q.label] || ({ Filter: 'edge', 'Cutoff modulation': 'wave', Tone: 'fork', Vibrato: 'sweep', Group: 'people' })[q.section] || 'person',
        up: false, mid: q.min < 0, about: q.help, set, done: g.paint });
    return h('div', { class: 'vp-field' }, field, help, tip);
  };
  const cards = [...new Set(rows.map(q => q.section))].map((section, i) => {
    const id = 'vocal.' + t + '.' + i, first = !i;
    return { id, name: first ? g.nice(p.name || tr.name) : word(section), cls: 'vp', icon: first ? 'voice' : section === 'Level' ? 'volume' : 'curve',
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

window.S88DawSinger = { panel, settings, argsFor, phrase };
})();
