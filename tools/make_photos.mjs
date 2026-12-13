// PHOTO DISK 1 (docs/STELLATE88.md 43.37): stock photos for the STELLATE 88, every one public domain or CC0, made into
// PAINT pictures here by PAINT's own photo maths (ui/os/app/paint-photo.js, the code IMPORT A PHOTO runs): cut to the
// picture's 320 x 200 (FILL, with the photo's ZOOM, ACROSS and DOWN), a palette of its own by median cut, the colours
// chosen with a dither; then its colours moved to entries 192 up, the rest PAINT's palette as a new picture has it. Each is written as a PNG of 8-bit
// indexes whose 256-entry palette is the picture's (ui/photos/<id>.png), and ui/photos/index.json lists them with
// where each came from (its page, kept, not shown: 1988 had no URLs), its author and licence, and a note.
// tools/photos.json is the list: { id, name, cat, title, author, year, licence, page, url, note } and, if a photo
// wants them, zoom, x, y (the window), bright, contrast, colours, dither. ffmpeg decodes each download.
//   node tools/make_photos.mjs [--from dir] [id ...]   (dir: the downloads already made, <id>.jpg; else fetched once
//                                                         into the cache, $S88_PHOTO_CACHE or the system's temp)
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { deflateSync, crc32 } from 'node:zlib';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = join(root, 'ui', 'photos');
const PH = createRequire(import.meta.url)(join(root, 'ui', 'os', 'app', 'paint-photo.js'));
const W = 320, H = 200, LONG = 1280, TOP = 192;
// the settings every photo is made with, unless it says otherwise: 64 colours of its own, the 4 x 4 dither
const DEF = { fit: 0, zoom: 100, x: 0, y: 0, bright: 0, contrast: 0, poster: 16, dither: 1, own: 1, colours: 64 };
// PAINT's palette, as a new picture has it (os/app/paint.js PT.defPal, the same code)
const defPal = () => {
  const HUES = [[15, 0, 0], [15, 5, 0], [15, 9, 0], [15, 13, 0], [12, 15, 0], [5, 15, 0], [0, 15, 4], [0, 15, 11], [0, 12, 15], [0, 6, 15], [3, 0, 15], [9, 0, 15], [15, 0, 15], [15, 0, 8]];
  const p = [0x000, 0xFFF, 0xF00, 0x0F0, 0x00F, 0xFF0, 0x0FF, 0xF0F, 0xF80, 0x8F0, 0x08F, 0xF08, 0x80F, 0x0F8, 0x964, 0x888];
  for (let k = 0; k < 16; ++k) p.push(k * 0x111);
  for (const h of HUES) for (let k = 0; k < 16; ++k) { const g = h.map(v => k < 10 ? Math.round(v * (k + 1) / 10) : Math.round(v + (15 - v) * (k - 9) / 8)); p.push((g[0] << 8) | (g[1] << 4) | g[2]); }
  return p;
};
const args = process.argv.slice(2), fi = args.indexOf('--from'), from = fi >= 0 ? args.splice(fi, 2)[1] : '';
const want = args, cache = process.env.S88_PHOTO_CACHE || join(tmpdir(), 's88-photos');
const list = JSON.parse(readFileSync(join(root, 'tools', 'photos.json'), 'utf8'));
mkdirSync(out, { recursive: true }); mkdirSync(cache, { recursive: true });
// a photo's download: the one given, or the cache's, or fetched (the file's URL alone, a plain client name)
const download = async p => {
  for (const d of [from, cache].filter(Boolean)) for (const ext of ['jpg', 'jpeg', 'png', 'tif']) { const f = join(d, p.id + '.' + ext); if (existsSync(f)) return f; }
  const r = await fetch(p.url, { headers: { 'User-Agent': 's88-asset-fetch/1.0' } }); if (!r.ok) throw new Error(p.id + ': ' + r.status + ' ' + p.url);
  const f = join(cache, p.id + '.jpg'); writeFileSync(f, Buffer.from(await r.arrayBuffer())); return f;
};
// a picture file as RGBA, its longest side LONG at most (as PAINT's import has it)
const decode = f => {
  const probe = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', f], { encoding: 'utf8' }).trim().split('\n')[0].split(',').map(Number);
  const k = Math.min(1, LONG / Math.max(probe[0], probe[1])), w = Math.max(1, Math.round(probe[0] * k)), h = Math.max(1, Math.round(probe[1] * k));
  const data = execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-i', f, '-frames:v', '1', '-vf', `scale=${w}:${h}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 64 << 20 });
  return { w, h, data: new Uint8ClampedArray(data.buffer, data.byteOffset, w * h * 4) };
};
// a PNG of 8-bit indexes, its palette 256 entries (each gun of the 12-bit colour times 17); each row its best filter
const png = (px, pal) => {
  const rows = [];
  for (let y = 0; y < H; ++y) {
    const cur = px.subarray(y * W, (y + 1) * W), up = y ? px.subarray((y - 1) * W, y * W) : new Uint8Array(W);
    const cands = [0, 1, 2].map(f => { const r = new Uint8Array(W + 1); r[0] = f; for (let x = 0; x < W; ++x) r[x + 1] = (cur[x] - (f === 1 ? (x ? cur[x - 1] : 0) : f === 2 ? up[x] : 0)) & 255; return r; });
    const cost = r => { let s = 0; for (let i = 1; i < r.length; ++i) s += r[i] < 128 ? r[i] : 256 - r[i]; return s; };
    rows.push(cands.reduce((a, b) => cost(b) < cost(a) ? b : a));
  }
  const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4, 'ascii'); Buffer.from(d).copy(b, 8); b.writeUInt32BE(crc32(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(W, 0); ih.writeUInt32BE(H, 4); ih[8] = 8; ih[9] = 3;
  const pl = Buffer.alloc(768); pal.forEach((c, i) => { pl[i * 3] = ((c >> 8) & 15) * 17; pl[i * 3 + 1] = ((c >> 4) & 15) * 17; pl[i * 3 + 2] = (c & 15) * 17; });
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('PLTE', pl), chunk('IDAT', deflateSync(Buffer.concat(rows), { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
};
let total = 0;
for (const p of list) {
  if (want.length && !want.includes(p.id)) continue;
  const src = decode(await download(p)), o = Object.assign({}, DEF, ...['fit', 'zoom', 'x', 'y', 'bright', 'contrast', 'colours', 'dither', 'poster'].filter(k => p[k] != null).map(k => ({ [k]: p[k] })));
  const made = PH.make(src, W, H, defPal(), o), f = join(out, p.id + '.png');
  // its colours moved from entries 1 up to 192 up: PAINT's first 191 (every icon's of the clip art disk) stay, so an
  // icon stamped on it or a sprite over it keeps its colours
  if (made.n > 256 - TOP) throw new Error(p.id + ': ' + made.n + ' colours, more than ' + (256 - TOP));
  const pal = defPal(); for (let k = 0; k < made.n; ++k) pal[TOP + k] = made.pal[1 + k];
  const m = { px: made.px.map(v => v ? TOP + v - 1 : 0), pal, n: made.n };
  writeFileSync(f, png(m.px, m.pal)); total += statSync(f).size;
  console.log(p.id.padEnd(24), src.w + 'x' + src.h, m.n + ' colours', Math.round(statSync(f).size / 1024) + ' KB');
}
const index = list.map(p => ({ id: p.id, name: String(p.name).toUpperCase().slice(0, 20), cat: String(p.cat).toUpperCase(), file: p.id + '.png', title: p.title, author: p.author, year: p.year || '', licence: p.licence, rights: p.rights || p.licence, page: p.page, url: p.url, note: p.note }));
writeFileSync(join(out, 'index.json'), JSON.stringify(index, null, 1) + '\n');
console.log(index.length + ' photos in ui/photos/index.json' + (total ? ', ' + Math.round(total / 1024) + ' KB made now' : ''));
