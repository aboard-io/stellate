// Videotape Lab. Both monitors address the same reel, at pos - head.at,
// just as TapeTable::play does. A print is the Studio's 8 by 8 clip format.
// What it is set to is the song's (song.labs.videotape: ui/os/core/lab-videotape.js); the page draws it and runs its commands
// (ui/os/app/lab-videotape.js). print() makes the clip with no page open.
(function (root) {
'use strict';
const wrap = x => x - Math.floor(x);
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
/** the film the pictures come from */
const film = () => { const V = root.S88VideoEngine, song = root.S88.song; return root.S88Video?.project() || V.filmProject(song) || V.createDefaultProject(); };
/** the tape: the song's here, or, on a page whose Tape Table runs in a window of its own, the one it was given */
const here = { engine: { call: (...a) => root.S88.call(...a) }, table: () => root.S88.song.tapeTable };
const tapeMap = async tape => { const s = await tape.engine.call('tableMap', 2048, 0, 1, 1), data = typeof s === 'string' ? Uint8Array.from(atob(s), c => c.charCodeAt(0)) : []; return data.length === 2048 * 5 ? data : null; };
// Each line samples a patch of moving tape. Damage is fixed in reel
// coordinates, so it comes back on the next lap and follows a moved head.
function drawer(scenes, tape) {
  const V = root.S88VideoEngine, song = root.S88.song, outs = [canvas(192,108), canvas(192,108), canvas(192,108)], src = canvas(V.W,V.H);
  return { outs, draw(pos, st, map) {
    const i = Math.min(scenes.length, st.scene) - 1, sc = scenes[i], offset = scenes.slice(0,i).reduce((n,x) => n + x.bars,0), at = [st.a, st.b].map(k => tape.table().heads[k - 1].at);
    for (let j = 0; j < 2; j++) {
      const phase = wrap(pos - at[j]), bar = phase * sc.bars;
      if (!V.still(src, sc, phase, bar * 240 / song.bpm, root.S88NewSchool.clock(song, offset + bar))) return false;
      const g = outs[j].getContext('2d');
      g.fillStyle = '#090912'; g.fillRect(0,0,192,108);
      for (let y = 0; y < 108; y++) {
        const k = 5 * Math.floor(wrap(phase + y / (108 * 64)) * (map.length / 5));
        const oxide = (map[k] + map[k+1]) / 510, grit = (map[k+2] + map[k+3]) / 510;
        const loss = 1 - oxide * (map[k+4] / 255), grain = wrap(Math.sin(k * 43 + y * 17) * 8741);
        const shift = Math.round((grain - .5) * (loss * 58 + grit * 32));
        g.globalAlpha = Math.max(0, 1 - loss - grit * .65) * (y % 2 ? .85 : 1);
        g.drawImage(src, 0,y*2,384,2, shift,y,192,1);
        if (grain < grit * .4 + loss * .22) {
          g.globalAlpha = .4; g.fillStyle = '#cbd4cb'; g.fillRect(grain * 270,y,12 + 110 * grain,1);
        }
      }
      g.globalAlpha = 1;
    }
    const g = outs[2].getContext('2d');
    g.drawImage(outs[0],0,0); g.globalAlpha = st.mix / 100; g.drawImage(outs[1],0,0); g.globalAlpha = 1;
    return true;
  } };
}
// ---------------------------------------------------------------- the televisions of the room (ui/table/things/screen)
// What one shows is worked out for a frame of the film, of which there are 25 a second from the song's first beat: a television shows
// the frame before (docs/ROOM-PLAN.md, 5 and 6), so asking twice gives the same picture. On the tape is the frame that was being filmed
// when that bit of it went by the record head: the tape began to be recorded at a beat of the song (tapeTable.took), and goes on from
// there. No pictures are kept. The wear is the sound's own: the same numbers of the same place on the reel.
const FPS = 25, TV = [384, 216], TAPED = [192, 108], SNOW = 40;
const V = () => root.S88VideoEngine, tvs = new Map(), rest = {}; let reel = null, asked = 0, waiting = false, snow = null;
const beatOf = n => n / FPS * (Number(root.S88.song.bpm) || 120) / 60, frameAt = beat => Math.floor(beat * 60 / (Number(root.S88.song.bpm) || 120) * FPS + 1e-6);
/** the song's own picture at a beat, on a canvas. false: something in it has not come yet */
function songAt(out, beat) {
  const E = V(), song = root.S88.song, bar = beat / 4; if (rest.of !== song) { rest.of = song; rest.film = film(); }
  const p = rest.film, at = p && E.resolveAtBar(p, bar); if (!at) return false; const g = out.getContext('2d'), put = c => g.drawImage(c, 0, 0, out.width, out.height), sheet = k => (rest[k] && rest[k].width === E.W && rest[k].height === E.H ? rest[k] : (rest[k] = canvas(E.W, E.H)));
  const draw = (c, i, frac) => E.still(c, p.scenes[i], frac, beat * 60 / (Number(song.bpm) || 120), root.S88NewSchool.clock(song, bar)); const b = sheet('b'); if (!draw(b, at.sceneIdx, at.localFrac)) return false;
  if (at.inTrans) { const a = sheet('a'), c = sheet('c'); if (draw(a, at.prevIdx, Math.min(0.9999, at.prevFrac - 1e-4)) && E.change(c, a, b, at.trans, at.transProg) !== false) { put(c); return true; } }
  put(b); return true;
}
/** what is filmed at a beat: 0 the song's own picture, else the camera that stands at place n - 1 of the room (ui/room/optics-film.js), if there is one */
function filmed(out, shows, beat) {
  const F = shows > 0 ? root.S88RoomFilm : null, ref = 'camera:' + (shows - 1), one = F && F.list().some(q => q.ref === ref) ? F.film(ref) : null; if (!one) return songAt(out, beat);
  const s = one.shot(beat, 384, 216); if (!s) return false; out.getContext('2d').drawImage(s.image, 0, 0, out.width, out.height); return true;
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
const ranTo = n => { const A = root.S88App, t = root.S88.song.tapeTable, long = A.tapeSecs(); return wrap(n.pos + (t.run === 0 ? 0 : (t.back ? -1 : 1) * Math.min(0.25, (performance.now() - (n.when || performance.now())) / 1000) / Math.max(0.1, long))); };
/** the beat that was filmed on the bit of tape at a place of the loop */
const beatOn = place => { const A = root.S88App, t = root.S88.song.tapeTable; return Math.max(0, t.took || 0) + place * A.tapeSecs() * (Number(root.S88.song.bpm) || 120) / 60; };
/** the numbers of the wear, asked for now and then */
const readReel = () => { if (waiting || performance.now() - asked < 160) return; waiting = true; asked = performance.now(); tapeMap(here).then(m => { if (m) reel = m; }).catch(() => {}).finally(() => { waiting = false; }); };
const read = t => ({ shows: Math.round(t.v('SHOWS')), head: Math.round(t.v('HEAD')) });
/** what a television shows now: { canvas, stamp, on }, or null with no picture yet. t: the thing, as a look has it */
function picture(t) {
  const song = root.S88?.song; if (!song || !V() || !root.S88NewSchool) { root.S88Later?.sure?.(); return null; }
  const { shows, head } = read(t), now = root.S88App.tapeNow(), T = song.tapeTable, taped = head > 0 && T && now?.state === 'PLAY', beat = (root.S88.heardSteps?.() || 0) / 4;
  let one = tvs.get(t.slot); if (!one || one.head !== head) tvs.set(t.slot, one = { head, canvas: canvas(...(head ? TAPED : TV)), src: head ? canvas(...TV) : null, stamp: null, on: false, rev: 0 }); if (one.song !== song) { one.song = song; ++one.rev; }
  if (taped) readReel(); const n = taped ? Math.floor(performance.now() / 1000 * FPS) : frameAt(beat), stamp = [shows, head, taped && reel ? 'tape' : 'none', t.still && head && !taped ? 0 : head && !taped ? Math.floor(performance.now() / 80) : n, one.rev].join();
  if (stamp === one.stamp) return one; if (performance.now() - (one.when || 0) < 1000 / FPS - 6 && one.stamp) return one; one.when = performance.now();
  if (head && !(taped && reel)) { snowed(one.canvas, t.still ? 0 : n + Math.floor(performance.now() / 80)); one.on = false; }
  else if (head) { const place = wrap(ranTo(now) - T.heads[head - 1].at); if (!filmed(one.src, shows, beatOf(frameAt(beatOn(place))))) return one.on ? one : null; worn(one.canvas, one.src, place, reel); one.on = true; }
  else { if (!filmed(one.canvas, shows, beatOf(Math.max(0, n - 1)))) return one.on ? one : null; one.on = true; }
  one.stamp = stamp; return one;
}
/** one lap of the tape as a head reads it, as a clip of 64 pictures for the film */
async function clip({ shows, head, name }) {
  const map = await tapeMap(here); if (!map) throw Error(root.S88L10n.t('screen-why-no-tape')); const sheet = canvas(1536, 864), g = sheet.getContext('2d'), src = canvas(...TV), out = canvas(...TAPED);
  for (let i = 0; i < 64; i++) { for (let w = 0; !filmed(src, shows, beatOf(frameAt(beatOn(i / 64)))); w++) { if (w > 180) throw Error(root.S88L10n.t('screen-why-waits')); await frame(); } worn(out, src, i / 64, map); g.drawImage(out, (i % 8) * 192, (i >> 3) * 108); if (i % 4 === 3) await frame(); }
  const c = V().makeObject('CLIP', 0, { name: name || 'Tape', tapePrint: sheet.toDataURL('image/jpeg', 0.82), clipLook: 'RAW' }); c.start.opacity = c.end.opacity = 100; void head; return c;
}
const frame = () => new Promise(ok => root.requestAnimationFrame(ok));
/** one lap of the tape as a clip of 64 frames */
async function print(st, tape = here) {
  const scenes = film().scenes, d = drawer(scenes, tape), map = await tapeMap(tape), sheet = canvas(1536,864), g = sheet.getContext('2d');
  if (!map) throw Error('Cannot read the tape');
  for (let i = 0; i < 64; i++) {
    for (let w = 0; !d.draw(i / 64, st, map); w++) { if (w > 180) throw Error('Wait for the source picture to load'); await frame(); }
    g.drawImage(d.outs[2], (i % 8) * 192, (i >> 3) * 108);
    if (i % 4 === 3) await frame();
  }
  const V = root.S88VideoEngine, clip = V.makeObject('CLIP', 0, { name:'TAPE · ' + scenes[Math.min(scenes.length, st.scene) - 1].name.slice(0,20), tapePrint:sheet.toDataURL('image/jpeg',.82), clipLook:'RAW' });
  clip.start.opacity = clip.end.opacity = 100;
  return clip;
}
function mount({ h, engine, table: there, say, open }) {
  const tape = { engine, table: there };
  const scenes = film().scenes, Store = root.S88LabStore, page = Store.page('videotape', { moved: s => { st = s; show(); } });
  let st = page.now(); if (!Store.raw('videotape')) st.scene = Math.min(scenes.length, (root.S88SplHome?.ui.vid_sel_scene || 0) + 1); // (the scene in hand; the song is told when something is chosen)
  const put = (key, el) => { st[key] = +el.value; page.push(st); };
  const input = h('select', { 'aria-label': 'Video source', class: 'p-field', onchange: e => put('scene', e.target) }, scenes.map((s, i) => h('option', { value: i + 1 }, (i + 1) + ' · ' + s.name)));
  const mix = root.S88Plain.range({ label: 'Mix A to B', value: st.mix, def: 50, mid: true, set: v => put('mix', { value: v }) });
  const readouts = ['a','b'].map(k => h('select', { 'aria-label': 'Head ' + k.toUpperCase(), class: 'p-field', onchange: e => put(k, e.target) }, [1,2,3,4].map(i => h('option', { value: i }, 'Head ' + i))));
  const show = () => { input.value = Math.min(scenes.length, st.scene); mix.sees(st.mix); readouts[0].value = st.a; readouts[1].value = st.b; };
  show();
  const d = drawer(scenes, tape), outs = d.outs, keepButton = h('button', { type: 'button', class: 'p-btn', onclick: keep }, 'Keep clip');
  const status = h('output', { 'aria-live':'polite' }, 'Record a loop to start');
  const el = h('div', { class:'vt-lab', hidden:!open }, outs.map((c,i) => h('div', { class:'vt-crt' }, c,
    h('div', null, ['A','B'][i], readouts[i] || mix))),
    h('div', { class:'vt-patch' }, h('b', null, 'Videotape'), input, keepButton, status));
  let active = true, pending = false, stamp = -Infinity, last = -Infinity, map = null, busy = false, state = '';
  async function keep() {
    if (busy || !map || !there()) return;
    busy = keepButton.disabled = true; status.textContent = 'Printing 64 frames';
    try {
      const i = Math.min(scenes.length, st.scene) - 1, C = root.S88C; page.push(st);
      if (C && C.get('videotape.keep')) { if (await C.exec('videotape.keep', {}) === false) throw Error(C.whyNot('videotape.keep')); }
      else root.S88Video.keepClip(i, await print(st, tape));
      status.textContent = 'Kept in scene ' + (i + 1);
    } catch (err) { status.textContent = 'Print failed'; say(err.message); }
    finally { busy = keepButton.disabled = false; }
  }
  function tick(t,n) {
    if (el.hidden || busy || t - last < 40) return;
    last = t;
    const ready = !!there() && n.state === 'PLAY';
    if (state !== n.state) {
      state = n.state; map = null; outs.forEach(c => c.getContext('2d').clearRect(0,0,192,108));
      status.textContent = ready ? 'Reading the reel' : 'Record a loop to start';
    }
    keepButton.disabled = !ready || !map;
    if (!ready) return;
    if (!pending && t - stamp > 160) {
      pending = true; stamp = t;
      tapeMap(tape).then(data => { if (active && data) { if (!map) status.textContent = 'Live · one lap'; map = data; } })
        .catch(() => { status.textContent = 'Cannot read tape'; }).finally(() => { pending = false; });
    }
    if (map) keepButton.disabled = !d.draw(n.pos, st, map);
  }
  return { el, tick, stop() { active = false; page.stop(); } };
}
root.S88VideoTape = { mount, print, picture, clip, /** (the tests) */ filmed, worn, beatOn };
if (root.S88LabStore) { root.S88LabStore.screen('film', film); root.S88LabStore.screen('videotape', print); root.S88LabStore.screen('television', clip); }
})(typeof window !== 'undefined' ? window : globalThis);
