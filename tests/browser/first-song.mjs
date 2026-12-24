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
  for(const genre of ['house','minuet','soul','folk']){
    const triple=genre==='minuet';
    if(genre!=='house') await tap('styles');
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
