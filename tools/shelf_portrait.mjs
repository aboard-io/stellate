// Evaluated as a single function in the Room frame. Keep the HUD's light,
// materials and ground, and measure the same rows that go to the GPU.
/** @param {import('./shelf_subject.mjs').Subject} plan */
export async function portrait(plan) {
  const { address, source, kind, skip } = plan;
  const { room, stand } = Reflect.get(window, 'S88Table').page;
  const output = document.createElement('canvas');
  output.width = 480;
  output.height = 300;
  const ctx = output.getContext('2d');
  if (!ctx) throw Error(address);
  ctx.fillStyle = 'rgb(' + room.state.studio.clear.map((/** @type {number} */ n) => Math.round(n * 255)).join(',') + ')';
  ctx.fillRect(0, 0, output.width, output.height);
  ctx.imageSmoothingQuality = 'high';
  if (kind) {
    const { LOOKS, K, MATERIAL } = Reflect.get(window, 'S88TableStand');
    const path = 'table/things/' + kind + '/';
    if (!LOOKS[kind]) await Reflect.get(window, 'S88RoomParts').load(path + 'look.js');
    const look = LOOKS[kind];
    if (!look) throw Error(address);
    if (look.model) {
      const response = await fetch(path + look.model);
      if (!response.ok) throw Error(path + look.model);
      look.take(await response.arrayBuffer());
    }
    /** @type {Array<[{v:number[]}, Float32Array, number, number[], number]>} */
    const rows = [];
    if (plan.meshes) {
      const colours = Reflect.get(window, 'S88TableMaterials').COLOUR;
      for (const { mesh, material } of plan.meshes)
        rows.push([room.mesh(mesh), K.at(), MATERIAL[material], colours[material], 0]);
    } else {
      stand.miniature(kind, K.at(), 1, rows, { instrument: true, crop: { skip } });
    }
    if (!rows.length) throw Error(address);

    const play = look.play, strings = play?.kind === 'strings', wind = play?.kind === 'winds';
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
    if (source === 'piano') { side = -.84; above = .52; }
    if (source === 'reed-piano') { side = -.52; above = .79; } // speaker grilles on top
    if (source === 'ocarina') above = .98;
    if (source === 'springdrum') side = -1.16;
    if (source === 'giant' || source === 'choristers') side = 1.18;
    if (source === 'helicopter') side = 1.14;
    if (kind === 'cowbell') side = .88;
    const face = K.mul(K.roll(pitch), K.turn(yaw));
    const pose = K.mul(K.mul(K.roll(above), K.turn(side)), face);
    for (const row of rows) row[1] = K.mul(pose, row[1]);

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
        if (pick) diagonal = -.22;
        if (slap) diagonal = .33;
        const tip = K.tip(diagonal - angle);
        for (const row of rows) row[1] = K.mul(tip, row[1]);
      }
    }
    // Room.portrait already centres all vertices at 90% of its viewport.
    ctx.drawImage(room.portrait(rows), 12, 7.5, 456, 285);
  } else if (address.startsWith('room/model-panel/')) {
    const image = new Image();
    image.src = 'art/instruments/' + encodeURIComponent(source) + '.svg';
    await image.decode();
    // Measure the painted area of the composite views. A viewBox may
    // include padding on all sides, and supplies no intrinsic pixel size.
    const panel = document.createElement('canvas');
    panel.width = 1300; panel.height = 1000;
    const ink = panel.getContext('2d');
    if (!ink) throw Error(address);
    ink.drawImage(image, 0, 0, panel.width, panel.height);
    const { data } = ink.getImageData(0, 0, panel.width, panel.height);
    let left = panel.width, right = 0, top = panel.height, bottom = 0;
    for (let i = 0; i < data.length / 4; i++) if (data[i*4+3]) {
      const x = i % panel.width, y = Math.floor(i / panel.width);
      left = Math.min(x,left); right = Math.max(x+1,right);
      top = Math.min(y,top); bottom = Math.max(y+1,bottom);
    }
    if (right <= left || bottom <= top) throw Error(address);
    const scale = .85 * Math.min(480/(right-left),300/(bottom-top));
    ctx.drawImage(panel,240-scale*(right+left)/2,150-scale*(bottom+top)/2,panel.width*scale,panel.height*scale);
  } else if (address.startsWith('room/wave-cube-panel/')) {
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
  return output.toDataURL('image/webp', .86);
}
