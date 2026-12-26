// The panel controls (ui/hw-controls.js): a knob and a slider under the pointer, the wheel, the keys and a typed value,
// drawn in a room, which has their files, and under a finger. (One undo step a drag: daw.mjs; the knobs of a rack: racks.mjs.)
import assert from 'node:assert/strict';
import {chromium} from './site.mjs';
import {room} from './room.mjs';

const browser = await chromium.launch();
try {
  const errors = [];
  // the controls themselves on a sheet over the room, drawn and given hands as a panel does it
  const sheet = async f => { await f.evaluate(() => { const H = window.S88HwControls, box = document.createElement('div'), K = (label,min,max,value,o={}) => H.renderKnobHtml({label,min,max,value,...o}), F = (label,min,max,value,o={}) => H.renderSliderHtml({label,min,max,value,...o});
    box.id = 'sheet'; box.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#fff;overflow:auto;display:flex;flex-wrap:wrap;gap:24px;padding:40px;align-content:flex-start';
    box.innerHTML = K('CUTOFF',20,20000,880,{unit:'Hz',size:'lg',def:880}) + K('DRIVE',0,100,64,{unit:'%',def:50}) + K('PAN',-100,100,-30,{def:0}) + K('WAVE',1,4,2,{stepped:true}) + K('MIX',0,100,35,{unit:'%',disabled:true}) + F('SUSTAIN',0,100,62,{unit:'%'}) + '<div style="width:300px">' + F('A to B',-50,50,-12,{vertical:false,def:0}) + '</div>';
    document.body.append(box); H.bindControls(box, () => {}); }); };
  const p = await room(browser,'lab:racks',{errors,viewport:{width:1440,height:900}}); await sheet(p);
  const family = p.locator('#sheet');
  const ctl = (kind,name,n=0) => family.locator(`.hw-${kind}[aria-label="${name}"]`).nth(n);
  const now = async x => +(await x.getAttribute('aria-valuenow'));
  const text = x => x.getAttribute('aria-valuetext');
  const middle = async (x,part='.hw-knob-cap') => { await x.scrollIntoViewIfNeeded(); const b = await x.locator(part).boundingBox(); return [b.x+b.width/2,b.y+b.height/2]; };
  const drag = async (x,dx,dy,part) => { const [a,b] = await middle(x,part); await p.mouse.move(a,b); await p.mouse.down(); await p.mouse.move(a+dx,b+dy,{steps:8}); await p.mouse.up(); };
  const wait = () => p.waitForTimeout(420); // (two clicks apart, and the wheel at rest)

  // ---- a knob: up is more, Shift a tenth of it, a double-click where it began
  const drive = ctl('knob','Drive');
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
  const cut = ctl('knob','Cutoff');
  assert.equal(await text(cut),'880 Hz');
  await cut.focus();
  await p.keyboard.type('1.5k'); await p.keyboard.press('Enter');
  assert.equal(await text(cut),'1.50 kHz');
  const from = await now(cut); await p.keyboard.press('PageUp');
  assert(Math.abs(await now(cut)/from-Math.pow(1000,.1))<.01,'a tenth of the travel is the same ratio anywhere');

  // ---- both ways from zero: lit from the middle, zero marked and easy to stop at
  const pan = ctl('knob','Pan');
  assert.equal(await pan.locator('.hw-knob-zero').count(),1);
  await drag(pan,0,-23);
  assert.equal(await now(pan),0,'zero holds within a degree or two');
  assert.equal(await pan.locator('.hw-knob-arc').getAttribute('d'),'');

  // ---- in steps: a mark each, and whole places only
  const wave = ctl('knob','Wave');
  assert.equal((await wave.locator('.hw-knob-track').getAttribute('d')).split('M').length-1,4);
  await wave.focus(); await p.keyboard.press('ArrowUp'); assert.equal(await now(wave),3);
  await p.keyboard.press('PageUp'); assert.equal(await now(wave),4);

  // ---- off: nothing moves it
  await drag(ctl('knob','Mix'),0,-60);
  assert.equal(await now(ctl('knob','Mix')),35);

  // ---- a slider: the cap keeps under the pointer, and comes to a press on the slot
  const sustain = ctl('slider','Sustain'), rail = await sustain.locator('.hw-sl-rail').boundingBox();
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
  const aToB = ctl('slider','A to B'); await drag(aToB,(await aToB.locator('.hw-sl-rail').boundingBox()).width*.3,0,'.hw-sl-cap');
  assert((await now(aToB))>5,'an across slider goes across');
  await p.page.close();

  // ---- a finger that goes up or down at once scrolls what is round a knob (ui/kit/hold.js). Sideways, or up after a rest, it turns it and the page stays
  const c = await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}), t = await room(c,'lab:racks',{errors}); await sheet(t);
  const k = t.locator('#sheet .hw-knob[aria-label="Drive"]').first();
  await k.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'})); await t.waitForTimeout(200);
  const b = await k.boundingBox(), cdp = await c.newCDPSession(t.page);
  const touch = (type,...pts) => cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y])=>({x,y}))});
  const value = async () => +(await k.getAttribute('aria-valuenow')), top = async () => (await k.boundingBox()).y, was = await value();
  const swipe = async (dx, dy, rest = 0) => { const q = await k.boundingBox(), X = q.x + q.width / 2, Y = q.y + q.height / 2; await touch('touchStart', [X, Y]); await t.waitForTimeout(rest); for (let i = 1; i <= 6; ++i) await touch('touchMove', [X + dx * i / 6, Y + dy * i / 6]); await touch('touchEnd'); await t.waitForTimeout(400); };
  await swipe(60, 0); const across = await value(); assert(across > was + 5, 'a finger across turned it from ' + was + ' to ' + across); assert(Math.abs(await top() - b.y) < 1, 'the page did not scroll');
  await swipe(0, 30, 300); const up = await value(); assert(up < across - 5, 'a finger that rested first turned it from ' + across + ' to ' + up); assert(Math.abs(await top() - b.y) < 1, 'nor then');
  await swipe(0, -60); assert.equal(await value(), up, 'a finger that scrolls does not turn it');
  await c.close();

  assert.deepEqual(errors,[]);
  console.log('ok: the knob, the slider and their hands');
} finally { await browser.close(); }
