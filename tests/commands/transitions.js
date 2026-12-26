// The transition track (2026-12-12): a section's TRANSITION picked on ARRANGE's TRANSITIONS row, kept in the song, and
// played by the engine over the section's last bars as the song plays.
'use strict';
const fs = require('fs'), path = require('path');
module.exports = (H, assert) => {
  const T = {}, M = H.M, V = H.V, C = window.S88C;
  const root = path.join(__dirname, '..', '..', 'ui'), S88Engine = require(path.join(root, 's88engine.js')), sr = 48000;
  const render = async (/** @type {Song} */ song, preview = null, replay = false) => { const m = await S88Engine({ wasmBinary: fs.readFileSync(path.join(root, 's88engine.wasm')), print() {}, printErr() {} });
    const str = (/** @type {string} */ x) => { const n = m.lengthBytesUTF8(x) + 1, q = m._malloc(n); m.stringToUTF8(x, q, n); return q; };
    const call = (/** @type {string} */ cmd, /** @type {unknown[]} */ ...a) => { const x = str(cmd), y = str(JSON.stringify(a)); m._s88_call(x, y); m._free(x); m._free(y); };
    m._s88_init(sr, 128); call('setSong', JSON.stringify(song)); call('transport', { mode: 'SONG' });
    if (preview) call('locate',{bar:0,preview});
    call('play');
    const bar = 60 / song.bpm * 4, n = Math.ceil((song.sections[0].bars + 1) * bar * sr / 128), out = new Float32Array(n * 128);
    for (let b = 0; b < n; ++b) {
      if (replay && b === 200) call('locate',{bar:0});
      m._s88_process(128); out.set(m.HEAPF32.subarray(m._s88_out_left() >> 2, (m._s88_out_left() >> 2) + 128), b * 128); } return out; };
  T['transitions: edit the SPL score on the selected section, undo and reload it into the chip'] = async () => {
    const start = V.clone(M.song), at = H.U.arrange.at, script = {...H.U.spl}, tool = H.U.design.tool, A = window.S88App;
    const play = src => window.S88Spl.run(src, A.splHost);
    const source = name => window.S88Spl.transitionScript(JSON.parse(fs.readFileSync(path.join(root,'transitions',name+'.json'),'utf8')));
    try {
      H.page('arrange'); H.U.arrange.at = 0;
      for (const name of A.splFiles.transitions) {
        const r = await play(source(name));
        assert(r.ok, name + ': '+r.error);
        const tr = M.song.sections[0].transition;
        assert.strictEqual(tr.mode,'SPL');
        assert.strictEqual(tr.title,name.replace(/-/g,' ').toUpperCase());
        assert.deepStrictEqual(window.S88Schema.validate(M.song),[]);
      }
      const src = source('breath').replace('"BREATH"','"CUT"').replace('"PICKUP"','"REST"');
      const last = V.clone(M.song.sections[0].transition);
      assert((await play(src)).ok);
      const saved = JSON.parse(JSON.stringify(M.song));
      V.undo(); assert.deepStrictEqual(M.song.sections[0].transition,last);
      V.redo(); assert.strictEqual(M.song.sections[0].transition.title,'CUT');
      for (const bad of ['NOPE','AUTO','SPLICER']) assert(!(await play(src.replace('"DRY"','"'+bad+'"'))).ok);
      assert(!(await play(src.replace('parts: 2','parts: 0'))).ok);
      assert.deepStrictEqual(M.song.sections[0].transition,saved.sections[0].transition);
      const opened = await A.splOpen('transitions/current');
      assert(opened.ok && opened.src.includes('"CUT"'));
      assert((await play(opened.src)).ok);
      assert.deepStrictEqual(M.song.sections[0].transition,saved.sections[0].transition);
      saved.sections[0].bars = 2; saved.sections[0].repeat = 1; saved.bpm = 120;
      saved.mix = {...M.MIX_DEFAULTS(), comp:0, tape:0, monoBass:0, limiter:0, dither:0};
      const out = await render(saved);
      assert(out.subarray(2.1*sr,2.9*sr).some(x=>Math.abs(x)>0.001),'first half heard');
      assert(out.subarray(3.05*sr,3.95*sr).every(x=>Math.abs(x)<0.0001),'the edited last half is silent');
      C.exec('section.transition',{k:0,mode:'BUILD'});
      assert(!M.song.sections[0].transition.steps && !M.song.sections[0].transition.title);
    } finally { V.setSong(start); Object.assign(H.U.spl,script); H.U.design.tool = tool; H.U.arrange.at = at; H.frames(1); }
  };
  T['transitions: preview overrides the song once and a second seek in the same section restores the saved move'] = async () => {
    const song = V.clone(M.song);
    song.sections[0].bars = 2; song.sections[0].repeat = 1; song.bpm = 120;
    song.mix = {...M.MIX_DEFAULTS(), comp:0, tape:0, monoBass:0, limiter:0, dither:0};
    const rest = [{op:'REST',parts:1}], dry = [{op:'DRY',parts:1}];
    song.sections[0].transition = {mode:'SPL',title:'LEAVE SPACE',steps:rest,length:'1 BAR',mix:100,seed:1};
    const quiet = (audio,t) => audio.subarray(t*sr+4000,(t+1)*sr).every(x=>Math.abs(x)<1e-6);
    assert(quiet(await render(song),2),'rest in song');
    assert(!quiet(await render(song,dry),2),'draft replaces rest');
    assert(quiet(await render(song,dry,true),4),'normal seek replaces queued draft');
    delete song.sections[0].transition;
    assert(quiet(await render(song,rest),2),'one-shot on an empty section');
    assert(!quiet(await render(song,[{op:'REST',parts:0}]),2),'invalid preview rejected');
  };
  T['transitions: Dropify leaves one beat clear before a two-bar transition ends'] = async () => {
    const song = V.clone(M.song);
    song.bpm = 120;
    song.mix = {...M.MIX_DEFAULTS(), comp:0, tape:0, monoBass:0, limiter:0, dither:0};
    Object.assign(song.sections[0], {bars:2, repeat:1, transition:{mode:'DROPIFY',length:'2 BARS',mix:100}});
    const audio = await render(song);
    const heard = (a,b) => audio.subarray(a*sr,b*sr).some(x=>Math.abs(x)>0.0001);
    assert(heard(0.1,2),'opening');
    assert(heard(2.3,3.4),'filtered roll');
    assert(!heard(3.55,3.98),'gap');
    assert(heard(4.05,4.5),'next section');
  };
  // SUGGEST TRANSITIONS keeps off sung words: a BUILD plays the last beat again, and an ECHO OUT cuts.
  /** a VERSE of four bars, a CHORUS and a VERSE again; the singer's last word in each ends where it is told, in sixteenths
   * @param {{ ends?: number, first?: number, w?: string, engine?: number }} [o] */
  const suggested = ({ ends = 64, first = 8, w = 'home', engine = 6 } = {}) => {
    const s = M.initSong(), sung = () => ({ name: 'A', len: 64, notes: [{ s: first, n: 64, l: 4, v: 100, w }, { s: ends - 8, n: 64, l: 8, v: 100, w }] });
    s.tracks = [M.newTrack(0, { name: 'VOICE', mode: 1, patch: M.patch({ ops: [{ type: 'VOICE', engine }, { type: 'OFF' }, { type: 'OFF' }, { type: 'OFF' }] }) })];
    s.tracks[0].patterns = [sung(), sung()];
    s.scenes = ['VERSE', 'CHORUS'].map((name, i) => ({ id: 's' + i, name, color: 'SKY', pats: [i] }));
    s.sections = ['s0', 's1', 's0'].map(scene => ({ scene, bars: 4 }));
    C.exec('song.load', { song: s, fresh: true });
    C.exec('section.autoTx');
    return M.song.sections.map(x => x.transition ? x.transition.mode + ' ' + x.transition.length : '');
  };
  T['transitions: over words that last to the end, there are none'] = () => {
    for (const engine of [5, 6]) assert.deepEqual(suggested({ engine }), ['', '', ''], 'whoever sings');
  };
  T['transitions: after the last word, and shorter if they must be'] = () => {
    assert.deepEqual(suggested({ ends: 40 }), ['BUILD 1 BAR', 'ECHO OUT 1/2 BAR', 'SLOWDOWN 1 BAR'], 'a bar and a half is free');
    assert.deepEqual(suggested({ ends: 53 }), ['BUILD 1/4 BAR', 'ECHO OUT 1/4 BAR', 'SLOWDOWN 1/2 BAR'], 'the beat that a BUILD repeats has no word');
    assert.deepEqual(suggested({ ends: 58 }), ['FILTER DROP 1/4 BAR', 'FILTER DROP 1/4 BAR', 'SLOWDOWN 1/4 BAR'], 'and with a beat left, one that repeats nothing');
  };
  T['transitions: a word on the next downbeat keeps its consonant'] = () => {
    assert.deepEqual(suggested({ ends: 40, first: 0 }), ['FILTER DROP 1 BAR', 'FILTER DROP 1/2 BAR', 'SLOWDOWN 1 BAR']);
  };
  T['transitions: a voice without words is as any other sound'] = () => {
    assert.deepEqual(suggested({ w: '' }), ['BUILD 1 BAR', 'ECHO OUT 1/2 BAR', 'SLOWDOWN 2 BARS']);
  };
  return T;
};
