// The score and the staves of the timeline: nothing cut off at the left, a note that sounds coloured in place and put
// back when it ends, and the clefs and the key still and solid at the left while the music goes under them.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {chromium, root, studio} from './site.mjs';

const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}), page=await browser.newPage({viewport:{width:1400,height:900},acceptDownloads:true}), errors=[];
page.on('pageerror',e=>errors.push(e.stack||e.message)); page.setDefaultTimeout(20000);
const act=a=>page.evaluate(a=>S88SplHome.act(a),a), shot=n=>process.env.SHOTS?page.screenshot({path:join(process.env.SHOTS,n+'.png')}):null;
const open=async id=>{ await page.evaluate(async t=>{ const r=await S88Songs.run(t); if (!r.ok) throw Error(r.error); S88Doc.load(r.song,{undoable:true,label:'T'}); },readFileSync(join(root,'ui/spl/scores/'+id+'.spl'),'utf8')); await page.waitForTimeout(500); };
/** the notes in `box`: how many, those lit, any left of `edge` that is not under it, and the colours */
const look=(box,edge)=>page.evaluate(([box,edge])=>{
  const b=document.querySelector(box), left=document.querySelector(edge).getBoundingClientRect(), all=[...b.querySelectorAll('.score-note')], on=all.filter(x=>x.classList.contains('is-playing'));
  const at=document.elementFromPoint(left.left+left.width/2,left.top+left.height/2);
  return {all:all.length,lit:on.map(x=>[+x.dataset.s0,+x.dataset.s1]),colours:[...new Set(on.filter(x=>!x.parentNode.closest('.score-note')).map(x=>getComputedStyle(x.querySelector('text')||x).fill))],
    ink:getComputedStyle(all.find(x=>!on.includes(x))).fill, rects:b.querySelectorAll('.score-note rect').length, first:Math.min(...all.slice(0,40).map(x=>x.getBoundingClientRect().left)), edge:left.right, left:left.left,
    solid:getComputedStyle(document.querySelector(edge)).backgroundColor, over:!!at&&!!at.closest(edge), scroll:b.scrollLeft, wide:b.scrollWidth, view:b.clientWidth};
},[box,edge]);
const playing=async()=>{ await act({do:'toggle_play'}); await page.waitForFunction(()=>document.querySelector('.score-note.is-playing')); }, step=()=>page.evaluate(()=>S88.heardSteps());
const stop=async()=>{ await act({do:'toggle_play'}); await page.waitForFunction(()=>!document.querySelector('.score-note.is-playing')); };
try {
  await page.goto(studio('#/')); await page.waitForFunction(()=>window.S88SplHome?.ui.ready,null,{timeout:90000});
  for (const [id,width] of [['chopin-prelude-4',1400],['haydn-emperor-2',1400],['schubert-ave-maria',700]]) {
    await page.setViewportSize({width,height:900}); await open(id);
    // ---- the score, all its parts in one line
    await page.evaluate(()=>{ S88SplHome.ui.score_full=true; location.hash='#/score'; S88.locate({bar:0}); }); await page.waitForSelector('#score-staff-paper .score-note');
    const paper='#score-staff-paper', sig='#score-staff-paper .score-sig'; let v=await look(paper,sig);
    const from=JSON.parse(readFileSync(join(root,'ui/spl/scores/index.json'),'utf8')).find(e=>e.id===id).source; await page.waitForFunction(u=>[...document.querySelectorAll('a.p-btn')].some(a=>a.textContent.trim()==='ORIGINAL'&&a.href===u&&a.target==='_blank'),from); // (the score it was made from)
    assert.equal(v.scroll,0,id+' opens at its start'); assert.ok(v.first>=v.edge-1,id+': its first note is at '+v.first+', the key ends at '+v.edge); assert.ok(v.left>=0&&v.wide>v.view*2,id+': as wide as it needs');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,id+': the page itself does not scroll sideways');
    assert.deepEqual(v.lit,[],'nothing is lit before it plays'); await shot(id+'-score');
    await playing(); v=await look(paper,sig); const now=await step();
    assert.ok(v.lit.length&&v.lit.every(([a,b])=>a<=now+0.5&&b>now-2),id+': lit '+JSON.stringify(v.lit)+' at '+now); assert.equal(v.rects,0); assert.deepEqual(v.colours.length,1); assert.notEqual(v.colours[0],v.ink);
    await shot(id+'-score-playing'); await stop();
    // the music follows, and goes under the key
    await page.evaluate(()=>S88.locate({bar:12})); await playing(); await page.waitForFunction(()=>document.querySelector('#score-staff-paper').scrollLeft>300); v=await look(paper,sig);
    assert.equal(Math.round(v.left),Math.round((await page.locator(paper).boundingBox()).x)+(await page.evaluate(()=>document.querySelector('#score-staff-paper').clientLeft)),'the key stays at the left'); assert.ok(v.over,'and is over the music'); assert.doesNotMatch(v.solid,/, 0\)|transparent/);
    const seen=await page.evaluate(()=>{ const e=document.querySelector('#score-staff-paper .score-sig').getBoundingClientRect().right; return [...document.querySelectorAll('.score-note.is-playing')].every(x=>{ const r=x.getBoundingClientRect(); return r.left>=e-1&&r.right<=innerWidth; }); });
    assert.ok(seen,id+': the notes that sound are in view'); await shot(id+'-score-later'); await stop();
    // ---- the staves of the timeline
    await page.evaluate(()=>{ S88.locate({bar:0}); location.hash='#/'; if (!S88SplHome.ui.arr_notation) S88SplHome.act({do:'toggle_arr_notation'}); }); await page.waitForSelector('.arr-staff-mount .score-note'); await page.waitForTimeout(300);
    await page.evaluate(()=>{ document.querySelector('.arrange-wrap').scrollLeft=0; }); await page.waitForTimeout(200); v=await look('.arrange-wrap','.arr-clef-gutter');
    assert.ok(v.first>=v.edge-1,id+': the first note of the staves is at '+v.first+', the key ends at '+v.edge);
    const cut=await page.evaluate(()=>[...document.querySelectorAll('.arr-clef-gutter')].filter(g=>{ const r=g.getBoundingClientRect(); return [...g.querySelectorAll('text')].some(x=>{ const q=x.getBoundingClientRect(); return q.left<r.left-1||q.right>r.right+1; }); }).length); assert.equal(cut,0,'the clefs and the key are whole');
    const bars=await page.evaluate(()=>{ const m=document.querySelector('.arr-staff-mount'), k=+m.dataset.arrStaff.split(':')[3]; return [m.getBoundingClientRect().width/k, m.querySelector('svg').getBoundingClientRect().width/k, document.querySelector('.ruler-bar').getBoundingClientRect().width]; }); assert.ok(Math.abs(bars[0]-bars[2])<0.1&&Math.abs(bars[1]-bars[2])<0.1,'a bar of music is as wide as its bar: '+bars);
    await playing(); v=await look('.arrange-wrap','.arr-clef-gutter'); assert.ok(v.lit.length); assert.equal(v.rects,0); await shot(id+'-staves'); await stop();
    await page.evaluate(()=>{ document.querySelector('.arrange-wrap').scrollLeft=900; }); await page.waitForTimeout(300); v=await look('.arrange-wrap','.arr-clef-gutter'); assert.ok(v.left>=0&&v.edge<width/2&&v.over,id+': the clef and the key stay, at '+v.left); assert.doesNotMatch(v.solid,/, 0\)|transparent/); await shot(id+'-staves-later');
    await act({do:'toggle_arr_notation'});
    console.log('ok  ',id,'at',width);
  }
  // the file: one drawing, on pages' lines, with its font
  await page.evaluate(()=>{ location.hash='#/score'; }); await page.waitForSelector('#score-staff-paper .score-note');
  const [file]=await Promise.all([page.waitForEvent('download'),page.locator('button',{hasText:/^SVG$/}).click()]), svg=readFileSync(await file.path(),'utf8');
  assert.equal(await page.evaluate(x=>new DOMParser().parseFromString(x,'image/svg+xml').querySelector('parsererror')?.textContent||'',svg),''); assert.match(svg,/@font-face/); assert.match(svg,/PIANO RIGHT HAND/);
  assert.deepEqual(errors,[]); console.log('ok   the score');
} finally { await browser.close(); }
