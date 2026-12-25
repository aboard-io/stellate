// A rack and the studios as a track's own instrument, on its face (ui/room-face.js): changed while the song plays, undone, a line
// of its own drawn for a knob, and after a reload the same sound (the song each time rendered off line). PICTURES=folder keeps pictures.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {chromium} from './site.mjs';
import {room} from './room.mjs';

const pics=process.env.PICTURES, browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
try {
  const errors=[], p=await room(browser,'room:face',{errors,viewport:{width:1280,height:900}}); p.setDefaultTimeout(20000);
  const shot=async n=>{ if (pics) await p.screenshot({path:join(pics,n+'.png')}); }, undo=()=>p.evaluate(()=>{ S88Doc.undo(); S88Surface.page.g.paint(); });
  /** the open song rendered off line: 2 s of its left side, thinned */
  const render=()=>p.evaluate(async()=>{ const e=await S88Web.offline(48000); await e.call('setSong',S88.songForEngine()); e.call('transport',{mode:'PATTERN'}); e.call('locate',0); e.call('play'); const out=[]; let sum=0;
    for (let b=0;b<750;++b) { const [l]=e.process(128); for (let i=0;i<128;++i) sum+=l[i]*l[i]; if (b%5===0) out.push(l[7]); } if (e.free) e.free(); return {out,rms:Math.sqrt(sum/96000)}; });
  const near=(a,b,say)=>{ let d=0; a.out.forEach((v,i)=>{ d=Math.max(d,Math.abs(v-b.out[i])); }); assert(d<1e-3,say+' differs by '+d); };
  // one track alone, so that what is heard is the instrument
  await p.evaluate(()=>{ const s=JSON.parse(JSON.stringify(S88.song)); const t=S88.newTrack(0,{name:'LEAD',mode:0,level:80}); s.tracks=[t]; t.patterns=[Object.assign(t.patterns[0],{len:16,notes:[S88.note({s:0,n:45,l:8,v:100}),S88.note({s:8,n:52,l:8,v:100})]})]; s.automation=[]; s.scenes.forEach(x=>{x.pats=[0];}); S88Doc.load(s); const g=S88Surface.page.g; g.U.t=0; g.paint(); });
  assert(await p.evaluate(async()=>{ const g=S88Surface.page.g; await g.browse.ready(); const ok=await g.browse.use(g.browse.get('rack:cabinet-15-bass'),0); g.paint(); return ok; })); await p.waitForSelector('.r-face .rk-mod'); await shot('rack-1280');
  // while the song plays: a knob turned, heard, one undo step, and the panel is still there
  await p.evaluate(()=>S88Surface.page.g.play()); const was=await render(), knobs=()=>p.locator('.r-face [data-k=knobs]').click(), strip=n=>p.locator('.fc-strip').getByRole('slider',{name:n}).first(); await knobs();
  const cut=strip(/cutoff/i), depth=await p.evaluate(()=>S88Doc.history.length); await cut.focus(); for (let i=0;i<12;++i) await p.keyboard.press('ArrowDown'); await p.waitForTimeout(900);
  const dull=await render(); assert(dull.out.some((v,i)=>Math.abs(v-was.out[i])>0.005),'the knob is heard'); assert(await p.evaluate(()=>document.activeElement.getAttribute('role'))==='slider','it stays in hand'); assert(await p.evaluate(()=>S88Doc.history.length)>depth); assert.equal(await p.locator('.r-face .rk-mod').count()>0,true); await shot('rack-knobs-1280');
  await p.evaluate(()=>S88Surface.page.g.play());
  // a line of its own for a knob, in the song's automation
  await p.evaluate(()=>{ const q=S88Hosts.params(S88.song,0).find(x=>/CUTOFF/i.test(x.name)); S88C.exec('auto.add',{track:0,param:'host:'+q.key}); }); assert(await p.evaluate(()=>S88.song.automation.some(l=>String(l.target.param).startsWith('host:')))); await undo();
  // each studio on the track: heard, a knob of it turned, undone, and the same after a reload
  // (its own panel is a page inside the face, and the knobs of that page are the studio's)
  const panel=p.frameLocator('.r-face iframe.fc-studio'), dial=panel.locator('[role=slider]:visible, input[type=range]:visible');
  for (const id of ['drone','s85']) {
    await p.evaluate(id=>{ S88C.exec('track.studio',{t:0,id,name:S88Hosts.get(id).title}); S88Surface.page.g.paint(); },id); await p.waitForFunction(id=>S88.song.tracks[0].host.id===id&&(document.querySelector('.r-face iframe.fc-studio')?.contentDocument?.querySelectorAll('[role=slider], input[type=range]').length||0)>3,id); await p.waitForTimeout(500);
    const first=await render(); assert(first.rms>0.003,id+' is heard '+first.rms); const host=()=>p.evaluate(()=>JSON.stringify([S88.song.tracks[0].host,S88.song.tracks[0].patch])), before=await host();
    await dial.first().focus(); await p.keyboard.press('ArrowUp'); await p.waitForTimeout(300); if (await host()===before) { await p.keyboard.press('ArrowDown'); await p.waitForTimeout(300); } assert(await host()!==before,id+' edited'); await shot(id+'-1280');
    await undo(); assert(await host()===before,id+' undone'); await p.evaluate(()=>{ S88Doc.redo(); S88Surface.page.g.paint(); });
    const kept=await render(), sent=await p.evaluate(()=>S88.songForEngine()); await p.waitForTimeout(2000); await p.again(); assert.equal(await p.evaluate(()=>S88.song.tracks[0].host.id),id,'after a reload'); assert(await p.evaluate(()=>S88.songForEngine())===sent,id+': the engine gets the same song'); near(await render(),kept,id+' after a reload');
  }
  // a phone
  await p.setViewportSize({width:390,height:844}); await p.waitForTimeout(400); await shot('s85-390'); assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.deepEqual(errors,[]); console.log('instruments on their own faces: OK');
} finally { await browser.close(); }
