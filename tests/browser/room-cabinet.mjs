import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { room } from './room.mjs';

const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
  const errors=[],width=Number(process.env.WIDTH)||1280;
  const p=await room(browser,'lab:table',{errors,viewport:{width,height:820},hasTouch:width<600});
  await p.locator('[data-k="plate-room"]').first().click();
  await p.waitForFunction(()=>S88App.tabletop()?.things.some(t=>t.kind==='rack'));
  await p.evaluate(()=>S88Table.page.room.all(true));
  await p.waitForTimeout(1800);
  const shot=async name=>p.screenshot({path:'build/shots/steel-'+name+'-'+width+'.png'});
  await shot('room');
  const choose=slot=>p.evaluate(slot=>S88Table.page.choose('g'+slot,true),slot);
  const owner=await p.evaluate(()=>S88App.tabletopTrack());
  const stand=await p.evaluate(()=>S88App.standBy(5)[0]);
  assert(Number.isInteger(stand));
  const face = () => p.place(() => {
    const r=document.querySelector('.tb canvas').getBoundingClientRect();
    const t=S88App.tabletop().things.find(t=>t.kind==='rack'), a=t.turn*Math.PI/180;
    const [x,y]=S88Table.page.room.at([t.x+19*Math.cos(a),80,t.y+19*Math.sin(a)]);
    return [r.left+x,r.top+y];
  });
  if(width>600) {
    await p.mouse.click(...await face());
    await p.locator('.tb-case details[open]').first().waitFor({timeout:5000});
  } else await choose(4);
  const strip=p.locator('[data-k="rack-strip-4"]');
  await strip.waitFor();
  await p.locator('[data-k="rack-add-'+owner+'"]').waitFor();
  await strip.click();
  await p.getByText(new RegExp('track '+(stand+1)+'\\)')).last().click();
  await p.locator('[data-k="rack-add-'+stand+'"]').click();
  await p.getByText('PLATE',{exact:true}).first().click();
  await p.locator('[data-unit="PLATE"]').last().waitFor();
  await p.waitForTimeout(750);
  await shot('rack');
  await choose(1);
  await p.getByText('Left pickup',{exact:true}).first().waitFor();
  await shot('plate');
  await choose(3);
  await p.getByText('Absorption',{exact:true}).first().waitFor();
  await choose(4);
  await p.locator('[data-unit="PLATE"]').last().waitFor();
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);
  console.log('Steel and felt, rack routing and controls OK',width);
} finally { await browser.close(); }
