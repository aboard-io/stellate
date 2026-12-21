// VID, the VSE-88's page (docs/STELLATE88.md 43): the tab, the picture from the chip's own wasm module (ui/vse88.js),
// the four strips and a channel's card; the song's video made on the first edit, valid, one undo step; a track sent to
// a channel (one track a channel); the notes of the track followed from the status into the chip (its pitch, its
// envelope); the budget's meter at four PLASMAs; a song with video through a save and a load.
'use strict';
const fs = require('fs'), path = require('path');
module.exports = (H, assert) => {
  const { M, V, U } = H, C = window.S88C, S = window.S88Schema;
  const T = {};
  const UI = path.join(__dirname, '..', '..', 'ui');

  T['vid: Arrange draws no copy of the picture (VID is its home)'] = async () => {
    const vid=V.vid, saved=V.clone(M.song), canvas=vid.canvas, image=H.G.imageSoft;
    try {
      await C.exec('song.init',{}, {confirmed:true});
      assert(!vid.inUse(M.song));
      vid.useFactory(require(path.join(UI,'vse88.js')));
      vid.wasmBinary=fs.readFileSync(path.join(UI,'vse88.wasm'));
      await vid.load();
      const frame={}, calls=[];
      vid.canvas=()=>frame;
      H.G.imageSoft=(source,...args)=>{if (source===frame) calls.push(args); else image(source,...args);};
      H.page('arrange'); H.frames(2);
      assert(!H.hit('mon.video') && !calls.length);
      assert(!H.texts.some(t=>t.s==='OPEN VIDEO'));
      assert(!vid.inUse(M.song));
    } finally { vid.canvas=canvas; H.G.imageSoft=image; V.setSong(saved); }
  };

  T['vid: picture controls explain hidden layers and restore them without changing faders'] = async () => {
    const vid=V.vid, saved=V.clone(M.song), ui={...vid.ui()};
    try {
      await C.exec('song.init',{}, {confirmed:true});
      vid.useFactory(require(path.join(UI,'vse88.js'))); vid.wasmBinary=fs.readFileSync(path.join(UI,'vse88.wasm'));
      await vid.load();
      C.exec('vid.view',{value:0}); C.exec('vid.gen',{ch:0,value:vid.GENS.indexOf('PLASMA')}); C.exec('vid.speed',{ch:0,value:0}); H.page('vid');
      for (const [id,icon] of Object.entries({
        mute:'vidHide',solo:'vidSolo',cart:'vidType',clipTest:'vidTest',boxSkip:'vidSkip',
        previewMix:'vidInMix',join:'vidSplice',mangle:'vidMangle',independent:'vidIndependent',saveVariation:'vidVariation',findClip:'vidFindClip',capture:'vidCapture',place:'vidPlace'
      })) {
        assert.strictEqual(C.iconOf('vid.'+id,{}),icon);
        for (const size of [12,24]) assert(H.G.iconSizes(icon).includes(size),icon+' at '+size);
      }
      const cost=()=>{vid.step(2);return vid.meter().next;};
      const both=cost();
      H.clickId('vid.solo1'); H.frames(2);
      const solo=cost(); assert(solo<both);
      assert(H.texts.some(t=>t.s==='HIDDEN BY SOLO'));
      assert.strictEqual(vid.layerBlock(M.song,0).cmd,'vid.solo');
      H.clickId('vid.mute0'); H.frames(2);
      assert(H.texts.some(t=>t.s==='MUTED'));
      assert.strictEqual(cost(),solo); assert(C.tipOf('vid.mute',{ch:0}).includes('Unmute'));
      H.clickId('vid.source0'); H.frames(2);
      assert.strictEqual(H.hit('vid.restore').cmd,'vid.mute');
      H.clickId('vid.restore'); H.frames(2);
      assert.strictEqual(H.hit('vid.restore').cmd,'vid.solo');
      H.clickId('vid.restore'); H.frames(2);
      assert(!H.hit('vid.restore')); assert.strictEqual(cost(),both);
      assert(vid.chan(M.song,1).solo && vid.chan(M.song,0).solo);
      assert.strictEqual(vid.chan(M.song,0).fader,255);
      V.undo(); H.frames(2); assert.strictEqual(cost(),solo);
      V.undo(); H.frames(2); assert(vid.chan(M.song,0).mute);
    } finally { window.S88Doc.load(saved); Object.assign(vid.ui(),ui); H.frames(1); }
  };
  T['vid: the VSE-88 page: the chip in its own module, the strips and the card, the song\'s video made on the first edit, a track\'s notes playing a channel'] = async () => {
    const start = V.clone(M.song), vid = V.vid;
    assert(V.page('vid') && V.pages.find(p => p.key === 'vid' && !p.parent), 'a VID tab');
    vid.useFactory(require(path.join(UI, 'vse88.js'))); vid.wasmBinary = fs.readFileSync(path.join(UI, 'vse88.wasm'));
    C.exec('vid.view', { value: 0 }); H.page('vid'); await vid.load(); await H.tick(3); H.page('vid'); // (the picture's view: a test before may have left PAINT up)
    assert(vid.ready(), 'the chip loaded: ' + vid.state + ' ' + vid.why);
    for (const id of ['vid.pic', 'vid.meter', 'vid.full', 'vid.gen0', 'vid.mute2', 'vid.solo1', 'vid.fader0', 'vid.from3', 'vid.seed0', 'vid.move0', 'vid.env0'])
      assert(H.hit(id), 'on the page: ' + id);
    assert(H.texts.some(x => x.s === 'LAYER 1 · WORDS'), 'the card of layer 1: WORDS, the top (43.2)');
    // a new song has no video; the picture is a PLASMA at full all the same, under channel 1's WORDS (the defaults)
    assert.strictEqual(M.song.video, undefined, 'no video until it is edited');
    vid.step(1); const c0 = vid.checksum(); assert(c0 !== 0, 'the picture drawn');
    // the first edit makes the song's video, whole and valid, in one undo step
    C.exec('vid.gen', { ch: 1, value: 2 });
    assert(M.song.video && M.song.video.channels.length === 4 && M.song.video.channels[1].gen === 'CYCLE', 'video made, channel 2 a CYCLE');
    assert.deepStrictEqual(S.validate(M.song), [], 'valid');
    V.undo(); assert.strictEqual(M.song.video, undefined, 'one undo takes it away');
    V.redo(); assert.strictEqual(M.song.video.channels[1].gen, 'CYCLE', 'redo');
    C.exec('vid.fader', { ch: 1, value: 200 }); C.exec('vid.blend', { ch: 1, value: 2 });
    vid.step(1); assert.notStrictEqual(vid.checksum(), c0, 'the CYCLE in the PLASMA\'s place');
    C.exec('vid.sel', { ch: 2 }); H.page('vid'); assert(H.texts.some(x => x.s === 'LAYER 3 · CYCLE'), 'the card follows the strip picked');
    C.exec('vid.env', { ch: 2 }); assert.strictEqual(M.song.video.channels[2].env.on, 1, 'the envelope on');
    C.exec('vid.a', { ch: 2, value: 4 }); assert.strictEqual(M.song.video.channels[2].env.a, 4, 'its attack');
    // a track sent to a channel; another sent there lets the first go
    C.exec('vid.from', { ch: 0, value: 1 }); assert.strictEqual(M.song.tracks[0].vid, 1, 'track 1 plays channel 1');
    if (M.song.tracks.length > 1) { C.exec('vid.from', { ch: 0, value: 2 }); assert.strictEqual(M.song.tracks[0].vid, 0, 'let go'); assert.strictEqual(M.song.tracks[1].vid, 1, 'track 2 plays it'); C.exec('vid.from', { ch: 0, value: 1 }); }
    assert.deepStrictEqual(S.validate(M.song), [], 'still valid');
    // the notes followed: the status says track 1 plays its pattern at step k; the chip gets the notes that start there
    C.exec('vid.env', { ch: 0 }); C.exec('vid.a', { ch: 0, value: 0 }); C.exec('vid.s', { ch: 0, value: 255 });
    const tr = M.song.tracks[0], p = tr.cur | 0, notes = (window.S88L.localBake(M.song, 0, p) || []).filter(n => n.n >= 0);
    assert(notes.length, 'the first track has notes');
    const st = s => ({ transport: { playing: true }, cur: M.song.tracks.map(t => t.cur | 0), playStep: M.song.tracks.map(() => s), playPass: M.song.tracks.map(() => 0) });
    const later = notes.filter(n => n.s > 0); assert(later.length, 'a note after the first step');
    const first = later.reduce((a, n) => (n.s < a.s ? n : a), later[0]); // (a note at step 0 sounds as the follower starts)
    M.status = st(first.s - 1); vid.step(1); await H.tick(4); // (the render arrives)
    M.status = st(first.s - 1); vid.step(1);
    const sent = vid.notesSent;
    M.status = st(first.s); vid.step(1);
    assert(vid.notesSent > sent, 'a note sent at its step');
    const atFirst = notes.filter(n => n.s === first.s).map(n => n.n);
    assert(atFirst.includes(vid.note(0)), 'the channel takes its pitch: ' + vid.note(0) + ' of ' + atFirst);
    assert(vid.opacity(0) > 0, 'its envelope open');
    M.status = { transport: { playing: false } }; vid.step(1); vid.step(13); // (its release: 12 frames)
    assert.strictEqual(vid.opacity(0), 0, 'stopped: released');
    // the budget: four PLASMAs, three multiplied: 10 fps, said by the meter
    for (const k of [0, 1, 2, 3]) { C.exec('vid.gen', { ch: k, value: 1 }); C.exec('vid.fader', { ch: k, value: 255 }); C.exec('vid.blend', { ch: k, value: k ? 1 : 0 }); }
    C.exec('vid.env', { ch: 0 }); C.exec('vid.env', { ch: 2 });
    vid.step(1); const m = vid.meter();
    assert.strictEqual(m.rate, 10, 'the meter: 10 fps at ' + m.next + ' of ' + m.budget);
    H.page('vid'); assert(H.texts.some(x => /10 FPS/.test(x.s)), 'it says so');
    C.exec('vid.fps', { value: 1 }); vid.step(1); assert.strictEqual(vid.meter().budget, 614400, '25 fps: a bigger frame');
    // through a save and a load: the video and the sends kept
    const saved = JSON.stringify(M.song);
    V.setSong(saved, 'VID'); H.frames(2);
    assert.strictEqual(M.song.video.fps, 25, 'the frame rate kept'); assert.strictEqual(M.song.tracks[0].vid, 1, 'the send kept');
    assert.deepStrictEqual(M.song.video, JSON.parse(saved).video, 'the video as saved');
    V.setSong(JSON.stringify(start), 'BACK'); H.frames(2); H.page('notes');
  };

  T['vid: the second pass (43.8): the views, the sources\' own controls, the master, cues, clips, karaoke, the followers, the chip running on any page'] = async () => {
    const start = V.clone(M.song), vid = V.vid, O = window.S88Ops;
    vid.useFactory(require(path.join(UI, 'vse88.js'))); vid.wasmBinary = fs.readFileSync(path.join(UI, 'vse88.wasm'));
    H.page('vid'); await vid.load(); await H.tick(2);
    // ---- the views: each one's controls on the page
    const view = (k, ids) => { C.exec('vid.view', { value: k }); H.page('vid'); for (const id of ids) assert(H.hit(id), vid.VIEWS[k] + ': ' + id); };
    C.exec('vid.sel', { ch: 0 }); view(0, ['vid.view.0', 'vid.gen0', 'vid.trig0.0', 'vid.level0']);
    window.S88State.U.more['vid.setup'] = 1; view(1, ['vid.fps.0', 'vid.screen', 'vid.aa']); delete window.S88State.U.more['vid.setup']; // (the fold: what is set once a song)
    view(1, ['vid.trails', 'vid.echo', 'vid.echoMix', 'vid.pulse', 'vid.depth', 'vid.scan', 'vid.cartSlot', 'vid.cart', 'vid.kara', 'vid.karaFrom']);
    view(5, ['vid.blocksAir', 'vid.box0', 'vid.boxMusic', 'vid.boxLen', 'vid.boxWipe']); // (LENGTH, drawn whatever the box picked is timed by: its SECONDS, BARS or ITS MUSIC'S OWN beside it)
    window.S88State.U.more['vid.source'] = 1; view(6, ['vid.blends', 'vid.as']); delete window.S88State.U.more['vid.source']; // (the fold: the blend, the envelope's numbers)
    view(6, ['vid.srcGen', 'vid.srcCh0', 'vid.random', 'vid.seeds', 'vid.moves']); // (its place, size and turn: MOVE, to MOTION's CHANNEL)
    view(2, ['vid.clipAdd']); // (one ADD for the first empty slot, not a row a slot)
    view(3, ['vid.cueAdd']);
    // ---- a source's own controls: WORDS its text, CLIP its slot and loop
    C.exec('vid.view', { value: 0 }); C.exec('vid.sel', { ch: 1 }); C.exec('vid.gen', { ch: 1, value: vid.GENS.indexOf('WORDS') });
    H.page('vid'); assert(H.hit('vid.text1'), 'WORDS: its text');
    C.exec('vid.text', { ch: 1, value: 'river' }); assert.strictEqual(M.song.video.channels[1].text, 'river', 'its case kept (the type ROM has both)');
    C.exec('vid.fader', { ch: 1, value: 255 }); vid.step(1); const withWords = vid.checksum();
    C.exec('vid.text', { ch: 1, value: '' }); vid.step(1); assert.notStrictEqual(vid.checksum(), withWords, 'the words drawn');
    C.exec('vid.gen', { ch: 1, value: vid.GENS.indexOf('CLIP') }); H.page('vid');
    for (const id of ['vid.clip1', 'vid.clipFill1']) assert(H.hit(id), 'CLIP on an empty slot: ' + id); // (its slot, and the way to fill it)
    assert(!H.hit('vid.loopA1'), 'no loop to set on an empty slot');
    C.exec('vid.clipTest', { slot: M.song.video.channels[1].clip | 0 }); H.page('vid');
    for (const id of ['vid.clip1', 'vid.loopA1', 'vid.loopB1', 'vid.ping1']) assert(H.hit(id), 'CLIP: ' + id);
    V.undo(); H.page('vid');
    assert.deepStrictEqual(S.validate(M.song), [], 'valid');
    // ---- a clip: two frames in, quantised, coded, played back
    const N = 320 * 200, red = new Uint8ClampedArray(N * 4), blue = new Uint8ClampedArray(N * 4);
    for (let i = 0; i < N; ++i) { red[i * 4] = 255; red[i * 4 + 3] = 255; blue[i * 4 + 2] = 250; blue[i * 4 + 3] = 255; }
    const clip = vid.putClip(2, 'test.png', [red, blue]);
    assert(clip && M.song.video.clips[2] && M.song.video.clips[2].n === 2 && M.song.video.clips[2].name === 'TEST.PNG', 'clip 3 in the song');
    assert.deepStrictEqual(S.validate(M.song), [], 'valid with a clip');
    const back = vid.clipFrames(M.song.video.clips[2]);
    assert(back.length === 2 && back[0].every(v => v === back[0][0]) && M.song.video.clips[2].pal[back[0][0]] === 0xF00 && M.song.video.clips[2].pal[back[1][0]] === 0x00F, 'the frames back: red, then blue');
    assert(M.song.video.clips[2].data.length < 2000, 'run-length coded: ' + M.song.video.clips[2].data.length);
    for (const k of [0, 2, 3]) C.exec('vid.fader', { ch: k, value: 0 });
    C.exec('vid.clip', { ch: 1, value: 2 }); C.exec('vid.blend', { ch: 1, value: 0 });
    vid.step(1); let px = vid.rgba(); const first = px[0] > 200 ? 'R' : px[2] > 200 ? 'B' : '?';
    vid.step(1); px = vid.rgba(); const second = px[0] > 200 ? 'R' : px[2] > 200 ? 'B' : '?';
    assert(first !== second && /^[RB]$/.test(first + '') && /^[RB]$/.test(second), 'the clip plays its frames: ' + first + second);
    H.page('vid'); C.exec('vid.view', { value: 2 }); H.page('vid'); assert(H.hit('vid.clipDel2'), 'a full slot can be emptied');
    assert(H.texts.some(x => /CLIP MEMORY 125 OF 4096 KB/.test(x.s)), 'the clip memory counted');
    C.exec('vid.clipDel', { slot: 2 }); assert(!M.song.video.clips.length, 'emptied');
    V.undo(); assert(M.song.video.clips[2], 'undo brings it back');
    // ---- the library (43.16): a film's note kept on the machine; into a slot with its note, URL and info; what fits
    const lib = JSON.parse(fs.readFileSync(path.join(UI, 'clips', 'index.json'), 'utf8'));
    assert(lib.length >= 12 && lib.every(f => (f.source === 'STELLATE 88' ? /^S88-/.test(f.item) : /^https:\/\/archive\.org\/details\//.test(f.url)) && f.item && f.title && f.year && f.licence && f.note && fs.existsSync(path.join(UI, 'clips', f.file))), 'the library: every film with its page, title, year, licence, a note and its file');
    assert(lib.filter(f => f.source === 'STELLATE 88').length === 9 && lib[0].id === 'f-clock', 'our own clips at its head');
    vid.setLibrary(lib); C.exec('vid.view', { value: 7 }); window.S88State.U.more['vid.library'] = 1; H.page('vid');
    for (const id of ['vid.libPick0', 'vid.libPick' + (lib.length - 1), 'vid.libName', 'vid.libNote', 'vid.libTitle', 'vid.libYear', 'vid.libCat', 'vid.libLicence', 'vid.libSlot', 'vid.libPut']) assert(H.hit(id), 'LIBRARY: ' + id);
    delete window.S88State.U.more['vid.library'];
    { // a click on a film picks it, and the film goes to the first empty slot unless one was chosen by hand
      H.page('vid'); H.clickId('vid.libPick2'); assert.strictEqual(vid.ui().lib, 2, 'a click on a film picks it');
      H.clickId('vid.libPick0'); assert.strictEqual(vid.ui().lib, 0, 'and another');
      const used = M.song.video.clips.map((q, k) => q ? k : -1).filter(k => k >= 0), free = [0, 1, 2, 3, 4, 5, 6, 7].find(k => !used.includes(k));
      vid.ui().clip = used[0]; vid.ui().libHand = 0; assert.strictEqual(vid.libTarget(M.song), free, 'the library aims at the first empty slot, not the full one last looked at');
      C.exec('vid.libSlot', { value: 6 }); assert.strictEqual(vid.libTarget(M.song), 6, 'a slot chosen by hand is kept');
      C.exec('vid.view', { value: 2 }); H.page('vid'); H.clickId('vid.clipPick' + used[0]); assert.strictEqual(vid.ui().clip, used[0], 'a click on a clip in CLIPS picks it');
      assert.strictEqual(vid.libTarget(M.song), free, 'a full slot picked: the next film still goes to an empty one');
      C.exec('vid.clipFill', { slot: 4 }); H.page('vid'); assert(vid.VIEWS[vid.ui().view] === 'LIBRARY' && vid.libTarget(M.song) === 4 && H.hit('vid.libPut'), 'FROM THE LIBRARY opens it aimed at that slot');
      C.exec('vid.gen', { ch: 3, value: vid.GENS.indexOf('CLIP') }); C.exec('vid.clip', { ch: 3, value: 7 }); C.exec('vid.sel', { ch: 3 }); C.exec('vid.view', { value: 0 }); H.page('vid');
      if (H.hit('vid.clipFill3')) { H.clickId('vid.clipFill3'); assert(vid.VIEWS[vid.ui().view] === 'LIBRARY' && vid.libTarget(M.song) === 7, 'a layer on an empty slot: one click to the library, aimed at it'); }
      else assert(!H.hit('vid.loopA3'), 'a layer on an empty slot shows no loop to set');
      V.undo(); V.undo(); vid.ui().libHand = 0; C.exec('vid.view', { value: 7 }); H.page('vid'); }
    const P = lib.findIndex(f => f.source !== 'STELLATE 88') + 3; // (a Prelinger film)
    C.exec('vid.libPick', { k: P }); C.exec('vid.libNote', { k: P, value: 'for the bridge' });
    C.exec('vid.libYear', { k: P, value: 'c. 1950' }); C.exec('vid.libCat', { k: P, value: 'pa-114' }); C.exec('vid.libLicence', { k: P, value: 'Public domain (mine)' });
    assert.deepStrictEqual([vid.library()[P].year, vid.library()[P].item, vid.library()[P].licence, vid.library()[P].title], ['c. 1950', 'PA-114', 'Public domain (mine)', lib[P].title], 'every field of a film its own to change');
    assert.strictEqual(vid.library()[P].note, 'for the bridge', 'the note kept'); assert(!C.get('vid.libUrl') && !C.get('vid.clipUrl'), 'no URL on the screen: 1988 had none');
    const grid = new Uint8ClampedArray(1280 * 800 * 4); for (let i = 0; i < grid.length; i += 4) { const f = Math.floor((i / 4) % 1280 / 160) + 8 * Math.floor(Math.floor(i / 4 / 1280) / 100); grid[i] = f * 4; grid[i + 3] = 255; }
    C.exec('vid.libSlot', { value: 5 });
    const film = await vid.libPut(vid.ui().clip, vid.library()[P], grid), sc = M.song.video.clips[5];
    assert(film && sc && sc.note === 'for the bridge' && sc.url === lib[P].url && sc.licence === 'Public domain (mine)' && sc.cat === 'PA-114' && sc.year === 'c. 1950' && sc.title === lib[P].title && sc.name === lib[P].name, 'the film in slot 6 with its note, its catalogue line, and its page kept');
    assert.strictEqual(sc.n, 32, 'as many frames as fit: 32 (64 would not, with clip 3 in)');
    const fr = vid.clipFrames(sc); assert(sc.pal[fr[31][0]] === 0xF00 && sc.pal[fr[0][0]] === 0, 'its frames taken across the loop: the last is frame 62');
    assert.deepStrictEqual(S.validate(M.song), [], 'valid with a film');
    C.exec('vid.view', { value: 2 }); C.exec('vid.clipPick', { slot: 5 }); window.S88State.U.more['vid.clips'] = 1; H.page('vid');
    for (const id of ['vid.clipName', 'vid.clipNote', 'vid.clipTitle', 'vid.clipYear', 'vid.clipCat', 'vid.clipLicence']) assert(H.hit(id), 'CLIPS: ' + id);
    delete window.S88State.U.more['vid.clips'];
    C.exec('vid.clipTitle', { slot: 5, value: 'My Cat' }); C.exec('vid.clipYear', { slot: 5, value: '1988' }); C.exec('vid.clipCat', { slot: 5, value: 'x1' }); C.exec('vid.clipLicence', { slot: 5, value: 'Mine' }); C.exec('vid.clipName', { slot: 5, value: 'kitty' });
    { const q = M.song.video.clips[5]; assert.deepStrictEqual([q.title, q.year, q.cat, q.licence, q.name], ['My Cat', '1988', 'x1', 'Mine', 'KITTY'], 'every field of a slot\'s clip its own to change'); }
    for (let u = 0; u < 5; ++u) V.undo();
    assert.deepStrictEqual(S.validate(M.song), [], 'valid with its card');
    C.exec('vid.clipNote', { slot: 5, value: 'the cat, in the chorus' }); assert.strictEqual(M.song.video.clips[5].note, 'the cat, in the chorus', 'a slot\'s note in the song');
    V.undo(); assert.strictEqual(M.song.video.clips[5].note, 'for the bridge', 'and undone');
    C.exec('vid.clipDel', { slot: 5 });
    // ---- the master into the chip
    vid.step(1); const plain = vid.checksum();
    C.exec('vid.scan', { value: 200 }); vid.step(1); assert.notStrictEqual(vid.checksum(), plain, 'SCANLINES drawn');
    C.exec('vid.trails', { value: 200 }); C.exec('vid.echo', { value: 6 }); C.exec('vid.pulse', { value: 3 });
    assert.deepStrictEqual(M.song.video.master, { trails: 200, echo: 6, echoMix: 128, pulse: 3, depth: 32, scan: 200, screen: 'SHARP', aa: 'LOW' }, 'the master in the song');
    const m0 = vid.meter().next; assert(m0 >= 64000 * 2, 'the master costs cycles: ' + m0);
    // ---- cues: in time order; a wipe in over its beats; before a channel's first IN it is out; stopped, all in
    C.exec('vid.cueAdd', {}); C.exec('vid.cueAdd', {});
    const cs = M.song.video.cues; assert.strictEqual(cs.length, 2, 'two cues');
    C.exec('vid.cueBar', { k: 0, value: 2 }); C.exec('vid.cueDo', { k: 0, value: 2 }); C.exec('vid.cueWipe', { k: 0, value: 8 }); C.exec('vid.cueBeats', { k: 0, value: 4 });
    const cue = M.song.video.cues.find(c => c.bar === 2); assert(cue && cue.do === 'WIPE IN' && cue.wipe === 8, 'the cue set: ' + JSON.stringify(M.song.video.cues));
    assert.deepStrictEqual(M.song.video.cues.map(c => c.bar), M.song.video.cues.map(c => c.bar).slice().sort((a, b) => a - b), 'in time order');
    const ch = cue.ch;
    assert.deepStrictEqual(vid.cueState(M.song, ch, 0), { wipe: 0, pos: 0 }, 'before its first IN: out');
    assert.deepStrictEqual(vid.cueState(M.song, ch, 2 * 16 + 8), { wipe: 8, pos: 128 }, 'halfway through its four beats: half');
    assert.deepStrictEqual(vid.cueState(M.song, ch, 3 * 16), { wipe: 8, pos: 256 }, 'then in');
    assert.deepStrictEqual(vid.cueState(M.song, (ch + 2) % 4 === M.song.video.cues[1].ch ? (ch + 3) % 4 : (ch + 2) % 4, 40), { wipe: -1, pos: 256 }, 'a channel with no cues: in');
    C.exec('vid.view', { value: 3 }); H.page('vid'); assert(H.hit('vid.cueWipe0') && H.hit('vid.cueDel1'), 'the cues on the page');
    C.exec('vid.cueDel', { k: 1 }); assert.strictEqual(M.song.video.cues.length, 1, 'one deleted');
    assert.deepStrictEqual(S.validate(M.song), [], 'valid with cues');
    // ---- karaoke: the lines from the words, sung a syllable at a time, the countdown
    const notes = [{ s: 4, n: 60, l: 2, w: 'hal-' }, { s: 6, n: 62, l: 2, w: 'lo' }, { s: 8, n: 64, l: 4, w: 'world' }, { s: 12, n: 64, l: 2, w: '-' }];
    const lines = vid.lines(notes);
    assert.deepStrictEqual(lines.map(l => l.text), ['HALLO WORLD'], 'a line of words: ' + JSON.stringify(lines.map(l => l.text)));
    let t = vid.title(lines, 0); assert(t.dots === 1 && t.sung === 0 && t.l1 === 'HALLO WORLD', 'a beat before: a dot: ' + JSON.stringify(t));
    t = vid.title(lines, 5); assert(t.sung === 1 && t.frac === 128 && t.dots === 0, 'halfway through HAL: ' + JSON.stringify(t));
    t = vid.title(lines, 7.9); assert(t.sung === 4, 'LO nearly sung: ' + JSON.stringify(t));
    t = vid.title(lines, 13); assert(t.sung === 11, 'all sung: ' + JSON.stringify(t));
    // a WORDS channel fed by a track (43.14): the word sung now, held until the next, '' before the first
    assert.deepStrictEqual([0, 4, 6.5, 9, 20].map(p => vid.wordAt(notes, p)), ['', 'HALLO', 'HALLO', 'WORLD', 'WORLD'], 'the word sung now');
    const long = vid.lines('one two three four five six seven eight nine ten'.split(' ').map((w, i) => ({ s: i * 2, n: 60, l: 1, w })));
    assert(long.length === 2 && long.every(l => l.text.length <= 26), 'long lines broken at words: ' + JSON.stringify(long.map(l => l.text)));
    assert.strictEqual(vid.title(long, 0).l2, long[1].text, 'the next line under');
    C.exec('vid.view', { value: 1 }); C.exec('vid.kara', {}); C.exec('vid.karaFrom', { value: 1 });
    assert.deepStrictEqual(M.song.video.kara, { on: 1, t: 0, bars: 1 }, 'karaoke on, track 1 the singer, its pitch bars');
    // ---- the chord track moves a following track's notes
    const prog = M.song.prog;
    M.song.prog = { text: 'I IV', bars: 1 };
    const d = (((V.chordNotes('IV')[0] - V.chordNotes('I')[0]) % 12) + 12) % 12;
    assert.strictEqual(vid.chordShift(M.song, 16), d > 6 ? d - 12 : d, 'IV: its root\'s move from I\'s');
    assert.strictEqual(vid.chordShift(M.song, 0), 0, 'I: none');
    M.song.prog = prog;
    // ---- the followers: LEVEL on the opacity; a syllable a new attack
    C.exec('vid.fader', { ch: 0, value: 255 }); C.exec('vid.from', { ch: 0, value: 1 });
    if (M.song.video.channels[0].env.on) C.exec('vid.env', { ch: 0 });
    C.exec('vid.level', { ch: 0 });
    const meters = M.meters; M.meters = new Float32Array(17); M.meters[0] = 0.05;
    vid.step(1); const quiet = vid.opacity(0); M.meters[0] = 1; vid.step(1); const loud = vid.opacity(0);
    assert(quiet < loud && loud === 255, 'LEVEL: a quiet track shows less: ' + quiet + ' ' + loud);
    M.meters = meters;
    // ---- the chip runs on any page while a song with video plays
    H.page('notes'); vid.step(1); const f0 = vid.meter().frame;
    const st = M.status; M.status = { transport: { playing: true }, cur: M.song.tracks.map(t => t.cur | 0), playStep: M.song.tracks.map(() => 0), playPass: M.song.tracks.map(() => 0) };
    const now = window.S88K.now(); vid.background(now); vid.background(now + 200);
    assert(vid.meter().frame > f0, 'on NOTES, playing: the chip ran: ' + f0 + ' -> ' + vid.meter().frame);
    M.status = { transport: { playing: false } }; vid.step(1); M.status = st;
    assert.deepStrictEqual(S.validate(M.song), [], 'valid at the end');
    V.setSong(JSON.stringify(start), 'BACK'); H.frames(2); H.page('notes');
  };
  T['vid: Wipes opens editable SPL on the cue channel and tries the installed wipe with its edge'] = async () => {
    const A=window.S88App, vid=V.vid, saved=V.clone(M.song), ui={...vid.ui()}, spl={...U.spl}, tool=U.design.tool;
    try {
      await C.exec('song.init',{}, {confirmed:true});
      vid.useFactory(require(path.join(UI,'vse88.js'))); vid.wasmBinary=fs.readFileSync(path.join(UI,'vse88.wasm'));
      await vid.load();
      C.exec('spl.text',{value:''});
      C.exec('vid.sel',{ch:3}); C.exec('vid.view',{value:4}); H.page('vid');
      assert.strictEqual(H.hit('vid.wipeScript').args.ch,3);
      C.exec('vid.cueAdd',{bar:0,ch:2,do:'WIPE OUT',wipe:27});
      C.exec('vid.cueBorder',{k:0,value:6}); C.exec('vid.cueBcol',{k:0,value:2});
      C.exec('vid.cueSoft',{k:0,value:12}); C.exec('vid.cueRev',{k:0});
      C.exec('vid.sel',{ch:0}); C.exec('vid.wipeSheet',{k:0}); H.frames(2);
      const before=JSON.stringify(M.song);
      H.clickId('vid.wipeScript');
      assert(await H.until(()=>A.pixelDraft()?.frame));
      H.frames(2); assert(H.hit('sp.run') && H.hit('sp.pixel.frame'));
      assert.strictEqual(U.spl.name,'wipes/27-pinwheel');
      assert.strictEqual(A.pixelDraft().ch,2);
      assert(U.spl.src.includes('vid.sel ch=2'));
      assert.strictEqual(JSON.stringify(M.song),before);
      const result=await A.splRun(U.spl.src.replace('"b": 4','"b": 3'));
      assert(result.ok,result.error);
      assert.strictEqual(vid.cues(M.song)[0].wipe,27,'Run leaves factory cues alone');
      C.exec('vid.wipeSheet',{k:0}); H.page('vid'); H.clickId('vid.cueOwn');
      C.exec('vid.sel',{ch:0}); H.frames(2);
      assert.strictEqual(vid.trying()?.w,-2);
      assert.strictEqual(H.hit('vid.wipeScript').args.name,'pictures/channel-3-wipe');
      const installed=JSON.stringify(M.song);
      H.clickId('vid.wipeTry');
      const audition=vid.trying();
      assert.strictEqual(audition.ch,2); assert.strictEqual(audition.w,-2); assert(audition.out);
      assert.deepStrictEqual(audition.edge,{soft:12,border:6,bcol:0xFC0,rev:1});
      assert.strictEqual(JSON.stringify(M.song),installed);
      C.exec('vid.cueWipe',{k:0,value:200}); H.frames(2);
      assert.strictEqual(H.hit('vid.wipeScript').args.name,'wipes/200-angled-blinds');
      C.exec('vid.cueDo',{k:0,value:0}); C.exec('vid.wipeFam',{value:0}); H.frames(2);
      const cut=JSON.stringify(M.song);
      H.clickId('vid.wipe1');
      assert.strictEqual(vid.trying()?.w,1); assert.strictEqual(vid.trying()?.ch,0);
      assert.strictEqual(JSON.stringify(M.song),cut,'a cut has no wipe to change');
      vid.restart(); assert.strictEqual(vid.trying(),null,'a render starts without the audition');
      C.exec('vid.wipeTry',{value:2}); assert(vid.trying());
      V.setSong(saved); assert.strictEqual(vid.trying(),null,'an audition belongs to one song');
    } finally {
      V.setSong(saved); Object.assign(vid.ui(),ui); Object.assign(U.spl,spl); U.design.tool=tool; H.frames(2);
    }
  };
  T['vid: the broadcast look (43.10): WORDS in a font and a look, the line art, the wipe sheet with its icons'] = async () => {
    const start = V.clone(M.song), vid = V.vid;
    vid.useFactory(require(path.join(UI, 'vse88.js'))); vid.wasmBinary = fs.readFileSync(path.join(UI, 'vse88.wasm'));
    H.page('vid'); await vid.load(); await H.tick(2);
    assert.strictEqual(vid.WIPE_COUNT, window.S88Vse.wipeCount(), 'the sheet knows every wipe the chip has');
    // with no cue, the sheet's edge row says whose it is, and nothing reads undefined
    const cues0 = M.song.video ? M.song.video.cues.length : 0;
    if (!cues0) { C.exec('vid.view', { value: 4 }); H.page('vid');
      assert(!H.hit('vid.cueSoft'), 'no cue: no edge fields');
      assert(!H.texts.some(x => /undefin/i.test(x.s)), 'nothing reads undefined'); }
    // ---- WORDS: its font and look, on the card and in the chip
    C.exec('vid.view', { value: 0 }); C.exec('vid.sel', { ch: 1 }); C.exec('vid.gen', { ch: 1, value: vid.GENS.indexOf('WORDS') });
    C.exec('vid.fader', { ch: 1, value: 255 }); C.exec('vid.text', { ch: 1, value: 'Stellate/88' });
    H.page('vid'); assert(H.hit('vid.font1') && H.hit('vid.look1'), 'WORDS: its font and look on the card');
    const sums = new Set();
    for (const [f, l] of [[0, 0], [1, 1], [2, 2], [3, 3]]) {
      C.exec('vid.font', { ch: 1, value: f }); C.exec('vid.look', { ch: 1, value: l }); vid.step(2); sums.add(vid.checksum());
    }
    assert.strictEqual(sums.size, 4, 'each font and look a different picture');
    assert.strictEqual(M.song.video.channels[1].font, 'PIXEL', 'kept in the song by name');
    // ---- the line art: each draws
    for (const g of ['GRID', 'SWOOP', 'GLOBE', 'FLARE', 'LASER']) {
      C.exec('vid.gen', { ch: 1, value: vid.GENS.indexOf(g) }); vid.step(2);
      const px = vid.rgba(); let lit = 0; for (let i = 0; i < px.length; i += 4) lit += px[i] + px[i + 1] + px[i + 2] > 60;
      assert(lit > 2000, g + ' draws: ' + lit);
    }
    // ---- the wipe sheet: opened from a cue, on its family's page; a tile gives the cue its wipe
    C.exec('vid.cueAdd', {}); C.exec('vid.cueDo', { k: 0, value: 2 }); C.exec('vid.cueWipe', { k: 0, value: 200 });
    C.exec('vid.view', { value: 3 }); H.page('vid'); assert(H.hit('vid.cueWipe0'), 'the cue\'s wipe, by name');
    assert(H.texts.some(x => x.s === vid.wipeName(200)), 'its name on the button: ' + vid.wipeName(200));
    C.exec('vid.wipeSheet', { k: 0 }); H.page('vid');
    assert.strictEqual(vid.ui().view, 4, 'the sheet shows'); assert.strictEqual(vid.ui().fam, vid.wipeFamily(200), 'at the wipe\'s family');
    assert(H.hit('vid.wipeFam') && H.hit('vid.wipe0'), 'its family and its tiles');
    assert(vid.familyOf(vid.ui().fam).includes(200), 'the family holds it');
    const r = vid.ramp(5); assert(r && r.length === 64 * 40, 'an icon: the ramp at 64 by 40');
    let lo = 255, hi = 0; for (const v of r) lo = Math.min(lo, v), hi = Math.max(hi, v);
    assert(lo < 40 && hi > 215, 'its geometry, end to end: ' + lo + '..' + hi);
    const id = vid.familyOf(3)[2]; C.exec('vid.wipeFam', { value: 3 }); H.page('vid'); H.clickId('vid.wipe2');
    assert.strictEqual(M.song.video.cues[0].wipe, id, 'a tile clicked: the cue\'s wipe');
    // the cue's edge: SOFT, BORDER and its colour, REVERSE, on the sheet and into the chip while it runs
    assert(H.hit('vid.cueSoft') && H.hit('vid.cueBorder') && H.hit('vid.cueBcol') && H.hit('vid.cueRev'), 'the edge on the sheet');
    C.exec('vid.cueSoft', { k: 0, value: 20 }); C.exec('vid.cueBorder', { k: 0, value: 6 }); C.exec('vid.cueBcol', { k: 0, value: 2 }); C.exec('vid.cueRev', { k: 0 });
    const q0 = M.song.video.cues[0];
    assert.deepStrictEqual(vid.cueEdge(M.song, q0.ch, q0.bar * 16 + 1), { soft: 20, border: 6, bcol: 0xFC0, rev: 1 }, 'the edge while the wipe runs');
    assert.deepStrictEqual(vid.cueEdge(M.song, (q0.ch + 1) % 4, 0), { soft: 0, border: 0, bcol: 0xFFF, rev: 0 }, 'none on a channel without');
    H.page('vid');
    C.exec('vid.cueBcol', { k: 0, value: 1 });
    assert.strictEqual(vid.cueEdge(M.song, q0.ch, q0.bar * 16 + 1).bcol, 0, 'black is a colour');
    // ---- the pitch bars: the singer's notes near now, the loop wrapped round; their toggle on MASTER
    assert.deepStrictEqual(vid.pitchBars([{ s: 0, n: 60, l: 2 }, { s: 8, n: 64, l: 1 }], 4, 16).map(b => [b.start, b.len, b.note]),
      [[-64, 32, 60], [64, 16, 64], [192, 32, 60], [320, 16, 64]], 'from half a bar back to a bar and a half on');
    C.exec('vid.view', { value: 1 }); H.page('vid'); assert(H.hit('vid.karaBars'), 'PITCH BARS on MASTER');
    C.exec('vid.karaBars', {}); assert.strictEqual(vid.kara(M.song).bars, 0, 'off'); C.exec('vid.karaBars', {});
    C.exec('vid.view', { value: 4 }); H.page('vid');
    for (let f = 0; f < vid.wipeFamilies(); ++f) { C.exec('vid.wipeFam', { value: f }); H.page('vid'); assert(H.hit('vid.wipe0'), 'family ' + vid.familyName(f) + ' shows'); }
    assert.deepStrictEqual(S.validate(M.song), [], 'valid at the end');
    V.setSong(JSON.stringify(start), 'BACK'); H.frames(2); H.page('notes');
  };
  // Paul: "CUES don't seem to do anything". A cue made on CUES is seen: the channel it brings in is brought up with it
  // (a new song keeps channels 2 to 4 down); played, the channel is out before its bar and in after, on the picture
  T['vid: a cue made on CUES is seen on the picture at its bar, its channel brought up with it, and plays from the bar before'] = async () => {
    const start = V.clone(M.song), vid = V.vid, st0 = M.status;
    try {
      C.exec('vid.fader', { ch: 0, value: 0 }); // (channel 1 down: only the cue's channel in the picture)
      C.exec('vid.cueAdd', {});
      const q = M.song.video.cues[0];
      assert.deepStrictEqual([q.bar, q.ch, q.do], [1, 1, 'WIPE IN'], 'the first cue: channel 2 wiped in on bar 2');
      assert.strictEqual(M.song.video.channels[1].fader, 255, 'its channel brought up, so the cue shows');
      C.exec('vid.cueDo', { k: 0, value: 0 }); // CUT IN: at once
      const lit = pos => { M.status = { transport: { playing: true, posSteps: pos }, cur: M.song.tracks.map(t => t.cur | 0), playStep: M.song.tracks.map(() => 0), playPass: M.song.tracks.map(() => 0) }; vid.step(2); const px = vid.rgba(); let n = 0; for (let i = 0; i < px.length; i += 4) n += px[i] + px[i + 1] + px[i + 2] > 30; return n; };
      assert.strictEqual(lit(4), 0, 'bar 1, before the cue: the channel out, the picture dark');
      assert(lit(16 + 2) > 2000, 'bar 2: cut in, on the picture');
      assert.deepStrictEqual(vid.cueNow(M.song, 18), [-1, 0, -1, -1], 'the cue in force, marked');
      C.exec('vid.cueDo', { k: 0, value: 2 }); C.exec('vid.cueBeats', { k: 0, value: 4 });
      const half = lit(16 + 8), whole = lit(32 + 2);
      assert(half > 500 && half < whole, 'a wipe in: half way, part of it (' + half + ' of ' + whole + ')');
      // stopped: every channel in
      M.status = { transport: { playing: false } }; vid.step(2);
      C.exec('vid.view', { value: 3 }); H.page('vid'); assert(H.hit('vid.cuePlay0'), 'play from the cue, on its row');
      const ev = []; const App = window.S88App, tr = App.transport; App.transport = e => { ev.push(e); };
      try { C.exec('vid.cuePlay', { k: 0 }); } finally { App.transport = tr; }
      assert.deepStrictEqual(ev, [{ type: 'LOCATE', bar: 0 }], 'from the bar before');
    } finally { M.status = st0 || { transport: { playing: false } }; vid.step(1); V.setSong(JSON.stringify(start), 'BACK'); H.frames(2); H.page('notes'); }
  };
  // Text on a cue (roadmap 4.3): a WORDS cue gives its channel its text from its bar on, so titles change bar by bar
  T['vid: text on a cue: a WORDS cue gives a WORDS channel its text from its bar on; made on CUES, on LO-RES and from a line of SPL; one undo each'] = async () => {
    const start = V.clone(M.song), vid = V.vid, st0 = M.status, S = window.S88Schema;
    const at = pos => { M.status = { transport: { playing: true, posSteps: pos }, cur: M.song.tracks.map(t => t.cur | 0), playStep: M.song.tracks.map(() => 0), playPass: M.song.tracks.map(() => 0) }; };
    const sum = pos => { at(pos); vid.step(2); return vid.checksum(); };
    try {
      // channel 2 WORDS over a dark picture; its own text ONE (channel 1, a new song's WORDS, made a PLASMA and faded out)
      C.exec('vid.gen', { ch: 0, value: vid.GENS.indexOf('PLASMA') }); C.exec('vid.fader', { ch: 0, value: 0 }); C.exec('vid.gen', { ch: 1, value: vid.GENS.indexOf('WORDS') }); C.exec('vid.text', { ch: 1, value: 'ONE' });
      const h0 = window.S88Doc.history.length;
      // ADD WORDS with nothing given: on bar 1, on the WORDS channel, and its channel brought up so it shows
      C.exec('vid.cueWords', {});
      let q = M.song.video.cues[0];
      assert.deepStrictEqual([q.bar, q.ch, q.do, q.text], [0, 1, 'WORDS', 'TITLE 1'], 'the first: bar 1, the WORDS channel');
      assert.strictEqual(window.S88Doc.history.length, h0 + 1, 'one undo step');
      assert.strictEqual(M.song.video.channels[1].fader, 255, 'its channel brought up');
      assert.deepStrictEqual(S.validate(M.song), [], 'valid');
      // exactly a cue: bar 3 says CHORUS, bar 5 gives the channel its own back; said twice, still one cue
      C.exec('vid.cueWords', { bar: 2, ch: 1, value: 'CHORUS' }); C.exec('vid.cueWords', { bar: 2, ch: 1, value: 'CHORUS/AGAIN' }); C.exec('vid.cueWords', { bar: 4, ch: 1, value: '' });
      assert.deepStrictEqual(M.song.video.cues.map(c => [c.bar, c.text]), [[0, 'TITLE 1'], [2, 'CHORUS/AGAIN'], [4, '']], 'three cues, in time order');
      C.exec('vid.cueText', { k: 0, value: 'VERSE' });
      assert.deepStrictEqual([0, 20, 40, 70, 100].map(p => vid.textOf(M.song, 1, true, p)), ['VERSE', 'VERSE', 'CHORUS/AGAIN', 'ONE', 'ONE'], 'what the channel says, bar by bar');
      assert.strictEqual(vid.textOf(M.song, 1, false, 40), 'ONE', 'stopped: its own');
      assert.strictEqual(vid.textOf(M.song, 0, true, 40), '', 'another channel: untouched');
      // on the picture: each title a different frame, and the chip told the words as their bars come
      const said = []; const be = window.S88Vse.backend(), text0 = be.text; be.text = (i, tx) => { said.push(i + ':' + tx); return text0.call(be, i, tx); };
      try {
        const a = sum(4), b = sum(36); sum(8); const own = sum(70);
        assert(a !== b && b !== own && a !== own, 'three pictures: ' + [a, b, own]);
        assert.deepStrictEqual(said.filter(x => /^1:/.test(x)), ['1:VERSE', '1:CHORUS/AGAIN', '1:VERSE', '1:ONE'], 'the chip given each title as its bar comes: ' + said);
      } finally { be.text = text0; }
      // a WORDS cue moves nothing: the channel is in before it and after (its CUT OUT at bar 4 takes it out, words or not)
      assert.deepStrictEqual(vid.cueState(M.song, 1, 4), { wipe: -1, pos: 256 }, 'in, with only WORDS cues');
      C.exec('vid.cueAdd', {}); const k = M.song.video.cues.findIndex(c => c.do !== 'WORDS'); C.exec('vid.cueDo', { k, value: 1 }); C.exec('vid.cueCh', { k: M.song.video.cues.findIndex(c => c.do !== 'WORDS'), value: 1 });
      { const kk = M.song.video.cues.findIndex(c => c.do !== 'WORDS'), cq = M.song.video.cues[kk];
        assert.deepStrictEqual(vid.cueState(M.song, 1, cq.bar * 16 + 2), { wipe: 0, pos: 0 }, 'cut out by its cue');
        assert.strictEqual(vid.cueNow(M.song, 999)[1], kk, 'the cue in force: the cut'); assert.strictEqual(vid.cueWordsNow(M.song, 40)[1], M.song.video.cues.findIndex(c => c.text === 'CHORUS/AGAIN'), 'and the WORDS cue in force');
        C.exec('vid.cueDel', { k: kk }); }
      // CUES: WORDS in the header, and a WORDS cue's row has its text where a wipe's name and beats are
      at(40); C.exec('vid.view', { value: 3 }); H.page('vid');
      assert(H.hit('vid.cueWords') && H.hit('vid.cueText0') && H.hit('vid.cueText1') && !H.hit('vid.cueWipe0') && !H.hit('vid.cueBeats0') && H.hit('vid.cueDo0') && H.hit('vid.cuePlay0'), 'the row of a WORDS cue');
      assert.strictEqual(H.hit('vid.cueText1').cmd, 'vid.cueText', 'its text a command\'s');
      C.exec('vid.cueDo', { k: 1, value: 2 }); H.frames(2); assert(H.hit('vid.cueWipe1') && !H.hit('vid.cueText1'), 'made a wipe: its wipe and beats again');
      C.exec('vid.cueDo', { k: 1, value: 4 }); H.frames(2); assert(H.hit('vid.cueText1') && M.song.video.cues[1].text === 'CHORUS/AGAIN', 'WORDS again, its text kept');
      assert(!C.can('vid.cueText', { k: 99 }), 'no such cue: refused');
      // LO-RES: ADD WORDS and the cue's text on CUES
      C.exec('view.lores', { on: 1 }); H.frames(2);
      try { C.exec('lo.tab', { tab: 'more' }); C.exec('lo.card', { card: 'vid' }); C.exec('lo.view', { page: 'vid', v: 'cues' }); H.frames(2);
        assert(H.K.hits.some(h => h.cmd === 'vid.cueWords') && H.K.hits.some(h => h.cmd === 'vid.cueText'), 'LO-RES: ADD WORDS and a cue\'s text');
      } finally { C.exec('lo.card', { card: '' }); C.exec('view.lores', { on: 0 }); H.frames(2); }
      // a line of SPL makes one, and a second run changes nothing more
      { const n0 = M.song.video.cues.length, src = 'vid.cueWords bar=8 ch=1 value="THE END"\n';
        const r = await window.S88Spl.run(src, window.S88App.splHost); assert(r.ok, 'the SPL ran: ' + JSON.stringify(r.error || r).slice(0, 200));
        await window.S88Spl.run(src, window.S88App.splHost);
        assert(M.song.video.cues.length === n0 + 1 && vid.textOf(M.song, 1, true, 8 * 16) === 'THE END', 'a title from SPL, once'); }
      // through a save and a load; an old song's cues read as before (no text)
      const back = JSON.parse(JSON.stringify(M.song)); assert.deepStrictEqual(S.validate(back), [], 'saved, valid'); assert.strictEqual(back.video.cues.filter(c => c.do === 'WORDS').length, 4, 'its WORDS cues kept');
    } finally { M.status = st0 || { transport: { playing: false } }; vid.step(1); V.setSong(JSON.stringify(start), 'BACK'); H.frames(2); H.page('notes'); }
  };
  // PULSE (STROBE was a white flash: Paul found it dangerous), each source a page of its own, FULL SCREEN
  T['vid: PULSE is never a flash and never past 3 a second; an old STROBE reads as PULSE; a source\'s page changes its picture; FULL SCREEN'] = async () => {
    const start = V.clone(M.song), vid = V.vid, st0 = M.status;
    try {
      // ---- PULSE: at most a quarter toward white, a swell (not a step), spread out at fast tempos
      for (const bpm of [60, 120, 200, 300]) for (const pulse of [1, 2, 3]) {
        let top = 0, jump = 0, prev = 0, peaks = 0, up = false;
        for (let st = 0; st < 16 * 8; st += 0.25) { const v = vid.pulseAt({ pulse, depth: 64 }, st, bpm); top = Math.max(top, v); jump = Math.max(jump, v - prev); if (v < prev && up) peaks++; up = v > prev; prev = v; }
        const secs = 8 * 4 * 60 / bpm;
        assert(top <= vid.PULSE_MAX, 'never more than a quarter: ' + top);
        assert(peaks / secs <= vid.PULSE_HZ + 0.01, bpm + ' BPM, ' + vid.PULSES[pulse] + ': ' + (peaks / secs).toFixed(2) + ' a second');
        assert(jump <= 40, 'it swells, never a step: ' + jump);
      }
      assert.strictEqual(vid.master({ video: { master: { strobe: 4 } } }).pulse, 3, 'an old 1/2 BEAT STROBE: PULSE 1 BEAT');
      assert.strictEqual(vid.master({ video: { master: { strobe: 2 } } }).strobe, undefined, 'STROBE gone');
      assert(!C.get('vid.strobe'), 'no STROBE command');
      // the chip asked for a pulse, never STROBE's flash: the brightest frame of a bar's pulses against the plain
      C.exec('vid.pulse', { value: 3 });
      const lum = () => { const px = vid.rgba(); let n = 0; for (let i = 0; i < px.length; i += 4) n += px[i] + px[i + 1] + px[i + 2]; return n / (px.length / 4) / 3; };
      const at = pos => { M.status = { transport: { playing: true, posSteps: pos }, cur: M.song.tracks.map(t => t.cur | 0), playStep: M.song.tracks.map(() => 0), playPass: M.song.tracks.map(() => 0) }; vid.step(1); return lum(); };
      C.exec('vid.gen', { ch: 0, value: vid.GENS.indexOf('PLASMA') }); C.exec('vid.speed', { ch: 0, value: 0 }); C.exec('vid.fader', { ch: 1, value: 0 }); // (channel 1 a still PLASMA, alone)
      const base = at(3.6), peak = at(0.8);
      assert(peak > base && peak - base < 0.25 * (255 - base) + 2, 'a soft lift: ' + base.toFixed(1) + ' to ' + peak.toFixed(1));
      M.status = { transport: { playing: false } }; vid.step(1);
      // ---- a source's page: its settings into the chip; 0 each is the source as it was
      C.exec('vid.gen', { ch: 0, value: vid.GENS.indexOf('PLASMA') }); vid.step(1); const own = vid.checksum();
      C.exec('vid.view', { value: 6 }); C.exec('vid.sel', { ch: 0 }); H.page('vid');
      for (let j = 0; j < vid.KNOBS.PLASMA.length; ++j) assert(H.hit('vid.knob' + j) || H.hit('vid.knobP' + j), 'PLASMA\'s page: ' + vid.KNOBS.PLASMA[j].label);
      assert(H.hit('vid.preset0') && H.hit('vid.random') && H.hit('vid.envCurve'), 'its presets, RANDOM, its envelope');
      C.exec('vid.knob', { ch: 0, j: 3, value: 1 }); vid.step(1); assert.notStrictEqual(vid.checksum(), own, 'FIRE: other colours');
      C.exec('vid.knob', { ch: 0, j: 3, value: 0 }); vid.step(1); assert.strictEqual(vid.checksum(), own, 'OWN: as it was');
      // (43.16) every source has a page of its own now; WORDS needs words, CLIP a clip
      assert.deepStrictEqual(vid.GENS.filter(g => g !== 'USER' && (!vid.KNOBS[g] || !vid.PRESETS[g])), [], 'every source its settings and presets (USER\'s are its design\'s, 43.20)');
      C.exec('vid.text', { ch: 0, value: 'ON THE AIR' }); C.exec('vid.clipTest', { slot: 0 }); C.exec('vid.clip', { ch: 0, value: 0 });
      for (const g of Object.keys(vid.KNOBS)) {
        C.exec('vid.gen', { ch: 0, value: vid.GENS.indexOf(g) });
        // Don't carry the previous source's random settings into this comparison.
        // In WORDS a random TYPE rate can leave the entire title off screen.
        for (let j=0;j<vid.KNOBS[g].length;j++) C.exec('vid.knob',{ch:0,j,value:0});
        vid.step(1); const a = vid.checksum();
        C.exec('vid.preset', { ch: 0, k: 1 }); vid.step(1); assert.notStrictEqual(vid.checksum(), a, g + ': its preset ' + vid.PRESETS[g][1][0] + ' draws otherwise');
        C.exec('vid.random', { ch: 0 }); H.page('vid');
      }
      assert.deepStrictEqual(S.validate(M.song), [], 'valid with its settings');
      // a few by name: CLIP's NEGATIVE and DUST, WORDS' PLACE, GRID's SUN; each back to its own when 0
      const turns = (g, j, v, what) => { C.exec('vid.gen', { ch: 0, value: vid.GENS.indexOf(g) }); for (let q = 0; q < 8; ++q) C.exec('vid.knob', { ch: 0, j: q, value: 0 }); C.exec('vid.speed', { ch: 0, value: 0 }); vid.step(1); const a = vid.checksum();
        C.exec('vid.knob', { ch: 0, j, value: v }); vid.step(1); assert.notStrictEqual(vid.checksum(), a, what); C.exec('vid.knob', { ch: 0, j, value: 0 }); vid.step(1); assert.strictEqual(vid.checksum(), a, what + ': off, as it was'); };
      turns('CLIP', 2, 1, 'CLIP: NEGATIVE'); turns('CLIP', 3, 200, 'CLIP: DUST'); turns('CLIP', 0, 3, 'CLIP: MIRROR FOUR'); turns('WORDS', 4, 1, 'WORDS: at the TOP');
      { const nt = vid.note(0), own = nt >= 0 ? (nt % 12) * 256 / 12 : (vid.get(M.song, 0, 'seed') * 53) & 255; turns('WORDS', 3, (Math.round(own * 12 / 256) + 6) % 12 + 1, 'WORDS: a COLOUR across the wheel from its own'); } turns('CYCLE', 1, 1, 'CYCLE: a SPIRAL'); turns('GRID', 2, (vid.get(M.song, 0, 'seed') & 1) ? 2 : 1, 'GRID: the SUN turned'); turns('LASER', 0, 16, 'LASER: 16 BEAMS');
      // CLIP's REVERSE and SCRATCH; WORDS' ENTRANCE (each new word: POP, SLIDE, DROP, SPIN), settled after 10 frames
      C.exec('vid.gen', { ch: 0, value: vid.GENS.indexOf('CLIP') }); for (let q = 0; q < 8; ++q) C.exec('vid.knob', { ch: 0, j: q, value: 0 });
      C.exec('vid.knob', { ch: 0, j: 5, value: 1 }); vid.step(1); assert(vid.checksum(), 'REVERSE plays');
      { const g = new Uint8ClampedArray(1280 * 800 * 4); for (let i = 0; i < g.length; i += 4) { const f = Math.floor((i / 4) % 1280 / 160) + 8 * Math.floor(Math.floor(i / 4 / 1280) / 100); g[i] = f * 4; g[i + 1] = 255 - f * 4; g[i + 3] = 255; }
        C.exec('vid.libSlot', { value: 7 }); vid.library(); await vid.libraryReady(); await vid.libPut(vid.ui().clip, vid.library()[0], g); C.exec('vid.clip', { ch: 0, value: 7 }); }
      C.exec('vid.knob', { ch: 0, j: 5, value: 0 }); C.exec('vid.speed', { ch: 0, value: 64 }); C.exec('vid.knob', { ch: 0, j: 6, value: 255 });
      { vid.noteOn(0, 60, 100); vid.step(4); const a = vid.checksum(); C.exec('vid.knob', { ch: 0, j: 6, value: 0 }); vid.noteOn(0, 60, 100); vid.step(4); assert.notStrictEqual(vid.checksum(), a, 'SCRATCH: a note rocks the film'); }
      C.exec('vid.speed', { ch: 0, value: 0 });
      C.exec('vid.gen', { ch: 0, value: vid.GENS.indexOf('WORDS') }); for (let q = 0; q < 8; ++q) C.exec('vid.knob', { ch: 0, j: q, value: 0 }); C.exec('vid.knob', { ch: 0, j: 0, value: 1 });
      for (const e of [1, 2, 3, 4]) {
        C.exec('vid.knob', { ch: 0, j: 5, value: 0 }); C.exec('vid.text', { ch: 0, value: 'WORD ' + e }); vid.step(12); const settled = vid.checksum();
        C.exec('vid.knob', { ch: 0, j: 5, value: e }); C.exec('vid.text', { ch: 0, value: 'NEXT' }); vid.step(1); C.exec('vid.text', { ch: 0, value: 'WORD ' + e }); vid.step(2);
        const coming = vid.checksum(); vid.step(12);
        assert.notStrictEqual(coming, settled, vid.KNOBS.WORDS[5].opts[e] + ': the word coming in'); assert.strictEqual(vid.checksum(), settled, vid.KNOBS.WORDS[5].opts[e] + ': and in place');
      }
      // STARS' JUMP: a note throws it into hyperspace, and it eases back to the stars as they were
      C.exec('vid.gen', { ch: 0, value: vid.GENS.indexOf('STARS') }); for (let q = 0; q < 8; ++q) C.exec('vid.knob', { ch: 0, j: q, value: 0 }); C.exec('vid.speed', { ch: 0, value: 0 });
      C.exec('vid.knob', { ch: 0, j: 5, value: 255 }); vid.noteOn(0, 60, 100); vid.step(40); const calm = vid.checksum();
      vid.noteOn(0, 60, 100); vid.step(1); assert.notStrictEqual(vid.checksum(), calm, 'JUMP: a note, and hyperspace');
      vid.step(40); assert.strictEqual(vid.checksum(), calm, 'and back to the stars');
      // BARS' TEST CARD tone: only while stopped, on VID, the channel showing; PLAY stops it
      C.exec('vid.gen', { ch: 0, value: vid.GENS.indexOf('BARS') }); C.exec('vid.knob', { ch: 0, j: 4, value: 1 }); C.exec('vid.fader', { ch: 0, value: 255 }); H.page('vid');
      vid.background(window.S88K.now()); assert(!vid.toneOn(), 'no tone with TONE off');
      C.exec('vid.knob', { ch: 0, j: 5, value: 1 }); vid.background(window.S88K.now()); assert(vid.toneOn(), 'the tone');
      M.status = { transport: { playing: true, posSteps: 0 } }; vid.background(window.S88K.now()); assert(!vid.toneOn(), 'never over music');
      M.status = { transport: { playing: false } }; H.page('notes'); vid.background(window.S88K.now()); assert(!vid.toneOn(), 'off VID: none'); H.page('vid');
      C.exec('vid.knob', { ch: 0, j: 5, value: 0 }); C.exec('vid.knob', { ch: 0, j: 4, value: 0 });
      // the envelope's handles dragged: the knee down is less SUSTAIN, the end right is more RELEASE
      C.exec('vid.gen', { ch: 0, value: vid.GENS.indexOf('PLASMA') }); if (!vid.chan(M.song, 0).env.on) C.exec('vid.env', { ch: 0 }); H.page('vid');
      const knee = H.hit('vid.envK'), end = H.hit('vid.envR'), s0 = vid.chan(M.song, 0).env.s, r0 = vid.chan(M.song, 0).env.r;
      assert(knee && end && H.hit('vid.envA'), 'its three handles');
      H.drag(knee.x + 6, knee.y + 6, knee.x + 6, knee.y + 16); assert(vid.chan(M.song, 0).env.s < s0, 'SUSTAIN down: ' + s0 + ' to ' + vid.chan(M.song, 0).env.s);
      H.page('vid'); const end2 = H.hit('vid.envR'); H.drag(end2.x + 6, end2.y + 6, end2.x + 30, end2.y + 6); assert(vid.chan(M.song, 0).env.r > r0, 'RELEASE longer: ' + r0 + ' to ' + vid.chan(M.song, 0).env.r);
      // ---- WIDE (43.16): 384 x 216, the chip started again at it; a clip fills it; STUTTER given up; and back
      C.exec('vid.view', { value: 1 }); window.S88State.U.more['vid.setup'] = 1; H.page('vid'); assert(H.hit('vid.wide.1'), 'SETUP: WIDE'); delete window.S88State.U.more['vid.setup'];
      C.exec('vid.gen', { ch: 0, value: vid.GENS.indexOf('CLIP') }); C.exec('vid.clip', { ch: 0, value: 0 }); for (let q = 0; q < 8; ++q) C.exec('vid.knob', { ch: 0, j: q, value: 0 });
      if (vid.chan(M.song, 0).env.on) C.exec('vid.env', { ch: 0 }); C.exec('vid.fader', { ch: 0, value: 255 }); C.exec('vid.wide', { value: 1 }); vid.step(2);
      assert(vid.W === 384 && vid.H === 216 && vid.rgba().length === 384 * 216 * 4, 'WIDE: ' + vid.W + ' x ' + vid.H);
      { const px = vid.rgba(); let right = 0; for (let y = 0; y < 216; y += 8) for (let x = 330; x < 384; x += 4) if (px[(y * 384 + x) * 4] + px[(y * 384 + x) * 4 + 1] + px[(y * 384 + x) * 4 + 2]) right++; assert(right > 20, 'the test card fills it to the right: ' + right); }
      H.page('vid'); assert(H.hit('vid.echo') && H.hit('vid.echo').disabled !== false, 'STUTTER given up');
      assert(vid.meter().vram <= 512 * 1024, 'within the video RAM: ' + vid.meter().vram);
      C.exec('vid.wide', { value: 0 }); vid.step(1); assert(vid.W === 320 && vid.H === 200 && vid.rgba().length === 320 * 200 * 4, 'back to 320 x 200');
      assert.deepStrictEqual(S.validate(M.song), [], 'valid');
      // ---- FULL SCREEN: F on VID, Escape leaves; the picture alone
      C.exec('vid.full'); assert(vid.ui().full, 'full screen');
      assert.strictEqual(C.forKey('esc', 'vid').id, 'vid.fullOff', 'Escape leaves'); assert.strictEqual(C.forKey('f', 'vid').id, 'vid.full', 'F on VID');
      assert.deepStrictEqual(C.collisions(), [], 'no keys in conflict');
      H.page('vid'); assert(H.hit('vid.fullPic') && !H.hit('vid.view.11'), 'the picture alone');
      C.exec('vid.fullOff'); H.page('vid'); assert(!vid.ui().full && H.hit('vid.view.11'), 'back');
    } finally { vid.ui().full = 0; M.status = st0 || { transport: { playing: false } }; vid.step(1); V.setSong(JSON.stringify(start), 'BACK'); H.frames(2); C.exec('vid.view', { value: 0 }); H.page('notes'); }
  };
  // BLOCKS (43.12; it was CABLE, which Paul found broken: one line, random text, the music starting and stopping). A
  // row of boxes, each a picture, words and music, played in order in a loop, unattended: a night of it on the test's
  // clock, the boxes in order (a skipped one never, an every-other one every other loop), a band song made ahead,
  // your song under the rest without a stop, no undo steps, nothing growing; your song back after
  T['vid: BLOCKS plays its boxes in order and in a loop all night: each a picture, words and music; your song back after'] = async () => {
    const vid = V.vid, B = V.channel, keep = M.songJSON ? M.songJSON() : JSON.stringify(M.song), make0 = V.bandMake, boxes0 = JSON.parse(JSON.stringify(B.boxes()));
    vid.useFactory(require(path.join(UI, 'vse88.js'))); vid.wasmBinary = fs.readFileSync(path.join(UI, 'vse88.wasm'));
    H.page('vid'); await vid.load(); await H.tick(3); H.page('notes'); assert(vid.ready(), 'the chip');
    let now = 1000, made = 0, stops = 0;
    const real = await V.bandMake(V.band.genres()[0].name, 7); assert(real && real.tracks.length, 'the band makes a song for a box');
    const genre = V.band.genres()[0].name, tr0 = V.transport;
    try {
      V.bandMake = async (g, seed) => { ++made; const s = JSON.parse(JSON.stringify(real)); s.sections = [{ scene: s.scenes[0].id, bars: 8 }]; return s; };
      V.transport = e => { if (e === 'STOP') ++stops; return tr0(e); };
      B.set([{ bg: 'PLASMA', text: 'HELLO/THERE', secs: 3, wipe: -1 }, { bg: 'STARS', kind: 'CLOCK', secs: 5, wipe: 8, crawl: 'more after this' }, { bg: 'BARS', kind: 'WEATHER', secs: 2, every: 2, music: 'BAND: ' + genre },
        { bg: 'NOISE', text: 'NEVER', skip: 1 }]);
      // the view: its tiles, a box opened, the boxes edited (the first: an earlier test may have left another picked)
      C.exec('vid.boxPick', { n: 0 }); C.exec('vid.view', { value: 5 }); H.page('vid');
      for (const id of ['vid.blocksAir', 'vid.box0', 'vid.box3', 'vid.boxAdd', 'vid.boxText', 'vid.boxMusic', 'vid.boxSecs', 'vid.boxEvery', 'vid.boxWipe', 'vid.boxCrawl']) assert(H.hit(id), 'BLOCKS: ' + id);
      assert(vid.override && vid.override.channels[2].text === 'HELLO/THERE', 'the box picked on the picture');
      C.exec('vid.boxAdd'); assert.strictEqual(B.boxes().length, 5, 'one added'); C.exec('vid.boxDup', { n: 4 }); assert.strictEqual(B.boxes().length, 6, 'one copied');
      // six boxes and the tile that adds one: a second page that holds that tile alone. Its pager is a button of
      // vid.boxPage a page (a click with a command, as every control), and shows it: the page was the page of the box
      // picked, so with exactly 6, 12 or 18 boxes page 2's button picked box 6 and page 1 stayed up
      { const K = H.K; K.cmdless.clear(); H.frames(2); const pgr = H.hit('vid.boxPage1'); assert(pgr && pgr.cmd === 'vid.boxPage' && H.hit('vid.boxPage0') && !H.hit('vid.boxPage2'), 'the pager, each page a command\'s');
        assert.deepStrictEqual([...K.cmdless].filter(id => /^vid\.box/.test(id)), [], 'nothing of the boxes clickable without a command');
        assert(H.hit('vid.box5') && !H.hit('vid.boxAdd'), 'page 1: six tiles, no room for the tile that adds');
        H.clickId('vid.boxPage1'); H.frames(2);
        assert(H.hit('vid.boxAdd') && !H.hit('vid.box0') && B.page() === 1, 'page 2 shown: the tile that adds a box, alone');
        assert.strictEqual(vid.ui().box, 5, 'the box picked is still picked'); assert(H.hit('vid.boxText') || H.hit('vid.boxKind'), 'and still open below');
        H.clickId('vid.boxAdd'); H.frames(2);
        assert(B.boxes().length === 7 && vid.ui().box === 6 && H.hit('vid.box0') && H.hit('vid.boxAdd') && !H.hit('vid.box1'), 'a box added from there: page 2 holds it and the tile');
        C.exec('vid.boxPick', { n: 0 }); H.frames(2); assert(H.hit('vid.box5') && !H.hit('vid.boxAdd'), 'a box picked: its page');
        C.exec('vid.boxPage', { value: 1 }); C.exec('vid.boxDel', { n: 6 }); H.frames(2); assert(B.boxes().length === 6 && H.hit('vid.box5'), 'a box deleted: the page of the one picked');
        // 12 and 18 the same; 24 is full, so no tile and four pages
        for (const n of [12, 18]) { while (B.boxes().length < n) C.exec('vid.boxAdd'); C.exec('vid.boxPage', { value: n / 6 }); H.frames(2);
          assert(B.pages() === n / 6 + 1 && H.hit('vid.boxAdd') && !H.hit('vid.box0') && B.page() === n / 6, n + ' boxes: the last page is the tile\'s'); }
        while (B.boxes().length < 24) C.exec('vid.boxAdd'); H.frames(2); assert(B.pages() === 4 && !H.hit('vid.boxAdd') && !C.can('vid.boxAdd') && H.hit('vid.box5'), '24: full, four pages');
        while (B.boxes().length > 6) C.exec('vid.boxDel', { n: B.boxes().length - 1 }); H.frames(2); }
      C.exec('vid.boxMove', { n: 5, d: -1 }); C.exec('vid.boxDel', { n: 5 }); C.exec('vid.boxDel', { n: 4 }); assert.strictEqual(B.boxes().length, 4, 'two deleted');
      C.exec('vid.boxSecs', { n: 0, value: 4 }); assert.strictEqual(B.boxes()[0].secs, 4, 'a box set longer');
      // its length in bars, or its song's own (43.16): at the tempo of what plays; silence, its seconds
      const song = { bpm: 120, sections: [{ bars: 8, repeat: 2 }, { bars: 4 }] };
      assert.strictEqual(B.msOf({ secs: 4, len: 'BARS', bars: 8, music: 'YOUR SONG' }, song), 16000, '8 bars at 120: 16 s');
      assert.strictEqual(B.msOf({ secs: 4, len: 'SONG', music: 'YOUR SONG' }, song), 40000, 'the song: 20 bars, 40 s');
      assert.strictEqual(B.msOf({ secs: 4, len: 'SONG', music: 'SILENCE' }, song), 4000, 'silence: its seconds');
      C.exec('vid.boxPick', { n: 0 }); C.exec('vid.boxLen', { n: 0, value: 1 }); H.page('vid'); assert(H.hit('vid.boxBars') && !H.hit('vid.boxSecs'), 'BARS: its bars to set');
      C.exec('vid.boxBars', { n: 0, value: 2 }); assert.strictEqual(B.boxes()[0].bars, 2, 'two bars');
      C.exec('vid.boxLen', { n: 0, value: 0 }); H.page('vid');
      C.exec('vid.boxMusic', { n: 1, value: 0 }); assert.strictEqual(B.boxes()[1].music, 'YOUR SONG', 'its music');
      // on the air
      await C.exec('vid.blocksAir'); await B.st().pending;
      assert(B.on() && B.st().at === 0, 'on the air at box 1');
      const order = [];
      for (let k = 0; k < 600; ++k) {
        const st = B.st(); order.push(st.at);
        assert(!B.step(st.until - 1), 'nothing before its time');
        if (k === 1) { B.step(st.t0 + 500); const ch = vid.override.channels; assert(ch[1].cut && ch[1].cut.wipe === 8 && ch[1].cut.pos === 128, 'half way through its wipe in: ' + JSON.stringify(ch[1].cut)); }
        now = st.until; assert(B.step(now), 'on at its time'); await B.st().pending;
      }
      assert.strictEqual(order.slice(0, 8).join(''), '01201012', 'in order, box 3 every other loop, box 4 never: ' + order.slice(0, 12).join(''));
      assert(!order.includes(3), 'the skipped box never');
      assert(made >= 100 && made < 200, 'a band song each time its box came: ' + made);
      assert(!V.canUndo(), 'no undo steps');
      assert(B.st().log.length <= B.LOG, 'the log kept short');
      // a box's crawl, drawn by the chip along the bottom
      while (B.st().at !== 1) { now = B.st().until; B.step(now); await B.st().pending; }
      B.step(now + 1500); vid.step(70); const px = vid.rgba(); let above = 0;
      for (let x = 0; x < 320; ++x) { const k = (186 * 320 + x) * 4; above += px[k] > 200 && px[k + 1] > 200 && px[k + 2] < 80 ? 1 : 0; }
      assert(above === 320 && /MORE AFTER THIS/.test(B.crawl.text), 'the crawl on the picture');
      // music that cannot be made is passed over, and the boxes go on
      V.bandMake = async () => { throw new Error('the disk is full'); };
      for (let g = 0; g < 12 && !B.st().log.some(l => /PASSED OVER/.test(l)); ++g) { now = B.st().until; B.step(now); await B.st().pending; } // (the song made ahead is used first)
      assert(B.on() && B.st().log.some(l => /PASSED OVER/.test(l)), 'passed over, still on the air');
      for (let g = 0; g < 3; ++g) { now = B.st().until; assert(B.step(now), 'and on'); await B.st().pending; }
      // off the air: your song, the picture the song's again
      C.exec('vid.blocksAir'); assert(!B.on() && B.crawl === null && vid.override === null, 'off the air');
      assert.strictEqual(M.songJSON ? M.songJSON() : JSON.stringify(M.song), keep, 'your song back');
      C.exec('vid.view', { value: 0 });
    } finally { V.bandMake = make0; V.transport = tr0; if (B.on()) B.stop(); B.set(boxes0); H.frames(2); H.page('notes'); }
  };
  // Ad clips (roadmap 4.4): a box of BLOCKS as an ad, a moving clip of the chip's own parts
  T['vid: BLOCKS ads: a box set to AD plays a moving clip for a made-up business: two pictures, a wipe between them, its lines on cues, moved; on the air, and on both screens'] = async () => {
    const vid = V.vid, B = V.channel, S = window.S88Schema, boxes0 = JSON.parse(JSON.stringify(B.boxes())), keep = M.songJSON ? M.songJSON() : JSON.stringify(M.song), K = H.K;
    try {
      // ---- the ads are data the chip can play: valid channels and cues, lines that fit, no two alike
      assert(B.ADS.length >= 6 && new Set(B.adNames()).size === B.ADS.length, 'six ads or more, each its own name');
      for (const ad of B.ADS) {
        const song = Object.assign(JSON.parse(keep), { video: Object.assign(vid.defVideo(), { channels: ad.channels.map((c, i) => Object.assign(vid.defChannel(i), c)), cues: ad.cues }) });
        assert.deepStrictEqual(S.validate(song), [], ad.name + ': its channels and cues are a song\'s video');
        assert(ad.lines.length === 4 && ad.lines.every(l => l.split('/').length <= 2 && l.split('/').every(x => x.length >= 1 && x.length <= 24)), ad.name + ': four lines, each fitting');
        assert(ad.cues.filter(c => c.do === 'WORDS').length === 4 && ad.cues.some(c => c.do === 'WIPE IN') && ad.moves.length >= 3, ad.name + ': text on cues, a wipe, moves');
        assert(B.adMs(ad) >= 8000 && B.adMs(ad) <= 13000, ad.name + ': about ten seconds');
        // in time: the title, then the second picture wiped in over the first (each pixel one or the other), then each line
        const step = 60000 / ad.bpm / 4, at = st => B.adVideo(ad, st * step + 1);
        const v0 = at(4), vw = at(36), v3 = at(52), v4 = at(70);
        assert(v0.channels[2].text === ad.lines[0] && v0.channels[1].cut.pos === 0 && v0.channels[3].cut.pos === 256, ad.name + ': its title over its first picture');
        assert(vw.channels[1].cut.pos > 0 && vw.channels[1].cut.pos < 256 && vw.channels[3].cut.pos === 256 - vw.channels[1].cut.pos && vw.channels[3].edge.rev === 1 && vw.channels[1].edge.rev === 0, ad.name + ': half way through its wipe: ' + JSON.stringify([vw.channels[3].cut, vw.channels[1].cut]));
        assert(vw.channels[0].text === ad.lines[1] && v3.channels[0].text === ad.lines[2] && v4.channels[0].text === ad.lines[3], ad.name + ': its lines, a bar each');
        assert(v3.channels[3].cut.pos === 0 && v3.channels[1].cut.pos === 256, ad.name + ': the second picture alone');
        // it moves: something of a channel's place, size or turn differs a step into the title's entrance from where it rests
        const a = at(1).channels[2], r = at(20).channels[2];
        assert(['x', 'y', 'zoom', 'rotX', 'rotY', 'rotZ'].some(k => a[k] !== r[k]), ad.name + ': its title comes in moving');
        for (const v of [at(1), vw, v4]) for (const c of v.channels) assert(c.x >= -320 && c.x <= 320 && c.y >= -200 && c.y <= 200 && c.zoom >= 32 && c.zoom <= 1024 && Math.abs(c.rotX) <= 360 && Math.abs(c.rotY) <= 360 && Math.abs(c.rotZ) <= 360, ad.name + ': moved within the chip\'s ranges');
        // priced to the chip: away from its wipe and its lines' entrances, a frame's cycles or fewer (the full frame rate)
        for (const st of [20, 60, 78]) { vid.override = at(st); vid.step(2); const m = vid.meter(); assert(m.next <= m.budget, ad.name + ' at step ' + st + ': ' + Math.round(m.next / m.budget * 100) + '% of a frame'); }
        vid.override = null;
        assert.deepStrictEqual(JSON.stringify(at(ad.bars * 16 + 3).channels), JSON.stringify(at(3).channels), ad.name + ': round again when it is over');
      }
      // ---- a box made an ad: WORDS set to AD gives it an ad and the ad's length; THE AD picks another
      B.set([{ bg: 'PLASMA', text: 'HELLO', secs: 3, wipe: -1 }, { bg: 'STARS', text: 'SECOND', secs: 4, wipe: 8 }]);
      C.exec('vid.boxPick', { n: 1 }); C.exec('vid.boxKind', { n: 1, value: B.KINDS.indexOf('AD') });
      let b = B.boxes()[1]; assert(b.kind === 'AD' && B.adNames().includes(b.ad) && b.secs === Math.round(B.adMs(B.adOf(b)) / 1000) && b.len === 'SECONDS', 'an ad and its length: ' + JSON.stringify([b.ad, b.secs]));
      C.exec('vid.boxAd', { n: 1, value: 0 }); b = B.boxes()[1]; assert.strictEqual(b.ad, B.ADS[0].name, 'the first ad');
      const ad = B.adOf(b), step = 60000 / ad.bpm / 4;
      // the page: THE AD in place of the picture and the words' own controls; the ad playing on the picture while its box is picked
      C.exec('vid.view', { value: 5 }); K.lint.clear(); H.page('vid');
      assert(H.hit('vid.boxAd') && H.hit('vid.boxKind') && !H.hit('vid.boxText') && !H.hit('vid.boxBg') && !H.hit('vid.boxFont') && H.hit('vid.boxCrawl') && H.hit('vid.boxMusic') && H.hit('vid.boxSecs'), 'the ad\'s box');
      assert(H.texts.some(x => /^IT SAYS LUNAR LANES/.test(x.s)), 'what it says, read out');
      assert(vid.override && vid.override.channels[2].text === ad.lines[0], 'the ad on the picture, from its start');
      const said = []; const be = window.S88Vse.backend(), text0 = be.text; be.text = (i, tx) => { if (tx) said.push(tx); return text0.call(be, i, tx); };
      try {
        const sums = new Set(); vid.step(1);
        for (let k = 0; k < 40; ++k) { H.wait(250); H.frames(1); vid.step(1); sums.add(vid.checksum()); }
        assert(sums.size >= 30, 'a moving picture: ' + sums.size + ' different frames of 40');
        assert.deepStrictEqual(said.filter((x, i) => said.indexOf(x) === i && x !== ad.lines[0]).slice(0, 3), ad.lines.slice(1), 'the chip given its lines in order (its title it had): ' + said);
      } finally { be.text = text0; }
      assert.deepStrictEqual([...K.lint.keys()].filter(id => /^vid\.box/.test(id)), [], 'its text fits');
      // LO-RES: the same box
      C.exec('view.lores', { on: 1 }); H.frames(2);
      try { C.exec('lo.tab', { tab: 'more' }); C.exec('lo.card', { card: 'vid' }); C.exec('lo.view', { page: 'vid', v: 'blocks' }); H.frames(2);
        assert(window.S88V.lo.EXCLUDE['vid.boxAd'] === undefined && C.get('vid.boxAd'), 'LO-RES has THE AD');
      } finally { C.exec('lo.card', { card: '' }); C.exec('view.lores', { on: 0 }); H.frames(2); }
      // ---- on the air: the first box, then the ad from its start for its ten seconds (it cuts in), then round again
      C.exec('vid.boxMusic', { n: 0, value: B.musics().indexOf('SILENCE') }); C.exec('vid.boxMusic', { n: 1, value: B.musics().indexOf('SILENCE') });
      let now = H.K.now(); await B.start(now); assert(B.on() && B.st().at === 0, 'on the air');
      now = B.st().until; assert(B.step(now), 'the ad\'s turn'); await B.st().pending; assert.strictEqual(B.st().at, 1, 'box 2: the ad');
      const t0 = B.st().t0; assert.strictEqual(B.st().until - t0, b.secs * 1000, 'for its seconds');
      B.step(t0 + 4 * step); assert(vid.override.channels[2].text === ad.lines[0] && vid.override.channels[1].cut.pos === 0, 'its title, no wipe from the box before');
      B.step(t0 + 36 * step); assert(vid.override.channels[1].cut.pos > 0 && vid.override.channels[1].cut.pos < 256, 'its own wipe, half way');
      B.step(t0 + 70 * step); assert.strictEqual(vid.override.channels[0].text, ad.lines[3], 'its last line');
      vid.step(2); assert(vid.checksum() !== 0, 'on the picture');
      now = B.st().until; assert(B.step(now), 'and on'); await B.st().pending; assert.strictEqual(B.st().at, 0, 'the first box again');
      B.step(now + 500); assert(vid.override.channels[3].gen === 'PLASMA' && vid.override.channels[1].fader === 0, 'after an ad a box cuts in: no wipe from the ad\'s four channels');
      C.exec('vid.blocksAir'); assert(!B.on() && vid.override === null, 'off the air');
      // YOUR SONG on the air plays from its start, whatever section ARRANGE has chosen (PLAY goes from the chosen one)
      if (M.song.sections.length > 1) { C.exec('vid.boxMusic', { n: 0, value: B.musics().indexOf('YOUR SONG') }); window.S88State.U.arrange.at = M.song.sections.length - 1;
        await B.start(H.K.now()); await B.st().pending; assert.strictEqual(window.S88State.U.arrange.at, 0, 'YOUR SONG from section 1'); C.exec('vid.blocksAir'); C.exec('transport.stop'); }
      // the first rundown has an ad in it
      assert(B.first().some(q => q.kind === 'AD' && B.adNames().includes(q.ad)), 'a new machine\'s rundown: an ad');
      C.exec('vid.view', { value: 0 });
    } finally { if (B.on()) B.stop(); B.set(boxes0); H.frames(2); H.page('notes'); }
  };
  // Karaoke's live line and score (roadmap 4.1), with a microphone the test makes: tones on and off the singer's notes
  T['vid: karaoke SING ALONG: the microphone (the host\'s) against the singer\'s notes: a score, the live line over the pitch bars; no microphone, it says so'] = async () => {
    const start = V.clone(M.song), vid = V.vid, st0 = M.status, Host = window.S88Host, KA = window.S88App.kara, G = window.S88G;
    const tone = m => { const b = new Float32Array(2048), hz = 440 * Math.pow(2, (m - 69) / 12); for (let i = 0; i < b.length; ++i) b[i] = 0.2 * Math.sin(2 * Math.PI * hz * i / 48000) + 0.1 * Math.sin(4 * Math.PI * hz * i / 48000); return b; };
    let micOn = false, hears = null, opened = 0;
    try {
      // a singer: four notes and a rest in a bar, with words
      const song = V.clone(M.song), cur = song.tracks[0].cur | 0;
      song.tracks[0].patterns[cur] = Object.assign({}, song.tracks[0].patterns[cur], { len: 16, notes: [{ s: 0, n: 60, l: 3, v: 100, w: 'LA' }, { s: 3, n: 64, l: 3, v: 100, w: 'LA' }, { s: 6, n: 67, l: 3, v: 100, w: 'LA' }, { s: 9, n: 72, l: 3, v: 100, w: 'LA' }] });
      song.bpm = 120; V.setSong(JSON.stringify(song), 'A SINGER'); H.frames(2);
      const at = step => { M.status = { transport: { playing: true, posSteps: step }, cur: M.song.tracks.map(t => t.cur | 0), playStep: M.song.tracks.map(() => step), playPass: M.song.tracks.map(() => 0) }; };
      // off until KARAOKE is on; with no microphone it says so and stays off
      if (vid.kara(M.song).on) C.exec('vid.kara', {});
      assert(!C.can('vid.karaSing'), 'SING ALONG wants KARAOKE on');
      C.exec('vid.kara', {}); C.exec('vid.karaFrom', { value: 1 }); if (!vid.kara(M.song).bars) C.exec('vid.karaBars', {});
      { const K = window.S88K, say0 = K.say, said = []; K.say = m => { said.push(m); };
        try { await C.exec('vid.karaSing', {}); await H.tick(2); } finally { K.say = say0; }
        assert(!vid.singing() && said.some(x => /No microphone/.test(x)), 'no microphone: said, and off: ' + said); }
      // a microphone (the host's): opened by SING ALONG
      Host.use({ mic: async on => { micOn = !!on; if (on) opened++; return micOn; }, micRead: () => micOn && hears != null ? { buf: tone(hears), rate: 48000 } : null });
      await C.exec('vid.karaSing', {}); await H.tick(2);
      assert(vid.singing() && micOn && opened === 1 && KA.st.total === 0, 'singing: the microphone open, the score begun');
      // sung an octave down, on every note: 100; nothing scored in the rest
      const note = step => (M.song.tracks[0].patterns[M.song.tracks[0].cur | 0].notes.find(n => n.s <= step && n.s + n.l > step) || {}).n;
      const sing = step => { at(step); hears = note(step) != null ? note(step) - 12 : 50; H.wait(125); vid.step(1); };
      for (let step = 0; step < 12; ++step) sing(step);
      // the live line: its dots in the pitch bars' band, behind the now line (the last second of it), rising with the tune
      const pts = vid.singLine(Host.now(), 120).filter(p => !p.gap);
      assert(pts.length >= 8 && pts.every(p => p.hit && p.y > 98 && p.y < 134 && p.x >= 8 && p.x <= 84), 'the line in the band, behind now: ' + JSON.stringify(pts.map(p => [Math.round(p.x), Math.round(p.y)])));
      { const ys = pts.map(p => Math.round(p.y)), n = ys.length; assert(ys[n - 8] > ys[n - 5] && ys[n - 5] > ys[n - 1] && pts[n - 1].x > pts[0].x, 'rising with the tune, newest at the right: ' + ys); }
      { const G0 = G.fill, cols = []; G.fill = (x, y, w, h, c) => { cols.push(c); }; try { vid.drawSing(0, 0, 640, 400); } finally { G.fill = G0; }
        assert(cols.length >= 9 && cols.slice(0, -1).every(c => c === 'ok') && cols[cols.length - 1] === 'white', 'drawn: green dots, the newest marked: ' + cols); }
      for (let step = 12; step < 16; ++step) sing(step);
      assert.strictEqual(KA.st.total, 12, 'a moment for each step of a note, none for the rest: ' + KA.st.total);
      assert.strictEqual(KA.pct(), 100, 'on every note (an octave down): 100');
      // a second pass a semitone and a half flat: the score halves, the line red there
      for (let step = 0; step < 12; ++step) { at(step); hears = note(step) - 1.5; H.wait(125); vid.step(1); }
      assert.strictEqual(KA.pct(), 50, 'half on, half off: 50'); assert(KA.st.last && !KA.st.last.hit && KA.off(KA.st.last.m, KA.st.last.target) < 0, 'flat now');
      // on the page: the button lit, the score beside it, and the line drawn over the picture (green on, red off)
      const fills = []; const fill0 = G.fill; G.fill = (x, y, w, h, c) => { if (c === 'ok' || c === 'rec') fills.push([x, y, c]); return fill0(x, y, w, h, c); };
      H.statusPatch = { transport: { playing: true, posSteps: 11 }, cur: M.song.tracks.map(t => t.cur | 0), playStep: M.song.tracks.map(() => 11), playPass: M.song.tracks.map(() => 0) }; // (the screen's frames ask the engine: playing)
      C.exec('vid.view', { value: 1 }); H.page('vid');
      const pic = H.hit('vid.pic');
      // (the harness has no canvas for the picture, so the page's picture() stops before the line: the line's own drawing, where the picture is)
      try { vid.drawSing(pic.x, pic.y, pic.w, pic.h); } finally { G.fill = fill0; H.statusPatch = null; }
      assert(H.hit('vid.karaSing') && H.texts.some(x => /^SCORE \d+ · FLAT$/.test(x.s)), 'SING ALONG and its score: ' + H.texts.filter(x => /SCORE/.test(x.s)).map(x => x.s));
      { const on = fills.filter(f => f[0] >= pic.x && f[0] <= pic.x + pic.w && f[1] >= pic.y + pic.h * 98 / 200 - 4 && f[1] <= pic.y + pic.h * 134 / 200 + 4);
        assert(on.length >= 8 && on.every(f => f[2] === 'rec'), 'the live line where the picture is, in the bars\' band, red while flat: ' + on.length + ' dots'); }
      // LO-RES: SING ALONG with its score
      C.exec('view.lores', { on: 1 }); H.frames(2);
      try { C.exec('lo.tab', { tab: 'more' }); C.exec('lo.card', { card: 'vid' }); C.exec('lo.view', { page: 'vid', v: 'setup' }); H.frames(2);
        assert(window.S88V.lo.pages.find(p => p.key === 'vid').views.find(v => v.key === 'setup').covers.includes('vid.karaSing'), 'LO-RES SETUP has SING ALONG');
      } finally { C.exec('lo.card', { card: '' }); C.exec('view.lores', { on: 0 }); H.frames(2); }
      // stopped: nothing scored; off: the microphone closed
      { const n = KA.st.total; M.status = { transport: { playing: false } }; vid.step(3); assert.strictEqual(KA.st.total, n, 'stopped: no score kept'); }
      await C.exec('vid.karaSing', {}); await H.tick(2); assert(!vid.singing() && !micOn, 'off: the microphone closed');
      assert.strictEqual(vid.singLine(Host.now(), 120).length, 0, 'and no line');
    } finally { H.statusPatch = null; if (vid.singing()) await vid.sing(false); Host.use({ mic: () => Promise.resolve(false), micRead: () => null }); M.status = st0 || { transport: { playing: false } }; vid.step(1); V.setSong(JSON.stringify(start), 'BACK'); H.frames(2); H.page('notes'); }
  };
  T['vid: the chip is reached only through its interface (os/video/vse.js): no other file touches its module, and a backend of the calls drives it'] = async () => {
    const { V } = H, vid = V.vid, X = window.S88Vse;
    // nothing on the screen's side but os/video/vse.js knows the module's functions or its memory
    const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : /\.js$/.test(e.name) ? [path.join(d, e.name)] : []);
    const bad = walk(path.join(UI, 'os')).filter(f => !/os\/video\/vse\.js$/.test(f) && /_vse_|\bVSE88\b|vse88\.js/.test(fs.readFileSync(f, 'utf8'))).map(f => path.relative(UI, f));
    assert.deepStrictEqual(bad, [], 'only os/video/vse.js reaches the chip\'s module');
    // a port's backend: the same calls, in plain values; the driver runs the song's video on it unchanged
    const real = X.backend(), seen = {}, wipes = ['CUT'];
    const fake = { start: (f, w) => { seen.start = [f, w]; return w ? { w: 384, h: 216 } : { w: 320, h: 200 }; }, tick: () => { seen.tick = (seen.tick | 0) + 1; return true; },
      stats: () => ({ cost: 1, next: 1, budget: 2, drawn: 1, frame: 1, vram: 1 }), rgba: () => new Uint8Array(320 * 200 * 4), checksum: () => 7, opacity: () => 0, note: () => -1,
      wipeCount: () => 1, wipeFamilies: () => 1, wipeFamily: () => 0, wipeName: i => wipes[i] || '', familyName: () => 'CLASSIC', wipeIcon: (i, w, h) => new Uint8Array(w * h), clip: () => 0 };
    for (const k of ['set', 'master', 'text', 'title', 'crawl', 'cart', 'pitch', 'noteOn', 'noteOff', 'allOff']) fake[k] = (...a) => { (seen[k] = seen[k] || []).push(a); };
    try {
      X.use(fake);
      C.exec('vid.text', { ch: 0, value: 'PORTED' }); C.exec('vid.gen', { ch: 0, value: vid.GENS.indexOf('WORDS') });
      C.exec('vid.fps', { value: 1 }); vid.step(2);
      assert(seen.start && seen.start[0] === 25 && seen.tick >= 2, 'started and ticked through the interface');
      assert(seen.set && seen.set.some(a => a[0] === 0 && a[1] === X.P.GEN && a[2] === vid.GENS.indexOf('WORDS')), 'a channel\'s source as a parameter');
      assert(seen.text && seen.text.some(a => a[0] === 0 && a[1] === 'PORTED'), 'its words as a string, not the chip\'s memory');
      assert.strictEqual(vid.checksum(), 7, 'read back from the backend');
    } finally { X.use(real); C.exec('vid.fps', { value: 0 }); vid.step(1); }
    assert(vid.ready() && vid.checksum() !== 7, 'the chip back');
  };
  T['vid: WORDS broadcast presets choose cartridge faces and keep the title through undo'] = async () => {
    const vid=V.vid, before=V.clone(M.song), cart=vid.cartIn();
    try {
      await C.exec('song.init',{}, {confirmed:true});
      vid.setCart(true);
      C.exec('vid.gen',{ch:0,value:vid.GENS.indexOf('WORDS')});
      C.exec('vid.text',{ch:0,value:'Late Show'});
      C.exec('vid.view',{value:6}); C.exec('vid.sel',{ch:0}); H.page('vid');
      const start=JSON.stringify(M.song);
      for (const [j,[font,look]] of [['NEWS','SOLID'],['SPORT','CHROME'],['TECHNO','CHROME'],['SCRIPT','SOLID']].entries()) {
        H.clickId('vid.preset'+(4+j)); H.frames(1);
        const c=vid.chan(M.song,0);
        assert.deepStrictEqual([c.text,c.font,c.look],['Late Show',font,look]);
        assert.strictEqual(c.k.length,8);
        assert.deepStrictEqual(S.validate(M.song),[]);
        V.undo(); H.frames(1);
        assert.strictEqual(JSON.stringify(M.song),start);
      }
      vid.setCart(false);
      C.exec('vid.preset',{ch:0,k:4});
      assert(!vid.cartIn());
      assert(vid.cartMissing(M.song).includes('NEWS'));
    } finally { vid.setCart(cart); V.setSong(JSON.stringify(before),'WORDS'); }
  };
  T['vid: TYPE CARTRIDGE 1: eight faces more for WORDS, drawn by the chip; out of the slot they are SANS, and the song says so'] = async () => {
    const vid = V.vid, K = window.S88K, say0 = K.say, said = [];
    vid.useFactory(require(path.join(UI, 'vse88.js'))); vid.wasmBinary = fs.readFileSync(path.join(UI, 'vse88.wasm'));
    H.page('vid'); await vid.load(); await H.tick(3); assert(vid.ready(), 'the chip');
    K.say = m => { said.push(m); return say0(m); };
    const pic = font => { C.exec('vid.font', { ch: 0, value: vid.FONTS.indexOf(font) }); H.frames(1); vid.step(5); const px = vid.rgba(); let h = 2166136261; for (let i = 0; i < px.length; i += 7) h = Math.imul(h ^ px[i], 16777619) >>> 0; return h; };
    try {
      assert.strictEqual(vid.DISK.first, 12, 'the ROM\'s four and the cartridge\'s eight, before the disk\'s');
      C.exec('vid.gen', { ch: 0, value: vid.GENS.indexOf('WORDS') }); C.exec('vid.text', { ch: 0, value: 'NEWS AT 11' });
      // (held still, alone: SOLID does not bob, speed 0 does not turn, the soloed channel the only one)
      C.exec('vid.look', { ch: 0, value: vid.LOOKS.indexOf('SOLID') }); C.exec('vid.speed', { ch: 0, value: 0 }); if (!vid.get(M.song, 0, 'solo')) C.exec('vid.solo', { ch: 0 });
      const sans = pic('SANS'), seen = new Set([sans]);
      for (const f of vid.FONTS.slice(vid.CART.first)) { const h = pic(f); assert(!seen.has(h), f + ' draws its own letters'); seen.add(h); }
      assert(vid.cartIn(), 'in, at first');
      const news = pic('NEWS');
      C.exec('vid.cart'); H.frames(1);
      assert(!vid.cartIn() && vid.cartMissing(M.song).join() === 'NEWS', 'out: the song wants NEWS');
      vid.step(5); const px = vid.rgba(); let h = 2166136261; for (let i = 0; i < px.length; i += 7) h = Math.imul(h ^ px[i], 16777619) >>> 0;
      assert(h === sans && h !== news, 'out of the slot, NEWS is drawn as SANS');
      assert(said.some(m => /TYPE CARTRIDGE 1 \(NEWS\)\. It is out/.test(m)), 'the song says so: ' + said.join(' | '));
      assert.strictEqual(vid.chan(M.song, 0).font, 'NEWS', 'and keeps its face');
      C.exec('vid.view', { value: 1 }); H.page('vid'); assert(H.hit('vid.cart') && H.hit('vid.cartSlot'), 'the slot on SETUP');
      assert(H.texts.some(x => /THIS SONG WANTS IT: NEWS/.test(x.s)), 'the slot says the song wants it');
      C.exec('vid.cart'); H.frames(1); assert(vid.cartIn() && pic('NEWS') === news, 'back in: NEWS again');
    } finally { K.say = say0; if (!vid.cartIn()) vid.setCart(true); H.frames(1); H.page('notes'); }
  };
  T['vid: WORDS shows the words a track sings with nothing set: the sent track, the one singing, the first with words; stopped, the picked track\'s first line; typed words come first (HI-RES and LO-RES), cleared, the track\'s again; saved, one undo each'] = async () => {
    const start = V.clone(M.song), vid = V.vid, st0 = M.status, sp0 = Object.assign({}, M.speechNow), S = window.S88Schema;
    const play = step => { M.status = { transport: { playing: true, posSteps: step }, cur: M.song.tracks.map(t => t.cur | 0), playStep: M.song.tracks.map(() => step), playPass: M.song.tracks.map(() => 0) }; };
    const sing = (song, t, words) => { const cur = song.tracks[t].cur | 0; song.tracks[t].patterns[cur] = Object.assign({}, song.tracks[t].patterns[cur], { notes: words.map((w, k) => ({ s: k * 4, n: 60, l: 3, v: 100, w })) }); };
    try {
      // a new song: no video, no track sent anywhere; the third track sings
      const song = V.clone(M.song); delete song.video;
      song.tracks.forEach(tr => { tr.vid = 0; tr.patterns = tr.patterns.map(p => Object.assign({}, p, { notes: (p.notes || []).map(n => { const m = Object.assign({}, n); delete m.w; return m; }) })); });
      sing(song, 2, ['ONE', 'TWO', 'THREE', 'FOUR']); V.setSong(JSON.stringify(song), 'WORDS'); H.frames(2);
      Object.keys(M.speechNow).forEach(k => delete M.speechNow[k]);
      assert.strictEqual(vid.chan(M.song, 0).gen, 'WORDS', 'channel 1 is WORDS');
      assert.strictEqual(vid.wordsTrack(M.song, 0, false), 2, 'the track with words, picked');
      assert.strictEqual(vid.wordsHint(M.song, 0), 'FROM ' + M.song.tracks[2].name.toUpperCase(), 'the empty field names it');
      play(5); assert.strictEqual(vid.textOf(M.song, 0, true, 0), 'TWO', 'playing: the word sung now');
      play(13); assert.strictEqual(vid.textOf(M.song, 0, true, 0), 'FOUR', 'and on');
      const u0 = window.S88State.U.track; V.selectTrack(0);
      assert.strictEqual(vid.textOf(M.song, 0, false, 0), 'ONE TWO THREE FOUR', 'stopped: the first line of the words');
      // a second track with words: the first, until the second is the one singing
      { const s2 = V.clone(M.song); sing(s2, 1, ['LA', 'LA', 'LA', 'LA']); V.setSong(JSON.stringify(s2), 'WORDS 2'); H.frames(1); }
      // stopped: the picked track's first line; a picked track without words, the first with words
      V.selectTrack(2); assert.strictEqual(vid.textOf(M.song, 0, false, 0), 'ONE TWO THREE FOUR', 'stopped: the picked track\'s first line');
      assert.strictEqual(vid.wordsHint(M.song, 0), 'FROM ' + M.song.tracks[2].name.toUpperCase(), 'and the empty field names it');
      V.selectTrack(1); assert.strictEqual(vid.textOf(M.song, 0, false, 0), 'LA LA LA LA', 'another picked: its line');
      V.selectTrack(0); assert.strictEqual(vid.textOf(M.song, 0, false, 0), 'LA LA LA LA', 'one without words picked: the first with words');
      { const long = V.clone(M.song); sing(long, 2, ['WHERE', 'THE', 'RIVER', 'BENDS', 'AND', 'TURNS', 'AGAIN']); V.setSong(JSON.stringify(long), 'WORDS LONG'); H.frames(1);
        V.selectTrack(2); assert.strictEqual(vid.textOf(M.song, 0, false, 0), 'WHERE THE RIVER BENDS AND', 'a long verse: its first line only'); }
      { const back = V.clone(M.song); sing(back, 2, ['ONE', 'TWO', 'THREE', 'FOUR']); V.setSong(JSON.stringify(back), 'WORDS 2B'); H.frames(1); }
      V.selectTrack(u0 | 0);
      play(5); assert.strictEqual(vid.wordsTrack(M.song, 0, true), 1, 'two with words: the first');
      M.speechNow.t = 2; M.speechNow.word = 'two'; assert.strictEqual(vid.textOf(M.song, 0, true, 0), 'TWO', 'the one singing now');
      Object.keys(M.speechNow).forEach(k => delete M.speechNow[k]);
      // a track sent to the channel with words comes first; one without words does not
      C.exec('vid.from', { ch: 0, value: 3 }); assert.strictEqual(vid.wordsTrack(M.song, 0, true), 2, 'the sent track, with words');
      C.exec('vid.from', { ch: 0, value: 1 }); assert.strictEqual(vid.wordsTrack(M.song, 0, true), 1, 'the sent track has none: the singer');
      // tracks change: the words gone from one, the other is picked; none, nothing
      { const s3 = V.clone(M.song); sing(s3, 1, []); V.setSong(JSON.stringify(s3), 'WORDS 3'); H.frames(1); }
      play(5); assert.strictEqual(vid.textOf(M.song, 0, true, 0), 'TWO', 'the words moved to the track that has them');
      { const s4 = V.clone(M.song); sing(s4, 2, []); V.setSong(JSON.stringify(s4), 'WORDS 4'); H.frames(1); }
      assert.strictEqual(vid.wordsTrack(M.song, 0, true), -1, 'no words: none'); assert.strictEqual(vid.wordsHint(M.song, 0), 'NO WORDS YET');
      { const s5 = V.clone(M.song); sing(s5, 2, ['ONE', 'TWO', 'THREE', 'FOUR']); V.setSong(JSON.stringify(s5), 'WORDS 5'); H.frames(1); }
      // typed on HI-RES: they come first, in one undo step; saved
      M.status = st0 || { transport: { playing: false } };
      C.exec('vid.view', { value: 0 }); C.exec('vid.sel', { ch: 0 }); H.page('vid');
      const h0 = window.S88Doc.history.length;
      H.clickId('vid.text0'); H.type('HELLO'); H.key('Enter');
      assert.strictEqual(M.song.video.channels[0].text, 'HELLO', 'typed'); assert.strictEqual(window.S88Doc.history.length, h0 + 1, 'one undo step');
      play(5); assert.strictEqual(vid.textOf(M.song, 0, true, 0), 'HELLO', 'typed words over the track\'s');
      assert.strictEqual(JSON.parse(JSON.stringify(M.song)).video.channels[0].text, 'HELLO', 'saved in the song'); assert.deepStrictEqual(S.validate(M.song), [], 'valid');
      V.undo(); assert.strictEqual(vid.textOf(M.song, 0, true, 0), 'TWO', 'undone: the track\'s again');
      V.redo && V.redo();
      // cleared on LO-RES: the track's words again
      M.status = st0 || { transport: { playing: false } };
      if (!vid.get(M.song, 0, 'text')) C.exec('vid.text', { ch: 0, value: 'HELLO' });
      C.exec('view.lores', { on: 1 }); H.frames(2);
      try { C.exec('lo.tab', { tab: 'more' }); C.exec('lo.card', { card: 'vid' }); C.exec('lo.view', { page: 'vid', v: 'chan' }); H.frames(2);
        // (the layer's rows run past the screen: the card scrolled until the WORDS field is in sight)
        let f = null; U.lo.scr['lo.vd.chan'] = { y: 0, v: 0 };
        for (let k = 0; k < 40 && !f; ++k) { H.frames(1); f = H.K.hits.find(h => h.cmd === 'vid.text' && h.h >= 12); if (!f) U.lo.scr['lo.vd.chan'].y += 20; }
        assert(f, 'LO-RES: the WORDS field');
        const [x, y] = H.center(f); H.click(x, y); for (let k = 0; k < 8; ++k) H.key('Backspace'); H.key('Enter');
        assert.strictEqual(vid.get(M.song, 0, 'text'), '', 'LO-RES: cleared');
      } finally { C.exec('lo.card', { card: '' }); C.exec('view.lores', { on: 0 }); H.frames(2); }
      play(9); assert.strictEqual(vid.textOf(M.song, 0, true, 0), 'THREE', 'empty: the track\'s words');
    } finally { M.status = st0 || { transport: { playing: false } }; Object.keys(M.speechNow).forEach(k => delete M.speechNow[k]); Object.assign(M.speechNow, sp0); vid.step(1); V.setSong(JSON.stringify(start), 'BACK'); H.frames(2); H.page('notes'); }
  };
  T['vid: a channel turned in depth (43.19): TILT, TURN, SPIN and DEPTH on MOTION\'s CHANNEL (MOVE on its card), the chip\'s DVE; a clip\'s colour cycling sent alone; CLIP\'s STEP'] = async () => {
    const vid = V.vid, X = window.S88Vse, start = V.clone(M.song);
    vid.useFactory(require(path.join(UI, 'vse88.js'))); vid.wasmBinary = fs.readFileSync(path.join(UI, 'vse88.wasm'));
    H.page('vid'); await vid.load(); await H.tick(3); assert(vid.ready(), 'the chip');
    const pic = () => { vid.step(1); const px = vid.rgba(); let h = 2166136261; for (let i = 0; i < px.length; i += 5) h = Math.imul(h ^ px[i], 16777619) >>> 0; return h; };
    try {
      // the TEST CARD held still on channel 1, alone
      C.exec('vid.clipTest', { slot: 0 }); C.exec('vid.gen', { ch: 0, value: vid.GENS.indexOf('CLIP') }); C.exec('vid.clip', { ch: 0, value: 0 });
      C.exec('vid.fader', { ch: 0, value: 255 }); C.exec('vid.speed', { ch: 0, value: 0 }); if (!vid.get(M.song, 0, 'solo')) C.exec('vid.solo', { ch: 0 });
      C.exec('vid.view', { value: 0 }); C.exec('vid.sel', { ch: 0 }); H.page('vid');
      // MOVE on its card opens MOTION's CHANNEL on it: its place, size and turn as bars, a drag on the picture moves it
      assert(H.hit('vid.move0'), 'MOVE on the card'); H.clickId('vid.move0'); H.frames(1);
      assert.deepStrictEqual([vid.VIEWS[vid.ui().view], window.S88App.motion.ui().tab, vid.ui().sel], ['MOTION', 'CHANNEL', 0], 'MOTION, CHANNEL, channel 1');
      for (const id of ['x', 'y', 'zoom', 'eye', 'rotX', 'rotY', 'rotZ']) assert(H.hit('motion.layer.' + id), 'on MOTION\'s CHANNEL: ' + id);
      { const st = H.hit('motion.stage'), u0 = window.S88Doc.history.length; H.drag(st.x + st.w / 2, st.y + st.h / 2, st.x + st.w / 2 + st.w / 8, st.y + st.h / 2, 6);
        assert.deepStrictEqual([vid.get(M.song, 0, 'x'), vid.get(M.song, 0, 'y'), window.S88Doc.history.length - u0], [Math.round(vid.W / 8), 0, 1], 'a drag on the picture moved it, one undo step'); V.undo(); }
      H.frames(1); assert(!C.can('motion.home', { ch: 0 }), 'RESET: nothing to reset');
      C.exec('motion.tab', { key: 'SCENE' }); C.exec('vid.view', { value: 0 }); H.page('vid');
      assert.deepStrictEqual([0, 1, 2].map(k => vid.get(M.song, 0, ['rotX', 'rotY', 'rotZ'][k])).concat([vid.get(M.song, 0, 'eye')]), [0, 0, 0, 256], 'flat, the eye at 256, as a channel starts');
      const flat = pic(), cost0 = vid.meter().cost;
      // degrees in the song, 1024ths in the chip (DV.deg's rule); a whole turn is none
      assert.deepStrictEqual([0, 1, 45, 90, -90, 360].map(vid.turn), [0, 3, 128, 256, -256, 1024], 'degrees to 1024ths of a turn');
      C.exec('vid.rotY', { ch: 0, value: 40 }); const turned = pic();
      assert(turned !== flat, 'ROT Y turns the picture');
      assert(vid.meter().cost > cost0, 'a turned channel costs more: ' + cost0 + ' to ' + vid.meter().cost);
      C.exec('vid.eye', { ch: 0, value: 100 }); assert(pic() !== turned, 'EYE nearer: deeper');
      C.exec('vid.rotY', { ch: 0, value: 0 }); assert.strictEqual(pic(), flat, 'back flat, EYE changes nothing');
      C.exec('vid.rotZ', { ch: 0, value: 360 }); assert.strictEqual(pic(), flat, 'a whole turn about Z is none');
      C.exec('vid.rotZ', { ch: 0, value: 90 }); C.exec('vid.rotX', { ch: 0, value: -30 }); assert(pic() !== flat, 'spun and tipped');
      C.exec('vid.rotX', { ch: 0, value: 999 }); assert.strictEqual(vid.get(M.song, 0, 'rotX'), 360, 'held to a turn');
      // the card's numbers at their widest still fit their fields
      { const K = window.S88K; C.exec('vid.env', { ch: 0 }); for (const [id, v] of [['vid.rotX', -360], ['vid.rotY', -360], ['vid.rotZ', -360], ['vid.eye', 1024], ['vid.a', 120], ['vid.d', 120], ['vid.s', 255], ['vid.r', 120]]) C.exec(id, { ch: 0, value: v });
        K.lint.clear(); H.page('vid'); assert.deepStrictEqual([...K.lint.values()].map(l => l.id + ' ' + l.text + ' ' + l.need + '>' + l.have), [], 'nothing overflows');
        for (const id of ['vid.rotY', 'vid.a', 'vid.d', 'vid.s', 'vid.r']) C.exec(id, { ch: 0, value: id === 'vid.s' ? 200 : 0 }); C.exec('vid.env', { ch: 0 }); }
      assert.deepStrictEqual(S.validate(M.song), [], 'valid with its turns');
      for (const k of ['rotX', 'rotZ']) C.exec('vid.' + k, { ch: 0, value: 0 }); C.exec('vid.eye', { ch: 0, value: 256 });
      assert.strictEqual(pic(), flat, 'all back: as it was');
      // colour cycling: the clip's ranges changed, its frames not, sends the cycling alone; the still frame then moves
      const real = X.backend(), calls = [];
      const spy = new Proxy(real, { get: (t, k) => { const f = t[k]; if (k === 'clip' || k === 'cycle') return (...a) => { calls.push(k); return f.apply(t, a); }; return typeof f === 'function' ? f.bind(t) : f; } });
      X.use(spy);
      try {
        assert.strictEqual(pic(), pic(), 'still, no cycling');
        M.song.video.clips[0] = Object.assign({}, M.song.video.clips[0], { cycle: [{ lo: 1, hi: 8, rate: 30, beat: 0, rev: 0, on: 1 }] });
        const a = pic(), b = pic();
        assert.deepStrictEqual(calls, ['cycle'], 'its cycling alone into the chip: ' + calls.join());
        assert(a !== b, 'the colours turn round, frame by frame');
        M.song.video.clips[0] = Object.assign({}, M.song.video.clips[0], { cycle: [] }); pic();
        assert.strictEqual(pic(), flat, 'no ranges: the frame as it was');
      } finally { X.use(real); }
      // CLIP's STEP: NOTES turns a page a note; PITCH picks the frame by the note; RANDOM leaves it as it is
      const step = vid.KNOBS.CLIP.findIndex(d => d.label === 'STEP');
      assert.strictEqual(step, 7, 'STEP is CLIP\'s eighth setting');
      C.exec('vid.speed', { ch: 0, value: 64 }); C.exec('vid.knob', { ch: 0, j: 7, value: 1 }); pic();
      const n0 = pic(); assert.strictEqual(pic(), n0, 'NOTES: no note, no page turned');
      vid.noteOn(0, 60, 100); assert(pic() !== n0, 'a note turns a page');
      C.exec('vid.knob', { ch: 0, j: 7, value: 2 }); vid.noteOn(0, 48, 100); const c3 = pic(); vid.noteOn(0, 49, 100); const cs3 = pic(); vid.noteOn(0, 48, 100);
      assert(c3 !== cs3 && pic() === c3, 'PITCH: C3 the first frame, C#3 the second');
      C.exec('vid.random', { ch: 0 }); assert.strictEqual(vid.knobs(M.song, 0)[7], 2, 'RANDOM keeps STEP');
      { const K = window.S88K; C.exec('vid.view', { value: 6 }); K.lint.clear(); H.page('vid');
        assert(H.hit('vid.knobP7') && ![...K.lint.values()].length, 'STEP on CLIP\'s page, and it all fits'); C.exec('vid.view', { value: 0 }); }
    } finally { V.setSong(JSON.stringify(start), 'BACK'); H.frames(2); H.page('notes'); }
  };
  return T;
};
