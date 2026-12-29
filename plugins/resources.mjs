// CMake copies new resources on incremental builds, but leaves the old
// page behind when a module moves into the shared library.
import fs from 'node:fs';
import path from 'node:path';
const [data, dir] = process.argv.slice(2);
const local = new Set(fs.readdirSync(path.join(data, 'native')));
for (const f of fs.readdirSync(dir)) {
  if (/\.(webp|js|css|html)$/.test(f) && !local.has(f)) fs.unlinkSync(path.join(dir, f));
}
