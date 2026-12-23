// The classics' panels in the real Studio (ui/kit/classic-panel.js): each opened on a track, its knobs turned, its steps
// worked by hand and by key and undone, the pictures only fetched when shown, and a phone. ONLY=silverfish takes one;
// PICTURES=folder keeps pictures.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {chromium, studio} from './site.mjs';

const pics=process.env.PICTURES, only=process.env.ONLY, browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
const LINES=['silverfish'].filter(x=>!only||x===only);
try {
  const p=await browser.newPage({viewport:{width:1400,height:1000}}), errors=[], got=[]; p.on('pageerror',e=>errors.push(e.message)); p.on('request',r=>{ if (/parts\/cl-/.test(r.url())) got.push(r.url()); }); p.setDefaultTimeout(20000);
  const shot=async n=>{ if (pics) await p.screenshot({path:join(pics,n+'.png')}); }, ready=()=>p.waitForFunction(()=>window.S88SplHome&&S88SplHome.ui.ready&&S88Web.masterScope);
  await p.goto(studio('index.html')); await ready();
  const open=async id=>{ await p.evaluate(r=>{ const s=JSON.parse(JSON.stringify(S88.song)), t=S88.newTrack(0,{name:'LEAD',mode:0,level:80}); s.tracks=[t]; s.scenes=s.scenes.map(x=>({...x,pats:[0]})); S88Doc.load(s); S88HostWindow.putRack(0,r); },id); await p.waitForSelector('.cl-face .hw-ctl'); await p.waitForFunction(()=>!S88RackStudio.state.busy); await p.waitForTimeout(400); };
  const line=()=>p.evaluate(()=>S88ClassicLine.read(S88.song.tracks[0].patterns[S88.song.tracks[0].cur||0]).map(s=>s.t==='note'?s.n+(s.a?'!':'')+(s.g?'/':''):s.t==='hold'?'-':'.').join(' '));
  const undo=()=>p.evaluate(()=>S88Doc.undo()), depth=()=>p.evaluate(()=>S88Doc.history.length);
  assert.equal(got.length,0,'no picture of a panel before one is shown');
  for (const id of LINES) {
    await open(id); await p.waitForTimeout(1200); await p.click('.kw-tools [title="Fills the page"]'); await p.waitForTimeout(400); await shot(id); assert(got.length>0,'its pictures came');
    // a knob: dragged, heard as the unit's own input, one step back
    const cut=()=>p.evaluate(()=>S88Hosts.params(S88.song,0).find(x=>/CUTOFF/.test(x.name)).value), was=await cut(), n=await depth();
    const k=p.locator('[data-rk-node$="i_cutoff"] .pt-hit'), b=await k.boundingBox(); await p.mouse.move(b.x+b.width/2,b.y+b.height/2); await p.mouse.down(); await p.mouse.move(b.x+b.width/2,b.y-30,{steps:5}); await p.mouse.up(); await p.waitForTimeout(700);
    assert((await cut())>was*1.2,id+' cutoff turned '+was+' '+await cut()); assert.equal(await depth(),n+1,id+' one undo step'); await undo(); assert(Math.abs(await cut()-was)<was*0.01,id+' undone'); await p.waitForTimeout(100); assert(Math.abs(await p.evaluate(()=>+document.querySelector('[data-rk-node$="i_cutoff"]').getAttribute('aria-valuenow'))-was)<was*0.02,id+' and the knob is back');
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
    await p.evaluate(()=>S88SplHome.act({do:'toggle_play'})); await p.waitForFunction(()=>document.querySelector('.cl-run.is-lit')); await shot(id+'-plays'); await p.evaluate(()=>S88SplHome.act({do:'stop'}));
    await p.evaluate(()=>S88Doc.dispatch([S88Ops.set(['tracks',0,'patterns',0,'notes'],[S88.note({s:3,n:40,l:1,v:100})])],{label:'ELSEWHERE'})); await p.waitForFunction(()=>document.querySelectorAll('.cl-pitch.is-note').length===1);
    const names=await p.evaluate(()=>[...document.querySelectorAll('.cl-face button, .cl-face [role=slider]')].filter(e=>!(e.getAttribute('aria-label')||'').trim()).length); assert.equal(names,0,id+' every control has a name');
    await p.setViewportSize({width:390,height:844}); await p.waitForTimeout(500); await shot(id+'-390'); assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id+' fits a phone'); await p.setViewportSize({width:1400,height:1000});
  }
  assert.deepEqual(errors,[]); console.log('classics on their panels: OK');
} finally { await browser.close(); }
