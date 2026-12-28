// Videotape Lab. Both monitors address the same reel, at pos - head.at,
// just as TapeTable::play does. A print is the Studio's 8 by 8 clip format.
// What it is set to is the song's (song.labs.videotape: ui/os/core/lab-videotape.js); the page draws it and runs its commands
// (ui/os/app/lab-videotape.js). print() makes the clip with no page open.
(function (root) {
'use strict';
const wrap = x => x - Math.floor(x);
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
/** the film the pictures come from */
const film = () => { const V = root.S88VideoEngine, song = root.S88.song; return root.S88Video?.project() || V.filmProject(song) || V.composeVideoForSong(song, song.genre, 1); };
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
const frame = () => new Promise(ok => root.requestAnimationFrame(ok));
/** one lap of the tape as a clip of 64 frames */
async function print(st, tape = here) {
  const scenes = film().scenes, d = drawer(scenes, tape), map = await tapeMap(tape), sheet = canvas(1536,864), g = sheet.getContext('2d');
  if (!map) throw Error(S88L10n.t('ui-videotape-cannot-read-the-tape-error'));
  for (let i = 0; i < 64; i++) {
    for (let w = 0; !d.draw(i / 64, st, map); w++) { if (w > 180) throw Error(S88L10n.t('ui-videotape-wait-for-the-source-picture-to-error')); await frame(); }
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
  const input = h('select', { 'aria-label': S88L10n.t('ui-videotape-video-source-spoken'), class: 'p-field', onchange: e => put('scene', e.target) }, scenes.map((s, i) => h('option', { value: i + 1 }, (i + 1) + ' · ' + s.name)));
  const mix = root.S88Plain.range({ label: S88L10n.t('ui-videotape-mix-a-to-b-label'), value: st.mix, def: 50, mid: true, set: v => put('mix', { value: v }) });
  const readouts = ['a','b'].map(k => h('select', { 'aria-label': S88L10n.t('ui-videotape-head-value-spoken', { value: String(k.toUpperCase()) }), class: 'p-field', onchange: e => put(k, e.target) }, [1,2,3,4].map(i => h('option', { value: i }, S88L10n.t('ui-videotape-head-i-label', { i: String(i) })))));
  const show = () => { input.value = Math.min(scenes.length, st.scene); mix.sees(st.mix); readouts[0].value = st.a; readouts[1].value = st.b; };
  show();
  const d = drawer(scenes, tape), outs = d.outs, keepButton = h('button', { type: 'button', class: 'p-btn', onclick: keep }, S88L10n.t('ui-videotape-keep-clip-label'));
  const status = h('output', { 'aria-live':'polite' }, S88L10n.t('ui-videotape-record-a-loop-to-start-reason'));
  const el = h('div', { class:'vt-lab', hidden:!open }, outs.map((c,i) => h('div', { class:'vt-crt' }, c,
    h('div', null, [S88L10n.t('ui-videotape-a-label'),S88L10n.t('ui-videotape-b-label')][i], readouts[i] || mix))),
    h('div', { class:'vt-patch' }, h('b', null, S88L10n.t('ui-videotape-videotape-label')), input, keepButton, status));
  let active = true, pending = false, stamp = -Infinity, last = -Infinity, map = null, busy = false, state = '';
  async function keep() {
    if (busy || !map || !there()) return;
    busy = keepButton.disabled = true; status.textContent = S88L10n.t('ui-videotape-printing-64-frames-textContent');
    try {
      const i = Math.min(scenes.length, st.scene) - 1, C = root.S88C; page.push(st);
      if (C && C.get('videotape.keep')) { if (await C.exec('videotape.keep', {}) === false) throw Error(C.whyNot('videotape.keep')); }
      else root.S88Video.keepClip(i, await print(st, tape));
      status.textContent = S88L10n.t('ui-videotape-kept-in-scene-value-textContent', { value: String((i + 1)) });
    } catch (err) { status.textContent = S88L10n.t('ui-videotape-print-failed-textContent'); say(err.message); }
    finally { busy = keepButton.disabled = false; }
  }
  function tick(t,n) {
    if (el.hidden || busy || t - last < 40) return;
    last = t;
    const ready = !!there() && n.state === 'PLAY';
    if (state !== n.state) {
      state = n.state; map = null; outs.forEach(c => c.getContext('2d').clearRect(0,0,192,108));
      status.textContent = ready ? S88L10n.t('ui-videotape-reading-the-reel-textContent') : S88L10n.t('ui-videotape-record-a-loop-to-start-textContent');
    }
    keepButton.disabled = !ready || !map;
    if (!ready) return;
    if (!pending && t - stamp > 160) {
      pending = true; stamp = t;
      tapeMap(tape).then(data => { if (active && data) { if (!map) status.textContent = S88L10n.t('ui-videotape-live-one-lap-textContent'); map = data; } })
        .catch(() => { status.textContent = S88L10n.t('ui-videotape-cannot-read-tape-textContent'); }).finally(() => { pending = false; });
    }
    if (map) keepButton.disabled = !d.draw(n.pos, st, map);
  }
  return { el, tick, stop() { active = false; page.stop(); } };
}
root.S88VideoTape = { mount, print };
if (root.S88LabStore) { root.S88LabStore.screen('film', film); root.S88LabStore.screen('videotape', print); }
})(typeof window !== 'undefined' ? window : globalThis);
