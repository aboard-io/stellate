// SPDX-License-Identifier: MIT
// Only exact matches across products go in the shared library. Keep the
// browser preview complete. Native pages get the same files through s88:.
import fs from 'node:fs';
import path from 'node:path';
import { deflateSync } from 'node:zlib';
export function splitPages(out, ids) {
  const occurrences = new Map();
  for (const id of ids) {
    const dir = path.join(out, id, 'page');
    for (const name of fs.readdirSync(dir)) {
      const bytes = fs.readFileSync(path.join(dir, name));
      const previous = occurrences.get(name);
      if (previous) previous.shared = previous.shared !== false && bytes.equals(previous.bytes);
      else occurrences.set(name, { bytes });
    }
  }
  const shared = [...occurrences].filter(([, v]) => v.shared);
  const write = (f, bytes) => {
    if (!fs.existsSync(f) || !fs.readFileSync(f).equals(Buffer.from(bytes))) fs.writeFileSync(f, bytes);
  };
  for (const id of ids) {
    const dir = path.join(out, id, 'native');
    fs.mkdirSync(dir, {recursive: true});
    const local = new Set();
    for (const name of fs.readdirSync(path.join(out, id, 'page'))) {
      if (occurrences.get(name).shared) continue;
      local.add(name);
      write(path.join(dir, name), fs.readFileSync(path.join(out, id, 'page', name)));
    }
    for (const name of fs.readdirSync(dir)) if (!local.has(name)) fs.unlinkSync(path.join(dir, name));
  }
  const rows = shared.map(([name, {bytes}]) => {
    const data = deflateSync(bytes, {level: 9});
    const literal = data.toString('hex').replace(/../g, x => '\\x' + x);
    return '    {' + JSON.stringify(name) + ', "' + literal + '", ' + data.length + ', ' + bytes.length + '},';
  });
  write(path.join(out, 'Assets.cpp'), `#include <cstring>
#include <zlib.h>
extern "C" unsigned s88_asset(const char *name, unsigned char *destination, unsigned capacity) {
  static const struct { const char *name, *data; unsigned compressed, size; } assets[] = {
${rows.join('\n')}
    {nullptr, nullptr, 0, 0}
  };
  for (auto &a : assets) {
    if (!a.name || strcmp(a.name, name)) continue;
    if (!destination) return a.size;
    uLongf n = capacity;
    return uncompress(destination, &n, (const Bytef *)a.data, a.compressed) == Z_OK ? n : 0;
  }
  return 0;
}
`);
}
