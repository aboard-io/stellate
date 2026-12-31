// Evaluated as a single function in the Room frame. Keep the HUD's light,
// materials and ground, and measure the same rows that go to the GPU.
/** @param {import('./shelf_subject.mjs').Subject} plan */
export async function portrait(plan) {
  const { address, source, kind, skip } = plan;
  const { room, stand } = Reflect.get(window, 'S88Table').page;
  const output = document.createElement('canvas');
  // The projection and its saved points stay in logical pixels.
  const density = plan.method === 'model-panel' ? 2 : 1;
  const limit = density === 2 ? 90000 : 40000;
  output.width = 640 * density;
  output.height = 400 * density;
  /** @type {number[][]} */
  let points = [];
  const ctx = output.getContext('2d');
  if (!ctx) throw Error(address);
  ctx.fillStyle = 'rgb(' + room.state.studio.clear.map((/** @type {number} */ n) => Math.round(n * 255)).join(',') + ')';
  ctx.fillRect(0, 0, output.width, output.height);
  ctx.scale(density,density);
  ctx.imageSmoothingQuality = 'high';
  if (kind) {
    const { LOOKS, K, MATERIAL } = Reflect.get(window, 'S88TableStand');
    const path = 'table/things/' + kind + '/';
    if (!plan.study && !LOOKS[kind]) await Reflect.get(window, 'S88RoomParts').load(path + 'look.js');
    const look = LOOKS[kind];
    if (!plan.study && !look) throw Error(address);
    if (!plan.study && look.model) {
      const response = await fetch(path + look.model);
      if (!response.ok) throw Error(path + look.model);
      look.take(await response.arrayBuffer());
    }
    /** @type {Array<[{v:number[]}, Float32Array, number, number[], number]>} */
    const rows = [];
    if (plan.study) {
      for (const { mesh, matrix, material, colour } of plan.study)
        rows.push([room.mesh(mesh), new Float32Array(matrix), material, colour, 0]);
    } else if (plan.meshes) {
      const colours = Reflect.get(window, 'S88TableMaterials').COLOUR;
      for (const { mesh, material } of plan.meshes)
        rows.push([room.mesh(mesh), K.at(), MATERIAL[material], colours[material], 0]);
    } else {
      // miniature's instrument flag only detaches the holder. Supply
      // the kettle's actual patch ID to its look for this draw alone.
      const draw = look.draw;
      if (source === 'kettle-drum')
        look.draw = (/** @type {object} */ p, /** @type {object} */ t) =>
          draw.call(look,p,{...t,instrument:source});
      try { stand.miniature(kind, K.at(), 1, rows, { instrument: true, crop: { skip } }); }
      finally { if (source === 'kettle-drum') look.draw = draw; }
      for (const {mesh,matrix,material,colour} of plan.extras || [])
        rows.push([room.mesh(mesh),new Float32Array(matrix),material,colour,0]);
      // Polished metal reflects the dark studio. Give these small
      // silhouettes a steel gray enamel finish under the same lamps.
      if (['agogo','bell-plate','finger-snaps'].includes(source)) {
        for (const row of rows) {
          const warm = row[2] === MATERIAL.brass;
          if (warm || [MATERIAL.chrome,MATERIAL.springSteel,MATERIAL.iron,MATERIAL.metal].includes(row[2])) {
            row[2] = MATERIAL.enamel;
            row[3] = warm ? [.55,.36,.12] : [.24,.28,.32];
          }
        }
      }
    }
    if (!rows.length) throw Error(address);

    const play = plan.study ? null : look.play, strings = play?.kind === 'strings', wind = play?.kind === 'winds';
    const slap = source === 'slap-bass', pick = source === 'picked-bass';
    // The fitted variants share a body. Place a plectrum at the plucking
    // point or a felt damper just ahead of the bridge, never the actuator.
    if (pick || source === 'muted-guitar') {
      const courses = play.strings, low = courses[0], high = courses.at(-1);
      const i = pick ? 7 : 4;
      const x = (low[i] + high[i]) / 2, y = (low[i+1] + high[i+1]) / 2, z = low[i+2];
      const a = Math.atan2(low[5] - low[2], low[4] - low[1]);
      const at = K.mul(K.at(x, y, z + .6), K.tip(a));
      if (pick) {
        const blade = K.sheet((/** @type {number} */ u, /** @type {number} */ v) =>
          [(u - .5) * (1 + 5 * Math.sin(v * 2.3)), v * 6 - 1 - 2 * (u - .5) ** 2, 0], 12, 16, .25);
        rows.push([room.mesh(blade), K.mul(at, K.tip(-.45)), MATERIAL.celluloid, [.97,.44,.045], 0]);
      } else {
        const width = Math.hypot(high[4]-low[4], high[5]-low[5]) + 2;
        rows.push([room.mesh(K.box(2.6,width,1.2,.24)), K.mul(at,K.at(-2,0,0)), MATERIAL.redFelt, [.46,.025,.01], 0]);
      }
    }

    // The play map's front is the normal of the playing surface (up for
    // shoulder strings, forwards for a lap mount). Keep a little relief.
    const [fx,fy,fz] = play?.front || [0,0,1];
    const yaw = Math.atan2(fx, fz), pitch = Math.atan2(fy, Math.hypot(fx,fz));
    const keys = play?.kind === 'keys', bars = play?.kind === 'bars' && play.up[1] && play.player !== 'winds';
    let side = -.35, above = .38;
    if (strings) { side = slap ? .36 : pick ? -.3 : -.11; above = pitch > 1 ? -.19 : .16; }
    if (wind) { side = -.15; above = .12; }
    if (keys) { side = .38; above = .42; }
    if (bars) {
      above = play.player === 'thumbs' ? 1.18 : .69;
      if (play.axis === 'z') side = 1.2;
    }
    if (source === 'bell-plate') { side = 1.24; above = .2; }
    if (source === 'finger-snaps') { side = -.83; above = .48; }
    if (source === 'harmonica') { side = .18; above = .34; }
    if (source === 'piano') { side = -.84; above = .52; }
    if (source === 'reed-piano') { side = -.52; above = .79; } // speaker grilles on top
    if (source === 'ocarina') above = .98;
    if (source === 'springdrum') side = -1.16;
    if (source === 'giant' || source === 'choristers') side = 1.18;
    if (source === 'helicopter') side = 1.14;
    if (kind === 'cowbell') side = .88;
    if (plan.study) side = above = 0;
    const face = K.mul(K.roll(pitch), K.turn(yaw));
    let view = K.mul(K.mul(K.roll(above), K.turn(side)), face);
    for (const row of rows) row[1] = K.mul(view, row[1]);

    // Align the major axis in the picture plane. This works for a flute
    // already lying across its mount and a reed leaning the other way.
    if (strings || wind || play?.player === 'winds' || play?.kind === 'brass' || play?.player === 'self') {
      let n = 0, sx = 0, sy = 0, xx = 0, yy = 0, xy = 0;
      for (const [{v}, m] of rows) {
        const [a=0,b=0,,,c=0,d=0,,,e=0,f=0,,,g=0,h=0] = m;
        for (let j = 0; j < v.length; j += 8) {
          const u = v[j] ?? 0, w = v[j+1] ?? 0, z = v[j+2] ?? 0;
          const x = a*u + c*w + e*z + g, y = b*u + d*w + f*z + h;
          n++; sx += x; sy += y; xx += x*x; yy += y*y; xy += x*y;
        }
      }
      xx -= sx*sx/n; yy -= sy*sy/n; xy -= sx*sy/n;
      if (Math.hypot(xx-yy,2*xy) > (play?.player === 'self' ? .88 : .45)*(xx+yy)) {
        const angle = .5*Math.atan2(2*xy,xx-yy);
        let diagonal = -.45;
        if (strings) diagonal = play.fretless ? -.41 : -.33;
        if (play.player === 'bowed' && fy < .5) diagonal = .36;
        if (kind === 'tenor-trombone') diagonal = -.29;
        if (source === 'harmonica') diagonal = -.24;
        if (pick) diagonal = -.22;
        if (slap) diagonal = .33;
        const tip = K.tip(diagonal - angle);
        view = K.mul(tip, view);
        for (const row of rows) row[1] = K.mul(tip, row[1]);
      }
    }
    const photo = room.portrait(rows);
    ctx.drawImage(photo, 16, 10, 608, 380);
    // The exact orthographic projection used for the pixels. Keep the
    // image border in the transform, so a resized image needs no offsets.
    const vp = photo.projection;
    /** @param {number[]} p @param {Float32Array} matrix */
    function project(p, matrix) {
      const [x=0,y=0,z=0] = p;
      const m = K.mul(vp, matrix);
      return [Math.round(320 + 304*(m[0]*x+m[4]*y+m[8]*z+m[12])),
              Math.round(200 - 190*(m[1]*x+m[5]*y+m[9]*z+m[13]))];
    }
    // For a body without a play map, take points on the actual surface.
    // Sampling the ordered vertices keeps the handles off empty ground.
    /** @type {number[][]} */
    const surface = [];
    for (const [{v}, matrix] of rows) {
      const stride = 8 * Math.max(1, Math.floor(v.length / 512));
      for (let j=0; j<v.length; j+=stride) surface.push(project(v.slice(j,j+3), matrix));
    }
    surface.sort(([a=0,b=0],[x=0,y=0]) => a-x || b-y);
    // The middle of the body at that place along it. Many vertices share
    // one column, so the first of them would be an accident of their order.
    const point = (/** @type {number} */ n) => {
      const [x] = surface[Math.floor(n*surface.length)] || [];
      if (x === undefined) throw Error(address + ' has no surface');
      const column = surface.filter(([a=0]) => Math.abs(a-x) <= 4).sort(([,a=0],[,b=0]) => a-b);
      return /** @type {number[]} */ (column[column.length >> 1]);
    };
    const courses = play?.strings;
    const string = courses?.[Math.floor(courses.length/2)];
    const at = (/** @type {number[]} */ p) => {
      if (!p || plan.meshes) return;
      // A detached mouthpiece or hand may lie beyond the cropped body.
      const [x=0,y=0] = project(p, view);
      const distance = (/** @type {number[]} */ [a=0,b=0]) => (a-x)**2 + (b-y)**2;
      return surface.reduce((a,b) => distance(a)<distance(b) ? a : b);
    };
    const start = source === 'harmonica' ? point(.15) : at(string?.slice(1,4) || play?.mouth);
    const end = at(string?.slice(4,7) || plan.bell || play?.bell);
    const contact = at(play?.bow?.at || string?.slice(7,10) || play?.hold);
    const valve = at(play?.valves?.[0]);
    points = [start || point(.15), contact || point(.4), valve || point(source === 'cello' ? .32 : .65), end || point(.85)];
    if (!points.every(p => p && p.every((v,i) => v >= 0 && v <= (i ? 400 : 640))))
      throw Error(address + ' has a play point outside its portrait');
  } else if (address.startsWith('room/wave-cube-panel/')) {
    ctx.scale(4/3,4/3);
    const host = window.parent, model = Reflect.get(host, 'S88');
    await model.loadTables();
    const set = model.TABLE_ROM.find((/** @type {{name:string}} */ x) => x.name === source);
    if (!set?.frames?.length) throw Error('Missing wave set: ' + source);
    // As on the panel, the point selects the trace under the cube. Spread
    // the bank over the colour wheel, keeping the panel's orange for SAW.
    const hue = (16 + model.TABLE_ROM.indexOf(set)*137.508) % 360;
    const color = 'hsl(' + hue + ' 70% 51%)';
    const cube = Reflect.get(host, 'S88Controls').cube({ set, color, point: [0,0,0], still: true });
    const canvas = cube.querySelector('canvas');
    canvas.style.cssText = 'width:400px;height:400px;position:fixed;top:0;left:0';
    host.document.body.append(cube);
    try {
      cube.to([64,64,64]); // Paint synchronously once it has a layout box.
      if (canvas.width <= 300) throw Error(address);
      ctx.drawImage(canvas, 130, 18, 220, 220);
    } finally { cube.remove(); }
    const wave = Array.from({length:401}, (_,i) => Number(model.cubeAt(set,64,64,i/400,64)));
    const peak = Math.max(...wave.map(Math.abs));
    if (!peak) throw Error('Empty wave: ' + source);
    ctx.beginPath();
    wave.forEach((sample,i) => ctx.lineTo(40+i, 259-20*sample/peak));
    ctx.strokeStyle = 'hsl(' + hue + ' 90% 73%)';
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.stroke();
  } else throw Error(address);
  for (let q=86; q>=2; q-=4) {
    const url = output.toDataURL('image/webp', q/100);
    if (!url.startsWith('data:image/webp;base64,')) throw Error('WebP unavailable');
    if (url.length - 'data:image/webp;base64,'.length <= 4 * Math.floor(limit/3)) return { url, points };
  }
  throw Error(address + ' exceeds ' + limit + ' bytes');
}
