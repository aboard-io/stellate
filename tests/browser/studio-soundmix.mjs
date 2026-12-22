// A track's Sound/Mix view: the source's shapes scanned and lit with the cube, and the three insert places.
import assert from 'node:assert/strict';
import {chromium, studio} from './site.mjs';

const browser = await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
try {
  for (const [width,height] of [[1440,900],[390,844]]) {
    const p = await browser.newPage({viewport:{width,height}}), errors = [];
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(studio());
    await p.waitForSelector('.row-track');
    await p.waitForFunction(()=>window.S88?.song && window.S88Doc && S88.TABLE_ROM.length>90);
    const shot = async name => {
      await p.waitForTimeout(250);
      if (process.env.STUDIO_SHOTS) await p.screenshot({path:`${process.env.STUDIO_SHOTS}/${name}-${width}.png`});
    };
    const T = 1, row = p.locator('.row-track').nth(T);
    const op = () => p.evaluate(t=>{const o=S88.song.tracks[t].patch.ops[0];return [o.pos,o.posY,o.posZ];},T);
    const steps = () => p.evaluate(()=>S88Doc.history.length);
    const undo = () => p.evaluate(()=>{S88Doc.undo();});
    const table = name => p.evaluate(([t,table])=>{
      const k=['tracks',t,'patch','ops',0], o=S88.song.tracks[t].patch.ops[0];
      S88Doc.dispatch([{op:'set',path:k,value:{...o,type:'TABLE',table,pos:0,posY:0,posZ:0}},
        {op:'set',path:['tracks',t,'patch','mod'],value:[]}, {op:'set',path:['tracks',t,'inserts'],value:[]}],{label:'TEST'});
    },[T,name]);
    await row.locator('button[title*="SND+MIX"], button[title*="Sound"]').first().click();
    const cube = row.locator('canvas[data-cube-cvs]');
    const lit = async () => { await p.waitForTimeout(80); return +(await cube.getAttribute('aria-valuenow')); };
    const at = async (fx,fy) => { const b = await cube.boundingBox(); return [b.x+b.width*fx,b.y+b.height*fy]; };

    // ---- a row of eight shapes: up the list is up the table, one drag one step
    await table('SAW');
    await p.waitForFunction(t=>document.querySelectorAll('.row-track')[t].querySelector('canvas[data-cube-cvs]').getAttribute('aria-valuemax')==='8',T);
    await cube.evaluate(c=>c.scrollIntoView({block:'center',inline:'center'}));
    await p.waitForTimeout(400);
    const whole = await cube.boundingBox();
    assert(whole.x>=0 && whole.x+whole.width<=width,'the cube and its shapes are whole on the screen: '+JSON.stringify(whole));
    let before = await steps();
    await p.mouse.move(...await at(.8,.85)); await p.mouse.down();
    assert.equal(await lit(),1);
    await p.mouse.move(...await at(.8,.5),{steps:4});
    const middle = await lit();
    assert(middle===4 || middle===5,'the middle of the list: '+middle);
    await p.mouse.move(...await at(.8,.14),{steps:4});
    assert.equal(await lit(),8);
    await p.mouse.up();
    assert.deepEqual(await op(),[127,0,0]);
    assert.equal(await steps(),before+1);
    // a second drag is a second step, and the slider beside the cube moves the lit shape
    await p.mouse.move(...await at(.475,.5)); await p.mouse.down(); await p.mouse.up();
    const half = (await op())[0];
    assert(half>45 && half<80);
    assert.equal(await lit(),Math.round(half/127*7)+1);
    assert.equal(await steps(),before+2);
    await shot('blend');
    await undo(); assert.equal((await op())[0],127);
    // the cube's own marker
    await p.mouse.move(...await at(.02,.5)); await p.mouse.down(); await p.mouse.up();
    assert.equal(await lit(),1);

    // ---- a cube of 64: every shape is reached, and each sets all three axes
    await table('DIGITAL CUBE');
    await p.waitForFunction(t=>document.querySelectorAll('.row-track')[t].querySelector('canvas[data-cube-cvs]').getAttribute('aria-valuemax')==='64',T);
    await cube.focus(); before = await steps();
    for (let k=0;k<21;k++) await p.keyboard.press('ArrowUp');
    assert.equal(await lit(),22);
    assert.deepEqual((await op()).map(v=>Math.round(v/127*3)),[1,1,1]);
    assert.equal(await steps(),before+1);
    await p.waitForTimeout(600);
    await shot('cube');

    // ---- the lit shape is the engine's while a note sounds
    await row.locator('.raw-cube-bar').getByRole('button',{name:/Wavecube X LFO/}).click();
    assert.deepEqual(await p.evaluate(t=>S88.song.tracks[t].patch.mod.map(r=>r.dst),T),['OP A TABLE X']);
    const moved = await p.evaluate(async t=>{
      const cvs=()=>document.querySelectorAll('.row-track')[t].querySelector('canvas[data-cube-cvs]'), seen=new Set(), told=new Set();
      const until=performance.now()+30000; let struck=0; // (a busy machine is slow to start the sound)
      while(performance.now()<until && seen.size<3){
        if(!S88.cubePos[t]?.[0] && performance.now()-struck>1000){struck=performance.now();S88.noteOn(t,48,100);}
        await new Promise(r=>setTimeout(r,60));
        const c=S88.cubePos[t]?.[0]; if(c){told.add(Math.round(c[0]));seen.add(cvs().getAttribute('aria-valuenow'));}
      }
      S88.noteOff(t,48);
      return {seen:[...seen],told:told.size};
    },T);
    console.log(width,'live',JSON.stringify(moved));
    assert(moved.told>2 && moved.seen.length>1,'the lit shape follows the engine');

    // ---- three places, before the sends, that write nothing until an effect is chosen
    const inserts = () => p.evaluate(t=>S88.song.tracks[t].inserts.map(x=>x.type),T);
    const slots = row.locator('.raw-ins-rack > *'), empty = row.locator('.raw-ins-rack > .p-menu');
    assert.deepEqual(await empty.allInnerTexts().then(a=>a.map(x=>x.replace(/[^A-Z0-9 ]/g,'').trim())),['INSERT 1','INSERT 2','INSERT 3']);
    assert.equal(await row.getByText('ADD FX').count(),0);
    assert(await row.evaluate(r=>!!(r.querySelector('.raw-ins-rack').compareDocumentPosition(r.querySelector('.raw-inline-sends'))&4)));
    const pick = async (slot,type) => {
      await slots.nth(slot).locator('xpath=descendant-or-self::button[@data-raw-menu]').click();
      const shelf = await p.evaluate(t=>S88Icons.effect(t).word,type); // (the menu has a shelf for each family of effect)
      await p.locator('#raw-deep-menu').getByRole('menuitem',{name:new RegExp('^'+shelf)}).click({position:{x:18,y:14}});
      await p.locator('#raw-deep-menu').getByRole('menuitemradio',{name:type,exact:true}).click();
      await p.waitForTimeout(150);
    };
    before = await steps();
    await empty.first().click();
    await p.waitForSelector('#raw-deep-menu');
    assert.equal(await p.locator('#raw-deep-menu').getByText('OFF',{exact:true}).count(),0);
    await p.keyboard.press('Escape');
    await p.waitForSelector('#raw-deep-menu',{state:'detached'});
    assert.deepEqual([await inserts(),await steps()],[[],before]);
    await pick(1,'DRIVE');
    assert.deepEqual([await inserts(),await steps()],[['OFF','DRIVE'],before+1]);
    assert.equal(await slots.count(),3); assert.equal(await empty.count(),2);
    await pick(0,'FILTER');
    assert.deepEqual(await inserts(),['FILTER','DRIVE']);
    await shot('inserts');
    await slots.nth(0).getByRole('button',{name:'Remove insert FX'}).click();
    assert.deepEqual(await inserts(),['OFF','DRIVE']);
    await slots.nth(1).getByRole('button',{name:'Remove insert FX'}).click();
    assert.deepEqual([await inserts(),await steps()],[[],before+4]);
    for (let k=0;k<5;k++) await undo(); // (four effects and the budget)
    assert.deepEqual(await inserts(),[]);

    // ---- an SPL effect: its program into the song, its own name and every one of its settings on the card
    before = await steps();
    const spl = async (slot,name) => {
      await slots.nth(slot).locator('xpath=descendant-or-self::button[@data-raw-menu]').click();
      const group = p.locator('#raw-deep-menu').getByRole('menuitem',{name:/^SPL Effects/});
      await group.waitFor(); await group.click({position:{x:18,y:14}});
      await p.locator('#raw-deep-menu').getByText(name,{exact:true}).first().click();
      await p.waitForFunction(([t,k,n])=>{const x=S88.song.tracks[t].inserts[k];return x&&x.type==='USER'&&S88.song.micro[x.prog]?.name===n;},[T,slot,name]);
      await p.waitForTimeout(200);
    };
    await spl(0,'THREE COMBS');
    assert.equal(await steps(),before+1);
    assert.deepEqual(await p.evaluate(t=>S88.song.tracks[t].inserts[0].p,T),[45,65,75,75,65,0,60,50]);
    assert.match(await slots.nth(0).innerText(),/THREE COMBS[\s\S]*CENTRE[\s\S]*FEEDBACK[\s\S]*SPREAD/);
    await spl(1,'THREE COMBS');
    assert.equal(await p.evaluate(()=>S88.song.micro.filter(m=>m.name==='THREE COMBS').length),1,'twice in a song, one program');
    await spl(1,'ONE CELL');
    assert.equal(await slots.nth(1).locator('.raw-fx-params .p-slider').count(),11);
    assert.equal(await slots.nth(1).getByText('MIX',{exact:true}).count(),1);
    await shot('spl');
    await p.evaluate(()=>{S88.song.limits={...S88.song.limits,effects:S88.dspLoad(S88.song).load+1};}); // (a song has a budget once it sets one: this one is full)
    await spl(2,'MAGNETIC TAPE');
    assert.match(await slots.nth(2).innerText(),/Not heard/,'one past the budget says so');
    for (let k=0;k<5;k++) await undo(); // (four effects and the budget)
    assert.deepEqual([await inserts(),await steps()],[[],before]);

    // ---- nothing over its neighbour, with the places empty and with all three filled
    for (const fill of [[],['COMPRESSOR','DRIVE','FILTER']]) {
      await p.evaluate(([t,fill])=>S88Doc.dispatch([{op:'set',path:['tracks',t,'inserts'],value:fill.map(type=>S88.insert({type}))}],{label:'TEST'}),[T,fill]);
      await p.waitForTimeout(200);
      const over = await row.evaluate(r=>{
        const body=r.querySelector('.raw-inline-sndmix'), out=[];
        const check=els=>{for(let i=1;i<els.length;i++){const a=els[i-1].getBoundingClientRect(),b=els[i].getBoundingClientRect();if(b.left<a.right-1)out.push(els[i-1].className+' / '+els[i].className);}};
        check([...body.children]); check([...body.querySelector('.raw-ins-rack').children]); check([...body.querySelector('.raw-sends-hdr').children]);
        for(const el of body.children) if(el.scrollWidth>el.clientWidth+2) out.push('spills '+el.className);
        return out;
      });
      assert.deepEqual(over,[]);
      await row.locator('.raw-ins-rack').scrollIntoViewIfNeeded();
      await shot('row-'+fill.length);
    }
    assert.deepEqual(errors,[]);
    await p.close();
  }
  console.log('Sound/Mix: shapes scanned, lit with the cube and the engine; three insert places, at two widths');
} finally { await browser.close(); }
