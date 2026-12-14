// STELLATE 88 core: CHIP (docs/STELLATE88.md 63): the old sound chips' ways on a sound (patch.chip): five tracker macros
// a tick at a time (ARP, PITCH, VOL, DUTY, NOISE, each with a loop point and a release point), each operator played as a
// chip voice (PULSE at four duties, a 4-bit TRI, WAVE RAM, NOISE long or short, the BUZZER), the period register's clock,
// the console's mixer. The page's logic and commands, no drawing (os/hires/pages/v-chip.js and os/lores/lo-chip.js draw).
// The engine's arithmetic, for the pictures: M.chip (ui/model.js).
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const U = window.S88State.U;
const C = window.S88C;
const O = window.S88Ops;
const A = window.S88App;
const clamp = Host.clamp, rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const MACS = ['arp', 'pitch', 'vol', 'duty', 'noise', 'cube', 'cubeY', 'cubeZ']; // (cube, cubeY, cubeZ: the cube registers, docs/CUBE.md)
const MNAME = ['ARP', 'PITCH', 'VOL', 'DUTY', 'NOISE', 'CUBE', 'CUBE Y', 'CUBE Z'];
const MTIP = ['Semitones over the note a tick, or a fixed note: fast arps fake chords', 'Cents a tick: added up, or set',
  'The level a tick, 0 to 15, 3 dB a step', 'The duty a tick: a pulse, a wave RAM wave or a buzzer shape', 'Tone or noise a tick: chip drums', 'Where the sound\'s cube oscillators stand on X, set a tick at a time',
  'The Y register: where the sound\'s cube oscillators stand on Y, set a tick', 'The Z register: where the sound\'s cube oscillators stand on Z, set a tick'];
const MAXLEN = 64;
// the bars' ranges on the screen, by macro and mode (the song's may be wider)
const RANGE = (/** @type {number} */ k, /** @type {number} */ mode) => k === 0 ? (mode ? [0, 127] : [-24, 24]) : k === 1 ? (mode ? [-1200, 1200] : [-100, 100]) : k === 2 ? [0, 15] : k === 3 ? [0, 7] : k >= 5 ? [0, 127] : [0, 2];
const MODES = [['REL', 'FIXED'], ['ADD', 'SET']];
const VOICES = ['OFF', 'PULSE', 'TRI', 'WAVE', 'NOISE', 'BUZZ'];
const VTIP = ['A plain operator, as ever', 'A pulse at 12.5, 25, 50 or 75 percent', 'A triangle in sixteen steps', 'Wave RAM: 32 steps, 4 bits',
  'An LFSR: 15 bits, or the short loop', 'An envelope repeated at audio rate'];
const VWAVE = [-1, 3, 1, 0, 6, 2]; // (the operator's own wave a chip voice sets, so SOUND's card shows near it)
const CLOCKS = ['FREE', '1.79M 11', '2M 12', '131K 11', '3.58M 10'];
const RATES = ['50 HZ', '60 HZ', '2X', '4X', 'SYNC'];
const BUZZ = ['SAW DN', 'SAW UP', 'TRI DN', 'TRI UP', 'DN ONCE', 'UP ONCE', 'DN HOLD', 'UP HOLD'];
const MIXES = ['LINEAR', 'CONSOLE'];
const BLEPS = ['OFF', 'ON'];
const DUTIES = ['12%', '25%', '50%', '75%'];
const NOISES = ['TONE', 'LONG', 'SHORT'];
const OPN = ['A', 'B', 'C', 'D'];
/** @returns {{ v: number[], loop: number, rel: number, mode: number }} */
const mac = (/** @type {number[]} */ v = [], loop = -1, rel = -1, mode = 0) => ({ v, loop, rel, mode });
const SINE32 = Array.from({ length: 32 }, (_, i) => Math.round(7.5 + 7.5 * Math.sin(2 * Math.PI * (i + 0.5) / 32)));
const newChip = () => ({ rate: 0, sync: 6, voice: [0, 0, 0, 0], clock: 0, mix: 0, buzz: 0, ratio: 1, sq: 0, semi: 0, wram: [SINE32.slice()],
  arp: mac(), pitch: mac(), vol: mac(), duty: mac(), noise: mac(), cube: mac(), cubeY: mac(), cubeZ: mac() });
// STARTS: a chip each, over newChip (the factory's sounds carry fuller ones)
const STARTS = [
  { name: 'MAJOR ARP', tip: 'A major chord on one voice, a note a tick', chip: { voice: [1], arp: mac([0, 4, 7], 0) } },
  { name: 'MINOR ARP', tip: 'A minor chord on one voice, a note a tick', chip: { voice: [1], arp: mac([0, 3, 7], 0) } },
  { name: 'DUTY SWEEP', tip: 'The pulse steps through its four duties and back', chip: { voice: [1], duty: mac([0, 0, 1, 1, 2, 2, 3, 3, 2, 2, 1, 1], 0) } },
  { name: 'PLUCK FADE', tip: 'Full, then down a step a tick, held at the release point', chip: { voice: [1], vol: mac([15, 13, 12, 11, 10, 9, 9, 8, 6, 4, 2, 0], -1, 6) } },
  { name: 'NOISE SNARE', tip: 'Noise, then a tone falling, in a few ticks', chip: { voice: [1], noise: mac([1, 1, 0, 0, 1, 0]), arp: mac([12, 0, -5, -9, -12, -12]), vol: mac([15, 13, 11, 9, 6, 3, 1, 0]) } },
  { name: 'PITCH TOM', tip: 'A triangle whose pitch falls a little more each tick', chip: { voice: [2], pitch: mac([0, -40, -60, -80, -100, -100, -100, -100, -100]) } },
  { name: 'BUZZ BASS', tip: 'The buzzer as the wave, a square at the note gating it', chip: { voice: [5], buzz: 0, sq: 100, ratio: 1 } },
  { name: 'WAVE BASS', tip: 'A wave drawn in 32 steps of 4 bits', chip: { voice: [3], wram: [[15, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]] } },
  { name: 'VIBRATO', tip: 'A late vibrato, up and down in cents', chip: { voice: [1], pitch: mac([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 10, 10, 10, -10, -10, -10, -10, -10, -10, 10, 10, 10], 12, -1, 0) } },
];
const PP = (/** @type {CommandCtx} */ c) => c.drum ? ['tracks', c.t, 'kit', Math.min(U.pad, (c.tr.kit || []).length - 1)] : ['tracks', c.t, 'patch'];
const patchOf = (/** @type {CommandCtx} */ c) => /** @type {Partial<Patch>} */ (O.get(c.s, PP(c)) || { ops: [] });
const chipOf = (/** @type {CommandCtx} */ c) => /** @type {any} */ (patchOf(c).chip || null);
const hasChip = (/** @type {CommandCtx} */ c) => !!chipOf(c);
const CP = (/** @type {CommandCtx} */ c, /** @type {(string | number)[]} */ ...rest) => PP(c).concat('chip', ...rest);
const macOf = (/** @type {CommandCtx} */ c, /** @type {number} */ k) => { const ch = chipOf(c), m = ch && ch[MACS[k]]; return m && Array.isArray(m.v) ? m : mac(); };
const okMac = (/** @type {CommandArgs} */ a) => Number.isInteger(a.mac) && a.mac >= 0 && a.mac < MACS.length;
// the cube registers (CUBE, CUBE Y, CUBE Z): one path, its length the longest's; a shorter one holds its last value
const CUBE = [5, 6, 7];
const cubeLen = (/** @type {CommandCtx} */ c) => Math.max(0, ...CUBE.map(q => macOf(c, q).v.length));
const held = (/** @type {number[]} */ v, /** @type {number} */ n) => { const o = v.slice(0, n); while (o.length < n) o.push(o.length ? o[o.length - 1] : 0); return o; };
const wramOf = (/** @type {CommandCtx} */ c) => { const ch = chipOf(c); return ch && Array.isArray(ch.wram) && ch.wram.length ? ch.wram : [SINE32]; };
const waveSel = (/** @type {CommandCtx} */ c) => clamp(U.chip.wave | 0, 0, wramOf(c).length - 1);
/** @returns {[string, CommandArgs]} */
const needChip = () => ['chip.add', {}];
const needs = (/** @type {CommandCtx} */ c) => hasChip(c) ? null : needChip();
/** @type {Record<string, [number, number, number]>} */
const KEYR = { rate: [0, 4, 0], sync: [1, 24, 6], clock: [0, 4, 0], mix: [0, 1, 0], buzz: [0, 7, 0], sq: [0, 100, 0], semi: [-24, 24, 0], blep: [0, 1, 0], step: [0, 1, 0] };
/** @type {Record<string, string>} */
const KEYT = { rate: 'Ticks a second: 50, 60, twice or four times 50, or with the tempo', sync: 'With SYNC: ticks a sixteenth note',
  clock: 'The period register: the chips whose tuning goes out up high', mix: 'LINEAR sums the voices. CONSOLE squeezes them as the old console did',
  buzz: 'The buzzer: the envelope shape repeated as the wave',
  sq: 'A square at the note that gates the buzzer: 100 is the chip', semi: 'The gating square, semitones over the note',
  blep: 'Smooth the triangle\'s and wave RAM\'s steps. OFF keeps the alias',
  step: 'Every cube oscillator of the sound reads its nearest frame, never a mix of two: STEP whatever its own rule says' };
// the note AUDITION holds is DRIVER's (os/app/driver.js: sound.audition)
const valuesOf = (/** @type {any} */ v) => Array.isArray(v) ? v.slice(0, MAXLEN).map(x => Math.round(+x || 0)) : null;
// a macro's length set: its values cut or the last held on; loop and release kept inside
const resized = (/** @type {{ v: number[], loop: number, rel: number, mode: number }} */ m, /** @type {number} */ n, /** @type {number} */ k) => {
  const v = m.v.slice(0, n); while (v.length < n) v.push(v.length ? v[v.length - 1] : k === 2 ? 15 : 0);
  return Object.assign({}, m, { v, loop: m.loop < n ? m.loop : -1, rel: m.rel < n ? m.rel : -1 });
};
C.need('chip.on', hasChip, 'a chip on the sound');
/** the three cube registers from places, looping from the first @param {CommandCtx} c @param {number[][]} pl */
const putTicks = (c, pl) => { U.chip.mac = 5; return CUBE.map((q, a) => O.set(CP(c, MACS[q]), mac(pl.map(p => clamp(Math.round(p[a]), 0, 127)), 0, -1, 0))); };
let wanders = 0;
C.defs('chip', [
  { id: 'chip.add', args: {}, label: 'ADD A CHIP', short: 'ADD', icon: 'plus', when: c => !hasChip(c), tip: 'Give this sound a chip: macros and chip voices', gen: () => ({}),
    run: c => { Host.say('A chip for ' + (patchOf(c).name || 'the sound')); return [O.set(CP(c), newChip())]; } },
  { id: 'chip.remove', args: {}, label: 'REMOVE THE CHIP', short: 'REMOVE', icon: 'del', requires: ['chip.on'], needs: needChip, tip: 'Take the chip off: the sound plays as before', gen: () => ({}),
    run: c => { Host.say('The chip is off'); return [O.set(CP(c), undefined)]; } },
  { id: 'menu.chipStart', args: { open: 'fn?' }, label: 'STARTS', short: 'STARTS', icon: 'star', tip: 'Start from a program: arps, sweeps, drums, the buzzer', gen: () => ({}), run: (c, a) => { if (a.open) a.open(); } },
  { id: 'chip.start', args: { name: 'str' }, label: (c, a) => a.name || 'A START', icon: 'star', when: (c, a) => !!STARTS.find(p => p.name === a.name),
    tip: (c, a) => (STARTS.find(p => p.name === a.name) || { tip: 'A chip program' }).tip, gen: (c, r) => ({ name: STARTS[rnd(r, STARTS.length)].name }),
    run: (c, a) => {
      const p = /** @type {{ name: string, chip: any }} */ (STARTS.find(x => x.name === a.name)), ch = Object.assign(newChip(), O.clone(p.chip));
      ch.voice = [0, 1, 2, 3].map(k => (p.chip.voice || [])[k] | 0);
      const ops = /** @type {Partial<Operator>[]} */ (patchOf(c).ops || []), out = [O.set(CP(c), ch)];
      ch.voice.forEach((/** @type {number} */ v, /** @type {number} */ k) => { if (v && ops[k] && (ops[k].type !== 'OSC' || ops[k].wave !== VWAVE[v])) out.push(O.set(PP(c).concat('ops', k), Object.assign({}, ops[k], { type: 'OSC', wave: VWAVE[v] }))); });
      Host.say('Chip: ' + p.name); return out;
    } },
  { id: 'chip.value', args: { key: 'str' }, label: 'A CHIP SETTING', noIcon: 'a field', when: (c, a) => hasChip(c) && !!KEYT[a.key], needs, tip: (c, a) => KEYT[a.key] || 'A chip setting',
    value: { path: (c, a) => CP(c, a.key), min: (c, a) => (KEYR[a.key] || [0])[0], max: (c, a) => (KEYR[a.key] || [0, 1])[1], def: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => (KEYR[a.key] || [0, 1, 0])[2],
 },
    gen: (c, r) => { if (!hasChip(c)) return null; const keys = Object.keys(KEYT), key = keys[rnd(r, keys.length)], [lo, hi] = KEYR[key]; return { key, value: lo + rnd(r, hi - lo + 1) }; } },
  // (63.1) the CONSOLE bus: the track's chip voices through one console mixer with the other tracks on it
  { id: 'chip.bus', args: {}, label: 'CONSOLE BUS', short: 'BUS', noIcon: 'a toggle: its word', on: c => !!(c.tr && c.tr.console), when: c => !!c.tr && c.tr.mode !== 4,
    whyNot: 'Not on an AUDIO track', tip: c => (c.tr && c.tr.console ? 'Shares one console mixer with the tracks on the bus' : 'One console mixer across the tracks that join'),
    writes: ['tracks.*.console'], gen: () => ({}), run: c => [O.set(['tracks', c.t, 'console'], c.tr.console ? 0 : 1)] },
  { id: 'chip.ratio', args: {}, label: 'BUZZ RATIO', short: 'RATIO', noIcon: 'a field', requires: ['chip.on'], needs: needChip, tip: "The buzzer's period: the note's times this",
    value: { path: c => CP(c, 'ratio'), min: 0.125, max: 8, def: 1, step: 0.125, fmt: (/** @type {number} */ v) => 'X' + v }, gen: (c, r) => hasChip(c) ? { value: [0.25, 0.5, 1, 2, 4][rnd(r, 5)] } : null },
  // an operator as a chip voice, from SOUND's kinds: the chip made if the sound has none, the voice set, the operator an OSC
  { id: 'chip.op', args: { k: 'int', value: 'int?' }, label: 'A CHIP VOICE HERE', short: 'CHIP', icon: 'driver', when: (c, a) => a.k >= 0 && a.k < 4 && !!(patchOf(c).ops || [])[a.k],
    tip: (c, a) => 'Operator ' + OPN[clamp(a.k | 0, 0, 3)] + ' as a channel of an old sound chip: pulse, triangle, drawn wave, noise or buzzer', gen: (c, r) => ({ k: rnd(r, 4), value: 1 + rnd(r, 5) }),
    run: (c, a) => { const v = clamp(a.value == null ? 1 : a.value | 0, 1, 5), chip = Object.assign({}, chipOf(c) || newChip()), op = /** @type {Partial<Operator>} */ ((patchOf(c).ops || [])[a.k] || {});
      chip.voice = (chip.voice || [0, 0, 0, 0]).slice(); chip.voice[a.k] = v; Host.say('Operator ' + OPN[a.k] + ' is a chip ' + VOICES[v]);
      return [O.set(CP(c), chip), O.set(PP(c).concat('ops', a.k), Object.assign({}, op, { type: 'OSC', wave: VWAVE[v] }))]; } },
  { id: 'chip.voice', args: { k: 'int' }, label: 'A CHIP VOICE', noIcon: 'its name', when: (c, a) => hasChip(c) && a.k >= 0 && a.k < 4 && !!(patchOf(c).ops || [])[a.k], needs,
    tip: (c, a) => 'Operator ' + OPN[clamp(a.k | 0, 0, 3)] + ' as a chip voice', value: { path: (c, a) => CP(c, 'voice', a.k), min: 0, max: 5, def: 0, opts: VOICES,
      also: (c, a, v) => { const op = /** @type {Partial<Operator>} */ ((patchOf(c).ops || [])[a.k] || {}); return v > 0 && (op.type !== 'OSC' || op.wave !== VWAVE[v]) ? [O.set(PP(c).concat('ops', a.k), Object.assign({}, op, { type: 'OSC', wave: VWAVE[v] }))] : []; } },
    gen: (c, r) => hasChip(c) ? { k: rnd(r, 4), value: rnd(r, 6) } : null },
  { id: 'chip.mac', args: { mac: 'int' }, label: (c, a) => MNAME[clamp(a.mac | 0, 0, MACS.length - 1)], noIcon: 'its name', on: (c, a) => (U.chip.mac | 0) === a.mac, when: (c, a) => okMac(a),
    tip: (c, a) => MTIP[clamp(a.mac | 0, 0, MACS.length - 1)], gen: (c, r) => ({ mac: rnd(r, MACS.length) }), run: (c, a) => { U.chip.mac = a.mac; } },
  { id: 'chip.bar', args: { mac: 'int', i: 'int', value: 'num' }, label: 'A MACRO TICK', noIcon: 'a bar', when: (c, a) => hasChip(c) && okMac(a) && a.i >= 0 && a.i < macOf(c, a.mac).v.length, needs: c => hasChip(c) ? ['chip.tick', { mac: U.chip.mac | 0, d: 1 }] : needChip(),
    tip: 'Draw the ticks: drag across the bars', gen: (c, r) => { const k = rnd(r, MACS.length), m = macOf(c, k); if (!hasChip(c) || !m.v.length) return null; const [lo, hi] = RANGE(k, m.mode | 0); return { mac: k, i: rnd(r, m.v.length), value: lo + rnd(r, hi - lo + 1) }; },
    run: (c, a) => { const m = macOf(c, a.mac), [lo, hi] = RANGE(a.mac, m.mode | 0), v = clamp(Math.round(a.value), lo, hi); U.chip.mac = a.mac; return m.v[a.i] === v ? [] : [O.set(CP(c, MACS[a.mac], 'v', a.i), v)]; } },
  { id: 'chip.tick', args: { mac: 'int', d: 'int' }, label: (c, a) => a.d < 0 ? 'DROP A TICK' : 'ADD A TICK', short: (c, a) => a.d < 0 ? '-' : '+', icon: (c, a) => a.d < 0 ? 'del' : 'plus',
    when: (c, a) => hasChip(c) && okMac(a) && (a.d < 0 ? macOf(c, a.mac).v.length > 0 : macOf(c, a.mac).v.length < MAXLEN), needs,
    tip: (c, a) => a.d < 0 ? 'The last tick off the macro' : 'A tick more on the macro, as the last', gen: (c, r) => hasChip(c) ? { mac: rnd(r, MACS.length), d: r() < 0.3 ? -1 : 1 } : null,
    run: (c, a) => { const m = macOf(c, a.mac), n = clamp(m.v.length + (a.d < 0 ? -1 : 1), 0, MAXLEN); U.chip.mac = a.mac;
      return (a.mac >= 5 ? CUBE : [a.mac]).map(q => O.set(CP(c, MACS[q]), resized(Object.assign(mac(), macOf(c, q)), n, q))); } }, // (the cube registers, one path: as long as each other)
  { id: 'chip.point', args: { mac: 'int', key: 'str' }, label: (c, a) => a.key === 'rel' ? 'RELEASE POINT' : 'LOOP POINT', short: (c, a) => a.key === 'rel' ? 'REL' : 'LOOP', noIcon: 'a field',
    when: (c, a) => hasChip(c) && okMac(a) && (a.key === 'loop' || a.key === 'rel') && macOf(c, a.mac).v.length > 0, needs: c => hasChip(c) ? ['chip.tick', { mac: U.chip.mac | 0, d: 1 }] : needChip(),
    tip: (c, a) => a.key === 'rel' ? 'Where a held note waits: let go, the macro goes on' : 'Where the macro goes back to at its end',
    value: { path: (c, a) => CP(c, MACS[a.mac], a.key), min: -1, max: (c, a) => macOf(c, a.mac).v.length - 1, def: -1,
      map: (/** @type {number} */ v, /** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => clamp(Math.round(v), -1, macOf(c, a.mac).v.length - 1), fmt: (/** @type {number} */ v) => v < 0 ? 'OFF' : String(v),
      also: (c, a, v) => a.mac >= 5 ? CUBE.filter(q => q !== a.mac && macOf(c, q).v.length).map(q => O.set(CP(c, MACS[q], a.key), clamp(v, -1, macOf(c, q).v.length - 1))) : [] }, // (the cube registers: one loop, one release)
    gen: (c, r) => { const k = rnd(r, MACS.length), n = macOf(c, k).v.length; return hasChip(c) && n ? { mac: k, key: r() < 0.5 ? 'loop' : 'rel', value: rnd(r, n + 1) - 1 } : null; } },
  { id: 'chip.mode', args: { mac: 'int' }, label: 'MACRO MODE', noIcon: 'its label', when: (c, a) => hasChip(c) && (a.mac === 0 || a.mac === 1), needs,
    tip: (c, a) => a.mac === 1 ? 'Cents added up each tick, or set outright' : 'Semitones over the note, or a fixed note',
    value: { path: (c, a) => CP(c, MACS[a.mac], 'mode'), min: 0, max: 1, def: 0, opts: (c, a) => MODES[a.mac === 1 ? 1 : 0],
      also: (c, a, v) => { const m = macOf(c, a.mac); const [lo, hi] = RANGE(a.mac, v); return m.v.length ? [O.set(CP(c, MACS[a.mac], 'v'), m.v.map((/** @type {number} */ x) => clamp(a.mac === 0 && v ? x + 60 : a.mac === 0 ? x - 60 : x, lo, hi)))] : []; } },
    gen: (c, r) => hasChip(c) ? { mac: rnd(r, 2), value: rnd(r, 2) } : null },
  { id: 'chip.set', args: { mac: 'int', v: 'list', loop: 'int?', rel: 'int?', mode: 'int?' }, label: 'SET A MACRO', noIcon: 'a script', when: (c, a) => hasChip(c) && okMac(a) && Array.isArray(a.v), needs,
    tip: 'A whole macro at once, from a script', gen: (c, r) => hasChip(c) ? { mac: rnd(r, MACS.length), v: [rnd(r, 3), rnd(r, 3)], loop: 0 } : null,
    run: (c, a) => { const v = /** @type {number[]} */ (valuesOf(a.v)), mode = clamp(a.mode | 0, 0, a.mac < 2 ? 1 : 0), [lo, hi] = RANGE(a.mac, mode), n = v.length;
      const pt = (/** @type {any} */ x) => Number.isInteger(x) && x >= 0 && x < n ? x : -1;
      return [O.set(CP(c, MACS[a.mac]), mac(v.map(x => clamp(x, lo, hi)), pt(a.loop), pt(a.rel), mode))]; } },
  { id: 'chip.clear', args: { mac: 'int' }, label: 'CLEAR THE MACRO', short: 'CLEAR', icon: 'init', when: (c, a) => hasChip(c) && okMac(a) && macOf(c, a.mac).v.length > 0, needs: c => hasChip(c) ? ['chip.tick', { mac: U.chip.mac | 0, d: 1 }] : needChip(),
    tip: (c, a) => a.mac >= 5 ? 'Clear the cube\'s path: CUBE, CUBE Y and CUBE Z' : 'Clear ' + MNAME[clamp(a.mac | 0, 0, MACS.length - 1)] + ': no ticks', gen: (c, r) => ({ mac: rnd(r, MACS.length) }),
    run: (c, a) => (a.mac >= 5 ? CUBE : [a.mac]).map(q => O.set(CP(c, MACS[q]), mac())) },
  // the cube registers as one path (docs/HIG.md 13): tick i is the place [CUBE, CUBE Y, CUBE Z]; a place set, added or
  // dropped is the three at once, one undo step (a drag of a place, merged)
  { id: 'chip.place', args: { i: 'int', x: 'num', y: 'num', z: 'num', add: 'bool?' }, label: (c, a) => a.add ? 'ADD A PLACE' : 'A PLACE OF THE PATH', short: (c, a) => a.add ? '+' : 'PLACE', icon: 'plus',
    when: (c, a) => { const n = cubeLen(c); return hasChip(c) && Number.isInteger(a.i) && a.i >= 0 && (a.add ? a.i <= n && n < MAXLEN : a.i < n); }, needs,
    whyNot: c => hasChip(c) ? 'No tick there: click in the cube to add one' : 'Add a chip first',
    tip: (c, a) => a.add ? 'A tick more on the cube\'s path, here: CUBE, CUBE Y and CUBE Z at once' : 'Move the tick\'s place in the cube: CUBE, CUBE Y and CUBE Z at once',
    gen: (c, r) => hasChip(c) ? { i: rnd(r, Math.max(1, cubeLen(c))), x: rnd(r, 128), y: rnd(r, 128), z: rnd(r, 128), add: r() < 0.4 || !cubeLen(c) } : null,
    run: (c, a) => { const n = cubeLen(c), i = a.i | 0, at = [a.x, a.y, a.z].map(v => clamp(Math.round(+v || 0), 0, 127)); U.chip.mac = 5;
      return CUBE.map((q, j) => { const m = macOf(c, q), v = held(m.v, n); if (a.add) v.splice(i, 0, at[j]); else v[i] = at[j];
        const up = (/** @type {number} */ p) => p < 0 ? -1 : a.add && p >= i && i < n ? p + 1 : p; return O.set(CP(c, MACS[q]), mac(v, up(m.loop), up(m.rel), 0)); }); } },
  { id: 'chip.unplace', args: { i: 'int' }, label: 'DROP THE PLACE', short: 'DEL', icon: 'del', when: (c, a) => hasChip(c) && Number.isInteger(a.i) && a.i >= 0 && a.i < cubeLen(c) && cubeLen(c) > 1, needs,
    whyNot: () => 'The cube\'s path keeps one place at least', tip: 'Take the tick off the cube\'s path: CUBE, CUBE Y and CUBE Z at once',
    gen: (c, r) => cubeLen(c) > 1 ? { i: rnd(r, cubeLen(c)) } : null,
    run: (c, a) => { const n = cubeLen(c), i = a.i | 0, fix = (/** @type {number} */ p) => p < 0 || p === i ? -1 : p > i ? p - 1 : p;
      return CUBE.map(q => { const m = macOf(c, q), v = held(m.v, n); v.splice(i, 1); return O.set(CP(c, MACS[q]), mac(v, fix(m.loop), fix(m.rel), 0)); }); } },
  // the cube registers as a path made by hand (docs/HIG.md 13), on the cube's strip in HI-RES and LO-RES: REC, a gesture of
  // the point played back at the chip's tick (each tick where the hand was then), up to 64 ticks; WANDER, sixteen ticks
  // walked from the newest, round and back to where they began. Each the three registers at once, looping, one undo step
  { id: 'chip.record', args: { places: 'list' }, label: 'THE CUBE\'S PATH FROM A GESTURE', short: 'REC', icon: 'rec', when: (c, a) => hasChip(c) && Array.isArray(a.places) && a.places.length >= 2, needs,
    whyNot: c => hasChip(c) ? 'Drag the point: where it went is the path' : 'Add a chip first',
    tip: 'Where the point went, a tick at a time at the chip\'s tick: CUBE, CUBE Y and CUBE Z, looping',
    gen: (c, r) => hasChip(c) ? { places: [{ x: rnd(r, 128), y: 0, z: 0, t: 0 }, { x: rnd(r, 128), y: rnd(r, 128), z: 64, t: 300 }] } : null,
    run: (c, a) => { const g = /** @type {any[]} */ (a.places).map(q => ({ at: [+q.x || 0, +q.y || 0, +q.z || 0], t: +(q.t == null ? q.time : q.t) || 0 })), ms = Math.max(1, +tickMs(chipOf(c)) || 20);
      const n = clamp(Math.floor(g[g.length - 1].t / ms) + 1, 2, MAXLEN), pl = [];
      for (let k = 0, j = 0; k < n; ++k) { const t = k * ms; while (j < g.length - 2 && g[j + 1].t < t) ++j; const p = g[j], q = g[j + 1], f = q.t > p.t ? clamp((t - p.t) / (q.t - p.t), 0, 1) : 1; pl.push(p.at.map((v, i) => v + (q.at[i] - v) * f)); }
      return putTicks(c, pl); } },
  { id: 'chip.wander', args: { seed: 'int?' }, label: 'WANDER THE CUBE', short: 'WANDER', icon: 'random', when: c => hasChip(c), needs, whyNot: () => 'Add a chip first',
    tip: 'Sixteen ticks walked from the newest place and back, CUBE, CUBE Y and CUBE Z, looping. Again: another walk',
    gen: (c, r) => hasChip(c) ? { seed: rnd(r, 9999) } : null,
    run: (c, a) => { let s = (a.seed != null ? a.seed | 0 : ++wanders * 7919) % 2147483646 + 1; const r = () => { s = (s * 16807) % 2147483647; return (s & 0xffff) / 65536; };
      const m = CUBE.map(q => macOf(c, q).v), n0 = cubeLen(c), from = m.map(v => v.length ? +v[Math.min(n0, v.length) - 1] || 0 : 64);
      const pl = [from.slice()]; for (let k = 1; k < 12; ++k) pl.push(pl[k - 1].map(v => clamp(v + (r() - 0.5) * 40, 0, 127)));
      for (let k = 1; k <= 4; ++k) pl.push(pl[11].map((v, i) => v + (from[i] - v) * k / 5)); // (and back toward where it began, so the loop closes)
      return putTicks(c, pl); } },
  { id: 'chip.wram', args: { i: 'int', value: 'num' }, label: 'A WAVE RAM STEP', noIcon: 'a bar', when: (c, a) => hasChip(c) && a.i >= 0 && a.i < 32, needs,
    tip: 'Draw the wave: 32 steps, 0 to 15', gen: (c, r) => hasChip(c) ? { i: rnd(r, 32), value: rnd(r, 16) } : null,
    run: (c, a) => { const w = waveSel(c), wr = wramOf(c).map((/** @type {number[]} */ x) => x.slice()), v = clamp(Math.round(a.value), 0, 15); while (wr[w].length < 32) wr[w].push(8); if (wr[w][a.i] === v && chipOf(c).wram) return []; wr[w][a.i] = v; return [O.set(CP(c, 'wram'), wr)]; } },
  { id: 'chip.wave', args: { w: 'int' }, label: (c, a) => a.w >= wramOf(c).length ? 'ADD A WAVE' : 'WAVE ' + (a.w | 0), short: (c, a) => a.w >= wramOf(c).length ? '+' : String(a.w | 0), noIcon: 'its number',
    on: (c, a) => waveSel(c) === a.w, when: (c, a) => hasChip(c) && a.w >= 0 && a.w <= Math.min(7, wramOf(c).length), needs,
    tip: (c, a) => a.w >= wramOf(c).length ? 'A new wave, a copy of the one shown' : 'Show wave ' + (a.w | 0) + ': DUTY picks it a tick',
    gen: (c, r) => hasChip(c) ? { w: rnd(r, Math.min(8, wramOf(c).length + 1)) } : null,
    run: (c, a) => { const wr = wramOf(c); if (a.w < wr.length) { U.chip.wave = a.w; return; } U.chip.wave = wr.length; return [O.set(CP(c, 'wram'), wr.concat([wr[waveSel(c)].slice()]))]; } },
]);
C.def({ id: 'sound.toChip', args: {}, scope: 'sound', label: 'OPEN THE CHIP', short: 'CHIP', icon: 'driver', tip: 'Chip voices and macros: arps, duties, noise drums, the buzzer', gen: () => ({}), run: () => Host.go('chip') });
// ======================================================================= the macros, run on the screen
// the engine's stepping (M.chip.step), tick by tick: each macro's value and place, for the bars' cursor and the readouts
/** @param {any} ch @param {number} n @returns {{ pos: number[][], val: number[][] }} */
function sim(ch, n) {
  const out = { pos: MACS.map(() => /** @type {number[]} */ ([])), val: MACS.map(() => /** @type {number[]} */ ([])) };
  MACS.forEach((key, k) => { const m = ch && ch[key]; if (!m || !Array.isArray(m.v) || !m.v.length) return; const s = { pos: 0 };
    for (let t = 0; t < n; ++t) { out.pos[k].push(s.pos); out.val[k].push(M.chip.step(m, s, true)); } });
  return out;
}
// the tick a sound's newest chip voice is on (the engine's status), for the sound shown (a pad on a drum track); -1 none
const liveTick = (/** @type {{ drum: boolean }} */ c0) => { const p = M.chipTick && M.chipTick[U.track]; return p && (!c0.drum || p[1] === U.pad) ? p[0] : -1; };
// where a macro is at a tick (held), -1 past nothing
const posAt = (/** @type {any} */ m, /** @type {number} */ tick) => { if (!m || !Array.isArray(m.v) || !m.v.length || tick < 1) return -1; const s = { pos: 0 }; let p = 0; for (let t = 0; t < Math.min(tick, 4096); ++t) { p = s.pos; M.chip.step(m, s, true); } return p; };
// a value said short, by macro and mode
const said = (/** @type {number} */ k, /** @type {number} */ mode, /** @type {number} */ v) => k === 0 ? (mode ? M.noteName(v) : (v > 0 ? '+' : '') + v) : k === 1 ? (v > 0 ? '+' : '') + v + 'C' : k === 3 ? String(v) : k === 4 ? NOISES[clamp(v, 0, 2)] : String(v);
const tickMs = (/** @type {any} */ ch) => { const hz = (ch.rate | 0) === 4 ? (M.song.bpm || 120) / 15 * (ch.sync || 6) : [50, 60, 100, 200][ch.rate | 0]; return (1000 / hz).toFixed(1); };
// the cents a pitch is out on the period register (A4 shown on the page)
const centsOut = (/** @type {number} */ hz, /** @type {number} */ clock, /** @type {number} */ voice) => Math.round(1200 * Math.log2(M.chip.quantHz(hz, clock, voice) / hz));
A.chipParts = { MACS, CUBE, cubeLen, MNAME, MTIP, RANGE, MODES, VOICES, VTIP, CLOCKS, RATES, BUZZ, MIXES, BLEPS, DUTIES, NOISES, OPN, STARTS, patchOf, chipOf, macOf, wramOf, waveSel, sim, liveTick, posAt, said, tickMs, centsOut, clamp };
})();
