// Evaluated in the Room frame by shelf_thumbs. Draw only the named thing,
// without camera movement, another player, the case or the Room controls.
/** @param {string} address */
export async function portrait(address) {
  const [, method, source] = address.split('/');
  if (!source) throw Error(address);
  const { room, stand } = Reflect.get(window, 'S88Table').page;
  const output = document.createElement('canvas');
  output.width = 480;
  output.height = 300;
  const ctx = output.getContext('2d');
  if (!ctx) throw Error(address);
  ctx.fillStyle = 'rgb(' + room.state.studio.clear.map((/** @type {number} */ n) => Math.round(n * 255)).join(',') + ')';
  ctx.fillRect(0, 0, output.width, output.height);
  ctx.imageSmoothingQuality = 'high';
  /** @param {HTMLImageElement | HTMLCanvasElement} image @param {number} margin */
  function fit(image, margin) {
    const w = image instanceof HTMLImageElement ? image.naturalWidth : image.width;
    const h = image instanceof HTMLImageElement ? image.naturalHeight : image.height;
    if (!w || !h || !ctx) throw Error(address);
    const scale = margin * Math.min(output.width / w, output.height / h);
    ctx.drawImage(image, (output.width - w * scale) / 2, (output.height - h * scale) / 2, w * scale, h * scale);
  }
  if (method === 'room-model') {
    const { LOOKS, K } = Reflect.get(window, 'S88TableStand');
    if (!LOOKS[source]) await Reflect.get(window, 'S88RoomParts').load('table/things/' + source + '/look.js');
    if (!LOOKS[source]) throw Error(address);
    /** @type {unknown[]} */
    const rows = [];
    const pose = K.mul(K.roll(.32), K.turn(-.35));
    stand.miniature(source, pose, 1, rows);
    await new Promise(resolve => setTimeout(resolve, 600));
    rows.length = 0;
    stand.miniature(source, pose, 1, rows);
    if (!rows.length) throw Error(address);
    fit(room.portrait(rows), 1);
  } else if (method === 'model-panel') {
    const image = new Image();
    image.src = 'art/instruments/' + source + '.svg';
    await image.decode();
    fit(image, .9);
  } else if (method === 'wave-cube-panel') {
    const set = Reflect.get(window.parent, 'S88').TABLE_ROM.find((/** @type {{name:string}} */ x) => x.name === decodeURIComponent(source));
    if (!set) throw Error(address);
    const host = window.parent.document;
    const cube = Reflect.get(window.parent, 'S88Controls').cube({ set, point: [64,64,64], still: true });
    host.body.append(cube);
    const canvas = cube.querySelector('canvas');
    canvas.style.cssText = 'width:400px;height:400px;position:fixed;top:0;left:0';
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    if (canvas.width <= 300) throw Error(address);
    fit(canvas, .9);
    cube.remove();
  } else throw Error(address);
  return output.toDataURL('image/webp', .86);
}
