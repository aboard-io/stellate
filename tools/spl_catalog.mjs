// Build the synchronous menus for the browser, native hosts and headless tests.
// Parse contributions with the app grammar. Indexing never runs a contributed program.
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { clipPanel } from './clip_panel.mjs';
import { iconNames } from './make_icon_svgs.mjs';
import { createRequire } from 'node:module';
import { createContext, runInContext } from 'node:vm';
import { words } from './spl/words.mjs';

const ui = resolve(dirname(fileURLToPath(import.meta.url)), '../ui');
// (S88_SPL, S88_WIPES, S88_TRANSITIONS, S88_BACKDROPS, S88_LOSS, S88_TUTORIALS and S88_SPL_CATALOG index another copy,
// a translated one: tools/spl_strings.mjs --apply)
const wipesDir = process.env.S88_WIPES ? resolve(process.env.S88_WIPES) : join(ui, 'wipes');
// Transitions and backdrops are data too, one command and its tags: ui/transitions/NAME.json, ui/backdrops/NN-name.json.
const dataDirs = { transitions: process.env.S88_TRANSITIONS ? resolve(process.env.S88_TRANSITIONS) : join(ui, 'transitions'),
  backdrops: process.env.S88_BACKDROPS ? resolve(process.env.S88_BACKDROPS) : join(ui, 'backdrops') };
// Loss Studio panels are data that reads as a script: ui/loss/NAME.json is checked as the script Script shows for it
// (S88Spl.lossScript), in the script's place.
const viewDirs = { loss: process.env.S88_LOSS ? resolve(process.env.S88_LOSS) : join(ui, 'loss') };
// The guided tutorials, a script each beside ui/spl (ui/tutorials/NAME.spl), checked as the Studio reads them (ui/tutorial.js).
const tutorialsDir = process.env.S88_TUTORIALS ? resolve(process.env.S88_TUTORIALS) : join(ui, 'tutorials');
const root = process.env.S88_SPL ? resolve(process.env.S88_SPL) : join(ui, 'spl'), out = process.env.S88_SPL_CATALOG ? resolve(process.env.S88_SPL_CATALOG) : join(ui, 'os/app/spl-catalog.js');
const read = file => readFileSync(file, 'utf8');
const ctx = createContext({ window: {} });
for (const mod of ['micro','micro-frame','micro-pix','micro-note','spl','spl-mangle','spl-game','spl-bands','spl-effect']) {
  const filename = join(ui, 'os/core', mod + '.js');
  runInContext(read(filename), ctx, { filename });
}

// Studio commands depend on the cards and tools. Read those literals first,
// before loading the host that checks calls to tool() in other scripts.
// ROM wipes, transitions, backdrops and Loss Studio panels are read as the data that
// tools/content.mjs makes of ui/spl/film: ui/wipes, ui/transitions, ui/backdrops and ui/loss (below).
const programs = readdirSync(root, { recursive: true }).filter(f => /(?<!\.test)\.spl$/i.test(f) && !['wipes','transitions','backdrops','loss','tutorials','games','sketches'].includes(f.split(sep)[0])).sort();
// Each transition and backdrop stands in the index where its script stood (kind/name.spl), so the menus keep their order.
const dataFiles = new Map(Object.entries(dataDirs).flatMap(([kind,dir]) => readdirSync(dir).filter(f => /\.json$/i.test(f))
  .map(f => [kind+sep+f.slice(0,-5)+'.spl', {kind, file:f, dir}])));
const viewFiles = new Map(Object.entries(viewDirs).flatMap(([kind,dir]) => readdirSync(dir).filter(f => /\.json$/i.test(f))
  .map(f => [kind+sep+f.slice(0,-5)+'.spl', {kind, file:f, dir}])));
const {S88Spl:S,S88Pix:X,S88Micro:MC}=ctx.window;
const templates=new Map(), studioPatches={}, patchNames=new Set();
const sourceOf=path=>{
  const source=read(join(root,path)), parsed=S.parse(source);
  if (!parsed.ok) throw Error(path+' line '+parsed.line+' — '+parsed.error);
  return {source,parsed};
};
/** a command's literal arguments, by the program's names for them */
const argsOf=cmd=>words.argsIn(cmd.id,X.literalArgs(cmd.args));
for (const path of programs) {
  const parts=path.split(sep), kind=parts[0], file=parts.at(-1), studio=kind==='studios' && file.startsWith('tool-');
  if (!studio && !(kind==='effects' && file.startsWith('patch-'))) continue;
  const {source,parsed}=sourceOf(path);
  try {
    const [tool,cmd]=parsed.prog;
    if (parsed.uses.length || Object.keys(parsed.defs).length || parsed.prog.length!==2 ||
        tool.id!=='design.tool' || argsOf(tool).value!==2 || cmd.id!=='design.dsp')
      throw Error('Use design.tool value=2 followed by one literal design.dsp patch.');
    const patch=argsOf(cmd), info=S.metadata(source);
    if (!info.title || !info.icon || !info.about || !patch.about)
      throw Error('Include @title, @icon, @about and a patch description.');
    const graph=MC.patch(patch), result=MC.compile(graph,patch.name);
    if (!result.ok) throw Error(result.error);
    const key=kind+'/'+patch.name.toUpperCase();
    if (patchNames.has(key)) throw Error('Duplicate patch '+patch.name);
    patchNames.add(key);
    if (studio) {
      if (info.about.length>80) throw Error('Keep studio @about within 80 characters.');
      if (!patch.defaults || patch.knobs.length!==4) throw Error('Studio tools need four controls and four defaults.');
      // Resolve native insert names once, keeping the numeric chip format.
      patch.nodes=graph.nodes.map(({id,type,x,y,p})=>[id,type,x,y,p]);
      studioPatches[patch.name]={...patch,tip:info.about};
    } else {
      const marks=[...source.matchAll(/^# @patch (\d+)\s*$/gm)], order=Number(marks[0]?.[1]);
      if (marks.length!==1 || !order || templates.has(order)) throw Error('Choose one unique positive @patch slot.');
      templates.set(order,patch);
    }
  } catch (e) { throw Error('ui/spl/'+path+' — '+e.message); }
}
const patches=[...templates.keys()].sort((a,b)=>a-b).map((k,i)=>{
  if (k!==i+1) throw Error('Missing @patch '+(i+1));
  return templates.get(k);
});
const entry=sourceOf(join('libraries','studios.spl')).parsed.defs.editorstudios;
if (!entry || entry.ps.length || entry.body.length!==1 || entry.body[0].k!=='return')
  throw Error('editorstudios() must return a literal list');
const {cards}=X.literalArgs({cards:entry.body[0].e});
const needed=new Set(['TAPE LOOP',...cards.flatMap(c=>c.tools?.map(t=>t.name) || [])]);
for (const name of needed)
  if (!Object.hasOwn(studioPatches,name)) throw Error('Missing studio patch for '+name);
for (const name of Object.keys(studioPatches))
  if (!needed.has(name)) throw Error('Add '+name+' to editorstudios() in libraries/studios.spl');

// Read the same DSP patches as the player. No command host is needed.
Object.assign(ctx.window,{S88App:{editorStudios:cards,studioPatches},S88Doc:{listeners:[]},S88State:{U:{}},S88C:{defs(){},...words}});
for (const file of ['common','studios']) {
  const filename=join(ui,'os/app',file+'.js');
  runInContext(read(filename),ctx,{filename});
}
const app=ctx.window.S88App;

// Read literal data only. Never execute code from a contributed library.
const paletteSource=ctx.window.S88Spl.parse(read(join(root,'libraries/palettes.spl')));
const def=paletteSource.defs?.palettes;
if (!paletteSource.ok || !def || def.ps.length || def.body.length!==1 || def.body[0].k!=='return')
  throw Error('libraries/palettes.spl must define palettes() returning a literal table');
const {rows:paletteRows}=ctx.window.S88Pix.literalArgs({rows:def.body[0].e});
ctx.window.S88Pix.loadPalettes(paletteRows);

const folders = ['songs','films','room','examples','panels','lessons','courses','studios','voices','racks','pictures','backdrops','loss','clip-mangles','mangles','effects','transitions','libraries','wipes','instruments','stellate-85','snapper','basement','cricket','tandem','taproot','triphammer'];
const files = Object.fromEntries(folders.map(kind => [kind, []]));
/** @type {string[]} */ const hostLibraries = [];
const artwork = iconNames(), metadata = {}, libraries = {}, paths = {};
const editorStudios = [];
const studios = [], rooms = [], modules = [], tutorials = [], backdrops = [], lossPanels = {}, clipTools = [], wipeCode = [], wipeFiles = {}, pixels = [], panels = [], studies = [], errors = [], imports = [];
// A transition or backdrop: the JSON, checked, and the script Script shows for it (S88Spl.transitionScript,
// S88Pix.backdropScript) parsed as the machine will.
function readData({kind, file, dir}) {
  const name = file.slice(0,-5), fail = message => errors.push('ui/' + kind + '/' + file + ': ' + message);
  if (!/^[a-z0-9][a-z0-9-]*\.json$/.test(file)) { fail('Use lowercase letters, digits and hyphens'); return; }
  let d;
  try { d = JSON.parse(read(join(dir,file))); } catch (e) { fail(e.message); return; }
  const text = (v,max) => typeof v==='string' && v.trim()===v && v.length>0 && v.length<=max && !/[\r\n]/.test(v);
  if (!d || typeof d!=='object' || Array.isArray(d)) { fail('Write one JSON object'); return; }
  if (!text(d.icon,48) || !text(d.about,180)) { fail('Give an icon of 1 to 48 characters and an about of 1 to 180'); return; }
  if (files[kind].includes(name)) fail('Another '+kind+' file is called '+name);
  files[kind].push(name);
  if (!artwork.has(d.icon)) fail('There is no icon called that in tools/icons/svg: '+d.icon);
  try {
    if (kind==='transitions') {
      const keys=['name','icon','about','slot','colour','pad','steps'];
      if (Object.keys(d).some(k=>!keys.includes(k))) throw Error('Use '+keys.join(', '));
      if (typeof d.name!=='string' || !Number.isInteger(d.slot) || typeof d.colour!=='string' || (d.pad!==undefined && !text(d.pad,48)) || !Array.isArray(d.steps))
        throw Error('Give a name, slot, colour, steps and an optional pad');
      const parsed=S.parse(S.transitionScript(d));
      if (!parsed.ok) throw Error('line '+parsed.line+' — '+parsed.error);
      if (!S.transition(parsed)) throw Error('Give steps like [{"op": "DRY", "parts": 1}]');
      metadata[kind+'/'+name] = { icon: d.icon, about: d.about, pad: d.slot+' '+d.colour+(d.pad!==undefined ? ' '+d.pad : '') };
    } else {
      const keys=['name','icon','about','preset','gen','speed','knobs','seed'];
      if (Object.keys(d).some(k=>!keys.includes(k))) throw Error('Use '+keys.join(', '));
      if (!Array.isArray(d.knobs)) throw Error('Give knobs as a list of numbers');
      const info = metadata[kind+'/'+name] = { icon: d.icon, about: d.about };
      const parsed=S.parse(X.backdropScript(d));
      if (!parsed.ok) throw Error('line '+parsed.line+' — '+parsed.error);
      if (parsed.uses.length || Object.keys(parsed.defs).length || parsed.prog.length!==1 || parsed.prog[0]?.id!=='vid.backdrop')
        throw Error('Write one vid.backdrop command');
      const args=argsOf(parsed.prog[0]);
      const problem=X.backdropError(args);
      if (problem) throw Error(problem);
      const title=args.name.trim().toUpperCase();
      if (backdrops.some(b=>b.name===title)) throw Error('Duplicate backdrop '+title);
      info.title = title;
      const preset=d.preset;
      if (preset!==undefined && (![1,2,3].includes(preset) || backdrops.some(b=>b.gen===args.gen && b.preset!=null)))
        throw Error('Choose one layer preset position from 1 to 3 per generator');
      backdrops.push({...args,name:title,file:name,preset});
    }
  } catch (e) { fail(e.message); }
}
// A Loss Studio panel, checked as data, then as the script it shows as
function viewScript({file, dir}) {
  const d = JSON.parse(read(join(dir,file))), line = v => typeof v==='string' && !/[\r\n]/.test(v);
  if (!d || typeof d!=='object' || Array.isArray(d)) throw Error('Write one JSON object');
  if (Object.keys(d).some(k=>!['title','about','panel'].includes(k)) || !line(d.title) || !line(d.about) || !Array.isArray(d.panel))
    throw Error('Give a title, an about (one line each) and a panel');
  return S.lossScript(d);
}
for (const path of [...programs, ...dataFiles.keys(), ...viewFiles.keys()].sort()) {
  if (dataFiles.has(path)) { readData(dataFiles.get(path)); continue; }
  const parts = path.split(sep), kind = parts[0], file = parts.at(-1), name = file.slice(0,-4), view = viewFiles.get(path);
  const fail = message => errors.push((view ? 'ui/' + kind + '/' + view.file : 'ui/spl/' + path) + ': ' + message);
  let source;
  try { source = view ? viewScript(view) : read(join(root,path)); } catch (e) { fail(e.message); continue; }
  const parsed = ctx.window.S88Spl.parse(source);
  if (!parsed.ok) { fail('line ' + parsed.line + ' — ' + parsed.error); continue; }
  const issue=app.studioToolIssue(parsed);
  if (issue) fail('line '+issue.line+' — '+issue.error);
  for (const lib of parsed.uses) imports.push({ lib, fail });
  // The genre and preset builders own their display order and compiled data.
  if (kind === 'sounds' || kind === 'genres' || kind === 'presets' || kind === 'repertoire' || kind === 'scores' || kind === 'faces' || kind === 'theory' || kind === 'lines' || kind === 'styles' || kind === 'rooms' || kind === 'stoats' || kind === 'film' || kind === 'band' || kind === 'starts') continue; // (styles, rooms, stoats, film, band and starts: tools/content.mjs. lines: songs of one line, held to it by tests/one-line.test.mjs. theory: tools/spl_world.mjs checks and gathers it; faces: what an instrument of the engine's says of itself, tools/make_micro_ports.mjs reads them; repertoire: the studies, tools/genres.js reads them; scores: tools/import_midi.mjs writes and lists them)
  // Alternate graph implementations live beside the direct mangle formulas.
  if (kind === 'mangles' && parts.length === 3 && parts[1] === 'patched') continue;
  if (parts.length < 2 || parts.length > 3 || !folders.includes(kind)) { fail('Choose a folder in ui/spl/CONTRIBUTING.md'); continue; }
  // A kind may file its scripts in one level of subfolders (effects/filter/zdf-ladder.spl). The name stays the id.
  if (parts.length === 3) {
    if (!/^[a-z][a-z0-9-]*$/.test(parts[1])) fail('Use lowercase letters, digits and hyphens for the folder');
    paths[kind+'/'+name] = parts.slice(0,2).join('/')+'/'+name;
  }
  if (files[kind].includes(name) || (kind === 'libraries' && hostLibraries.includes(name))) fail('Another '+kind+' script is called '+name+'. Names are unique across subfolders.');
  if (!/^[a-z0-9][a-z0-9-]*\.spl$/.test(file)) fail('Use lowercase letters, digits and hyphens');
  // The host's own libraries: the instrument banks. Scripts may use them, but they are
  // not offered in the editor (it holds 30000 characters), so they may be longer than it.
  const hosted = kind === 'libraries' && (name.startsWith('gm-bank') || name === 'universal-gm');
  // (a song is as long as its music: the Script room holds any length)
  if (!hosted && kind !== 'songs' && source.length > 30000) fail('Script exceeds the editor limit of 30000 characters');
  if (kind === 'libraries' && (name.length > 32 || parsed.prog.length)) fail('A library needs a name of at most 32 characters and only functions and imports');
  // A library's modules for a rack's ADD MODULE menu: "# @module TITLE NUMBERS" over the def that makes one, its
  // comment the module's description (libraries/modular/east.spl)
  if (kind === 'libraries') {
    const lines = source.split('\n');
    lines.forEach((line, i) => {
      const m = /^# @module ([A-Z][A-Z0-9 ]*?)((?: -?[0-9.]+)*)$/.exec(line); if (!m) return;
      const about = []; let j = i + 1;
      for (; j < lines.length && lines[j].startsWith('#'); j++) about.push(lines[j].replace(/^# ?/, ''));
      const def = /^def ([a-z_][a-z0-9_]*)\(r, name/.exec(lines[j] || '');
      if (!def) { fail('line ' + (i + 1) + ' — Put @module over a def taking (r, name, …)'); return; }
      const args = m[2].trim() ? m[2].trim().split(' ').map(Number) : [];
      if (args.length !== parsed.defs[def[1]].ps.length - 2) { fail('line ' + (i + 1) + ' — Give @module one number for each of ' + def[1] + '\'s settings'); return; }
      const unit = /\bunit\(r, name, "([^"]+)"/.exec(lines.slice(j).join('\n').split('\nend')[0]); // (a Eurorack module says its group)
      modules.push({ lib: name, fn: def[1], title: m[1], args, about: about.join(' '), ...(unit ? { group: unit[1] } : {}) });
    });
  }
  if (kind === 'libraries') libraries[name] = {
    funcs: Object.fromEntries(Object.entries(parsed.defs).map(([fn,def])=>[fn,def.ps])),
    // A direct map return describes its own completion list. No library code runs.
    fields: Object.fromEntries(Object.entries(parsed.defs).flatMap(([fn,def])=>{
      const last=def.body.at(-1);
      if (last?.k!=='return' || last.e?.k!=='map' || def.body.slice(0,-1).some(s=>s.k!=='let')) return [];
      return [[fn,last.e.kv.map(([key])=>key).filter(k=>/^[a-z_]\w*$/i.test(k))]];
    })),
    uses: parsed.uses
  };
  (hosted ? hostLibraries : files[kind]).push(name);
  const info = ctx.window.S88Spl.metadata(source,fail);
  if (kind==='libraries' && name==='studios') {
    const expected=new Set([...app.STUDIOS.map(c=>c.id),'loss']);
    for (const card of cards) {
      if (!expected.delete(card.id) || !artwork.has(card.icon) ||
          ![card.title,card.about].every(v=>typeof v==='string' && v.trim()) || card.title.length>12)
        fail('Check the editor studio id, title, description and 12/24 px icon for '+card.id);
      if (card.id!=='loss') {
        if (typeof card.play!=='string' || !card.play.trim() || card.play.length>80)
          fail('Give '+card.id+' a short listening prompt for the keyboard and pads');
        if (!Array.isArray(card.tools) || !card.tools.length) {fail('List chip tools for '+card.id);continue;}
        const patches=app.STUDIOS.find(c=>c.id===card.id)?.tools || [];
        const names=new Set();
        for (const tool of card.tools) {
          const pair=(a,ok)=>Array.isArray(a) && a.length===2 && a[0]!==a[1] && a.every(ok);
          const short=s=>typeof s==='string' && s.trim() && s.length<=14;
          if (!tool || typeof tool.name!=='string' || !/^[A-Z0-9 ]{1,24}$/.test(tool.name) || names.has(tool.name) ||
              !short(tool.knob) || !pair(tool.labels,short) || !pair(tool.values,n=>Number.isInteger(n)&&n>=0&&n<=100) ||
              typeof tool.hint!=='string' || !tool.hint.trim() || tool.hint.length>160)
            fail('Check '+card.id+' tool '+tool?.name+' for a unique name, knob, two labels, two values (0 to 100) and a listening hint');
          const patch=patches.find(p=>p.name===tool?.name);
          if (!patch) fail('Unknown '+card.id+' tool "'+tool?.name+'". Choose '+patches.map(p=>p.name).join(', '));
          else if (!patch.knobs.includes(tool.knob)) fail(tool.name+' has no knob "'+tool.knob+'". Choose '+patch.knobs.join(', '));
          if (patch && tool.units!==undefined) {
            const face=app.studioFace({...patch,graph:app.studioGraph(patch)});
            const shown=face?.controls.filter(c=>c.unit).length;
            if (!shown || shown!==Object.keys(tool.units).length)
              fail(tool.name+' needs a different knob for each unit. Use ms, Hz, % or x on '+patch.nodes.filter(n=>n[1]==='KNOB').map(n=>n[0]).join(', '));
          }
          names.add(tool?.name);
        }
      } else {
        const tabs=new Set(['sends','machine','motion']);
        if (!Array.isArray(card.tabs) || card.tabs.some(t=>!tabs.delete(t.id) ||
            typeof t.label!=='string' || !t.label.trim() || t.label.length>10 ||
            typeof t.hint!=='string' || !t.hint.trim() || t.hint.length>160) || tabs.size)
          fail('Give Loss one tab each for sends, machine and motion with a short label and hint');
      }
      editorStudios.push(card);
    }
    if (expected.size) fail('Missing editor studios: '+[...expected].join(', '));
  }
  if ((parsed.uses.includes('room') || parsed.uses.includes('sdk')) && kind !== 'libraries') { // (a library of room words, genre-room, is no room)
    const decl=parsed.prog.find(st=>st.k==='let' && st.n==='room');
    if (kind!=='studios' || !info.title || !info.icon || !info.about || !decl || parsed.prog.length!==1)
      fail('A room studio lives in studios/ with @title, @icon and @about, and only declares let room.');
    else rooms.push(name);
  }
  if (parsed.uses.includes('studio')) {
    if (kind!=='studios' || name==='preview' || !info.title || !info.icon || !info.about)
      fail('Put a studio in studios/ with @title, @icon and @about. The name preview is reserved.');
    else studios.push(name);
  }
  const pixel = /^# @pixel (\d+)\s*$/m.exec(source);
  if (pixel) {
    const X=ctx.window.S88Pix, cmd=parsed.prog[1], order=Number(pixel[1]);
    if (kind!=='pictures' || parsed.prog[0]?.id!=='design.tool' || cmd?.id!=='design.pixel' || !info.about) fail('Supply a pixel design and @about.');
    else try {
      const args=argsOf(cmd), graph=X.patch(args);
      if (argsOf(parsed.prog[0]).value!==(args.wipe?4:1)) fail('Use tool 4 for wipes and 1 for pictures');
      const {ok,prog,error,cost}=X.compile(graph,args.name,args.wipe?'WIPE':undefined);
      if (!ok) fail(error);
      else {
        if (pixels.some(p=>p.order===order || p.name===args.name)) fail('Duplicate pixel name or order');
        const controls={};
        for (const statement of parsed.prog.filter(s=>s.id==='design.control')) {
          const a=argsOf(statement), control=ctx.window.S88Effect.panelControl(a,8,prog);
          if (!control || prog.kind==='WIPE' || controls[a.k]) throw Error('Check design.control on line '+statement.line);
          controls[a.k]={...control,order:Object.keys(controls).length};
        }
        if (Object.keys(controls).length) graph.controls=controls;
        if (prog.kind==='GEN' && (!info.title || !info.icon)) fail('A chip picture needs @title and @icon');
        pixels.push({file:name,cost,order,name:args.name,kind:prog.kind,graph,about:info.about});
      }
    } catch (e) { fail(e.message); }
  }
  if (info.icon && !artwork.has(info.icon)) fail('There is no @icon called that in tools/icons/svg: '+info.icon);
  if (info.gallery && (kind!=='pictures' || !info.title || !info.icon || !info.about)) fail('A @gallery picture needs @title, @icon and @about in pictures/');
  if (info.section && kind!=='clip-mangles') fail('Only clip mangles use @section');
  if (info.insert && (kind!=='effects' || info.factory || !info.title || !info.icon || !info.about))
    fail('An @insert needs @title, @icon and @about in effects/ and cannot also use @factory');
  if (info.factory && (kind!=='effects' || !/^[1-9]\d*$/.test(info.factory) || !info.title || !info.icon || !info.about))
    fail('A factory effect needs a positive @factory number, @title, @icon and @about in effects/');
  if (info.pad) fail('Only transitions (ui/transitions) have a pad');
  if (Object.keys(info).length) metadata[kind+'/'+name] = info;
  if (kind==='loss') {
    const stmt=parsed.prog[0];
    try {
      const specs={
        film:{slit:[0,160,60],contrast:[0,100,20],filmRate:[16,30,24],weave:[0,100,10],grain:[0,100,10],dust:[0,100,0]},
        disc:{rpm:[333,780,333],groove:[0,100,20],eccentric:[0,100,10],bleed:[0,100,0],scratch:[0,100,0],crackle:[0,100,10]},
        machines:{medium:[0,4,0],copy:[0,2,0],listen:[0,4,0]},
        digital:{hz:[0,192000,0],bits:[2,16,16],linear:[0,1,1]},
        motion:{target:[0,6,0],amount:[0,100,40],period:[-800,64,4],shape:[0,3,0],offset:[0,360,0]},
        room:{depth:[100,3000,600],width:[100,3000,400],height:[100,3000,300],
          axis:[0,3,0],reflections:[0,100,40],damping:[0,100,40]},
        tape:{playback:[25,400,100],stock:[0,2,0],speed:[188,3000,750],bias:[-100,100,0],wear:[0,100,15],drive:[0,100,25],
          hiss:[0,100,10],wow:[0,100,10],flutter:[0,100,10],dropout:[0,100,0],seed:[0,65535,88]}
      };
      if (!Object.hasOwn(specs,name) || parsed.prog.length!==1 || stmt?.k!=='let' || stmt.n!=='panel' || parsed.uses.length || Object.keys(parsed.defs).length)
        throw Error('A loop machine takes one literal panel declaration');
      const {panel}=ctx.window.S88Pix.literalArgs({panel:stmt.e});
      const limits=specs[name], count=Object.keys(limits).length;
      if (!Array.isArray(panel) || new Set(panel.map(c=>c.key)).size!==count || panel.length!==count)
        throw Error('Include each '+name+' control once');
      for (const {key,label,initial,options,values,tip,machines,widget} of panel) {
        if (widget!==undefined && widget!=='bar' && !(widget==='strip' && options?.length<=5))
          throw Error('Use a bar, a strip of up to five choices or omit widget for a menu on '+key);
        if (typeof tip!=='string' || !tip || tip.length>80) throw Error('Check tip for '+key);
        if (key==='medium') {
          const ids=['digital','tape','room','film','disc'];
          if (typeof machines?.[0]?.panel!=='string' || machines.length!==ids.length || ids.some((id,i)=>values[i]!==i || machines[i].panel!==id ||
              typeof machines[i].button!=='string' || machines[i].button.length>7 || (i>0 && !machines[i].button) ||
              Object.entries({title:16,colour:24,hint:104,detail:104,listenFor:104}).some(([field,max])=>{
                const text=machines[i][field];
                return typeof text!=='string' || !text || text.length>max;
              })))
            throw Error('Check loop machine labels and chip order');
        }
        const range=Object.hasOwn(limits,key) && limits[key];
        if (!range || initial!==range[2] || typeof label!=='string' || !label || label.length>12 || !Array.isArray(options) ||
            !Array.isArray(values) || !values.includes(initial) || options.length!==values.length ||
            new Set(values).size!==values.length || options.some(s=>typeof s!=='string' || !s || s.length>9) ||
            values.some(v=>!Number.isInteger(v) || v<range[0] || v>range[1] || (key==='period' && !v) || (key==='hz' && v && v<4000)))
          throw Error('Check '+name+' control '+key);
      }
      lossPanels[name]=panel;
    } catch(e) { fail(e.message); }
  }
  if (kind==='clip-mangles') {
    try {
      if (!info.title || !info.about || !info.icon || !info.section)
        throw Error('Supply @title, @section, @icon and @about');
      clipTools.push({name,...clipPanel(parsed,ctx.window.S88Pix.literalArgs)});
    } catch (e) { fail(e.message); }
  }
  if (kind === 'panels') {
    const label = /^let\s+title\s*=\s*"([^"\n]+)"/m.exec(source)?.[1];
    const tip = /^# (?!@)(.+)/m.exec(source)?.[1]?.trim();
    if (!parsed.uses.includes('panels') || !label || !tip) fail('Include use "panels", a literal let title and a short # description');
    panels.push({ name, label, tip, pitched: /^# @pitched\s*$/m.test(source) });
  }
  if (kind === 'lessons') {
    let step=false, goal=false;
    for (const line of source.split(/\r?\n/)) {
      if (/^step\("/.test(line)) { step=true; goal=false; }
      if (!/^# @explore\b/.test(line)) continue;
      if (!step || goal || !ctx.window.S88Spl.studyGoal(line.replace(/^# @explore /,''))) fail('Expected one valid # @explore inside a step: '+line);
      goal=true;
    }
    for (const m of source.matchAll(/^# @try (.+)$/gm))
      if (!ctx.window.S88Spl.studyAction(m[1])) fail('Invalid study action '+m[1]);
    const title = /^lesson\("([^"\n]+)"\)/m.exec(source)?.[1];
    const follow = source.split(/\r?\n/).filter(s => /^# @course\b/.test(s));
    if (follow.length) {
      const target = /^# @course ([a-z][a-z0-9-]*) [A-Z]{2,8}$/.exec(follow[0]);
      if (follow.length !== 1 || !target || !programs.includes(join('courses', target[1]+'.spl')))
        fail('Use one # @course NAME LABEL with a course file and a two to eight letter uppercase button label');
    }
    const meta = /^# @study (\d+) (.+)/m.exec(source);
    if (!parsed.uses.includes('lesson') || !title || !meta || !/^step\("/m.test(source)) fail('Include use "lesson", # @study ORDER DESCRIPTION, lesson("TITLE") and a step');
    else studies.push({ order: Number(meta[1]), entry: [name,title,meta[2].trim()] });
  }
}
// ROM wipes: one JSON file a family, its slots from the file's leading number, one tile a variant. Each variant is the
// script Script opens (S88Pix.wipeScripts), parsed and compiled here as the machine will.
for (const file of readdirSync(wipesDir).filter(f => /\.json$/i.test(f)).sort()) {
  const name = file.slice(0,-5), fail = message => errors.push('ui/wipes/' + file + ': ' + message);
  if (!/^[a-z0-9][a-z0-9-]*\.json$/.test(file)) { fail('Use lowercase letters, digits and hyphens'); continue; }
  let wipe;
  try { wipe = JSON.parse(read(join(wipesDir,file))); } catch (e) { fail(e.message); continue; }
  const text = (v,max) => typeof v==='string' && v.trim()===v && v.length>0 && v.length<=max;
  if (!text(wipe.title,40) || !text(wipe.about,180)) { fail('Give a title of 1 to 40 characters and an about of 1 to 180'); continue; }
  files.wipes.push(name);
  metadata['wipes/'+name] = { title: wipe.title, about: wipe.about };
  try {
    const X=ctx.window.S88Pix, first=Number(/^(\d{2,3})-/.exec(name)?.[1]);
    const variants=X.wipeScripts(wipe), family=wipe.family, labels=wipe.tiles || [];
    if (typeof family!=='string' || !/^[A-Z]+$/.test(family) || labels.length!==variants.length) throw Error('Supply a family and one tile name per variant');
    for (const [offset,src] of variants.entries()) {
      const id=first+offset;
      if (!Number.isInteger(id) || id>=372 || wipeCode[id]) throw Error('Invalid or duplicate wipe slot '+id);
      if (src.length > 30000) throw Error('Script exceeds the editor limit of 30000 characters');
      const parsed=ctx.window.S88Spl.parse(src);
      if (!parsed.ok) throw Error('line '+parsed.line+' — '+parsed.error);
      const design=argsOf(parsed.prog[1]);
      const compiled=X.compile(X.patch(design),design.name,'WIPE');
      if (!compiled.ok) throw Error(compiled.error);
      if (design.wipe!==true || compiled.prog.px.some(q=>X.OPS[q[0]][0]==='WIPE'))
        throw Error('ROM wipes must be self-contained wipe graphs');
      const label=labels[offset];
      if (!/^[A-Z0-9+ /]{1,14}$/.test(label) || wipeCode.some(w=>w.label===label))
        throw Error('Duplicate or invalid wipe name '+label);
      wipeFiles[id]=name;
      wipeCode[id]={family,label,px:compiled.prog.px};
    }
  } catch (e) { fail(e.message); }
}
if (!editorStudios.length || editorStudios.some(c=>studios.includes(c.id))) errors.push('Editor studios need distinct launch names');
if (!backdrops.length) errors.push('Include at least one video backdrop');
for (const id of ['machines','motion','digital','tape','room','film','disc'])
  if (!lossPanels[id]) errors.push('Missing Loss Studio panel '+id);
for (const { lib, fail } of imports) {
  if (files.libraries.includes(lib) || hostLibraries.includes(lib)) continue;
  if (/^fx-[a-z][a-z0-9]*$/.test(lib) && files.effects.includes(lib.slice(3))) continue;
  fail('Missing library "' + lib + '"');
}
const picks = [];
for (const line of read(join(root, 'first.txt')).split(/\r?\n/)) {
  if (!line.trim() || line.startsWith('#')) continue;
  const [path, title, cue, extra] = line.split('|').map(part => part.trim());
  const [kind, name] = path.split('/');
  if (extra !== undefined || !title || !cue || path !== kind + '/' + name || !files[kind]?.includes(name) || picks.some(p => p.path === path))
    errors.push('ui/spl/first.txt: expected a unique script path, title and listening cue: ' + line);
  else picks.push({ path, title, cue });
}
if (picks.length !== 12) errors.push('ui/spl/first.txt: choose twelve starting points');
// These slots have no native fallback. Moving them would change saved cues.
for (let i=0;i<372;i++) if (!wipeCode[i]) errors.push('Missing wipe '+i);
// The guided tutorials, each read as the page reads it
{ const filename=join(ui,'tutorials/card.js'); ctx.window.S88L10n=createRequire(import.meta.url)('../ui/lib/l10n/index.js'); runInContext(read(filename),ctx,{filename}); }
for (const file of readdirSync(tutorialsDir).filter(f=>f.endsWith('.spl')).sort()) {
  const id=file.slice(0,-4), fail=message=>errors.push('ui/tutorials/'+file+': '+message);
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) { fail('Use lowercase letters, digits and hyphens'); continue; }
  try { const t=await ctx.window.S88TutorialCard.read(read(join(tutorialsDir,file)));
    tutorials.push({id,path:'tutorials/'+file,title:t.title,about:t.about,steps:t.steps.length,order:t.order??999});
  } catch (e) { fail(e.message); }
}
tutorials.sort((a,b)=>a.order-b.order);
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
for (const names of Object.values(files)) names.sort();
studies.sort((a,b) => a.order - b.order);
const rows = list => '[\n' + list.map(v => '  ' + JSON.stringify(v) + ',').join('\n') + '\n]';
const text = [
  '// Generated by npm run spl:index from ui/spl. Edit the .spl files.',
  'window.S88App.splWipes = ' + JSON.stringify(wipeFiles,null,2) + ';',
  'window.S88App.splFiles = ' + JSON.stringify(files,null,2) + ';',
  'window.S88App.splRooms = ' + JSON.stringify(rooms) + ';',
  'window.S88App.splModules = ' + JSON.stringify(modules,null,2) + ';',
  'window.S88App.splPaths = ' + JSON.stringify(paths,null,2) + ';',
  'if (window.S88L) window.S88L.splPaths = window.S88App.splPaths;',
  'window.S88App.splLibraries = {\n' + Object.entries(libraries).map(([name,lib]) =>
    '  '+JSON.stringify(name)+': '+JSON.stringify(lib)).join(',\n') + '\n};',
  'window.S88App.splMetadata = ' + JSON.stringify(metadata,null,2) + ';',
  'window.S88App.splPatches = ' + rows(patches) + ';',
  'window.S88App.studioPatches = ' + JSON.stringify(studioPatches) + ';',
  'window.S88App.editorStudios = ' + JSON.stringify(editorStudios) + ';',
  'window.S88App.splStudios = ' + JSON.stringify(studios) + ';',
  'window.S88App.splPicks = ' + rows(picks) + ';',
  'window.S88App.studies = ' + rows(studies.map(o => o.entry)) + ';',
  'window.S88App.lossPanels = ' + JSON.stringify(lossPanels) + ';',
  'window.S88App.splPictureSources = ' + rows(pixels.filter(p=>p.kind==='GEN').map(({file,cost})=>({file,cost}))) + ';',
  'window.S88App.splBackdrops = ' + rows(backdrops) + ';',
  'window.S88App.clipTools = ' + rows(clipTools) + ';',
  'window.S88App.panelTools = ' + rows(panels) + ';', ''
].join('\n');
const romFile=join(ui,'../src/vse88/WipeRom.inc');
// Store each graph once. NUMBER nodes compile to constants, so each tile
// needs only its label and the literal values that change between variants.
const families=[...new Set(wipeCode.map(w=>w.family))];
const rom=['// Generated by npm run spl:index from ui/wipes. Slot numbers belong to saved cues.',
  'static constexpr const char *families[] = {'+families.map(s=>JSON.stringify(s)).join(', ')+'};',
  'static void load(WipeRom &rom) {'];
for (let first=0;first<wipeCode.length;) {
  let end=first+1;
  while (wipeFiles[end]===wipeFiles[first]) end++;
  const group=wipeCode.slice(first,end), {px,family}=group[0];
  const params=px.map((_,i)=>i).filter(i=>group.some(w=>w.px[i][4]!==px[i][4]));
  if (params.some(i=>ctx.window.S88Pix.OPS[px[i][0]][0]!=='CONST'))
    throw Error('Only NUMBER nodes can vary in '+wipeFiles[first]);
  rom.push('  // '+wipeFiles[first], '  rom.add('+families.indexOf(family)+', {'+px.map(q=>'{'+q.join(',')+'}').join(',')+'}, {'+params.join(',')+'}, {');
  for (const {label,px:code} of group)
    rom.push('    {"'+label+'", {'+params.map(i=>code[i][4]).join(',')+'}},');
  rom.push('  });');
  first=end;
}
const romText=[...rom,'}',''].join('\n');
const paletteFile=join(ui,'../src/vse88/PaletteRom.inc');
const paletteText=['// Generated by npm run spl:index from ui/spl/libraries/palettes.spl.',
  'static constexpr Rgb12 STOPS[8][4] = {',
  ...paletteRows.map(([name,...rgb])=>'  {'+rgb.map(c=>'0x'+c).join(', ')+'}, // '+name),
  '};',''].join('\n');
const pixelFile=join(ui,'os/core/micro-pictures.js');
const pixelText=['// Generated by npm run spl:index from ui/spl/pictures.',
  'window.S88Pix.loadPalettes('+rows(paletteRows)+');',
  ...pixels.sort((a,b)=>a.order-b.order).map(({kind,name,graph,about})=>
    'window.S88Pix.'+kind+'_OWN['+JSON.stringify(name)+'] = '+JSON.stringify({about,graph})+';'), ''].join('\n');
// The Studio's rack page (ui/rack-studio.js) reads its cabinets and modules from here: each rack file, its cabinet when it
// is one of a cabinet's patches (cabinet-55-bell is the CABINET 55 patched as a bell), the module menu, and where each
// modular library lies.
const cabinets=['eurorack','cabinet-55','cabinet-35','cabinet-15','matrix-cabinet','west-cabinet','west-suitcase','hundred','silverfish','walnut','quintet','snapper','basement','cricket','tandem','taproot','triphammer','chandelier','promenade','turnstile','vespers','field-case','orrery','wave-cube','bellwether','roundelay','brigade','spindrift','drone-lab','machine-builder','sextant','stellate-85','sb-theremin','sb-ondes','sb-tonewheel','sb-radiophonic','sb-modular3','west-distributor','sb-pinmatrix','mono3','sb-ensemble','sb-chorus6','sb-wavetable','sb-fm6','sb-phase','sb-vector','sb-additive','sb-tapekeys','sb-sampler'];
const racksFile=process.env.S88_SPL_CATALOG ? join(dirname(out),'racks.json') : join(root,'racks.json');
// (the name its script gives the design: rack("NAME"), or the first box(1, "NAME") of a pair)
const designOf=id=>{ const source=read(join(root,'racks',id+'.spl')); return (/\b(?:euro)?rack\("([^"]+)"[,)]/.exec(source) || /^box\(1, "([^"]+)"\)/m.exec(source) || [])[1] || ''; };
const racksText=JSON.stringify({
  racks:files.racks.map(id=>{ const m=metadata['racks/'+id]||{}, cabinet=cabinets.find(c=>id===c || id.startsWith(c+'-')) || '';
    return {id,title:m.title||id,design:designOf(id),about:m.about||'',cabinet}; }),
  modules, libs:Object.fromEntries(readdirSync(join(root,'libraries'),{recursive:true}).filter(f=>/(?<!\.test)\.spl$/.test(f)).map(f=>f.split(sep).join('/')).sort().map(f=>[f.split('/').at(-1).slice(0,-4),f])),
},null,1)+'\n';
// (SYS > MODULES lists the same racks, and the tutorials, from ui/library-index.json; its other lists have their own tools)
const libraryFile=join(ui,'library-index.json'), library=read(libraryFile);
// (and the lessons in folders, ui/spl/studios/theory-SUBJECT: the studios that stand by themselves are listed there by hand)
const shelf=JSON.parse(library), inFolders=files.studios.filter(id=>/^studios\/theory-/.test(paths['studios/'+id]||'')).map(id=>({id,path:'spl/'+paths['studios/'+id]+'.spl',name:(metadata['studios/'+id]||{}).title||id,kind:'studio',about:(metadata['studios/'+id]||{}).about||''}))
  .map(x=>[x,Number(/^#\s*@order\s+(\d+)/m.exec(read(join(ui,x.path)))?.[1])||0]).sort(([a,i],[b,j])=>a.path.split('/')[2].localeCompare(b.path.split('/')[2])||i-j).map(([x])=>x);
// (the drum machines stand among the racks and have no script: each is a kit on a track of its own, ui/os/core/rack-tracks.js)
const machines=[['boom','BOOM MACHINE','Sixteen drums and sixteen steps, with a beat of its own.'],['club','CLUB MACHINE','Eleven drums, shuffle and flams, with a beat of its own.'],['mayfly','MAYFLY','Eight drums on batteries. Its cymbal is six squares over a pond.'],['sideboard','SIDEBOARD','Fourteen polite drums, and a map of rhythms to stand between.'],['jacquard','JACQUARD','Twelve drums of coils. The beat is a card with holes in it.'],['glass','LOOKING GLASS','Sixteen drums in eight bits. A mirror stands at half their clock.'],['cascade','CASCADE','Eight drums that fall. The falls are how.']].map(([id,name,about])=>({id,path:'rack:'+id,name,kind:'rack',about,kit:id+'-machine-kit'}));
// (whole rooms to begin with, ui/table/things/THING/start*.json and ui/table/bands: each is found by its own name and by what stands in it. The first two are in ui/os/core/tabletop.js)
const starting=d=>readdirSync(d).sort().filter(f=>/^start.*\.json$/.test(f)||/bands$/.test(d)&&/\.json$/.test(f)).flatMap(f=>JSON.parse(read(join(d,f)))), things=join(ui,'table/things');
const tables=[{id:'first',name:'A fan',folder:'first',things:[{kind:'in'},{kind:'fan'}]},{id:'air',name:'Across the room',folder:'first',things:[{kind:'in'},{kind:'fan'}]},...readdirSync(things).sort().flatMap(n=>starting(join(things,n))),...starting(join(ui,'table/bands'))]
  .map(({id,name,folder,things:on=[]})=>({id,name,folder,on:[...new Set(on.map(x=>x.kind))].filter(k=>k!=='out')}));
const shelves = {'first-steps':'first','how-it-works':'how','quiet-rooms':'quiet','tape-loops':'tape','film-and-glass':'film','synth-rooms':'synths'};
const pieceNames = files.room.map(id => {
  const key = 'room/'+id, path = paths[key], folder = path.split('/')[1], {title:name,about} = metadata[key];
  if (!name || !about) throw Error(path+' needs @title and @about');
  tables.push({id,name,about,path:'spl/'+path+'.spl',folder:shelves[folder] || folder});
  return 'tablething-start-'+id+' = '+name;
}).join('\n')+'\n';
const roomWords = join(ui,'locales/en/room-pieces.ftl');
if (process.argv.includes('--check')) {
  if (read(roomWords)!==pieceNames) throw Error('Run node tools/spl_catalog.mjs for the Room names');
} else if (!process.env.S88_SPL_CATALOG && !process.argv.includes('--docs')) writeFileSync(roomWords,pieceNames);
// (every song on the disk index is on the shelf, as it is told there)
const songs=JSON.parse(read(join(ui,'songs/index.json')));
const libraryText=JSON.stringify(Object.assign(shelf,{songs,tables,studios:shelf.studios.filter(x=>!/^spl\/studios\/theory-/.test(x.path)).concat(inFolders),racks:JSON.parse(racksText).racks.map(({id,title,about})=>({id,path:'spl/racks/'+id+'.spl',name:title.toUpperCase(),kind:'rack',about})).concat(machines),tutorials}));
if (process.argv.includes('--check')) {
  if (libraryText!==library.trimEnd()) { console.error('ui/library-index.json is stale. Run node tools/spl_catalog.mjs --docs to refresh the Library shelf.'); process.exit(1); }
  if (racksText!==read(racksFile)) { console.error('The rack page\'s list is stale. Run npm run spl:index and include ui/spl/racks.json.'); process.exit(1); }
  if (paletteText!==read(paletteFile)) { console.error('Palette ROM is stale. Run npm run spl:index.'); process.exit(1); }
  if (romText!==read(romFile)) { console.error('Wipe ROM is stale. Run npm run spl:index.'); process.exit(1); }
  if (pixelText!==read(pixelFile)) { console.error('Pixel factory is stale. Run npm run spl:index.'); process.exit(1); }
  if (text !== read(out)) { console.error('SPL catalog is stale. Run npm run spl:index and include ui/os/app/spl-catalog.js.'); process.exit(1); }
} else if (process.env.S88_SPL_CATALOG) { mkdirSync(dirname(out),{recursive:true}); writeFileSync(out,text); writeFileSync(join(dirname(out),'micro-pictures.js'),pixelText); writeFileSync(racksFile,racksText); } // (a translated copy: the screen's two, beside each other; the native ROMs keep the machine's own)
else if (process.argv.includes('--docs')) {
  // Update the Library shelf without rewriting the native ROMs or page scripts.
  if (libraryText !== library.trimEnd()) writeFileSync(libraryFile, libraryText);
}
else { writeFileSync(paletteFile,paletteText); writeFileSync(out,text); writeFileSync(romFile,romText); writeFileSync(pixelFile,pixelText); writeFileSync(racksFile,racksText); if (libraryText!==library.trimEnd()) writeFileSync(libraryFile,libraryText); }
console.log(programs.length + ' SPL files parsed, ' + panels.length + ' panels, ' + studies.length + ' lessons, ' + tutorials.length + ' tutorials.');
