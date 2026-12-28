// Flue pipes with jointed caps. The last cap has a sticky bearing.
S88TableLook('choristers', S88TableStand.singing([6,51,0], K => {
  const {lathe,join,box,at} = K;
  return {
    chest:join([box(22,13,94,.8),at(0,13.5)],...[-1,1].map(s=>[box(19,8,8,1),at(0,4,40*s)])),
    trim:join(...[8,19].map(y=>[box(23,1.3,96,.25),at(0,y)]),
      ...Array.from({length:8},(_,i)=>[box(1,7,6,.17),at(11,13.4,11.5*(i-3.5))])),
    pipe:lathe([[3.8,0],[4.7,.04],[4.2,.12],[4.2,1]],16),
    cap:lathe([[3.7,-6],[5,-6],[5,-5],[4.7,-4],[4.7,5],[5,6],[5,7],[4,7],[4,5]],16),
    bung:lathe([[.01,4],[4,4],[4,5],[1,5],[1,9],[2,9],[2,10],[.01,10]],16),
  };
}, (P,v,mouth,t) => {
  P.part('chest','walnut');
  P.part('trim','brassLacquered');
  const jaw = t.told[0] || 0, k = t.keep;
  k.late = k.late == null ? jaw : k.late+(jaw-k.late)*Math.min(1,t.dt*8);
  for (let i=0;i<8;++i) {
    const z = 11.5*(i-3.5), y = 67-i*3.8+v.swell*2;
    P.part('pipe',i%2?'brassTarnished':'brassLacquered',null,{y:20,z,size:[1,(y-24),1]});
    P.in({y,z,turn:v.yaw+(i===7?-.38*v.bass:0),tip:v.shock*(.09+i*.03)},()=>{
      P.part('cap','nickelSilver',null,{roll:v.split&&i===3?.45:0});
      P.part('bung','ebony',null,{y:v.swell+v.leak});
      mouth(5,0,7.8,i===7?k.late:jaw);
    });
  }
}));
