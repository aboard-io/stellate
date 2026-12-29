// THE DEVICES OF A TRACK, each in its own tab (ui/daw-dock.js): the instrument; one thing at a time that moves it, in Mods; and in FX its
// effects as its sound goes through them, with the labs to add at the left, a + where another can go, and its channel last. A bus and the master have a chain of the same kind. A track of notes only has that of the
// track that it plays into. An effect is
// moved by its name, or by its menu. The cards are laid out by ui/daw-grid.js. Defines window.S88DawDevices: a function of
// the page's helpers (g).
(function () {
'use strict';
const W = window, msg = W.S88L10n.t, M = W.S88, A = W.S88App, P = W.S88Plain, SI = W.S88SynthIcons, { h, icon, menu } = P;
const S = () => M.song, busy = x => !!x && x.type !== 'OFF';
const T = W.S88DawTracks, { INK, toLevel, toUp, dbText } = T;
/** what of a sound is somewhere else here: its channel, its menu, and what moves it */
const ELSEWHERE = /^(level|whole|lfos|routes|padfx)/;

W.S88DawDevices = g => {
const { U, nice, color, act, paint, TR, K, Z } = g, R = W.S88DawMixing(g); let RK = null; // (it waits for the first card)
const button = (k, name, go, more) => h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': k, onclick: go, ...more }, name);
const dots = (k, name, go) => button(k, icon('more', 16), e => go(e.currentTarget), { 'aria-label': msg('daw-menu-for', { name }), 'aria-haspopup': 'menu' });

// ======================================================================= the instrument
/** its most used settings, out of its own cards: of its model, its filter and its shape */
function main(cards) {
  const of = (id, n) => (cards.find(q => String(q.id).startsWith(id))?.sections[0].list || []).filter(Boolean).slice(0, n);
  const shape = of('shape', 9), model = of('model', 4);
  // (attack and release become one line, so there are six: a block as high as it is wide)
  // (bright and edge are one line too)
  const filter = of('filter', 6 - model.length), one = filter[1]?.pcFor?.k === 'res';
  return [...shape.slice(0, 1), ...shape.slice(1).slice(-1), ...model, ...filter.slice(0, one ? 6 : 5 - model.length)];
}
/** what the instrument of a track is called: its tab has the same name */
function nameOf(t) {
  const tr = S().tracks[t], into = TR.midiInto(t);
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
function instrument(t) {
  if (W.S88DawVoice.singing(t)) return W.S88DawSinger.panel(g, t);
  const tr = S().tracks[t], sound = SI.of(tr), title = nameOf(t), every = g.soundCards(!U.wide);
  // (a recording first, and the way to a room after it)
  if (tr.mode === 4) return every.sort((a, b) => (a.id === 'doors') - (b.id === 'doors'));
  const all = every.filter(q => q.id && !ELSEWHERE.test(q.id));
  const wide = !!U.wide;
  const small = innerWidth <= 820, acts = [!small && button('sound', msg('dev-replace'), () => U.toSounds(t), { title: msg('dev-replace-instrument') }),
    button('all', msg('dev-all'), () => { U.wide = !wide; paint(); }, { 'aria-expanded': String(wide), 'aria-label': msg('dev-all-of', { name: title }) }),
    dots('instrument.menu', title, el => menu(el, W.S88DawVoice.items(g, t, el), { label: title }))];
  // (a rack, a drawn synth or a drum machine is its own panel, as a plug-in is)
  const plug = (RK ||= W.S88DawRacks(g)).card(t, { cls: 'inst', acts: acts.filter(e => e && e.dataset.k !== 'all') });
  const own = { acts, actsW: small ? 130 : 190, icon: sound.id, name: title };
  const drum = tr.mode === 3, rack = all[0]?.most === 8, model = !drum && Z.instrument(t)[0], cube = all.find(q => q.id === 'cube'), sings = all.filter(q => /^lyrics/.test(q.id) && q.first);
  if (plug) return drum ? [plug, ...all.slice(0, 1), all.find(q => q.id === 'pad' + t)] : [...sings, plug];
  // (a kit's first card is its pads, and a rack's its own controls)
  if (drum || rack) {
    const first = { ...all[0], ...own, title: null };
    return wide ? [first, ...all.slice(1)] : [first, ...sings, ...drum ? [all.find(q => q.id === 'pad' + t)] : []];
  }
  const face = model ? model.sections[0].body : cube ? cube.sections[0].body : () => h('div', { class: 'dvface', style: { '--c': color(t) } }, icon(sound.id, 44), h('span', null, sound.name));
  const card = { ...own, id: 'device' + t, most: 9, cls: 'inst', sections: [{ body: face, fits: !model && !cube, w: model ? [3, 4, 6] : cube ? [3, 3, 4] : [1, 1, 1], list: wide ? [] : main(all) }] };
  // (its microphones are part of it: while they are up, they stand next to it)
  const mics = all.filter(q => q.id === 'mics');
  // (the words come first: they are what is sung, and all the rest is how)
  return [...sings, card, ...mics, ...(wide ? all.filter(q => q !== cube && !sings.includes(q) && q.id !== 'instrument' && q.id !== 'mics') : [])];
}

// ======================================================================= the effects
/** a place for another effect. slot: that of the effect it goes before, or null for the last */
function plus(at, slot) {
  const k = slot == null ? 'addfx' : 'addfx.' + slot;
  return { fixed: true, px: 30, w: [1, 1, 1], el: h('div', { class: 'dvplus' }, h('button', { type: 'button', class: 'pl-b', 'data-k': k, 'aria-haspopup': 'menu', 'aria-label': msg('districts-add-effect'), title: msg('districts-add-effect'),
    onclick: e => g.effectMenu(e.currentTarget, at, slot == null ? undefined : (name, group) => {
      const merge = 'fx+' + performance.now(), list = () => A.insList(S(), at), to = A.insertFree(list());
      if (!g.addEffect(at,name,group,merge)) return;
      if (to !== slot) act('insert.move', { ...at, slot: to, to: slot }, merge);
      if (name === 'LOOPLAB') return g.openLooplab(at.t,slot);
      paint();
    }) }, icon('plus', 18))) };
}
/** the labs, each a press away, at the left of the chain whatever is in it; then all the rest, to search */
function labs(at) {
  const add = name => { if (!g.addEffect(at, name, 'labs')) return; paint(); requestAnimationFrame(() => [...document.querySelectorAll('.body.dv [data-slot]')].at(-1)?.scrollIntoView({ inline: 'nearest', block: 'nearest' })); };
  const tile = name => h('button', { type: 'button', class: 'pl-b fxadd', 'data-k': 'add.' + name, title: M.INSERT_TYPES.find(q => q.name === name)?.help || nice(name), onclick: () => add(name) }, h('i', { 'aria-hidden': 'true', html: W.S88Icons.svg(W.S88Icons.effect(name).icon, 24) }), h('span', null, nice(name)));
  return { id: 'labs', name: msg('districts-add-effect'), actsW: 40, acts: [button('addfx.all', icon('search', 16), e => g.effectMenu(e.currentTarget, at), { 'aria-haspopup': 'menu', 'aria-label': msg('dock-every-effect'), title: msg('dock-every-effect') })],
    sections: [{ w: [2, 2, 6], fits: true, body: () => h('div', { class: 'fxadds' }, Object.keys(M.LABS).map(tile)) }] };
}
function effects(at, inserts) {
  const list = (inserts || []).map((x, slot) => ({ x, slot })).filter(q => busy(q.x));
  return list.flatMap((q, i) => {
    const card = g.fxCard({ ...at, slot: q.slot }, q.x, { first: !i, last: i === list.length - 1, by: d => act('insert.move', { ...at, slot: q.slot, to: list[i + d].slot }) });
    card.moves = { list, i };
    return [plus(at, q.slot), card];
  }).concat(plus(at, null));
}

// ======================================================================= the channel
/** how loud, where between left and right, how much goes to each bus, and where all of it goes. at: { t } or { g } */
function channel(id, name, at, path, q, c) {
  const level = K(msg('track-volume'), [...path, 'level'], { step: 0.1, value: toUp(q.level ?? 80), def: toUp(at.g != null ? 100 : 80), color: c, format: up => dbText(toLevel(up)), set: (up, drag) => g.set([...path, 'level'], 'VOLUME')(toLevel(up), drag) });
  const says = R.goesTo(at), vca = at.g != null && (q.vca ?? 100) !== 100;
  const sends = R.sentTo(at).map(k => R.sendKnob(at, k));
  const more = button('send+' + id, [icon('plus', 14), msg('mixer-add-send')], e => R.sendMenu(e.currentTarget, at), { 'aria-haspopup': 'menu', class: 'pl-b pl-q dvsend' });
  return { id: 'channel' + id, name: msg('surface-channel'), actsW: 90, most: 4, acts: [button('out', says, e => R.outMenu(e.currentTarget, at, name), { 'aria-haspopup': 'menu', 'aria-label': msg('mixer-out-of', { name, to: says }), title: msg('mixer-goes-to-short', { to: says }) })],
    sections: [{ list: [level, K(msg('track-pan'), [...path, 'pan'], { min: -100, max: 100, def: 0, mid: true, shape: 'dial', color: c, format: g.panText }), ...sends,
      vca && K(msg('mixing-vca'), [...path, 'vca'], { max: 200, def: 100, color: c }), more].filter(Boolean) }] };
}

/** the cards of what is chosen. TAB: sound, mods or effects; a bus and the master have effects only */
function cards(tab) {
  const s = S(), id = U.bus;
  if (!id) {
    const t = U.t, tr = s.tracks[t];
    if (tab === 'mods' && moves(t)) return mover(t);
    if (tab !== 'effects') {
      const body = tr.stands >= 0 && A.standOf(t);
      const list = body && W.S88Hosts.params(s,t).filter(p => p.roomSlot === body.slot).map(p =>
        K(nice(p.name), ['room',body.slot,p.key], { value:p.value, def:p.def,
          format:v => W.S88Tabletop.shown(p.dial,v),
          set:(value,id) => act('room.set',{slot:body.slot,key:p.key,value},id) }));
      return [...instrument(t), list?.length && { id:'roombody'+t, name:body.name, sections:[{ list }] }, tab === 'sound' && W.S88DawLoops(g)].filter(Boolean);
    }
    return [labs({ t }), ...effects({ t }, tr.inserts), Z.eq(t), channel('t' + t, nice(tr.name), { t }, ['tracks', t], tr, color(t)), ...tr.mode === 3 ? g.padEffects(t, U.pad) : []];
  }
  if (id === 'master') {
    const { more, sections, ...card } = g.mixCards().find(q => q.id === 'song');
    return [labs({ g: -1 }), ...effects({ g: -1 }, s.mix?.inserts), ...Z.songSet().map((q, i) => ({ id: 'master' + i, name: q.name, off: q.off, actsW: 60, acts: Z.songSwitch(i, q.off ? msg('mixer-off') : msg('mixer-on')), sections: [{ ...q, off: false }] })), { ...card, name: msg('surface-channel'), sections }];
  }
  const n = Number(id.slice(3)), q = s.buses[n], eq = R.busEq(n);
  return [labs({ g: n }), ...effects({ g: n }, q.inserts), { id: 'eq' + id, name: eq.name, off: eq.off, actsW: 60, acts: eq.acts, sections: [eq] }, channel(id, g.busName(id), { g: n }, ['buses', n], q, g.busColor(n))];
}
/** whose devices they are: those of a track of notes only are those of the track that it plays, and that is said before them */
function shownOf(tab) {
  const into = U.bus ? -1 : TR.midiInto(U.t);
  return into < 0 ? { list: cards(tab) } : { t: into, first: { id: 'midi' + U.t, name: msg('midi-to'), sections: [{ w: [1, 1, 1], fits: true, body: (t => () => h('div', { class: 'dvmidi' }, TR.midiTo(t, 'dv' + t)))(U.t) }] } };
}

/** an effect taken by its name goes with the hand, and is put before or after the ones it passes */
function drag(box, at) {
  if (box.matches('.phone, .rows')) return; // (there they lie in rows, and the menu of each moves it)
  const all = [...box.querySelectorAll('[data-slot]')];
  if (all.length < 2) return;
  all.forEach((e, i) => {
    const grip = e.querySelector('header, .fst-top');
    grip?.classList.add('dvgrip');
    if (grip) W.S88Hold.over(grip, ev => {
      if (ev.button || ev.target.closest('button:not(.fst-name), select')) return;
      const x0 = ev.clientX, mid = all.map(q => { const r = q.getBoundingClientRect(); return r.left + r.width / 2; });
      let to = i, moved = false;
      W.S88Hold.start(ev, { waits: true, cancel: paint,
        move(q) {
          const dx = q.clientX - x0;
          if (!moved && Math.abs(dx) < 6) return;
          moved = P.dragging = true;
          e.classList.add('up');
          e.style.transform = `translateX(${dx / (e.getBoundingClientRect().width / e.offsetWidth || 1)}px)`;
          to = mid.filter((m, k) => k !== i && mid[i] + dx > m).length;
          all.forEach((a, k) => { if (k !== i) a.classList.toggle('gives', k > i ? k <= to : k >= to); });
        },
        end() {
          if (!moved) return;
          e.addEventListener('click', v => { v.stopPropagation(); v.preventDefault(); }, { capture: true, once: true });
          if (to !== i) act('insert.move', { ...at, slot: +e.dataset.slot, to: +all[to].dataset.slot }); else paint();
        } });
    });
  });
}

// Keep the page and audition settings when an edit or undo repaints the dock.
// The document owns all eight values, including edits made outside this panel.
const labViews = new Map();
function modelLab(box) {
  const into = TR.midiInto(U.t), t = into < 0 ? U.t : into;
  const track = S().tracks[t], instrument = track?.patch?.instrument;
  if (!instrument || track.mode >= 3 || track.host) return false;
  const { id, controls } = instrument, spec = W.S88InstrumentSpecs[id];
  if (!spec) return false;
  const who = M.whos(), identity = who[t].id;
  for (const old of labViews.keys()) if (!who.some(track => track.id === old)) labViews.delete(old);
  if (!labViews.has(identity)) labViews.set(identity, new Map());
  const views = labViews.get(identity);
  if (!views.has(id)) views.set(id, {});
  // A moved track keeps its page but needs fresh song paths and callbacks.
  const key = [identity, U.t, t, id].join('/');
  const mounted = box.querySelector('.ml-face')?.children[0];
  if (mounted?.labKey === key) {
    mounted.sync(controls);
    return true;
  }
  const path = ['tracks', t, 'patch', 'instrument', 'controls'];
  const label = msg(spec.title || 'model-lab-grand');
  const view = W.S88ModelLab.face({
    spec, values: controls, state: views.get(id), t: msg, path: path.join('.'),
    art: { piano: 'art/instruments/concert-grand.svg', hammer: 'art/instruments/hammer.svg', model: 'art/instruments/' + id + '.svg' },
    change(key, value, gesture) {
      g.edit([W.S88Ops.set([...path, key], value)], label, gesture && [identity, id, gesture].join('/'));
    },
    done: paint, seal: W.S88Doc.seal,
    reset() {
      const defaults = W.S88InstrumentKit.createInstrument(spec).controls;
      g.edit([W.S88Ops.set(path, defaults)], label);
      paint();
    },
    hear(velocity, pitch) {
      M.start();
      M.flush?.();
      return g.heard(t, pitch, velocity, 1400);
    },
    close: () => U.toSounds(t),
    source: values => W.S88InstrumentKit.instrumentToSpl({ ...instrument, controls: values }, spec)
  });
  view.labKey = key;
  const next = button('to-loops', [msg('playing-loops'), icon('fwd', 14)], () => {
    const loops = box.nextElementSibling;
    loops.scrollIntoView({ block: 'nearest', inline: 'start' });
    loops.querySelector('.py-ring')?.focus({ preventScroll: true });
  }, { class: 'pl-b ml-next' });
  box.replaceChildren(h('div', { class: 'ml-face' }, view), next);
  if (into >= 0) box.prepend(h('div', { class: 'dvmidi' }, msg('midi-to'), TR.midiTo(U.t, 'dv'+U.t)));
  return true;
}


/** ID: a bus on the Map, which is not the one that is chosen in the song */
function draw(box, id = null, tab = 'sound') {
  if (id && id !== U.bus) { const was = U.bus; try { U.bus = id; return draw(box, null, tab); } finally { U.bus = was; } }
  if (!U.bus && tab === 'sound') {
    // Keep the mounted panel (and its SPL draft) while the looper changes state.
    const into = TR.midiInto(U.t), track = S().tracks[into < 0 ? U.t : into];
    if (track?.patch?.instrument) {
      const strip = box.querySelector('.ml-strip') || h('div', { class: 'ml-strip' }, h('div'), h('div'));
      if (modelLab(strip.children[0])) {
        if (!strip.parentElement) box.replaceChildren(strip);
        strip.dataset.scroll = 'models' + U.t;
        const slot = strip.children[1], loops = W.S88DawLoops(g, into < 0 ? U.t : into);
        const key = [loops.key, strip.clientWidth, strip.clientHeight].join('/');
        if (slot.loopKey !== key || U.seek) {
          lay(slot, [loops], null, tab);
          slot.loopKey = key;
        }
        return;
      }
    }
  }
  const of = shownOf(tab), chosen = U.t;
  if (of.t == null) return lay(box, of.list, null, tab);
  // (everything here is made for the chosen track: that is the other one while it is made)
  try { U.t = of.t; lay(box, cards(tab), of.first, tab); } finally { U.t = chosen; }
}
function lay(box, made, first, tab) {
  const c = !U.bus ? color(U.t) : U.bus === 'master' ? INK : g.busColor(Number(U.bus.slice(3))), body = h('div', { class: 'body dv is-' + tab, 'data-scroll': 'dev' + (U.bus || U.t) + tab, style: { '--c': c, '--tint': g.tint(c) } }), list = [first, ...made].filter(Boolean);
  box.replaceChildren(body);
  // (a control that is asked for: its card has all of its controls out)
  if (U.seek) for (const q of list) if ((q.sections || []).some(s => (s.list || []).some(e => e?.dataset?.k === U.seek))) U.open.add(q.id);
  // (one card alone has the whole width: its picture takes what is left)
  if (list.length === 1 && list[0].sections?.[0]?.w) list[0] = { ...list[0], sections: list[0].sections.map((q, i) => i ? q : { ...q, w: [q.w[0], q.w[1], 99] }) };
  g.D.lay(body, list, { stack: innerWidth <= 820 });
  // (which card is which effect, for the hand and for what goes to one)
  const at = U.bus ? { g: U.bus === 'master' ? -1 : Number(U.bus.slice(3)) } : { t: U.t }, shown = list;
  shown.forEach((q, i) => { if (q.moves) body.children[i].dataset.slot = q.moves.list[q.moves.i].slot; if (q.id) body.children[i].dataset.card ||= q.id; });
  drag(body, at);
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
