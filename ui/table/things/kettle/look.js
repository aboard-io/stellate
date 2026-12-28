// The whistle tips back. Even the wheels lift off the floor.
S88TableLook('kettle', S88TableStand.singing([18,23,0], K => {
  const {join,at,tip,roll,lathe,tube,mul} = K;
  return {
    vent: join([lathe([[.01,0],[4.4,0],[4.4,.5],[.01,.5]],18),tip(-Math.PI/2)]),
    whistle: join([lathe([[.01,0],[4.8,0],[4.7,.75],[3,1.3],[.01,1.3]],18),tip(-Math.PI/2)]),
    wheels:join(...[-1,1].flatMap(s=>[-1,1].map(j=>[
      lathe([[.01,-1],[4,-1],[4.4,0],[4,1],[1,1],[1,1.6],[.01,1.6]],18),
      mul(at(-3+s*7,4.5,j*8),roll(j*Math.PI/2))]))),
    pot:lathe([[.01,6],[10,6],[12,8],[13,11],[13,16],[11,21],[8,23],[8,24],[.01,24]],26),
    band:join([lathe([[11,7],[12.5,7.6],[12.5,9],[11,9]],26)],
      [tube([[0,20,-10],[0,31,-10],[0,36,-7],[.4,37,0],[.8,36,7],[0,31,10],[0,20,10]],.85,10)]),
    grip:join([lathe([[.01,-6],[1.7,-6],[1.9,0],[1.7,6],[.01,6]],14),
      mul(at(0,37),roll(Math.PI/2))]),
    lid:lathe([[.01,0],[9,0],[9,.7],[6,2.2],[1.4,3],[1.4,4],[2.5,4.5],[2.5,6],[.01,6]],22),
    spout:join([tube([[6,-10,0],[11,-8,0],[13,-2,0],[16,0,0]],3.4,16)],
      [lathe([[3,13],[6,16],[6,17],[5,17.6],[.01,17.6]],20),tip(-Math.PI/2)]),
  };
}, (P,v,t) => {
  if (v.split) {
    const off = t.more(0), tilt = t.more(2)/160;
    // On edge the lid spins about its axle. As it sinks it precesses.
    const a = t.more(3)/8, precession = Math.max(0,1-tilt/1.52)*a;
    P.in({x:-3,y:t.more(1)/6,z:off ? (1-off)/4 : -60,turn:precession},()=>{
      P.in({tip:tilt},()=>P.part('lid','brassTarnished',null,{turn:precession-a}));
    });
  }
  P.in({tip:.12*v.sway-.24*v.shock,y:Math.abs(v.sway)*1.4+3*v.shock},()=>{
    P.part('wheels','rubber');
    P.in({x:-3,turn:v.yaw},()=>{
      P.part('pot','shellac','teal');
      P.part('band','brassLacquered');
      P.part('grip','ebony');
      if (!v.split) P.in({x:-8,y:24+v.leak,tip:.58*v.gape},()=>{
        P.part('lid','brassTarnished',null,{x:8});
      });
      P.in({x:3,y:23},()=>{
        P.part('spout','brassLacquered');
        P.part('vent','ebony',null,{x:17.6});
        P.in({x:18.2,y:4.8,tip:1.38*Math.sqrt(v.gape)},()=>{
          P.part('whistle','nickelSilver',null,{y:-4.8});
        });
      });
    });
  });
}));
