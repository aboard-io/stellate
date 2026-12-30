// The catalog supplies 1024 px PNGs. Keep that image as the 512 pt Retina
// representation in an icon file, without re-encoding the artwork.
import fs from 'node:fs';
const [, , source, out] = process.argv;
if (!source || !out) throw Error('Expected source and output paths');
const png = fs.readFileSync(source);
if (png.toString('ascii', 1, 4) !== 'PNG' || png.readUInt32BE(16) !== 1024 || png.readUInt32BE(20) !== 1024)
  throw new Error(source + ' must be a 1024 px square PNG');
const header = Buffer.alloc(16);
header.write('icns');
header.writeUInt32BE(png.length + 16, 4);
header.write('ic10', 8);
header.writeUInt32BE(png.length + 8, 12);
fs.writeFileSync(out, Buffer.concat([header, png]));
