import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('../ui/'+f+'.js',import.meta.url),'utf8');
const source=read('web-backend');
const block=(from,to)=>source.slice(source.indexOf(from),source.indexOf(to,source.indexOf(from)));
function backend(){
  const M={SINGERS:Array(6).fill({}),singerCards:{},song:{tracks:[]},
    singerFile:i=>'cards/singer-'+i+'.bin',trackSingers:t=>t.ids};
  let count=0,peak=0,busy=0;
  const fetch=async()=>{
    count++;peak=Math.max(peak,++busy);await Promise.resolve();busy--;
    return {ok:true,blob:()=>new Blob(['card'])};
  };
  const api=Function('M','fetch',`
    const node=null,window={},phone=true,booted=true,banked=null,program={},roms={},ownCards=()=>[];
    const post=async()=>({in:true}), log=console;
    ${block('const nets =','// LISTEN ON')}
    ${block('async function exportRoms','async function offline')}
    return {net,give,loadSinger,exportRoms};
  `)(M,fetch);
  return {...api,M,count:()=>count,peak:()=>peak};
}
test('4 render loads its own cards and retries a miss',async()=>{
  const b=backend();b.M.singerCards[4]={state:'missing'};
  const {cards}=await b.exportRoms({tracks:[{ids:[4]},{ids:[2],freeze:{media:1}}]});
  assert.deepEqual(cards.map(c=>c.name),['singer-4']);
});
test('4 offline and export pass the rendered song',()=>{
  assert.match(block('async function offline','// A read-only'),/exportRoms\(song\)/);
  assert.match(read('kit/fx-compare'),/offline\(rate,\s*song\)/);
  const page=read('export-page');
  /** @param {string} name */
  const fn=name=>{
    const start=page.indexOf('async function '+name+'('),end=page.indexOf('\n}',start);
    assert(start>=0 && end>start,name);
    return page.slice(start,end);
  };
  for(const name of ['listenWorker','renderJob']) assert.match(fn(name),/await [^\n]*root\.S88Web\.exportRoms\(job\.song\)/);
  for(const name of ['printTake','run']) assert.match(fn(name),/await renderJob\(job,/);
  assert.equal(page.match(/exportRoms\(job\.song\)/g)?.length,2);
});
test('18 audition then choose uses one fetch',async()=>{
  const b=backend();await b.net(b.M.singerFile(3));
  b.M.song.tracks.push({ids:[3]});await b.loadSinger(3);assert.equal(b.count(),1);
});
test('18 retry leaves loading',async()=>{
  const b=backend();await b.loadSinger(3);assert.equal(b.M.singerCards[3].state,'in');
});
test('18 preview responds to need',()=>{
  assert.match(block('previewSong(json','// An engine of its own'),/give\(n.port,\s*data.list\)/);
});
test('18 page player returns its idle engine',async()=>{
  const w={S88:{CARD_BITS:{}}},timers=[];
  Function('window','setTimeout',read('audition'))(w,(f,ms)=>ms<=80?f():timers.push(f));
  let disposed=0;
  const p=w.S88Audition.page;
  p.engine={dispose(){disposed++;},call(){}};p.on='vocal.1';
  await p.stop();for(const f of timers)f();
  assert.equal(disposed,1);assert.equal(p.engine,null);
});
test('23 phone fetches one card at a time',async()=>{
  const b=backend();await b.give({postMessage(){}},[1,2,3].map(i=>[i,b.M.singerFile(i),0,4]));
  assert.equal(b.peak(),1);
});
test('18 a choir shows both missing cards and retries both',async()=>{
  const calls=[], singerCards={0:{state:'missing'},4:{state:'missing'}};
  const frame={
    S88:{singerCards,trackSingers:()=>[0,4],song:{tracks:[{name:'Lead'}]}},
    S88App:{W:{sings:()=>true,sections:()=>[],lang:()=>'EN',LANGS:[],VOWELS:[],vowel:()=>'WORDS',verses:()=>[],sharing:()=>[]}},S88Plain:{icon:()=>null,choice:()=>null,h:(tag,attr,...kids)=>({...attr,kids})},
    S88Web:{loadSinger:async id=>calls.push(id)},S88L10n:{t:id=>id},S88SynthIcons:{of:()=>({})}
  };
  Function('window',read('daw-lyrics'))(frame);
  const [follow]=frame.S88DawLyrics({nice:x=>x},1);
  const banner=()=>follow.sections[0].body().kids.find(q=>q?.role==='status');
  assert(banner());
  await banner().kids[1].onclick();
  assert.deepEqual(calls,[0,4]);
  for(const q of Object.values(singerCards)) q.state='loading';
  assert.equal(banner().kids[0],'voice-singer-loading');
});
test('22 the Map opens the fitted panel',()=>{
  const src=read('surface'),start=src.indexOf('function work(region, thing)');
  const work=Function('g','S',`
    const Places={meaning:()=>({tab:'sound',t:0})},Where={cards(){}};
    const mapped=()=>true,shows=()=>true,body=(_,f)=>f();
    const pane=()=>({classList:{toggle(){}},querySelector:()=>null}),h=()=>({replaceChildren(){}});
    ${src.slice(start,src.indexOf('\n}',start)+2)}
    return work;`)({U:{},TR:{midiInto:()=>-1},DV:{draw:()=>true},work:()=>false},
      ()=>({tracks:[{patch:{instrument:{id:'flute'}}}]}));
  assert.equal(work({append(){},classList:{toggle(){}}},{id:'sound'}),true);
});
test('15 Undo and Redo drop Canvas selections before repainting',()=>{
  const src=read('handwriting-sheet'),start=src.indexOf('function listen(why, ops');
  const listen=Function(`
    const hand={},paperOverlay=null,fresh=false,mentioned=false,K={localCopy:()=>false};
    const root={S88Doc:{whos:()=>tracks}}, A={audition:{holds:()=>true}};
    const ink=()=>({strokes:[{}]}),refreshTracks=()=>{};
    let tracks=[],sel,notePick,beforePaint;
    const settle=()=>{beforePaint=[sel,notePick];};
    ${src.slice(start,src.indexOf('  function start(',start))}
    return why=>{
      sel=[0]; notePick={bar:0}; beforePaint=null;
      listen(why,[]);
      return [sel,notePick,beforePaint];
    };`)();
  assert.deepEqual(listen('played'),[[0],{bar:0},null]);
  for(const why of ['undo','redo']) assert.deepEqual(listen(why),[[],null,[[],null]]);
});
test('a cold export gathers cards from both slots, nested pads and program changes', async () => {
  const b=backend();
  /** @param {{ coreA: number, coreB: number, program?: number, morphTarget?: number }} set */
  const graph=set=>({parts:[{kind:'ddsp',set}]});
  /** @param {object} inst */
  const built=inst=>({type:'BUILT',inst});
  const song={tracks:[{
    ids:[3],
    patch:{ops:[built(graph({coreA:3,coreB:4}))]},
    kit:[{ops:[built({zones:[{inst:graph({coreA:0,program:189,coreB:0,morphTarget:48})}]})]}],
    sounds:[{patch:{ops:[{...built(graph({coreA:7,coreB:7})),engine:4}]}}]
  }]};
  const {cards}=await b.exportRoms(song);
  assert.deepEqual(cards.map(/** @param {{ name: string }} c */ c=>c.name).sort(),['neural9-morph','singer-3','vox-ml']);
  assert.ok(cards.every(/** @param {{ blob: { size: number } }} c */ c=>c.blob.size===4));
  assert.equal(b.count(),3);
  const {cards:plain}=await b.exportRoms({tracks:[{ids:[],patch:song.tracks[0]?.patch}]});
  assert.deepEqual(plain,[]);
});
