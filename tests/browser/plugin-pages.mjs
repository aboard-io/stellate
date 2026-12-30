// The Mac plug-ins' pages (plugins/ui), each put together from the files the build gives it (plugins/bake.mjs, plugins/page.mjs), with a
// stand-in for the plug-in under it. Each of them opens, draws, fits its window and has no errors; and a control, a preset and a key each
// tell the plug-in, sound and drawing in one message that says which preset it belongs to.
//   node tests/browser/plugin-pages.mjs [ID ...]        (SHOTS=folder keeps a picture of each)
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {launch} from '../../plugins/browser.mjs';
const root = join(import.meta.dirname,'../..');

/** @type {PluginEntry[]} */
const all = JSON.parse(readFileSync(join(root, 'plugins/catalog.json'), 'utf8')).plugins, only = process.argv.slice(2), list = all.filter(p => !only.length || only.includes(p.id));
assert(list.length, 'no plug-in called ' + only);
const dir = process.env.S88_PAGE_DIR || mkdtempSync(join(tmpdir(), 's88-plugin-pages-'));
/** @type {Record<string,string>} */
const KINDS = {html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', png: 'image/png', svg: 'image/svg+xml'}, browser = await launch(), failed = [];
if (!process.env.S88_PAGE_DIR) for (const f of ['bake', 'page']) execFileSync(process.execPath, [join(root, `plugins/${f}.mjs`), dir, ...only], {stdio: ['ignore', 'ignore', 'inherit']});
// (a folder is in a file's name there, as PluginShell.cpp serves it)
const missing = new Set(), address = 'https://plugins.invalid';
/** @param {PlugRoute} route */
async function serve(route) {
  const [, id='', ...rest] = decodeURIComponent(new URL(route.request().url()).pathname).split('/');
  const f = rest.join('/'), at = join(dir, id, 'page', f.replaceAll('/', '__'));
  if (!existsSync(at)) {
    if (route.request().url() === address+'/favicon.ico') return route.fulfill({status:204});
    missing.add(id + ': ' + f);
    return route.fulfill({status:404});
  }
  return route.fulfill({body:readFileSync(at), contentType:KINDS[f.split('.').pop() || ''] || 'application/octet-stream'});
}

/** the plug-in's side, in the page: it has the bank, answers as the shell does, and keeps what it was told */
/** @param {PlugBank[]} bank */
const under = bank => {
  const preset = (/** @type {number} */ i) => {
    const row = bank[i];
    if (!row) throw Error('Missing preset ' + i);
    return {program:i,p:row.p.slice(),song:row.song,doc:row.doc || null,map:row.map || null};
  };
  /** @param {Window} w @returns {w is Window & PlugWindow} */
  const ready = w => 'S88Plain' in w && 'S88Face' in w && 'S88Page' in w;
  window.testPage = () => {
    if (!ready(window)) throw Error('Plug-in page not ready');
    return window;
  };
  window.S88_FROZEN = true;
  window.told = [];
  window.shell = {...preset(0),changes:1,west:false};
  const S = window.shell;
  const answer = (/** @type {PlugMessage} */ [cmd,a,b,c,d,e]) => {
    if (cmd === 'look') return {p: S.p, program: S.program, changes: S.changes, loud: 0, hold: false};
    if (cmd === 'open') return {song: JSON.stringify(S.song), doc: S.doc ? JSON.stringify(S.doc) : '', map: S.map ? JSON.stringify(S.map) : '', p: S.p, program: S.program, changes: S.changes};
    if (cmd === 'preset') { Object.assign(S, preset(Number(a))); ++S.changes; return true; }
    if (cmd === 'turn') { if (c === S.changes) S.p[Number(a)] = Number(b); return true; }
    if (cmd === 'change') { if (a !== S.changes) return false; if (d) S.doc = JSON.parse(String(d)); for (const [i, x] of JSON.parse(String(e || '[]'))) S.p[i] = x; return true; }
    if (cmd === 'wdGetState') return JSON.stringify(S.song); if (cmd === 'wdSetState') { if (b !== S.changes) return false; S.song = JSON.parse(String(a)); return true; }
    if (cmd === 'wdPower') S.west = !!a; if (cmd === 'wdNote' || cmd === 'wdStrike') S.west = true; if (cmd === 'wdTelemetry') return JSON.stringify({power: S.west, vu: 0, leadVolt: [], outLevel: [], lpg: [], pulseFlash: [], compass: []});
    return cmd === 'status' ? 'null' : ''; };
  window.webkit = {messageHandlers: {s88: {postMessage: async params => {
    if (!['focus', 'look', 'heard', 'status', 'wdTelemetry'].includes(params[0])) window.told.push(params);
    return answer(params);
  }}}};
};
const pages = {
  /** a hand on a control, by the mouse where the control is drawn; what it must have moved */
  /** @param {PlugBrowserPage} p @param {string} at */
  async drag(p, at, up = -40) { const e = p.locator(at).first(), b = await e.boundingBox(); assert(b, 'nothing at ' + at); const size = p.viewportSize(); assert(size); assert(b.y + b.height / 2 < size.height, at + ' is below the window'); const x = b.x + b.width / 2, y = b.y + b.height / 2, [dx, dy] = await e.getAttribute('aria-orientation') === 'horizontal' || (at !== CONTROL.west && b.width > 3 * b.height) ? [-up, 0] : [0, up]; /* (a line lies on its side) */ await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx, y + dy, {steps: 6}); await p.mouse.up(); },
};
/** where each kind has a control to drag, and a key or a pad to press */
const CONTROL = {track: '.md .kn [role=slider]', effect: '.ff-lab .rg[role=slider]:visible', west: '[data-wd-knob="dist:0"]', model: '.sets [role=slider]', drums: '.panel [role=slider]', rack: '.panel [role=slider]:visible:not([aria-disabled=true])', drone: '.lab [role=slider]:visible'}, KEY = {track: '.board [data-n]', effect: '', west: '[data-wd-plate]', drums: '.pad', drone: '#head .play', model: '.board [data-n]', rack: '[data-rk-key], [data-mx-key], .board [data-n]'};
/** what is dragged in a plug-in: one with a face of its own has its points */
const control = (/** @type {PluginEntry} */ plug) => CONTROL[plug.kind];
for (const plug of list) {
  const bank = readFileSync(join(dir, plug.id, 'bank.txt'), 'utf8').trim().split('\n').map(l => JSON.parse(l)), [w, h] = plug.size, p = await browser.newPage({viewport: {width: w, height: h}});
  /** @type {string[]} */
  const errors = [], told = (/** @type {string[]} */ ...cmds) => p.evaluate(c => window.told.filter(x => c.includes(x[0])), cmds), clear = () => p.evaluate(() => { window.told.length = 0; });
  p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()));
  try {
    await p.route("**/*", serve); await p.addInitScript(under, bank); await p.goto(`${address}/${plug.id}/plugin.html`); await p.waitForFunction(() => window.S88Ready, null, {timeout: 20000}); await p.waitForTimeout(300);
    // it draws: more than a few colours, a name, the presets, and nothing over the window's edge
    await p.waitForFunction(() => !window.S88Cut().length, null, {timeout: 3000}).catch(() => {}); // (a big panel fits itself once its parts are measured)
    if (process.env.SHOTS) { await p.waitForTimeout(2500); await p.screenshot({path: join(process.env.SHOTS, plug.id + '.png')}); } assert.equal(await p.locator('#head h1').textContent(), plug.name); const drawn = await p.locator('#face').evaluate(f => f.querySelectorAll('svg *, canvas, img, [role=slider], button').length); assert(drawn > 5, 'its face is empty'); // Decode the actual face screenshot, excluding the shell and keyboard.
    const pixels = await p.evaluate(async encoded => {
      const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(encoded), c => c.charCodeAt(0))], {type:'image/png'}));
      const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d');
      if (!ctx) throw Error('No 2D context');
      ctx.drawImage(bitmap,0,0);
      const data = ctx.getImageData(0,0,bitmap.width,bitmap.height).data;
      let edges = 0;
      const byte = (/** @type {number} */ i) => data[i] ?? 0;
      for (let i=4; i<data.length; i+=4)
        if (Math.abs(byte(i)-byte(i-4))+Math.abs(byte(i+1)-byte(i-3))+Math.abs(byte(i+2)-byte(i-2)) > 60) edges++;
      return edges;
    }, (await p.locator('#face').screenshot()).toString('base64'));
    assert(pixels > 1000, 'too few drawn pixels: ' + pixels);
    if (plug.kind === 'effect') {
      const picture = p.locator('.lab-view').first(), slider = p.locator(control(plug)).first();
      const a = await picture.boundingBox(), b = await slider.boundingBox();
      assert(a && b);
      const names = await p.locator('.lab-flow .rg[role=slider]:visible').evaluateAll(sliders =>
        sliders.map(s => {
          const label=s.querySelector('b'), name=s.getAttribute('aria-label');
          return !!(name && s.tabIndex===0 && s.title.includes(name) && label?.getBoundingClientRect().width && label.textContent);
        }));
      assert(names.length && names.every(Boolean),'hidden or unnamed Lab slider');
      if (plug.id==='beat-lab' || plug.id==='delay-lab' || plug.id==='loop-lab') {
        const selector = plug.id==='beat-lab' ? '.lab-row[data-n="16"]' :
          plug.id==='delay-lab' ? '.lab-input .lab-row[data-n="5"]' : '.loop-steps';
        const widths = await p.locator(selector).first().evaluate(row => {
          const first=row.firstElementChild;
          if (!(first instanceof HTMLElement)) throw Error('Missing first control');
          const y=first.offsetTop;
          return [...row.children].filter(e=>e instanceof HTMLElement && e.offsetTop===y).map(e=>e.clientWidth);
        });
        if (plug.id==='loop-lab') assert([8,16].includes(widths.length) && Math.min(...widths)>=19);
        else assert.equal(widths.length,plug.id==='beat-lab'?8:5);
      }
      assert(a.height > h * .70 && a.y+a.height <= h+1);
      assert.equal(await p.locator('.ff-gap .ff-warn:visible').count(), 0, 'no readings expected while idle');
      await p.setViewportSize({width:w*1.5,height:h*1.5});
      await p.waitForFunction(() => window.S88Page.z === 1.5);
      const large=await picture.boundingBox(), knob=await slider.boundingBox();
      assert(large && knob && large.height > a.height*1.4 && knob.width > b.width*1.4);
      await p.setViewportSize({width:w,height:h});
      await p.waitForFunction(() => window.S88Page.z === 1);
    }
    assert.deepEqual(await p.evaluate(() => window.S88Cut()), [], 'it runs over its window');
    // a preset, by the arrow in the head
    await clear(); await p.locator('#head button[aria-label="The next preset"]').click(); await p.waitForFunction(() => window.S88Page.program === 1); assert.deepEqual((await told('preset'))[0], ['preset', 1]); await p.waitForTimeout(150);
    // a control
    await clear(); await pages.drag(p, control(plug), plug.kind === 'west' ? 40 : -40); await p.waitForTimeout(600); let moved = await told('turn', 'change', 'wdSetState');
    if (!moved.some(m => m[0] !== 'change' || m[2] || m[3])) { await pages.drag(p, control(plug), plug.kind === 'west' ? -40 : 40); await p.waitForTimeout(600); moved = await told('turn', 'change', 'wdSetState'); } // (it stood at its end)
    assert(moved.length, 'a control tells it nothing'); const last = moved[moved.length - 1]; assert(last); assert.equal(last[0] === 'turn' ? last[3] : last[0] === 'change' ? last[1] : last[2], 2, 'which preset it was turned in');
    if (last[0] === 'change' && ['rack', 'drums', 'drone'].includes(plug.kind)) assert(moved.some(m => m[0] === 'change' && (m[2] || m[3]) && m[4]), 'its sound and its drawing go together'); if (last[0] === 'wdSetState') assert.equal(last[3], '2', 'the one parameter turned, and no other');
    const grips = await told('grip');
    assert(grips.length, 'a drag has no gesture');
    for (const i of new Set(grips.map(m => m[1]))) {
      const edges = grips.filter(m => m[1] === i).map(m => Number(m[2]));
      assert.equal(edges.length % 2, 0);
      assert(edges.every((edge, n) => edge === 1 - n % 2), 'unpaired gesture for ' + i);
    }
    // a turn is one step: undone, the panel's song is as it was, and the plug-in has that
    if (['rack', 'drums'].includes(plug.kind)) {
      await p.waitForTimeout(1600); /* (two turns of one knob, one soon after the other, are one) */ const at = () => p.evaluate(() => /** @type {const} */ ([window.testPage().S88Doc.history.length, JSON.stringify(window.testPage().S88.song)])), [n, was] = await at(); await pages.drag(p, control(plug), 30); await p.waitForTimeout(700);
      let [m, now] = await at(); if (now === was) { await pages.drag(p, control(plug), -30); await p.waitForTimeout(700); [m, now] = await at(); } assert.notEqual(now, was, 'a control turns nothing'); assert.equal(m, n + 1, 'a turn is one step');
      await clear(); await p.evaluate(() => window.testPage().S88C.exec('edit.undo')); assert.deepEqual(await at(), [n, was], 'undone, it is as it was'); assert((await told('turn', 'change')).length, 'and the plug-in is told');
    }
    // what was done is told before the window can close: nothing waits
    if (['rack', 'drums'].includes(plug.kind)) { await clear(); const now = await p.evaluate(() => { const S = window.testPage().S88, was = S.song; window.testPage().S88C.exec('track.mode', {v: was.tracks[0].mode === 1 ? 0 : 1}); return window.told.filter(x => x[0] === 'change').length; }); assert.equal(now, 1, 'an edit waits'); await p.evaluate(() => window.testPage().S88C.exec('edit.undo')); }
    // the host moved a parameter while the window was closed: the page's copy has it when it opens, and an edit of something else keeps it
    if (plug.kind === 'drone') {
      const i = 3, to = await p.evaluate(i => { const S = window.shell, v = Number(S.p[i]) > 0.5 ? 0.25 : 0.75; S.p[i] = v; ++S.changes; return v * 100; }, i); await p.waitForFunction(() => window.S88Page.changes === window.shell.changes); await p.waitForTimeout(100);
      await clear(); await pages.drag(p, CONTROL.drone); await p.waitForTimeout(100); const sent = (await told('change')).filter(m => m[4]); assert(sent.length, 'an edit tells it nothing'); const sub = JSON.parse(readFileSync(join(dir, plug.id, 'plugin.json'), 'utf8')).params[i].sets[0].sub; assert.equal(await p.evaluate(([data,path]) => window.S88PluginMoves.at(JSON.parse(data), path), /** @type {const} */ ([String(sent.at(-1)?.[4]),sub])), to, 'what the host moved while it was closed is put back');
    }
    // the host moves every parameter there is while the window is open: the page's own song has each where it stands, and the page tells the host nothing back
    await clear(); await p.evaluate(() => { const S = window.shell, V = window.S88PluginMoves; S.p = window.S88Plugin.params.map((q, i) => V.snap(q, (i * 0.37 + 0.13) % 1)); }); await p.waitForFunction(() => window.S88Page.p.every((x, i) => Math.abs(x - Number(window.shell.p[i])) < 1e-6)); await p.waitForTimeout(150);
    assert.deepEqual(await told('turn', 'change', 'wdSetState'), [], 'what the host moves is sent back to it');
    const off = await p.evaluate(kind => { const V = window.S88PluginMoves, P = window.S88Page, O = window.testPage().S88Ops; const put = kind === 'drone' ? V.put(P.song, ...window.testPage().S88DroneVoices.told(P.doc)[0]) : kind === 'west' ? window.testPage().S88WestDistributor.runtime.state : ['rack', 'drums'].includes(kind) ? V.played(window.testPage().S88Hosts, O, window.testPage().S88.song) : P.song;
      return P.turned(put, 0.5).map((pair,index) => { const [i,x] = typeof pair === "number" ? [index,pair] : pair; return `${window.S88Plugin.params[i]?.name}: ${x} for ${window.shell.p[i]}`; }); }, plug.kind); assert.deepEqual(off, [], 'the page has not followed the host');
    // a key, or a pad
    if (KEY[plug.kind]) {
      const e = p.locator(KEY[plug.kind]), n = await e.count(); let b = null; for (let i = 0; i < n && !b; ++i) b = await e.nth(i).boundingBox();
      if (plug.kind !== 'drone') { assert(b, 'it draws no key'); await clear(); await p.mouse.move(b.x + b.width / 2, b.y + b.height * 0.8); await p.mouse.down(); await p.waitForTimeout(60); await p.mouse.up(); await p.waitForTimeout(150); const n = await told('note', 'wdNote', 'wdStrike'); assert(n.length, 'a key tells it nothing'); if (n[0]?.[0] === 'note') assert(n.length > 1 && Number(n[0][2]) > 0 && n.at(-1)?.[2] === 0, 'a key goes down and up: ' + JSON.stringify(n)); }
      else { await clear(); await p.locator('#head .play').click(); await p.waitForTimeout(100); assert.deepEqual((await told('hold'))[0], ['hold', 1], 'Play holds the drone'); }
      // (the computer's own keys play too)
      if (plug.kind !== 'drums') { await clear(); await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur()); await p.keyboard.press('a'); await p.waitForTimeout(100); const n = await told('note', 'wdNote'); assert(n.length, 'a typed key tells it nothing'); } }
    assert.deepEqual(await p.evaluate(() => [...window.testPage().S88L10n.missing.keys()]), [], 'words it has not got');
    await p.evaluate(() => window.S88Faults.ready());
    assert.deepEqual(await p.evaluate(() => window.S88Faults.list), [], 'errors caught by the page');
    assert.deepEqual(errors, []); assert.deepEqual(await p.evaluate(() => window.testPage().S88Errors || []), []); console.log('ok   ' + plug.name, pixels, 'edge pixels');
  } catch (e) { failed.push(plug.name); console.log(`FAIL ${plug.name}: ${(e instanceof Error ? e.message : String(e)).split('\n').slice(0, 6).join(' | ')} ${errors.slice(0, 2).join(' | ')}`); }
  await p.close();
}
await browser.close(); if (!process.env.S88_PAGE_DIR) rmSync(dir, {recursive: true, force: true}); if (missing.size) { console.log('not among its files: ' + [...missing].join(', ')); failed.push('files'); }
console.log(failed.length ? failed.length + ' failed' : 'ok'); process.exit(failed.length ? 1 : 0);
