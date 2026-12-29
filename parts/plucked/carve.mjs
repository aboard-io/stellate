// Closed slab in the x,z plane. The control polygon runs counterclockwise.
// Round the outline, then sweep a quarter circle onto each face. The two
// cutaways make a fan from the centre invalid, so clip ears on the inset rim.
export function carved({ outline, thickness, edge }, fine) {
  let rim = outline;
  for (let step = 0; step < (fine ? 3 : 2); step++) {
    const next = [];
    rim.forEach(([x,z], i) => {
      const [u,v] = rim[(i+1)%rim.length];
      for (const f of [.25,.75]) next.push([x+(u-x)*f,z+(v-z)*f]);
    });
    rim = next;
  }
  const n = rim.length, mesh = { v: [], i: [] };
  const normals = rim.map((_,i) => {
    const [a,b] = rim[(i+n-1)%n], [c,d] = rim[(i+1)%n];
    const l = Math.hypot(c-a,d-b);
    return [(d-b)/l,(a-c)/l];
  });
  const inset = rim.map(([x,z],i) => [x-edge*normals[i][0],z-edge*normals[i][1]]);
  const cross = (i,j,k) => {
    const [a,b] = inset[i], [c,d] = inset[j], [x,z] = inset[k];
    return (c-a)*(z-b)-(d-b)*(x-a);
  };
  const rest = rim.map((_,i)=>i), cap = [];
  while (rest.length > 2) {
    const m = rest.length;
    const ear = rest.findIndex((b,i) => {
      const a = rest[(i+m-1)%m], c = rest[(i+1)%m];
      if (cross(a,b,c) <= 0) return false;
      return !rest.some(k => k!==a && k!==b && k!==c &&
        cross(a,b,k)>=0 && cross(b,c,k)>=0 && cross(c,a,k)>=0);
    });
    if (ear < 0) throw Error('Invalid carved rim');
    cap.push([rest[(ear+m-1)%m],rest[ear],rest[(ear+1)%m]]);
    rest.splice(ear,1);
  }
  const steps = fine ? 3 : 1;
  for (const side of [-1,1]) for (let j=0; j<=steps; j++) {
    const a = (side<0 ? j-steps : j)*Math.PI/(2*steps);
    const h = (side<0 ? edge : thickness-edge) + edge*Math.sin(a);
    const start = mesh.v.length/8;
    inset.forEach(([x,z],i) => {
      const [nx,nz] = normals[i], c = Math.cos(a);
      mesh.v.push(x+edge*c*nx,h,z+edge*c*nz,nx*c,Math.sin(a),nz*c,x,z);
      if (start) {
        const u = start+i, v = start+(i+1)%n;
        mesh.i.push(u-n,u,v,v,v-n,u-n);
      }
    });
    if (Math.abs(Math.sin(a))===1) for (const [u,v,w] of cap)
      mesh.i.push(start+u,start+(side<0?v:w),start+(side<0?w:v));
  }
  return mesh;
}
