// The land and the lakes of ui/lib/atlas/src/earth, from Natural Earth (public domain; naturalearthdata.com), as GeoJSON:
//   node tools/atlas/earth.mjs <folder with ne_110m_land.json, ne_110m_lakes.json, ne_50m_land.json, ne_50m_lakes.json>. MIT
import fs from 'node:fs'; import path from 'node:path';
import { packed } from '../../ui/lib/atlas/src/earth/land.js';

/** @typedef {{ type: 'Polygon', coordinates: number[][][] } | { type: 'MultiPolygon', coordinates: number[][][][] }} Ground */
const from = process.argv[2] ?? '', to = new URL('../../ui/lib/atlas/src/earth/', import.meta.url);
/** @type {Array<[string, string, number]>} */
const scales = [['coarse', '110m', 50], ['fine', '50m', 200]];
for (const [name, scale, fine] of scales) {
  const rings = (/** @type {string} */ kind) => {
    /** @type {{ features: Array<{ geometry: Ground }> }} */
    const geo = JSON.parse(fs.readFileSync(path.join(from, `ne_${scale}_${kind}.json`), 'utf8'));
    return geo.features.flatMap(f => f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates);
  };
  const land = packed(rings('land'), fine), lakes = packed(rings('lakes'), fine);
  fs.writeFileSync(new URL(`${name}.js`, to), `// Natural Earth, 1:${scale.replace('m', '')} million (public domain). Made by tools/atlas/earth.mjs\nexport default ${JSON.stringify({ fine, land, lakes })};\n`);
  console.log(name, land.length + lakes.length, 'letters');
}
