// The start-up screen (spec 13.8, ui/os/hires/boot.js): it shows the start-up log and nothing else, paced over MIN_MS, a
// key or a tap skips it, OFF shows nothing, SHORT has no memory test, the setting cycles and is kept, a part that
// fails is said in words with what to do (GO ON goes on, TRY AGAIN starts again), and DMAOS failing to start is said
// on the screen. The lints hold on it in both modes (overflow, the pixel rule, every icon real). The harness runs with
// it off (as a headless run has it); each test opens it again over the log of the harness's own start.
'use strict';
module.exports = (H, assert) => {
  const { G, K, V, U } = H;
  const BS = window.S88BootScreen, B = window.S88Boot, T = {};
  const texts = () => H.texts.map(t => t.s);
  const shown = () => { H.frames(1); return texts().join('\n'); };
  const close = () => { BS.replay('off'); H.frames(2); assert(!BS.showing(), 'closed again'); };
  const minFrames = mode => Math.ceil(BS.MIN_MS[mode] / 40) + 2; // (the harness's frames are 40 ms of its clock)
  const store = new Map();
  const withStore = f => { const had = global.localStorage; global.localStorage = { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
    try { return f(); } finally { if (had === undefined) delete global.localStorage; else global.localStorage = had; } };

  T['boot: every line on the start-up screen is a step that happened, in order, with what it found'] = async () => {
    const lines = BS.lines();
    assert(lines.length >= 15, 'the harness start wrote its steps: ' + lines.map(l => l.id).join(' '));
    for (const id of ['engine', 'samples', 'tables', 'isd', 'dsp', 'mxa', 'vse', 'songs', 'song', 'sounds', 'effects', 'grooves', 'band']) assert(B.line(id), 'a line for ' + id);
    for (const l of lines) { assert.strictEqual(l.state, 'ok', l.id + ' done'); assert(l.detail, l.id + ' says what it found'); assert(G.hasIcon(l.icon), l.id + ': icon ' + l.icon); }
    for (let i = 1; i < lines.length; ++i) assert(lines[i].t >= lines[i - 1].t, 'in the order they began');
    assert(/^\d+(\.\d)? MB, \d+ SAMPLES$/.test(B.line('samples').detail), 'the sample ROM: its real size and count: ' + B.line('samples').detail);
    assert.strictEqual(B.line('samples').count, H.M.samples.length);
    assert(B.line('song').detail.startsWith(H.M.song.name + ', ' + H.M.song.tracks.length + ' TRACKS'), 'the song opened: ' + B.line('song').detail);
    const ext = lines.filter(l => l.group === 'ext');
    assert(ext.length >= 10, 'the extensions found: ' + ext.map(l => l.label).join(' '));
    for (const x of ext) assert(G.iconSizes(x.icon).includes(16) && G.iconSizes(x.icon).includes(32), x.icon + ' at 16 and 32');
    // the memory test's sizes are the memory map's (one place: M.MEMORY), the sample ROM's its real size
    const regs = BS.regions();
    assert.deepStrictEqual(regs.map(r => r.name), ['ROM', 'RAM', 'VIDEO', 'VSE-88', 'SAMPLE ROM', 'SAMPLE RAM']);
    // the VSE-88 among the systems: its module loaded, its video RAM the memory map's, which the chip's own count fits
    const vse = B.line('vse'), vid = V.vid;
    assert.strictEqual(vse.label, 'VSE-88'); assert(vid.ready(), 'the chip loaded at start');
    assert.strictEqual(vse.detail, '4 CHANNELS, ' + (H.M.MEMORY.vse.size >> 10) + 'K VIDEO RAM', 'its video RAM: ' + vse.detail);
    assert.strictEqual(regs[3].size, 512 * 1024, 'the VSE-88\'s 512 KB'); assert(vid.meter().vram <= regs[3].size, 'the chip\'s video RAM fits it: ' + vid.meter().vram);
    assert.strictEqual(regs[1].size, H.M.MEMORY.ram.size);
    assert.strictEqual(regs[4].size, H.M.BUDGET.rom, 'the sample ROM: the chip budget'); assert.strictEqual(regs[5].size, H.M.MEMORY.sampleRam, 'the sample RAM: the budget, or the song\'s limit');
  };

  T['boot: HI-RES, the lines land one by one over MIN_MS and never before they happen; then it hands over'] = async () => {
    BS.replay('full');
    const all = BS.lines().length, sys = () => texts().filter(s => /^(ENGINE|SAMPLE ROM|SONG LIBRARY|SOUNDS|STELLATE BAND|SONG)$/.test(s)).length;
    H.frames(1); const early = sys();
    assert(BS.showing(), 'up'); assert(early < 6, 'not every line at once: ' + early);
    K.lint.clear();
    for (let i = 0; i < minFrames('full') - 4; ++i) H.frames(1);
    const t = shown();
    assert(BS.showing(), 'still up inside MIN_MS');
    for (const w of ['MEMORY TEST', 'SYSTEMS', 'EXTENSIONS', 'TOTAL', 'CLICK OR PRESS A KEY TO START']) assert(t.includes(w), w);
    assert(/READY IN \d+\.\d\d S/.test(t), 'how long it took');
    assert(texts().filter(s => s === 'OK').length >= Math.min(20, BS.lines().filter(l => l.group !== 'ext').length), 'the lines are in, OK'); void all;
    const sum = BS.regions().reduce((a, r) => a + r.size, 0);
    assert(t.includes(Math.floor(sum / 1024) + 'K'), 'the memory counted to its real total');
    assert.deepStrictEqual([...K.lint.values()].map(l => l.id + ' "' + l.text + '"'), [], 'nothing overflows');
    for (let i = 0; i < 6; ++i) H.frames(1);
    assert(BS.showing(), 'FULL stays up once everything is in: a press opens the machine (Paul)');
    BS.input({}); H.frames(1);
    assert(!BS.showing(), 'gone on the press');
    H.frames(1); assert(K.hits.some(h => h.id === 't.play'), 'the screen is back');
  };

  T['boot: a key or a click skips the rest of it'] = async () => {
    BS.replay('full'); H.frames(2); assert(BS.showing());
    H.key('x'); assert(!BS.showing(), 'a key: gone (loading is done)');
    BS.replay('full'); H.frames(2); H.down(500, 300); H.up(500, 300); H.frames(1); assert(!BS.showing(), 'a click: gone');
    assert(!U.keys.held.x && H.M.song, 'the key went to the start-up screen, not the keyboard');
  };

  T['boot: LO-RES, 320 x 200, the same log; the lints and the pixel rule hold in both modes'] = async () => {
    U.lo.on = 1; BS.replay('full');
    const G0 = G.g, used = []; G.g = new Proxy(G0, { get(t, k) { if (typeof k === 'string' && /^(stroke|lineTo|moveTo|arc|fillRect|drawImage|fill|rect|beginPath)$/.test(k)) used.push(k); return t[k]; } });
    try {
      K.lint.clear();
      for (let i = 0; i < 10; ++i) H.frames(1);
      assert.strictEqual(G.W, 320); assert(BS.showing());
      const t = texts().join('\n'); for (const w of ['MEMORY', 'TAP TO START']) assert(t.includes(w), w);
      assert.deepStrictEqual([...K.lint.values()].map(l => l.id + ' "' + l.text + '" ' + l.need + '/' + l.have), [], 'nothing overflows in LO-RES');
      BS.replay('full'); U.lo.on = 0; for (let i = 0; i < 10; ++i) H.frames(1); assert.strictEqual(G.W, 1024);
    } finally { G.g = G0; }
    assert.deepStrictEqual(used.filter(k => k !== 'restore'), [], 'drawn through gfx.js only');
    close(); U.lo.on = 0; H.frames(1);
  };

  T['boot: OFF shows nothing, SHORT has no memory test; setup.boot goes round and is kept'] = async () => withStore(() => {
    BS.replay('off'); H.frames(1); assert(!BS.showing(), 'OFF: nothing');
    BS.replay('short'); H.frames(1); assert(BS.showing() && !texts().includes('MEMORY TEST') && texts().includes('SYSTEMS'), 'SHORT: no memory test');
    for (let i = 0; i < minFrames('short'); ++i) H.frames(1); assert(!BS.showing(), 'SHORT: gone after its ' + BS.MIN_MS.short + ' ms');
    const host = window.S88BootMode; delete window.S88BootMode;
    try {
      store.clear(); assert.strictEqual(BS.mode(), 'short', 'the plugin starts SHORT (it opens often)');
      const C = window.S88C; C.exec('setup.boot'); assert.strictEqual(store.get('s88.boot'), 'off');
      C.exec('setup.boot'); assert.strictEqual(BS.mode(), 'full'); C.exec('setup.boot', { value: 'short' }); assert.strictEqual(BS.mode(), 'short');
      assert(/START-UP SCREEN: SHORT/.test(C.labelOf('setup.boot')));
      assert(V.songMenu().some(i => i.cmd === 'setup.boot'), 'in the song menu');
    } finally { window.S88BootMode = host; }
  });

  T['boot: a part that fails is said in words, with what to do; GO ON goes on, TRY AGAIN starts again'] = async () => {
    const l = B.line('tables'), saved = Object.assign({}, l);
    let reloads = 0; const rl = location.reload; location.reload = () => { reloads++; };
    try {
      BS.replay('full'); H.frames(1);
      B.fail('tables', 'The wavetable ROM (tables.wav) could not be read', 'TABLE operators fall back to the built-in sets. Reload to try again.');
      H.frames(2);
      const t = texts().join(' ');
      assert(K.dialog && K.dialog.title === 'A PART DID NOT LOAD', 'the dialog');
      assert(/WAVETABLE ROM: The wavetable ROM \(tables\.wav\) could not be read/.test(K.dialog.text) && /Reload to try again/.test(K.dialog.text), 'which part, why, what to do: ' + K.dialog.text);
      assert(t.includes('FAIL') && t.includes('A PART DID NOT LOAD'), 'the line says FAIL');
      for (let i = 0; i < minFrames('full') + 5; ++i) H.frames(1);
      assert(BS.showing(), 'it waits for an answer');
      H.clickId('dlg.b0'); assert.strictEqual(reloads, 1, 'TRY AGAIN starts again');
      BS.replay('full'); H.frames(2); H.clickId('dlg.b1'); H.frames(2);
      assert(!BS.showing() && !K.dialog, 'GO ON: the screen goes on without it');
    } finally { location.reload = rl; Object.keys(l).forEach(k => delete l[k]); Object.assign(l, saved); }
    H.frames(1);
  };

  T['boot: DMAOS that cannot start says so on the screen, not in a box of the page'] = async () => {
    BS.replay('full'); BS.settled(new Error('Doc.load: a test'));
    H.frames(2);
    const t = texts().join(' ');
    assert(t.includes('DMAOS could not start: Doc.load: a test') && t.includes('Reload the page to try again.'), t.slice(0, 300));
    assert(t.includes('DMAOS COULD NOT START'));
    assert(!BS.input({}), 'no skipping past it');
    close();
    const fs = require('fs'), src = fs.readFileSync(require('path').join(__dirname, '../../ui/os/shell/main.js'), 'utf8');
    assert(!/createElement\('pre'\)/.test(src), 'the DOM error box is gone');
  };
  return T;
};
