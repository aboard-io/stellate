// Dress the measured stock after the holder has located its contact and
// breakaway boxes. Keep the member numbers, masses, outlets and motion
// channels of the fitted instrument. Dimensions here are Room centimetres.
import { cm } from '../../tools/instruments/core.mjs';

export function finishPlucked(spec, parts) {
  const { draw, name } = spec;
  const bass = name === 'finger-bass' || name === 'fretless-bass';
  const drive = name === 'overdriven-guitar';
  const electric = bass || drive || name === 'electric-guitar';
  if (!electric && !['steel-guitar','nylon-guitar','banjo','shamisen'].includes(name)) return spec;
  if (name === 'steel-guitar' && !parts.head) return spec; // bowed scroll on the plucked cello
  const strings = draw.filter(q => q.line && q.motion?.channel != null);
  // Facing the soundboard with the nut above the bridge, +z is the
  // viewer's left. Put the lowest course there, retaining its own gauge.
  for (const q of strings) q.line = q.line.map(([x,y,z]) => [x,y,-z]);
  if (name === 'banjo') {
    for (const q of draw.filter(q => !q.holder && q.piece === 3 && q.at[2]))
      q.at[2] = -q.at[2] - (q.axis === 'z' ? q.rod[1] : 0);
    const rest = draw.find(q => !q.motion && q.line && q.of === 'chrome' && q.line.length > 5);
    if (rest) rest.line = rest.line.map(([x,y,z]) => [x,y,-z]);
  }
  if (name === 'shamisen') {
    const skin = draw.find(q => !q.holder && q.piece === 0);
    const width = parts.body.width*50, depth = parts.body.depth*50;
    // Round the four corners of the skin and shell together, leaving
    // enough straight edge at the neck joint for the rubber cradle.
    const outline = [[1,.78],[.85,1],[.68,1],[-.68,1],[-.85,1],[-1,.78],
      [-1,-.78],[-.85,-1],[-.68,-1],[.68,-1],[.85,-1],[1,-.78]].map(([x,z])=>[x*width,z*depth]);
    const shell = {of:parts.body.of, piece:-1, at:[skin.at[0],0,0], outline,
      thickness:parts.body.height*100,edge:.33};
    const body = draw.filter(q=>q.holder || q.piece>1);
    for (const face of draw.filter(q=>!q.holder && (q.piece===0 || q.piece===1))) {
      const y = face.piece ? -.03 : shell.thickness-.03;
      body.push({of:face.of,piece:face.piece,at:[skin.at[0],y,0],outline,thickness:.06,edge:.02});
    }
    // Lacquered side binding and the cloth guard under the player's arm.
    body.push(shell,{of:'redFelt',piece:-1,at:[skin.at[0],4.5,depth],size:[12,6,.34]});
    return {...spec,draw:body};
  }
  if (!electric) return spec;

  const { top, nut, bridge } = parts;
  const centre = draw.find(q=>q.arch).at[0], h = cm(top.wall);
  const head = drive ? 10 : 5, saddle = drive ? 2 : 6;
  const keep = draw.filter(q => q.holder || (q.piece !== -1 && q.piece !== head &&
    (drive ? q.piece !== 3 : q.piece !== 0)));
  const add = (piece,of,x,y,z,shape) => keep.push({piece,of,at:[centre+x,y,z].map(v=>+v.toFixed(5)),...shape});
  const slab = (piece,of,x,y,outline,thickness,edge) => add(piece,of,x,y,0,{outline,thickness,edge});
  const disc = (piece,of,x,y,z,r,l) => add(piece,of,x,y,z,{rod:[r,l],axis:'y'});
  const block = (piece,of,x,y,z,...size) => add(piece,of,x,y,z,{size});

  // The bass shoulder extends to the octave, with a steeper waist and
  // offset lower bout. Both horns and the neck pocket share one perimeter.
  const body = bass ? [
    [25,1],[24,10],[18,16.26],[8,17.86],[0,15.8],[-7,12.7],[-14,13.5],
    [-21,14.4],[-26,12.8],[-28,10],[-26.8,8],[-22,8.4],[-17,7.3],
    [-15.4,4.4],[-19.5,2.8],[-21.5,2.6],[-21.5,-2.7],[-16,-3.3],
    [-13,-5.7],[-14,-8.8],[-19,-9.8],[-18,-13],[-12,-14.6],[-6,-12],
    [0,-10.8],[7,-15.3],[15,-17.9],[22,-14],[25,-8]
  ] : [
    [23,0],[22.4,8],[18,14.18],[10,drive ? 17.18 : 16.78],[4,drive ? 16.3 : 15.98],[-4,12],[-10,12.4],
    [-17,14.2],[-22,13.4],[-25,10],[-24,8.2],[-18,8.5],[-14,6.5],
    [-14.5,3.7],[-18.8,2.6],[-18.8,-2.7],[-13,-3.6],[-11,-6.3],
    [-13,-8.5],[-17.5,-9.1],[-17.8,-11.4],[-13.2,-13.5],[-8,-12.6],
    [-3,-10.5],[3,-12],[10,-16.5],[17,-15.5],[22,-10]
  ];
  slab(-1,top.of,0,0,body.map(([x,z])=>[x*top.length/(bass ? .498 : .458),z*top.width/(bass ? .345 : .324)]),h,.48);
  add(-1,'chrome',top.length*50-.3,h/2,0,{rod:[.48,1.1],axis:'x'});

  const plate = drive ? -1 : 0;
  const guard = bass ? [
    [7,1],[6,6],[-6,7],[-12,5],[-12,-3],[-8,-7],[-1,-6],[6,-10.5],
    [12,-12],[14,-9],[9,-6]
  ] : drive ? [
    [11,-5],[5,-4],[-8,-4],[-10,-6],[-6,-9],[1,-8],[9,-12],[14,-11],[14,-8]
  ] : [
    [9,0],[8,6],[0,7.4],[-11,7.6],[-12,4],[-11,-4],[-7,-9],
    [-1,-8],[5,-11],[11,-13],[15,-11],[14,-8],[9,-6]
  ];
  slab(plate,drive || bass ? 'blackLacquer' : 'ivorySubstitute',0,h-.02,guard,.26,.05);
  if (bass) {
    slab(plate,'chrome',0,h+.2,[[5,-6],[6,-8.4],[11,-11.4],[13,-10],[12,-8],[7,-5]],.2,.06);
  }
  for (const [x,z] of (bass ? [[6.9,-7.4],[10.7,-9.3]] : drive ?
    [[6.8,-7.7],[11,-9.2]] : [[4,-7],[7.5,-9],[11.1,-10.1]])) {
    disc(plate,'chrome',x,h+.21,z,1.22,.28);
    disc(plate,drive ? 'brass' : 'ebony',x,h+.47,z,1.04,1.18);
    block(plate,'ivorySubstitute',x-.62,h+1.67,z,.61,.08,.13);
  }
  const jx = bass ? 17 : 16.5;
  disc(plate,'chrome',jx,h-.02,-6.5,1.52,.27);
  disc(plate,'blackLacquer',jx,h+.24,-6.5,.77,.12);
  if (!bass) {
    block(plate,'chrome',1,h+.31,-5.6,3.7,.15,.65);
    block(plate,'ebony',.3,h+.73,-5.6,1,.95,.53);
  }
  if (drive) {
    // Two double coils in recessed mounting rings and a stop tail.
    for (const x of [-4.7,7.3]) {
      block(-1,'ivorySubstitute',x,h+.1,0,4.25,.35,8.6);
      for (const d of [-.86,.86]) {
        block(-1,'ebony',x+d,h+.38,0,1.63,.54,7.75);
        for (let i=0;i<6;i++) disc(-1,'chrome',x+d,h+.63,(i-2.5)*1.07,.23,.08);
      }
    }
    block(3,'chrome',parts.tail.x*100,h+.39,0,1.8,.8,8.2);
    for (let i=0;i<6;i++) block(saddle,'chrome',bridge.x*100,h+1,(i-2.5)*1.22,1.14,.32,.88);
    block(0,'rosewood',(nut.x*100-7)/2,h+.16,0,-7-nut.x*100,.39,5.1);
  } else {
    // Stagger the low saddles away from the nut.
    for (const q of keep.filter(q=>q.piece===saddle && !q.holder)) q.at[2] *= -1;
    // Leave clearance for the strings above the pole faces.
    for (const q of keep.filter(q=>q.piece===1 && !q.holder)) {
      q.at[2] = -q.at[2];
      if (q.rod) q.at[1] = h+.79;
      else {
        q.at[1] = h+.37;
        q.size[1] = .86;
        if (bass) q.of = 'ivorySubstitute';
      }
    }
  }
  // A swept paddle with an exposed row of machines. Each post is fed
  // directly from its slot in the nut, in order from bass to treble.
  const nx = nut.x*100, length = (drive ? 18 : parts.head.length*100);
  const deck = nut.y*100-.45;
  slab(head,'maple',nx,deck-1.55,[[.46,1.65],[-.45,2.15],[-length*.25,4.2],[-length,4.2],
    [-length,-1],[-length*.85,-3.3],[-length*.36,-2],[-.56,-2.22],[.46,-1.7]],1.55,.2);
  strings.forEach((q,i) => {
    const x = nx-length*(.16+.69*i/(strings.length-1));
    const z = 2.83;
    disc(head,'chrome',x,deck-.1,z,bass ? .87 : .64,.34);
    disc(head,'ebony',x,deck+.23,z,bass ? .55 : .38,.67);
    add(head,'chrome',x,deck-.83,3.6,{rod:[.26,2.1],axis:'z'});
    block(head,'chrome',x,deck-.83,5.82,bass?2.7:1.68,1.15,.62);
    add(head,q.of,0,0,0,{line:[[x,deck+.65,z],[q.line[0][0]-centre,...q.line[0].slice(1)]],radius:q.radius});
  });
  // The fretless player's last frame value is lateral fingertip travel.
  // Keep the engine channels unchanged and follow the restrung board.
  if (name === 'fretless-bass') {
    for (const q of keep) if (q.motion?.vector != null) q.motion.reverseTravel = true;
  }
  return {...spec,draw:keep};
}
