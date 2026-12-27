// PLAYING LIVE WITH NO PAGE: the song's parts as a grid of buttons, a controller of 32 pads, 16 steps and 8 knobs, and a clock. What a
// press on a clip does is the page's own code (ui/daw-live.js), what one on the controller does its commands (ui/os/app/controls.js).
// While the hand is at it time goes on, as long as such a motion takes (play-jobs.cjs seconds). What is heard is worked out from what the
// engine is told, by the engine's own rule: a pattern or a scene begins at the next bar, a mute is at once.
//   const d = await liveDesk(); d.clip(0, 8); d.until(4); d.ear.runs()
'use strict';
const { begin } = require('./session.cjs'), { seconds } = require('./play-jobs.cjs');
const CELL = { x: 214, y: 160, w: 111, h: 44, seen: 1200 };

let app = null, first = null;
async function liveDesk() {
  const b = app ||= await begin(), { C, M, H } = b, A = window.S88App, E = window.S88Edits, O = window.S88Ops, S = () => M.song;
  require('../../ui/daw-live.js');
  first ||= O.clone(S()); A.setSong({ ...O.clone(first), id: M.newId() }, first.name, { label: 'OPEN' });
  H.T.playing = false; H.calls.length = 0;
  let now = 0, from = 0, calls = 0; // (now: in bars. from: when Play was pressed)
  const U = { rec: null, t: 0 }, bars = 240 / S().bpm, hand = C.hand;
  A.U.live = null; A.live.front = true;
  for (const x of hand.things) hand.put(x, { box: () => ({ x: 0, y: 0, w: 0, h: 0 }) })();
  const sync = () => { const posSteps = H.T.playing ? (now - from) * 16 : 0; M.transport = { playing: H.T.playing, posSteps, mode: 'PATTERN' }; M.heardSteps = () => posSteps; };
  sync();
  const playing = () => H.T.playing, barNow = () => now - from;
  const run = (id, args = {}, o = {}) => C.exec(id, args, { confirmed: true, ...o });
  const Live = window.S88DawLive({ U, playing, act: run, paint() {} });

  // ---- what the engine plays, and what is heard of it
  const n = S().tracks.length, eng = { on: false, pats: Array(n).fill(-1), next: Array(n).fill(null), mute: S().tracks.map(t => !!t.mute), song: S().tracks.map(t => !!t.mute), later: [] }, heard = [];
  const tell = () => {
    for (; calls < H.calls.length; ++calls) {
      const [cmd, ...a] = H.calls[calls];
      if (cmd === 'play' && !eng.on) { eng.on = true; from = now; }
      if (cmd === 'stop') { eng.on = false; eng.later = []; eng.next.fill(null); }
      if (cmd === 'launchScene') { const sc = S().scenes.find(x => x.id === a[0]) || S().scenes[a[0]]; sc.pats.forEach((p, t) => { if (eng.on) eng.next[t] = p; else eng.pats[t] = p; }); }
      if (cmd === 'queuePattern') { if (eng.on) eng.next[a[0]] = Math.max(0, a[1]); else eng.pats[a[0]] = a[1]; }
      if (cmd === 'motion' || cmd === 'motionStop') { // (a line of points in steps from now: a mute is on from the half)
        const m = /^t(\d+)_mute$/i.exec(M.PARAMS[a[0]]?.id || a[0]); if (!m) continue; const t = m[1] - 1;
        eng.later = eng.later.filter(q => q.t !== t); if (cmd === 'motion') { const p = a[1].at(-1), turn = a[1].at(-2) || p; eng.later.push({ t, at: now + (p.t + turn.t) / 32, mute: p.v >= 0.5 }); }
      }
    }
    S().tracks.forEach((tr, t) => { if (!!tr.mute !== eng.song[t]) { eng.song[t] = !!tr.mute; eng.mute[t] = !!tr.mute; } });
    sync();
  };
  /** time goes on by so many bars, and what plays is written down */
  const pass = long => {
    tell();
    const end = now + long;
    while (now < end - 1e-9) {
      const bar = from + Math.floor(now - from + 1e-6) + 1, soon = Math.min(end, eng.on ? bar : end, ...eng.later.filter(q => q.at > now).map(q => q.at));
      const what = eng.on ? S().tracks.map((_, t) => (eng.mute[t] || !S().tracks[t].patterns[eng.pats[t]] ? -1 : eng.pats[t])) : null;
      const last = heard.at(-1); if (last && O.equal(last.pats, what)) last.to = soon - from; else heard.push({ pats: what, from: now - from, to: soon - from });
      now = soon;
      if (eng.on && Math.abs(now - bar) < 1e-9) eng.next.forEach((p, t) => { if (p != null) { eng.pats[t] = p; eng.next[t] = null; } });
      for (const q of eng.later.filter(q => q.at <= now + 1e-9)) eng.mute[q.t] = q.mute;
      eng.later = eng.later.filter(q => q.at > now + 1e-9);
      sync(); if (eng.on) { Live.keep(barNow()); Live.tick(); } tell();
    }
  };
  let told = null;
  /** the hand has done something: what it asked for is done, and the time that it took goes by */
  const did = line => { const l = hand.log, k = l.indexOf(told); told = l.at(-1); const long = (seconds(l.slice(Math.max(0, k))) - (k < 0 ? 0 : seconds([l[k]]))) / bars; // (what was done before says how far it is)
    tell(); if (eng.on) pass(long); return line; };
  const press = (name, x, y, does, wide = 42) => { hand.put(name, { box: () => ({ x, y, w: wide, h: 36 }), down: () => does?.() }); return did(hand.press(name)); };

  // ---- the grid: the parts across, the sounds down
  let left = 0;
  const cols = () => Live.list(), col = i => cols().indexOf(i);
  hand.put('clips', {
    box: () => ({ x: CELL.x, y: CELL.y, w: CELL.seen, h: CELL.h * (n + 1) }), scroll(x) { left = Math.max(0, Math.min(cols().length * CELL.w - CELL.seen, left + x)); },
    point: ({ t = -1, i }) => (col(i) < 0 ? null : { x: (col(i) + 0.5) * CELL.w - left, y: (t + 1.5) * CELL.h }),
    down(e) { const i = cols()[Math.floor((e.x + left) / CELL.w)], t = Math.floor(e.y / CELL.h) - 1; if (t < 0) return Live.launch(i); if (A.live.own(i, t) >= 0) Live.clip(t, i); },
  });

  // ---- the controller, below the screen
  const Surface = window.S88ControlSurface, view = () => Surface.view(), PAD = { x: 1500, y: 700, w: 40 }, send = q => Surface.send(q);
  const key = (name, x, y, q) => { let ok = true; hand.put(name, { box: () => ({ x, y, w: 36, h: 36 }), down: () => { ok = send(q); } }); const r = hand.press(name); if (ok === false) Object.assign(hand.log.at(-1), { ok: false, why: view().said }); did(r); return ok !== false; };
  const box = {
    join() { Surface.open({ knobs: 8, pads: 32, steps: 16 }); hand.clear(); }, view,
    pad(k) { const c = view().columns; return key('pad ' + (k + 1), PAD.x + k % c * PAD.w, PAD.y - Math.floor(k / c) * PAD.w, { type: 'padNote', k, on: true, vel: 100 }); },
    step: s => key('step ' + (s + 1), PAD.x + s * 20, PAD.y + 50, { type: 'stepToggle', s }),
    mode: mode => key('pads: ' + mode, PAD.x - 60, PAD.y, { type: 'padsMode', mode }),
    to: (to, x = 0) => key(to, PAD.x - 60, PAD.y - 60 - x * 40, { type: 'nav', to }), act: what => key(what, PAD.x - 60, PAD.y + 50, { type: 'act', what }),
    track: t => key('track ' + (t + 1), PAD.x - 60, PAD.y - 100 - t * 10, { type: 'track', t }),
    turn(k, by) { for (const q of [{ type: 'knobTouch', k, on: true }, { type: 'knobDelta', k, by }]) if (!key('knob ' + (k + 1), PAD.x + k * 40, PAD.y - 200, q)) return false; send({ type: 'knobTouch', k, on: false }); return true; },
    /** the pad that has something by its name, or -1 */
    named: word => view().pads.findIndex(p => p && p.name === word),
  };
  const name = pats => (pats ? pats.map((p, t) => (p < 0 ? '' : `${S().tracks[t].name.toLowerCase()} ${p}`)).filter(Boolean).join(', ') || 'nothing' : 'stopped');
  const d = {
    ...b, hand, U, Live, press, run, playing, barNow, box, controls: box,
    clip(t, i) { hand.reach('clips', { t, i }); return did(hand.press('clips', { t, i })); }, part(i) { hand.reach('clips', { i }); return did(hand.press('clips', { i })); },
    mute: t => press('mute ' + (t + 1), 150, CELL.y + (t + 1) * CELL.h, () => run('track.mute', { t })),
    /** Space: it plays, or it stops (ui/daw.js play) */
    space: () => did(hand.saw({ hand: 'key', on: 'keyboard', by: 'space' }, () => { if (playing()) { d.keep(); run('transport.stop'); Live.clear(); } else Live.launch(Live.list()[0]); })),
    record: () => press('Record a remix', 220, 80, () => { if (U.rec) { d.keep(); run('transport.stop'); Live.clear(); } else Live.record(); }),
    keep() { const l = U.rec && Live.take(); if (l) { d.kept = l; run('arrange.take', { bars: l }); } },
    /** it is let go round until so many bars have been played of what is heard now, or of what waits for the next bar, and the hand is ready a little before the bar */
    until(n0, early = 0.9) { pass(Math.max(0, 1e-3)); const wait = eng.on && (eng.later.length || eng.next.some(p => p != null)), to = (wait ? Math.floor(barNow() + 1e-6) + 1 : heard.at(-1).from) + n0; if (to - early > barNow()) pass(to - early - barNow()); },
    /** the hand waits for the start of a bar, once so many have been played: there are several things to do before the next */
    fresh(n0) { d.until(n0, 0.9); pass(Math.floor(barNow()) + 1.02 - barNow()); },
    pass, heard, name, /** what is heard is told, if it is asked for (HEARD=1) */ tail() { if (process.env.HEARD) process.stdout.write(heard.map(q => `${q.from.toFixed(2)} to ${q.to.toFixed(2)} ${name(q.pats)}\n`).join('') + '\n'); },
    /** what is heard was these, one after the other, each for some bars, and it changed at the bar. Else what was wrong
     * @param {(number[] | null)[]} want @param {number} [least] */
    was(want, least = 2) {
      pass(1e-3);
      const got = heard.filter(q => q.pats && q.to - q.from > 0.02), out = [];
      const list = got.map(q => `${name(q.pats)} (${+(q.to - q.from).toFixed(1)} bars)`);
      want.forEach((x, i) => { const q = got[i]; if (!q || !O.equal(q.pats, x)) out.push(`${i + 1}: ${name(x)}, and it was ${q ? list[i] : 'nothing more'}`); else if (q.to - q.from < least - 0.1 && i < want.length - 1) out.push(`${i + 1}: ${name(x)} for ${least} bars, and it was ${list[i]}`); });
      if (got.length > want.length) out.push(`${got.length - want.length} more: ${list.slice(want.length).join('; ')}`);
      const mid = got.slice(1).filter(q => Math.abs(q.from - Math.round(q.from)) > 0.05); if (mid.length) out.push(`changed inside a bar: ${mid.map(q => q.from.toFixed(2)).join(', ')}`);
      d.tail();
      return out.slice(0, 4);
    },
    /** only these tracks of a scene @param {number} i @param {number[]} [ts] */
    of: (i, ts) => S().tracks.map((_, t) => (!ts || ts.includes(t) ? S().scenes[i].pats[t] ?? -1 : -1)),
    settle() { A.U.track = U.t; A.U.page = 'notes'; sync(); },
  };
  return d;
}
module.exports = { liveDesk };
