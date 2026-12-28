// A pair of lead boots and the great round helmet of a diver.
S88TableLook('giant', S88TableStand.singing([22,87,0], K => {
  const {at,lathe,tube,join,tip,mul} = K;
  const pair = f => [-1,1].map(f);
  const cuff = lathe([[.01,0],[10,0],[10,5],[8,6],[8,17],[10,19],[10,23]],16);
  const bolt = lathe([[1,0],[1,1.6],[.01,1.6]],6);
  const ring = lathe([[12,13],[14,13],[14,20],[15,20],[15,22],[11,22],[11,19]],32);
  return {
    // Leather cheeks meet behind the hinged deadlight.
    jaw: K.sheet((u,v)=>[22.6+.42*Math.cos(v*Math.PI),10*u,
      20*(v-.5)*Math.sqrt(1-.97*u*u)],7,5,.45),
    rim: join([lathe([[9.6,0],[11,0],[11,1.6],[9.6,1.6],[9.6,0]],24),tip(-Math.PI/2)]),
    bubble: lathe([[.01,-1],[.85,-.5],[1,0],[.85,.5],[.01,1]],10),
    boots:join(...pair(s=>[cuff,at(0,0,s*12)])),
    breast:lathe([[.01,19],[23,19],[26,23],[24,30],[26,52],[27,58],[23,64],[14,68],[.1,68]],32),
    harness:join(...pair(s=>[tube([[0,48,21*s],[-8,52,26*s],[-12,66,24*s],
      [-12,82,21*s],[0,89,17*s]],2.6,12)]),
      ...[22,56,65].map(y=>[lathe([[18,0],[27,0],[27.5,.7],[27,2],[18,2]],28),at(0,y)])),
    helmet:lathe([[.01,-19],[13,-19],[18,-15],[21,-7],[21,6],[19,13],[14,19],
      [8,21],[9,22],[9,24],[4,25],[4,27],[.01,27]],32),
    bezel:join([ring,tip(-Math.PI/2)],...Array.from({length:12},(_,i)=>
      [bolt,mul(at(22,13*Math.cos(i*Math.PI/6),13*Math.sin(i*Math.PI/6)),tip(-Math.PI/2))])),
    glass:join([lathe([[.01,0],[10,0],[10,.6],[6,1],[.01,1.4]],24),tip(-Math.PI/2)]),
  };
}, (P,v,t) => {
  P.part('boots','castIron');
  P.part('breast','leather',null,{size:[1+.045*v.swell,1,v.leak?.91:1]});
  P.part('harness','brassTarnished');
  P.in({y:87,turn:v.yaw,tip:.12*v.shock,roll:v.sway*.03},()=>{
    P.part('helmet','copper');
    P.part('bezel','brassLacquered',null,{tip:v.split?.19:0});
    P.part('glass','ebony',null,{x:20.75});
    const open = Math.sqrt(v.gape);
    for (const side of [0,Math.PI]) P.part('jaw','leather',null,{
      y:Math.cos(side)*7*open,roll:side,size:[1,1-.62*open,1]});
    P.in({x:23.7,z:11,turn:1.74*Math.pow(v.gape,.36)},()=>{
      P.part('rim','brassTarnished',null,{z:-11});
      P.part('glass','glass',null,{x:.25,z:-11});
    });
    if (v.phone===26 || v.phone===27) for (let i=0;i<4;++i) {
      const f = (t.secs*2+i/4)%1;
      P.part('bubble','glass',null,{x:26+6*f,y:19*f,z:Math.sin(i*4)*3,size:1.7-f});
    }
  });
}));
