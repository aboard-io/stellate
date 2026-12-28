// The whistle tips back. Even the wheels lift off the floor.
S88TableLook('kettle', S88TableStand.singing([18,23,0], K => {
  const {join,at,tip,roll,lathe,tube,mul} = K;
  return {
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
}, (P,v,mouth) => {
  P.in({tip:.12*v.sway-.24*v.shock,y:Math.abs(v.sway)*1.4+3*v.shock},()=>{
    P.part('wheels','rubber');
    P.in({x:-3,turn:v.yaw},()=>{
      P.part('pot','shellac','teal');
      P.part('band','brassLacquered');
      P.part('grip','ebony');
      P.part('lid','brassTarnished',null,{y:24+3*v.swell+v.leak,tip:v.split?.32:0});
      P.in({x:3,y:23},()=>{
        P.part('spout','brassLacquered');
        mouth(18,0,9.5);
      });
    });
  });
}));
