// Two louvred walnut doors swing away from the bass cloth.
S88TableLook('baritone', S88TableStand.singing([14,69,0], K => {
  const {join,box,lathe,at} = K;
  const feet = [-1,1].flatMap(i=>[-1,1].map(j=>[
    lathe([[.01,0],[4,0],[4,2],[2,4],[2,10],[4,14]],14),at(i*10,0,20*j)]));
  return {
    cloth: box(1,38,48,.2),
    slot: box(5,9,20,.6),
    flap: join([box(1.2,7.8,18,.55),at(0,-3.9)]),
    tongue: box(4,1.5,11,.7),
    case: join(...feet,[box(32,44,54,1),at(0,36,0)],
      ...[14,58].map(y=>[box(34,3,56,.6),at(0,y,0)])),
    grille: join(...Array.from({length:11},(_,i)=>[box(1,35,.72,.15),at(16.8,36,(i-5)*4.1)])),
    door: join([box(1.6,40,25,.42),at(0,0,0)],
      ...Array.from({length:7},(_,i)=>[box(1,2,21,.22),at(1,(i-3)*4.75,0)])),
    head: lathe([[.1,-10],[10,-10],[13,-7],[13,6],[11,9],[6,10],[.01,10]],28),
    crown: lathe([[13,3],[14,3],[14,4],[13,5],[12,7],[10,8],[.1,8]],28),
    latch: box(1.8,6,1.8,.4),
  };
}, (P,v) => {
  P.part('case','walnut');
  P.part('cloth','yarn','cream',{x:16,y:36,size:[1+v.swell,1,1]});
  P.part('grille','brassTarnished');
  for (const sign of [-1,1]) P.in({x:18,y:36,z:-sign*25,
    turn:-sign*(.03+.94*v.bass+.23*v.shock)},()=>{
    P.part('door','walnut',null,{z:sign*12.5});
    P.part('latch','brassLacquered',null,{x:2,z:22*sign});
  });
  P.in({y:69,turn:v.yaw,roll:.045*v.sway,tip:.16*v.shock},()=>{
    P.part('head','blackLacquer');
    P.part('crown','brassTarnished',null,{roll:v.split?.22:0});
    P.part('slot','ebony',null,{x:12,y:-1});
    P.in({x:15.2,y:2.9,tip:1.57*Math.sqrt(v.gape)},()=>{
      P.part('flap','walnut');
      P.part('latch','brassLacquered',null,{x:.86,y:-5.5,tip:Math.PI/2,size:[.8,.4,5]});
    });
    if (v.gape>.05) P.part('tongue','redFelt',null,{
      x:14+2*v.tongue,y:-4+3*v.tongue,tip:.64*v.tongue});
  });
}));
