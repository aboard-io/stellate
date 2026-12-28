// Rerunnable source migration and the corresponding raw-copy check. Offsets are Oxc's JS offsets.
// Only follow values in presentation positions. In particular tests, keys and saved values are data.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { parseSync } from 'rolldown/utils';
import { walk } from './l10n-scan.mjs';
import { build, resources } from './l10n-build.mjs';
import { messages } from './l10n.mjs';

const read = f => fs.readFileSync(f,'utf8');
export const slug = s => String(s).replace(/([a-z])([A-Z])/g,'$1-$2').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const key = n => n?.name ?? n?.value;
const name = n => key(n?.property || n);
const prop = (o,k) => o?.properties?.find(p=>key(p.key)===k)?.value;
const literal = n => n?.type==='Literal' && typeof n.value==='string';
const plus = n => n?.type==='BinaryExpression' && n.operator==='+';
const keep = /^(FM|EQ|LFO|VHS|BBD|FIR|II|III|IV|VI|AM|PM|DJ|TV|[A-Z]?\d.*|[^a-z]{0,3}\d[^a-z]{0,3})$/;
export const sentence = s => s!==s.toUpperCase()?s:s.split(' ').map((w,i)=>keep.test(w)?w:i?w.toLowerCase():w.charAt(0)+w.slice(1).toLowerCase()).join(' ');
export const pattern = s => s.replace(/[{}]|^ +| +$|^[.\[*]|\n/g,c=>'{ "'+(c==='\n'?'\\u000A':c)+'" }');
const fields = {label:'l',tip:'t',short:'s',whyNot:'w'};
const field = k => k==='whyNot'?'why-1':k;
const command = id => 'command-'+slug(id);
const source = 'ui/locales/en/';
const skip = /^(?:s88engine|s88fit|later-index|lesson[-s]|tutorial|synthbook-pages)|\/(?:micro-(?:ported|pictures|voices|wasm)|sketches|net-units|spl-catalog|command-graph|gm-table)\.js$/;
const callKinds = {
  say:'notice', toast:'notice', notice:'notice', alert:'notice', confirm:'notice', prompt:'notice',
  Error:'error', TypeError:'error', RangeError:'error', fail:'error', reject:'error', warnUser:'notice',
  fillText:'label', strokeText:'label', createTextNode:'label', button:'label', btn:'label', speak:'spoken',
};
const display = /^(?:label|tip|short|whyNot|title|hint|tooltip|placeholder|aria-label|ariaLabel|aria-description|aria-valuetext|alt|caption|error|message|innerText|textContent|notice|help|why|okText|cancelText|undoLabel|reason|said|refusal|disabledReason|buttonText)$/;
const kindOf = k => /^(aria|speak)/.test(k)?'spoken':/^(help|tooltip|hint)$/.test(k)?'tip':/^(message|error)$/.test(k)?'error':k;
const isScript = f => /^(?:os\/.*|kit\/[^/]+|[^/]+)\.js$/.test(f) && !skip.test(f);
export function scanWords(file,src,add,uses,review) {
  const {program,errors} = parseSync(file,src);
  if(errors.length) throw Error(file+': '+errors[0].message);
  const at = new Map(), changes=[], seen=new Set(), area=slug(path.basename(file,'.js'));
  const text = n=>src.slice(n.start,n.end);
  const starts=[0]; for(const m of src.matchAll(/\n/g)) starts.push(m.index+1);
  const line = n=>{let a=0,b=starts.length;while(b-a>1){const i=(a+b)>>1;if(starts[i]<=n.start)a=i;else b=i;}return a+1;};
  const place = n=>({file,line:line(n)});
  const edit = (n,s,end=n.end)=>changes.push([n.start,end,s]);
  const parents = n=>{const a=[];for(let p=at.get(n);p;p=at.get(p))a.push(p);return a;};
  const variable = p=>p.type==='AssignmentExpression'?name(p.left):p.type==='VariableDeclarator'?name(p.id):null;
  const cmd = p=>literal(prop(p,'id')) && prop(p,'args') && (prop(p,'run')||prop(p,'value')||prop(p,'get')||prop(p,'copyKeys')||prop(p,'when')) ? prop(p,'id').value : null;
  const helpers=new Map();
  walk(program,(n,p)=>{
    at.set(n,p);
    if(/Function/.test(n.type) && n.params?.some(x=>/^(label|tip|whyNot|about)$/.test(x.name))) {
      const k=n.id?.name||variable(p);
      if(k) helpers.set(k,n.params.map(x=>x.name));
    }
  });
  // Preserve arithmetic subexpressions and evaluate interpolations exactly once, in order.
  const choice=x=>x?.type==='ConditionalExpression'&&literal(x.consequent)&&literal(x.alternate);
  function parts(n) {
    if(n.type==='ParenthesizedExpression'&&n.expression.type==='ConditionalExpression')return [n.expression];
    if(literal(n))return [n.value];
    if(n.type==='TemplateLiteral')return n.quasis.flatMap((q,i)=>i?[n.expressions[i-1],q.value.cooked]:[q.value.cooked]);
    if(plus(n)){
      const left=parts(n.left), right=parts(n.right);
      if([...left,...right].some(x=>typeof x==='string'||choice(x)))return left.concat(right);
    }
    return [n];
  }
  function show(n,k,base='',arg=false) {
    if(!n||seen.has(n.start+':'+n.end))return;
    if(n.type==='ParenthesizedExpression'){show(n.expression,k,base,arg);return;}
    if(n.type==='CallExpression'&&n.callee.name==='String'&&!(k==='title'&&(/^(sdk|sdk-builder)$/.test(area)||file.startsWith('os/export/')))){show(n.arguments[0],k,base,arg);return;}
    if(n.type==='ConditionalExpression'){show(n.consequent,k,base,arg);show(n.alternate,k,base,arg);return;}
    if(n.type==='LogicalExpression'){if(n.operator!=='&&')show(n.left,k,base,arg);show(n.right,k,base,arg);return;}
    if(/Function/.test(n.type)) {
      if(n.body.type!=='BlockStatement')show(n.body,k,base);
      else walk(n.body,r=>{if(r.type==='ReturnStatement' && parents(r).find(p=>/Function/.test(p.type))===n)show(r.argument,k,base);});
      return;
    }
    if(n.type==='ArrayExpression'){for(const x of n.elements)show(x,k,base);return;}
    if(n.type==='MemberExpression'&&['ObjectExpression','ParenthesizedExpression'].includes(n.object.type)){
      const obj=n.object.expression||n.object;
      if(obj.properties)for(const q of obj.properties)show(q.value,k,base);
    }
    if(n.type==='MemberExpression' && n.object.type==='ArrayExpression'){show(n.object,k,base);return;}
    const list=parts(n);
    // A lower-case token in a schema, a button key or an existing message table.
    if(literal(n)&&(/^(?:str|num|int|bool|obj|fn|list|any)\??$/.test(n.value)||/^@argument-/.test(n.value)))return;
    if(!base && /^[a-z][a-z0-9_.-]*$/.test(list.filter(x=>typeof x==='string').join('')) &&
        !['spoken','textContent','placeholder'].includes(k) && area!=='perform' &&
        !(/^(label|tip|title)$/.test(k)&&at.get(n)?.type==='Property'&&!/[.-]/.test(n.value)&&!['genres','sdk-builder','spl'].includes(area)))return;
    if(!list.some(x=>typeof x==='string'&&/[a-z]/i.test(x)||choice(x)&&/[a-z]/i.test(x.consequent.value+x.alternate.value)))return;
    if(literal(n)&&(/^(?:#|https?:|data:|image\/|application\/|\w+\/\w+\.\w+$)/.test(n.value)||n.value.includes('\u0000')))return;
    const args=new Map();
    const raw=list.map((x,i)=>{
      if(typeof x==='string')return pattern(x).replace(/^(?:\{ " +" \})|(?:\{ " +" \})$/g,(m,j)=>j===0&&i===0||j+m.length===pattern(x).length&&i===list.length-1?m:m.slice(3,-3)).replace(/^\{ "\." \}/,i?'.':'{ "." }');
      let id=String(name(x)||'value').replace(/[^\w]/g,'');
      if(!/^[a-zA-Z]/.test(id))id='value';
      while(args.has(id))id+='2';
      if(choice(x)){
        args.set(id,'('+text(x.test)+") ? 'yes' : 'no'");
        return '{ $'+id+' ->\n        [yes] '+(pattern(x.consequent.value)||'{ "" }')+'\n       *[no] '+(pattern(x.alternate.value)||'{ "" }')+'\n    }';
      }
      // A JSDoc cast belongs to the expression that follows it.
      const cast=/\/\*\*\s*@type\s*\{[^}]+\}\s*\*\/\s*$/.exec(src.slice(Math.max(0,x.start-120),x.start));
      args.set(id,'String('+(cast?.[0]||'')+text(x)+')');return '{ $'+id+' }';
    }).join('');
    const id=add({...place(n),base:base||'ui-'+area+'-'+slug(raw).split('-').slice(0,6).join('-'),kind:k,raw:(base.startsWith('command-')||file.startsWith('os/app/')&&area!=='args'&&!['EQ_BANDS','ALL_BANDS','STRIP_EQ','groupChoices'].includes(parents(n).map(variable).find(Boolean)))&&k==='label'&&literal(n)?sentence(raw):raw});
    seen.add(n.start+':'+n.end);
    if(arg && !args.size)edit(n,"'@"+id+"'");
    else edit(n,"S88L10n.t('"+id+"'"+(args.size?', { '+[...args].map(([a,v])=>a+': '+v).join(', ')+' }':'')+')');
  }
  walk(program,(n,p)=>{
    if(changes.length && n.start>=changes.at(-1)[0] && n.end<=changes.at(-1)[1])return;
    if(n.type==='ObjectExpression' && cmd(n)){
      const base=command(cmd(n)), codes=[], selected=[];
      for(const q of n.properties){
        const k=key(q.key);
        if(!Object.hasOwn(fields,k)||!literal(q.value)||!q.value.value)continue;
        const id=base+'-'+field(k), value=q.value.value;
        if(k==='short' && value===prop(n,'label')?.value)codes.push('L');
        else {
          add({...place(q),base,kind:field(k),fixed:id,raw:pattern(k==='label'||k==='short'?sentence(value):value)});
          codes.push(fields[k]);
        }
        selected.push(q);seen.add(q.value.start+':'+q.value.end);
      }
      if(selected.length){
        const old=prop(n,'copyKeys');
        if(old)edit(old,"'"+old.value+codes.join('')+"'");
        for(const q of selected){
          if(!old&&q===selected[0])edit(q,"copyKeys: '"+codes.join('')+"'");
          else edit(q,'',q.end+(/^\s*,[ \t]*/.exec(src.slice(q.end))?.[0].length||0));
        }
      }
      const keys=prop(n,'copyKeys');
      if(keys)for(const [k,c] of Object.entries(fields))if(keys.value.includes(c))uses.push({...place(keys),id:base+'-'+field(k),keys:[]});
    }
    if(n.type==='FunctionDeclaration'&&/(?:Problem|Wrong|Refusal)$/.test(n.id?.name))show(n,'reason');
    if(n.type==='VariableDeclarator'){
      const v=n.id.name;
      if(/(?:Problem|Wrong|Refusal)$/.test(v)||/^NO_[A-Z_]+$/.test(v)&&plus(n.init))show(n.init,'reason');
      if(area==='arrange'&&['line','compact'].includes(v)&&parents(n).some(x=>variable(x)==='sceneGuide'))show(n.init,'notice');
      if(area==='looper'&&['due','span'].includes(v))show(n.init,'label');
      if(area==='spl-test'&&v==='NOTHING'||area==='spl'&&['reserved','un','commandCheck'].includes(v)||area==='spl-editor'&&v==='noCommands')show(n.init,'error');
      if(area==='model-from'&&['screen','first'].includes(v))show(n.init,'reason');
      if(area==='fm'&&v==='t')show(n.init,'notice');
    }
    if(n.type==='FunctionDeclaration'&&area==='spl-editor'&&n.id?.name==='callHint')show(n,'tip');
    if(n.type==='FunctionDeclaration'&&area==='micro'&&['formulaNodes','openFormulas','flatten'].includes(n.id?.name))show(n,'reason');
    if(n.type==='FunctionDeclaration' && area==='micro-frame' && n.id?.name==='verifyFrames')show(n,'reason');
    if(n.type==='Property'&&!n.computed){
      const k=key(n.key), v=n.value;
      if(key(at.get(p)?.key)==='args')return;
      if(k==='about'&&/^(surface|surface-places|browse)$/.test(area))show(v,'tip');
      if(area==='spl-test'&&['want','got','note'].includes(k))show(v,'error');
      if(k==='head'&&file.startsWith('os/app/')&&['path','chords'].includes(area))show(v,'title');
      if(area==='arrange'&&k==='line'&&prop(p,'tip'))show(v,'notice');
      if(area==='genre-spl'&&k==='words'&&v.elements)show(v.elements[0],'tip');
      if(display.test(k)||/^(about|says|summary|screen)$/.test(k)&&file.startsWith('os/')||/^(text|ok|cancel)$/.test(k)&& (prop(p,'title')||prop(p,'label')||prop(p,'icon')||prop(p,'prompt'))){
        if(k==='label' && literal(v) && prop(p,'insert')?.value===v.value)return;
        const c=cmd(p);
        const about=area==='args'&&k==='tip';
        show(v,kindOf(field(k)),c?command(c):about?'argument-'+slug(key(at.get(p)?.key)||variable(at.get(p))||'shared'):'',about);
      }
    }
    if(n.type==='AssignmentExpression' && display.test(name(n.left)))show(n.right,kindOf(name(n.left)));
    if(n.type==='VariableDeclarator' && /^(label|tip|title|hint|tooltip|placeholder|whyNot|message)$/.test(n.id.name))show(n.init,kindOf(n.id.name));
    if(n.type==='CallExpression'||n.type==='NewExpression'){
      const fn=name(n.callee), a=n.arguments, first=a[0];
      if(area==='faults'&&literal(first)&&first.value.startsWith('ui-faults-'))uses.push({...place(n),id:first.value,keys:a[1].properties.map(p=>key(p.key))});
      if(fn==='t' && name(n.callee.object)==='S88L10n' && literal(first))uses.push({...place(n),id:first.value,keys:a[1]?.properties?.map(p=>key(p.key))||[]});
      if(fn==='say' && area==='world')return;
      if(area==='commands'&&fn==='push'&&name(n.callee.object)==='out'){
        const owner=parents(n).map(variable).find(Boolean);
        if(['lint','checkArgs','needsOf'].includes(owner))show(first,owner==='needsOf'?'reason':'error');
      }
      if(area==='commands'&&fn==='error')show(first,'error');
      if(area==='spl-test'&&fn==='stop'||area==='spl'&&fn==='name')show(a[1],'error');
      if(area==='genres'&&fn==='tell')show(first,'notice');
      if(['Error','TypeError','RangeError'].includes(fn)&&literal(first)&&/^[a-z]+$/.test(first.value)&&!['cancelled','latency','media','watch','song','id','size'].includes(first.value))show(first,'error','ui-'+area+'-'+slug(first.value));
      if(fn==='mark'&&file.startsWith('os/music/')&&/^(harmony|bassline|drums|counterpoint)$/.test(area))
        show(a[area==='bassline'||area==='drums'?2:3],'reason');
      // Earlier passes can expose a fallback or conditional inside a placeholder.
      if(fn==='String'&&p.type==='Property'&&first&&/['"][A-Za-z]+ [A-Za-z]/.test(text(first))){
        const call=at.get(at.get(p)), id=call?.arguments?.[0]?.value;
        if(name(call?.callee)==='t'&&/^(command|ui|argument)-/.test(id)&&!text(first).includes('S88L10n.t('))
          show(first,/-tip\b/.test(id)?'tip':/-label\b/.test(id)?'label':'notice');
      }
      if(/^(dispatch|gather)$/.test(fn)&&name(n.callee.object)==='Doc')show(a[1],'label');
      if(fn==='push'&&area==='repl-engine'&&n.callee.type==='Identifier'&&first?.value!=='in')show(a[1],first?.value==='err'?'error':'notice');
      if(fn==='setAttribute'&&display.test(first?.value))show(a[1],kindOf(first.value));
      if(area==='args' && /^(say|index|num|word|flag|pick)$/.test(fn)){
        show(a[fn==='index'?2:0],'tip','argument-'+slug(key(p.key)||variable(p)||'shared'),true);
        if(fn==='pick')show(a[1],'label');
      } else if(Object.hasOwn(callKinds,fn))show(first,callKinds[fn]);
      if(/^(bad|spErr|checkWidget|assert|ensure|insist)$/.test(fn))show(a[1],'error');
      if(fn==='need'&&name(n.callee.object)==='C')show(a[2],'reason');
      if(fn==='err'||fn==='no'&&area==='tuning-line')show(first,'error');
      if(fn==='requireEdit')show(a[1],'error');
      if(fn==='q_'&&area==='model')show(a[1],'label');
      if(/^(h|el|element|node)$/.test(fn)&&literal(first)&&/^(button|div|span|p|b|h[1-6]|label|option|strong|small|i|li|a)$/.test(first.value))
        for(const x of a.slice(2))show(x,'label');
      if(/^(append|prepend|replaceChildren)$/.test(fn))for(const x of a)show(x,'label');
      if(helpers.has(fn))helpers.get(fn).forEach((k,i)=>{if(/^(label|tip|whyNot|about)$/.test(k))show(a[i],field(k),literal(first)&&first.value.includes('.')?'ui-'+area+'-'+slug(first.value):'');});
    }
    if(!literal(n)||p.key===n||p.type==='MemberExpression'||p.type==='SwitchCase'||p.type==='BinaryExpression'&&!plus(p)||seen.has(n.start+':'+n.end))return;
    if(/^@argument-[a-z0-9]/.test(n.value)){uses.push({...place(n),id:n.value.slice(1),keys:[]});return;}
    const up=parents(n), table=up.map(variable).find(Boolean), i=p.elements?.indexOf(n);
    if(area==='args'&&p.type==='VariableDeclarator'&&n.value.includes(' '))show(n,'tip','argument-'+slug(table));
    if(area==='shelf'&&table==='TREE'&&key(p.key)==='name')show(n,'label');
    if(area==='arrange'&&table==='VIEWS'&&(i===0||i===2))show(n,i?'tip':'label');
    if(area==='files'&&table==='INITS'&&(i===0||i===2))show(n,i?'tip':'label');
    if(area==='driver'&&table==='DRV_KEYS')show(n,'tip');
    if(area==='shelf'&&table==='TREE'&&i===1)show(n,'label');
    if(area==='repl-engine'&&table==='VIEW_SPECS'&&i===1)show(n,'tip');
    if(area==='tape-air'&&table==='kinds'&&(i===2||i===4))show(n,i===2?'label':'reason');
    if(area==='pages'&&table==='PAGES'&&(i===1||i===3))show(n,i===1?'label':'tip',command('go.'+p.elements[0].value));
    if(i>=0&&p.elements.length>=2&&up[1]?.type==='ArrayExpression'&&file.startsWith('os/')){
      const container=up[2]?.type==='ParenthesizedExpression'?up[3]:up[2];
      const map=at.get(container);
      const binding=map?.arguments?.[0]?.params?.[0]?.elements;
      const what=binding?.[i]?.name;
      if(name(container)==='map'&&/^(label|short|tip|whyNot|about)$/.test(what))show(n,field(what));
    }
    if(area==='voice'&&table==='ABOUT')show(n,'tip');
    if(area==='perform'&&table==='PERF'&&key(p.key)==='name')show(n,'label');
    const slots=({sound:{OPF:[0,5],PF:[0,5]},voice:{NUMS:[2,4,3],VFIELDS:[1,2]},fm:{OP6:[0,1],OP4:[0,1],G4:[0,1],G6:[0,1]},mix:{MIXV:[1,3,2]}})[area]?.[table];
    if(slots?.includes(i))show(n,['label','tip','short'][slots.indexOf(i)]);
    if(!/^(?:course|console-teach|drone-voices)$/.test(area)&&(/(?:Problem|Status|Issue|Hint|Error|Why|Refusal|Notice|Tip|Message|Title|Label)$/i.test(table)||/^(why|whyNot|problem|error|hint|reason|notice|help|tip)$/.test(table))&&/^[A-Z].* [a-zA-Z]/.test(n.value)){
      const outer=[n,...up].find(x=>!plus(at.get(x)));
      if(!up.some(x=>x.type==='CallExpression'&&['t','msg','includes','test','match','replace','split','has','indexOf'].includes(name(x.callee)))) show(outer,'reason');
    }
    if(file.startsWith('os/app/')&&p.type==='VariableDeclarator'&&/^(?:NO[A-Z]*|SILENT|EMPTY|WHY|FULL|MISSING|OFF|ABSENT|NEED|HELP|HINT|ERROR|NONE|CLOSED|BUSY|FAILED|BROWSER|DISABLED)(?:_|$)/.test(table)&&/ /.test(n.value))show(n,'reason');
    if(/(?:^|_)TIP(?:S|_0)?$/.test(table)&&(/^(Property|ArrayExpression|VariableDeclarator|AssignmentExpression)$/.test(p.type)))show(n,'tip');
    if(area==='defs'&&table==='MANGLE_DEFS'&&i===1&&p.elements.length===6&&key(up[2]?.key)==='p')show(n,'label');
    if(area==='film-cut'&&table==='FX'&&p.type==='Property'&&/^(name|group|a|b)$/.test(key(p.key)))show(n,'label');
    if(area==='film-cut'&&table==='GRADE'&&i===1)show(n,'label');
    if(area==='chords'&&['KEY_MOVES','WALKS'].includes(table)&&p.type==='Property')show(n,'label');
    if(area==='motion'&&['CAM','LIGHT'].includes(table)&&i===0)show(n,'label');
    if(area==='motion'&&i===1&&p.elements[0]?.value===0&&/ /.test(n.value))show(n,'tip');
    if(area==='audio'&&table==='CLIPF'&&i===0)show(n,'short');
    if(area==='audio'&&table==='CLIPF'&&i===5)show(n,'tip');
    if(area==='spl'&&['studioFields','studioHints'].includes(table)&&p.type==='Property')show(n,'tip');
    if(area==='driver'&&(table==='FLAGS'&&i===2||i>=0&&/ /.test(n.value)&&up.some(x=>key(x.key)==='tip')))show(n,'tip');
    if(area==='fm'&&(table==='X4'&&key(up[1]?.key)!=='list'&&up[1].type==='ArrayExpression'&&up[2].type!=='ArrayExpression'||key(up[1]?.key)==='p')&&(i===0||i===1))show(n,i===0?'short':'tip');
    if(area==='atlas-page'&&table==='LAYERS'&&i===1)show(n,'tip');
    if(area==='mix'&&table==='MIXB'&&(i===1||i===3))show(n,i===1?'label':'tip',command('mix.'+p.elements[0].value));
    if(area==='mix'&&table==='STRIP_EQ'&&i===1 || area==='desk'&&['EQ_BANDS','ALL_BANDS'].includes(table)&&i>0)show(n,i===1&&area==='desk'?'short':'label');
    if(area==='desk'&&table==='groupChoices'&&i===0)show(n,'label');
    if(file.startsWith('os/music/')&&table==='RULES'&&p.type==='Property'&&/^(harmony|bassline|drums|counterpoint)$/.test(area))show(n,'tip','ui-'+area+'-rule-'+slug(key(p.key)));
    if(area==='model'){
      if(table==='ARTICULATIONS'&&i===1 || table==='EQ_PARAMS'&&key(p.key)==='name')show(n,'label');
      if(table==='KINDS'&&key(up[2]?.key)==='fields'&&(i===1||i===2))show(n,i===1?'label':'tip');
      if(table==='FILTER_LIB'&&i>=3)show(n,'tip');
      if(table==='FX_PARAMS'&&i>=0)show(n,'label');
    }
    if(i>0&&literal(p.elements[0])&&/^[a-zA-Z]+\.[a-zA-Z]/.test(p.elements[0].value)&&file.startsWith('os/app/')&&p.elements.some(x=>literal(x)&&/[a-z] [a-z]/.test(x.value)) && !['course','console-teach','rooms'].includes(area)){
      if(/^[A-Z][a-z].* /.test(n.value))show(n,'tip',command(p.elements[0].value));
      else if(/^[A-Z][A-Z ]+$/.test(n.value))show(n,'label',command(p.elements[0].value));
    }
    // Prose passed through utility functions and tables without a named field.
    // Do not rewrite identifiers, comparison operands, scripts, saved names or lesson content.
    if(!seen.has(n.start+':'+n.end)&&!/^(?:course|console-teach|rooms|lesson|model|stellate|drone-tunings|piano-books|kit\/course|genre-slider|room-|synthbook|learn-|fit-guess|library-|sound-kinds)/.test(area)&&
        !file.startsWith('os/export/')&&!/^(?:genre-picks|kit|course|settings|menu|scales|note-score|solid-lib|world|theory|schema|phonemes-i18n|spl-test|spl-game|tape-path|spl-catalog|lib|rules|state|spl-editor)$/.test(area)&&
        !/^(?:name|id|example|syntax|noIcon|key|class|kind|group|src|type|style|font|path|role|cat|icon|shelf|pattern|do|code|text|score|script)$/.test(key(p.key))&&
        !up.some(x=>x.type==='CallExpression'&&/^(?:t|msg|includes|has|test|match|replace|split|join|startsWith|indexOf|endsWith|register|defineProperty|addEventListener|load|require|log|warn|info|presetNamed|patchFrom)$/.test(name(x.callee)))&&
        !/[<>\n]/.test(n.value)&&/^[A-Z][a-z]+[ ,][a-zA-Z].*[ a-z][a-z]/.test(n.value)){
      let outer=n;
      while(plus(at.get(outer)))outer=at.get(outer);
      if(!seen.has(outer.start+':'+outer.end)&&!up.some(x=>x.type==='BinaryExpression'&&/^(?:===?|!==?)$/.test(x.operator)))
        show(outer, /(?:wrong|refus|error|issue|why|need|problem)/i.test(table)?'reason':i>=0?'tip':'notice');
    }
    if(review && !seen.has(n.start+':'+n.end)&&!/^use strict$/.test(n.value)&&/\b[a-zA-Z]{2,} [a-zA-Z]{2,}/.test(n.value)&&!/[<>\n]/.test(n.value))
      review.push([file,line(n),table,key(p.key)??name(p.callee)??p.type,n.value].join('\t'));
  });
  // Outer replacements own their children. A second pass can inspect interpolated expressions.
  changes.sort((a,b)=>a[0]-b[0]||b[1]-a[1]);
  let out='',end=0;
  for(const [i,j,s] of changes)if(i>=end){out+=src.slice(end,i)+s;end=j;}
  // A removed final field can leave an indented blank line or padding after a comma.
  const result=out+src.slice(end);
  if(!changes.length)return src;
  const previous=new Set(src.split('\n'));
  return result.split('\n').map(s=>previous.has(s)?s:s.trimEnd()).join('\n');
}

// SPL face declarations have a fixed grammar. Replace quoted display operands only,
// leaving unit symbols, variable names, presets and the program itself untouched.
function effects(file,src,add,uses){
  const prefix='effect-'+slug(file.split('/').pop().slice(0,-4));
  let group=0;
  return src.split('\n').map((row,i)=>{
    const m=/^\s*(control|switch|mark|group|faceplate|input)\s+([^"]*)"/i.exec(row);
    if(!m)return row;
    const kind=m[1].toLowerCase(), knob=slug(m[2]), mark=kind==='mark';
    const base=prefix+'-'+(knob||kind)+(kind==='group'?'-'+(++group):'');
    const quotes=[...row.matchAll(/"([^"]*)"/g)];
    return row.replace(/"([^"]*)"/g,(all,value,index)=>{
      const pos=quotes.findIndex(x=>x.index===index);
      if(!value||pos!==0&&(!/^(control|switch)$/.test(kind)||pos!==quotes.length-1||pos===1&&/\s(linear|exp|steps|choice|powers)\s/i.test(row)))return all;
      const where={file,line:i+1}, role=pos?'tip':mark?'mark':kind==='faceplate'?'title':'label';
      if(value.startsWith('@effect-')){uses.push({...where,id:value.slice(1),keys:[]});return all;}
      const id=add({...where,kind:role,base,raw:pattern(value)});
      return '"@'+id+'"';
    });
  }).join('\n');
}

export function collect(write=false) {
  const en=messages(resources().en.files), added=new Map(), found=[],uses=[],review=[], edits=new Map();
  const add=x=>{
    let id=x.fixed||x.base+'-'+x.kind, stem=id;
    for(let i=2;en.has(id)||added.has(id);i++){
      if(added.get(id)?.raw===x.raw||en.get(id)?.pattern===x.raw)break;
      if(x.fixed)throw Error(x.file+':'+x.line+' conflicting '+id);
      id=(x.kind==='why-1'?stem.slice(0,-2):stem)+'-'+i;
    }
    found.push({...x,id});
    if(!en.has(id))added.set(id,x);
    return id;
  };
  const all=fs.readdirSync('ui',{recursive:true}).sort();
  for(const file of all.filter(f=>/^spl\/(effects|faces|mangles|clip-mangles)\/.*\.spl$/.test(f))){
    const src=read('ui/'+file),out=effects(file,src,add,uses);
    if(out!==src)edits.set('ui/'+file,out);
  }
  for(const m of read('ui/os/core/net-units.js').matchAll(/"(unit-[\w-]+-tip)"/g))uses.push({file:'os/core/net-units.js',line:1,id:m[1],keys:[]});
  for(const file of all.filter(isScript)){
    const src=read('ui/'+file);
    let out=src;
    // Interpolations can contain further display branches. Finish them on the
    // same invocation, retaining only the final file's review locations.
    for(let pass=0;;pass++){
      const n=uses.length, r=review.length;
      const next=scanWords(file,out,add,uses,review);
      if(!write||next===out){out=next;break;}
      if(pass===6)throw Error(file+' migration did not settle');
      uses.length=n; review.length=r;
      out=next;
    }
    if(out!==src)edits.set('ui/'+file,out);
  }
  fs.mkdirSync('build/review',{recursive:true});
  if(write||process.argv.includes('--review')){
    fs.writeFileSync('build/review/remaining.tsv',review.join('\n')+'\n');
    fs.writeFileSync('build/review/migration.tsv',found.map(x=>[x.file,x.line,x.kind,x.id,JSON.stringify(x.raw)].join('\t')+'\n').join(''));
  }
  if(write){
    const groups=new Map();
    for(const [id,x] of added){
      const file=source+(/^(command-|argument-)/.test(id)?'commands':'controls')+'.ftl';
      const row='# ui/'+x.file+':'+x.line+' '+x.kind+'\n'+id+' = '+x.raw+'\n';
      groups.set(file,(groups.get(file)||'')+row);
    }
    for(const [f,v] of edits){
      if(f.endsWith('.spl'))continue;
      const err=parseSync(f,v).errors;
      if(err.length)throw Error(f+' '+err[0].message);
    }
    messages([...resources().en.files,...groups.values()]);
    for(const [file,s] of groups)fs.appendFileSync(file,'\n'+s);
    for(const [file,s] of edits)fs.writeFileSync(file,s);
    build();
  }
  return {found,uses};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const write=!process.argv.includes('--review');
  if(write)execFileSync(process.execPath,['tools/net_units.mjs','--write'],{stdio:'inherit'});
  const {found}=collect(write);
  console.log(found.length,Object.entries(Object.groupBy(found,x=>x.kind)).map(([k,v])=>[k,v.length]));
}
