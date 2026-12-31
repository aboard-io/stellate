// Real first visit and real transport. No injected song or synthetic clock.
import assert from 'node:assert/strict';
import {chromium,site} from './site.mjs';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
const dir=process.env.PHONE?'build/club-phone':'build/club';
mkdirSync(dir,{recursive:true});
const installedChrome=process.platform==='darwin' && existsSync('/Applications/Google Chrome.app');
const channel=process.env.CHROME_CHANNEL||(!existsSync(chromium.executablePath())&&installedChrome?'chrome':undefined);
const browser=await chromium.launch({channel,args:['--autoplay-policy=no-user-gesture-required']});
const p=await browser.newPage({viewport:process.env.PHONE?{width:390,height:844}:{width:1280,height:800}});
p.setDefaultTimeout(18000);
const errors=[];
p.on('pageerror',e=>errors.push(e.message));
const card=p.locator('.tcard'), hit=k=>card.locator('[data-k='+k+']').click();
const now=()=>p.evaluate(()=>window.S88TutorialCard.now);
const shot=name=>p.screenshot({path:dir+'/'+name+'.png'});
try {
  await p.goto(site);
  await p.locator('.s88-start').getByText('Make a big drop',{exact:true}).click();
  await hit('tskip');
  for(const name of ['drop','bigger']){
    if(name==='bigger'){
      await hit('tbigger');
      await hit('tskip');
    }
    const docs=await p.evaluate(()=>window.S88C.graph({goal:window.S88TutorialCard.goal}));
    assert(docs.every(d=>d.title && d.instruction && d.recap && !d.title.startsWith('club-')));
    const metrics=await p.evaluate(()=>window.S88C.goals.measure(window.S88TutorialCard.goal));
    console.log(name,JSON.stringify(metrics));
    assert.deepEqual(metrics.stuck,[]);
    assert.deepEqual(metrics.unused,[]);
    const visited=[];
    while((await now()).phase==='step'){
      // The planner prefers removing bass first. Choose the kick instead, then
      // let the state guide us back to the bass without repeating either edit.
      if(name==='drop' && visited.length===6){
        const suggestions=await p.evaluate(()=>window.S88TutorialCard.advice.ranked.map(x=>x.action.id));
        assert.deepEqual(suggestions,['thin','lift']);
        await hit('tother');
        assert.equal((await now()).at,7);
        await shot('alternate');
      }
      const {at}=await now();
      assert(!visited.includes(at),'repeated step '+at);
      visited.push(at);
      console.log(name,at+1,await card.locator('h3').innerText());
      if(!at) await shot(name);
      if(name==='drop' && !at) await hit('tshow');
      if(!((await now()).won)) await hit('tdo');
      await card.locator('[data-k=tgo]').waitFor();
      if(at===0 && name==='drop'){
        await p.keyboard.press('ControlOrMeta+z');
        await card.locator('[data-k=tdo]').waitFor({timeout:2500});
        await hit('tdo');
        await card.locator('[data-k=tgo]').waitFor();
      }
      await hit('tgo');
    }
    assert.equal((await now()).phase,'end');
    assert.equal(visited.length,metrics.shortest);
    const audio=await p.evaluate(async ()=>{
      const f=await window.S88ExportPage.run({mix:true,tail:0,format:'16',rate:44100},{keep:true});
      const r=new FileReader();
      return new Promise((resolve,reject)=>{
        r.onload=()=>resolve(String(r.result).split(',')[1]);
        r.onerror=()=>reject(r.error);
        r.readAsDataURL(f.blob);
      });
    });
    const wav=Buffer.from(audio,'base64');
    writeFileSync(dir+'/'+name+'.wav',wav);
    assert.equal(wav.readUInt32LE(24),44100);
    assert.equal(wav.readUInt16LE(22),2);
    assert.equal(wav.readUInt16LE(34),16);
    const offset=wav.indexOf('data')+8, samples=2*44100*60/126;
    const db=beat=>{
      let energy=0;
      for(let i=beat*samples;i<(beat+1)*samples;i++)energy+=(wav.readInt16LE(offset+2*i)/32768)**2;
      return Math.round(10*Math.log10(energy/samples+1e-12));
    };
    const [roll,gap,impact]=[14,15,16].map(db);
    console.log(name,'roll, gap, return (dBFS)',roll,gap,impact);
    assert(roll>-38 && gap<roll-15 && impact>gap+24,'audible build, one beat clear, strong return');
    if(name==='bigger'){
      assert(impact>db(1)+4,'contrast with the opening pulse');
      for(let i=16;i<32;i++)assert(db(i)>-27,'lost the groove on beat '+(i+1));
    }
    writeFileSync(dir+'/'+name+'-evidence.json',JSON.stringify({
      metrics, visited:visited.map(i=>docs[i].action), audioDbFS:{roll,gap,impact},
      artisticReview:'unrated'
    },null,2));
    await shot(name+'-end');
    writeFileSync(dir+'/'+name+'.json',await p.evaluate(()=>JSON.stringify(window.S88.song)));
  }
  assert.deepEqual(errors,[]);
}catch(e){
  console.log(errors,await card.innerText().catch(()=>''));await shot('error');throw e;
}finally{await browser.close();}
