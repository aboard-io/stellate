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
import {engine} from '../song-engine.mjs';
const root = join(import.meta.dirname,'../..');

/** @type {PluginEntry[]} */
const all = JSON.parse(readFileSync(join(root, 'plugins/catalog.json'), 'utf8')).plugins, only = process.argv.slice(2), list = all.filter(p => !only.length || only.includes(p.id));
assert(list.length, 'no plug-in called ' + only);
const dir = process.env.S88_PAGE_DIR || mkdtempSync(join(tmpdir(), 's88-plugin-pages-'));
/** @type {Record<string,string>} */
const KINDS = {html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', png: 'image/png', svg: 'image/svg+xml'}, browser = await launch(), failed = [];
if (!process.env.S88_PAGE_DIR) for (const f of ['bake', 'page']) execFileSync(process.execPath, [join(root, `plugins/${f}.mjs`), dir, ...only], {stdio: ['ignore', 'ignore', 'inherit']});
// (a folder is in a file's name there, as the plug-in serves it)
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
  /** @returns {{inserts:PlugInsert[],joins?:object[]}} */
  const testSong = () => JSON.parse(JSON.stringify(S.song)).tracks[0];
  const answer = (/** @type {PlugMessage} */ [cmd,a,b,c,d,e]) => {
    if (cmd === 'look') return {p: S.p, program: S.program, changes: S.changes, loud: 0, hold: false};
    if (cmd === 'open') return {song: JSON.stringify(S.song), doc: S.doc ? JSON.stringify(S.doc) : '', map: S.map ? JSON.stringify(S.map) : '', p: S.p, program: S.program, changes: S.changes};
    if (cmd === 'preset') { Object.assign(S, preset(Number(a))); ++S.changes; return true; }
    if (cmd === 'turn') { if (c === S.changes) S.p[Number(a)] = Number(b); return true; }
    if (cmd === 'change') {
      if (a !== S.changes) return false;
      if (c) S.song = JSON.parse(String(c));
      if (d) S.doc = JSON.parse(String(d));
      for (const [i,x] of JSON.parse(String(e || '[]'))) S.p[i]=x;
      // (a grid is taken whole: the parameters stand where its song has them, and it is another song from now on: Core.h, change)
      if (c && window.S88Plugin.insert === 'GRID') {
        const V = window.S88PluginMoves, {params,sheet} = window.S88Plugin, {inserts} = testSong();
        S.p = params.map(q => {
          const x = inserts.find(x => x.slotId === Number(q.sets[0]?.path[3])), k = q.slot ?? -1, key = String(q.key).split('.').pop();
          const as = (k >= 0 && sheet.effects?.[x?.type || '']?.find(e => e.slot === k)) || q, move = as.sets[0];
          return x && move ? Math.max(0, V.where(as, move, k >= 0 ? x.p[k] ?? 0 : key === 'on' ? x.on : x.mix)) : 0;
        });
        ++S.changes;
      }
      return true;
    }
    if (cmd === 'wdGetState') return JSON.stringify(S.song); if (cmd === 'wdSetState') { if (b !== S.changes) return false; S.song = JSON.parse(String(a)); return true; }
    if (cmd === 'wdPower') S.west = !!a; if (cmd === 'wdNote' || cmd === 'wdStrike') S.west = true; if (cmd === 'wdTelemetry') return JSON.stringify({power: S.west, vu: 0, leadVolt: [], outLevel: [], lpg: [], pulseFlash: [], compass: []});
    return cmd === 'status' ? window.engineStatus : ''; };
  window.engineStatus = 'null'; window.drawn = 0;
  const clear = WebGL2RenderingContext.prototype.clear;
  WebGL2RenderingContext.prototype.clear = function (mask) { ++window.drawn; clear.call(this, mask); };
  window.webkit = {messageHandlers: {s88: {postMessage: async params => {
    if (!['focus', 'look', 'heard', 'status', 'wdTelemetry'].includes(params[0])) window.told.push(params);
    return answer(params);
  }}}};
};
/** @param {PlugBrowserPage} p @param {string} at */
async function drag(p,at,by=60) {
  const el=p.locator(at).first(), box=await el.boundingBox(), size=p.viewportSize();
  assert(box && size,at);
  const x=box.x+box.width/2, y=box.y+box.height/2;
  assert(x>0 && x<size.width && y>0 && y<size.height,at+' outside window');
  const horizontal=at.includes('range') || await el.getAttribute('aria-orientation')==='horizontal';
  await p.mouse.move(x,y);
  await p.mouse.down();
  await p.mouse.move(x+(horizontal?by:0),y-(horizontal?0:by),{steps:6});
  await p.mouse.up();
}
/** what the real engine says of a song's table: as it starts, and half a second and a second on @param {object} song */
async function movement(song) {
  const e=await engine();
  e.call('setSong',JSON.stringify(song));
  e.call('transport',{mode:'SONG'});
  e.call('play');
  return [1,188,188].map(n=>{
    while(n--) e.block();
    return String(e.call('status'));
  });
}
/** Clockwork: its machine is drawn in 3D, moves as the engine says, rests when nothing moves or it is out of sight, turns under a hand,
 * and is another machine for another preset @param {PlugBrowserPage} p @param {PlugBank[]} bank */
async function machine(p,bank) {
  const view=p.locator('.cw-room'), box=await view.boundingBox(), size=p.viewportSize();
  assert(box && size && box.width>=size.width-1 && box.height>size.height*.9,'the machine does not fill the window');
  const shot=async()=>(await view.screenshot()).toString('base64');
  /** how many of the picture's pixels are another color @param {string} a @param {string} b */
  const changed=(a,b)=>p.evaluate(async pair=>{
    const [x,y]=await Promise.all(pair.map(async t=>{
      const m=await createImageBitmap(new Blob([Uint8Array.from(atob(t),c=>c.charCodeAt(0))],{type:'image/png'}));
      const g=new OffscreenCanvas(m.width,m.height).getContext('2d');
      if(!g) throw Error('No 2D context');
      g.drawImage(m,0,0);
      return g.getImageData(0,0,m.width,m.height).data;
    }));
    let n=0;
    if(x && y) for(let i=0;i<x.length;i+=4)
      if(Math.abs((x[i]??0)-(y[i]??0))+Math.abs((x[i+1]??0)-(y[i+1]??0))+Math.abs((x[i+2]??0)-(y[i+2]??0))>40) ++n;
    return n;
  },[a,b]);
  const draws=async(ms=600)=>{
    const n=await p.evaluate(()=>window.drawn);
    await p.waitForTimeout(ms);
    return await p.evaluate(()=>window.drawn)-n;
  };
  const rest=async()=>{
    for(let i=0;i<20;++i) if(!await draws()) return;
    throw Error('it draws on while nothing moves');
  };
  const say=(/** @type {string|undefined} */ text)=>p.evaluate(t=>{window.engineStatus=t;},text||'null');
  const first=bank[0];
  assert(first);
  const said=await movement(first.song);
  assert(new Set(said.map(t=>JSON.stringify(JSON.parse(t).tabletop.things))).size===3,'the engine moves nothing');
  await say(said[0]);
  await p.waitForTimeout(600);
  await rest();
  const still=await shot();
  assert.equal(await changed(still,await shot()),0,'a picture at rest changes');
  await say(said[1]);
  await p.waitForTimeout(600);
  await rest();
  const moved=await shot();
  const parts=await changed(still,moved);
  assert(parts>150,'the machine does not move with the engine: '+parts);
  // out of sight it does not draw, whatever moves
  await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});});
  await p.waitForTimeout(200);
  await say(said[2]);
  assert.equal(await draws(),0,'it draws while hidden');
  await p.evaluate(()=>{Reflect.deleteProperty(document,'hidden');});
  await rest();
  // a hand goes round it, and that is nothing to the host
  const from=await shot();
  await p.evaluate(()=>{window.told.length=0;});
  await p.mouse.move(box.x+box.width/2,box.y+box.height/3);
  await p.mouse.down();
  await p.mouse.move(box.x+box.width/2+160,box.y+box.height/3,{steps:8});
  await p.mouse.up();
  await p.waitForTimeout(300);
  const round=await changed(from,await shot());
  assert(round>box.width*box.height*.1,'a drag does not go round it: '+round);
  assert.deepEqual(await p.evaluate(()=>window.told),[]);
  await p.locator('.cw-whole').click();
  await rest();
  const home=await shot();
  await say('null');
  await p.locator('#head button[aria-label="The next preset"]').click();
  await p.waitForFunction(()=>window.S88Page.program===1);
  await rest();
  const next=await changed(home,await shot());
  assert(next>box.width*box.height*.1,'another preset is not another machine: '+next);
  return `moved ${parts}, turned ${round}, next ${next} pixels`;
}
const drone='.dl-master [data-ctl="drive"] .rg';
for (const plug of list) {
  const loop=plug.id==='loop-lab', grid=plug.id==='effects-grid';
  const control=loop?'.ff-lab .rg[role=slider]:visible':plug.kind==='drone'?drone:
    grid?'.pg-open .rg[role=slider][data-k$=".mix"]:visible':'.strip .rg[role=slider]';
  const bank = readFileSync(join(dir, plug.id, 'bank.txt'), 'utf8').trim().split('\n').map(l => JSON.parse(l)), [w, h] = plug.size, p = await browser.newPage({viewport: {width: w, height: h}});
  /** @type {string[]} */
  const errors = [], told = (/** @type {string[]} */ ...cmds) => p.evaluate(c => window.told.filter(x => c.includes(x[0])), cmds), clear = () => p.evaluate(() => { window.told.length = 0; });
  p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()));
  try {
    await p.route("**/*", serve); await p.addInitScript(under, bank); await p.goto(`${address}/${plug.id}/plugin.html`); await p.waitForFunction(() => window.S88Ready, null, {timeout: 20000}); await p.waitForTimeout(300);
    // it draws: more than a few colours, a name, the presets, and nothing over the window's edge
    await p.waitForFunction(() => !window.S88Cut().length, null, {timeout: 3000}).catch(() => {}); // (a big panel fits itself once its parts are measured)
    if (process.env.SHOTS) {
      await p.waitForTimeout(2500);
      await p.screenshot({path:join(process.env.SHOTS,plug.id+'.png')});
    }
    assert.equal(await p.locator('#head h1').textContent(),plug.name);
    if(plug.id==='clockwork') {
      assert.equal(await p.locator(control).count(),2);
      console.log('     '+await machine(p,bank));
      // (and the page afresh for what follows)
      await p.goto(`${address}/${plug.id}/plugin.html`);
      await p.waitForFunction(()=>window.S88Ready,null,{timeout:20000});
      await p.waitForTimeout(600);
    } else {
      const drawn=await p.locator('#face svg *, #face canvas, #face img, #face [role=slider], #face button').count();
      assert(drawn>5,'its face is empty');
    }
    // Decode the actual face screenshot, excluding the shell and keyboard.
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
    if (loop) {
      const picture = p.locator('.lab-view').first(), slider = p.locator(control).first();
      const a = await picture.boundingBox(), b = await slider.boundingBox();
      assert(a && b);
      const names = await p.locator('.lab-flow .rg[role=slider]:visible').evaluateAll(sliders =>
        sliders.map(s => {
          const label=s.querySelector('b'), name=s.getAttribute('aria-label');
          return !!(name && s.tabIndex===0 && s.title.includes(name) && label?.getBoundingClientRect().width && label.textContent);
        }));
      assert(names.length && names.every(Boolean),'hidden or unnamed Lab slider');
      {
        const selector='.loop-length .lab-row';
        const widths = await p.locator(selector).first().evaluate(row => {
          const first=row.firstElementChild;
          if (!(first instanceof HTMLElement)) throw Error('Missing first control');
          const y=first.offsetTop;
          return [...row.children].filter(e=>e instanceof HTMLElement && e.offsetTop===y).map(e=>e.clientWidth);
        });
        assert(widths.length===5 && Math.min(...widths)>=44);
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
    assert.equal(await p.locator('#head .which').textContent(),
      await p.evaluate(()=>window.S88Plugin.presets[1]));
    if(plug.kind==='drone') {
      await p.locator('#head button[data-k$=":panel"]').click();
      await p.waitForFunction(()=>!!document.querySelector('.dl-master .rg'));
    }
    if(grid) {
      // the board: an effect is put down, joined, moved and taken away, and the shell is told the whole grid each time
      const now=()=>p.evaluate(()=>{
        const {inserts,joins=[]}=JSON.parse(JSON.stringify(window.shell.song)).tracks[0];
        return {cells:inserts.map((/** @type {PlugInsert} */ x)=>x.type==='OFF'?'off':x.type+' '+x.cell),
          ids:inserts.map((/** @type {PlugInsert} */ x)=>x.slotId),
          joins:joins.map((/** @type {{from:number,to:number,kind:string}} */ j)=>j.from+' '+j.kind+' '+j.to)};
      });
      const settled=()=>p.waitForFunction(()=>window.S88Page.changes===window.shell.changes);
      const first=await p.evaluate(()=>JSON.parse(JSON.stringify(window.shell.song)).tracks[0].inserts[0].type);
      assert.equal(await p.locator('.lg-open').count(),1);
      assert(await p.locator('.lg-open .fs svg').count(),'an effect has no picture');
      await p.locator('[data-cell="1"] .lg-empty').click();
      await p.locator('.lg-choose [data-lab=VERBLAB]').click();
      await settled();
      assert.deepEqual(await now(),{cells:[first+' 0','VERBLAB 1'],ids:[0,1],joins:['0 all 1']});
      await p.locator('.lg-seam').first().click();
      await p.locator('.lg-choices [data-kind=highs]').click();
      await settled();
      assert.deepEqual((await now()).joins,['0 highs 1']);
      await p.keyboard.press('Escape');
      // a preset of this one effect, chosen on its card, which then has its name; a control that moves away from it takes the name off
      const sound=p.locator('[data-cell="1"] .lg-sound span').first(), named=async (/** @type {string} */ name)=>{
        await p.waitForTimeout(500);
        assert.equal(await p.evaluate(()=>document.querySelector('[data-cell="1"] .lg-sound span')?.textContent),name);
      };
      await sound.click();
      await p.locator('.lg-sounds :text-is("Ducked hall")').click();
      await named('Ducked hall');
      await p.evaluate(()=>window.testPage().S88C.exec('insert.param',{slot:1,k:0,value:3}));
      await named('Preset');
      await settled();
      await p.locator('[data-cell="1"] .lg-open').focus();
      await p.keyboard.press('Alt+ArrowDown');
      await settled();
      assert.deepEqual(await now(),{cells:[first+' 0','VERBLAB 6'],ids:[0,1],joins:['0 highs 6']});
      await p.locator('[data-cell="0"] .lg-bin').click();
      await settled();
      assert.deepEqual(await now(),{cells:['VERBLAB 6'],ids:[1],joins:[]});
      // (the last of them leaves the sound as it came in, and the board can be filled again)
      await p.locator('[data-cell="6"] .lg-open').focus();
      await p.keyboard.press('Delete');
      await settled();
      assert.deepEqual((await now()).cells,['off']);
      await p.locator('[data-cell="0"] .lg-empty').click();
      await p.locator('.lg-choose [data-lab=FILTERLAB]').click();
      await settled();
      assert.deepEqual((await now()).cells,['FILTERLAB 0']);
      // its own panel, over the board: a control with no address of its own is kept too
      await p.locator('[data-cell="0"] .lg-open').click();
      await p.locator('.pg-open .lab').waitFor();
      await p.evaluate(()=>window.testPage().S88C.exec('insert.param',{slot:0,k:20,value:71}));
      await p.waitForFunction(()=>JSON.parse(JSON.stringify(window.shell.song)).tracks[0].inserts[0].p[20]===71);
      await settled();
    }
    if(plug.kind==='track' && plug.id!=='clockwork') assert.equal(await p.locator(control).count(),8);
    await clear();
    const before=await p.evaluate(()=>window.shell.p.slice());
    const changed=()=>p.evaluate(old=>window.shell.p.some((x,i)=>x!==old[i]),before);
    await drag(p,control);
    await p.waitForTimeout(600);
    if(!await changed()) {
      await drag(p,control,-60);
      await p.waitForTimeout(600);
    }
    assert(await changed(),'drag did not move a parameter');
    const moved=await told('turn','change');
    assert(moved.some(m=>m[0]==='turn' || (m[0]==='change' &&
      JSON.parse(String(m[5]||'[]')).length)),'no turn');
    for(const m of moved) if(!grid) assert.equal(m[0]==='turn'?m[3]:m[1],2,'wrong preset generation');
    if(plug.kind==='drone') assert(moved.some(m=>m[0]==='change' && m[4]),'missing drone document');
    const grips = await told('grip');
    assert(grips.length, 'a drag has no gesture');
    for (const i of new Set(grips.map(m => m[1]))) {
      const edges = grips.filter(m => m[1] === i).map(m => Number(m[2]));
      assert.equal(edges.length % 2, 0);
      assert(edges.every((edge, n) => edge === 1 - n % 2), 'unpaired gesture for ' + i);
    }
    // the host moved a parameter while the window was closed: the page's copy has it when it opens, and an edit of something else keeps it
    if (plug.kind === 'drone') {
      const i=3;
      const to=await p.evaluate(i=>{
        const S=window.shell, v=Number(S.p[i])>.5 ? .25 : .75;
        S.p[i]=v;
        ++S.changes;
        return v*100;
      },i);
      await p.waitForFunction(()=>window.S88Page.changes===window.shell.changes);
      await p.waitForTimeout(100);
      await clear();
      await drag(p,drone,-60);
      await p.waitForTimeout(100);
      const sent=(await told('change')).filter(m=>m[4]);
      assert(sent.length,'an edit tells it nothing');
      const data=String(sent.at(-1)?.[4]);
      const actual=await p.evaluate(({data,i})=>{
        const path=window.S88Page.sets(i)[0]?.sub;
        if(!path) throw Error('Missing drone address');
        return window.S88PluginMoves.at(JSON.parse(data),path);
      },{data,i});
      assert.equal(actual,to,'edit reverted the host change');
    }
    // the host moves every parameter there is while the window is open: the page's own song has each where it stands, and the page tells the host nothing back
    await clear(); await p.evaluate(() => { const S = window.shell, V = window.S88PluginMoves; S.p = window.S88Plugin.params.map((q, i) => V.snap(q, (i * 0.37 + 0.13) % 1)); }); await p.waitForFunction(() => window.S88Page.p.every((x, i) => Math.abs(x - Number(window.shell.p[i])) < 1e-6)); await p.waitForTimeout(150);
    assert.deepEqual(await told('turn', 'change', 'wdSetState'), [], 'what the host moves is sent back to it');
    if(grid) {
      const off=await p.evaluate(()=>{
        const P=window.S88Page, V=window.S88PluginMoves, [x]=P.song.tracks[0].inserts;
        return window.S88Plugin.params.flatMap((q,i)=>{
          const k=q.slot ?? -1, as=window.S88Plugin.sheet.effects?.[x.type]?.find(e=>e.slot===k), move=as?.sets[0];
          if(q.sets[0]?.path[3]!==x.slotId || k<0 || k>8 || !as || !move) return [];
          return [Math.abs(V.where(as,move,x.p[k])-Number(window.shell.p[i]))];
        });
      });
      assert(off.length===7 && off.every(d=>d<1e-5),'the page has not followed the host');
    } else if(loop || plug.kind==='drone') {
      const off=await p.evaluate(isDrone=>{
        const P=window.S88Page;
        const song=isDrone?window.S88PluginMoves.put(P.song,...window.testPage().S88DroneVoices.told(P.doc)[0]):P.song;
        return P.turned(song,.5);
      },plug.kind==='drone');
      assert.deepEqual(off,[],'the page has not followed the host');
    } else {
      const positions=await p.locator('.strip > .rg, .fader input[type=range]').evaluateAll(nodes=>
        nodes.flatMap(e=>{
          const range=e instanceof HTMLInputElement;
          const k=Reflect.get(range?e.parentElement||e:e,'param');
          if(!Number.isInteger(k)) return [];
          const value=range?Number(e.value)/1000:Reflect.get(e,'share');
          const target=Number(window.shell.p[k]);
          const steps=window.S88Page.sets(k)[0]?.choices?.length;
          const expected=steps?Math.round(target*(steps-1))/(steps-1):target;
          return [Math.abs(value-expected)];
        }));
      assert(positions.length && positions.every(d=>d<=.00051),'incorrect slider positions');
    }
    if(plug.id==='drums') {
      await clear();
      const pads=p.locator('.pads button');
      assert(await pads.count());
      for(let i=0;i<await pads.count();++i) await pads.nth(i).click();
      const notes=await told('note');
      assert.equal(notes.length,2*await pads.count());
      notes.forEach(([,k,v],i)=>{
        assert.equal(k,36+Math.floor(i/2));
        assert(i%2?v===0:Number(v)>0);
      });
    }
    if(plug.kind==='drone') {
      await clear();
      await p.locator('#head .play').click();
      assert.deepEqual((await told('hold'))[0],['hold',1]);
    }
    if(plug.kind!=='effect') {
      await clear();
      await p.evaluate(()=>document.activeElement instanceof HTMLElement && document.activeElement.blur());
      await p.keyboard.press('a');
      const notes=await told('note');
      assert(notes.length===2 && Number(notes[0]?.[2])>0 && notes[1]?.[2]===0,'typed key down and up');
    }
    assert.deepEqual(await p.evaluate(() => [...window.testPage().S88L10n.missing.keys()]), [], 'words it has not got');
    await p.evaluate(() => window.S88Faults.ready());
    assert.deepEqual(await p.evaluate(() => window.S88Faults.list), [], 'errors caught by the page');
    assert.deepEqual(errors, []); assert.deepEqual(await p.evaluate(() => window.testPage().S88Errors || []), []); console.log('ok   ' + plug.name, pixels, 'edge pixels');
  } catch (e) { failed.push(plug.name); console.log(`FAIL ${plug.name}: ${(e instanceof Error ? e.message : String(e)).split('\n').slice(0, 6).join(' | ')} ${errors.slice(0, 2).join(' | ')}`); }
  await p.close();
}
await browser.close(); if (!process.env.S88_PAGE_DIR) rmSync(dir, {recursive: true, force: true}); if (missing.size) { console.log('not among its files: ' + [...missing].join(', ')); failed.push('files'); }
console.log(failed.length ? failed.length + ' failed' : 'ok'); process.exit(failed.length ? 1 : 0);
