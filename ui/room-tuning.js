// TUNING, as a room: which pitches the keys give. A tuning is drawn as a ring, one turn an octave (or whatever it repeats at): its
// own steps are the dots, the twelve equal ones the marks outside, so what is high and what is low is seen at once. A step is
// pressed to hear it over another, dragged round to retune it, or typed in cents or as a ratio. A tuning is chosen from the
// app's list, read from a Scala file, made of equal steps by a slider, or typed as a line (ui/tuning-ui.js); the pitch it is tuned from stands beside it; it is put on the song, or on the chosen sound alone. Every change is
// song.tuning, track.tuning or tuning.set. Fills S88Rooms.made.tuning.
(function () {
'use strict';
const msg = window.S88L10n.t;
const musicLabels = window.S88MusicLabels;
const M = window.S88, A = window.S88App, D = window.S88D, L = window.S88L, P = window.S88Plain, { h, icon, choice } = P, S = () => M.song, mod = (a, n) => ((a % n) + n) % n, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), copy = x => JSON.parse(JSON.stringify(x));
const NS = 'http://www.w3.org/2000/svg', s = (tag, o, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(o || {})) if (v != null && v !== false) e.setAttribute(k, v); e.append(...kids.flat(2).filter(x => x != null && x !== false)); return e; };
const TWELVE = [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200], HEADS = window.S88L10n.table(() => ({ 'HISTORICAL / JUST': msg('tuning-keyboard'), 'EDO / XEN': msg('tuning-new-and-no-octave'), 'MAQAM / DASTGAH': msg('tuning-maqam-and-dastgah'), GAMELAN: msg('tuning-gamelan'), 'AROUND THE WORLD': msg('tuning-around-the-world') }));
/** the library (D.TUNINGS), by kind: [heading, tunings]. Equal divisions are not in it, but twelve: a slider makes them all */
const groups = () => Object.entries(HEADS).map(([id, name]) => ({ name, list: D.TUNINGS.filter(t => t.group === id && !/^\d+ EQUAL$/.test(t.name)) })).filter(g => g.list.length);
const cents = v => (Math.round(v * 10) / 10).toString(), LIMIT = 32;
/** the simplest ratio within a few cents of a step, or none */
const RATIOS = []; for (let d = 1; d <= LIMIT; ++d) for (let n = d; n <= d * 4 && n <= 64; ++n) { let a = n, b = d; while (b) [a, b] = [b, a % b]; if (a === 1 && n * d <= 900) RATIOS.push([n, d, 1200 * Math.log2(n / d)]); } RATIOS.sort((a, b) => a[0] * a[1] - b[0] * b[1]);
const ratio = c => { const r = RATIOS.find(x => Math.abs(x[2] - c) < 0.6); return r ? r[0] + '/' + r[1] : ''; };
/** what a person types for a step: 5/4, 3:2, 386.3 (cents), or a whole number from 1 to 8 as a ratio of 1 */
const readStep = x => { const m = /^(\d+)\s*[/:]\s*(\d+)$/.exec(x), v = m ? (+m[1] && +m[2] ? 1200 * Math.log2(m[1] / m[2]) : NaN) : /^[1-8]$/.test(x) ? 1200 * Math.log2(+x) : /^\d+(\.\d+)?$/.test(x) ? +x : NaN; return v >= 0 && v <= 9600 ? Math.round(v * 1000) / 1000 : NaN; };

window.S88Rooms.made.tuning = async (el, g) => {
  const Tu = { ...window.S88TuningUi, T: window.S88TuningLine };
  await window.S88Rooms.need('room-tuning.css');
  const st = { alone: false, from: 0, step: 7, wrong: '' }, act = g.act; let ac = null, voices = [], timer = 0;
  const T = () => clamp(g.U.t | 0, 0, S().tracks.length - 1), tr = () => S().tracks[T()], can = () => tr() && tr().mode !== 3 && tr().mode !== 4, alone = () => st.alone && can(), now = () => (alone() && tr().tuning) || S().tuning || null;
const pcName = pc => musicLabels ? musicLabels.noteName(pc) : M.NOTE_NAMES[mod(pc, 12)];
  const steps = t => (t && t.scale && t.scale.length ? t.scale : TWELVE), home = t => t && !t.keyed ? mod(t.root ?? 60, 12) : (S().key || 0), nameOf = t => !t ? msg('tuning-twelve-equal') : g.nice(t.name || msg('tuning-its-own')).replace(/-p/, '-P');
  /** what a step is called: the key's name where a key is a step, else its number (plus microtonal accidental when offset) */
  const label = (t, i) => {
    const sc = steps(t), o = t && M.octave({ ...S(), tuning: t }); if (o) return musicLabels.noteName((t.keyed ? 60 + (S().key || 0) : t.root ?? 60) + i, true, { tuning: t }).replace(/-?\d+$/, '');
    if (sc.length === 12 && !(t && t.map)) {
      const c = i ? sc[i - 1] : 0, off = Math.round(c - i * 100);
      const acc = off >= 20 && off <= 50 ? '\uD834\uDF32' : off <= -20 && off >= -50 ? '\uD834\uDF33' : '';
      return pcName(mod(home(t) + i, 12)) + acc;
    }
    const c = i ? sc[i - 1] : 0, off = Math.round(c - Math.round(c / 100) * 100);
    const acc = off >= 20 && off <= 50 ? '\uD834\uDF32' : off <= -20 && off >= -50 ? '\uD834\uDF33' : '';
    return String(i + 1) + acc;
  };
  /** every change goes on the song or on the chosen sound */
  const put = (t, merge) => { if (alone()) window.S88C.front({ track: T() }); st.wrong = ''; return act('tuning.set', { where: alone() ? 'track' : 'song', t: t || undefined }, merge); };
  const own = (t, i, c, merge) => { const n = copy(t || { name: 'OWN', scale: TWELVE, keyed: 1 }); n.scale[i - 1] = Math.round(c * 1000) / 1000; if (!t || D.tuningIndex(t) >= 0) n.name = t ? n.name.slice(0, 18) + ' OWN' : 'OWN'; return put(n, merge); };

  // ---- heard on a plain tone with a few partials, so that two steps beat when they are not in tune. The song is left alone
  const hush = () => { clearTimeout(timer); for (const v of voices) { try { v.g.gain.setTargetAtTime(0, ac.currentTime, 0.03); v.o.stop(ac.currentTime + 0.2); } catch (e) { /* ended */ } } voices = []; };
  const tone = (c, len = 1.3) => { if (!ac) ac = new AudioContext(); ac.resume(); const o = ac.createOscillator(), v = ac.createGain(), t0 = ac.currentTime; o.setPeriodicWave(ac.createPeriodicWave(new Float32Array(7), new Float32Array([0, 1, 0.5, 0.33, 0.2, 0.12, 0.08]))); o.frequency.value = 261.6256 * 2 ** (Tu.T.shift(S(), alone() ? tr() : null) / 12) * 2 ** ((home(now()) + c / 100) / 12); v.gain.setValueAtTime(0, t0); v.gain.linearRampToValueAtTime(0.16, t0 + 0.012); v.gain.setTargetAtTime(0, t0 + len * 0.5, len * 0.22); o.connect(v).connect(ac.destination); o.start(); o.stop(t0 + len * 1.8); voices.push({ o, g: v }); };
  const at = (t, i) => i ? steps(t)[i - 1] : 0, lit = i => el.querySelectorAll('.t-dot').forEach(e => e.classList.toggle('now', +e.dataset.i === i));
  /** one step, then the other, then the two together */
  const hearStep = i => { hush(); const t = now(), a = at(t, st.from), b = at(t, i); if (st.from === i) return tone(b); tone(a, 0.7); timer = setTimeout(() => { tone(b, 0.7); timer = setTimeout(() => { tone(a, 1.8); tone(b, 1.8); }, 420); }, 420); };
  const run = () => { hush(); const t = now(), n = steps(t).length; let i = 0; const go = () => { if (i > n) return lit(-1); tone(at(t, i), 0.5); lit(i); i++; timer = setTimeout(go, n > 20 ? 150 : 260); }; go(); };
  const choose = i => { st.step = i; hearStep(i); g.paint(); };

  // ---- the ring
  const ring = () => { const t = now(), sc = steps(t), turn = sc.at(-1) || 1200, C = 200, R = 132, xy = (c, r) => { const a = (c / turn - 0.25) * 2 * Math.PI; return [C + r * Math.cos(a), C + r * Math.sin(a)]; }, many = sc.length > 16, e = s('svg', { viewBox: '0 0 400 400', role: 'group', 'aria-label': msg('tuning-the-steps-of-round-a-ring', { value: nameOf(t) }) });
    e.append(s('circle', { cx: C, cy: C, r: R, class: 't-ring' }));
    for (let c = 0; c < turn - 1; c += 100) { const [x0, y0] = xy(c, R + 22), [x1, y1] = xy(c, R + (c % 1200 ? 31 : 38)), [x, y] = xy(c, R + 48); e.append(s('path', { d: `M${x0} ${y0}L${x1} ${y1}`, class: 't-tick' }), s('text', { x, y, class: 't-eq' }, pcName(mod(home(t) + c / 100, 12)))); }
    const pt = xy(at(t, st.from), R), qt = xy(at(t, st.step), R); if (st.from !== st.step) e.append(s('path', { d: `M${pt}L${qt}`, class: 't-chord' })); // (the interval heard)
    // how far each step stands from the nearest equal one: an arc of the ring, over or under
    sc.slice(0, -1).forEach(c => { const near = Math.round(c / 100) * 100, [x0, y0] = xy(near, R + 18), [x1, y1] = xy(c, R + 18); if (Math.abs(c - near) > 1) e.append(s('path', { d: `M${x0} ${y0}A${R + 18} ${R + 18} 0 0 ${c > near ? 1 : 0} ${x1} ${y1}`, class: 't-off ' + (c > near ? 'up' : 'down') })); });
    [0, ...sc.slice(0, -1)].forEach((c, i) => { const [x, y] = xy(c, R), d = s('g', { class: 't-dot' + (i === st.step ? ' on' : '') + (i === st.from ? ' from' : ''), 'data-i': i, 'data-k': 'dot' + i, role: 'button', tabindex: i === st.step || (st.step >= sc.length && !i) ? 0 : -1, 'aria-label': msg('tuning-step-cents', { value: label(t, i), cents: cents(c) }), 'aria-pressed': String(i === st.step) }, s('circle', { cx: x, cy: y, r: many ? 9 : 14 }), s('text', { x, y, 'font-size': many ? 9 : 12.5 }, label(t, i))); e.append(d);
      d.addEventListener('pointerdown', ev => { if (ev.button) return; ev.preventDefault(); d.setPointerCapture(ev.pointerId); const b = e.getBoundingClientRect(), k = 400 / b.width, id = 'tune' + performance.now(), ang = q => Math.atan2((q.clientY - b.y) * k - C, (q.clientX - b.x) * k - C), a0 = ang(ev), x0 = ev.clientX, y0 = ev.clientY; let far = false, last = c;
        const go = q => { if (!i || (!far && Math.hypot(q.clientX - x0, q.clientY - y0) < 5)) return; if (!far) { far = P.dragging = true; st.step = i; d.classList.add('on'); } let da = ang(q) - a0; da -= Math.round(da / 2 / Math.PI) * 2 * Math.PI; const lo = i > 1 ? sc[i - 2] : 0, hi = sc[i], v = clamp(Math.round((c + da / 2 / Math.PI * turn) * 10) / 10, lo + 1, hi - 1); if (v === last) return; last = v; own(t, i, v, id); const [x2, y2] = xy(v, R); d.setAttribute('transform', `translate(${x2 - x} ${y2 - y})`); const say = el.querySelector('.t-mid b'); if (say) say.textContent = msg('tuning-cents', { cents: cents(v) }); },
          end = q => { d.removeEventListener('pointermove', go); P.dragging = false; if (q.type !== 'pointerup') return g.paint(); if (far) { hearStep(i); g.paint(); } else choose(i); }; d.addEventListener('pointermove', go); d.addEventListener('pointerup', end, { once: true }); d.addEventListener('pointercancel', end, { once: true }); });
      d.addEventListener('keydown', ev => { const n = sc.length, k = ev.key, turnTo = k === 'ArrowRight' ? 1 : k === 'ArrowLeft' ? -1 : 0, tune = k === 'ArrowUp' ? 1 : k === 'ArrowDown' ? -1 : 0; if (turnTo) { const j = mod(i + turnTo, n); choose(j); const e2 = el.querySelector(`[data-k=dot${j}]`); if (e2) e2.focus(); } else if (tune && i) own(t, i, clamp(c + tune * (ev.shiftKey ? 10 : 1), i > 1 ? sc[i - 2] : 0, sc[i]), 'tunekey' + i); else if (k === 'Enter' || k === ' ') choose(i); else if (!tune) return; ev.preventDefault(); ev.stopPropagation(); }); });
    return h('div', { class: 't-ringbox' }, e, h('div', { class: 't-mid' }, h('b', null, msg('tuning-cents', { cents: cents(Math.abs(at(t, st.step) - at(t, st.from))) })), h('span', null, msg('tuning-interval', { from: label(t, st.from), to: label(t, st.step === sc.length ? 0 : st.step), top: st.step === sc.length ? 'yes' : 'no' })))); };
  /** a small ring of a tuning, for the list */
  const small = t => { const sc = steps(t), turn = sc.at(-1), e = s('svg', { viewBox: '0 0 36 36', width: 32, height: 32, 'aria-hidden': 'true' }, s('circle', { cx: 18, cy: 18, r: 13, class: 't-ring' })); for (const c of [0, ...sc.slice(0, -1)]) { const a = (c / turn - 0.25) * 2 * Math.PI; e.append(s('circle', { cx: 18 + 13 * Math.cos(a), cy: 18 + 13 * Math.sin(a), r: sc.length > 16 ? 1.3 : 2.3, class: 't-pt' })); } return e; };

  // ---- files and typing
  const scala = async (format, text, name) => { let r = null; try { r = await L.api('scala', { format, text, tuning: now(), key: S().key || 0 }); } catch (e) { /* said below */ } if (!r || !r.tuning) { st.wrong = msg('tuning-help-that-file-could-not-be-read', { detail: r?.problem ? 'yes' : 'no', problem: r?.problem || '' }); return g.paint(); } r.tuning.name = String(r.tuning.name || name || 'SCALA').replace(/\.(scl|kbm)$/i, '').toUpperCase().slice(0, 24); st.step = Math.min(st.step, r.tuning.scale.length - 1); st.from = 0; put(r.tuning); g.say(msg('tuning-steps', { value: nameOf(r.tuning), count: r.tuning.scale.length })); g.paint(); };
  const file = h('input', { type: 'file', accept: '.scl,.kbm', class: 't-file', tabindex: -1, 'aria-label': msg('tuning-a-scala-file'), onchange: async () => { const f = file.files[0]; if (f) await scala(/\.kbm$/i.test(f.name) ? 'kbm' : 'scl', await f.text(), f.name); file.value = ''; } });

  /** a step: a press to hear it, its name and cents in one range that goes from the step below to the step above, and its ratio. The bar is filled from the equal step */
  const line = (t, sc, c, i) => {
    const last = i === sc.length, step = last ? '' : label(t, i), near = Math.round(c / 100) * 100, lo = i > 1 ? sc[i - 2] : 0, words = last ? label(t, 0) + '\u2032' : label(t, i);
    const read = text => { const v = readStep(text.trim()); if (Number.isFinite(v) && v > 0) return v; st.wrong = msg('tuning-help-type-cents-such-as-386-3-or-a-ratio-such-as-5-4'); setTimeout(() => g.paint()); return NaN; };
    const bar = P.range({ id: 'c' + i, label: words, about: msg('tuning-ratio', { last: last ? 'yes' : 'no', step }), value: c, min: i ? lo + 1 : 0, max: i ? (last ? Math.max(c, near) + 100 : sc[i] - 1) : 1, step: 1, def: near, mid: near, color: window.S88Controls.HUES.pitch, disabled: !i, format: cents, parse: read,
      set: (v, id) => own(t, i, v, 'step' + i + id), done: () => { st.step = i; hearStep(i); g.paint(); } });
    // (a ratio is typed with letters' keys: a pad of numbers has no slash)
    const typed = bar.typed; bar.typed = first => { typed(first); const box = bar.querySelector('input'); if (box) box.inputMode = 'text'; };
    return h('div', { class: 't-row' + (i === st.step ? ' on' : '') }, h('button', { type: 'button', class: 'pl-b', 'data-k': 'h' + i, 'aria-label': msg('tuning-hear', { last: last ? 'yes' : 'no', step }), onclick: () => choose(i) }, icon('play', 12)), bar, h('span', { class: 't-ratio' }, ratio(c)));
  };
  /** notes are keys, and stay on them: a tune from twelve is brought over by a press, where the octave is not twelve keys */
  const carry = () => {
    const a = alone() ? { t: T() } : {}, go = (back, words, k) => h('button', { type: 'button', class: 'pl-b' + (back ? ' pl-q' : ''), 'data-k': k, onclick: () => { act('tuning.carry', back ? { ...a, back } : a); g.paint(); } }, words);
    return window.S88C.when('tuning.carry', a) && h('div', { class: 't-carry' }, h('p', null, msg('tuning-carry-why')), go(false, msg('tuning-carry'), 'carry'), go(true, msg('tuning-carry-back'), 'carry-back'));
  };
  /** the sounds this does not reach, by name, each with why */
  const stays = () => { const all = alone() || !S().tuning && !S().ref ? [] : A.untuned(S()), why = [...new Set(all.map(x => x.why))];
    return why.length ? h('p', { class: 't-say t-stay' }, why.map(w => msg('tuning-stays', { why: w, names: all.filter(x => x.why === w).map(x => g.nice(S().tracks[x.t].name)).join(', ') })).join(' ')) : null; };
  const paint = () => { const t = now(), sc = steps(t), n = sc.length, at0 = A.tuningAt(t), top = el.scrollTop; st.from = clamp(st.from, 0, n - 1); st.step = clamp(st.step, 0, n);
    const from = h('select', { class: 'pl-pick', 'aria-label': msg('tuning-heard-over'), 'data-k': 'from', onchange: () => { st.from = +from.value; hearStep(st.step); g.paint(); } }, [0, ...sc.slice(0, -1)].map((_, i) => h('option', { value: i, selected: i === st.from }, label(t, i))));
    const same = k => { const i = D.TUNINGS.findIndex(x => x.name === k); return i === at0 || (!i && !!t && t.name === 'EQUAL'); };
    // (a sound can be in equal steps while the song is not: equal is then a tuning of its own)
    const pick = k => { const i = D.TUNINGS.findIndex(x => x.name === k); st.from = 0; st.wrong = ''; if (!alone()) act('song.tuning', { value: i }); else put(i ? copy(D.TUNINGS[i].t) : { name: 'EQUAL', scale: TWELVE, keyed: 1 }); st.step = clamp(st.step, 0, steps(now()).length - 1); g.paint(); };
    const book = D.TUNINGS[at0] || {}, record = book.id && window.S88World.get(book.id);
    const about = same('EQUAL') ? msg('tuning-help-twelve-equal-steps-as-on-every-keyboard') : record && record.use ? record.use : t.keyed ? msg('tuning-help-steps-from', { count: n, note: pcName(S().key || 0) }) : msg('tuning-help-steps-from-middle-c', { count: n });
    // equal steps by number, the octave cut in 5 to 72: any other count or turn is typed
    const evenly = Tu.T.facts(t || { scale: TWELVE }), n12 = evenly.even && evenly.whole ? evenly.n : 12;
    const steps72 = P.range({ id: 'edo', label: msg('tuning-equal-steps'), about: msg('tuning-equal-steps-about'), value: n12, min: 5, max: 72, step: 1, def: 12, color: window.S88Controls.HUES.pitch, format: String, disabled: false,
      set: (v, id) => { st.from = 0; st.step = Math.min(st.step, v - 1); return put(v === 12 && !alone() ? null : { name: v === 12 ? 'EQUAL' : v + ' EQUAL', scale: Tu.T.equal(v, 1200), ...(v === 12 ? { keyed: 1 } : { root: 60 }) }, 'edo' + id); }, done: () => g.paint() });
    const typed = Tu.line({ where: alone() ? 'track' : 'song', now: t, put: text => { if (alone()) window.S88C.front({ track: T() }); st.wrong = ''; st.from = 0; return act('tuning.write', { text, where: alone() ? 'track' : 'song' }); }, done: () => { st.step = clamp(st.step, 0, steps(now()).length - 1); g.paint(); } });
    // the note its first step stands on: the song's key, moving with it, or a note of its own, as a harpsichord's tuning stays on C whatever is played
    const onNote = t && h('select', { class: 'pl-pick', 'data-k': 'home', 'aria-label': msg('tuning-starts-on'), onchange: e => { const v = +e.target.value, x = copy(t); if (v < 0) { x.keyed = 1; delete x.root; } else { delete x.keyed; x.root = 60 + v; } put(x); g.paint(); } },
      [-1, ...TWELVE.keys()].map(v => h('option', { value: v, selected: v < 0 ? !!t.keyed : !t.keyed && home(t) === v }, v < 0 ? msg('tuning-the-key', { note: pcName(S().key || 0) }) : pcName(v))));
    const way = choice(msg('tuning-what-is-tuned'), [['song', msg('tuning-whole-song')], ['one', msg('tuning-one-sound')]], alone() ? 'one' : 'song', v => { st.alone = v === 'one'; if (st.alone && !can()) g.U.t = Math.max(0, S().tracks.findIndex(x => x.mode < 3)); g.paint(); }); way.classList.add('whole');
    el.replaceChildren(h('div', { class: 'rbar pairs' }, window.S88Rooms.title(msg('tuning-title')), way,
      alone() && h('select', { class: 'pl-pick', 'aria-label': msg('tuning-sound'), 'data-k': 't-sound', onchange: e => { g.U.t = +e.target.value; g.paint(); } }, S().tracks.map((x, i) => x.mode === 3 || x.mode === 4 ? null : h('option', { value: i, selected: i === T() }, g.nice(x.name)))),
      alone() && tr().tuning && h('button', { type: 'button', class: 'pl-b', 'data-k': 'back', onclick: () => { window.S88C.front({ track: T() }); act('track.tuning', { value: 0 }); g.paint(); } }, msg('tuning-same-as-song')), h('span', { class: 'sp' }), h('button', { type: 'button', class: 'pl-b', 'data-k': 'file', onclick: () => file.click() }, msg('tuning-open-scala')), h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'save', disabled: !t, onclick: () => { window.S88C.front({ track: T() }); act('tuning.export', { where: alone() ? 'track' : 'song' }); } }, msg('tuning-save-scala')), h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'savemap', onclick: () => { window.S88C.front({ track: T() }); act('tuning.map', { where: alone() ? 'track' : 'song' }); } }, msg('tuning-save-map')), file),
    ...(st.wrong ? [h('p', { class: 't-wrong', role: 'alert' }, st.wrong)] : []),
    h('div', { class: 't-body' }, h('section', { class: 'rcard t-list', 'aria-label': msg('tuning-tunings') }, h('h4', null, msg('tuning-from')), Tu.from({ act }), h('h4', null, msg('tuning-more-steps')), steps72, groups().map(({ name, list }) => [h('h4', null, name), h('div', { class: 't-kinds' }, list.map(x => { const k = x.name; return h('button', { type: 'button', class: 'pl-b' + (same(k) ? ' on' : ''), 'data-k': 'k' + k, 'aria-pressed': String(same(k)), title: [x.tip, ...(x.also || []).map(g.nice)].filter(Boolean).join('. '), onclick: () => pick(k) }, small(x.t), h('span', null, k === 'EQUAL' ? msg('tuning-twelve-equal') : g.nice(x.t ? x.t.name : k).replace(/-p/, '-P'))); }))])),
      h('section', { class: 'rcard t-see', 'aria-label': msg('tuning-its-steps') }, h('h3', null, h('span', null, same('EQUAL') ? msg('tuning-twelve-equal') : nameOf(t)), h('button', { type: 'button', class: 'pl-b', 'data-k': 'run', onclick: run }, icon('play', 15), msg('tuning-play-steps'))), h('p', { class: 't-say' }, about), onNote && h('label', { class: 't-home' }, msg('tuning-starts-on'), onNote), carry(), stays(), h('div', { class: 't-line' }, typed), ring(), h('p', { class: 't-say' }, msg('tuning-press-a-step-to-hear-it'))),
      h('section', { class: 'rcard t-steps', 'aria-label': msg('tuning-each-step') }, h('h3', null, msg('tuning-each-step'), h('label', null, msg('tuning-heard-over'), ' ', from)), h('div', { class: 't-table' }, [0, ...sc].map((c, i) => line(t, sc, c, i)))))); window.S88Rooms.pairs(el.firstElementChild); el.scrollTop = top; };
  // (a Scala file dropped on the page: whoever took it leaves {name, text} in g.scala, and opens this room)
  if (g.scala) { const f = g.scala; delete g.scala; setTimeout(() => scala(/\.kbm$/i.test(f.name) ? 'kbm' : 'scl', f.text, f.name), 0); }
  if (!window.S88World.all('tuning').length && A.worldReady) A.worldReady().then(() => { if (el.isConnected) g.paint(); }); // (what each is for)
  return { paint, close: () => { hush(); if (ac) setTimeout(() => ac.close(), 300); } };
};
})();
