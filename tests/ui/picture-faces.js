// AN EFFECT'S PICTURE AS ITS FACE (docs/PICTURES.md, docs/HIG.md 14): on HI-RES and LO-RES MIX an insert whose effect has
// a picture shows it where its SETTING cube was, for one effect of each kind (ECHO's taps, ZDF FILTER's response, an SPL
// effect's own, COMPRESSOR's transfer, TREMOLO's cycle, WIDER's field): it draws with every lint clean; a drag of its
// point changes the insert's settings in one undo step and the point follows the pointer; EXPAND lays the cube over the
// page with the picture large beside it and closes with the song as it was; under SMOOTH the lints hold and the curves are
// stroked; a recorded path moves the picture while the song plays. Then the built-ins' table (M.FX_PICTURE) against
// their SPL twins, and the SPL editor's preview.
'use strict';
const fs = require('fs'), path = require('path');
module.exports = (H, assert) => {
  const { M, K, V, U } = H, C = window.S88C, Doc = window.S88Doc, A = window.S88App, E = window.S88Effect;
  const T = {};
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  const textLint = () => { const G = window.S88G; G.texts = []; G.clips = []; H.frames(1); const x = G.texts; G.texts = null; return K.textCheck(x, K.hits); };
  const steps = () => Doc.history.length;
  const t = 1;
  /** one insert alone on track t: a built-in by its type, or an SPL effect (USER) by its file */
  const put = async (type, file) => {
    while (V.inserts(M.song.tracks[t]).length) C.exec('insert.remove', { t, slot: 0 });
    if (!file) { C.exec('insert.add', { t, type }); return; }
    const page = U.page; H.page('design'); V.selectTrack(t);
    const o = await A.splOpen('effects/' + file), r = await A.splRun(o.src); assert(r.ok, r.error);
    const n0 = A.inserts(M.song.tracks[t]).length; C.exec('design.use'); H.frames(1);
    assert(A.inserts(M.song.tracks[t]).length > n0, file + ': on the track'); void page;
  };
  const P = () => { const x = M.song.tracks[t].inserts[0]; return [0, 1, 2, 3].map(k => C.bind('insert.param', { t, slot: 0, k }).get()); void x; };
  /** the face's drag: from the point, by dx, dy; the settings its handles move change, one undo step; the point under the pointer */
  const drag = (id, what, dx, dy) => {
    H.frames(2); const pt = H.hit(id + '.pt'); assert(pt, what + ': the point'); const [px, py] = H.center(pt), p0 = P(), n = steps();
    H.drag(px, py, px + dx, py + dy, 6); H.frames(2);
    const p1 = P(); assert.notDeepStrictEqual(p1, p0, what + ': the drag moved its settings: ' + p0 + ' to ' + p1);
    assert.strictEqual(steps(), n + 1, what + ': the drag is one undo step');
    const q = H.hit(id + '.pt'), [qx, qy] = H.center(q), box = K.picture.state(id).box;
    const x = M.song.tracks[t].inserts[0], pic = A.fxPicture(M.song, x, x.type === 'USER' ? V.effectRead(V.insertBadge(x).program) : null);
    // (the point stands where its values are: within half a place of a list, a hundredth of a knob, of the pointer)
    const tol = Math.max(...pic.hs.map(h => { const n = h.ax.n || 100; return box.w / Math.max(1, n) / 2 + 3; }));
    if (dx) assert(Math.abs(qx - (px + dx)) <= tol, what + ': the point follows the pointer across: ' + qx + ' for ' + (px + dx) + ' (' + tol.toFixed(1) + ')');
    if (dy) assert(Math.abs(qy - (py + dy)) <= tol, what + ': the point follows the pointer up: ' + qy + ' for ' + (py + dy) + ' (' + tol.toFixed(1) + ')');
    V.undo(); H.frames(1); assert.deepStrictEqual(P(), p0, what + ': undone');
  };
  /** the face's data while the song plays its automation: it moves */
  const plays = async (id, what) => {
    C.exec('insert.path', { t, slot: 0, places: [{ x: 0, y: 0, z: 0, t: 0 }, { x: 127, y: 127, z: 127, t: 800 }] }); H.frames(1);
    const seen = new Set(), pts = new Set(), here = () => { const q = H.hit(id + '.pt'); return q ? q.x + ',' + q.y : ''; };
    H.frames(2); const d0 = JSON.stringify(K.picture.state(id).data), p0 = here(); C.exec('transport.play'); H.frames(2);
    // (playing, no step heard yet: the settings as stored, not the lanes' first step)
    if (A.playStep(t) == null) { assert.strictEqual(JSON.stringify(K.picture.state(id).data), d0, what + ': no step yet, the stored settings drawn'); assert.strictEqual(here(), p0, what + ': no step yet, the point at them'); }
    try { for (let i = 0; i < 40 && (seen.size < 2 || pts.size < 2); ++i) { await H.tick(2); H.frames(2); const d = K.picture.state(id).data; if (d) seen.add(JSON.stringify(d).slice(0, 4000)); pts.add(here()); } }
    finally { C.exec('transport.stop'); await H.tick(1); }
    assert(seen.size >= 2, what + ': the recorded path moves the picture while the song plays (' + seen.size + ' seen)');
    assert(pts.size >= 2, what + ': and its point with it, as the cube\'s does'); V.undo(); H.frames(1);
  };
  const KINDS = [['ECHO', null, 'taps', 30, -20], ['ZDF FILTER', 'zdf-filter', 'response', 30, -20], ['COMPRESSOR', null, 'transfer', -30, 20], ['TREMOLO', null, 'cycle', 30, -20], ['WIDER', null, 'field', 0, -10]];
  T['picture faces: on HI-RES MIX each kind (ECHO, ZDF FILTER, COMPRESSOR, TREMOLO, WIDER) is the insert\'s face: the lints hold, a drag one undo step with the point under the pointer, EXPAND the cube with the picture large and back with the song as it was, a recorded path moves it playing'] = async () => {
    const start = V.clone(M.song), t0 = U.track;
    try {
      for (const [type, file, kind, dx, dy] of KINDS) {
        V.setSong(V.clone(start)); await put(type, file); V.selectTrack(t); U.cubeView = {}; U.cubeSel = {}; U.cubeFocus = null; U.mix.slot = 0; H.page('mix'); C.exec('mix.view', { v: 0 }); H.frames(3);
        const st = K.picture.state('mx.fx'); assert(st && st.m && st.m.step === 'full' && H.hit('mx.fx.pt'), type + ': the picture is the face: ' + JSON.stringify(st && st.m));
        assert(st.data && st.data.kind === kind && st.m.read === 2, type + ': its ' + kind + ' measured and drawn 2 px');
        assert(!H.hit('mx.fx.xy'), type + ': no cube on the face'); assert(H.hit('mx.fx.expand'), type + ': EXPAND at its corner');
        lints('MIX, ' + type + '\'s picture'); assert.deepStrictEqual(textLint(), [], type + ': the text lint');
        drag('mx.fx', type, dx, dy);
        const song0 = JSON.stringify(M.song); H.clickId('mx.fx.expand'); H.frames(2); assert.strictEqual(U.cubeFocus, 'mx.fx', type + ': EXPAND lays the cube over the page');
        const big = K.picture.state('mx.fx.fx.pic'); assert(big && big.data && big.data.kind === kind && big.box.w >= 150, type + ': the picture large beside the cube: ' + JSON.stringify(big && big.box));
        assert(H.hit('mx.fx.rec') || H.hit('mx.fx.wander'), type + ': REC and WANDER there');
        lints('MIX, ' + type + '\'s cube laid over the page'); assert.deepStrictEqual(textLint(), [], type + ': the text lint laid over');
        H.key('Escape'); H.frames(1); assert.strictEqual(U.cubeFocus, null, type + ': Escape closes it'); assert.strictEqual(JSON.stringify(M.song), song0, type + ': the song as it was');
        await plays('mx.fx', type);
      }
    } finally { U.cubeFocus = null; V.setSong(start); V.selectTrack(t0); H.frames(1); }
  };
  T['picture faces: on LO-RES INSERTS each kind is the face a finger\'s size: the LO-RES lints hold, a drag one undo step, EXPAND over the screen with the picture beside the cube, BACK with the song as it was, a recorded path moves it playing'] = async () => {
    const start = V.clone(M.song), t0 = U.track, LO = V.lo;
    try {
      for (const [type, file, kind, dx, dy] of KINDS) {
        C.exec('view.lores', { on: 0 }); V.setSong(V.clone(start)); await put(type, file); V.selectTrack(t); U.cubeFocus = null; U.mix.slot = 0;
        C.exec('view.lores', { on: 1 }); H.frames(2); LO.go('mix'); C.exec('lo.view', { page: 'mix', v: 'inserts' }); U.lo.scr['lo.mx.in'] = { y: 0, v: 0 }; H.frames(2);
        const whole = () => { const h = H.hit('lo.mx.ic.pt'), b = (K.picture.state('lo.mx.ic') || {}).box; return h && h.w >= LO.MIN && b && b.y >= LO.R.y + 28 && b.y + b.h <= LO.R.y + LO.R.h; };
        for (let i = 0; i < 60 && !whole(); ++i) { U.lo.scr['lo.mx.in'].y += 6; H.frames(1); } // (the picture in view, whole)
        const st = K.picture.state('lo.mx.ic'); assert(H.hit('lo.mx.ic.pt') && st.data && st.data.kind === kind, type + ': LO-RES, the picture the face');
        assert(st.m.grab >= LO.MIN, type + ': its handles a finger\'s size: ' + st.m.grab);
        assert(H.hit('lo.mx.ic.t1') && H.hit('lo.mx.ic.t1').y > H.hit('lo.mx.ic.t0').y, type + ': WANDER under EXPAND, the column filled');
        K.lint.clear(); K.overlaps.clear(); H.frames(1); LO.targetLint(); assert.deepStrictEqual([...K.lint.keys(), ...K.overlapCheck()], [], type + ': LO-RES lints'); assert.deepStrictEqual(textLint(), [], type + ': the text lint');
        drag('lo.mx.ic', type + ' (LO-RES)', dx, dy);
        const song0 = JSON.stringify(M.song); H.clickId('lo.mx.ic.t0'); H.frames(2); assert.strictEqual(U.cubeFocus, 'lo.mx.ic', type + ': EXPAND fills the screen');
        const big = K.picture.state('lo.mx.ic.fx.pic'); assert(big && big.data && big.data.kind === kind, type + ': the picture beside the cube');
        assert(H.hit('lo.mx.ic.fx.t0'), type + ': REC there');
        K.lint.clear(); K.overlaps.clear(); H.frames(1); LO.targetLint(); assert.deepStrictEqual([...K.lint.keys(), ...K.overlapCheck()], [], type + ': LO-RES lints laid over'); assert.deepStrictEqual(textLint(), [], type + ': the text lint laid over');
        H.clickId('lo.mx.ic.fx.back'); H.frames(1); assert.strictEqual(U.cubeFocus, null, type + ': BACK'); assert.strictEqual(JSON.stringify(M.song), song0, type + ': the song as it was');
        await plays('lo.mx.ic', type + ' (LO-RES)');
      }
    } finally { U.cubeFocus = null; C.exec('view.lores', { on: 0 }); V.setSong(start); V.selectTrack(t0); H.frames(1); }
  };
  T['picture faces: under SMOOTH (LOOK) each kind\'s face and its cube laid over, HI-RES and LO-RES 320 and 433, the text, overlap and bounds lints clean; the curves stroked as the cube\'s are'] = async () => {
    const start = V.clone(M.song), t0 = U.track, LO = V.lo, G = window.S88G, bad = [];
    const lint = (where, lo) => { K.lint.clear(); K.overlaps.clear(); K.bounds.clear(); H.frames(1); if (lo) LO.targetLint();
      for (const l of K.lint.values()) bad.push(where + ': overflow ' + l.id + ' "' + l.text + '" ' + l.need + '/' + l.have);
      for (const s of [...textLint(), ...K.overlapCheck(), ...K.boundsCheck()]) bad.push(where + ': ' + s); };
    // (a stroke: SMOOTH's curves, never PIXEL's, which are rects on the dot grid)
    let strokes = 0; const g = G.g, s0 = g.stroke; g.stroke = () => { ++strokes; };
    try {
      for (const [type, file, kind] of KINDS) {
        C.exec('view.lores', { on: 0 }); C.exec('setup.look', { value: 'pixel' }); V.setSong(V.clone(start)); await put(type, file); V.selectTrack(t); U.cubeFocus = null; U.cubeView = {}; U.mix.slot = 0;
        H.page('mix'); C.exec('mix.view', { v: 0 }); H.frames(3); strokes = 0; H.frames(1); const px = strokes;
        C.exec('setup.look', { value: 'smooth' }); strokes = 0; H.frames(2); assert(K.picture.state('mx.fx').data, type + ': drawn under SMOOTH');
        if (kind === 'response' || kind === 'transfer' || kind === 'cycle') assert(strokes > px, type + ': its ' + kind + ' curve stroked under SMOOTH (' + strokes + ' to ' + px + ' under PIXEL)');
        lint('MIX ' + type);
        H.clickId('mx.fx.expand'); H.frames(2); assert.strictEqual(U.cubeFocus, 'mx.fx', type + ': EXPAND'); lint('MIX ' + type + ' laid over');
        H.key('Escape'); H.frames(1);
        C.exec('view.lores', { on: 1 }); H.frames(2);
        for (const w of [320, 433]) { LO.grid = { w, h: 200, d: 2 }; U.cubeFocus = null; LO.go('mix'); C.exec('lo.view', { page: 'mix', v: 'inserts' }); U.lo.scr['lo.mx.in'] = { y: 0, v: 0 }; H.frames(2);
          for (let i = 0; i < 60 && !H.hit('lo.mx.ic.pt'); ++i) { U.lo.scr['lo.mx.in'].y += 6; H.frames(1); }
          assert(H.hit('lo.mx.ic.pt'), type + ': LO-RES ' + w + ', the face'); lint('LO-RES ' + w + ' ' + type, true);
          H.clickId('lo.mx.ic.t0'); H.frames(2); assert.strictEqual(U.cubeFocus, 'lo.mx.ic', type + ': LO-RES EXPAND'); lint('LO-RES ' + w + ' ' + type + ' laid over', true);
          H.clickId('lo.mx.ic.fx.back'); H.frames(1); }
        LO.grid = null;
      }
      assert.deepStrictEqual(bad.slice(0, 30), [], bad.length + ' findings under SMOOTH');
    } finally { g.stroke = s0; LO.grid = null; C.exec('setup.look', { value: 'pixel' }); U.cubeFocus = null; C.exec('view.lores', { on: 0 }); V.setSong(start); V.selectTrack(t0); H.frames(1); }
  };
  T['picture faces: a response\'s frequency handle stands on the curve at its frequency (FILTER: the square on the resonant peak), and a drag there follows the pointer'] = async () => {
    const start = V.clone(M.song), t0 = U.track;
    try {
      V.setSong(V.clone(start)); await put('FILTER'); V.selectTrack(t); U.cubeView = {}; U.cubeFocus = null; U.mix.slot = 0; H.page('mix'); C.exec('mix.view', { v: 0 }); H.frames(2);
      C.exec('insert.param', { t, slot: 0, k: 1, value: 80 });
      for (const cut of [20, 50, 80]) {
        C.exec('insert.param', { t, slot: 0, k: 0, value: cut }); H.frames(3);
        const st = K.picture.state('mx.fx'), d = st.data, pt = H.hit('mx.fx.pt'); assert(d && d.kind === 'response' && pt, 'FILTER ' + cut + ': its response, its point');
        let top = 0; d.db.forEach((v, i) => { if (v > d.db[top]) top = i; });
        const peak = Math.log(d.hz[top] / d.hz[0]) / Math.log(d.hz[d.hz.length - 1] / d.hz[0]), r = st.area, at = (H.center(pt)[0] - r.x) / (r.w - 1);
        assert(Math.abs(at - peak) <= 0.05, 'FILTER cutoff ' + cut + ': the square (' + at.toFixed(3) + ') on the peak (' + peak.toFixed(3) + ')');
      }
      drag('mx.fx', 'FILTER', 25, -10);
    } finally { V.setSong(start); V.selectTrack(t0); H.frames(1); }
  };
  T['picture faces: the built-ins\' table (M.FX_PICTURE) is their SPL twins\' picture and handle lines, measured from their ports; a mode not the port\'s, or no port, keeps the cube'] = async () => {
    const MC = window.S88Micro, dir = path.join(__dirname, '..', '..', 'ui', 'spl', 'effects');
    const files = []; const walk = d => { for (const f of fs.readdirSync(d)) { const q = path.join(d, f); if (fs.statSync(q).isDirectory()) walk(q); else if (/\.spl$/.test(f)) files.push(q); } }; walk(dir);
    const twin = {}; for (const f of files) { const src = fs.readFileSync(f, 'utf8'), m = /^#\s*@insert\s+(.+?)\s*$/m.exec(src); if (m && !/@revision/.test(src) && !twin[m[1]]) twin[m[1]] = src; }
    for (const [type, spec] of Object.entries(M.FX_PICTURE)) {
      const r = E.from(twin[type]), f = r.face.picture, w = spec.split(/\s+/), x = M.insert({ type }), ps = window.S88D.insertParams(x, M.song);
      assert(f && MC.PORTED[type], type + ': an SPL twin with a picture, and a port');
      assert.strictEqual(w[0], f.kind, type + ': the twin\'s kind');
      assert.deepStrictEqual(w.slice(1).map(q => q.split('|')[0]).join(' '), f.handles.map(h => ps[h.k].id + ' ' + h.role).join(' '), type + ': the twin\'s handles, as the insert\'s settings');
      const pic = A.fxPicture(M.song, x), d = E.probe(pic.src, pic.knobs(x.p), pic.kind, { bpm: 120 }); assert(d.ok && d.kind === f.kind, type + ': measured');
      // (each handle's setting moves the picture)
      for (const h of pic.hs) { const lo = x.p.slice(), hi = x.p.slice(); lo[h.k] = h.of(0.1); hi[h.k] = h.of(0.9);
        assert.notStrictEqual(JSON.stringify(E.probe(pic.src, pic.knobs(lo), pic.kind, { bpm: 120 })), JSON.stringify(E.probe(pic.src, pic.knobs(hi), pic.kind, { bpm: 120 })), type + ': ' + ps[h.k].id + ' moves it'); }
    }
    // (an echo's TIME is a division at the song's tempo, as the engine plays it: each first repeat on its beat, at two tempos)
    for (const type of ['ECHO', 'PING-PONG']) for (const bpm of [104, 150]) {
      const x = M.insert({ type }), pic = A.fxPicture(M.song, x), firsts = [];
      for (let k = 0; k < M.ECHO_SYNC.length; ++k) { const p = x.p.slice(); p[0] = k; p[1] = 50; const d = E.probe(pic.src, pic.knobs(p), 'taps', { bpm, beats: 8 }); firsts.push(d.taps.length ? d.taps[0].t : -1); }
      const want = [0.25, 1 / 3, 0.5, 0.75, 2 / 3, 1, 1.5, 2, 4];
      assert(firsts.every((f, k) => Math.abs(f - want[k]) <= 1 / 32 + 1e-6), type + ' at ' + bpm + ' BPM: each TIME\'s first repeat on its division: ' + firsts.map(f => f.toFixed(3)) + ' for ' + want.map(f => f.toFixed(3)));
    }
    // (TREMOLO in time: SYNC, not RATE, sets its cycle, so its handle moves SYNC; FREE, RATE again)
    { const x = M.insert({ type: 'TREMOLO' }), sync = window.S88D.insertParams(x, M.song).findIndex(q => q.id === 'sync'), rate = 1, width = p => p.hs.find(h => h.role === 'width').k;
      const pic = p => A.fxPicture(M.song, Object.assign({}, x, { p })), per = p => E.probe(pic(p).src, pic(p).knobs(p), 'cycle', { bpm: 120 }).beats;
      const free = x.p.slice(), synced = x.p.slice(); synced[sync] = 5;
      assert.strictEqual(width(pic(free)), rate, 'TREMOLO FREE: its handle RATE');
      assert.strictEqual(width(pic(synced)), sync, 'TREMOLO at 1/4: its handle SYNC');
      const a = synced.slice(), b = synced.slice(); a[rate] = 20; b[rate] = 80; assert.strictEqual(per(a), per(b), 'TREMOLO at 1/4: RATE moves nothing');
      const c = synced.slice(), e = synced.slice(); c[sync] = 4; e[sync] = 6; assert.notStrictEqual(per(c), per(e), 'TREMOLO in time: SYNC moves its cycle'); }
    // (FILTER's BAND and HIGH have small programs of their own to measure; its other modes have none)
    { const x = mode => M.insert({ type: 'FILTER', mode }), low = A.fxPicture(M.song, x(0)), at = pic => E.probe(pic.src, pic.knobs(x(0).p), 'response', { bpm: 120 });
      for (const mode of [1, 2]) { const pic = A.fxPicture(M.song, x(mode)); assert(pic, 'FILTER mode ' + mode + ': a picture'); const d = at(pic); assert(d.ok, 'measured'); assert.notStrictEqual(JSON.stringify(d), JSON.stringify(at(low)), 'not the low-pass\'s'); }
      assert(!A.fxPicture(M.song, x(3)), 'a FILTER on a mode with no program: the cube'); }
    assert(!A.fxPicture(M.song, M.insert({ type: 'HALL' })), 'no picture: the cube');
  };
  T['picture faces: the SPL editor\'s preview shows the effect\'s picture beside its controls: a handle turns the knob, the code edited changes it, a parse error keeps the last good one'] = async () => {
    const start = V.clone(M.song);
    try {
      await C.exec('song.init', {}, { confirmed: true }); H.page('design'); V.selectTrack(1);
      await C.exec('spl.open', { name: 'effects/echo' }); H.wait(100); H.frames(3);
      const d = () => A.effectDraft(), st = () => K.picture.state('sp.effect.pic');
      assert(d() && st() && st().data && st().data.kind === 'taps' && H.hit('sp.effect.pic.pt'), 'the echo\'s taps beside its controls');
      lints('the SPL editor\'s picture');
      const v0 = d().values.slice(), [px, py] = H.center(H.hit('sp.effect.pic.pt'));
      H.drag(px, py, px + 20, py - 15, 4); H.wait(150); H.frames(2);
      assert(d().values[0] !== v0[0] && d().values[1] !== v0[1], 'a drag turns TIME and FEEDBACK: ' + v0 + ' to ' + d().values);
      const before = JSON.stringify(st().data);
      C.exec('spl.text', { value: U.spl.src.replace(/MIX \* \(back/g, '0.5 * MIX * (back') }); H.wait(150); H.frames(3); /* (the echoes quieter) */
      const edited = JSON.stringify(st().data); assert(edited !== before, 'the code edited: the picture changes');
      C.exec('spl.text', { value: U.spl.src.replace(/^effect /m, 'effect ( ') }); H.frames(3);
      const m1 = st().m; H.frames(1); assert(st().m !== m1, 'with a parse error, the picture still drawn');
      assert(st().data && JSON.stringify(st().data) === edited, 'a parse error keeps the last good picture');
      lints('the SPL editor\'s picture, kept');
      { const nm = U.spl.name; U.spl.name = 'effects/another'; H.frames(1); const m3 = st().m; H.frames(1); const drawn = st().m !== m3; U.spl.name = nm; H.frames(1);
        assert(!drawn, 'another file, not reading: not the last file\'s picture'); }
      // LO-RES SCRIPT: the same picture beside the controls, its handles a finger's size
      await C.exec('spl.open', { name: 'effects/echo' }); C.exec('spl.effect', {}); H.wait(150);
      C.exec('view.lores', { on: 1 }); H.frames(2); C.exec('lo.card', { card: 'script' }); H.frames(3);
      const m2 = st().m; H.frames(1); assert(st().m !== m2 && st().data && st().data.kind === 'taps', 'LO-RES SCRIPT: the picture drawn');
      K.lint.clear(); K.overlaps.clear(); H.frames(1); V.lo.targetLint(); assert.deepStrictEqual([...K.lint.keys(), ...K.overlapCheck()], [], 'LO-RES lints');
    } finally { C.exec('view.lores', { on: 0 }); V.setSong(start); H.frames(1); }
  };
  return T;
};
