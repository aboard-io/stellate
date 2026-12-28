// A pair of lead boots and the great round helmet of a diver.
S88TableLook('giant', S88TableStand.singing([22,87,0], K => {
  const {at,lathe,tube,join,tip,mul} = K;
  const pair = f => [-1,1].map(f);
  const cuff = lathe([[.01,0],[10,0],[10,5],[8,6],[8,17],[10,19],[10,23]],16);
  const bolt = lathe([[1,0],[1,1.6],[.01,1.6]],6);
  const ring = lathe([[12,13],[14,13],[14,20],[15,20],[15,22],[11,22],[11,19]],32);
  return {
    boots:join(...pair(s=>[cuff,at(0,0,s*12)])),
    breast:lathe([[.01,19],[23,19],[26,23],[24,30],[26,52],[27,58],[23,64],[14,68],[.1,68]],32),
    harness:join(...pair(s=>[tube([[0,48,21*s],[-8,52,26*s],[-12,66,24*s],
      [-12,82,21*s],[0,89,17*s]],2.6,12)]),
      ...[22,56,65].map(y=>[lathe([[18,0],[27,0],[27.5,.7],[27,2],[18,2]],28),at(0,y)])),
    helmet:lathe([[.01,-19],[13,-19],[18,-15],[21,-7],[21,6],[19,13],[14,19],
      [8,21],[9,22],[9,24],[4,25],[4,27],[.01,27]],32),
    bezel:join([ring,tip(-Math.PI/2)],...Array.from({length:12},(_,i)=>
      [bolt,mul(at(22,13*Math.cos(i*Math.PI/6),13*Math.sin(i*Math.PI/6)),tip(-Math.PI/2))])),
    glass:join([lathe([[.01,17],[12,17],[11,21],[.01,21]],24),tip(-Math.PI/2)]),
  };
}, (P,v,mouth) => {
  P.part('boots','castIron');
  P.part('breast','leather',null,{size:[1+.045*v.swell,1,v.leak?.91:1]});
  P.part('harness','brassTarnished');
  P.in({y:87,turn:v.yaw,tip:.12*v.shock,roll:v.sway*.03},()=>{
    P.part('helmet','copper');
    P.part('bezel','brassLacquered',null,{tip:v.split?.19:0});
    P.part('glass','blackLacquer');
    mouth(22,0,17);
  });
}));
