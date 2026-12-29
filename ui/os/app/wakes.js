// STELLATE 88 core: what is in force from the start for files that wait until they are used (ui/later.js). A file's rule of the song,
// or its answer to the engine, holds whether or not the file has run: here is the least that says it may have something to do,
// and only then is it asked, which runs it.
(function () {
'use strict';
const M = /** @type {any} */ (window.S88), A = /** @type {any} */ (window.S88App), Doc = window.S88Doc, Host = window.S88Host;
// The Canvas is not needed to hear the notes kept on a track (os/app/sticky.js).
window.S88Automation.stickyPlan = (/** @type {Song} */ s) => s?.tracks?.some(tr => tr?.stickies?.length) ? A.sticky.plan(s) : null;
Doc.rules.push((was, s) => {
  if (was?.automation === s.automation && was?.tracks === s.tracks && was?.limits === s.limits && was?.mix === s.mix && was?.buses === s.buses) return null;
  const plan = window.S88Automation.stickyPlan(s);
  if (!plan) return null;
  const msg = /** @type {any} */ (window).S88L10n.t;
  if (A.sticky.full(plan, s)) return { no: msg('sticky-full') };
  if (plan.places.size) {
    const off = M.dspLoad({ ...s, tracks: plan.tracks }).bypassed;
    if (off) {
      const old = was && window.S88Automation.stickyPlan(was);
      if (!old || off > M.dspLoad({ ...was, tracks: old.tracks }).bypassed) return { no: msg('sticky-budget') };
    }
  }
  return null;
});
// ---- the tape table (os/app/tape-table.js): nothing on it stands in anything else, and a take kept is in the song
Doc.onRefused = (/** @type {string} */ why) => Host.say(why);
Doc.rules.push((was, is) => (/** @type {any} */ (is).tapeTable ? A.tapeRule(was, is) : null));
Doc.rules.push((was, is) => (/** @type {any} */ (is).tapeTable && A.tabletopRule ? A.tabletopRule(was, is) : null)); // (and the tape in the room stays where it is)
M.onTapeTable = () => { if (M.song?.tapeTable) A.tapeHeard(); };
// A change of player can leave a sequencer without an instrument.
Doc.rules.push((was, song) => {
  if (was?.tracks === song.tracks) return null;
  const room = song.tracks.find(t => t.host?.id === 'tabletop')?.host?.state;
  return room?.things?.some((/** @type {any} */ o) => o.seq) ? A.roomSeqRule(was,song,room) : null;
});
// ---- racks and the machines in them (os/app/modular.js): their beats, their room, their faces, their presets
const racked = (/** @type {any} */ s) => !!s && ((s.micro || []).some((/** @type {any} */ e) => e && e.graph) || (s.tracks || []).some((/** @type {any} */ t) => t && t.units));
for (let i = 0; i < 4; ++i) Doc.rules.push((was, song) => (racked(song) ? A.rackRules[i](was, song) : null));
// ---- the looper (os/app/looper.js): its loops are the song's, and its trim is this machine's
M.onLoops = () => { if (M.song?.loops?.length || M.looper?.loops?.some((/** @type {any} */ l) => l.media > 0)) A.loopsHeard(); };
if (M.ready && !M.plugin) M.ready.then(() => { try { if (typeof localStorage !== 'undefined' && localStorage.getItem('s88.looper')) A.loopTrim(); } catch (e) { /* none kept */ } }).catch(() => {});
})();
