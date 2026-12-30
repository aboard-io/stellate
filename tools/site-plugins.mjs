// Server-render the same catalog for the source page and the release copy.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {FluentBundle,FluentResource} from '@fluent/bundle';
import {catalog,minimum} from '../plugins/installer/catalog.mjs';

const read = (/** @type {string} */ name)=>fs.readFileSync(new URL(name,import.meta.url),'utf8');
const en = new FluentBundle('en',{useIsolating:false});
const errors = en.addResource(new FluentResource(read('site-locales/en.ftl')));
if (errors.length) throw errors[0];
/** @param {string} key @param {Record<string,string|number>} [args] */
export function copy(key,args) {
  const pattern = en.getMessage('web-plugin-'+key)?.value;
  if (!pattern) throw Error('Missing plug-in copy for '+key);
  return en.formatPattern(pattern,args);
}
/** @type {Record<string,number>} */
const counts = JSON.parse(read('../plugins/installer/presets.json'));
export const plugins = catalog.plugins.map(({id,name,category})=>{
  const count = counts[id];
  if (!count || !Number.isInteger(count)) throw Error('Refresh plug-in presets for '+id);
  return {id,name,count,about:copy(id),group:category,image:'media/plugins/'+id+'.webp'};
});

/** @typedef {{bytes:number,sha256:string}} Asset */
/** @typedef {{version:string,date:string,minimum:string,notarized:boolean,bundlePrefix:string,
 * plugins:{id:string,name:string,presetCount:number,formats:Record<string,{bundle:string,folder:string,bytes:number}>}[],files:Record<string,Asset>}} Manifest */
/** @param {string} folder @param {string} out */
export function stage(folder,out) {
  /** @type {Manifest} */
  const m = JSON.parse(fs.readFileSync(path.join(folder,'manifest.json'),'utf8'));
  if (m.version!==catalog.version || !/^\d+\.\d+\.\d+$/.test(m.version) ||
      m.bundlePrefix!==catalog.bundlePrefix || m.minimum!==minimum || typeof m.notarized!=='boolean' ||
      !/^\d{4}-\d\d-\d\d$/.test(m.date) || new Date(m.date).toISOString().slice(0,10)!==m.date ||
      m.plugins.length!==plugins.length || plugins.some(({id,name,count},i)=>{
        const p=m.plugins[i];
        return !p || p.id!==id || p.name!==name || p.presetCount!==count ||
          !['clap','au','vst3'].every(f=>p.formats[f]?.bytes);
      })) throw Error('Installer manifest does not match the plug-in catalog');
  const base = 'downloads/Stellate-plugins-'+m.version;
  fs.mkdirSync(path.join(out,'downloads'),{recursive:true});
  /** @param {string} file @param {string} suffix */
  function put(file,suffix) {
    const meta = m.files[file], src = path.join(folder,file), dest = path.join(out,base+suffix);
    if (!meta || !fs.lstatSync(src).isFile() || !meta.bytes || fs.statSync(src).size!==meta.bytes)
      throw Error('Missing or incomplete '+file);
    fs.copyFileSync(src,dest);
    if (createHash('sha256').update(fs.readFileSync(dest)).digest('hex')!==meta.sha256)
      throw Error('Checksum mismatch for '+file);
    return meta;
  }
  const disk = put('Stellate plug-ins.dmg','.dmg');
  put('Stellate plug-ins source.zip','-source.zip');
  put('installer/Licenses.txt','-licenses.txt');
  fs.writeFileSync(path.join(out,base+'.dmg.sha256'),disk.sha256+'  '+path.basename(base)+'.dmg\n');
  return {base,bytes:disk.bytes,date:m.date,version:m.version,notarized:m.notarized};
}

const esc = (/** @type {string} */ s)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
/** @param {string} key @param {Record<string,string|number>} [args] */
function message(key,args) {
  const data = args ? ' data-args="'+esc(JSON.stringify(args))+'"' : '';
  return `<span data-plugin-text="${key}"${data}>${esc(copy(key,args))}</span>`;
}
/** @param {string} html @param {ReturnType<typeof stage>} [release] */
export function render(html,release) {
  if (!minimum) throw Error('Unknown minimum macOS');
  const list = plugins.map(p=>`<li id="plugin-${p.id}">
<img loading="lazy" decoding="async" src="${p.image}" width="192" height="120" alt="">
<div><h3>${esc(p.name)}</h3><p>${message(p.id)}</p><small>${message('count',{count:p.count})}</small></div></li>`);
  const repo = 'https://github.com/aboard-io/stellate';
  const source = release ? release.base+'-source.zip' : repo+'/tree/next/plugins';
  const licenses = release ? release.base+'-licenses.txt' : repo+'/blob/next/credits.json';
  const section = `<section class="wrap section" id="plugins" aria-labelledby="plugin-title">
<h2 id="plugin-title">Plug-ins<span>.</span></h2>
<div class="plugin-head">
<div><p>${message('summary')}</p><p>${message('system',{minimum})}</p></div>
${release ? `<div><a class="button hot" href="${release.base}.dmg" download>${message('download')}</a>
<p>${message('release',{version:release.version,size:(release.bytes/1e6).toFixed(1),date:release.date})}</p></div>` : `<strong>${message('soon')}</strong>`}
</div>
${release?.notarized===false ? `<p class="plugin-alert">${message('warning')}</p>` : ''}
<div class="plugin-links">
<a href="find-plugin.html">${message('find')}</a>
<a href="${source}">${message('source')}</a>
<a href="${licenses}">${message('licenses')}</a>
${release ? `<a href="${release.base}.dmg.sha256">${message('checksum')}</a>` : ''}
</div>
<ul class="plugin-list">${list.join('\n')}</ul>
<p class="plugin-remove">${message('remove')}</p>
</section>`;
  const platform = `<a href="#plugins">${message('platform')}<small>${message(release?'ready':'soon')}</small></a>`;
  /** @param {string} key @param {string} body */
  function block(key,body) {
    const start='<!-- '+key+':start -->', end='<!-- '+key+':end -->';
    if (!html.includes(start) || !html.includes(end)) throw Error('Missing '+key+' markers');
    html=html.replace(new RegExp(start+'[^]*?'+end),()=>start+'\n'+body+'\n'+end);
  }
  block('plugins',section);
  block('installer',platform);
  return html;
}
