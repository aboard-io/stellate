// Remove obsolete loose pages when rebuilding a round-two app in place.
import fs from 'node:fs';
import path from 'node:path';
const dir = process.argv[2];
if (!dir || path.basename(dir) !== 'Resources' || !fs.existsSync(path.join(dir,'en.lproj/Stellate.data')))
  throw Error('Expected a packed resource directory');
for (const f of fs.readdirSync(dir)) {
  if (/\.(webp|js|css|html)$/.test(f) || ['bank.txt','plugin.json','Stellate.data'].includes(f))
    fs.unlinkSync(path.join(dir,f));
}
