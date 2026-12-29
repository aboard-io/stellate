// Same housing, labeling, hit testing and gesture coalescing as the audio labs.
(function (W) {
'use strict';
const D=W.S88RoomDesk;
function face(R){
  const p=D.board('machine',66,{y:80,z:17,roll:Math.PI/2});
  p.kind='glitch';
  p.word('GLITCH',0,-23,2.6,35);
  p.button(-22,-23,2,D.green,'On','optics.power',{},false,{edit:v=>['optics.power',{on:!!v}]});
  p.button(22,-23,2,D.gold,'Patch','optics.cable',{},false,{open:()=>W.S88Host.picturePanel(),action:true});
  R.groups.forEach(([name,keys],i)=>{
    const z=-11+i*16,c=D.colours[i];
    p.plate(0,z,58,15.6,i%2?'#394047':'#252d33');
    p.word(name,0,z-5,1.36,20);
    keys.forEach((key,j)=>{
      const x=(j-(keys.length-1)/2)*11;
      if(i===4) {
        p.knob(x,z+2,1,c,key,'optics.set',{key},0,R.defaults[key],{travel:8,up:v=>v,down:v=>v});
        p.controls.at(-1).kind='slider';
        p.word(key,x,z+7,.9,7);
      } else if(key==='HOLD') p.button(x,z,2,c,key,'optics.set',{key},false,{edit:v=>['optics.set',{key,value:v*100}]});
      else p.knob(x,z,2.55,c,key,'optics.set',{key},0,R.defaults[key],{span:9});
    });
    p.lamps.push({x:-25,z:z-5,r:.68,c:W.S88SynthLook.paint(c),hot:()=>p.controls[0].value*(.5+.45*Math.sin(p.time*4+i))});
  });
  for(const [i,name] of ['Input','Key fill','Output'].entries())
    p.button((i-1)*16,66,2,D.milk,name,'optics.cable',{port:['in','key','channel'][i]},false,
      {span:12,open:()=>W.S88Host.picturePanel(undefined,i),action:true});
  for(const q of p.controls) q.hit=[4.6,q.travel?6:4.5];
  return p;
}
const cabinet=D.look('machine');
S88TableLook('glitch',{...cabinet,
  preview:K=>K.sheet((u,v)=>[u-.5,v-.5,0],2,2,.02),
  draw(P,t){
  const V=W.S88Host?.pictures?.(),R=W.S88PictureBus;
  if (!R||!V) return cabinet.draw(P,t);
  const k=t.keep||{},s=W.S88.song,d=R.read(s);
  if(!k.body) {
    k.panel=face(R);
    k.body=W.S88SynthLook.make('machine',k.panel);
  }
  k.kind='glitch'; k.song=s;
  if(t.slot>=0 && !W.S88RoomCamera.taking) D.laid.set(t.slot,k);
  k.panel.time=t.secs||0;
  const set=V.settings(s,V.time(),()=>{});
  for(const q of k.panel.controls) {
    const key=q.args.key;
    q.value=q.action?0:!key?+!!d.on:key==='HOLD'?+(set.HOLD>=50):set[key];
  }
  k.body.draw(P,t);
  if (P.room?.gl && t.slot>=0 && t.px>1 && !W.S88RoomCamera.taking) {
    const w=V.width(26*t.px);
    const q=V.render(P.room.gl,'desk'+t.slot,w,w*9/16,'film',V.time());
    if (q) P.picture('preview',{tex:q.last,pending:q.pending},{y:115,z:17.46,size:[21,11.8,1]});
  }
}});
})(window);
