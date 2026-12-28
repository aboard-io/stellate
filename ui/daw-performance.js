// Keeping what was just played, the tempo tapped, and a track made into a recording: rows of the bar's and a track's menus.
(function () {
'use strict';
const A = window.S88App, C = window.S88C, M = window.S88;
const { h, menu } = window.S88Plain, msg = window.S88L10n.t;
/** the last notes that were played, made a clip of the song: in its tempo, or the song in theirs */
function keep(g, el) {
  const t = A.capture.latest(), bar = g.secStart(g.U.k);
  if (t < 0) return g.say(msg('keep-empty'));
  const result = C.exec('track.capture',{ t,bar });
  if (!result) return g.say(msg('keep-room'));
  if (!result.bpm) return g.paint();
  const choose = (label,tempo,rate) => ({
    label, note:msg('app-bpm',{ n:Math.min(300,Math.max(20,result.bpm*rate)) }),
    go:() => {
      if (!C.exec('track.capture',{ t,bar,tempo })) g.say(msg('keep-room'));
      g.paint();
    }
  });
  menu(el,[
    { head:M.song.tracks[t].name },
    { head:result.first ? msg('keep-pickup',{ ms:result.first }) : msg('keep-first') },
    choose(msg('keep-guess'),'use',1), choose(msg('keep-half'),'half',.5),
    choose(msg('keep-double'),'double',2),
    choose(msg('keep-tempo'),'keep',M.song.bpm/result.bpm),
    { label:msg('app-cancel'), go:() => {} }
  ],{ label:msg('keep-playing') });
}
function tempoItems() {
  return [{
    label:A.capture.pad() == null ? msg('tap-learn') : msg('tap-forget'),
    go:async () => {
      if (A.capture.pad() != null) return A.capture.learn(false);
      if (!A.U.zones.midi && C.when('midi.web')) await C.exec('midi.web');
      if (!A.U.zones.midi) return;
      A.capture.learn(true);
      window.S88Host.say(msg('tap-next'));
    }
  }];
}
const frozen = tr => tr.freeze ? msg(tr.freeze.stale ? 'print-stale' : 'print-frozen') : '';
async function printTrack(g,t,id,range = {}) {
  g.say(msg('print-wait'));
  let told = 0;
  const far = p => {
    if (p - told < .1) return; // (often enough to see that it goes on)
    told = p;
    g.say(msg('print-progress',{ done:window.S88L10n.percent(p * 100) }));
  };
  A.hearPrint(t,far);
  try {
    if (await C.exec(id,{ t,...range }) === false) return g.say(A.printWhy(t) || msg('print-failed'));
    g.paint();
    g.say(id === 'track.freeze' ? msg('print-frozen') : msg('print-done'));
  } catch { g.say(msg('print-failed')); }
  finally { A.hearPrint(t,null); }
}
function trackItems(g,t) {
  const tr = M.song.tracks[t], sec = M.song.sections[g.U.k];
  const from = g.secStart(g.U.k) + 1;
  const run = (id, range) => printTrack(g,t,id,range);
  return [
    A.isPrinting(t) && { label:msg('print-stop'), go:() => g.act('track.freezeStop',{ t }) },
    tr.freeze && { head:frozen(tr) },
    tr.freeze && { label:msg('print-thaw'), go:() => g.act('track.unfreeze',{ t }) },
    (!tr.freeze || tr.freeze.stale) && { label:msg('print-freeze'), note:msg('print-inside'),
      go:() => run('track.freeze') },
    { label:msg('print-bounce'), off:M.song.tracks.length >= A.maxTracks(),
      go:() => run('track.bounceInPlace') },
    sec && { label:msg('print-part'), note:g.secName(g.U.k), off:M.song.tracks.length >= A.maxTracks(),
      go:() => run('track.bounceInPlace',{ from,to:from + g.secBars(sec) - 1 }) }, '-'
  ];
}
window.S88Performance = { keep, tempoItems, trackItems, frozen,
  freeze: (g,t) => printTrack(g,t,'track.freeze'),
  bounce: (g,t) => printTrack(g,t,'track.bounceInPlace') };
})();
