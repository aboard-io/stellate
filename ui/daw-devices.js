// The instrument and its modulation have their own tabs. FX starts with
// one grid per strip, including the selected pad on a drum track.
// A track that plays into another shows that instrument's devices.
(function () {
'use strict';
const W = window, msg = W.S88L10n.t, M = W.S88, A = W.S88App, P = W.S88Plain, SI = W.S88SynthIcons, { h, icon, menu } = P;
const S = () => M.song;
const T = W.S88DawTracks;
/** what of a sound is somewhere else here: its channel, its menu, and what moves it */
const ELSEWHERE = /^(level|whole|lfos|routes|padfx)/;

W.S88DawDevices = g => {
const { U, nice, color, act, paint, TR, K, Z } = g, R = W.S88DawMixing(g), kit = W.S88InstrumentKit; let RK = null; // (it waits for the first card)
const button = (k, name, go, more) => h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': k, onclick: go, ...more }, name);
const dots = (k, name, go) => button(k, icon('more', 16), e => go(e.currentTarget), { 'aria-label': msg('daw-menu-for', { name }), 'aria-haspopup': 'menu' });

// ======================================================================= the instrument
/** its most used settings, out of its own cards: of its model, its filter and its shape */
function main(cards) {
  const of = (/** @type {string} */ id, /** @type {number} */ n) => (cards.find(q => String(q.id).startsWith(id))?.sections[0].list || []).filter(Boolean).slice(0, n);
  const shape = of('shape', 9), model = of('model', 4);
  // (attack and release become one line, so there are six: a block as high as it is wide)
  // (bright and edge are one line too)
  const filter = of('filter', 6 - model.length), one = filter[1]?.pcFor?.k === 'res';
  return [...shape.slice(0, 1), ...shape.slice(1).slice(-1), ...model, ...filter.slice(0, one ? 6 : 5 - model.length)];
}
/** what the instrument of a track is called: its tab has the same name */
function nameOf(t) {
  const tr = S().tracks[t];
  if (!tr) return "";
  const into = TR.midiInto(t);
  if (into >= 0 && into !== t) return nameOf(into);
  if (tr.mode === 3 || tr.mode === 4) return nice(tr.name);
  return tr.patch.name === 'INIT' ? msg('daw-plain-sound') : nice(W.S88Hosts?.at(S(), t)?.name || tr.patch.name || tr.name);
}
/** whether it has a sound that something can move: a recording has none */
const moves = t => { const into = TR.midiInto(t); return S().tracks[into < 0 ? t : into]?.mode !== 4; };
/** what moves it: the one that was asked for, and it alone */
function mover(t) {
  const pad = S().tracks[t].mode === 3 ? U.pad : -1, id = W.S88Moving.cardOf(t, pad), all = g.soundCards(false);
  return [all.find(q => q.id === id) || all.find(q => q.id === 'lfos' + t)].filter(Boolean);
}
/** @param {string} title */
const allButton = title => button('all', msg('dev-all'), () => { U.wide = !U.wide; paint(); }, { 'aria-expanded': String(!!U.wide), 'aria-label': msg('dev-all-of', { name: title }) });
/** @param {number} t @param {string} title */
const headActs = (t, title) => {
  const small = innerWidth <= 820;
  const face = W.S88DawVoice?.expand?.(g, t);
  return {
    actsW: (small ? 130 : 190) + (face ? 42 : 0),
    acts: [!small && button('sound', msg('dev-replace'), () => U.toSounds(t), { title: msg('dev-replace-instrument') }),
      allButton(title),
      face && button('preset.big', icon('whole', 18), face.go, { title: face.label, 'aria-label': face.label }),
      dots('instrument.menu', title, el => menu(el, W.S88DawVoice.items(g, t, el), { label: title }))],
  };
};
// The compact device reads the native patch. All opens its existing deep editor.
/** @param {number} t */
function primary(t) {
  const tr = S().tracks[t], ops = W.S88Ops;
  const drum = tr.mode === 3;
  const patch = drum ? tr.kit?.[U.pad] : tr.patch;
  if (!kit || !patch || !drum && tr.host && tr.host.id !== 'rack' || tr.mode === 4) return [];
  const op = patch.ops?.[0], pad = drum && !patch.instrument, id = pad ? 'drums' : kit.instrumentId(patch);
  if (!id) return [];
  const rack = id==='rack' && W.S88Hosts.at(S(),t);
  const graph = rack && S().micro?.[rack.design]?.graph;
  const native = pad ? {kit:[patch]} : graph ? {...patch,graph} : patch;
  const base = ['tracks',t,...(drum ? ['kit',U.pad] : ['patch'])];
  const panel = kit.instrumentRegistry[id]?.panel;
  const list = kit.instrumentPanel(native).map(({binding:b,label,name,path,value,reason,graphKey}) => {
    const title = name || W.S88L10n.fromKey(label);
    if (reason) return h('span',{class:'pl-q','aria-disabled':'true',title},reason);
    const {icon,hue} = panel?.controls[b.index] || {};
    return K(title,graphKey ? ['micro',rack.design,...path] : base.concat(path),{min:b.min,max:b.max,def:b.def,value,icon,hue,step:1,
      format:(/** @type {number} */ v) => kit.formatControlValue(b,Math.round(v)),
      set:(/** @type {number} */ v,/** @type {string} */ drag) => {
        if (graphKey) {
          const knob=W.S88Hosts.knob(S(),t,graphKey);
          if (!knob) return;
          const edit=kit.controlEdit(b,Math.round(v));
          const result=W.S88Hosts.setOps(S(),t,graphKey,edit.value*knob.scale);
          if(result.error) W.S88Host.say(result.error);
          else g.edit(result.ops,title,drag);
          return;
        }
        const edits=kit.controlEdits(ops.get(S(),base),b,Math.round(v));
        g.edit(edits.map(e=>ops.set(base.concat(e.path),e.value)),title,drag);
      }});
  });
  const name = nameOf(t);
  const photo = id !== 'voice' && (patch.instrument || M.KINDS?.[op?.type]?.models) && !W.S88DawVoice?.singing(t) && W.S88ModelPictures?.photo(op,patch);
  // (its microphones stand over its photograph: a pad of a kit has none of its own)
  const miked = !!photo && !drum && !!W.S88ModelShapes?.of(M.layers(patch)[0]);
  if (miked) Z.mountPictures();
  const title = W.S88InstrumentName?.button(t, name, SI?.of(tr).id), head = headActs(t, name);
  // The picker may show a longer family label than the patch name (e.g. Init).
  if (title) head.actsW += 72;
  return [{id:'primary'+t,name:title?.textContent || name,title,
    ...photo ? W.S88ModelPictures.panel(photo,drum && patch.name ? nice(patch.name) : name,list,miked ? t : undefined) : {most:8,cls:'inst',sections:[{list}]}, ...head}];
}
/** @param {number} t */
function instrument(t) {
  const tr = S().tracks[t];
  if (!tr) return [];
  if (!U.wide) {
    const panel = primary(t);
    if (panel.length) {
      if (tr.mode===3 && g.soundCards) {
        const cards = g.soundCards(true).filter((/** @type {{id?:string}} */ q) => q.id === 'pads' || q.id?.startsWith('roomseq.'));
        for (const card of cards) if (card.id === 'pads') {
          card.title = null;
          if (panel[0].all) card.sections[0].w = [2,2,2];
        }
        return [...cards, ...panel];
      }
      if (W.S88DawVoice?.singing(t)) return [...panel, ...W.S88DawSinger.panel(g, t, true)];
      return panel;
    }
  }
  if (W.S88DawVoice?.singing(t)) {
    const cards = W.S88DawSinger.panel(g, t);
    if (U.wide && cards[0] && tr.patch && kit?.instrumentId(tr.patch)) {
      cards[0].acts.push(allButton(nameOf(t)));
      cards[0].actsW += 60;
    }
    return cards;
  }
  const sound = SI.of(tr), title = nameOf(t), every = g.soundCards(!U.wide);
  // (a recording first, and the way to a room after it)
  if (tr.mode === 4) return every.sort((a, b) => (a.id === 'doors') - (b.id === 'doors'));
  const all = every.filter(q => q.id && !ELSEWHERE.test(q.id));
  const wide = !!U.wide, { acts, actsW } = headActs(t, title);
  // (a rack, a drawn synth or a drum machine is its own panel, as a plug-in is)
  const plug = (RK ||= W.S88DawRacks(g)).card(t, { cls: 'inst', acts: acts.filter(e => e && (e.dataset.k !== 'all' || wide && (tr.mode === 3 && !!kit && !!tr.kit?.[U.pad] || tr.patch && kit?.instrumentId(tr.patch) === 'rack'))) });
  const own = { title: W.S88InstrumentName?.button(t, title, sound.id), acts, actsW, icon: sound.id, name: title };
  const drum = tr.mode === 3, model = !drum && Z.instrument(t)[0], cube = all.find(q => q.id === 'cube'), sings = all.filter(q => /^lyrics/.test(q.id) && q.first);
  /** @param {{id: string}} q */
  const isVoice = q => drum ? q.id === 'pads' : q.id === 'instrument' + t || q.id === 'roombody' + t;
  const seq = all.filter((/** @type {{id: string}} */ q) => q.id.startsWith('roomseq.'));
  const voice = all.find(isVoice);
  const pad = all.find((/** @type {{id: string}} */ q) => q.id === 'pad' + t);
  if (plug) return drum ? [plug, ...seq, voice && { ...voice, title: null }, pad] : [...sings, plug, ...seq];
  if (voice) {
    const first = { ...voice, ...own };
    return wide ? all.map((/** @type {{id: string}} */ q) => isVoice(q) ? first : q) : [first, ...seq, ...sings, ...(drum ? [pad] : [])];
  }
  const face = model ? model.sections[0].body : cube ? cube.sections[0].body : () => h('div', { class: 'dvface', style: { '--c': color(t) } }, icon(sound.id, 44), h('span', null, sound.name));
  const card = { ...own, id: 'device' + t, most: 9, cls: 'inst', sections: [{ body: face, fits: !model && !cube, w: model ? [3, 4, 6] : cube ? [3, 3, 4] : [1, 1, 1], list: wide ? [] : main(all) }] };
  // (its microphones are part of it: while they are up, they stand next to it)
  const mics = all.filter(q => q.id === 'mics');
  // (the words come first: they are what is sung, and all the rest is how)
  return [...sings, card, ...mics, ...(wide ? all.filter(q => q !== cube && !sings.includes(q) && q.id !== 'instrument' && q.id !== 'mics') : [])];
}

// ======================================================================= the effects
const grid=at=>W.S88DawEffects.card(g,at);

/** the cards of what is chosen. TAB: sound or effects; a bus and the master have effects only */
function cards(tab) {
  const s = S(), id = U.bus;
  if (!id) {
    const t = U.t, tr = s.tracks[t];
    if (tab !== 'effects') {
      const body = tr.stands >= 0 && A.standOf(t);
      const list = body && W.S88Hosts.params(s,t).filter(p => p.roomSlot === body.slot).map(p =>
        K(nice(p.name), ['room',body.slot,p.key], { value:p.value, def:p.def,
          format:v => W.S88Tabletop.shown(p.dial,v),
          set:(value,id) => act('room.set',{slot:body.slot,key:p.key,value},id) }));
      const showMod = (U.modOpen?.t === t || /^(lfos|routes|env)/.test(U.seek || '')) && moves(t);
      return [...instrument(t), list?.length && { id:'roombody'+t, name:body.name, sections:[{ list }] }, ...(showMod ? mover(t) : [])].filter(Boolean);
    }
    return [grid({ t }), Z.eq(t), W.S88DawEffects.channel({ g, R, button, tracks: T }, 't' + t, nice(tr.name), { t }, ['tracks', t], tr, color(t)), ...tr.mode === 3 ? g.padEffects(t, U.pad) : []];
  }
  if (id === 'master') {
    const { more, sections, ...card } = g.mixCards().find(q => q.id === 'song');
    return [grid({ g: -1 }), ...Z.songSet().map((q, i) => ({ id: 'master' + i, ...!i && { cls: 'g-square' }, name: q.name, off: q.off, actsW: 60, acts: Z.songSwitch(i, q.off ? msg('mixer-off') : msg('mixer-on')), sections: [{ ...q, off: false }] })), { ...card, name: msg('surface-channel'), sections }];
  }
  const n = Number(id.slice(3)), q = s.buses[n], eq = R.busEq(n);
  return [grid({ g: n }), { id: 'eq' + id, cls: 'g-square', name: eq.name, off: eq.off, actsW: 60, acts: eq.acts, sections: [eq] }, W.S88DawEffects.channel({ g, R, button, tracks: T }, id, g.busName(id), { g: n }, ['buses', n], q, g.busColor(n))];
}
/** whose devices they are: those of a track of notes only are those of the track that it plays, and that is said before them */
function shownOf(tab) {
  const into = U.bus ? -1 : TR.midiInto(U.t);
  return into < 0 ? { list: cards(tab) } : { t: into, first: { id: 'midi' + U.t, name: msg('midi-to'), sections: [{ w: [1, 1, 1], fits: true, body: (t => () => h('div', { class: 'dvmidi' }, TR.midiTo(t, 'dv' + t)))(U.t) }] } };
}

// Track identities survive edits and undo. Loading a song assigns fresh identities.
const labViews = new Map();
function modelLab(box) {
  const into = TR.midiInto(U.t), t = into < 0 ? U.t : into;
  const track = S().tracks[t], instrument = track?.patch?.instrument;
  if (!instrument || track.mode >= 3 || track.host) return false;
  const { id, controls } = instrument, kit = W.S88InstrumentKit, entry = kit?.instrumentRegistry?.[id];
  if (entry && !U.wide && kit.instrumentId(track.patch)) return false;
  const spec = entry?.spec || W.S88InstrumentSpecs[id];
  if (!spec) return false;
  const who = M.whos(), identity = who[t].id;
  for (const old of labViews.keys()) if (!who.some(track => track.id === old)) labViews.delete(old);
  if (!labViews.has(identity)) labViews.set(identity, new Map());
  const views = labViews.get(identity);
  if (!views.has(id)) views.set(id, {});
  // A moved track keeps its page but needs fresh song paths and callbacks.
  const key = JSON.stringify([identity, U.t, t, id, track.preset?.id, W.S88L10n.lang?.(),
    into >= 0 && [S().tracks[U.t]?.name, track.name]]);
  const syncMod = () => {
    const strip = box.querySelector('.ml-strip');
    if (!strip) return;
    const showMod = (U.modOpen?.t === t || /^(lfos|routes|env)/.test(U.seek || '')) && moves(t);
    let modBox = strip.querySelector('.ml-mod');
    if (!showMod) {
      modBox?.remove();
      strip.style.flexDirection = '';
      return;
    }
    strip.style.flexDirection = box.clientWidth >= 900 ? 'row' : '';
    if (!modBox) {
      modBox = h('div', { class: 'ml-mod body dv is-sound', style: { position: 'relative', flex: box.clientWidth >= 900 ? '1 1 460px' : '0 0 auto', minWidth: '0', '--c': color(t), '--tint': g.tint(color(t)) } });
      strip.append(modBox);
    }
    const list = mover(t);
    modBox.replaceChildren();
    g.D.lay(modBox, list, { stack: innerWidth <= 820 });
    list.forEach((q, i) => { if (q.id && modBox.children[i]) modBox.children[i].dataset.card ||= q.id; });
    if (U.seek) {
      const target = modBox.querySelector(`[data-card="${CSS.escape(U.seek)}"]`);
      U.seek = '';
      requestAnimationFrame(() => target?.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
    }
  };
  // Reuse the mounted panel and its SPL draft on repaint.
  const mounted = box.querySelector('.ml-face')?.children[0];
  if (mounted?.labKey === key) {
    mounted.sync(controls);
    syncMod();
    return true;
  }
  const path = ['tracks', t, 'patch', 'instrument', 'controls'];
  const label = spec.title ? W.S88L10n.fromKey(spec.title) : msg('model-lab-grand');
  Z.mountPictures();
  const view = W.S88ModelLab.face({
    spec, track: t, values: controls, state: views.get(id), t: msg, path: path.join('.'),
    art: { hammer: 'art/instruments/hammer.svg' },
    change(key, value, gesture) {
      g.edit([W.S88Ops.set([...path, key], value)], label, gesture && [identity, id, gesture].join('/'));
    },
    done: paint, seal: W.S88Doc.seal,
    reset() {
      const defaults = kit.createInstrument(spec).controls;
      g.edit([W.S88Ops.set(path, defaults)], label);
      paint();
    },
    hear(velocity, pitch) {
      M.start();
      M.flush?.();
      return g.heard(t, pitch, velocity, 1400);
    },
    replace: () => U.toSounds(t),
    close: entry && (() => { U.wide=false; paint(); }),
    source: values => kit.instrumentToSpl({ ...instrument, controls: values }, spec)
  });
  view.labKey = key;
  const route = into >= 0 && h('div', { class: 'dvmidi' }, msg('midi-to'), TR.midiTo(U.t, 'dv'+U.t));
  box.replaceChildren(h('div', { class: 'ml-strip', 'data-scroll': 'models' + U.t }, route, h('div', { class: 'ml-face' }, view)));
  syncMod();
  return true;
}


/** ID: a bus on the Map, which is not the one that is chosen in the song */
function draw(box, id = null, tab = 'sound') {
  if (id && id !== U.bus) { const was = U.bus; try { U.bus = id; return draw(box, null, tab); } finally { U.bus = was; } }
  if (!U.bus && tab === 'sound' && modelLab(box)) return;
  const of = shownOf(tab), chosen = U.t;
  if (tab === 'effects' && of.t == null && !U.seek) {
    if (W.S88DawEffects.reuse(box, U)) return;
  } else box._fxSnap = null;
  if (of.t == null) return lay(box, of.list, null, tab);
  // (everything here is made for the chosen track: that is the other one while it is made)
  try { U.t = of.t; lay(box, cards(tab), of.first, tab); } finally { U.t = chosen; }
}
function lay(box, made, first, tab) {
  const c = !U.bus ? color(U.t) : U.bus === 'master' ? T.INK : g.busColor(Number(U.bus.slice(3))), body = h('div', { class: 'body dv is-' + tab, 'data-scroll': 'dev' + (U.bus || U.t) + tab, style: { '--c': c, '--tint': g.tint(c) } }), list = [first, ...made].filter(Boolean);
  box.replaceChildren(body);
  // (a control that is asked for: its card has all of its controls out)
  if (U.seek) for (const q of list) if ((q.sections || []).some(s => (s.list || []).some(e => e?.dataset?.k === U.seek))) U.open.add(q.id);
  // (one card alone has the whole width: its picture takes what is left)
  if (list.length === 1 && list[0].sections?.[0]?.w) list[0] = { ...list[0], sections: list[0].sections.map((q, i) => i ? q : { ...q, w: [q.w[0], q.w[1], 99] }) };
  const each = g.D.lay(body, list, { stack: innerWidth <= 820 }) || [];
  // (which card is which effect, for the hand and for what goes to one)
  list.forEach((q, i) => { if (!each[i]) return; if (q.moves) each[i].dataset.slot = q.moves.list[q.moves.i].slot; if (q.id) each[i].dataset.card ||= q.id; });

  if (!U.seek) return;
  const name = CSS.escape(U.seek), e = body.querySelector(`[data-card="${name}"]`) || body.querySelector(`[data-k="${name}"]`)?.closest('[data-card]');
  U.seek = '';
  requestAnimationFrame(() => {
    if (!e?.isConnected) return;
    const r = e.getBoundingClientRect(), b = body.getBoundingClientRect();
    if (r.right > b.right || r.left < b.left) body.scrollLeft += r.left - b.left - 60;
    if (r.bottom > b.bottom || r.top < b.top) body.scrollTop += r.top - b.top - 12;
  });
}
return { draw, nameOf, moves };
};
})();
