// Songs for the tap, a line each: node jobs.mjs train|test|check|made [engine 4] [out prefix]
//   train: sentences and random words, said and sung (no sound kept)   test: sentences.txt   check: the app's VOICE CHECK
//   made: MADE (240) sentences of common words, their text in their file names (check/corpus.sh)
import {readFileSync} from 'node:fs';
const [,,what,eng='4',pre='-']=process.argv;let seed=7;const rnd=()=>(seed=(seed*1664525+1013904223)>>>0)/2**32;
const S=readFileSync(new URL('sentences.txt',import.meta.url),'utf8').trim().split('\n').map(l=>l.split('\t'));
const job=(id,q)=>{const P=q.params,tr={name:'CHECK',mode:0,level:95,pan:0,sends:[0,0,0],lyric:q.lyric,midiCh:1,patch:{name:'LAB',algo:11,filter:0,cut:118,res:6,drive:0,grit:0,width:20,level:100,speech:{rate:P.rate,size:100,vib:P.vib,glide:P.glide},
 ops:[{type:'VOICE',level:100,choir:1,voiceType:q.voiceType,engine:+eng,style:q.style,diction:P.diction,vel:52,cons:P.cons,breath:P.breath/100,harmony:0,vowel:0,env:{a:P.attack,d:400,s:98,r:P.release}},{type:'OFF'},{type:'OFF'},{type:'OFF'}]}};
 let secs=2+q.lyric.length*.085,ev=[];if(q.mode==='say'){tr.cur=0;tr.patterns=[{len:Math.max(16,q.patWords.length*2),notes:q.patWords.map((w,i)=>({s:i*2,n:57,l:2,v:95,w}))}];}else{let t=.05;for(const n of q.notes){ev.push(`${t}:144:${n.k}:94`,`${t+n.d*.9}:128:${n.k}:0`);t+=n.d;}secs=t+.6;ev.sort((a,b)=>parseFloat(a)-parseFloat(b));}
 console.log([pre==='-'?'-':`${pre}-${id}.f32`,secs.toFixed(2),q.mode==='say'?'say':'song',ev.join(','),JSON.stringify([JSON.stringify({v:4,bpm:120,machine:{dac:'CLEAN'},fx:[{type:'OFF'},{type:'OFF'},{type:'OFF'}],mix:{gain:0,comp:0,limiter:0,monoBass:0,dither:0},tracks:[tr]})])].join('\t'));};
const SP={rate:100,diction:88,cons:95,breath:0,glide:30,vib:0,attack:8,release:80},base=[45,52,60,64];
const say=(id,t,v)=>job(id,{voiceType:v,style:9,mode:'say',lyric:t+'.',patWords:t.split(' '),params:SP});
const sing=(id,t,v)=>job(id,{voiceType:v,style:1,mode:'word',lyric:t,params:{...SP,vib:40,release:140},notes:t.split(' ').map(()=>({d:.25+rnd()*.7,k:base[v]+[0,2,4,5,7,9,12][Math.floor(rnd()*7)]}))});
if(what==='check'){const src=readFileSync(new URL('../../../ui/spl-ui.js',import.meta.url),'utf8'),i=src.indexOf('const VCHECK_QUEUE = ')+21;for(const q of eval(src.slice(i,src.indexOf('\n];',i)+2)))job(q.id,q);}
else if(what==='made'){const W=readFileSync(new URL('../../cmudict/cmudict.dict',import.meta.url),'latin1').split('\n').map(l=>l.split(' ')[0]).filter(w=>/^[a-z]{2,8}$/.test(w)),known=new Set(W);
 const C=[...new Set(readFileSync(new URL('../../../docs/archive/STELLATE88-LOG.md',import.meta.url),'utf8').toLowerCase().match(/\b[a-z]{2,9}\b/g))].filter(w=>known.has(w));
 for(let i=0;i<+(process.env.MADE||240);i++){const t=Array.from({length:5+Math.floor(rnd()*4)},()=>rnd()<.7?C[Math.floor(rnd()*C.length)]:W[Math.floor(rnd()*W.length)]).join(' ');say(String(i).padStart(4,'0')+'_'+t.replace(/ /g,'+'),t,i%4);}}
else if(what==='test')S.forEach(([id,t],i)=>say(id,t,i%4));
else{const W=readFileSync(new URL('../../cmudict/cmudict.dict',import.meta.url),'latin1').split('\n').map(l=>l.split(' ')[0]).filter(w=>/^[a-z]{3,9}$/.test(w));const T=S.slice(0,24).map(x=>x[1]);for(let i=0;i<56;i++)T.push(Array.from({length:4+Math.floor(rnd()*5)},()=>W[Math.floor(rnd()*W.length)]).join(' '));
 T.forEach((t,i)=>{say('a',t,i%4);say('a',t,(i+1)%4);if(i%2===0)sing('s',t,(i>>1)%4);});}
