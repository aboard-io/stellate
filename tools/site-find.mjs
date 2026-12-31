import {render,plugins,copy} from './site-plugins.mjs';
import '../ui/kit/plain.js';
import {layout} from './spl_labs.mjs';
import { cardCopy, cardKey, requireCards } from './site-copy.mjs';
import {ids} from '../apps/gallery.mjs';
// Static directories for the public site. Keep the app's library IDs intact.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
/** @param {string} path */
const file = path => new URL('../' + path, import.meta.url);
/** @param {string} path */
const read = path => readFileSync(file(path), 'utf8');
/** @param {string} path */
const json = path => JSON.parse(read('ui/' + path + '.json'));
const check = process.argv.includes('--check');
/** @param {string} path @param {string|Buffer} data */
function emit(path, data) {
  const target = file('site/' + path);
  if (!check) writeFileSync(target, data);
  else if (!readFileSync(target).equals(Buffer.from(data))) throw Error('Refresh ' + path);
}
const app = 'daw/#';
/** @template T @param {T|undefined} value */
function required(value) {
  if (value === undefined) throw Error('Missing directory entry');
  return value;
}
const repo = 'https://github.com/aboard-io/stellate';
/** @typedef {{name:string;id:string;family:string;kind:string;group:string;about:string;tags:string[];ref?:string}} Item */
/** @type {{items:Item[]}} */
const {items} = json('presets/library');
/** @type {{records:{id:string;title:string;sentence:string}[]}} */
const {records} = json('synthbook/index');
/** @type {{genres:(import("../kits/composition-kit/index.js").Genre & {folder:string;tradition:string;place:string;year:number;voice:string})[]}} */
const {genres} = json('genres');
/** @type {{name:string;bpm:number;drums:{len:number;notes:{n:number;s:number}[]}}[]} */
const grooves = json('presets/grooves');
/** @param {string} group @param {string} name @param {string} about @param {string} id */
const card = (group, name, about, id, image='', tags='') => ({group,name,about,href:app+id,image,tags});
/** @param {string[]} kinds @param {(item:Item)=>string} [group] @param {(item:Item)=>boolean} [include] */
const library = (kinds, group = i=>i.family, include = ()=>true) => items
  .filter(i=>include(i) && kinds.includes(i.kind) && !/:(off|init|init-kit)$/.test(i.id))
  .map(i=>card(group(i), i.name, i.about, i.id, '', [i.group,...i.tags].join(' ')));
/** @param {{id:string}} r */
const book = r => 'lab:synthbook/in@' + r.id;
const methods = /** @type {const} */ ([
  ['Subtractive','Start with a bright oscillator. Lower the filter cutoff to take away the buzz.','three-oscillator-mono'],
  ['FM (frequency modulation)','Let one oscillator change the frequency of another. Increase the modulation to turn a soft tone into a bell.','six-operator-fm'],
  ['Additive','Build a tone one harmonic at a time. Bring up the odd harmonics first.','sixteen-harmonics'],
  ['Physical modeling','Change the hammer or string and hear how the instrument responds to a strike.','grand-piano'],
  ['Wavetable','Move between wave shapes during a held note.','wavetable-and-filter'],
  ['Vector','Blend four sources by moving between the corners of a square.','four-corner-vector'],
  ['Phase distortion','Bend the path through a waveform to give each cycle a sharper edge.','phase-distortion'],
  ['Sampling','Record a sound and play it back at different pitches.','sampler'],
  ['Granular','Cut a recording into tiny overlapping grains and spread them out.','studio:grain-keys/in'],
]).map(([name,about,key])=>card('Methods',name,about,key.includes(':')?key:book(required(records.find(r=>r.id.endsWith('/'+key))))));
const apps = /** @type {const} */ ([
  ['Writing','room:compose','Compose'],
  ['Writing','lab:handwriting','Handwriting'],
  ['Writing','lab:subway','Harmonic Subway'],
  ['Writing','lab:chord-harp','Chord Harp'],
  ['Writing','studio:chord-compass','Chord Compass'],
  ['Writing','studio:tonnetz-lattice','Tonnetz'],
  ['Writing','lab:life','LifeLab'],
  ['Writing','room:score','Notation'],
  ['Instruments','lab:machine-builder','Machine Builder'],
  ['Instruments','lab:drone','Drone Lab'],
  ['Instruments','lab:stellate-85','Stellate 85'],
  ['Instruments','lab:synthbook','Synth Book'],
  ['Tape','lab:radiophonic','Radiophonic Workshop'],
  ['Tape','lab:racks','Tape Racks'],
  ['Tape','lab:third-copy','Third Copy'],
  ['Recording','room:looplab','Looplab'],
  ['Recording','room:sampler','Sampler'],
  ['Video','lab:visuals','Visual Lab'],
  ['Video','room:video','Video'],
  ['Experiments','lab:stoats','Stoats'],
  ['Experiments','lab:frogs','Frogs'],
  ['Experiments','lab:weather','Weather'],
]).map(([group,id,name])=>{
  const image = id.replace(':','-')+'.webp';
  return card(group,name,'',id.startsWith('room:') ? id : id+'/in','media/apps/'+image);
});
const labs = [];
const labCounts = new Map();
for(const key of ['filter','delay','verb','loop','beat','mod','pitch','fuzz','freq','limit']) {
  const id = key+'lab';
  const count=key==='loop'?0:(await layout('use "'+id+'"')).bank.length;
  if(count) labCounts.set('manual.'+id,copy('count',{count}));
  labs.push(card('Lab guides',key.charAt(0).toUpperCase()+key.slice(1)+'lab',
    '','manual.'+id));
}
const singers = library(['patches'],i=>i.group,i=>i.family==='Voice');
const allGenres = genres.map(g=>{
  const id = g.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  return card(g.folder.replaceAll('-',' '),g.name,[g.bpm+' BPM',g.tradition,g.place,g.year].filter(Boolean).join(' · '),'genre:'+id,'',[g.family,...g.who,g.voice].join(' '));
});
const demos = ids.map(id=>{
  const image = 'media/apps/'+id+'.webp';
  const pictured = existsSync(file('site/'+image));
  if (!pictured) console.warn('Missing screenshot: site/'+image);
  /** @type {import('../apps/contracts.js').Manifest} */
  const {title,about,kits}=JSON.parse(read('apps/'+id+'/app.json'));
  if (!about.trim()) throw Error('Missing description for '+id);
  return {group:'SDK apps',name:title,about,href:'apps/'+id+'/',image:pictured ? image : '',tags:kits.join(' ')};
});
const sources = /** @type {const} */ ([
  ['Build','Stellate SDK','Start with a kit and run your first example.','blob/next/docs/handbook/start.md'],
  ['Build','AppKit examples','See how the standalone apps connect their controls to the engine.','tree/next/apps'],
  ['Build','SPL','Learn to write songs and build tools inside the studio.','blob/next/ui/docs/spl.md'],
  ['Project','Stellate','Browse the public repository, including its README and build instructions.',''],
  ['Project','License','Read the MIT license for Stellate.','blob/next/LICENSE'],
  ['Project','Architecture','Follow the connections between the interface and the engine.','blob/next/docs/ARCHITECTURE.md'],
  ['Code','Plug-ins',copy('code'),'tree/next/plugins'],
  ['Code','Audio engine','Explore the native source.','tree/next/src'],
  ['Code','Web app','Find the studio interface and browser entry points.','tree/next/ui'],
  ['Code','Instruments','Explore the instrument definitions.','tree/next/instruments'],
  ['Music','Genres','See how the band plays each style.','tree/next/ui/spl/genres'],
  ['Music','Racks','Read the scripts for the instruments and their patches.','tree/next/ui/spl/racks'],
  ['Music','Effects','Explore the signal processing in the Labs.','tree/next/ui/spl/effects'],
  ['Project','Report an issue','Search existing reports or describe a problem.','issues'],
]).map(([group,name,about,path])=>({group,name,about,href:path?repo+'/'+path:repo}));
/** @type {[string,string,string,string,{group:string;name:string;about:string;href:string;image?:string;tags?:string}[]][]} */
const pages = [
  ['effect','an effect','effects','Start with a Lab guide or open a preset in the studio. Try a filter before a delay and listen to the echoes change.',[...labs,...library(['fx','inserts','chains'])]],
  ['beat','a beat','drop','Read a groove from left to right. Each row is a drum. Choose a pattern to open it in the library, or find a kit to play yourself.',[...library(['grooves'],i=>i.group),...library(['kits'],()=> 'Drum kits')]],
  ['synthesis','a synthesis method','drone','Choose a way to build a sound. Try it in the Synth Book or explore individual operators in the library.',[...methods,...library(['ops'],i=>i.group)]],
  ['voice','a voice','vox','Start with the range of your melody. Try it with one singer, then give the same notes to a choir.',singers],
  ['instrument','an instrument','model','Explore how a model makes sound in the Synth Book, or open a patch or General MIDI program in the library.',[
    ...records.filter(r=>r.id.startsWith('model/')).map(r=>card('Synth Book',r.title,r.sentence,book(r))),
    ...library(['patches','gm'],i=>i.kind==='gm'?'General MIDI':i.family)]],
  ['composition','a composition tool','score','Start with a line, a chord or a pattern. Open a writing tool or try a transformation on your notes.',[...apps.filter(x=>x.group==='Writing'),...library(['mangles'],()=> 'Transformations')]],
  ['genre','a genre','genres','Search by style, place, instrument or tempo. Choose a genre to see its library card, then write a song in the studio.',allGenres],
  ['app','an app','room','Play a standalone app built with the SDK, or step into a studio inside Stellate.',[...demos,...apps]],
  ['source','the source code','arrange','Explore Stellate on GitHub. The code links below follow the next branch.',sources],
];
/** @param {string} key @param {string} group @param {string} href */
function sharedCard(key, group, href) {
  return href.startsWith(app) && !href.includes('@') && !(key==='synthesis' && group==='Methods');
}
requireCards([
  ...items.filter(i => i.kind !== 'racks').map(i => i.id),
  ...pages.flatMap(([key,,,,rows]) => rows.filter(r => sharedCard(key,r.group,r.href)).map(r => r.href.slice(app.length)))
]);
if (!check) mkdirSync(file('site/media/apps'), {recursive:true});
for (const {image} of apps) emit(image,readFileSync(file('ui/kit/shelf/'+image.slice('media/apps/'.length))));
/** @param {string} href */
const pathKey = href => href.startsWith('index.html#') ? href.slice(11) : href.startsWith('apps/') ? href : href.slice(repo.length).replace(/^\//,'') || 'repository';
/** @param {string} name */
function grid(name) {
  const groove = required(grooves.find(g=>g.name.toLowerCase()===name.toLowerCase()));
  const {notes,len} = groove.drums;
  const lanes = [...new Set(notes.map(n=>n.n))].sort((a,b)=>a-b);
  const cells = lanes.flatMap((n,y)=>Array.from({length:len},(_,s)=>{
    const hit = notes.find(p=>p.n===n && p.s===s);
    const fill = hit ? (y===0?'#ff6136':'#f8f7f1') : s%4===0?'#575751':'#383834';
    return '<rect x="'+s*12+'" y="'+y*9+'" width="10" height="7" rx="1" fill="'+fill+'"/>';
  }));
  return '<svg class="beat" role="img" aria-label="'+len+' steps at '+groove.bpm+' BPM" viewBox="0 0 '+len*12+' '+lanes.length*9+'">'+cells.join('')+'</svg>';
}
/** @param {string} s */
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const directory = pages.map(([key,title],i)=>`<a href="find-${key}.html"><small>0${i+1}</small>Find ${title}</a>`).join('\n');
const labels = ['Effects','Beats','Synthesis','Voices','Instruments','Composition','Genres','Apps','Source'];
const symbols = ['mixer','drum','curve','voice','keys','rows','audio','whole','link'];
/** @param {string} current */
const shortcuts = current => '<button class="pl-b find-toggle" hidden aria-expanded="false" aria-controls="shortcuts" data-web="find-toggle">Find</button><div id="shortcuts" class="shortcuts wrap" role="group" aria-label="Find">'+pages.map(([key,title],i)=>{
  const icon = Reflect.get(globalThis,'S88Plain').ICONS[required(symbols[i])];
  return `<a class="pl-b" data-kind="${key}" href="find-${key}.html" title="Find ${title}"${key===current?' aria-current="page"':''}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icon}"/></svg>${labels[i]}</a>`;
}).join('')+'</div>';
const home=render(read('site/index.html')).replace(/<!-- shortcuts:start -->[\s\S]*?<!-- shortcuts:end -->/,'<!-- shortcuts:start -->'+shortcuts('')+'<!-- shortcuts:end -->');
if (!home.includes('<!-- find:start -->')) throw Error('Missing homepage directory');
const previews = demos.map(({name,about,href,image})=>
  `<a href="${href}">${image ? `<img src="${image}" width="870" height="600" loading="lazy" alt="">` : ''}<h3>${esc(name)}</h3><p>${esc(about)}</p></a>`).join('\n');
emit('index.html',home.replace(/<!-- demos:start -->[\s\S]*?<!-- demos:end -->/, '<!-- demos:start -->'+previews+'<!-- demos:end -->').replace(/<!-- find:start -->[\s\S]*?<!-- find:end -->/,`<!-- find:start -->
<section class="wrap section" id="find"><div class="eyebrow">Explore Stellate</div>
<h2>What do you need<span>?</span></h2>
<div class="directory">${directory}</div></section>
<!-- find:end -->`));
// The plug-in subdirectory has its own link in the collection.
const collection = plugins.map(({id,group,name,about,image})=>({
  group,name,about,image,href:'index.html#plugin-'+id,tags:'plug-ins VST3 Audio Unit AU CLAP Mac'
}));
for (const {image} of collection) {
  if (!existsSync(file('site/'+image))) throw Error('Missing plug-in picture '+image);
}
const directories = pages.slice();
directories.push(['plugin','a plug-in','room',copy('intro'),collection]);
for (const [key,title,hero,description,rows] of directories) {
  const heading = key==='plugin' ? copy('find') : 'Find '+title;
  const results = rows.map(({group,name,about,href,image,tags})=>{
    if (href===repo+'/tree/next/plugins') tags='Mac AU Audio Unit CLAP VST3 '+plugins.map(p=>p.name).join(' ');
    const id = href.slice(app.length);
    const shared = sharedCard(key,group,href);
    const details = labCounts.get(id) || (key==='genre' ? about : id.startsWith('gm:') ? 'GM '+required(items.find(i=>i.id===id)).ref : '');
    if (shared) about = cardCopy(id);
    const art = image ? `<img loading="lazy" src="${image}" alt="" width="480" height="300">` : href.includes('#grooves:') ? grid(name) : '';
    return `<a class="result" href="${esc(href)}" data-address="${esc(href.startsWith(app)?id:pathKey(href))}" data-tags="${esc(tags||'')}">${art}<small>${esc(group)}</small><h3>${esc(name)}</h3><p${shared?' data-copy="'+cardKey(id)+'"':key==='plugin'?' data-copy="web-plugin-'+href.split('#plugin-')[1]+'"':''}>${esc(about)}</p>${details?'<div class="facts">'+esc(details)+'</div>':''}</a>`;
  });
  const groups = [...new Set(rows.map(r=>r.group))].sort((a,b)=>a.localeCompare(b));
  emit('find-'+key+'.html',`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${heading} — Stellate</title>
<meta name="description" content="${esc(description)}">
<link rel="icon" href="mark.svg">
<link rel="stylesheet" href="home.css">
<link rel="stylesheet" href="find.css">
<script defer src="lang/fluent.js"></script>
<script defer src="lang/catalog.js"></script>
<script defer src="lang/catalog-en.js"></script>
<script defer src="lang/index.js"></script>
<script defer src="language.js"></script>
<script defer src="find.js"></script>
</head>
<body data-page="${key}">
<div id="top"></div>
<div class="mast pl"><header class="wrap">
<a class="brand" href="index.html"><img src="mark.svg" width="35" height="35" alt="">Stellate</a>
<a class="button small pl-b pl-primary" href="daw/">Open web app <span aria-hidden="true">↗</span></a>
</header>
${shortcuts(key)}
</div>
<main class="wrap">
<section class="lead">
<div><a class="eyebrow" href="index.html#find">← Explore Stellate</a>
<h1>${heading}<span>.</span></h1>
<p>${description}${key==='app'?' <a href="index.html#downloads">View downloads →</a>':''}</p></div>
<img src="media/${hero}.webp" alt="">
</section>
<div class="filters pl" hidden>
<input type="search" placeholder="Search" aria-label="Search results">
<select aria-label="Category"><option value="">All categories</option>${groups.map(g=>'<option>'+esc(g)+'</option>').join('')}</select>
<output aria-live="polite"></output><button class="pl-b" type="button">Reset</button>
</div>
<div class="results">
${results.join('\n')}
</div>
<section class="section"><h2>Keep exploring<span>.</span></h2><div class="directory">${directory.replace('href="find-'+key+'.html"','aria-current="page" href="#top"')}</div></section>
</main>
<footer class="wrap"><a href="index.html">← Stellate</a><a href="#top">Back to top ↑</a></footer>
</body></html>
`);
  console.log(key,rows.length);
}
