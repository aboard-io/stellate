// Evaluate the libraries once with no song, transport, files outside labs or app commands.
import { readdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';
const read = (/** @type {string} */ path) => readFileSync(path, 'utf8');
const ctx = vm.createContext({ window: {} });
vm.runInContext(read('ui/os/core/spl.js'), ctx);
export async function layout(/** @type {string} */ src) {
  /** @type {unknown} */
  let result;
  const r = await ctx.window.S88Spl.run(src + '\nlab.emit data=layout()', {
    lib: n => /^[a-z-]+$/.test(n) ? read('ui/spl/libraries/labs/' + n + '.spl') : null,
    has: id => id === 'lab.emit', check: () => [],
    exec(id, a) { if (id !== 'lab.emit' || result) throw Error(id); result = a.data; return true; }
  });
  if (!r.ok) throw Error(r.line + ' ' + r.error);
  return JSON.parse(JSON.stringify(result));
}

// Compile only the closed set of path operations below. No SPL runs in process().
export function pathCode(/** @type {string[][]} */ paths) {
  return paths.map((ops,j) => {
    if (ops[0]!=='input' || ops.at(-1)!=='output' || ops.length>18) throw Error('Unbounded lab path');
    return 'case '+j+': '+ops.map(op=>{
      if (/^part([0-9]|1[0-5])$/.test(op)) return 'part('+op.slice(4)+');';
      if (!['input','reflections','tank','split','sum','parallel','output'].includes(op)) throw Error(op);
      return op+'();';
    }).join(' ')+' break;';
  }).join('\n');
}

function write(/** @type {string} */ file, /** @type {string} */ text) {
  if (process.argv.includes('--check')) {
    if (read(file)!==text) throw Error(file+' is stale. Run npm run spl:index');
  } else if (!existsSync(file) || read(file)!==text) writeFileSync(file,text);
}
export function lower(/** @type {string} */ source) {
  const page = vm.createContext({console}); page.window=page;
  for(const file of ['micro','micro-frame','spl','spl-bands','spl-effect'])
    vm.runInContext(read('ui/os/core/'+file+'.js'),page);
  const {prog}=page.S88Effect.from(source,true,{lib:n=>/^[a-z-]+$/.test(n)?read('ui/spl/libraries/labs/'+n+'.spl'):null});
  const checked=page.S88Micro.verify(prog);
  if(!checked.ok) throw Error(JSON.stringify(checked));
  return prog;
}
export const detectorSource = `use "follow-band" as F
effect LABEAR
  left = F.hear(left)
  right = F.hear(right)
end`;
// Extract the listening notes beside the SPL recipes. The keys survive
// folder changes, sorting and inserting a new sound in the middle of a bank.
/** @typedef {{name:string, folder:string, about:string}} PresetNote */
/** @param {Record<string,{presets:PresetNote[]}>} labs @param {string} strings */
function presetMessages(labs, strings) {
  const lines = ['## Generated from the SPL effect banks by tools/spl_labs.mjs.'];
  const seen = new Set();
  for (const [type, lab] of Object.entries(labs)) {
    lines.push('', '### ' + type);
    for (const { name, about } of lab.presets) {
      const slug = name.toLowerCase().replaceAll(' ', '-');
      if (!/^[a-z0-9-]+$/.test(slug)) throw Error('Check the preset name ' + name);
      const key = 'labs-' + type.toLowerCase() + '-' + slug;
      if (seen.has(key)) throw Error('Duplicate preset ' + key);
      seen.add(key);
      // The original sounds already have translations in face.ftl.
      if (!strings.includes('\nlabs-sound-' + slug + ' =')) {
        if (/\b(?:notes?|keys?|bars?|voices?|tracks?|scales?|parts?|rests?|takes?|heads?|pads?)\b/i.test(name) && name.trim().split(/\s+/).length <= 2) {
          lines.push('# Effect preset: ' + about);
        }
        lines.push(key + ' = ' + name);
      }
      lines.push(key + '-about = ' + about);
    }
  }
  return lines.join('\n') + '\n';
}

// The original short recipes are useful starting points. Describe the
// routing from their actual choices so the picker stays in step with SPL.
function explainStart(kind, fields, values) {
  const field = Object.fromEntries(fields.map(row => [row[0], row]));
  const value = id => values[id] ?? field[id][2];
  const choice = id => {
    const options = field[id][3];
    return options[Math.round(value(id) * (options.length - 1) / 100)];
  };
  const parts = fields.filter(([id]) => /^KIND[0-9]+$/.test(id))
    .map(([id]) => ({n:Number(id.slice(4)), label:choice(id)})).filter(p => p.label !== 'Off');
  const chain = list => list.map(p => p.label).join(' → ') || 'dry signal';
  if (kind === 'delay') {
    const time = 0.0625 * 64 ** (value('TIME') / 100);
    const beats = parts.map(({n}) => Number((time * value('POS'+n) / 18.75).toFixed(3)));
    const tone = [1,2,3,4].map(n => choice('COLOUR'+n)).filter(x => x !== 'Off');
    const taps = parts.length === 1 ? 'One tap' : parts.length + ' taps';
    return taps + ' at ' + beats.join(', ') + (beats.length === 1 && beats[0] === 1 ? ' beat.' : ' beats.') +
      (tone.length ? ' The feedback passes through ' + tone.join(' → ') + '.' : '');
  }
  if (kind === 'eq') {
    if (!parts.length) return 'Adjust the bass, middle and treble separately with the three-band isolator.';
    return parts.map(({n,label}) => label + ' at ' + Math.round(20 * 900 ** (value('FREQ'+n)/100)) + ' Hz').join(' → ') + '.';
  }
  if (kind === 'space') {
    const space = choice('SPACE');
    if (!value('TAIL')) return 'Hear only the early reflections. Raise Tail to bring the room back in.';
    const pre = parts.filter(p => ['Early','Diffuser'].includes(p.label));
    const post = parts.filter(p => !pre.includes(p));
    return chain([...pre, {label:space}, ...post]) + '. Adjust Decay to change the length of the tail.';
  }
  if (kind === 'beat') return chain(parts) + '. Trigger mode is ' + choice('WHEN') + '.';
  if (kind === 'pitch') return chain(parts) + '. The pitch guide is set to ' + choice('NOTES') + '.';
  if (kind === 'modulation') return chain(parts) + '. Rate and depth affect the whole chain.';
  if (!parts.length) return values.CEILING ? 'Only the wet ceiling catches peaks.' : 'Both filters are off. Turn either one on to compare it with the dry signal.';
  if (choice('JOIN') === 'Parallel')
    return 'Balance ' + chain(parts.filter(p => p.n % 2)) + ' against ' + chain(parts.filter(p => !(p.n % 2))) + '.';
  if (choice('JOIN') !== 'Series')
    return parts.map(({n,label}) => label + ' on ' + choice('BAND'+n).toLowerCase() + ' frequencies').join(' · ') + '.';
  return parts.length > 1 ? 'Follow the signal from ' + chain(parts) + '.' : 'Hear the ' + parts[0].label + ' stage on its own.';
}

// Keep the manual examples in the same folders as the cards. Select a
// short listening note per task so a guide fits on a phone.
/** @param {string} slug @param {string} name
 * @param {PresetNote[]} presets */
function guide(slug,name,presets) {
  const path='ui/docs/'+slug+'.md';
  const rows=['repair','warm','move','break','space'].map(folder=>{
    const choices=presets.filter(p=>p.folder===folder).reverse();
    const item=choices.find(p=>!p.about.includes(' LU ')) || choices[0];
    if(!item) throw Error(name+' needs a '+folder+' example');
    const title=folder.charAt(0).toUpperCase()+folder.slice(1);
    return '| '+title+' | '+item.name+' | '+item.about+' |';
  });
  const copy=['## Preset folders','',
    'Open the preset name to browse '+presets.length+' presets. Use the arrows to step through sounds while the same phrase plays.','',
    'Table: A starting point in each '+name+' folder','',
    '| Folder | Preset | Listen for |','| --- | --- | --- |',...rows,'',''].join('\n');
  write(path,read(path).replace(/## Preset folders[\s\S]*?(?=\n## |$)/,copy.trimEnd()+'\n'));
}

async function build() {
  let kernels='// Generated from SPL. Verify again before loading.\n';
  for (const [name,source] of Object.entries({ear:detectorSource,
    predict:read('src/stellate88/LabPredict.spl'),
    smooth:read('src/stellate88/LabSmooth.spl')})) {
    const prog=lower(source);
    if(prog.init.some(Boolean) || prog.lines.length) throw Error('Unexpected '+name+' storage');
    kernels+='static constexpr int '+name+'Cost='+prog.cost+';\nstatic constexpr mc::Ins '+name+'Code[]={\n'+
      prog.code.map(([op,d,a,b,imm=0,f=0])=>'    {mc::'+op+','+[d,a,b,f,imm].join(',')+'},').join('\n')+'\n};\n';
  }
  write('src/stellate88/LabKernels.inc',kernels);

  const model = {}, strings = read('ui/locales/en/face.ftl');
  let cpp = '// Generated from libraries/labs by tools/spl_labs.mjs.\n';
  const dir='ui/spl/libraries/labs/';
  const labs=readdirSync(dir).filter(f=>f.endsWith('lab.spl')).map(f=>{
    const [,id,kind,mix,cost]=read(dir+f).match(/^# @lab (\d+) (drive|filter|dynamics|eq|delay|space|modulation|pitch|beat) (\d+) (\d+)/) || [];
    if (!id || !kind || !mix || !cost) throw Error('Missing @lab in '+f);
    return {id:+id,name:f.charAt(0).toUpperCase()+f.slice(1,-4),kind,mix:+mix,cost:+cost};
  }).sort((a,b)=>a.id-b.id);
  let registry='// Generated by tools/spl_labs.mjs. Define LAB before including.\n';
  for (const {id,name,kind,mix,cost} of labs) {
    if (id!==Object.keys(model).length+1) throw Error('Keep lab ids consecutive');
    const slug = name.toLowerCase(), type = name.toUpperCase(), key = slug+'-about';
    const lab = await layout('use "'+slug+'"');
    const {block,stride,count,fields,paths,sources,matrix,solvers,nativeBank,geometry} = lab;
    // lab-presets.spl expand() appends a listening source and optional clock words.
    /** @type {[string, Record<string,number>, number, string, string, unknown?, number[]?][]} */
    const bank = lab.bank;
    if(block!==kind) throw Error('Inconsistent block in '+name);
    /** @type {string[]} */
    const ids = fields.map(f=>f[0]), discrete = fields.map(f=>Array.isArray(f[3]) || f[3]==='index');
    if (new Set(ids).size!==fields.length || fields.length>229 || fields.length<matrix+97) throw Error(name);
    const orders=[0,0,1,5,23][count] ?? (count===8?40319:23);
    registry+='LAB('+type+','+name+','+fields.length+','+cost+','+matrix+','+kind+')\n';
    const about = strings.match(new RegExp('^'+key+' = (.*)$','m'))?.[1];
    if (!about) throw Error('Missing '+key);
    const spectrum=solvers || kind==='eq', echo=kind==='delay';
    const lines = ['# Generated from libraries/labs by tools/spl_labs.mjs', '# @title '+name, '# @insert '+type,
      '# @icon fx:'+type, '# @about '+about, 'effect '+type,
      '  about "'+about+'"','  family '+(kind==='beat'?'movement':solvers?'eq':echo?'echo':kind==='modulation'?'movement':kind),'  faceplate "'+name+'"'];
    if (id>=3) lines.push('  input B optional "Hears"');
    for (const [id,label,v,scale,lo,hi,unit] of fields) {
      lines.push('  knob '+id+' = '+v);
      if (Array.isArray(scale)) {
        lines.push('  control '+id+' "'+label+'" choice 0 '+(scale.length-1)+' ""');
        scale.forEach((s,i)=>lines.push('  mark '+id+' '+Math.round(i*100/(scale.length-1))+' "'+s.slice(0,8)+'"'));
      } else if (scale!=='index') lines.push('  control '+id+' "'+label+'" '+scale+' '+lo+' '+hi+' "'+unit+'"');
    }
    lines.push('  main '+ids[0], '  picture '+(kind==='beat'?'cycle':kind==='pitch'?'notes':spectrum?'filter':echo?'taps':'curve'), '  handle '+ids[kind==='pitch'?2:0]+' across',
      '  handle '+ids[kind==='pitch'?213:kind==='drive'?2:1]+' up', kind==='pitch'?'  live pitch':spectrum?'  live spectrum level':'  live level', '  group "Path" '+ids.slice(4,9).join(' '));
    for (let i=9;i<9+stride*count;i+=stride) lines.push('  group "Part '+(1+(i-9)/stride)+'" '+ids.slice(i,i+stride).join(' '));
    if(kind==='space') lines.push('  group "Space" '+ids.slice(9+stride*count,sources).join(' '));
    lines.push('  group "Movement" '+ids.slice(sources,matrix).join(' '));
    for (let i=matrix;i<matrix+96;i+=24) lines.push('  group "Routes '+(1+(i-matrix)/24)+'" '+ids.slice(i,i+24).join(' '));
    lines.push('  group "Routing" '+ids.slice(matrix+96).join(' '));
    // Declare the native processor before its bank so the SPL reader can
    // apply the Lab count limit and preserve fractional modulation addresses.
    lines.push('  native "'+type+'"');
    for (const [title,values] of nativeBank) {
      const settings = ids.filter(id => Object.hasOwn(values,id)).map(id => id+': '+values[id]);
      lines.push('  preset "'+title+'" {'+settings.join(', ')+'}');
    }
    lines.push('end','');
    write('ui/spl/effects/'+(kind==='eq'?'filter':kind)+'/'+slug+'.spl', lines.join('\n'));
    if (bank.length>100) throw Error(type+' exceeds the native preset limit');
    const presets = bank.map(([name,values,,folder,about,,labClock]) => {
      if (!about || about.startsWith('Up to ')) about = [explainStart(kind, fields, values),about].filter(Boolean).join(' ');
      return {name, folder, about, ...(labClock && {labClock}), values:Object.fromEntries(ids.flatMap((id,k)=>
        Object.hasOwn(values,id)?[[k,values[id]]]:[]))};
    });
    guide(slug,name,presets);
    model[type] = {stride,count,kind,key,mix,cost,orders,sources,matrix,geometry,presets,mixes:bank.map(row=>row[2]<0?mix:row[2]),fields:fields.map((f,i)=>[...f.slice(0,3),+discrete[i]])};
    cpp += 'struct '+name+' {\n    static constexpr Block block = Block::'+kind+';\n    static constexpr int type = INS_'+type+', stride = '+stride+', count = '+count+', sources = '+sources+', matrix = '+matrix+';\n';
    cpp += '    static constexpr float defaults[] = {'+fields.map(f=>Number.isInteger(f[2]) ? f[2] : 'float('+f[2]+')').join(',')+'};\n';
    cpp += '    static constexpr bool discrete[] = {'+discrete.map(Number).join(',')+'};\n';
    cpp += '    static constexpr int last[] = {'+fields.map(([id,,,scale])=>Array.isArray(scale)?scale.length-1:id==='ORDER'?(orders):100).join(',')+'};\n';
    if (kind==='space') {
      for(const [key,length] of Object.entries({walls:8,beats:7,scatter:3,four:4,prices:12,parts:10})) {
        const values=geometry[key], integer=key==='prices'||key==='parts';
        if(values.length!==length || !values.every(integer?Number.isInteger:Number.isFinite)) throw Error(key);
        cpp+='    static constexpr '+(integer?'int':'double')+' '+key+'[] = {'+values.join(',')+'};\n';
      }
    }
    if (kind==='pitch' || kind==='beat') cpp+='    static constexpr int parts[] = {'+geometry.parts.join(',')+'};\n';
    if (kind==='modulation') {
      if (geometry.parts.length!==fields[9][3].length || !geometry.parts.every(Number.isInteger)) throw Error('Modlab prices');
      if(geometry.poles.length!==24 || !geometry.poles.every(v=>Number.isFinite(v) && v>0)) throw Error('Quadrature poles');
      cpp+='    static constexpr double poles[] = {'+geometry.poles.join(',')+'};\n';
      cpp+='    static constexpr int parts[] = {'+geometry.parts.join(',')+'};\n';
    }
    if (solvers) cpp += '    static constexpr int solver[] = {'+solvers.join(',')+'};\n';
    cpp += '    template<class T> static void play(int mode, T& path) {\n        switch (mode) {\n'+
      pathCode(paths).replaceAll(/^case/gm,'        case').replaceAll(/\b([a-z]+)\(/g,'path.$1(')+'\n        }\n    }\n};\n';
  }
  write('ui/locales/en/lab-studies.ftl', presetMessages(model,strings));
  write('src/stellate88/LabRegistry.inc',registry);
  write('src/stellate88/LabPaths.inc',cpp);
  // Only the host defaults and mix percentages travel with the engine.
  // later.mjs puts the sparse settings and listening notes behind the first read.
  const banks=Object.fromEntries(Object.entries(model).map(([id,lab])=>[id,lab.presets]));
  write('ui/os/app/lab-bank.js','// Generated by tools/spl_labs.mjs from the SPL recipes.\nwindow.S88.labBank = '+JSON.stringify(banks,null,0)+';\n');
  for (const lab of Object.values(model)) lab.presets=[];
  write('ui/model.js',read('ui/model.js').replace(/\/\/ SPL LABS BEGIN[\s\S]*?\/\/ SPL LABS END/,
    '// SPL LABS BEGIN (generated by tools/spl_labs.mjs)\nM.LABS = '+JSON.stringify(model,null,0)+';\n// SPL LABS END'));
}
if (process.argv[1]?.endsWith('/spl_labs.mjs')) await build();
