// AN INSTRUMENT ON ITS OWN FACE, as a room. A modelled instrument is drawn large, from above and from its side, where it is played
// and with its microphones: take them, or what plays it, and move them. A rack or a drum machine is its real panel, with its
// cables. Under it is every setting it has, in modules by what they are for. docs/SURFACE.md.
// Fills S88Rooms.made.face. The drawings are ui/kit/model-pictures.js, the panels ui/rack-studio.js and ui/kit/classic-drums.js,
// which are fetched when a rack is first seen (ui/rack-panels.js).
(function () {
'use strict';
const msg = window.S88L10n.t;
const M = window.S88, A = window.S88App, P = window.S88Plain, CT = window.S88Controls, RP = window.S88RackPanels, { h, icon } = P, S = () => M.song, at = t => window.S88Hosts ? window.S88Hosts.at(S(), t) : null;
/** which face a sound has: 'model', 'rack', 'drums', 'studio', or '' */
const faceOf = (g, t) => { const tr = S().tracks[t], a = tr && at(t); return !tr ? '' : a ? a.kind : g.Z.shapeOf(tr) ? 'model' : ''; };

window.S88Rooms.made.face = async (el, g) => {
  await window.S88Rooms.need('room-face.css');
  const bar = h('div', { class: 'rbar' }), top = h('div', { class: 'fc-top' }), low = h('div', { class: 'fc-strip' }); el.append(bar, top, low); let leave = () => {}, wide = true, mounted = '', gone = false, failed = '';
  const t = () => g.U.t, hear = () => { if (!g.playing()) g.hearSoon(t(), S().tracks[t()].mode === 3 ? g.U.pad : undefined); }, stop = () => { if (mounted && window.S88RackStudio) window.S88RackStudio.stopAll(); mounted = ''; leave(); leave = () => {}; };
  /** sections of settings as modules, each with its name */
  const modules = (secs, id, most = 6) => secs.map((s, i) => ({ id: id + i, name: s.name, most, sections: [{ ...s, name: '' }] }));
  /** the knobs of a rack, a drum machine or a studio, by the part of it they are on */
  const knobs = () => RP.parts(g, t());
  function model() {
    const T = t(), [pic, mics] = g.Z.instrument(T), c = g.color(T), PP = ['tracks', T, 'patch'], E = (name, o) => g.G.every(PP, g.G.PF, c, name, o), side = pic.sections[0].body;
    top.className = 'fc-top'; const drawn = w => { const l = [...side(w).children]; return h('div', { class: 'fc-pics' + (l.length < 2 ? ' one' : '') }, l); };
    g.D.lay(top, [{ ...pic, id: 'fpic', sections: [{ w: [4, 11, 99], body: drawn }] }, mics].filter(Boolean));
    low.hidden = false; g.D.lay(low, modules([...g.D.parts(g.G.layer(PP.concat('ops', 0), c, 0), []), ...g.D.parts([...E(msg('face-filter'), { only: g.G.FILT, skip: ['menv'] }), ...E(msg('face-colour'), { only: g.G.COL, lists: { rate: M.DAC_RATES } })], [])].filter(s => s.name !== 'Kind'), 'fm'));
  }
  async function panel(kind) {
    const T = t(), a = at(T), id = kind + T + ':' + (kind === 'studio' ? a.id : a.design ?? a.name); top.className = 'fc-panel'; if (mounted === id && top.firstChild) return; stop(); mounted = id; top.replaceChildren(h('p', { class: 'rnone', role: 'status', style: { color: '#f4f1ea' } }, msg('face-getting-its-panel')));
    try { if (kind !== 'studio') await RP.ready(); } catch (e) { failed = e.message; } if (gone || mounted !== id) return;
    if (failed) { top.replaceChildren(h('p', { class: 'rnone', style: { color: '#f4f1ea' } }, msg('face-its-panel-did-not-load-its'))); return; }
    if (kind === 'studio') { top.replaceChildren(h('iframe', { class: 'fc-in fc-studio', title: g.nice(a.name), allow: 'autoplay; microphone; midi', src: 'room.html#track:' + T })); return; }
    const box = h('div', { class: 'fc-in' }); top.replaceChildren(box);
    window.S88RackStudio.mountTrack(box, T, { changed: () => { if (!gone) strip(); } });
    leave = () => window.S88RackStudio.leave(box);
  }
  /** what a studio on a track is asked: a setting ready made, what plays it, and what the keys play in it */
  function studio(T, a) {
    const st = a.host.state, one = (label, key, opts, now, put) => h('label', { class: 'fc-pick' }, h('b', null, label), h('select', { class: 'pl-pick', 'data-k': key, onchange: e => { put(e.target.value); g.paint(); } }, opts.map(([v, w]) => h('option', { value: v, selected: String(v) === String(now) }, w)))), set = (o, label) => g.act('instrument.state', { t: T, state: { ...JSON.parse(JSON.stringify(st)), ...o } }), ready = a.def.presets(), own = a.host.notes === 'OWN';
    return [ready.length && one(msg('face-preset'), 'preset', [['', msg('face-choose')], ...ready.map((p, i) => [i, g.nice(p.name)])], '', v => { if (v === '') return; const s = JSON.parse(JSON.stringify(ready[+v].state)); if (a.id !== 's85') return g.act('instrument.state', { t: T, state: s }); const now = JSON.parse(JSON.stringify(st)); s.piece.tracks.forEach((x, i) => { if (window.S88S85.TRACKS[i].name === s.part) now.piece.tracks[i].code = x.code; }); now.part = s.part; g.act('instrument.state', { t: T, state: now }); }),
      one(msg('face-played-by'), 'notes', [['KEYS', msg('face-its-row-s-notes')], ['OWN', a.id === 'drone' ? msg('face-nothing-it-is-held') : msg('face-its-own-notes')]], a.host.notes, v => g.act('instrument.notes', { t: T, value: v })),
      ...(own ? [] : (a.def.choices || []).map(([k, label, opts]) => one(g.nice(label), 'state' + k, opts.map(x => [x, g.nice(String(x))]), st[k], v => set({ [k]: v })))),
      !own && a.def.face === 'frame' && st.song && one(msg('face-keys-play'), 'keysplay', st.song.tracks.map((q, i) => [i, g.nice(q.name)]).filter(([i]) => [0, 1].includes(st.song.tracks[i].mode)), st.play, v => set({ play: +v }))];
  }
  const plugs = window.S88DawRacks(g);
  /** the name of an instrument that has presets, which goes back to its track, and the presets themselves */
  const named = T => {
    if (!plugs.at(T)) return null;
    const choose = window.S88InstrumentName?.button(T, plugs.title(T), 'synth:RACK');
    return [h('button', { type: 'button', class: 'pl-b pl-q fc-name', 'data-k': 'back', title: msg('rack-panel-close'), 'aria-label': msg('rack-panel-close'), onclick: () => { Object.assign(g.U, { t: T, tab: 'sound', shut: false }); window.S88Surface.page.leave(); g.paint(); } }, icon('back1', 18), !choose && h('span', null, plugs.title(T))), choose, plugs.bar(T)].filter(Boolean);
  };
  const strip = () => { low.hidden = wide; if (wide) return; const x = low.scrollLeft; low.replaceChildren(); low.className = 'fc-strip'; low.removeAttribute('style'); g.D.lay(low, modules(knobs(), 'fk')); low.scrollLeft = x; };
  let detail = g.U.rackDetail ?? -1, source = null;
  delete g.U.rackDetail;
  /** what the face of a machine in a rack asks of this page (ui/kit/fx-face.js): its settings are the rack's own knobs */
  const native = window.S88Hosts?.nativeFace, faceHost = T => ({ id: 'tracks.' + T + '.rack', at: { t: T }, whole: true, fine: true, color: g.color(T), song: S, nice: g.nice, paint: g.paint,
    get: () => native(S(), T), remove() {}, sound: () => { Object.assign(g.U, { t: T, tab: 'sound' }); g.paint(); },
    dest: k => { const p = native(S(), T)?.knobs[k]; return p && p.slot >= 0 ? { id: 'RACK ' + (p.slot + 1), t: T } : null; },
    run: (cmd, { k, value }, merge, label) => { const p = native(S(), T)?.knobs[k]; if (!p) return; window.S88C.front({ track: T }); window.S88C.exec('track.knob', { t: T, key: p.key, value: window.S88Hosts.fromNorm(p, value / 100) }, { ...(merge && { merge }), label }); hear(); } });
  let stand = null; // (the face that is up: { key, el })
  const away = () => { stand?.el.end(); stand = null; };
  function standing(T) {
    const x = native && native(S(), T); if (!x) { away(); return null; }
    const key = T + '.' + x.type; if (stand?.key !== key) { away(); stand = { key, el: window.S88FxFace.face(faceHost(T), { inline: true }) }; } else stand.el.show();
    return stand.el;
  }
  function instrument(T, a, b) {
    stop();
    low.hidden = true;
    top.className = 'fc-main';
    top.replaceChildren();
    const title = window.S88InstrumentName?.button(T, a.name, 'synth:RACK') || h('h2', null, a.name);
    const open = b(msg('rack-make-open'), 'openrack', () => {
      detail = T;
      source = null;
      paint();
    });
    const hearIt = b(msg('face-hear-it'), 'hearit', () =>
      g.heard(T, g.homeNote(S().tracks[T]), 100, 1200));
    const H = window.S88Hosts;
    const code = b(msg('rack-make-text'), 'racktext', () => {
      source = { t: T, text: H.write(S(), T) };
      paint();
    });
    if (source?.t !== T) {
      bar.replaceChildren(...(named(T) || [title]), h('span', { class: 'sp' }), open, hearIt, code);
      const whole = standing(T);
      if (whole) { top.append(whole); return; }
      top.append(h('div', { class: 'fc-bank', role: 'group', 'aria-label': a.name },
        CT.instrument(g, T)));
      return;
    }
    const area = h('textarea', { class: 'pl-in', 'aria-label': msg('rack-make-text'),
      spellcheck: false, oninput: e => { source.text = e.target.value; } });
    area.value = source.text;
    const back = b(msg('rack-make-close'), 'rackback', () => { source = null; paint(); });
    const use = b(msg('rack-make-use'), 'rackuse', async () => {
      const { data, error } = await H.read(area.value);
      if (gone || T !== t() || !area.isConnected) return;
      if (error || data.id !== 'rack') return g.say(error || msg('rack-make-no-rack'));
      if (g.act('instrument.put', { t: T, data })) { source = null; g.paint(); }
    });
    bar.replaceChildren(title, use, back);
    top.append(area);
  }
  function paint() {
    if (gone) return; const T = t(), tr = S().tracks[T], kind = faceOf(g, T), a = at(T), x = low.scrollLeft; window.S88C.front({ track: T }); const b = (words, key, go) => h('button', { type: 'button', class: 'pl-b', 'data-k': key, onclick: go }, words);
    const made = kind === 'rack' && window.S88Hosts.face(S(), T);
    if (detail !== T || !made) detail = -1;
    if (made && detail < 0) { instrument(T, a, b); return; }
    away();
    const label = g.nice(a?.name || tr.patch?.name || tr.name);
    const plug = named(T); const cased = plug && plugs.shut(T) && b(msg('rack-open'), 'opencase', () => plugs.openCase(T)); bar.replaceChildren(...[...(plug || [window.S88InstrumentName?.button(T, label, window.S88SynthIcons?.of(tr).id) || h('h2', null, label)]), S().tracks.some((q, i) => faceOf(g, i) && i !== T) && h('select', { class: 'pl-pick', 'aria-label': msg('face-which-sound'), 'data-k': 'which', onchange: e => { g.U.t = +e.target.value; g.paint(); } }, S().tracks.map((q, i) => (faceOf(g, i) || i === T) && h('option', { value: i, selected: i === T }, g.nice(q.name))).filter(Boolean)), h('span', { class: 'sp' }), cased,
      ...(kind === 'studio' ? studio(T, a) : []), (kind === 'rack' || kind === 'drums' || kind === 'studio' && window.S88Hosts.params(S(), T).length) && h('button', { type: 'button', class: 'pl-b lamp', 'data-k': 'knobs', style: { '--l': '#ffd023' }, 'aria-pressed': String(!wide), title: msg('face-every-knob-of-it-by-the'), onclick: () => { wide = !wide; g.paint(); } }, msg('face-all-its-knobs')), kind && b(msg('face-hear-it'), 'hearit', () => g.heard(T, tr.mode === 3 ? g.U.pad : g.homeNote(tr), 100, 1200)), !plug && (kind === 'rack' || kind === 'studio') && b(msg('face-keep-as-my-own'), 'keephost', e => g.ask(e.currentTarget, msg('face-keep-it-as'), g.nice(a.name), v => { const no = window.S88Hosts.save(S(), T, v.slice(0, 24)); g.say(no || msg('face-is-kept-under-sounds-yours', { value: v })); if (!no) g.browse.again(); })), kind === 'model' && b(msg('face-shape-its-sound'), 'shape', () => g.enter('room:model')), kind === 'model' && b(msg('face-keep-as-my-own'), 'keep', e => g.ask(e.currentTarget, msg('face-keep-it-as'), g.nice(tr.patch.name || tr.name).slice(0, 14), v => { window.S88C.front({ track: T }); g.act('sound.keep', { value: v.slice(0, 14) }); }))].filter(Boolean));
    if (made) {
      wide = true;
      bar.querySelector('[data-k=knobs]')?.remove();
      bar.querySelector('[data-k=keephost]')?.remove();
      bar[plug ? 'append' : 'prepend'](b(msg('rack-make-close'), 'rackback', () => {
        detail = -1;
        paint();
      }));
    }
    if (!['rack', 'drums', 'studio'].includes(kind)) stop(); low.hidden = false;
    const grab = kind === 'model' && top.contains(document.activeElement) && document.activeElement.closest('.mp-grab'), held = grab && { g: grab.dataset.g, far: !!grab.closest('[data-mp-side]') }; // (a microphone moved by the arrow keys is still in hand after)
    if (kind === 'model') { top.replaceChildren(); top.removeAttribute('style'); low.replaceChildren(); low.className = 'fc-strip'; low.removeAttribute('style'); model();
      if (held) { window.S88ModelPictures.tick(performance.now() + 300); const m = top.querySelector((held.far ? 'svg[data-mp-side]' : 'svg[data-mp]:not([data-mp-side])') + ` [data-g="${held.g}"]`); if (m) m.focus({ preventScroll: true }); } }
    else if (kind === 'rack' || kind === 'drums' || kind === 'studio') { panel(kind); strip(); if (kind === 'rack' && window.S88RackStudio && mounted && top.querySelector('.rk-page')) window.S88RackStudio.refresh(); }
    else { low.hidden = true; top.className = 'fc-top'; top.replaceChildren(h('div', { class: 'rnone' }, h('p', null, tr.mode === 4 ? msg('face-this-row-plays-recordings-not-an') : msg('face-this-sound-is-made-of-waves')), tr.mode !== 4 && b(msg('face-shape-it'), 'shape', () => g.enter('room:model')))); }
    low.scrollLeft = x;
  }
  let size = ''; const ro = new ResizeObserver(() => { const n = el.clientWidth + 'x' + el.clientHeight; if (size && n !== size && !P.dragging && !gone) g.keep(paint); size = n; }); ro.observe(el);
  const frame = () => { if (gone) return; if (top.querySelector('.mp')) window.S88ModelPictures.tick(); requestAnimationFrame(frame); }; frame(); // (the drawings follow the song: the page draws only the drawer's)
  return { paint, close: () => { gone = true; away(); ro.disconnect(); stop(); }, keys: () => false };
};
window.S88Rooms.made.face.of = faceOf;
})();
