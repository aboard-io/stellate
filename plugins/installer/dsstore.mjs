// A disk image's window, written down as Finder would (.DS_Store): its size, its picture, and where each file stands. Finder itself
// is not asked, so nothing opens on the screen and it works on a machine with nobody signed in.
//   dsStore({ size: [w, h], icon: 112, text: 13, at: { 'file name': [x, y] }, alias, bookmark })  gives the file's bytes
// The format: a "buddy" heap of blocks that holds one B-tree of records (file name, four letter key, type, value), sorted by name.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
/** @typedef {string | number | boolean | Buffer | {[key:string]:Plist}} Plist */
const u32 = (/** @type {number} */ n) => { const b = Buffer.alloc(4); b.writeUInt32BE(n >>> 0); return b; }, u16 = (/** @type {number} */ n) => { const b = Buffer.alloc(2); b.writeUInt16BE(n); return b; }, utf16 = (/** @type {string} */ s) => Buffer.from(s, 'utf16le').swap16();
const plist = (/** @type {Plist} */ o) => execFileSync('plutil', ['-convert', 'binary1', '-o', '-', '-'], { input: xml(o) });
const xml = (/** @type {Plist} */ o) => '<?xml version="1.0" encoding="UTF-8"?><plist version="1.0">' + value(o) + '</plist>';
/** @type {(v:Plist)=>string} */
const value = v => Buffer.isBuffer(v) ? `<data>${v.toString('base64')}</data>` : typeof v === 'boolean' ? `<${v}/>` : typeof v === 'number' ? `<real>${v}</real>` : typeof v === 'object' && typeof v.int === 'number' ? `<integer>${v.int}</integer>` : typeof v === 'string' ? `<string>${v}</string>` : '<dict>' + Object.entries(v).map(([k, x]) => `<key>${k}</key>${value(x)}`).join('') + '</dict>';

/** @param {{size:[number,number],icon:number,text:number,at:Record<string,[number,number]>,alias:Buffer,bookmark:Buffer}} options */
export function dsStore({ size, icon, text, at, alias, bookmark }) {
  const blob = (/** @type {Buffer} */ b) => Buffer.concat([Buffer.from('blob'), u32(b.length), b]);
  /** @type {[string,string,Buffer][]} */
  const recs = [];
  /** @param {string} name @param {string} key @param {Buffer} data */
const add = (name, key, data) => recs.push([name, key, Buffer.concat([u32(name.length), utf16(name), Buffer.from(key), data])]);
  add('.', 'bwsp', blob(plist({ ShowStatusBar: false, ShowSidebar: false, ShowTabView: false, ShowToolbar: false, ShowPathbar: false, ContainerShowSidebar: false, WindowBounds: `{{240, 160}, {${size[0]}, ${size[1] + 28}}}` })));
  add('.', 'icvp', blob(plist({ viewOptionsVersion: { int: 1 }, backgroundType: { int: 2 }, backgroundImageAlias: alias, backgroundColorRed: 1, backgroundColorGreen: 1, backgroundColorBlue: 1, gridOffsetX: 0, gridOffsetY: 0, gridSpacing: 100, arrangeBy: 'none', showIconPreview: true, showItemInfo: false, labelOnBottom: true, textSize: text, iconSize: icon, scrollPositionX: 0, scrollPositionY: 0 })));
  add('.', 'pBBk', blob(bookmark));
  add('.', 'vSrn', Buffer.concat([Buffer.from('long'), u32(1)]));
  for (const [name, [x, y]] of Object.entries(at)) add(name, 'Iloc', blob(Buffer.concat([u32(x), u32(y), Buffer.from('ffffffffffff0000', 'hex')])));
  recs.sort((a, b) => { const x = a[0].toLowerCase(), y = b[0].toLowerCase(); return x < y ? -1 : x > y ? 1 : a[1] < b[1] ? -1 : 1; });
  const leaf = Buffer.concat([u32(0), u32(recs.length), ...recs.map(r => r[2])]);
  // the heap: block 0 is its own index, 1 the tree's head, 2 the one leaf. A block's size is a power of two and it stands at a multiple of it
  const bits = (/** @type {number} */ n) => Math.max(5, Math.ceil(Math.log2(n))), leafBits = Math.max(12, bits(leaf.length)), root = 2048, head = 32, at2 = 1 << leafBits;
  const top = leafBits + 1, free = Array.from({ length: 32 }, () => /** @type {number[]} */ ([]));
  // what no block uses, in pieces: 0..32 is the file's own head, 32..64 the tree's head, 2048..4096 the index, the leaf a whole block of its own
  for (let b = 6; b < leafBits; ++b) if (b !== 11) free[b]?.push(1 << b);
  for (let b = top; b < 31; ++b) free[b]?.push(2 ** b);
  const index = Buffer.concat([u32(3), u32(0), u32(root | 11), u32(head | 5), u32(at2 | leafBits), Buffer.alloc((256 - 3) * 4), u32(1), Buffer.from([4]), Buffer.from('DSDB'), u32(1), ...free.map(f => Buffer.concat([u32(f.length), ...f.map(u32)]))]);
  const out = Buffer.alloc(4 + at2 * 2); // (every place in the file is counted from its fifth byte)
  Buffer.concat([u32(1), Buffer.from('Bud1'), u32(root), u32(2048), u32(root), Buffer.from('00000010', 'hex'), u32(0x87), u32(0x200b), u32(0)]).copy(out, 0);
  Buffer.concat([u32(2), u32(0), u32(recs.length), u32(1), u32(4096)]).copy(out, 4 + head); index.copy(out, 4 + root); leaf.copy(out, 4 + at2);
  return out;
}

/** The old kind of pointer to a file, which Finder still reads for a window's picture. file: its path on the mounted disk */
/** @param {string} file @param {string} mount @param {string} volume */
export function aliasTo(file, mount, volume) {
  const st = fs.statSync(file), dir = file.slice(0, file.lastIndexOf('/')), folder = dir.slice(dir.lastIndexOf('/') + 1), name = file.slice(file.lastIndexOf('/') + 1), rel = file.slice(mount.length), id = fs.statSync(dir).ino;
  const mac = (/** @type {number} */ ms) => (Math.floor(ms / 1000) + 2082844800) >>> 0, pas = (/** @type {string} */ s, /** @type {number} */ n) => { const b = Buffer.alloc(n), t = Buffer.from(s).subarray(0, n - 1); b[0] = t.length; t.copy(b, 1); return b; }, made = mac(st.birthtimeMs), vol = mac(fs.statSync(mount).birthtimeMs);
  const tag = (/** @type {number} */ t, /** @type {Buffer} */ b) => Buffer.concat([u16(t), u16(b.length), b, Buffer.alloc(b.length & 1)]), long = (/** @type {string} */ s) => Buffer.concat([u16(s.length), utf16(s)]), hi = (/** @type {number} */ s) => { const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(s) * 65536n); return b; };
  const body = Buffer.concat([u16(0), pas(volume, 28), u32(vol), Buffer.from('H+'), u16(5), u32(id), pas(name, 64), u32(st.ino), u32(made), Buffer.alloc(8), Buffer.from('ffffffff', 'hex'), u32(0), Buffer.alloc(2), Buffer.alloc(10),
    tag(0, Buffer.from(folder)), tag(1, u32(id)), tag(2, Buffer.from(volume + rel.replaceAll('/', ':'))), tag(14, long(name)), tag(15, long(volume)), tag(16, hi(vol)), tag(17, hi(made)), tag(18, Buffer.from(rel)), tag(19, Buffer.from(mount)), Buffer.from('ffff0000', 'hex')]);
  return Buffer.concat([Buffer.alloc(4), u16(body.length + 8), u16(2), body]);
}
/** the new kind of pointer, which only the system can write */
export const bookmarkTo = (/** @type {string} */ file) => Buffer.from(execFileSync('osascript', ['-l', 'JavaScript', '-e', 'ObjC.import("Foundation"); function run(a) { return ObjC.unwrap($.NSURL.fileURLWithPath(a[0]).bookmarkDataWithOptionsIncludingResourceValuesForKeysRelativeToURLError(0, $(), $(), null).base64EncodedStringWithOptions(0)); }', file], { encoding: 'utf8' }).trim(), 'base64');
/** gives a file or a folder its own picture in Finder */
/** @param {string} file @param {string} png */
export const setIcon = (file, png) => execFileSync('osascript', ['-l', 'JavaScript', '-e', 'ObjC.import("AppKit"); function run(a) { return $.NSWorkspace.sharedWorkspace.setIconForFileOptions($.NSImage.alloc.initWithContentsOfFile(a[1]), a[0], 0); }', file, png]);
