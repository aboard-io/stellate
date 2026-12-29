import { drive } from './part.mjs';

export function reference(g) {
  return g.all('reed').map(r=>({player:r.of,length:r.length,width:r.width,thickness:r.wall}));
}

// A riveted tongue bends away from its slot. The pitch follows its free length.
export function tongue(shop,r,stock,[x,y,z],channel,side=1) {
  shop.block(r.of,[x,y,z+r.length/2],[r.width,r.wall,r.length],
    {channel,pivot:shop.point([x,y,z]),roll:-side*.045});
  shop.shaft('brass',[x,y-.0004,z],r.width*.29,.0008);
  return drive(r,stock).damp;
}
