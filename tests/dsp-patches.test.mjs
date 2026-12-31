// Read each graph through Script and independently through its menu entry.
// The two routes must leave the same editable board and verified chip code.
import assert from 'node:assert/strict';
import { splNames, splRead } from '../tools/spl_files.mjs';
import { patchSource } from './dsp-fixtures.mjs';
import { boot } from './headless.js';

const H=boot();
await H.ready;
const {S88App:A,S88Micro:MC,S88C:C}=window;
await C.exec('song.init',{}, {confirmed:true});
const scripts=new Map();
for (const [dir,prefix] of [['effects','patch-'],['studios','tool-']]) {
  for (const file of splNames(dir).filter(x=>x.startsWith(prefix)).map(x=>x+'.spl')) {
    const src=splRead(dir,file.slice(0,-4));
    const parsed=A.splInspect(src);
    assert(parsed.ok,file+' '+parsed.error);
    H.U.spl.src=src;
    const result=await A.splRun(src);
    assert(result.ok,file+' '+result.error);
    const program=H.M.song.micro.at(-1);
    assert.equal(program.tool,'MUSIC EFFECT');
    const slot=Number(/^# @patch (\d+)/m.exec(src)?.[1]);
    const patch=dir==='effects'?A.DESIGN_FACTORY[slot-1]:A.studioPatches[program.name];
    assert.equal(patch.name,program.name);
    assert.equal(program.about,patch.about);
    assert.deepEqual(program.graph,MC.patch(patch));
    assert(MC.verify(program).ok && !program.error);
    const exported=A.designText(program);
    assert.match(exported,/^design\.dsp /m);
    assert.match(A.splOpenHint(dir+'/'+file,src),/patch in Music Effect Design/);
    const reapplied=await A.designFromText(exported);
    assert(reapplied.ok,file+' '+reapplied.error);
    assert.deepEqual(H.M.song.micro.at(-1).graph,program.graph,file);
    assert.deepEqual(H.M.song.micro.at(-1).code,program.code,file);
    H.undo();
    scripts.set(file,{src,program});
    H.undo();
    assert.equal(H.M.song.micro?.length || 0,0);
    if (dir!=='effects') continue;
    C.exec('design.tool',{value:2});
    C.exec('design.new',{factory:slot-1});
    const board=H.M.song.micro.at(-1);
    assert.deepEqual(board.graph,program.graph);
    assert.deepEqual(board.code,program.code);
    assert.notEqual(board.graph.nodes[0].p,program.graph.nodes[0].p);
    H.undo();
  }
}
assert.equal(scripts.size,A.DESIGN_FACTORY.length+Object.keys(A.studioPatches).length);
const src = patchSource('patch-auto-wah');
assert.ok(A.splInspect(src).ok);
assert.match(A.splCallHint(src,src.indexOf('"LOWPASS"')),/LOWPASS.*hz, q/);
assert.match(A.splCallHint(src,src.indexOf('] wires=[')+12),/in.L to env.in.*cycles/);
/** @type {[string, string, RegExp][]} */
const errors = [
  ['"LOWPASS"','"BAD"',/Unknown DSP node/],
  ['"q": 4','"qq": 4',/has no qq/],
  ['"q": 4','"q": 88',/between 0.1 and 40/],
  ['"env", "in"','"missing", "in"',/unknown node/],
  ['"env", "in"','"env", "out"',/cannot use env.out/],
  ['"out", "R"','"out", 0',/second cable/]
];
for (const [before,after,msg] of errors) {
  const changed=src.replace(before,after);
  const line=src.slice(0,src.indexOf(before)).split('\n').length;
  const result=A.splInspect(changed);
  assert.equal(result.ok,false,after);
  assert.equal(result.line,line);
  assert.match(result.error,msg);
  const run=await A.splRun(changed);
  assert.equal(run.cmds,0);
  assert.equal(run.line,line);
  assert.equal(run.error,result.error);
}
console.log(scripts.size+' DSP scripts match their menu graphs. Node and wire hints, row diagnostics and Undo passed.');
