// Local +z is the axis of the lens. The aperture sits just outside the barrel.
S88TableLook('projector',{
  front:true,optical:true,ends:{},
  shapes:K=>({
    base:K.box(32,3,36,1),pole:K.lathe([[2,0],[2,1]],24),
    shell:K.box(31,18,32,2),vent:K.box(1,.5,21,.18),
    lens:K.lathe([[.1,0],[6,0],[6,6],[5.5,7],[.1,7]],40),
    pupil:K.lathe([[.1,0],[4.8,0],[4.5,.5],[.1,1]],40)
  }),
  draw(P,t) {
    const y=t.v('HIGH'), rad=Math.PI/180, power=t.v('POWER')/100;
    P.part('base','iron',null,{y:1.5});
    P.part('pole','steel',null,{size:[1,y-6,1]});
    P.in({y,turn:t.v('PAN')*rad,roll:-t.v('TILT')*rad},()=>{
      P.part('shell','enamel','cream');
      for(let x=-10;x<=10;x+=2) P.part('vent','rubber','black',{x,y:9});
      P.part('lens','iron',null,{z:15,roll:Math.PI/2});
      P.part('pupil','lamp','white',{z:22,roll:Math.PI/2,glow:power});
      const w=Math.tan(t.v('SIZE')*rad/2);
      if(power && t.slot>=0 && P.room) P.in({z:24},()=>P.optic?.('projector',w,w*9/16,1,t.slot,t.v('FOCUS'),power,t.px));
    });
  }
});
