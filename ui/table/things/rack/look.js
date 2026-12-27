// Only a view. Removing or moving the cabinet leaves the mix intact.
S88TableLook('rack', {
  front:true,
  // Intersect the pointer ray with the plane through the faceplates.
  faceAt(up) {
    const a=up(0), b=up(90);
    if (!a || !b || b[0]-a[0]<.01) return null;
    const u=(19-a[0])/(b[0]-a[0]), y=90*u, z=a[1]+u*(b[1]-a[1]);
    if (Math.abs(z)>25.5 || y<5 || y>=85) return null;
    return { x:19, y, z, unit:Math.floor((85-y)/10) };
  },
  shapes(K) {
    const knob=K.join([K.lathe([[.01,0],[1.9,0],[1.9,2],[1.65,2.3],[.01,2.3]],20),K.tip(-Math.PI/2)]);
    const row=n=>K.join(...Array.from({length:n},(_,j)=>[knob,K.at(0,0,5-6.4*j)]));
    return {
      case:K.box(41,88,55,1), cheeks:K.join(...[-27,27].map(z=>[K.box(48,90,2,.6),K.at(0,45,z)])), face:K.box(2,9.4,51,.35),
      lamp:K.box(.9,1.7,1.7,.35), tick:K.box(.4,1.2,.35,.08), meter:K.box(.4,4,9,.3),
      knob,row1:row(1),row2:row(2),row3:row(3),row4:row(4),
    };
  },
  draw(P,t) {
    P.part('case','enamel',[.04,.05,.06],{x:-3.5,y:45});
    P.part('cheeks','walnut');
    for(let i=0;i<8;i++){
      const u=t.units?.[i], y=80-10*i;
      const reverb=u && ['ROOM','HALL','PLATE'].includes(u.type);
      P.part('face','enamel',!u?[.052,.057,.06]:reverb?[.17,.31,.32]:[.29,.26,.22],{x:18,y});
      if(!u) continue;
      P.part('lamp','enamel',u.on?[.28,.95,.12]:[.11,.09,.07],{x:19.4,y,z:22,glow:u.on ? .75 : 0});
      P.part('meter','enamel',[.7,.48,.18],{x:19.3,y,z:14,glow:u.on ? .25 : 0});
      if(t.px<.7) continue;
      const values=[...(u.p||[]).slice(0,4),u.mix], count=values.length-1;
      if(count) P.part('row'+count,'rubber',null,{x:19,y});
      P.part('knob','brass',null,{x:19,y,z:5-6.4*count});
      if(t.px<1.6) continue;
      values.forEach((v,j)=>{
        const z=5-6.4*j, a=(Math.min(100,Math.max(0,v||0))*.01-.5)*4.7;
        P.part('tick','paper',null,{x:21.25,y:y+Math.cos(a),z:z-Math.sin(a),roll:-a});
      });
    }
  },
});
