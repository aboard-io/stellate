// A track's instrument in its window (ui/host-window.js): a rack and the studios opened over the timeline from the sound
// picker and by address, changed while the song plays, undone, saved, and after a reload the same sound (the song each
// time rendered off line). PICTURES=folder keeps pictures at both sizes.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {chromium, studio} from './site.mjs';

const pics=process.env.PICTURES, browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
try {
  const p=await browser.newPage({viewport:{width:1280,height:900}}), errors=[]; p.on('pageerror',e=>errors.push(e.message)); p.setDefaultTimeout(20000);
  const home=studio('index.html'), shot=async n=>{ if (pics) await p.screenshot({path:join(pics,n+'.png')}); }, at=()=>p.evaluate(()=>S88HostWindow.track);
  const ready=()=>p.waitForFunction(()=>window.S88SplHome&&S88SplHome.ui.ready&&S88Web.masterScope);
  /** the open song rendered off line: 2 s of its left side, thinned */
  const render=()=>p.evaluate(async()=>{ const e=await S88Web.offline(48000); await e.call('setSong',S88.songForEngine()); e.call('transport',{mode:'PATTERN'}); e.call('locate',0); e.call('play'); const out=[]; let sum=0;
    for (let b=0;b<750;++b) { const [l]=e.process(128); for (let i=0;i<128;++i) sum+=l[i]*l[i]; if (b%5===0) out.push(l[7]); } if (e.free) e.free(); return {out,rms:Math.sqrt(sum/96000)}; });
  const near=(a,b,say)=>{ let d=0; a.out.forEach((v,i)=>{ d=Math.max(d,Math.abs(v-b.out[i])); }); assert(d<1e-3,say+' differs by '+d); };
  await p.goto(home); await ready();
  // one track alone, so that what is heard is the instrument
  await p.evaluate(()=>{ const s=JSON.parse(JSON.stringify(S88.song)); const t=S88.newTrack(0,{name:'LEAD',mode:0,level:80}); s.tracks=[t]; t.patterns=[Object.assign(t.patterns[0],{len:16,notes:[S88.note({s:0,n:45,l:8,v:100}),S88.note({s:8,n:52,l:8,v:100})]})]; s.automation=[]; s.scenes.forEach(x=>{x.pats=[0];}); S88Doc.load(s); S88SplHome.act({do:'set_tab',tab:'sound'}); });
  // (putRack is started, and the page waited for: a promise handed to the debugger can be collected before it is told)
  // the picker has the racks and the studios
  const labels=await p.evaluate(()=>S88HostWindow.items(0).map(x=>x.label)); assert(labels.includes('Studios'));
  await p.evaluate(()=>{ S88HostWindow.putRack(0,'cabinet-15-bass'); }); await p.waitForSelector('.hw-win .rk-mod'); assert.equal(await at(),0);
  assert.match(await p.evaluate(()=>location.hash),/over=instrument\/1/); await shot('rack-1280');
  // while the song plays: a knob turned on the page, heard, one undo step
  await p.evaluate(()=>S88SplHome.act({do:'toggle_play'})); const was=await render(), depth=await p.evaluate(()=>S88Doc.history.length);
  await p.click('[data-hw-act="knobs"]'); await p.fill('.hw-find','cutoff'); await p.locator('[data-hw-take]').first().click(); await p.waitForSelector('.hw-row.is-on'); assert.equal(await p.evaluate(()=>S88Doc.history.length),depth+1);
  const slider=p.locator('.hw-row.is-on input').first(); await slider.fill('900'); await p.waitForTimeout(200); const bright=await render(); assert(Math.abs(bright.rms-was.rms)>1e-4||bright.out.some((v,i)=>Math.abs(v-was.out[i])>0.01),'the knob is heard');
  await shot('rack-knobs-1280'); assert(await p.evaluate(()=>S88HostWindow.track===0),'still open while it plays');
  // a lane on the timeline, and a controller learned
  await p.locator('[data-hw-learn]').first().click(); await p.evaluate(()=>S88.onMidiIn(0xb0,21,64)); await p.evaluate(()=>S88.onMidiIn(0xb0,21,127)); assert(await p.evaluate(()=>S88.song.tracks[0].patch.rack[0]===100&&S88.song.tracks[0].host.cc['21']),'learned');
  await p.locator('[data-hw-lane]').first().click(); assert(await p.evaluate(()=>S88.song.automation.some(l=>l.target.param.startsWith('host:')))); await p.evaluate(()=>S88Doc.undo());
  // each studio: opened, heard, edited on its own page, saved, and the same after a reload
  for (const [id,edit] of [['drone',async()=>{ await p.locator('.hw-body [role=radiogroup][aria-label="Octave"] [role=radio][aria-checked="false"]').last().click(); }],['s85',async()=>{ await p.selectOption('[data-hw-sel="preset"]',{index:5}); }]]) {
    await p.evaluate(i=>S88HostWindow.putStudio(0,i),id); await p.waitForFunction(i=>S88HostWindow.state.id===i&&document.querySelector('.hw-stage').children.length>0,id); await p.waitForTimeout(500);
    const first=await render(); assert(first.rms>0.003,id+' is heard '+first.rms); const before=await p.evaluate(()=>JSON.stringify(S88.song.tracks[0].host)); await edit(); await p.waitForTimeout(300);
    assert.notEqual(await p.evaluate(()=>JSON.stringify(S88.song.tracks[0].host)),before,id+' edited'); await shot(id+'-1280');
    await p.evaluate(()=>S88Doc.undo()); assert.equal(await p.evaluate(()=>JSON.stringify(S88.song.tracks[0].host)),before,id+' undone'); await p.evaluate(()=>S88Doc.redo());
    const kept=await render(), sent=await p.evaluate(()=>S88.songForEngine()); await p.evaluate(()=>S88SplHome.act({do:'stop'})); await p.waitForTimeout(1500); await p.reload(); await ready(); await p.waitForSelector('.hw-win'); assert.equal(await p.evaluate(()=>S88.song.tracks[0].host.id),id,'after a reload');
    assert.equal(await p.evaluate(()=>S88.songForEngine()),sent,id+': the engine gets the same song');
    near(await render(),kept,id+' after a reload');
  }
  // a saved instrument, put on again from its script
  await p.click('[data-hw-act="save"]'); await p.fill('.hw-savebox input','MINE'); await p.keyboard.press('Enter'); assert(await p.evaluate(()=>S88HostWindow.saved().some(x=>x.name==='MINE')));
  // a studio in a frame: its song comes in
  await p.evaluate(()=>S88HostWindow.putStudio(0,'acid')); await p.waitForFunction(()=>S88.song.tracks[0].host.state.song,{},{timeout:60000}); 
  await p.waitForTimeout(1200); await p.evaluate(()=>{ const w=document.querySelector('.hw-win iframe').contentWindow, s=w.S88.song, t=s.tracks.findIndex(x=>x.mode===1), k=s.scenes[0].pats[t]; w.S88Doc.dispatch([w.S88Ops.set(['tracks',t,'patterns',k,'notes'],[0,3,6,10].map(i=>w.S88.note({s:i,n:36+i,l:2,v:110})))],{label:'NOTES'}); });
  await p.waitForFunction(()=>S88.song.tracks[0].host.state.song.tracks.some(t=>t.patterns.some(q=>q.notes.length===4))); const acid=await render(); assert(acid.rms>0.001,'acid is heard '+acid.rms); await p.waitForTimeout(800); await shot('acid-1280');
  // a phone
  await p.setViewportSize({width:390,height:844}); await p.waitForTimeout(400); await shot('acid-390'); await p.evaluate(()=>S88HostWindow.putStudio(0,'drone')); await p.waitForTimeout(700); await shot('drone-390');
  await p.evaluate(()=>{ S88HostWindow.putRack(0,'cabinet-15-bass'); }); await p.waitForSelector('.hw-win .rk-mod'); await p.click('[data-hw-act="knobs"]'); await p.waitForTimeout(300); await shot('rack-390');
  assert(await p.evaluate(()=>document.querySelector('.hw-win').scrollWidth<=innerWidth+1)); await p.click('.kw-tools [data-k="close"]'); assert.equal(await at(),-1); assert(!/instrument/.test(await p.evaluate(()=>location.hash)),'the address goes with it'); await shot('track-390');
  assert.deepEqual(errors,[]); console.log('instruments in their windows: OK');
} finally { await browser.close(); }
