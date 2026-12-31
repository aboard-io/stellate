// Keep the homepage media outside the app's offline inventory and native bundles.
import {render,stage} from '../site-plugins.mjs';
import {copyApps} from './apps.mjs';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {build as web} from './web.mjs';

/** @param {{root:string,out:string,plugins?:string}} at */
export function build({root,out,plugins}) {
  for (const tool of ['site-racks','site-find','site-languages']) {
    execFileSync(process.execPath,[path.join(root,'tools',tool+'.mjs'),'--check'],{cwd:root,stdio:'inherit'});
  }
  fs.mkdirSync(path.dirname(out),{recursive:true});
  const next = fs.mkdtempSync(out+'.new-');
  try {
    fs.cpSync(path.join(root,'site'),next,{recursive:true});
    if (plugins) {
      const index = path.join(next,'index.html');
      fs.writeFileSync(index,render(fs.readFileSync(index,'utf8'),stage(plugins,next)));
    }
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
