// The classics' panels (ui/kit/classic-panel.js) in the page: each opened as a rack's room, the drum machines on their track's face, its knobs turned, its steps
// worked by hand and by key and undone, the pictures only fetched when shown, and a phone. ONLY=silverfish takes one;
// PICTURES=folder keeps pictures.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {chromium} from './site.mjs';
import {room} from './room.mjs';

const pics=process.env.PICTURES, only=process.env.ONLY, browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
const LINES=['silverfish','walnut','quintet','field-case','orrery','chandelier','promenade','turnstile','vespers'].filter(x=>!only||x===only), DRUMS=[['boom','Boom machine kit'],['club','Club machine kit']].filter(x=>!only||x[0]===only);
try {
  const errors=[], got=[], first=await browser.newPage({viewport:{width:1400,height:1000}}); first.on('request',r=>{ if (/parts\/cl-/.test(r.url())) got.push(r.url()); }); const p=await room(browser,'room:compose',{errors,page:first}); p.setDefaultTimeout(20000);
  const shot=async n=>{ if (pics) await p.screenshot({path:join(pics,n+'.png')}); }, face=()=>p.evaluate(()=>{ const g=S88Surface.page.g; g.U.t=0; g.paint(); });
  const open=async id=>{ await p.enter('rack:'+id); await p.evaluate(async r=>{ const s=JSON.parse(JSON.stringify(S88.song)), t=S88.newTrack(0,{name:'LEAD',mode:0,level:80}); s.tracks=[t]; s.scenes=s.scenes.map(x=>({...x,pats:[0]})); S88Doc.load(s); S88RackStudio.state.track=0; await S88RackStudio.mountRack(r,{track:0}); },id); await p.waitForSelector('.cl-face .hw-ctl'); await p.waitForFunction(()=>!S88RackStudio.state.busy); await p.waitForTimeout(400); };
  const line=()=>p.evaluate(()=>S88ClassicLine.read(S88.song.tracks[0].patterns[S88.song.tracks[0].cur||0]).map(s=>s.t==='note'?s.n+(s.a?'!':'')+(s.g?'/':''):s.t==='hold'?'-':'.').join(' '));
  const undo=()=>p.evaluate(()=>S88Doc.undo()), depth=()=>p.evaluate(()=>S88Doc.history.length);
  assert.equal(got.length,0,'no picture of a panel before one is shown');
  for (const id of LINES) {
    await open(id); await p.waitForTimeout(1200); await shot(id); assert(got.length>0,'its pictures came');
    // a knob: dragged, heard as the unit's own input, one step back
    const cut=()=>p.evaluate(k=>S88Hosts.params(S88.song,0).find(x=>k.test(x.name)).value,id==='vespers'?/TONE/:/CUTOFF/), was=await cut(), n=await depth();
    const knobName=id==='vespers'?'tone':'cutoff';
    const k=p.locator(`[data-rk-node$="i_${knobName}"] .pt-hit`), b=await k.boundingBox(); await p.mouse.move(b.x+b.width/2,b.y+b.height/2); const over=await p.locator('.cl-across [data-rk-node$="i_cutoff"]').count(); await p.mouse.down(); await p.mouse.move(b.x+b.width*(over?0.8:0.5),over?b.y+b.height/2:b.y-30,{steps:5}); await p.mouse.up(); await p.waitForTimeout(700);
    assert((await cut())>was*1.2,id+' cutoff turned '+was+' '+await cut()); assert.equal(await depth(),n+1,id+' one undo step'); await undo(); assert(Math.abs(await cut()-was)<was*0.01,id+' undone'); await p.waitForTimeout(100); assert(Math.abs(await p.evaluate(()=>+document.querySelector('[data-rk-node$="i_cutoff"], .cl-vespers [data-rk-node$="i_tone"]').getAttribute('aria-valuenow'))-was)<was*0.02,id+' and the knob is back');
    // wheels and keys, where it has them: the pitch wheel goes back by itself and is no step of undo, the other stays; a key sounds and is let go
    if (await p.locator('.cl-wheel').count()) {
      const val=k=>p.evaluate(k=>S88Hosts.params(S88.song,0).find(x=>x.key.includes('.i_'+k+'.')||x.key.endsWith('.i_'+k)||x.key.includes('i_'+k+'.')).value,k), pull=async(k,by)=>{ const w=await p.locator(`[data-cl-wheel*=".i_${k}."]`).boundingBox(); await p.mouse.move(w.x+w.width/2,w.y+w.height/2); await p.mouse.down(); await p.mouse.move(w.x+w.width/2,w.y+w.height/2-by,{steps:4}); }, d=await depth(), two=await p.locator('.cl-wheel').count()>1, m=two&&await val('wheel');
      await pull('bend',30); assert(await val('bend')>1,id+' bent up '+await val('bend')); await p.mouse.up(); assert(Math.abs(await val('bend'))<1e-6,id+' and back'); assert.equal(await depth(),d,id+' no undo step of it');
      if (two) { await pull('wheel',30); await p.mouse.up(); assert(await val('wheel')>m+0.1,id+' its other wheel stays up'); await undo(); assert.equal(await val('wheel'),m); await p.waitForTimeout(100); }
    }
    if (await p.locator('.cl-keys').count()) { const q=p.locator('.cl-keys [data-rk-key="60"]'), b2=await q.boundingBox(); await p.mouse.move(b2.x+b2.width/2,b2.y+b2.height*0.9); await p.mouse.down(); await p.waitForSelector('.cl-keys [data-rk-key="60"].is-down'); await p.mouse.up(); await p.waitForFunction(()=>!document.querySelector('.cl-keys [data-rk-key="60"].is-down')); assert.equal(await p.locator('.rk-keys').count(),0,id+' one keyboard'); }
    if (await p.locator('[data-cl-program]').count()) { // the programs: another of the bank, the next bank, all the way round and back; a switch of its own, and UNISON, which makes the track MONO, each one step back
      const rack=()=>p.evaluate(()=>S88RackStudio.state.rack), mode=()=>p.evaluate(()=>S88.song.tracks[0].mode), list=await p.evaluate(()=>S88RackStudio.state.classic.spec.programs.list), banks=list.length/8, go=async q=>{ await p.locator(`[data-cl-program][aria-label*="${q}"]`).click(); await p.waitForFunction(()=>!S88RackStudio.state.busy); await p.waitForTimeout(250); }, unison=()=>p.locator('[data-rk-node$="i_unison"]'), says=()=>p.locator('.cl-led').getAttribute('aria-label');
      assert.equal(new Set(list).size,list.length); assert(await p.evaluate(l=>l.every(x=>S88RackStudio.state.data.racks.some(r=>r.id===x)),list),id+' every program is a patch');
      await go('Program 13'); assert.equal(await rack(),list[2]); assert.equal(await says(),'Program 13'); for (let b=1; b<=banks; ++b) { await go('Bank '+b+' of'); assert.equal(await says(),'Program '+(b%banks+1)+'3'); if (b===1) await shot(id+'-bank'); } await go('Program 11'); assert.equal(await rack(),id);
      if (await unison().count()) {
        const d=await depth(); await unison().click(); await p.waitForTimeout(150); assert.equal(await mode(),1,id+' unison is MONO'); assert.equal(await depth(),d+1,id+' one step'); await undo(); assert.equal(await mode(),0); await p.waitForTimeout(150); assert.equal(await unison().getAttribute('aria-pressed'),'false');
        const at=list.indexOf(id+({chandelier:'-eighteen',promenade:'-crowd'}[id]||'-pack')); for (let b=1; b<=at>>3; ++b) await go('Bank '+b+' of'); await go('Program '+((at>>3)+1)+(at%8+1)); assert.equal(await mode(),1,id+' a program in unison'); for (let b=(at>>3)+1; at>>3&&b<=banks; ++b) await go('Bank '+b+' of'); await go('Program 11'); assert.equal(await mode(),0,id+' and one that is not');
      }
    }
    if (await p.locator('.cl-big').count()) { const b=p.locator('.cl-big').first(), on=await b.getAttribute('aria-pressed'), d=await depth(); await b.click(); await p.waitForTimeout(150); assert.notEqual(await b.getAttribute('aria-pressed'),on,id+' a lever thrown'); assert.equal(await depth(),d+1); await undo(); await p.waitForTimeout(150); assert.equal(await b.getAttribute('aria-pressed'),on); }
    if (id==='orrery') { // a mover in the hand, a bead pulled: a route made, one step back; the list; a filter shape and a chip; the glass, a map of the routes, stands still, and its sun shows a hit that was measured
      const v=k=>p.evaluate(k=>{ const q=S88Hosts.params(S88.song,0).find(x=>x.key.includes('.i_'+k+'.')); return Math.round(1e4*q.value/q.scale)/1e4; },k), routes=async()=>{ const out=[]; for (let i=1; i<=20; ++i) { const f=await v(`m${i}_from`); if (f) out.push([f,await v(`m${i}_to`),Math.round(100*await v(`m${i}_amount`))].join()); } return out; };
      const r0=await routes(), d=await depth(), bead=p.locator('[data-or-bead="12"]'); await p.click('[data-or-mover="10"]'); assert.equal(await p.locator('[data-cl-leaf="lfo5"]:not([hidden])').count(),4,id+' its settings'); assert.equal(await p.locator('[data-cl-leaf]:not([hidden])').count(),4);
      const b=await bead.boundingBox(); await p.mouse.move(b.x+b.width/2,b.y+b.height/2); await p.mouse.down(); await p.mouse.move(b.x+b.width/2,b.y-24,{steps:6}); await p.mouse.up(); await p.waitForTimeout(100);
      const r1=await routes(), made=r1.find(x=>x.startsWith('10,12,')); assert.equal(r1.length,r0.length+1,id+' a route made'); assert(+made.split(',')[2]>20,made); assert.equal(await depth(),d+1,id+' one step back'); await shot(id+'-route');
      await bead.focus(); await p.keyboard.press('ArrowUp'); assert.equal(+(await routes()).find(x=>x.startsWith('10,12,')).split(',')[2],+made.split(',')[2]+1,id+' by key'); await undo(); await undo(); await p.waitForTimeout(150); assert.deepEqual(await routes(),r0,id+' undone'); assert.equal(await bead.getAttribute('aria-valuenow'),'0',id+' and the bead is back');
      const i=r0.length+1; await p.selectOption(`[data-or-set="m${i}_from"]`,'3'); await p.selectOption(`[data-or-set="m${i}_to"]`,'14'); assert.equal((await routes()).at(-1),'3,14,30',id+' from the list'); await p.click(`[data-or-route="${i}"] .or-off`); assert.deepEqual(await routes(),r0,id+' and off');
      await p.click('[data-or-shape][data-to="7"]'); assert.equal(await v('shape'),7); assert.equal(await p.locator('.or-shape.is-in').getAttribute('data-to'),'7'); await p.click('.cl-chip[data-to="2"]'); assert.equal(await v('chip'),2); await undo(); await undo(); await p.waitForTimeout(150); assert.equal(await p.locator('.cl-chip.is-in').getAttribute('data-to'),String(await v('chip')));
      await p.click('[data-or-mover="6"]'); const q=()=>p.locator('[data-or="planets"] [data-i="6"]').getAttribute('transform'), a0=await q(), sun=()=>p.locator('[data-or="sun"]').getAttribute('r'), says=()=>p.locator('[data-or="caption"]').textContent();
      assert.match(a0,/^translate/); assert.equal(await sun(),'0',id+' no hit, no sun'); assert.match(await says(),/Live —/);
      await p.evaluate(()=>S88SplHome.act({do:'toggle_play'})); await p.waitForFunction(()=>+document.querySelector('[data-or="sun"]').getAttribute('r')>0,null,{timeout:10000}); assert.match(await says(),/Live hit/);
      assert.equal(await q(),a0,id+' its planet stands where its setting puts it'); await p.evaluate(()=>S88.stop());
    }
    if (await p.locator('.cl-board').count()) { // the peg board: a peg put in, pulled down to hold, dragged to another key, taken out; its accent and slide; the arrows; by key
      const h=await p.locator('[data-cl-holes]').boundingBox(), low=+await p.locator('.cl-foot').first().getAttribute('data-rk-key'), xy=(n,r)=>[h.x+(n-low+0.5)*h.width/49,h.y+(r+0.5)*h.height/16], drag=async(a,b)=>{ await p.mouse.move(...xy(...a)); await p.mouse.down(); if (b) await p.mouse.move(...xy(...b),{steps:9}); await p.mouse.up(); await p.waitForTimeout(80); }, at=async i=>(await line()).split(' ')[i];
      await p.click('[data-cl-do="clear"]'); assert.equal(await line(),Array(16).fill('.').join(' ')); const d=await depth();
      await drag([low+12,2],[low+12,5]); assert.equal(await line(),`. . ${low+12} - - - . . . . . . . . . .`,id+' a peg, held'); assert.equal(await depth(),d+1,id+' one step back');
      await drag([low+12,2],[low+19,2]); assert.equal(await line(),`. . ${low+19} - - - . . . . . . . . . .`,id+' on another key'); await drag([low+19,2],[low+19,0]); assert.equal(await at(4),'.',id+' shorter');
      await drag([low+24,3]); await p.click('[data-cl-a="3"]'); await p.click('[data-cl-g="3"]'); assert.equal(await at(3),low+24+'!/'); assert.equal(await p.locator('.cl-cord-top').count(),1,id+' a cord'); assert.equal(await p.locator('.cl-peg.is-tall').count(),1); await p.click('[data-cl-holes]',{trial:true}); await shot(id+'-pegs');
      await p.click('[data-cl-do="right"]'); await p.click('[data-cl-do="down"]'); assert.equal((await line()).split(' ').slice(3,5).join(' '),`${low+20} ${low+25}!/`,id+' all of them moved'); await drag([low+20,3]); assert.equal(await at(3),'.',id+' taken out');
      await p.locator('[data-cl-pitch="4"]').focus(); await p.keyboard.press('ArrowLeft'); assert.equal(await at(4),low+24+'!/'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await p.keyboard.press('PageUp'); assert.equal(await at(5),String(low+36)); await p.keyboard.press('Delete'); assert.equal(await at(5),'.');
      await p.click('[data-cl-do="oct+"]'); assert.equal(+await p.locator('.cl-foot').first().getAttribute('data-rk-key'),low+12); await p.click('[data-cl-do="oct-"]');
      await p.evaluate(()=>{ window.feet=0; new MutationObserver(()=>{ if (document.querySelector('.cl-foot.is-down')) ++window.feet; }).observe(document.body,{subtree:true,attributeFilter:['class']}); S88SplHome.act({do:'toggle_play'}); }); await p.waitForSelector('.cl-sweep.is-lit',{state:'attached'}); await p.waitForFunction(()=>window.feet); // (a short note: seen as it is lit, not when next looked for)
      await shot(id+'-plays'); await p.evaluate(()=>S88.stop());
    }
    if (await p.locator('.cl-jack').count()) { // cords: put in by hand, the box behind the jack cut off and dimmed; pulled, and undone; by key as well
      const wires=()=>p.evaluate(()=>S88.song.micro[S88Racks.rackAt(S88.song,0).design].graph.wires.length), jack=(d,n)=>p.locator(`[data-rk-jack^="${d}|"][data-rk-jack*=".${d==='out'?'o':'i'}_${n}|"]`), mid=async q=>{ const b=await q.locator('i').boundingBox(); return [b.x+b.width/2,b.y+b.height/2]; }, n=await wires(), d=await depth();
      assert.match(await jack('in','fm1_sh_in').getAttribute('aria-label'),/free: it gets the sample and hold/); const [x0,y0]=await mid(jack('out','sine2')), [x1,y1]=await mid(jack('in','fm1_sh_in')); await p.mouse.move(x0,y0); await p.mouse.down(); await p.mouse.move(x1,y1,{steps:8}); await p.mouse.up(); await p.waitForTimeout(300);
      assert.equal(await wires(),n+1,id+' a cord by hand'); assert.equal(await depth(),d+1); assert.equal(await p.locator('.cl-face .is-cut').count(),2,id+' its box is cut off'); assert.equal(await p.locator('.rk-cable').count(),1); await shot(id+'-cord');
      await undo(); await p.waitForTimeout(200); assert.equal(await wires(),n); assert.equal(await p.locator('.cl-face .is-cut').count(),0,id+' and mended');
      await jack('out','held').focus(); await p.keyboard.press('Enter'); await jack('in','vcf_env_in').focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(300); assert.equal(await wires(),n+1,id+' a cord by key'); await jack('in','vcf_env_in').focus(); await p.keyboard.press('Delete'); await p.waitForTimeout(300); assert.equal(await wires(),n,id+' and pulled'); await undo(); await undo(); await p.waitForTimeout(200);
    }
    if (await p.locator('.cl-lane:not(.cl-board)').count()) {
    // the steps: accent, slide, time, and the old way
    const first=await line(), at=(a,i)=>p.locator(`[data-cl-${a}="${i}"]`), note=first.split(' ').findIndex((s,i,l)=>i&&/^\d/.test(l[i-1])&&/^\d+$/.test(s)&&/^\d/.test(l[i+1]||''));
    await at('a',note).click(); let q=(await line()).split(' '); assert(q[note].includes('!'),id+' accent'); await undo(); assert.equal(await line(),first,id+' accent undone'); await p.waitForTimeout(100);
    await at('t',note).click(); q=(await line()).split(' '); assert.equal(q[note],'-',id+' a hold'); await undo(); await p.waitForTimeout(100);
    await p.click('[data-cl-do="flow"]'); await at('t',note).click(); await at('t',note).click(); q=(await line()).split(' '); assert.equal(q[note],'.',id+' a rest'); assert.equal(q[note+1].replace(/[!/]/g,''),first.split(' ')[note].replace(/[!/]/g,''),id+' the pitches moved along');
    await at('t',note).click(); assert.equal(await line(),first,id+' and back again'); await p.click('[data-cl-do="flow"]');
    // by key: a pitch up a semitone and an octave, an accent and a rest
    await at('pitch',note).focus(); await p.keyboard.press('ArrowUp'); await p.waitForTimeout(80); const up=(await line()).split(' ')[note]; assert.equal(parseInt(up),parseInt(first.split(' ')[note])+1,id+' a semitone up');
    await p.keyboard.press('a'); assert((await line()).split(' ')[note].includes('!'),id+' a: accent'); await p.keyboard.press('Delete'); assert.equal((await line()).split(' ')[note],'.',id+' Delete: a rest'); assert(await p.evaluate(()=>document.activeElement.hasAttribute('data-cl-pitch')),id+' the keyboard stays on the step');
    // it lights as it plays, and an edit made elsewhere is seen
    await p.evaluate(()=>S88SplHome.act({do:'toggle_play'})); await p.waitForFunction(()=>document.querySelector('.cl-run.is-lit')); await shot(id+'-plays'); await p.evaluate(()=>S88.stop());
    await p.evaluate(()=>S88Doc.dispatch([S88Ops.set(['tracks',0,'patterns',0,'notes'],[S88.note({s:3,n:40,l:1,v:100})])],{label:'ELSEWHERE'})); await p.waitForFunction(()=>document.querySelectorAll('.cl-pitch.is-note').length===1);
    }
    const names=await p.evaluate(()=>[...document.querySelectorAll('.cl-face button, .cl-face [role=slider]')].filter(e=>!(e.getAttribute('aria-label')||'').trim()).length); assert.equal(names,0,id+' every control has a name');
    await p.setViewportSize({width:390,height:844}); await p.waitForTimeout(500); await shot(id+'-390'); assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id+' fits a phone'); await p.setViewportSize({width:1400,height:1000});
  }
  // the drum machines: a kit on a DRUMS track, its knobs the pads' own numbers, its steps the pattern's notes
  if (DRUMS.length) await p.enter('room:face');
  for (const [id,kit] of DRUMS) {
    await p.evaluate(async name=>{ const k=(await fetch('presets/kits.json').then(r=>r.json())).find(x=>x.name===name), s=JSON.parse(JSON.stringify(S88.song)), t=S88.newTrack(0,{name,mode:3,level:80,kit:k.kit.map(S88.patch)}); s.tracks=[t]; s.scenes=s.scenes.map(x=>({...x,pats:[0]})); S88Doc.load(s); },kit); await face();
    await p.waitForSelector('.cl-'+id+' .hw-ctl'); await p.waitForTimeout(700);
    const hits=()=>p.evaluate(()=>S88.song.tracks[0].patterns[0].notes.map(q=>q.n+'@'+q.s+(q.a?'!':'')+(q.r>1?'x'+q.r:'')).join(' ')), step=i=>p.locator(`[data-cl-step="${i}"]`), tone=()=>p.evaluate(()=>S88.song.tracks[0].kit[0].ops[0].env.d);
    assert.equal((await p.locator('.r-face h2').textContent()).toUpperCase(),(await p.evaluate(x=>S88DrumMachines.defs[x].name,id)).toUpperCase());
    // a knob
    const was=await tone(), n=await depth(), b=await p.locator('[data-rk-node="KICK"][data-rk-param="DECAY"] .pt-hit').boundingBox(); await p.mouse.move(b.x+b.width/2,b.y+b.height/2); await p.mouse.down(); await p.mouse.move(b.x+b.width/2,b.y-30,{steps:5}); await p.mouse.up(); await p.waitForTimeout(500);
    assert(await tone()>was*1.1,id+' kick longer'); assert.equal(await depth(),n+1,id+' one undo step'); await undo(); assert.equal(await tone(),was); await p.waitForTimeout(100);
    // steps: pressed, drawn across, by another voice, accented all together and alone, by key
    await step(0).click(); await step(4).click(); assert.equal(await hits(),'0@0 0@4'); await step(4).click(); assert.equal(await hits(),'0@0',id+' and off again');
    const m0=await step(8).boundingBox(), m1=await step(11).boundingBox(), d0=await depth(); await p.mouse.move(m0.x+m0.width/2,m0.y+m0.height/2); await p.mouse.down(); await p.mouse.move(m1.x+m1.width/2,m1.y+m1.height/2,{steps:20}); await p.mouse.up(); assert.equal(await hits(),'0@0 0@8 0@9 0@10 0@11',id+' drawn across'); assert.equal(await depth(),d0+1,id+' one step back'); await undo(); await p.waitForTimeout(100);
    await p.click('[data-cl-voice="9"]'); await step(0).click(); assert.equal(await hits(),'0@0 9@0',id+' another voice'); await p.click('[data-cl-voice="-1"]'); await step(0).click(); assert.equal(await hits(),'0@0! 9@0!',id+' the step accented'); await step(6).click(); await p.click('[data-cl-voice="1"]'); await step(6).click(); assert.equal(await hits(),'0@0! 9@0! 1@6!',id+' an accent waits for its note');
    await step(6).focus(); await p.keyboard.press('a'); assert.equal(await hits(),'0@0! 9@0! 1@6',id+' a: its accent off'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Space'); assert.equal(await hits(),'0@0! 9@0! 1@6 1@7',id+' by key'); await shot(id);
    if (await p.locator('[data-cl-do="flam"]').count()) { // a flam put on a step that is there, its width turned, and the machine's own START, STOP and tempo
      const f=()=>p.evaluate(()=>S88.song.tracks[0].patterns[0].notes.filter(q=>q.f).map(q=>q.n+'@'+q.s+' '+q.f).join()), had=await hits(), turnUp=async k=>{ const h=await p.locator(`[data-rk-node="TIME"][data-rk-param="${k}"] .pt-hit`).boundingBox(); await p.mouse.move(h.x+h.width/2,h.y+h.height/2); await p.mouse.down(); await p.mouse.move(h.x+h.width/2,h.y-30,{steps:5}); await p.mouse.up(); await p.waitForTimeout(150); };
      await p.click('[data-cl-voice="1"]'); await step(6).click(); await p.click('[data-cl-do="flam"]'); await step(6).click(); assert.equal(await f(),'1@6 18'); await turnUp('FLAM'); assert(+(await f()).split(' ')[1]>22,id+' wider '+await f()); await step(6).click(); assert.equal(await f(),''); await p.click('[data-cl-do="flam"]');
      await turnUp('SHUFFLE'); assert(await p.evaluate(()=>S88.song.tracks[0].shuffle)>10); const bpm=await p.evaluate(()=>S88.song.bpm); await turnUp('TEMPO'); assert(await p.evaluate(()=>S88.song.bpm)>bpm+5);
      await p.click('[data-cl-run="start"]'); await p.waitForSelector('.cl-key2.is-down'); await p.click('[data-cl-run="stop"]'); await p.waitForFunction(()=>!document.querySelector('.cl-key2.is-down')); void had;
    }
    // the window: a press in a voice's row is that voice's step
    const map=await p.locator('[data-cl-map]').boundingBox(), at=await p.evaluate(()=>{ const s=S88Classics.defs[document.querySelector('.cl-face').className.match(/cl-(\w+)$/)[1]].drums; return {x:s.left+s.col*2.5,y:17+s.row*1.5,k:s.order[1],w:parseFloat(document.querySelector('[data-cl-map]').style.width)}; }), z=map.width/at.w; await p.mouse.click(map.x+at.x*z,map.y+at.y*z); assert((await hits()).split(' ').includes(at.k+'@2'),id+' the window '+await hits());
    await p.evaluate(()=>S88SplHome.act({do:'toggle_play'})); await p.waitForFunction(()=>document.querySelector('[data-cl-head]').getAttribute('visibility')==='visible'); await shot(id+'-plays'); await p.evaluate(()=>S88.stop());
    await p.evaluate(()=>S88Doc.dispatch([S88Ops.set(['tracks',0,'patterns',0,'notes'],[S88.note({s:3,n:1,l:1,v:100})])],{label:'ELSEWHERE'})); await p.waitForFunction(()=>[...document.querySelectorAll('.cl-pad.is-on')].map(b=>b.dataset.clStep).join()==='3');
    assert.equal(await p.evaluate(()=>[...document.querySelectorAll('.cl-face button, .cl-face [role=slider]')].filter(e=>!(e.getAttribute('aria-label')||'').trim()).length),0,id+' every control has a name');
    await p.setViewportSize({width:390,height:844}); await p.waitForTimeout(500); await shot(id+'-390'); assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id+' fits a phone'); await p.setViewportSize({width:1400,height:1000});
  }
  assert.deepEqual(errors,[]); console.log('classics on their panels: OK');
} finally { await browser.close(); }
