// STELLATE 88: BLOCKS, the VSE-88's channel (docs/STELLATE88.md 43.12; it was CABLE). The card ended its days in the
// back rooms of cable companies running the information channel overnight; here that channel is yours to make. A row
// of boxes, each a picture (a source with its settings), words over it (your own, the clock, the temperature), a line
// crawling along the bottom, the music under it (your song, a scene of it, a song the Stellate band makes, or
// silence), its length in seconds, the wipe it comes in by, and how often it plays (every loop, every other...).
// ON AIR plays them in order, in a loop, unattended: no undo steps pile up, a song that cannot be made is passed over,
// nothing grows. The boxes are the machine's (kept on it, as the station's rundown was), not a song's. While it is on
// the air the chip shows the boxes (vid.override), not the song's video, which is left as it is; the song open when it
// started comes back when it stops. Paul: "Give me boxes in a big row where each box opens and is a combo of
// background, text and music to play. Let me add those. Then it plays them in a sequence and a loop."
// Defines V.channel (and its commands, on VID).
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, V = window.S88V, U = V.U, vid = V.vid, C = window.S88C, K = window.S88K;
const { B, box, save, edit, hash, thumbs, log, nextOf, ahead, music, rnd, boxGen, pick, num, text } = window.S88App.blocksParts; // (os/app/blocks.js)

 // a box's wipe in

// the music a box can have: your song, each of its scenes, the band's genres, silence

// the box picked, shown on the picture while BLOCKS is up and off the air (kept while it is the same box)
/** @type {VidVideo | null} */
let shown = null;
let shownKey = '';
/** @type {BroadcastScene|undefined} */ let shownScene;
let shownAt = 0;
B.preview = n => {
  const b=B.boxes()[n];
  if (!b) return null;
  const key=n+JSON.stringify({...b,scene:undefined});
  if (key!==shownKey || shownScene!==b.scene) {
    shownScene=b.scene; shownKey=key; shownAt=K.now(); shown=B.videoOf(b);
    grabFor=n; grabAt=b.kind==='AD'?-20:0;
  }
  // The wall clock can change without restarting the scene behind it.
  return b.kind==='AD' || b.kind==='CLOCK' || b.kind==='WEATHER' || b.scene?.clip ?
    B.videoOf(b,null,undefined,K.now()-shownAt) : shown;
};
 let grabFor = -1, grabAt = 0;
B.grab = () => {
  if (grabFor < 0 || !vid.ready()) return;
  if (++grabAt < 6) return;
  const cv = vid.canvas(); if (!cv) return;
  const t = window.S88G.shrink(cv, 64, 40, thumbs[grabFor]); if (t) thumbs[grabFor] = t; grabFor = -1;
};

 // what the chip's crawl shows: {text, speed, bg, fg}, or null
 // music name + loop -> a promise of a band song
const makeBand = (/** @type {string} */ name, /** @type {number} */ seed) => V.bandMake(name, seed).then((/** @type {SongData} */ s) => { s.name = (name + ' ' + seed).slice(0, 24); return s; });
B.bandFor = (/** @type {{ music: string }} */ b, /** @type {number} */ n, /** @type {number} */ loop) => {
  const genre = b.music.replace(/^BAND: /, ''), key = n + ':' + loop;
  if (!ahead.has(key)) { const p = makeBand(genre, 1 + hash(n + 1, loop + 1) % 9999); p.catch(() => {}); ahead.set(key, p); if (ahead.size > 4) ahead.delete(/** @type {string} */ (ahead.keys().next().value)); }
  return /** @type {Promise<SongData>} */ (ahead.get(key)); // (made above)
};
// box n on the air from `now` (the screen's clock in ms)
const show = async (/** @type {number} */ n, /** @type {number} */ loop, /** @type {number} */ now) => {
  const st = B.st(), b = B.boxes()[n]; if (!b) return;
  grabFor = n; grabAt = -40; // (its tile's picture taken once its wipe in is done)
  st.previousMs=now-st.t0;
  st.prev = st.at; st.at = n; st.loop = loop; st.t0 = now; st.until = now + Host.clamp(b.secs | 0, B.SECS[0], B.SECS[1]) * 1000;
  B.crawl = b.crawl ? { text: b.crawl.toUpperCase().slice(0, 255), speed: 32, bg: 0x018, fg: 0xFF0 } : null;
  log(B.clock(B.wall()) + ' ITEM ' + (n + 1) + (b.music ? ' · ' + b.music : ''));
  // the next box's band song, made while this one plays
  const nx = nextOf(n, loop); if (nx && /^BAND: /.test(B.boxes()[nx.i].music)) B.bandFor(B.boxes()[nx.i], nx.i, nx.loop);
  st.making = 1;
  try { await music(b, n, loop); st.fails = 0; if (b.len && b.len !== 'SECONDS' && st.on && st.at === n) st.until = now + B.msOf(b, M.song); }
  catch (e) { st.fails++; log('(ITEM ' + (n + 1) + "'S MUSIC PASSED OVER: " + String(e && /** @type {{ message?: string }} */ (e).message || e).slice(0, 50) + ')'); }
  finally { st.making = 0; }
};
// every frame of the screen: the box's picture (its wipe in, its clock), and on to the next when its time is up
B.step = (/** @type {number} */ now) => {
  const st = B.st(); if (!st.on) return false;
  const l = B.boxes(), b = l[st.at];
  if (b) { const prev = l[st.prev], p = (now - st.t0) / B.WIPE_MS; vid.override = B.videoOf(b, prev && st.prev !== st.at && b.wipe >= 0 ? prev : null, p, now - st.t0, st.previousMs); }
  if (st.making || now < st.until) return false;
  const nx = nextOf(st.at, st.loop);
  if (!nx) { B.stop(); return false; }
  st.pending = show(nx.i, nx.loop, now);
  return true;
};
B.start = (/** @type {number} */ now) => {
  const st = B.st(); if (st.on) return;
  const l = B.boxes(); if (!l.some(b => !b.skip)) { Host.say('Every item is skipped: nothing to put on the air'); return; }
  st.kept = M.songJSON ? M.songJSON() : JSON.stringify(M.song); st.keptSong = null;
  st.on = 1; st.at = -1; st.prev = -1; st.loop = 0; st.log = []; st.fails = 0; st.playing = '';
  log(B.clock(B.wall()) + ' ON THE AIR');
  if (vid.state === 'OFF') vid.load();
  const first = l.findIndex(b => !b.skip);
  return (st.pending = show(first, 0, now));
};

// BLOCKS' commands are the core's (os/app/blocks.js); ON THE AIR stays here: it puts the chip on the air
/** @type {CommandSpec[]} */
const DEFS = [
  { id: 'vid.blocksAir', args: {}, label: 'ON AIR', icon: 'power', tip: 'Loop the playlist. Stop to return to your song.', on: () => B.on(), gen: () => ({}),
    run: () => { if (B.on()) B.stop(); else B.start(K.now()); } },
];
C.defs('vid', DEFS.map(d => { const o = Object.assign({}, d); delete o.range; return o; }));
 for (const d of DEFS) if (d.range) B.RANGES[d.id] = d.range;
})();
