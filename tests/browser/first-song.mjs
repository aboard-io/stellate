import assert from 'node:assert/strict';
import {chromium,site} from './site.mjs';

const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
try {
  const page=await browser.newPage(), errors=[];
  page.setDefaultTimeout(6000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(site);
  await page.getByText('Write my first song',{exact:true}).click();
  const enter=id=>page.evaluate(id=>S88Surface.page.g.enter(id),id);
  const key=k=>page.locator('.r-learn [data-k="'+k+'"]');
  const tap=async(...keys)=>{for(const k of keys) await key(k).click()};
  // House has a lesson of its own: a loop that goes round while layers are added to it, and never starts again.
  {
    await page.evaluate(()=>{const f=S88Audition.player; S88Audition.player=(...a)=>window.lessonPlayer=f(...a)});
    const at=()=>page.evaluate(()=>window.lessonPlayer.status?.transport);
    await tap('genre-house');
    assert.ok(await key('next').isDisabled());
    await tap('fix-kick-none');
    await page.waitForFunction(()=>window.lessonPlayer.status?.transport?.posSteps>2);
    // (each step's own advice is taken until it has none left)
    for(let step=0;step<9;++step){
      for(let n=0;n<8 && await page.locator('.hs-says .pl-b').count();++n) await page.locator('.hs-says .pl-b').first().click();
      assert.equal(await page.locator('.hs-says .try').count(),0,'step '+(step+1)+' is never satisfied');
      const was=(await at()).posSteps; await page.waitForTimeout(400); const now=await at();
      if(step<8) assert.ok(now.playing && now.posSteps!==was && (now.posSteps<was || now.posSteps-was<8),'the loop goes on at step '+(step+1));
      await tap('next');
    }
    // a layer is silenced, and heard again
    await tap('layer-kick'); assert.equal(await key('layer-kick').getAttribute('aria-pressed'),'false'); await tap('layer-kick');
    await tap('next');
    await page.waitForSelector('.first-stage',{state:'detached'});
    const song=await page.evaluate(()=>({issues:S88Schema.validate(S88.song),drums:S88.song.tracks.filter(t=>t.mode===3).length,tracks:S88.song.tracks.length,bars:S88.song.sections.reduce((a,x)=>a+x.bars,0),swing:S88.song.swing}));
    assert.deepEqual(song,{issues:[],drums:3,tracks:6,bars:48,swing:56});
    await enter('learn:first');
    await key('layer-hook').waitFor();
    await tap('back');
    await page.waitForFunction(()=>location.href.includes('house.9'));
    console.log('house OK');
  }
  for(const genre of ['minuet','soul','folk']){
    const triple=genre==='minuet';
    await tap('styles');
    await tap('genre-'+genre);
    assert.ok(await key('next').isDisabled());
    const note=Math.floor(Math.random()*7), other=(note+1)%7;
    await tap('note-'+note,'undo');
    assert.ok(await key('next').isDisabled());
    await tap('note-'+note,'next','Repeat-1-'+note,'Repeat-2-'+note,'next','Tune-1-'+other,'next');
    const chord=Math.floor(Math.random()*6);
    await tap('chord-'+chord,'next','chord-'+chord);
    assert.ok(await key('next').isDisabled());
    await tap('chord-'+((chord+1)%6),'compare','next','Bass-0-'+note,'Bass-1-'+other,'next',triple?'accent-0':'hit-0-0','next','copy');
    assert.ok(await key('next').isDisabled());
    await tap('Tune-2-'+other,'next','return','hear');
    await page.waitForTimeout(450);
    assert.equal(await key('hear').innerText(),'Stop');
    await tap('next');
    await page.waitForSelector('.first-stage',{state:'detached'});
    const song=await page.evaluate(()=>({issues:S88Schema.validate(S88.song),tracks:S88.song.tracks.map(t=>t.name),sections:S88.song.sections.map(s=>s.scene),meter:S88.song.meter, prog:S88.song.progs[0].chords}));
    assert.deepEqual(song.issues,[]);
    assert.equal(song.meter.num,triple?3:4);
    assert.equal(song.tracks.length,triple?3:4);
    assert.equal(song.prog.length,2);
    assert.deepEqual(song.sections,['s1','s2','s1']);
    await enter('learn:first');
    await key('return').waitFor();
    console.log(genre,'OK');
  }
  await enter('learn:theory');
  await tap('pitch1');
  await page.locator('.r-learn .said.bad').waitFor();
  await tap('pitch1');
  const answers=[[12],[2],[4],[3],[7],[4,7],[3,7],[3,8],[5,9],[4,7,10],[4,7,11],[5,7]];
  for(const [i,answer] of answers.entries()){
    await tap(...answer.map(n=>'pitch'+n));
    await page.locator('.r-learn .said.ok').waitFor();
    if(i<answers.length-1) await tap('next');
  }
  await tap('first');
  await key('return').waitFor();
  assert.deepEqual(errors,[]);
  console.log('chord exercises OK');
} finally {await browser.close()}
