// STELLATE 88 core: notes recorded into a part of the song, which goes round meanwhile (transport.rec with a part). What a person means
// by Record takes several steps, and all of them are here: empty notes for a part that rests, that part's pattern in hand, the song
// stopped, the bars that are counted, the part going round, and a note played a moment early put on the first beat. Record itself is no
// step of undo: with nothing played, all is as it was.
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, E = window.S88Edits, O = window.S88Ops, Doc = window.S88Doc, Host = window.S88Host;
const S = () => M.song, recording = () => !!M.transport?.rec;
/** ms: a hand that comes in this little before the first beat means the first beat */
const AHEAD = 220;
const wait = (/** @type {number} */ ms) => new Promise(r => setTimeout(r, ms));
/** whether F is so before TRIES looks, 25 ms apart @param {() => boolean} f @param {number} tries */
const until = async (f, tries) => { for (let i = 0; i < tries && !f(); ++i) await wait(25); return f(); };
/** the pattern that part K plays on track T, or -1 @param {number} k @param {number} t */
const patternOf = (k, t) => { const p = E.sceneOf(S(), k)?.pats[t] ?? -1; return S().tracks[t]?.patterns[p] ? p : -1; };

/** Record was asked for, and does not write yet */ let beginning = false;
/** the bars before it, while they are counted @type {{ t: number, left: number, beat: number, timer: ReturnType<typeof setTimeout> | undefined, done(all: boolean): void } | null} */ let counting = null;
/** @typedef {{ t: number, key: number, v: number, when: number, up?: boolean, gone?: () => void }} EarlyKey */
/** what was played while they were counted @type {EarlyKey[]} */ let early = [];
/** the part that goes round, until the song stops or plays on. seen: it has been heard to go round @type {{ k: number, at: number, seen: boolean } | null} */ let going = null;
function round() {
  if (!going) return -1;
  const on = A.playing() && M.transport.mode === 'PATTERN';
  if (on && !beginning) going.seen = true;
  // (the engine's word that it plays comes a moment after it was told to)
  if (!on && !beginning && (going.seen || Host.now() - going.at > 3000) || !S().sections[going.k]) going = null;
  return going ? going.k : -1;
}

/** empty notes for a part that rests. They are the beginning of what is played, and with nothing played they are gone again
 * @param {number} k @param {number} t @param {number} cur the pattern that was in hand */
function emptyFor(k, t, cur) {
  const made = Doc.ready(() => C.exec('cell.newNotes', { k, t, open: false })), p = patternOf(k, t);
  if (!made) return;
  /** @param {string} why @param {Op[]} _ops @param {Op[]} [recorded] */
  const heard = (why, _ops, recorded) => {
    if (/^(undo|redo|load)$/.test(why) || !recorded?.some(o => o.path[0] === 'tracks' && o.path[1] === t && o.path[3] === p)) return;
    const step = Doc.history.find(q => q.ops === recorded);
    if (step) { made.under(step); done(); }
  };
  let open = true;
  const done = () => { open = false; Doc.listeners.splice(Doc.listeners.indexOf(heard), 1); };
  Doc.listeners.push(heard);
  // (what was played last can still be on its way when recording has stopped)
  const start = Host.now();
  const look = () => {
    if (!open) return;
    if (recording() || beginning || M.unheard?.() || Host.now() - start < 1500) { setTimeout(look, 100); return; }
    done();
    if (S().tracks[t]?.patterns[p]?.notes.length !== 0) return;
    if (S().tracks[t].cur === p) inHand(t, cur);
    made.back();
    take.told();
  };
  setTimeout(look, 100);
}
/** which pattern the engine writes into: no change of the song's that a person would undo @param {number} t @param {number} p */
const inHand = (t, p) => Doc.dispatch([O.set(['tracks', t, 'cur'], p)], { label: 'PATTERN IN HAND', history: false, played: true });

/** true when all of it has been counted, false when Record was pressed again meanwhile @param {number} t @param {number} bars @returns {Promise<boolean>} */
function countIn(t, bars) {
  const m = S().meter || { num: 4, den: 4 }, beats = m.num || 4, all = bars * beats, each = 60000 / (S().bpm || 120) * 4 / (m.den || 4), t0 = Host.now() + 30;
  early = [];
  return new Promise(done => {
    const now = counting = { t, left: bars, beat: 0, timer: /** @type {ReturnType<typeof setTimeout> | undefined} */ (undefined), done };
    const beat = (/** @type {number} */ k) => {
      if (k === all) { counting = null; take.told(); return done(true); }
      Object.assign(now, { left: Math.ceil((all - k) / beats), beat: k % beats + 1 });
      Host.click(k % beats === 0);
      take.told();
      now.timer = setTimeout(beat, t0 + (k + 1) * each - Host.now(), k + 1);
    };
    now.timer = setTimeout(beat, 30, 0);
    take.told();
  });
}
function stopCount() { if (!counting) return; const { timer, done } = counting; clearTimeout(timer); counting = null; going = null; take.told(); done(false); }

/** a note that began just before the first beat is written on it, as long as it is held @param {EarlyKey} q @param {number} k @param {number} t @param {number} p @param {number} id */
function first(q, k, t, p, id) {
  const heardAt = E.sectionStart(S(), k) * 16, tr = S().tracks[t], began = Host.now(), n = tr.mode === 3 ? M.padOfKey(tr, q.key) : q.key;
  q.gone = () => {
    const now = S().tracks[t], pat = now?.patterns[p]; if (!pat || n < 0) return;
    const long = (Host.now() - began) / (60000 / S().bpm) * 4 / (M._internal.DIV_STEPS[now.div ?? 1] || 1);
    C.exec('note.add', { heardAt, notes: [{ s: 0, n, l: now.mode === 3 ? 1 : Host.clamp(Math.round(long), 1, pat.len), v: q.v }] }, { merge: 'take+' + id, at: { track: t, pattern: p } });
  };
  if (q.up) q.gone();
}
const played = M.playedKey;
M.playedKey = (t, key, v, ...more) => {
  played?.(t, key, v, ...more);
  if (v && counting) early.push({ t, key, v, when: Host.now() });
  if (!v) for (const q of early) if (q.key === key && !q.up) { q.up = true; q.gone?.(); }
};

/** @param {number} k @param {number} t @param {number} bars counted before it @returns {Promise<boolean>} whether it records */
async function begin(k, t, bars) {
  beginning = true;
  try {
    const i = E.sceneIndex(S(), S().sections[k].scene);
    if (patternOf(k, t) < 0) emptyFor(k, t, S().tracks[t].cur);
    const p = patternOf(k, t);
    if (i < 0 || p < 0) return false;
    // (an older word from the engine can put the last one back, so it waits until the engine says it has it)
    await until(() => { if (S().tracks[t].cur !== p) inHand(t, p); const cur = M.status?.cur; return S().tracks[t].cur === p && (!Array.isArray(cur) || cur[t] === p); }, 40);
    if (A.playing()) { A.live?.clear(); C.exec('transport.stop'); await until(() => !A.playing(), 80); }
    going = { k, at: Host.now(), seen: false };
    if (bars && !await countIn(t, bars)) return false;
    const ahead = early.filter(q => Host.now() - q.when < AHEAD);
    going = { k, at: Host.now(), seen: false };
    C.exec('scene.launch', { i, light: true });
    const id = A.takes.began();
    A.transport('REC');
    if (!recording()) { Host.say(window.S88L10n.t('playing-it-can-t-record-here')); return false; }
    for (const q of ahead) first(q, k, t, p, id);
    return true;
  } finally { beginning = false; early = early.filter(q => q.gone && !q.up); take.told(); }
}
/** why part K of track T cannot be recorded into, or '' @param {Song} s @param {number} k @param {number} t */
function refusal(s, k, t) {
  if (!s.sections[k]) return 'The song has no such part';
  if (!s.tracks[t]) return 'There is no such track';
  if (s.tracks[t].mode === 4) return 'A track of recordings records what a microphone hears: audio.record';
  return patternOf(k, t) >= 0 || C.can('cell.newNotes', { k, t, open: false }) ? '' : window.S88L10n.t('playing-this-part-has-no-room-for');
}
const take = A.notesTake = { on: () => recording() || !!counting, beginning: () => beginning, counting: () => counting, round, begin, stopCount, refusal,
  // (a page shows the beat that is counted, and what goes round)
  told: () => {} };
A.captureLoop = () => { const k = round(), s = S().sections[k]; return s ? { start: E.sectionStart(S(), k) * 16, length: s.bars * 16, origin: 0 } : null; };
})();
