// WHERE EACH SOUND GOES: the buses, their sends and their menus, for the mixer's strips and the devices of a track; and the order of
// a sound's effects and what ducks them. Modules for the DAW page's grid (docs/DAW.md), plugged in with S88Daw.plug.
//   Where it goes   the sounds, the buses and the master, joined by lines. A sound dragged onto a bus goes through it; onto
//                   another sound, it plays that one's instrument. Pressing a sound gives the same as a list, for the keyboard
//   Order           a sound's effects as the sound passes through them, moved by dragging or with the arrows; under each that
//                   can listen to another sound, which one
(function () {
'use strict';
const msg = window.S88L10n.t;
const Units = window.S88Units;
const M = window.S88, A = window.S88App, E = window.S88Edits, P = window.S88Plain, { h, menu } = P, knob = window.S88Controls.control;
const S = () => M.song, clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v)), DUCK = '#c02a45';
const buses = () => S().buses || [], MOST = M.MAX_BUSES, busy = (/** @type {{ type?: string } | null | undefined} */ x) => !!x && x.type !== 'OFF';
/** what a new send starts at */
const SENT = 50;

document.head.append(h('style', null, `
.mx-map { position: relative; overflow: hidden auto } .mx-map > div { position: relative; min-height: 100% } .mx-map svg { position: absolute; left: 0; top: 0; pointer-events: none }
.pl .mx-n { position: absolute; height: 28px; padding: 0 10px; border-radius: 8px; font-size: 13px; font-weight: 600; line-height: 28px; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; background: #fff; box-shadow: 0 1px 3px rgba(24,30,34,.34); touch-action: none }
.pl .mx-n.snd, .pl .mx-n.bus { background: var(--c); color: #fff } .pl .mx-n.snd { cursor: grab } .pl .mx-n.snd.off { opacity: .45 } .pl .mx-n.all { background: var(--pl-ink); color: #fff } .pl .mx-n.new { background: rgba(255,255,255,.82); box-shadow: none; border: 2px dashed #b4bcbd; color: var(--pl-soft); text-align: center; padding: 0 4px; line-height: 24px }
.pl .mx-n.can { box-shadow: 0 0 0 2px #fff, 0 0 0 4px #aab1b2 } .pl .mx-n.over { box-shadow: 0 0 0 2px #fff, 0 0 0 5px var(--pl-ink) } .pl .mx-n[aria-pressed=true] { box-shadow: 0 0 0 2px #fff, 0 0 0 4px var(--c) }
.mxcolours { display: flex; flex-wrap: wrap; gap: 3px; padding: 3px 9px 9px } .pl .mxcolours button { width: 30px; height: 30px; padding: 0; border-radius: 6px; background: var(--c); color: #fff; display: grid; place-items: center } .pl .mxcolours button[aria-pressed=true] { box-shadow: 0 0 0 2px #fff inset, 0 0 0 2px var(--c) } @media (pointer: coarse) { .pl .mxcolours button { width: 44px; height: 44px } }
.mx-ord { display: grid; grid-template-rows: auto auto; align-content: center; gap: 0 8px; position: relative } .mx-ord .wire { grid-row: 1; grid-column: 1 / -1; align-self: center; height: 3px; border-radius: 2px; background: var(--c) }
.pl .mx-fx { grid-row: 1; min-width: 0; height: 58px; padding: 0 6px; border-radius: 11px; font-size: 13px; font-weight: 700; background: linear-gradient(#fff, #e9ecec); box-shadow: var(--pl-lift); position: relative; overflow: hidden; text-overflow: ellipsis; cursor: grab; touch-action: none } .pl .mx-fx.off { color: #7b8286; background: #e6e9e9 } .pl .mx-fx.up { z-index: 3; cursor: grabbing; box-shadow: 0 8px 22px rgba(24,30,34,.35) }
.mx-end { grid-row: 1; align-self: center; justify-self: stretch; text-align: center; font-size: 12px; font-weight: 700; color: #fff; background: var(--c); border-radius: 8px; padding: 6px 4px; position: relative; overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
.mx-key { grid-row: 2; min-width: 0; display: flex; flex-direction: column; gap: 3px; font-size: 12px; font-weight: 600; color: var(--pl-soft) } .mx-key::before { content: ""; align-self: center; width: 0; height: 15px; border-left: 2.5px dotted #b4bcbd } .mx-key.on::before { border-color: ${DUCK} } .pl .mx-key .pl-pick { width: 100%; min-width: 0; height: 32px; padding-left: 8px; font-size: 13px; color: var(--pl-ink) }
`));

/** what an effect hears another sound for */
const HEARS = window.S88L10n.table(() => ({ LIMITLAB: msg('mixing-opened-by'), PITCHLAB: msg('mixing-speaks-with'), USER: msg('mixing-second-input') })), // (an effect that names its input is asked in its own word)
  hears = x => window.S88D.effectSheet(x, S())?.input?.label || HEARS[x.type] || msg('mixing-ducked-by');

/** where a track or a group goes, as menus (the mixer's strips and the picture below ask for the same) */
window.S88DawMixing = g => {
  const { U, nice, act, ask, paint } = g, LETTERS = 'ABCDEFGHIJKLMNOP', C = window.S88C, name = k => g.busName('bus' + k), last = () => buses().length - 1;
  /** the sends that a hand has put on a strip: one that is turned all the way down stays there */
  const added = U.sent ||= new Set();
  /** the strips: at is { t }, { t, pad } or { g }, as the commands take it */
  const own = at => at.g != null ? 'bus' : at.pad != null ? 'pad' : 'track', key = (at, k) => [own(at), at.g ?? at.t, at.pad, k].join('.');
  const stripOf = at => at.g != null ? buses()[at.g] : at.pad != null ? A.padStrip(S().tracks[at.t], at.pad) : S().tracks[at.t];
  const pathOf = at => at.g != null ? ['buses', at.g] : at.pad != null ? ['tracks', at.t, 'kit', at.pad, 'strip'] : ['tracks', at.t];
  /** whether a line over the song moves this send */
  const lined = (at, k) => (S().automation || []).some(({ target: q }) => q && (at.g != null ? q.module === 'bus' && q.k === at.g && q.param === 'bus_send' + LETTERS[k]
    : !q.module && (q.track | 0) === at.t && (q.pad ?? -1) === (at.pad ?? -1) && q.param === 'send' + LETTERS[k]));
  /** the buses that a strip sends to, by their numbers */
  const sentTo = at => { const q = stripOf(at) || {}; return buses().map((_, k) => k).filter(k => q.sends?.[k] > 0 || q.sendPre?.[k] || added.has(key(at, k)) || lined(at, k)); };
  const canSend = (at, k) => C.can(own(at) + '.send', { ...at, k });
  const send = (at, k, value, merge) => act(own(at) + '.send', { ...at, k, value }, merge);
  /** (its own things to do are first in the menu that every slider has: ui/midi-knobs.js) */
  const itsOwn = (at, k, e) => Object.assign(e, { items: () => sendItems(at, k) });
  /** a send of a strip: how much goes to a bus. o: how it looks */
  const sendKnob = (at, k, o) => itsOwn(at, k, g.K(name(k), [...pathOf(at), 'sends', k], { def: 0, shape: 'cap', color: g.busColor(k), about: msg('mixer-send-of', { name: msg('mixing-this'), to: name(k) }), set: (v, id) => send(at, k, v, id), ...o }));
  function putSend(at, k, merge) { added.add(key(at, k)); send(at, k, SENT, merge); paint(); }
  function cutSend(at, k) {
    const m = 'send-' + performance.now();
    added.delete(key(at, k));
    if (stripOf(at).sendPre?.[k]) act(own(at) + '.sendPre', { ...at, k }, m);
    send(at, k, 0, m);
    paint();
  }
  /** what a send has beside how much it is: whether the fader is before it, and away with it */
  const sendItems = (at, k) => [{ label: msg('mixing-before-fader'), check: true, on: !!stripOf(at).sendPre?.[k], go: () => { act(own(at) + '.sendPre', { ...at, k }); paint(); } },
    { label: msg('mixing-remove-send'), bad: true, go: () => cutSend(at, k) }];
  /** another send: to a bus there is, or to a new one */
  const sendMenu = (el, at) => { const has = sentTo(at), free = buses().map((_, k) => k).filter(k => !has.includes(k) && canSend(at, k)), room = buses().length < MOST;
    const fresh = effect => m => { added.add(key(at, last())); send(at, last(), SENT, m); };
    menu(el, [free.length && { head: msg('mixing-send-to') }, ...free.map(k => ({ label: name(k), go: () => putSend(at, k) })), free.length && '-',
      room && { label: msg('mixing-new-bus'), go: () => newBus({}, fresh()) }, room && { label: msg('mixing-new-effect-bus'), go: () => effectBus(el, fresh()) }], { label: msg('mixer-add-send') }); };
  /** a new bus. then(merge): what goes to it, in the same step of undo */
  function newBus(args, then, merge = 'bus+' + performance.now()) {
    if (!act('bus.add', args, merge)) return false;
    then?.(merge);
    paint();
    return true;
  }
  /** a new bus with an effect on it, chosen from all there are */
  const effectBus = (el, then) => window.S88DawEffects.open(el, { g, label: msg('mixing-new-effect-bus'), names: M.offeredInserts(false).map(y => y.name), heard: (type, kind) => window.S88DawEffects.heardOn(g, { bus: null }, type, kind),
    add: (type, kind) => { const m = 'bus+' + performance.now(), known = M.INSERT_TYPES.some(y => y.name === type);
      newBus(known ? { type } : { name: nice(type).slice(0, 24) }, merge => { if (known && kind?.part >= 0)
          act('insert.lab', {g:last(),slot:0,type,p:M.labPart(type,kind.part)},merge);
        if (!known) { g.addEffect({ g: last() }, type, kind, merge); act('insert.mix', { g: last(), slot: 0, value: 100 }, merge); } then?.(merge); }, m); } });

  /** where strip AT can go: the master, or a bus */
  const outs = at => { const cmd = own(at) + '.out', now = stripOf(at).out || 0, to = (value, m) => act(cmd, { ...at, value }, m);
    return [{ label: msg('daw-master'), on: !now, go: () => to(0) }, ...buses().map((_, k) => k).filter(k => at.g == null || k !== at.g && !A.busReaches(S(), k, at.g)).map(k => ({ label: name(k), on: now === k + 1, go: () => to(k + 1) })),
      buses().length < MOST && { label: msg('mixing-new-bus'), go: () => newBus({}, m => to(buses().length, m)) }]; };
  const outMenu = (el, at, label) => menu(el, [{ head: msg('mixer-output') }, ...outs(at)], { label: msg('mixer-where-goes', { name: label }) });
  /** where sound T can be put, as a list. The same places a drag has */
  const goes = (el, t) => { const tr = S().tracks[t], into = E.playsInto(S(), t), can = S().tracks.map((x, k) => k).filter(k => k !== t && !E.whyNotInto(S(), t, k));
    menu(el, [{ head: msg('mixer-output') }, ...outs({ t }),
      ...(can.length || into >= 0 ? [{ head: msg('midi-to') }, { label: msg('midi-own'), on: into < 0, go: () => act('track.playsInto', { t, value: 0 }) }, ...can.map(k => ({ label: nice(S().tracks[k].name), on: into === k, go: () => act('track.playsInto', { t, value: k + 1 }) }))] : [])], { label: msg('mixer-where-goes', { name: nice(tr.name) }) }); };
  /** @type {Record<string, string>} */
  const MIX_COLOURS = { green: 'mixing-colour-green', orange: 'mixing-colour-orange', pink: 'mixing-colour-pink', purple: 'mixing-colour-purple', red: 'mixing-colour-red', sky: 'mixing-colour-sky', teal: 'mixing-colour-teal', yellow: 'mixing-colour-yellow' };
  /** the colours that a bus can have */
  const colours = k => h('div', { class: 'mxcolours', role: 'group', 'aria-label': msg('mixing-colour') }, M.COLORS.map((c, i) => { const said = msg(MIX_COLOURS[c.toLowerCase()] || 'mixing-colour-sky'), on = buses()[k].color === c;
    return h('button', { type: 'button', style: { '--c': g.busHue(c) }, title: said, 'aria-label': said, 'aria-pressed': String(on), onclick: () => { P.closeMenu(); act('bus.color', { g: k, value: c }); paint(); }  }); }));
  const moveBus = (k, to) => { if (!act('bus.move', { from: k, to })) return; added.clear(); if (U.bus === 'bus' + k) U.bus = 'bus' + to; paint(); };
  /** what a bus is, where it stands, and away with it */
  const busMenu = (el, k) => menu(el, [{ head: name(k) }, window.S88Bench.item({g:k}), colours(k), { label: msg('cube-bus-open'), go: () => { act('stage.bus', { value: k + 1 }); U.stage = true; U.stageMode = 'cube'; paint(); } }, { label: msg('mixer-rename'), go: () => ask(el, msg('mixing-bus-name'), name(k), v => act('bus.rename', { g: k, value: v })) }, { label: msg('mixer-output'), go: () => outMenu(el, { g: k }, name(k)) }, { label: msg('mixer-add-send'), go: () => sendMenu(el, { g: k }) }, '-',
    { label: msg('mixing-move-left'), off: !k, go: () => moveBus(k, k - 1) }, { label: msg('mixing-move-right'), off: k >= last(), go: () => moveBus(k, k + 1) }, '-',
    { label: msg('app-remove'), bad: true, go: () => { added.clear(); if (U.bus === 'bus' + k) U.bus = null; act('bus.remove', { g: k }); paint(); } }], { label: name(k) });
  /** the name of the place that a strip goes to */
  const goesTo = at => { const into = at.t != null ? E.playsInto(S(), at.t) : -1, o = stripOf(at).out || 0; return into >= 0 ? nice(S().tracks[into].name) : o && buses()[o - 1] ? name(o - 1) : msg('daw-master'); };
  // ---- a bus's EQ
  const EQ = window.S88L10n.table(() => ([[msg('mixing-low-cut'), 'cut'], [msg('mixing-low'), 'low'], [msg('mixing-middle'), 'mid'], [msg('mixing-middle-at'), 'midF'], [msg('mixing-high'), 'high']])), hz = v => Units.hz(v), full = e => Object.assign({}, A.EQ_DEF, M.EQ_MORE(), e);
  const db = v => Units.db(M.eqDb(v), { places: 1, sign: true }), saysEq = { cut: v => v < 1 ? msg('mixer-off') : hz(M.eqLowHz(v)), midF: v => hz(M.eqMidHz(v)) };
  const curve = (e,W,H) => h('span',{class:'eqpic','aria-hidden':'true',
    html:'<svg viewBox="0 0 '+W+' '+H+'" width="'+W+'" height="'+H+'">'+window.S88Controls.eqPicture(full(e),W,H)+'</svg>'});
  const busEq = k => { const q = buses()[k], on = !!q.eq && q.eq.on !== 0, c = g.busColor(k), said = msg('mixer-eq-of', { name: name(k) });
    return { name: msg('mixer-eq'), off: !on, w: [2, 3, 3], body: (W, H) => curve(q.eq, Math.round(W), Math.round(H)),
      acts: [h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'buseq' + k, 'aria-label': said, 'aria-pressed': String(on), onclick: () => { act('bus.eqOn', { g: k }); paint(); } }, on ? msg('mixer-on') : msg('mixer-off'))],
      list: EQ.map(([label, f]) => knob({ id: 'geq' + k + f, song: ['buses', k, 'eq', f].join('.'), k: 'eq' + f, label, min: 0, max: 127, def: full(null)[f], value: full(q.eq)[f], mid: !saysEq[f], hue: saysEq[f] ? 'plain' : 'tone', shape: 'cap', color: c, format: saysEq[f] || db, set: (v, id) => act('bus.eq', { g: k, band: f, value: v }, id + f), done: paint })) }; };
  /** which sound an effect listens to, and what of it. For drums, one drum of them */
  const listens = ({ t, slot }, x) => {
    if (!A.hasKey(x)) return [];
    const a = { t, slot }, all = A.keyChoices(S(), a), now = A.keyIndex(S(), a, x), cap = hears(x);
    const say = (q, i) => i ? q.label.split(': ').map(nice).join(', ') : q.label === 'NONE' ? msg('mixer-nothing') : msg('mixer-itself');
    return [h('label', { class: 'fld' }, h('select', { class: 'pl-pick', 'data-k': 'key' + slot, 'aria-label': g.fxName(x) + ', ' + cap, onchange: e => act('insert.key', { ...a, value: e.target.selectedIndex }) }, all.map((q, i) => h('option', { selected: i === now }, say(q, i)))), h('b', null, cap)),
      A.keyed(x) && x.key >= 0 && knob({ id: 'khp' + slot, label: msg('mixer-low-cut-of-key'), min: 0, max: 127, def: 0, value: x.keyHp || 0, hue: 'tone', shape: 'dial', color: g.color(t), format: v => v < 1 ? msg('mixer-off') : Units.hz(M.eqCutHz ? M.eqCutHz(v) : v), about: msg('mixer-it-takes-no-notice-of-what'), set: (v, id) => act('insert.keyHp', { ...a, value: v }, id), done: g.paint })];
  };
  return { goes, goesTo, outMenu, busMenu, newBus, effectBus, busEq, sentTo, stripOf, pathOf, sendKnob, sendMenu, itsOwn, send, listens };
};

window.S88Daw.plug('mix', g => {
  const { nice, color, act, paint } = g, n = S().tracks.length, gs = buses(), { goes, busMenu } = window.S88DawMixing(g), gname = k => g.busName('bus' + k);
  const cords = () => S().tracks.flatMap((tr, t) => (tr.inserts || []).filter(x => A.activeKey(S(), x) && S().tracks[x.key]).map(x => [x.key, t])).filter(([a, b]) => a !== b);
  function map(W, H) {
    const ducks = cords(), side = ducks.length || S().tracks.some((_, t) => E.playsInto(S(), t) >= 0) ? 30 : 0, tap = matchMedia('(pointer: coarse)').matches ? 44 : 28, row = Math.max(tap + 3, Math.min(tap + 18, (H - 4) / n)), tall = Math.max(H, row * Math.max(n, gs.length + 1) + 4), cw = clamp((W - side) * 0.27, 74, 170), xg = side + (W - side - cw) / 2, xs = W - Math.min(cw, 112) - 3, sw = Math.min(cw, 112);
    // (the buses and the master stand where they are seen at first, beside a list of tracks that may be longer than its card)
    const yt = t => row * t + row / 2 + 2, slots = gs.length + (gs.length < MOST ? 1 : 0), seen = Math.min(tall, Math.max(H, (tap + 3) * slots + 4)), yg = k => seen * (k + 0.5) / slots, ys = seen / 2, box = h('div', { style: { height: tall + 'px' } }), NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('width', W); svg.setAttribute('height', tall); svg.setAttribute('aria-hidden', 'true');
    const line = (d, c, w = 3, dash) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('fill', 'none'); p.setAttribute('stroke', c); p.setAttribute('stroke-width', w); p.setAttribute('stroke-linecap', 'round'); if (dash) p.setAttribute('stroke-dasharray', dash); svg.append(p); return p; };
    const bow = (x0, y0, x1, y1) => { const m = (x1 - x0) * 0.5; return `M${x0} ${y0}C${x0 + m} ${y0} ${x1 - m} ${y1} ${x1} ${y1}`; }, loop = (a, b, r) => { const x = side + 1; return `M${x} ${a}C${x - r} ${a} ${x - r} ${b} ${x - 4} ${b}`; }, arrow = (y, c) => line(`M${side - 8} ${y - 4}L${side - 3} ${y}L${side - 8} ${y + 4}`, c, 2.4);
    // (a sound straight to the master passes over the buses, thin, so the buses' own lines are the ones that are read)
    S().tracks.forEach((tr, t) => { const into = E.playsInto(S(), t), o = tr.out || 0; if (into >= 0) { line(loop(yt(t), yt(into), 34), color(t), 3); arrow(yt(into), color(t)); return; } if (o > 0 && gs[o - 1]) line(bow(side + cw, yt(t), xg, yg(o - 1)), color(t), 4); else line(bow(side + cw, yt(t), xs, ys), color(t), gs.length ? 2 : 3).setAttribute('opacity', tr.mute ? 0.25 : gs.length ? 0.5 : 0.8); });
    gs.forEach((q, k) => { const o = q.out | 0, down = o - 1 > k ? 1 : -1; if (o && gs[o - 1]) line(`M${xg + cw / 2} ${yg(k) + down * tap / 2}V${yg(o - 1) - down * tap / 2}`, g.busColor(k), 4); else line(bow(xg + cw, yg(k), xs, ys), g.busColor(k), 4); });
    ducks.forEach(([a, b]) => { line(loop(yt(a) + 5, yt(b) - 5, 30), DUCK, 2.4, '1 6'); arrow(yt(b) - 5, DUCK); });
    const at = (x, y, w) => ({ left: x + 'px', top: y - tap / 2 + 'px', height: tap + 'px', lineHeight: tap + 'px', width: w + 'px' });
    const sounds = S().tracks.map((tr, t) => { const into = E.playsInto(S(), t), o = tr.out || 0, on = ducks.filter(q => q[1] === t).map(q => nice(S().tracks[q[0]].name));
      const e = h('button', { type: 'button', class: 'mx-n snd' + (tr.mute ? ' off' : ''), 'data-k': 'goes' + t, 'data-drop': 't' + t, 'aria-haspopup': 'menu', style: { ...at(side + 1, yt(t), cw), '--c': color(t) }, title: msg('mixer-drag-it-to-where-it-should'),
        'aria-label': msg('mixer-track-routing', {
          track: nice(tr.name),
          route: into >= 0 ? 'instrument' : 'output',
          destination: into >= 0 ? nice(S().tracks[into].name)
            : o && gs[o - 1] ? gname(o - 1) : msg('mixer-the-whole-song'),
          ducking: on.length ? 'yes' : 'no',
          sources: window.S88L10n.list(on)
        })
      }, nice(tr.name));
      drag(e, t);
      return e;
    });
    function drag(e, t) {
      const can = d => d === 'song' || d === 'new' || d[0] === 'g' || (d[0] === 't' && d !== 't' + t && !E.whyNotInto(S(), t, +d.slice(1)));
      e.addEventListener('click', ev => { if (e.moved) { e.moved = false; ev.stopPropagation(); return; } goes(e, t); });
      e.addEventListener('pointerdown', ev => { if (ev.button) return; const x0 = ev.clientX, y0 = ev.clientY, r = box.getBoundingClientRect(), z = r.width / box.offsetWidth || 1, all = [...box.querySelectorAll('[data-drop]')]; let live = null, over = null; e.setPointerCapture(ev.pointerId); e.moved = false;
        const move = q => { if (!live) { if (Math.hypot(q.clientX - x0, q.clientY - y0) < 6) return; e.moved = true; P.dragging = true; live = line('', color(t), 4, '2 7'); all.forEach(a => a.classList.toggle('can', can(a.dataset.drop))); }
          live.setAttribute('d', bow(side + cw, yt(t), (q.clientX - r.left) / z, (q.clientY - r.top) / z)); const under = document.elementsFromPoint(q.clientX, q.clientY).find(a => a.dataset && a.dataset.drop && can(a.dataset.drop)); if (under !== over) { if (over) over.classList.remove('over'); if (under) under.classList.add('over'); over = under || null; } };
        const end = q => { e.removeEventListener('pointermove', move); e.removeEventListener('pointerup', end); e.removeEventListener('pointercancel', end); if (!live) return; P.dragging = false; live.remove(); all.forEach(a => a.classList.remove('can', 'over')); const d = q.type === 'pointerup' && over ? over.dataset.drop : null;
          if (d) { if (d[0] === 't') act('track.playsInto', { t, value: +d.slice(1) + 1 }); else { const m = 'goes+' + performance.now(); if ((S().tracks[t].playsInto ?? -1) >= 0) act('track.playsInto', { t, value: 0 }, m); if (d === 'new') act('bus.add', {}, m); act('track.out', { t, value: d === 'song' ? 0 : d === 'new' ? buses().length : +d.slice(1) + 1 }, m); } } paint(); };
        e.addEventListener('pointermove', move); e.addEventListener('pointerup', end); e.addEventListener('pointercancel', end); }); }
    box.append(svg, ...sounds, ...gs.map((q, k) => h('button', { type: 'button', class: 'mx-n bus', 'data-drop': 'g' + k, 'data-k': 'mg' + k, 'aria-haspopup': 'menu', style: { ...at(xg, yg(k), cw), '--c': g.busColor(k) }, onclick: e => busMenu(e.currentTarget, k) }, gname(k))),
      gs.length < MOST ? h('button', { type: 'button', class: 'mx-n new', 'data-drop': 'new', 'data-k': 'mgnew', style: at(xg, yg(gs.length), cw), title: msg('mixer-drag-sounds-here-to-turn-them'), onclick: () => act('bus.add', {}) }, msg('mixing-new-bus')) : '', h('span', { class: 'mx-n all', 'data-drop': 'song', style: at(xs, ys, sw) }, msg('daw-master')));
    return h('div', { class: 'mx-map', 'data-scroll': 'goes' }, box);
  }
  return [
    { id: 'where', name: msg('mixer-where-it-goes'), sections: [{ fits: true, w: [4, 5, 8], body: map }], before: 'song' },
    { id: 'finalchain', name: msg('chain-final-mix-reverb-delay'), sections: [{ fits: true, w: [4, 5, 8], body: () => Reflect.get(window, 'S88DawEffects').finishingChain(g) }], before: 'song' },
  ];
});

/** things a sound passes through, in order. Each is dragged along, or moved with the arrows. o: {list: [{at, name, on, key}], id, c, from, to, move(from, to)}; at is its place in the song's list */
function chain(g, o) {
  const n = o.list.length, box = h('div', { class: 'mx-ord', style: { '--c': o.c, 'grid-template-columns': `minmax(0, .7fr) repeat(${n}, minmax(0, 1.2fr)) minmax(0, .6fr)` } }, h('i', { class: 'wire', 'aria-hidden': 'true' }), h('span', { class: 'mx-end', style: { 'grid-column': 1 } }, o.from));
  o.list.forEach((x, i) => { const e = h('button', { type: 'button', class: 'mx-fx' + (x.on ? '' : ' off'), 'data-k': o.id + i, title: n > 1 ? msg('mixer-drag-it-earlier-or-later-or') : null, style: { 'grid-column': i + 2 }, 'aria-label': msg('mixer-order-hint', { name: x.name, index: (i + 1), count: n }) }, x.name);
    const go = to => { if (to === i || to < 0 || to >= n) return g.paint(); if (document.activeElement === e) { box.querySelectorAll('.mx-fx').forEach(q => { q.dataset.k = ''; }); e.dataset.k = o.id + to; } o.move(x.at, o.list[to].at); };
    e.addEventListener('keydown', ev => { const d = { ArrowLeft: -1, ArrowRight: 1 }[ev.key]; if (!d) return; ev.preventDefault(); ev.stopPropagation(); go(i + d); });
    e.addEventListener('pointerdown', ev => { if (ev.button || n < 2) return; ev.preventDefault(); e.focus({ preventScroll: true }); const x0 = ev.clientX, all = [...box.querySelectorAll('.mx-fx')], mid = all.map(q => { const r = q.getBoundingClientRect(); return r.left + r.width / 2; }), step = mid[1] - mid[0], z = e.getBoundingClientRect().width / e.offsetWidth || 1; let to = i; e.setPointerCapture(ev.pointerId); P.dragging = true; e.classList.add('up');
      const move = q => { const dx = clamp(q.clientX - x0, mid[0] - mid[i], mid[n - 1] - mid[i]); to = clamp(i + Math.round(dx / step), 0, n - 1); e.style.transform = `translateX(${dx / z}px)`; all.forEach((a, k) => { if (k !== i) a.style.transform = k > i && k <= to ? `translateX(${-step / z}px)` : k < i && k >= to ? `translateX(${step / z}px)` : ''; }); };
      const end = q => { e.removeEventListener('pointermove', move); e.removeEventListener('pointerup', end); e.removeEventListener('pointercancel', end); P.dragging = false; go(q.type === 'pointerup' ? to : i); }; e.addEventListener('pointermove', move); e.addEventListener('pointerup', end); e.addEventListener('pointercancel', end); });
    box.append(e); if (x.key) { x.key.style.gridColumn = i + 2; box.append(x.key); } });
  box.append(h('span', { class: 'mx-end', style: { 'grid-column': n + 2 } }, o.to)); return box;
}

// the track's hosted plug-ins, and what they tell (daw-plugins.js, which waits until there is one)
window.S88Daw.plug('effects', (/** @type {{ U: { t: number } }} */ g) => {
  const tr = S().tracks[g.U.t];
  const any = M.hosting || tr?.extPlugins?.length || tr?.inserts?.some((/** @type {{ ext?: unknown }} */ x) => x.ext);
  return any ? window.S88Plugins.buildModule(g) : [];
});
M.host?.onEvent?.((/** @type {S88PluginHostEvent} */ ev) => window.S88Plugins.heard(ev));

window.S88Daw.plug('effects', g => {
  const { U, nice, color, act } = g, t = U.t, tr = S().tracks[t], list = (tr.inserts || []).map((x, at) => ({ x, at })).filter(q => busy(q.x)); if (!list.length) return [];
  const keyed = list.some(q => A.hasKey(q.x)); if (list.length < 2 && !keyed) return [];
  /** which sound it listens to. For drums, one drum of them */
  const key = ({ x, at }) => { if (!A.hasKey(x)) return null; const a = { t, slot: at }, all = A.keyChoices(S(), a), now = A.keyIndex(S(), a, x);
    return h('label', { class: 'mx-key' + (now ? ' on' : '') }, hears(x), h('select', { class: 'pl-pick', 'data-k': 'key' + at, 'aria-label': g.fxName(x) + ', ' + hears(x).toLowerCase(), onchange: e => act('insert.key', { t, slot: at, value: e.target.selectedIndex }) }, all.map((q, i) => h('option', { selected: i === now }, i ? q.label.split(': ').map(nice).join(', ') : q.label === 'NONE' ? msg('mixer-nothing') : msg('mixer-itself'))))); };
  const knobs = list.filter(q => A.keyed(q.x) && q.x.key >= 0);
  return [{ id: 'order' + t, name: list.length > 1 ? msg('mixer-order') : msg('mixer-listens-to'), before: 'fx', sections: [{ w: [4, 5, 7], body: () => chain(g, { list: list.map(q => ({ at: q.at, name: g.fxName(q.x), on: q.x.on !== 0, key: key(q) })), id: 'ord', c: color(t), from: nice(tr.name), to: msg('mixing-level'), move: (from, to) => act('insert.move', { t, slot: from, to }) }) }],
    more: knobs.length ? () => [{ name: msg('mixer-what-it-listens-for'), list: knobs.map(q => knob({ id: 'khp' + q.at, label: msg('mixer-ignores-bass', { name: nice(q.x.type) }), min: 0, max: 127, def: 0, value: q.x.keyHp || 0, hue: 'tone', shape: 'dial', color: color(t), format: v => v < 1 ? msg('mixer-off') : Units.hz(M.eqCutHz ? M.eqCutHz(v) : v), about: msg('mixer-it-takes-no-notice-of-what'), set: (v, id) => act('insert.keyHp', { t, slot: q.at, value: v }, id), done: g.paint })) }] : null }];
});
})();
