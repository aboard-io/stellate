// STELLATE 88: the app icons (the home screen, the web app's manifest, the iOS app) from their vector source.
//   node tools/make_app_icons.mjs           write ui/icons/*.png and src/ios/AppIcon-1024.png
//   node tools/make_app_icons.mjs --check   fail if those files are not what the source makes
// The drawing is tools/icons/app.mjs (the badge and the 88 of the start-up screen's logotype), on the icon pen. Its
// colours are the first machine's. Each size is the grid scaled by the
// largest whole number that fits and centred on the desk colour, so every pixel stays square. No alpha: iOS refuses
// an app icon with transparency. PNGs are written here with zlib, no dependencies.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { ROOT } from './make_icon_svgs.mjs';
import { draw, GRID } from './icons/app.mjs';

// the badge's colours: the desk behind it, its shadow, and the eight tracks'
const rgb = c => [...c].map(x => parseInt(x + x, 16));
const BG = rgb('223'), SHADOW = rgb('000'), TRACK = ['f63', 'fb2', '9d4', '3cb', '5af', '87f', 'c6e', 'f7b'].map(rgb);
const colourOf = ch => ch === '.' ? BG : ch === 's' ? SHADOW : TRACK[+ch];

// [file, size, variant]
const OUT = [
  ['ui/icons/icon-192.png', 192, 'any'], ['ui/icons/icon-512.png', 512, 'any'],
  ['ui/icons/maskable-192.png', 192, 'maskable'], ['ui/icons/maskable-512.png', 512, 'maskable'],
  ['ui/icons/apple-touch-icon.png', 180, 'any'], ['ui/icons/icon-152.png', 152, 'any'], ['ui/icons/icon-167.png', 167, 'any'],
  ['ui/icons/favicon-32.png', 32, 'maskable'], ['ui/icons/favicon-16.png', 16, 'maskable'],
  ['src/ios/AppIcon-1024.png', 1024, 'any'],
];

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; ++k) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = b => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const len = Buffer.alloc(4), td = Buffer.concat([Buffer.from(type), data]), cr = Buffer.alloc(4); len.writeUInt32BE(data.length); cr.writeUInt32BE(crc(td)); return Buffer.concat([len, td, cr]); };
function png(w, h, px) { // px(x, y) -> [r, g, b]
  const raw = Buffer.alloc(h * (1 + 3 * w));
  for (let y = 0; y < h; ++y) { const o = y * (1 + 3 * w); raw[o] = 0; for (let x = 0; x < w; ++x) { const [r, g, b] = px(x, y); raw[o + 1 + 3 * x] = r; raw[o + 2 + 3 * x] = g; raw[o + 3 + 3 * x] = b; } }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

export function render(size, variant) {
  const rows = draw(variant), n = GRID[variant];
  // the largest whole scale; below one pixel a cell (the 16 and 32 favicons) the grid is sampled instead
  const k = Math.floor(size / n);
  if (k >= 1) { const off = Math.floor((size - n * k) / 2); return png(size, size, (x, y) => { const gx = Math.floor((x - off) / k), gy = Math.floor((y - off) / k); return gx >= 0 && gy >= 0 && gx < n && gy < n ? colourOf(rows[gy][gx]) : BG; }); }
  return png(size, size, (x, y) => colourOf(rows[Math.floor((y + 0.5) * n / size)][Math.floor((x + 0.5) * n / size)]));
}

const check = process.argv.includes('--check');
let bad = 0;
for (const [file, size, variant] of OUT) {
  const p = path.join(ROOT, file), bytes = render(size, variant);
  if (check) { if (!fs.existsSync(p) || !fs.readFileSync(p).equals(bytes)) { console.log('stale: ' + file); bad++; } continue; }
  fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, bytes); console.log(file, size + 'x' + size, variant);
}
if (check) { console.log(bad ? bad + ' stale (node tools/make_app_icons.mjs)' : 'app icons up to date'); process.exit(bad ? 1 : 0); }
