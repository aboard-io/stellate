// The lines of an editor and of its shapes say what they are, and each does what the others do: an effect made in a studio has
// its settings by their names, and the attack of a sound follows a controller, as any setting may.
// A setting that is off is empty, and says so.
import assert from 'node:assert/strict';
import {chromium,home} from './site.mjs';
const browser = await chromium.launch();
try {
  const p = await browser.newPage({viewport:{width:1440,height:900}}), errors = [];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(home());
  await p.waitForFunction(()=>window.S88Surface?.whole,null,{timeout:90000});
  const go = async place => {
    assert.ok(await p.evaluate(at=>S88Surface.visit(at,0),place),'nothing is called '+place);
    await p.waitForTimeout(700);
  };
  const line = name => p.locator('.pane.draw').getByRole('slider',{name,exact:true});

  // ---- a studio's effect
  await p.evaluate(()=>S88C.exec('studio.put',{name:'GENERATION LOSS',t:0}));
  await go('t0.effects');
  for (const name of ['Wow','Hiss','Top']) await line(name).waitFor();
  assert.equal(await line('P1').count(),0);
  await line('Wow').press('ArrowUp');
  assert.deepEqual(await p.evaluate(()=>S88.song.tracks[0].inserts[2].p),[45,26,30,55]);

  // ---- one corner for the attack of several layers
  await go('t1.sound');
  const attack = p.locator('.pane.draw .rg-strip').getByRole('slider',{name:'Attack',exact:true});
  await attack.click({button:'right'});
  await p.getByRole('menuitem',{name:/^Follow a controller/}).waitFor();
  await p.keyboard.press('Escape');
  const layers = () => p.evaluate(()=>S88App.layersShape(1,'a').heard.map(k=>S88.song.tracks[1].patch.ops[k].env.a));
  assert.ok((await layers()).length>1);
  await p.evaluate(()=>S88Doc.dispatch(S88App.layersShape(1,'a').heard.map((k,i)=>
    S88Ops.set(['tracks',1,'patch','ops',k,'env','a'],100*(i+1)))));
  const before = await layers();
  await p.evaluate(()=>{
    S88C.exec('midi.learn',{at:'tracks.1.env:a',cc:20});
    S88App.midiKnob(20,64);
  });
  const after = await layers(), times = after[0]/before[0];
  assert.equal(after[0],Math.round((64/127)**3*5000));
  before.forEach((ms,i)=>assert.ok(Math.abs(after[i]-ms*times)<=1,'the layers keep their proportions'));

  // ---- a point of a drawn envelope that there is none of
  const off = await p.evaluate(()=>{
    const path = ['tracks',1,'patch','menv','ls'], say = value => {
      S88Doc.dispatch([S88Ops.set(path,value)]);
      const g = S88Surface.page.g, e = g.G.one(path,S88Schema.at(path),'#000').querySelector('.rg')||g.G.one(path,S88Schema.at(path),'#000');
      return [e.dataset.now,+e.style.getPropertyValue('--mid'),+e.style.getPropertyValue('--n')];
    };
    return [say(-1),say(3)];
  });
  assert.deepEqual(off,[['Off',0,0],['3',0,0.25]]);

  // ---- the video's picture fills its box, on the desk and on a phone
  for (const [width,height] of [[1280,800],[390,844]]) {
    await p.setViewportSize({width,height});
    await go('video');
    await p.locator('canvas.stage').waitFor();
    await p.waitForFunction(()=>{
      const {width:w,height:h} = document.querySelector('canvas.stage').getBoundingClientRect();
      return w>0&&Math.abs(w/h-16/9)<0.02;
    });
  }

  assert.deepEqual(errors,[]);
  console.log('setting lines OK');
} finally { await browser.close(); }
