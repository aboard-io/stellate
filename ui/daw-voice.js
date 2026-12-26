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
const singing = {
  EN: () => msg('voice-lang-en'),
  LA: () => msg('voice-lang-la'),
  JA: () => msg('voice-lang-ja'),
  ES: () => msg('voice-lang-es'),
  KO: () => msg('voice-lang-ko'),
  FR: () => msg('voice-lang-fr'),
  DE: () => msg('voice-lang-de'),
  IT: () => msg('voice-lang-it'),
  PT: () => msg('voice-lang-pt'),
  IPA: () => msg('voice-lang-ipa'),
};
const M = window.S88, A = window.S88App, P = window.S88Plain, L = window.S88Limits, { h, icon } = P, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), S = () => M.song;
const noteText = n => musicLabels ? musicLabels.noteName(n) : M.noteName(n);
const fld = (b, label) => h('div', { class: 'fld' }, b, label && h('b', null, label));
/** what can be done with an instrument, as the items of its menu: its page, its face, its preset and its tuning */
const items = (g, t, el) => {
  const tr = S().tracks[t], host = window.S88Hosts?.at(S(), t), rack = host && host.kind !== 'drums', pic = g.Z.shapeOf(tr), pad = tr.mode === 3 && tr.kit[g.U.pad];
  const name = pad ? g.padsOf(tr)[g.U.pad] : g.nice(tr.patch && tr.patch.name && tr.patch.name !== 'INIT' ? tr.patch.name : tr.name), act = (id, args) => { A.U.track = t; if (tr.mode === 3) A.U.pad = g.U.pad; return g.act(id, args || {}); };
  return [{ label: msg('dev-replace-instrument') + '…', go: () => g.U.toSounds() },
    (host || pic) && { room: true, label: host ? msg('voice-open-face', { kind: host.kind }) : msg('voice-open-the-instrument'), go: () => { if (window.S88Hosts?.face(S(), t)) g.U.rackDetail = t; g.enter('room:face'); } },
    !rack && { room: true, label: pad ? msg('voice-shape-drum') : msg('dev-edit-sound'), go: () => g.enter('room:neuron') },
    pic && { label: msg(tr.patch.micPair ? 'parts-take-the-microphones-down' : 'parts-put-up-two-microphones'), go: () => window.S88ModelPictures.mics(t) },
    '-', !rack && { label: msg('dev-save-preset') + '…', go: () => g.ask(el, msg('voice-keep-it-as'), name.slice(0, 14), v => act('sound.keep', { value: v.slice(0, 14) })) },
    tr.mode !== 3 && { label: msg('voice-tuning') + '…', note: tr.tuning ? g.nice(A.tuningOpts(tr.tuning, { label: msg('voice-song-tuning') }).map(o => o.label || o)[A.tuningAt(tr.tuning)] || '') : msg('voice-song-tuning'), go: () => g.enter('room:tuning') }].filter(Boolean);
};
window.S88DawVoice = { ...window.S88DawVoice, items };

window.S88Daw.plug('sound', g => {
  const t = g.U.t, tr = S().tracks[t]; if (!tr) return []; const btn = (words, k, go, o = {}) => h('button', { type: 'button', class: 'pl-b', 'data-k': k, ...o, onclick: go }, words), act = (id, args, merge) => { A.U.track = t; if (tr.mode === 3) A.U.pad = g.U.pad; return g.act(id, args || {}, merge); }, host = window.S88Hosts && window.S88Hosts.at(S(), t), rack = host && host.kind !== 'drums';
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

  // ======================================================================= lyrics & singing language (restored Lyric field, docs/MOVE.md)
  const lyrics = () => {
    const W = A.W, langs = (W && W.LANGS) || ['EN', 'LA', 'JA', 'ES', 'KO', 'FR', 'DE', 'IT', 'PT', 'IPA'], curLang = (W && W.lang(tr)) || tr.lang || 'EN';
    const initial = tr.lyric || (W && W.summary ? W.summary(tr) : '');
    const apply = async text => {
      const clean = String(text || '').trim().slice(0, 2000);
      const syl = clean ? (W && W.splitNow ? await W.splitNow(clean, curLang) : (window.S88PhonemesI18n ? window.S88PhonemesI18n.splitLyric(clean, curLang) : [])) : [];
      act('words.flow', { text: clean, syl });
      if (g.paint) g.paint();
    };
    const isSinger = !!(W && W.sings && W.sings(tr));
    // THE SINGER is one woman or one man, each with a card, a file: when somebody else sings their notes, say so
    const her = ((tr.patch && tr.patch.ops) || []).find(o => o && o.type === 'VOICE' && o.engine === M.SINGER_DEFAULTS.engine);
    const who = her && M.singsLow(her) ? 'man' : 'woman', card = who === 'man' ? M.hisCard : M.herCard;
    const herState = her && card ? card.state : '', load = window.S88Web?.loadSinger;
    const herWords = !her ? '' : (her.choir | 0) > 1 ? msg('voice-singer-choir')
      : herState === 'loading' ? msg('voice-singer-loading') : herState === 'missing' ? msg('voice-singer-missing') : '';
    const herLine = herWords && h('p', { class: 'v-her', role: 'status', 'data-k': 'vocal.her' }, herWords,
      herState === 'missing' && load && h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'vocal.load', onclick: () => load(who) }, msg('voice-singer-load')));
    return {
      id: 'lyrics' + t,
      first: isSinger ? 1 : 0,
      name: msg('voice-lyrics'),
      sections: [{
        w: [3, 3, 4],
        body: () => {
          const area = h('textarea', { class: 'pl-in words', rows: 3, 'data-k': 'vocal.lyric', 'aria-label': msg('voice-lyrics'), placeholder: msg('voice-lyric-placeholder'), maxlength: 2000 });
          area.value = initial;
          const langSel = h('select', { class: 'pl-pick', 'data-k': 'vocal.lang', 'aria-label': msg('voice-singing-lang'), style: { flex: '1', 'min-width': '0' }, onchange: e => { act('track.lang', { value: langs[e.target.selectedIndex] || 'EN' }); } },
            langs.map(code => h('option', { value: code, selected: code === curLang }, singing[code]?.() || code)));
          return h('div', { style: { display: 'flex', 'flex-direction': 'column', gap: '7px', height: '100%' } },
            herLine,
            h('label', { style: { display: 'flex', 'align-items': 'center', gap: '6px', 'font-size': '12.5px', 'font-weight': '600' } }, msg('voice-singing-lang'), langSel),
            area,
            h('div', { style: { display: 'flex', gap: '6px', 'justify-content': 'flex-end' } },
              h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'vocal.clear', onclick: () => { area.value = ''; apply(''); } }, msg('voice-clear-lyrics')),
              h('button', { type: 'button', class: 'pl-b', 'data-k': 'vocal.apply', onclick: () => apply(area.value) }, msg('voice-apply-lyrics'))));
        },
      }],
    };
  };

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
  return [tr.mode !== 4 && whole(), tr.mode < 3 && lyrics(), tr.mode !== 4 && zones(), limits()].filter(Boolean);
});
})();
