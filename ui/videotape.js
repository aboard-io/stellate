// VIDEOTAPE: what the televisions of the room show, and one lap of the tape as a clip for the film (8 by 8 pictures). The picture and
// the sound are on one reel: the same place, the same wear. Defines window.S88VideoTape.
(function (root) {
'use strict';
/** @param {number} x */
const wrap = x => x - Math.floor(x);
/** @param {number} w @param {number} h */
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
/** the page itself: the Room is drawn in a frame of it */
const page = () => { try { return root.parent.S88Surface ? root.parent : root; } catch (e) { return root; } };
/** all that draws the film (its shapes, its effects, its picture chip) comes when a television first asks for it */
let drawn = 0;
 /** @type {Promise<void>|null} */
let coming = null;
const sure = () => coming || (coming = Promise.resolve(page().S88Surface?.page?.g?.X?.videoReady?.()).catch(() => {}).then(() => { drawn = 1; rest.of = null; for (const q of tvs.values()) ++q.rev; }));
/** the film the pictures come from */
const film = () => { const V = root.S88VideoEngine, song = root.S88.song; return page().S88Video?.project() || V.filmProject(song) || V.createDefaultProject(); };
/** the tape: the song's here, or, on a page whose Tape Table runs in a window of its own, the one it was given */
const here = { engine: { call: (...a) => root.S88.call(...a) }, table: () => root.S88.song.tapeTable };
const tapeMap = async (/** @type {typeof here} */ tape) => { const s = await tape.engine.call('tableMap', 2048, 0, 1, 1), data = typeof s === 'string' ? Uint8Array.from(atob(s), c => c.charCodeAt(0)) : []; return data.length === 2048 * 5 ? data : null; };
// ---------------------------------------------------------------- the televisions of the room (ui/table/things/screen)
// What one shows is worked out for a frame of the film, of which there are 25 a second from the song's first beat: a television shows
// the frame before (docs/ROOM-PLAN.md, 5 and 6), so asking twice gives the same picture. On the tape is the frame that was being filmed
// when that bit of it went by the record head: the tape began to be recorded at a beat of the song (tapeTable.took), and goes on from
// there. No pictures are kept. The wear is the sound's own: the same numbers of the same place on the reel.
const FPS = 25, TV = [384, 216], TAPED = [192, 108], SNOW = 40;
const V = () => root.S88VideoEngine, tvs = new Map(), rest = {}; let reel = null, reels = 0, asked = 0, waiting = false, snow = null;
/** @param {number} n */
const beatOf = n => n / FPS * (Number(root.S88.song.bpm) || 120) / 60, frameAt = beat => Math.floor(beat * 60 / (Number(root.S88.song.bpm) || 120) * FPS + 1e-6);
/** whether the effects that one scene goes over into the next with are here: without them it is a plain cut. Those that do not come are not waited for */
let wiped = 0; const wipes = () => { const G = page().S88VideoGlitch; if (!G || G.ready() || G.backend() === 'js' || wiped === 2) return true; if (!wiped) { wiped = 1; Promise.resolve(G.load()).catch(() => {}).then(() => { wiped = 2; }); } return false; };
/** the song's own picture at a beat, on a canvas. false: something in it has not come yet */
function songAt(/** @type {HTMLCanvasElement} */ out, /** @type {number} */ beat) {
  const E = V(), song = root.S88.song, bar = beat / 4; if (rest.of !== song) { rest.of = song; rest.film = film(); }
  if (song.videoLab?.tracks.length) {
    /** @type {Promise<unknown>[]} */
    const waits = [], seconds = page().S88Pictures.seconds(song,beat);
    if(page().S88Pictures.needsFilm(song.videoLab)) page().S88Vision.source(song,'dry',seconds,out,(/** @type {Promise<unknown>} */ p)=>waits.push(p));
    page().S88Pictures.render(song,out,beat,false,waits);
    return !waits.length;
  }
  page().S88Pictures?.close(out);
  const p = rest.film, at = p && E.resolveAtBar(p, bar); if (!at) return false; E.setShape(p.shape || 'WIDE');
  const g = out.getContext('2d'), k = Math.min(out.width / E.W, out.height / E.H), w = E.W * k, h = E.H * k, put = c => { g.fillStyle = '#000'; g.fillRect(0, 0, out.width, out.height); g.drawImage(c, (out.width - w) / 2, (out.height - h) / 2, w, h); }, /* (a square or a tall film whole, between two dark sides) */ sheet = k => (rest[k] && rest[k].width === E.W && rest[k].height === E.H ? rest[k] : (rest[k] = Object.assign(page().document.createElement('canvas'), { width: E.W, height: E.H })));
  const draw = (c, i, frac) => E.still(c, p.scenes[i], frac, beat * 60 / (Number(song.bpm) || 120), root.S88NewSchool.clock(song, bar), { bpm: Number(song.bpm) || 120 }); const b = sheet('b'); if (!draw(b, at.sceneIdx, at.localFrac)) return false;
  if (at.inTrans && !wipes()) return false;
  if (at.inTrans) { const a = sheet('a'), c = sheet('c'); if (draw(a, at.prevIdx, Math.min(0.9999, at.prevFrac - 1e-4)) && E.change(c, a, b, at.trans, at.transProg) !== false) { put(c); return true; } }
  put(b); return true;
}
/** what is filmed at a beat: 0 the song's own picture, else the camera that stands at place n - 1 of the room (ui/room/optics-film.js), if there is one */
function filmed(/** @type {HTMLCanvasElement} */ out, /** @type {number} */ shows, /** @type {number} */ beat) {
  const F = shows > 0 ? root.S88RoomFilm : null, ref = 'camera:' + (shows - 1), one = F && F.list().some(q => q.ref === ref) ? F.film(ref) : null; if (!one) return songAt(out, beat);
  const s = one.shot(beat, 384, 216); if (!s) return false; out.getContext('2d')?.drawImage(s.image, 0, 0, out.width, out.height); return true;
}
/** the picture as it is read from the tape: each line from its own bit of it, which has its own wear */
function worn(out, src, place, map) {
  const g = out.getContext('2d'), [w, h] = TAPED, n = map.length / 5, k2 = src.height / h; g.fillStyle = '#090912'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; ++y) {
    const k = 5 * (Math.floor(wrap(place + y / (h * 64)) * n) % n), oxide = (map[k] + map[k + 1]) / 510, grit = (map[k + 2] + map[k + 3]) / 510, loss = 1 - oxide * (map[k + 4] / 255), grain = wrap(Math.sin(k * 43 + y * 17) * 8741);
    g.globalAlpha = Math.max(0, 1 - loss - grit * 0.65) * (y % 2 ? 0.85 : 1); g.drawImage(src, 0, y * k2, src.width, k2, Math.round((grain - 0.5) * (loss * 58 + grit * 32)), y, w, 1);
    if (grain < grit * 0.4 + loss * 0.22) { g.globalAlpha = 0.4; g.fillStyle = '#cbd4cb'; g.fillRect(grain * 270, y, 12 + 110 * grain, 1); }
  }
  g.globalAlpha = 1;
}
/** no tape under the head: snow, dim, and never two fields of another brightness */
function snowed(out, n) {
  if (!snow) { snow = canvas(TAPED[0] * 2, TAPED[1] * 2); const g = snow.getContext('2d'), d = g.createImageData(snow.width, snow.height); for (let i = 0; i < d.data.length; i += 4) { const v = SNOW * wrap(Math.sin(i * 12.9898) * 43758.5453); d.data[i] = v; d.data[i + 1] = v; d.data[i + 2] = v * 1.15; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); }
  out.getContext('2d').drawImage(snow, -Math.floor(wrap(Math.sin(n * 78.2) * 911) * TAPED[0]), -Math.floor(wrap(Math.sin(n * 39.4) * 577) * TAPED[1]));
}
/** where the tape has run to now, 0 to 1. It is told some twenty times a second, and goes on between */
const ranTo = n => { const A = root.S88App, t = root.S88.song.tapeTable, long = A.tapeSecs(); return wrap(n.pos + (t.run === 0 || !(Math.abs(n.speed ?? 1) > 1e-3) ? 0 : (t.back ? -1 : 1) * Math.min(0.25, (performance.now() - (n.when || performance.now())) / 1000) / Math.max(0.1, long))); };
/** which place of the tape is under a head, when it has run to `ran` */
const headOn = (ran, head) => wrap(ran - root.S88.song.tapeTable.heads[head - 1].at);
/** the beat that was filmed on the bit of tape at a place of the loop */
const beatOn = place => { const A = root.S88App, t = root.S88.song.tapeTable; return Math.max(0, t.took || 0) + place * A.tapeSecs() * (Number(root.S88.song.bpm) || 120) / 60; };
/** the numbers of the wear, asked for now and then */
const readReel = () => { if (waiting || performance.now() - asked < 160) return; waiting = true; asked = performance.now(); tapeMap(here).then(m => { if (m && !(reel && m.every((v, i) => v === reel[i]))) { reel = m; ++reels; } }).catch(() => {}).finally(() => { waiting = false; }); };
const read = t => ({ shows: Math.round(t.v('SHOWS')), head: Math.round(t.v('HEAD')) });
/** what a television shows now: { canvas, stamp, on }, or null with no picture yet. t: the thing, as a look has it */
function picture(t) {
  const song = root.S88?.song; if (!song || !V() || !root.S88NewSchool) { root.S88Later?.sure?.(); return null; }
  const { shows, head } = read(t), now = root.S88App.tapeNow(), T = song.tapeTable, taped = head > 0 && T && now?.state === 'PLAY', beat = (root.S88.heardSteps?.() || 0) / 4;
  if (!drawn) { sure(); if (!head || taped) return null; } // (snow needs none of it)
  const things=root.S88App.tabletop?.()?.things;
  if(things) for(const [slot,old] of tvs){
    if(!things.some(q=>q.slot===slot && q.kind==='screen')){
      release(old);tvs.delete(slot);
    }
  }
  let one=tvs.get(t.slot);
  if(!one){
    one={canvas:canvas(384,216),src:canvas(384,216),tape:canvas(192,108),stamp:null,on:false,rev:0};
    tvs.set(t.slot,one);
  }
  if(one.song!==song){one.song=song;++one.rev;}
  if (taped) readReel(); const place = taped ? headOn(ranTo(now), head) : 0, n = taped ? frameAt(beatOn(place)) : frameAt(beat), what = [shows, head, taped && reel ? 'tape' : 'none', one.rev].join();
  const stamp = [what, head && !taped ? (t.still ? 0 : Math.floor(performance.now() / 80)) : n, taped ? reels : 0].join(); if (stamp === one.stamp) return one;
  // (no more than 25 a second, but at once when it shows something else, or the song or the tape has gone to another place)
  if (one.stamp && one.what === what && Math.abs(n - one.n) < 4 && performance.now() - (one.when || 0) < 1000 / FPS - 6) return one; one.when = performance.now();
  const pictures=page().S88Pictures;
  const jump=one.what!==what || Math.abs(n-one.n)>1;
  if(jump) pictures?.seek(one.src);
  if(head && !(taped && reel)){
    snowed(one.tape,t.still?0:n+Math.floor(performance.now()/80));
    one.on=false;
  }else{
    if(!filmed(one.src,shows,beatOf(head?n:Math.max(0,n-1)))) return one.on?one:null;
    if(head) worn(one.tape,one.src,place,reel);
    one.on=true;
  }
  if(pictures) pictures.television(song,one.canvas,head?one.tape:one.src,jump);
  else if(!one.stamp) one.canvas.getContext('2d').drawImage(one.tape,0,0,...TV);
  one.stamp = stamp; one.what = what; one.n = n; return one;
}
/** one lap of the tape as a head reads it, as a clip of 64 pictures for the film */
async function clip({ shows, head, name }) {
  await sure(); const T = root.S88.song.tapeTable, bpm = Number(root.S88.song.bpm) || 120, places = Array.from({ length: 64 }, (_, i) => headOn((T.back ? -i : i) / 64, head));
  const map = await tapeMap(here); if (!map) throw Error(root.S88L10n.t('screen-why-no-tape')); const sheet = canvas(1536, 864), g = sheet.getContext('2d'), src = canvas(384,216), out = canvas(192,108);
  try { for (let i = 0; i < 64; i++) { for (let w = 0; !filmed(src, shows, beatOf(frameAt(beatOn(places[i])))); w++) { if (w > 180) throw Error(root.S88L10n.t('screen-why-waits')); await frame(); } worn(out, src, places[i], map); g.drawImage(out, (i % 8) * 192, (i >> 3) * 108); if (i % 4 === 3) await frame(); }
  } finally { page().S88Pictures?.close(src); }
  const c = V().makeObject('CLIP', 0, { name: name || 'Tape', tapePrint: sheet.toDataURL('image/jpeg', 0.82), clipLook: 'RAW', loopBars: Math.round(root.S88App.tapeSecs() * bpm / 240 * 1e6) / 1e6 }); c.start.opacity = c.end.opacity = 100; return c;
}
const frame = () => new Promise(ok => root.requestAnimationFrame(ok));
/** @param {{canvas:HTMLCanvasElement,src?:HTMLCanvasElement|null}} one */
function release(one) {
  page().S88Pictures?.close(one.canvas);
  if(one.src) page().S88Pictures?.close(one.src);
}
function close(){for(const one of tvs.values()) release(one); tvs.clear();}
root.addEventListener?.('pagehide',close);
root.S88VideoTape = { close, picture, clip, /** (the tests) */ filmed, worn, beatOn, sure };
if (root.S88LabStore) { root.S88LabStore.screen('film', film); root.S88LabStore.screen('television', clip); }
})(typeof window !== 'undefined' ? window : globalThis);
