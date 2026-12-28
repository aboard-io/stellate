// A JSON table with one row per pattern (an attribute is a pattern too).
// Reparse the edited files in memory before writing any of them. Keep comments,
// indentation and all the original bytes outside the edited spans.
import fs from 'node:fs';
import { parse, Visitor } from '@fluent/syntax';
import { build } from './l10n-build.mjs';
import { inventory } from './l10n-scan.mjs';
import { collect } from './words-in.mjs';
import { messages } from './l10n.mjs';

const dir='ui/locales/en/';
const files=new Map(fs.readdirSync(dir).filter(f=>f.endsWith('.ftl')).sort().map(f=>[f,fs.readFileSync(dir+f,'utf8')]));
const fail = s=>{throw Error(s);};
const mode=process.argv[2]||'export';
const path=process.argv[3]||'build/review/words.json';
const writing=mode==='import'||mode==='--import';
const locations=new Map();
if(!writing){
  for(const {id,file,line} of [...inventory().uses,...collect().uses]){
    if(!locations.has(id))locations.set(id,new Set());
    locations.get(id).add((file.startsWith('plugins/')?'':'ui/')+file+':'+line);
  }
}
function kind(id,info){
  const s=id+' '+info;
  const role=/^ui\/.*?:\d+ (\S+)$/.exec(info)?.[1];
  if(role)return /^(why|reason|error)/.test(role)?'reason':/^(tip|about|hint|tooltip|help)$/.test(role)?'tip':/^(notice|said|says)$/.test(role)?'notice':role==='spoken'?'spoken':'label';
  if(/aria|spoken|speak/.test(s))return 'spoken';
  if(/-(?:why|reason|error)\b| (?:error|reason|why)\b/.test(s))return 'reason';
  if(/-(?:tip|about|help|hint|doc|tooltip)\b|\.title| (?:about|tip)\b/.test(s))return 'tip';
  if(/-(?:notice|warning|said|saved|removed|failed|done|copied|busy)\b/.test(s))return 'notice';
  return 'label';
}
function rows(input){
  const result=new Map();
  for(const [file,s] of input){
    const doc=parse(s);
    for(const e of doc.body){
      if(e.type==='Junk')fail(file+' invalid Fluent '+e.content.slice(0,90));
      if(!e.id)continue;
      const parent=(e.type==='Term'?'-':'')+e.id.name;
      for(const [id,v] of [[parent,e.value],...e.attributes.map(a=>[parent+'.'+a.id.name,a.value])]){
        if(!v)continue;
        // Preset and whole-table names are supplied by the libraries.
        if(/^tablething-(?:start-|.*-preset-\d+$)/.test(id))continue;
        if(result.has(id))fail('Duplicate '+id);
        const text=s.slice(v.span.start,v.span.end), info=e.comment?.content||'';
        const used=locations.get(parent);
        const where=used?[...used].join(', '):info||file;
        const max=id.startsWith('effect-')?(/-tip$/.test(id)?140:/-mark$/.test(id)?8:/-title$/.test(id)?24:16):
          id.startsWith('transition-')?180:Number(/(?:max(?:imum)?\s+)?(\d+) (?:characters|letters)\b/i.exec(info)?.[1])||null;
        const signature=[],vars=new Set();
        class Check extends Visitor{
          visitVariableReference(x){vars.add(x.id.name);}
          visitTermReference(x){signature.push('-'+x.id.name+(x.attribute?'.'+x.attribute.name:''));this.genericVisit(x);}
          visitMessageReference(x){signature.push(x.id.name+(x.attribute?'.'+x.attribute.name:''));}
          visitSelectExpression(x){
            signature.push(JSON.stringify([x.selector.id?.name,x.variants.map(a=>(a.default?'*':'')+(a.key.name??a.key.value)).sort()]));
            this.genericVisit(x);
          }
        }
        new Check().visit(v);
        result.set(id,{file,span:v.span,signature:JSON.stringify([signature.sort(),[...vars].sort()]),row:{id,text,where,kind:kind(id,info),max}});
      }
    }
  }
  return result;
}
const old=rows(files);
if(writing){
  const edits=new Map(),table=JSON.parse(fs.readFileSync(path,'utf8')),seen=new Set();
  for(const {id,text} of table){
    const entry=old.get(id);
    if(!entry||seen.has(id)||typeof text!=='string'||!text.trim())fail('Invalid, blank or duplicate row '+id);
    seen.add(id);
    const {file,span,row}=entry;
    if(text===row.text)continue;
    if(row.max&&text.length>row.max)fail(id+' exceeds '+row.max+' characters');
    if(id.startsWith('effect-')&&/["#\n\r]/.test(text))fail(id+' invalid in an SPL control');
    if(!edits.has(file))edits.set(file,[]);
    edits.get(file).push({span,text});
  }
  if(old.size!==seen.size)fail('Missing '+[...old.keys()].find(k=>!seen.has(k)));
  for(const [file,list] of edits){
    let s=files.get(file);
    for(const {span,text} of list.sort((a,b)=>b.span.start-a.span.start))s=s.slice(0,span.start)+text+s.slice(span.end);
    files.set(file,s);
  }
  const next=rows(files);
  if(next.size!==old.size)fail('Changed message inventory');
  for(const [id,x] of old)if(x.signature!==next.get(id)?.signature)fail(id+' changed variables, references, terms or variants');
  for(const {id,text} of table)if(next.get(id).row.text!==text)fail(id+' contains extra syntax or whitespace');
  messages([...files.values()]);
  for(const file of edits.keys())fs.writeFileSync(dir+file,files.get(file));
  if(edits.size)build();
  console.log('Validated '+old.size+' patterns. Changed '+edits.size+' files.');
}else{
  if(!['export','--export'].includes(mode))fail('Use export or import followed by a JSON filename');
  fs.mkdirSync('build/review',{recursive:true});
  fs.writeFileSync(path,'[\n'+[...old.values()].map(x=>JSON.stringify(x.row)).join(',\n')+'\n]\n');
  console.log(old.size+' patterns in '+path);
}
