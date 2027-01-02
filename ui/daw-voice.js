// THE DRAWER, MORE OF IT: the sound as a whole (Sound). Modules for the DAW page's grid (docs/DAW.md), plugged in with S88Daw.plug.
//   The whole sound     the ways into the rooms where it is made: its layers, and its own face when it is an instrument
//                       or a rack; kept as one of your own; its tuning
//   Which keys play it  the song's key zones, drawn over a keyboard: drag an end, or the whole of one. More has the rest of each
//   Limits              what the song is held to, as on a smaller machine
(function () {
'use strict';
const msg = window.S88L10n.t;
const Units = window.S88Units;
const musicLabels = window.S88MusicLabels;
const M = window.S88, A = window.S88App, C = window.S88C, P = window.S88Plain, L = window.S88Limits, { h, icon } = P, clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v)), S = () => M.song;
const noteText = (/** @type {number} */ n) => musicLabels ? musicLabels.noteName(n) : M.noteName(n);
const fld = (/** @type {Node} */ b, /** @type {string | null | undefined} */ label) => h('div', { class: 'fld' }, b, label && h('b', null, label));
/** @typedef {{enter:(page:string)=>void, U:{t:number,pad:number,rackDetail:number}, Z:{shapeOf?:(tr:Track)=>unknown}}} VoiceHost */
/** Shared by the instrument header and its menu.
 * @param {VoiceHost} g @param {number} t */
const face = (g, t) => {
  const tr = S().tracks[t];
  if (!tr) return null;
  const plugin = tr.extPlugins?.find(p => p.isInstrument);
  if (plugin) return M.hosting ? { label: msg('plugins-open-window'), go: () => window.S88Plugins.openEditor(g, t, plugin) } : null;
  const host = window.S88Hosts?.at(S(), t);
  if (host?.id === 'stand') return { room: 'room', label: msg('stand-open'), go: () => g.enter('room') };
  if (!host && !g.Z.shapeOf?.(tr)) return null;
  return { room: 'room:face', label: host ? msg('voice-open-face', { kind: host.kind }) : msg('voice-open-the-instrument'), go: () => {
    g.U.t = C.front({ track: t }).track;
    if (window.S88Hosts?.face(S(), t)) g.U.rackDetail = t;
    g.enter('room:face');
  } };
};
/** where a sound with no panel of its own is shaped @param {{ mode?: number } | null | undefined} tr */
const shaper = tr => (tr?.mode === 4 ? 'room:recording' : 'room:model');
/** @param {VoiceHost} g @param {unknown} pad */
const editSound = (g, pad) => ({ room: shaper(S().tracks[g.U.t]), label: pad ? msg('voice-shape-drum') : msg('dev-edit-sound'), go: () => g.enter(shaper(S().tracks[g.U.t])) });
/** @param {VoiceHost} g @param {number} t */
const expand = (g, t) => {
  const tr = S().tracks[t];
  if (!tr) return null;
  return face(g, t) || (!tr.patch?.instrument && !singing(t) && editSound(g, tr.mode === 3 && tr.kit?.[g.U.pad]));
};
/** what can be done with an instrument, as the items of its menu: its page, its face, its preset and its tuning */
const items = (g, t, el) => {
  const tr = S().tracks[t];
  if (!tr) return [];
  const host = window.S88Hosts?.at(S(), t), isStand = host?.id === 'stand', rack = host && host.kind !== 'drums' && !isStand, miked = g.Z.miked(tr), pad = tr.mode === 3 && tr.kit?.[g.U.pad];
  const name = pad ? g.padsOf(tr)[g.U.pad] : g.nice(tr.patch && tr.patch.name && tr.patch.name !== 'INIT' ? tr.patch.name : tr.name), act = (id, args) => { C.front({ track: t }); if (tr.mode === 3) C.front({ pad: g.U.pad }); return g.act(id, args || {}); };
  if (singing(t)) return [
    { label: msg('dev-replace-instrument') + '…', go: () => g.U.toSounds(t) },
    { label: msg('dev-save-preset') + '…', go: () => g.ask(el, msg('voice-keep-it-as'), name.slice(0, 14), v => act('sound.keep', { value: v.slice(0, 14) })) }
  ];
  const own = window.S88DawRacks?.(g).items(t, el) || []; // (a rack, a drawn synth, a drum machine: its presets, and its case)
  return [{ label: msg('dev-replace-instrument') + '…', go: () => g.U.toSounds(t) },
    face(g, t),
    !rack && !tr.patch?.instrument && editSound(g, pad),
    miked && { label: msg(tr.patch.micPair ? 'parts-take-the-microphones-down' : 'parts-put-up-two-microphones'), go: () => { g.Z.mountPictures(); window.S88ModelPictures.mics(t); } },
    ...(own.length ? ['-', ...own] : []),
    '-', !rack && !own.length && { label: msg('dev-save-preset') + '…', go: () => g.ask(el, msg('voice-keep-it-as'), name.slice(0, 14), v => act('sound.keep', { value: v.slice(0, 14) })) },
    tr.mode !== 3 && { label: msg('voice-tuning') + '…', go: () => g.enter('room:tuning') }].filter(Boolean);
};
/** a track whose sound sings: its panel is ui/daw-singer.js, which loads when one is looked at */
const singing = (t) => { const tr = S().tracks[t]; return !!tr && tr.mode < 3 && A.W.sings(tr) && !window.S88Hosts?.at(S(), t); };
const MONITORS = ['OFF', 'AUTO', 'IN'];
/** @typedef {{ id?: string, lane?: number, k?: number, t?: number, value?: string | number | boolean, set?: { gain?: number, pitch?: number, formantKeep?: number } }} RecArgs */
/** @typedef {{ class?: string, title?: string, 'aria-pressed'?: string }} BtnAttrs */
/** @typedef {{ record?(t:number):Promise<void>, recording?():boolean, TR: { hand: { clips(t: number): object[] }, openClip(c: object): void }, say(s: string): void, U: { t: number, tuneClip?: number, tab: string, shut: boolean, docked?: boolean, bus?: string | null, toSounds?: (t: number) => void }, G?: { pick?: (label: string, choices: string[], value: number, on: (v: number) => void) => HTMLElement }, nice: (s: string) => string, color: (t: number) => string, act: (id: string, args: RecArgs, merge?: string) => unknown, paint: () => void, enter?: (where: string) => void }} RecGlue */
/** the Devices / Voice cards of a track that holds only recordings (mode === 4)
 * @param {RecGlue} g
 * @param {number} t */
function recordings(g, t) {
  const tr = S().tracks[t];
  if (!tr || tr.mode !== 4) return [];
  const clips = Array.isArray(tr.clips) ? tr.clips : [];
  const sel = clamp(A.U.audio?.clip ?? 0, 0, Math.max(0, clips.length - 1));
  const cur = clips[sel] || null;
  const name = g.nice(tr.name);
  /** @param {string} id @param {RecArgs} [args] @param {string} [merge] */
  const act = (id, args, merge) => { C.front({ track: t }); return g.act(id, args || {}, merge); };
  /** @param {string} words @param {string} k @param {() => void} go @param {BtnAttrs} [o] */
  const btn = (words, k, go, o = {}) => h('button', { type: 'button', class: 'pl-b', 'data-k': k, ...o, onclick: go }, words);
  /** @param {number} i */
  const openClip = i => {
    const clip = g.TR.hand.clips(t)[i];
    if (!clip) return;
    delete g.U.tuneClip;
    g.TR.openClip(clip);
  };
  /** @param {{ name?: string, at?: number, rev?: number, mute?: number, gain?: number, pitch?: number, comp?: string }} cl @param {number} i */
  const clipName = (cl, i) => (cl.comp && tr.comps?.find(x=>x.id===cl.comp)?.name) || cl.name || msg('recording-clip') + ' ' + Units.number(i + 1);
  const body = () => {
    const input = window.S88DawClips?.inputMeter?.(t);
    const record = g.record && !tr.freeze && btn(msg(g.recording?.() ? 'recording-stop' : 'recording-record'), 'rec.go', () => g.record?.(t));
    const tune = () => { openClip(sel); g.U.tuneClip = t; g.paint(); };
    const top = h('div', { class: 'rec-acts' }, record, input,
      !tr.freeze && cur && !cur.comp && btn(msg('clip-editor-tune-notes'), 'rec.tune', tune));
    if (!clips.length) {
      return h('div', { class: 'ly rec-empty' },
        top,
        h('p', { class: 'ly-say' }, msg('recording-press-record-or-drop-a-sound')),
        h('div', { class: 'rec-acts' },
          g.enter && btn(msg('daw-record-and-edit'), 'rec.room', () => g.enter?.('room:recording')),
          g.U.toSounds && btn(msg('daw-change-the-sound'), 'rec.replace', () => g.U.toSounds?.(t), { class: 'pl-b pl-q' })));
    }
    const list = h('ol', { class: 'ly-list rec-list', 'data-scroll': 'recs' + t }, clips.map((cl, i) => {
      if (cl.comp && clips.findIndex(x => x.comp === cl.comp) !== i) return null;
      const bar = Math.floor((cl.at || 0) / 16) + 1;
      const current = i === sel || cl.comp && cl.comp === cur?.comp;
      return h('li', { class: current ? 'on' : '' },
        h('button', { type: 'button', class: 'rec-row', 'data-k': 'rec.clip.' + i, 'aria-current': current ? 'true' : null, onclick: () => openClip(i) },
          h('span', { class: 'ly-name' }, h('b', null, clipName(cl, i)), h('small', null, msg('voice-bar', { bar }))),
          !!cl.comp && h('span', { class: 'ly-vtag' }, msg('recording-takes')),
          !!cl.rev && h('span', { class: 'ly-vtag' }, msg('clips-backwards')),
          !!cl.mute && h('span', { class: 'ly-vtag' }, msg('clips-silent')),
          icon('fwd', 12)));
    }));
    const comp = cur?.comp ? (tr.comps || []).find(x => x.id === cur.comp) : null;
    const compBox = !tr.freeze && comp && h('div', { class: 'rec-comp', 'data-comp': comp.id },
      h('p', { class: 'ly-say' }, `${comp.name || msg('recording-takes')} · ${comp.lanes.length}`),
      h('p', { class: 'ly-say' }, msg('sung-of-a-comp')),
      h('div', { class: 'rec-comp-lanes' }, comp.lanes.map((lane, i) => h('button', {
        type: 'button',
        class: 'pl-b pl-q',
        'data-k': `rec.comp.lane.${i}`,
        'aria-pressed': String((comp.parts || []).some(p => p.lane === i)),
        onclick: () => { window.S88DawClips?.compAudition?.clear?.(t, comp.id); act('comp.choose', { id: comp.id, lane: i }); g.paint(); },
      }, lane.name))),
      h('div', { class: 'rec-acts' },
        btn(msg('recording-make-one-clip'), 'rec.comp.flatten', async () => {
          C.front({ track: t });
          window.S88DawClips?.compAudition?.clear?.(t, comp.id);
          await window.S88C.exec('comp.flatten', { id: comp.id }, { at: { track: t } });
          g.paint();
        }),
        btn(msg('recording-delete-the-takes'), 'rec.comp.remove', () => {
          C.front({ track: t });
          window.S88DawClips?.compAudition?.clear?.(t, comp.id);
          window.S88C.exec('comp.remove', { id: comp.id }, { at: { track: t } });
          g.paint();
        }, { class: 'pl-b pl-q' })));
    const wave = document.createElement('canvas');
    wave.ariaHidden='true';
    if (cur) window.S88DawClips?.preview?.(wave, cur, g.color(t), comp);
    return h('div', { class: 'ly' }, top,
      h('button', { type: 'button', class: 'rec-wave', 'data-k': 'rec.open', 'aria-label': msg('track-open-clip'), onclick: () => openClip(sel) }, wave),
      compBox, list);
  };
  const controls = [];
  if (!tr.freeze && cur && !cur.comp && window.S88Controls?.control) {
    /** @param {'gain' | 'pitch' | 'formant'} key @param {string} label */
    const slider = (key, label) => {
      const range = A.CLIP_SETTINGS[key];
      if (!Array.isArray(range)) throw new TypeError(key);
      const [min, max] = range;
      const gain = key === 'gain', k = 'rec.' + key;
      return window.S88Controls.control({ id: k + '.' + t + '.' + sel, k, label,
        value: cur[key] ?? 0, min, max, def: 0, mid: 0, step: gain ? .1 : .01, arrow: 1,
        hue: gain ? 'level' : 'pitch', shape: 'slider',
        format: (/** @type {number} */ v) => (gain ? Units.db : Units.semitones)(v, { upTo: 2, sign: true }),
        set: (/** @type {number} */ v, /** @type {string} */ id) => act('clip.set', { k: sel, set: { [key]: v } }, id), done: g.paint });
    };
    controls.push(
      slider('gain', msg('recording-level')), slider('pitch', msg('recording-pitch')),
      fld(h('button', { type: 'button', class: 'sw', role: 'switch', 'aria-checked': String(!!cur.rev), 'aria-label': msg('clips-backwards'), 'data-k': 'rec.rev', onclick: () => { act('clip.reverse', { k: sel }); g.paint(); } }, h('i')), msg('clips-backwards')),
      fld(h('button', { type: 'button', class: 'sw', role: 'switch', 'aria-checked': String(!!cur.mute), 'aria-label': msg('clips-silent'), 'data-k': 'rec.mute', onclick: () => { act('clip.mute', { k: sel }); g.paint(); } }, h('i')), msg('clips-silent'))
    );
    if (!cur.mode || cur.mode === 'FULL') {
      controls.splice(2, 0, slider('formant', msg('clip-editor-formant')));
      if (cur.pitch) controls.push(btn(msg('clip-editor-keep-formants'), 'rec.keep', () => {
        act('clip.set', { k: sel, set: { formantKeep: +!cur.formantKeep } }); g.paint();
      }, { 'aria-pressed': String(!!cur.formantKeep) }));
    }
  }
  if (!tr.freeze) controls.unshift(fld(h('button', { type: 'button', class: 'sw', role: 'switch', 'aria-checked': String(!!tr.arm), 'aria-label': msg('track-arm', { name }), 'data-k': 'rec.arm', onclick: () => { window.S88DawTracks.arm(t); g.paint(); } }, h('i')), msg('tree-arm')));
  if (g.G?.pick) {
    const mon = MONITORS.indexOf(String(tr.monitor || 'AUTO').toUpperCase());
    const warning = msg('recording-input-plays-the-input-back-to-you-wear-headphones');
    const visible = () => g.U.t === t && !g.U.shut && !g.U.bus && g.U.tab === 'sound' && g.U.docked !== false;
    const monitor = async (/** @type {number} */ v) => {
      const value = MONITORS[v];
      if (!value) return;
      if (value === 'IN') {
        A.inputSeen = visible;
        if (await C.exec('audio.input', { on: true, t, monitor: true }) === true) g.say(warning);
      } else {
        C.exec('audio.input', { on: false, t });
        if (v !== mon) act('io.track.monitor', { t, value });
      }
      g.paint();
    };
    const choices = [msg('parts-off'), msg('parts-auto'), msg('recording-input')];
    const closed = mon === 2 && !M.mic.listening(t);
    if (closed) choices.push(choices[2] + ' · ' + choices[0]);
    const field = g.G.pick(msg('recording-hear-yourself'), choices, closed ? 3 : mon < 0 ? 1 : mon, monitor);
    field.title = warning;
    const select = field.querySelector?.('select');
    if (select) {
      select.title = warning;
      if (closed) select.querySelectorAll('option')[3]?.setAttribute('disabled', '');
    }
    controls.unshift(field);
  }
  const acts = !clips.length ? [] : [
    g.enter && btn(msg('daw-record-and-edit'), 'recs', () => g.enter?.('room:recording')),
    g.U.toSounds && btn(msg('dev-replace'), 'sound', () => g.U.toSounds?.(t), { class: 'pl-b pl-q', title: msg('dev-replace-instrument') })
  ].filter(Boolean);
  return [{
    id: 'recordings' + t,
    name,
    icon: window.S88SynthIcons?.of(tr).id || 'audio',
    cls: 'inst lyr rec-card',
    actsW: acts.length ? 210 : 0,
    acts,
    sections: [{ w: [4, 5, 6], fits: true, body, list: controls }]
  }];
}
window.S88DawVoice = { ...window.S88DawVoice, expand, items, singing, recordings };

window.S88Daw.plug('sound', g => {
  const t = g.U.t, tr = S().tracks[t]; if (!tr || singing(t)) return []; const btn = (words, k, go, o = {}) => h('button', { type: 'button', class: 'pl-b', 'data-k': k, ...o, onclick: go }, words), act = (id, args, merge) => { C.front({ track: t }); if (tr.mode === 3) C.front({ pad: g.U.pad }); return g.act(id, args || {}, merge); }, host = window.S88Hosts && window.S88Hosts.at(S(), t), isStand = host?.id === 'stand', rack = host && host.kind !== 'drums' && !isStand;
  // The device strip skips this card. Build its tuning picker only when the grid draws it.
  const whole = () => {
    const pic = g.Z.shapeOf(tr), pad = tr.mode === 3 && tr.kit?.[g.U.pad];
    const name = pad ? g.padsOf(tr)[g.U.pad]
      : g.nice(tr.patch && tr.patch.name && tr.patch.name !== 'INIT' ? tr.patch.name : tr.name);
    const open = () => {
      if (isStand) return g.enter('room');
      if (window.S88Hosts?.face(S(), t)) g.U.rackDetail = t;
      g.enter('room:face');
    };
    const keep = e => g.ask(e.currentTarget, msg('voice-keep-it-as'), name.slice(0, 14), v => act('sound.keep', { value: v.slice(0, 14) }));
    const rooms = [
      !rack && btn(pad ? msg('voice-shape-drum') : msg('voice-shape-it'), 'shapeit',
        () => g.enter(shaper(tr)), { title: msg('voice-its-voices-and-what-moves-them') }),
      (host || pic) && btn(isStand ? msg('stand-open') : host ? msg('voice-open-face', { kind: host.kind }) : msg('voice-open-the-instrument'), 'face', open,
        { title: g.nice(host ? host.name : pic.name) + ', ' + msg('voice-as-large-as-the-page') }),
      !rack && btn(msg('voice-keep-it'), 'keepmine', keep, { title: msg('voice-as-my-own') })];
    const tuned = v => { act('track.tuning', { value: v }); if (!g.playing()) g.hearSoon(t); };
    const tunings = A.tuningOpts(tr.tuning, { label: msg('voice-song-tuning') }).map(o => g.nice(o.label || o));
    const tune = tr.mode !== 3 && [
      g.G.pick(msg('voice-tuning'), tunings, tr.tuning ? A.tuningAt(tr.tuning) : 0, tuned),
      btn(msg('voice-all-tunings'), 'tunings', () => g.enter('room:tuning'), { title: msg('voice-heard-and-drawn') })];
    // (a few buttons: one under another, and no wider than they are)
    return h('div', { class: 'g-list v-whole' }, rooms, tune);
  };
  const sound = { id: 'whole' + t, first: 1, name: msg('voice-whole-sound'),
    sections: [{ w: [2, 2, 2], fits: true, body: whole }] };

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
  const reads = (f, v) => f.key === 'rate' ? msg('unit-khz', { value: Units.number(v / 1000, { upTo: 2 }) }) : f.key === 'memory' ? v >= 1024 ? msg('unit-mb', { value: Units.number(v / 1024, { upTo: 1 }) }) : msg('unit-kb', { value: Units.number(v) }) : Units.number(v), called = p => p.name === 'FREE' ? msg('app-no-limit') : g.nice(p.name).replace(/khz/, 'kHz');
  function limits() {
    const now = L.of(S()) || {}, set = L.presetOf(S()), i = L.PRESETS.findIndex(p => p === set || p.name === (set && set.name || set)), held = L.FIELDS.filter(f => now[f.key]), says = held.map(f => msg('voice-limit', { name: g.nice(f.name), value: reads(f, now[f.key]) })).concat(now.converter && now.converter !== L.CONVERTERS[0] ? [msg('voice-converter-named', { name: g.nice(now.converter) })] : []);
    return { id: 'limits', name: msg('voice-limits'), sections: [{ fits: true, w: [3, 3, 4], body: () => { const l = L.PRESETS.map(called).concat(i < 0 ? [msg('voice-my-own')] : []), at = i < 0 ? L.PRESETS.length : i; return h('div', { style: { display: 'flex', 'flex-direction': 'column', gap: '10px', 'font-size': '14px', overflow: 'auto' } }, h('select', { class: 'pl-pick', 'aria-label': msg('voice-held-to'), 'data-k': 'heldto', style: { flex: 'none', width: '100%' }, onchange: e => { const p = L.PRESETS[e.target.selectedIndex]; if (p) act('limits.preset', { name: p.name }); } }, l.map((n, j) => h('option', { selected: j === at }, n))), h('div', { style: { 'line-height': '1.6', color: says.length ? 'var(--pl-ink)' : 'var(--pl-soft)' } }, says.length ? says.map(x => h('div', null, x)) : msg('voice-hold-the-song-to-what-a'))); } }],
      more: () => [{ name: msg('voice-each-one'), list: L.FIELDS.map(f => { const l = [0, ...new Set(CHOICES[f.key].concat(now[f.key] || []))].filter(v => !v || v <= f.hi).sort((a, b) => a - b), e = g.G.pick(g.nice(f.name), l.map(v => v ? reads(f, v) : msg('voice-free')), l.indexOf(now[f.key] || 0), v => act('limits.set', { key: f.key, value: l[v] })); e.title = f.tip; return e; }).concat(g.G.pick(msg('voice-converter'), L.CONVERTERS.map(c => g.nice(c)), Math.max(0, L.CONVERTERS.indexOf(now.converter)), v => act('limits.converter', { value: L.CONVERTERS[v] }))) }] };
  }
  return [
    tr.mode !== 4 && sound,
    ...(tr.mode < 3 ? window.S88DawLyrics(g, t, act) : []),
    tr.mode !== 4 && zones(), limits()
  ].filter(Boolean);
});
})();
