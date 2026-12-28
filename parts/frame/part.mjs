export function keyboard(shop, stand, clearance) {
  const { width,height,depth,wall } = stand, { plank } = shop;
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
  for (const side of [-1,1]) {
    const x = side*(width-wall)/2;
    for (const z of [-1,1]) block(stand.of, [x,height/2,z*(depth-wall)/2], [wall,height,wall]);
    block(stand.of, [x,height-wall/2,0], [wall,wall,depth]);
    box(stand.of, [x,height/2,0], [wall,height,depth]);
  }
  for (const z of [-1, 1]) {
    const lift = z < 0 ? .034 : 0;
    plank(stand.of, [0, height + lift/2, z * .056], [width, .064 + lift, wall]);
    plank(stand.of, [0, height - .014, z * .16], [width, wall, .15]);
  }
}
