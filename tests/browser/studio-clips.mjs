// The Studio's audio clips: a file dropped in, trimmed, split, moved and faded by pointer and by key, undone, warped to
// the grid, drawn on the timeline, kept over a reload and in a song's file; takes recorded round a loop, comped, flattened.
import assert from 'node:assert/strict';
import {readFileSync, writeFileSync, mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium, studio} from './site.mjs';

const dir=mkdtempSync(join(tmpdir(),'s88clips-')), shot=n=>process.env.SHOTS?page.screenshot({path:join(process.env.SHOTS,n+'.png')}):null;
// a drummer at 104 BPM, eighths, up to 15 ms loose: a 24-bit WAV at 44.1 kHz
const RATE=44100, N=Math.round(RATE*9.4), wav=Buffer.alloc(44+N*3); let r=7; const rnd=()=>(r=(r*16807)%2147483647)/2147483647;
{ const x=new Float32Array(N); for (let b=0;b<32;++b) { const a=Math.round((0.05+b*30/104+(b?(rnd()-0.5)*0.03:0))*RATE); for (let i=0;i<RATE*0.2&&a+i<N;++i) { const t=i/RATE; x[a+i]+=b%4===0?0.7*Math.exp(-t/0.06)*Math.cos(2*Math.PI*60*t):0.35*Math.exp(-t/0.02)*(rnd()*2-1); } }
  wav.write('RIFF',0); wav.writeUInt32LE(36+N*3,4); wav.write('WAVEfmt ',8); wav.writeUInt32LE(16,16); wav.writeUInt16LE(1,20); wav.writeUInt16LE(1,22); wav.writeUInt32LE(RATE,24); wav.writeUInt32LE(RATE*3,28); wav.writeUInt16LE(3,32); wav.writeUInt16LE(24,34); wav.write('data',36); wav.writeUInt32LE(N*3,40); x.forEach((v,i)=>wav.writeIntLE(Math.round(Math.max(-1,Math.min(1,v))*8388607),44+i*3,3)); }
writeFileSync(join(dir,'drums.wav'),wav);
const browser=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});
const ctx=await browser.newContext({viewport:{width:1280,height:860},acceptDownloads:true,permissions:['microphone']}), page=await ctx.newPage(), errors=[];
page.on('pageerror',e=>errors.push(e.stack||e.message)); page.setDefaultTimeout(20000);
const ready=()=>page.waitForFunction(()=>window.S88SplHome?.ui.ready,null,{timeout:90000}), clips=()=>page.evaluate(()=>S88.song.tracks[S88ClipPage.state.t].clips||[]), steps=(a,b,e=0.02)=>assert.ok(Math.abs(a-b)<e,a+' is not '+b);
const says=re=>page.waitForFunction(s=>new RegExp(s).test(document.querySelector('.clip-sheet output').textContent),re.source,{timeout:60000}).catch(async()=>{ throw new Error('it said "'+await page.locator('.clip-sheet output').textContent()+'", not '+re); });
/** the place on the screen of a step, and y down the clip */
const xy=async(s,y)=>page.evaluate(([s,y])=>{ const P=S88ClipPage.state,b=document.querySelector('.clip-view canvas').getBoundingClientRect(); return [b.left+(s-P.x)*P.px,b.top+y]; },[s,y]);
const drag=async(a,ya,b,yb=ya,mods)=>{ const p=await xy(a,ya),q=await xy(b,yb); if (mods) await page.keyboard.down(mods); await page.mouse.move(...p); await page.mouse.down(); await page.mouse.move((p[0]+q[0])/2,q[1],{steps:3}); await page.mouse.move(...q,{steps:3}); await page.mouse.up(); if (mods) await page.keyboard.up(mods); };
const button=n=>page.locator('.clip-sheet').getByRole('button',{name:n,exact:true}).click(), field=n=>page.locator(`.clip-sheet [name=${n}]`);
try {
  await page.goto(studio('#/')); await ready();
  const cut=await page.evaluate(()=>{ const D=S88Doc,O=S88Ops,s=S88.song; D.dispatch([O.set(['tracks'],s.tracks.slice(0,2)),O.set(['scenes'],s.scenes.map(x=>({...x,pats:x.pats.slice(0,2)}))),O.set(['sections'],s.sections.map(x=>x.pc?{...x,pc:x.pc.slice(0,2)}:x)),O.set(['bpm'],120)],{label:'T'}); return S88.song.tracks.length; }); assert.equal(cut,2);
  const t=await page.evaluate(()=>S88ClipPage.addTrack()); assert.equal(t,2); await page.evaluate(()=>S88ClipPage.open(2)); await page.waitForFunction(()=>/over=clips\/3/.test(location.hash));
  // a file in, at its own rate
  await field('files').setInputFiles(join(dir,'drums.wav')); await says(/Added/);
  let c=await clips(); assert.equal(c.length,1); assert.deepEqual(await page.evaluate(id=>{ const t=S88Takes.info(id); return [t.rate,t.frames,t.float]; },c[0].media),[RATE,N,1]); assert.ok(c[0].media>=1000000,'an id of this visit\'s own');
  await page.waitForTimeout(400); await shot('one');
  // moved, trimmed, faded by pointer, snapped to sixteenths
  await drag(20,120,36,120); steps((await clips())[0].at,16);
  const len=await page.evaluate(()=>S88Clips.geo(S88.song.tracks[2].clips[0],{rate:()=>44100,len:id=>S88Takes.info(id).frames},S88Clips.clock(S88.song)).steps);
  await drag(16.1,150,20); c=(await clips())[0]; steps(c.at,20); steps(c.from,RATE/2,3);
  await drag(16+len-0.1,150,64); c=(await clips())[0]; steps(c.len/RATE,(64-20)/8,0.001);
  await drag(20+0.35,51,24,60); c=(await clips())[0]; steps(c.fadeIn/RATE,0.5,0.03);
  // undone, one drag a step
  await button('Undo'); assert.ok(!(await clips())[0].fadeIn); await button('Undo'); assert.ok(!(await clips())[0].len||(await clips())[0].len>RATE*8); await button('Redo'); steps((await clips())[0].len/RATE,5.5,0.001);
  // split at the cursor, by key; the right part turned, transposed and quietened by key; duplicated; crossfaded back together
  { const p=await xy(40,8); await page.mouse.click(...p); await page.keyboard.press('s'); } c=await clips(); assert.equal(c.length,2); steps(c[1].at,40);
  await page.keyboard.press('r'); await page.keyboard.press('.'); await page.keyboard.press('ArrowDown'); c=await clips(); assert.deepEqual([c[1].rev,c[1].semi,c[1].gain],[1,1,-1]);
  await page.keyboard.press('r'); await page.keyboard.press(','); await page.keyboard.press('x'); c=await clips(); assert.ok(c[0].fadeOut>0&&c[0].fadeOut===c[1].fadeIn,'crossfaded: '+JSON.stringify(c));
  await page.keyboard.press('d'); assert.equal((await clips()).length,3); await page.keyboard.press('Delete'); assert.equal((await clips()).length,2); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ControlOrMeta+z');
  // slipped: other frames, the same place
  await page.locator('[data-tool=slip]').click(); { const b=(await clips())[0]; await drag(30,150,28); const a=(await clips())[0]; steps(a.at,b.at); steps(a.from-b.from,RATE/4,3); } await page.locator('[data-tool=move]').click(); await shot('two');
  // it is heard, and so is the song's file of it
  await button('Play'); await page.waitForFunction(()=>S88.transport.playing); await page.waitForFunction(()=>S88.meters[2]>0.02,null,{timeout:20000}); await button('Play');
  // warped: the tempo found, straightened, a marker dragged
  await page.evaluate(()=>{ const O=S88Ops,c=S88.song.tracks[2].clips[0]; S88Doc.dispatch([O.set(['tracks',2,'clips'],[{media:c.media,at:16,lock:0,bpm:120}])],{label:'T'}); S88ClipPage.state.sel=0; S88ClipPage.at(0); S88ClipPage.at(2); }); { const p=await xy(20,120); await page.mouse.click(...p); }
  await button('Find tempo'); await says(/BPM/); c=(await clips())[0]; steps(c.bpm,104,0.8); assert.ok(c.hits.length>=28); await button('Straighten'); await says(/markers/); c=(await clips())[0]; assert.ok(c.marks.length>=28&&c.mode==='BEATS'); for (const m of c.marks) steps(m[1]/2,Math.round(m[1]/2),1e-6);
  await page.locator('[data-tool=warp]').click(); { const m=c.marks[6][1], n=c.marks.length; await drag(m,60,m+1); const a=(await clips())[0]; steps(a.marks[6][1]-c.marks[6][1],1,0.01); assert.equal(a.marks.length,n); steps(a.at,c.at); } await shot('warp'); await page.locator('[data-tool=move]').click();
  // words
  assert.match(await page.evaluate(()=>S88ClipPage.command(['1','semi','-5'])),/semi/); assert.equal((await clips())[0].semi,-5);
  // drawn on the timeline, moved there, opened from there
  await button('Close'); await page.waitForFunction(()=>!/over=clips/.test(location.hash)); const tl=page.locator('.tl-clip'); await tl.first().waitFor(); assert.equal(await tl.count(),1); await shot('timeline');
  { const b=await tl.first().boundingBox(), at=(await clips())[0].at; await page.mouse.move(b.x+30,b.y+30); await page.mouse.down(); await page.mouse.move(b.x+60,b.y+30,{steps:4}); await page.mouse.move(b.x+142,b.y+30,{steps:4}); await page.mouse.up(); await page.waitForTimeout(200); assert.ok((await clips())[0].at>at+4,'moved on the timeline'); }
  await page.locator('.tl-clip').first().click(); await page.locator('.clip-sheet').waitFor(); await button('Close');
  // a song's file has the recording in it, and opens with it
  const saved=await page.evaluate(async()=>JSON.stringify(await S88Takes.file(S88.song))); const file=JSON.parse(saved); assert.equal(file.media.length,1); assert.equal(file.media[0].rate,RATE);
  const back=await page.evaluate(async text=>{ const s=await S88Takes.open(JSON.parse(text)), id=s.tracks[2].clips[0].media, was=S88.song.tracks[2].clips[0].media, a=await S88Takes.whole(id), b=await S88Takes.whole(was); let same=a.length===b.length; for (let i=0;i<a.length;++i) same=same&&a[i]===b[i]; return {id,was,same}; },saved); assert.ok(back.same&&back.id!==back.was);
  // takes round a loop: the microphone (Chromium's own beeps), bars 1 and 2, three times and some
  await page.evaluate(()=>{ S88SplHome.ui.loop={kind:'bar',start_bar:0,end_bar:1,label:'x',sec:-1,bar:0,chord:-1}; const O=S88Ops; S88Doc.dispatch([O.set(['tracks',2,'clips'],[])],{label:'T'}); S88ClipPage.open(2); });
  await button('Record takes'); await page.waitForFunction(()=>S88.audioRec.state===2,null,{timeout:30000}); await page.waitForTimeout(7300); await button('Record takes');
  await says(/takes\. Drag/); let k=await page.evaluate(()=>S88.song.tracks[2].comps[0]); assert.ok(k.lanes.length>=3,JSON.stringify(k)); steps(k.lanes[1].from,2*await page.evaluate(()=>S88.sampleRate()),200); steps(k.lanes[2].from-k.lanes[1].from,2*await page.evaluate(()=>S88.sampleRate()),3);
  { const one=await page.evaluate(()=>S88.sampleRate()*2); steps(k.lanes[2].from-k.lanes[1].from,one,3); await page.evaluate(()=>{ const O=S88Ops; S88Doc.dispatch([O.set(['tracks',2,'clips'],[]),O.set(['tracks',2,'comps'],[])],{label:'T'}); S88SplHome.ui.loop={kind:'bar',start_bar:1,end_bar:2,label:'x',sec:-1,bar:1,chord:-1}; });
    await button('Record takes'); await page.waitForFunction(()=>S88.audioRec.state===2,null,{timeout:30000}); await page.waitForTimeout(7300); await button('Record takes'); await page.waitForFunction(()=>S88.song.tracks[2].comps.length===1,null,{timeout:20000}); const q=await page.evaluate(()=>S88.song.tracks[2].comps[0]); assert.equal(q.at,16); assert.ok(q.lanes.length>=3,'a loop come into from before it goes round: '+JSON.stringify(q)); steps(q.lanes[2].from-q.lanes[1].from,one,3);
    await page.evaluate(k=>{ const O=S88Ops; S88Doc.dispatch([O.set(['tracks',2,'comps'],[k]),O.set(['tracks',2,'clips'],S88Clips.compClips(k,{rate:id=>S88Takes.info(id).rate,len:id=>S88Takes.info(id).frames},S88Clips.clock(S88.song)))],{label:'T'}); S88ClipPage.state.comp=k.id; },k); }
  const y0=await page.evaluate(()=>{ const h=document.querySelector('.clip-view').clientHeight; return 27+Math.max(90,Math.min(170,h*0.4))+8; });
  await button('Show the whole song').catch(()=>{}); await page.evaluate(()=>{ const P=S88ClipPage.state; P.x=0; P.px=50; }); await drag(4,y0+20,8); k=await page.evaluate(()=>S88.song.tracks[2].comps[0]); assert.ok(k.parts.some(p=>p.lane===0&&p.q===4)&&k.parts.length===3,JSON.stringify(k.parts)); assert.equal((await clips()).length,3); await shot('comp');
  await field('lane-name').fill('Good one'); await field('lane-name').press('Tab'); assert.equal(await page.evaluate(()=>S88.song.tracks[2].comps[0].lanes[0].name),'Good one');
  await button('Hear it alone'); assert.equal((await clips()).length,1); await button('Hear it alone'); assert.equal((await clips()).length,3);
  await button('Flatten'); await says(/One clip/); assert.equal((await clips()).length,1); assert.equal(await page.evaluate(()=>S88.song.tracks[2].comps.length),0); await button('Undo'); assert.equal(await page.evaluate(()=>S88.song.tracks[2].comps.length),1);
  // over a reload: the recordings are there, and the address opens the page
  await page.evaluate(()=>S88Takes.sync()); await page.waitForTimeout(1500); const sum=()=>page.evaluate(async id=>{ const x=await S88Takes.whole(id), u=new Uint32Array(x.buffer); let h=2166136261, loud=0; for (let i=0;i<u.length;++i) { h=Math.imul(h^u[i],16777619); loud=Math.max(loud,Math.abs(x[i])); } return [x.length,h,loud>0.01]; },ids[0]); const ids=(await clips()).map(c=>c.media), was=await sum(); assert.ok(was[2],'the microphone was heard'); await page.reload(); await ready(); await page.waitForFunction(ids=>ids.every(id=>S88Takes.info(id)),ids,{timeout:30000}).catch(async()=>{ throw new Error('after a reload: '+JSON.stringify(await page.evaluate(async()=>({song:[...S88Takes.idsOf(S88.song)],here:S88.takes.map(t=>t.id),kept:[...(await S88Takes.kept()).keys()],trouble:S88Takes.trouble()})))+', wanted '+ids); }); assert.deepEqual(await sum(),was,'the same sound, sample for sample'); await page.locator('.clip-sheet').waitFor(); assert.equal(await page.evaluate(()=>S88ClipPage.state.t),2);
  // dropped on the page, at the bar under the pointer
  { const n=(await clips()).length, at=await page.evaluate(b=>{ const u=Uint8Array.from(atob(b),c=>c.charCodeAt(0)), d=new DataTransfer(); d.items.add(new File([u],'dropped.wav',{type:'audio/wav'})); const P=S88ClipPage.state, v=document.querySelector('.clip-view canvas'), r=v.getBoundingClientRect(), x=r.left+(48-P.x)*P.px; v.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:d,clientX:x,clientY:r.top+80})); return Math.max(0,Math.round(48)); },wav.toString('base64')); await says(/Added/); const l=await clips(); assert.equal(l.length,n+1); assert.ok(l.some(c=>c.name==='dropped'&&Math.abs(c.at-at)<1.01),JSON.stringify(l)); }
  // a phone: the tools reachable, a clip moved by a finger
  { const ph=await browser.newContext({viewport:{width:390,height:780},hasTouch:true,isMobile:true}), p=await ph.newPage(); p.on('pageerror',e=>errors.push('phone '+e.message)); await p.goto(studio('#/')); await p.waitForFunction(()=>window.S88SplHome?.ui.ready,null,{timeout:90000});
    await p.evaluate(()=>{ const s=S88.song; S88Doc.dispatch([S88Ops.set(['tracks'],s.tracks.slice(0,1)),S88Ops.set(['scenes'],s.scenes.map(x=>({...x,pats:x.pats.slice(0,1)}))),S88Ops.set(['sections'],s.sections.map(x=>x.pc?{...x,pc:x.pc.slice(0,1)}:x))],{label:'T'}); S88ClipPage.addTrack(); S88ClipPage.open(1); }); await p.locator('.clip-sheet [name=files]').setInputFiles(join(dir,'drums.wav')); await p.waitForFunction(()=>S88.song.tracks[1].clips.length===1); await p.waitForTimeout(500);
    const cdp=await ph.newCDPSession(p), at=await p.evaluate(()=>{ const P=S88ClipPage.state,b=document.querySelector('.clip-view canvas').getBoundingClientRect(); return {x:b.left+20*P.px,y:b.top+90,d:16*P.px}; }), touch=(type,x)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y:at.y}]});
    await touch('touchStart',at.x); await touch('touchMove',at.x+at.d/2); await touch('touchMove',at.x+at.d); await touch('touchEnd'); await p.waitForTimeout(200); steps(await p.evaluate(()=>S88.song.tracks[1].clips[0].at),16,1.01); assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=391)); if (process.env.SHOTS) await p.screenshot({path:join(process.env.SHOTS,'phone.png')}); await ph.close(); }
  assert.deepEqual(errors,[]);
  console.log('studio-clips: ok');
} catch (e) { console.log('page errors:',errors.slice(0,3)); if (process.env.SHOTS) await page.screenshot({path:join(process.env.SHOTS,'fail.png')}).catch(()=>{}); throw e; } finally { await browser.close(); rmSync(dir,{recursive:true,force:true}); }
