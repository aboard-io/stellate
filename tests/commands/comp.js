'use strict';
/** @param {{write(fn:(s:{tracks:object[],scenes:{pats:number[]}[]})=>void):void}} H
 * @param {{(value:unknown,why?:string):void;equal(a:unknown,b:unknown):void;deepEqual(a:unknown,b:unknown):void}} assert */
module.exports = (H, assert) => {
  const {S88:M,S88C:C,S88Doc:D,S88Ops:O}=Object(window);
  const tr=()=>M.song.tracks[0];
  async function setup() {
    const data=new Float32Array(96000).fill(.2);
    const media=await M.call('audioPut',0,{rate:48000,name:'Passes'},Buffer.from(data.buffer).toString('base64'));
    await M.refreshTakes();
    H.write(s=>{
      Object.assign(s,{bpm:120,tempo:[],swell:0});
      s.tracks=[M.newTrack(0,{mode:4,clips:[0,8].map(at=>({media,at,lock:0,passes:[24000]}))})];
      s.scenes.forEach(x=>{x.pats=[0];});
    });
    for(const k of [0,1]) assert(C.exec('comp.make',{t:0,k,len:4}));
    return {t:0,id:tr().comps[0].id};
  }
  return {
    async 'comp: choices snap to the ends and existing joins'() {
      const args=await setup();
      const choose=(lane=0,from=0,to=4)=>assert(C.exec('comp.choose',{...args,lane,from,to}));
      choose(0,.0001,2);
      assert.deepEqual(tr().comps[0].parts,[{lane:0,q:0},{lane:1,q:2}]);
      choose(1,1,1.9999);
      choose(0,1.0001,3.9999);
      assert.deepEqual(tr().comps[0].parts,[{lane:0,q:0}]);
    },
    async 'comp: 500 seeded choices keep both comps covered and fades inside clips'() {
      await setup();
      let seed=88;
      const random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
      for(let i=0;i<500;i++) {
        const {id,len,parts}=tr().comps[Math.floor(random()*2)];
        const edge=parts[Math.floor(random()*parts.length)].q;
        const from=random()<.5 ? random()*len : Math.max(0,Math.min(len,edge+(random()-.5)*.0004));
        let to=random()*len;
        if(Math.abs(to-from)<.02) to=from<len/2?len:0;
        assert(C.exec('comp.choose',{t:0,id,lane:Math.floor(random()*2),from,to}));
        for(const comp of tr().comps) {
          const clips=tr().clips.filter((/** @type {{comp:string}} */ x)=>x.comp===comp.id);
          assert.equal(clips.length,comp.parts.length);
          let end=0;
          for(const [k,clip] of clips.entries()) {
            const start=Math.round((clip.at-comp.at)*6000);
            const part=comp.parts[k], lane=comp.lanes[part.lane];
            assert.equal(clip.from,lane.from+start);
            assert(start>=0 && start<=end,'gap on choice '+i);
            assert(start<=Math.round(part.q*6000) && start+clip.len>=Math.round((comp.parts[k+1]?.q??comp.len)*6000));
            assert(clip.fadeIn>=0 && clip.fadeOut>=0 && clip.fadeIn+clip.fadeOut<=clip.len);
            if(k) {
              assert.equal(clips[k-1].fadeOut,clip.fadeIn);
              assert.equal(end-start,clip.fadeIn);
            }
            end=start+clip.len;
          }
          assert.equal(end,comp.len*6000);
        }
      }
    },
    async 'comp: a splice near zero keeps the second part'() {
      const args=await setup();
      assert(C.exec('comp.choose',{...args,lane:0,from:0,to:.02}));
      for(const fade of [10,500]) {
        if(fade!==10) assert(C.exec('comp.set',{...args,fade}));
        const list=tr().clips.filter((/** @type {{comp:string}} */ x)=>x.comp===args.id);
        assert.equal(list.length,2);
        assert(list[1].at>=0 && list[1].at<=.02);
        assert.equal(list[0].fadeOut,list[1].fadeIn);
      }
    },
    async 'comp: short choices keep both joins inside the shared sound'() {
      const args=await setup();
      assert(C.exec('comp.choose',{...args,lane:0,from:1,to:1.04}));
      const [a,b,c]=tr().clips;
      assert(b.fadeIn+b.fadeOut<=b.len);
      assert(a.at+a.len/6000<=c.at+1e-8);
      assert.equal(a.fadeOut,b.fadeIn);
      assert.equal(b.fadeOut,c.fadeIn);
    },
    async 'comp: missing media cannot erase the parts'() {
      const args=await setup();
      const saved=M.takes;
      try {
        M.takes=[];
        const was=JSON.stringify(M.song);
        for(const [id,a] of Object.entries({'comp.choose':{lane:0},'comp.set':{fade:30},'comp.audition':{lane:1}})) {
          assert(!C.when(id,{...args,...a}),id);
          assert.equal(JSON.stringify(M.song),was);
        }
      } finally {M.takes=saved;}
    },
    async 'comp: a storing loop cannot be replaced with an empty comp'() {
      await setup();
      assert(D.undo());
      const saved=M.takes;
      try {
        M.takes=saved.map((/** @type {{id:number}} */ x)=>({...x,frames:0}));
        assert(!C.when('comp.make',{t:0,k:1,len:4}));
      } finally {M.takes=saved;}
    },
    async 'comp: flatten refuses a missing chosen take'() {
      const args=await setup(), saved=M.takes;
      try {M.takes=[];assert(!C.when('comp.flatten',args));}
      finally {M.takes=saved;}
    },
    async 'comp: flatten refuses a take truncated at the chosen lane'() {
      const args=await setup(), saved=M.takes;
      const comp=tr().comps[0], lane=comp.lanes[comp.parts[0].lane];
      assert(lane.from>0);
      try {
        M.takes=saved.map((/** @type {{id:number}} */ t)=>t.id===lane.media?{...t,frames:lane.from}:t);
        assert(!C.when('comp.flatten',args));
      } finally {M.takes=saved;}
    },
    async 'comp: flatten twice on one track and restore both sources'() {
      const args=await setup(), second={t:0,id:tr().comps[1].id};
      const was=O.clone(tr());
      for(const a of [args,second]) assert(await C.exec('comp.flatten',a),C.whyNot('comp.flatten',a));
      assert.equal(tr().comps.length,0);
      assert(C.exec('bounce.unbounce',{t:0}));
      assert.deepEqual(tr(),was);
    },
    async 'comp: added copies are independent editable clips'() {
      const args=await setup(), original=tr().clips[0];
      assert(C.exec('clip.add',{t:0,clip:{...original,at:16}}));
      assert(!tr().clips[2].comp);
      assert(C.exec('comp.set',{...args,fade:20}));
      assert(C.exec('clip.remove',{t:0,k:2}));
      assert.equal(original.comp,args.id);
      assert(C.exec('track.add',{mode:4}));
      assert(C.exec('clip.add',{t:1,clip:{...original,at:8}}));
      assert(C.exec('clip.remove',{t:1,k:0}));
    },
    async 'comp: preview stays out of saves and unrelated undo'() {
      const args=await setup();
      assert(C.exec('comp.choose',{...args,lane:0,from:1,to:2}));
      const was=JSON.stringify(M.song);
      assert(C.exec('comp.audition',{...args,lane:0}));
      assert.equal(M.previewPattern(M.song).tracks[0].clips.length,2);
      assert(JSON.stringify(M.song)===was);
      D.dispatch([O.set(['bpm'],125)]);
      assert(D.undo());
      assert(JSON.stringify(M.previewPattern(M.song))===was);
      assert(D.redo());
      assert.equal(M.previewPattern(M.song),M.song);
    },
    async 'comp: reverse choices respect both bounds'() {
      const args={...await setup(),lane:0};
      for(const [from,to] of [[5,2],[2,-1],[2,1.99]]) assert(!C.when('comp.choose',{...args,from,to}));
      assert(C.exec('comp.choose',{...args,from:3,to:1}));
      assert.deepEqual(tr().comps[0].parts.map((/** @type {{q:number}} */ p)=>p.q),[0,1,3]);
    },
  };
};
