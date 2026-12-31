// SPDX-License-Identifier: MIT
// One index per bundle. Each byte-identical resource has one compressed
// extent, even if different products call it by different names.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {deflateSync} from 'node:zlib';

/** @param {string} out @param {string[]} ids */
export function splitPages(out, ids) {
  /** @type {Map<string,{data:Buffer,size:number}>} */
  const blobs = new Map();
  const entries = ids.map(id => {
    const dir = path.join(out, id), page = path.join(dir, 'page');
    const about = JSON.parse(fs.readFileSync(path.join(dir,'plugin.json'),'utf8'));
    /** @type {Map<string,string>} */
    const files = new Map();
    /** @param {string} name @param {string} file */
    function add(name, file) {
      const bytes = fs.readFileSync(file);
      const key = createHash('sha256').update(bytes).digest('hex');
      if (!blobs.has(key)) blobs.set(key, {data:deflateSync(bytes, {level:9}), size:bytes.length});
      files.set(name, key);
    }
    add('plugin.json', path.join(dir, about.kind === 'effect' ? 'host' : '', 'plugin.json'));
    add('index.json', path.join(dir,'index.json'));
    add('bank.txt', path.join(dir, 'bank.txt'));
    for (const name of fs.readdirSync(page).sort()) add(name,path.join(page,name));
    return {id, files};
  });
  /** @param {string} folder @param {typeof entries} products */
  function pack(folder, products) {
    /** @type {Record<string,number[]>} */
    const index = {}, offsets = new Map(), chunks = [];
    let pos = 0;
    for (const {id, files} of products) for (const [name,key] of files) {
      if (!offsets.has(key)) {
        const blob = blobs.get(key);
        if (!blob) throw Error(key);
        const {data,size} = blob;
        offsets.set(key,[pos,data.length,size]);
        chunks.push(data);
        pos += data.length;
      }
      index[id+'/'+name] = offsets.get(key);
    }
    const dest = path.join(out,folder,'Stellate.data');
    fs.mkdirSync(path.dirname(dest),{recursive:true});
    const data = Buffer.concat([Buffer.from(JSON.stringify({ids:products.map(p=>p.id),index})+'\n'),...chunks]);
    if (!fs.existsSync(dest) || !fs.readFileSync(dest).equals(data)) fs.writeFileSync(dest,data);
  }
  pack('suite',entries);
}

/** @param {string} type @param {number|undefined} slot */
export function gridAddress(type,slot) {
  return slot!=null && (slot<6 || slot===8 || (type==='LOOPLAB' && slot<52) || (type==='DELAYLAB' && slot>=213 && slot<229) || (type==='FUZZLAB' && slot===157));
}
