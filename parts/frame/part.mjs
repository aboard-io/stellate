export function keyboard(shop, stand, clearance) {
  const { width,height,depth,wall } = stand, { plank } = shop;
  // Closed plywood case below the action, with a rear service door.
  const inner = width-2*wall;
  plank(stand.of,[0,height/2,-depth/2+wall/2],[inner,height,wall]);
  plank(stand.of,[0,.04,0],[inner,.08,depth-2*wall]);
  plank(stand.of,[0,height*.55,.026],[inner,height*.72,wall]);
  plank(stand.of,[0,height+.22,-.1],[inner,wall,.32]);
  const lift = clearance-.152, bed = height+lift;
  for (const side of [-1,1]) {
    const x = side*(width-wall)/2;
    plank(stand.of, [x,height/2,0], [wall,height,depth]);
    plank(stand.of, [x,height+.1+lift/2,-.104], [wall,.2+lift,.312]);
  }
  plank(stand.of, [0, bed + .008, .15], [width, .03, .19]);
  plank(stand.of, [0, bed + .12, -.23], [width, .028, wall]);
  plank(stand.of, [0, bed + .12, -.01], [width, .022, .016]);
  plank(stand.of, [0, bed + .163, -.16], [width, .026, .01]);
}

export function rails(shop, stand) {
  const { width,height,depth,wall } = stand, { plank,block,box } = shop;
  for (const sign of [-1,1]) {
    plank(stand.of,[0,.16,sign*(depth-wall)/2],[width-2*wall,.116,wall]);
    plank(stand.of,[0,height-.06,sign*(depth-wall)/2],[width-2*wall,.12,wall]);
  }
  for (const side of [-1,1]) {
    const x = side*(width-wall)/2;
    for (const z of [-1,1]) block(stand.of, [x,height/2,z*(depth-wall)/2], [wall,height,wall]);
    block(stand.of, [x,height-wall/2,0], [wall,wall,depth]);
    box(stand.of, [x,height/2,0], [wall,height,depth]);
  }

}
