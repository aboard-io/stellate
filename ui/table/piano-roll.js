// The piano's paper and its ruin by hand (docs/TABLE.md): what ui/table/piano-hand.js asks when a finger is on the roll, and the two
// parts of its panel. The paper is held, pushed on or pulled back, as fast as the finger goes, and what is over the bar sounds. Let go,
// it catches up. Drawn across, it tears, as wide as it is drawn; from one side to the other it is off.
// Defines window.S88PianoRoll.make(o) with what S88TablePiano.make is given, and of it say, keep and worn.
(function (/** @type {Window & typeof globalThis} */ root) {
'use strict';
const ACROSS = 20, STARTS = 2.2, FAR = 7; // cm: a tear from here on is all of it; from here on it is one. px that are no longer still
/** @type {Record<string, string>} */
const WORN_KEY = {
  crushed: 'tabletop-worn-crushed', dent: 'tabletop-worn-dent', leak: 'tabletop-worn-leak', split: 'tabletop-worn-split',
  hang: 'tabletop-worn-hang', turned: 'tabletop-worn-turned', jaw: 'tabletop-worn-jaw', bellows: 'tabletop-worn-bellows',
  flap: 'tabletop-worn-flap', ring: 'tabletop-worn-ring', string: 'tabletop-worn-string', tune: 'tabletop-worn-tune',
  fray: 'tabletop-worn-fray', felt: 'tabletop-worn-felt', damper: 'tabletop-worn-damper', hammer: 'tabletop-worn-hammer',
  key: 'tabletop-worn-key', crack: 'tabletop-worn-crack', leg: 'tabletop-worn-leg', wire: 'tabletop-worn-wire',
  joint: 'tabletop-worn-joint',
};
/** @param {Record<string, TableWearEntry>} wear @param {readonly number[]} told @returns {string[]} */
function partWear(wear, told) {
  const msg = root.S88L10n.t, percent = root.S88Units.percent;
  /** @type {string[]} */
  const lines = [];
  for (const [what, q] of Object.entries(wear)) {
    const slot = q.slot ?? 0;
    if (!q.count) {
      const grade = told[slot];
      const wk = grade === 4 ? 'tabletop-worn-crushed' : (Object.hasOwn(WORN_KEY, what) ? WORN_KEY[what] : '');
      if (grade) { if (wk) lines.push(msg(wk)); }
      continue;
    }
    for (let j = 0; j < q.count; j++) {
      const i = slot + 2 * j;
      const depth = told[i + 1];
      if (depth) lines.push(msg('tabletop-left-dent',
        { depth: percent(depth), at: percent(100 * (told[i] ?? 0)) }));
    }
  }
  return lines;
}
/** @param {TableHandsContext} o @returns {PianoRollController} */
function make(o) {
  const { S88: M, S88C: C, S88Tabletop: T, S88Plain: P } = root, msg = root.S88L10n.t, { h } = P, { run, stand } = o, PAPER = () => T.dial(T.kind('piano'), 'PAPER');
  /** @param {PianoRollGesture} g */
  const now_ = g => { const t = T.at(o.table(), g.slot); return t ? T.value(t, 'PAPER') : null; };
  /** @param {PianoRollGesture} g */
  const mine = g => { const v = now_(g); return v == null || g.set == null || Math.abs(v - g.set) < 0.51; };
  /** as fast as the finger has gone lately (a centimetre is a sixteenth): 1 with the song, 0 held @param {PianoRollGesture} g */
  const pull = g => {
    if (g.set != null && !mine(g)) { clearInterval(g.pulls); g.set = null; g.lost = true; return; } // (its dial was turned meanwhile: the last who takes it has it)
    const now = performance.now(), dt = Math.max(1, now - (g.when ?? now)), took = (g.ran ?? 0) / dt * 1000, per = Math.max(20, M.song.bpm || 120) / 15; g.when = now; g.ran = 0; g.goes = (g.goes ?? 1) + (took / per - (g.goes ?? 1)) * 0.6;
    const v = Math.abs(g.goes) < 0.04 ? 0 : T.clamp(g.goes, -2, 2), value = Math.round(T.asked(PAPER(), v) * 2) / 2; if (value === g.set) return; g.set = value; run('room.set', { slot: g.slot, key: 'PAPER', value }, g.id); o.keep?.(g.slot, 'PAPER', value);
  };
  /** @param {PianoRollGesture} g */
  const free = g => { clearInterval(g.pulls); if (g.set == null || !mine(g)) { g.set = null; return; } const value = g.had ?? PAPER().rest; g.set = null; run('room.set', { slot: g.slot, key: 'PAPER', value }, g.id); o.keep?.(g.slot, 'PAPER', value); };
  /** where in the paper a place on it is, in sixteenths @param {PianoRollGesture} g @param {number} at */
  const place = (g, at) => { const t = T.at(o.table(), g.slot); return t?.roll ? T.clamp((o.worn(g.slot)?.told[4] ?? 0) + at, 0, t.roll.length) : 0; };
  /** a MIDI file, as a roll for the piano in this slot @param {number} slot */
  const file = slot => {
    const e = h('input', { type: 'file', accept: '.mid,.midi,.kar,.musicxml,.mxl,audio/midi', hidden: true, onchange: async () => {
      const f = e instanceof HTMLInputElement ? e.files?.[0] : undefined; e.remove(); if (!f) return;
      try { const sc = await root.S88App.noteFile.read(new Uint8Array(await f.arrayBuffer()), f.name), r = T.punched(sc.parts, { name: f.name.replace(/\.\w+$/, ''), pedal: true }); if (r.notes.length > T.HOLES * 4) r.notes.length = T.HOLES * 4; run('room.roll', { slot, notes: r.notes, name: r.name, length: r.length }); } catch (err) { o.say(err instanceof Error ? err.message : String(err)); }
    } }); document.body.append(e); e.click();
  };
  /** what is gone, in words @param {TableThing} t @returns {string[]} */
  const left = t => {
    const n = o.worn(t.slot);
    /** @type {string[]} */
    const l = [];
    if (!n) return l;
    const kind = T.kind(t.kind);
    if (kind.wear) return partWear(kind.wear, n.told);
    if (t.kind === 'robot') return Array.from({ length: 12 }, (_, i) => i).filter(i => (n.told[6] ?? 0) & (1 << i))
      .map(i => msg(i < 10 ? 'tabletop-worn-finger' : 'tabletop-worn-arm') + ' ' + (i % 10 + 1));
    if (kind.shelf === 'singers') return T.SINGER_BREAKS.flatMap((id, i) => {
      if (!((n.told[6] ?? 0) & (1 << i))) return [];
      const wk = Object.hasOwn(WORN_KEY, id) ? WORN_KEY[id] : '';
      return wk ? [msg(wk)] : [];
    });
    if (t.kind === 'automaton') return T.BREAKS.flatMap((id, i) => {
      if (!((n.told[6] ?? 0) & (1 << i))) return [];
      const wk = Object.hasOwn(WORN_KEY, id) ? WORN_KEY[id] : '';
      return wk ? [msg(wk)] : [];
    });
    if (!kind.lays) return (n.told[7] ?? 0) > 0.005 ? [msg('tabletop-left-worn', { much: root.S88Units.percent((n.told[7] ?? 0) * 100) })] : l; // (a player: Player.h tells it)
    const at = (/** @type {number} */ i) => n.more[root.S88PianoLife.WORN + i] || 0, many = T.KEYS[1] - T.KEYS[0] + 1, sum = (/** @type {(v: number) => number} */ f) => Array.from({ length: many }, (_, i) => f(at(i))).reduce((a, b) => a + b, 0);
    const strings = Array.from({ length: many }, (_, i) => root.S88PianoLife.gone(n.more, i)).reduce((a, b) => a + b, 0), hammers = sum(v => v >> 3 & 1), dampers = sum(v => v >> 2 & 1), legs = [0, 1, 2].filter(i => (n.told[2] ?? 0) >> i & 1).length;
    if (strings) l.push(msg('tabletop-left-strings', { count: strings })); if (hammers) l.push(msg('tabletop-left-hammers', { count: hammers })); if (dampers) l.push(msg('tabletop-left-dampers', { count: dampers })); if (legs) l.push(msg('tabletop-left-legs', { count: legs })); if ((n.told[1] ?? 0) > 0.02) l.push(msg('tabletop-left-board', { much: root.S88Units.percent((n.told[1] ?? 0) * 100) })); return l;
  };
  return {
    /** what is let go in any way, a call that comes in too: the paper is not held by a hand that has gone */ free,
    begin(g, xy) { Object.assign(g, { when: g.t0, ran: 0, goes: 1, on: g.q, set: null, had: now_(g) ?? PAPER().rest }); g.pulls = setInterval(() => pull(g), 50); pull(g); o.says(xy, msg('tabletop-roll-held')); o.room.held(true); },
    move(g, xy, far) {
      const q = stand.touch(g.slot, xy[0], xy[1]); if (!q || q.is !== 'roll') return; if (far > FAR) { g.moved = true; P.dragging = true; }
      const wide = Math.abs((q.across ?? 0) - (g.across ?? 0)), along = Math.abs((q.at ?? 0) - (g.at0 ?? 0)); if (!g.tears && !g.lost && wide > STARTS && wide > along * 1.6) { g.tears = true; g.place = place(g, g.on?.at ?? 0); free(g); }
      if (g.tears) { g.wide = Math.max(g.wide || 0, wide); if (typeof q.key === 'number') g.key2 = q.key; o.says(xy, msg(g.wide > ACROSS ? 'tabletop-tear-off' : 'tabletop-tear')); return; }
      g.ran = (g.ran ?? 0) - ((q.at ?? 0) - (g.on?.at ?? 0)); g.on = q; // (toward the lower spool is on)
    },
    end(g, done) { free(g); if (g.tears && done) { const key0 = g.key ?? 60, wide = g.wide ?? 0; run('room.tear', { slot: g.slot, at: Math.round((g.place ?? 0) * 100) / 100, key: Math.round((key0 + (g.key2 ?? key0)) / 2), size: wide > ACROSS ? 100 : Math.round(T.clamp((wide / 0.2822 - 3) / 0.48, 8, 95)) }); } },
    /** all that is broken, as one word: the page draws the panel again when it is another */ ruin: t => left(t).join(),
    /** its paper, and what has become of it */
    sets(t, { btn, set }) {
      const tracks = M.song.tracks.map((x, i) => ({ x, i })).filter(q => C.when('room.roll', { slot: t.slot, track: q.i })), cut = (/** @type {HTMLElement} */ at) => P.menu(at, [{ label: msg('tabletop-roll-file'), go: () => file(t.slot) }, ...(tracks.length ? [{ head: msg('tabletop-roll-track') }] : []), ...tracks.map(q => ({ label: q.x.name, go: () => run('room.roll', { slot: t.slot, track: q.i }) }))], { label: msg('tabletop-roll') });
      const r = t.roll, paper = set(msg('tabletop-the-roll'), r ? h('p', { class: 'tt-note' }, msg('tabletop-roll-holes', { name: r.name || msg('tabletop-the-roll'), count: r.notes.length / 4 })) : null, btn(msg('tabletop-roll'), 'plus', cut, { menu: true, k: 'roll', tip: msg('tabletop-roll-tip') }),
        r ? btn(msg('tabletop-tear'), null, () => { const it = o.worn(t.slot)?.told; run('room.tear', { slot: t.slot, at: T.clamp((it?.[4] ?? 0) + 4, 0, r.length), key: 60, size: 40 }); }, { k: 'tear', tip: msg('tabletop-tear-tip') }) : null, r ? btn(msg('tabletop-unroll'), 'bin', () => run('room.unroll', { slot: t.slot }), { k: 'unroll' }) : null);
      const kind = T.kind(t.kind), keeps = Boolean(kind.lays || t.kind === 'robot' || t.kind === 'automaton' || kind.shelf === 'singers'), n = left(t), ruin = set(msg('tabletop-ruin'), h('p', { class: 'tt-note', role: 'status' }, n.length ? n.join(' · ') : msg('tabletop-whole')), btn(msg('tabletop-mend'), null, () => run('room.mend', { slot: t.slot }), { k: 'mend', tip: msg(keeps ? 'tabletop-mend-tip' : 'tabletop-mend-player-tip') }), keeps ? btn(msg('tabletop-scars'), null, () => run('room.scars', { slot: t.slot }), { k: 'scars', tip: msg('tabletop-scars-tip'), off: !n.length }) : null);
      ruin.classList.add('tb-ruin'); return kind.roll ? [paper, ruin] : [ruin];
    },
    /** it breaks while one looks: the words alone, for a press may be on its way to a button */
    retell(t, box) { const e = box.querySelector('.tb-ruin'), p = e && e.querySelector('.tt-note'), b = e && e.querySelector('[data-k="scars"]'), n = left(t); if (p) p.textContent = n.length ? n.join(' · ') : msg('tabletop-whole'); if (b instanceof HTMLButtonElement) b.disabled = !n.length; },
  };
}
root.S88PianoRoll = { make, partWear };
})(window);
