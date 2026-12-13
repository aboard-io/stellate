import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const b=await chromium.launch();
try {
  const p=await b.newPage({viewport:{width:320,height:568},isMobile:true,hasTouch:true});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(process.argv[2]||'http://localhost:8088/?studio=acid',{waitUntil:'domcontentloaded'});
  const tap=async id=>{await p.locator('#'+id).tap({timeout:8500});await p.waitForTimeout(100)};
  await tap('harmony');
  for (const id of ['key','key2','scale','scale0','addChord']) await tap(id);
  assert.equal(await p.locator('#addChord0').getAttribute('aria-label'),'D major, D F# A');
  await tap('key');await tap('key6');
  assert.equal(await p.locator('#k41').getAttribute('aria-label'),'E#2');
  await tap('addChord');
  assert.equal(await p.locator('#addChord6').getAttribute('aria-label'),'E# diminished, E# G# B');
  for (const id of ['key','key0','scale','scale1','addChord']) await tap(id);
  assert.equal(await p.locator('#addChord0').getAttribute('aria-label'),'C minor, C Eb G');
  assert.equal(await p.locator('#addChord2').getAttribute('aria-label'),'Eb major, Eb G Bb');
  await tap('addChord2');
  assert.deepEqual(await p.evaluate(()=>S88.song.progs[0].chords.map(c=>[c.root,c.q])),[['Eb','MAJ']]);
  await tap('quality');
  const label=id=>p.locator('#'+id).getAttribute('aria-label');
  assert.match(await label('quality0'),/Eb G Bb, in C MINOR/);
  assert.match(await label('quality1'),/Eb Gb Bb, Gb outside C MINOR/);
  const order=await p.locator('[id^=quality]').evaluateAll(els=>els.map(el=>el.id));
  assert(order.indexOf('quality0')<order.indexOf('quality1'));
  await tap('quality1');
  assert.match(await label('quality'),/Gb outside C MINOR/);
  assert.match(await label('rootk6'),/^Gb, chord tone/);
  assert.equal(await p.locator('#rootk7').getAttribute('aria-pressed'),'false');
  const visible=await p.evaluate(()=>{
    const top=document.querySelector('#acid header').getBoundingClientRect().bottom;
    return ['rootk0.u','quality'].every(id=>{
      const r=document.getElementById(id).getBoundingClientRect();
      return r.top>=top-1 && r.bottom<=innerHeight;
    });
  });
  assert(visible,'Choosing a quality returns to its notes and scale feedback');
  await tap('undo');
  assert.match(await label('quality'),/All notes in C MINOR/);
  await tap('undo');
  for(const id of ['addChord','allRoots','anyRoot0','copy','harmony','splitChords','quality','quality1']) await tap(id);
  // Restore the shape saved by older studios. The empty degree must not
  // hide a fixed root from the engine when it switches back to section 1.
  await p.addInitScript(()=>{
      const key='stellate.acid.draft';
      const song=JSON.parse(localStorage.getItem(key));
      song.progs[0].chords[0].deg='';
      localStorage.setItem(key,JSON.stringify(song));
  });
  await p.reload({waitUntil:'domcontentloaded'});
  await p.waitForSelector('#acid #play');
  assert.equal(await p.evaluate(()=>S88.song.progs[0].chords[0].deg),'');
  await tap('harmony');
  assert.match(await p.locator('#quality').getAttribute('aria-label'),/minor/);
  await tap('loop');
  await p.waitForFunction(()=>S88App.playingChord(1)===0 && document.querySelector('#rootk3').ariaLabel.includes('playing'),null,{timeout:6500});
  await tap('jump0');
  await tap('harmony');
  await p.waitForFunction(()=>S88App.playingChord(0)===0 && document.querySelector('#rootk4').ariaLabel.includes('playing'),null,{timeout:6500});
  assert.match(await p.locator('#quality').getAttribute('aria-label'),/major/);
  assert.deepEqual(errors,[]);
  console.log('Reopened separate chords and checked both sections against playback');
}finally{await b.close()}
