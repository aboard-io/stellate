// Keep the homepage media outside the app's offline inventory and native bundles.
import {copyApps} from './apps.mjs';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {build as web} from './web.mjs';

/** @param {{root:string,out:string}} at */
export function build({root,out}) {
  for (const tool of ['site-racks','site-find','site-languages']) {
    execFileSync(process.execPath,[path.join(root,'tools',tool+'.mjs'),'--check'],{cwd:root,stdio:'inherit'});
  }
  fs.mkdirSync(path.dirname(out),{recursive:true});
  const next = fs.mkdtempSync(out+'.new-');
  try {
    fs.cpSync(path.join(root,'site'),next,{recursive:true});
    copyApps(root,next);
    const hash = createHash('sha256');
    for (const file of fs.readdirSync(next,{recursive:true}).sort()) {
      const name = path.join(next,file);
      if (fs.statSync(name).isFile()) hash.update(file).update(fs.readFileSync(name));
    }
    const studio = web({root,out:path.join(next,'daw'),was:path.join(out,'daw')});
    fs.rmSync(out,{recursive:true,force:true});
    fs.renameSync(next,out);
    return {version:hash.update(studio.version).digest('hex').slice(0,16)};
  } finally {
    fs.rmSync(next,{recursive:true,force:true});
  }
}
