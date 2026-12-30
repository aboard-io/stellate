// Catalog artwork for the installer, disk image and download page.
// node plugins/installer/art.mjs (requires rsvg-convert)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const here = import.meta.dirname;
/** @type {{plugins:PluginEntry[]}} */
const { plugins } = JSON.parse(fs.readFileSync(path.join(here, '../catalog.json'), 'utf8'));
const pictures = plugins.map(({id}) => fs.readFileSync(path.join(here, '../icons', id + '.png')).toString('base64'));
/** @param {number} cols @param {number} size @param {number} x @param {number} y */
function grid(cols, size, x, y) {
  return pictures.map((data, i) =>
    `<image x="${x + i % cols * size}" y="${y + Math.floor(i / cols) * size}" width="${size}" height="${size}"
            xlink:href="data:image/png;base64,${data}"/>`).join('\n');
}
/** @param {string} file @param {number} w @param {number} h @param {string} body */
function draw(file, w, h, body, scale = 2) {
  const input = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
      width="${w*scale}" height="${h*scale}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
  execFileSync('rsvg-convert', ['-o', path.join(here, 'art', file + '.png')], {input});
}
const strip = grid(9, 62, 61, 5);
draw('welcome', 420, 168, grid(9, 46, 3, 15));
draw('top', 680, 196, strip);
for (const tone of ['light', 'dark']) draw('steps-' + tone, 170, 206, grid(5, 30, 10, 13));
for (const scale of [1, 2]) draw(scale === 1 ? 'disk' : 'disk@2x', 680, 440,
  `<rect width="680" height="440" fill="#eceeee"/>${strip}
   <g text-anchor="middle" font-family="sans-serif" fill="#1c1e21">
     <text x="340" y="212" font-size="23" font-weight="bold">Stellate plug-ins</text>
     <text x="340" y="236" font-size="14">${plugins.length} plug-ins for your music program</text>
   </g>`, scale);
