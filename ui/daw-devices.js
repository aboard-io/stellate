// THE DEVICES OF A TRACK, from left to right as its sound goes: the instrument, its effects, and its channel, with a + where
// another effect can go (docs/DAW.md). A group, a shared effect and the master have a chain of the same kind. An effect is
// moved by its name, or by its menu. The cards are laid out by ui/daw-grid.js. Defines window.S88DawDevices: a function of
// the page's helpers (g).
(function () {
'use strict';
const W = window, msg = W.S88L10n.t, M = W.S88, A = W.S88App, P = W.S88Plain, SI = W.S88SynthIcons, { h, icon, menu } = P;
const S = () => M.song, busy = x => !!x && x.type !== 'OFF';
const T = W.S88DawTracks, { INK, toLevel, toUp, dbText } = T;
/** what of a sound is somewhere else here: its channel and its menu */
const ELSEWHERE = /^(level|whole)/;

W.S88DawDevices = g => {
const { U, nice, color, act, paint, TR, K, Z } = g, R = W.S88DawMixing(g);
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
function instrument(t) {
  const tr = S().tracks[t], sound = SI.of(tr), all = g.soundCards().filter(q => q.id && !ELSEWHERE.test(q.id));
  // (a recording first, and the way to a room after it)
  if (tr.mode === 4) return g.soundCards().sort((a, b) => (a.id === 'doors') - (b.id === 'doors'));
  const title = tr.mode === 3 ? nice(tr.name) : tr.patch.name === 'INIT' ? msg('daw-plain-sound') : nice(W.S88Hosts?.at(S(), t)?.name || tr.patch.name || tr.name), wide = !!U.wide;
  const small = innerWidth <= 820, acts = [!small && button('sound', msg('dev-replace'), () => U.toSounds(), { title: msg('dev-replace-instrument') }),
    button('all', msg('dev-all'), () => { U.wide = !wide; paint(); }, { 'aria-expanded': String(wide), 'aria-label': msg('dev-all-of', { name: title }) }),
    dots('instrument.menu', title, el => menu(el, W.S88DawVoice.items(g, t, el), { label: title }))];
  const own = { acts, actsW: small ? 130 : 190, icon: sound.id, name: title };
  const drum = tr.mode === 3, rack = all[0]?.most === 8, model = !drum && Z.instrument(t)[0], cube = all.find(q => q.id === 'cube'), sings = all.filter(q => /^lyrics/.test(q.id) && q.first);
  // (a kit's first card is its pads, and a rack's its own controls)
  if (drum || rack) {
    const first = { ...all[0], ...own, title: null };
    return wide ? [first, ...all.slice(1)] : [first, ...sings, ...drum ? [all.find(q => q.id === 'pad' + t), g.padEffect(t, U.pad)] : []];
  }
  // (a singer's picture is the words that are sung)
  const words = !model && !cube && !wide && sings[0], sung = () => h('div', { class: 'dvsung' }, h('h4', null, words.name), words.sections[0].body());
  const face = model ? model.sections[0].body : cube ? cube.sections[0].body : words ? sung : () => h('div', { class: 'dvface', style: { '--c': color(t) } }, icon(sound.id, 44), h('span', null, sound.name));
  const card = { ...own, id: 'device' + t, most: 9, cls: 'inst', sections: [{ body: face, fits: !model && !cube, w: model ? [3, 4, 6] : cube || words ? [3, 3, 4] : [1, 1, 1], list: wide ? [] : main(all) }] };
  // (its microphones are part of it: while they are up, they stand next to it)
  const mics = all.filter(q => q.id === 'mics');
  return [card, ...mics, ...(wide ? all.filter(q => q !== cube && q.id !== 'instrument' && q.id !== 'mics') : sings.filter(q => q !== words))];
}

// ======================================================================= the effects
/** a place for another effect. slot: that of the effect it goes before, or null for the last */
function plus(at, slot, full) {
  const k = slot == null ? 'addfx' : 'addfx.' + slot;
  return { fixed: true, px: full ? 6 : 30, w: [1, 1, 1], el: h('div', { class: 'dvplus' }, full ? null : h('button', { type: 'button', class: 'pl-b', 'data-k': k, 'aria-haspopup': 'menu', 'aria-label': msg('districts-add-effect'), title: msg('districts-add-effect'),
    onclick: e => g.effectMenu(e.currentTarget, at, slot == null ? undefined : (name, group) => {
      const merge = 'fx+' + performance.now(), list = () => (at.t != null ? S().tracks[at.t] : S().groups[at.g]).inserts, to = A.insertFree(list());
      if (g.addEffect(at, name, group, merge) && to !== slot) act('insert.move', { ...at, slot: to, to: slot }, merge);
      paint();
    }) }, icon('plus', 18))) };
}
/** what an effect's … has */
function effectMenu(el, at, list, i) {
  const { x, slot } = list[i], on = x.on !== 0, move = d => act('insert.move', { ...at, slot, to: list[i + d].slot });
  menu(el, [{ label: on ? msg('mixer-turn-off') : msg('mixer-turn-on'), go: () => act('insert.bypass', { ...at, slot }) },
    { label: msg('dev-earlier'), off: !i, go: () => move(-1) }, { label: msg('dev-later'), off: i === list.length - 1, go: () => move(1) },
    '-', { label: msg('app-remove'), bad: true, go: () => act('insert.remove', { ...at, slot }) }].filter(Boolean), { label: g.fxName(x) });
}
function effects(at, inserts) {
  const list = (inserts || []).map((x, slot) => ({ x, slot })).filter(q => busy(q.x)), full = list.length >= M.MAX_INSERTS;
  return list.flatMap((q, i) => {
    const card = g.fxCard({ ...at, slot: q.slot }, q.x, el => effectMenu(el, at, list, i));
    card.moves = { list, i };
    return [plus(at, q.slot, full), card];
  }).concat(plus(at, null, full));
}

// ======================================================================= the channel
/** how loud, where between left and right, how much goes to each shared effect, and where all of it goes */
function channel(id, name, path, q, c, out) {
  const level = K(msg('track-volume'), [...path, 'level'], { step: 0.1, value: toUp(q.level ?? 80), def: toUp(80), color: c, format: up => dbText(toLevel(up)), set: (up, drag) => g.set([...path, 'level'], 'VOLUME')(toLevel(up), drag) });
  return { id: 'channel' + id, name: msg('surface-channel'), actsW: 90, most: 4, acts: [button('out', out.says, e => out.go(e.currentTarget), { 'aria-haspopup': 'menu', 'aria-label': msg('mixer-out-of', { name, to: out.says }), title: msg('mixer-goes-to-short', { to: out.says }) })],
    sections: [{ list: [level, K(msg('track-pan'), [...path, 'pan'], { min: -100, max: 100, def: 0, mid: true, shape: 'dial', color: c, format: g.panText }),
      ...(S().fx || []).map((f, i) => busy(f) && K(msg('dev-send', { to: nice(f.type) }), [...path, 'sends', i], { def: 0, shape: 'cap', color: c }))].filter(Boolean) }] };
}

/** the cards of what is chosen */
function cards() {
  const s = S(), id = U.bus;
  if (!id) {
    const t = U.t, tr = s.tracks[t];
    return [...instrument(t), ...effects({ t }, tr.inserts), Z.eq(t), channel('t' + t, nice(tr.name), ['tracks', t], tr, color(t), { says: R.goesTo(t), go: el => R.goes(el, t) })];
  }
  const parts = g.mixCards(), n = Number(id.replace(/\D/g, ''));
  if (id === 'master') {
    const { more, sections, ...card } = parts.find(q => q.id === 'song');
    return [...Z.songSet().map((q, i) => ({ id: 'master' + i, name: q.name, off: q.off, actsW: 60, acts: Z.songSwitch(i, q.off ? msg('mixer-off') : msg('mixer-on')), sections: [{ ...q, off: false }] })), { ...card, name: msg('surface-channel'), sections }];
  }
  if (id.startsWith('bus')) return parts.filter(q => q.id === 'ret' + n);
  const q = s.groups[n], card = parts.find(q => q.id === id), eq = card.more()[0];
  return [...effects({ g: n }, q.inserts), { id: 'eq' + id, name: eq.name, off: eq.off, sections: [eq] }, channel(id, g.groupName(n), ['groups', n], q, INK, { says: R.groupTo(n), go: el => R.groupGoes(el, n) })];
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

function draw(box) {
  const c = U.bus ? INK : color(U.t), body = h('div', { class: 'body dv', 'data-scroll': 'dev' + (U.bus || U.t), style: { '--c': c, '--tint': g.tint(c) } }), list = cards();
  box.replaceChildren(body);
  // (a control that is asked for: its card has all of its controls out)
  if (U.seek) for (const q of list.filter(Boolean)) if ((q.sections || []).some(s => (s.list || []).some(e => e?.dataset?.k === U.seek))) U.open.add(q.id);
  g.D.lay(body, list);
  // (which card is which effect, for the hand and for what goes to one)
  const at = U.bus ? { g: Number(U.bus.replace(/\D/g, '')) } : { t: U.t }, shown = list.filter(Boolean);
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
return { draw };
};
})();
