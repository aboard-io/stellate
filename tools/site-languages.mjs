// Package only the homepage messages. The English descriptions live in the rendered HTML.
import { mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { scripts } from './l10n-build.mjs';
import { FluentBundle, FluentResource } from '@fluent/bundle';
/** @param {string} path */
const at = path=>new URL('../'+path,import.meta.url);
/** @param {string} path */
const read = path=>readFileSync(at(path),'utf8');
const check = process.argv.includes('--check');
if (!check) mkdirSync(at('site/lang'),{recursive:true});
/** @type {Record<string,{files:string[];name:string;dir:string}>} */
const locales = {};
for (const code of readdirSync(at('ui/locales'))) {
  const dir = 'ui/locales/'+code+'/';
  if (!existsSync(at(dir+'manifest.json'))) continue;
  const files = [];
  for (const path of ['tools/site-locales/'+code+'.ftl',dir+'library-cards.ftl']) {
    if (code==='en' && path.startsWith('ui/')) continue;
    if (existsSync(at(path))) files.push(read(path));
  }
  if (!files.length) continue;
  const bundle = new FluentBundle(code);
  for (const f of files) {
    const errors = bundle.addResource(new FluentResource(f));
    if (errors.length) throw errors[0];
  }
  locales[code] = {...JSON.parse(read(dir+'manifest.json')),files};
}
/** @type {Record<string,string>} */
const assets = scripts(locales);
for (const file of ['fluent.js','index.js','LICENSE']) assets[file]=read('ui/lib/l10n/'+file);
for (const [file,text] of Object.entries(assets)) {
  if (!check) writeFileSync(at('site/lang/'+file),text);
  else if (text!==read('site/lang/'+file)) throw Error('Refresh '+file);
}

if (check && process.argv.includes('--list')) console.log(Object.keys(assets).join('\n'));

// Collect a translator's template from the static pages, without fetching anything.
if (process.argv.includes('--template')) {
  const { chromium } = await import('playwright-core');
  const browser = await chromium.launch();
  /** @type {Map<string,string>} */
  const words = new Map();
  try {
    const page = await browser.newPage({locale:'en',reducedMotion:'reduce'});
    await page.addInitScript(()=>{window.siteSource={};});
    for (const name of readdirSync(at('site')).filter(n=>n.endsWith('.html'))) {
      await page.goto(at('site/'+name).href);
      const found = await page.evaluate(async()=>{
        await siteReady;
        if (!window.siteSource) throw Error('Missing template source');
        if (typeof rackGroups!=='undefined') {
          for (const [group] of rackGroups) window.siteSource['web-rack-'+group.toLowerCase().replaceAll(' ','-')]=group;
        }
        return window.siteSource;
      });
      for (const [id,value] of Object.entries(found)) {
        if (words.has(id) && words.get(id)!==value) throw Error('Ambiguous message '+id);
        words.set(id,value);
      }
    }
  } finally { await browser.close(); }
  const english = new FluentBundle('en');
  english.addResource(new FluentResource(read('tools/site-locales/en.ftl')));
  const lines = [...words].filter(([id])=>!english.hasMessage(id)).sort(([a],[b])=>a.localeCompare(b)).map(([id,value])=>id+' = '+value.replace(/\s+/g,' '));
  mkdirSync(at('build'),{recursive:true});
  writeFileSync(at('build/site-en.ftl'),read('tools/site-locales/en.ftl')+'\n'+lines.join('\n')+'\n');
  console.log('English template written to build/site-en.ftl');
}
