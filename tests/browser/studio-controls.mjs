// The panel controls (ui/hw-controls.js): a knob and a slider under the pointer, the wheel, the keys and a typed value,
// on the components sheet; then one in the song, where a drag is one undo step.
import assert from 'node:assert/strict';
import {chromium, studio} from './site.mjs';

const browser = await chromium.launch();
try {
  const p = await browser.newPage({viewport:{width:1440,height:900}}), errors = [];
  p.on('pageerror',e=>errors.push(e.message));
  const part = async (q,id) => { await q.locator('.lib-nav a[data-id="'+id+'"]').evaluate(a=>a.click()); await q.waitForSelector('.lib-main[data-part="'+id+'"] .cl-hw-family'); };
  await p.goto(studio('components.html?c=knob'));
  await p.waitForSelector('.cl-hw-family .hw-knob');
  const family = p.locator('.cl-hw-family');
  const ctl = (kind,name,n=0) => family.locator(`.hw-${kind}[aria-label="${name}"]`).nth(n);
  const now = async x => +(await x.getAttribute('aria-valuenow'));
  const text = x => x.getAttribute('aria-valuetext');
  const middle = async (x,part='.hw-knob-cap') => { await x.scrollIntoViewIfNeeded(); const b = await x.locator(part).boundingBox(); return [b.x+b.width/2,b.y+b.height/2]; };
  const drag = async (x,dx,dy,part) => { const [a,b] = await middle(x,part); await p.mouse.move(a,b); await p.mouse.down(); await p.mouse.move(a+dx,b+dy,{steps:8}); await p.mouse.up(); };
  const wait = () => p.waitForTimeout(420); // (two clicks apart, and the wheel at rest)

  // ---- a knob: up is more, Shift a tenth of it, a double-click where it began
  const drive = ctl('knob','DRIVE');
  assert.equal(await now(drive),64);
  const width = (await drive.boundingBox()).width;
  await drag(drive,0,-32);
  assert.equal(await now(drive),84);
  await wait();
  await p.keyboard.down('Shift'); await drag(drive,0,32); await p.keyboard.up('Shift');
  assert.equal(await now(drive),82);
  await wait();
  await p.mouse.dblclick(...await middle(drive));
  assert.equal(await now(drive),50);
  // the wheel, and the keys
  await wait();
  await p.mouse.wheel(0,-100);
  assert.equal(await now(drive),52);
  await drive.focus();
  for (const [key,want] of [['ArrowUp',53],['PageUp',63],['ArrowLeft',62],['PageDown',52],['End',100],['Home',0],['Delete',50]]) {
    await p.keyboard.press(key); assert.equal(await now(drive),want,key);
  }
  // typed: the value under the knob opens to it; Escape leaves it
  await p.keyboard.type('73'); await p.keyboard.press('Enter');
  assert.equal(await now(drive),73);
  await p.keyboard.type('5'); await p.keyboard.press('Escape');
  assert.equal(await now(drive),73);
  assert.equal((await drive.boundingBox()).width,width,'a value changes no width');

  // ---- a frequency turns by ratio, says its unit, and is typed in it
  const cut = ctl('knob','CUTOFF');
  assert.equal(await text(cut),'880 Hz');
  await cut.focus();
  await p.keyboard.type('1.5k'); await p.keyboard.press('Enter');
  assert.equal(await text(cut),'1.50 kHz');
  const from = await now(cut); await p.keyboard.press('PageUp');
  assert(Math.abs(await now(cut)/from-Math.pow(1000,.1))<.01,'a tenth of the travel is the same ratio anywhere');

  // ---- both ways from zero: lit from the middle, zero marked and easy to stop at
  const pan = ctl('knob','PAN');
  assert.equal(await pan.locator('.hw-knob-zero').count(),1);
  await drag(pan,0,-23);
  assert.equal(await now(pan),0,'zero holds within a degree or two');
  assert.equal(await pan.locator('.hw-knob-arc').getAttribute('d'),'');

  // ---- in steps: a mark each, and whole places only
  const wave = ctl('knob','WAVE');
  assert.equal((await wave.locator('.hw-knob-track').getAttribute('d')).split('M').length-1,4);
  await wave.focus(); await p.keyboard.press('ArrowUp'); assert.equal(await now(wave),3);
  await p.keyboard.press('PageUp'); assert.equal(await now(wave),4);

  // ---- off: nothing moves it
  await drag(ctl('knob','MIX'),0,-60);
  assert.equal(await now(ctl('knob','MIX')),35);

  // ---- a slider: the cap keeps under the pointer, and comes to a press on the slot
  await part(p,'fader'); await ctl('slider','SUSTAIN').waitFor();
  const sustain = ctl('slider','SUSTAIN'), rail = await sustain.locator('.hw-sl-rail').boundingBox();
  const at = async v => { const c = await sustain.locator('.hw-sl-cap').boundingBox(), r = await sustain.locator('.hw-sl-rail').boundingBox(); assert(Math.abs(c.y+c.height/2-(r.y+r.height*(1-v/100)))<1.5,'the cap is at '+v); };
  await at(62);
  await drag(sustain,0,-rail.height*.2,'.hw-sl-cap');
  assert(Math.abs(await now(sustain)-82)<=2); await at(await now(sustain));
  await wait();
  await sustain.scrollIntoViewIfNeeded();
  const r = await sustain.locator('.hw-sl-rail').boundingBox();
  await p.mouse.click(r.x+r.width/2,r.y+r.height*.75);
  assert(Math.abs(await now(sustain)-25)<=2);
  assert.equal(await sustain.getAttribute('aria-orientation'),'vertical');
  const aToB = ctl('slider','A TO B'); await drag(aToB,(await aToB.locator('.hw-sl-rail').boundingBox()).width*.3,0,'.hw-sl-cap');
  assert((await now(aToB))>5,'an across slider goes across');
  await p.close();

  // ---- a finger turns a knob and the page stays
  const c = await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}), t = await c.newPage();
  t.on('pageerror',e=>errors.push(e.message));
  await t.goto(studio('components.html?c=knob')); await t.waitForSelector('.cl-hw-family .hw-knob');
  const k = t.locator('.cl-hw-family .hw-knob[aria-label="DRIVE"]').first();
  await k.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'})); await t.waitForTimeout(200);
  const b = await k.boundingBox(), x = b.x+b.width/2, y = b.y+b.height/2, cdp = await c.newCDPSession(t);
  const touch = (type,...pts) => cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y])=>({x,y}))});
  await touch('touchStart',[x,y]); for (let i=1;i<=6;++i) await touch('touchMove',[x,y-i*6]); await touch('touchEnd');
  await t.waitForTimeout(100);
  const turned = +(await k.getAttribute('aria-valuenow'));
  assert(turned>80,'a finger turned it to '+turned);
  assert(Math.abs((await k.boundingBox()).y-b.y)<1,'the page did not scroll');
  await c.close();

  // ---- in the song: the filter's knobs, one undo step a drag
  const s = await browser.newPage({viewport:{width:1440,height:900}});
  s.on('pageerror',e=>errors.push(e.message));
  await s.goto(studio()); await s.waitForSelector('.row-track'); await s.waitForFunction(()=>window.S88?.song && window.S88Doc);
  const row = s.locator('.row-track').nth(1);
  await row.locator('button[title*="SND+MIX"], button[title*="Sound"]').first().click();
  const f = row.locator('.raw-flt-bay .hw-knob').first(); await f.waitFor(); await f.scrollIntoViewIfNeeded(); await s.waitForTimeout(500);
  const cutoff = () => s.evaluate(()=>S88.song.tracks[1].patch.cut), steps = () => s.evaluate(()=>S88Doc.history.length);
  const was = await cutoff(), before = await steps(), q = await f.locator('.hw-knob-cap').boundingBox();
  await s.mouse.move(q.x+q.width/2,q.y+q.height/2); await s.mouse.down(); await s.mouse.move(q.x+q.width/2,q.y+50,{steps:10}); await s.mouse.up(); await s.waitForTimeout(200);
  const after = await cutoff();
  assert(after<was,was+' came down to '+after); assert.equal(await steps(),before+1,'one drag is one undo step');
  assert.equal(+(await f.getAttribute('aria-valuenow')),after);
  await s.evaluate(()=>{S88Doc.undo();}); assert.equal(await cutoff(),was);
  await s.waitForFunction(v=>+document.querySelectorAll('.row-track')[1].querySelector('.raw-flt-bay .hw-knob').getAttribute('aria-valuenow')===v,was);

  assert.deepEqual(errors,[]);
  console.log('ok: the knob, the slider and their hands');
} finally { await browser.close(); }
