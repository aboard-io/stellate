// The pictures of the installer and of the disk image it comes in, made from the plug-ins' own faces and icons.
//   node plugins/icons.mjs BANK --faces FACES        the faces first
//   node plugins/installer/art.mjs FACES             into plugins/installer/art
// They are kept in the repository, so that packing needs no browser. Run again when a face or an icon has changed.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'art'), faces = process.argv[2]; if (!faces) { console.error('node plugins/installer/art.mjs FACES'); process.exit(2); }
const all = JSON.parse(fs.readFileSync(path.join(HERE, '../catalog.json'), 'utf8')).plugins, uri = f => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');
const icon = id => uri(path.join(HERE, '../icons', id + '.png'));
// a piece of a face: x, y and width in that page's own pixels, filling its tile
const piece = ([id, x, y, w], area) => { const e = all.find(p => p.id === id); return `<i style="grid-area:${area}"><img src="${uri(path.join(faces, id + '.png'))}" style="width:${e.size[0] / w * 100}%;--x:${-x / e.size[0] * 100}%;--y:${-y / e.size[1] * 100}%"></i>`; };
const mosaic = (tiles, cols, rows, css) => `<style>*{margin:0;box-sizing:border-box}body{background:transparent;font-family:"Avenir Next",Avenir,sans-serif}.m{display:grid;gap:4px;grid-template-columns:repeat(${cols},1fr);grid-template-rows:repeat(${rows},1fr);${css}}.m i{position:relative;overflow:hidden;border-radius:5px;background:#fff}.m img{position:absolute;left:0;top:0;transform:translate(var(--x),var(--y))}</style><div class="m">${tiles.map(([p, a]) => piece(p, a)).join('')}</div>`;
const WELCOME = [[['orrery', 480, 108, 224], '1/1/3/3'], [['walnut', 22, 100, 330], '1/3/2/5'], [['stellate-guitar', 440, 106, 330], '1/5/2/7'], [['west-distributor', 420, 230, 440], '2/3/3/5'], [['worn-tape', 78, 84, 232], '2/5/3/6'], [['quintet', 905, 128, 150], '2/6/3/7']];
const DISK = [[['walnut', 22, 100, 330], '1/1/2/3'], [['stellate-piano', 300, 60, 400], '1/3/2/5'], [['orrery', 480, 108, 224], '1/5/3/7'], [['stellate-guitar', 440, 106, 330], '1/7/2/9'], [['boom-machine', 90, 112, 330], '1/9/2/11'], [['worn-tape', 78, 84, 232], '2/1/3/2'], [['quintet', 905, 128, 150], '2/2/3/3'], [['west-distributor', 420, 230, 440], '2/3/3/5'], [['bucket', 26, 80, 330], '2/7/3/9'], [['hundred', 60, 100, 170], '2/9/3/10'], [['drone-lab', 300, 260, 210], '2/10/3/11']];

const browser = await chromium.launch(); fs.mkdirSync(OUT, { recursive: true });
async function draw(name, w, h, html, scale = 2) { const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scale }); await page.setContent(html); await page.waitForTimeout(400); await page.screenshot({ path: path.join(OUT, name + '.png'), omitBackground: true }); await page.close(); console.log(name); }

await draw('welcome', 420, 168, mosaic(WELCOME, 6, 2, 'width:420px;height:168px'));
// behind the installer's own list of steps, at the foot of the left column: every plug-in there is. The rest is left clear.
for (const dark of [false, true]) await draw('steps-' + (dark ? 'dark' : 'light'), 170, 206, `<style>*{margin:0}body{width:170px;height:206px;background:transparent}div{position:absolute;left:12px;bottom:12px;display:grid;grid-template-columns:repeat(4,34px);gap:3px 4px;${dark ? 'filter:brightness(.92)' : ''}}img{width:34px;height:34px;display:block}</style><div>${all.map(p => `<img src="${icon(p.id)}">`).join('')}</div>`);
// the disk's window: 680 by 440, its two files side by side under the faces (tools/package_mac_vsts.mjs puts them there)
for (const s of [1, 2]) await draw(s === 1 ? 'disk' : 'disk@2x', 680, 440, `<body style="background:#eceeee">${mosaic(DISK, 10, 2, 'width:680px;height:196px;padding:8px 8px 0')}<div style="position:absolute;left:0;right:0;top:206px;text-align:center;color:#1c1e21"><b style="font:800 23px/1.1 'Avenir Next'">Stellate plug-ins</b><p style="font:500 13px/1.4 'Avenir Next';color:#565d61">${all.length} instruments and effects for your music program</p></div>`, s);
await draw('top', 680, 196, mosaic(DISK, 10, 2, 'width:680px;height:196px')); // the download page's
// the package's own picture: four of them on one plate
await draw('package', 512, 512, `<style>*{margin:0}body{background:transparent}div{position:absolute;left:50px;top:46px;width:412px;height:412px;border-radius:92px;background:linear-gradient(#fdfdfc,#d5d9d9);box-shadow:0 6px 10px rgba(0,0,0,.32),0 0 2px rgba(0,0,0,.5),inset 0 2px 0 #fff;display:grid;grid-template-columns:repeat(2,172px);place-content:center;gap:0}img{width:172px;display:block}</style><div>${['orrery', 'stellate-guitar', 'west-distributor', 'boom-machine'].map(i => `<img src="${icon(i)}">`).join('')}</div>`, 1);
await browser.close();
