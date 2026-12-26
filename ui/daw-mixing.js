// THE DRAWER, MORE OF IT: where each sound goes, the groups, the order of a sound's effects and what ducks them (Mix, Effects).
// Modules for the DAW page's grid (docs/DAW.md), plugged in with S88Daw.plug.
//   Where it goes   the sounds, the groups and the whole song, joined by lines. A sound dragged onto a group goes through it; onto
//                   another sound, it plays that one's instrument. Pressing a sound gives the same as a list, for the keyboard
//   a group         a channel, as a sound's is, with who is in it. More: its EQ, its effects, what it sends
//   Order           a sound's effects as the sound passes through them, moved by dragging or with the arrows; under each that
//                   can listen to another sound, which one. The shared effects' order is the same picture, in Where it goes
(function () {
'use strict';
const msg = window.S88L10n.t;
const Units = window.S88Units;
const M = window.S88, A = window.S88App, O = window.S88Ops, E = window.S88Edits, P = window.S88Plain, { h, icon, menu, fader } = P, knob = window.S88Controls.control;
const S = () => M.song, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), INK = '#4d5358', DUCK = '#c02a45', LIT = '#4fe08a';
const groups = () => S().groups || [], MOST = M.MAX_GROUPS || 4, busy = x => !!x && x.type !== 'OFF';

document.head.append(h('style', null, `
.mx-map { position: relative; overflow: hidden auto } .mx-map > div { position: relative; min-height: 100% } .mx-map svg { position: absolute; left: 0; top: 0; pointer-events: none }
.pl .mx-n { position: absolute; height: 28px; padding: 0 10px; border-radius: 8px; font-size: 13px; font-weight: 600; line-height: 28px; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; background: #fff; box-shadow: 0 1px 3px rgba(24,30,34,.34); touch-action: none }
.pl .mx-n.snd { background: var(--c); color: #fff; cursor: grab } .pl .mx-n.snd.off { opacity: .45 } .pl .mx-n.all { background: var(--pl-ink); color: #fff } .pl .mx-n.new { background: rgba(255,255,255,.82); box-shadow: none; border: 2px dashed #b4bcbd; color: var(--pl-soft); text-align: center; padding: 0 4px; line-height: 24px }
.pl .mx-n.can { box-shadow: 0 0 0 2px #fff, 0 0 0 4px #aab1b2 } .pl .mx-n.over { box-shadow: 0 0 0 2px #fff, 0 0 0 5px var(--pl-ink) } .pl .mx-n[aria-pressed=true] { box-shadow: 0 0 0 2px #fff, 0 0 0 4px var(--c) }
.mx-in { flex: 0 1 92px; min-width: 0; display: flex; flex-direction: column; gap: 5px; overflow: hidden auto; font-size: 13px; font-weight: 600 } .mx-in span { display: flex; align-items: center; gap: 6px; min-width: 0 } .mx-in span::before { content: ""; flex: none; width: 9px; height: 9px; border-radius: 3px; background: var(--c) } .mx-in p { margin: 0; font-weight: 500; color: var(--pl-soft) }
.mx-ord { display: grid; grid-template-rows: auto auto; align-content: center; gap: 0 8px; position: relative } .mx-ord .wire { grid-row: 1; grid-column: 1 / -1; align-self: center; height: 3px; border-radius: 2px; background: var(--c) }
.pl .mx-fx { grid-row: 1; min-width: 0; height: 58px; padding: 0 6px; border-radius: 11px; font-size: 13px; font-weight: 700; background: linear-gradient(#fff, #e9ecec); box-shadow: var(--pl-lift); position: relative; overflow: hidden; text-overflow: ellipsis; cursor: grab; touch-action: none } .pl .mx-fx.off { color: #7b8286; background: #e6e9e9 } .pl .mx-fx.up { z-index: 3; cursor: grabbing; box-shadow: 0 8px 22px rgba(24,30,34,.35) }
.mx-end { grid-row: 1; align-self: center; justify-self: stretch; text-align: center; font-size: 12px; font-weight: 700; color: #fff; background: var(--c); border-radius: 8px; padding: 6px 4px; position: relative; overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
.mx-key { grid-row: 2; min-width: 0; display: flex; flex-direction: column; gap: 3px; font-size: 12px; font-weight: 600; color: var(--pl-soft) } .mx-key::before { content: ""; align-self: center; width: 0; height: 15px; border-left: 2.5px dotted #b4bcbd } .mx-key.on::before { border-color: ${DUCK} } .pl .mx-key .pl-pick { width: 100%; min-width: 0; height: 32px; padding-left: 8px; font-size: 13px; color: var(--pl-ink) }
`));

/** a group's name: the one it was made with is just its number */
const gname = (g, nice) => { const n = String((groups()[g] || {}).name || ''); return /^(SUB|GROUP) \d$/.test(n) || !n ? msg('mixing-group', { index: g + 1 }) : nice(n); };
/** what an effect hears another sound for */
const HEARS = window.S88L10n.table(() => ({ 'NOISE GATE': msg('mixing-opened-by'), VOCODER: msg('mixing-speaks-with'), USER: msg('mixing-second-input') })), // (an effect that names its input is asked in its own word)
  hears = x => window.S88D.effectSheet(x, S())?.input?.label || HEARS[x.type] || msg('mixing-ducked-by');

/** where a track or a group goes, as menus (the mixer's strips and the picture below ask for the same) */
window.S88DawMixing = g => {
  const { nice, act, ask } = g;

  /** where sound T can be put, as a list. The same places a drag has */
  const goes = (el, t) => { const tr = S().tracks[t], out = tr.out || 0, into = E.playsInto(S(), t), can = S().tracks.map((x, k) => k).filter(k => k !== t && !E.whyNotInto(S(), t, k));
    menu(el, [{ head: msg('mixer-goes-to', { name: nice(tr.name) }) }, { label: msg('daw-master'), on: !out, go: () => act('track.out', { t, value: 0 }) }, ...groups().map((_, k) => ({ label: gname(k, nice), on: out === k + 1, go: () => act('track.out', { t, value: k + 1 }) })), groups().length < MOST && { label: msg('mixer-a-new-group'), go: () => act('track.out', { t, value: groups().length + 1 }) },
      ...(can.length || into >= 0 ? [{ head: msg('mixer-it-plays') }, { label: msg('mixer-its-own-instrument'), on: into < 0, go: () => act('track.playsInto', { t, value: 0 }) }, ...can.map(k => ({ label: msg('mixer-s-instrument', { name: nice(S().tracks[k].name) }), on: into === k, go: () => act('track.playsInto', { t, value: k + 1 }) }))] : [])], { label: msg('mixer-where-goes', { name: nice(tr.name) }) }); };
  const groupMenu = (el, k) => menu(el, [{ head: gname(k, nice) }, { label: msg('mixer-rename'), go: () => ask(el, msg('mixer-name-of-the-group'), gname(k, nice), v => act('group.rename', { g: k, value: v })) }, { label: msg('app-remove'), note: msg('mixing-its-sounds-go-to-the-song'), bad: true, go: () => act('group.remove', { g: k }) }], { label: gname(k, nice) });
  /** the name of the place that track T goes to */
  const goesTo = t => { const into = E.playsInto(S(), t), o = S().tracks[t].out || 0; return into >= 0 ? nice(S().tracks[into].name) : o && groups()[o - 1] ? gname(o - 1, nice) : msg('daw-master'); };
  const groupTo = k => { const o = groups()[k].out | 0; return o > k + 1 && groups()[o - 1] ? gname(o - 1, nice) : msg('daw-master'); };
  const groupGoes = (el, k) => menu(el, [{ head: msg('mixer-goes-to', { name: gname(k, nice) }) }, { label: msg('daw-master'), on: !((groups()[k].out | 0) > k + 1), go: () => act('group.out', { g: k, value: 0 }) },
    ...groups().map((_, j) => j).filter(j => j > k).map(j => ({ label: gname(j, nice), on: (groups()[k].out | 0) === j + 1, go: () => act('group.out', { g: k, value: j + 1 }) }))], { label: msg('mixer-where-goes', { name: gname(k, nice) }) });
  /** which sound an effect listens to, and what of it. For drums, one drum of them */
  const listens = ({ t, slot }, x) => {
    if (!A.hasKey(x)) return [];
    const a = { t, slot }, all = A.keyChoices(S(), a), now = A.keyIndex(S(), a, x), cap = hears(x);
    const say = (q, i) => i ? q.label.split(': ').map(nice).join(', ') : q.label === 'NONE' ? msg('mixer-nothing') : msg('mixer-itself');
    return [h('label', { class: 'fld' }, h('select', { class: 'pl-pick', 'data-k': 'key' + slot, 'aria-label': g.fxName(x) + ', ' + cap, onchange: e => act('insert.key', { ...a, value: e.target.selectedIndex }) }, all.map((q, i) => h('option', { selected: i === now }, say(q, i)))), h('b', null, cap)),
      A.keyed(x) && x.key >= 0 && knob({ id: 'khp' + slot, label: msg('mixer-low-cut-of-key'), min: 0, max: 127, def: 0, value: x.keyHp || 0, hue: 'tone', shape: 'dial', color: g.color(t), format: v => v < 1 ? msg('mixer-off') : Units.hz(M.eqCutHz ? M.eqCutHz(v) : v), about: msg('mixer-it-takes-no-notice-of-what'), set: (v, id) => act('insert.keyHp', { ...a, value: v }, id), done: g.paint })];
  };
  return { goes, goesTo, groupMenu, groupTo, groupGoes, listens };
};

window.S88Daw.plug('mix', g => {
  const { U, nice, color, act, edit, say, ask, paint, Z, D } = g, s = S(), n = s.tracks.length, gs = groups(), { goes, groupMenu } = window.S88DawMixing(g);
  const cords = () => S().tracks.flatMap((tr, t) => (tr.inserts || []).filter(x => A.activeKey(S(), x) && S().tracks[x.key]).map(x => [x.key, t])).filter(([a, b]) => a !== b);
  function map(W, H) {
    const ducks = cords(), side = ducks.length || S().tracks.some((_, t) => E.playsInto(S(), t) >= 0) ? 30 : 0, tap = matchMedia('(pointer: coarse)').matches ? 44 : 28, row = Math.max(tap + 3, Math.min(tap + 18, (H - 4) / n)), tall = Math.max(H, row * n + 4), cw = clamp((W - side) * 0.27, 74, 170), xg = side + (W - side - cw) / 2, xs = W - Math.min(cw, 112) - 3, sw = Math.min(cw, 112);
    const yt = t => row * t + row / 2 + 2, slots = gs.length + (gs.length < MOST ? 1 : 0), yg = k => tall * (k + 0.5) / slots, ys = tall / 2, box = h('div', { style: { height: tall + 'px' } }), NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('width', W); svg.setAttribute('height', tall); svg.setAttribute('aria-hidden', 'true');
    const line = (d, c, w = 3, dash) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('fill', 'none'); p.setAttribute('stroke', c); p.setAttribute('stroke-width', w); p.setAttribute('stroke-linecap', 'round'); if (dash) p.setAttribute('stroke-dasharray', dash); svg.append(p); return p; };
    const bow = (x0, y0, x1, y1) => { const m = (x1 - x0) * 0.5; return `M${x0} ${y0}C${x0 + m} ${y0} ${x1 - m} ${y1} ${x1} ${y1}`; }, loop = (a, b, r) => { const x = side + 1; return `M${x} ${a}C${x - r} ${a} ${x - r} ${b} ${x - 4} ${b}`; }, arrow = (y, c) => line(`M${side - 8} ${y - 4}L${side - 3} ${y}L${side - 8} ${y + 4}`, c, 2.4);
    // (a sound straight to the song passes over the groups, thin, so the groups' own lines are the ones that are read)
    S().tracks.forEach((tr, t) => { const into = E.playsInto(S(), t), o = tr.out || 0; if (into >= 0) { line(loop(yt(t), yt(into), 34), color(t), 3); arrow(yt(into), color(t)); return; } if (o > 0 && gs[o - 1]) line(bow(side + cw, yt(t), xg, yg(o - 1)), color(t), 4); else line(bow(side + cw, yt(t), xs, ys), color(t), gs.length ? 2 : 3).setAttribute('opacity', tr.mute ? 0.25 : gs.length ? 0.5 : 0.8); });
    gs.forEach((q, k) => { const o = q.out | 0; if (o > k + 1 && gs[o - 1]) line(`M${xg + cw / 2} ${yg(k) + tap / 2}V${yg(o - 1) - tap / 2}`, INK, 4); else line(bow(xg + cw, yg(k), xs, ys), INK, 4); });
    ducks.forEach(([a, b]) => { line(loop(yt(a) + 5, yt(b) - 5, 30), DUCK, 2.4, '1 6'); arrow(yt(b) - 5, DUCK); });
    const at = (x, y, w) => ({ left: x + 'px', top: y - tap / 2 + 'px', height: tap + 'px', lineHeight: tap + 'px', width: w + 'px' });
    const sounds = S().tracks.map((tr, t) => { const into = E.playsInto(S(), t), o = tr.out || 0, on = ducks.filter(q => q[1] === t).map(q => nice(S().tracks[q[0]].name));
      const e = h('button', { type: 'button', class: 'mx-n snd' + (tr.mute ? ' off' : ''), 'data-k': 'goes' + t, 'data-drop': 't' + t, 'aria-haspopup': 'menu', style: { ...at(side + 1, yt(t), cw), '--c': color(t) }, title: msg('mixer-drag-it-to-where-it-should'),
        'aria-label': msg('mixer-track-routing', {
          track: nice(tr.name),
          route: into >= 0 ? 'instrument' : 'output',
          destination: into >= 0 ? nice(S().tracks[into].name)
            : o && gs[o - 1] ? gname(o - 1, nice) : msg('mixer-the-whole-song'),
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
          if (d) { if (d[0] === 't') act('track.playsInto', { t, value: +d.slice(1) + 1 }); else { const m = 'goes+' + performance.now(); if ((S().tracks[t].playsInto ?? -1) >= 0) act('track.playsInto', { t, value: 0 }, m); act('track.out', { t, value: d === 'song' ? 0 : d === 'new' ? groups().length + 1 : +d.slice(1) + 1 }, m); } } paint(); };
        e.addEventListener('pointermove', move); e.addEventListener('pointerup', end); e.addEventListener('pointercancel', end); }); }
    box.append(svg, ...sounds, ...gs.map((q, k) => h('button', { type: 'button', class: 'mx-n', 'data-drop': 'g' + k, 'data-k': 'mg' + k, 'aria-haspopup': 'menu', style: at(xg, yg(k), cw), onclick: e => groupMenu(e.currentTarget, k) }, gname(k, nice))),
      gs.length < MOST ? h('button', { type: 'button', class: 'mx-n new', 'data-drop': 'new', 'data-k': 'mgnew', style: at(xg, yg(gs.length), cw), title: msg('mixer-drag-sounds-here-to-turn-them'), onclick: () => act('group.add', {}) }, msg('mixer-new-group')) : '', h('span', { class: 'mx-n all', 'data-drop': 'song', style: at(xs, ys, sw) }, msg('mixer-whole-song')));
    return h('div', { class: 'mx-map', 'data-scroll': 'goes' }, box);
  }
  /** the shared effects in the order they feed one another */
  const shared = () => { const order = M.fxOrderOf(S()), on = order.map((k, i) => ({ k, i })).filter(q => busy((S().fx || [])[q.k])); if (on.length < 2) return [];
    return [{ name: msg('mixer-order-of-the-shared-effects'), w: [4, 4, 5], body: () => chain(g, { list: on.map(q => ({ at: q.i, name: nice(S().fx[q.k].type), on: true })), id: 'fxo', c: '#0f8193', from: msg('mixing-sends'), to: msg('app-song'), move: (from, to) => act('fx.order', { from, to }) }),
      list: on.filter(q => M.fxNext(S(), q.k) >= 0).map(q => g.K(msg('mixer-into', { from: nice(S().fx[q.k].type), to: nice(S().fx[M.fxNext(S(), q.k)].type) }), ['fx', q.k, 'feed'], { def: 0, color: '#0f8193', shape: 'cap', icon: 'send', about: msg('mixer-how-much-of-it-goes-on') })) }]; };
  const some = shared(), where = { id: 'where', name: msg('mixer-where-it-goes'), sections: [{ fits: true, w: [4, 5, 8], body: map }], more: some.length ? () => shared() : null, before: 'ret' };

  // ======================================================================= a group, as a channel
  const EQ = window.S88L10n.table(() => ([[msg('mixing-low-cut'), 'cut'], [msg('mixing-low'), 'low'], [msg('mixing-middle'), 'mid'], [msg('mixing-middle-at'), 'midF'], [msg('mixing-high'), 'high']])), hz = v => Units.hz(v), full = e => Object.assign({}, A.EQ_DEF, M.EQ_MORE(), e);
  const db = v => Units.db(M.eqDb(v), { places: 1, sign: true }), says = { cut: v => v < 1 ? msg('mixer-off') : hz(M.eqLowHz(v)), midF: v => hz(M.eqMidHz(v)) };
  const curve = (e, W, H) => { const f = M.eqCurve(full(e)); let d = ''; for (let i = 0; i <= 80; ++i) d += (i ? 'L' : 'M') + (i / 80 * W).toFixed(1) + ' ' + (H / 2 - clamp(f(20 * 1000 ** (i / 80)), -18, 18) / 18 * (H / 2 - 3)).toFixed(1); return h('span', { class: 'eqpic', 'aria-hidden': 'true', html: `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><path d="M0 ${H / 2}H${W}" stroke="#c4cbcb"/><path d="${d}L${W} ${H / 2}L0 ${H / 2}Z" fill="${INK}" opacity=".16"/><path d="${d}" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/></svg>` }); };
  const add = (el, k) => menu(el, g.GOOD.flatMap(([head, l]) => [{ head }, ...l.filter(g.offered).map(x => ({ label: nice(x), go: () => g.putEffect({ g: k }, x) }))]), { label: msg('mixer-effects') });
  const channel = (q, k) => { const name = gname(k, nice), eqOn = !!q.eq && q.eq.on !== 0, who = S().tracks.map((tr, t) => ({ tr, t })).filter(x => (x.tr.out || 0) === k + 1), G = ['groups', k];
    const eqLamp = Z.lamp(msg('mixer-eq'), eqOn, LIT, { 'aria-label': msg('mixer-eq-of', { name }), 'data-k': 'geq' + k, onclick: () => { edit([O.set(G.concat('eq'), Object.assign(full(q.eq), { on: eqOn ? 0 : 1 }))], 'GROUP EQ'); if (!q.eq) { U.open.add('group' + k); paint(); } } });
    return { id: 'group' + k, name, cls: 'strip', before: 'ret', title: h('button', { type: 'button', class: 'nm', 'aria-haspopup': 'menu', title: msg('mixer-rename-or-remove-it'), onclick: e => groupMenu(e.currentTarget, k) }, name, q.vca != null && q.vca !== 100 ? h('span', { class: 'ff-badge' }, msg('mixer-vca', { value: Units.percent(q.vca) })) : null), sections: [{ w: [3, 3, 3], body: () => h('div', { class: 'ch mx-g' }, h('div', { class: 'fd' }, fader({ id: 'gfd' + k, song: 'groups.' + k + '.level', label: msg('mixer-level', { name }), value: q.level ?? 80, def: 80, color: INK, set: (v, id) => act('group.level', { g: k, value: v }, id), done: paint })),
        h('div', { class: 'rt' }, knob({ id: 'gpan' + k, song: 'groups.' + k + '.pan', label: msg('mixer-place'), size: 'small', shape: 'dial', min: -100, max: 100, def: 0, mid: true, value: q.pan || 0, color: INK, format: g.panText, set: (v, id) => act('group.pan', { g: k, value: v }, id), done: paint }), h('div', { class: 'lamps' }, eqLamp, h('span', { class: 'ms' }, Z.lamp(msg('mixer-m'), q.mute, Z.LIGHT.mute, { 'aria-label': msg('mixer-mute-button', { name }), 'data-k': 'gm' + k, onclick: () => act('group.mute', { g: k }) }), Z.lamp(msg('mixer-s'), q.solo, Z.LIGHT.solo, { 'aria-label': msg('mixer-solo-button', { name }), 'data-k': 'gs' + k, onclick: () => act('group.solo', { g: k }) })))),
        h('div', { class: 'mx-in', role: 'group', 'aria-label': msg('mixer-in', { name }) }, who.length ? who.map(x => h('span', { style: { '--c': color(x.t) } }, nice(x.tr.name))) : h('p', null, msg('mixer-empty-drag-sounds-onto-it-in')))) }],
      more: () => [{ name: msg('mixer-eq'), of: name, off: !eqOn, w: [2, 3, 3], body: (W, H) => curve(q.eq, Math.round(W), Math.round(H)), list: EQ.map(([label, f]) => knob({ id: 'geq' + k + f, k: 'eq' + f, label, min: 0, max: 127, def: full(null)[f], value: full(q.eq)[f], mid: !says[f], hue: says[f] ? 'plain' : 'tone', shape: 'cap', color: INK, format: says[f] || db, set: (v, id) => act('group.eq', { g: k, band: f, value: v }, id + f), done: paint })) },
        ...(q.inserts || []).map((x, i) => {
          if (!busy(x)) return null;
          const at = { g: k, slot: i }, near = d => q.inserts.findIndex((y, j) => (d < 0 ? j === i - 1 : j === i + 1) && busy(y));
          const tools = window.S88Plain.tools({ id: `gfx${k}.${i}`, name: nice(x.type), on: x.on !== 0, down: innerWidth <= 640, first: near(-1) < 0, last: near(1) < 0,
            power: () => act('insert.bypass', at), earlier: () => act('insert.move', { ...at, to: i - 1 }), later: () => act('insert.move', { ...at, to: i + 1 }), remove: () => act('insert.remove', at) });
          if (g.onFace(x)) return { w: [3, 3, 5], el: window.S88FxFace.strip({ ...g.fxHost(at, INK), tools }) }; const T = M.INSERT_TYPES.find(y => y.name === x.type) || { params: [] }; return { name: nice(x.type), of: name, off: x.on === 0, w: [3, 3, 5], body: () => g.fxPic({ g: k, slot: i }, INK), list: [...T.params.map((p, j) => M.insertUses(x, p.id) && g.paramKnob(G.concat('inserts', i, 'p', j), p, { shape: p.list ? null : 'cap', color: INK })), g.K(msg('mixer-amount'), G.concat('inserts', i, 'mix'), { def: T.mix ?? 100, color: INK, shape: 'cap' }),
          h('div', { class: 'g-list' }, tools)] }; }).filter(Boolean),
        { name: msg('mixer-sent-to'), of: name, list: [...(S().fx || []).map((f, i) => busy(f) && g.K(nice(f.type), G.concat('sends', i), { def: 0, shape: 'cap', hue: 'space' })), (q.inserts || []).filter(busy).length < M.MAX_INSERTS && h('div', { class: 'g-list' }, h('button', { type: 'button', class: 'pl-b', 'data-k': 'gadd' + k, onclick: e => add(e.currentTarget, k) }, icon('plus', 14), msg('mixer-effect')))] }] }; };
  return [where, ...gs.map(channel)];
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
