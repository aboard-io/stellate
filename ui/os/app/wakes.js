// STELLATE 88 core: what is in force from the start for files that wait until they are used (ui/later.js). A file's rule of the song,
// or its answer to the engine, holds whether or not the file has run: here is the least that says it may have something to do,
// and only then is it asked, which runs it.
(function () {
'use strict';
const M = /** @type {any} */ (window.S88), A = /** @type {any} */ (window.S88App), Doc = window.S88Doc, Host = window.S88Host;
// The Canvas is not needed to hear the notes kept on a track (os/app/sticky.js).
M.stickyPlan = (/** @type {Song} */ s) => s?.tracks?.some(tr => tr?.stickies?.length) ? A.sticky.plan(s) : null;
Doc.rules.push((was, s) => {
  if (['automation', 'tracks', 'limits', 'mix', 'buses'].every(k => was?.[k] === s[k])) return null;
  let plan;
  try { plan = M.stickyPlan(s); } catch (error) { return { no: String(error) }; }
  if (!plan) return null;
  const msg = /** @type {any} */ (window).S88L10n.t;
  if (A.sticky.full(plan, s)) return { no: msg('sticky-full') };
  const off = plan.places.size && M.dspLoad({ ...s, tracks: plan.tracks }).bypassed;
  if (!off) return null;
  const old = was && M.stickyPlan(was);
  if (!old || off > M.dspLoad({ ...was, tracks: old.tracks }).bypassed) return { no: msg('sticky-budget') };
  return null;
});
// ---- the tape table (os/app/tape-table.js): nothing on it stands in anything else, and a take kept is in the song
Doc.onVideoNotice = message => queueMicrotask(()=>Host.say(message));
Doc.onRefused = (/** @type {string} */ why) => Host.say(why);
Doc.rules.push((was, is, ops, o) => {
  if (!is.tapeTable) return null;
  // A complete layout already carries the heads to their new positions.
  // Check it like a newly opened table, including collisions.
  const placed = o?.source === 'remote' && ops?.some(op => op.op === 'set' &&
    (!op.path.length || op.path[0] === 'tapeTable' &&
      (op.path.length === 1 || op.path.length === 2 && op.path[1] === 'heads')));
  return A.tapeRule(was, is, placed);
});
Doc.rules.push((was, is) => (/** @type {any} */ (is).tapeTable && A.tabletopRule ? A.tabletopRule(was, is) : null)); // (and the tape in the room stays where it is)
M.onTapeTable = () => { if (M.song?.tapeTable) A.tapeHeard(); };
// Pattern drawings follow the notes, even in an inactive slot. A peer
// sends the reconciled drawings too. Repeating the edit loses new ink.
Doc.rules.push((was,s,ops,o) => {
  if (!was || !ops || o?.source === 'remote' || ops.some(o => !o.path.length) ||
      !was.tracks.some(tr => tr.chalk) && !s.tracks.some(tr => tr.chalk)) return null;
  return window.S88Chalk.gridEdit(was,s,ops);
});
// The print and its dependencies are only needed for a frozen track.
const frozen = (/** @type {Song} */ s) => s?.tracks?.some(tr => tr.freeze);
M.playFrozen = (/** @type {Song} */ s) => frozen(s) ? A.frozenPlayback(s) : s;
Doc.rules.push((was,s) => was && frozen(s) ? A.freezeRule(was,s) : null);
// Tracks <-> Room bidirectional sync: zero cost when the song has never opened the Room.
Doc.rules.push((was, song, ops) => {
  if (!was || (was.tracks === song.tracks && was.micro === song.micro)) return null;
  if (!song.tracks.some(t => t.host?.id === 'tabletop')) return null;
  if (!A.standSyncRule) /** @type {any} */ (window).S88Later?.bring('hosts', 'tabletop');
  return A.standSyncRule ? A.standSyncRule(was, song, ops) : null;
});
Doc.rules.push((was, song, ops) => {
  if (!was || !ops || was.tracks === song.tracks) return null;
  if (!/** @type {any} */ (song).optics && !song.automation?.length) return null;
  const old = was.tracks.find(t => t.host?.id === 'tabletop')?.host?.state;
  return old ? /** @type {any} */ (window).S88PictureBus.unplug(old, song, ops) : null;
});
// A change of player can leave a sequencer without an instrument.
Doc.rules.push((was, song) => {
  if (was?.tracks === song.tracks) return null;
  const room = song.tracks.find(t => t.host?.id === 'tabletop')?.host?.state;
  return room?.things?.some((/** @type {any} */ o) => o.seq || o.transform) ? A.roomSeqRule(was,song,room) : null;
});
// ---- racks and the machines in them (os/app/modular.js): their beats, their room, their faces, their presets
const racked = (/** @type {any} */ s) => !!s && ((s.micro || []).some((/** @type {any} */ e) => e && e.graph) || (s.tracks || []).some((/** @type {any} */ t) => t && t.units));
for (let i = 0; i < 4; ++i) Doc.rules.push((was, song) => (racked(song) ? A.rackRules[i](was, song) : null));
// ---- live transformation links (os/app/transforms.js): zero cost until a song uses one
Doc.rules.push((was, song, ops) => {
  if (!was || !ops || (was.tracks === song.tracks && was.transforms === song.transforms)) return null;
  if (!song.transformLinks?.length && !song.tracks.some((tr, t) =>
    (tr !== was.tracks[t] || was.transforms !== song.transforms) &&
    tr.patterns.some(p => p.transform?.live))) return null;
  return A.transformSyncRule ? A.transformSyncRule(was, song, ops) : null;
});
// ---- the looper (os/app/looper.js): its loops are the song's, and its trim is this machine's
M.onLoops = () => { if (M.song?.loops?.length || M.looper?.loops?.some((/** @type {any} */ l) => l.media > 0)) A.loopsHeard(); };
if (M.ready && !M.plugin) M.ready.then(() => { try { if (typeof localStorage !== 'undefined' && localStorage.getItem('s88.looper')) A.loopTrim(); } catch (e) { /* none kept */ } }).catch(() => {});
})();
