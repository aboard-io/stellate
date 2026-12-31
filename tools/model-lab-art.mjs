// SPDX-License-Identifier: MIT
// Bake opaque paths from the approved Table meshes. The piano case is Grab3D's
// Grand piano (CC0). The keyboard, action and remaining instruments are Stellate's.
// Tools only. Nothing here runs at startup or on an audio thread.
import { tinWhistle, clayFlute, pipes, worldPanel } from './model-lab-parts.mjs';
import { assembleRoom, readParts } from './instrument.mjs';
import { drawn } from '../tests/table/drawn.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { thin, loops } from './synthbook/shapes.mjs';
const approved = JSON.parse(readFileSync(new URL('./model-lab-voices.json', import.meta.url), 'utf8'));
// Yaw, pitch and screen roll in radians, followed by tracing resolution.
// Keep the long instruments diagonal so there is room to see a player's grip.
const views = {
  gyil: [.32,.42], gayageum: [.25,1,.32], haegeum: [.35,.18,.8], santur: [.1,.94,0,820],
  'gm-kit': [0.42, 0.46, 0, 860],
  'concert-grand': [0.74, 0.31, 0, 1860],
  // Front views, rotated in the image plane. The lap mount already
  // contributes twelve degrees, except on the amplified pair and banjo.
  'electric-guitar': [0.19, 0.34, .82], 'muted-guitar': [-0.16, 0.27, .79],
  'guitar-harmonics': [0.24, 0.22, .9], 'overdriven-guitar': [-0.18, 0.29, 0.79],
  'distortion-guitar': [0.23, 0.28, 0.91], 'upright-bass': [0.3, 0.16, -0.72],
  'finger-bass': [0.22, 0.34, .84], 'picked-bass': [-0.18, 0.32, .78],
  'fretless-bass': [0.31, 0.27, .9], 'slap-bass': [0.15, 0.37, .91],
  'popped-bass': [-0.24, 0.31, .84], sitar: [0.26, 1.18, 1.04],
  banjo: [0.21, 0.28, 0.91], shamisen: [-0.23, 0.31, 0.8], koto: [0.3, 1.01, -0.2],
  'muted-trumpet': [-0.57, 0.28, -0.2],
  'soprano-sax': [0.28, 0.32, -0.92], 'tenor-sax': [0.51, 0.32, 0.31],
  'baritone-sax': [0.51, 0.32, 0.31], 'english-horn': [0.22, 0.28, -0.42],
  shehnai: [0.4, 0.32, -0.39], bagpipe: [0.22, 0.24],
  piccolo: [0.19, 0.27, -0.48], recorder: [0.27, 0.22, -0.45],
  'pan-pipes': [0.56, 0.39], 'blown-bottle': [0.51, 0.57],
  shakuhachi: [0.34, 0.26, -0.44], whistle: [0.13, 0.18, -0.71], ocarina: [0.22, 1.22, 0.02],
  glockenspiel: [0.23, 0.79], crotales: [0.22, 0.83, 0, 1290],
  xylophone: [0.4, 0.57], dulcimer: [0.21, 0.82],
  kalimba: [0.28, 0.95], 'steel-pan': [0.55, 0.98],
  'music-box': [-0.56, 0.63], agogo: [0.31, 1, -0.33],
  'upright-piano': [0.45, 0.41],
  'honky-tonk-piano': [-0.51, 0.36],
  'electric-grand': [0.44, 0.57, 0, 1380],
  'tine-piano': [-0.39, 0.61],
  'clav-keys': [0.36, 0.67],
  harpsichord: [-0.53, 0.64],
  hammer: [-0.15, 0.1, 0, 1450],
  'steel-guitar': [0.23, 0.3, .85],
  'nylon-guitar': [0.23, 0.31, .85],
  violin: [0.18, 1.24, 1.12],
  cello: [0.28, 0.18, -0.34],
  trumpet: [-0.56, 0.29, -0.13],
  flugelhorn: [-0.42, 0.21, -0.18],
  cornett: [-0.3, 0.52, 0.22],
  'french-horn': [-0.41, 0.16],
  trombone: [0.31, -0.21, -1.23],
  flute: [0.12, 0.24, 0.42],
  clarinet: [0.32, 0.12, -1.15],
  oboe: [0.14, 0.08, -0.62],
  bassoon: [-0.41, 0.16, -1.37],
  'alto-sax': [0.5, 0.28, 0.22],
  celesta: [0.55, 0.49],
  marimba: [0.24, 0.6],
  vibraphone: [0.29, 0.55, 0, 1220],
  'kettle-drum': [-0.52, 0.46],
  harmonica: [-0.44, 0.4],
  'melodic-tom': [0.64, 0.6],
};

// Hand-built Table scenes also have a player, a tank or a carriage. Isolate
// the instrument by named parts, including the glass bow of the saxophone.
const instruments = {
  marimba: /^(frame|pipes|shafts|pins|cords|lid|bar\d)$/,
  trombone: /^(cup|tube|brace|cuff|lock|sleeve|bow|spit|grip|arch|joints|weight|stay|ferrule|bell)$/,
  'alto-sax': /^(bow|bell|inside|rim|rings|wells|cup|pad|brace|body|works|pearl|neck|neckworks|collar|beak|reed|tie)$/,
  clarinet: /^(bell|lip|ferrule|lower|upper|rims\d|holes\d|posts\d|rod_\w+|rock_\w+|narrow|under|barrel|reed|bark|tie|beak)$/,
  cello: /^(spike|gut|tail|neck|scroll|board|nut|peg|thumb|bridge|top|purfling|back|ribs|cuts|inside|string|stick|hair|frog)$/,
};

// First mechanical member of the fitted player. Use the breakaway
// group, so adding a tuner or a fret cannot bring the player back.
const firstPlayer = {
  'electric-guitar': 13, 'finger-bass': 11, 'fretless-bass': 11, 'overdriven-guitar': 12,
  'nylon-guitar': 12, 'steel-guitar': 14, banjo: 12, sitar: 12, shamisen: 11,
  'concert-vibraphone': 15, 'steel-pan': 2, 'pan-pipes': 18,
  crotales: 16, dulcimer: 15, glockenspiel: 14,
};

/** @param {string} id @param {{ name: string, material: string }} part */
function visible(id, { name, material }) {
  if (id === 'muted-trumpet' && /^near6[01]$/.test(name)) return false; // mute carriage
  if (id === 'blown-bottle') return +name.slice(4) < 37;
  if (id === 'shakuhachi') return +name.slice(4) >= 42;
  const i = +name.slice(4);
  if (id === 'harmonica') return i >= 7 && i < 73;
  if (id === 'agogo') return i >= 2 && i !== 3 && i < 10;
  if (id === 'kalimba') return +name.slice(4) < 93;
  if (instruments[id]) return instruments[id].test(name);
  if (approved[id].type === 'BRASS') {
    // On generated brass looks, the first nine pieces are the air pump and
    // mechanical lips. The iron mounting plate holds the player over the valves.
    return !/^near[0-8]$/.test(name) && material !== 'iron';
  }
  return !['water', 'glass', 'blur'].includes(material);
}

const preparation = new Set(['nut', 'screw', 'bolt', 'paper', 'felt', 'ball', 'eraser', 'coin', 'chain', 'sleeve', 'grip']);

function pianoFinish({ name, material }, small) {
  if (name === 'shank') return 'wood';
  if (name === 'head') return 'felt';
  if (name === 'lid' || name === 'leaf') return 'lid';
  if (name === 'board') return 'board';
  if (name === 'pedal') return 'brass';
  if (name === 'caps') return 'ebony';
  if (material === 'castIron' || material.includes('brass')) return 'brass';
  if (material === 'ebony') return 'ebony';
  if (material === 'ivorySubstitute') return 'white';
  if (material === 'redFelt') return 'red';
  if (name === 'steelOne' || material === 'copper' || material === 'string') return 'string';
  if (material === 'springSteel') return 'steel';
  return /maple|spruce/i.test(material) ? 'wood' : 'black';
}

function render(id, thing, resolution) {
  const [yaw, pitch, roll = 0, width = 1550] = views[id] ?? [0.28, 0.18];
  const small = id === 'hammer',
    piano = thing === 'piano';
  // Generated Table looks expose form 1 as the holder. Leave it behind and
  // request the detailed mesh so small mechanisms survive the projection.
  const panel = worldPanel(id);
  const all = panel || (id === 'whistle' ? tinWhistle() : id === 'ocarina' ? clayFlute() : drawn(thing, piano ? { set: { LID: 66.67 }, px: 4.2 } : { px: 12, instrument: id, detached: form => form === 1 }));
  const members = !panel && thing in firstPlayer ? assembleRoom(readParts(thing)).draw : null;
  const member = p => members?.[+p.name.slice(4)];
  const middleC = name => all.filter(p => p.name === name)[60 - 21];
  const parts = id === 'bagpipe' ? pipes(all) : small
    ? [middleC('head'), middleC('shank')]
    : all.filter(p => piano ? !preparation.has(p.name) : members ? member(p).piece < firstPlayer[thing] : visible(id, p));
  if (!parts.length || parts.some(p => !p)) throw Error('Missing instrument parts: ' + id);
  const co = Math.cos(yaw),
    si = Math.sin(yaw),
    sp = Math.sin(pitch),
    cp = Math.cos(pitch),
    sr = Math.sin(roll),
    cr = Math.cos(roll);
  const eye = ([x, h, z]) => {
    const y = z * co - x * si;
    const u = x * co + z * si, v = y * sp - h * cp;
    return [u * cr - v * sr, u * sr + v * cr, y * cp + h * sp];
  };
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (const p of parts)
    for (const q of p.points) {
      const [x, y] = eye(q);
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  if (!(x1 > x0 && y1 > y0)) throw Error('Invalid projection: ' + id);
  const W = piano ? width : Math.round((resolution ?? width) * Math.min(1, (x1 - x0) / (y1 - y0))) + 20;
  const s = (W - 20) / (x1 - x0),
    H = Math.ceil(s * (y1 - y0)) + 20;
  const project = (q) => {
    let [x, y, z] = eye(q);
    return [(x - x0) * s + 10, (y - y0) * s + 10, z * s];
  };
  const depth = new Float32Array(W * H).fill(-Infinity),
    ids = new Uint16Array(W * H);
  const tones = {
    silver: '1a2534 495763 8195a6 b8c6d0 f3f6fa',
    mahogany: '371916 60261b 99472a c16e3e e6a168',
    darkwood: '180e10 361a16 592519 803b27 a46040',
    skin: 'a77c56 bd9564 e8c99e f7eace fff9eb',
    black: '090f1a 192232 2b3545 424e5e 738290',
    ebony: '050b13 131925 303947 4a5362',
    white: '9aa0a8 d1d0cb faf6ec fffefa',
    brass: '643416 a36021 d69b42 eebc66 ffe3a1',
    board: '794221 945b2d c98439 e2a357',
    wood: '744724 996035 c18c51 ebbe7c f6d398',
    red: '93263c c72f46 ef5059',
    string: '715238 97652c 9f722e f7d27f',
    steel: '524133 917256 c89862 f4d597',
    felt: 'ae5a31 eca259 f3c08b ffe2bc fff0dd',
    grip: '96263c cc3645 ed4545 f25445 ff745a',
    lid: '131b29 172230 303c4d 526073 8997a4',
  };
  const palettes = Object.fromEntries(Object.entries(tones).map(([key, row]) => [key, row.split(' ')]));
  const colors = ['none'];
  const lookup = new Map();
  function ink(color) {
    if (!lookup.has(color)) {
      lookup.set(color, colors.length);
      colors.push(color);
    }
    return lookup.get(color);
  }
  function finish({ name, material, colour }) {
    if (id === 'blown-bottle') return material === 'water' ? 'steel' : 'silver';
    if (id === 'shamisen' && material === 'redFelt') return 'red';
    if (id === 'shamisen' && material === 'calfskin') return 'white';
    if (id === 'nylon-guitar' && material === 'cedar') return 'wood';
    if (id === 'kettle-drum' && material === 'copper') return 'mahogany';
    if (id === 'kettle-drum' && material === 'iron') return 'black';
    if (id === 'kettle-drum' && material === 'yarn') return 'white';
    if (id === 'vibraphone' && material === 'iron') return 'black';
    if (id === 'ocarina' && material === 'firedClay') return 'mahogany';
    if (id === 'bagpipe' && material === 'redFelt') return 'red';
    if (id === 'violin' && material === 'spruce') return 'mahogany';
    if (id === 'alto-sax' && (name === 'bow' || (material === 'metal' && colour?.[0] > colour?.[1]))) return 'brass';
    if (id === 'clarinet' && name === 'beak') return 'ebony';
    if (material === 'chrome' && /guitar|bass|banjo|crotales|harmonica/.test(id)) return 'silver';
    if (/silver|aluminium|metal|springSteel|iron/i.test(material)) return 'silver';
    if (/brass|copper|bronze|lacquered/i.test(material)) return 'brass';
    if (/shellac|rosewood|walnut/.test(material)) return 'darkwood';
    if (/maple|cedar|lacquer/.test(material)) return 'mahogany';
    if (/yarn|bone|leather|skin|cork|felt/i.test(material)) return 'skin';
    if (/cane|beech|wood|spruce/.test(material)) return 'wood';
    if (/gut|nylon|ivory|hair|cord/i.test(material)) return 'white';
    if (/enamel/.test(material)) return 'red';
    return 'black';
  }
  // Face lighting is quantized by material. The specular edge of the
  // lacquered case gets a separate highlight at grazing angles.
  function shade(name, material, norm) {
    const palette = palettes[material];
    const [nx, ny, nz] = norm,
      rel = (nz * co - nx * si) * cp + ny * sp;
    const light = (-0.52 * nx + 0.81 * ny + 0.26 * nz) * (rel < 0 ? -1 : 1);
    let level = Math.max(0, Math.min(0.999, 0.32 + 0.61 * light));
    if (material === 'black' || material === 'lid')
      level = Math.min(0.99, Math.max(0, 0.16 + 0.38 * light + 0.53 * (1 - Math.abs(rel)) ** 4));
    if (name === 'case' && ny < -0.9) level = 0.05;
    const idx = Math.floor(level * palette.length);
    return ink(piano && (name === 'lid' || name === 'leaf') && Math.abs(ny) > 0.68 ? 'lid' : palette[idx]);
  }
  // Resolve occlusion in depth before tracing each visible material region.
  function raster(p) {
    const wire = member(p)?.line && member(p).motion && /guitar|bass|banjo|shamisen|sitar/.test(thing);
    const points = p.points.map(project);
    // A light treble string can project to less than a pixel. Give the
    // tube a minimum trace width so it survives the region simplifier.
    if (wire) {
      const r = member(p).radius * s;
      if (r < 1.2) {
        const rings = member(p).line.length;
        for (let i = 0; i < rings; i++) {
          const start = i * 17; // 16 sides and the repeated seam on the fine tube
          const centre = points[start].map((v,j) => (v + points[start+8][j]) / 2);
          for (let j = start; j <= start+16; j++) {
            points[j] = points[j].map((v,k) => centre[k] + (v-centre[k]) * 1.2/r);
          }
        }
      }
    }
    const material = piano ? pianoFinish(p, small) : finish(p);
    for (let f = 0; f < p.faces.length; f += 3) {
      const i = p.faces[f],
        j = p.faces[f + 1],
        k = p.faces[f + 2];
      const a = points[i],
        b = points[j],
        c = points[k];
      const bx = b[0] - a[0],
        by = b[1] - a[1],
        cx = c[0] - a[0],
        cy = c[1] - a[1],
        D = bx * cy - cx * by;
      if (Math.abs(D) < 1e-5) continue;
      const v = p.points[j].map((x, d) => x - p.points[i][d]),
        w = p.points[k].map((x, d) => x - p.points[i][d]);
      const n = [v[1] * w[2] - v[2] * w[1], v[2] * w[0] - v[0] * w[2], v[0] * w[1] - v[1] * w[0]],
        l = Math.hypot(...n);
      const id = wire ? ink(thing === 'sitar' || thing === 'banjo' ? '97652c' : '8195a6') : shade(p.name, material, n.map((x) => x / l));
      const left = Math.floor(Math.min(a[0], b[0], c[0])),
        right = Math.ceil(Math.max(a[0], b[0], c[0])),
        bottom = Math.ceil(Math.max(a[1], b[1], c[1]));
      for (let y = Math.floor(Math.min(a[1], b[1], c[1])); y <= bottom; y++) {
        const dy = y + 0.5 - a[1],
          bdy = bx * dy,
          cdy = cx * dy;
        for (let x = left; x <= right; x++) {
          const dx = x + 0.5 - a[0],
            u = (dx * cy - cdy) / D,
            v = (bdy - dx * by) / D;
          if (u < 0 || v < 0 || u + v > 1) continue;
          const z = a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2]),
            idx = y * W + x;
          if (z > depth[idx]) {
            depth[idx] = z;
            ids[idx] = id;
          }
        }
      }
    }
  }
  for (const p of parts) raster(p);
  let body = '';
  for (let id = 1; id < colors.length; id++) {
    let d = '';
    for (const loop of loops(ids, W, H, id)) {
      const area = loop.reduce((total, [x, y], i) => {
        const [u, v] = loop[(i + 1) % loop.length];
        return total + x * v - u * y;
      }, 0);
      if (Math.abs(area) < (small ? 7 : 4)) continue;
      loop.push(loop[0]);
      const line = thin(loop, 1.08);
      if (line.length < 4) continue;
      d +=
        'M' +
        line
          .slice(0, -1)
          .map(([x, y]) => x + ' ' + y)
          .join(' ') +
        'Z';
    }
    const color = colors[id] === 'lid' ? 'url(#lid-reflection)' : '#' + colors[id];
    if (d) body += '<path fill="' + color + '" stroke="' + color + '" d="' + d + '"/>\n';
  }
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
    W +
    ' ' +
    H +
    '" role="img"><title>' +
    (small ? 'Middle C hammer and shank' : id.replaceAll('-', ' ')) +
    '</title><desc>Stellate Table geometry.' +
    (piano ? ' Grand Piano case by Grab3D, CC0.' : '') +
    '</desc><defs><linearGradient id="lid-reflection" x1="0" y1="0" x2="1" y2="0.9"><stop stop-color="#344052"/><stop offset=".22" stop-color="#172030"/><stop offset=".47" stop-color="#0d1520"/><stop offset=".81" stop-color="#263142"/><stop offset="1" stop-color="#39465a"/></linearGradient></defs><g stroke-width="1.45" stroke-linejoin="round" fill-rule="evenodd">' +
    body +
    '</g></svg>';
  return svg;
}
// Each group uses the same full instrument views as its solo panels.
function group(id) {
  const brass = id === 'brass-section';
  const pieces = brass ? [
    ['alto-sax', 378, 22, 245, 443], ['trumpet', 15, 18, 372, 208],
    ['trombone', 12, 238, 402, 230],
  ] : [
    ['crash', 405, 8, 238, 295], ['closed-hat', 5, 54, 202, 292],
    ['floor-tom', 385, 215, 229, 238], ['kick', 146, 155, 334, 333],
    ['snare', 28, 237, 228, 215],
  ];
  const layers = pieces.map(([thing, x, y, w, h]) => {
    const svg = (brass ? render(thing, approved[thing].thing, 985) : render(id, thing)).replace(/<defs>.*?<\/defs>/, '');
    return svg.replace('<svg ', `<svg x="${x}" y="${y}" width="${w}" height="${h}" `);
  });
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 650 500" role="img">' +
    (brass ? '<title>Brass section</title>' : '<title>GM drums</title>') + layers.join('\n') + '</svg>';
}

const check = process.argv.includes('--check');
for (const [id, settings] of Object.entries({ ...approved, hammer: approved['concert-grand'] })) {
  const only = process.argv.slice(2).filter(arg => !arg.startsWith('--'));
  if (only.length && !only.includes(id)) continue;
  const file = new URL('../ui/art/instruments/' + id + '.svg', import.meta.url);
  const svg = ['gm-kit','brass-section'].includes(id) ? group(id) : render(id, settings.thing);
  if (Buffer.byteLength(svg) >= 200000) throw Error('Instrument art exceeds 200 KB: ' + id);
  if (check) {
    if (readFileSync(file, 'utf8') !== svg) throw Error('Out of date: ' + id);
  } else writeFileSync(file, svg);
}
