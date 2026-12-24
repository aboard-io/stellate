// Videotape Lab. Both monitors address the same reel, at pos - head.at,
// just as TapeTable::play does. A print is the Studio's 8 by 8 clip format.
(function (root) {
'use strict';
const wrap = x => x - Math.floor(x);
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
function mount({ h, engine, table, say, open }) {
  const V = root.S88VideoEngine, song = () => root.S88.song;
  const project = root.S88Video?.project() || V.filmProject(song()) || V.composeVideoForSong(song(), song().genre, 1);
  const scenes = project.scenes, first = Math.min(scenes.length - 1, root.S88SplHome?.ui.vid_sel_scene || 0);
  const input = h('select', { 'aria-label': 'Video source' }, scenes.map((s, i) => h('option', { value: i, selected: i === first }, (i + 1) + ' · ' + s.name)));
  const mix = h('input', { type: 'range', min: 0, max: 100, value: 35, 'aria-label': 'Mix A to B' });
  const readouts = ['A','B'].map((letter, j) => h('select', { 'aria-label': 'Head ' + letter }, [0,1,2,3].map(i => h('option', { value: i, selected: i === j }, 'Head ' + (i + 1)))));
  const outs = [canvas(192,108), canvas(192,108), canvas(192,108)], src = canvas(V.W,V.H);
  const print = h('button', { type: 'button', onclick: keep }, 'Keep clip');
  const status = h('output', { 'aria-live':'polite' }, 'Record a loop to start');
  const el = h('div', { class:'vt-lab', hidden:!open }, outs.map((c,i) => h('div', { class:'vt-crt' }, c,
    h('div', null, ['A','B','MIX'][i], readouts[i] || mix))),
    h('div', { class:'vt-patch' }, h('b', null, 'VIDEOTAPE LAB'), input, print, status));
  let active = true, pending = false, stamp = -Infinity, last = -Infinity, map = null, busy = false, state = '';
  function settings() {
    const i = +input.value, sc = scenes[i];
    return { i, sc, offset: scenes.slice(0,i).reduce((n,x) => n + x.bars,0), map,
      at: readouts.map(q => table().heads[+q.value].at), blend: +mix.value / 100 };
  }
  // Each line samples a patch of moving tape. Damage is fixed in reel
  // coordinates, so it comes back on the next lap and follows a moved head.
  function draw(pos, cfg) {
    const { sc, offset, at, blend, map } = cfg;
    for (let j = 0; j < 2; j++) {
      const phase = wrap(pos - at[j]), bar = phase * sc.bars;
      if (!V.still(src, sc, phase, bar * 240 / song().bpm, root.S88NewSchool.clock(song(), offset + bar))) return false;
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
    g.drawImage(outs[0],0,0); g.globalAlpha = blend; g.drawImage(outs[1],0,0); g.globalAlpha = 1;
    return true;
  }
  async function keep() {
    if (busy || !map || !table()) return;
    busy = print.disabled = true;
    const cfg = settings(), sheet = canvas(1536,864), g = sheet.getContext('2d');
    try {
      for (let i = 0; i < 64; i++) {
        if (!active) return;
        if (!draw(i / 64, cfg)) throw Error('Wait for the source picture to load');
        g.drawImage(outs[2], (i % 8) * 192, (i >> 3) * 108);
        if (i % 4 === 3) { status.textContent = 'Printing ' + (i + 1) + ' / 64'; await new Promise(ok => requestAnimationFrame(ok)); }
      }
      if (!active) return;
      const clip = V.makeObject('CLIP', 0, { name:'TAPE · ' + cfg.sc.name.slice(0,20), tapePrint:sheet.toDataURL('image/jpeg',.82), clipLook:'RAW' });
      clip.start.opacity = clip.end.opacity = 100;
      if (root.S88Video) root.S88Video.keepClip(cfg.i, clip);
      else {
        const s = song(), sec = s.sections[cfg.i], linked = s.film?.linked && sec;
        const path = !linked ? ['film'] : sec.picture ? ['sections',cfg.i,'picture'] : ['scenes',s.scenes.findIndex(x => x.id === sec.scene),'picture'];
        const next = JSON.parse(JSON.stringify(project)); next.scenes[cfg.i].objects.push(clip);
        root.S88Doc.dispatch([root.S88Ops.set(path, linked ? next.scenes[cfg.i] : next)], { label:'KEEP VIDEO CLIP' });
      }
      status.textContent = 'Kept in scene ' + (cfg.i + 1);
    } catch (err) { status.textContent = 'Print failed'; say(err.message); }
    finally { busy = print.disabled = false; }
  }
  function tick(t,n) {
    if (el.hidden || busy || t - last < 40) return;
    last = t;
    const ready = !!table() && n.state === 'PLAY';
    if (state !== n.state) {
      state = n.state; map = null; outs.forEach(c => c.getContext('2d').clearRect(0,0,192,108));
      status.textContent = ready ? 'Reading the reel' : 'Record a loop to start';
    }
    print.disabled = !ready || !map;
    if (!ready) return;
    if (!pending && t - stamp > 160) {
      pending = true; stamp = t;
      Promise.resolve(engine.call('tableMap',2048,0,1,1)).then(s => {
        if (active && typeof s === 'string') {
          const data = Uint8Array.from(atob(s), c => c.charCodeAt(0));
          if (data.length === 2048 * 5) { if (!map) status.textContent = 'Live · one lap'; map = data; }
        }
      }).catch(() => { status.textContent = 'Cannot read tape'; }).finally(() => { pending = false; });
    }
    if (map) print.disabled = !draw(n.pos,settings());
  }
  return { el, tick, stop() { active = false; } };
}
root.S88VideoTape = { mount };
})(typeof window !== 'undefined' ? window : globalThis);
