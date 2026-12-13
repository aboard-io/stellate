// Run with the same ui/ server as acid-phone.mjs.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import { chromium } from 'playwright';

const browser=await chromium.launch();
try {
  const page=await browser.newPage({viewport:{width:1200,height:860}});
  page.setDefaultTimeout(75000); // cold web startup includes the sample and wavetable libraries
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.argv[2] || 'http://localhost:8088/');
  await page.waitForFunction(()=>window.S88V?.ready);
  await page.evaluate(async()=>{await S88V.ready; S88BootScreen.input();});
  const song=()=>page.evaluate(()=>JSON.stringify(S88.song));
  const before=await song();
  const player=page.frameLocator('.studio-preview iframe');
  const close=async()=>{
    await player.locator('#closeStudio').click();
    await page.waitForSelector('.studio-preview',{state:'detached'});
  };
  const launch=()=>page.evaluate(()=>S88C.exec('spl.open',{name:'studios/acid',preview:true}));
  await launch();
  await player.locator('#acid #part0').waitFor();
  if (process.env.STUDIO_SHOT) await page.screenshot({path:process.env.STUDIO_SHOT});
  await player.locator('#acid #part0').click();
  await player.locator('#pad3').click();
  await close();
  const draft=()=>page.evaluate(()=>localStorage.getItem('stellate.acid.draft'));
  const saved=await draft();
  assert(saved);
  const src=await page.evaluate(async()=>(await S88App.splOpen('studios/acid')).src);
  const run=source=>page.evaluate(source=>S88App.splRun(source),source);
  for (const invalid of [src.replace('"cut"','"res"'),src.replace('"slide"','"song.init"'),src+'\nsong.init']) {
    const result=await run(invalid);
    assert(!result.ok,result.error);
    assert.equal(await page.locator('.studio-preview').count(),0);
  }
  for (const [invalid,mark,expected] of [
    [src.replace('sectionBars: [1, 2','sectionBars: [1, 1 + 0'),'sectionBars:',/repeats 1/],
    [src.replace('guide: variation()', 'guide: {title:"Try", steps:[{goal:"vary", ask:"Try", done:"OK"}]}'),'goal:"vary"',/Start with hit or copy/],
    [src.replace('guide: variation()', 'guide: {title:"Try", steps:[{goal:"hit", ask:"Try", done:""}]}'),'goal:"hit"',/steps\[0\].done/],
    [src.replace('guide: variation()', 'guide: {title:"Try", steps:[{goal:"hi"+"t", ask:"Try"}]}'),'goal:"hi"',/steps\[0\].done/],
    [src.replace('drums:', 'drmus:'),'drmus:',/Use hints.drums/],
    [src.replace('part(1, "303 A")','looppart(1, "303 A", 256 + 1)'),'looppart(',/1 to 256/],
    [src.replace('manglebutton("ROLL"','manglebutton("OCT" + "AVE"'),'manglebutton("OCT" +',/drumMangles.*OCTAVE/],
    [src.replace('"ACID BOX"','"ACID BXO"'),'ACID BXO',/Try "ACID BOX"/],
    [src.replace('"BOOM"','"BOMO"'),'BOMO',/Try "BOOM"/],
    [src.replace('padbutton(7, "Cowbell")','looppad(7, "Cowbell", 8 * 33)'),'looppad(',/pads\[7\].*1 to 256/],
    [src.replace('padbutton(0, "Kick")','{pad:0,label:"Kick",icon:"missing"}'),'icon:"missing"',/pads\[0\].*12 and 24/],
    [src.replace('padbutton(7','padbutton(8'),'padbutton(8',/pads\[7\]/],
    [src.replace('takebar("cut"','takebar("cu" + "tt"'),'"cu" +',/Try "cut"/],
    [src.replace('takebar("res"', '\n    tonn("res"'),'tonn(',/Use tone/]
  ]) {
    const line=invalid.split('\n').findIndex(row=>row.includes(mark))+1;
    const result=await run(invalid);
    assert.equal(result.ok,false);
    assert.match(result.error,expected);
    assert.equal(result.line,line);
    assert.equal(await page.evaluate(()=>S88State.U.spl.line),line);
    assert.equal(await page.locator('.studio-preview').count(),0);
  }
  const manual=readFileSync(new URL('../ui/spl/studios/README.md',import.meta.url),'utf8');
  const guide=manual.match(/\n(guide: \{[\s\S]*?\n\},)\n/)[1];
  const trial=await run(src.replace('guide: variation(),',guide));
  assert(trial.ok,trial.error);
  for (const id of ['song','lesson','step0']) await player.locator('#'+id).click({timeout:6000});
  await player.locator('#lessonNext[aria-label="Finish"]').waitFor({timeout:4000});
  assert.match(await player.locator('#preview').getAttribute('aria-description'),/Find a sound, 1 of 1.*Press Play/);
  await close();
  assert.equal(await song(),before);
  const pulse=await page.evaluate(async()=>(await S88App.splOpen('studios/pulse')).src);
  for(const invalid of [pulse.replace('"hit"','"delete"'),pulse.replace('part(0','part(1'),pulse.replace('"swing"','"song.init"')]) {
    assert(!(await run(invalid)).ok);
    assert.equal(await page.locator('.studio-preview').count(),0);
  }
  assert((await run(pulse.replace('manglebutton("ROLL", "Roll")','manglebutton("ECHO", "Repeat")'))).ok);
  await player.locator('#preview #tool-velocity').waitFor();
  await player.locator('#mangles').click();
  await player.locator('#addMangle').click();
  assert.match(await player.locator('#add-ECHO').getAttribute('aria-label'),/^Repeat/);
  assert.equal(await player.locator('#add-ROLL').count(),1);
  assert.equal(await player.locator('#harmony').count(),0);
  await close();
  assert.equal(await page.evaluate(()=>localStorage.getItem('stellate.pulse.draft')),null);
  await page.evaluate(()=>S88C.exec('spl.open',{name:'studios/pulse',preview:true}));
  await player.locator('#pulse #swing').waitFor();
  await close();
  const cycles=src.replace('stepLengths: [4, 8','stepLengths: [4, 7')
    .replace('sectionBars: [1, 2','sectionBars: [1, 1 + 2').replace('part(1, "303 A")','looppart(1, "303 A", 15)')
    .replace('part(0, "808")','looppart(0, "808", 4 * 3)')
    .replace('padbutton(0, "Kick"), padbutton(1, "Snare")','looppad(1, "Snare", 6 + 1), padbutton(0, "Kick")');
  const long=await run(cycles.replace('6 + 1','16 * 16'));
  assert(long.ok,long.error);
  await player.locator('#part0').click();
  await player.locator('#stepPage7').waitFor({timeout:4000});
  await player.locator('#song').click();
  assert.match(await player.locator('#sectionBars').getAttribute('aria-label'),/16 bars/);
  await close();
  const launched=await run(cycles);
  assert(launched.ok,launched.error);
  const lengths=()=>Promise.all([1,2,0].map(t=>player.locator('#part'+t).getAttribute('aria-label')));
  const defaults=['303 A, 15 steps','303 B, 16 steps','808, 12 steps'];
  assert.deepEqual(await lengths(),defaults);
  const padLength=async (n,linked)=>{
    await player.locator('#drumLength[aria-label*="/ '+n+' Steps"]').waitFor({timeout:4000});
    assert.equal(await player.locator('#step'+n).count(),0);
    assert.equal(await player.locator('#followKit').getAttribute('aria-pressed'),String(linked));
  };
  await player.locator('#fewerSteps').click();
  await player.locator('#part0').click();
  await padLength(7,false);
  await player.locator('#pad0').click();
  await padLength(12,true);
  await player.locator('#pad1').click();
  await player.locator('#shorterPad').click();
  await player.locator('#copy').click();
  await player.locator('#jump1[aria-pressed=true]').waitFor({timeout:5000});
  assert.deepEqual(await lengths(),['303 A, 14 steps',...defaults.slice(1)]);
  await padLength(6,false);
  await player.locator('#drumLength').click();
  assert.equal(await player.locator('#drumLength8').count(),0);
  await player.locator('#drumLength7').waitFor({timeout:4000});
  await player.locator('#restorePadLength').click();
  await padLength(7,false);
  await player.locator('#followKit').click();
  await padLength(12,true);
  await player.locator('#blank').click();
  await player.locator('#jump2[aria-pressed=true]').waitFor({timeout:5000});
  assert.deepEqual(await lengths(),defaults);
  await padLength(7,false);
  await player.locator('#song').click();
  await player.locator('#sectionBars').click();
  assert.equal(await player.locator('#sectionBars2').count(),0);
  await player.locator('#sectionBars3').click();
  await player.locator('#sectionBars3[aria-pressed=true]').waitFor({timeout:4000});
  assert.match(await player.locator('#cyclePad1').getAttribute('aria-label'),/6 loops \+ 6 steps/);
  await close();
  const custom=src.replace('takebar("drive"','tone("drive"').replace('Record moves','Record filter').replace('takebar("fenv", "Env amount"), ','').replace('"ACID"','"TEST"').replace('takebar("cut", "Cutoff")','tone("fenv", "Envelope")')
    .replace('takebar("res", "Resonance")','tone("age", "Age")')
    .replace('padbutton(0, "Kick")','{pad:0,label:"Bass drum",icon:"drumTom"}').replace('stepbutton("tie", "Tie")','').replace(', ]',']');
  const motion=custom.replace('tone("fenv"','takebar("fenv"').replace('tone("drive"','takebar("drive"')
    .replace('tone("age"','takebar("age"').replace('Record filter','Record moves');
  assert((await run(motion)).ok);
  const button=player.locator('#record');
  await button.waitFor();
  assert.equal(await button.getAttribute('aria-label'),'Record moves');
  await button.click();
  const frame=page.frames().find(f=>f.url().includes('studio=preview'));
  await frame.waitForFunction(()=>S88App.playStep(1)!=null,null,{timeout:5000});
  for (const [id,value] of [['fenv',-61],['drive',78],['age',42]]) {
    const el=player.locator('#'+id);
    await el.evaluate((el,value)=>S88K.hits.find(h=>h.id===el.id).set(value),value);
  }
  await button.click();
  const written=await frame.evaluate(()=>S88C.ctx().pat.lanes.map(l=>[l.dst,l.vals.find(v=>v>=0)]));
  assert.deepEqual(written,[['ENV',33],['DRIVE',78],['AGE',42]]);
  assert.equal(await player.locator('#fenv').getAttribute('aria-valuenow'),'-61');
  await player.locator('#undo').click();
  assert.deepEqual(await frame.evaluate(()=>S88C.ctx().pat.lanes),[]);
  await close();
  const result=await run(custom);
  assert(result.ok,result.error);
  await player.locator('#preview #fenv').waitFor();
  assert.equal(await player.locator('#preview').getAttribute('aria-label'),'TEST');
  assert.equal(await player.locator('#tie').count(),0);
  assert.equal(await player.locator('#cut').count(),0);
  assert.equal(await player.locator('#record').count(),0);
  assert.equal(await player.locator('#fenv').getAttribute('aria-label'),'Envelope');
  const preview=page.frames().find(f=>f.url().includes('studio=preview'));
  await preview.evaluate(()=>{
    const draw=S88K.button;
    window.buttons={};
    S88K.button=(id,x,y,w,h,o)=>{
      window.buttons[id]=o.icon;
      return draw(id,x,y,w,h,o);
    };
  });
  await player.locator('#part0').click();
  assert.equal(await player.locator('#pad0[aria-pressed=true]').getAttribute('aria-label'),'Bass drum');
  assert.deepEqual(await preview.evaluate(()=>['pad0','pad1','tool-hit','tool-accent','tool-velocity'].map(id=>buttons[id])),
    ['drumTom','drumSnare','noteHit','noteAccent','noteVelocity']);
  await player.locator('#tool-mute').click();
  await preview.waitForFunction(()=>buttons.pad0==='mixMute',null,{timeout:3000});
  await player.locator('#tool-mute').click();
  await preview.waitForFunction(()=>buttons.pad0==='drumTom',null,{timeout:3000});
  await close();
  assert.equal(await draft(),saved);
  assert.equal(await song(),before);
  await launch();
  await player.locator('#acid #pad3').waitFor();
  assert.equal(await player.locator('#pad3[aria-pressed=true]').getAttribute('aria-label'),'Hat');
  await player.locator('#full').click();
  await player.locator('#cancel').click();
  assert.equal(await song(),before);
  await player.locator('#full').click();
  await player.locator('#confirm').click();
  await page.waitForSelector('.studio-preview',{state:'detached'});
  assert.deepEqual(await page.evaluate(()=>[S88.song.name,S88C.ctx().t]),['ACID',0]);
  await page.evaluate(()=>S88C.exec('edit.undo'));
  assert.equal(await song(),before);
  assert.deepEqual(errors,[]);
  console.log('Studio launch, isolation, SPL controls and draft recall passed');
} finally { await browser.close(); }
