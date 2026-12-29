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
  const plan = M.stickyPlan(s);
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
Doc.onRefused = (/** @type {string} */ why) => Host.say(why);
Doc.rules.push((was, is) => (/** @type {any} */ (is).tapeTable ? A.tapeRule(was, is) : null));
Doc.rules.push((was, is) => (/** @type {any} */ (is).tapeTable && A.tabletopRule ? A.tabletopRule(was, is) : null)); // (and the tape in the room stays where it is)
M.onTapeTable = () => { if (M.song?.tapeTable) A.tapeHeard(); };
// Pen and section operations that already wrote chalk own their edits.
Doc.rules.push((was,s,ops) => {
  if (!was || !ops || ops.some(op => !op.path.length ||
      (op.path[0] === 'tracks' && op.path.length === 1))) return null;
  if (was.tracks === s.tracks && was.scenes === s.scenes && was.sections === s.sections) return null;
  return s.tracks.flatMap((tr,t) => {
    const old = was.tracks[t];
    if (!tr.chalk?.strokes?.length || old?.chalk !== tr.chalk || tr.mode === 4 ||
        (old.patterns === tr.patterns && was.scenes === s.scenes && was.sections === s.sections)) return [];
    return /** @type {any} */ (window).S88Chalk.gridEdit(was,s,t);
  });
});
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
  return room?.things?.some((/** @type {any} */ o) => o.seq) ? A.roomSeqRule(was,song,room) : null;
});
// The print and its dependencies are only needed for a frozen track.
const frozen = (/** @type {Song} */ s) => s?.tracks?.some(tr => tr.freeze);
M.playFrozen = (/** @type {Song} */ s) => frozen(s) ? A.frozenPlayback(s) : s;
Doc.rules.push((was,s) => was && frozen(s) ? A.freezeRule(was,s) : null);
// ---- racks and the machines in them (os/app/modular.js): their beats, their room, their faces, their presets
const racked = (/** @type {any} */ s) => !!s && ((s.micro || []).some((/** @type {any} */ e) => e && e.graph) || (s.tracks || []).some((/** @type {any} */ t) => t && t.units));
for (let i = 0; i < 4; ++i) Doc.rules.push((was, song) => (racked(song) ? A.rackRules[i](was, song) : null));
// ---- the looper (os/app/looper.js): its loops are the song's, and its trim is this machine's
M.onLoops = () => { if (M.song?.loops?.length || M.looper?.loops?.some((/** @type {any} */ l) => l.media > 0)) A.loopsHeard(); };
if (M.ready && !M.plugin) M.ready.then(() => { try { if (typeof localStorage !== 'undefined' && localStorage.getItem('s88.looper')) A.loopTrim(); } catch (e) { /* none kept */ } }).catch(() => {});
})();
