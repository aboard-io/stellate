import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {chromium,home} from './site.mjs';

/**
 * @typedef {{ request(): { url(): string }; abort(): Promise<void>; fulfill(opts: { status?: number; path?: string; headers?: Record<string, string> }): Promise<void> }} RouteLike
 * @typedef {{ message: string }} ErrorLike
 */

const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
try {
  const page=await browser.newPage({viewport:{width:390,height:840},hasTouch:true});
  /** @type {string[]} */
  const errors=[];
  page.on('pageerror',(/** @type {ErrorLike} */ e)=>{errors.push(e.message);console.error(e.message);});
  await page.route('**/*',(/** @type {RouteLike} */ route)=>{
    const url=new URL(route.request().url());
    if (url.origin!==new URL(home()).origin) return route.abort();
    const name=decodeURIComponent(url.pathname.slice(1))||'index.html';
    const base=resolve(/^s88engine\.(js|wasm)$/.test(name)?process.env.S88_ENGINE_DIR||'ui':'ui');
    const path=resolve(base,name);
    if (!path.startsWith(base+'/') || !existsSync(path)) return route.fulfill({status:404});
    return route.fulfill({path,headers:{'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'}});
  });
  await page.goto(home(''));
  await page.waitForFunction(()=>Boolean(Reflect.get(window,'S88Surface')?.whole));
  await page.evaluate(()=>{
    const surf = Reflect.get(window,'S88Surface');
    surf.page.g.U.t=1;
    surf.visit('room:sampler/in',0);
  });
  const file=page.getByRole('button',{name:'Files',exact:true});
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),file.click()]);
  const wave=await page.evaluate(()=>Array.from(Reflect.get(window,'S88PNG').wav(Int16Array.from({length:4096},(_,i)=>Math.sin(i*Math.PI/24)*17000),48000)));
  await chooser.setFiles([{name:'zone.sfz',mimeType:'text/plain',buffer:Buffer.from(
      '<group> sample=reed.wav lokey=24 hikey=72 pitch_keycenter=48 loop_start=480 loop_end=2959 loop_crossfade=0.008 loop_mode=loop_sustain seq_length=2\n'+
      '<region> seq_position=1 region_label=First\n<region> seq_position=2 region_label=Second')},
    {name:'reed.wav',mimeType:'audio/wav',buffer:Buffer.from(wave)}]);
  const rect=page.locator('canvas[aria-label="Key and velocity ranges"]');
  try {await rect.waitFor({timeout:8000});} catch(e){console.log((await page.locator('body').innerText()).slice(-550));throw e;}
  const room=rect.locator('..');
  for (const [name,text] of /** @type {const} */ ([['Root','C3'],['Low key','C1'],['Fade','8 ms'],['Release','1 ms'],['Low velocity','0'],['High velocity','127']]))
    assert.equal(await room.getByRole('slider',{name,exact:true}).getAttribute('aria-valuetext'),text);
  assert.equal(await room.locator('select').count(),0);
  for (const name of ['Loop start','Loop end','Loop fade','Off','One shot','Loop','Sustain loop','Hear','Undo']) {
    const size=await room.getByRole('button',{name,exact:true}).boundingBox();
    assert(size && size.width>=44 && size.height>=44,name);
  }
  assert(await rect.evaluate((/** @type {HTMLCanvasElement} */ c)=>Math.abs(c.width/c.height-c.clientWidth/c.clientHeight)<.01));
  const fade=room.getByRole('button',{name:'Loop fade',exact:true});
  assert(await fade.evaluate((/** @type {HTMLElement} */ e)=>e.offsetTop+e.offsetHeight<=(e.parentElement?.clientHeight ?? 0)));
  const keys=room.locator('[aria-label="Keyboard"] button');
  assert.equal(await keys.count(),7);
  for (const key of await keys.all()) {
    const size=await key.boundingBox();
    assert(size && size.width>=44 && size.height>=44);
  }
  const tap=()=>rect.tap({position:{x:145,y:76}});
  await tap();await tap();
  await room.getByRole('button',{name:'2 / 2 · Second'}).waitFor();
  await room.getByRole('button',{name:'2 here'}).tap();
  await page.getByRole('menuitemradio',{name:/1 · First/}).tap();
  await room.getByRole('button',{name:'Stop region',exact:true}).tap();
  await room.getByRole('button',{name:'Hear',exact:true}).tap();
  await page.waitForTimeout(680);
  await room.getByRole('button',{name:'Stop region',exact:true}).tap();
  await page.evaluate(()=>{
    /** @type {string[]} */
    const evs = [];
    Reflect.set(window,'keyEvents',evs);
    const M = Reflect.get(window,'S88');
    for (const id of ['noteOn','noteOff']) {
      const send=M[id];
      M[id]=(/** @type {unknown[]} */ ...args)=>{evs.push(id);return send(...args);};
    }
  });
  const key=keys.first();
  await key.scrollIntoViewIfNeeded();
  const pos=await key.boundingBox();
  assert.ok(pos);
  await page.mouse.move(pos.x+10,pos.y+10);await page.mouse.down();
  await page.waitForTimeout(680);
  assert.deepEqual(await page.evaluate(()=>Reflect.get(window,'keyEvents')),['noteOn']);
  await page.mouse.up();
  assert.deepEqual(await page.evaluate(()=>Reflect.get(window,'keyEvents')),['noteOn','noteOff']);
  await room.getByRole('button',{name:'Off',exact:true}).tap();
  await fade.waitFor({state:'detached'});
  await room.getByRole('button',{name:'Undo',exact:true}).tap();
  await fade.waitFor();
  await page.evaluate(()=>Reflect.get(window,'S88C').exec('sample.region',{t:1,i:0,values:{loop_start:0,loop_crossfade:0}}));
  await room.getByText(/Move In past/).waitFor();
  assert.equal(await fade.count(),0);
  await room.getByRole('button',{name:'One shot',exact:true}).tap();
  await room.getByRole('button',{name:'Loop start',exact:true}).waitFor({state:'detached'});
  await rect.evaluate((/** @type {HTMLElement} */ e)=>e.scrollIntoView({block:'nearest'})); // (the view draws itself again after Off)
  const b=await rect.boundingBox();
  assert.ok(b);
  await page.mouse.move(b.x+b.width*.4,b.y+80);await page.mouse.down();
  await page.mouse.move(b.x+b.width*.45,b.y+80);await page.mouse.up();
  const region=()=>page.evaluate(()=>Reflect.get(window,'S88').song.tracks[1].patch.sampler.regions[0]);
  assert((await region()).lokey>24);
  await page.getByRole('button',{name:'Find a loop'}).click();
  await page.waitForFunction(()=>Reflect.get(window,'S88').song.tracks[1].patch.sampler.regions[0].loop_mode==='loop_continuous');
  assert.equal((await region()).loop_mode,'loop_continuous');
  const [zip]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Save SFZ'}).click()]);
  assert.match(zip.suggestedFilename(),/\.zip$/);
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
