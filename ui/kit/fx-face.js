// THE FACE OF A BUILT-IN EFFECT, and its strip (docs/PLUGIN-STANDARD.md, 4). Both are made wholly from what the effect
// says of itself (S88Effect.sheet): there is no code here for any one effect.
//
//   S88FxFace.sheetOf(insert, song)   the one list: settings, groups, picture, presets. Made from the insert's own
//                                     table where its file declares nothing
//   S88FxFace.strip(host)             name, on, the main setting and a small picture. Pressing it opens the face
//   S88FxFace.open(host)              the face, over the page. S88FxFace.close() puts it away
//   S88FxFace.face(host, {inline})    the face as an element, for a page with a place of its own for it (the map)
//   S88FxFace.wants()                 whether a person last chose the face, not the strip
//
// host: { id, at: {t, slot} | {g, slot} | {t, pad}, color, song(), get() the insert, run(command, args, merge, label),
//   whole: it is an instrument, so it has no amount and no switch. fine: its settings keep a tenth of a step.
//   dest(k): what a wave would move, where that is not the insert's own setting
//   paint(), remove(), nice(name), sound() goes to where the sources are (or none) }
// A setting is moved by the song's own commands, so one drag is one step of undo.
(function (root) {
'use strict';
const doc = root.document, msg = (id, args) => root.S88L10n.t(id, args);
const X = () => root.S88FxShapes, P = () => root.S88Plain, K = () => root.S88Controls, A = () => root.S88App, M = () => root.S88;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), KEPT = 's88_face_size';
let count = 0; const once = () => 'face' + (++count) + '.' + Math.round(performance.now());

// ================================================================== what an effect says of itself
/** @param {any} x the insert @param {any} s the song */
function sheetOf(x, s) {
  const D = root.S88D, defs = D.insertParams(x, s), own = D.effectSheet(x, s), used = q => !M().insertUses || M().insertUses(x, q.id);
  /** a setting whose numbers are its own (a list, or not 0 to 100) reads as the insert's table has it */
  const plain = (q, k, more) => ({ id: String(q.id).toUpperCase(), k, label: q.label, tip: q.help || '', def: q.def ?? 50, min: q.min ?? 0, max: q.max ?? 100, list: q.list, unit: '', scale: 'plain', ...more });
  if (own) {
    const params = own.params.map((q, k) => { const d = defs[k]; return d && (d.list || (d.min ?? 0) !== 0 || (d.max ?? 100) !== 100)
      ? plain(d, k, { label: q.label, tip: q.tip, movable: false, out: q.out, group: q.group }) : { min: 0, max: 100, ...q, def: d?.def ?? q.def }; });
    const lab = M().LABS?.[x.type];
    if (lab) {
      const presets=own.presets.map((p,i)=>({ ...p, mix:lab.mixes[i],
        name:root.S88L10n ? msg('labs-sound-'+p.name.toLowerCase().replaceAll(' ','-')) : p.name }));
      if (!root.S88L10n) return { ...own, lab, presets, params, declared:true };
      for (const q of params) {
        q.label=defs[q.k].label;
        if (q.marks) {
          const key=M().labMessage(lab.kind,q.id);
          q.marks=Object.fromEntries(Object.keys(q.marks).map(v=>[v,msg(key+'-'+v)]));
        }
      }
      return { ...own, name:msg(x.type.toLowerCase()+'-title'), about:msg(lab.key), lab, presets, params, declared:true };
    }
    return { ...own, lab, params, declared: !!own.family };
  }
  const params = defs.map((q, k) => plain(q, k, { out: k < 6, group: '' })), out = params.filter(q => q.out && used(q)).map(q => q.k), rest = params.filter(q => !q.out && used(q)).map(q => q.k);
  return { name: x.type, about: '', family: '', main: 0, out, groups: rest.length ? [{ label: '', knobs: rest }] : [], params, picture: null, beside: null, live: [], listen: null, input: null, presets: [], declared: false };
}
/** the job a control does, which is its color: by its unit, then by its name */
const jobOf = q => ({ ms: 'time', s: 'time', dB: 'level', ':1': 'level', Hz: 'tone', kHz: 'tone', st: 'pitch', ct: 'pitch' })[q.unit] || (/^(LENGTH|HOLD|BEND|AHEAD)$/.test(q.id) ? 'time' : /^(DEPTH)$/.test(q.id) ? 'level' : undefined);
/** a number with no unit that is only a place on its knob: how much bite, say, and not 0 to 10 as on a panel */
const bare = q => !q.unit && !['exp', 'steps'].includes(q.scale) && !(q.low === 0 && q.high === 10);
/** a length of the song that an effect takes, and what it comes out as where the tempo makes it longer than the effect can hold */
const lengthOf = (x, name, nice, song) => { const heard = x && song ? M().heldTime(x.type, name, song.bpm, x.p) : name; return heard === name ? nice(name) : msg('fx-time-held', { time: nice(name), heard: nice(heard) }); };
/** a setting's value in words */
function valueOf(q, v, nice) {
  if (q.list) return nice(String(q.list[Math.round(v)] ?? ''));
  if (q.scale === 'switch') return v >= 50 ? msg('fxface-on') : msg('fxface-off');
  if (q.marks) return X().markAt(q, v);
  if (q.scale === 'plain' || bare(q)) return String(Math.round(v));
  const r = X().real(q, v), more = q.unit === 'Hz' && r >= 1000 ? 'kHz' : q.unit === 's' && r < 0.9995 ? 'ms' : '', big = more === 'kHz' ? r / 1000 : more ? r * 1000 : r, size = Math.abs(big);
  if (/^FREQ[1-8]$/.test(q.id) && q.unit === 'Hz')
    return Math.round(r) + ' Hz';
  if (q.unit === 'Q') return +r.toFixed(2) + ' Q';
  if (q.unit === 'steps') return Math.round(r) + ' steps';
  if (q.unit === 'note') return M().noteName(Math.round(r));
  if (q.scale === 'steps') return (String(Math.round(r)).replace('-', '−') + ' ' + q.unit).trim();
  const t = String(+big.toFixed(q.unit === '%' || size >= (q.unit === 'dB' ? 100 : 10) && more !== 'kHz' ? 0 : size >= 1 ? 1 : 2)).replace('-', '−');
  return q.unit === '%' || q.unit === ':1' || q.unit === 'x' ? t + q.unit : (t + ' ' + (more || q.unit)).trim();
}
/** a note by its name (A2, C#3, Eb1) or its number. null: neither */
const noteOf = text => { const t = text.trim().toLowerCase().replace('♯', '#').replace('♭', 'b'); if (/^\d+$/.test(t)) return +t; const m = /^([a-g])([#b]?)(-?\d)$/.exec(t); if (!m) return null; const at = 'c d ef g a b'.indexOf(m[1]) + (m[2] === '#' ? 1 : m[2] ? -1 : 0); for (let n = 0; n < 128; ++n) if (M().noteName(n).toLowerCase() === 'c' + m[3]) return n + at; return null; };
/** what a person typed, as a place for its knob. null: it cannot be read */
function typed(q, text) {
  if (q.returnTime) {
    // The saved value remains a frequency. A grid entry uses the tempo
    // at entry, so a later tempo edit cannot retune a ringing note.
    const grid = /^\s*(\d+)\s*\/\s*(\d+)\s*$/.exec(text);
    const time = /^\s*([\d.,]+)\s*ms\s*$/i.exec(text);
    const tone = /^\s*[A-G]/i.test(text) ? noteOf(text) : null;
    const hz = time ? 1000 / Number(time[1].replace(',', '.'))
      : grid ? q.returnTime() * Number(grid[2]) / (240 * Number(grid[1]))
      : tone != null ? 440 * 2 ** ((tone - 69) / 12)
      : Number(text.trim().replace(/\s*k?Hz$/i,'').replace(',', '.')) * (/kHz\s*$/i.test(text) ? 1000 : 1);
    return hz >= 1 && hz <= 1000 ? X().knobAt(q,hz) : null;
  }
  if (q.unit === 'note') { const n = noteOf(text); return n == null ? null : X().knobAt(q, clamp(n, q.low, q.high)); }
  const m = /^\s*([+\-−]?[\d.,]+)\s*(k?)[a-z%:1]*\s*$/i.exec(text); if (!m) return null;
  const n = Number(m[1].replace('−', '-').replace(',', '.')) * (m[2] && q.unit === 'Hz' ? 1000 : 1); if (!Number.isFinite(n)) return null;
  return q.scale === 'plain' || bare(q) ? clamp(n, q.min, q.max) : X().knobAt(q, clamp(q.unit === 's' && /ms\s*$/i.test(text) ? n / 1000 : n, q.low, q.high));
}
const laneText = (t, l) => M().writeRow(M().readRow(t, l));
const same = (sheet, x, p) => (!sheet.lab || p.mix == null || p.mix === x.mix) && (!p.rows || p.rows.every((r, l) => laneText(r, l) === laneText(M().rowsOf(x)[l], l))) && Object.entries(p.values).every(([k, v]) => Math.round(x.p[+k] ?? sheet.params[+k].def) === Math.round(v))
  && sheet.params.every(q => q.k in p.values || q.k === sheet.listen || Math.round(x.p[q.k] ?? q.def) === Math.round(q.def));

// ================================================================== what moves a setting (its routes: mod.*)
const MV = () => root.S88Movers, sourceName = src => MV().name(src);
function movers(host) {
  const at = host.at, tr = at.t != null && host.song().tracks[at.t];
  const why = at.g != null ? 'fxface-cannot-move-group' : at.pad != null ? 'fxface-cannot-move-pad' : tr && tr.mode === 4 ? 'fxface-cannot-move-audio' : '';
  const dest = k => (why ? null : host.dest ? host.dest(k) : A().destFor(k === 'mix' ? 'insert.mix' : 'insert.param', { t: at.t, slot: at.slot, k }));
  const routes = k => { const d = dest(k); return d ? A().routesTo(d) : []; };
  const go = (id, args, merge) => root.S88C.exec(id, args, { at: { track: at.t, pad: tr && tr.mode === 3 ? root.S88State.U.pad : null }, ...(merge && { merge }) });
  /** where the routes can take it, low and high. A wave goes both ways, the rest one way */
  const reach = (k, v) => { const l = routes(k); if (!l.length) return null; let lo = v, hi = v; const patch = tr.mode === 3 ? tr.kit[root.S88State.U.pad] : tr.patch;
    const far = A().reachOf(patch, dest(k).id); lo += far.lo * 100; hi += far.hi * 100; return [clamp(lo, 0, 100), clamp(hi, 0, 100)]; };
  return { why, dest, routes, reach,
    add: (k, src) => MV().wire({ id: dest(k).id, t: at.t, pad: tr.mode === 3 ? root.S88State.U.pad : -1 }, src),
    via: (k, value) => go('mod.via', { k, value }), amount: (i, value, merge) => go('mod.amt', { k: i, value }, merge), off: i => go('mod.remove', { k: i }) };
}

// ================================================================== one control, and what hangs under it
/** ctx: { host, sheet, x() the insert, put(k, v, merge), bubble, refresh() } */
function control(ctx, k, big) {
  const { h, icon, valued } = P(), { host, sheet } = ctx, q = k === 'mix' ? MIX() : sheet.lab ? root.S88Labs.field(ctx, k) : sheet.params[k], nice = host.nice, name = nameOf(q, nice);
  const read = () => (k === 'mix' ? ctx.x().mix ?? 100 : ctx.x().p[k] ?? q.def), id = host.id + (k === 'mix' ? '.mix' : '.p.' + k), few = q.scale === 'switch' ? { 0: msg('fxface-off'), 100: msg('fxface-on') } : q.marks;
  const pick = few ? Object.entries(few).map(([v, t]) => [+v, t]) : q.list ? q.list.map((t, i) => [q.min + i, nice(String(t))]) : null, short = pick && pick.length <= 3 && pick.map(z => z[1]).join('').length < 22;
  const reach = ctx.within?.(k); // (a slider that goes only as far as it does something: { min, max, see(v) })
  // (an effect of ours may say more of a value: the note that sounds, where the key moves it)
  const own = sheet.picture?.kind === 'mortar' && root.S88Mortar.says, says = (v, text) => (own ? own(q, v, text, id => ctx.x().p[sheet.params.find(z => z.id === id).k] ?? sheet.params.find(z => z.id === id).def, host.song().key || 0) : text);
  const choose = v => {
    if (ctx.choosePart && (k===4 || /^KIND\d+$/.test(q.id))) ctx.choosePart(k,v);
    else ctx.put(k,v,once());
    host.paint();
  };
  let ctl, sees;
  if (short) { ctl = h('div', { class: 'ff-seg', role: 'radiogroup', 'aria-label': name }, pick.map(([v, t]) => h('button', { type: 'button', role: 'radio', 'data-k': id + ':' + v, 'data-v': v, onclick: () => { ctx.put(k, v, once()); host.paint(); }, onkeydown: e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const l = [...ctl.children], n = l[clamp(l.indexOf(e.currentTarget) + d, 0, l.length - 1)]; n.focus(); n.click(); } }, t)));
    sees = v => { const on = pick.reduce((a, b) => (Math.abs(b[0] - v) < Math.abs(a[0] - v) ? b : a))[0]; for (const b of ctl.children) { b.setAttribute('aria-checked', String(+b.dataset.v === on)); b.tabIndex = +b.dataset.v === on ? 0 : -1; } }; }
  else if (sheet.lab && /^KIND\d+$/.test(q.id)) {
    const groups = root.S88Labs.groups(sheet.lab.kind, pick);
    ctl = h('select', { class: 'pl-pick', 'data-k': id, 'aria-label': name,
      onchange: e => choose(+e.target.value) },
      groups.map(([label, options]) => {
        const items = options.map(([value, t]) => h('option', { value }, t));
        return label ? h('optgroup', { label }, items) : items[0];
      }));
    sees = v => { ctl.value = String(pick.reduce((a,b) => Math.abs(a[0]-v) < Math.abs(b[0]-v) ? a : b)[0]); };
  }
  else if (pick) { ctl = h('select', { class: 'pl-pick', 'data-k': id, 'aria-label': name, onchange: e => choose(pick[e.target.selectedIndex][0]) }, pick.map(([, t]) => h('option', null, t))); sees = v => { ctl.selectedIndex = pick.indexOf(pick.reduce((a, b) => (Math.abs(b[0] - v) < Math.abs(a[0] - v) ? b : a))); }; }
  else { ctl = K().control({ id, k: q.id, label: name, value: reach?.see ? reach.see(read()) : read(), min: reach?.min ?? q.min, max: reach?.max ?? q.max, def: q.def, mid: q.low < 0 && q.high > 0 && q.low === -q.high, hue: jobOf(q), ...(sheet.lab && { shape: 'slider' }), icon: q.unit === ':1' ? 'squeeze' : undefined, up: false, parse: text => { const v = typed(q, text); if (v != null) { ctx.put(k, v, once()); host.paint(); } return NaN; }, /* (as it was written, between two steps too) */ format: v => says(v, valueOf(q, v, nice)), set: (v, m) => ctx.put(k, v, m), done: host.paint }); sees = v => ctl.sees(reach?.see ? reach.see(v) : v); ctl.removeAttribute('title');
  }
  if (pick && q.list && k !== 'mix') { const plain = sees; sees = v => { [...(short ? ctl.children : ctl.options)].forEach((e, i) => { const t = lengthOf(ctx.x(), String(q.list[i]), nice, host.song?.()); if (e.textContent !== t) e.textContent = t; }); plain(v); }; }
  const label = h('button', { type: 'button', class: 'ff-name', 'data-k': id + '.menu', 'aria-haspopup': 'menu', 'aria-label': msg('fxface-about-setting', { name }), onclick: e => menu(e.currentTarget) }, h('span', null, name), icon('down', 11));
  const by = h('div', { class: 'ff-by' }), el = h('div', { class: 'ff-c' + (big === true ? ' big' : '') + (pick ? ' pick' : ' line'), oncontextmenu: e => { e.preventDefault(); menu(label); } }, h('div', { class: 'ff-hold' }, ctl), label, by);
  /** the number, typed */
  function type() {
    const box = h('input', { class: 'pl-in', inputmode: q.returnTime ? 'text' : 'decimal', value: valueOf(q, read(), nice), 'aria-label': name, onkeydown: e => { if (e.key !== 'Enter') return; const v = typed(q, box.value); if (v == null) { box.setAttribute('aria-invalid', 'true'); return; } P().closeMenu(); ctx.put(k, v, once()); host.paint(); ctl.focus({ preventScroll: true }); } });
    P().menu(ctl, [h('label', { class: 'ff-type' }, h('span', null, name), box, h('small', null, msg('fxface-from-to', { low: valueOf(q, q.min, nice), high: valueOf(q, q.max, nice) })))], { label: name }); box.select();
  }
  function menu(under) {
    const mv = ctx.moves, list = q.pick ? [] : mv.routes(k), items = [{ head: name }];
    if (!pick) items.push({ label: msg('fxface-type-a-number'), go: type });
    if (Math.round(read()) !== Math.round(q.def)) items.push({ label: msg('fxface-back-to-start'), go: () => { ctx.put(k, q.def, once()); host.paint(); } });
    if (ctx.drafts || host.single || q.movable === false || sheet.lab?.fields[k]?.[3]) return P().menu(under, items, { label: name });
    if (mv.why || k !== 'mix' && !mv.dest(k)) return P().menu(under, items, { label: name });
    items.push('-', { head: msg('fxface-move-this') });
    for (const src of MV().ALL) { const has = list.find(([r]) => r.src === src); items.push({ label: sourceName(src), check: true, on: !!has, go: () => { if (has) mover(under, has[1]); else { mv.add(k, src); host.paint(); const now = mv.routes(k).find(([r]) => r.src === src); if (now) mover(under, now[1]); } } }); }
    P().menu(under, items, { label: name });
  }
  /** one source: how far it reaches, and the way to take it off */
  function mover(under, i) {
    const mv = ctx.moves, r = (mv.routes(k).find(([, n]) => n === i) || [])[0]; if (!r) return;
    const out = h('output', null, r.amt + '%'), s = P().slider({ id: 'move.' + id, label: msg('fxface-reach'), value: r.amt, min: -100, max: 100, def: 25, color: '#1c1e21', format: v => Math.round(v) + '%', set: (v, m) => { out.textContent = Math.round(v) + '%'; mv.amount(i, Math.round(v), m); ctx.refresh(); }, done: host.paint });
    P().menu(under, [h('div', { class: 'ff-mover' }, h('b', null, P().lfos(msg('fxface-moves', { source: sourceName(r.src), name }))), h('label', null, h('span', null, msg('fxface-reach')), out), s), '-', host.sound && { label: msg('fxface-go-to', { source: sourceName(r.src) }), go: () => {
      const wave = MV().lfo(r.src), moves = root.S88Surface?.page.g.moves;
      if (wave >= 0 && moves?.hands && host.song().tracks[host.at.t]?.patch?.lfo?.[wave])
        return P().menu(under, [{ head: sourceName(r.src) }, h('div', { class: 'mvpop' }, moves.hands(host.at.t, wave))], { label: sourceName(r.src) });
      close(); host.sound(r.src);
    } }, { label: msg('fxface-take-it-off'), bad: true, go: () => { mv.off(i); host.paint(); ctx.refresh(); } }], { label: msg('fxface-move-this') });
  }
  let drawn = '';
  function show() {
    const v = read(), reach = pick ? null : ctx.localReach?.(k,v) || ctx.moves.reach(k, v), list = ctx.moves.routes(k), key = JSON.stringify([list.map(([r, i]) => [r.src, r.amt, i]), reach]);
    sees(v); if (key === drawn) return; drawn = key;
    by.replaceChildren(...list.map(([r, i]) => h('button', { type: 'button', 'data-k': id + '.by.' + i, 'aria-label': msg('fxface-moves', { source: sourceName(r.src), name }), onclick: e => { if (!ctx.drafts) mover(e.currentTarget, i); } }, P().lfos(sourceName(r.src)))));
    if (pick) return;
    // (how far it is taken, along the bar's top edge, as on every other bar)
    const way = ctl.querySelector('.rg-way'); way.querySelector('.ff-reach')?.remove();
    if (reach) way.append(h('s', { class: 'ff-reach', style: { left: reach[0] + '%', width: Math.max(1, reach[1] - reach[0]) + '%' } }));
  }
  el.position = row => {
    if (pick) return;
    const way = ctl.querySelector('.rg-way');
    const effective = sheet.lab ? root.S88Labs.position(sheet,row,k) : undefined;
    const v = effective ?? row?.[k === 'mix' ? 2 : k + 3]; let dot = way.querySelector('.ff-position');
    if (!Number.isFinite(v) || !way.querySelector('.ff-reach')) { dot?.remove(); return; }
    if (!dot) way.append(dot = h('s', { class: 'ff-position' }));
    dot.style.left = clamp(v, 0, 100) + '%';
  };
  el.show = show; show(); return el;
}
const MIX = () => ({ id: 'MIX', k: 'mix', label: msg('fxface-amount'), tip: msg('fxface-amount-tip'), min: 0, max: 100, low: 0, high: 100, unit: '%', scale: 'linear', def: 100 });
const nameOf = (q, nice) => (/[a-z]/.test(q.label) ? q.label : nice(q.label));

// ================================================================== what the head, the picture and the strip share
const overBudget = host => host.at.slot != null && host.at.t != null && host.get()?.on !== 0 &&
  M().dspLoad?.(host.song()).fits[host.at.t]?.[host.at.slot] === false;
const played = new Map(); let known = false;
function underHand() {
  const Doc = root.S88Doc, O = root.S88Ops; if (known || !Doc) return played;
  known = true; const was = Doc.atRest;
  Doc.atRest = (song, how) => { let s = was ? was(song, how) : song; for (const { path, k, type, value } of played.values()) { const x = O.get(s, path); if (x?.type === type && x.p?.[k] !== value) s = O.applyAll(s, [O.set([...path, 'p', k], value)]); } return s; };
  return played;
}
function context(host) {
  const sheet = host.sheet || sheetOf(host.get(), host.song());
  const ctx = { host, sheet, drafts: null,
    x: () => ctx.drafts ? { ...host.get(), ...ctx.drafts[ctx.drafts.on] } : host.get(),
    get moves() { return movers(host); }, refresh() {},
    change(cmd, args, merge) {
      const c = ctx.drafts;
      if (!c) return host.run(cmd, args, merge, sheet.name.toUpperCase());
      const x = c[c.on];
      if (sheet.lab && cmd === 'insert.param') {
        const p = x.p.slice();
        p[args.k] = args.value;
        if (!ctx.admit(p)) return;
      }
      if (cmd === 'insert.key') {
        const { key, keyPad } = A().keyChoices(host.song(), host.at)[args.value];
        Object.assign(x, { key, keyPad });
      } else if (cmd === 'insert.bypass') x.on = x.on === 0 ? 1 : 0;
      else if (cmd === 'insert.mix') x.mix = args.value;
      else if (cmd === 'insert.row') (x.rows = M().rowsOf(x))[args.k] = args.value;
      else x.p[args.k] = args.value;
      c.audio.changed();
    },
    put(k, v, merge) {
      const precision = (sheet.lab || ['surgical', 'furnace', 'mortar', 'camshaft'].includes(sheet.picture?.kind)) && k !== 'mix'
        ? 10000 : host.fine ? 10 : 1;
      const value = Math.round(v * precision) / precision;
      ctx.change(k === 'mix' ? 'insert.mix' : 'insert.param', { ...(k !== 'mix' && { k }), value }, merge);
      ctx.refresh();
    },
    /** a setting that is played with a hand, and not edited: Undo knows nothing of it. held: until it is let go, and what else is
     * edited meanwhile is remembered with the setting as it was */
    play(k, value, held) {
      if (ctx.drafts) ctx.change('insert.param', { k, value });
      else {
        const id = host.id + '.' + k; if (held) underHand().set(id, { path: host.id.split('.').map(x => (/^\d+$/.test(x) ? +x : x)), k, type: host.get()?.type, value: ctx.x().p[k] ?? sheet.params[k].def });
        host.run('insert.param', { k, value }, null, sheet.name.toUpperCase(), { history: false }); if (!held) played.delete(id);
      }
      ctx.refresh();
    },
    many(p, merge) { p.forEach((v, k) => { if (k !== sheet.listen && v !== (ctx.x().p[k] ?? sheet.params[k].def)) ctx.change('insert.param', { k, value: v }, merge); }); },
    /** the lanes of steps, for an effect that has them */
    lanes(rows, merge) { const was = M().rowsOf(ctx.x()); rows.forEach((value, k) => { if (value !== was[k]) ctx.change('insert.row', { k, value }, merge); }); },
    full() {
      const p = ctx.x().p;
      return sheet.params.map(q => p[q.k] ?? q.def);
    } };
  return ctx;
}
function meterPlace(host) {
  const { t, g, slot, pad, loss } = host.at;
  if (host.rack || pad != null || loss != null) return null;
  return g != null ? { bus: g, slot } : { t, slot };
}
/** the main picture, made by whichever file draws its kind */
function picture(ctx, small, say) {
  const { host, sheet } = ctx, x = ctx.x;
  if (!sheet.picture || !sheet.lab && !X().SHAPES[sheet.picture.kind]) return host.picture ? host.picture() : null;
  const modulated = k => {
    if (host.single || host.at.t == null) return false;
    if (ctx.moves.routes(k).length) return true;
    const tr = host.song().tracks?.[host.at.t];
    const id = 'INSERT ' + ((host.at.slot | 0) + 1) + (k === 'mix' ? ' MIX' : ' P' + (k + 1));
    return !!tr?.patterns?.some(pt => pt.lanes?.some(l => l.on !== 0 && l.dst === id));
  };
  return X().view({ id: host.id, sheet, small, measuring: () => !ctx.drafts && !!host.get() && x().on !== 0 && !overBudget(host), trigger: () => [x().key, x().keyPad], needsKey: () => {
      if (sheet.picture.kind === 'surgical') {
        const slot = x(), p = ctx.full();
        return slot.key >= 0 && p.some((v, i) =>
          i < 80 && i % 10 === 6 && p[80 + Math.floor(i / 10)] < 50 && v !== 50 && p[i + 3] >= 50);
      }
      const on = sheet.params.find(q => q.id === 'ON');
      return !!sheet.input && x().key >= 0 && (!on || X().real(on, x().p[on.k] ?? on.def) > 0);
    }, place: meterPlace(host),
    p: ctx.full, bpm: () => Number(host.song().bpm) || 120, mix: () => x().mix ?? 100, duck: () => (x().key ?? -1) >= 0, ghost: k => ctx.moves.reach(k, x().p[k] ?? sheet.params[k].def), modulated,
    unit: more => { const p = ctx.full(); if (sheet.listen != null) p[sheet.listen] = 0; return { type: x().type, p, ...(sheet.rows.length && { rows: M().rowsOf(x()) }), mode: x().mode | 0, mix: x().mix ?? 100, bpm: Number(host.song().bpm) || 120, key: host.song().key || 0, scale: host.song().scale || 'MAJOR', ...(x().type === 'USER' && { micro: host.song().micro[x().prog] }), ...more }; },
    probe: (kind, p) => { const prog = x().type === 'USER' ? host.song().micro[x().prog] : (root.S88Micro.PORTED || {})[x().type]; return prog && root.S88Effect.probe ? root.S88Effect.probe(prog, p, kind, { bpm: Number(host.song().bpm) || 120, mix: x().mix ?? 100 }) : null; },
    key: () => { const s = host.song(), tones = M().scaleSteps(s.scale) || M().SCALES.MAJOR; return { root: s.key || 0, tones: tones.reduce((a, k) => a | 1 << (k % 12), 0) }; },
    bar: () => { const m=host.song().meter; return m?.num && m.den && !m.unmetered ? 4*m.num/m.den : 4; },
    recall: p => ctx.recall(p,{recall:0}),
    choose: i => ctx.choose?.(i), selected: () => ctx.selected ?? 0,
    cleared: () => ctx.cleared,
    other: () => ctx.other ?? -1, solo: b => ctx.solo?.(b),
    put: ctx.put, rows: () => M().rowsOf(x()), setRow: (k, value, merge) => { ctx.change('insert.row', { k, value }, merge); ctx.refresh(); }, done: host.paint, value: (k, v) => valueOf(sheet.lab ? root.S88Labs.field(ctx,k) : sheet.params[k], v ?? x().p[k] ?? sheet.params[k].def, host.nice), say });
}
/** hear what one effect does: a track's, a group's, the master's (group -1) or a pad's. HOW: 0 no, 1 yes, more: a band of it */
const listenTo = ({ t, g, pad, slot }, how) => M().call('insertListen', ...(g === -1 ? [0, slot, 3, how] : g != null ? [g, slot, 1, how] : pad != null ? [t, pad, 2, how, slot] : [t, slot, 0, how]));
const onLamp = (ctx, small) => { const { h } = P(), b = h('button', { type: 'button', class: small ? 'lamp ff-lamp' : 'ff-on', style: small ? { '--l': '#4fe08a' } : {}, 'data-k': ctx.host.id + '.on', 'aria-label': msg('fxface-switch', { name: ctx.sheet.name }), onclick: () => { ctx.change('insert.bypass', {}, once()); ctx.host.paint(); ctx.refresh(); } }, small ? null : h('i'), h('span')); b.show = () => { const on = ctx.x().on !== 0; b.setAttribute('aria-pressed', String(on)); b.lastChild.textContent = on ? msg('fxface-on') : msg('fxface-off'); }; b.show(); return b; };
const sign = (ctx, size) => { const s = root.S88Icons, { h } = P(), own = ctx.x().type === 'USER' ? (ctx.host.song().micro[ctx.x().prog] || {}) : { name: ctx.x().type }; return h('span', { class: 'ff-icon', 'aria-hidden': 'true', html: s ? s.svg(s.effect(own.name, own.icon).icon, size) : '' }); };
/** the head of a menu that is about one effect: its sign and its name, in the colour of its kind */
const heading = (x, song, name) => {
  const { h } = P(), sheet = sheetOf(x, song);
  return h('h4', { class: 'ff-of fam-' + (sheet?.family || 'none') }, sign({ x: () => x, host: { song: () => song } }, 22), name);
};
/** what it listens to, for an effect that hears another track */
function hears(ctx) {
  const { h, icon } = P(), { host, sheet } = ctx; if (!sheet.input) return null;
  const choices = () => A().keyChoices(host.song(), host.at), sel = h('select', { class: 'pl-pick', 'data-k': host.id + '.key', 'aria-label': sheet.input.label, onchange: e => { ctx.change('insert.key', { value: e.target.selectedIndex }, once()); host.paint(); ctx.refresh(); } });
  const el = h('div', { class: 'ff-c pick hears' }, h('div', { class: 'ff-hold' }, sel), h('span', { class: 'ff-name still' }, sheet.input.label), h('div', { class: 'ff-by' })); let was = '';
  el.show = () => { const l = choices(), key = l.map(c => c.label).join('|'); if (key !== was) { was = key; sel.replaceChildren(...l.map((c, i) => h('option', null, i ? c.label.split(': ').map(host.nice).join(', ') : c.label === 'ITSELF' ? msg('fxface-itself') : msg('fxface-nothing')))); } sel.selectedIndex = A().keyIndex(host.song(), host.at, ctx.x()); };
  el.show(); void icon; return el;
}

// ================================================================== the face
// Both the preview and Keep use exactly these song operations. The preview applies them to a
// private song. Only Keep dispatches, once, with no monitoring trim or audition state.
function versionOps(host, version) {
  const { t, slot = 0 } = host.at;
  let s = host.song();
  if (!host.whole) return A().insOps(s, host.at, list => {
    list[slot] = { ...list[slot], ...version, p: version.p.slice() };
    return list;
  });
  const H = root.S88Hosts, ops = [];
  version.p.forEach((value, k) => {
    const x = H.nativeFace(s, t), q = x.knobs[k];
    if (value === x.p[k]) return;
    const change = H.setOps(s, t, q.key, H.fromNorm(q, value / 100));
    if (change.error) throw new Error(change.error);
    ops.push(...change.ops);
    s = root.S88Ops.applyAll(s, change.ops);
  });
  return ops;
}
function snapshot(x) {
  const { p, mix, key, keyPad, keyHp, on, rows } = x;
  return { p: p.slice(), ...Object.fromEntries(Object.entries({ mix, key, keyPad, keyHp, on, ir:x.ir, labClock: x.labClock?.slice(), rows: rows && rows.slice() }).filter(([, v]) => v != null)) };
}
function matchPair(math, buffers) {
  const levels = buffers.map(buffer => {
    const m = math.meter(buffer.sampleRate, false);
    m.push(buffer.getChannelData(0), buffer.getChannelData(1));
    return m.finish().lufsI;
  });
  return levels.every(Number.isFinite) ? math.match(levels[0], levels[1]) : null;
}
// Render the same passage twice from rest, with the same takes, clock, and song seed.
// Throw away each rendering's own reported latency before metering or looping it.
async function passage(web, ac, song, media, bar, frames, valid) {
  const rate = ac.sampleRate, e = await web.offline(rate);
  try {
    if (!valid()) return null;
    for (const take of media) for (const [meta, pcm] of M().mediaPuts(take))
      if (e.call('audioPut', take.id, meta, pcm) !== take.id) throw new Error('audioPut');
    if (e.call('setSong', JSON.stringify(song)) !== true) throw new Error('setSong');
    const buffer = ac.createBuffer(2, frames, rate);
    let started = performance.now();
    async function run(n, write) {
      for (let i = 0; i < n; i += 128) {
        const pair = e.process(Math.min(128, n - i));
        if (write) for (let ch = 0; ch < 2; ch++) buffer.getChannelData(ch).set(pair[ch], i);
        if (performance.now() - started > 10) {
          await new Promise(resolve => root.setTimeout(resolve, 0));
          if (!valid()) throw new Error('cancelled');
          started = performance.now();
        }
      }
    }
    await run(rate, false);
    const latency = e.status().mix.latency;
    if (!Number.isInteger(latency) || latency < 0) throw new Error('latency');
    e.call('transport', { mode: 'SONG', rec: false, metro: false });
    e.call('locate', { bar });
    e.call('play');
    await run(latency, false);
    await run(frames, true);
    return buffer;
  } finally { e.free(); }
}
function monitor(host, drafts, status) {
  const web = root.S88Web, s = host.song();
  let ac = web?.context?.();
  const bar = Math.max(0, Math.floor((M().heardSteps?.() || 0) / 16));
  const map = M().tempoMap?.(s);
  const seconds = map ? map.at(16 * (bar + 2)) - map.at(16 * bar) : 480 / s.bpm;
  let bus, pair, trim, voices = [], ticket = 0, timer, release, poll, closed = false;
  const fade = (param, value) => {
    const t = ac.currentTime;
    if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(t);
    else { const v = param.value; param.cancelScheduledValues(t); param.setValueAtTime(v, t); }
    param.linearRampToValueAtTime(value, t + 0.018);
  };
  function stop() {
    if (!bus || !voices.length) return;
    fade(bus.mine.gain, 1);
    for (const { source, gain } of voices) {
      fade(gain.gain, 0);
      source.stop(ac.currentTime + 0.025);
    }
    voices = [];
    release = root.setTimeout(() => { bus.release(); bus = null; }, 40);
  }
  function flip() {
    if (!trim) return;
    const chosen = drafts.on === 'a' ? 0 : 1;
    status(msg('fxface-matched', { a: trim[0].toFixed(1), b: trim[1].toFixed(1) }));
    if (!A().playing() || doc.hidden) return stop();
    if (!voices.length) {
      clearTimeout(release);
      bus ||= web.compare(stop);
      if (!bus) { status(msg('fxface-busy')); return; }
      bus.reference.gain.value = 1;
      const when = ac.currentTime + 0.005;
      voices = pair.map(buffer => {
        const source = ac.createBufferSource(), gain = ac.createGain();
        gain.gain.value = 0;
        source.buffer = buffer;
        source.loop = true;
        source.connect(gain).connect(bus.reference);
        source.onended = () => gain.disconnect();
        source.start(when);
        return { source, gain };
      });
      fade(bus.mine.gain, 0);
    }
    voices.forEach(({ gain }, i) => fade(gain.gain, chosen === i ? 10 ** (trim[i] / 20) : 0));
  }
  async function measure(id) {
    const valid = () => !closed && id === ticket;
    try {
      if (M().plugin || !web?.offline || !web.compare || web.native) { status(msg('fxface-web-only')); return; }
      if (!ac) { status(msg('fxface-busy')); return; }
      const frames = Math.round(ac.sampleRate * clamp(seconds || 4, 0.5, 8));
      const songs = [drafts.a, drafts.b].map(v => M().songForEngine(root.S88Ops.applyAll(host.song(), versionOps(host, v))));
      const { song, media } = await root.S88L.songWithMedia(songs[0]);
      if (!valid()) return;
      if (media.length !== root.S88L.mediaOf(song).length) throw new Error('media');
      const other = JSON.parse(songs[1]);
      for (const k of ['loops', 'table']) if (song[k]) other[k] = song[k];
      const buffers = [];
      for (const version of [song, other]) {
        buffers.push(await passage(web, ac, version, media, bar, frames, valid));
        if (!valid()) return;
      }
      pair = buffers;
      trim = matchPair(A().referenceMath, buffers);
      if (!trim) { status(msg('fxface-unmatched')); return; }
      flip();
    } catch { if (valid()) { stop(); status(msg('fxface-busy')); } }
  }
  function changed() {
    stop();
    trim = pair = null;
    clearTimeout(timer);
    const id = ++ticket;
    status(msg('fxface-working'));
    timer = root.setTimeout(() => measure(id), 220);
  }
  changed();
  poll = root.setInterval(() => {
    if (!ac && web?.context?.()) { ac = web.context(); changed(); }
    if (!A().playing() || doc.hidden) stop();
    else if (trim && !voices.length) flip();
  }, 100);
  return { changed, flip, close() { closed = true; clearInterval(poll); clearTimeout(timer); stop(); } };
}

function face(host, o = {}) {
  const { h, icon, menu } = P(), ctx = context(host), { sheet } = ctx, shown = []; let pic = null, more = false;
  const add = e => { if (e && e.show) shown.push(e); return e; };
  const preset = h('button', { type: 'button', class: 'pl-b pl-q ff-preset', 'data-k': host.id + '.preset', 'aria-haspopup': 'menu', onclick: e => presets(e.currentTarget) }, h('span'), icon('down', 13));
  const compare = sheet.lab && !host.whole && h('button', { type: 'button', class: 'pl-b pl-q lab-compare',
    onclick: () => beginCompare(ctx.x()) }, msg('fxface-compare'));
  const ab = h('div', { class: 'ff-seg ff-ab', role: 'group', 'aria-label': msg('fxface-compare') }, ['a', 'b'].map(v => h('button', { type: 'button', 'data-k': host.id + '.' + v, onclick: () => flip(v) }, v.toUpperCase())));
  let listening = false, sequence = 0;
  const info = h('p', { class: 'ff-info', role: 'status', hidden: true });
  const status = s => { info.hidden = !s; info.textContent = s; };
  function hear(on) {
    if (!listen || listening === on) return;
    if (on) { ctx.solo?.(-1); status(''); watch(); }
    listening = on;
    listen.setAttribute('aria-pressed', String(on));
    const id = ++sequence;
    Promise.resolve(listenTo(host.at, +on))
      .catch(() => false).then(ok => {
        if (!on || id !== sequence || ok === true) return;
        listening = false;
        listen.setAttribute('aria-pressed', 'false');
        status(msg('fxface-listen-unavailable'));
      });
  }
  const listen = !host.whole && h('button', { type: 'button', class: 'pl-b pl-q ff-listen', 'data-k': host.id + '.listen', title: msg('fxface-difference'), onclick: () => hear(!listening) }, msg('fxface-listen'));
  const wider = h('button', { type: 'button', class: 'pl-b pl-q ff-wider', 'data-k': host.id + '.more', 'aria-expanded': 'false', onclick: () => { more = !more; el.toggleAttribute('data-more', more); wider.setAttribute('aria-expanded', String(more)); wider.firstChild.textContent = more ? msg('fxface-less') : msg('fxface-more'); o.moved?.(); if (sheet.lab) ctx.more(more); else if (more) aside.querySelector('[data-k]')?.scrollIntoView({ block: 'nearest' }); } }, h('span', null, msg('fxface-more')));
  const side = h('b', { class: 'ff-side', hidden: true }), warning = h('p', { class: 'ff-warn', hidden: true }), word = h('b', { class: 'ff-word' }), text = h('span'), say = h('p', { class: 'ff-say' }, text, word, side), hush = h('p', { class: 'ff-warn', role: 'status', hidden: true });
  // Reuse the ordinary controls for the selected band only. Keep a numbered
  // row for coincident points and for a thumb on a narrow screen.
  const lamp = !host.whole && add(onLamp(ctx));
  const bank = sheet.picture?.kind === 'surgical', own = sheet.lab ? root.S88Labs : { furnace: root.S88Furnace, mortar: root.S88Mortar, sawmill: root.S88Sawmill, camshaft: root.S88Camshaft }[sheet.picture?.kind], parts = !!own; // (parts: it lays its settings out itself, ui/kit/fx-furnace.js, fx-mortar.js, fx-sawmill.js, fx-camshaft.js)
  const groups = bank || parts ? [] : sheet.groups.map(g => ({ ...g, knobs: g.knobs.slice() }))
    .concat(host.whole ? [] : { label: '', knobs: ['mix'] });
  const row = h('div', { class: 'ff-set' });
  const aside = h('div', { class: 'ff-more' }, groups.map(g =>
    h('section', { 'aria-label': g.label || msg('fxface-more') },
      g.label && h('h3', null, g.label),
      h('div', { class: 'ff-set' }, g.knobs.map(k => add(control(ctx, k, 'S')))))));
  let tabs, display, part = row;
  if (bank) {
    const numbers = Array.from({ length: 8 }, (_, i) =>
      h('button', { type: 'button', 'aria-label': msg('surgical-band', { n: i + 1 }),
        onclick: () => ctx.choose(i) }, i + 1));
    tabs = h('div', { class: 'eq-tabs' }, numbers);
    const overlap = h('select', { class: 'pl-pick', 'aria-label': msg('surgical-overlap'),
      onchange() { ctx.other = +overlap.value; ctx.refresh(); } });
    let overlapKey = '';
    const refreshOverlap = () => {
      const tracks = host.song().tracks || [];
      const list = tracks.map((t, i) => (i === host.at.t ? null : [i, host.nice(t.name)])).filter(Boolean);
      const next = list.map(q => q.join(':')).join('|');
      if (next !== overlapKey) {
        overlapKey = next;
        overlap.replaceChildren(h('option', { value: -1 }, msg('surgical-none')),
          ...list.map(([i, name]) => h('option', { value: i }, name)));
      }
      if (!list.some(([i]) => i === ctx.other)) ctx.other = -1;
      overlap.value = String(ctx.other ?? -1);
    };
    refreshOverlap();
    const keepOverlap = { show: refreshOverlap };
    shown.push(keepOverlap);
    const output = h('div', { class: 'ff-set eq-output', role: 'group',
      'aria-label': sheet.params[88].group },
      add(control(ctx, 88, 'S')), add(control(ctx, 'mix', 'S')));
    // Display choices use the same command and Undo path as the other knobs.
    const toggle = k => {
      const q = sheet.params[k];
      const button = h('button', { type: 'button', class: 'pl-b pl-q eq-toggle',
        'data-k': host.id + '.p.' + k, 'aria-label': q.label, title: q.tip,
        onclick() {
          ctx.put(k, ctx.x().p[k] >= 50 ? 0 : 100, once());
          host.paint();
        }
      }, q.label);
      button.show = () => button.setAttribute('aria-pressed', String(ctx.x().p[k] >= 50));
      return add(button);
    };
    ctx.cleared = 0;
    const clear = h('button', { type: 'button', class: 'pl-b pl-q',
      'data-k': host.id + '.clear', onclick() { ++ctx.cleared; ctx.refresh(); }
    }, msg('surgical-clear'));
    clear.show = () => { clear.disabled = ctx.x().p[90] < 50; };
    const zoom = sheet.params[91];
    const scales = Object.entries(zoom.marks);
    const select = h('select', { class: 'pl-pick', 'aria-label': zoom.label,
      'data-k': host.id + '.p.' + zoom.k, title: zoom.tip,
      onchange() { ctx.put(zoom.k, +select.value, once()); host.paint(); }
    }, scales.map(([value, name]) => h('option', { value }, name)));
    select.show = () => { select.selectedIndex = Math.round((ctx.x().p[zoom.k] ?? zoom.def) * .03); };
    display = h('div', { class: 'eq-display', role: 'group',
      'aria-label': sheet.params[89].group }, toggle(89), toggle(90), add(clear),
      h('label', null, zoom.label, add(select)),
      !host.single && h('label', { class: 'eq-overlay' }, msg('surgical-overlap'), overlap));
    const keep = shown.length;
    ctx.choose = i => {
      if (i === ctx.selected) return;
      ctx.selected = i;
      shown.splice(keep);
      numbers.forEach((e, j) => e.setAttribute('aria-pressed', String(j === i)));
      const make = k => add(control(ctx, i * 10 + k, 'S'));
      const slope = add(control(ctx, 92 + i, 'S'));
      slope.classList.add('eq-slope');
      shown.push({ show() {
        const shape = Math.round((ctx.x().p[i * 10 + 3] ?? 0) * .06);
        slope.hidden = shape !== 3 && shape !== 4;
      } });
      row.replaceChildren(...[0, 1, 2].map(make), toggle(80 + i),
        make(3), slope, make(4), make(5), make(6), output);
      aside.replaceChildren(h('section', null, h('h3', null, msg('surgical-dynamics')),
        h('div', { class: 'ff-set' }, [7, 8].map(make),
          make(9), !host.single && add(hears(ctx)))));
      ctx.refresh();
    };
    ctx.choose(0);
  } else if (parts) {
    const b = own.board({ wider, status, ctx, sheet, h, control: k => control(ctx, k, 'S'), shown, hears: () => hears(ctx) });
    display = b; part = null; wider.hidden = !sheet.lab; // (its parts first, right under the picture)
  } else row.append(...sheet.out.map((k, i) => add(control(ctx, k, i === 0))));
  if (!bank && !parts && sheet.input) row.append(add(hears(ctx)));
  const back = o.inside && h('button', { type: 'button', class: 'pl-b pl-q ff-close', 'data-k': host.id + '.close', 'aria-label': msg('fxface-back'), onclick: () => close(true) }, h('span', { class: 'ff-back', 'aria-hidden': 'true' }));
  const head = h('header', { class: 'ff-head' }, back, sign(ctx, 20), h('h2', null, nameOf({ label: sheet.name }, host.nice)), !host.single && (sheet.presets.length || sheet.declared) ? preset : null, compare, ab, h('span', { class: 'ff-gap' }), listen, lamp, wider, !o.inline && !o.inside && h('button', { type: 'button', class: 'pl-b pl-q ff-close', 'data-k': host.id + '.close', 'aria-label': msg('fxface-close'), onclick: () => close(true) }, icon('close', 15)));
  // (the title that opened it puts it away again)
  if (!o.inline) {
    head.classList.add('shuts');
    // A release over the title can also be a cancelled button press.
    const title = e => !e.target.closest('button, select, input, label, [role=group]');
    let started = false;
    head.addEventListener('pointerdown', e => {
      started = !e.button && title(e) && !P().dismissed(e);
    });
    head.addEventListener('click', e => {
      if (started && title(e) && now?.el === el) close(true);
      started = false;
    });
  }
  let solo = -1;
  ctx.solo = b => {
    if (b === solo || (b >= 0 && (ctx.drafts || listen.disabled))) return;
    if (b >= 0) { hear(false); watch(); }
    solo = b;
    listenTo(host.at, b < 0 ? 0 : b + 2);
  };
  pic = picture(ctx, false, (w, t, other, alerts = []) => {
    const row = w === 'live' && X().insertRow(meterPlace(host));
    for (const e of shown) e.position?.(row);
    side.hidden = !other;
    const caption = { transfer: 'fxface-transfer', harmonics: 'fxface-harmonics', contour: 'fxface-contour' }[sheet.beside?.kind];
    const label = other ? msg(caption || 'fxface-side') + ' · ' + msg('fxface-' + other) : '';
    if (side.textContent !== label) side.textContent = label;
    const note = alerts.join(' · ');
    if (note !== warning.textContent) { warning.hidden = !note; warning.textContent = note; }
    const s = t || ''; const d = { live: msg('fxface-live'), test: msg(sheet.lab && !['delay','space','modulation'].includes(sheet.lab.kind) ? (['filter','eq'].includes(sheet.lab.kind) ? 'labs-response' : 'labs-curve') : 'fxface-test'), settings: msg('fxface-settings') }[w]; if (word.textContent !== d) { word.textContent = d; word.dataset.w = w; word.title = msg('fxface-' + w + '-tip'); } if (text.textContent !== s) text.textContent = s; });
  const bubble = h('div', { class: 'ff-bubble', 'aria-hidden': 'true', hidden: true });
  // (the picture first, in every face: then what a band is set to, under the band)
  const main = h('div', { class: 'ff-main' }, pic && h('div', { class: 'ff-pic' }, pic), display,
    say, info, warning, hush, tabs, part, bank && aside);
  const el = h('section', {
    class: 'ff fam-' + (sheet.family || 'none') + (o.inline ? ' inline' : ''),
    role: o.inline ? 'group' : 'dialog', 'aria-label': nameOf({ label: sheet.name }, host.nice),
    style: { '--track': host.color }
  }, head, h('div', { class: 'ff-body' }, main, !bank && !parts && aside), bubble);
  // ---- the value over the finger, while anything is dragged
  el.addEventListener('pointerdown', e => { const s = e.target.closest('[role=slider]'); if (!s) return; let moved = false;
    const at = q => { if (!moved && Math.hypot(q.clientX - e.clientX, q.clientY - e.clientY) < 3) return; moved = true; const r = el.getBoundingClientRect(), z = r.width / el.offsetWidth || 1; bubble.hidden = false; bubble.replaceChildren(h('small', null, s.getAttribute('aria-label')), s.dataset.read || s.getAttribute('aria-valuetext') || ''); const w = bubble.offsetWidth / 2; bubble.style.left = clamp((q.clientX - r.left) / z, w + 6, el.offsetWidth - w - 6) + 'px'; bubble.style.top = Math.max(6, (q.clientY - r.top) / z - (q.pointerType === 'touch' ? 92 : 66)) + 'px'; };
    let done = false; const end = () => { done = true; bubble.hidden = true; for (const n of ['pointerup', 'pointercancel']) root.removeEventListener(n, end, true); root.removeEventListener('pointermove', late, true); }, late = q => root.requestAnimationFrame(() => { if (!done) at(q); }); // (after the setting has moved, so it says what the knob says)
    root.addEventListener('pointermove', late, true); root.addEventListener('pointerup', end, true); root.addEventListener('pointercancel', end, true); }, true);
  /** the presets, and two versions side by side */
  function applyPreset(p) {
    const id = once();
    if (sheet.lab) return ctx.recall(sheet.params.map(q => p.values[q.k] ?? q.def), p);
    if (p.rows) ctx.lanes(p.rows, id);
    ctx.many(sheet.params.map(q => p.values[q.k] ?? q.def), id);
    if (bank) {
      ctx.choose(Math.floor(+Object.keys(p.values)[0] / 10));
      if (!host.single && p.name === 'Make room for the kick') {
        const kick = A().keyChoices(host.song(), host.at).findIndex(c =>
          c.keyPad >= 0 && /\b(kick|bass drum|bd)\b/i.test(c.label.split(': ').pop()));
        if (kick >= 0) ctx.change('insert.key', { value: kick }, id);
        else status(msg('surgical-key'));
      }
    }
    host.paint();
    show();
  }
  function beginCompare(x) {
    hear(false);
    watch();
    const drafts = ctx.drafts = { original: snapshot(x), a: snapshot(x), b: snapshot(x), on: 'b' };
    drafts.audio = monitor(host, drafts, status);
    show();
  }
  function presets(at) {
    const START = { p: sheet.params.map(q => q.def), rows: sheet.rows.map(r => r.text), values: Object.fromEntries(sheet.params.filter(q => q.k !== sheet.listen).map(q => [q.k, q.def])) };
    const x = ctx.x(), c = ctx.drafts;
    menu(at, [heading(x, host.song(), sheet.name), host.at.pad==null && host.at.slot!=null && root.S88Bench?.item(host.at), ...(sheet.lab && !c ? root.S88Labs.library(ctx, status) : []), ...sheet.presets.map(p => ({ label: p.name, on: same(sheet, x, p), go: () => { applyPreset(p); } })),
      { label: msg('fxface-as-it-starts'), on: same(sheet, x, START), go: () => { if (sheet.lab) return ctx.recall(START.p, { mix: sheet.lab.mix }); const id = once(); ctx.lanes(START.rows, id); ctx.many(START.p, id); host.paint(); show(); } }, '-',
      ...(c ? [
        { label: msg('fxface-stop-comparing'), go: () => finish(true) },
        { label: msg('fxface-cancel'), go: () => finish(false) }
      ] : host.rack ? [] : [{ label: msg('fxface-compare'), go: () => beginCompare(x) }])], { label: msg('fxface-preset') });
  }
  function finish(keep) {
    const c = ctx.drafts;
    if (!c) return;
    c.audio.close();
    ctx.drafts = null;
    status('');
    if (keep && !root.S88Ops.equal(snapshot(host.get()), c[c.on])) {
      if (sheet.lab) return ctx.recall(c[c.on].p, c[c.on]);
      A().editBy(versionOps(host, c[c.on]), sheet.name.toUpperCase());
      host.paint();
    }
    show();
  }
  function flip(v) {
    const c = ctx.drafts;
    if (!c || c.on === v) return;
    c.on = v;
    c.audio.flip();
    show();
  }
  function show() {
    if (ctx.drafts && host.get() && !root.S88Ops.equal(snapshot(host.get()), ctx.drafts.original)) return finish(false);
    const x = ctx.x(); if (!x) return; const p = sheet.presets.find(q => same(sheet, x, q)), c = ctx.drafts;
    preset.firstChild.textContent = p ? p.name : msg('fxface-preset'); preset.setAttribute('aria-label', msg('fxface-preset') + (p ? ': ' + p.name : ''));
    if (compare) compare.hidden = !!c;
    ab.hidden = !c; if (c) [...ab.children].forEach((b, i) => b.setAttribute('aria-pressed', String(c.on === 'ab'[i])));
    const budget = overBudget(host);
    if (listen) {
      listen.disabled = !!c || x.on === 0 || budget;
      if (listen.disabled) { ctx.solo(-1); hear(false); }
      listen.setAttribute('aria-pressed', String(listening));
    }
    el.toggleAttribute('data-off', x.on === 0); for (const e of shown) e.show(); pic?.show?.();
    const on = sheet.params.find(q => q.id === 'ON'), deaf = sheet.input && on && X().real(on, x.p[on.k] ?? on.def) > 0 && !(x.key >= 0);
    hush.hidden = !(budget || deaf); if (!hush.hidden) hush.textContent = msg(budget ? 'fxface-budget' : 'fxface-hears-nothing');
  }
  ctx.refresh = show; el.show = show; el.sheet = sheet;
  const leave = () => { ctx.letGo?.(); ctx.solo(-1); hear(false); if (ctx.drafts) finish(false); };
  const visibility = () => { if (doc.hidden) leave(); };
  // An inline face may be removed when the map zooms or its rack changes.
  let life;
  function watch() {
    if (life) return;
    life = new MutationObserver(() => { if (!el.isConnected) el.end(); });
    life.observe(doc.body, { childList: true, subtree: true });
    doc.addEventListener('visibilitychange', visibility);
    root.addEventListener('pagehide', leave);
  }
  ctx.watch = watch;
  el.end = () => {
    ctx.letGo?.(); life?.disconnect(); life = null;
    doc.removeEventListener('visibilitychange', visibility);
    root.removeEventListener('pagehide', leave);
    ctx.solo(-1); hear(false); ctx.drafts?.audio.close(); ctx.drafts = null; pic?.close?.();
  };
  show(); return el;
}

// ================================================================== the face over the page, one at a time
let now = null;
const wants = () => { try { return root.localStorage.getItem(KEPT) === 'face'; } catch { return false; } };
const keep = v => { try { root.localStorage.setItem(KEPT, v); } catch { /* (a page that may keep nothing) */ } };
function open(host, o = {}) {
  close(); const was = doc.activeElement, x = host.get(); if (!x) return null; keep('face');
  const inside = !host.rack && root.S88FxFace.inside?.();
  const el = face(host, { moved: place, inside: !!inside }); el.classList.toggle('inside', !!inside); (inside || doc.querySelector('.pl') || doc.body).append(el);
  function place() { const over = o.over?.() || 0; el.style.setProperty('--foot', over + 'px'); }
  now = { el, host, kind: x.type + '.' + (x.prog ?? ''), back: was && was.dataset ? was.dataset.k : null }; place();
  el.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented) { e.stopPropagation(); close(true); } });
  el.tabIndex = -1; el.focus({ preventScroll: true });
  return el;
}
/** byHand: the person put it away, so the strip is what they want next time */
function close(byHand) {
  if (!now) return; const { el, back } = now, held = byHand || el.contains(doc.activeElement); now = null; if (byHand) keep('strip'); el.end(); el.remove();
  if (held && back) doc.querySelector(`[data-k="${CSS.escape(back)}"]`)?.focus({ preventScroll: true });
}
/** the song has changed: the open face follows it, and goes if its effect has gone */
function follow() { if (!now) return; const x = now.host.get(); if (!x || x.type + '.' + (x.prog ?? '') !== now.kind) { close(); return; } now.el.show(); }

// ================================================================== the strip
function strip(host) {
  const { h, icon } = P(), ctx = context(host), { sheet } = ctx, q = sheet.params[sheet.main], name = nameOf({ label: sheet.name }, host.nice), go = () => open(host, { over: host.over });
  const lamp = host.tools ? host.tools.find(b => b.classList.contains('power')) : onLamp(ctx, true);
  const listening = h('span', { class: 'ff-listening' }), pic = picture(ctx, true, (word, _, other, alerts = []) => {
    // (that it is heard is what its two bars say)
    const name = overBudget(host) ? msg('fxface-bypassed') : word === 'test' ? msg('fxface-test') : '';
    listening.hidden = !name && !alerts.length;
    listening.title = alerts.join(' · ');
    if (listening.textContent !== name) listening.textContent = name;
  });
  const main = K().control({ id: host.id + '.p.' + q.k, k: q.id, label: nameOf(q, host.nice), about: q.tip || undefined, value: ctx.x().p[q.k] ?? q.def, min: q.min, max: q.max, def: q.def, hue: jobOf(q), shape: 'slider', format: v => valueOf(q, v, host.nice), parse: text => typed(q, text), set: (v, m) => ctx.put(q.k, v, m), done: host.paint });
  const el = h('div', { class: 'fst fam-' + (sheet.family || 'none'), style: { '--track': host.color } },
    h('div', { class: 'fst-top' }, h('button', { type: 'button', class: 'fst-name', 'data-k': host.id + '.open', 'aria-label': msg('fxface-open', { name }), onclick: go }, sign(ctx, 18), h('b', null, name)), listening, ...(host.tools || [lamp, h('button', { type: 'button', class: 'pl-b pl-q fst-x', 'data-k': host.id + '.remove', 'aria-label': msg('fxface-remove', { name }), onclick: () => host.remove() }, icon('close', 14))])),
    h('button', { type: 'button', class: 'fst-pic', tabindex: -1, 'aria-hidden': 'true', onclick: go }, pic), h('div', { class: 'fst-main' }, main));
  ctx.refresh = () => {
    const x = ctx.x();
    if (!x) return;
    main.sees(x.p[q.k] ?? q.def);
    if (host.tools) lamp?.setAttribute('aria-pressed', String(x.on !== 0));
    else lamp.show();
    el.toggleAttribute('data-off', x.on === 0);
    pic?.show?.();
  };
  el.show = ctx.refresh; ctx.refresh(); return el;
}

/** the picture alone, with nothing to take hold of: for a card */
const small = host => picture(context(host), true);

/** inside: what the page gives a face to fill, in place of a window over the page (ui/surface.js) */
root.S88FxFace = { inside: null, monitor, meterPlace, snapshot, matchPair, passage, versionOps, context, small, sheetOf, valueOf, lengthOf, typed, jobOf, face, strip, heading, open, close, follow, wants, get now() { return now; } };
})(typeof window !== 'undefined' ? window : globalThis);
