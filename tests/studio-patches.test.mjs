// The Studio menu, Script and the live insert must open the same editable
// DSP patch. None of those edits should change the next copy of the tool.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';

const H=createRequire(import.meta.url)('./ui/harness.js').boot();
await H.ready;
const {S88App:A,S88C:C,S88Micro:MC,S88Pix:X,S88Spl:S}=window;
const dir=new URL('../ui/spl/studios/',import.meta.url);
const sources=new Map();
for (const file of readdirSync(dir).filter(f=>/^tool-.*\.spl$/.test(f))) {
  const source=readFileSync(new URL(file,dir),'utf8'), parsed=S.parse(source);
  assert(parsed.ok,file+' '+parsed.error);
  const patch=X.literalArgs(parsed.prog.find(s=>s.id==='design.dsp').args);
  assert(!sources.has(patch.name),patch.name);
  sources.set(patch.name,{patch,tip:S.metadata(source).about});
}
await C.exec('song.init',{},{confirmed:true});
for (const [card,studio] of A.STUDIOS.entries()) {
  const guide=A.editorStudios.find(item=>item.id===studio.id);
  assert.deepEqual(studio.tools.map(t=>t.name),guide.tools.map(t=>t.name));
  for (const [tool,entry] of studio.tools.entries()) {
    const {name}=entry, {patch,tip}=sources.get(name);
    sources.delete(name);
    const expected=MC.patch(patch);
    assert.equal(entry.tip,tip);
    const draft=A.studioGraph(entry);
    assert.deepEqual(draft,expected,name);
    draft.nodes[0].p.edited=1;
    draft.wires[0].to='changed';
    draft.defaults[0]=-1;
    C.exec('design.studio',{card,tool});
    const program=H.M.song.micro.at(-1);
    assert.equal(program.name,name);
    assert.deepEqual(program.graph,expected,name);
    assert.deepEqual(program.code,MC.compile(expected,name).prog.code,name);
    C.exec('studio.put',{name,t:0});
    const insert=A.inserts(H.M.song.tracks[0])[0];
    assert.equal(H.M.song.micro[insert.prog],program,name+' reuses the unedited design');
    assert.deepEqual(insert.p,patch.defaults,name);
    H.V.undo();
    assert.equal(A.inserts(H.M.song.tracks[0]).length,0);
  }
}
assert.deepEqual([...sources.keys()],[],'every studio patch appears on a card');
console.log('Studio tools match their SPL, keep independent graph copies and install with their defaults.');
