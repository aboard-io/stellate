// THE DRAWER, MORE OF IT: the sound as a whole (Sound). Modules for the DAW page's grid (docs/DAW.md), plugged in with S88Daw.plug.
//   The whole sound     the ways into the rooms where it is made: its voices (NEURON), and its own face when it is an instrument
//                       or a rack; kept as one of your own; its tuning
//   Which keys play it  the song's key zones, drawn over a keyboard: drag an end, or the whole of one. More has the rest of each
//   Limits              what the song is held to, as on a smaller machine
(function () {
'use strict';
const msg = window.S88L10n.t;
const Units = window.S88Units;
const musicLabels = window.S88MusicLabels;
const M = window.S88, A = window.S88App, P = window.S88Plain, L = window.S88Limits, { h, icon } = P, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), S = () => M.song;
const noteText = n => musicLabels ? musicLabels.noteName(n) : M.noteName(n);
const fld = (b, label) => h('div', { class: 'fld' }, b, label && h('b', null, label));
/** what can be done with an instrument, as the items of its menu: its page, its face, its preset and its tuning */
const items = (g, t, el) => {
  const tr = S().tracks[t], host = window.S88Hosts?.at(S(), t), rack = host && host.kind !== 'drums', pic = g.Z.shapeOf(tr), pad = tr.mode === 3 && tr.kit[g.U.pad];
  const name = pad ? g.padsOf(tr)[g.U.pad] : g.nice(tr.patch && tr.patch.name && tr.patch.name !== 'INIT' ? tr.patch.name : tr.name), act = (id, args) => { A.U.track = t; if (tr.mode === 3) A.U.pad = g.U.pad; return g.act(id, args || {}); };
  if (singing(t)) return [
    { label: msg('dev-replace-instrument') + '…', go: () => g.U.toSounds(t) },
    { label: msg('dev-save-preset') + '…', go: () => g.ask(el, msg('voice-keep-it-as'), name.slice(0, 14), v => act('sound.keep', { value: v.slice(0, 14) })) }
  ];
  const own = window.S88DawRacks?.(g).items(t, el) || []; // (a rack, a drawn synth, a drum machine: its presets, and its case)
  return [{ label: msg('dev-replace-instrument') + '…', go: () => g.U.toSounds() },
    (host || pic) && { room: true, label: host ? msg('voice-open-face', { kind: host.kind }) : msg('voice-open-the-instrument'), go: () => { if (window.S88Hosts?.face(S(), t)) g.U.rackDetail = t; g.enter('room:face'); } },
    !rack && { room: true, label: pad ? msg('voice-shape-drum') : msg('dev-edit-sound'), go: () => g.enter('room:neuron') },
    pic && { label: msg(tr.patch.micPair ? 'parts-take-the-microphones-down' : 'parts-put-up-two-microphones'), go: () => { g.Z.mountPictures(); window.S88ModelPictures.mics(t); } },
    ...(own.length ? ['-', ...own] : []),
    '-', !rack && !own.length && { label: msg('dev-save-preset') + '…', go: () => g.ask(el, msg('voice-keep-it-as'), name.slice(0, 14), v => act('sound.keep', { value: v.slice(0, 14) })) },
    tr.mode !== 3 && { label: msg('voice-tuning') + '…', go: () => g.enter('room:tuning') }].filter(Boolean);
};
// Commands and their audible ranges. Both the drawer and the render test walk this list.
// A choice carries its stored number (the two singer cards each cover several old voice types).
const settings = (tr, k) => {
  const p = tr.patch, o = p.ops[k], singer = M.singerOf(p) === o, group = o.choir > 1;
  const C = window.S88C, rows = [];
  const add = (section, label, id, args, extra = {}) => {
    const d = C.describe(id, args), range = C.range(id, args);
    const row = { section, label, id, args, value: d.value, help: d.tip, ...range, ...extra };
    if (!row.choices) row.value = clamp(row.value, row.min, row.max);
    rows.push(row);
  };
  const voice = (section, label, key, extra) => add(section, label, 'voice.' + key, { k }, extra);
  const options = names => names.map((name, i) => [i, name]);
  const who = 'Singer', how = 'Delivery', tone = 'Tone', level = 'Level';
  voice(who, 'Sound', 'engine', { choices: options(['Chip', 'Tube', 'Grains', 'Cube', 'Neural', 'Sung', 'Singer']) });
  if (!(singer && group && o.mixed)) voice(who, 'Voice', 'type', singer
    ? { value: M.singsLow(o) ? 1 : 3, choices: [[1, 'Man'], [3, 'Woman']] }
    : { choices: options(['Bass', 'Tenor', 'Alto', 'Soprano', 'Robot']) });
  if (tr.manyVoices?.how !== 'DOUBLE') voice(who, 'Singers', 'singers', { max: singer ? 8 : 4 });
  if (group) {
    if (tr.manyVoices?.how !== 'DOUBLE') {
      voice('Group', 'Harmony', 'harmony', { choices: options(['Unison', 'Octaves', 'Fifths', 'Triad', 'Spread']) });
      if (singer) voice('Group', 'Voices', 'mixed', { choices: options(['Same', 'Mixed']) });
    }
    voice('Group', 'Timing', 'scatter', { max: singer ? 50 : 100 });
    voice('Group', 'Blend', 'blend');
    voice('Group', 'Width', 'stage', { max: singer ? 50 : 100 });
    add('Group', 'Detune', 'op.value', { k, key: 'detune' }, { help: 'Pitch difference between singers in cents.' });
  }
  const profile = o.voice || M.VOICES[o.voiceType ?? 1];
  const classic = (o.voiceType ?? 1) < 4 && !profile?.buzz && !profile?.unvoiced;
  if (singer) voice(how, 'Phrasing', 'phrasing', { help: 'Let the singer vary timing, slides, swells and breaths.' });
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
    ? { choices: [[-100, 'Ee'], [-50, 'Eh'], [0, 'Words'], [50, 'Oh'], [100, 'Oo']], help: 'Keep the words or change only their vowels.' }
    : { min: -64, max: 64 });
  if (singer || o.engine !== 5) voice(tone, singer ? 'Air' : 'Ring', 'ring', singer ? { help: 'Brightness above the voice.' } : {});
  // The command also serves sound design (four octaves). Keep the singing
  // slider within an octave, extending it to show an existing wider setting.
  voice(tone, 'Transpose', 'coarse', { min: Math.min(-12, o.singCoarse || 0), max: Math.max(12, o.singCoarse || 0),
    format: v => Units.semitones(v, { sign: true }) });
  voice(tone, 'Fine tune', 'fine', { format: v => Units.cents(v) });

  if (!singer) {
    add(how, 'Glide', 'patch.value', { key: 'glide' }, { format: v => Units.ms(v), help: 'Slide between notes played in succession.' });
    add(tone, 'Age', 'patch.value', { key: 'age' }, { help: 'Add drift and wear to the voice.' });
    add(tone, 'Drive', 'patch.value', { key: 'drive' }, { help: 'Push the voice into distortion.' });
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
  const choices = options(M.FILTERS.map(name => name.replace(/[A-Z]+/g, word =>
    ['SVF', 'LPG', 'OTA', 'FM', 'LED'].includes(word) ? word : word[0] + word.slice(1).toLowerCase())));
  rows.push({ section: filter, label: 'Type', id: 'filter.type', args: { which: 1 }, choices, value: type, help: 'Choose the frequencies that pass through.' });
  if (type && M.filterUses(type, 'cutoff')) patch('Cutoff', 'cut', { help: 'Move the edge of the filter up or down.', format: v => Units.hz(20 * 2 ** (9.8 * v / 127)) });
  if (type && M.filterUses(type, 'res')) patch('Resonance', 'res', { help: 'Emphasize frequencies near the cutoff.' });
  if (type && M.filterUses(type, 'shape')) patch(window.S88Settings.shapeName(type), 'fshape');
  if (type && M.filterUses(type, 'cutoff')) {
    patch('Key follow', 'keytrack', { help: 'Raise the cutoff as you play higher notes.' });
    patch('Envelope', 'fenv', { help: 'Positive opens the filter. Negative closes it.' });
    if (p.fenv && !p.menv?.pts?.length) envelope('Filter envelope', 'menv');
    for (let i = 1; i <= 4; i++) {
      const label = 'LFO ' + i, src = M.MOD_SRCS.indexOf(label);
      const route = p.mod.find(r => r.src === src && M.destId(r.dst) === 'CUTOFF');
      if (route?.via || !C.can('mod.wire', { src, dst: 'CUTOFF', amt: 1 })) continue;
      rows.push({ section: 'Cutoff modulation', id: 'mod.wire', label, args: { src, dst: 'CUTOFF', lfo: {} }, field: 'amt', value: route?.amt || 0,
        min: -100, max: 100, def: 0, step: 1, help: label + ' moves the cutoff. Set its speed and shape in Mods.' });
    }
  }
  if (!singer && !o.env?.pts?.length) envelope('Volume envelope', 'op');
  add(level, 'Level', 'op.value', { k, key: 'level' });
  add(level, 'Pan', 'op.value', { k, key: 'pan' }, { min: -64, max: 64 });
  add(level, 'Touch', 'op.value', { k, key: 'vel' });
  return rows;
};
const argsFor = (row, v) => ({ ...row.args, [row.field || 'value']: v });

const singing = (t) => S().tracks[t]?.mode < 3 && A.W.sings(S().tracks[t]) && !window.S88Hosts?.at(S(), t);
let audition = 0;
function phrase(g, t) {
  const tr = S().tracks[t], sample = window.S88Audition.sung(), solo = sample.tracks[0];
  const section = window.S88DawLyrics.section(t) ?? g.U.k;
  const selected = tr.patterns[g.patAt(section, t)], pattern = selected?.notes.length ? selected : tr.patterns.find(p => p.notes.length);
  Object.assign(solo, { patch: tr.patch, lang: tr.lang, mode: tr.mode });
  sample.pron = S().pron;
  if (pattern) {
    sample.bpm = S().bpm;
    sample.key = S().key;
    sample.scale = S().scale;
    const first = Math.min(...pattern.notes.map(n => n.s)), index = tr.patterns.indexOf(pattern);
    const step = M._internal.DIV_STEPS[tr.div ?? 1] || 1;
    const take = (part, source) => {
      part.div = tr.div;
      part.patterns[0].len = Math.ceil(32 / step);
      part.patterns[0].notes = source.notes.filter(n => n.s >= first && (n.s - first) * step < 32)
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
  } else if (M.hasMan(tr)) {
    for (const n of solo.patterns[0].notes) n.n -= 12;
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

const panel = (g, t) => {
  const tr = S().tracks[t], p = tr.patch, k = p.ops.indexOf(M.singerOf(p) || p.ops.find(x => x?.type === 'VOICE'));
  const act = (id, a, merge) => { A.U.track = t; return g.act(id, a || {}, merge); };
  const was = A.U.track;
  let rows;
  try { A.U.track = t; rows = settings(tr, k); } finally { A.U.track = was; }
  const button = (id, text, help, go, extra) => h('button', { type: 'button', 'data-k': id, class: 'pl-b', title: help, onclick: go, ...extra }, text);
  const hear = () => { if (!g.playing()) g.hearSoon(t); };
  const make = q => {
    const id = 'vocal.' + q.id + '.' + (q.args.where || '') + (q.args.key ?? q.args.src ?? k);
    const set = (v, drag) => { act(q.id, argsFor(q, v), drag); hear(); };
    const tip = h('p', { hidden: true, class: 'vp-tip' }, q.help);
    const help = button(id + '.help', 'ⓘ', q.help, e => {
      tip.hidden = !tip.hidden;
      e.currentTarget.setAttribute('aria-expanded', String(!tip.hidden));
    }, { class: 'vp-info', 'aria-label': q.label + '. ' + q.help, 'aria-expanded': 'false' });
    const pick = ([value, text]) => button(id + '.' + value, text, q.help, () => {
      if (value !== q.value) { set(value); g.paint(); }
    }, { 'aria-pressed': String(value === q.value) });
    const more = q.id === 'filter.type';
    const field = q.choices ? h('div', { class: 'vp-pick', role: 'group', 'aria-label': q.label }, h('b', null, q.label),
      q.choices.filter(([v]) => !more || v < 7 || v === q.value).map(pick),
      more && h('details', null, h('summary', null, 'More filters'),
        h('div', { class: 'vp-pick' }, q.choices.slice(7).filter(([v]) => v !== q.value).map(pick)))) :
      window.S88Controls.control({ ...q, id, k: q.args.key || q.id.slice(6), icon: ({
        Attack: 'attack', Decay: 'decay', Sustain: 'hold', Release: 'release', Resonance: 'sweep', Cutoff: 'edge',
        Pan: 'sides', Touch: 'touch', Level: 'level', Vowel: 'mouth', Air: 'breath', Breath: 'breath', Width: 'wide',
        Detune: 'apart', Depth: 'depth', Delay: 'clock', Timing: 'clock', Drive: 'drive', Age: 'grit', Glide: 'bend'
      })[q.label] || ({ Filter: 'edge', 'Cutoff modulation': 'wave', Tone: 'fork', Vibrato: 'sweep', Group: 'people' })[q.section] || 'person',
        up: false, mid: q.min < 0, about: q.help, set, done: g.paint });
    return h('div', { class: 'vp-field' }, field, help, tip);
  };
  const cards = [...new Set(rows.map(q => q.section))].map((section, i) => {
    const id = 'vocal.' + t + '.' + i, first = !i;
    return { id, name: first ? g.nice(p.name || tr.name) : section, cls: 'vp', icon: first ? 'voice' : section === 'Level' ? 'volume' : 'curve',
      actsW: first ? 132 : 0, acts: first ? [
        button('vocal.hear', [icon('play', 16), 'Hear'], 'Hear this section or a short example', () => listen(g, t), { onmousedown: e => e.preventDefault() }),
        button('instrument.menu', icon('more', 18), msg('daw-menu-for', { name: p.name }), e => P.menu(e.currentTarget, items(g, t, e.currentTarget)), { 'aria-label': msg('daw-menu-for', { name: p.name }) })
      ] : [],
      sections: [{ w: [3, 3, 4], fits: true, body: () => h('div', { class: 'vp-stack', 'data-scroll': id },
        rows.filter(q => q.section === section).map(make)) }] };
  });
  const [many, words] = window.S88DawLyrics(g, t, act);
  return [cards[0], words, many, ...cards.slice(1)].filter(Boolean);
};
window.S88DawVoice = { ...window.S88DawVoice, items, settings, argsFor, singing, panel, phrase };

window.S88Daw.plug('sound', g => {
  const t = g.U.t, tr = S().tracks[t]; if (!tr || singing(t)) return []; const btn = (words, k, go, o = {}) => h('button', { type: 'button', class: 'pl-b', 'data-k': k, ...o, onclick: go }, words), act = (id, args, merge) => { A.U.track = t; if (tr.mode === 3) A.U.pad = g.U.pad; return g.act(id, args || {}, merge); }, host = window.S88Hosts && window.S88Hosts.at(S(), t), rack = host && host.kind !== 'drums';
  const whole = () => { const pic = g.Z.shapeOf(tr), pad = tr.mode === 3 && tr.kit[g.U.pad], name = pad ? g.padsOf(tr)[g.U.pad] : g.nice(tr.patch && tr.patch.name && tr.patch.name !== 'INIT' ? tr.patch.name : tr.name);
    const open = () => {
      if (window.S88Hosts?.face(S(), t)) g.U.rackDetail = t;
      g.enter('room:face');
    };
    const keep = e => g.ask(e.currentTarget, msg('voice-keep-it-as'), name.slice(0, 14), v => act('sound.keep', { value: v.slice(0, 14) }));
    const rooms = [
      !rack && btn(pad ? msg('voice-shape-drum') : msg('voice-shape-it'), 'shapeit',
        () => g.enter('room:neuron'), { title: msg('voice-its-voices-and-what-moves-them') }),
      (host || pic) && btn(host ? msg('voice-open-face', { kind: host.kind }) : msg('voice-open-the-instrument'), 'face', open,
        { title: g.nice(host ? host.name : pic.name) + ', ' + msg('voice-as-large-as-the-page') }),
      !rack && btn(msg('voice-keep-it'), 'keepmine', keep, { title: msg('voice-as-my-own') })];
    const tuned = v => { act('track.tuning', { value: v }); if (!g.playing()) g.hearSoon(t); };
    const tunings = A.tuningOpts(tr.tuning, { label: msg('voice-song-tuning') }).map(o => g.nice(o.label || o));
    const tune = tr.mode !== 3 && [
      g.G.pick(msg('voice-tuning'), tunings, tr.tuning ? A.tuningAt(tr.tuning) : 0, tuned),
      btn(msg('voice-all-tunings'), 'tunings', () => g.enter('room:tuning'), { title: msg('voice-heard-and-drawn') })];
    // (a few buttons: one under another, and no wider than they are)
    const list = h('div', { class: 'g-list v-whole' }, rooms, tune);
    return { id: 'whole' + t, first: 1, name: msg('voice-whole-sound'), sections: [{ w: [2, 2, 2], fits: true, body: list }] }; };

  // ======================================================================= the keys
  const LO = 12, HI = 119, KB = window.S88Keybed, laid = KB.lay(LO, HI).keys, whites = laid.filter(k => !k.black).map(k => k.n);
  /** where key N begins, 0 to 1 along the keyboard */
  const place = n => (n > HI ? 1 : laid[n - LO].x), keyAt = f => whites[clamp(Math.floor(f * whites.length), 0, whites.length - 1)];
  function board(w, H) {
    const zs = A.zones(S()), kh = Math.min(74, H * .42), rows = Math.max(1, zs.length), rh = Math.min(34, (H - kh - 6) / rows), svg = `<svg viewBox="0 0 ${w} ${kh}" width="${w}" height="${kh}" aria-hidden="true" style="position:absolute;left:0;bottom:0"><rect width="${w}" height="${kh}" rx="6" fill="#fff" stroke="#b9c1c1"/>${whites.map((n, i) => { const z = zs.findIndex(q => n >= q.lo && n <= q.hi), c = z >= 0 ? g.color(zs[z].t) : null; return `<rect class="kb-w" x="${(i / whites.length * w).toFixed(1)}" y="0" width="${(w / whites.length).toFixed(1)}" height="${kh}" fill="${c || '#fff'}" fill-opacity="${c ? .3 : 1}" stroke="#b9c1c1" stroke-width=".7"/>` + (n % 12 ? '' : `<text x="${(i / whites.length * w + 2).toFixed(1)}" y="${kh - 5}" font-size="10" font-weight="600" fill="#555a60">C${n / 12 - 1}</text>`); }).join('')}${laid.filter(k => k.black).map(k => `<rect class="kb-b" x="${(k.x * w).toFixed(2)}" y="0" width="${(k.w * w).toFixed(2)}" height="${kh * KB.LONG}" fill="#26262b"/>`).join('')}</svg>`;
    const box = h('div', { style: { position: 'relative', height: H + 'px' }, role: 'group', 'aria-label': msg('voice-which-keys-play-what'), html: svg });
    if (!zs.length) box.append(h('p', { style: { margin: 0, 'font-size': '14px', color: 'var(--pl-soft)' } }, msg('voice-every-key-plays-the-sound-you')));
    zs.forEach((z, i) => { const c = g.color(z.t), mine = z.t === t, name = g.nice((S().tracks[z.t] || { name: msg('voice-nothing') }).name), e = h('div', { style: { position: 'absolute', top: H - kh - 6 - (rows - i) * rh + 'px', height: rh - 4 + 'px', 'border-radius': '8px', background: mine ? c : g.tint(c), color: mine ? '#fff' : 'var(--pl-ink)', display: 'flex', 'align-items': 'center', 'justify-content': 'center', font: '600 12.5px var(--pl-font, inherit)', cursor: 'grab', 'touch-action': 'none', 'box-shadow': '0 0 0 1.5px ' + c, overflow: 'hidden', 'white-space': 'nowrap' } }, h('span', null, name));
      const put = q => { const a = place(q.lo < LO ? LO : q.lo), b = q.hi >= HI ? 1 : place(q.hi + 1); e.style.left = a * 100 + '%'; e.style.width = Math.max(2, (b - a) * 100) + '%'; }; put(z);
      const now = () => A.zones(S())[i] || z, set = (end, v, id) => { const q = now(); if (end === 'both') { const by = clamp(v, -q.lo, 127 - q.hi); if (by > 0) { act('zone.hi', { z: i, value: q.hi + by }, id); act('zone.lo', { z: i, value: q.lo + by }, id); } else if (by < 0) { act('zone.lo', { z: i, value: q.lo + by }, id); act('zone.hi', { z: i, value: q.hi + by }, id); } } else act('zone.' + end, { z: i, value: end === 'lo' ? clamp(v, 0, q.hi) : clamp(v, q.lo, 127) }, id); put(now()); ends.forEach(x => x.say()); };
      const ends = ['lo', 'hi'].map(end => { const b = h('button', { type: 'button', role: 'slider', 'aria-label': msg('voice-key-range', { name, end }), 'aria-valuemin': 0, 'aria-valuemax': 127, 'data-k': 'zone' + i + end, title: msg('voice-drag-it'), style: { position: 'absolute', top: 0, bottom: 0, [end === 'lo' ? 'left' : 'right']: 0, width: '16px', padding: 0, cursor: 'ew-resize', 'touch-action': 'none', background: 'rgba(255,255,255,.35)' } }); b.say = () => { b.setAttribute('aria-valuenow', now()[end]); b.setAttribute('aria-valuetext', noteText(now()[end])); }; b.say();
        b.addEventListener('keydown', k => { const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[k.key]; if (!d) return; k.preventDefault(); k.stopPropagation(); set(end, now()[end] + d * (k.shiftKey ? 12 : 1), 'zonekey' + i + end); }); return b; }); e.append(...ends);
      e.addEventListener('pointerdown', d => { if (d.button) return; d.preventDefault(); d.stopPropagation(); const r = box.getBoundingClientRect(), k = f => keyAt((f.clientX - r.left) / r.width), end = d.target === ends[0] ? 'lo' : d.target === ends[1] ? 'hi' : 'both', id = 'zone' + performance.now(); let was = k(d); (end === 'both' ? e : d.target).focus({ preventScroll: true }); e.setPointerCapture(d.pointerId); P.dragging = true;
        const go = m => { const n = k(m); if (n === was) return; if (end === 'both') set('both', n - was, id); else set(end, end === 'hi' && n >= HI - 1 ? 127 : end === 'lo' && n <= LO ? 0 : n, id); was = n; }, up = () => { e.removeEventListener('pointermove', go); P.dragging = false; g.paint(); }; e.addEventListener('pointermove', go); e.addEventListener('pointerup', up, { once: true }); e.addEventListener('pointercancel', up, { once: true }); });
      box.append(e); });
    return box;
  }
  const zones = () => { const zs = A.zones(S()), num = (label, i, key, now, min, max, o = {}) => window.S88Controls.control({ id: 'zone' + i + key, k: 'zone' + i + key, label, value: now, min, max, def: o.def ?? min, mid: min < 0, color: g.color(zs[i].t), format: o.format, set: (v, id) => act('zone.' + key, { z: i, value: v }, id), done: g.paint });
    return { id: 'zones', name: msg('voice-key-zones'), actsW: 78, acts: [h('button', { type: 'button', class: 'pl-b', 'data-k': 'zoneadd', disabled: zs.length >= 8, title: zs.length ? msg('voice-give-this-sound-keys-of-its') : msg('voice-play-this-sound-from-every-key'), onclick: () => act('zone.add') }, icon('plus', 13), msg('app-add'))], sections: [{ w: [5, 6, 9], body: board }],
      more: () => zs.map((z, i) => ({ name: (i + 1) + ', ' + g.nice((S().tracks[z.t] || { name: msg('voice-nothing-in-a-sentence') }).name), list: [g.G.pick(msg('voice-plays'), S().tracks.map(q => g.nice(q.name)), z.t, v => act('zone.track', { z: i, value: v })), num(msg('voice-up-or-down'), i, 'tr', z.tr || 0, -48, 48, { def: 0, format: v => (v > 0 ? '+' : '') + Math.round(v) }), num(msg('voice-softest'), i, 'vlo', z.vlo || 1, 1, 127), num(msg('voice-hardest'), i, 'vhi', z.vhi || 127, 1, 127, { def: 127 }),
        g.G.pick(msg('voice-midi-channel'), [msg('voice-any-channel')].concat(Array.from({ length: 16 }, (_, c) => Units.number(c + 1))), z.ch || 0, v => act('zone.ch', { z: i, value: v })), fld(h('button', { type: 'button', class: 'sw', role: 'switch', 'aria-checked': String(z.pedal !== 0), 'aria-label': msg('voice-pedal-zone', { index: (i + 1) }), 'data-k': 'zoneped' + i, onclick: () => act('zone.pedal', { z: i }) }, h('i')), msg('voice-pedal')), fld(btn(msg('voice-take-it-away'), 'zonebin' + i, () => act('zone.remove', { z: i })), '')] })) }; };

  // ======================================================================= the limits
  const CHOICES = { tracks: [4, 8, 16, 32], voices: [8, 16, 32, 64, 128, 256], operators: [32, 64, 128, 256, 512, 1024], slots: [1, 2, 3, 4], effects: [256, 512, 1024, 1536, 3072], rate: [8000, 11025, 16000, 22050, 32000, 44100, 48000], bits: [8, 12, 14, 16, 20, 24], memory: [512, 1024, 2048, 8192, 65536] };
  const reads = (f, v) => f.key === 'rate' ? msg('unit-khz', { value: Units.number(v / 1000, { upTo: 2 }) }) : f.key === 'memory' ? v >= 1024 ? msg('unit-mb', { value: Units.number(v / 1024, { upTo: 1 }) }) : msg('unit-kb', { value: Units.number(v) }) : Units.number(v), called = p => ({ FREE: 'Nothing' })[p.name] || g.nice(p.name).replace(/khz/, 'kHz');
  function limits() {
    const now = L.of(S()) || {}, set = L.presetOf(S()), i = L.PRESETS.findIndex(p => p === set || p.name === (set && set.name || set)), held = L.FIELDS.filter(f => now[f.key]), says = held.map(f => msg('voice-limit', { name: g.nice(f.name), value: reads(f, now[f.key]) })).concat(now.converter && now.converter !== L.CONVERTERS[0] ? [msg('voice-converter-named', { name: g.nice(now.converter) })] : []);
    return { id: 'limits', name: msg('voice-limits'), sections: [{ fits: true, w: [3, 3, 4], body: () => { const l = L.PRESETS.map(called).concat(i < 0 ? [msg('voice-my-own')] : []), at = i < 0 ? L.PRESETS.length : i; return h('div', { style: { display: 'flex', 'flex-direction': 'column', gap: '10px', 'font-size': '14px', overflow: 'auto' } }, h('select', { class: 'pl-pick', 'aria-label': msg('voice-held-to'), 'data-k': 'heldto', style: { flex: 'none', width: '100%' }, onchange: e => { const p = L.PRESETS[e.target.selectedIndex]; if (p) act('limits.preset', { name: p.name }); } }, l.map((n, j) => h('option', { selected: j === at }, n === 'Nothing' ? msg('app-no-limit') : n))), h('div', { style: { 'line-height': '1.6', color: says.length ? 'var(--pl-ink)' : 'var(--pl-soft)' } }, says.length ? says.map(x => h('div', null, x)) : msg('voice-hold-the-song-to-what-a'))); } }],
      more: () => [{ name: msg('voice-each-one'), list: L.FIELDS.map(f => { const l = [0, ...new Set(CHOICES[f.key].concat(now[f.key] || []))].filter(v => !v || v <= f.hi).sort((a, b) => a - b), e = g.G.pick(g.nice(f.name), l.map(v => v ? reads(f, v) : msg('voice-free')), l.indexOf(now[f.key] || 0), v => act('limits.set', { key: f.key, value: l[v] })); e.title = f.tip; return e; }).concat(g.G.pick(msg('voice-converter'), L.CONVERTERS.map(c => g.nice(c)), Math.max(0, L.CONVERTERS.indexOf(now.converter)), v => act('limits.converter', { value: L.CONVERTERS[v] }))) }] };
  }
  return [tr.mode !== 4 && whole(), ...(tr.mode < 3 ? window.S88DawLyrics(g, t, act) : []), tr.mode !== 4 && zones(), limits()].filter(Boolean);
});
})();
