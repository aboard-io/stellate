// Where controls sit packed together: opens every page of the Studio, joins buttons whose edges are within 10 px, and
// ranks the clusters by how many different labels they hold. A grid of like cells (steps, keys) has few labels.
//   NODE_PATH=<node_modules with playwright> node tools/ui_clusters.mjs [outDir=build/clusters]   (pictures and res.json)
import {chromium, studio} from '../tests/browser/site.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
const out=(process.argv[2]||'build/clusters').replace(/\/?$/,'/');mkdirSync(out,{recursive:true});
const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1280,height:900}});
const home=studio('index.html');
const count=()=>{ // clusters: visible controls whose edges are within 10 px
  const els=[...document.querySelectorAll('button,[role=button],a.btn,select,summary')].filter(e=>!e.closest('.sys-mod-row,[data-sys-cat]')).filter(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);if(r.width<6||r.height<6||s.visibility==='hidden'||+s.opacity===0)return false;const x=Math.min(Math.max(r.x+r.width/2,1),innerWidth-2),y=r.y+r.height/2;if(y<0||y>innerHeight||r.x<0||r.x>innerWidth)return true&&y>=0&&false;const t=document.elementFromPoint(x,y);return t&&(e.contains(t)||t.contains(e));});
  const R=els.map(e=>e.getBoundingClientRect()),P=els.map((_,i)=>i),f=i=>P[i]===i?i:P[i]=f(P[i]);
  for(let i=0;i<R.length;i++)for(let j=i+1;j<R.length;j++){const a=R[i],c=R[j],dx=Math.max(a.left-c.right,c.left-a.right,0),dy=Math.max(a.top-c.bottom,c.top-a.bottom,0);if(dx<=10&&dy<=10)P[f(i)]=f(j);}
  const g={};els.forEach((e,i)=>(g[f(i)]??=[]).push(i));
  const label=e=>(e.innerText||e.getAttribute('aria-label')||e.title||'').trim().replace(/\s+/g,' ').slice(0,22);
  const cls=Object.values(g).filter(x=>x.length>=8).map(ix=>{const e=ix.map(i=>els[i]),r=ix.map(i=>R[i]);let p=e[0];while(p&&!e.every(k=>p.contains(k)))p=p.parentElement;
    const sizes=new Set(r.map(q=>Math.round(q.width/4)+'x'+Math.round(q.height/4))),labels=new Set(e.map(label)),kinds=new Set(e.map(k=>k.className));
    return {n:ix.length,labels:labels.size,sizes:sizes.size,kinds:kinds.size,box:[Math.min(...r.map(q=>q.left)),Math.min(...r.map(q=>q.top)),Math.max(...r.map(q=>q.right)),Math.max(...r.map(q=>q.bottom))].map(Math.round),at:(p?.id?'#'+p.id:'')+'.'+String(p?.className?.baseVal??p?.className??'').split(' ').slice(0,2).join('.'),some:[...labels].slice(0,14)};});
  return {total:els.length,cls:cls.sort((a,c)=>c.labels-a.labels)};
};
const p=await ctx.newPage();p.setDefaultTimeout(20000);
await p.goto(home+'#/modules/all');await p.waitForFunction(()=>window.S88SplHome?.ui.ready,null,{timeout:60000});await p.waitForTimeout(1500);
const cats={};for(const c of ['docs','studios','songs','genres','learn','racks','samples','pictures']){await p.evaluate(h=>{location.hash=h},'#/modules/'+c);await p.waitForTimeout(600);cats[c]=await p.evaluate(()=>[...document.querySelectorAll('.sys-mod-row')].map(r=>r.dataset.sysUid));}
const T=[['home','#/'],['score','#/score']];
for(const v of ['sound','mix','ops'])T.push(['view-'+v,'#/?view='+v]);
T.push(['rows','#/?rows=2.ops,3.sound'],['row-video','#/row/video'],['track-2','#/track/2'],['rack','#/rack'],['components','#/components'],['source','#/source/effects/fuzz-2x']);
for(const o of ['scope','cpu','tuning','floppy','machine','style','meter','voices','perform/looper','perform/pads','perform/mix','perform','chords/5/1','notes/1/1/1','transforms/1/2/lanes','compose','motif'])T.push(['over-'+o.replaceAll('/','-'),'#/?over='+o]);
for(const c in cats)T.push(['list-'+c,'#/modules/'+c]);
for(const u of [...cats.studios,...cats.learn,...cats.samples,'pic:plasma','rack:acid-box','rack:cabinet-15','song:river','genre:house'])T.push(['mod-'+u.replace(':','-'),'#/modules/studios/'+u,u]);
const res=[];
for(const [name,h,u] of T){try{
  const q=await ctx.newPage();q.setDefaultTimeout(15000);
  const type=u?.split(':')[0],id=u?.split(':')[1];
  const open={lab:'lab',studio:'room',learn:u==='learn:fux'?'fux':u==='learn:ear'?'ear':'learn_studio',course:'course',tut:'tutorial',sys:null}[type];
  await q.goto(home+(u?(u==='sys:eurorack'?'#/rack':open?'#/open/'+open+'/'+id:'#/modules/all/'+u):h));
  await q.waitForFunction(()=>window.S88SplHome?.ui.ready,null,{timeout:60000});await q.waitForTimeout(u?2600:1500);
  const m=await q.evaluate(count);m.name=name;m.hash=await q.evaluate(()=>location.hash);res.push(m);await q.screenshot({path:out+name+'.png'});await q.close();
}catch(e){res.push({name,err:String(e.message).slice(0,120)})}}
for(const [name,url] of [['machine-hires','machine.html?lores=0'],['machine-lores','machine.html?lores=1'],['sheet','sheet.html'],['icons','icons.html']]){try{const q=await ctx.newPage();await q.goto(studio(url));await q.waitForTimeout(5000);const m=await q.evaluate(count);m.name=name;res.push(m);await q.screenshot({path:out+name+'.png'});await q.close();}catch(e){res.push({name,err:String(e.message).slice(0,120)})}}
writeFileSync(out+'res.json',JSON.stringify(res));
res.sort((a,c)=>(c.cls?.[0]?.labels||0)-(a.cls?.[0]?.labels||0));
for(const m of res.slice(0,60))console.log(m.name,m.err||(m.total+' controls; '+m.cls.slice(0,3).map(c=>c.n+'/'+c.labels+' lbl '+c.sizes+' sizes '+c.at).join(' | ')));
await b.close();
