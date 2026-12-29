S88TableLook('cloth',{
  front:true,ends:{},
  shapes:K=>({panel:K.box(1,1,1,.015),post:K.lathe([[1,0],[1,1]],20)}),
  draw(P,t) {
    const w=t.v('SIZE'),h=w*9/16,y=Math.max(t.v('RISE'),h/2+5);
    for(const x of [-w*.38,w*.38]) {
      P.part('panel','iron',null,{x,y:1,size:[4,2,24]});
      P.part('post','springSteel',null,{x,y:1,size:[1,y,1]});
    }
    P.in({y,roll:-t.v('LEAN')*Math.PI/180},()=>{
      P.part('panel','rubber','black',{size:[w+4,h+4,2]});
      P.part('panel','paper','white',{z:1,size:[w,h,.4]});
    });
  }
});
