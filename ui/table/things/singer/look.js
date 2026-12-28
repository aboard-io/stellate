// A flower horn on a swan neck, with a concertina lung.
S88TableLook('singer', S88TableStand.singing([11,68,0], K => {
  const {lathe, tube, join, at, tip, mul, turn, size} = K;
  const stem = lathe([[.01,0],[13,0],[14,1],[13,3],[9,4],[7,4],[4,6],
    [2,9],[1.2,18],[3,20],[6,21],[6,22],[.01,22]], 32);
  const horn = lathe([[.01,-10],[3,-10],[3.6,-6],[4,-2],[6,3],[10,7],
    [15,10],[15,10.7],[9,7.7],[5,3.5],[3,-2],[.01,-3]], 36);
  const ribs = Array.from({length:12}, (_,i) => [
    tube([[4,-3,0],[4.7,1,0],[7,4.7,0],[10.2,7.3,0],[15,10.3,0]],.19,6),
    mul(tip(-Math.PI/2),turn(i*Math.PI/6))]);
  return {
    foot: stem,
    lung: lathe(Array.from({length:19},(_,i)=>[i%2?7:4.7,i]),24),
    neck: join([lathe([[.01,-28],[6,-28],[6,-27],[2,-25],[1,-22]],24)],
      [tube([[0,-22,0],[-1,-16,0],[-6,-12,0],[-10,-9,0],[-11,-5,0],[-10,0,0],[-7,0,0]],1.6,16)]),
    flower: join([horn,tip(-Math.PI/2)]),
    edge: join(...ribs,[lathe([[14.3,9.9],[15,9.6],[15.7,10.3],[15,11.2],[14.3,10.6]],36),tip(-Math.PI/2)]),
    throat: join([lathe([[3,-4],[4,0],[5,4],[7,7.6],[6,9],[.01,9]],28),mul(tip(-Math.PI/2),size(1,1.1,1))]),
  };
}, (P,v,mouth) => {
  const h = 1.6*v.swell-1.8*v.shock;
  P.part('foot','brassTarnished');
  P.part('lung','leather', 'red', {y:22,size:[1,(18+h)/18,v.leak?.67:1]});
  P.in({y:68+h, z:1.6*v.sway, roll:v.sway*.057},()=>{
    P.part('neck','brassLacquered');
    P.in({turn:v.yaw,tip:.04+.03*v.sway+.2*v.shock},()=>{
      P.part('flower','brassLacquered',null,{size:[1,v.split?.75:1,1]});
      P.part('edge','bronze',null,{roll:v.split?.2:0});
      P.part('throat','blackLacquer');
      mouth(10.8,0,12.4);
    });
  });
}));
