import '../ui/kit/plain.js';
import {ids} from '../apps/gallery.mjs';
import { cardCopy, cardKey } from './site-copy.mjs';
// Static directories for the public site. Keep the app's library IDs intact.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const file = path => new URL('../' + path, import.meta.url);
const read = path => readFileSync(file(path), 'utf8');
const json = path => JSON.parse(read('ui/' + path + '.json'));
const check = process.argv.includes('--check');
function emit(path, data) {
  const target = file('site/' + path);
  if (!check) writeFileSync(target, data);
  else if (!readFileSync(target).equals(Buffer.from(data))) throw Error('Refresh ' + path);
}
if (!check) mkdirSync(file('site/media/apps'), {recursive:true});
const app = 'daw/#';
const repo = 'https://github.com/aboard-io/stellate';
const {items} = json('presets/library');
const {records} = json('synthbook/index');
const {genres} = json('genres');
const grooves = json('presets/grooves');
const card = (group, name, about, id, image='', tags='') => ({group,name,about,href:app+id,image,tags});
const library = (kinds, group = i=>i.family, include = ()=>true) => items
  .filter(i=>include(i) && kinds.includes(i.kind) && !/:(off|init|init-kit)$/.test(i.id))
  .map(i=>card(group(i), i.name, i.about, i.id, '', [i.group,...i.tags].join(' ')));
const book = r => 'lab:synthbook/in@' + r.id;
const methods = [
  ['Subtractive','Start with a bright oscillator. Lower the filter cutoff to take away the buzz.','three-oscillator-mono'],
  ['FM (frequency modulation)','Let one oscillator change the frequency of another. Increase the modulation to turn a soft tone into a bell.','six-operator-fm'],
  ['Additive','Build a tone one harmonic at a time. Bring up the odd harmonics first.','sixteen-harmonics'],
  ['Physical modeling','Change the hammer or string and hear how the instrument responds to a strike.','grand-piano'],
  ['Wavetable','Move between wave shapes during a held note.','wavetable-and-filter'],
  ['Vector','Blend four sources by moving between the corners of a square.','four-corner-vector'],
  ['Phase distortion','Bend the path through a waveform to give each cycle a sharper edge.','phase-distortion'],
  ['Sampling','Record a sound and play it back at different pitches.','sampler'],
  ['Granular','Cut a recording into tiny overlapping grains and spread them out.','studio:grain-keys/in'],
].map(([name,about,key])=>card('Methods',name,about,key.includes(':')?key:book(records.find(r=>r.id.endsWith('/'+key)))));
const apps = [
  ['Writing','room:compose','Compose'],
  ['Writing','lab:handwriting','Handwriting'],
  ['Writing','lab:subway','Harmonic Subway'],
  ['Writing','lab:chord-harp','Chord Harp'],
  ['Writing','studio:chord-compass','Chord Compass'],
  ['Writing','studio:tonnetz-lattice','Tonnetz'],
  ['Writing','lab:life','Life Lab'],
  ['Writing','room:score','Notation'],
  ['Instruments','lab:machine-builder','Machine Builder'],
  ['Instruments','lab:drone','Drone Lab'],
  ['Instruments','lab:stellate-85','Stellate 85'],
  ['Instruments','lab:synthbook','Synth Book'],
  ['Tape','lab:radiophonic','Radiophonic Workshop'],
  ['Tape','lab:racks','Tape Racks'],
  ['Tape','lab:third-copy','Third Copy'],
  ['Recording','room:looplab','LoopLab'],
  ['Recording','room:sampler','Sampler'],
  ['Video','lab:visuals','Visual Lab'],
  ['Video','room:video','Video'],
  ['Experiments','lab:stoats','Stoats'],
  ['Experiments','lab:frogs','Frogs'],
  ['Experiments','lab:weather','Weather'],
].map(([group,id,name])=>{
  const image = id.replace(':','-')+'.webp';
  emit('media/apps/'+image,readFileSync(file('ui/kit/shelf/'+image)));
  return card(group,name,cardCopy(id),id.startsWith('room:') ? id : id+'/in','media/apps/'+image);
});
const labs = ['filter','delay','verb','loop','beat','mod','pitch','fuzz','freq','limit'].map(key=>{
  const id = key+'lab';
  const about = cardCopy('manual.'+id);
  return card('Lab guides',key[0].toUpperCase()+key.slice(1)+' Lab',about,'manual.'+id);
});
const singers = library(['patches'],i=>i.group,i=>i.family==='Voice');
const allGenres = genres.map(g=>{
  const id = g.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  return card(g.folder.replaceAll('-',' '),g.name,[g.bpm+' BPM',g.tradition,g.place,g.year].filter(Boolean).join(' · '),'genre:'+id,'',[g.family,...g.who,g.voice].join(' '));
});
const demos = ids.map(id=>{
  const {title,about,kits}=JSON.parse(read('apps/'+id+'/app.json'));
  return {group:'SDK apps',name:title,about,href:'apps/'+id+'/',image:'media/apps/'+id+'.webp',tags:kits.join(' ')};
});
const sources = [
  ['Build','Stellate SDK','Start with a kit and run your first example.','blob/next/docs/handbook/start.md'],
  ['Build','AppKit examples','See how the five standalone apps connect their controls to the engine.','tree/next/apps'],
  ['Build','SPL','Learn to write songs and build tools inside the studio.','blob/next/ui/docs/spl.md'],
  ['Project','Stellate','Browse the public repository, including its README and build instructions.',''],
  ['Project','License','Read the MIT license for Stellate.','blob/next/LICENSE'],
  ['Project','Architecture','Follow the connections between the interface and the engine.','blob/next/docs/ARCHITECTURE.md'],
  ['Code','Audio engine','Explore the native source.','tree/next/src'],
  ['Code','Web app','Find the studio interface and browser entry points.','tree/next/ui'],
  ['Code','Instruments','Explore the instrument definitions.','tree/next/instruments'],
  ['Music','Genres','See how the band plays each style.','tree/next/ui/spl/genres'],
  ['Music','Racks','Read the scripts for the instruments and their patches.','tree/next/ui/spl/racks'],
  ['Music','Effects','Explore the signal processing in the Labs.','tree/next/ui/spl/effects'],
  ['Project','Report an issue','Search existing reports or describe a problem.','issues'],
].map(([group,name,about,path])=>({group,name,about,href:path?repo+'/'+path:repo}));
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
const pathKey = href => href.startsWith('apps/') ? href : href.slice(repo.length).replace(/^\//,'') || 'repository';
function grid(name) {
  const groove = grooves.find(g=>g.name.toLowerCase()===name.toLowerCase());
  const {notes,len} = groove.drums;
  const lanes = [...new Set(notes.map(n=>n.n))].sort((a,b)=>a-b);
  const cells = lanes.flatMap((n,y)=>Array.from({length:len},(_,s)=>{
    const hit = notes.find(p=>p.n===n && p.s===s);
    const fill = hit ? (y===0?'#ff6136':'#f8f7f1') : s%4===0?'#575751':'#383834';
    return '<rect x="'+s*12+'" y="'+y*9+'" width="10" height="7" rx="1" fill="'+fill+'"/>';
  }));
  return '<svg class="beat" role="img" aria-label="'+len+' steps at '+groove.bpm+' BPM" viewBox="0 0 '+len*12+' '+lanes.length*9+'">'+cells.join('')+'</svg>';
}
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const directory = pages.map(([key,title],i)=>`<a href="find-${key}.html"><small>0${i+1}</small>Find ${title}</a>`).join('\n');
const labels = ['Effects','Beats','Synthesis','Voices','Instruments','Composition','Genres','Apps','Source'];
const symbols = ['mixer','drum','curve','voice','keys','rows','audio','whole','link'];
const shortcuts = current => '<button class="pl-b find-toggle" hidden aria-expanded="false" aria-controls="shortcuts" data-web="find-toggle">Find</button><div id="shortcuts" class="shortcuts wrap" role="group" aria-label="Find">'+pages.map(([key,title],i)=>{
  const icon = Reflect.get(globalThis,'S88Plain').ICONS[symbols[i]];
  return `<a class="pl-b" data-kind="${key}" href="find-${key}.html" title="Find ${title}"${key===current?' aria-current="page"':''}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icon}"/></svg>${labels[i]}</a>`;
}).join('')+'</div>';
const home=read('site/index.html').replace(/<!-- shortcuts:start -->[\s\S]*?<!-- shortcuts:end -->/,'<!-- shortcuts:start -->'+shortcuts('')+'<!-- shortcuts:end -->');
if (!home.includes('<!-- find:start -->')) throw Error('Missing homepage directory');
const previews = demos.map(({name,about,href,image})=>
  `<a href="${href}"><img src="${image}" width="870" height="600" loading="lazy" alt=""><h3>${esc(name)}</h3><p>${esc(about)}</p></a>`).join('\n');
emit('index.html',home.replace(/<!-- demos:start -->[\s\S]*?<!-- demos:end -->/, '<!-- demos:start -->'+previews+'<!-- demos:end -->').replace(/<!-- find:start -->[\s\S]*?<!-- find:end -->/,`<!-- find:start -->
<section class="wrap section" id="find"><div class="eyebrow">Explore Stellate</div>
<h2>What do you need<span>?</span></h2>
<div class="directory">${directory}</div></section>
<!-- find:end -->`));
for (const [key,title,hero,description,rows] of pages) {
  const heading = 'Find '+title;
  const results = rows.map(({group,name,about,href,image,tags})=>{
    const id = href.slice(app.length);
    const shared = href.startsWith(app) && !id.includes('@') && !(key==='synthesis' && group==='Methods');
    const details = key==='genre' ? about : id.startsWith('gm:') ? 'GM '+items.find(i=>i.id===id).ref : '';
    if (shared) about = cardCopy(id);
    const art = image ? `<img loading="lazy" src="${image}" alt="" width="480" height="300">` : href.includes('#grooves:') ? grid(name) : '';
    return `<a class="result" href="${esc(href)}" data-address="${esc(href.startsWith(app)?id:pathKey(href))}" data-tags="${esc(tags||'')}">${art}<small>${esc(group)}</small><h3>${esc(name)}</h3><p${shared?' data-copy="'+cardKey(id)+'"':''}>${esc(about)}</p>${details?'<div class="facts">'+esc(details)+'</div>':''}</a>`;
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
