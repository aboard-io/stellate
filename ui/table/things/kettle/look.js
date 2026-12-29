// GM 47 shares the kettle slot with Chipmunk. Keep the singer and its
// moving lid for other tracks. Only the player-facing shell changes.
(function () {
function timpani(t) {
  if (t.instrument === 'kettle-drum') return true;
  const song = window.S88?.song;
  return song && t.slot >= 0 && window.S88Tabletop.stands?.at(song, t.slot).some(i => {
    const patch = song.tracks[i].patch;
    return patch?.instrument?.id === 'kettle-drum' || window.S88GmTable?.programOf(patch) === 47;
  });
}

S88TableLook('kettle', S88TableStand.singing([18,23,0], K => {
  const {join,at,tip,roll,lathe,tube,mul} = K;
  return {
    bowl: lathe([[.01,10],[2,10],[5,10.7],[8,12.4],[10.2,14.5],[11.6,17],[12.5,20],[12.9,23],[13,27],[13.4,28],[.01,28]],64),
    hide: lathe([[.01,28],[13,28],[13,28.5],[12.8,28.7],[.01,28.7]],64),
    hoop: lathe([[12.9,26.5],[13.65,26.5],[13.85,26.8],[13.85,28.3],[13.6,28.55],[13,28.55]],64),
    collar: lathe([[12.35,21.7],[13.25,21.7],[13.55,22],[13.55,23.1],[12.35,23.1]],64),
    lug: lathe([[.01,21],[.48,21],[.48,23.2],[.22,23.2],[.22,27.6],[.55,27.6],[.55,28.6],[.29,28.6],[.29,29.3],[.01,29.3]],12),
    ear: join(...[22.4,28].map(y=>[K.box(1.5,.65,2,.15),at(0,y,13.65)])),
    strut: tube([[0,4,0],[0,5,5],[0,10,10.7],[0,15,13],[0,22,13]],.62,12),
    hub: lathe([[.01,1],[2.6,1],[3.1,1.4],[3.1,4],[2.3,5],[1,5],[1,10],[.01,10]],28),
    foot: join([tube([[0,2,0],[0,1,10.8]],.85,12)],[K.box(3,1.5,2.8,.4),at(0,.75,10.8)]),
    lever: tube([[0,3,1],[0,2,10],[0,4,13]],.47,10),
    pedal: K.box(4.4,.85,6,.35),
    stick: lathe([[.01,0],[.31,0],[.23,14],[.01,14]],12),
    felt: lathe([[.01,13],[.8,13.2],[1.23,13.7],[1.3,14.4],[1.12,15],[.7,15.4],[.01,15.55]],22),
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
  if (timpani(t)) {
    P.in({x:-2},()=>{
      P.part('bowl','copper','copper');
      P.part('hide','calfskin');
      P.part('hoop','nickelSilver');
      P.part('collar','blackLacquer');
      P.part('hub','iron');
      for (let i=0;i<8;i++) P.in({turn:(i+.5)*Math.PI/4},()=>{
        P.part('lug','nickelSilver',null,{z:14.1});
        P.part('ear','iron');
        if (!(i%2)) P.part('strut','blackLacquer');
      });
      for (let i=0;i<3;i++) P.part('foot','blackLacquer',null,{turn:(2*i+1)*Math.PI/3});
      P.part('lever','iron');
      P.part('pedal','blackLacquer',null,{y:3.8,z:13,roll:.38});
      for (const side of [-1,1]) P.in({x:side*6,y:30,z:11,turn:side*.22,roll:-Math.PI/2},()=>{
        P.part('stick','beech');
        P.part('felt','yarn');
      });
    });
    return;
  }
  if (v.split) {
    const off = t.more(0), tilt = t.more(2)/160;
    // On edge the lid spins about its axle. As it sinks it precesses.
    const a = t.more(3)/8, precession = Math.max(0,1-tilt/1.52)*a;
    P.in({x:-3,y:t.more(1)/6,z:off ? (1-off)/4 : -60,turn:precession},()=>{
      P.in({tip:tilt},()=>P.part('lid','brassTarnished',null,{turn:precession-a}));
    });
  }
  P.in({tip:.12*v.sway,y:Math.abs(v.sway)*1.4},()=>{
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
})();
