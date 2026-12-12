// LO-RES (spec 13.6, 13.7): the 320 x 200 mode, its pages, its lints, a finger on it, and the parity of the two
// screens. Each test starts and ends in HI-RES. A finger: touch pointer events, never the mouse.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U, G } = H, C = window.S88C, LO = V.lo, Doc = window.S88Doc, PT = window.S88App.paint;
  const T = {};
  const json = () => JSON.stringify(M.song);
  const closeAll = () => { K.menu = null; K.dialog = null; K.edit = null; K.drag = null; U.lo.sheet = null; U.lo.tip = null; U.lo.explain = 0; U.lo.numpad = null; U.lo.card = ''; U.lo.view = {}; U.lo.scr = {}; };
  // what a finger ran in these tests (touch events only): the touch walk counts it as reached by a finger too
  H.touched = H.touched || new Set();
  const byFinger = () => { const d0 = H.down, u0 = H.up, m0 = H.move, wrap = f => (x, y, o) => { const was = new Map(C.reached); try { return f(x, y, o); } finally { if (o && o.pointerType === 'touch') for (const [id, k] of C.reached) if (k !== (was.get(id) || 0)) H.touched.add(id); } };
    H.down = wrap(d0); H.up = wrap(u0); H.move = wrap(m0); return () => { H.down = d0; H.up = u0; H.move = m0; }; };
  const lores = async f => { closeAll(); C.exec('view.lores', { on: 1 }); H.frames(2); const undo = byFinger(); try { await f(); } finally { undo(); closeAll(); C.exec('view.lores', { on: 0 }); H.frames(2); } };
  const trackOfMode = mode => M.song.tracks.findIndex(t => (t.mode === 2 ? 1 : t.mode) === mode);
  const touch = { pointerType: 'touch', pointerId: 2, isPrimary: true };
  const tap = (x, y) => { H.frames(1); H.down(x, y, touch); H.up(x, y, touch); H.frames(1); };
  const hit = id => { const h = H.hit(id); if (!h) throw new Error('no control ' + id + ' on LO-RES ' + U.lo.tab + ' ' + JSON.stringify(U.lo.view) + ': ' + K.hits.map(q => q.id).slice(0, 60).join(' ')); return h; };
  const tapId = id => { H.frames(1); const h = hit(id); const [x, y] = H.center(h); tap(x, y); return h; };
  const drag = (h, x0, y0, x1, y1) => H.drag(x0, y0, x1, y1, 6, touch);
  const view = (page, v) => { C.exec('lo.view', { page, v }); H.frames(1); };
  const row = label => { H.frames(1); const s = U.lo.sheet, items = LO.sheetDef(s).items, i = items.findIndex(x => !x.head && (x.label === label || x.label.startsWith(label))); assert(i >= 0, 'a row ' + label + ' in ' + items.map(x => x.label));
    for (let k = 0; k < 30; ++k) { const h = H.hit('lo.sh.' + i); if (h && h.h >= 20) { tap(...H.center(h)); return; } s.sc.y += 28; s.sc.v = 0; H.frames(1); } assert.fail('row ' + label + ' never in view'); };
  // every LO-RES view: each page and each of its views in each kind of track, every sheet
  const everyView = function* () {
    for (const mode of [3, 0, 1]) { V.selectTrack(trackOfMode(mode)); for (const p of LO.pages) { if (p.tab === 'more') C.exec('lo.card', { card: p.key }); else C.exec('lo.tab', { tab: p.key });
      for (const v of LO.viewsOk(p).length ? LO.viewsOk(p) : [{ key: null }]) { if (v.key) U.lo.view[p.key] = v.key; H.frames(1); yield p.key + '/' + (v.key || '') + ' (' + mode + ')'; } } }
    V.selectTrack(trackOfMode(0));
    for (const kind of Object.keys(LO.SHEETS)) { C.exec('lo.sheet', { kind, slot: 0, mode: 'move', page: 'notes', k: 0, t: 0, i: 0, cmd: 'song.scale', args: {} }); H.frames(1); yield 'sheet ' + kind; C.exec('lo.sheetClose'); }
    for (const z of [0, 1, 2]) { C.exec('lo.tab', { tab: 'notes' }); view('notes', 'grid'); U.lo.zoom = z; H.frames(1); yield 'notes zoom ' + z; } U.lo.zoom = 1;
    U.lo.tip = { text: 'A card', id: 'x' }; H.frames(1); yield 'a tip'; U.lo.tip = null;
    LO.numpad('BPM', Object.assign(C.bind('song.bpm'), { step: 1 })); H.frames(1); yield 'the number pad'; U.lo.numpad = null;
    C.exec('file.rename'); H.frames(1); yield 'the keyboard'; K.dialog = null; K.edit = null;
    K.openMenu('x', 10, 10, 100, V.songMenu().filter(it => !it.sep).map(it => Object.assign(C.itemOpts(it.cmd, it.args), it)).concat([{ sep: true, label: 'MORE' }, 'A', 'B']), -1, () => {}, null, 'menu.song'); H.frames(1); yield 'a menu'; K.menu = null;
  };

  T['lo-res: view.lores switches the VDP-88 to 320 x 200 and back; which mode a screen opens in; HI-RES is as it was'] = async () => {
    assert.strictEqual(G.W, 1024); H.page('notes'); const hiHits = K.hits.length;
    await lores(async () => {
      assert.strictEqual(G.mode, 'lores'); assert.strictEqual(G.W, 320); assert.strictEqual(G.H, 200);
      assert.strictEqual(H.canvas.width, 320 * Math.round(G.S), 'the backing store a whole number of device pixels a logical pixel');
      assert(K.hits.every(h => h.x >= 0 && h.y >= 0 && h.x + h.w <= 320.5 && h.y + h.h <= 200.5), 'everything on the 320 x 200 screen');
      assert.strictEqual(U.lo.tab, 'notes', 'it opens on the page you were on');
    });
    assert.strictEqual(G.W, 1024); assert.strictEqual(G.H, 640); assert.strictEqual(U.page, 'notes');
    H.frames(1); assert.strictEqual(K.hits.length, hiHits, 'HI-RES draws as before');
    assert(LO.query('?lores=1') === true && LO.query('?tracks=4&lores=1') === true && LO.query('?lores=0') === false && LO.query('?lores=10') === null && LO.query('') === null, '?lores=1 and ?lores=0');
    assert(LO.phone(390, 844, true) && LO.phone(844, 390, true) && LO.phone(834, 1194, true) && !LO.phone(1194, 834, true) && !LO.phone(800, 600, false), 'a phone-sized touch screen opens in LO-RES; a mouse never by itself');
    assert.strictEqual(C.get('view.lores').scope, 'global', 'everywhere (and the native app\'s View menu sends it)');
    // remembered in a browser; never in the plugin
    const st = {}, plug = M.plugin; M.plugin = false; global.localStorage = { getItem: k => st[k] == null ? null : st[k], setItem: (k, v) => { st[k] = String(v); } };
    try {
      C.exec('view.lores', { on: 1 }); assert.strictEqual(st['s88.lores'], '1', 'the choice is kept'); assert.strictEqual(LO.startMode(), true, 'and the next visit opens in it');
      C.exec('view.lores', { on: 0 }); assert.strictEqual(LO.startMode(), false);
      M.plugin = true; delete st['s88.lores']; assert.strictEqual(LO.startMode(), false, 'the plugin: never by itself'); C.exec('view.lores', { on: 1 }); assert.strictEqual(st['s88.lores'], undefined, 'nor remembered'); C.exec('view.lores', { on: 0 });
    } finally { M.plugin = plug; delete global.localStorage; H.frames(2); }
    // the plugin on iOS (the iPhone app, the AUv3): a phone opens in LO-RES, an iPad (its web view says Macintosh) in HI-RES
    const iphone = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148', maxTouchPoints: 5 };
    const ipad = { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)', maxTouchPoints: 5 };
    assert(LO.ios(iphone) && LO.ios(ipad) && !LO.ios({ userAgent: ipad.userAgent, maxTouchPoints: 0 }) && !LO.ios(null), 'iOS and iPadOS told from a Mac');
    const had = Object.getOwnPropertyDescriptor(global, 'navigator'), size = [global.innerWidth, global.innerHeight], plug2 = M.plugin;
    try {
      M.plugin = true; Object.defineProperty(global, 'navigator', { value: iphone, configurable: true, writable: true }); global.innerWidth = 852; global.innerHeight = 393;
      assert.strictEqual(LO.startMode(), true, 'the iOS plugin on a phone: LO-RES by itself');
      global.innerWidth = 1194; global.innerHeight = 834; assert.strictEqual(LO.startMode(), false, 'on an iPad: HI-RES');
    } finally { M.plugin = plug2; if (had) Object.defineProperty(global, 'navigator', had); else delete global.navigator; global.innerWidth = size[0]; global.innerHeight = size[1]; }
  };

  T['lo-res: every page, view, card and sheet draws in every kind of track at every width (320, 360, 400, 433) and held upright (320 by 400, 480, 560, 640); no overflow, every target a command with a tooltip, nothing overlaps, nothing off its page, every target at least 26 px'] = async () => {
    await lores(async () => {
      K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); V.errors.length = 0;
      const over = [], icon0 = G.icon, missing = new Set(), words = new Set(); let n = 0;
      G.icon = (name, ...rest) => { if (!G.hasIcon(name)) missing.add(name); return icon0(name, ...rest); };
      try {
        const grids = LO.WIDTHS.map(w => ({ w, h: 200 })).concat(LO.HEIGHTS.filter(h => h > 200).map(h => ({ w: 320, h })));
        for (const { w, h: gh } of grids) {
          LO.grid = { w, h: gh, d: 2 }; H.frames(1); assert.strictEqual(G.W, w, 'the grid ' + w + ' wide'); assert.strictEqual(G.H, gh, 'the grid ' + gh + ' high'); assert.strictEqual(G.D, 2);
          assert.strictEqual(LO.TABY, gh - 28, 'the tabs at the bottom'); assert.strictEqual(LO.R.h, gh - 28 - LO.TOP, 'the page between');
          for (const v of everyView()) { n++; K.overlaps.clear(); K.overlapCheck().forEach(o => over.push(w + ' ' + v + ': ' + o)); assert(K.hits.length > 6, v + ' has controls');
            // (the text lint: the view drawn once more with every string recorded: none over another, none across a control's edge)
            G.texts = []; G.clips = []; H.frames(1); const texts = G.texts; G.texts = null; K.textCheck(texts, K.hits).forEach(t => words.add(w + 'x' + gh + ' ' + v + ': ' + t));
            const off = K.hits.filter(h => !h.layer && (h.x + h.w > w + 0.5 || h.y + h.h > gh + 0.5)); assert.deepStrictEqual(off.map(h => h.id), [], w + 'x' + gh + ' ' + v + ': off the edge'); }
          // (wider: the room goes to the page, not to a gap on the right)
          C.exec('lo.tab', { tab: 'mix' }); H.frames(1); assert(K.hits.some(h => !h.layer && h.y > LO.TOP && h.y < LO.TABY && h.x + h.w > w - 40), w + ': MIX reaches the right edge');
        }
      } finally { G.icon = icon0; LO.grid = null; H.frames(1); }
      if (process.env.WORDS) console.log([...words].join('\n')); // (WORDS=1: every finding of the text lint, not the first thirty)
      assert(n > 480, n + ' views');
      assert.deepStrictEqual(V.errors, [], 'a page threw');
      assert.deepStrictEqual([...K.lint.values()].map(l => l.id + ' "' + l.text + '" ' + l.need + '/' + l.have), [], 'the lints (overflow, bounds, the 26 px target)');
      assert.deepStrictEqual([...K.cmdless], [], 'regions that name no command');
      assert.deepStrictEqual([...K.tipless], [], 'controls without a tooltip');
      assert.deepStrictEqual(over, [], 'controls that overlap');
      assert.deepStrictEqual([...missing], [], 'icons that do not exist');
      assert.deepStrictEqual([...words].slice(0, 30), [], 'words drawn over other words, or across a control\'s edge (' + words.size + ')');
    });
  };

  T['lo-res: the pixel rule at two dots a pixel: on a screen of 4 device px a logical pixel, everything drawn lands on the dot grid, no line thinner than a dot, the words at Departure Mono 11 and 22 and the two-dot icons used'] = async () => {
    await lores(async () => {
      const dpr0 = global.devicePixelRatio, off = new Map(), thin = [], fonts = new Set(), on = v => Math.abs(v * G.D - Math.round(v * G.D)) < 1e-6;
      const note = (k, a) => { if (!a.every(on)) { const key = k + ' ' + a.map(v => +v.toFixed(3)).join(','); off.set(key, (off.get(key) || 0) + 1); } };
      const line0 = G.line, poly0 = G.poly, ring0 = G.ring, icon0 = G.icon; let big = 0;
      G.line = (a, b, c2, d2, col, wd) => { if (wd != null && wd * G.D < 1 - 1e-9) thin.push('line ' + wd); return line0(a, b, c2, d2, col, wd); };
      G.poly = (pts, col, wd, ...r) => { if (col && wd != null && wd * G.D < 1 - 1e-9) thin.push('poly ' + wd); return poly0(pts, col, wd, ...r); };
      G.ring = (a, b, r2, col, wd, ...r) => { if (wd != null && wd * G.D < 1 - 1e-9) thin.push('ring ' + wd); return ring0(a, b, r2, col, wd, ...r); };
      G.icon = (name, x, y, ink, acc, size = 12) => { const e = G.ICONS[name]; if (e && !Array.isArray(e) && e[size * 2]) big++; return icon0(name, x, y, ink, acc, size); };
      try {
        global.devicePixelRatio = 4; G.resize(); H.frames(1);
        assert.strictEqual(G.S, 4 * 1, 'two device px a dot: ' + G.S); assert.strictEqual(G.D, 2);
        H.spy((k, a, font) => { if (k === 'fillText') { note('text', [a[1], a[2]]); fonts.add(font); } else note(k, k === 'drawImage' ? a.slice(-4) : a); });
        for (const w of [320, 433]) { LO.grid = { w, d: 2 }; H.frames(1); for (const v of everyView()) void v; }
      } finally { H.spy(null); G.line = line0; G.poly = poly0; G.ring = ring0; G.icon = icon0; LO.grid = null; global.devicePixelRatio = dpr0; G.resize(); H.frames(1); }
      assert.deepStrictEqual([...off.keys()].slice(0, 12), [], 'drawn off the dot grid');
      assert.deepStrictEqual(thin, [], 'lines thinner than a dot');
      // (the words at the desk's size: Departure Mono 11 and 22, a font pixel a logical pixel, two dots; nothing finer)
      assert([...fonts].every(f => /^(11|22)px "Departure Mono"|Pixelify/.test(f)) && [...fonts].some(f => /^11px/.test(f)) && [...fonts].some(f => /^22px/.test(f)), 'the faces: ' + [...fonts].join(' | '));
      assert(big > 100, 'the icons\' two-dot drawings: ' + big);
    });
  };

  T['lo-res parity (13.7): every command has a LO-RES way in or a reason; every HI-RES page a LO-RES page; nothing stale'] = async () => {
    const p = LO.parity();
    assert.deepStrictEqual(p.missing, [], 'commands with no LO-RES way in and no reason in LO.EXCLUDE (ui/os/lores/lo-parity.js): give each a page (LO.add covers) or a reason');
    assert.deepStrictEqual(p.stale, [], 'reasons in LO.EXCLUDE for commands that no longer exist');
    assert.deepStrictEqual(p.nothing, [], 'covers that name no command');
    assert.deepStrictEqual(p.pages, [], 'HI-RES pages with no LO-RES page standing for them (LO.add hi)');
    assert.deepStrictEqual(p.features, [], 'HI-RES features shown on a LO-RES page that does not exist (LO.FEATURES)');
    for (const [id, why] of Object.entries(LO.EXCLUDE)) assert(why && why.length > 12, id + ': a reason in words');
    for (const pg of LO.pages) { assert(pg.tab === 'more' || LO.TABS.some(t => t.key === pg.tab), pg.key + ': a tab or MORE'); if (pg.hi) assert(V.page(pg.hi), pg.key + ' stands for HI-RES ' + pg.hi); }
    // a command added without a LO-RES way in is caught
    C.def({ id: 'test.newThing', label: 'NEW THING', noIcon: 'a test', tip: 'A test', gen: () => ({}), run: () => null });
    try { assert.deepStrictEqual(LO.parity().missing, ['test.newThing'], 'a new command with no way in fails the test'); LO.EXCLUDE['test.newThing'] = 'a test of the parity test itself'; assert.deepStrictEqual(LO.parity().missing, []); }
    finally { delete LO.EXCLUDE['test.newThing']; C.unregister ? C.unregister('test.newThing') : null; }
  };

  T['lo-res: the target lint sees a target smaller than a finger'] = async () => {
    await lores(async () => {
      K.lint.clear(); const h0 = K.hits.length;
      K.region(10, 40, 18, 40, { id: 'tiny', click() {}, tip: 't', cmd: 'transport.play' });
      LO.targetLint(h0);
      assert(K.lint.has('target:tiny'), 'an 18 px target is too small');
      K.lint.clear(); H.frames(1); assert.strictEqual(K.lint.size, 0);
    });
  };

  T['lo-res: touch: a tap runs a tab; a long press says what a thing does and does not run it; ? then a tap says, too; a second finger is ignored'] = async () => {
    await lores(async () => {
      tapId('lo.tab.mix'); assert.strictEqual(U.lo.tab, 'mix'); assert.strictEqual(U.page, 'mix', 'MIX is HI-RES\'s MIX');
      assert(!K.mouse.inside, 'a finger lifted: no pointer drawn');
      V.selectTrack(trackOfMode(3)); tapId('lo.tab.notes'); view('notes', 'grid'); U.pad = 0; U.lo.dtool = 0; H.frames(1);
      const before = json(), h = hit('lo.n.st3'), [x, y] = H.center(h);
      H.frames(1); H.down(x, y, touch); H.wait(700); H.frames(1);
      assert(U.lo.tip && /step 4/i.test(U.lo.tip.text), 'the card says what the step does: ' + (U.lo.tip && U.lo.tip.text));
      H.up(x, y, touch); H.frames(1);
      assert.strictEqual(json(), before, 'the long press did not put a hit there');
      tap(x, y); assert.strictEqual(U.lo.tip, null, 'the next tap closes the card');
      assert.notStrictEqual(json(), before, '... and a tap puts a hit there'); V.undo(); assert.strictEqual(json(), before, 'one undo');
      tapId('lo.info'); assert.strictEqual(U.lo.explain, 1);
      tap(x, y); assert.strictEqual(json(), before, 'in the info mode a tap only says'); assert(U.lo.tip && /step 4/i.test(U.lo.tip.text));
      tapId('lo.info'); assert.strictEqual(U.lo.explain, 0); tap(x, y); assert.notStrictEqual(json(), before, 'then taps play again'); V.undo();
      assert(!/[Dd]ouble-click|[Rr]ight-click/.test(LO.tipOf({ tip: 'Drag; double-click resets. Right-click for more. Click to edit' })), 'a finger\'s words');
      // a second finger on the glass: not a second pointer
      const h2 = hit('lo.n.st5'), [x2, y2] = H.center(h2), j0 = json();
      H.handlers.pointerdown(H.ev(x2, y2, { pointerType: 'touch', pointerId: 7, isPrimary: false })); H.handlers.pointerup(H.ev(x2, y2, { pointerType: 'touch', pointerId: 7, isPrimary: false })); H.frames(1);
      assert.strictEqual(json(), j0, 'a second finger does nothing'); tap(x2, y2); assert.notStrictEqual(json(), j0, 'the first one still works'); V.undo();
    });
  };

  T['lo-res: HELP: the manual a chapter at a time by touch; SHOW ME and BACK; a long press on a control opens it at that control'] = async () => {
    await window.S88App.help.load();
    await lores(async () => {
      tapId('lo.tab.more'); tapId('lo.more.help'); assert.strictEqual(U.page, 'help'); H.frames(1);
      tapId('lo.hp.ch'); row('SOUND'); assert.strictEqual(U.help.ch, 'sound', 'a chapter from the list');
      assert(K.hits.some(h => /^lo\.hp\.sound/.test(h.id)), 'its text, scrolling');
      tapId('lo.hp.show'); assert.strictEqual(U.page, 'sound', 'SHOW ME: its page'); assert.strictEqual(U.lo.card, 'sound');
      C.exec('help.open', { ch: 'icons' }); H.frames(2); assert.strictEqual(U.lo.card, 'help', 'HELP follows U.page');
      tapId('lo.hp.back'); assert.strictEqual(U.page, 'sound', 'BACK');
      // a long press on a control: HELP, the manual at its command, scrolled to it
      const t = trackOfMode(0); V.selectTrack(t); tapId('lo.tab.play'); view('play', 'bars'); H.frames(1);
      const [x, y] = H.center(hit('lo.CUTOFF.' + t)); H.down(x, y, touch); H.wait(700); H.frames(1); H.up(x, y, touch); H.frames(1);
      const cmd = U.lo.tip.h.cmd; tapId('lo.tip.help');
      assert.strictEqual(U.page, 'help'); assert.strictEqual(U.help.cmd, cmd, 'at ' + cmd); assert(U.lo.scr['lo.hp.' + U.help.ch].y > 0 || U.help.ch === 'arrange', 'scrolled to it');
      tapId('lo.hp.back'); assert.strictEqual(U.lo.tab, 'play');
    });
  };

  T['lo-res: a value: the long press types it on the number pad, resets it, and on a destination modulates or automates it'] = async () => {
    await lores(async () => {
      const t = trackOfMode(0); V.selectTrack(t); tapId('lo.tab.play'); view('play', 'bars'); U.lo.set = 0; H.frames(1);
      const bar = hit('lo.CUTOFF.' + t), [x, y] = H.center(bar);
      H.frames(1); H.down(x, y, touch); H.wait(700); H.frames(1); H.up(x, y, touch); H.frames(1);
      assert(U.lo.tip && U.lo.tip.h, 'the card'); assert(H.hit('lo.tip.type') && H.hit('lo.tip.reset') && H.hit('lo.tip.mod') && H.hit('lo.tip.auto'), 'TYPE, RESET, MODULATE, AUTOMATE');
      tapId('lo.tip.type'); assert(U.lo.numpad, 'the number pad');
      tapId('lo.np.4'); tapId('lo.np.2'); tapId('lo.np.OK'); assert.strictEqual(U.lo.numpad, null);
      await H.tick(2); H.frames(1); assert.strictEqual(V.perfValue(t, 'CUTOFF'), 42, 'typed: 42');
      V.undo();
      // SETUP: a number field: a tap opens the pad, a drag to the right raises it
      tapId('lo.tab.more'); tapId('lo.more.setup');
      const sw = hit('lo.s.1.1'), [sx, sy] = H.center(sw), s0 = M.song.swing;
      drag(sw, sx, sy, sx + 30, sy); assert(M.song.swing > s0, 'a drag to the right raises it: ' + s0 + ' -> ' + M.song.swing); V.undo();
      tap(sx, sy); assert(U.lo.numpad && /SWING/.test(U.lo.numpad.title)); tapId('lo.np.6'); tapId('lo.np.0'); tapId('lo.np.OK'); assert.strictEqual(M.song.swing, 60); V.undo();
    });
  };

  T['lo-res: the keyboard: a name typed with taps; CANCEL leaves it; a hardware key types too'] = async () => {
    await lores(async () => {
      const name = M.song.name;
      tapId('lo.tab.more'); tapId('lo.more.setup'); tapId('lo.s.0'); assert(K.edit, 'typing'); assert(H.hit('lo.kb.ok'), 'the keyboard');
      for (let k = 0; k < 12; ++k) tapId('lo.kb.del');
      tapId('lo.kb.1.0'); tapId('lo.kb.1.1'); tapId('lo.kb.space'); H.key('x'); tapId('lo.kb.ok');
      assert.strictEqual(M.song.name, 'QW X', 'typed: ' + M.song.name); V.undo(); assert.strictEqual(M.song.name, name);
      C.exec('file.rename'); H.frames(1); assert(K.dialog && K.edit, 'a rename asks'); tapId('lo.kb.del'); tapId('lo.kb.cancel'); assert(!K.dialog && !K.edit, 'CANCEL'); assert.strictEqual(M.song.name, name);
    });
  };

  T['lo-res: a list scrolls under a finger, a flick carries on and settles on a whole row; a drag that starts on a row does not choose it'] = async () => {
    await lores(async () => {
      tapId('lo.tab.play'); C.exec('lo.sheet', { kind: 'presets' }); H.frames(2);
      const s = U.lo.sheet.sc, r0 = hit('lo.sh.4'), [x, y] = H.center(r0), j0 = json();
      H.drag(x, y + 40, x, y - 40, 4, touch); assert(s.y > 40, 'the list moved: ' + s.y); assert.strictEqual(json(), j0, 'nothing chosen'); assert(U.lo.sheet, 'still open');
      const y1 = s.y; H.frames(10); assert(s.y >= y1, 'it carried on: ' + y1 + ' -> ' + s.y); H.frames(40); assert.strictEqual(s.v, 0, 'and stopped'); assert.strictEqual(s.y % 28, 0, 'on a whole row: ' + s.y);
      C.exec('lo.sheetClose');
    });
  };

  T['lo-res: PLAY: a track at a time (arrows, a swipe, the list), its patterns, its bars played as PERFORM; TRANSITION; MOVES'] = async () => {
    await lores(async () => {
      tapId('lo.tab.play'); assert.strictEqual(U.page, 'arrange'); assert.strictEqual(U.arrange.view, 1, 'ARRANGE\'s PERFORM view');
      view('play', 'bars'); V.selectTrack(0); H.frames(1);
      H.key('ArrowRight'); assert.strictEqual(U.track, 1, 'right: the next track'); H.key('ArrowLeft'); assert.strictEqual(U.track, 0);
      tapId('lo.next'); assert.strictEqual(U.track, 1); tapId('lo.prev'); assert.strictEqual(U.track, 0);
      tapId('lo.prev'); assert.strictEqual(U.track, M.song.tracks.length - 1, 'round to the last');
      V.selectTrack(0); H.frames(1);
      const card = hit('lo.trk'); H.drag(card.x + card.w - 10, card.y + 10, card.x + 20, card.y + 10, 6, touch); assert.strictEqual(U.track, 1, 'a swipe left: the next track');
      tapId('lo.trk'); assert.strictEqual(U.lo.sheet.kind, 'tracks', 'a tap: the list'); row('4 '); assert.strictEqual(U.track, 3); assert.strictEqual(U.lo.sheet, null);
      const t = trackOfMode(0); V.selectTrack(t); U.lo.set = 0; H.frames(1);
      const k = LO.SETS[0][1][0], bar = hit('lo.' + k + '.' + t); assert(bar.h >= 26);
      H.drag(bar.x + 5, bar.y + 10, bar.x + bar.w - 5, bar.y + 10, 6, touch); assert(C.reached.get('perform.gesture') > 0, 'a gesture');
      tapId('lo.set'); assert.strictEqual(U.lo.set, 1, 'the next SET'); assert(H.hit('lo.' + LO.SETS[1][1][0] + '.' + t), 'its bars');
      tapId('lo.mute'); assert.strictEqual(M.song.tracks[t].mute, 1); V.undo();
      tapId('lo.pat.0'); assert(C.reached.get('pattern.queue') > 0);
      tapId('lo.p.remix'); assert.strictEqual(LO.viewOf('play'), 'remix'); assert(H.hit('lo.v.play.bars'), 'the views'); assert(K.hits.some(h => h.cmd === 'remix.pad'), 'the pads');
      tapId('lo.v.play.moves'); const sm = K.hits.find(h => h.cmd === 'perform.smooth' && h.args && h.args.v === 7); assert(sm); tap(...H.center(sm)); assert.strictEqual(M.song.perform.smooth, '8 BARS'); V.undo();
    });
  };

  T['lo-res: NOTES: drag the keys up and down to move through the octaves (a flick glides and settles on a whole row), C rows named; draw, take away, select'] = async () => {
    await lores(async () => {
      const p = trackOfMode(0); V.selectTrack(p); tapId('lo.tab.notes'); view('notes', 'grid'); U.lo.zoom = 1; U.lo.sy = 10; U.lo.sx = 0; H.frames(2);
      const keys = hit('lo.n.keys'); assert(keys.w >= 26, 'the keys: a finger wide');
      assert(H.texts.some(x => /^C\d$/.test(x.s)), 'the octaves named: ' + H.texts.map(x => x.s).filter(s => /^[A-G]#?\d$/.test(s)).join(' '));
      const [kx, ky] = H.center(keys);
      H.drag(kx, ky - 30, kx, ky + 30, 3, touch); assert(U.lo.sy > 12, 'dragging the keys down shows higher rows: ' + U.lo.sy);
      for (let k = 0; k < 40; ++k) H.frames(1); assert.strictEqual(U.lo.sy, Math.round(U.lo.sy), 'settled on a whole row: ' + U.lo.sy); assert.strictEqual(U.lo.vy, 0);
      const sy = U.lo.sy; H.drag(kx, ky + 20, kx, ky - 20, 4, touch); for (let k = 0; k < 40; ++k) H.frames(1); assert(U.lo.sy < sy, 'and back up');
      assert(C.reached.get('lo.scroll') > 0, 'a scroll is a command');
      // drawing
      U.lo.zoom = 2; U.lo.sy = 999; H.frames(2);
      const g = hit('lo.n.grid'), P = () => M.song.tracks[p].patterns[M.song.tracks[p].cur], n0 = P().notes.length;
      let cx = g.x + 12, cy = g.y + 4;
      for (let s = 0; s < 10; ++s) { cx = g.x + s * 24 + 12; tap(cx, cy); if (P().notes.length === n0 + 1) break; V.undo(); }
      assert.strictEqual(P().notes.length, n0 + 1, 'a tap on an empty cell draws a note');
      tap(cx, cy); assert.strictEqual(P().notes.length, n0, 'a tap on it takes it away');
      H.drag(cx, cy, cx + 24 * 3, cy, 6, touch); assert.strictEqual(P().notes.length, n0 + 1, 'a drag draws a longer note'); assert(P().notes.some(n => n.l === 4), 'four steps long');
      tapId('lo.n.sel'); row('SELECT'); assert.strictEqual(U.roll.tool, 1, 'SELECT'); tap(cx, cy); assert.strictEqual(U.roll.sel.length, 1, 'a tap chooses the note');
      view('notes', 'edit'); const del = K.hits.find(h => h.cmd === 'sel.delete'); tap(...H.center(del)); assert.strictEqual(P().notes.length, n0, 'EDIT: DELETE');
      V.undo(); V.undo(); C.exec('roll.draw'); U.roll.sel = [];
      view('notes', 'grid'); tapId('lo.n.zo'); assert.strictEqual(U.lo.zoom, 1); tapId('lo.n.len'); assert.strictEqual(U.lo.len, 1, 'LEN 2'); U.lo.len = 0;
    });
  };

  T['lo-res: NOTES: a drum\'s pads, steps and tools; a mono track\'s steps; lanes drawn; a mangle added and set; the views listed'] = async () => {
    await lores(async () => {
      const d = trackOfMode(3); V.selectTrack(d); tapId('lo.tab.notes'); view('notes', 'grid'); U.lo.dtool = 0; H.frames(1);
      tapId('lo.n.pad2'); assert.strictEqual(U.pad, 2, 'a pad chosen');
      const pat = () => M.song.tracks[d].patterns[M.song.tracks[d].cur], hitAt = s => pat().notes.find(n => n.n === 2 && n.s === s);
      const was = !!hitAt(5); tapId('lo.n.st5'); assert.strictEqual(!!hitAt(5), !was, 'a tap on step 6 toggles the hit'); V.undo();
      if (!hitAt(5)) tapId('lo.n.st5'); U.lo.dtool = 1; H.frames(1); const a0 = !!hitAt(5).a; tapId('lo.n.st5'); assert.strictEqual(!!hitAt(5).a, !a0, 'ACCENT'); U.lo.dtool = 0;
      tapId('lo.n.view'); assert.strictEqual(U.lo.sheet.kind, 'views'); row('LANES'); assert.strictEqual(LO.viewOf('notes'), 'lanes');
      U.roll.ltool = 0; U.roll.lane = -1; H.frames(1); const gr = hit('lo.n.lgraph'); H.drag(gr.x + 4, gr.y + 4, gr.x + gr.w - 4, gr.y + 30, 8, touch); assert(C.reached.get('lane.set') > 0, 'velocity drawn');
      view('notes', 'mangles'); tapId('lo.n.madd'); const first = LO.sheetDef(U.lo.sheet).items[0]; row(first.label); assert.strictEqual(pat().mangles.length >= 1, true, 'a mangle');
      if (!K.hits.some(h => h.cmd === 'mangle.param')) { const sel = K.hits.find(h => h.cmd === 'mangle.select'); tap(...H.center(sel)); H.frames(1); } assert(K.hits.some(h => h.cmd === 'mangle.param'), 'its settings');
      // a mono track: STEPS
      const m = trackOfMode(1); V.selectTrack(m); view('notes', 'steps'); assert.strictEqual(LO.viewOf('notes'), 'steps');
      const sp = hit('lo.n.sp0'), [x, y] = H.center(sp), P = () => M.song.tracks[m].patterns[M.song.tracks[m].cur];
      drag(sp, x, y + 10, x, y - 20); assert(C.reached.get('step.pitch') > 0, 'a drag sets the step\'s note');
      V.selectTrack(d); assert.notStrictEqual(LO.viewOf('notes'), 'steps', 'a drum has no STEPS'); void P;
    });
  };

  T['lo-res: SUBs (spec 19) by touch: drawn as a box on the notes and across a drum\'s steps, chosen, their variants added, shown, moved, repeated, deleted, back to plain notes'] = async () => {
    const start = json(), E = window.S88Edits;
    await lores(async () => {
      const p = trackOfMode(0); V.selectTrack(p); C.exec('pattern.new'); tapId('lo.tab.notes'); view('notes', 'grid'); U.lo.zoom = 2; U.lo.sy = 3; U.lo.sx = 0; H.frames(2);
      const pat = () => M.song.tracks[p].patterns[M.song.tracks[p].cur];
      tapId('lo.n.sel'); row('SUB'); assert.strictEqual(U.roll.tool, 2, 'the SUB tool');
      const g = hit('lo.n.grid'); H.drag(g.x + 5, g.y + 5, g.x + 24 * 4 - 5, g.y + 22 * 2 + 5, 6, touch);
      assert.strictEqual((pat().subs || []).length, 1, 'a box drawn: a SUB'); assert.strictEqual(pat().subs[0].len, 4, 'four steps'); assert(pat().subs[0].hi > pat().subs[0].lo, 'over rows');
      K.lint.clear(); K.overlaps.clear(); H.frames(1); assert.deepStrictEqual([[...K.lint.keys()], [...K.overlapCheck()]], [[], []], 'the lints hold with a SUB');
      view('notes', 'subs'); assert(H.hit('lo.n.subdraw'), 'DRAW A SUB');
      const tapCmd = (cmd, f) => { let h = null; U.lo.scr['lo.n.sb'] = { y: 0, v: 0 }; for (let k = 0; k < 12 && !h; ++k) { H.frames(1); h = K.hits.find(q => q.cmd === cmd && (!f || f(q.args || {})) && q.h >= 20); if (!h) U.lo.scr['lo.n.sb'].y += 28; } assert(h, 'a control for ' + cmd); tap(...H.center(h)); };
      tapCmd('sub.addVar'); assert.strictEqual(pat().subs[0].vars.length, 2, 'NEW variant');
      tapCmd('sub.dupVar'); assert.strictEqual(pat().subs[0].vars.length, 3, 'DUPLICATE');
      tapCmd('sub.show', a => a.v === 1); assert.strictEqual(pat().subs[0].sel, 1, 'B shown');
      tapCmd('sub.moveVar', a => a.to === 0); assert.strictEqual(pat().subs[0].sel != null, true); assert(C.reached.get('sub.moveVar') > 0, 'moved earlier');
      tapCmd('sub.rep'); tapId('lo.np.3'); tapId('lo.np.OK'); assert(pat().subs[0].vars.some(v => v.rep === 3), 'REPEATS typed: 3');
      tapCmd('sub.delVar'); assert.strictEqual(pat().subs[0].vars.length, 2, 'DELETE');
      tapCmd('sub.dissolve'); assert.strictEqual((pat().subs || []).length, 0, 'PLAIN NOTES');
      // a drum: the SUB tool across the steps
      const d = trackOfMode(3); V.selectTrack(d); C.exec('pattern.new'); view('notes', 'grid'); C.exec('lo.tool', { value: 4 }); H.frames(1);
      const a0 = hit('lo.n.st0'), a3 = hit('lo.n.st3'); H.drag(...H.center(a0), ...H.center(a3), 6, touch);
      const dp = M.song.tracks[d].patterns[M.song.tracks[d].cur]; assert.strictEqual((dp.subs || []).length, 1, 'a drum SUB'); assert.strictEqual(dp.subs[0].len, 4);
      tapId('lo.n.st1'); assert(C.reached.get('sub.pick') > 0, 'a tap in it chooses it'); U.lo.dtool = 0;
      void E;
    });
    while (window.S88Doc.canUndo() && json() !== start) V.undo();
    assert.strictEqual(json(), start);
  };

  T['lo-res: a SUB\'s box by touch: its edges a step or a row at a time (what it drops said, undone), moved by the buttons and by a drag inside it, stopped at the pattern\'s start'] = async () => {
    const start = json(), E = window.S88Edits;
    await lores(async () => {
      const p = trackOfMode(0); V.selectTrack(p); C.exec('pattern.new');
      const pat = () => M.song.tracks[p].patterns[M.song.tracks[p].cur], u = () => pat().subs[0], at = () => [u().s, u().len, u().lo, u().hi], rows = LO.rowsOf(pat());
      const plain = () => JSON.stringify(pat().notes.map(n => [n.s, n.n]).sort((a, b) => a[0] - b[0] || a[1] - b[1]));
      const lo = rows[rows.indexOf(rows.find(n => n >= 60))], hi = rows[rows.indexOf(lo) + 2];
      C.exec('note.add', { notes: [{ s: 2, n: lo, l: 1 }] }); C.exec('sub.add', { s: 0, len: 4, lo, hi }); C.exec('sub.addVar', { k: 0 }); C.exec('note.add', { notes: [{ s: 3, n: lo, l: 1 }] }); C.exec('sub.show', { k: 0, v: 0 });
      const notes0 = plain();
      tapId('lo.tab.notes'); view('notes', 'subs');
      const tapCmd = (cmd, f) => { let h = null; U.lo.scr['lo.n.sb'] = { y: 0, v: 0 }; for (let k = 0; k < 16 && !h; ++k) { H.frames(1); h = K.hits.find(q => q.cmd === cmd && (!f || f(q.args || {})) && q.h >= 20 && q.y + q.h <= 200); if (!h) U.lo.scr['lo.n.sb'].y += 28; } assert(h, 'a control for ' + cmd); tap(...H.center(h)); return h; };
      assert(H.texts.some(x => /^ITS BOX/.test(x.s)) || (() => { for (let k = 0; k < 8; ++k) { U.lo.scr['lo.n.sb'] = { y: 28 * k, v: 0 }; H.frames(1); if (H.texts.some(x => /^ITS BOX/.test(x.s))) return true; } return false; })(), 'the box\'s own rows');
      // the end a step later, the start a step later: the box covers steps 2 to 5 (1-based); B's note stays where it plays
      tapCmd('sub.resize', a => a.len === 5 && a.s === 0); assert.deepStrictEqual(at(), [0, 5, lo, hi], 'END: a step more');
      const s0 = json(); tapCmd('sub.resize', a => a.s === -1); assert.strictEqual(json(), s0, 'START cannot go before the pattern');
      tapCmd('sub.resize', a => a.s === 1); assert.deepStrictEqual(at(), [1, 4, lo, hi], 'START: a step later'); assert.deepStrictEqual(u().vars[1].notes.map(n => [n.s, n.n - 0]), [[2, 0]], 'B\'s note where it was');
      // the end two steps sooner: B's note on step 4 is dropped, and the status line says so; undo brings it back
      tapCmd('sub.resize', a => a.len === 3 && a.s === 1); tapCmd('sub.resize', a => a.len === 2 && a.s === 1); assert.deepStrictEqual(at(), [1, 2, lo, hi]);
      assert.strictEqual(u().vars[1].notes.length, 0, 'B\'s note dropped'); assert(/^1 note in other variants dropped/.test(K.toast.text), 'said: ' + K.toast.text);
      assert.strictEqual(plain(), notes0, 'the plain notes are where they were');
      tap(...H.center(K.hits.find(q => q.cmd === 'edit.undo'))); assert.strictEqual(u().vars[1].notes.length, 1, 'UNDO: it is back'); assert.deepStrictEqual(at(), [1, 3, lo, hi]);
      // the top a row higher, then the whole box a step later and a row lower
      tapCmd('sub.resize', a => a.hi > hi); assert.strictEqual(u().hi, rows[rows.indexOf(hi) + 1], 'TOP: a row higher');
      tapCmd('sub.move', a => a.s === 2); assert.deepStrictEqual(at().slice(0, 2), [2, 3], 'MOVE: a step later'); assert.deepStrictEqual(u().vars[1].notes.map(n => [n.s, n.n]), [[2, 0]], 'B goes with it');
      tapCmd('sub.move', a => a.lo < lo); assert(u().lo < lo, 'MOVE: lower'); assert.strictEqual(plain(), notes0, 'no note moved');
      // a drag inside it on the notes, with the SUB tool, moves it too
      view('notes', 'grid'); C.exec('roll.sub'); U.lo.zoom = 2; U.lo.sx = 0; U.lo.vy = 0; U.lo.sy = Math.max(0, rows.indexOf(u().lo) - 1); H.frames(2);
      const g = hit('lo.n.grid'), r0 = U.lo.sy, cell = (s, n) => [g.x + (s + 0.5) * 24, g.y + g.h - (rows.indexOf(n) - r0 + 1) * 22 + 11];
      const was = at(); H.drag(...cell(was[0], was[2]), ...cell(was[0] + 2, was[2]), 6, touch); assert.deepStrictEqual(at(), [was[0] + 2].concat(was.slice(1)), 'dragged two steps later');
      K.lint.clear(); K.overlaps.clear(); view('notes', 'subs'); H.frames(1); assert.deepStrictEqual([[...K.lint.keys()], [...K.overlapCheck()]], [[], []], 'the lints hold with the box\'s rows');
      C.exec('roll.draw'); void E;
    });
    while (window.S88Doc.canUndo() && json() !== start) V.undo();
    assert.strictEqual(json(), start);
  };

  T['lo-res: a sound saved with SAVE as a user preset (named on the keyboard), found in FILES as yours, deleted'] = async () => {
    await lores(async () => {
      const t = trackOfMode(0); V.selectTrack(t); tapId('lo.tab.more'); tapId('lo.more.sound'); C.exec('lo.view', { page: 'sound', v: 'main' }); H.frames(1);
      tap(...H.center(K.hits.find(h => h.cmd === 'sound.keep'))); assert(K.edit, 'SAVE asks for a name on the keyboard');
      for (let k = 0; k < 20; ++k) tapId('lo.kb.del'); tapId('lo.kb.1.0'); tapId('lo.kb.ok'); await H.until(() => (window.S88L.user.patches || []).some(u => u.name === 'Q'));
      tapId('lo.tab.more'); tapId('lo.more.files'); C.exec('lo.view', { page: 'files', v: 'presets' }); C.exec('presets.kind', { v: 0 }); C.exec('presets.cat', { cat: 'ALL' }); H.frames(1);
      let mine = null; for (let k = 0; k < 40 && !mine; ++k) { H.frames(1); mine = K.hits.find(h => h.cmd === 'presets.pick' && h.h >= 20 && (h.leads || []).includes('preset.delete')); if (!mine) { U.lo.scr['lo.fl.p'] = U.lo.scr['lo.fl.p'] || { y: 0, v: 0 }; U.lo.scr['lo.fl.p'].y += 56; } }
      assert(mine, 'the kept sound in the list, marked yours'); tap(...H.center(mine));
      tapId('lo.fl.pdel'); assert(K.dialog, 'it asks'); tapId('dlg.b1'); await H.until(() => !(window.S88L.user.patches || []).some(u => u.name === 'Q'));
      assert(C.reached.get('preset.delete') > 0, 'deleted');
    });
  };

  T['lo-res: SAMPLE CHOP by a finger (section 31): the chosen chopped, its slices TO KEYS (SLICE on the operator), TO PADS; a driver preset'] = async () => {
    const start = json();
    await lores(async () => {
      const t = trackOfMode(0); V.selectTrack(t); U.op = 0;
      const g = window.S88D.sampleGroups().find(x => x.zones === 1 && !x.user); assert(g, 'a one-zone instrument');
      U.sample.sel = g.group; U.sample.chopBy = V.CHOP_BY.findIndex(x => x.id === '8 PARTS');
      tapId('lo.tab.more'); tapId('lo.more.sample'); view('sample', 'chosen');
      const btn = (cmd, form = 'lo.sm.c') => { H.frames(1); // (below the fold: the page scrolled until it is whole)
        for (let k = 0; k < 30 && !K.hits.some(q => q.cmd === cmd && q.h >= 20); ++k) { const sc = U.lo.scr[form] = U.lo.scr[form] || { y: 0, v: 0 }; sc.y += 28; sc.v = 0; H.frames(1); }
        const h = K.hits.find(q => q.cmd === cmd && q.h >= 20); assert(h, 'a ' + cmd + ' button'); tap(...H.center(h)); };
      btn('sample.chop'); await H.until(() => !!(M.samples[V.sampleZoneShown()] || {}).slices);
      const sl = M.samples[V.sampleZoneShown()].slices; assert(sl.length > 1, 'CHOP made slices');
      btn('sample.toKeys');
      const op = M.song.tracks[t].patch.ops[0];
      assert.strictEqual(op.type, 'SAMPLE'); assert.strictEqual(op.slice, -2, 'BY KEY'); assert.deepStrictEqual(op.slices, sl, 'the chop goes with the song'); assert.strictEqual(op.keytrack, 0); assert.strictEqual(op.root, 60, 'slice 1 on C4');
      tapId('lo.tab.more'); tapId('lo.more.sound'); view('sound', 'op'); H.frames(1);
      btn('op.slice', 'lo.op'); row('SLICE 2'); assert.strictEqual(M.song.tracks[t].patch.ops[0].slice, 1, 'the operator plays slice 2 on every key');
      tapId('lo.tab.more'); tapId('lo.more.sample'); view('sample', 'chosen');
      assert(C.when('sample.toKit', {}), 'TO PADS can run'); btn('sample.toKit'); assert(await H.until(() => C.reached.get('sample.toKit') > 0), 'TO PADS ran');
      // a driver preset, on a sound without a driver
      const u = M.song.tracks.findIndex(x => x.mode !== 3 && x.patch && !x.patch.drv); if (u >= 0) { V.selectTrack(u); tapId('lo.tab.more'); tapId('lo.more.driver'); view('driver', 'tables'); btn('drv.preset', 'lo.drv.none'); assert(M.song.tracks[u].patch.drv, 'a driver from the preset'); }
    });
    while (window.S88Doc.canUndo() && json() !== start) V.undo();
  };

  T['lo-res: SAMPLE VINTAGE (section 62): an ERA, INTERP and CODEC by a finger, FIND LOOP; a FIR ECHO\'s TAPS'] = async () => {
    const start = json();
    await lores(async () => {
      const t = trackOfMode(0); V.selectTrack(t); U.op = 0; C.exec('op.kind', { k: 0, type: 'SAMPLE' });
      const g = window.S88D.sampleGroups().find(x => x.zones === 1 && !x.user); U.sample.sel = g.group;
      tapId('lo.tab.more'); tapId('lo.more.sample'); view('sample', 'vintage');
      const pick = (/** @type {string} */ cmd) => { H.frames(1); // (below the fold: the page scrolled until it is whole)
        for (let k = 0; k < 30 && !K.hits.some(q => q.cmd === cmd && q.h >= 20); ++k) { const sc = U.lo.scr['lo.sm.v'] = U.lo.scr['lo.sm.v'] || { y: 0, v: 0 }; sc.y += 28; sc.v = 0; H.frames(1); }
        const h = K.hits.find(q => q.cmd === cmd && q.h >= 20); assert(h, 'a ' + cmd); tap(...H.center(h)); };
      pick('sample.era'); row('16-BIT CONSOLE');
      const op = () => M.song.tracks[t].patch.ops[0];
      assert.deepStrictEqual([op().interp, op().codec, M.song.tracks[t].patch.rate], [3, 1, 1], 'the console by a finger');
      pick('sample.interp'); row('LINEAR'); assert.strictEqual(op().interp, 1, 'INTERP LINEAR');
      pick('sample.codec'); row('ADPCM 4'); assert.strictEqual(op().codec, 2, 'CODEC ADPCM 4');
      assert(K.hits.some(q => q.cmd === 'op.value' && q.args && q.args.key === 'xfade'), 'XFADE');
      pick('sample.loopFind'); assert(await H.until(() => (U.sample.loops || []).length > 0), 'FIND LOOP found points');
      pick('sample.importEra'); row('12-BIT SAMPLER'); assert.strictEqual(M.song.importEra, 4, 'IMPORT ERA by a finger');
      while (V.inserts(M.song.tracks[t]).length) C.exec('insert.remove', { t, slot: 0 });
      C.exec('insert.add', { t, type: 'FIR ECHO' }); U.mix.slot = 0;
      tapId('lo.tab.mix'); view('mix', 'inserts'); H.frames(1);
      for (let k = 0; k < 30 && !K.hits.some(q => q.cmd === 'insert.fir'); ++k) { const sc = U.lo.scr['lo.mx.in'] = U.lo.scr['lo.mx.in'] || { y: 0, v: 0 }; sc.y += 28; sc.v = 0; H.frames(1); }
      assert(K.hits.some(q => q.cmd === 'insert.fir'), 'the echo\'s TAPS');
    });
    while (window.S88Doc.canUndo() && json() !== start) V.undo();
  };

  T['lo-res: ARRANGE: a section chosen, stretched by its grip, moved by its handle, opened; what a track plays there; SCENES launch'] = async () => {
    await lores(async () => {
      tapId('lo.tab.arrange'); assert.strictEqual(U.page, 'arrange'); view('arrange', 'song'); U.lo.scr['lo.ar.list'] = { y: 0, v: 0 }; H.frames(1);
      const s = M.song, n = s.sections.length; assert(n >= 2); U.arrange.at = 0; H.frames(1);
      const c0 = H.calls.length; tapId('lo.ar.s1'); assert.strictEqual(U.arrange.at, 1, 'a tap chooses');
      assert(V.chart().state === 'PLAYING' && H.calls.slice(c0).some(c => c[0] === 'locate' && c[1] === 1), 'and plays the song from it'); C.exec('transport.stop'); await H.tick(2);
      const g = hit('lo.ar.g1'), [gx, gy] = H.center(g), b0 = s.sections[1].bars; H.drag(gx, gy, gx + 40, gy, 6, touch); assert.strictEqual(M.song.sections[1].bars, b0 + 5, 'the grip: ' + b0 + ' -> ' + M.song.sections[1].bars); V.undo();
      const sc0 = M.song.sections[0].scene, h0 = hit('lo.ar.h0'), [hx, hy] = H.center(h0); H.drag(hx, hy, hx, hy + 30, 6, touch); assert.strictEqual(M.song.sections[1].scene, sc0, 'the handle moved it down one'); V.undo();
      tapId('lo.ar.s1'); assert.strictEqual(LO.viewOf('arrange'), 'section', 'again: it opens');
      U.lo.scr['lo.ar.sec'] = { y: 140, v: 0 }; H.frames(1); const t = 0, cellBtn = K.hits.find(h => h.cmd === 'lo.sheet' && h.args && h.args.kind === 'cell' && h.args.t === t && h.h >= 20); tap(...H.center(cellBtn));
      assert.strictEqual(U.lo.sheet.kind, 'cell'); row('REST'); const sc = window.S88Edits.sceneOf(M.song, 1); assert.strictEqual(sc.pats[t], -1, 'the track rests there'); V.undo();
      view('arrange', 'scenes'); const i = (M.song.curScene + 1) % 3; U.lo.scr['lo.sc.list'] = { y: 0, v: 0 }; H.frames(1); tapId('lo.sc.' + i); assert.strictEqual(M.song.curScene, i, 'stopped, it is the scene you are on');
    });
  };

  T['lo-res: pads by touch: MUTE and SOLO on NOTES\'s pads, PLAY\'s PADS, a pad dropped in a SECTION; each one undo'] = async () => {
    await lores(async () => {
      const d = trackOfMode(3), tr = () => M.song.tracks[d], pm0 = tr().padMute | 0, ps0 = tr().padSolo | 0; V.selectTrack(d);
      // NOTES: the tool MUTE, then a tap on a pad mutes it (dimmed); SOLO solos; HIT again plays it
      tapId('lo.tab.notes'); view('notes', 'grid'); U.lo.dtool = 5; H.frames(1);
      const pad = hit('lo.n.pad1'); assert(pad.h >= 26 && pad.w >= 26, 'a pad a finger wide'); assert.strictEqual(pad.cmd, 'pad.mute', 'with MUTE a tap mutes');
      tapId('lo.n.pad1'); assert.strictEqual(tr().padMute, pm0 ^ 2, 'the snare muted'); assert(V.padOff(tr(), 1)); V.undo(); assert.strictEqual(tr().padMute | 0, pm0, 'one undo');
      U.lo.dtool = 6; H.frames(1); tapId('lo.n.pad0'); assert.strictEqual(tr().padSolo, ps0 ^ 1, 'SOLO: the kick soloed'); V.undo();
      U.lo.dtool = 0; H.frames(1); assert.strictEqual(hit('lo.n.pad0').cmd, 'drum.pad', 'HIT: a tap plays it');
      // PLAY: the SET PADS (a drum track's): two rows of four, MUTE (the pad) and SOLO beside it
      tapId('lo.tab.play'); view('play', 'bars'); U.lo.set = LO.SETS.findIndex(x => x[0] === 'PADS'); H.frames(1);
      const pm = hit('lo.pm.4'), ps = hit('lo.ps.4'); assert(pm.h >= 26 && ps.w >= 26, 'finger sized');
      tapId('lo.pm.4'); assert.strictEqual(tr().padMute, pm0 ^ 16, 'muted from PLAY'); tapId('lo.ps.2'); assert.strictEqual(tr().padSolo, ps0 ^ 4, 'soloed from PLAY'); V.undo(); V.undo();
      assert.strictEqual(tr().padMute | 0, pm0); assert.strictEqual(tr().padSolo | 0, ps0);
      V.selectTrack(trackOfMode(0)); H.frames(1); assert(!H.hit('lo.pm.0'), 'not on a POLY track: its first SET instead'); assert(!C.when('lo.set', { v: LO.SETS.length - 1 }), 'PADS is a drum track\'s'); V.selectTrack(d); U.lo.set = 0;
      // ARRANGE, SECTION: under a drum track, its pads; a tap drops one from the section's scene
      tapId('lo.tab.arrange'); U.arrange.at = 0; view('arrange', 'section'); H.frames(1);
      const sc = () => window.S88Edits.sceneOf(M.song, 0), d0 = window.S88Edits.scenePads(sc(), d);
      let b = null; for (let k = 0; k < 40 && !b; ++k) { b = K.hits.find(h => h.id === 'lo.ar.pad' + d + '.0' && h.h >= 20 && h.y >= LO.R.y && h.y + h.h <= LO.R.y + LO.R.h); if (!b) { U.lo.scr['lo.ar.sec'] = { y: k * 28, v: 0 }; H.frames(1); } }
      // (and a mono track's TIE by a finger: the touch walk's reach shifts with what is on the screen)
      V.selectTrack(trackOfMode(1)); tapId('lo.tab.notes'); view('notes', 'steps'); U.lo.dtool = 0; H.frames(1); const ty = M.song.tracks[trackOfMode(1)]; const tl = JSON.stringify(ty.patterns[ty.cur].notes);
      tapId('lo.n.fl0'); assert.notStrictEqual(JSON.stringify(M.song.tracks[trackOfMode(1)].patterns[ty.cur].notes), tl, 'TIE on a step'); V.undo();
      U.lo.dtool = 1; H.frames(1); tapId('lo.n.fl0'); assert(C.reached.get('step.slide') > 0, 'SLIDE on a step'); V.undo(); U.lo.dtool = 0;
      // (and a TRANCE GATE's steps, on MIX)
      const gt = M.song.tracks.findIndex(q => window.S88V.inserts(q).length < 3); assert(gt >= 0, 'a track with room for an insert'); const ni = window.S88V.inserts(M.song.tracks[gt]).length; C.exec('insert.add', { t: gt, type: 'TRANCE GATE' }); assert.strictEqual(window.S88V.inserts(M.song.tracks[gt]).length, ni + 1, 'a TRANCE GATE added'); V.selectTrack(gt); tapId('lo.tab.mix'); view('mix', 'inserts'); U.mix.slot = window.S88V.inserts(M.song.tracks[gt]).length - 1; H.frames(1);
      let gb = null; for (let k = 0; k < 40 && !gb; ++k) { gb = K.hits.find(h => h.cmd === 'insert.gate' && h.h >= 20 && h.y >= LO.R.y && h.y + h.h <= LO.R.y + LO.R.h); if (!gb) { U.lo.scr['lo.mx.in'] = { y: k * 28, v: 0 }; H.frames(1); } }
      assert(gb, 'a gate step'); const g0 = C.reached.get('insert.gate') || 0; tap(...H.center(gb)); assert(C.reached.get('insert.gate') > g0, 'a gate step tapped'); V.undo(); V.undo(); V.selectTrack(d); tapId('lo.tab.arrange'); view('arrange', 'section'); H.frames(1);
      b = null; for (let k = 0; k < 40 && !b; ++k) { b = K.hits.find(h => h.id === 'lo.ar.pad' + d + '.0' && h.h >= 20 && h.y >= LO.R.y && h.y + h.h <= LO.R.y + LO.R.h); if (!b) { U.lo.scr['lo.ar.sec'] = { y: k * 28, v: 0 }; H.frames(1); } }
      assert(b, 'the drum track\'s pads in the section'); tap(...H.center(b)); assert.strictEqual(window.S88Edits.scenePads(sc(), d), d0 ^ 1, 'the kick dropped there'); V.undo(); assert.strictEqual(window.S88Edits.scenePads(sc(), d), d0);
    });
  };

  // (two the touch walk reaches only by chance, its reach moving with whatever else is on the screen: by a finger here)
  T['lo-res: CHORDS\'s LIBRARY leads with the built genre\'s sequences, as HI-RES\'s; a row tapped adds it'] = async () => {
    const before = json(); U.band.themes = null; await V.bandBuild('BLUES'); H.frames(1);
    await lores(async () => {
      C.exec('lo.card', { card: 'chords' }); view('chords', 'seq'); C.exec('lo.sheet', { kind: 'progLibrary' }); H.frames(1);
      const items = LO.sheetDef(U.lo.sheet).items, hi = V.chordLib(M.song);
      assert.deepStrictEqual(items[0], { head: 'BLUES' }, 'the genre first: ' + JSON.stringify(items[0]));
      assert.deepStrictEqual(items.map(x => x.head || x.label), hi.map(x => x.head || x.name), 'the same rows as HI-RES');
      const n = M.song.progs.length; row(items[1].label); assert.strictEqual(M.song.progs.length, n + 1, 'a tap adds it'); assert(C.reached.get('prog.library') > 0);
    });
    while (window.S88Doc.canUndo() && json() !== before) V.undo();
  };
  // (two the touch walk reaches by chance or not at all: a block's HEAR, far down a long chapter, and LIVE, which wants a
  // set printed from a voice design, made here by commands: each then by a finger, scrolled into view)
  T['lo-res: by touch, HEAR on a block in HELP, and LIVE on a TABLE operator printed from a design'] = async () => {
    await window.S88App.help.load(); const before = json();
    const tapIn = (list, cmd, args) => { let h = null; const fits = q => q.cmd === cmd && Object.keys(args).every(k => (q.args || {})[k] === args[k]) && q.h >= 18 && q.y >= LO.R.y && q.y + q.h <= LO.R.y + LO.R.h;
      for (let k = 0; k < 400 && !h; ++k) { U.lo.scr[list] = { y: k * 40, v: 0, t: 0 }; H.frames(1); h = K.hits.find(fits); }
      assert(h, 'a control for ' + cmd + ' on ' + list); const r0 = C.reached.get(cmd) || 0; tap(...H.center(h)); assert(C.reached.get(cmd) > r0, cmd + ' by a tap'); assert(H.touched.has(cmd), cmd + ' by a finger'); };
    await lores(async () => {
      C.exec('help.open', { ch: 'blocks' }); H.frames(2); assert.strictEqual(U.lo.card, 'help');
      tapIn('lo.hp.blocks', 'help.hear', {});
    });
    V.selectTrack(trackOfMode(0)); H.page('design'); C.exec('design.tool', { value: 5 }); C.exec('design.new', {}); C.exec('design.use'); U.op = 0; H.frames(1);
    assert(C.when('op.live', { k: 0 }), 'LIVE offered: ' + C.whyNot('op.live', { k: 0 }));
    await lores(async () => { C.exec('lo.card', { card: 'sound' }); view('sound', 'op'); U.op = 0; H.frames(1); tapIn('lo.op', 'op.live', { k: 0 }); });
    assert.strictEqual(window.S88App.patch().ops[0].live, 1, 'LIVE on');
    while (window.S88Doc.canUndo() && json() !== before) V.undo();
  };
  // (more the touch walk reaches by chance, its path moving with what else is reached: the presets' HEAR and FEEL, a
  // set's COPY and its name)
  T['lo-res: by touch, HEAR on a groove before it is loaded, THE LIBRARY by feel, a set copied and renamed'] = async () => {
    const before = json(), tapCmd = cmd => { H.frames(1); const h = K.hits.find(q => q.cmd === cmd && q.h >= 20 && !q.disabled); assert(h, 'a control for ' + cmd);
      const r0 = C.reached.get(cmd) || 0; tap(...H.center(h)); assert(C.reached.get(cmd) > r0, cmd + ' by a tap'); assert(H.touched.has(cmd), cmd + ' by a finger'); };
    await lores(async () => {
      V.selectTrack(trackOfMode(3)); C.exec('lo.card', { card: 'files' }); view('files', 'presets'); U.files.kind = 'grooves'; U.files.cat = 'ALL'; U.files.q = ''; U.files.sel = 0; H.frames(2);
      tapCmd('preset.hear');
      // THE LIBRARY by feel: its list from a tap
      U.files.kind = 'library'; U.files.sel = 0; H.frames(2); tapId('lo.fl.feel'); const fr = C.reached.get('presets.feel') || 0;
      row(LO.sheetDef(U.lo.sheet).items[1].label); assert(C.reached.get('presets.feel') > fr && H.touched.has('presets.feel'), 'a feel by a finger');
      V.selectTrack(trackOfMode(0)); C.exec('lo.card', { card: 'table' }); view('table', 'frames'); C.exec('table.new', {}); await H.tick(4); H.wait(50); H.frames(2);
      tapCmd('table.copy');
      // the copy renamed: its name tapped, a letter typed, OK
      H.frames(1); tapId('lo.tb.name'); assert(K.edit, 'typing the name'); tapId('lo.kb.1.0'); tapId('lo.kb.ok');
      assert(C.reached.get('table.rename') > 0 && H.touched.has('table.rename'), 'RENAME by a finger');
    });
    while (window.S88Doc.canUndo() && json() !== before) V.undo();
  };
  // (the touch walk opens no chord to work on: a chord opened by a tap, then DUPLICATE, a suggestion and DELETE by a finger)
  T['lo-res: by touch, a chord opened by a tap: DUPLICATE, what often comes next, DELETE'] = async () => {
    const before = json();
    await lores(async () => {
      C.exec('lo.card', { card: 'chords' }); view('chords', 'seq'); U.chords.sel = -1;
      if (!M.song.progs.some(p => p.chords.length)) { C.exec('prog.new'); C.exec('chord.add', { p: M.song.progs.length - 1, i: -1 }); }
      U.chords.p = M.song.progs.findIndex(p => p.chords.length); U.lo.scr = {}; H.frames(1);
      const pr = () => M.song.progs[U.chords.p], n0 = pr().chords.length;
      const tile = K.hits.find(h => h.cmd === 'chord.select' && h.args && h.args.i === 0 && h.h >= 20);
      assert(tile, 'the first chord\'s tile'); tap(...H.center(tile));
      assert.strictEqual(LO.viewOf('chords'), 'chord', 'a tap opens it'); assert.strictEqual(U.chords.sel, 0);
      // a button of the chord's, scrolled into view
      const tapCmd = cmd => { let h = null; for (let k = 0; k < 12 && !h; ++k) { U.lo.scr['lo.ch.c'] = { y: k * 28, v: 0 }; H.frames(1); h = K.hits.find(q => q.cmd === cmd && q.h >= 20 && q.y >= LO.R.y && q.y + q.h <= LO.R.y + LO.R.h); }
        assert(h, 'a control for ' + cmd); const r0 = C.reached.get(cmd) || 0; tap(...H.center(h)); assert(C.reached.get(cmd) > r0, cmd + ' by a tap'); assert(H.touched.has(cmd), cmd + ' by a finger'); };
      tapCmd('chord.dup'); assert.strictEqual(pr().chords.length, n0 + 1, 'DUPLICATE');
      tapCmd('chord.suggest'); assert.strictEqual(pr().chords.length, n0 + 2, 'a suggestion added after it');
      tapCmd('chord.remove'); assert.strictEqual(pr().chords.length, n0 + 1, 'DELETE');
    });
    while (window.S88Doc.canUndo() && json() !== before) V.undo();
  };
  T['lo-res: by touch, a TABLE frame aimed at'] = async () => {
    await lores(async () => {
      // (a track with no TABLE operator: TABLE offers the tracks that have one, ITS TABLE)
      V.selectTrack(trackOfMode(3)); C.exec('lo.card', { card: 'table' }); view('table', 'wave'); const to = K.hits.find(h => h.cmd === 'table.open' && h.h >= 20);
      assert(to, 'a track that has a table'); tap(...H.center(to)); assert(C.reached.get('table.open') > 0, 'ITS TABLE');
      const p = trackOfMode(0); V.selectTrack(p); U.op = 0; const k0 = (V.patch().ops[0] || {}).type; C.exec('op.kind', { k: 0, type: 'TABLE' }); C.exec('lo.card', { card: 'table' }); view('table', 'frames');
      U.table.aim = true; H.frames(1); let f = null; for (let k = 0; k < 20 && !f; ++k) { f = K.hits.find(h => h.cmd === 'table.aimAt' && h.h >= 20 && h.y >= LO.R.y && h.y + h.h <= LO.R.y + LO.R.h); if (!f) { U.lo.scr['lo.tb.fr'] = { y: k * 34, v: 0 }; Object.keys(U.lo.scr).forEach(q => { if (/^lo\.tb/.test(q)) U.lo.scr[q] = { y: k * 34, v: 0 }; }); H.frames(1); } }
      assert(f, 'a frame to aim at'); const a0 = C.reached.get('table.aimAt') || 0; tap(...H.center(f)); assert(C.reached.get('table.aimAt') > a0, 'aimed'); U.table.aim = false;
      while (window.S88Doc.canUndo() && (V.patch().ops[0] || {}).type !== k0) V.undo();
    });
  };

  // (the frames of a set of one's own, below the fold on a small screen: the walk reaches the view, a finger the tools)
  T['lo-res: by touch, a set of one\'s own: its frames added, copied, moved, deleted; MORPH TO HERE and PLAY FROM on the frame'] = async () => {
    await lores(async () => {
      const before = json(), p = trackOfMode(0); V.selectTrack(p); U.op = 0; C.exec('op.kind', { k: 0, type: 'TABLE' });
      C.exec('lo.card', { card: 'table' }); view('table', 'frames'); C.exec('table.new', {}); await H.tick(4); H.wait(50); H.frames(2);
      const set = () => window.S88D.tableSets(M.song)[U.table.set]; assert(set() && !set().rom, 'a set of its own, chosen');
      const tapCmd = cmd => { let h = null; for (let k = 0; k < 30 && !h; ++k) { U.lo.scr['lo.tb.fr'] = { y: k * 20, v: 0 }; H.frames(1); h = K.hits.find(q => q.cmd === cmd && q.h >= 20 && q.y >= LO.R.y && q.y + q.h <= LO.R.y + LO.R.h); }
        assert(h, 'a control for ' + cmd); const r0 = C.reached.get(cmd) || 0; tap(...H.center(h)); assert(C.reached.get(cmd) > r0, cmd + ' by a tap'); assert(H.touched.has(cmd), cmd + ' by a finger'); };
      const n = () => set().frames.length, n0 = n();
      tapCmd('table.addFrame'); assert.strictEqual(n(), n0 + 1, 'ADD');
      tapCmd('table.dupFrame'); assert.strictEqual(n(), n0 + 2, 'DUP');
      C.exec('table.frame', { f: 0 }); H.frames(1); tapCmd('table.moveFrame'); assert.strictEqual(U.table.frame, 1, 'LATER: the frame one on');
      tapCmd('table.delFrame'); assert.strictEqual(n(), n0 + 1, 'DELETE');
      tapCmd('table.morphTo'); tapCmd('table.playFrom'); U.table.aim = false;
      while (window.S88Doc.canUndo() && json() !== before) V.undo();
    });
  };

  T['lo-res: by touch, GRID on a cube the operator does not play: a layer picked by a finger (38)'] = async () => {
    await lores(async () => {
      const p = trackOfMode(0); V.selectTrack(p); U.op = 0; const k0 = (V.patch().ops[0] || {}).type; C.exec('op.kind', { k: 0, type: 'TABLE' });
      const all = window.S88D.tableSets(M.song), vc = all.findIndex(x => x.name === 'VOWEL CUBE'); assert(vc >= 0 && V.patch().ops[0].table !== 'VOWEL CUBE', 'a cube it does not play');
      U.table.set = vc; U.table.layer = 0; C.exec('lo.card', { card: 'table' }); view('table', 'grid');
      let l = null; for (let k = 0; k < 40 && !l; ++k) { H.frames(1); l = K.hits.find(h => h.cmd === 'table.layer' && (h.args || {}).value === 1 && h.h >= 20); if (!l) LO.scrollBy('lo.tb.gr', 10); }
      assert(l, 'the layers as buttons, scrolled to');
      tap(...H.center(l)); assert.strictEqual(U.table.layer, 1, 'the second layer, by a finger');
      U.table.layer = 0; while (window.S88Doc.canUndo() && (V.patch().ops[0] || {}).type !== k0) V.undo();
    });
  };

  T['lo-res: MIX: a strip\'s bars; its inserts as sheets (remove, MOVE TO, COPY TO, a full strip says so); an effect\'s type; the master, SMART MIX and UNDO'] = async () => {
    const I = t => V.inserts(M.song.tracks[t]), a = 1, b = 0;
    while (I(a).length) C.exec('insert.remove', { t: a, slot: 0 }); while (I(b).length) C.exec('insert.remove', { t: b, slot: 0 });
    C.exec('insert.add', { t: a, type: 'FILTER' }); C.exec('insert.add', { t: a, type: 'TRANCE GATE' });
    await lores(async () => {
      V.selectTrack(a); tapId('lo.tab.mix'); view('mix', 'strip');
      ['LEVEL', 'PAN'].forEach(k => assert(H.hit('lo.mx.' + k + '.' + a), k));
      view('mix', 'inserts'); const more = s => K.hits.find(h => h.cmd === 'lo.sheet' && h.args && h.args.kind === 'slot' && h.args.slot === s);
      tap(...H.center(more(1))); assert.strictEqual(U.lo.sheet.kind, 'slot'); row('MOVE TO'); row('SLOT 1 HERE'); assert.deepStrictEqual(I(a).map(x => x.type), ['TRANCE GATE', 'FILTER'], 'moved within the strip'); V.undo();
      H.frames(1); tap(...H.center(more(0))); row('COPY TO'); row((b + 1) + ' '); assert.strictEqual(I(b)[0].type, 'FILTER', 'a copy on the other strip');
      C.exec('insert.add', { t: b, type: 'DRIVE' }); C.exec('insert.add', { t: b, type: 'DRIVE' }); V.selectTrack(a); H.frames(1); tap(...H.center(more(0))); row('COPY TO');
      assert(LO.SHEETS.slotTo(U.lo.sheet).items.some(x => x.hint === 'FULL' && x.label.startsWith((b + 1) + ' ')), 'a full strip says so'); C.exec('lo.sheetClose');
      V.selectTrack(a); H.frames(1); tap(...H.center(more(0))); row('REMOVE'); assert.strictEqual(I(a).length, 1, 'removed');
      view('mix', 'fx'); const tp = K.hits.find(h => h.cmd === 'fx.type'); tap(...H.center(tp)); assert.strictEqual(U.lo.sheet.kind, 'pick'); row('PLATE'); assert.strictEqual(M.song.fx[U.lo.fx | 0].type, 'PLATE'); V.undo();
      view('mix', 'master'); const lv = M.song.tracks.map(t => t.level);
      H.replyOverride = cmd => cmd === 'smartMix' ? null : undefined; tap(...H.center(K.hits.find(h => h.cmd === 'mix.smart'))); await H.until(() => !!U.mix.smart); H.frames(1); H.replyOverride = null;
      assert(U.mix.smart, 'SMART MIX ran'); tap(...H.center(K.hits.find(h => h.cmd === 'mix.smartUndo'))); assert(!U.mix.smart); assert.deepStrictEqual(M.song.tracks.map(t => t.level), lv, 'UNDO: every change');
      // its EQ and inserts (17.3): each change a line with its reason; UNDO takes them back with the levels
      const ins0 = JSON.stringify(V.inserts(M.song.tracks[1])), eq0 = JSON.stringify(M.song.tracks[1].eq || null);
      H.replyOverride = cmd => cmd === 'smartMix' ? { ops: [{ op: 'set', path: ['tracks', 1, 'eq'], value: Object.assign({}, V.EQ_DEF, { cut: 40 }) }, { op: 'set', path: ['tracks', 1, 'inserts'], value: [{ type: 'COMPRESSOR', p: [45, 46, 50, 60], steps: 0xFFFF, mix: 100, on: 1, mode: 0 }] }],
        report: { tracks: [{ t: 1, role: 'BASS', levelBefore: 70, levelAfter: 70, eq: [{ what: 'LOW CUT', to: '46 HZ', why: 'under its lowest note, C2' }], inserts: [{ type: 'COMPRESSOR', what: 'added', why: 'uneven, its level swings 11 dB' }] }], master: {} } } : undefined;
      tap(...H.center(K.hits.find(h => h.cmd === 'mix.smart'))); await H.until(() => !!U.mix.smart); H.frames(1); H.replyOverride = null;
      { const said = H.texts.map(x => x.s).join(' '); // (a long line goes on to the next: read them together)
        assert(/CUT 46 HZ · Low cut: under its lowest note, C2/.test(said) && /\+COMP · Added COMPRESSOR/.test(said), 'LO-RES lists each change with its reason'); }
      tap(...H.center(K.hits.find(h => h.cmd === 'mix.smartUndo'))); assert.strictEqual(JSON.stringify(V.inserts(M.song.tracks[1])), ins0, 'UNDO: the inserts'); assert.strictEqual(JSON.stringify(M.song.tracks[1].eq || null), eq0, 'UNDO: the EQ');
    });
    while (I(a).length) C.exec('insert.remove', { t: a, slot: 0 }); while (I(b).length) C.exec('insert.remove', { t: b, slot: 0 });
  };
  // PDC (section 69): a late track's LATENCY on STRIP, the output's and the PDC switch on MASTER
  T['lo-res: MIX: LATENCY on the strip and the master, PDC by touch (69)'] = async () => {
    try {
      H.frames(1); const mix0 = M.status.mix, n = M.song.tracks.length;
      H.statusPatch = { mix: Object.assign({}, mix0, { latency: 1063, pdc: { on: true, total: 1000, tracks: Array.from({ length: n }, (_, t) => t === 0 ? 1000 : 0), groups: [0, 0], rate: 48000 } }) };
      await lores(async () => {
        V.selectTrack(0); tapId('lo.tab.mix'); view('mix', 'strip'); LO.scrollBy('lo.mx.st', 2000); H.frames(1); // (its last row)
        assert(H.texts.some(x => x.s === 'LATENCY 21 MS'), 'the late track\'s strip says it: ' + H.texts.map(x => x.s).filter(x => /LAT|OUT/.test(x)).join('|'));
        V.selectTrack(1); LO.scrollBy('lo.mx.st', 2000); H.frames(1); assert(!H.texts.some(x => /^LATENCY/.test(x.s)), 'a track with none says nothing');
        view('mix', 'master'); LO.scrollBy('lo.mx.ms', 4000); H.frames(1); assert(H.texts.some(x => x.s === 'LATENCY 22 MS'), 'MASTER: the output\'s');
        const pd = K.hits.find(h => h.cmd === 'mix.pdc'); assert(pd, 'a PDC switch'); tap(...H.center(pd)); assert.strictEqual(M.pdc, false, 'off by a finger');
        tap(...H.center(K.hits.find(h => h.cmd === 'mix.pdc'))); assert.strictEqual(M.pdc, true, 'and on');
      });
    } finally { H.statusPatch = undefined; M.pdc = true; }
  };
  // the effects pack (37): a VOCODER's KEY picked by a finger
  T['lo-res: MIX: a VOCODER\'s KEY by touch (37)'] = async () => {
    const I = t => V.inserts(M.song.tracks[t]), a = 1, saved = M.songJSON ? M.songJSON() : JSON.stringify(M.song);
    while (I(a).length) C.exec('insert.remove', { t: a, slot: 0 });
    C.exec('insert.add', { t: a, type: 'VOCODER' }); assert.strictEqual(I(a)[0].type, 'VOCODER');
    await lores(async () => {
      V.selectTrack(a); tapId('lo.tab.mix'); view('mix', 'inserts'); U.mix.slot = 0; H.frames(1);
      let kp = null; for (let k = 0; k < 40 && !kp; ++k) { kp = K.hits.find(h => h.cmd === 'insert.key' && h.h >= 20 && h.y >= LO.R.y && h.y + h.h <= LO.R.y + LO.R.h); if (!kp) { U.lo.scr['lo.mx.in'] = { y: k * 28, v: 0 }; H.frames(1); } }
      assert(kp, 'a KEY row'); tap(...H.center(kp)); assert.strictEqual(U.lo.sheet && U.lo.sheet.kind, 'pick', 'KEY opens its list');
      row(M.song.tracks[0].name); assert.strictEqual(I(a)[0].key, 0, 'track 1 is the key'); assert(H.touched.has('insert.key'), 'by a finger');
      V.undo(); assert(I(a)[0].key == null, 'one undo');
    });
    V.setSong(saved); H.frames(1);
  };

  // a COMPRESSOR keyed by a track: its KEY HIGH-PASS dragged by a finger (35)
  T['lo-res: MIX: a keyed COMPRESSOR\'s KEY HIGH-PASS by touch (35)'] = async () => {
    const I = t => V.inserts(M.song.tracks[t]), a = 1, saved = M.songJSON ? M.songJSON() : JSON.stringify(M.song);
    while (I(a).length) C.exec('insert.remove', { t: a, slot: 0 });
    C.exec('insert.add', { t: a, type: 'COMPRESSOR' }); C.exec('insert.key', { t: a, slot: 0, value: 1 }); assert.strictEqual(I(a)[0].key, 0, 'keyed by track 1');
    await lores(async () => {
      V.selectTrack(a); tapId('lo.tab.mix'); view('mix', 'inserts'); U.mix.slot = 0; H.frames(1);
      let hp = null; for (let k = 0; k < 40 && !hp; ++k) { hp = K.hits.find(h => h.cmd === 'insert.keyHp' && h.h >= 20 && h.y >= LO.R.y && h.y + h.h <= LO.R.y + LO.R.h); if (!hp) { U.lo.scr['lo.mx.in'] = { y: k * 28, v: 0 }; H.frames(1); } }
      assert(hp, 'a KEY HIGH-PASS bar'); const [cx, cy] = H.center(hp); drag(hp, cx, cy, cx + hp.w / 3, cy);
      assert((I(a)[0].keyHp || 0) > 0, 'the key high-passed'); assert(H.touched.has('insert.keyHp'), 'by a finger');
    });
    V.setSong(saved); H.frames(1);
  };
  // a lane's SHAPE picked and its INTENSITY dragged by a finger (NOTES's LANES)
  T['lo-res: NOTES: a lane\'s SHAPE and INTENSITY by touch'] = async () => {
    const saved = M.songJSON ? M.songJSON() : JSON.stringify(M.song);
    V.selectTrack(trackOfMode(0)); C.exec('lane.add', { dst: 'CUTOFF' }); const j = V.pattern().lanes.length - 1; assert(j >= 0, 'a lane'); U.roll.lane = j;
    await lores(async () => {
      tapId('lo.tab.notes'); view('notes', 'lanes'); H.frames(1);
      const inView = (cmd, k0) => { for (let k = 0; k < 20; ++k) { const h = K.hits.find(q => (q.cmd === cmd || (q.args && q.args.cmd === cmd)) && q.h >= 20 && q.y >= LO.R.y && q.y + q.h <= LO.R.y + LO.R.h); if (h) return h; U.lo.scr['lo.n.ln'] = { y: (k0 || 0) + k * 28, v: 0 }; H.frames(1); } return null; };
      assert(!K.hits.some(h => h.cmd === 'lane.intensity'), 'STEP: no INTENSITY'); const sh = inView('lane.shape'); assert(sh, 'a SHAPE');
      tap(...H.center(sh)); assert.strictEqual(U.lo.sheet && U.lo.sheet.kind, 'pick', 'SHAPE opens its list'); row('GLIDE');
      assert.strictEqual(V.pattern().lanes[j].shape, 'GLIDE', 'GLIDE'); assert(H.touched.has('lane.shape'), 'the SHAPE by a finger'); H.frames(1);
      const it = inView('lane.intensity');
      assert(it, 'an INTENSITY bar'); const i0 = V.pattern().lanes[j].intensity, [cx, cy] = H.center(it); drag(it, cx, cy, cx + it.w / 4, cy);
      assert.notStrictEqual(V.pattern().lanes[j].intensity, i0, 'the INTENSITY moved'); assert(H.touched.has('lane.intensity'), 'the INTENSITY by a finger');
    });
    V.setSong(saved); H.frames(1);
  };

  T['lo-res: MIX: the effects chain in its order, moved up and down, FEED, SYNC and its TIME, REVERB LAST, REV C, WIDTH'] = async () => {
    const saved = M.songJSON ? M.songJSON() : JSON.stringify(M.song), slot = (type, feed) => ({ type, p: [50, 50, 50, 50], ret: 60, sync: 0, div: 0, feed: feed || 0 });
    V.setSong(Object.assign(JSON.parse(saved), { fx: [slot('HALL'), slot('ECHO', 25), slot('OFF')], fxOrder: [1, 0, 2], fxPin: 0 }));
    await lores(async () => {
      tapId('lo.tab.mix'); view('mix', 'fx'); H.frames(1);
      const fxb = K.hits.filter(h => h.cmd === 'lo.fx').sort((p, q) => p.x - q.x).map(h => h.args.k); assert.deepStrictEqual(fxb, [1, 0, 2], 'in the chain\'s order');
      C.exec('lo.fx', { k: 1 }); H.frames(1);
      const fo = (f, t2) => K.hits.find(h => h.cmd === 'fx.order' && h.args.from === f && h.args.to === t2 && h.w > 0 && !h.small);
      tap(...H.center(fo(0, 1))); assert.deepStrictEqual(M.song.fxOrder, [0, 1, 2], 'ECHO later'); assert.strictEqual(M.song.fxPin, 1);
      LO.scrollBy('lo.mx.fx', 1000); H.frames(1); tap(...H.center(K.hits.find(h => h.cmd === 'fx.reverbLast'))); LO.scrollBy('lo.mx.fx', -1000); assert.deepStrictEqual(M.song.fxOrder, [1, 2, 0], 'the HALL last (the OFF slot before it)'); assert.strictEqual(M.song.fxPin, 1, 'by hand');
      const down = () => { H.frames(1); LO.scrollBy('lo.mx.fx', -1000); H.frames(1); };
      C.exec('lo.fx', { k: 1 }); down(); assert(K.hits.some(h => h.cmd === 'fx.feed'), 'ECHO feeds the HALL: a FEED bar');
      C.exec('lo.fx', { k: 0 }); down(); assert(!K.hits.some(h => h.cmd === 'fx.feed'), 'the HALL is last: none');
      // the ECHO synced, then its TIME picked from the list
      C.exec('lo.fx', { k: 1 }); down(); LO.scrollBy('lo.mx.fx', 60); H.frames(1); const sy = K.hits.find(h => h.cmd === 'fx.sync' && h.w > 0); assert(sy, 'SYNC on the page'); tap(...H.center(sy)); assert.strictEqual(M.song.fx[1].sync, 1, 'SYNC by a finger'); H.frames(1);
      const dv = K.hits.find(h => h.cmd === 'fx.div' && h.w > 0); assert(dv, 'its TIME, synced'); tap(...H.center(dv)); assert.strictEqual(U.lo.sheet.kind, 'pick');
      const d0 = M.song.fx[1].div, rows = LO.sheetDef(U.lo.sheet).items.filter(x => !x.head), pickRow = rows.find((x, i) => i !== d0); row(pickRow.label);
      assert.notStrictEqual(M.song.fx[1].div, d0, 'a TIME picked'); assert(H.touched.has('fx.div'), 'the TIME by a finger');
      LO.scrollBy('lo.mx.fx', 1000); H.frames(1); const rv = K.hits.find(h => h.cmd === 'machine.dsp'); assert(rv, 'the revision'); const r0 = (M.song.machine || {}).dsp || 'B'; tap(...H.center(rv)); assert.notStrictEqual(M.song.machine.dsp, r0);
      view('mix', 'strip'); H.frames(1); LO.scrollBy('lo.mx.st', 400); H.frames(1); assert(K.hits.some(h => h.cmd === 'track.width'), 'WIDTH on the strip');
    });
    V.setSong(saved);
  };

  T['lo-res: MORE: the cards; KEYS plays and its octave moves; a menu opens as a full-screen list; HI-RES from the list'] = async () => {
    await lores(async () => {
      tapId('lo.tab.more'); assert.strictEqual(U.lo.card, '');
      for (const p of LO.cards().filter(q => q.key !== 'more')) assert(H.hit('lo.more.' + p.key), 'a card for ' + p.key);
      tapId('lo.more.keys'); const pad = hit('lo.k.0'); assert(pad.w >= 26 && pad.h >= 26);
      H.frames(1); H.down(...H.center(pad), touch); H.up(...H.center(pad), touch); H.frames(1); assert(C.reached.get('keys.play') > 0, 'a pad plays');
      const o = U.oct; if (H.hit('lo.k.up')) { tapId('lo.k.up'); assert.strictEqual(U.oct, o + 1); tapId('lo.k.dn'); }
      tapId('lo.tab.more'); assert.strictEqual(U.lo.card, '', 'MORE again: the list');
      C.exec('file.new'); H.frames(2); assert.strictEqual(U.lo.tab, 'more'); assert.strictEqual(U.lo.card, 'files', 'NEW SONG from anywhere shows FILES');
      K.openMenu('x', 10, 10, 100, [{ label: 'ONE' }, { label: 'TWO' }], -1, i => { U.__menu = i; }, null, 'menu.song'); H.frames(1);
      const it = K.hits.find(h => h.layer === 1 && /^lo\.mn\.\d+$/.test(h.id) && h.h >= 26); assert(it, 'a row a finger can hit'); tap(...H.center(it)); assert.strictEqual(U.__menu, 0); delete U.__menu; assert(!K.menu);
      // COMPOSE: a genre tapped, NEW SONG made (it plays, COMPOSE stays), ANOTHER, UNDO; MIX IN; a double tap on a genre: ARRANGE
      V.setSong(require('fs').readFileSync(require('path').join(__dirname, '../../ui/songs/river.json'), 'utf8')); V.resetHistory(); const river = json();
      tapId('lo.tab.more'); tapId('lo.more.band'); view('band', 'genres'); C.exec('band.search', { value: '' }); H.frames(1);
      const rows = () => K.hits.filter(h => h.cmd === 'band.pick' && h.h >= 10 && h.y >= LO.R.y && h.y + h.h <= LO.R.y + LO.R.h); // (a family's heading between: the second row may be cut by the bottom)
      const r0 = rows()[0], g0 = r0.args.name; tap(...H.center(r0)); assert.strictEqual(U.band.genre, g0, 'a tap picks it');
      view('band', 'new'); U.band.seed = 5; tapId('lo.bd.n.3.0'); await H.tick(8); H.frames(1);
      assert(C.reached.get('band.newSong') > 0 && M.song.band.genre === g0 && M.song.band.seed === 5, 'NEW SONG: ' + JSON.stringify(M.song.band && [M.song.band.genre, M.song.band.seed]));
      assert.strictEqual(U.lo.card, 'band', 'COMPOSE stays'); assert(V.chart().state === 'PLAYING', 'it plays');
      tapId('lo.bd.n.2.1'); await H.tick(8); H.frames(1); assert.strictEqual(M.song.band.seed, 6, 'ANOTHER: the next seed');
      tapId('lo.bd.n.4.0'); tapId('lo.bd.n.4.0'); H.frames(1); assert.strictEqual(json(), river, 'UNDO twice: RIVER');
      view('band', 'mix'); tapId('lo.bd.m.1.0'); assert.strictEqual(U.band.amount, 25, '25%'); H.calls.length = 0;
      tapId('lo.bd.m.2.0'); await H.until(() => window.S88Doc.history.length === 1); await H.tick(4); H.frames(1);
      assert(C.reached.get('band.mixIn') > 0 && M.song.band.moreLike && M.song.band.moreLike.to === g0, 'MIX IN'); assert(H.calls.some(c => c[0] === 'replaceSong') && !H.calls.some(c => c[0] === 'stop'), 'at the next bar, playing on');
      assert(H.texts.some(t => /^PUSHED 25% TOWARD /i.test(t.s)), 'the line says what changed');
      tapId('lo.bd.m.3.0'); H.frames(1); assert.strictEqual(json(), river, 'UNDO');
      // a double tap (two taps, the first a tap): its song on ARRANGE, playing; two flicks are not a double tap
      view('band', 'genres'); H.frames(1); const r1 = rows()[1], g1 = r1.args.name, [x1, y1] = H.center(r1);
      H.drag(x1, y1, x1, y1 - 30, 4, touch); H.down(x1, y1, touch); H.up(x1, y1, touch); H.frames(1); await H.tick(4); assert.strictEqual(json(), river, 'a flick then a tap: no song');
      view('band', 'genres'); U.lo.scr['lo.bd.l'] = { y: 0, v: 0 }; H.frames(1); const r2 = rows()[1]; const [x2, y2] = H.center(r2);
      H.down(x2, y2, touch); H.up(x2, y2, touch); H.down(x2, y2, touch); H.up(x2, y2, touch); await H.tick(8); H.frames(1);
      assert(C.reached.get('band.play') > 0 && M.song.band.genre === r2.args.name, 'a double tap: ' + g1 + ' / ' + (M.song.band && M.song.band.genre));
      assert.strictEqual(U.lo.tab, 'arrange', 'ARRANGE'); assert.strictEqual(U.page, 'arrange', 'and HI-RES on ARRANGE'); assert(V.chart().state === 'PLAYING', 'playing');
      C.exec('transport.stop'); while (window.S88Doc.canUndo()) V.undo();
      tapId('lo.tab.more'); assert.strictEqual(U.lo.card, 'band', 'MORE: COMPOSE again, to build another'); tapId('lo.tab.more'); U.lo.scr['lo.more'] = { y: 1e9, v: 0 }; tapId('lo.hires'); // (the foot of the list: HI-RES under the cards) assert.strictEqual(U.lo.on, 0, 'HI-RES'); H.frames(1); assert.strictEqual(G.W, 1024);
    });
  };
  // the music driver (spec 24) by finger: a driver added, one table at a time, rows, a LOOP, a flag, the row's ticks
  // dragged, SETUP's chip tricks and settings from their lists, the driver removed; every step undone after
  // section 31: a DRAWN LFO drawn and its steps, GLIDE S&H's glide, ADDITIVE's partials, all by finger; another track's table
  T['lo-res: section 31 by finger: DRAWN drawn, 32 steps, GLIDE, ADDITIVE partials; a table from another track'] = () => lores(async () => {
    const saved = JSON.stringify(M.song), t = trackOfMode(0); V.selectTrack(t);
    try {
      const by = (cmd, f) => K.hits.find(h => h.cmd === cmd && (!f || f(h.args || {})));
      const tapCmd = (cmd, f) => { H.frames(1); const h = by(cmd, f); assert(h, 'a control for ' + cmd + ': ' + K.hits.map(q => q.id).slice(0, 50).join(' ')); tap(...H.center(h)); };
      C.exec('lo.card', { card: 'mod' }); view('mod', 'lfo');
      tapCmd('lfo.shape'); row('DRAWN'); assert.strictEqual(V.patch().lfo[0].shape, 11, 'DRAWN');
      const d = hit('lo.md.draw'); drag(d, d.x + 3, d.y + 3, d.x + d.w - 3, d.y + d.h - 3);
      assert(V.patch().lfo[0].steps.length === 16 && V.patch().lfo[0].steps[0] > 0, 'drawn with a finger');
      LO.scrollBy('lo.md.lfo', 300); H.frames(1); tapCmd('lfo.steps'); LO.scrollBy('lo.md.lfo', -600); H.frames(1); assert.strictEqual(V.patch().lfo[0].steps.length, 32, '32 STEPS');
      tapCmd('lfo.shape'); row('GLIDE S&H'); assert.strictEqual(V.patch().lfo[0].shape, 12);
      LO.scrollBy('lo.md.lfo', 300); H.frames(1); const g = by('lfo.glide'); assert(g, 'GLIDE'); drag(g, g.x + 4, g.y + g.h / 2, g.x + g.w - 4, g.y + g.h / 2);
      assert(V.patch().lfo[0].glide > 0, 'GLIDE dragged up');
      C.exec('lo.card', { card: 'sound' }); view('sound', 'op'); U.op = 0; H.frames(1);
      tapCmd('lo.sheet', a => a.kind === 'opKind'); row('OSC');
      tapCmd('lo.sheet', a => a.kind === 'opWave'); row('ADDITIVE'); H.frames(1); assert.strictEqual(V.patch().ops[0].wave, 28, 'ADDITIVE');
      LO.scrollBy('lo.op', 80); H.frames(1); const pb = hit('op0.parts'); drag(pb, pb.x + 3, pb.y + 4, pb.x + pb.w * 0.5, pb.y + 4);
      assert(V.patch().ops[0].partials.slice(1, 8).some(v => v > 50), 'partials drawn with a finger: ' + JSON.stringify(V.patch().ops[0].partials) + ' ' + JSON.stringify([pb.x, pb.y, pb.w, pb.h, !!pb.down, !!pb.move]));
      // TABLE on a track with no wavetable of its own: another track's
      V.patch().ops[0].type = 'TABLE'; const dt = trackOfMode(3); V.selectTrack(dt); C.exec('lo.card', { card: 'table' }); H.frames(1);
      const to = by('table.open'); if (to) { tap(...H.center(to)); }
    } finally { V.setSong(JSON.parse(saved)); H.frames(1); }
  });
  T['lo-res: DRIVER by finger: a driver, rows, a loop, a flag, ticks dragged, the chip tricks, SETUP, removed'] = () => lores(async () => {
    const O = window.S88Ops, t = trackOfMode(1); V.selectTrack(t); const path = ['tracks', t, 'patch', 'drv'], had = O.clone(O.get(M.song, path));
    if (had) C.exec('drv.remove');
    const by = (cmd, f) => K.hits.find(h => h.cmd === cmd && (!f || f(h.args || {})));
    // (TABLES is taller than the phone: scroll the form from the top until the control is whole in view)
    const tapCmd = (cmd, f, id = U.lo.card === 'driver' && LO.viewOf('driver') === 'setup' ? 'lo.drv.s' : 'lo.drv.t') => { H.frames(1); let h = by(cmd, f);
      if (!(h && h.w > 0 && !h.small) && U.lo.scr[id]) { U.lo.scr[id].y = 0; for (let i = 0; i < 80; ++i) { H.frames(1); h = K.hits.find(q => q.cmd === cmd && (!f || f(q.args || {})) && q.w > 0 && !q.small); if (h) break; LO.scrollBy(id, 10); } }
      assert(h, 'a control for ' + cmd); tap(...H.center(h)); };
    C.exec('lo.card', { card: 'driver' }); view('driver', 'tables');
    tapCmd('drv.add'); assert(O.get(M.song, path), 'ADD A DRIVER');
    tapCmd('lo.drv.tab', a => a.tab === 1); assert.strictEqual(U.drv.lo, 1, 'the WAVE table');
    tapCmd('drv.row.add', a => a.c === 0); tapCmd('drv.row.add', a => a.c === 1);
    assert.deepStrictEqual(O.get(M.song, path.concat('wave', 'rows')).map(r => r.c), [0, 1], 'a row and a LOOP');
    tapCmd('drv.row.sel', a => a.i === 0);
    LO.scrollBy('lo.drv.t', 400); H.frames(1); const tk = K.hits.find(q => q.cmd === 'drv.row.value' && q.w > 0 && !q.small); assert(tk, 'the row\'s ticks'); drag(tk, ...H.center(tk), H.center(tk)[0] + 40, H.center(tk)[1]);
    assert(O.get(M.song, path.concat('wave', 'rows', 0, 't')) > 1, 'its ticks dragged up');
    tapCmd('drv.row.flag', a => a.bit === 1);
    assert.strictEqual(O.get(M.song, path.concat('wave', 'rows', 0, 'f')), 1, 'SYNC on row 0');
    // what WAVE drives: operator A, then every one it can (section 38); the picture of the table is on the page
    tapCmd('drv.ops', a => a.k === 4); assert(O.get(M.song, path.concat('wave', 'ops')) >= 1, 'WAVE drives the operators it can');
    assert(K.hits.find(q => q.cmd === 'drv.row.sel' && /^lo\.drv\.p\.c/.test(q.id)), 'the WAVE table drawn as its waves, a cell a row');
    tapCmd('drv.row.del'); tapCmd('drv.clear');
    view('driver', 'setup');
    tapId('lo.drv.s.2.1'); row('A');
    assert.strictEqual(M.song.tracks[t].patch.ops[1].sync, 1, 'B synced to A');
    LO.scrollBy('lo.drv.s', 90); H.frames(1); tapId('lo.drv.s.6.0'); row('60 HZ');
    assert.strictEqual(O.get(M.song, path.concat('rate')), 1, '60 HZ');
    tapCmd('drv.remove'); assert(!O.get(M.song, path), 'REMOVE THE DRIVER');
    while (O.get(M.song, ['tracks', t, 'patch', 'ops', 1, 'sync'])) V.undo();
    if (had) window.S88Doc.dispatch([O.set(path, had)], { label: 'BACK' });
  });
  // a TRANCE GATE's step by finger (MIX's INSERTS, under the insert's parameters: the walk's luck alone does not always
  // scroll that far)
  T['lo-res: a TRANCE GATE step tapped open and shut on MIX'] = () => lores(async () => {
    const O = window.S88Ops, t = trackOfMode(0); V.selectTrack(t); const before = O.clone(M.song.tracks[t].inserts || []);
    C.exec('lo.tab', { tab: 'mix' }); view('mix', 'inserts');
    if ((V.inserts(M.song.tracks[t]) || []).length >= 3) C.exec('insert.remove', { t, slot: 2 });
    C.exec('insert.add', { t, type: 'TRANCE GATE' }); const slot = V.inserts(M.song.tracks[t]).findIndex(x => x.type === 'TRANCE GATE'); U.mix.slot = slot; H.frames(1);
    LO.scrollBy('lo.mx.in', 2000); LO.scrollBy('lo.mx.in', -64); H.frames(1); // (to the gate, above the AUDITION rows at the end)
    const g = K.hits.find(h => h.cmd === 'insert.gate'); assert(g, 'a gate step on the page');
    const s0 = V.inserts(M.song.tracks[t])[slot].steps; tap(...H.center(g)); assert.notStrictEqual(V.inserts(M.song.tracks[t])[slot].steps, s0, 'the step flipped');
    window.S88Doc.dispatch([O.set(['tracks', t, 'inserts'], before)], { label: 'BACK' });
  });

  // (the touch walk reaches these by chance, and its path moves with every page added: here they are reached for sure)
  T['lo-res: by a finger, STEPS (a tie, a slide, an accent, a gate) and EDIT (JOIN, the velocity bar); undo'] = async () => {
    const start = json();
    await lores(async () => {
      const m = trackOfMode(1); V.selectTrack(m); C.exec('lo.tab', { tab: 'notes' }); view('notes', 'steps'); U.lo.page = 0;
      for (const [tool, id] of [[0, 'lo.n.fl0'], [1, 'lo.n.fl1'], [2, 'lo.n.fl2']]) { U.lo.dtool = tool; H.frames(1); tapId(id); }
      tapId('lo.n.sp3');
      assert(['step.tie', 'step.slide', 'step.accent', 'step.gate'].every(id => C.reached.get(id) > 0), 'the steps by a finger');
      // the next eight steps and back (a pattern longer than a page)
      assert(V.pattern().len > 8, 'a pattern of more than a page: ' + V.pattern().len); U.lo.page = 0;
      tapId('lo.n.pgR'); assert.strictEqual(U.lo.page, 1, 'STEPS AFTER'); tapId('lo.n.pgL'); assert.strictEqual(U.lo.page, 0, 'STEPS BEFORE'); assert(H.touched.has('lo.page'), 'the page by a finger');
      const p = trackOfMode(0); V.selectTrack(p); view('notes', 'edit'); H.frames(1);
      const all = K.hits.find(h => h.cmd === 'sel.all'); tap(...H.center(all)); H.frames(1);
      const join = K.hits.find(h => h.cmd === 'sel.join'); tap(...H.center(join));
      C.exec('sel.all'); U.lo.scr['lo.n.ed'] = { y: 400, v: 0, max: 2000 }; H.frames(2); const vel = hit('lo.n.vel'); H.drag(vel.x + 4, vel.y + vel.h / 2, vel.x + vel.w / 2, vel.y + vel.h / 2, 5, touch);
      assert(C.reached.get('sel.join') > 0, 'JOIN by a finger'); assert(C.reached.get('sel.velocity') > 0, 'the velocity by a finger: ' + JSON.stringify([vel.x, vel.y, vel.w, vel.h, U.roll.sel.length]));
      U.lo.dtool = 0; U.roll.sel = [];
    });
    while (json() !== start && V.canUndo()) V.undo();
    assert.strictEqual(json(), start, 'undo');
  };

  T['lo-res: the words by a finger (spec 21.x): NOTES WORDS, a tap on a note types its word on the keyboard, SPACE and a hyphen go on; THE WORD sheet; undo'] = async () => {
    const t = M.song.tracks.findIndex(x => x.name === 'SINGER'), start = json(), W = V.W;
    await lores(async () => {
      V.selectTrack(t); C.exec('lo.tab', { tab: 'notes' }); view('notes', 'words'); U.lo.zoom = 1; U.lo.sy = -1; U.lo.sx = 0; H.frames(2);
      assert(H.texts.some(x => /^LIS|^lis/.test(x.s)), 'the notes show their words');
      const pat = () => V.pattern(), ons = () => W.onsets(pat()).map(g => g[0]);
      // a tap on the first note: its word, on the keyboard
      const g = hit('lo.n.grid'), n0 = pat().notes[ons()[0]], rows = LO.rowsOf(pat()), cw = 24; void cw;
      let tapped = false;
      for (let yy = g.y + 2; yy < g.y + g.h && !tapped; yy += 4) for (let xx = g.x + 2; xx < g.x + g.w && !tapped; xx += 4) {
        tap(xx, yy); if (K.edit && K.edit.id === W.EDIT) tapped = true; else { K.edit = null; U.words.edit = null; while (json() !== start && V.canUndo()) V.undo(); }
      }
      void n0; void rows;
      assert(tapped, 'a tap on a note puts its word on the keyboard');
      const first = U.words.edit.i;
      // typed by the keyboard's keys: H, A, -, then SPACE after LO
      const key = ch => { const h = K.hits.find(x => /^lo\.kb\.\d\.\d$/.test(x.id) && (x.label || '').toLowerCase() === ch); if (h) tap(...H.center(h)); else K.key({ key: ch, preventDefault() {} }); };
      for (const ch of 'ha') key(ch);
      key('-');
      assert.strictEqual(pat().notes[first].w, 'ha-', 'a hyphen keeps ha- and goes on: ' + pat().notes[first].w);
      assert(K.edit && U.words.edit.i !== first, 'on the next note');
      const second = U.words.edit.i;
      for (const ch of 'lo') key(ch);
      tapId('lo.kb.space');
      assert.strictEqual(pat().notes[second].w, 'lo', 'SPACE keeps lo and goes on');
      K.key({ key: 'Enter', preventDefault() {} }); assert(!K.edit, 'OK, done');
      // THE WORD: the word picked, what can be done with it
      assert(await H.until(() => { H.frames(1); return !!(W.notes(t, M.song.tracks[t].cur)[second] || {}).word; }), 'the engine knows the word');
      U.words.pick = second; H.frames(1); tapId('lo.n.word'); assert.strictEqual(U.lo.sheet.kind, 'word', 'THE WORD');
      assert(LO.sheetDef(U.lo.sheet).items.some(it => it.cmd === 'words.pron') && LO.sheetDef(U.lo.sheet).items.some(it => it.cmd === 'note.lead'), 'SAY IT AS, EARLIER');
      row('EARLIER'); assert(pat().notes[second].cl > 0, 'earlier, by a finger');
      // SAY IT AS…: its sounds on the keyboard, OK; then AS THE DICTIONARY HAS IT
      const word = W.notes(t, M.song.tracks[t].cur)[second].word;
      if (!U.lo.sheet) tapId('lo.n.word');
      row('SAY IT AS'); assert(K.dialog && K.edit, 'SAY IT AS: its sounds, to type');
      if (!K.edit.value) for (const ch of 'HH EY1 L OW0') key(ch); // (the harness's dictionary may not know it: typed)
      tapId('lo.kb.ok'); assert(!K.dialog, 'OK, done');
      assert(M.song.pron && M.song.pron[word], 'said this way in this song: ' + JSON.stringify(M.song.pron));
      if (!U.lo.sheet) tapId('lo.n.word');
      row('AS THE DICTIONARY HAS IT'); assert(!(M.song.pron && M.song.pron[word] != null), 'as the dictionary has it');
      if (!U.lo.sheet) tapId('lo.n.word');
      row('PUT IT AWAY'); assert.strictEqual(U.words.pick, -1, 'PUT IT AWAY'); assert(H.touched.has('words.pick'), 'by a finger');
    });
    while (json() !== start && V.canUndo()) V.undo();
    assert.strictEqual(json(), start, 'undo');
  };

  // the track's own TUNING (below the DAC on SOUND VOICE): the random touch walk reaches it only now and then
  T['lo-res: SOUND VOICE: the track\'s TUNING chosen by a finger, one undo'] = async () => {
    const saved = json();
    await lores(async () => {
      V.selectTrack(trackOfMode(0)); tapId('lo.tab.more'); tapId('lo.more.sound'); view('sound', 'voice');
      const t = U.track, find = () => K.hits.find(h => h.cmd === 'track.tuning' && h.h >= 20 && h.y >= 20 && h.y + h.h <= 190);
      for (let k = 0; k < 20 && !find(); ++k) { H.drag(160, 160, 160, 60, 6, touch); H.wait(400); H.frames(2); }
      const h = find(); assert(h, 'the TUNING row');
      const opts = LO.opts['track.tuning'](); assert(opts.length > 1, 'tunings to choose: ' + opts.join(', '));
      tap(...H.center(h)); row(opts[1]);
      assert(M.song.tracks[t].tuning, 'the track has its own tuning: ' + opts[1]);
      assert(H.touched.has('track.tuning'), 'reached by a finger');
      V.undo(); assert(!M.song.tracks[t].tuning, 'one undo');
    });
    assert.strictEqual(json(), saved, 'back to the start');
  };

  T['lo-res: SOUND VOICE: the DAC (the song\'s, and the track\'s own: 8-BIT) chosen by a finger, one undo'] = async () => {
    await lores(async () => {
      V.selectTrack(trackOfMode(0)); tapId('lo.tab.more'); tapId('lo.more.sound'); view('sound', 'voice');
      const find = () => K.hits.find(h => h.cmd === 'machine.dac' && h.h >= 20 && h.y >= 20 && h.y + h.h <= 190);
      for (let k = 0; k < 20 && !find(); ++k) { H.drag(160, 160, 160, 60, 6, touch); H.wait(400); H.frames(2); }
      const h = find(); assert(h, 'the DAC row');
      tap(...H.center(h)); row('CLEAN');
      assert.strictEqual((M.song.machine || {}).dac, 'CLEAN', 'CLEAN chosen');
      V.undo(); assert.notStrictEqual((M.song.machine || {}).dac, 'CLEAN', 'one undo');
      // the track's own converter, beside it: 8-BIT on this track only, SONG for the others
      const t = U.track, findT = () => K.hits.find(h => h.cmd === 'track.dac' && h.h >= 20 && h.y >= 20 && h.y + h.h <= 190);
      for (let k = 0; k < 20 && !findT(); ++k) { H.drag(160, 160, 160, 60, 6, touch); H.wait(400); H.frames(2); }
      const ht = findT(); assert(ht, 'the track DAC row');
      tap(...H.center(ht)); row('8-BIT');
      assert.strictEqual(M.song.tracks[t].dac, '8-BIT', '8-BIT on the track');
      assert(M.song.tracks.every((tr, i) => i === t || (tr.dac || 'SONG') === 'SONG'), 'the others on SONG');
      assert.strictEqual(S88D.trackDac(M.song, M.song.tracks[t]), '8-BIT', 'heard through 8-BIT');
      V.undo(); assert.strictEqual(M.song.tracks[t].dac || 'SONG', 'SONG', 'one undo');
    });
  };
  // the mod matrix's VIA (spec 31): a route's second source, chosen by a finger on MOD ROUTES
  T['lo-res: MOD ROUTES: a route added and its VIA chosen by a finger, one undo each'] = async () => {
    const saved = json();
    await lores(async () => {
      V.selectTrack(trackOfMode(0)); C.exec('lo.card', { card: 'mod' }); view('mod', 'routes');
      const used = () => (V.patch().mod || []).filter(m => V.modLo.assigned(m)).length, n0 = used();
      tapId('lo.md.rt.0.0'); // (ADD A ROUTE: the form's first control)
      row(V.modLo.GROUPS()[0].name); assert.strictEqual(used(), n0 + 1, 'a route added');
      const k = (V.patch().mod || []).map((m, i) => [m, i]).filter(([m]) => V.modLo.assigned(m)).pop()[1];
      const find = () => K.hits.find(h => h.cmd === 'mod.via' && (h.args || {}).k === k && h.h >= 20 && h.y >= 20 && h.y + h.h <= 190);
      for (let i = 0; i < 20 && !find(); ++i) { LO.scrollBy('lo.md.rt', 60); H.frames(1); }
      const h = find(); assert(h, 'route ' + (k + 1) + '\'s VIA: ' + K.hits.filter(q => q.cmd === 'mod.via').map(q => q.id + ' ' + q.y).join(', '));
      const src = M.MOD_SRCS[2]; tap(...H.center(h)); row(typeof src === 'string' ? src : src.name || src.label);
      assert.strictEqual(V.patch().mod[k].via, 2, 'VIA: the second source');
      assert(H.touched.has('mod.via'), 'reached by a finger');
      V.undo(); assert(!V.patch().mod[k].via, 'one undo'); V.undo(); assert.strictEqual(used(), n0, 'and the route');
    });
    assert.strictEqual(json(), saved, 'back to the start');
  };
  T['lo-res: MIX: an insert opened: a setting dragged and a gate step tapped by a finger'] = async () => {
    const I = t => V.inserts(M.song.tracks[t]), a = 1;
    while (I(a).length) C.exec('insert.remove', { t: a, slot: 0 });
    C.exec('insert.add', { t: a, type: 'TRANCE GATE' });
    await lores(async () => {
      V.selectTrack(a); tapId('lo.tab.mix'); view('mix', 'inserts'); U.mix.slot = 0; H.frames(1);
      const seen = f => K.hits.find(h => f(h) && h.h >= 20 && h.y >= 20 && h.y + h.h <= 190);
      const find = f => { for (let k = 0; k < 20 && !seen(f); ++k) { H.drag(160, 170, 160, 90, 6, touch); H.wait(400); H.frames(2); } return seen(f); };
      const p = find(h => h.cmd === 'insert.param'); assert(p, 'a setting');
      const before = JSON.stringify(I(a)[0].p), [px, py] = H.center(p); drag(p, px, py, Math.min(p.x + p.w - 2, px + 40), py);
      assert.notStrictEqual(JSON.stringify(I(a)[0].p), before, 'a setting moved'); V.undo();
      const g = find(h => h.cmd === 'insert.gate'); assert(g, 'a gate step');
      const s0 = I(a)[0].steps; tap(...H.center(g)); assert.notStrictEqual(I(a)[0].steps, s0, 'a step turned'); V.undo();
    });
    while (I(a).length) C.exec('insert.remove', { t: a, slot: 0 });
  };

  // TABLE on a track with no wavetable offers the tracks that have one: a finger opens one (the walk's path no longer
  // passes it on every run)
  T['lo-res: TABLE on a drum track: a track with a wavetable, opened by a finger'] = async () => {
    const d = trackOfMode(3), has = M.song.tracks.findIndex((t, i) => V.tableOpOf(i) >= 0); if (has < 0) return;
    await lores(async () => {
      V.selectTrack(d); U.op = Math.max(0, V.patch().ops.findIndex(o => (o.type || 'OFF') !== 'TABLE')); C.exec('lo.card', { card: 'table' }); U.lo.view.table = 'wave'; H.frames(2);
      const b = K.hits.find(h => h.cmd === 'table.open' && h.h >= 20); assert(b, 'a track with a wavetable offered: ' + U.page + ' ' + K.hits.map(h => h.cmd || h.id).join(' '));
      tap(...H.center(b)); assert(V.tableOpOf(U.track) >= 0, 'opened: the track has its table');
    });
  };

  // the same as HI-RES (kernel.js's SCENE and ARRANGE tests), by a finger
  T['lo-res: SCENE loops and never stops, the LCD names the scene, a scene tapped takes over at the bar, PLAY goes back; a section tapped plays from it'] = async () => {
    const X = window.S88Transport, E = window.S88Edits, mode = m => ({ playing: true, posSteps: 0, bar: 0, rec: false, mode: m, metro: false, bpm: 104 });
    U.transport = X.initial();
    await lores(async () => {
      tapId('lo.tab.arrange'); view('arrange', 'song'); U.lo.scr['lo.ar.list'] = { y: 0, v: 0 }; U.arrange.at = 0; H.frames(1);
      const s = M.song, c0 = H.calls.length;
      // a section tapped (not the chosen one): the song from its start
      tapId('lo.ar.s2'); await H.tick(2); assert.strictEqual(U.arrange.at, 2); assert.strictEqual(V.chart().state, 'PLAYING', 'a tap plays the song');
      assert.deepStrictEqual(H.calls.slice(c0).filter(c => c[0] === 'locate' || c[0] === 'play'), [['locate', 2], ['play']], 'from section 3');
      // SCENE while the song plays: the scene playing loops from the bar; again: still looping
      const want = E.sceneIndex(s, s.sections[2].scene); H.statusPatch = { scene: want, transport: mode('SONG') }; H.frames(1);
      tapId('lo.t.loop'); await H.tick(2); assert.strictEqual(V.chart().state, 'LOOPING SCENE'); assert.strictEqual(M.song.curScene, want);
      H.statusPatch = { scene: want, transport: mode('PATTERN') }; H.frames(1);
      assert(H.texts.some(t => t.s === G.fit(s.scenes[want].name, 40, 'small')), 'the LCD names the scene looping');
      tapId('lo.t.loop'); await H.tick(2); assert.strictEqual(V.chart().state, 'LOOPING SCENE', 'SCENE again: still looping');
      // SCENES: a tile tapped loops that scene from the bar
      view('arrange', 'scenes'); U.lo.scr['lo.sc.list'] = { y: 0, v: 0 }; H.frames(1); const other = want === 0 ? 1 : 0, n = H.calls.length;
      tapId('lo.sc.' + other); await H.tick(2); assert.strictEqual(V.chart().state, 'LOOPING SCENE'); assert.deepStrictEqual(H.calls.slice(n).filter(c => c[0] === 'launchScene').map(c => c[1]), [other]);
      // PLAY: the song again, from the looping scene's section, at the bar
      const k = s.sections.findIndex(x => x.scene === s.scenes[other].id); H.statusPatch = { scene: other, transport: mode('PATTERN') }; H.frames(1);
      const n2 = H.calls.length; tapId('lo.t.play'); await H.tick(2); assert.strictEqual(V.chart().state, 'PLAYING');
      if (k >= 0) assert.deepStrictEqual(H.calls.slice(n2).filter(c => c[0] === 'locate').map(c => c[1]), [k], 'from its section');
      assert(!H.calls.slice(c0).some(c => c[0] === 'stop'), 'never stopped');
      H.statusPatch = null; tapId('lo.t.stop'); await H.tick(2); assert.strictEqual(V.chart().state, 'STOPPED', 'STOP stops');
    });
  };
  // (PAINT's panels show their own rows only with a picture, a brush or a cycle to show: each one, scrolled through, at every size)
  T['lo-res: PAINT, every panel with a picture, a brush and a cycle, at every width and held upright: the lints hold'] = async () => {
    await lores(async () => {
      K.lint.clear(); V.errors.length = 0; const over = [], h0 = Doc.history.length;
      C.exec('lo.tab', { tab: 'more' }); C.exec('lo.card', { card: 'vid' }); view('vid', 'paint');
      C.exec('paint.slot', { value: 0 }); C.exec('paint.stroke', { pts: [[20, 20], [60, 40]], tool: 'DRAW', fg: 5 }); C.exec('paint.addFrame');
      C.exec('paint.text.words', { value: 'HI' }); C.exec('paint.text.brush'); C.exec('paint.fg', { value: 9 }); C.exec('paint.bg', { value: 2 }); C.exec('paint.cycleAdd'); C.exec('paint.twitter'); C.exec('paint.photo.take');
      try {
        const grids = LO.WIDTHS.map(w => ({ w, h: 200 })).concat(LO.HEIGHTS.filter(h => h > 200).map(h => ({ w: 320, h })));
        for (const { w, h } of grids.concat([{ w: 0, h: 0 }])) { LO.grid = w ? { w, h, d: 2 } : null; // (and the size the screen picks itself, the walk's)
          for (const p of PT.panels) { C.exec('paint.panel', { key: p.key }); H.frames(1);
            for (let k = 0; k < 40; ++k) { K.overlaps.clear(); H.frames(1); K.overlapCheck().forEach(o => over.push(w + 'x' + h + ' ' + p.key + ': ' + o)); const st = U.lo.scr['lo.pt']; if (!st || st.y >= (st.max || 0)) break; LO.scrollBy('lo.pt', 60); }
            U.lo.scr['lo.pt'] = { y: 0, v: 0, t: 0 }; } }
      } finally { LO.grid = null; if (PT.tvUi().twitter) C.exec('paint.twitter'); C.exec('paint.photo.drop'); while (Doc.history.length > h0) V.undo(); H.frames(1); }
      assert.deepStrictEqual(V.errors, [], 'a page threw');
      assert.deepStrictEqual([...K.lint.values()].map(l => l.id + ' "' + l.text + '" ' + l.need + '/' + l.have), [], 'the lints (overflow, bounds, the 26 px target)');
      assert.deepStrictEqual(over, [], 'controls that overlap');
    });
  };
  // the buttons a random walk seldom finds ready (two colours apart, a brush of your own, a colour too bright for TV, a
  // cycle, a tool with settings): each set up, then reached with a finger, scrolled to on its panel
  T['lo-res: PAINT\'s buttons that need a picture set up first, each reached with a finger'] = async () => {
    await lores(async () => {
      const h0 = Doc.history.length;
      C.exec('lo.tab', { tab: 'more' }); C.exec('lo.card', { card: 'vid' }); view('vid', 'paint');
      C.exec('paint.slot', { value: 0 }); C.exec('paint.stroke', { pts: [[20, 20], [60, 40]], tool: 'DRAW', fg: 5 });
      C.exec('paint.text.words', { value: 'HI' }); C.exec('paint.text.brush'); C.exec('paint.fg', { value: 9 }); C.exec('paint.bg', { value: 2 }); C.exec('paint.cycleAdd');
      C.exec('paint.colour', { k: 200, value: 0xF0F });
      const inView = h => h.y >= LO.R.y && h.y + h.h <= LO.R.y + LO.R.h && h.h >= 24; // (whole: not cut by the list's edge)
      const reachBy = (panel, id, prep) => {
        if (prep) prep();
        C.exec('paint.panel', { key: panel }); U.lo.scr['lo.pt'] = { y: 0, v: 0, t: 0 };
        for (let k = 0; k < 60 && !H.touched.has(id); ++k) {
          H.frames(1);
          const h = K.hits.find(q => q.cmd === id && inView(q));
          if (!h) { const st = U.lo.scr['lo.pt']; if (st) { st.y = Math.min(st.max || 0, st.y + 40); st.v = 0; } continue; }
          const [x, y] = H.center(h);
          if (h.w > 3 * h.h) drag(h, h.x + h.w * 0.3, y, h.x + h.w * 0.7, y); else tap(x, y); // (a bar slid, a button tapped)
        }
        assert(H.touched.has(id), id + ' reached with a finger on ' + panel);
      };
      try {
        reachBy('TOOL', 'paint.opt', () => C.exec('paint.tool', { key: 'AIRBRUSH' }));
        reachBy('BRUSH', 'paint.brushDouble');
        reachBy('MOVE', 'paint.move.ramp', () => C.exec('paint.mode', { value: PT.MODES.indexOf('COLOUR') }));
        reachBy('PALETTE', 'paint.spread');
        reachBy('PALETTE', 'paint.copyColour');
        reachBy('PALETTE', 'paint.swap');
        reachBy('CYCLE', 'paint.cycleFrom');
        reachBy('TV', 'paint.makeSafe');
        reachBy('PHOTO', 'paint.photo.take'); reachBy('PHOTO', 'paint.photo.keep'); reachBy('PHOTO', 'paint.photo.drop', () => C.exec('paint.photo.take'));
      } finally { PT.photo.hold('', null); while (Doc.history.length > h0) V.undo(); H.frames(1); }
    });
  };
  // the filter library (section 50) by a finger: its sheet under the groups' headings, SHAPE's row named by the type
  T['lo-res: SOUND VOICE: the filter type by group, by a finger; SHAPE only for a type with one'] = async () => {
    const saved = json();
    await lores(async () => {
      V.selectTrack(trackOfMode(0)); C.exec('patch.value', { key: 'filter', value: 1 }); tapId('lo.tab.more'); tapId('lo.more.sound'); view('sound', 'voice');
      const find = () => K.hits.find(h => h.cmd === 'patch.value' && (h.args || {}).key === 'filter' && h.h >= 20 && h.y >= 20 && h.y + h.h <= 190);
      H.frames(2); for (let k = 0; k < 20 && !find(); ++k) { H.drag(160, 160, 160, 110, 6, touch); H.wait(400); H.frames(2); }
      const h = find(); assert(h, 'the filter row'); assert(!K.hits.some(q => (q.args || {}).key === 'fshape'), 'LOW 12: no SHAPE');
      tap(...H.center(h)); assert.strictEqual(U.lo.sheet && U.lo.sheet.kind, 'pick', 'its sheet');
      const heads = LO.sheetDef(U.lo.sheet).items.filter(x => x.head).map(x => x.head || x.label); assert(heads.length >= 7, 'the groups\' headings: ' + heads);
      row('LADDER 24'); assert.strictEqual(V.patch().filter, M.FILTERS.indexOf('LADDER 24'), 'chosen by a finger'); H.frames(2);
      while (window.S88Doc.canUndo() && json() !== saved) V.undo();
    });
    assert.strictEqual(json(), saved, 'back to the start');
  };
  return T;
};
