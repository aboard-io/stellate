import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { layout } from '../tools/spl_labs.mjs';
const require = createRequire(import.meta.url);
const H = require('./headless.js').boot();
await H.ready;
for (const file of ['fx-shapes','fx-labs','fx-face']) require('../ui/kit/'+file+'.js');
const { S88:M, S88Labs:B, S88FxFace:F } = window;
for (const type of Object.keys(M.LABS)) {
  const x=M.insert({type}), sheet=F.sheetOf(x,M.song);
  // Read the compiled face back through the actual picker. In particular,
  // fractional destinations such as 48.25 must survive preset parsing.
  const {bank,fields} = await layout('use "' + type.toLowerCase() + '"');
  assert.equal(sheet.presets.length, bank.length, type);
  for (const [i,[name,settings]] of bank.entries()) {
    const recipe = sheet.presets[i];
    assert.equal(recipe.name,name);
    const values = Object.fromEntries(fields.flatMap(([id],k) =>
      Object.hasOwn(settings,id) ? [[k,settings[id]]] : []));
    assert.deepEqual(recipe.values,values,type+' '+name);
  }
  assert.deepEqual(sheet.out,[0,1,2,3]);
  assert.equal(sheet.params.length,x.p.length);
  const picks=Object.entries(sheet.params[9].marks);
  assert.equal(picks.length,type==='PITCHLAB'?10:(type==='MODLAB'||type==='BEATLAB')?13:type==='VERBLAB'?10:type==='FREQLAB'?14:type==='DELAYLAB'?4:type==='LIMITLAB'?8:type==='FILTERLAB'?58:29);
  const grouped=B.groups(sheet.lab.kind,picks);
  assert.deepEqual(grouped.flatMap(([,items])=>items).sort((a,b)=>a[0]-b[0]),picks);
  assert.equal(picks[Math.round(x.p[9]*(picks.length-1)/100)][1],type==='BEATLAB'?'Repeat':type==='PITCHLAB'?'Tune':type==='MODLAB'?'Chorus':type==='VERBLAB'?'Early':type==='FREQLAB'?'Bell':type==='DELAYLAB'?'On':type==='LIMITLAB'?'Compress':type==='FILTERLAB'?'Low':'Tape');
  const face={sheet,p:()=>x.p};
  if(type==='MODLAB') {
    const q=k=>B.field({sheet,full:face.p},k);
    x.p=M.insert({type}).p;
    x.p[9]=75;
    assert.equal(q(11).def,51);
    assert.deepEqual([q(12).unit,q(12).low,q(12).high],['Hz',-50,50]);
    x.p[9]=58;
    assert.deepEqual([q(11).def,q(12).def],[26,16]);
    x.p=M.insert({type}).p;
  }
  for (const size of [[310,180],[530,240]]) {
    const shape=B.shape(face);
    for (const recipe of sheet.presets) {
      x.p=sheet.params.map(q=>recipe.values[q.k]??q.def);
      const {html,at,word}=shape.look(...size);
      assert.equal(word,'settings');
      assert.ok(!/NaN|undefined|Infinity/.test(html),recipe.name);
      assert.ok(M.labCost(type,x.p)<=1536);
      for (const h of shape.handles) {
        if (h.bind || type==='FILTERLAB') assert.equal(typeof h.bind,'function');
        else assert.ok(Number.isFinite(h.drag(1,1,25)));
        const xy=at[h.role+h.k];
        if (xy) assert.ok(xy.every((n,i)=>n>=0&&n<=size[i]),recipe.name);
      }
    }
  }
  console.log('ok  ',type,'all preset drawings and handles at two sizes');
}
